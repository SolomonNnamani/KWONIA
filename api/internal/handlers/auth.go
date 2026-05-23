package handlers

import (
	"context"
	"fmt"
	"strings"
	"time"

	cryptoRand "crypto/rand"
	"encoding/hex"
	"math/rand"

	"github.com/gofiber/fiber/v2"

	"kaown-api/internal/auth"
	"kaown-api/internal/config"
	"kaown-api/internal/database"
	"kaown-api/internal/email"
	"kaown-api/internal/models"
	rdb "kaown-api/internal/redis"
)

type SignUpRequest struct {
	FullName     string  `json:"fullName"`
	Username     string  `json:"username"`
	Email        string  `json:"email"`
	PhoneNumber  *string `json:"phone"`
	Password     string  `json:"password"`
	ReferralCode *string `json:"referralCode"`
}

func generateReferralCode() string {
	const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	code := make([]byte, 8)
	for i := range code {
		code[i] = chars[rand.Intn(len(chars))]
	}
	return "KWN-" + string(code)
}

func GenerateResetToken() (string, error) {
	bytes := make([]byte, 32)

	_, err := cryptoRand.Read(bytes)
	if err != nil {
		return "", err
	}

	return hex.EncodeToString(bytes), nil
}

// sign-up
func Signup(c *fiber.Ctx) error {
	// 1. Parse request body
	var body SignUpRequest
	if err := c.BodyParser(&body); err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Invalid request body",
		})
	}

	//2. Basic validation

	if body.FullName == "" || body.Username == "" || body.Email == "" || body.Password == "" {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Full name, username, email and password are required",
		})
	}

	//3. Normalize

	body.Email = strings.ToLower(strings.TrimSpace(body.Email))
	body.Username = strings.TrimSpace(body.Username)

	//4. Check email already exists
	var existingID string
	err := database.DB.QueryRow(context.Background(),
		"SELECT id FROM users WHERE email = $1", body.Email).Scan(&existingID)

	if err == nil {
		return c.Status(409).JSON(fiber.Map{
			"success": false,
			"message": "Email already in use",
		})
	}

	//5. Check username already exists
	err = database.DB.QueryRow(context.Background(),
		"SELECT id FROM users WHERE username = $1", body.Username).Scan(&existingID)

	if err == nil {
		return c.Status(409).JSON(fiber.Map{
			"success": false,
			"message": "Username already taken",
		})
	}

	// 6. Validate referral code if provided
	var referredBy *string
	if body.ReferralCode != nil && *body.ReferralCode != "" {
		var codeOwnerID string

		err = database.DB.QueryRow(context.Background(),
			"SELECT id FROM users WHERE referral_code = $1", *body.ReferralCode,
		).Scan(&codeOwnerID)

		if err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Invalid invite code",
			})

		}
		referredBy = body.ReferralCode
	}

	//7. Hash password
	hashedPassword, err := auth.HashPassword(body.Password)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	//8. Generate unique referral code for new user
	newReferralCode := generateReferralCode()

	//9. Insert user into DB
	var user models.User
	err = database.DB.QueryRow(context.Background(),
		`INSERT INTO users
 (full_name, username, email, phone_number, password_hash,referral_code, referred_by)
 VALUES($1,$2,$3,$4,$5,$6,$7)
 RETURNING id, full_name, username, email, is_verified,referral_code,created_at`,
		body.FullName,
		body.Username,
		body.Email,
		body.PhoneNumber,
		hashedPassword,
		newReferralCode,
		referredBy,
	).Scan(
		&user.ID,
		&user.FullName,
		&user.Username,
		&user.Email,
		&user.IsVerified,
		&user.ReferralCode,
		&user.CreatedAt,
	)

	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to create account",
		})
	}

	//10. Return success
	return c.Status(201).JSON(fiber.Map{
		"success": true,
		"message": "Account created. Check your email for OTP.",
		"data": fiber.Map{
			"id":           user.ID,
			"fullName":     user.FullName,
			"username":     user.Username,
			"email":        user.Email,
			"isVerified":   user.IsVerified,
			"referralCode": user.ReferralCode,
		},
	})

}

// FOR SIGN-IN
type SignInRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func SignIn(c *fiber.Ctx) error {
	//1. Parse body
	var body SignInRequest
	if err := c.BodyParser(&body); err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Invalid request body",
		})
	}

	//2. Basic validation
	if body.Email == "" || body.Password == "" {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Email and password are required",
		})
	}

	//3. Normalize
	body.Email = strings.ToLower(strings.TrimSpace(body.Email))

	//4. Find user by email

	var user models.User
	err := database.DB.QueryRow(context.Background(),
		`SELECT id, email, password_hash, is_verified, username, full_name, referral_code,onboarding_completed
		FROM users WHERE email = $1`, body.Email,
	).Scan(
		&user.ID,
		&user.Email,
		&user.PasswordHash,
		&user.IsVerified,
		&user.Username,
		&user.FullName,
		&user.ReferralCode,
		&user.OnboardingCompleted,
	)

	if err != nil {
		return c.Status(401).JSON(fiber.Map{
			"success": false,
			"message": "Invalid email or password",
		})
	}

	//5. Check password
	if !auth.CheckPassword(body.Password, user.PasswordHash) {
		return c.Status(401).JSON(fiber.Map{
			"success": false,
			"message": "Invalid email or password",
		})
	}

	//7. Generate tokens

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

	// 8. Store refresh token in Redis
	key := "refresh:" + user.ID
	err = rdb.RedisClient.Set(context.Background(), key, refreshToken, 60*24*time.Hour).Err()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	isProduction := config.GetEnv("APP_ENV") == "production"

	//9. Set HttpOnly Cookies
	c.Cookie(&fiber.Cookie{
		Name:     "access_token",
		Value:    accessToken,
		HTTPOnly: true,
		Secure:   isProduction, // set to true in production
		SameSite: "Strict",
		MaxAge:   15 * 60, // 15 minutes in seconds
	})

	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    refreshToken,
		HTTPOnly: true,
		Secure:   isProduction, // set to true in production
		SameSite: "Strict",
		MaxAge:   60 * 24 * 60 * 60, // 60 days in seconds

	})

	// 10. Return success
	return c.Status(200).JSON(fiber.Map{
		"success": true,
		"message": "Signed in successfully",
		"data": fiber.Map{
			"id":                  user.ID,
			"fullName":            user.FullName,
			"username":            user.Username,
			"email":               user.Email,
			"referralCode":        user.ReferralCode,
			"isVerified":          user.IsVerified,
			"onboardingCompleted": user.OnboardingCompleted,
		},
	})

}


//REFRESH TOKEN ENDPOINT
 func RefreshToken(c *fiber.Ctx) error{
	// 1. Get refresh token from cookie
	refreshToken := c.Cookies("refresh_token")
	if refreshToken == ""{
		return c.Status(401).JSON(fiber.Map{
			"success": false,
			"message": "Unauthorized",

		})
	}


	//2. Parse and validate refresh token
	claims, err := auth.ParseToken(refreshToken)
		if err != nil {
		return c.Status(401).JSON(fiber.Map{
			"success": false,
			"message": "Session expired. Please sign in again.",
		})
	}

	//3. Check refresh token exists in Redis
	key := "refresh:" + claims.UserID
	stored, err := rdb.RedisClient.Get(context.Background(), key).Result()
	if err != nil || stored != refreshToken{
		return c.Status(401).JSON(fiber.Map{
			"success": false,
			"message": "Session expired. Please sign in again.",
		})
	}

	//4. Generate new access token
	accessToken, err := auth.GenerateAccessToken(claims.UserID, claims.Email)
	if err != nil{
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}


	// 5. Set new access token cookie
	isProduction := config.GetEnv("APP_ENV") == "production"
	c.Cookie(&fiber.Cookie{
		Name:     "access_token",
		Value:    accessToken,
		HTTPOnly: true,
		Secure:   isProduction,
		SameSite: "Strict",
		MaxAge:   15 * 60,
	})


	return c.Status(200).JSON(fiber.Map{
		"success": true,
		"message": "Token refreshed",
	})




 }













//FOR FORGOT PASSWORD
type ForgotPasswordRequest struct {
	Email string `json:"email"`
}

func ForgotPassword(c *fiber.Ctx) error {

	var body ForgotPasswordRequest
	if err := c.BodyParser(&body); err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Invalid request body",
		})
	}

	if body.Email == "" {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Email is required",
		})
	}


	//3. normaize email
	body.Email = strings.ToLower(strings.TrimSpace(body.Email))


	//4. Find user
	var userID string
	err := database.DB.QueryRow(context.Background(),
		"SELECT id FROM users WHERE email = $1", body.Email,
	).Scan(&userID)

	if err != nil {
		return c.Status(404).JSON(fiber.Map{
			"success": false,
			"message": "If an account exists, a password reset link has been sent.",
		})
	}

	//5. Generate secure reset token
	resetToken, err := GenerateResetToken()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	//store token
	key := "reset:" + resetToken
	err = rdb.RedisClient.Set(context.Background(), key, userID, 10*time.Minute).Err()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	// 7. Create reset link
	resetLink := fmt.Sprintf(
		"%s/reset-password?token=%s",
		config.GetEnv("FRONTEND_URL"),
		resetToken,
	)

	// 8. Send email
	err = email.SendResetPasswordEmail(body.Email, resetLink)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Failed to send reset email",
		})
	}

	return c.Status(200).JSON(fiber.Map{
		"success": true,
		"message": "Reset mail has been sent, check email.",
	})

}
