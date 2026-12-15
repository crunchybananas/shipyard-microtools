# Town clock. All four faces read the same village time. Ringing hardware
# pivots around a steel axle under the lantern, independently of the frame.
start()
teal=0x227973
ink=0x183449
brass=0xf1b350
sand=0xd6ae7b
brick=0x99492f

def stones(radius,height):
    for i in range(13):
        a=i*pi/13+.006
        b=(i+1)*pi/13-.006
        r=radius+(.199 if i==6 else .124)
        sweep([[(k*cos(t),height+k*sin(t),z) for t,k in [(a,radius),(a,r),(b,r),(b,radius)]]
               for z in [.025,.22 if i==6 else .164]],tint(sand,random.uniform(.88,1.2)))

def lancet(r,y,h,door=False):
    arched(0,y,.063,r,h,.084,dark)
    if door:
        for i in range(-5,6):
            x=i*r/5.61
            board(x,y,.079,r/5.97,h+sqrt(r*r-x*x)-.045,.048,tint(0x703225,random.uniform(.75,1.21)))
        for k in [-1,1]:
            for j in [.54,1.331]:
                board(k*.29,j,.118,.357,.055,.046,iron)
                for i in range(3):rim(k*(.163+.122*i),j+.027,.143,.018,.015,gold,6)
            rim(k*.108,1.041,.128,.052,.054,gold,8)
        rosette(0,1.668,.119,.195,brass)
    else:
        for i in [-1,0,1]:
            x=i*r*.595
            half=r*.265
            top=h+sqrt((r-.041)**2-(abs(x)+half)**2)
            outline=[(x-half,y+.043,.101),(x+half,y+.043,.101)]
            for k in range(5):
                u=x+half*(1-k*.5)
                outline.append((u,y+h+sqrt((r-.041)**2-u*u),.101))
            veneer(outline,.039,random.choice([0xffbf58,0xffb450,0xffbb51]))
            for j in [.29,.62,.95]:
                if j<top:board(x,y+j,.106,r*.563,.027,.026,wood)
        for i in [-1,1]:
            beam((0,y+h-.201,.116),(i*r*.744,y+h+.097,.116),.041,.033,wood)
    stones(r,y+h)
    for k in [-1,1]:
        lathe(k*(r+.052),y,.086,[(0,.078),(.073,.092),(.14,.057),(h-.079,.057),(h-.039,.089),(h,.084)],sand,8)
    if not door:board(0,y-.09,.073,2*r+.214,.1,.213,sand)

def pennon(x):
    # A split hem and a gold sun on the guild's red cloth.
    beam((x-.376,2.96,.327),(x+.376,2.96,.327),.057,.063,gold)
    def at(u,t):
        return (x+u*.313,2.96-t*(1.126-.173*(1-abs(u))),.322+.052*cos(u*5.3+t*4.)+.08*t)
    for i in range(-5,5):
        for j in range(6):
            a=i/5;b=a+.2;v=j/6;w=v+1/6
            stripface(at(a,v),at(a,w),at(b,w),at(b,v),0xc7843d if i in [-5,4] or j==5 else tint(0xb62d25,1-.06*(i%3)))
    rosette(x,2.522,.461,.218,brass)
    for k in [-1,1]:
        beam((x+k*.256,2.961,.11),(x+k*.256,2.961,.331),.058,.057,iron)

# Recessed ground floor, an overhanging council room and its carved corbels.
board(0,0,0,3.415,2.241,3.17,0xe7d1af)
board(0,2.21,0,3.681,1.684,3.481,0xf3bc79)
for y,w,h,c in [(0,3.535,.27,0x89786b),(.269,3.579,.077,sand),(2.16,3.813,.126,wood),(2.271,3.897,.078,oak),(2.353,3.831,.064,dark),(3.726,3.921,.165,dark),(3.892,4.07,.087,oak)]:
    board(0,y,0,w,h,w-.196,c)
for j in range(4):
    front=j%2==0
    reach=1.584 if front else 1.705
    with local(a=j*pi/2):
        if front:
            for i in range(3):
                board(0,i*.089,1.883-i*.12,1.413-i*.095,.093,.338,0xb09d89)
        for k in [-1,0,1]:
            x=k*(1.131 if front else 1.016)
            with local(x,0,reach):
                if front and not k:lancet(.499,.26,1.193,True)
                else:lancet(.407 if front else .354,.526,.927)
                if front and k:pennon(1.317*k-x)
            with local(x,0,reach+.161):
                lancet(.349,2.627,.571)
                for i in [-1,1]:
                    board(i*.472,2.396,.031,.072,1.32,.094,wood)
        for i in range(-4,5):
            x=i*(.432 if front else .397)
            beam((x,1.983,reach+.022),(x,2.202,reach+.287),.092,.127,wood)
            beam((x,3.831,reach+.174),(x,3.932,reach+.479),.111,.123,oak)
        for i in [-1,1]:
            board(i*(1.631 if front else 1.534),.017,reach,.15,2.151,.163,wood)
            board(i*(1.788 if front else 1.675),2.404,reach+.154,.13,1.41,.152,wood)
            for y in [.271,1.536,2.371,3.606]:
                board(i*(1.652 if front else 1.529),y,reach+.071,.196,.111,.166,sand)

# Concave copper roof in individual folded pans with raised standing seams.
def roof_point(i,t,u,lip=0):
    w=2.281-1.49*t
    d=2.168-1.379*t
    h=3.974+.683*t+.787*t*t+.116*u**6*(1-t)+lip
    return [(u*w,h,d),(-w,h,u*d),(-u*w,h,-d),(w,h,-u*d)][i]
for j in range(4):
    for i in range(8):
        a=i/8;b=a+.125
        for k in range(-6,6):
            u=k/6;v=u+1/6
            def pane(t,x):return roof_point(j,t,x,.022)
            stripface(pane(a,u),pane(a,v),pane(b,v),pane(b,u),tint(teal,random.uniform(.813,1.11)))
        for k in range(-6,6,2):
            u=k/6
            beam(roof_point(j,a,u,.038),roof_point(j,b,u,.033),.061 if k==-6 else .033,.049,0xa4703b if k==-6 else 0x225856)
    for k in range(-6,6):
        beam(roof_point(j,0,k/6),roof_point(j,0,(k+1)/6),.126,.147,dark)
    with local(a=j*pi/2):
        # Small projecting attic window and a finial on each hip.
        with local(0,0,1.932 if j%2 else 1.843):
            veneer([(-.444,4.101,0),(.444,4.101,0),(.444,4.552,0),(0,4.998,0),(-.444,4.552,0)],.761,brick)
            rim(0,4.486,.001,.263,.033,gold,16)
            rim(0,4.486,.036,.21,.014,ink,16)
            rosette(0,4.486,.057,.191,brass)
            for i in [-1,1]:
                beam((0,5.048,.057),(i*.553,4.481,.057),.108,.117,dark)
                stripface((0,5.047,.082),(i*.559,4.507,.082),(i*.559,4.507,-.872),(0,5.047,-.872),teal)
            lathe(0,5.011,.031,[(0,.041),(.106,.073),(.215,.014)],gold,8)

# Four gilded dials. The moving hands sit just forward of the chapter ring.
board(0,5.072,0,1.632,1.921,1.632,0x583322)
for y,w,h,c in [(5.222,1.977,.106,dark),(5.331,1.899,.07,brass),(6.861,1.863,.079,brass),(6.935,2.071,.126,dark),(7.064,1.926,.067,oak),(8.227,1.975,.095,dark),(8.312,2.116,.067,gold)]:
    board(0,y,0,w,h,w,c)
for j in range(4):
    with local(a=j*pi/2):
        for r,z,d,c in [(.721,.812,.033,ink),(.679,.845,.059,brass),(.618,.905,.026,ink),(.444,.933,.009,0x206061),(.396,.943,.01,ink)]:
            rim(0,6.136,z,r,d,c,40)
        for i in range(12):
            a=i*pi/6
            def dial(r,k=0):return (r*sin(a)+k*cos(a),6.136+r*cos(a)-k*sin(a),.947)
            beam(dial(.47),dial(.58),.047,.046,brass)
            if i%3==0:
                for k in [-.058,.058]:beam(dial(.482,k),dial(.585,k),.034,.041,brass)
            else:rim(*dial(.522),.025,.022,cream,6)
            petal(dial(.046),dial(.36,.041),dial(.212,-.051),0x986937)
        rim(0,6.136,.974,.084,.069,gold,12)
        for k in [-1,1]:
            for y in [5.487,6.762]:rosette(k*.632,y,.852,.101,brass)
            for y in [5.399,6.662]:board(k*.764,y,.764,.16,.205,.158,sand)
            beam((k*.706,7.653,.713),(k*.242,8.209,.713),.101,.129,oak)
            beam((k*.704,7.492,.708),(k*.449,7.999,.714),.071,.087,wood)
        lathe(.718,7.117,.718,[(0,.151),(.138,.132),(.159,.092),(.913,.101),(1.018,.156),(1.156,.154)],oak,8)
        for y in [7.274,8.019]:lathe(.718,y,.718,[(0,.125),(.059,.128)],gold,8)
        board(0,8.094,.708,1.58,.114,.178,wood)
        rosette(0,8.161,.814,.134,gold)
beam((-.782,8.025,0),(.782,8.025,0),.092,.094,iron)
# Faceted ogee lantern with gilded ribs and a hollow crown.
profile=[(8.364,1.496),(8.482,1.296),(8.544,1.158),(8.672,.976),(8.861,.819),(9.012,.79),(9.214,.722),(9.384,.596),(9.511,.427),(9.623,.201),(9.881,.111)]
for j in range(16):
    def peak(i,k,lip=0):
        a=(i+.5)*pi/8
        y,r=profile[k]
        return ((r+lip)*sin(a),y,(r+lip)*cos(a))
    for k in range(len(profile)-1):
        stripface(peak(j,k,.025),peak(j+1,k,.025),peak(j+1,k+1,.025),peak(j,k+1,.025),tint(teal,random.uniform(.811,1.164)))
        if j%2==0:beam(peak(j,k,.026),peak(j,k+1,.026),.041,.032,brass)
    beam(peak(j,0),peak(j+1,0),.079,.089,dark)
lathe(0,9.723,0,[(0,.162),(.081,.234),(.132,.204),(.231,.11),(.917,.042)],gold)
oval(0,10.627,0,.124,.139,.124,brass)
bake("hall",0)

# Cast bell and turned headstock. The clapper is visible below the sound bow.
start()
board(0,7.930,0,1.183,.126,.147,wood)
for i in [-1,1]:
    board(.209*i,7.751,0,.062,.359,.184,iron)
    rim(.209*i,7.999,.094,.038,.031,gold,9)
lathe(0,7.286,0,[(0,.443),(.042,.494),(.111,.461),(.146,.386),(.229,.329),(.411,.262),(.482,.22),(.513,.11),(.666,.091)],0xbd792b,24)
for y,r in [(7.322,.499),(7.42,.411),(7.639,.298),(7.687,.281)]:
    lathe(0,y,0,[(0,r),(.022,r)],0xfbd57e,24)
lathe(0,7.262,0,[(0,.396),(.024,.439)],0x643921,24)
oval(0,7.246,0,.101,.097,.101,iron,10)
vs[:]=[(x,y+.032,z) for x,y,z in vs]
bake("guildbell",.003)
