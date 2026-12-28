import cv2,numpy as np
from scipy.optimize import least_squares
im=cv2.imread('png/16.png').astype(float)
g=im.max(2)
# table top boundary: scan radially from centre for dark->bright (floor) or orange edge
c0=np.array([842.,500.]);pts=[]
for a in np.arange(0,360,3):
    d=np.array([np.cos(np.radians(a)),np.sin(np.radians(a))])
    for r in range(150,340):
        p=c0+d*r;x,y=p.astype(int)
        if 740<x<915 and y<330:break
        v=im[y-1:y+2,x-1:x+2].mean((0,1))
        if (v[2]>135):
            q=c0+d*(r+6); 
            if im[int(q[1]),int(q[0]),2]>110: pts.append(p);break
pts=np.array(pts);e=cv2.fitEllipse(pts.astype(np.float32));print(len(pts),e)
# ellipse sample
t=np.radians(np.arange(0,360,10));(cx,cy),(MA,ma),an=e
an=np.radians(an);E=np.c_[cx+MA/2*np.cos(t)*np.cos(an)-ma/2*np.sin(t)*np.sin(an),cy+MA/2*np.cos(t)*np.sin(an)+ma/2*np.sin(t)*np.cos(an)]
C=np.array([768,432.])
def cam(p):
    f,pitch,yaw,roll=p
    # world X right,Y fwd,Z up ; cam axes
    cp,sp,cy_,sy=np.cos(pitch),np.sin(pitch),np.cos(yaw),np.sin(yaw)
    fw=np.array([sy*cp,cy_*cp,-sp]);rt=np.array([cy_,-sy,0]);dn=np.cross(fw,rt)
    rt2=rt*np.cos(roll)+dn*np.sin(roll);dn2=-rt*np.sin(roll)+dn*np.cos(roll)
    return np.stack([rt2,dn2,fw],1) # cam->world
def plane(p,q):
    v=np.c_[(q-C)/p[0],np.ones(len(q))]@cam(p).T
    return v[:,:2]/-v[:,2:]
# floor lines parallel to Y (world): endpoints
LY=[((985,250),(1536,840)),((440,180),(190,864)),((555,170),(556,860)),((1132,505),(1262,700))]
LX=[((556,385),(385,393)),((570,625),(280,655)),((1536,630),(1325,675))]
def res(p):
    P=plane(p,E);A=np.c_[2*P,np.ones(len(P))];s=np.linalg.lstsq(A,(P**2).sum(1),rcond=None)[0]
    r=np.sqrt(abs(s[2]+s[0]**2+s[1]**2));o=list((np.linalg.norm(P-s[:2],axis=1)/r-1)*3)
    for a,b in LY:
        q=plane(p,np.array([a,b],float));d=q[1]-q[0];o.append(1.0*d[0]/np.linalg.norm(d))
    for a,b in LX:
        q=plane(p,np.array([a,b],float));d=q[1]-q[0];o.append(.5*d[1]/np.linalg.norm(d))
    o.append((p[0]-1000)/4000);return o
s=least_squares(res,[1000,.7,.15,0.]);p=s.x
print('f',p[0],'deg',np.degrees(p[1:]),np.round(res(p),3))
P=plane(p,E);cc=(P.max(0)+P.min(0))/2;rad=np.ptp(P,0)/2;R=0.30;k=R/rad.mean();print('cam height over table',k,'center',cc*k)
def tab(q):return (plane(p,np.array([q],float))[0]-cc)*k
for n,q in dict(ash_base=(652,440),bell=(1040,415),h_fl=(748,358),h_fr=(906,344),h_bl=(733,300),h_br=(884,265),lm_tl=(735,370),lux_l=(770,558),lux_r=(1005,480),near=(840,700),cam=(768,432)).items():print(n,np.round(tab(q),3))
hf=k+.5
def fl(q):return plane(p,np.array([q],float))[0]*hf-cc*k
for n,q in dict(rwall1=(985,250),rwall2=(1536,840),sofabase=(330,560),sofabase2=(440,185),jamb=(653,188),wallfar=(620,170),doorend=(975,250),tile=(555,625),tile2=(556,385)).items():print('floor',n,np.round(fl(q),3))
np.save('c16.npy',np.r_[p,cc,k])
