"""Three alternate crofts. Each mesh is one bed with its own row spacing.
All plants root at the ploughed soil line used by the reaping shader.
"""
for grain, rows, columns in [('millet',5,6), ('oats',5,8), ('barley',6,8)]:
    start()
    rand=random.uniform
    for row in range(rows):
        for col in range(columns):
            x=.39+1.2*row/(rows-1)+rand(-.06,.06)
            z=.36+1.24*col/(columns-1)+rand(-.066,.066)
            a=rand(0,2*pi)
            lean=rand(.035,.136)
            tall=grain=='millet'
            h=rand(.82,1.13) if tall else rand(.49,.78)
            leaf={'millet':0x77943b,'oats':0x87a68c,'barley':0xc39c36}[grain]
            def pos(t, r=0, d=0, angle=a):
                return Vector((x+lean*t*t*cos(a)+r*cos(angle)-d*sin(angle),
                               .105+t*h,z+lean*t*t*sin(a)+r*sin(angle)+d*cos(angle)))
            # Blades fold along a midrib and arch away from the stem.
            for b in (a,a+pi/2):
                for lo,hi in [(0,.57),(.57,1.07)]:
                    stripface(pos(lo,.013,0,b),pos(lo,-.013,0,b),
                              pos(hi,-.011,0,b),pos(hi,.011,0,b),tint(leaf,.74+.3*lo))
            for j in range(5):
                t=.16+j*.135
                b=a+j*2.53
                length=rand(.14,.27)
                mid=pos(t+.18,length*.54,0,b)
                tip=pos(t+rand(.075,.27),length,0,b)
                for side in (-1,1):
                    outer=pos(t+.14,length*.54,side*(.048 if tall else .027),b)
                    c=tint(leaf,.78+.076*j+.1*side)
                    petal(pos(t),outer,mid,c)
                    petal(mid,outer,tip,tint(c,1.14))
            if tall:
                # Upright sprays with tight whorls of brick red seed.
                berry=random.choice([0xb53220,0x992333,0xe3561e,0xc33816])
                for j in range(15):
                    t=.92+j*.021
                    b=a+j*2.4
                    r=.023+.065*sin(pi*(j+1)/17)
                    L=pos(t+.035,r*.7,.039,b)
                    R=pos(t+.035,r*.7,-.039,b)
                    center=pos(t+.062,r,0,b)
                    tip=pos(t+.109,r*.68,0,b)
                    for u,v,w,f in [(pos(t),L,center,.7),(pos(t),center,R,.87),
                                    (L,tip,center,1.19),(R,center,tip,1.45)]:
                        petal(u,v,w,tint(berry,f))
            elif grain=='oats':
                # Open drooping panicles carry pairs of ivory spikelets.
                for j in range(8):
                    b=a+j*2.4
                    t=.88+.04*j
                    r=rand(.066,.182)*(1-j*.056)
                    neck=pos(t+.17,r,0,b)
                    petal(pos(t),neck,pos(t+.012,0,.012,b),0xe4c87a)
                    for side in (-1,1):
                        tip=pos(t+.018,r+.055,side*.031,b)
                        ridge=pos(t+.084,r+.06,side*.022,b)
                        for d in (-1,1):
                            edge=pos(t+.109,r+.021,side*.022+.025*d,b)
                            c=0xf7f0ce if d>0 else 0xcab379
                            petal(neck,ridge,edge,c)
                            petal(edge,ridge,tip,c)
            else:
                # The long beards follow a single nodding ear.
                for j in range(10):
                    b=a+(j%3)*2*pi/3
                    t=.94+j*.022
                    r=.035+.014*sin(pi*j/10)
                    ridge=pos(t+.074,r,0,b)
                    for d in (-1,1):
                        petal(pos(t),ridge,pos(t+.054,r*.71,.029*d,b),
                              0xda7727 if d>0 else 0xffb242)
                    petal(ridge,pos(t+rand(.23,.36),r+.072,0,b),
                          pos(t+.079,r,.015,b),0xffd46e)
    bake(grain,0)
