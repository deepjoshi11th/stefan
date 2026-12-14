export type RoomStatus = 'lobby' | 'answering' | 'voting' | 'reveal' | 'finished';

export type DemoAnswer = {
  text: string;
  author: string;
  baseVotes: number;
};

export type DemoRound = {
  id: number;
  questionId: number | null;
  player: string;
  answers: DemoAnswer[];
};

export type RoomRow = {
  id: string;
  code: string;
  name: string;
  host_id: string;
  status: RoomStatus;
  current_round: number;
  max_players: number;
  total_rounds: number;
  question_template: string | null;
  target_player_id: string | null;
  target_player_name: string | null;
  answer_count: number;
  vote_count: number;
  round_started_at: string | null;
  created_at: string;
  updated_at: string;
};

export type RoomPlayerRow = {
  id: string;
  room_id: string;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  score: number;
  seat_order: number;
  is_host: boolean;
  joined_at: string;
};

export type RoomAnswerRow = {
  id: string;
  room_id: string;
  round_number: number;
  user_id: string;
  player_name: string;
  answer_text: string;
  created_at: string;
};

export type BallotItem = {
  answer_id: string;
  answer_text: string;
  is_mine: boolean;
  author_id: string | null;
  author_name: string | null;
  vote_count: number;
  voted_by_me: boolean;
};

export type QuestionRow = {
  id: number;
  prompt: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
};

export type DemoRoundRow = {
  id: number;
  question_id: number | null;
  target_player: string;
  answers: DemoAnswer[];
  sort_order: number;
  is_active: boolean;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      questions: {
        Row: QuestionRow;
        Insert: Partial<QuestionRow> & Pick<QuestionRow, 'prompt'>;
        Update: Partial<QuestionRow>;
        Relationships: [];
      };
      demo_rounds: {
        Row: DemoRoundRow;
        Insert: Partial<DemoRoundRow> & Pick<DemoRoundRow, 'target_player' | 'answers'>;
        Update: Partial<DemoRoundRow>;
        Relationships: [];
      };
      rooms: {
        Row: RoomRow;
        Insert: Partial<RoomRow> & Pick<RoomRow, 'code' | 'host_id'>;
        Update: Partial<RoomRow>;
        Relationships: [];
      };
      room_players: {
        Row: RoomPlayerRow;
        Insert: Partial<RoomPlayerRow> & Pick<RoomPlayerRow, 'room_id' | 'user_id' | 'display_name'>;
        Update: Partial<RoomPlayerRow>;
        Relationships: [];
      };
      room_answers: {
        Row: RoomAnswerRow;
        Insert: Partial<RoomAnswerRow> &
          Pick<RoomAnswerRow, 'room_id' | 'round_number' | 'user_id' | 'player_name' | 'answer_text'>;
        Update: Partial<RoomAnswerRow>;
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_room: {
        Args: {
          p_name?: string;
          p_display_name?: string;
          p_avatar_url?: string | null;
        };
        Returns: RoomRow;
      };
      join_room_by_code: {
        Args: {
          p_code: string;
          p_display_name?: string;
          p_avatar_url?: string | null;
        };
        Returns: RoomRow;
      };
      start_round: {
        Args: {
          p_room_id: string;
          p_round_number: number;
          p_target_player_id: string;
          p_target_player_name: string;
        };
        Returns: RoomRow;
      };
      submit_answer: {
        Args: {
          p_room_id: string;
          p_round_number: number;
          p_answer_text: string;
        };
        Returns: RoomRow;
      };
      submit_vote: {
        Args: {
          p_room_id: string;
          p_round_number: number;
          p_answer_id: string;
        };
        Returns: RoomRow;
      };
      advance_phase: {
        Args: {
          p_room_id: string;
          p_target_status: RoomStatus;
        };
        Returns: RoomRow;
      };
      reset_room: {
        Args: {
          p_room_id: string;
        };
        Returns: RoomRow;
      };
      leave_room: {
        Args: {
          p_room_id: string;
        };
        Returns: boolean;
      };
      get_round_ballot: {
        Args: {
          p_room_id: string;
        };
        Returns: BallotItem[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
