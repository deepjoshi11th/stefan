import { useMemo, useRef, useState, type FormEvent } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { User } from '@supabase/supabase-js';
import type { ToastVariant } from '../types/api';
import type { BallotItem, RoomPlayerRow, RoomRow, RoomStatus } from '../types/database';
import { formatInviteUrl, prefersReducedMotion } from '../lib/format';
import type { TypedSupabaseClient } from '../lib/supabase';
import { PromptText } from './PromptText';

interface RoomViewProps {
  supabase: TypedSupabaseClient;
  user: User;
  room: RoomRow;
  players: RoomPlayerRow[];
  ballot: BallotItem[];
  mySubmittedAnswer: string;
  minPlayers: number;
  onSyncRoom: (roomId: string, forceBallotRefresh?: boolean) => Promise<void>;
  onAnswerSubmitted: (answer: string) => void;
  onCopyInvite: () => void;
  onLeaveRoom: () => Promise<void>;
  onToast: (message: string, variant?: ToastVariant) => void;
}

export function RoomView({
  supabase,
  user,
  room,
  players,
  ballot,
  mySubmittedAnswer,
  minPlayers,
  onSyncRoom,
  onAnswerSubmitted,
  onCopyInvite,
  onLeaveRoom,
  onToast,
}: RoomViewProps) {
  const ballotListRef = useRef<HTMLDivElement>(null);
  const revealListRef = useRef<HTMLDivElement>(null);

  const [answerDraft, setAnswerDraft] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);

  const isHost = room.host_id === user.id;
  const inviteUrl = formatInviteUrl(room.code);
  const maxPlayers = room.max_players || 10;

  const sortedRoster = useMemo(
    () =>
      [...players].sort((a, b) => {
        if (room.status !== 'lobby' && b.score !== a.score) {
          return b.score - a.score;
        }
        return a.seat_order - b.seat_order;
      }),
    [players, room.status]
  );

  const rankedPodium = useMemo(
    () => [...players].sort((a, b) => b.score - a.score || a.seat_order - b.seat_order),
    [players]
  );

  const myVote = useMemo(() => ballot.find((b) => b.voted_by_me), [ballot]);
  const topVotes = useMemo(
    () => ballot.reduce((max, item) => Math.max(max, Number(item.vote_count || 0)), 0),
    [ballot]
  );

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const container =
        room.status === 'voting'
          ? ballotListRef.current
          : room.status === 'reveal'
            ? revealListRef.current
            : null;
      if (!container) return;

      const cards = container.querySelectorAll('.ballot-card');
      if (!cards.length) return;
      gsap.from(cards, {
        y: 14,
        autoAlpha: 0,
        duration: 0.34,
        stagger: 0.05,
        ease: 'back.out(1.2)',
        clearProps: 'transform',
      });
    },
    { dependencies: [room.status, room.current_round, ballot.length] }
  );

  const startRoundNumber = async (roundNumber: number) => {
    if (!players.length) return;
    const targetPlayer = players[(roundNumber - 1) % players.length];
    if (!targetPlayer) return;

    const { error } = await supabase.rpc('start_round', {
      p_room_id: room.id,
      p_round_number: roundNumber,
      p_target_player_id: targetPlayer.user_id,
      p_target_player_name: targetPlayer.display_name,
    });
    if (error) {
      onToast(error.message, 'error');
      return;
    }
    setAnswerDraft('');
    onToast('', 'info');
    await onSyncRoom(room.id, true);
  };

  const handleSubmitAnswer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanText = answerDraft.trim();
    if (!cleanText) return;

    setSubmittingAnswer(true);
    try {
      const { error } = await supabase.rpc('submit_answer', {
        p_room_id: room.id,
        p_round_number: room.current_round,
        p_answer_text: cleanText,
      });
      if (error) throw error;
      onAnswerSubmitted(cleanText);
      await onSyncRoom(room.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not submit answer.';
      onToast(msg, 'error');
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleVote = async (answerId: string) => {
    const { error } = await supabase.rpc('submit_vote', {
      p_room_id: room.id,
      p_round_number: room.current_round,
      p_answer_id: answerId,
    });
    if (error) {
      onToast(error.message, 'error');
      return;
    }
    await onSyncRoom(room.id, true);
  };

  const handleAdvancePhase = async (targetStatus: RoomStatus) => {
    const { error } = await supabase.rpc('advance_phase', {
      p_room_id: room.id,
      p_target_status: targetStatus,
    });
    if (error) {
      onToast(error.message, 'error');
      return;
    }
    await onSyncRoom(room.id, true);
  };

  const handleNextRound = async () => {
    if (room.current_round >= room.total_rounds) {
      await handleAdvancePhase('finished');
    } else {
      await startRoundNumber(room.current_round + 1);
    }
  };

  const handlePlayAgain = async () => {
    const { error } = await supabase.rpc('reset_room', { p_room_id: room.id });
    if (error) {
      onToast(error.message, 'error');
      return;
    }
    await onSyncRoom(room.id, true);
  };

  return (
    <section className="room-layout">
      <div className="room-stage">
        <div className="panel stage-card">
          <div className="stage-meta">
            <div>
              <span className="room-title">{room.name}</span>
              <span className="badge">{room.status.toUpperCase()}</span>
            </div>
            <div className="round-counter mono">
              {room.current_round} / {room.total_rounds}
            </div>
          </div>

          {room.status === 'lobby' ? (
            <div className="phase-body">
              <h1>Waiting for players</h1>
              <p className="lead">
                Share code <strong className="mono code-highlight">{room.code}</strong> with your friends to pull up a
                chair.
              </p>
              <div className="invite-box">
                <input
                  type="text"
                  readOnly
                  value={inviteUrl}
                  aria-label="Room invite URL"
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button type="button" className="btn btn-secondary" onClick={onCopyInvite}>
                  Copy Link
                </button>
              </div>
              {isHost ? (
                <div className="host-controls">
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    disabled={players.length < minPlayers}
                    onClick={() => startRoundNumber(1)}
                  >
                    Start Game
                  </button>
                  {players.length < minPlayers ? (
                    <p className="muted small-note">
                      Need at least {minPlayers} players seated to start ({players.length} / {minPlayers} ready).
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="muted wait-note">Waiting for the host to start the game…</p>
              )}
            </div>
          ) : null}

          {room.status === 'answering' ? (
            <div className="phase-body">
              <div className="spotlight-pill">
                <span>Spotlight player:</span>
                <strong>{room.target_player_name || 'Player'}</strong>
              </div>
              <h1 className="prompt-heading">
                <PromptText template={room.question_template} playerName={room.target_player_name} />
              </h1>

              {!mySubmittedAnswer ? (
                <form className="stack-form" onSubmit={handleSubmitAnswer}>
                  <div className="field">
                    <div className="field-row">
                      <label htmlFor="answer-input">Your funniest answer</label>
                      <span className="mono muted">{answerDraft.length} / 180</span>
                    </div>
                    <textarea
                      id="answer-input"
                      rows={3}
                      maxLength={180}
                      autoComplete="off"
                      required
                      placeholder="Write something only your group would laugh at…"
                      value={answerDraft}
                      onChange={(e) => setAnswerDraft(e.target.value)}
                    />
                  </div>
                  <div className="action-row">
                    <button type="submit" className="btn btn-primary" disabled={submittingAnswer}>
                      {submittingAnswer ? 'Locking in…' : 'Lock In Answer'}
                    </button>
                    <span className="muted mono">
                      {room.answer_count} / {players.length} answered
                    </span>
                  </div>
                </form>
              ) : (
                <div className="locked-callout">
                  <div className="badge badge-live">Answer locked in</div>
                  <p className="locked-preview">{mySubmittedAnswer}</p>
                  <p className="muted">
                    Waiting for the rest of the group (
                    <span className="mono">
                      {room.answer_count} / {players.length}
                    </span>
                    )…
                  </p>
                </div>
              )}

              {isHost ? (
                <div className="host-bar">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={room.answer_count < 1}
                    onClick={() => handleAdvancePhase('voting')}
                  >
                    Lock Answers &amp; Start Voting
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {room.status === 'voting' ? (
            <div className="phase-body">
              <div className="spotlight-pill">
                <span>Vote for the best answer about</span>
                <strong>{room.target_player_name || 'Player'}</strong>
              </div>
              <h1 className="prompt-heading">
                <PromptText template={room.question_template} playerName={room.target_player_name} />
              </h1>
              <p className="muted">Authors are hidden until everyone votes. You cannot vote for your own answer.</p>

              <div ref={ballotListRef} className="ballot-list" role="radiogroup" aria-label="Submitted answers">
                {ballot.map((item) => {
                  const disabled = Boolean(item.is_mine || myVote);
                  return (
                    <button
                      key={item.answer_id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleVote(item.answer_id)}
                      className={`ballot-card${item.is_mine ? ' is-own' : ''}${item.voted_by_me ? ' is-selected' : ''}`}
                    >
                      <div className="ballot-answer-text">{item.answer_text}</div>
                      <div className="ballot-meta">
                        {item.is_mine
                          ? 'Your answer · cannot vote for yourself'
                          : item.voted_by_me
                            ? 'Your vote'
                            : myVote
                              ? 'Vote locked'
                              : 'Tap to vote'}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="action-row">
                <span className="muted mono">
                  {room.vote_count} / {players.length} voted
                </span>
                {isHost ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleAdvancePhase('reveal')}
                  >
                    Reveal Votes Now
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {room.status === 'reveal' ? (
            <div className="phase-body">
              <div className="spotlight-pill">
                <span>Round reveal:</span>
                <strong>{room.target_player_name || 'Player'}</strong>
              </div>
              <h1 className="prompt-heading">
                <PromptText template={room.question_template} playerName={room.target_player_name} />
              </h1>

              <div ref={revealListRef} className="ballot-list">
                {ballot.map((item) => {
                  const votes = Number(item.vote_count || 0);
                  const isWinner = topVotes > 0 && votes === topVotes;
                  return (
                    <div key={item.answer_id} className={`ballot-card is-own${isWinner ? ' is-winner' : ''}`}>
                      <div className="ballot-answer-text">{item.answer_text}</div>
                      <div className="ballot-meta">
                        <span>
                          By {item.author_name || 'Player'}
                          {item.is_mine ? ' (You)' : ''}
                        </span>
                        <span className="mono">
                          {votes} {votes === 1 ? 'vote' : 'votes'} · +{votes * 100} pts
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {isHost ? (
                <div className="host-bar">
                  <button type="button" className="btn btn-primary" onClick={handleNextRound}>
                    {room.current_round >= room.total_rounds
                      ? 'View Final Standings'
                      : `Next Round (${room.current_round + 1} / ${room.total_rounds})`}
                  </button>
                </div>
              ) : (
                <p className="muted wait-note">Waiting for the host to continue…</p>
              )}
            </div>
          ) : null}

          {room.status === 'finished' ? (
            <div className="phase-body">
              <div className="badge badge-live">Game Complete</div>
              <h1>Final Group Standings</h1>
              <p className="lead">Crown the group champion or run the deck back.</p>

              <ul className="podium-list">
                {rankedPodium.map((p, idx) => (
                  <li key={p.id} className="podium-item">
                    <div className="roster-left">
                      <span className={idx === 0 ? 'badge badge-warn mono' : 'badge mono'}>#{idx + 1}</span>
                      <span className="roster-name">{p.display_name}</span>
                    </div>
                    <span className="roster-score mono">{p.score} pts</span>
                  </li>
                ))}
              </ul>

              {isHost ? (
                <div className="host-bar">
                  <button type="button" className="btn btn-primary" onClick={handlePlayAgain}>
                    Play Again
                  </button>
                </div>
              ) : (
                <p className="muted wait-note">Waiting for the host to start another game…</p>
              )}
            </div>
          ) : null}
        </div>
      </div>

      <aside className="panel roster-panel" aria-label="Room players and scoreboard">
        <div className="section-header">
          <h2>Table Roster</h2>
          <span className="badge mono">
            {players.length} / {maxPlayers}
          </span>
        </div>

        <ul className="roster-list">
          {sortedRoster.map((p) => (
            <li key={p.id} className={`roster-item${p.user_id === user.id ? ' is-me' : ''}`}>
              <div className="roster-left">
                <span className="avatar-dot" aria-hidden="true">
                  {p.display_name.charAt(0).toUpperCase()}
                </span>
                <span className="roster-name">{p.display_name}</span>
                {p.is_host ? <span className="badge badge-warn">Host</span> : null}
                {p.user_id === user.id ? <span className="badge">You</span> : null}
              </div>
              <span className="roster-score mono">{p.score} pts</span>
            </li>
          ))}
        </ul>

        <div className="roster-footer">
          <button type="button" className="btn btn-danger-ghost btn-sm btn-full" onClick={onLeaveRoom}>
            Leave Room
          </button>
        </div>
      </aside>
    </section>
  );
}
