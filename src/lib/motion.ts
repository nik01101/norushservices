/**
 * motion.ts — TypeScript port of the tuls.dev motion runtime.
 *
 * A component here is a small state machine: its state changes only through named
 * actions, and every action is stamped with the time it happened. What you see is then a
 * pure function of (props, state, t), so motion is computed, not left to timers.
 *
 * - Springs are closed-form (`spring`, `retarget`, `sample`), so a value can be read
 *   at any moment and a moving spring can be retargeted without losing its velocity;
 * - Transient states derive from time ("copied" is simply `t - copiedAt < 1.8`), so a
 *   component never needs setTimeout to put itself back.
 *
 * Used on its own, a component runs on the real clock. The library can also *drive* it:
 * pass `drive={{ s, t }}` and it shows exactly that state at exactly that time. That is
 * how every demo in the library is a timeline you can scrub, step and link to.
 */

import { useCallback, useReducer, useRef, useEffect } from 'react';

/** Seconds, from a monotonic clock. */
export const now = () => performance.now() / 1000;

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Round for style output: a spring a hair from rest must render exactly like rest (no -0.00px, no 0.9999996 opacity). */
export const round = (x: number, n = 3) => +x.toFixed(n);
/** Progress 0..1 of something that started `age` seconds ago and lasts `dur`. */
export const prog = (age: number, dur: number) => clamp(age / dur);

export const ease = {
  out: (x: number) => 1 - (1 - x) ** 3,
  in: (x: number) => x * x * x,
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2),
  expo: (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x)), // the house curve, cubic-bezier(0.16, 1, 0.3, 1)
  sine: (x: number) => 0.5 - Math.cos(Math.PI * x) / 2,
};

/*
 * Springs, described the way designers tune them: `response` is roughly the time to
 * reach the target (seconds), `damping` the fraction of critical damping (1 = no
 * overshoot, below 1 = a little bounce). These four are the whole system's vocabulary.
 */
export interface SpringConfig {
  response?: number;
  damping?: number;
}

export const SPRINGS: Record<string, SpringConfig> = {
  snappy: { response: 0.3, damping: 0.86 }, // controls: switches, thumbs, toggles
  smooth: { response: 0.44, damping: 1 }, // layout: panels, rows, sheets
  bouncy: { response: 0.5, damping: 0.6 }, // the one playful moment in a component
  gentle: { response: 0.7, damping: 1 }, // large surfaces and slow settles
};

export interface SpringState {
  x0: number;
  v0: number;
  to: number;
  T: number;
}

export interface SampledSpring {
  x: number;
  v: number;
}

/**
 * Displacement and velocity of a damped spring released at d0 (distance from rest) with
 * velocity v0, after `t` seconds. Exact for the under-, critically and over-damped cases.
 */
function solve(
  t: number,
  d0: number,
  v0: number,
  { response = 0.44, damping = 1 }: SpringConfig = {},
): [number, number] {
  if (t <= 0) return [d0, v0];
  const w0 = (2 * Math.PI) / response;
  const z = damping;
  if (z < 0.999) {
    const wd = w0 * Math.sqrt(1 - z * z);
    const A = d0;
    const B = (v0 + z * w0 * d0) / wd;
    const e = Math.exp(-z * w0 * t);
    const c = Math.cos(wd * t);
    const s = Math.sin(wd * t);
    return [e * (A * c + B * s), e * ((B * wd - z * w0 * A) * c - (A * wd + z * w0 * B) * s)];
  }
  if (z <= 1.001) {
    const A = d0;
    const B = v0 + w0 * d0;
    const e = Math.exp(-w0 * t);
    return [(A + B * t) * e, (B - w0 * (A + B * t)) * e];
  }
  const q = Math.sqrt(z * z - 1);
  const r1 = -w0 * (z - q);
  const r2 = -w0 * (z + q);
  const C2 = (v0 - r1 * d0) / (r2 - r1);
  const C1 = d0 - C2;
  const e1 = Math.exp(r1 * t);
  const e2 = Math.exp(r2 * t);
  return [C1 * e1 + C2 * e2, r1 * C1 * e1 + r2 * C2 * e2];
}

/** A spring at rest at `x`. Store these in state; read them with `sample`. */
export const rest = (x: number): SpringState => ({ x0: x, v0: 0, to: x, T: -1e9 });

/** The spring's value and velocity at time t. */
export function sample(sp: SpringState, t: number, cfg: SpringConfig = SPRINGS.smooth): SampledSpring {
  const [d, v] = solve(t - sp.T, sp.x0 - sp.to, sp.v0, cfg);
  return { x: sp.to + d, v };
}

/** Send a spring to a new target at time T, starting from wherever it is, at its current speed. */
export function retarget(
  sp: SpringState,
  to: number,
  T: number,
  cfg: SpringConfig = SPRINGS.smooth,
  v?: number,
): SpringState {
  const s = sample(sp, T, cfg);
  return { x0: s.x, v0: v ?? s.v, to, T };
}

/** Pin a spring to a value at time T (a finger is holding it); `v` carries a measured velocity. */
export const hold = (x: number, T: number, v = 0): SpringState => ({ x0: x, v0: v, to: x, T });

/** Shorthand for a spring's position. */
export const at = (sp: SpringState, t: number, cfg?: SpringConfig) => sample(sp, t, cfg).x;

/** A small seeded random stream (mulberry32), for content that should be the same every time. */
export function rng(seed = 1) {
  let a = seed >>> 0 || 1;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (n: number) => Math.floor(r() * n);
  r.pick = (list: unknown[]) => list[Math.floor(r() * list.length)];
  return r;
}

/* ── one animation-frame loop for every awake component ─────────────── */
const awake = new Set<() => void>();
let raf = 0;
function loop() {
  raf = 0;
  for (const f of [...awake]) f();
  if (awake.size) raf = requestAnimationFrame(loop);
}
function wake(f: () => void) {
  awake.add(f);
  if (!raf && typeof requestAnimationFrame !== 'undefined') raf = requestAnimationFrame(loop);
}

const settleOf = (m: any, s: any) =>
  typeof m.settle === 'function' ? m.settle(s) : m.settle ?? 1;

/* Optional feedback hook: the library plugs its synthesised UI sounds in here. */
let cueFn: ((name: string, opts?: any) => void) | null = null;
export const setCue = (f: (name: string, opts?: any) => void) => {
  cueFn = f;
};

/* Optional recorder: every live action, with its time, can be written down and replayed as a demo. */
let recorder: ((name: string, payload: any, T: number) => void) | null = null;
export const setRecorder = (f: (name: string, payload: any, T: number) => void) => {
  recorder = f;
};

export interface MachineActions {
  [name: string]: (s: any, payload: any, T: number, props: any) => any;
}

export interface Machine<P = any, S = any> {
  init(props: P & UseMachineProps<P>): S;
  actions: MachineActions;
  settle?: ((s: S) => number) | number;
}

export interface UseMachineProps<P = any> {
  drive?: { s: any; t: number };
  [key: string]: any;
}

export interface UseMachineReturn<S = any> {
  s: S;
  t: number;
  act: (name: string, payload?: any) => void;
  cue: (name: string, opts?: any) => void;
  driven: boolean;
}

/**
 * useMachine(machine, props) → { s, t, act, cue, driven }
 *
 *   machine = {
 *     init(props)               → the resting state
 *     actions: { name(s, payload, T, props) → next state }   // pure; T is the action's time
 *     settle                    → seconds to keep animating after the last action
 *   }
 *
 * `s` is the state, `t` the current time in seconds. Call `act(name, payload)` from event
 * handlers. While anything may still be moving (less than `settle` seconds since the last
 * action) the component re-renders every frame; otherwise it costs nothing.
 *
 * When `props.drive` is given ({ s, t }), the component shows that state at that time and
 * ignores its own. When the drive is removed, it carries on live from the last driven
 * state and time, so handing a demo over to a person never jumps.
 */
export function useMachine<P = any, S = any>(
  machine: Machine<P, S>,
  props: UseMachineProps<P> = {},
): UseMachineReturn<S> {
  const [, force] = useReducer((n) => n + 1, 0);
  const box = useRef<{ s: S; t0: number; w0: number; until: number; props: any; driven: boolean } | null>(
    null,
  );
  if (!box.current) {
    const s0 = machine.init(props as P & UseMachineProps<P>);
    // something that moves at rest (a loader) draws from the first frame, before any action
    box.current = {
      s: s0,
      t0: 0,
      w0: now(),
      until: settleOf(machine, s0),
      props,
      driven: false,
    };
  }
  const b = box.current!;
  b.props = props;
  const drive = props.drive;
  if (drive) {
    // remember where the demo is, so a hand-over continues from here
    b.s = drive.s;
    b.t0 = drive.t;
    b.until = drive.t + settleOf(machine, b.s);
    b.driven = true;
  } else if (b.driven) {
    // handed over: live time starts now, from the demo's last moment
    b.driven = false;
    b.w0 = now();
  }
  const t = drive ? drive.t : b.t0 + (now() - b.w0);

  // keep rendering while something may still be moving
  useEffect(() => {
    if (drive || t > b.until) return;
    const f = () => {
      awake.delete(f);
      force();
    };
    wake(f);
    return () => {
      awake.delete(f);
    };
  });

  const act = useCallback((name: string, payload?: any) => {
    const bb = box.current!;
    if (bb.props.drive) return;
    const fn = machine.actions[name];
    if (!fn) return;
    const T = bb.t0 + (now() - bb.w0);
    bb.s = fn(bb.s, payload, T, bb.props);
    bb.until = T + settleOf(machine, bb.s);
    recorder?.(name, payload, T);
    force();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cue = useCallback((name: string, opts?: any) => {
    if (!box.current!.props.drive) cueFn?.(name, opts);
  }, []);

  return { s: b.s, t, act, cue, driven: !!drive };
}

/**
 * Pointer helper: where an event is inside an element, as fractions (x, y in 0..1) and as
 * layout pixels (px, py; already divided by any CSS scale on the way, so drags stay 1:1).
 */
export function local(e: PointerEvent | MouseEvent, el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const k = el.offsetWidth ? r.width / el.offsetWidth : 1;
  return {
    x: (e.clientX - r.left) / r.width,
    y: (e.clientY - r.top) / r.height,
    px: (e.clientX - r.left) / k,
    py: (e.clientY - r.top) / k,
    w: r.width / k,
    h: r.height / k,
    k,
  };
}
