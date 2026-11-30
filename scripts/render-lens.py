"""Original offline optical product illustration. No external photographs or runtime shader.
Analytic bevel normals, studio softbox reflections and coated curved glass.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
N=1536
o=Path('public/cinematic/versioned')
o.mkdir(parents=True,exist_ok=True)
y,x=np.mgrid[-1:1:complex(N),-1:1:complex(N)].astype(np.float32)
r=np.hypot(x,y); a=np.arctan2(y,x)
rng=np.random.default_rng(35)
grain=rng.normal(0,.65,(N,N)).astype(np.float32)
def ga(v,c,s):return np.exp(-((v-c)/s)**2)
def smooth(v):return np.clip(v,0,1)
def spec(t,c,s):return np.exp(-((np.arctan2(np.sin(t-c),np.cos(t-c)))/s)**2)
def rgba(rgb,alpha):
    return Image.fromarray(np.uint8(np.dstack((np.clip(rgb,0,255),np.clip(alpha*255,0,255)))))
def output(name,img,quality=86):
    import hashlib,io
    buf=io.BytesIO();img.save(buf,format='WEBP',quality=quality,method=6,exact=True)
    data=buf.getvalue()
    h=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()[:12]
    file=f'optics-{name}-{h}.webp';(o/file).write_bytes(data)
    return {'url':'/cinematic/versioned/'+file,'bytes':len(data)}
# machined annulus, light from broad rectangular studio softboxes reflected off beveled metal
physical_r=r.copy()
r=.385+(physical_r-.55)*(.99-.385)/(.99-.55)
shade=np.full_like(r,5.0)
for lo,hi,level,shine in [(.385,.426,8,13),(.426,.45,18,25),(.45,.49,7,12),(.49,.52,21,27),(.52,.575,8,12),(.575,.61,15,22),(.61,.67,10,14),(.67,.705,26,25),(.705,.79,14,16),(.79,.82,23,31),(.82,.91,13,17),(.91,.947,24,32),(.947,.975,8,17),(.975,.99,17,20)]:
    v=(r-lo)/(hi-lo)
    bevel=np.sin(np.pi*np.clip(v,0,1))
    # Direction of reflected lights changes over each bevel.
    light=(.28+1.35*spec(a,-2.23,.65)+.72*spec(a,.91,.46)+.19*spec(a,2.85,.34))
    q=level+shine*light*(.30+.90*bevel)+4*np.sin(v*np.pi*2)*light
    shade=np.where((r>=lo)&(r<hi),q,shade)
# fine concentric machining and knurled focus ring
shade+=((np.sin(r*1850)*1.8+np.sin(r*760)*1.25)*smooth((r-.43)*12))
knurl=(.5+.5*np.cos(a*176))**5
shade+=np.where((r>.825)&(r<.906),knurl*(8+20*spec(a,-2.2,1.1))-5,0)
for rr in [.427,.45,.49,.52,.575,.61,.67,.705,.79,.82,.91,.947,.975]:
    shade+=ga(r,rr,.0018)*(6+14*spec(a,-2.3,.9))-ga(r,rr+.003,.0016)*7
shade+=grain
metal=np.stack([shade*.96,shade*.99,shade*1.035],-1)
ring=rgba(metal,smooth((.99-physical_r)*N/2)*smooth((physical_r-.55)*N/2))
# subtle engraved, original brand-free markings on the face ring
d=ImageDraw.Draw(ring)
for i in range(72):
    t=i*np.pi/36
    rr=.746 if i%6 else .733
    r2=.768
    def pt(z):
        z=.55+(z-.385)*(.99-.55)/(.99-.385)
        return (N/2+np.cos(t)*z*N/2,N/2+np.sin(t)*z*N/2)
    d.line([pt(rr),pt(r2)],fill=(100,101,104,255) if i%6==0 else (57,58,60,255),width=2 if i%6 else 3)
# Coated glass: multiple curved surfaces, Fresnel edges, displaced softbox reflections.
r=physical_r
u=r/.61; theta=np.arctan2(y+.014,x-.009)
z=np.sqrt(np.maximum(0,1-np.minimum(u,.999)**2))
# reflection projected on curved spherical element, soft rectangular highlights
nx=x/.61; ny=y/.61
rx=2*nx*z; ry=2*ny*z
def softbox(cx,cy,wx,wy,ang):
    X=(rx-cx)*np.cos(ang)+(ry-cy)*np.sin(ang)
    Y=-(rx-cx)*np.sin(ang)+(ry-cy)*np.cos(ang)
    return np.exp(-((X/wx)**4+(Y/wy)**4))
box=softbox(-.47,-.49,.32,.15,-.38)
box2=softbox(.53,.37,.22,.10,-.4)
halo=ga(u,.92,.055)
fres=(1-z)**2.7
# subdued blue/green coating, not a flat colored disk
red=5+8*ga(u,.58,.28)+31*fres+110*box+30*box2+7*halo
green=8+12*ga(u,.58,.28)+36*fres+135*box+43*box2+12*halo
blue=10+20*ga(u,.58,.28)+43*fres+158*box+53*box2+20*halo
# internal optical groups and asymmetric secondary reflections
for rr,amp in [(.31,4),(.58,4),(.73,5),(.83,7),(.96,10)]:
    s=ga(u,rr,.018)*(.35+spec(theta,-2.12,1.1))
    red+=s*amp*.6;green+=s*amp;blue+=s*amp*1.45
# realistic curved specular arcs and faint violet ghost
ghost=np.exp(-(((x+.11)/.19)**2+((y-.12)/.085)**2)*2)
red+=ghost*9;blue+=ghost*18
glass=rgba(np.stack([red+grain*.4,green+grain*.4,blue+grain*.4],-1),smooth((.61-r)*N/2))
# Inner optical group (smaller, separate focus movement); physical iris visible through glass.
u2=r/.39
ang=(a+np.pi)%(2*np.pi)
sector=(ang/(2*np.pi/9)+u2*.48)%1
blades=15+11*np.sin(sector*np.pi)+5*spec(a,-2.4,.9)-5*ga(sector,0,.045)-5*ga(sector,1,.045)
core=ga(u2,.29,.21)
b=blades*(1-core)+3*core
inner=rgba(np.stack([b*.92,b*.97,b*1.05],-1),smooth((.39-r)*N/2)*.65)
# Merge glass and iris into one optical plate; retain separate ring for focus travel.
glass=Image.alpha_composite(glass,inner)
result={'ring':output('barrel',ring,89),'glass':output('glass',glass,87)}
assert sum(x['bytes'] for x in result.values())<=200*1024,result
import json
Path('src/motion/lens-assets.json').write_text(json.dumps(result,indent=2)+'\n')
preview=Image.new('RGBA',(N,N),(8,8,8,255));preview.alpha_composite(glass);preview.alpha_composite(ring)
preview.resize((768,768),Image.Resampling.LANCZOS).convert('RGB').save('lens-preview.jpg',quality=94)
print(result)
