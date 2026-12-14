import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type RefObject,
} from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ArrowRight, CheckSquare, Users, Zap } from 'lucide-react';
import type { AppRoute, QuestionItem } from '../types/api';
import type { DemoRound } from '../types/database';
import { prefersReducedMotion } from '../lib/format';
import { PromptText } from './PromptText';
import type { FxController } from './FxStage';

interface LandingViewProps {
  questions: QuestionItem[];
  demoRounds: DemoRound[];
  minPlayers: number;
  maxPlayers: number;
  totalRounds: number;
  fxRef: RefObject<FxController | null>;
  onNavigate: (path: AppRoute) => void;
}

interface ScorePopItem {
  id: number;
  x: number;
  y: number;
  label: string;
}

export function LandingView({
  questions,
  demoRounds,
  minPlayers,
  maxPlayers,
  totalRounds,
  fxRef,
  onNavigate,
}: LandingViewProps) {
  const rootRef = useRef<HTMLElement>(null);
  const heroHaloRef = useRef<SVGSVGElement>(null);
  const playCtaRef = useRef<HTMLAnchorElement>(null);
  const dealBtnRef = useRef<HTMLButtonElement>(null);
  const demoTableRef = useRef<HTMLDivElement>(null);
  const promptWrapRef = useRef<HTMLDivElement>(null);
  const cardsGridRef = useRef<HTMLDivElement>(null);
  const scoreValueRef = useRef<HTMLSpanElement>(null);
  const comboBadgeRef = useRef<HTMLSpanElement>(null);
  const timerBarRef = useRef<HTMLDivElement>(null);

  const [demoIndex, setDemoIndex] = useState(0);
  const [votedIdx, setVotedIdx] = useState<number | null>(null);
  const [isAutoVote, setIsAutoVote] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [isDealing, setIsDealing] = useState(false);
  const [scorePops, setScorePops] = useState<ScorePopItem[]>([]);

  const idleTweensRef = useRef<gsap.core.Tween[]>([]);
  const timerTweenRef = useRef<gsap.core.Tween | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const displayedScoreRef = useRef(0);
  const popIdRef = useRef(0);
  const hoveredRef = useRef(false);
  hoveredRef.current = hovered;

  const hasData = demoRounds.length > 0 && questions.length > 0;
  const activeRound = hasData ? demoRounds[demoIndex % demoRounds.length] : undefined;

  const activeQuestion = useMemo(() => {
    if (!questions.length || !activeRound) return null;
    if (activeRound.questionId !== null) {
      const matched = questions.find((q) => Number(q.id) === Number(activeRound.questionId));
      if (matched) return matched;
    }
    return questions[demoIndex % questions.length] ?? null;
  }, [questions, activeRound, demoIndex]);

  const seats = useMemo(() => {
    if (!activeRound) return [];
    const pickedAnswer = votedIdx !== null ? activeRound.answers[votedIdx] : undefined;
    const winningAuthor = pickedAnswer?.author ?? null;

    const result: Array<{
      name: string;
      role: string;
      isHot: boolean;
      isWinner: boolean;
    }> = [{ name: activeRound.player, role: 'Hot seat', isHot: true, isWinner: false }];

    for (const ans of activeRound.answers) {
      if (result.length >= 4) break;
      if (!result.some((s) => s.name === ans.author)) {
        const isWinner = winningAuthor === ans.author;
        result.push({
          name: ans.author,
          role: isWinner ? '+100 pts' : winningAuthor ? 'Revealed' : 'Bluff ready',
          isHot: false,
          isWinner,
        });
      }
    }
    return result;
  }, [activeRound, votedIdx]);

  const killIdleTweens = useCallback(() => {
    idleTweensRef.current.forEach((t) => t.kill());
    idleTweensRef.current = [];
  }, []);

  const clearAutoTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (timerTweenRef.current) {
      timerTweenRef.current.kill();
      timerTweenRef.current = null;
    }
    if (timerBarRef.current) {
      timerBarRef.current.style.transform = 'scaleX(0)';
    }
  }, []);

  const dealNextRound = useCallback(() => {
    if (isDealing || !hasData) return;
    clearAutoTimer();
    killIdleTweens();

    if (prefersReducedMotion()) {
      setVotedIdx(null);
      setIsAutoVote(false);
      setDemoIndex((prev) => prev + 1);
      return;
    }

    if (dealBtnRef.current) {
      const rect = dealBtnRef.current.getBoundingClientRect();
      fxRef.current?.pulseRings(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, 0.65);
    }

    setIsDealing(true);
    const cards = cardsGridRef.current?.querySelectorAll('.demo-card') ?? [];
    const targets: Element[] = [];
    if (promptWrapRef.current) targets.push(promptWrapRef.current);
    cards.forEach((c) => targets.push(c));

    gsap
      .timeline({
        overwrite: 'auto',
        onComplete: () => {
          setIsDealing(false);
        },
      })
      .to(targets, {
        x: -44,
        rotation: -3,
        rotationY: 16,
        scale: 0.92,
        autoAlpha: 0,
        duration: 0.22,
        stagger: 0.03,
        ease: 'power2.in',
        onComplete: () => {
          if (promptWrapRef.current) {
            gsap.set(promptWrapRef.current, { x: 0, rotation: 0, scale: 1 });
          }
          setVotedIdx(null);
          setIsAutoVote(false);
          setDemoIndex((prev) => prev + 1);
        },
      });
  }, [clearAutoTimer, fxRef, hasData, isDealing, killIdleTweens]);

  const handleVote = useCallback(
    (chosenIdx: number, cardEl: HTMLElement | null, auto = false) => {
      if (votedIdx !== null || !activeRound) return;
      killIdleTweens();
      clearAutoTimer();

      const pointsEarned = auto ? 100 : 100 + Math.min(combo, 4) * 50;
      const nextScore = score + pointsEarned;
      const nextCombo = auto ? combo : combo + 1;

      setVotedIdx(chosenIdx);
      setIsAutoVote(auto);
      setScore(nextScore);
      if (!auto) {
        setCombo(nextCombo);
      }

      if (cardEl) {
        const rect = cardEl.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.48;
        fxRef.current?.burst(cx, cy, auto ? 0.9 : 1.35);

        if (!prefersReducedMotion()) {
          const popId = ++popIdRef.current;
          setScorePops((prev) => [...prev, { id: popId, x: cx, y: cy, label: `+${pointsEarned} pts` }]);
          window.setTimeout(() => {
            setScorePops((prev) => prev.filter((p) => p.id !== popId));
          }, 900);
        }
      }

      if (!prefersReducedMotion()) {
        // Score counter rollup
        if (scoreValueRef.current) {
          const counter = { val: displayedScoreRef.current };
          gsap.to(counter, {
            val: nextScore,
            duration: 0.55,
            ease: 'power2.out',
            onUpdate: () => {
              displayedScoreRef.current = Math.round(counter.val);
              if (scoreValueRef.current) {
                scoreValueRef.current.textContent = String(displayedScoreRef.current);
              }
            },
          });
          gsap.fromTo(
            scoreValueRef.current,
            { scale: 1.45, color: '#34d399' },
            { scale: 1, color: '#f2a93b', duration: 0.45, ease: 'back.out(2)', clearProps: 'transform,color' }
          );
        }

        // Tabletop tremor
        if (demoTableRef.current) {
          const amp = 4 * (auto ? 0.6 : 1.15);
          gsap
            .timeline({ overwrite: 'auto' })
            .to(demoTableRef.current, { x: -amp, y: amp * 0.5, duration: 0.045, ease: 'power1.out' })
            .to(demoTableRef.current, { x: amp, y: -amp * 0.6, duration: 0.055, ease: 'power1.inOut' })
            .to(demoTableRef.current, { x: -amp * 0.5, y: amp * 0.3, duration: 0.055, ease: 'power1.inOut' })
            .to(demoTableRef.current, { x: 0, y: 0, duration: 0.14, ease: 'elastic.out(1, 0.45)', clearProps: 'x,y' });
        }

        // Card reveal flip & vote bars
        const cards = cardsGridRef.current?.querySelectorAll<HTMLElement>('.demo-card') ?? [];
        const totalVotes = activeRound.answers.reduce(
          (sum, a, idx) => sum + Number(a.baseVotes || 0) + (idx === chosenIdx ? 1 : 0),
          0
        );

        cards.forEach((btn, idx) => {
          const answer = activeRound.answers[idx];
          if (!answer) return;
          const votes = Number(answer.baseVotes || 0) + (idx === chosenIdx ? 1 : 0);
          const ratio = totalVotes > 0 ? votes / totalVotes : 0;
          const barEl = btn.querySelector<HTMLElement>('.demo-card-bar');

          if (idx === chosenIdx) {
            gsap
              .timeline({ overwrite: 'auto' })
              .to(btn, { scale: 0.95, rotationX: 7, duration: 0.08, ease: 'power1.in' })
              .to(btn, { scale: 1.03, rotationX: -3, duration: 0.18, ease: 'power2.out' })
              .to(btn, { scale: 1, rotationX: 0, duration: 0.32, ease: 'elastic.out(1, 0.42)', clearProps: 'transform' });
          } else {
            gsap.fromTo(
              btn,
              { rotationX: 12 },
              { rotationX: 0, duration: 0.38, delay: idx * 0.04, ease: 'back.out(1.4)', clearProps: 'transform' }
            );
          }

          if (barEl) {
            gsap.to(barEl, { scaleX: Math.max(ratio, 0.12), duration: 0.65, ease: 'expo.out' });
          }
        });
      } else if (scoreValueRef.current) {
        displayedScoreRef.current = nextScore;
        scoreValueRef.current.textContent = String(nextScore);
      }
    },
    [activeRound, clearAutoTimer, combo, fxRef, killIdleTweens, score, votedIdx]
  );

  // Hero opening sequence + desktop 3D tilt & magnetic CTA
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          isDesktop: '(min-width: 901px)',
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { isDesktop, reduceMotion } = context.conditions ?? {};
          if (reduceMotion) return;

          const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });

          if (heroHaloRef.current) {
            const outerRing = heroHaloRef.current.querySelector('.halo-ring-outer');
            const midRing = heroHaloRef.current.querySelector('.halo-ring-mid');
            const diamonds = heroHaloRef.current.querySelectorAll('.halo-diamond');

            tl.fromTo(
              heroHaloRef.current,
              { scale: 0.55, rotation: -35, autoAlpha: 0 },
              { scale: 1, rotation: 0, autoAlpha: 0.8, duration: 1.05, ease: 'expo.out' },
              0
            );
            if (diamonds.length) {
              tl.fromTo(
                diamonds,
                { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%' },
                { scale: 1, autoAlpha: 0.85, duration: 0.5, stagger: 0.06, ease: 'back.out(2.5)' },
                0.25
              );
            }
            if (outerRing) {
              gsap.to(outerRing, {
                rotation: 360,
                svgOrigin: '130 130',
                duration: 38,
                repeat: -1,
                ease: 'none',
              });
            }
            if (midRing) {
              gsap.to(midRing, {
                rotation: -360,
                svgOrigin: '130 130',
                duration: 26,
                repeat: -1,
                ease: 'none',
              });
            }
          }

          tl.from(
            '.hero-brand-word',
            {
              y: 42,
              rotationX: -38,
              scale: 0.84,
              autoAlpha: 0,
              transformOrigin: '50% 80%',
              duration: 0.85,
              ease: 'expo.out',
              clearProps: 'transform',
            },
            0.06
          );

          gsap.to('.hero-brand-word', {
            backgroundPosition: '200% center',
            duration: 6.5,
            repeat: -1,
            ease: 'none',
          });

          tl.from(
            '.line-inner',
            {
              yPercent: 118,
              skewY: 4,
              autoAlpha: 0,
              duration: 0.72,
              stagger: 0.12,
              clearProps: 'transform',
            },
            0.18
          );

          tl.from(
            '.gsap-intro-fade',
            {
              y: 22,
              autoAlpha: 0,
              duration: 0.55,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform',
            },
            0.34
          );

          tl.from(
            '.gsap-table',
            {
              y: 44,
              rotationX: 14,
              scale: 0.91,
              autoAlpha: 0,
              duration: 0.82,
              ease: 'back.out(1.25)',
              clearProps: 'transform',
              onComplete: () => {
                if (demoTableRef.current) {
                  const rect = demoTableRef.current.getBoundingClientRect();
                  fxRef.current?.pulseRings(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, 1.1);
                }
              },
            },
            0.22
          );

          const sheen = playCtaRef.current?.querySelector('.btn-sheen');
          if (sheen) {
            gsap.to(sheen, {
              x: '320%',
              duration: 0.95,
              delay: 1.1,
              repeat: -1,
              repeatDelay: 4.5,
              ease: 'power2.inOut',
            });
          }

          if (!isDesktop) return;

          const tableEl = demoTableRef.current;
          const ctaEl = playCtaRef.current;
          const cleanups: Array<() => void> = [];

          if (tableEl) {
            const rotXTo = gsap.quickTo(tableEl, 'rotationX', { duration: 0.45, ease: 'power3.out' });
            const rotYTo = gsap.quickTo(tableEl, 'rotationY', { duration: 0.45, ease: 'power3.out' });

            const onTableMove = (e: PointerEvent) => {
              const rect = tableEl.getBoundingClientRect();
              const px = (e.clientX - rect.left) / rect.width;
              const py = (e.clientY - rect.top) / rect.height;
              tableEl.style.setProperty('--spot-x', `${(px * 100).toFixed(1)}%`);
              tableEl.style.setProperty('--spot-y', `${(py * 100).toFixed(1)}%`);
              rotYTo((px - 0.5) * 8);
              rotXTo((0.5 - py) * 7);
            };
            const onTableLeave = () => {
              rotXTo(0);
              rotYTo(0);
              tableEl.style.setProperty('--spot-x', '50%');
              tableEl.style.setProperty('--spot-y', '35%');
            };

            tableEl.addEventListener('pointermove', onTableMove);
            tableEl.addEventListener('pointerleave', onTableLeave);
            cleanups.push(() => {
              tableEl.removeEventListener('pointermove', onTableMove);
              tableEl.removeEventListener('pointerleave', onTableLeave);
            });
          }

          if (ctaEl) {
            const ctaXTo = gsap.quickTo(ctaEl, 'x', { duration: 0.35, ease: 'power3.out' });
            const ctaYTo = gsap.quickTo(ctaEl, 'y', { duration: 0.35, ease: 'power3.out' });

            const onCtaMove = (e: PointerEvent) => {
              const rect = ctaEl.getBoundingClientRect();
              const dx = e.clientX - (rect.left + rect.width / 2);
              const dy = e.clientY - (rect.top + rect.height / 2);
              ctaXTo(dx * 0.22);
              ctaYTo(dy * 0.26);
            };
            const onCtaLeave = () => {
              ctaXTo(0);
              ctaYTo(0);
            };

            ctaEl.addEventListener('pointermove', onCtaMove);
            ctaEl.addEventListener('pointerleave', onCtaLeave);
            cleanups.push(() => {
              ctaEl.removeEventListener('pointermove', onCtaMove);
              ctaEl.removeEventListener('pointerleave', onCtaLeave);
            });
          }

          return () => {
            cleanups.forEach((fn) => fn());
          };
        }
      );

      return () => {
        mm.revert();
      };
    },
    { scope: rootRef }
  );

  // Deal-in animation whenever round changes
  useGSAP(
    () => {
      if (!hasData || prefersReducedMotion()) return;
      killIdleTweens();

      const cards = cardsGridRef.current?.querySelectorAll('.demo-card') ?? [];
      const seatPills = demoTableRef.current?.querySelectorAll('.seat-pill') ?? [];

      const tl = gsap.timeline({
        overwrite: 'auto',
        onComplete: () => {
          cards.forEach((c, idx) => {
            const tween = gsap.to(c, {
              y: idx % 2 === 0 ? -3 : 3,
              duration: 2.2 + idx * 0.25,
              repeat: -1,
              yoyo: true,
              ease: 'sine.inOut',
            });
            idleTweensRef.current.push(tween);
          });
        },
      });

      if (seatPills.length) {
        tl.fromTo(
          seatPills,
          { y: -10, scale: 0.88, autoAlpha: 0 },
          { y: 0, scale: 1, autoAlpha: 1, duration: 0.3, stagger: 0.04, ease: 'back.out(1.6)', clearProps: 'transform' },
          0
        );
      }

      if (promptWrapRef.current) {
        tl.fromTo(
          promptWrapRef.current,
          { y: 18, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.36, ease: 'power3.out', clearProps: 'transform' },
          0.04
        );
      }

      if (cards.length) {
        tl.fromTo(
          cards,
          { x: 64, y: -22, rotation: 5, rotationY: -22, scale: 0.82, autoAlpha: 0 },
          {
            x: 0,
            y: 0,
            rotation: 0,
            rotationY: 0,
            scale: 1,
            autoAlpha: 1,
            duration: 0.5,
            stagger: 0.085,
            ease: 'back.out(1.5)',
            clearProps: 'transform',
          },
          '<0.08'
        );
      }

      return () => {
        tl.kill();
        killIdleTweens();
      };
    },
    { scope: demoTableRef, dependencies: [demoIndex, hasData] }
  );

  // Combo badge bounce
  useEffect(() => {
    if (combo >= 2 && comboBadgeRef.current && !prefersReducedMotion()) {
      gsap.fromTo(
        comboBadgeRef.current,
        { scale: 0.5 },
        { scale: 1, duration: 0.35, ease: 'back.out(2.2)', clearProps: 'transform' }
      );
    }
  }, [combo]);

  // Hover-pausable countdown progress bar for auto-demo
  useEffect(() => {
    if (!hasData) {
      clearAutoTimer();
      return;
    }

    const ms = votedIdx === null ? 4200 : 3400;
    const onComplete = () => {
      if (hoveredRef.current) {
        timerTweenRef.current?.restart();
        timerTweenRef.current?.pause();
        return;
      }
      if (votedIdx === null) {
        const firstCard = cardsGridRef.current?.querySelector<HTMLElement>('.demo-card') ?? null;
        handleVote(0, firstCard, true);
      } else {
        dealNextRound();
      }
    };

    if (!prefersReducedMotion() && timerBarRef.current) {
      timerTweenRef.current = gsap.fromTo(
        timerBarRef.current,
        { scaleX: 0 },
        { scaleX: 1, duration: ms / 1000, ease: 'none', onComplete }
      );
      if (hoveredRef.current) {
        timerTweenRef.current.pause();
      }
    } else {
      fallbackTimerRef.current = window.setTimeout(onComplete, ms);
    }

    return () => {
      clearAutoTimer();
    };
  }, [clearAutoTimer, dealNextRound, demoIndex, handleVote, hasData, votedIdx]);

  useEffect(() => {
    if (!timerTweenRef.current) return;
    if (hovered) {
      timerTweenRef.current.pause();
    } else {
      timerTweenRef.current.resume();
    }
  }, [hovered]);

  const handlePlayCtaClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate('/login');
  };

  const totalVotes = activeRound
    ? activeRound.answers.reduce(
        (sum, a, idx) => sum + Number(a.baseVotes || 0) + (idx === votedIdx ? 1 : 0),
        0
      )
    : 0;

  return (
    <section ref={rootRef} className="landing-playground">
      <div className="landing-intro">
        <div className="hero-emblem-wrap">
          <svg
            ref={heroHaloRef}
            className="hero-halo-svg"
            viewBox="0 0 260 260"
            fill="none"
            aria-hidden="true"
          >
            <circle
              className="halo-ring halo-ring-outer"
              cx="130"
              cy="130"
              r="118"
              stroke="url(#haloGradA)"
              strokeWidth="1.2"
              strokeDasharray="10 8"
            />
            <circle
              className="halo-ring halo-ring-mid"
              cx="130"
              cy="130"
              r="92"
              stroke="url(#haloGradB)"
              strokeWidth="1.4"
              strokeDasharray="140 36 28 36"
            />
            <circle
              className="halo-ring halo-ring-inner"
              cx="130"
              cy="130"
              r="66"
              stroke="rgba(242, 169, 59, 0.28)"
              strokeWidth="1"
            />
            <path className="halo-diamond" d="M130 10 L135 22 L130 34 L125 22 Z" fill="#F2A93B" opacity="0.85" />
            <path className="halo-diamond" d="M250 130 L238 135 L226 130 L238 125 Z" fill="#34D399" opacity="0.85" />
            <path className="halo-diamond" d="M130 250 L135 238 L130 226 L125 238 Z" fill="#F46B6B" opacity="0.85" />
            <path className="halo-diamond" d="M10 130 L22 135 L34 130 L22 125 Z" fill="#F5F2EB" opacity="0.7" />
            <defs>
              <linearGradient id="haloGradA" x1="12" y1="12" x2="248" y2="248" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F2A93B" stopOpacity="0.75" />
                <stop offset="0.5" stopColor="#F46B6B" stopOpacity="0.35" />
                <stop offset="1" stopColor="#34D399" stopOpacity="0.75" />
              </linearGradient>
              <linearGradient id="haloGradB" x1="222" y1="38" x2="38" y2="222" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F5F2EB" stopOpacity="0.55" />
                <stop offset="1" stopColor="#F2A93B" stopOpacity="0.15" />
              </linearGradient>
            </defs>
          </svg>

          <h1 className="landing-headline">
            <span className="guj hero-brand-word">રમો</span>
            <span className="hero-subline">
              <span className="line-mask">
                <span className="line-inner">Bluff your friends.</span>
              </span>
              <span className="line-mask">
                <span className="line-inner hero-subline-accent">Own the reveal.</span>
              </span>
            </span>
          </h1>
        </div>

        <p className="landing-copy gsap-intro-fade">
          Four or more friends. One hot seat. Write an anonymous bluff, vote blind, and watch the whole table erupt.
        </p>

        <div className="landing-cta-row gsap-intro-fade">
          <a
            ref={playCtaRef}
            href="/login"
            onClick={handlePlayCtaClick}
            className="btn btn-primary btn-lg btn-magnetic"
          >
            <span className="btn-sheen" aria-hidden="true" />
            <span>Play with your group</span>
            <ArrowRight size={18} aria-hidden="true" />
          </a>
          <button
            ref={dealBtnRef}
            type="button"
            className="btn btn-secondary btn-lg"
            disabled={!hasData || isDealing}
            onClick={dealNextRound}
          >
            Deal next card
          </button>
        </div>

        <div className="hero-specs gsap-intro-fade" aria-label="Game format">
          <span className="spec-chip">
            <Users size={14} aria-hidden="true" />
            <span>
              {minPlayers} to {maxPlayers} players
            </span>
          </span>
          <span className="spec-chip">
            <CheckSquare size={14} aria-hidden="true" />
            <span>{totalRounds} rounds</span>
          </span>
          <span className="spec-chip">
            <Zap size={14} aria-hidden="true" />
            <span>Live room sync</span>
          </span>
        </div>
      </div>

      {/* Interactive 3D Playable Tabletop Stage */}
      <div
        ref={demoTableRef}
        className="demo-table gsap-table"
        aria-label="Interactive playable game demo"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div className="demo-table-spotlight" aria-hidden="true" />

        <div className="demo-seats" aria-label="Sample 4-player table">
          {seats.map((seat) => (
            <div
              key={seat.name}
              className={`seat-pill${seat.isHot ? ' is-hotseat' : ''}${seat.isWinner ? ' is-winner' : ''}`}
            >
              <span className="seat-avatar">{seat.name.charAt(0).toUpperCase()}</span>
              <div className="seat-meta">
                <span className="seat-name">{seat.name}</span>
                <span className="seat-status">{seat.role}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="demo-hud">
          <div className="spotlight-chip">
            <span className="live-dot" aria-hidden="true" />
            <span>Hot seat:</span>
            <strong>{activeRound?.player ?? 'Table'}</strong>
          </div>
          <div className="demo-hud-right">
            <span className={`demo-phase-pill${votedIdx !== null ? ' is-reveal' : ''}`}>
              {!hasData ? 'Setup' : votedIdx !== null ? 'Revealed' : 'Blind vote'}
            </span>
            <div className="demo-score-pill">
              <span className="demo-score-label">Hype</span>
              <span ref={scoreValueRef} className="mono demo-score-num">
                0
              </span>
              {combo >= 2 ? (
                <span ref={comboBadgeRef} className="combo-badge">
                  {combo >= 4 ? `${combo}x On Fire` : `${combo}x Streak`}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div ref={promptWrapRef} className="demo-prompt-wrap">
          <p className="demo-prompt">
            {hasData && activeQuestion ? (
              <PromptText template={activeQuestion.prompt} playerName={activeRound?.player} />
            ) : (
              'Waiting for prestored prompts from Supabase.'
            )}
          </p>
          <p className="demo-hint">
            {!hasData
              ? 'Run the database migration to populate public.questions and public.demo_rounds.'
              : votedIdx === null
                ? 'Tap a card below to vote and detonate the reveal'
                : isAutoVote
                  ? 'Auto-preview: tap any card yourself or deal the next round!'
                  : 'Bluff busted! Dealing the next prompt shortly…'}
          </p>
        </div>

        <div ref={cardsGridRef} className="demo-cards-grid" role="group" aria-label="Sample player answers">
          {hasData && activeRound
            ? activeRound.answers.map((ans, idx) => {
                const isRevealed = votedIdx !== null;
                const isPicked = votedIdx === idx;
                const votes = Number(ans.baseVotes || 0) + (isPicked ? 1 : 0);
                const ratio = totalVotes > 0 ? votes / totalVotes : 0;

                return (
                  <button
                    key={`${demoIndex}-${idx}`}
                    type="button"
                    disabled={isRevealed}
                    onClick={(e) => handleVote(idx, e.currentTarget, false)}
                    className={`demo-card${isRevealed ? ' is-revealed' : ''}${isPicked ? ' is-picked' : ''}`}
                  >
                    <span className="demo-card-glint" aria-hidden="true" />
                    <span
                      className="demo-card-bar"
                      aria-hidden="true"
                      style={
                        prefersReducedMotion() && isRevealed
                          ? { transform: `scaleX(${Math.max(ratio, 0.12)})` }
                          : undefined
                      }
                    />
                    <div className="demo-card-text">“{ans.text}”</div>
                    <div className="demo-card-foot">
                      <span className="demo-card-author">
                        {isRevealed ? `By ${ans.author}` : 'Author hidden · Tap to vote'}
                      </span>
                      <span className="demo-card-votes mono">
                        {isRevealed ? `${votes} ${votes === 1 ? 'vote' : 'votes'}` : ''}
                      </span>
                    </div>
                  </button>
                );
              })
            : null}
        </div>

        <div className="demo-progress-track" aria-hidden="true">
          <div ref={timerBarRef} className="demo-timer-bar" />
        </div>
      </div>

      {scorePops.map((pop) => (
        <ScorePop key={pop.id} x={pop.x} y={pop.y} label={pop.label} />
      ))}
    </section>
  );
}

function ScorePop({ x, y, label }: { x: number; y: number; label: string }) {
  const elRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!elRef.current || prefersReducedMotion()) return;
    gsap.fromTo(
      elRef.current,
      { xPercent: -50, yPercent: -50, scale: 0.4, autoAlpha: 0 },
      {
        y: -54,
        scale: 1.25,
        autoAlpha: 1,
        duration: 0.36,
        ease: 'back.out(2.2)',
        onComplete: () => {
          if (!elRef.current) return;
          gsap.to(elRef.current, {
            y: -86,
            autoAlpha: 0,
            duration: 0.45,
            ease: 'power2.in',
          });
        },
      }
    );
  });

  return (
    <div ref={elRef} className="score-pop" style={{ left: `${x}px`, top: `${y}px` }}>
      {label}
    </div>
  );
}
