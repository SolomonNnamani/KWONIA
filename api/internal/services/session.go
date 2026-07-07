package services

import (
	"errors"
	"time"

	"github.com/redis/go-redis/v9"

	"kaown-api/internal/models"
)

func RecoverSession(userID string) (*models.SessionRecovery, error) {
	recovery := &models.SessionRecovery{
		State: "idle",
	}

	// ------------------------------------------------------------
	// PRIORITY 1 — Active Match
	// ------------------------------------------------------------

	matchID, err := GetUserMatch(userID)
	if err != nil && !errors.Is(err, redis.Nil) {
		return nil, err
	}

	if err == nil {
		match, matchErr := GetMatch(matchID)

		if matchErr == nil && match != nil {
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
				_ = ClearUserMatch(userID)
			}
		} else {
			_ = ClearUserMatch(userID)
		}
	}

	// ------------------------------------------------------------
	// PRIORITY 2 — Queue Recovery
	// ------------------------------------------------------------

	queueInfo, err := GetUserQueue(userID)
	if err != nil && !errors.Is(err, redis.Nil) {
		return nil, err
	}

	if err == nil {
		// ParseQueueInfo now returns joinedAt too — this is what lets the
		// frontend's elapsed timer and 3-minute dialog stay accurate across
		// a refresh instead of resetting to "now"
		format, stake, joinedAt := ParseQueueInfo(queueInfo)

		stillMember, memErr := IsUserInQueue(format, stake, userID)
		if memErr == nil && stillMember {
			queueSize, _ := GetQueueSize(format, stake)
			estimatedWait, _ := GetEstimatedWait(format, stake, queueSize)

			recovery.State = "searching"
			recovery.Queue = &models.QueueRecovery{
				Format:               format,
				Stake:                stake,
				EstimatedWaitSeconds: estimatedWait,
				JoinedAt:             joinedAt,
			}
			return recovery, nil
		}

		_ = ClearUserQueue(userID)
	}

	// ------------------------------------------------------------
	// PRIORITY 3 — Cooldown
	// ------------------------------------------------------------

	remaining, err := GetCooldownRemaining(userID)
	if err == nil && remaining > 0 {
		recovery.State = "cooldown"
		recovery.Cooldown = &models.CooldownRecovery{
			RemainingSeconds: int64(remaining),
			ExpiresAt:        time.Now().Unix() + int64(remaining),
		}
		return recovery, nil
	}

	return recovery, nil
}