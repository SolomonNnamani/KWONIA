package services

import (
	"context"
	"sync"

	"kaown-api/internal/database"
	"kaown-api/internal/models"
)

// GetPlayer retrieves the public player information used throughout the game.
func GetPlayer(userID string) (*models.MatchPlayer, error) {

	//1. Create the player response
	player := &models.MatchPlayer{}

	// 2. Load the player's public profile.
	err := database.DB.QueryRow(context.Background(), 
	`SELECT id, username FROM users WHERE id = $1  `,
	userID,
).Scan(&player.ID, &player.Username,)

if err != nil{
	return nil, err
}

//3. Return the player
return player, nil
}

// BuildMatchResponse converts an internal match into a frontend response.
func BuildMatchResponse(match *models.Match) (*models.MatchResponse, error){
	// 1. run both player lookups concurrently instead of sequentially — the
	// match's ExpiresAt is already stamped before this function even runs, so
	// every millisecond spent here is silently eaten out of the 30s countdown
	// before the player ever sees the modal. Two sequential DB round trips
	// was real, avoidable latency sitting on top of that clock.
	var player1, player2 *models.MatchPlayer
	var err1, err2 error
	var wg sync.WaitGroup

	wg.Add(2)

	go func() {
		defer wg.Done()
		player1, err1 = GetPlayer(match.Player1)
	}()

	go func(){
		defer wg.Done()
		player2,err2 = GetPlayer(match.Player2)
	}()
	wg.Wait()

	// 2. surface either failure — don't silently build a half-populated response
	if err1 != nil{
		return nil, err1
	}

	if err2 != nil{
		return nil, err2
	}







// 3. Build the frontend match response.
	return &models.MatchResponse{
		ID: match.ID,

		Player1: *player1,
		Player2: *player2,

		Format: match.Format,
		Stake:  match.Stake,

		Player1Accepted: match.Player1Accepted,
		Player2Accepted: match.Player2Accepted,

		Status: match.Status,

		CreatedAt: match.CreatedAt,
		ExpiresAt: match.ExpiresAt,
	}, nil



}