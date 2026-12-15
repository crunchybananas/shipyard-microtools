"""Removable oak forms for the arched transom, and pegged roof framing."""
start()
# Opposite ribs are joined by packing pieces set under the curved moulding.
for side in [-1,1]:
    z=side*.563
    beam((-2.09,2.318,z),(2.09,2.318,z),.14,.16,oak)
    for k in [-1,1]:
        board(k*1.869,1.58,z,.154,.755,.158,0x764732)
        beam((k*1.86,1.724,z),(k*1.21,2.299,z),.133,.114,0x9e5429)
        for y in [1.763,2.316]:
            oval(k*1.866,y,side*.652,.041,.041,.024,iron,8)
    def rib(j):
        t=j/16*pi
        return 1.808*cos(t),2.39+.796*sin(t),z
    for j in range(16):
        beam(rib(j),rib(j+1),.113,.143,0x9f6940 if j%2 else oak)
        if j%2:continue
        x,y,_=rib(j)
        if y>2.5:
            board(x,2.331,z,.083,y-2.32,.106,0x75442c)
        if side==1:
            beam((x,y,-.696),(x,y,.696),.103,.132,wood)
        oval(x,y,.708*side,.037,.037,.021,0xd69244,8)
    for k in [-1,1]:
        beam((k*.75,2.38,z),(0,3.17,z),.081,.079,0x764732)
bake("worksRibs",.007)

# Cross ties carry the king posts and their wind braces. Hip rafters follow
# the sweep of the slate on craft.py's gate. Leave the tenons standing proud.
start()
for side in [-1,1]:
    z=side*.745
    beam((-2.82,4.309,z),(2.82,4.309,z),.128,.121,wood)
    for i in range(-4,5):
        x=i*.668
        board(x,3.428,z,.093,.955,.097,0x75442c)
        if i%2==0:
            beam((x,3.874,z),(x-.32 if i>0 else x+.32,4.301,z),.082,.091,oak)
    for k in [-1,1]:
        beam((2*k,5.511,0),(2.96*k,4.456,1.16*side),.129,.144,0x9f6940)
        beam((1.16*k,4.357,z),(1.974*k,5.343,0),.095,.101,0x764732)
for i in range(-3,4):
    x=i*.664
    beam((x,4.336,-1.144),(x,4.336,1.144),.126,.098,oak)
    for k in [-1,1]:
        def curve(t):
            return x,5.526-1.401*t+.285*t**4,k*1.202*t
        for j in range(4):
            beam(curve(j/4),curve((j+1)/4),.111,.103,0x9f6940)
        beam((x,4.745,0),(x,4.363,k*.658),.081,.082,0x75442c)
    board(x,4.241,0,.127,1.35,.139,wood)
    for sign in [-1,1]:
        oval(x+.07*sign,4.364,0,.022,.041,.041,0xd69244,8)
beam((-2.149,5.491,0),(2.149,5.491,0),.157,.16,oak)
for side in [-1,1]:
    z=side*1.215
    beam((-1.105,4.364,z),(1.105,4.364,z),.137,.124,wood)
    for k in [-1,1]:
        beam((k*1.067,4.368,z),(0,5.875,z),.108,.115,oak)
        beam((k*.705,4.398,z),(0,5.072,z),.096,.089,0x9f6940)
        for j in range(3):
            x=k*(.35+.315*j)
            beam((x,5.881-1.41*abs(x),z),(x,5.881-1.41*abs(x),side*.34),.084,.088,wood)
    board(0,4.294,z,.14,1.65,.137,0x75442c)
    for x,y in [(0,4.373),(0,5.054),(-.983,4.414),(.983,4.414),(0,5.833)]:
        oval(x,y,z+side*.067,.038,.038,.024,0xe4a144,8)
beam((0,5.84,-1.33),(0,5.84,1.33),.129,.127,oak)
bake("worksRafters",.007)
