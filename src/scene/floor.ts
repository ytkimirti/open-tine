// The painted floor as a formula, so that whatever is polished can mirror it. Plain grey, or with the five stripes painted across it (`uBand`).
/** `ground` gives the light coming off the floor. `p` is the place on the unrolled backdrop, `q` the same place seen from above, `soft` how far its lines are smeared, `sh` 1 in the light and 0 in shadow. */
export const GROUND = `uniform vec3 uZone[5]; uniform float uE[5]; uniform float uDay, uBand; uniform vec2 uFoot;
  // Distance across the band: down the wall on the right, a wide turn under the piano, off to the left.
  float band(vec2 p){ vec2 c=vec2(-3.,37.5); float r=13.; vec2 d=p-c; if(d.x>0.&&d.y<0.) return length(d)-r; if(d.x<=0.) return -d.y-r; return d.x-r; }
  vec3 ground(vec2 p, vec2 q, float soft, float sh, float wall, float glow){
    float k=band(p)/1.55+2.5; vec3 base=mix(mix(vec3(.021,.0205,.021),vec3(.66,.645,.62),uDay),mix(vec3(.026,.015,.018),vec3(.80,.66,.47),uDay),uBand), c=base; float pool=exp(-dot(q+vec2(1.,0.),q+vec2(1.,0.))/mix(420.,900.,wall))*mix(1.,.55,wall), aa=max(soft/1.55,1e-4); vec3 shine=vec3(0.);
    if(uBand>0.) for(int j=0;j<5;j++){ float f=k-float(j), edge=smoothstep(0.,aa,f+aa*.5*step(.2,aa))*smoothstep(0.,aa,1.-f+aa*.5*step(.2,aa))*uBand; c=mix(c,mix(uZone[j]*.12,uZone[j]*.86,uDay),edge); shine+=edge*uZone[j]*uE[j]; }
    float contact=1.-.55*exp(-pow(max(0.,length(max(abs(q)-uFoot,0.))),2.)/5.)*(1.-wall);
    return c*(mix(.27,.62,uDay)+mix(2.1,.52,uDay)*pool*sh+mix(1.1,.35,uDay)*glow)*contact+shine*mix(.5,.12,uDay)*(.35+pool+glow); }`;
