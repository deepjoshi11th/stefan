package handler

import (
	"encoding/json"
	"io/fs"
	"net/http"

	"vercel-go-starter/internal/config"
	"vercel-go-starter/internal/game"
	"vercel-go-starter/internal/model"
)

type Handler struct {
	assets fs.ReadFileFS
}

func New(assets fs.ReadFileFS) *Handler {
	return &Handler{assets: assets}
}

func (h *Handler) RegisterRoutes(mux *http.ServeMux) {
	publicFS, _ := fs.Sub(h.assets, "public")
	mux.Handle("/static/", http.StripPrefix("/static/", http.FileServer(http.FS(publicFS))))

	mux.HandleFunc("/", h.handleIndex)
	mux.HandleFunc("/login", h.handleIndex)
	mux.HandleFunc("/styles.css", h.handleAsset("public/styles.css", "text/css; charset=utf-8"))
	mux.HandleFunc("/app.js", h.handleAsset("public/app.js", "application/javascript; charset=utf-8"))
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

func (h *Handler) handleConfig(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	supabaseURL := config.FirstEnv("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL")
	supabaseKey := config.FirstEnv(
		"SUPABASE_PUBLISHABLE_KEY",
		"SUPABASE_ANON_KEY",
		"NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
		"NEXT_PUBLIC_SUPABASE_ANON_KEY",
	)

	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, model.PublicConfigResponse{
		SupabaseURL:    supabaseURL,
		SupabaseKey:    supabaseKey,
		Configured:     supabaseURL != "" && supabaseKey != "",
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
	questions := game.StaticQuestions()
	writeJSON(w, http.StatusOK, model.QuestionsResponse{
		Questions:   questions,
		Total:       len(questions),
		MaxPlayers:  game.MaxPlayersPerRoom,
		TotalRounds: game.TotalRounds,
	})
}

func (h *Handler) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":      "ok",
		"maxPlayers":  game.MaxPlayersPerRoom,
		"totalRounds": game.TotalRounds,
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
