# Oakmoot corner galleries. Limits below the overhang keep the lane
# outside each post clear. Axis Y is up, and each bay faces local +Z.
sandstone=0xd4b892
ochre=0x9d7146
shadow=0x423234
patina=0x235963
honey=0xffba56

def drum(count):
    rise=count*.335
    for j in range(count):
        for k in range(8):
            a=(k+.5*(j%2))*pi/4
            voussoir(a,.778,j*.335,.326,.699+random.uniform(-.009,.008),.18,
                      random.choice([0x97877d,0xb7a38d,0x907e70,0xb5a693,0x928778]))
    band(.008,rise-.01,.63,0x645955,12)
    lathe(0,0,0,[(0,.765),(.25,.754),(.334,.696),(.423,.708),(.443,.683)],0x746155,16)
    for y,h,r,c in [(.314,.047,.754,sandstone),(rise-.215,.151,.743,0x89715d),
                    (rise-.068,.072,.782,sandstone)]:
        band(y,h,r,c,16)
    # Four clustered ribs have contrasting bases and a flared capital.
    for i in range(4):
        with local(a=pi/4+i*pi/2):
            for side in [-1,1]:
                lathe(.08*side,.18,.688,[(0,.097),(.178,.097),(.274,.064),
                    (rise-.58,.064),(rise-.535,.085),(rise-.414,.093)],0xb59e84,8)
                for y in [.389,rise-.37]:
                    lathe(.08*side,y,.687,[(0,.083),(.041,.086)],sandstone,8)
            board(0,rise-.262,.712,.385,.136,.193,0xa18770)
            board(0,rise-.133,.734,.404,.081,.186,sandstone)
            # Splayed recess sits just below the corbel table.
            arched(0,rise-1.13,.767,.125,.535,.103,0xd6b988)
            arched(0,rise-1.066,.78,.077,.464,.066,shadow)
            board(0,rise-1.084,.776,.256,.06,.101,0x9a7c5a)
            board(0,rise-1.022,.799,.031,.433,.023,honey)
            for y in [rise-.922,rise-.738]:
                board(0,y,.812,.113,.036,.025,iron)
    if count==17:
        band(3.63,.112,.746,0xa38266,16)
        band(3.743,.023,.761,0xefd097,16)
for courses in [8,12,17]:
    start()
    drum(courses)
    bake("watch"+str(courses),.005)

def flower_panel(z,y):
    rim(0,y,z,.148,.037,shadow,12)
    rim(0,y,z+.038,.131,.026,patina,12)
    rosette(0,y,z+.071,.118,0xffce63)

def lantern_ring(bottom,radius):
    # One strip of leaded amber lights behind the gallery.
    band(bottom,.894,radius,0x361f1b,8)
    for j in range(8):
        with local(a=(j+.5)*pi/4):
            z=radius*.925
            arched(0,bottom+.13,z+.028,.148,.443,.046,honey)
            board(0,bottom+.117,z+.041,.033,.607,.028,shadow)
            board(0,bottom+.428,z+.052,.313,.03,.023,shadow)
            for side in [-1,1]:
                beam((side*.135,bottom+.224,z+.068),(0,bottom+.411,z+.068),.016,.018,ochre)

def gallery():
    start()
    band(0,.184,.761,shadow,8)
    band(.404,.147,1.172,oak,8)
    band(.551,.055,1.203,dark,8)
    band(.606,.039,1.189,0xe3a54f,8)
    band(1.668,.138,1.167,dark,8)
    lantern_ring(.836,.586)
    for i in range(8):
        with local(a=i*pi/4):
            # Splayed knees and chamfered gallery posts.
            beam((0,.012,.62),(0,.433,1.102),.143,.139,wood)
            beam((0,.161,.854),(0,.468,.883),.113,.108,oak)
            lathe(0,.59,1.064,[(0,.091),(.478,.091),(.517,.069),
                (.941,.069),(1.028,.106),(1.131,.115)],0x774129,8)
            for y in [.73,1.036,1.524]:
                lathe(0,y,1.064,[(0,.093),(.057,.093)],0xe7a349,8)
            beam((0,1.684,.85),(0,1.795,1.404),.122,.132,oak)
            rim(0,.467,1.172,.043,.037,gold,7)
        with local(a=(i+.5)*pi/4):
            for j in range(5):
                board((j-2)*.141,.637,.973,.136,.402,.079,tint(oak,random.uniform(.81,1.25)))
            board(0,1.011,1.002,.833,.079,.129,dark)
            board(0,1.091,1.013,.817,.026,.13,copper)
            for side in [-1,1]:
                beam((side*.314,.643,1.034),(side*.09,.993,1.041),.042,.047,0xd9a15e)
                cord([(side*x,y,.981) for x,y in [(.333,1.29),(.254,1.507),(.127,1.618),(.004,1.665)]],.063,ash)
            flower_panel(1.036,.836)
    # Bell-shaped roof with individual rounded shingle tips and copper seams.
    def radius(t):
        return 1.416*(1-t)+.082-.411*sin(pi*t)
    lathe(0,1.77,0,[(1.788*j/16,radius(j/16)-.056) for j in range(17)],0x142f40,16)
    for side in range(8):
        a=side*pi/4
        for j in range(10):
            n=[6,6,5,5,4,4,3,3,2,2][j]
            for i in range(n):
                hue=random.choice([0x285974,0x2d626d,0x30627f,0x26465d,0x397487])
                if j in (2,6):hue=0x438889 if i%2 else 0x42748a
                def tile(t,u,edge=0):
                    f=(j+t)/10
                    phi=a+(i+.5+u*.495)*pi/(4*n)
                    y=1.774+1.788*f+edge
                    if t==0:y-=.053*sqrt(max(0,1-u*u))
                    return facet(phi,radius(f)+.053*(1-t),y)
                for u in [-1,-.58,0,.58]:
                    v={-1:-.58,-.58:0,0:.58,.58:1}[u]
                    stripface(tile(0,u),tile(0,v),tile(1.06,v),tile(1.06,u),hue)
                    stripface(tile(0,u),tile(0,u,-.032),tile(0,v,-.032),tile(0,v),tint(hue,.61))
        cord([facet(a,radius(j/16)+.065,1.766+1.788*j/16) for j in range(17)],.038,copper)
    band(1.716,.055,1.516,ochre,48)
    band(1.659,.057,1.417,dark,32)
    lathe(0,3.356,0,[(0,.163),(.162,.139),(.232,.053),(.371,.049),
                       (.417,.102),(.51,.096),(.543,.056),(.721,.005)],gold,12)
    bake("watchwood",0)
gallery()

def crown():
    start()
    # A projecting gallery borne on radial stone brackets, each with a pair
    # of turned colonnettes, a carved boss and a pointed leaded window.
    band(.012,.938,.847,0x796e62,12)
    for i in range(8):
        a=(i+.5)*pi/4
        for j in range(3):
            voussoir(a,.323+j*.102,.121*j,.121,.879+.117*j,.35,0xaf9679)
        voussoir(a,.781,.353,.142,1.182,.392,sandstone)
        voussoir(a,.781,.502,.574,1.088,.353,tint(0x958677,random.uniform(.87,1.17)))
        voussoir(a,.779,1.072,.123,1.211,.467,0xcca880)
        voussoir(a,.778,1.194,.063,1.222,.478,0xf7d9ac)
        if i%2==0:
            voussoir(a,.609,1.259,.337,1.127,.414,0xa89883)
            voussoir(a,.654,1.597,.103,1.181,.495,0xc9b18a)
            voussoir(a,.632,1.702,.048,1.145,.447,0x887661)
        with local(a=a):
            rim(0,.421,1.104,.067,.045,ochre,8)
            rosette(0,.42,1.163,.074,0xffcd72)
            arched(0,.531,1.021,.168,.304,.073,0x423630)
            arched(0,.569,1.042,.113,.243,.037,honey)
            for side in [-1,1]:
                lathe(.191*side,.49,1.034,[(0,.067),(.08,.047),(.376,.041),(.425,.068)],sandstone,7)
                cord([(side*x,y,1.051) for x,y in [(.19,.905),(.101,1.013),(0,1.078)]],.056,sandstone)
            board(0,.552,1.061,.025,.39,.023,iron)
            board(0,.781,1.066,.246,.024,.023,iron)
        if i%2==0:
            with local(a=a):
                flower_panel(1.081,1.433)
    band(1.067,.143,.825,0x826450,16)
    for k in range(-3,4):
        board(k*.193,1.212,0,.181,.028,2*sqrt(.599-(.193*k)**2),tint(wood,random.uniform(.81,1.27)))
    lathe(0,1.214,0,[(0,.171),(.11,.142),(.227,.067),(1.69,.042)],wood,10)
    for y in [1.3,1.52,2.147,2.77]:
        band(y,.044,.076,copper,10)
    lathe(0,2.827,0,[(0,.068),(.063,.11),(.163,.074),(.318,.002)],gold,10)
    bake("watchstone",.004)
crown()
