"""Build textures / text masks from the ORIGINAL reference pixels only (perspective-corrected working copies).
usage: python 02_textures.py <project_dir> <c16.npy>"""
import cv2,numpy as np,sys,os
PR=sys.argv[1];c16=np.load(sys.argv[2]);T=PR+'/textures/'
def L(i):return cv2.imread(f'{PR}/refs/{i:02}.webp',cv2.IMREAD_COLOR)
def sv(n,a):cv2.imwrite(T+n+'.png',np.clip(a,0,255).astype(np.uint8))
def crop(i,x0,y0,x1,y1):return L(i)[y0:y1,x0:x1].astype(np.float32)
def flat(a,s,keep=0.):
    b=cv2.GaussianBlur(a,(0,0),s,borderType=cv2.BORDER_REFLECT);m=a.reshape(-1,3).mean(0);return a/np.maximum(b,1)*m
def mirror(a):
    a=np.hstack([a,a[:,::-1]]);return np.vstack([a,a[::-1]])
def tone(a,rgb,con=1.):
    m=a.reshape(-1,3).mean(0);t=np.array(rgb[::-1],np.float32);return t*(1+(a/m-1)*con)
def quad(i,pts,w,h,ss=1):
    M=cv2.getPerspectiveTransform(np.float32(pts),np.float32([[0,0],[w,0],[w,h],[0,h]]));return cv2.warpPerspective(L(i),M,(w,h),flags=cv2.INTER_CUBIC).astype(np.float32)
from scipy.ndimage import gaussian_filter
gwrap=lambda a,s:gaussian_filter(a,s,mode='wrap')
rng=np.random.default_rng(3)
# --- materials (albedo, sRGB) ---
w=flat(crop(13,1140,150,1532,850),60);w=cv2.resize(w,None,fx=1.5,fy=1.5,interpolation=cv2.INTER_CUBIC)
sv('wood_a',tone(mirror(w),(222,192,160),1.5))
w2=flat(crop(5,135,60,440,780),40);w2=cv2.resize(w2,None,fx=1.5,fy=1.5,interpolation=cv2.INTER_CUBIC)
sv('wood_b',tone(mirror(w2),(212,180,146),1.6))
s=flat(crop(2,1205,190,1465,500),40);s2=flat(crop(2,925,190,1040,800),40)
sv('stucco',tone(mirror(cv2.resize(s,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC)),(226,210,184),1.15))
h=512;q1=gwrap(rng.normal(0,1,(h,h)),1.6);q2=gwrap(rng.normal(0,1,(h,h)),2.6);q1/=q1.std();q2/=q2.std()
gs=np.full((h,h,3),(130,150,170),np.float32);gs[q1>.55]=(88,100,114);gs[q2>1.0]=(170,188,204);gs[q1<-1.3]=(60,66,76);sv('granite_stair',cv2.GaussianBlur(gs,(0,0),.8))
gg=np.full((h,h,3),(158,152,150),np.float32);gg[q1>.5]=(92,88,88);gg[q2>1.1]=(196,192,190);gg[q1<-1.2]=(58,56,56);sv('granite',cv2.GaussianBlur(gg,(0,0),.8))
v=flat(crop(16,40,320,200,520),30);sv('velvet',tone(mirror(cv2.resize(v,None,fx=1.6,fy=1.6,interpolation=cv2.INTER_CUBIC)),(134,34,54),.8))
v=flat(crop(15,195,345,315,425),40);sv('velvet_big',tone(mirror(cv2.resize(v,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC)),(134,34,54),1.))
sl=flat(crop(17,90,250,640,600),40);sv('slate',tone(mirror(cv2.resize(sl,None,fx=1.5,fy=1.5)),(66,64,64),1.1))
st=crop(8,40,120,540,760);st=flat(st,50);# horizontal brush
st=cv2.resize(cv2.GaussianBlur(st,(0,0),sigmaX=6,sigmaY=.6),None,fx=2,fy=2);n=rng.normal(0,1,st.shape[:2]).astype(np.float32);n=cv2.GaussianBlur(n,(0,0),sigmaX=60,sigmaY=.7);st=st*(1+.05*n[...,None]/n.std());sv('steel',tone(mirror(st),(170,164,155),.38))
fl=flat(crop(16,300,690,540,850),25);fl=mirror(cv2.resize(fl,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC))
def tiles(rgb,n=2,px=1024):
    a=cv2.resize(tone(fl,rgb,.8),(px,px));t=px//n
    c=gwrap(rng.normal(0,1,(px,px)),(14,70));a=a*(1+.018*(c/c.std()))[...,None]
    for i in range(n):
        for j in range(n):a[i*t:(i+1)*t,j*t:(j+1)*t]*=1+rng.uniform(-.018,.018)
    for k in range(n):a[k*t:k*t+3]*=.72;a[:,k*t:k*t+3]*=.72
    return a
sv('tile_floor',tiles((206,190,168)))
# paving: running-bond bricks with colours measured from ref 01
pav=L(1)[715:765,100:1400].reshape(-1,3).astype(np.float32);px=1024;a=np.zeros((px,px,3),np.float32);bh,bw=64,128
base=np.array([112,120,140],np.float32)*.95
for r in range(px//bh):
    for k in range(px//bw+1):
        x=k*bw-(r%2)*bw//2;col=base*(1+rng.normal(0,.075))*(1+rng.normal(0,.012,3));x0=max(x,0);a[r*bh:(r+1)*bh,x0:x+bw]=col
    if r%2:a[r*bh:(r+1)*bh,px-bw//2:]=a[r*bh:(r+1)*bh,0:bw//2][:, :]
a*=(1+.06*rng.normal(0,1,(px,px,1)))
for r in range(px//bh):
    a[r*bh:r*bh+4]*=.55
    for k in range(px//bw+1):
        x=(k*bw-(r%2)*bw//2)%px;a[r*bh:(r+1)*bh,x:x+4]*=.55
sv('paving',cv2.GaussianBlur(a,(0,0),.8))
n=rng.normal(0,1,(px,px)).astype(np.float32);n2=gwrap(rng.normal(0,1,(px,px)),40)
sv('asphalt',np.array([70,78,86],np.float32)*(1+.16*cv2.GaussianBlur(n,(0,0),.9)/.35*.5+.07*n2/n2.std())[...,None])
fg=flat(crop(11,20,100,280,820),50);sv('frost',cv2.resize(cv2.GaussianBlur(tone(fg,(172,184,160),.5),(0,0),3),(256,512)))
# --- masks ---
def smask(m,lo,hi):return np.clip((m-lo)/(hi-lo),0,1)*255
# facade sign: letters (dark cores) + halo field
k=8;a=crop(1,585,408,1172,460);A=cv2.resize(a,None,fx=k,fy=k,interpolation=cv2.INTER_LANCZOS4);
G=A[...,1];R=A[...,2]
halo=R-1.0*A[...,0] # yellow-ness
lm=cv2.GaussianBlur(cv2.dilate(G,cv2.getStructuringElement(2,(41,41))),(0,0),8);ratio=G/lm
best=ratio.copy();cand=(ratio<.60).astype(np.uint8);cand[:16]=1;cand[-36:]=1
nl,lab,stt,_=cv2.connectedComponentsWithStats(cand,connectivity=4)
keep=np.zeros_like(cand)
for j in range(1,nl):
    x,y,ww,hh,ar=stt[j]
    if y>16 and y+hh<G.shape[0]-36 and ar>120 and x<4150 and np.percentile(R[lab==j],30)<155 and np.percentile(G[lab==j],30)<88: keep|=(lab==j).astype(np.uint8)
m=smask(-ratio,-.70,-.55)*(cv2.dilate(keep,np.ones((11,11)))>0)
sv('m_sign',cv2.GaussianBlur(m,(0,0),1.5));sv('_sign_up',A)
# red family sign from 02 (hi-res), red "afrad" from 01
def redmask(i,box,k,lo,hi):
    a=cv2.resize(crop(i,*box),None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC);return a,smask(a[...,2]*.5+a[...,1]*.5,lo,hi)
a,m=redmask(2,(560,85,870,225),4,135,150);sv('m_families',m)
a,m=redmask(1,(712,508,769,549),16,130,160);m=m*(a[...,2]-a[...,0]>90);sv('m_singles',m);sv('_singles_up',a)
# table logo (ref 16) rectified through calibrated camera, table coords +-0.3m
p=c16[:4];cc=c16[4:6];kk=c16[6]
f,pitch,yaw,roll=p;cp,sp,cy,sy=np.cos(pitch),np.sin(pitch),np.cos(yaw),np.sin(yaw)
fw=np.array([sy*cp,cy*cp,-sp]);rt=np.array([cy,-sy,0]);dn=np.cross(fw,rt);RR=np.stack([rt*np.cos(roll)+dn*np.sin(roll),-rt*np.sin(roll)+dn*np.cos(roll),fw],1)
N=3072;yy,xx=np.mgrid[0:N,0:N];X=(xx+.5)/N*.6-.3;Y=.3-(yy+.5)/N*.6
W=np.stack([X+cc[0]*kk,Y+cc[1]*kk,-np.full_like(X,kk)],-1)@RR
mx=(W[...,0]/W[...,2]*f+768).astype(np.float32);my=(W[...,1]/W[...,2]*f+432).astype(np.float32)
im=L(16).astype(np.float32);sat=im[...,2]-im[...,0]
o=cv2.remap(sat,mx,my,cv2.INTER_CUBIC);o=cv2.GaussianBlur(o,(0,0),4);m=smask(o,100,135)
ok=(X**2+Y**2<.283**2)&(Y<.2)&(X<.215);ok&=~((X>.05)&(Y>.19));m=m*ok
q=np.zeros_like(m,np.uint8);nl,lab,stt,_=cv2.connectedComponentsWithStats((m>127).astype(np.uint8))
for j in range(1,nl):
    if stt[j,4]>400:q[lab==j]=1
q=cv2.dilate(q,np.ones((9,9)));sv('m_table',m*q);sv('_table_rect',cv2.resize(cv2.remap(im,mx,my,cv2.INTER_CUBIC),(1024,1024)))

# --- signage / decals: straight perspective crops of the originals ---
def up(a,k,sharp=.6):
    a=cv2.resize(a,None,fx=k,fy=k,interpolation=cv2.INTER_LANCZOS4);b=cv2.GaussianBlur(a,(0,0),k*.8);return a+(a-b)*sharp
# licence board (03). top-right corner is outside the photo -> plain board colour there
img=cv2.copyMakeBorder(L(3),200,0,0,0,cv2.BORDER_CONSTANT,value=(0,0,0)).astype(np.float32)
src=np.float32([(855,247),(1413,48),(1413,990),(850,827)]);H0=1400
M=cv2.getPerspectiveTransform(src,np.float32([[0,0],[1000,0],[1000,H0],[0,H0]]))
d=cv2.perspectiveTransform(np.float32([[(972,422),(1085,410),(1080,613),(970,609)]]),M)[0]
asp=((d[1,0]-d[0,0])+(d[2,0]-d[3,0]))/((d[3,1]-d[0,1])+(d[2,1]-d[1,1]));W0=int(1000*.71/asp);print('board W/H',W0/H0)
b=cv2.warpPerspective(img,cv2.getPerspectiveTransform(src,np.float32([[0,0],[W0,0],[W0,H0],[0,H0]])),(W0,H0),flags=cv2.INTER_CUBIC).astype(np.float32)
sv('_board_raw',b)
# load sign, floor display, number plate, sticker, small stickers
sv('load_sign',up(crop(6,1109,271,1257,345),6));sv('display0',up(crop(6,1040,203,1088,346),5))
sv('plate1',up(crop(13,897,210,1080,314),5));sv('open_sticker',up(crop(2,616,394,672,420),6));sv('no_lift',up(crop(11,887,153,929,198),6))
sv('neigh_sign',up(crop(1,0,376,70,440),6));sv('logo_disc',up(crop(1,1114,414,1154,454),10,.3))
sv('strip_l',quad(10,[(440,0),(464,0),(506,800),(488,800)],160,1700));sv('strip_r',quad(10,[(1090,0),(1138,0),(1080,800),(1042,800)],200,1700))
a7=quad(7,[(36,233),(276,233),(276,540),(36,540)],960,1228);a9=quad(9,[(0,-2),(311,2),(390,343),(134,347)],960,1028)
st=a7.copy();st[206:]=a9[6:];sv('sticker',st+.5*(st-cv2.GaussianBlur(st,(0,0),2.5)))
def btn(cx,cy,w,h):return up(crop(8,int(cx-w/2),int(cy-h/2),int(cx+w/2),int(cy+h/2)),6,.5)
B={'3':(747,291,62,62),'2':(747,363,60,56),'1':(747,429,57,54),'0':(746,498,56,52),'open':(684,547,52,48),'bell':(746,555,54,48),'close':(810,563,54,48)}
for n,q in B.items():
    b_=cv2.resize(btn(*q),(384,384));sv('btn_'+n,b_)
    if n=='1':
        yy,xx=np.mgrid[0:384,0:384];r=np.hypot(xx-192,yy-192)/192;lum=b_.max(2);lit=np.clip((lum-105)/70,0,1)*(np.hypot(xx-186,yy-198)/192<.76)
        lit=np.maximum(lit,cv2.GaussianBlur(lit,(0,0),12)*.6);on=b_*(1-.6*(r<.79))[...,None]*(1-.95*lit[...,None])+lit[...,None]*np.array([22,20,255]);sv('btn_1_on',on);sv('btn_1_glow',lit*255)
def ell(i,cx,cy,w,h,N=1024):
    M=np.float32([[N/w,0,N/2-cx*N/w],[0,N/h,N/2-cy*N/h]]);return cv2.warpAffine(L(i),M,(N,N),flags=cv2.INTER_CUBIC).astype(np.float32)
be=ell(17,848.5,405.5,277,206);sv('bell_face',be+.5*(be-cv2.GaussianBlur(be,(0,0),4)))
h=quad(18,[(511,567),(1094,527),(1084,707),(516,763)],2200,820);hb=cv2.GaussianBlur(h,(0,0),2.4);h=h+1.3*(h-hb);sv('holder_front',h)
# board: flatten photo lighting, fill the part outside the photo, use the complete red logotype of ref 18
lg=h[250:650,670:2050];mk=np.clip((lg[...,2]-lg[...,0]*.6-60)/60,0,1);sv('_logo',mk*255)
yy,xx=np.mgrid[0:H0,0:W0].astype(np.float32);u=xx/W0-.5;v_=yy/H0-.5
BF=np.stack([np.ones_like(u),u,v_,u*v_,u*u,v_*v_,u**3,v_**3,u*u*v_,u*v_*v_],-1);lum=b.mean(2)
loc=cv2.morphologyEx(lum,cv2.MORPH_CLOSE,np.ones((9,9)));sel=(b[...,2]-b[...,0]<95)&(lum>60)&(np.abs(b[...,1]-lum)<14)
sel&=((yy<.30*H0)|((yy>.62*H0)&(yy<.665*H0))|(xx<.05*W0)|(yy>.955*H0));sel=cv2.erode(sel.astype(np.uint8),np.ones((9,9)))>0
sub=np.argwhere(sel)[::37];out=np.zeros_like(b)
for c in range(3):
    co=np.linalg.lstsq(BF[sub[:,0],sub[:,1]],b[sub[:,0],sub[:,1],c],rcond=None)[0];fit=np.maximum(BF@co,25);out[...,c]=b[...,c]/fit
out=np.clip(out,0,1.25)*np.array([206,220,232],np.float32)
top=int(H0*.31);keep_l=int(W0*.045);cr=np.array([206,220,232],np.float32)
out[:top,keep_l:]=cr;out[:,W0-5:]=cr
wr=int(W0*.05);bd=np.hstack([out,np.full((H0,wr,3),cr,np.float32)])
for y0_,y1_ in ((.338,.618),(.668,.945)):bd[int(y0_*H0):int(y1_*H0),W0-6:W0+6]=np.array([40,44,170])
W1=bd.shape[1];lw=int(W1*.64);lh=int(lw*lg.shape[0]/lg.shape[1]);m2=cv2.resize(mk,(lw,lh),interpolation=cv2.INTER_AREA)[...,None];x0=int(W1*.2);y0=int(H0*.165-lh/2)
bd[y0:y0+lh,x0:x0+lw]=bd[y0:y0+lh,x0:x0+lw]*(1-m2)+m2*np.array([38,34,176]);sv('board',bd);print('board final W/H',W1/H0)
# perforated door pattern (13), full height by repeating its own 215px row period
g=L(13)[142:864,281:790].astype(np.float32).max(2);g=smask(-cv2.resize(g,None,fx=3,fy=3,interpolation=cv2.INTER_CUBIC),-125,-85);g[:,:80]=0;g[:, -40:]=0
P1=215*3;e=(831-142)*3;blk=g[e-P1:e];full=np.vstack([g[:e],blk,blk])[:1166*3];full[-70:]=0;sv('m_door',full)
sv('crop18',up(L(18).astype(np.float32),2,.5))

# velvet = blotchy pile (15) x fine weave (16)
vb=cv2.imread(T+'velvet_big.png').astype(np.float32);vf=cv2.resize(cv2.imread(T+'velvet.png').astype(np.float32),(vb.shape[1],vb.shape[0]));sv('velvet_mix',vb*(vf/vf.reshape(-1,3).mean(0)))
# door slab texture for far doors
md=cv2.imread(T+'m_door.png',0)[...,None]/255.;sv('door_tex',cv2.resize(np.float32([176,204,226])*(1-md)+np.float32([28,34,40])*md,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
# glow maps (emission) from the letter masks
def glow(n,out,core,halo,sig,pad,bg=None):
    m=cv2.imread(T+n+'.png',0).astype(np.float32)/255;m=cv2.copyMakeBorder(m,pad,pad,pad,pad,cv2.BORDER_CONSTANT);g=sum(cv2.GaussianBlur(m,(0,0),s_)*w_ for s_,w_ in sig)
    o=np.clip(g,0,1)[...,None]*np.float32(halo[::-1]);o=o*(1-m[...,None])+m[...,None]*np.float32(core[::-1]);sv(out,o);print(out,o.shape)
glow('m_families','e_families',(255,96,44),(255,16,4),[(6,.75),(22,.6)],90);glow('m_singles','e_singles',(255,84,40),(255,16,4),[(8,.75),(30,.6)],40)
m=cv2.imread(T+'m_sign.png',0).astype(np.float32)/255;d=cv2.distanceTransform((m<.5).astype(np.uint8),cv2.DIST_L2,5)
gl=np.clip(1.15-d/11,0,1)[...,None]*np.float32([110,225,255])+(np.exp(-d/26)*.9)[...,None]*np.float32([4,140,238]);sv('e_sign',cv2.GaussianBlur(gl*(1-m[...,None]),(0,0),1.5))
