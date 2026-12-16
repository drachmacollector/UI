import * as THREE from 'three';
import { rng } from '../../shared/util';
import { makeNoise3 } from '../../shared/noise';

/**
 * "Connectome" torus: ~1500 woven strands wrapped around a torus, short radial
 * spikes on the outer rim, a travelling amber band, a few red event dots.
 * Additive blending on near-black gives the glowing filament look of the reference.
 */
const R_MAJOR = 1.0, R_MINOR = 1.0;
/** tube radius varies around the ring: thick on the left, thin on the right → crescent-shaped hole. */
const tube = (u: number) => 0.1 + 0.55 * Math.pow((1 - Math.cos(u)) / 2, 1.4);

export class TorusScene {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera: THREE.PerspectiveCamera;
  group = new THREE.Group(); strandMat: THREE.ShaderMaterial; spikeMat: THREE.ShaderMaterial; w: number; h: number;
  dots: THREE.Points;
  constructor(canvas: HTMLCanvasElement, w: number, h: number) {
    this.w = w; this.h = h;
    const pr = Math.min(2, window.devicePixelRatio || 1);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.renderer.setClearColor(0x05070c, 1);
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 50);
    this.camera.position.set(0, 0, 3.55);

    const R = rng(21);
    const noise = makeNoise3(5);
    // ---- strands
    const STRANDS = 1500, SEG = 90; // (+ chords share the same buffers)
    const pos = new Float32Array((STRANDS * SEG + 260 * 40) * 2 * 3);
    const col = new Float32Array((STRANDS * SEG + 260 * 40) * 2 * 3);
    const alp = new Float32Array((STRANDS * SEG + 260 * 40) * 2);
    const ang = new Float32Array((STRANDS * SEG + 260 * 40) * 2);
    const palette = [
      [0.85, 0.9, 1.0], [0.85, 0.9, 1.0], [0.8, 0.88, 1.0], [0.6, 0.75, 1.0], [0.45, 0.85, 0.85], [0.7, 0.62, 1.0], [0.95, 0.95, 0.95],
    ];
    let o = 0;
    const p = (u: number, v: number, rr0: number) => {
      const rr = rr0 * tube(u);
      const x = (R_MAJOR + rr * Math.cos(v)) * Math.cos(u);
      const y = (R_MAJOR + rr * Math.cos(v)) * Math.sin(u);
      const z = rr * Math.sin(v);
      return [x, y, z];
    };
    for (let s = 0; s < STRANDS; s++) {
      const u0 = R() * Math.PI * 2;
      const span = (0.4 + R() * 1.6) * Math.PI; // strands are long arcs
      const v0 = R() * Math.PI * 2;
      const wind = (R() - 0.5) * 3.2; // how fast the strand winds around the tube
      const rr = R_MINOR * (0.75 + 0.45 * Math.pow(R(), 0.6));
      const c = palette[Math.floor(R() * palette.length)];
      const a = 0.07 + 0.2 * Math.pow(R(), 2.2);
      let prev = null as null | number[];
      let prevU = 0;
      for (let k = 0; k <= SEG; k++) {
        const t = k / SEG;
        const u = u0 + span * t;
        const v = v0 + wind * span * t + 0.4 * noise(Math.cos(u) * 2, Math.sin(u) * 2, s * 0.37);
        const r2 = rr * (1 + 0.18 * noise(u * 1.5, v, s * 0.11));
        const q = p(u, v, r2);
        if (prev) {
          const fade = Math.sin(Math.PI * t);
          for (const [pt, uu] of [[prev, prevU], [q, u]] as const) {
            pos[o * 3] = pt[0]; pos[o * 3 + 1] = pt[1]; pos[o * 3 + 2] = pt[2];
            col[o * 3] = c[0]; col[o * 3 + 1] = c[1]; col[o * 3 + 2] = c[2];
            alp[o] = a * (0.35 + 0.65 * fade); ang[o] = uu as number; o++;
          }
        }
        prev = q; prevU = u;
      }
    }
    // chords: faint strands that cut across the hole (gives the hazy, woven interior)
    for (let s = 0; s < 260; s++) {
      const u0 = R() * Math.PI * 2, u1 = u0 + Math.PI * (0.55 + R() * 0.8);
      const z0 = (R() - 0.5) * 0.5, bulge = (R() - 0.5) * 0.9;
      const c = palette[Math.floor(R() * palette.length)];
      const a = 0.03 + 0.07 * R();
      let prev: number[] | null = null;
      const CS = 40;
      for (let k = 0; k <= CS && o < alp.length - 2; k++) {
        const t = k / CS;
        const u = u0 + (u1 - u0) * t;
        const rr = R_MAJOR * (1 - 0.75 * Math.sin(Math.PI * t));
        const q = [Math.cos(u) * rr, Math.sin(u) * rr, z0 + bulge * Math.sin(Math.PI * t)];
        if (prev) for (const pt of [prev, q]) { pos.set(pt, o * 3); col.set(c, o * 3); alp[o] = a; ang[o] = u; o++; }
        prev = q;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, o * 3), 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(col.subarray(0, o * 3), 3));
    g.setAttribute('aA', new THREE.BufferAttribute(alp.subarray(0, o), 1));
    g.setAttribute('aU', new THREE.BufferAttribute(ang.subarray(0, o), 1));
    const common = {
      uniforms: { uTime: { value: 0 }, uSweep: { value: 0 }, uTeal: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    };
    this.strandMat = new THREE.ShaderMaterial({
      ...common,
      vertexShader: /* glsl */ `
        attribute vec3 aCol; attribute float aA; attribute float aU;
        uniform float uSweep; uniform float uTeal; varying vec3 vC; varying float vA;
        void main(){
          vec4 w = modelMatrix * vec4(position,1.);
          gl_Position = projectionMatrix * viewMatrix * w;
          // amber band anchored around the bottom-left of the ring in screen space, drifting with uSweep
          float ang = atan(w.y, w.x + 0.1);
          float rad = length(w.xy - vec2(-0.1, 0.0)) * 1.25;
          float d = abs(mod(ang - uSweep + 3.14159, 6.28318) - 3.14159);
          float amber = smoothstep(0.75, 0.1, d);
          float d2 = abs(mod(ang - (uSweep + 2.6) + 3.14159, 6.28318) - 3.14159);
          float amber2 = smoothstep(0.4, 0.0, d2) * 0.6;
          float tealB = smoothstep(0.7, 0.0, abs(mod(ang - (uSweep - 0.5) + 3.14159, 6.28318) - 3.14159)) * uTeal * smoothstep(0.5, 0.9, rad);
          amber *= smoothstep(0.55, 0.95, rad); amber2 *= smoothstep(0.55, 0.95, rad);
          vec3 c = mix(aCol, vec3(1.0, 0.72, 0.22), max(amber, amber2) * 0.92);
          c = mix(c, vec3(0.25, 0.9, 0.85), tealB * 0.8);
          vC = c; vA = aA * (1.0 + max(amber, amber2) * 0.9);
        }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ gl_FragColor = vec4(vC * vA, 1.0); }`,
    });
    this.group.add(new THREE.LineSegments(g, this.strandMat));

    // ---- spikes (hair) on the outer rim
    const SP = 900;
    const sp = new Float32Array(SP * 2 * 3), sa = new Float32Array(SP * 2), su = new Float32Array(SP * 2);
    const tips = new Float32Array(SP * 3);
    for (let i = 0; i < SP; i++) {
      const u = R() * Math.PI * 2, v = (R() - 0.5) * 2.2; // mostly the outside of the tube
      const base = p(u, v, R_MINOR * 1.03);
      const len = 0.04 + Math.pow(R(), 2.2) * 0.36;
      const n = [Math.cos(v) * Math.cos(u), Math.cos(v) * Math.sin(u), Math.sin(v)];
      const tip = [base[0] + n[0] * len, base[1] + n[1] * len, base[2] + n[2] * len];
      sp.set(base, i * 6); sp.set(tip, i * 6 + 3);
      sa[i * 2] = 0.5; sa[i * 2 + 1] = 0.05; su[i * 2] = su[i * 2 + 1] = u;
      tips.set(tip, i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    sg.setAttribute('aA', new THREE.BufferAttribute(sa, 1));
    sg.setAttribute('aU', new THREE.BufferAttribute(su, 1));
    sg.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(SP * 2 * 3).fill(0.9), 3));
    this.spikeMat = new THREE.ShaderMaterial({ ...common, uniforms: this.strandMat.uniforms, vertexShader: this.strandMat.vertexShader, fragmentShader: this.strandMat.fragmentShader });
    this.group.add(new THREE.LineSegments(sg, this.spikeMat));
    // tip dots + red event dots
    const tg = new THREE.BufferGeometry();
    const dotPos: number[] = Array.from(tips);
    const dotCol: number[] = [];
    for (let i = 0; i < SP; i++) dotCol.push(0.8, 0.85, 0.95);
    for (let i = 0; i < 9; i++) { const q = p(R() * 6.28, R() * 6.28, R_MINOR * 0.6); dotPos.push(...q); dotCol.push(1, 0.25, 0.45); }
    tg.setAttribute('position', new THREE.Float32BufferAttribute(dotPos, 3));
    tg.setAttribute('color', new THREE.Float32BufferAttribute(dotCol, 3));
    this.dots = new THREE.Points(tg, new THREE.PointsMaterial({ size: 2.2 * pr, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthTest: false }));
    this.group.add(this.dots);

    const hz = document.createElement('canvas'); hz.width = hz.height = 128;
    const hc = hz.getContext('2d')!; const gr = hc.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(90,130,210,0.5)'); gr.addColorStop(0.6, 'rgba(60,90,170,0.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    hc.fillStyle = gr; hc.fillRect(0, 0, 128, 128);
    const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hz), transparent: true, blending: THREE.AdditiveBlending, depthTest: false }));
    haze.scale.set(1.5, 2.3, 1); haze.position.set(0.42, 0, 0.2);
    // tilt so the ring reads as a tall ellipse with the hole offset to the right
    this.group.rotation.set(0.1, 0.5, 0);
    const holder = new THREE.Group();
    holder.add(haze, this.group);
    holder.position.set(-0.02, 0.0, 0);
    holder.rotation.z = -0.16;
    holder.scale.set(0.66, 0.88, 0.75);
    this.scene.add(holder);
  }
  frame(t: number) {
    // slow spin about the torus' own axis; amber band drifts the opposite way
    this.group.rotation.z = Math.sin(t * 0.15) * 0.12; // gentle sway; the thick side stays left like the reference
    // amber band travels clockwise around the rim (≈ -12°/s): bottom-left @3 s → left @8 s → top @14 s
    this.strandMat.uniforms.uSweep.value = THREE.MathUtils.degToRad(225 - 12 * (t - 3));
    this.strandMat.uniforms.uTeal.value = 0.35 + 0.65 * Math.max(0, Math.sin((t - 5.5) * 0.45)); // teal bursts ≈8 s and ≈22 s
    this.strandMat.uniforms.uTime.value = t;
    this.renderer.render(this.scene, this.camera);
    return { spin: (109.5 + t * 6.9) % 360 };
  }
}
