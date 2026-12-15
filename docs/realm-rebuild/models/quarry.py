# The quarry has a winding drum, a slewing oak jib and an iron lifting yoke.
# The pivot and two landings use the same dimensions as quarry.ts.
start()
rust=0xb4582d
timber=0x804423
brass=0xe1a558
rigging=0xedd5a1
metal=0x34424b
def bolt(x,y,z):
    rim(x,y,z,.057,.028,metal,8)
    rim(x,y,z+.023,.031,.017,brass,6)

def banded(x,y,z,r):
    lathe(x,y,z,[(0,r),(.024,r+.022),(.067,r+.022),(.094,r)],metal,10)

def rock(x,z,r,d,h,c):
    # Bedding planes follow each other across the rough faces of a split.
    breaks=[random.uniform(.82,1.12) for _ in range(8)]
    def ring(y,s):
        return [(x+sin(i*pi/4+.18)*r*s*b+.065*y,y+.054*sin(i*7.41)+.07*x,z+cos(i*pi/4+.18)*d*s*b) for i,b in enumerate(breaks)]
    for i,(a,b,s,t) in enumerate([(-.19,.31,1.12,1.08),(.31,.68,1.042,1.012),(.68,.908,1,.94),(.908,1,.938,.77)]):
        sweep([ring(a*h,s),ring(b*h,t)],tint(c,[.68,.831,.925,1.08][i]))
        if i<3:sweep([ring(b*h-.067,t+.008),ring(b*h+.004,t+.008)],0x78645a)
for i in range(9):
    x=-1.569+i*.385
    rock(x,-1.495,.297,.319,1.41+.39*sin(i*1.71)+.67*cos(i*.62),random.choice([0xb99779,0xaaa49c,0xc2b496,0xb09278]))
for i in range(6):
    rock(-1.56,.86-i*.417,.233,.328,.488+.16*i,0x948578)
for j in range(38):
    x=random.uniform(-1.58,1.643)
    z=random.choice([random.uniform(.99,1.61),random.uniform(-1.26,-.94)])
    if x>1.15:continue
    oval(x,.047,z,.064+.068*random.random(),.126*random.random(),.11,random.choice([0xb69e7e,0xcbb59a,0xa19c93]),6)
for i in range(3):
    for j in range(3-i):
        limestone(-.352+.302*i,.015+j*.244,1.47,.272,.235,.522)
barrel(-1.133,.013,1.41)
# A split face with a succession of low ledges and veins of calcite.
for x,z,r,h in [(1.159,-.922,.213,.931),(.951,-.883,.249,.725),(.828,-.621,.234,.403),(1.417,-.586,.176,.269),(1.504,-.401,.129,.229),(.914,-.403,.161,.326),(1.273,-.404,.195,.191)]:
    rock(x,z,r,r,h,0xb5a994)
for j in range(4):
    limestone(1.561,.009+j*.201,-1.003,.56,.196,.712,0xae9c83)
for k in [-1,1]:
    board(1.569,.792,-1+k*.196,.569,.061,.073,oak)
for k in range(5):
    a=k*.158-.298
    beam((1.841,.203,-1+a),(1.841,.333,-1+a+.043),.019,.021,0x7b6b5e)
for i in range(31):
    x=1.57-.69*random.random()
    z=random.uniform(-.581,-.111)
    limestone(x,.023,z,random.uniform(.061,.231),random.uniform(.088,.24),.119)
# A few fern crowns and ochre seed heads rooted outside the wheel's sweep.
for x,y,z in [(-1.619,.107,1.189),(.13,.038,1.037),(.606,.089,-.794),(1.419,.035,-.145),(.899,.024,1.62)]:
    for j in range(7):
        a=j*pi*2/7
        r=random.uniform(.152,.297)
        def fern(t,u=0):
            return (x+cos(a)*r*t-sin(a)*u,y+r*(1.974*t-1.239*t*t),z+sin(a)*r*t+cos(a)*u)
        for i in range(4):
            p=i*.25
            beam(fern(p),fern(p+.25),.009,.009,0x71872e)
            for k in [-1,1]:
                petal(fern(p),fern(p+.28,.068*k*(1-.54*p)),fern(p+.213),random.choice([0x809432,0x9aab49,0x5b7836]))
    for k in [-1,1]:
        beam((x,y,z),(x+.103*k,y+.33,z+.091),.012,.013,0x7d812c)
        oval(x+.103*k,y+.355,z+.091,.029,.062,.024,0xe99a28,6)
# The drum spins between bolted, splayed frames. A ladder snakes up one side.
for x in [-1.299,.084]:
    for k in [-1,1]:
        limestone(x,0,.838*k,.38,.225,.443)
        beam((x,.209,.842*k),(x,3.143,0),.19,.184,timber)
        beam((x,.217,.806*k),(x,1.514,0),.136,.112,oak)
        for h in [0.335,1.341,2.36]:
            z=.842*k*(3.143-h)/2.934
            board(x,h-.064,z,.221,.139,.251,metal)
            bolt(x,h,z+.123)
    for y,w in [(1.515,1.518),(2.937,.866)]:
        board(x,y,0,.207,.212,w,wood)
    for j in range(4):
        y=1.702+j*.36
        beam((x,y,-.381+j*.103),(x,y,.381-j*.103),.081,.076,ash)
for x in [-1.452,.253]:
    with local(x,1.62,0,-pi/2):
        rim(0,0,-.084,.262,.141,wood)
        rim(0,0,.057,.192,.113,metal)
        rim(0,0,.168,.107,.054,brass,8)
for k in [-1,1]:
    beam((-1.464,3.044,.196*k),(.476,3.044,.196*k),.162,.147,timber)
    beam((-1.39,2.184,.34*k),(-.41,3.047,.222*k),.097,.097,oak)
    beam((-1.306,.314,.84*k),(.074,.359,.84*k),.083,.082,wood)
for j in range(9):
    beam((-1.527,.312+j*.305,.954-j*.065),(-1.051,.312+j*.305,.954-j*.065),.058,.082,ash)
for x in [-1.513,-1.063]:
    beam((x,.126,.996),(x,3.042,.376),.079,.081,wood)
# Stone seat, fluted king post and bronze bearing.
lathe(.24,0,0,[(0,.316),(.235,.343),(.385,.241)],0xb69d77,8)
lathe(.24,.376,0,[(0,.214),(2.851,.196)],timber,10)
for y in [.38,1.288,1.813,2.803,3.093]:banded(.24,y,0,.227)
lathe(.24,3.175,0,[(0,.344),(.068,.334),(.099,.266)],brass,18)
# Tool shelter with uneven shakes and a hoistman's pennant.
for k in [-1,1]:
    for i in range(8):
        x=-1.466+i*.17
        for j in range(3):
            z1=k*j*.195;z2=z1+k*.239
            y=3.619-.141*j
            stripface((x,y,z1),(x+.175,y,z1),(x+.175,y-.164,z2),(x,y-.164,z2),tint(0x2c686a,random.uniform(.79,1.26)))
    for x in [-1.432,-.169]:
        beam((x,3.089,k*.463),(x,3.618,0),.083,.094,wood)
beam((-1.536,3.631,0),(-.076,3.631,0),.089,.091,rust)
for x in [-1.426,-.186]:
    beam((x,3.585,0),(x,3.948,0),.067,.068,wood)
    oval(x,3.952,0,.078,.082,.078,gold,7)
for k in [-1,1]:
    cord([(-1.369,3.749,k*.042),(-.888,3.861,k*.039),(-.12,3.782,k*.069),(.231,3.913,k*.052)],.029,rigging)
# Guide sheave for the operator's haul line and coiled spare tackle.
board(1.117,0,1.312,.129,1.434,.132,wood)
limestone(1.117,.018,1.312,.263,.218,.307)
for k in [-1,1]:
    board(1.117,1.304,1.312+k*.092,.103,.234,.047,metal)
rim(1.12,1.437,1.239,.092,.143,brass)
bolt(1.12,1.437,1.449)
beam((.24,3.103,.29),(1.12,1.488,1.312),.029,.029,rigging)
for r in [.081,.111,.141,.171,.201]:
    cord([(.696+r*cos(i*pi/8),.078,.957+r*sin(i*pi/8)) for i in range(17)],.032,rigging)
# Chisel marks, plugs and feathers on the loading shelf.
for j in range(5):
    board(1.334,.569,-.775-.111*j,.075,.116,.042,iron)
    board(1.321,.636,-.775-.111*j,.082,.023,.046,brass)
bake("quarry",0)

start()
# X is the drive shaft. Each step runs between two iron-shod wooden rims.
def spoke(x,a,r):return (x,sin(a)*r,cos(a)*r)
with local(a=-pi/2):
    for z in [-.492,.492]:
        horizontal(0,0,z-.079,[(0,.279),(.134,.279),(.186,.221)],wood,16)
        rim(0,0,z-.012,.229,.12,metal)
    rim(0,0,-.766,.132,1.532,iron)
for i in range(36):
    a=i*pi/18;b=a+pi/18
    def plank(t,x,r):return spoke(x,t,r)
    sweep([[plank(a+.006,x,.948),plank(b-.006,x,.948),plank(b-.006,x,.998),plank(a+.006,x,.998)] for x in [-.484,.484]],tint(0xad6635,random.uniform(.73,1.25)))
    for k in [-1,1]:
        def tread(u,r):return spoke(k*u,a,r)
        beam(tread(.427,1.014),spoke(k*.427,b,1.014),.107,.112,wood)
        beam(tread(.444,1.078),spoke(k*.444,b,1.078),.048,.079,metal)
        if i%4==0:
            beam(tread(.424,.093),tread(.424,1.004),.093,.111,oak)
            beam(tread(.454,.459),spoke(k*.454,a+.452,.835),.066,.077,wood)
            oval(*tread(.507,1.022),.04,.052,.047,brass,6)
        if i%2==0:beam(tread(.38,.912),tread(.498,.912),.071,.059,metal)
bake("wheel",0)

# Slewing jib in its own coordinate system, pivot at (.24, 0, 0).
start()
lathe(0,3.248,0,[(0,.189),(.388,.151),(1.254,.121)],timber,12)
for y,r in [(3.294,.213),(3.565,.19),(4.266,.147),(4.439,.145)]:banded(0,y,0,r)
lathe(0,4.517,0,[(0,.116),(.072,.156),(.183,.024)],brass)
for k in [-1,1]:
    beam((-.083,3.782,k*.13),(1.799,3.984,k*.13),.145,.122,timber)
    beam((.048,3.38,k*.095),(1.246,3.879,k*.13),.097,.088,oak)
    beam((.036,4.45,k*.083),(1.68,4.038,k*.107),.03,.032,rigging)
    board(1.648,3.807,k*.131,.194,.273,.052,metal)
    for x in [.238,.456,.713,1.089,1.447]:
        bolt(x,3.783+x*.11,k*.188)
    beam((1.657,4.117,k*.061),(.064,3.91,k*.061),.029,.026,rigging)
rim(1.667,3.928,-.105,.152,.211,brass,16)
rim(1.667,3.928,-.164,.046,.324,metal,8)
bake("quarryarm",.003)

# The return stroke brings back only the yoke.
start()
rim(0,.562,-.056,.105,.112,metal,12)
rim(0,.562,-.066,.047,.132,brass,9)
for k in [-1,1]:
    beam((0,.513,0),(.194*k,.277,0),.037,.042,rigging)
    board(.194*k,.18,0,.049,.134,.054,metal)
beam((-.244,.284,0),(.244,.284,0),.039,.043,timber)
bake("quarryhook",.003)
