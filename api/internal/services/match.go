package services

import (
	"context"

	"encoding/json"

	"fmt"

	"time"

	"github.com/google/uuid"

	"kaown-api/internal/models"

	"kaown-api/internal/redis"
)

// CreateMatch pairs two players and stores the match state in Redis

func CreateMatch(player1, player2, format string, stake int) (*models.Match, error) {

	// 1. build match object with a fresh UUID

	match := &models.Match{

		ID: uuid.NewString(),

		Player1: player1,

		Player2: player2,

		Format: format,

		Stake: stake,

		Player1Accepted: false,

		Player2Accepted: false,

		Status: "waiting_confirmation",

		CreatedAt: time.Now().Unix(),

		ExpiresAt: time.Now().Add(15 * time.Second).Unix(), //confirmation expires after 15 seconds

	}

	// 2. serialize to JSON

	matchJSON, err := json.Marshal(match)

	if err != nil {

		return nil, err

	}

	// 3. store in Redis with expiry

	matchKey := fmt.Sprintf("match:%s", match.ID)

	if err := redis.RedisClient.Set(context.Background(), matchKey, matchJSON, 24*time.Hour).Err(); err != nil {

		return nil, err

	}

	// 4. add match to pending confirmation set

	if err := AddPendingMatch(match.ID); err != nil {
	return nil, err
}

	// 5. return the match

	return match, nil

}

// GetMatch fetches a match by ID from Redis

func GetMatch(matchID string) (*models.Match, error) {

	// 1. build the match key e.g. "match:abc123"

	matchKey := fmt.Sprintf("match:%s", matchID)

	// 2. fetch the stored JSON string

	data, err := redis.RedisClient.Get(context.Background(), matchKey).Result()

	if err != nil {

		return nil, err

	}

	// 3. build an empty match and fill it in from the JSON

	var match models.Match

	if err := json.Unmarshal([]byte(data), &match); err != nil {

		return nil, err

	}

	// 4. return the address of the filled-in match

	return &match, nil

}

// saveMatch overwrites the stored match in Redis with the latest data

func SaveMatch(match *models.Match) error {

	// 1. convert the match struct to JSON

	matchJSON, err := json.Marshal(match)

	if err != nil {

		return err

	}

	// 2. build the match key e.g. "match:abc123"

	matchKey := fmt.Sprintf("match:%s", match.ID)

	// 3. save (overwrite) the match in Redis, expiry 24hrs

	return redis.RedisClient.Set(context.Background(), matchKey, matchJSON, 24*time.Hour).Err()

}

//Accept match invitation

func AcceptMatch(matchID string, userID string) (*models.Match, error) {

	//Get match

	match, err := GetMatch(matchID)

	if err != nil {

		return nil, err

	}

	//Verify player belongs to match

	if userID != match.Player1 && userID != match.Player2 {

		return nil, fmt.Errorf("user not in match")

	}

	if userID == match.Player1 && match.Player1Accepted {

		return nil, fmt.Errorf("player already accepted")

	}

	if userID == match.Player2 && match.Player2Accepted {

		return nil, fmt.Errorf("player already accepted")

	}

	// Update acceptance state

	if userID == match.Player1 {

		match.Player1Accepted = true

	}

	if userID == match.Player2 {

		match.Player2Accepted = true

	}

	//Both accepted

	if match.Player1Accepted && match.Player2Accepted {

		match.Status = "confirmed"

	}

	//Persist changes

	err = SaveMatch(match)

	if err != nil {
	return nil, err
}

	//stop expiration tracking once both players accept

	if match.Status == "confirmed" {

		err = redis.RedisClient.SRem(context.Background(), "pending_matches", match.ID).Err()

		if err != nil {

			return nil, err

		}

	}

	if err != nil {

		return nil, err

	}

	return match, nil

}


