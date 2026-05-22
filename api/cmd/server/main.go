package main

import (
	"github.com/gofiber/fiber/v2"
	"kaown-api/internal/config"
	"kaown-api/internal/database"
	"kaown-api/internal/email"
	"kaown-api/internal/handlers"
	"kaown-api/internal/redis"
	"log"
	"github.com/gofiber/fiber/v2/middleware/cors"
)

func main() {
	config.LoadEnv()
	database.ConnectDB()
	redis.ConnectRedis()
	email.ConnectResend()
	app := fiber.New()

	//CoRs must be first
		app.Use(cors.New(cors.Config{
		AllowOrigins: config.GetEnv("FRONTEND_URL"),
  AllowHeaders: "Origin, Content-Type, Accept",
  AllowMethods: "GET, POST, PUT, DELETE",
	}))


	app.Get("/health", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{
			"success": true,
			"message": "KAOWN API running",
		})
	})



	api := app.Group("/api")
	authRoutes := api.Group("/auth")
	authRoutes.Post("/sign-up", handlers.Signup)
	authRoutes.Post("/send-otp", handlers.SendOTP)
	authRoutes.Post("/resend-otp", handlers.SendOTP)//uses same code as Send OTP
authRoutes.Post("/verify-otp", handlers.VerifyOTP)

	port := config.GetEnv("PORT")
	log.Fatal(app.Listen(":" + port))

}
