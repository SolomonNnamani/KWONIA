package handlers

import (
	"github.com/gofiber/fiber/v2"

	"kaown-api/internal/services"
)

// Heartbeat refreshes the player's presence while they are actively connected.
func Heartbeat(c *fiber.Ctx) error{

	// 1. Get the authenticated player's ID.
	userID := c.Locals("userID").(string)

	//2. Refresh the player's presence timeout.
	if err := services.RefreshPresence(userID); err != nil{
		return c.Status(500).JSON(fiber.Map{
	"success": false,
	"message": "Failed to refresh presence",
})
	}

	//3. Tell the client the heartbeat was successful.
	return c.JSON(fiber.Map{
		"success": true,
		"message": "heartbeat refreshed",
	})

}

