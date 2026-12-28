# The right-hand socket takes a gilded charter standard. Keep the pennant
# on the opposite mast clear. Both meshes share the crossbar as a pivot.
start()
lathe(0,2.29,-.27,[(0,.082),(.11,.084),(1.73,.068),(1.89,.118),(2.03,.079),(3.88,.062),(4.1,.096),(4.18,.051)],wood,12)
for y in [4.119,4.267,5.206,5.941,6.227,6.432]:
    lathe(0,y,-.27,[(0,.082),(.046,.11),(.085,.08)],gold,12)
beam((0,6.31,-.27),(0,6.31,.086),.117,.11,iron)
beam((0,6.03,-.27),(0,6.31,.04),.062,.077,gold)
beam((-.729,6.31,0),(.729,6.31,0),.061,.06,wood)
for k in [-1,1]:
    oval(.716*k,6.31,0,.071,.097,.086,gold,9)
    beam((k*.137,6.31,0),(k*.63,6.31,0),.02,.071,0xe2ac52)
    for j in range(3):
        x=(.137+.126*j)*k
        beam((x,6.329,0),(x+.119*k,6.577-.057*j,0),.045,.044,gold)
        oval(x+.127*k,6.587-.057*j,0,.051,.081,.042,0xffdfab,7)
oval(0,6.57,-.27,.109,.179,.114,0xd69244,9)
lathe(0,6.615,-.27,[(0,.127),(.06,.13),(.121,.064),(.185,.024)],gold,10)
bake("charterstaff",.003)

start()
for k in [-1,1]:
    beam((k*.312,6.315,0),(k*.312,5.891,0),.046,.061,gold)
    beam((k*.558,6.3,0),(k*.558,5.191,0),.077,.043,0x8e2d1f)
    for j in range(3):
        lathe(k*.558,5.11+.298*j,0,[(0,.058),(.073,.046)],gold,7)
    lathe(k*.558,4.984,0,[(0,.066),(.149,.031)],0xcc5b24,8)
# A pierced wheel rim, enamelled field, wheat ears and contrasting pans.
for r,z,c in [(.531,0,0x643621),(.508,.046,gold),(.465,.056,0x17555a)]:
    sweep([[(r*cos(i*pi/16),5.581+r*sin(i*pi/16),d) for i in range(32)] for d in (-.052-z,.052+z)],c)
for side in [-1,1]:
    def mark(u,v,d=.129):return (u,5.581+v,d*side)
    for j in range(16):
        a=j*pi/8
        oval(*mark(.486*sin(a),.486*cos(a),.101),.017,.017,.017,cream,6)
    beam(mark(0,-.26),mark(0,.262),.048,.044,gold)
    beam(mark(-.294,.107),mark(.294,.107),.05,.042,0xffcf6c)
    oval(*mark(0,.205),.079,.078,.032,red,9)
    oval(*mark(0,.205,.151),.037,.038,.024,cream,7)
    for k in [-1,1]:
        beam(mark(0,-.212),mark(k*.164,-.309),.046,.047,gold)
        x=k*.255
        for i in [-1,1]:beam(mark(x,.121),mark(x+i*.109,-.093),.018,.025,cream)
        oval(*mark(x,-.099),.129,.056,.04,0xe2ac52,9)
        for i in range(3):
            oval(*mark(k*(.143+.09*i),-.367+.043*i),.039,.061,.026,gold,6)
bake("charterseal",0)
