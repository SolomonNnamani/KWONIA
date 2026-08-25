package handlers

import (
	"context"
	"fmt"

	"log"
	"strings"
	"time"

	cryptoRand "crypto/rand"
	"encoding/hex"
	"math/rand"

	"github.com/gofiber/fiber/v2"

	"kaown-api/internal/auth"
	"kaown-api/internal/services"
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

	// Google users have no password
	if user.PasswordHash == nil {
		return c.Status(401).JSON(fiber.Map{
			"success": false,
			"message": "This account uses Google sign in. Please continue with Google.",
		})
	}

	//5. Check password
	if !auth.CheckPassword(body.Password, *user.PasswordHash) {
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

	isProduction :=true //config.GetEnv("APP_ENV") == "production"

	//9. Set HttpOnly Cookies
	c.Cookie(&fiber.Cookie{
		Name:     "access_token",
		Value:    accessToken,
		HTTPOnly: true,
		Secure:   isProduction, // set to true in production
		SameSite: "None",
		 Path:     "/",
		MaxAge:   15 * 60, // 15 minutes in seconds
	})

	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    refreshToken,
		HTTPOnly: true,
		Secure:   isProduction, // set to true in production
		SameSite: "None",
		Path:     "/",
		MaxAge:   30 * 24 * 60 * 60, // 30 days in seconds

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

// REFRESH TOKEN ENDPOINT
func RefreshToken(c *fiber.Ctx) error {
	// 1. Get refresh token from cookie
	refreshToken := c.Cookies("refresh_token")
	if refreshToken == "" {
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
	if err != nil || stored != refreshToken {
		//mismatch = old/stolen token reused - kill the session
		rdb.RedisClient.Del(
			context.Background(),
			key,
		)
		return c.Status(401).JSON(fiber.Map{
			"success": false,
			"message": "Session expired. Please sign in again.",
		})
	}

	//rotate: new refresh token replaces old one in Redis immediately
	newRefreshToken, err := auth.GenerateRefreshToken(claims.UserID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}
	if err := rdb.RedisClient.Set(context.Background(), key, newRefreshToken, 30*24*time.Hour).Err(); err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	//4. Generate new access token
	accessToken, err := auth.GenerateAccessToken(claims.UserID, claims.Email)
	if err != nil {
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
		SameSite: "None",
		Path:     "/",
		MaxAge:   15 * 60,
	})
	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    newRefreshToken,
		HTTPOnly: true,
		Secure:   isProduction,
		SameSite: "None",
		Path:     "/",
		MaxAge:   30 * 24 * 60 * 60,
	})

	return c.Status(200).JSON(fiber.Map{
		"success": true,
		"message": "Token refreshed",
	})

}

// FOR FORGOT PASSWORD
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
		return c.Status(200).JSON(fiber.Map{
			"success": true,
			"message": "If an account exists with this email, a reset link has been sent.",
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

	//6. store token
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

// FOR RESETPASSWORD
type ResetPasswordRequest struct {
	Token    string `json:"token"`
	Password string `json:"password"`
}

func ResetPassword(c *fiber.Ctx) error {
	log.Println("Reaching Reset-Password")
	//1. Parse body
	var body ResetPasswordRequest
	if err := c.BodyParser(&body); err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Invalid request body",
		})
	}

	//2. Validate

	if body.Token == "" || body.Password == "" {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Token and password are required",
		})
	}

	// 3. Get userID from Redis using token
	key := "reset:" + body.Token
	userID, err := rdb.RedisClient.Get(context.Background(), key).Result()
	if err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Reset link is invalid or has expired",
		})
	}

	// 4. Hash new password
	hashedPassword, err := auth.HashPassword(body.Password)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	// 5. Update password in DB
	_, err = database.DB.Exec(context.Background(),
		"UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
		hashedPassword, userID,
	)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	//6. Delete reset token from Redis
	rdb.RedisClient.Del(context.Background(), key)

	// 7. Delete refresh token from Redis — force re-login
	rdb.RedisClient.Del(context.Background(), "refresh:"+userID)

	return c.Status(200).JSON(fiber.Map{
		"success": true,
		"message": "Password reset successful. Please sign in.",
	})

}

func Logout(c *fiber.Ctx) error {
	// userID from the authenticated cookie (middleware.Protected already
	// validated this before the request reached here)
	userID := c.Locals("userID").(string)

	// logging out is a deliberate, clean exit — proactively pull the player
	// out of any active queue so a future login never silently resumes a
	// search they explicitly walked away from. Anything NOT covered by this
	// (token expiring naturally, malfunctions, crashes) is already handled by
	// presence TTL + the ghost sweep worker within about a minute regardless —
	// this is purely the "make the common explicit-logout case instant" path.
	if queueInfo, err := services.GetUserQueue(userID); err == nil && queueInfo != "" {
		format, stake, _ := services.ParseQueueInfo(queueInfo)
		if err := services.RemoveUserFromQueue(format, stake, userID); err != nil {
			log.Printf("logout: failed to remove %s from queue: %v", userID, err)
		}
		services.ClearUserQueue(userID)
	}

	// 1. Get refresh token from cookie
	refreshToken := c.Cookies("refresh_token")

	if refreshToken != "" {
		//2. Parse token to get userID
		claims, err := auth.ParseToken(refreshToken)
		if err == nil {
			//3. Delete refresh token from Redis
			rdb.RedisClient.Del(context.Background(), "refresh:"+claims.UserID)
		}
	}

	// 4. Clear both cookies
	isProduction := config.GetEnv("APP_ENV") == "production"

	c.Cookie(&fiber.Cookie{
		Name:     "access_token",
		Value:    "",
		HTTPOnly: true,
		Secure:   isProduction,
		SameSite: "Strict",
		MaxAge:   -1,
	})

	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    "",
		HTTPOnly: true,
		Secure:   isProduction,
		SameSite: "Strict",
		MaxAge:   -1,
	})

	return c.Status(200).JSON(fiber.Map{
		"success": true,
		"message": "Logged out successfully",
	})

}

//Paste in frontend when ready
/*
const handleLogout = async () => {
  try {
    await api.post("/api/auth/logout")
    window.location.href = "/sign-in"
  } catch {
    window.location.href = "/sign-in"
  }
}
*/

//Set Username for google

type SetUsernameRequest struct {
	Username string `json:"username"`
}

func SetUsername(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)

	var body SetUsernameRequest
	if err := c.BodyParser(&body); err != nil {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Invalid request body",
		})
	}

	if body.Username == "" {
		return c.Status(400).JSON(fiber.Map{
			"success": false,
			"message": "Username is required",
		})
	}

	// Check username taken
	var existingID string
	err := database.DB.QueryRow(context.Background(),
		"SELECT id FROM users WHERE username = $1", body.Username,
	).Scan(&existingID)

	if err == nil {
		return c.Status(409).JSON(fiber.Map{
			"success": false,
			"message": "Username already taken",
		})
	}

	// Update username
	_, err = database.DB.Exec(context.Background(),
		"UPDATE users SET username = $1, username_set = true, updated_at = NOW() WHERE id = $2",
		body.Username, userID,
	)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"success": false,
			"message": "Something went wrong",
		})
	}

	return c.Status(200).JSON(fiber.Map{
		"success": true,
		"message": "Username set successfully",
	})
}

// 1. Me — recovers the authenticated user after a page refresh
func Me(c *fiber.Ctx) error {
	// 2. userID was already validated and set by middleware.Protected
	userID := c.Locals("userID").(string)

	//3. Only select fields that actually exist on models.User
	var user models.User
	err := database.DB.QueryRow(context.Background(),
		`SELECT id, full_name, username, email, phone_number, referral_code,
	referred_by, is_verified, onboarding_completed, auth_provider,
	username_set, created_at, updated_at
	FROM users WHERE id = $1`, userID,
	).Scan(
		&user.ID, &user.FullName, &user.Username, &user.Email, &user.PhoneNumber,
		&user.ReferralCode, &user.ReferredBy, &user.IsVerified, &user.OnboardingCompleted,
		&user.AuthProvider, &user.UsernameSet, &user.CreatedAt, &user.UpdatedAt,
	)

	// 4. User row missing — shouldn't normally happen if token was valid, but handle it anyway
	if err != nil {
		return c.Status(404).JSON(fiber.Map{
			"success": false,
			"message": "User not found",
		})
	}

	// 5. Return only real, confirmed fields — frontend store fills the rest from its own defaults
	return c.Status(200).JSON(fiber.Map{
		"success": true,
		"message": "ok",
		"data": fiber.Map{
			"id":                  user.ID,
			"fullName":            user.FullName,
			"username":            user.Username,
			"email":               user.Email,
			"phoneNumber":         user.PhoneNumber,
			"referralCode":        user.ReferralCode,
			"isVerified":          user.IsVerified,
			"onboardingCompleted": user.OnboardingCompleted,
			"authProvider":        user.AuthProvider,
			"usernameSet":         user.UsernameSet,
		},
	})

}
