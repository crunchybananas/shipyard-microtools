# The old toll road passes through a double ring of warm limestone.
# The standing piers, arch, parapet and ornament come down separately.
def arch():
    for level in range(4):
        start()
        if level == 0:
            for side in [-1,1]:
                x=side*2.48
                for j in range(10+(side==1)):
                    y=j*.316
                    if j%2==0 or j>=9:
                        limestone(x,y,0,1.018,.307,1.555)
                    else:
                        for k in [-1,1]:
                            limestone(x+k*.254,y,0,.498,.307,1.57)
                for front in [-1,1]:
                    with local(x,0,0,pi if front<0 else 0):
                        for j in range(7):
                            limestone(0,j*.311,.908,.592-j*.028,.302,.54-j*.045)
                        limestone(0,0,.92,.694,.251,.623,0x71645a)
                        limestone(0,.25,.93,.66,.081,.607,0xb49b78)
                        for k in [-1,1]:
                            lathe(k*.164,.357,1.057,[(0,.088),(.102,.069),(.138,.054),(1.61,.054),(1.67,.076),(1.804,.085)],0xd2ba95,9)
                        limestone(0,2.162,.904,.614,.134,.503,0xceb796)
                        limestone(0,2.299,.891,.566,.222,.402,0x806e5b)
                        limestone(0,2.52,.884,.681,.104,.576,0xdbc7a2)
                        rosette(0,2.413,1.115,.114,0xd5a658)
                limestone(x,2.539,0,1.121,.176,1.873,0xd3bd99)
        if level == 1:
            def at(a,r,z):
                return (r*cos(a),2.59+sin(a)*r*.714,z)
            # Shaped voussoirs and projecting, chamfered archivolt.
            for j in range(19):
                a=j*pi/19+.002
                b=(j+1)*pi/19-.002
                spring=1.85 if j!=9 else 1.75
                for r,R,d,c in [(spring,2.239,.862,0xd3b88f if j%2 else 0xe5cda4),
                                (2.238,2.329,.931,0xb28a60),(2.33,2.419,.897,0xf0d9ae)]:
                    sweep([[at(a,r,z),at(a,R,z),at(b,R,z),at(b,r,z)] for z in [-d,d]],c)
            for k in range(-7,8):
                x=k*.394
                y=2.59+.714*sqrt(max(0,2.339**2-x*x))
                if abs(k)==7:y=3.16 if k<0 else 3.476
                limestone(x,y,0,.392,4.479-y,1.539)
            for front in [0,pi]:
                with local(a=front):
                    for x in [-2.37,2.37]:
                        arched(x,3.083,.807,.168,.663,.046,0x544439)
                        arched(x,3.151,.838,.077,.521,.042,0x251e23)
                        limestone(x,3.071,.839,.429,.085,.204,0xd8c7ac)
                    rim(0,4.052,.892,.251,.061,0x765345)
                    rim(0,4.052,.958,.214,.065,0x417279)
                    rosette(0,4.052,1.03,.193,0xffde8a)
        if level in (1,2):
            for i in range(12):
                if level!=(2 if i in [2,3,4,7,8,10] else 1):continue
                x=(i-5.5)*.499
                for sign in [-1,1]:
                    for k in range(3):
                        limestone(x,4.136+k*.117,sign*(.798+k*.063),.198+.044*k,.118,.191+.067*k,0xb09a83)
                limestone(x,4.485,0,.49,.241,2.201,0xc4b194)
                limestone(x,4.732,0,.501,.087,2.248,0xe2cfb2)
        if level in (2,3):
            for j in range(-3,4):
                for sign in [-1,1]:
                    if level!=(3 if j*sign in [-2,0,1,3] else 2):continue
                    x=j*.874
                    for k in range(2):
                        limestone(x,4.817+k*.28,sign*.789,.562,.271,.515)
                    limestone(x,5.377,sign*.789,.64,.146,.619,0xd7c29c)
                    limestone(x,5.523,sign*.789,.559,.053,.552,0xa18870)
        if level==3:
            for faceAngle in [0,pi]:
                with local(a=faceAngle):
                    for side in [-1,1]:
                        with local(side*2.407,4.59,1.194):
                            beam((-.481,0,0),(.481,0,0),.046,.048,iron)
                            for k in [-1,1]:
                                oval(k*.462,0,0,.061,.061,.061,gold,8)
                            # Gold-bound folded cloth with an embroidered oak sprig.
                            def cloth(u,v,d=0):
                                return (.366*u,-1.742*v-.23*(1-abs(u))*v**5,
                                        .061*cos(u*6.4+v*.8)+.063*v*v+d)
                            for j in range(10):
                                for k in range(12):
                                    a=j*.2-1;b=k/12
                                    col=0xe8b050 if j in [0,9] or k in [0,11] else (0x8b1d18 if j%3==0 else 0xb42519)
                                    stripface(cloth(a,b),cloth(a,b+1/12),cloth(a+.2,b+1/12),cloth(a+.2,b),col)
                            for i in range(4):
                                a=.219+i*.104
                                beam(cloth(0,a,.049),cloth(0,a+.111,.049),.021,.021,gold)
                                for sign in [-1,1]:
                                    leaf=cloth(sign*.239,a,.069)
                                    beam(cloth(0,a+.083,.049),leaf,.026,.018,gold)
                                    oval(*leaf,.053,.089,.022,0xffda82,7)
                            oval(*cloth(0,.718,.051),.1,.141,.041,0xffcf6d,9)
                            oval(*cloth(0,.661,.068),.115,.063,.052,0xc38d38,9)
        bake("stonegate" if level==0 else "crest"+str(level),.006 if level!=3 else 0)
arch()

# Detached stones tumble out of the arch on the last storm.
start()
sweep([[(-.207,-.143,z),(.194,-.146,z),(.248,.166,z),(-.225,.171,z)]
       for z in [-.169,.169]],0xe0c79f)
limestone(0,-.051,.181,.384,.104,.048,0xc69966)
bake("voussoir",.014)
