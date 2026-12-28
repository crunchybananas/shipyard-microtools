"""Hand-dressed curtain walls. Executed in the Blender kit's frame."""

def block(x,y,w,h,d,c,rough=1):
    # Rough boss, recessed margin and a narrow chamfer. Build the end
    # faces separately so the picking out of each stone is asymmetric.
    half=w*.5
    deep=d*.5
    edge=min(.039,h*.17)
    y+=.002
    h-=.004
    def contour(m):
        r=min(.04,h*.16)
        a,b=half-m,h-m
        return [(-a+r,m),(a-r,m),(a,m+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,m+r)]
    def band(a,b,col):
        for i in range(8):
            j=(i+1)%8
            face([a+i,a+j,b+j,b+i],tint(col,random.uniform(.952,1.045)))
    for side in (-1,1):
        def loop(m,depth,noise):
            i=len(vs)
            for u,v in contour(m):
                vs.append((x+side*u+random.uniform(-noise,noise),y+v+random.uniform(-noise,noise),side*(depth+random.uniform(-noise,noise))))
            return i
        a=loop(0,deep-.026,.002)
        if side==-1:
            back=a
        else:
            for k in range(8):
                j=(k+1)%8
                face([a+j,a+k,back+(1-k)%8,back+(1-j)%8],tint(c,.74))
        b=loop(edge*.46,deep,.004)
        band(a,b,tint(c,.87))
        e=loop(edge,deep+.004,.007*rough)
        band(b,e,tint(c,1.06))
        q=loop(edge*1.31,deep+.025*rough,.012*rough)
        band(e,q,c)
        # Broad dressed surface, two uneven lips along a bedding seam.
        # Avoid a repeated star of specular facets on the long blocks.
        a=len(vs)
        for sign in [-1,1]:
            vs.append((x+sign*side*half*random.uniform(.31,.73),y+h*random.uniform(.35,.65),side*(deep+random.uniform(.023,.039)*rough)))
        for j in range(8):
            p=[q+j,q+(j+1)%8]
            if j==0:p.extend([a+1,a])
            elif j==4:p.extend([a,a+1])
            else:p.append(a+(1 if j<=3 else 0))
            face(p,tint(c,random.uniform(.983,1.011)))

def bracket(x,side):
    # Curving corbels rise from stepped, chamfered feet to the coping.
    rings=[]
    for y,w,z in [(2.398,.064,.48),(2.46,.106,.486),(2.49,.105,.515),(2.54,.077,.51),(2.592,.097,.525),(2.669,.115,.579),(2.744,.136,.676),(2.778,.152,.68),(2.795,.176,.718),(2.86,.176,.718)]:
        rings.append([(x+side*u*w,y,side*v) for u,v in [(-1,.386),(-1,z-.025),(-.77,z),(.77,z),(1,z-.025),(1,.386)]])
    sweep(rings,0xb3a187)
    # Inlaid lozenge on each corbel
    a=len(vs)
    vs.extend([(x-.075,2.67,side*.59),(x,2.597,side*.556),(x+.075,2.67,side*.59),(x,2.745,side*.699),(x,2.68,side*.654)])
    for i in range(4):
        f=[a+i,a+(i+1)%4,a+4]
        face(f if side==1 else f[::-1],0x6c5648 if i%2 else 0x90714b)

bonds=[]
for hp in range(4):
    start()
    paletteStone=[0xa49d8e,0x968d84,0xb9ab94,0xa2957d,0x918e89,0x84786f,0xaea796]
    bond=random.Random(368)
    for j in range(10):
        # Unaligned joints, but the same bond at every damage level.
        n=10 if j==0 else [8,9,7,9,8][j%5]
        widths=[bond.uniform(.82,1.19) for _ in range(n)]
        cursor=-3
        for k,ratio in enumerate(widths):
            w=ratio*6/sum(widths)
            x=cursor+w*.5
            cursor+=w
            # Continuous end piers stay seated in all four states.
            if (k==0 and j<=7) or k==n-1 or (j==0 and abs(x)-w*.5>=1.54):
                condition=0
            elif j<=3 or (j==4 and abs(x+.09)>1.19) or (j==5 and x>1.58):
                condition=1
            elif j<8 or abs(x-.18)>(j-7)*.71:
                condition=2
            else:
                condition=3
            if condition!=hp:continue
            bonds.append((j,x-w*.5,x+w*.5))
            d=[1.266,1.172,1.074,1.03,1.015,1.003,.97,.968,.953,.954][j]
            c=random.choice(paletteStone)
            if j==0:c=tint(c,.68)
            if j==2:c=tint(0xb7a386,random.uniform(.93,1.07))
            block(x,j*.288,w-.003,.288,d+random.uniform(-.02,.017),c,.46 if j==2 else 1)
    if hp==3:
        for k in range(9):
            x=(k-4)*2/3
            for side in [-1,1]:bracket(x,side)
            block(x,2.86,.664,.18,1.436,0xc8b59a,.44)
        for k in range(-2,3):
            x=k*1.27
            block(x,3.04,.74,.41,.97,random.choice(paletteStone))
            block(x,3.45,.814,.136,1.097,0xdbc6a2,.33)
    # Unloaded courses disappear together. Check the remaining masonry
    # before writing each mesh, including the three lanes of the breach.
    for row,left,right in bonds:
        if hp==0 and left<1.5 and right>-1.5:
            raise ValueError("Stone projects into the breach")
        if row and not any(j==row-1 and min(right,b)-max(left,a)>.22 for j,a,b in bonds):
            raise ValueError(("Unsupported stone",hp,row,left,right))
    bake("ashlar"+str(hp),0)
