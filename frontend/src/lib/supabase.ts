import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { PublicConfigResponse, QuestionItem, QuestionsResponse } from '../types/api';
import type { Database, DemoRound } from '../types/database';

export type TypedSupabaseClient = SupabaseClient<Database>;

export const STORAGE_ROOM_KEY = 'psych_active_room_id';
export const STORAGE_PENDING_CODE = 'psych_pending_join_code';

export function createTypedSupabaseClient(url: string, key: string): TypedSupabaseClient {
  return createClient<Database>(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export async function fetchBootstrapData(): Promise<{
  config: PublicConfigResponse;
  questions: QuestionItem[];
}> {
  const [cfgRes, qRes] = await Promise.all([
    fetch('/api/config'),
    fetch('/api/questions'),
  ]);

  if (!cfgRes.ok) {
    throw new Error('Failed to load game configuration from server.');
  }

  const config = (await cfgRes.json()) as PublicConfigResponse;
  let questions: QuestionItem[] = [];

  if (qRes.ok) {
    const qData = (await qRes.json()) as QuestionsResponse;
    questions = Array.isArray(qData.questions) ? qData.questions : [];
  }

  return { config, questions };
}

export async function fetchSupabaseGameData(client: TypedSupabaseClient): Promise<{
  questions: QuestionItem[];
  demoRounds: DemoRound[];
}> {
  const [{ data: qRows, error: qErr }, { data: dRows, error: dErr }] = await Promise.all([
    client
      .from('questions')
      .select('id, prompt')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('demo_rounds')
      .select('id, question_id, target_player, answers, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
  ]);

  const questions: QuestionItem[] =
    !qErr && Array.isArray(qRows)
      ? qRows.map((row) => ({ id: row.id, prompt: row.prompt }))
      : [];

  const demoRounds: DemoRound[] =
    !dErr && Array.isArray(dRows)
      ? dRows
          .filter(
            (r) =>
              Boolean(r.target_player) &&
              Array.isArray(r.answers) &&
              r.answers.length > 0
          )
          .map((r) => ({
            id: r.id,
            questionId: r.question_id,
            player: r.target_player,
            answers: r.answers,
          }))
      : [];

  return { questions, demoRounds };
}
