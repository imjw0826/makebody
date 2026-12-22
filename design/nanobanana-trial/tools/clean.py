# python3 tools/clean.py <png>... : make the off-white background pure white in place (needs pillow numpy scipy)
import sys, numpy as np
from PIL import Image
from scipy import ndimage as N
for f in sys.argv[1:]:
    x=np.array(Image.open(f).convert('RGB')); m=x.min(2)>=236
    l,_=N.label(m); e=np.unique(np.concatenate([l[0],l[-1],l[:,0],l[:,-1]])); bg=np.isin(l,e[e>0])
    x[bg]=255
    # enclosed background gaps (between limbs/legs of equipment): large, flat, nearly white
    l,n=N.label((x.min(2)>=246)&~bg); i=range(1,n+1); a=N.sum(l>0,l,i); mu=N.mean(x.min(2),l,i); c=N.center_of_mass(l>0,l,i)
    for k in np.where((a>400)&(mu>=251.5))[0]: x[l==k+1]=255; print('  gap',int(a[k]),'mean %.1f'%mu[k],'at',[int(v) for v in c[k]])
    # isolated specks inside the background
    l,n=N.label(~bg); sz=N.sum(~bg,l,range(1,n+1)); small=np.isin(l,1+np.where(sz<40)[0]); x[small]=255
    Image.fromarray(x).save(f,optimize=True); print(f,'bg %.3f'%bg.mean(),'specks',int((sz<40).sum()),'px',int(small.sum()))
