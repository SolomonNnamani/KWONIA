package middleware


import (
	"strings"

	"github.com/gofiber/fiber/v2"
	"kaown-api/internal/auth"
)


func Protected(c *fiber.Ctx) error{
	//1. Get access token from cookie
	accessToken := c.Cookies("access_token")

	//2. No token at all
	if accessToken == ""{
		return c.Status(401).JSON(fiber.Map{
			"success": false,
			"message": "Unauthorized",
		})
	}

	//3. Parse and  validate token
	claims, err := auth.ParseToken(accessToken)
	if err != nil {
		//token expired or invalid
		if strings.Contains(err.Error(), "expired"){
			return c.Status(401).JSON(fiber.Map{
				"success": false,
				"message": "Token expired",
			})
		}
		
		return c.Status(401).JSON(fiber.Map{
			"success": false,
			"message": "Unauthorized",
		})
	}

	// 4. Store user info in context for handlers to use
	c.Locals("userID", claims.UserID)
	c.Locals("email", claims.Email)


	//5. Continue to the actual handler
	return c.Next()


}

