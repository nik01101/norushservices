'use client';

import * as React from 'react';
import { SPRINGS } from '@/lib/motion';
import { useSpring } from '@/lib/use-spring';

/**
 * Cards inside share one soft light that follows the pointer and carries across the gaps.
 * Mark each card with `data-spotlight`; the look lives in styles/interactions.css.
 */
export function Spotlight({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const paint = () => {
    const root = ref.current;
    if (!root) return;
    const box = root.getBoundingClientRect();
    const cards = [...root.querySelectorAll<HTMLElement>('[data-spotlight]')];
    const rects = cards.map((card) => card.getBoundingClientRect());
    cards.forEach((card, i) => {
      card.style.setProperty('--light-x', `${box.left + x.get() - rects[i].left}px`);
      card.style.setProperty('--light-y', `${box.top + y.get() - rects[i].top}px`);
      card.style.setProperty('--light', `${glow.get()}`);
    });
  };
  const x = useSpring(0, paint, SPRINGS.smooth);
  const y = useSpring(0, paint, SPRINGS.smooth);
  const glow = useSpring(0, paint, SPRINGS.gentle);

  const move = (clientX: number, clientY: number) => {
    const box = ref.current!.getBoundingClientRect();
    if (glow.get() < 0.02) {
      // start under the pointer instead of sweeping in from the last place
      x.set(clientX - box.left);
      y.set(clientY - box.top);
    } else {
      x.to(clientX - box.left);
      y.to(clientY - box.top);
    }
  };

  return (
    <div
      ref={ref}
      className={className}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        move(e.clientX, e.clientY);
        glow.to(1);
      }}
      onPointerLeave={() => glow.to(0)}
      onFocus={(e) => {
        const card = (e.target as HTMLElement).closest('[data-spotlight]');
        if (!card || !(e.target as HTMLElement).matches(':focus-visible')) return;
        const r = card.getBoundingClientRect();
        move(r.left + r.width / 2, r.top + r.height / 2);
        glow.to(1);
      }}
      onBlur={() => glow.to(0)}
    >
      {children}
    </div>
  );
}
