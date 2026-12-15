"""Bake the village kit with Blender: blender -b -t 4 -P models/craft.py"""
import sys, bpy, math, random, struct, os
from mathutils import Vector
from math import sin,cos,pi
from pathlib import Path
root=Path(__file__).parent
wood=0x633927
dark=0x392828
ash=0x987357
oak=0x9e5429
iron=0x394046
cream=0xffdfab
moss=0x55682f
red=0xa93420
gold=0xe4a144
slate=0x315363
def start():
 global vs,fs,colors,palette
 vs=[];fs=[];colors=[];palette=[]
 random.seed(4738)
def tint(c,v):
 return sum(max(0,min(255,round(((c>>i)&255)*v)))<<i for i in (0,8,16))
def face(verts,c):
 fs.append(verts)
 if c not in palette:palette.append(c)
 colors.append(palette.index(c))
def sweep(rings,c):
 n=len(rings[0]);i=len(vs)
 for ring in rings:vs.extend(ring)
 face(list(range(i,i+n))[::-1],c)
 for k in range(len(rings)-1):
  for j in range(n):
   a=i+j;b=i+(j+1)%n
   face([a,b,b+n,a+n],c)
  i+=n
 face(list(range(i,i+n)),c)
def beam(a,b,w,d,c):
 a,b=Vector(a),Vector(b)
 f=(b-a).normalized()
 r=f.cross(Vector((0,0,1) if abs(f.z)<.98 else (0,1,0))).normalized()
 u=f.cross(r)
 sweep([[p+r*i*w*.5+u*j*d*.5 for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for p in [a,b]],c)
def board(x,y,z,w,h,d,c):beam((x,y,z),(x,y+h,z),w,d,c)
def lathe(x,y,z,profile,c,n=12):
 sweep([[(x+r*sin(i*2*pi/n),y+h,z+r*cos(i*2*pi/n)) for i in range(n)] for h,r in profile],c)
def barrel(x,y,z):
 lathe(x,y,z,[(0,.26),(.15,.3),(.39,.33),(.65,.3),(.82,.26)],oak,14)
 for a,r in [(.09,.3),(.36,.34),(.68,.31)]:lathe(x,y,z,[(a,r),(a+.062,r)],iron,14)
 for i in range(-2,3):board(x+i*.09,y+.82,z,.085,.026,.48-abs(i)*.06,ash)
def roof(x,y,z,w,h,d,color):
 # Each course overlaps the lower one, with staggered and weathered tile edges.
 for side in [-1,1]:
  def at(t,k,b=0):return (x+side*(w*t+b),y+h*(1-t)+.14*t**6+b,z+k)
  beam(at(0,0),at(1,0),.16,d,wood)
  for j in range(8):
   t=j/8
   for i in range(10):
    k=(i-4.5)*d/10
    beam(at(t,k,.055),at(t+.15+random.uniform(-.008,.01),k,.096),.085,d*.099,tint(color,random.uniform(.82,1.16)))
  for k in [-d/2,d/2]:
   for i in range(4):beam(at(i/4,k,.08),at((i+1)/4,k,.08),.15,.14,dark)
 beam((x,y+h+.14,z-d*.55),(x,y+h+.14,z+d*.55),.22,.22,dark)
def bake(name,bevel=.022):
 if '--court-only' in sys.argv and name not in ('wall0','wall1','wall2','gate','leaf1','leaf2','return1','return2'):return
 if '--street-only' in sys.argv and name!="streetlamp":return
 if '--mill-only' in sys.argv and not name.startswith('mill'):return
 if '--croft-only' in sys.argv and name not in ('farm','wheat'):return
 if '--market-only' in sys.argv and not name.startswith('market'):return
 if '--crossing-only' in sys.argv and not name.startswith(('toll','weigh','purse','span','pier','lampstand')):return
 if '--tower-only' in sys.argv and not name.startswith('watch'):return
 if '--stone-only' in sys.argv and not name.startswith(('rubble','ashlar','stonegate','crest','quarry','cutstone','stockstone','wheel')):return
 if '--wood-only' in sys.argv and name not in ('wood','bundle','grove','grove1','grove2','framesaw'): return
 if '--people-only' in sys.argv and not (name.startswith('person') or name in ('arm','leg')): return
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(vs,[],fs)
 obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
 for c in palette:mesh.materials.append(bpy.data.materials.new(hex(c)))
 for p,i in zip(mesh.polygons,colors):p.material_index=i
 mod=obj.modifiers.new('Worn arrises','BEVEL');mod.width=bevel;mod.segments=1;mod.use_clamp_overlap=False
 mod.limit_method='ANGLE';mod.angle_limit=1.2 if name in ('gate','wall0','wall1','wall2','leaf1','leaf2','return1','return2') else .36
 obj=bpy.context.evaluated_depsgraph_get().objects[obj.name]
 m=obj.to_mesh();m.calc_loop_triangles()
 with open(root/(name+'.bin'),'wb') as out:
  for tri in m.loop_triangles:
   c=palette[tri.material_index];n=tri.normal
   for i in tri.vertices:
    v=m.vertices[i].co
    if name.startswith('person'):
     smooth=m.vertices[i].normal
     n=(smooth*.68+tri.normal*.32).normalized() if tri.normal.dot(smooth)>.52 else tri.normal
    out.write(struct.pack('<hhhbbbBBB',*(round(a*2048) for a in v),*(round(a*127) for a in n),c>>16,c>>8&255,c&255))
 print(name,len(m.loop_triangles))
 obj.to_mesh_clear()
def window(x,y,z):
 board(x,y,z,.87,1.08,.134,dark)
 for i in [-1,1]:
  for j in range(3):board(x+.162*i,y+.12+j*.3,z+.062,.268,.245,.06,0xffc15e)
  for j in range(3):board(x+i*(.49+j*.093),y+.08,z+.08,.09,.96,.09,slate)
  for k in [.18,.86]:board(x+i*.59,y+k,z+.14,.31,.065,.062,wood)
 board(x,y-.035,z+.07,1.12,.13,.31,ash)
def cottage():
 board(0,0,0,3.56,2.79,3.41,cream)
 for j in range(2):
  for i in range(7):
   board((i-3)*.52,j*.21,0,.518,.204,3.58,tint(0x84766b,random.uniform(.84,1.17)))
 for side in [-1,1]:
  for i in [-1.78,-.57,.57,1.78]:board(i,.33,side*1.73,.135,2.47,.17,wood)
  for y in [.42,2.45,2.75]:
   board(0,y,side*1.72,3.83,.16,.19,wood);board(side*1.79,y,0,.17,.16,3.57,wood)
  for k in range(14):board(0,2.8+k*.145,side*1.71,3.36-k*.238,.144,.09,ash)
  for i in [-1,1]:
   board(i*1.78,.34,side*.61,.14,2.34,.14,wood)
   beam((i*1.78,.52,side*.63),(i*1.78,2.44,side*1.68),.15,.15,wood)
   beam((i*1.6,2.8,side*1.81),(0,4.79,side*1.81),.15,.15,dark)
  window(side*1.17,1.05,1.79)
  window(0,3.01,side*1.83)
  for i in range(4):
   lathe(side*(.95+i*.14),.91,2.03,[(0,.074),(.19,.135),(.32,.056)],moss,7)
   lathe(side*(.95+i*.14),1.21,2.03,[(0,.078),(.09,.05)],red,7)
  board(side*1.15,.77,2,.94,.24,.36,oak)
 board(0,.26,1.73,1.08,1.99,.19,dark)
 for i in range(-3,4):board(i*.122,.29,1.845,.117,1.84-.018*i*i,.079,tint(oak,random.uniform(.78,1.1)))
 for y in [.53,1.65]:board(-.21,y,1.89,.48,.082,.081,iron)
 board(.28,1.13,1.94,.079,.084,.103,gold)
 for i in range(2):board(0,i*.14,2.21-i*.27,1.31,.145,.31,ash)
 roof(0,2.46,0,2.15,2.65,4.18,red)
 for j in range(10):board(.96,3.48+j*.17,-.74,.57,.168,.55,tint(0x9c6953,random.uniform(.75,1.12)))
 board(.96,5.17,-.74,.69,.16,.68,dark)
 barrel(-2.08,0,.9)
start();cottage();bake('cottage',.014)
def stone(x,y,z,w,h,d):
 # Hand-split faces, tapered tops and uneven corners.
 def row(b):
  return [(x+a*w+random.uniform(-.02,.02),y+b*h+random.uniform(-.015,.015),z+c*d+random.uniform(-.021,.021)) for a,c in [(-.5,.36),(-.4,.5),(.41,.5),(.5,.38),(.5,-.41),(.4,-.5),(-.42,-.5),(-.5,-.39)]]
 sweep([row(0),row(1)],random.choice([0x888279,0x9c9180,0x927e6d,0xaba08b,0x977e68]))
start()
# Oak-splint grain basket, with a rolled rim and visible kernels.
lathe(0,.71,.41,[(0,.163),(.247,.234),(.272,.238)],0x975b24,16)
for j in range(6):
 y=.73+j*.043;r=.18+j*.012
 lathe(0,y,.41,[(0,r),(.024,r+.008)],0xd09552,16)
for j in range(12):
 a=j*pi/6
 beam((.176*sin(a),.72,.41+.176*cos(a)),(.249*sin(a),.99,.41+.249*cos(a)),.017,.018,wood)
lathe(0,.97,.41,[(0,.25),(.041,.249)],0xe6b774,16)
for j in range(44):
 a=j*2.3999;r=.194*math.sqrt(j/44)
 lathe(r*sin(a),1.036-.25*r,.41+r*cos(a),[(0,.034),(.044,.013)],random.choice([0xeac572,0xdf9d39,0xf5da88]),5)
bake('basket',.003)
# Villagers. Coordinates in meters, local +Z looks forward.
def form(profile,c,steps=14):
 sweep([[(x+w*sin(2*pi*j/steps),y,z+d*cos(2*pi*j/steps)) for j in range(steps)] for y,x,z,w,d in profile],c)
def oval(x,y,z,w,h,d,c,n=9):
 form([(y+h*b,x,z,w*r,d*r) for b,r in [(-.99,.21),(-.54,.84),(.12,1),(.71,.72),(.99,.16)]],c,n)
def cord(points,r,col):
 for a,b in zip(points,points[1:]):beam(a,b,r,r,col)
def cloth(rings,c,n=28,fold=.012):
 # Pleats widen below the belt. Stagger the hem on the bias.
 sweep([[((w+fold*b*cos(9*a))*sin(a),y+b*(.018*sin(3*a+.5)+.012*cos(5*a)),(d+fold*b*cos(9*a))*cos(a)) for a in [i*2*pi/n for i in range(n)]] for y,w,d,b in rings],c)
def tunic(i,coat,skin):
 shade=[0x103e40,0x652425,0x202d4e][i]
 trim=[0xf1bb52,0xedbb77,0xe3b454][i]
 hem=[.472,.55,.416][i]
 cloth([(hem,.258,.206,1),(.636,.233,.17,.84),(.77,.195,.145,.23),(.85,.204,.143,.56),(1.006,.242,.16,.24),(1.08,.215,.139,.12),(1.129,.113,.096,0)],coat)
 cloth([(hem-.015,.262,.21,1),(hem+.029,.257,.208,.98)],shade)
 cloth([(hem+.024,.258,.21,.98),(hem+.036,.257,.208,.97)],trim)
 # Stitched v-neck, frogs and wrapped shoulder scarf.
 lathe(0,1.082,0,[(0,.098),(.185,.082)],tint(skin,.86))
 for side in [-1,1]:
  cord([(0,.887,.16),(.116*side,1.035,.144),(.136*side,1.089,.112)],.028,shade)
 for k in range(3):
  y=.929+k*.036
  beam((-.034,y,.171),(.035,y,.171),.013,.013,cream)
  for side in [-1,1]:oval(side*.036,y,.171,.011,.011,.009,trim,6)
 for j in range(2):
  sweep([[(w*sin(a),y+.029*sin(a+.8)-.07*max(0,cos(a-.29))**6,d*cos(a)) for a in [i*pi/12 for i in range(24)]] for y,w,d in [(1.061+.04*j,.289-.049*j,.192-.014*j),(1.109+.041*j,.22-.063*j,.16-.013*j),(1.139+.025*j,.129,.13)]],shade if not j else trim)
 for r,d,col in [(.043,.151,wood),(.035,.161,trim),(.024,.172,coat),(.012,.179,cream)]:oval(-.156,1.055,d,r,r,.01,col)
 # Cross-body leather strap and gusseted side bag.
 for side in [-1,1]:
  cord([(-.186,1.085,side*.106),(-.103,1.018,side*.16),(.045,.889,side*.158),(.176,.788,side*.104),(.211,.704,side*.043)],.034,wood)
 form([(.731,0,0,.219,.164),(.804,0,0,.212,.162)],dark,22)
 form([(.742,0,0,.222,.168),(.794,0,0,.216,.165)],wood,22)
 for x in [-.048,.048]:board(x,.737,.17,.013,.061,.014,trim)
 for y in [.731,.795]:board(0,y,.17,.108,.011,.013,trim)
 for x in [-.119,.12]:
  board(x,.73,.142,.028,.078,.023,oak)
  oval(x,.78,.157,.008,.008,.008,trim,6)
 bag=len(vs)
 form([(.575,.223,.05,.059,.072),(.61,.225,.05,.078,.095),(.717,.22,.045,.073,.087),(.748,.219,.044,.056,.074)],0x80422a,10)
 form([(.67,.229,.055,.077,.096),(.737,.221,.05,.075,.087),(.757,.218,.04,.061,.079)],0xbc7140,10)
 board(.233,.639,.146,.032,.086,.018,wood)
 oval(.233,.66,.155,.013,.013,.008,trim)
 for j in range(bag,len(vs)):
  x,y,z=vs[j]
  vs[j]=(x-.082,y,z+.111)
 if i==1:
  # Linen work apron inset under the belt.
  sweep([[(sin(a)*rx,y,cos(a)*rz) for a in [j*.19 for j in range(-4,5)]] for y,rx,rz in [(.49,.279,.234),(.61,.268,.211),(.73,.234,.182)]],0xe9c394)
  board(0,.56,.221,.141,.081,.019,0xb07a4c)
 if i==2:
  for k in range(7):
   a=k*.43-1.32
   cord([(.239*sin(a),.63,.194*cos(a)),(.257*sin(a+.16),.573,.199*cos(a+.16)),(.247*sin(a+.28),.628,.19*cos(a+.28))],.009,trim)
def portrait(i,skin,hair):
 # Defined jaw, lifted cheekbones, eye sockets, ears and expressive brows.
 jaw=[.114,.135,.104][i]
 form([(1.177,0,.075,.052,.079),(1.201,0,.05,jaw,.119),(1.254,0,.02,.148,.153),(1.295,0,.014,.164,.164),(1.335,0,.009,.167,.157),(1.37,0,.004,.171,.168),(1.447,0,-.007,.17,.162),(1.541,0,-.016,.118,.116)],skin,22)
 for side in [-1,1]:
  oval(.162*side,1.298,.005,.036,.05,.035,skin)
  oval(.178*side,1.3,.028,.019,.03,.012,tint(skin,.75))
  if i!=1:oval(.174*side,1.247,.021,.014,.025,.014,gold,8)
  # Eyelids follow the curve of the cheek.
  x=.066*side
  oval(x,1.327,.155,.04,.024,.012,0xffe7c9,12)
  oval(x*.92,1.328,.165,.021,.024,.01,[0x295451,0x42271e,0x3b5741][i])
  oval(x*.91,1.329,.173,.011,.016,.006,0x161620)
  oval(x*.91-.006,1.335,.179,.005,.006,.004,0xfffaff,6)
  cord([(.025*side,1.337,.165),(.064*side,1.351,.166),(.103*side,1.341,.145),(.112*side,1.343,.138)],.008,0x48272a)
  cord([(.031*side,1.37,.173),(.076*side,1.38+i*.002,.157),(.115*side,1.373,.136)],.014,hair)
  for j in range(3):
   x=(.074+j*.012)*side
   oval(x,1.29+.004*(j%2),.163-j*.007,.004,.004,.004,tint(skin,.65),5)
 form([(1.271,0,.174,.018,.014),(1.281,0,.177,.029,.025),(1.3,0,.179,.021,.028),(1.351,0,.158,.011,.014)],skin,11)
 cord([(-.043,1.243,.167),(-.02,1.235,.174),(.018,1.236,.174),(.044,1.244,.166)],.007,0x803d37)
 oval(0,1.228,.17,.022,.006,.004,tint(skin,.88))
 # Overlapping tufts and curls form a distinct hairline.
 form([(1.222,0,-.11,.122,.094),(1.326,0,-.076,.187,.146),(1.432,0,-.028,.188,.19),(1.537,0,-.024,.149,.169),(1.586,0,-.018,.065,.066)],hair)
 for j in range(15):
  a=(j-7)*.331
  y=1.348+.093*max(0,cos(a))-.045*sin(a*2+i)
  x,z=.154*sin(a),-.023+.157*cos(a)
  form([(y,x,z,.017,.028),(y+.053,x+.015,z,.051,.049),(1.511,x*.84,z*.85,.054,.067),(1.555,x*.73,z*.71,.028,.042)],tint(hair,random.uniform(.78,1.26)),8)
 if i==0:
  # Bound straw hat. The woven rim dips in front and curls on the sides.
  def straw(profile,col):
   sweep([[(r*sin(a),y+.017*sin(a*3+.36)-.033*cos(2*a)*r/.34,r*cos(a)) for a in [j*pi/18 for j in range(36)]] for y,r in profile],col)
  straw([(1.472,.212),(1.452,.356),(1.482,.341),(1.527,.191),(1.63,.16),(1.672,.112),(1.648,.055)],0xe3a53b)
  straw([(1.447,.354),(1.458,.361),(1.467,.352)],0xb37127)
  for j in range(3):
   r=.309-.031*j;y=1.481+j*.01
   straw([(y,r+.008),(y+.005,r)],0xffcf68)
  straw([(1.516,.211),(1.557,.19),(1.57,.181)],wood)
  for j in range(7):
   a=2*pi*j/7
   oval(-.127+.036*cos(a),1.544+.037*sin(a),.164,.027,.021,.018,cream,7)
  oval(-.127,1.546,.183,.021,.021,.018,gold)
  for j in [-1,1]:
   for k in range(4):oval(.138*j,1.268-k*.041,-.114,.048-.005*k,.042,.047,tint(hair,1.07+.1*(k%2)))
 if i==1:
  for j in range(-6,7):
   a=j*.219
   x=.14*sin(a);z=.027+.157*cos(a)
   y=1.172+.086*(abs(j)/6)**2
   form([(y-.064,.82*x,z,.011,.021),(y,x,z,.039,.044),(1.211+.084*(abs(j)/6)**2,1.07*x,z-.013,.037,.038)],tint(hair,random.uniform(.76,1.25)),8)
  for side in [-1,1]:cord([(.007*side,1.259,.187),(.044*side,1.258,.184),(.078*side,1.229,.166)],.026,hair)
  form([(1.413,0,0,.19,.193),(1.511,0,0,.213,.206),(1.61,.02,-.046,.173,.164),(1.64,.086,-.097,.122,.11),(1.609,.187,-.164,.044,.048)],0xaa0000)
  lathe(0,1.422,0,[(0,.199),(.029,.214),(.078,.213)],0x782a20,22)
  for j in range(20):
   a=j*pi/10
   cord([(.214*sin(a),1.454,.214*cos(a)),(.214*sin(a+.08),1.483,.214*cos(a+.08))],.007,0xc97747)
  oval(.183,1.588,-.166,.053,.057,.058,cream)
 if i==2:
  for j in range(8):
   oval(.063*sin(j*.38)+.023*(-1)**j,1.314-j*.051,-.201,.071-.004*j,.074,.066,tint(hair,1+.15*(j%2)))
  oval(.041,.949,-.202,.052,.022,.059,gold)
  oval(.042,.891,-.206,.044,.051,.048,hair)
  lathe(0,1.415,-.017,[(0,.199),(.051,.21),(.073,.191)],0x223652,22)
  for j in [-1,1]:lathe(0,1.444+.022*j,-.017,[(0,.211),(.008,.21)],gold,22)
  oval(0,1.452,.194,.029,.037,.014,gold)
  oval(0,1.452,.207,.018,.021,.009,0x267875)
# Saturated channels are tint masks for cloth, skin and hair respectively.
# Preserve the shading of individual curls and freckles when recoloring.
for index in range(3):
 coat,skin,hair=0xaa0000,0x00aa00,0x0000aa
 start()
 tunic(index,coat,skin)
 portrait(index,skin,hair)
 bake('person'+str(index),0)
start()
form([(.1,0,0,.058,.065),(.25,0,-.009,.065,.069),(.279,0,0,.08,.089),(.315,0,.012,.088,.095),(.351,0,.017,.079,.089),(.426,0,.008,.095,.098),(.555,0,0,.109,.115),(.63,0,0,.099,.1)],0x403641)
form([(.012,0,.058,.093,.16),(.043,0,.058,.095,.167),(.057,0,.054,.096,.162)],0x38212a)
form([(.049,0,.054,.093,.161),(.082,0,.054,.094,.158),(.11,0,.04,.091,.146),(.145,0,-.008,.076,.088),(.231,0,-.009,.088,.092),(.277,0,-.012,.09,.091)],wood)
lathe(0,.214,-.006,[(0,.101),(.046,.108),(.073,.103)],0x995b34)
lathe(0,.149,-.008,[(0,.093),(.024,.096)],dark)
for j in range(3):
 beam((-.035,.111+j*.023,.151-.032*j),(.036,.108+j*.024,.137-.03*j),.012,.014,ash)
bake('leg',.002)
start()
form([(.691,0,.009,.057,.059),(.76,0,0,.068,.067),(.796,0,0,.067,.073),(.87,0,-.008,.077,.079),(.967,0,0,.092,.092),(1.039,0,0,.085,.084),(1.085,0,0,.028,.04)],cream,12)
lathe(0,.801,-.004,[(0,.073),(.028,.09),(.051,.086)],0xe1be88)
lathe(0,.742,0,[(0,.069),(.023,.068)],wood)
# Fitted leather gauntlets with overlapping cuff and bent fingers.
form([(.58,0,.028,.046,.053),(.624,0,.019,.056,.065),(.683,0,.012,.056,.052),(.733,0,.005,.062,.061)],0xa06139,10)
lathe(0,.683,.009,[(0,.065),(.036,.071),(.05,.068)],0x6f402c)
for j in range(4):
 oval((j-1.5)*.025,.592,.051-abs(j-1.5)*.009,.016,.031,.039,tint(0xad7142,1-.047*j),7)
oval(.042,.639,.064,.024,.036,.031,oak)
for j,(x,y,z) in enumerate(vs):
 vs[j]=(x-.031*max(0,min(1,(.99-y)/.26)),y,z)
bake('arm',.002)

# Guildhall. A lime-plastered arcade under an oxidised copper clock lantern.
start()
copper=0x317874
trim=0xf6c361
sand=0xd3b28c
board(0,.04,0,4.11,3.77,3.51,0xf0c583)
for i in range(3):
 board(0,i*.125,1.93-i*.16,2.1-i*.14,.13,.53,0xaa9482)
for y,w,h,d,c in [(0,4.32,.34,3.62,0x77645a),(.32,4.27,.12,3.72,sand),(2.2,4.31,.22,3.83,wood),(2.43,4.42,.11,3.88,oak),(3.69,4.33,.24,3.86,dark)]:
 board(0,y,0,w,h,d,c)
def arch(x,y,z,r,depth):
 # Individual wedge-shaped voussoirs with a projecting keystone.
 for j in range(13):
  a=j*pi/13+.009;b=(j+1)*pi/13-.009
  rr=r+(.28 if j==6 else .18)
  sweep([[(x+cos(t)*rad,y+sin(t)*rad,Z) for rad,t in [(r,a),(rr,a),(rr,b),(r,b)]] for Z in [z-depth/2,z+depth/2+(.06 if j==6 else 0)]],tint(sand,random.uniform(.89,1.11)))
for side in [-1,1]:
 for i in [-1,0,1]:
  x=i*1.31;z=1.78*side
  board(x,.36,z,1.11,1.18,.12,dark)
  for k in range(-5,6):
   board(x+k*.095,.4,z+.07*side,.088,1.04+math.sqrt(.55**2-(.095*k)**2),.102,wood if i==0 else 0x393942)
  arch(x,1.45,z,.547,.29)
  if i!=0:
   for k in [-1,0,1]:
    board(x+k*.268,.61,z+.134*side,.22,1.01,.048,0xffaf47)
    board(x+k*.268,.92,z+.162*side,.24,.056,.04,wood)
  else:
   for k in [-1,1]:
    board(k*.13,1.03,z+.15*side,.073,.073,.078,gold)
    board(k*.34,.54,z+.143*side,.33,.066,.059,iron)
  for k in range(-1,2):
   board(x+.292*k,2.63,z,.235,.82,.15,slate)
   board(x+.292*k,2.69,z+.091*side,.181,.68,.05,0xffbd5d)
   board(x+.292*k,3.01,z+.116*side,.2,.047,.035,wood)
  board(x,2.59,z,1.06,.086,.34,wood)
  board(x,3.49,z,1.03,.08,.26,wood)
 for x in [-1.98,-.65,.65,1.98]:
  board(x,.32,side*1.796,.224,1.14,.33,sand)
  for y in [.39,1.36]:board(x,y,side*1.796,.307,.139,.39,cream)
  board(x,2.38,side*1.796,.139,1.41,.21,wood)
 for i in [-1,0,1]:
  for y in [.44,2.52]:
   board(side*2.06,y,i*1.14,.122,1.23,.132,wood)
   if i:beam((side*2.07,y+.06,0),(side*2.07,y+1.12,i*1.14),.121,.138,wood)
  for z in [-1.61,1.61]:board(side*2.078,.28,z,.19,3.59,.23,wood)
 for x in [-1.32,1.32]:
  board(x,1.88,side*2.1,.53,.99,.072,0xa32c2a)
  board(x,2.72,side*2.1,.63,.068,.1,gold)
  for k in [-1,1]:beam((x+.19*k,2.42,side*2.15),(x,2.16,side*2.15),.068,.046,trim)
# Hipped courses and projecting seams
for j in range(10):
 w=2.41-j*.152;d=2.09-j*.145
 sweep([[(i*(w-.184*k),3.87+(j+k)*.159,l*(d-.165*k)) for i,l in [(-1,1),(1,1),(1,-1),(-1,-1)]] for k in [0,1.2]],tint(copper,random.uniform(.86,1.1)))
for i in [-1,1]:
 for j in [-1,1]:beam((i*2.45,3.89,j*2.11),(i*.81,5.53,j*.62),.113,.108,0x224a4c)
board(0,5.02,0,1.68,1.99,1.68,wood)
for y in [5.24,6.85,7.94]:
 board(0,y,0,1.98,.129,1.98,dark)
 board(0,y+.12,0,1.89,.073,1.89,gold)
for side in [-1,1]:
 for i in [-1,1]:
  board(i*.731,5.25,side*.736,.163,2.69,.164,oak)
  beam((i*.721,7.41,side*.741),(i*.26,7.94,side*.741),.095,.095,oak)
 for radius,z,c in [(.68,.863,trim),(.61,.91,0x192e3d)]:
  sweep([[(radius*cos(a*pi/18),6.136+radius*sin(a*pi/18),Z) for a in range(36)] for Z in [side*z-.036,side*z+.036]],c)
 for i in range(12):
  a=i*pi/6
  beam((.463*sin(a),6.136+.463*cos(a),side*.97),(.552*sin(a),6.136+.552*cos(a),side*.97),.053,.064,trim)
 board(side*.86,5.65,0,.091,.96,.66,0x382d2b)
 for k in range(4):board(side*.91,5.75+k*.198,0,.09,.11,.65,slate)
lathe(0,7.09,0,[(0,.114),(.123,.114),(.15,.526),(.26,.46),(.52,.34),(.63,.29),(.69,.09),(.88,.086)],gold,24)
for i in range(9):
 y=8.1+.205*i
 r=1.48*(1-i/9)**1.6+.09
 lathe(0,y,0,[(0,r),(.075,r-.04),(.27,max(.074,r-.31))],tint(copper,1.04-.021*i),8)
lathe(0,9.74,0,[(0,.12),(.155,.161),(.27,.071),(.87,.04)],gold)
bake('hall',.011)

# Coppice and seasoning shed. Independent log bundles occupy four bays.
start()
for x in [-1.52,-.22]:
 for z in [-1.19,.56]:
  stone(x,0,z,.33,.34,.35)
  board(x,.28,z,.18,1.93,.18,wood)
  for h in [.36,1.85]:board(x,h,z,.207,.082,.213,iron)
  beam((x,1.43,z),(-.87,2.13,z),.132,.138,oak)
  beam((x,1.53,z),(x,2.11,-.34),.126,.131,oak)
 board(x,2.08,-.32,.22,.18,2.58,dark)
for z in [-1.19,.56]:
 board(-.87,2.1,z,1.85,.19,.17,oak)
 board(-.87,2.21,z,.14,.89,.16,wood)
for j in range(8):
 board(-1.57,.32+j*.21,-.32,.08,.186,1.64,tint(ash,random.uniform(.68,1.14)))
for j in range(8):
 board(-1.45+j*.17,.23,-1.21,.157,2,.09,tint(oak,random.uniform(.72,1.12)))
for j in range(5):
 for k in range(3):
  board(-1.24+k*.29,.15+j*.119,-.36+random.uniform(-.13,.13),.265,.108,1.6,tint(0xd89550,random.uniform(.75,1.18)))
for z in [-.56,.21]:
 board(-.92,.07,z,1.19,.1,.18,dark)
# Bent cedar rafters and overlapping, scallop-ended shakes. Split the edge
# shingles to break the courses without stepping beyond the barge boards.
for side in [-1,1]:
 def tilepoint(t,z,h=0):
  return (-.87+side*(1.019*t+h*.77),3.411-1.393*t+.258*t**3+h*.67,z)
 beam(tilepoint(0,-.295),tilepoint(.6,-.295),.106,2.627,dark)
 beam(tilepoint(.6,-.295),tilepoint(1,-.295),.093,2.653,dark)
 for j in range(8):
  for i in range(-1,10):
   a=i+.5*(j%2)
   low=-1.626+.266*max(a,0)
   high=-1.626+.266*min(10,a+1)
   if high-low<.06:continue
   t=j/8
   end=t+.153+random.uniform(-.009,.009)
   mid=(low+high)*.5
   r=(high-low)*.49
   c=tint(0xb8572e,random.uniform(.74,1.22))
   # Point order respects the normal on each pitch.
   outline=[(t,-1),(end-.041,-1),(end-.008,-.68),(end,.03),(end-.01,.68),(end-.04,1),(t,1)]
   if side>0:outline.reverse()
   sweep([[tilepoint(u,mid+k*r,.044+h+(u-t)*.31) for u,k in outline] for h in [0,.029]],c)
 for end in [-1.643,1.06]:
  cord([tilepoint(j/5,end,.082) for j in range(6)],.118,dark)
  cord([tilepoint(j/5,end+.059,.101) for j in range(6)],.037,0xedbe74)
  if end<0:beam((-.87,2.336,end),tilepoint(.526,end),.083,.088,oak)
 board(-.87+side*1.02,2.133,-.292,.128,.126,2.836,wood)
for i in range(12):
 z=-1.729+i*.238
 sweep([[(-.87+sin(a)*.123,3.461+cos(a)*.123,b) for a in [-1.72,-1.13,-.46,0,.46,1.13,1.72]] for b in [z,z+.269]],tint(0x296065,random.uniform(.89,1.07)))
# Carved rising sun over the timber guild sign.
for j in range(-6,7):
 x=-.87+j*.112
 board(x,2.277,.724,.109,1.149-.147*abs(j),.076,tint(0x275459,random.uniform(.83,1.17)))
for j in range(9):
 a=pi*j/8
 beam((-.87+.215*cos(a),2.341+.215*sin(a),.789),(-.87+.384*cos(a),2.341+.384*sin(a),.789),.043,.043,gold)
oval(-.87,2.349,.777,.195,.183,.035,0xffc551,12)
for i in [-1,1]:
 cord([(-.87+i*u,y,1.085) for u,y in [(.69,2.624),(.34,3.018),(-.137,3.665),(-.231,3.786),(-.341,3.816)]],.092,cream)
 oval(-.87+i*.34,3.804,1.087,.073,.068,.061,gold)
# Rope, pins and a plank rack on the west wall.
for i in range(3):
 pts=[(-1.662-i*.018,1.344+(.372+i*.021)*cos(a*pi/10),-.63+(.257+i*.018)*sin(a*pi/10)) for a in range(21)]
 cord(pts,.036,0xe3a953)
beam((-1.573,1.768,-.63),(-1.811,1.786,-.63),.085,.071,iron)
for i in range(4):
 beam((-1.797,.071,.07+i*.101),(-1.657,1.63-i*.207,.18+i*.11),.068,.097,tint(0xe3b468,1-i*.077))
for x in [-1.14,-.62]:board(x,1.96,.83,.036,.45,.035,iron)
board(-.88,1.74,.83,.96,.41,.09,0x225759)
for i in range(3):
 for j in range(3-i):
  x=-1.027+.15*j+.075*i
  beam((x,1.815+i*.125,.881),(x,1.815+i*.125,.912),.114,.086,cream)
barrel(-1.38,.08,1.23)
lathe(-.53,.05,1.28,[(0,.36),(.21,.28),(.54,.257)],wood,11)
for j,c in enumerate([cream,oak,0xd2a464,ash,cream]):
 lathe(-.53,.59,1.28,[(j*.007,.24-j*.046),((j+1)*.007,.24-j*.046)],c,12)
for j in range(22):
 a=random.random()*2*pi
 x,z=-.53+.46*sin(a),1.24+.46*cos(a)
 beam((x,.098,z),(x+random.uniform(-.14,.14),.106,z+random.uniform(-.11,.11)),.026,.052,tint(cream,random.uniform(.64,1.04)))
for z in [.61,1.39]:
 board(.925,.08,z,1.66,.182,.14,wood)
 for x in [.211,1.64]:
  board(x,.08,z,.1,.87,.102,oak)
  board(x,.72,z,.11,.14,.114,iron)
# The stems emerge from the same knotted stools each year.
for x,z in [(.89,-1.48),(1.32,-.894),(.96,-.292)]:
 for j in range(7):
  a=2*pi*j/7+random.random()*.3
  u,v=sin(a),cos(a)
  beam((x+.083*u,.307,z+.083*v),(x+.346*u,.024,z+.346*v),.094,.093,tint(wood,random.uniform(.81,1.21)))
 lathe(x,.015,z,[(0,.224),(.087,.192),(.225,.127),(.332,.149)],wood,11)
 for i in range(3):
  a=i*pi*2/3
  u,v=x+.094*cos(a),z+.094*sin(a)
  lathe(u,.242,v,[(0,.071),(.169,.081)],ash,7)
  lathe(u,.41,v,[(0,.061),(.009,.06)],cream,7)
# Extend the sign trim with brass pegs and true log ends.
for y in [1.759,2.131]:board(-.88,y,.885,1.001,.026,.027,0xdaa344)
for i in range(3):
 for j in range(3-i):
  oval(-1.027+.15*j+.075*i,1.839+i*.109,.927,.063,.061,.029,0xe7b265,8)
for k in [-1,1]:
 board(-.88+k*.472,1.765,.882,.036,.371,.032,0xdaa344)
 for j in [1.81,2.093]:oval(-.88+k*.472,j,.91,.027,.027,.019,cream,7)
bake('wood',.01)

start()
for i in range(3):
 x,y=.451,.39+i*.272
 a,b=.18+random.uniform(-.1,.067),1.8+random.uniform(-.06,.08)
 def pole(f,t,r,c):
  sweep([[(x+r*cos(j*pi/5),y+r*sin(j*pi/5),z) for j in range(10)] for z in [f,t]],c)
 pole(a,b,.129,tint(wood,1+i*.12))
 for j in range(7):
  t=j*2*pi/7+i*.36
  def rind(z,q):return (x+sin(q)*.128,y+cos(q)*.128,z)
  cord([rind(a+.017,t),rind(.962,t+.131),rind(b-.02,t-.113)],.009,tint(0x936039,random.uniform(.74,1.11)))
 for sign,end in [(-1,a),(1,b)]:
  for k,c in enumerate([0xe5b477,0xa05c2d,0xf5c580,0xc38345]):
   pole(end+sign*.01*k,end+sign*.01*(k+1),.111-k*.026,c)
 for z in [.57,1.31]:
  for j in range(3):pole(z+j*.022,z+j*.022+.021,.143,[0xd3a05a,0xe7b873,0xb98144][j])
bake('bundle',.002)

# Three independent hazel stools. The billowing crowns are hundreds of
# folded leaf blades on branching sprays, rooted at each local origin.
for tree,(height,leaf) in enumerate([(4.76,0x8ea731),(3.726,0x558536),(2.871,0xb3b739)]):
 start()
 random.seed(723+tree)
 def blade(a,base,girth,length,rise,c):
  x,y,z=base
  def pt(f,w,h):
   return (x+length*f*sin(a)+girth*w*cos(a),y+h*girth+rise*f,z+length*f*cos(a)-girth*w*sin(a))
  root=pt(0,0,0);tip=pt(1,0,-.199)
  spine=pt(.46,0,.3)
  for s in [-1,1]:
   side=pt(.42,s,-.12)
   k=len(vs)
   vs.extend([root,side,tip,spine])
   face([k,k+1,k+3],tint(c,1+.066*s))
   face([k+1,k+2,k+3],tint(c,1+.114*s))
 for i in range(3):
  a=i*pi*2/3
  reach=random.uniform(.19,.346)
  Y=height*[1,.831,.746][(i+tree)%3]
  def trunk(f):
   return (.094*cos(a)+reach*sin(a)*f+.086*sin(f*7)*f,.372+(Y-.372)*f,.094*sin(a)+reach*cos(a)*f+.06*sin(f*6+a)*f)
  sweep([[(x+.068*(1-.94*f)*sin(k*2*pi/7),y,z+.068*(1-.94*f)*cos(k*2*pi/7)) for k in range(7)] for f in [0,.145,.36,.622,.87,1] for x,y,z in [trunk(f)]],tint(0x947350,.9+.126*i))
  for j in range(9):
   f=.274+j*.081
   u,y,v=trunk(f)
   az=a+j*2.399+random.random()*.21
   length=(.395+.12*sin(j*pi/7))*(1-f*.64)
   for fork in [-1,1]:
    d=az+fork*.343
    mid=(u+sin(az)*length*.46,y+.131,v+cos(az)*length*.46)
    sprig=(u+sin(d)*length,y+.263+random.random()*.183,v+cos(d)*length)
    if fork==1:beam((u,y,v),mid,.032,.033,0x765439)
    beam(mid,sprig,.017,.018,0x886344)
    color=tint(leaf,random.uniform(.72,1.15)*(.63+f*.53))
    for n in range(5):
     t=.31+.171*n
     startpoint=tuple(k+t*(b-k) for k,b in zip(mid,sprig))
     for sign in [-1,1]:
      phi=d+sign*random.uniform(.56,1.73)
      blade(phi,startpoint,random.uniform(.049,.104),random.uniform(.168,.313),random.uniform(-.124,.179),tint(color,random.uniform(.78,1.26)))
    blade(d,sprig,.089,.314,.152,tint(color,1.168))
 bake('grove'+(str(tree) if tree else ''),0)


# Valley limestone. The break follows mortar joints. Separate courses let
# the renderer dislodge whole stones without clipping triangles in half.
def limestone(x,y,z,w,h,d,accent=0):
    col=random.choice([0xa49983,0x978e82,0xb1a48d,0x978775,0x8e8882,0x8d8475])
    def ring(t):
        return [(x+u*w+random.uniform(-.014,.014),y+t*h+random.uniform(-.008,.008),z+v*d+random.uniform(-.012,.012))
                for u,v in [(-.5,.39),(-.42,.5),(.43,.5),(.5,.43),(.5,-.42),(.43,-.5),(-.42,-.5),(-.5,-.41)]]
    sweep([ring(0),ring(1)],accent or col)
for hp in range(4):
    start()
    # Use the same ashlar bonds in every condition.
    for j in range(10):
        n=[8,9,7,9,8][j%5]
        w=6/n
        for k in range(n):
            x=(k+.5)*w-3
            threshold=0 if abs(x)>1.67+j*.083 else 1 if j<=3+(k%3) else 2 if j<8 or abs(x-.18)>(j-7)*.58 else 3
            if threshold==hp:
                limestone(x,j*.288,0,w-.009,.284,1.06-j*.017,0x6f6966 if j==0 else 0)
    if hp==3:
        for k in range(9):
            limestone((k-4)*.667,2.88,0,.66,.164,1.04,0xcbbda2)
        for k in [-2,-1,0,1,2]:
            x=k*1.27
            limestone(x,3.05,0,.74,.41,.912)
            limestone(x,3.46,0,.79,.121,.993,0xc4af91)
    bake("ashlar"+str(hp),.012)

start()
for k in range(39):
    a=k*2.39
    x=sin(a)*(1.41+.42*random.random())
    z=cos(a)*random.uniform(.13,.92)
    limestone(x,.022,z,.14+random.random()*.28,.05+.041*x*x,.16+random.random()*.201)
bake("rubble",.012)

# Gate piers and an arch laid in radial stone courses.
start()
for side in [-1,1]:
    x=side*2.44
    for j in range(15):
        y=j*.31
        if j%2==0:
            limestone(x,y,0,1.11,.303,1.54)
        else:
            for sign in [-1,1]:
                limestone(x+.278*sign,y,0,.545,.301,1.54)
        if j in [0,1,9,13]:
            limestone(x,y,0,1.17,.307,1.67,0x77695d)
    for z in [-1,1]:
        for j in range(8):
            limestone(x,j*.309,z*.84,.58,.3,.44-.019*j)
        limestone(x,2.49,z*.79,.72,.16,.56,0xc7b393)
        board(x,3.013,z*.79,.104,.754,.071,0x362526)
        board(x,3.232,z*.79,.334,.113,.074,dark)
for j in range(16):
    def archstone(a,r,z):
        return (r*cos(a),2.56+sin(a)*r*.66,z)
    a=j*pi/16+.002
    b=(j+1)*pi/16-.002
    sweep([[archstone(a,1.81,z),archstone(a,2.32,z),archstone(b,2.32,z),archstone(b,1.81,z)]
         for z in [-.834,.834]],0xc2b396 if j%2 else 0xd2bf99)
# The back of the arch leaves the original two swinging oak leaves visible.
for j in range(10):
    x=(j-4.5)*.38
    y=2.59+1.30*math.sqrt(max(0,1-(x/1.91)**2))
    limestone(x,y,0,.378,4.65-y,1.41)
for k in range(10):
    limestone((k-4.5)*.6,4.66,0,.593,.222,1.98,0xceb999)
    for z in [-.79,.79]:
        limestone((k-4.5)*.6,4.38,z,.24,.32,.34,0x75685a)
for sign in [-1,1]:
    z=sign*1.05
    board(0,3.63,z,1.02,1.062,.072,red)
    for side in [-1,1]:
        beam((side*.446,4.03,z+sign*.06),(0,3.75,z+sign*.06),.07,.066,gold)
        board(.45*side,3.64,z+sign*.06,.054,1.05,.044,gold)
    beam((-.69,4.67,z),(.69,4.67,z),.11,.111,wood)
bake("stonegate",.01)
for hp in [1,2,3]:
    start()
    for k in [-3,-2,-1,0,1,2,3]:
        if [1,2,3,3,2,3,1][k+3]!=hp:continue
        for z in [-.621,.621]:
            limestone(k*.881,4.89,z,.565,.54,.566)
            limestone(k*.881,5.43,z,.634,.123,.671,0xc3b192)
    bake("crest"+str(hp),.01)

# A cut block is carried on a short leather sling.
start()
limestone(0,.855,.426,.552,.246,.298,0xb0a48d)
for x in [-.143,.143]:
    board(x,.842,.426,.045,.271,.312,wood)
    board(x,.914,.587,.047,.065,.026,0xcf9c45)
bake("cutstone",.012)
start()
for j in range(2): limestone((j-.5)*.33,.021,0,.318,.293,.416)
limestone(0,.318,0,.513,.182,.372)
bake("stockstone",.009)

# Quarry, lifting frame and treadwheel. Origin of the wheel lies on its axle.
start()
for k in range(20):
    a=k*2.39
    x=cos(a)*1.74;z=sin(a)*1.66
    limestone(x,.016,z,random.uniform(.41,.82),random.uniform(.12,.44),random.uniform(.35,.7))
for j in range(6):
    for i in range(6):
        x=-1.55+i*.62
        h=.277*j
        limestone(x,h,-1.48+.28*sin(i*.8),.618,.293,1.42-.136*j)
for k in range(8):
    x=-1.43+.402*k
    limestone(x,1.685,-1.42,.375,.25+.22*cos(k*2),.56)
for x in [-1.25,.32]:
    for k in [-1,1]:
        board(x,.281,k*.677,.216,3.04,.203,wood)
        beam((x,.39,k*.881),(x,3.47,0),.184,.189,oak)
        for y in [.38,2.81]:
            board(x,y,k*.677,.254,.156,.264,iron)
    board(x,3.19,0,.27,.239,1.816,wood)
    board(x,1.644,0,.28,.264,1.78,wood)
    beam((x,3.43,0),(x,4.26,-.28),.216,.23,wood)
beam((-1.62,1.78,0),(.61,1.78,0),.21,.218,iron)
beam((-1.69,3.36,0),(1.52,4.09,0),.229,.243,oak)
beam((.31,2.66,0),(1.344,4.02,0),.156,.161,wood)
beam((-.467,3.26,0),(-.467,4.61,0),.205,.215,wood)
for z in [-.084,.084]:
    beam((-.47,4.53,z),(1.43,4.15,z),.031,.03,cream)
    beam((-.47,4.53,z),(-1.61,3.43,z),.031,.03,cream)
    beam((1.337,4.06,z),(1.337,3.91,z),.223,.114,iron)
for j in range(9):
    board(-1.473,.37+j*.32,.76,.55,.075,.125,ash)
for side in [-1,1]:
    board(-1.47+side*.25,.08,.74,.081,3.18,.112,oak)
for i in range(16):
    x=1.097+.547*sin(i*1.91)
    z=.667+.821*cos(i*1.91)
    limestone(x,.079,z,.24,.18+random.random()*.205,.24)
for i in range(3):
    limestone(-.075,.064+i*.303,1.386,.859,.284,.579)
barrel(-.991,.04,1.41)
bake("quarry",.011)
start()
for j in range(24):
    a=j*pi/12
    b=a+pi/12
    def rim(x,a,r):
        return (x,sin(a)*r,cos(a)*r)
    beam(rim(-.495,a,1.09),rim(.495,a,1.09),.208,.096,tint(oak,random.uniform(.78,1.28)))
    for side in [-1,1]:
        beam(rim(side*.475,a,1.12),rim(side*.475,b,1.12),.144,.122,wood)
        if j%3==0:
            beam((side*.475,0,0),rim(side*.475,a,1.097),.116,.104,ash)
            beam(rim(side*.475,a,1.145),rim(side*.475,b,1.145),.162,.132,iron)
bake("wheel",.008)

# Corner posts share a narrow footing. The wider lookout overhangs above head height.
def facet(a,r,y,u=0):
    return (r*sin(a)+u*cos(a),y,r*cos(a)-u*sin(a))
def voussoir(a,w,y,h,r,d,c):
    sweep([[facet(a+k*w,r+dr,yy) for k,dr in
            [(-.5,-d),(-.5,0),(.5,0),(.5,-d)]] for yy in (y,y+h)],c)
def band(y,h,r,c,n=10):
    lathe(0,y,0,[(0,r),(h,r)],c,n)
def drum(count):
    for j in range(count):
        for k in range(7):
            a=(k+.5*(j%2))*2*pi/7
            voussoir(a,.888,j*.335,.331,.708+random.uniform(-.009,.008),.34,
               random.choice([0x8a8279,0xab977f,0x918574,0xb6a596,0x988d7c]))
        band(j*.335,.335,.62,0x66594f,7)
    band(0,.18,.73,0x796f63)
    band(count*.335-.126,.131,.767,0xc1ae90)
for count in [8,12,17]:
    start()
    drum(count)
    bake('watch'+str(count),.009)

start()
# A timber gallery with diagonal braces, visible roof rafters, and fish-scale slates.
band(0,.19,.78,dark,8)
band(.42,.12,1.128,oak,8)
band(.527,.08,1.139,dark,8)
band(1.66,.138,1.144,dark,8)
for k in range(8):
    a=k*pi/4
    b=a+pi/8
    beam(facet(a,.63,.04),facet(a,1.081,.45),.14,.13,wood)
    beam(facet(a,1.018,.52),facet(a,1.018,1.78),.131,.134,wood)
    beam(facet(a,.85,1.7),facet(a,1.39,1.78),.117,.124,oak)
    beam(facet(a,1.019,.994),facet(a+pi/4,1.019,.994),.127,.105,dark)
    for j in range(5):
        u=(j-2)*.138
        beam(facet(b,.932,.587,u),facet(b,.932,1.006,u),.13,.09,tint(oak,random.uniform(.81,1.26)))
    for sign in [-1,1]:
        beam(facet(b,.965,1.4,.33*sign),facet(b,.965,1.713,.084*sign),.093,.086,ash)
# Curved eaves and lead flashings.
def roof_radius(t):
    return 1.396*(1-t)+.085-.39*sin(t*pi)
lathe(0,1.738,0,[(0,1.417)]+[(.048+1.736*j/7,roof_radius(j/7)-.016) for j in range(8)],dark,8)
for k in range(8):
    a=k*pi/4
    def tile(t,u,dy):
        r=roof_radius(t)
        return facet(a+pi/8,r*.92388,1.78+t*1.736+dy,u*r*.382683)
    for j in range(7):
        n=max(1,5-j)
        for i in range(n):
            l=-1+2*i/n
            r=-1+2*(i+1)/n
            p=j/7
            q=min(1,p+.169)
            sweep([[tile(p,l,h+.043),tile(p,r,h+.043),tile(q,r,h),tile(q,l,h)] for h in (0,.061)],
                 tint(0x306477,random.uniform(.76,1.31)))
        beam(tile(j/7,1,.114),tile((j+1)/7,1,.114),.067,.077,0x284554)
lathe(0,3.435,0,[(0,.16),(.138,.143),(.243,.048),(.433,.045),(.492,.113),(.57,.087),(.65,.008)],gold,8)
bake('watchwood',.009)

start()
# Stepped stone corbels carry a crenellated parapet and recessed deck.
for k in range(10):
    a=k*pi/5
    for i in range(3):
        voussoir(a,.265+i*.072,.128*i,.127,.833+i*.127,.32,0x998776)
    voussoir(a,.623,.39,.222,1.176,.438,tint(0xb8a589,random.uniform(.89,1.12)))
    voussoir(a,.623,.616,.282,1.122,.341,tint(0x92897f,random.uniform(.88,1.17)))
    voussoir(a,.622,.897,.098,1.147,.377,0xd3bb99)
    if k%2==0:
        voussoir(a,.612,1.0,.417,1.139,.39,0x9a8c7b)
        voussoir(a,.649,1.419,.127,1.188,.478,0xc7ae91)
    if k%2==1:
        beam(facet(a,1.09,.55),facet(a,1.192,.55),.134,.153,dark)
band(0,.499,.735,0x857568)
band(.431,.225,.86,0x756456)
for k in range(-3,4):
    board(k*.195,.655,0,.182,.041,2*math.sqrt(.599-(.195*k)**2),tint(wood,random.uniform(.81,1.27)))
lathe(0,.692,0,[(0,.139),(.19,.116),(.244,.058),(2.215,.036)],wood,8)
lathe(0,2.83,0,[(0,.057),(.075,.101),(.163,.06),(.267,.008)],gold,8)
bake('watchstone',.01)

# The charter house. Coordinates relative to the counter, facing downstream.
def sack(x,y,z,c):
    form([(y,x,z,.21,.19),(y+.13,x,z,.276,.249),(y+.31,x-.025,z,.274,.245),
          (y+.476,x-.049,z,.197,.19),(y+.52,x-.021,z,.092,.078),(y+.63,x,z,.141,.113)],c,11)
    lathe(x-.021,y+.498,z,[(0,.115),(.054,.102)],wood)
def crate(x,y,z):
    for k in range(4):
        board(x,y+k*.146,z,.668,.132,.657,tint(oak,.87+k*.073))
    for side in [-1,1]:
        for end in [-1,1]:
            board(x+side*.303,y,z+end*.306,.099,.608,.101,wood)
        beam((x-.24,y+.07,z+.349*side),(x+.24,y+.522,z+.349*side),.087,.044,ash)
    for k in range(5):
        board(x+(k-2)*.135,y+.584,z,.131,.044,.661,tint(ash,random.uniform(.82,1.1)))
start()
# Recessed timber office with a boarded rear and glazed window.
for j in range(9):
    board((j-4)*.46,.152,-.805,.455,.142,2.55,tint(wood,random.uniform(.86,1.19)))
for k in range(18):
    board((k-8.5)*.222,.23,-1.986,.213,2.521,.142,tint(0x92542f,random.uniform(.79,1.11)))
for k in [-1,1]:
    window(k*1.039,1.075,-1.845)
    for j in range(9):
        board(k*1.94,.27,-1.86+j*.28,.137,1.33,.274,tint(oak,random.uniform(.7,.98)))
    board(k*1.94,1.58,-.74,.221,.113,2.53,wood)
    for z in [-1.98,1.027]:
        x=k*1.924
        for j in range(2):limestone(x,.09+j*.294,z,.49-.068*j,.29,.487-.056*j)
        board(x,.624,z,.22,2.29,.225,wood)
        for y in [.68,2.42,2.73]:board(x,y,z,.286,.115,.291,iron)
        beam((x,2.081,z),(1.183*k,2.8,z),.15,.172,oak)
        beam((x,2.101,z),(x,2.828,z+(.72 if z<0 else -.72)),.123,.136,oak)
    board(k*1.963,2.779,-.47,.263,.21,3.98,dark)
    beam((k*1.93,2.903,1.296),(0,4.406,1.296),.142,.162,wood)
    beam((k*1.47,2.894,1.234),(0,3.95,1.234),.119,.138,oak)
    for j in range(3):
        board(k*(j+1)*.415,2.939,1.084,.106,1.41-(j+1)*.299,.182,dark)
    # Two narrow, swallow-tailed banners, dyed in the guild colors.
    x=k*1.387
    beam((x-.312,2.711,1.492),(x+.312,2.711,1.492),.056,.068,gold)
    for j in range(9):
        u=(j-4)*.054
        base=1.936-abs(u)*.81
        board(x+u,base,1.496+.021*cos(j*1.46),.054,2.725-base,.032,red if 0<j<8 else gold)
    for sign in [-1,1]:
        beam((x,2.117,1.551),(x+.158*sign,2.322,1.551),.05,.047,0xffce69)
for z in [-1.98,1.083]:
    board(0,2.724,z,4.336,.235,.266,wood)
    board(0,2.775,z+.139,4.362,.05,.051,ash)
    board(0,2.927,z,.181,1.46,.211,wood)
roof(0,2.764,-.452,2.38,1.664,4.045,0x226777)
for sign in [-1,1]:
    beam((sign*2.476,2.93,1.666),(0,4.613,1.666),.145,.128,dark)
    beam((sign*2.369,2.894,1.682),(0,4.519,1.682),.053,.149,gold)
# A gold sheaf carved into a shield over the trade window.
for j in range(13):
    x=(j-6)*.062
    y=2.49+.58*abs(x)
    board(x,y,1.725,.063,3.626-y,.123,gold if j in [0,12] else 0x274758)
board(0,3.588,1.744,.827,.072,.13,gold)
for k in [-1,0,1]:
    beam((0,2.76,1.811),(.187*k,3.216,1.811),.037,.043,gold)
    for i in range(4):
        oval(k*(.149+i*.023),3.154+.079*i,.0+1.817,.052,.072,.033,0xffcf64,7)
# Counter, iron-strapped drawers, ledger, pen and coin trays.
for k in range(14):
    x=(k-6.5)*.224
    board(x,.087,0,.217,1.018,.497,tint(0x9b572c,random.uniform(.79,1.16)))
for k in [-1,1]:
    board(0,.241,k*.268,3.306,.129,.096,dark)
    for x in [-1.449,-.616,.616,1.449]:
        board(x,.264,k*.303,.112,.81,.058,iron)
        for y in [.369,.933]:oval(x,y,k*.344,.028,.027,.027,gold,6)
board(0,1.05,0,3.589,.156,.813,wood)
board(0,1.167,.408,3.61,.034,.035,gold)
for k in [-1,1]:
    board(.531+k*.155,1.211,.034,.302,.046,.414,red)
    board(.531+k*.149,1.255,.034,.286,.024,.38,cream)
    for i in range(6):board(.531+k*.151,1.279,-.091+i*.041,.181,.009,.009,wood)
lathe(.979,1.207,-.073,[(0,.083),(.088,.078),(.121,.049)],0x24425c)
beam((.979,1.26,-.073),(1.116,1.652,-.121),.015,.017,cream)
for i in range(6):
    beam((1.042+i*.011,1.451+i*.034,-.104),(1.128+i*.006,1.561+i*.027,-.107),.041,.014,cream)
for j in range(4):
    lathe(1.302+.095*(j%2),1.209,.12+.137*(j//2),[(0,.055),(.038*j+.035,.054)],gold,10)
barrel(-1.356,.151,.882)
sack(-.847,.141,.821,0xc99355)
crate(1.202,.147,.829)
sack(1.292,.774,.862,0xd5ab76)
crate(-1.334,.262,-1.312)
crate(1.342,.261,-.987)
# Scale pedestal and suspended balance. Moving arm and pans are separate parts.
lathe(-.942,1.211,.093,[(0,.18),(.041,.193),(.074,.088),(.13,.042),(.762,.029),(.83,.062),(.888,.009)],gold,11)
# Shallow fan of cobbles set flush with the end of the deck.
for j in range(10):
    n=9 if j%2 else 8
    w=3.88/n
    for i in range(n):
        x=(i-(n-1)*.5)*w
        limestone(x,.084,.077+.312*j,w-.016,.112,.306,random.choice([0x92816e,0xaf9c83,0x998c7b,0x968875]))
board(0,.137,1.49,3.89,.049,3.114,0x66594c)
bake("tollhouse",.008)

start()
lathe(0,0,0,[(0,.053),(.028,.089),(.062,.151),(.081,.164),(.091,.172)],gold,12)
for i in range(3):
    a=2*pi*i/3
    beam((.16*sin(a),.081,.16*cos(a)),(0,.415,0),.012,.012,iron)
bake("weighpan",.002)

# Purse of the returning courier, tied at the waist with a brass seal.
start()
form([(y,.196,.177,r,r*.79) for y,r in [(.555,.043),(.592,.097),(.689,.119),(.74,.084),(.78,.054),(.843,.082)]],0x8b4727,11)
for i in range(2):lathe(.196,.764+.021*i,.177,[(0,.072),(.018,.069)],gold,11)
for k in [-1,1]:
    cord([(.19,.787,.215),(.195+k*.06,.748,.259),(.168+k*.046,.667,.276)],.013,cream)
oval(.19,.679,.274,.052,.053,.017,gold,10)
oval(.19,.679,.291,.029,.034,.011,0xe34d22,8)
bake("purse",.002)

# Charter clerk in a plum tunic and reading spectacles.
start()
tunic(1,0x673153,0xd4976c)
portrait(1,0xd4976c,0xb4a291)
for k in [-1,1]:
    for j in range(12):
        a=j*pi/6
        def lens(t):
            return (k*.068+.054*sin(t),1.322+.042*cos(t),.189)
        beam(lens(a),lens(a+pi/6),.007,.008,gold)
    beam((.118*k,1.33,.184),(.178*k,1.339,.019),.009,.008,iron)
beam((-.021,1.326,.19),(.021,1.326,.19),.008,.008,gold)
bake("tollkeeper",0)

# Charter bridge at local origin (0, 0, -21). Match the courier path in deck().
def camber(z):
    t=(11-z)/22
    return .18*t+1.18*sin(t*pi)
start()
for i in range(55):
    z=10.8-i*.4
    w=random.uniform(3.35,3.469)
    h=camber(z)
    # Taper individual boards at the ends with bevels and narrow caulk joints.
    plank_start=len(vs)
    board(0,h-.18,z,w,.179,.387,tint(0xa67141,random.uniform(.76,1.167)))
    for side in [-1,1]:
        if i%2==0:
            lathe(side*1.073,h-.018,z,[(0,.047),(.033,.038)],iron,6)
        if i%3==0:
            board(side*.773,h-.004,z+.14,.453,.007,.009,0x814625)
    for j in range(plank_start,len(vs)):
        px,py,pz=vs[j]
        vs[j]=(px,py+camber(pz)-h,pz)
# Corded outer beams, turned posts, lattice braces, brass mounting plates.
for k in [-1,1]:
    x=k*1.41
    for j in range(12):
        z=11-j*2
        h=camber(z)
        board(x,h-.36,z,.211,1.504,.218,wood)
        for y in [-.021,.923]:board(x,h+y,z,.242,.093,.254,iron)
        board(x,h+1.11,z,.263,.083,.27,0xbd8740)
        if j%2:
            lathe(x,h+1.189,z,[(0,.147),(.076,.126),(.17,.038)],0x266061,8)
            oval(x,h+1.378,z,.042,.056,.042,gold,7)
        if j==11:continue
        def at(u,y,dx=0):
            return (x+k*dx,camber(z-u)+y,z-u)
        for y,w,d,col in [(-.278,.22,.25,dark),(-.231,.091,.272,oak),(.219,.099,.122,wood),(.999,.115,.131,oak),(1.083,.052,.152,ash)]:
            beam(at(0,y),at(2,y),w,d,col)
        for rise in [-1,1]:
            beam(at(.11,.609+.356*rise,rise*.043),at(1.89,.609-.356*rise,rise*.043),.076,.081,wood)
        for m in [0,1]:
            y=.255+m*.715
            for u in [.097,1.903]:
                beam(at(u,y,.089),at(u,y,.14),.062,.061,0xe09747)
        # Joinery below the bridge follows the crown of each span.
        beam(at(0 if j%2==0 else 2,-1.293),at(2 if j%2==0 else 0,-.317),.177,.179,wood)
        beam(at(0 if j%2==0 else 2,-.984,.021),at(1,-.298,.021),.098,.125,ash)
    for j in range(6):
        z=11-4*j
        h=camber(z)
        board(x+k*.163,h-.354,z,.106,.51,.527,iron)
        for f in [-1,1]:
            oval(x+k*.235,h-.208,z+f*.166,.067,.078,.078,0xce9841,7)
bake("span",.008)
start()
for j in range(8):
    y=-.477-j*.282
    w=.726+j*.042
    if j%2:
        for k in [-1,1]:limestone(0,y,.228*k,w,.276,.448)
    else:limestone(0,y,0,w,.278,.919)
    if j in [1,6]:limestone(0,y-.011,0,w+.093,.109,1.034,0x786858)
limestone(0,-.469,0,.903,.216,1.149,0xbda990)
bake("pier",.011)
start()
lathe(0,1.159,0,[(0,.144),(.083,.127),(.121,.074),(.268,.071),(.326,.187),(.39,.198)],dark,8)
lathe(0,1.538,0,[(0,.171),(.038,.199),(.059,.169)],gold,8)
lathe(0,1.59,0,[(0,.137),(.359,.173)],0xffbb55,8)
for i in range(8):
    a=i*pi/4
    beam(facet(a,.14,1.58),facet(a,.18,1.957),.022,.022,iron)
lathe(0,1.949,0,[(0,.238),(.041,.247),(.061,.231)],gold,8)
lathe(0,2.001,0,[(0,.278),(.064,.198),(.129,.109),(.202,.047)],0x246468,8)
oval(0,2.225,0,.046,.061,.046,gold,8)
bake("lampstand",.004)

# The open trading booth. The ridge is held up by two turned masts.
start()
madder, linen, braid = 0xad3026, 0xffebc7, 0xe5aa4b
jade=0x225350
for side in [-1,1]:
    x=side*1.83
    lathe(x,0,-.26,[(0,.132),(.18,.13),(.26,.088),(3.15,.079),(3.34,.128),(3.46,.122),(3.54,.081),(3.95,.062)],wood,10)
    lathe(x,3.84,-.26,[(0,.1),(.056,.11),(.1,.059),(.19,.118),(.25,.114),(.41,.008)],braid,10)
    for z in [-1.23,1.07]:
        board(x,0,z,.142,2.83,.144,wood)
        for y in [.13,.28,2.12,2.56]:
            board(x,y,z,.183,.064,.18,braid if y>2 else iron)
        beam((x,2.12,z),(x-side*.57,2.79,z),.113,.115,oak)
        beam((x,1.97,z),(x,2.79,-.26),.099,.091,wood)
        beam((x,2.81,z),(x,3.69,-.26),.124,.118,dark)
        beam((x,2.37,z),(x,2.81,z+math.copysign(.529,z)),.097,.091,oak)
    beam((x,2.71,-1.73),(x,2.71,1.65),.124,.12,oak)
    beam((side*1.686,2.19,1.48),(side*1.686,2.74,1.48),.036,.036,iron)
    board(0,2.715,side*1.54-.04,4.24,.126,.108,wood)
cord([(i*.36,3.494+.25*(i/6)**2,-.26) for i in range(-6,7)],.103,wood)

# A continuous double-sided canvas, tensioned between finials. Bias-cut
# scallops follow the folds at both eaves, finished in a saffron binding.
def canvas(u,t,sign):
    x=(u-6.5)*.336
    y=3.842-.25*(1-(x/2.185)**2)*(1-t)-.89*t-.21*sin(pi*t)+.044*cos(2*pi*u)*(.25+t*.75)
    return x,y,-.26+sign*t*(1.91 if sign>0 else 1.46)
def strip(rows,c):
    first=len(vs)
    for a,b in rows:vs.extend([a,b])
    for j in range(first,len(vs)-2,2):
        q=[j,j+1,j+3,j+2]
        face(q if sign>0 else q[::-1],c)
for sign in [-1,1]:
    for i in range(13):
        c=madder if i%2==0 else linen
        for k in range(5):
            strip([(canvas(i+r/8,k/5,sign),canvas(i+r/8,(k+1)/5,sign)) for r in range(9)],c)
        hem=[];trim=[]
        for j in range(9):
            x,y,z=canvas(i+j/8,1,sign)
            drop=.18+.235*sin(pi*j/8)**.65
            hem.append(((x,y,z),(x,y-drop+.042,z+.057*sign)))
            trim.append((hem[-1][1],(x,y-drop,z+.062*sign)))
        strip(hem,c);strip(trim,braid)
        x,y,z=trim[4][1]
        lathe(x,y-.124,z,[(0,.041),(.09,.021),(.112,.035),(.132,.014)],braid,6)
    for u in [0,13]:
        cord([canvas(u,i/6,sign) for i in range(7)],.046,braid)

# Raised decking, fitted cabinet with a glazed pottery shelf, sacks and kegs.
for i in range(12):
    board((i-5.5)*.31,.01,0,.303,.113,3.05,tint(ash,random.uniform(.81,1.08)))
for i in range(14):
    board((i-6.5)*.258,.1,-1.247,.251,1.04,.102,tint(oak,random.uniform(.77,1.21)))
for y in [.29,1.07,1.769]:
    board(0,y,-1.158,3.72,.094,.491,wood)
for i in range(8):
    x=(i-3.5)*.421
    h=1.164
    ceramic=[0xad552f,0x257169,0x345678,0xf0b55b][i%4]
    lathe(x,h,-1.165,[(0,.104),(.086,.163),(.244,.17),(.294,.158),(.367,.086),(.436,.071),(.458,.099),(.49,.098)],ceramic,10)
    lathe(x,h+.221,-1.165,[(0,.174),(.057,.17)],linen,10)
    lathe(x,h+.49,-1.165,[(0,.064),(.066,.074)],wood,8)
for side in [-1,1]:
    for y in [.31,.59,.87]:
        board(side*1.816,y,-.752,.127,.239,.913,oak)
    barrel(side*1.514,.126,-.484)
    sack(side*1.1,.123,-.546,0xc89358)
    sack(side*.53,.123,-.627,0xc8a575)
    for y in [.206,.69]:
        board(0,y,-1.321,3.718,.128,.126,dark)
    beam((side*.026,.246,-1.344),(side*1.767,1.051,-1.344),.108,.082,wood)
# Painted diamond motifs and a brass rail on the counter.
board(0,.106,1.088,3.71,.738,.722,wood)
for i in range(20):
    board((i-9.5)*.193,.13,1.494,.187,.636,.082,tint(jade,random.uniform(.84,1.21)))
for y in [.117,.724]:
    board(0,y,1.526,3.96,.104,.104,oak)
    board(0,y+.029,1.582,3.96,.036,.013,braid)
board(0,.821,1.1,4.054,.119,1.021,ash)
for i in range(5):
    x=(i-2)*.78
    for side in [-1,1]:
        for sy in [-1,1]:
            beam((x+side*.295,.472,1.566),(x,.472+sy*.241,1.566),.042,.025,braid)
        board(x+side*.385,.113,1.56,.072,.692,.094,wood)
    oval(x,.471,1.566,.061,.082,.038,braid,7)
    for side in [-1,1]:
        board(x,.94,1.09+side*.398,.759,.14 if side>0 else .281,.044,oak)
        board(x+side*.365,.94,1.09,.042,.185,.76,ash)
    board(x,.949,1.092,.722,.086,.759,dark)
    for j in range(3):
        for k in range(3):
            xx=x+(j-1)*.223+random.uniform(-.017,.017)
            z=1.359-k*.249+random.uniform(-.013,.013)
            y=1.107+k*.066+random.uniform(0,.022)
            if i==4:
                if k:continue
                oval(xx,y+.025,1.066,.106,.134,.328,0xcc7229,8)
                for b in range(3):beam((xx-.041,y+.145,.87+.153*b),(xx+.038,y+.145,.933+.153*b),.023,.026,cream)
            elif i==2:
                lathe(xx,y-.112,z,[(0,.052),(.119,.127),(.201,.11),(.284,.046)],tint(0x99ad41,random.uniform(.82,1.18)),8)
                beam((xx,y+.146,z),(xx+.031,y+.229,z),.016,.018,wood)
            else:
                c=tint([0xde3d23,0xf5a02a,0,0x743963][i],random.uniform(.79,1.18))
                oval(xx,y,z,.116,.119,.117,c,7)
                beam((xx,y+.1,z),(xx-.022,y+.162,z),.019,.02,wood)
                beam((xx-.016,y+.13,z),(xx+.078,y+.165,z+.034),.043,.026,moss)
bake("market",0)

# A removable staff slotted into the ferrule when the market exports.
start()
lathe(-1.83,4.101,-.26,[(0,.042),(1.683,.033)],wood,10)
for y in [4.575,4.69,5.493,5.616]:
    lathe(-1.83,y,-.26,[(0,.064),(.04,.061)],braid,10)
lathe(-1.83,5.75,-.26,[(0,.064),(.063,.099),(.11,.092),(.2,.039),(.248,.014)],braid,10)
bake("marketstaff",.003)

# Four beds leave two crossing paths. All entrances line up with approach cells.
start()
def quarter(i,x,y,z):
    a=i*pi/2
    return (x*cos(a)-z*sin(a),y,x*sin(a)+z*cos(a))
def stripface(a,b,c,d,color):
    j=len(vs);vs.extend([a,b,c,d]);face([j,j+1,j+2,j+3],color)
def petal(a,b,c,color):
    j=len(vs);vs.extend([a,b,c]);face([j,j+1,j+2],color)
for q in range(4):
    def field(x,y,z):return quarter(q,x,y,z)
    # Ploughed soil with rolled edges. Adjacent rows share their troughs.
    furrows=[]
    for i in range(11):
        lane=[]
        for j in range(12):
            y=random.uniform(.118,.156) if i%2 else random.uniform(.064,.079)
            lane.append(field(.256+i*.147+random.uniform(-.019,.019),y if 0<j<11 and 0<i<10 else -.014,
                              .235+j*.138+random.uniform(-.026,.026)))
        furrows.append(lane)
    for a,b in zip(furrows,furrows[1:]):
        for j in range(11):
            stripface(a[j],a[j+1],b[j+1],b[j],tint(0x734228,random.uniform(.81,1.21)))
    for _ in range(49):
        x,y,z=field(random.uniform(.235,1.726),.106,random.uniform(.253,1.718))
        r=random.uniform(.021,.067)
        lathe(x,y,z,[(0,r),(.048,r*.38)],random.choice([0x8f5233,0x61331d,0x975d3a]),5)
    # A coppiced hazel hurdle bends over and under short stakes.
    for end in range(2):
        def point(u,y,v):return field(u,y,v) if end else field(v,y,u)
        for j in range(6):
            x,y,z=point(.412+.28*j,0,1.818)
            h=random.uniform(.392,.517) if j%5 else .635
            r=.039 if j%5 else .057
            lathe(x,y,z,[(0,r*1.22),(h-.062,r),(h,r*.69)],tint(wood,random.uniform(.85,1.35)),7)
            if not j%5:
                for h in [.421,.46,.501]:
                    lathe(x,h,z,[(0,.067),(.034,.063)],0xc99b5d,8)
        for k in range(6):
            weave=[]
            for j in range(13):
                y=.079+k*.06+.015*sin(j*.76)+.015*cos(j*1.036+k*.23)
                weave.append(point(.35+j*.126,y,1.818+(-1)**k*.057*cos((j*.126-.062)*pi/.28)))
            cord(weave,.048,tint(0xa56a36,random.uniform(.75,1.25)))
    # Cornflowers, poppies and fine green leaves along the corners.
    for i in range(14):
        x=random.uniform(1.28,1.801);z=random.uniform(1.722,1.919)
        if i%2:x,z=z,x
        a=field(x,.031,z)
        b=field(x+random.uniform(-.122,.122),random.uniform(.378,.692),z+random.uniform(-.122,.122))
        beam(a,b,.015,.015,moss)
        for k in range(2):
            t=.271+k*.226
            mid=Vector(a).lerp(Vector(b),t)
            tip=mid+Vector((random.uniform(-.14,.14),.153,random.uniform(-.13,.13)))
            petal(mid,tip,mid+Vector((.046,.025,.03)),0x749033)
        for j in range(4):
            def bloom(t):
                return (b[0]+.063*sin(t),b[1]+.036,b[2]+.063*cos(t))
            petal(b,bloom(j*pi/2-.116),bloom((j+1)*pi/2+.116),0xd23620 if i%3 else 0x5860bb)
        lathe(b[0],b[1],b[2],[(0,.021),(.03,.017)],0xfabd32,5)
bake("farm",0)

# One quadrant of winter wheat. Each culm curves under the seed head.
start()
for row in range(5):
    for j in range(10):
        x=.403+.294*row+random.uniform(-.072,.072)
        z=.341+.146*j+random.uniform(-.061,.061)
        h=random.uniform(.55,.919)
        a=random.uniform(.14,1.34)+random.choice([0,pi])
        lean=random.uniform(-.089,.1)
        dx,dz=lean*cos(a),lean*sin(a)
        straw=random.choice([0xcd9b3b,0xc6a349,0xe5bc56,0xe9b34c])
        kernel=random.choice([0xffce58,0xe9a038,0xf1bb4a,0xffdc6e])
        def stalk(t,r=0,side=0):
            return (x+dx*t*t+r*cos(a)-side*sin(a),.105+h*t,z+dz*t*t+r*sin(a)+side*cos(a))
        for side in [-1,1]:
            stripface(stalk(0,.012*side),stalk(.64,.013*side),stalk(.64,-.013*side),stalk(0,-.012*side),tint(straw,.73))
            stripface(stalk(.64,.013*side),stalk(1.3,.008*side),stalk(1.3,-.008*side),stalk(.64,-.013*side),straw)
            a+=pi*.5
        for k in range(4):
            d=(-1)**k
            t=.163+k*.165+random.uniform(-.03,.03)
            length=random.uniform(.167,.278)
            l=stalk(t+.23,.071*d,.032)
            r=stalk(t+.23,.071*d,-.032)
            color=random.choice([0x9c9b32,0xb19e32,0xc39f39,0x8b8d29])
            petal(stalk(t),l,r,color)
            tip=stalk(t+random.uniform(.19,.41),length*d,.039)
            petal(l,tip,r,tint(color,1.19))
            a+=.89
        for k in range(10):
            side=1 if k%2 else -1
            t=.93+.035*k
            spread=(.033+.017*sin(k*.39))*side
            base=stalk(t)
            center=stalk(t+.063,spread)
            l,r=stalk(t+.042,spread*.46,.027),stalk(t+.042,spread*.46,-.027)
            tip=stalk(t+.131,spread*.86)
            petal(base,l,center,tint(kernel,.82))
            petal(base,center,r,tint(kernel,.94))
            petal(l,tip,center,kernel)
            petal(center,tip,r,tint(kernel,1.089))
            if k%3==0:
                petal(center,stalk(t+.256,spread*1.71),stalk(t+.075,spread,.012),0xffdd8c)
            a+=.348
bake("wheat",0)

# Oakmoot mill. The service apron and lamp face +Z, directly onto the mill cell.
start()
pine=0x27535a
copper=0xc58643
straw=0xffc55a
ivory=0xf7dbab
mortar=0x73675a
def wrap(a,b,y,r,w,d,c):
    beam(facet(a,r,y),facet(b,r,y),w,d,c)
def horizontal(x,y,z,profile,c,n=14):
    sweep([[(x+r*cos(i*2*pi/n),y+r*sin(i*2*pi/n),z+h) for i in range(n)] for h,r in profile],c)
def facade(a,r,y,width,h,d,c):
    beam(facet(a,r,y,-width/2),facet(a,r,y,width/2),h,d,c)
# Five staggered courses and a broad projecting water table.
band(-.1,1.374,1.563,mortar,28)
for j in range(5):
    for k in range(24):
        a=(k+.5*(j%2))*pi/12
        voussoir(a,.257,j*.251,.242,1.779-.026*j+random.uniform(-.016,.016),.21,
                 random.choice([0x9a8876,0x9e8f81,0xbca387,0x948170,0xaf9881,0xa39586]))
band(1.237,.094,1.726,0xd2b591,32)
band(1.329,.068,1.684,0xa08162,32)
lathe(0,1.374,0,[(0,1.594),(1.655,1.33),(1.801,1.303)],ivory,32)
lathe(0,2.902,0,[(0,1.378),(.36,1.36),(2.433,1.19)],0xf5d7a2,24)
for k in range(12):
    a=(k+.5)*pi/6
    beam(facet(a,1.604,1.329),facet(a,1.375,2.896),.111,.116,wood)
    beam(facet(a,1.369,3.017),facet(a,1.215,5.25),.137,.118,dark)
    if k not in [0,11]:
        beam(facet(a,1.541,1.816),facet(a,1.873,2.774),.117,.133,wood)
        beam(facet(a,1.392,2.738),facet(a,1.998,2.738),.14,.156,oak)
    beam(facet(a,1.254,4.91),facet(a,1.702,5.411),.129,.116,wood)
    if k%3:
        beam(facet(a,1.271,4.828),facet(a+pi/6,1.343,3.311),.097,.093,wood)
    else:
        beam(facet(a,1.343,3.311),facet(a+pi/6,1.271,4.828),.097,.093,wood)
for k in range(6):
    a=k*pi/3
    # Framed pairs of lights above the gallery.
    facade(a,1.326,4.25,.692,.958,.143,dark)
    for side in [-1,1]:
        for j in range(3):
            beam(facet(a,1.413,3.968+j*.281,side*.039),facet(a,1.413,3.968+j*.281,side*.266),.229,.044,0xffbb58)
        beam(facet(a,1.388,3.752,side*.327),facet(a,1.388,4.669,side*.327),.067,.084,wood)
    for y in [3.719,4.715]:
        facade(a,1.362,y,.816,.088,.276,oak)
    facade(a,1.344,4.804,.884,.091,.336,pine)
    if k:
        facade(a,1.531,1.968,.484,.753,.129,dark)
        for i in range(3):
            facade(a,1.606,1.714+.234*i,.379,.186,.033,0xffbd56)
        facade(a,1.57,1.544,.635,.118,.236,oak)
# Planked gallery, balusters and diagonal struts.
band(2.822,.123,1.965,dark,32)
for k in range(40):
    a=2*pi*k/40
    b=a+pi/20
    voussoir(a,.151,2.93,.078,1.994,.766,tint(0xa36438,random.uniform(.73,1.2)))
    if k%2==0:
        a1=a+pi/10
        wrap(a,a1,2.885,1.968,.069,.088,copper)
        wrap(a,a1,3.712,1.952,.089,.111,wood)
        wrap(a,a1,3.632,1.949,.031,.063,copper)
        beam(facet(a,1.949,2.955),facet(a1,1.949,3.669),.042,.046,pine)
        beam(facet(a1,1.947,2.955),facet(a,1.947,3.669),.042,.046,pine)
        x,_,z=facet(a,1.941,3)
        lathe(x,2.904,z,[(0,.065),(.209,.065),(.278,.044),(.67,.041),(.708,.068),(.857,.068)],wood,7)
        lathe(x,3.76,z,[(0,.069),(.039,.068),(.092,.008)],straw,7)
for y,r,h,col in [(3.03,1.403,.121,oak),(3.21,1.391,.074,wood),(4.944,1.296,.095,wood),
                  (5.116,1.363,.14,dark),(5.227,1.481,.076,copper),(5.303,1.544,.095,pine)]:
    band(y,h,r,col,28)

# Bell-shaped cap. Staggered scalloped slate courses following the flared eave.
def millRoof(t):
    return 1.824*(1-t)**.674*(1-.128*sin(pi*t*1.58))+.068
lathe(0,5.36,0,[(i*.171,millRoof(i/12)-.057) for i in range(13)],pine,36)
for row in range(12):
    n=[34,34,32,32,30,28,28,26,24,22,18,14][row]
    t=row/12
    for i in range(n):
        a=(i+row*.5)*2*pi/n
        def tile(k,u):
            return facet(a+u*2*pi/n,millRoof(k)+.032*(1-(k-t)*10),
                         5.36+k*2.052-(.063*(1-abs(u)*2) if k==t else 0))
        color=tint(random.choice([0x31576b,0x315f72,0x285864,0x254961]),random.uniform(.81,1.12))
        nextT=min(.996,t+.089)
        for u in [-.491,0]:
            stripface(tile(t,u),tile(t,u+.491),tile(nextT,u+.491),tile(nextT,u),color)
            low=Vector((0,.047,0))
            stripface(tile(t,u),Vector(tile(t,u))-low,Vector(tile(t,u+.491))-low,tile(t,u+.491),tint(color,.76))
# Leading edges and ribs, pierced brass crown with oak-leaf vane.
for i in range(8):
    a=i*pi/4
    cord([facet(a,millRoof(j/24)+.047,5.36+2.052*j/24) for j in range(25)],.05,0x1f434e)
band(5.258,.083,1.888,wood,40)
band(5.335,.044,1.933,copper,40)
lathe(0,7.241,0,[(0,.542),(.087,.47),(.265,.208),(.31,.226),(.37,.121),(.888,.032)],gold,16)
oval(0,7.877,0,.129,.141,.129,straw)
beam((-.521,8.119,0),(.643,8.119,0),.049,.057,copper)
for d in [-1,1]:
    beam((.591,8.119,0),(.419,8.119+d*.123,0),.047,.056,gold)
    for j in range(3):
        beam((-.255-.123*j,8.119,0),(-.379-.123*j,8.119+d*.156,0),.09,.057,gold)
lathe(0,8.097,0,[(0,.076),(.137,.059),(.25,.013)],gold,10)
# Projecting timber windshaft under a pitched eyebrow.
for side in [-1,1]:
    board(side*.424,4.978,1.589,.194,.898,.772,dark)
    beam((side*.69,5.691,1.639),(0,6.159,1.639),.147,1.179,pine)
    beam((side*.704,5.676,2.231),(0,6.161,2.231),.084,.068,gold)
    beam((side*.471,5.101,1.319),(side*.471,5.492,1.913),.105,.099,wood)
board(0,5.16,1.615,.97,.764,.669,wood)
horizontal(0,5.548,1.635,[(0,.323),(.227,.336),(.46,.219),(.628,.193)],iron,20)
# Entry with stone springers, a fanlight, oak planks, bronze hinges and pull.
board(0,.043,1.703,1.172,1.633,.253,dark)
horizontal(0,1.653,1.592,[(0,.614),(.227,.614)],dark,28)
horizontal(0,1.678,1.806,[(0,.47),(.035,.47)],0xffc65b,24)
for k in range(9):
    a=k*pi/8
    beam((0,1.659,1.863),(.523*cos(a),1.659+.523*sin(a),1.863),.036,.047,wood)
for j in range(-4,5):
    board(j*.116,.027,1.847,.111,1.616,.072,tint(0x2d6266,random.uniform(.73,1.26)))
for side in [-1,1]:
    board(side*.581,0,1.806,.144,1.72,.211,wood)
    for k in range(5):
        limestone(side*.719,k*.325,1.622,.231,.317,.385,0xc7ad86)
    for j in range(3):
        y=.247+.597*j
        board(side*.382,y,1.891,.291,.074,.067,iron)
        for k in range(2):
            horizontal(side*(.312+.122*k),y+.038,1.926,[(0,.024),(.013,.02)],gold,7)
board(0,1.612,1.864,1.278,.12,.122,wood)
for i in range(13):
    a=pi*(i+.5)/13
    def archStone(d,r,z):return (r*cos(a+d),1.632+r*sin(a+d),z)
    sweep([[archStone(d,r,z) for d,r in [(-.115,.581),(-.115,.803),(.115,.803),(.115,.581)]] for z in [1.478,1.863]],
          0xe0c598 if i==6 else tint(0xbd9a75,random.uniform(.81,1.19)))
for i in range(12):
    a=i*pi/6
    beam((.296+.083*sin(a),.856+.098*cos(a),1.962),(.296+.083*sin(a+pi/6),.856+.098*cos(a+pi/6),1.962),.029,.028,gold)
horizontal(.296,.959,1.874,[(0,.057),(.113,.046)],copper,10)
beam((-.837,2.268,1.284),(-.837,2.268,1.949),.044,.045,iron)
# Barrel and split logs beside the door. Grain and stone are separate meshes.
barrel(-1.281,0,1.288)
for j in range(3):
    for i in range(3-j):
        x=-1.428+(i-.5*(2-j))*.235
        z=-1.676+random.uniform(-.041,.043)
        horizontal(x,.136+j*.196,z,[(0,.116),(.857,.115)],wood,9)
        horizontal(x,.136+j*.196,z-.009,[(0,.082),(.884,.085)],0xce9654,9)
for j in range(10):
    a=.321+j*.117
    voussoir(a,.112,.027,.119,2.165,.488,tint(oak,random.uniform(.79,1.16)))
    wrap(a-.058,a+.058,.088,2.161,.069,.035,wood)
    if j%3==0:
        x,_,z=facet(a,2.156,0)
        lathe(x,0,z,[(0,.045),(.193,.045),(.243,.027)],wood,6)
bake("mill",0)

# Sailcloth follows a cambered spar. Iron clamps, edging, reef points and
# the leading lath remain visible from both sides of the wheel.
start()
horizontal(0,0,-.141,[(0,.229),(.119,.391),(.289,.405),(.379,.278)],wood,16)
horizontal(0,0,.011,[(0,.412),(.072,.417)],iron,16)
horizontal(0,0,.21,[(0,.315),(.049,.305),(.109,.174)],gold,16)
horizontal(0,0,.32,[(0,.165),(.029,.165),(.097,.122)],pine,8)
for k in range(4):
    def sail(radius,u,z):
        a=k*pi/2
        return (radius*cos(a)-u*sin(a),radius*sin(a)+u*cos(a),z)
    def panel(s,v):
        return sail(.766+2.407*s,(.359+.417*s)*v,.046+.115*v+.09*sin(v*pi)*sin(s*pi))
    beam(sail(.196,0,0),sail(3.262,0,0),.121,.148,dark)
    for r in [.412,.501,.64,3.121]:
        beam(sail(r,0,0),sail(r+.053,0,0),.165,.176,copper if r==.501 else iron)
    for j in range(12):
        s=j/11
        beam(sail(.766+2.407*s,-.121,-.018),sail(.766+2.407*s,.432+.414*s,.088),.052,.063,oak)
    for i in range(11):
        for j in range(6):
            a=i/11;b=(i+1)/11;c=j/6;d=(j+1)/6
            col=0xac3822 if i in (1,9) else 0xe8a145 if i in (0,10) else tint(ivory,1-(i%2)*.061)
            stripface(panel(a,c),panel(b,c),panel(b,d),panel(a,d),col)
        for v in [.28,.995]:
            def seam(t):
                x,y,z=panel(t,v)
                return (x,y,z+.013)
            beam(seam(i/11),seam((i+1)/11),.018 if v<.5 else .039,.025,0xc79660 if v<.5 else dark)
        beam(panel(a,1),sail(.766+2.407*a,.432+.414*a,.088),.021,.025,dark)
    beam(sail(.415,.041,.011),panel(0,1),.036,.034,ash)
    for r in [.253,.667]:
        x,y,z=sail(r,0,.237 if r<.3 else .072)
        horizontal(x,y,z,[(0,.043),(.049,.031)],gold,8)
# Runtime yaw turns local +X into the windshaft axis.
vs[:]=[(z,y,-x) for x,y,z in vs]
bake("millsails",0)
start()
form([(0,0,0,.169,.166),(.08,0,0,.218,.196),(.279,.012,0,.216,.204),
      (.427,.016,.028,.139,.126),(.469,0,.034,.066,.064),(.549,-.009,.046,.115,.102)],0xce9c5e,12)
for y,r,c in [(.156,.224,0x834637),(.212,.224,0x934b32),(.429,.142,wood)]:
    lathe(.008,y,.011,[(0,r),(.026,r-.008)],c,12)
# Crimped cloth gathered around a short knotted cord.
sweep([[(-.009+r*(1+.19*cos(6*a))*sin(a),y+.029*sin(3*a)*k,.046+r*cos(a)) for a in [j*pi/10 for j in range(20)]]
       for y,r,k in [(.473,.063,0),(.566,.121,1),(.559,.095,1),(.496,.046,0)]],0xe4b878)
for j in range(3):
    lathe(0,.448+j*.014,.036,[(0,.102-j*.006),(.014,.099-j*.006)],0x875228,14)
for d in [-1,1]:
    cord([(.01,.464,.128),(.083*d,.487,.151),(.119*d,.454,.172),(.015,.454,.137),(.074*d,.354,.218)],.016,0xe3ac5d)
bake("millgrain",.002)

# Royal blue ties mark the two sacks held back for new arrivals.
start()
lathe(.008,.137,.011,[(0,.229),(.119,.226)],0x1c6070,14)
for y in [.139,.231]:
    lathe(.008,y,.011,[(0,.231),(.022,.232)],0xffc456,14)
for d in [-1,1]:
    beam((.008,.217,.237),(.008+.079*d,.061,.264),.039,.023,0x236e85)
oval(.008,.208,.247,.045,.053,.025,0xeebb4c,8)
bake("milltie",0)

# Oakmoot street light. The hook faces local +X. Two forged curls support
# the iron arm, and the gilded acorn on the post echoes the mill finial.
start()
bronze=0x96582b
copper=0x287071
enamel=0x234557
lathe(0,-.028,0,[(0,.192),(.113,.193),(.146,.158),(.34,.142),(.384,.162),(.425,.154)],0x9c8265,8)
lathe(0,.37,0,[(0,.145),(.047,.153),(.111,.131),(.167,.096),(.44,.084),(.478,.107),(.529,.103),(.555,.073),(2.09,.063),(2.21,.086),(2.28,.061)],enamel,10)
for y,r in [(.469,.149),(.853,.116),(.931,.083),(1.888,.085),(2.47,.077),(2.59,.096)]:
    lathe(0,y,0,[(0,r),(.028,r),(.041,r*.87)],bronze if y<.8 else gold,10)
lathe(0,2.628,0,[(0,.061),(.041,.123),(.087,.126),(.131,.104),(.197,.068),(.233,.016)],gold,10)
lathe(0,2.65,0,[(0,.128),(.037,.141),(.069,.132)],copper,10)
beam((-.134,2.508,0),(.874,2.508,0),.053,.063,enamel)
for x in [-.13,.868]:
    oval(x,2.508,0,.06,.068,.061,gold,8)
for i in range(15):
    def curl(t):
        a=-pi*.5+2*pi*t
        r=.272-.225*t
        return (.363+r*cos(a),2.218+r*sin(a),0)
    beam(curl(i/15),curl((i+1)/15),.029,.04,iron)
beam((0,1.962,0),curl(0),.038,.042,enamel)
beam((0,2.465,0),(.405,2.423,0),.038,.046,enamel)
x=.708
lathe(x,1.514,0,[(0,.011),(.086,.068),(.131,.065),(.188,.199),(.217,.187)],bronze,8)
lathe(x,1.728,0,[(0,.148),(.363,.216)],0xffbb55,8)
for i in range(8):
    a=i*pi/4
    def pane(a,y,r):return (x+r*sin(a),y,r*cos(a))
    beam(pane(a,1.703,.149),pane(a,2.096,.218),.018,.02,enamel)
    for k in [-1,1]:
        beam(pane(a,1.851,.174),pane(a+k*pi/8,1.729,.141),.009,.011,bronze)
lathe(x,2.082,0,[(0,.23),(.036,.24),(.051,.232)],gold,8)
lathe(x,2.124,0,[(0,.276),(.038,.267),(.085,.188),(.153,.122),(.201,.077),(.217,.041)],copper,8)
lathe(x,2.338,0,[(0,.052),(.031,.056),(.055,.026),(.17,.023)],bronze,8)
# Extend only the long shaft so the pendant clears tall workers.
vs=[(x,y+.385 if y>1.1 else y,z) for x,y,z in vs]
bake("streetlamp",.002)

# Sawyer's bent ash frame, tensioning cord and brass pins. Local origin
# is the right grip and +Z points along the work stroke.
start()
for z,sign in [(0,-1),(.636,1)]:
    cord([(0,-.092,z),(0,.081,z+.021*sign),(0,.198,z-.014*sign),(0,.259,z-.026*sign)],.035,oak)
    for y,d in [(-.061,0),(.123,.008)]:
        oval(.002,y,z+d*sign,.025,.018,.018,gold,7)
beam((0,.117,-.027),(0,.117,.663),.033,.039,0xc98542)
beam((0,.245,.026),(0,.245,.61),.011,.01,cream)
beam((0,.235,.307),(0,.126,.375),.013,.015,oak)
beam((0,-.061,0),(0,-.061,.636),.011,.041,0xced7d4)
for i in range(26):
    z=.018+.023*i
    petal((.006,-.079,z),(.006,-.093,z+.014),(.006,-.079,z+.022),iron)
bake("framesaw",.002)

# Outer court. The two end piers and outer posts survive a breach.
# Keep their mesh independent of the centre so it cannot jump on damage.
def boundaryPier(side,gate):
    x=side*2.568
    n=9 if gate else 6
    for j in range(n):
        y=.313*j
        w=.865+.015*(1-j/n)
        d=1.16-j*.032
        if not j%2:
            limestone(x,y,0,w,.309,d,0x716860 if j==0 else 0)
        else:
            for sign in [-1,1]:limestone(x,y,d*.25*sign,w,.309,d*.493)
    limestone(x,.313*n,0,.842,.137,1.124,0xd5be9e)
    limestone(x,.313*n+.138,0,.738,.126,1.043,0x9f8c72)
    if gate:return
    # A cap of weathered blue-green shakes with a copper seam.
    sweep([[(x+r*u,y,v*r*1.31) for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]]
           for y,r in [(2.127,.411),(2.188,.422),(2.347,.226),(2.532,.064)]],0x275969)
    lathe(x,2.48,0,[(0,.082),(.111,.065),(.145,.017)],0xb47c37,8)
    for k in [-1,1]:
        board(x,.622,k*.546,.193,.924,.073,0x614433)
        board(x,1.38,k*.56,.225,.072,.083,iron)
        oval(x,1.444,k*.602,.047,.048,.023,gold,7)

def standingPole(i):
    x=i*.287
    h=random.uniform(2.073,2.316)
    # Irregular hewing. A pale cut face shows only above the bark.
    lean=random.uniform(-.052,.052)
    depth=random.uniform(-.032,.032)
    col=tint(0x8d4a29,random.uniform(.69,1.27))
    radii=[random.uniform(.92,1.061) for j in range(9)]
    def ring(y,r):
        return [(x+sin(j*2*pi/9)*r*radii[j]+lean*y*.352,y,depth+cos(j*2*pi/9)*r*radii[j]) for j in range(9)]
    sweep([ring(.185,.173),ring(.844,.159),ring(h-.1,.15),ring(h,.146)],col)
    sweep([ring(h-.015,.147),ring(h+.157,.083),ring(h+.272,.016)],tint(0xd49559,random.uniform(.81,1.167)))
    for side in [-1,1]:
        for j in range(3):
            xx=x+random.uniform(-.094,.094)
            y=random.uniform(.71,1.39)
            z=side*(.157-abs(xx-x)*.217)+depth
            petal((xx,y,z),(xx+.016,y+random.uniform(.117,.273),z),(xx-.012,y+random.uniform(.194,.46),z),tint(col,.586))
        if i%3==1:
            oval(x,1.08+.15*sin(i),depth+side*.149,.044,.074,.018,tint(col,.56),7)
    if not i%3:
        for y in [1.696,1.76,1.821,1.88]:
            sweep([[(x+sin(a)*.166,y+.023*sin(a+1)+b,.32*cos(a)) for a in [j*pi/6 for j in range(12)]] for b in [0,.042]],0xb88653)

def rail(x,y,z,w):
    board(x,y,z,w,.153,.127,0x532f22)
    board(x,y+.15,z,w,.019,.109,0x9f6940)
    for j in range(-7,8,2):
        if abs(j*.287-x)<w*.49:
            oval(j*.287,y+.081,z*1.326,.038,.038,.018,0x252b32,6)

start()
for k in [-1,1]:
    boundaryPier(k,False)
    for i in [6,7]:
        standingPole(k*i)
        limestone(k*i*.287,.013,0,.289,.36,.602)
    for side in [-1,1]:
        for y in [.476,1.719]:rail(k*1.92,y,.223*side,.704)
bake("wall0",.004)
for i in range(-5,6):limestone(i*.287,.008,0,.287,.366,.611)
bake("wall1",.004)
for i in range(-5,6):standingPole(i)
for side in [-1,1]:
    for y in [.476,1.719]:rail(0,y,.223*side,3.139)
    for sign in [-1,1]:
        beam((sign*1.518,1.708,side*.199),(sign*.597,.625,side*.199),.087,.097,0x714323)
        for dx in [.082,.238]:
            oval(sign*(1.531-dx),1.68-dx*1.15,side*.25,.034,.034,.018,iron,6)
bake("wall2",.004)

# Oakmoot's gatehouse has a hipped gallery roof, half-timbered bays and
# paired dormers carrying the oak badge on both sides of the town wall.
start()
for k in [-1,1]:
    boundaryPier(k,True)
    x=k*2.04
    board(x,0,0,.382,3.456,.754,0x643621)
    for j in [.247,1.069,2.616,3.144]:
        board(x,j,0,.444,.162,.809,0x303136)
        for side in [-1,1]:
            for i in [-1,1]:
                oval(x+i*.113,j+.078,side*.414,.037,.037,.027,0xc28745,7)
    for side in [-1,1]:
        z=side*.44
        beam((x,2.482,z),(k*1.203,3.363,z),.201,.183,0x7e4524)
        beam((x,2.438,z),(x,3.381,side*1.004),.159,.164,dark)
        board(k*2.515,2.881,side*.397,.373,.637,.201,wood)
        beam((k*2.523,2.891,side*.481),(k*2.523,3.437,side*.898),.13,.11,oak)
# Mortised arc under the gallery leaves an uncluttered central span.
for side in [-1,1]:
    def archpoint(j,dz=0):
        a=j*pi/20
        return (1.928*cos(a),2.514+.827*sin(a),side*(.623+dz))
    for j in range(20):
        p,q=archpoint(j),archpoint(j+1)
        beam(p,q,.141,.148,tint(wood,1+.048*(j%3)))
        beam(archpoint(j,.076),archpoint(j+1,.076),.042,.031,0xc99751)
        if j%3==0:oval(p[0],p[1],side*.727,.035,.034,.021,gold,6)
        if p[1]<3.3:
            u,v=sorted([p[0],q[0]])
            board((u+v)/2,max(p[1],q[1]),side*.591,v-u+.006,3.425-max(p[1],q[1]),.129,oak)
# Openwork transom below the arch. Recess the tracery behind its rim.
board(0,2.447,0,3.798,.134,.48,wood)
for j in range(-8,9):
    x=.206*j
    y=.771*math.sqrt(max(0,1-(x/1.916)**2))
    board(x,2.561,0,.043,y,.044,iron)
    if j%2==0:
        for side in [-1,1]:
            beam((x,2.56+y*.14,0),(x+.206*side,2.56+y*.65,0),.034,.031,0xb07134)
            beam((x,2.56+y*.931,0),(x+.206*side,2.56+y*.65,0),.034,.031,0xb07134)
board(0,3.353,0,5.837,.223,1.866,dark)
board(0,3.567,0,5.583,.817,1.531,0xeac598)
for side in [-1,1]:
    z=side*.831
    for y in [3.497,4.302]:
        board(0,y,z,5.882,.153,.199,wood)
        board(0,y+.126,z+side*.101,5.831,.038,.03,0xd39146)
    for j in range(-4,5):
        x=j*.679
        board(x,3.616,z,.111,.711,.162,0x562f24)
        beam((x,3.428,z),(x,3.161,z*.701),.105,.129,0x75442c)
        if abs(j) in [1,3]:
            xx=x+.336*(1 if j>0 else -1)
            board(xx,3.69,z,.445,.519,.097,0x3f2925)
            board(xx,3.736,z+side*.057,.359,.431,.054,0xffba53)
            for k in [-1,1]:
                beam((xx+k*.169,3.732,z+side*.095),(xx-k*.169,4.164,z+side*.095),.039,.034,dark)
            board(xx,3.654,z+side*.03,.523,.066,.267,oak)
        if abs(j)==2:
            beam((x,3.645,z),(x*1.47,4.306,z),.118,.095,wood)
            beam((x,4.306,z),(x*1.47,3.645,z),.118,.095,wood)
    board(0,4.356,side*1.07,5.931,.155,.167,dark)

# Each blue slate has a clipped tail, muted weathering and eased eaves.
def blueTile(at,i,j,n):
    u=i/n
    r=.487/n
    v=j/6
    end=v+.194+random.uniform(-.007,.007)
    pts=[(-1,v),(-1,end-.029),(-.741,end),(.74,end),(1,end-.029),(1,v)]
    sweep([[at(u+t*r,a,.055+(a-v)*.21+h) for t,a in pts] for h in [0,.032]],tint(0x245365,random.uniform(.76,1.316)))
for k in [-1,1]:
    def pitch(x,t,b):
        return (x*(2.011+1.017*t),5.581-1.406*t+.289*t**4+.069*x*x*t+b,k*(1.227*t+b*.339))
    def hip(x,t,b):
        return (k*(2.011+t*1.017+b*.402),5.581-1.406*t+.289*t**4+.069*t+b,x*(.013+t*1.214))
    for at,n in [(pitch,9),(hip,4)]:
        for j in range(6):
            t=j/6
            stripface(at(-1,t,.041),at(-1,t+1/6,.041),at(1,t+1/6,.041),at(1,t,.041),dark)
            for i in range(-n,n):blueTile(at,i+.5,j,n)
    for sign in [-1,1]:
        cord([pitch(sign,i/6,.149) for i in range(7)],.108,0x97502d)
        cord([pitch(sign,i/6,.213) for i in range(7)],.046,0xdba54d)
    lathe(k*2.02,5.48,0,[(0,.084),(.258,.129),(.322,.069),(.441,.074),(.592,.024)],gold,8)
    oval(k*2.02,6.035,0,.091,.132,.093,0xcf7e29,9)
beam((-2.034,5.604,0),(2.034,5.604,0),.202,.202,0x814527)
beam((-2.037,5.725,0),(2.037,5.725,0),.054,.064,gold)

for side in [-1,1]:
    z=side*1.246
    for j in range(-6,7):
        x=j*.137
        board(x,4.407,z,.136,1.492-abs(x)*1.473,.134,tint(0x633425,random.uniform(.84,1.22)))
    for k in [-1,1]:
        beam((0,5.927,z),(k*1.121,4.364,z),.149,.21,dark)
        beam((0,5.927,z*1.077),(k*1.121,4.364,z*1.077),.064,.071,0xe2b061)
        for j in range(6):
            def eave(t,b):
                return (k*(t*1.105+b),5.941-1.687*t+.126*t**5+b)
            x,y=eave(j/6,.023);u,v=eave((j+1)/6,.057)
            beam((x,y,side*.812),(u,v,side*.812),.111,1.204,tint(slate,random.uniform(.83,1.19)))
    for k in [-1,1]:
        beam((0,5.984,side*1.43),(k*1.118,4.396,side*1.43),.083,.059,0xe2b061)
    # Ribbed shield, pointed lower rim, acorn and two oak sprays.
    for b,w,h,c in [(.022,.685,.713,dark),(.071,.641,.676,gold),(.096,.581,.627,0x9f251b)]:
        sweep([[(w*u,4.036+h*v,z+side*(b+t)) for u,v in [(-1,1),(1,1),(.983,.172),(.786,-.383),(.486,-.731),(0,-1.07),(-.486,-.731),(-.786,-.383),(-.983,.172)]] for t in [0,.057]],c)
    for k in [-1,1]:
        for j in range(4):
            x=k*(.163+j*.069);y=3.763+j*.167
            beam((x-k*.077,y-.127,z+side*.166),(x+k*.067,y+.051,z+side*.166),.027,.033,gold)
            oval(x+.058*k,y,z+side*.178,.085,.041,.022,0xffcf6c,6)
            oval(x,y+.049,z+side*.177,.034,.093,.022,0xffcf6c,6)
        for j in [0,1]:
            oval(k*.51,4.566-j*.351,z+side*.161,.024,.027,.016,cream,7)
    oval(0,4.083,z+side*.18,.151,.241,.069,0xfbc85b,10)
    oval(0,4.223,z+side*.19,.187,.091,.088,0xd78a30,11)
    beam((0,4.253,z+side*.194),(.081,4.369,z+side*.194),.046,.047,gold)
    lathe(0,5.979,z,[(0,.093),(.156,.082),(.196,.052),(.294,.023)],gold,9)
    oval(0,6.066,z,.079,.117,.069,0xb9682e,9)
bake("gate",.005)


# Four folding panels share two pivots on each side of the lane.
# The low rail survives the first storm. The upper planks splinter.
for hp in [1,2]:
    for outer in [False,True]:
        start()
        for i in range(4):
            x=.116+i*.231
            h=2.392 if hp==2 else [2.094,2.142,1.864,1.582,1.453,1.111,1.037,1.264][i+4*outer]
            def plank(z):
                return [(x-.113,.036,z),(x+.113,.036,z),(x+.113,h,z),
                        (x+.057,h+(.011 if hp==2 else .187),z),(x+.012,h+.01,z),
                        (x-.071,h+(.008 if hp==2 else .124),z),(x-.113,h-.024,z)]
            sweep([plank(-.068),plank(.068)],tint(0x90502a,random.uniform(.76,1.26)))
            for side in [-1,1]:
                for j in range(3):
                    y=random.uniform(.319,h-.293)
                    u=x+random.uniform(-.066,.064)
                    petal((u,y-.107,side*.069),(u+.014,y+.151,side*.069),(u-.011,y+.209,side*.069),0x582f1e)
        for side in [-1,1]:
            z=side*.081
            if hp==2:
                beam((.093,.405,z),(.818,2.18,z),.117,.034,0x543021)
                for u in [.067,.864]:
                    board(u,.061,z,.083,2.329,.044,wood)
            elif not outer:
                beam((.076,.397,z),(.76,1.46,z),.112,.031,dark)
            for y in ([.277,.966,2.103] if hp==2 else [.277,.854]):
                board(.464,y,z+side*.031,.919,.113,.031,0x272d36)
                for j in range(3):
                    oval(.099+.364*j,y+.055,z+side*.055,.035,.035,.019,0xd69244,6)
                if not outer:
                    for k in [-1,1]:
                        pts=[(.12,y+.055,z+.027*side),(.469,y+.074+k*.114,z+.027*side),(.506,y+.055+k*.162,z+.027*side),(.462,y+.061+k*.209,z+.027*side),(.412,y+.07+k*.172,z+.027*side)]
                        if hp==2 or y<.4:cord(pts,.027,0x2e353d)
            if outer and hp==2:
                x=.689
                oval(x,1.519,z+side*.012,.141,.179,.026,0x302e32,8)
                oval(x,1.559,z+side*.037,.064,.068,.027,gold,8)
                cord([(x+.103*sin(j*pi/8),1.462+.118*cos(j*pi/8),z+side*.067) for j in range(17)],.028,0xe2ac52)
        if not outer:
            for y in [.246,.906,2.052]:
                lathe(.035,y,0,[(0,.083),(.067,.104),(.197,.097),(.244,.073)],iron,8)
                lathe(.035,y+.119,0,[(0,.108),(.046,.108)],0xad7337,8)
        bake(("return" if outer else "leaf")+str(hp),.003)
