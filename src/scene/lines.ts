// A thin line going up from every key, there for as long as it is asked for, for the notes to come down along: with it the music can be read without looking at the keys.
// Flat and equally thin from bottom to top, near or far. Those of the black keys are fainter, so the groups of two and three can be told up there as well.
import * as THREE from 'three';
/** How thick a line is on the screen, and how much of what is behind it a line covers: white, black and C. */
const THICK = 1.1, STRONG = [0.26, 0.07, 0.6], STEPS = 16;
export class Lines {
  readonly mesh: THREE.Mesh; private at: THREE.InstancedBufferAttribute; private u = { uGain: { value: 0 }, uHalf: { value: 1 }, uView: { value: new THREE.Vector2(1, 1) } };
  constructor(readonly n: number, kind: (i: number) => 0 | 1 | 2, wide: number, top: number) {
    const g = new THREE.InstancedBufferGeometry(), pos: number[] = [], ix: number[] = []; for (let k = 0; k <= STEPS; k++) pos.push(-1, k / STEPS, 0, 1, k / STEPS, 0); for (let k = 0; k < STEPS; k++) { const a = k * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.instanceCount = n; this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', this.at); g.setAttribute('aStrong', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => STRONG[kind(i)]), 1));
    // Drawn a pixel wider on both sides, where it thins out smoothly.
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec4 aAt; attribute float aStrong; varying float vS; varying float vH; varying float vStrong; uniform vec2 uView; uniform float uHalf;
        void main(){ mat4 m=projectionMatrix*viewMatrix; vH=mix(aAt.w,${top.toFixed(2)},position.y); vec4 p=m*vec4(aAt.x,aAt.y+vH,aAt.z,1.), up=m*vec4(0.,1.,0.,0.); vec2 d=normalize((up.xy*p.w-p.xy*up.w)*uView+vec2(0.,1e-6));
          vStrong=aStrong*mix(.4,1.,smoothstep(.012,.026,${wide.toFixed(4)}*projectionMatrix[1][1]*.5/max(p.w,1e-3))); /* from far off, where they crowd, they stand back */ vS=position.x*(uHalf+1.); p.xy+=vec2(d.y,-d.x)*vS*2./uView*p.w; gl_Position=p; }`,
      fragmentShader: `varying float vS; varying float vH; varying float vStrong; uniform float uGain; uniform float uHalf;
        void main(){ gl_FragColor=vec4(vec3(.8,.78,.74),vStrong*clamp(uHalf+.5-abs(vS),0.,1.)*(1.-smoothstep(${(top * 0.55).toFixed(2)},${(top * 0.98).toFixed(2)},vH))*uGain); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; const v = new THREE.Vector4(); this.mesh.onBeforeRender = r => { r.getCurrentViewport(v); this.u.uView.value.set(v.z, v.w); this.u.uHalf.value = THICK * r.getPixelRatio() / 2; };
  }
  /** Where key i's line stands, and how far above that it begins, to make way for a hand. */
  put(i: number, x: number, y: number, z: number, from: number) { this.at.setXYZW(i, x, y, z, from); }
  show(gain: number) { this.mesh.visible = gain > 0.004; this.u.uGain.value = gain; this.at.needsUpdate = true; }
}
