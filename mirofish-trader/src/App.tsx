import { useEffect, useRef, useState } from 'react';
import { Stage } from '../../shared/Stage';
import { appTime, createPointer, fmt, rand, setupCanvas, useSize, useTick } from '../../shared/util';
import { SwarmNet } from './Network';

const LOOP = 58; // the reference video compounds $1.54 → $385k over ~58 s, then we loop

/** Compounding balance curve (exponential, like the reference). */
export function balanceAt(t: number) {
  const tt = t % LOOP;
  return 1.54 * Math.exp(0.214 * tt) * (1 + 0.012 * Math.sin(tt * 3.1));
}

function useRafCanvas(w: number, h: number, draw: (c: CanvasRenderingContext2D, t: number) => void, fps = 60) {
  const ref = useRef<HTMLCanvasElement>(null);
  const d = useRef(draw); d.current = draw;
  useEffect(() => {
    const ctx = setupCanvas(ref.current!, w, h);
    let raf = 0, last = 0;
    const loop = (now: number) => { raf = requestAnimationFrame(loop); if (now - last < 1000 / fps) return; last = now; d.current(ctx, appTime()); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [w, h, fps]);
  return ref;
}

function Ticker({ t }: { t: number }) {
  const v = (x: number, d = 1) => x.toFixed(d);
  return (
    <div className="ticker">
      <span><i className="live" />LIVE TAPE <b>${fmt(2088 + Math.floor(t * 3))}</b></span>
      <span>CONFIDENCE <b>{v(94.2 + Math.sin(t) * 0.3)}%</b> <em>▮▮▮▯</em></span>
      <span>BTC <b className="g">▲ {fmt(78031 + Math.round(Math.sin(t * 0.7) * 9))}</b></span>
      <span>NET <b className="g">+${fmt(1764 + Math.floor(t * 7))}</b></span>
      <span>ACCURACY <b>{v(89 + Math.sin(t * 0.4) * 0.2)}%</b> <em>▮▮▮▯</em></span>
      <span>OI <b className="m">▲ 1.2B</b></span>
    </div>
  );
}

function Wallet({ t }: { t: number }) {
  const bal = balanceAt(t);
  const tt = t % LOOP;
  const trades = 4 + Math.floor(tt * 4.67); // video: 13 trades @2 s, 144 @30 s
  const pct = ((bal / 1.54 - 1) * 100);
  return (
    <div className="card wallet glowcard">
      <div className="c-h"><span>● WALLET</span><span className="dim">GRAVIA</span><span className="acc">ACTIVE</span></div>
      <div className="w-name"><b>Gravia_001</b><span className="badge-live">LIVE</span></div>
      <div className="w-addr">0x8b2f…19d4 · 4h</div>
      <div className="w-lbl">BALANCE</div>
      <div className="w-bal">${fmt(bal, bal < 1000 ? 2 : bal < 10000 ? 2 : 0)}</div>
      <div className="w-sub"><span className="g">▲ {fmt(pct, 0)}%</span> · {trades} TRADES</div>
      <div className="w-stats">
        <div><small>TRADES</small><b>{trades}</b></div>
        <div><small>WIN</small><b>100.0%</b></div>
        <div><small>X</small><b>{(2.0 + tt * 0.233).toFixed(2)}</b></div>
      </div>
    </div>
  );
}

function PriceChart({ t }: { t: number }) {
  const [candles, setCandles] = useState(() => {
    const out: { o: number; c: number; h: number; l: number }[] = [];
    let p = 77600;
    for (let i = 0; i < 64; i++) { const drift = 8 + Math.sin(i / 9) * 10; const c = p + drift + rand(-42, 42); out.push({ o: p, c, h: Math.max(p, c) + rand(2, 14), l: Math.min(p, c) - rand(2, 14) }); p = c; }
    return out;
  });
  const tick = useTick(900);
  useEffect(() => {
    if (!tick) return;
    setCandles((cs) => {
      const p = cs[cs.length - 1].c;
      const c = p + rand(-22, 30);
      return [...cs.slice(1), { o: p, c, h: Math.max(p, c) + rand(2, 12), l: Math.min(p, c) - rand(2, 12) }];
    });
  }, [tick]);
  const last = candles[candles.length - 1].c + Math.sin(t * 3) * 3;
  const [box, size] = useSize<HTMLDivElement>();
  const CWd = Math.max(60, size.w - 4);
  const ref = useRafCanvas(CWd, 240, (c) => {
    c.clearRect(0, 0, CWd, 240);
    const lo = Math.min(...candles.map((k) => k.l)), hi = Math.max(...candles.map((k) => k.h));
    const y = (v: number) => 220 - ((v - lo) / (hi - lo)) * 190;
    // dashed reference line
    c.strokeStyle = 'rgba(255,60,150,0.25)'; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(0, 46); c.lineTo(CWd, 46); c.stroke(); c.setLineDash([]);
    candles.forEach((k, i) => {
      const x = 8 + i * ((CWd - 24) / 64);
      const up = k.c >= k.o;
      c.strokeStyle = up ? 'rgba(70,225,160,0.9)' : 'rgba(255,70,140,0.9)';
      c.fillStyle = c.strokeStyle;
      c.beginPath(); c.moveTo(x + 1.5, y(k.h)); c.lineTo(x + 1.5, y(k.l)); c.lineWidth = 1; c.stroke();
      const top = y(Math.max(k.o, k.c)), bot = y(Math.min(k.o, k.c));
      c.fillRect(x, top, 3, Math.max(1.5, bot - top));
    });
  });
  const lo = Math.min(...candles.map((k) => k.l)), hi = Math.max(...candles.map((k) => k.h));
  const tagY = 220 - ((candles[candles.length - 1].c - lo) / (hi - lo)) * 190;
  return (
    <div className="card chart" ref={box}>
      <div className="c-h2"><span className="chip-m">BTC-5M</span><b className="px">${fmt(last, 2)}</b><span className="g sm">▲0.0{(Math.floor(t) % 9)}%</span></div>
      <canvas ref={ref} className="chart-cv" />
      <div className="px-tag" style={{ top: 58 + tagY - 12 }}>${fmt(last, 2).replace(',', '')}</div>
      <div className="ch-foot"><span>15s</span><span>SIMULATED</span></div>
    </div>
  );
}

function OrderBook({ t }: { t: number }) {
  useTick(350);
  const mid = 78025.81 + Math.sin(t * 0.8) * 4;
  const row = (p: number, s: number, side: 'a' | 'b', i: number) => (
    <div className={'ob-row ' + side} key={side + i}>
      <span>${(p).toFixed(2)}</span><b>{s}</b><i style={{ width: `${(s / 900) * 100}%` }} />
    </div>
  );
  return (
    <div className="card ob">
      <div className="c-h"><span>● ORDER BOOK</span><span className="dim">L2</span></div>
      {[5, 4, 3, 2, 1].map((k) => row(mid + k * 2.7 + rand(0, 0.6), Math.floor(rand(120, 820)), 'a', k))}
      <div className="ob-mid">${mid.toFixed(2)} <small>SPREAD 0.01</small></div>
      {[1, 2, 3, 4, 5].map((k) => row(mid - k * 2.9 - rand(0, 0.6), Math.floor(rand(120, 820)), 'b', k))}
    </div>
  );
}

function TraderCard({ t }: { t: number }) {
  const tick = useTick(1200);
  const streak = 3 + (tick % 9);
  const bars = Array.from({ length: 34 }, (_, i) => Math.pow(i / 33, 1.8) * (0.85 + 0.15 * Math.sin(i * 2.3 + tick)));
  return (
    <div className="card trader glowcard">
      <div className="c-h"><span>● #1 TRADER · LIVE STREAK</span></div>
      <div className="tr-big"><b className="x">X</b><b className="m">{streak}</b><span className="g">+{8 + (tick % 7)}</span>
        <div className="tr-bars">{bars.map((v, i) => <i key={i} style={{ height: `${8 + v * 92}%` }} />)}</div>
      </div>
      <div className="tr-row"><div><small>DEPOSIT</small><b className="g">$8 599</b></div><div><small>NOW</small><b className="g">${fmt(9677 + Math.floor(t * 13)).replace(',', ' ')}</b></div></div>
      <div className="tr-row2">
        <div><small>MARKET</small><span className="chip-r">BTC ▲ 0.08%</span></div>
        <div><small>FUND</small><span className="g">+446%</span></div>
        <div><small>PROFIT</small><span className="chip-r">$310 FILLS</span></div>
      </div>
    </div>
  );
}

function NetworkPanel({ t }: { t: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wrap.current!;
    const r0 = el.getBoundingClientRect();
    let ctx = setupCanvas(ref.current!, Math.max(1, r0.width), Math.max(1, r0.height));
    const net = new SwarmNet(ctx, Math.max(1, r0.width), Math.max(1, r0.height));
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || (Math.round(r.width) === Math.round(net.w) && Math.round(r.height) === Math.round(net.h))) return;
      ctx = setupCanvas(ref.current!, r.width, r.height);
      net.resize(ctx, r.width, r.height);
    });
    ro.observe(el);
    const ptr = createPointer(el);
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      ptr.update(dt);
      el.style.cursor = net.hovered ? 'pointer' : 'crosshair';
      net.draw(appTime(), ptr.p);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); ptr.dispose(); };
  }, []);
  const bal = balanceAt(t);
  const tick = Math.floor(t * 1.2);
  return (
    <div className="net" ref={wrap}>
      <canvas ref={ref} />
      <div className="net-hint">hover · inspect agent &nbsp; click · vote shockwave</div>
      <div className="net-h"><span>○ Mirofish · BTC</span><span className="dim">PRED SWARM</span></div>
      <div className="legend">
        {[['BEAR', '#ff2e5c'], ['BULL', '#2ee6a0'], ['MEDIAN', '#968c96'], ['CATALYST', '#e2b070'], ['CLUSTER', '#ebe1e8']].map(([k, c]) => <div key={k}><i style={{ background: c }} />{k}</div>)}
      </div>
      <div className="net-tr"><span className="dim">CASH</span><b>+${fmt(bal, 2)}</b><span className="dim">PR</span><b>×0.{48 + (tick % 9)}</b><span className="dim">TRADE</span><b>#{141 + Math.floor((t % LOOP) / 4)}</b></div>
      <div className="net-stats">
        {[['CONF', `${(95.5 + Math.sin(t) * 0.4).toFixed(1)}%`], ['AGENTS', fmt(1209 + (tick % 17))], ['BULL', String(651 + (tick % 11))], ['ROUNDS', '18'], ['SIGNAL', 'STRONG BUY']].map(([k, v], i) => (
          <div key={k}><span>{k}</span><b className={i === 4 ? 'm' : ''}>{v}</b></div>
        ))}
      </div>
      <div className="net-bl"><span className="dim">BEAR</span><b className="m">59%</b><span className="dim">BULL</span><b className="g">41%</b><span className="dim">N</span><b>138</b><span className="dim">E</span><b>{241 + (tick % 13)}</b></div>
      <div className="net-br"><span>1×</span><span className="dim">LIVE</span></div>
    </div>
  );
}

function PnL({ t }: { t: number }) {
  const [box, size] = useSize<HTMLDivElement>();
  const PW = Math.max(60, size.w);
  const ref = useRafCanvas(PW, 160, (c, tt) => {
    c.clearRect(0, 0, PW, 160);
    const T = tt % LOOP;
    const pts: [number, number][] = [];
    const N = 120;
    const maxV = balanceAt(T);
    for (let i = 0; i <= N; i++) {
      const ti = (i / N) * T;
      const v = balanceAt(ti) / maxV;
      pts.push([6 + (i / N) * (PW - 14), 150 - v * 136]);
    }
    const g = c.createLinearGradient(0, 10, 0, 150);
    g.addColorStop(0, 'rgba(40,220,170,0.35)'); g.addColorStop(1, 'rgba(40,220,170,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(pts[0][0], 150); pts.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(pts[N][0], 150); c.closePath(); c.fill();
    c.strokeStyle = '#33e0b0'; c.lineWidth = 2.2; c.shadowColor = 'rgba(51,224,176,.7)'; c.shadowBlur = 8;
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.shadowBlur = 0;
  });
  const bal = balanceAt(t);
  return (
    <div className="card pnl" ref={box}>
      <div className="c-h"><span>● PNL TOTAL <b className="g">+${fmt(bal - 1.54, 2)}</b></span><span>T {141 + Math.floor((t % LOOP) / 4)} · W 100.0%</span></div>
      <div className="pnl-y">+$1K</div>
      <canvas ref={ref} className="pnl-cv" />
    </div>
  );
}

function Recent() {
  const tick = useTick(1500);
  const rows = Array.from({ length: 7 }, (_, i) => {
    const id = 146 + tick - i;
    const up = (id * 7) % 3 !== 0;
    return { id, up, px: 78033 - ((id * 37) % 40), p: (52 + ((id * 13) % 60) / 10).toFixed(1), pnl: (27 + ((id * 17) % 60) / 1.3).toFixed(2), st: i === 0 ? 'OPEN' : 'WIN' };
  });
  return (
    <div className="card recent">
      <div className="c-h"><span>● RECENT</span><span className="dim">LAST 7</span></div>
      <div key={tick}>
        {rows.map((r, i) => (
          <div className={'rc-row' + (i === 0 ? ' new' : '')} key={r.id}>
            <span className="dim">#{r.id}</span><span className={'side ' + (r.up ? 'up' : 'dn')}>{r.up ? 'UP' : 'DN'}</span>
            <span>${r.px}</span><span className="dim2">{r.p}%</span><span className="g">+${r.pnl}</span><span className="dim">{r.st}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Analytics() {
  const tick = useTick(500);
  const mk = (seed: number) => Array.from({ length: 22 }, (_, i) => 0.25 + 0.75 * Math.abs(Math.sin(i * 1.9 + seed + tick * 0.35 * ((i % 3) + 1) / 3)));
  const blocks: [string, string, string, number][] = [['VOLUME', '1 753', '#e8a6c8', 1], ['SENT', '636K', '#ff3aa0', 2], ['MOM', '+0.05', '#33e0a0', 3], ['VOLAT', '-3.08', '#ff3a5c', 4]];
  return (
    <div className="card anal">
      <div className="c-h"><span>● ANALYTICS</span></div>
      <div className="an-grid">
        {blocks.map(([k, v, c, s]) => (
          <div key={k} className="an">
            <small>{k}</small>
            <div className="an-bars">{mk(s).map((h, i) => <i key={i} style={{ height: `${h * 100}%`, background: c }} />)}</div>
            <b style={{ color: c === '#e8a6c8' ? '#f1e6ec' : c }}>{v}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

const LOG = [
  ['IN', '#{n} UP · p $4.91 · 98.8% · FractoQuant +313 BTC netflow · PM still 0.47'],
  ['SIG', 'PM aligned · edge only 0.12% · skip'],
  ['FND', 'CQ netflow 153 BTC'],
  ['WIN', '#{n} UP · +${p} · grid closed in 78ms · ${b}'],
  ['IN', '#{n} UP · p $4.81 · 54.7% · SM reject Binance · PM UP still 0.51'],
  ['RISK', 'kelly 0.25 · size $13 · dd 0.0%'],
];
function ExecLog({ t }: { t: number }) {
  const tick = useTick(1300);
  const lines = Array.from({ length: 6 }, (_, i) => {
    const k = tick + i;
    const [tag, msg] = LOG[k % LOG.length];
    const s = 21 + ((k * 3) % 39);
    return { id: k, ts: `14:3${Math.floor(k / 20) % 10}:${String(s).padStart(2, '0')}`, tag, msg: msg.replace('{n}', String(140 + k)).replace('{p}', (20 + (k % 30)).toFixed(2)).replace('{b}', '$' + fmt(balanceAt(t), 2)) };
  }).reverse();
  return (
    <div className="card log">
      <div className="c-h"><span>○ EXECUTION LOG · LIVE</span><span className="r"><span className="dim">PROC</span> {519 + tick} <span className="dim">LAG</span> 0.0% <span className="dim">REV</span> 5s</span></div>
      <div className="lg-cols"><span>TIME</span><span>EVT</span><span>DETAIL</span></div>
      {lines.map((l, i) => (
        <div className={'lg-row' + (i === 0 ? ' new' : '')} key={l.id}>
          <span className="dim">{l.ts}</span><span className={l.tag === 'WIN' ? 'g' : l.tag === 'IN' ? 'w' : 'dim'}>{l.tag}</span><span>{l.msg}</span>
        </div>
      ))}
    </div>
  );
}

export function App() {
  useTick(100);
  const t = appTime();
  return (
    <Stage background="#070205">
      <div className="app">
        <div className="vignette" />
        <Ticker t={t} />
        <div className="top"><Wallet t={t} /><PriceChart t={t} /><OrderBook t={t} /><TraderCard t={t} /></div>
        <NetworkPanel t={t} />
        <div className="bottom"><PnL t={t} /><Recent /><Analytics /><ExecLog t={t} /></div>
      </div>
    </Stage>
  );
}
