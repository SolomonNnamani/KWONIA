package handlers

import (
	"context"
	"fmt"
	"log"
	"math/rand"
	"time"

	"kaown-api/internal/database"
	"kaown-api/internal/email"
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


func VerifyOTP(c *fiber.Ctx) error{
	//1. parse body
	var body struct{
		Email string `json:"email"`
		OTP string `json:"otp"`
	}

	if err := c.BodyParser(&body); err != nil || body.Email == "" || body.OTP == ""{
		return c.Status(400).JSON(fiber.Map{
			"success":false,
			"message": "Email and OTP are required",
		})
	}

	//2. Get OTP from Redis
	key := "otp:" + body.Email
	stored, err := rdb.RedisClient.Get(context.Background(), key).Result()

	if err != nil{
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "OTP expired or not found. Request a new one.",
		})
	}

	//3.compare
	if stored != body.OTP{
		return c.Status(400).JSON(fiber.Map{
			"success":false,
			"message": "Invalid OTP",
		})
	}

	//4. Mark user as verified
	_, err = database.DB.Exec(context.Background(), 
		"UPDATE users SET is_verified = true WHERE email = $1", body.Email,
)
if err != nil{
	return c.Status(500).JSON(fiber.Map{
		"success":false,
		"message": "Something went wrong",
	})
}

//5. Delete OTP from Redis
rdb.RedisClient.Del(context.Background(), key)

return c.Status(200).JSON(fiber.Map{
	"success": true,
		"message": "Email verified successfully",
})


}




