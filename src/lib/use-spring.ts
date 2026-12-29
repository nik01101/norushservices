import { useEffect, useMemo, useRef } from 'react';
import { SPRINGS, now, rest, retarget, sample, type SpringConfig } from '@/lib/motion';

export interface SpringHandle {
  /** Current position. */
  get(): number;
  /** Animate to a value, keeping the current speed unless `v` is given. */
  to(target: number, opts?: { v?: number; onRest?: () => void }): void;
  /** Move there immediately (a finger is holding it, or there is nothing to animate from). */
  set(value: number): void;
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * One spring that paints straight to the DOM through `onFrame`, so moving things never
 * re-render React. With reduced motion it jumps to its target instead of travelling.
 */
export function useSpring(
  initial: number,
  onFrame: (x: number) => void,
  config: SpringConfig = SPRINGS.smooth,
): SpringHandle {
  const paint = useRef(onFrame);
  useEffect(() => {
    paint.current = onFrame;
  });

  const { handle, stop } = useMemo(() => {
    let state = rest(initial);
    let raf = 0;
    let onRest: (() => void) | undefined;

    const finish = () => {
      raf = 0;
      state = rest(state.to);
      paint.current(state.to);
      const done = onRest;
      onRest = undefined;
      done?.();
    };
    const tick = () => {
      const { x, v } = sample(state, now(), config);
      if (Math.abs(x - state.to) < 0.001 && Math.abs(v) < 0.01) return finish();
      paint.current(x);
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const handle: SpringHandle = {
      get: () => sample(state, now(), config).x,
      to(target, opts) {
        onRest = opts?.onRest;
        state = retarget(state, target, now(), config, opts?.v);
        if (prefersReducedMotion()) {
          stop();
          finish();
        } else if (!raf) {
          raf = requestAnimationFrame(tick);
        }
      },
      set(value) {
        stop();
        onRest = undefined;
        state = rest(value);
        paint.current(value);
      },
    };
    return { handle, stop };
    // the spring lives as long as the component; its settings are fixed at mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => stop, [stop]);
  return handle;
}
