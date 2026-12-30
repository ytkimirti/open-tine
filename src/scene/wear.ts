// How the keys show what `worn` draws.
// Every key takes one of its eight key tops, mirrored or not, a little further along or not, and shows more of it or less.
import * as THREE from 'three'; import { aside } from './aside.ts'; import { ACROSS, ALONG, COLS, FRONT, TALL, WHITES, WIDE, worn } from './worn.ts';
let made: THREE.DataTexture | null = null;
/** The picture, drawn on a thread of its own while the piano is built. Nothing may be drawn with it before `drawn`. */
export const wearMap = () => { if (made) return made; const t = made = new THREE.DataTexture(null, WIDE, TALL); drawn = aside({ worn: true }).then(a => { t.image.data = a ?? worn(); t.needsUpdate = true; }); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return t; };
export let drawn: Promise<void> = Promise.resolve();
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
