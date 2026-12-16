import { useEffect, useRef, useState } from 'react';
import { Stage } from '../../shared/Stage';
import { appTime, fmt, setupCanvas } from '../../shared/util';
import { CH, CW, FAN_STEP, KronosEngine, NOW_X, PH, ROUNDS, ROUND_LEN, priceToY, type RoundState } from './Engine';

export const W = 1340, H = 1140;
const FAN_END = NOW_X + 14 + 24 * FAN_STEP;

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

function PriceAxis() {
  const ticks: number[] = [];
  for (let p = 79000; p <= 84000; p += 500) ticks.push(p);
  return (
    <div className="axis">
      {ticks.map((p) => (
        <div key={p} className={'tick' + (p % 1000 === 0 ? ' major' : '')} style={{ top: priceToY(p) }}><i />{fmt(p)}</div>
      ))}
    </div>
  );
}

function Tags({ s }: { s: RoundState }) {
  const show = s.local >= PH.median && s.local < PH.collapse + 0.3;
  const op = show ? 1 : 0;
  const tag = (label: string, v: number, cls: string) => (
    <div className={'fan-tag ' + cls} style={{ top: priceToY(v), left: FAN_END - 6, opacity: op }}>
      <span>{label}</span><b>{fmt(v)}</b>
    </div>
  );
  const axisTag = (v: number, cls: string, o = op) => <div className={'ax-tag ' + cls} style={{ top: priceToY(v), opacity: o }}>{fmt(v)}</div>;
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

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [s, setS] = useState<RoundState>({ round: 1, phase: 'new candles in', status: 'new candles in', t: 0, local: 0, median: 81420, p90: 82180, p10: 80310, last: 80921, hit: null, spreadProgress: 0 });
  const [oy, setOy] = useState(500);
  useEffect(() => {
    const ctx = setupCanvas(canvas.current!, CW, CH);
    const eng = new KronosEngine(ctx);
    let raf = 0, lastUi = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const t = appTime();
      const st = eng.state(t);
      eng.draw(t, st);
      if (now - lastUi > 66) { lastUi = now; setS(st); setOy(priceToY(eng.last())); }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const verdict = s.phase === 'verdict';
  const finale = s.round === ROUNDS && s.local > 5;
  return (
    <Stage width={W} height={H} background="#010507">
      <div className="app">
        <div className="bg-glow" style={{ left: NOW_X - 300 }} />
        <div className="slab" style={{ left: NOW_X - 30 }}><div className="slab-in" /></div>
        <canvas ref={canvas} className="chart" />
        <PriceAxis />
        <ModelCard />
        <div className={'round' + (verdict && !s.hit ? ' miss' : verdict ? ' hit' : '')} style={{ left: NOW_X - 140 }}>
          <span className="dia">◆</span> ROUND {s.round}/{ROUNDS}<span className="sep" />{s.status}
        </div>
        <div className="now" style={{ left: NOW_X - 22 }}>NOW</div>
        <div className="kr-tag" style={{ left: NOW_X - 48, top: oy - 66, opacity: s.local >= PH.spray - 0.4 ? 1 : 0.85 }}>
          <span className="dia">◆</span> KRONOS <span className="dim">· {s.local >= PH.spray ? '100 futures' : 'tokens 24'}</span>
        </div>
        {verdict && <div className={'verdict ' + (s.hit ? 'hit' : 'miss')} style={{ left: NOW_X + 70, top: oy + 34 }}><b>{s.hit ? 'HIT' : 'MISS'}</b> <span>{s.hit ? 'inside p10-p90' : 'outside p10-p90'}</span></div>}
        <Tags s={s} />
        <div className={'finale' + (finale ? ' on' : '')}>candles become <b>tokens.</b> the next move, predicted.<small>Kronos · 100 futures per round · scored against the real candle</small></div>
        <div className="bottom"><NextPanel s={s} /><Terminal s={s} /></div>
        <div className="timeline"><i style={{ width: `${((s.t % (ROUND_LEN * ROUNDS)) / (ROUND_LEN * ROUNDS)) * 100}%` }} /></div>
      </div>
    </Stage>
  );
}
