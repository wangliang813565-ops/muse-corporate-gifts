// The room as real materials: wood, lacquer, metal, plush with a grown pile. Light is baked, reflections come from a panorama of each zone.
import * as T from './lib/three.js';
export const TOP = 6;
const un = (b, o, n, k, bytes) => { // undo delta + byte planes
  const out = bytes === 1 ? new Uint8Array(n * k) : bytes === 2 ? new Uint16Array(n * k) : new Uint32Array(n * k);
  for (let c = 0; c < k; c++) { const p = o + c * bytes * n; let v = 0; if (bytes === 1) for (let i = 0; i < n; i++) { const z = b[p + i]; v = v + (z & 1 ? -(z + 1 >> 1) : z >> 1) & 255; out[i * k + c] = v; }
    else if (bytes === 2) for (let i = 0; i < n; i++) { const z = b[p + i] | b[p + n + i] << 8; v = v + (z & 1 ? -(z + 1 >> 1) : z >> 1) & 65535; out[i * k + c] = v; }
    else for (let i = 0; i < n; i++) { const z = (b[p + i] | b[p + n + i] << 8 | b[p + 2 * n + i] << 16) >>> 0; v += z & 1 ? -(z + 1 >>> 1) : z >>> 1; out[i * k + c] = v; } }
  return out; };
const four = (a, n, A) => { const r = new A(n * 4); for (let i = 0; i < n; i++) { r[i * 4] = a[i * 3]; r[i * 4 + 1] = a[i * 3 + 1]; r[i * 4 + 2] = a[i * 3 + 2]; } return r; }; // 4 byte aligned
export function geometry(b, d) {
  const g = new T.BufferGeometry(), n = d.nv, at = (k, a, s, norm = true) => g.setAttribute(k, new T.BufferAttribute(a, s, norm));
  at('position', four(un(b, d.p, n, 3, 2), n, Uint16Array), 4); const m = four(un(b, d.n, n, 3, 1), n, Uint8Array); at('aN', m, 4); at('aU', un(b, d.u, n, 2, 2), 2); at('aC', un(b, d.c, n, 4, 1), 4); at('aQ', un(b, d.q, n, 4, 1), 4, false); d.soft ? at('aL', four(un(b, d.l, n, 3, 1), n, Uint8Array), 4) : at('aM', un(b, d.l, n, 2, 2), 2);
  const ix = un(b, d.i, d.ni, 1, 4); g.setIndex(new T.BufferAttribute(n < 65536 ? new Uint16Array(ix) : ix, 1));
  const lo = new T.Vector3(...d.lo), sp = new T.Vector3(...d.span); g.boundingBox = new T.Box3(lo, lo.clone().add(sp)); g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere()); return g;
}
export function luts(b, [o, n]) { const a = new Uint8Array(n ** 3 * 4); for (let i = 0; i < n ** 3; i++) { a[i * 4] = b[o + i * 3]; a[i * 4 + 1] = b[o + i * 3 + 1]; a[i * 4 + 2] = b[o + i * 3 + 2]; a[i * 4 + 3] = 255; } const t = new T.Data3DTexture(a, n, n, n); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; }
// a small tiling block of curls: height of the lock and which way it leans; plus one random length per strand
export function curls() {
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, C = 8, N = 48, pt = new Float32Array(C ** 3 * 3).map(rnd), h = new Float32Array(N ** 3), a = new Uint8Array(N ** 3 * 4), I = (x, y, z) => ((z + N) % N * N + (y + N) % N) * N + (x + N) % N;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = [x / N * C, y / N * C, z / N * C], q = p.map(Math.floor); let sum = 0;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const c = (((q[2] + k + C) % C * C + (q[1] + j + C) % C) * C + (q[0] + i + C) % C) * 3, d = (q[0] + i + pt[c] - p[0]) ** 2 + (q[1] + j + pt[c + 1] - p[1]) ** 2 + (q[2] + k + pt[c + 2] - p[2]) ** 2; sum += Math.exp(-7 * d); }
    h[I(x, y, z)] = Math.sqrt(Math.max(0, -Math.log(sum) / 7)); }
  let lo = 9, hi = -9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < h.length; i++) h[i] = 1 - (h[i] - lo) / (hi - lo) * 1.15;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = I(x, y, z), g = [h[I(x + 1, y, z)] - h[I(x - 1, y, z)], h[I(x, y + 1, z)] - h[I(x, y - 1, z)], h[I(x, y, z + 1)] - h[I(x, y, z - 1)]]; a[i * 4] = Math.max(0, Math.min(1, h[i])) * 255; for (let k = 0; k < 3; k++) a[i * 4 + 1 + k] = Math.max(0, Math.min(255, 128 + g[k] * 380)); }
  const t = new T.Data3DTexture(a, N, N, N); t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  const M = 64, r = new Uint8Array(M ** 3 * 4).map(() => rnd() * 256), w = new T.Data3DTexture(r, M, M, M); w.wrapS = w.wrapT = w.wrapR = T.RepeatWrapping; w.magFilter = w.minFilter = T.NearestFilter; w.needsUpdate = true; return [t, w];
}
const VERT = `
in vec4 aN,aC,aQ;in vec2 aU;
#ifdef SOFT
in vec4 aL;out vec3 vL;
#else
in vec2 aM;centroid out vec2 vM;
#endif
uniform vec3 lo,span;uniform vec2 ul,us;
out vec3 vP,vN;out vec2 vU;out vec4 vC;flat out vec4 vQ;
#ifdef FUR
out float vH;uniform float layers;
#endif
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
void main(){vec3 p=position.xyz*span+lo;vN=normalize((aN.xyz*255.-128.)/127.);vP=p;vU=aU*us+ul;vC=vec4(lin(aC.rgb),aC.a);vQ=aQ;
#ifdef SOFT
vL=aL.rgb*aL.rgb*${TOP}.;
#else
vM=aM;
#endif
#ifdef FUR
vH=float(gl_InstanceID)/max(1.,layers-1.);float f=aQ.b/255.*.03;p+=vN*f*vH;p.y-=f*.34*vH*vH;
#endif
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const FRAG = `
precision highp float;precision highp sampler3D;precision highp sampler2DArray;
in vec3 vP,vN;in vec2 vU;in vec4 vC;flat in vec4 vQ;
#ifdef SOFT
in vec3 vL;
#else
centroid in vec2 vM;uniform sampler2D lm;
#endif
#ifdef PRINT
uniform sampler2D art;
#endif
#ifdef FUR
in float vH;uniform float layers;uniform sampler3D curl,hair;
#endif
uniform sampler2D env;uniform sampler3D lut;uniform sampler2DArray det;uniform sampler2D pal;uniform float lutn,gain;out vec4 o;
const float PI=3.14159265;
vec3 strip(vec3 d,float k){vec2 u=vec2(.5+atan(d.x,-d.z)/(2.*PI),clamp(.5-asin(clamp(d.y,-1.,1.))/PI,.004,.996));vec3 c=textureLod(env,vec2(u.x,(u.y+k)/6.),0.).rgb;c*=c*24.;return mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,.42);}
vec3 mirror(vec3 d,float r){float x=r<.3?r/.3:r<.5?1.+(r-.3)/.2:r<.75?2.+(r-.5)/.25:3.+min(1.,(r-.75)/.25);float i=floor(x);return mix(strip(d,i),strip(d,min(i+1.,4.)),x-i);}
vec2 brdf(float r,float nv){vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;return vec2(-1.04,1.04)*a+q.zw;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 view(vec3 c){vec3 k=clamp((log2(max(c*gain,vec3(1e-5)))+11.)/17.,0.,1.);return texture(lut,(k*(lutn-1.)+.5)/lutn).rgb;}
vec3 even(vec3 L){L+=.028;float y=lum(L);return mix(vec3(y)*vec3(1.03,1.,.95),L,.42)*(1.25*pow(y/1.25,.77)/y);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 bend(vec3 n,vec2 g){vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 a=dFdx(vU),b=dFdy(vU);float t=a.x*b.y-a.y*b.x;if(abs(t)<1e-12)return n;vec3 U=normalize((dx*b.y-dy*a.y)*sign(t)),V=normalize((dy*a.x-dx*b.x)*sign(t));return normalize(n+U*g.x+V*g.y);}
void main(){
vec3 N=normalize(vN),V=normalize(cameraPosition-vP);if(!gl_FrontFacing)N=-N;vec3 G=N;vec3 a=vC.rgb;float r=vC.a,metal=vQ.r/255.,coat=vQ.g/255.,al=1.;int k=int(vQ.a+.5);
#ifdef PRINT
a=texture(art,vU).rgb;a=mix(a/12.92,pow((a+.055)/1.055,vec3(2.4)),step(.04045,a));
#endif
#ifdef SOFT
vec3 L=even(vL);
#elif defined(BARE)
vec3 L=even(strip(N,5.));
#else
vec3 L=texture(lm,vM).rgb;L=even(L*L*${TOP}.);
#endif
#ifdef FUR
{ // 0 short plush, 1 boucle loops, 2 long sherpa curls
  float t=vC.a*.02,ty=vQ.a;r=.95;vec3 q=vP/(t*(ty<.5?10.:10.5));vec4 c=texture(curl,q);vec3 g=(c.gba-.5)*2.;g-=N*dot(g,N);float deep=ty<.5?.18:ty<1.5?.55:.8,fat=ty<.5?.00095:.0013;
  float px=length(fwidth(vP)),fine=1.-smoothstep(.45,1.5,px/fat);vec3 w=texture(hair,vP/fat/64.+vec3(.13,.41,.07)*g*vH*ty*.02).rgb,w2=texture(hair,vP/(fat*3.2)/64.).rgb;
  float len=mix(1.,c.r,deep)*mix(.78,.45+.6*w.r,fine);
  if(vH>0.){if(vH>len)discard;vec3 e=fract(vP/fat)-.5;if(fine>.5&&dot(e,e)>mix(.8,.12,vH/len))discard;}
  float m1=texture(curl,vP/.115).r,m2=texture(curl,vP/.052+.3).r;a*=mix(1.,.80+.24*m1+.16*m2,(ty<.5?1.:.6)*(1.-.95*lum(vC.rgb)));
  float up=layers<2.?.8:vH/max(.2,.75),dep=mix(ty<.5?.66:.46,1.06,smoothstep(0.,1.,up*.75+.3*c.r*deep))*mix(1.,.66+.44*c.r,deep);
  a*=pow(dep*mix(1.,.80+.24*w.b+.16*w2.g,fine*.8+.2),1.-.82*sqrt(lum(vC.rgb)));N=normalize(N-g*deep*.95);
  L*=clamp(lum(strip(N,5.))/max(.02,lum(strip(G,5.))),.6,1.5);if(ty>.5){float pale=1.-.6*lum(vC.rgb);vec3 key=normalize(vec3(.35,.8,.4)*.6+V*.5);L*=clamp(1.+.72*pale*(dot(normalize(G-g*.95),key)-dot(G,key)),.5,1.6)*mix(1.-.15*pale,1.+.06*pale,smoothstep(.12,.55,c.r));}
  float nv=max(0.,dot(G,V));vec3 sheen=(sqrt(a)*.4+.05)*pow(1.-nv,2.5)*L*.6;o=vec4(view(a*L*1.06+sheen),1.);return; }
#endif
if(k>=8){vec3 d=texture(det,vec3(vU,float(k-8))).rgb;a*=d.b*2.*(d.b*2.);a=mix(vC.rgb*d.b*2.,a,.35);vec2 g=(d.rg-.5)*2.;float s=k==11?.9:k==12?.45:k==13?1.:.55;N=bend(N,-g*s);r=clamp(r+(1.-d.b*2.)*.35,.08,1.);}
else if(k==1){float x=vU.x*3.75,w=fwidth(x),b=smoothstep(-.35,.35,sin(x*2.*PI));a*=mix(mix(.60,1.04,b),.86,smoothstep(.10,.42,w));}
else if(k==2){vec3 q=vP/.0046,c=floor(q),f=q-c;float m=9.,id=0.;for(int i=0;i<27;i++){vec3 e=vec3(i%3,(i/3)%3,i/9)-1.;vec3 z=c+e;vec3 j=vec3(h31(z),h31(z+17.3),h31(z+41.7));float dd=dot(e+j-f,e+j-f);if(dd<m){m=dd;id=h31(z+7.7);}}
 vec4 u=texelFetch(pal,ivec2(0,int(vQ.b+.5)),0);float n=u.a*255.;vec3 z=texelFetch(pal,ivec2(int(id*n),int(vQ.b+.5)),0).rgb;z=z*z*(z*.3+.7);float w=smoothstep(.5,2.,length(fwidth(q)));a=mix(z,vC.rgb,w);}
else if(k==4){vec3 q=vP/.0016;float w=smoothstep(.6,2.,length(fwidth(q)));float n=h31(floor(q));a*=mix(.94+.12*n,1.,w);}
else if(k==6){vec3 q=vP/.0011;float w=smoothstep(.5,1.6,length(fwidth(q)));a*=mix(.90+.18*h31(floor(q)),1.,w);r=.95;}
else if(k==5){float rib=sin(vU.x*600.);a*=.92+.08*rib;}
float nv=clamp(dot(N,V),.02,1.);vec3 D=strip(N,5.),D0=strip(G,5.);
L*=clamp((D+.02)/(D0+.02),.4,1.8);
float occ=clamp(lum(L)/max(.02,lum(D0)),0.,1.15);occ=mix(occ,1.,.12+.38*metal);
vec3 R=reflect(-V,N);vec3 F0=mix(vec3(.04),a,metal);vec2 b=brdf(r,nv);vec3 M=mirror(R,r);M=mix(M,L,metal*.16+(1.-metal)*r*.3);vec3 S=M*(F0*b.x+b.y)*occ;
#ifdef SOFT
if(k==12){S*=.4;S+=(a*1.4+.03)*pow(1.-nv,3.)*L*.6;}
#endif
vec3 c=a*(1.-metal)*L+S;
if(coat>.01){float f=(.04+.96*pow(1.-nv,5.))*coat;c=c*(1.-f)+mirror(R,.05)*f*mix(occ,1.,.4);if(coat>.35)c+=coat*occ*(1.5*smoothstep(mix(.80,.978,step(.8,coat)),.994,dot(R,normalize(vec3(.42,.80,.44))))+.5*step(.8,coat)*smoothstep(.955,.985,dot(R,normalize(vec3(-.55,.62,.56)))));}
#ifdef PRINT
#else
if(k==3)c+=vC.rgb*vQ.b/255.*8.;
#endif
#ifdef CLEAR
al=vQ.b/255.;float f=.04+.96*pow(1.-nv,5.);vec3 t=pow(vC.rgb,vec3(1.45));float sat=1.-min(t.r,min(t.g,t.b))/max(.02,max(t.r,max(t.g,t.b)));al=clamp(al*1.1+.62*smoothstep(.1,.5,sat)*(al>.3?1.3:.8)+(1.-nv)*.25,0.,.92);c=t*(L*.85+strip(-V,5.)*.35)*al+mirror(R,.04)*f*mix(occ,1.,.5);al=max(al,f);o=vec4(view(c/max(.04,al)),al);return;
#endif
o=vec4(view(c),al);}`;
export function maker({ lut, detail, palette, curl, hair }) {
  const base = { lut: { value: lut }, lutn: { value: lut.image.width }, gain: { value: 1.14 }, det: { value: detail }, pal: { value: palette } };
  return { base, make(d, { lm, env, art }) {
    const def = {}; if (d.soft) def.SOFT = 1; else if (!lm) def.BARE = 1; if (d.kind === 'fur') def.FUR = 1; if (d.kind === 'print') def.PRINT = 1; if (d.kind === 'clear') def.CLEAR = 1;
    const u = { ...base, lo: { value: new T.Vector3(...d.lo) }, span: { value: new T.Vector3(...d.span) }, ul: { value: new T.Vector2(...d.ul) }, us: { value: new T.Vector2(...d.us) }, env: { value: env }, lm: { value: lm }, art: { value: art } };
    if (d.kind === 'fur') Object.assign(u, { curl: { value: curl }, hair: { value: hair }, layers: { value: 1 } });
    return new T.ShaderMaterial({ glslVersion: T.GLSL3, defines: def, uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: d.kind === 'fur' ? T.FrontSide : T.DoubleSide, transparent: d.kind === 'clear', depthWrite: d.kind !== 'clear', toneMapped: false });
  } };
}
