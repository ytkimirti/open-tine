// Skin from close by. The scan knows the folds, veins and nails; what it is too coarse for is added here: the fine net of lines all skin has, creases over the joints, blood where it runs near the surface, and hair.
import * as THREE from 'three';
type Bone = { name: string; parent: number; at: number[] };
const sat = (x: number) => Math.min(1, Math.max(0, x)), soft = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, V = THREE.Vector3;
/** One square of the net is this wide, millimetres. */
const TILE = 21, SIDE = 512;
/** Skin under a loupe, as a tile that repeats: small cells between fine furrows, bigger ones over them, a pore where furrows meet. Red and green hold the slope, blue how deep it is. */
export function net() {
  const rnd = (() => { let s = 77; return () => (s = s * 16807 % 2147483647) / 2147483647; })(), cells = (n: number, wide: number) => { const p = Float32Array.from({ length: n * n * 2 }, rnd); return (x: number, y: number) => { const u = x * n, v = y * n, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let k = -1; k < 2; k++) { const c = ((j + q + n) % n * n + (i + k + n) % n) * 2, dx = i + k + p[c] * 0.86 - u, dy = (j + q + p[c + 1] * 0.86 - v) * wide, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [Math.sqrt(a), Math.sqrt(b)] as const; }; };
  const fine = cells(26, 1.25), big = cells(10, 1.4), pores = cells(17, 1), h = new Float32Array(SIDE * SIDE), out = new Uint8Array(SIDE * SIDE * 4);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const u = x / SIDE, v = y / SIDE, w = 0.012 * Math.sin(2 * Math.PI * (v * 3 + 0.3 * Math.sin(2 * Math.PI * u * 2))), f = fine((u + w + 1) % 1, v), g = big((u + w + 1) % 1, v), p = pores(u, v)[0]; h[y * SIDE + x] = 0.5 * (1 - Math.exp(-(f[1] - f[0]) * 5)) + 0.5 * (1 - Math.exp(-(g[1] - g[0]) * 9)) - 0.5 * Math.exp(-((p / 0.13) ** 2)); }
  const at = (x: number, y: number) => h[(y + SIDE) % SIDE * SIDE + (x + SIDE) % SIDE]; for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) out.set([128 + 210 * (at(x + 1, y) - at(x - 1, y)), 128 + 210 * (at(x, y + 1) - at(x, y - 1)), 255 * sat(at(x, y) * 0.8 + 0.25), 255].map(q => Math.min(255, Math.max(0, q))), (y * SIDE + x) * 4);
  const t = new THREE.DataTexture(out, SIDE, SIDE); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const NAMES = ['thumb', 'index', 'middle', 'ring', 'little'];
/** For every point of the scanned hand: how far along its finger it lies from the nearest joint (mm), how much the skin creases there, how much blood shows, and how much hair grows. */
export function mapSkin(p: Float32Array, n: Float32Array, si: ArrayLike<number>, sw: ArrayLike<number>, bones: Bone[], tips: number[][]) {
  const N = p.length / 3, out = new Float32Array(N * 4), id = (s: string) => bones.findIndex(b => b.name === s), at = (i: number) => new V(...bones[i].at as [number, number, number]), of = new Int8Array(bones.length + 1).fill(-1);
  const F = NAMES.map((name, f) => { const J = [0, 1, 2].map(k => id(name + k)); for (const j of J) of[j] = f; const P = [...J.map(at), new V(tips[f][1], tips[f][2], tips[f][3])]; return P.map((q, k) => { const ax = (k < 3 ? P[k + 1] : q).clone().sub(k ? P[k - 1] : P[0]).normalize(), up = (f ? new V(0, 1, 0) : new V(0.62, 0.72, -0.3)).addScaledVector(ax, -(f ? ax.y : ax.dot(new V(0.62, 0.72, -0.3)))).normalize(); return { q, ax, up }; }); }), a = new V(), d = new V(), m = new V();
  for (let i = 0; i < N; i++) {
    a.fromArray(p, i * 3); m.fromArray(n, i * 3); let best = 0; for (let k = 1; k < 4; k++) if (sw[i * 4 + k] > sw[i * 4 + best]) best = k; const f = of[si[i * 4 + best]]; let s = 40, w = 0, red = 0, hair = 0.5 * soft(0.25, 0.75, m.y) * (0.55 + 0.45 * soft(-70, 10, a.z)) * (1 + 0.5 * soft(5, -30, a.x));
    F.forEach((J, g) => J.forEach(({ q, ax, up }, k) => { d.subVectors(a, q); const l = d.length(), back = soft(0.15, 0.75, m.dot(up)); red = Math.max(red, k === 3 ? soft(17, 5, l) * 0.95 : soft(k ? 13 : 17, 4, l) * back * (k ? 0.75 : 0.6)); if (g !== f || k === 3 || (!g && !k)) return; const x = d.dot(ax); if (k && Math.abs(x) < Math.abs(s)) { s = x; w = back * (k === 1 ? 1 : 0.7); } }));
    if (f >= 0) { const J = F[f], x = d.subVectors(a, J[0].q).dot(J[1].ax), len = J[1].q.distanceTo(J[0].q); hair = 0.62 * soft(0.25, 0.7, m.dot(J[1].up)) * soft(-6, len * 0.25, x) * soft(len * 0.95, len * 0.6, x) * (f ? 1 : 0.3); }
    out.set([s, w, red, hair], i * 4);
  }
  return out;
}
const N3 = `float sh1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); } float sn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(sh1(i),sh1(i+vec3(1,0,0)),f.x),mix(sh1(i+vec3(0,1,0)),sh1(i+vec3(1,1,0)),f.x),f.y),mix(mix(sh1(i+vec3(0,0,1)),sh1(i+vec3(1,0,1)),f.x),mix(sh1(i+vec3(0,1,1)),sh1(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
/** Light that lands on skin goes in and comes out redder, most where the surface turns away from it. Red has forgotten the pores by then; blue has not gone anywhere. The shine stays on top. */
const RE = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 facing=mix(vec3(dot(nonPerturbedN,directLight.direction)),vec3(dot(geometryNormal,directLight.direction)),mix(vec3(.3,.72,.86),vec3(1.),nail)), sink=mix(vec3(.4,.15,.085),vec3(.12),nail); vec3 irradiance=clamp((facing+sink)/(1.+sink),0.,1.); irradiance*=mix(irradiance,vec3(1.),.35)*directLight.color;`).replace('reflectedLight.directSpecular += irradiance *', 'reflectedLight.directSpecular += dotNL * directLight.color *');
/** The edge of a shadow bleeds red into the skin, and a finger held against the lamp glows through where it is thin. */
const LAMP = THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/, `float sh=receiveShadow?$1:1.; { vec4 g=vDirectionalShadowCoord[ i ]; vec3 q=g.xyz/g.w; float hit, thick=shadowGap(directionalShadowMap[ i ],q,.0016,interleavedGradientNoise(gl_FragCoord.xy)*PI2,hit)*uSpan/uMm, off=smoothstep(.3,-.55,dot(nonPerturbedN,directLight.direction));
  reflectedLight.directDiffuse+=directLight.color*off*exp(-max(thick,2.)*vec3(.17,.42,.6))*vec3(.34,.1,.05)*step(.5,hit)*(1.-nail); } directLight.color*=pow(vec3(sh),mix(vec3(1.),vec3(.62,1.02,1.16),uSkinNear));`);
if (!LAMP.includes('uSpan') || !RE.includes('sink')) throw new Error('three.js has changed its lights');
export type SkinLight = { /** Depth of the lamp's view, world units. */ uSpan: { value: number }; uMm: { value: number }; uSkinNear: { value: number } };
/** Turns the scan's material into skin. `shade` adds what the hands keep off each other. */
export function skin(m: THREE.MeshPhysicalMaterial, seen: { value: number }, light: SkinLight, shade: (s: THREE.WebGLProgramParametersWithUniforms) => void) {
  const tile = { value: net() }; Object.assign(m, { clearcoat: 0.16, clearcoatRoughness: 0.36, ior: 1.4 }); m.customProgramCacheKey = () => 'skin';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uSeen: seen, uNet: tile }, light); shade(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSkin; varying vec4 vSkin; varying vec3 vRest; varying vec3 vRestN; varying mat3 vTurn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position; vRestN=normal; vSkin=aSkin;\nmat3 held=mat3(1.);\n#ifdef USE_SKINNING\nheld=mat3(skinMatrix);\n#endif\nvTurn=normalMatrix*held;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vSkin; varying vec3 vRest; varying vec3 vRestN; varying mat3 vTurn; uniform float uSeen, uSpan, uMm, uSkinNear; uniform sampler2D uNet; float nail, deepIn; vec3 nonPerturbedN; ${N3}`)
      .replace('#include <lights_physical_pars_fragment>', RE).replace('#include <lights_fragment_begin>', LAMP)
      .replace('#include <map_fragment>', `#include <map_fragment>
        nail=smoothstep(.62,.8,diffuseColor.b/max(diffuseColor.r,.01)); vec3 own=diffuseColor.rgb/vec3(.285,.118,.072);
        { vec3 w=pow(abs(normalize(vRestN)),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=vRest/${TILE.toFixed(1)}; deepIn=texture2D(uNet,q.zy).b*w.x+texture2D(uNet,q.xz).b*w.y+texture2D(uNet,q.xy).b*w.z; }
        float patchy=sn(vRest*.09), mottle=sn(vRest*.31+7.), speck=sn(vRest*.9+3.), blood=clamp(vSkin.z*.85+(patchy-.5)*.5+.12,0.,1.);
        vec3 flesh=mix(vec3(.545,.318,.222),vec3(.53,.232,.17),blood)*pow(own,vec3(.75,.85,.8)); flesh*=1.+(mottle-.5)*vec3(.09,.17,.17)+(speck-.5)*vec3(.06,.08,.08)+(patchy-.5)*vec3(-.02,.05,.0); flesh*=mix(vec3(.86,.76,.72),vec3(1.03),smoothstep(.1,.75,deepIn));
        float mole=smoothstep(.8,.86,sn(vRest*.23+41.))*smoothstep(.55,.75,speck); flesh*=1.-mole*vec3(.2,.3,.34);
        diffuseColor.rgb=mix(flesh,vec3(.6,.375,.305)*pow(own,vec3(.3,.42,.36))*(.94+.12*mottle),nail); diffuseColor.rgb*=1.-.55*smoothstep(3.,19.,vRest.z); diffuseColor.a=uSeen; if(uSeen<.004) discard;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(clamp(roughnessFactor*1.15+.2*(.55-deepIn)-.06*vSkin.z,.4,.86),.2,nail);')
      .replace('#include <normal_fragment_maps>', `nonPerturbedN=normal;\n#include <normal_fragment_maps>
        { nonPerturbedN=normalize(mix(nonPerturbedN,normal,.55)); vec3 w=pow(abs(normalize(vRestN)),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=vRest/${TILE.toFixed(1)}; vec2 a=texture2D(uNet,q.zy).rg-.502, b=texture2D(uNet,q.xz).rg-.502, c=texture2D(uNet,q.xy).rg-.502; vec3 g=vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z; g*=mix(1.,.6,vSkin.z);
          float x=vSkin.x+(sn(vRest*.42)-.5)*2.6, e=exp(-x*x/34.)*vSkin.y, slope=cos(x*2.9)*e*.34+cos(x*5.3+sn(vRest*.6)*3.)*e*.24; vec3 along=dFdx(vRest)*dFdx(vSkin.x)+dFdy(vRest)*dFdy(vSkin.x); g+=normalize(along+vec3(0.,0.,1e-6))*slope*(1.-smoothstep(.4,1.1,fwidth(x)*2.9));
          normal=normalize(normal-vTurn*g*1.05*(1.-nail)); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat=mix(material.clearcoat*(.5+deepIn),.85,nail); material.clearcoatRoughness=mix(material.clearcoatRoughness,.13,nail);'); };
}
/** Fine hair on the back of the hand and the first joint of the fingers: a ribbon each, no wider than it has to be to be seen at all, held by the bones that hold the skin under it. */
export function hair(g: THREE.BufferGeometry, seen: { value: number }, light: SkinLight, count = 5200): [THREE.BufferGeometry, THREE.Material] {
  const P = g.attributes.position, S = g.attributes.aSkin, N = g.attributes.normal, I = g.attributes.skinIndex, W = g.attributes.skinWeight, ix = g.index!, T = ix.count / 3, sum = new Float32Array(T), a = new V(), b = new V(), c = new V(), n = new V(), t = new V(), out = new V(); let all = 0; let s0 = 4242; const rnd = () => (s0 = s0 * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < T; k++) { const [i, j, l] = [0, 1, 2].map(q => ix.getX(k * 3 + q)); a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, j).sub(a); c.fromBufferAttribute(P, l).sub(a); all += b.cross(c).length() * (S.getW(i) + S.getW(j) + S.getW(l)); sum[k] = all; }
  const root = new Float32Array(count * 3), way = new Float32Array(count * 4), si = new Uint16Array(count * 4), sw = new Float32Array(count * 4), up = new Float32Array(count * 3);
  for (let h = 0; h < count; h++) {
    const r = rnd() * all; let lo = 0, hi = T - 1; while (lo < hi) { const m = lo + hi >> 1; if (sum[m] < r) lo = m + 1; else hi = m; } let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const [i, j, l] = [0, 1, 2].map(q => ix.getX(lo * 3 + q)); a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, j).sub(a); c.fromBufferAttribute(P, l).sub(a); a.addScaledVector(b, u).addScaledVector(c, v); n.fromBufferAttribute(N, i);
    t.set(-0.75 - 0.5 * rnd(), 0, -0.5 - 0.6 * rnd() + 0.35 * Math.sin(a.x * 0.13 + a.z * 0.07)); if (S.getX(i) < 39) t.set(-0.9, 0, -0.45 + 0.6 * (rnd() - 0.5)); t.addScaledVector(n, -t.dot(n)).normalize(); const fingers = I.getX(i) > 4 ? 0.62 : 1, len = (2.6 + 5.2 * rnd() ** 1.6) * fingers; out.copy(t).multiplyScalar(len); a.toArray(root, h * 3); way.set([out.x, out.y, out.z, 0.14 + 0.34 * rnd()], h * 4); n.toArray(up, h * 3); for (let q = 0; q < 4; q++) { si[h * 4 + q] = I.getComponent(i, q); sw[h * 4 + q] = W.getComponent(i, q); }
  }
  const o = new THREE.InstancedBufferGeometry(), pos: number[] = [], ids: number[] = [], R = 5; for (let k = 0; k <= R; k++) { pos.push(-1, k / R, 0, 1, k / R, 0); if (k) { const q = k * 2; ids.push(q - 2, q - 1, q, q - 1, q + 1, q); } } o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(ids); o.instanceCount = count;
  for (const [name, arr, k] of [['aRoot', root, 3], ['aWay', way, 4], ['aUp', up, 3], ['skinIndex', si, 4], ['skinWeight', sw, 4]] as const) o.setAttribute(name, new THREE.InstancedBufferAttribute(arr, k));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, lights: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), uTall: { value: 1080 } },
    vertexShader: `#include <common>\n#include <skinning_pars_vertex>\n#include <lights_pars_begin>\nattribute vec3 aRoot, aUp; attribute vec4 aWay; uniform float uTall; varying vec4 vC; varying vec2 vH;
      void main(){ vec3 objectNormal=aUp;\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\nfloat k=position.y; mat4 M=modelViewMatrix*skinMatrix; vec3 p=aRoot+aWay.xyz*k*(1.-.12*k)+aUp*(sin(k*2.5)*length(aWay.xyz)*aWay.w-.12); vec4 v=M*vec4(p,1.); vec3 along=normalize((M*vec4(aWay.xyz+aUp*cos(k*2.5)*length(aWay.xyz)*aWay.w*2.5,0.)).xyz), n=normalize(normalMatrix*objectNormal), e=normalize(-v.xyz), side=normalize(cross(along,e));
        float mm=length((M*vec4(aUp,0.)).xyz), px=2.*-v.z/(projectionMatrix[1][1]*uTall), r=max(.035*mm,px*.62); v.xyz+=side*position.x*r*(1.-.6*k); gl_Position=projectionMatrix*v; vH=vec2(position.x,k);
        vec3 lit=vec3(0.), l; float d;\n#if NUM_DIR_LIGHTS > 0\nfor(int i=0;i<NUM_DIR_LIGHTS;i++){ l=directionalLights[i].direction; d=dot(along,l); float through=smoothstep(-.5,.5,dot(n,l)); vec3 h=normalize(l+e); float th=dot(along,h), sheen=pow(max(0.,1.-th*th),24.), back=pow(max(0.,-dot(e,l)*.5+.5),3.); lit+=directionalLights[i].color*through*(sqrt(max(0.,1.-d*d))*.1+sheen*.16+back*.5); }\n#endif
        vC=vec4(vec3(.62,.4,.24)*lit+vec3(.03,.018,.012),min(1.,.035*mm/r)*(.75+.5*fract(aRoot.x*7.1))); }`,
    fragmentShader: 'varying vec4 vC; varying vec2 vH; uniform float uSeen, uSkinNear; void main(){ gl_FragColor=vec4(vC.rgb,vC.a*uSeen*uSkinNear*(1.-vH.x*vH.x)*(1.-vH.y*vH.y*.8)); }' }); Object.assign(m.uniforms, { uSeen: seen, uSkinNear: light.uSkinNear });
  return [o, m];
}
