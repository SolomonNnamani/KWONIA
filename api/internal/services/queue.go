package services

import (
	"context"
	"fmt"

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

func IsUserInQueue(format string, stake int, userID string) (bool, error) {
	// 1. build the queue key
	queueKey := GetQueueKey(format, stake)

	// 2. fetch all entries currently in the queue
	players, err := redis.RedisClient.LRange(context.Background(), queueKey, 0, -1).Result()
	if err != nil {
		return false, err
	}

	// 3. scan for a matching userID
	for _, player := range players {
		if player == userID {
			return true, nil
		}
	}

	// 4. not found
	return false, nil
}

// RemoveUserFromQueue removes a player from the waiting list
func RemoveUserFromQueue(format string, stake int, userID string) error {
	// 1. build the queue key
	queueKey := GetQueueKey(format, stake)

	// 2. remove first occurrence of userID from the list
	return redis.RedisClient.LRem(context.Background(), queueKey, 1, userID).Err()
}

// MatchPlayers pulls the first two waiting players off the queue and creates a match
func MatchPlayers(format string, stake int) (*models.Match, error) {
	// 1. build the queue key
	queueKey := GetQueueKey(format, stake)

	// 2. need at least 2 players to make a match
	queueSize, err := GetQueueSize(format, stake)
	if err != nil {
		return nil, err
	}
	if queueSize < 2 {
		return nil, nil
	}

	// 3. pop the first two players off the queue
	player1, err := redis.RedisClient.LPop(context.Background(), queueKey).Result()
	if err != nil {
		return nil, err
	}

	player2, err := redis.RedisClient.LPop(
		context.Background(),
		queueKey,
	).Result()

	if err != nil {
		// restore first player back to queue if second pop fails
		redis.RedisClient.LPush(context.Background(), queueKey, player1)
		return nil, err

	}

	// guard: never match a player against themselves
if player1 == player2 {
	redis.RedisClient.RPush(context.Background(), queueKey, player1, player2)
	return nil, fmt.Errorf("cannot match player against themselves")
}

	// 4. create the match
	match, err := CreateMatch(player1, player2, format, stake)
	if err != nil {
		return nil, err
	}

	return match, nil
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
	//1. build queue key
	queueKey := GetQueueKey(format, stake)

	//2. guard against duplicate entries — skip if already in queue somehow
	exists, err := IsUserInQueue(format, stake, userID)
	if err != nil {
		return err
	}
	if exists {
		return nil // already in queue, nothing to do
	}

	// 3. add player back to the front of the queue
	return redis.RedisClient.LPush(
		context.Background(),
		queueKey,
		userID,
	).Err()

}
