(() => {
  'use strict';

  const DEMO_ROUNDS = [
    {
      player: 'Aarav',
      answers: [
        { text: 'Tried to pay a parking ticket in crypto and argued with the meter.', author: 'Diya', baseVotes: 4 },
        { text: 'Ordered 40 samosas to a silent library study room at 1:45 AM.', author: 'Kabir', baseVotes: 2 },
        { text: 'Started directing traffic outside a Taco Bell drive-thru.', author: 'Meera', baseVotes: 1 },
      ],
    },
    {
      player: 'Diya',
      answers: [
        { text: 'Buys a neon pink golf cart strictly for grocery runs.', author: 'Meera', baseVotes: 3 },
        { text: 'Hires a personal hype-man to introduce them at Sunday brunch.', author: 'Rohan', baseVotes: 4 },
        { text: 'Rents out a billboard just to reply to a friend’s meme.', author: 'Aarav', baseVotes: 1 },
      ],
    },
    {
      player: 'Kabir',
      answers: [
        { text: 'Caution: Will turn a 2-minute story into a 45-minute TED Talk.', author: 'Tara', baseVotes: 4 },
        { text: 'Do not mention their spreadsheet for rating airport lounges.', author: 'Aarav', baseVotes: 2 },
        { text: 'Powered entirely by iced coffee and bad timing.', author: 'Diya', baseVotes: 2 },
      ],
    },
    {
      player: 'Rohan',
      answers: [
        { text: 'Sent a 4-minute voice note that was just crunching chips.', author: 'Kabir', baseVotes: 5 },
        { text: 'Replied “k” to someone’s 6-paragraph life update.', author: 'Tara', baseVotes: 2 },
        { text: 'Added their mom to the weekend trip group chat by mistake.', author: 'Meera', baseVotes: 1 },
      ],
    },
  ];

  const SPARK_COLORS = ['#f2a93b', '#f46b6b', '#34d399', '#f5f2eb'];

  const state = {
    config: null,
    questions: [],
    demoIndex: 0,
    demoScore: 0,
    demoCombo: 0,
    demoVoted: false,
    demoAutoTimer: null,
    demoIdleTweens: [],
    ambientStarted: false,
    landingAnimated: false,
    isDealing: false,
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
    mm: null,
  };

  const STORAGE_ROOM_KEY = 'psych_active_room_id';
  const STORAGE_PENDING_CODE = 'psych_pending_join_code';

  const els = {
    toast: document.getElementById('toast-region'),
    navLoginLink: document.getElementById('nav-login-link'),
    roomPill: document.getElementById('room-pill'),
    roomPillCode: document.getElementById('room-pill-code'),
    copyInviteBtn: document.getElementById('copy-invite-btn'),
    userPill: document.getElementById('user-pill'),
    userAvatar: document.getElementById('user-avatar'),
    userNameLabel: document.getElementById('user-name-label'),
    signOutBtn: document.getElementById('sign-out-btn'),

    viewLoading: document.getElementById('view-loading'),
    viewLanding: document.getElementById('view-landing'),
    viewLogin: document.getElementById('view-login'),
    viewLobbyHub: document.getElementById('view-lobby-hub'),
    viewRoom: document.getElementById('view-room'),

    dealNextBtn: document.getElementById('deal-next-btn'),
    demoTargetName: document.getElementById('demo-target-name'),
    demoScoreValue: document.getElementById('demo-score-value'),
    demoComboBadge: document.getElementById('demo-combo-badge'),
    demoPromptWrap: document.getElementById('demo-prompt-wrap'),
    demoPrompt: document.getElementById('demo-prompt'),
    demoHint: document.getElementById('demo-hint'),
    demoCardsGrid: document.getElementById('demo-cards-grid'),
    burstLayer: document.getElementById('burst-layer'),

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

  function hasGSAP() {
    return typeof window.gsap !== 'undefined' && !prefersReducedMotion();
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
    [els.viewLoading, els.viewLanding, els.viewLogin, els.viewLobbyHub, els.viewRoom].forEach((v) => {
      v.classList.toggle('hidden', v !== viewEl);
    });
    if (viewEl !== els.viewLanding) {
      clearDemoAutoTimer();
    }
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
    const onLoginPage = window.location.pathname === '/login';
    els.navLoginLink.classList.toggle('hidden', Boolean(user) || onLoginPage);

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

  /* ===========================================================
     Ambient & Playable Demo Animations (GSAP)
     =========================================================== */

  function startAmbientLights() {
    if (state.ambientStarted || !hasGSAP()) return;
    state.ambientStarted = true;

    window.gsap.to('.orb-amber', {
      x: 55,
      y: 35,
      scale: 1.12,
      duration: 6.5,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });
    window.gsap.to('.orb-coral', {
      x: -45,
      y: 50,
      scale: 1.08,
      duration: 7.5,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });
    window.gsap.to('.orb-mint', {
      x: 40,
      y: -35,
      scale: 1.15,
      duration: 8.2,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });
  }

  function clearDemoAutoTimer() {
    if (state.demoAutoTimer) {
      clearTimeout(state.demoAutoTimer);
      state.demoAutoTimer = null;
    }
  }

  function killDemoIdleTweens() {
    state.demoIdleTweens.forEach((t) => t.kill());
    state.demoIdleTweens = [];
  }

  function scheduleAutoDemoAdvance(ms) {
    clearDemoAutoTimer();
    if (els.viewLanding.classList.contains('hidden')) return;
    state.demoAutoTimer = setTimeout(() => {
      if (els.viewLanding.classList.contains('hidden')) return;
      if (!state.demoVoted) {
        // Auto-tap the top card so first-time visitors see juicy action immediately
        const cards = els.demoCardsGrid.querySelectorAll('.demo-card');
        if (cards.length) {
          handleDemoVote(0, cards[0], true);
        }
      } else {
        dealNextDemoRound();
      }
    }, ms);
  }

  function spawnSparkBurst(sourceEl, pointsLabel) {
    if (!hasGSAP() || !sourceEl) return;
    const rect = sourceEl.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.45;

    // 1. Floating +100 pts pop
    const pop = document.createElement('div');
    pop.className = 'score-pop';
    pop.textContent = pointsLabel;
    pop.style.left = `${cx}px`;
    pop.style.top = `${cy}px`;
    document.body.appendChild(pop);

    window.gsap.fromTo(
      pop,
      { xPercent: -50, yPercent: -50, scale: 0.5, autoAlpha: 0 },
      {
        y: -48,
        scale: 1.15,
        autoAlpha: 1,
        duration: 0.35,
        ease: 'back.out(2)',
        onComplete: () => {
          window.gsap.to(pop, {
            y: -76,
            autoAlpha: 0,
            duration: 0.45,
            ease: 'power2.in',
            onComplete: () => pop.remove(),
          });
        },
      }
    );

    // 2. Radial confetti sparks
    for (let i = 0; i < 14; i++) {
      const spark = document.createElement('span');
      spark.className = 'spark-dot';
      spark.style.backgroundColor = SPARK_COLORS[i % SPARK_COLORS.length];
      spark.style.left = `${cx}px`;
      spark.style.top = `${cy}px`;
      els.burstLayer.appendChild(spark);

      const angle = (Math.PI * 2 * i) / 14 + window.gsap.utils.random(-0.2, 0.2);
      const dist = window.gsap.utils.random(55, 130);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 18;

      window.gsap.fromTo(
        spark,
        { x: 0, y: 0, scale: window.gsap.utils.random(0.9, 1.4), rotation: 0, autoAlpha: 1 },
        {
          x: dx,
          y: dy + 28,
          rotation: window.gsap.utils.random(-220, 220),
          scale: 0.4,
          duration: window.gsap.utils.random(0.65, 0.9),
          ease: 'power3.out',
        }
      );
      window.gsap.to(spark, {
        autoAlpha: 0,
        duration: 0.3,
        delay: 0.35,
        ease: 'power2.in',
        onComplete: () => spark.remove(),
      });
    }
  }

  function animateScoreRollup(targetScore) {
    if (!hasGSAP()) {
      els.demoScoreValue.textContent = String(targetScore);
      return;
    }
    const counter = { val: Number(els.demoScoreValue.textContent) || 0 };
    window.gsap.to(counter, {
      val: targetScore,
      duration: 0.55,
      ease: 'power2.out',
      onUpdate: () => {
        els.demoScoreValue.textContent = String(Math.round(counter.val));
      },
    });
    window.gsap.fromTo(
      els.demoScoreValue,
      { scale: 1.35 },
      { scale: 1, duration: 0.4, ease: 'back.out(2)', clearProps: 'transform' }
    );
  }

  function handleDemoVote(chosenIdx, cardEl, isAuto = false) {
    if (state.demoVoted) return;
    state.demoVoted = true;
    killDemoIdleTweens();
    clearDemoAutoTimer();

    const round = DEMO_ROUNDS[state.demoIndex % DEMO_ROUNDS.length];
    const cards = Array.from(els.demoCardsGrid.querySelectorAll('.demo-card'));
    const totalVotes = round.answers.reduce((sum, a, idx) => sum + a.baseVotes + (idx === chosenIdx ? 1 : 0), 0);

    const pointsEarned = isAuto ? 100 : 100 + Math.min(state.demoCombo, 3) * 50;
    if (!isAuto) {
      state.demoCombo += 1;
    }
    state.demoScore += pointsEarned;

    if (state.demoCombo >= 2) {
      els.demoComboBadge.textContent = `${state.demoCombo}x Streak`;
      els.demoComboBadge.classList.remove('hidden');
      if (hasGSAP()) {
        window.gsap.fromTo(els.demoComboBadge, { scale: 0.6 }, { scale: 1, duration: 0.35, ease: 'back.out(2)', clearProps: 'transform' });
      }
    }

    els.demoHint.textContent = isAuto
      ? 'Auto-preview: tap any card yourself or deal the next round!'
      : 'Authors revealed. Dealing next prompt shortly…';

    animateScoreRollup(state.demoScore);
    spawnSparkBurst(cardEl, `+${pointsEarned} pts`);

    cards.forEach((btn, idx) => {
      const answer = round.answers[idx];
      const votes = answer.baseVotes + (idx === chosenIdx ? 1 : 0);
      const ratio = totalVotes > 0 ? votes / totalVotes : 0;

      btn.disabled = true;
      btn.classList.add('is-revealed');
      if (idx === chosenIdx) btn.classList.add('is-picked');

      const authorEl = btn.querySelector('.demo-card-author');
      const votesEl = btn.querySelector('.demo-card-votes');
      const barEl = btn.querySelector('.demo-card-bar');
      if (authorEl) authorEl.textContent = `By ${answer.author}`;
      if (votesEl) votesEl.textContent = `${votes} ${votes === 1 ? 'vote' : 'votes'}`;

      if (hasGSAP()) {
        if (idx === chosenIdx) {
          window.gsap
            .timeline({ overwrite: 'auto' })
            .to(btn, { scale: 0.96, duration: 0.08, ease: 'power1.in' })
            .to(btn, { scale: 1.02, duration: 0.16, ease: 'power2.out' })
            .to(btn, { scale: 1, duration: 0.28, ease: 'elastic.out(1, 0.45)', clearProps: 'transform' });
        }
        if (barEl) {
          window.gsap.to(barEl, { scaleX: Math.max(ratio, 0.12), duration: 0.55, ease: 'power3.out' });
        }
      } else if (barEl) {
        barEl.style.transform = `scaleX(${Math.max(ratio, 0.12)})`;
      }
    });

    scheduleAutoDemoAdvance(3200);
  }

  function renderDemoRound(animateDeal = true) {
    state.demoVoted = false;
    killDemoIdleTweens();

    const q = state.questions.length
      ? state.questions[state.demoIndex % state.questions.length]
      : { prompt: 'If {player} were arrested at 2 AM, what would the police report say?' };
    const round = DEMO_ROUNDS[state.demoIndex % DEMO_ROUNDS.length];

    els.demoTargetName.textContent = round.player;
    renderFormattedQuestion(els.demoPrompt, q.prompt, round.player);
    els.demoHint.textContent = 'Tap a card below to vote and trigger the reveal';
    els.demoCardsGrid.innerHTML = '';

    round.answers.forEach((ans, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'demo-card';

      const bar = document.createElement('span');
      bar.className = 'demo-card-bar';
      bar.setAttribute('aria-hidden', 'true');
      btn.appendChild(bar);

      const textDiv = document.createElement('div');
      textDiv.className = 'demo-card-text';
      textDiv.textContent = `“${ans.text}”`;
      btn.appendChild(textDiv);

      const foot = document.createElement('div');
      foot.className = 'demo-card-foot';

      const authorSpan = document.createElement('span');
      authorSpan.className = 'demo-card-author';
      authorSpan.textContent = 'Author hidden · Tap to vote';
      foot.appendChild(authorSpan);

      const votesSpan = document.createElement('span');
      votesSpan.className = 'demo-card-votes mono';
      votesSpan.textContent = '';
      foot.appendChild(votesSpan);

      btn.appendChild(foot);
      btn.addEventListener('click', () => handleDemoVote(idx, btn, false));
      els.demoCardsGrid.appendChild(btn);
    });

    if (animateDeal && hasGSAP()) {
      const cards = els.demoCardsGrid.querySelectorAll('.demo-card');
      const tl = window.gsap.timeline({
        overwrite: 'auto',
        onComplete: () => {
          // Subtle living float on cards while waiting for tap
          cards.forEach((c, idx) => {
            const tween = window.gsap.to(c, {
              y: idx % 2 === 0 ? -3 : 3,
              duration: 2.1 + idx * 0.25,
              repeat: -1,
              yoyo: true,
              ease: 'sine.inOut',
            });
            state.demoIdleTweens.push(tween);
          });
        },
      });

      tl.fromTo(
        els.demoPromptWrap,
        { y: 16, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.35, ease: 'power3.out', clearProps: 'transform' }
      ).fromTo(
        cards,
        { y: 26, rotation: 1.5, scale: 0.94, autoAlpha: 0 },
        {
          y: 0,
          rotation: 0,
          scale: 1,
          autoAlpha: 1,
          duration: 0.45,
          stagger: 0.08,
          ease: 'back.out(1.45)',
          clearProps: 'transform',
        },
        '<0.1'
      );
    }

    scheduleAutoDemoAdvance(3800);
  }

  function dealNextDemoRound() {
    if (state.isDealing) return;
    clearDemoAutoTimer();
    killDemoIdleTweens();

    if (!hasGSAP()) {
      state.demoIndex = (state.demoIndex + 1) % DEMO_ROUNDS.length;
      renderDemoRound(false);
      return;
    }

    state.isDealing = true;
    const cards = els.demoCardsGrid.querySelectorAll('.demo-card');
    window.gsap
      .timeline({
        overwrite: 'auto',
        onComplete: () => {
          state.isDealing = false;
        },
      })
      .to([els.demoPromptWrap, cards], {
        x: -30,
        rotation: -1.8,
        autoAlpha: 0,
        duration: 0.2,
        stagger: 0.03,
        ease: 'power2.in',
        onComplete: () => {
          state.demoIndex = (state.demoIndex + 1) % DEMO_ROUNDS.length;
          window.gsap.set(els.demoPromptWrap, { x: 0, rotation: 0 });
          renderDemoRound(true);
        },
      });
  }

  function animateLandingHero() {
    startAmbientLights();
    if (state.landingAnimated || !hasGSAP()) return;
    state.landingAnimated = true;

    const tl = window.gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.from('.gsap-intro', {
      y: 26,
      autoAlpha: 0,
      duration: 0.6,
      stagger: 0.09,
      clearProps: 'transform',
    }).from(
      '.gsap-table',
      {
        y: 30,
        scale: 0.96,
        autoAlpha: 0,
        duration: 0.65,
        ease: 'back.out(1.25)',
        clearProps: 'transform',
      },
      '<0.12'
    );
  }

  /* ===========================================================
     Navigation & Routing (/ vs /login)
     =========================================================== */

  function showLanding() {
    renderTopbar();
    showView(els.viewLanding);
    renderDemoRound(true);
    animateLandingHero();
  }

  function showLogin() {
    const configured = Boolean(state.config && state.config.configured);
    els.authOfflineNote.classList.toggle('hidden', configured);
    els.googleAuthBtn.disabled = !configured;
    els.authSubmitBtn.disabled = !configured;
    renderTopbar();
    showView(els.viewLogin);
    startAmbientLights();
    if (hasGSAP()) {
      window.gsap.fromTo(
        '.login-shell',
        { y: 20, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.42, ease: 'power3.out', clearProps: 'transform' }
      );
    }
  }

  function navigateTo(path) {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    const user = state.session && state.session.user;
    if (path === '/login') {
      if (user) {
        restoreActiveRoomOrHub();
      } else {
        showLogin();
      }
      return;
    }
    if (user) {
      restoreActiveRoomOrHub();
    } else {
      showLanding();
    }
  }

  /* ===========================================================
     Multiplayer Room Logic
     =========================================================== */

  function formatInviteUrl(code) {
    const url = new URL(window.location.href);
    url.pathname = '/';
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
    if (!hasGSAP()) return;
    const cards = container.querySelectorAll('.ballot-card');
    if (!cards.length) return;
    window.gsap.from(cards, {
      y: 14,
      autoAlpha: 0,
      duration: 0.34,
      stagger: 0.05,
      ease: 'back.out(1.2)',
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
    if (window.location.pathname === '/login') {
      window.history.replaceState({}, '', '/');
    }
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
        if (window.location.pathname === '/login') showLogin();
        else showLanding();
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
    document.querySelectorAll('[data-nav]').forEach((link) => {
      link.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const targetPath = link.getAttribute('data-nav');
        if (!targetPath) return;
        e.preventDefault();
        navigateTo(targetPath);
      });
    });

    window.addEventListener('popstate', () => {
      navigateTo(window.location.pathname);
    });

    els.dealNextBtn.addEventListener('click', dealNextDemoRound);

    els.tabSignin.addEventListener('click', () => setAuthMode('signin'));
    els.tabSignup.addEventListener('click', () => setAuthMode('signup'));
    els.tabMagic.addEventListener('click', () => setAuthMode('magic'));

    els.googleAuthBtn.addEventListener('click', async () => {
      if (!state.supabase) return;
      showToast('', 'info');
      const { error } = await state.supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + '/',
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
            options: { emailRedirectTo: window.location.origin + '/' },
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
              emailRedirectTo: window.location.origin + '/',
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
      window.history.replaceState({}, '', '/');
      showLanding();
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
      if (window.location.pathname === '/login') showLogin();
      else showLanding();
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
          window.history.replaceState({}, '', '/');
          showLanding();
        });
      }
    });

    const { data, error } = await state.supabase.auth.getSession();
    if (error) {
      showToast(error.message, 'error');
      if (window.location.pathname === '/login') showLogin();
      else showLanding();
      return;
    }

    state.session = data.session;
    renderTopbar();
    if (state.session) {
      await restoreActiveRoomOrHub();
    } else if (window.location.pathname === '/login') {
      showLogin();
    } else {
      showLanding();
    }
  }

  init();
})();
