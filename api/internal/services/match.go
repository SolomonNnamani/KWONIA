package services

import (
	"context"
	"encoding/json"
	"fmt"
	"github.com/google/uuid"
	"kaown-api/internal/models"
	"kaown-api/internal/redis"
	ws "kaown-api/internal/websocket"
	"log"
	"time"
)

// userMatchKey builds the Redis key that tracks which match a player currently belongs to.
func userMatchKey(userID string) string {
	return fmt.Sprintf("user_match:%s", userID)
}

// SetUserMatch stores the match a player is currently participating in.
func SetUserMatch(userID, matchID string) error {
	// 1. Save the player's active match for quick session recovery.

	return redis.RedisClient.Set(context.Background(), userMatchKey(userID), matchID, 24*time.Hour).Err()
}

// ClearUserMatch removes a player's active match index.
func ClearUserMatch(userID string) error {
	// 1. Remove the player's active match reference.
	return redis.RedisClient.Del(
		context.Background(),
		userMatchKey(userID),
	).Err()
}

// GetUserMatch retrieves the active match a player belongs to.
func GetUserMatch(userID string) (string, error) {
	// 1. Fetch the player's active match.
	return redis.RedisClient.Get(
		context.Background(),
		userMatchKey(userID),
	).Result()
}

// CreateMatch pairs two players and stores the match state in Redis
func CreateMatch(player1, player2, format string, stake int) (*models.Match, error) {
	// 1. build match object with a fresh UUID
	match := &models.Match{
		ID:              uuid.NewString(),
		Player1:         player1,
		Player2:         player2,
		Format:          format,
		Stake:           stake,
		Player1Accepted: false,
		Player2Accepted: false,
		Status:          "waiting_confirmation",
		CreatedAt:       time.Now().Unix(),
		ExpiresAt:       time.Now().Add(30 * time.Second).Unix(), // confirmation expires after 30 seconds
	}

	// 2. serialize to JSON
	matchJSON, err := json.Marshal(match)
	if err != nil {
		return nil, err
	}

	// 3. store in Redis with 24hr expiry (long-lived for history/debugging, separate from the 30s confirmation window above)
	matchKey := fmt.Sprintf("match:%s", match.ID)
	if err := redis.RedisClient.Set(context.Background(), matchKey, matchJSON, 24*time.Hour).Err(); err != nil {
		return nil, err
	}

	// 4. add match to pending confirmation set so the expiration worker tracks it
	if err := AddPendingMatch(match.ID); err != nil {
		return nil, err
	}

	//5. Index player one's active match for fast session recovery.
	if err := SetUserMatch(match.Player1, match.ID); err != nil {
		log.Printf(
			"failed to index match for player1 (%s): %v",
			match.Player1,
			err,
		)
	}

	// 6. Index player two's active match for fast session recovery.
	if err := SetUserMatch(match.Player2, match.ID); err != nil {
		log.Printf(
			"failed to index match for player2 (%s): %v",
			match.Player2,
			err,
		)
	}

	// 7. notify both players via websocket that a match was found
	response, err := BuildMatchResponse(match)
	if err != nil {
		return nil, err
	}

	matchFoundEvent := ws.Event{
		Type: ws.EventMatchFound,
		Data: response,
	}

	// player may simply be offline (no active websocket connection) — log but don't fail match creation over it
	if err := ws.HubInstance.SendToUser(match.Player1, matchFoundEvent); err != nil {
		log.Printf("failed to notify player1 (%s) of match found: %v", match.Player1, err)
	}

	if err := ws.HubInstance.SendToUser(match.Player2, matchFoundEvent); err != nil {
		log.Printf("failed to notify player2 (%s) of match found: %v", match.Player2, err)
	}

	// 8. return the match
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


// acceptanceKey builds the Redis key storing per-player acceptance flags to prevent concurrent match update race conditions.
func acceptanceKey(matchID string) string {
	return fmt.Sprintf("match:%s:acceptance", matchID)
}

// EnterMatch records a player's confirmation and progresses the match when everyone has entered.
func EnterMatch(matchID string, userID string) (*models.Match, error) {

	// 1. Load the match from Redis.
	match, err := GetMatch(matchID)
	if err != nil {
		return nil, err
	}

	// 2. reject if match already expired
	if match.Status == "expired" || time.Now().Unix() > match.ExpiresAt {
		return nil, fmt.Errorf("match has expired")
	}

	// 3. verify player belongs to this match
	if userID != match.Player1 && userID != match.Player2 {
		return nil, fmt.Errorf("user not in match")
	}

	// 4. work out which acceptance slot this user owns
	field := "player1"
	if userID == match.Player2 {
		field = "player2"
	}

	// 5. HSetNX only writes if the field is unset — this single atomic call
	// both records the accept and rejects a duplicate accept, replacing the
	// old separate "check bool, then set bool" steps that raced each other.
	set, err := redis.RedisClient.HSetNX(context.Background(), acceptanceKey(match.ID), field, "true").Result()
	if err != nil {
		return nil, err
	}
	if !set {
		return nil, fmt.Errorf("player already accepted")
	}

	// 6. keep the acceptance hash alive no longer than the match itself
	redis.RedisClient.Expire(context.Background(), acceptanceKey(match.ID), 24*time.Hour)

	// 7. read back both flags fresh from Redis — never trust the in-memory
	// copy from step 1, since the other player may have accepted concurrently
	accepted, err := redis.RedisClient.HGetAll(context.Background(), acceptanceKey(match.ID)).Result()
	if err != nil {
		return nil, err
	}
	match.Player1Accepted = accepted["player1"] == "true"
	match.Player2Accepted = accepted["player2"] == "true"

	// 8. mark confirmed once both have accepted
	if match.Player1Accepted && match.Player2Accepted {
		match.Status = "confirmed"
	}

	// 9. persist updated match state
	if err := SaveMatch(match); err != nil {
		return nil, err
	}

	// 10. notify both players that acceptance state changed
	response, err := BuildMatchResponse(match)
	if err != nil {
		return nil, err
	}

	acceptedEvent := ws.Event{
		Type: ws.EventMatchAccepted,
		Data: response,
	}
	if err := ws.HubInstance.SendToUser(match.Player1, acceptedEvent); err != nil {
		log.Printf("failed to notify player1 (%s) of match accepted: %v", match.Player1, err)
	}
	if err := ws.HubInstance.SendToUser(match.Player2, acceptedEvent); err != nil {
		log.Printf("failed to notify player2 (%s) of match accepted: %v", match.Player2, err)
	}

	// 11. if both accepted, stop expiration tracking and notify both players of confirmation
	if match.Status == "confirmed" {
		if err := RemovePendingMatch(match.ID); err != nil {
			return nil, err
		}

		confirmedEvent := ws.Event{
			Type: ws.EventMatchConfirmed,
			Data: response,
		}
		if err := ws.HubInstance.SendToUser(match.Player1, confirmedEvent); err != nil {
			log.Printf("failed to notify player1 (%s) of match confirmed: %v", match.Player1, err)
		}
		if err := ws.HubInstance.SendToUser(match.Player2, confirmedEvent); err != nil {
			log.Printf("failed to notify player2 (%s) of match confirmed: %v", match.Player2, err)
		}
	}

	return match, nil
}