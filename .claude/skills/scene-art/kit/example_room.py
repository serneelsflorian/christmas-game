# The proof of 23 Dec: a worked example of materials, light and prop building, not a finished scene.
# python example_room.py <kit dir> <out.png> <px per unit> <samples>
import sys; sys.path.insert(0,sys.argv[1]); from lib import *
out=sys.argv[2]; px=float(sys.argv[3]); smp=int(sys.argv[4]); s=reset(); s.cycles.samples=smp; s.render.threads_mode='AUTO'
wall=mat('#E9CFA4',.9,.04,.1,30); stripe=mat('#DDBB88',.9,.04,.1,30); white=mat('#FFF7EA',.5,.03,.05)
box((1.95,.1,4),(9,.2,12),wall,0)
for i in range(-6,16): box((i*.36,-.002,4),(.13,.02,12),stripe,.0)
box((1.95,-.05,.19),(9,.1,.36),white,.03); box((1.95,-.08,.39),(9,.12,.06),white,.02)
box((1.95,-.06,5.75),(9,.14,.1),white,.03)
random.seed(3)
for r in range(16):
    x=-3.0-random.random()*1.5
    while x<7:
        L=1.3+random.random()*.9; box((x+L/2,-.22-r*.44,-.05),(L-.015,.425,.1),wood(random.choice(['#C88A55','#BF7F4B','#D0935E','#B97745'])),.012); x+=L
# window
wx,wy=1.02,P(102,184,0).z; box((wx,-.0,wy),(1.12,.1,1.42),mat('#7FB4DC',.6,.1,0,2,emit=.75),0)
m=mat('#FFFFFF',.9,.05,.1,emit=.5); ball((wx-.2,.03,wy-.75),.45,m,(1.6,.12,.8)); ball((wx+.4,.03,wy-.72),.35,m,(1.6,.12,.8)); ball((wx-.18,-.03,wy+.32),.11,mat('#FFF6D8',.8,0,0,emit=2.5),(1,.3,1))
for x,h in((-.3,.42),(.12,.3),(.34,.5)): 
    for k in range(3): cyl((wx+x,-.05,wy-.45+k*h*.27),h*(.36-.09*k),h*.42,mat('#3E7F78',.8),r2=0,bev=0)
for i in range(26): ball((wx-.5+random.random(),-.06,wy-.6+random.random()*1.25),.013+.01*random.random(),m)
for x in(-.6,.6): box((wx+x,-.08,wy),(.12,.2,1.6),white)
for z in(-.76,.76): box((wx,-.08,wy+z),(1.32,.2,.12),white)
box((wx,-.07,wy),(.06,.12,1.45),white,.015); box((wx,-.07,wy+.1),(1.12,.12,.06),white,.015); box((wx,-.2,wy-.86),(1.55,.42,.1),white,.03)
for k in(-1,1):
    for i in range(5): tube([(wx+k*(.92-.07*i),-.24-.03*(i%2),wy+.92),(wx+k*(.9-.055*i),-.27-.04*(i%2),wy+.2),(wx+k*(.93-.035*i),-.24,wy-.35),(wx+k*(1.0-.075*i),-.25,wy-1.0)],.05,wool('#C4403A'))
tube([(wx-1.1,-.25,wy+.97),(wx+1.1,-.25,wy+.97)],.028,gold())
# foliage
BUF={}
def tuft(base,d,L,r,m):
    v,f=BUF.setdefault(m.name,([],[])); q=d.to_track_quat('Z','Y'); k=len(v); base=Vector(base)
    for i in range(6): a=2*math.pi*i/6; v.append(base-d*L*.1+q@Vector((r*math.cos(a),r*math.sin(a),0)))
    v.append(base+d*L*.9)
    for i in range(6): f.append((k+i,k+(i+1)%6,k+6))
def flush():
    for n,(v,f) in BUF.items():
        me=bpy.data.meshes.new('tufts'); me.from_pydata(v,[],f); o=bpy.data.objects.new('tufts',me); bpy.context.collection.objects.link(o); fin(o,bpy.data.materials[n])
greens=[mat(h,.75,.1,.1) for h in('#2F8A5A','#267549','#3C9C68','#1F6641')]
def garland(pts,n,r):
    for i in range(n):
        t=i/n*(len(pts)-1); k=int(t); p=Vector(pts[k]).lerp(Vector(pts[k+1]),t-k); d=Vector((random.uniform(-1,1),random.uniform(-1,.1),random.uniform(-1,1))).normalized(); tuft(p,d,r*2,r*.4,random.choice(greens))
bulbs=['#FFB838','#FF5A3C','#4FA8F0','#FFB838']
def bulb(p,i,r=.045): ball(p,r,mat(bulbs[i%4],.3,0,0,emit=1.6),(1,1,1.3))
# garland top
gp=[]
for i in range(41):
    x=-.3+i*.112; gp.append(P(x*100,84+22*abs(math.sin(x*math.pi/1.55)),-.2))
garland(gp,420,.09)
for i in range(1,40,3): bulb(gp[i]+Vector((0,-.12,-.07)),i)
# wreath
wc=P(190,206,-.12)
garland([wc+Vector((.2*math.cos(a),0,.2*math.sin(a))) for a in [2*math.pi*k/16 for k in range(17)]],170,.075)
for k in range(7): a=2*math.pi*k/7+.3; ball(wc+Vector((.2*math.cos(a),-.12,.2*math.sin(a))),.03,mat(RED,.2,0,0))
with group(wc+Vector((0,-.14,-.27))): bow(0,wool(RED),.9)
# shelf
def Z(ry,y): return P(0,ry,y).z
D=.42; yb=-D/2
zt,zm,zb=Z(142,-D),Z(214,-D),Z(286,-D)
box((2.945,-.02,(zt+zb)/2),(1.56,.06,zt-zb),woodv('#7D4A2B'),0)
for z in(zt,zm,zb): box((2.945,yb,z),(1.66,D,.07),wood(),.02)
for x in(2.14,3.75): box((x,yb,(zt+zb)/2),(.07,D,zt-zb+.07),woodv(),.02)
def on(rx,z,y,fn,*a,rot=(0,0,0),sc=1,**k):
    with group((rx/100,y,z),rot,sc): fn(*a,**k)
for rx,c,e in((232,'#E0A94A',0),(250,'#D9C7A8',0),(286,RED,'star'),(358,'#C9B48C',0)): on(rx,zm+.035,-.2,book,c,e,sc=1.05)
for rx,c,e in((255,GRN,0),(316,BLU,'star'),(344,'#E0A94A',0),(364,'#8C5B77',0)): on(rx,zb+.035,-.2,book,c,e,sc=1.05)
# snow globe
gx=3.24; cyl((gx,-.2,zm+.09),.16,.12,wood('#8A5230')); ball((gx,-.2,zm+.31),.18,mat('#EAF6FF',.03,0,0,trans=.95)); 
cyl((gx,-.2,zm+.33),.07,.18,mat('#2F8A5A'),r2=0,bev=0); ball((gx,-.2,zm+.2),.13,mat('#FFFFFF',.8),(1,1,.4))
# fireplace
st=['#E9D8C2','#DCC6AA','#F1E4D2','#D3BB9D']
zmant=Z(330,-.6); fx=2.945
box((fx,-.2,zmant/2),(1.6,.36,zmant),mat('#CDB598',.9),.0)
hearth=Z(418,-.5)
rows=8; rh=zmant/rows
for r in range(rows):
    x=2.14; 
    while x<3.74:
        w=min(random.uniform(.24,.42),3.75-x); cx=x+w/2; zc=(r+.5)*rh
        if not(zc<hearth+.1 and 2.42<cx<3.47): box((cx,-.38,zc),(w-.025,.14,rh-.025),mat(random.choice(st),.85,.12,.5,9),.04)
        x+=w
blk=mat('#2A1D22',.9,.1,.3); box((fx,-.42,hearth/2),(.94,.2,hearth),blk,.12)
for i in range(9):
    a=math.pi*i/8; box((fx-.52*math.cos(a),-.47,hearth-.32+.42*math.sin(a)),(.17,.16,.13),mat(st[i%3],.85,.1,.4,9),.03,(0,-(math.pi/2-a),0))
for k in(-1,1):
    for j in range(2): box((fx+k*.53,-.47,.17+j*.32),(.14,.16,.29),mat(st[j],.85,.1,.4,9),.03)
box((fx,-.42,zmant+.05),(1.92,.62,.13),wood('#A9683C'),.04); box((fx,-.62,.05),(1.75,.8,.1),mat('#CDB598',.8,.12,.4,9),.04)
for k,(x,z,r) in enumerate(((-.12,.2,.1),(.12,.2,-.12),(0,.31,.05))): cyl((fx+x,-.62,z),.075,.55,wood('#6B4128'),(0,math.pi/2+r,.2*(k-1)))
for x,h,c in((-.17,.32,'#FF7A1F'),(0,.5,'#FFA02E'),(.15,.36,'#FF7A1F'),(.02,.3,'#FFE08A')):
    lathe((fx+x,-.66-(.05 if h==.3 else 0),.28),[(0,0),(h*.22,h*.12),(h*.26,h*.3),(h*.15,h*.62),(.03,h*.9),(0,h)],mat(c,.5,0,0,emit=6))
light('POINT',(fx,-.95,.55),38,'#FFA04D',.2)
garland([P(x,326+9*abs(math.sin((x-202)/62*math.pi)),-.74) for x in range(200,390,6)],230,.075)
for i,x in enumerate(range(206,388,16)): bulb(P(x,331+7*abs(math.sin((x-202)/62*math.pi)),-.85),i,.034)
for x,c in((246,RED),(296,BLU),(346,GRN)):
    p=P(x,395,-.82); on(x,p.z,-.82,stocking,c,sc=1.12)
zz=zmant+.115
for x,h in((214,.34),(230,.24),(374,.3)):
    cyl((x/100,-.45,zz+h/2),.07,h,mat('#FFF4DE',.5,.03,0,sss=.4)); lathe((x/100,-.45,zz+h),[(0,0),(.03,.04),(.02,.09),(0,.14)],mat('#FFC25A',.5,0,0,emit=12))
on(262,zz,-.42,nutcracker,sc=.95)
box((3.2,-.4,zz+.18),(.3,.05,.36),wood('#D9A04B'),.02,(.15,0,0)); box((3.2,-.435,zz+.18),(.22,.03,.27),mat('#BFE0EE',.4,.2,0,4),.0,(.15,0,0))
# tree
ty=-1.05; tx=1.05
pot=F(105,585); by=-1.0
lathe((tx,ty,0),[(0,0),(.22,0),(.25,.03),(.3,.4),(.33,.42),(.33,.5),(.27,.5),(.26,.42),(0,.42)],mat('#C9553B',.6,.12,.2)); cyl((tx,ty,.7),.075,.8,wood('#7A4A2C'))
top=Z(285,ty); bot=.8; Ht=top-bot
layers=6
for L in range(layers):
    t0=L/layers; zlow=bot+Ht*t0*.94; R=.80*(1-t0)**.9+.1; h=Ht/layers*1.75
    cyl((tx,ty,zlow+h/2),R*.8,h,mat('#1F6641',.9),r2=.02,bev=0)
    for ring in range(7):
        u=ring/7; rr=R*(1-u*.75)*.88; z=zlow+h*u*.62; n=int(12+rr*52)
        for i in range(n):
            a=2*math.pi*(i+random.random())/n
            if math.sin(a)>.5: continue
            d=Vector((math.cos(a),math.sin(a),-.42+random.uniform(-.12,.2))).normalized(); tuft((tx+rr*math.cos(a),ty+rr*math.sin(a),z),d,.2+random.random()*.07,.042,greens[(ring+random.randrange(2))%4])
for L in range(5):
    t0=(L+.35)/layers; R=.88*(1-t0)**.9+.13
    for i in range(int(6+R*13)):
        a=-math.pi+math.pi*(i+.5)/int(6+R*13); bulb((tx+R*math.cos(a),ty+R*math.sin(a),bot+Ht*t0*.94+.1+.05*math.sin(a*3)),i+L,.03)
star((tx,ty-.05,top+.17),.23,mat('#FFC23A',.3,0,0,emit=.7),.1)
def onscreen(rx,ry,y,fn,*a,**k): on(rx,Z(ry,y),y,fn,*a,**k)
for rx,ry,c,p,yy in((105,356,'#F3F0EA','band',-1.62),(87,418,RED,'zig',-1.86),(135,466,GLD,'dots',-2.0),(77,508,BLU,'band',-2.1),(118,392,'#8C3B62','dots',-1.78),(150,500,RED,'band',-2.0),(48,476,GLD,'zig',-1.9)): onscreen(rx,ry,yy,bauble,c,p,sc=1.0)
def fl(rx,ry,fn,*a,rot=(0,0,0),sc=1,lift=0,**k):
    p=F(rx,ry); p.z=lift; 
    with group(p,rot,sc): fn(*a,**k)
fl(66,640,gift,.7,.5,.44,RED,GLD,rot=(0,0,.12)); fl(168,604,gift,.44,.36,.32,BLU,'#F7F0E2',rot=(0,0,-.2))
# rug
rc=F(200,738)
for i,(r,c) in enumerate(((1.9,'#C4403A'),(1.76,'#FBF0DC'),(1.6,'#2E8259'),(1.46,'#FBF0DC'),(1.0,'#EBCB94'),(.9,'#FBF0DC'))): cyl((rc.x,rc.y,.012+i*.006),r,.03,wool(c),bev=.01).scale=(1,.82,1)
for i in range(20): a=2*math.pi*i/20; star((rc.x+1.22*math.cos(a),rc.y+1.0*math.sin(a),.062),.09,wool(RED if i%2 else GRN),.02,(-math.pi/2,0,a))
# table
tp=F(200,703); tzz=Z(652,tp.y-.3)
box((2.0,tp.y+.05,tzz-.06),(1.8,.95,.11),wood('#B87443'),.05)
for x in(-.75,.75):
    for y in(-.35,.35): cyl((2+x,tp.y+.05+y,tzz/2-.05),.05,tzz-.08,woodv('#A5663A'),bev=.01)
box((2.0,tp.y+.05,.18),(1.45,.65,.05),wood('#A5663A'),.02)
box((2.0,tp.y+.05,tzz+.0),(.5,.98,.012),wool(RED),.004)
yT=tp.y+.05
on(153,tzz,yT-.05,mug,CRM,RED,sc=1.12); on(249,tzz,yT-.05,mug,RED,CRM,sc=1.12)
lathe((2.0,yT+.05,tzz),[(0,.01),(.15,.01),(.23,.05),(.235,.06),(.15,.03),(0,.03)],mat('#FFFFFF',.2,0,0))
for i in range(5): a=i*1.25; cyl((2+.09*math.cos(a),yT+.05+.09*math.sin(a),tzz+.05+.01*i),.07,.03,mat('#C98845',.8,.2,.4),(.1*i,.1,0))
# basket
bk=F(342,628); 
for i in range(6): tor((bk.x,bk.y,.05+.08*i),.29+.015*i,.045,mat('#D9A660' if i%2 else '#C98F4A',.8,.2,.5,30,stretch=(1,1,6)))
cyl((bk.x,bk.y,.2),.3,.36,mat('#8A5A30',.9),bev=0)
for x,y,c in((-.13,-.02,'#C4403A'),(.12,.05,'#6FA9D0'),(.02,-.14,GRN)):
    ball((bk.x+x,bk.y+y,.5),.15,wool(c)); 
    for k in range(4): tor((bk.x+x,bk.y+y,.5),.147,.012,wool(c),(k*.7,k*.5,k))
# armchair
ac=F(6,800); bl='#3F7FA6'; w=wool(bl)
with group((ac.x,ac.y+.1,0),(0,0,.35)):
    box((0,0,.3),(1.7,1.2,.45),w,.14); box((0,-.05,.58),(1.35,1.05,.24),wool('#5595BC'),.11); box((0,.5,.85),(1.7,.38,1.1),w,.17)
    for k in(-1,1): box((k*.8,-.05,.55),(.34,1.25,.7),w,.16)
    box((.28,.18,.9),(.5,.2,.5),wool('#FBF0DC'),.1,(-.3,.15,0)); star((.29,.06,.92),.13,wool(RED),.03,(-.3,.15,0))
onscreen(37,752,ac.y-.35,teddy,sc=.95)
# loose
def lie(rx,ry,fn,*a,rz=0,h=.16,sc=1): fl(rx,ry,fn,*a,rot=(-math.pi/2,0,rz),lift=h,sc=sc)
lie(322,748,book,GRN,'star',rz=1.0,h=.16); lie(228,770,bauble,RED,'zig',rz=.7,h=.17); fl(290,775,mug,BLU,CRM); lie(352,706,stocking,GRN,rz=-.5,h=.08)
flush()
light('SUN',(-3,-9,9),2.7,'#FFF0D8',.18,(2,0,0)); light('AREA',(5.5,-7,6),130,'#FFD9B0',5,(2,-1,1)); light('AREA',(1.0,-.6,3.6),14,'#A9D2FF',1.2,(1.2,-4,0))
ambient('#E9CFD8',.42)
camera(195,422,390,844,px); s.render.filepath=out; import time;print('BUILT',time.process_time());bpy.ops.render.render(write_still=True)
