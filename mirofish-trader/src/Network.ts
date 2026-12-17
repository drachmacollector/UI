import { rng } from '../../shared/util';
import type { Pointer } from '../../shared/util';

/**
 * "Mirofish" swarm graph: agent nodes floating in a shallow 3D volume.
 * Depth drives size, alpha, bokeh blur and parallax; faint magenta edges link neighbours;
 * nodes flare when they "vote" and signal pulses run along edges.
 * Interactive: pointer parallax, nodes part around the cursor, hover a node for its readout
 * (its links light up), click to fire a vote shockwave.
 */
type Kind = 'bear' | 'bull' | 'median' | 'catalyst' | 'cluster';
const COLORS: Record<Kind, [number, number, number]> = {
  bear: [255, 46, 92], bull: [46, 230, 160], median: [150, 140, 150], catalyst: [226, 176, 112], cluster: [235, 225, 232],
};
const TAGS = ['RESIST', 'SUPPORT', 'LONG', 'SHORT', 'CROSS', 'FLIP', 'BUY', 'SELL', 'MACRO', 'PUMP', 'DUMP', 'VOL', 'FUND', 'ETF', 'CPI', 'OI', 'BASIS', 'WHALE', 'HEDGE', 'BREAK'];

type Node = {
  id: number; u: number; v: number; // home position, 0..1 of the panel
  ox: number; oy: number; // displacement from cursor / shockwaves (spring back)
  vx: number; vy: number; z: number; kind: Kind; tag: string | null; flare: number; ph: number; conf: number;
  sx: number; sy: number; r: number; // last drawn screen position / radius
};
type Pulse = { a: number; b: number; t: number; kind: Kind };
type Wave = { x: number; y: number; t: number };

/** Pre-rendered glow + core sprite per kind (drawImage is far cheaper than per-node gradients). */
function makeSprite([r, g, b]: [number, number, number], blur: boolean) {
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  const glow = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  glow.addColorStop(0, `rgba(${r},${g},${b},0.42)`);
  glow.addColorStop(0.35, `rgba(${r},${g},${b},0.12)`);
  glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = glow; x.fillRect(0, 0, S, S);
  const cr = S * 0.135;
  const core = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, cr);
  core.addColorStop(0, `rgba(${Math.min(255, r + 70)},${Math.min(255, g + 70)},${Math.min(255, b + 70)},1)`);
  core.addColorStop(blur ? 0.15 : 0.7, `rgba(${r},${g},${b},${blur ? 0.7 : 1})`);
  core.addColorStop(1, `rgba(${r},${g},${b},${blur ? 0 : 0.35})`);
  x.fillStyle = core; x.beginPath(); x.arc(S / 2, S / 2, cr, 0, Math.PI * 2); x.fill();
  return c;
}

export class SwarmNet {
  ctx: CanvasRenderingContext2D; w: number; h: number; nodes: Node[] = []; last = -1;
  sprites = new Map<string, HTMLCanvasElement>();
  pulses: Pulse[] = []; waves: Wave[] = []; hovered: Node | null = null;
  R = rng(77);

  constructor(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.ctx = ctx; this.w = w; this.h = h;
    for (const k of Object.keys(COLORS) as Kind[]) {
      this.sprites.set(k, makeSprite(COLORS[k], false));
      this.sprites.set(k + ':blur', makeSprite(COLORS[k], true));
    }
    this.populate();
  }

  /** Node count follows panel area so density stays like the reference at any size. */
  populate() {
    const R = this.R;
    const target = Math.round(Math.min(320, Math.max(90, (this.w * this.h) / 3900)));
    const kinds: Kind[] = ['bear', 'bear', 'bear', 'bear', 'bull', 'bull', 'bull', 'median', 'median', 'catalyst', 'cluster'];
    while (this.nodes.length < target) {
      const z = Math.pow(R(), 1.6); // most nodes far away
      this.nodes.push({
        id: this.nodes.length, u: R(), v: R(), ox: 0, oy: 0, z, vx: (R() - 0.5) * 0.006, vy: (R() - 0.5) * 0.004,
        kind: z > 0.8 ? (R() < 0.6 ? 'bear' : 'bull') : kinds[Math.floor(R() * kinds.length)],
        tag: R() < 0.32 ? TAGS[Math.floor(R() * TAGS.length)] : null, flare: 0, ph: R() * 10,
        conf: 50 + R() * 49, sx: 0, sy: 0, r: 0,
      });
    }
    if (this.nodes.length > target) this.nodes.length = target;
  }

  resize(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.ctx = ctx; this.w = w; this.h = h;
    this.populate();
  }

  draw(t: number, ptr: Pointer | null) {
    const { ctx, w, h } = this;
    const dt = this.last < 0 ? 0.016 : Math.min(0.05, Math.max(0, t - this.last)); this.last = t;
    ctx.clearRect(0, 0, w, h);
    const hov = ptr ? ptr.hover : 0;
    const px = ptr ? ptr.x : -9999, py = ptr ? ptr.y : -9999;
    // parallax: the whole volume leans away from the cursor, near nodes more
    const parX = ptr ? -ptr.sx * hov * 36 : 0, parY = ptr ? ptr.sy * hov * 22 : 0;

    // clicks → vote shockwaves
    if (ptr) while (ptr.clicks.length) { const c = ptr.clicks.shift()!; this.waves.push({ x: c.x, y: c.y, t }); }
    this.waves = this.waves.filter((wv) => t - wv.t < 2.4);

    // ---- simulate
    const spring = 1 - Math.exp(-dt * 2.2);
    for (const n of this.nodes) {
      const sp = 0.4 + n.z * 1.6;
      n.u += (n.vx * sp + Math.sin(t * 0.3 + n.ph) * 0.0015) * dt;
      n.v += (n.vy * sp + Math.cos(t * 0.25 + n.ph) * 0.0012) * dt;
      if (n.u < -0.04) n.u += 1.08; if (n.u > 1.04) n.u -= 1.08;
      if (n.v < -0.06) n.v += 1.12; if (n.v > 1.06) n.v -= 1.12;
      const bx = n.u * w + parX * n.z, by = n.v * h + parY * n.z;
      // cursor parts the swarm (strongest on mid/near nodes)
      let fx = 0, fy = 0;
      if (hov > 0.01) {
        const dx = bx + n.ox - px, dy = by + n.oy - py, d2 = dx * dx + dy * dy, R0 = 150;
        if (d2 < R0 * R0 && d2 > 1) {
          const d = Math.sqrt(d2), f = (1 - d / R0) ** 2 * 70 * hov * (0.35 + n.z);
          fx += (dx / d) * f; fy += (dy / d) * f;
        }
      }
      // shockwave rings push nodes outward and make them flare as the front passes
      for (const wv of this.waves) {
        const age = t - wv.t, front = age * 420;
        const dx = bx - wv.x, dy = by - wv.y, d = Math.hypot(dx, dy) || 1;
        const band = Math.max(0, 1 - Math.abs(d - front) / 60) * (1 - age / 2.4);
        if (band > 0) { fx += (dx / d) * band * 60; fy += (dy / d) * band * 60; n.flare = Math.max(n.flare, band); }
      }
      n.ox += (fx - n.ox) * spring; n.oy += (fy - n.oy) * spring;
      n.sx = bx + n.ox; n.sy = by + n.oy;
      n.flare = Math.max(0, n.flare - dt * 0.9);
      if (Math.random() < dt * 0.05) n.flare = 1;
    }

    // hover: nearest node within its radius + slack
    this.hovered = null;
    if (hov > 0.5) {
      let bd = 26 * 26;
      for (const n of this.nodes) {
        if (n.z > 0.86) continue; // out-of-focus foreground discs are not pickable
        const d2 = (n.sx - px) ** 2 + (n.sy - py) ** 2;
        if (d2 < Math.max(bd, 0)) { bd = d2; this.hovered = n; }
      }
    }
    const H = this.hovered;

    // ---- edges
    const linkR = Math.min(220, Math.max(150, w * 0.13));
    const neighbours: Node[] = [];
    ctx.lineWidth = 1;
    for (let i = 0; i < this.nodes.length; i++) {
      const a = this.nodes[i];
      for (let j = i + 1; j < this.nodes.length; j++) {
        const b = this.nodes[j];
        const dx = a.sx - b.sx, dy = a.sy - b.sy, d2 = dx * dx + dy * dy;
        if (d2 < linkR * linkR && Math.abs(a.z - b.z) < 0.4) {
          const lit = H && (a === H || b === H);
          if (lit) neighbours.push(a === H ? b : a);
          const al = (1 - Math.sqrt(d2) / linkR) * (lit ? 0.7 : 0.1 * (0.5 + (a.z + b.z) * 0.5));
          ctx.strokeStyle = lit ? `rgba(255,90,170,${al})` : `rgba(200,60,130,${al})`;
          ctx.lineWidth = lit ? 1.4 : 1;
          ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
          // occasionally a vote signal travels along an edge
          if (!lit && Math.random() < dt * 0.012 && this.pulses.length < 40) this.pulses.push({ a: i, b: j, t, kind: a.kind });
        }
      }
    }
    // signal pulses
    ctx.globalCompositeOperation = 'lighter';
    this.pulses = this.pulses.filter((p) => t - p.t < 1.1);
    for (const p of this.pulses) {
      const a = this.nodes[p.a], b = this.nodes[p.b];
      if (!a || !b) continue;
      const k = (t - p.t) / 1.1, x = a.sx + (b.sx - a.sx) * k, y = a.sy + (b.sy - a.sy) * k;
      const [r, g, bb] = COLORS[p.kind];
      ctx.fillStyle = `rgba(${r},${g},${bb},${0.9 * Math.sin(Math.PI * k)})`;
      ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    // shockwave rings
    for (const wv of this.waves) {
      const age = t - wv.t;
      ctx.strokeStyle = `rgba(255,60,150,${0.5 * (1 - age / 2.4)})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(wv.x, wv.y, age * 420, 0, Math.PI * 2); ctx.stroke();
    }

    // ---- nodes, far → near
    const sorted = [...this.nodes].sort((a, b) => a.z - b.z);
    ctx.font = '500 10px "JetBrains Mono", monospace';
    for (const n of sorted) {
      const blur = n.z > 0.82 ? (n.z - 0.82) * 5 : 0; // near nodes are out of focus
      const boost = n === H ? 1.6 : neighbours.includes(n) ? 1.25 : 1;
      const base = 1.4 + n.z * 6;
      const rad = base * (1 + blur * 0.9) * (1 + n.flare * 0.6) * boost;
      const alpha = Math.min(1, (0.3 + n.z * 0.6) * (blur ? 0.5 : 1) * (n.kind === 'cluster' || n.kind === 'median' ? 0.6 : 1) * (H ? (boost > 1 ? 1.4 : 0.7) : 1));
      const S = rad / 0.135; // sprite core radius is 13.5 % of the sprite
      const spr = this.sprites.get(blur ? n.kind + ':blur' : n.kind)!;
      const g = S * (1 + n.flare * 0.8);
      ctx.globalAlpha = alpha;
      ctx.drawImage(spr, n.sx - g / 2, n.sy - g / 2, g, g);
      n.r = rad;
      if (n.tag && n.z > 0.15 && n.z < 0.85) {
        const [r, gg, b] = COLORS[n.kind];
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `rgba(${r},${gg},${b},${(0.35 + n.z * 0.45) * (H && boost === 1 ? 0.5 : 1)})`;
        ctx.fillRect(n.sx + rad + 4, n.sy - 2, 4, 4);
        ctx.fillStyle = `rgba(230,210,222,${(0.3 + n.z * 0.5) * (H && boost === 1 ? 0.5 : 1)})`;
        ctx.fillText(n.tag, n.sx + rad + 11, n.sy + 3.5);
        ctx.globalCompositeOperation = 'lighter';
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // ---- hover readout
    if (H) {
      const [r, g, b] = COLORS[H.kind];
      const ring = H.r + 7 + Math.sin(t * 6) * 1.5;
      ctx.strokeStyle = `rgba(${r},${g},${b},0.95)`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(H.sx, H.sy, ring, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(H.sx + ring * 0.7, H.sy - ring * 0.7); ctx.lineTo(H.sx + 34, H.sy - 34); ctx.lineTo(H.sx + 46, H.sy - 34); ctx.stroke();
      const lines = [
        `AGENT #${String(H.id + 1000).padStart(4, '0')} · ${H.kind.toUpperCase()}`,
        `${H.tag ?? 'HOLD'} · conf ${H.conf.toFixed(1)}%`,
        `links ${neighbours.length} · depth ${(H.z * 100).toFixed(0)}`,
      ];
      const bx = Math.min(w - 200, H.sx + 50), by = Math.max(4, H.sy - 50);
      ctx.fillStyle = 'rgba(12,3,8,0.88)'; ctx.fillRect(bx, by, 188, 52);
      ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(bx, by, 2, 52);
      ctx.font = '600 10.5px "JetBrains Mono", monospace'; ctx.fillStyle = '#f3e4ec'; ctx.fillText(lines[0], bx + 10, by + 15);
      ctx.font = '500 10px "JetBrains Mono", monospace'; ctx.fillStyle = `rgba(${r},${g},${b},1)`; ctx.fillText(lines[1], bx + 10, by + 31);
      ctx.fillStyle = '#9a7a8b'; ctx.fillText(lines[2], bx + 10, by + 45);
    }
  }
}
