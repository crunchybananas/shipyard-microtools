# Rear wash line. Rigid parts are in cottage space. Shirts hang at a
# local origin on the cord, with +Z facing out into the back lane.
start()
for side in [-1,1]:
    x=1.508*side
    beam((x,2.399,-1.578),(x,2.399,-1.963),.066,.082,oak)
    beam((x,2.145,-1.575),(x,2.385,-1.879),.047,.05,wood)
    lathe(x,2.329,-1.907,[(0,.043),(.061,.057),(.143,.037)],gold,8)
    beam((x,2.357,-1.907),(side*1.221,2.339,-1.907),.018,.018,0xba8e58)
    beam((side*1.221,2.339,-1.907),(side*.889,2.339,-1.907),.018,.018,0xba8e58)
    for j in range(7):
        def rope(t):
            return (side*.889*t,2.254+.085*t*t,-1.907)
        beam(rope(j/7),rope((j+1)/7),.017,.017,0xc19e66)
vs=[(x,y+.077,z) for x,y,z in vs]
bake("linenrail",.002)

start()
# Palette reds are replaced with the villager's coat dye during upload.
def stitch(u,v):
    # Ease out at the hem. Looser folds gather under the two wooden pegs.
    x=u*(.19+.046*v**2)
    y=-v*.632-.029*(1-u*u)*(1-v)+.013*sin(5*u)*v
    z=.027+(.012+.019*v)*cos(8*u+v)+.026*v*v
    return x,y,z
rows=[0,.038,.063,.23,.44,.62,.818,.854,.916,.955,1]
for j,(a,b) in enumerate(zip(rows,rows[1:])):
    for i in range(18):
        u=i/9-1
        v=(i+1)/9-1
        c=0xffd78a if j in (1,6) else 0xffebc2 if j==8 else (0x900000 if j==9 else 0xbd0000)
        stripface(stitch(u,a),stitch(u,b),stitch(v,b),stitch(v,a),c)
# Work the embroidery along the same pleats as the cloth.
def embroidery(x,y):
    v=(-y-.029)/.603
    u=x/(.19+.046*v*v)
    a,b,d=stitch(u,v)
    return (a,b,d+.009)
def seam(x,y,X,Y):
    last=embroidery(x,y)
    for k in range(1,5):
        point=embroidery(x+(X-x)*k/4,y+(Y-y)*k/4)
        beam(last,point,.016,.01,0xffd067)
        last=point
for side in [-1,1]:
    for j in range(5):
        def sleeve(t,v):
            return (side*(.157+.257*t-.057*v),-.027-.139*t-.179*v+.014*cos(5*t),.003+.021*sin(t*9)+.013*v)
        a=j/5
        b=(j+1)/5
        stripface(sleeve(a,0),sleeve(a,1),sleeve(b,1),sleeve(b,0),0xffe1a1 if j==4 else 0xa20000)
    # Overlapping turned collar with a gilt tie.
    def collar(a,b,c):
        petal((side*a[0],a[1],.076),(side*b[0],b[1],.076),(side*c[0],c[1],.076),0xffebc2)
    collar((.113,-.018),(.144,-.118),(0,-.146))
    collar((.113,-.018),(.024,-.061),(0,-.146))
    beam((side*.156,.044,.019),(side*.15,-.069,.034),.032,.024,0xc58a4c)
    beam((side*.156,.044,-.021),(side*.15,-.069,-.027),.032,.024,ash)
    oval(side*.152,-.007,.041,.021,.018,.009,iron,7)
    # Small laurel sprig, worked in gold.
    for i in range(3):
        seam(0,-.43+.048*i,side*(.064-.009*i),-.39+.048*i)
for i in range(3):
    oval(*embroidery(0,-.152-i*.044),.016,.016,.011,gold,7)
seam(0,-.453,0,-.264)
vs=[(x,y*.851,z) for x,y,z in vs]
bake("linenshirt",0)
