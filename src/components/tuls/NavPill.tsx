'use client';

import * as React from 'react';
import Link from 'next/link';
import { SPRINGS } from '@/lib/motion';
import { useSpring } from '@/lib/use-spring';
import { cn } from '@/lib/utils';

interface NavPillProps {
  items: { name: string; href: string }[];
  activeHref: string;
  className?: string;
}

/** Navigation with one pill that glides to the hovered or focused link and rests on the current page. */
export function NavPill({ items, activeHref, className }: NavPillProps) {
  const navRef = React.useRef<HTMLElement>(null);
  const pillRef = React.useRef<HTMLSpanElement>(null);
  const shown = React.useRef(false);

  const x = useSpring(0, (v) => pillRef.current?.style.setProperty('left', `${v}px`), SPRINGS.snappy);
  const w = useSpring(0, (v) => pillRef.current?.style.setProperty('width', `${v}px`), SPRINGS.snappy);

  const moveTo = React.useCallback(
    (el: HTMLElement | null, animate = true) => {
      const pill = pillRef.current;
      if (!pill) return;
      pill.style.opacity = el ? '1' : '0';
      if (el) {
        const glide = animate && shown.current;
        if (glide) {
          x.to(el.offsetLeft);
          w.to(el.offsetWidth);
        } else {
          x.set(el.offsetLeft);
          w.set(el.offsetWidth);
        }
      }
      shown.current = !!el;
    },
    [x, w],
  );

  const rest = React.useCallback(
    (animate = true) => moveTo(navRef.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? null, animate),
    [moveTo],
  );

  React.useEffect(() => rest(), [activeHref, rest]);
  React.useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    // link widths change when the web font arrives or the layout switches
    const observer = new ResizeObserver(() => rest(false));
    observer.observe(nav);
    return () => observer.disconnect();
  }, [rest]);

  return (
    <nav
      ref={navRef}
      aria-label="Main"
      className={cn('relative items-center', className)}
      onPointerLeave={() => rest()}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && rest()}
    >
      <span
        ref={pillRef}
        aria-hidden
        className="absolute inset-y-0 rounded-full bg-secondary/10 opacity-0 transition-opacity duration-200"
      />
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={activeHref === item.href ? 'page' : undefined}
          onPointerEnter={(e) => moveTo(e.currentTarget)}
          onFocus={(e) => moveTo(e.currentTarget)}
          className="relative rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:text-foreground"
        >
          {item.name}
        </Link>
      ))}
    </nav>
  );
}
