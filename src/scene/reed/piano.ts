// Assembles the reed piano and poses every moving part from the playing state. Same shape as ../piano.ts.
import * as THREE from 'three'; import { whole } from '../slices.ts'; import { batched } from '../coarse.ts'; import { blacks, keyboard, topsOf } from '../../string/keyboard.ts';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tines, reeds, KEYS, LOW, zoneOf } from '../../audio/engine.ts'; import { ZONES } from '../../palette.ts';
import { tolex, type Pose } from '../piano.ts'; import { extruded, felt as woollen, ply, stained, wood } from '../materials.ts'; import { hollow, sunk } from '../hollow.ts'; import { mark } from '../wear.ts';
import * as G from './parts.ts'; import * as C from './case.ts'; import { K, Y, Z, slot, PIVOT, HALF, root, across } from './parts.ts'; import { turns } from './linkage.ts'; import { floor, frames, lift, solids, type Part, type Rides } from './solo.ts';

/** Lids of the 1970s, and white, a popular repaint. */
export const FINISHES = { black: 'Black', beige: 'Beige', red: 'Red', green: 'Forest green', white: 'White' } as const;
export type Finish = keyof typeof FINISHES;
const PAINT: Record<Finish, number> = { black: 0x17171a, beige: 0xc9b48c, red: 0xa3161a, green: 0x1d3a2b, white: 0xb9b6ad }, zoneColor = ZONES.map(c => new THREE.Color(c));

export function* building() {
  const all = new THREE.Group(), grp = () => { const g = new THREE.Group(); all.add(g); return g; };
  const caseG = grp(), legsG = grp(), keysG = grp(), hammersG = grp(), harpG = grp(), dampersG = grp(), ampG = grp(), coverG = grp(), slabG = grp();
  const bump = tolex(), S = THREE.MeshStandardMaterial, D = THREE.DoubleSide; bump.repeat.set(2.6, 2.6);
  const mat = {
    shell: new S({ color: PAINT.black, roughness: 0.46, bumpMap: bump, bumpScale: 0.45 }), pan: new S({ color: 0x141416, roughness: 0.55 }), black: new S({ color: 0x121113, roughness: 0.45, metalness: 0.1 }),
    chrome: new S({ color: 0xe9ecf0, roughness: 0.09, metalness: 1 }), steel: new S({ color: 0xe6e8ec, roughness: 0.22, metalness: 1 }), zinc: new S({ color: 0xd8cfae, roughness: 0.3, metalness: 1 }), reed: new S({ color: 0xc4c7cc, roughness: 0.27, metalness: 1, envMapIntensity: 1.3 }),
    alu: extruded(0xd3d5d8, 0.34), cast: new S({ color: 0xb2bccb, roughness: 0.52, metalness: 0.5, bumpMap: bump, bumpScale: 0.09 }), sheet: new S({ color: 0xc3c6ca, roughness: 0.4, metalness: 0.62 }),
    keyWood: stained(wood('spruce', 0xeed9b0, 0xb98a55, 0.0175)), pine: wood('pine', 0xdfc294, 0xa87a48, 0.034, 'x', 0.6), beech: wood('beech', 0xd9b083, 0xae7a4b, 0.021, 'x', 0.55), rail: wood('maple-rail', 0xe3c290, 0xbd9058, 0.026, 'x', 0.42), maple: wood('maple', 0xe9cfa2, 0xc39a66, 0.024, 'z', 0.46), upright: wood('maple-up', 0xe9cfa2, 0xc39a66, 0.024, 'y', 0.46), ply: ply(),
    ivory: new S({ color: 0xc9bfaa, roughness: 0.4, envMapIntensity: 0.55 }), ebony: new S({ color: 0x141315, roughness: 0.3 }), nylon: new S({ color: 0xe9e4d6, roughness: 0.5 }), rubber: new S({ color: 0x8f959c, roughness: 0.7 }), dark: new S({ color: 0x241f20, roughness: 0.85 }), paper: new S({ color: 0x2b2a2c, roughness: 0.95 }), board: new S({ color: 0x6b3f22, roughness: 0.6 }), tin: new S({ color: 0x2a2c33, roughness: 0.4, metalness: 0.3 }), tan: new S({ color: 0xb98a4c, roughness: 0.5 }),
    felt: woollen(0xa8232b), greenFelt: woollen(0x2a6b4f), cream: woollen(0xe9dfc8),
  };
  yield;
  const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; };
  const inst = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, n = KEYS, shadow = true) => { const o = new THREE.InstancedMesh(geo, m, n); o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(o); return o; };
  const each = (f: (i: number) => THREE.BufferGeometry) => G.merge(Array.from({ length: KEYS }, (_, i) => f(i).translate(slot(i), 0, 0)));
  const batch = (g: THREE.Object3D, f: (i: number) => THREE.BufferGeometry, m: THREE.Material) => { const b = batched(Array.from({ length: KEYS }, (_, i) => f(i)), m.clone()); (b.material as THREE.Material).onBeforeCompile = m.onBeforeCompile; (b.material as THREE.Material).customProgramCacheKey = m.customProgramCacheKey; g.add(b); return b; };

  // Case: a black tray, the keybed, and the lid moulded in one with its cheeks and the slip in front of the keys.
  const paint: THREE.Mesh[] = []; add(caseG, C.pan(), mat.pan); add(caseG, C.trim(), mat.steel); const floorboard = add(caseG, G.prof(G.keybed, 9.99), mat.ply); for (const r of [G.frontRim, G.backRim]) add(caseG, G.prof(r, 9.99, { bevel: 0.004 }), mat.pine);
  paint.push(add(coverG, C.lid(), mat.shell), add(caseG, G.prof(G.slip, 2 * HALF - 0.04, { bevel: 0.008, round: 2 }), mat.shell)); for (const s of [-1, 1]) paint.push(add(caseG, across(G.cheek, s < 0 ? -G.CHEEK[1] : G.CHEEK[0], s < 0 ? -G.CHEEK[0] : G.CHEEK[1], { bevel: 0.03, round: 9 }), mat.shell));
  yield;
  // Panel, lettering and the two perforated grilles.
  const sheet = (w: number, h: number, px: number, draw: (x: CanvasRenderingContext2D, W: number, H: number) => void) => { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); draw(c.getContext('2d')!, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new S({ map: t, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })); };
  const { w: PW, h: PH, t: PT, out: PO } = C.PANEL; C.place(add(coverG, C.panel(), mat.alu), 0, PT, PO + 0.017); const KNOBS = [-1.98, -1.36];
  const print = sheet(PW - 0.06, PH - 0.05, 2048, (x, W, H) => {
    const u = W / (PW - 0.06), X = (v: number) => W / 2 + v * u; x.strokeStyle = x.fillStyle = '#1b1a1c'; x.lineWidth = H * 0.022; x.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H * 0.88); x.lineWidth = H * 0.016; x.beginPath(); x.moveTo(H * 0.16, H * 0.54); x.lineTo(X(0.74), H * 0.54); x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${H * 0.095}px Figtree, sans-serif`; (x as { letterSpacing?: string }).letterSpacing = `${H * 0.012}px`; ['VOLUME', 'VIBRATO'].forEach((s, k) => x.fillText(s, X(KNOBS[k]), H * 0.2)); (x as { letterSpacing?: string }).letterSpacing = '0px'; x.textAlign = 'left'; x.font = `${H * 0.5}px Caprasimo, serif`; x.fillText('Open Tine', X(0.9), H * 0.44); ZONES.forEach((c, k) => { x.fillStyle = c; x.fillRect(X(0.91) + k * u * 0.262, H * 0.78, u * 0.245, H * 0.06); });
  }); C.place(print, 0, PT, PO + 0.0345); coverG.add(print);
  yield;
  const lamp = add(coverG, new THREE.SphereGeometry(0.022, 14, 10), new S({ color: 0xffa040, emissive: 0xff8a2a, emissiveIntensity: 1.4 }), false); C.place(lamp, -1.67, PT - 0.03, PO + 0.034);
  for (const s of [-1, 1]) {
    const g = sheet(1.5, 0.62, 1024, (x, W, H) => { const nx = 38, ny = 19, a = W / nx, b = H / ny; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const px = (i + 0.5) * a, py = (j + 0.5) * b; x.fillStyle = 'rgba(255,255,255,.13)'; x.beginPath(); x.roundRect(px - a * 0.3, py - b * 0.17, a * 0.6, b * 0.5, b * 0.2); x.fill(); x.fillStyle = 'rgba(3,3,4,.96)'; x.beginPath(); x.roundRect(px - a * 0.3, py - b * 0.25, a * 0.6, b * 0.5, b * 0.2); x.fill(); } }); C.place(g, s * 3.76, 0.52, 0.003); coverG.add(g);
    for (const a of [-1, 1]) for (const b of [0, 1]) C.place(add(coverG, new THREE.SphereGeometry(0.03, 14, 8).scale(1, 1, 0.45), mat.black), s * 3.76 + a * 0.8, 0.08 + b * 0.88, 0.002);
  }
  yield;

  // Legs and sustain pedal.
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), FLOOR = C.FLOOR; for (const s of [-1, 1]) for (const f of [-1, 1]) { add(legsG, C.leg(V(s * 4.42, -0.02, f * 1.72), V(s * 5.02, FLOOR, f * 2.25)), mat.chrome); add(legsG, G.rod(0.125, 0.05, 24, 0.14).translate(s * 5.02, FLOOR + 0.025, f * 2.25), mat.black); add(legsG, G.box(0.7, 0.05, 0.7, s * 4.42, -0.04, f * 1.72), mat.black); }
  const pedal = new THREE.Group(), treadle = new THREE.Group(); pedal.position.set(-0.5, FLOOR, 0.5); legsG.add(pedal); add(pedal, new RoundedBoxGeometry(1.06, 0.03, 3.6, 2, 0.012).translate(0, 0.015, 0.95), mat.pan); add(pedal, C.housing(), mat.black); treadle.position.set(0, 0.36, 0.42); pedal.add(treadle); add(treadle, C.treadle(), mat.chrome);
  add(legsG, G.capped(new THREE.CatmullRomCurve3([V(-0.5, FLOOR + 0.82, 0.35), V(-0.5, FLOOR + 1.7, 0.1), V(-0.72, -3.4, -0.75), V(-0.62, -1.2, -1.45), V(-0.6, -0.02, -1.6)]), 60, 0.036), mat.black); add(legsG, G.rod(0.075, 0.24, 18).translate(-0.6, -0.12, -1.6), mat.chrome); add(legsG, G.rod(0.07, 0.12, 18).translate(-0.5, FLOOR + 0.87, 0.35), mat.chrome); 
  yield;

  // Keys.
  const caps = Array.from({ length: KEYS }, (_, i) => { const m = (G.isBlack(i) ? mat.ebony : mat.ivory).clone(); m.emissive = zoneColor[zoneOf(i + LOW)].clone(); m.emissiveIntensity = 0; const o = add(keysG, mark(G.keyTop(i), i, G.isBlack(i), G.WHITE / 23.56), m), p = G.pivotOf(i); o.position.set(slot(i), Y(p[1]), Z(p[0])); o.userData.key = i; return o; });
  yield;
  const box = caps.reduce((b, c) => b.expandByObject(c), new THREE.Box3()), deep = hollow({ x0: box.min.x - 0.3, x1: box.max.x + 0.3, z0: box.min.z - 0.4, z1: box.max.z + 0.3 }); for (const c of caps) { sunk(c.material as THREE.MeshStandardMaterial, deep); c.layers.set(1); }
  /* the whole keyboard is drawn at once. The single keys are there to be picked, and to be seen when one stands alone */ const board = sunk(keyboard(mat.ivory, mat.ebony, true), deep), tops = topsOf(keysG, caps, G.isBlack, board), dark = blacks(keysG, caps, G.isBlack, board), down = new Float32Array(KEYS).fill(-1), hue4 = new THREE.Vector4();
  yield;
  /* the board they stand on, which shows through the gaps between them */ { const m = mat.ply.clone(); m.onBeforeCompile = mat.ply.onBeforeCompile; m.customProgramCacheKey = mat.ply.customProgramCacheKey; floorboard.material = sunk(m, deep); }
  const stick = batch(keysG, i => G.keyBody(i), mat.keyWood), pads = batch(keysG, G.keyPad, mat.cream), bushes = batch(keysG, G.bushing, mat.felt);
  yield;
  const beds = [add(keysG, G.prof(G.frontRail, 9, { bevel: 0.004 }), mat.beech), add(keysG, G.prof(G.balanceRail, 9, { bevel: 0.004 }), mat.beech), add(keysG, G.prof(G.keyCloth, 9), mat.greenFelt), add(keysG, G.prof(G.whipStop, 9), mat.greenFelt)];
  const pins = add(keysG, G.merge(Array.from({ length: KEYS }, (_, i) => { const [x, z] = G.frontPin(i), b = G.pivotOf(i); return G.merge([G.pinAt(752, 806, z).translate(slot(i) + x, 0, 0), G.pinAt(G.isBlack(i) ? 729 : 726, 806, b[0]).translate(slot(i), 0, 0)]); })), mat.steel);
  const punches = add(keysG, G.merge(Array.from({ length: KEYS }, (_, i) => { const [x, z] = G.frontPin(i), b = G.pivotOf(i), k = G.isBlack(i); return G.merge([G.punching(0.062, (k ? 5.4 : 6) * K).translate(slot(i) + x, Y(k ? 790 : 786), Z(z)), G.punching(0.038, (783 - b[1]) * K).translate(slot(i), Y(784), Z(b[0]))]); })), mat.greenFelt);
  yield;

  // Action: butts and hammers, flies, whips and connecting rods. `moving` pairs each mesh with what it rides on.
  const moving: [THREE.InstancedMesh, Rides][] = [], part = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, on: Rides, shadow = true) => { const o = inst(g, geo, m, KEYS, shadow); moving.push([o, on]); return o; };
  const bf = G.buttFelt(), fy = G.fly(), wh = G.whip(), lk = G.link(), fl = G.flange(), wf = G.whipFlange(), lo = G.letOff(), df = G.damperFlange();
  part(hammersG, G.butt(), mat.maple, 'hammer'); part(hammersG, bf.stop, mat.felt, 'hammer', false); part(hammersG, bf.tooth, mat.greenFelt, 'hammer', false); part(hammersG, G.shank(), mat.upright, 'hammer'); const head = part(hammersG, G.hammerFelt(), mat.cream, 'hammer');
  part(hammersG, fy.wood, mat.upright, 'fly'); part(hammersG, fy.felt, mat.dark, 'fly', false); part(hammersG, G.jackSpring(), mat.steel, 'spring', false); part(hammersG, wh.wood, mat.maple, 'whip'); part(hammersG, wh.steel, mat.steel, 'whip', false); part(hammersG, lk.wood, mat.upright, 'rod'); part(hammersG, lk.steel, mat.steel, 'rod', false);
  for (const [g, m] of [[fl.wood, mat.maple], [fl.steel, mat.dark], [wf.wood, mat.maple], [wf.steel, mat.dark], [lo.steel, mat.steel]] as const) part(hammersG, g, m, 'still', m === mat.maple);
  const LONG = 8.94, rails = [add(hammersG, G.prof(G.mainRail, LONG, { bevel: 0.006 }), mat.rail), add(hammersG, G.prof(G.hammerRail, LONG, { bevel: 0.004 }), mat.rail), add(hammersG, G.prof(G.hammerRailFelt, LONG), mat.felt), ...[-1, 1].map(s => add(hammersG, across(G.frame, s < 0 ? -4.56 : 4.47, s < 0 ? -4.47 : 4.56, { bevel: 0.006, holes: G.frameHoles, round: 4 }), mat.cast))];
  yield;

  // Dampers. The levers hang on flanges screwed to a rail that the pedal turns.
  part(dampersG, G.lever(), mat.maple, 'damper'); part(dampersG, G.leverFelt(), mat.felt, 'damper', false); part(dampersG, G.grommet(), mat.rubber, 'damper', false); part(dampersG, G.clip(), mat.steel, 'damper', false); part(dampersG, df.wood, mat.maple, 'rail'); part(dampersG, df.steel, mat.dark, 'rail', false);
  const damp = batch(dampersG, G.damperFelt, mat.cream), rail = new THREE.Group(), RAIL = { at: PIVOT.rail }; dampersG.add(rail); add(rail, G.prof(G.damperRail, 8.92, { ...RAIL, bevel: 0.006 }), mat.rail); add(rail, G.prof(G.damperRailFelt, 8.9, RAIL), mat.greenFelt);
  yield;
  // Arm at the bass end of the rail, its spring, and the rod the pedal's cable pulls down.
  const ARM = -4.72; add(rail, across([[1128, 556], [1256, 556], [1262, 562], [1262, 592], [1256, 597], [1128, 597]], ARM - 0.02, ARM + 0.02, { ...RAIL, bevel: 0.004, round: 3 }), mat.sheet); add(rail, G.rod(0.016, 0.3, 16).rotateZ(Math.PI / 2).translate(ARM + 0.13, 0, 0), mat.steel); add(rail, G.rod(0.03, 0.09, 6).rotateZ(Math.PI / 2).translate(ARM - 0.05, 0, (1146.5 - 1240) * K), mat.steel);
  const pull = new THREE.Group(); hammersG.add(pull); add(pull, G.rod(0.018, 1.2, 14).translate(ARM - 0.07, Y(577) - 0.58, Z(1240)), mat.steel); add(pull, G.rod(0.085, 0.02, 24).translate(ARM - 0.07, Y(672), Z(1240)), mat.steel); const sustain = add(hammersG, G.coil(11, 0.066, 1, 0.011, 16, 6).rotateX(Math.PI / 2), mat.steel); add(hammersG, G.rod(0.09, 0.05, 6).translate(ARM - 0.07, Y(806), Z(1240)), mat.steel);

  yield;
  // Reed bars: two castings, the reeds' fixed ends under their screws, and the two pickup plates.
  const halves = [[-4.465, -0.012], [0.012, 4.465]] as const; rails.push(...halves.map(([a, b]) => add(harpG, across(G.casting, a, b, { bevel: 0.006 }), mat.cast)), ...halves.map(([a, b], h) => add(harpG, G.backBar(h as 0 | 1, a, b), mat.cast)), ...halves.flatMap(([a, b], h) => [a, b].map((x, k) => { const e = k ? -0.024 : 0.024, sx = h ? 1080 : 1108; return add(harpG, across(G.block(980, 583, sx, 602), x + Math.min(0, e * 2), x + Math.max(0, e * 2), { bevel: 0.004 }), mat.cast); })));
  yield;
  const plates = [add(harpG, G.comb(0), mat.alu), add(harpG, G.comb(1), mat.alu)], posts = G.POSTS.map(([k, z]) => G.post(k, z)), fixed: THREE.Mesh[] = [add(harpG, G.merge(posts.map(p => p.white)), mat.nylon), add(harpG, G.merge(posts.map(p => p.steel)), mat.steel), add(harpG, each(G.pad), mat.cast), ...plates];
  yield;
  const bases = batch(harpG, G.reedBase, mat.reed); part(harpG, G.reedScrew(), mat.zinc, 'still');
  yield;

  // Reeds. Each is a strip turned to the camera on which every pixel works out what share of the frame each face of the bar, and of the
  // solder on its tip, spent there. A slow swing draws a sharp steel reed, a fast one the blur a camera would record.
  const table = (f: (i: number, k: number) => number[]) => { const d = new Uint16Array(17 * KEYS * 4); for (let i = 0; i < KEYS; i++) for (let k = 0; k < 17; k++) f(i, k).forEach((v, c) => { d[(i * 17 + k) * 4 + c] = THREE.DataUtils.toHalfFloat(v); }); const t = new THREE.DataTexture(d, 17, KEYS, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { value: t }; }, shapes = table((i, k) => tines[i].shape.slice(0, 4).map(s => s[k]));
  const dyn = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(KEYS * n), n).setUsage(THREE.DynamicDrawUsage), swing = dyn(4), over = dyn(4), extra = dyn(3), size = dyn(4), solder = dyn(2), hue = dyn(3), pixel = { value: 0.0006 };
  reeds.forEach((r, i) => { zoneColor[zoneOf(i + LOW)].toArray(hue.array, i * 3); extra.setZ(i, i); size.setXYZW(i, r.width / 200, r.thick[0] / 200, r.thick[1] / 200, r.L / 100); solder.setXY(i, 1 - r.pyramid / r.L, G.solderTall(i)); });
  const shape = `attribute vec4 aSwing; attribute vec4 aOver; attribute vec3 aExtra; attribute vec4 aSize; attribute vec2 aSolder; attribute vec3 aHue; uniform sampler2D uShape; varying vec3 vHue; varying float vGlow; varying float vS;
    vec4 shapeAt(float s){ return texture2D(uShape, vec2((s*16.+.5)/17., (aExtra.z+.5)/${KEYS}.)); }`;
  const dress = (g: THREE.BufferGeometry) => { for (const [k, a] of [['aSwing', swing], ['aOver', over], ['aExtra', extra], ['aSize', size], ['aSolder', solder], ['aHue', hue]] as const) g.setAttribute(k, a); return g; };
  // Rows sit close together along the solder, whose ends are steep.
  const strip = new THREE.PlaneGeometry(2, 1, 1, 40).rotateX(-Math.PI / 2).translate(0, 0, -0.5), reedMat = new S({ color: 0xe2e4e8, roughness: 0.32, metalness: 0.72, envMapIntensity: 1.7, emissive: 0x24262b, transparent: true, depthWrite: false, side: D });
  yield;
  reedMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uShape: shapes, uPx: pixel });
    const vary = 'varying vec3 vA; varying vec3 vX; varying vec3 vU; varying vec3 vP; varying vec2 vTh; varying float vSw; varying float vV; varying float vSoft; varying vec4 vSize; varying vec2 vSol; varying vec2 vPz;';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPx;' + vary + shape).replace('#include <begin_vertex>', 'vec3 transformed=vec3(0.,0.,position.z);').replace('#include <project_vertex>', `
      float s=-position.z; vec4 sh=shapeAt(s); vS=s; vHue=aHue; vGlow=aSwing.w; vTh=vec2(aSwing.y,max(aSwing.z,aSwing.y+.02)); vSize=aSize; vSol=aSolder; vPz=vec2(projectionMatrix[2][2],projectionMatrix[3][2]);
      vec4 mvPosition=instanceMatrix*vec4(transformed,1.); mvPosition.y+=dot(aOver.xyz,sh.yzw); mvPosition.x+=aOver.w*sh.x; mvPosition=modelViewMatrix*mvPosition; vA=mvPosition.xyz;
      vec3 T=normalize((modelViewMatrix*vec4(0.,0.,-1.,0.)).xyz), E=normalize(-mvPosition.xyz); vU=normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz); vX=normalize((modelViewMatrix*vec4(1.,0.,0.,0.)).xyz); vP=normalize(cross(T,E));
      float k=dot(vU,vP), px=-mvPosition.z*uPx; vSw=aSwing.x*sh.x; vSoft=aExtra.x*abs(sh.y); vV=position.x*(aSize.x*abs(dot(vX,vP))+(aSize.y+aSolder.y+abs(vSw)+vSoft)*abs(k)+1.5*px); mvPosition.xyz+=vP*vV; gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + vary + `varying vec3 vHue; varying float vGlow; varying float vS; vec3 faceN; float tin;
      float span(float t,float a,float b){ float n=floor(t/6.2831853); t-=n*6.2831853; float w=b-a; return n*2.*w+clamp(t-a,0.,w)+clamp(t-6.2831853+b,0.,w); }
      /** Share of the frame that an edge reaching from -r to r, swinging by A, covers a pixel at y. */
      float seen(float y,float r,float sw){ float A=max(abs(sw),1e-5); if(sw<0.) y=-y; float b=acos(clamp((y-r)/A,-1.,1.)), a=acos(clamp((y+r)/A,-1.,1.)); return (span(vTh.y,a,b)-span(vTh.x,a,b))/(vTh.y-vTh.x); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float kx=dot(vX,vP), ku=dot(vU,vP), sw=vSw*ku, fw=fwidth(vV), w=vSize.x, t=mix(vSize.y,vSize.z,vS), g=(vS-vSol.x)/(1.-vSol.x), h=g>0.?vSol.y*clamp(min(g/.3,(1.-g)/.18),0.,1.):0., tw=mix(w,w*.5,h/max(vSol.y,1e-5)), all=0., best=-1.; vec3 E=normalize(-vA), away=vec3(0.); vec2 hit=vec2(0.); tin=0.;
        vec2 q[6]; q[0]=vec2(-w,-t); q[1]=vec2(w,-t); q[2]=vec2(w,t); q[3]=vec2(tw,t+h); q[4]=vec2(-tw,t+h); q[5]=vec2(-w,t);
        for(int j=0;j<6;j++){ vec2 a=q[j], b=j==5?q[0]:q[j+1], e=b-a; float len=length(e); if(len<1e-6) continue; vec3 n=(e.y*vX-e.x*vU)/len; if(dot(n,E)<=0.) continue;
          float qa=a.x*kx+a.y*ku, qb=b.x*kx+b.y*ku, mid=(qa+qb)*.5, r=abs(qb-qa)*.5, wide=r+vSoft*abs(ku), c=(seen(vV-mid-.25*fw,wide,sw)+seen(vV-mid+.25*fw,wide,sw))*.5*r/max(wide,1e-6); all+=c; away+=c*n; if(j>1&&j<5&&h>1e-5) tin+=c;
          if(c>best){ best=c; float m=sw*(sin(vTh.y)-sin(vTh.x))/(vTh.y-vTh.x), u=clamp((vV-m-qa)/(abs(qb-qa)<1e-6?1e-6:qb-qa),0.,1.); hit=mix(a,b,u)+vec2(0.,abs(ku)<1e-3?0.:m/ku); } }
        if(all<.004) discard; diffuseColor.a=min(1.,all); tin/=max(all,1e-4); faceN=normalize(away); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.87,.86),tin); vec3 at=vA+vX*hit.x+vU*hit.y; gl_FragDepth=clamp(.5-.5*(vPz.x*at.z+vPz.y)/at.z,0.,1.);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.36,tin);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=faceN;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vHue*vGlow*(.06+.8*vS*vS);');
  };
  const reed = inst(harpG, dress(strip), reedMat, KEYS, false); reed.renderOrder = 4;
  yield;
  // The space each reed is sweeping, as a faint glow.
  const fanMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: D, uniforms: { uGain: { value: 1 }, uShape: shapes },
    vertexShader: shape + `varying vec3 vN; varying vec3 vE; varying float vA;
      void main(){ float s=-position.z; vec4 sh=shapeAt(s); vS=s; vHue=aHue; float ry=abs(aSwing.x*sh.x)+abs(aExtra.y*sh.y)+.008, rx=aSize.x*1.12; vec4 p=instanceMatrix*vec4(0.,0.,position.z,1.); p.x+=position.x*rx; p.y+=position.y*ry; vGlow=aSwing.w;
      vN=normalize(normalMatrix*vec3(position.x/rx,position.y/ry,0.)); vec4 v=modelViewMatrix*p; vE=normalize(-v.xyz); vA=clamp(aSwing.w,0.,1.)*smoothstep(0.,.25,s)/(1.+ry*9.); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec3 vHue; varying float vGlow; varying float vS; varying vec3 vN; varying vec3 vE; varying float vA; uniform float uGain;
      void main(){ float e=1.-abs(dot(normalize(vN),vE)); gl_FragColor=vec4(vHue*(.06+.7*e*e*e)*vA*uGain,1.); }`,
  });
  const fan = inst(harpG, dress(new THREE.CylinderGeometry(1, 1, 1, 20, 24, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5)), fanMat, KEYS, false); fan.receiveShadow = false; fan.renderOrder = 3;

  yield;
  // Amplifier, speakers and the two controls, which stay with the piano when the lid comes off.
  const el = C.electronics(), sp = C.speaker(), kb = C.knob(); add(ampG, G.prof(C.tray, 8.9, { bevel: 0.002 }), mat.sheet); for (const [g, m] of [[el.board, mat.board], [el.standoff, mat.steel], [el.iron, mat.tin], [el.coil, mat.tan], [el.cans, mat.black], [el.parts, mat.tan], [el.silver, mat.steel], [el.disc, mat.tan], [el.bracket, mat.sheet]] as const) add(ampG, g, m); for (const w of el.wires) add(ampG, w.g, new S({ color: w.c, roughness: 0.6 }));
  for (const s of [-1, 1]) { const g = new THREE.Group(); C.place(g, s * 3.5, 0.5, -0.115); ampG.add(g); add(g, sp.frame, mat.sheet); add(g, sp.cone, mat.paper); add(g, sp.cap, mat.dark); for (const e of [-1, 1]) add(ampG, across([[752, 690], [775, 690], [775, 687], [755, 687], [755, 640], [752, 640]], s * 3.5 + e * 0.5 - 0.08, s * 3.5 + e * 0.5 + 0.08), mat.sheet); }
  const knobs = KNOBS.map((x, k) => { const g = new THREE.Group(); C.place(g, x, PT - 0.03, PO + 0.03); ampG.add(g); add(g, kb.skirt, mat.chrome); const t = new THREE.Group(); t.rotation.z = [-0.9, 1.6][k]; g.add(t); add(t, kb.body, mat.black); add(t, kb.cap, mat.chrome); add(t, kb.mark, mat.ivory); return g; });
  yield;

  // The single key, with a slice of what carries it, made the first time each key is taken out.
  const FINISH = { ply: mat.ply, pine: mat.pine, beech: mat.beech, maple: mat.rail, keyWood: mat.keyWood, alu: mat.alu, cast: mat.cast, steel: mat.steel, dark: mat.dark, felt: mat.felt, greenFelt: mat.greenFelt, cream: mat.cream, ivory: mat.ivory, ebony: mat.ebony, rubber: mat.rubber, nylon: mat.nylon, reed: mat.reed };
  const soloKey = new THREE.Group(), soloRail = new THREE.Group(), own = new Map<number, { still: THREE.Group; key: THREE.Group }>(); let made = false; soloKey.matrixAutoUpdate = soloRail.matrixAutoUpdate = false; slabG.add(soloKey, soloRail); slabG.visible = false;
  const fit = (parts: Part[], on: Rides, g: THREE.Group) => { const mine = parts.filter(p => p.on === on && p.name !== 'Key cap'); for (const k of new Set(mine.map(p => p.finish))) add(g, G.merge(mine.filter(p => p.finish === k).map(p => p.geo)), FINISH[k]).name = k; return g; };
  const slab = (i: number) => { if (!own.has(i)) { const q = solids(i), o = q.filter(p => p.own); if (!made) { const c = q.filter(p => !p.own); fit(c, 'still', slabG); fit(c, 'rail', soloRail); made = true; } const k = { still: fit(o, 'still', new THREE.Group()), key: fit(o, 'key', new THREE.Group()) }; slabG.add(k.still); soloKey.add(k.key); own.set(i, k); } for (const [n, k] of own) k.still.visible = k.key.visible = n === i; slabG.position.x = slot(i); };
  const pool = document.createElement('canvas'); { pool.width = pool.height = 256; const x = pool.getContext('2d')!, g = x.createRadialGradient(128, 128, 0, 128, 128, 128); for (let k = 0; k <= 10; k++) { const v = Math.round(255 * Math.pow(Math.cos(k / 10 * Math.PI / 2), 2)); g.addColorStop(k / 10, `rgb(${v},${v},${v})`); } x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  const cloth = new S({ color: 0x3a2a2c, roughness: 0.95, alphaMap: new THREE.CanvasTexture(pool), transparent: true, depthWrite: false, envMapIntensity: 0.35 }), ground = add(slabG, new THREE.PlaneGeometry(15, 11).rotateX(-Math.PI / 2).translate(0, -0.002, 0), cloth, false); ground.renderOrder = -1;
  yield;

  const o = new THREE.Object3D(), m4 = new THREE.Matrix4(), q = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color(), at = frames(turns(0, 0, 0), false);
  let solo = -1, dirty = true; const was = new Float32Array(KEYS * 3).fill(-9), flown = new Uint8Array(KEYS), y = new Float32Array(8);
  const still = () => { reeds.forEach((r, i) => { const hide = solo >= 0 && i !== solo; o.position.set(slot(i), G.reedY(i), Z(root(i))); o.rotation.set(G.lean(i), 0, 0); o.scale.set(1, 1, r.L / 100); o.updateMatrix(); for (const m of [reed, fan]) { m.setMatrixAt(i, hide ? zero : o.matrix); m.instanceMatrix.needsUpdate = true; } bases.setMatrixAt(i, m4.makeTranslation(slot(i), 0, 0)); }); };

  /** Pose everything. Returns true while anything is still moving. */
  function pose(p: Pose, dt: number) {
    let busy = false; const v = p.motion;
    for (let i = 0; i < KEYS; i++) {
      // The player's hammer flies to 1 at the reed. Here it is carried up by the fly, let go, and caught lower down until the key comes up.
      const P = p.press[i], H = p.hammer[i]; if (H > 0.95) flown[i] = 1; else if (P < 0.25) flown[i] = 0; const rest = Math.min(0.88, P * 0.88), low = flown[i] ? Math.min(floor(P, true), lift(P)) : lift(P), h = p.exact ? H : low + Math.max(0, H - rest) / (1 - rest) * (1 - low), a = i * 3;
      if (dirty || Math.abs(was[a] - P) > 1e-4 || Math.abs(was[a + 1] - h) > 1e-4 || Math.abs(was[a + 2] - p.pedal) > 1e-4) {
        was[a] = P; was[a + 1] = h; was[a + 2] = p.pedal; busy = true; const hide = solo >= 0 && i !== solo, black = G.isBlack(i); frames(turns(P, h, p.pedal), black, at);
        if (i === solo) { soloKey.matrix.copy(at.key); soloKey.matrixWorldNeedsUpdate = true; } for (const m of Object.values(at)) m.elements[12] = slot(i); caps[i].rotation.x = Math.atan2(at.key.elements[6], at.key.elements[5]); caps[i].updateMatrix(); tops.setMatrixAt(i, caps[i].matrix); dark.put(i, caps[i].matrix); for (const b of [stick, pads, bushes]) b.setMatrixAt(i, at.key); damp.setMatrixAt(i, at.damper); bushes.setVisibleAt(i, !hide); for (const b of [stick, pads, bases]) b.setVisibleAt(i, solo < 0); damp.setVisibleAt(i, !hide);
        for (const [m, on] of moving) m.setMatrixAt(i, hide ? zero : at[on]);
        if (i === solo && p.squash) { const by = (PIVOT.butt[1] - 603) * K, bz = (PIVOT.butt[0] - 1006) * K, up = G.SWING; head.setMatrixAt(i, m4.copy(at.hammer).multiply(o.matrix.makeRotationX(up)).multiply(o.matrix.makeTranslation(0, by, bz)).multiply(o.matrix.makeScale(1, 1 - p.squash / 0.18, 1)).multiply(o.matrix.makeTranslation(0, -by, -bz)).multiply(o.matrix.makeRotationX(-up))); }
      }
      // Reed: every mode where the slow clock has it, at one enlargement for the whole key.
      const k = v.scale[i], n = i * 8; for (let m = 0; m < 8; m++) y[m] = v.mean(i, m) * k; swing.setXYZW(i, v.size[n] * k, v.from[n], v.to[n], p.glow[i]); over.setXYZW(i, y[1], y[2], y[3], y[4]); extra.setXY(i, (v.smear(i, 1) + v.smear(i, 2)) * k, v.size[n + 1] * k); if (p.glow[i] > 0.003) busy = true;
      caps[i].visible = solo < 0 || solo === i; const mt = caps[i].material as THREE.MeshStandardMaterial; const sung = solo < 0 ? p.sung : undefined, dye = sung ? sung.level[i] : P, dyeOf = sung ? sung.hue[i] : zoneColor[zoneOf(i + LOW)]; mt.emissive.copy(dyeOf); mt.emissiveIntensity = dye * (G.isBlack(i) ? 0.5 : solo < 0 ? 0.16 : 0); mt.color.copy(G.isBlack(i) ? mat.ebony.color : mat.ivory.color); if (solo < 0) mt.color.lerp(col.copy(dyeOf).multiplyScalar(0.62), dye * 0.94); const is = Math.fround(dye + dyeOf.r * 8); if (solo < 0 && down[i] !== is) { down[i] = is; tops.setColorAt(i, hue4.set(mt.color.r, mt.color.g, mt.color.b, dye)); dark.dye(i, hue4); }
    }
    if (busy || dirty) for (const [m] of moving) m.instanceMatrix.needsUpdate = true; swing.needsUpdate = over.needsUpdate = extra.needsUpdate = true;
    const r = turns(0, 0, p.pedal).rail; for (const g of [rail]) { g.position.set(0, Y(PIVOT.rail[1]), Z(PIVOT.rail[0])); g.rotation.x = r; } soloRail.matrix.makeRotationX(r).setPosition(0, Y(PIVOT.rail[1]), Z(PIVOT.rail[0])); soloRail.matrixWorldNeedsUpdate = true; const drop = 93.5 * K * Math.sin(-r); pull.position.y = -drop; const seat = Y(672) - drop - 0.01, foot = Y(801); sustain.position.set(ARM - 0.07, (seat + foot) / 2, Z(1240)); sustain.scale.y = seat - foot - 0.022; treadle.rotation.x = C.TREADLE.turn(p.pedal);
    dirty = false; return busy;
  }

  const groups = { cover: coverG, amp: ampG, dampers: dampersG, harp: harpG, hammers: hammersG, keys: keysG, case: caseG, legs: legsG }, spread: Record<string, [number, number]> = { cover: [7.4, -0.3], amp: [5.3, 0.5], dampers: [4.35, -0.9], harp: [3.25, -0.1], hammers: [1.75, -0.2], keys: [0.75, 1.2], case: [0, 0], legs: [0, 0] }, e = { explode: 0, flip: 0, lift: 0 };
  /** explode 0..1 separates the layers; flip 0..1 takes the amplifier out and swings the dampers up and back off the reeds; lift 0..1 removes the lid. */
  function layout(explode: number, flip: number, off: number) {
    Object.assign(e, { explode, flip, lift: off }); for (const [k, g] of Object.entries(groups)) { const [a, b] = spread[k]; g.position.set(0, a * explode, b * explode); }
    q.set(0, Y(596), Z(1262)); const t = -flip * 1.32; dampersG.rotation.x = t; dampersG.position.add(q).sub(q.clone().applyMatrix4(m4.makeRotationX(t))); dampersG.position.y += flip * 2.2; dampersG.position.z -= flip * 1.6; ampG.position.y += flip * 4.5; ampG.position.z += flip * 1.5; ampG.visible = solo < 0 && flip < 0.98;
    coverG.position.y += off * 5; coverG.position.z -= off * 3; coverG.rotation.x = -off * 0.35; coverG.visible = solo < 0 && off < 0.98; harpG.visible = dampersG.visible = solo >= 0 || explode + Math.abs(flip) + off > 1e-4; // nothing shows under the closed lid
  }
  function setSolo(i: number) {
    solo = i; dirty = true; tops.visible = i < 0; for (const c of caps) c.layers.set(i < 0 ? 1 : 0); slabG.visible = i >= 0; caseG.visible = legsG.visible = ampG.visible = i < 0; for (const r of [...rails, ...beds, ...fixed, pins, punches, rail, pull, sustain]) r.visible = i < 0; for (const c of hammersG.children) if (c instanceof THREE.Mesh && !(c instanceof THREE.InstancedMesh)) c.visible = i < 0;
    if (i >= 0) slab(i); still(); layout(e.explode, e.flip, e.lift);
  }
  function finish(f: Finish) { mat.shell.color.setHex(PAINT[f]); mat.shell.roughness = f === 'black' ? 0.42 : 0.36; }
  still(); layout(0, 0, 0);
  return { all, caps, treadle: C.TREADLE, ivories: [board, ...caps.map(c => c.material as THREE.MeshStandardMaterial)], cloth, deep, pose, layout, setSolo, finish, groups, knobs, fanMat, pixel, floor: FLOOR, height: (i: number) => was[i * 3 + 1], get solo() { return solo; } };
}
export const build = () => whole(building());
