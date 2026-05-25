package models

import "time"

type User struct {
	ID           string    `db:"id"`
	FullName     string    `db:"full_name"`
	Username     string    `db:"username"`
	Email        string    `db:"email"`
	PhoneNumber  *string    `db:"phone_number"`
	
	ReferralCode string    `db:"referral_code"`
	ReferredBy   *string   `db:"referred_by"`
	PasswordHash *string    `db:"password_hash"`
	IsVerified   bool      `db:"is_verified"`
	CreatedAt    time.Time `db:"created_at"`
	UpdatedAt    time.Time `db:"updated_at"`
	OnboardingCompleted bool `db:"onboarding_completed"`
	AuthProvider string `db:"auth_provider"`
	UsernameSet bool `db:"username_set"`
}
