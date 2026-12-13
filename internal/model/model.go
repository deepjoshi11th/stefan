package model

type Question struct {
	ID     int    `json:"id"`
	Prompt string `json:"prompt"`
}

type QuestionsResponse struct {
	Questions   []Question `json:"questions"`
	Total       int        `json:"total"`
	MaxPlayers  int        `json:"maxPlayers"`
	TotalRounds int        `json:"totalRounds"`
}

type PublicConfigResponse struct {
	SupabaseURL    string   `json:"supabaseUrl"`
	SupabaseKey    string   `json:"supabaseKey"`
	Configured     bool     `json:"configured"`
	MaxPlayers     int      `json:"maxPlayers"`
	TotalRounds    int      `json:"totalRounds"`
	OAuthProviders []string `json:"oauthProviders"`
}
