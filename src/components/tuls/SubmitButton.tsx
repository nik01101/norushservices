'use client';

import * as React from 'react';
import { RotateCcw } from 'lucide-react';
import { SPRINGS } from '@/lib/motion';
import { useSpring } from '@/lib/use-spring';
import { cn } from '@/lib/utils';

export type SubmitStatus = 'idle' | 'busy' | 'done' | 'error';

interface SubmitButtonProps {
  status: SubmitStatus;
  label: string;
  busyLabel?: string;
  doneLabel?: string;
  errorLabel?: string;
  className?: string;
}

/** Submit button that closes into a spinner while it works, then opens into the result. */
export function SubmitButton({
  status,
  label,
  busyLabel = 'Sending…',
  doneLabel = 'Sent',
  errorLabel = 'Try again',
  className,
}: SubmitButtonProps) {
  const ref = React.useRef<HTMLButtonElement>(null);
  // 0 = full width, 1 = circle
  const closed = useSpring(
    0,
    (p) => {
      const el = ref.current;
      if (!el) return;
      el.style.width = `calc(100% - (100% - 3rem) * ${p})`;
      el.style.borderRadius = `${8 + 16 * p}px`;
    },
    SPRINGS.smooth,
  );
  React.useEffect(() => closed.to(status === 'busy' ? 1 : 0), [status, closed]);

  const text = { idle: label, busy: busyLabel, done: doneLabel, error: errorLabel }[status];
  const locked = status === 'busy' || status === 'done';

  return (
    <div className={cn('flex justify-center', className)}>
      <button
        ref={ref}
        type="submit"
        // aria-disabled rather than disabled, so keyboard focus is not lost while it works
        aria-disabled={locked}
        aria-busy={status === 'busy'}
        onClick={(e) => locked && e.preventDefault()}
        className={cn(
          'flex h-12 w-full items-center justify-center overflow-hidden whitespace-nowrap rounded-lg text-base font-semibold text-white shadow transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
          status === 'error' ? 'submit-shake bg-red-700' : status === 'done' ? 'bg-emerald-700' : 'bg-primary',
          !locked && 'hover:brightness-110',
          locked && 'cursor-default',
        )}
      >
        {status === 'busy' ? (
          <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 animate-spin" fill="none" aria-hidden>
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity=".25" />
            <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        ) : (
          <span key={status} className="step-in flex items-center gap-2">
            {status === 'done' && (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
                <path
                  className="check-draw"
                  d="M5 12.5l4.5 4.5L19 7.5"
                  pathLength={1}
                  stroke="currentColor"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            {status === 'error' && <RotateCcw className="h-4 w-4" aria-hidden />}
            {text}
          </span>
        )}
        {status === 'busy' && <span className="sr-only">{busyLabel}</span>}
      </button>
      <span role="status" className="sr-only">
        {status === 'idle' ? '' : text}
      </span>
    </div>
  );
}
