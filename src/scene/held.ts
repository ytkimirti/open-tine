// The keys you hold down yourself, on a MIDI piano or with the mouse. They glow green, and the glow shows through the hands and the pianist, so you can see what you play without looking at your own keyboard.
// It takes two steps: right after the piano, and before anyone's hands, each key marks where it can be seen, under its own number. When all else is drawn, that place is painted over.
import * as THREE from 'three';
/** None of the five colours of the score, and far from skin. */
const GREEN = new THREE.Color('#3dff6e');
type Lamp = { mark: THREE.Mesh; paint: THREE.Mesh; level: number };
export class Held {
  readonly group = new THREE.Group(); /** Whether a key is marked. */ on = false; private lamps = new Map<number, Lamp>(); private day = { value: 0 };
  constructor(private caps: THREE.Mesh[]) { const l = this.lamp(0); l.mark.visible = l.paint.visible = false; /* so that the paint is mixed before the first note */ }
  private lamp(i: number): Lamp {
    const cap = this.caps[i], g = cap.geometry, stencil = { stencilWrite: true, stencilRef: i + 1, depthWrite: false } as const; if (!g.boundingBox) g.computeBoundingBox(); const { min, max } = g.boundingBox!;
    const mark = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...stencil, colorWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
    const paint = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...stencil, transparent: true, depthTest: false, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.ZeroStencilOp, // painted once, however many sides lie behind each other
      uniforms: { uLevel: { value: 0 }, uDay: this.day, uHue: { value: GREEN }, uBox: { value: new THREE.Vector4(min.x, max.x, max.z, max.x - min.x) } },
      vertexShader: 'varying vec3 vP; varying vec3 vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vP; varying vec3 vN; uniform float uLevel, uDay; uniform vec3 uHue; uniform vec4 uBox;
        void main(){ float in_=min(min(vP.x-uBox.x,uBox.y-vP.x),uBox.z-vP.z)/uBox.w, soft=max(.02,fwidth(in_)), rim=1.-smoothstep(.1-soft,.1+soft,in_), up=clamp(normalize(vN).y,0.,1.);
          gl_FragColor=vec4(uHue*(.26+.18*up+rim*.9)*mix(1.,.85,uDay),uLevel*mix(.82,.97,rim)); }` }));
    mark.renderOrder = 1; paint.renderOrder = 11; for (const m of [mark, paint]) { m.matrixAutoUpdate = false; m.frustumCulled = false; this.group.add(m); }
    const l = { mark, paint, level: 0 }; this.lamps.set(i, l); return l;
  }
  /** `gain` takes them away while the piano is apart. The keys have to be where they are going to be drawn. Returns whether anything changed. */
  update(dt: number, held: ArrayLike<number>, gain: number, day: number) {
    this.day.value = day; let moving = false; this.on = false; for (let i = 0; i < this.caps.length; i++) if (held[i] && !this.lamps.has(i)) this.lamp(i);
    for (const [i, l] of this.lamps) {
      const goal = held[i] ? 1 : 0, was = l.level; l.level = goal ? 1 : Math.max(0, was - dt / 0.12); if (l.level !== was) moving = true; const on = l.level * gain; l.mark.visible = l.paint.visible = on > 0.004; if (!l.paint.visible) continue; this.on = true;
      const c = this.caps[i]; c.updateWorldMatrix(true, false); for (const m of [l.mark, l.paint]) { m.matrix.copy(c.matrixWorld); m.matrixWorldNeedsUpdate = true; } (l.paint.material as THREE.ShaderMaterial).uniforms.uLevel.value = on;
    }
    return moving;
  }
}
