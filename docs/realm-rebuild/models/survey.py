"""Temporary setting-out work, pegged cords, cut sods and seed furrows."""
import random
straw=0xecc686
chalk=0xf7d598
turf=0x85833f
peat=0x754329
loam=0x995930
def pin(x,z,height=.47):
    y=height
    lathe(x,0,z,[(0,.052),(y*.81,.052),(y,.048),(y+.016,.023)],0x764732,7)
    lathe(x,y-.075,z,[(0,.061),(.031,.065),(.04,.061)],straw,8)
    lathe(x,y-.014,z,[(0,.05),(.024,.047)],0xc69157,7)
    return (x,y-.052,z)
def cordage(a,b):
    p=a
    for j in range(1,6):
        u=j/5
        q=[f+(g-f)*u for f,g in zip(a,b)]
        q[1]-=u*(1-u)*.244
        beam(p,q,.029,.031,straw)
        p=q
def soil(x,z,w,d,h,col):
    corners=[]
    for i in range(7):
        a=i*2*pi/7
        k=random.uniform(.8,1.11)
        corners.append((k*w*sin(a),k*d*cos(a)))
    sweep([[(x+u*t,y,z+v*t) for u,v in corners] for y,t in [(-.012,1),(.58*h,.83),(h,.51)]],col)
def trench(a,b,w,c):
    # Uneven banks, shallow central cut. No high obstruction in the lane.
    dx=b[0]-a[0];dz=b[1]-a[1]
    length=math.hypot(dx,dz);nx=dz/length;nz=-dx/length
    n=max(3,int(length*4))
    rows=[]
    for j in range(n+1):
        u=j/n
        x=a[0]+u*dx;z=a[1]+u*dz
        width=w*random.uniform(.83,1.14)
        offset=random.uniform(-.024,.024)
        rows.append([(x+nx*(t*width+offset),y*random.uniform(.84,1.13),z+nz*(t*width+offset)) for t,y in [(-1.18,-.01),(-.76,.066),(-.54,.037),(.48,.029),(.75,.083),(1.2,-.019)]])
    for j in range(n):
        for k in range(5):
            i=len(vs)
            vs.extend([rows[j][k],rows[j][k+1],rows[j+1][k+1],rows[j+1][k]])
            face([i,i+3,i+2,i+1],tint([loam,c,peat,c,loam][k],random.uniform(.85,1.14)))
def batter(x,z):
    side=1 if x>0 else -1
    end=1 if z>0 else -1
    a=pin(x,z)
    for dx,dz in [(-.56*side,0),(0,-.56*end)]:
        b=pin(x+dx,z+dz,.392)
        beam((x,.31,z),(x+dx,.31,z+dz),.123,.041,0xbe7841)
        for k in [.09,.91]:
            oval(x+k*dx,.31,z+k*dz,.034,.032,.034,iron,6)
    for j in range(4):
        soil(x-side*random.uniform(.22,.84),z+end*random.uniform(.12,.31),.13,.112,random.uniform(.073,.14),turf if j%2 else loam)
    return a

for name,x,z in [("Home",1.73,1.51),("Hall",1.92,1.79),("Stall",1.49,1.29)]:
    start()
    for k in [-1,1]:
        a=batter(x*k,-z);b=batter(x*k,z)
        cordage(a,b)
        trench((k*x,-z),(k*x,z),.171,chalk)
        trench((k*x,z),(k*.73,z),.151,chalk)
        cordage(b,pin(k*.73,z,.354))
    trench((-x,-z),(x,-z),.16,chalk)
    cordage((-x,.418,-z),(x,.418,-z))
    if name=="Hall":
        for j in [-1,1]:
            trench((j*.69,-z),(j*.69,.52),.118,0xbf844b)
    if name=="Stall":
        # A striped canvas roll pegged along the back of the canopy pitch.
        for j in range(15):
            u=(j-7)*.151
            beam((u-.077,.136,-z+.24),(u+.077,.136,-z+.24),.216,.234,0xd58532 if j%2 else 0xf4d090)
        for j in [-1,1]:
            for i in range(3):
                soil(j*(1.36-i*.23),z+.28,.13,.18,.072,0xc9a16d)
    bake("survey"+name,0)
start()
for j in range(-2,3):
    x=j*.782
    trench((x,-1.68+random.uniform(-.28,.28)),(x,1.71+random.uniform(-.14,.24)),.281,0xc08043)
    for k in range(7):
        soil(x+.274,random.uniform(-1.7,1.7),.082,.113,random.uniform(.07,.137),loam)
for sign in [-1,1]:
    cordage(pin(-1.87,sign*1.69,.37),pin(-1.87,sign*.45,.3))
    cordage(pin(1.87,sign*1.69,.37),pin(1.87,sign*.45,.3))
bake("surveyCroft",0)

for passage in [False,True]:
    start()
    for k in [-1,1]:
        x=k*2.81
        end=k*(1.67 if passage else .49)
        trench((k*3,0),(end if passage else 0,0),.226,chalk if passage else 0xc58c54)
        for i in [-1,1]:
            cordage(pin(x,i*.278,.417),pin(end,i*.278,.422))
            if not passage and k==1:cordage((-end,i*.278,.37),(end,i*.278,.37))
        if passage:
            lathe(end,0,0,[(0,.093),(2.31,.078),(2.46,.028)],wood,8)
            lathe(end,2.157,0,[(0,.091),(.108,.091)],gold,8)
            beam((end-k*.093,2.138,0),(end+k*1.028,2.138,0),.079,.073,oak)
            beam((end,1.54,0),(end+k*.562,2.121,0),.073,.082,oak)
            for j in range(12):
                def flag(i,y):
                    u=i/12
                    return (end+k*(.12+.825*u),2.133-y*(.846+.316*(1-abs(u-.5)*2)),.079+.096*sin(7*u)*y)
                i=len(vs)
                vs.extend([flag(j,0),flag(j+1,0),flag(j+1,1),flag(j,1)])
                face([i,i+1,i+2,i+3],0xe6a23a if j in [0,5,6,11] else 0x1b6d70)
            for y in [.15,1.941,2.362]:
                lathe(end,y,0,[(0,.094),(.041,.093)],gold,8)
        else:
            for i in range(3):
                soil(k*(.85+i*.73),.207,.166,.143,.097,turf if i==1 else loam)
    bake("surveyGate" if passage else "surveyLine",0)
