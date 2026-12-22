from PIL import Image
import os, sys, numpy as np, json
Q=sys.argv[1]; A=sys.argv[2]; B=sys.argv[3]
os.makedirs(Q+'/diff',exist_ok=True); out={}
def dil(m,k):
    r=m.copy()
    for _ in range(k):
        s=r.copy(); s[1:]|=r[:-1]; s[:-1]|=r[1:]; s[:,1:]|=r[:,:-1]; s[:,:-1]|=r[:,1:]; r=s
    return r
for f in sorted(os.listdir(Q+'/'+A)):
    a=np.asarray(Image.open(f'{Q}/{A}/{f}').convert('RGB')).astype(int); b=np.asarray(Image.open(f'{Q}/{B}/{f}').convert('RGB')).astype(int)
    d=np.abs(a-b).max(axis=2)
    lum=a.mean(axis=2); gx=np.abs(np.diff(lum,axis=1,prepend=lum[:,:1])); gy=np.abs(np.diff(lum,axis=0,prepend=lum[:1]))
    edge=dil(np.maximum(gx,gy)>24,2)
    n10=int((d>10).sum()); off=int(((d>10)&~edge).sum()); offmax=int((d*(~edge)).max())
    out[f]=dict(max=int(d.max()),mean=round(float(d.mean()),3),gt10=n10,gt10_pct=round(100*n10/d.size,4),gt10_off_edges=off,max_off_edges=offmax)
    print(f,out[f])
    Image.fromarray(np.clip(d*8,0,255).astype('uint8')).save(f'{Q}/diff/{f}')
json.dump(out,open(Q+'/diff/summary.json','w'),indent=1)
