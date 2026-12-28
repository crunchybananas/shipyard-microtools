# Market conversion, local +Z faces the baking bench at (0, 2).
clay=0xab4a2b
butter=0xf8cc7f
teal=0x27525b
def loaf(x,y,z,turn=0):
    with local(x,y,z,turn):
        form([(0,0,0,.144,.083),(.044,0,0,.17,.09),(.115,0,0,.131,.075),
              (.136,0,0,.087,.046)],random.choice([0xbf631f,0xcd7227,0xc47731]),10)
        for k in [-1,0,1]:
            a=k*.068
            cord([(a-.034,.102,.076),(a,.138,.023),(a+.029,.136,-.041)],.019,0xffce71)
def bakery():
    start()
    # The shop wall behind the beehive oven.
    board(0,.02,-.499,3.59,2.731,2.11,0xe6ba7e)
    for j in range(2):
        for k in range(8):
            limestone((k-3.5)*.454,j*.186,-.485,.452,.179,2.201)
    for sign in [-1,1]:
        for y in [.34,2.258,2.669]:
            board(0,y,-.49,3.735,.133,2.228,dark)
        for z in [-1.56,.55]:
            board(sign*1.759,.321,z,.174,2.431,.143,wood)
        with local(sign*1.793,0,-.498,-sign*pi/2):
            with local(y=.971):casement(.816,.826,teal)
            with local(y=.962,z=.093):flowers(7,[0xffba37,0xb1220b,cream])
        with local(1.073*sign,1.094,-1.561,pi):casement(.739,.69,teal)
    with local(0,0,-1.564,pi):entry(teal)
    for z,a in [(.613,0),(-1.603,pi)]:
        with local(z=z,a=a):
            veneer([(-1.8,2.69,0),(1.8,2.69,0),(0,4.704,0)],.11,0xffdfac)
            for i in [-1,1]:
                beam((0,4.642,.04),(1.79*i,2.72,.04),.106,.133,wood)
                board(.575*i,2.718,.07,.091,1.294,.117,dark)
                beam((i*.648,2.772,.072),(i*1.11,3.368,.072),.106,.117,wood)
            board(0,2.696,.021,3.796,.11,.191,wood)
            with local(y=2.953):casement(.594,.692,teal,False)
            rosette(0,4.118,.102,.198,0xc3441e)
    with local(z=-.403):
        tiled(2.053,1.539,4.787,2.515,clay,10,12,.24,rounded=True)
    flue(.825,-.131,5.561)
    # Vault built from concentric brick rings with a deep arch and firebox.
    for row,(r,y) in enumerate([(.947,.046),(.917,.24),(.914,.434),(.883,.628),
                                (.866,.822),(.84,1.016),(.772,1.21),(.662,1.404),(.501,1.598),(.315,1.792)]):
        for j in range(24):
            a=(j+.5*(row%2))*pi/12
            with local(z=.553):
                voussoir(a,.255,y,.19,r,.283,tint([clay,0x9e4122,0xb75833,0xc06445][(j+row)%4],random.uniform(.87,1.13)))
    for i in range(13):
        def at(t,r,z):return (r*cos(t),1.043+r*sin(t)*.787,z)
        a=i*pi/13+.006;b=(i+1)*pi/13-.006
        sweep([[at(a,.494,z),at(a,.682,z),at(b,.682,z),at(b,.494,z)] for z in [1.037,1.502]],
              0xe9c08b if i!=6 else 0xffdfab)
    for i in [-1,1]:
        for j in range(2):
            limestone(i*.591,.829+j*.109,1.341,.199,.104,.336,0xd9ab7e)
    arched(0,.824,1.451,.5,.116,.024,0x331716)
    for k in range(10):
        x=(k-4.5)*.088
        oval(x,.894,1.472,.056,.043,.026,0xffb646 if k%3 else 0xbc3714,6)
    board(0,.736,1.366,1.627,.107,.494,0xb28a69)
    board(0,.713,1.604,1.647,.057,.083,0x62412e)
    for i in [-1,1]:
        for j in range(6):
            lathe(i*(.108+.162*(j%3)),.098+.19*(j//3),1.377,[(0,.091),(.192,.082)],wood,6)
            horizontal(i*(.108+.162*(j%3)),.186+.19*(j//3),1.455,[(0,.08),(.072,.076)],ash,8)
    # Saffron-striped awning, bread stands and an overhead pretzel.
    for i in range(15):
        def cloth(t,u):
            return ((i+u-7.5)*.264,2.662-.477*t-.142*sin(pi*t)+.043*sin(pi*u),.673+1.31*t)
        c=teal if i%2==0 else 0xf6c378
        for j in range(4):
            u=j/4;v=u+.25
            for k in range(4):
                p=k/4;q=p+.25
                stripface(cloth(p,u),cloth(q,u),cloth(q,v),cloth(p,v),c)
            def hem(a):
                x,y,z=cloth(1,a)
                return (x,y-.106-.117*sin(pi*a),z+.032)
            stripface(cloth(1,u),hem(u),hem(v),cloth(1,v),c)
            beam(hem(u),hem(v),.027,.026,gold)
    for side in [-1,1]:
        x=1.365*side
        beam((1.785*side,1.721,.61),(1.785*side,2.18,1.967),.091,.079,oak)
        with local(x,0,1.049):
            board(0,.027,0,.912,.817,.813,teal)
            for k in range(6):
                board((k-2.5)*.151,.074,.42,.141,.727,.053,tint(teal,random.uniform(.87,1.27)))
            board(0,.809,0,1.061,.111,.907,ash)
            for j in range(2):
                board(0,.923+j*.065,.306-j*.334,.986,.084,.071,wood)
                for k in range(4):
                    loaf((k-1.5)*.219,.934+j*.07,.136-j*.337,pi/2+random.uniform(-.106,.106))
            rosette(0,.471,.46,.207,0xf9c76c)
    board(0,2.138,1.968,3.77,.074,.093,wood)
    with local(1.337,1.721,1.859):
        for k in [-1,1]:
            beam((k*.18,0,0),(k*.18,.461,.055),.027,.023,iron)
            cord([(k*.188+.166*cos(j*pi/10),.047+.148*sin(j*pi/10),.011*k) for j in range(21)],.072,0xd68531)
            beam((0,-.02,.051),(k*.18,-.187,.051),.078,.061,0xeea545)
            beam((k*.22,-.12,.044),(0,-.181,.016),.079,.086,0xb85f21)
    # Brass socket for the existing export pennant.
    lathe(-1.83,2.287,-.26,[(0,.067),(1.744,.053),(1.759,.081),(1.853,.081)],wood,9)
    bake("bakehouse",0)
bakery()
start()
board(0,.745,.407,.558,.056,.444,ash)
for k in [-1,1]:
    board(k*.259,.801,.407,.033,.069,.441,oak)
    board(0,.799,.409+k*.211,.539,.052,.024,oak)
    loaf(0,.811,.404+k*.093,.021*k)
loaf(.024,.918,.407,.374)
bake("breadtray",0)
start()
# The two side grips reach the hands without passing through the apron.
for side in [-1,1]:
    beam((side*.247,.774,.247),(side*.107,.879,.466),.041,.042,wood)
    beam((side*.108,.886,.468),(side*.046,.884,.554),.033,.04,iron)
board(0,.874,.574,.418,.031,.246,ash)
for k in [-1,1]:
    board(k*.126,.905,.563,.026,.008,.186,0xb38050)
bake("bakerpeel",.004)
start()
loaf(0,.907,.574)
bake("batch",0)
