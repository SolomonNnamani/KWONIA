package main

import (
	"github.com/gofiber/fiber/v2"
	"kaown-api/internal/config"
	"kaown-api/internal/database"
	"kaown-api/internal/email"
	"kaown-api/internal/handlers"
	"kaown-api/internal/workers"
	"kaown-api/internal/redis"
	"log"
	"time"
	"kaown-api/internal/middleware"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/limiter"
	"github.com/gofiber/contrib/websocket"
ws "kaown-api/internal/websocket"
)

func main() {
	config.LoadEnv()
	database.ConnectDB()
	redis.ConnectRedis()
	email.ConnectResend()
	go workers.StartExpirationWorker()  // starts background worker that checks pending matches
	go workers.StartGhostSweepWorker()  // starts background worker that evicts presence-expired queue entries
	app := fiber.New()

	//CoRs must be first
	app.Use(cors.New(cors.Config{
		AllowOrigins:     config.GetEnv("FRONTEND_URL"),
		AllowHeaders:     "Origin, Content-Type, Accept",
		AllowMethods:     "GET, POST, PUT, DELETE",
		AllowCredentials: true,
	}))

	app.Use("/ws", func(c *fiber.Ctx) error{
		//1. Ensure request is a websocket upgrade request
		if websocket.IsWebSocketUpgrade(c){
			//2. Allow websocket connection to continue
			return c.Next()
		}

		//3. Reject normal HTTP requests hitting /ws
		return fiber.ErrUpgradeRequired
	})

	authLimiter := limiter.New(limiter.Config{
		Max:        5,
		Expiration: 10 * time.Minute,
		KeyGenerator: func(c *fiber.Ctx) string {
			return c.IP()
		},
		LimitReached: func(c *fiber.Ctx) error {
			return c.Status(429).JSON(fiber.Map{
				"success": false,
				"message": "Too many attempts. Please wait 10 minutes and try again.",
			})
		},
	})

	app.Get("/health", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{
			"success": true,
			"message": "KAOWN API running",
		})
	})

	

	api := app.Group("/api")

	app.Get(
		"/ws",
		websocket.New(
			ws.HandleConnection,
		),
	)

	authRoutes := api.Group("/auth")


	//unprotected - no middleware
	authRoutes.Post("/sign-up", authLimiter, handlers.Signup)
	authRoutes.Post("/send-otp", authLimiter, handlers.SendOTP)
	authRoutes.Post("/resend-otp", authLimiter, handlers.SendOTP) //uses same code as Send OTP
	authRoutes.Post("/verify-otp", authLimiter, handlers.VerifyOTP)
	authRoutes.Post("/sign-in", authLimiter, handlers.SignIn)
	authRoutes.Post("/forgot-password", authLimiter, handlers.ForgotPassword)
	authRoutes.Post("/reset-password", authLimiter, handlers.ResetPassword)
	authRoutes.Post("/refresh", handlers.RefreshToken)
	authRoutes.Get("/google", handlers.GoogleLogin)
authRoutes.Get("/google/callback", handlers.GoogleCallback)

	// protected — requires valid token
	authRoutes.Post("/logout", middleware.Protected, handlers.Logout)
	authRoutes.Post("/set-username", middleware.Protected, handlers.SetUsername) 
	authRoutes.Get("/me", middleware.Protected,handlers.Me) // /me - protected, recovers session after browser refresh

	api.Post("/queue/join", middleware.Protected, handlers.JoinQueue)
api.Delete("/queue/leave", middleware.Protected, handlers.LeaveQueue)
api.Get("/match/:id", middleware.Protected, handlers.GetMatchByID)
api.Post("/match/:id/enter", middleware.Protected, handlers.EnterMatch)
api.Get("/session/recovery", middleware.Protected, handlers.SessionRecovery)
api.Post("/queue/heartbeat", middleware.Protected, handlers.Heartbeat)
	

	api.Get("/ping",handlers.Ping) 

	//app.Get("/api/user/profile", middleware.Protected, handlers.GetProfile)

	port := config.GetEnv("PORT")
	log.Fatal(app.Listen(":" + port))

}
