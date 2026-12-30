// Real-time night harbour: HDR fireworks, smoke, water, and a skyline that the shells really light.
// The skyline plate was rendered once "as is" and three times lit only from the sky (left, centre,
// right). At runtime every burst adds its own colour through those three lighting passes.

const PLATE_W = 2.5, PLATE_H = 0.625, HORIZON = 0.2;
const SEG = 14;

const HEAD = `#version 300 es
precision highp float; precision highp int;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
vec3 h31(float p){vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`;
const VIEW = `uniform vec4 uCam; uniform float uAsp;
vec2 toScreen(vec2 w){return vec2((w.x-uCam.x)*uCam.z/uAsp+.5,(w.y-uCam.y)*uCam.z+${HORIZON});}
`;
// position of star i at age t (world units)
const STAR = `
uniform vec2 uO; uniform vec4 uP; uniform vec4 uQ; uniform vec4 uS; uniform float uSeed; uniform vec2 uFrom;
// uP: radius, drag, gravity, trail seconds | uQ: life, mode, count, glitter | uS: age, spread jitter, width, intensity
vec3 starDir(float i){
  float n=uQ.z; vec3 h=h31(i+uSeed*17.);
  if(uQ.y>1.5&&uQ.y<2.5){ float a=i/n*6.28318+h.x*.05; vec3 r=vec3(cos(a),sin(a)*.38,sin(a)); float c=cos(uSeed),s=sin(uSeed); r.xy=mat2(c*.95,s*.35,-s*.35,c*.95)*r.xy; return r*(.97+.06*h.y);}
  float y=1.-2.*(i+.5)/n, r=sqrt(max(0.,1.-y*y)), a=i*2.399963+uSeed;
  vec3 d=vec3(cos(a)*r,y,sin(a)*r)+(h-.5)*uS.y; 
  if(uQ.y>2.5) { d=normalize(d+vec3(0,.55,0)); }
  return d*(.86+.2*h.z);
}
vec2 pathAt(vec3 d,float t){
  if(uQ.y>.5&&uQ.y<1.5){ float k=clamp(t/uQ.x,0.,1.); float e=1.-(1.-k)*(1.-k); vec2 p=mix(uFrom,uO,e); p.x+=sin(k*19.+uSeed)*uS.y*k; return p; }
  float k=uP.y, e=(1.-exp(-k*t))/k; vec2 p=uO+d.xy*(1.+d.z*.12)*uP.x*e*k; p.y-=uP.z*(t-e)/k; p.x+=.006*t*t*.25; return p;
}`;

const VS_TRAIL = HEAD + VIEW + STAR + `
uniform vec2 uRes; uniform vec3 uA; uniform vec3 uB; out vec3 vC; out float vX; out float vT; flat out float vI;
void main(){
  float i=float(gl_InstanceID); int k=gl_VertexID/2; float side=float(gl_VertexID&1)*2.-1.; float s=float(k)/${SEG}.;
  vec3 h=h31(i*1.7+uSeed*3.1); vec3 d=starDir(i); float t=uS.x; float life=uQ.x*(.72+.36*h.x); bool rise=uQ.y>.5&&uQ.y<1.5; if(rise) life=uQ.x;
  float th=min(t,life); float ts=max(th-s*uP.w*(.7+.6*h.y),0.); 
  vec2 a=toScreen(pathAt(d,ts)), b=toScreen(pathAt(d,ts+.02));
  vec2 dir=(b-a)*uRes; float L=length(dir); dir=L>1e-4?dir/L:vec2(0,1); vec2 nrm=vec2(-dir.y,dir.x);
  float w=uS.z*(1.-.72*s)*(rise?1.:(1.-.35*smoothstep(.3,1.,t/life))); float cov=min(1.,w/1.1); w=max(w,1.1);
  vec2 q=a+nrm*side*w/uRes; gl_Position=vec4(q*2.-1.,0,1);
  float gone=max(0.,t-life); float fade=(1.-smoothstep(.45,1.,t/life))*1.+exp(-gone*5.)*smoothstep(.45,1.,t/life)*step(life,t)*.0;
  float after=t>life?exp(-(t-life)*4.):1.; fade=max(fade,rise?1.:0.)*after;
  float age=th-ts; float hot=exp(-ts*7.); vec3 c=mix(uA,uB,smoothstep(.18,.75,(ts+age*1.1)/life)); c=mix(c,vec3(1.,.93,.82)*1.6,hot*.75);
  float tw=uQ.w>.0?mix(1.,step(.45,h11(floor(t*22.+h.z*50.)+i)),smoothstep(.55,.9,t/life)*uQ.w):1.;
  vC=c*uS.w*fade*cov*tw*pow(1.-s,1.35)*(s<.001?1.9:1.); vX=side; vT=ts; vI=i;
}`;
const FS_TRAIL = HEAD + `uniform float uSpark; in vec3 vC; in float vX; in float vT; flat in float vI; out vec4 o;
void main(){ float e=1.-vX*vX; float g=mix(1.,.25+1.9*pow(h11(floor(vT*70.)+vI*13.+.5),2.2),uSpark); o=vec4(vC*e*g,1.);}`;

const VS_GLIT = HEAD + VIEW + STAR + `
uniform vec2 uRes; uniform vec3 uB; uniform float uDpr; out vec3 vC;
void main(){
  float j=float(gl_VertexID); vec3 h=h31(j*3.3+uSeed*7.7), g=h31(j*9.1+uSeed); float i=floor(h.x*uQ.z); vec3 d=starDir(i); bool rise=uQ.y>.5&&uQ.y<1.5;
  float te=rise?h.y*uQ.x:(.1+h.y*.75)*uQ.x*.8; float a=uS.x-te; float L=(rise?.35:.5)+g.x*(rise?.5:1.1);
  if(a<0.||a>L){gl_Position=vec4(3,3,0,1);gl_PointSize=0.;vC=vec3(0);return;}
  vec2 p=pathAt(d,te); p+=(g.yz-.5)*.03*sqrt(a)*(rise?.35:1.); p.y-=.030*a*a+.012*a; p.x+=.008*a;
  vec2 q=toScreen(p); gl_Position=vec4(q*2.-1.,0,1); float k=1.-a/L; float fl=.25+.75*step(.4,h11(floor(uS.x*30.)+j));
  gl_PointSize=(1.1+1.5*g.x)*uDpr; vC=uB*uS.w*k*k*fl*1.5;
}`;
const FS_PT = `#version 300 es
precision highp float; in vec3 vC; out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard; o=vec4(vC*(1.-r),1.);}`;

const VS_SMOKE = HEAD + VIEW + `uniform vec4 uK; out vec2 vP; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vP=c; vec2 q=toScreen(uK.xy+c*uK.z); gl_Position=vec4(q*2.-1.,0,1);}`;
const FS_SMOKE = HEAD + `in vec2 vP; uniform vec4 uK; uniform vec3 uL; uniform float uSd; uniform float uAge; out vec4 o;
void main(){ float r=length(vP); vec2 q=vP*1.9+uSd; float n=fbm(q+vec2(uAge*.05,-uAge*.03)+fbm(q*1.7+uAge*.06)*.9); float d=smoothstep(1.,.12,r+(.55-n)*1.15)*uK.w; d*=.35+.9*n; vec3 c=uL*(.55+.9*n)*(1.15-.55*r); o=vec4(c*d,d);}`;

const VS_FULL = `#version 300 es
out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,0,1);}`;

const FS_SCENE = HEAD + VIEW + `
in vec2 v; out vec4 o; uniform float uT,uDef,uCity,uSky,uGlow,uFw,uWave,uWake,uBeam; uniform int uTaps;
uniform sampler2D tCity,tRel,tMask,tBok,tF,tS; uniform vec3 uLL,uLC,uLR; uniform vec4 uLa[6]; uniform vec3 uLb[6];
vec3 dec(vec3 c){ c*=c; return c/(1.06-c); }
float wake(vec2 p){ float n=vn(vec2(floor(p.x*46.),3.))*.34+vn(vec2(floor(p.x*190.),floor(p.y*120.)))*.16; return smoothstep(0.,.10,uWake-p.x-n); }
vec3 sky(vec2 p){
  float y=max(p.y,0.); vec3 c=mix(vec3(.0125,.0045,.0075),vec3(.0022,.0014,.0034),smoothstep(0.,1.15,y));
  float g=exp(-y*3.4); c+=vec3(.062,.0125,.0115)*g*(.55+.45*exp(-p.x*p.x*.9))*uGlow; c+=vec3(.10,.045,.016)*exp(-y*8.)*uGlow*exp(-p.x*p.x*.7);
  float n=fbm(vec2(p.x*1.5+uT*.006,p.y*3.4)+fbm(p*2.2-uT*.004)); float cl=smoothstep(.38,.85,n); c+=vec3(.036,.0100,.0090)*cl*(.25+g)*uGlow*.75;
  vec2 q=p*150.; vec2 id=floor(q); float r=h21(id); if(r>.985){ vec2 f=fract(q)-.5-(h31(r*900.).xy-.5)*.6; float tw=.65+.35*sin(uT*(1.+r*3.)+r*400.); c+=vec3(1.,.9,.8)*exp(-dot(f,f)*42.)*(r-.985)*18.*tw*smoothstep(.22,.8,y)*(1.-cl*.9);}
  for(int i=0;i<6;i++){ vec2 d=(p-uLa[i].xy)/max(uLa[i].z,.05); float q2=dot(d,d); c+=uLb[i]*(.014*exp(-q2*1.6)+.0042/(1.+q2*2.2))*(.55+.9*cl); }
  if(uBeam>.002){ for(int i=0;i<5;i++){ float fi=float(i); vec2 d=p-vec2(-.82+fi*.42,.02); float len=length(d); float an=atan(d.x,max(d.y,.001)); float a0=.42*sin(uT*(.34+.07*fi)+fi*1.9)+(2.-fi)*.09; float w=.030+.018*len; float q3=(an-a0)/w; c+=vec3(1.,.70,.36)*uBeam*.075*exp(-q3*q3)*exp(-len*1.05)*(.55+.9*n)*smoothstep(0.,.10,d.y); } }
  return c*uSky;
}
vec3 above(vec2 p,float lod){
  vec3 c=sky(p); vec2 s=toScreen(p);
  if(s.y<1.&&s.y>-.0&&s.x>-.05&&s.x<1.05){ vec2 sc=clamp(s,.001,.999); vec4 m=texture(tS,sc); c=c*(1.-m.a*.85)+m.rgb; c+=texture(tF,sc).rgb*uFw; }
  vec2 u=vec2(p.x/${PLATE_W.toFixed(3)}+.5,p.y/${PLATE_H.toFixed(3)});
  if(u.y<1.&&u.y>=0.&&u.x>0.&&u.x<1.){
    vec2 t=vec2(u.x,1.-u.y); vec3 L=texture(tRel,t).rgb; L*=L; vec3 lit=(uLL*L.r+uLC*L.g+uLR*L.b);
    if(uDef<.995){ float m=texture(tMask,t).r; vec3 b=dec(textureLod(tCity,t,lod).rgb); float tw=1.; 
      float wk=wake(p); float ed=exp(-pow((uWake-p.x-.12)/.07,2.)); vec3 cc=b*uCity*(wk*(1.+2.2*ed)+.012)+lit; vec3 hz=vec3(.030,.010,.008)*uGlow*exp(-p.y*7.); c=mix(c,mix(c,cc+hz,m),1.-uDef); }
    if(uDef>.005){ vec3 b=dec(texture(tBok,t).rgb); float m=smoothstep(.02,.22,texture(tMask,t,5.).r); c=mix(c,c*(1.-m*.55)+b*uCity*1.15*(wake(p)+.012)+lit*.5,uDef); }
  }
  return c;
}
void main(){
  vec2 p=vec2((v.x-.5)*uAsp/uCam.z+uCam.x,(v.y-${HORIZON})/uCam.z+uCam.y); vec3 c;
  if(p.y>=0.) c=above(p,0.);
  else {
    float d=max(-p.y,1e-4); float z=.055/d; vec2 w=vec2((p.x-uCam.x*.4)*z*9.,z*26.); float fz=clamp(1.-z*.035,.12,1.);
    float t=uT*.55; vec2 g=vec2(fbm(w*vec2(1.,.55)+vec2(t*.6,t*1.3)),fbm(w*vec2(1.3,.6)+vec2(-t*.8,t*1.1)+7.))-.47; g+=.45*(vec2(vn(w*2.7+t*2.1),vn(w*3.1-t*1.7+3.))-.5);
    vec3 acc=vec3(0); float ws=0.; float jit=mix(.5,h21(floor(v*vec2(uAsp,1.)*560.)+fract(uT)*61.),.6);
    for(int i=0;i<uTaps;i++){ float k=(float(i)+jit)/float(uTaps)-.5; float st=exp(k*1.15*uWave+g.y*.85*uWave); vec2 r=vec2(p.x+g.x*(.010+d*.16)*uWave+k*g.y*.01,d*st+.0012); float wt=1.-abs(k)*1.1; acc+=above(r,1.5)*wt; ws+=wt; }
    c=acc/ws; float fr=mix(.34,.86,exp(-d*7.5)); c*=fr*vec3(.94,.9,.92); c+=vec3(.0035,.0016,.0022)*uSky; c*=.82+.36*smoothstep(-.35,.45,g.y);
    c=mix(c,c+vec3(.05,.02,.012)*uGlow*uCity,exp(-d*170.)*.5);
  }
  o=vec4(min(c,vec3(60.)),1.);
}`;
const FS_DOWN = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float first;
vec3 s(vec2 q){ vec3 c=texture(t,q).rgb; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=l/(l+.6); c=min(c,vec3(24.)); } return c; }
void main(){ vec3 c=s(v)*.25; c+=(s(v+px*vec2(1,1))+s(v+px*vec2(-1,1))+s(v+px*vec2(1,-1))+s(v+px*vec2(-1,-1)))*.125; c+=(s(v+px*vec2(2,0))+s(v-px*vec2(2,0))+s(v+px*vec2(0,2))+s(v-px*vec2(0,2)))*.0625; o=vec4(c,1);}`;
const FS_UP = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float k;
void main(){ vec3 c=texture(t,v).rgb*4.; c+=(texture(t,v+vec2(px.x,0)).rgb+texture(t,v-vec2(px.x,0)).rgb+texture(t,v+vec2(0,px.y)).rgb+texture(t,v-vec2(0,px.y)).rgb)*2.; c+=texture(t,v+px).rgb+texture(t,v-px).rgb+texture(t,v+vec2(px.x,-px.y)).rgb+texture(t,v+vec2(-px.x,px.y)).rgb; o=vec4(c/16.*k,1);}`;
const FS_FINAL = HEAD + `in vec2 v; out vec4 o; uniform sampler2D tC,tB; uniform float uExp,uBloom,uT,uVig,uAsp; 
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec3 c=texture(tC,v).rgb+texture(tB,v).rgb*uBloom; vec2 q=(v-.5)*vec2(min(uAsp,1.5),1.); c*=1.-uVig*smoothstep(.25,1.05,length(q)); c*=uExp;
  float l=dot(c,vec3(.25,.6,.15)); c=mix(c,vec3(l)*vec3(1.05,.97,.86),smoothstep(2.5,14.,l)*.6); c=aces(c); c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.16);
  c+=(h21(v*1733.+fract(uT*7.13)*91.)-.5)*.022*(1.-l*.4); o=vec4(c,1.); }`;
const VS_DUST = HEAD + `uniform float uT,uAsp,uDpr,uH; uniform vec4 uCam; out vec3 vC; void main(){ float i=float(gl_VertexID); vec3 h=h31(i*5.17),g=h31(i*2.91+40.); float z=.35+h.z*1.5;
  vec2 p=vec2(fract(h.x+uT*(.0035+.004*g.x)/z-uCam.x*.16/z),fract(h.y+uT*(.006+.006*g.y)/z-uCam.y*.16/z)); p+=.012*vec2(sin(uT*.3*g.z+i),cos(uT*.24*g.x+i*2.)); gl_Position=vec4(p*2.2-1.1,0,1);
  float blur=abs(z-1.)*1.6; float s=(1.6+blur*8.5)*(.6+.8*g.y); gl_PointSize=s*uDpr*uH; float tw=.45+.55*sin(uT*(.5+g.x)+i*9.); vC=mix(vec3(1.,.55,.2),vec3(1.,.8,.5),g.z)*tw/(1.+blur*blur*7.); }`;
const FS_DUST = `#version 300 es
precision highp float; in vec3 vC; uniform float k; out vec4 o; void main(){ float r=length(gl_PointCoord*2.-1.); float a=smoothstep(1.,.72,r)*(.72+.28*smoothstep(.4,.95,r)); o=vec4(vC*a*k,1.);}`;

// Goes through a blob so the pixels stay readable wherever the page is embedded.
export async function picture(url) { const r = await fetch(url); if (!r.ok) throw new Error('image ' + r.status); const u = URL.createObjectURL(await r.blob()), im = new Image(); im.src = u; try { await im.decode(); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } return im; }

// free sparks: position, velocity, birth, life, size, gravity. World space, drawn over everything.
const VS_SPARK = HEAD + VIEW + `layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; uniform float uT,uH; out vec3 vC;
void main(){ float a=uT-aQ.x; if(a<0.||a>aQ.y){ gl_Position=vec4(3,3,0,1); gl_PointSize=0.; vC=vec3(0); return; } float k=a/aQ.y, e=(1.-exp(-2.4*a))/2.4; vec2 p=aP.xy+aP.zw*e; p.y-=.045*a*a*aQ.w; float h=h11(float(gl_VertexID)*1.31); p+=.006*vec2(sin(a*5.+h*40.),cos(a*4.+h*70.))*a; vec2 q=toScreen(p); gl_Position=vec4(q*2.-1.,0,1);
  float tw=.35+.65*step(.35,h11(floor(uT*18.)+h*97.)); float f=(1.-k)*(1.-k*.4)*min(1.,a*22.); gl_PointSize=max(1.5,aQ.z*uH*(1.+.35*(1.-k))); vC=mix(vec3(1.,.90,.70)*1.5,mix(vec3(1.,.52,.15),vec3(1.,.74,.40),h),smoothstep(0.,.35,k))*f*tw*2.4; }`;
const FS_SPARK = `#version 300 es
precision highp float; in vec3 vC; out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p); if(r>1.)discard; float c=exp(-r*r*14.)*1.5+exp(-r*3.2)*.30*(1.-r); float s=(exp(-abs(p.x)*26.)+exp(-abs(p.y)*26.))*.35*(1.-r)*(1.-r); o=vec4(vC*(c+s),1.); }`;
// words made of gold dust: every point knows its place in the lettering
const VS_WORD = HEAD + `layout(location=0) in vec4 aP; uniform float uA,uO,uAsp,uH; uniform vec2 uSrc; uniform float uSwirl; out vec3 vC;
void main(){ vec3 h=h31(float(gl_VertexID)*.77+aP.z), g=h31(float(gl_VertexID)*2.3+5.); float dl=aP.w*.55+h.x*.35; float t=clamp((uA-dl)/(.75+.5*h.y),0.,1.); float e=1.-pow(1.-t,3.); vec2 tg=aP.xy; vec2 s=uSrc+(g.xy-.5)*vec2(.10/uAsp,.10); vec2 p=mix(s,tg,e); float an=(1.-e)*e*4.; p+=uSwirl*an*vec2(sin(h.z*6.3+t*5.),cos(h.y*6.3+t*4.))*vec2(1./uAsp,1.)*.16; p+=.0011*vec2(sin(uA*2.+h.x*40.)/uAsp,cos(uA*2.3+h.y*40.))*e;
  float off=max(0.,uO-aP.w*.4-h.z*.3); p+=vec2((.10+.22*g.x)/uAsp,(.05+.20*g.y))*off*off*1.6+vec2(sin(off*5.+h.x*9.)/uAsp,cos(off*4.+h.y*9.))*.02*off; gl_Position=vec4(p*2.-1.,0,1);
  float tw=.45+.55*pow(.5+.5*sin(uA*(3.+6.*h.x)+h.y*50.),2.); float vis=smoothstep(0.,.08,t)*exp(-off*2.6); gl_PointSize=max(1.4,(1.5+2.0*h.z*h.z)*uH); vC=mix(vec3(1.,.50,.14),vec3(1.,.84,.55),h.x)*vis*tw*(1.1+1.8*(1.-e)); }`;
const VS_LAN = HEAD + VIEW + `uniform float uT,uAmt,uNear; out vec2 vP; out float vF; void main(){ float i=float(gl_InstanceID)+uNear*50.; vec3 h=h31(i*7.13+2.),g=h31(i*3.71+9.); vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float sz=uNear>.5?.040+.030*h.z:.008+.016*h.z*h.z; float sp=sz*(.62+.3*g.x)+(uNear>.5?.012:.030); float a=uT-g.y*(uNear>.5?13.:7.)-(uNear>.5?2.:0.); vP=c; if(a<0.){ gl_Position=vec4(3,3,0,1); vF=0.; return; } float y=-.05+a*sp; float x=(h.x-.5)*2.5+.03*sin(a*.35+h.y*9.)+a*.004; if(uNear>.5) x=sign(h.x-.5)*(.42+.55*abs(h.x-.5)*2.)*uCam.w+.03*sin(a*.3+h.y*9.)+uCam.x; float r=.10*sin(a*.8+h.z*20.); mat2 R=mat2(cos(r),sin(r),-sin(r),cos(r)); vec2 q=toScreen(vec2(x,y)+R*(c*vec2(.8,1.)*sz)); gl_Position=vec4(q*2.-1.,0,1); vF=uAmt*(.80+.20*sin(a*7.+h.x*30.)*sin(a*3.1))*smoothstep(1.9,1.2,y)*smoothstep(0.,1.2,a); }`;
const FS_LAN = `#version 300 es
precision highp float; in vec2 vP; in float vF; uniform sampler2D t; uniform float uNear; out vec4 o; void main(){ vec4 c=texture(t,vP*vec2(.5,-.5)+.5); c.rgb*=c.rgb; o=vec4(c.rgb*c.a*vF*(uNear>.5?1.15:1.9),c.a*vF); }`;

export const COLORS = {
  gold: [1, .50, .13], champagne: [1, .72, .38], white: [1, .90, .76], burgundy: [.95, .05, .085], ember: [1, .26, .045], amber: [1, .38, .07],
};
const TYPES = {
  peony:   { n: 210, R: .20, drag: 2.1, g: .050, trail: .22, life: 2.1, w: 1.5, i: 2.0, spark: .15, glit: 0,   twinkle: .4 },
  chrys:   { n: 190, R: .24, drag: 1.7, g: .060, trail: .75, life: 2.7, w: 1.25, i: 1.25, spark: .75, glit: 260, twinkle: .3 },
  willow:  { n: 130, R: .25, drag: 1.25, g: .098, trail: 1.55, life: 4.4, w: 1.15, i: .95, spark: 1, glit: 620, twinkle: 0 },
  kamuro:  { n: 220, R: .31, drag: 1.45, g: .080, trail: 1.9, life: 4.8, w: 1.05, i: .8, spark: 1, glit: 800, twinkle: .8 },
  palm:    { n: 15,  R: .27, drag: 1.3, g: .115, trail: 1.1, life: 2.9, w: 3.0, i: 2.0, spark: .9, glit: 360, twinkle: 0, mode: 3 },
  ring:    { n: 64,  R: .19, drag: 2.0, g: .045, trail: .28, life: 1.9, w: 1.8, i: 2.1, spark: .1, glit: 0,   twinkle: 0, mode: 2 },
  dud:     { n: 16,  R: .045, drag: 2.6, g: .20, trail: .16, life: 1.0, w: 1.1, i: .9, spark: 1, glit: 60, twinkle: 0 },
  crackle: { n: 120, R: .18, drag: 2.4, g: .050, trail: .30, life: 1.7, w: 1.2, i: 1.4, spark: .6, glit: 900, twinkle: 1 },
};
const PALETTES = [['white', 'gold'], ['champagne', 'gold'], ['gold', 'ember'], ['champagne', 'amber'], ['burgundy', 'ember'], ['white', 'champagne'], ['gold', 'burgundy']];
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

export class Engine {
  constructor(canvas, { base = '', reduced = false, small = false } = {}) {
    this.cv = canvas; this.reduced = reduced; this.small = small; this.time = 0; this.shells = []; this.smoke = []; this.queue = [];
    this.mode = 'off'; this.nextAuto = 0; this.onBurst = null; this.running = false; this.quality = 1; this.slow = 0; this.maxShells = small ? 8 : 13;
    // look = what we ease toward, cur = what is on screen
    this.look = { x: 0, y: 0, z: 1, def: 1, city: 1, sky: 1, glow: 1, fw: 1, exp: 0, dust: 1, vig: .75, bloom: .55, wake: 9, beam: 0 };
    this.cur = { ...this.look }; this.rate = {}; this.base = base;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('webgl2');
    this.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); this.load(); });
    this.init();
  }
  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  init() {
    const gl = this.gl; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.P = { trail: this.prog(VS_TRAIL, FS_TRAIL), glit: this.prog(VS_GLIT, FS_PT), smoke: this.prog(VS_SMOKE, FS_SMOKE), scene: this.prog(VS_FULL, FS_SCENE), down: this.prog(VS_FULL, FS_DOWN), up: this.prog(VS_FULL, FS_UP), final: this.prog(VS_FULL, FS_FINAL), dust: this.prog(VS_DUST, FS_DUST), spark: this.prog(VS_SPARK, FS_SPARK), word: this.prog(VS_WORD, FS_SPARK), lan: this.prog(VS_LAN, FS_LAN) };
    this.initSparks();
    this.tex = {}; for (const k of ['city', 'relight', 'mask', 'bokeh', 'lantern']) this.tex[k] = this.blank(); this.rt = null; this.resize(true);
  }
  blank() { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); return t; }
  async load() {
    const gl = this.gl, sfx = this.small ? '-m' : '';
    await Promise.all(Object.entries({ city: `city${sfx}.webp`, relight: 'relight.webp', mask: `mask${sfx}.webp`, bokeh: 'bokeh.webp', lantern: 'lantern.webp' }).map(async ([k, f]) => {
      const im = await picture(`${this.base}img/${f}`);
      gl.bindTexture(gl.TEXTURE_2D, this.tex[k]); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }));
    this.ready = true;
  }
  target(w, h) {
    const gl = this.gl, t = gl.createTexture(); w = Math.max(1, w | 0); h = Math.max(1, h | 0); gl.bindTexture(gl.TEXTURE_2D, t);
    if (this.half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h };
  }
  resize(force) {
    const cw = this.cv.clientWidth || innerWidth, ch = this.cv.clientHeight || innerHeight; const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let s = dpr; const cap = (this.small ? 1.15e6 : 2.3e6) * this.quality; if (cw * ch * s * s > cap) s = Math.sqrt(cap / (cw * ch));
    const w = Math.max(2, Math.round(cw * s)), h = Math.max(2, Math.round(ch * s)); if (!force && w === this.cv.width && h === this.cv.height) return;
    this.cv.width = w; this.cv.height = h; this.asp = w / h; this.px = h / 900; const gl = this.gl;
    if (this.rt) for (const r of [this.rt.F, this.rt.S, this.rt.C, ...this.rt.B]) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); }
    const B = []; let bw = w, bh = h; for (let i = 0; i < 6; i++) { bw /= 2; bh /= 2; B.push(this.target(bw, bh)); }
    this.rt = { F: this.target(w, h), S: this.target(w / 4, h / 4), C: this.target(w, h), B };
  }
  baseZoom() { return Math.max(Math.min(1, Math.max(.6, this.asp / 1.3)), this.asp / (PLATE_W - .12)); }
  // --- sparks, words, lanterns, the guiding light -----------------------------------------------
  initSparks() { const gl = this.gl, N = this.SN = this.small ? 1500 : 3000; this.sd = new Float32Array(N * 8); this.si = 0; this.sb = gl.createBuffer(); this.sv = gl.createVertexArray(); gl.bindVertexArray(this.sv); gl.bindBuffer(gl.ARRAY_BUFFER, this.sb); gl.bufferData(gl.ARRAY_BUFFER, this.sd.byteLength, gl.DYNAMIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } gl.bindVertexArray(this.vao); this.words = []; this.dirty = false; this.lan = { on: 0, amt: 0, t: 0 }; }
  spark(x, y, n = 1, { v = .06, vx = 0, vy = 0, life = 1.2, size = 5, g = 1, r = 0 } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()), j = this.si++ % this.SN * 8; this.sd.set([x + (Math.random() - .5) * r, y + (Math.random() - .5) * r, vx + Math.cos(a) * v * q, vy + Math.sin(a) * v * q, this.time, life * (.45 + Math.random()), size * (.4 + Math.random() * 1.1), g], j); } this.dirty = true; }
  toWorld(px, py) { const Z = this.cam ? this.cam[2] : 1, W = this.cv.clientWidth || innerWidth, H = this.cv.clientHeight || innerHeight; return [(px / W - .5) * this.asp / Z + (this.cam ? this.cam[0] : 0), ((1 - py / H) - HORIZON) / Z + (this.cam ? this.cam[1] : 0)]; }
  // Reads where the browser really placed each word, so the dust lands exactly on the type.
  word(node, { src = [.5, .3], swirl = 1 } = {}) {
    if (this.reduced) return null; const W = innerWidth, H = innerHeight, k = Math.min(1, 900 / Math.max(W, H)), cv = document.createElement('canvas'); cv.width = W * k; cv.height = H * k; const c = cv.getContext('2d', { willReadFrequently: true }); c.scale(k, k); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; const rg = document.createRange(), tw = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) { const n = tw.currentNode, st = getComputedStyle(n.parentElement); c.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; if ('letterSpacing' in c) c.letterSpacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing; for (const m of n.data.matchAll(/\S+/g)) { rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const b = rg.getClientRects()[0]; if (!b) continue; const q = c.measureText(m[0]); c.save(); c.translate(b.left, b.top + (b.height - q.fontBoundingBoxAscent - q.fontBoundingBoxDescent) / 2 + q.fontBoundingBoxAscent); c.scale(b.width / Math.max(1, q.width), 1); c.fillText(m[0], 0, 0); c.restore(); } }
    const d = c.getImageData(0, 0, cv.width, cv.height).data, pts = []; let x0 = 1e9, x1 = 0; for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 110) { pts.push(x, y); if (x < x0) x0 = x; if (x > x1) x1 = x; } const T = pts.length / 2; if (!T) return null;
    const N = Math.min(this.small ? 2600 : 5200, Math.round(T * .55)), f = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const j = (Math.random() * T | 0) * 2, x = pts[j] + Math.random(), y = pts[j + 1] + Math.random(); f.set([x / cv.width, 1 - y / cv.height, Math.random() * 90, (x - x0) / Math.max(1, x1 - x0)], i * 4); }
    const gl = this.gl, va = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(this.vao); const w = { va, b, N, t0: this.time, off: 0, src, swirl }; this.words.push(w); return w;
  }
  scatter(w) { if (w && !w.off) w.off = this.time; }
  lanterns(on) { if (on && !this.lan.on) this.lan.t = this.time; this.lan.on = on ? 1 : 0; }
  // The spark that leads the visitor through the film. path(t, k) gives a world position.
  guide(path, seconds) { this.lead = { path, t0: this.time, T: seconds }; }
  tap(px, py) { const [x, y] = this.toWorld(px, py); if (y < .06) return false; const n = this.time; this.taps = (this.taps || []).filter(q => n - q < 1.2); if (this.taps.length > 2) return false; this.taps.push(n); this.launch({ x: (x - this.cur.x) / this.halfWidth(), y, rise: .5, size: rnd(.5, .8), colors: pick(PALETTES), type: pick(['chrys', 'peony', 'ring', 'crackle', 'palm']), free: true }); return true; }
  // --- choreography -------------------------------------------------------------------------
  to(look, seconds = 3) { for (const k in look) { this.look[k] = look[k]; this.rate[k] = 3.2 / Math.max(.05, seconds); } }
  snap(look) { Object.assign(this.look, look); Object.assign(this.cur, look); }
  halfWidth() { return Math.min(1.12, this.asp / this.cur.z / this.baseZoom() / 2); }
  launch(o = {}) {
    if (this.shells.length > this.maxShells * 2) return; const type = o.type || pick(['peony', 'chrys', 'chrys', 'willow', 'kamuro', 'palm', 'ring', 'crackle', 'peony']);
    const T = TYPES[type]; let size = (o.size ?? rnd(.62, 1.05)) * (this.asp < 1 ? .92 : 1), hw = this.halfWidth();
    const side = this.clearing && !o.free && this.asp > 1, ox = side ? (Math.random() < .5 ? -1 : 1) * rnd(.6, .95) : rnd(-.8, .8); if (side && o.x !== undefined && Math.abs(o.x) < .55) o = { ...o, x: ox };
    const x = this.cur.x + (o.x ?? ox) * hw, low = this.clearing && !o.free && this.asp <= 1, y = low ? rnd(.40, .60) : o.y ?? rnd(.5, .78) / (this.asp < 1 ? .82 : 1); if (low) size *= .72; const [a, b] = (o.colors || pick(PALETTES)).map(c => COLORS[c]);
    const rise = o.instant ? 0 : o.rise || rnd(.95, 1.35); const t = this.time + (o.delay || 0);
    if (rise) this.shells.push({ kind: 'rise', t0: t, x, y, fx: x + rnd(-.05, .05), life: rise, seed: rnd(1, 90), size, wob: o.wob, whistle: o.whistle });
    this.shells.push({ kind: 'burst', type, T, t0: t + rise, x, y, size, a, b, seed: rnd(1, 90), n: Math.round(T.n * (this.small ? .72 : 1) * (.75 + .25 * this.quality)), life: T.life * rnd(.9, 1.1), light: (type === 'dud' ? .1 : 1) * size * (type === 'willow' || type === 'kamuro' ? 1.0 : 1.15), fired: false });
  }
  salvo(k = 6) {
    const xs = [-.78, -.42, -.1, .24, .55, .85]; this.launch({ type: 'kamuro', x: rnd(-.2, .2), y: .78, size: 1.2, colors: ['champagne', 'gold'] });
    for (let i = 0; i < k; i++) this.launch({ x: xs[i % 6] + rnd(-.1, .1), delay: .25 + i * .24 + rnd(0, .15), size: rnd(.7, 1.1) });
  }
  fan() { for (let i = 0; i < 5; i++) this.launch({ type: 'willow', x: (i - 2) * .38, y: .56 + .08 * (2 - Math.abs(i - 2)), delay: Math.abs(i - 2) * .16, size: .9, colors: ['champagne', 'gold'] }); }
  show(mode) { this.mode = mode; this.nextAuto = this.time + .2; }
  clear() { this.shells = []; this.smoke = []; this.mode = 'off'; for (const w of this.words || []) this.scatter(w); }
  auto() {
    if (this.mode === 'off' || this.time < this.nextAuto) return; const r = this.reduced ? 2.4 : 1;
    if (this.mode === 'distant') { this.launch({ size: rnd(.26, .42), y: rnd(.42, .56), type: pick(['peony', 'chrys', 'willow']) }); this.nextAuto = this.time + rnd(1.8, 3.6) * r; }
    else if (this.mode === 'sustain') { this.launch({ size: rnd(.6, .95) }); if (Math.random() < .3 && !this.reduced) this.launch({ delay: .3 }); this.nextAuto = this.time + rnd(1.5, 2.8) * r; }
    else if (this.mode === 'grand') { const k = this.reduced ? 0 : Math.random(); if (k > .86) this.fan(); else if (k > .72) this.salvo(4); else { this.launch(); if (k > .3) this.launch({ delay: rnd(.1, .5) }); } this.nextAuto = this.time + rnd(.9, 1.7) * r; }
  }
  // --- frame --------------------------------------------------------------------------------
  start() { if (this.running) return; this.running = true; this.last = performance.now(); const f = n => { if (!this.running) return; const raw = (n - this.last) / 1000; this.last = n; this.adapt(raw); if (!this.lost) this.frame(Math.min(raw, .05)); requestAnimationFrame(f); }; requestAnimationFrame(f); }
  adapt(dt) {
    if (dt > .25 || this.fixed) return; this.avg = (this.avg || .016) * .95 + dt * .05; this.since = (this.since || 0) + dt;
    if (this.since > 2.5) { if (this.avg > .026 && this.quality > .3) { this.quality = Math.max(.3, this.quality * .75); this.resize(); this.since = 0; } else if (this.avg < .0175 && this.quality < 1) { this.quality = Math.min(1, this.quality * 1.1); this.resize(); this.since = -6; } else this.since = 1.5; }
  }
  frame(dt) {
    const gl = this.gl, t = this.time += dt, c = this.cur, rt = this.rt, W = this.cv.width, H = this.cv.height;
    for (const k in this.look) c[k] += (this.look[k] - c[k]) * (1 - Math.exp(-dt * (this.rate[k] || 1.4)));
    this.auto();
    this.lan.amt += (this.lan.on - this.lan.amt) * (1 - Math.exp(-dt * .8));
    const sway = this.reduced ? 0 : 1, zoom = c.z * this.baseZoom(), lim = Math.max(0, PLATE_W / 2 - .01 - this.asp / zoom / 2), cam = [Math.max(-lim, Math.min(lim, c.x + sway * .018 * Math.sin(t * .11))), c.y + sway * .007 * Math.sin(t * .17 + 1), zoom, Math.min(1, this.asp)]; this.cam = cam;
    const wind = .012; const LL = [0, 0, 0], LC = [0, 0, 0], LR = [0, 0, 0], glows = [];
    for (const s of this.shells) {
      const a = t - s.t0; if (a >= 0 && s.kind === 'rise' && !s.fired) { s.fired = true; this.onRise && this.onRise(s); } if (s.kind !== 'burst' || a < 0) continue;
      if (!s.fired) { s.fired = true; this.onBurst && this.onBurst(s); if (this.smoke.length < (this.small ? 12 : 22)) this.smoke.push({ x: s.x, y: s.y, r: s.T.R * s.size, t0: t, seed: rnd(0, 60), k: rnd(.8, 1.1) }); }
      const I = s.light * ((this.reduced ? .5 : 2.0) * Math.exp(-a * 8) + 1.15 * Math.exp(-a / (s.life * .30))) * Math.min(1, a * 30);
      const m = Math.min(1, a / s.life * 1.6), col = [0, 1, 2].map(i => (s.a[i] * (1 - m) + s.b[i] * m) * I); const x = Math.max(-1, Math.min(1, s.x / .9));
      const wl = Math.max(0, -x), wr = Math.max(0, x), wc = 1 - Math.abs(x); for (let i = 0; i < 3; i++) { LL[i] += col[i] * (wl + .15); LC[i] += col[i] * (wc + .15); LR[i] += col[i] * (wr + .15); }
      glows.push({ x: s.x, y: s.y, r: s.T.R * s.size * 2.6, col, I });
    }
    if (this.lead) { const L = this.lead, a = t - L.t0; if (a > L.T) this.lead = null; else { const [x, y] = L.path(a, a / L.T), a2 = Math.max(0, a - .03), [x2, y2] = L.path(a2, a2 / L.T), n = this.small ? 5 : 9; for (let i = 0; i < n; i++) { const k = i / n; this.spark(x + (x2 - x) * k, y + (y2 - y) * k, 1, { v: .035, vx: (x - x2) * 3, vy: (y - y2) * 3, life: 1.5, size: 5.5, g: .9, r: .006 }); } this.spark(x, y, 2, { v: .004, life: .10, size: 46, g: 0 }); const I = .55, q = Math.max(-1, Math.min(1, x / .9)), col = [I, I * .62, I * .26]; for (let i = 0; i < 3; i++) { LL[i] += col[i] * Math.max(0, -q); LC[i] += col[i] * (1 - Math.abs(q)); LR[i] += col[i] * Math.max(0, q); } glows.push({ x, y, r: .16, col: col.map(v => v * 2.2), I: 2 }); } }
    this.shells = this.shells.filter(s => t - s.t0 < (s.kind === 'rise' ? s.life + .8 : s.life * 1.3 + 1)); this.smoke = this.smoke.filter(s => t - s.t0 < 9);
    glows.sort((a, b) => b.I - a.I); gl.bindVertexArray(this.vao); gl.disable(gl.DEPTH_TEST);
    // fireworks
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.F.f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const set = (P, s, a) => {
      const u = P.u, r = s.kind === 'rise', T = s.T || {}; gl.uniform4f(u.uCam, ...cam); gl.uniform1f(u.uAsp, this.asp); gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uO, s.x, s.y); gl.uniform1f(u.uSeed, s.seed); u.uFrom && gl.uniform2f(u.uFrom, s.fx || 0, .02);
      gl.uniform4f(u.uP, r ? 0 : T.R * s.size, r ? 1 : T.drag, r ? 0 : T.g * s.size, r ? .34 : T.trail); gl.uniform4f(u.uQ, s.life, r ? 1 : (T.mode || 0), r ? 1 : s.n, r ? 0 : T.twinkle);
      gl.uniform4f(u.uS, a, r ? (s.wob || .0018) : .12, (r ? 1.5 : T.w) * this.px * (r ? 1 : .7 + .4 * s.size), r ? 1.9 : T.i);
    };
    gl.useProgram(this.P.trail.p);
    for (const s of this.shells) { const a = t - s.t0; if (a < 0) continue; const u = this.P.trail.u, r = s.kind === 'rise'; set(this.P.trail, s, a); gl.uniform3f(u.uA, ...(r ? COLORS.champagne : s.a)); gl.uniform3f(u.uB, ...(r ? COLORS.gold : s.b)); gl.uniform1f(u.uSpark, r ? .9 : s.T.spark); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, r ? 1 : s.n); }
    gl.useProgram(this.P.glit.p);
    for (const s of this.shells) { const a = t - s.t0, r = s.kind === 'rise', n = r ? 34 : s.T.glit * (this.small ? .6 : 1) * this.quality; if (a < 0 || !n) continue; const u = this.P.glit.u; set(this.P.glit, s, a); gl.uniform3f(u.uB, ...(r ? COLORS.gold : COLORS.champagne)); gl.uniform1f(u.uDpr, Math.max(1, this.px * 1.15)); gl.drawArrays(gl.POINTS, 0, n | 0); }
    const lan = near => { const u = this.P.lan.u; gl.useProgram(this.P.lan.p); gl.uniform4f(u.uCam, ...cam); gl.uniform1f(u.uAsp, this.asp); gl.uniform1f(u.uT, t - this.lan.t); gl.uniform1f(u.uAmt, this.lan.amt); gl.uniform1f(u.uNear, near); gl.uniform1i(u.t, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.lantern); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, near ? (this.small ? 5 : 8) : (this.small ? 30 : 60)); };
    if (this.lan.amt > .01) lan(0);
    // smoke
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.S.f); gl.viewport(0, 0, rt.S.w, rt.S.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(this.P.smoke.p);
    for (const m of this.smoke) {
      const a = t - m.t0, u = this.P.smoke.u, k = Math.min(1, a / .9), den = .34 * m.k * k * Math.pow(1 - a / 9, 1.6), x = m.x + wind * a * 1.6, y = m.y - .012 * a, L = [.012, .0055, .0045];
      for (const g of glows) { const d = ((g.x - x) ** 2 + (g.y - y) ** 2) / (.05 + g.r * g.r * .55), f = .085 / (1 + d * 2.6); for (let i = 0; i < 3; i++) L[i] += g.col[i] * f; }
      gl.uniform4f(u.uCam, ...cam); gl.uniform1f(u.uAsp, this.asp); gl.uniform4f(u.uK, x, y, m.r * (.75 + 1.0 * (1 - Math.exp(-a * .7))), den); gl.uniform3f(u.uL, ...L); gl.uniform1f(u.uSd, m.seed); gl.uniform1f(u.uAge, a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // scene
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.C.f); gl.viewport(0, 0, W, H); const S = this.P.scene, u = S.u; gl.useProgram(S.p);
    [['tCity', this.tex.city], ['tRel', this.tex.relight], ['tMask', this.tex.mask], ['tBok', this.tex.bokeh], ['tF', rt.F.t], ['tS', rt.S.t]].forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[n], i); });
    gl.uniform4f(u.uCam, ...cam); gl.uniform1f(u.uAsp, this.asp); gl.uniform1f(u.uT, t); gl.uniform1f(u.uDef, c.def); gl.uniform1f(u.uCity, c.city); gl.uniform1f(u.uSky, c.sky); gl.uniform1f(u.uGlow, c.glow); gl.uniform1f(u.uFw, c.fw); gl.uniform1f(u.uWave, 1); gl.uniform1f(u.uWake, c.wake); gl.uniform1f(u.uBeam, this.reduced ? c.beam * .5 : c.beam); gl.uniform1i(u.uTaps, this.small || this.quality < .7 ? 3 : 5);
    const ks = .11 * c.fw; gl.uniform3f(u.uLL, ...LL.map(v => v * ks)); gl.uniform3f(u.uLC, ...LC.map(v => v * ks)); gl.uniform3f(u.uLR, ...LR.map(v => v * ks));
    const la = new Float32Array(24), lb = new Float32Array(18); glows.slice(0, 6).forEach((g, i) => { la.set([g.x, g.y, g.r, 0], i * 4); lb.set(g.col.map(v => v * c.fw), i * 3); }); gl.uniform4fv(u.uLa, la); gl.uniform3fv(u.uLb, lb); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
    if (c.dust > .01) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const D = this.P.dust; gl.useProgram(D.p); gl.uniform1f(D.u.uT, this.reduced ? t * .3 : t); gl.uniform4f(D.u.uCam, ...cam); gl.uniform1f(D.u.uDpr, 1); gl.uniform1f(D.u.uH, this.px); gl.uniform1f(D.u.k, .34 * c.dust); gl.drawArrays(gl.POINTS, 0, this.small ? 46 : 80); gl.disable(gl.BLEND); }
    gl.enable(gl.BLEND);
    if (this.lan.amt > .01) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); lan(1); }
    gl.blendFunc(gl.ONE, gl.ONE);
    if (this.dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, this.sb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.sd); this.dirty = false; }
    { const K = this.P.spark; gl.useProgram(K.p); gl.bindVertexArray(this.sv); gl.uniform4f(K.u.uCam, ...cam); gl.uniform1f(K.u.uAsp, this.asp); gl.uniform1f(K.u.uT, t); gl.uniform1f(K.u.uH, this.px * 1.15); gl.drawArrays(gl.POINTS, 0, this.SN); }
    if (this.words.length) { const K = this.P.word; gl.useProgram(K.p); for (const w of this.words) { gl.bindVertexArray(w.va); gl.uniform1f(K.u.uA, t - w.t0); gl.uniform1f(K.u.uO, w.off ? t - w.off : 0); gl.uniform1f(K.u.uAsp, this.asp); gl.uniform1f(K.u.uH, Math.max(.9, this.px * 1.25)); gl.uniform2f(K.u.uSrc, ...w.src); gl.uniform1f(K.u.uSwirl, w.swirl); gl.drawArrays(gl.POINTS, 0, w.N); } this.words = this.words.filter(w => { const dead = w.off && t - w.off > 2.6; if (dead) { gl.deleteBuffer(w.b); gl.deleteVertexArray(w.va); } return !dead; }); }
    gl.bindVertexArray(this.vao); gl.disable(gl.BLEND);
    // bloom
    const full = (P, src, dst, fn) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : H); gl.useProgram(P.p); gl.bindTexture(gl.TEXTURE_2D, src.t); fn(P.u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    let src = rt.C; rt.B.forEach((b, i) => { full(this.P.down, src, b, q => { gl.uniform1i(q.t, 0); gl.uniform2f(q.px, 1 / src.w, 1 / src.h); gl.uniform1f(q.first, i ? 0 : 1); }); src = b; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = rt.B.length - 1; i > 0; i--) full(this.P.up, rt.B[i], rt.B[i - 1], q => { gl.uniform1i(q.t, 0); gl.uniform2f(q.px, 1 / rt.B[i].w, 1 / rt.B[i].h); gl.uniform1f(q.k, .82); }); gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, rt.B[0].t); gl.activeTexture(gl.TEXTURE0);
    full(this.P.final, rt.C, null, q => { gl.uniform1i(q.tC, 0); gl.uniform1i(q.tB, 1); gl.uniform1f(q.uExp, c.exp); gl.uniform1f(q.uBloom, c.bloom * .30); gl.uniform1f(q.uT, t % 100); gl.uniform1f(q.uVig, c.vig); gl.uniform1f(q.uAsp, this.asp); });
  }
}
