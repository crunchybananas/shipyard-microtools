"""Receiving granary in the east pass. Local +Z looks down the trade road."""
start()
pine=0x175861
straw=0xfac65f
plaster=0xe6c28a
rafter=0x492426
# The lowest course bites into the hillside. Keep the centre bay open through
# to the rear wall and let the actual road form the floor of the cart hall.
board(0,-.48,-2.88,6.21,4.03,.24,dark)
for side in [-1,1]:
    x=side*2.276
    board(x,-.66,0,1.715,4.07,5.78,0x443031)
    for i in range(11):
        for j in range(4):
            limestone(side*3.144,-.62+.326*j,(i-5)*.531,.424,.323,.52)
    for j in range(8):
        for i in range(3+j%2):
            width=.598 if not j%2 or i in [1,2] else .297
            u=(1.416+.602*i+.301) if not j%2 else [1.565,2.016,2.62,3.071][i]
            limestone(side*u,-.59+j*.454,2.861,width,.447,.37)
    for j in range(12):
        board(3.16*side,.66,(j-5.5)*.478,.146,2.555,.47,tint(oak,random.uniform(.75,1.09)))
    for i in range(5):
        z=(i-2)*1.417
        board(side*3.25,.591,z,.203,2.618,.201,rafter)
        beam((side*3.26,2.334,z),(side*3.744,3.146,z),.16,.165,wood)
        if i%2:
            with local(3.261*side,1.26,z,-side*pi/2):
                window(0,0,0)
    for z in [-1.79,-.12,1.53]:
        board(side*1.393,-.196,z,.197,3.46,.196,wood)
        beam((side*1.393,2.353,z),(side*.76,3.147,z),.15,.15,wood)
        beam((-1.37,3.16,z),(1.38,3.16,z),.22,.16,wood)
    for z in [-2.26,-1.55,-.84]:
        barrel(side*.973,.567,z)
    for x in [1.337,3.17]:
        board(side*x,-.355,3.014,.186,3.65,.232,rafter)
        for y in [.051,2.676]:
            board(side*x,y,3.014,.236,.173,.27,iron)
    beam((side*1.439,2.631,3.116),(side*.92,3.176,3.116),.159,.162,wood)
# Weathered track with stops and an overhanging loft on pegged brackets.
for i in range(-4,5):
    beam((i*.778,2.88,2.796),(i*.778,3.379,3.581),.17,.19,wood)
    board(i*.778,3.21,3.095,.188,.216,1.13,dark)
board(0,2.779,3.238,5.973,.114,.1,iron)
board(0,2.867,3.231,6.095,.075,.135,0xb18442)
board(0,3.156,0,7.169,.213,6.93,wood)
board(0,3.363,0,7.294,.112,7.032,pine)
board(0,3.452,0,6.912,1.693,6.674,plaster)
for side in [-1,1]:
    with local(3.463*side,0,0,-side*pi/2):
        for i in [-1,0,1]:
            window(2.16*i,3.718,.034)
        for i in [-3,-1,1,3]:
            board(i*1.096,3.442,.01,.169,1.76,.168,dark)
    with local(0,0,3.328*side,0 if side==1 else pi):
        veneer([(-3.48,5.037,0),(3.48,5.037,0),(0,8.51,0)],.139,plaster)
        for x in [-3.311,-1.486,0,1.486,3.311]:
            board(x,3.452,.039,.176,4.991-abs(x),.168,rafter)
        for s in [-1,1]:
            beam((s*3.392,5.048,.061),(0,8.46,.061),.18,.167,wood)
            beam((s*3.275,5.18,.061),(s*1.524,5.977,.061),.127,.118,wood)
            window(s*2.347,3.733,.052)
        for y,w in [(3.525,7.011),(5.066,7.192),(6.428,4.05)]:
            board(0,y,.086,w,.143,.203,dark)
        # Shuttered loading door and loft pulley.
        arched(0,3.588,.172,.932,1.49,.142,rafter)
        for k in range(-5,6):
            x=k*.147
            board(x,3.634,.215,.142,1.42+math.sqrt(.807**2-x*x),.139,tint(pine,random.uniform(.78,1.22)))
        for s in [-1,1]:
            for y in [3.806,5.166]:board(s*.421,y,.297,.789,.085,.083,oak)
            beam((s*.79,3.829,.307),(s*.053,5.166,.307),.111,.09,oak)
        rim(0,4.597,.337,.478,.042,straw,24)
        rim(0,4.597,.379,.421,.034,0x782a1a,24)
        for k in [-1,0,1]:
            def ear(dx,t):
                return (k*.434*t+dx,4.319+t,.431)
            beam(ear(0,0),ear(0,.544),.019,.021,straw)
            for i in range(4):
                x=(-1)**i*.058
                beam(ear(0,.242+i*.06),ear(x,.325+i*.06),.045,.036,straw)
        for i in range(-3,4):
            x=i*.153
            board(x,6.683,.044,.105,.711-abs(x)*.79,.136,pine)
        board(0,6.071,.576,.213,.215,2.244,wood)
        beam((0,5.888,.214),(0,6.151,1.316),.147,.13,wood)
        rim(0,5.958,1.429,.223,.128,iron)
        rim(0,5.958,1.558,.138,.03,straw)
        for x in [-.167,.167]:
            beam((x,5.99,1.484),(x,4.879,1.484),.019,.019,ash)
        cord([(-.166,4.879,1.484),(0,4.76,1.484),(.166,4.879,1.484)],.033,iron)
# Bell-cast overhang and staggered courses of fired clay with round butts.
for side in [-1,1]:
    def tile(t,z,lift=0):
        return (side*(4.028*t+lift*.73),8.681-4.196*t+.481*t**5+lift,z)
    for row in range(12):
        t=row/12
        for col in range(18):
            z=(col-8.5+.37*(row%2))*.431
            end=t+.107+random.uniform(-.006,.005)
            sweep([[tile(u,z+v,b+(u-t)*.52) for u,v in [(t,-.219),(end-.018,-.219),(end,-.134),(end,.134),(end-.018,.219),(t,.219)]] for b in [-.058,.013]],tint(0xb34824,random.uniform(.68,1.28)))
    for j in range(6):
        for z in [-3.96,3.96]:
            beam(tile(j/6,z,.084),tile((j+1)/6,z,.084),.224,.183,rafter)
            beam(tile(j/6,z,.18),tile((j+1)/6,z,.18),.069,.209,straw)
    beam(tile(1,-4),tile(1,4),.219,.198,dark)
for j in range(22):
    horizontal(0,8.787,-4.13+j*.373,[(0,.149),(.326,.188),(.379,.176)],tint(0x852b17,random.uniform(.84,1.14)))
for z in [-3.89,3.89]:
    lathe(0,8.642,z,[(0,.132),(.29,.193),(.41,.064),(.806,.025)],gold,10)
    oval(0,9.046,z,.141,.14,.141,straw)
# A short offloading stage on the river side. The first edge is clear
# of the approach even while the road bends past the steps.
for x in [1.98,3.06]:
    for z in [3.775,4.696,5.611]:
        board(x,-1.717,z,.19,2.027,.179,dark)
        limestone(x,-.84,z,.33,.439,.352)
    beam((x,.068,3.42),(x,.068,5.945),.166,.175,wood)
for j in range(12):
    board(2.565,.167,3.649+.193*j,1.658,.089,.187,tint(ash,random.uniform(.9,1.23)))
for j in range(4):
    board(2.566,.007-.189*j,5.973+.253*j,1.629,.107,.256,wood)
for x in [1.941,3.187]:
    beam((x,-.736,6.879),(x,.122,5.768),.143,.138,wood)
    board(x,-1.41,6.657,.146,.804,.171,wood)
    limestone(x,-1.11,6.657,.29,.457,.293)
crate(2.17,.262,3.977)
crate(2.91,.262,3.977)
barrel(2.906,.262,4.741)
sack(2.237,.262,4.811,0xca984c)
sack(2.689,.262,5.356,0xc2863e)
sack(2.308,.884,4.051,0xdfb169)
# Twin coach lamps on scrolled brackets. Opaque honey glass and iron ribs.
for sign in [-1,1]:
    x=sign*3.08
    z=3.914
    beam((x,2.751,3.051),(x,2.751,4.003),.084,.086,iron)
    cord([(x,2.311,3.176),(x,2.513,3.398),(x,2.698,3.786)],.059,iron)
    lathe(x,1.784,z,[(0,.045),(.1,.189),(.183,.138),(.561,.195),(.595,.243),(.811,.054),(.956,.046)],iron,8)
    lathe(x,1.975,z,[(0,.148),(.361,.205)],0xffd47d,8)
    for j in range(8):
        a=j*pi/4
        beam((x+.148*sin(a),1.971,z+.148*cos(a)),(x+.205*sin(a),2.341,z+.205*cos(a)),.019,.02,wood)
    for y,r in [(1.908,.176),(2.368,.247)]:
        lathe(x,y,z,[(0,r),(.029,r)],gold,8)
bake("depot",.004)
start()
for i in range(8):
    board((i-3.5)*.175,-.147,0,.17,2.868,.123,tint(pine,random.uniform(.76,1.23)))
for y in [.105,1.243,2.463]:
    board(0,y,.068,1.414,.138,.109,wood)
    for x in [-.591,.591]:
        oval(x,y+.07,.133,.031,.028,.017,gold,6)
for i in [0,1]:
    beam((-.638,.243+i*1.174,.072),(.638,1.244+i*1.174,.072),.141,.096,oak)
for x in [-.453,.453]:
    board(x,2.461,.035,.119,.366,.176,iron)
    rim(x,2.823,.088,.115,.084,iron)
    rim(x,2.823,.174,.041,.011,gold)
bake("barnslider",.004)
