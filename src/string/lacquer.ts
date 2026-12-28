// What a piano case is finished in: black or coloured lacquer, polished or rubbed to satin, or walnut veneer under a clear coat. A dark
// polished thing looks like what stands round it, so besides the room it mirrors the keys, the plate with its strings, and the floor.
import * as THREE from 'three'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'; import { KEYS } from './engine.ts';
import { EDGE, FALL, FLOOR, FRONT, K, NOSE, RIM, TOP, WHITE, X, Y, Z, isBlack, keyX } from './parts.ts'; import { GROUND } from '../scene/floor.ts'; import { BOARD } from './case.ts'; import { LOOK_UP, panel } from '../scene/panel.ts'; import { LATTICE, VALUE } from '../scene/noise.ts'; import { ZONES } from '../palette.ts';

const f = (v: number) => v < 0 ? `(${v.toFixed(5)})` : v.toFixed(5), STRIP = 1024, HALF = 26 * WHITE, SHARP = 10.5, INSIDE = { x0: X(EDGE[0]), x1: X(EDGE[1]), z0: Z(-2136), z1: Z(306), y: Y(206) };
/** Everything the lacquer knows about its surroundings. One set for all the parts of a piano. */
export function around() {
  const strip = () => { const t = new THREE.DataTexture(new Uint8Array(STRIP * 4).fill(255), STRIP, 1); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const back = strip(), front = strip(), inside = new THREE.WebGLRenderTarget(1024, 1536, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }), grain = new THREE.WebGLRenderTarget(2048, 1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, anisotropy: 8 });
  const u = { uBack: { value: back }, uFront: { value: front }, uInside: { value: inside.texture }, uGrain: { value: grain.texture }, uWhole: { value: 1 }, uDay: { value: 0 }, uRoom: { value: new THREE.Color(1, 1, 1) }, uBand: { value: 0 }, uKeyLit: { value: 0.5 }, uScreen: { value: 1.2 }, /** How much the years on the road show, 0 to 1. */ uWorn: { value: 0.4 }, uE: { value: new Float32Array(5) }, uZone: { value: ZONES.map(c => new THREE.Color(c)) }, uFoot: { value: new THREE.Vector2(4.4, 7.8) }, ...panel(), /** How strongly the board behind the keys mirrors them. */ uPanelLit: { value: 1.3 }, /** The window its round edges mirror. */ uWindow: { value: 80 } };
  // Which key a place on the strip belongs to, along the front edge and further in between the black ones.
  const over = Array.from({ length: STRIP }, (_, n) => { const x = (n + 0.5) / STRIP * 2 * HALF - HALF; let w = -1, b = -1, seam = 1; for (let i = 0; i < KEYS; i++) { const d = Math.abs(x - keyX(i)); if (isBlack(i)) { if (d < SHARP / 2 + 0.7) b = i; } else if (d <= WHITE / 2) { w = i; seam = Math.min(1, (WHITE / 2 - d) / 0.9); } } return [w, b, seam] as const; }), was = new Float32Array(KEYS).fill(-1), c = new THREE.Color();
  return { u, inside, /** Colours of the keys, as the player sees them. */
    keys(color: (i: number) => THREE.Color, press: (i: number) => number) {
      let same = true; for (let i = 0; i < KEYS; i++) if (Math.abs(was[i] - press(i)) > 0.01) { was[i] = press(i); same = false; } if (same) return;
      over.forEach(([w, b, seam], n) => { const put = (t: THREE.DataTexture, i: number, k: number) => { c.copy(color(i)).multiplyScalar(k).convertLinearToSRGB(); (t.image.data as Uint8Array).set([c.r * 255, c.g * 255, c.b * 255, 255], n * 4); }; if (w >= 0) put(front, w, 0.25 + 0.75 * seam); if (b >= 0) put(back, b, 0.5); else if (w >= 0) put(back, w, 0.25 + 0.75 * seam); }); back.needsUpdate = front.needsUpdate = true;
    },
    /** Takes the picture of the plate and strings from above that the lid mirrors. `show` hides the rest of the piano while it is taken. */
    look(r: THREE.WebGLRenderer, scene: THREE.Scene, show: (on: boolean) => void) {
      const cam = new THREE.OrthographicCamera(INSIDE.x0, INSIDE.x1, -INSIDE.z0, -INSIDE.z1, 0.1, 30), was = r.getRenderTarget(), bg = scene.background, a = r.getClearAlpha(), k = r.getClearColor(new THREE.Color()), auto = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate; cam.position.set(0, 12, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      show(true); scene.background = null; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setClearColor(0, 0); r.setRenderTarget(inside); r.clear(); r.render(scene, cam); r.setRenderTarget(was); r.setClearColor(k, a); scene.background = bg; r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = need; show(false);
    },
    /** Draws the veneer, once. */
    veneer(r: THREE.WebGLRenderer) { const q = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: VENEER })), was = r.getRenderTarget(); r.setRenderTarget(grain); q.render(r); r.setRenderTarget(was); (q.material as THREE.Material).dispose(); q.dispose(); } };
}
export type Around = ReturnType<typeof around>;

/** A sheet of walnut, 2.4 m along the grain and 0.6 across. Red: how dark the figure is. Blue: how the fibres lean, which makes the light move. */
const VENEER = `varying vec2 u; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ return n(p)*.5+n(p*2.03+7.)*.25+n(p*4.1+3.)*.125+n(p*8.3+11.)*.0625; }
  void main(){ vec2 p=u*vec2(2.4,.6);
    // A flat slice through a tree that is not quite straight: rings run along it, and close into long tongues where the slice leaves one.
    float v=p.y+(fbm(vec2(p.x*.9,p.y*1.2))-.47)*.07+(fbm(vec2(p.x*3.,p.y*9.)+20.)-.47)*.012, heart=.30+(n(vec2(p.x*.8,4.))-.5)*.14, deep=.03+.17*pow(n(vec2(p.x*1.1+3.,9.)),1.3), r=sqrt((v-heart)*(v-heart)+deep*deep);
    float k=r*52.+fbm(vec2(r*26.,2.))*5., f=fract(k), i=floor(k), dark=h(vec2(i,5.)); 
    float ring=smoothstep(.1,.93,f)*(1.-smoothstep(.94,1.,f)), line=smoothstep(.72,.93,f)*(1.-smoothstep(.95,1.,f));
    float cloud=fbm(vec2(p.x*2.2,p.y*16.)+40.)-.47, fibre=n(vec2(p.x*22.,p.y*900.))-.5, fine=n(vec2(p.x*60.,p.y*1700.)+9.)-.5, streak=n(vec2(p.x*2.6,p.y*130.)+60.);
    float tone=.37+ring*(.04+.09*dark)+line*(.03+.10*dark*dark)+cloud*.62+fibre*.12+fine*.07+smoothstep(.62,.95,streak)*.14;
    gl_FragColor=vec4(clamp(tone,0.,1.),0.,.5+.5*clamp((fbm(vec2(p.x*7.,p.y*5.)+80.)-.47)*2.6,-1.,1.),1.); }`;

/** Adds the surroundings to what the material mirrors. `satin` smears a mirror image across the rubbing marks. */
/** The big window high up in front, as the round edges behind the keys and the plates of the lock mirror it: its left pane is the brighter one, a bar runs across it, and it goes soft at the ends. */
export const WINDOW = `float pane(float v, float a, float b, float s){ return smoothstep(a-s,a+s,v)*(1.-smoothstep(b-s,b+s,v)); }
  vec2 window(vec3 at, vec3 R){ if(R.y<.05) return vec2(0.); vec3 H=at+R*(17.-at.y)/R.y; float ends=smoothstep(-1.4,.7,H.x)*(1.-smoothstep(12.7,13.3,H.x)), s=.45, up=pane(H.z,1.6,11.,s), low=pane(H.z,13.6,20.,s*1.6); return vec2(ends*(up+low*mix(.09,1.,step(${Z(375).toFixed(4)},at.z)))*mix(1.,.2,smoothstep(6.5,7.,H.x))*(1.-.4*pane(H.x,6.7,7.6,.15)),ends*max(up,low)); }`;
/** Lets a plain metal mirror it too. */
export function windowed<T extends THREE.MeshStandardMaterial>(m: T, u: { uWindow: { value: number } }): T { m.customProgramCacheKey = () => 'windowed'; m.onBeforeCompile = s => { s.uniforms.uWindow = u.uWindow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform float uWindow; ${WINDOW}`).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ vec3 R=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix); reflectedLight.indirectSpecular+=mix(material.specularColor,vec3(1.),.2)*uWindow*.05*window(vAt,R).x; }'); }; return m; }
const MIRROR = `${WINDOW} ${GROUND} ${LOOK_UP} uniform float uPanelLit, uWindow;
  uniform sampler2D uBack, uFront, uInside; uniform float uWhole, uKeyLit, uSatin, uScreen; uniform vec3 uRoom; varying vec3 vAt;
  float within(float v, float a, float b, float s){ return smoothstep(a-s,a+s,v)*(1.-smoothstep(b-s,b+s,v)); }
  vec4 nearby(vec3 R, float rough){ vec4 o=vec4(0.); /* three.js never lets a coat be smoother than this, and polish is */ rough=mix(max(.004,rough-.05),rough,uSatin); float fine=mix(rough,rough*.2,uSatin), wide=mix(rough,min(.6,rough*.9),uSatin), flat_=uPanelOf.x*step(abs(dot(vAt,uPanelN.xyz)-uPanelN.w),.012)*step(${f(X(BOARD.x0 - 8))},vAt.x)*step(vAt.x,${f(X(BOARD.x1 + 8))})*step(${f(Y(BOARD.low - 1))},vAt.y)*(1.-smoothstep(${f(Y(BOARD.high - 12))},${f(Y(BOARD.high))},vAt.y))*uWhole;
    /* the board behind the keys has a picture of its own of what stands before it */ if(flat_>0.){ float far=R.y<-.002?min((${f(Y(52))}-vAt.y)/R.y,2.6):2.6; o=panel_(vAt,R,far,fine*1.4+.0015,1.-uSatin)*flat_; /* it keeps the light off the keys at its foot */ o.rgb*=mix(vec3(.93,.98,1.07),vec3(1.),uSatin)*uPanelLit*mix(.12,1.,smoothstep(0.,${f(95 * K)},vAt.z+R.z*far-${f(Z(FALL))})); }
    /* the two round edges behind the keys catch a big window, high up in front */ if(uSatin<.5&&R.y>.05&&(vAt.z>${f(Z(330))}&&vAt.y>${f(Y(217))}&&vAt.y<${f(Y(270))}||vAt.z>${f(Z(554))}&&vAt.y>${f(Y(29.6))}&&vAt.y<${f(Y(34))}&&R.z>.12)){ vec2 w=window(vAt,R); return max(o,vec4(uRoom*uWindow*vec3(.965,.985,1.03)*w.x,w.y)); }
    if(R.y>-.002) return o+(1.-o.a)*vec4(0.,0.,0.,.88*flat_*(1.-uSatin)); // beyond him the room is dark
    float t=(${f(Y(52))}-vAt.y)/R.y; if(t>0.&&uWhole>.01){ vec3 H=vAt+R*t; float sx=fine*t+.002, sz=wide*t/max(.25,-R.y)+.004, on=within(H.x,${f(X(-HALF))},${f(X(HALF))},sx)*within(H.z,${f(Z(FALL - 8))},${f(Z(FRONT))},sz); float lod=max(0.,log2(sx*2.*${f(STRIP / (2 * HALF * K))})), x=(H.x-${f(X(-HALF))})*${f(1 / (2 * HALF * K))};
      if(on>.001){ vec3 c=mix(textureLod(uFront,vec2(x,.5),lod).rgb,textureLod(uBack,vec2(x,.5),lod).rgb,1.-smoothstep(${f(Z(FRONT - 53))}-sz,${f(Z(FRONT - 53))}+sz,H.z)); float under=mix(.6,1.,smoothstep(${f(Z(FALL - 8))},${f(Z(FALL + 70))},H.z)); o+=vec4(c*uKeyLit*under,1.)*on*uWhole*(1.-flat_); } }
    t=(${f(INSIDE.y)}-vAt.y)/R.y; if(t>0.&&uWhole>.01){ vec3 H=vAt+R*t; vec2 q=vec2((H.x-${f(INSIDE.x0)})*${f(1 / (INSIDE.x1 - INSIDE.x0))},1.-(H.z-${f(INSIDE.z0)})*${f(1 / (INSIDE.z1 - INSIDE.z0))}); float s=(fine+wide)*.5*t+.004; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ vec4 c=textureLod(uInside,q,max(0.,log2(s*${f(1536 / (INSIDE.z1 - INSIDE.z0))}))); o+=(1.-o.a)*vec4(c.rgb,min(1.,c.a))*uWhole; } }
    // Soft white screens stand round it, out of the picture, as in a photographer's studio: one along each side and three in front, the middle one brightest. They are what draws a black piano: flat greys with a clean end to them.
    if(o.a<.999){ vec3 H; float on=0., k=0.; /* the flat board looks out into the dark */ float cheek=step(.6,abs(R.x))*step(${f(Z(404))},vAt.z)*step(${f(Y(52))},vAt.y)*max(step(${f(X(EDGE[1] - 68))},vAt.x)*step(vAt.x,${f(X(EDGE[1] - 60))}),step(vAt.x,${f(X(EDGE[0] + 68))})*step(${f(X(EDGE[0] + 60))},vAt.x)); /* and the cheeks beside the keys look at one another */ float out_=1.-max(max(.985*flat_,.72*cheek),.9*step(${f(Z(151))},vAt.z)*step(vAt.z,${f(Z(171))})*step(${f(Y(240))},vAt.y))*(1.-uSatin); if(abs(R.x)>.04){ float way=sign(R.x); t=(way*12.5-vAt.x)/R.x; H=vAt+R*t; on=within(H.z,-27.,9.,.05+fine*t*.8)*within(H.y,${f(Y(FLOOR) + 0.1)},10.5,.05+wide*t*.8); k=mix(.55,1.,step(0.,way))*(.45+.55*smoothstep(-26.,6.,H.z))*(.72+.28*smoothstep(-4.,8.,H.y)); }
      if(R.z>.04&&on<.999){ t=(25.-vAt.z)/R.z; H=vAt+R*t; float at=within(H.x,-34.,16.,.05+fine*t*.8)*within(H.y,${f(Y(FLOOR) + 0.1)},9.,.05+wide*t*.8)*(1.-on); k=(k*on+at*mix(mix(.5,.74,smoothstep(-16.-.05-fine*t*.8,-16.+.05+fine*t*.8,H.x)),.36,smoothstep(-3.-.05-fine*t*.8,-3.+.05+fine*t*.8,H.x)))/max(1e-4,on+at); on+=at; }
      o+=(1.-o.a)*on*vec4(mix(vec3(1.,.95,.91),vec3(1.,.93,.83),uDay)*mix(vec3(1.),uRoom,.6)*uScreen*LIT*mix(1.75,1.,uSatin)*k*out_,1.); }
    o.a+=(1.-o.a)*.97*flat_*(1.-uSatin); // between the screens the board finds the dark too, not the pale floor
    t=(${f(Y(FLOOR))}-vAt.y)/R.y; if(t>0.&&o.a<.999){ vec3 H=vAt+R*t; float near=1.-smoothstep(16.,46.,length(H.xz)); vec2 b=max(abs(H.xz)-uFoot,0.); float shade=min(smoothstep(0.,3.,length(b)),.35+.65*smoothstep(0.,3.,length(max(abs(H.xz-vec2(4.5,-4.5))-uFoot-1.,0.)))); near*=smoothstep(0.,.03+rough*1.1,-R.y); o+=(1.-o.a)*near*vec4(uRoom*(mix(1.,.8,uSatin)*ground(vec2(H.x,30.-H.z),H.xz,(fine+wide)*.5*t+.05,shade,0.,0.)+vec3(.28,.265,.25)*uScreen*(1.-.7*uDay)*smoothstep(1.,9.,length(b))),1.); }
    return o; }`;
/** What years of polishing, moving and coats brushing past leave on a black piano: here and there the polish has gone dull, in wisps the way a cloth went, and hair scratches lie in a few loose bundles with nothing between them. Nothing in it is evenly spread, or it would look like a pattern. None of it has a colour. It only throws light on, so it shows where a lamp shines on the lacquer and nowhere else. */
const WORN = `uniform float uWorn; float dull=0.; vec3 cutX=vec3(0.), cutY=vec3(0.); vec4 cuts=vec4(0.), ways=vec4(0.);
  vec2 spin(vec2 q, float a){ float c=cos(a), n=sin(a); return vec2(q.x*c+q.y*n,q.y*c-q.x*n); }
  float cloud(vec2 p){ return flatNoise(p)*.46+flatNoise(spin(p,1.1)*2.17+17.3)*.27+flatNoise(spin(p,2.3)*4.61+41.7)*.17+flatNoise(spin(p,.6)*9.83+5.9)*.10; }
  /* one hair in some of the squares of a net that lies askew: how many depends on the place, how long it is on luck, mostly short */
  float scratch(vec2 q, float size, float turn, float seed, float many, out float way){ q=spin(q,turn); vec2 i=floor(q/size), f=q/size-i-.5; float lot=hh(i+seed+13.), half_=.05+.38*lot*lot*lot; way=flatNoise(i*size/310.+seed)*5.+(hh(i+seed)-.5)*1.5; f-=(vec2(hh(i+seed+3.),hh(i+seed+7.))-.5)*2.*(.48-half_); vec2 p=spin(f,way); p.y+=(p.x*p.x-half_*half_*.4)*(hh(i+seed+5.)-.5)*1.2; way+=turn;
    float px=max(fwidth(q.x)+fwidth(q.y),.0001)*.7, w=.08+.26*pow(hh(i+seed+9.),6.); return step(1.-many,hh(i+seed+11.))*min(1.,w/px)*(1.-smoothstep(max(w,px)*.5,max(w,px)*1.1,abs(p.y)*size))*(1.-smoothstep(half_*.35,half_,abs(p.x)))*(.25+.75*hh(i+seed+15.)); }
  void wear(vec2 q){ vec2 far=vec2(flatNoise(q/390.+11.),flatNoise(spin(q,.9)/430.+57.))-.5, bent=q+far*190.+(vec2(flatNoise(q/93.+71.),flatNoise(spin(q,2.)/81.+33.))-.5)*34.;
    float where=smoothstep(.40,.78,flatNoise(spin(q,.7)/610.+23.)*.6+flatNoise(spin(bent,1.9)/270.+3.)*.4); dull=smoothstep(.35,.8,cloud(bent/560.+80.))*.14;
    if(where>0.){ float one=cloud(spin(bent,.35)/vec2(260.,140.)+9.), two=cloud(spin(bent,-.5)/vec2(190.,105.)+60.), fine=mix(cloud(spin(q,.45)/vec2(47.,13.)+30.),cloud(spin(q,-.8)/vec2(39.,15.)+90.),smoothstep(.3,.7,flatNoise(q/120.+200.)));
    dull+=where*smoothstep(.2,1.,mix(one,two,smoothstep(.35,.65,far.y+.5))+(fine-.5)*.5)*1.1; }
    float many=where*.55+pow(flatNoise(spin(q,1.3)/140.+140.),4.)*1.1; float w; cuts.x=scratch(q,163.,.41,1.,many*.55,w); ways.x=w; cuts.y=scratch(q,71.,1.27,20.,many*.6,w); ways.y=w; cuts.z=scratch(q,37.,2.33,40.,many*.6,w); ways.z=w; cuts.w=scratch(q,19.,.83,60.,many*.7,w); ways.w=w; cuts*=vec4(1.7,1.4,1.,.6); }`, SHOWN = `
      { vec3 L=directLight.direction, h=normalize(L+geometryViewDir); float nl=max(0.,dot(geometryNormal,L)), nh=max(0.,dot(geometryNormal,h)); vec4 along=vec4(dot(cutX*cos(ways.x)+cutY*sin(ways.x),h),dot(cutX*cos(ways.y)+cutY*sin(ways.y),h),dot(cutX*cos(ways.z)+cutY*sin(ways.z),h),dot(cutX*cos(ways.w)+cutY*sin(ways.w),h)); /* a scratch lights up when it runs across the way to the lamp */ float lines=dot(cuts,exp(-along*along*18.));
        reflectedLight.directSpecular+=directLight.color*nl*uWorn*(dull*(.003+.013*pow(nh,7.)+.05*pow(nh,40.))+lines*(.03+.26*pow(nh,5.))); }`;
/** Grain runs along `uv.x`, in metres; `uv.y` goes across it. */
export function lacquer(a: Around, wood: boolean) {
  const m = new THREE.MeshPhysicalMaterial(), satin = { value: 0 }; m.customProgramCacheKey = () => wood ? 'veneer' : 'lacquer'; m.userData.satin = satin;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, a.u, LATTICE, { uSatin: satin });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec2 vGrain;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt=(modelMatrix*vec4(transformed,1.)).xyz; vGrain=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vGrain; uniform sampler2D uGrain; float figure, lean, pore, under; bool plain=false; const float LIT=${wood ? '.35' : '1.'}; /* on wood the screens would only wash out the figure */\n${MIRROR}
      float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } ${VALUE}\n${WORN}`)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(/(void RE_Direct_Physical\([\s\S]*?)\n}\n/, `$1${SHOWN}\n}\n`))
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n{ wear(vGrain*1000.); vec3 px=dFdx(vViewPosition), py=dFdy(vViewPosition); vec2 gx=dFdx(vGrain), gy=dFdy(vGrain); float det=gx.x*gy.y-gx.y*gy.x; if(abs(det)>1e-14){ cutX=normalize((px*gy.y-py*gx.y)*sign(det)); cutY=normalize((py*gx.x-px*gy.x)*sign(det)); } }`)
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('return envMapColor.rgb * envMapIntensity;', `if(plain) return envMapColor.rgb*envMapIntensity; vec4 by=nearby(reflectVec,roughness${wood ? '*(1.-.75*under)' : ''}); ${wood ? `/* under the lid the coat mirrors, the wood beneath it does not */ by.rgb=mix(by.rgb,mix(vec3(dot(by.rgb,vec3(.3,.6,.1))),by.rgb,.55)*(roughness>.2?.1:mix(.3,1.,smoothstep(${f(Y(TOP))},${f(Y(TOP) + 2.6)},vAt.y))),under);` : ''} return mix(min(envMapColor.rgb*envMapIntensity,vec3(1.5)),by.rgb/max(by.a,1e-3),by.a);`))
      // Under a polished coat only the coat mirrors the surroundings, so they are looked up once.
      .replace('#include <lights_fragment_maps>', wood ? '#include <lights_fragment_maps>' : `#ifdef USE_CLEARCOAT\nplain=true;\n#endif\n${THREE.ShaderChunk.lights_fragment_maps.replace('clearcoatRadiance +=', 'plain=false; clearcoatRadiance +=')}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{ vec2 r=vec2(vGrain.x*30.,vGrain.y*2600.); float d=length(fwidth(r)), rub=(flatNoise(r)-.5)*clamp(1.5-d,0.,1.); r=vec2(vGrain.x*2.3,vGrain.y*620.); d=length(fwidth(r)); /* the pad leaves long streaks as well, which show from further off */ rub+=(flatNoise(r)-.5)*.24*clamp(1.5-d,0.,1.); roughnessFactor*=1.+rub*.5*uSatin; diffuseColor.rgb*=1.+rub*.5*uSatin; }`);
    if (wood) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ vec4 g=texture2D(uGrain,vGrain/vec2(2.4,.6)); figure=g.r; lean=g.b-.5; vec2 a=vec2(vGrain.x*105.,vGrain.y*3300.), k=vec2(0.,floor(a.y)); a.x+=hh(k.yy)*7.; k.x=floor(a.x); float at=fract(a.x), len=.3+.65*hh(k+3.); /* open pores: hairlines a few millimetres long, only from close by */
        pore=step(hh(k),.07+.17*figure)*smoothstep(0.,.1,at)*(1.-smoothstep(len-.12,len,at))*(1.-abs(fract(a.y)-.5)*1.2)*clamp(1.5-fwidth(a.y)*1.1,0.,1.); 
        vec3 pale=vec3(.232,.103,.032), mid=vec3(.150,.0615,.0180), deep=vec3(.045,.0165,.0062); vec3 c=figure<.5?mix(pale,mid,figure*2.):mix(mid,deep,figure*2.-1.); c*=1.-.62*pore; diffuseColor.rgb*=c; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 along=dFdx(vViewPosition)*dFdy(vGrain.y)-dFdy(vViewPosition)*dFdx(vGrain.y); float l=length(along); under=smoothstep(.3,.7,-inverseTransformDirection(normal,viewMatrix).y)*smoothstep(${f(Y(TOP + 2))},${f(Y(TOP + 12))},vAt.y); if(l>1e-9) normal=normalize(normal+along/l*lean*.34*(1.-.8*under)); }`)
      // The underside of the open lid gets its light back from the floor and the plate, more of it the higher up.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=(material.diffuseColor+vec3(0.,.002,.009))*under*mix(.3,.78,smoothstep(${f(Y(TOP))},${f(Y(TOP) + 4.5)},vAt.y))*mix(.35,1.,uDay);`); };
  return m;
}

/** Which way the veneer runs on a part: round the rim, front to back, side to side, or upright. */
export type Way = 'rim' | 'deep' | 'wide' | 'up';
let walk: number[] | null = null;
export function lay(g: THREE.BufferGeometry, way: Way, shift = 0) { // the sides of the arms go on from the rim without a break
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), m = 1 / K / 1000, seen = new Map<string, [number, number]>(); if (!walk) { walk = [0]; for (let k = 1; k < RIM.length; k++) walk[k] = walk[k - 1] + Math.hypot(RIM[k][0] - RIM[k - 1][0], RIM[k][1] - RIM[k - 1][1]); }
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); let u = 0, v = 0;
    if (way === 'rim') { const a = x / K, b = z / K - 780; const id = `${x.toFixed(4)},${z.toFixed(4)}`, known = seen.get(id); let best = known?.[1] ?? 1e9; if (known) u = known[0]; else for (let k = 1; k < RIM.length; k++) { const [px, pz] = RIM[k - 1], dx = RIM[k][0] - px, dz = RIM[k][1] - pz, l = dx * dx + dz * dz; if (!l) continue; const t = Math.min(1, Math.max(0, ((a - px) * dx + (b - pz) * dz) / l)), d = Math.hypot(a - px - dx * t, b - pz - dz * t); if (d < best) { best = d; u = (walk[k - 1] + Math.sqrt(l) * t) / 1000; } } seen.set(id, [u, best]); v = y * m + (ny > 0.7 ? best / 1000 : 0); }
    else if (way === 'deep') { u = nx > 0.7 && !shift ? (x > 0 ? NOSE / 1000 - (z * m - 0.78) : walk[walk.length - 1] / 1000 - NOSE / 1000 + (z * m - 0.78)) : (nx > 0.7 ? -z : y - z) * m; v = (nx > 0.7 ? y : x) * m; }
    else if (way === 'wide') { u = x * m + 1.1; v = (ny > 0.7 ? z : y) * m; if (nx > 0.7) { u = z * m; v = y * m; } }
    else { u = y * m; v = (nx > 0.7 ? z : x) * m; if (ny > 0.8) { u = z * m; v = x * m; } }
    uv.set([u + shift * 0.37, v + shift], i * 2); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
