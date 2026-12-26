"""Fond réel de la façade (ville, mer, ciel) et assemblage de la tour. À lancer dans un dossier de travail, avec python3 :
  fond.py preparer   ciels qui éclairent la tour (dans DUC_ACTIFS) et photo de fond
  tour.py (Blender)  t_nuit.exr et t_soir.exr dans ce même dossier
  fond.py assembler  facade_nuit.png et facade_soir.png
Le sous-dossier « apercus » contient les photos à 360° de Poly Haven citées dans SOURCES.md."""
import cv2,numpy as np,sys,os
from scipy.ndimage import gaussian_filter as gf
os.environ.setdefault("OPENCV_IO_MAX_IMAGE_PIXELS",str(2**40))
V=dict(champ=48.0,u0=.4765,horizon=.80,ratio=1.6)  # mêmes valeurs que VUE dans tour.py


def persp(a,larg,du=0):
    """Vue en perspective tirée d'une photo à 360°."""
    H=round(larg/V['ratio']);f=larg/2/np.tan(np.radians(V['champ']/2));x,y=np.meshgrid(np.arange(larg)+.5-larg/2,V['horizon']*H-(np.arange(H)+.5));az=np.arctan2(x,f);el=np.arctan2(y,np.hypot(x,f))
    h,w=a.shape[:2];u=((az/(2*np.pi)+V['u0']-du)%1)*w-.5;v=(.5-el/np.pi)*h-.5
    return cv2.remap(a,u.astype('f4'),v.astype('f4'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
def nuit(p):
    l=p.max(2,keepdims=True);chaud=np.clip((p[...,2:3]-p[...,0:1]*.92)/.35,0,1)*np.clip((l-.55)/.5,0,1)
    g=(p@np.array([.11,.59,.3],'f4'))[...,None];q=g*.35+p*.65
    return q**1.5*np.array([.27,.185,.135],'f4')*(1-chaud)+np.minimum(p,1.6)*np.array([.62,1.05,1.6],'f4')*chaud*1.15
def masque_ciel(p):
    """1 = ciel. Séparation automatique entre le ciel lisse et la ville."""
    if os.path.exists('ciel_masque.npy'): return np.load('ciel_masque.npy')
    g=np.clip(p/np.percentile(p,99)*255,0,255).astype('u1');H,W=g.shape[:2];m=np.full((H,W),cv2.GC_PR_BGD,'u1');h=int(H*V['horizon'])
    m[:int(H*.50)]=cv2.GC_BGD;m[h-22:]=cv2.GC_FGD;m[:int(H*.72),:int(W*.5)]=cv2.GC_BGD
    y0=int(H*.45);s=g[y0:h+10];mm=m[y0:h+10].copy();cv2.grabCut(s,mm,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK)
    c=np.ones((H,W),'f4');c[y0:h+10]=np.isin(mm,(cv2.GC_BGD,cv2.GC_PR_BGD));c[h+10:]=0
    # le ciel touche le haut de l'image ; le reste est de la ville
    k,l=cv2.connectedComponents(c.astype('u1'),connectivity=4);c=(l==l[0,0]).astype('f4');inv=(c<.5).astype('u1');k,l,st,_=cv2.connectedComponentsWithStats(inv,connectivity=8)
    for i in range(1,k):
        if st[i,4]<40: c[l==i]=1
    c=gf(c,.7);np.save('ciel_masque.npy',c);return c
def film(x):
    """Rendu de pellicule : hautes lumières douces, contraste naturel."""
    x=np.maximum(x,0);y=x/(x+.155)*1.019*(1-np.exp(-x*9))**.25;return np.clip(y,0,1)
def couchant(c):
    """Ciel du soir plus profond ; les zones brûlées virent à l'or au lieu du jaune criard."""
    c=np.maximum(c,1e-3);l=(c@np.array([.11,.59,.3],'f4'))[...,None];n=(l/np.median(l))**1.55*np.median(l)*.62;k=np.clip((l-1.1)/2.5,0,1)
    d=l+(c-l)*1.25;d=np.maximum(d,.12*l)*n/l;or_=n*np.array([.42,.86,1.35],'f4');return (d*(1-k*.85)+or_*k*.85).astype('f4')
def assembler(m):
    p=np.maximum(np.load('plaque_durban.npy').astype('f4'),1e-3);H,W=p.shape[:2];h=int(H*V['horizon'])
    # petite enseigne effacée
    p[978:1000,1432:1452]=p[1004:1026,1432:1452]
    z=p[1174:1194,2050:2126];z[:]=gf(z,(0,16,0))
    t=np.load(f't_{m}.npy')[...,[2,1,0,3]].astype('f4')
    if t.shape[1]!=W: t=cv2.resize(t,(W,H),interpolation=cv2.INTER_AREA if t.shape[1]>W else cv2.INTER_CUBIC)
    yy=np.arange(H)[:,None].astype('f4');eau=np.clip((yy-(h+48))/6,0,1)[...,None]
    if m=='nuit': f=nuit(p);expo=1.15
    else:
        c=masque_ciel(p)[...,None];b=cv2.imread('apercus/the_sky_is_on_fire_8k.hdr',-1);ciel=couchant(persp(b,W,-.215))
        lum=(p@np.array([.11,.59,.3],'f4'))[...,None];d=lum*.45+p*.55;ville=d**1.25*np.array([.20,.215,.33],'f4');l=p.max(2,keepdims=True);ch=np.clip((p[...,2:3]-p[...,0:1]*.92)/.35,0,1)*np.clip((l-.6)/.5,0,1);ville=ville*(1-ch)+p*np.array([.4,.8,1.3],'f4')*ch*.8
        x=np.arange(W)[None,:,None];brume=np.exp(-np.maximum(0,h-yy)/70.)[...,None]*.20;hz=gf(ciel[h-60:h-20].mean(0),(40,0))[None];ville=ville*(1-brume)+hz*.5*brume
        # la mer garde ses vagues et prend les couleurs du couchant
        prof=np.clip((yy-h)/(H-h),0,1);mir=gf(ciel[np.clip((h-(yy[:,0]-h)*2.2-14).astype(int),0,H-1)],(10,26,0));base=gf(lum,(30,60,0));vag=np.clip(lum/base,.4,2.4)
        mer=mir*vag**1.7*(.40-.13*prof[...,None])*np.array([1.,.93,.95],'f4');ec=np.clip((lum/base-1.22)/.3,0,1);mer=mer*(1-ec*.4)+hz*.26*ec*vag
        sable=np.clip((p[...,2:3]/(p[...,0:1]+1e-4)-.93)/.12,0,1);sable=gf(sable,(3,6,0));e2=np.clip((yy-(h+3))/8,0,1)[...,None]
        jetee=((lum<.55*base)|(yy[...,None]<h+4))&(yy[...,None]<h+54);jetee=gf(jetee.astype('f4'),(.8,.8,0))
        f=ville*(1-e2)+mer*e2*(1-sable)+ville*e2*sable;f=f*(1-jetee*e2)+ville*.55*jetee*e2;f=f*(1-c)+ciel*c;expo=.27
    f=np.maximum(f,0)
    # reflet de la tour : image renversée, étirée et brisée par les vagues
    y0=h+10;r=np.zeros_like(t);src=(y0-(np.arange(y0,H)-y0)*1.0).astype('f4');rng=np.random.default_rng(3)
    prof=(np.arange(y0,H)-y0)/(H-y0);br=gf(rng.normal(size=(H-y0,W)),(1.1,9));br/=br.std();amp=(3+26*prof)[:,None]
    X,Y=np.meshgrid(np.arange(W),np.arange(H-y0));dy=gf(rng.normal(size=(H-y0,W)),(1.0,16));dy/=dy.std();loc=p.max(2)[y0:];loc=np.clip(loc/gf(loc,(12,30)),.5,1.8)
    q=0
    for k in range(9): q=q+cv2.remap(t,(X+br*amp*.55+(k-4)*.6).astype('f4'),(src[:,None]-abs(dy)*amp*1.6-(k)*(1+7*prof[:,None])).astype('f4'),cv2.INTER_LINEAR)/9
    r[y0:]=gf(q,(1.2,.8,0));k=(.62-.30*np.clip((yy-y0)/(H-y0),0,1))[...,None]
    a=np.clip(r[...,3:],0,1)*eau*k;rl=np.ones((H,W,1),'f4');rl[y0:]=loc[...,None]**1.3
    f=f*(1-a)+r[...,:3]*eau*k*rl
    # tour, derrière la jetée
    haut=np.clip((h+7-yy)/2,0,1)[...,None];f=f*(1-t[...,3:]*haut)+t[...,:3]*haut
    y=f*expo;gl=sum(gf(np.clip(y-.75,0,2.5),(s,s,0))*w*(1 if m=='nuit' else .45) for s,w in ((3,.35),(14,.15),(60,.08)));y=y+gl
    im=film(y);g=im@np.array([.11,.59,.3],'f4');im=np.clip(g[...,None]+(im-g[...,None])*1.10,0,1);im=im**(1/2.2)
    x=np.linspace(-1,1,W)[None];v=1-.16*np.clip(x**2+((np.linspace(-1,1,H)[:,None])**2)*.6-.35,0,1);im*=v[...,None];im+=np.random.default_rng(1).normal(0,.0055,im.shape[:2])[...,None]
    cv2.imwrite(f'facade_{m}.png',(np.clip(im,0,1)*255).astype('u1')[:1476])
def nuit_douce(p):  # BGR : assombrit et bleuit, garde les lampes
    l=p.max(2,keepdims=True);chaud=np.clip((p[...,2:3]-p[...,0:1]*.92)/.35,0,1)*np.clip((l-.55)/.5,0,1)
    return p**1.45*np.array([.36,.215,.15],'f4')*(1-chaud)+p*np.array([.55,1.05,1.7],'f4')*chaud*1.3
def preparer():
    A=os.environ['DUC_ACTIFS']+'/'
    a=cv2.imread('apercus/durban_pier_dawn_8k.hdr',-1);a=cv2.resize(a,(4096,2048),interpolation=cv2.INTER_AREA)
    g=a[...,1:2];a=np.minimum(a,np.maximum(g*1.9,.02));mag=np.minimum(a[...,0:1],a[...,2:3])>g*1.15;a=np.where(mag,g,a);n=nuit_douce(a);h=n.shape[0];haut=n[:int(h*.42)];n[int(h*.30):int(h*.62)]=np.minimum(n[int(h*.30):int(h*.62)],2.0) # le lampadaire tout proche n'éclaire pas la tour
    cv2.imwrite(A+'tour_nuit.hdr',n.astype('f4'))
    b=cv2.imread('apercus/the_sky_is_on_fire_8k.hdr',-1);b=cv2.resize(b,(4096,2048),interpolation=cv2.INTER_AREA);b=np.roll(b,int(-.215*4096),1);cv2.imwrite(A+'tour_soir.hdr',b)
    np.save('plaque_durban.npy',persp(cv2.imread('apercus/durban_pier_dawn_16k.hdr',cv2.IMREAD_UNCHANGED),2400))
if __name__=='__main__':
    if sys.argv[1]=='preparer': preparer()
    else:
        for m in ('nuit','soir'): assembler(m)
