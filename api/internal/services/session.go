package services

import (
	"errors"

	"github.com/redis/go-redis/v9"

	"kaown-api/internal/models"
)

// RecoverSession determines the highest priority state a player should resume.
func RecoverSession(userID string) (*models.SessionRecovery, error) {
	//1. Every player starts from idle state.
	recovery := &models.SessionRecovery{
		State: "idle",
	}

	// ------------------------------------------------------------
	// PRIORITY 1
	// Active Match
	// ------------------------------------------------------------

	// 2. Check whether the player currently belongs to a match.
	matchID, err := GetUserMatch(userID)

	if err != nil && !errors.Is(err, redis.Nil) {
		return nil, err
	}

	//3. Restore te active match if one exists
	if err == nil {
		match, err := GetMatch(matchID)

		if err == nil && match != nil {
			switch match.Status {
			case "waiting_confirmation":
				recovery.State = "match_found"
				response, err := BuildMatchResponse(match)
				if err != nil {
					return nil, err
				}

				recovery.Match = response

				return recovery, nil

			case "confirmed":

				recovery.State = "confirmed"
				response, err := BuildMatchResponse(match)
if err != nil {
	return nil, err
}

recovery.Match = response

				return recovery, nil

			default:
				// Clear stale indexes left behind by expired matches.
				_ = ClearUserMatch(userID)

			}
		}

	}

	// ------------------------------------------------------------
	// PRIORITY 2
	// Queue Recovery
	// ------------------------------------------------------------

	// 4. Check whether the player is currently searching.
	queueInfo, err := GetUserQueue(userID)

	if err != nil && !errors.Is(err, redis.Nil) {
		return nil, err
	}

	if err == nil {

		format, stake := ParseQueueInfo(queueInfo)

		queueSize, _ := GetQueueSize(format, stake)

		estimatedWait, _ := GetEstimatedWait(
			format,
			stake,
			queueSize,
		)

		recovery.State = "searching"

		recovery.Queue = &models.QueueRecovery{
			Format:               format,
			Stake:                stake,
			EstimatedWaitSeconds: estimatedWait,
		}

		return recovery, nil
	}

	// ------------------------------------------------------------
	// PRIORITY 3
	// Cooldown
	// ------------------------------------------------------------

	// 6. Restore any active cooldown.
	remaining, err := GetCooldownRemaining(userID)

	if err == nil && remaining > 0 {
		recovery.State = "cooldown"

		recovery.Cooldown = &models.CooldownRecovery{
			RemainingSeconds: int64(remaining),
		}

		return recovery, nil

	}

	//7. No recovery required
	return recovery, nil

}
