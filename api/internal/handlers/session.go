package handlers

import (
	

	"github.com/gofiber/fiber/v2"


	"kaown-api/internal/services"
)

//SessionRecovery restores the correct player state after reconnecting
func SessionRecovery(c *fiber.Ctx) error{

	// 1. Get the authenticated player's ID.
	userID := c.Locals("userID").(string)

	// 2. Recover the player's latest session.
	recovery, err := services.RecoverSession(userID)
	if err != nil{
	return c.Status(500).JSON(fiber.Map{
	"success": false,
	"message": "Failed to recover session",
})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data": recovery,
	})



}

