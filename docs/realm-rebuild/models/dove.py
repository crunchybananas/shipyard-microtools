# Ring doves, heads forward (+Z). The shoulder sockets are at X = ±.064.
def pigeon(folded):
    start()
    mantle, neck, wine, pearl, tip = 0x677492, 0x247276, 0xb26465, 0xffebcc, 0x293148
    def egg(x,y,z,rx,ry,rz,c,tilt=0,n=10):
        def at(a,t):
            v,w = ry*sin(t),rz*cos(t)*cos(a)
            return (x+rx*cos(t)*sin(a), y+v*cos(tilt)-w*sin(tilt), z+v*sin(tilt)+w*cos(tilt))
        sweep([[at(i*2*pi/n,t) for i in range(n)] for t in [-1.52,-1.04,-.54,0,.54,1.04,1.52]],c)
    egg(0,-.012,-.016,.088,.086,.181,mantle,-.22)
    egg(0,-.009,.075,.081,.092,.103,wine,-.39)
    egg(0,.065,.097,.069,.086,.072,neck,-.21)
    egg(0,.133,.127,.062,.062,.068,0x606d8b)
    for d in (-1,1):
        egg(.053*d,.087,.096,.017,.021,.045,pearl,.36,7)
        egg(.055*d,.145,.147,.009,.015,.014,0xf7b94f,0,7)
        egg(.061*d,.145,.149,.005,.009,.009,0x151723,0,6)
        egg(.065*d,.149,.151,.002,.003,.003,0xfffff3,0,5)
        if folded:
            egg(.072*d,-.008,-.063,.035,.068,.167,0x3d4a68,-.28)
            egg(.084*d,.006,-.047,.029,.056,.132,mantle,-.27)
            for i in range(3):
                egg(.094*d,.012-.015*i,-.09+.031*i,.012,.014,.055,pearl if i==1 else tip,-.82,7)
            a=(.032*d,-.159,.008)
            beam((d*.039,-.059,-.013),a,.012,.011,0xb44236)
            for j in (-1,1):
                beam(a,(d*.032+j*.017,-.164,.049),.009,.008,0xdd714d)
            beam(a,(d*.031,-.167,-.022),.009,.008,0xcd5637)
    for i in range(-3,4):
        x=i*(.015 if folded else .027)
        z=-.307+.006*abs(i)
        def vane(u,v):
            return (x*u+v,-.023-.065*u+.002*i,-.084+u*(z+.084))
        for l,h,c in [(0,.68,0x536485),(.68,.93,tip),(.93,1,0xb7bdd2)]:
            a,b,c1,d=vane(l,-.019),vane(h,-.016),vane(h,.016),vane(l,.019)
            sweep([[Vector(v)+Vector((0,y,0)) for v in (a,b,c1,d)] for y in (0,.005)],c)
    sweep([[(r*sin(a*pi/4),y+r*cos(a*pi/4)*.79,z) for a in range(8)] for y,z,r in [(.124,.171,.026),(.12,.21,.019),(.108,.246,.002)]],0xea9b40)
    bake("doveRest" if folded else "dove",0)
pigeon(True)
pigeon(False)

# Span is local +Z. Overlapping primaries each have an asymmetric taper
# and a raised central ridge. White bars cross the secondary coverts.
def flight(d):
    start()
    def feather(a,b,width,y,colour):
        def vertex(t,j,v):
            f=a[0]+t*(b[0]-a[0])+j*width
            span=a[1]+t*(b[1]-a[1])
            return (-d*f,y+.027*sin(span*7.9)+v,span)
        sweep([[vertex(t,-r,0),vertex(t,0,.009),vertex(t,r,0),vertex(t,0,-.005)][::d]
               for t,r in [(0,.48),(.33,1),(.8,.87),(.96,.45),(1,.06)]],colour)
    for k in range(11):
        feather((.048-.014*k,.095),(.059-.029*k,.439-.004*k-.00183*k*k),.022,.001*k,tint(0x374967,.76+.039*k))
    for k in range(7):
        feather((.061,.034*k),(-.168,.016+.034*k),.024,.012+.001*k,tint(0x72819a,.87+.031*k))
    for k in range(9):
        feather((.059,.029*k),(-.114+.013*k,.044+.032*k),.028,.023+.001*k,0xf8e9d2)
        feather((.074,.027*k),(-.06+.009*k,.025+.032*k),.028,.037+.001*k,tint(0x617791,.89+.03*k))
    bake("doveL" if d<0 else "doveR",0)
flight(-1)
flight(1)
