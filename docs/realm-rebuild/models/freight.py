# Carriers based at the toll office. A rolled rain cape and woven pack
# identify the long-distance drivers seen from behind on the eastern road.
start()
tunic(2,0xc65619,0xad6745)
portrait(0,0xad6745,0x3b1d16)
for j in range(10):
    t=j/9
    form([(.711+j*.035+k,-.008,-.197,.159+.029*t+r,.095+.024*t+r)
        for k,r in [(0,0),(.016,.008),(.035,0)]],tint(0x9f5f2c,1+.26*(j%2)),14)
for x in [-.12,.12]:
    cord([(x,.701,-.254),(x,.738,-.267),(x,1.051,-.291),
          (x,1.144,-.21),(x*1.3,1.124,-.049)],.034,wood)
    board(x,.864,-.287,.041,.035,.026,gold)
for a,b,r,col in [(-.219,.219,.081,0x1b665f),(-.157,-.122,.085,wood),(.122,.157,.085,wood)]:
    sweep([[(x,1.092+r*cos(i*pi/8),-.249+r*sin(i*pi/8)) for i in range(16)] for x in [a,b]],col)
bake("carrier",0)

# Linen-lined cart, two tiers of split-top cottage loaves.
start()
for sign in [-1,1]:
    sweep([[(x,.677+.014*sin(31*x),.44*sign+d) for x,d in
           [(-.253,-.039),(.253,-.039),(.253,.039),(-.253,.039)]],
           [(x,.506+.019*sin(31*x),.462*sign+d) for x,d in
           [(-.249,-.009),(.249,-.009),(.249,.009),(-.249,.009)]]],cream)
board(0,.419,0,.548,.222,.757,0xb56120)
for j in range(2):
    for u in [-1,1]:
        for v in range(4-j):
            x=u*(.144-.018*j)
            y=.618+j*.106
            z=(v-1.5+.5*j)*.184
            form([(y+h,x,z,w,d) for h,w,d in [(0,.12,.067),(.055,.146,.088),(.116,.12,.067),(.147,.077,.042)]],random.choice([0xa74718,0xd1721e,0xce6521]),12)
            for offset in [-.064,0,.064]:
                cord([(x+offset-.032,y+.113,z+.062),(x+offset,y+.15,z+.016),(x+offset+.028,y+.14,z-.039)],.014,0xffcc68)
for u in [-1,1]:
    x=u*.237
    cord([(x,.496,-.435),(x,.748,-.376),(x,.853,-.29),(x,.873,.27),(x,.743,.376),(x,.496,.435)],.025,wood)
bake("cartbread",0)
