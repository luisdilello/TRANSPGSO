# resplandor de las luces y exportación a webp: python brillo.py entrada.png salida.webp
import sys,numpy as np
from PIL import Image,ImageFilter
a=Image.open(sys.argv[1]).convert('RGB');A=np.asarray(a).astype('f4')/255;W=a.width
H=np.asarray(a.convert('HSV')).astype('f4')/255
m=np.clip((A.max(2)-.86)/.14,0,1);yy=np.linspace(0,1,a.height)[:,None]
nieve=(H[...,1]<.12)|((yy>.62)&(H[...,1]<.3));m=m*(1-nieve*.9)
# solo brillan las luces chicas: lo grande y claro (letras) queda como salió del render
k=int(a.width/150)|1;g=Image.fromarray((m*255).astype('u1')).filter(ImageFilter.MinFilter(k)).filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MaxFilter(5));g=np.asarray(g).astype('f4')/255;m=m*(g<.05)
B=Image.fromarray((np.clip(A*m[...,None],0,1)*255).astype('u1'));O=A.copy()
for r,g in((W/520,.75),(W/170,.9),(W/60,.55)):
    b=np.asarray(B.filter(ImageFilter.GaussianBlur(r))).astype('f4')/255;O=1-(1-O)*(1-np.clip(b*g,0,1))
Image.fromarray((np.clip(O,0,1)*255).astype('u1')).save(sys.argv[2],quality=86,method=6)
