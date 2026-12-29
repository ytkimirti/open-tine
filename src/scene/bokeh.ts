// Lights that can be seen themselves: candles, bulbs, the lamps over the bar. A blur made out of a finished picture turns a small bright thing into mush, so each of them is drawn as what a lens would make of it:
// a clear oval disc as large as it is far from the focus, cut off towards the corners, a glow in the smoky air around it, and for the strongest a streak across the picture.
import * as THREE from 'three';
/** A light you can see. `s`: how large it is. `kind`: 0 steady, 1 a candle. `flare`: how much of a streak it draws across the lens. */
export type Spark = { p: [number, number, number]; c: [number, number, number]; s: number; kind?: number; flare?: number; halo?: number };
/** `u`: what the lens knows (lens.ts). Places are in the room, sizes in its units. */
export class Bokeh {
  readonly mesh: THREE.Mesh; private room = new THREE.InstancedBufferGeometry(); private lamp: THREE.InstancedBufferAttribute; private tint: THREE.InstancedBufferAttribute; readonly own = { uHere: { value: 0 }, uHouse: { value: 1 }, uBlink: { value: 0 } };
  constructor(sparks: Spark[], at: THREE.Object3D, u: Record<string, THREE.IUniform>) {
    const g = this.room, all: { s: Spark; kind: 0 | 1 | 2 }[] = [{ s: { p: [0, 0, 0], c: [0, 0, 0], s: 95, halo: 2.6, flare: 1 }, kind: 0 }, { s: { p: [0, 0, 0], c: [0, 0, 0], s: 95, halo: 2.6, flare: 1 }, kind: 1 }, { s: { p: [0, 0, 0], c: [0, 0, 0], s: 95, halo: 2.6, flare: 1 }, kind: 2 }]; // the lamp itself comes first
    for (const s of sparks) { all.push({ s, kind: 0 }); if (s.halo) all.push({ s, kind: 1 }); if (s.flare) all.push({ s, kind: 2 }); }
    const n = all.length, p = new Float32Array(n * 3), c = new Float32Array(n * 3), o = new Float32Array(n * 4), v = new THREE.Vector3(), k = at.scale.x; at.updateMatrixWorld(true); all.forEach(({ s, kind }, i) => { v.set(...s.p).applyMatrix4(at.matrixWorld).toArray(p, i * 3); c.set(s.c, i * 3); o.set([s.s * k, kind, kind === 1 ? s.halo! : kind === 2 ? s.flare! : s.kind ?? 0, i < 3 ? -1 : (i * 0.618) % 1], i * 4); });
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', this.lamp = new THREE.InstancedBufferAttribute(p, 3)); g.setAttribute('tint', this.tint = new THREE.InstancedBufferAttribute(c, 3)); g.setAttribute('own', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: Object.assign(this.own, u), transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation,
      vertexShader: `attribute vec3 at, tint; attribute vec4 own; uniform sampler2D tMask; uniform vec2 uPx, uProj; uniform float uOpen, uFocus, uTime, uHere, uHouse, uUnit, uPart; varying vec2 vQ, vOff; varying vec3 vC; varying float vZ, vR, vKind;
        void main(){ vec4 v=viewMatrix*vec4(at,1.); vZ=-v.z; vKind=own.y; vQ=position.xy; vec2 mid=v.xy*uProj/max(vZ,1e-3); vOff=mid; float seen=1., tall=.5/uPx.y, near=smoothstep(260.,700.,vZ/uUnit);
          float coc=min(tall*.17,uOpen*1.55*abs(1.-uFocus/max(vZ,1e-3))), size=own.x*uProj.y/max(vZ,1e-3)*tall, r=sqrt(coc*coc+size*size)+.6, all=uHere*(own.w<0.?1.:uHouse)*near; vec2 half_=vec2(r); float light=1.;
          if(own.z==1.&&own.y<.5) all*=1.+.16*sin(uTime*11.+own.w*60.)*sin(uTime*7.3+own.w*31.)+.07*sin(uTime*23.+own.w*90.);
          if(vKind<.5){ light=clamp(size*size/(r*r)*1.35,.0,1.)+.012; half_=vec2(r*.88,r*1.12); }
          else { /* how much of the light itself can be seen */ seen=0.; for(int i=0;i<9;i++){ vec2 p=mid*.5+.5+(vec2(float(i%3),float(i/3))-1.)*max(coc,size)*.7*uPx; seen+=step(vZ-uUnit*270.,texture2D(tMask,p).z)*step(abs(p.x-.5),.5)*step(abs(p.y-.5),.5*uPart); } seen/=9.;
            if(vKind<1.5){ float R=own.z*330.*uUnit*uProj.y/max(vZ,1e-3)*tall+r; half_=vec2(R); light=.03*min(1.,own.z)*(.35+.65*seen); } else { half_=vec2(tall*mix(.5,1.5,own.z),max(1.6,tall*.0045)+coc*.08); light=.1*own.z*seen; } }
          vR=r; vC=tint*all*light; if(vKind<.5) vC*=min(1.,1.5/max(max(vC.r,max(vC.g,vC.b)),1e-3)); /* or a near one would lose its colour */ if(vZ<uUnit*120.||dot(vC,vec3(1.))<2e-3){ gl_Position=vec4(2.,2.,2.,1.); return; } gl_Position=vec4(mid+position.xy*half_*uPx*2.,0.,1.); }`,
      fragmentShader: `uniform sampler2D tMask; uniform vec2 uPx; uniform float uUnit, uOpen, uFocus; varying vec2 vQ, vOff; varying vec3 vC; varying float vZ, vR, vKind;
        /* what stands before it is out of focus itself, and hides it with an edge as soft as its own */ float seen(){ vec2 p=gl_FragCoord.xy*uPx; float far=vZ-uUnit*270., z=1e9, wide=min(15.,uOpen*.5); for(int i=0;i<9;i++){ float a=float(i)*2.4; z=min(z,texture2D(tMask,p+vec2(cos(a),sin(a))*sqrt(float(i)/8.)*wide*uPx).z); } if(z>=far) return 1.; float r=min(wide,uOpen*.5*abs(1.-uFocus/max(z,1e-3)))+.8, s=0.; for(int i=0;i<24;i++){ float a=float(i)*2.4; s+=step(far,texture2D(tMask,p+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/24.)*r*uPx).z); } return smoothstep(0.,1.,s/24.); }
        void main(){ float k, open=vKind<1.5?seen():1.; if(open<=0.) discard; float l=length(vQ);
          if(vKind<.5){ k=smoothstep(1.,1.-1.8/(vR+1.),l); /* the barrel of the lens cuts discs off away from the middle */ k*=smoothstep(1.,1.-2.4/(vR+1.),length(vQ+vOff*.24)*.97); k*=mix(1.,.72+.42*l*l*l,smoothstep(4.,10.,vR)); gl_FragColor=vec4(vC*k,min(1.,k*2.)); }
          else if(vKind<1.5){ k=max(0.,1.-l); k=k*k*(.35+k*k*1.6); gl_FragColor=vec4(vC*k,min(1.,dot(vC,vec3(1.))*k*8.)); }
          else { float x=abs(vQ.x); k=exp(-vQ.y*vQ.y*5.)*(pow(max(0.,1.-x),3.)+.6*exp(-x*18.)); gl_FragColor=vec4(vC*mix(vec3(1.),vec3(.55,.8,1.5),.75)*k,min(1.,k*.8)); } if(k<=0.) discard; gl_FragColor*=open; }` })); this.mesh.frustumCulled = false; this.mesh.userData.loose = true;
  }
  /** Where the big lamp hangs, in the room, and its light: it is drawn like the others when the camera looks into it. */
  hang(p: THREE.Vector3, c: THREE.Color, k: number) { for (let i = 0; i < 3; i++) { p.toArray(this.lamp.array, i * 3); this.tint.setXYZ(i, c.r * k, c.g * k, c.b * k); } this.lamp.needsUpdate = this.tint.needsUpdate = true; }
}
