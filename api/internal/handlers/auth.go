package handlers

import (
	"context"
	"strings"

	"github.com/gofiber/fiber/v2"
	"math/rand"

	"kaown-api/internal/auth"
	"kaown-api/internal/database"
	"kaown-api/internal/models"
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
