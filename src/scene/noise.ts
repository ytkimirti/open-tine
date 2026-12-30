// Random patterns, looked up. A graphics card reads a texture in the time it takes for a handful of sums, and noise worked out on the spot takes a few hundred for every point.
// The lattice repeats after 64 steps, or 256 in the plane, which is further than anything here reaches at a scale where that would show.
import * as THREE from 'three';
/* s * 16807 % 2147483647, by Schrage's way: whole numbers all along, many times faster */ let s = 90210; const rnd = () => { const h = s / 127773 | 0; s = 16807 * (s - h * 127773) - 2836 * h; if (s <= 0) s += 2147483647; return s / 2147483647; }, fill = (n: number) => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = Math.round(rnd() * 255); return a; };
const solid = new THREE.Data3DTexture(fill(64 ** 3), 64, 64, 64), four = new THREE.Data3DTexture(fill(4 * 32 ** 3), 32, 32, 32), flat = new THREE.DataTexture(fill(256 ** 2), 256, 256);
for (const t of [solid, flat, four]) { t.format = t === four ? THREE.RGBAFormat : THREE.RedFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; } solid.wrapR = four.wrapR = THREE.RepeatWrapping;
/** What `VALUE` needs. */
export const LATTICE = { uSolid: { value: solid }, uFlat: { value: flat }, uFour: { value: four } };
/** `solidNoise` and `flatNoise`: a random number, 0 to 1, at every whole step and smooth in between. `solidFour`: four of them at once. */
export const VALUE = `
#ifndef LATTICE
#define LATTICE
uniform highp sampler3D uSolid; uniform highp sampler3D uFour; uniform sampler2D uFlat; float solidNoise(vec3 p){ vec3 i=floor(p), f=p-i; return textureLod(uSolid,(i+f*f*(3.-2.*f)+.5)*.015625,0.).r; } vec4 solidFour(vec3 p){ vec3 i=floor(p), f=p-i; return textureLod(uFour,(i+f*f*(3.-2.*f)+.5)*.03125,0.); } float flatNoise(vec2 p){ vec2 i=floor(p), f=p-i; return textureLod(uFlat,(i+f*f*(3.-2.*f)+.5)*.00390625,0.).r; }
#endif
`;
/** For points laid out in a spiral: `o=GOLD*o` turns by the golden angle, which spares every one of them a sine and a cosine. */
export const GOLD = '\n#define GOLD mat2(-.7373688,.6754903,-.6754903,-.7373688)\n';
