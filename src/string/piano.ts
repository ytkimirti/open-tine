// Assembles the grand piano and moves every part of it from the playing state.
import * as THREE from 'three'; import { KEYS, LOW, MODES, ZONE_ENDS, BASS, strings, zoneOf } from './engine.ts'; import { ZONES } from '../palette.ts'; import type { Motion } from '../scene/motion.ts'; import { extruded, felt as woollen, ply, wood } from '../scene/materials.ts';
import { BOTTOM, DAMPED, FALL, FLOOR, FRONT, K, SKIN, SPACE, TOP, X, Y, Z, along, band, bar, block, far, inset, isBlack, keyBody, keyTop, lane, merge, near, plan, rod, side, slot, thick, turned, type P } from './parts.ts';
import { PIN, damper, flanges, frameOf, lift, rails, solids, shared, type Finish as Stuff, type Part, type Rides } from './solo.ts';

export type Pose = { press: Float32Array; hammer: Float32Array; damp: Float32Array; glow: Float32Array; pedal: number; motion: Motion; squash?: number; exact?: boolean };
export const FINISHES = { cream: 'Cream lacquer', tomato: 'Tomato lacquer', teal: 'Teal lacquer', black: 'Black lacquer', walnut: 'Walnut' } as const;
export type Finish = keyof typeof FINISHES;
const PAINT: Record<string, number> = { cream: 0xe9dcc0, tomato: 0xb53420, teal: 0x1d6a62, black: 0x0c0b0d };
export const VIEWS = {
  hero: { name: 'Three-quarter', p: [15.6, 10.6, 19.4], t: [0.1, 0, -0.5] }, player: { name: 'Player', p: [0, 11.5, 18.5], t: [0, 0.2, 1.6], lift: 1 }, ringing: { name: 'Ringing strings', p: [-3.9, 4.3, 7.6], t: [-0.9, 0.9, 1.9], fov: 27, lift: 1 },
  hammers: { name: 'Hammers and dampers', p: [-3.6, 3.3, 0.4], t: [-1.7, 0.85, 3.3], fov: 27, lift: 1 }, above: { name: 'From above', p: [0, 26, 5.5], t: [0, 0, -0.5], lift: 1 }, tail: { name: 'From the tail', p: [7.4, 8.4, -18.5], t: [-0.3, -0.2, 0.2], lift: 1 }, bridge: { name: 'Strings crossing', p: [4.8, 4.4, -5.2], t: [-0.8, 0.9, -1.6], fov: 27, lift: 1 }, exploded: { name: 'Exploded', p: [-21, 12.6, 27], t: [0, 2.6, -0.4], explode: 1 },
} as const;
const zoneColor = ZONES.map(c => new THREE.Color(c)), UP = new THREE.Vector3(0, 1, 0);

export function build() {
  const all = new THREE.Group(), grp = () => { const g = new THREE.Group(); all.add(g); return g; }, S = THREE.MeshStandardMaterial;
  const caseG = grp(), legsG = grp(), keysG = grp(), actionG = grp(), boardG = grp(), plateG = grp(), stringsG = grp(), dampersG = grp(), lidG = grp(), deskG = grp(), slabG = grp(), soloG = grp();
  const paint = new THREE.MeshPhysicalMaterial({ color: PAINT.cream, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05 }), grain = wood('walnut-case', 0x7a4a2c, 0x3d2114, 0.05, 'z', 0.38);
  const mat: Record<Stuff, THREE.Material> = {
    key: wood('spruce', 0xeed9b0, 0xb98a55, 0.0175), frame: wood('pine', 0xdfc294, 0xa87a48, 0.034, 'x', 0.6), beech: wood('beech', 0xd9b083, 0xae7a4b, 0.021, 'x', 0.55), maple: wood('maple', 0xe4c89c, 0xc19a6b, 0.0165, 'z', 0.42), walnut: wood('walnut', 0x8a5836, 0x4b2a19, 0.024, 'x', 0.5), ply: ply(),
    ivory: new S({ color: 0xd8cfbb, roughness: 0.3, envMapIntensity: 0.6 }), ebony: new S({ color: 0x141315, roughness: 0.3 }), steel: new S({ color: 0xe6e8ec, roughness: 0.22, metalness: 1 }), brass: new S({ color: 0xd9a94e, roughness: 0.24, metalness: 1 }), wire: new S({ color: 0xdfe2e8, roughness: 0.25, metalness: 1 }),
    felt: woollen(0xe9e2d2), red: woollen(0xa8232b), green: woollen(0x2a6b4f), leather: new S({ color: 0xc9a877, roughness: 0.9 }), gold: new S({ color: 0xc08a3a, roughness: 0.42, metalness: 0.72 }), black: new S({ color: 0x17151a, roughness: 0.28 }),
  };
  const spruce = wood('board', 0xe6bf80, 0xbd8748, 0.03, 'z', 0.42), chrome = extruded(0xc9b27a, 0.3);
  const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; };

  // Case: a bent rim, open at the front, with five stripes let into its side.
  const lacquer: THREE.Mesh[] = [], painted = (g: THREE.Object3D, geo: THREE.BufferGeometry) => { const o = add(g, geo, paint); lacquer.push(o); return o; };
  painted(caseG, band(0, SKIN, BOTTOM, TOP, 2)); add(caseG, band(SKIN + 0.2, SKIN + 22, 120, 150, 1), mat.walnut); add(caseG, band(SKIN, SKIN + 1.4, 150, TOP - 3), mat.walnut, false);
  ZONES.forEach((c, k) => add(caseG, band(-1.3, 0.4, 20 + (4 - k) * 15, 32.5 + (4 - k) * 15), new S({ color: new THREE.Color(c).multiplyScalar(0.86), roughness: 0.4 }), false));
  const cheek: P[] = [[160, BOTTOM], [470, BOTTOM], [482, -40], [482, 20], [470, 58], [420, 74], [345, 96], [312, 180], [300, TOP], [160, TOP]];
  for (const s of [-1, 1]) painted(caseG, side(cheek, 742 - 614, s * (742 + 614) / 2, { round: 16, bevel: 2 }));
  painted(caseG, side(block(-210, BOTTOM, 470, -34.4), 1228, 0, { bevel: 1 })); painted(caseG, side(block(FRONT + 6.4, -34, 482, 33), 1228, 0, { round: 4, bevel: 1 }));
  painted(caseG, side([[FALL - 4, 62], [FALL - 4, 74], [FALL - 34, 196], [FALL - 40, TOP], [FALL - 66, TOP], [FALL - 66, 214], [FALL - 30, 206], [FALL - 18, 62]], 1228, 0, { round: 4, bevel: 1 }));
  add(caseG, side([[FALL - 4, 53], [FALL - 4, 61], [FALL - 18, 61], [FALL - 18, 53]], 1227), mat.red); add(caseG, plan([...inset(SKIN + 2)], BOTTOM + 20, BOTTOM + 34), mat.walnut); // name felt; the floor of the case
  for (const [x, z] of [[-420, -700], [40, -700], [-420, -1300]] as const) add(caseG, side([[z - 30, BOTTOM + 34], [z + 30, BOTTOM + 34], [z + 30, 118], [z - 30, 118]], 60, x), mat.walnut);
  // Three legs and a lyre with the pedals.
  for (const [x, z] of [[-630, 250], [630, 250], [-330, -1560]] as const) { const a = [x, BOTTOM + 1, z], s = Math.sign(x), b = [x + (z > 0 ? s * 34 : 0), FLOOR + 46, z + (z > 0 ? 30 : -46)], c = b.map((q, k) => q + (q - a[k]) * 0.07); add(legsG, bar(a, b, 27, 28, 27), mat.walnut).scale.set(1, 1, 1); add(legsG, bar(b, c, 28.5, 28), mat.brass); add(legsG, bar([x, BOTTOM + 2, z], [x, BOTTOM - 16, z], 58, 36), mat.walnut); }
  for (const x of [-52, 52]) add(legsG, bar([x, BOTTOM + 1, 236], [x * 1.25, FLOOR + 118, 236], 11, 20), mat.brass); add(legsG, side([[170, FLOOR + 74], [282, FLOOR + 74], [282, FLOOR + 118], [170, FLOOR + 118]], 224, 0, { round: 10, bevel: 2 }), mat.walnut);
  const pedals = [-62, 0, 62].map(x => { const g = new THREE.Group(); g.position.set(X(x), Y(FLOOR + 92), Z(276)); add(g, side([[0, -5], [92, -14], [128, -12], [130, -5], [92, -4], [0, 5]], 25, 0, { at: [0, 0], round: 5, bevel: 1.6 }), mat.brass); legsG.add(g); return g; }); add(legsG, bar([62, FLOOR + 118, 236], [62, BOTTOM, 236], 2.4, 10), mat.steel);

  // Soundboard with its two bridges.
  const inner = inset(SKIN + 3).filter(p => p[1] < 40), floor: P[] = [[inner[0][0], -112], ...inner.filter(p => p[1] < -112), [inner[inner.length - 1][0], -112]];
  add(boardG, plan(floor, 150, 158.5), spruce); const run = (a: number, b: number, d: number, w: number) => { const l: P[] = [], r: P[] = []; for (let i = a; i <= b; i++) { const [x, , z] = along(i, d), n = turned(Math.min(b, Math.max(a, i))); l.push([x - Math.sin(n) * w, z + Math.cos(n) * w]); r.push([x + Math.sin(n) * w, z - Math.cos(n) * w]); } return [...l, ...r.reverse()]; };
  add(boardG, plan(run(BASS, KEYS - 1, 9, 13), 158, 208.6), mat.maple); add(boardG, plan(run(0, BASS - 1, 9, 13), 158, 243), mat.maple);
  // Iron plate: a ring round the edge, a web that carries the tuning pins, and struts between the sections.
  const ring = inset(SKIN + 8).filter(p => p[1] < 150), mouth = inset(SKIN + 74).filter(p => p[1] < -96); const cast = mat.gold, x0 = ring[0][0];
  add(plateG, plan([[x0, 150], ...ring, [-x0, 150]].concat() as P[], 192, 202, { holes: [[[mouth[0][0], 26], ...mouth, [mouth[mouth.length - 1][0], 26]] as P[]], bevel: 1.5 }), cast);
  const web: P[] = []; for (let i = 0; i < KEYS; i++) { const [x, , z] = near(i); web.push([x, z + 1]); } add(plateG, plan([[-x0 - 0, web[0][1]], ...web, [x0, web[KEYS - 1][1]], [x0, 238], [-x0, 238]], 201, 209, { bevel: 1.2 }), cast); add(plateG, merge(Array.from({ length: KEYS - 1 }, (_, i) => { const a = web[i], b = web[i + 1]; return bar([a[0], 213, a[1] + 2], [b[0], 213, b[1] + 2], 3.4, 8); })), mat.brass);
  for (const e of [BASS, ...ZONE_ENDS.slice(2, 4)]) { const a = lane(e) - 7, t = e === BASS ? 0 : turned(e), len = e === BASS ? 1660 : -far(e)[2] + 130, g = side([[84, 206], [84, 240], [40, 284], [-112, 284], [-190, 262], [-len + 30, 262], [-len, 200], [-len + 26, 200], [-len + 44, 244], [-190, 244], [-120, 268], [34, 268], [66, 232], [66, 206]], 10, 0, { round: 6, bevel: 2 }); add(plateG, g.translate(0, 0, -Z(0)).rotateY(-t).translate(X(a), 0, Z(0)), cast); }

  // Strings: every one of them, front, speaking and back lengths. The speaking length bends the way the engine says it is bending.
  const pins: THREE.BufferGeometry[] = [], still: THREE.BufferGeometry[] = [], total = strings.reduce((s, k) => s + k.n, 0), A = new Float32Array(total * 3), B = new Float32Array(total * 3), who = new Float32Array(total * 2), hue = new Float32Array(total * 3); let at = 0; const copper = new THREE.Color(0xb5652f), steel = new THREE.Color(0xdfe2e8);
  for (let i = 0; i < KEYS; i++) for (let k = 0, n = strings[i].n; k < n; k++, at++) {
    const o = (k - (n - 1) / 2) * SPACE, a = near(i), b = far(i), c = along(i, i < BASS ? 90 : 34 + 30 * Math.max(0, 1 - (i - BASS) / 40)), r = thick(i), out = 42 + 22 * ((i * 3 + k) % 4) + (i % 2) * 6, p = [a[0] + o * 1.25 - Math.sin(turned(i)) * out, 219, a[2] + out * 0.9];
    A.set([X(a[0] + o), Y(a[1]), Z(a[2])], at * 3); B.set([X(b[0] + o), Y(b[1]), Z(b[2])], at * 3); who.set([i, r * K], at * 2); (i < BASS ? copper : steel).toArray(hue, at * 3);
    if (p[2] < 236) { pins.push(rod(3.1, 34, 8).translate(X(p[0]), Y(p[1]), Z(p[2]))); still.push(bar([a[0] + o, a[1], a[2]], [p[0] + 3, 214, p[2]], Math.min(r, 0.75), 5)); } still.push(bar([b[0] + o, b[1], b[2]], [c[0] + o, c[1] - 26, c[2]], Math.min(r, 0.9), 5));
  }
  add(plateG, merge(pins), mat.steel, false); const ends = add(stringsG, merge(still), mat.wire, false);
  const table = new THREE.DataTexture(new Float32Array(KEYS * MODES * 4), MODES, KEYS, THREE.RGBAFormat, THREE.FloatType); table.needsUpdate = true; const T = table.image.data as Float32Array, uSolo = { value: -1 }, uGlow = { value: new Float32Array(KEYS) }, pixel = { value: 0.0006 }, uGain = { value: 1 }, uZone = { value: zoneColor }, uOf = { value: new Float32Array(Array.from({ length: KEYS }, (_, i) => zoneOf(i + LOW))) };
  const HEAD = `attribute vec3 aFrom, aTo; attribute vec2 aWho; uniform sampler2D uTable; uniform float uSolo, uPx, uGlow[${KEYS}]; varying float vGlow;
    vec2 swing(float s){ vec2 w=vec2(0.); for(int m=0;m<${MODES};m++){ vec4 t=texelFetch(uTable,ivec2(m,int(aWho.x+.5)),0); float q=sin(3.14159265*float(m+1)*s); w+=vec2(t.x*q,t.y*t.y*q*q); } return vec2(w.x,sqrt(w.y)); }`;
  const wires = (geo: THREE.BufferGeometry, n: number, a: Float32Array, b: Float32Array, w: Float32Array) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]); g.instanceCount = n; g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('aTo', new THREE.InstancedBufferAttribute(b, 3)); g.setAttribute('aWho', new THREE.InstancedBufferAttribute(w, 2)); return g; };
  const tube = wires(new THREE.CylinderGeometry(1, 1, 1, 7, 56, true).translate(0, 0.5, 0), total, A, B, who); tube.setAttribute('aHue', new THREE.InstancedBufferAttribute(hue, 3));
  const wireM = new S({ color: 0xffffff, roughness: 0.28, metalness: 0.95 }); wireM.customProgramCacheKey = () => 'grand-wire';
  wireM.onBeforeCompile = s => { Object.assign(s.uniforms, { uTable: { value: table }, uSolo, uPx: pixel, uGlow, uZone, uOf });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\nattribute vec3 aHue; varying vec3 vHue; varying vec3 vZone; uniform vec3 uZone[5]; uniform float uOf[${KEYS}];`)
      .replace('#include <beginnormal_vertex>', 'vec3 dir=normalize(aTo-aFrom), sideW=normalize(cross(dir,vec3(0.,1.,0.))), upW=cross(sideW,dir); vec3 objectNormal=sideW*position.x+upW*position.z;')
      .replace('#include <begin_vertex>', `int key=int(aWho.x+.5); vec2 w=swing(position.y); vec3 mid=mix(aFrom,aTo,position.y)+(upW*.8+sideW*.6)*w.x; float away=distance((modelViewMatrix*vec4(mid,1.)).xyz,vec3(0.)); float r=max(aWho.y,uPx*away*.55); if(uSolo>=0.&&abs(uSolo-aWho.x)>.5) r=0.; vec3 transformed=mid+objectNormal*r; vGlow=uGlow[key]; vHue=aHue; vZone=uZone[int(uOf[key]+.5)];`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHue; varying vec3 vZone; varying float vGlow;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(vHue,vZone,min(.75,vGlow));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vZone*vGlow*.55;'); };
  const wire = new THREE.Mesh(tube, wireM); wire.frustumCulled = false; stringsG.add(wire);
  // The blur of whatever swings too fast to be seen, as a sheet of light along the string.
  const one = (f: (i: number) => readonly number[]) => Float32Array.from({ length: KEYS * 3 }, (_, k) => { const p = f(Math.floor(k / 3)); return [X(p[0]), Y(p[1]), Z(p[2])][k % 3]; }), sheet = wires(new THREE.PlaneGeometry(2, 1, 8, 56).translate(0, 0.5, 0), KEYS, one(near), one(far), Float32Array.from({ length: KEYS * 2 }, (_, k) => k % 2 ? thick(k >> 1) * K : k >> 1));
  const fanMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTable: { value: table }, uSolo, uPx: pixel, uGlow, uGain, uZone, uOf },
    vertexShader: `${HEAD} uniform vec3 uZone[5]; uniform float uOf[${KEYS}]; varying float vX; varying float vWide; varying vec3 vC; void main(){ vec3 d=normalize(aTo-aFrom), a=normalize(cross(d,vec3(0.,1.,0.))), u=cross(a,d); int key=int(aWho.x+.5); vec2 w=swing(uv.y); float half_=w.y*1.45+aWho.y*2.2; vGlow=uGlow[key]; if((uSolo>=0.&&abs(uSolo-aWho.x)>.5)||vGlow<.004) half_=0.; vWide=half_/max(aWho.y,1e-4); vX=position.x; vC=uZone[int(uOf[key]+.5)]; gl_Position=projectionMatrix*modelViewMatrix*vec4(mix(aFrom,aTo,uv.y)+(u*.8+a*.6)*(w.x+position.x*half_),1.); }`,
    fragmentShader: 'varying float vX; varying float vWide; varying float vGlow; varying vec3 vC; uniform float uGain; void main(){ float e=abs(vX), k=.35+.65*smoothstep(.55,.96,e); gl_FragColor=vec4(vC*vGlow*uGain*k*(1.-smoothstep(.96,1.,e))*min(1.4,5./max(vWide,3.)+.16),1.); }' });
  const fan = new THREE.Mesh(sheet, fanMat); fan.frustumCulled = false; fan.renderOrder = 3; stringsG.add(fan);

  // Keys, one by one, so they can be picked.
  const caps = Array.from({ length: KEYS }, (_, i) => { const m = (isBlack(i) ? mat.ebony : mat.ivory).clone() as THREE.MeshStandardMaterial; m.emissive = zoneColor[zoneOf(i + LOW)].clone(); m.emissiveIntensity = 0; const o = add(keysG, keyTop(i), m); o.matrixAutoUpdate = false; o.userData.key = i; add(o, keyBody(i), mat.key); return o; });
  for (const p of rails(1212)) add(p.name === 'Keybed' || p.name === 'Key frame' || p.name.includes('felt') ? keysG : actionG, p.geo, mat[p.finish]);
  // Everything that is the same for every key, once per key and part.
  type Row = { on: Rides; mesh: THREE.InstancedMesh; keys: number[] }; const rows: Row[] = [], M = new THREE.Matrix4(), HOLD = new THREE.Matrix4();
  const row = (g: THREE.Group, parts: Part[], on: Rides, finish: Stuff, keys: number[]) => { const mine = parts.filter(p => p.on === on && p.finish === finish); if (!mine.length) return; const m = new THREE.InstancedMesh(merge(mine.map(p => p.geo)), mat[finish], keys.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); rows.push({ on, mesh: m, keys }); };
  const everyKey = Array.from({ length: KEYS }, (_, i) => i), same = [...solids(0).filter(p => !p.own), ...flanges()], stuffs = [...new Set(same.map(p => p.finish))]; for (const on of ['still', 'key', 'wippen', 'jack', 'hammer'] as Rides[]) for (const f of stuffs) row(on === 'key' ? keysG : actionG, same, on, f, everyKey);
  for (let i = 0; i < DAMPED; i++) for (const p of damper(i)) { const o = add(p.on === 'lever' ? actionG : dampersG, p.geo, mat[p.finish]); o.matrixAutoUpdate = false; o.userData = { key: i, on: p.on }; }
  const dampers = [...dampersG.children, ...actionG.children].filter(o => o.userData.on) as THREE.Mesh[], ofKey: THREE.Mesh[][] = everyKey.map(i => dampers.filter(o => o.userData.key === i));

  // Lid on its prop, and a music desk.
  const hinge = new THREE.Group(); hinge.position.set(X(-742), Y(TOP + 4), 0); lidG.add(hinge); const lidShape = inset(-10), lid = add(hinge, plan([[752, 96], ...lidShape.filter(p => p[1] < 90), [-752, 96]], TOP + 6, TOP + 28, { bevel: 3 }).translate(X(742), -Y(TOP + 4), 0), paint); lacquer.push(lid);
  lacquer.push(add(hinge, side([[98, 6], [308, 6], [308, 24], [98, 24]], 1504, 0, { bevel: 3 }).translate(X(742), -Y(0), 0), paint)); const flap = hinge.children[1]; const OPEN = 34 * Math.PI / 180; flap.position.y = 0;
  ZONES.forEach((c, k) => add(hinge, plan(inset(60 + k * 16).filter(p => p[1] < 40 && p[0] > -600).concat(inset(72 + k * 16).filter(p => p[1] < 40 && p[0] > -600).reverse()), TOP + 27.4, TOP + 29).translate(X(742), -Y(TOP + 4), 0), new S({ color: new THREE.Color(c).multiplyScalar(0.86), roughness: 0.4 }), false));
  const prop = add(lidG, bar([0, 0, 0], [0, 1, 0], 7, 14), chrome); { const foot = new THREE.Vector3(X(700), Y(TOP - 4), Z(-200)), reach = 1330 * K, top = new THREE.Vector3(X(-742) + Math.cos(OPEN) * reach, Y(TOP + 6) + Math.sin(OPEN) * reach, Z(-200)), d = top.clone().sub(foot); prop.position.copy(foot).addScaledVector(d, 0.5); prop.geometry.dispose(); prop.geometry = new THREE.CylinderGeometry(7 * K, 7 * K, d.length(), 14); prop.quaternion.setFromUnitVectors(UP, d.normalize()); }
  const slots = Array.from({ length: 5 }, (_, k) => block(196, 332 + k * 26, 214, 344 + k * 26)); void slots; const desk = new THREE.Group(); deskG.add(desk);
  { const w = 330, board = plan([[-w, 0], [w, 0], [w, 210], [-w, 210]], 0, 12, { round: 26, bevel: 2.5, holes: Array.from({ length: 5 }, (_, k) => [[-w + 44, 46 + k * 28], [w - 44 - k * 62, 46 + k * 28], [w - 44 - k * 62, 58 + k * 28], [-w + 44, 58 + k * 28]] as P[]) }); add(desk, board.translate(0, -Y(0), -Z(210)).rotateX(1.22).translate(0, Y(TOP + 6), Z(206)), mat.walnut); add(desk, side([[196, TOP - 4], [232, TOP - 4], [232, TOP + 8], [196, TOP + 8]], 2 * w, 0, { round: 3, bevel: 1 }), mat.walnut); for (const s of [-1, 1]) add(desk, bar([s * 240, TOP, 90], [s * 240, TOP + 132, 158], 4, 10), mat.brass); add(desk, side([[70, TOP - 50], [250, TOP - 50], [250, TOP - 38], [70, TOP - 38]], 1290), mat.walnut).visible = false; }

  // One key on its own, on a painted floor.
  const pool = document.createElement('canvas'); pool.width = pool.height = 128; { const x = pool.getContext('2d')!, g = x.createRadialGradient(64, 64, 10, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#999'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const cloth = new S({ color: 0x3a2a2c, roughness: 0.95, alphaMap: new THREE.CanvasTexture(pool), transparent: true, depthWrite: false, envMapIntensity: 0.35 }), ground = add(slabG, new THREE.PlaneGeometry(13, 10).rotateX(-Math.PI / 2).translate(0, Y(-34) - 0.002, Z(150)), cloth, false); ground.renderOrder = -1;
  let solo = -1, dirty = true; const was = new Float32Array(KEYS * 3).fill(-9), lone: { on: Rides; mesh: THREE.Mesh; name: string }[] = [], white = new THREE.Color(), base = [(mat.ebony as THREE.MeshStandardMaterial).color, (mat.ivory as THREE.MeshStandardMaterial).color];

  /** Pose everything. Returns true while anything is still moving. */
  function pose(p: Pose, _dt: number) {
    let moving = false; const v = p.motion;
    for (let i = 0; i < KEYS; i++) {
      const press = p.press[i], h = p.exact ? p.hammer[i] : Math.max(p.hammer[i], lift(press)), damp = p.damp[i], a = i * 3;
      if (dirty || Math.abs(was[a] - press) > 1e-4 || Math.abs(was[a + 1] - h) > 1e-4 || Math.abs(was[a + 2] - damp) > 1e-4) {
        was[a] = press; was[a + 1] = h; was[a + 2] = damp; moving = true; const x = slot(i);
        for (const r of rows) if (dirty || r.on !== 'still') { r.mesh.setMatrixAt(i, M.makeTranslation(x, 0, 0).multiply(frameOf(r.on, press, h, damp))); r.mesh.instanceMatrix.needsUpdate = true; }
        caps[i].matrix.makeTranslation(x, 0, 0).multiply(frameOf('key', press)); caps[i].matrixWorldNeedsUpdate = true; for (const o of ofKey[i]) { o.matrix.makeTranslation(x, 0, 0).multiply(frameOf(o.userData.on, press, h, damp)); o.matrixWorldNeedsUpdate = true; }
        if (i === solo) for (const o of lone) { o.mesh.matrix.makeTranslation(x, 0, 0).multiply(frameOf(o.on, press, h, damp)); if (p.squash && o.name === 'Hammer felt') { const [z, y] = [-PIN.hammer[0] * K, (176 - PIN.hammer[1]) * K]; o.mesh.matrix.multiply(HOLD.makeTranslation(0, y, z)).multiply(HOLD.makeScale(1, 1 - p.squash / (34 * K), 1)).multiply(HOLD.makeTranslation(0, -y, -z)); } o.mesh.matrixWorldNeedsUpdate = true; }
      }
      const k = v.scale[i], g = p.glow[i]; uGlow.value[i] = g; for (let m = 0, o = i * MODES * 4; m < MODES; m++, o += 4) { T[o] = v.mean(i, m) * k; T[o + 1] = v.smear(i, m) * k; } if (g > 0.003) moving = true;
      const mt = caps[i].material as THREE.MeshStandardMaterial, bl = isBlack(i); mt.emissiveIntensity = press * (solo >= 0 ? 0 : bl ? 0.5 : 0.16); mt.color.copy(base[bl ? 0 : 1]); if (solo < 0) mt.color.lerp(white.copy(zoneColor[zoneOf(i + LOW)]).multiplyScalar(0.62), press * 0.94);
    }
    table.needsUpdate = true; pedals[2].rotation.x = p.pedal * 0.1; dirty = false; return moving;
  }
  const groups = { lid: lidG, desk: deskG, dampers: dampersG, strings: stringsG, plate: plateG, board: boardG, action: actionG, keys: keysG, case: caseG, legs: legsG }, spread: Record<string, [number, number]> = { lid: [7.4, -1.4], desk: [7.2, 1.6], dampers: [6.2, 0], strings: [5.2, 0], plate: [4.1, 0], board: [2.4, -0.4], action: [2.2, 3.6], keys: [0.9, 4.2], case: [0, 0], legs: [0, 0] };
  const e = { explode: 0, lift: 0 };
  /** explode 0..1 separates the layers; the last number 0..1 takes the lid away. */
  function layout(explode: number, _flip: number, off: number) {
    Object.assign(e, { explode, lift: off }); for (const [k, g] of Object.entries(groups)) { const [y, z] = spread[k]; g.position.set(0, solo < 0 ? y * explode : 0, solo < 0 ? z * explode : 0); }
    lidG.position.y += off * 6; lidG.position.x = -off * 3; lidG.visible = solo < 0 && off < 0.98; hinge.rotation.z = OPEN * (1 - explode); prop.visible = explode < 0.02; deskG.visible = lidG.visible; if (off) deskG.position.y += off * 5;
  }
  function setSolo(i: number) {
    solo = i; uSolo.value = i; dirty = true; const on = i >= 0; for (const g of [caseG, legsG, keysG, actionG, boardG, plateG, dampersG, deskG]) g.visible = !on; ends.visible = !on; slabG.visible = on; slabG.position.x = on ? slot(i) : 0; for (const o of lone) { soloG.remove(o.mesh); } lone.length = 0;
    if (on) for (const p of [...solids(i), ...shared(i)]) if (p.name !== 'String') { const o = add(soloG, p.geo, mat[p.finish]); o.matrixAutoUpdate = false; lone.push({ on: p.on, mesh: o, name: p.name }); } layout(e.explode, 0, e.lift);
    // The single key can still be clicked.
    caps.forEach((c, k) => { c.visible = !on || k === i; }); keysG.visible = true; for (const c of keysG.children) c.visible = !on || c === caps[i]; if (on) for (const o of [...lone]) if (o.name === 'Key' || o.name === 'Key cap') { soloG.remove(o.mesh); lone.splice(lone.indexOf(o), 1); }
  }
  function finish(f: Finish) { if (f !== 'walnut') paint.color.setHex(PAINT[f]); for (const o of lacquer) o.material = f === 'walnut' ? grain : paint; }
  setSolo(-1); layout(0, 0, 0);
  return { all, caps, cloth, pose, layout, setSolo, finish, groups, fanMat, pixel, floor: Y(FLOOR), /** Half the size of the shadow under it. */ foot: [4.2, 7], height: undefined as ((i: number) => number) | undefined, get solo() { return solo; } };
}
