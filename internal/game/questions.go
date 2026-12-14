package game

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"vercel-go-starter/internal/model"
)

const (
	MinPlayersPerRoom = 4
	MaxPlayersPerRoom = 10
	TotalRounds       = 10
)

var defaultHTTPClient = &http.Client{Timeout: 4 * time.Second}

// FetchQuestionsFromSupabase queries active prestored questions from the Supabase public.questions table via PostgREST.
func FetchQuestionsFromSupabase(ctx context.Context, supabaseURL, supabaseKey string, client *http.Client) ([]model.Question, error) {
	baseURL := strings.TrimRight(strings.TrimSpace(supabaseURL), "/")
	key := strings.TrimSpace(supabaseKey)
	if baseURL == "" || key == "" {
		return nil, errors.New("supabase credentials not configured")
	}
	if client == nil {
		client = defaultHTTPClient
	}

	endpoint := baseURL + "/rest/v1/questions?select=id,prompt&is_active=eq.true&order=sort_order.asc,id.asc"
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, fmt.Errorf("build supabase questions request: %w", err)
	}
	req.Header.Set("apikey", key)
	req.Header.Set("Authorization", "Bearer "+key)
	req.Header.Set("Accept", "application/json")

	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("query supabase questions: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("supabase questions returned status %d", resp.StatusCode)
	}

	var questions []model.Question
	if err := json.NewDecoder(resp.Body).Decode(&questions); err != nil {
		return nil, fmt.Errorf("decode supabase questions: %w", err)
	}
	if len(questions) == 0 {
		return nil, errors.New("supabase questions table returned 0 active rows")
	}

	return questions, nil
}

// FormatQuestion substitutes {player} placeholders with the target player's display name.
func FormatQuestion(template, playerName string) string {
	name := strings.TrimSpace(playerName)
	if name == "" {
		name = "Someone"
	}
	return strings.ReplaceAll(template, "{player}", name)
}
