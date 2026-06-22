package models

type Match struct {
	ID      string `json:"id"`
	Player1 string `json:"player1"`
	Player2 string `json:"player2"`
	Format string `json:"format"`
	Stake  int    `json:"stake"`
	Player1Accepted bool `json:"player1Accepted"`
	Player2Accepted bool `json:"player2Accepted"`
	Status string `json:"status"`
	CreatedAt int64 `json:"createdAt"`
	ExpiresAt int64 `json:"expiresAt"`
}

type AcceptMatchRequest struct {
	UserID string `json:"userId"`
}
