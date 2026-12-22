// GLSL for the two live scenes. Plain WebGL 1, no libraries.
// STAGE: scene 01 (the creature's eye) and scene 02 (the universe inside its reflection) in one shader,
// so the dive into the pupil is one continuous camera move.
// DIRECTOR: scene 04, a cloaked figure before a doorway, four worlds that dissolve into each other.

export const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const COMMON = `
precision highp float;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
float fbm3(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*n2(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
float ridge(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){float n=1.-abs(n2(p)*2.-1.);s+=a*n*n;p=p*2.1+vec2(3.1,1.7);a*=.5;}return s;}
`;

export const STAGE = COMMON + `
uniform vec2 R;uniform float T,OPEN,Z,GRADE,AWAKE,CAM,LA,Q;uniform vec2 M;

vec2 vor(vec2 p,float per){vec2 i=floor(p),f=fract(p);float d1=8.,d2=8.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y));
    vec2 c=i+g;c.x=mod(c.x,per);
    vec2 o=vec2(h21(c),h21(c+17.1));vec2 r=g+o*.85-f;float d=dot(r,r);
    if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;}}
  return vec2(sqrt(d1),sqrt(d2));}

// The world reflected in the eye: dusk sky, three mountain ranges, a waterfall, a flying creature.
vec3 universe(vec2 u,float t,float cam){
  float y=u.y;
  vec3 zen=vec3(.03,.04,.10),hor=vec3(.93,.58,.33);
  vec3 col=mix(hor,zen,smoothstep(-.06,.52,y));
  vec2 sun=vec2(.30-cam*.04,.05);float d=length(u-sun);
  col+=vec3(1.,.72,.42)*(exp(-d*6.5)*.55+smoothstep(.034,.028,d)*1.1);
  float st=h21(floor(u*vec2(260.,260.)));col+=step(.996,st)*smoothstep(.28,.5,y)*.7;
  float c=fbm(vec2(u.x*2.1+cam*.05+t*.006,y*6.5));
  float band=smoothstep(.10,.26,y)*smoothstep(.56,.30,y);
  vec3 cc=mix(vec3(.20,.16,.24),vec3(1.,.70,.48),exp(-d*2.2)*.9);
  col=mix(col,cc,smoothstep(.48,.78,c)*band*.85);
  col+=vec3(1.,.66,.4)*.07*smoothstep(.45,0.,d)*n2(vec2(atan(u.y-sun.y,u.x-sun.x)*14.,t*.15));
  // far range
  float x1=u.x+cam*.05;float h1=-.02+.15*ridge(vec2(x1*1.5,1.3));
  vec3 L1=mix(hor*.62,vec3(.36,.30,.40),.55);
  col=mix(col,L1,smoothstep(h1+.003,h1-.003,y)*.92);
  // middle range with the waterfall
  float x2=u.x+cam*.13;float h2=-.12+.20*ridge(vec2(x2*2.3+5.,3.1));
  float m2=smoothstep(h2+.003,h2-.003,y);
  vec3 L2=mix(vec3(.10,.09,.12),vec3(.2,.16,.2),fbm3(vec2(x2*14.,y*10.)))+vec3(1.,.68,.42)*.18*smoothstep(.007,0.,h2-y);
  col=mix(col,L2,m2);
  float wx=x2+.21+.0015*sin(y*40.);float wtop=-.12+.20*ridge(vec2(-.21*2.3+5.,3.1));
  float wf=smoothstep(.011,.002,abs(wx))*step(-.29,y)*m2*smoothstep(wtop+.01,wtop-.04,y);
  float streak=n2(vec2(wx*140.,y*9.+t*2.4));
  col+=wf*(.25+.6*streak)*vec3(.86,.9,1.)*.7;
  col+=vec3(.8,.82,.9)*.35*exp(-length(vec2(wx*4.,(y+.27)*8.)));
  // flying creature
  float fx=fract(t*.022+.15)*2.6-1.3;vec2 fp=vec2(fx,.17+.035*sin(t*.4+fx*2.));
  vec2 q=(u-fp)/.022;float flap=sin(t*4.2)*.8;
  float body=smoothstep(1.,.8,length(q*vec2(.8,3.4)))+smoothstep(1.,.7,length((q-vec2(1.15,.18))*vec2(2.6,3.4)));
  float span=abs(q.x+.1);float wing=step(span,2.9)*smoothstep(.2,0.,abs(q.y-flap*span*.5+span*span*.06)-(1.-span/2.9)*.34*(1.-.5*step(q.x,0.)));
  float tail=step(-2.2,q.x)*step(q.x,-.6)*smoothstep(.12,0.,abs(q.y+.05*sin(q.x*3.+t*2.)))*.8;
  col=mix(col,vec3(.07,.05,.09),clamp(body+wing+tail,0.,1.)*.9*smoothstep(-.06,.05,y));
  // foreground ridge
  float x3=u.x+cam*.32;float h3=-.33+.12*ridge(vec2(x3*3.4+9.,7.));
  vec3 L3=vec3(.025,.02,.03)+vec3(1.,.66,.4)*.2*smoothstep(.006,0.,h3-y);
  col=mix(col,L3,smoothstep(h3+.003,h3-.003,y));
  col=mix(col,vec3(.62,.5,.55),.22*exp(-abs(y+.2-.02*sin(u.x*3.+t*.05))*11.)*(1.-smoothstep(h3+.01,h3-.01,y))); // valley haze
  return col;
}

void main(){
  vec2 uv0=(gl_FragCoord.xy-.5*R)/R.y;
  float asp=R.x/R.y;float fit=clamp(asp/1.45,.5,1.)*(asp>1.?.84:1.);
  float ez=smoothstep(0.,1.,Z);float zs=exp(ez*ez*4.6);
  vec2 EP=asp>1.?vec2(.3*min(asp/1.6,1.),.07):vec2(0.,.17);
  vec2 uv=uv0-EP*(1.-ez);
  vec2 p=uv/fit;p*=1.+.007*sin(T*.85);p/=zs;
  vec2 io=M*vec2(.045,.022)*(1.-ez);
  float open=OPEN*AWAKE;
  vec2 L=vec2(cos(LA),sin(LA));

  // lids
  float W=.74,H=.34;float tilt=p.x*.07;float yy=p.y-tilt;
  float xn=clamp(p.x/W,-1.,1.);float sh=pow(max(1.-xn*xn,0.),.72);
  float y0=-.12*H*sh;
  float yU=mix(y0,H*sh,open);float yL=mix(y0,-.62*H*sh,min(open*1.5,1.));
  float inEye=step(abs(p.x),W)*smoothstep(-.003,.003,yU-yy)*smoothstep(-.003,.003,yy-yL);
  float lidD=min(yU-yy,yy-yL);
  float dEye=abs(p.x)>W?length(vec2(abs(p.x)-W,yy-y0)):max(yy-yU,yL-yy);

  vec3 col;
  // skin: obsidian scales with bronze edges, lit by the light direction
  {float PER=46.;vec2 pe=p*vec2(.62,1.);
   vec2 sp=vec2((atan(pe.y,pe.x)/6.2832+.5)*PER,log(length(pe)+.02)*8.5);
   sp.x+=sin(sp.y*.7)*.6;
   vec2 v1=vor(sp,PER);float e=.04;
   float hx=vor(sp+vec2(e,0.),PER).x,hy=vor(sp+vec2(0.,e),PER).x;
   vec2 g=vec2(hx-v1.x,hy-v1.x)/e;
   vec3 n=normalize(vec3(g*.5*v1.x,1.));
   vec3 Ld=normalize(vec3(L,.7));
   float dif=max(dot(n,Ld),0.);
   float crev=smoothstep(0.,.16,v1.y-v1.x);
   vec3 base=mix(vec3(.018,.014,.02),vec3(.085,.07,.075),fbm3(p*3.));
   col=base*(.35+1.5*dif)*crev;
   col+=vec3(.55,.38,.22)*pow(max(dot(reflect(-Ld,n),vec3(0.,0.,1.)),0.),18.)*.55*crev;
   float fold=sin(dEye*95.-1.)*exp(-dEye*7.)*.5+.5;col*=.7+.5*fold;
   col+=vec3(1.,.5,.16)*.22*exp(-dEye*13.)*open;
   col*=smoothstep(1.5,.15,length(p*vec2(.62,1.)));
   float rim=smoothstep(.0,.008,dEye)*smoothstep(.06,.012,dEye);
   col=mix(col,vec3(.03,.012,.012),rim*.85);
   col+=vec3(1.,.88,.74)*smoothstep(.006,0.,abs(dEye-.006))*.09*step(yy,y0)*(L.y*.5+.6);}

  if(inEye>0.){
    vec2 q=p-io;float r=length(q);float a=atan(q.y,q.x);
    float IR=.37;
    vec2 ap=vec2(cos(a),sin(a));
    float warp=fbm3(ap*3.+r*5.);
    float wa=(a+3.14159)/6.28318;float a2=a-6.28318;
    float fibA=fbm(vec2(a*7.+warp*1.6,r*10.))*.6+n2(vec2(a*44.+warp*3.,r*3.))*.4;
    float fibB=fbm(vec2(a2*7.+warp*1.6,r*10.))*.6+n2(vec2(a2*44.+warp*3.,r*3.))*.4;
    float fib=mix(fibA,fibB,wa);
    float crypt=smoothstep(.52,.72,fbm3(ap*6.+vec2(r*22.,3.)));
    float coll=smoothstep(.012,0.,abs(r-.15-.02*n2(ap*5.+2.)));
    vec3 ir=mix(vec3(1.,.80,.36),vec3(.62,.22,.05),smoothstep(.06,.33,r));
    ir=mix(ir,vec3(.35,.42,.12),.25*smoothstep(.2,.32,r)*warp);
    ir=mix(ir*.42,ir*1.35,fib);ir*=1.-.35*crypt;ir+=vec3(1.,.7,.3)*coll*.15;
    ir+=vec3(1.,.62,.2)*smoothstep(.13,.05,r)*.25;
    ir*=smoothstep(IR+.004,IR-.09,r)*.88+.12;
    vec3 scl=vec3(.07,.025,.018)*(.6+.8*fbm3(q*14.));
    scl+=vec3(.16,.035,.02)*smoothstep(.025,0.,abs(fbm3(q*7.+4.)-.5))*.35;
    vec3 ec=mix(ir,scl,smoothstep(IR-.008,IR+.008,r));
    float pw=mix(.030,.66,smoothstep(.05,.72,Z))*(1.+.25*(1.-AWAKE));
    float ph=mix(.235,.66,smoothstep(.05,.72,Z));
    float ds=length(q/vec2(pw,ph));float pupil=smoothstep(1.02,.95,ds);
    vec3 U=vec3(0.);
    if(pupil>0.||r<IR){
      float k=mix(4.2,1.,smoothstep(.1,1.,Z));
      vec2 ru=q*fit*zs*k;ru*=1.+.9*(1.-ez)*dot(q,q)*14.;
      U=universe(ru,T,CAM);
    }
    vec3 pc=mix(U*.26+vec3(.004),U,smoothstep(.25,.85,Z));
    ec+=U*.09*(1.-pupil)*step(r,IR);
    ec=mix(ec,pc,pupil);
    float hl=smoothstep(.035,0.,length((q-L*.155)*vec2(1.,1.5))-.018);
    float hl2=smoothstep(.011,0.,length(q-L*.075+vec2(.035,-.02)));
    ec+=(hl*.65+hl2*.9)*(1.-smoothstep(0.,.25,Z))*vec3(1.,.97,.9);
    ec*=smoothstep(0.,.055,lidD)*.82+.18;
    col=mix(col,ec,inEye);
  }
  if(Z>.84){col=mix(col,universe(uv0,T,CAM),smoothstep(.84,1.,Z));}

  for(int i=0;i<9;i++){float fi=float(i);
    vec2 dp=vec2(h21(vec2(fi,1.3))*2.-1.,h21(vec2(fi,7.1))*1.2-.6);
    dp.x*=asp*.5;dp+=vec2(sin(T*.07+fi)*.06,mod(T*.012+fi*.13,1.2)-.6);
    float dd=length(uv-dp);col+=vec3(1.,.82,.58)*exp(-dd*dd*9000.)*.22*(1.-ez*.8);}

  vec3 warm=vec3(1.13,1.,.80),cool=vec3(.80,.95,1.16);
  col*=mix(vec3(1.),GRADE>0.?warm:cool,abs(GRADE));
  col*=mix(1.,smoothstep(1.35,.25,length(uv*vec2(.78,1.))),.85*(1.-ez*.7));
  col=col/(1.+col*.15);
  col+=(h21(gl_FragCoord.xy+fract(T))-.5)/255.*2.;
  gl_FragColor=vec4(col,1.);
}`;

export const DIRECTOR = COMMON + `
uniform vec2 R;uniform float T,WA,WB,MIX,ZOOM,FX,FS,FA,RAIN,FOG,VIG,CON,SAT,SHAKE,LANG;
uniform vec2 CEN;uniform vec3 SKYT,SKYH,LCOL,TINT;

const float GY=-.27;const float DX=.17;
float sdBox(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float doorSD(vec2 p,float arch){vec2 q=p-vec2(DX,GY+.17);
  float rect=sdBox(q,vec2(.072,.17));
  float top=length(q-vec2(0.,.10))-.072;float a=max(sdBox(q+vec2(0.,.035),vec2(.072,.135)),-1.);
  return mix(rect,min(a,top),arch);}
float figSD(vec2 p){float base=GY-(FS-1.)*.12;vec2 q=(p-vec2(FX,base))/FS;
  float t=clamp(q.y/.212,0.,1.);float hw=.026+.046*pow(1.-t,1.6)+.006*sin(q.y*40.+T*1.5)*(1.-t);hw=max(hw,.046*smoothstep(.55,.85,t)*(1.-smoothstep(.9,1.,t)));hw=max(hw,.03);
  float body=max(abs(q.x)-hw,max(-q.y,q.y-.212));
  float hood=length((q-vec2(0.,.222))*vec2(1.05,.9))-.03;
  return min(body,hood)*FS;}

vec3 sky(vec2 p){return mix(SKYH,SKYT,smoothstep(-.12,.5,p.y));}

vec3 world(vec2 p,float w){
  vec3 c=sky(p);vec3 lc=LCOL;float gl=0.;
  float arch=1.;vec3 frame=vec3(.12);vec3 glow=vec3(1.,.8,.5);vec3 gnd=vec3(.08);
  if(w<.5){ // FANTASY
    float h=-.06+.17*ridge(vec2(p.x*1.8,2.));c=mix(c,mix(SKYH,SKYT,.5)*.55,smoothstep(h+.003,h-.003,p.y));
    vec2 ip=p-vec2(-.58,.2);float top=.012*ridge(vec2(ip.x*14.,1.));float isl=step(abs(ip.x),.1)*step(ip.y,top)*step(-.075*(1.-abs(ip.x)/.1)-.01*n2(vec2(ip.x*40.,2.)),ip.y);
    c=mix(c,vec3(.10,.09,.12)+lc*.08,isl);
    c=mix(c,vec3(.75,.7,.8)*lc,.25*smoothstep(.06,0.,abs(p.y+.12-.02*sin(p.x*5.+T*.2))));
    glow=vec3(1.,.82,.5);frame=vec3(.16,.14,.13)*(.7+.5*n2(p*90.));gnd=vec3(.09,.08,.07);arch=1.;
  }else if(w<1.5){ // SCI-FI
    float col=floor(p.x*36.);float hh=-.2+.32*pow(h21(vec2(col,3.)),2.2);
    float b=step(p.y,hh)*step(.3,h21(vec2(col,9.)));
    vec2 win=fract(p*vec2(36.,90.));float lit=step(.6,h21(floor(p*vec2(36.,90.))))*step(.3,win.x)*step(.4,win.y);
    c=mix(c,vec3(.03,.035,.06)+vec3(.47,.36,1.)*lit*.5,b);
    float ring=smoothstep(.006,0.,abs(length((p-vec2(-.45,.3))*vec2(1.,2.2))-.25));c+=vec3(.5,.4,1.)*ring*.8;
    glow=vec3(.55,.45,1.);frame=vec3(.07,.075,.09);gnd=vec3(.035,.035,.045);arch=0.;
  }else if(w<2.5){ // ANIMATION
    float hill=-.15+.06*sin(p.x*4.+1.)+.03*sin(p.x*9.);c=mix(c,vec3(.36,.55,.42)*lc,step(p.y,hill));
    float hill2=-.22+.05*sin(p.x*3.-2.);c=mix(c,vec3(.25,.42,.33)*lc,step(p.y,hill2));
    for(int i=0;i<3;i++){float fi=float(i);vec2 cp=vec2(-.7+fi*.6+.03*sin(T*.3+fi),.3+.05*fi);
      float cl=min(length(p-cp)-.05,min(length(p-cp-vec2(.06,-.01))-.04,length(p-cp+vec2(.06,.01))-.035));
      c=mix(c,vec3(1.,.96,.92),step(cl,0.)*.9);}
    glow=vec3(1.,.62,.55);frame=vec3(.85,.45,.35);gnd=vec3(.42,.62,.4)*lc;arch=.6;
  }else{ // REALITY
    float tl=-.08+.03*fbm(vec2(p.x*12.,1.));c=mix(c,vec3(.06,.07,.065),smoothstep(tl+.003,tl-.003,p.y));
    c=mix(c,vec3(.55,.55,.56)*(SKYH*.5+.5),.35*smoothstep(.08,0.,abs(p.y+.1)));
    glow=vec3(1.,.72,.42);frame=vec3(.10,.10,.10)*(.8+.4*n2(p*60.));gnd=vec3(.07,.065,.06);arch=0.;
  }
  // ground with perspective
  if(p.y<GY){float dz=.06/max(GY-p.y,.001);
    vec3 g=gnd*(.6+.4*n2(vec2(p.x*dz*6.,dz*3.)));
    if(w>.5&&w<1.5){g+=vec3(.47,.36,1.)*.25*smoothstep(.02,0.,abs(fract(p.x*dz*1.5)-.5))*smoothstep(.0,.2,GY-p.y);
      g+=sky(vec2(p.x,2.*GY-p.y))*.25;} // reflective floor
    float sp=exp(-abs(p.x-DX)*9./(1.+(GY-p.y)*7.))*exp(-(GY-p.y)*3.);
    g+=glow*lc*sp*.9;c=g;}
  // door
  float dd=doorSD(p,arch);
  float fr=doorSD(p*vec2(1.,1.)+vec2(0.,.0),arch)-.018;
  if(fr<0.&&dd>0.){c=frame*(.6+.6*lc);}
  if(dd<0.){vec2 dq=p-vec2(DX,GY+.17);float sw=fbm(vec2(atan(dq.y,dq.x)*2.+T*.3,length(dq)*10.-T*.5));
    c=glow*(1.1+.6*sw)*(.8+.4*lc);
    if(w>2.5)c=glow*1.5;}
  gl=exp(-max(dd,0.)*14.)*.45;c+=glow*gl*lc;
  // figure
  float fd=figSD(p);
  float fm=smoothstep(.0015,-.0015,fd)*FA;
  vec3 fc=vec3(.02,.018,.022);
  float rim=smoothstep(.006,0.,abs(fd+.002))*smoothstep(-.1,.2,p.x-FX+.02);
  fc+=glow*rim*1.4;
  if(w>1.5&&w<2.5)fc=vec3(.18,.16,.3);
  c=mix(c,fc,fm);
  // shadow toward camera
  float base=GY-(FS-1.)*.12;
  if(p.y<base){float sx=(p.x-FX+(p.y-base)*.55)/(.04*FS+(base-p.y)*.25);c*=1.-.6*FA*exp(-sx*sx)*smoothstep(0.,-.02,p.y-base)*exp(-(base-p.y)*5.);}
  // stylized: flat bands and ink lines
  if(w>1.5&&w<2.5){if(p.y<-.1||fd<.01||fr<0.)c=floor(c*5.+.5)/5.;float ink=smoothstep(.004,0.,abs(fd))+smoothstep(.004,0.,abs(dd))+smoothstep(.003,0.,abs(fr));c=mix(c,vec3(.08,.06,.1),clamp(ink,0.,1.));}
  return c;
}

void main(){
  vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;
  vec2 sh=SHAKE*vec2(n2(vec2(T*6.,1.))-.5,n2(vec2(1.,T*6.))-.5)*.01;
  vec2 p=CEN+uv/ZOOM+sh;
  vec3 c;
  if(MIX<.999){
    vec3 a=world(p,WA),b=world(p,WB);
    float f=fbm(p*5.)*.55+length(p-vec2(DX,GY+.17))*1.1;float m=MIX*2.;
    float k=smoothstep(f-.06,f+.06,m);c=mix(a,b,k);
    c+=LCOL*smoothstep(.06,0.,abs(f-m))*.7*step(.001,MIX);
  }else c=world(p,WB);
  // weather
  if(RAIN>0.){float rn=step(.93,n2(vec2(p.x*170.+p.y*20.,p.y*7.+T*11.)));c=mix(c,vec3(.75,.78,.85),rn*.35*RAIN);c*=1.-.12*RAIN;}
  c=mix(c,mix(SKYH,vec3(.6),.4),FOG*smoothstep(.4,-.3,p.y)*.55);
  // grade
  c*=TINT;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,SAT);c=(c-.5)*CON+.5;
  c*=1.-VIG*dot(uv,uv)*1.1;
  c=max(c,0.);c=c/(1.+c*.12);
  c+=(h21(gl_FragCoord.xy+fract(T))-.5)*.03;
  gl_FragColor=vec4(c,1.);
}`;
