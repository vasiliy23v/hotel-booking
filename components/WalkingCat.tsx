'use client';

import { useEffect, useRef } from 'react';

// Размер одного кадра в спрайт-листах (см. public/cat/*.webp: 8 кадров в ряд)
const FRAMES = 8;
const FW = 314;
const FH = 300;
const WALK_SRC = '/cat/cat-walk.webp';
const IDLE_SRC = '/cat/cat-idle.webp';
const WALK_FRAME_SEC = 0.105;
// Покой: [кадр, сколько держать, сек]. Кадры 2, 5, 6 — глаза закрыты, их держим коротко (моргание)
const IDLE_SEQ: [number, number][] = [
  [0, 0.9], [1, 0.5], [2, 0.14], [3, 0.7], [4, 0.9], [5, 0.14], [6, 0.14], [7, 0.9],
];
const IDLE_TOTAL = IDLE_SEQ.reduce((s, [, d]) => s + d, 0);

type Mode = 'walk' | 'idle';

/**
 * Котик гуляет по низу панели входа: ходит туда-сюда, иногда останавливается и сидит, моргая.
 * Если курсор над панелью, подходит к нему и ждёт. Ничего не перехватывает мышью.
 * При «уменьшении движения» просто стоит. Кадры меняются в одном requestAnimationFrame,
 * DOM обновляется только при смене кадра/режима.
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

    [WALK_SRC, IDLE_SRC].forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    let H = 96;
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
    let wasFollowing = false;
    let mouseLocalX: number | null = null;
    let raf = 0;
    let last = 0;

    const setSheet = (m: Mode) => {
      sprite.style.backgroundImage = `url(${m === 'walk' ? WALK_SRC : IDLE_SRC})`;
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
      H = window.innerWidth >= 1024 ? 132 : 96;
      W = Math.round((H * FW) / FH);
      scale = H / 132;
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
    };

    const tick = (now: number) => {
      const dt = Math.min((now - (last || now)) / 1000, 0.05);
      last = now;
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
          setMode('idle');
          if (Math.abs(dx) > 3) dir = dx > 0 ? 1 : -1;
        }
      } else {
        if (wasFollowing) {
          wasFollowing = false;
          modeT = 0;
          modeDur = 1.5 + Math.random() * 2;
          setMode('idle');
        }
        modeT += dt;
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
            setMode('idle');
            modeDur = 2.5 + Math.random() * 3;
          }
        } else if (modeT > modeDur) {
          setMode('walk');
          modeDur = 5 + Math.random() * 6;
          dir = Math.random() < (maxX - x) / Math.max(maxX, 1) ? 1 : -1;
        }
      }

      let frame: number;
      if (mode === 'walk') {
        animT += dt * (speed / baseSpeed);
        frame = Math.floor(animT / WALK_FRAME_SEC) % FRAMES;
      } else {
        animT += dt;
        let t = animT % IDLE_TOTAL;
        frame = IDLE_SEQ[IDLE_SEQ.length - 1][0];
        for (const [f, d] of IDLE_SEQ) {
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
