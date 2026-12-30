# Cartel de temporada del Dashboard (30-12-2026). Uso: python cartel.py navidad|anio ancho|movil salida.png anchoPx muestras
import sys,os
MODO_,FORMA,OUT_,RES_,SAM_=sys.argv[1:6]
AQ=os.path.dirname(os.path.abspath(__file__));src=open(os.path.join(AQ,'van.py') if os.path.exists(os.path.join(AQ,'van.py')) else os.path.join(AQ,'camioneta-render.py'),encoding='utf-8').read()
sys.argv=['x',MODO_,OUT_,RES_,SAM_];exec(src[:src.index('# ── luz, cámara, render ──')]);FU=os.environ.get('FUENTES','/home/claude/van/')
import bmesh
MOV=FORMA=='movil';NAV=MODO=='navidad'
bpy.context.view_layer.update()
# fuera la base redonda: la camioneta queda sobre la nieve
for o in list(C.objects):
    if o.name.startswith('losa'):bpy.data.objects.remove(o)
    elif o.name.startswith('caja') and abs(o.location.z-.004)<.002:bpy.data.objects.remove(o)
    elif NAV and o.type=='MESH' and o.data.materials and o.data.materials[0]==NIEVE and o.location.z<.1:bpy.data.objects.remove(o)
VAN=list(C.objects);E=bpy.data.objects.new('van',None);C.objects.link(E)
for o in VAN:o.parent=E
def area(p,obj,tam,e,col=(1,1,1),ty=None):
    l=bpy.data.lights.new('a','AREA');l.energy=e;l.color=col;l.size=tam
    if ty:l.shape='RECTANGLE';l.size_y=ty
    o=bpy.data.objects.new('a',l);C.objects.link(o);o.location=p;o.rotation_euler=(Vector(obj)-Vector(p)).to_track_quat('-Z','Y').to_euler();return o
# ── letras ──
LET=mat('letra',(.62,.006,.012),0,.30,.6,(1,.01,.02),.16) if NAV else mat('letra',(1,.60,.13),.62,.27,.6,(1,.55,.12),.42)
BOR=mat('borde',(1,.74,.30),1,.2,.4) if NAV else mat('borde',(.02,.022,.016),.3,.25,1)
NIE=mat('nieve2',(.96,.98,1),0,.55,sheen=.4)
def silueta(t,font,alto):
    # contorno unido de todas las letras (sin puntas ni cruces internas)
    from fontTools.ttLib import TTFont
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    from shapely import affinity
    F=TTFont(FU+font);gs=F.getGlyphSet();cm=F.getBestCmap();x=0;L=[];H=None
    def glifo(n):
        pe=DecomposingRecordingPen(gs);gs[n].draw(pe);cs=[];c=[]
        for op,a in pe.value:
            if op=='moveTo':c=[a[0]]
            elif op=='lineTo':c.append(a[0])
            elif op=='qCurveTo':
                P=list(a);p0=c[-1];on=[]
                for k in range(len(P)-1):
                    e=P[k+1] if k==len(P)-2 else ((P[k][0]+P[k+1][0])/2,(P[k][1]+P[k+1][1])/2)
                    for u in range(1,9):
                        u/=8;c.append(((1-u)**2*p0[0]+2*u*(1-u)*P[k][0]+u*u*e[0],(1-u)**2*p0[1]+2*u*(1-u)*P[k][1]+u*u*e[1]))
                    p0=e
            elif op=='curveTo':
                p0=c[-1];A,B,D=a
                for u in range(1,13):
                    u/=12;c.append(tuple((1-u)**3*p0[q]+3*u*(1-u)**2*A[q]+3*u*u*(1-u)*B[q]+u**3*D[q] for q in(0,1)))
            else:cs.append(c)
        g=None
        for c in sorted((Polygon(c).buffer(0) for c in cs if len(c)>3),key=lambda q:-q.area):
            g=c if g is None else (g.difference(c) if g.contains(c.representative_point()) else g.union(c))
        return g
    b=glifo(cm[ord('F')]).bounds;k=alto/(b[3]-b[1])
    for ch in t:
        n=cm[ord(ch)];g=glifo(n) if ch!=' ' else None
        if g is not None:L.append(affinity.translate(g,x,0))
        x+=F['hmtx'][n][0]
    g=affinity.scale(unary_union([q.buffer(3) for q in L]).buffer(-3),k,k,origin=(0,0));b=g.bounds;return affinity.translate(g,-(b[0]+b[2])/2,0)
def relieve(g,ex,by,m,p):
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='2D';cu.fill_mode='BOTH';cu.extrude=ex;cu.bevel_depth=by;cu.bevel_resolution=5
    for q in getattr(g,'geoms',[g]):
        for a in [q.exterior]+list(q.interiors):
            c=list(a.simplify(.004).coords)[:-1];sp=cu.splines.new('POLY');sp.points.add(len(c)-1)
            for i,(x,y) in enumerate(c):sp.points[i].co=(x,y,0,1)
            sp.use_cyclic_u=True;sp.use_smooth=True
    o=bpy.data.objects.new('t',cu);C.objects.link(o);cu.materials.append(m);o.location=p;o.rotation_euler=(math.pi/2,0,0);return o
def texto(t,cx,z0,alto,y=0,font='lobster.ttf',nieve=True):
    g=silueta(t,font,alto);dy=.16
    R=[relieve(g.buffer(-.055).buffer(.02),.24,.05,LET,(cx,y-.14,z0)),relieve(g.buffer(.13).buffer(-.05),.20,.05,BOR,(cx,y+dy,z0))]
    bpy.context.view_layer.update();w=R[1].dimensions.x
    if nieve:
        # nieve acumulada arriba de cada letra: se busca la superficie más alta por columna
        dg=bpy.context.evaluated_depsgraph_get();ob=R[1].evaluated_get(dg);me=bpy.data.meshes.new_from_object(ob);tmp=bpy.data.objects.new('tmp',me);C.objects.link(tmp);tmp.matrix_world=R[1].matrix_world.copy();bpy.context.view_layer.update();iv=tmp.matrix_world.inverted()
        bm=bmesh.new();paso=.045;x=cx-w/2;ant=None;top=z0+alto*1.6
        while x<cx+w/2:
            h=[]
            for yy in(-.1,.05,.2):
                a=iv@Vector((x,y+dy+yy-.05,top));d=(iv.to_3x3()@Vector((0,0,-1))).normalized();ok,p,n,_=tmp.ray_cast(a,d)
                if ok:
                    pw=tmp.matrix_world@p;nw=(tmp.matrix_world.to_3x3()@n).normalized();h.append((pw.z,nw.z))
            if h:
                z,nz=max(h)
                if nz>.45 and z>z0+alto*.3:
                    g=.105+.05*math.sin(x*3.1+1)*math.sin(x*1.3);r=g*(.55+.45*nz)
                    bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1,matrix=Matrix.Translation((x,y+.02,z+r*.35))@Matrix.Diagonal((r*1.25,.30,r,1)))
            x+=paso
        m2=bpy.data.meshes.new('nv');bm.to_mesh(m2);bm.free();bpy.data.objects.remove(tmp);nv=add(m2,'nv',NIE)
        rm=nv.modifiers.new('r','REMESH');rm.mode='VOXEL';rm.voxel_size=.028;rm.use_smooth_shade=True;sm=nv.modifiers.new('s','SMOOTH');sm.iterations=9;sm.factor=.6
    return w
def pino(x,y,h,luz=True,sem=0):
    rr=random.Random(sem);cil(h*.035,h*.25,(x,y,h*.1),CARTON);n=max(6,int(h*2.4));V=mat('pino%d'%sem,(.010,.075,.034),0,.8)
    for i in range(n):
        t=i/n;zb=h*(.14+.80*t);r=h*.30*(1-t)**.92+.05;hh=h*.24*(1-t*.5);N=44;P=[];Fc=[]
        for k in range(N):
            a=2*math.pi*k/N;q=r*(1+.13*(1 if k%2 else -1)+.06*rr.random());P.append((math.cos(a)*q,math.sin(a)*q,-.10*r*(1 if k%2 else .1)))
        P.append((0,0,hh));o=malla(P+[],[(k,(k+1)%N,N) for k in range(N)],'pi',V,False);o.location=(x,y,zb)
        s=malla([(a*.80,b*.80,c+hh*.17+.012) for a,b,c in P[:-1]]+[(0,0,hh+.02)],[(k,(k+1)%N,N) for k in range(N)],'pn',NIE);s.location=(x,y,zb)
        if luz:
            m=max(3,int(r*9))
            for k in range(m):
                a=2*math.pi*(k+.5*(i%2))/m+rr.random()*.3;esfera(.045,(x+math.cos(a)*r*1.0,y+math.sin(a)*r*1.0,zb-.02),LZ[rr.choice('ooorav' if NAV else 'oooo')],n=12)
    if luz:
        P=[];
        for k in range(10):
            a=math.pi/2+math.pi*k/5;q=.26 if k%2==0 else .11;P.append((math.cos(a)*q,math.sin(a)*q))
        o=malla([(a,-.05,b) for a,b in P]+[(a,.05,b) for a,b in P],[tuple(range(10)),tuple(range(19,9,-1))]+[(k,k+10,(k+1)%10+10,(k+1)%10) for k in range(10)],'es',LZ['e'],False);o.location=(x,y,h*1.03)
LZ={k:mat('z'+k,c,0,.3,0,e,s) for k,c,e,s in(('o',(1,.8,.4),(1,.52,.12),14),('r',(1,.1,.1),(1,.03,.02),9),('v',(.1,1,.3),(.04,1,.16),6),('a',(.2,.4,1),(.06,.22,1),9),('e',(1,.8,.3),(1,.60,.16),7))}
# ── composición ──
if MOV:
    w=max(texto('Felices' if NAV else 'Feliz',-.45,5.35,1.95),texto('Fiestas' if NAV else 'Año Nuevo',.25,2.95,1.95 if NAV else 1.75))
    ANC=11.9;ASP=1.25;E.location=(.1,-2.6,-.02);E.scale=(.98 if NAV else .84,)*3;cz=3.75
    for a in((0,1.2,5.6,1.3,2.85),(-3.9,.9,2.6,1.2,2.2),(4.1,.9,2.6,1.2,2.3)):ruido(esfera(1,(a[0],a[1],0),NIE,a[2:],n=48),.5,1.1,2)
    pino(-5.3,3.2,7.0,True,1);pino(5.4,3.4,7.6,True,2);regalo((1.0,1.0,.85),(-4.1,-2.6,0),G1 if NAV else NEG,ORO,.3);regalo((.75,.75,.6),(-3.3,-3.4,0),G2 if NAV else G3,ORO,-.2);regalo((.95,.95,.8),(4.4,-2.6,0),G3,ROJOB if NAV else ORO,.25);regalo((.65,.65,.55),(3.8,-3.5,0),G1 if NAV else NEG,ORO,-.3)
else:
    w=texto('Felices Fiestas' if NAV else 'Feliz Año 2027',3.1,.22,2.55 if NAV else 2.45);print('ancho',w)
    ANC=31.5;ASP=6.6;E.location=(3.1-w/2-3.6,-1.1,-.10);E.scale=(1.22 if NAV else 1.08,)*3;cz=2.08
    x0=3.1-w/2-3.55;x1=3.1+w/2
    for i,(x,y,h) in enumerate([(x0-3.6,1.6,4.0),(x0-5.6,3.2,5.0),(x0-1.2,4.5,4.4),(x1+1.9,1.5,4.0),(x1+3.9,3.0,5.0),(x1+5.9,1.2,3.4),(x0-7.6,1.2,3.4)]):
        if NAV or i!=2:pino(x-(0 if NAV or i in(3,4,5) else 1.1),y,h,True,i+3)
    for i,(x,d,m) in enumerate([(x1+.75,.95,G1),(x1+1.55,.7,G2),(x1+.35,.55,G3),(x1+3.2,.85,NEG),(x0-3.0,.8,G1),(x0-3.8,.6,G3),(x0-4.9,.75,G2)]):regalo((d,d,d*.8),(x,-1.6-.3*(i%2),0),m if NAV else (NEG,G3)[i%2],ORO if m!=G3 else ROJOB if NAV else ORO,.3*(-1)**i)
if not MOV:
    for k in range(16):ruido(esfera(1,(3.1-w/2+w*k/15,-.35,-.02),NIE,(1.0+.3*math.sin(k*2.1),.55,.30+.12*math.sin(k*1.7)),n=28),.12,.6,1)
E.rotation_euler=(0,0,-.60)
# suelo de nieve
N=(150,70) if not MOV else (90,90);LX,LY=(60,26) if not MOV else (30,30);V=[];Fc=[]
from mathutils import noise
for j in range(N[1]+1):
    for i in range(N[0]+1):
        x=-LX/2+LX*i/N[0];y=-8+LY*j/N[1];V.append((x,y,.16*noise.noise((x*.35,y*.4,1))+.05*noise.noise((x*1.3,y*1.3,4))-.06+max(0,y-5)*.05))
for j in range(N[1]):
    for i in range(N[0]):a=j*(N[0]+1)+i;Fc.append((a,a+1,a+N[0]+2,a+N[0]+1))
malla(V,Fc,'suelo',NIE)
# bosque nevado de fondo, fuera de foco
for i in range(26 if not MOV else 10):
    fx,fy,fh=random.uniform(-24,24) if not MOV else random.uniform(-9,9),random.uniform(9,13),random.uniform(2.2,4.0)
    if NAV or MOV or not(x0-4.5<fx*.78<x0+3.4):pino(fx,fy,fh,i%2==0,i+40)
# guirnaldas de luces arriba y destellos de fondo
def guir(y,z,caida,n,a,b,cols):
    P=[]
    for i in range(n*9+1):
        t=i/9;f=t-int(t);P.append((a+(b-a)*t/n,y,z-caida*4*f*(1-f)))
    tubo(P,.014,GOMA,suave=False)
    for i,q in enumerate(P):
        if i%3==1:esfera(.082,(q[0],q[1],q[2]-.1),LZ[cols[(i//3)%len(cols)]],(1,1,1.3),n=16)
if MOV:guir(1.2,8.15,.45,4,-7,7,'oroa' if NAV else 'o')
else:guir(.9,4.72,.55,9,-19,19,'oroa' if NAV else 'o')
rf=random.Random(5)
for i in range(150 if not MOV else 80):
    esfera(rf.uniform(.05,.12),(rf.uniform(-30,30) if not MOV else rf.uniform(-14,14),rf.uniform(14,24),rf.uniform(1.5,7)),LZ[rf.choice('oooor' if NAV else 'oooo')],n=10)
# luces
cx=0
area((cx-7,-15,10),(-2,0,2),6,2100,(1,.92,.82));area((15,-11,8),(6,0,2),5,1300,(1,.84,.62));area((0,7,9),(0,0,1.5),16,700,(.50,.68,1),3)
for xx in ((-9,-3,3,9) if not MOV else (-3,3)):area((xx,2.2,.35),(xx,6,1.6),2.2,60,(1,.62,.26))
area((0,-30,7),(0,0,2.5),16,450 if NAV else 1300,(1,.93,.82),7)
w_=bpy.data.worlds.new('w');S.world=w_;w_.use_nodes=True;bg=w_.node_tree.nodes['Background'];bg.inputs[0].default_value=(.10,.13,.15,1);bg.inputs[1].default_value=.30
# fondo: cielo verde oscuro de la marca
nt=mat('cielo',(0,0,0),0,1);t=nt.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Emission Strength'].default_value=1
tc=t.nodes.new('ShaderNodeTexCoord');sx=t.nodes.new('ShaderNodeSeparateXYZ');mr=t.nodes.new('ShaderNodeMapRange');cr=t.nodes.new('ShaderNodeValToRGB');mr.inputs[1].default_value=-1;mr.inputs[2].default_value=8.5
t.links.new(tc.outputs['Object'],sx.inputs[0]);t.links.new(sx.outputs[2],mr.inputs[0]);t.links.new(mr.outputs[0],cr.inputs[0]);t.links.new(cr.outputs[0],b.inputs['Emission Color'])
e=cr.color_ramp.elements;e[0].color=(.070,.055,.024,1);e[1].color=(.0045,.0075,.0050,1);q=e.new(.42);q.color=(.022,.030,.016,1)
malla([(-90,30,-5),(90,30,-5),(90,30,60),(-90,30,60)],[(0,1,2,3)],'cielo',nt,False)
cd=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cd);C.objects.link(co);S.camera=co
D=38 if not MOV else 24;co.location=(0,-D,cz+(2.1 if not MOV else 1.5));tg=Vector((0,0,cz));co.rotation_euler=(tg-co.location).to_track_quat('-Z','Y').to_euler();cd.sensor_width=36;cd.lens=36*D/ANC
cd.dof.use_dof=True;cd.dof.focus_distance=D;cd.dof.aperture_fstop=.45 if not MOV else .9
R=S.render;R.engine='CYCLES';S.cycles.samples=SAM;S.cycles.use_denoising=True;S.cycles.denoiser='OPENIMAGEDENOISE';S.cycles.max_bounces=6;R.film_transparent=False;R.resolution_x=RES;R.resolution_y=int(RES/ASP);R.image_settings.file_format='PNG'
S.view_settings.view_transform='Khronos PBR Neutral';S.view_settings.exposure=-.1
R.filepath=OUT;bpy.ops.render.render(write_still=True);print('OK',OUT)
