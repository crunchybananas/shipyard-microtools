# Executed by craft.py after the shared mesh, masonry and joinery helpers.
# Local +Z faces the street. Keep the two doorstep positions (±1, 2)
# and all four approach cells free at a villager's shoulder height.
from math import sqrt
from contextlib import contextmanager

@contextmanager
def local(x=0,y=0,z=0,a=0):
    first=len(vs)
    yield
    c,s=cos(a),sin(a)
    vs[first:]=[(x+u*c-v*s,y+h,z+u*s+v*c) for u,h,v in vs[first:]]

def veneer(front,thickness,c):
    # Front is an anticlockwise outline in the local XY plane.
    sweep([[(x,y,z+b) for x,y,z in front] for b in [-thickness,0]],c)

def rim(x,y,z,r,depth,color,n=12):
    horizontal(x,y,z,[(0,r),(depth,r)],color,n)

def arched(x,y,z,r,h,d,c):
    veneer([(x-r,y,z),(x+r,y,z)]+[(x+r*cos(j*pi/12),y+h+r*sin(j*pi/12),z) for j in range(13)],d,c)

def rosette(x,y,z,r,c):
    for i in range(7):
        a=i*2*pi/7
        def at(t,b,k):
            return (x+r*(t*sin(a)+b*cos(a)),y+r*(t*cos(a)-b*sin(a)),z+k*r)
        stripface(at(.12,0,0),at(.68,.321,.08),at(1,0,0),at(.68,-.321,.08),tint(c,.93+.1*(i%2)))
    rim(x,y,z,r*.35,r*.19,gold,8)

def casement(w,h,trim,shutters=True):
    # Inset leaded glass, stone sill, slatted painted shutters.
    board(0,0,0,w+.113,h+.103,.074,dark)
    for i in [-1,1]:
        for j in range(3):
            board(i*w*.244,.073+j*h*.32,.041,w*.434,h*.28,.032,random.choice([0xffba53,0xffbd5a,0xffaf4c]))
        if shutters:
            for j in range(3):
                board(i*(w*.5+.107+j*.077),.028,.015,.073,h+.035,.055,tint(trim,random.uniform(.83,1.15)))
            for k in [.166,.811]:
                board(i*(w*.5+.182),k*h,.06,.241,.048,.052,0x764732)
                rim(i*(w*.5+.127),k*h+.023,.085,.019,.017,gold,6)
    board(0,-.049,.026,w+.275,.088,.211,0xab8c6d)
    board(0,h+.072,.042,w+.261,.079,.14,wood)

def flowers(n,c):
    board(0,-.16,.047,.922,.162,.216,0x964522)
    for h in [-.141,-.055]:board(0,h,.153,.963,.037,.044,0xdf9951)
    for i in [-1,1]:
        board(i*.363,-.18,.166,.037,.211,.033,iron)
    for j in range(n):
        x=(j/(n-1)-.5)*.752
        y=random.uniform(.117,.282)
        beam((x,0,.091),(x,y,.159),.019,.017,moss)
        for k in [-1,1]:
            u=x+.113*k
            petal((x,.018,.102),(u,.097,.207),(x+.022*k,.114,.151),random.choice([0x506021,0x728b32,0x8b9a37]))
            petal((x,.038,.097),(u,.149,.116),(x+.014,.077,.186),0x4c752b)
        rosette(x,y,.173,random.uniform(.059,.103),c[j%len(c)])

def entry(tone):
    # Segmented frame, recessed door, brass studs and iron latch ring.
    arched(0,.213,.059,.531,1.364,.142,dark)
    for k in [-1,1]:
        board(.534*k,.218,.094,.099,1.39,.142,wood)
        for j in range(3):
            limestone(k*.565,.011+j*.171,.078,.189,.167,.216)
    for i in range(-4,5):
        x=i*.107
        board(x,.239,.062,.103,1.322+sqrt(.493**2-x*x),.046,tint(tone,random.uniform(.86,1.11)))
    for i in range(13):
        def at(a,r,z):return (r*cos(a),1.591+r*sin(a),z)
        a=i*pi/13+.005;b=(i+1)*pi/13-.005
        sweep([[at(a,.486,z),at(a,.604,z),at(b,.604,z),at(b,.486,z)] for z in [.003,.176]],0xc5a079 if i!=6 else 0xe8c798)
    for y in [.494,1.31]:
        board(-.249,y,.096,.458,.046,.038,iron)
        for j in range(3):rim(-.43+.168*j,y+.024,.116,.016,.016,gold,6)
    for r,c,z in [(.221,wood,.087),(.172,0xffbc5b,.109)]:
        rim(0,1.696,z,r,.031,c)
    for k in [-1,1]:
        beam((-.126,1.696+k*.126,.144),(.126,1.696-k*.126,.144),.027,.028,dark)
    rim(.279,1.003,.084,.055,.057,gold,8)
    cord([(.279+.064*sin(j*pi/6),.953+.067*cos(j*pi/6),.156) for j in range(13)],.019,0xd59a3c)
    for i in range(2):limestone(0,i*.111,.301-i*.179,1.047-i*.081,.109,.321,0xad957a)

def flue(x,z,cap,single=False):
    # Crown height is shared with the smoke origins in the renderer.
    with local(x,cap-2.631,z):
        board(0,0,0,.505,2.154,.476,0x866859)
        for j in range(12):
            y=.172*j
            for k in [-1,1]:
                if j%2:board(k*.139,y,0,.271,.16,.545,tint(0xa15132,random.uniform(.82,1.24)))
                else:board(0,y,k*.137,.554,.16,.264,tint(0x95432d,random.uniform(.81,1.21)))
        for y,w,c in [(1.75,.6,0x703a27),(2.036,.66,0x683728),(2.129,.718,0xae8862)]:
            board(0,y,0,w,.095,w,c)
        for k in ([0] if single else [-1,1]):
            lathe(k*.145,2.214,0,[(0,.137),(.247,.091),(.307,.138),(.399,.139),(.417,.103)],0xb15a36,10)
            lathe(k*.145,2.622,0,[(0,.086),(.012,.09)],0x261f21,10)

def tiled(width,depth,peak,eave,c,rows,columns,flare=.23,hip=0,trim=dark,rounded=False):
    # Ridge runs along Z. Tile arcs track both the easing of each pitch
    # and the small upsweep at the eave ends.
    for k in [-1,1]:
        def at(t,u,h=0):
            return (k*((width-hip*.29)*t+hip*.29*(1-(1-t)**2)+h*.61),
                    peak+(eave-peak)*t+flare*(t**4-t)+h*.75+.061*t*u**6,
                    u*(depth-hip*(1-t)))
        for j in range(rows):
            t=j/rows
            v=(j+1)/rows
            a,b,d,e=at(t,-1),at(v,-1),at(v,1),at(t,1)
            if k>0:stripface(e,d,b,a,wood)
            else:stripface(a,b,d,e,wood)
            for i in range(-1,columns):
                u0=-1+2*max(0,i+.5*(j%2))/columns
                u1=-1+2*min(columns,i+1+.5*(j%2))/columns
                if u1-u0<.01:continue
                end=v+random.uniform(.144,.235)/rows
                r=(u1-u0)*.493
                mid=(u0+u1)*.5
                s=(.356 if rounded else .13)/rows
                shape=[(t,-1),(end-s,-1),(end-.19*s,-.69),(end,0),(end-.19*s,.69),(end-s,1),(t,1)]
                if k>0:shape.reverse()
                sweep([[at(q,mid+u*r,.031+h+(q-t)*rows*.042) for q,u in shape] for h in [0,.043]],tint(c,random.uniform(.762,1.225)))
        for side in [-1,1]:
            cord([at(j/8,side,.124) for j in range(9)],.123,trim)
            cord([at(j/8,side,.194) for j in range(9)],.054,0xd29950)
        board(k*width,eave-.021,0,.113,.141,depth*2+.136,trim)
        if hip:
            for side in [-1,1]:
                for j in range(rows):
                    a=j/rows;b=(j+1.13)/rows
                    def tip(t,u):return (u*width*t,peak+(eave-peak)*t+flare*(t**4-t)+.082,side*(depth-hip*(1-t)))
                    if k==1:
                        for i in range(-6,6):
                            p,q=i/6,(i+1)/6
                            stripface(tip(a,p),tip(max(.004,a),q),tip(b,q),tip(b,p),tint(c,random.uniform(.81,1.177)))
    for j in range(columns):
        start=(depth-hip)*(2*j/columns-1)
        horizontal(0,peak+.069,start,[(0,.109),(.049,.134),(2*(depth-hip)/columns+.036,.117)],tint(trim,random.uniform(.91,1.13)),8)

def lower(style,plaster,trim,door):
    # Shallow side bays leave the cart track clear. Two plinth courses
    # change bond at each corner.
    board(0,.09,0,3.363,2.486,3.095,plaster)
    for j in range(4):
        with local(a=j*pi/2):
            z=1.548 if j%2==0 else 1.681
            width=3.364 if j%2==0 else 3.096
            for i in range(2):
                n=5+((i+j)%2)
                for b in range(n):
                    limestone(width*((b+.5)/n-.5),i*.196,z-.024,width/n-.007,.191,.162)
            for y in [.376,2.346,2.522]:
                board(0,y,z,width+.152,.123,.146,wood)
            for k in [-1,1]:
                board(k*width/2,.187,z,.146,2.372,.149,dark)
                x=.571 if j==0 else .629
                board(k*x,.372,z,.109,2.035,.124,wood)
                if j:
                    beam((k*.617,.492,z),(k*width*.476,2.368,z),.127,.109,wood)
                    if style==2:
                        beam((k*.617,2.371,z),(k*width*.476,.492,z),.119,.102,wood)
            if j:
                with local(0,.919,z+.04):
                    casement(.719,.874,trim,j==2)
            else:
                with local(0,0,z):entry(door)
                for k in [-1,1]:
                    with local(1.129*k,.955,z+.024):
                        casement(.531,.895,trim,style!=3)
                    if style in (0,3):
                        with local(1.182*k,.844,z+.017):
                            flowers(6,[0xffd058,0xc22926,0xffefcc] if style==0 else [0xce5989,0xa465cb,0xffdded])
            for k in [-1,1]:
                for x in [.44,1.373]:
                    board(k*x,2.421,z+.087,.089,.212,.312,oak)
                    beam((k*x,2.187,z+.051),(k*x,2.467,z+.273),.091,.091,wood)

def gables(peak,plaster,trim,loft=False):
    for k in [-1,1]:
        with local(a=pi if k<0 else 0):
            z=1.644
            veneer([(-1.814,2.546,z),(1.814,2.546,z),(0,peak-.037,z)],.171,plaster)
            board(0,2.524,z,3.592,.157,.171,dark)
            for i in [-1,1]:
                beam((1.846*i,2.628,z),(0,peak,z),.147,.163,dark)
                beam((i*1.592,2.661,z),(i*.536,3.35,z),.094,.121,wood)
                board(i*.547,2.662,z,.092,1.469 if loft else 1.218,.108,wood)
            with local(0,2.891,z+.111):
                casement(.793,1.016 if loft else .819,trim)
            y=4.921 if loft else 4.202
            board(0,y-.279,z,.101,peak-y+.183,.107,wood)
            rim(0,y,z+.048,.234,.064,trim)
            rosette(0,y,z+.127,.193,0xffdda1)

def hearth():
    lower(0,0xf7ddb2,0x236379,0x955029)
    gables(4.968,0xe9b17a,0x286274)
    tiled(2.096,1.979,5.141,2.531,0xb5351e,10,13,.273,trim=0x763c2b,rounded=True)
    flue(.933,-.627,5.86)
    # Split timber is stacked under the rear eaves.
    for i in range(5):
        for j in range(3):
            x=-1.335+i*.194+.061*(j%2)
            y=.116+j*.168
            horizontal(x,y,-1.788,[(0,.093),(.236,.091)],wood,8)
            rim(x,y,-1.796,.074,.018,0xe5b677,8)
    for side in [-1,1]:
        for k in range(7):
            x=side*(.334+k*.236)
            y=5.036-abs(x)*1.368
            beam((x,y,1.954),(x,y+.14,1.954),.053,.057,0x904527)
            oval(x,y-.02,1.954,.047,.067,.041,0xf0b161,6)

def slateLoft():
    lower(1,0xf0e7cf,0x8d312b,0x32566b)
    gables(5.71,0xf9e6be,0x9e3923,True)
    tiled(2.046,1.991,5.876,2.609,0x30536c,11,12,.443,trim=0x203a49)
    # Matching projecting dormers and a bowed oriel above the door.
    for k in [-1,1]:
        with local(a=k*pi/2):
            with local(.467*k,0,1.59):
                board(0,3.247,-.481,1.11,.959,1.104,wood)
                veneer([(-.555,4.181,.081),(.555,4.181,.081),(0,4.967,.081)],.933,0xebd8a4)
                with local(0,3.37,.134):casement(.63,.64,0x992e27,False)
                for j in [-1,1]:
                    beam((j*.641,4.086,.172),(0,5.051,.172),.109,.132,dark)
                    board(.491*j,3.261,.118,.085,.954,.104,oak)
                with local(0,0,-.382):
                    tiled(.683,.724,4.997,4.133,0x334e68,4,5,.084,trim=0x233645)
        lathe(0,5.819,k*1.982,[(0,.067),(.317,.051),(.348,.118),(.403,.109),(.536,.054),(.765,.008)],gold,9)
        oval(0,6.024,k*1.982,.082,.103,.082,0x8f3928,8)
    for k in [-1,1]:
        beam((k*.404,2.382,1.649),(k*.602,2.828,2.061),.119,.105,dark)
    board(0,2.741,1.935,1.373,.162,.633,wood)
    board(0,2.892,1.91,1.227,1.266,.516,0x853823)
    for i in [-1,0,1]:
        with local(.401*i,3.013,2.205):casement(.286,.878,0x762924,False)
    for j in range(5):
        def hood(u,t):
            return (u*(.796-.314*t),4.082+.418*t,2.428-.763*t)
        for i in range(-4,4):
            a=j*.2;b=a+.218;u=i*.25;v=u+.246
            front=[hood(u,a),hood(v,a),hood(v,b),hood(u,b)]
            sweep([[(x,y+h,z+h) for x,y,z in front] for h in [0,.045]],tint(0x355d76,random.uniform(.83,1.19)))
    for k in [-1,1]:
        beam(hood(k,0),hood(k,1),.069,.078,0xc4833a)
        stripface(hood(k,0),hood(k,1),(.482*k,4.103,1.668),(.783*k,4.087,1.824),0x663a32)
    board(0,4.046,2.413,1.655,.101,.096,dark)
    flue(-.723,-1.148,6.59,True)

def gallery():
    lower(2,0xdfb073,0x3e6a54,0x235043)
    # Jettied upper storey with an open front loggia and turned balusters.
    board(0,2.621,-.113,3.742,1.672,3.392,0xe4af6c)
    for j in range(4):
        with local(a=j*pi/2):
            z=[1.584,1.872,1.812,1.872][j]
            width=3.77 if j%2==0 else 3.63
            for y in [2.559,4.086]:
                board(0,y,z,width,.155,.184,0x593525)
                board(0,y+.072,z+.094,width,.034,.027,0xd3974d)
            for i in [-1,0,1]:
                with local(i*1.128,2.891,z+.051):casement(.687,.831,wood,False)
            for i in range(-2,2):
                board((i+.5)*1.164,2.68,z,.098,1.446,.116,0x61412f)
            if j!=0:continue
            for i in range(5):board(0,2.601,1.661+i*.164,3.616,.133,.161,tint(oak,.886+.039*i))
            for i in [-1,1]:
                for x in [.573,1.581]:
                    beam((i*x,2.149,1.584),(i*x,2.609,2.278),.114,.107,wood)
                    board(i*x,2.656,2.293,.118,1.666,.126,0x34584b)
                    for y in [2.739,3.266,4.022]:board(i*x,y,2.293,.158,.093,.164,0xd89748)
                board(i*1.612,3.274,1.927,.111,.102,.783,wood)
            for i in range(-9,10):
                lathe(i*.172,2.716,2.299,[(0,.062),(.127,.028),(.226,.067),(.274,.069),(.318,.039),(.513,.028),(.571,.064)],0x6d4230,6)
            board(0,3.244,2.295,3.484,.091,.129,wood)
            board(0,3.312,2.295,3.551,.042,.147,0xeab575)
            for k in [-1,1]:
                with local(k*1.082,3.144,2.384):flowers(6,[0xe0422e,0xf9d26a,0xffecbc])
            veneer([(-.414,2.756,2.404),(0,2.5,2.423),(.414,2.756,2.404),(.414,3.365,2.404),(-.414,3.365,2.404)],.045,0x125448)
            for k in [-1,1]:
                beam((k*.362,3.309,2.435),(k*.362,2.784,2.435),.027,.023,gold)
                beam((0,2.566,2.447),(k*.362,2.784,2.435),.027,.023,gold)
            rosette(0,2.979,2.467,.259,0xf7e8a3)
    with local(0,0,.194,pi/2):
        tiled(2.272,2.134,5.76,4.143,0x327369,8,12,.327,hip=1.219,trim=0x703e24,rounded=True)
    flue(-1.091,-.814,6.17)

def porch():
    lower(3,0xffce92,0x2a7074,0x276265)
    # A thick, combed reed roof, cropped at the hips. Separate strips
    # follow the eave curvature and run up to the bound ridge.
    for k in [-1,1]:
        def at(t,u,h=0):
            x=2.209*t+.071*sin(pi*t)
            d=2.116-.86*(1-t)**3
            y=4.784-2.619*t+.431*t**3+.093*u*u+.057*cos(3.4*u)
            return (k*(x+h*.619),y+h*.764,u*d)
        for j in range(10):
            t=j*.1
            for i in range(24):
                u=i/12-1
                stripface(at(t,u),at(t+.1,u),at(t+.1,u+1/12),at(t,u+1/12),0x7f4d29)
        for i in range(58):
            a=i/29-1
            shade=tint(0xca8c44,random.uniform(.786,1.127))
            h=random.uniform(.193,.236)
            end=random.uniform(.991,1.041)
            for j in range(7):
                t=end*j/7;q=end*(j+1)/7
                stripface(at(t,a,h),at(q,a,h+.012),at(q,a+.036,h+.01),at(t,a+.036,h),tint(shade,1.093-.025*j))
                if not i%2:
                    beam(at(t,a+.013,h+.019),at(q,a+.013,h+.019),.009,.008,0xe7af5e)
            stripface(at(end,a,h+.015),at(end,a+.036,h+.015),at(end,a+.036,-.084),at(end,a,-.084),tint(shade,.691))
        for side in [-1,1]:
            for j in range(8):
                a=j/8;b=(j+1)/8
                stripface(at(a,side,0),at(b,side,0),at(b,side,.214),at(a,side,.214),0x966331)
            cord([at(j/8,side,.047) for j in range(9)],.136,wood)
        # Plaster the cropped gable up to the inward turn in the thatch.
        with local(a=pi if k<0 else 0):
            veneer([(-1.826,2.553,1.566),(1.826,2.553,1.566),(.611,4.167,1.566),(-.611,4.167,1.566)],.159,0xf8d190)
            for j in [-1,1]:
                beam((j*1.858,2.581,1.64),(j*.643,4.108,1.64),.116,.124,wood)
        with local(0,0,0,pi if k<0 else 0):
            arched(0,2.63,1.616,.441,.608,.108,dark)
            arched(0,2.698,1.658,.369,.535,.078,0xffbb57)
            board(0,2.623,1.687,.057,1.026,.061,wood)
            board(0,3.156,1.689,.823,.066,.057,wood)
            for j in [-1,1]:
                beam((j*1.587,2.64,1.624),(j*.46,3.423,1.624),.109,.081,wood)
            for j in range(12):
                t=j/12;u=(j+1)/12
                def hip(t,x):return (x*(.126+t*1.101),5.041-1.467*t,1.369+t*.788)
                stripface(hip(t,-1),hip(u,-1),hip(u,1),hip(t,1),tint(0xc08340,1.06-j*.019))
            for i in [-1,1]:
                cord([hip(t/9,i) for t in range(10)],.114,0xa57132)
                for j in range(6):
                    beam(hip(j/6,i),hip(j/6+.059,i*.763),.049,.047,0xe2b670)
            board(0,3.542,2.073,2.479,.096,.138,0x9e6938)
            for j in range(-13,14):
                beam(hip(.021,j/13),hip(1.023,j/13),.041,.032,tint(0xd69a51,random.uniform(.784,1.19)))
    horizontal(0,4.928,-1.461,[(0,.133),(2.922,.136)],0x8c572b,10)
    for j in range(12):
        for k in [-1,1]:
            beam((0,5.067,-1.399+j*.249),(k*.41,4.624,-1.317+j*.249),.037,.037,0xe2be86)
    # Pegged porch. Vegetation hangs from the overhang, leaving the
    # entry and two places by the door clear.
    for k in [-1,1]:
        x=.614*k
        board(x,.052,2.404,.107,2.243,.127,wood)
        limestone(x,.013,2.404,.186,.317,.203)
        beam((x,1.68,2.404),(k*.202,2.227,2.404),.096,.112,wood)
        beam((x,1.648,2.404),(x,2.181,1.81),.076,.089,wood)
        board(x,2.176,2.084,.118,.093,1.082,wood)
    with local(0,0,2.082):
        tiled(.847,.579,2.873,2.222,0x287378,4,6,.097,trim=0x67412a)
    board(0,2.419,2.331,.112,.461,.15,dark)
    for k in [-1,1]:
        for i in range(8):
            a=i*1.248
            x=k*(.879+i*.12)
            y=2.344+.083*cos(a)
            for j in range(4):
                u=x+.211*sin(j*2.4);v=y+.146*cos(j*2.39)
                petal((x,y,1.818),(u,v,1.844),(u-.076,v+.116,1.776),tint(0x536b27,random.uniform(.77,1.374)))
            for j in range(random.randint(1,5)):
                oval(x+.027*sin(a+j),y-.085-j*.069,1.888,.068-j*.009,.064,.051,tint(0xb175ac,.823+.116*j),5)
    flue(1.019,-.965,5.56,True)

for design,name in [(hearth,"cottage"),(slateLoft,"loft"),(gallery,"gallery"),(porch,"porch")]:
    start()
    design()
    bake(name,0)
