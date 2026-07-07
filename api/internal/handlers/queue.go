package handlers

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/gofiber/fiber/v2"
	goredis "github.com/redis/go-redis/v9"

	"kaown-api/internal/models"
	"kaown-api/internal/redis"
	"kaown-api/internal/services"
)

func JoinQueue(c *fiber.Ctx) error {
	// 1. userID comes from the authenticated cookie (set by middleware.Protected),
	// never trust a client-supplied ID for "who is this request acting as"
	userID := c.Locals("userID").(string)

	// 2. parse request body — only format/stake now, no userID expected from client
	var req models.JoinQueueRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Invalid request body",
		})
	}

	// 3. check cooldown
	onCooldown, err := services.IsOnCooldown(userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to check cooldown",
		})
	}
	if onCooldown {
		remaining, _ := services.GetCooldownRemaining(userID)
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Player is on cooldown",
			"data": fiber.Map{
				"cooldownRemaining": remaining,
				// absolute timestamp so the frontend can derive remaining time fresh
				// instead of decrementing a local counter that stops on unmount/refresh
				"cooldownExpiresAt": time.Now().Unix() + int64(remaining),
			},
		})
	}

	// 3b. reject if already searching in ANY queue — but verify the index is
	// actually still backed by real membership first. A stale index (left
	// over from a missed cleanup path, or manual data surgery) shouldn't
	// permanently block someone from ever queueing again — self-heal instead.
	if existingQueueInfo, qErr := services.GetUserQueue(userID); qErr == nil && existingQueueInfo != "" {
		format, stake, _ := services.ParseQueueInfo(existingQueueInfo)
		stillMember, memErr := services.IsUserInQueue(format, stake, userID)
		if memErr == nil && stillMember {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "You're already searching for a match.",
				"data":    fiber.Map{"reason": "already_in_queue"},
			})
		}
		// index says queued, but membership set disagrees — stale, clear it and continue
		services.ClearUserQueue(userID)
	} else if qErr != nil && !errors.Is(qErr, goredis.Nil) {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to check queue state",
		})
	}

	// 3c. reject if already in an active match — same self-healing reasoning.
	// This is the exact gap exposed by deleting a match key directly in Redis:
	// the index survived even though the match object was gone, permanently
	// blocking new joins with "already have a match" for no real reason.
	if existingMatchID, mErr := services.GetUserMatch(userID); mErr == nil && existingMatchID != "" {
		match, getErr := services.GetMatch(existingMatchID)
		if getErr == nil && match != nil && match.Status != "expired" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "You already have a match awaiting confirmation.",
				"data":    fiber.Map{"reason": "already_in_match"},
			})
		}
		// match doesn't exist anymore, or is expired — stale index, clear and continue
		services.ClearUserMatch(userID)
	} else if mErr != nil && !errors.Is(mErr, goredis.Nil) {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to check match state",
		})
	}

	// 4. one atomic move instead of "check then push" — this is the actual fix
	// for the multi-click bug
	joined, err := services.TryJoinQueue(req.Format, req.Stake, userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to join queue",
		})
	}

	// 4b. only the click that "won" gets to log an arrival + push onto the
	// ordered list — every extra click just falls through to read current status
	if joined {
		if err := services.RecordArrival(req.Format, req.Stake); err != nil {
			log.Printf("failed to record arrival for %s:%d: %v", req.Format, req.Stake, err)
		}
		queueKey := fmt.Sprintf("queue:%s:%d", req.Format, req.Stake)
		if err := redis.RedisClient.RPush(context.Background(), queueKey, userID).Err(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Failed to join queue",
			})
		}

		// 4c. establish presence RIGHT NOW, server-side, the moment a join succeeds —
		// closes the race where a brand-new joiner has no presence key yet because
		// the frontend's heartbeat hasn't fired its first ping, which was causing
		// MatchPlayers to wrongly ghost-evict them.
		if err := services.RefreshPresence(userID); err != nil {
			log.Printf("failed to establish presence on join for %s: %v", userID, err)
		}
	}

	// 5. Index the player's active queue for session recovery.
// SetUserQueue now returns the joinedAt it stamped — surfaced in the
	// response below so the frontend can run an accurate elapsed timer and
	// 3-minute "still searching?" check from the real join moment
	joinedAt, err := services.SetUserQueue(userID, req.Format, req.Stake)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to save queue state",
		})
	}

	// 6. attempt to match players (pulls 2 off the queue if available)
	match, err := services.MatchPlayers(req.Format, req.Stake)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to run matchmaking",
		})
	}

	var matchResponse interface{}

	if match != nil {
		matchResponse, err = services.BuildMatchResponse(match)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Failed to build match response",
			})
		}
	}

	// 7. read queue size AFTER matchmaking, so it reflects the real current state
	queueSize, err := services.GetQueueSize(req.Format, req.Stake)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to read queue",
		})
	}

	// 7b. calculate estimated wait based on recent arrival history + current queue size
	estimatedWait, err := services.GetEstimatedWait(req.Format, req.Stake, queueSize)
	if err != nil {
		log.Printf("failed to estimate wait for %s:%d: %v", req.Format, req.Stake, err)
		estimatedWait = 15 // fallback if Redis read fails — don't break the response over this
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Joined matchmaking queue",
		"data": fiber.Map{
			"queueSize":     queueSize,
			"match":         matchResponse,
			"estimatedWait": estimatedWait,
			"joinedAt":      joinedAt,
		},
	})
}

// LeaveQueue removes a player from the matchmaking queue.
func LeaveQueue(c *fiber.Ctx) error {

	// 1. Get the authenticated player's ID.
	userID := c.Locals("userID").(string)

	// 2. Parse the request body.
	var req models.LeaveQueueRequest

	if err := c.BodyParser(&req); err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Invalid request body",
		})
	}

	// 3. Remove the player from the matchmaking queue.
	if err := services.RemoveUserFromQueue(
		req.Format,
		req.Stake,
		userID,
	); err != nil {

		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to leave queue",
		})
	}

	// 4. Clear the player's queue recovery index.
	if err := services.ClearUserQueue(userID); err != nil {

		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to clear queue state",
		})
	}

	// 5. Return success.
	return c.JSON(fiber.Map{
		"success": true,
		"message": "Left matchmaking queue",
	})
}

// GetMatch fetches a match by its ID
func GetMatchByID(c *fiber.Ctx) error {
	// 1. get match ID from URL params
	matchID := c.Params("id")

	// 2. fetch the match
	match, err := services.GetMatch(matchID)
	if err != nil {
		return c.Status(404).JSON(fiber.Map{
			"success": false,
			"message": "Match not found",
		})
	}

	response, err := services.BuildMatchResponse(match)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to build match response",
		})
	}

	// 3. return the match
	return c.JSON(fiber.Map{
		"success": true,
		"message": "Match retrieved successfully",
		"data":    response,
	})
}

// EnterMatch records a player's confirmation of a found match
func EnterMatch(c *fiber.Ctx) error {
	// 1. userID from authenticated cookie, not the request body
	userID := c.Locals("userID").(string)

	matchID := c.Params("id")

	// 2. enter match
	match, err := services.EnterMatch(matchID, userID)
	if err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": err.Error(),
		})
	}

	response, err := services.BuildMatchResponse(match)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to build match response",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Match entered",
		"data":    response,
	})
}