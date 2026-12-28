"""The carpenters' staging. Each lift pins onto the one below."""
hemp=0xeac489
reed=0xd49954
bark=0x764022
plank=0xc3834b
pine=0xe2a969
head=0x49302b
teal=0x1b7977
height=1.54

def wand(a,b,r,c,n=8):
    a,b=Vector(a),Vector(b)
    f=(b-a).normalized()
    right=f.cross(Vector((0,0,1) if abs(f.z)<.98 else (0,1,0))).normalized()
    up=f.cross(right)
    sweep([[p+r*(right*cos(t*2*pi/n)+up*sin(t*2*pi/n)) for t in range(n)] for p in (a,b)],c)

def twist(line,r,col,n=5):
    pts=[Vector(p) for p in line]
    rings=[]
    for j,p in enumerate(pts):
        f=(pts[min(len(pts)-1,j+1)]-pts[max(0,j-1)]).normalized()
        up=f.cross(Vector((0,0,1))).normalized()
        right=up.cross(f)
        rings.append([p+r*(up*cos(k*2*pi/n)+right*sin(k*2*pi/n)) for k in range(n)])
    sweep(rings,col)

def lashing(x,y,z):
    # Three turns cross the rail. Bind the ends with a vertical frap.
    for i in [-1,0,1]:
        lathe(x,y+i*.033,z,[(0,.102),(.017,.108),(.032,.101)],hemp if i else reed,9)
    for sign in [-1,1]:
        wand((x-.031,y-.046,z+.101*sign),(x+.022,y+.075,z+.101*sign),.018,hemp,5)

def pail(x,z):
    lathe(x,.005,z,[(0,.133),(.246,.169),(.27,.162),(.26,.141),(.16,.128)],bark,14)
    lathe(x,.166,z,[(0,.124),(.018,.125)],0xb7a996,12)
    for j in range(12):
        a=j*pi/6
        wand((x+.131*cos(a),.013,z+.131*sin(a)),(x+.167*cos(a),.249,z+.167*sin(a)),.012,plank,4)
    for y,r in [(.034,.146),(.201,.169)]:
        lathe(x,y,z,[(0,r),(.031,r+.004)],iron,12)
    twist([(x+.173*cos(j*pi/12),.232+.227*sin(j*pi/12),z) for j in range(13)],.013,iron)
    wand((x-.062,.456,z),(x+.062,.456,z),.021,reed)
    wand((x,.184,z),(x+.162,.37,z+.081),.021,plank)

def cloth_strip(x):
    # Ochre selvedges along a chalk-stained apron draped over the rail.
    points=[(.416,.22),(.434,.41),(.422,.613),(.394,.687),(.337,.693),(.304,.638),(.291,.466),(.298,.267),(.311,.116)]
    def at(i,j):
        z,y=points[j]
        q=sin(i*1.95+.19*j)
        return (x+(i-6)*.069,y+q*.023*(abs(j-4)/4)**2,z+.019*q)
    for j in range(len(points)-1):
        for i in range(12):
            color=0xf8ba58 if i in (1,10) or j in (0,6) else teal
            stripface(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),tint(color,.94+.07*sin(i*1.75)))
    for i in range(12):
        a=at(i,8)
        wand(a,(a[0]+.012,a[1]-.059,a[2]),.009,reed,4)

for short in [False,True]:
    start()
    span=.49 if short else 1.87
    xs=[-span,span] if short else [-span,0,span]
    width=span+.156
    ladder=0 if short else .98
    for x in xs:
        for sign in [-1,1]:
            z=sign*.29
            lathe(x,0,z,[(0,.083),(.12,.079),(.69,.065),(1.27,.071),(height,.079)],tint(bark,random.uniform(.88,1.23)),8)
            lathe(x,0,z,[(0,.096),(.058,.096)],iron,8)
            lashing(x,1.354,z)
    for sign in [-1,1]:
        z=sign*.31
        beam((-width,1.406,z),(width,1.406,z),.128,.115,bark)
        for i in range(len(xs)-1):
            x,u=xs[i],xs[i+1]
            if (i==0)==(sign==-1):x,u=u,x
            beam((x,.092,z*1.15),(u,1.39,z*1.15),.09,.07,plank)
            for a,h in [(x,.109),(u,1.362)]:
                horizontal(a,h,z*1.15+.032*sign,[(0,.027),(.026*sign,.021)],iron,7)
    for x in xs:
        beam((x,1.411,-.422),(x,1.411,.422),.097,.114,0x90532c)
    for j in range(-2,3):
        z=j*.157
        left=width+random.uniform(.012,.086)
        right=width+random.uniform(.012,.086)
        beam((-left,1.501,z),(right,1.501,z),.078,.151,tint(pine,random.uniform(.78,1.06)))
        for x in xs:
            lathe(x+.058,1.536,z,[(0,.016),(.008,.013)],head,6)
    for sign in [-1,1]:
        x=ladder+sign*.201
        wand((x,0,.511),(x,height,.511),.041,bark)
        lathe(x,1.46,.511,[(0,.048),(.076,.048)],iron,8)
        wand((x,1.465,.34),(x,1.465,.517),.036,iron,6)
    for j in range(6):
        y=.13+j*height/6
        wand((ladder-.245,y,.511),(ladder+.245,y,.511),.031,pine)
        for sign in [-1,1]:
            x=ladder+sign*.202
            lathe(x,y-.054,.511,[(0,.047),(.026,.049)],hemp,7)
    bake("worksNarrow" if short else "worksDeck",.003)
    start()
    for sign in [-1,1]:
        z=.344*sign
        for x in xs:
            top=.721+random.uniform(.012,.073)
            lathe(x,0,z,[(0,.071),(top-.051,.063),(top,.054)],bark,9)
            lathe(x,top,z,[(0,.051),(.008,.047)],pine,8)
            lashing(x,.616,z)
        wand((-width,.622,z),(width,.622,z),.048,plank)
        if sign==-1:
            for j in range(len(xs)-1):
                a,b=xs[j],xs[j+1]
                twist([(a+(b-a)*i/8,.492-.178*sin(i*pi/8),z) for i in range(9)],.019,hemp)
    for x in [-span,span]:
        wand((x,.621,-.349),(x,.621,.349),.042,plank)
    if short:
        pail(-.222,-.06)
    else:
        cloth_strip(-1.259)
        pail(-.478,.027)
        for y,dx,dz in [(0,0,0),(0,.031,.159),(.078,-.068,.072)]:
            beam((.286+dx,y+.038,dz),(1.551+dx,y+.038,dz),.076,.145,reed if y else plank)
        twist([(-1.31+(.192+.004*i)*cos(i*pi/6),.041+.001*i,.213*sin(i*pi/6)) for i in range(37)],.022,hemp)
    bake("worksNarrowRail" if short else "worksRail",.002)


# Shaped ties, kingposts and drawbores. Each end frame is pegged through
# from the outside. Wind braces on the inner frames stop the roof racking.
start()
for x in [-1.765,1.765]:
    for z in [-1.704,1.704]:
        board(x,.01,z,.145,2.74,.155,bark)
        board(x,.048,z,.18,.14,.18,iron)
        board(x,2.484,z,.196,.151,.196,reed)
        for a in [1.92,2.551]:
            horizontal(x,a,z+.073,[(0,.033),(.017,.032)],iron,7)
            horizontal(x,a,z-.073,[(-.017,.032),(0,.033)],iron,7)
        beam((x,1.735,z),(x,2.591,z*.57),.115,.096,plank)
        beam((x,1.735,z),(x*.58,2.591,z),.123,.111,plank)
    beam((x,2.666,-1.835),(x,2.666,1.835),.158,.138,bark)
for z in [-1.704,1.704]:
    beam((-1.861,2.664,z),(1.861,2.664,z),.153,.162,bark)
for j in range(-3,4):
    beam((.48*j,2.649,-1.812),(.48*j,2.649,1.812),.118,.118,tint(plank,1+.09*sin(j)))
bake("worksFrame",.008)

for style,(ridge,eave,span,depth,hip) in enumerate([
    (5.141,2.531,1.942,1.824,0),(5.876,2.609,1.926,1.827,0),
    (5.76,4.143,2.082,1.818,.987),(4.784,2.596,1.928,1.855,.532)
]):
    start()
    if style==2:
        for side in [-1,1]:
            x=1.659*side
            for j in range(-2,3):
                board(x,2.571,.838*j,.126,eave-2.571,.126,bark)
                for k in [-1,1]:
                    if abs(j+k)<=2:
                        beam((x,3.506,j*.838),(x,eave,(j+.51*k)*.838),.084,.081,plank)
            beam((x,eave,-depth),(x,eave,depth),.141,.164,bark)
    for j in range(-3,4):
        z=j*depth/3
        crestZ=max(hip-depth,min(depth-hip,z))
        def rafter(t,side):
            return (t*side*span,ridge+(eave-ridge)*t+.182*(t**4-t),crestZ+(z-crestZ)*t)
        beam((-span,eave,z),(span,eave,z),.117,.12,tint(plank,.91+.08*cos(j)))
        for sign in [-1,1]:
            for k in range(3):
                beam(rafter(k/3,sign),rafter((k+1)/3,sign),.123,.116,tint(plank,1+.094*sin(j+sign)))
            beam((0,eave+.037,z),rafter(.52,sign),.086,.082,bark)
            if abs(j)==3:
                # Triangular lap extensions at the joints, with pegs.
                for t in [.808,.898,.976]:
                    x,y,v=rafter(t,sign)
                    horizontal(x,y,v-.076,[(0,.029),(.152,.029)],iron,8)
                a=rafter(.816,sign)
                b=(span*.74*sign,eave+.018,z)
                beam(a,b,.09,.095,bark)
        if j%2:
            beam((0,eave,z),(0,ridge,crestZ),.118,.126,bark)
            beam((0,eave-.081,z),(0,eave+.148,z),.178,.159,reed)
            if abs(j)==3:
                horizontal(0,eave+.064,z-.093,[(0,.032),(.186,.032)],iron,8)
        if abs(j)==3 and not hip:
            beam(rafter(.323,-1),rafter(.323,1),.086,.091,bark)
    for side in [-1,1]:
        for t in [.36,.69,.935]:
            x,y,_=rafter(t,side)
            end=depth-hip*(1-t)
            beam((x,y+.05,-end),(x,y+.05,end),.064,.083,reed if t<.8 else bark)
    beam((0,ridge,hip-depth),(0,ridge,depth-hip),.129,.136,bark)
    if style==2:
        vs[:]=[(-z,y,x+.194) for x,y,z in vs]
    bake("worksTruss"+str(style),.005)

# Saw marks and a pale sapwood margin on each cut end.
start()
for i in range(-1,2):
    z=i*.164
    profile=[(-.071,-.051),(-.048,-.062),(.056,-.062),(.073,-.044),(.073,.049),(.048,.062),(-.056,.062),(-.071,.045)]
    def cut(sign,scale,bias):
        return [(sign*(.901-.041*i+bias)+.034*i,.078+u*scale,z+v*scale) for u,v in profile]
    sweep([cut(-1,1,0),cut(1,1,0)],[bark,plank,0x995b31][i+1])
    for sign in [-1,1]:
        for k,(size,col) in enumerate([(.99,pine),(.77,plank),(.58,reed),(.26,bark)]):
            ends=[cut(sign,size,.002+k*.005),cut(sign,size,.006+k*.005)]
            sweep(ends if sign==1 else ends[::-1],col)
for x in [-.584,.584]:
    for shift in [-.016,.016]:
        for sign in [-1,1]:
            wand((x+shift,.011,.231*sign),(x+shift,.148,.231*sign),.019,hemp,6)
        for y in [.011,.145]:
            wand((x+shift,y,-.231),(x+shift,y,.231),.018,hemp,6)
bake("worksStock",.001)
