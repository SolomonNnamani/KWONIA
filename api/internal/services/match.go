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

	// 5. notify both players via websocket that a match was found
	matchFoundEvent := ws.Event{
		Type: ws.EventMatchFound,
		Data: match,
	}

	// player may simply be offline (no active websocket connection) — log but don't fail match creation over it
	if err := ws.HubInstance.SendToUser(match.Player1, matchFoundEvent); err != nil {
		log.Printf("failed to notify player1 (%s) of match found: %v", match.Player1, err)
	}

	if err := ws.HubInstance.SendToUser(match.Player2, matchFoundEvent); err != nil {
		log.Printf("failed to notify player2 (%s) of match found: %v", match.Player2, err)
	}

	// 6. return the match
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

// Accept match invitation
// AcceptMatch records a player's acceptance and notifies both players accordingly
func AcceptMatch(matchID string, userID string) (*models.Match, error) {

	// 1. fetch the match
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

	// 4. reject duplicate acceptance
	if userID == match.Player1 && match.Player1Accepted {
		return nil, fmt.Errorf("player already accepted")
	}
	if userID == match.Player2 && match.Player2Accepted {
		return nil, fmt.Errorf("player already accepted")
	}

	// 5. update acceptance state for whichever player accepted
	if userID == match.Player1 {
		match.Player1Accepted = true
	}
	if userID == match.Player2 {
		match.Player2Accepted = true
	}

	// 6. mark confirmed once both have accepted
	if match.Player1Accepted && match.Player2Accepted {
		match.Status = "confirmed"
	}

	// 7. persist updated match state
	if err := SaveMatch(match); err != nil {
		return nil, err
	}

	// 8. notify both players that acceptance state changed
	acceptedEvent := ws.Event{
		Type: ws.EventMatchAccepted,
		Data: match,
	}
	if err := ws.HubInstance.SendToUser(match.Player1, acceptedEvent); err != nil {
		log.Printf("failed to notify player1 (%s) of match accepted: %v", match.Player1, err)
	}
	if err := ws.HubInstance.SendToUser(match.Player2, acceptedEvent); err != nil {
		log.Printf("failed to notify player2 (%s) of match accepted: %v", match.Player2, err)
	}

	// 9. if both accepted, stop expiration tracking and notify both players of confirmation
	if match.Status == "confirmed" {
		if err := RemovePendingMatch(match.ID); err != nil {
			return nil, err
		}

		confirmedEvent := ws.Event{
			Type: ws.EventMatchConfirmed,
			Data: match,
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
