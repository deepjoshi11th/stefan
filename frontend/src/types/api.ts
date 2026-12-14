export interface QuestionItem {
  id: number;
  prompt: string;
}

export interface QuestionsResponse {
  questions: QuestionItem[];
  total: number;
  minPlayers: number;
  maxPlayers: number;
  totalRounds: number;
  source?: string;
  error?: string;
}

export interface PublicConfigResponse {
  supabaseUrl: string;
  supabaseKey: string;
  configured: boolean;
  minPlayers: number;
  maxPlayers: number;
  totalRounds: number;
  oauthProviders: string[];
}

export type AppRoute = '/' | '/login';

export type ToastVariant = 'info' | 'error' | 'success';

export interface ToastState {
  message: string;
  variant: ToastVariant;
}
