package websocket

import (
	"sync"

	"github.com/gofiber/contrib/websocket"
)

// Hub stores active websocket connections
type Hub struct {
	mu    sync.RWMutex                        // guards access to conns so multiple goroutines can read/write it safely without crashing
	conns map[string]map[*websocket.Conn]bool // maps a userID to the set of all WebSocket connections that user currently has open
}

// NewHub crreates a fresh websocket hub
func NewHub() *Hub {
	return &Hub{
		conns: make(map[string]map[*websocket.Conn]bool),
	}
}

// Register  adds a websocket connection to a user
func (h *Hub) Register(userID string, conn *websocket.Conn) {
	//lock hub for writing
	h.mu.Lock()
	defer h.mu.Unlock()

	//2. create user bucket if it doesn't exist
	if h.conns[userID] == nil {
		h.conns[userID] = make(map[*websocket.Conn]bool)
	}

	//3. store connection
	h.conns[userID][conn] = true

}

// Unregister removes a websocket connection
func (h *Hub) Unregister(
	userID string,
	conn *websocket.Conn,
) {
	//1. Lock Hub for writing
	h.mu.Lock()
	defer h.mu.Unlock()

	//2. user doesn't exist
	if h.conns[userID] == nil {
		return
	}

	//3. remove this specific connection
	delete(h.conns[userID], conn)

	//4. remove user bucket if empty
	if len(h.conns[userID]) == 0 {
		delete(h.conns, userID)

	}

}

// SendToUser sends an event to all active connections of a user
func (h *Hub) SendToUser(userID string, event interface{}) error {
	// 1. lock just long enough to grab a snapshot of this user's connections
	h.mu.RLock()
	connections := make([]*websocket.Conn, 0, len(h.conns[userID]))
	for conn := range h.conns[userID] {
		connections = append(connections, conn)
	}
	h.mu.RUnlock()

	// 2. lock is now released — safe to do slow network I/O without blocking the hub
	var lastErr error
	for _, conn := range connections {
		if err := conn.WriteJSON(event); err != nil {
			lastErr = err
			continue // keep sending to other connections even if one fails
		}
	}

	return lastErr
}


// HubInstance is the application's shared websocket hub
var HubInstance = NewHub()
