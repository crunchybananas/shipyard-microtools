"""Croft equipment fits within the back half of one raised bed.
The wheat and straw stay clear of the centre paths and pigeon posts.
"""
def rack(name):
    # Keep the near post and shelf behind the 0.503 m cart wheel.
    for i,(x,y,z) in enumerate(vs):
        vs[i]=(1+(x-1)*.82,y,z)
    bake(name,0)

def sheaf(x,z,h,r,lean=0):
    # Cut stems spread at heel and crown. Bind around a narrow waist.
    for j in range(23):
        a=j*2.39996
        d=r*random.uniform(.62,1.12)
        top=random.uniform(.89,1.07)
        def at(t,f):
            return (x+lean*t+cos(a)*f*d,.117+h*t,z+sin(a)*f*d)
        straw=random.choice([0xffcf5c,0xd78028,0xebaf3d,0xe89931,0xffda75])
        w=.32*d
        beam(at(0,1),at(.52,.47),w,w,tint(straw,.76))
        beam(at(.52,.47),at(top,.92),w*.82,w*.78,straw)
        if j%3==0:
            beam(at(top,.92),at(top+.063,1.01),.015,.016,0xffe79a)
    y=.117+h*.52
    for j in [-1,0,1]:
        lathe(x+lean*.52,y+j*.023,z,[(0,.73*r),(.027,.74*r)],wood if j==0 else 0xa16c36,12)

def hooped(x,z):
    lathe(x,.133,z,[(0,.191),(.22,.221),(.52,.201)],wood,16)
    for j in range(16):
        a=j*pi/8
        def stave(t,r):
            return (x+r*cos(a),.13+t,z+r*sin(a))
        for a0,a1 in [((0,.178),(.24,.214)),((.24,.214),(.535,.19))]:
            beam(stave(*a0),stave(*a1),.067,.069,tint(0xb86729,random.uniform(.73,1.12)))
    for y,r in [(.041,.234),(.237,.268),(.46,.248)]:
        lathe(x,.13+y,z,[(0,r),(.04,r)],iron,16)
    lathe(x,.652,z,[(0,.154),(.01,.154)],0x376969,14)

# Split chestnut posts with a sloping shingle cap and a woven reed shelf.
start()
for x in [.521,1.486]:
    for z in [1.153,1.626]:
        y=1.461 if z<1.4 else 1.106
        lathe(x,.068,z,[(0,.067),(.4,.056),(y,.048)],wood,7)
        for i in range(3):
            lathe(x,.811+.036*i,z,[(0,.073),(.03,.073)],0xc99559,9)
    beam((x,.96,1.642),(x,1.49,1.124),.069,.073,oak)
    beam((x,1.034,1.811),(x,1.609,.958),.088,.087,dark)
for j in range(5):
    board(1,.29,1.148+j*.119,1.124,.065,.112,tint(oak,.84+.09*j))
for j in range(8):
    board(1,.425+j*.092,1.628,1,.081,.034,tint(0x965433,random.uniform(.79,1.26)))
beam((.536,.403,1.662),(1.483,1.0,1.662),.061,.047,wood)
for j in range(4):
    z=.947+j*.21
    y=1.632-j*.139
    for i in range(10):
        x=.422+i*.129
        beam((x,y,z),(x,y-.186,z+.277+random.uniform(-.026,.026)),.127,.048,
             tint(0x276069,random.uniform(.63,1.36)))
beam((.36,1.647,.935),(1.647,1.647,.935),.088,.086,wood)
for x in [.505,1.49]:
    for j in range(4):
        lathe(x,1.511+j*.032,1.157,[(0,.069),(.028,.067)],gold,9)
# A red woven strip and tasseled edge.
for j in range(10):
    x=.458+j*.121
    h=.117+.055*sin(j*.83)
    board(x,1.613-h,.929,.12,h,.026,0xc5351c if j%3 else 0xf3be5c)
    board(x,1.613-h,.912,.119,.018,.01,cream)
rack("corncrib")

start()
for j in range(3):
    shear=.045 if j%2 else -.042
    begin=len(vs)
    sheaf(.711+j*.312,1.336,.86,.146,shear)
    for i in range(begin,len(vs)):
        x,y,z=vs[i]
        vs[i]=(x,y+.236,z)
rack("cribstraw")

# Second arrangement. A rain butt and low trestle, then standing stooks.
start()
hooped(.806,1.414)
for z in [1.182,1.524]:
    for x in [1.013,1.54]:
        beam((x,.066,z),(x,.41,z),.08,.07,wood)
    board(1.275,.39,z,.717,.065,.087,oak)
for i in range(6):
    board(.975+i*.12,.45,1.354,.114,.047,.526,tint(0x975831,.8+i*.08))
bake("strawstand",0)

start()
for j in range(2):
    begin=len(vs)
    sheaf(1.075+.352*j,1.332,1.061-j*.161,.194,.063 if not j else -.067)
    for i in range(begin,len(vs)):
        x,y,z=vs[i]
        vs[i]=(x,y+.38,z)
bake("stooks",0)

# A low irregular bank around one wattle corner. Foot traffic wears
# these plants away. Keep the two approach lanes and the perch clear.
start()
for k in range(51):
    angle=random.uniform(0,pi/2)
    r=random.uniform(1.86,2.28)
    u,v=cos(angle),sin(angle)
    x=max(.79,u*r/max(u,v))
    z=max(.79,v*r/max(u,v))
    if (x<1 and k%2) or (z<1 and k%3):continue
    b=Vector((x,.004,z))
    h=random.uniform(.12,.32)
    for i in range(7):
        a=i*2.4+k*.32
        side=Vector((-sin(a),0,cos(a)))
        stem=Vector((cos(a),0,sin(a)))*random.uniform(.11,.24)
        mid=b+stem*.61+Vector((0,h*.68,0))
        tip=b+stem+Vector((0,h*random.uniform(.45,1.15),0))
        color=tint(random.choice([0x477532,0x7c952c,0x5c8233,0x88953e]),random.uniform(.78,1.23))
        for d in [-1,1]:
            edge=mid+side*(.052*d)-Vector((0,.037,0))
            petal(b,edge,mid,tint(color,.72))
            petal(edge,tip,mid,color)
    if k%3==0:
        bloom=b+Vector((.01,h+.044,-.013))
        beam(b,bloom,.011,.011,moss)
        for i in range(5):
            a=i*pi*.4+k
            tip=bloom+Vector((.081*cos(a),.018,.081*sin(a)))
            side=Vector((-.028*sin(a),.014,.028*cos(a)))
            petal(bloom,tip-side,tip+side,0xffc529 if k%2 else 0xfff0c9)
        lathe(bloom.x,bloom.y,bloom.z,[(0,.028),(.024,.017)],0xd77816,6)
bake("bankherbs",0)
