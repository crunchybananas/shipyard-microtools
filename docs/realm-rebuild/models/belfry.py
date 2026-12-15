# Copper bell gate. The gallery, arch and doors are shared with the oak gate.
random.seed(327)
verdigris=0x27816e
bronze=0xb56f28
deep=0x153f41
bright=0xffce65
# Low hipped skirt. Bent seams spread towards the eaves.
def skirt(u,v,t,extra=0):
    return (u*(.71+2.29*t),5.56-1.32*t+.246*t**4+extra,v*(.72+.535*t))
for orientation in range(2):
    for side in [-1,1]:
        def pitch(u,t,b=0):
            return skirt(side,u,t,b) if orientation else skirt(u,side,t,b)
        n=5 if orientation else 10
        for i in range(-n,n):
            us=[i/n,(i+1)/n]
            for j in range(4):
                v=j/4
                sweep([[pitch(u,t,b+.056*(t-v)) for u,t in [(us[0],v),(us[0],v+.26),(us[1],v+.26),(us[1],v)]] for b in [0,.053]],tint(verdigris,random.uniform(.71,1.21)))
            if i%2==0:
                cord([pitch(us[0],j/8,.076) for j in range(9)],.033,deep)
        for sign in [-1,1]:
            if not orientation:
                cord([pitch(sign,j/8,.099) for j in range(9)],.11,bronze)
                cord([pitch(sign,j/8,.155) for j in range(9)],.048,bright)
        beam(pitch(-1,1,.012),pitch(1,1,.012),.089,.075,bronze)
# Hanging sun emblem, enamel on oak, gilt rays and a scalloped apron.
for side in [-1,1]:
    z=1.234*side
    for x in [-.48,.48]:
        board(x,3.95,z,.077,.688,.091,dark)
        board(x,4.35,z,.116,.201,.11,bronze)
    for r,d,c in [(.739,0,dark),(.699,.051,bright),(.638,.084,deep),(.564,.099,0x153f52)]:
        sweep([[(r*cos(i*pi/16),3.999+r*sin(i*pi/16),z+side*(d+b)) for i in range(32)] for b in [0,.044]],c)
    for j in range(16):
        a=j*pi/8
        def sunpt(r,t,b):
            return (r*cos(a+t),3.999+r*sin(a+t),z+side*b)
        sweep([[sunpt(r,t,b) for r,t in [(.207,-.162),(.535 if j%2==0 else .414,.036),(.207,.162)]] for b in [.148,.186]],bright if j%2 else gold)
        oval(*sunpt(.607,0,.157),.021,.022,.017,bright,6)
    oval(0,3.999,z+side*.167,.232,.232,.093,bright,18)
    for x in [-2.51,2.51]:
        for j,w in enumerate([.331,.272,.249,.236]):
            board(x,4.47+j*.105,0,w,.111,w,0xa96629 if j%2 else deep)
        lathe(x,4.891,0,[(0,.173),(.112,.13),(.223,.057),(.34,.009)],gold,8)
# Deep open sides framed by four pairs of oak knees.
for y,w,h,c in [(5.41,1.673,.163,dark),(5.563,1.837,.092,bronze),(5.643,1.634,.113,deep),(6.96,1.633,.152,dark),(7.088,1.842,.066,bright),(7.148,1.755,.068,wood)]:
    board(0,y,0,w,h,w,c)
for i in [-1,1]:
    for j in [-1,1]:
        x=.648*i; z=.648*j
        board(x,5.697,z,.151,1.328,.151,wood)
        for y,w,h,c in [(5.721,.231,.147,dark),(5.855,.187,.051,gold),(6.766,.201,.12,bronze),(6.88,.282,.092,dark)]:
            board(x,y,z,w,h,w,c)
        for dx,dz in [(x,0),(0,z)]:
            beam((x,6.43,z),(x-dx*.82,6.993,z-dz*.82),.106,.105,wood)
            beam((x*1.073,6.53,z*1.073),(x*1.073-dx*.768,7.016,z*1.073-dz*.768),.04,.045,gold)
beam((-.694,6.79,0),(.694,6.79,0),.132,.125,iron)
# An octagonal ogee spire. Each panel is a separate hammered copper sheet.
profile=[(7.19,1.428),(7.345,1.054),(7.58,.816),(7.86,.632),(8.23,.434),(8.535,.267),(8.83,.097)]
def rib(i,j,b=0):
    y,r=profile[j];a=i*pi/4
    return ((r+b)*sin(a),y,(r+b)*cos(a))
for i in range(8):
    for j in range(len(profile)-1):
        sweep([[rib(u,v,b) for u,v in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]] for b in [-.058,0]],tint(verdigris,random.uniform(.72,1.13)))
        if j==0:beam(rib(i,j),rib(i+1,j),.082,.083,bronze)
    cord([rib(i,j,.012) for j in range(len(profile))],.057,gold)
lathe(0,8.77,0,[(0,.141),(.114,.155),(.17,.082),(.35,.071),(.61,.024)],bronze,12)
oval(0,9.073,0,.139,.147,.139,bright,12)
bake("belfry",.005)
# Bolt, yoke and bell cast around a hollow mouth. Pivot height 6.79 m.
start()
board(0,6.719,0,.865,.153,.174,wood)
for i in [-1,1]:
    board(.214*i,6.568,0,.069,.33,.208,iron)
    oval(.214*i,6.78,.108,.03,.03,.02,bright,7)
lathe(0,5.917,0,[(.11,.373),(.021,.441),(0,.469),(.049,.48),(.096,.43),(.221,.342),(.514,.284),(.6,.235),(.643,.113),(.731,.076)],bronze,24)
for y,r,h in [(5.96,.48,.035),(6.065,.405,.023),(6.33,.317,.028),(6.404,.302,.022),(6.475,.269,.036)]:
    lathe(0,y,0,[(0,r),(h,r-.008)],bright,24)
lathe(0,5.849,0,[(0,.039),(.623,.038)],iron,9)
oval(0,5.866,0,.076,.086,.076,dark,9)
bake("gatebell",.004)
