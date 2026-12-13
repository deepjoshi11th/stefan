package game

import (
	"strings"
	"testing"
)

func TestStaticQuestionsCountAndPlaceholders(t *testing.T) {
	questions := StaticQuestions()
	if len(questions) != 10 {
		t.Fatalf("expected 10 static questions, got %d", len(questions))
	}

	seenIDs := make(map[int]bool, len(questions))
	for _, q := range questions {
		if q.ID < 1 || q.ID > 10 {
			t.Errorf("unexpected question ID %d", q.ID)
		}
		if seenIDs[q.ID] {
			t.Errorf("duplicate question ID %d", q.ID)
		}
		seenIDs[q.ID] = true
		if !strings.Contains(q.Prompt, "{player}") {
			t.Errorf("question %d missing {player} placeholder: %q", q.ID, q.Prompt)
		}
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
