# Converts the original Cycles renders to web assets and draws the app icon.
import sys,os,glob
from PIL import Image,ImageDraw
src,out=sys.argv[1],'public/studios'; os.makedirs(out,exist_ok=True)
for f in glob.glob(src+'/*.png'):
    n=os.path.basename(f)[:-4]; im=Image.open(f); k='_fg' if n.endswith('_fg') else ''
    if n.endswith('_d'): im.convert('L').save(f'{out}/{n}.webp',quality=88)
    elif k:
        im=im.convert('RGBA'); y=im.split()[3].getbbox()[3]; o=Image.new('RGBA',im.size,(0,0,0,0)); o.paste(im,(0,im.size[1]-y)); o.save(f'{out}/{n}.webp',quality=88,method=5)
    else:
        im.convert('RGB').save(f'{out}/{n}.webp',quality=90,method=5)
        if n.endswith('_P'):
            t=im.convert('RGB'); w,h=t.size; c=t.crop((0,int(h*.22),w,int(h*.22)+w)).resize((240,240),Image.LANCZOS); c.save(f'{out}/{n[:-2]}_t.webp',quality=82)
S=2048; im=Image.new('RGB',(S,S),'#0F1113'); d=ImageDraw.Draw(im); L='#D1FE17'
# mark: a W cut as a film-splice, inside the safe zone
w=150; pts=[(500,690),(790,1360),(1024,860),(1258,1360),(1548,690)]
d.line(pts,fill=L,width=w,joint='curve')
for p in pts: d.ellipse((p[0]-w/2,p[1]-w/2,p[0]+w/2,p[1]+w/2),fill=L)
d.ellipse((1024-62,560-62,1024+62,560+62),fill='#FFFFFF')
for s in (512,192,180): im.resize((s,s),Image.LANCZOS).save(f'public/icon-{s}.png')
