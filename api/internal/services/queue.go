package services

import (
	"context"
	"fmt"
	"sort"
	"strconv"
	"strings"
	"time"

	"kaown-api/internal/models"
	"kaown-api/internal/redis"
)

// GetQueueKey builds the Redis key for a specific queue e.g. "queue:1v1:500"
func GetQueueKey(format string, stake int) string {
	return fmt.Sprintf("queue:%s:%d", format, stake)
}

func GetQueueSize(format string, stake int) (int64, error) {
	// 1. build the queue key
	queueKey := GetQueueKey(format, stake)

	// 2. return the number of players waiting
	return redis.RedisClient.LLen(context.Background(), queueKey).Result()
}

func queueMembersKey(format string, stake int) string {
	return fmt.Sprintf("queue_members:%s:%d", format, stake)
}

// userQueueKey builds the Redis key that tracks which matchmaking queue a player belongs to.
func userQueueKey(userID string) string {
	return fmt.Sprintf("user_queue:%s", userID)
}

// SetUserQueue records which queue a user joined AND when — the timestamp is
// the actual fix behind the 3-minute "still searching?" dialog being reliable
// across a refresh. Previously the frontend only had Date.now() at whatever
// moment session recovery happened to run, which reset to "now" on every
// reload instead of reflecting the real original join time. Returns the
// stamped joinedAt so callers (JoinQueue's response) can hand it to the frontend.
func SetUserQueue(userID, format string, stake int) (int64, error) {
	joinedAt := time.Now().Unix()
	val := fmt.Sprintf("%s:%d:%d", format, stake, joinedAt)
	err := redis.RedisClient.Set(context.Background(), userQueueKey(userID), val, 0).Err()
	return joinedAt, err
}

// ClearUserQueue removes a player's queue index after they leave or get matched.
func ClearUserQueue(userID string) error {

	// 1. Remove the player's queue index from Redis.
	return redis.RedisClient.Del(
		context.Background(),
		userQueueKey(userID),
	).Err()
}

// GetUserQueue retrieves the queue a player currently belongs to.
func GetUserQueue(userID string) (string, error) {

	// 1. Fetch the stored queue information.
	return redis.RedisClient.Get(
		context.Background(),
		userQueueKey(userID),
	).Result()
}



// ParseQueueInfo splits "1v1:500:1751234567" back into format, stake, and joinedAt
func ParseQueueInfo(info string) (string, int, int64) {
	parts := strings.SplitN(info, ":", 3)
	if len(parts) != 3 {
		return "", 0, 0
	}
	stake, _ := strconv.Atoi(parts[1])
	joinedAt, _ := strconv.ParseInt(parts[2], 10, 64)
	return parts[0], stake, joinedAt
}



// 1. IsUserInQueue now checks a Redis Set instead of scanning the whole list —
// faster, AND sets are naturally "one-stamp-only" by nature
func IsUserInQueue(format string, stake int, userID string) (bool, error) {
	key := queueMembersKey(format, stake)
	return redis.RedisClient.SIsMember(context.Background(), key, userID).Result()
}

// 2. TryJoinQueue does the check-and-add in ONE atomic move — this is the
// actual fix for the multi-click bug. Even if 5 clicks arrive at once,
// only ONE of them gets "added=true" back. The other 4 get "false" and
// just quietly do nothing, instead of all 5 sneaking the same person in.
func TryJoinQueue(format string, stake int, userID string) (bool, error) {
	key := queueMembersKey(format, stake)
	added, err := redis.RedisClient.SAdd(context.Background(), key, userID).Result()
	if err != nil {
		return false, err
	}
	return added == 1, nil
}

// RemoveUserFromQueue removes a player from the waiting list
func RemoveUserFromQueue(format string, stake int, userID string) error {
	queueKey := GetQueueKey(format, stake)
	membersKey := queueMembersKey(format, stake)

	if err := redis.RedisClient.LRem(context.Background(), queueKey, 1, userID).Err(); err != nil {
		return err
	}
	return redis.RedisClient.SRem(context.Background(), membersKey, userID).Err()
}

// MatchPlayers continuously pulls live players from the queue until a valid match is created.
func MatchPlayers(format string, stake int) (*models.Match, error) {
	// 1. Build the Redis keys used during matchmaking.
	queueKey := GetQueueKey(format, stake)
	memebersKey := queueMembersKey(format, stake)

	var player1 string
	var player2 string

	for {
		// 2. Check how many players are currently waiting.
		size, err := GetQueueSize(format, stake)
		if err != nil {
			return nil, err
		}

		// 3. If there aren't enough players, restore player1 (if needed) and stop.
		if size < 1 || (player1 == "" && size < 2) {
			if player1 != "" {
				if err := redis.RedisClient.RPush(
					context.Background(),
					queueKey,
					player1,
				).Err(); err != nil {
					return nil, err
				}

				if err := redis.RedisClient.SAdd(
					context.Background(),
					memebersKey,
					player1,
				).Err(); err != nil {
					return nil, err
				}

			}
			return nil, nil
		}

		//4. Pull the next candidate from the queue
		candidate, err := redis.RedisClient.LPop(
			context.Background(),
			queueKey,
		).Result()

		if err != nil{
			return nil, err
		}


		//5. verify the player is still alive
		alive, err := IsPresent(candidate)

		//6. Fail open on Redis heartbeat errors.
		if err != nil{
			alive = true
		}

		//7. Remove disconnected players from queue memebership
		if !alive{
			redis.RedisClient.SRem(
				context.Background(),
				memebersKey,
				candidate,
			)
			ClearUserQueue(candidate)
			continue
		}

		//8. Assign the first available player
		if player1 == ""{
			player1 = candidate
			continue
		}

		//9. Assign the second player.
		player2 = candidate
		break
	}

	//10.Prevent self matching.
	if player1 == player2 {
		redis.RedisClient.RPush(
			context.Background(),
			queueKey,
			player1,
			player2,
		)
		return nil, fmt.Errorf("cannot match player against themselves")
	}

	//11. Remove both players from the queue memebership set
	redis.RedisClient.SRem(
		context.Background(),
		memebersKey,
		player1,
		player2,
	)

	//12. Clear their queue indexes since they're no longer searching.
	ClearUserQueue(player1)
	ClearUserQueue(player2)

	//13. Create the match.
	return CreateMatch(player1, player2, format, stake)

}

// Helper for removing pending matches
func RemovePendingMatch(matchID string) error {
	return redis.RedisClient.SRem(
		context.Background(),
		"pending_matches",
		matchID,
	).Err()
}

// AddPendingMatch adds a match to confirmation tracking
func AddPendingMatch(matchID string) error {
	return redis.RedisClient.SAdd(
		context.Background(),
		"pending_matches",
		matchID,
	).Err()
}

// RequeueInnocentPlayer puts a player back at the front of the queue
func RequeueInnocentPlayer(userID string, format string, stake int) error {
	queueKey := GetQueueKey(format, stake)
 
	exists, err := IsUserInQueue(format, stake, userID)
	if err != nil {
		return err
	}
	if exists {
		return nil
	}
 
	if err := redis.RedisClient.SAdd(context.Background(), queueMembersKey(format, stake), userID).Err(); err != nil {
		return err
	}
 
	if err := redis.RedisClient.LPush(context.Background(), queueKey, userID).Err(); err != nil {
		return err
	}
 
	_, err = SetUserQueue(userID, format, stake)
	return err
}

// 1. Maps format key to how many players a match actually needs.
// Only 1v1 is reachable from the frontend right now — 2v2/5v5 included
// so this doesn't silently break if those formats go live later.
var formatPlayerCount = map[string]int{
	"1v1": 2,
	"2v2": 4,
	"5v5": 10,
}

// 2. arrivalsKey builds the Redis key tracking join timestamps for a queue —
// tracks WHEN PLAYERS JOIN, not when matches form, since arrivals are the
// more honest signal for estimating wait time
func arrivalsKey(format string, stake int) string {
	return fmt.Sprintf("arrivals:%s:%d", format, stake)
}

// 3. RecordArrival logs the timestamp of a player joining this specific queue.
// Called once per join, regardless of whether a match forms immediately or not.

func RecordArrival(format string, stake int) error {

	key := arrivalsKey(format, stake)
	now := time.Now().Unix()

	if err := redis.RedisClient.RPush(context.Background(), key, now).Err(); err != nil {
		return err
	}

	// 4. MVP cap — keep only the last 5 arrivals, matches the agreed window size
	return redis.RedisClient.LTrim(context.Background(), key, -5, -1).Err()

}

// 5. GetEstimatedWait calculates a wait estimate in seconds, using the median
// time-between-arrivals for this queue (median resists distortion from one
// outlier gap — cheap insurance even on a small 5-slot window), scaled by how
// many more players are still needed. Arrivals older than 10 minutes are
// discarded so a queue that was busy earlier but is quiet now doesn't keep
// reporting a falsely optimistic number.

func GetEstimatedWait(format string, stake int, queueSize int64) (int, error) {
	playersNeeded, ok := formatPlayerCount[format]

	if !ok {
		playersNeeded = 2 //safe default for an unrecongized format
	}

	stillNeeded := playersNeeded - int(queueSize)
	if stillNeeded < 0 {
		stillNeeded = 0
	}

	// 6. PRODUCT DECISION: a player completely alone in the queue always sees
	// 60s flat, no calculation involved — protects first impression for an
	// MVP still building up real history.
	if queueSize <= 1 {
		return 60, nil
	}

	key := arrivalsKey(format, stake)
	raw, err := redis.RedisClient.LRange(context.Background(), key, 0, -1).Result()
	if err != nil {
		return 20 * stillNeeded, nil // Redis read failed — don't break the response over a stats lookup
	}

	// 7. filter out anything older than 10 minutes — keeps the estimate
	// reflecting CURRENT pace, not stale history from earlier

	cutoff := time.Now().Add(-10 * time.Minute).Unix()
	var recent []int64
	for _, r := range raw {
		ts, _ := strconv.ParseInt(r, 10, 64)
		if ts >= cutoff {
			recent = append(recent, ts)
		}
	}
	sort.Slice(recent, func(i, j int) bool { return recent[i] < recent[j] })

	// 8. fewer than 3 recent arrivals — not enough to trust a real median out
	// of a max-5 window, lighter fallback instead, still scaled by stillNeeded
	if len(recent) < 3 {
		return 20 * stillNeeded, nil
	}
	// 9. build gaps between consecutive arrivals, take the median gap
	gaps := make([]int64, 0, len(recent)-1)
	for i := 1; i < len(recent); i++ {
		gaps = append(gaps, recent[i]-recent[i-1])
	}
	sort.Slice(gaps, func(i, j int) bool { return gaps[i] < gaps[j] })
	medianGap := gaps[len(gaps)/2]

	estimate := int(medianGap) * stillNeeded
	if estimate < 0 {
		estimate = 0
	}

	return estimate, nil

}
