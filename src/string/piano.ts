// Assembles the grand piano and moves every part of it from the playing state.
import * as THREE from 'three'; import { PANEL, Panel } from '../scene/panel.ts'; import { whole } from '../scene/slices.ts'; import { KEYS, LOW, MODES, BASS, zoneOf } from './engine.ts'; import { ZONES } from '../palette.ts'; import type { Motion } from '../scene/motion.ts'; import type { Sung } from '../scene/playing.ts'; import { felt as woollen, ply, solid, wood } from '../scene/materials.ts';
import { DAMPED, EDGE, FLOOR, K, SPACE, TOP, X, Y, Z, count, far, isBlack, keyBody, keyTop, merge, near, slot, soften, thick } from './parts.ts';
import { PIN, damper, flanges, frameOf, lift, rails, solids, shared, type Finish as Stuff, type Part, type Rides } from './solo.ts'; import * as C from './case.ts'; import { inlay } from './letters.ts'; import { around, lacquer, windowed, lay, type Around, type Way } from './lacquer.ts'; import { ends as tails, plates } from './plate.ts'; import { hollow, sunk } from '../scene/hollow.ts'; import { mark } from '../scene/wear.ts'; import { swinging } from './wires.ts'; import { batch, blacks, keyboard, topsOf } from './keyboard.ts';

export type Pose = { press: Float32Array; hammer: Float32Array; damp: Float32Array; glow: Float32Array; pedal: number; motion: Motion; squash?: number; exact?: boolean; sung?: Sung };
export const FINISHES = { black: 'Polished ebony', ebony: 'Satin ebony', walnut: 'Walnut', cream: 'Cream lacquer', tomato: 'Tomato lacquer', teal: 'Teal lacquer' } as const;
export type Finish = keyof typeof FINISHES;
/** Colour, roughness, how much clear coat and how rough, and whether it is rubbed to satin. */
const PAINT: Record<string, [color: number, rough: number, coat: number, coatRough: number, satin: number]> = { ebony: [0x1a1919, 0.33, 0, 0.3, 1], black: [0x030304, 0.3, 1, 0.012, 0], cream: [0xe9dcc0, 0.32, 1, 0.04, 0], tomato: [0xb53420, 0.32, 1, 0.04, 0], teal: [0x1d6a62, 0.32, 1, 0.04, 0] };
const WAYS: Record<string, Way> = { Rim: 'rim', 'Inner rim': 'rim', Arms: 'deep', 'Key blocks': 'deep', Lid: 'deep', 'Folded front': 'deep', Legs: 'up', Lyre: 'up' }; let near_: Around | null = null;
export const VIEWS = {
  hero: { name: 'Three-quarter', p: [19.6, 7.6, 21.2], t: [-0.6, -0.35, -0.8], /* more from behind, for whoever plays to fit in as well */ tall: [15.5, 8.4, 24.4], aim: [-0.6, -0.35, 0.8] }, player: { name: 'Player', p: [0.1, 9.6, 20.5], t: [0.1, 0.4, 4.2], lift: 1 }, bent: { name: 'Over the bent side', p: [5.1, 6.5, -10.2], t: [-0.55, 0.95, -1.6], fov: 47 }, ringing: { name: 'Ringing strings', p: [-3.9, 4.3, 9.2], t: [-0.9, 0.9, 3.2], fov: 27, lift: 1 },
  hammers: { name: 'Hammers and dampers', p: [-3.6, 3.5, 1.2], t: [-1.7, 0.85, 4.3], fov: 27, lift: 1 }, above: { name: 'From above', p: [0.1, 35, 0.02], t: [0.1, 0, 0], lift: 1 }, tail: { name: 'From the tail', p: [7.4, 8.4, -20.5], t: [-0.3, -0.2, -0.6], lift: 1 }, bridge: { name: 'Strings crossing', p: [3.4, 4.6, -7.6], t: [-1.1, 0.9, -2.6], fov: 27, lift: 1 }, closed: { name: 'Lid closed', p: [19.6, 7.6, 21.2], t: [-0.6, -0.6, -0.8], flip: 1 }, exploded: { name: 'Exploded', p: [-22, 12.6, 28], t: [0, 2.6, -0.4], explode: 1 },
} as const;
const zoneColor = ZONES.map(c => new THREE.Color(c));

export function* building() {
  const all = new THREE.Group(), grp = () => { const g = new THREE.Group(); all.add(g); return g; }, S = THREE.MeshStandardMaterial;
  const caseG = grp(), legsG = grp(), keysG = grp(), actionG = grp(), boardG = grp(), plateG = grp(), stringsG = grp(), dampersG = grp(), lidG = grp(), deskG = grp(), slabG = grp(), soloG = grp();
  const round = near_ ??= around(), deep = hollow({ x0: X(-764), x1: X(804), z0: Z(-2152), z1: Z(592) }), paint = lacquer(round, false), grain = lacquer(round, true); Object.assign(grain, { roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 });
  const mat: Record<Stuff, THREE.Material> = {
    key: wood('spruce', 0xeed9b0, 0xb98a55, 0.0175), frame: wood('pine', 0xdfc294, 0xa87a48, 0.034, 'x', 0.6), beech: wood('beech', 0xd9b083, 0xae7a4b, 0.021, 'x', 0.55), maple: wood('maple', 0xd2b27a, 0xab8650, 0.0165, 'z', 0.42), walnut: wood('walnut', 0x8a5836, 0x4b2a19, 0.024, 'x', 0.5), ply: ply(),
    ivory: new S({ color: 0xeeeae2, roughness: 0.2, envMapIntensity: 0.6 }), ebony: new S({ color: 0x0b0b0c, roughness: 0.34 }), steel: new S({ color: 0xc6c8cc, roughness: 0.22, metalness: 1 }), brass: new S({ color: 0xdfb25c, roughness: 0.24, metalness: 1 }), wire: new S({ color: 0xb9bbbd, roughness: 0.3, metalness: 1 }),
    felt: woollen(0xe9e2d2, 2.6), red: woollen(0xb01420, 2.6), wine: woollen(0x4c0f16, 2.6), green: woollen(0x2a6b4f, 2.6), leather: new S({ color: 0xc9a877, roughness: 0.9 }), black: new S({ color: 0x17151a, roughness: 0.28 }), graphite: new S({ color: 0x141518, roughness: 0.8 }), plaque: new S({ color: 0xe6c27a, roughness: 0.2, metalness: 1 }), agraffe: new S({ color: 0xdfb25c, roughness: 0.24, metalness: 1 }), pin: new S({ color: 0x85878c, roughness: 0.17, metalness: 1 }),
    gold: solid(new THREE.MeshPhysicalMaterial({ color: 0xc69b4a, roughness: 0.27, metalness: 1, clearcoat: 0.1, clearcoatRoughness: 0.12 }), 'bronze', 'vec3 a=vObj*420.; float s=(solidNoise(a)-.5)*far(a); diffuseColor.rgb*=1.+s*.12; rough=1.+s*.24;', // a casting is never quite flat, and that is what makes its light wander
      'vec3 q=vObj; normal=normalize(normal+(viewMatrix*vec4(sin(q.x*1.7+q.z*.6)+.6*sin(q.z*2.3-q.x),0.,sin(q.z*1.3-q.x*.8)+.6*sin(q.x*2.9+q.z*.7),0.)).xyz*.075);'), // bronze powder under lacquer
  };
  yield;
  Object.assign(mat.gold.userData, { pit: [0.72, 0.5, 0.33] }); Object.assign(mat.red.userData, { pit: [0.34, 0.04, 0.08] }); Object.assign(mat.maple.userData, { pit: [0.5, 0.33, 0.24] }); Object.assign(mat.wire.userData, { pit: [0.17, 0.155, 0.145] }); Object.assign(mat.pin.userData, { pit: [0.62, 0.58, 0.52] }); Object.assign(mat.steel.userData, { pit: [0.5, 0.48, 0.44] }); windowed(mat.plaque as THREE.MeshStandardMaterial, round.u); const spruce = wood('board', 0xad7e39, 0x936a2a, 0.022, 'z', 0.52); Object.assign(spruce.userData, { pit: [0.5, 0.31, 0.22] }); Object.assign(mat.agraffe.userData, { pit: [0.6, 0.46, 0.28] }); sunk(mat.agraffe as THREE.MeshStandardMaterial, deep, `reflectedLight.indirectSpecular+=uPit*step(${Y(207).toFixed(4)},vSpot.y)*smoothstep(.7,.95,inverseTransformDirection(nonPerturbedNormal,viewMatrix).y)*vec3(2.3,2.2,1.8);`); sunk(mat.gold as THREE.MeshStandardMaterial, deep, `{ float up=1.-.62*uPit*smoothstep(${Y(200).toFixed(4)},${Y(206).toFixed(4)},vSpot.y); reflectedLight.indirectSpecular*=up; reflectedLight.directSpecular*=up; reflectedLight.directDiffuse*=up; reflectedLight.indirectDiffuse*=up; } // what stands up from the bed has the dark behind it\n`); for (const m of [mat.maple, mat.red, mat.green, mat.graphite, spruce]) sunk(m as THREE.MeshStandardMaterial, deep); for (const m of [mat.pin, mat.wire, mat.steel]) sunk(m as THREE.MeshStandardMaterial, deep, `vec3 way=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix); float low=smoothstep(.1,-.3,way.y), turn=dot(normalize(way.xz+1e-4),vec2(-.42,.91)); turn*=turn; reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,mix(vec3(.46,.29,.115)*(.12+.88*turn),vec3(.5,.42,.32)*(.1+1.6*turn*turn*turn),uPit)*(.35+.65*g.r),low*on*.6)*(1.-.45*low*on); reflectedLight.directSpecular*=1.-.65*uPit;`); // seen from above, the side of a pin mirrors the plate
  const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; };
  yield;

  // Case, legs and plate. Whatever is finished like the case changes with it.
  const coated: THREE.Mesh[] = [], finished = (geo: THREE.BufferGeometry, name: string) => lay(soften(geo), WAYS[name] ?? 'wide', name === 'Rim' || name === 'Arms' ? 0 : name === 'Fallboard' ? 0.11 : (name.length * 0.137 + name.charCodeAt(0) * 0.071) % 1), put = (g: THREE.Object3D, l: C.Part[]) => l.map(p => { const o = add(g, p.finish === 'paint' ? finished(p.geo, p.name) : p.geo, p.finish === 'paint' ? paint : p.finish === 'board' ? spruce : mat[p.finish]); o.name = p.name; if (p.finish === 'paint') coated.push(o); return o; });
  for (const o of put(caseG, C.body())) if (o.name === 'Soundboard') { o.rotation.y = C.TILT; boardG.add(o); } else if (o.name === 'Ribs') boardG.add(o); put(legsG, C.legs());
  const cloth_ = caseG.children.find(o => o.name === 'Key cloth')!; cloth_.layers.enable(PANEL); const { z: bz, low, high, lean: back, x0, x1 } = C.BOARD, mid = (low + high) / 2, mirror = new Panel({ at: new THREE.Vector3(X((x0 + x1) / 2), Y(mid), Z(bz - back * (mid - low))), n: new THREE.Vector3(0, back, 1).normalize(), x: new THREE.Vector3((x1 - x0) / 2 * K, 0, 0), y: new THREE.Vector3(0, 1, -back).normalize().multiplyScalar((high - low) / 2 * K) }, round.u);
  yield;
  const pedals = [-58, 0, 58].map(x => { const g = new THREE.Group(); g.position.set(X(x), Y(-610), Z(204)); add(g, C.pedal(), mat.brass); legsG.add(g); return g; });
  yield;
  const signs: THREE.Mesh[] = []; for (const [w, x, y, z, turn] of [[372, EDGE[1] + 0.6, 199, 80, 1], [324, 5, 173.8, C.board(173.8)[0] + 0.85, 0]] as const) { const o = inlay(w, turn ? '#e0bc7c' : '#ffdc98', turn ? 3.6 : 2.75, !turn); if (turn) signs.push(o); o.position.set(X(x), Y(y), Z(z)); o.rotation.set(turn ? 0 : -C.BOARD.lean, turn * Math.PI / 2, 0); caseG.add(o); }
  yield;
  const small = /pins|Coils|Agraffes|slots|panel|Name|Crest/; for (const p of yield* plates()) add(p.name.startsWith('Bridge') ? boardG : plateG, p.geo, mat[p.finish], !small.test(p.name) || p.name === 'Tuning pins').name = p.name;

  // Strings: every one of them, front, speaking and back lengths.
  const { T, table, uSolo, uGlow, pixel, fanMat, sweep } = yield* swinging(stringsG, { near, far, count, thick, space: SPACE, wrapped: BASS, K, at: p => [X(p[0]), Y(p[1]), Z(p[2])], pit: deep.u.uPit });
  const ends = add(stringsG, merge(Array.from({ length: KEYS }, (_, i) => tails(i)).flat()), mat.wire, false);
  yield;
  yield;

  // Keys, one by one, so they can be picked.
  const caps = Array.from({ length: KEYS }, (_, i) => { const m = (isBlack(i) ? mat.ebony : mat.ivory).clone() as THREE.MeshStandardMaterial; m.emissive = zoneColor[zoneOf(i + LOW)].clone(); m.emissiveIntensity = 0; const o = add(keysG, mark(keyTop(i), i, isBlack(i), 0.0058), m); o.matrixAutoUpdate = false; o.userData.key = i; add(o, keyBody(i), mat.key); return o; });
  yield;
  // The whole keyboard is drawn at once, and so is each kind of damper part. The single keys above are there to be picked, and to be seen when one stands alone.
  const board = keyboard(mat.ivory as THREE.MeshStandardMaterial, mat.ebony as THREE.MeshStandardMaterial);
  yield;
  const stick = wood('spruce', 0xeed9b0, 0xb98a55, 0.0175); stick.userData.pit = [0.05, 0.035, 0.03]; const tops = topsOf(keysG, caps, isBlack, sunk(board, deep)), dark = blacks(keysG, caps, isBlack, keyboard(mat.ivory as THREE.MeshStandardMaterial, mat.ebony as THREE.MeshStandardMaterial)), sticks = batch(keysG, caps.map(c => (c.children[0] as THREE.Mesh).geometry), sunk(stick, deep)); tops.layers.enable(PANEL); const down = new Float32Array(KEYS).fill(-1), hue4 = new THREE.Vector4();
  yield;
  for (const p of rails(1340, 25)) add(p.name === 'Keybed' || p.name === 'Key frame' || p.name.includes('felt') ? keysG : actionG, p.geo, mat[p.finish]);
  yield;
  // Hardly any light gets down between the strings: a veil just under them stands in for that. Hammers come up through it when they strike.
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(1360 * K, 260 * K).rotateX(-Math.PI / 2).translate(X(30), Y(190), Z(42)), new THREE.MeshBasicMaterial({ color: 0x0a0705, transparent: true, opacity: 0.72, depthWrite: false })), shade = woollen(0x5b5347); veil.renderOrder = -0.5; actionG.add(veil);
  yield;
  // Everything that is the same for every key, once per key and part.
  type Row = { on: Rides; mesh: THREE.InstancedMesh; keys: number[] }; const rows: Row[] = [], M = new THREE.Matrix4(), HOLD = new THREE.Matrix4();
  const row = (g: THREE.Group, parts: Part[], on: Rides, finish: Stuff, keys: number[]) => { const mine = parts.filter(p => p.on === on && p.finish === finish); if (!mine.length) return; const m = new THREE.InstancedMesh(merge(mine.map(p => p.geo)), mat[finish], keys.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); rows.push({ on, mesh: m, keys }); };
  const everyKey = Array.from({ length: KEYS }, (_, i) => i), same = [...solids(0).filter(p => !p.own), ...flanges()], stuffs = [...new Set(same.map(p => p.finish))]; for (const on of ['still', 'key', 'wippen', 'jack', 'hammer'] as Rides[]) for (const f of stuffs) row(on === 'key' ? keysG : actionG, same, on, f, everyKey);
  yield;
  const felts = Array.from({ length: DAMPED }, (_, i) => damper(i)), dampers = [...new Set(felts[0].map(p => `${p.on} ${p.finish}`))].map(k => { const [on, finish] = k.split(' ') as [Rides, Stuff], m = finish === 'felt' ? shade : sunk((mat[finish] as THREE.MeshStandardMaterial).clone(), deep); return { on, mesh: batch(on === 'lever' ? actionG : dampersG, felts.map(l => merge(l.filter(p => p.on === on && p.finish === finish).map(p => p.geo))), m) }; });
  yield;
  // From outside nobody sees into the action, and it is more than half of all there is to draw.
  const hidden = [...rows.filter(r => r.on !== 'hammer').map(r => r.mesh), ...dampers.filter(d => d.on === 'lever').map(d => d.mesh), sticks], hammers = rows.filter(r => r.on === 'hammer').map(r => r.mesh); let within = true; const middle = new THREE.Vector3(0, 0.6, 4.3);
  /** Tells the piano where it is looked at from. */
  function seen(eye: THREE.Vector3) { const on = e.explode > 0.001 || eye.distanceTo(middle) < 13; if (solo >= 0 || on === within) return false; within = on; for (const o of hidden) o.visible = on; for (const o of hammers) o.castShadow = on; return true; }

  // Lid on its prop, and a music desk.
  const OPEN = 30.5 * Math.PI / 180, hinge = new THREE.Group(); hinge.position.set(X(EDGE[0]), Y(TOP + 3), 0); lidG.add(hinge); const flap = new THREE.Group(); flap.position.set(0, 21 * K, Z(-6)); hinge.add(flap); for (const o of put(hinge, C.lid())) if (o.name === 'Folded front') { o.position.copy(flap.position).negate(); flap.add(o); } const reach = 1150 * K, prop = add(lidG, finished(C.prop(new THREE.Vector3(X(719), Y(TOP - 58), Z(-95)), new THREE.Vector3(X(EDGE[0]) + Math.cos(OPEN) * reach, Y(TOP + 1) + Math.sin(OPEN) * reach, Z(-95))), 'Legs'), paint); coated.push(prop); put(deskG, C.desk());
  yield;

  // One key on its own, on a painted floor.
  const pool = document.createElement('canvas'); pool.width = pool.height = 128; { const x = pool.getContext('2d')!, g = x.createRadialGradient(64, 64, 10, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#999'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const cloth = new S({ color: 0x3a2a2c, roughness: 0.95, alphaMap: new THREE.CanvasTexture(pool), transparent: true, depthWrite: false, envMapIntensity: 0.35 }), ground = add(slabG, new THREE.PlaneGeometry(13, 10).rotateX(-Math.PI / 2).translate(0, Y(-34) - 0.002, Z(150)), cloth, false); ground.renderOrder = -1;
  yield;
  let solo = -1, dirty = true; const was = new Float32Array(KEYS * 3).fill(-9), lone: { on: Rides; mesh: THREE.Mesh; name: string }[] = [], white = new THREE.Color(), base = [(mat.ebony as THREE.MeshStandardMaterial).color, (mat.ivory as THREE.MeshStandardMaterial).color];

  /** Pose everything. Returns true while anything is still moving. */
  function pose(p: Pose, _dt: number) {
    let moving = false; const v = p.motion;
    for (let i = 0; i < KEYS; i++) {
      const press = p.press[i], h = p.exact ? p.hammer[i] : Math.max(p.hammer[i], lift(press)), damp = p.damp[i], a = i * 3;
      if (dirty || Math.abs(was[a] - press) > 1e-4 || Math.abs(was[a + 1] - h) > 1e-4 || Math.abs(was[a + 2] - damp) > 1e-4) {
        was[a] = press; was[a + 1] = h; was[a + 2] = damp; moving = true; const x = slot(i);
        for (const r of rows) if (dirty || r.on !== 'still') { r.mesh.setMatrixAt(i, M.makeTranslation(x, 0, 0).multiply(frameOf(r.on, press, h, damp))); r.mesh.instanceMatrix.needsUpdate = true; }
        caps[i].matrix.makeTranslation(x, 0, 0).multiply(frameOf('key', press)); caps[i].matrixWorldNeedsUpdate = true; tops.setMatrixAt(i, caps[i].matrix); dark.put(i, caps[i].matrix); sticks.setMatrixAt(i, caps[i].matrix); if (i < DAMPED) for (const d of dampers) d.mesh.setMatrixAt(i, M.makeTranslation(x, 0, 0).multiply(frameOf(d.on, press, h, damp)));
        if (i === solo) for (const o of lone) { o.mesh.matrix.makeTranslation(x, 0, 0).multiply(frameOf(o.on, press, h, damp)); if (p.squash && o.name === 'Hammer felt') { const [z, y] = [-PIN.hammer[0] * K, (176 - PIN.hammer[1]) * K]; o.mesh.matrix.multiply(HOLD.makeTranslation(0, y, z)).multiply(HOLD.makeScale(1, 1 - p.squash / (34 * K), 1)).multiply(HOLD.makeTranslation(0, -y, -z)); } o.mesh.matrixWorldNeedsUpdate = true; }
      }
      const k = v.scale[i], g = p.glow[i]; uGlow.value[i] = g; for (let m = 0, o = i * MODES * 4; m < MODES; m++, o += 4) { T[o] = v.mean(i, m) * k; T[o + 1] = v.smear(i, m) * k; } if (g > 0.003) moving = true;
      const mt = caps[i].material as THREE.MeshStandardMaterial, bl = isBlack(i); const sung = solo < 0 ? p.sung : undefined, dye = sung ? sung.level[i] : press, dyeOf = sung ? sung.hue[i] : zoneColor[zoneOf(i + LOW)]; mt.emissive.copy(dyeOf); mt.emissiveIntensity = dye * (solo >= 0 ? 0 : bl ? 0.5 : 0.16); mt.color.copy(base[bl ? 0 : 1]); if (solo < 0) mt.color.lerp(white.copy(dyeOf).multiplyScalar(0.62), dye * 0.94); const is = Math.fround(dye + dyeOf.r * 8); if (solo < 0 && down[i] !== is) { down[i] = is; tops.setColorAt(i, hue4.set(mt.color.r, mt.color.g, mt.color.b, dye)); dark.dye(i, hue4); }
    }
    sweep(); table.needsUpdate = true; if (solo < 0) round.keys(i => (caps[i].material as THREE.MeshStandardMaterial).color, i => p.press[i]); pedals[2].rotation.x = C.TREADLE.turn(p.pedal); dirty = false; return moving;
  }
  const groups = { lid: lidG, desk: deskG, dampers: dampersG, strings: stringsG, plate: plateG, board: boardG, action: actionG, keys: keysG, case: caseG, legs: legsG }, spread: Record<string, [number, number]> = { lid: [7.4, -1.4], desk: [7.2, 1.6], dampers: [6.2, 0], strings: [5.2, 0], plate: [4.1, 0], board: [2.4, -0.4], action: [2.2, 3.6], keys: [0.9, 4.2], case: [0, 0], legs: [0, 0] };
  const e = { explode: 0, lift: 0 };
  /** explode 0..1 separates the layers; the last number 0..1 takes the lid away, and the one between them shuts it. */
  function layout(explode: number, shut: number, off: number) {
    Object.assign(e, { explode, lift: off }); for (const [k, g] of Object.entries(groups)) { const [y, z] = spread[k]; g.position.set(0, solo < 0 ? y * explode : 0, solo < 0 ? z * explode : 0); }
    lidG.position.y += off * 6; lidG.position.x = -off * 3; lidG.visible = solo < 0 && off < 0.98; hinge.rotation.z = OPEN * (1 - explode) * (1 - Math.min(1, shut * 1.6)); flap.rotation.x = Math.PI * Math.max(0, shut * 1.6 - 0.6); const up = Math.max(0, 1 - explode / 0.16), foot = Y(TOP - 58); prop.visible = up > 0 && shut < 0.02; prop.scale.y = Math.max(0.01, up); prop.position.set(0, foot * (1 - prop.scale.y) - spread.lid[0] * explode, -spread.lid[1] * explode); veil.visible = up > 0; veil.material.opacity = 0.72 * up; // the prop sinks into the case
    deskG.visible = lidG.visible && shut < 0.02; if (off) deskG.position.y += off * 5;
  }
  function setSolo(i: number) {
    solo = i; uSolo.value = i; dirty = true; const on = i >= 0; for (const g of [caseG, legsG, keysG, actionG, boardG, plateG, dampersG, deskG]) g.visible = !on; ends.visible = !on; slabG.visible = on; slabG.position.x = on ? slot(i) : 0; for (const o of lone) { soloG.remove(o.mesh); } lone.length = 0;
    if (on) for (const p of [...solids(i), ...shared(i)]) if (p.name !== 'String') { const o = add(soloG, p.geo, mat[p.finish]); o.matrixAutoUpdate = false; lone.push({ on: p.on, mesh: o, name: p.name }); } layout(e.explode, 0, e.lift);
    // The single key can still be clicked.
    caps.forEach((c, k) => { c.visible = !on || k === i; c.traverse(o => o.layers.set(on ? 0 : 1)); }); for (const b of [tops, sticks, ...dampers.map(d => d.mesh)]) for (let k = 0; k < b.instanceCount; k++) b.setVisibleAt(k, true); keysG.visible = true; for (const o of hidden) o.visible = true; for (const o of hammers) o.castShadow = true; within = true; for (const c of keysG.children) c.visible = !on || c === caps[i]; if (on) for (const o of [...lone]) if (o.name === 'Key' || o.name === 'Key cap') { soloG.remove(o.mesh); lone.splice(lone.indexOf(o), 1); }
  }
  function finish(f: Finish) { if (f !== 'walnut') { const [c, r, k, q, w] = PAINT[f]; paint.color.setHex(c); Object.assign(paint, { roughness: r, clearcoat: k, clearcoatRoughness: q, specularIntensity: k ? 0.15 : 0.7, ior: k ? 1.5 : 1.62 }); paint.userData.satin.value = w; } round.u.uPanelLit.value = f === 'ebony' ? 1.3 : f === 'walnut' ? 1.4 : 1.9; for (const o of coated) o.material = f === 'walnut' ? grain : paint; for (const o of signs) o.visible = f !== 'ebony'; } // satin ones of the seventies have no name on the side
  finish('black'); setSolo(-1); layout(0, 0, 0);
  return { all, caps, treadle: C.TREADLE, /** What the tops of the keys are drawn with. */ ivories: [board] as THREE.MeshStandardMaterial[], /** Where the board behind the keys stands and how high it reaches: they mirror it and not the room. */ wall: [Z(C.BOARD.z), Y(246)] as const, cloth, around: round, /** The board behind the keys. */ mirror, deep, seen, pose, layout, setSolo, finish, groups, fanMat, pixel, floor: Y(FLOOR), /** Half the size of the shadow under it. */ foot: [4.4, 7.8], gilt: [mat.gold, mat.brass] as THREE.MeshStandardMaterial[], height: undefined as ((i: number) => number) | undefined, get solo() { return solo; } };
}
export const build = () => whole(building());
