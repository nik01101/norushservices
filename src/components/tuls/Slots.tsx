'use client';

import * as React from 'react';
import { SPRINGS } from '@/lib/motion';
import { useSpring } from '@/lib/use-spring';
import type { TimeSlot } from '@/lib/types';
import { cn } from '@/lib/utils';

interface SlotsProps {
  slots: TimeSlot[];
  value?: string;
  onChange: (time: string) => void;
}

const hourOf = (time: string) => {
  const [clock, period = ''] = time.trim().split(' ');
  const hour = Number(clock.split(':')[0]) % 12;
  return period.toUpperCase() === 'PM' ? hour + 12 : hour;
};

/** "09:00 PM" and "9:00 PM" are the same time; show them the same way. */
export const displayTime = (time: string) => time.trim().replace(/^0/, '');

const PARTS = [
  { name: 'Morning', test: (h: number) => h < 12 },
  { name: 'Afternoon', test: (h: number) => h >= 12 && h < 17 },
  { name: 'Evening', test: (h: number) => h >= 17 },
];

/** Appointment times as one radio group. A single pill travels between the times you pick. */
export function Slots({ slots, value, onChange }: SlotsProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const pillRef = React.useRef<HTMLSpanElement>(null);
  const placed = React.useRef(false);

  const draw = () => {
    if (pillRef.current) pillRef.current.style.transform = `translate(${x.get()}px, ${y.get()}px)`;
  };
  const x = useSpring(0, draw, SPRINGS.snappy);
  const y = useSpring(0, draw, SPRINGS.snappy);

  const place = React.useCallback(
    (animate: boolean) => {
      const pill = pillRef.current;
      const cell = rootRef.current?.querySelector<HTMLElement>('[aria-checked="true"]');
      if (!pill) return;
      pill.style.opacity = cell ? '1' : '0';
      if (cell) {
        pill.style.width = `${cell.offsetWidth}px`;
        pill.style.height = `${cell.offsetHeight}px`;
        if (animate && placed.current) {
          x.to(cell.offsetLeft);
          y.to(cell.offsetTop);
        } else {
          x.set(cell.offsetLeft);
          y.set(cell.offsetTop);
        }
      }
      placed.current = !!cell;
    },
    [x, y],
  );
  React.useLayoutEffect(() => place(true), [value, slots, place]);
  React.useEffect(() => {
    const observer = new ResizeObserver(() => place(false));
    if (rootRef.current) observer.observe(rootRef.current);
    return () => observer.disconnect();
  }, [place]);

  const free = slots.filter((s) => s.available).map((s) => s.time);
  const tabStop = value && free.includes(value) ? value : free[0];

  const onKeyDown = (e: React.KeyboardEvent) => {
    const index = free.indexOf((e.target as HTMLElement).dataset.time ?? '');
    if (index < 0) return;
    const next =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (index + 1) % free.length
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (index - 1 + free.length) % free.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? free.length - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(free[next]);
    rootRef.current?.querySelector<HTMLElement>(`[data-time="${free[next]}"]`)?.focus();
  };

  if (free.length === 0) {
    return <p className="py-6 text-center text-sm">No times are open on this day. Please pick another date.</p>;
  }

  let order = 0;
  return (
    <div ref={rootRef} role="radiogroup" aria-label="Time" className="relative space-y-4" onKeyDown={onKeyDown}>
      <span
        ref={pillRef}
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 !mt-0 rounded-lg bg-primary opacity-0 shadow"
      />
      {PARTS.map((part) => {
        const group = slots.filter((s) => part.test(hourOf(s.time)));
        if (group.length === 0) return null;
        return (
          <div key={part.name}>
            <span className="mb-2 block text-xs font-medium text-muted-foreground">{part.name}</span>
            <div className="grid grid-cols-3 gap-2">
              {group.map((slot) => {
                const selected = slot.time === value;
                return (
                  <button
                    key={slot.time}
                    type="button"
                    role="radio"
                    data-time={slot.time}
                    aria-checked={selected}
                    aria-label={slot.available ? displayTime(slot.time) : `${displayTime(slot.time)}, unavailable`}
                    disabled={!slot.available}
                    tabIndex={slot.time === tabStop ? 0 : -1}
                    onClick={() => onChange(slot.time)}
                    style={{ animationDelay: `${order++ * 28}ms` }}
                    className={cn(
                      'slot-pop relative h-11 rounded-lg border text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                      selected ? 'border-transparent text-white' : 'hover:border-primary hover:bg-primary/5',
                      !slot.available && 'cursor-not-allowed border-dashed text-muted-foreground line-through opacity-60',
                    )}
                  >
                    {displayTime(slot.time)}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
