package models

// SessionRecoveryResponse represents everything the frontend needs to restore a player's session.
type SessionRecovery struct {
	State    string      `json:"state"`
	Queue    interface{} `json:"queue"`
	Match    interface{} `json:"match"`
	Cooldown interface{} `json:"cooldown"`
}

// QueueRecovery represents an active matchmaking queue.
type QueueRecovery struct {
	Format               string `json:"format"`
	Stake                int    `json:"stake"`
	EstimatedWaitSeconds int    `json:"estimatedWaitSeconds"`
	JoinedAt             int64  `json:"joinedAt"`
}

// CooldownRecovery represents an active cooldown.
type CooldownRecovery struct {
	RemainingSeconds int64 `json:"remainingSeconds"`
	ExpiresAt        int64 `json:"expiresAt"`
}