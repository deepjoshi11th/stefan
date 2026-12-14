package model

type Question struct {
	ID     int    `json:"id"`
	Prompt string `json:"prompt"`
}

type QuestionsResponse struct {
	Questions   []Question `json:"questions"`
	Total       int        `json:"total"`
	MinPlayers  int        `json:"minPlayers"`
	MaxPlayers  int        `json:"maxPlayers"`
	TotalRounds int        `json:"totalRounds"`
	Source      string     `json:"source,omitempty"`
	Error       string     `json:"error,omitempty"`
}

type PublicConfigResponse struct {
	SupabaseURL    string   `json:"supabaseUrl"`
	SupabaseKey    string   `json:"supabaseKey"`
	Configured     bool     `json:"configured"`
	MinPlayers     int      `json:"minPlayers"`
	MaxPlayers     int      `json:"maxPlayers"`
	TotalRounds    int      `json:"totalRounds"`
	OAuthProviders []string `json:"oauthProviders"`
}
