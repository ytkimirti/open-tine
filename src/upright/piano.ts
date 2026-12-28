// Puts the upright together from its parts (model.ts) and moves every one of them from the playing state. The body is OpenPiano's; how it moves, its strings and its light are ours.
import * as THREE from 'three'; import { whole } from '../scene/slices.ts'; import { KEYS, LOW, MODES, zoneOf } from '../string/engine.ts'; import { ZONES } from '../palette.ts'; import type { Motion } from '../scene/motion.ts'; import type { Sung } from '../scene/playing.ts'; import { GRAIN, felt as woollen, solid, wood } from '../scene/materials.ts'; import { hollow, sunk } from '../scene/hollow.ts'; import { mark } from '../scene/wear.ts'; import { swinging } from '../string/wires.ts'; import { batch, keyboard } from '../string/keyboard.ts';
import { FLOOR, K, SPACE, WRAPPED, X, Y, Z, bar, block, count, far, isBlack, lane, merge, near, slot, thick } from './parts.ts'; import { PIN, frameOf, lift, shape, shared, solids, type Rides } from './solo.ts'; import { model, type Chunk } from './model.ts';

export type Pose = { press: Float32Array; hammer: Float32Array; damp: Float32Array; glow: Float32Array; pedal: number; motion: Motion; squash?: number; exact?: boolean; sung?: Sung };
export const FINISHES = { dark: 'Dark walnut', black: 'Polished ebony', walnut: 'Walnut', cream: 'Cream lacquer', tomato: 'Tomato lacquer', teal: 'Teal lacquer' } as const;
export type Finish = keyof typeof FINISHES;
/** Colour and roughness. The dark one is as it came, with a colour of its own for every board. */
const PAINT: Record<Exclude<Finish, 'dark'>, [number, number]> = { black: [0x050506, 0.1], walnut: [0x5e3519, 0.3], cream: [0xe9dcc0, 0.22], tomato: [0xa92f1d, 0.22], teal: [0x1b615a, 0.22] };
export const VIEWS = {
  hero: { name: 'Three-quarter', p: [13.5, 6.6, 20.5], t: [0, -0.55, 0] }, player: { name: 'Player', p: [0, 6.4, 13.5], t: [0, 0.75, 0] }, bent: { name: 'Hammers', p: [-3.9, 3.1, 5.4], t: [-1.15, 0.95, -0.45], fov: 30 }, ringing: { name: 'Ringing strings', p: [2.7, 3.1, 3.2], t: [1.1, 1.75, -0.75], fov: 27, lift: 1 },
  level: { name: 'Along the action', p: [6.6, 2.3, 4.6], t: [0.4, 0.9, -0.4], fov: 24 }, above: { name: 'From above', p: [0, 27, 5], t: [0, 0, 0], lift: 1 }, closed: { name: 'Lid closed', p: [13.5, 6.6, 20.5], t: [0, -0.55, 0], flip: 1 }, exploded: { name: 'Exploded', p: [-21.8, 10.2, 26], t: [0.2, 1.45, 0.8], explode: 1 },
} as const;
const zoneColor = ZONES.map(c => new THREE.Color(c)), KEY_TOP = /^(white|return|black)$/, HINGE = [591, -3];
type Stuff = 'wood' | 'felt' | 'metal' | 'paint'; const stuffOf = (c: { finish: string; group?: string }): Stuff => c.group === 'case' || c.group === 'lid' ? /^(agedGold|iron|bracket)$/.test(c.finish) ? 'metal' : 'paint' : /^(ash|maple|beech|walnut|dowel)/.test(c.finish) ? 'wood' : /felt|leather|tab|lining/i.test(c.finish) ? 'felt' : 'metal';
/** Every point brings its own colour, how rough and how metallic it is, and how much of the room it sees. */
function own<T extends THREE.MeshStandardMaterial>(m: T, id: string): T {
  const before = m.onBeforeCompile; m.vertexColors = true; m.customProgramCacheKey = () => `upright-${id}`;
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 glint; varying vec3 vGlint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlint=glint;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlint;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=vGlint.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=vGlint.y;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float a=vGlint.z; reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a; float d=.45+.55*a; reflectedLight.directDiffuse*=d; reflectedLight.directSpecular*=d; }'); }; return m;
}
/** Like `batch`, for shapes whose corners share points. */
function flock(g: THREE.Object3D, geos: THREE.BufferGeometry[], m: THREE.Material) { const sum = (f: (x: THREE.BufferGeometry) => number) => geos.reduce((n, x) => n + f(x), 0), b = new THREE.BatchedMesh(geos.length, sum(x => x.attributes.position.count), sum(x => x.index!.count), m); for (const x of geos) { b.addInstance(b.addGeometry(x)); x.dispose(); } b.frustumCulled = b.perObjectFrustumCulled = b.sortObjects = false; b.castShadow = b.receiveShadow = true; g.add(b); return b; }
/** A pedal, from its hinge behind the board to the round end under the foot. */
function pedal() {
  const s = new THREE.Shape([[0, -6], [40, -8], [74, -2], [98, -1], [114, -6], [112, -13], [96, -10], [74, -11], [40, -17], [0, -13]].map(([z, y]) => new THREE.Vector2(-z * K, y * K))), g = new THREE.ExtrudeGeometry(s, { depth: 17 * K, bevelSize: K, bevelThickness: K, bevelSegments: 2 }).translate(0, 0, -8.5 * K).rotateY(Math.PI / 2);
  return merge([g, new THREE.SphereGeometry(1, 20, 12).scale(22 * K, 6 * K, 38 * K).translate(0, -4.4 * K, 88 * K)]);
}

export function* building() {
  const all = new THREE.Group(), grp = () => { const g = new THREE.Group(); all.add(g); return g; }, S = THREE.MeshStandardMaterial, M = new THREE.Matrix4(), HOLD = new THREE.Matrix4(), { chunks, strings } = model();
  const caseG = grp(), legsG = grp(), keysG = grp(), actionG = grp(), boardG = grp(), plateG = grp(), stringsG = grp(), dampersG = grp(), lidG = grp(), slabG = grp(), soloG = grp(), deep = hollow({ x0: X(-740), x1: X(740), z0: Z(-30), z1: Z(580) });
  const ivory = new S({ color: 0xe4ddce, roughness: 0.2, envMapIntensity: 0.6 }), ebony = new S({ color: 0x0b0b0c, roughness: 0.34 }), brass = new S({ color: 0xdfb25c, roughness: 0.24, metalness: 1 }), uPaint = { value: new THREE.Vector4() };
  const mat: Record<Stuff, THREE.MeshStandardMaterial> = {
    wood: own(solid(new S({ roughness: 1, metalness: 1 }), 'tinted', 'float g; vec3 c=board(vObj,vObjN,vSeed,.0175,vec3(1.04),vec3(.72,.6,.47),g); diffuseColor.rgb*=c; rough=1.+.25*smoothstep(.55,.9,abs(vObjN.z))-.12*g;', '', GRAIN), 'wood'), felt: own(woollen(0xffffff), 'felt'),
    metal: own(new S({ roughness: 1, metalness: 1 }), 'metal'), paint: own(new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.06 }), 'paint'),
  }; const paint = mat.paint as THREE.MeshPhysicalMaterial, bare = paint.onBeforeCompile; paint.onBeforeCompile = (s, r) => { bare.call(paint, s, r); s.uniforms.uPaint = uPaint; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uPaint;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,uPaint.rgb,uPaint.a);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.4,uPaint.a);'); };
  const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; };
  yield;

  // What never moves, one mesh for each place and each kind of surface.
  const home: Record<string, THREE.Group> = { case: caseG, lid: lidG, plate: plateG, rails: actionG, action: actionG, keys: keysG }, hinge = new THREE.Group(); hinge.position.set(0, Y(HINGE[0]), Z(HINGE[1])); lidG.add(hinge);
  const sorted = new Map<string, Chunk[]>(), put = (k: string, c: Chunk) => { const l = sorted.get(k); if (l) l.push(c); else sorted.set(k, [c]); }; for (const c of chunks) if (c.group !== 'pin' && c.group !== 'slice' && !KEY_TOP.test(c.finish)) put(c.on === 'still' ? `still ${c.group} ${stuffOf(c)}` : `${c.on} ${stuffOf(c)}`, c);
  for (const [k, l] of sorted) { const [on, group, stuff] = k.split(' ') as [string, string, Stuff]; if (on !== 'still') continue; const o = add(group === 'lid' ? hinge : home[group], merge(l.map(c => shape(c, 0, group === 'lid' ? [HINGE[1], HINGE[0]] : [0, 0]))), mat[stuff]); if (group !== 'lid') o.position.set(0, Y(0), Z(0)); o.name = group; yield; }
  // Everything that turns with a key, one draw for each kind of motion and surface.
  type Row = { on: Rides; mesh: THREE.BatchedMesh; keys: number[] }; const rows: Row[] = [];
  for (const [k, l] of sorted) { const [on, stuff] = k.split(' ') as [Rides, Stuff]; if (on === 'still') continue; const by = new Map<number, Chunk[]>(); for (const c of l) { const q = by.get(c.key); if (q) q.push(c); else by.set(c.key, [c]); } const keys = [...by.keys()]; rows.push({ on, keys, mesh: flock(on === 'key' ? keysG : on === 'damper' ? dampersG : actionG, keys.map(i => merge(by.get(i)!.map(c => shape(c, lane(i))))), mat[stuff]) }); yield; }
  // Tuning pins, all alike, and the wires from the bar up to them.
  { const wires = strings.flat(), geo = merge(chunks.filter(c => c.group === 'pin').map(c => shape(c, 0, [0, 0]))), pins = new THREE.InstancedMesh(geo, mat.metal, wires.length); wires.forEach(([, , p], n) => pins.setMatrixAt(n, M.makeRotationZ(n * 2.4).setPosition(X(p[0]), Y(p[1]), Z(0)))); pins.castShadow = pins.receiveShadow = true; pins.frustumCulled = false; plateG.add(pins); }
  const ends = add(stringsG, merge(strings.flat().map(([, a, b, r]) => bar(a, b, r, 6))), new S({ color: 0xb9bbbd, roughness: 0.3, metalness: 1 }), false);
  yield;
  const { T, table, uSolo, uGlow, pixel, fanMat } = yield* swinging(stringsG, { near, far, count, thick, space: SPACE, wrapped: WRAPPED, K, at: p => [X(p[0]), Y(p[1]), Z(p[2])], out: true });
  // Behind the strings, for when it all comes apart: the soundboard and its two bridges, and the pedals the drawings leave out.
  add(boardG, block([0, -110, 62], [1300, 900, 9]), wood('board', 0xad7e39, 0x936a2a, 0.022, 'x', 0.52)); { const over = (a: number, b: number, z: number) => merge(Array.from({ length: b - a }, (_, k) => { const p = far(a + k), q = far(a + k + 1); return bar([p[0], p[1], z], [q[0], q[1], z], 17, 10); })); add(boardG, merge([over(0, WRAPPED - 1, 122), over(WRAPPED, KEYS - 1, 116)]), wood('maple', 0xd2b27a, 0xab8650, 0.0165, 'x', 0.42)); }
  const pedals = [-58, 0, 58].map(x => { const g = new THREE.Group(); g.position.set(X(x), Y(FLOOR + 70), Z(204)); add(g, pedal(), brass); legsG.add(g); return g; });
  yield;

  // Keys, one by one, so that each can be found and stand alone, and their tops all at once.
  const caps = Array.from({ length: KEYS }, (_, i) => { const m = (isBlack(i) ? ebony : ivory).clone(); m.emissive = zoneColor[zoneOf(i + LOW)].clone(); m.emissiveIntensity = 0; const g = merge(chunks.filter(c => c.key === i && KEY_TOP.test(c.finish)).map(c => shape(c, lane(i)))); g.deleteAttribute('color'); g.deleteAttribute('glint'); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(isBlack(i) ? 1 : 0), 2)); const o = add(keysG, mark(g, i, isBlack(i), 0.0058), m); o.matrixAutoUpdate = false; o.userData.key = i; return o; });
  yield;
  const board = sunk(keyboard(ivory, ebony), deep), tops = batch(keysG, caps.map(c => c.geometry), board), down = new Float32Array(KEYS).fill(-1), hue4 = new THREE.Vector4();
  yield;

  // One key on its own, on a painted floor.
  const pool = document.createElement('canvas'); pool.width = pool.height = 128; { const x = pool.getContext('2d')!, g = x.createRadialGradient(64, 64, 10, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#999'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const cloth = new S({ color: 0x3a2a2c, roughness: 0.95, alphaMap: new THREE.CanvasTexture(pool), transparent: true, depthWrite: false, envMapIntensity: 0.35 }), ground = add(slabG, new THREE.PlaneGeometry(9, 7).rotateX(-Math.PI / 2).translate(0, Y(-7), Z(350)), cloth, false); ground.renderOrder = -1;
  let solo = -1, dirty = true; const was = new Float32Array(KEYS * 3).fill(-9), lone: { on: Rides; mesh: THREE.Mesh; name: string }[] = [], white = new THREE.Color(), base = [ebony.color, ivory.color];

  /** Pose everything. Returns true while anything is still moving. */
  function pose(p: Pose, _dt: number) {
    let moving = false; const v = p.motion;
    for (let i = 0; i < KEYS; i++) {
      const press = p.press[i], h = p.exact ? p.hammer[i] : Math.max(p.hammer[i], lift(press)), damp = p.damp[i], a = i * 3;
      if (dirty || Math.abs(was[a] - press) > 1e-4 || Math.abs(was[a + 1] - h) > 1e-4 || Math.abs(was[a + 2] - damp) > 1e-4) {
        was[a] = press; was[a + 1] = h; was[a + 2] = damp; moving = true; const x = slot(i), at = (on: Rides) => M.makeTranslation(x, 0, 0).multiply(frameOf(on, press, h, damp, i));
        for (const r of rows) { const n = r.keys.length === KEYS ? i : r.keys.indexOf(i); if (n >= 0) r.mesh.setMatrixAt(n, at(r.on)); } caps[i].matrix.copy(at('key')); caps[i].matrixWorldNeedsUpdate = true; tops.setMatrixAt(i, caps[i].matrix);
        if (i === solo) for (const o of lone) { o.mesh.matrix.copy(at(o.on)); if (p.squash && o.name === 'Hammer felt') { const tip = -14.5 * Math.PI / 180, y = 274.7 + 50 - PIN.hammer[1], z = 554 - 350 - PIN.hammer[0]; o.mesh.matrix.multiply(HOLD.makeTranslation(0, y * K, z * K)).multiply(HOLD.makeRotationX(-tip)).multiply(HOLD.makeScale(1, 1, 1 - p.squash / (32 * K))).multiply(HOLD.makeRotationX(tip)).multiply(HOLD.makeTranslation(0, -y * K, -z * K)); } o.mesh.matrixWorldNeedsUpdate = true; }
      }
      const k = v.scale[i], g = p.glow[i]; uGlow.value[i] = g; for (let m = 0, o = i * MODES * 4; m < MODES; m++, o += 4) { T[o] = v.mean(i, m) * k; T[o + 1] = v.smear(i, m) * k; } if (g > 0.003) moving = true;
      const mt = caps[i].material as THREE.MeshStandardMaterial, bl = isBlack(i), sung = solo < 0 ? p.sung : undefined, dye = sung ? sung.level[i] : press, dyeOf = sung ? sung.hue[i] : zoneColor[zoneOf(i + LOW)]; mt.emissive.copy(dyeOf); mt.emissiveIntensity = dye * (solo >= 0 ? 0 : bl ? 0.5 : 0.16); mt.color.copy(base[bl ? 0 : 1]); if (solo < 0) mt.color.lerp(white.copy(dyeOf).multiplyScalar(0.62), dye * 0.94); const is = Math.fround(dye + dyeOf.r * 8); if (solo < 0 && down[i] !== is) { down[i] = is; tops.setColorAt(i, hue4.set(mt.color.r, mt.color.g, mt.color.b, dye)); }
    }
    table.needsUpdate = true; pedals[2].rotation.x = p.pedal * 0.1; dirty = false; return moving;
  }
  const groups = { lid: lidG, dampers: dampersG, strings: stringsG, plate: plateG, board: boardG, action: actionG, keys: keysG, case: caseG, legs: legsG }, spread: Record<string, [number, number]> = { lid: [5.6, -1], dampers: [4.4, 2.4], strings: [4.4, -0.6], plate: [4.4, -2.6], board: [4.4, -5], action: [2.6, 4], keys: [0.6, 6.4], case: [-0.4, 0], legs: [-0.4, 0] };
  const e = { explode: 0, lift: 0 };
  /** explode 0..1 separates the layers; the last number 0..1 takes the lid away, and the one between them shuts it. */
  function layout(explode: number, shut: number, off: number) {
    Object.assign(e, { explode, lift: off }); for (const [k, g] of Object.entries(groups)) { const [y, z] = spread[k]; g.position.set(0, solo < 0 ? y * explode : 0, solo < 0 ? z * explode : 0); }
    lidG.position.y += off * 5; lidG.visible = solo < 0 && off < 0.98; hinge.rotation.x = 14 * Math.PI / 180 * Math.min(1, shut);
  }
  function setSolo(i: number) {
    solo = i; uSolo.value = i; dirty = true; const on = i >= 0; for (const g of [caseG, legsG, actionG, boardG, plateG, dampersG]) g.visible = !on; ends.visible = !on; slabG.visible = on; slabG.position.x = on ? slot(i) : 0; for (const o of lone) soloG.remove(o.mesh); lone.length = 0;
    if (on) for (const p of [...solids(i), ...shared(i)]) if (p.name !== 'Key cap') { const o = add(soloG, p.geo, mat[stuffOf(p)]); o.matrixAutoUpdate = false; lone.push({ on: p.on, mesh: o, name: p.name }); }
    layout(e.explode, 0, e.lift); caps.forEach((c, k) => { c.visible = !on || k === i; c.layers.set(on ? 0 : 1); }); for (const b of [tops, ...rows.map(r => r.mesh)]) for (let k = 0; k < b.instanceCount; k++) b.setVisibleAt(k, true); for (const c of keysG.children) c.visible = !on || c === caps[i];
  }
  function finish(f: Finish) { if (f === 'dark') { uPaint.value.w = 0; Object.assign(paint, { clearcoat: 0.5, clearcoatRoughness: 0.06 }); } else { const [c, r] = PAINT[f], q = new THREE.Color(c); uPaint.value.set(q.r, q.g, q.b, 1); Object.assign(paint, { clearcoat: 1, clearcoatRoughness: r * 0.4 }); } }
  finish('dark'); setSolo(-1); layout(0, 0, 0);
  return { all, caps, /** What the tops of the keys are drawn with. */ ivories: [board] as THREE.MeshStandardMaterial[], cloth, deep, pose, layout, setSolo, finish, groups, fanMat, pixel, floor: Y(FLOOR), /** Half the size of the shadow under it. */ foot: [4.4, 1.9], gilt: [mat.metal, brass], height: undefined as ((i: number) => number) | undefined, get solo() { return solo; } };
}
export const build = () => whole(building());
