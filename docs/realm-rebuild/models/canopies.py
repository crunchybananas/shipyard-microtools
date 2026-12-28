# Reuse the market's four functioning counters and mast assembly. Each
# canvas has its own pattern pieces, roof profile, turned caps and edging.
def drapers():
    removed=set(range(canvas_begin,canvas_end))
    for first,last in crate_faces.values():removed.update(range(first,last))
    keep=[i for i in range(len(fs)) if i not in removed]
    panels=[fs[i] for i in keep]
    materials=[colors[i] for i in keep]
    original=sorted(set(i for f in panels for i in f))
    remap={i:j for j,i in enumerate(original)}
    stand=[vs[i] for i in original]
    deck=[[remap[i] for i in f] for f in panels]
    dyes=list(palette)
    for style in range(1,4):
        start()
        vs.extend(stand);fs.extend(deck);colors.extend(materials);palette.extend(dyes)
        # Sea green high pavilion, marigold barrel, plum twin peaks.
        darkcloth,bright,edge,thread=[
            (0x0e545b,0x1a8885,0x103844,0xffce70),
            (0xda7721,0xffb630,0x923a21,0xffedb0),
            (0x582e59,0x944269,0x381e49,0xffce67)
        ][style-1]
        for j,i in enumerate(keep):
            if plinth_begin<=i<plinth_end:
                c=tint(edge,random.uniform(.9,1.48))
                if c not in palette:palette.append(c)
                colors[j]=palette.index(c)
        wares(style)
        def sail(u,t,side,offset=0):
            x=2.184*u
            peak=(1-abs(u))**1.42 if style==1 else (1-abs(2*abs(u)-1))**1.24
            if style==2:
                y=2.932+.979*math.sqrt(max(0,1-t*t))-.096*(1-u*u)
                y+=.065*math.cos(5*pi*u)*t
            else:
                y=3.876-.94*t-.13*sin(pi*t)+peak*(1-t)**1.75*(1.294 if style==1 else .89)
                y+=.038*math.cos(12*pi*u)*(.2+.8*t)
            return (x,y+offset,-.26+side*t*(1.916 if side>0 else 1.46))
        def piece(rows,c):
            base=len(vs)
            for p,q in rows:vs.extend([p,q])
            for j in range(base,len(vs)-2,2):
                quad=[j,j+1,j+3,j+2]
                face(quad if side>0 else quad[::-1],c)
        for side in (-1,1):
            count=10 if style==2 else 12
            for section in range(count):
                def U(k):return 2*(section+k/8)/count-1
                color=bright if section%2 else darkcloth
                if style==3 and section in (0,5,6,11):color=0xe9bf96
                # Selvedges and woven ornament are part of the surface.
                rows=[0,.1,.2,.3,.4,.5,.6,.7,.76,.78,.83,.86,.89,.91,.96,.985,1]
                for j,(t,q) in enumerate(zip(rows,rows[1:])):
                    shade=color
                    if j in (8,12,15):shade=thread
                    elif j in (9,10,11):shade=edge
                    if style==2 and j<8:shade=bright if j<3 else darkcloth
                    if j==10:
                        for a,b in [(0,3),(3,5),(5,8)]:
                            piece([(sail(U(k),t,side),sail(U(k),q,side)) for k in range(a,b+1)],thread if a==3 else shade)
                    else:piece([(sail(U(k),t,side),sail(U(k),q,side)) for k in range(9)],shade)
                fringe=[]
                for k in range(9):
                    x,y,z=sail(U(k),1,side)
                    arc=1-abs(k/4-1)
                    drop=[.17+.306*arc,.235+.131*sin(pi*k/8),.204+.235*math.sqrt(arc)][style-1]
                    fringe.append(((x,y,z),(x,y-drop+.044,z+side*.048),(x,y-drop,z+side*.053)))
                piece([(a,b) for a,b,c in fringe],edge if style!=3 else darkcloth)
                piece([(b,c) for a,b,c in fringe],thread)
                x,y,z=fringe[4][2]
                if style!=2:
                    lathe(x,y-.148,z,[(0,.047),(.091,.013),(.106,.035),(.147,.018)],thread,7)
                else:
                    oval(x,y+.172,z+.016*side,.054,.055,.022,thread,7)
            for u in (-1,1):
                cord([sail(u,i/16,side) for i in range(17)],.036,thread)
            for u in ([-.5,0,.5] if style!=2 else [-.8,-.4,0,.4,.8]):
                cord([sail(u,i/16,side,.019) for i in range(17)],.021,thread)
        cord([sail(j/24,0,1,.015) for j in range(-24,25)],.038,edge)
        for u in ([0] if style==1 else [-.5,.5] if style==3 else []):
            x,y,z=sail(u,0,1)
            lathe(x,3.47,z,[(0,.057),(y-3.396,.057)],wood,10)
            lathe(x,y-.066,z,[(0,.149),(.08,.105),(.118,.065),(.245,.145),(.292,.127),(.481,.018)],thread,12)
            for s in (-1,1):
                beam((x,y+.068,z),(x+.173*s,y+.189,z),.043,.044,braid)
                oval(x+.17*s,y+.188,z,.042,.059,.054,thread,7)
        if style==2:
            for u in (-1,1):
                for k in range(10):
                    a=pi*k/10
                    b=pi*(k+1)/10
                    ray=lambda q:(u*2.176,2.893+.857*sin(q),-.06+1.513*cos(q))
                    i=len(vs);vs.extend([(u*2.176,2.85,-.06),ray(a),ray(b)])
                    face([i,i+1,i+2],bright if k%2 else edge)
                oval(u*2.174,2.898,-.06,.052,.276,.32,thread,12)
        bake("market"+str(style),0)
# The middle work surface stays clear for the merchant's basket.
def wares(style):
    for i,name in enumerate([
        ["pears","pitchers","apples","pots"],
        ["loaves","honey","cheese","pears"],
        ["pots","plums","pitchers","loaves"]
    ][style-1]):
        x=[-1.56,-.78,.78,1.56][i]
        y=1.042
        if name in ("pitchers","pots","honey"):
            for j in [-1,1]:
                for k in [-1,1]:
                    a=x+j*.173
                    z=1.08+k*.175
                    if name=="pitchers":
                        clay=[0x2e5980,0x278676,0xb86332][1+(j+k)//2]
                        lathe(a,y,z,[(0,.091),(.037,.094),(.13,.131),(.257,.105),(.33,.049),(.413,.051),(.437,.074),(.451,.065),(.445,.049),(.38,.041)],clay,12)
                        lathe(a,y+.146,z,[(0,.131),(.033,.127)],cream,12)
                        cord([(a+.077+.093*sin(t*pi/10),y+.265+.091*cos(t*pi/10),z) for t in range(11)],.027,clay)
                        lathe(a,y+.417,z,[(0,.06),(.012,.068)],braid,12)
                    elif name=="pots":
                        clay=0x54a4a0 if j*k>0 else 0x654e8d
                        lathe(a,y,z,[(0,.084),(.031,.084),(.062,.127),(.211,.158),(.263,.116),(.282,.148),(.296,.132),(.277,.10),(.216,.125)],clay,14)
                        lathe(a,y+.168,z,[(0,.153),(.031,.16)],0xeac078,14)
                        lathe(a,y+.219,z,[(0,.117),(.04,.121)],0x332335,14)
                    else:
                        lathe(a,y,z,[(0,.108),(.06,.138),(.204,.144),(.249,.095),(.267,.115)],0xb45114,12)
                        lathe(a,y+.082,z,[(0,.144),(.093,.146)],0xffb92c,12)
                        lathe(a,y+.228,z,[(0,.145),(.05,.106),(.092,.118),(.1,.072)],cream,9)
                        lathe(a,y+.251,z,[(0,.131),(.019,.121)],dark,12)
        elif name=="cheese":
            for j in range(3):
                r=.302-.05*j
                a=x+.036*(j-1)
                yy=y+.143*j
                lathe(a,yy,1.09,[(0,r-.018),(.018,r),(.121,r),(.142,r-.018)],0xd98020,16)
                lathe(a,yy+.137,1.09,[(0,r-.016),(.013,r-.034)],0xffd366,16)
                for k in range(12):
                    oval(a+r*sin(pi*k/6),yy+.073,1.09+r*cos(pi*k/6),.017,.023,.013,cream,5)
        elif name=="loaves":
            for j in range(3):
                a=x+(j-1)*.221
                oval(a,y+.136,1.09,.108,.139,.342,0xc96a22,10)
                for k in range(4):
                    z=.911+.114*k
                    beam((a-.053,y+.245,z),(a+.053,y+.245,z+.056),.024,.027,cream)
        else:
            for j in range(3):
                for k in range(3):
                    a=x+(j-1)*.217+random.uniform(-.018,.018)
                    z=1.081+(k-1)*.22
                    base=y-.004
                    c=tint(dict(pears=0xbdc34a,apples=0xe24323,plums=0x753551)[name],random.uniform(.78,1.23))
                    h=.293 if name=="pears" else .222
                    form([(base+b*h, a+.022*b*b, z+.011*b, r, r*.93) for b,r in [(0,.051),(.16,.096),(.37,.109),(.59,.102),(.73,.069 if name=="pears" else .103),(.92,.058),(.97,.03)]],c,10)
                    beam((a,base+h,z),(a+.022,base+h+.071,z),.016,.017,wood)
                    beam((a,base+h+.03,z),(a-.083,base+h+.08,z+.035),.042,.015,moss)
drapers()
