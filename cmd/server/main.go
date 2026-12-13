package main

import (
	"log"
	"net/http"
	"os"

	starter "vercel-go-starter"
	"vercel-go-starter/internal/config"
	"vercel-go-starter/internal/handler"
)

func main() {
	config.LoadDotEnv(".env.local", ".env")

	mux := http.NewServeMux()
	h := handler.New(starter.StaticFiles)
	h.RegisterRoutes(mux)

	port := os.Getenv("PORT")
	if port == "" {
		port = "3000"
	}

	log.Printf("Psych group server listening on http://localhost:%s", port)
	if err := http.ListenAndServe(":"+port, mux); err != nil {
		log.Fatal(err)
	}
}
