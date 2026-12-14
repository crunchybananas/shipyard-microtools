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
 if '--wood-only' in sys.argv and name not in ('wood','bundle','grove'): return
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(vs,[],fs)
 obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
 for c in palette:mesh.materials.append(bpy.data.materials.new(hex(c)))
 for p,i in zip(mesh.polygons,colors):p.material_index=i
 mod=obj.modifiers.new('Worn arrises','BEVEL');mod.width=bevel;mod.segments=1;mod.use_clamp_overlap=False
 mod.limit_method='ANGLE';mod.angle_limit=.36
 obj=bpy.context.evaluated_depsgraph_get().objects[obj.name]
 m=obj.to_mesh();m.calc_loop_triangles()
 with open(root/(name+'.bin'),'wb') as out:
  for tri in m.loop_triangles:
   c=palette[tri.material_index];n=tri.normal
   for i in tri.vertices:
    v=m.vertices[i].co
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
def fortress(gate,hp):
 for side in [-1,1]:
  for j in range(9 if gate else 7):stone(side*2.57,.31*j,0,.84,.306,1.17)
  if gate:
   board(side*2.04,0,0,.41,3.56,.72,wood)
   for j in [.28,2.6,3.22]:board(side*2.04,j,0,.48,.16,.82,iron)
   beam((side*2.06,2.4,0),(side*.94,3.48,0),.25,.34,wood)
 if gate:
  board(0,3.35,0,5.84,.76,1.12,oak)
  for side in [-1,1]:
   for y in [3.35,3.92]:board(0,y,side*.61,6,.17,.19,dark)
   for i in range(-6,7):board(i*.44,3.52,side*.58,.12,.42,.15,wood)
  roof(0,3.97,0,3.04,1.52,2.19,slate)
  for i in [-1,1]:board(i*.52,3.14,1.13,.19,1.28,.12,oak)
  board(0,3.22,1.18,.93,1.13,.12,red)
  for i in [-1,1]:beam((i*.31,3.92,1.26),(0,3.54,1.26),.09,.06,gold)
 else:
  for i in range(-7,8):
   x=i*.287
   if hp==0 and abs(i)<=5:
    if i%2:beam((x,.12,-.4),(x+.13,.09,.62),.17,.15,ash)
    continue
   h=random.uniform(2.11,2.32) if hp==2 or abs(i)>5 else random.uniform(.53,1.27)
   lathe(x,0,0,[(0,.165),(h-.25,.151),(h,.146),(h+.27,.018)],tint(oak,random.uniform(.6,1.11)),9)
   if h>2:stone(x,.01,.05,.29,.38,.57)
  for side in [-1,1]:
   for y in [.51,1.81]:
    if hp==2:board(0,y,side*.19,4.57,.16,.14,wood)
    else:
     for i in [-1,1]:board(i*1.99,y,side*.19,.87,.16,.14,wood)
for hp in range(3):start();fortress(False,hp);bake('wall'+str(hp),.014)
start();fortress(True,2);bake('gate',.017)
for hp in [1,2]:
 start()
 for i in range(9):board(.104+i*.21,0,0,.201,3.32 if hp==2 else 1.1+random.random()*2,.16,tint(oak,random.uniform(.71,1.09)))
 for side in [-1,1]:
  for y in [.36,1.01,2.61] if hp==2 else [.36,.95]:
   board(.95,y,side*.11,1.88,.14,.12,iron)
   for i in range(6):board(.13+i*.31,y+.04,side*.19,.065,.065,.052,gold)
  if hp==2:beam((.11,.48,side*.105),(1.77,2.66,side*.105),.14,.09,dark)
 bake('leaf'+str(hp),.01)
start()
for side in [-1,1]:
 for z in [-1.1,1.1]:
  board(side*1.68,0,z,.14,2.91,.14,wood)
  beam((side*1.68,1.98,z),(side*.92,2.83,z),.12,.12,oak)
 board(0,2.69,side*1.1,4.17,.15,.14,dark)
for j in range(13):
 x=(j-6)*.33;c=cream if j%2 else 0xa82f20
 for k in range(7):
  def awning(i):return (x,3.26-.47*(i/7)**.62+.13*sin(i*.99),-1.54+i*.48)
  beam(awning(k),awning(k+1),.33,.058,c)
 board(x,2.48,1.82,.33,.38,.07,c)
 lathe(x,2.36,1.82,[(0,.033),(.12,.103)],gold,6)
board(0,0,1,3.95,.91,.81,wood)
for i in range(17):board((i-8)*.23,.04,1.42,.22,.85,.1,tint(oak,random.uniform(.7,1.12)))
for i in range(5):
 x=(i-2)*.77
 for j in [-1,1]:
  board(x,.92,1+j*.38,.77,.17,.055,ash)
  board(x+j*.37,.92,1,.068,.17,.77,ash)
 for a in range(12):
  lathe(x+random.uniform(-.29,.29),1.07,1+random.uniform(-.24,.24),[(0,.09),(.11,.12),(.21,.056)],[red,gold,moss,0x683556,0xe8c166][i],7)
barrel(-1.8,0,-.39);barrel(-1.16,0,-.88);barrel(1.83,0,-.29)
bake('market',.012)
start()
for j in [-1,1]:
 for i in range(-2,3):
  board(i,.02,j*1.96,.095,.64,.095,ash)
  board(j*2,.02,i,.096,.63,.098,ash)
 for y in [.18,.44]:
  board(0,y,j*1.96,4.22,.1,.12,oak)
  board(j*2,y,0,.12,.1,4.11,oak)
for i in range(7):
 x=(i-3)*.54
 board(x,.01,0,.53,.12,3.68,0x69422a)
bake('farm',.006)
start()
for i in range(7):
 x=(i-3)*.54
 for j in range(14):
  z=(j-6.5)*.25
  for k in range(2):
   a=x+random.uniform(-.196,.196);b=random.uniform(.58,1.05)
   beam((a,.1,z),(a+.14,b,z),.048,.051,moss)
   lathe(a+.14,b,z,[(0,.061),(.12,.098),(.32,.014)],random.choice([0xe6a23c,0xe9b851,0xffdc76]),5)
bake('wheat',.006)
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
# The grain mill is a battered limewashed tower with a boarded cap and gallery.
start()
lathe(0,0,0,[(0,1.82),(.5,1.76),(4.9,1.18),(5.3,1.21)],0xf5d9a2,24)
for j in range(3):
 for i in range(22):
  a=(i+.5*(j%2))*pi/11
  x,z=sin(a)*1.67,cos(a)*1.67
  beam((x-.236*cos(a),.12+.235*j,z+.236*sin(a)),(x+.236*cos(a),.12+.235*j,z-.236*sin(a)),.22,.34,tint(0x958170,random.uniform(.8,1.1)))
for k in range(14):
 a=k*2*pi/14
 def radial(r,y):return (r*sin(a),y,r*cos(a))
 beam(radial(1.76,.64),radial(1.24,4.96),.114,.11,wood)
 beam(radial(1.54,2.02),radial(2.04,2.79),.118,.116,dark)
 beam(radial(2.03,2.8),radial(2.03,3.5),.085,.095,wood)
 beam(radial(2.03,3.49),(2.03*sin(a+pi/7),3.49,2.03*cos(a+pi/7)),.09,.095,dark)
for y,r in [(.62,1.8),(2.76,2.19),(3.01,1.51),(4.91,1.45),(5.18,1.5)]:
 lathe(0,0,0,[(y,r),(y+.155,r-.01)],wood,28)
for j in range(8):
 r=1.78-j*.19
 lathe(0,5.22+j*.21,0,[(0,r),(.09,r-.08),(.245,r-.27)],tint(slate,1+j*.031),20)
lathe(0,6.8,0,[(0,.26),(.24,.12),(.28,.18),(.55,.025)],gold)
board(0,0,1.76,1.17,2.18,.21,dark)
for j in range(-4,5):board(j*.118,.06,1.91,.115,2.03-.018*j*j,.11,tint(oak,random.uniform(.74,1.15)))
for y in [.34,1.32]:board(-.23,y,1.98,.52,.115,.091,iron)
for k in [-1,1]:board(k*.61,0,1.88,.17,2.22,.22,wood)
window(0,3.31,-1.36)
barrel(-1.21,0,1.65);barrel(-1.79,0,1.03)
for j in range(4):
 for i in range(4-j):
  beam((1.6,.18+.29*j,(i-.5*(3-j))*.32+1.24),(2.4,.18+.29*j,(i-.5*(3-j))*.32+1.24),.274,.275,oak)
bake('mill',.013)
# Tailored outfits with flared tunics, layered hair and stitched leather belts.
def form(profile,c,steps=14):
 sweep([[(x+w*sin(2*pi*j/steps),y,z+d*cos(2*pi*j/steps)) for j in range(steps)] for y,x,z,w,d in profile],c)
for index,(coat,skin,hair) in enumerate([(0x246361,0xe3a578,0x65331e),(0xb64331,0x9b5739,0x30242a),(0x344f89,0xf1b589,0xb45029)]):
 start()
 form([(.51,0,0,.245,.173),(.6,0,0,.26,.18),(.79,0,0,.195,.14),(1.03,0,0,.235,.163),(1.09,0,0,.196,.144),(1.16,0,0,.092,.08)],coat)
 lathe(0,1.08,0,[(0,.1),(.18,.093)],skin)
 form([(.737,0,0,.225,.166),(.814,0,0,.216,.156)],wood)
 board(0,.747,.163,.103,.056,.021,gold)
 board(.18,.62,.094,.125,.155,.127,oak)
 for y in [.87,.95,1.03]:board(0,y,.164,.027,.026,.022,gold)
 form([(1.063,0,0,.17,.144),(1.132,0,0,.149,.144),(1.17,0,0,.118,.118)],gold if index!=2 else red)
 form([(1.17,0,.047,.081,.117),(1.21,0,.015,.144,.158),(1.29,0,.01,.183,.179),(1.43,0,.006,.185,.17),(1.54,0,0,.127,.12)],skin)
 form([(1.2,0,-.1,.153,.105),(1.365,0,-.046,.205,.182),(1.48,0,-.007,.211,.208),(1.57,0,0,.143,.154),(1.62,0,0,.058,.048)],hair)
 for side in [-1,1]:
  lathe(side*.173,1.275,.004,[(0,.016),(.048,.044),(.091,.019)],skin,8)
  lathe(side*.078,1.303,.17,[(0,.014),(.025,.023),(.061,.016)],dark,8)
  beam((side*.047,1.38,.18),(side*.115,1.389,.155),.017,.022,hair)
  lathe(side*.163,1.33,.075,[(0,.021),(.085,.059),(.172,.048)],hair,7)
 lathe(0,1.278,.185,[(0,.018),(.031,.032),(.061,.015)],tint(skin,.89),8)
 if index==0:
  lathe(0,1.45,0,[(0,.351),(.046,.376),(.071,.201),(.19,.161),(.24,.088)],0xd89032,22)
  lathe(0,1.52,0,[(0,.21),(.05,.193)],wood)
 if index==1:
  lathe(0,1.426,0,[(0,.204),(.055,.228),(.165,.171),(.233,.036)],coat,16)
  lathe(0,1.419,0,[(0,.222),(.06,.216)],0x782a20)
 if index==2:
  for j in range(6):lathe(.06*sin(j*1.5),1.02+j*.07,-.171,[(0,.05),(.075,.09),(.124,.061)],hair,8)
  lathe(0,1.411,0,[(0,.21),(.059,.224)],gold)
 bake('person'+str(index),.004)
start()
form([(.095,0,-.016,.084,.08),(.26,0,-.012,.072,.08),(.39,0,.014,.082,.083),(.55,0,0,.109,.111),(.672,0,0,.108,.111)],0x403641)
form([(.016,0,.056,.098,.169),(.075,0,.056,.103,.169),(.114,0,.037,.099,.151),(.155,0,-.015,.083,.099),(.272,0,-.015,.088,.092)],wood)
lathe(0,.233,0,[(0,.091),(.052,.098)],ash)
bake('leg',.005)
start()
form([(.676,0,.07,.048,.06),(.79,0,.022,.067,.062),(.89,0,-.02,.075,.076),(.977,0,-.014,.101,.102),(1.048,0,0,.084,.085),(1.085,0,0,.042,.046)],cream,10)
lathe(0,.692,.053,[(0,.071),(.061,.077)],oak,10)
lathe(0,.55,.087,[(0,.041),(.088,.069),(.146,.052)],0xd79664,10)
bake('arm',.005)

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
roof(-.87,2.11,-.32,1,1.11,2.66,0x986145)
for i in [-1,1]:
 beam((-.87+i*.86,2.44,1.065),(-.87-i*.21,3.61,1.065),.093,.081,cream)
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
for x,z in [(.72,-1.35),(1.46,-.91),(.92,-.36)]:
 lathe(x,.028,z,[(0,.29),(.21,.18),(.39,.165)],wood,9)
 lathe(x,.415,z,[(0,.156),(.013,.153)],ash,9)
bake('wood',.01)

start()
for i in range(3):
 x,y=.451,.39+i*.272
 a,b=.18+random.uniform(-.1,.067),1.8+random.uniform(-.06,.08)
 def pole(f,t,r,c):
  sweep([[(x+r*cos(j*pi/5),y+r*sin(j*pi/5),z) for j in range(10)] for z in [f,t]],c)
 pole(a,b,.131,tint(wood,1+i*.12))
 for sign,end in [(-1,a),(1,b)]:
  for k,c in enumerate([0xe5b477,0xa05c2d,0xf5c580,0xc38345]):
   pole(end+sign*.01*k,end+sign*.01*(k+1),.111-k*.026,c)
 for z in [.57,1.31]:pole(z,z+.049,.143,0xcd9a58)
bake('bundle',.002)

start()
# Multi-stem hazels, with small asymmetric leaf sprays in graduating tones.
for x,z,h in [(.72,-1.35,4.91),(1.46,-.91,3.6),(.92,-.36,2.71)]:
 for i in range(4):
  a=i*pi*.5+random.random()*.4
  X=x+.46*sin(a); Z=z+.45*cos(a)
  Y=h*random.uniform(.72,1)
  beam((x,.12,z),(X,Y,Z),.083,.093,ash)
  for j in range(7):
   f=j/7
   d=a+j*2.4
   y=Y*(.53+.45*f)
   u=X+sin(d)*.41*(1-f);v=Z+cos(d)*.4*(1-f)
   beam((x+(X-x)*y/Y,y-.16,z+(Z-z)*y/Y),(u,y,v),.042,.037,wood)
   r=.49-f*.17
   c=tint([0x547239,0x648937,0x94a533,0xabbb41][j//2],random.uniform(.84,1.15))
   sweep([[(u+sin(d+k*pi*.4)*b*r,y+e*r+random.uniform(-.081,.081),v+cos(d+k*pi*.4)*b*r) for k in range(5)] for e,b in [(-.54,.54),(0,1),(.65,.59),(1.22,.14)]],c)
bake('grove',0)
