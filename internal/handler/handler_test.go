package handler

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"vercel-go-starter/internal/model"
)

func testHandler() *Handler {
	return &Handler{
		assets: fstest.MapFS{
			"public/index.html": {Data: []byte("<!DOCTYPE html><title>રમો</title>")},
		},
	}
}

func TestConfigAndQuestionsEndpoints(t *testing.T) {
	t.Setenv("SUPABASE_URL", "https://demo.supabase.co")
	t.Setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_demo_123")

	mux := http.NewServeMux()
	h := testHandler()
	mux.HandleFunc("/api/config", h.handleConfig)
	mux.HandleFunc("/api/questions", h.handleQuestions)
	mux.HandleFunc("/api/health", h.handleHealth)

	// 1. /api/config
	req := httptest.NewRequest(http.MethodGet, "/api/config", nil)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("/api/config status = %d, want 200", rec.Code)
	}
	var cfg model.PublicConfigResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &cfg); err != nil {
		t.Fatalf("decode /api/config: %v", err)
	}
	if !cfg.Configured || cfg.SupabaseURL != "https://demo.supabase.co" || cfg.SupabaseKey != "sb_publishable_demo_123" {
		t.Fatalf("unexpected config: %+v", cfg)
	}
	if cfg.MaxPlayers != 10 || cfg.TotalRounds != 10 {
		t.Fatalf("unexpected limits: %+v", cfg)
	}

	// 2. /api/questions
	qReq := httptest.NewRequest(http.MethodGet, "/api/questions", nil)
	qRec := httptest.NewRecorder()
	mux.ServeHTTP(qRec, qReq)
	if qRec.Code != http.StatusOK {
		t.Fatalf("/api/questions status = %d, want 200", qRec.Code)
	}
	var qResp model.QuestionsResponse
	if err := json.Unmarshal(qRec.Body.Bytes(), &qResp); err != nil {
		t.Fatalf("decode /api/questions: %v", err)
	}
	if qResp.Total != 10 || len(qResp.Questions) != 10 {
		t.Fatalf("expected 10 questions, got %+v", qResp)
	}
	for _, q := range qResp.Questions {
		if !strings.Contains(q.Prompt, "{player}") {
			t.Errorf("question %d missing {player}: %q", q.ID, q.Prompt)
		}
	}

	// 3. /api/health
	hReq := httptest.NewRequest(http.MethodGet, "/api/health", nil)
	hRec := httptest.NewRecorder()
	mux.ServeHTTP(hRec, hReq)
	if hRec.Code != http.StatusOK {
		t.Fatalf("/api/health status = %d, want 200", hRec.Code)
	}
}

func TestConfigUnconfiguredWhenMissingEnv(t *testing.T) {
	t.Setenv("SUPABASE_URL", "")
	t.Setenv("NEXT_PUBLIC_SUPABASE_URL", "")
	t.Setenv("SUPABASE_PUBLISHABLE_KEY", "")
	t.Setenv("SUPABASE_ANON_KEY", "")
	t.Setenv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "")
	t.Setenv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "")

	mux := http.NewServeMux()
	h := testHandler()
	mux.HandleFunc("/api/config", h.handleConfig)

	req := httptest.NewRequest(http.MethodGet, "/api/config", nil)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)

	var cfg model.PublicConfigResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &cfg); err != nil {
		t.Fatalf("decode /api/config: %v", err)
	}
	if cfg.Configured {
		t.Fatalf("expected Configured=false when env vars are unset")
	}
}

func TestIndexAndLoginRoutes(t *testing.T) {
	mux := http.NewServeMux()
	h := testHandler()
	h.RegisterRoutes(mux)

	for _, tc := range []struct {
		path string
		want int
	}{
		{path: "/", want: http.StatusOK},
		{path: "/login", want: http.StatusOK},
		{path: "/does-not-exist", want: http.StatusNotFound},
	} {
		req := httptest.NewRequest(http.MethodGet, tc.path, nil)
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		if rec.Code != tc.want {
			t.Errorf("GET %s status = %d, want %d", tc.path, rec.Code, tc.want)
		}
	}
}

var _ = fstest.MapFS{}
