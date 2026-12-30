# Render de la camioneta TransPgso (30-12-2026). Requiere: pip install bpy. Uso: python camioneta-render.py navidad|anio|normal salida.png 1500 150
# Para otro año, cambiar "2027" y volver a exportar a vendor/camioneta-anio.webp.
import bpy,math,sys,random
from mathutils import Vector,Matrix
EXPO=-.25;MODO=sys.argv[1];OUT=sys.argv[2];RES=int(sys.argv[3]);SAM=int(sys.argv[4]);CAM=sys.argv[5] if len(sys.argv)>5 else 'a'
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene;C=S.collection
def mat(n,col,met=0,rou=.4,coat=0,emi=None,es=0,sheen=0,trans=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF')
    I=b.inputs;I['Base Color'].default_value=(*col,1);I['Metallic'].default_value=met;I['Roughness'].default_value=rou
    I['Coat Weight'].default_value=coat;I['Coat Roughness'].default_value=.03
    if sheen:I['Sheen Weight'].default_value=sheen;I['Sheen Roughness'].default_value=.4
    if emi:I['Emission Color'].default_value=(*emi,1);I['Emission Strength'].default_value=es
    if trans:I['Transmission Weight'].default_value=trans
    return m
NEG=mat('negro',(.008,.008,.007),.2,.3,1);ORO=mat('oro',(.83,.55,.16),1,.2,.4);OROM=mat('oromate',(.80,.52,.15),1,.36)
VID=mat('vidrio',(.10,.15,.19),.55,.06,1);GOMA=mat('goma',(.018,.018,.018),0,.75);CROMO=mat('cromo',(.75,.75,.74),1,.15)
ASF=mat('asfalto',(.045,.045,.05),0,.9);NIEVE=mat('nieve',(.93,.95,1),0,.65,sheen=.3);ROJO=mat('rojo',(.50,.004,.010),0,.7,sheen=.25)
FARO=mat('faro',(1,.95,.82),0,.08,1,(1,.86,.55),2.2);VERDE=mat('verde',(.012,.16,.05),0,.6,sheen=.3);BLANCO=mat('felpa',(.95,.94,.91),0,.95,sheen=1)
CARTON=mat('carton',(.55,.33,.15),0,.75);CINTA=mat('cinta',(.86,.68,.38),0,.4);ROJOB=mat('rojob',(.7,.01,.02),.1,.2,1);TRAS=mat('tras',(.6,.01,.01),0,.2,1,(1,.02,.02),1)
def add(me,name,m=None,smooth=True):
    o=bpy.data.objects.new(name,me);C.objects.link(o)
    if m:me.materials.append(m)
    if smooth:
        for p in me.polygons:p.use_smooth=True
    return o
def malla(v,f,name,m=None,smooth=True):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update();return add(me,name,m,smooth)
def bev(o,w,s=5):
    b=o.modifiers.new('b','BEVEL');b.width=w;b.segments=s;b.limit_method='ANGLE';b.angle_limit=.6;b.harden_normals=False;return o
def caja(l,p,m,r=.04,rot=(0,0,0),name='caja'):
    x,y,z=[a/2 for a in l];v=[(sx*x,sy*y,sz*z) for sx in(-1,1) for sy in(-1,1) for sz in(-1,1)]
    o=malla(v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],name,m);bev(o,r);o.location=p;o.rotation_euler=rot;return o
def cil(r,h,p,m,rot=(0,0,0),r2=None,n=64,b=.01):
    r2=r if r2 is None else r2
    v=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),-h/2) for i in range(n)]+[(r2*math.cos(2*math.pi*i/n),r2*math.sin(2*math.pi*i/n),h/2) for i in range(n)]
    f=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
    o=malla(v,f,'cil',m);bev(o,b,3);o.location=p;o.rotation_euler=rot;return o
def esfera(r,p,m,esc=(1,1,1),rot=(0,0,0),n=40):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=n//2,radius=r,location=p,rotation=rot);o=bpy.context.object;o.scale=esc;o.data.materials.append(m)
    for q in o.data.polygons:q.use_smooth=True
    return o
def toro(R,r,p,m,rot=(0,0,0),esc=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=96,minor_segments=28,location=p,rotation=rot);o=bpy.context.object;o.scale=esc;o.data.materials.append(m)
    for q in o.data.polygons:q.use_smooth=True
    return o
def tubo(pts,r,m,cic=False,suave=True):
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=6;cu.resolution_u=16;s=cu.splines.new('NURBS' if suave else 'POLY');s.points.add(len(pts)-1)
    for i,q in enumerate(pts):s.points[i].co=(*q,1)
    s.use_cyclic_u=cic;s.use_endpoint_u=not cic;s.order_u=4 if suave else 2;cu.use_fill_caps=True;o=bpy.data.objects.new('t',cu);C.objects.link(o);cu.materials.append(m);return o
# ── carrocería: perfil lateral suave + sección redondeada ──
PT=[(-2.1,2.02),(-1.9,2.14),(-1.2,2.2),(-.2,2.2),(.45,2.15),(.8,2.0),(1.06,1.76),(1.30,1.52),(1.48,1.40),(1.72,1.34),(1.98,1.27),(2.16,1.19),(2.25,1.12)]
def hermite(P,x):
    if x<=P[0][0]:return P[0][1]
    if x>=P[-1][0]:return P[-1][1]
    for i in range(len(P)-1):
        if P[i][0]<=x<=P[i+1][0]:
            def m(j):
                if j==0:return (P[1][1]-P[0][1])/(P[1][0]-P[0][0])
                if j==len(P)-1:return (P[-1][1]-P[-2][1])/(P[-1][0]-P[-2][0])
                return (P[j+1][1]-P[j-1][1])/(P[j+1][0]-P[j-1][0])
            h=P[i+1][0]-P[i][0];t=(x-P[i][0])/h
            return (2*t**3-3*t*t+1)*P[i][1]+(t**3-2*t*t+t)*h*m(i)+(-2*t**3+3*t*t)*P[i+1][1]+(t**3-t*t)*h*m(i+1)
def ancho(z):return 1-.13*max(0,min(1,(z-1.12)/1.05))**1.25
def cuerpo(inf=0,name='cuerpo',m=NEG):
    X0,X1=-2.1,2.25;N=150;K=112;V=[];F=[]
    xs=[]
    for i in range(N+1):
        t=i/N;xs.append(X0+(X1-X0)*(t-.045*math.sin(2*math.pi*t)*0))
    # más estaciones en los extremos
    xs=sorted(set([round(x,5) for x in xs]+[round(X0+.3*(1-math.cos(a*math.pi/40)),5) for a in range(21)]+[round(X1-.42*(1-math.cos(a*math.pi/40)),5) for a in range(21)]))
    for x in xs:
        d0,d1=x-X0,X1-x;R0,R1=.16,.42
        e=0
        if d0<R0:e=max(e,.15*(1-math.sqrt(max(0,1-((R0-d0)/R0)**2))))
        if d1<R1:e=max(e,.30*(1-math.sqrt(max(0,1-((R1-d1)/R1)**2))))
        top=hermite(PT,x)-e*.55+inf;bot=.46+e*.35-inf;hw=.98-e+inf;cz=(top+bot)/2;hz=(top-bot)/2
        r=min(.24,hz*.6);n=5.2
        xx=x+(inf if d1<.01 else -inf if d0<.01 else 0)
        for k in range(K):
            a=2*math.pi*k/K;c,s=math.cos(a),math.sin(a)
            y=hw*math.copysign(abs(c)**(2/n),c);z=cz+hz*math.copysign(abs(s)**(2/n),s);V.append((xx,y*ancho(z),z))
    M=len(xs)
    for i in range(M-1):
        for k in range(K):F.append((i*K+k,i*K+(k+1)%K,(i+1)*K+(k+1)%K,(i+1)*K+k))
    F.append(tuple(range(K-1,-1,-1)));F.append(tuple((M-1)*K+k for k in range(K)))
    F=[tuple(reversed(f)) for f in F]
    o=malla(V,F,name,m);return o
def aplicar(o):
    bpy.context.view_layer.objects.active=o
    for q in bpy.context.selected_objects:q.select_set(False)
    o.select_set(True)
    for md in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=md.name)
def boole(o,c,op):
    b=o.modifiers.new('bo','BOOLEAN');b.object=c;b.operation=op;b.solver='EXACT';aplicar(o);bpy.data.objects.remove(c)
def prisma(pts,eje,a,b_,r=.07):
    # polígono con esquinas redondeadas, extruido en el eje
    P=[];n=len(pts)
    for i in range(n):
        p0,p1,p2=Vector(pts[i-1]),Vector(pts[i]),Vector(pts[(i+1)%n]);u=(p0-p1);w=(p2-p1);rr=min(r,u.length*.45,w.length*.45);A=p1+u.normalized()*rr;B=p1+w.normalized()*rr
        for t in range(9):
            t/=8;P.append((1-t)**2*A+2*t*(1-t)*p1+t*t*B)
    f3={'y':lambda p,h:(p[0],h,p[1]),'x':lambda p,h:(h,p[0],p[1])}[eje];N=len(P)
    V=[f3(p,a) for p in P]+[f3(p,b_) for p in P];F=[tuple(range(N)),tuple(range(2*N-1,N-1,-1))]+[(i,N+i,N+(i+1)%N,(i+1)%N) for i in range(N)]
    o=malla(V,F,'prisma',None,False)
    import bmesh
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free();return o
def suave(o):
    try:
        for q in bpy.context.selected_objects:q.select_set(False)
        o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.shade_auto_smooth(angle=.7)
    except Exception as e:print('suave',e)
def placa(pts,eje,a,b_,inf,m,r=.07):
    o=cuerpo(inf,'placa',m);c=prisma(pts,eje,a,b_,r);boole(o,c,'INTERSECT')
    o.data.materials.clear();o.data.materials.append(m)
    for q in o.data.polygons:q.use_smooth=True;q.material_index=0
    suave(o);return o
van=cuerpo()
RX=[-1.3,1.38];RR=.40
for x in RX:
    boole(van,cil(.50,3,(x,0,.42),NEG,(math.pi/2,0,0),n=96,b=0.0001),'DIFFERENCE')
van.data.materials.clear();van.data.materials.append(NEG)
for q in van.data.polygons:q.use_smooth=True;q.material_index=0
suave(van)
# interior oscuro para los pasos de rueda
caja((3.9,1.55,.5),(0.0,0,.72),GOMA,.05)
# vidrios
placa([(-.86,1.0),(.86,1.0),(.70,2.2),(-.70,2.2)],'x',.76,1.58,.007,VID,.16) if False else None
wd=cuerpo(.007,'parab',VID);c=prisma([(.72,2.02),(1.36,1.42),(2.2,1.9),(1.5,2.8)],'y',-.90,.90,.03);boole(wd,c,'INTERSECT')
c=prisma([(-.83,1.47),(.83,1.47),(.70,2.03),(-.70,2.03)],'x',.4,2.4,.12);boole(wd,c,'INTERSECT')
wd.data.materials.clear();wd.data.materials.append(VID)
for q in wd.data.polygons:q.use_smooth=True;q.material_index=0
suave(wd)
for yy in(-.42,.18):tubo([(1.40,yy,1.475),(1.27,yy+.2,1.60),(1.16,yy+.38,1.70)],.012,GOMA)
for s in(-1,1):
    a,b_=(.55,1.3) if s>0 else (-1.3,-.55)
    placa([(.16,1.40),(.16,1.98),(.66,1.95),(1.18,1.40)],'y',a,b_,.007,VID,.09)
    # franja dorada y puertas
    placa([(-2.6,.80),(2.6,.80),(2.6,.87),(-2.6,.87)],'y',a,b_,.012,ORO,.02)
    for x in(.08,1.02):placa([(x,.62),(x+.016,.62),(x+.016,1.3 if x>1 else 2.05),(x,1.3 if x>1 else 2.05)],'y',a,b_,.004,OROM,.004)
    caja((.2,.05,.055),(.24,s*1.0,1.17),ORO,.022)
    # espejos
    caja((.13,.2,.26),(1.12,s*1.10,1.48),NEG,.055,(0,0,s*-.12));caja((.05,.17,.2),(1.055,s*1.115,1.48),CROMO,.03,(0,0,s*-.12));caja((.06,.2,.05),(1.12,s*.97,1.42),NEG,.02)
    # faros
    f=esfera(.215,(2.05,s*.655,1.05),CROMO,(.6,1,1),(0,-.10,s*.42));f=esfera(.168,(2.125,s*.69,1.055),FARO,(.55,1,1),(0,-.10,s*.42));toro(.20,.026,(2.105,s*.68,1.052),ORO,(0,math.pi/2-.12,s*.42));f=esfera(.06,(2.20,s*.725,1.058),FARO,(.5,1,1),(0,0,s*.42))
    caja((.06,.22,.07),(2.17,s*.58,.60),FARO,.03)
    caja((.05,.16,.4),(-2.06,s*.78,1.2),TRAS,.03)
# frente
placa([(-.40,.80),(.40,.80),(.36,1.0),(-.36,1.0)],'x',1.7,2.7,.012,GOMA,.06)
for z in(.85,.90,.95):placa([(-.37,z-.008),(.37,z-.008),(.37,z+.008),(-.37,z+.008)],'x',1.7,2.7,.022,ORO,.005)
caja((.24,1.86,.2),(2.14,0,.56),NEG,.09);caja((.06,1.2,.035),(2.27,0,.60),ORO,.015);caja((.2,1.8,.2),(-2.08,0,.56),NEG,.08)
for s in(-1,1):caja((1.95,.1,.13),(.04,s*.93,.5),OROM,.05)
# ruedas
for x in RX:
    for s in(-1,1):
        y=s*.86;R=(math.pi/2,0,0)
        toro(.315,.105,(x,y,.42),GOMA,R,(1,1,1.05));cil(.30,.19,(x,y,.42),GOMA,R);cil(.262,.03,(x,y+s*.085,.42),NEG,R)
        toro(.255,.022,(x,y+s*.10,.42),ORO,R)
        for k in range(5):
            a=2*math.pi*k/5+.3;caja((.225,.035,.062),(x+math.cos(a)*.135,y+s*.108,.42+math.sin(a)*.135),ORO,.016,(0,-a,0))
        cil(.062,.06,(x,y+s*.115,.42),ORO,R,b=.015)
# logo en el costado
def logo(w,loc,rot):
    im=bpy.data.images.load('/home/claude/van/logo.png');h=w*im.size[1]/im.size[0]
    o=malla([(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[(0,1,2,3)],'logo',None,False);uv=o.data.uv_layers.new()
    for i,q in enumerate([(0,0),(1,0),(1,1),(0,1)]):uv.data[i].uv=q
    m=mat('logo',(1,1,1),.35,.3);n=m.node_tree;t=n.nodes.new('ShaderNodeTexImage');t.image=im;t.interpolation='Cubic';b=n.nodes['Principled BSDF'];n.links.new(t.outputs[0],b.inputs['Base Color']);n.links.new(t.outputs[1],b.inputs['Alpha']);n.links.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=.22
    o.data.materials.append(m);o.location=loc;o.rotation_euler=rot;return o
for s in(-1,1):
    o=logo(1.62,(-.98,s*.965,1.50),(math.pi/2-s*0,0,0 if s<0 else math.pi))
    o.rotation_euler=(math.pi/2+(-.095),0,0) if s<0 else (math.pi/2-.095,0,math.pi)
# ── base: trozo de calle ──
def losa(ex,ey,z0,z1,m,wob=.0,n=4.5,off=(0,0),b=.05,ph=0):
    N=160;P=[]
    for i in range(N):
        a=2*math.pi*i/N;c,s=math.cos(a),math.sin(a);k=1+wob*math.sin(3*a+ph)+wob*.6*math.sin(5*a+1+ph);P.append((off[0]+k*ex*math.copysign(abs(c)**(2/n),c),off[1]+k*ey*math.copysign(abs(s)**(2/n),s)))
    V=[(x,y,z0) for x,y in P]+[(x,y,z1) for x,y in P];F=[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)]
    o=malla(V,F,'losa',m);bev(o,b,6);return o
losa(2.95,1.95,-.26,-.03,NEG,.0,3.2,b=.07);losa(2.99,1.99,-.13,-.09,ORO,0,3.2,b=.015);losa(2.86,1.86,-.05,.0,ASF,0,3.2,b=.02)
for x in(-2.2,-1.1,0,1.1,2.2):caja((.62,.09,.012),(x,-1.36,.004),OROM,.004)
def ruido(o,f,s,niv=3):
    q=o.modifiers.new('s','SUBSURF');q.levels=niv;q.render_levels=niv
    t=bpy.data.textures.new('n','CLOUDS');t.noise_scale=s;d=o.modifiers.new('d','DISPLACE');d.texture=t;d.strength=f;d.mid_level=.5;return o
def pelo(o,n,largo,m):
    # felpa: miles de mechones finos sobre la superficie
    dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg);me=ev.to_mesh();mw=o.matrix_world;tris=[p for p in me.polygons];ar=[p.area for p in tris];cu=bpy.data.hair_curves.new('h') if hasattr(bpy.data,'hair_curves') else None
    el=random.choices(tris,ar,k=n);pts=[]
    nm=mw.to_3x3().inverted().transposed()
    for p in el:
        vs=[me.vertices[i].co for i in p.vertices];w=[random.random() for _ in vs];t=sum(w);q=sum((v*(a/t) for v,a in zip(vs,w)),Vector());N=(nm@p.normal).normalized();q=mw@q
        d=(N+Vector((random.gauss(0,.45),random.gauss(0,.45),random.gauss(0,.45)-.15))).normalized();L=largo*random.uniform(.6,1.1);d2=(d+Vector((random.gauss(0,.4),random.gauss(0,.4),random.gauss(0,.4)-.2))).normalized();pts.append((q-N*.004,q+d*L*.5,q+d*L*.5+d2*L*.5))
    ev.to_mesh_clear();cu.add_curves([3]*len(pts));co=[c for t in pts for v in t for c in v];cu.attributes['position'].data.foreach_set('vector',co)
    ra=cu.attributes.get('radius') or cu.attributes.new('radius','FLOAT','POINT');ra.data.foreach_set('value',[.0032,.0026,.0008]*len(pts))
    h=bpy.data.objects.new('pelo',cu);C.objects.link(h);cu.materials.append(m)
def regalo(l,p,m,mc,rz=0,mono=True):
    x,y,z=l;caja(l,(p[0],p[1],p[2]+z/2),m,.018,(0,0,rz));c,s=math.cos(rz),math.sin(rz)
    caja((x*1.012,y*.16,z*1.012),(p[0],p[1],p[2]+z/2),mc,.008,(0,0,rz));caja((x*.16,y*1.012,z*1.012),(p[0],p[1],p[2]+z/2),mc,.008,(0,0,rz))
    if mono:
        T=p[2]+z;q=min(x,y)*.34
        for k in range(6):
            a=rz+k*math.pi/3+.3;o=toro(q*.42,q*.10,(p[0]+math.cos(a)*q*.46,p[1]+math.sin(a)*q*.46,T+q*.30),mc,(math.pi/2-.0,-.45,a),(1,.62,1.9))
        esfera(q*.2,(p[0],p[1],T+q*.34),mc,(1,1,.8))
def caja_env(l,p,rz=0):
    x,y,z=l;caja(l,(p[0],p[1],p[2]+z/2),CARTON,.014,(0,0,rz));caja((x*1.006,y*.2,z*1.006),(p[0],p[1],p[2]+z/2),CINTA,.004,(0,0,rz))
    c,s=math.cos(rz),math.sin(rz);o=caja((.004,y*.3,z*.3),(p[0]+(x/2+.002)*c,p[1]+(x/2+.002)*s,p[2]+z*.4),BLANCO,.001,(0,0,rz))
def rack():
    for s in(-1,1):
        tubo([(-1.8,s*.66,2.33),(.3,s*.66,2.33)],.022,ORO,suave=False)
        for x in(-1.65,-.75,.15):tubo([(x,s*.70,2.12),(x,s*.66,2.33)],.018,ORO,suave=False)
    for x in(-1.65,-1.05,-.45,.15):tubo([(x,-.66,2.31),(x,.66,2.31)],.016,ORO,suave=False)
rack()
G1=mat('g1',(.62,.012,.025),.1,.3,.6);G2=mat('g2',(.02,.21,.09),.1,.3,.6);G3=mat('g3',(.88,.85,.78),0,.4,.3)
def luces(pts,cols,r=.034):
    tubo(pts,.009,VERDE,suave=False)
    for i,q in enumerate(pts):
        c=cols[i%len(cols)];esfera(r,(q[0],q[1],q[2]-.035),LUZ[c],(1,1,1.35),n=20);cil(.016,.03,(q[0],q[1],q[2]+.004),ORO,n=14,b=.003)
LUZ={'r':mat('lr',(.9,.01,.01),0,.15,1,(1,.02,.01),1.1),'v':mat('lv',(.05,.8,.2),0,.15,1,(.02,1,.12),.7),'o':mat('lo',(1,.7,.2),0,.15,1,(1,.45,.05),1.8),'a':mat('la',(.1,.35,1),0,.15,1,(.03,.2,1),1.2)}
if MODO=='navidad':
    # nieve en la base
    for q in[(-2.35,-.2,.62,.5,.24),(-2.1,1.35,.8,.42,.26),(-.7,1.62,.95,.22,.2),(.8,1.6,.8,.25,.17),(2.35,1.05,.45,.6,.2),(2.5,-.75,.32,.5,.14),(-2.45,-1.0,.36,.42,.15),(1.75,1.55,.6,.28,.16)]:
        ruido(esfera(1,(q[0],q[1],-.02),NIEVE,(q[2],q[3],q[4]),n=32),.16,.6,2)
    # carga: regalos
    regalo((.62,.62,.46),(-1.35,-.22,2.34),G1,ORO,.12);regalo((.5,.52,.6),(-.72,.12,2.34),NEG,ORO,-.15);regalo((.44,.44,.34),(-.55,-.42,2.34),G3,ROJOB,.3);regalo((.56,.44,.3),(-1.4,.42,2.34),G2,ORO,.05);regalo((.4,.36,.28),(-1.3,-.15,2.80),G3,ORO,.5)
    regalo((.5,.46,.42),(2.12,-1.18,0),G1,ORO,.4);regalo((.34,.34,.28),(1.62,-1.42,0),NEG,ORO,-.2)
    # gorro sobre la cabina
    def gorro(cx,cy,cz,R,inc):
        N=60;K=44;V=[];F=[];prev=None
        for i in range(N+1):
            t=i/N;r=R*(1-t)**.82*(1+.05*math.sin(t*13))+.012;ang=t*2.05
            # espina que se cae hacia atrás y al costado
            x=cx-R*1.55*(1-math.cos(ang))*.55;z=cz+R*1.62*math.sin(min(ang,1.9))/1.0*.95-max(0,t-.62)*R*1.2;y=cy-R*.9*t**2.2
            dx=-math.sin(ang)*.85;dz=math.cos(ang);n=Vector((dx,-.4*t,dz)).normalized();u=n.cross(Vector((0,1,0))).normalized();w=n.cross(u)
            for k in range(K):
                a=2*math.pi*k/K;rr=r*(1+.035*math.sin(5*a+t*9)*min(1,t*4));p=Vector((x,y,z))+u*math.cos(a)*rr+w*math.sin(a)*rr;V.append(tuple(p))
            prev=Vector((x,y,z))
        for i in range(N):
            for k in range(K):F.append((i*K+k,i*K+(k+1)%K,(i+1)*K+(k+1)%K,(i+1)*K+k))
        F.append(tuple(N*K+k for k in range(K)));o=malla(V,F,'gorro',ROJO);ruido(o,.03,.18,1)
        b=toro(R*1.0,R*.24,(cx,cy,cz-.0),BLANCO,(0,inc,0),(1,1,1.05));bpy.context.view_layer.update();pelo(b,26000,.075,BLANCO)
        p=esfera(R*.31,tuple(prev+Vector((-.03,0,-.05))),BLANCO,n=32);bpy.context.view_layer.update();pelo(p,14000,.085,BLANCO)
    gorro(.42,.0,2.30,.50,.10)
    # guirnalda y corona
    for s in(-1,1):
        P=[]
        for i in range(17):
            t=i/16;x=-1.95+t*2.75;P.append((x,s*(.875-.0),2.06-.085*abs(math.sin(t*math.pi*4))))
        luces(P,'rovoa' if False else 'rova')
    cor=toro(.23,.062,(2.255,0,.92),VERDE,(0,math.pi/2,0));bpy.context.view_layer.update();pelo(cor,9000,.07,VERDE)
    for k in range(9):
        a=2*math.pi*k/9;esfera(.03,(2.31,math.cos(a)*.23,.92+math.sin(a)*.23),ROJOB if k%2 else ORO,n=18)
    for s in(-1,1):toro(.06,.02,(2.33,s*.065,1.145),ROJOB,(0,math.pi/2,s*.3),(1,.7,1.6)) 
    esfera(.032,(2.345,0,1.14),ROJOB,n=18)
elif MODO=='anio':
    GL=mat('globo',(.86,.58,.18),1,.12,1)
    try:F=bpy.data.fonts.load('/home/claude/van/f.ttf')
    except Exception:F=None
    for i,ch in enumerate('2027'):
        cu=bpy.data.curves.new('n','FONT');cu.body=ch;cu.size=1.25;cu.extrude=.05;cu.bevel_depth=.075;cu.bevel_resolution=8;cu.align_x='CENTER';cu.offset=-.03
        if F:cu.font=F
        o=bpy.data.objects.new('n',cu);C.objects.link(o);cu.materials.append(GL);x=-1.78+i*.72;o.location=(x,.1,2.60+.06*(i%2));o.rotation_euler=(math.pi/2,(-.05,.05,-.04,.06)[i],.60);tubo([(x,.12,2.70),(x+.03,.1,2.5),(x,.08,2.32)],.008,ORO)
    regalo((.5,.46,.42),(2.12,-1.18,0),NEG,ORO,.4);regalo((.36,.34,.28),(1.62,-1.42,0),G3,ORO,-.2)
    CO=[ORO,mat('c1',(.9,.88,.8),0,.3),mat('c2',(.65,.4,.1),1,.3),mat('c3',(.02,.02,.02),.5,.3,1)]
    for i in range(190):
        r=random.random;p=(random.uniform(-2.6,2.6),random.uniform(-1.7,1.6),random.choice([.012,.012,random.uniform(2.3,3.7)]))
        s=random.uniform(.05,.085);caja((s,s*.55,.006),p,random.choice(CO),.002,(0,0,r()*6) if p[2]<.1 else (r()*6,r()*6,r()*6))
    for s in(-1,1):
        P=[(-1.95+i/16*2.75,s*.875,2.06-.085*abs(math.sin(i/16*math.pi*4))) for i in range(17)];luces(P,'o')
else:
    caja_env((.7,.62,.5),(-1.35,-.2,2.34),.08);caja_env((.55,.55,.42),(-.68,.1,2.34),-.12);caja_env((.42,.4,.3),(-.62,-.44,2.34),.2);caja_env((.5,.4,.3),(-1.4,.4,2.34),0);caja_env((.42,.4,.3),(-1.3,-.12,2.84),.35);caja_env((.55,.5,.42),(2.08,-1.18,0),.4);caja_env((.36,.34,.28),(1.58,-1.42,0),-.2)
# ── luz, cámara, render ──
def area(p,obj,tam,e,col=(1,1,1),ty=None):
    l=bpy.data.lights.new('a','AREA');l.energy=e;l.color=col;l.size=tam
    if ty:l.shape='RECTANGLE';l.size_y=ty
    o=bpy.data.objects.new('a',l);C.objects.link(o);o.location=p;o.rotation_euler=(Vector(obj)-Vector(p)).to_track_quat('-Z','Y').to_euler();return o
area((3.5,-5.5,6),(0,0,1),4,900,(1,.96,.9));area((6.5,1.5,3.2),(1.5,0,1),3,420,(1,.93,.82),1.4);area((-5,4,4.5),(0,0,1.2),3.5,700,(.80,.88,1));area((-3,-6,1.8),(-1,-1,1.1),4.5,330,(1,.9,.75),1.0);area((0,0,8),(0,0,0),5,380)
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.64,.68,1);w.node_tree.nodes['Background'].inputs[1].default_value=.55
cd=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cd);C.objects.link(co);S.camera=co
K={'a':((6.9,-9.2,3.9),(.05,0,1.28),68),'b':((5.2,-10.4,3.4),(0,0,1.25),66)}[CAM]
co.location=K[0];co.rotation_euler=(Vector(K[1])-Vector(K[0])).to_track_quat('-Z','Y').to_euler();cd.lens=K[2]
R=S.render;R.engine='CYCLES';S.cycles.samples=SAM;S.cycles.use_denoising=True;S.cycles.denoiser='OPENIMAGEDENOISE';S.cycles.max_bounces=8;R.film_transparent=True;R.resolution_x=RES;R.resolution_y=RES;R.image_settings.file_format='PNG';R.image_settings.color_mode='RGBA'
S.view_settings.view_transform='Khronos PBR Neutral';S.view_settings.exposure=EXPO
R.filepath=OUT;bpy.ops.render.render(write_still=True);print('OK',OUT)
