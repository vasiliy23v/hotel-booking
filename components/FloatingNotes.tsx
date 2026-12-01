'use client';

import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';

type Shape = 'eighth' | 'beamed' | 'quarter';

interface NoteSpec {
  shape: Shape;
  /** Позиция центра в процентах от панели */
  x: number;
  y: number;
  size: number;
  /** «Глубина»: чем больше, тем ближе к зрителю — крупнее, ярче и сильнее реагирует на мышь */
  depth: number;
  /** Длительность одного «покачивания», сек */
  dur: number;
  delay: number;
  dx: number;
  dy: number;
  rot: number;
  amber?: boolean;
  /** false — на телефоне не показываем, чтобы не мешали форме */
  mobile?: boolean;
}

// Позиции заданы вручную (без Math.random), чтобы не было расхождений при гидратации
const NOTES: NoteSpec[] = [
  { shape: 'eighth', x: 7, y: 12, size: 38, depth: 0.9, dur: 8.5, delay: -2, dx: 10, dy: -16, rot: 9 },
  { shape: 'beamed', x: 90, y: 9, size: 44, depth: 0.7, dur: 10, delay: -6, dx: -12, dy: -14, rot: 8, amber: true },
  { shape: 'quarter', x: 14, y: 36, size: 24, depth: 0.4, dur: 9, delay: -4, dx: 8, dy: -12, rot: 12 },
  { shape: 'beamed', x: 93, y: 34, size: 30, depth: 0.5, dur: 11, delay: -8, dx: -8, dy: -10, rot: 7, mobile: false },
  { shape: 'eighth', x: 5, y: 62, size: 32, depth: 0.65, dur: 9.5, delay: -1, dx: 12, dy: -14, rot: 10, mobile: false },
  { shape: 'quarter', x: 88, y: 60, size: 40, depth: 0.95, dur: 8, delay: -5, dx: -10, dy: -18, rot: 9, amber: true },
  { shape: 'beamed', x: 17, y: 86, size: 42, depth: 0.85, dur: 10.5, delay: -3, dx: 10, dy: -14, rot: 8 },
  { shape: 'eighth', x: 84, y: 88, size: 26, depth: 0.35, dur: 12, delay: -7, dx: -8, dy: -12, rot: 12 },
  { shape: 'quarter', x: 48, y: 4, size: 22, depth: 0.3, dur: 11, delay: -9, dx: 6, dy: -10, rot: 10, mobile: false },
  { shape: 'eighth', x: 62, y: 96, size: 30, depth: 0.55, dur: 9, delay: -2, dx: -8, dy: -12, rot: 9, mobile: false },
  { shape: 'beamed', x: 30, y: 6, size: 28, depth: 0.45, dur: 12, delay: -10, dx: 8, dy: -10, rot: 7, mobile: false },
];

const GLYPHS: Record<Shape, string> = {
  eighth:
    '<ellipse cx="8" cy="18" rx="3.4" ry="2.6" transform="rotate(-20 8 18)" stroke="none"/>' +
    '<path d="M10.9 17.2V4" stroke-width="1.7" stroke-linecap="round" fill="none"/>' +
    '<path d="M10.9 4c1.3 3.4 6 3.8 6 8.4-.2-2.3-2.2-3.4-6-3.8z" stroke="none"/>',
  quarter:
    '<ellipse cx="9" cy="18.5" rx="3.6" ry="2.7" transform="rotate(-20 9 18.5)" stroke="none"/>' +
    '<path d="M12.2 17.5V3.5" stroke-width="1.7" stroke-linecap="round" fill="none"/>',
  beamed:
    '<ellipse cx="6.5" cy="18.5" rx="3.2" ry="2.5" transform="rotate(-20 6.5 18.5)" stroke="none"/>' +
    '<ellipse cx="16.5" cy="16.5" rx="3.2" ry="2.5" transform="rotate(-20 16.5 16.5)" stroke="none"/>' +
    '<path d="M9.3 17.6V6.2M19.3 15.6V4" stroke-width="1.6" stroke-linecap="round" fill="none"/>' +
    '<path d="M9.3 6.2 19.3 4v3.4l-10 2.2z" stroke="none"/>',
};
const SHAPES: Shape[] = ['eighth', 'quarter', 'beamed'];

function NoteGlyph({ shape }: { shape: Shape }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-full w-full"
      fill="currentColor"
      stroke="currentColor"
      dangerouslySetInnerHTML={{ __html: GLYPHS[shape] }}
    />
  );
}

const REPEL_RADIUS = 150; // px вокруг курсора, где ноты «разлетаются»
const REPEL_PUSH = 48; // максимальное смещение от курсора
const PARALLAX = 26; // сдвиг по всему экрану (для самой «ближней» ноты)

/**
 * Лёгкие парящие ноты на фоне панели входа: сами покачиваются (CSS), а при движении мыши
 * смещаются с параллаксом и мягко отлетают от курсора. Цикл анимации работает только пока
 * ноты догоняют цель, в покое процессор не занят. На телефонах и при «уменьшении движения»
 * мышь не отслеживается.
 */
export function FloatingNotes() {
  const rootRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const cur = NOTES.map(() => ({ x: 0, y: 0 }));
    const tgt = NOTES.map(() => ({ x: 0, y: 0 }));
    let mouse: { x: number; y: number } | null = null;
    let raf = 0;

    const computeTargets = () => {
      const rect = root.getBoundingClientRect();
      for (let i = 0; i < NOTES.length; i++) {
        const spec = NOTES[i];
        if (!mouse) {
          tgt[i].x = 0;
          tgt[i].y = 0;
          continue;
        }
        const nx = (mouse.x / window.innerWidth - 0.5) * 2;
        const ny = (mouse.y / window.innerHeight - 0.5) * 2;
        let x = -nx * PARALLAX * spec.depth;
        let y = -ny * PARALLAX * spec.depth;

        const bx = rect.left + (spec.x / 100) * rect.width;
        const by = rect.top + (spec.y / 100) * rect.height;
        const ddx = bx - mouse.x;
        const ddy = by - mouse.y;
        const dist = Math.hypot(ddx, ddy);
        if (dist < REPEL_RADIUS && dist > 0.01) {
          const k = (1 - dist / REPEL_RADIUS) ** 2 * REPEL_PUSH * (0.6 + spec.depth * 0.8);
          x += (ddx / dist) * k;
          y += (ddy / dist) * k;
        }
        tgt[i].x = x;
        tgt[i].y = y;
      }
    };

    const tick = () => {
      computeTargets();
      let moving = false;
      for (let i = 0; i < NOTES.length; i++) {
        cur[i].x += (tgt[i].x - cur[i].x) * 0.1;
        cur[i].y += (tgt[i].y - cur[i].y) * 0.1;
        if (Math.abs(tgt[i].x - cur[i].x) > 0.05 || Math.abs(tgt[i].y - cur[i].y) > 0.05) moving = true;
        const el = itemRefs.current[i];
        if (el) el.style.transform = `translate3d(${cur[i].x.toFixed(2)}px, ${cur[i].y.toFixed(2)}px, 0)`;
      }
      raf = moving ? requestAnimationFrame(tick) : 0;
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      mouse = { x: e.clientX, y: e.clientY };
      kick();
    };
    const onLeave = () => {
      mouse = null;
      kick();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('blur', onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Ноты вылетают из поля при вводе текста и из кнопки при отправке формы
  useEffect(() => {
    const root = rootRef.current;
    const panel = root?.parentElement;
    if (!root || !panel) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const MAX_ALIVE = 18;
    const spawn = (clientX: number, clientY: number, spreadX: number, rise: number, delayMs = 0) => {
      if (root.querySelectorAll('.note-rise').length >= MAX_ALIVE) return;
      const rect = root.getBoundingClientRect();
      const size = 18 + Math.random() * 12;
      const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      const el = document.createElement('div');
      el.className = 'note-rise';
      el.style.left = `${clientX - rect.left}px`;
      el.style.top = `${clientY - rect.top}px`;
      el.style.width = el.style.height = `${size}px`;
      el.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
      el.style.color = Math.random() < 0.3 ? '#c98b4a' : '#6b4a36';
      el.style.setProperty('--tx', `${(Math.random() - 0.5) * 2 * spreadX}px`);
      el.style.setProperty('--ty', `${-(rise * (0.6 + Math.random() * 0.6))}px`);
      el.style.setProperty('--r', `${(Math.random() - 0.5) * 50}deg`);
      if (delayMs) el.style.animationDelay = `${delayMs}ms`;
      el.innerHTML = `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="currentColor" stroke="currentColor">${GLYPHS[shape]}</svg>`;
      el.addEventListener('animationend', () => el.remove(), { once: true });
      root.appendChild(el);
    };

    let lastTyped = 0;
    const onInput = (e: Event) => {
      const t = e.target;
      if (!(t instanceof HTMLInputElement) || !panel.contains(t)) return;
      const now = performance.now();
      if (now - lastTyped < 140) return;
      lastTyped = now;
      const r = t.getBoundingClientRect();
      // Примерное положение курсора в строке: растёт с длиной текста
      const caretX = r.left + 24 + Math.min(t.value.length * 10, Math.max(r.width - 90, 0));
      spawn(caretX, r.top + r.height * 0.3, 26, 130);
    };

    const onSubmit = (e: Event) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement) || !panel.contains(form)) return;
      const submitter = (e as SubmitEvent).submitter ?? form.querySelector('button[type="submit"]');
      if (!submitter) return;
      const r = submitter.getBoundingClientRect();
      for (let i = 0; i < 8; i++) {
        spawn(r.left + r.width * (0.2 + 0.6 * Math.random()), r.top + r.height * 0.3, 150, 190, i * 40);
      }
    };

    document.addEventListener('input', onInput, true);
    document.addEventListener('submit', onSubmit, true);
    return () => {
      document.removeEventListener('input', onInput, true);
      document.removeEventListener('submit', onSubmit, true);
    };
  }, []);

  return (
    <div ref={rootRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {NOTES.map((n, i) => (
        <div
          key={i}
          ref={(el) => {
            itemRefs.current[i] = el;
          }}
          className={`absolute will-change-transform ${n.mobile === false ? 'hidden sm:block' : ''}`}
          style={{
            left: `${n.x}%`,
            top: `${n.y}%`,
            width: n.size,
            height: n.size,
            marginLeft: -n.size / 2,
            marginTop: -n.size / 2,
          }}
        >
          <div
            className="note-float h-full w-full"
            style={
              {
                '--dx': `${n.dx}px`,
                '--dy': `${n.dy}px`,
                '--r': `${n.rot}deg`,
                animationDuration: `${n.dur}s`,
                animationDelay: `${n.delay}s`,
                color: n.amber ? '#c98b4a' : '#6b4a36',
                opacity: 0.13 + n.depth * 0.22,
                filter: n.depth < 0.45 ? 'blur(1.2px)' : undefined,
              } as CSSProperties
            }
          >
            <NoteGlyph shape={n.shape} />
          </div>
        </div>
      ))}
    </div>
  );
}
