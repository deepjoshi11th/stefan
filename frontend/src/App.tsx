import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel, Session } from '@supabase/supabase-js';
import type { AppRoute, PublicConfigResponse, QuestionItem, ToastState, ToastVariant } from './types/api';
import type { BallotItem, DemoRound, RoomPlayerRow, RoomRow } from './types/database';
import { formatInviteUrl } from './lib/format';
import {
  createTypedSupabaseClient,
  fetchBootstrapData,
  fetchSupabaseGameData,
  STORAGE_PENDING_CODE,
  STORAGE_ROOM_KEY,
  type TypedSupabaseClient,
} from './lib/supabase';
import { FxStage, type FxController } from './components/FxStage';
import { Topbar } from './components/Topbar';
import { LandingView } from './components/LandingView';

const LoginView = lazy(() =>
  import('./components/LoginView').then((m) => ({ default: m.LoginView }))
);
const LobbyHubView = lazy(() =>
  import('./components/LobbyHubView').then((m) => ({ default: m.LobbyHubView }))
);
const RoomView = lazy(() =>
  import('./components/RoomView').then((m) => ({ default: m.RoomView }))
);

function resolveRoute(): AppRoute {
  return window.location.pathname === '/login' ? '/login' : '/';
}

export function App() {
  const fxRef = useRef<FxController | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const lastBallotKeyRef = useRef('');
  const restoreInFlightRef = useRef<Promise<void> | null>(null);

  const [loading, setLoading] = useState(true);
  const [route, setRoute] = useState<AppRoute>(resolveRoute);
  const [config, setConfig] = useState<PublicConfigResponse | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [demoRounds, setDemoRounds] = useState<DemoRound[]>([]);
  const [supabase, setSupabase] = useState<TypedSupabaseClient | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  const [room, setRoom] = useState<RoomRow | null>(null);
  const [players, setPlayers] = useState<RoomPlayerRow[]>([]);
  const [ballot, setBallot] = useState<BallotItem[]>([]);
  const [mySubmittedAnswer, setMySubmittedAnswer] = useState('');
  const [toast, setToast] = useState<ToastState>({ message: '', variant: 'info' });

  const showToast = useCallback((message: string, variant: ToastVariant = 'info') => {
    setToast({ message, variant });
  }, []);

  const detachRoom = useCallback(
    async (client: TypedSupabaseClient | null) => {
      window.localStorage.removeItem(STORAGE_ROOM_KEY);
      if (channelRef.current && client) {
        await client.removeChannel(channelRef.current);
      }
      channelRef.current = null;
      lastBallotKeyRef.current = '';
      setRoom(null);
      setPlayers([]);
      setBallot([]);
      setMySubmittedAnswer('');
    },
    []
  );

  const syncRoomState = useCallback(
    async (
      client: TypedSupabaseClient,
      userId: string,
      roomId: string,
      forceBallotRefresh = false
    ) => {
      if (forceBallotRefresh) {
        lastBallotKeyRef.current = '';
      }

      const [{ data: roomData, error: roomErr }, { data: playersData, error: playersErr }] =
        await Promise.all([
          client.from('rooms').select('*').eq('id', roomId).maybeSingle(),
          client
            .from('room_players')
            .select('*')
            .eq('room_id', roomId)
            .order('seat_order', { ascending: true }),
        ]);

      if (roomErr || playersErr || !roomData) {
        await detachRoom(client);
        return;
      }

      const nextPlayers = playersData ?? [];
      const stillSeated = nextPlayers.some((p) => p.user_id === userId);
      if (!stillSeated) {
        await detachRoom(client);
        return;
      }

      const ballotKey = `${roomData.id}:${roomData.current_round}:${roomData.status}:${roomData.answer_count}:${roomData.vote_count}`;
      setRoom(roomData);
      setPlayers(nextPlayers);

      if (roomData.status === 'answering') {
        if (roomData.current_round >= 1) {
          const { data: myAns } = await client
            .from('room_answers')
            .select('answer_text')
            .eq('room_id', roomData.id)
            .eq('round_number', roomData.current_round)
            .eq('user_id', userId)
            .maybeSingle();
          setMySubmittedAnswer(myAns?.answer_text ?? '');
        } else {
          setMySubmittedAnswer('');
        }
        setBallot([]);
        lastBallotKeyRef.current = '';
      } else if (roomData.status === 'voting' || roomData.status === 'reveal') {
        setMySubmittedAnswer('');
        if (ballotKey !== lastBallotKeyRef.current) {
          const { data: ballotData, error: ballotErr } = await client.rpc('get_round_ballot', {
            p_room_id: roomData.id,
          });
          if (ballotErr) {
            showToast(ballotErr.message, 'error');
          } else {
            setBallot(ballotData ?? []);
            lastBallotKeyRef.current = ballotKey;
          }
        }
      } else {
        setMySubmittedAnswer('');
        setBallot([]);
        lastBallotKeyRef.current = '';
      }
    },
    [detachRoom, showToast]
  );

  const subscribeToRoom = useCallback(
    async (client: TypedSupabaseClient, userId: string, roomId: string) => {
      if (channelRef.current) {
        await client.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      window.localStorage.setItem(STORAGE_ROOM_KEY, roomId);

      if (window.location.pathname === '/login') {
        window.history.replaceState({}, '', '/');
        setRoute('/');
      }

      const channel = client
        .channel(`room-${roomId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
          () => {
            void syncRoomState(client, userId, roomId);
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'room_players', filter: `room_id=eq.${roomId}` },
          () => {
            void syncRoomState(client, userId, roomId);
          }
        )
        .subscribe();

      channelRef.current = channel;
      await syncRoomState(client, userId, roomId);
    },
    [syncRoomState]
  );

  const restoreActiveRoomOrHub = useCallback(
    async (client: TypedSupabaseClient, nextSession: Session | null) => {
      if (restoreInFlightRef.current) return restoreInFlightRef.current;

      const task = (async () => {
        const uid = nextSession?.user?.id;
        if (!uid) return;

        const savedRoomId = window.localStorage.getItem(STORAGE_ROOM_KEY);
        if (savedRoomId) {
          const { data: membership } = await client
            .from('room_players')
            .select('room_id')
            .eq('user_id', uid)
            .eq('room_id', savedRoomId)
            .maybeSingle();

          if (membership?.room_id) {
            await subscribeToRoom(client, uid, membership.room_id);
            return;
          }
          window.localStorage.removeItem(STORAGE_ROOM_KEY);
        }

        const { data: latestMembership } = await client
          .from('room_players')
          .select('room_id')
          .eq('user_id', uid)
          .order('joined_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (latestMembership?.room_id) {
          await subscribeToRoom(client, uid, latestMembership.room_id);
          return;
        }

        if (window.location.pathname === '/login') {
          window.history.replaceState({}, '', '/');
          setRoute('/');
        }
      })().finally(() => {
        restoreInFlightRef.current = null;
      });

      restoreInFlightRef.current = task;
      return task;
    },
    [subscribeToRoom]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      window.localStorage.setItem(STORAGE_PENDING_CODE, roomParam.trim().toUpperCase());
    }

    let cancelled = false;
    let subscription: { unsubscribe: () => void } | null = null;

    const bootstrap = async () => {
      try {
        const { config: cfg, questions: apiQuestions } = await fetchBootstrapData();
        if (cancelled) return;

        setConfig(cfg);
        setQuestions(apiQuestions);

        if (!cfg.configured || !cfg.supabaseUrl || !cfg.supabaseKey) {
          setLoading(false);
          return;
        }

        const client = createTypedSupabaseClient(cfg.supabaseUrl, cfg.supabaseKey);
        setSupabase(client);

        const { data: authListener } = client.auth.onAuthStateChange((event, nextSession) => {
          if (cancelled) return;
          setSession(nextSession);
          if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
            if (!channelRef.current && nextSession) {
              void restoreActiveRoomOrHub(client, nextSession);
            }
          } else if (event === 'SIGNED_OUT') {
            void detachRoom(client).then(() => {
              window.history.replaceState({}, '', '/');
              setRoute('/');
            });
          }
        });
        subscription = authListener.subscription;

        const [sessionRes, sbGameData] = await Promise.all([
          client.auth.getSession(),
          fetchSupabaseGameData(client),
        ]);
        if (cancelled) return;

        if (sbGameData.questions.length > 0) {
          setQuestions(sbGameData.questions);
        }
        if (sbGameData.demoRounds.length > 0) {
          setDemoRounds(sbGameData.demoRounds);
        }

        if (sessionRes.error) {
          showToast(sessionRes.error.message, 'error');
          setLoading(false);
          return;
        }

        setSession(sessionRes.data.session);
        if (sessionRes.data.session) {
          await restoreActiveRoomOrHub(client, sessionRes.data.session);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Failed to load game configuration.';
          showToast(msg, 'error');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, [detachRoom, restoreActiveRoomOrHub, showToast]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && supabase && session?.user && room) {
        void syncRoomState(supabase, session.user.id, room.id);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [room, session, supabase, syncRoomState]);

  const navigateTo = useCallback(
    (path: AppRoute) => {
      if (window.location.pathname !== path) {
        window.history.pushState({}, '', path);
      }
      setRoute(path);
      if (session && supabase && !room) {
        void restoreActiveRoomOrHub(supabase, session);
      }
    },
    [restoreActiveRoomOrHub, room, session, supabase]
  );

  const handleCopyInvite = useCallback(async () => {
    if (!room) return;
    const url = formatInviteUrl(room.code);
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Invite link copied for room ${room.code}.`, 'success');
    } catch {
      showToast(`Share code ${room.code} with your group.`, 'info');
    }
  }, [room, showToast]);

  const handleSignOut = useCallback(async () => {
    if (!supabase) return;
    await detachRoom(supabase);
    await supabase.auth.signOut();
    setSession(null);
    window.history.replaceState({}, '', '/');
    setRoute('/');
  }, [detachRoom, supabase]);

  const handleEnterRoom = useCallback(
    async (roomId: string) => {
      if (!supabase || !session?.user) return;
      await subscribeToRoom(supabase, session.user.id, roomId);
    },
    [session, subscribeToRoom, supabase]
  );

  const handleLeaveRoom = useCallback(async () => {
    if (!supabase || !room) return;
    const roomId = room.id;
    await detachRoom(supabase);
    await supabase.rpc('leave_room', { p_room_id: roomId });
  }, [detachRoom, room, supabase]);

  const user = session?.user ?? null;
  const minPlayers = config?.minPlayers ?? 4;
  const maxPlayers = config?.maxPlayers ?? 10;
  const totalRounds = config?.totalRounds ?? 10;

  const isLandingActive = !loading && !user && route === '/';

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <FxStage ref={fxRef} active={isLandingActive} />

      <Topbar
        user={user}
        room={room}
        route={route}
        onNavigate={navigateTo}
        onCopyInvite={handleCopyInvite}
        onSignOut={handleSignOut}
      />

      <main id="main-content" className="container">
        {toast.message ? (
          <div
            className={`toast-banner${
              toast.variant === 'error'
                ? ' is-error'
                : toast.variant === 'success'
                  ? ' is-success'
                  : ''
            }`}
            role="status"
            aria-live="polite"
          >
            {toast.message}
          </div>
        ) : null}

        {loading ? (
          <section className="panel center-panel">
            <div className="spinner" aria-hidden="true" />
            <p className="muted">Setting up the table…</p>
          </section>
        ) : user && supabase && room ? (
          <Suspense
            fallback={
              <section className="panel center-panel">
                <div className="spinner" aria-hidden="true" />
                <p className="muted">Loading room…</p>
              </section>
            }
          >
            <RoomView
              supabase={supabase}
              user={user}
              room={room}
              players={players}
              ballot={ballot}
              mySubmittedAnswer={mySubmittedAnswer}
              minPlayers={minPlayers}
              onSyncRoom={(roomId, force) => syncRoomState(supabase, user.id, roomId, force)}
              onAnswerSubmitted={setMySubmittedAnswer}
              onCopyInvite={handleCopyInvite}
              onLeaveRoom={handleLeaveRoom}
              onToast={showToast}
            />
          </Suspense>
        ) : user && supabase ? (
          <Suspense
            fallback={
              <section className="panel center-panel">
                <div className="spinner" aria-hidden="true" />
                <p className="muted">Loading lobby…</p>
              </section>
            }
          >
            <LobbyHubView
              supabase={supabase}
              user={user}
              onEnterRoom={handleEnterRoom}
              onToast={showToast}
            />
          </Suspense>
        ) : route === '/login' ? (
          <Suspense
            fallback={
              <section className="panel center-panel">
                <div className="spinner" aria-hidden="true" />
                <p className="muted">Loading sign in…</p>
              </section>
            }
          >
            <LoginView
              supabase={supabase}
              configured={Boolean(config?.configured)}
              onNavigate={navigateTo}
              onToast={showToast}
            />
          </Suspense>
        ) : (
          <LandingView
            questions={questions}
            demoRounds={demoRounds}
            minPlayers={minPlayers}
            maxPlayers={maxPlayers}
            totalRounds={totalRounds}
            fxRef={fxRef}
            onNavigate={navigateTo}
          />
        )}
      </main>
    </>
  );
}
