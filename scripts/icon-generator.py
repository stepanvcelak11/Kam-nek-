# Vygeneruje scripts/icon.svg (kamínek v trávě): python3 scripts/icon-generator.py && node scripts/make-icons.mjs
import random, math
r=random.Random(11)
cx,cy,rx,ry=258,262,150,86
# irregular stone outline
N=14; pts=[]
for i in range(N):
    a=2*math.pi*i/N
    k=1+r.uniform(-0.09,0.07)
    pts.append((cx+rx*k*math.cos(a), cy+ry*k*math.sin(a)*(1.08 if math.sin(a)>0 else 0.95)))
def cr(p):
    d=f"M{p[0][0]:.1f} {p[0][1]:.1f} "
    n=len(p)
    for i in range(n):
        p0,p1,p2,p3=p[i-1],p[i],p[(i+1)%n],p[(i+2)%n]
        c1=(p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6); c2=(p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6)
        d+=f"C {c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f} "
    return d+"Z"
stone=cr(pts)
def inside(x,y,s=1.0): return ((x-cx)/(rx*s))**2+((y-cy)/(ry*s))**2<1
pal=["#3d6b2a","#4a7a31","#56883a","#628f3f","#6e9b45","#7ba64f","#8aae58","#9bb663","#a9b86a","#5c8236","#476f2c","#35602a"]
def blade(x,y,h,w,lean,c,o=1):
    tipx=x+lean; tipy=y-h
    return f'<path d="M{x-w:.1f} {y:.1f} Q {x-w*0.3+lean*0.45:.1f} {y-h*0.55:.1f} {tipx:.1f} {tipy:.1f} Q {x+w*0.4+lean*0.5:.1f} {y-h*0.5:.1f} {x+w:.1f} {y:.1f} Z" fill="{c}" fill-opacity="{o}"/>'
back=[];front=[]
for _ in range(5200):
    x=r.uniform(-20,532); y=r.uniform(-10,560)
    h=r.uniform(14,46); w=r.uniform(1.1,2.6); lean=r.gauss(0,9)
    c=r.choice(pal)
    if inside(x,y,0.92): continue
    item=(y,blade(x,y,h,w,lean,c))
    # blades just below/at stone lower edge overlap it
    if inside(x,y-h*0.6,1.0) and y>cy: front.append(item)
    else: back.append(item)
back.sort(); front.sort()
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="45%" cy="40%" r="75%"><stop offset="0" stop-color="#4c7a30"/><stop offset="1" stop-color="#2a4a1f"/></radialGradient>
    <filter id="tex" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035 0.05" numOctaves="4" seed="4" result="n"/>
      <feDiffuseLighting in="n" surfaceScale="2.2" lighting-color="#ffffff" result="l"><feDistantLight azimuth="225" elevation="55"/></feDiffuseLighting>
      <feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="1.05" k2="0" k3="0" k4="0" result="lit"/>
      <feComposite in="lit" in2="SourceGraphic" operator="in"/>
    </filter>
    <radialGradient id="shade" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="0.45" stop-color="#000" stop-opacity="0"/><stop offset="0.8" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>
    <filter id="blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="10"/></filter>
    <clipPath id="sc"><path d="{stone}"/></clipPath>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  {"".join(b for _,b in back)}
  <path d="{stone}" fill="#10200b" fill-opacity=".6" filter="url(#blur)" transform="translate(14 16)"/>
  <g clip-path="url(#sc)">
    <rect x="80" y="150" width="360" height="230" fill="#a9a597" filter="url(#tex)"/>
    <path d="{stone}" fill="url(#shade)"/>
    <ellipse cx="300" cy="300" rx="60" ry="30" fill="#6b6a55" fill-opacity=".18" filter="url(#blur)"/>
    <ellipse cx="190" cy="240" rx="50" ry="22" fill="#8a8f84" fill-opacity=".2" filter="url(#blur)"/>
  </g>
  {"".join(b for _,b in front)}
</svg>'''
open("scripts/icon.svg","w").write(svg)
