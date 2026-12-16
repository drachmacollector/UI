import { rng } from '../../shared/util';

export const CW = 1340, CH = 960; // chart canvas (design px)
export const NOW_X = 684; // x of the NOW slab
const STEP = 12.8; // candle spacing
export const FAN_STEP = 20.3; // forecast step spacing (fan ends ≈100 px before the price axis)
const HORIZON = 24;
const N_PATHS = 100;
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
};

const priceToY = (p: number) => 542 - (p - 81000) * 0.154; // 154 px per 1000 USD (axis measured: 84,000 @ y80, 79,000 @ y850)
export const yToPrice = (y: number) => 81000 + (542 - y) / 0.154;
export { priceToY };

function smooth(a: number, b: number, x: number) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

export class KronosEngine {
  ctx: CanvasRenderingContext2D;
  candles: Candle[] = [];
  paths: number[][] = [];
  real: number[] = [];
  median: number[] = []; p90: number[] = []; p10: number[] = [];
  round = -1; R = rng(9);
  sparks: { x: number; y: number; vx: number; vy: number; life: number; up: boolean }[] = [];

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
    let p = 80450;
    for (let i = 0; i < 52; i++) {
      const o = p;
      p = p + (80700 - p) * 0.06 + Math.sin(i / 4) * 70 + (this.R() - 0.5) * 210 + (i > 46 ? 70 : 0);
      this.candles.push(this.mkCandle(o, p));
    }
  }
  mkCandle(o: number, c: number): Candle {
    return { o, c, h: Math.max(o, c) + this.R() * 60, l: Math.min(o, c) - this.R() * 60 };
  }
  last() { return this.candles[this.candles.length - 1].c; }

  /** New round: advance real candles, sample 100 futures. */
  startRound(r: number) {
    this.round = r;
    // the "real" outcome for this round, then forecast paths around it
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
    while (this.candles.length > 52) this.candles.shift();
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
    return {
      round: Math.min(r + 1, ROUNDS), phase, status, t, local,
      median: local >= PH.median ? this.median[0] + (this.median[HORIZON] - this.median[0]) * grow : this.last(),
      p90: this.p90[HORIZON], p10: this.p10[HORIZON], last: this.last(), hit,
      spreadProgress: grow,
    };
  }

  draw(t: number, s: RoundState) {
    const c = this.ctx;
    const L = s.local;
    c.clearRect(0, 0, CW, CH);
    c.save();
    // ---------- price grid (faint) ----------
    c.strokeStyle = 'rgba(60,140,150,0.06)'; c.lineWidth = 1;
    for (let p = 79000; p <= 84000; p += 500) { const y = priceToY(p); c.beginPath(); c.moveTo(0, y); c.lineTo(CW - 90, y); c.stroke(); }

    // ---------- candles (slide in during "new candles in") ----------
    const slide = (1 - smooth(0, 1.2, L)) * STEP * 0; // history is committed at round start; fade the newest in
    const n = this.candles.length;
    for (let i = 0; i < n; i++) {
      const k = this.candles[i];
      const x = NOW_X - 18 - (n - 1 - i) * STEP + slide;
      if (x < -10) continue;
      const fresh = i >= n - 6 ? smooth(0.1 + (i - (n - 6)) * 0.18, 0.4 + (i - (n - 6)) * 0.18, L) : 1;
      // during the tokens phase the last candles get pulled into the orb
      const pull = L >= PH.tokens && L < PH.spray ? smooth(PH.tokens, PH.spray, L) : 0;
      const up = k.c >= k.o;
      const col = up ? [42, 214, 154] : [255, 64, 100];
      const a = (0.95 * fresh) * (1 - pull * 0.25 * (i > n - 8 ? 1 : 0));
      c.strokeStyle = `rgba(${col},${a})`; c.fillStyle = `rgba(${col},${a})`;
      c.shadowColor = `rgba(${col},0.6)`; c.shadowBlur = 6;
      c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(x, priceToY(k.h)); c.lineTo(x, priceToY(k.l)); c.stroke();
      const top = priceToY(Math.max(k.o, k.c)), bot = priceToY(Math.min(k.o, k.c));
      c.fillRect(x - 3.6, top, 7.2, Math.max(2, bot - top));
    }
    c.shadowBlur = 0;

    const oy = priceToY(this.last());
    // ---------- token stream into orb ----------
    if (L >= PH.tokens - 0.2 && L < PH.spray + 0.3) {
      const k = smooth(PH.tokens - 0.2, PH.spray, L);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 40; i++) {
        const f = ((i / 40 + L * 0.9) % 1);
        const sx = NOW_X - 160 + f * 160, sy = oy + Math.sin(i * 7.1) * 40 * (1 - f);
        c.fillStyle = `rgba(120,255,240,${0.6 * k * f})`;
        c.fillRect(sx, sy, 3, 3);
      }
      c.globalCompositeOperation = 'source-over';
    }

    // ---------- forecast fan ----------
    const sprayP = smooth(PH.spray, PH.median + 0.2, L);
    const fade = 1 - smooth(PH.verdict + 0.4, PH.collapse + 0.8, L);
    if (L >= PH.spray && fade > 0) {
      c.globalCompositeOperation = 'lighter';
      const settle = smooth(PH.median, PH.reading + 0.6, L); // wild spray → calmer fan
      const xs = (k: number) => NOW_X + 14 + k * FAN_STEP;
      for (let i = 0; i < this.paths.length; i++) {
        const p = this.paths[i];
        const end = p[HORIZON];
        const med = this.median[HORIZON];
        const up = end >= med + 260, down = end <= med - 260;
        const base = up ? '50,225,175' : down ? '255,60,95' : '40,205,212';
        const reach = Math.min(HORIZON, sprayP * HORIZON * (0.7 + 0.3 * ((i * 37) % 10) / 10));
        const a = (0.42 - settle * 0.12) * fade;
        c.lineWidth = 1.25;
        c.strokeStyle = `rgba(${base},${a * 0.75})`;
        c.beginPath();
        for (let k = 0; k <= Math.ceil(reach); k++) {
          const kk = Math.min(k, reach);
          const i0 = Math.floor(kk), i1 = Math.min(HORIZON, i0 + 1), f = kk - i0;
          const v = p[i0] + (p[i1] - p[i0]) * f;
          const jitter = (1 - settle) * Math.sin(i * 3 + k * 1.7 + L * 9) * 6;
          k === 0 ? c.moveTo(xs(0), priceToY(v)) : c.lineTo(xs(kk), priceToY(v) + jitter);
        }
        c.stroke();
        if (i % 3 === 0) { c.lineWidth = 5; c.strokeStyle = `rgba(${base},${a * 0.12})`; c.stroke(); }
        // spark at the tip while spraying
        if (sprayP < 1 && i % 2 === 0) {
          const i0 = Math.floor(reach); const v = p[i0];
          c.fillStyle = `rgba(${base},${0.8 * fade})`; c.fillRect(xs(reach) - 1.5, priceToY(v) - 1.5, 3, 3);
        }
      }
      // p10/p90 bands (bright cyan envelope)
      const bandA = smooth(PH.median, PH.reading, L) * fade;
      if (bandA > 0) {
        for (const [arr, col] of [[this.p90, '90,240,235'], [this.p10, '90,240,235']] as const) {
          c.strokeStyle = `rgba(${col},${0.75 * bandA})`; c.lineWidth = 2.2; c.shadowColor = `rgba(${col},0.9)`; c.shadowBlur = 10;
          c.beginPath(); arr.forEach((v, k) => (k ? c.lineTo(xs(k), priceToY(v)) : c.moveTo(xs(k), priceToY(v)))); c.stroke();
        }
        // fill between bands
        const g = c.createLinearGradient(NOW_X, 0, NOW_X + 600, 0);
        g.addColorStop(0, `rgba(40,200,210,${0.16 * bandA})`); g.addColorStop(1, `rgba(40,200,210,${0.05 * bandA})`);
        c.fillStyle = g; c.shadowBlur = 0;
        c.beginPath(); this.p90.forEach((v, k) => (k ? c.lineTo(xs(k), priceToY(v)) : c.moveTo(xs(k), priceToY(v))));
        for (let k = HORIZON; k >= 0; k--) c.lineTo(xs(k), priceToY(this.p10[k]));
        c.closePath(); c.fill();
      }
      // median (gold, grows left → right)
      const mg = smooth(PH.median, PH.reading, L);
      if (mg > 0) {
        const reach = mg * HORIZON;
        for (const [w, col, blur] of [[7, 'rgba(255,170,60,0.35)', 18], [3, 'rgba(255,205,110,0.95)', 10], [1.2, 'rgba(255,250,225,1)', 0]] as const) {
          c.strokeStyle = col; c.lineWidth = w; c.shadowColor = 'rgba(255,190,80,0.9)'; c.shadowBlur = blur;
          c.globalAlpha = fade;
          c.beginPath();
          for (let k = 0; k <= Math.ceil(reach); k++) {
            const kk = Math.min(k, reach); const i0 = Math.floor(kk), i1 = Math.min(HORIZON, i0 + 1), f = kk - i0;
            const v = this.median[i0] + (this.median[i1] - this.median[i0]) * f;
            const wob = Math.sin(k * 2.1 + L * 3) * 2.5;
            k === 0 ? c.moveTo(xs(0), priceToY(v)) : c.lineTo(xs(kk), priceToY(v) + wob);
          }
          c.stroke();
        }
        c.globalAlpha = 1; c.shadowBlur = 0;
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
          c.fillRect(x - 3.6, priceToY(Math.max(o, cl)), 7.2, Math.max(2, Math.abs(priceToY(o) - priceToY(cl))));
          c.beginPath(); c.moveTo(x, priceToY(Math.max(o, cl)) - 10); c.lineTo(x, priceToY(Math.min(o, cl)) + 10); c.stroke();
        }
        c.shadowBlur = 0;
      }
    }

    // ---------- NOW slab glow + orb ----------
    this.drawOrb(t, s, oy);
    c.restore();
  }

  drawOrb(t: number, s: RoundState, oy: number) {
    const c = this.ctx, L = s.local;
    const x = NOW_X;
    const charge = L >= PH.tokens && L < PH.spray ? smooth(PH.tokens, PH.spray, L) : L >= PH.spray && L < PH.median ? 1 - smooth(PH.spray, PH.median, L) * 0.6 : 0.3;
    const r = 26 + charge * 22;
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(x, oy, 0, x, oy, r * 3.2);
    g.addColorStop(0, 'rgba(220,255,255,0.95)'); g.addColorStop(0.12, 'rgba(120,255,250,0.8)'); g.addColorStop(0.35, 'rgba(40,210,220,0.35)'); g.addColorStop(1, 'rgba(20,160,170,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, oy, r * 3.2, 0, Math.PI * 2); c.fill();
    // spinning rings (ellipses seen in perspective)
    const spin = t * (1.4 + charge * 5);
    c.lineWidth = 1.6;
    for (let i = 0; i < 2; i++) {
      c.strokeStyle = `rgba(150,255,250,${0.55 + charge * 0.3})`;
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
