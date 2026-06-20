package models


type JoinQueueRequest struct {
	UserID string `json:"userId"`
	Format string `json:"format"`
	Stake  int    `json:"stake"`
}

type LeaveQueueRequest struct {
	UserID string `json:"userId"`
	Format string `json:"format"`
	Stake  int    `json:"stake"`
}