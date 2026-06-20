package services

import (
	"context"
	"fmt"
	"time"

	"kaown-api/internal/redis"
)

// Apply cooldown to player
func ApplyCooldown(userID string, duration time.Duration) error {

	key := fmt.Sprintf("cooldown:%s", userID)

	return redis.RedisClient.Set(
		context.Background(),
		key,
		"true",
		duration,
	).Err()

}

// Check if player is on cooldown
func IsOnCooldown(userID string) (bool, error) {
	key := fmt.Sprintf("cooldown:%s", userID)

	exists, err := redis.RedisClient.Exists(context.Background(), key).Result()

	if err != nil {
		return false, err
	}

	return exists > 0, nil

}
