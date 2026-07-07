package workers

import (
	"context"
	"fmt"
	"log"
	"time"

	"kaown-api/internal/redis"
	"kaown-api/internal/services"
)

// StartGhostSweepWorker periodically evicts players whose presence has
// expired from any queue they're still listed in. MatchPlayers already
// skips ghosts as a side effect of someone else joining that same queue —
// but a queue nobody else joins (low-traffic 2v2/5v5, or just unlucky
// timing in 1v1) never triggers that check at all, so a dead player's entry
// sits there indefinitely with no cleanup. This worker is the active safety
// net for that case — same pattern as the existing expiration worker.
func StartGhostSweepWorker() {
	for {
		sweepAllQueues()
		time.Sleep(15 * time.Second)
	}
}

func sweepAllQueues() {
	ctx := context.Background()

	// 1. find every active queue_members key — not hardcoding format/stake
	// combinations so new tiers don't require a code change here later
	keys, err := redis.RedisClient.Keys(ctx, "queue_members:*").Result()
	if err != nil {
		log.Println("ghost sweep error (keys):", err)
		return
	}

	for _, key := range keys {
		members, err := redis.RedisClient.SMembers(ctx, key).Result()
		if err != nil {
			continue
		}

		format, stake := parseQueueMembersKey(key)
		if format == "" {
			continue
		}

		for _, userID := range members {
			alive, err := services.IsPresent(userID)
			if err != nil {
				// fail open — a Redis hiccup checking presence shouldn't evict a real player
				continue
			}
			if alive {
				continue
			}

			// presence expired — genuinely gone, evict from both the queue
			// list and the members set, and clear their recovery index so a
			// stale "searching" state doesn't linger for them either
			if err := services.RemoveUserFromQueue(format, stake, userID); err != nil {
				log.Printf("ghost sweep: failed to remove %s from %s:%d: %v", userID, format, stake, err)
				continue
			}
			services.ClearUserQueue(userID)
			log.Printf("ghost sweep: evicted stale entry %s from %s:%d", userID, format, stake)
		}
	}
}

// parseQueueMembersKey extracts format/stake back out of "queue_members:1v1:500"
func parseQueueMembersKey(key string) (string, int) {
	var format string
	var stake int
	if _, err := fmt.Sscanf(key, "queue_members:%[^:]:%d", &format, &stake); err != nil {
		return "", 0
	}
	return format, stake
}