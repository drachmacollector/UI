import { rng } from '../../shared/util';
import type { Pointer } from '../../shared/util';

const HORIZON = 24;
const N_PATHS = 100;
const N_CANDLES = 72;
export const ROUND_LEN = 9.3;
export const LOOP_LEN = 54; // reference length: 5 scored rounds, then a held 6th forecast with the closing caption
const VERDICTS = [false, true, true, true, true]; // round 1 is a MISS in the reference, later rounds HIT
export const ROUNDS = 5;

// Phase boundaries within a round (seconds) — measured from the reference video (see DESIGN_NOTES)
export const PH = { newCandles: 0, tokens: 1.9, spray: 2.8, median: 3.8, reading: 4.6, real: 6.0, verdict: 7.2, collapse: 8.4 };

export type Candle = { o: number; h: number; l: number; c: number };
export type RoundState = {
  round: number; phase: string; status: string; t: number; local: number;
  median: number; p90: number; p10: number; last: number; hit: boolean | null; spreadProgress: number;
  // geometry snapshot so the DOM overlays line up with the canvas
  nowX: number; fanEnd: number; cy: number; pc: number; k: number; w: number; h: number;
};
/** Price → y for a state snapshot (DOM overlays). */
export const yOf = (s: Pick<RoundState, 'cy' | 'pc' | 'k'>, p: number) => s.cy - (p - s.pc) * s.k;

function smooth(a: number, b: number, x: number) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

export class KronosEngine {
  ctx: CanvasRenderingContext2D;
  w = 1; h = 1; nowX = 0; axisX = 0; fanStep = 20; step = 12;
  pc = 80900; k = 0.154; cy = 500; // price camera: centre price, px per $, centre y
  candles: Candle[] = [];
  paths: number[][] = [];
  real: number[] = [];
  median: number[] = []; p90: number[] = []; p10: number[] = [];
  round = -1; R = rng(9);
  pinned = -1; hoverPath = -1; orbHeat = 0; lastT = -1;

  constructor(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.ctx = ctx;
    this.resize(ctx, w, h);
    let p = 80450;
    for (let i = 0; i < N_CANDLES; i++) {
      const o = p;
      p = p + (80700 - p) * 0.06 + Math.sin(i / 4) * 70 + (this.R() - 0.5) * 210 + (i > N_CANDLES - 6 ? 70 : 0);
      this.candles.push(this.mkCandle(o, p));
    }
    this.pc = this.last();
  }

  resize(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.ctx = ctx; this.w = w; this.h = h;
    this.axisX = w - 92;
    this.nowX = Math.round(w * (w / h < 1 ? 0.42 : 0.5));
    const fanEnd = this.axisX - 70;
    this.fanStep = (fanEnd - this.nowX - 14) / HORIZON;
    this.step = Math.max(7, Math.min(18, (this.nowX - 40) / (N_CANDLES - 4)));
    this.k = h * 0.00027; // taller than the reference so the fan dominates the full-screen hero
    this.cy = h * 0.54;
  }

  y(p: number) { return this.cy - (p - this.pc) * this.k; }
  price(y: number) { return this.pc + (this.cy - y) / this.k; }
  xs(k: number) { return this.nowX + 14 + k * this.fanStep; }

  mkCandle(o: number, c: number): Candle {
    return { o, c, h: Math.max(o, c) + this.R() * 60, l: Math.min(o, c) - this.R() * 60 };
  }
  last() { return this.candles[this.candles.length - 1].c; }

  /** New round: sample 100 futures and the (mock) real outcome. */
  startRound(r: number) {
    this.round = r; this.pinned = -1;
    const R = this.R;
    const start = this.last();
    const drift = (R() - 0.45) * 40 + (80900 - start) * 0.015; // mean-revert so the chart stays framed
    this.real = [start];
    for (let k = 1; k <= HORIZON; k++) this.real.push(this.real[k - 1] + drift + (R() - 0.5) * 140);
    this.paths = [];
    for (let i = 0; i < N_PATHS; i++) {
      const path = [start];
      const d = drift * 0.6 + (R() - 0.5) * 50;
      const vol = 95 + R() * 150;
      for (let k = 1; k <= HORIZON; k++) path.push(path[k - 1] + d + (R() - 0.5) * 2 * vol);
      this.paths.push(path);
    }
    this.median = []; this.p90 = []; this.p10 = [];
    for (let k = 0; k <= HORIZON; k++) {
      const col = this.paths.map((p) => p[k]).sort((a, b) => a - b);
      this.median.push(col[50]); this.p90.push(col[89]); this.p10.push(col[10]);
    }
    // steer the mock "real" candles so the verdict sequence matches the reference
    const want = VERDICTS[r % VERDICTS.length];
    const target = want ? this.median[6] + (this.p90[6] - this.median[6]) * (R() - 0.5) * 0.8 : this.p90[6] + 120 + R() * 120;
    const delta = target - this.real[6];
    for (let k = 1; k <= HORIZON; k++) this.real[k] += delta * Math.min(1, k / 6);
  }
  /** At round end the real candles become history. */
  commitReal() {
    for (let k = 1; k <= 6; k++) this.candles.push(this.mkCandle(this.real[k - 1], this.real[k]));
    while (this.candles.length > N_CANDLES) this.candles.shift();
  }

  state(tAbs: number): RoundState {
    const t = tAbs % LOOP_LEN;
    let r = Math.floor(t / ROUND_LEN);
    let local = t - r * ROUND_LEN;
    if (r >= ROUNDS) { r = ROUNDS; local = Math.min(local, PH.reading + 0.8); } // final forecast holds
    if (r !== this.round) {
      if (this.round >= 0) this.commitReal();
      this.startRound(r);
    }
    let phase = 'new candles in';
    if (local >= PH.collapse) phase = 'next round';
    else if (local >= PH.verdict) phase = 'verdict';
    else if (local >= PH.real) phase = 'real candle lands';
    else if (local >= PH.reading) phase = 'reading the spread';
    else if (local >= PH.spray) phase = 'next 24 · 100 futures';
    else if (local >= PH.tokens) phase = 'candles → tokens';
    const endReal = this.real[6];
    const hit = local >= PH.verdict ? endReal <= this.p90[6] && endReal >= this.p10[6] : null;
    const status = phase === 'verdict' ? (hit ? 'HIT · inside p10-p90' : 'MISS · outside p10-p90') : phase;
    const grow = smooth(PH.median, PH.reading, local);
    // price camera eases toward the action so the chart never drifts out of frame
    const dt = this.lastT < 0 ? 1 : Math.min(0.1, Math.max(0, tAbs - this.lastT)); this.lastT = tAbs;
    const target = this.last() * 0.65 + this.median[HORIZON] * 0.35;
    this.pc += (target - this.pc) * (1 - Math.exp(-dt * 0.8));
    return {
      round: Math.min(r + 1, ROUNDS), phase, status, t, local,
      median: local >= PH.median ? this.median[0] + (this.median[HORIZON] - this.median[0]) * grow : this.last(),
      p90: this.p90[HORIZON], p10: this.p10[HORIZON], last: this.last(), hit,
      spreadProgress: grow,
      nowX: this.nowX, fanEnd: this.xs(HORIZON), cy: this.cy, pc: this.pc, k: this.k, w: this.w, h: this.h,
    };
  }

  draw(t: number, s: RoundState, ptr: Pointer | null) {
    const c = this.ctx;
    const L = s.local;
    const { w, h, nowX } = this;
    c.clearRect(0, 0, w, h);
    c.save();

    // ---------- price grid + axis (canvas-drawn so it scrolls with the price camera) ----------
    const lo = this.price(h), hi = this.price(0);
    c.font = '500 10.5px "JetBrains Mono", monospace';
    c.textBaseline = 'middle';
    for (let p = Math.ceil(lo / 500) * 500; p <= hi; p += 500) {
      const y = this.y(p), major = p % 1000 === 0;
      c.strokeStyle = major ? 'rgba(60,140,150,0.075)' : 'rgba(60,140,150,0.04)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, y); c.lineTo(this.axisX - 8, y); c.stroke();
      c.strokeStyle = major ? '#5f8f90' : '#2a5254';
      c.beginPath(); c.moveTo(this.axisX, y); c.lineTo(this.axisX + (major ? 12 : 8), y); c.stroke();
      c.fillStyle = major ? '#8fb3b3' : '#3e6062';
      c.fillText(fmt(p), this.axisX + 18, y);
    }

    // ---------- candles ----------
    const n = this.candles.length, S = this.step, bw = Math.max(3, S * 0.56);
    const pull = L >= PH.tokens && L < PH.spray ? smooth(PH.tokens, PH.spray, L) : 0;
    let hovCandle = -1;
    if (ptr && ptr.hover > 0.5 && ptr.x < nowX - 6) {
      const i = Math.round(n - 1 - (nowX - 18 - ptr.x) / S);
      if (i >= 0 && i < n) hovCandle = i;
    }
    for (let i = 0; i < n; i++) {
      const k = this.candles[i];
      const x = nowX - 18 - (n - 1 - i) * S;
      if (x < -10) continue;
      const fresh = i >= n - 6 ? smooth(0.1 + (i - (n - 6)) * 0.18, 0.4 + (i - (n - 6)) * 0.18, L) : 1;
      const up = k.c >= k.o;
      const col = up ? '42,214,154' : '255,64,100';
      const dim = hovCandle >= 0 && i !== hovCandle ? 0.55 : 1;
      const a = 0.95 * fresh * (1 - pull * 0.25 * (i > n - 8 ? 1 : 0)) * dim;
      const top = this.y(Math.max(k.o, k.c)), bot = this.y(Math.min(k.o, k.c));
      // cheap glow: a faint wider body under the candle (shadowBlur is too slow full-screen)
      c.fillStyle = `rgba(${col},${a * 0.16})`;
      c.fillRect(x - bw / 2 - 2, top - 2, bw + 4, Math.max(2, bot - top) + 4);
      c.strokeStyle = `rgba(${col},${a})`; c.fillStyle = `rgba(${col},${a})`; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(x, this.y(k.h)); c.lineTo(x, this.y(k.l)); c.stroke();
      c.fillRect(x - bw / 2, top, bw, Math.max(2, bot - top));
      if (i === hovCandle) {
        c.strokeStyle = 'rgba(220,255,255,0.9)'; c.lineWidth = 1;
        c.strokeRect(x - bw / 2 - 3.5, this.y(k.h) - 4, bw + 7, this.y(k.l) - this.y(k.h) + 8);
      }
    }

    const oy = this.y(this.last());
    // ---------- token stream into orb ----------
    if (L >= PH.tokens - 0.2 && L < PH.spray + 0.3) {
      const k = smooth(PH.tokens - 0.2, PH.spray, L);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 70; i++) {
        const f = ((i / 70 + L * 0.9) % 1);
        const sx = nowX - 220 + f * 220, sy = oy + Math.sin(i * 7.1) * 55 * (1 - f) * (1 - f);
        c.fillStyle = `rgba(120,255,240,${0.7 * k * f})`;
        c.fillRect(sx, sy, 3, 3);
      }
      c.globalCompositeOperation = 'source-over';
    }

    // ---------- forecast fan ----------
    const sprayP = smooth(PH.spray, PH.median + 0.2, L);
    const fade = 1 - smooth(PH.verdict + 0.4, PH.collapse + 0.8, L);
    const fanOn = L >= PH.spray && fade > 0;
    let hovStep = -1;
    this.hoverPath = -1;
    if (fanOn && ptr && ptr.hover > 0.5 && ptr.x > this.xs(0) && ptr.x < this.xs(HORIZON) + 10) {
      hovStep = Math.max(1, Math.min(HORIZON, Math.round((ptr.x - this.xs(0)) / this.fanStep)));
      // nearest future to the cursor at that step
      let bd = 40;
      this.paths.forEach((p, i) => { const d = Math.abs(this.y(p[hovStep]) - ptr.y); if (d < bd) { bd = d; this.hoverPath = i; } });
    }
    if (ptr) while (ptr.clicks.length) { ptr.clicks.shift(); this.pinned = this.hoverPath; }
    const focusPath = this.hoverPath >= 0 ? this.hoverPath : this.pinned;

    if (fanOn) {
      c.globalCompositeOperation = 'lighter';
      const settle = smooth(PH.median, PH.reading + 0.6, L); // wild spray → calmer fan
      const xs = (k: number) => this.xs(k);
      const dimOthers = focusPath >= 0 ? 0.55 : 1;
      for (let i = 0; i < this.paths.length; i++) {
        const p = this.paths[i];
        const end = p[HORIZON];
        const med = this.median[HORIZON];
        const up = end >= med + 260, down = end <= med - 260;
        const base = up ? '50,225,175' : down ? '255,60,95' : '40,205,212';
        const reach = Math.min(HORIZON, sprayP * HORIZON * (0.7 + 0.3 * ((i * 37) % 10) / 10));
        const a = (0.42 - settle * 0.12) * fade * dimOthers;
        c.lineWidth = 1.25;
        c.strokeStyle = `rgba(${base},${a * 0.75})`;
        c.beginPath();
        for (let k = 0; k <= Math.ceil(reach); k++) {
          const kk = Math.min(k, reach);
          const i0 = Math.floor(kk), i1 = Math.min(HORIZON, i0 + 1), f = kk - i0;
          const v = p[i0] + (p[i1] - p[i0]) * f;
          const jitter = (1 - settle) * Math.sin(i * 3 + k * 1.7 + L * 9) * 6;
          k === 0 ? c.moveTo(xs(0), this.y(v)) : c.lineTo(xs(kk), this.y(v) + jitter);
        }
        c.stroke();
        if (i % 3 === 0) { c.lineWidth = 5; c.strokeStyle = `rgba(${base},${a * 0.12})`; c.stroke(); }
        if (sprayP < 1 && i % 2 === 0) {
          const i0 = Math.floor(reach); const v = p[i0];
          c.fillStyle = `rgba(${base},${0.8 * fade})`; c.fillRect(xs(reach) - 1.5, this.y(v) - 1.5, 3, 3);
        }
      }
      // p10/p90 bands (bright cyan envelope)
      const bandA = smooth(PH.median, PH.reading, L) * fade;
      if (bandA > 0) {
        for (const arr of [this.p90, this.p10]) {
          c.strokeStyle = `rgba(90,240,235,${0.75 * bandA})`; c.lineWidth = 2.2; c.shadowColor = 'rgba(90,240,235,0.9)'; c.shadowBlur = 10;
          c.beginPath(); arr.forEach((v, k) => (k ? c.lineTo(xs(k), this.y(v)) : c.moveTo(xs(k), this.y(v)))); c.stroke();
        }
        const g = c.createLinearGradient(nowX, 0, xs(HORIZON), 0);
        g.addColorStop(0, `rgba(40,200,210,${0.16 * bandA})`); g.addColorStop(1, `rgba(40,200,210,${0.05 * bandA})`);
        c.fillStyle = g; c.shadowBlur = 0;
        c.beginPath(); this.p90.forEach((v, k) => (k ? c.lineTo(xs(k), this.y(v)) : c.moveTo(xs(k), this.y(v))));
        for (let k = HORIZON; k >= 0; k--) c.lineTo(xs(k), this.y(this.p10[k]));
        c.closePath(); c.fill();
      }
      // median (gold, grows left → right)
      const mg = smooth(PH.median, PH.reading, L);
      if (mg > 0) {
        const reach = mg * HORIZON;
        for (const [lw, col, blur] of [[7, 'rgba(255,170,60,0.35)', 18], [3, 'rgba(255,205,110,0.95)', 10], [1.2, 'rgba(255,250,225,1)', 0]] as const) {
          c.strokeStyle = col; c.lineWidth = lw; c.shadowColor = 'rgba(255,190,80,0.9)'; c.shadowBlur = blur;
          c.globalAlpha = fade;
          c.beginPath();
          for (let k = 0; k <= Math.ceil(reach); k++) {
            const kk = Math.min(k, reach); const i0 = Math.floor(kk), i1 = Math.min(HORIZON, i0 + 1), f = kk - i0;
            const v = this.median[i0] + (this.median[i1] - this.median[i0]) * f;
            const wob = Math.sin(k * 2.1 + L * 3) * 2.5;
            k === 0 ? c.moveTo(xs(0), this.y(v)) : c.lineTo(xs(kk), this.y(v) + wob);
          }
          c.stroke();
        }
        c.globalAlpha = 1; c.shadowBlur = 0;
      }
      // focused future (hovered or pinned): bright white-teal trace
      if (focusPath >= 0 && sprayP > 0.9) {
        const p = this.paths[focusPath];
        for (const [lw, col, blur] of [[6, 'rgba(120,255,245,0.25)', 14], [1.8, 'rgba(235,255,255,0.95)', 6]] as const) {
          c.strokeStyle = col; c.lineWidth = lw; c.shadowColor = 'rgba(120,255,245,0.9)'; c.shadowBlur = blur; c.globalAlpha = fade;
          c.beginPath(); p.forEach((v, k) => (k ? c.lineTo(xs(k), this.y(v)) : c.moveTo(xs(k), this.y(v)))); c.stroke();
        }
        c.globalAlpha = 1; c.shadowBlur = 0;
        const ey = this.y(p[HORIZON]);
        c.fillStyle = 'rgba(235,255,255,0.95)'; c.beginPath(); c.arc(xs(HORIZON), ey, 3.2, 0, Math.PI * 2); c.fill();
      }
      c.globalCompositeOperation = 'source-over';
      // real outcome candles landing right of NOW
      if (L >= PH.real) {
        const land = smooth(PH.real, PH.verdict, L) * 6;
        for (let k = 1; k <= Math.floor(land + 0.001) && k <= 6; k++) {
          const o = this.real[k - 1], cl = this.real[k];
          const x = xs(k) - 6;
          const up = cl >= o; const col = up ? '42,214,154' : '255,64,100';
          c.fillStyle = `rgba(${col},${fade})`; c.strokeStyle = `rgba(${col},${fade})`;
          c.shadowColor = `rgba(${col},.8)`; c.shadowBlur = 8;
          c.fillRect(x - 3.6, this.y(Math.max(o, cl)), 7.2, Math.max(2, Math.abs(this.y(o) - this.y(cl))));
          c.beginPath(); c.moveTo(x, this.y(Math.max(o, cl)) - 10); c.lineTo(x, this.y(Math.min(o, cl)) + 10); c.stroke();
        }
        c.shadowBlur = 0;
      }
    }

    // ---------- orb ----------
    const dtOrb = this.lastDraw < 0 ? 0.016 : Math.min(0.1, t - this.lastDraw); this.lastDraw = t;
    const near = ptr && ptr.hover > 0.3 ? Math.max(0, 1 - Math.hypot(ptr.x - nowX, ptr.y - oy) / 220) : 0;
    this.orbHeat += (near - this.orbHeat) * (1 - Math.exp(-dtOrb * 5));
    this.drawOrb(t, s, oy);

    // ---------- pointer layer ----------
    if (ptr && ptr.hover > 0.05) this.drawPointer(ptr, hovCandle, hovStep, focusPath, fade);
    c.restore();
  }
  lastDraw = -1;

  drawPointer(ptr: Pointer, hovCandle: number, hovStep: number, focusPath: number, fade: number) {
    const c = this.ctx, a = ptr.hover;
    const x = hovStep >= 0 ? this.xs(hovStep) : hovCandle >= 0 ? this.nowX - 18 - (this.candles.length - 1 - hovCandle) * this.step : ptr.x;
    // crosshair
    c.save();
    c.setLineDash([3, 5]); c.lineWidth = 1;
    c.strokeStyle = `rgba(120,230,225,${0.35 * a})`;
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x, this.h); c.stroke();
    c.beginPath(); c.moveTo(0, ptr.y); c.lineTo(this.axisX, ptr.y); c.stroke();
    c.setLineDash([]);
    // axis price readout
    c.font = '600 10.5px "JetBrains Mono", monospace'; c.textBaseline = 'middle';
    c.fillStyle = `rgba(6,40,44,${0.95 * a})`; c.fillRect(this.axisX + 2, ptr.y - 10, 82, 20);
    c.strokeStyle = `rgba(80,220,215,${a})`; c.strokeRect(this.axisX + 2.5, ptr.y - 9.5, 81, 19);
    c.fillStyle = `rgba(200,255,250,${a})`; c.fillText(fmt(this.price(ptr.y)), this.axisX + 12, ptr.y + 0.5);
    // time readout at the bottom
    const tl = hovStep >= 0 ? `NOW +${hovStep}` : hovCandle >= 0 ? `NOW −${this.candles.length - hovCandle}` : ptr.x > this.nowX ? 'FORECAST' : 'HISTORY';
    const tw = c.measureText(tl).width + 16;
    c.fillStyle = `rgba(6,40,44,${0.95 * a})`; c.fillRect(x - tw / 2, this.h - 26, tw, 20);
    c.fillStyle = `rgba(200,255,250,${a})`; c.fillText(tl, x - tw / 2 + 8, this.h - 15.5);

    const card = (bx: number, by: number, rows: [string, string, string][], title: string, accent: string) => {
      const W = 176, H = 22 + rows.length * 17;
      if (bx + W > this.xs(HORIZON) - 120) bx = bx - W - 2 * (bx - x); // flip to the cursor's left near the fan end / axis tags
      bx = Math.min(this.axisX - W - 6, Math.max(6, bx)); by = Math.min(this.h - H - 34, Math.max(6, by));
      c.fillStyle = `rgba(2,16,19,${0.9 * a})`; c.fillRect(bx, by, W, H);
      c.fillStyle = accent; c.fillRect(bx, by, 2, H);
      c.font = '600 10.5px "JetBrains Mono", monospace'; c.fillStyle = `rgba(230,250,250,${a})`; c.fillText(title, bx + 10, by + 12);
      c.font = '500 10.5px "JetBrains Mono", monospace';
      rows.forEach(([k, v, col], i) => {
        c.fillStyle = `rgba(95,132,134,${a})`; c.fillText(k, bx + 10, by + 30 + i * 17);
        c.fillStyle = col; const vw = c.measureText(v).width; c.fillText(v, bx + W - 10 - vw, by + 30 + i * 17);
      });
    };

    if (hovCandle >= 0) {
      const k = this.candles[hovCandle];
      const up = k.c >= k.o;
      card(x + 16, this.y(k.h) - 30, [
        ['open', fmt(k.o), '#d8e8e8'], ['high', fmt(k.h), '#5cf0e8'], ['low', fmt(k.l), '#ff7d93'], ['close', fmt(k.c), up ? '#46e8a8' : '#ff5c7c'],
      ], `CANDLE  −${this.candles.length - hovCandle}`, up ? '#2ad69a' : '#ff4064');
    }
    if (hovStep >= 0 && fade > 0.3) {
      // distribution "violin" of the 100 futures at this step
      const vals = this.paths.map((p) => p[hovStep]).sort((p, q) => p - q);
      const bins = 28, lo = vals[0], hi = vals[vals.length - 1], bh = (hi - lo) / bins || 1;
      const hist = new Array(bins).fill(0);
      vals.forEach((v) => hist[Math.min(bins - 1, Math.floor((v - lo) / bh))]++);
      const mx = Math.max(...hist);
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(80,235,230,${0.22 * a * fade})`;
      c.strokeStyle = `rgba(120,255,245,${0.75 * a * fade})`; c.lineWidth = 1.2;
      c.beginPath();
      for (let b = 0; b < bins; b++) { const yy = this.y(lo + (b + 0.5) * bh); const ww = (hist[b] / mx) * 46; b ? c.lineTo(x + ww, yy) : c.moveTo(x + ww, yy); }
      for (let b = bins - 1; b >= 0; b--) { const yy = this.y(lo + (b + 0.5) * bh); const ww = (hist[b] / mx) * 46; c.lineTo(x - ww, yy); }
      c.closePath(); c.fill(); c.stroke();
      c.globalCompositeOperation = 'source-over';
      // quantile ticks on the slice
      for (const [v, col] of [[this.p90[hovStep], '#7ff2ee'], [this.median[hovStep], '#ffc45e'], [this.p10[hovStep], '#ff7d93']] as const) {
        c.fillStyle = col; c.fillRect(x - 9, this.y(v) - 1, 18, 2);
      }
      const rows: [string, string, string][] = [
        ['p90', fmt(this.p90[hovStep]), '#7ff2ee'], ['median', fmt(this.median[hovStep]), '#ffc45e'], ['p10', fmt(this.p10[hovStep]), '#ff7d93'],
        ['spread', '$' + fmt(this.p90[hovStep] - this.p10[hovStep]), '#d8e8e8'],
      ];
      if (focusPath >= 0) rows.push([focusPath === this.pinned ? 'pinned' : 'this future', fmt(this.paths[focusPath][hovStep]), '#ffffff']);
      card(x + 56, ptr.y - 70, rows, `STEP +${hovStep} · 100 FUTURES`, '#2fe3e0');
    }
    c.restore();
  }

  drawOrb(t: number, s: RoundState, oy: number) {
    const c = this.ctx, L = s.local;
    const x = this.nowX;
    const charge0 = L >= PH.tokens && L < PH.spray ? smooth(PH.tokens, PH.spray, L) : L >= PH.spray && L < PH.median ? 1 - smooth(PH.spray, PH.median, L) * 0.6 : 0.3;
    const charge = Math.min(1.2, charge0 + this.orbHeat * 0.6);
    const r = 26 + charge * 22;
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(x, oy, 0, x, oy, r * 3.2);
    g.addColorStop(0, 'rgba(220,255,255,0.95)'); g.addColorStop(0.12, 'rgba(120,255,250,0.8)'); g.addColorStop(0.35, 'rgba(40,210,220,0.35)'); g.addColorStop(1, 'rgba(20,160,170,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, oy, r * 3.2, 0, Math.PI * 2); c.fill();
    // spinning rings (ellipses seen in perspective); a third ring appears when the cursor is near
    const spin = t * (1.4 + charge * 5);
    c.lineWidth = 1.6;
    const rings = this.orbHeat > 0.15 ? 3 : 2;
    for (let i = 0; i < rings; i++) {
      c.strokeStyle = `rgba(150,255,250,${(0.55 + charge * 0.3) * (i === 2 ? this.orbHeat : 1)})`;
      c.beginPath(); c.ellipse(x, oy, r * (1.05 + i * 0.25), r * (0.45 + 0.2 * Math.sin(spin + i)), spin * 0.6 + i * 1.2, 0, Math.PI * 2); c.stroke();
    }
    // verdict ring
    if (L >= PH.verdict && L < PH.collapse + 0.6) {
      const k = smooth(PH.verdict, PH.verdict + 0.5, L), out = 1 - smooth(PH.collapse, PH.collapse + 0.6, L);
      const col = s.hit ? '60,230,150' : '255,160,50';
      c.strokeStyle = `rgba(${col},${0.95 * out})`; c.lineWidth = 4; c.shadowColor = `rgba(${col},1)`; c.shadowBlur = 20;
      c.beginPath(); c.arc(x, oy, 40 + k * 26, 0, Math.PI * 2); c.stroke();
      const rg = c.createRadialGradient(x, oy, 0, x, oy, 120);
      rg.addColorStop(0, `rgba(${col},${0.35 * out})`); rg.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = rg; c.beginPath(); c.arc(x, oy, 120, 0, Math.PI * 2); c.fill();
      c.shadowBlur = 0;
    }
    c.globalCompositeOperation = 'source-over';
  }
}
