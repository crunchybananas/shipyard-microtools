"""A crofter's two-wheeled grain cart. Axle runs across local X."""
def cartwheel():
    start()
    for side in [-1,1]:
        x=.403*side
        def around(a,r,depth=0):
            return (x+side*depth,.322+r*sin(a),r*cos(a))
        # Tapered, staggered spokes set into a laminated felloe.
        for j in range(10):
            a=j*pi/5
            beam(around(a,.042,.008),around(a,.275,.016*(-1)**j),.026,.028,tint(ash,1.18))
        for j in range(24):
            a=j*pi/12
            for r,depth,w,col in [(.278,.054,.048,tint(oak,1.1+(j%4)*.035)),(.312,.069,.021,iron),(.26,.059,.012,gold)]:
                i=len(vs)
                for theta in [a,a+pi/12+.001]:
                    for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]:
                        vs.append(around(theta,r+u*w*.5,v*depth*.5))
                for k in range(4):
                    n=(k+1)%4
                    face([i+k,i+n,i+4+n,i+4+k],col)
            if j%3==0:oval(*around(a,.28,.032),.009,.012,.012,gold,6)
        sweep([[around(j*pi/8,r,d) for j in range(16)] for d,r in [(-.064,.06),(-.02,.082),(.046,.081),(.068,.06)]],wood)
        for d,r,c in [(.047,.081,iron),(.075,.05,gold)]:
            beam((x+side*d,.322,0),(x+side*(d+.025),.322,0),r*1.62,r*1.62,c)
    bake('cartwheels',.002)

def handcart():
    start()
    sea=0x216368
    beam((-.46,.322,0),(.46,.322,0),.082,.082,iron)
    for j in range(-2,3):
        board(.128*j,.367,0,.125,.049,.818,tint(oak,random.uniform(.94,1.3)))
    for side in [-1,1]:
        s=side
        # Swept shafts and leather grips.
        beam((s*.207,.36,-.454),(s*.295,.5,.43),.056,.061,wood)
        beam((s*.295,.5,.43),(s*.282,.64,.9),.049,.046,oak)
        beam((s*.282,.64,.875),(s*.282,.64,1.116),.052,.052,dark)
        oval(s*.282,.64,1.117,.041,.041,.039,gold,9)
        for i in range(3):
            board(s*.282,.61,.88+.109*i,.059,.06,.012,gold)
        for j in range(3):
            x=.304+.015*j
            board(s*x,.414+j*.086,0,.033,.08,.837,tint(sea,1.14-j*.12))
            board(0,.414+j*.086,s*(.394+j*.013),2*x,.081,.03,tint(oak,1.2-j*.13))
        board(s*.337,.67,0,.049,.032,.916,gold)
        board(0,.67,s*.433,.638,.035,.042,wood)
        for end in [-1,1]:
            beam((s*.33,.397,end*.347),(s*.365,.742,end*.39),.044,.048,iron)
            for y in [.453,.618,.722]:
                oval(s*(.357+.1*(y-.41)),y,end*(.35+.13*(y-.41)),.014,.016,.016,gold,6)
        # A stitched sunburst and two brass wheat leaves on the rail.
        for a in range(8):
            k=a*pi/4
            beam((s*.345,.55,0),(s*(.346+.009*sin(k)),.55+.086*sin(k),.132*cos(k)),.014,.014,gold)
        oval(s*.35,.55,0,.016,.045,.045,cream)
    bake("cartbed",.004)

def bushels():
    start()
    for j,(x,z) in enumerate([(-.14,-.21),(.136,-.195),(-.14,.112),(.133,.16)]):
        h=[.413,.372,.455,.426][j]
        color=[0xd7ad6c,0xb8854f,0xc39352,0xe7c786][j]
        # Bulging sacks with gathered, tied mouths, a dyed stripe and side seam.
        def seam(a,u,r):
            b=r*(1+.044*sin(a*7+u)+.036*cos(a*3))
            return (x+.132*b*sin(a)+.046*u*u*(-1)**j,.421+h*u,z+.156*b*cos(a)+.026*u)
        profile=[(0,.67),(.14,1),(.42,1.04),(.53,1.015),(.73,.9),(.91,.28),(.97,.24),(1.11,.48)]
        rings=[[seam(i*pi/9,u,r) for i in range(18)] for u,r in profile]
        sweep(rings,color)
        for a,col in [(2,0x8e482b),(5,wood)]:
            if col not in palette:palette.append(col)
            for k in range(18):
                colors[(len(fs)-2-18*(len(profile)-1))+1+18*a+k]=palette.index(col)
        for side in [-1,1]:
            cord([seam(side*1.57,u,r) for u,r in profile[:-1]],.01,tint(color,.61))
        for k in range(7):
            a=k*2.4
            oval(x+.046*(-1)**j+.035*sin(a),.418+h*1.11,z+.026+.033*cos(a),.018,.014,.023,gold,5)
    for z in [-.2,.159]:
        cord([(-.36,.69,z),(-.204,.817,z),(.15,.788,z+.008),(.36,.69,z)],.021,0x745333)
    bake('cartgrain',.001)
cartwheel()
handcart()
bushels()
