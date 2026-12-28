from math import sqrt
from contextlib import contextmanager

@contextmanager
def local(x=0,y=0,z=0,a=0):
    first=len(vs)
    yield
    c,s=cos(a),sin(a)
    vs[first:]=[(x+u*c-v*s,y+h,z+u*s+v*c) for u,h,v in vs[first:]]

def veneer(front,thickness,c):
    # Front is an anticlockwise outline in the local XY plane.
    sweep([[(x,y,z+b) for x,y,z in front] for b in [-thickness,0]],c)

def rim(x,y,z,r,depth,color,n=12):
    horizontal(x,y,z,[(0,r),(depth,r)],color,n)

def arched(x,y,z,r,h,d,c):
    veneer([(x-r,y,z),(x+r,y,z)]+[(x+r*cos(j*pi/12),y+h+r*sin(j*pi/12),z) for j in range(13)],d,c)

def rosette(x,y,z,r,c):
    for i in range(7):
        a=i*2*pi/7
        def at(t,b,k):
            return (x+r*(t*sin(a)+b*cos(a)),y+r*(t*cos(a)-b*sin(a)),z+k*r)
        stripface(at(.12,0,0),at(.68,.321,.08),at(1,0,0),at(.68,-.321,.08),tint(c,.93+.1*(i%2)))
    rim(x,y,z,r*.35,r*.19,gold,8)
