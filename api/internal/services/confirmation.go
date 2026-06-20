package services

import (
	"fmt"

	"kaown-api/internal/models"
)

//Process expired confirmation screen

func ProcessExpiration(
	match *models.Match,
)error{

	//Match already moved forward
	if match.Status != "waiting_confirmation"{
		return nil
	}

	//Both accepted
	if match.Player1Accepted && match.Player2Accepted{
		match.Status = "confirmed"
		return SaveMatch(match)
	}

	//Nobody accepted
	if !match.Player1Accepted && !match.Player2Accepted{
		match.Status = "expired"
		return SaveMatch(match)
	}

	//Player1 accepted
	if match.Player1Accepted && !match.Player2Accepted{
		match.Status = "expired"
		err := SaveMatch(match)

		if err != nil{
			return err
		}

		fmt.Println("Player2 cooldown")
		fmt.Println("Player1 requeue")

		return nil

	}



	//Player2 accepted
	if !match.Player1Accepted && match.Player2Accepted{
		match.Status = "expired"
		err  := SaveMatch(match)

		if err != nil{
			return err
		}

		fmt.Println("Player1 cooldown")
		fmt.Println("Player2 requeue")

		return nil



	}

return nil


}






