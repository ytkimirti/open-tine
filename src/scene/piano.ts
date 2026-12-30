// Assembles the instrument and poses every moving part from the playing state.
import * as THREE from 'three'; import { whole } from './slices.ts'; import { batched } from './coarse.ts'; import { blacks, keyboard, topsOf } from '../string/keyboard.ts';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tines, KEYS, LOW, zoneOf, setting } from '../audio/engine.ts';
import { ZONES } from '../palette.ts';
import * as G from './parts.ts';
import { K, Y, Z, slot, PIVOT, HALF, root, tip } from './parts.ts';
import type { Motion } from './motion.ts'; import type { Sung } from './playing.ts'; import { extruded, felt as woollen, ply, wood } from './materials.ts'; import { hollow, sunk } from './hollow.ts'; import { mark } from './wear.ts'; import { armWidth, shelf, solids, strap as strapAt, type Part } from './solo.ts';

export type Pose = { press: Float32Array; hammer: Float32Array; damp: Float32Array; glow: Float32Array; pedal: number; motion: Motion; /** How far the solo key's hammer tip is squeezed, world units. */ squash?: number; /** The hammer's height is already the real one, not the player's 0 to 1. */ exact?: boolean; /** The colours of the keys a song has down. Without it, a key that goes down takes on the colour of its zone. */ sung?: Sung };
export const FINISHES = { smoke: 'Smoked acrylic', black: 'Black vinyl', champagne: 'Champagne sparkle', red: 'Red sparkle', blue: 'Blue sparkle', green: 'Green sparkle' } as const;
export type Finish = keyof typeof FINISHES;
const SPARK: Record<string, [number, number]> = { champagne: [0xb8955a, 0xffe6a8], red: [0x8e1220, 0xff8a7a], blue: [0x123a78, 0x9cc8ff], green: [0x0f5a48, 0xa6ffd8] };
const zoneColor = ZONES.map(c => new THREE.Color(c));

/** Pebbled vinyl, as a tiling bump map. */
export function tolex() {
  const n = 256, d = new Uint8Array(n * n * 4), pts: number[][] = []; let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) pts.push([r() * n, r() * n]);
  const cell = 16, grid = Array.from({ length: cell * cell }, () => [] as number[][]); for (const p of pts) grid[Math.floor(p[1] / 16) * cell + Math.floor(p[0] / 16)].push(p);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = 1e9, b = 1e9; const cx = x >> 4, cy = y >> 4;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const p of grid[((cy + j + cell) % cell) * cell + (cx + i + cell) % cell]) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); if (dx > n / 2) dx = n - dx; if (dy > n / 2) dy = n - dy; const q = dx * dx + dy * dy; if (q < a) { b = a; a = q; } else if (q < b) b = q; }
    const v = Math.min(255, 60 + (Math.sqrt(b) - Math.sqrt(a)) * 46), o = (y * n + x) * 4; d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.9, 0.9); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
function sparkle(base: number, glint: number) {
  const m = new THREE.MeshPhysicalMaterial({ color: base, metalness: 0.55, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.06 });
  m.onBeforeCompile = s => {
    s.uniforms.uGlint = { value: new THREE.Color(glint) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; uniform vec3 uGlint; vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float px = fwidth(vObj.x)+fwidth(vObj.y)+fwidth(vObj.z);
        for (int o=0;o<2;o++){ float sc = o==0?26.:47.; vec3 c=floor(vObj*sc), h=h3(c+float(o)*17.), f=fract(vObj*sc)-.5; float d=length(f-(h-.5)*.6);
          float tw=pow(abs(dot(normalize(h-.5), normalize(vViewPosition))), 14.); totalEmissiveRadiance += uGlint*smoothstep(.34,.1,d)*(tw*2.6+.05)*clamp(1.4-px*sc*.6,0.,1.); }`);
  };
  return m;
}

export function* building() {
  const all = new THREE.Group();
  const grp = () => { const g = new THREE.Group(); all.add(g); return g; };
  const caseG = grp(), legsG = grp(), keysG = grp(), hammersG = grp(), dampersG = grp(), harpG = grp(), coverG = grp(), nameG = grp(), slabG = grp();
  const bump = tolex(); bump.repeat.set(2.1, 2.1); const S = THREE.MeshStandardMaterial, D = THREE.DoubleSide;
  const mat = {
    tolex: new S({ color: 0x151416, roughness: 0.56, bumpMap: bump, bumpScale: 0.95 }),
    black: new S({ color: 0x121113, roughness: 0.45, metalness: 0.1 }),
    chrome: new S({ color: 0xe9ecf0, roughness: 0.09, metalness: 1 }),
    alu: extruded(0xbfc3c9, 0.4), aluLong: extruded(0x7d8187, 0.5, 'z'), aluSoft: extruded(0xb4b8bf, 0.34, 'x', D),
    steel: new S({ color: 0xe6e8ec, roughness: 0.22, metalness: 1 }),
    // Spruce keys, with beech and maple where pins and screws have to hold. The rails' grain runs across the keyboard.
    wood: wood('spruce', 0xeed9b0, 0xb98a55, 0.0175), frame: wood('pine', 0xdfc294, 0xa87a48, 0.034, 'z', 0.6), beech: wood('beech', 0xd9b083, 0xae7a4b, 0.021, 'x', 0.55), button: wood('button', 0xd9b083, 0xae7a4b, 0.021, 'z', 0.55), maple: wood('maple', 0xe4c89c, 0xc19a6b, 0.0165, 'x', 0.42), ply: ply(),
    ivory: new S({ color: 0xc9bfaa, roughness: 0.46, envMapIntensity: 0.55 }),
    ebony: new S({ color: 0x141315, roughness: 0.32 }),
    plastic: new S({ color: 0xe9e2d0, roughness: 0.42 }),
    felt: woollen(0x8f1d23, 2.4), greenFelt: woollen(0x2a6b4f, 2.4), grey: woollen(0xd6d0c2, 2.4), card: new S({ color: 0x5d8a86, roughness: 0.9 }), nylon: new S({ color: 0xf1efe6, roughness: 0.4 }),
    rubber: new S({ color: 0xffffff, roughness: 0.58 }), copper: new S({ color: 0xffffff, roughness: 0.36, metalness: 0.7 }),
    leather: new S({ color: 0xc9a877, roughness: 0.9 }), dark: new S({ color: 0x241f20, roughness: 0.6 }),
    smoke: new THREE.MeshPhysicalMaterial({ color: 0x2a2326, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.FrontSide, depthWrite: false }),
  };
  yield;
  const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; };
  const inst = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, n = KEYS, shadow = true) => { const o = new THREE.InstancedMesh(geo, m, n); o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(o); return o; };

  // Case: tolex over plywood, chrome corners.
  const side: [number, number][] = [[57, 352], [70, 338], [505, 236], [560, 176], [1290, 92], [1330, 92], [1330, 475], [57, 475]];
  for (const s of [-1, 1]) {
    add(caseG, G.prof(side, 0.19, { bevel: 0.02, round: 10 }).translate(s * (HALF - 0.095), 0, 0), mat.tolex);
    add(caseG, G.prof(G.cheek, 0.46, { bevel: 0.015, round: 6 }).translate(s * (HALF - 0.44), 0, 0), mat.black);
    add(caseG, G.prof([[520, 240], [600, 176], [1286, 108], [1286, 446], [520, 446]], 0.02).translate(s * (HALF - 0.2), 0, 0), mat.ply, false);
  }
  yield;
  const wide = 2 * HALF - 0.36;
  add(caseG, G.prof(G.frontRail, wide, { round: 6 }), mat.tolex);
  add(caseG, G.prof([[60, 447], [1330, 447], [1330, 475], [60, 475]], wide), mat.tolex); add(caseG, G.prof([[1289, 92], [1330, 92], [1330, 470], [1289, 470]], wide), mat.tolex);
  add(caseG, G.box(wide, 0.012, 1190 * K, 0, Y(445.5), Z(693)), mat.ply);
  const corner = new RoundedBoxGeometry(0.36, 0.36, 0.36, 3, 0.05);
  for (const s of [-1, 1]) for (const [x, y] of [[88, 446], [1300, 446], [1300, 122]]) add(caseG, corner.clone().translate(s * (HALF - 0.165), Y(y), Z(x)), mat.chrome);
  for (const s of [-1, 1]) { add(caseG, G.box(0.05, 0.3, 0.5, s * (HALF + 0.012), Y(300), Z(1010)), mat.chrome); add(caseG, G.box(0.07, 0.12, 0.24, s * (HALF + 0.03), Y(292), Z(1010)), mat.steel); }
  yield;

  // Legs, cross braces, sustain pedal.
  const tube = (g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => { const o = add(g, G.rod(r, a.distanceTo(b), 18), m); o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return o; };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), FLOOR = G.FLOOR;
  for (const s of [-1, 1]) for (const f of [-1, 1]) {
    const a = V(s * 4.7, 0, f * 2.05), b = V(s * 5.55, FLOOR + 0.12, f * 2.75);
    tube(legsG, a, b, 0.1, mat.chrome); tube(legsG, a, a.clone().lerp(b, 0.07), 0.19, mat.chrome); tube(legsG, b.clone().lerp(a, 0.035), b.clone().add(V(0, -0.12, 0)), 0.15, mat.black); tube(legsG, a.clone().lerp(b, 0.52), a.clone().lerp(b, 0.56), 0.13, mat.chrome);
    if (f < 0) { tube(legsG, V(s * 0.7, -0.02, -1.9), a.clone().lerp(b, 0.54), 0.05, mat.chrome); tube(legsG, V(s * 0.7, 0, -1.9), V(s * 0.7, -0.1, -1.9), 0.13, mat.chrome); }
  }
  const pedal = new THREE.Group(); legsG.add(pedal); pedal.position.set(0.9, FLOOR, 1.4);
  add(pedal, new RoundedBoxGeometry(0.95, 0.1, 2.1, 3, 0.04).translate(0, 0.05, 0), mat.black); add(pedal, new RoundedBoxGeometry(0.5, 0.36, 0.32, 3, 0.05).translate(0, 0.22, -0.5), mat.chrome);
  const treadle = new THREE.Group(); treadle.position.set(0, 0.3, -0.5); pedal.add(treadle); add(treadle, G.TREADLE.geo(), mat.chrome);
  const trap = tube(legsG, V(0.9, FLOOR + 0.35, 0.72), V(0.9, 0.02, Z(1237)), 0.035, mat.chrome);
  yield;

  // Keys.
  const caps = Array.from({ length: KEYS }, (_, i) => { const m = (G.isBlack(i) ? mat.ebony : mat.ivory).clone(); m.emissive = zoneColor[zoneOf(i + LOW)].clone(); m.emissiveIntensity = 0; const o = add(keysG, mark(G.keyTop(i), i, G.isBlack(i), G.WHITE / 23.56), m); o.position.set(slot(i), Y(PIVOT.key[1]), Z(PIVOT.key[0])); o.userData.key = i; return o; });
  yield;
  const box = caps.reduce((b, c) => b.expandByObject(c), new THREE.Box3()), deep = hollow({ x0: box.min.x - 0.3, x1: box.max.x + 0.3, z0: box.min.z - 0.4, z1: box.max.z + 0.3 }); for (const c of caps) { sunk(c.material as THREE.MeshStandardMaterial, deep); c.layers.set(1); }
  /* the whole keyboard is drawn at once. The single keys are there to be picked, and to be seen when one stands alone */ const board = sunk(keyboard(mat.ivory, mat.ebony, true), deep), tops = topsOf(keysG, caps, G.isBlack, board), dark = blacks(keysG, caps, G.isBlack, board), down = new Float32Array(KEYS).fill(-1), hue4 = new THREE.Vector4();
  yield;
  const st = G.pedestal(), pedestal = inst(keysG, st.block, mat.wood), pedFelt = inst(keysG, st.felt, mat.greenFelt);
  yield;
  const bodies = Array.from({ length: KEYS }, (_, i) => G.keyBody(i)), stick = batched(bodies, mat.wood.clone());
  keysG.add(stick);
  yield;
  const bed = (g: THREE.Object3D, w: number) => [add(g, G.prof(G.bed, w), mat.wood), add(g, G.prof([[552, 391], [580, 392], [580, 399.5], [552, 398.8]], w), mat.felt), add(g, G.prof([[944, 414], [990, 414], [990, 420], [944, 420]], w), mat.felt)];
  const beds = bed(keysG, 10.12);
  const guide = inst(keysG, G.rod(G.PIN, 0.2, 10), mat.steel), punch = inst(keysG, G.rod(0.045, 0.019, 12), mat.felt), balance = inst(keysG, G.rod(G.PIN, 0.4, 10).translate(0, Y(366), Z(565)), mat.steel);

  yield;
  // Hammers, flanges, action rail.
  const hammer = inst(hammersG, G.hammer(), mat.plastic), tipM = inst(hammersG, G.hammerTip(), mat.rubber), flange = inst(hammersG, G.flange(), mat.dark);
  const rails = [add(hammersG, G.prof(G.actionRail, 10.3, { holes: G.actionHoles }), mat.alu)];
  const supports = [-1, 1].map(s => add(hammersG, G.support(s * 5.17, s), mat.aluLong));
  yield;

  // Dampers, bridle straps, release bar.
  const arm = inst(dampersG, G.damperArm(), mat.aluSoft), felt = inst(dampersG, G.damperFelt(), mat.grey), strap = inst(dampersG, G.box(0.05, 1, 0.006), mat.leather);
  const bar = new THREE.Group(); dampersG.add(bar); rails.push(add(bar, G.prof(G.releaseBar, 10.3, { holes: G.releaseHole }), mat.alu), add(bar, G.prof(G.releaseFelt, 10.2), mat.greenFelt), add(dampersG, G.prof(G.damperBand, 10.1), mat.aluSoft), add(dampersG, G.rod(G.ROD[2] * K, 10.4, 16).rotateZ(Math.PI / 2).translate(0, Y(G.ROD[1]), Z(G.ROD[0])), mat.steel));
  yield;

  // Harp: rails, tone bars, tines, pickups.
  const rootAt = G.smooth(root), tipAt = G.smooth(tip), reach = Array.from({ length: KEYS }, (_, i) => setting(i).gap * 10);
  const wing = 5.25;
  rails.push(add(harpG, G.sweep(rootAt, -wing, wing, -124, -30, G.RAIL_TOP, 165), mat.maple), add(harpG, G.sweep(x => tipAt(x) + 78, -wing, wing, 0, 92, Math.max(...tines.map((_, i) => shelf(i))), 165), mat.maple));
  for (const s of [-1, 1]) rails.push(add(harpG, G.prof([[s < 0 ? 536 : 660, 159], [s < 0 ? 1178 : 1030, 159], [s < 0 ? 1178 : 1030, 164.9], [s < 0 ? 536 : 660, 164.9]], 0.34).translate(s * (wing - 0.05), 0, 0), mat.alu));
  yield;
  // Shapes from the beam model, one row per key and one point per column. Four modes live mostly in the wire, three mostly in the bar, and all of them bend both.
  const table = (f: (i: number, k: number) => number[]) => { const d = new Uint16Array(17 * KEYS * 4); for (let i = 0; i < KEYS; i++) for (let k = 0; k < 17; k++) f(i, k).forEach((v, c) => { d[(i * 17 + k) * 4 + c] = THREE.DataUtils.toHalfFloat(v); }); const t = new THREE.DataTexture(d, 17, KEYS, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { value: t }; };
  const wireA = table((i, k) => tines[i].shape.slice(0, 4).map(s => s[k])), wireB = table((i, k) => tines[i].shape.slice(5).map(s => s[k])), barA = table((i, k) => tines[i].bar.slice(0, 4).map(s => s[k])), barB = table((i, k) => tines[i].bar.slice(5).map(s => s[k]));
  yield;
  const moveA = { value: new Float32Array(KEYS * 4) }, moveB = { value: new Float32Array(KEYS * 4) };
  const metal = (moveA: { value: Float32Array }, moveB: { value: Float32Array }, m = new S({ metalness: 1, roughness: 0.3, envMapIntensity: 1.35 })) => { m.customProgramCacheKey = () => 'bar'; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uMoveA: moveA, uMoveB: moveB, uBarA: barA, uBarB: barB, uZone: { value: zoneColor }, uMetal: { value: [0xe0b155, 0xb9bcc2, 0x141214, 0xe6e8ec].map(c => new THREE.Color(c)) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aKey; varying vec3 vLit; varying float vKind; varying float vZ; uniform vec4 uMoveA[${KEYS}]; uniform vec4 uMoveB[${KEYS}]; uniform vec3 uZone[5]; uniform sampler2D uBarA; uniform sampler2D uBarB;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nint k=int(aKey.x+.5); vKind=aKey.w; vZ=position.z; vLit=uZone[int(aKey.y+.5)]*uMoveB[k].w; vec2 bt=vec2((aKey.z*16.+.5)/17.,(aKey.x+.5)/${KEYS}.); transformed.y+=dot(texture2D(uBarA,bt),uMoveA[k])+dot(texture2D(uBarB,bt).xyz,uMoveB[k].xyz);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLit; varying float vKind; varying float vZ; uniform vec3 uMetal[4];').replace('#include <color_fragment>', '#include <color_fragment>\nint kind=int(vKind+.5); diffuseColor.rgb=uMetal[kind]; if(kind==0){ float t=dot(normalize(vNormal),normalize(vViewPosition))*2.1+vZ*.8+sin(vZ*7.)*.12; diffuseColor.rgb*=1.+.1*cos(6.2832*(t+vec3(0.,.3,.62))); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=kind==2?.6:kind==1?.42:kind==3?.2:.44;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=kind==2?0.:1.;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (kind==2?.2:1.)*vLit*(.025+.5*pow(1.-abs(dot(normal,normalize(vViewPosition))),1.5));');
  }; return m; }, barMat = metal(moveA, moveB);
  // Too quick to follow, the single key's bar is drawn twice more, faintly, at both ends of its swing.
  const ghosts = [1, -1].map(sign => ({ sign, a: { value: new Float32Array(KEYS * 4) }, b: { value: new Float32Array(KEYS * 4) } })).map(g => ({ ...g, m: metal(g.a, g.b, new S({ metalness: 1, roughness: 0.3, envMapIntensity: 1.35, transparent: true, opacity: 0.3, depthWrite: false })) }));
  /** Bar, block, bolt and grommets of each key as one mesh. aKey holds the key, its colour zone, the place along the bar whose motion it follows, and the metal. */
  const barFor = (keys: number[]) => {
    const all: THREE.BufferGeometry[] = [], id: number[] = [];
    for (const i of keys) { const a = Z(G.barStart(i)), b = Z(G.barEnd(i)), g = G.generator(i), m = G.grommets(i); ([[G.toneBar(i), 0], [g.block, 1], [m.rubber, 2], [g.wire, 3], [g.bolt, 3], [m.screw, 3]] as const).forEach(([geo, kind]) => { const q = geo.index ? geo.toNonIndexed() : geo, z = q.attributes.position; for (let k = 0; k < z.count; k++) id.push(i, zoneOf(i + LOW), (z.getZ(k) - a) / (b - a), kind); all.push(q.translate(slot(i), 0, 0)); }); }
    const out = G.merge(all); out.setAttribute('aKey', new THREE.Float32BufferAttribute(id, 4)); return out;
  };
  const bars = add(harpG, barFor(Array.from({ length: KEYS }, (_, i) => i)), barMat);
  yield;
  const springs = inst(harpG, G.mountCoil(), mat.steel, KEYS * 2, false);
  const spring = inst(harpG, G.tuneCoil(), mat.steel, KEYS, false);
  const pu = G.pickup(), pole = inst(harpG, pu.pole, mat.steel), bobbin = inst(harpG, pu.bobbin, mat.plastic), winding = inst(harpG, pu.winding, mat.copper), stem = inst(harpG, pu.arm, mat.steel);
  yield;

  // Tines. Each is a strip turned to the camera that works out, for every pixel, what share of the frame the
  // round wire spent there. A slow swing draws a sharp steel wire, a fast one the blur a camera would record.
  const dyn = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(KEYS * n), n).setUsage(THREE.DynamicDrawUsage);
  const swing = dyn(4), over = dyn(4), extra = dyn(4), rock = dyn(3), hue = new THREE.InstancedBufferAttribute(new Float32Array(KEYS * 3), 3), pixel = { value: 0.0006 };
  for (let i = 0; i < KEYS; i++) { zoneColor[zoneOf(i + LOW)].toArray(hue.array, i * 3); extra.setZ(i, i); }
  const shape = `attribute vec4 aSwing; attribute vec4 aOver; attribute vec4 aExtra; attribute vec3 aHue; attribute vec3 aRock; uniform sampler2D uShape; uniform sampler2D uRock; varying vec3 vHue; varying float vGlow; varying float vS;
    vec4 shapeAt(float s){ return texture2D(uShape, vec2((s*16.+.5)/17., (aExtra.z+.5)/${KEYS}.)); } float rockAt(float s){ return dot(aRock, texture2D(uRock, vec2((s*16.+.5)/17., (aExtra.z+.5)/${KEYS}.)).xyz); }`;
  const dress = (g: THREE.BufferGeometry) => { for (const [k, a] of [['aSwing', swing], ['aOver', over], ['aExtra', extra], ['aHue', hue], ['aRock', rock]] as const) g.setAttribute(k, a); return g; };
  const strip = dress(new THREE.PlaneGeometry(2, 1, 1, 32).rotateX(-Math.PI / 2).translate(0, 0, -0.5));
  yield;
  const tineMat = new S({ color: 0xf2f3f5, roughness: 0.24, metalness: 1, envMapIntensity: 2.4, emissive: 0x26282e, transparent: true, depthWrite: false, side: D });
  tineMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uShape: wireA, uRock: wireB, uPx: pixel });
    const vary = 'varying vec3 vP; varying vec3 vF; varying vec2 vTh; varying float vSw; varying float vR; varying float vV; varying float vThin;';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPx;' + vary + shape).replace('#include <begin_vertex>', 'vec3 transformed=vec3(0.,0.,position.z);').replace('#include <project_vertex>', `
      float s=-position.z; vec4 sh=shapeAt(s); vS=s; vHue=aHue; vGlow=aSwing.w; vTh=vec2(aSwing.y,max(aSwing.z,aSwing.y+.02));
      vec4 mvPosition=instanceMatrix*vec4(transformed,1.); mvPosition.y+=dot(aOver.xyz,sh.yzw)+rockAt(s); mvPosition.x+=aOver.w*sh.x; mvPosition=modelViewMatrix*mvPosition;
      vec3 T=normalize((modelViewMatrix*vec4(0.,0.,-1.,0.)).xyz), U=normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz), E=normalize(-mvPosition.xyz); vP=normalize(cross(T,E)); vF=cross(vP,T); if(dot(vF,E)<0.) vF=-vF;
      float k=dot(U,vP), px=-mvPosition.z*uPx, r=max(.0105,px*.6)+aExtra.x*abs(sh.y*k); vThin=.0105/r; vR=r; vSw=aSwing.x*sh.x*k; vV=position.x*(abs(vSw)+r+px); mvPosition.xyz+=vP*vV; gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + vary + `varying vec3 vHue; varying float vGlow; varying float vS;
      float span(float t,float a,float b){ float n=floor(t/6.2831853); t-=n*6.2831853; float w=b-a; return n*2.*w+clamp(t-a,0.,w)+clamp(t-6.2831853+b,0.,w); }
      float seen(float y){ float A=max(abs(vSw),1e-5); if(vSw<0.) y=-y; float b=acos(clamp((y-vR)/A,-1.,1.)), a=acos(clamp((y+vR)/A,-1.,1.)); return (span(vTh.y,a,b)-span(vTh.x,a,b))/(vTh.y-vTh.x); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat fw=fwidth(vV); diffuseColor.a=clamp((seen(vV-.375*fw)+seen(vV-.125*fw)+seen(vV+.125*fw)+seen(vV+.375*fw))*.25*vThin,0.,1.); if(diffuseColor.a<.004) discard;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float dT=vTh.y-vTh.x, mid=(sin(vTh.y)-sin(vTh.x))/dT, dev=sqrt(max(0.,.5+(sin(2.*vTh.y)-sin(2.*vTh.x))/(4.*dT)-mid*mid)), nn=clamp((vV-vSw*mid)/(vR+1.3*abs(vSw)*dev),-.96,.96); normal=normalize(vP*nn+vF*sqrt(1.-nn*nn));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vHue*vGlow*(.1+1.1*vS*vS);');
  };
  const tine = inst(harpG, strip, tineMat, KEYS, false); tine.renderOrder = 4;
  yield;
  // The space each tine is sweeping, as a faint glow.
  const fanMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: D, uniforms: { uGain: { value: 1 }, uShape: wireA, uRock: wireB },
    vertexShader: shape + `varying vec3 vN; varying vec3 vE; varying float vA;
      void main(){ float s=-position.z; vec4 sh=shapeAt(s); vS=s; vHue=aHue; vGlow=aSwing.w; float ry=abs(aSwing.x*sh.x)+abs(aExtra.y*sh.y)+.012, rx=.013+abs(aSwing.x*sh.x)*.08; vec4 p=instanceMatrix*vec4(0.,0.,position.z,1.); p.x+=position.x*rx; p.y+=position.y*ry;
      vN=normalize(normalMatrix*vec3(position.x/rx,position.y/ry,0.)); vec4 v=modelViewMatrix*p; vE=normalize(-v.xyz); vA=clamp(aSwing.w,0.,1.)*smoothstep(0.,.25,s)/(1.+ry*9.); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec3 vHue; varying float vGlow; varying float vS; varying vec3 vN; varying vec3 vE; varying float vA; uniform float uGain;
      void main(){ float e=1.-abs(dot(normalize(vN),vE)); gl_FragColor=vec4(vHue*(.08+.8*e*e*e)*vA*uGain,1.); }`,
  });
  const fan = inst(harpG, dress(new THREE.CylinderGeometry(1, 1, 1, 20, 24, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5)), fanMat, KEYS, false); fan.receiveShadow = false; fan.renderOrder = 3;
  // How far each mode moves the tuning spring and the two mounts, per metre at the tip.
  const read = (q: number[], u: number) => { const x = u * 16, k = Math.min(15, Math.max(0, Math.floor(x))); return q[k] + (q[k + 1] - q[k]) * (x - k); }, at = new Float32Array(8);
  const atSpring = tines.map(t => t.shape.map(q => read(q, t.spring / t.L))), atMount = tines.map((t, i) => G.MOUNTS.map(m => t.bar.map(q => read(q, (118 + m) / (G.barEnd(i) - G.barStart(i))))));
  yield;

  // Cover and name rail.
  const outer: [number, number][] = [[500, 236], [506, 140], [548, 40], [622, 20], [1010, 16], [1338, 70], [1338, 91], [1330, 91], [1330, 77], [1008, 24], [624, 28], [556, 46], [514, 142], [508, 236]];
  const lidGeo = G.merge([G.prof(outer, 2 * HALF - 0.02, { round: 26 }), ...[-1, 1].map(s => G.prof([[500, 236], [506, 140], [548, 40], [622, 20], [1010, 16], [1338, 70], [1338, 91], [1290, 91], [560, 175], [506, 236]], 0.03, { round: 26 }).translate(s * (HALF - 0.025), 0, 0))]);
  const lid = add(coverG, lidGeo, mat.smoke, false); lid.renderOrder = 6;
  yield;
  const badge = (w: number, h: number, draw: (x: CanvasRenderingContext2D, W: number, H: number) => void) => { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); draw(c.getContext('2d')!, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new S({ map: t, transparent: true, roughness: 0.25, metalness: 0.75, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.16, polygonOffset: true, polygonOffsetFactor: -2 })); };
  const logo = badge(3, 0.42, (x, W, H) => { x.fillStyle = '#f2ede2'; x.font = `${H * 0.82}px Caprasimo`; x.textBaseline = 'middle'; x.fillText('Open Tine', 8, H * 0.53); const w = x.measureText('Open Tine').width; ZONES.forEach((c, i) => { x.fillStyle = c; x.fillRect(w + 40, H * (0.2 + i * 0.125), W - w - 48, H * 0.085); }); });
  logo.position.set(-HALF + 1.95, Y(91), Z(526) + 0.012); logo.rotation.x = -Math.atan2(42, 100); logo.renderOrder = 7; coverG.add(logo);
  add(nameG, G.prof(G.nameRail, 10.24, { bevel: 0.01, round: 3 }), mat.black); add(nameG, G.prof(G.nameFelt, 10.2), mat.felt); add(nameG, G.box(10.24, 0.014, 0.014, 0, Y(240), Z(480)), mat.chrome);
  const knobAt = (x: number) => { const g = new THREE.Group(); g.position.set(x, Y(270), Z(478)); g.rotation.x = Math.PI / 2 - 0.13; add(g, G.rod(0.115, 0.13, 28, 0.125).translate(0, 0.07, 0), mat.black); add(g, G.rod(0.085, 0.014, 28).translate(0, 0.14, 0), mat.chrome); add(g, G.box(0.012, 0.012, 0.08, 0, 0.15, -0.045), mat.ivory); nameG.add(g); return g; };
  const knobs = [knobAt(-4.6), knobAt(-4.05)]; const jack = add(nameG, G.rod(0.06, 0.03, 16).rotateX(Math.PI / 2), mat.chrome); jack.position.set(-3.6, Y(270), Z(476));
  yield;

  // The single key, with a slice of what carries it. Parts that differ from key to key are made the first time that key is taken out.
  const FINISH = { ply: mat.ply, frame: mat.frame, beech: mat.beech, button: mat.button, maple: mat.maple, keyWood: mat.wood, alu: mat.alu, aluLong: mat.aluLong, sheet: mat.aluSoft, steel: mat.steel, dark: mat.dark, felt: mat.felt, greenFelt: mat.greenFelt, card: mat.card, ivory: mat.ivory, ebony: mat.ebony, nylon: mat.nylon };
  const fit = (parts: Part[], on: Part['on'], g: THREE.Group) => { const mine = parts.filter(p => p.on === on && p.name !== 'Key cap'); for (const k of new Set(mine.map(p => p.finish!))) add(g, G.merge(mine.filter(p => p.finish === k).map(p => p.geo)), FINISH[k]); return g; };
  const soloKey = new THREE.Group(), soloBarG = new THREE.Group(), own = new Map<number, { still: THREE.Group; key: THREE.Group }>(); soloKey.position.set(0, Y(PIVOT.key[1]), Z(PIVOT.key[0])); slabG.add(soloKey, soloBarG); slabG.visible = false;
  const slab = (i: number) => { const all = own.has(i) && slabG.userData.made ? [] : solids(i); if (!slabG.userData.made) { const q = all.filter(p => !p.own); fit(q, 'still', slabG); fit(q, 'key', soloKey); fit(q, 'bar', soloBarG); slabG.userData.made = true; } if (!own.has(i)) { const q = all.filter(p => p.own), k = { still: fit(q, 'still', new THREE.Group()), key: fit(q, 'key', new THREE.Group()) }; k.key.position.copy(soloKey.position); slabG.add(k.still, k.key); own.set(i, k); } for (const [n, k] of own) k.still.visible = k.key.visible = n === i; slabG.position.x = slot(i); };
  // The table it stands on: lit where the light falls and lost in the backdrop further out.
  const pool = document.createElement('canvas'); { pool.width = pool.height = 256; const x = pool.getContext('2d')!, g = x.createRadialGradient(128, 128, 0, 128, 128, 128); for (let k = 0; k <= 10; k++) { const v = Math.round(255 * Math.pow(Math.cos(k / 10 * Math.PI / 2), 2)); g.addColorStop(k / 10, `rgb(${v},${v},${v})`); } x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  const cloth = new S({ color: 0x3a2a2c, roughness: 0.95, alphaMap: new THREE.CanvasTexture(pool), transparent: true, depthWrite: false, envMapIntensity: 0.35 }), ground = add(slabG, new THREE.PlaneGeometry(17, 13).rotateX(-Math.PI / 2).translate(0, Y(475) - 0.002, Z(690)), cloth, false); ground.renderOrder = -1;
  yield;

  const o = new THREE.Object3D(), m4 = new THREE.Matrix4(), q = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color();
  const put = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, rx = 0, sx = 1, sy = 1, sz = 1) => { if (solo >= 0 && i % KEYS !== solo) { if (!lone.has(mesh)) mesh.setMatrixAt(i, zero); return; } o.position.set(x, y, z); o.rotation.set(rx, 0, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); mesh.setMatrixAt(spot(mesh, i), o.matrix); };
  // With one key out, these draw only that key, from the front of the list.
  const lone = new Map<THREE.InstancedMesh, number>(), spot = (m: THREE.InstancedMesh, i: number) => solo >= 0 && lone.has(m) ? Math.floor(i / KEYS) : i; for (const m of [hammer, tipM, flange, arm, felt, strap, springs, pole, bobbin, winding, stem]) lone.set(m, m.count);
  let solo = -1, dirty = true; const was = new Float32Array(KEYS * 3).fill(-9);
  const fixed = () => {
    for (let i = 0; i < KEYS; i++) {
      const x = slot(i), L = tines[i].L / 100, r = 0.0105;
      const [px, pz] = G.pin(i); put(balance, i, x, 0, 0); put(guide, i, x + px, Y(388), Z(pz)); put(punch, i, x + px, Y(390.9), Z(pz));
      put(flange, i, x, 0, 0);
      put(tine, i, x, Y(G.TINE_Y), Z(root(i)), 0, r, r, L); put(fan, i, x, Y(G.TINE_Y), Z(root(i)), 0, 1, 1, L);
      
      const z = Z(tip(i)) - reach[i], y = Y(G.TINE_Y) - setting(i).offset * 10;
      for (const p of [pole, bobbin, winding, stem]) put(p, i, x, y, z);
      if (solo < 0 || solo === i) tipM.setColorAt(spot(tipM, i), col.copy(zoneColor[zoneOf(i + LOW)]).lerp(new THREE.Color(0x3a3230), 0.25));
    }
    for (const p of [guide, punch, balance, flange, tine, fan, pole, bobbin, winding, stem]) p.instanceMatrix.needsUpdate = true;
    tipM.instanceColor!.needsUpdate = true;
  };

  /** Pose everything. Returns true while anything is still moving. */
  function pose(p: Pose, dt: number) {
    let moving = false; const v = p.motion;
    for (let i = 0; i < KEYS; i++) {
      const drop = p.damp[i] * G.CLEAR, a = i * 3;
      if (dirty || Math.abs(was[a] - p.press[i]) > 1e-4 || Math.abs(was[a + 1] - p.hammer[i]) > 1e-4 || Math.abs(was[a + 2] - drop) > 1e-5) {
        was[a] = p.press[i]; was[a + 1] = p.hammer[i]; was[a + 2] = drop; moving = true;
        const x = slot(i), rk = G.REST + G.DIP * p.press[i], rh = -G.SWING * Math.max(p.hammer[i], G.lift(p.press[i])), w = armWidth(i); if (solo === i) for (const g of [soloKey, own.get(i)!.key]) g.rotation.x = rk; caps[i].rotation.x = rk; caps[i].updateMatrix(); tops.setMatrixAt(i, caps[i].matrix); dark.put(i, caps[i].matrix); for (const m of [pedestal, pedFelt]) put(m, i, x, Y(PIVOT.key[1]), Z(PIVOT.key[0]), rk);
        o.position.set(x, Y(PIVOT.key[1]), Z(PIVOT.key[0])); o.rotation.set(rk, 0, 0); o.scale.setScalar(1); o.updateMatrix(); stick.setMatrixAt(i, o.matrix); stick.setVisibleAt(i, solo < 0 || solo === i);
        put(hammer, i, x, Y(PIVOT.hammer[1]), Z(PIVOT.hammer[0]), rh); put(tipM, i, x, Y(PIVOT.hammer[1]), Z(PIVOT.hammer[0]), rh); if (i === solo && p.squash) { const by = (PIVOT.hammer[1] - 239) * K, bz = (PIVOT.hammer[0] - 762) * K; o.matrix.multiply(m4.makeTranslation(0, by, bz)).multiply(m4.makeRotationX(G.SWING)).multiply(m4.makeScale(1, 1 - p.squash / 0.1, 1)).multiply(m4.makeRotationX(-G.SWING)).multiply(m4.makeTranslation(0, -by, -bz)); tipM.setMatrixAt(spot(tipM, i), o.matrix); }
        put(arm, i, x, Y(PIVOT.damper[1]), Z(PIVOT.damper[0]), drop, w); put(felt, i, x, Y(PIVOT.damper[1]), Z(PIVOT.damper[0]), drop, w);
        // Bridle strap: from the hammer's heel to a hook on the damper arm.
        const [y, z, tilt, len] = strapAt(rh, drop); put(strap, i, x, y, z, tilt, 1, len);
      }
      // Tine and tone bar: every mode where the slow clock has it, at one enlargement for the whole key.
      const k = v.scale[i], n = i * 8, y = at; for (let m = 0; m < 8; m++) y[m] = v.mean(i, m) * k;
      swing.setXYZW(i, v.size[n] * k, v.from[n], v.to[n], p.glow[i]); over.setXYZW(i, y[1], y[2], y[3], y[4]); extra.setXYZW(i, (v.smear(i, 1) + v.smear(i, 2)) * k, v.size[n + 1] * k, i, 0); rock.setXYZ(i, y[5], y[6], y[7]);
      moveA.value.set(y.subarray(0, 4), i * 4); moveB.value.set(y.subarray(5, 8), i * 4); moveB.value[i * 4 + 3] = p.glow[i];
      if (i === solo) { let wide = 0; for (const g of ghosts) { for (let m = 0; m < 8; m++) if (m !== 4) { const u = v.smear(i, m) * k * 1.4; wide += u; (m < 4 ? g.a : g.b).value[i * 4 + (m < 4 ? m : m - 5)] = y[m] + g.sign * u; } g.b.value[i * 4 + 3] = p.glow[i]; } for (const o of soloBar!.children.slice(1)) o.visible = wide > 4e-3; }
      if (p.glow[i] > 0.003) moving = true;
      const lean = (c: number[]) => { let u = 0; for (let m = 0; m < 8; m++) if (m !== 4) u += y[m] * c[m]; return u; }; put(spring, i, slot(i) + y[4] * atSpring[i][0], Y(G.TINE_Y) + lean(atSpring[i]), Z(root(i)) - tines[i].spring / 100);
      // The mounting springs stretch and shorten between the bar and the rail.
      for (let j = 0; j < 2; j++) { const u = lean(atMount[i][j]); put(springs, i + j * KEYS, slot(i), Y(G.COIL_Y) + u / 2, Z(root(i) + G.MOUNTS[j]), 0, 1, Math.max(0.3, 1 + u / G.COIL), 1); }
      caps[i].visible = solo < 0 || solo === i;
      const mt = caps[i].material as THREE.MeshStandardMaterial; const sung = solo < 0 ? p.sung : undefined, dye = sung ? sung.level[i] : p.press[i], dyeOf = sung ? sung.hue[i] : zoneColor[zoneOf(i + LOW)]; mt.emissive.copy(dyeOf); mt.emissiveIntensity = dye * (solo >= 0 ? 0 : G.isBlack(i) ? 0.5 : 0.16); mt.color.copy(G.isBlack(i) ? mat.ebony.color : mat.ivory.color); if (solo < 0) mt.color.lerp(col.copy(dyeOf).multiplyScalar(0.62), dye * 0.94); const is = Math.fround(dye + dyeOf.r * 8); if (solo < 0 && down[i] !== is) { down[i] = is; tops.setColorAt(i, hue4.set(mt.color.r, mt.color.g, mt.color.b, dye)); dark.dye(i, hue4); }
      if (solo < 0 || solo === i) winding.setColorAt(spot(winding, i), col.set(0xb8622e).lerp(zoneColor[zoneOf(i + LOW)], Math.min(0.8, p.glow[i])).multiplyScalar(1 + p.glow[i] * 1.6));
    }
    for (const m of [pedestal, pedFelt, hammer, tipM, arm, felt, strap, spring, springs]) m.instanceMatrix.needsUpdate = true;
    winding.instanceColor!.needsUpdate = true; swing.needsUpdate = over.needsUpdate = extra.needsUpdate = rock.needsUpdate = true;
    for (const g of [bar, soloBarG]) { const c = Math.cos(p.pedal * G.TILT), s = Math.sin(p.pedal * G.TILT), y = Y(G.ROD[1]), z = Z(G.ROD[0]); g.rotation.x = p.pedal * G.TILT; g.position.set(0, y - y * c + z * s, z - y * s - z * c); } treadle.rotation.x = G.TREADLE.turn(p.pedal); trap.position.y = (FLOOR + 0.37) / 2 + p.pedal * 0.05;
    dirty = false; return moving;
  }

  const groups = { cover: coverG, name: nameG, harp: harpG, dampers: dampersG, hammers: hammersG, keys: keysG, case: caseG, legs: legsG };
  const spread: Record<string, [number, number]> = { cover: [6.6, -0.4], harp: [4.7, -0.2], dampers: [3.35, -0.3], hammers: [2.0, 0], keys: [0.75, 1.1], name: [2.3, 2.2], case: [0, 0], legs: [0, 0] };
  const e = { explode: 0, flip: 0, lift: 0 };
  /** explode 0..1 separates the layers; flip 0..1 tilts the harp to its service position; lift 0..1 removes the cover. */
  function layout(explode: number, flip: number, liftOff: number) {
    Object.assign(e, { explode, flip, lift: liftOff });
    for (const [k, g] of Object.entries(groups)) { const [y, z] = spread[k]; g.position.set(0, y * explode, z * explode); }
    const hy = Y(168), hz = Z(1178); harpG.rotation.x = 0; q.set(0, hy, hz); m4.makeRotationX(-flip * 1.22); harpG.rotation.x = -flip * 1.22; harpG.position.add(q).sub(q.clone().applyMatrix4(m4));
    coverG.position.y += liftOff * 5; coverG.position.z -= liftOff * 3; coverG.visible = solo < 0 && liftOff < 0.98; coverG.rotation.x = -liftOff * 0.35;
    strap.visible = explode < 0.02; harpG.visible = solo >= 0 || lid.material === mat.smoke || explode + Math.abs(flip) + liftOff > 1e-4; // half of all there is to draw, and nobody sees it under a lid that lets no light through
  }
  function setSolo(i: number) {
    solo = i; dirty = true; tops.visible = i < 0; for (const c of caps) c.layers.set(i < 0 ? 1 : 0); for (const [m, n] of lone) m.count = i < 0 ? n : n / KEYS; slabG.visible = i >= 0; caseG.visible = legsG.visible = nameG.visible = i < 0; for (const r of [...rails, ...beds, ...supports, bars, guide, punch, balance, pedestal, pedFelt, stick]) r.visible = i < 0;
    if (soloBar) { harpG.remove(soloBar); (soloBar.children[0] as THREE.Mesh).geometry.dispose(); soloBar = null; }
    if (i >= 0) { slab(i); soloBar = new THREE.Group(); const g = barFor([i]); soloBar.add(new THREE.Mesh(g, barMat), ...ghosts.map(q => new THREE.Mesh(g, q.m))); for (const o of soloBar.children) o.castShadow = o === soloBar.children[0]; harpG.add(soloBar); }
    fixed(); layout(e.explode, e.flip, e.lift);
  }
  let soloBar: THREE.Group | null = null;
  function finish(f: Finish) { const old = lid.material as THREE.Material; if (f === 'smoke') lid.material = mat.smoke; else if (f === 'black') lid.material = mat.tolex; else lid.material = sparkle(...SPARK[f]); lid.castShadow = f !== 'smoke'; if (old !== mat.smoke && old !== mat.tolex) old.dispose(); }
  fixed(); layout(0, 0, 0);
  return { all, caps, treadle: G.TREADLE, ivories: [board, ...caps.map(c => c.material as THREE.MeshStandardMaterial)], cloth, deep, pose, layout, setSolo, finish, groups, knobs, fanMat, pixel, pickups: [pole, bobbin, winding, stem], floor: FLOOR, height: undefined as ((i: number) => number) | undefined, get solo() { return solo; } };
}
export const build = () => whole(building());
export type Piano = ReturnType<typeof build>;
