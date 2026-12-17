import * as THREE from 'three';
import { makeNoise3 } from '../../shared/noise';
import { rng } from '../../shared/util';
import { AGENTS } from './data';

/* ------------------------------------------------------------------ */
/*  Procedural point-cloud brain                                        */
/* ------------------------------------------------------------------ */

const ORCH = new THREE.Vector3(0.02, 0.08, 0.0);

/** Radius of the cerebrum surface along unit direction d (x front, y up, z lateral). */
function cerebrumRadius(x: number, y: number, z: number) {
  let r = 1;
  // overall ellipsoid proportions
  const ex = 1.0, ey = y > 0 ? 0.72 : (x > 0.3 ? 0.36 : 0.5), ez = 0.8;
  r = 1 / Math.sqrt((x * x) / (ex * ex) + (y * y) / (ey * ey) + (z * z) / (ez * ez));
  // temporal lobe: bulge down + forward on lateral sides
  const tl = Math.exp(-(((x - 0.15) / 0.45) ** 2) - (((y + 0.45) / 0.3) ** 2)) * Math.min(1, Math.abs(z) * 1.6);
  r *= 1 + 0.3 * tl;
  // under-side notch between temporal & frontal (sylvian area)
  r *= 1 - 0.12 * Math.exp(-(((x - 0.45) / 0.18) ** 2) - (((y + 0.25) / 0.2) ** 2));
  // occipital slightly pointed
  r *= 1 + 0.06 * Math.exp(-(((x + 0.95) / 0.3) ** 2));
  // longitudinal fissure along the top midline
  r *= 1 - 0.07 * Math.exp(-((z / 0.05) ** 2)) * Math.max(0, y + 0.2);
  return r;
}

export type BrainBuild = {
  positions: Float32Array; kind: Float32Array; lobe: Float32Array; rand: Float32Array; count: number;
};

export function buildBrain(total = 150000): BrainBuild {
  const R = rng(7);
  const noise = makeNoise3(11);
  const pos: number[] = [], kind: number[] = [], lobe: number[] = [], rnd: number[] = [];
  const lobeCenters = AGENTS.map((a) => new THREE.Vector3(...a.pos));
  const nearestLobe = (x: number, y: number, z: number) => {
    let best = 0, bd = 1e9;
    for (let i = 0; i < lobeCenters.length; i++) {
      const c = lobeCenters[i];
      const d = (c.x - x) ** 2 + (c.y - y) ** 2 + (Math.abs(c.z) - Math.abs(z)) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  const push = (x: number, y: number, z: number, k: number) => {
    pos.push(x, y, z); kind.push(k); lobe.push(nearestLobe(x, y, z)); rnd.push(R());
  };

  // cerebrum surface: sulci = iso-lines of a noise field over the surface
  let tries = 0;
  while (pos.length / 3 < total * 0.78 && tries < total * 6) {
    tries++;
    const u = R() * 2 - 1, th = R() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const dx = s * Math.cos(th), dy = u, dz = s * Math.sin(th);
    const r = cerebrumRadius(dx, dy, dz);
    const shell = 1 - Math.pow(R(), 3) * 0.05; // slight thickness
    const x = dx * r * shell, y = dy * r * shell, z = dz * r * shell;
    const n = noise(x * 2.05 + (z > 0 ? 0 : 9), y * 2.3, z * 2.05) + 0.1 * noise(x * 5.0, y * 5.0, z * 5.0);
    const an = Math.abs(n);
    if (an < 0.04) push(x, y, z, 1); // sulcus line (dark)
    else if (an < 0.08 && R() < 0.45) push(x, y, z, 4); // soft edge of sulcus
    else if (R() < 0.42) push(x, y, z, 0); // gyrus fill
  }
  // cerebellum (striped, lighter)
  const cb = new THREE.Vector3(-0.6, -0.5, 0);
  for (let i = 0; i < total * 0.1; i++) {
    const u = R() * 2 - 1, th = R() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const x = cb.x + s * Math.cos(th) * 0.4, y = cb.y + u * 0.24, z = cb.z + s * Math.sin(th) * 0.62;
    const stripe = Math.abs(Math.sin((y - cb.y) * 70 + Math.cos(z * 3) * 1.5));
    if (stripe > 0.93) push(x, y, z, 2);
    else if (R() < 0.25) push(x, y, z, 5);
  }
  // brainstem
  for (let i = 0; i < total * 0.025; i++) {
    const t = R(), a = R() * Math.PI * 2, rr = 0.11 * (1 - t * 0.3);
    push(-0.22 - t * 0.08 + Math.cos(a) * rr * 0.8, -0.32 - t * 0.6, Math.sin(a) * rr, 5);
  }
  // sparse interior x-ray haze
  for (let i = 0; i < total * 0.05; i++) {
    const u = R() * 2 - 1, th = R() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const dx = s * Math.cos(th), dy = u, dz = s * Math.sin(th);
    const r = cerebrumRadius(dx, dy, dz) * Math.cbrt(R()) * 0.95;
    push(dx * r, dy * r, dz * r, 3);
  }

  // shuffle so any draw-range prefix is a uniform subsample
  const count = pos.length / 3;
  const order = new Uint32Array(count);
  for (let i = 0; i < count; i++) order[i] = i;
  for (let i = count - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
  const P = new Float32Array(count * 3), K = new Float32Array(count), L = new Float32Array(count), Q = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const o = order[i];
    P[i * 3] = pos[o * 3]; P[i * 3 + 1] = pos[o * 3 + 1]; P[i * 3 + 2] = pos[o * 3 + 2];
    K[i] = kind[o]; L[i] = lobe[o]; Q[i] = rnd[o];
  }
  return { positions: P, kind: K, lobe: L, rand: Q, count };
}

function brainGeometry(b: BrainBuild) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
  g.setAttribute('aKind', new THREE.BufferAttribute(b.kind, 1));
  g.setAttribute('aLobe', new THREE.BufferAttribute(b.lobe, 1));
  g.setAttribute('aRand', new THREE.BufferAttribute(b.rand, 1));
  return g;
}

const VERT = /* glsl */ `
  attribute float aKind; attribute float aLobe; attribute float aRand;
  uniform float uActive[6]; uniform float uConsensus; uniform float uPR; uniform float uSize;
  uniform float uSweep; uniform float uTime; uniform float uDark;
  uniform vec2 uMouse; uniform float uLens; uniform float uAspect;
  varying vec4 vCol;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // cursor "x-ray lens": points near the pointer are magnified outward and lit cyan
    vec2 ndc = gl_Position.xy / gl_Position.w;
    vec2 dm = (ndc - uMouse) * vec2(uAspect, 1.0);
    float lens = uLens * smoothstep(0.34, 0.0, length(dm));
    gl_Position.xy += (ndc - uMouse) * 0.22 * lens * gl_Position.w;
    vec3 nrm = normalize(normalMatrix * normalize(position * vec3(1.0, 1.35, 1.25)));
    float rim = 1.0 - abs(dot(nrm, normalize(-mv.xyz)));
    rim = smoothstep(0.72, 0.98, rim) * step(aKind, 1.5) * step(-0.5, -abs(aKind - 0.5) + 1.0);
    int li = int(aLobe + 0.5);
    float act = 0.0;
    for (int i = 0; i < 6; i++) { if (i == li) act = uActive[i]; }
    // lobe highlight is strongest on sulci and fades with a little noise
    act = max(act * (0.55 + 0.45 * step(0.35, aRand)), uConsensus * (0.75 + 0.25 * aRand));
    vec3 ink = vec3(0.07, 0.11, 0.13);
    vec3 grey = vec3(0.42, 0.47, 0.49);
    vec3 cyanInk = vec3(0.06, 0.50, 0.58);
    vec3 cyan = vec3(0.22, 0.68, 0.76);
    vec3 c; float a; float s;
    if (aKind < 0.5)      { c = mix(vec3(0.55,0.6,0.62), cyan, act); a = 0.2; s = 1.0; }   // gyrus fill
    else if (aKind < 1.5) { c = mix(ink, cyanInk, act);   a = 0.62; s = 1.25; }  // sulcus
    else if (aKind < 2.5) { c = mix(vec3(0.35,0.4,0.42), cyan, act * 0.4); a = 0.35; s = 1.0; } // cerebellum stripes
    else if (aKind < 3.5) { c = mix(grey, cyan, act);     a = 0.12; s = 1.0; }   // interior haze
    else if (aKind < 4.5) { c = mix(vec3(0.25,0.3,0.32), cyanInk, act); a = 0.45; s = 1.1; }
    else                  { c = vec3(0.5, 0.55, 0.57);    a = 0.24; s = 1.0; }   // cerebellum fill / stem
    if (uDark > 0.5) { // slice views: dense dark rendering
      c = mix(vec3(0.10, 0.22, 0.26), vec3(0.18, 0.62, 0.72), act);
      if (aKind > 0.5 && aKind < 1.5) c = mix(vec3(0.03,0.07,0.09), vec3(0.1,0.45,0.55), act);
      a = aKind > 4.5 ? 0.25 : 0.55;
    }
    // glassy silhouette: surface points seen edge-on get darker & denser
    if (uDark < 0.5 && aKind < 1.5) { c = mix(c, mix(ink, cyanInk, act), rim * 0.85); a = mix(a, 0.75, rim); s *= 1.0 + rim * 0.3; }
    if (aKind < 0.5) a *= 1.0 + 1.3 * act;
    // x-ray sweep gap
    float gap = smoothstep(0.012, 0.03, abs(position.x - uSweep));
    a *= mix(0.0, 1.0, gap);
    a *= 1.0 + 0.6 * act;
    // subtle shimmer so the cloud feels alive
    a *= 0.86 + 0.14 * sin(uTime * 1.7 + aRand * 43.0);
    if (uDark < 0.5) {
      c = mix(c, aKind > 0.5 && aKind < 1.5 ? vec3(0.03, 0.42, 0.5) : vec3(0.2, 0.72, 0.82), lens * 0.85);
      a = min(1.0, a * (1.0 + lens * 1.6)); s *= 1.0 + lens * 0.6;
    }
    vCol = vec4(c, a);
    gl_PointSize = uSize * s * uPR * (3.2 / -mv.z);
  }
`;
const FRAG = /* glsl */ `
  varying vec4 vCol;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = dot(d, d);
    if (r > 0.25) discard;
    gl_FragColor = vec4(vCol.rgb, vCol.a * smoothstep(0.25, 0.12, r));
  }
`;

function brainMaterial(dark: boolean, pr: number, size: number) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: false,
    uniforms: {
      uActive: { value: [0, 0, 0, 0, 0, 0] }, uConsensus: { value: 0 }, uPR: { value: pr }, uSize: { value: size },
      uSweep: { value: 9 }, uTime: { value: 0 }, uDark: { value: dark ? 1 : 0 },
      uMouse: { value: new THREE.Vector2(9, 9) }, uLens: { value: 0 }, uAspect: { value: 1 },
    },
  });
}

/* ------------------------------------------------------------------ */
/*  Tracts (fibre bundles from orchestrator to each lobe agent)        */
/* ------------------------------------------------------------------ */
function tractCurve(i: number) {
  const end = new THREE.Vector3(...AGENTS[i].pos);
  const mid = ORCH.clone().lerp(end, 0.5);
  mid.multiplyScalar(1.25).add(new THREE.Vector3(0, 0.18, 0));
  return new THREE.QuadraticBezierCurve3(ORCH.clone(), mid, end);
}

function buildTracts() {
  const R = rng(3);
  const group = new THREE.Group();
  const bundles: { pts: THREE.Points; line: THREE.Line; mat: THREE.ShaderMaterial; lmat: THREE.LineBasicMaterial }[] = [];
  for (let i = 0; i < AGENTS.length; i++) {
    const curve = tractCurve(i);
    const N = 2600;
    const P = new Float32Array(N * 3), T = new Float32Array(N);
    const tmp = new THREE.Vector3();
    for (let k = 0; k < N; k++) {
      const t = R();
      curve.getPoint(t, tmp);
      const spread = 0.012 + 0.05 * Math.sin(Math.PI * t) * Math.sqrt(R());
      const a = R() * Math.PI * 2, b = R() * Math.PI;
      P[k * 3] = tmp.x + Math.cos(a) * Math.sin(b) * spread;
      P[k * 3 + 1] = tmp.y + Math.cos(b) * spread;
      P[k * 3 + 2] = tmp.z + Math.sin(a) * Math.sin(b) * spread;
      T[k] = t;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('aT', new THREE.BufferAttribute(T, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uPR: { value: 1 } },
      vertexShader: `attribute float aT; uniform float uOn; uniform float uTime; uniform float uPR; varying float vA; varying float vT;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
        float pulse = 0.6 + 0.4*sin(aT*24.0 - uTime*6.0);
        vA = uOn * pulse; vT = aT; gl_PointSize = 1.6*uPR*(3.2/-mv.z); }`,
      fragmentShader: `varying float vA; varying float vT; void main(){ vec2 d=gl_PointCoord-.5; if(dot(d,d)>.25) discard;
        gl_FragColor = vec4(0.16,0.64,0.74, vA*0.55); }`,
    });
    const pts = new THREE.Points(g, mat);
    const lg = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
    const lmat = new THREE.LineBasicMaterial({ color: 0x1b2a2e, transparent: true, opacity: 0.35, depthTest: false });
    const line = new THREE.Line(lg, lmat);
    group.add(line, pts);
    bundles.push({ pts, line, mat, lmat });
  }
  return { group, bundles };
}

/* ------------------------------------------------------------------ */
/*  Main scene                                                          */
/* ------------------------------------------------------------------ */
export type FrameInfo = { screen: { x: number; y: number; front: boolean }[]; orch: { x: number; y: number }; az: number; el: number; zoom: number };

export class BrainScene {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera: THREE.PerspectiveCamera;
  brain: THREE.Points; mat: THREE.ShaderMaterial; tracts: ReturnType<typeof buildTracts>;
  nodes: THREE.Points; w: number; h: number;
  active = new Float32Array(6); target = new Float32Array(6); consensus = 0; consensusTarget = 0;
  sweep = 9;
  // interactive camera state
  az = NaN; azVel = 0; elOff = 0; elVel = 0; zoomMul = 1; zoomTarget = 1; auto = 1; idle = 99;
  par = new THREE.Vector2();

  constructor(canvas: HTMLCanvasElement, w: number, h: number, build: BrainBuild) {
    this.w = w; this.h = h;
    const pr = Math.min(2, window.devicePixelRatio || 1);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera = new THREE.PerspectiveCamera(28, w / h, 0.1, 50);
    this.mat = brainMaterial(false, pr, 2.1);
    this.brain = new THREE.Points(brainGeometry(build), this.mat);
    this.scene.add(this.brain);
    this.tracts = buildTracts();
    this.tracts.bundles.forEach((b) => (b.mat.uniforms.uPR.value = pr));
    this.scene.add(this.tracts.group);
    // node dots
    const np = new Float32Array([...AGENTS.flatMap((a) => a.pos), ORCH.x, ORCH.y, ORCH.z]);
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.BufferAttribute(np, 3));
    this.nodes = new THREE.Points(ng, new THREE.PointsMaterial({ color: 0x0d1416, size: 7 * pr, sizeAttenuation: false, depthTest: false, transparent: true }));
    this.scene.add(this.nodes);
  }

  resize(w: number, h: number) {
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the whole brain in frame on tall/narrow viewports
    this.camera.fov = w / h < 1.1 ? 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(14)) * 1.1 / (w / h))) : 28;
    this.camera.updateProjectionMatrix();
    this.mat.uniforms.uAspect.value = w / h;
  }

  /** Pointer input: drag deltas in px, wheel delta, hover position in NDC. */
  input(dt: number, ptr: { dx: number; dy: number; wheel: number; down: boolean; nx: number; ny: number; sx: number; sy: number; hover: number; inside: boolean }) {
    if (ptr.down) {
      const vx = ptr.dx * 0.32 / Math.max(dt, 1 / 120), vy = ptr.dy * 0.2 / Math.max(dt, 1 / 120);
      this.azVel = this.azVel * 0.5 + -vx * 0.5; this.elVel = this.elVel * 0.5 + vy * 0.5;
      this.idle = 0;
    } else this.idle += dt;
    this.az += -ptr.dx * 0.32; this.elOff += ptr.dy * 0.2;
    ptr.dx = 0; ptr.dy = 0;
    if (ptr.wheel) { this.zoomTarget = THREE.MathUtils.clamp(this.zoomTarget * Math.exp(-ptr.wheel * 0.0006), 0.75, 2.2); ptr.wheel = 0; this.idle = Math.min(this.idle, 1); }
    // inertia after release
    if (!ptr.down) { this.az += this.azVel * dt; this.elOff += this.elVel * dt; this.azVel *= Math.exp(-dt * 3); this.elVel *= Math.exp(-dt * 3); }
    this.elOff = THREE.MathUtils.clamp(this.elOff, -35, 50);
    // auto-orbit pauses while the user is steering, then eases back in
    const want = ptr.down || this.idle < 1.5 ? 0 : 1;
    this.auto += (want - this.auto) * (1 - Math.exp(-dt * 1.2));
    // when idle, slowly let elevation drift home
    if (this.idle > 4) this.elOff *= Math.exp(-dt * 0.25);
    this.par.set(ptr.sx * ptr.hover, ptr.sy * ptr.hover);
    const u = this.mat.uniforms;
    u.uMouse.value.set(ptr.nx, ptr.ny);
    u.uLens.value = ptr.down ? u.uLens.value * Math.exp(-dt * 8) : ptr.hover;
  }

  resetView() { this.azVel = 0; this.elVel = 0; this.elOff = 0; this.zoomTarget = 1; }

  setActive(i: number, consensus: boolean) {
    this.target.fill(0);
    if (i >= 0) this.target[i] = 1;
    this.consensusTarget = consensus ? 1 : 0;
  }

  frame(t: number, dt: number): FrameInfo {
    const k = 1 - Math.exp(-dt * 3.2);
    for (let i = 0; i < 6; i++) this.active[i] += (this.target[i] - this.active[i]) * k;
    this.consensus += (this.consensusTarget - this.consensus) * (1 - Math.exp(-dt * 1.6));
    const u = this.mat.uniforms;
    u.uActive.value = Array.from(this.active);
    u.uConsensus.value = this.consensus;
    u.uTime.value = t;
    // x-ray sweep every ~10 s
    const st = ((((t - 7.5) % 10.5) + 10.5) % 10.5) / 2.6; // sweeps at ≈7.5 s and ≈18 s like the video
    this.sweep = st < 1 ? -1.1 + st * 2.2 : 9;
    u.uSweep.value = this.sweep;
    this.tracts.bundles.forEach((b, i) => {
      const on = Math.max(this.active[i], this.consensus);
      b.mat.uniforms.uOn.value = on; b.mat.uniforms.uTime.value = t;
      b.lmat.opacity = 0.3 + 0.3 * on;
      b.lmat.color.setRGB(0.1 + on * 0.05, 0.16 + on * 0.45, 0.18 + on * 0.5);
    });

    // camera orbit: ≈18°/s azimuth (video readout), gentle elevation + zoom breathing, plus user steering
    if (Number.isNaN(this.az)) this.az = 53 + t * 18.1;
    this.az += 18.1 * dt * this.auto;
    this.zoomMul += (this.zoomTarget - this.zoomMul) * (1 - Math.exp(-dt * 6));
    const az = this.az + this.par.x * 8;
    const el = THREE.MathUtils.clamp(13 + 5.5 * Math.sin(t * 0.33 + 0.4) * this.auto + this.elOff + this.par.y * 5, -40, 70);
    const zoom = (1.03 + 0.08 * Math.sin(t * 0.23 + 1.2) * this.auto) * this.zoomMul;
    const dist = 4.3 / zoom; // brain fills ~85 % of the hero height
    const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
    // az 90° = viewing the right hemisphere side-on with the frontal lobe to the right (matches the readout in the video)
    this.camera.position.set(Math.cos(a) * Math.cos(e) * dist, Math.sin(e) * dist + 0.05, Math.sin(a) * Math.cos(e) * dist);
    this.camera.lookAt(0.0, 0.0, 0);
    this.renderer.render(this.scene, this.camera);

    const v = new THREE.Vector3();
    const proj = (p: THREE.Vector3) => {
      v.copy(p).project(this.camera);
      return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h };
    };
    const camDir = this.camera.position.clone().normalize();
    const screen = AGENTS.map((ag) => {
      const p = new THREE.Vector3(...ag.pos);
      const s = proj(p);
      return { ...s, front: p.dot(camDir) > 0 };
    });
    return { screen, orch: proj(ORCH), az: ((az % 360) + 360) % 360, el, zoom };
  }
}

/** Small dark orthographic-ish views (axial / coronal / sagittal). */
export class SliceView {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera: THREE.PerspectiveCamera;
  mat: THREE.ShaderMaterial; slab: THREE.Mesh; axis: 'axial' | 'coronal' | 'sagittal';
  constructor(canvas: HTMLCanvasElement, w: number, h: number, build: BrainBuild, axis: 'axial' | 'coronal' | 'sagittal') {
    this.axis = axis;
    const pr = Math.min(2, window.devicePixelRatio || 1);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera = new THREE.PerspectiveCamera(24, w / h, 0.1, 50);
    this.mat = brainMaterial(true, pr, 2.4);
    const g = brainGeometry(build);
    g.setDrawRange(0, Math.floor(build.count * 0.32)); // subsample: slices are small
    this.scene.add(new THREE.Points(g, this.mat));
    const slabGeo = new THREE.BoxGeometry(0.1, 1.5, 0.22);
    this.slab = new THREE.Mesh(slabGeo, new THREE.MeshBasicMaterial({ color: 0x35c3d6, transparent: true, opacity: 0.32, depthTest: false, blending: THREE.AdditiveBlending }));
    this.scene.add(this.slab);
  }
  resize(w: number, h: number) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  frame(t: number, active: Float32Array, consensus: number) {
    this.mat.uniforms.uActive.value = Array.from(active);
    this.mat.uniforms.uConsensus.value = consensus;
    const wob = Math.sin(t * 0.4) * 0.25;
    const d = 5.2;
    if (this.axis === 'axial') { this.camera.position.set(Math.sin(wob) * 0.6, d, 0.9); this.camera.up.set(1, 0, 0); }
    else if (this.axis === 'coronal') { this.camera.position.set(d, 0.9, Math.sin(wob) * 1.2); this.camera.up.set(0, 1, 0); }
    else { this.camera.position.set(Math.sin(wob) * 1.0, 0.7, d); this.camera.up.set(0, 1, 0); }
    this.camera.lookAt(0, -0.05, 0);
    const off = Math.sin(t * 0.5 + (this.axis === 'axial' ? 0 : this.axis === 'coronal' ? 2 : 4)) * 0.12;
    // a narrow vertical beam of cyan through the active slab, as in the reference
    if (this.axis === 'axial') { this.slab.position.set(off, 0, 0); this.slab.rotation.set(0, 0, 0); this.slab.scale.set(1, 1, 6); }
    if (this.axis === 'coronal') { this.slab.position.set(0, 0.1, off); this.slab.rotation.set(0, 0, 0); }
    if (this.axis === 'sagittal') { this.slab.position.set(0.12 + off, 0.15, 0); this.slab.rotation.set(0, 0, 0); }
    this.renderer.render(this.scene, this.camera);
  }
}
