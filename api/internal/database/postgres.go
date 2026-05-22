package database

import (
	"context"
	"log"

	"github.com/jackc/pgx/v5/pgxpool"
	"kaown-api/internal/config"
)

var DB *pgxpool.Pool

func ConnectDB() {
	dbUrl := config.GetEnv("DATABASE_URL")

	db, err := pgxpool.New(context.Background(), dbUrl)

	if err != nil {
		log.Fatal("Failed to connect to database:", err)
	}

	err = db.Ping(context.Background())

	if err != nil {
		log.Fatal("Failed to connect to PostgreSQL:", err)
	}

	DB = db
	log.Println("PostgreSQL connected successfully")

}
