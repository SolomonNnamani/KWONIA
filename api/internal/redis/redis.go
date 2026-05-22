package redis

import (
	"context"
	"log"

	"github.com/redis/go-redis/v9"
	"kaown-api/internal/config"
)

var RedisClient *redis.Client

func ConnectRedis(){
	redisUrl := config.GetEnv("UPSTASH_REDIS_URL")

	opt,err := redis.ParseURL(redisUrl)

	if err != nil{
		log.Fatal("Failed to parse Redis URL:", err)
	}

	client := redis.NewClient(opt)

	_,err = client.Ping(context.Background()).Result()

	if err != nil{
		log.Fatal("Failed to connect to Redis:", err)
	}

	RedisClient = client

	log.Println("Redis connected successfully")


}

