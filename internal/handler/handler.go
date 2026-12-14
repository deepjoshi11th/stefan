package handler

import (
	"encoding/json"
	"io/fs"
	"log"
	"net/http"
	"time"

	"vercel-go-starter/internal/config"
	"vercel-go-starter/internal/game"
	"vercel-go-starter/internal/model"
)

type Handler struct {
	assets     fs.ReadFileFS
	httpClient *http.Client
}

func New(assets fs.ReadFileFS) *Handler {
	return &Handler{
		assets:     assets,
		httpClient: &http.Client{Timeout: 4 * time.Second},
	}
}

func (h *Handler) RegisterRoutes(mux *http.ServeMux) {
	publicFS, _ := fs.Sub(h.assets, "public")
	fileServer := http.FileServer(http.FS(publicFS))
	mux.Handle("/static/", http.StripPrefix("/static/", fileServer))
	mux.Handle("/assets/", fileServer)

	mux.HandleFunc("/", h.handleIndex)
	mux.HandleFunc("/login", h.handleIndex)
	mux.HandleFunc("/favicon.ico", h.handleAsset("public/favicon.svg", "image/svg+xml"))
	mux.HandleFunc("/favicon.svg", h.handleAsset("public/favicon.svg", "image/svg+xml"))
	mux.HandleFunc("/api/config", h.handleConfig)
	mux.HandleFunc("/api/questions", h.handleQuestions)
	mux.HandleFunc("/api/health", h.handleHealth)
}

func (h *Handler) handleIndex(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/" && r.URL.Path != "/login" {
		http.NotFound(w, r)
		return
	}
	data, err := h.assets.ReadFile("public/index.html")
	if err != nil {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(data)
}

func (h *Handler) handleAsset(path, contentType string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		data, err := h.assets.ReadFile(path)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", contentType)
		_, _ = w.Write(data)
	}
}

func supabaseCredentials() (string, string) {
	supabaseURL := config.FirstEnv("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL")
	supabaseKey := config.FirstEnv(
		"SUPABASE_PUBLISHABLE_KEY",
		"SUPABASE_ANON_KEY",
		"NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
		"NEXT_PUBLIC_SUPABASE_ANON_KEY",
	)
	return supabaseURL, supabaseKey
}

func (h *Handler) handleConfig(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	supabaseURL, supabaseKey := supabaseCredentials()

	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, model.PublicConfigResponse{
		SupabaseURL:    supabaseURL,
		SupabaseKey:    supabaseKey,
		Configured:     supabaseURL != "" && supabaseKey != "",
		MinPlayers:     game.MinPlayersPerRoom,
		MaxPlayers:     game.MaxPlayersPerRoom,
		TotalRounds:    game.TotalRounds,
		OAuthProviders: []string{"google"},
	})
}

func (h *Handler) handleQuestions(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	supabaseURL, supabaseKey := supabaseCredentials()
	w.Header().Set("Cache-Control", "no-store")

	if supabaseURL == "" || supabaseKey == "" {
		writeJSON(w, http.StatusServiceUnavailable, model.QuestionsResponse{
			Questions:   []model.Question{},
			Total:       0,
			MinPlayers:  game.MinPlayersPerRoom,
			MaxPlayers:  game.MaxPlayersPerRoom,
			TotalRounds: game.TotalRounds,
			Source:      "supabase",
			Error:       "Supabase credentials are not configured",
		})
		return
	}

	questions, err := game.FetchQuestionsFromSupabase(r.Context(), supabaseURL, supabaseKey, h.httpClient)
	if err != nil {
		log.Printf("error fetching questions from Supabase table: %v", err)
		writeJSON(w, http.StatusServiceUnavailable, model.QuestionsResponse{
			Questions:   []model.Question{},
			Total:       0,
			MinPlayers:  game.MinPlayersPerRoom,
			MaxPlayers:  game.MaxPlayersPerRoom,
			TotalRounds: game.TotalRounds,
			Source:      "supabase",
			Error:       "Questions could not be loaded from Supabase table public.questions",
		})
		return
	}

	writeJSON(w, http.StatusOK, model.QuestionsResponse{
		Questions:   questions,
		Total:       len(questions),
		MinPlayers:  game.MinPlayersPerRoom,
		MaxPlayers:  game.MaxPlayersPerRoom,
		TotalRounds: game.TotalRounds,
		Source:      "supabase",
	})
}

func (h *Handler) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":      "ok",
		"minPlayers":  game.MinPlayersPerRoom,
		"maxPlayers":  game.MaxPlayersPerRoom,
		"totalRounds": game.TotalRounds,
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
