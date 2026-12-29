'use client';

import * as React from 'react';
import { Pause, Play } from 'lucide-react';
import { SPRINGS } from '@/lib/motion';
import { prefersReducedMotion, useSpring } from '@/lib/use-spring';
import { cn } from '@/lib/utils';

export interface CarouselProps {
  children: React.ReactNode;
  /** What the carousel shows, for screen readers. */
  label: string;
  /** Milliseconds between slides; 0 turns autoplay off. */
  delay?: number;
  className?: string;
}

const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Endless carousel: drag or fling it, use the dots, or let it advance by itself. */
export function Carousel({ children, label, delay = 4000, className }: CarouselProps) {
  const slides = React.Children.toArray(children);
  const count = slides.length;
  const rootRef = React.useRef<HTMLDivElement>(null);
  const slideRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const target = React.useRef(0);
  const drag = React.useRef<{ id: number; x: number; from: number; lastX: number; lastT: number; v: number } | null>(null);
  const [active, setActive] = React.useState(0);
  const [playing, setPlaying] = React.useState(delay > 0);
  const [held, setHeld] = React.useState(false);

  const place = (pos: number) => {
    slideRefs.current.forEach((el, i) => {
      if (!el) return;
      const offset = mod(i - pos + count / 2, count) - count / 2;
      el.style.transform = `translate3d(${offset * 100}%, 0, 0)`;
      el.style.visibility = Math.abs(offset) < 1.05 ? 'visible' : 'hidden';
    });
  };
  const position = useSpring(0, place, SPRINGS.smooth);

  const go = React.useCallback(
    (to: number, v?: number) => {
      target.current = to;
      setActive(mod(to, count));
      position.to(to, { v });
    },
    [count, position],
  );

  React.useEffect(() => {
    if (prefersReducedMotion()) setPlaying(false);
  }, []);

  React.useEffect(() => {
    if (!playing || held || count < 2) return;
    const id = setInterval(() => !document.hidden && go(target.current + 1), delay);
    return () => clearInterval(id);
  }, [playing, held, count, delay, go, active]);

  const release = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (e.pointerType !== 'mouse') setHeld(false);
    const v = e.timeStamp - d.lastT > 100 ? 0 : d.v;
    const landing = Math.round(position.get() + v * 0.2);
    go(Math.max(d.from - 1, Math.min(d.from + 1, landing)), v);
  };

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      className={cn('relative select-none overflow-hidden', className)}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div
        className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing"
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.button !== 0 || count < 2) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          position.set(position.get());
          setHeld(true);
          drag.current = {
            id: e.pointerId,
            x: e.clientX + position.get() * rootRef.current!.offsetWidth,
            from: target.current,
            lastX: e.clientX,
            lastT: e.timeStamp,
            v: 0,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const width = rootRef.current!.offsetWidth;
          const dt = (e.timeStamp - d.lastT) / 1000;
          if (dt > 0) d.v = -(e.clientX - d.lastX) / width / dt;
          d.lastX = e.clientX;
          d.lastT = e.timeStamp;
          position.set((d.x - e.clientX) / width);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        {slides.map((slide, i) => (
          <div
            key={i}
            ref={(el) => {
              slideRefs.current[i] = el;
            }}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            aria-hidden={i !== active}
            className="absolute inset-0"
            style={i === 0 ? undefined : { transform: 'translate3d(100%, 0, 0)' }}
          >
            {slide}
          </div>
        ))}
      </div>

      {count > 1 && (
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center rounded-full bg-secondary/80 px-2 text-secondary-foreground backdrop-blur-sm">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === active}
              onClick={() => {
                // take the short way round
                const step = mod(i - target.current + Math.floor(count / 2), count) - Math.floor(count / 2);
                go(target.current + step);
              }}
              className="group flex h-9 items-center px-1.5 focus-visible:outline-none"
            >
              <span
                className={cn(
                  'block h-2 rounded-full bg-current transition-all duration-300 group-focus-visible:ring-2 group-focus-visible:ring-accent',
                  i === active ? 'w-6' : 'w-2 opacity-50 group-hover:opacity-80',
                )}
              />
            </button>
          ))}
          {delay > 0 && (
            <button
              type="button"
              aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
              onClick={() => setPlaying((p) => !p)}
              className="flex h-9 w-8 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
