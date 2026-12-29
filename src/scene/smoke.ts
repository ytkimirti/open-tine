// Smoke from the ember of a cigarette. What he breathes out is in breath.ts. The warm air above the ember is a column with still air round it, and at its edge it rolls up into rings, as every plume does. The rings carry each other and the smoke along by the law of Biot and Savart, so that it goes up as one thread, starts to sway, and folds into curls by itself.
// Every moment lets go a small loop of smoke at the ember. What is drawn is the sheet between the loops: it holds as much smoke as it was given, so it is thinner where it is stretched, and darker where it is seen edge on. The graphics card does all of it.
// It steps along the piece's own time, 60 times a second, so a moment in the piece looks the same however it is reached.
import type { Draw } from './breath.ts'; import * as THREE from 'three'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export type Air = { at: number[]; step: number; size: number[]; data: number; into: number[] };
/** Points of a loop, points of a ring, loops alive, and how many loops go by from one ring to the next. */
const LOOP = 48, RING = 12, ROWS = 232, EVERY = 8, DT = 1 / 60, ACROSS = 2, ALONG = 2;
const COMMON = `precision highp float; precision highp sampler2D; precision highp sampler3D;
  const int LOOP=${LOOP}, RING=${RING}, ROWS=${ROWS}, EVERY=${EVERY}; const float DT=1./60.; float soft(float a, float b, float x){ return smoothstep(a,b,x); } int rowOf(int b){ return ((b%ROWS)+ROWS)%ROWS; }`;
const HEAD = `/** How far a point is from his head, and which way is out. */
  vec4 head(vec3 p){ vec3 q=((uInto*vec4(p,1.)).xyz-uAt)/uCell; if(any(lessThan(q,vec3(1.)))||any(greaterThan(q,uSize-2.))) return vec4(0.,1.,0.,99.); vec3 s=(q+.5)/uSize, e=1.6/uSize;
    #define F(v) (texture(tHead,(v).zyx).r*255.-128.)
    vec3 g=vec3(F(s+vec3(e.x,0.,0.))-F(s-vec3(e.x,0.,0.)),F(s+vec3(0.,e.y,0.))-F(s-vec3(0.,e.y,0.)),F(s+vec3(0.,0.,e.z))-F(s-vec3(0.,0.,e.z))); return vec4(normalize(transpose(mat3(uInto))*g+1e-6),F(s)*.5); }`;
const STEP = `${COMMON} layout(location=0) out vec4 oP; layout(location=1) out vec4 oV; uniform sampler2D tP, tV; uniform sampler3D tHead; uniform int uG; uniform vec3 uTip, uAt, uSize; uniform mat4 uInto; uniform float uCell;
  vec3 dice(float n){ return fract(sin(vec3(n,n+17.3,n+41.9)*12.9898)*43758.5453)*2.-1.; }
  ${HEAD}
  /** The air of the room is never quite still. */
  vec3 room(vec3 p, float t){ return vec3(11.*sin(t*.53)+8.*sin(t*1.31+p.y*.009)+7.*sin(p.y*.021-t*2.1+p.z*.013),0.,8.*cos(t*.47+1.)+7.*sin(t*1.13+p.y*.011+2.)+7.*cos(p.y*.019-t*1.9+p.x*.015)); }
  vec3 flow(vec3 p, float age, float t){
    // It leaves the ember slowly, is lifted by its own warmth, and hands that on to the rings.
    float up=50.+250.*(1.-exp(-age/.3)); vec3 w=vec3(0.,up*(1.-.55*soft(.4,1.3,age)),0.)+room(p,t)*soft(0.,.5,age);
    for(int j=0;j<ROWS/EVERY;j++){ int b=((uG-1)/EVERY-j)*EVERY; float a=float(uG-1-b)*DT, k=soft(.35,1.2,a)*(1.-soft(2.4,3.9,a)); if(k<=0.) continue; int r=rowOf(b); vec4 o=texelFetch(tP,ivec2(LOOP+RING-1,r),0); if(int(o.w)!=b) continue; float core=130.+210.*a; // a whirl grows wider and slower with time
      vec3 s=vec3(0.); for(int i=0;i<RING;i++){ vec4 n=texelFetch(tP,ivec2(LOOP+i,r),0); vec3 l=n.xyz-o.xyz, d=p-.5*(n.xyz+o.xyz); l*=min(1.,45./(length(l)+1e-3)); float q=dot(d,d)+core; s+=cross(l,d)/(q*sqrt(q)); o=n; } w+=s*k*840.; }
    float v=length(w); if(v>700.) w*=700./v; vec4 h=head(p); if(h.w<46.){ float by=soft(46.,10.,h.w), n=dot(w,h.xyz), full=length(w); w-=h.xyz*n*(n<0.?by:.6*by*soft(.8,.2,h.y)); w*=1.+.35*by*min(1.,abs(min(n,0.))/(full+1.)); w*=1.-.25*by; } return w; }
  void main(){ ivec2 c=ivec2(gl_FragCoord.xy); int b=uG-((uG-c.y)%ROWS+ROWS)%ROWS, k=c.x; float t=float(uG)*DT; oV=vec4(0.,60.,0.,0.);
    if(b==uG){ if(k<LOOP){ float a=6.2831853*float(k)/float(LOOP); oP=vec4(uTip+vec3(cos(a)*1.9,0.,sin(a)*1.2),float(b)); }
      else { float a=6.2831853*float(k-LOOP)/float(RING); vec3 z=dice(float(b)), y=dice(float(b)+.37); float R=15.+3.5*z.x; vec3 o=vec3(cos(a),0.,-sin(a)); o.y=dot(o.xz,y.xz)*.45; oP=vec4(uTip+vec3(z.y,0.,z.z)*2.6+o*R*(1.+.12*y.y*cos(2.*a+z.x*3.)),float(b)); } return; }
    vec4 p=texelFetch(tP,c,0); if(int(p.w)!=b){ oP=vec4(0.,0.,0.,-9.); return; } float age=float(uG-1-b)*DT; vec3 v=flow(p.xyz,age,t-DT), old=age>.01?texelFetch(tV,c,0).xyz:v; p.xyz+=DT*(1.5*v-.5*old); vec4 h=head(p.xyz); if(h.w<10.) p.xyz+=h.xyz*(10.-h.w); oP=p; oV=vec4(v,0.); }`;
const SHEET = `${COMMON} attribute vec2 place; uniform sampler3D tHead; uniform vec3 uAt, uSize; uniform mat4 uInto; uniform float uCell; uniform vec2 uPx; uniform sampler2D tP, tQ; uniform int uG, uRows; uniform float uPart; uniform vec3 uPull[2]; varying float vThin; varying vec3 vN, vV; varying float vAge;
  vec3 at(int r, int k){ r=clamp(r,0,uRows-1); int b=uG-r; ivec2 c=ivec2(((k%LOOP)+LOOP)%LOOP,rowOf(b)); vec4 p=texelFetch(tP,c,0), q=texelFetch(tQ,c,0); return int(q.w)==b?mix(q.xyz,p.xyz,uPart):p.xyz; }
  ${HEAD}
  vec4 weigh(float u){ float a=u*u, b=a*u; return .5*vec4(-b+2.*a-u,3.*b-5.*a+2.,-3.*b+4.*a+u,b-a); } vec4 lean(float u){ float a=u*u; return .5*vec4(-3.*a+4.*u-1.,9.*a-10.*u,-9.*a+8.*u+1.,3.*a-2.*u); }
  void main(){ int r=int(floor(place.x)), k=int(floor(place.y)); vec4 wr=weigh(fract(place.x)), dr=lean(fract(place.x)), wk=weigh(fract(place.y)), dk=lean(fract(place.y)); vec3 P=vec3(0.), A=vec3(0.), B=vec3(0.);
    for(int i=0;i<4;i++){ vec3 a=at(r-1+i,k-1), b=at(r-1+i,k), c=at(r-1+i,k+1), d=at(r-1+i,k+2), m=a*wk.x+b*wk.y+c*wk.z+d*wk.w; P+=m*wr[i]; A+=m*dr[i]; B+=(a*dk.x+b*dk.y+c*dk.z+d*dk.w)*wr[i]; }
    vec3 n=cross(B,A); float area=length(n); vAge=max(0.,(place.x-1.+uPart)/float(ROWS-1)); float s=vAge*float(ROWS-1)*DT;
    float turn=place.y/float(LOOP)*6.2831853, born=float(uG)-place.x; /* more on one side than on the other, and never for long */ float streak=.62+.38*sin(2.*turn+born*.031)*sin(turn-born*.017+1.)+.3*sin(5.*turn-born*.023+2.)*sin(born*.041);
    /* while he draws, the air goes in through the ember and little is left to rise; it burns hotter for a while after */ float lit=1.; for(int i=0;i<2;i++){ float w=(born-9000.)*DT-uPull[i].x, l=uPull[i].y; lit*=1.-.82*soft(0.,.35,w)*soft(l+.25,l-.2,w); lit*=1.+.5*uPull[i].z*soft(l,l+.4,w)*exp(-max(0.,w-l)/2.); }
    vThin=lit*pow(1.1/(area+.5),.66)*max(.12,streak)*soft(0.,.012,vAge)*pow(max(0.,1.-vAge),.8)*soft(34.,8.,length(A))*soft(40.,14.,length(B))*step(place.x,float(uRows-2))*soft(3.,9.,head(P).w); /* a sheet drawn from one side of him to the other must not go through him */ vec4 e=modelViewMatrix*vec4(P,1.); vN=mat3(modelViewMatrix)*n/max(area,1e-4); vV=e.xyz;
    #ifdef WIDE
    e.xy-=normalize(vN.xy+1e-5)*e.z*uPx.y*2.6/projectionMatrix[1][1]; /* it must not slip between the points of a smaller picture */
    #endif
    gl_Position=projectionMatrix*e; }`;
/** How much smoke a line of sight meets: more along a sheet than across it. With time its edges soften. From across the room a thread is finer than a point of the picture, and gets some help. */
const MUCH = 'float much(){ float f=abs(dot(normalize(vN+1e-5),normalize(vV))); /* near the ember it is a thread and not yet a sheet: thickest in the middle, nothing at its edges */ return 1.-exp(-clamp(vThin,0.,1.1)*uMuch*(1.+2.6*smoothstep(6.,28.,-vV.z))*mix(mix(.3,.9,smoothstep(6.,28.,-vV.z))*f*f,1./max(f,.17+.5*vAge),smoothstep(.1,.38,vAge))); }';
const table = (w: number, h: number) => new THREE.WebGLRenderTarget(w, h, { count: 2, type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
export class Smoke {
  readonly mesh: THREE.Mesh; private now = table(LOOP + RING, ROWS); private was = table(LOOP + RING, ROWS); private g = NaN; private n = 0; private t = 0; private into: THREE.Matrix4; private lamps: THREE.DirectionalLight[] | null = null; private sun = new THREE.Vector3(); private to = new THREE.Vector3(); private tip = new THREE.Vector3(); private last = new THREE.Vector3();
  private u = { uHere: { value: 0 }, uDay: { value: 0 }, uMuch: { value: 0.11 }, tP: { value: null as THREE.Texture | null }, tQ: { value: null as THREE.Texture | null }, uG: { value: 0 }, uRows: { value: 0 }, uPart: { value: 0 }, uPx: { value: new THREE.Vector2() }, /** The last two draws: when, how long, how deep. */ uPull: { value: [new THREE.Vector3(-99, 1, 0), new THREE.Vector3(-99, 1, 0)] }, uFrom: { value: [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0)] }, uLamp: { value: [new THREE.Color(), new THREE.Color()] } };
  private s = { tP: { value: null as THREE.Texture | null }, tV: { value: null as THREE.Texture | null }, tHead: { value: null as THREE.Texture | null }, uG: { value: 0 }, uTip: { value: new THREE.Vector3() }, uAt: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector3() }, uInto: { value: new THREE.Matrix4() }, uCell: { value: 10 } };
  private quad = new FullScreenQuad(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: STEP, uniforms: this.s, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }));
  /** The light it stands in. */ get light() { return this.u; }
  /** When he draws on it. */ pulls(all: Draw[], t: number) { const near = all.filter(d => d.at < t).slice(-2); this.u.uPull.value.forEach((v, i) => { const d = near[i]; if (d) v.set(d.at, d.pull, d.deep); else v.set(-99, 1, 0); }); }
  constructor(air: Air, /** How far each point round his head is from it, half millimetres. */ far: Int8Array) {
    const { tHead, uAt, uSize, uInto, uCell } = this.s; Object.assign(this.u, { tHead, uAt, uSize, uInto, uCell }); Object.assign(this.sharp.uniforms, { tHead, uAt, uSize, uInto, uCell }); const a = air.into; this.into = new THREE.Matrix4().set(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8], a[9], a[10], a[11], 0, 0, 0, 1); this.s.uAt.value.fromArray(air.at); this.s.uSize.value.fromArray(air.size); this.s.uCell.value = air.step;
    const [nx, ny, nz] = air.size, solid = new THREE.Data3DTexture(Uint8Array.from(far, x => x + 128), nz, ny, nx); solid.format = THREE.RedFormat; solid.type = THREE.UnsignedByteType; solid.minFilter = solid.magFilter = THREE.LinearFilter; solid.unpackAlignment = 1; solid.needsUpdate = true; this.s.tHead.value = solid;
    const w = LOOP * ACROSS + 1, h = (ROWS - 1) * ALONG + 1, g = new THREE.BufferGeometry(), place = new Float32Array(w * h * 2), ix: number[] = []; for (let r = 0; r < h; r++) for (let k = 0; k < w; k++) { const i = r * w + k; place[i * 2] = r / ALONG; place[i * 2 + 1] = k / ACROSS; if (r < h - 1 && k < w - 1) ix.push(i, i + 1, i + w, i + 1, i + w + 1, i + w); }
    g.setAttribute('place', new THREE.BufferAttribute(place, 2)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(w * h * 3), 3)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, vertexShader: SHEET,
      // Smoke this fine throws light onwards more than back: it is brightest against the lamp.
      fragmentShader: `uniform float uHere, uDay, uMuch; uniform vec3 uFrom[2], uLamp[2]; varying float vThin, vAge; varying vec3 vN, vV; ${MUCH}
        void main(){ vec3 e=normalize(vV), c=vec3(.1,.112,.135); for(int i=0;i<2;i++){ float m=dot(e,uFrom[i]); c+=uLamp[i]*(.075+.19/pow(1.36-1.2*m,1.5)*.36); } gl_FragColor=vec4(mix(c*vec3(.86,.96,1.14),vec3(.2,.225,.28),uDay),min(1.,much()*uHere*mix(1.,2.4,uDay)));
          #include <colorspace_fragment>
        }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; this.mesh.visible = false; this.mesh.userData.haze = this;
    this.mesh.onBeforeRender = (_r, scene, camera) => { this.lamps ??= (scene as THREE.Scene).children?.filter(o => o instanceof THREE.DirectionalLight).sort((a, b) => +b.castShadow - +a.castShadow).slice(0, 2) as THREE.DirectionalLight[]; this.lamps.forEach((l, i) => { this.u.uFrom.value[i].copy(this.sun.setFromMatrixPosition(l.matrixWorld)).sub(this.to.setFromMatrixPosition(l.target.matrixWorld)).normalize().transformDirection(camera.matrixWorldInverse); this.u.uLamp.value[i].copy(l.color).multiplyScalar(l.intensity); }); };
  }
  /** Tells the lens that here is something nearer than the wall behind: it takes away from the blur of each point as much as the smoke hides. */
  readonly sharp = new THREE.ShaderMaterial({ defines: { WIDE: 1 }, uniforms: { ...this.u, tShape: { value: null as THREE.Texture | null }, uClip: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, uFocus: { value: 6 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, toneMapped: false, vertexShader: SHEET,
    fragmentShader: `uniform float uHere, uMuch, uFocus; uniform sampler2D tShape; uniform vec2 uClip, uPx; varying float vThin, vAge; varying vec3 vN, vV; ${MUCH}
      void main(){ float z=-vV.z, d=texture2D(tShape,gl_FragCoord.xy*uPx).x; if(uClip.x*uClip.y/(uClip.y-d*(uClip.y-uClip.x))<z) discard; gl_FragColor=vec4(0.,0.,0.,uHere*min(1.,much()*9.)*(1.-min(1.,abs(1.-uFocus/z)*1.25))); }` });
  /** `head`: where the head's bone has gone, in the body's millimetres. */
  update(t: number, tip: THREE.Vector3, head: THREE.Matrix4, here: number, day: number) { this.u.uHere.value = here; this.u.uDay.value = day; this.s.uInto.value.copy(head).invert().premultiply(this.into); this.tip.copy(tip); this.t = t; if (this.mesh.visible = here > 0) this.due = true; }
  private due = false;
  /** Goes on to where the piece is. Before anything is drawn. */
  step(r: THREE.WebGLRenderer) {
    if (!this.due) return; this.due = false; if (r.extensions && !r.extensions.has('EXT_color_buffer_float')) { this.mesh.visible = false; return; } const g = Math.floor(this.t / DT) + 1; if (g < this.g && this.g - g < 30) { this.u.uPart.value = 0; return; } /* a moment back is no reason to begin again */ if (!(g >= this.g && g - this.g < 60)) { this.g = g - ROWS; this.n = 0; this.last.copy(this.tip); }
    if (this.g < g) { const back = r.getRenderTarget(); const from = this.g; while (this.g < g) { this.g++; this.s.uTip.value.lerpVectors(this.last, this.tip, (this.g - from) / (g - from)); const { now, was, s } = this; s.tP.value = now.textures[0]; s.tV.value = now.textures[1]; s.uG.value = this.g + 9000; r.setRenderTarget(was); this.quad.render(r); this.now = was; this.was = now; this.n = Math.min(ROWS, this.n + 1); } r.setRenderTarget(back); this.last.copy(this.tip); }
    const u = this.u; u.tP.value = this.now.textures[0]; u.tQ.value = this.was.textures[0]; u.uG.value = this.g + 9000; u.uRows.value = this.n; u.uPart.value = Math.min(1, Math.max(0, this.t / DT - (this.g - 1)));
  }
}
