'use client';

import * as React from 'react';
import { SPRINGS, clamp } from '@/lib/motion';
import { useSpring } from '@/lib/use-spring';
import { cn } from '@/lib/utils';

interface StepsProps {
  steps: string[];
  current: number;
  /** Called when a completed step is pressed. */
  onStepClick?: (index: number) => void;
}

/** Stepper: one spring travels to the current step, filling the lines and drawing the checks on its way. */
export function Steps({ steps, current, onStepClick }: StepsProps) {
  const lines = React.useRef<(HTMLSpanElement | null)[]>([]);
  const fills = React.useRef<(HTMLSpanElement | null)[]>([]);
  const checks = React.useRef<(SVGPathElement | null)[]>([]);
  const numbers = React.useRef<(HTMLSpanElement | null)[]>([]);

  const travel = useSpring(
    current,
    (p) => {
      steps.forEach((_, i) => {
        const done = clamp((p - i) / 0.4);
        const line = lines.current[i];
        if (line) line.style.transform = `scaleX(${clamp(p - i)})`;
        const fill = fills.current[i];
        if (fill) fill.style.transform = `scale(${done})`;
        const check = checks.current[i];
        if (check) {
          check.style.strokeDashoffset = `${1 - done}`;
          check.style.opacity = done > 0.02 ? '1' : '0';
        }
        const number = numbers.current[i];
        if (number) number.style.opacity = `${1 - done}`;
      });
    },
    SPRINGS.smooth,
  );
  React.useEffect(() => travel.to(current), [current, travel]);

  return (
    <ol className="flex" aria-label="Booking progress">
      {steps.map((name, i) => {
        const done = i < current;
        const marker = (
          <>
            <span
              className={cn(
                'relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 text-sm font-semibold transition-colors duration-300',
                i <= current ? 'border-primary' : 'border-border',
              )}
            >
              <span
                ref={(el) => {
                  fills.current[i] = el;
                }}
                className="absolute -inset-px scale-0 rounded-full bg-primary"
              />
              <span
                ref={(el) => {
                  numbers.current[i] = el;
                }}
                className={i === current ? 'text-primary' : 'text-muted-foreground'}
              >
                {i + 1}
              </span>
              <svg viewBox="0 0 24 24" className="absolute h-5 w-5 text-white" fill="none" aria-hidden>
                <path
                  ref={(el) => {
                    checks.current[i] = el;
                  }}
                  d="M5 12.5l4.5 4.5L19 7.5"
                  pathLength={1}
                  stroke="currentColor"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={1}
                  strokeDashoffset={1}
                  opacity={0}
                />
              </svg>
            </span>
            <span className={cn('text-xs sm:text-sm', i === current ? 'font-semibold' : 'text-muted-foreground')}>
              {name}
              {done && <span className="sr-only"> (completed, go back)</span>}
            </span>
          </>
        );
        return (
          <li key={name} className="relative flex flex-1 justify-center" aria-current={i === current ? 'step' : undefined}>
            {i < steps.length - 1 && (
              <span aria-hidden className="absolute left-[calc(50%+1.75rem)] right-[calc(-50%+1.75rem)] top-[17px] h-0.5 bg-border">
                <span
                  ref={(el) => {
                    lines.current[i] = el;
                  }}
                  className="absolute inset-0 origin-left scale-x-0 bg-primary"
                />
              </span>
            )}
            <button
              type="button"
              disabled={!done || !onStepClick}
              onClick={() => onStepClick?.(i)}
              className="relative z-10 flex flex-col items-center gap-2 rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {marker}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
