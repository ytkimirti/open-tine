// Assembles the instrument and poses every moving part from the playing state.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tines, KEYS, LOW, zoneOf, setting } from '../audio/engine.ts';
import { ZONES } from '../palette.ts';
import * as G from './parts.ts';
import { K, Y, Z, slot, PIVOT, HALF, PITCH, root, tip } from './parts.ts';

export type Pose = { press: Float32Array; hammer: Float32Array; amp: Float32Array; amp2: Float32Array; glow: Float32Array; pedal: number; time: number; solo?: { y: number; y2: number } | null };
export const FINISHES = { smoke: 'Smoked acrylic', black: 'Black vinyl', champagne: 'Champagne sparkle', red: 'Red sparkle', blue: 'Blue sparkle', green: 'Green sparkle' } as const;
export type Finish = keyof typeof FINISHES;
const SPARK: Record<string, [number, number]> = { champagne: [0xb8955a, 0xffe6a8], red: [0x8e1220, 0xff8a7a], blue: [0x123a78, 0x9cc8ff], green: [0x0f5a48, 0xa6ffd8] };
const zoneColor = ZONES.map(c => new THREE.Color(c));

/** Pebbled vinyl, as a tiling bump map. */
function tolex() {
  const n = 256, d = new Uint8Array(n * n * 4), pts: number[][] = []; let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) pts.push([r() * n, r() * n]);
  const cell = 16, grid = Array.from({ length: cell * cell }, () => [] as number[][]); for (const p of pts) grid[Math.floor(p[1] / 16) * cell + Math.floor(p[0] / 16)].push(p);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = 1e9, b = 1e9; const cx = x >> 4, cy = y >> 4;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const p of grid[((cy + j + cell) % cell) * cell + (cx + i + cell) % cell]) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); if (dx > n / 2) dx = n - dx; if (dy > n / 2) dy = n - dy; const q = Math.hypot(dx, dy); if (q < a) { b = a; a = q; } else if (q < b) b = q; }
    const v = Math.min(255, 60 + (b - a) * 46), o = (y * n + x) * 4; d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.9, 0.9); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
function wood() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512; const x = c.getContext('2d')!; x.fillStyle = '#ecd6b2'; x.fillRect(0, 0, 64, 512); let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${120 + r() * 40},${74 + r() * 30},${34 + r() * 20},${0.05 + r() * 0.13})`; x.lineWidth = 0.5 + r() * 2; const a = r() * 64; x.beginPath(); x.moveTo(a, 0); x.bezierCurveTo(a + r() * 9 - 4, 170, a + r() * 9 - 4, 340, a + r() * 6 - 3, 512); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(0.4, 0.25); t.anisotropy = 4; return t;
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

export function build() {
  const all = new THREE.Group();
  const grp = () => { const g = new THREE.Group(); all.add(g); return g; };
  const caseG = grp(), legsG = grp(), keysG = grp(), hammersG = grp(), dampersG = grp(), harpG = grp(), coverG = grp(), nameG = grp(), slabG = grp();
  const bump = tolex(), grain = wood(), S = THREE.MeshStandardMaterial, D = THREE.DoubleSide;
  const mat = {
    tolex: new S({ color: 0x17151a, roughness: 0.62, bumpMap: bump, bumpScale: 2.2 }),
    black: new S({ color: 0x121113, roughness: 0.45, metalness: 0.1 }),
    chrome: new S({ color: 0xe9ecf0, roughness: 0.09, metalness: 1 }),
    alu: new S({ color: 0xb9bdc3, roughness: 0.38, metalness: 0.9 }),
    aluSoft: new S({ color: 0xa8acb2, roughness: 0.5, metalness: 0.85, side: D }),
    zinc: new S({ color: 0xd8c08a, roughness: 0.3, metalness: 0.95 }),
    steel: new S({ color: 0xe6e8ec, roughness: 0.22, metalness: 1 }),
    wood: new S({ map: grain, color: 0xfff4e4, roughness: 0.62 }),
    ply: new S({ map: grain, color: 0x9c7a55, roughness: 0.8 }),
    ivory: new S({ color: 0xc9bfaa, roughness: 0.46, envMapIntensity: 0.55 }),
    ebony: new S({ color: 0x141315, roughness: 0.32 }),
    plastic: new S({ color: 0xe9e2d0, roughness: 0.42 }),
    felt: new S({ color: 0xa3242c, roughness: 1 }), greenFelt: new S({ color: 0x2f6b52, roughness: 1 }), grey: new S({ color: 0xd9d4c8, roughness: 1 }),
    rubber: new S({ color: 0xffffff, roughness: 0.75 }), copper: new S({ color: 0xffffff, roughness: 0.36, metalness: 0.7 }),
    leather: new S({ color: 0xc9a877, roughness: 0.9 }), dark: new S({ color: 0x241f20, roughness: 0.6 }),
    smoke: new THREE.MeshPhysicalMaterial({ color: 0x2a2326, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.FrontSide, depthWrite: false }),
  };
  const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; };
  const inst = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, n = KEYS, shadow = true) => { const o = new THREE.InstancedMesh(geo, m, n); o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(o); return o; };

  // Case: tolex over plywood, chrome corners.
  const side: [number, number][] = [[57, 352], [70, 338], [505, 236], [560, 176], [1290, 92], [1330, 92], [1330, 475], [57, 475]];
  for (const s of [-1, 1]) {
    add(caseG, G.prof(side, 0.19, { bevel: 0.02, round: 10 }).translate(s * (HALF - 0.095), 0, 0), mat.tolex);
    add(caseG, G.prof([[96, 349], [500, 262], [500, 446], [96, 446]], 0.46, { bevel: 0.015, round: 6 }).translate(s * (HALF - 0.44), 0, 0), mat.black);
    add(caseG, G.prof([[520, 240], [600, 176], [1286, 108], [1286, 446], [520, 446]], 0.02).translate(s * (HALF - 0.2), 0, 0), mat.ply, false);
  }
  const wide = 2 * HALF - 0.36;
  add(caseG, G.prof([[57, 352], [66, 340], [98, 340], [98, 447], [57, 475]], wide, { round: 6 }), mat.tolex);
  add(caseG, G.prof([[60, 447], [1330, 447], [1330, 475], [60, 475]], wide), mat.tolex); add(caseG, G.prof([[1289, 92], [1330, 92], [1330, 470], [1289, 470]], wide), mat.tolex);
  add(caseG, G.box(wide, 0.012, 1190 * K, 0, Y(445.5), Z(693)), mat.ply);
  const corner = new RoundedBoxGeometry(0.36, 0.36, 0.36, 3, 0.05);
  for (const s of [-1, 1]) for (const [x, y] of [[88, 446], [1300, 446], [1300, 122]]) add(caseG, corner.clone().translate(s * (HALF - 0.165), Y(y), Z(x)), mat.chrome);
  for (const s of [-1, 1]) { add(caseG, G.box(0.05, 0.3, 0.5, s * (HALF + 0.012), Y(300), Z(1010)), mat.chrome); add(caseG, G.box(0.07, 0.12, 0.24, s * (HALF + 0.03), Y(292), Z(1010)), mat.steel); }

  // Legs, cross braces, sustain pedal.
  const tube = (g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => { const o = add(g, G.rod(r, a.distanceTo(b), 18), m); o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return o; };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), FLOOR = -6.2;
  for (const s of [-1, 1]) for (const f of [-1, 1]) {
    const a = V(s * 4.7, 0, f * 2.05), b = V(s * 5.55, FLOOR + 0.12, f * 2.75);
    tube(legsG, a, b, 0.1, mat.chrome); tube(legsG, a, a.clone().lerp(b, 0.07), 0.19, mat.chrome); tube(legsG, b.clone().lerp(a, 0.035), b.clone().add(V(0, -0.12, 0)), 0.15, mat.black); tube(legsG, a.clone().lerp(b, 0.52), a.clone().lerp(b, 0.56), 0.13, mat.chrome);
    if (f < 0) { tube(legsG, V(s * 0.7, -0.02, -1.9), a.clone().lerp(b, 0.54), 0.05, mat.chrome); tube(legsG, V(s * 0.7, 0, -1.9), V(s * 0.7, -0.1, -1.9), 0.13, mat.chrome); }
  }
  const pedal = new THREE.Group(); legsG.add(pedal); pedal.position.set(0.9, FLOOR, 1.4);
  add(pedal, new RoundedBoxGeometry(0.95, 0.1, 2.1, 3, 0.04).translate(0, 0.05, 0), mat.black); add(pedal, new RoundedBoxGeometry(0.5, 0.36, 0.32, 3, 0.05).translate(0, 0.22, -0.5), mat.chrome);
  const treadle = new THREE.Group(); treadle.position.set(0, 0.3, -0.5); pedal.add(treadle); add(treadle, new RoundedBoxGeometry(0.42, 0.055, 1.35, 3, 0.025).translate(0, 0, 0.6), mat.chrome);
  const trap = tube(legsG, V(0.9, FLOOR + 0.35, 0.72), V(0.9, 0.02, Z(1237)), 0.035, mat.chrome);

  // Keys.
  const caps = Array.from({ length: KEYS }, (_, i) => { const m = (G.isBlack(i) ? mat.ebony : mat.ivory).clone(); m.emissive = zoneColor[zoneOf(i + LOW)].clone(); m.emissiveIntensity = 0; const o = add(keysG, G.keyTop(i), m); o.position.set(slot(i), Y(PIVOT.key[1]), Z(PIVOT.key[0])); o.userData.key = i; return o; });
  const st = G.keyStick(), stick = inst(keysG, st.body, mat.wood), pedestal = inst(keysG, st.pedestal, mat.wood), pedFelt = inst(keysG, st.felt, mat.greenFelt);
  const bed = (g: THREE.Object3D, w: number) => [add(g, G.prof([[108, 410], [190, 410], [200, 420], [530, 420], [530, 402], [652, 404], [652, 420], [992, 420], [992, 447], [108, 447]], w), mat.wood), add(g, G.prof([[552, 393], [580, 394], [580, 403], [552, 402]], w), mat.felt), add(g, G.prof([[944, 414], [990, 414], [990, 420], [944, 420]], w), mat.felt)];
  const beds = bed(keysG, 10.12);
  const guide = inst(keysG, G.rod(0.013, 0.2, 8).translate(0, Y(388), Z(170)), mat.steel), punch = inst(keysG, G.rod(0.045, 0.018, 12).translate(0, Y(406), Z(170)), mat.felt), balance = inst(keysG, G.rod(0.012, 0.36, 8).translate(0, Y(370), Z(565)), mat.steel);

  // Hammers, flanges, action rail.
  const hammer = inst(hammersG, G.hammer(), mat.plastic), tipM = inst(hammersG, G.hammerTip(), mat.rubber), flange = inst(hammersG, G.flange(), mat.dark);
  const rails = [add(hammersG, G.prof(G.actionRail, 10.3), mat.alu)];
  const supports = [-5.2, slot(24) + PITCH / 2, slot(49) + PITCH / 2, 5.2].map(x => add(hammersG, G.prof(G.support, 0.035).translate(x, 0, 0), mat.aluSoft));

  // Dampers, bridle straps, release bar.
  const arm = inst(dampersG, G.damperArm(), mat.aluSoft), felt = inst(dampersG, G.damperFelt(), mat.grey), strap = inst(dampersG, G.box(0.05, 1, 0.006), mat.leather);
  const bar = new THREE.Group(); dampersG.add(bar); rails.push(add(bar, G.prof(G.releaseBar, 10.3), mat.alu));

  // Harp: rails, tone bars, tines, pickups.
  const rootAt = G.smooth(root), tipAt = G.smooth(tip), reach = Array.from({ length: KEYS }, (_, i) => setting(i).gap * 10);
  const wing = 5.25;
  rails.push(add(harpG, G.sweep(rootAt, -wing, wing, -124, -30, 105, 165), mat.alu), add(harpG, G.sweep(x => tipAt(x) + 78, -wing, wing, 0, 92, 128, 165), mat.alu));
  for (const s of [-1, 1]) rails.push(add(harpG, G.prof([[s < 0 ? 536 : 660, 164], [s < 0 ? 1178 : 1030, 164], [s < 0 ? 1178 : 1030, 172], [s < 0 ? 536 : 660, 172]], 0.34).translate(s * (wing - 0.05), 0, 0), mat.alu));
  const barGlow = { value: new Float32Array(KEYS) }, barGeo = Array.from({ length: KEYS }, (_, i) => G.toneBar(i).translate(slot(i), 0, 0)), barMat = mat.zinc.clone();
  barMat.onBeforeCompile = s => { s.uniforms.uGlow = barGlow; s.uniforms.uZone = { value: zoneColor }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aKey; varying vec3 vLit; uniform float uGlow[${KEYS}]; uniform vec3 uZone[5];`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = uZone[int(aKey.y)]*uGlow[int(aKey.x)];'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLit*(.1+.75*pow(1.-abs(dot(normal,normalize(vViewPosition))),1.5));'); };
  const barAll = G.merge(barGeo), ids = new Float32Array(barAll.attributes.position.count * 2); { let o = 0; barGeo.forEach((g, i) => { for (let k = 0; k < g.attributes.position.count; k++) { ids[o++] = i; ids[o++] = zoneOf(i + LOW); } }); } barAll.setAttribute('aKey', new THREE.BufferAttribute(ids, 2));
  const bars = add(harpG, barAll, barMat);
  const hardware = (i: number) => [G.rod(0.03, 65 * K, 14).translate(slot(i), Y(114), Z(root(i) - 12)), G.rod(0.036, 0.022, 6).translate(slot(i), Y(73), Z(root(i) - 12)), G.rod(0.035, 0.02, 12, 0.03).translate(slot(i), Y(74), Z(root(i) - 104)), G.rod(0.035, 0.02, 12, 0.03).translate(slot(i), Y(74), Z(root(i) - 44))];
  const screws = add(harpG, G.merge(Array.from({ length: KEYS }, (_, i) => hardware(i)).flat()), mat.steel);
  const springs = inst(harpG, G.coil(5, 0.034, 0.12, 0.005, 9, 4).rotateX(Math.PI / 2), mat.steel, KEYS * 2, false);
  const spring = inst(harpG, G.coil(8, 0.017, 0.075, 0.0055, 8, 4), mat.steel, KEYS, false);
  const pu = G.pickup(), pole = inst(harpG, pu.pole, mat.steel), bobbin = inst(harpG, pu.bobbin, mat.plastic), winding = inst(harpG, pu.winding, mat.copper), stem = inst(harpG, pu.arm, mat.steel);

  const bend = new THREE.InstancedBufferAttribute(new Float32Array(KEYS * 4), 4).setUsage(THREE.DynamicDrawUsage), phase = new THREE.InstancedBufferAttribute(new Float32Array(KEYS * 2), 2).setUsage(THREE.DynamicDrawUsage), hue = new THREE.InstancedBufferAttribute(new Float32Array(KEYS * 3), 3);
  for (let i = 0; i < KEYS; i++) zoneColor[zoneOf(i + LOW)].toArray(hue.array, i * 3);
  const shape = `attribute vec4 aBend; attribute vec2 aPhase; attribute vec3 aHue; varying vec3 vHue; varying float vGlow; varying float vS;
    float f1(float s){ return s*s*(6.-4.*s+s*s)/3.; }
    float f2(float s){ float b=4.694*s; return -.5*((exp(b)+exp(-b))*.5-cos(b)-1.01847*((exp(b)-exp(-b))*.5-sin(b))); }`;
  const wire = new THREE.CylinderGeometry(1, 1, 1, 8, 28).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
  for (const [k, a] of [['aBend', bend], ['aPhase', phase], ['aHue', hue]] as const) wire.setAttribute(k, a);
  const tineMat = new S({ color: 0xf2f3f5, roughness: 0.2, metalness: 1 });
  tineMat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + shape).replace('#include <project_vertex>', `float sT=-position.z; vS=sT; vHue=aHue; vGlow=aBend.w;
      vec4 mvPosition = instanceMatrix*vec4(transformed,1.); mvPosition.y += aBend.x*f1(sT)*cos(aPhase.x)+aBend.y*f2(sT)*cos(aPhase.y); mvPosition.x += aBend.z*f1(sT)*sin(aPhase.x);
      mvPosition = modelViewMatrix*mvPosition; gl_Position = projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHue; varying float vGlow; varying float vS;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vHue*vGlow*(.35+1.9*vS*vS);');
  };
  const tine = inst(harpG, wire, tineMat, KEYS, false);
  const fanGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 24, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
  for (const [k, a] of [['aBend', bend], ['aPhase', phase], ['aHue', hue]] as const) fanGeo.setAttribute(k, a);
  const fanMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: D, uniforms: { uGain: { value: 1 } },
    vertexShader: shape + `varying vec3 vN; varying vec3 vV; varying float vA;
      void main(){ float s=-position.z; vS=s; vHue=aHue; vGlow=aBend.w; float ry=abs(aBend.x)*f1(s)+abs(aBend.y*f2(s))+.012, rx=abs(aBend.z)*f1(s)+.013; vec4 p=instanceMatrix*vec4(0.,0.,position.z,1.); p.x+=position.x*rx; p.y+=position.y*ry;
      vN=normalize(normalMatrix*vec3(position.x/rx,position.y/ry,0.)); vec4 v=modelViewMatrix*p; vV=normalize(-v.xyz); vA=clamp(aBend.w,0.,1.)*smoothstep(0.,.25,s)/(1.+ry*9.); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec3 vHue; varying float vGlow; varying float vS; varying vec3 vN; varying vec3 vV; varying float vA; uniform float uGain;
      void main(){ float e=1.-abs(dot(normalize(vN),vV)); gl_FragColor=vec4(vHue*(.14+1.1*e*e*e)*vA*uGain,1.); }`,
  });
  const fan = inst(harpG, fanGeo, fanMat, KEYS, false); fan.receiveShadow = false; fan.renderOrder = 3;

  // Cover and name rail.
  const outer: [number, number][] = [[500, 236], [506, 140], [548, 40], [622, 20], [1010, 16], [1338, 70], [1338, 91], [1330, 91], [1330, 77], [1008, 24], [624, 28], [556, 46], [514, 142], [508, 236]];
  const lidGeo = G.merge([G.prof(outer, 2 * HALF - 0.02, { round: 26 }), ...[-1, 1].map(s => G.prof([[500, 236], [506, 140], [548, 40], [622, 20], [1010, 16], [1338, 70], [1338, 91], [1290, 91], [560, 175], [506, 236]], 0.03, { round: 26 }).translate(s * (HALF - 0.025), 0, 0))]);
  const lid = add(coverG, lidGeo, mat.smoke, false);
  const badge = (w: number, h: number, draw: (x: CanvasRenderingContext2D, W: number, H: number) => void) => { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); draw(c.getContext('2d')!, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new S({ map: t, transparent: true, roughness: 0.25, metalness: 0.75, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.16, polygonOffset: true, polygonOffsetFactor: -2 })); };
  const logo = badge(3, 0.42, (x, W, H) => { x.fillStyle = '#f2ede2'; x.font = `${H * 0.82}px Caprasimo`; x.textBaseline = 'middle'; x.fillText('Open Tine', 8, H * 0.53); const w = x.measureText('Open Tine').width; ZONES.forEach((c, i) => { x.fillStyle = c; x.fillRect(w + 40, H * (0.2 + i * 0.125), W - w - 48, H * 0.085); }); });
  logo.position.set(-HALF + 1.95, Y(91), Z(526) + 0.012); logo.rotation.x = -Math.atan2(42, 100); coverG.add(logo);
  add(nameG, G.prof([[474, 300], [482, 240], [500, 232], [514, 236], [514, 304]], 10.24, { bevel: 0.01, round: 3 }), mat.black); add(nameG, G.prof([[470, 298], [474, 298], [474, 306], [470, 306]], 10.2), mat.felt); add(nameG, G.box(10.24, 0.014, 0.014, 0, Y(240), Z(480)), mat.chrome);
  const knobAt = (x: number) => { const g = new THREE.Group(); g.position.set(x, Y(270), Z(478)); g.rotation.x = Math.PI / 2 - 0.13; add(g, G.rod(0.115, 0.13, 28, 0.125).translate(0, 0.07, 0), mat.black); add(g, G.rod(0.085, 0.014, 28).translate(0, 0.14, 0), mat.chrome); add(g, G.box(0.012, 0.012, 0.08, 0, 0.15, -0.045), mat.ivory); nameG.add(g); return g; };
  const knobs = [knobAt(-4.6), knobAt(-4.05)]; const jack = add(nameG, G.rod(0.06, 0.03, 16).rotateX(Math.PI / 2), mat.chrome); jack.position.set(-3.6, Y(270), Z(476));

  // Short rail sections for the single-key view.
  const w = 0.42;
  const slab = [add(slabG, G.prof(G.actionRail, w), mat.alu), add(slabG, G.prof([[-124, 105], [-30, 105], [-30, 165], [-124, 165]].map(([x, y]) => [x, y] as [number, number]), w, { at: [0, 475], bevel: 0.01 }), mat.alu), add(slabG, G.prof([[78, 128], [170, 128], [170, 165], [78, 165]], w, { at: [0, 475], bevel: 0.01 }), mat.alu), ...bed(slabG, w)];
  add(slabG, G.prof(G.releaseBar, w), mat.alu); slabG.visible = false;

  const o = new THREE.Object3D(), m4 = new THREE.Matrix4(), q = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color();
  const put = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, rx = 0, sx = 1, sy = 1, sz = 1) => { if (solo >= 0 && i % KEYS !== solo) { mesh.setMatrixAt(i, zero); return; } o.position.set(x, y, z); o.rotation.set(rx, 0, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); };
  let solo = -1, dirty = true; const was = new Float32Array(KEYS * 3).fill(-9), ph = new Float32Array(KEYS * 2);
  const fixed = () => {
    for (let i = 0; i < KEYS; i++) {
      const x = slot(i), L = tines[i].L / 100, r = 0.0105;
      for (const p of [guide, punch, balance]) put(p, i, x, 0, 0);
      put(flange, i, x, 0, 0);
      put(tine, i, x, Y(G.TINE_Y), Z(root(i)), 0, r, r, L); put(fan, i, x, Y(G.TINE_Y), Z(root(i)), 0, 1, 1, L);
      put(springs, i, x, Y(92), Z(root(i) - 104)); put(springs, i + KEYS, x, Y(92), Z(root(i) - 44));
      const z = Z(tip(i)) - reach[i], y = Y(G.TINE_Y) - setting(i).offset * 10;
      for (const p of [pole, bobbin, winding, stem]) put(p, i, x, y, z);
      tipM.setColorAt(i, col.copy(zoneColor[zoneOf(i + LOW)]).lerp(new THREE.Color(0x3a3230), 0.25)); winding.setColorAt(i, col.set(0xb8622e));
    }
    for (const p of [guide, punch, balance, flange, tine, fan, springs, pole, bobbin, winding, stem]) p.instanceMatrix.needsUpdate = true;
    tipM.instanceColor!.needsUpdate = true;
  };

  /** Pose everything. Returns true while anything is still moving. */
  function pose(p: Pose, dt: number) {
    let moving = false; const pedalDrop = p.pedal * G.CLEAR * 0.92;
    for (let i = 0; i < KEYS; i++) {
      const drop = Math.max(p.hammer[i] * G.CLEAR, pedalDrop), a = i * 3;
      if (dirty || Math.abs(was[a] - p.press[i]) > 1e-4 || Math.abs(was[a + 1] - p.hammer[i]) > 1e-4 || Math.abs(was[a + 2] - drop) > 1e-5) {
        was[a] = p.press[i]; was[a + 1] = p.hammer[i]; was[a + 2] = drop; moving = true;
        const x = slot(i), rk = G.REST + G.DIP * p.press[i], rh = -G.SWING * p.hammer[i], u = i / 72, w = 0.112 - 0.05 * u; caps[i].rotation.x = rk; for (const m of [stick, pedestal, pedFelt]) put(m, i, x, Y(PIVOT.key[1]), Z(PIVOT.key[0]), rk);
        put(hammer, i, x, Y(PIVOT.hammer[1]), Z(PIVOT.hammer[0]), rh); put(tipM, i, x, Y(PIVOT.hammer[1]), Z(PIVOT.hammer[0]), rh);
        put(arm, i, x, Y(PIVOT.damper[1]), Z(PIVOT.damper[0]), drop, w * 0.8); put(felt, i, x, Y(PIVOT.damper[1]), Z(PIVOT.damper[0]), drop, w * 0.8);
        // Bridle strap: from the hammer's heel to a hook on the damper arm.
        const ha = [(PIVOT.hammer[0] - 962) * K, (PIVOT.hammer[1] - 254) * K], da = [(PIVOT.damper[0] - 948) * K, (PIVOT.damper[1] - 188) * K];
        const y1 = Y(PIVOT.hammer[1]) + ha[1] * Math.cos(rh) - ha[0] * Math.sin(rh), z1 = Z(PIVOT.hammer[0]) + ha[0] * Math.cos(rh) + ha[1] * Math.sin(rh), y2 = Y(PIVOT.damper[1]) + da[1] * Math.cos(drop) - da[0] * Math.sin(drop), z2 = Z(PIVOT.damper[0]) + da[0] * Math.cos(drop) + da[1] * Math.sin(drop);
        put(strap, i, x - 0.02, (y1 + y2) / 2, (z1 + z2) / 2, Math.atan2(z2 - z1, y2 - y1), 1, Math.hypot(y2 - y1, z2 - z1));
      }
      // Tines: a slowed-down phase for the wire, the real envelope for the glow around it.
      const A = p.amp[i], show = A > 1e-7 ? 0.075 * Math.pow(A / 0.006, 0.55) : 0, sh2 = p.amp2[i] > 1e-7 ? 0.05 * Math.pow(p.amp2[i] / 0.002, 0.6) : 0;
      ph[i * 2] += dt * (7 + 16 * i / 72); ph[i * 2 + 1] += dt * (24 + 30 * i / 72); phase.setXY(i, ph[i * 2], ph[i * 2 + 1]); bend.setXYZW(i, show, sh2, show * 0.1, p.glow[i]);
      const held = i === solo && p.solo; if (held) { phase.setXY(i, 0, 0); bend.setXYZW(i, held.y, held.y2, 0, p.glow[i]); }
      if (p.glow[i] > 0.003) moving = true;
      const s = tines[i].spring / tines[i].L, f = s * s * (6 - 4 * s + s * s) / 3; put(spring, i, slot(i), Y(G.TINE_Y) + (held ? held.y * f : show * f * Math.cos(ph[i * 2])), Z(root(i)) - tines[i].spring / 100);
      barGlow.value[i] = p.glow[i]; caps[i].visible = solo < 0 || solo === i;
      const mt = caps[i].material as THREE.MeshStandardMaterial; mt.emissiveIntensity = p.press[i] * (G.isBlack(i) ? 0.5 : solo < 0 ? 0.16 : 0); mt.color.copy(G.isBlack(i) ? mat.ebony.color : mat.ivory.color); if (solo < 0) mt.color.lerp(col.copy(zoneColor[zoneOf(i + LOW)]).multiplyScalar(0.62), p.press[i] * 0.94);
      winding.setColorAt(i, col.set(0xb8622e).lerp(zoneColor[zoneOf(i + LOW)], Math.min(0.8, p.glow[i])).multiplyScalar(1 + p.glow[i] * 1.6));
    }
    for (const m of [stick, pedestal, pedFelt, hammer, tipM, arm, felt, strap, spring]) m.instanceMatrix.needsUpdate = true;
    winding.instanceColor!.needsUpdate = true; bend.needsUpdate = phase.needsUpdate = true;
    const lean = p.pedal * 0.045; bar.position.set(0, Y(195), Z(1118)); bar.rotation.x = lean; bar.children[0].position.set(0, -Y(195), -Z(1118)); treadle.rotation.x = 0.1 + p.pedal * 0.1; trap.position.y = (FLOOR + 0.37) / 2 + p.pedal * 0.05;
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
    strap.visible = explode < 0.02;
  }
  function setSolo(i: number) {
    solo = i; dirty = true; slabG.visible = i >= 0; caseG.visible = legsG.visible = nameG.visible = i < 0; for (const r of [...rails, ...beds, ...supports, bars, screws]) r.visible = i < 0;
    if (soloBar) { harpG.remove(soloBar); soloBar = null; }
    if (i >= 0) { slabG.position.x = slot(i); slab[2].position.z = Z(tip(i)); slab[1].position.z = Z(root(i)); soloBar = new THREE.Group(); soloBar.add(new THREE.Mesh(G.toneBar(i).translate(slot(i), 0, 0), mat.zinc), new THREE.Mesh(G.merge(hardware(i)), mat.steel)); harpG.add(soloBar); }
    fixed(); layout(e.explode, e.flip, e.lift);
  }
  let soloBar: THREE.Group | null = null;
  function finish(f: Finish) { const old = lid.material as THREE.Material; if (f === 'smoke') lid.material = mat.smoke; else if (f === 'black') lid.material = mat.tolex; else lid.material = sparkle(...SPARK[f]); lid.castShadow = f !== 'smoke'; if (old !== mat.smoke && old !== mat.tolex) old.dispose(); }
  fixed(); layout(0, 0, 0);
  return { all, caps, pose, layout, setSolo, finish, groups, knobs, fanMat, floor: FLOOR, get solo() { return solo; } };
}
export type Piano = ReturnType<typeof build>;
