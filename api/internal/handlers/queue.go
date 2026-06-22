package handlers

import (
	"context"
	"fmt"

	"github.com/gofiber/fiber/v2"

	"kaown-api/internal/models"
	"kaown-api/internal/redis"
	"kaown-api/internal/services"
)

func JoinQueue(c *fiber.Ctx) error {
	// 1. parse request body
	var req models.JoinQueueRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Invalid request body",
		})
	}

	// 2. validate required fields
	if req.UserID == "" {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "User ID is required",
		})
	}

	// 3. check cooldown
	onCooldown, err := services.IsOnCooldown(req.UserID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to check cooldown",
		})
	}
	if onCooldown {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Player is on cooldown",
		})
	}

	// 4. check if user is already in this queue
	exists, err := services.IsUserInQueue(req.Format, req.Stake, req.UserID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to check queue",
		})
	}
	if exists {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Already in queue",
		})
	}

	

	// 5. push userID onto the queue
	queueKey := fmt.Sprintf("queue:%s:%d", req.Format, req.Stake)
	if err := redis.RedisClient.RPush(context.Background(), queueKey, req.UserID).Err(); err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to join queue",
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

	// 7. read queue size AFTER matchmaking, so it reflects the real current state
	queueSize, err := services.GetQueueSize(req.Format, req.Stake)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to read queue",
		})
	}

	// 8. return success
	return c.JSON(fiber.Map{
		"success": true,
		"message": "Joined matchmaking queue",
		"data": fiber.Map{
			"queueSize": queueSize,
			"match":     match,
		},
	})
}

// LeaveQueue removes a player from the matchmaking queue
func LeaveQueue(c *fiber.Ctx) error {
	// 1. parse request body
	var req models.LeaveQueueRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Invalid request body",
		})
	}

	// 2. remove player from the queue
	if err := services.RemoveUserFromQueue(req.Format, req.Stake, req.UserID); err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to leave queue",
		})
	}

	// 3. return success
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

	// 3. return the match
	return c.JSON(fiber.Map{
		"success": true,
		"message": "Match retrieved successfully",
		"data": match,
	})
}


//Accept match invitation
func AcceptMatch(c *fiber.Ctx) error{

	//Match ID from URL
	matchID := c.Params("id")

	//Parse request
	var req models.AcceptMatchRequest

	if err := c.BodyParser(&req); err != nil{
		return c.Status(400).JSON(fiber.Map{
			"success":false,
			"message":"Invalid request body",
		})
	}

	//Accept Match
	match, err := services.AcceptMatch(
		matchID,
		req.UserID,
	)

	if err != nil{
		return c.Status(400).JSON(fiber.Map{
			"success":false,
			"message": err.Error(),
		})
	}


	return  c.JSON(fiber.Map{
		"success": true,
		"message": "Match accepted",
		"data": match,
	})

}


