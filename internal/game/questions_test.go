package game

import (
	"context"
	"io"
	"net/http"
	"strings"
	"testing"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func TestGameLimits(t *testing.T) {
	if MinPlayersPerRoom != 4 {
		t.Fatalf("expected MinPlayersPerRoom = 4, got %d", MinPlayersPerRoom)
	}
	if MaxPlayersPerRoom != 10 {
		t.Fatalf("expected MaxPlayersPerRoom = 10, got %d", MaxPlayersPerRoom)
	}
	if TotalRounds != 10 {
		t.Fatalf("expected TotalRounds = 10, got %d", TotalRounds)
	}
}

func TestFetchQuestionsFromSupabase(t *testing.T) {
	client := &http.Client{
		Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
			if r.URL.Path != "/rest/v1/questions" {
				t.Fatalf("unexpected path: %s", r.URL.Path)
			}
			if got := r.Header.Get("apikey"); got != "test_key" {
				t.Fatalf("unexpected apikey header: %q", got)
			}
			return &http.Response{
				StatusCode: http.StatusOK,
				Header:     http.Header{"Content-Type": []string{"application/json"}},
				Body:       io.NopCloser(strings.NewReader(`[{"id":101,"prompt":"Supabase prompt for {player}"}]`)),
			}, nil
		}),
	}

	qs, err := FetchQuestionsFromSupabase(context.Background(), "https://demo.supabase.co", "test_key", client)
	if err != nil {
		t.Fatalf("FetchQuestionsFromSupabase error: %v", err)
	}
	if len(qs) != 1 || qs[0].ID != 101 || !strings.Contains(qs[0].Prompt, "{player}") {
		t.Fatalf("unexpected questions: %+v", qs)
	}
}

func TestFetchQuestionsFromSupabaseEmptyTable(t *testing.T) {
	client := &http.Client{
		Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
			return &http.Response{
				StatusCode: http.StatusOK,
				Header:     http.Header{"Content-Type": []string{"application/json"}},
				Body:       io.NopCloser(strings.NewReader(`[]`)),
			}, nil
		}),
	}

	_, err := FetchQuestionsFromSupabase(context.Background(), "https://demo.supabase.co", "test_key", client)
	if err == nil {
		t.Fatal("expected error when Supabase questions table returns 0 rows")
	}
}

func TestFormatQuestion(t *testing.T) {
	got := FormatQuestion("If {player} ran for mayor, what happens?", "Stefan")
	want := "If Stefan ran for mayor, what happens?"
	if got != want {
		t.Fatalf("got %q, want %q", got, want)
	}

	fallback := FormatQuestion("Ask {player} why", "   ")
	if fallback != "Ask Someone why" {
		t.Fatalf("expected fallback name, got %q", fallback)
	}
}
