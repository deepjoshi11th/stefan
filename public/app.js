(() => {
  'use strict';

  const PREVIEW_SCENES = [
    {
      player: 'Aarav',
      reply1: '“Tried to pay a parking ticket in crypto and argued with the meter.”',
      author1: 'Diya',
      reply2: '“Ordered 40 samosas to a library study room at 1:45 AM.”',
      author2: 'Kabir',
    },
    {
      player: 'Diya',
      reply1: '“Buys a neon pink golf cart just for grocery runs.”',
      author1: 'Meera',
      reply2: '“Hires a personal hype-man to introduce them at brunch.”',
      author2: 'Rohan',
    },
    {
      player: 'Kabir',
      reply1: '“Caution: Will turn a 5-minute story into a 45-minute TED Talk.”',
      author1: 'Tara',
      reply2: '“Do not ask about their spreadsheet for rating airport lounges.”',
      author2: 'Aarav',
    },
    {
      player: 'Meera',
      reply1: '“‘Can dogs recognize when you’re pretending to throw the ball?’”',
      author1: 'Rohan',
      reply2: '“‘How many pillows is legally too many for one couch?’”',
      author2: 'Diya',
    },
    {
      player: 'Rohan',
      reply1: '“Sent a 4-minute voice note that was just crunching chips.”',
      author1: 'Kabir',
      reply2: '“Replied ‘k’ to someone’s 6-paragraph life update.”',
      author2: 'Tara',
    },
  ];

  const state = {
    config: null,
    questions: [],
    previewIndex: 0,
    supabase: null,
    session: null,
    authMode: 'signin', // 'signin' | 'signup' | 'magic'
    room: null,
    players: [],
    ballot: [],
    mySubmittedAnswer: '',
    channel: null,
    lastBallotKey: '',
    restoreInFlight: null,
    landingAnimated: false,
    isDealing: false,
    mm: null,
  };

  const STORAGE_ROOM_KEY = 'psych_active_room_id';
  const STORAGE_PENDING_CODE = 'psych_pending_join_code';

  const els = {
    toast: document.getElementById('toast-region'),
    roomPill: document.getElementById('room-pill'),
    roomPillCode: document.getElementById('room-pill-code'),
    copyInviteBtn: document.getElementById('copy-invite-btn'),
    userPill: document.getElementById('user-pill'),
    userAvatar: document.getElementById('user-avatar'),
    userNameLabel: document.getElementById('user-name-label'),
    signOutBtn: document.getElementById('sign-out-btn'),

    viewLoading: document.getElementById('view-loading'),
    viewLanding: document.getElementById('view-landing'),
    viewLobbyHub: document.getElementById('view-lobby-hub'),
    viewRoom: document.getElementById('view-room'),

    previewCard: document.getElementById('preview-card'),
    previewTargetName: document.getElementById('preview-target-name'),
    previewQuestion: document.getElementById('preview-question'),
    previewReply1: document.getElementById('preview-reply-1'),
    previewAuthor1: document.getElementById('preview-author-1'),
    previewReply2: document.getElementById('preview-reply-2'),
    previewAuthor2: document.getElementById('preview-author-2'),
    shufflePreviewBtn: document.getElementById('shuffle-preview-btn'),
    authOfflineNote: document.getElementById('auth-offline-note'),

    googleAuthBtn: document.getElementById('google-auth-btn'),
    tabSignin: document.getElementById('tab-signin'),
    tabSignup: document.getElementById('tab-signup'),
    tabMagic: document.getElementById('tab-magic'),
    authForm: document.getElementById('auth-form'),
    authNameGroup: document.getElementById('auth-name-group'),
    authDisplayName: document.getElementById('auth-display-name'),
    authEmail: document.getElementById('auth-email'),
    authPasswordGroup: document.getElementById('auth-password-group'),
    authPassword: document.getElementById('auth-password'),
    authError: document.getElementById('auth-error'),
    authSubmitBtn: document.getElementById('auth-submit-btn'),

    createRoomForm: document.getElementById('create-room-form'),
    createRoomName: document.getElementById('create-room-name'),
    createPlayerName: document.getElementById('create-player-name'),
    createRoomBtn: document.getElementById('create-room-btn'),
    joinRoomForm: document.getElementById('join-room-form'),
    joinRoomCode: document.getElementById('join-room-code'),
    joinPlayerName: document.getElementById('join-player-name'),
    joinRoomBtn: document.getElementById('join-room-btn'),

    roomTitleLabel: document.getElementById('room-title-label'),
    roomPhaseBadge: document.getElementById('room-phase-badge'),
    roundCounter: document.getElementById('round-counter'),

    phaseLobby: document.getElementById('phase-lobby'),
    lobbyCodeBig: document.getElementById('lobby-code-big'),
    inviteUrlInput: document.getElementById('invite-url-input'),
    lobbyCopyBtn: document.getElementById('lobby-copy-btn'),
    lobbyHostControls: document.getElementById('lobby-host-controls'),
    startGameBtn: document.getElementById('start-game-btn'),
    lobbyMinPlayersNote: document.getElementById('lobby-min-players-note'),
    lobbyGuestWait: document.getElementById('lobby-guest-wait'),

    phaseAnswering: document.getElementById('phase-answering'),
    answeringTargetName: document.getElementById('answering-target-name'),
    answeringQuestion: document.getElementById('answering-question'),
    answerForm: document.getElementById('answer-form'),
    answerInput: document.getElementById('answer-input'),
    answerCharCount: document.getElementById('answer-char-count'),
    submitAnswerBtn: document.getElementById('submit-answer-btn'),
    answerProgressLabel: document.getElementById('answer-progress-label'),
    answeringLockedBox: document.getElementById('answering-locked-box'),
    lockedAnswerPreview: document.getElementById('locked-answer-preview'),
    lockedProgressCount: document.getElementById('locked-progress-count'),
    answeringHostControls: document.getElementById('answering-host-controls'),
    forceVotingBtn: document.getElementById('force-voting-btn'),

    phaseVoting: document.getElementById('phase-voting'),
    votingTargetName: document.getElementById('voting-target-name'),
    votingQuestion: document.getElementById('voting-question'),
    ballotList: document.getElementById('ballot-list'),
    voteProgressLabel: document.getElementById('vote-progress-label'),
    votingHostControls: document.getElementById('voting-host-controls'),
    forceRevealBtn: document.getElementById('force-reveal-btn'),

    phaseReveal: document.getElementById('phase-reveal'),
    revealTargetName: document.getElementById('reveal-target-name'),
    revealQuestion: document.getElementById('reveal-question'),
    revealList: document.getElementById('reveal-list'),
    revealHostControls: document.getElementById('reveal-host-controls'),
    nextRoundBtn: document.getElementById('next-round-btn'),
    revealGuestWait: document.getElementById('reveal-guest-wait'),

    phaseFinished: document.getElementById('phase-finished'),
    podiumList: document.getElementById('podium-list'),
    finishedHostControls: document.getElementById('finished-host-controls'),
    playAgainBtn: document.getElementById('play-again-btn'),
    finishedGuestWait: document.getElementById('finished-guest-wait'),

    rosterCountBadge: document.getElementById('roster-count-badge'),
    rosterList: document.getElementById('roster-list'),
    leaveRoomBtn: document.getElementById('leave-room-btn'),
  };

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function showToast(message, type = 'info') {
    if (!message) {
      els.toast.classList.add('hidden');
      els.toast.textContent = '';
      return;
    }
    els.toast.textContent = message;
    els.toast.className = 'toast-banner';
    if (type === 'error') els.toast.classList.add('is-error');
    if (type === 'success') els.toast.classList.add('is-success');
  }

  function showView(viewEl) {
    [els.viewLoading, els.viewLanding, els.viewLobbyHub, els.viewRoom].forEach((v) => {
      v.classList.toggle('hidden', v !== viewEl);
    });
  }

  function getUserDisplayName(user) {
    if (!user) return 'Player';
    const meta = user.user_metadata || {};
    const raw = meta.full_name || meta.name || (user.email ? user.email.split('@')[0] : 'Player');
    return String(raw).trim().slice(0, 40) || 'Player';
  }

  function getUserAvatarUrl(user) {
    const meta = (user && user.user_metadata) || {};
    return meta.avatar_url || meta.picture || '';
  }

  function renderTopbar() {
    const user = state.session && state.session.user;
    if (user) {
      const name = getUserDisplayName(user);
      els.userAvatar.textContent = name.charAt(0).toUpperCase();
      els.userNameLabel.textContent = name;
      els.userPill.classList.remove('hidden');
    } else {
      els.userPill.classList.add('hidden');
    }

    if (state.room) {
      els.roomPillCode.textContent = state.room.code;
      els.roomPill.classList.remove('hidden');
    } else {
      els.roomPill.classList.add('hidden');
    }
  }

  function setAuthMode(mode) {
    state.authMode = mode;
    els.authError.classList.add('hidden');

    els.tabSignin.classList.toggle('active', mode === 'signin');
    els.tabSignin.setAttribute('aria-selected', String(mode === 'signin'));
    els.tabSignup.classList.toggle('active', mode === 'signup');
    els.tabSignup.setAttribute('aria-selected', String(mode === 'signup'));
    els.tabMagic.classList.toggle('active', mode === 'magic');
    els.tabMagic.setAttribute('aria-selected', String(mode === 'magic'));

    els.authNameGroup.classList.toggle('hidden', mode !== 'signup');
    els.authPasswordGroup.classList.toggle('hidden', mode === 'magic');
    els.authPassword.required = mode !== 'magic';
    els.authPassword.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';

    if (mode === 'signin') els.authSubmitBtn.textContent = 'Sign in with email';
    if (mode === 'signup') els.authSubmitBtn.textContent = 'Create account';
    if (mode === 'magic') els.authSubmitBtn.textContent = 'Send magic link';
  }

  function renderFormattedQuestion(targetEl, template, playerName) {
    targetEl.innerHTML = '';
    const safeTemplate = template || '';
    const safePlayer = playerName || 'Someone';
    const parts = safeTemplate.split('{player}');
    parts.forEach((part, idx) => {
      targetEl.appendChild(document.createTextNode(part));
      if (idx < parts.length - 1) {
        const span = document.createElement('span');
        span.className = 'prompt-player';
        span.textContent = safePlayer;
        targetEl.appendChild(span);
      }
    });
  }

  function renderLandingPreview() {
    if (!state.questions.length) return;
    const q = state.questions[state.previewIndex % state.questions.length];
    const scene = PREVIEW_SCENES[state.previewIndex % PREVIEW_SCENES.length];
    els.previewTargetName.textContent = scene.player;
    renderFormattedQuestion(els.previewQuestion, q.prompt, scene.player);
    els.previewReply1.textContent = scene.reply1;
    els.previewAuthor1.textContent = scene.author1;
    els.previewReply2.textContent = scene.reply2;
    els.previewAuthor2.textContent = scene.author2;
  }

  function animateLandingEntrance() {
    if (state.landingAnimated || typeof window.gsap === 'undefined') return;
    state.landingAnimated = true;

    if (state.mm) state.mm.revert();
    state.mm = window.gsap.matchMedia();
    state.mm.add(
      {
        reduceMotion: '(prefers-reduced-motion: reduce)',
      },
      (context) => {
        if (context.conditions.reduceMotion) return;

        const tl = window.gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('.gsap-hero-item', {
          y: 22,
          autoAlpha: 0,
          duration: 0.55,
          stagger: 0.08,
          clearProps: 'transform',
        })
          .from(
            '.stack-ghost-1, .stack-ghost-2',
            {
              scale: 0.96,
              autoAlpha: 0,
              duration: 0.45,
              stagger: 0.06,
              clearProps: 'transform',
            },
            '<0.15'
          )
          .from(
            '.gsap-auth-card',
            {
              y: 24,
              autoAlpha: 0,
              duration: 0.55,
              clearProps: 'transform',
            },
            '<0.08'
          );
      }
    );
  }

  function dealNextPreviewCard() {
    if (!state.questions.length || state.isDealing) return;

    if (typeof window.gsap === 'undefined' || prefersReducedMotion()) {
      state.previewIndex = (state.previewIndex + 1) % state.questions.length;
      renderLandingPreview();
      return;
    }

    state.isDealing = true;
    const tl = window.gsap.timeline({
      overwrite: 'auto',
      onComplete: () => {
        state.isDealing = false;
      },
    });

    tl.to(els.previewCard, {
      x: -22,
      y: -8,
      rotation: -2.2,
      autoAlpha: 0,
      duration: 0.18,
      ease: 'power2.in',
      onComplete: () => {
        state.previewIndex = (state.previewIndex + 1) % state.questions.length;
        renderLandingPreview();
      },
    }).fromTo(
      els.previewCard,
      { x: 24, y: 12, rotation: 2.2, autoAlpha: 0, scale: 0.98 },
      {
        x: 0,
        y: 0,
        rotation: 0,
        autoAlpha: 1,
        scale: 1,
        duration: 0.34,
        ease: 'back.out(1.4)',
        clearProps: 'transform',
      }
    );
  }

  function showLanding(configured) {
    renderLandingPreview();
    els.authOfflineNote.classList.toggle('hidden', configured);
    els.googleAuthBtn.disabled = !configured;
    els.authSubmitBtn.disabled = !configured;
    showView(els.viewLanding);
    animateLandingEntrance();
  }

  function formatInviteUrl(code) {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('room', code);
    return url.toString();
  }

  async function copyInviteLink() {
    if (!state.room) return;
    const url = formatInviteUrl(state.room.code);
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Invite link copied for room ${state.room.code}.`, 'success');
    } catch {
      els.inviteUrlInput.select();
      showToast(`Share code ${state.room.code} with your group.`, 'info');
    }
  }

  function isHost() {
    const uid = state.session && state.session.user && state.session.user.id;
    return Boolean(uid && state.room && state.room.host_id === uid);
  }

  function renderRoster() {
    const uid = state.session && state.session.user && state.session.user.id;
    const maxPlayers = (state.room && state.room.max_players) || 10;
    els.rosterCountBadge.textContent = `${state.players.length} / ${maxPlayers}`;
    els.rosterList.innerHTML = '';

    const sorted = [...state.players].sort((a, b) => {
      if (state.room && state.room.status !== 'lobby') {
        if (b.score !== a.score) return b.score - a.score;
      }
      return a.seat_order - b.seat_order;
    });

    sorted.forEach((p) => {
      const li = document.createElement('li');
      li.className = 'roster-item' + (p.user_id === uid ? ' is-me' : '');

      const left = document.createElement('div');
      left.className = 'roster-left';

      const dot = document.createElement('span');
      dot.className = 'avatar-dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = p.display_name.charAt(0).toUpperCase();
      left.appendChild(dot);

      const nameSpan = document.createElement('span');
      nameSpan.className = 'roster-name';
      nameSpan.textContent = p.display_name;
      left.appendChild(nameSpan);

      if (p.is_host) {
        const hostBadge = document.createElement('span');
        hostBadge.className = 'badge badge-warn';
        hostBadge.textContent = 'Host';
        left.appendChild(hostBadge);
      }
      if (p.user_id === uid) {
        const youBadge = document.createElement('span');
        youBadge.className = 'badge';
        youBadge.textContent = 'You';
        left.appendChild(youBadge);
      }

      const score = document.createElement('span');
      score.className = 'roster-score mono';
      score.textContent = `${p.score} pts`;

      li.appendChild(left);
      li.appendChild(score);
      els.rosterList.appendChild(li);
    });
  }

  function animateBallotEntrance(container) {
    if (typeof window.gsap === 'undefined' || prefersReducedMotion()) return;
    const cards = container.querySelectorAll('.ballot-card');
    if (!cards.length) return;
    window.gsap.from(cards, {
      y: 12,
      autoAlpha: 0,
      duration: 0.32,
      stagger: 0.05,
      ease: 'power2.out',
      clearProps: 'transform',
    });
  }

  function renderBallot() {
    if (!state.room) return;
    if (state.room.status === 'voting') {
      const myVote = state.ballot.find((b) => b.voted_by_me);
      els.ballotList.innerHTML = '';

      state.ballot.forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ballot-card';
        if (item.is_mine) btn.classList.add('is-own');
        if (item.voted_by_me) btn.classList.add('is-selected');
        btn.disabled = Boolean(item.is_mine || myVote);

        const textDiv = document.createElement('div');
        textDiv.className = 'ballot-answer-text';
        textDiv.textContent = item.answer_text;
        btn.appendChild(textDiv);

        const metaDiv = document.createElement('div');
        metaDiv.className = 'ballot-meta';
        if (item.is_mine) {
          metaDiv.textContent = 'Your answer · cannot vote for yourself';
        } else if (item.voted_by_me) {
          metaDiv.textContent = 'Your vote';
        } else if (myVote) {
          metaDiv.textContent = 'Vote locked';
        } else {
          metaDiv.textContent = 'Tap to vote';
        }
        btn.appendChild(metaDiv);

        if (!btn.disabled) {
          btn.addEventListener('click', () => handleVote(item.answer_id));
        }

        els.ballotList.appendChild(btn);
      });
      animateBallotEntrance(els.ballotList);
    } else if (state.room.status === 'reveal') {
      els.revealList.innerHTML = '';
      const topVotes = state.ballot.reduce((max, item) => Math.max(max, Number(item.vote_count || 0)), 0);

      state.ballot.forEach((item) => {
        const card = document.createElement('div');
        card.className = 'ballot-card is-own';
        const votes = Number(item.vote_count || 0);
        if (topVotes > 0 && votes === topVotes) {
          card.classList.add('is-winner');
        }

        const textDiv = document.createElement('div');
        textDiv.className = 'ballot-answer-text';
        textDiv.textContent = item.answer_text;
        card.appendChild(textDiv);

        const metaDiv = document.createElement('div');
        metaDiv.className = 'ballot-meta';

        const authorSpan = document.createElement('span');
        authorSpan.textContent = `By ${item.author_name || 'Player'}${item.is_mine ? ' (You)' : ''}`;
        metaDiv.appendChild(authorSpan);

        const scoreSpan = document.createElement('span');
        scoreSpan.className = 'mono';
        scoreSpan.textContent = `${votes} ${votes === 1 ? 'vote' : 'votes'} · +${votes * 100} pts`;
        metaDiv.appendChild(scoreSpan);

        card.appendChild(metaDiv);
        els.revealList.appendChild(card);
      });
      animateBallotEntrance(els.revealList);
    }
  }

  function renderPodium() {
    els.podiumList.innerHTML = '';
    const ranked = [...state.players].sort((a, b) => b.score - a.score || a.seat_order - b.seat_order);
    ranked.forEach((p, idx) => {
      const li = document.createElement('li');
      li.className = 'podium-item';

      const left = document.createElement('div');
      left.className = 'roster-left';

      const rank = document.createElement('span');
      rank.className = idx === 0 ? 'badge badge-warn mono' : 'badge mono';
      rank.textContent = `#${idx + 1}`;
      left.appendChild(rank);

      const name = document.createElement('span');
      name.className = 'roster-name';
      name.textContent = p.display_name;
      left.appendChild(name);

      const score = document.createElement('span');
      score.className = 'roster-score mono';
      score.textContent = `${p.score} pts`;

      li.appendChild(left);
      li.appendChild(score);
      els.podiumList.appendChild(li);
    });
  }

  function renderRoom() {
    const room = state.room;
    if (!room) return;
    renderTopbar();
    showView(els.viewRoom);
    renderRoster();

    els.roomTitleLabel.textContent = room.name;
    els.roomPhaseBadge.textContent = room.status.toUpperCase();
    els.roundCounter.textContent = `${room.current_round} / ${room.total_rounds}`;

    const host = isHost();
    [els.phaseLobby, els.phaseAnswering, els.phaseVoting, els.phaseReveal, els.phaseFinished].forEach((p) => {
      p.classList.add('hidden');
    });

    if (room.status === 'lobby') {
      els.phaseLobby.classList.remove('hidden');
      els.lobbyCodeBig.textContent = room.code;
      els.inviteUrlInput.value = formatInviteUrl(room.code);
      els.lobbyHostControls.classList.toggle('hidden', !host);
      els.lobbyGuestWait.classList.toggle('hidden', host);
      els.startGameBtn.disabled = state.players.length < 2;
      els.lobbyMinPlayersNote.classList.toggle('hidden', state.players.length >= 2);
      return;
    }

    if (room.status === 'answering') {
      els.phaseAnswering.classList.remove('hidden');
      els.answeringTargetName.textContent = room.target_player_name || 'Player';
      renderFormattedQuestion(els.answeringQuestion, room.question_template, room.target_player_name);
      els.answerProgressLabel.textContent = `${room.answer_count} / ${state.players.length} answered`;
      els.lockedProgressCount.textContent = `${room.answer_count} / ${state.players.length}`;

      const hasAnswered = Boolean(state.mySubmittedAnswer);
      els.answerForm.classList.toggle('hidden', hasAnswered);
      els.answeringLockedBox.classList.toggle('hidden', !hasAnswered);
      els.lockedAnswerPreview.textContent = state.mySubmittedAnswer;

      els.answeringHostControls.classList.toggle('hidden', !host);
      els.forceVotingBtn.disabled = room.answer_count < 1;
      return;
    }

    if (room.status === 'voting') {
      els.phaseVoting.classList.remove('hidden');
      els.votingTargetName.textContent = room.target_player_name || 'Player';
      renderFormattedQuestion(els.votingQuestion, room.question_template, room.target_player_name);
      els.voteProgressLabel.textContent = `${room.vote_count} / ${state.players.length} voted`;
      els.votingHostControls.classList.toggle('hidden', !host);
      renderBallot();
      return;
    }

    if (room.status === 'reveal') {
      els.phaseReveal.classList.remove('hidden');
      els.revealTargetName.textContent = room.target_player_name || 'Player';
      renderFormattedQuestion(els.revealQuestion, room.question_template, room.target_player_name);
      els.revealHostControls.classList.toggle('hidden', !host);
      els.revealGuestWait.classList.toggle('hidden', host);
      els.nextRoundBtn.textContent =
        room.current_round >= room.total_rounds
          ? 'View Final Standings'
          : `Next Round (${room.current_round + 1} / ${room.total_rounds})`;
      renderBallot();
      return;
    }

    if (room.status === 'finished') {
      els.phaseFinished.classList.remove('hidden');
      els.finishedHostControls.classList.toggle('hidden', !host);
      els.finishedGuestWait.classList.toggle('hidden', host);
      renderPodium();
    }
  }

  async function fetchMySubmittedAnswer(roomId, roundNumber) {
    if (!state.session || roundNumber < 1) {
      state.mySubmittedAnswer = '';
      return;
    }
    const { data } = await state.supabase
      .from('room_answers')
      .select('answer_text')
      .eq('room_id', roomId)
      .eq('round_number', roundNumber)
      .eq('user_id', state.session.user.id)
      .maybeSingle();

    state.mySubmittedAnswer = (data && data.answer_text) || '';
  }

  async function fetchBallot(roomId) {
    const { data, error } = await state.supabase.rpc('get_round_ballot', { p_room_id: roomId });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    state.ballot = data || [];
  }

  async function syncRoomState(roomId) {
    if (!state.supabase || !roomId) return;

    const [{ data: room, error: roomErr }, { data: players, error: playersErr }] = await Promise.all([
      state.supabase.from('rooms').select('*').eq('id', roomId).maybeSingle(),
      state.supabase.from('room_players').select('*').eq('room_id', roomId).order('seat_order', { ascending: true }),
    ]);

    if (roomErr || playersErr || !room) {
      await detachRoom();
      renderHub();
      return;
    }

    const uid = state.session && state.session.user && state.session.user.id;
    const stillSeated = (players || []).some((p) => p.user_id === uid);
    if (!stillSeated) {
      await detachRoom();
      renderHub();
      return;
    }

    const ballotKey = `${room.id}:${room.current_round}:${room.status}:${room.answer_count}:${room.vote_count}`;
    state.room = room;
    state.players = players || [];

    if (room.status === 'answering') {
      await fetchMySubmittedAnswer(room.id, room.current_round);
      state.ballot = [];
    } else if (room.status === 'voting' || room.status === 'reveal') {
      state.mySubmittedAnswer = '';
      if (ballotKey !== state.lastBallotKey) {
        await fetchBallot(room.id);
        state.lastBallotKey = ballotKey;
      }
    } else {
      state.mySubmittedAnswer = '';
      state.ballot = [];
      state.lastBallotKey = '';
    }

    renderRoom();
  }

  async function subscribeToRoom(roomId) {
    if (state.channel) {
      await state.supabase.removeChannel(state.channel);
      state.channel = null;
    }
    localStorage.setItem(STORAGE_ROOM_KEY, roomId);

    state.channel = state.supabase
      .channel(`room-${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
        () => syncRoomState(roomId)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_players', filter: `room_id=eq.${roomId}` },
        () => syncRoomState(roomId)
      )
      .subscribe();

    await syncRoomState(roomId);
  }

  async function detachRoom() {
    localStorage.removeItem(STORAGE_ROOM_KEY);
    if (state.channel && state.supabase) {
      await state.supabase.removeChannel(state.channel);
    }
    state.channel = null;
    state.room = null;
    state.players = [];
    state.ballot = [];
    state.mySubmittedAnswer = '';
    state.lastBallotKey = '';
  }

  function renderHub() {
    renderTopbar();
    const defaultName = getUserDisplayName(state.session && state.session.user);
    if (!els.createPlayerName.value) els.createPlayerName.value = defaultName;
    if (!els.joinPlayerName.value) els.joinPlayerName.value = defaultName;

    const pendingCode = localStorage.getItem(STORAGE_PENDING_CODE) || '';
    if (pendingCode && !els.joinRoomCode.value) {
      els.joinRoomCode.value = pendingCode;
    }
    showView(els.viewLobbyHub);
  }

  async function restoreActiveRoomOrHub() {
    if (state.restoreInFlight) return state.restoreInFlight;
    state.restoreInFlight = (async () => {
      const uid = state.session && state.session.user && state.session.user.id;
      if (!uid) {
        showLanding(Boolean(state.config && state.config.configured));
        return;
      }

      const savedRoomId = localStorage.getItem(STORAGE_ROOM_KEY);
      if (savedRoomId) {
        const { data: membership } = await state.supabase
          .from('room_players')
          .select('room_id')
          .eq('user_id', uid)
          .eq('room_id', savedRoomId)
          .maybeSingle();

        if (membership && membership.room_id) {
          await subscribeToRoom(membership.room_id);
          return;
        }
        localStorage.removeItem(STORAGE_ROOM_KEY);
      }

      const { data: latestMembership } = await state.supabase
        .from('room_players')
        .select('room_id')
        .eq('user_id', uid)
        .order('joined_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestMembership && latestMembership.room_id) {
        await subscribeToRoom(latestMembership.room_id);
        return;
      }

      renderHub();
    })().finally(() => {
      state.restoreInFlight = null;
    });
    return state.restoreInFlight;
  }

  async function startRoundNumber(roundNumber) {
    if (!state.room || !state.players.length) return;
    const question = state.questions[(roundNumber - 1) % state.questions.length];
    const targetPlayer = state.players[(roundNumber - 1) % state.players.length];

    const { error } = await state.supabase.rpc('start_round', {
      p_room_id: state.room.id,
      p_round_number: roundNumber,
      p_question_template: question.prompt,
      p_target_player_id: targetPlayer.user_id,
      p_target_player_name: targetPlayer.display_name,
    });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    els.answerInput.value = '';
    els.answerCharCount.textContent = '0 / 180';
    showToast('', 'info');
    await syncRoomState(state.room.id);
  }

  async function handleVote(answerId) {
    if (!state.room) return;
    const { error } = await state.supabase.rpc('submit_vote', {
      p_room_id: state.room.id,
      p_round_number: state.room.current_round,
      p_answer_id: answerId,
    });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    state.lastBallotKey = '';
    await syncRoomState(state.room.id);
  }

  function wireEvents() {
    els.shufflePreviewBtn.addEventListener('click', dealNextPreviewCard);

    els.tabSignin.addEventListener('click', () => setAuthMode('signin'));
    els.tabSignup.addEventListener('click', () => setAuthMode('signup'));
    els.tabMagic.addEventListener('click', () => setAuthMode('magic'));

    els.googleAuthBtn.addEventListener('click', async () => {
      if (!state.supabase) return;
      showToast('', 'info');
      const { error } = await state.supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + window.location.pathname,
        },
      });
      if (error) {
        els.authError.textContent = error.message;
        els.authError.classList.remove('hidden');
      }
    });

    els.authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.supabase) return;
      els.authError.classList.add('hidden');

      const email = els.authEmail.value.trim();
      const password = els.authPassword.value;
      const displayName = els.authDisplayName.value.trim();

      if (!email) {
        els.authError.textContent = 'Enter your email address.';
        els.authError.classList.remove('hidden');
        return;
      }

      els.authSubmitBtn.disabled = true;
      try {
        if (state.authMode === 'magic') {
          const { error } = await state.supabase.auth.signInWithOtp({
            email,
            options: { emailRedirectTo: window.location.origin + window.location.pathname },
          });
          if (error) throw error;
          showToast(`Magic sign-in link sent to ${email}. Check your inbox.`, 'success');
        } else if (state.authMode === 'signup') {
          if (password.length < 6) throw new Error('Password must be at least 6 characters.');
          const { data, error } = await state.supabase.auth.signUp({
            email,
            password,
            options: {
              data: { full_name: displayName || email.split('@')[0] },
              emailRedirectTo: window.location.origin + window.location.pathname,
            },
          });
          if (error) throw error;
          if (!data.session) {
            showToast(`Account created. Confirm the link sent to ${email} to sign in.`, 'success');
          }
        } else {
          const { error } = await state.supabase.auth.signInWithPassword({ email, password });
          if (error) throw error;
        }
      } catch (err) {
        els.authError.textContent = err.message || 'Authentication failed.';
        els.authError.classList.remove('hidden');
      } finally {
        els.authSubmitBtn.disabled = false;
      }
    });

    els.signOutBtn.addEventListener('click', async () => {
      if (!state.supabase) return;
      await detachRoom();
      await state.supabase.auth.signOut();
      state.session = null;
      renderTopbar();
      showLanding(Boolean(state.config && state.config.configured));
    });

    els.createRoomForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.supabase) return;
      els.createRoomBtn.disabled = true;
      showToast('', 'info');
      try {
        const { data, error } = await state.supabase.rpc('create_room', {
          p_name: els.createRoomName.value.trim() || 'Group Room',
          p_display_name: els.createPlayerName.value.trim() || getUserDisplayName(state.session.user),
          p_avatar_url: getUserAvatarUrl(state.session.user),
        });
        if (error) throw error;
        localStorage.removeItem(STORAGE_PENDING_CODE);
        await subscribeToRoom(data.id);
      } catch (err) {
        showToast(err.message || 'Could not create room.', 'error');
      } finally {
        els.createRoomBtn.disabled = false;
      }
    });

    els.joinRoomForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.supabase) return;
      els.joinRoomBtn.disabled = true;
      showToast('', 'info');
      try {
        const code = els.joinRoomCode.value.trim().toUpperCase();
        const { data, error } = await state.supabase.rpc('join_room_by_code', {
          p_code: code,
          p_display_name: els.joinPlayerName.value.trim() || getUserDisplayName(state.session.user),
          p_avatar_url: getUserAvatarUrl(state.session.user),
        });
        if (error) throw error;
        localStorage.removeItem(STORAGE_PENDING_CODE);
        await subscribeToRoom(data.id);
      } catch (err) {
        showToast(err.message || 'Could not join room.', 'error');
      } finally {
        els.joinRoomBtn.disabled = false;
      }
    });

    els.copyInviteBtn.addEventListener('click', copyInviteLink);
    els.lobbyCopyBtn.addEventListener('click', copyInviteLink);

    els.startGameBtn.addEventListener('click', () => startRoundNumber(1));

    els.answerInput.addEventListener('input', () => {
      els.answerCharCount.textContent = `${els.answerInput.value.length} / 180`;
    });

    els.answerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.room) return;
      const text = els.answerInput.value.trim();
      if (!text) return;

      els.submitAnswerBtn.disabled = true;
      try {
        const { error } = await state.supabase.rpc('submit_answer', {
          p_room_id: state.room.id,
          p_round_number: state.room.current_round,
          p_answer_text: text,
        });
        if (error) throw error;
        state.mySubmittedAnswer = text;
        await syncRoomState(state.room.id);
      } catch (err) {
        showToast(err.message || 'Could not submit answer.', 'error');
      } finally {
        els.submitAnswerBtn.disabled = false;
      }
    });

    els.forceVotingBtn.addEventListener('click', async () => {
      if (!state.room) return;
      const { error } = await state.supabase.rpc('advance_phase', {
        p_room_id: state.room.id,
        p_target_status: 'voting',
      });
      if (error) showToast(error.message, 'error');
      else await syncRoomState(state.room.id);
    });

    els.forceRevealBtn.addEventListener('click', async () => {
      if (!state.room) return;
      const { error } = await state.supabase.rpc('advance_phase', {
        p_room_id: state.room.id,
        p_target_status: 'reveal',
      });
      if (error) showToast(error.message, 'error');
      else await syncRoomState(state.room.id);
    });

    els.nextRoundBtn.addEventListener('click', async () => {
      if (!state.room) return;
      if (state.room.current_round >= state.room.total_rounds) {
        const { error } = await state.supabase.rpc('advance_phase', {
          p_room_id: state.room.id,
          p_target_status: 'finished',
        });
        if (error) showToast(error.message, 'error');
        else await syncRoomState(state.room.id);
      } else {
        await startRoundNumber(state.room.current_round + 1);
      }
    });

    els.playAgainBtn.addEventListener('click', async () => {
      if (!state.room) return;
      const { error } = await state.supabase.rpc('reset_room', { p_room_id: state.room.id });
      if (error) showToast(error.message, 'error');
      else await syncRoomState(state.room.id);
    });

    els.leaveRoomBtn.addEventListener('click', async () => {
      if (!state.room) return;
      const roomId = state.room.id;
      await detachRoom();
      await state.supabase.rpc('leave_room', { p_room_id: roomId });
      renderHub();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.room) {
        syncRoomState(state.room.id);
      }
    });
  }

  async function init() {
    wireEvents();

    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      localStorage.setItem(STORAGE_PENDING_CODE, roomParam.trim().toUpperCase());
    }

    try {
      const [cfgRes, qRes] = await Promise.all([fetch('/api/config'), fetch('/api/questions')]);
      state.config = await cfgRes.json();
      const qData = await qRes.json();
      state.questions = qData.questions || [];
    } catch (err) {
      showToast('Failed to load game configuration from server.', 'error');
      return;
    }

    if (!state.config || !state.config.configured) {
      showLanding(false);
      return;
    }

    if (!window.supabase || !window.supabase.createClient) {
      showToast('Supabase client library failed to load.', 'error');
      return;
    }

    state.supabase = window.supabase.createClient(state.config.supabaseUrl, state.config.supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });

    state.supabase.auth.onAuthStateChange((event, session) => {
      state.session = session;
      renderTopbar();
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        if (!state.room) restoreActiveRoomOrHub();
      } else if (event === 'SIGNED_OUT') {
        detachRoom().then(() => {
          renderTopbar();
          showLanding(true);
        });
      }
    });

    const { data, error } = await state.supabase.auth.getSession();
    if (error) {
      showToast(error.message, 'error');
      showLanding(true);
      return;
    }

    state.session = data.session;
    renderTopbar();
    if (state.session) {
      await restoreActiveRoomOrHub();
    } else {
      showLanding(true);
    }
  }

  init();
})();
