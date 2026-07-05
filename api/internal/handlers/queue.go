package handlers

import (
	"context"
	"errors"
	"fmt"
	"log"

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
			},
		})
	}

	// 3b. reject if already searching in ANY queue — without this, a player could
	// queue for 1v1/500, then queue for 1v1/1250 or 2v2 while still searching the
	// first one, and end up with two live queue entries and two possible
	// simultaneous MATCH_FOUND events with no clean way to reconcile them
	if existingQueue, qErr := services.GetUserQueue(userID); qErr == nil && existingQueue != "" {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "You're already searching for a match.",
			"data":    fiber.Map{"reason": "already_in_queue"},
		})
	} else if qErr != nil && !errors.Is(qErr, goredis.Nil) {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to check queue state",
		})
	}

	// 3c. reject if already sitting in an active match awaiting confirmation —
	// same reasoning, a player shouldn't be able to open a second match while
	// one is still pending
	if existingMatch, mErr := services.GetUserMatch(userID); mErr == nil && existingMatch != "" {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "You already have a match awaiting confirmation.",
			"data":    fiber.Map{"reason": "already_in_match"},
		})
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
		// this is the actual fix for the "second player can't match until they
		// leave and rejoin" bug. Previously presence only existed once the
		// frontend's heartbeat loop fired its first ping, which only starts
		// AFTER this join request resolves. If a second player joined during
		// that gap, MatchPlayers' ghost-check found no presence key for the
		// first player and silently wiped them from the queue entirely,
		// mistaking "hasn't heartbeat yet" for "already gone."
		if err := services.RefreshPresence(userID); err != nil {
			log.Printf("failed to establish presence on join for %s: %v", userID, err)
		}
	}

	// 5. Index the player's active queue for session recovery.
	if err := services.SetUserQueue(userID, req.Format, req.Stake); err != nil {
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