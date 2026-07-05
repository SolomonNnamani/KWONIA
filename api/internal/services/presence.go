package services

import (
	"context"
	"fmt"
	"time"

	"kaown-api/internal/redis"
)

// presenceKey builds the Redis key that tracks whether a player is still actively connected.
func presenceKey(userID string) string {
	return fmt.Sprintf("presence:%s", userID)
}

// RefreshPresence refreshes a player's heartbeat so they remain eligible for matchmaking.
func RefreshPresence(userID string) error {

	// 1. Reset the player's presence TTL in Redis.
	// 2. Every heartbeat extends the expiration window.
	// 3. If heartbeats stop, Redis automatically removes this key.
	return redis.RedisClient.Set(
		context.Background(),
		presenceKey(userID),
		"alive",
		45*time.Second,
	).Err()
}

// IsPresent checks whether a player has sent a recent heartbeat.
func IsPresent(userID string) (bool, error) {

	// 1. Check whether the player's presence key still exists.
	exists, err := redis.RedisClient.Exists(
		context.Background(),
		presenceKey(userID),
	).Result()

	// 2. Return any Redis error.
	if err != nil {
		return false, err
	}

	// 3. A value greater than zero means the player is still considered online.
	return exists > 0, nil
}