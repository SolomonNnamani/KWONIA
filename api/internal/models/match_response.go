package models

// MatchPlayer represents the public player information shared throughout matchmaking and gameplay.
type MatchPlayer struct {
	ID       string `json:"id"`
	Username string `json:"username"`

	// Profile
	AvatarURL *string `json:"avatarUrl,omitempty"`

	// Progression
	Level *int `json:"level,omitempty"`
	Rank  *string `json:"rank,omitempty"`

	// Economy
	CurrentGK *int `json:"currentGK,omitempty"`

	// Statistics
	WinStreak   *int `json:"winStreak,omitempty"`
	TotalMatches *int `json:"totalMatches,omitempty"`
	Wins         *int `json:"wins,omitempty"`
	Losses       *int `json:"losses,omitempty"`
	WinRate      *float64 `json:"winRate,omitempty"`
}

// MatchResponse represents the public match returned to clients.
type MatchResponse struct {
	ID string `json:"id"`

	Player1 MatchPlayer `json:"player1"`
	Player2 MatchPlayer `json:"player2"`

	Format string `json:"format"`
	Stake  int    `json:"stake"`

	Player1Accepted bool `json:"player1Accepted"`
	Player2Accepted bool `json:"player2Accepted"`

	Status string `json:"status"`

	CreatedAt int64 `json:"createdAt"`
	ExpiresAt int64 `json:"expiresAt"`
}