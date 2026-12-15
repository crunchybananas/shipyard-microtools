# Grain hoists fitted to the mill on purchase of the first cart.
# Positive Z points towards the central bay. Keep below the moving sails.
start()
def tackle(side):
    a=side*pi/4
    length=3.13 if not side else 3.48
    def at(x,y,z):
        return (x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a))
    def bar(x,y,z,X,Y,Z,w,d,color):
        beam(at(x,y,z),at(X,Y,Z),w,d,color)
    c=[0x087682,0xb1301d,0x433692][side+1]
    if side:
        # Shutter leaves folded against the plaster, deep lintel and brass lip.
        bar(-.458,1.768,1.606,.458,1.768,1.606,.656,.101,0x291c15)
        for k in [-1,1]:
            bar(k*.467,1.433,1.613,k*.467,2.132,1.613,.086,.126,wood)
            for j in range(4):
                x=.524+j*.082
                bar(k*x,1.462,1.564-j*.057,k*x,2.026,1.564-j*.057,.086,.081,tint(c,.82+.08*j))
            for y in [1.56,1.94]:
                bar(k*.478,y,1.663,k*.798,y,1.452,.053,.046,iron)
                oval(*at(k*.526,y,1.652),.027,.028,.028,gold,7)
        bar(-.52,1.429,1.677,.52,1.429,1.677,.094,.262,oak)
        bar(-.53,1.436,1.821,.53,1.436,1.821,.044,.032,gold)
    for s in [-1,1]:
        # Twin cantilever bearers, scarf joint and strap irons
        x=s*.098
        bar(x,2.115,1.38,x,2.115,length,.108,.142,oak)
        bar(s*.426,1.81,1.56,x,2.079,2.27,.086,.084,wood)
        for z in [1.92,2.37,length-.38]:
            bar(x,2.115,z-.044,x,2.115,z+.044,.124,.163,iron)
            oval(*at(s*.163,2.105,z),.029,.03,.03,gold,7)
        for i in range(7):
            t=i/7
            bar(x,2.19,1.62+1.13*t,x,2.19,1.715+1.13*t,.123,.031,c)
        bar(s*.147,2.17,1.73,s*.147,2.17,length-.05,.019,.039,gold)
    # Sheave and bronze axle ends
    z=length-.152
    def spool(l,r,color):
        sweep([[at(lim,2.072+r*sin(k*pi/9),z+r*cos(k*pi/9)) for k in range(18)] for lim in [-l,l]],color)
    spool(.045,.13,iron)
    spool(.173,.057,0xc57634)
    spool(.19,.036,gold)
    # Numbered enamel roundels face the road. The west and east brackets
    # turn a little toward their respective approaches. Keep the centre sign
    # outside the windshaft and leave the tackle clear below the finial.
    b=side*.207
    X,_,Z=at(0,0,length-.116)
    def disk(u,v,t):
        return (X+u*cos(b)+t*sin(b),2.552+v,Z+t*cos(b)-u*sin(b))
    for k in [-1,1]:
        beam(at(.102*k,2.171,length-.165),disk(.133*k,-.208,-.035),.051,.062,iron)
        beam(at(.102*k,2.195,length-.363),disk(.161*k,-.119,-.056),.041,.027,gold)
    for r,t,d,col in [(.341,-.051,.067,dark),(.321,.012,.044,0xf4b351),(.29,.051,.019,iron),(.271,.069,.022,c)]:
        sweep([[disk(r*cos(i*pi/12),r*sin(i*pi/12),t+e) for i in range(24)] for e in [0,d]],col)
    for k in [-1,1]:
        for i in [-1,0,1]:
            oval(*disk(i*.062,k*(.221-.011*abs(i)),.092),.018,.018,.012,gold,6)
    # I, II, III in raised ivory. Tapered caps take the light.
    for i in range(side+2):
        x=(i-(side+1)*.5)*.119
        for k in [-1,1]:
            beam(disk(x-.053,k*.143,.101),disk(x+.053,k*.143,.101),.028,.021,cream)
        beam(disk(x,-.137,.101),disk(x,.137,.101),.054,.021,0xfff6cb)
    # The planks lie flush with the approach. Shorter outer boards
    # leave soil between the three receiving aprons.
    middle=2 if not side else 2.828
    for i in range(-3,4):
        u=.162*i
        edge=middle+.633-abs(i)*.052
        bar(u,.021,middle-.511,u,.021,edge,.155,.049,tint(0x9a6139,random.uniform(.79,1.18)))
        for v in [middle-.391,edge-.079]:
            lathe(*at(u,.045,v),[(0,.019),(.009,.014)],iron,7)
    for v in [middle+.437,middle+.529]:
        bar(-.318,.049,v,.318,.049,v,.064,.018,c)
    for s in [-1,1]:
        bar(s*.536,.049,middle-.476,s*.536,.049,middle+.456,.028,.024,gold)
    # Brass sheaf inlay indicates which end faces the mill
    bar(0,.055,middle-.27,0,.055,middle+.29,.023,.016,straw)
    for i in range(3):
        for s in [-1,1]:
            v=middle-.17+i*.135
            bar(0,.054,v,s*(.174-i*.033),.054,v-.119,.059,.016,straw)
for side in [-1,0,1]:
    tackle(side)
bake("millhoist",.003)
