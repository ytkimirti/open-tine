// Cloth that settles on a moving body: drape in.bin out.bin. Every thread keeps the length it was cut to (it gives way sooner when pushed than when pulled), and cloth never ends up under the skin:
// the nearest point of the limb it was cut for says which side it is on. tailor.py writes the input and says what is in it. Millimetres, seconds.
// g++ -O3 -march=native -ffast-math -fopenmp drape.cpp -o drape
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <algorithm>
#include <numeric>
#include <cstdint>
#include <cstring>
using namespace std; typedef float R;
struct V{ R x,y,z; V operator+(V o)const{return{x+o.x,y+o.y,z+o.z};} V operator-(V o)const{return{x-o.x,y-o.y,z-o.z};} V operator*(R k)const{return{x*k,y*k,z*k};} void operator+=(V o){x+=o.x;y+=o.y;z+=o.z;} };
static R dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};} static R len(V a){return sqrtf(dot(a,a));} static V unit(V a){R l=len(a);return l>1e-9f?a*(1/l):V{0,0,0};} static V mix(V a,V b,R t){return a+(b-a)*t;}
template<class T> vector<T> rd(FILE*f,size_t n){ vector<T> a(n); if(fread(a.data(),sizeof(T),n,f)!=n){puts("short input");exit(1);} return a; }
// A skin: triangles in a tree of boxes that is refitted as they move. Each has a set of limbs it belongs to.
struct Skin{ vector<V> p,n; vector<int> t,lab; struct B{V a,b;int l,r,s,c,m;}; vector<B> q; vector<int> ord; vector<V> en;
  int build(int s,int c){ int id=q.size(); q.push_back({}); V a{1e9,1e9,1e9},b{-1e9,-1e9,-1e9}; auto ce=[&](int i){return (p[t[i*3]]+p[t[i*3+1]]+p[t[i*3+2]])*(1/3.f);}; for(int i=s;i<s+c;i++){V x=ce(ord[i]); a={min(a.x,x.x),min(a.y,x.y),min(a.z,x.z)}; b={max(b.x,x.x),max(b.y,x.y),max(b.z,x.z)};}
    if(c<=4){ q[id].l=q[id].r=-1; q[id].s=s; q[id].c=c; q[id].m=0; for(int i=s;i<s+c;i++)q[id].m|=lab[ord[i]]; return id; } V d=b-a; int ax=d.x>d.y?(d.x>d.z?0:2):(d.y>d.z?1:2); auto key=[&](int i){V x=ce(i);return ax==0?x.x:ax==1?x.y:x.z;}; int h=c/2; nth_element(ord.begin()+s,ord.begin()+s+h,ord.begin()+s+c,[&](int i,int j){return key(i)<key(j);}); int l=build(s,h),r=build(s+h,c-h); q[id].l=l;q[id].r=r;q[id].c=0;q[id].m=q[l].m|q[r].m; return id; }
  void start(){ ord.resize(t.size()/3); iota(ord.begin(),ord.end(),0); q.reserve(ord.size()*2); build(0,ord.size()); fit(); }
  void fit(){ n.assign(p.size(),{0,0,0}); for(size_t i=0;i<t.size();i+=3){ V a=p[t[i]],b=p[t[i+1]],c=p[t[i+2]],m=unit(cross(b-a,c-a)); for(int k=0;k<3;k++){ V o=p[t[i+k]],u=unit(p[t[i+(k+1)%3]]-o),v=unit(p[t[i+(k+2)%3]]-o); n[t[i+k]]+=m*acosf(max(-1.f,min(1.f,dot(u,v)))); } } for(V&x:n)x=unit(x);
    for(int i=q.size()-1;i>=0;i--){ B&o=q[i]; if(o.l<0){ o.a={1e9,1e9,1e9};o.b={-1e9,-1e9,-1e9}; for(int j=o.s;j<o.s+o.c;j++)for(int k=0;k<3;k++){V x=p[t[ord[j]*3+k]];o.a={min(o.a.x,x.x),min(o.a.y,x.y),min(o.a.z,x.z)};o.b={max(o.b.x,x.x),max(o.b.y,x.y),max(o.b.z,x.z)};} } else { B&l=q[o.l],&r=q[o.r]; o.a={min(l.a.x,r.a.x),min(l.a.y,r.a.y),min(l.a.z,r.a.z)};o.b={max(l.b.x,r.b.x),max(l.b.y,r.b.y),max(l.b.z,r.b.z)}; } } }
  static R far(const B&b,V x){ R dx=max(0.f,max(b.a.x-x.x,x.x-b.b.x)),dy=max(0.f,max(b.a.y-x.y,x.y-b.b.y)),dz=max(0.f,max(b.a.z-x.z,x.z-b.b.z)); return dx*dx+dy*dy+dz*dz; }
  static V near(V p,V a,V b,V c,R*w){ V ab=b-a,ac=c-a,ap=p-a; R d1=dot(ab,ap),d2=dot(ac,ap); if(d1<=0&&d2<=0){w[0]=1;w[1]=w[2]=0;return a;} V bp=p-b; R d3=dot(ab,bp),d4=dot(ac,bp); if(d3>=0&&d4<=d3){w[1]=1;w[0]=w[2]=0;return b;} R vc=d1*d4-d3*d2; if(vc<=0&&d1>=0&&d3<=0){R v=d1/(d1-d3);w[0]=1-v;w[1]=v;w[2]=0;return a+ab*v;} V cp=p-c; R d5=dot(ab,cp),d6=dot(ac,cp); if(d6>=0&&d5<=d6){w[2]=1;w[0]=w[1]=0;return c;} R vb=d5*d2-d1*d6; if(vb<=0&&d2>=0&&d6<=0){R v=d2/(d2-d6);w[0]=1-v;w[2]=v;w[1]=0;return a+ac*v;} R va=d3*d6-d5*d4; if(va<=0&&d4-d3>=0&&d5-d6>=0){R v=(d4-d3)/((d4-d3)+(d5-d6));w[0]=0;w[1]=1-v;w[2]=v;return b+(c-b)*v;} R k=1/(va+vb+vc),v=vb*k,u=vc*k;w[0]=1-v-u;w[1]=v;w[2]=u;return a+ab*v+ac*u; }
  bool ask(V x,int mask,R reach,V&at,V&no,int&tri,R*w)const{ R best=reach*reach; tri=-1; int st[64],k=0; st[k++]=0; while(k){ const B&b=q[st[--k]]; if(!(b.m&mask)||far(b,x)>=best)continue; if(b.l<0){ for(int j=b.s;j<b.s+b.c;j++){int i=ord[j]; if(!(lab[i]&mask))continue; R u[3]; V c=near(x,p[t[i*3]],p[t[i*3+1]],p[t[i*3+2]],u),d=x-c; R e=dot(d,d); if(e<best){best=e;tri=i;at=c;memcpy(w,u,12);} } } else { R l=far(q[b.l],x),r=far(q[b.r],x); if(l<r){st[k++]=b.r;st[k++]=b.l;}else{st[k++]=b.l;st[k++]=b.r;} } } if(tri<0)return false; no=unit(n[t[tri*3]]*w[0]+n[t[tri*3+1]]*w[1]+n[t[tri*3+2]]*w[2]); return true; }
};
struct Link{ int a,b; R l,k; };
static vector<vector<Link>> colours(vector<Link> e,int n){ vector<vector<Link>> o; vector<uint64_t> used(n,0); for(Link&x:e){ uint64_t u=used[x.a]|used[x.b]; int c=__builtin_ctzll(~u); used[x.a]|=1ull<<c; used[x.b]|=1ull<<c; if((int)o.size()<=c)o.resize(c+1); o[c].push_back(x); } return o; }
int main(int c,char**v){ FILE*f=fopen(v[1],"rb"); auto h=rd<int>(f,12); auto o=rd<R>(f,20); int n=h[0],nt=h[1],frames=h[2],nb=h[3],bt=h[4],ns=h[5],st=h[6],nl=h[7],nd=h[8],SUB=h[9];
  R fps=o[0],soft=o[1],push=o[2],bendy=o[3],thick=o[4],gap=o[5],drag=o[6],rub=o[7],seat=o[8],drop=o[9],from=o[10],to=o[11],shellgap=o[12],hold=o[13],calm=o[14],b0=o[15],b1=o[16];
  auto rest=rd<V>(f,n); auto tri=rd<int>(f,nt*3); auto lk=rd<int>(f,nl*2); auto ll=rd<R>(f,nl); auto bk=rd<int>(f,nd*2); auto bl=rd<R>(f,nd); auto bw=rd<R>(f,nd); auto pin=rd<R>(f,n); auto mask=rd<int>(f,n*2); auto path=rd<V>(f,(size_t)n*frames); Skin S,U; auto bp=rd<V>(f,(size_t)nb*frames); S.t=rd<int>(f,bt*3); S.lab=rd<int>(f,bt); S.p.assign(bp.begin(),bp.begin()+nb); S.start(); vector<V> sp; if(ns){ sp=rd<V>(f,(size_t)ns*frames); U.t=rd<int>(f,st*3); U.lab.assign(st,1); U.p.assign(sp.begin(),sp.begin()+ns); U.start(); } fclose(f);
  vector<Link> e,d; for(int i=0;i<nl;i++)e.push_back({lk[i*2],lk[i*2+1],ll[i],1}); for(int i=0;i<nd;i++)d.push_back({bk[i*2],bk[i*2+1],bl[i],bw[i]}); auto E=colours(e,n),D=colours(d,n);
  vector<V> x(path.begin(),path.begin()+n),old=x,vel(n,{0,0,0}),fix(n); vector<int> cnt(n); R dt=1/fps/SUB; const R G=-9800; const int H=1<<17; vector<int> head(H+1),cell(n); auto key=[&](int a,int b,int g){return (unsigned)(a*73856093^b*19349663^g*83492791)&(H-1);}; FILE*g=fopen(v[2],"wb");
  for(int fr=1;fr<frames;fr++){ for(int s=0;s<SUB;s++){ R u=(s+1.f)/SUB,fade=fr>frames-calm*fps?.0f:1.f; for(int i=0;i<nb;i++)S.p[i]=mix(bp[(size_t)(fr-1)*nb+i],bp[(size_t)fr*nb+i],u); S.fit(); if(ns){for(int i=0;i<ns;i++)U.p[i]=mix(sp[(size_t)(fr-1)*ns+i],sp[(size_t)fr*ns+i],u); U.fit();}
      R T=(fr-1+u)/(frames-1),rise=max(0.f,min(1.f,(T-from)/(to-from))); rise=rise*rise*(3-2*rise); R top=seat-drop*(1-rise);
      R keep=expf(-(fade?drag:drag*6)*dt);
      #pragma omp parallel for schedule(static)
      for(int i=0;i<n;i++){ vel[i]=vel[i]*keep; vel[i].y+=G*dt; R l=len(vel[i]); if(l>6000)vel[i]=vel[i]*(6000/l); old[i]=x[i]; x[i]+=vel[i]*dt; }
      auto pull=[&](vector<vector<Link>>&C,R stiff,R less){ for(auto&k:C){ R a=stiff/(dt*dt); 
          #pragma omp parallel for schedule(static)
          for(int i=0;i<(int)k.size();i++){ Link&q=k[i]; R wa=pin[q.a]>=1?0:1,wb=pin[q.b]>=1?0:1; if(wa+wb==0)continue; V y=x[q.b]-x[q.a]; R l=len(y); if(l<1e-6f)continue; R C_=l-q.l,al=(C_<0?a*less:a)/q.k; V m=y*(C_/l/(wa+wb+al)); x[q.a]+=m*wa; x[q.b]+=m*(-wb); } } };
      pull(E,soft,push); pull(D,bendy,1); 
      // cloth against cloth
      if(s%2==0){ R z=thick; for(int&k:head)k=0; vector<unsigned> ky(n); 
        #pragma omp parallel for
        for(int i=0;i<n;i++)ky[i]=key(floorf(x[i].x/z),floorf(x[i].y/z),floorf(x[i].z/z)); for(int i=0;i<n;i++)head[ky[i]+1]++; for(int i=0;i<H;i++)head[i+1]+=head[i]; vector<int> at(head.begin(),head.end()-1); for(int i=0;i<n;i++)cell[at[ky[i]]++]=i;
        #pragma omp parallel for schedule(dynamic,256)
        for(int i=0;i<n;i++){ V sum{0,0,0}; int m=0; int a=floorf(x[i].x/z),b=floorf(x[i].y/z),g_=floorf(x[i].z/z); unsigned seen[27]; int sn=0; for(int p=-1;p<2;p++)for(int q=-1;q<2;q++)for(int r=-1;r<2;r++){ unsigned k=key(a+p,b+q,g_+r); bool dup=false; for(int w=0;w<sn;w++)dup|=seen[w]==k; if(dup)continue; seen[sn++]=k; for(int j=head[k];j<head[k+1];j++){ int o2=cell[j]; if(o2==i)continue; V y=x[i]-x[o2]; R l=len(y); if(l>=thick||l<1e-5f)continue; R r0=len(rest[i]-rest[o2]),want=min(thick,r0); if(l>=want)continue; sum+=y*((want-l)/l*.5f); /* and rub */ V dv=(x[i]-old[i])-(x[o2]-old[o2]); sum+=dv*(-.15f); m++; } } fix[i]=sum; cnt[i]=m; }
        #pragma omp parallel for
        for(int i=0;i<n;i++)if(cnt[i]&&pin[i]<1)x[i]+=fix[i]*(1.f/max(1,cnt[i]/2)); }
      // against what is under it
      #pragma omp parallel for schedule(dynamic,128)
      for(int i=0;i<n;i++){ if(pin[i]<1){ V at,no; int k; R w[3]; for(int pass=0;pass<2;pass++){ int m=pass?mask[i*2]:mask[i*2+1]; if(!m)continue; if(S.ask(x[i],m,pass?70:25,at,no,k,w)){ R sd=dot(x[i]-at,no); if(sd<gap){ x[i]+=no*(gap-sd); V mv{0,0,0}; for(int j=0;j<3;j++){int q=S.t[k*3+j]; mv+=(bp[(size_t)fr*nb+q]-bp[(size_t)(fr-1)*nb+q])*(w[j]/SUB);} V sl=(x[i]-old[i])-mv; sl=sl-no*dot(sl,no); R l=len(sl); if(l>1e-6f)x[i]+=sl*(-min(1.f,rub*(gap-sd)/l+.0f)); } } }
          if(ns&&U.ask(x[i],1,28,at,no,k,w)){ R sd=dot(x[i]-at,no); if(sd<shellgap&&sd>-28){ x[i]+=no*(shellgap-sd); V sl=x[i]-old[i]; sl=sl-no*dot(sl,no); x[i]+=sl*-.3f; } }
          V&q=x[i]; if(fabsf(q.x)<322&&q.z>b0&&q.z<b1&&q.y<top+3&&q.y>top-60){ R up=top+3-q.y,fw=q.z-b0,bw_=b1-q.z,sd=322-fabsf(q.x); if(up<=min(fw,min(bw_,sd))+8){ q.y=top+3; V sl=x[i]-old[i]; q.x-=sl.x*.5f; q.z-=sl.z*.5f; } else if(fw<=min(bw_,sd))q.z=b0; else if(bw_<=sd)q.z=b1; else q.x=q.x<0?-322:322; } }
        if(pin[i]>0){ V g_=mix(path[(size_t)(fr-1)*n+i],path[(size_t)fr*n+i],u); x[i]=mix(x[i],g_,pin[i]>=1?1.f:1-powf(1-pin[i],60*dt)); } }
      #pragma omp parallel for
      for(int i=0;i<n;i++)vel[i]=(x[i]-old[i])*(1/dt); }
    fwrite(x.data(),12,n,g); if(fr%40==0||fr==frames-1){ double m=0,w=0; for(V&a:vel)m+=len(a)/n; int in=0; for(Link&q:e){ R l=len(x[q.a]-x[q.b])/q.l; w+=l/e.size(); if(l>1.15f)in++; } printf("frame %d speed %.1f threads %.3f, %d pulled long\n",fr,m,w,in); fflush(stdout); } }
  fclose(g); }
