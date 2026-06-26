package websocket


// 1. Event defines the structure of every websocket message
type Event struct {
	Type string      `json:"type"`
	Data interface{} `json:"data"`
}

//2. Event type constants prevent hardcoded strings throughout the codebase
const (
	EventMatchFound     = "MATCH_FOUND"
	EventMatchAccepted  = "MATCH_ACCEPTED"
	EventMatchConfirmed = "MATCH_CONFIRMED"
	EventMatchExpired   = "MATCH_EXPIRED"
	EventPlayerRequeued = "PLAYER_REQUEUED"
)

