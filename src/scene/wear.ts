// What years of playing leave on keys: hairlines from nails and rings, grime along the edges, fingerprints, dust where no finger wipes, a chipped corner here and there.
// It is drawn once, when the page loads, as a picture of eight unwrapped key tops (five white, three black). Every key takes one of them, mirrored or not, a little further along or not, and shows more of it or less.
import * as THREE from 'three';
export const COLS = 8, WHITES = 5, WIDE = 2048, TALL = 1024;
/** Millimetres one column stands for, across a white key and across a black one with its sides folded out, and along both: down the front as well as back along the top. */
export const ACROSS = [26, 36] as const, FRONT = 24, ALONG = 184;
const C = WIDE / COLS, R = TALL / ALONG;
/** Three pictures in one: how scratched, how dirty (on black keys: how dusty), how dulled by fingers. */
export function worn(): Uint8Array {
  const out = new Uint8Array(WIDE * TALL * 4); let seed = 71993; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, bell = () => rnd() + rnd() + rnd() - 1.5, span = (a: number, b: number) => a + (b - a) * rnd();
  for (let col = 0; col < COLS; col++) {
    const black = col >= WHITES, mm = C / ACROSS[+black], half = ACROSS[+black] / 2, end = black ? 100 : 150, side = black ? 5 : 11.4;
    /** x from the middle of the key, z from its front edge, negative down the front. */
    const dot = (ch: number, x: number, z: number, r: number, much: number, long = r) => {
      const cx = (x + half) * mm, cy = (z + FRONT) * R, rx = Math.max(0.75, r * mm), ry = Math.max(0.75, long * R), thin = Math.min(1, r * mm / 0.75) * much * 255;
      for (let j = Math.max(0, Math.floor(cy - ry)); j <= Math.min(TALL - 1, cy + ry); j++) for (let i = Math.max(0, Math.floor(cx - rx)); i <= Math.min(C - 1, cx + rx); i++) { const p = (i + 0.5 - cx) / rx, q = (j + 0.5 - cy) / ry, near = p * p + q * q; if (near < 1) { const d = Math.sqrt(near); const o = (j * WIDE + col * C + i) * 4 + ch, v = thin * Math.min(1, (1 - d) * 2); if (out[o] < v) out[o] = v; } }
    };
    const line = (ch: number, x: number, z: number, turn: number, long: number, wide: number, much: number, bend = 0) => { const n = Math.ceil(long * Math.min(Math.max(mm, R) * 1.2, 8 / wide)), fade = 0.15 + 0.3 * rnd(), skip = span(0, 40); for (let k = 0; k <= n; k++) { const f = k / n, a = turn + bend * (f - 0.5), s = (f - 0.5) * long, keen = Math.min(1, f / fade, (1 - f) / fade) * (0.65 + 0.35 * Math.sin(f * long * 0.7 + skip)); dot(ch, x + Math.sin(a) * s, z + Math.cos(a) * s, wide / 2, much * keen); } };
    // Hairlines run along the key, the way hands go in and out, most where fingers land.
    for (let k = 0; k < (black ? 80 : 95); k++) { const z = black ? span(2, 80) * rnd() ** 0.4 : 4 + 88 * rnd() ** 1.35, keen = 0.18 + 0.7 * rnd() ** 3; line(0, bell() * side * 0.85, z, bell() * 0.34, 3 + 34 * rnd() ** 2.4, span(0.07, 0.15), keen, bell() * 0.3); }
    // A few go across or lie in a bundle: a ring, a duster, a sleeve button.
    for (let k = 0; k < (black ? 7 : 12); k++) line(0, bell() * side * 0.8, span(6, 70), span(0.7, 2.4), 2 + 7 * rnd() ** 2, span(0.08, 0.16), span(0.25, 0.8), bell() * 0.7);
    for (let b = 0; b < 3; b++) { const x = bell() * side * 0.7, z = span(8, 66), a = bell() * 0.9, l = span(5, 16); for (let k = 0; k < 7; k++) line(0, x + bell() * 1.7, z + bell() * 3, a + bell() * 0.07, l * span(0.4, 1), 0.09, span(0.2, 0.6), 0.15); }
    // Nails knock against the front.
    for (let k = 0; k < (black ? 22 : 16); k++) line(0, bell() * side, -span(0.5, black ? 11 : 16), bell() * 1.3, span(0.6, black ? 2.6 : 5), span(0.07, 0.16), black ? span(0.08, 0.3) : span(0.2, 0.8), bell() * 0.8);
    // The deepest have filled with dirt.
    if (!black) for (let k = 0; k < 13; k++) { const x = bell() * side * 0.85, z = span(6, 85), a = bell() * 0.55, l = 3 + 15 * rnd() ** 1.7; line(1, x, z, a, l, 0.13, span(0.3, 0.85)); line(0, x, z, a, l, 0.16, 0.8); }
    // Fingertips: an oval with its ridges, often dragged.
    for (let k = 0; k < (black ? 5 : 7); k++) { const x = bell() * side * 0.55, z = black ? span(6, 45) : span(9, 58), a = bell() * 0.5, w = span(4, 6), l = w * span(1.2, 1.7), much = span(0.3, 0.85), pitch = span(6.2, 7.6), cx = x + bell() * 3, cz = z + span(1, 5);
      for (let j = Math.max(0, Math.floor((z - l + FRONT) * R)); j < Math.min(TALL, (z + l + FRONT) * R); j++) for (let i = Math.max(0, Math.floor((x - l + half) * mm)); i < Math.min(C, (x + l + half) * mm); i++) { const X = (i + 0.5) / mm - half - x, Z = (j + 0.5) / R - FRONT - z, u = (X * Math.cos(a) - Z * Math.sin(a)) / w, v = (X * Math.sin(a) + Z * Math.cos(a)) / l, d = u * u + v * v; if (d > 1) continue; const ridge = 0.5 + 0.5 * Math.sin(pitch * Math.sqrt((X + x - cx) ** 2 + ((Z + z - cz) * 0.8) ** 2) + 1.3 * Math.sin(X * 0.7 + k)), o = (j * WIDE + col * C + i) * 4 + 2; out[o] = Math.max(out[o], 255 * much * Math.min(1, (1 - d) * 1.8) * (0.72 + 0.28 * ridge * Math.sin(X * 1.7 + Z * 0.9 + k) ** 2)); } }
    for (let k = 0; k < 6; k++) line(2, bell() * side * 0.6, span(8, 60), bell() * 0.3, span(10, 34), span(2, 5), span(0.15, 0.4), 0.2);
    if (black) {
      // The rim has been rubbed pale where thumbs pass, and dust lies further back.
      for (const s of [-1, 1]) for (let k = 0; k < 26; k++) line(0, s * (side - 0.2 + bell() * 0.2), 34 * rnd() ** 1.6, bell() * 0.03, span(0.6, 5), span(0.15, 0.4), span(0.15, 0.6)); for (let k = 0; k < 16; k++) line(0, bell() * side, span(-1.2, 0.8), Math.PI / 2 + bell() * 0.2, span(0.4, 3), span(0.15, 0.4), span(0.15, 0.55));
      for (let k = 0; k < 150; k++) dot(1, bell() * side * 1.05, end * (1 - 0.85 * rnd() ** 1.5), 0.05 + 0.11 * rnd() ** 4, span(0.15, 0.75)); for (let k = 0; k < 3; k++) line(1, bell() * side * 0.8, span(35, 90), rnd() * 3, span(1, 2.6), 0.06, 0.6, span(-2.5, 2.5));
    } else {
      // Grime keeps to the edges and thickens towards the back.
      for (const s of [-1, 1]) for (let z = 0; z < end; z += 1.3) dot(1, s * (side + 0.12 + bell() * 0.12), z, span(0.25, 0.75), (0.28 + 0.5 * Math.min(1, z / 80)) * span(0.35, 1), 1.6); for (let x = -side; x < side; x += 0.7) dot(1, x, span(-0.7, -0.1), 0.7, 0.4 * rnd() ** 1.5, 0.45);
      for (let k = 0; k < 22; k++) dot(1, bell() * side, span(2, end), 0.08 + 0.17 * rnd() ** 3, span(0.2, 0.6)); for (let k = 0; k < 4; k++) dot(1, bell() * side, span(-18, -3), span(2, 5), span(0.05, 0.16), span(2, 5));
      // One in five has lost a splinter off its front edge, and most of those hide it, see WEAR.
      if (col === 2) for (const [x, r] of [[7.3, 0.9], [8.2, 0.65], [6.7, 0.5]] as const) { dot(1, x, 0.1, r, 0.8, r * 0.75); dot(0, x, 0.15, r * 1.15, 0.9, r); }
    }
  }
  return out;
}
let made: THREE.DataTexture | null = null;
export const wearMap = () => { if (made) return made; const t = made = new THREE.DataTexture(worn(), WIDE, TALL); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
const luck = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** Tells a key top where every point of it lies on the key unfolded, in millimetres `mm` long: across from its middle and on down its sides, back from its front edge, less than nothing down the front, and which key it is, a quarter more, or three if it is black. No keyboard is level to a hair either: each key lies a touch higher or further out than the next. */
export function mark(g: THREE.BufferGeometry, i: number, black: boolean, mm: number) {
  g.computeBoundingBox(); const b = g.boundingBox!, x = (b.min.x + b.max.x) / 2, { y, z } = b.max, P = g.attributes.position, N = g.attributes.normal, o = new Float32Array(P.count * 3), turned = (n: number) => Math.min(1, Math.max(0, (n - 0.5) / 0.35)); for (let k = 0; k < P.count; k++) { const u = (P.getX(k) - x) / mm, low = (y - P.getY(k)) / mm; o.set([u + Math.sign(u) * low * turned(Math.abs(N.getX(k))), (z - P.getZ(k)) / mm - low * turned(N.getZ(k)), i + (black ? 0.75 : 0.25)], k * 3); }
  g.setAttribute('aWear', new THREE.BufferAttribute(o, 3)); if (i) g.translate(0, luck(i, 1) * 0.3 * mm, (luck(i, 2) - 0.5) * 0.5 * mm); g.computeBoundingBox(); return g;
}
/** Looks the wear of a key up: `rub` is scratches, dirt and dullness, `cut` which way a scratch leans. */
export const WEAR = `varying vec3 vWear; uniform sampler2D uWear; vec3 rub; float cut; float luck(float i, float k){ return fract(sin(i*12.9898+k*78.233)*43758.5453); }
  void wear(){ float i=floor(vWear.z), black=step(.5,vWear.z-i); if(vWear.z<.1){ rub=vec3(0.); cut=0.; return; }
    vec2 at=vWear.xy; if(luck(i,1.)>.5) at.x=-at.x; at.y+=step(3.,at.y)*(luck(i,2.)*8.-4.)*smoothstep(3.,14.,at.y);
    float col=black>.5?${WHITES}.+floor(luck(i,3.)*${COLS - WHITES}.):mod(i*3.+floor(luck(i,3.)*2.),${WHITES}.), wide=black>.5?${ACROSS[1]}.:${ACROSS[0]}.; vec2 uv=vec2((col+clamp(at.x/wide+.5,.01,.99))/${COLS}.,clamp((at.y+${FRONT}.)/${ALONG}.,.002,.998)), dx=dFdx(vWear.xy)/vec2(wide*${COLS}.,${ALONG}.), dy=dFdy(vWear.xy)/vec2(wide*${COLS}.,${ALONG}.);
    float much=mix(.55,1.15,luck(i,4.)); rub=textureGrad(uWear,uv,dx,dy).rgb*much; cut=(textureGrad(uWear,uv+vec2(.00045,0.),dx,dy).r*much-rub.r); if(abs(at.y)<1.6&&luck(i,5.)>.3){ rub=min(rub,vec3(.3)); cut*=.3; } }`;
