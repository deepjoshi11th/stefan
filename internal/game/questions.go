package game

import (
	"strings"

	"vercel-go-starter/internal/model"
)

const (
	MaxPlayersPerRoom = 10
	TotalRounds       = 10
)

var staticQuestions = []model.Question{
	{ID: 1, Prompt: "If {player} were arrested at 2 AM, what would the police report say?"},
	{ID: 2, Prompt: "What is the one thing {player} would embarrassingly spend their lottery winnings on?"},
	{ID: 3, Prompt: "If {player} had a warning label on their forehead, what would it read?"},
	{ID: 4, Prompt: "What is {player}'s most questionable 3 AM search history entry?"},
	{ID: 5, Prompt: "If {player} got kicked out of the group chat, what message caused it?"},
	{ID: 6, Prompt: "What reality TV show would {player} get eliminated from on Day 1, and why?"},
	{ID: 7, Prompt: "What would the title of {player}'s wildly exaggerated autobiography be?"},
	{ID: 8, Prompt: "If {player} became CEO of a startup tomorrow, what useless product would they pitch?"},
	{ID: 9, Prompt: "What petty reason would make {player} walk out of a first date immediately?"},
	{ID: 10, Prompt: "When {player} texts \"I'm 5 minutes away,\" what are they actually doing right now?"},
}

// StaticQuestions returns a copy of the 10 fixed Psych questions with {player} placeholders.
func StaticQuestions() []model.Question {
	out := make([]model.Question, len(staticQuestions))
	copy(out, staticQuestions)
	return out
}

// FormatQuestion substitutes {player} placeholders with the target player's display name.
func FormatQuestion(template, playerName string) string {
	name := strings.TrimSpace(playerName)
	if name == "" {
		name = "Someone"
	}
	return strings.ReplaceAll(template, "{player}", name)
}
