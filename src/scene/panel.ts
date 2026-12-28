// What the board behind the keys shows: the keys, the hands on them and the man they belong to. They are drawn once more, as seen from behind that board, and only the part of the picture the board fills.
import * as THREE from 'three';
/** Whatever is on this layer is seen in the board. */
export const PANEL = 4;
const BLANK = new THREE.DataTexture(new Uint8Array(4), 1, 1); BLANK.needsUpdate = true;
/** What the lacquer has to know to look its reflection up. `uPanelOf` is how strong the picture is, 0 without one, and how many of its points go on a unit of the board. */
export const panel = () => ({ uPanel: { value: BLANK as THREE.Texture }, uPanelAt: { value: new THREE.Matrix4() }, uPanelOf: { value: new THREE.Vector2() }, uPanelN: { value: new THREE.Vector4(0, 0, 1, 0) } });
/** The board: a point in its middle, which way it faces, and from there to its edge, across and up. */
export type Board = { at: THREE.Vector3; n: THREE.Vector3; x: THREE.Vector3; y: THREE.Vector3 };
const SIZES = [[1280, 512], [768, 320], [448, 192]] as const;
export class Panel {
  private maps: (THREE.WebGLRenderTarget | null)[] = [null, null, null]; private eye = new THREE.PerspectiveCamera(); private size = 0; private crop = new THREE.Matrix4(); private v = new THREE.Vector4(); private back = new THREE.Color(); private plane = new THREE.Plane(); private e = new THREE.Vector3(); private ahead = new THREE.Vector3(); private box = new THREE.Vector4();
  constructor(private b: Board, private u: ReturnType<typeof panel>) { this.eye.layers.set(PANEL); u.uPanelN.value.set(b.n.x, b.n.y, b.n.z, b.n.dot(b.at)); }
  /** Where the board is in the picture, -1 to 1 each way, or false if it is not. */
  private frame(c: THREE.PerspectiveCamera) {
    const { b, v, box } = this; box.set(1, 1, -1, -1); const flat = v; let near = false; for (const i of [-1, 1]) for (const j of [-1, 1]) { flat.set(b.at.x + b.x.x * i + b.y.x * j, b.at.y + b.x.y * i + b.y.y * j, b.at.z + b.x.z * i + b.y.z * j, 1).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix); if (flat.w < 0.05) { near = true; continue; } box.set(Math.min(box.x, flat.x / flat.w), Math.min(box.y, flat.y / flat.w), Math.max(box.z, flat.x / flat.w), Math.max(box.w, flat.y / flat.w)); }
    /* a corner behind the camera has no place in the picture */ if (near) box.set(-1.1, -1.1, 1.1, 1.1); const m = 0.03; box.set(Math.max(-1.1, box.x - m), Math.max(-1.1, box.y - m), Math.min(1.1, box.z + m), Math.min(1.1, box.w + m)); return box.z > -1 && box.x < 1 && box.w > -1 && box.y < 1 && box.z - box.x > 0.01 && box.w - box.y > 0.01;
  }
  /** `tall` is how many points high the whole picture is. */
  draw(r: THREE.WebGLRenderer, scene: THREE.Scene, c: THREE.PerspectiveCamera, tall: number, on: number) {
    const { u, b: { n, at }, eye, e, ahead, plane } = this; u.uPanelOf.value.x = 0; if (on <= 0) return false; c.updateMatrixWorld(); e.setFromMatrixPosition(c.matrixWorld); const far = plane.setFromNormalAndCoplanarPoint(n, at).distanceToPoint(e); if (far < 0.02 || !this.frame(c)) return false;
    const { box } = this, high = (box.w - box.y) / 2 * tall; if (high < 24) return false; const want = high * 0.8; if (want > SIZES[this.size][1] * 1.1 && this.size) this.size--; else if (this.size < 2 && want < SIZES[this.size + 1][1] * 0.9) this.size++; const [w, h] = SIZES[this.size], map = this.maps[this.size] ??= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); map.texture.name = 'panel mirror';
    ahead.set(0, 0, -1).transformDirection(c.matrixWorld).reflect(n); eye.up.set(0, 1, 0).transformDirection(c.matrixWorld).reflect(n); eye.position.copy(e).addScaledVector(n, -2 * far); eye.lookAt(ahead.add(eye.position)); eye.near = c.near; eye.far = c.far; eye.updateMatrixWorld(); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    // A mirror turns left into right, which `lookAt` cannot: the picture is turned back when it is looked up. What stands behind the board is cut off by the near plane.
    const P = eye.projectionMatrix.copy(c.projectionMatrix), m = P.elements, clip = this.v; plane.applyMatrix4(eye.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const qx = (Math.sign(clip.x) + m[8]) / m[0], qy = (Math.sign(clip.y) + m[9]) / m[5], qw = (1 + m[10]) / m[14]; clip.multiplyScalar(2 / (clip.x * qx + clip.y * qy - clip.z + clip.w * qw)); m[2] = clip.x; m[6] = clip.y; m[10] = clip.z + 1; m[14] = clip.w;
    const x0 = -box.z, x1 = -box.x, sx = 2 / (x1 - x0), sy = 2 / (box.w - box.y); P.premultiply(this.crop.set(sx, 0, 0, -(x0 + x1) / (x1 - x0), 0, sy, 0, -(box.y + box.w) / (box.w - box.y), 0, 0, 1, 0, 0, 0, 0, 1)); eye.projectionMatrixInverse.copy(P).invert(); u.uPanelAt.value.multiplyMatrices(P, eye.matrixWorldInverse);
    const back = scene.background, was = r.getRenderTarget(), need = r.shadowMap.needsUpdate, alpha = r.getClearAlpha(); r.getClearColor(this.back); u.uPanel.value = BLANK; scene.background = null; r.shadowMap.needsUpdate = false; r.setClearColor(0, 0); r.setRenderTarget(map); r.clear(); r.render(scene, eye);
    r.setRenderTarget(was); r.setClearColor(this.back, alpha); scene.background = back; r.shadowMap.needsUpdate = need; u.uPanel.value = map.texture; u.uPanelOf.value.set(on, h * c.projectionMatrix.elements[5] * sy / 2); return true;
  }
}
/** `panel_` looks up what a point of the board mirrors: `R` is where its light comes from, `far` how far away that is, and `blur` how much the surface smears it. Alpha is how much of it there is. */
export const LOOK_UP = `uniform sampler2D uPanel; uniform mat4 uPanelAt; uniform vec2 uPanelOf; uniform vec4 uPanelN;
  vec4 panel_(vec3 P, vec3 R, float far, float blur, float still){ vec3 V=normalize(P-cameraPosition), even=reflect(V,uPanelN.xyz); /* where it is not quite flat it mirrors a little beside */ vec4 g=uPanelAt*vec4(P+(R-even)*far*still,1.); if(g.w<=0.) return vec4(0.); vec2 at=g.xy/g.w*.5+.5; vec2 e=min(at,1.-at); float in_=smoothstep(0.,.012,min(e.x,e.y)); if(in_<=0.) return vec4(0.);
    float eye=distance(P,cameraPosition), px=uPanelOf.y/(eye+far)*blur*far; vec4 c=textureLod(uPanel,at,max(0.,log2(max(px,1e-3)))); return vec4(c.rgb,min(1.,c.a))*in_; }`;
