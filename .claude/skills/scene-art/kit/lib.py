"""Camera, materials, primitives and item models of the scene art. Read ../SKILL.md first."""
import bpy, math, random
from mathutils import Vector, Matrix
A=math.radians(30); SA,CA=math.sin(A),math.cos(A); FLOOR=560
random.seed(7)
def reset(film=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'
    s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'; s.cycles.max_bounces=5
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - High Contrast'; s.view_settings.exposure=.12
    s.render.film_transparent=film; s.render.image_settings.file_format='PNG'
    MATS.clear(); PR.clear(); return s
def hexc(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]+[1]
MATS={}
import bmesh
PR={}
def prim(k,fn,m):
    q=(k,m.name)
    if q not in PR:
        bm=bmesh.new(); fn(bm); me=bpy.data.meshes.new(k); bm.to_mesh(me); bm.free(); me.materials.append(m)
        for p in me.polygons:p.use_smooth=True
        PR[q]=me
    o=bpy.data.objects.new(k,PR[q]); bpy.context.collection.objects.link(o)
    if PARENT[0]: o.parent=PARENT[0]
    return o
def mat(h,rough=.62,var=.12,bump=.12,scale=14,emit=0,metal=0,sheen=0,stretch=None,trans=0,sss=.08):
    k=(h,rough,var,bump,scale,emit,metal,sheen,stretch,trans)
    if k in MATS: return MATS[k]
    m=bpy.data.materials.new(h); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links
    b=next(x for x in n if x.type=='BSDF_PRINCIPLED'); c=hexc(h)
    def put(name,v):
        if name in b.inputs: b.inputs[name].default_value=v
    put('Base Color',c); put('Roughness',rough); put('Metallic',metal); put('Sheen Weight',sheen); put('Transmission Weight',trans)
    if not metal and not trans: put('Subsurface Weight',sss); put('Subsurface Radius',(.12,.06,.04)); put('Subsurface Scale',.3)
    if emit: put('Emission Color',c); put('Emission Strength',emit)
    if var or bump:
        t=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); l.new(t.outputs['Object'],mp.inputs[0])
        if stretch: mp.inputs['Scale'].default_value=stretch
        z=n.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value=scale; z.inputs['Detail'].default_value=4; l.new(mp.outputs[0],z.inputs['Vector'])
        if var:
            r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.7
            r.color_ramp.elements[0].color=[x*(1-var*1.6) for x in c[:3]]+[1]; r.color_ramp.elements[1].color=[min(1,x*(1+var)) for x in c[:3]]+[1]
            l.new(z.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color'])
        if bump:
            u=n.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=.02; l.new(z.outputs[0],u.inputs['Height']); l.new(u.outputs[0],b.inputs['Normal'])
    MATS[k]=m; return m
wood=lambda h='#B87848':mat(h,.5,.28,.15,5,stretch=(1,8,8))
woodv=lambda h='#B87848':mat(h,.5,.28,.15,5,stretch=(8,8,1))
wool=lambda h:mat(h,.95,.14,.7,55,sheen=.5)
gold=lambda:mat('#E9B040',.28,0,0,metal=.85)
PARENT=[None]
def fin(o,m,smooth=True):
    if m: o.data.materials.append(m)
    if smooth and hasattr(o.data,'polygons'):
        for p in o.data.polygons:p.use_smooth=True
    if PARENT[0]: o.parent=PARENT[0]
    return o
def P(rx,ry,y=0): return Vector((rx/100,y,((FLOOR-ry)/100-y*SA)/CA))
def F(rx,ry): return Vector((rx/100,(FLOOR-ry)/100/SA,0))
def box(c,s,m,bev=.03,rot=(0,0,0)):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts); me=bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('box',me); bpy.context.collection.objects.link(o); o.location=c; o.rotation_euler=rot
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=min(bev,min(s)*.49); b.segments=4
    return fin(o,m)
def ball(c,r,m,sc=(1,1,1),rot=(0,0,0)):
    o=prim('ball',lambda bm:bmesh.ops.create_uvsphere(bm,u_segments=32,v_segments=20,radius=1),m); o.location=c; o.rotation_euler=rot; o.scale=[r*x for x in sc]; return o
def cyl(c,r,h,m,rot=(0,0,0),bev=.02,r2=None):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=48,radius1=r,radius2=max(r if r2 is None else r2,.001),depth=h); me=bpy.data.meshes.new('cyl'); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('cyl',me); bpy.context.collection.objects.link(o); o.location=c; o.rotation_euler=rot
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; b.angle_limit=math.radians(50)
    return fin(o,m)
def tor(c,R,r,m,rot=(0,0,0),sc=(1,1,1)):
    N,M=40,12; v=[((R+r*math.cos(2*math.pi*j/M))*math.cos(2*math.pi*i/N),(R+r*math.cos(2*math.pi*j/M))*math.sin(2*math.pi*i/N),r*math.sin(2*math.pi*j/M)) for i in range(N) for j in range(M)]
    f=[(i*M+j,((i+1)%N)*M+j,((i+1)%N)*M+(j+1)%M,i*M+(j+1)%M) for i in range(N) for j in range(M)]
    me=bpy.data.meshes.new('tor'); me.from_pydata(v,[],f); o=bpy.data.objects.new('tor',me); bpy.context.collection.objects.link(o); o.location=c; o.rotation_euler=rot; o.scale=sc; return fin(o,m)
def tube(pts,r,m,cyc=False):
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=5; cu.use_fill_caps=True
    s=cu.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1); s.use_cyclic_u=cyc
    for b,p in zip(s.bezier_points,pts): b.co=p; b.handle_left_type=b.handle_right_type='AUTO'
    o=bpy.data.objects.new('t',cu); bpy.context.collection.objects.link(o); cu.materials.append(m)
    if PARENT[0]: o.parent=PARENT[0]
    return o
def lathe(c,prof,m,rot=(0,0,0)):
    N=48; v=[];f=[]
    for r,z in prof:
        for i in range(N): a=2*math.pi*i/N; v.append((r*math.cos(a),r*math.sin(a),z))
    for j in range(len(prof)-1):
        for i in range(N): f.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
    me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o); o.location=c; o.rotation_euler=rot
    return fin(o,m)
def extr(pts,th,m,c=(0,0,0),rot=(0,0,0),bev=.02):
    """2D outline in x/z, thickness along y"""
    cu=bpy.data.curves.new('e','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=th/2-bev; cu.bevel_depth=bev; cu.bevel_resolution=4
    s=cu.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1); s.use_cyclic_u=True
    for b,p in zip(s.bezier_points,pts): b.co=(p[0],p[1],0); t='VECTOR' if len(p)>2 else 'AUTO'; b.handle_left_type=b.handle_right_type=t
    o=bpy.data.objects.new('e',cu); bpy.context.collection.objects.link(o); cu.materials.append(m); o.location=c
    o.rotation_euler=(rot[0]+math.pi/2,rot[1],rot[2])
    if PARENT[0]: o.parent=PARENT[0]
    return o
class group:
    def __init__(s,loc,rot=(0,0,0),sc=1): s.a=(loc,rot,sc)
    def __enter__(s):
        e=bpy.data.objects.new('g',None); bpy.context.collection.objects.link(e); s.old=PARENT[0]
        e.location,e.rotation_euler=s.a[0],s.a[1]; e.scale=(s.a[2],)*3
        if s.old: e.parent=s.old
        PARENT[0]=e; return e
    def __exit__(s,*a): PARENT[0]=s.old
def star(c,R,m,th=.08,rot=(0,0,0)):
    p=[]
    for i in range(10):
        r=R if i%2==0 else R*.5; a=math.pi/2+i*math.pi/5; p.append((r*math.cos(a),r*math.sin(a),1))
    return extr(p,th,m,c,rot,.02)
def camera(cx,cy,w,h,px):
    """ortho camera framing room rect centred cx,cy (room px) of size w,h"""
    s=bpy.context.scene; cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=max(w,h)/100; cam.clip_end=100
    o=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(o)
    o.location=P(cx,cy,0)-Vector((0,CA,-SA))*20; o.rotation_euler=(math.pi/2-A,0,0); s.camera=o
    s.render.resolution_x=int(w*px); s.render.resolution_y=int(h*px)
def light(kind,loc,e,col,size=1,to=None):
    d=bpy.data.lights.new('l',kind); d.energy=e; d.color=hexc(col)[:3]
    if kind=='AREA': d.size=size
    if kind=='POINT': d.shadow_soft_size=size
    if kind=='SUN': d.angle=size
    o=bpy.data.objects.new('l',d); bpy.context.collection.objects.link(o); o.location=loc
    if to is not None: o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    return o
def ambient(col,st):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    b.inputs[0].default_value=hexc(col); b.inputs[1].default_value=st
# ---------- items: origin at bottom centre, facing -y
RED,GRN,CRM,BLU,GLD='#C9302C','#2E8259','#FBF0DC','#6FA9D0','#EDB445'
def bow(z,m,s=1,y=0):
    for k in(-1,1):
        tor((k*.13*s,y,z+.07*s),.1*s,.036*s,m,(math.radians(90),math.radians(k*28),0),(1.25,.72,1))
        tube([(0,y,z+.03*s),(k*.1*s,y-.07*s,z+.03*s),(k*.2*s,y-.13*s,z+.0*s)],.026*s,m)
    ball((0,y,z+.06*s),.055*s,m)
def gift(w,d,h,col,rib):
    m=mat(col,.45,.1,.08,30); r=mat(rib,.35,.05,.05)
    box((0,0,h*.42),(w*.92,d*.92,h*.84),m,.03); box((0,0,h*.87),(w,d,h*.24),m,.035)
    for z,H,k in((h*.42,h*.84,.92),(h*.87,h*.24,1)):
        box((0,0,z),(w*.16,d*k+.016,H+.012),r,.01); box((0,0,z),(w*k+.016,d*.16,H+.012),r,.01)
    bow(h*.99,r,w*1.35)
def mug(col=CRM,band=RED):
    m=mat(col,.22,.03,0); lathe((0,0,0),[(0,0),(.13,0),(.155,.02),(.165,.3),(.155,.315),(.143,.3),(.135,.05),(0,.05)],m)
    lathe((0,0,0),[(.1645,.1),(.169,.105),(.171,.2),(.1665,.205)],mat(band,.3,.03,0))
    tor((.2,0,.165),.08,.026,m,(math.pi/2,0,0),(1,1.2,1)); cyl((0,0,.262),.142,.02,mat('#6B3B22',.3,.1,.1),bev=0)
    for x,y,r in((-.05,-.03,.4),(.05,.01,1),(-.01,.06,.2),(.03,-.07,.9)): box((x,y,.295),(.062,.062,.05),mat('#FFFFFF',.8,.02,.05),.02,(0.1,.1,r))
def bauble(col,pat=None):
    ball((0,0,.16),.16,mat(col,.16,.04,0,sss=0)); cyl((0,0,.335),.045,.06,gold()); tor((0,0,.385),.03,.009,gold(),(math.pi/2,0,0))
    w=mat('#FFF6E4',.4,.03,.05)
    if pat=='zig':
        tube([(.166*math.cos(a),.166*math.sin(a),.16+(.035 if i%2 else -.03)) for i,a in enumerate([2*math.pi*k/22 for k in range(22)])],.013,w,True)
    if pat=='dots':
        for i in range(10):
            a=2*math.pi*i/10; ball((.158*math.cos(a),.158*math.sin(a),.18),.02,w)
    if pat=='band': tor((0,0,.16),.156,.02,w); tor((0,0,.215),.143,.01,w); tor((0,0,.105),.143,.01,w)
def teddy():
    f=wool('#B4733F'); l=wool('#E2B383'); k=mat('#2A1A18',.2,0,0)
    ball((0,0,.15),.15,f,(1,.9,1.02)); ball((0,-.09,.14),.095,l,(1,.6,1.05)); ball((0,-.01,.37),.13,f,(1.08,.95,.95)); ball((0,-.115,.345),.06,l,(1.1,.8,.8))
    for s in(-1,1):
        ball((s*.1,0,.47),.05,f,(1,.6,1)); ball((s*.1,-.025,.47),.03,l,(1,.5,1)); ball((s*.12,-.13,.05),.07,f,(1,1.25,.9)); ball((s*.12,-.215,.055),.04,l,(1,.35,1))
        ball((s*.16,-.05,.2),.055,f,(.8,.9,1.6),(0,s*.6,0)); ball((s*.045,-.125,.4),.014,k)
    ball((0,-.165,.365),.02,k,(1.3,.8,.9)); tor((0,-.02,.265),.09,.026,wool(GRN)); 
    for s in(-1,1): ball((s*.05,-.125,.25),.035,wool(GRN),(1.3,.6,.9),(0,s*.4,0))
def stocking(col=RED):
    m=wool(col); w=wool(CRM); a=wool(GLD)
    extr([(-.1,.5,1),(.09,.5,1),(.09,.2),(.2,.13),(.21,.03),(.1,0),(-.05,.03),(-.1,.14)],.13,m,bev=.055)
    box((0,0,.52),(.25,.17,.13),w,.05); ball((.165,0,.065),.068,a,(1,1.02,1)); ball((-.05,0,.07),.06,a,(1.1,1.12,1))
    tor((-.08,0,.62),.032,.01,gold(),(math.pi/2,0,0)); star((0,-.07,.33),.055,w,.03)
def book(col,emb=None,h=.54):
    m=mat(col,.55,.12,.2,40); box((0,0,h/2),(.2,.34,h),m,.035); box((0,.01,h/2),(.15,.35,h*.93),mat('#F6E7C8',.9,.08,.3,60),.01)
    for z in(.09,.13,.87,.91): box((0,-.004,h*z),(.206,.34,.014),gold(),.004)
    if emb=='star': star((0,-.17,h*.5),.06,gold(),.02)
    else: ball((0,-.17,h*.5),.045,gold(),(1,.25,1))
def nutcracker():
    r=mat(RED,.35); k=mat('#2B2530',.35); g=gold(); s=mat('#F3C6A0',.5)
    box((0,0,.03),(.2,.16,.05),k,.02)
    for x in(-.045,.045): cyl((x,0,.12),.035,.15,k)
    cyl((0,0,.265),.075,.17,r); tor((0,0,.2),.072,.012,k); ball((0,0,.385),.06,s); cyl((0,0,.475),.065,.12,k); tor((0,0,.42),.063,.012,g); ball((0,-.06,.47),.018,g)
    for x in(-1,1): cyl((x*.095,0,.265),.025,.16,r,(0,x*.15,0)); ball((x*.108,0,.18),.026,s); ball((x*.08,0,.345),.028,g,(1.2,1,.6)); ball((x*.022,-.054,.395),.009,k,)
    box((0,-.052,.352),(.05,.03,.045),mat('#FFFFFF',.8),.012); 
    for z in(.24,.28,.32): ball((0,-.074,z),.011,g)
# ---------- the item light: same key side and warmth as a room, fixed to the camera so every pose is lit from the top left
def area_rig(warm=1.0):
    t=Vector((0,-CA,SA)); u=Vector((0,SA,CA)); r=Vector((1,0,0))
    light('SUN',(t*1.0+u*.85-r*.75)*10,2.7*warm,'#FFF0D8',.18,(0,0,0))
    light('AREA',(t*.8-u*.1+r*.9)*7,120,'#FFD9B0',5,(0,0,0)); ambient('#E9CFD8',.5)
