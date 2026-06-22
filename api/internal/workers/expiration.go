package workers

import (
	"context"
	"log"
	"time"

	"kaown-api/internal/redis"
	"kaown-api/internal/services"
)

// StartExpirationWorker checks pending matches
func StartExpirationWorker() {
	for {
		processPendingMatches()

		time.Sleep(2 * time.Second)
	}

}

func processPendingMatches() {

	// 1. get all match IDs currently waiting for confirmation
	matchIDs, err := redis.RedisClient.SMembers(context.Background(),
	 "pending_matches").Result()

	if err != nil {
		log.Println("worker error:", err)
		return
	}

	// 2. get current unix timestamp
	now := time.Now().Unix()

	// 3. loop through every pending match
	for _, matchID := range matchIDs {

		// 4. load match from Redis
		match, err := services.GetMatch(matchID)

		if err != nil {
			continue
		}

		// 5. skip if confirmation timer hasn't expired yet
		if match.ExpiresAt > now {
			continue
		}

		// 6. process expiration rules
		err = services.ProcessExpiration(match)

		if err != nil {
			log.Println("expiration error:", err)
		}

	}

}
