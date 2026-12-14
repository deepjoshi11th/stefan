import { useState, type FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import type { ToastVariant } from '../types/api';
import { getUserAvatarUrl, getUserDisplayName } from '../lib/format';
import { STORAGE_PENDING_CODE, type TypedSupabaseClient } from '../lib/supabase';

interface LobbyHubViewProps {
  supabase: TypedSupabaseClient;
  user: User;
  onEnterRoom: (roomId: string) => Promise<void>;
  onToast: (message: string, variant?: ToastVariant) => void;
}

export function LobbyHubView({ supabase, user, onEnterRoom, onToast }: LobbyHubViewProps) {
  const defaultName = getUserDisplayName(user);
  const initialPendingCode = window.localStorage.getItem(STORAGE_PENDING_CODE) ?? '';

  const [roomName, setRoomName] = useState('Friday Night Table');
  const [createPlayerName, setCreatePlayerName] = useState(defaultName);
  const [creating, setCreating] = useState(false);

  const [roomCode, setRoomCode] = useState(initialPendingCode);
  const [joinPlayerName, setJoinPlayerName] = useState(defaultName);
  const [joining, setJoining] = useState(false);

  const handleCreateRoom = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreating(true);
    onToast('', 'info');
    try {
      const { data, error } = await supabase.rpc('create_room', {
        p_name: roomName.trim() || 'Group Room',
        p_display_name: createPlayerName.trim() || defaultName,
        p_avatar_url: getUserAvatarUrl(user),
      });
      if (error) throw error;
      window.localStorage.removeItem(STORAGE_PENDING_CODE);
      await onEnterRoom(data.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not create room.';
      onToast(msg, 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setJoining(true);
    onToast('', 'info');
    try {
      const code = roomCode.trim().toUpperCase();
      const { data, error } = await supabase.rpc('join_room_by_code', {
        p_code: code,
        p_display_name: joinPlayerName.trim() || defaultName,
        p_avatar_url: getUserAvatarUrl(user),
      });
      if (error) throw error;
      window.localStorage.removeItem(STORAGE_PENDING_CODE);
      await onEnterRoom(data.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not join room.';
      onToast(msg, 'error');
    } finally {
      setJoining(false);
    }
  };

  return (
    <section className="hub-grid">
      <div className="panel">
        <div className="section-header">
          <h2>Host a new room</h2>
          <span className="badge">Private room</span>
        </div>
        <p className="muted">Create a room code and share the link with your group.</p>

        <form className="stack-form" onSubmit={handleCreateRoom}>
          <div className="field">
            <label htmlFor="create-room-name">Room name</label>
            <input
              id="create-room-name"
              name="roomName"
              type="text"
              maxLength={48}
              autoComplete="off"
              placeholder="Friday Night Table…"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="create-player-name">Your display name</label>
            <input
              id="create-player-name"
              name="playerName"
              type="text"
              maxLength={40}
              autoComplete="name"
              required
              placeholder="Your name…"
              value={createPlayerName}
              onChange={(e) => setCreatePlayerName(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={creating}>
            {creating ? 'Creating…' : 'Create Room'}
          </button>
        </form>
      </div>

      <div className="panel">
        <div className="section-header">
          <h2>Join a friend's room</h2>
          <span className="badge badge-live">Live sync</span>
        </div>
        <p className="muted">Enter the room code from whoever is hosting.</p>

        <form className="stack-form" onSubmit={handleJoinRoom}>
          <div className="field">
            <label htmlFor="join-room-code">Room code</label>
            <input
              id="join-room-code"
              name="roomCode"
              type="text"
              maxLength={8}
              autoComplete="off"
              spellCheck={false}
              className="mono uppercase-input"
              required
              placeholder="K7M9PQ…"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            />
          </div>
          <div className="field">
            <label htmlFor="join-player-name">Your display name</label>
            <input
              id="join-player-name"
              name="playerName"
              type="text"
              maxLength={40}
              autoComplete="name"
              required
              placeholder="Your name…"
              value={joinPlayerName}
              onChange={(e) => setJoinPlayerName(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-secondary btn-full" disabled={joining}>
            {joining ? 'Joining…' : 'Join Room'}
          </button>
        </form>
      </div>
    </section>
  );
}
