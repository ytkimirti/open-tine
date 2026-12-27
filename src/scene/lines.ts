// A line going up from every key, always there, for the notes to come down along: with it the music can be read without looking at the keys.
// A white key has a light line and a black key a dark one with light edges, so the groups of two and three can be told up there as well. Every C is brighter.
import * as THREE from 'three';
/** Half the width of each kind of line, white, black and C: as a share of a white key, and in pixels, below which it does not go. */
const HALF = [0.045, 0.13, 0.06], LEAST = [1.1, 2.2, 1.4], STEPS = 16;
export class Lines {
  readonly mesh: THREE.Mesh; private at: THREE.InstancedBufferAttribute; private u = { uGain: { value: 0 }, uView: { value: new THREE.Vector2(1, 1) } };
  constructor(readonly n: number, kind: (i: number) => 0 | 1 | 2, wide: number, top: number) {
    const g = new THREE.InstancedBufferGeometry(), pos: number[] = [], ix: number[] = []; for (let k = 0; k <= STEPS; k++) pos.push(-1, k / STEPS, 0, 1, k / STEPS, 0); for (let k = 0; k < STEPS; k++) { const a = k * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.instanceCount = n; this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', this.at);
    g.setAttribute('aLine', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 3 }, (_, k) => { const q = kind(Math.floor(k / 3)); return [q, HALF[q] * wide, LEAST[q]][k % 3]; }), 3));
    // Always turned to the eye, and never thinner than can be seen.
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec4 aAt; attribute vec3 aLine; varying float vS; varying float vH; varying float vKind; varying float vNear; uniform vec2 uView;
        void main(){ mat4 m=projectionMatrix*viewMatrix; vH=mix(aAt.w,${top.toFixed(2)},position.y); vec4 p=m*vec4(aAt.x,aAt.y+vH,aAt.z,1.), up=m*vec4(0.,1.,0.,0.); vec2 d=(up.xy*p.w-p.xy*up.w)*uView; d=normalize(d+vec2(0.,1e-6)); float half_=max(aLine.y*projectionMatrix[1][1]*uView.y*.5/max(p.w,1e-3),aLine.z);
          vNear=mix(.35,1.,smoothstep(.012,.026,${wide.toFixed(4)}*projectionMatrix[1][1]*.5/max(p.w,1e-3))); /* from far off, where they crowd, they stand back */ vS=position.x; vKind=aLine.x; p.xy+=vec2(d.y,-d.x)*position.x*half_*2./uView*p.w; gl_Position=p; }`,
      fragmentShader: `varying float vS; varying float vH; varying float vKind; varying float vNear; uniform float uGain;
        void main(){ float t=abs(vS), px=fwidth(vS), far=1.-smoothstep(${(top * 0.55).toFixed(2)},${(top * 0.98).toFixed(2)},vH), black=step(.5,vKind)*step(vKind,1.5), c=step(1.5,vKind), in_=1.-smoothstep(1.-px,1.,t);
          float core=1.-smoothstep(.62-px*.5,.62+px*.5,t); vec3 light=vec3(.62,.58,.52)*mix(1.,1.5,c), dark=vec3(.012,.01,.012);
          vec3 hue=mix(mix(dark,light,core),mix(light*.55,dark,core),black); float body=mix(mix(.22,.46,core),mix(.42,.75,core),black)+.2*c; gl_FragColor=vec4(hue,min(1.,body)*in_*far*vNear*uGain); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; const v = new THREE.Vector4(); this.mesh.onBeforeRender = r => { r.getCurrentViewport(v); this.u.uView.value.set(v.z, v.w); };
  }
  /** Where key i's line stands, and how far above that it begins, to make way for a hand. */
  put(i: number, x: number, y: number, z: number, from: number) { this.at.setXYZW(i, x, y, z, from); }
  show(gain: number) { this.u.uGain.value = gain; this.at.needsUpdate = true; }
}
