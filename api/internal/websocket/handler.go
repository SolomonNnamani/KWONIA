package websocket

import (
	"log"

	"github.com/gofiber/contrib/websocket"

	"kaown-api/internal/auth"
)


//HandleConnection authenticates and manages a websocket connection
func HandleConnection(c *websocket.Conn){
	log.Println("websocket handler reached")

	//1. Read access token cookie
	accessToken := c.Cookies("access_token")

	if accessToken == ""{
		log.Println(
	"access token found:",
	accessToken != "",
)
		c.Close()
		return
	}

	

	//2. validate JWT
	claims, err := auth.ParseToken(accessToken)

	if err != nil{
		c.Close()
		return
	}

	//3. extract authenticated user ID
	userID := claims.UserID

	//4. register connection in websocket hub
	HubInstance.Register(userID, c)
	log.Printf("websocket connected: %s", userID)

	

	//5. cleanup when connection closes
	defer func(){
		HubInstance.Unregister(userID, c)
		c.Close()
	}()

	//6. Keep connection alive until client disconnects
	for {
		if _, _, err := c.ReadMessage(); err != nil{
			log.Printf("websocket disconnected: %s", userID,)
			break
		}
	}


}



