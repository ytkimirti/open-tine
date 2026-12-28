// The light between the keys, worked out and not looked up. A shadow map has points about as wide as the cracks it should darken, which leaves waves along every edge and rows of dots.
// But where each key is and how far it is down is known exactly, and a black key is close to a plain bar. So every point on the keys asks how much of each lamp, of the sky
// and of what it mirrors the bars and the neighbours beside it cover. The shadow map keeps what is not a key: hands, sleeves and the case.
import * as THREE from 'three'; import { KEYS } from '../audio/engine.ts';
/** Everything here is in the hands' millimetres (see `Hands.place`): a white key is 23.56 wide and its top lies at 50, the keys end at 554, and x is 0 in the middle. */
const W = 23.56, LEVEL = 50, END = 554, FAR = 404, /** half a crack between two whites */ CRACK = 0.45, /** how far down things in the shadow map are pressed, deeper than any key goes */ UNDER = 13;
const f = (v: number) => v < 0 ? `(${v.toFixed(3)})` : v.toFixed(3);
/** The keys near a point, and what they leave of the light. */
const GLSL = `uniform mat4 uKeyAt; uniform sampler2D uKeys; /** black: half its width at the foot and at the top, how high it is, where it begins */ uniform vec4 uKeyBar; /** how much of the way down at its front a key goes at its back */ uniform float uKeyBack; /** how far it leans back for every millimetre up, the left end of the whites, what stands behind them */ uniform vec4 uKeyRun; uniform float uKeyOn; /** for each lamp: which way it is, x and z for every millimetre up, and how wide */ uniform vec4 uKeyLamp[3]; uniform vec2 uKeySlant[3];
  /* the four cracks round a point, all worked out at once: the black key in each and how high it is there, and the white one to its right */
  vec4 barX, barY, ivoryY; float cellX; bool onBar=false; /* the white key beside this flank of a black one */ float beside=0.; /* 1 on the front of a white key, which has nobody beside it, 0 where it turns into the crack */ float ahead=0.;
  #ifdef KEY_TOP
  /* 1 on a black key. Told at its corners: along an edge a point may lie a little outside of its own key, and a white one that takes itself for its black neighbour stands in no shadow */ flat varying float vKeyBlack;
  #endif
  float least(vec4 v){ vec2 a=min(v.xy,v.zw); return min(a.x,a.y); } float most(vec4 v){ vec2 a=max(v.xy,v.zw); return max(a.x,a.y); }
  void keysBy(vec3 P){ float at=floor((P.x-uKeyRun.y)/${f(W)}), back=mix(uKeyBack,1.,(P.z-${f(FAR)})/${f(END - FAR)}); int c=int(at)-1, n=textureSize(uKeys,0).x; cellX=uKeyRun.y+at*${f(W)};
    #define ONE(I,K) { int q=c+I; vec3 a=q>=0&&q<n?texelFetch(uKeys,ivec2(q,0),0).xyz:vec3(1e4,0.,1e3); barX.K=a.x>99.?1e4:cellX+(float(I)-1.)*${f(W)}+a.x; barY.K=uKeyBar.z-a.y*back; ivoryY.K=${f(LEVEL)}-a.z*back; }
    ONE(0,x) ONE(1,y) ONE(2,z) ONE(3,w)
    if(P.z<uKeyBar.w+.4){ 
      #ifdef KEY_TOP
      vec4 far=abs(P.x-barX), own=vKeyBlack<.5?vec4(0.):vec4(lessThanEqual(far,vec4(least(far))));
      #else
      vec4 own=vec4(lessThan(abs(P.x-barX),vec4(uKeyBar.x+.5)));
      #endif
      if(own!=vec4(0.)){ onBar=true; beside=dot(own,mix(ivoryY,ivoryY.xxyz,vec4(lessThan(vec4(P.x),barX)))); barX=mix(barX,vec4(1e4),own); } } }
  float inside(vec2 v, float a, float r){ /* how much of a disc, near enough, lies between two lines */ vec2 t=clamp((v-a)/r,-1.,1.); t=.5+t*(.75-.25*t*t); return max(0.,t.y-t.x); }
  /* How much of a round lamp a point sees. It is cut into strips along the keyboard, and for each the keys cover everything from one slope to another. */
  vec4 barD, barH, barOn; vec2 nb, flank; bvec2 behind; bool white; float barE, barLean; /* what is the same for every lamp */ void readyBy(vec3 P){ vec4 d=barX-P.x, h=barY-P.y; float e=uKeyBar.w-uKeyRun.x*(P.y-${f(LEVEL)})-P.z, lean=(uKeyBar.y-uKeyBar.x)/(uKeyBar.z-${f(LEVEL)}); vec4 there=vec4(lessThan(abs(d),vec4(1e3)))*vec4(greaterThan(h,vec4(.02)));
    nb=ivoryY.xz-P.y; flank=vec2(cellX-${f(CRACK)},cellX+${f(W + CRACK)})-P.x; behind=bvec2(barX.y<1e3&&P.z<uKeyBar.w,barX.z<1e3&&P.z<uKeyBar.w); white=!onBar&&ahead<.5&&max(nb.x,nb.y)>.05; barD=d; barH=h; barOn=there; barE=e; barLean=lean; }
  float rowBy(vec3 P, float a, float b, float r){ if(barOn==vec4(0.)&&!white) return 0.; vec4 d=barD, h=barH, there=barOn; float e=barE, lean=barLean;
    float k=b+uKeyRun.x; vec2 L=vec2(1e3,-1e3), M=L, R=L;
      /* the heights at which the way to the lamp is over the bar and not before it */ float from=.002, top=1e3; if(k>1e-4) top=e/k; else if(k<-1e-4) from=max(from,e/k); else if(e<0.) top=0.; vec4 to=min(h,vec4(top)), on=there*vec4(greaterThan(to,vec4(from)));
      if(on!=vec4(0.)){ to=max(to,vec4(from)); float wide=uKeyBar.x+lean*clamp(P.y+from-${f(LEVEL)},0.,20.); vec4 slim=uKeyBar.x+lean*clamp(P.y+to-${f(LEVEL)},0.,uKeyBar.z-${f(LEVEL)}), x=d-wide, y=d+wide, lo=mix((d-slim)/to,x/from,vec4(lessThan(x,vec4(0.)))), hi=mix((d+slim)/to,y/from,vec4(greaterThan(y,vec4(0.)))), left=on*vec4(lessThan(d,vec4(-wide))), right=on*vec4(greaterThan(d,vec4(wide))), mid=on-left-right;
        L=vec2(least(mix(vec4(1e3),lo,left)),most(mix(vec4(-1e3),hi,left))); R=vec2(least(mix(vec4(1e3),lo,right)),most(mix(vec4(-1e3),hi,right))); M=vec2(least(mix(vec4(1e3),lo,mid)),most(mix(vec4(-1e3),hi,mid))); }
      if(white){ /* the whites on either side, when this one is down or this is its flank */ float front=max(${f(END)}-P.z,.3);
        #define NEXT(K,Q) if(nb.K>.05){ float u=.002, v=nb.K; if(behind.K) u=b>1e-4?max(u,(uKeyBar.w-P.z)/b):1e3; else if(b>1e-4) v=min(v,front/b); if(v>u){ float x=flank.K; Q } }
        NEXT(x, L=vec2(-1e3,max(L.y,x<0.?x/v:x/u));) NEXT(y, R=vec2(min(R.x,x>0.?x/v:x/u),1e3);) }
      return min(1.,inside(L,a,r)+inside(R,a,r)+inside(M,a,r)); }
  /* Two strips, by hand and not in a loop: one of unknown length costs a Mac ten times the rest of the picture. */
  float seenBy(vec3 P, vec4 l, vec2 m){ return 1.-(.5*rowBy(P,l.x+m.x*(-.5),l.y+l.z*(-.5),max(l.w*.8,1e-3))+.5*rowBy(P,l.x+m.x*(.5),l.y+l.z*(.5),max(l.w*.8,1e-3))); }
  float seenOnce(vec3 P, vec4 l){ return 1.-rowBy(P,l.x,l.y,max(l.w*.9,1e-3)); }
  /* The same for what a point mirrors and for the weaker lamps, where the black key on that side is enough. to: how far across and forward it looks for every millimetre up. */
  float mirrors(vec3 P, vec2 to, float r){ bool right=to.x>0.; float d=abs(right?barD.z:barD.y), h=right?barH.z:barH.y, x=abs(to.x), e=barE/max(h,.1); if(h<.05||d>1e3) return 1.; float near=max(d-uKeyBar.y,.1)/h; return 1.-smoothstep(near-r,near+r,x)*(1.-smoothstep(e-r,e+r,to.y*min(1.,near/max(x,.01)))); }
  /* How much of an upright strip of light off to the side, in the room's measure, the black key in between hides, from below. */
  float hiddenBy(float off){ bool right=off>0.; float d=abs(right?barD.z:barD.y), h=right?barH.z:barH.y, near=max(d-uKeyBar.y,.5), far=abs(off); return h<=0.||barE<0.||d>1e3||far*length(uKeyAt[0].xyz)<d?-1e3:h*far/near; }
  vec4 wall(vec4 d, vec4 h){ return .5*(1.-d/sqrt(d*d+h*h+1e-6)); } float wall(float d, float h){ return h<=0.?0.:.5*(1.-d/sqrt(d*d+h*h)); }
  vec4 past(vec4 d, vec4 r){ return .5+.5*d/sqrt(d*d+r*r+1e-4); }
  /* How much of the sky it sees: what a long wall takes from a flat place beside it is known, and how much of the wall there is, near enough. */
  float skyBy(vec3 P, vec3 N){ float flat_=0., side=1., up=clamp(N.y,0.,1.); vec4 off=barX-P.x, d=abs(off), h=max(barY-P.y,0.)*vec4(lessThan(d,vec4(1e3)));
    if(most(h)>0.){ vec4 x=max(vec4(.02),d-.5*(uKeyBar.x+uKeyBar.y)), r=sqrt(x*x+h*h), len=past(vec4(uKeyBar.w-P.z),r), it=wall(x,h)*len; float z=P.z-uKeyBar.w; if(z>0.){ vec4 g=sqrt(z*z+h*h); it+=wall(vec4(z),h)*max(vec4(0.),past(uKeyBar.x+d,g)+past(uKeyBar.x-d,g)-1.); } flat_=dot(it,vec4(1.)); side=least(1.-h/r*len*vec4(greaterThan(off*N.x,vec4(0.)))); }
    if(!onBar&&ahead<1.){ vec2 n=max(ivoryY.xz-P.y,0.), x=abs(vec2(cellX-${f(CRACK)},cellX+${f(W + CRACK)})-P.x), bar=mix(vec2(1.),vec2(smoothstep(uKeyBar.w-4.,uKeyBar.w+4.,P.z)),vec2(lessThan(barX.yz,vec2(1e3))))*(1.-ahead); if(n!=vec2(0.)){ flat_+=wall(x.x,n.x)*bar.x+wall(x.y,n.y)*bar.y; vec2 q=1.-bar*n/sqrt(x*x+n*n+1e-6); side=min(side,N.x<0.?q.x:q.y); } }
    return mix(side,max(.05,1.-flat_),up)*(1.-wall(max(P.z-uKeyRun.z,.1),uKeyRun.w)*up); }
  float slitBy(vec3 P){ float x=P.x-cellX, e=min(x,${f(W)}-x), d=min(ivoryY.y,x<${f(W / 2)}?ivoryY.x:ivoryY.z)-1.-P.y; return onBar||d<=0.||ahead>.5||P.z>${f(END - 1.5)}?1.:mix(1.,1.2/(1.2+2.*d),1.-smoothstep(1.,2.,e)); }
  float crackBy(vec3 P){ float d=onBar?beside-P.y:0.; return d<=0.?1.:1.2/(1.2+2.*d); }
`;
type Mark = THREE.WebGLProgramParametersWithUniforms;
export class KeyShade {
  /** For each crack: how far from its middle the black key stands, and how far that and the white key to the right are down at the front. */ readonly data = new Float32Array((KEYS + 1) * 4); private half = new Uint16Array(0); private map: THREE.DataTexture; private local: [THREE.Vector3, THREE.Vector3][] = []; private crack: number[] = []; private out = new THREE.Matrix4(); private m = new THREE.Matrix4(); private v = new THREE.Vector3();
  readonly u = { uKeyAt: { value: new THREE.Matrix4() }, uKeyOut: { value: this.out }, uKeys: { value: null as THREE.Texture | null }, uKeyBar: { value: new THREE.Vector4() }, uKeyRun: { value: new THREE.Vector4() }, uKeyOn: { value: 0 }, uKeyBack: { value: 0.6 }, uKeyLamp: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uKeySlant: { value: [0, 1, 2].map(() => new THREE.Vector2()) } };
  /** `at` is where the hands' millimetres are in the room. The keys have to be at rest. `back` is what stands behind them: where, and how far above them. */
  constructor(private caps: readonly THREE.Mesh[], private black: (i: number) => boolean, at: THREE.Matrix4, back: readonly [number, number]) {
    this.out.copy(at); this.u.uKeyAt.value.copy(at).invert(); const whites = caps.filter((_, i) => !black(i)).length, n = whites + 1; this.data = new Float32Array(n * 4); this.half = new Uint16Array(n * 4); this.map = new THREE.DataTexture(this.half, n, 1, THREE.RGBAFormat, THREE.HalfFloatType); this.u.uKeys.value = this.map; for (let c = 0; c < n; c++) this.data[c * 4] = 1e4; this.data[n * 4 - 2] = 1e3;
    let c = 0, bar: THREE.Mesh | null = null; const box = new THREE.Box3(), first: number[] = [], P = this.v; caps.forEach((cap, i) => {
      if (cap.matrixAutoUpdate) cap.updateMatrix(); const M = this.m.multiplyMatrices(cap.parent!.matrixWorld, cap.matrix).premultiply(this.u.uKeyAt.value), p = cap.geometry.attributes.position; box.makeEmpty(); for (let k = 0; k < p.count; k++) box.expandByPoint(P.fromBufferAttribute(p, k).applyMatrix4(M)); const mid = (box.min.x + box.max.x) / 2;
      const inv = M.clone().invert(); this.local.push([new THREE.Vector3(mid, LEVEL, END).applyMatrix4(inv), new THREE.Vector3(mid, LEVEL, FAR).applyMatrix4(inv)]);
      if (black(i)) { this.data[c * 4] = mid; this.crack.push(c); bar ??= cap; if (bar === cap) this.measure(p, M, mid, box); } else { if (!first.length) first.push(box.min.x); this.crack.push(c++); }
    });
    const left = first[0] - CRACK; for (let c = 0; c < n; c++) if (this.data[c * 4] < 1e4) this.data[c * 4] -= left + c * W; this.u.uKeyRun.value.set(this.u.uKeyRun.value.x, left, back[0], back[1]); this.pose(true);
  }
  /** The bar that is closest to a black key. */
  private measure(p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, M: THREE.Matrix4, mid: number, box: THREE.Box3) {
    const top = box.max.y; let slim = 0, start = -1e3; const P = this.v; for (let k = 0; k < p.count; k++) { P.fromBufferAttribute(p, k).applyMatrix4(M); if (P.y > top - 0.7) slim = Math.max(slim, Math.abs(P.x - mid)); if (P.y > top - 0.9) start = Math.max(start, P.z); }
    this.u.uKeyBar.value.set((box.max.x - box.min.x) / 2, slim, top, box.max.z); this.u.uKeyRun.value.x = (box.max.z - start) / (top - LEVEL);
  }
  /** Reads off how far each key is down. */
  pose(moved = false) {
    const { data, v, m } = this; this.caps.forEach((cap, i) => {
      if (cap.matrixAutoUpdate) cap.updateMatrix(); m.multiplyMatrices(cap.parent!.matrixWorld, cap.matrix).premultiply(this.u.uKeyAt.value); const at = this.crack[i] * 4 + (this.black(i) ? 1 : 2), y = LEVEL - v.copy(this.local[i][0]).applyMatrix4(m).y; if (Math.abs(data[at] - y) < 1e-3) return;
      data[at] = y; moved = true; if (y > 3) this.u.uKeyBack.value = (LEVEL - v.copy(this.local[i][1]).applyMatrix4(m).y) / y; });
    if (moved) { data.forEach((x, k) => { this.half[k] = THREE.DataUtils.toHalfFloat(x); }); this.map.needsUpdate = true; }
  }
  /** Where the lamps stand and how wide they are: half the width over the distance. The first is the one with a shadow map. */
  lamps(all: readonly THREE.DirectionalLight[], wide: readonly number[]) {
    all.forEach((l, i) => { const d = this.v.copy(l.position).sub(l.target.position).transformDirection(this.u.uKeyAt.value), y = Math.max(0.12, d.y), a = d.x / y, b = d.z / y, k = wide[i] / y, bb = Math.sqrt(1 + b * b) * k; /* a round lamp, seen on a plane above the keys, is an ellipse that leans */ this.u.uKeyLamp.value[i].set(a, b, bb, k * Math.sqrt(Math.max(1e-6, 1 + a * a - (a * b) ** 2 / (1 + b * b)))); this.u.uKeySlant.value[i].set(a * b * k / Math.sqrt(1 + b * b), 0); });
  }
  private at(s: Mark) { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\ncentroid varying vec3 vKeyMm; uniform mat4 uKeyAt;\n#ifdef KEY_TOP\nflat varying float vKeyBlack; uniform sampler2D uKeys; uniform vec4 uKeyRun, uKeyBar;\n#endif').replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 at=vec4(transformed,1.);\n#ifdef USE_BATCHING\n at=batchingMatrix*at;\n#endif\n#ifdef USE_INSTANCING\n at=instanceMatrix*at;\n#endif\n vKeyMm=(uKeyAt*(modelMatrix*at)).xyz;
    #ifdef KEY_TOP
    float c=floor((vKeyMm.x-uKeyRun.y)/${f(W)}+.5); int n=textureSize(uKeys,0).x, q=int(c); vKeyBlack=q>=0&&q<n&&vKeyMm.z<uKeyBar.w+.3&&abs(uKeyRun.y+c*${f(W)}+texelFetch(uKeys,ivec2(q,0),0).x-vKeyMm.x)<uKeyBar.x+.25?1.:0.;
    #endif
    }`); }
  /** `first` is what is seen of the lamp with a shadow map, `rest` of the two without. */ private lit(s: Mark, first: string, rest = '') {
    const call = 'getDirectionalLightInfo( directionalLight, directLight );', all = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin); if (!all.includes(call)) throw new Error('three.js has changed its lamps');
    s.fragmentShader = all.replace(call, `${call}\n#if UNROLLED_LOOP_INDEX < ${rest ? 3 : 1}\n if(uKeyOn*keyIn>0.&&dot(geometryNormal,directLight.direction)>0.) directLight.color*=mix(1.,\n#if UNROLLED_LOOP_INDEX == 0\n ${first}*keyCrack\n#else\n ${rest}*keyDeep\n#endif\n ,uKeyOn*keyIn);\n#endif`);
  }
  /** For the tops of the keys, black and white. */
  keys<T extends THREE.MeshStandardMaterial>(m: T): T {
    const before = m.onBeforeCompile, id = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => `keys-${id}`; m.defines = { ...m.defines, KEY_TOP: 1 };
    m.onBeforeCompile = (s, r) => { before.call(m, s, r); this.at(s); this.lit(s, 'seenBy(vKeyMm,uKeyLamp[i],uKeySlant[i])', 'mirrors(vKeyMm,uKeyLamp[i].xy,uKeyLamp[i].w)');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\ncentroid varying vec3 vKeyMm; ${GLSL} float keyCrack=1., keyDeep=1., keyIn=1.;`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n vec3 keyN=normalize(mat3(uKeyAt)*inverseTransformDirection(normal,viewMatrix)); /* some fronts stand back under the edge of their top */ ahead=max(smoothstep(${f(END - 3)},${f(END - 0.8)},vKeyMm.z),smoothstep(${f(END - 6)},${f(END - 4)},vKeyMm.z)*smoothstep(.5,.85,keyN.z))*(1.-smoothstep(.1,.45,abs(keyN.x))); keysBy(vKeyMm); readyBy(vKeyMm); keyCrack=crackBy(vKeyMm); keyDeep=mix(1.,keyCrack*slitBy(vKeyMm),uKeyOn);`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n if(uKeyOn>0.){ float sky=skyBy(vKeyMm,keyN)*keyCrack; /* what is dark in a white key has been past other white ones */ reflectedLight.indirectDiffuse*=mix(vec3(1.),pow(vec3(sky),vec3(.94,1.,1.04)),uKeyOn);
          reflectedLight.indirectSpecular*=mix(1.,mix(1.,sky,.35),uKeyOn); if(vKeyMm.y<${f(LEVEL + 1)}&&keyN.y>.3){ vec3 back=mat3(uKeyAt)*inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix); float y=max(back.y,.04*uKeyAt[1].y); reflectedLight.indirectSpecular*=mix(1.,mirrors(vKeyMm,back.xz/y,mix(.03,.3,roughnessFactor)*length(uKeyAt[1].xyz)/y),uKeyOn); } }`); }; m.needsUpdate = true; return m;
  }
  /** For the wood under them, of which a crack shows a little. Behind the board they come out into the light again. */
  under<T extends THREE.MeshStandardMaterial>(m: T): T {
    const before = m.onBeforeCompile, id = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => `wood-${id}`;
    m.defines = { ...m.defines, KEY_UNDER: 1 }; m.onBeforeCompile = (s, r) => { before.call(m, s, r); this.at(s); this.lit(s, '1.', '1.'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\ncentroid varying vec3 vKeyMm; ${GLSL} float keyCrack=1., keyDeep=1., keyIn=1.;`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n /* what lies deep is seen through the crack from further in front */ keyIn=smoothstep(-6.,0.,vKeyMm.z-${f(FAR)}+clamp(46.-vKeyMm.y,0.,30.))*step(vKeyMm.z,${f(END)})*step(0.,vKeyMm.y)*(1.-.8*smoothstep(${f(END - 14)},${f(END - 4)},vKeyMm.z)*smoothstep(.3,.8,(mat3(uKeyAt)*inverseTransformDirection(normal,viewMatrix)).z/length(uKeyAt[0].xyz))); /* the front of the wood faces the room. And the same brass is elsewhere too */ if(keyIn>0.){ keysBy(vKeyMm); keyCrack=crackBy(vKeyMm); if(!onBar) keyCrack=1.2/(1.2+max(0.,ivoryY.y-1.-vKeyMm.y)); keyDeep=mix(1.,keyCrack,uKeyOn*keyIn); }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n if(uKeyOn*keyIn>0.){ float sky=mix(1.,skyBy(vKeyMm,normalize(mat3(uKeyAt)*inverseTransformDirection(normal,viewMatrix)))*keyCrack,uKeyOn*keyIn); reflectedLight.indirectDiffuse*=sky; reflectedLight.indirectSpecular*=sky; }'); }; m.needsUpdate = true; return m;
  }
  /** For what comes down between them: a finger beside a black key stands in its shadow. */
  among<T extends THREE.MeshStandardMaterial>(m: T): T {
    const before = m.onBeforeCompile, id = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => `among-${id}`;
    m.onBeforeCompile = (s, r) => { before.call(m, s, r); this.at(s); this.lit(s, 'seenOnce(vKeyMm,uKeyLamp[i])'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\ncentroid varying vec3 vKeyMm; ${GLSL} const float keyCrack=1., keyDeep=1.; float keyIn=0.;`).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n if(uKeyOn>0.&&vKeyMm.y<uKeyBar.z&&vKeyMm.y>0.&&vKeyMm.z<uKeyBar.w+20.){ keyIn=1.; keysBy(vKeyMm); onBar=true; readyBy(vKeyMm); /* the whites are under it */ }'); }; m.needsUpdate = true; return m;
  }
  /** In the shadow map the keys lie flat, below where any of them goes, and without a crack: they still keep the light off what is under them, and none of it falls on themselves. */
  flatten(g: THREE.Object3D) {
    const made = new Map<THREE.Side, THREE.MeshDepthMaterial>(), other = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
    g.traverse(o => { const q = o as THREE.Mesh; if (!q.isMesh || !q.castShadow || q.customDepthMaterial) return; const side = other[[q.material].flat()[0].side]; let d = made.get(side); if (!d) { made.set(side, d = new THREE.MeshDepthMaterial({ side })); d.customProgramCacheKey = () => 'flat-keys'; d.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uKeyAt, uKeyOut; uniform float uKeyOn;').replace('#include <project_vertex>', `#include <project_vertex>
      if(uKeyOn>0.){ vec4 at=vec4(transformed,1.);\n#ifdef USE_BATCHING\n at=batchingMatrix*at;\n#endif\n#ifdef USE_INSTANCING\n at=instanceMatrix*at;\n#endif\n vec3 k=(uKeyAt*(modelMatrix*at)).xyz; if(k.z>${f(FAR - 8)}&&k.z<${f(END + 6)}){ k.y=mix(k.y,min(k.y,${f(LEVEL - UNDER)}),uKeyOn); k.x+=sign(normal.x)*step(.6,abs(normal.x))*.7; /* and their fronts stand back a little, or they would lie in their own shadow here and there */ k.z=min(k.z,${f(END - 4)}); } gl_Position=projectionMatrix*(viewMatrix*(uKeyOut*vec4(k,1.))); }`); }; } q.customDepthMaterial = d; });
  }
}
