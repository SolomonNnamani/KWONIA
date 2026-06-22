package services

import (
	"time"

	"kaown-api/internal/models"
)

// ProcessExpiration handles a confirmation screen that has timed out
func ProcessExpiration(match *models.Match) error {
	// match already moved past confirmation, nothing to do
	if match.Status != "waiting_confirmation" {
		return nil
	}

	// both accepted in time
	if match.Player1Accepted && match.Player2Accepted {
		match.Status = "confirmed"
		return SaveMatch(match)
	}

	// neither accepted — both get cooldown
	if !match.Player1Accepted && !match.Player2Accepted {
		match.Status = "expired"
		if err := SaveMatch(match); err != nil {
			return err
		}

		// Remove pending match from confirmation tracking
		if err := RemovePendingMatch(match.ID); err != nil {
	return err
}

		if err := ApplyCooldown(match.Player1, time.Minute); err != nil {
			return err
		}
		return ApplyCooldown(match.Player2, time.Minute)
	}

	// player1 accepted, player2 didn't — cooldown player2
	if match.Player1Accepted && !match.Player2Accepted {
		match.Status = "expired"
		if err := SaveMatch(match); err != nil {
			return err
		}

		// Remove pending match from confirmation tracking
		if err := RemovePendingMatch(match.ID); err != nil {
	return err
}
		
		return ApplyCooldown(match.Player2, time.Minute)
	}

	// player2 accepted, player1 didn't — cooldown player1
	if !match.Player1Accepted && match.Player2Accepted {
		match.Status = "expired"
		if err := SaveMatch(match); err != nil {
			return err
		}
		// Remove pending match from confirmation tracking
		if err := RemovePendingMatch(match.ID); err != nil {
	return err
}
		return ApplyCooldown(match.Player1, time.Minute)
	}

	return nil
}