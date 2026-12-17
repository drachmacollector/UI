import { useEffect, useMemo, useRef, useState } from 'react';
import { Stage } from '../../shared/Stage';
import { appTime, createPointer, fmt, rand, randInt, useTick } from '../../shared/util';
import { AGENTS, CHAT_TABS, INGEST, LOG_LINES } from './data';
import { BrainScene, SliceView, buildBrain, type FrameInfo } from './BrainScene';

const PHASE = 2.0; // seconds per agent focus (video: ~2.0–2.3 s each, cross-fade ≈0.3 s)
const LOOPS = 2; // the six agents are visited twice…
const CYCLE = PHASE * 6 * LOOPS + 7; // …then "consensus · 6/6" holds (video: from ≈24 s to the end)

/** Which agent is in focus at time t (6 = consensus). */
export function phaseAt(t: number) {
  const c = ((t % CYCLE) + CYCLE) % CYCLE;
  return c >= PHASE * 6 * LOOPS ? 6 : Math.floor(c / PHASE) % 6;
}
const ORDER = [0, 1, 4, 2, 5, 3]; // planner, research, coder, critic, executor, memory (AGENTS indices)

/** User focus override: hovering or clicking a lobe takes over the auto-cycle for a while. */
const override = { phase: -1, until: 0, pinnedUntil: 0, hovering: false };
export function focusAt(t: number) {
  return performance.now() < override.until ? override.phase : phaseAt(t);
}
function focusAgent(agentIdx: number, ms: number, pin = false) {
  override.phase = ORDER.indexOf(agentIdx);
  override.until = performance.now() + ms;
  if (pin) override.pinnedUntil = override.until;
}
function releaseAgent(ms = 2200) {
  override.until = Math.max(performance.now() + ms, override.pinnedUntil);
}

function Wave({ active }: { active?: boolean }) {
  return (
    <svg className="kpi-wave" width="44" height="16" viewBox="0 0 44 16">
      <path d="M1 9 C 6 2, 10 2, 15 8 S 24 15, 29 8 S 38 2, 43 7" fill="none" stroke={active ? '#5aa9b8' : '#9aa6a9'} strokeWidth="1.4" />
    </svg>
  );
}

function Header({ t, phase }: { t: number; phase: number }) {
  const d = new Date(2026, 0, 1, 9, 41, 2 + Math.floor(t));
  const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0'), ss = String(d.getSeconds()).padStart(2, '0');
  const step = phase === 6 ? 'consensus' : AGENTS[ORDER[phase]].role;
  return (
    <div className="header">
      <div className="h-left">
        <div className="h-title"><b>AGENTS</b><span className="h-sub">// SWARM CORTEX</span></div>
        <div className="h-meta">orchestrator · 6 agents · own sandbox</div>
      </div>
      <div className="h-pills">
        <span className="pill pill-on"><i />orchestrator · running</span>
        <span className="pill"><i />GitHub</span>
        <span className="pill"><i />Browser</span>
      </div>
      <div className="h-right">
        <div className="clock">THU {hh}:{mm}:{ss}</div>
        <div className="h-meta r">T+{t.toFixed(1)}s&nbsp;&nbsp;&nbsp;<span className="dim2">step:</span> <b className="cy">{step}</b></div>
      </div>
    </div>
  );
}

function Kpis({ t }: { t: number }) {
  const tasks = 128 + Math.floor(t * 0.62);
  const calls = 2652 + Math.floor(t * 23.5);
  const succ = (97.2 + Math.sin(t * 0.3) * 0.15).toFixed(1);
  const tok = (15.3 + Math.sin(t * 0.9) * 2.2 + Math.sin(t * 2.1) * 0.6).toFixed(1);
  const queue = Math.max(4, Math.round(9 + Math.sin(t * 0.5) * 3));
  const cells: [string, string][] = [
    ['TASKS', String(tasks)], ['TOOL CALLS', fmt(calls)], ['SUCCESS', succ + '%'], ['TOKENS/S', tok + 'k'],
    ['AGENTS', '6/6'], ['QUEUE', String(queue)], ['WAITS FOR YOUR YES', '0'],
  ];
  return (
    <div className="kpis">
      {cells.map(([k, v], i) => (
        <div key={k} className={'kpi' + (i === 1 ? ' kpi-on' : '')}>
          <div className="kpi-k">{k}</div>
          <div className="kpi-v">{v}</div>
          {i !== 6 && <Wave active={i === 1} />}
        </div>
      ))}
    </div>
  );
}

function Corner({ pos }: { pos: 'tl' | 'tr' | 'bl' | 'br' }) {
  return <span className={'corner ' + pos} />;
}

function Cortex({ build }: { build: ReturnType<typeof buildBrain> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const orchRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<HTMLSpanElement>(null);
  const linksRef = useRef<HTMLSpanElement>(null);
  const sweepRef = useRef<HTMLDivElement>(null);
  const slices = useRef<(HTMLCanvasElement | null)[]>([]);
  const [phase, setPhase] = useState(0);

  const viewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vp = viewRef.current!;
    const r0 = vp.getBoundingClientRect();
    const scene = new BrainScene(canvas.current!, Math.max(1, r0.width), Math.max(1, r0.height), build);
    scene.resize(Math.max(1, r0.width), Math.max(1, r0.height));
    const views = (['axial', 'coronal', 'sagittal'] as const).map((a, i) => {
      const c = slices.current[i]!, r = c.parentElement!.getBoundingClientRect();
      return new SliceView(c, Math.max(1, r.width), Math.max(1, r.height), build, a);
    });
    const ro = new ResizeObserver(() => {
      const r = vp.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) scene.resize(r.width, r.height);
      views.forEach((v, i) => { const pr = slices.current[i]!.parentElement!.getBoundingClientRect(); if (pr.width > 0) v.resize(pr.width, pr.height); });
    });
    ro.observe(vp);
    slices.current.forEach((c) => c && ro.observe(c.parentElement!));
    const ptr = createPointer(vp);
    const onDbl = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('[data-ui]')) scene.resetView(); };
    vp.addEventListener('dblclick', onDbl);
    let raf = 0, last = performance.now(), lastPhase = -1, frameNo = 0;
    let screen: FrameInfo['screen'] = [];
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const t = appTime();
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      ptr.update(dt);
      // click on the brain → focus the nearest lobe
      while (ptr.p.clicks.length) {
        const c = ptr.p.clicks.shift()!;
        let best = -1, bd = 110 * 110;
        screen.forEach((s2, i) => { const d = (s2.x - c.x) ** 2 + (s2.y - c.y) ** 2; if (d < bd) { bd = d; best = i; } });
        if (best >= 0) focusAgent(best, 8000, true);
      }
      vp.classList.toggle('grabbing', ptr.p.down);
      scene.input(dt, ptr.p);
      if (override.hovering) scene.idle = 0; // hold the orbit while a lobe label is hovered
      const ph = focusAt(t);
      if (ph !== lastPhase) { lastPhase = ph; setPhase(ph); scene.setActive(ph === 6 ? -1 : ORDER[ph], ph === 6); }
      const info: FrameInfo = scene.frame(t, dt);
      screen = info.screen;
      if ((frameNo = (frameNo + 1) % 2) === 0) views.forEach((v) => v.frame(t, scene.active, scene.consensus)); // slices at half rate
      // label layout: pick a side, then push apart labels whose text boxes would collide
      const lay = info.screen.map((s2, i) => ({ i, x: s2.x, y: s2.y, left: s2.x < 230 ? false : s2.x > scene.w - 250 ? true : s2.x < scene.w * 0.5, dy: 0 }));
      const byY = [...lay].sort((a, b) => a.y - b.y);
      for (let a = 0; a < byY.length; a++) for (let b = a + 1; b < byY.length; b++) {
        const A = byY[a], B = byY[b];
        if (A.left !== B.left || Math.abs(A.x - B.x) > 230) continue;
        const gap = (B.y + B.dy) - (A.y + A.dy);
        if (gap < 30) B.dy += 30 - gap;
      }
      lay.forEach((L) => {
        const el = labels.current[L.i];
        if (!el) return;
        const prev = parseFloat(el.dataset.dy || '0');
        const dy = prev + (L.dy - prev) * Math.min(1, dt * 10); // ease so labels glide rather than jump
        el.dataset.dy = String(dy);
        el.style.transform = `translate3d(${L.x.toFixed(1)}px, ${L.y.toFixed(1)}px, 0)`;
        el.style.setProperty('--dy', `${dy.toFixed(1)}px`);
        el.dataset.side = L.left ? 'l' : 'r';
        el.style.opacity = info.screen[L.i].front ? '1' : '0.62';
      });
      if (orchRef.current) orchRef.current.style.transform = `translate3d(${info.orch.x.toFixed(1)}px, ${info.orch.y.toFixed(1)}px, 0)`;
      if (camRef.current) camRef.current.textContent = `cam az ${info.az.toFixed(1)}° el ${info.el.toFixed(1)}° · zoom ${info.zoom.toFixed(2)}x`;
      if (linksRef.current) linksRef.current.textContent = String(1282 + Math.floor(t * 2.9));
      if (sweepRef.current) {
        const on = scene.sweep < 5;
        sweepRef.current.style.opacity = on ? '1' : '0';
        if (on) sweepRef.current.lastElementChild!.textContent = `x-ray sweep ${((scene.sweep + 1.1) / 2.2 * 60 + 12).toFixed(1)} mm`;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); ptr.dispose(); vp.removeEventListener('dblclick', onDbl);
      scene.renderer.dispose(); views.forEach((v) => v.renderer.dispose());
    };
  }, [build]);

  const focus = phase === 6 ? null : AGENTS[ORDER[phase]];
  const flagged = phase === 2; // critic raises a flag
  return (
    <>
      <div className="panel cortex">
        <div className="p-head">
          <span className="tag-dark">CORTEX</span>
          <span className="path">/swarm/agents · x-ray view · 6 lobes</span>
          <span className="p-right">agents 6 · links <span ref={linksRef}>1282</span> · [ ]</span>
        </div>
        <div className="viewport" ref={viewRef}>
          <Corner pos="tl" /><Corner pos="tr" /><Corner pos="bl" /><Corner pos="br" />
          <canvas ref={canvas} />
          <div className="labels">
            {AGENTS.map((a, i) => {
              const on = phase === 6 || (focus && focus.id === a.id);
              return (
                <div key={a.id} ref={(el) => { labels.current[i] = el; }} className={'lbl' + (on ? ' on' : '')}>
                  <div className="lbl-in" data-ui
                    onPointerEnter={() => { override.hovering = true; focusAgent(i, 1e9); }}
                    onPointerLeave={() => { override.hovering = false; releaseAgent(); }}
                    onClick={() => focusAgent(i, 8000, true)}>
                    <div className="lbl-t">{a.file} · {a.lobe}</div>
                    <div className="lbl-s">{a.role} · {a.blurb}</div>
                    {a.id === 'critic' && flagged && <div className="flag">! flag · contrast 3.9:1</div>}
                  </div>
                </div>
              );
            })}
            <div ref={orchRef} className="orch"><span>ORCHESTRATOR</span><small>delegates · checks every task</small></div>
          </div>
          <div ref={sweepRef} className="sweep"><i /><span>x-ray sweep 42.9 mm</span></div>
          <FocusCard phase={phase} />
          <div className="axes">
            <svg width="22" height="22"><path d="M3 2 V19 H20" stroke="#6d7a7d" fill="none" strokeWidth="1" /><text x="1" y="9" fontSize="7" fill="#6d7a7d">z</text><text x="12" y="16" fontSize="7" fill="#6d7a7d">x</text></svg>
          </div>
        </div>
        <div className="p-foot">
          <span ref={camRef}>cam az 53.3° el 16.5° · zoom 1.09x</span>
          <span className="hint">drag · orbit &nbsp; scroll · zoom &nbsp; click a lobe · focus &nbsp; double-click · reset</span>
          <span>cortex 212,803 pts · tracts 276 · live</span>
        </div>
      </div>
      <div className="slices">
        {(['AXIAL', 'CORONAL', 'SAGITTAL'] as const).map((name, i) => (
          <SlicePanel key={name} name={name} idx={i} focus={focus} canvasRef={(el) => { slices.current[i] = el; }} />
        ))}
      </div>
    </>
  );
}

function SlicePanel({ name, idx, focus, canvasRef }: { name: string; idx: number; focus: (typeof AGENTS)[number] | null; canvasRef: (el: HTMLCanvasElement | null) => void }) {
  const tick = useTick(900);
  const coord = ['z', 'y', 'x'][idx];
  const base = [50.8, 35.4, -22.8][idx];
  const v = (base + Math.sin(tick * 0.7 + idx) * 6).toFixed(1);
  const slab = [56, 36, -35][idx] + Math.round(Math.sin(tick * 0.5 + idx) * 4);
  const deg = [99, 165, -93][idx];
  return (
    <div className="panel slice">
      <div className="s-head"><b>{name}</b><span>{coord} {Number(v) >= 0 ? '+' : ''}{v} mm</span></div>
      <div className="s-lr"><span>L</span><span>R</span></div>
      <div className="s-view">
        <div className="s-ring" />
        <canvas ref={canvasRef} />
      </div>
      <div className="s-meta"><span>slab {slab} mm</span><span>{deg}°</span></div>
      <div className="s-foot"><span><i className="dot" />{focus ? focus.file : 'consensus'}</span><span>-28,40 · 100%</span></div>
    </div>
  );
}

function FocusCard({ phase }: { phase: number }) {
  const rows: [string, string][] = phase === 6
    ? [['agents', '6 / 6 agree'], ['result', 'pricing v2 · ready'], ['checks', '18/18 · a11y ok'], ['ship', 'waits for your yes']]
    : (() => { const a = AGENTS[ORDER[phase]]; return [['role', a.blurb], ['task', a.task], ['tool', a.tool], ['confidence', a.conf]] as [string, string][]; })();
  const title = phase === 6 ? 'consensus · 6/6' : AGENTS[ORDER[phase]].file;
  return (
    <div className="focus" key={phase} data-ui>
      <div className="f-head"><span>{title}</span><span>⌃</span></div>
      {rows.map(([k, v], i) => (
        <div className="f-row" key={k} style={{ animationDelay: `${120 + i * 70}ms` }}>
          <span className="f-k">o {k}</span><span className={'f-v' + (i === 3 && phase === 6 ? ' cy' : '') + (i === 2 && phase !== 6 ? ' dim' : '')}>{v}</span>
        </div>
      ))}
    </div>
  );
}

function TaskIngest() {
  const tick = useTick(4200);
  const start = tick % INGEST.length;
  const rows = Array.from({ length: 9 }, (_, i) => INGEST[(start + i) % INGEST.length]);
  const routed = 8 + (tick % 3 === 0 ? 0 : 0);
  return (
    <div className="panel ingest">
      <div className="p-head2"><b>TASK INGEST</b><span className="dim">· label:swarm</span><span className="p-right cy">{routed}/10 routed</span></div>
      <div className="ingest-list" key={tick}>
        {rows.map(([kind, title, route], i) => (
          <div className={'ing' + (i < 2 ? ' routing' : '')} key={i}>
            <span className={'badge' + (i === 0 ? ' b-on' : '')}>{kind}</span>
            <span className="ing-t">{title}</span>
            <span className={'ing-r' + (i < 2 ? ' strong' : '')}>{route}</span>
            {i < 2 && <span className="route-line" />}
          </div>
        ))}
      </div>
    </div>
  );
}

function AgentChat({ phase }: { phase: number }) {
  const tick = useTick(70);
  const active = phase === 6 ? 'executor' : AGENTS[ORDER[phase]].role;
  // last five agent messages in order of focus; final line types out
  const seq = useMemo(() => {
    const list = [] as { who: string; msg: string }[];
    const upTo = phase === 6 ? 6 : phase + 1;
    for (let k = upTo - 5; k < upTo; k++) {
      const a = AGENTS[ORDER[(k + 6) % 6]];
      list.push({ who: a.role, msg: a.chat });
    }
    if (phase === 6) list[4] = { who: 'executor', msg: 'consensus 6/6 · ship pricing v2? waiting for your yes' };
    return list;
  }, [phase]);
  const [typed, setTyped] = useState(0);
  useEffect(() => setTyped(0), [phase]);
  useEffect(() => setTyped((x) => x + 1), [tick]);
  const last = seq[4];
  const shown = last.msg.slice(0, Math.min(last.msg.length, Math.floor(typed * 0.8)));
  return (
    <div className="panel chat">
      <div className="p-head2"><span className="tag-dark">AGENT CHAT · swarm/thread-212</span><span className="p-right cy">: typing</span></div>
      <div className="tabs">{CHAT_TABS.map((t) => <span key={t} className={t === active ? 'tab on' : 'tab'}>{t}</span>)}</div>
      <div className="msgs">
        {seq.map((m, i) => (
          <div className={'msg' + (i === 4 ? ' cur' : '')} key={m.who + m.msg.slice(0, 12)}>
            <span className="n">0{i + 1}</span><span className="who">{m.who}</span>
            <span className="txt">{i === 4 ? shown : m.msg}{i === 4 && <span className="caret" />}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Throughput() {
  const tick = useTick(250);
  // the series grows left→right across the 30 s axis (video: ≈13 s of data at 9.5 s), values hover 3–9 tasks
  const [pts, setPts] = useState<number[]>(() => Array.from({ length: Math.min(110, Math.floor(appTime() * 4) + 16) }, (_, i) => 4 + Math.sin(i * 0.7) * 1.6 + rand(-0.8, 0.8)));
  useEffect(() => {
    setPts((p) => {
      if (p.length >= 120) return [rand(3, 6)];
      return [...p, Math.max(2, Math.min(10, p[p.length - 1] + rand(-1.6, 1.6) + (5.2 - p[p.length - 1]) * 0.15))];
    });
  }, [tick]);
  const W2 = 380, H2 = 150, max = 40;
  const x = (i: number) => 26 + (i / 120) * (W2 - 30);
  const y = (v: number) => 10 + (1 - v / max) * (H2 - 22);
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = d + ` L${x(pts.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z`;
  const last = pts[pts.length - 1];
  return (
    <div className="panel thr">
      <div className="p-head2"><b>THROUGHPUT</b><span className="p-right cy">tasks/min {(2.4 + last / 40).toFixed(1)}</span></div>
      <svg viewBox={`0 0 ${W2 + 10} ${H2 + 14}`} preserveAspectRatio="xMinYMid meet" className="thr-svg">
        {[0, 10, 20, 30, 40].map((v) => (
          <g key={v}><line x1="22" x2={W2} y1={y(v)} y2={y(v)} stroke="#cfd6d7" strokeWidth="1" /><text x="4" y={y(v) + 3} fontSize="9" fill="#7b878a">{v}</text></g>
        ))}
        {[0, 10, 20, 30].map((s, i) => <text key={s} x={22 + i * ((W2 - 40) / 3)} y={H2 + 6} fontSize="9" fill="#7b878a">{s}s</text>)}
        <path d={area} fill="rgba(43,160,180,0.16)" />
        <path d={d} fill="none" stroke="#2a9fb2" strokeWidth="1.5" />
        <path d={pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v * 0.08 + 0.4).toFixed(1)}`).join(' ')} fill="none" stroke="#9aa5a8" strokeWidth="1" strokeDasharray="3 3" />
        <rect x={x(pts.length - 1) - 3} y={y(last) - 3} width="6" height="6" fill="#2a9fb2" />
        <text x={x(pts.length - 1) + 6} y={y(last) - 4} fontSize="11" fill="#1d2a2e">tasks {Math.round(last)}</text>
      </svg>
      <div className="legend"><span><i className="lg-line" />tasks</span><span><i className="lg-dash" />errors x0.1</span></div>
    </div>
  );
}

function AgentBars({ phase }: { phase: number }) {
  const tick = useTick(1200);
  const [vals, setVals] = useState([67, 55, 44, 39, 18, 18]);
  useEffect(() => { if (tick) setVals((v) => v.map((x, i) => x + (Math.random() < 0.35 + (i === ORDER[phase % 6] ? 0.5 : 0) ? 1 : 0))); }, [tick]);
  const names = ['planner', 'researcher', 'coder', 'critic', 'executor', 'memory'];
  const map = [0, 1, 4, 2, 5, 3]; // name idx -> AGENTS idx
  const max = Math.max(...vals) * 1.05;
  return (
    <div className="panel bars">
      <div className="p-head2"><b>6 AGENTS</b><span className="p-right cy">tool calls</span></div>
      {names.map((n, i) => {
        const on = phase === 6 || ORDER[phase] === map[i];
        return (
          <div className="bar-row" key={n}>
            <span className="rank">#{i + 1}</span><span className={'bn' + (on ? ' cy' : '')}>{n}</span>
            {on && phase !== 6 ? <span className="arrow">»</span> : <span className="arrow" />}
            <span className="track"><span className={'fill' + (on ? ' on' : '')} style={{ width: `${(vals[i] / max) * 100}%` }} /></span>
            <span className="bv">{vals[i]}</span>
          </div>
        );
      })}
      <div className="ranked">ranked by live tool calls</div>
    </div>
  );
}

function TailLog() {
  const tick = useTick(1100);
  const [lines, setLines] = useState(() => Array.from({ length: 10 }, (_, i) => ({ ts: `09:41:0${Math.min(9, i)}`, txt: LOG_LINES[i % LOG_LINES.length], id: i })));
  const [count, setCount] = useState(109);
  useEffect(() => {
    if (!tick) return;
    setLines((l) => {
      const s = 10 + tick;
      const d = new Date(2026, 0, 1, 9, 41, s);
      const ts = `09:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
      return [...l.slice(1), { ts, txt: LOG_LINES[randInt(0, LOG_LINES.length - 1)], id: l[l.length - 1].id + 1 }];
    });
    setCount((c) => c + 1);
  }, [tick]);
  return (
    <div className="panel tail">
      <div className="p-head2"><b>tail -f agents.log</b><span className="p-right cy">{count} lines</span></div>
      <div className="tail-list">
        {lines.map((l, i) => (
          <div className={'tl' + (i === lines.length - 1 ? ' new' : '') + (i === 0 ? ' fade' : '')} key={l.id}>
            <span className="ts">{l.ts}</span><span>{l.txt}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function App() {
  const build = useMemo(() => buildBrain(150000), []);
  useTick(100);
  const t = appTime();
  const phase = focusAt(t);
  return (
    <Stage background="#d9dfe0">
      <div className="app">
        <Header t={t} phase={phase} />
        <Kpis t={t} />
        <div className="main"><Cortex build={build} /></div>
        <div className="lower"><TaskIngest /><AgentChat phase={phase} /><Throughput /><AgentBars phase={phase} /><TailLog /></div>
        <div className="footer">
          <span>every task: <b>plan → act → verify</b></span>
          <span className="handle">X: <b>@your_handle</b></span>
          <span>never ships · deletes · pays without <b className="cy">your yes</b></span>
        </div>
      </div>
    </Stage>
  );
}
