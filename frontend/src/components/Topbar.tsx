import type { MouseEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import { Copy } from 'lucide-react';
import type { AppRoute } from '../types/api';
import type { RoomRow } from '../types/database';
import { getUserDisplayName } from '../lib/format';

interface TopbarProps {
  user: User | null;
  room: RoomRow | null;
  route: AppRoute;
  onNavigate: (path: AppRoute) => void;
  onCopyInvite: () => void;
  onSignOut: () => void;
}

export function Topbar({
  user,
  room,
  route,
  onNavigate,
  onCopyInvite,
  onSignOut,
}: TopbarProps) {
  const displayName = getUserDisplayName(user);
  const showLoginLink = !user && route !== '/login';

  const handleLinkClick = (path: AppRoute) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <a href="/" onClick={handleLinkClick('/')} className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M5 17L12 4L19 17H5Z"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="13.2" r="1.6" fill="#34D399" />
            </svg>
          </span>
          <span className="brand-name guj">રમો</span>
        </a>

        <div className="topbar-actions">
          {showLoginLink ? (
            <a
              href="/login"
              onClick={handleLinkClick('/login')}
              className="btn btn-primary btn-sm"
            >
              Sign in to Play
            </a>
          ) : null}

          {room ? (
            <div className="room-pill">
              <span className="room-pill-label">Room</span>
              <span className="mono">{room.code}</span>
              <button
                type="button"
                className="icon-btn"
                onClick={onCopyInvite}
                aria-label="Copy room invite link"
                title="Copy invite link"
              >
                <Copy size={15} aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {user ? (
            <div className="user-pill">
              <span className="avatar-dot" aria-hidden="true">
                {displayName.charAt(0).toUpperCase()}
              </span>
              <span className="user-name-label">{displayName}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onSignOut}
              >
                Sign out
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
