const head = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
const float PI=3.14159265359,T=6.28318530718;
`;
const common = `
vec2 mul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
vec2 dv(vec2 a,vec2 b){return vec2(dot(a,b),a.y*b.x-a.x*b.y)/max(dot(b,b),1e-12);}
vec2 mob(vec2 w,vec2 a){return dv(w+a,vec2(1.+dot(a,w),a.x*w.y-a.y*w.x));}
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(vec3(i,1)),h1(vec3(i+vec2(1,0),1)),f.x),mix(h1(vec3(i+vec2(0,1),1)),h1(vec3(i+1.,1)),f.x),f.y);}
vec3 pal(float t){
  const vec3 c[8]=vec3[8](vec3(1.,.78,.26),vec3(.58,1.,.05),vec3(.02,.74,.22),vec3(.0,.46,.46),vec3(.015,.13,.40),vec3(.48,.008,.22),vec3(1.,.085,.035),vec3(1.,.44,.30));
  t=clamp(t,0.,.9999)*7.;int i=int(t);return mix(c[i],c[i+1],smoothstep(0.,1.,fract(t)));}
`;
const view = `uniform mat4 VP;uniform vec3 eye;uniform float time;`;
const touch = `
uniform vec3 hand;uniform vec4 rip[3];
float hd(vec2 a,vec2 b){vec2 d=a-b;return acosh(1.+2.*dot(d,d)/max((1.-min(dot(a,a),.9999))*(1.-min(dot(b,b),.98)),1e-5));}
float ring(vec2 p){float s=0.;for(int i=0;i<3;i++){float a=rip[i].z;if(a>4.)continue;float d=hd(p,rip[i].xy)-a*2.1;s+=rip[i].w*exp(-d*d*14.)*exp(-a*1.5);}return s;}
`;

export const quadVS = head + `in vec2 p;out vec2 v;void main(){v=p;gl_Position=vec4(p,.9999,1);}`;

// the wave itself, summed term by term. Output: log size, direction, speed of change.
// D and N are lines in w that place this porthole on the endless plane (view.js). J and hold keep the pattern stiff while a hand moves it.
export const fieldFS = head + common + `
in vec2 v;out vec4 o;uniform sampler2D A;uniform float S,hold,phase,a0,fold,gain;uniform int N;uniform vec2 D0,D1,N0,N1;uniform vec4 J;
void main(){
  vec2 w=v;float r=length(w);if(r>1.03){o=vec4(-20,1,0,0);return;}if(r>.9935){w*=.9935/r;r=.9935;}
  if(fold>.5&&w.x<0.)w=-w;
  vec2 d=D0+mul(D1,w),c=dv(N0+mul(N1,w),d);float d2=dot(d,d),y=(1.-r*r)/d2/S,x=fract(-c.y/S);
  vec2 q=exp(-T*y)*vec2(cos(T*x),sin(T*x)),pw=vec2(1,0),s=vec2(1,0),ds=vec2(1,0);
  float lim=min(float(N),15./(T*y)+2.);
  for(int n=2;n<16400;n++){if(float(n)>lim)break;pw=mul(pw,q);float a=texelFetch(A,ivec2(n&63,n>>6),0).r;s+=a*pw;ds+=float(n)*a*pw;}
  float L=-T*y+log(length(s)+1e-20),th=T*x+atan(s.y,s.x);vec2 k=dv(ds,s);
  if(a0>0.){vec2 f=vec2(a0,0)+mul(q,s);L=.5*log(dot(f,f)+1e-30);th=atan(f.y,f.x);k=dv(mul(q,ds),f);}
  vec2 j=J.xy*vec2(1,-1)+mul(J.zw*vec2(1,-1),w);
  L+=-.5*log(d2)-gain;th+=-atan(d.y,d.x)+hold*atan(j.y,j.x)+phase;
  vec2 g=-2.*T/S*dv(k,mul(d,d))-dv(D1,d)+hold*dv(J.zw*vec2(1,-1),j);
  o=vec4(L,cos(th),sin(th),min(length(g),6e4));
}`;

// living glass: cells that drift along the wave, divide and merge
const glass = `
vec4 glass(vec2 w,vec4 f,float px,float t,float cell,float turn,float stiff){
  float r2=min(dot(w,w),.99),L=f.x+stiff,th=atan(f.z,f.y),gr=max(f.w,1e-4),sz=exp(f.x)*sqrt(1.-r2);
  const float c0=T/8.;
  float lod=clamp(log2(c0/(gr*cell)),0.,5.),j=floor(lod),fr=smoothstep(.35,.98,lod-j),c=c0/exp2(j),wd=max(1.15*px,.0042);
  float Lf=L+t*.085;
  vec2 u=vec2(Lf,th)/c,u2=u*2.,q=fract(u),q2=fract(u2),e=min(q,1.-q)*c/gr,e2=min(q2,1.-q2)*c*.5/gr;
  float d1=min(e.x,e.y),d2=min(e2.x,e2.y),w2=wd*fr;
  float k1=smoothstep(wd-.8*px,wd+.8*px,d1),k2=smoothstep(w2-.8*px,w2+.8*px,d2),far=smoothstep(.014,.05,px),wall=mix(k1*mix(1.,k2,smoothstep(0.,.5,fr)),1.,far);
  vec2 id=floor(u),id2=floor(u2);id.y=abs(id.y+.5);id2.y=abs(id2.y+.5);
  float ha=mix(h1(vec3(id+60.,j+3.)),h1(vec3(id2+60.,j+4.)),fr),hb=mix(h1(vec3(id.yx+20.,j+9.)),h1(vec3(id2.yx+20.,j+10.)),fr);
  float tc=mix((abs(floor(u.y)+.5))*c,(abs(floor(u2.y)+.5))*c*.5,fr);
  float hue=mix(tc,abs(th),.4)/PI*.86+.11*sin(L*1.5-t*.32)+(ha-.5)*.17+turn+.04+.17*pow(.5+.5*sin(t*.10-.9),1.5);
  hue=abs(hue);hue=hue>1.?2.-hue:hue;
  vec2 m=(mix(q,q2,fr)-.5)*2.;m.y*=th<0.?-1.:1.;
  float rr=dot(m,m),beat=.5+.5*sin(t*(1.+hb*1.4)+hb*50.);
  float core=exp(-rr*(5.5-2.*beat)),body=1.-.55*smoothstep(.1,1.7,rr);
  float tide=pow(.5+.5*sin(L*2.1-t*1.15),4.);
  vec3 c1=pal(hue),c2=pal(clamp(hue+.13,0.,1.));
  vec3 col=c1*(.38+.75*hb)*body+c2*core*(.35+.75*beat)+mix(c2,vec3(1.,.9,.75),.35)*core*core*tide*1.5;
  col*=.72+.75*tide;
  float dw=mix(d1,min(d1,d2),fr),lip=exp(-pow((dw-wd*2.1)/(wd*1.1),2.));
  col+=c2*lip*.5*(1.-far);
  col=mix(vec3(.003,.018,.014)+c1*.03,col,wall);
  float tiny=smoothstep(.12,.5,gr*px/c0);
  col=mix(col,mix(vec3(.95,.30,.08),vec3(.10,.70,.25),.5+.5*sin(L*1.2-t*.6))*.55,tiny);
  float b=pow(clamp(sz,0.,1.3),.42)*smoothstep(3e-5,2e-3,sz);
  return vec4(col*b,b);
}`;

const shape = `
uniform sampler2D F;uniform vec2 lean;uniform float curl,shake,relief;
float amp(vec2 w){float r2=min(dot(w,w),.985);return exp(textureLod(F,w*.5+.5,0.).x)*sqrt(1.-r2);}
vec3 place(vec2 w){float a=amp(w),r2=dot(w,w);vec2 m=mob(w,lean);m=dv(m,vec2(1.-curl*m.x,-curl*m.y));
  return vec3(-m.y,m.x,relief*(sqrt(clamp(a,0.,1.2))-.45)*(1.-r2*r2));}
`;

export const windowVS = head + common + view + shape + touch + `uniform float swell;
in vec2 w;in vec2 c;in vec3 rnd;out vec2 vw;out vec3 vp;out float vb;
mat3 rot(vec3 a,float g){float s=sin(g),c=cos(g),o=1.-c;return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c);}
void main(){
  // where the two halves disagree, the glass comes loose
  float d=abs(amp(c)-amp(-c)),b=smoothstep(.035,.55,d)*shake;
  vec3 P=place(w);
  if(b>0.){
    vec3 C=place(c);vec3 ax=normalize(rnd*2.-1.+vec3(.01));
    vec3 off=vec3(normalize(C.xy+1e-4)*(.10+.5*rnd.x),(.25+1.5*rnd.y))*b*b*.92+vec3(sin(time*.9+rnd.x*40.),cos(time*.7+rnd.y*40.),sin(time*.8+rnd.z*40.))*.035*b;
    P=C+rot(ax,b*(1.6+2.4*rnd.z)+b*time*.25*(rnd.x-.5))*(P-C)*(1.-.18*b)+off;
  }
  if(b<.5){P.z+=ring(P.xy)*.05-.045*hand.z*exp(-3.*dot(P.xy-hand.xy,P.xy-hand.xy)*4.);}
  P*=swell;vw=w;vp=P;vb=b;gl_Position=VP*vec4(P,1);
}`;
export const windowFS = head + common + view + `uniform sampler2D F;uniform float lit,cell,hold;uniform vec3 lamp;uniform vec4 J;
in vec2 vw;in vec3 vp;in float vb;layout(location=0) out vec4 o;` + touch + glass + `
float am(vec2 w){float r2=min(dot(w,w),.985);return sqrt(exp(textureLod(F,w*.5+.5,0.).x)*sqrt(1.-r2));}
void main(){
  float px=max(length(dFdx(vw)),length(dFdy(vw)));
  vec3 n=normalize(cross(dFdx(vp),dFdy(vp)));vec3 V=normalize(eye-vp);if(dot(n,V)<0.)n=-n;
  float e=.012;vec2 g=vec2(am(vw+vec2(e,0))-am(vw-vec2(e,0)),am(vw+vec2(0,e))-am(vw-vec2(0,e)))/(2.*e);
  vec3 s=normalize(n+vec3(g.y,-g.x,0.)*.30);
  float turn=.16*(1.-abs(dot(s,V)));
  vec2 j=J.xy*vec2(1,-1)+mul(J.zw*vec2(1,-1),vw);vec4 c=glass(vw,texture(F,vw*.5+.5),px,time,cell,turn,hold*.5*log(dot(j,j)));
  vec3 l=normalize(lamp-vp),H=normalize(l+V);
  float fall=1.4/(1.+.55*dot(lamp-vp,lamp-vp)),sp=pow(max(dot(s,H),0.),160.);
  vec3 col=c.rgb*(1.02+1.0*fall)+sp*c.a*vec3(1.,.93,.82)*.75;
  col=mix(col,col*.75+vec3(1.,.10,.05)*(.10+.5*pow(1.-abs(dot(n,V)),2.)),vb*.7);
  float hh=hd(vp.xy,hand.xy),gl=exp(-hh*hh*2.6)*hand.z,rg=ring(vp.xy);col=col*(1.+.8*gl+2.4*rg)+c.a*(vec3(1.,.97,.80)*gl*.07+c.rgb*rg*.9);
  float r=length(vw);col+=vec3(.95,.86,.36)*smoothstep(.982,.997,r)*.8*(1.-vb);
  o=vec4(col*lit,1);
}`;

// one filament for every solution, rooted at its hour on the clock
export const coronaVS = head + common + view + `uniform vec2 lean;uniform float grow,heard,tip,scale,big,lift,chosen,wrong,glow;uniform vec3 hand;uniform vec4 calm; // the clock being pointed at and the one before it: order, how firmly its filaments are held still
vec3 part(vec3 p,float k){vec2 d=p.xy-hand.xy;float q=exp(-dot(d,d)*9.)*hand.z*k;p.xy+=normalize(d+1e-4)*q*.17;p.z+=q*.10;return vec3(p.xy*big,p.z*big+lift);}
in vec2 s;in vec4 a;out vec4 vc;out float vs;out float vt; // a: angle, order, length, count
void main(){
  float k=s.x,g=clamp((grow*1.6-fract(a.x*7.31)*.6),0.,1.);g=g*g*(3.-2.*g);
  vec2 b=mob(vec2(cos(a.x),sin(a.x)),lean);float ph=atan(b.x,-b.y),se=fract(a.x*43.7);
  float len=a.z*g*(1.+.05*sin(time*.9+se*20.));
  #define PATH(k) vec3((1.004+len*k*(1.-.12*k))*vec2(cos(ph+W(k)),sin(ph+W(k))),(.42*k*k*sin(time*.55+se*30.+ph*2.)+.10*k*sin(time*1.4+se*11.-k*3.))*len*1.6)
  #define W(k) (k*k*.22*sin(time*.62+ph*3.+k*1.8)+k*.055*sin(time*1.9+se*40.-k*5.))*min(len*1.6,1.)
  float gives=1.-max(calm.y*(1.-step(.5,abs(a.y-calm.x))),calm.w*(1.-step(.5,abs(a.y-calm.z))));
  vec3 P=part(PATH(k),k*gives),Q=part(PATH((k+.02)),(k+.02)*gives),D=normalize(Q-P),sd=normalize(cross(D,normalize(eye-P)));
  float me=1.-step(.5,abs(a.y-chosen)),flash=max(exp(-abs(heard-a.y)*1.1)*step(a.y,heard+.6),me*(.85+.15*sin(time*6.)));
  float wd=(.0065*(1.-.72*k)+.0016)*(1.+.9*flash)*big;
  float run=pow(.5+.5*sin(k*5.+time*2.1+se*T),10.);
  vec3 col=mix(vec3(.95,.66,.20),pal((a.w>2.5?.80+.19*se:a.w>1.5?.03:.09+.20*se)),smoothstep(.0,.9,k));
  col=mix(col,vec3(1.,.05,.02),me*wrong);
  vc=vec4(col*(.42+1.7*run*(1.-.5*k)+3.2*flash)*g*glow,1);vs=s.y;vt=tip;
  vec4 p=VP*vec4(tip>.5?part(PATH(1.),gives):P+sd*s.y*wd,1);gl_Position=p;
  float want=(.030+.012*a.w+.05*flash)*big*scale/p.w,thin=min(1.,wd*scale/p.w/.7);thin*=thin;if(tip<.5)vc.rgb*=thin;
  if(tip>.5)gl_PointSize=clamp(want,2.,60.)*g;
  if(tip>.5)vc=vec4(mix(pal((a.w>2.5?.80+.19*se:a.w>1.5?.03:.09+.20*se)),vec3(1.,.05,.02),me*wrong)*glow*(1.3+.7*sin(time*1.6+se*50.)+4.*flash)*g*pow(min(1.,want/2.),2.),1);
}`;
export const coronaFS = head + `in vec4 vc;in float vs;in float vt;out vec4 o;void main(){
  float a=max(0.,1.-vs*vs);if(vt>.5){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);a=exp(-r*7.)*1.6+exp(-r*1.8)*.22*max(0.,1.-r);}
  o=vec4(vc.rgb*a,0);}`;

// every hour of every clock; solutions burn
export const dustVS = head + common + view + `uniform float clock,morph,scale,out_,behind;
in vec4 a;in float trail;out vec3 vc; // prime, hour, ring, count if a solution (0 if not)
void main(){
  float sol=step(.5,a.w),r=.20+.0375*a.z,x=a.y/a.x,se=h1(vec3(a.x,a.y,7.));
  float born=clamp((clock-(a.x==5.?3.2:5.2+a.z*.052)-x*.35)*1.7,0.,1.);born=born*born*(3.-2.*born);
  float ang=x*T;vec3 P=vec3(sin(ang)*r,cos(ang)*r,.03*sin(ang*3.+time*.8+a.z*.35)*(r)+.10*sin(r*2.6-time*.9)*smoothstep(.3,2.,r));
  P.xy*=.6+.4*born;
  float m=clamp(morph*1.7-.7*a.z/110.,0.,1.);m=m*m*(3.-2.*m);
  vec3 Q=vec3((x-.5)*14.4,0.,-(a.x-1.)*.30);
  P=mix(P,Q,m)+vec3(0,sin(m*PI)*(.8+1.4*se),0);
  if(behind>0.){float R=1.92+a.z*.047,g=ang+time*.05*(fract(a.z*.5)<.4?1.:-1.)*(1.2-a.z*.006);P=vec3(sin(g)*R,cos(g)*R,-1.1-.004*a.z);}
  vec4 p=VP*vec4(P,1);gl_Position=p;
  float beat=.75+.25*sin(time*(1.5+se*2.)+se*60.);
  gl_PointSize=clamp((sol>.5?.125*(.8+.35*beat):.030+.016*trail)*scale/p.w,sol>.5?2.5:1.,90.);
  vec3 c=sol>.5?pal(a.w>2.5?.89:a.w>1.5?.22:.04)*(1.5*beat+.5):mix(vec3(.01,.12,.09)*.8,pal(fract(a.z*.0125+.02))*2.6,trail*(.65+.35*sin(time*1.7-a.z*.22+x*3.)));
  float born2=born*(1.+3.*(1.-born)*sol);
  vc=c*(behind>0.?(sol>.5?.55:.42)*behind:born2)*out_;
}`;
export const dustFS = head + `in vec3 vc;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;
  o=vec4(vc*(exp(-r*9.)*1.5+exp(-r*2.2)*.20*(1.-r)),0);}`;

// each count drives one wave
export const waveVS = head + common + view + `uniform float draw,fold,fade,shift,sum;
in vec2 s;in vec2 a;out vec3 vc;out float vs; // n, strength
vec3 at(float u){float X=(u-.5)*14.4,n=a.x;return vec3(X,1.55*a.y*exp(-T*n*.018)*cos(T*n*(X/2.398+shift)),-(n-1.)*.30*(1.-fold));}
void main(){
  float u=s.x;vec3 P=at(u),Q=at(u+.0008),D=normalize(Q-P),sd=normalize(cross(D,normalize(eye-P)));
  float on=smoothstep(0.,.04,draw*1.9-a.x*.012-u),big=min(abs(a.y),2.);
  float wd=(.006+.012*min(big,1.))*mix(1.,.55,fold)*max(1.,distance(eye,P)*.14);
  vec3 c=pal(fract(a.x*.0173*3.+.02));
  float spark=exp(-pow((fract(u*1.5-time*.22-a.x*.13)-.5)*9.,2.));
  vc=c*(big>.01?(.55+1.5*spark)*(.55+.45*big):.07*(1.-.96*fold))*on*fade*(1.-smoothstep(.40,.5,abs(u-.5)))*mix(1.,.62,fold)*mix(1.,.16,sum);
  vs=s.y;gl_Position=VP*vec4(P+sd*s.y*wd,1);
}`;
export const waveFS = head + `in vec3 vc;in float vs;out vec4 o;void main(){o=vec4(vc*max(0.,1.-vs*vs),0);}`;

// all sixty waves added up. First one curve, then the same sum at every height, each slice where the glass will be.
export const sumVS = head + common + view + `uniform float shift,sum,fan,curl,fade,slices;uniform float a[61];in vec2 s;in float i;out vec3 vc;out float vs;
float hgt;
vec3 at(float u){
  float X=(u-.5)*14.4,y=.026*exp(i*.075),f=0.;for(int n=1;n<61;n++)f+=a[n]*exp(-T*float(n)*y)*cos(T*float(n)*(X/2.398+shift));hgt=f;
  vec2 z=2.*vec2(X,2.398*y-.5),m=dv(z,(1.-curl)*z+vec2(0,2)),z0=2.*vec2(X,2.398*.026-.5),m0=dv(z0,(1.-curl)*z0+vec2(0,2));
  float k=smoothstep(0.,1.,clamp(fan*2.-i/slices,0.,1.));vec2 lead=mix(vec2(X,0),vec2(-m0.y,m0.x),smoothstep(0.,.6,fan)),P=mix(lead,vec2(-m.y,m.x),i<.5?0.:k);
  return vec3(P.x,P.y+f*mix(1.18,.13,smoothstep(0.,.7,fan))*sum,.02+.10*f*k*fan);}
void main(){
  float u=s.x;vec3 P=at(u);float f=hgt;vec3 D=normalize(at(u+.0004)-P),sd=normalize(cross(D,normalize(eye-P)));
  float spark=exp(-pow((fract(u*2.-time*.3-i*.037)-.5)*7.,2.)),born=i<.5?1.:smoothstep(0.,.25,clamp(fan*2.-i/slices,0.,1.)),w=mix(.017,.0062,smoothstep(0.,.5,fan));
  vec3 c=i<.5?mix(vec3(1.,.80,.30),vec3(.80,1.,.35),.5+.5*sin(u*9.-time*.7)):pal(fract(.10+i/slices*.42+.10*f));
  vc=c*(i<.5?1.7+1.7*spark:(.35+.9*smoothstep(-.4,1.2,f))*(.8+1.5*spark))*born*sum*fade*(1.-smoothstep(.42,.5,abs(u-.5)));vs=s.y;gl_Position=VP*vec4(P+sd*s.y*w,1);
}`;

// the seams between the copies of the one piece the window is made of
export const seamVS = head + common + view + shape + `uniform float on;uniform vec4 V;in vec4 a;in vec2 b;out vec4 vc;out float vs,vt; // here and next, side and distance along
vec2 seen(vec2 w){vec2 c=V.xy*vec2(1,-1),d=V.zw;return dv(mul(c,w)-d,V.xy-mul(d*vec2(1,-1),w));}
void main(){
  vec2 w=seen(a.xy);vec3 P=place(w),Q=place(seen(a.zw)),D=normalize(Q-P+1e-6),sd=normalize(cross(D,normalize(eye-P)));float r2=dot(w,w);P.z+=.012;
  float run=pow(.5+.5*sin(length(a.xy)*9.-time*3.),6.),edge=1.-r2;
  vc=vec4(vec3(1.,.86,.42)*(1.1+1.8*run)*on*smoothstep(0.,.06,edge),1);vs=b.x;vt=0.;gl_Position=VP*vec4(P+sd*b.x*(.0022+.0075*edge),1);
}`;

// lights that walk round a clock, clockwise from the top. A coil shows how often one has gone round, ticks mark the hours.
export const walkVS = head + common + view + `uniform float R,from,to,wid,tip,scale,even,size,coil,ticks;uniform vec3 tint;in vec2 s;out vec4 vc;out float vs,vt;
void main(){
  float k=s.x,g=ticks>0.?T*float(gl_VertexID)/ticks:tip>.5?to:mix(from,to,k);bool dot_=ticks>0.||tip>.5;
  vec4 h=VP*vec4(vec2(sin(g),cos(g))*(R+coil*g+(dot_?0.:s.y*wid)),0.,1);gl_Position=h;vs=s.y;vt=dot_?1.:0.;
  vc=vec4(tint*(ticks>0.?mix(.22,1.,step(g,to)):dot_?1.:mix(k*k,1.,even)),1);if(dot_)gl_PointSize=clamp(size*scale/h.w,2.,220.);
}`;

export const walkFS = head + `in vec4 vc;in float vs,vt;out vec4 o;void main(){
  float a=smoothstep(1.,.35,abs(vs));if(vt>.5){float r=length(gl_PointCoord*2.-1.);a=smoothstep(.27,.21,r)*1.5+(exp(-r*r*26.)*.55+exp(-r*3.2)*.20)*max(0.,1.-r);}
  o=vec4(vc.rgb*a,0);}`;

// the neighbours: 48 other equations, each with its own window
export const hallVS = head + common + view + `uniform float open,night,front;
in vec2 p;in vec4 a;in vec2 b;out vec2 vw,vk;out float vo; // position+size, cell x,y
void main(){
  float se=fract(a.x*3.17+a.y*5.71),o=clamp(open*2.2-length(a.xy)*.095,0.,1.);o=o*o*(3.-2.*o);
  vec3 z=normalize(vec3(-a.xy*.035+.16*vec2(sin(time*.5+se*20.),cos(time*.43+se*31.)),1.)),x=normalize(cross(vec3(0,1,0),z)),y=cross(z,x);
  float k=a.w*(.35+.65*o)*(1.+.015*sin(time*1.1+se*40.));
  vec3 P=a.xyz+vec3(0,0,.18*sin(time*.6+se*50.))+(x*p.x+y*p.y)*k*1.45;
  vw=vec2(p.y,-p.x)*1.45;vk=b;vo=o*max(1.-night,smoothstep(0.,1.4,front-length(a.xy)))*(1.+3.*exp(-pow((front-length(a.xy)-1.)/1.6,2.)));gl_Position=VP*vec4(P,1);
}`;
export const hallFS = head + common + view + `uniform sampler2D F;uniform vec2 grid;in vec2 vw,vk;in float vo;out vec4 o;` + glass + `
void main(){
  float r=length(vw),px=max(length(dFdx(vw)),length(dFdy(vw)));if(r>1.45||vo<=0.)discard;
  if(r>1.){float an=atan(vw.y,vw.x),h=exp(-(r-1.)*9.)*.30*smoothstep(1.45,1.1,r);o=vec4(vec3(.80,.72,.26)*(h*.7+exp(-abs(r-1.01)*60.)*.7)*vo,0);return;}
  vec2 uv=(vk+vw*.499+.5)/grid;
  vec4 c=glass(vw,texture(F,uv),px,time+vk.x*13.+vk.y*31.,.27,.62*fract(vk.x*.37+vk.y*.61),0.);
  o=vec4(c.rgb*2.0*vo+vec3(.8,.8,.35)*smoothstep(.97,1.,r)*.5*vo,min(1.,vo*2.));
}`;

// the sky: one flower per equation, petals set by its counts
export const starVS = head + common + view + glass + `uniform float front,wake,scale,year,night,mosaic;uniform sampler2D F;uniform vec4 tap;uniform vec3 sel;
in vec2 p;in vec4 a;in uvec2 sig;in vec2 b;out vec2 q;out vec3 vc;out float vpx,vl;flat out uvec2 vsig; // xyz,size / hue, known
void main(){
  float r=length(a.xy),se=fract(a.x*7.13+a.y*3.77);
  float hit=smoothstep(0.,1.6,front-r+se*1.2-.6),old=smoothstep(b.y-.5,b.y+1.5,year)*(1.-night),spark=(1.-night)*step(1970.,b.y)*exp(-pow((year-b.y-1.5)/1.6,2.)),lit=max(old,hit),fl=exp(-pow((front-r-1.)/1.7,2.));
  float d0=length(a.xy-tap.xy)-tap.z,wv=tap.w*exp(-d0*d0/(1e-4+.05*tap.z*tap.z)),me=1.-step(.01,distance(a.xy,sel.xy));
  float on=smoothstep(0.,1.,wake*1.5-se*.5);
  float s=a.w*(.72+.28*lit)*(1.+1.6*fl+.7*spark+.45*wv+.35*me)*(1.+.10*sin(time*1.3+se*50.))*(1.+.38*lit*pow(.5+.5*sin(r*.33-time*1.0+atan(a.y,a.x)*2.),2.));
  float g=.15*sin(time*.4+se*30.)+se*T,cs=cos(g),sn=sin(g);
  vec3 z=normalize(eye-a.xyz),x=normalize(cross(vec3(0,1,0),z)),y=cross(z,x);
  vec3 P=a.xyz+vec3(0,0,.22*sin(r*.42-time*1.1))+(x*p.x+y*p.y)*s;
  q=mat2(cs,sn,-sn,cs)*p;vsig=sig;
  float tide=.62+.38*pow(.5+.5*sin(r*.33-time*1.0+atan(a.y,a.x)*2.),2.)*2.;
  vec3 c=pal(b.x);
  float mk=clamp(mosaic*1.7-r*.014,0.,1.)*smoothstep(26.,80.,distance(eye,a.xyz));mk=mk*mk*(3.-2.*mk);
  if(mk>0.){vec2 w=vec2(a.y,-a.x)/49.;vec4 g=glass(w,textureLod(F,w*.5+.5,0.),.011,time,.20,0.,0.);
    c=mix(c,g.rgb*2.1+vec3(.005,.015,.012),mk);s*=mix(1.,.82+.55*sqrt(g.a),mk);tide=mix(tide,.95,mk);}
  vc=(c*lit*(2.5*tide+2.2*wv+.5*me)+c*fl*6.5+vec3(1.,.85,.5)*fl*1.5+c*spark*5.+mix(vec3(.02,.17,.13),c*.25,.3)*.42*(1.-lit)*(1.-night))*on;vl=lit;
  vec4 h=VP*vec4(P,1);vpx=s*scale/h.w;gl_Position=h;
}`;
export const starFS = head + `in vec2 q;in vec3 vc;in float vpx,vl;flat in uvec2 vsig;out vec4 o;
void main(){
  float r=length(q);if(r>1.)discard;
  float k=(atan(q.y,q.x)/T+.5)*16.;int i=int(k)&15;uint n=i<8?(vsig.x>>uint(i*4))&15u:(vsig.y>>uint((i-8)*4))&15u;
  float len=.26+.17*min(float(n),4.),sh=cos((fract(k)-.5)*PI_),d=r/(len*mix(.55,1.,sh));
  float petal=smoothstep(1.,.80,d)*(.35+.9*d*d)*step(.12,r),heart=exp(-r*r*70.)*2.2;
  float soft=exp(-r*r*7.)*(1.-r)*1.25,near=smoothstep(5.,13.,vpx);
  o=vec4(vc*(mix(soft,petal*.95+soft*.18,near)+heart*mix(.3,1.,near)*vl),0);
}`.replace('PI_', '3.14159265');

export const backFS = head + `in vec2 v;out vec4 o;uniform float aspect;uniform vec3 c1,c2;uniform vec2 off;
void main(){vec2 p=vec2(v.x*aspect,v.y)-off;float r=length(p);o=vec4(mix(c1,c2,smoothstep(.1,1.9,r))*(1.-.35*smoothstep(1.2,2.6,r)),1);}`;

export const downFS = head + `in vec2 v;out vec4 o;uniform sampler2D F;uniform vec2 px;uniform float first;
vec3 g(vec2 d){vec3 c=texture(F,v*.5+.5+d*px).rgb;return first>.5?c*min(1.,9./max(max(c.r,max(c.g,c.b)),1e-3)):c;}
void main(){o=vec4((g(vec2(0))*4.+g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))/8.,1);}`;
export const upFS = head + `in vec2 v;out vec4 o;uniform sampler2D F;uniform vec2 px;uniform float k;
void main(){vec2 u=v*.5+.5;vec3 c=vec3(0);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)c+=texture(F,u+vec2(i,j)*px).rgb*float((2-abs(i))*(2-abs(j)));o=vec4(c/16.*k,1);}`;
export const finalFS = head + `in vec2 v;out vec4 o;uniform sampler2D F,B;uniform float bloom,flash,time,dim,burst,rays,aspect;uniform vec4 shock;
void main(){vec2 u=v*.5+.5,dc=(u-shock.xy)*vec2(aspect,1.);float dr=length(dc),sw=exp(-pow((dr-shock.z)/(.03+.10*shock.z),2.))*shock.w;u-=dc/max(dr,1e-3)*sw*.085/vec2(aspect,1.);float ab=.0011*dot(v,v);
  vec3 c=vec3(texture(F,u+v*ab).r,texture(F,u).g,texture(F,u-v*ab).b)+texture(B,u).rgb*bloom;if(rays>.01){vec3 z=vec3(0);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);for(int i=0;i<16;i++)z+=texture(B,mix(u,shock.xy,(float(i)+j)/16.*.62)).rgb*(1.-float(i)/20.);c+=z/16.*rays;}c*=1.+1.2*sw;c+=vec3(.86,1.,.62)*burst*(exp(-dr*dr*5.)*1.4+.35);
  c*=1.+flash;c*=dim;float m=max(c.r,max(c.g,c.b));
  c*=(1.-exp(-m*1.15))/max(m,1e-4);c=mix(c,vec3(1.-exp(-m*.7)),smoothstep(1.3,6.,m)*.75);
  c=pow(c,vec3(.80));float n=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453);
  o=vec4(c+(n-.5)/110.,1);}`;
