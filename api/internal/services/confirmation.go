package services

import (
	"log"
	"time"

	"kaown-api/internal/models"
	ws "kaown-api/internal/websocket"
)

// clearMatchIndexes removes both players' active match recovery indexes.
func clearMatchIndexes(match *models.Match){
		// 1. Remove player one's active match index.
		if err := ClearUserMatch(match.Player1); err != nil{
			log.Printf("failed to clear player1 match index: %v", err)
		}

		// 2. Remove player two's active match index.
	if err := ClearUserMatch(match.Player2); err != nil {
		log.Printf("failed to clear player2 match index: %v", err)
	}
}

// ProcessExpiration handles a confirmation screen that has timed out
func ProcessExpiration(match *models.Match) error {
	// match already moved past confirmation, nothing to do
	if match.Status != "waiting_confirmation" {
		return nil
	}



	// neither accepted — both get cooldown
	if !match.Player1Accepted && !match.Player2Accepted {
		match.Status = "expired"
		if err := SaveMatch(match); err != nil {
			return err
		}

		if err := RemovePendingMatch(match.ID); err != nil {
			return err
		}

		clearMatchIndexes(match)

		response, err := BuildMatchResponse(match)
if err != nil {
	return err
}

expiredEvent := ws.Event{
	Type: ws.EventMatchExpired,
	Data: response,
}

		if err := ws.HubInstance.SendToUser(match.Player1, expiredEvent); err != nil {
			log.Printf("failed to notify player1 (%s) of match expiration: %v", match.Player1, err)
		}
		if err := ws.HubInstance.SendToUser(match.Player2, expiredEvent); err != nil {
			log.Printf("failed to notify player2 (%s) of match expiration: %v", match.Player2, err)
		}

		if err := ApplyCooldown(match.Player1, time.Minute); err != nil {
			return err
		}
		return ApplyCooldown(match.Player2, time.Minute)
	}

	// player1 accepted, player2 didn't — cooldown player2, requeue player1
	if match.Player1Accepted && !match.Player2Accepted {
		match.Status = "expired"
		if err := SaveMatch(match); err != nil {
			return err
		}

		if err := RemovePendingMatch(match.ID); err != nil {
			return err
		}

		clearMatchIndexes(match)

		response, err := BuildMatchResponse(match)
if err != nil {
	return err
}

expiredEvent := ws.Event{
	Type: ws.EventMatchExpired,
	Data: response,
}

		if err := ws.HubInstance.SendToUser(match.Player1, expiredEvent); err != nil {
			log.Printf("failed to notify player1 (%s) of match expiration: %v", match.Player1, err)
		}
		if err := ws.HubInstance.SendToUser(match.Player2, expiredEvent); err != nil {
			log.Printf("failed to notify player2 (%s) of match expiration: %v", match.Player2, err)
		}

		// 1. apply cooldown to player that ignored the match
		if err := ApplyCooldown(match.Player2, time.Minute); err != nil {
			return err
		}

		// 2. put innocent player back at the front of the queue
		if err := RequeueInnocentPlayer(match.Player1, match.Format, match.Stake); err != nil {
			return err
		}

		// 2b. notify innocent player they've been requeued
		requeuedEvent := ws.Event{
			Type: ws.EventPlayerRequeued,
			Data: response,
		}
		if err := ws.HubInstance.SendToUser(match.Player1, requeuedEvent); err != nil {
			log.Printf("failed to notify player1 (%s) of requeue: %v", match.Player1, err)
		}

		// 3. immediately attempt matchmaking again
		_, err = MatchPlayers(match.Format, match.Stake)
		return err
	}

	// player2 accepted, player1 didn't — cooldown player1, requeue player2
	if !match.Player1Accepted && match.Player2Accepted {
		match.Status = "expired"
		if err := SaveMatch(match); err != nil {
			return err
		}

		if err := RemovePendingMatch(match.ID); err != nil {
			return err
		}

		clearMatchIndexes(match)

		response, err := BuildMatchResponse(match)
if err != nil {
	return err
}

expiredEvent := ws.Event{
	Type: ws.EventMatchExpired,
	Data: response,
}

		if err := ws.HubInstance.SendToUser(match.Player1, expiredEvent); err != nil {
			log.Printf("failed to notify player1 (%s) of match expiration: %v", match.Player1, err)
		}
		if err := ws.HubInstance.SendToUser(match.Player2, expiredEvent); err != nil {
			log.Printf("failed to notify player2 (%s) of match expiration: %v", match.Player2, err)
		}

		// 1. apply cooldown to player that ignored the match
		if err := ApplyCooldown(match.Player1, time.Minute); err != nil {
			return err
		}

		// 2. put innocent player back at the front of the queue
		if err := RequeueInnocentPlayer(match.Player2, match.Format, match.Stake); err != nil {
			return err
		}

		// 2b. notify innocent player they've been requeued
		requeuedEvent := ws.Event{
			Type: ws.EventPlayerRequeued,
			Data: response,
		}
		if err := ws.HubInstance.SendToUser(match.Player2, requeuedEvent); err != nil {
			log.Printf("failed to notify player2 (%s) of requeue: %v", match.Player2, err)
		}

		// 3. immediately attempt matchmaking again
		_, err = MatchPlayers(match.Format, match.Stake)
		return err
	}

	return nil
}