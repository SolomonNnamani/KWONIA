package handlers

import (
	"context"
	"fmt"
	"log"
	"math/rand"
	"time"

	"kaown-api/internal/database"
	"kaown-api/internal/email"
	"kaown-api/internal/auth"
	"kaown-api/internal/models"
	"kaown-api/internal/config"
	rdb "kaown-api/internal/redis"

	"github.com/gofiber/fiber/v2"
)

func SendOTP(c *fiber.Ctx) error{
	//1. parse body
	var body struct{
		Email string `json:"email"`
	}

	if err := c.BodyParser(&body); err != nil || body.Email == ""{
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Email is required",
		})
	}

	// 2. Check user exists
	var userID string
	err := database.DB.QueryRow(context.Background(),
	"SELECT id FROM users WHERE email = $1", body.Email,
).Scan(&userID)

if err != nil{
	log.Println("DB error:", err) 
	return c.Status(404).JSON(fiber.Map{
		"success":false,
		"message": "Account not found",
	})
}

// 3. Generate 6 digit OTP
otp := fmt.Sprintf("%06d", rand.Intn(1000000))

// 4. Store in Redis with 10 min expiry
key := "otp:" + body.Email
err = rdb.RedisClient.Set(context.Background(), key, otp, 10*time.Minute).Err()
if err != nil {
	return c.Status(500).JSON(fiber.Map{
		"success":false,
		"message": "Something went wrong",
	})
}

//5. Send email
err = email.SendOTPEmail(body.Email, otp)
if err != nil{
	log.Println("Resend error:", err)
	return c.Status(500).JSON(fiber.Map{
		"success":false,
		"message": "Failed to send OTP email",
	})
}

return c.Status(200).JSON(fiber.Map{
	"success": true,
	"message": "OTP sent to your email",
})


}


func VerifyOTP(c *fiber.Ctx) error {
	// 1. parse body
	var body struct {
		Email string `json:"email"`
		OTP   string `json:"otp"`
	}

	if err := c.BodyParser(&body); err != nil || body.Email == "" || body.OTP == "" {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Email and OTP are required",
		})
	}

	// 2. Get OTP from Redis
	key := "otp:" + body.Email
	stored, err := rdb.RedisClient.Get(context.Background(), key).Result()

	if err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "OTP expired or not found. Request a new one.",
		})
	}

	// 3. compare
	if stored != body.OTP {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Invalid OTP",
		})
	}

	// 4. Mark user as verified AND fetch back the fields we need to log them in —
	// one query instead of an UPDATE followed by a separate SELECT
	var user models.User
	err = database.DB.QueryRow(context.Background(),
		`UPDATE users SET is_verified = true WHERE email = $1
		 RETURNING id, full_name, username, email, referral_code, onboarding_completed`,
		body.Email,
	).Scan(
		&user.ID, &user.FullName, &user.Username, &user.Email,
		&user.ReferralCode, &user.OnboardingCompleted,
	)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	// 5. Delete OTP from Redis — it's been used, no reason to let it be reused
	rdb.RedisClient.Del(context.Background(), key)

	// 6. Generate tokens — same as SignIn/GoogleCallback, this is now a real login moment
	accessToken, err := auth.GenerateAccessToken(user.ID, user.Email)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	refreshToken, err := auth.GenerateRefreshToken(user.ID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	// 7. Store refresh token in Redis — 30 days, matching your updated rotation TTL
	refreshKey := "refresh:" + user.ID
	err = rdb.RedisClient.Set(context.Background(), refreshKey, refreshToken, 30*24*time.Hour).Err()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	// 8. Set HttpOnly cookies — identical pattern to SignIn
	isProduction := config.GetEnv("APP_ENV") == "production"

	c.Cookie(&fiber.Cookie{
		Name:     "access_token",
		Value:    accessToken,
		HTTPOnly: true,
		Secure:   isProduction,
		SameSite: "None",
		Path:     "/",
		MaxAge:   15 * 60,
	})

	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    refreshToken,
		HTTPOnly: true,
		Secure:   isProduction,
		SameSite: "None",
		Path:     "/",
		MaxAge:   30 * 24 * 60 * 60,
	})

	// 9. Return user data — same shape as SignIn's response so frontend can reuse setUser() the same way
	return c.Status(200).JSON(fiber.Map{
		"success": true,
		"message": "Email verified successfully",
		"data": fiber.Map{
			"id":                  user.ID,
			"fullName":            user.FullName,
			"username":            user.Username,
			"email":               user.Email,
			"referralCode":        user.ReferralCode,
			"isVerified":          true,
			"onboardingCompleted": user.OnboardingCompleted,
		},
	})
}