import { useEffect, useRef, useState } from 'react';
import { Stage } from '../../shared/Stage';
import { appTime, createPointer, fmt, setupCanvas } from '../../shared/util';
import { KronosEngine, LOOP_LEN, PH, ROUNDS, yOf, type RoundState } from './Engine';

const TERMINAL: [string, string, string, string?][] = [
  ['01', 'sonnet 5.5', '$ git clone github.com/shiyu-coder/Kronos'],
  ['02', 'sonnet 5.5', '$ pip install -r requirements.txt', 'done'],
  ['03', 'opus 5.5', '$ python run_kronos.py'],
  ['04', 'kronos', 'load Kronos-small · 24.7M · Hugging Face', 'ok'],
  ['05', 'kronos', 'pre-trained on 12B candles'],
  ['06', 'kronos', 'tokenize 512 candles → BSQ tokens', 'ok'],
  ['07', 'opus 5.5', 'sample 100 futures · horizon 24'],
  ['08', 'kronos', 'p10 / median / p90 → spread', 'ok'],
  ['09', 'opus 5.5', 'score vs real candle → hit / miss'],
];

function ModelCard() {
  const rows = [['model', 'Kronos-small'], ['params', '24.7M'], ['pre-trained', '12B candles'], ['context', '512'], ['horizon', '24'], ['samples', '100']];
  return (
    <div className="model">
      <div className="m-h"><b>Kronos-small</b><span>loaded</span></div>
      <div className="m-src"><span><i>◆</i> Hugging Face</span><span>NeoQuasar/Kronos-small</span></div>
      <div className="m-bar" />
      {rows.map(([k, v], i) => <div className={'m-row' + (i >= 4 ? ' hl' : '')} key={k}><span>{k}</span><b>{v}</b></div>)}
    </div>
  );
}

function Tags({ s }: { s: RoundState }) {
  const show = s.local >= PH.median && s.local < PH.collapse + 0.3;
  const op = show ? 1 : 0;
  const tag = (label: string, v: number, cls: string) => (
    <div className={'fan-tag ' + cls} style={{ top: yOf(s, v), left: s.fanEnd - 6, opacity: op }}>
      <span>{label}</span><b>{fmt(v)}</b>
    </div>
  );
  const axisTag = (v: number, cls: string, o = op) => <div className={'ax-tag ' + cls} style={{ top: yOf(s, v), left: s.w - 146, opacity: o }}>{fmt(v)}</div>;
  return (
    <>
      {tag('p90', s.p90, 't-p90')}
      {tag('median', s.median, 't-med')}
      {tag('p10', s.p10, 't-p10')}
      {axisTag(s.p90, 'a-p90')}
      {axisTag(s.median, 'a-med')}
      {axisTag(s.last, 'a-last', 1)}
      {axisTag(s.p10, 'a-p10')}
    </>
  );
}

function NextPanel({ s }: { s: RoundState }) {
  const spread = s.p90 - s.p10;
  const pos = Math.max(0.05, Math.min(0.95, (s.median - s.p10) / Math.max(1, spread)));
  return (
    <div className="panel next">
      <div className="p-h"><span>NEXT 24 · MEDIAN</span><span className="r"><b className="c">set</b><span>1h</span><span>horizon 24</span></span></div>
      <div className="big">{fmt(Math.round(s.median))}</div>
      <div className="pq">
        <div><span>p90</span><b className="c">{fmt(s.p90)}</b></div>
        <div><span>p10</span><b className="r">{fmt(s.p10)}</b></div>
        <div><span>spread</span><b className="w">${fmt(spread)}</b></div>
      </div>
      <div className="slider">
        <i className="seg-r" /><i className="seg-c" />
        <b className="marker" style={{ left: `${pos * 100}%` }} />
        <em className="tri" style={{ left: `${pos * 100 - 8}%` }}>▼</em>
      </div>
      <div className="p-foot"><span>next 1h <b className="r">{fmt(s.median - 605)}</b> <b>{fmt(s.median - 485)}</b> <b className="c">{fmt(s.median - 365)}</b></span><span>last <b>{fmt(s.last)}</b></span></div>
    </div>
  );
}

function Terminal({ s }: { s: RoundState }) {
  const visible = Math.min(TERMINAL.length, 5 + Math.floor(s.t / 3));
  const start = Math.max(0, visible - 6);
  const lines = TERMINAL.slice(start, visible);
  return (
    <div className="panel term">
      <div className="p-h"><span><i className="cc">◆</i> Claude Code · Opus 5.5</span><span className="r"><span className="dotp">◉</span><span>opus 5.5</span><span className="file">run_kronos.py</span></span></div>
      {lines.map(([n, who, cmd, st], i) => (
        <div className="t-row" key={n} style={{ animationDelay: `${i * 40}ms` }}>
          <span className="n">{n}</span><span className={'who ' + who.split(' ')[0]}>{who}</span><span className="cmd">{cmd}{i === lines.length - 1 && <i className="caret" />}</span><span className="st">{st}</span>
        </div>
      ))}
    </div>
  );
}

const INIT: RoundState = { round: 1, phase: 'new candles in', status: 'new candles in', t: 0, local: 0, median: 81420, p90: 82180, p10: 80310, last: 80921, hit: null, spreadProgress: 0, nowX: 600, fanEnd: 1100, cy: 500, pc: 80921, k: 0.16, w: 1200, h: 900 };

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const [s, setS] = useState<RoundState>(INIT);
  useEffect(() => {
    const el = hero.current!;
    const r0 = el.getBoundingClientRect();
    let ctx = setupCanvas(canvas.current!, Math.max(1, r0.width), Math.max(1, r0.height));
    const eng = new KronosEngine(ctx, Math.max(1, r0.width), Math.max(1, r0.height));
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || (Math.round(r.width) === Math.round(eng.w) && Math.round(r.height) === Math.round(eng.h))) return;
      ctx = setupCanvas(canvas.current!, r.width, r.height);
      eng.resize(ctx, r.width, r.height);
    });
    ro.observe(el);
    const ptr = createPointer(el);
    let raf = 0, lastUi = 0, last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      ptr.update(dt);
      const t = appTime();
      const st = eng.state(t);
      eng.draw(t, st, ptr.p);
      el.style.cursor = eng.hoverPath >= 0 ? 'pointer' : 'crosshair';
      if (now - lastUi > 33) { lastUi = now; setS(st); }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); ptr.dispose(); };
  }, []);
  const verdict = s.phase === 'verdict';
  const finale = s.t > LOOP_LEN - 4.2; // caption appears ≈53 s in the reference
  const oy = yOf(s, s.last);
  return (
    <Stage background="#010507">
      <div className="app">
        <div className="hero" ref={hero}>
          <div className="bg-glow" style={{ left: s.nowX - 300 }} />
          <div className="slab" style={{ left: s.nowX - 30 }}><div className="slab-in" /></div>
          <canvas ref={canvas} className="chart" />
          <ModelCard />
          <div className={'round' + (verdict && !s.hit ? ' miss' : verdict ? ' hit' : '')} style={{ left: s.nowX - 140 }}>
            <span className="dia">◆</span> ROUND {s.round}/{ROUNDS}<span className="sep" />{s.status}
          </div>
          <div className="now" style={{ left: s.nowX - 22 }}>NOW</div>
          <div className="kr-tag" style={{ left: s.nowX - 48, top: oy - 66, opacity: s.local >= PH.spray - 0.4 ? 1 : 0.85 }}>
            <span className="dia">◆</span> KRONOS <span className="dim">· {s.local >= PH.spray ? '100 futures' : 'tokens 24'}</span>
          </div>
          {verdict && <div className={'verdict ' + (s.hit ? 'hit' : 'miss')} style={{ left: s.nowX + 70, top: oy + 34 }}><b>{s.hit ? 'HIT' : 'MISS'}</b> <span>{s.hit ? 'inside p10-p90' : 'outside p10-p90'}</span></div>}
          <Tags s={s} />
          <div className={'finale' + (finale ? ' on' : '')}>candles become <b>tokens.</b> the next move, predicted.<small>Kronos · 100 futures per round · scored against the real candle</small></div>
          <div className="k-hint">hover a candle · OHLC &nbsp; hover the fan · distribution &nbsp; click a future · pin</div>
        </div>
        <div className="bottom"><NextPanel s={s} /><Terminal s={s} /></div>
      </div>
    </Stage>
  );
}
