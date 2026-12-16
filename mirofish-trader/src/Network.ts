import { rng } from '../../shared/util';

/**
 * "Mirofish" swarm graph: ~140 agent nodes floating in a shallow 3D volume.
 * Depth drives size, blur (bokeh) and parallax; faint magenta edges link neighbours;
 * nodes flare when they "vote". Pure Canvas 2D.
 */
type Kind = 'bear' | 'bull' | 'median' | 'catalyst' | 'cluster';
const COLORS: Record<Kind, [number, number, number]> = {
  bear: [255, 46, 92], bull: [46, 230, 160], median: [150, 140, 150], catalyst: [226, 176, 112], cluster: [235, 225, 232],
};
const TAGS = ['RESIST', 'SUPPORT', 'LONG', 'SHORT', 'CROSS', 'FLIP', 'BUY', 'SELL', 'MACRO', 'PUMP', 'DUMP', 'VOL', 'FUND', 'ETF', 'CPI', 'OI', 'BASIS', 'WHALE', 'HEDGE', 'BREAK'];

type Node = { x: number; y: number; z: number; vx: number; vy: number; kind: Kind; tag: string | null; flare: number; ph: number };

export class SwarmNet {
  ctx: CanvasRenderingContext2D; w: number; h: number; nodes: Node[] = []; last = 0;
  constructor(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.ctx = ctx; this.w = w; this.h = h;
    const R = rng(77);
    const kinds: Kind[] = ['bear', 'bear', 'bear', 'bear', 'bull', 'bull', 'bull', 'median', 'median', 'catalyst', 'cluster'];
    for (let i = 0; i < 150; i++) {
      const z = Math.pow(R(), 1.6); // most nodes far away
      this.nodes.push({
        x: R() * w, y: R() * h, z, vx: (R() - 0.5) * 6, vy: (R() - 0.5) * 3,
        kind: z > 0.8 ? (R() < 0.6 ? 'bear' : 'bull') : kinds[Math.floor(R() * kinds.length)], tag: R() < 0.32 ? TAGS[Math.floor(R() * TAGS.length)] : null,
        flare: 0, ph: R() * 10,
      });
    }
  }
  draw(t: number) {
    const { ctx, w, h } = this;
    const dt = Math.min(0.1, t - this.last || 0.016); this.last = t;
    ctx.clearRect(0, 0, w, h);
    // drift + wrap; parallax: nearer nodes move faster
    for (const n of this.nodes) {
      const sp = 0.4 + n.z * 1.6;
      n.x += (n.vx * sp + Math.sin(t * 0.3 + n.ph) * 2) * dt;
      n.y += (n.vy * sp + Math.cos(t * 0.25 + n.ph) * 1.5) * dt;
      if (n.x < -40) n.x = w + 40; if (n.x > w + 40) n.x = -40;
      if (n.y < -30) n.y = h + 30; if (n.y > h + 30) n.y = -30;
      n.flare = Math.max(0, n.flare - dt * 0.9);
      if (Math.random() < dt * 0.05) n.flare = 1;
    }
    // edges
    ctx.lineWidth = 1;
    for (let i = 0; i < this.nodes.length; i++) {
      const a = this.nodes[i];
      for (let j = i + 1; j < this.nodes.length; j++) {
        const b = this.nodes[j];
        const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 < 190 * 190 && Math.abs(a.z - b.z) < 0.4) {
          const al = (1 - Math.sqrt(d2) / 190) * 0.1 * (0.5 + (a.z + b.z) * 0.5);
          ctx.strokeStyle = `rgba(200,60,130,${al})`;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
    // nodes, far → near
    const sorted = [...this.nodes].sort((a, b) => a.z - b.z);
    ctx.font = '500 10px "JetBrains Mono", monospace';
    for (const n of sorted) {
      const [r, g, b] = COLORS[n.kind];
      const base = 1.4 + n.z * 6;
      const blur = n.z > 0.82 ? (n.z - 0.82) * 5 : 0; // near nodes are out of focus
      const rad = base * (1 + blur * 0.9) * (1 + n.flare * 0.6);
      const alpha = (0.3 + n.z * 0.6) * (blur ? 0.5 : 1) * (n.kind === 'cluster' || n.kind === 'median' ? 0.6 : 1);
      // glow
      const glow = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, rad * (2.6 + n.flare * 2));
      glow.addColorStop(0, `rgba(${r},${g},${b},${alpha * 0.4})`);
      glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(n.x, n.y, rad * (2.6 + n.flare * 2), 0, Math.PI * 2); ctx.fill();
      // core
      const core = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, rad);
      core.addColorStop(0, `rgba(${Math.min(255, r + 60)},${Math.min(255, g + 60)},${Math.min(255, b + 60)},${alpha})`);
      core.addColorStop(blur ? 0.2 : 0.7, `rgba(${r},${g},${b},${alpha})`);
      core.addColorStop(1, `rgba(${r},${g},${b},${blur ? 0 : alpha * 0.4})`);
      ctx.fillStyle = core;
      ctx.beginPath(); ctx.arc(n.x, n.y, rad, 0, Math.PI * 2); ctx.fill();
      if (n.tag && n.z > 0.15 && n.z < 0.85) {
        ctx.fillStyle = `rgba(${r},${g},${b},${0.35 + n.z * 0.45})`;
        ctx.fillRect(n.x + rad + 4, n.y - 2, 4, 4);
        ctx.fillStyle = `rgba(230,210,222,${0.3 + n.z * 0.5})`;
        ctx.fillText(n.tag, n.x + rad + 11, n.y + 3.5);
      }
    }
  }
}
