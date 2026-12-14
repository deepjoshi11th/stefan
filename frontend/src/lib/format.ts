import type { User } from '@supabase/supabase-js';

export function getUserDisplayName(user: User | null | undefined): string {
  if (!user) return 'Player';
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName = typeof meta.full_name === 'string' ? meta.full_name : '';
  const name = typeof meta.name === 'string' ? meta.name : '';
  const emailName = user.email ? user.email.split('@')[0] ?? '' : '';
  const raw = fullName || name || emailName || 'Player';
  return raw.trim().slice(0, 40) || 'Player';
}

export function getUserAvatarUrl(user: User | null | undefined): string {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  if (typeof meta.avatar_url === 'string') return meta.avatar_url;
  if (typeof meta.picture === 'string') return meta.picture;
  return '';
}

export function formatInviteUrl(code: string): string {
  const url = new URL(window.location.href);
  url.pathname = '/';
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', code);
  return url.toString();
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export function splitPromptTemplate(
  template: string | null | undefined,
  playerName: string | null | undefined
): Array<{ text: string; isPlayer: boolean }> {
  const safeTemplate = template ?? '';
  const safePlayer = playerName?.trim() || 'Someone';
  const parts = safeTemplate.split('{player}');
  const segments: Array<{ text: string; isPlayer: boolean }> = [];

  parts.forEach((part, idx) => {
    if (part.length > 0) {
      segments.push({ text: part, isPlayer: false });
    }
    if (idx < parts.length - 1) {
      segments.push({ text: safePlayer, isPlayer: true });
    }
  });

  return segments;
}
