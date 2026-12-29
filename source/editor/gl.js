// WebGL2 compositor. Every pass keeps texture row 0 = top of the picture; only the final blit flips.
import { ADJ, FILTERS, EFFECTS, TRANSITIONS, BLENDS, MASKS } from './catalog.js';

const VS = `#version 300 es
in vec2 p; out vec2 v; uniform float flip; void main(){ v=p; vec2 q=p*2.-1.; gl_Position=vec4(q.x,flip>0.?-q.y:q.y,0,1); }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 v; out vec4 o;
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
`;
const LAYER = HEAD + `
uniform sampler2D S,S2,D,M,CT,FX; uniform mat3 I; uniform mat3 ST; uniform vec4 crop; uniform int rot; uniform vec2 flp,px,res,box;
uniform float mixF,op,rad,wipe,blurR,mbA,mbB; uniform vec2 mbD; uniform int self,blend,mt,minv,useM,useFx,useCT,useH,useCh;
uniform vec4 mk; uniform vec2 mk2; uniform vec3 ch,chP; uniform vec4 strk; uniform float strkW,pixl;
uniform float A[13]; uniform float F[13]; uniform vec3 Flo,Fhi; uniform float Famt,Ftint; uniform float X[6]; uniform vec3 H[8]; uniform float T;
vec2 suv(vec2 u){ vec3 q=ST*vec3(u-.5,1.); u=q.xy+.5; if(rot==1)u=vec2(u.y,1.-u.x); else if(rot==2)u=1.-u; else if(rot==3)u=vec2(1.-u.y,u.x); return u; }
vec4 one(vec2 u){ vec2 t=suv(u); vec4 c=texture(S,t); if(mixF>0.)c=mix(c,texture(S2,t),mixF); return c.a>0.?vec4(c.rgb/c.a,c.a):vec4(0); }
vec4 tx(vec2 u){ vec4 b=one(u); if(mbA>0.){ vec4 s=vec4(0); for(int i=0;i<12;i++)s+=one(u+mbD*mbA*(float(i)/11.-.5)); b=mix(b,s/12.,mbB); }
 if(blurR>0.){ vec4 s=vec4(0); float n=0.; float j=h1(v*res)*6.28; for(int i=0;i<40;i++){ float r=sqrt((float(i)+.5)/40.),a=float(i)*2.39996+j; vec4 q=one(clamp(u+vec2(cos(a),sin(a))*r*blurR*px,crop.xy+.001,crop.zw-.001)); s+=vec4(q.rgb*q.a,q.a); n+=1.; } b=s.a>0.?vec4(s.rgb/s.a,s.a/n):vec4(0); } return b; }
vec3 hueR(vec3 c,float a){ vec3 k=vec3(.57735); float s=sin(a),q=cos(a); return c*q+cross(k,c)*s+k*dot(k,c)*(1.-q); }
vec3 grade(vec3 c,float a[13]){ c*=exp2(a[3]*1.1); c+=a[0]*.28; c+=vec3(.13,.02,-.13)*a[8]; c+=vec3(.06,-.1,.06)*a[9]; float l=lum(c);
 c+=a[5]*.34*(1.-smoothstep(0.,.6,l))*smoothstep(-.05,.18,l); c+=a[4]*.34*smoothstep(.4,1.,l); c+=a[6]*.22*smoothstep(.7,1.,l); c+=a[7]*.2*(1.-smoothstep(0.,.32,l));
 c=(c-.5)*(1.+a[1]*(a[1]>0.?.95:.7))+.5; if(a[10]!=0.)c=hueR(c,a[10]*3.14159); l=lum(c); c=mix(vec3(l),c,1.+a[2]); float s=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); c=mix(vec3(l),c,1.+a[12]*(1.-clamp(s,0.,1.))*.9); c=c*(1.-.28*a[11])+.17*a[11]; return clamp(c,0.,1.); }
vec3 r2h(vec3 c){ vec4 K=vec4(0,-1./3.,2./3.,-1); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)); vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-9)),d/(q.x+1e-9),q.x); }
vec3 h2r(vec3 c){ vec3 p=abs(fract(c.xxx+vec3(1,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1),clamp(p-1.,0.,1.),c.y); }
vec3 hsl(vec3 c){ vec3 q=r2h(c); float C[8]=float[8](0.,30.,58.,120.,180.,225.,270.,318.); float h=q.x*360.; vec3 d=vec3(0); float w=0.; for(int i=0;i<8;i++){ float n=C[(i+1)%8]+(i==7?360.:0.),pv=C[(i+7)%8]-(i==0?360.:0.); float x=h; if(i==0&&h>300.)x-=360.; float k=x>=C[i]?1.-(x-C[i])/(n-C[i]):1.-(C[i]-x)/(C[i]-pv); k=clamp(k,0.,1.); k=k*k*(3.-2.*k); d+=H[i]*k; w+=k; } d/=max(w,1e-3); float g=smoothstep(.04,.22,q.y); q.x=fract(q.x+d.x*g*.11); q.y=clamp(q.y*(1.+d.y*g),0.,1.); q.z=clamp(q.z*(1.+d.z*g*.6),0.,1.); return h2r(q); }
float shape(vec2 q,int k,vec2 h){ if(k==0)return -q.y; if(k==1)return abs(q.y)-h.y; if(k==2)return (length(q/h)-1.)*min(h.x,h.y); if(k==3){vec2 d=abs(q)-h;return length(max(d,0.))+min(max(d.x,d.y),0.);} 
 vec2 p=q/h; if(k==4){ p.y=-p.y; p*=1.15; p.x=abs(p.x); p.y+=.55; p*=.72; float s; if(p.y+p.x>1.)s=sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-sqrt(2.)/4.; else s=sqrt(min(dot(p-vec2(0,1),p-vec2(0,1)),dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y); return s*min(h.x,h.y); }
 p=q/min(h.x,h.y); p.y=-p.y; const vec2 k1=vec2(.809017,-.587785),k2=vec2(-.809017,-.587785); p.x=abs(p.x); p-=2.*max(dot(k1,p),0.)*k1; p-=2.*max(dot(k2,p),0.)*k2; p.x=abs(p.x); p.y-=1.; vec2 ba=.45*vec2(-k1.y,k1.x)-vec2(0,1); float g=clamp(dot(p,ba)/dot(ba,ba),0.,1.); return length(p-ba*g)*sign(p.y*ba.x-p.x*ba.y)*min(h.x,h.y); }
vec3 bl(vec3 b,vec3 s){ if(blend==1)return 1.-(1.-b)*(1.-s); if(blend==2)return max(b,s); if(blend==3)return b*s; if(blend==4)return min(b,s); if(blend==5)return mix(2.*b*s,1.-2.*(1.-b)*(1.-s),step(.5,b)); if(blend==6)return mix(2.*b*s+b*b*(1.-2.*s),sqrt(max(b,0.))*(2.*s-1.)+2.*b*(1.-s),step(.5,s)); if(blend==7)return mix(2.*b*s,1.-2.*(1.-b)*(1.-s),step(.5,s)); if(blend==8)return min(vec3(1),b/max(1.-s,.001)); if(blend==9)return 1.-min(vec3(1),(1.-b)/max(s,.001)); if(blend==10)return min(vec3(1),b+s); if(blend==11)return abs(b-s); return s; }
void main(){ vec4 d=texture(D,v); vec2 u=(I*vec3(v*res,1.)).xy; vec2 e=min(u,1.-u)*box; 
 float a=clamp(min(e.x,e.y)+.5,0.,1.); if(rad>0.){ vec2 q=abs((u-.5)*box)-box*.5+rad; a=clamp(.5-(length(max(q,0.))+min(max(q.x,q.y),0.)-rad),0.,1.); }
 if(wipe<1.)a*=smoothstep(0.,.04,wipe*1.04-u.x); 
 vec2 f=mix(u,1.-u,flp); vec2 c=self==1?v:mix(crop.xy,crop.zw,f); if(pixl>0.){ vec2 g=(self==1?res:box)/pixl; c=(floor(c*g)+.5)/g; }
 float ma=1.; if(mt>=0){ vec2 q=(u-.5-mk.xy)*box; float cs=cos(mk2.x),sn=sin(mk2.x); q=vec2(q.x*cs+q.y*sn,-q.x*sn+q.y*cs); float sd=shape(q,mt,max(mk.zw*box*.5,vec2(1))); float fe=max(1.,mk2.y); ma=1.-smoothstep(-fe,fe*.0+1.,sd+ (fe>1.?0.:.5)); if(minv==1)ma=1.-ma; }
 if(a*ma<=0.&&strkW<=0.){ o=d; return; }
 vec4 s=tx(c); vec3 k=s.rgb; a*=s.a;
 if(useCh==1){ vec2 cc=vec2(-.169*k.r-.331*k.g+.5*k.b,.5*k.r-.419*k.g-.081*k.b),kc=vec2(-.169*ch.r-.331*ch.g+.5*ch.b,.5*ch.r-.419*ch.g-.081*ch.b); float dd=distance(cc,kc); a*=smoothstep(chP.x,chP.x+chP.y+.01,dd); float sp=1.-smoothstep(chP.x,chP.x+chP.z+.12,dd); k=mix(k,vec3(lum(k)),sp*.8); }
 float mv=1.,stk=0.; if(useM==1){ mv=texture(M,c).r; if(useFx==1){ vec4 z=texture(FX,c); mv=mix(mv,1.,z.r); mv*=1.-z.g; } if(strkW>0.){ float mx=0.; for(int i=0;i<20;i++){ float q=float(i)*.31416; mx=max(mx,texture(M,c+vec2(cos(q),sin(q))*strkW*px).r); } stk=smoothstep(.3,.7,mx)*(1.-mv); } mv=smoothstep(.06,.94,mv); }
 if(X[4]>0.||X[5]>0.){ float sk=1.; vec3 y=k; if(X[5]>0.){ float cb=.5-.169*k.r-.331*k.g+.5*k.b,cr=.5+.5*k.r-.419*k.g-.081*k.b; sk=smoothstep(.09,.03,distance(vec2(cb,cr),vec2(.43,.60)))*X[5]; } float w=max(X[4],sk); if(w>0.){ vec3 q=vec3(0); float n=0.; float sg=mix(.05,.13,w); for(int i=0;i<24;i++){ float r=sqrt((float(i)+.5)/24.)*mix(2.,7.,w),g=float(i)*2.39996; vec3 z=one(c+vec2(cos(g),sin(g))*r*px).rgb; float ww=exp(-dot(z-y,z-y)/(sg*sg)); q+=z*ww; n+=ww; } k=mix(k,q/max(n,1e-3),w); } }
 if(X[0]>0.||X[1]!=0.){ vec3 q=(one(c+vec2(px.x,0)).rgb+one(c-vec2(px.x,0)).rgb+one(c+vec2(0,px.y)).rgb+one(c-vec2(0,px.y)).rgb)*.25; k+=(s.rgb-q)*X[0]*1.6; if(X[1]!=0.){ vec3 w=vec3(0); for(int i=0;i<12;i++){ float g=float(i)*.5236; w+=one(c+vec2(cos(g),sin(g))*14.*px).rgb; } k+=(lum(s.rgb)-lum(w/12.))*X[1]*.9; } k=clamp(k,0.,1.); }
 k=grade(k,A); if(useH==1)k=hsl(k); if(useCT==1){ k=vec3(texture(CT,vec2(k.r*.996+.002,.5)).r,texture(CT,vec2(k.g*.996+.002,.5)).g,texture(CT,vec2(k.b*.996+.002,.5)).b); }
 if(Famt>0.){ vec3 g=grade(k,F); float l=lum(g); vec3 t=mix(Flo,Fhi,smoothstep(0.,1.,l)); g=mix(g,mix(t*l*1.25+Flo*(1.-l)*.55,t,l*l*.4),Ftint); k=mix(k,clamp(g,0.,1.),Famt); }
 if(X[2]!=0.){ float g=smoothstep(.35,.95,length(u-.5)*1.3); k=X[2]>0.?k*(1.-g*X[2]):mix(k,vec3(1),g*-X[2]); } if(X[3]>0.)k+=(h1(floor(v*res/1.5)+fract(T)*vec2(91.7,37.3))-.5)*X[3]*.3; k=clamp(k,0.,1.);
 float fa=a*mv*ma*op; vec3 col=k; if(stk>0.){ float sa=stk*a*ma*op*strk.a; col=mix(k,strk.rgb,sa/max(fa+sa,1e-4)); fa=min(1.,fa+sa); }
 vec3 m=mix(col,bl(d.rgb,col),d.a); o=vec4(mix(d.rgb*d.a,m,fa)/max(fa+d.a*(1.-fa),1e-4),fa+d.a*(1.-fa)); }`;

const TRANS = HEAD + `uniform sampler2D A,B; uniform float k; uniform int id; uniform vec2 res;
vec4 a(vec2 u){return texture(A,u);} vec4 b(vec2 u){return texture(B,u);} float e(float x){return x<.5?4.*x*x*x:1.-pow(-2.*x+2.,3.)/2.;}
bool in1(vec2 u){return all(greaterThanEqual(u,vec2(0)))&&all(lessThanEqual(u,vec2(1)));}
vec2 mir(vec2 u){return 1.-abs(1.-mod(u,2.));}
vec4 zb(sampler2D s,vec2 u,float z,float am){ vec4 c=vec4(0); for(int i=0;i<14;i++){ float q=z+am*float(i)/13.; c+=texture(s,mir((u-.5)*q+.5)); } return c/14.; }
vec4 db(sampler2D s,vec2 u,vec2 d){ vec4 c=vec4(0); for(int i=0;i<16;i++)c+=texture(s,mir(u+d*(float(i)/15.-.5))); return c/16.; }
void main(){ vec2 u=v; float q=e(k),as=res.x/res.y; vec2 c=(u-.5)*vec2(as,1); 
 if(id==1)o=mix(a(u),b(u),k); else if(id==2)o=k<.5?mix(a(u),vec4(0,0,0,1),k*2.):mix(vec4(0,0,0,1),b(u),k*2.-1.); else if(id==3)o=k<.5?mix(a(u),vec4(1),k*2.):mix(vec4(1),b(u),k*2.-1.);
 else if(id==4){ float r=sin(k*3.1416)*.05; vec4 s=vec4(0); for(int i=0;i<32;i++){ float t=sqrt((float(i)+.5)/32.),g=float(i)*2.4; vec2 d=vec2(cos(g)/as,sin(g))*t*r; s+=mix(a(mir(u+d)),b(mir(u+d)),smoothstep(.3,.7,k)); } o=s/32.; }
 else if(id<=8){ vec2 d=id==5?vec2(1,0):id==6?vec2(-1,0):id==7?vec2(0,1):vec2(0,-1); vec2 w=u-d*(1.-q); o=in1(w)?b(w):a(u)*vec4(vec3(1.-.4*q),1); }
 else if(id<=11){ vec2 d=id==9?vec2(1,0):id==10?vec2(-1,0):vec2(0,1); vec2 w=u+d*q; o=in1(w)?a(w):b(w-d); }
 else if(id<=14){ float x=id==12?1.-u.x:id==13?u.x:1.-u.y; o=mix(a(u),b(u),smoothstep(0.,.02,q*1.02-x)); }
 else if(id==15){ float t=smoothstep(.35,.65,k); o=mix(zb(A,u,1.-.55*q,-.18*sin(k*3.14)),zb(B,u,1.+.6*(1.-q),-.18*sin(k*3.14)),t); } else if(id==16){ float t=smoothstep(.35,.65,k); o=mix(zb(A,u,1.+.7*q,.18*sin(k*3.14)),zb(B,u,1.-.45*(1.-q),.18*sin(k*3.14)),t); }
 else if(id==17){ vec2 d=vec2(sin(k*3.14)*.35,0); o=mix(db(A,u+vec2(q*1.4,0),d),db(B,u-vec2((1.-q)*1.4,0),d),smoothstep(.4,.6,k)); }
 else if(id==18){ float t=smoothstep(.4,.6,k),g=(t<.5?q:q-1.)*2.2; float z=1.+.6*sin(k*3.14); vec2 w=c*z; w=vec2(w.x*cos(g)-w.y*sin(g),w.x*sin(g)+w.y*cos(g))/vec2(as,1)+.5; o=mix(a(mir(w)),b(mir(w)),t); }
 else if(id==19){ float r=length(c),m=length(vec2(as,1))*.5; o=mix(a(u),b(u),smoothstep(.01,0.,r-q*(m+.01))); } else if(id==20){ float g=(atan(c.x,-c.y)+3.14159)/6.28318; o=mix(a(u),b(u),smoothstep(0.,.01,k*1.01-g)); }
 else if(id==21){ float x=fract(u.x*8.); o=mix(a(u),b(u),smoothstep(0.,.03,q*1.03-x)); } else if(id==22){ vec2 g=floor(u*vec2(9.*as,9.)); o=mix(a(u),b(u),smoothstep(0.,.2,k*1.2-h1(g))); } else if(id==23){ o=mix(a(u),b(u),smoothstep(.01,0.,abs(c.x)+abs(c.y)-q*(as+1.)*.52)); }
 else if(id==24){ float f=pow(sin(k*3.1416),3.); o=mix(a(u),b(u),step(.5,k))+vec4(vec3(f),0); } else if(id==25){ float n=ns(u*vec2(3,2)+k*2.); float f=sin(k*3.1416); o=mix(a(u),b(u),smoothstep(.35,.65,k))+vec4(vec3(1.,.52,.16)*f*f*(n*1.6+.2),0); }
 else if(id==26){ float f=sin(k*3.1416); float l=floor(u.y*24.); float j=(h1(vec2(l,floor(k*16.)))-.5)*.25*f; vec2 w=mir(u+vec2(j,0)); float t=step(.5,k+(h1(vec2(l,3.))-.5)*.4); vec4 x=mix(a(w),b(w),t),y=mix(a(mir(w+vec2(.02*f,0))),b(mir(w+vec2(.02*f,0))),t); o=vec4(y.r,x.g,x.b,1); }
 else if(id==27){ float n=mix(220.,14.,sin(k*3.1416)); vec2 g=vec2(n*as,n); vec2 w=(floor(u*g)+.5)/g; o=mix(a(w),b(w),step(.5,k)); } else if(id==29){ float p=(u.x*.32+1.-u.y)/1.32,q=k*1.16-.08; float m=smoothstep(q+.004,q-.004,p); vec2 w=mir(u-vec2(0,.045*(1.-k)*(1.-m))); vec4 x=a(u),y=b(mir(u+vec2(0,.05*(1.-k)))); float sh=smoothstep(.09,0.,p-q)*step(q,p)*(1.-k); o=mix(x*(1.-.55*sh),y,m)+vec4(vec3(1.,.93,.82)*smoothstep(.012,0.,abs(p-q))*.55*sin(k*3.1416),0); }
 else if(id==30){ float p=u.x*.8+u.y*.35,q1=k*2.6-.45,q2=q1-1.1; float d=smoothstep(q1+.22,q1-.12,p),l=smoothstep(q2+.3,q2-.05,p); vec4 x=a(u),y=b(u); o=mix(x*(1.-.97*d),y*(.03+.97*l),step(.5,smoothstep(.45,.5,k))*step(.5,d)); } else { float r=length(c); float f=sin(k*3.1416); vec2 w=mir(u+c*sin(r*32.-k*18.)*.035*f); o=mix(a(w),b(w),smoothstep(.2,.8,k)); } o.a=1.; }`;

const FXS = HEAD + `uniform sampler2D A; uniform int id; uniform float am,t,p; uniform vec2 res;
vec2 mir(vec2 u){return 1.-abs(1.-mod(u,2.));} vec4 s(vec2 u){return texture(A,mir(u));}
void main(){ vec2 u=v; float as=res.x/res.y; vec2 c=(u-.5)*vec2(as,1); vec4 z=texture(A,u); o=z;
 if(id==1||id==29){ vec4 q=vec4(0); float n=0.; float r=id==1?.06*am:.05; for(int i=0;i<48;i++){ float d=sqrt((float(i)+.5)/48.),g=float(i)*2.4; vec4 w=s(u+vec2(cos(g)/as,sin(g))*d*r); if(id==29)w.rgb*=smoothstep(.45,.95,lum(w.rgb)); q+=w; } q/=48.; o=id==1?q:vec4(1.-(1.-z.rgb)*(1.-q.rgb*am*2.2),1); }
 else if(id==2){ float k=pow(1.-fract(t*2.),3.)*am*.22; o=s((u-.5)*(1.-k)+.5); } else if(id==3){ vec2 d=vec2(ns(vec2(t*17.,1))-.5,ns(vec2(1,t*19.))-.5)*am*.09; o=s((u-.5)*(1.-am*.06)+.5+d); }
 else if(id==4){ o.rgb+=am*pow(max(0.,1.-t*2.2),2.); } else if(id==5){ o.rgb=mix(z.rgb,vec3(1),am*step(.5,fract(t*6.))*.85); } else if(id==6){ vec2 d=vec2(.022*am,0)*(1.+.5*sin(t*5.)); o=vec4(s(u+d).r,z.g,s(u-d).b,1); }
 else if(id==7){ float g=step(.45,h1(vec2(floor(t*9.),2.))); float l=floor(u.y*18.); float j=(h1(vec2(l,floor(t*14.)))-.5)*step(.6,h1(vec2(l,floor(t*11.)+4.)))*.3*am*g; vec2 w=u+vec2(j,0); float d=.012*am*g; o=vec4(s(w+vec2(d,0)).r,s(w).g,s(w-vec2(d,0)).b,1); }
 else if(id==8){ float w=sin(u.y*8.+t*3.)*.002*am+(h1(vec2(floor(u.y*220.),floor(t*30.)))-.5)*.006*am; vec2 q=u+vec2(w,0); vec3 k=vec3(s(q+vec2(.005*am,0)).r,s(q).g,s(q-vec2(.006*am,0)).b); k=mix(k,vec3(lum(k)),.25*am); k*=1.-.16*am*step(.5,fract(u.y*res.y/4.)); k+=(h1(u*res+t)-.5)*.14*am; k+=.1*am*smoothstep(.03,0.,abs(u.y-fract(t*.17))); o=vec4(k,1); }
 else if(id==9){ vec3 k=z.rgb; float f=floor(t*14.); k*=1.+.1*am*(h1(vec2(f,1))-.5); k+=(h1(u*res*.7+f)-.5)*.2*am; float x=h1(vec2(f,7.)); k+=am*.45*smoothstep(.0016,0.,abs(u.x-x))*step(.4,h1(vec2(f,3))); vec2 b=vec2(h1(vec2(f,11.)),h1(vec2(f,12.))); k-=am*.6*smoothstep(.012,.007,length((u-b)*vec2(as,1)))*step(.55,h1(vec2(f,5))); k*=1.-am*.7*smoothstep(.4,.95,length(u-.5)*1.35); o=vec4(mix(k,vec3(lum(k))*vec3(1.08,1.,.86),.35*am),1); }
 else if(id==10){ o=s(vec2(u.x<.5?u.x:1.-u.x,u.y)*vec2(1.,1.)+vec2(.25,0)*0.); } else if(id==11){ o=texture(A,fract(u*2.)); } else if(id==12){ float n=as<1.?1.:0.; vec2 w=n>.5?vec2(u.x,(fract(u.y*3.)/3.)+.333):vec2(fract(u.x*3.)/3.+.333,u.y); o=texture(A,w); }
 else if(id==13){ float r=length(c),g=atan(c.y,c.x)+t*.25*am,m=1.0472; g=abs(mod(g,m)-m*.5); o=s(vec2(cos(g),sin(g))*r/vec2(as,1)+.5); } else if(id==14){ float n=mix(160.,18.,am); vec2 g=vec2(n*as,n); o=texture(A,(floor(u*g)+.5)/g); }
 else if(id==15){ float r=length(c)*1.6; vec2 w=(u-.5)*(1.-am*.55*(1.-r*r)); o=s(w+.5); } else if(id==16){ o=s(u+vec2(sin(u.y*14.+t*5.),cos(u.x*12.+t*4.))*.02*am); }
 else if(id==17){ float n=ns(vec2(u.x*1.6+t*.35,u.y*1.4-t*.2)),q=smoothstep(.45,1.,n)*am; o.rgb=1.-(1.-z.rgb)*(1.-vec3(1.,.45,.14)*q*(.6+.9*abs(u.x-.5))); }
 else if(id==18){ vec2 e=1.5/res; float gx=lum(s(u+vec2(e.x,0)).rgb)-lum(s(u-vec2(e.x,0)).rgb),gy=lum(s(u+vec2(0,e.y)).rgb)-lum(s(u-vec2(0,e.y)).rgb); float g=smoothstep(.05,.3,length(vec2(gx,gy))*1.6); vec3 k=mix(vec3(.82,1.,.09),vec3(.1,.9,1.),.5+.5*sin(t*2.+u.y*6.)); o.rgb=mix(z.rgb,z.rgb*.18+k*g*1.3,am); }
 else if(id==19){ float n=mix(12.,3.,am); o.rgb=mix(z.rgb,floor(z.rgb*n+.5)/n,min(1.,am*1.6)); } else if(id==20){ float n=mix(190.,70.,am); vec2 g=mat2(.866,-.5,.5,.866)*(u*vec2(as,1)*n); vec2 w=fract(g)-.5; float l=lum(z.rgb); float d=smoothstep(.06,-.06,length(w)-sqrt(1.-l)*.62); o.rgb=mix(z.rgb,mix(vec3(.96),z.rgb*.35,d),.85); }
 else if(id==21){ vec4 q=vec4(0); for(int i=0;i<20;i++)q+=s((u-.5)*(1.-am*.3*float(i)/19.)+.5); o=mix(z,q/20.,smoothstep(.05,.4,length(c))); } else if(id==22){ float g=sin(t*.8)*am*.25,k=1.-am*.28; vec2 w=vec2(c.x*cos(g)-c.y*sin(g),c.x*sin(g)+c.y*cos(g))*k/vec2(as,1); o=s(w+.5); }
 else if(id==23){ o.rgb=mix(z.rgb,1.-z.rgb,am); } else if(id==24){ vec2 q=vec2(sin(t*.7)*.12,cos(t*.9)*.1); float d=length(c-q); o.rgb=z.rgb*mix(1.,mix(1.15,.08,smoothstep(.18,.5,d)),am); }
 else if(id==25||id==27){ float k=0.; for(int L=0;L<4;L++){ float q=float(L)+1.; vec2 g=u*vec2(as,1)*(5.+q*4.)+vec2(sin(t*.5+q)*.6,(id==25?-1.:.25)*t*(1.8-q*.25)); vec2 i=floor(g),f=fract(g)-.5; vec2 r=vec2(h1(i+q*7.),h1(i+q*13.))-.5; float tw=id==27?.5+.5*sin(t*3.+r.x*40.):1.; k+=smoothstep(.13,.02,length(f-r*.6))*step(.35,h1(i+q))*tw/q; } o.rgb+=k*am*(id==25?vec3(.95,.97,1.):vec3(1.,.85,.5)); }
 else if(id==26){ float k=0.; for(int L=0;L<3;L++){ float q=float(L)+1.; vec2 g=vec2(u.x*as*(34.+q*20.)+u.y*3.,u.y*(2.+q)-t*(6.+q)*.8); vec2 i=floor(g); float r=h1(i+q*9.); k+=step(.86,r)*smoothstep(.5,.05,abs(fract(g.x)-.5))*smoothstep(0.,.5,fract(g.y))*smoothstep(1.,.6,fract(g.y))/q; } o.rgb=z.rgb*(1.-.22*am)+k*am*.5; }
 else if(id==28){ float h=(1.-min(1.,as/2.39))*.5; if(as<1.)h=.12; o.rgb*=step(h*min(1.,am*1.6),u.y)*step(u.y,1.-h*min(1.,am*1.6)); } else if(id==30){ vec2 q=c*(1.+dot(c,c)*.18*am); vec2 w=q/vec2(as,1)+.5; vec3 k=texture(A,w).rgb; float i=step(0.,w.x)*step(w.x,1.)*step(0.,w.y)*step(w.y,1.); vec3 m=vec3(.75)+.5*vec3(step(fract(w.x*res.x/3.),.33),step(abs(fract(w.x*res.x/3.)-.5),.17),step(.66,fract(w.x*res.x/3.))); k=mix(k,k*m*(1.-.2*step(.5,fract(w.y*res.y/3.))),am*.8); k*=1.-am*.6*smoothstep(.35,.8,length(c/vec2(as,1))); o=vec4(k*i,1); }
 o=vec4(clamp(o.rgb,0.,1.),1); }`;
const BLUR = HEAD + `uniform sampler2D A; uniform vec2 d; void main(){ vec4 s=texture(A,v)*.2270270; s+=(texture(A,v+d*1.3846)+texture(A,v-d*1.3846))*.3162162; s+=(texture(A,v+d*3.2308)+texture(A,v-d*3.2308))*.0702703; o=s; }`;
const COPY = HEAD + `uniform sampler2D A; uniform vec4 bg; uniform float dim; void main(){ vec4 c=texture(A,v); o=vec4(mix(bg.rgb,c.rgb,c.a)*dim,1); }`;

export const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1], byId = l => Object.fromEntries(l.map((x, i) => [x.id ?? x[0], x.n ?? i]));
const FN = byId(EFFECTS), TN = byId(TRANSITIONS), BN = byId(BLENDS), MN = byId(MASKS), FI = Object.fromEntries(FILTERS.map(f => [f.id, f]));

export class GL {
  constructor(canvas) {
    this.cv = canvas; const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!g) throw new Error('webgl2');
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); this.onrestore?.(); }); this.init();
  }
  init() {
    const g = this.g; this.P = {}; this.T = new Map(); this.fb = {}; const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.disable(g.BLEND);
    this.maxTex = g.getParameter(g.MAX_TEXTURE_SIZE); this.white = this.tex(); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  }
  prog(n) { if (this.P[n]) return this.P[n]; const g = this.g, p = g.createProgram(), sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(n + ': ' + g.getShaderInfoLog(x)); g.attachShader(p, x); }; sh(g.VERTEX_SHADER, VS); sh(g.FRAGMENT_SHADER, { layer: LAYER, trans: TRANS, fx: FXS, blur: BLUR, copy: COPY }[n]); g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p); const u = {}, c = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < c; i++) { const a = g.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = [g.getUniformLocation(p, a.name), a.type, a.size]; } return this.P[n] = { p, u }; }
  tex() { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }
  // Uploads a picture under a name; ver avoids repeated uploads
  upload(key, src, ver) { const g = this.g; let t = this.T.get(key); if (!t) this.T.set(key, t = { t: this.tex() }); else if (ver !== undefined && t.ver === ver) return t.t; g.bindTexture(g.TEXTURE_2D, t.t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.BROWSER_DEFAULT_WEBGL); if (src.a) { g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, src.w, src.h, 0, g.RED, g.UNSIGNED_BYTE, src.a); } else if (src.lut) { g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 256, 1, 0, g.RGBA, g.UNSIGNED_BYTE, src.lut); } else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); t.ver = ver; return t.t; }
  drop(pre) { for (const [k, t] of this.T) if (k.startsWith(pre)) { this.g.deleteTexture(t.t); this.T.delete(k); } }
  buf(n, w, h) { const g = this.g; let f = this.fb[n]; if (f && f.w === w && f.h === h) return f; if (f) { g.deleteTexture(f.t); g.deleteFramebuffer(f.f); } f = this.fb[n] = { w, h, t: this.tex(), f: g.createFramebuffer() }; g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.bindFramebuffer(g.FRAMEBUFFER, f.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, f.t, 0); return f; }
  clear(f, c = [0, 0, 0, 0]) { const g = this.g; g.bindFramebuffer(g.FRAMEBUFFER, f.f); g.viewport(0, 0, f.w, f.h); g.clearColor(...c); g.clear(g.COLOR_BUFFER_BIT); }
  run(n, dst, U) { const g = this.g, { p, u } = this.prog(n); g.bindFramebuffer(g.FRAMEBUFFER, dst ? dst.f : null); g.viewport(0, 0, dst ? dst.w : this.cv.width, dst ? dst.h : this.cv.height); g.useProgram(p); let unit = 0; U.flip = dst ? 0 : 1;
    for (const k in u) { const [l, ty, sz] = u[k], v = U[k]; if (ty === g.SAMPLER_2D) { g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, v || this.white); g.uniform1i(l, unit++); continue; } if (ty === g.INT) g.uniform1i(l, v || 0); else if (ty === g.FLOAT) sz > 1 ? g.uniform1fv(l, v || new Float32Array(sz)) : g.uniform1f(l, v || 0); else if (ty === g.FLOAT_VEC2) g.uniform2fv(l, v || [0, 0]); else if (ty === g.FLOAT_VEC3) g.uniform3fv(l, v || new Float32Array(3 * sz)); else if (ty === g.FLOAT_VEC4) g.uniform4fv(l, v || [0, 0, 0, 0]); else if (ty === g.FLOAT_MAT3) g.uniformMatrix3fv(l, false, v || ID); }
    g.activeTexture(g.TEXTURE0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
  // Draws one layer over buffer `d.cur`; returns the swapped pair
  layer(pair, L) { const [cur, nxt] = pair; this.run('layer', nxt, { ...L, D: cur.t, res: [cur.w, cur.h] }); return [nxt, cur]; }
  static look(it, over) { // uniforms for adjustments and filters
    const A = new Float32Array(13), F = new Float32Array(13), X = new Float32Array(6), a = it.adj || {}, U = { A, F, X }; ADJ.forEach(([k], i) => A[i] = (a[k] || 0) / 100); const f = it.filt && FI[it.filt.id], q = f ? (it.filt.amt ?? 80) / 100 : 0; const det = k => (a[k] || 0) / 100 + (f?.adj[k] || 0) / 100 * q;
    X[0] = det('sharp'); X[1] = det('clar'); X[2] = det('vig'); X[3] = det('grain'); X[4] = det('den'); X[5] = det('skin'); if (f) { ADJ.forEach(([k], i) => F[i] = (f.adj[k] || 0) / 100); U.Famt = q; U.Ftint = f.amt; U.Flo = f.lo || [0, 0, 0]; U.Fhi = f.hi || [1, 1, 1]; } else U.Fhi = [1, 1, 1];
    if (it.hsl?.some(h => h.some(v => v))) { U.useH = 1; U.H = new Float32Array(it.hsl.flat().map(v => v / 100)); } return Object.assign(U, over); }
  effect(pair, it, t, L) { const [cur, nxt] = pair, id = FN[it.fx]; if (!id) return pair; this.run('fx', nxt, { A: cur.t, id, am: (it.amt ?? 50) / 100, t: t * (it.sp ?? 1), p: t / L, res: [cur.w, cur.h] }); return [nxt, cur]; }
  trans(dst, a, b, id, k) { this.run('trans', dst, { A: a.t, B: b.t, id: TN[id] || 1, k, res: [dst.w, dst.h] }); }
  blend(n) { return BN[n] || 0; } mask(n) { return MN[n] ?? -1; }
  free() { this.g.getExtension('WEBGL_lose_context')?.loseContext(); }
}
export function curveLut(c) { // monotone cubic through points → 256 RGBA
  const ev = P => { const n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / Math.max(1e-5, P[i + 1][0] - P[i][0])); m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]); return x => { if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, u = t * t, w = u * t; return (2 * w - 3 * u + 1) * P[i][1] + (w - 2 * u + t) * h * m[i] + (-2 * w + 3 * u) * P[i + 1][1] + (w - u) * h * m[i + 1]; }; };
  const f = ['m', 'r', 'g', 'b'].map(k => ev(c[k] || [[0, 0], [1, 1]])), o = new Uint8Array(1024); for (let i = 0; i < 256; i++) { for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.max(0, Math.min(255, Math.round(f[0](Math.max(0, Math.min(1, f[k + 1](i / 255)))) * 255))); o[i * 4 + 3] = 255; } return o;
}
