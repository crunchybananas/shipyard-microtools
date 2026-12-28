"""Woven ward standards. Local origin is the pin through the crossbar."""
import math

def bracket():
    beam((-.454,0,0),(.454,0,0),.048,.052,wood)
    for k in [-1,1]:
        oval(k*.449,0,0,.049,.057,.054,0xad7337,8)
        oval(k*.491,0,0,.023,.019,.019,gold,6)
        for x in [.388,.416]:
            beam((x*k,0,0),((x+.014)*k,0,0),.066,.062,gold)
        beam((k*.251,.004,-.255),(k*.251,.004,.007),.039,.04,iron)
        beam((k*.251,-.173,-.255),(k*.251,.004,-.033),.033,.038,iron)
        for i in range(3):
            x=k*(.069+i*.118)
            sweep([[(x+b,.047*cos(t*pi/8),.047*sin(t*pi/8)) for t in range(16)] for b in [-.031,.031]],0xb07134)
    for x in [-.315,0,.315]:
        oval(x,0,.05,.02,.024,.016,cream,6)

def standard(name,c):
    start()
    bracket()
    # Ripples narrow toward the weighted border. Stitch the motif on
    # the same undulating surface so that it never floats off the wool.
    def cloth(x,y,d=0):
        return (x+.021*y*sin(6*y),-y,.029*sin(21*x+1.4*y)+.064*y*y+.009*cos(27*x-8*y)+d)
    def lower(x):
        return 1.103-.652*abs(x)
    for j in range(12):
        a=-.36+j*.06
        b=a+.06
        for i in range(9):
            def corner(x,r):
                return cloth(x,.04+(lower(x)-.04)*r/9)
            stripface(corner(a,i),corner(a,i+1),corner(b,i+1),corner(b,i),tint(c,.95+.08*random.random()))
        for offset,col,w in [(0,0xbd772b,.035),(.067,0xffda78,.014)]:
            beam(cloth(a,lower(a)-offset),cloth(b,lower(b)-offset),w,.026,col)
    def line(points,w,color=0xffd478):
        for p,q in zip(points,points[1:]):
            beam(cloth(*p,.024),cloth(*q,.024),w,.014,color)
    for i in [-1,1]:
        x=i*.338
        line([(x,.078+.097*t) for t in range(9)],.023,gold)
        for t in range(9):
            oval(*cloth(x,.099+t*.089,.036),.012,.014,.008,cream,5)
        for j in [0,1]:
            u=(.331 if j else .036)*i
            h=lower(u)
            cord([cloth(u,h-.011),cloth(u,h+.068)],.011,gold)
            oval(*cloth(u,h+.065),.027,.025,.022,gold,7)
            lathe(*cloth(u,h+.176),[(0,.036),(.074,.024),(.097,.012)],0xd69244,7)
    for j in [0,1]:
        line([(i*.055,.092+j*.068) for i in range(-6,7)],.023,gold)
    for j in range(-5,6):
        x=j*.055
        petal(cloth(x-.027,.101,.022),cloth(x+.027,.101,.022),cloth(x,.157,.024),cream)
    if name=="Sheaf":
        for i in [-1,0,1]:
            def ear(x,y):return (x+i*(.711-y)*.42,y+.058*abs(i))
            line([ear(0,.784),ear(0,.252)],.024)
            for j in range(4):
                for k in [-1,1]:
                    y=.558-.068*j
                    pts=[ear(0,y),ear(.055*k,y-.023),ear(.071*k,y-.102),ear(.018*k,y-.063)]
                    stripface(*[cloth(*p,.029) for p in pts],0xffefbc if j%2 else 0xfbc75a)
            line([ear(-.058,.581),ear(0,.645),ear(.058,.581)],.018)
        for k in [-1,1]:line([(-.122,.693+.069*k),(0,.677),(.122,.693-.069*k)],.028)
    if name=="Heron":
        # Crane in profile, swept wing, long neck and ochre bill.
        line([(.097,.628),(.161,.527),(.1,.428),(.141,.335)],.061,cream)
        oval(*cloth(.163,.322,.038),.069,.043,.031,cream,8)
        oval(*cloth(.179,.31,.069),.011,.012,.007,iron,6)
        petal(cloth(.195,.319,.048),cloth(.311,.373,.041),cloth(.202,.353,.033),gold)
        oval(*cloth(-.015,.598,.045),.156,.087,.033,cream,10)
        for i in range(5):
            x=-.279+.045*i
            y=.593-.072*i
            stripface(cloth(.039,.614,.091),cloth(x+.091,y+.057,.064),cloth(x,y,.052),cloth(x+.123,y-.002,.054),0xffda89 if i%2 else 0xfff1cb)
        for k in [0,.061]:
            line([(-.023+k,.647),(-.06+k,.739),(-.02+k,.803),(.031+k,.812)],.017)
    if name=="Sun":
        for j in range(14):
            a=j*pi/7
            def pt(r,d=0):return cloth(r*cos(a+d),.516+r*sin(a+d),.038)
            stripface(pt(.118),pt(.187,-.154),pt(.237 if j%2 else .293,.082),pt(.186,.101),gold if j%2 else cream)
        oval(*cloth(0,.516,.04),.145,.146,.053,0xffda72,16)
        oval(*cloth(0,.516,.079),.094,.094,.026,0xffefba,12)
    bake("banner"+name,.002)
for symbol,dye in [("Sheaf",0xb9311c),("Heron",0x086769),("Sun",0x512e85)]:
    standard(symbol,dye)
start()
bracket()
# When the charter is suspended the steward binds the flag with two cords.
for i in range(3):
    beam((-.362,-.082-.055*i,0),(.362,-.082-.055*i,0),.081,.11,[0x70534b,0xb5864b,0xd4b174][i])
for side in [-1,1]:
    for j in [-1,1]:
        x=side*.216+j*.018
        cord([(x,-.028,-.071),(x,-.213,-.079),(x,-.248,.01),(x,-.222,.063),(x,-.018,.063)],.012,dark)
    oval(side*.213,-.142,.081,.041,.047,.021,0xb07134,8)
bake("bannerBound",.002)
