// A real lens in front of the piano. From across the room it changes nothing; up close, light gets lost in every corner, only the hands are sharp, and the picture is printed like film.
import * as THREE from 'three'; import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';
const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', NOISE = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';
const quad = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending }));

/** Takes the picture. `near` is how close the camera is, 0 to 1. */
export class Film extends Pass {
  near = 0; /** Distance to what is sharp, world units. */ focus = 6; /** How strongly things blur off that distance: the radius, in pixels of a picture 1080 high, of something infinitely far away. */ open = 16; /** World units per millimetre. */ unit = 0.0058;
  private film = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: new URLSearchParams(location.search).has('still') ? 0 : 4, stencilBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat) }); private dim = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false }); private lit = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  private u = { tFilm: { value: this.film.texture }, tDepth: { value: this.film.depthTexture }, tDim: { value: this.dim.texture }, tLit: { value: this.lit.texture }, uClip: { value: new THREE.Vector2() }, uProj: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, uUnit: { value: 0.0058 }, uNear: { value: 0 }, uFocus: { value: 6 }, uOpen: { value: 0 } };
  /** How much of the sky every point still sees, from the depths alone. Two sizes of corner at once: between a finger and its key, and under the whole hand. */
  private corners = quad(`varying vec2 u; uniform sampler2D tDepth; uniform vec2 uClip, uProj, uPx; uniform float uUnit; ${NOISE}
    float far(vec2 p){ return uClip.x*uClip.y/(uClip.y-texture2D(tDepth,p).x*(uClip.y-uClip.x)); } vec3 at(vec2 p){ float z=far(p); return vec3((p*2.-1.)/uProj*z,-z); }
    void main(){ vec2 e=uPx, m=(floor(u/e+.25)+.5)*e; vec3 P=at(m); /* this picture is half the size: its middles fall between two rows of the film, where rounding would pick one or the other */  vec3 a=at(m+vec2(e.x,0.))-P, b=P-at(m-vec2(e.x,0.)), c=at(m+vec2(0.,e.y))-P, d=P-at(m-vec2(0.,e.y)), n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
      float turn=ign(gl_FragCoord.xy)*6.2831853, lost=0., all=0.; vec2 asp=vec2(uProj.x,uProj.y)*.5/-P.z; P+=n*uUnit*.35;
      for(int i=0;i<22;i++){ float s=(float(i)+.5)/22., big=mod(float(i),2.), R=uUnit*mix(13.,62.,big), r=R*s*(.35+.65*s); float t=float(i)*2.3999632+turn; vec2 q=m+vec2(cos(t),sin(t))*r*asp; vec3 v=at(q)-P; float l=dot(v,v), k=max(0.,dot(v,n)/sqrt(l+1e-9)-.06)/(1.+l*5./(R*R)), w=mix(1.,1.25,big); lost+=k*w; all+=w; }
      gl_FragColor=vec4(clamp(1.-2.5*lost/all,0.,1.),-P.z,0.,1.); }`, this.u);
  private develop = quad(`varying vec2 u; uniform sampler2D tFilm, tDepth, tDim; uniform vec2 uClip, uPx; uniform float uNear, uFocus, uOpen;
    void main(){ vec3 c=max(texture2D(tFilm,u).rgb,0.); if(!(c.r+c.g+c.b<1e5)) c=vec3(0.); float z=uClip.x*uClip.y/(uClip.y-texture2D(tDepth,u).x*(uClip.y-uClip.x)), a=0., w=0.;
      for(int i=0;i<16;i++){ vec2 o=vec2(float(i%4),float(i/4))-1.5, g=texture2D(tDim,u+o*uPx*2.).xy; float k=exp(-abs(g.y-z)/z*160.)+1e-4; a+=g.x*k; w+=k; }
      a=mix(1.,a/w,uNear); float l=dot(c,vec3(.25,.65,.1)); a=mix(a,sqrt(a),smoothstep(.35,1.5,l)); c*=pow(vec3(a),vec3(.86,1.02,1.08)); // the lamp reaches where the sky does not, and light that finds its way out of a corner has touched its warm sides
      gl_FragColor=vec4(c,clamp(uOpen*(1.-uFocus/z),-uOpen*.8,uOpen)); }`, this.u);
  /** Every point is spread over a disc. One in front may cover what is behind it; one behind must not run over what is sharp. */
  private blur = quad(`varying vec2 u; uniform sampler2D tLit; uniform vec2 uPx; uniform float uOpen; ${NOISE}
    void main(){ vec4 c=texture2D(tLit,u); vec3 sum=c.rgb; float all=1., own=abs(c.a), turn=ign(gl_FragCoord.xy)*6.2831853, most=uOpen;
      for(int i=0;i<44;i++){ float r=sqrt((float(i)+.5)/44.)*most, t=float(i)*2.3999632+turn; vec4 s=texture2D(tLit,u+vec2(cos(t),sin(t))*r*uPx); float b=abs(s.a); if(s.a>c.a) b=min(b,own*1.6); float m=smoothstep(r-.75,r+.75,b); vec3 v=min(s.rgb,vec3(6.)); sum+=mix(sum/all,v,m); all+=1.; }
      gl_FragColor=vec4(sum/all,1.); }`, this.u);
  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) { super(); }
  override setSize(w: number, h: number) { this.film.setSize(w, h); this.lit.setSize(w, h); this.dim.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.u.uPx.value.set(1 / w, 1 / h); }
  override render(r: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    if (!(this.needsSwap = this.near > 0.004)) { r.setRenderTarget(read); r.render(this.scene, this.camera); return; }
    const { u, camera: c } = this, P = c.projectionMatrix.elements; u.uClip.value.set(c.near, c.far); u.uProj.value.set(P[0], P[5]); u.uUnit.value = this.unit; u.uNear.value = this.near; u.uFocus.value = this.focus; u.uOpen.value = Math.max(0.01, this.open * this.near * this.film.height / 1080);
    r.setRenderTarget(this.film); r.render(this.scene, c); r.setRenderTarget(this.dim); this.corners.render(r); r.setRenderTarget(this.lit); this.develop.render(r); r.setRenderTarget(write); this.blur.render(r);
  }
}
/** The last step, on the finished picture: corners a little darker, shadows a little cooler, and grain. */
export const PRINT = { uniforms: { tDiffuse: { value: null }, uNear: { value: 0 }, uTick: { value: 0 }, uDay: { value: 0 } }, vertexShader: VERT.replace('vec4(position.xy,0.,1.)', 'projectionMatrix*modelViewMatrix*vec4(position,1.)'),
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float uNear, uTick, uDay; float h(vec2 p){ vec3 t=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); t+=dot(t,t.yzx+33.33); return fract((t.x+t.y)*t.z); }
    void main(){ vec3 c=texture2D(tDiffuse,u).rgb, a=c; vec2 q=(u-.5)*vec2(1.08,.96); a*=1.-mix(.62,.3,uDay)*dot(q,q)*1.25; float l=dot(a,vec3(.23,.69,.08)); a*=mix(vec3(.965,.995,1.045),vec3(1.012,1.,.985),smoothstep(.04,.5,l));
      a+=(h(gl_FragCoord.xy+uTick*vec2(37.,17.))+h(gl_FragCoord.xy*1.31+uTick*vec2(11.,53.))-1.)*(.005+.015*sqrt(max(l,0.))*(1.-l*.6)); gl_FragColor=vec4(mix(c,a,uNear),1.); }` };
