// Smoke from a cigarette nobody draws on. Every moment lets go a small ring of it at the ember; the rings rise with the warm air, are carried by its eddies, and slide round his head instead of through it. What is drawn is the sheet between them: thinner where it is stretched, thicker where it is seen edge on.
// It steps along the piece's own time, 24 times a second, so a moment in the piece looks the same however it is reached.
import * as THREE from 'three';
export type Air = { at: number[]; step: number; size: number[]; data: number; into: number[] };
const RING = 16, ROWS = 88, DT = 1 / 24, FINE = 2, LINES = ROWS * FINE, WIDE = 2.8, DEEP = 1.6, SKIN = 4; const sat = (x: number) => Math.min(1, Math.max(0, x)), soft = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Waves by the thousand, from a table. */
const WAVE = Float32Array.from({ length: 4096 }, (_, i) => Math.sin(i / 2048 * Math.PI)), sine = (x: number) => WAVE[Math.round(x * 651.8986469) & 4095], cosine = (x: number) => WAVE[(Math.round(x * 651.8986469) + 1024) & 4095];
const long = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
/** It thins out sideways, but not without end. */
const spread = (x: number) => x / (1 + Math.abs(x) / 45);
export class Smoke {
  readonly mesh: THREE.Mesh; private p = new Float32Array(RING * ROWS * 3); private v = new Float32Array(RING * ROWS * 3); private n = 0; /** The row let go last. */ private top = 0; private g = NaN; private m = new THREE.Matrix4(); private into: THREE.Matrix4; private e: number[] = []; private hit = new Float32Array(4); private w = new Float32Array(3); private near = 0;
  private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute; private thin: THREE.BufferAttribute; private u = { uHere: { value: 0 }, uDay: { value: 0 } }; private raw = new Float32Array((ROWS + 1) * RING * 3); private at = new Float32Array((LINES + 1) * RING * 3); private nn = new Float32Array((LINES + 1) * RING * 3); private wide = new Float32Array((LINES + 1) * RING); private much = new Float32Array((LINES + 1) * RING);
  constructor(private air: Air, /** How far each point round his head is from it, half millimetres. */ private far: Int8Array) {
    const a = air.into; this.into = new THREE.Matrix4().set(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8], a[9], a[10], a[11], 0, 0, 0, 1);
    const n = RING * 2 * (LINES + 1), g = new THREE.BufferGeometry(), at = (name: string, k: number) => { const b = new THREE.BufferAttribute(new Float32Array(n * k), k); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, b); return b; }, ix: number[] = []; this.pos = at('position', 3); this.nor = at('normal', 3); this.thin = at('thin', 1);
    for (let k = 0; k < RING; k++) for (let i = 0; i < LINES; i++) { const o = (k * (LINES + 1) + i) * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute float thin; varying float vThin; varying vec3 vN, vV; void main(){ vec4 e=modelViewMatrix*vec4(position,1.); vThin=thin; vN=mat3(modelViewMatrix)*normal; vV=e.xyz; gl_Position=projectionMatrix*e; }',
      fragmentShader: `uniform float uHere,uDay; varying float vThin; varying vec3 vN, vV;
        void main(){ float f=abs(dot(normalize(vN+1e-5),normalize(vV))), a=1.-exp(-clamp(vThin,0.,1.)/max(f,.3)) /* at the rim of a sliver it is read from outside, where it can be less than nothing */; gl_FragColor=vec4(mix(vec3(.62,.66,.74),vec3(.2,.225,.28),uDay),min(1.,a*uHere*mix(1.,1.8,uDay)));
          #include <colorspace_fragment>
        }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12;
  }
  /** How far a point is from his head, and which way is out: into `hit`. */
  private touch(x: number, y: number, z: number) {
    const e = this.e, { at, step, size: [, ny, nz] } = this.air, nx = this.air.size[0], F = this.far, h = this.hit, a = (e[0] * x + e[4] * y + e[8] * z + e[12] - at[0]) / step, b = (e[1] * x + e[5] * y + e[9] * z + e[13] - at[1]) / step, c = (e[2] * x + e[6] * y + e[10] * z + e[14] - at[2]) / step;
    h[0] = 99; if (!(a > 0 && b > 0 && c > 0 && a < nx - 1.01 && b < ny - 1.01 && c < nz - 1.01)) return; const i = a | 0, j = b | 0, k = c | 0, u = a - i, v = b - j, w = c - k, o = (i * ny + j) * nz + k, X = ny * nz;
    const c00 = F[o] * (1 - u) + F[o + X] * u, c01 = F[o + 1] * (1 - u) + F[o + X + 1] * u, c10 = F[o + nz] * (1 - u) + F[o + X + nz] * u, c11 = F[o + nz + 1] * (1 - u) + F[o + X + nz + 1] * u, lo = c00 * (1 - w) + c01 * w, hi = c10 * (1 - w) + c11 * w;
    const gx = ((F[o + X] - F[o]) * (1 - w) + (F[o + X + 1] - F[o + 1]) * w) * (1 - v) + ((F[o + X + nz] - F[o + nz]) * (1 - w) + (F[o + X + nz + 1] - F[o + nz + 1]) * w) * v, gy = hi - lo, gz = (c01 - c00) * (1 - v) + (c11 - c10) * v, l = long(gx, gy, gz) || 1;
    h[0] = (lo * (1 - v) + hi * v) / 2; h[1] = (e[0] * gx + e[1] * gy + e[2] * gz) / l; h[2] = (e[4] * gx + e[5] * gy + e[6] * gz) / l; h[3] = (e[8] * gx + e[9] * gy + e[10] * gz) / l;
  }
  /** The air at a point: warm and rising, smooth at first, then folding; along his face where he is in the way. */
  private flow(x: number, y: number, z: number, age: number, t: number) {
    const rise = 110 + 230 * (1 - Math.exp(-age / 0.5)), A = 96 * soft(0.2, 1.7, age), B = 62 * soft(0.4, 1.9, age), D = 24 * soft(0.5, 1.9, age), Y = y - 165 * t, X = y - 235 * t, Z = y - 290 * t, k = 0.031, q = 0.07, c = 0.17, s = t * 0.35, w = this.w;
    w[0] = A * (sine(k * z + 1.3 + s) + cosine(k * Y * 0.9 + 0.4)) + B * (sine(q * z + 4 - s) + cosine(q * X + 2.1)) + D * (sine(c * z + 0.9) + cosine(c * Z + 2.7)) + 13 * sine(t * 0.7) + 9 * sine(t * 1.7 + y * 0.012); w[1] = rise + 0.45 * A * (sine(k * x + 2.2) + cosine(k * z + 5.1 + s)) + 0.45 * B * (sine(q * x + s) + cosine(q * z + 1.7)); w[2] = A * (sine(k * Y * 1.1 + 3.3) + cosine(k * x + 0.7 - s)) + B * (sine(q * X + 5.5) + cosine(q * x + 3.1)) + D * (sine(c * Z + 1.9) + cosine(c * x + 4.4)) + 11 * cosine(t * 0.6 + 1);
    this.near = 0; this.touch(x, y, z); const h = this.hit; if (h[0] > 32) return; const near = this.near = soft(32, SKIN, h[0]), full = long(w[0], w[1], w[2]); let n = w[0] * h[1] + w[1] * h[2] + w[2] * h[3];
    n *= n < 0 ? near : 0.55 * near * soft(0.75, 0.2, h[2]); w[0] -= h[1] * n; w[1] -= h[2] * n; w[2] -= h[3] * n; const now = long(w[0], w[1], w[2]) || 1, f = Math.min(2.2, Math.max(1, 0.62 * full / now)) * (1 - 0.25 * near); w[0] *= f; w[1] *= f; w[2] *= f;
  }
  private step(tip: THREE.Vector3, t: number) {
    const { p, v, w, hit } = this; for (let r = 0; r < this.n; r++) { const row = (this.top - r + ROWS) % ROWS, age = (r + 1) * DT, part = 0.75 * soft(0.1, 0.9, age); let mx = 0, my = 0, mz = 0; for (let k = 0; k < RING; k++) { const o = (row * RING + k) * 3; mx += p[o] / RING; my += p[o + 1] / RING; mz += p[o + 2] / RING; } for (let k = 0; k < RING; k++) { const o = (row * RING + k) * 3; let x = p[o] + v[o] * DT, y = p[o + 1] + v[o + 1] * DT, z = p[o + 2] + v[o + 2] * DT; this.touch(x, y, z); const d = SKIN - hit[0]; if (d > 0) { x += hit[1] * d; y += hit[2] * d; z += hit[3] * d; } p[o] = x; p[o + 1] = y; p[o + 2] = z; this.flow(x, y, z, age, t); const out = part + 5 * this.near; v[o] = w[0] + spread(x - mx) * out; v[o + 1] = w[1] + spread(y - my) * (part * 0.3 + 5 * this.near); v[o + 2] = w[2] + spread(z - mz) * out; } }
    this.top = (this.top + 1) % ROWS; this.n = Math.min(ROWS, this.n + 1); for (let k = 0; k < RING; k++) { const o = (this.top * RING + k) * 3, a = k / RING * Math.PI * 2; p[o] = tip.x + Math.cos(a) * WIDE; p[o + 1] = tip.y; p[o + 2] = tip.z + Math.sin(a) * DEEP; this.flow(p[o], p[o + 1], p[o + 2], 0, t); v[o] = w[0]; v[o + 1] = w[1]; v[o + 2] = w[2]; }
  }
  /** `head`: where the head's bone has gone, in the body's millimetres. */
  update(t: number, tip: THREE.Vector3, head: THREE.Matrix4, here: number, day: number) {
    this.u.uHere.value = here; this.u.uDay.value = day; this.e = this.m.copy(head).invert().premultiply(this.into).elements as unknown as number[]; const g = Math.floor(t / DT);
    if (!(g >= this.g && g - this.g < 24)) { this.g = g - ROWS; this.n = 0; } while (this.g < g) this.step(tip, ++this.g * DT);
    const { p, v, raw, at, nn, wide } = this, f = t - g * DT, W = RING * 3, { sin, min, max } = Math; for (let k = 0; k < RING; k++) { const a = k / RING * Math.PI * 2; raw[k * 3] = tip.x + Math.cos(a) * WIDE; raw[k * 3 + 1] = tip.y; raw[k * 3 + 2] = tip.z + sin(a) * DEEP; }
    for (let r = 0; r < ROWS; r++) { const row = (this.top - r + ROWS) % ROWS; for (let i = 0; i < W; i++) raw[(r + 1) * W + i] = p[row * W + i] + v[row * W + i] * f; }
    // a smooth curve through the rings
    for (let l = 0; l <= LINES; l++) { const r = min(ROWS - 1, l / FINE | 0), u = l / FINE - r, a = max(0, r - 1) * W, b = r * W, c = (r + 1) * W, d = min(ROWS, r + 2) * W, o = l * W, u2 = u * u, u3 = u2 * u, A = (-u3 + 2 * u2 - u) / 2, B = (3 * u3 - 5 * u2 + 2) / 2, C = (-3 * u3 + 4 * u2 + u) / 2, D = (u3 - u2) / 2; for (let i = 0; i < W; i++) at[o + i] = A * raw[a + i] + B * raw[b + i] + C * raw[c + i] + D * raw[d + i]; }
    for (let r = 0; r <= LINES; r++) for (let k = 0; k < RING; k++) { const o = (r * RING + k) * 3, a = (min(LINES, r + 1) * RING + k) * 3, b = (max(0, r - 1) * RING + k) * 3, c = (r * RING + (k + 1) % RING) * 3, d = (r * RING + (k + RING - 1) % RING) * 3, x = at[a] - at[b], y = at[a + 1] - at[b + 1], z = at[a + 2] - at[b + 2], X = at[c] - at[d], Y = at[c + 1] - at[d + 1], Z = at[c + 2] - at[d + 2], nx = y * Z - z * Y, ny = z * X - x * Z, nz = x * Y - y * X, l = long(nx, ny, nz) || 1; nn[o] = nx / l; nn[o + 1] = ny / l; nn[o + 2] = nz / l; wide[r * RING + k] = long(at[o] - at[c], at[o + 1] - at[c + 1], at[o + 2] - at[c + 2]); }
    // where it parts round him there is nothing in between
    for (let l = 0; l <= LINES; l++) for (let k = 0; k < RING; k++) { const i = l * RING + k, o = i * 3; let gone = l + FINE <= LINES && long(at[o] - at[o + FINE * W], at[o + 1] - at[o + 1 + FINE * W], at[o + 2] - at[o + 2 + FINE * W]) > 60; if (!gone) { this.touch(at[o], at[o + 1], at[o + 2]); gone = this.hit[0] < 1; } if (gone) wide[i] = wide[l * RING + (k + RING - 1) % RING] = 1e4; }
    const P = this.pos.array as Float32Array, M = this.nor.array as Float32Array, T = this.thin.array as Float32Array, TOP = 0.24, age = (r: number) => max(0, (r / FINE - 1) * DT + f) / ((ROWS - 1) * DT); let q = 0;
    const { much } = this; for (let r = 0; r <= LINES; r++) {
      const a = age(r), born = t / DT - a * (ROWS - 1), up = TOP * Math.pow(1 - min(1, a), 1.3) * soft(0, 0.03, a + 0.006) * (0.36 + 0.64 * soft(0.04, 0.3, a)), s = soft(0.02, 0.2, a);
      for (let k = 0; k < RING; k++) { const i = r * RING + k, c = k / RING * Math.PI * 2; much[i] = up * (1 + s * (0.5 * sin(3 * c + born * 0.19) * sin(2 * c - born * 0.11 + 1) + 0.35 * sin(5 * c - born * 0.07) - 0.15)) / (1 + (wide[i] + wide[r * RING + (k + RING - 1) % RING]) / 10); }
    }
    for (let k = 0; k < RING; k++) for (let r = 0; r <= LINES; r++) {
      const w = wide[r * RING + k], whole = w > 70 ? 0 : soft(70, 22, w);
      for (let e = 0; e < 2; e++) { const i = r * RING + (k + e) % RING, o = i * 3; P[q * 3] = at[o]; P[q * 3 + 1] = at[o + 1]; P[q * 3 + 2] = at[o + 2]; M[q * 3] = nn[o]; M[q * 3 + 1] = nn[o + 1]; M[q * 3 + 2] = nn[o + 2]; T[q++] = whole * much[i]; }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = this.thin.needsUpdate = true;
  }
}
