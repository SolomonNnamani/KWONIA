package email


import (
	"log"

	"github.com/resend/resend-go/v2"
"kaown-api/internal/config"
)

var Client *resend.Client

func ConnectResend(){
	apiKey := config.GetEnv("RESEND_API_KEY")

	

	Client = resend.NewClient(apiKey)

	log.Println("Resend connected successfully")


}

