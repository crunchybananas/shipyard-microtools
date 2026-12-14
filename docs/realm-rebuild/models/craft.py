"""Bake the village kit with Blender: blender -b -t 4 -P models/craft.py"""
import bpy, math, random, struct, os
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
 for j in range(14):
  z=(j-6.5)*.25
  for k in range(2):
   a=x+random.uniform(-.196,.196);b=random.uniform(.58,1.05)
   beam((a,.1,z),(a+.14,b,z),.048,.051,moss)
   lathe(a+.14,b,z,[(0,.061),(.12,.098),(.32,.014)],random.choice([0xe6a23c,0xe9b851,0xffdc76]),5)
bake('farm',.006)
