"""Individual dress for the Vale, in the coordinate frame of craft.py."""
def finery(i, hair, dye):
    linen = 0xffe6b9
    flax = 0xe8b46e
    plum = 0x612e42
    teal = 0x15595a
    blue = 0x213852

    def braid(x, y, z, n, ribbon):
        for j in range(n):
            r = .053 - j*.002
            oval(x+.018*(-1)**j, y-.041*j, z, r, r*1.22, r, tint(hair, 1+(j%2)*.21), 8)
        oval(x, y-.041*n, z, .043, .021, .043, ribbon)
        oval(x, y-.041*n-.047, z, .036, .048, .034, hair)

    def bloom(x,y,z,c,r=.036):
        for j in range(6):
            a=j*pi/3
            oval(x+r*cos(a),y+r*sin(a),z,r*.76,r*.73,r*.36,c,6)
        oval(x,y,z+r*.37,r*.64,r*.61,r*.32,gold,7)

    def ring(y,r,h,c):
        lathe(0,y,-.01,[(0,r),(.6*h,r+.006),(h,r-.003)],c,24)

    def plume(x,y,z,side,c):
        # Vane sweeps up and away from the crown; the last barbs are split.
        def stem(t):return (x+side*(.042*t+.108*t*t),y+.286*t-.095*t*t,z-.135*t)
        spine = [stem(j/8) for j in range(9)]
        cord(spine,.011,flax)
        for j in range(1,8):
            a,b,d = spine[j]
            w = .052*sin(pi*j/8)
            for l in (-1,1):
                end = (a+side*(.022+l*w),b+.026-.58*l*w,d-.021)
                beam((a,b,d),end,.019,.016,tint(c,1+.09*l))

    def curls(side,low):
        for j in range(7):
            a = side*(1.21+j*.31)
            x,z=.16*sin(a),-.005+.174*cos(a)
            for k in range(low):
                oval(x+.012*sin(k*1.74),1.346-.076*k+.023*sin(j*3),z,.062,.072,.057,tint(hair,.84+.14*((j+k)%4)),8)

    if i==3: # Aldwin, sloping velvet tam and an oak pin
        form([(1.416,0,0,.185,.195),(1.498,0,-.013,.209,.213),
              (1.523,-.048,-.009,.261,.246),(1.58,-.068,-.006,.239,.206),
              (1.625,-.065,0,.137,.139),(1.64,-.059,0,.058,.071)],dye,24)
        ring(1.426,.204,.048,dark)
        ring(1.472,.211,.009,flax)
        oval(-.06,1.646,0,.033,.019,.032,wood)
        plume(-.147,1.474,.16,-1,linen)
        oval(-.147,1.479,.158,.033,.041,.021,gold)
        for side in (-1,1):
            cord([(.008*side,1.262,.192),(.057*side,1.255,.183),(.098*side,1.276,.155)],.027,hair)
    if i==4: # Liana, tied linen kerchief
        for side in (-1,1):braid(side*.169,1.309,-.062,5,flax)
        form([(1.358,0,-.074,.196,.135),(1.429,0,-.025,.209,.218),
              (1.51,0,-.035,.192,.209),(1.582,0,-.041,.13,.136),
              (1.61,0,-.04,.064,.046)],dye,24)
        for j in range(2):
            sweep([[((.214-h*.25)*sin(a),1.391+.047*cos(a)+.029*j+h,-.024+(.221-h*.25)*cos(a))
                    for a in [k*pi/12 for k in range(24)]] for h in [0,.012]],linen)
        oval(.17,1.405,-.15,.056,.069,.054,plum)
        for a in (-1,1):
            cord([(.17,1.41,-.15),(.194,1.36,-.187+a*.05),(.217,1.21+a*.043,-.19+a*.063)],.042,dye)
        bloom(-.165,1.433,.117,linen,.029)
    if i==5: # Rowen, tight curls, broad tortoiseshell spectacles
        for side in (-1,1):curls(side,2)
        for j in range(3):
            for k in range(12-j*3):
                a=k*2*pi/(12-j*3)+.31*j
                oval((.166-j*.047)*sin(a),1.451+.068*j+.016*cos(3*a),(.163-j*.046)*cos(a)-.012,.079,.084,.077,tint(hair,.85+.13*(k%4)),8)
        for side in (-1,1):
            cord([(.064*side+.056*cos(j*pi/8),1.322+.044*sin(j*pi/8),.188-.012*side*cos(j*pi/8)) for j in range(17)],.011,0x945027)
            cord([(.118*side,1.322,.178),(.178*side,1.335,.02)],.011,wood)
        beam((-.013,1.331,.192),(.013,1.331,.192),.012,.013,gold)
    if i==6: # Sibyl, twin plaits and wildflower circlet
        for side in (-1,1):
            braid(.162*side,1.341,-.072,6,teal)
        ring(1.418,.204,.043,0x445928)
        for j in range(14):
            a=j*pi/7
            x,z=.209*sin(a),-.01+.207*cos(a)
            if cos(a)>.25:bloom(x,1.451+.016*cos(3*a),z,[linen,0xb667b9,0xffad47][j%3],.026)
            else:oval(x,1.456,z,.039,.036,.036,[0xc778b7,linen][j%2],7)
    if i==7: # Juna, high coiled hair and brass comb
        oval(0,1.561,-.099,.161,.131,.172,hair,14)
        for j in range(11):
            a=j*pi*2/11
            oval(.127*sin(a),1.588,-.104+.121*cos(a),.058,.093,.052,tint(hair,.9+.19*(j%3)),8)
        ring(1.496,.195,.037,dye)
        ring(1.497,.201,.009,gold)
        for j in (-1,1):
            beam((0,1.49,-.158),(.224*j,1.655,-.083),.014,.014,gold)
            oval(.224*j,1.655,-.083,.018,.022,.022,0x49b4a9)
        for side in (-1,1):oval(.185*side,1.229,.023,.023,.047,.019,gold)
    if i==8: # Ferra, deep wool hood with a folded edge framing the cheeks
        form([(1.047,0,-.141,.21,.105),(1.153,0,-.125,.229,.146),
              (1.304,0,-.096,.223,.168),(1.457,0,-.039,.218,.222),
              (1.573,0,-.032,.161,.18),(1.656,0,-.106,.064,.081),
              (1.672,0,-.179,.032,.042)],dye,22)
        for side in (-1,1):
            form([(1.065,.123*side,-.004,.074,.122),(1.169,.189*side,.019,.058,.098),
                  (1.34,.202*side,.025,.047,.104),(1.444,.17*side,.025,.055,.108)],dye)
            cord([(.022*side,1.078,.158),(.18*side,1.18,.122),(.195*side,1.33,.134),
                  (.153*side,1.425,.158),(.088*side,1.479,.168),(0,1.493,.158)],.027,flax)
        oval(0,1.079,.157,.031,.047,.017,blue)
    if i==9: # Cedric, layered indigo wraps
        oval(0,1.524,-.008,.228,.152,.207,blue,18)
        for j in range(5):
            sweep([[((.229-.003*j+.009*sin(h*56))*sin(a),1.448+.037*j+.063*sin(a+j*.69)+h,
                     (.217-.002*j+.009*sin(h*56))*cos(a)-.007)
                    for a in [k*pi/12 for k in range(24)]] for h in [0,.031,.051]],
                    [0x213148,dye,0x2c4365,dye,blue][j])
        oval(-.062,1.514,.215,.038,.052,.013,gold)
        oval(-.062,1.516,.226,.023,.037,.011,0x40b79f)
    if i==10: # Wren, silver sideburns, long tied beard and small watch cap
        for side in (-1,1):
            cord([(.156*side,1.334,.041),(.144*side,1.244,.077),(.085*side,1.197,.126),(.022*side,1.148,.169)],.052,hair)
        for j in range(-3,4):
            x=j*.028
            form([(.994,0,.182,.017,.02),(1.07,.32*x,.181,.032,.031),
                  (1.184,x,.16-abs(x)*.28,.038,.041),(1.225,x,.144-abs(x)*.12,.032,.03)],tint(hair,.74+.09*(j%4)),7)
        oval(0,1.05,.191,.057,.023,.043,gold)
        form([(1.48,0,-.03,.181,.182),(1.571,0,-.054,.162,.149),
              (1.633,0,-.087,.126,.099),(1.67,0,-.09,.059,.056)],plum,20)
        lathe(0,1.483,-.017,[(0,.201),(.031,.208),(.064,.192)],dye,21)
        for j in range(22):
            a=j*pi/11
            cord([(.209*sin(a),1.499,.209*cos(a)-.017),(.201*sin(a),1.531,.201*cos(a)-.017)],.009,flax)
    if i==11: # Hestia, gathered linen cap with a scalloped edge
        for j in range(16):
            a=j*pi/8
            oval(.159*sin(a),1.527-.044*cos(a),-.062+.164*cos(a),.083,.128,.083,
                 tint(linen,.94+.03*(j%3)),8)
        oval(0,1.569,-.074,.193,.128,.172,linen,14)
        ring(1.414,.21,.051,dye)
        ring(1.464,.216,.011,flax)
        bloom(.149,1.451,.147,plum,.035)
    if i==12: # Quillan, sunlit curls with a pair of leaves tucked behind the ear
        for side in (-1,1):curls(side,3)
        for j in range(11):
            a=j*.55
            oval(.149*sin(a),1.49+.043*cos(3*a),.149*cos(a),.075,.096,.076,tint(hair,.96+.09*(j%3)),9)
        for j in range(2):
            cord([(-.166,1.345,.082),(-.229,1.462,.097),(-.317+j*.122,1.528+.095*j,.068)],.013,moss)
            for k in range(4):
                x=-.211-k*.028+j*k*.032
                y=1.432+k*.023+j*.029*k
                oval(x,y,.091,.029,.028,.013,[0x55682f,0x7f9642][k%2],6)
    if i==13: # Merek, broad curled brim with a rust-red feather
        sweep([[(r*sin(a),y+.039*sin(a)-.042*cos(2*a),r*cos(a)) for a in [j*pi/16 for j in range(32)]]
               for r,y in [(.184,1.467),(.335,1.451),(.342,1.476),(.19,1.498)]],0x33283a)
        form([(1.45,0,0,.208,.218),(1.558,0,0,.184,.189),
              (1.689,.013,0,.126,.152),(1.674,.019,0,.079,.09)],0x372b3a,20)
        ring(1.492,.205,.057,dye)
        plume(.128,1.537,.172,1,0xcf5934)
        oval(.128,1.541,.178,.027,.034,.017,gold)
    if i==14: # Dahlia, a trailing blue veil and a twisted gold torc
        form([(.921,0,-.214,.156,.047),(1.242,0,-.176,.198,.083),
              (1.388,0,-.12,.211,.132),(1.517,0,-.064,.201,.184),
              (1.558,0,-.033,.166,.177),(1.612,0,-.019,.114,.117)],blue,20)
        for side in (-1,1):braid(side*.172,1.359,-.015,4,gold)
        ring(1.433,.205,.066,dye)
        for j in range(18):
            a=j*pi/9
            b=(j+1)*pi/9
            beam((.213*sin(a),1.465+.024*(-1)**j,.213*cos(a)-.01),
                 (.213*sin(b),1.465-.024*(-1)**j,.213*cos(b)-.01),.015,.015,gold)
        oval(0,1.431,.209,.031,.044,.015,gold)
        oval(0,1.431,.222,.018,.029,.009,teal)
    if i==15: # Lilian, braided crown with a tortoiseshell knot
        for j in range(26):
            a=j*pi/13
            oval(.191*sin(a),1.436+.033*cos(a)+.014*(-1)**j,.19*cos(a)-.02,
                 .047,.064,.046,tint(hair,.96+.21*(j%2)),8)
        oval(0,1.338,-.218,.113,.122,.101,hair,14)
        for side in (-1,1):
            oval(.115*side,1.333,-.222,.069,.041,.043,dye)
            cord([(.015*side,1.324,-.264),(.072*side,1.219,-.257),(.053*side,1.129,-.23)],.034,dye)
        for j in range(3):bloom(-.18+.035*j,1.416+.041*j,.123+.016*j,[dye,linen,dye][j],.023)
