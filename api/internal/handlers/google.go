package handlers

import (
	"context"
	"encoding/json"
	"io"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
	"kaown-api/internal/auth"
	"kaown-api/internal/config"
	"kaown-api/internal/database"
	rdb "kaown-api/internal/redis"
)

// Google user info shape
type GoogleUser struct {
	ID            string `json:"id"`
	Email         string `json:"email"`
	Name          string `json:"name"`
	Picture       string `json:"picture"`
	VerifiedEmail bool   `json:"verified_email"`
}

func googleOAuthConfig() *oauth2.Config {
	return &oauth2.Config{
		ClientID:     config.GetEnv("GOOGLE_CLIENT_ID"),
		ClientSecret: config.GetEnv("GOOGLE_CLIENT_SECRET"),
		RedirectURL:  config.GetEnv("BACKEND_URL") + "/api/auth/google/callback",
		Scopes: []string{
			"https://www.googleapis.com/auth/userinfo.email",
			"https://www.googleapis.com/auth/userinfo.profile",
		},
		Endpoint: google.Endpoint,
	}
}

// Step 1 - redirect user to Google
func GoogleLogin(c *fiber.Ctx) error {
	config := googleOAuthConfig()
	url := config.AuthCodeURL("kaown-state", oauth2.AccessTypeOffline)
	return c.Redirect(url)
}

//Step 2 - handle Google callback

func GoogleCallback(c *fiber.Ctx) error {
	// 1. Get code from Google
	code := c.Query("code")
	if code == "" {
		return c.Redirect(config.GetEnv("FRONTEND_URL") + "/sign-in?error=google_failed")
	}

	//2. Echange code for token
	oauthConfig := googleOAuthConfig()
	token, err := oauthConfig.Exchange(context.Background(), code)
	if err != nil {
		return c.Redirect(config.GetEnv("FRONTEND_URL") + "/sign-in?error=google_failed")
	}

	//3. Get user Info from Google
	client := oauthConfig.Client(context.Background(), token)
	resp, err := client.Get("https://www.googleapis.com/oauth2/v2/userinfo")
	if err != nil {
		return c.Redirect(config.GetEnv("FRONTEND_URL") + "/sign-in?error=google_failed")
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return c.Redirect(config.GetEnv("FRONTEND_URL") + "/sign-in?error=google_failed")
	}

	var googleUser GoogleUser
	if err := json.Unmarshal(body, &googleUser); err != nil {
		return c.Redirect(config.GetEnv("FRONTEND_URL") + "/sign-in?error=google_failed")
	}

	//4. Check if email exists in DB

	var userID string
	var authProvider string
	var onboardingCompleted bool

	err = database.DB.QueryRow(context.Background(),
		"SELECT id, auth_provider, onboarding_completed FROM users WHERE email = $1",
		googleUser.Email,
	).Scan(&userID, &authProvider, &onboardingCompleted)

	if err != nil {
		// 5a. User doesn't exist — create new account
		username := strings.ToLower(strings.ReplaceAll(googleUser.Name, " ", "_"))
		referralCode := generateReferralCode()

		err = database.DB.QueryRow(context.Background(),
			`INSERT INTO users 
				(full_name, username, email, auth_provider, is_verified, referral_code)
			VALUES ($1, $2, $3, 'google', true, $4)
			RETURNING id, onboarding_completed`,
			googleUser.Name,
			username,
			googleUser.Email,
			referralCode,
		).Scan(&userID, &onboardingCompleted)
		if err != nil {
			return c.Redirect(config.GetEnv("FRONTEND_URL") + "/sign-in?error=google_failed")
		}

	} else if authProvider == "email" {
		// 5b. Email exists but registered with password
		return c.Redirect(config.GetEnv("FRONTEND_URL") + "/sign-in?error=email_exists")
	}

	//6. Generate tokens
	accessToken, err := auth.GenerateAccessToken(userID, googleUser.Email)
	if err != nil {
		return c.Redirect(config.GetEnv("FRONTEND_URL") + "/sign-in?error=google_failed")
	}

	refreshToken, err := auth.GenerateRefreshToken(userID)
	if err != nil {
		return c.Redirect(config.GetEnv("FRONTEND_URL") + "/sign-in?error=google_failed")
	}

	// 7. Store refresh token in Redis
	key := "refresh:" + userID
	err = rdb.RedisClient.Set(context.Background(), key, refreshToken, 60*24*time.Hour).Err()
	if err != nil {
		return c.Redirect(config.GetEnv("FRONTEND_URL") + "/sign-in?error=google_failed")
	}

	// 8. Set HttpOnly cookies
	isProduction := config.GetEnv("APP_ENV") == "production"

	c.Cookie(&fiber.Cookie{
		Name:     "access_token",
		Value:    accessToken,
		HTTPOnly: true,
		Secure:   isProduction,
		SameSite: "Strict",
		MaxAge:   15 * 60,
	})

	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    refreshToken,
		HTTPOnly: true,
		Secure:   isProduction,
		SameSite: "Strict",
		MaxAge:   60 * 24 * 60 * 60,
	})

	// 9. Redirect frontend based on onboarding status
	if !onboardingCompleted {
		return c.Redirect(config.GetEnv("FRONTEND_URL") + "/choose-username")
	}

	return c.Redirect(config.GetEnv("FRONTEND_URL") + "/home")

}
