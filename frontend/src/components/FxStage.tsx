import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { prefersReducedMotion } from '../lib/format';

export interface FxController {
  pulseRings: (x: number, y: number, scale?: number) => void;
  burst: (x: number, y: number, intensity?: number) => void;
}

interface FxStageProps {
  active: boolean;
  ref?: Ref<FxController>;
}

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  color: string;
}

interface ShockRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  lineWidth: number;
  color: string;
}

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  size: number;
  rot: number;
  vRot: number;
  alpha: number;
  decay: number;
  color: string;
  shape: 'diamond' | 'tri' | 'streak';
}

const SPARK_COLORS = ['#f2a93b', '#f46b6b', '#34d399', '#f5f2eb'] as const;

export function FxStage({ active, ref }: FxStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const engineRef = useRef({
    width: 0,
    height: 0,
    dpr: 1,
    motes: [] as Mote[],
    rings: [] as ShockRing[],
    shards: [] as Shard[],
    pointerX: -9999,
    pointerY: -9999,
    rafId: 0,
  });

  useImperativeHandle(
    ref,
    () => ({
      pulseRings(x: number, y: number, scale = 1) {
        if (prefersReducedMotion()) return;
        const { rings } = engineRef.current;
        rings.push(
          {
            x,
            y,
            radius: 10,
            maxRadius: 210 * scale,
            alpha: 0.82,
            lineWidth: 3 * scale,
            color: '#f2a93b',
          },
          {
            x,
            y,
            radius: 4,
            maxRadius: 145 * scale,
            alpha: 0.72,
            lineWidth: 2 * scale,
            color: '#34d399',
          }
        );
      },
      burst(x: number, y: number, intensity = 1) {
        if (prefersReducedMotion()) return;
        const eng = engineRef.current;
        eng.rings.push(
          {
            x,
            y,
            radius: 10,
            maxRadius: 210 * intensity,
            alpha: 0.82,
            lineWidth: 3 * intensity,
            color: '#f2a93b',
          },
          {
            x,
            y,
            radius: 4,
            maxRadius: 145 * intensity,
            alpha: 0.72,
            lineWidth: 2 * intensity,
            color: '#34d399',
          }
        );

        const shardCount = Math.round(46 * intensity);
        const shapes: ReadonlyArray<Shard['shape']> = ['diamond', 'tri', 'streak'];
        for (let i = 0; i < shardCount; i++) {
          const angle = (Math.PI * 2 * i) / shardCount + (Math.random() - 0.5) * 0.35;
          const speed = (3.5 + Math.random() * 9.5) * intensity;
          eng.shards.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 2.2 * intensity,
            gravity: 0.24,
            drag: 0.965,
            size: (4 + Math.random() * 6.5) * Math.min(intensity, 1.25),
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.32,
            alpha: 1,
            decay: 0.015 + Math.random() * 0.014,
            color: SPARK_COLORS[i % SPARK_COLORS.length] ?? '#f2a93b',
            shape: shapes[i % shapes.length] ?? 'diamond',
          });
        }
      },
    }),
    []
  );

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.to('.orb-amber', {
          x: 65,
          y: 42,
          scale: 1.15,
          duration: 6.2,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
        gsap.to('.orb-coral', {
          x: -55,
          y: 58,
          scale: 1.12,
          duration: 7.4,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
        gsap.to('.orb-mint', {
          x: 48,
          y: -44,
          scale: 1.18,
          duration: 8.1,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      });
    },
    { scope: stageRef }
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!active || !canvas || prefersReducedMotion()) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const eng = engineRef.current;

    const resize = () => {
      eng.dpr = Math.min(window.devicePixelRatio || 1, 2);
      eng.width = window.innerWidth;
      eng.height = window.innerHeight;
      canvas.width = Math.floor(eng.width * eng.dpr);
      canvas.height = Math.floor(eng.height * eng.dpr);

      if (eng.motes.length === 0) {
        const count = eng.width < 640 ? 28 : 54;
        for (let i = 0; i < count; i++) {
          eng.motes.push({
            x: Math.random() * eng.width,
            y: Math.random() * eng.height,
            vx: (Math.random() - 0.5) * 0.35,
            vy: -0.15 - Math.random() * 0.45,
            r: 1.1 + Math.random() * 2.1,
            alpha: 0.16 + Math.random() * 0.42,
            phase: Math.random() * Math.PI * 2,
            color: SPARK_COLORS[i % SPARK_COLORS.length] ?? '#f2a93b',
          });
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      eng.pointerX = e.clientX;
      eng.pointerY = e.clientY;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      const w = eng.width;
      const h = eng.height;

      ctx.save();
      ctx.setTransform(eng.dpr, 0, 0, eng.dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      for (const m of eng.motes) {
        m.phase += 0.025;
        m.x += m.vx + Math.sin(m.phase) * 0.2;
        m.y += m.vy;

        const dx = m.x - eng.pointerX;
        const dy = m.y - eng.pointerY;
        const distSq = dx * dx + dy * dy;
        if (distSq > 1 && distSq < 19600) {
          const dist = Math.sqrt(distSq);
          const push = ((140 - dist) / 140) * 1.4;
          m.x += (dx / dist) * push;
          m.y += (dy / dist) * push;
        }

        if (m.y < -12) {
          m.y = h + 12;
          m.x = Math.random() * w;
        }
        if (m.x < -12) m.x = w + 12;
        if (m.x > w + 12) m.x = -12;

        ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(m.phase * 1.4));
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = eng.rings.length - 1; i >= 0; i--) {
        const ring = eng.rings[i];
        if (!ring) continue;
        ring.radius += (ring.maxRadius - ring.radius) * 0.14;
        ring.alpha *= 0.91;

        if (ring.alpha <= 0.02) {
          eng.rings.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = ring.alpha;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = Math.max(0.8, ring.lineWidth * ring.alpha);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let i = eng.shards.length - 1; i >= 0; i--) {
        const s = eng.shards[i];
        if (!s) continue;
        s.vx *= s.drag;
        s.vy = s.vy * s.drag + s.gravity;
        s.x += s.vx;
        s.y += s.vy;
        s.rot += s.vRot;
        s.alpha -= s.decay;

        if (s.alpha <= 0.02) {
          eng.shards.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = s.color;

        if (s.shape === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -s.size);
          ctx.lineTo(s.size * 0.65, 0);
          ctx.lineTo(0, s.size);
          ctx.lineTo(-s.size * 0.65, 0);
          ctx.closePath();
          ctx.fill();
        } else if (s.shape === 'tri') {
          ctx.beginPath();
          ctx.moveTo(0, -s.size);
          ctx.lineTo(s.size * 0.85, s.size * 0.75);
          ctx.lineTo(-s.size * 0.85, s.size * 0.75);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-s.size * 1.1, -1.6, s.size * 2.2, 3.2);
        }
        ctx.restore();
      }

      ctx.restore();
      eng.rafId = window.requestAnimationFrame(tick);
    };

    eng.rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(eng.rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active]);

  return (
    <div ref={stageRef} className="ambient-stage" aria-hidden="true">
      <canvas ref={canvasRef} id="fx-canvas" className="fx-canvas" />
      <div className="ambient-grid" />
      <div className="ambient-orb orb-amber" />
      <div className="ambient-orb orb-coral" />
      <div className="ambient-orb orb-mint" />
    </div>
  );
}
