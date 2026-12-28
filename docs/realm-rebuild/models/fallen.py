"""The hinge-side remnant of a folded gate. Local X follows the strap."""
start()
palette.append(0xe4b77e)
# Matching mortises, three uneven boards and exposed, torn end grain.
for i,(width,height) in enumerate([(.22,0.958),(.218,0.911),(.143,0.892)]):
    x=.008+i*.231
    def cut(z,lip):
        return [(x,.128,z),(x+width,.161,z),(x+width,height-.142,z),
                (x+width*.79,height+.062+lip,z),(x+width*.72,height-.106,z),
                (x+width*.36,height+.171+lip,z),(x+width*.227,height-.034,z),(x,height+.047,z)]
    sweep([cut(-.064,.043),cut(.064,0)],tint(0x90502a,[.944,1.193,.821][i]))
    # Fresh wood on the broken tips, continuing down the split.
    for j in range(2,7):
        colors[-9+j]=palette.index(0xe4b77e)
    for side in [-1,1]:
        z=side*.065
        for k in range(3):
            u=x+width*(.19+.27*k)
            y=height-.114*k
            petal((u,y,z),(u+.012,y-.166,z),(u-.011,y-.331,z),0x552f1e)
        petal((x+width*.36,height+.171,z),(x+width*.28,height-.102,z),(x+width*.51,height+.034,z),0xe4b77e)
# Bent strap turns up at the broken mortise. The lower hinge still holds.
board(.064,.109,0,.121,0.956,.161,0x9e291a)
board(.006,.109,0,.017,0.956,.169,0xd69244)
for side in [-1,1]:
    z=.081*side
    board(.064,.109,z,.021,0.949,.008,0xffcf6c)
    for k in [-1,1]:
        for d in [-1,1]:
            beam((.064+d*.051,.589,side*.088),(.064,.589+k*.079,side*.088),.019,.014,gold)
    beam((.082,.391,z),(.558,.934,z),.112,.032,0x543021)
    for y in [.277,.677]:
        board(.303,y,.112*side,.606,.113,.031,0x272d36)
        for u in [.099,.462]:
            oval(u,y+.055,.137*side,.036,.036,.019,0xd69244,7)
        beam((.59,y+.055,.112*side),(.671,y+.026,.162*side),.083,.028,iron)
        beam((.671,y+.026,.179*side),(.678,y-.032,.179*side),.083,.028,iron)
    for k in [-1,1]:
        cord([(.124,.332,z+.027*side),(.454,.373+k*.108,z+.027*side),(.492,.349+k*.149,z+.027*side),(.452,.34+k*.209,z+.027*side),(.398,.346+k*.143,z+.027*side)],.025,0x2e353d)
lathe(.035,.226,0,[(0,.083),(.067,.104),(.197,.097),(.241,.073)],iron,10)
lathe(.035,.331,0,[(0,.108),(.043,.108)],0xad7337,10)
bake('leaf0',.003)
