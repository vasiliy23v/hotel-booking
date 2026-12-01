'use client';

import { useEffect, useRef } from 'react';

// Размер одного кадра в спрайт-листах (public/cat/*.webp: 8 кадров в ряд, у всех листов одинаковый холст)
const FRAMES = 8;
const FW = 314;
const FH = 308;
const SHEETS = {
  walk: '/cat/cat-walk.webp',
  idle: '/cat/cat-idle.webp',
  sit: '/cat/cat-sit.webp',
  groom: '/cat/cat-groom.webp',
} as const;
type Mode = keyof typeof SHEETS;

const WALK_FRAME_SEC = 0.105;
// [кадр, сколько держать, сек]. Кадры с закрытыми глазами держим коротко (моргание)
const IDLE_SEQ: [number, number][] = [
  [0, 0.9], [1, 0.5], [2, 0.14], [3, 0.7], [4, 0.9], [5, 0.14], [6, 0.14], [7, 0.9],
];
// Сидит: дышит, склоняет голову, щурится с улыбкой, виляет хвостом
const SIT_SEQ: [number, number][] = [
  [0, 1.0], [1, 0.6], [2, 0.8], [3, 0.3], [4, 0.3], [5, 0.5], [6, 0.7], [7, 0.9],
];
// Умывается (один раз): лапка к мордочке, два лизка, потёр ухо, лапка вниз
const GROOM_SEQ: [number, number][] = [
  [0, 0.4], [1, 0.4], [2, 0.3], [3, 0.3], [2, 0.3], [3, 0.3], [4, 0.5], [5, 0.45], [6, 0.5], [7, 0.6],
];
const total = (seq: [number, number][]) => seq.reduce((s, [, d]) => s + d, 0);
const SEQS: Partial<Record<Mode, { seq: [number, number][]; total: number }>> = {
  idle: { seq: IDLE_SEQ, total: total(IDLE_SEQ) },
  sit: { seq: SIT_SEQ, total: total(SIT_SEQ) },
  groom: { seq: GROOM_SEQ, total: total(GROOM_SEQ) },
};

/**
 * Котик гуляет по низу панели входа: ходит туда-сюда, останавливается, стоит и моргает, садится,
 * иногда умывается. Если курсор над панелью, подходит к нему; когда курсор долго не двигается,
 * садится рядом. Ничего не перехватывает мышью. При «уменьшении движения» просто стоит.
 * Кадры меняются в одном requestAnimationFrame, DOM обновляется только при смене кадра/режима.
 */
export function WalkingCat() {
  const layerRef = useRef<HTMLDivElement>(null);
  const catRef = useRef<HTMLDivElement>(null);
  const spriteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const cat = catRef.current;
    const sprite = spriteRef.current;
    const panel = layer?.parentElement;
    if (!layer || !cat || !sprite || !panel) return;

    Object.values(SHEETS).forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    let H = 98;
    let W = Math.round((H * FW) / FH);
    let scale = 1;
    let panelW = panel.clientWidth;

    let mode: Mode = 'idle';
    let shownMode: Mode | null = null;
    let shownFrame = -1;
    let shownDir = 0;
    let dir = 1;
    let x = 0;
    let animT = 0;
    let modeT = 0;
    let modeDur = 0.8;
    let groomAt: number | null = null;
    let wasFollowing = false;
    let mouseLocalX: number | null = null;
    let lastMoveAt = 0;
    let raf = 0;
    let last = 0;

    const setSheet = (m: Mode) => {
      sprite.style.backgroundImage = `url(${SHEETS[m]})`;
      sprite.style.backgroundSize = `${FRAMES * W}px ${H}px`;
    };
    const showFrame = (f: number) => {
      sprite.style.backgroundPosition = `${-f * W}px 0`;
    };
    const applyDir = () => {
      if (dir !== shownDir) {
        sprite.style.transform = dir < 0 ? 'scaleX(-1)' : '';
        shownDir = dir;
      }
    };

    const measure = () => {
      H = window.innerWidth >= 1024 ? 136 : 98;
      W = Math.round((H * FW) / FH);
      scale = H / 136;
      panelW = panel.clientWidth;
      cat.style.width = sprite.style.width = `${W}px`;
      cat.style.height = sprite.style.height = `${H}px`;
      shownMode = null; // перерисуем размер фона
      shownFrame = -1;
    };
    measure();

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      x = Math.min(24, Math.max(panelW - W, 0));
      cat.style.transform = `translate3d(${x}px,0,0)`;
      setSheet('idle');
      showFrame(0);
      applyDir();
      const ro = new ResizeObserver(() => {
        measure();
        setSheet('idle');
        showFrame(0);
      });
      ro.observe(panel);
      return () => ro.disconnect();
    }

    x = Math.random() * Math.max(panelW - W, 0) * 0.5;

    const setMode = (m: Mode) => {
      if (m === mode) return;
      mode = m;
      animT = 0;
      modeT = 0;
      // сидя, кот с вероятностью 60% однажды умоется
      groomAt = m === 'sit' && Math.random() < 0.6 ? 2.5 + Math.random() * 3 : null;
    };

    const tick = (now: number) => {
      const dt = Math.min((now - (last || now)) / 1000, 0.05);
      last = now;
      modeT += dt;
      const maxX = Math.max(panelW - W - 6, 0);
      const baseSpeed = 54 * scale;
      let speed = baseSpeed;

      const target = mouseLocalX === null ? null : Math.max(0, Math.min(maxX, mouseLocalX - W / 2));
      if (target !== null) {
        wasFollowing = true;
        const dx = target - x;
        if (Math.abs(dx) > 22 * scale) {
          setMode('walk');
          dir = dx > 0 ? 1 : -1;
          speed = Math.min(150 * scale, baseSpeed + Math.abs(dx) * 0.6);
          x += dir * Math.min(speed * dt, Math.abs(dx));
        } else {
          if (Math.abs(dx) > 3) dir = dx > 0 ? 1 : -1;
          if (mode === 'walk') setMode('idle');
          // курсор долго стоит на месте: кот садится рядом
          else if (mode === 'idle' && now - lastMoveAt > 3000) setMode('sit');
        }
      } else {
        if (wasFollowing) {
          wasFollowing = false;
          modeT = 0;
          modeDur = mode === 'walk' ? 5 + Math.random() * 5 : 1.5 + Math.random() * 2;
        }
        if (mode === 'walk') {
          x += dir * speed * dt;
          if (x <= 0) {
            x = 0;
            dir = 1;
          } else if (x >= maxX) {
            x = maxX;
            dir = -1;
          }
          if (modeT > modeDur) {
            if (Math.random() < 0.45) {
              setMode('idle');
              modeDur = 2.5 + Math.random() * 3;
            } else {
              setMode('sit');
              modeDur = 6 + Math.random() * 5;
            }
          }
        } else if ((mode === 'idle' || mode === 'sit') && modeT > modeDur && !(mode === 'sit' && groomAt !== null && modeT <= groomAt)) {
          setMode('walk');
          modeDur = 5 + Math.random() * 6;
          dir = Math.random() < (maxX - x) / Math.max(maxX, 1) ? 1 : -1;
        }
      }

      // умывание: из сидячего положения, как только подошло время
      if (mode === 'sit' && groomAt !== null && modeT > groomAt) {
        setMode('groom');
      } else if (mode === 'groom' && animT >= (SEQS.groom?.total ?? 0)) {
        setMode('sit');
        groomAt = null;
        modeDur = 1.5 + Math.random() * 2.5;
      }

      let frame: number;
      if (mode === 'walk') {
        animT += dt * (speed / baseSpeed);
        frame = Math.floor(animT / WALK_FRAME_SEC) % FRAMES;
      } else {
        animT += dt;
        const s = SEQS[mode]!;
        let t = mode === 'groom' ? Math.min(animT, s.total - 0.001) : animT % s.total;
        frame = s.seq[s.seq.length - 1][0];
        for (const [f, d] of s.seq) {
          if (t < d) {
            frame = f;
            break;
          }
          t -= d;
        }
      }

      cat.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      applyDir();
      if (mode !== shownMode) {
        setSheet(mode);
        shownMode = mode;
        shownFrame = -1;
      }
      if (frame !== shownFrame) {
        showFrame(frame);
        shownFrame = frame;
      }
      raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = panel.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      mouseLocalX = inside ? e.clientX - r.left : null;
      lastMoveAt = performance.now();
    };
    const onLeave = () => {
      mouseLocalX = null;
    };

    const ro = new ResizeObserver(() => measure());
    ro.observe(panel);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, []);

  return (
    <div ref={layerRef} aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-40 overflow-hidden">
      <div ref={catRef} className="absolute bottom-2 left-0 will-change-transform">
        <div ref={spriteRef} className="bg-no-repeat" />
      </div>
    </div>
  );
}
