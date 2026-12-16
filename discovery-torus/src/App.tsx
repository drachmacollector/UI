import { useEffect, useRef, useState } from 'react';
import { Stage } from '../../shared/Stage';
import { appTime, fmt, rand, setupCanvas, useTick } from '../../shared/util';
import { TorusScene } from './Torus';

export const W = 1214, H = 1498;
const TORUS_W = 880, TORUS_H = 846;

type Tone = 'grey' | 'teal' | 'amber' | 'violet';
// chip grid: [label, tone, column offset in px, row]
const CHIPS: [string, Tone, number, number][] = [
  ['ast.diff', 'grey', 472, 0], ['sandbox.run', 'teal', 582, 0], ['kernel.bench', 'grey', 755, 0], ['assert.shape', 'grey', 969, 0],
  ['cypher.query', 'grey', 132, 1], ['map_elites.hop', 'amber', 262, 1], ['mcts.select', 'amber', 415, 1], ['sol.propose', 'violet', 545, 1],
  ['eval.isolate', 'teal', 688, 1], ['meta.distill', 'amber', 817, 1], ['sota.verify', 'teal', 944, 1],
  ['neo4j.graph_kv', 'grey', 18, 2], ['sol.sample_deck', 'violet', 170, 2], ['opus.search_plan', 'amber', 390, 2],
  ['sandbox.container_barrier', 'teal', 602, 2], ['meta.lesson_extract', 'amber', 823, 2], ['opus.guidance_sync', 'grey', 987, 2],
];
// order in which the "active" highlight travels (observed in the video: row 2 left→right, then row 3, then row 1)
const CHIP_ORDER = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 0, 1, 2, 3];

function TopBars({ t }: { t: number }) {
  const nodes = 14286 + Math.floor(t * 2);
  const iters = 3433 + Math.floor(t * 1.6);
  const wave = 152 + Math.floor(t * 0.9);
  const pct = (64.6 + Math.sin(t * 0.8) * 0.6).toFixed(1);
  const activeChip = CHIP_ORDER[Math.floor(t / 0.52) % CHIP_ORDER.length];
  return (
    <>
      <div className="topbar">
        <span className="tb-title"><i className="tb-bar" />STANFORD AI LAB / DISCOVERY ARCHITECTURE</span>
        <span className="tb-r">GRAPH neo4j | NODES {fmt(nodes).replace(',', ' ')} | EDGES 68 400 | SESSIONS 100</span>
      </div>
      <div className="modelrow">
        <span className="m-opus">CLAUDE OPUS 5.5</span><span className="m-plus">+</span><span className="m-sol">GPT-6.1 SOL</span>
        <span className="m-meta">AGENT COGNITIVE STACK | {fmt(iters).replace(',', ' ')} ITERATIONS</span>
        <span className="m-r">cypher/eval {pct} %</span>
      </div>
      <div className="chips">
        {CHIPS.map(([label, tone, x, row], i) => (
          <span key={label} className={`chip ${tone}${i === activeChip ? ' hot' : ''}`} style={{ left: x, top: 9 + row * 31 }}>{label}</span>
        ))}
      </div>
      <div className="statusrow">
        <span>AGENTDISCOVER | OPUS 5.5 PLANNER + GPT-6.1 SOL PROPOSER | WAVE {wave} DEG | HACKS BLOCKED 425</span>
        <span className="b">CONNECTOME R 120-480 | STRANDS 23 976 | ZERO CONTEXT BLEED</span>
      </div>
    </>
  );
}

function TorusPanel() {
  const ref = useRef<HTMLCanvasElement>(null);
  const spinRef = useRef<HTMLSpanElement>(null);
  const retRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const s = new TorusScene(ref.current!, TORUS_W, TORUS_H);
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const t = appTime();
      const { spin } = s.frame(t);
      if (spinRef.current) spinRef.current.textContent = `SPIN ${spin.toFixed(1)}°`;
      if (retRef.current) {
        // reticle wanders between candidate points inside the hole
        const x = 560 + Math.sin(t * 0.43) * 50 + Math.sin(t * 1.1) * 14;
        const y = 330 + Math.cos(t * 0.31) * 110 + Math.cos(t * 0.9) * 14;
        retRef.current.style.transform = `translate(${x}px, ${y}px)`;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); s.renderer.dispose(); };
  }, []);
  const degs = ['0 DEG', '56 DEG', '140 DEG', '204 DEG', '254 DEG', '330 DEG'];
  const tick = useTick(1500);
  const sota = (0.990 + ((tick * 7) % 9) / 1000).toFixed(3);
  return (
    <div className="torus">
      <canvas ref={ref} />
      <div className="deg-axis">
        {degs.map((d, i) => <span key={d} style={{ top: 50 + i * 146 }}><i />{d}</span>)}
        <b className="caret" style={{ top: 342 }}>▶</b>
      </div>
      <div className="spin"><span ref={spinRef}>SPIN 109.5°</span> · AXIS LOCK</div>
      <div className="reticle" ref={retRef}>
        <svg width="40" height="40" viewBox="-20 -20 40 40"><circle r="9" fill="none" stroke="#e8ecf4" strokeWidth="1.6" /><circle r="3" fill="#e8ecf4" /><path d="M-18 0H-11M11 0H18M0 -18V-11M0 11V18" stroke="#e8ecf4" strokeWidth="1.6" /></svg>
        <div className="ret-line" />
      </div>
      <div className="search-tag"><b>▌</b> [SEARCH-PLAN]<br />OPUS MAP_ELITES HOP (98.1%)</div>
      <div className="candidate">
        <div className="c1">CANDIDATE cand-{(429 + tick).toString().padStart(4, '0')} | SHA-256 0x{(0x8f + tick * 13 % 200).toString(16).toUpperCase()} | SOTA {sota}</div>
        <div className="c2">OPUS PLAN: CYPHER MCTS HOP | GPT-6.1 SOL CODE-GEN</div>
      </div>
    </div>
  );
}

/** Generic RAF-driven canvas. */
function useCanvas(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, t: number) => void, fps = 30) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const ctx = setupCanvas(ref.current!, w, h);
    let raf = 0, last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / fps) return;
      last = now;
      ctx.clearRect(0, 0, w, h);
      drawRef.current(ctx, appTime());
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [w, h, fps]);
  return ref;
}

function DiscoveryLoad() {
  const ref = useCanvas(290, 120, (c, t) => {
    // square-ish wave (discovery load)
    c.lineWidth = 2; c.strokeStyle = '#f0a83a'; c.shadowColor = 'rgba(240,168,58,.6)'; c.shadowBlur = 6; c.beginPath();
    for (let x = 0; x <= 290; x++) {
      const ph = (x + t * 40) / 26;
      const sq = Math.tanh(Math.sin(ph * Math.PI) * 6);
      const y = 16 - sq * 7;
      x ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.stroke();
    c.shadowBlur = 0;
    // cypher queries sine
    c.lineWidth = 1.6; c.strokeStyle = '#8fb0e8'; c.beginPath();
    for (let x = 0; x <= 290; x++) { const y = 47 + Math.sin((x + t * 30) / 30) * 3.5; x ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
    // hacks blocked bumps
    c.strokeStyle = '#ff4d6a'; c.lineWidth = 1.6; c.beginPath();
    for (let x = 0; x <= 290; x++) { const ph = ((x + t * 24) % 72) / 72; const y = 80 - Math.pow(Math.sin(ph * Math.PI), 6) * 8; x ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
  });
  const tick = useTick(700);
  return (
    <div className="rp p-load">
      <div className="rp-h"><span>DISCOVERY LOAD · 90 S</span><b className="amber">{(92 + Math.sin(tick) * 0.9).toFixed(1)}</b></div>
      <div className="rp-h sub" style={{ top: 44 }}><span>CYPHER QUERIES / S</span><b>{286 + (tick % 5)}</b></div>
      <div className="rp-h sub red" style={{ top: 72 }}><span>HACKS BLOCKED / S</span><b>{(4.2 + (tick % 4) * 0.3).toFixed(1)}</b></div>
      <canvas ref={ref} className="load-cv" />
    </div>
  );
}

function IdeaDiversity() {
  const tick = useTick(400);
  const [bars, setBars] = useState(() => Array.from({ length: 16 }, (_, i) => 0.35 + 0.6 * Math.abs(Math.sin(i * 1.7)) * (i < 10 ? 1 : 0.6)));
  useEffect(() => { setBars((b) => b.map((v) => Math.max(0.18, Math.min(1, v + rand(-0.07, 0.07))))); }, [tick]);
  return (
    <div className="rp p-idea">
      <div className="rp-h"><span>IDEA DIVERSITY BY THETA | 48 BINS</span></div>
      <b className="idea-caret">▶</b>
      <div className="idea-bars">
        {bars.map((v, i) => <i key={i} style={{ width: `${v * 100}%`, background: i % 3 === 1 ? '#4a9a98' : i % 5 === 0 ? '#5e86c9' : '#5e8f96' }} />)}
      </div>
    </div>
  );
}

function ComputeSplit() {
  const tick = useTick(500);
  const [bars, setBars] = useState(() => Array.from({ length: 20 }, () => rand(0.35, 1)));
  useEffect(() => { setBars((b) => [...b.slice(1), rand(0.3, 1)]); }, [tick]);
  const opus = 39 + (tick % 3);
  return (
    <div className="rp p-split">
      <div className="rp-h"><span>MODEL COMPUTE SPLIT | 2 HISTOGRAM</span></div>
      <div className="split-l"><span className="amber">OPUS 5.5: {opus}%</span><span className="violet">GPT-6.1 SOL: {100 - opus}%</span></div>
      <div className="split-bars">
        {bars.map((v, i) => <i key={i} style={{ height: `${v * 100}%`, background: i < 8 ? '#f2a73a' : '#a291ff' }} />)}
      </div>
    </div>
  );
}

function CycleState({ t }: { t: number }) {
  const c = (t % 8) / 8; // sweep through 4 stages
  const rows = [
    ['01 SOL PROPOSE', 1, 'DONE'], ['02 OPUS CYPHER', 1, 'DONE'], ['03 ISOLATED EVAL', Math.min(1, 0.4 + c * 0.9), 'SWEEP'], ['04 META DISTILL', 0.05, 'WAIT'],
  ] as const;
  return (
    <div className="rp p-cycle">
      <div className="rp-h"><span>CYCLE STATE | SYNCHRONIZER</span></div>
      {rows.map(([k, v, s], i) => (
        <div className="cy-row" key={k}>
          <span className="cy-k">{k}</span>
          <span className="cy-track"><i style={{ width: `${v * 100}%`, background: i === 2 ? '#f2a73a' : i === 3 ? '#5a6272' : '#d4d8e0' }} /></span>
          <span className={'cy-s' + (i === 2 ? ' amber' : '')}>{s}</span>
        </div>
      ))}
    </div>
  );
}

function Telemetry({ t }: { t: number }) {
  const rows: [string, string, string?][] = [
    ['YAW / PITCH', `${(109.2 + t * 0.4).toFixed(1)} / ${(50.6 + Math.sin(t) * 0.4).toFixed(1)} DEG`],
    ['GRAPH R', '120 - 480'],
    ['IDEA NODES', fmt(14293 + Math.floor(t * 2)).replace(',', ' ')],
    ['CYPHER EDGES', fmt(68449 + Math.floor(t * 3)).replace(',', ' ')],
    ['HACKS BLOCKED', String(425 + Math.floor(t / 9)), 'red'],
    ['SESSIONS', '100'],
    ['SOTA GAIN', `+${(28.5 + Math.sin(t * 0.3) * 0.4).toFixed(1)}%`, 'green'],
    ['CYCLE / FPS', `#${144 + Math.floor(t / 2)} | 60.0`],
  ];
  return (
    <div className="rp p-tele">
      <div className="rp-h"><span>TELEMETRY READOUT</span></div>
      {rows.map(([k, v, c]) => <div className="te-row" key={k}><span>{k}</span><b className={c}>{v}</b></div>)}
    </div>
  );
}

function Pods() {
  const tick = useTick(450);
  const cols = ['#3b4252', '#3b4252', '#4a5160', '#3b4252', '#c8ccd6', '#9d8cff', '#f2a73a', '#3fc6b8', '#ff5a6e'];
  const [cells, setCells] = useState(() => Array.from({ length: 32 }, (_, i) => cols[(i * 5 + (i >> 2)) % cols.length]));
  useEffect(() => { if (tick) setCells((c) => { const n = [...c]; for (let k = 0; k < 3; k++) n[Math.floor(Math.random() * 32)] = cols[Math.floor(Math.random() * (cols.length - 1))]; return n; }); }, [tick]);
  return (
    <div className="rp p-pods">
      <div className="rp-h"><span>ISOLATED SANDBOX PODS | 32 PODS</span></div>
      <div className="pods-sub">ACTIVE: 32/32 | RUN: APPTAINER | LEAK: 0.0%</div>
      <div className="pods">{cells.map((c, i) => <i key={i} style={{ background: c }} />)}</div>
    </div>
  );
}

function Dispatch() {
  const tick = useTick(1600);
  const all = [['opus.plan', 'cypher.hop'], ['sol.sample', 'deck.push'], ['sol.code', 'sandbox.run'], ['eval.isolate', 'sota.verify'], ['meta.distill', 'lesson.store'], ['opus.guide', 'graph.sync']];
  const rows = [0, 1, 2].map((k) => all[(tick + k) % all.length]);
  return (
    <div className="rp p-disp">
      <div className="rp-h"><span>DISPATCH QUEUE | LIVE COMMITS</span></div>
      <div key={tick}>
        {rows.map(([a, b], i) => <div className="dq" key={a}><span>&gt; {a.padEnd(10, ' ')} → {b}</span><b>+0.{7 - i * 0}ms</b></div>)}
      </div>
      <div className="dq-foot"><span>SYSTEM BUFFER</span><span>99.8 % VERIFIED</span></div>
    </div>
  );
}

function TokenFlow() {
  const ref = useCanvas(1180, 50, (c, t) => {
    const lines = [
      ['rgba(220,226,236,0.85)', 1.3, 0, 1], ['rgba(242,167,58,0.8)', 1.1, 1.7, 0.8], ['rgba(63,198,184,0.8)', 1.1, 3.1, 0.7], ['rgba(157,140,255,0.6)', 1, 4.4, 0.6], ['rgba(200,205,215,0.5)', 1, 5.5, 0.9],
    ] as const;
    for (const [col, lw, ph, amp] of lines) {
      c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
      for (let x = 0; x <= 1180; x += 3) {
        const y = 25 + amp * (Math.sin(x / 31 + t * 1.6 + ph) * 2.2 + Math.sin(x / 9 + t * 2.3 + ph * 2) * 1.0 + Math.sin(x / 140 - t * 0.4 + ph) * 2.2);
        x ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    }
  });
  const tick = useTick(900);
  return (
    <div className="tokenflow">
      <div className="tf-h"><span>MODEL TOKEN FLOW &amp; COMPUTE SPEND | 30 MIN | STREAM</span><b>{(3.39 + Math.sin(tick) * 0.03).toFixed(2)} B TOK / MIN</b></div>
      <canvas ref={ref} />
      <div className="tf-legend"><span>sol.code</span><span className="amber">opus.plan</span><span className="teal">eval.isolate</span><span>graph.sync</span></div>
    </div>
  );
}

function Rose() {
  const tick = useTick(1400);
  const base = [0.6, 0.5, 0.42, 0.98, 0.45, 0.72, 0.8, 0.66];
  const colors = ['#3c3f6e', '#2f5d6e', '#2b3f66', '#f2a73a', '#2f4a6a', '#4a4e60', '#545866', '#2c5e66'];
  // the highlighted (amber) domain moves every ≈5.5 s (video: right @3 s, left @8 s, lower-left @14 s, right @22 s)
  const hot = [2, 6, 5, 2, 3][Math.floor((tick * 1.4) / 5.5) % 5];
  const r = (i: number) => 36 + 82 * ((i === hot ? 0.98 : base[i] * 0.85) + 0.07 * Math.sin(tick * 0.9 + i * 2));
  const cx = 178, cy = 190;
  const path = (i: number) => {
    const a0 = (i / 8) * Math.PI * 2 - Math.PI / 2 + 0.03, a1 = ((i + 1) / 8) * Math.PI * 2 - Math.PI / 2 - 0.03;
    const rr = r(i), r0 = 32;
    return `M${cx + Math.cos(a0) * r0} ${cy + Math.sin(a0) * r0} L${cx + Math.cos(a0) * rr} ${cy + Math.sin(a0) * rr} A${rr} ${rr} 0 0 1 ${cx + Math.cos(a1) * rr} ${cy + Math.sin(a1) * rr} L${cx + Math.cos(a1) * r0} ${cy + Math.sin(a1) * r0} A${r0} ${r0} 0 0 0 ${cx + Math.cos(a0) * r0} ${cy + Math.sin(a0) * r0}Z`;
  };
  return (
    <div className="bp p-rose">
      <div className="bp-h">DISCOVERY MERGES BY DOMAIN</div>
      <svg width="360" height="330">
        <circle cx={cx} cy={cy} r="124" fill="none" stroke="#1c2232" strokeWidth="1.2" />
        <circle cx={cx} cy={cy} r="86" fill="none" stroke="#121826" strokeWidth="1" />
        {base.map((_, i) => <path key={i} d={path(i)} fill={i === hot ? '#f2a73a' : colors[i] === '#f2a73a' ? '#3b4a6a' : colors[i]} opacity={i === hot ? 1 : 0.85} style={{ transition: 'd .9s cubic-bezier(.2,.8,.2,1)' }} />)}
        <circle cx={cx} cy={cy} r="27" fill="#07090f" stroke="#f2a73a" strokeWidth="2" />
        <text x={cx} y={cy + 5} textAnchor="middle" fill="#f2a73a" fontSize="14" fontFamily="JetBrains Mono">{14293 + tick}</text>
        <text x={cx} y="56" textAnchor="middle" className="ax">KERNEL</text>
        <text x={cx} y="328" textAnchor="middle" className="ax">MATH</text>
        <text x="4" y={cy + 4} className="ax">SYSTEMS</text>
        <text x="356" y={cy + 4} textAnchor="end" className="ax">BIO</text>
      </svg>
    </div>
  );
}

function Benchmarks() {
  const tick = useTick(1700);
  const rows: [string, number, number, string, string][] = [
    ['ahc-heuristics', 140, 525, '-70.4%', 'amber'], ['kernel-builder', 230, 525, '-59.8%', 'amber'], ['math-extremal', 275, 490, '-45.5%', 'amber'],
    ['reward-leakage', 30, 250, '-93.6%', 'red'], ['model-spend', 200, 540, '-68.9%', 'amber'], ['sota-winrate', 250, 515, '+28.2%', 'green'],
  ];
  const X = (v: number) => 172 + (v / 600) * 190;
  return (
    <div className="bp p-bench">
      <div className="bp-h"><span className="violet">BENCHMARK METRICS | BEFORE → AFTER</span></div>
      <svg width="470" height="330">
        {rows.map(([n, a, b, pct, c], i) => {
          const y = 30 + i * 44;
          const jit = Math.sin(tick + i) * 6;
          const mid = X((a + b) / 2 + jit * 3);
          return (
            <g key={n}>
              <text x="16" y={y + 4} className="bl">{n}</text>
              <line x1={X(a)} x2={X(b)} y1={y} y2={y} stroke="#59606f" strokeWidth="1.5" />
              <circle cx={mid} cy={y} r="2.6" fill="#c9ced8" style={{ transition: 'cx 1s ease' }} />
              {c === 'red' && <circle cx={X(a)} cy={y} r="13" fill="rgba(255,77,106,.28)" />}
              <circle cx={X(a)} cy={y} r="6.5" fill={c === 'red' ? '#ff4d6a' : '#f2f4f8'} />
              <circle cx={X(b)} cy={y} r="6.5" fill={c === 'green' ? '#3fc6a8' : '#07090f'} stroke={c === 'green' ? '#3fc6a8' : '#d4d8e0'} strokeWidth="1.6" />
              <text x="458" y={y + 4} textAnchor="end" className={'bpct ' + c}>{pct}</text>
            </g>
          );
        })}
        <line x1={X(0)} x2={X(600)} y1="282" y2="282" stroke="#3a4150" />
        {[0, 200, 400, 600].map((v) => <text key={v} x={X(v)} y="298" textAnchor="middle" className="ax2">{v}</text>)}
      </svg>
    </div>
  );
}

function Pareto() {
  const tick = useTick(1900);
  const labels = ['ShapeErr', 'Timeout', 'MemLeak', 'StaleBench', 'DataLeak', 'TypeError', 'Other'];
  const vals = [1, 0.58, 0.33, 0.21, 0.14, 0.07, 0.05];
  const hot = [3, 3, 3, 1, 1][Math.floor((tick * 1.9) / 6) % 5]; // amber bar: StaleBench, later Timeout (video ≈22 s)
  const bx = (i: number) => 26 + i * 47;
  const cum: number[] = [];
  vals.reduce((s, v, i) => { cum[i] = s + v; return s + v; }, 0);
  const tot = cum[cum.length - 1];
  const pY = (v: number) => 268 - (v / tot) * 214 + 4;
  return (
    <div className="bp p-pareto">
      <div className="bp-h">EVALUATOR REJECTIONS | PARETO</div>
      <svg width="370" height="330">
        <text x="350" y="56" className="ax2" textAnchor="end">100 %</text>
        <text x="350" y="160" className="ax2" textAnchor="end">50 %</text>
        {vals.map((v, i) => {
          const h = v * 150 * (1 + 0.04 * Math.sin(tick + i));
          return <rect key={i} x={bx(i)} y={268 - h} width="36" height={h} fill={i === hot ? '#f2a73a' : i === 0 ? '#2e4d72' : i === 1 ? '#3b404d' : '#26364f'} style={{ transition: 'all .8s ease' }} />;
        })}
        <polyline points={vals.map((_, i) => `${bx(i) + 18},${pY(cum[i])}`).join(' ')} fill="none" stroke="#e6e9ef" strokeWidth="1.6" />
        {vals.map((_, i) => (
          <g key={i}>
            {i === hot && <circle cx={bx(i) + 18} cy={pY(cum[i])} r="9" fill="none" stroke="#f2a73a" strokeWidth="1.5" />}
            <circle cx={bx(i) + 18} cy={pY(cum[i])} r={i === hot ? 5 : 3.6} fill="#f4f6fa" />
          </g>
        ))}
        {labels.map((l, i) => <text key={l} x={bx(i) + 22} y="282" transform={`rotate(-45 ${bx(i) + 22} 282)`} textAnchor="end" className="ax2">{l}</text>)}
      </svg>
    </div>
  );
}

export function App() {
  useTick(100);
  const t = appTime();
  return (
    <Stage width={W} height={H} background="#020306">
      <div className="app">
        <TopBars t={t} />
        <div className="main">
          <TorusPanel />
          <div className="rcol">
            <DiscoveryLoad />
            <IdeaDiversity />
            <ComputeSplit />
            <CycleState t={t} />
            <Telemetry t={t} />
            <Pods />
            <Dispatch />
          </div>
        </div>
        <TokenFlow />
        <div className="bottom"><Rose /><Benchmarks /><Pareto /></div>
      </div>
    </Stage>
  );
}
