import { useEffect, useRef, useState } from 'react';

/** Deterministic PRNG (mulberry32) so mock data is stable between reloads. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const randInt = (a: number, b: number) => Math.floor(rand(a, b + 1));
export const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = {
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outExpo: (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};
export const fmt = (n: number, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

/** Re-render every `ms` milliseconds; returns tick count. */
export function useTick(ms: number) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
  return t;
}

/** Seconds since mount, updated every animation frame (throttled by `fps`). */
export function useClock(fps = 30) {
  const [t, setT] = useState(0);
  const start = useRef(performance.now());
  useEffect(() => {
    let raf = 0, last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / fps) return;
      last = now;
      setT((now - start.current) / 1000);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [fps]);
  return t;
}

/** Number that eases toward a target (used for ticking counters). */
export function useTween(target: number, ms = 600) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      const val = a + (target - a) * ease.outCubic(k);
      from.current = val;
      setV(val);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/** Hi-DPI canvas helper: sizes backing store and returns 2d ctx scaled to CSS px. */
export function setupCanvas(c: HTMLCanvasElement, w: number, h: number, dpr = Math.min(2, window.devicePixelRatio || 1)) {
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  c.style.width = w + 'px';
  c.style.height = h + 'px';
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/** Global app clock in seconds. `?t=12.5` in the URL starts the timeline at 12.5 s (used for screenshot tests). */
const T_OFFSET = typeof location !== 'undefined' ? parseFloat(new URLSearchParams(location.search).get('t') || '0') || 0 : 0;
const T_START = typeof performance !== 'undefined' ? performance.now() : 0;
export const appTime = () => (performance.now() - T_START) / 1000 + T_OFFSET;

/** Observe an element's CSS size (integer px). */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width), h = Math.round(e.contentRect.height);
      setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * Mutable pointer state for a hero element (no re-renders).
 * x/y: element-local px · nx/ny: -1..1 (y up) · inside · down · sx/sy: smoothed nx/ny · hover: 0..1 eased presence.
 */
export type Pointer = { x: number; y: number; nx: number; ny: number; sx: number; sy: number; inside: boolean; down: boolean; hover: number; dx: number; dy: number; wheel: number; clicks: { x: number; y: number; t: number }[] };
export function createPointer(el: HTMLElement): { p: Pointer; update: (dt: number) => void; dispose: () => void } {
  const p: Pointer = { x: 0, y: 0, nx: 0, ny: 0, sx: 0, sy: 0, inside: false, down: false, hover: 0, dx: 0, dy: 0, wheel: 0, clicks: [] };
  let lx = 0, ly = 0, moved = 0;
  const set = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    p.x = e.clientX - r.left; p.y = e.clientY - r.top;
    p.nx = (p.x / r.width) * 2 - 1; p.ny = -((p.y / r.height) * 2 - 1);
  };
  const onMove = (e: PointerEvent) => {
    set(e); p.inside = true;
    if (p.down) { p.dx += e.clientX - lx; p.dy += e.clientY - ly; moved += Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly); }
    lx = e.clientX; ly = e.clientY;
  };
  const onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-ui]')) return; // overlays handle their own clicks
    set(e); p.down = true; lx = e.clientX; ly = e.clientY; moved = 0;
    el.setPointerCapture(e.pointerId);
  };
  const onUp = (e: PointerEvent) => {
    if (p.down && moved < 5) p.clicks.push({ x: p.x, y: p.y, t: performance.now() });
    p.down = false;
    try { el.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
  };
  const onLeave = () => { if (!p.down) p.inside = false; };
  const onWheel = (e: WheelEvent) => { e.preventDefault(); p.wheel += e.deltaY; };
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('pointerleave', onLeave);
  el.addEventListener('wheel', onWheel, { passive: false });
  return {
    p,
    update(dt: number) {
      const k = 1 - Math.exp(-dt * 6);
      p.sx += (p.nx - p.sx) * k; p.sy += (p.ny - p.sy) * k;
      p.hover += ((p.inside ? 1 : 0) - p.hover) * (1 - Math.exp(-dt * 4));
    },
    dispose() {
      el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('pointerleave', onLeave); el.removeEventListener('wheel', onWheel);
    },
  };
}
