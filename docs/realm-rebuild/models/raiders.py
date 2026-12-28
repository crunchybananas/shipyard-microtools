"""Blender -b -t 4 -P models/raiders.py

The Iron Flock. Y up, positive Z forward. Shoulder pivots are 1.06 above
the sole. The shield, axe and leader's standard animate independently.
"""
import bpy
from math import cos, sin, pi
from mathutils import Vector
from pathlib import Path
import struct
import sys

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root))
sys.dont_write_bytecode = True
from packing import pack_mesh

vertices, polys, colors = [], [], []
black, steel, edge, bone = 0x191B28, 0x465574, 0xA7B4C1, 0xFFF1CD
cord, hide, brass, lining = 0xBA7031, 0x60332B, 0xE2A95B, 0xAC2438


def form(rings, color):
    """Bridge equally spaced ring vertices in order."""
    n = len(rings[0])
    first = len(vertices)
    k = first
    vertices.extend(rings[0])
    polys.append(list(reversed(range(k, k+n))))
    for ring in rings[1:]:
        vertices.extend(ring)
        for i in range(n):
            j = (i+1) % n
            polys.append([k+i, k+j, k+n+j, k+n+i])
        k += n
    polys.append(list(range(k, k+n)))
    colors.extend([color] * ((len(rings)-1)*n+2))


def section(levels, color, n=10):
    form([[(x+w*sin(i*2*pi/n), y, z+d*cos(i*2*pi/n)) for i in range(n)]
          for x,y,z,w,d in levels], color)


def rod(a, b, width, color, n=6, tip=None):
    direction = (Vector(b) - Vector(a)).normalized()
    u = direction.orthogonal().normalized()
    v = direction.cross(u)
    form([[Vector(p)+r*(u*cos(i*2*pi/n)+v*sin(i*2*pi/n)) for i in range(n)]
          for p,r in [(a,width),(b,tip if tip is not None else width)]], color)


def bake(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], polys)
    mesh.calc_loop_triangles()
    data = bytearray()
    for triangle in mesh.loop_triangles:
        color = colors[triangle.polygon_index]
        normal = [round(k*127) for k in triangle.normal]
        for i in triangle.vertices:
            pos = [round(k*2048) for k in mesh.vertices[i].co]
            data.extend(struct.pack('<hhhbbbBBB', *pos, *normal,
                                    color >> 16, color >> 8 & 255, color & 255))
    print(name, len(mesh.loop_triangles))
    (root/(name+'.bin')).write_bytes(pack_mesh(data))
    bpy.data.meshes.remove(mesh)
    vertices.clear()
    polys.clear()
    colors.clear()


# Fur-lined lamellar skirt, cinched cuirass, knee-length pleated travelling cape.
section([(0,.427,0,.296,.218),(0,.75,0,.215,.16),(0,1.04,0,.308,.205),
         (0,1.19,0,.228,.161)], black)
for i in range(3):
    y = .412+i*.085
    w = .311-.022*i
    section([(0,y,0,w,.226-.015*i),(0,y+.092,0,w-.039,.202-.015*i)],
            [lining,steel,0x353D55][i],12)
section([(0,.676,0,.262,.2),(0,.782,0,.24,.19)], hide)
rod((0,.728,.163),(0,.728,.215),.057,brass,4)
for i in range(8):
    def fold(j):
        x = j/4-1
        return [(.425*x,.234+.19*abs(x)+.089*(j%2),-.565+.174*x*x+.075*(j%2)),
                (.403*x,.802,-.422+.173*x*x+.047*(j%2)),
                (.32*x,1.15,-.245+.092*x*x)]
    form([[(x,y,z+d) for x,y,z in fold(i)+fold(i+1)[::-1]]
          for d in [0,.022]], [black,bone,0x312440,black][i if i<4 else 7-i])
# Slightly elongated eye slit and cheek plates under a polished steel brow.
section([(0,1.168,0,.212,.21),(0,1.45,0,.253,.249)],0x11101D)
section([(0,1.38,0,.285,.282),(0,1.535,0,.225,.219),
         (0,1.607,-.035,.126,.128),(0,1.682,-.089,.031,.03)],steel,12)
section([(0,1.359,0,.297,.292),(0,1.412,0,.288,.285)],edge,12)
rod((0,1.196,.256),(0,1.447,.277),.038,edge,5)
rod((0,1.43,.254),(0,1.654,-.058),.034,brass,5)
for k in (-1,1):
    rod((k*.062,1.305,.233),(k*.149,1.331,.195),.014,0xFF9939,4)
    rod((k*.151,1.15,.178),(k*.2,1.372,.153),.066,steel,5,.092)
    rod((k*.2,1.314,.16),(k*.216,1.323,.207),.018,brass)
    # Recurved crest and pale hooked tips.
    rod((k*.202,1.45,0),(k*.36,1.566,-.062),.079,brass,6,.062)
    rod((k*.36,1.566,-.062),(k*.411,1.749,-.11),.063,bone,6,.009)
    rod((0,.819,.181),(k*.207,1.126,.146),.048,bone,4)
    section([(k*.295,1.007,0,.186,.21),(k*.276,1.135,0,.165,.161),
             (k*.256,1.202,0,.087,.083)],steel,8)
    section([(k*.295,1.009,0,.193,.211),(k*.295,1.042,0,.186,.202)],brass,8)
    for i in range(4):
        x = k*(.05+i*.096)
        rod((x,1.173,.117),(x,1.054+.023*(i%2),.211),.065,0xD6B796,5,.019)
bake('ironCloak')

# Kite shield. Ivory fork repeated on the back of the cloak and standard.
x = -.345
rod((x,1.05,0),(x,.788,.127),.122,black,7)
rod((x,.788,.127),(x,.864,.313),.104,hide,7)
for r,z,color in [(1,.274,edge),(.904,.313,black)]:
    form([[(x+u*r,.852+v*r,z+d) for u,v in
           [(-.309,.226),(-.131,.386),(.131,.386),(.309,.226),
            (.242,-.148),(0,-.46),(-.242,-.148)]] for d in [.055,0]],color)
for k in (-1,1):
    rod((x,.704,.366),(x+k*.186,1.082,.366),.058,bone,4)
    for y in [.774,1.059]:
        rod((x+.234*k,y,.355),(x+.234*k,y,.392),.02,brass)
rod((x,.874,.376),(x,.874,.478),.106,brass,8,.047)
bake('ironShield')

# A bearded wedge with a separate honed edge and spike.
x = .357
rod((x,1.058,0),(x,.826,.057),.122,black,7)
rod((x,.826,.057),(x,.859,.358),.112,steel,7,.089)
for z in [.17,.26]:
    rod((x,.826,z),(x,.826,z+.04),.117,brass,7)
rod((x,.573,.309),(x,1.57,.452),.042,cord,8)
rod((x,.835,.282),(x,.838,.428),.105,hide,7)
rod((x,1.456,.257),(x,1.456,.421),.012,edge,5,.094)
for a,b,color in [(.391,.637,steel),(.637,.702,bone)]:
    def bit(z):
        t = (z-.391)/.311
        return [(1.532+.122*t,z),(1.346-.189*t,z-.053*t)]
    form([[(x+d,y,z) for y,z in bit(a)+bit(b)[::-1]] for d in [-.053,.053]],color)
bake('ironAxe')

# Leader's pack standard. Split cloth is streamed by the renderer.
rod((0,.558,-.331),(0,2.927,-.331),.038,hide,8)
for y in [.794,1.125,1.94,2.629,2.781]:
    rod((0,y,-.331),(0,y+.062,-.331),.062,brass,8)
rod((0,2.87,-.331),(0,3.211,-.331),.126,bone,5,.009)
for k in [-1,1]:
    rod((0,2.774,-.331),(.171*k,3.032,-.331),.044,brass,6,.012)
bake('ironStandard')
