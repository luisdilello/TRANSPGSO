// Motor 3D del Centro de Control (23-12-2026).
// Escena del flujo de estados y motor común que usa también el mapa de comunas. Lo carga modules/dashboard-3d.js.
//  - Una sola pasada de dibujo con antialias por GPU, resplandor en 3 escalas, tono cinematográfico y piso con reflejo.
//  - Luz de entorno propia (sin archivos externos), modelos con bordes redondeados y piezas repetidas en lotes.
//  - Los flujos y las rutas se animan en la tarjeta gráfica; si el equipo va lento, la calidad baja sola.
// Solo lectura: no escribe nada en la base.
(function(){
if(window.__cc3dMotor)return;
var NIEBLA=0x1a1d13;

// ── Geometría ──
var _geos={};
function rbox(T,w,h,d,r,seg){
  r=Math.min(r==null?0.08:r,w/2.01,h/2.01,d/2.01);seg=seg||2;
  var S=seg*2+1,g=new T.BoxGeometry(1,1,1,S,S,S).toNonIndexed();
  var p=g.attributes.position,n=g.attributes.normal,hs=0.5/S,v=new T.Vector3(),q=new T.Vector3();
  var bx=w/2-r,by=h/2-r,bz=d/2-r;
  for(var i=0;i<p.count;i++){v.fromBufferAttribute(p,i);q.copy(v);q.x-=Math.sign(q.x)*hs;q.y-=Math.sign(q.y)*hs;q.z-=Math.sign(q.z)*hs;q.normalize();
    p.setXYZ(i,bx*Math.sign(v.x)+q.x*r,by*Math.sign(v.y)+q.y*r,bz*Math.sign(v.z)+q.z*r);n.setXYZ(i,q.x,q.y,q.z);}
  return g;
}
// Material único: color, rugosidad, metal y reflejo van en cada vértice, así una estación completa se dibuja de una vez.
var _uni=null;
function materialUnico(T){var m=new T.MeshStandardMaterial({vertexColors:true});m.onBeforeCompile=function(sh){
    sh.vertexShader='attribute vec3 rm;varying vec3 vRm;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRm=rm;');
    sh.fragmentShader='varying vec3 vRm;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>','float roughnessFactor=vRm.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vRm.y;')
      .replace('#include <envmap_common_pars_fragment>',T.ShaderChunk.envmap_common_pars_fragment.replace('uniform float envMapIntensity;','\n#define envMapIntensity vRm.z\n'));};m.userData.uni=true;return m;}
function simple(m){return _uni&&m.isMeshStandardMaterial&&!m.map&&!m.transparent&&!m.vertexColors&&!m.userData.uni&&m.side===0&&m.emissive.getHex()===0;}
function marcar(T,g,m,col){var n=g.attributes.position.count,i;if(col&&!g.attributes.color){var c=new Float32Array(n*3);for(i=0;i<n;i++){c[i*3]=m.color.r;c[i*3+1]=m.color.g;c[i*3+2]=m.color.b;}g.setAttribute('color',new T.BufferAttribute(c,3));}
  var a=new Float32Array(n*3);for(i=0;i<n;i++){a[i*3]=m.roughness;a[i*3+1]=m.metalness;a[i*3+2]=m.envMapIntensity;}g.setAttribute('rm',new T.BufferAttribute(a,3));return g;}
// Une varias piezas en una sola malla por material (menos trabajo para la tarjeta gráfica).
function Lote(T){
  var porMat=[],M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3();
  function lista(mat){for(var i=0;i<porMat.length;i++)if(porMat[i].mat===mat)return porMat[i].gs;var o={mat:mat,gs:[]};porMat.push(o);return o.gs;}
  var api={
    geo:function(g,mat,x,y,z,rx,ry,rz,s){var k=g.index?g.toNonIndexed():g.clone();E.set(rx||0,ry||0,rz||0);Q.setFromEuler(E);s=s==null?1:s;M.compose(P.set(x||0,y||0,z||0),Q,S.set(s,s,s));k.applyMatrix4(M);lista(mat).push(k);return api;},
    caja:function(w,h,d,mat,x,y,z,r,rx,ry,rz){return api.geo(rbox(T,w,h,d,r==null?0.06:r,Math.min(w,h,d)<.45?1:2),mat,x,y,z,rx,ry,rz);},
    cil:function(r1,r2,h,mat,x,y,z,rx,ry,rz,seg){return api.geo(new T.CylinderGeometry(r1,r2,h,seg||32),mat,x,y,z,rx,ry,rz);},
    unir:function(gs){return unir(T,gs);},
    fin:function(par,sombra){var u=[];porMat=porMat.filter(function(o){if(!simple(o.mat))return true;o.gs.forEach(function(g){u.push(marcar(T,g,o.mat,true));});return false;});if(u.length)porMat.push({mat:_uni,gs:u});return porMat.map(function(o){var m=new T.Mesh(unir(T,o.gs),o.mat);m.castShadow=sombra!==false&&!o.mat.transparent;m.receiveShadow=sombra!==false;par.add(m);return m;});}
  };return api;
}
function unir(T,gs){var n=0;gs.forEach(function(g){n+=g.attributes.position.count;});
  var conCol=gs.some(function(g){return g.attributes.color;}),p=new Float32Array(n*3),nn=new Float32Array(n*3),c=conCol?new Float32Array(n*3).fill(1):null,q=gs.every(function(g){return g.attributes.rm;})?new Float32Array(n*3):null,o=0;
  gs.forEach(function(g){p.set(g.attributes.position.array,o*3);nn.set(g.attributes.normal.array,o*3);if(g.attributes.color)c.set(g.attributes.color.array,o*3);if(q)q.set(g.attributes.rm.array,o*3);o+=g.attributes.position.count;g.dispose();});
  var r=new T.BufferGeometry();r.setAttribute('position',new T.BufferAttribute(p,3));r.setAttribute('normal',new T.BufferAttribute(nn,3));if(c)r.setAttribute('color',new T.BufferAttribute(c,3));if(q)r.setAttribute('rm',new T.BufferAttribute(q,3));return r;}
function pintada(T,g,col,x,y,z){g=g.index?g.toNonIndexed():g;var c=new T.Color(col),n=g.attributes.position.count,a=new Float32Array(n*3);for(var i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b;}g.setAttribute('color',new T.BufferAttribute(a,3));g.translate(x||0,y||0,z||0);return g;}

// ── Luz de entorno: estudio con paneles cálidos (da reflejos reales a metales y vidrios) ──
function entorno(T,ren){
  var s=new T.Scene(),geo=new T.BoxGeometry(1,1,1);
  var cuarto=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x2c3021,side:T.BackSide}));cuarto.scale.set(40,24,40);s.add(cuarto);
  function panel(col,i,w,h,d,x,y,z){var m=new T.MeshBasicMaterial({color:new T.Color(col).multiplyScalar(i)});var o=new T.Mesh(geo,m);o.scale.set(w,h,d);o.position.set(x,y,z);s.add(o);}
  panel('#fff3d8',9,16,0.3,10,0,11.5,2);panel('#ffe2a0',7,0.3,7,14,-19,3,2);panel('#f7dd8c',5,14,5,0.3,6,2,-19);panel('#fffaf0',5,0.3,9,5,19,4,6);panel('#10120b',1,40,0.3,40,0,-11.8,0);
  var pm=new T.PMREMGenerator(ren),rt=pm.fromScene(s,0.035);pm.dispose();s.traverse(function(o){if(o.material)o.material.dispose();});geo.dispose();
  return rt;
}

// ── Motor: dibujo, cámara, efectos y ajuste automático de calidad ──
function crearEscena(T,cont,opts){
  var W=cont.clientWidth||800,H=cont.clientHeight||420,movil=W<600;
  var ren;
  try{ren=new T.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});}
  catch(e1){ren=new T.WebGLRenderer({antialias:false,alpha:false,powerPreference:'default',failIfMajorPerformanceCaveat:false});}
  var dpr=Math.min(movil?2:1.75,window.devicePixelRatio||1),dpr0=dpr,nivel=0;
  ren.setPixelRatio(dpr);ren.setSize(W,H);
  if(T.ColorManagement)T.ColorManagement.legacyMode=false;
  ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.shadowMap.autoUpdate=false;ren.shadowMap.needsUpdate=true;
  ren.info.autoReset=false;
  var el=ren.domElement;cont.appendChild(el);el.style.display='block';el.style.cursor='grab';
  var sc=new T.Scene();sc.background=new T.Color(NIEBLA);sc.fog=new T.Fog(NIEBLA,opts.fogNear||70,opts.fogFar||150);
  var envRT=entorno(T,ren);if(opts.entorno!==false)sc.environment=envRT.texture;
  var cam=new T.PerspectiveCamera(opts.fov||30,W/H,opts.near||4,600);cam.layers.enable(1);cam.layers.enable(2);
  var fovB=opts.fov||30,ref=opts.ref||1.95,padR=0,padT=0;
  // En pantallas angostas se abre el ángulo para conservar el ancho de la escena; padR/padT dejan libre el espacio de los paneles.
  function ajustar(){
    padR=opts.pad?opts.pad().r||0:0;padT=opts.pad?opts.pad().t||0:0;
    var w=Math.max(80,W-padR),h=Math.max(80,H-padT),a=w/h,base=fovB*Math.PI/180;
    var f=a>=ref?base:Math.min(1.45,2*Math.atan(Math.tan(base/2)*ref/a));
    // campo de visión del cuadro completo para que la zona útil conserve el suyo
    cam.fov=2*Math.atan(Math.tan(f/2)*H/h)*180/Math.PI;cam.aspect=W/H;
    if(padR||padT)cam.setViewOffset(W,H,padR/2,-padT/2,W,H);else cam.clearViewOffset();
    cam.updateProjectionMatrix();}
  ajustar();
  var orb={az:opts.az||0,pol:opts.pol||0.95,r:opts.r||60,auto:!opts.quieto,target:new T.Vector3(opts.tx||0,opts.ty||0,opts.tz||0)};
  var meta={az:orb.az,pol:orb.pol,r:orb.r},base={az:orb.az,pol:orb.pol},vaiven=0,quietoDesde=0;
  try{if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)orb.auto=false;}catch(e){}
  function ubicar(){var sp=Math.sin(orb.pol);cam.position.set(orb.target.x+orb.r*sp*Math.sin(orb.az),orb.target.y+orb.r*Math.cos(orb.pol),orb.target.z+orb.r*sp*Math.cos(orb.az));cam.lookAt(orb.target);cam.updateMatrixWorld();}
  ubicar();
  sc.add(new T.HemisphereLight(0xfff4d6,0x14170e,opts.hemi==null?0.22:opts.hemi));
  var sol=new T.DirectionalLight(0xfff2da,opts.sol==null?0.92:opts.sol);sol.position.set(-26,46,30);sol.castShadow=true;sol.shadow.mapSize.set(movil?1024:2048,movil?1024:2048);sol.shadow.bias=-0.0006;sol.shadow.normalBias=0.04;sol.shadow.radius=5;
  var sh=sol.shadow.camera;sh.left=-46;sh.right=46;sh.top=36;sh.bottom=-36;sh.far=150;sc.add(sol);
  var rim=new T.DirectionalLight(0xf0cd62,0.28);rim.position.set(24,18,-40);sc.add(rim);
  // arrastre / zoom con inercia
  var drag=null;
  function lim(a){return opts.azMax==null?a:Math.max(base.az-opts.azMax,Math.min(base.az+opts.azMax,a));}
  function down(e){drag={x:e.clientX,y:e.clientY,az:meta.az,pol:meta.pol,x0:e.clientX,y0:e.clientY};el.style.cursor='grabbing';el.setPointerCapture&&el.setPointerCapture(e.pointerId);}
  function move(e){if(drag){vaiven=0;quietoDesde=performance.now();meta.az=lim(drag.az-(e.clientX-drag.x)*0.006);meta.pol=Math.max(0.25,Math.min(1.36,drag.pol-(e.clientY-drag.y)*0.005));}if(opts.onMove)opts.onMove(e);}
  function up(e){var d=drag;drag=null;el.style.cursor='grab';if(d&&e&&e.clientX!=null&&Math.abs(e.clientX-d.x0)+Math.abs(e.clientY-d.y0)<7&&opts.onClick)opts.onClick(e);}
  function wheel(e){if(!opts.libre&&!e.ctrlKey&&!document.fullscreenElement)return;e.preventDefault();meta.r=Math.max(opts.rMin||22,Math.min(opts.rMax||110,meta.r*(e.deltaY>0?1.1:0.91)));quietoDesde=performance.now();}
  el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);
  el.addEventListener('pointerleave',function(e){drag=null;el.style.cursor='grab';opts.onLeave&&opts.onLeave(e);});
  el.addEventListener('wheel',wheel,{passive:false});

  // ── Efectos: escena -> zonas brillantes -> 3 desenfoques -> composición final ──
  var post=null,espejo=null;
  var VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  var scO=new T.Scene(),camO=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial());quad.frustumCulled=false;scO.add(quad);
  function mat(u,fs){return new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:fs,depthTest:false,depthWrite:false,toneMapped:false});}
  var mBri=mat({t:{value:null},th:{value:opts.bloomTh||0.9}},'uniform sampler2D t;uniform float th;varying vec2 vUv;void main(){vec3 c=min(texture2D(t,vUv).rgb,vec3(6.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(th,th+.6,l),1.);}');
  var mBlu=mat({t:{value:null},d:{value:new T.Vector2()}},'uniform sampler2D t;uniform vec2 d;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb*.227;c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316;c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0702;gl_FragColor=vec4(c,1.);}');
  var mFin=mat({t:{value:null},b1:{value:null},b2:{value:null},b3:{value:null},k:{value:opts.bloom==null?0.8:opts.bloom},ex:{value:opts.exp||1.0},s:{value:0}},
    'uniform sampler2D t,b1,b2,b3;uniform float k,ex,s;varying vec2 vUv;'
    +'vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}'
    +'float az(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}'
    +'void main(){vec3 c=texture2D(t,vUv).rgb+(texture2D(b1,vUv).rgb*.55+texture2D(b2,vUv).rgb*.5+texture2D(b3,vUv).rgb*.6)*k;'
    +'vec2 q=vUv-.5;c*=1.-.42*smoothstep(.25,.95,length(q*vec2(1.05,1.25)));c=aces(c*ex);c=pow(c,vec3(1./2.2));'
    +'c+=(az(gl_FragCoord.xy+s)-.5)/210.;gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}');
  // Suavizado de bordes sobre la imagen final (FXAA con búsqueda de borde) + leve nitidez en las zonas planas.
  var mFx=mat({t:{value:null},p:{value:new T.Vector2()}},'uniform sampler2D t;uniform vec2 p;varying vec2 vUv;float L(vec2 o){return texture2D(t,vUv+o*p).a;}'
    +'void main(){vec4 c=texture2D(t,vUv);float m=c.a,n=L(vec2(0,1)),s=L(vec2(0,-1)),e=L(vec2(1,0)),w=L(vec2(-1,0));float hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w))),k=hi-lo;'
    +'if(k<max(.028,.085*hi)){vec3 b=(texture2D(t,vUv+vec2(0,1)*p).rgb+texture2D(t,vUv-vec2(0,1)*p).rgb+texture2D(t,vUv+vec2(1,0)*p).rgb+texture2D(t,vUv-vec2(1,0)*p).rgb)*.25;gl_FragColor=vec4(clamp(c.rgb+(c.rgb-b)*.35,0.,1.),1.);return;}'
    +'float ne=L(vec2(1,1)),nw=L(vec2(-1,1)),se=L(vec2(1,-1)),sw=L(vec2(-1,-1));'
    +'float f=clamp(abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-m)/k,0.,1.);f=smoothstep(0.,1.,f);f=f*f*.75;'
    +'float h=abs(n+s-2.*m)*2.+abs(ne+se-2.*e)+abs(nw+sw-2.*w),v=abs(e+w-2.*m)*2.+abs(ne+nw-2.*n)+abs(se+sw-2.*s);bool H=h>=v;'
    +'float a1=H?n:e,a2=H?s:w,g1=abs(a1-m),g2=abs(a2-m);vec2 q=H?vec2(0,p.y):vec2(p.x,0);float op=a1,gr=g1;if(g1<g2){q=-q;op=a2;gr=g2;}'
    +'vec2 u=vUv+q*.5,d=H?vec2(p.x,0):vec2(0,p.y);float El=(m+op)*.5,th=gr*.25,dp=0.,dn=0.,lp=0.,ln=0.;bool fp=false,fn=false;'
    +'for(int i=0;i<10;i++){float st=i<4?1.:(i<7?2.:4.);if(!fp){dp+=st;lp=texture2D(t,u+d*dp).a-El;fp=abs(lp)>=th;}if(!fn){dn+=st;ln=texture2D(t,u-d*dn).a-El;fn=abs(ln)>=th;}if(fp&&fn)break;}'
    +'float x=min(dp,dn);bool sg=(dp<=dn?lp:ln)>=0.;float eb=(sg==(m-El>=0.))?0.:.5-x/(dp+dn);gl_FragColor=vec4(texture2D(t,vUv+q*max(f,eb)).rgb,1.);}');
  function crearPost(){try{
    if(!ren.capabilities.isWebGL2||!(ren.extensions.has('EXT_color_buffer_float')||ren.extensions.has('EXT_color_buffer_half_float')))return;
    var pr=ren.getPixelRatio(),w=Math.max(8,Math.floor(W*pr)),h=Math.max(8,Math.floor(H*pr)),o={type:T.HalfFloatType};
    var rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:nivel>2?0:4}),ldr=new T.WebGLRenderTarget(w,h,{depthBuffer:false}),pares=[];
    [2,4,8].forEach(function(d){pares.push([new T.WebGLRenderTarget(Math.max(4,w/d/ (movil?1:1)|0),Math.max(4,h/d|0),o),new T.WebGLRenderTarget(Math.max(4,w/d|0),Math.max(4,h/d|0),o)]);});
    post={rt:rt,ldr:ldr,pares:pares,dispose:function(){rt.dispose();ldr.dispose();pares.forEach(function(p){p[0].dispose();p[1].dispose();});}};
  }catch(e){console.warn('[cc3d] sin efectos',e);post=null;}}
  function pasar(m,destino){quad.material=m;ren.setRenderTarget(destino);ren.render(scO,camO);}
  function dibujar(t){
    if(espejo&&nivel<2&&(nivel<1||cuadro%2))espejo.render();
    if(!post){ren.toneMapping=T.ACESFilmicToneMapping;ren.outputEncoding=T.sRGBEncoding;ren.setRenderTarget(null);ren.render(sc,cam);return;}
    ren.toneMapping=T.NoToneMapping;ren.outputEncoding=T.LinearEncoding;
    ren.setRenderTarget(post.rt);ren.render(sc,cam);
    {var ent=post.rt.texture;
      post.pares.forEach(function(p,i){
        if(i===0){mBri.uniforms.t.value=ent;pasar(mBri,p[0]);}else{mBlu.uniforms.t.value=ent;mBlu.uniforms.d.value.set(1/p[0].width,0);pasar(mBlu,p[0]);}
        for(var k=0;k<2;k++){var sp=1+k;mBlu.uniforms.t.value=p[0].texture;mBlu.uniforms.d.value.set(sp/p[0].width,0);pasar(mBlu,p[1]);mBlu.uniforms.t.value=p[1].texture;mBlu.uniforms.d.value.set(0,sp/p[0].height);pasar(mBlu,p[0]);}
        ent=p[0].texture;});}
    mFin.uniforms.t.value=post.rt.texture;mFin.uniforms.b1.value=post.pares[0][0].texture;mFin.uniforms.b2.value=post.pares[1][0].texture;mFin.uniforms.b3.value=post.pares[2][0].texture;mFin.uniforms.s.value=(t*37)%97;
    pasar(mFin,post.ldr);mFx.uniforms.t.value=post.ldr.texture;mFx.uniforms.p.value.set(1/post.ldr.width,1/post.ldr.height);pasar(mFx,null);
  }
  crearPost();

  // ── Piso con reflejo ──
  function crearEspejo(piso){
    var esc=0.5,rt=new T.WebGLRenderTarget(Math.max(8,W*esc|0),Math.max(8,H*esc|0),{type:post?T.HalfFloatType:T.UnsignedByteType}),vc=new T.PerspectiveCamera(),mTex=new T.Matrix4(),tg=new T.Vector3(),dir=new T.Vector3();
    vc.layers.set(0);
    espejo={rt:rt,mat:mTex,render:function(){
      cam.getWorldDirection(dir);tg.copy(cam.position).add(dir);
      vc.position.set(cam.position.x,-cam.position.y,cam.position.z);vc.up.set(0,-1,0);vc.up.set(-dir.x*dir.y,-(1-dir.y*dir.y),-dir.z*dir.y);vc.up.normalize();
      vc.lookAt(tg.x,-tg.y,tg.z);vc.near=cam.near;vc.far=cam.far;vc.updateMatrixWorld();vc.projectionMatrix.copy(cam.projectionMatrix);vc.projectionMatrix.elements[8]*=-1;vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
      mTex.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
      var bg=sc.background,fg=sc.fog,su=ren.shadowMap.needsUpdate;sc.background=null;piso.visible=false;ren.shadowMap.needsUpdate=false;
      ren.toneMapping=T.NoToneMapping;ren.outputEncoding=T.LinearEncoding;ren.setClearColor(0x000000,0);ren.setRenderTarget(rt);ren.clear();ren.render(sc,vc);ren.setRenderTarget(null);
      sc.background=bg;sc.fog=fg;piso.visible=true;ren.shadowMap.needsUpdate=su;},
      tam:function(){rt.setSize(Math.max(8,W*esc|0),Math.max(8,H*esc|0));}};
    return espejo;
  }

  // ── Bucle ──
  var vivo=true,visible=true,raf=0,t0=performance.now(),tick=null,cuadro=0,ultimo=0,med=[],malas=0;
  // Calidad automática. Orden de lo que se sacrifica: reflejo a media tasa -> sin reflejo y 30 cuadros parejos -> menos muestras.
  // Nunca se dibuja por debajo de la resolución de la pantalla ni se pierde el suavizado de bordes (antes se veía pixelado).
  var dprPant=Math.min(1,window.devicePixelRatio||1),extra=0,buenas=0;
  function aplicar(){ren.setPixelRatio(dpr);ren.setSize(W,H);if(post){post.dispose();post=null;}crearPost();E.nivel=nivel;if(E.onNivel)E.onNivel(nivel);if(E.onTam)E.onTam();}
  function bajar(){if(extra===1){extra=2;dpr=dpr0;aplicar();return;}nivel++;dpr=nivel===1?Math.max(dprPant,Math.min(dpr0,1.25)):Math.max(dprPant,Math.min(dpr0,movil?1.25:1));aplicar();console.info('[cc3d] calidad ajustada',nivel);}
  function subir(){extra=1;dpr=1.5;aplicar();}
  function loop(ts){raf=0;if(!vivo||!visible||document.hidden){ultimo=0;return;}raf=requestAnimationFrame(loop);
    var ahora=ts||performance.now();if(ultimo&&ahora-ultimo<(nivel>1?30:12.5))return;
    var dt=ultimo?ahora-ultimo:16;ultimo=ahora;
    // medición: ignora el arranque y los saltos por cambio de pestaña
    // se usa la mediana y se exigen dos tandas lentas seguidas: la carga inicial de la página no debe bajar la calidad
    cuadro++;if(ahora-t0>8000&&dt<400){med.push(dt);if(med.length>=90){med.sort(function(x,y){return x-y;});var md=med[45];med=[];malas=md>(nivel>1?48:extra===1?22:28)?malas+1:0;buenas=md<18?buenas+1:0;
      if(!window.__cc3dFijo){if(malas>=2&&nivel<3){malas=0;buenas=0;cuadro=0;bajar();}else if(buenas>=3&&nivel===0&&!extra&&!movil&&dpr0<1.4){buenas=0;malas=0;subir();}}}}
    var t=Math.max(0,(ahora-t0)/1000),s=Math.min(1,dt/1000*6);
    if(orb.auto&&!drag&&ahora-quietoDesde>6000){vaiven+=dt/1000;if(quietoDesde){meta.az+=(base.az-meta.az)*s*0.05;meta.pol+=(base.pol-meta.pol)*s*0.05;}}
    var az=meta.az+(orb.auto?Math.sin(vaiven*0.16)*(opts.vaiven||0):0);
    orb.az+=(az-orb.az)*s;orb.pol+=(meta.pol-orb.pol)*s;orb.r+=(meta.r-orb.r)*s;ubicar();
    tick&&tick(t,dt/1000);
    if(cuadro%(nivel>0?5:3)===1||cuadro<5)ren.shadowMap.needsUpdate=true;
    ren.info.reset();
    try{dibujar(t);}catch(e){if(!post)throw e;console.warn('[cc3d] efectos desactivados',e);try{post.dispose();}catch(e2){}post=null;}
  }
  function seguir(){if(!raf&&vivo)raf=requestAnimationFrame(loop);}
  var io=window.IntersectionObserver?new IntersectionObserver(function(en){visible=en[0].isIntersecting;if(visible)seguir();}):null;io&&io.observe(cont);
  function vis(){if(!document.hidden)seguir();}
  document.addEventListener('visibilitychange',vis);
  var ro=window.ResizeObserver?new ResizeObserver(function(){var w=cont.clientWidth,h=cont.clientHeight;if(!w||!h||(w===W&&h===H))return;W=w;H=h;ren.setSize(w,h);ajustar();if(post){post.dispose();post=null;}crearPost();if(espejo)espejo.tam();if(E.onTam)E.onTam();}):null;ro&&ro.observe(cont);
  el.addEventListener('webglcontextlost',function(e){e.preventDefault();opts.onLost&&opts.onLost();});
  var E={T:T,bajar:bajar,ren:ren,sc:sc,cam:cam,orb:orb,meta:meta,base:base,t0:t0,nivel:0,ubicar:ubicar,ajustar:ajustar,crearEspejo:crearEspejo,
    ancho:function(){return W-padR;},tam:function(){return {w:W,h:H,padR:padR,padT:padT};},
    setTick:function(f){tick=f;},start:seguir,uni:{t:{value:0}},
    irA:function(az,pol,r){meta.az=orb.az=base.az=az;meta.pol=orb.pol=base.pol=pol;meta.r=orb.r=r;ubicar();},
    destroy:function(){vivo=false;cancelAnimationFrame(raf);io&&io.disconnect();ro&&ro.disconnect();if(post){try{post.dispose();}catch(e){}post=null;}if(espejo)espejo.rt.dispose();envRT.dispose();[mBri,mBlu,mFin,mFx].forEach(function(m){m.dispose();});
      document.removeEventListener('visibilitychange',vis);
      sc.traverse(function(o){o.geometry&&o.geometry.dispose();if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(function(m){m.map&&m.map.dispose();m.dispose();});}});
      ren.dispose();el.remove();}};
  return E;
}
var _vp=null;
function proyectar(E,v,cont){_vp=_vp||v.clone();_vp.copy(v).project(E.cam);var s=E.tam();return{x:(_vp.x+1)/2*s.w,y:(1-_vp.y)/2*s.h,vis:_vp.z<1};}

// ── Fondo: cordillera, ciudad y piso ──
function fondo(T,E,opts){
  var sc=E.sc,uT=E.uni.t,oliva=new T.Color(NIEBLA);
  // cielo
  var cielo=new T.Mesh(new T.SphereGeometry(300,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{a:{value:new T.Color(0x0f120b)},b:{value:new T.Color(0x37361f)},n:{value:oliva}},
    vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 a,b,n;varying vec3 p;void main(){float h=max(p.y,0.);vec3 c=mix(n,a,smoothstep(0.02,.42,h));float g=exp(-h*13.)*(.35+.65*smoothstep(.1,-.9,p.z));c+=b*g*.55;gl_FragColor=vec4(c,1.);}'}));
  cielo.layers.set(1);sc.add(cielo);
  // cordillera de los Andes al fondo, dos planos
  function sierra(z,alto,semilla,col,nieve){var N=150,an=360,vs=[],ix=[],hs=[];
    for(var i=0;i<=N;i++){var x=(i/N-.5)*an,f=i/N*9+semilla;var y=(Math.sin(f*1.7)*.35+Math.sin(f*3.9+1.3)*.22+Math.sin(f*8.3+.4)*.12+Math.abs(Math.sin(f*17.+semilla))*.09+.62)*alto;
      vs.push(x,-1,z,x,Math.max(1,y),z);hs.push(0,1);if(i){var o=(i-1)*2;ix.push(o,o+2,o+1,o+1,o+2,o+3);}}
    var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('h',new T.Float32BufferAttribute(hs,1));g.setIndex(ix);
    var m=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,fog:false,uniforms:{c:{value:new T.Color(col)},n:{value:oliva},s:{value:nieve},al:{value:alto}},
      vertexShader:'attribute float h;varying float vH;varying vec3 vP;void main(){vH=h;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform vec3 c,n;uniform float s,al;varying float vH;varying vec3 vP;float r(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(r(i),r(i+vec2(1,0)),f.x),mix(r(i+vec2(0,1)),r(i+1.),f.x),f.y);}'
        +'void main(){float q=ns(vP.xy*vec2(.16,.10)+vP.y*.12)+.5*ns(vP.xy*vec2(.42,.2));vec3 k=mix(n,c,smoothstep(0.,.9,vP.y/al));float nv=smoothstep(.62,.95,vP.y/al+ (q-.75)*.35)*smoothstep(.55,1.,q);k+=vec3(.62,.57,.42)*nv*s;gl_FragColor=vec4(k,1.);}'}));
    m.layers.set(1);sc.add(m);}
  if(!opts.chico){sierra(-118,40,2.1,0x34381f,.16);sierra(-100,19,7.4,0x25291a,.06);}
  // ciudad: un solo lote, ventanas calculadas en la tarjeta gráfica
  var n=opts.chico?70:170,geo=new T.BoxGeometry(1,1,1);geo.translate(0,.5,0);
  var mt=new T.ShaderMaterial({fog:false,uniforms:{t:uT,n:{value:oliva},w:{value:new T.Color(0xffc873)}},
    vertexShader:'varying vec3 vL;varying vec3 vN;varying vec3 vE;varying float vS;varying float vD;void main(){vE=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vL=position*vE;vN=normal;vS=fract(instanceMatrix[3].x*3.17+instanceMatrix[3].z*1.31);vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader:'uniform vec3 n,w;uniform float t;varying vec3 vL,vN,vE;varying float vS,vD;float r(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2))+vS*61.)*43758.5);}'
      +'void main(){float lado=abs(vN.x)>.5?.72:1.;vec3 c=vec3(.021,.023,.014)*lado+vec3(.02,.018,.008)*smoothstep(0.,1.,vL.y/vE.y);if(abs(vN.y)<.5){vec2 u=vec2(abs(vN.x)>.5?vL.z:vL.x,vL.y)*vec2(1.7,1.5);vec2 i=floor(u),f=fract(u);float on=step(.71,r(i));float tit=step(.985,r(i+7.))*step(.5,sin(t*.7+r(i)*40.));float v=smoothstep(.16,.24,f.x)*smoothstep(.84,.76,f.x)*smoothstep(.24,.32,f.y)*smoothstep(.8,.72,f.y);c+=w*v*max(on*(.05+.26*r(i+3.)),tit*.4)*step(.4,vL.y)*step(vL.y,vE.y-.35);c+=vec3(.5,.4,.18)*smoothstep(.14,.0,vE.y-vL.y)*.09;}'
      +'c=mix(c,n,smoothstep(95.,190.,vD)*.9);gl_FragColor=vec4(c,1.);}'});
  var im=new T.InstancedMesh(geo,mt,n+4),M=new T.Matrix4(),q=new T.Quaternion(),k=0,sem=11,rnd=function(){sem=(sem*16807)%2147483647;return sem/2147483647;};
  for(var i=0;i<n;i++){var a=(-.5+i/(n-1))*Math.PI*1.16,fila=i%3,R=52+fila*9+rnd()*7,al=(1.6+Math.pow(rnd(),2.4)*8.5)*(1+fila*.22),an=2.2+rnd()*2.8;
    q.setFromAxisAngle(new T.Vector3(0,1,0),-a+(rnd()-.5)*.3);M.compose(new T.Vector3(Math.sin(a)*R*1.18,0,-Math.cos(a)*R),q,new T.Vector3(an,al,an*(.8+rnd()*.5)));im.setMatrixAt(k++,M);}
  // torre alta de Santiago
  [[4.6,14],[4,17.5],[3.3,20],[1.4,22]].forEach(function(x){q.identity();M.compose(new T.Vector3(30,0,-70),q,new T.Vector3(x[0],x[1],x[0]));im.setMatrixAt(k++,M);});
  im.frustumCulled=false;im.layers.set(1);sc.add(im);
  // piso
  var esp=opts.chico?null:{};
  var uP={t:uT,n:{value:oliva},tx:{value:null},m:{value:new T.Matrix4()},k:{value:0},g:{value:new T.Color(0xc8a84b)},px:{value:new T.Vector2(1,1)}};
  var piso=new T.Mesh(new T.PlaneGeometry(420,420),new T.ShaderMaterial({fog:false,uniforms:uP,
    vertexShader:'uniform mat4 m;varying vec3 vP;varying vec4 vR;varying vec3 vV;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vR=m*w;vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:'uniform vec3 n,g;uniform float t,k;uniform sampler2D tx;uniform vec2 px;varying vec3 vP,vV;varying vec4 vR;'
      +'float ln(vec2 p,float s,float a){vec2 q=p/s;vec2 f=abs(fract(q-.5)-.5)/fwidth(q);return (1.-min(min(f.x,f.y)/a,1.));}'
      +'void main(){float d=length(vP.xz*vec2(.86,1.12));vec3 c=mix(vec3(.030,.034,.019),n*.72,smoothstep(8.,62.,d));'
      +'float at=smoothstep(58.,14.,d);c+=g*(ln(vP.xz,2.5,1.1)*.018+ln(vP.xz,10.,1.3)*.05)*at;'
      +'float on=mod(t*9.,96.);c+=g*.05*exp(-pow((d-on)/2.2,2.))*smoothstep(60.,20.,d);'
      +'if(k>0.){vec2 u=vR.xy/vR.w;vec3 r=texture2D(tx,u).rgb*.24;for(int i=0;i<8;i++){float a=float(i)*.785;float q=(i%2==0)?1.6:3.2;r+=texture2D(tx,u+vec2(cos(a),sin(a))*px*q).rgb*.095;}'
      +'float fr=pow(1.-max(dot(normalize(vV),vec3(0,1,0)),0.),2.2);c+=min(r,vec3(2.))*(.07+.42*fr)*k;}'
      +'c=mix(c,n,smoothstep(60.,150.,d));gl_FragColor=vec4(c,1.);}',extensions:{derivatives:true}}));
  piso.rotation.x=-Math.PI/2;piso.layers.set(2);sc.add(piso);
  if(esp){esp=E.crearEspejo(piso);uP.tx.value=esp.rt.texture;uP.m.value=esp.mat;uP.k.value=1;var s=E.tam();uP.px.value.set(2/s.w,2/s.h);E.onNivel=function(nv){if(nv>=2)uP.k.value=0;};}
  var som=new T.Mesh(new T.PlaneGeometry(130,90),new T.ShadowMaterial({opacity:.5,color:0x050603}));som.rotation.x=-Math.PI/2;som.position.y=.012;som.receiveShadow=true;som.layers.set(2);sc.add(som);
  return piso;
}

// ── Vista: flujo de estados ──
// 10-11-2026: cada estado cae en una estación, así las estaciones suman el total del período.
var ORDEN=['en_bodega','en_bodega_fecha','en_ruta','entregado','reprogramado','cancelado'];
function montarFlujo(T,cont,cnt,ui){
  var titulo=ui.titulo,nodoDe=ui.nodoDe;_uni=materialUnico(T);
  var clicables=[],ray=new T.Raycaster(),ptr=new T.Vector2(),hov=null;
  var chico=(cont.clientWidth||900)<600;
  function quien(e){var b=E.ren.domElement.getBoundingClientRect();ptr.x=(e.clientX-b.left)/b.width*2-1;ptr.y=-(e.clientY-b.top)/b.height*2+1;ray.setFromCamera(ptr,E.cam);var h=ray.intersectObjects(clicables,false)[0];return h?h.object.userData.k:null;}
  var ultMov=0;
  var E=crearEscena(T,cont,{r:chico?92:82,pol:chico?0.98:1.15,az:-0.2,ty:chico?1:2.6,tz:chico?3:1.5,tx:1,fov:chico?30:27,ref:chico?1.5:2.12,rMin:40,rMax:130,azMax:0.95,vaiven:0.085,bloom:.6,bloomTh:1.05,exp:1.15,fogNear:110,fogFar:260,pad:ui.pad,onLost:ui.onLost,
    onMove:function(e){var a=performance.now();if(a-ultMov<50)return;ultMov=a;var k=quien(e);if(k!==hov){hov=k;E.ren.domElement.style.cursor=k?'pointer':'grab';labs.forEach(function(L){L.el.classList.toggle('on',L.k===k);});}},
    onLeave:function(){hov=null;labs.forEach(function(L){L.el.classList.remove('on');});},
    onClick:function(e){if(ui.onNodo)ui.onNodo(quien(e));}});
  var uT=E.uni.t;
  fondo(T,E,{chico:chico});
  var nodos={
    en_bodega:{p:[-28,0,7],c:'#4aa3c8',l:'En bodega'},
    en_bodega_fecha:{p:[-20.5,0,-14],c:'#5b8def',l:'Bodega por fecha'},
    en_ruta:{p:[-7,0,4],c:'#e8b84a',l:'En ruta'},
    entregado:{p:[16,0,-14.5],c:'#36c47f',l:'Entregado'},
    reprogramado:{p:[30,0,2],c:'#b06ad6',l:'Reprogramado'},
    cancelado:{p:[13.5,0,17],c:'#e0473f',l:'Cancelado y retorno'}};
  var finales=['entregado','reprogramado','cancelado'],vals={},det={},salieron=0;
  function cargar(c){ORDEN.forEach(function(k){vals[k]=0;});det={};Object.keys(c||{}).forEach(function(e){var k=nodoDe(e);if(k){vals[k]+=c[e]||0;det[e]=(det[e]||0)+(c[e]||0);}});salieron=vals.en_ruta+vals.entregado+vals.reprogramado+vals.cancelado;}
  cargar(cnt);
  var fmt=function(n){return Math.round(n||0).toLocaleString('es-CL');};
  function subNodo(k){
    if(k==='en_ruta')return 'salieron '+fmt(salieron);
    if(k==='en_bodega_fecha')return 'esperan su fecha de entrega';
    if(k==='cancelado'){var p=[[det.cancelado,'cancel.'],[det.retorno,'retorno'],[det.en_bodega_cancelado,'bod. canc.'],[det.siniestro,'siniestro']].filter(function(x){return x[0];});if(p.length>1||(p.length===1&&p[0][1]!=='cancel.'))return p.map(function(x){return fmt(x[0])+' '+x[1];}).join(' · ');}
    return '';}

  // Materiales
  function M(col,o){return new T.MeshStandardMaterial(Object.assign({color:col,roughness:.5,metalness:.05,envMapIntensity:.62},o||{}));}
  function L(col,i){return new T.MeshBasicMaterial({color:new T.Color(col).multiplyScalar((i||2)*.8),fog:false});}
  var perla=M(0xd8d1bd,{roughness:.55}),hueso=M(0xcfc7b0,{roughness:.6}),grafito=M(0x24281c,{roughness:.38,metalness:.55}),negro=M(0x12140d,{roughness:.5,metalness:.3}),
    acero=M(0xc9cbc4,{roughness:.22,metalness:.95}),oro=M(0xe0b64a,{roughness:.3,metalness:.85,envMapIntensity:1.7}),vidrio=M(0x0d1210,{roughness:.06,metalness:.9,envMapIntensity:1.5}),calida=L('#ffcf7a',1.7),blancaL=L('#fff3d2',2.4);
  var animables=[],grupos={},est={};
  function tex(w,h,f){var c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;return t;}
  function lamina(t,w,h,par,x,y,z,ry,rx,o){var m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial(Object.assign({map:t,roughness:.5,metalness:.05,transparent:true},o||{})));m.position.set(x,y,z);m.rotation.set(rx||0,ry||0,0,'YXZ');par.add(m);return m;}

  // Logo TransPgso con volumen: capas recortadas con la forma del logo (oscuras atrás, dorada al frente) y un brillo que lo recorre.
  var tLogo=new T.Texture();tLogo.encoding=T.sRGBEncoding;tLogo.anisotropy=8;
  (function(){var im=new Image();im.onload=function(){try{var cv=document.createElement('canvas');cv.width=1024;cv.height=Math.round(1024*im.height/im.width);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);tLogo.image=cv;tLogo.needsUpdate=true;logos.forEach(function(o){o.visible=true;});E.ren.shadowMap.needsUpdate=true;}catch(e){}};im.src='vendor/logo-transparente.png';})();
  var logos=[];
  function logo3D(an,fondoL,capas,luz){var al=an*526/896,o=new T.Group(),ps=[],us=[],no=[],co=[],ix=[];
    for(var i=0;i<capas;i++){var z=-fondoL+fondoL*i/capas,b=i*4,k=.34+.3*i/capas;ps.push(-an/2,-al/2,z,an/2,-al/2,z,an/2,al/2,z,-an/2,al/2,z);us.push(0,0,1,0,1,1,0,1);for(var j=0;j<4;j++){no.push(0,0,1);co.push(k,k*.86,k*.62);}ix.push(b,b+1,b+2,b,b+2,b+3);}
    var ge=new T.BufferGeometry();ge.setAttribute('position',new T.Float32BufferAttribute(ps,3));ge.setAttribute('normal',new T.Float32BufferAttribute(no,3));ge.setAttribute('uv',new T.Float32BufferAttribute(us,2));ge.setAttribute('color',new T.Float32BufferAttribute(co,3));ge.setIndex(ix);
    var at=new T.Mesh(ge,new T.MeshStandardMaterial({map:tLogo,vertexColors:true,alphaTest:.28,alphaToCoverage:true,side:T.DoubleSide,roughness:.4,metalness:.35}));at.castShadow=true;o.add(at);
    var mf=new T.MeshStandardMaterial({map:tLogo,transparent:true,depthWrite:false,roughness:.32,metalness:.3,emissive:0xffffff,emissiveMap:tLogo,emissiveIntensity:.24*luz});
    mf.onBeforeCompile=function(sh){sh.uniforms.tB=uT;sh.fragmentShader='uniform float tB;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat bB=fract(tB*.16)*2.6-.8-(vUv.x+vUv.y*.35);totalEmissiveRadiance+=diffuseColor.rgb*exp(-bB*bB*110.)*1.5;');};
    var fr=new T.Mesh(new T.PlaneGeometry(an,al),mf);fr.position.z=.004;fr.renderOrder=3;o.add(fr);o.visible=false;logos.push(o);return o;}

  var oroV=M(0xc8973a,{roughness:.27,metalness:.8,envMapIntensity:1.25});
  // Marco dorado: cuatro barras por el borde (el centro queda negro).
  function marco(l,w,d,y,x,z,a,g,m){l.caja(w,g,a,m,x,y,z+d/2-a/2,.03).caja(w,g,a,m,x,y,z-d/2+a/2,.03).caja(a,g,d,m,x-w/2+a/2,y,z,.03).caja(a,g,d,m,x+w/2-a/2,y,z,.03);}
  // ── Detalle (30-12-2026) ── piezas pintadas por vértice: muchas piezas chicas en una sola malla.
  var mPz=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.04,envMapIntensity:.55}),mPm=new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.8,envMapIntensity:1.15});
  function Pz(){var gs=[],Mx=new T.Matrix4(),Q=new T.Quaternion(),Eu=new T.Euler(),P=new T.Vector3(),S=new T.Vector3();
    var api={geo:function(g,col,x,y,z,rx,ry,rz,sx,sy,sz){g=g.index?g.toNonIndexed():g;if(g.attributes.uv)g.deleteAttribute('uv');Eu.set(rx||0,ry||0,rz||0);Q.setFromEuler(Eu);Mx.compose(P.set(x||0,y||0,z||0),Q,S.set(sx||1,sy||sx||1,sz||sx||1));g.applyMatrix4(Mx);gs.push(pintada(T,g,col));return api;},
      caja:function(w,h,d,col,x,y,z,rx,ry,rz){return api.geo(new T.BoxGeometry(w,h,d),col,x,y,z,rx,ry,rz);},
      red:function(w,h,d,rr,col,x,y,z,rx,ry,rz){return api.geo(rbox(T,w,h,d,rr,1),col,x,y,z,rx,ry,rz);},
      cil:function(a,b,h,col,x,y,z,rx,ry,rz,seg){return api.geo(new T.CylinderGeometry(a,b,h,seg||14),col,x,y,z,rx,ry,rz);},
      esf:function(q,col,x,y,z,sx,sy,sz){return api.geo(new T.SphereGeometry(q,12,9),col,x,y,z,0,0,0,sx||1,sy||1,sz||1);},
      fin:function(par,m,lejos){gs.forEach(function(g){marcar(T,g,m||mPz);});var o=new T.Mesh(unir(T,gs),_uni);if(lejos)o.layers.set(1);o.castShadow=o.receiveShadow=true;par.add(o);return o;}};return api;}
  // Persona: cuerpo + dos brazos que se mueven. Uniforme TransPgso por defecto (negro con dorado).
  function persona(par,o){o=o||{};var g=new T.Group(),ro=o.ropa||'#23271a',de=o.detalle||'#d9b553',pa=o.pantalon||'#14160f',pi=o.piel||'#c98d63',b=Pz();
    b.red(.2,.74,.22,.07,pa,-.13,.42,0).red(.2,.74,.22,.07,pa,.13,.42,0).red(.22,.12,.36,.05,'#0c0d09',-.13,.07,.05).red(.22,.12,.36,.05,'#0c0d09',.13,.07,.05)
      .red(.56,.72,.32,.12,ro,0,1.13,0).caja(.575,.07,.335,de,0,1.02,0).red(.16,.12,.16,.04,pi,0,1.52,0).esf(.19,pi,0,1.7,.01,1,1.12,1);
    if(o.pelo)b.esf(.205,o.pelo,0,1.77,-.03,1.03,.92,1.03).esf(.12,o.pelo,0,1.62,-.14,1.3,1.5,.8);else b.cil(.2,.205,.13,ro,0,1.83,0).caja(.3,.03,.2,de,0,1.78,.23).caja(.13,.08,.02,de,0,1.84,.2);
    b.esf(.022,'#15120c',-.07,1.72,.18).esf(.022,'#15120c',.07,1.72,.18);if(o.extra)o.extra(b);b.fin(g,null,1);
    function brazo(lado){var h=new T.Group(),k=Pz();k.red(.15,.42,.17,.06,ro,0,-.19,0).red(.12,.34,.13,.05,pi,0,-.5,.02).esf(.075,pi,0,-.68,.03);k.fin(h,null,1);h.position.set(lado*.36,1.42,0);g.add(h);return h;}
    var iz=brazo(-1),dr=brazo(1);g.position.set(o.x||0,o.y||0,o.z||0);g.rotation.y=o.ry||0;g.scale.setScalar(o.s||1.12);par.add(g);return{g:g,iz:iz,dr:dr};}
  function cajita(b,w,h,d,x,y,z,ry,tono){b.caja(w,h,d,tono||'#a87440',x,y,z,0,ry).caja(w*.22,h*1.012,d*1.012,'#cfae78',x,y,z,0,ry).caja(w*.3,.012,d*.26,'#f1ece0',x,y+h/2+.004,z,0,ry);return b;}
  // Humo suave: 4 nubecitas por punto
  var tHumo=tex(64,64,function(x){var g=x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(255,248,230,.75)');g.addColorStop(1,'rgba(255,248,230,0)');x.fillStyle=g;x.fillRect(0,0,64,64);});
  function humo(par,x,y,z,o){var n=o.n||4,ps=[];for(var i=0;i<n;i++){var sp=new T.Sprite(new T.SpriteMaterial({map:tHumo,transparent:true,opacity:0,depthWrite:false,fog:false,color:o.c||'#b9b39c'}));sp.layers.set(2);par.add(sp);ps.push(sp);}
    animables.push(function(t){ps.forEach(function(q,i){var f=(t*(o.v||.28)+i/n)%1;q.position.set(x+(o.dx||0)*f+Math.sin(t*1.3+i*2)*.1*f,y+(o.dy||1.8)*f,z+(o.dz||0)*f);q.scale.setScalar((o.e||.5)+f*(o.k||1.1));q.material.opacity=(o.a||.3)*Math.sin(f*Math.PI);});});}
  function haloLuz(par,col,r,x,y,z,a){var sp=new T.Sprite(new T.SpriteMaterial({map:tHumo,transparent:true,opacity:a||.5,depthWrite:false,fog:false,color:col,blending:T.AdditiveBlending}));sp.scale.setScalar(r);sp.position.set(x,y,z);sp.layers.set(2);par.add(sp);return sp;}
  function piso(par,k,f,o){var t=chico?tex(512,512,function(x){x.scale(.5,.5);f(x);}):tex(1024,1024,f);var m=new T.Mesh(new T.CircleGeometry(5.42,72),new T.MeshStandardMaterial(Object.assign({map:t,roughness:.85,metalness:.05,envMapIntensity:.35},o||{})));m.rotation.x=-Math.PI/2;m.position.y=.606;m.receiveShadow=true;par.add(m);return t;}
  function ruido(x,n,c,a,b){for(var i=0;i<n;i++){x.fillStyle=c[i%c.length];x.globalAlpha=a*Math.random();var q=b*(.4+Math.random());x.fillRect(Math.random()*1024,Math.random()*1024,q,q);}x.globalAlpha=1;}
  function engrane(l,m,R,n,e,x,y,z){var f=new T.Shape();for(var i=0;i<n;i++){var a=i/n*Math.PI*2,p=Math.PI*2/n;[[0,R],[.22,R],[.32,R*1.16],[.62,R*1.16],[.72,R]].forEach(function(q,j){var w=a+q[0]*p;f[i||j?'lineTo':'moveTo'](Math.cos(w)*q[1],Math.sin(w)*q[1]);});}f.closePath();
    for(i=0;i<5;i++){var h=new T.Path(),aa=i/5*Math.PI*2;h.absarc(Math.cos(aa)*R*.58,Math.sin(aa)*R*.58,R*.2,0,Math.PI*2);f.holes.push(h);}
    var o=new T.Mesh(new T.ExtrudeGeometry(f,{depth:e,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:1,curveSegments:10}),m);o.castShadow=true;o.position.set(x,y,z);l.add(o);return o;}

  // Modelos
  var MOD={
    // 30-12-2026: bodega negra y dorada con el logo en volumen sobre el techo (pedido de Luis).
    en_bodega:function(g){var l=Lote(T),mu=M(0x23271b,{roughness:.42,metalness:.45,envMapIntensity:.95}),lis=M(0x33382a,{roughness:.4,metalness:.5}),neon=L('#ffcf80',1.35);
      l.caja(8.9,.3,5.7,negro,0,.15,0,.08);marco(l,8.96,5.76,.27,0,0,.12,.09,oroV);
      l.caja(8.2,3.6,5,mu,0,2.05,0,.12);for(var v=0;v<9;v++)l.caja(.06,3.1,.06,lis,4.12,2,-2+v*.5,.02);
      l.caja(8.62,.42,5.42,negro,0,3.92,0,.1);marco(l,8.74,5.54,3.74,0,0,.14,.12,oroV);marco(l,8.74,5.54,4.13,0,0,.16,.1,oroV);
      [-4,-1.33,1.33,4].forEach(function(x){l.caja(.3,3.35,.3,oroV,x,2.05,2.5,.06);});l.caja(.3,3.35,.3,oroV,4.05,2.05,-2.45,.06);
      [-2.66,0,2.66].forEach(function(x,i){l.caja(2.2,2.5,.14,negro,x,1.55,2.5,.05).caja(2.3,.12,.2,oroV,x,2.86,2.55,.04).caja(2.05,.2,.6,negro,x,.4,2.78,.05).caja(2.05,.06,.62,oroV,x,.5,2.79,.02);
        if(i===1){l.caja(1.9,2.2,.1,calida,x,1.55,2.53,.03).caja(.62,.5,.3,M(0x9c6b38,{roughness:.8}),x-.5,.78,2.62,.03).caja(.62,.5,.3,M(0x9c6b38,{roughness:.8}),x+.15,.78,2.62,.03).caja(.55,.45,.3,M(0xb07c44,{roughness:.8}),x-.2,1.26,2.62,.03);}
        else for(var j=0;j<8;j++)l.caja(1.92,.2,.1,j%2?lis:mu,x,.72+j*.265,2.56,.04);
        l.caja(.5,.1,.3,negro,x,3.25,2.66,.03).caja(.42,.05,.2,neon,x,3.19,2.68,.02);});
      l.caja(8.4,.07,.07,neon,0,3.6,2.62,.02).caja(.07,.07,5.1,neon,4.24,3.6,0,.02);
      l.caja(7.4,.26,1.1,negro,0,4.3,.9,.07);marco(l,7.5,1.2,4.42,0,.9,.1,.07,oroV);[-1.6,1.2].forEach(function(x){l.cil(.1,.1,1.2,grafito,x,4.95,.45,.32);});
      [[-2.9,-1.5],[-1.2,-1.5],[2.6,-1.5]].forEach(function(q){l.caja(1.15,.42,1.15,grafito,q[0],4.35,q[1],.07).cil(.38,.38,.1,acero,q[0],4.6,q[1]);});l.fin(g);
      var lg=logo3D(chico?8.2:9.8,.55,12,1);lg.position.set(chico?.7:0,chico?6.9:7.36,.95);g.add(lg);animables.push(function(t){lg.rotation.y=Math.sin(t*.55)*.1+.05;});
      // grúa horquilla que entra y sale con carga, y un operario revisando
      var gr=new T.Group(),q=Pz(),ho=new T.Group(),k=Pz(),qm=Pz();
      q.red(1.25,.5,.85,.1,'#c8973a',-.1,.5,0).red(.5,.55,.8,.1,'#1b1e14',-.58,.72,0).caja(.08,1.2,.06,'#1b1e14',.32,1.3,.36).caja(.08,1.2,.06,'#1b1e14',.32,1.3,-.36).caja(.08,1.2,.06,'#1b1e14',-.6,1.3,.36).caja(.08,1.2,.06,'#1b1e14',-.6,1.3,-.36).caja(1.1,.07,.86,'#1b1e14',-.14,1.92,0).red(.36,.42,.4,.1,'#23271a',-.2,1.0,0).esf(.15,'#c98d63',-.18,1.42,0).cil(.16,.165,.1,'#23271a',-.18,1.53,0).caja(.18,.02,.22,'#d9b553',-.04,1.5,0);
      [[.38,.4],[.38,-.4],[-.5,.4],[-.5,-.4]].forEach(function(w){q.cil(.24,.24,.18,'#0d0e0a',w[0],.24,w[1],Math.PI/2).cil(.11,.11,.2,'#c8973a',w[0],.24,w[1],Math.PI/2);});q.fin(gr);
      qm.caja(.07,1.9,.09,'#8d8f86',.62,1.05,.28).caja(.07,1.9,.09,'#8d8f86',.62,1.05,-.28).caja(.05,.08,.6,'#8d8f86',.62,1.98,0);qm.fin(gr,mPm);
      k.caja(.95,.05,.1,'#70736a',1.15,.1,.22).caja(.95,.05,.1,'#70736a',1.15,.1,-.22).caja(.9,.09,.9,'#8a6536',1.2,.18,0);cajita(k,.78,.6,.8,1.2,.53,0,0);cajita(k,.55,.42,.6,1.18,1.04,.05,.2,'#b17e49');k.fin(ho);gr.add(ho);
      var bz=haloLuz(gr,'#ffb02e',1.3,-.14,2.1,0,.6);gr.scale.setScalar(1.12);g.add(gr);
      animables.push(function(t){var f=(t*.075)%1,x,giro=0,al=.12;if(f<.42){var a=f/.42;a=a*a*(3-2*a);x=-3.9+a*4.6;al=.05+.28*Math.sin(a*Math.PI);}else if(f<.5){x=.7;al=.05+.5*Math.sin((f-.42)/.08*Math.PI);}else if(f<.92){var b=(f-.5)/.42;b=b*b*(3-2*b);x=.7-b*4.6;}else x=-3.9;
        gr.position.set(x,.02,4.55+Math.sin(x*.5)*.12);gr.rotation.y=giro+Math.cos(x*.5)*-.05;ho.position.y=al;bz.material.opacity=.25+.55*Math.max(0,Math.sin(t*7));});
      var op=persona(g,{x:-1.15,z:3.35,ry:.35,extra:function(b){b.red(.34,.46,.04,.02,'#0e1110',.1,1.2,.42,-.5).caja(.29,.38,.02,'#ffe2a0',.1,1.215,.445,-.5);}});op.iz.rotation.set(-1.05,0,.35);
      animables.push(function(t){op.dr.rotation.set(-1.15+Math.sin(t*2.6)*.12,0,-.3+Math.sin(t*1.9)*.08);op.g.rotation.y=.35+Math.sin(t*.5)*.35;});
      return 10.3;},
    // Calendario con espiral que pasa la hoja, delante de una estantería con paquetes que esperan su día.
    en_bodega_fecha:function(g,c){var man=new Date(Date.now()+864e5),dia=+new Intl.DateTimeFormat('en-US',{timeZone:'America/Santiago',day:'numeric'}).format(man),mes=new Intl.DateTimeFormat('es-CL',{timeZone:'America/Santiago',month:'long'}).format(man).toUpperCase(),sem=new Intl.DateTimeFormat('es-CL',{timeZone:'America/Santiago',weekday:'long'}).format(man).toUpperCase();
      var ca=new T.Group();g.add(ca);ca.position.set(.15,0,.9);
      var l=Lote(T),pin=M(c,{roughness:.3,metalness:.4}),papel=M(0xe6e0cf,{roughness:.8});
      l.caja(4.5,4.7,.12,grafito,0,2.95,-.22,.06,-.09).caja(4.5,4.7,.12,grafito,0,2.75,-1.15,.06,.2).caja(4.7,.2,1.9,grafito,0,.18,-.5,.08);
      for(var i=0;i<4;i++)l.caja(4.25-.02*i,4.3,.035,papel,.012*i,2.95-.015*i,-.12+i*.038,.015,-.09);
      l.fin(ca);var e=Pz();for(i=0;i<11;i++){var x=-1.95+i*.39;e.geo(new T.TorusGeometry(.17,.035,7,18),'#d9b553',x,5.2,-.25,0,Math.PI/2);}e.fin(ca,mPm);
      function hojaT(n){return tex(640,660,function(x){var gr=x.createLinearGradient(0,0,0,660);gr.addColorStop(0,'#fffdf6');gr.addColorStop(1,'#e9e3d2');x.fillStyle=gr;x.fillRect(0,0,640,660);var a=x.createLinearGradient(0,0,0,150);a.addColorStop(0,'#7ba3f5');a.addColorStop(1,'#3f6fd1');x.fillStyle=a;x.fillRect(0,0,640,150);
        x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';x.font='700 96px "Bebas Neue",Impact,sans-serif';try{x.letterSpacing='8px';}catch(e){}x.fillText(mes,324,84);try{x.letterSpacing='0px';}catch(e){}x.fillStyle='rgba(35,39,27,.6)';x.font='700 38px "DM Sans",Arial,sans-serif';x.fillText(n===dia?sem:'',320,190);x.fillStyle='#23271b';x.font='700 370px "Bebas Neue",Impact,sans-serif';x.fillText(String(n),320,412);x.fillStyle='#3f6fd1';x.font='800 34px "DM Sans",Arial,sans-serif';x.fillText(n===dia?'PRÓXIMA ENTREGA':'HOY',320,612,560);
        x.fillStyle='#23271b';for(var i=0;i<11;i++){x.beginPath();x.arc(26+i*58.8,16,8,0,7);x.fill();}});}
      var hoyD=+new Intl.DateTimeFormat('en-US',{timeZone:'America/Santiago',day:'numeric'}).format(new Date());
      var f0=lamina(hojaT(dia),4.25,4.38,ca,0,2.95,.03,0,-.09,{transparent:false,roughness:.75});f0.receiveShadow=true;
      var gH=new T.PlaneGeometry(4.25,4.38,1,14);gH.translate(0,-2.19,0);var base=gH.attributes.position.array.slice(),ho=new T.Mesh(gH,new T.MeshStandardMaterial({map:hojaT(hoyD),side:T.DoubleSide,roughness:.75}));ho.material.onBeforeCompile=function(sh){sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.82,.79,.7);');};ho.castShadow=true;ho.position.set(0,5.13,-.12);ca.add(ho);
      animables.push(function(t){ca.rotation.y=.14+Math.sin(t*.5)*.07;var f=(t%11)/11,p=f<.2?0:f<.38?(f-.2)/.18:1;p=p*p*(3-2*p);ho.visible=f<.62;var pa=gH.attributes.position,cu=Math.sin(p*Math.PI)*1.5;
        for(var i=0;i<pa.count;i++){var y=-base[i*3+1]/4.38,an=.09-p*3.02+cu*y*.55,L=y*4.38;pa.setXYZ(i,base[i*3],-Math.cos(an)*L,-Math.sin(an-.18)*L+.14);}pa.needsUpdate=true;gH.computeVertexNormals();});
      // estantería
      var r=Pz(),W=8.4;[-W/2,-W/6,W/6,W/2].forEach(function(x){[-2.9,-1.75].forEach(function(z){r.caja(.16,5.6,.16,c,x,2.8,z);});for(var i=0;i<5;i++)r.caja(.06,1.25,.06,'#3a4c78',x,.7+i*1.1,-2.32,i%2?.75:-.75);});
      [.35,2.1,3.85].forEach(function(y,ni){r.caja(W,.13,.1,'#e8b84a',0,y,-1.72).caja(W,.13,.1,'#e8b84a',0,y,-2.92).caja(W-.1,.05,1.15,'#8a6536',0,y+.07,-2.32);
        var s=ni*7+3;for(var x=-3.75;x<3.9;){s=(s*16807)%2147483647;var a=s/2147483647,w=.62+a*.5,h=.55+((s>>5)%100)/100*.65;if((s>>9)%9){cajita(r,w,h,.85,x+w/2,y+.1+h/2,-2.3,(a-.5)*.12,['#a87440','#b8834c','#96652f'][(s>>3)%3]);r.caja(.16,.2,.01,'#7ba3f5',x+w*.75,y+.1+h*.6,-1.87);}x+=w+.1;}});r.fin(g);
      return 6.1;},
    // Camión: caja negra con el logo dorado en relieve, cabina dorada con parabrisas, espejos, parrilla y deflector.
    en_ruta:function(g){var cu=new T.Group();g.add(cu);var l=Lote(T),mu=M(0x23271b,{roughness:.36,metalness:.45,envMapIntensity:1}),lis=M(0x33382a,{roughness:.4,metalness:.5}),cab=M(0xcf9c3c,{roughness:.25,metalness:.7,envMapIntensity:1.2}),neon=L('#ffcf80',1.3),roja=L('#ff5a40',2);
      function perfil(ps,anc,bis,m,z){var f=new T.Shape();ps.forEach(function(q,i){f[i?'lineTo':'moveTo'](q[0],q[1]);});f.closePath();var ge=new T.ExtrudeGeometry(f,{depth:anc,bevelEnabled:bis>0,bevelSize:bis,bevelThickness:bis,bevelSegments:4});l.geo(ge,m,0,0,z==null?-anc/2:z);}
      // caja de carga
      l.caja(6.9,3.9,3.1,mu,-1.45,3.05,0,.1);[-4.86,1.96].forEach(function(x){[1.52,-1.52].forEach(function(z){l.caja(.16,3.9,.16,oroV,x,3.05,z,.04);});});
      [1.14,4.98].forEach(function(y){marco(l,6.98,3.22,y,-1.45,0,.15,.13,oroV);});l.caja(6.7,.05,.05,neon,-1.45,1.3,1.6,.02);
      l.caja(.06,3.5,1.42,lis,-4.94,3.05,.74,.03).caja(.06,3.5,1.42,lis,-4.94,3.05,-.74,.03);
      // chasis, faldón y estanque
      l.caja(10,.36,2.4,negro,.15,.88,0,.08).caja(2.7,.62,.16,grafito,.55,.72,1.42,.05).caja(2.7,.07,.2,oroV,.55,1.02,1.43,.02).cil(.34,.34,1.5,acero,.5,.7,1.18,0,0,Math.PI/2);
      l.caja(.14,.24,.34,roja,-4.93,1.0,1.25,.04).caja(.14,.24,.34,roja,-4.93,1.0,-1.25,.04).caja(.2,.3,2.9,negro,-4.85,.72,0,.05);
      // cabina
      perfil([[2.35,.95],[5.0,.95],[5.06,2.2],[4.5,3.72],[4.2,3.86],[2.35,3.86]],2.68,.12,cab);
      perfil([[2.3,3.98],[4.05,3.98],[3.35,4.62],[2.3,4.92]],2.3,.08,cab);
      perfil([[5.12,2.32],[5.2,2.36],[4.68,3.74],[4.58,3.72]],2.36,.02,vidrio);
      perfil([[3.1,2.42],[4.74,2.42],[4.4,3.42],[3.1,3.42]],.06,.03,vidrio,1.5);
      l.caja(.05,2.5,.05,negro,3.02,2.1,1.53,.01).caja(.05,1.3,.05,negro,4.62,1.65,1.53,.01).caja(.34,.08,.08,negro,3.32,2.12,1.56,.02);
      l.caja(.5,.1,2.7,negro,4.72,3.92,0,.04);
      l.caja(.12,.86,1.7,negro,5.16,1.72,0,.05);for(var i=0;i<4;i++)l.caja(.08,.07,1.6,oroV,5.24,1.42+i*.2,0,.02);
      l.caja(.42,.42,3,negro,5.05,.86,0,.12).caja(.1,.08,2.5,oroV,5.28,.9,0,.02);
      [1.12,-1.12].forEach(function(z){l.caja(.12,.32,.52,blancaL,5.2,1.55,z,.06).caja(.1,.1,.36,neon,5.26,.98,z,.03);});
      [1.78,-1.78].forEach(function(z){l.caja(.1,.72,.34,negro,4.55,2.95,z,.05).caja(.4,.05,.05,negro,4.4,3.2,z*.95,.01);});
      [-.9,-.45,0,.45,.9].forEach(function(z){l.caja(.12,.1,.2,neon,4.3,4.04,z,.03);});l.cil(.1,.1,2.4,acero,2.16,3.3,1.3);l.cil(.13,.13,.9,grafito,2.16,2.6,1.3);
      // guardabarros
      [[-3.35,2.5],[3.75,1.5]].forEach(function(q){l.caja(q[1],.12,.5,negro,q[0],1.52,1.42,.05);});l.fin(cu);
      var ruedas=[];[[-4,1.3],[-2.6,1.3],[3.75,1.3],[-4,-1.3],[-2.6,-1.3],[3.75,-1.3]].forEach(function(r){var w=new T.Group(),k=Pz();k.cil(.72,.72,.56,'#0e0f0a',0,0,0,Math.PI/2,0,0,28).cil(.47,.47,.6,'#c8973a',0,0,0,Math.PI/2,0,0,22).cil(.38,.38,.62,'#1b1e14',0,0,0,Math.PI/2,0,0,20).cil(.14,.14,.68,'#c8973a',0,0,0,Math.PI/2);for(var i=0;i<5;i++)k.caja(.1,.8,.64,'#c8973a',0,0,0,0,0,i*Math.PI/5);k.fin(w,mPm);w.position.set(r[0],.72,r[1]);g.add(w);ruedas.push(w);});
      var lg=logo3D(5.9,.14,5,.75);lg.position.set(-1.45,3.12,1.63);cu.add(lg);g.scale.setScalar(.95);
      humo(cu,2.16,4.6,1.3,{n:5,dx:-2.6,dy:1.1,e:.3,k:1.3,a:.34,v:.55,c:'#8f8b7c'});
      var hz=new T.PlaneGeometry(4.2,3.4);hz.rotateX(-Math.PI/2);var mhz=new T.MeshBasicMaterial({map:tex(128,128,function(x){for(var i=0;i<128;i++){var a=i/128,an=14+a*48,g=x.createLinearGradient(0,64-an,0,64+an);g.addColorStop(0,'rgba(255,224,160,0)');g.addColorStop(.5,'rgba(255,224,160,'+(.85*Math.pow(1-a,1.7)).toFixed(3)+')');g.addColorStop(1,'rgba(255,224,160,0)');x.fillStyle=g;x.fillRect(i,64-an,1,an*2);}}),transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false});
      var hm=new T.Mesh(hz,mhz);hm.position.set(7.2,.12,0);hm.layers.set(2);cu.add(hm);[1.12,-1.12].forEach(function(z){haloLuz(cu,'#ffe6b0',1.5,5.35,1.55,z,.55);});
      animables.push(function(t){cu.position.y=Math.sin(t*7)*.022;cu.rotation.z=Math.sin(t*3.1)*.004;ruedas.forEach(function(w){w.rotation.z=-t*5;});});return 5.1;},
    // Casa con jardín: el mensajero entrega, la clienta recibe y el perro mueve la cola.
    entregado:function(g,c){var l=Lote(T),pin=M(c,{roughness:.42,metalness:.2}),muro=M(0xe2dac4,{roughness:.8}),calV=M(0xffd58a,{emissive:0xffb648,emissiveIntensity:1.15,roughness:.4});
      l.caja(5.6,3,4,muro,-.2,1.6,-.5,.05).caja(2.6,2.2,3.4,muro,3.2,1.2,-.4,.05).caja(5.75,.35,4.15,M(0x6d6a5c,{roughness:.9}),-.2,.2,-.5,.04).caja(2.72,.3,3.5,M(0x6d6a5c,{roughness:.9}),3.2,.18,-.4,.04);
      var f=new T.Shape();f.moveTo(-2.8,0);f.lineTo(0,2);f.lineTo(2.8,0);f.closePath();l.geo(new T.ExtrudeGeometry(f,{depth:3.8,bevelEnabled:false}),muro,-.2,3.05,-2.4);
      l.caja(.95,.95,.1,calV,-.2,4.0,1.42,.03).caja(1.5,1.05,.1,calV,1.3,1.85,1.5,.03).caja(1.6,1.05,.1,calV,3.2,1.4,1.3,.03);l.fin(g);
      // tejas, canaletas, marcos, puerta, chimenea
      var q=Pz(),an=Math.atan2(2.18,3.05),v1='#2fae70',v2='#279a61',v3='#38bd7d',col=[v1,v2,v3];
      for(var s=-1;s<2;s+=2)for(var i=0;i<8;i++)for(var j=0;j<11;j++){var u=i*.47+.12;q.caja(.54,.1,.42,col[(i*3+j*7+(s>0?1:0))%3],-.2+s*(3.12-Math.cos(an)*u),3.02+Math.sin(an)*u+.12,-2.75+j*.445+(i%2?.06:-.06),0,0,-s*an-s*.1);}
      q.cil(.13,.13,5,'#1f7a4c',-.2,5.3,-.5,Math.PI/2).caja(.95,1.7,.9,'#9c5a3c',1.35,4.9,-1.5).caja(1.12,.18,1.06,'#6e3c27',1.35,5.8,-1.5);for(i=0;i<5;i++)q.caja(.965,.03,.915,'#c79578',1.35,4.35+i*.3,-1.5);
      for(i=0;i<4;i++)for(j=0;j<8;j++)q.caja(.82,.08,.46,col[(i+j)%3],2.35+i*.68,2.55-i*.07,-2.2+j*.46,0,0,-.1);
      q.caja(1.25,2.2,.12,'#f4efe0',-1.5,1.45,1.5).caja(1.02,2.05,.1,'#8a5230',-1.5,1.4,1.55);[[-.24,.5],[.24,.5],[-.24,-.42],[.24,-.42]].forEach(function(d){q.caja(.36,.72,.04,'#a3653d',-1.5+d[0],1.42+d[1],1.61);});q.esf(.06,'#e0b64a',-1.12,1.4,1.66);
      [[-.2,4,1.42,.95,.95],[1.3,1.85,1.5,1.5,1.05],[3.2,1.4,1.3,1.6,1.05]].forEach(function(w){var W=w[3],H=w[4],z=w[2]+.07;q.caja(W+.2,.1,.14,'#f4efe0',w[0],w[1]+H/2+.03,z).caja(W+.3,.12,.26,'#f4efe0',w[0],w[1]-H/2-.04,z+.05).caja(.1,H,.14,'#f4efe0',w[0]-W/2-.03,w[1],z).caja(.1,H,.14,'#f4efe0',w[0]+W/2+.03,w[1],z).caja(.05,H,.1,'#f4efe0',w[0],w[1],z).caja(W,.05,.1,'#f4efe0',w[0],w[1],z).caja(W*.2,H*.92,.02,'#e8c58a',w[0]-W*.38,w[1],z-.01).caja(W*.2,H*.92,.02,'#e8c58a',w[0]+W*.38,w[1],z-.01);});
      q.caja(1.4,.12,.6,'#3f8f64',1.3,1.12,1.75);[-.5,-.2,.1,.4].forEach(function(x,i){q.esf(.15,['#e8675a','#f0c14b','#e8675a','#c77dff'][i],1.3+x,1.28,1.78).esf(.13,'#4d9a55',1.38+x,1.2,1.82);});
      q.caja(1.9,.12,1.1,'#2fae70',-1.5,2.75,1.95,.22).cil(.05,.05,2.5,'#f4efe0',-2.32,1.45,2.4).cil(.05,.05,2.5,'#f4efe0',-.68,1.45,2.4).caja(1.9,.16,.9,'#a39c86',-1.5,.1,2.0).caja(1.5,.03,.55,'#6b4a2c',-1.5,.2,2.05);
      // reja, buzón, arbustos
      for(i=0;i<9;i++){q.caja(.13,.62,.06,'#f1ecdc',2.0+i*.32,.36,2.3).geo(new T.ConeGeometry(.09,.13,4),'#f1ecdc',2.0+i*.32,.73,2.3,0,Math.PI/4);}q.caja(2.75,.07,.05,'#f1ecdc',3.28,.5,2.26).caja(2.75,.07,.05,'#f1ecdc',3.28,.24,2.26);
      q.cil(.05,.05,.9,'#f4efe0',-3.2,.45,2.9).red(.34,.3,.55,.1,'#2fae70',-3.2,1.0,2.9).caja(.03,.2,.1,'#e0473f',-3.0,1.1,2.85);
      [[-3.3,.9,.55],[-3.5,.1,.45],[.55,2.1,.36],[4.75,1.6,.5]].forEach(function(b){q.esf(b[2],'#2f7a47',b[0],b[2]*.7,b[1],1.1,.85,1).esf(b[2]*.7,'#3f9a5b',b[0]+.2,b[2]*1.05,b[1]+.12);});q.fin(g);
      haloLuz(g,'#ffcf7a',2.1,-1.5,2.55,2.25,.5);humo(g,1.35,6.0,-1.5,{dx:.9,dy:2.3,e:.4,k:1.2,a:.3,v:.2});
      // árboles que se mecen
      (chico?[[-4.35,-1.2,1]]:[[-4.35,-1.2,1.05],[5.2,-1.7,.85]]).forEach(function(a,n){var ar=new T.Group(),k=Pz();k.cil(.13,.2,1.7,'#5b3d23',0,.85,0).cil(.05,.08,.8,'#5b3d23',.25,1.6,0,0,0,-.7);[[0,2.6,0,.95],[.55,2.25,.2,.62],[-.55,2.2,.1,.66],[.1,2.2,.55,.6],[.05,3.2,0,.62]].forEach(function(e,i){k.geo(new T.IcosahedronGeometry(e[3],1),['#2f8a50','#3aa062','#277544','#48b06e','#3aa062'][i],e[0],e[1],e[2]);});k.fin(ar);ar.position.set(a[0],0,a[1]);ar.scale.setScalar(a[2]*1.15);g.add(ar);animables.push(function(t){ar.rotation.z=Math.sin(t*1.1+n*2)*.025;ar.rotation.x=Math.sin(t*.8+n)*.018;});});
      // entrega
      var me=persona(g,{x:-2.05,z:3.95,ry:1.5,extra:function(b){b.red(.5,.62,.3,.08,'#d9b553',0,1.16,-.3).caja(.4,.06,.31,'#23271a',0,1.2,-.3);}}),cl=persona(g,{x:-.55,z:3.85,ry:-1.55,ropa:'#3fae78',detalle:'#e9e3d2',pantalon:'#3a4c78',pelo:'#4a2c18',piel:'#dba57c'});
      var pk=new T.Group(),kb=Pz();cajita(kb,.62,.44,.5,0,0,0,0,'#b17e49');kb.fin(pk);g.add(pk);
      var pe=new T.Group(),d=Pz();d.red(.72,.3,.28,.12,'#c98a48',0,.42,0).esf(.19,'#c98a48',.42,.66,0,1.05,1,.95).esf(.1,'#8f5d2c',.6,.61,0,1.2,.8,.9).esf(.035,'#17120c',.7,.64,0).esf(.09,'#8f5d2c',.36,.74,.15,.6,1.3,.5).esf(.09,'#8f5d2c',.36,.74,-.15,.6,1.3,.5);[[.25,.1],[.25,-.1],[-.25,.1],[-.25,-.1]].forEach(function(p){d.cil(.05,.05,.34,'#c98a48',p[0],.17,p[1]);});d.caja(.06,.2,.3,'#e0473f',.27,.53,0);d.fin(pe);var co=new T.Group(),dk=Pz();dk.cil(.03,.05,.42,'#c98a48',0,.2,0);dk.fin(co);co.position.set(-.34,.52,0);pe.add(co);pe.position.set(.75,0,4.5);pe.rotation.y=2.5;pe.scale.setScalar(1.15);g.add(pe);
      animables.push(function(t){var f=(t%6)/6,p=Math.max(0,Math.min(1,(f-.3)/.3));p=p*p*(3-2*p);pk.position.set(-1.62+p*.62,1.42+Math.sin(p*Math.PI)*.12,3.92);var a=-1.35+p*.95,b=-.35-p*1.0;me.iz.rotation.x=me.dr.rotation.x=a+(f>.75?Math.sin((f-.75)*4*Math.PI)*-.2:0);if(f>.72)me.dr.rotation.set(-2.5+Math.sin(t*9)*.3,0,-.25);else me.dr.rotation.z=0;cl.iz.rotation.x=cl.dr.rotation.x=b;cl.g.position.y=f>.62&&f<.86?Math.abs(Math.sin((f-.62)/.24*Math.PI*2))*.13:0;
        co.rotation.set(Math.sin(t*13)*.7,0,.9);pe.position.y=Math.abs(Math.sin(t*3.2))*.05;});
      var ch=new T.Group(),sh=new T.Shape();sh.moveTo(-1.1,.05);sh.lineTo(-.72,.42);sh.lineTo(-.26,-.05);sh.lineTo(.88,1.1);sh.lineTo(1.25,.73);sh.lineTo(-.26,-.8);sh.closePath();
      var geC=new T.ExtrudeGeometry(sh,{depth:.34,bevelEnabled:true,bevelSize:.1,bevelThickness:.1,bevelSegments:5});geC.translate(0,0,-.17);var mC=new T.Mesh(geC,new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.62,roughness:.16,metalness:.45,envMapIntensity:1.3}));ch.add(mC);ch.position.set(-.2,7.5,0);g.add(ch);
      animables.push(function(t){ch.rotation.y=Math.sin(t*.9)*.6;ch.position.y=7.5+Math.sin(t*1.7)*.14;});return 8.6;},
    // Despertador antiguo con campanas y engranajes: suena cada tanto.
    reprogramado:function(g,c){var l=Lote(T),pin=M(c,{roughness:.24,metalness:.6,envMapIntensity:1.1}),neon=L(c,2.2),gi=new T.Group(),osc=M(0x3a1f4a,{roughness:.35,metalness:.6});
      Lote(T).caja(5.6,.22,2.7,grafito,0,.12,0,.08).caja(5.2,.16,2.3,osc,0,.3,0,.06).fin(g);
      l.cil(2.75,2.75,1.25,pin,0,0,-.2,Math.PI/2,0,0,72).geo(new T.TorusGeometry(2.72,.2,14,80),pin,0,0,.42).geo(new T.TorusGeometry(2.5,.07,10,80),oroV,0,0,.5).geo(new T.TorusGeometry(2.72,.12,10,80),osc,0,0,-.8);
      [-1,1].forEach(function(s){l.cil(.1,.16,1.25,oroV,s*1.75,-2.85,0,0,0,s*.42).geo(new T.SphereGeometry(.2,14,10),oroV,s*2.02,-3.42,0);l.cil(.07,.07,.8,acero,s*1.35,2.85,-.1,0,0,-s*.42).geo(new T.SphereGeometry(.95,28,14,0,Math.PI*2,0,Math.PI*.5),pin,s*1.55,3.12,-.1,0,0,-s*.42).geo(new T.TorusGeometry(.95,.07,8,36),oroV,s*1.55,3.12,-.1,Math.PI/2,s*.42,0).geo(new T.SphereGeometry(.13,12,8),oroV,s*1.98,4.12,-.1);});
      l.geo(new T.TorusGeometry(.75,.09,10,30,Math.PI),oroV,0,3.75,-.1);l.fin(gi);
      var car=tex(1024,1024,function(x){var g=x.createRadialGradient(512,460,60,512,512,512);g.addColorStop(0,'#fffaf0');g.addColorStop(.75,'#efe6d2');g.addColorStop(1,'#cbbfa6');x.fillStyle=g;x.beginPath();x.arc(512,512,510,0,7);x.fill();x.save();x.translate(512,512);for(var i=0;i<60;i++){x.save();x.rotate(i*Math.PI/30);x.fillStyle=i%5?'rgba(40,26,52,.55)':'#7b3fa0';x.fillRect(-(i%5?2.5:7),-470,i%5?5:14,i%5?22:46);x.restore();}
        x.fillStyle='#2a1a36';x.font='700 104px "Bebas Neue",Impact,sans-serif';x.textAlign='center';x.textBaseline='middle';for(i=1;i<=12;i++){var a=i*Math.PI/6;x.fillText(String(i),Math.sin(a)*358,-Math.cos(a)*358+8);}x.fillStyle='rgba(123,63,160,.9)';x.font='800 34px "DM Sans",Arial,sans-serif';x.fillText('NUEVO INTENTO',0,175);x.restore();
        x.globalCompositeOperation='destination-out';x.beginPath();x.arc(512,512-140,92,0,7);x.fill();x.globalCompositeOperation='source-over';x.strokeStyle='#c8973a';x.lineWidth=12;x.beginPath();x.arc(512,512-140,96,0,7);x.stroke();});
      lamina(car,4.95,4.95,gi,0,0,.47,0,0,{roughness:.6});Lote(T).cil(2.45,2.45,.04,osc,0,0,.436,Math.PI/2,0,0,48).fin(gi);
      var mini=engrane(gi,oroV,.33,10,.03,0,.68,.45);
      function ag(w,h,m,z){var p=new T.Group();Lote(T).caja(w,h,.06,m,0,h/2-.3,0,.03).cil(w*1.1,w*1.1,.06,m,0,h-.55,0,Math.PI/2).fin(p);p.position.z=z;gi.add(p);return p;}
      var ho=ag(.17,1.45,grafito,.56),mi=ag(.11,2.1,grafito,.63),se=new T.Group();Lote(T).caja(.045,2.4,.03,neon,0,.75,0,.01).fin(se);se.position.z=.69;gi.add(se);Lote(T).cil(.17,.17,.3,oroV,0,0,.6,Math.PI/2).fin(gi);
      var vi=new T.Mesh(new T.CircleGeometry(2.46,48),new T.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.09,roughness:.03,metalness:.4,envMapIntensity:3,depthWrite:false}));vi.position.z=.76;gi.add(vi);
      var ma=new T.Group();Lote(T).cil(.05,.05,.95,acero,0,.45,0).caja(.42,.26,.26,oroV,0,.98,0,.08).fin(ma);ma.position.set(0,2.75,-.1);gi.add(ma);gi.position.y=4.05;g.add(gi);
      // engranajes grandes detrás
      var e1=engrane(g,oroV,1.35,16,.22,-3.15,1.95,-1.5),e2=engrane(g,osc,.85,10,.22,-2.02,3.95,-1.5),e3=engrane(g,oroV,1.05,12,.22,3.15,1.7,-1.6);
      var an=new T.Group(),arc=new T.Mesh(new T.TorusGeometry(3.75,.08,10,80,Math.PI*1.5),neon);an.add(arc);var fl=new T.Mesh(new T.ConeGeometry(.33,.75,20),neon);fl.position.set(0,-3.75,0);fl.rotation.z=Math.PI*1.5;an.add(fl);an.position.set(0,4.05,-.55);g.add(an);
      var me=persona(g,{x:-2.6,z:3.0,ry:.5,extra:function(b){b.red(.16,.28,.03,.02,'#0e1110',-.2,1.28,.42,-.6).caja(.13,.23,.02,'#d9b6ff',-.2,1.29,.435,-.6);}});me.iz.rotation.set(-1.2,0,.25);
      animables.push(function(t){var f=t%8,rg=f>6.4?1:0,v=rg*Math.sin(t*46);gi.rotation.z=v*.022;gi.position.x=v*.045;ma.rotation.z=rg?Math.sin(t*46)*.4:0;mi.rotation.z=-t*.5;ho.rotation.z=-t*.042-1;se.rotation.z=-Math.floor(t)*Math.PI/30-Math.min(1,(t%1)*8)*Math.PI/30;an.rotation.z=t*.45;gi.rotation.y=Math.sin(t*.45)*.1-.1;mini.rotation.z=t*1.6;e1.rotation.z=t*.35;e2.rotation.z=-t*.56;e3.rotation.z=-t*.4;
        me.dr.rotation.set(rg?-2.7:-.25+Math.sin(t*1.4)*.08,0,rg?-.25:-.08);me.g.rotation.y=.5+Math.sin(t*.6)*.2+rg*.5;});return 8.4;},
    // Caja de cartón devuelta sobre pallet, con baliza que gira, conos y un mensajero que niega.
    cancelado:function(g,c){var q=Pz();
      for(var i=0;i<6;i++)q.caja(5,.12,.62,['#a07544','#8f6638','#ab7f4c'][i%3],0,.5,-1.95+i*.78);[-2.1,0,2.1].forEach(function(x){q.caja(.5,.3,4.5,'#7d5830',x,.28,0);});for(i=0;i<3;i++)q.caja(5,.1,.62,'#8f6638',0,.08,-1.9+i*1.9);
      // cajas chicas devueltas y conos
      cajita(q,1.15,.85,1.1,-3.1,.45,1.9,.3,'#9a6a38');cajita(q,.85,.65,.85,-3.0,1.2,1.85,-.2,'#b17e49');
      [[-3.7,3.5],[2.3,4.1]].forEach(function(p){q.caja(.75,.08,.75,'#d8482f',p[0],.05,p[1]).cil(.07,.3,.95,'#ec5a3a',p[0],.52,p[1]).cil(.165,.215,.2,'#f4efe2',p[0],.55,p[1]).cil(.1,.13,.12,'#f4efe2',p[0],.8,p[1]);});q.fin(g);
      // caja principal con textura de cartón
      function carton(f){return tex(768,640,function(x){x.fillStyle='#b98550';x.fillRect(0,0,768,640);for(var i=0;i<768;i+=6){x.fillStyle='rgba(90,55,20,'+(.03+Math.random()*.06).toFixed(3)+')';x.fillRect(i,0,3,640);}for(i=0;i<900;i++){x.fillStyle=i%2?'rgba(70,42,14,.16)':'rgba(255,225,170,.14)';x.fillRect(Math.random()*768,Math.random()*640,Math.random()*22,1.4);}
        var s=x.createLinearGradient(0,0,0,640);s.addColorStop(0,'rgba(0,0,0,.02)');s.addColorStop(1,'rgba(40,20,0,.32)');x.fillStyle=s;x.fillRect(0,0,768,640);x.fillStyle='rgba(226,200,150,.6)';x.fillRect(322,0,124,640);x.fillStyle='rgba(255,255,255,.12)';x.fillRect(322,0,10,640);x.strokeStyle='rgba(60,34,10,.5)';x.lineWidth=8;x.strokeRect(2,2,764,636);f(x);});}
      function flecha(x,a){x.save();x.translate(a,540);x.fillStyle='rgba(45,26,8,.8)';x.beginPath();x.moveTo(0,-58);x.lineTo(32,-20);x.lineTo(13,-20);x.lineTo(13,34);x.lineTo(-13,34);x.lineTo(-13,-20);x.lineTo(-32,-20);x.fill();x.fillRect(-36,44,72,9);x.restore();}
      var fr=carton(function(x){flecha(x,80);flecha(x,165);x.fillStyle='#f6f1e4';x.fillRect(492,60,232,190);x.fillStyle='#1c1f14';x.font='800 28px "DM Sans",Arial,sans-serif';x.fillText('TRANSPGSO',510,98);for(var i=0;i<34;i++)x.fillRect(510+i*5.8,164,i%3===0?4:i%2?2:3,66);x.fillStyle='rgba(28,31,20,.55)';x.fillRect(510,112,170,9);x.fillRect(510,130,120,9);
        x.save();x.translate(262,350);x.rotate(-.16);x.strokeStyle=x.fillStyle='rgba(205,34,26,.93)';x.lineWidth=13;x.strokeRect(-245,-62,490,124);x.lineWidth=4;x.strokeRect(-228,-46,456,92);x.font='700 104px "Bebas Neue",Impact,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('DEVOLUCIÓN',0,8,430);x.restore();}),
        la=carton(function(x){flecha(x,630);flecha(x,545);x.strokeStyle='rgba(45,26,8,.75)';x.lineWidth=10;x.beginPath();x.moveTo(110,470);x.lineTo(190,470);x.moveTo(150,470);x.lineTo(150,540);x.moveTo(112,585);x.lineTo(188,585);x.moveTo(150,540);x.lineTo(150,585);x.stroke();}),mK=function(t){return new T.MeshStandardMaterial({map:t,roughness:.88,metalness:0,envMapIntensity:.4});},top=M(0x7a5228,{roughness:.95});
      var cj=new T.Group(),bx=new T.Mesh(new T.BoxGeometry(4.1,3.1,3.7),[mK(la),mK(la),M(0x2b1a0b,{roughness:1}),top,mK(fr),mK(fr)]);bx.castShadow=bx.receiveShadow=true;bx.position.y=2.12;cj.add(bx);
      var so=[];[[0,1.85,0,4.1,1.75],[0,-1.85,Math.PI,4.1,1.75],[2.05,0,Math.PI/2,3.7,1.2],[-2.05,0,-Math.PI/2,3.7,1.2]].forEach(function(a,i){var p=new T.Group(),h=new T.Group(),k=Pz();k.caja(a[3],.07,a[4],i<2?'#b98550':'#a87444',0,0,a[4]/2);if(i<2)k.caja(.62,.08,a[4]*.96,'#dcc08a',0,.005,a[4]/2);k.fin(h);p.add(h);p.position.set(a[0],3.68,a[1]);p.rotation.y=a[2];cj.add(p);so.push(h);});g.add(cj);
      // baliza
      var ba=Pz();ba.cil(.09,.11,2.7,'#22261b',-2.95,1.35,-1.9).cil(.32,.36,.16,'#12140d',-2.95,2.75,-1.9);ba.fin(g);var luz=new T.Mesh(new T.CapsuleGeometry(.24,.2,4,14),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(2.2),fog:false}));luz.position.set(-2.95,3.02,-1.9);g.add(luz);
      var mR=new T.ShaderMaterial({transparent:true,fog:false,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{c:{value:new T.Color(c)}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;varying vec2 vUv;void main(){float y=abs(vUv.y-.5)*2.;float a=smoothstep(.12+vUv.x*.88,0.,y)*pow(max(1.-vUv.x,0.),1.5);gl_FragColor=vec4(c*a*.6,1.);}'});
      var ra=new T.Group();[0,Math.PI].forEach(function(a){var pg=new T.PlaneGeometry(6,2.2);pg.translate(3,0,0);[0,Math.PI/2].forEach(function(z){var m=new T.Mesh(pg,mR);m.rotation.set(z,a,0,'YXZ');m.layers.set(2);ra.add(m);});});ra.position.copy(luz.position);g.add(ra);var hb=haloLuz(g,'#ff5a4d',2.6,-2.95,3.02,-1.9,.6);
      var x=new T.Group(),mx=new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.62,roughness:.16,metalness:.45,envMapIntensity:1.3});[1,-1].forEach(function(s){var m=new T.Mesh(rbox(T,.46,2.5,.42,.16,3),mx);m.rotation.z=s*Math.PI/4;x.add(m);});x.position.y=6.4;g.add(x);
      var me=persona(g,{x:-1.5,z:3.85,ry:.3,extra:function(b){b.red(.36,.48,.03,.02,'#8a5c34',.08,1.2,.42,-.5).caja(.3,.4,.02,'#f4efe2',.08,1.21,.44,-.5).caja(.16,.02,.02,'#cd221a',.08,1.27,.44,-.5);}});me.iz.rotation.set(-1.05,0,.35);
      animables.push(function(t){x.rotation.y=Math.sin(t*.8)*.6;x.position.y=6.4+Math.sin(t*1.9)*.12;ra.rotation.y=-t*2.6;hb.material.opacity=.35+.4*Math.pow(Math.max(0,Math.sin(t*2.6*2)),2);var b=Math.sin(t*1.2)*.04;so[0].rotation.x=-.5+b;so[1].rotation.x=-.42-b;so[2].rotation.x=-.75+b;so[3].rotation.x=-.68-b;
        me.g.rotation.y=.3+Math.sin(t*3.4)*(t%7<2.4?.3:.04);me.dr.rotation.set(-1.15+Math.sin(t*2.2)*.1,0,-.3);});return 7.5;}
  };

  // Plataformas: disco de metal + anillo de luz que muestra la proporción del estado. Cada una con su propio suelo.
  var perfil=[[0,0],[5.9,0],[6.1,.12],[6.1,.42],[5.92,.6],[5.5,.66],[5.42,.6],[0,.6]].map(function(p){return new T.Vector2(p[0],p[1]);}),gDisco=new T.LatheGeometry(perfil,96),mDisco=M(0x23271a,{roughness:.8,metalness:.35,envMapIntensity:.45});
  var gBorde=new T.TorusGeometry(6.1,.055,8,110),gAro=new T.RingGeometry(5.52,5.86,128,1),gHalo=new T.PlaneGeometry(24,24),gOnda=new T.RingGeometry(6,6.22,96);
  var VU='varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  // 1 unidad = 94,5 px del dibujo; el centro es (512,512) y hacia abajo es hacia la cámara.
  function base(x,col,gr){x.fillStyle=col;x.fillRect(0,0,1024,1024);ruido(x,chico?1800:5200,['#000','#fff','#000'],gr||.13,5);}
  function losas(x,p,c){x.strokeStyle=c;x.lineWidth=3;for(var i=0;i<=1024;i+=p){x.beginPath();x.moveTo(i,0);x.lineTo(i,1024);x.moveTo(0,i);x.lineTo(1024,i);x.stroke();}}
  function franjas(x,X,Y,w,h,c,q){x.save();x.beginPath();x.rect(X,Y,w,h);x.clip();x.fillStyle=c;for(var i=-h;i<w+h;i+=q*2){x.beginPath();x.moveTo(X+i,Y+h);x.lineTo(X+i+q,Y+h);x.lineTo(X+i+q+h,Y);x.lineTo(X+i+h,Y);x.fill();}x.restore();}
  function sombra(x){var g=x.createRadialGradient(512,512,300,512,512,512);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.42)');x.fillStyle=g;x.fillRect(0,0,1024,1024);}
  var SUELO={
    en_bodega:function(x){base(x,'#4a4c40');losas(x,128,'rgba(0,0,0,.28)');franjas(x,0,742,1024,26,'rgba(224,176,64,.85)',22);x.strokeStyle='rgba(224,176,64,.8)';x.lineWidth=9;x.setLineDash([46,30]);x.beginPath();x.moveTo(60,948);x.lineTo(960,948);x.stroke();x.setLineDash([]);x.globalAlpha=.3;x.strokeStyle='#111';x.lineWidth=15;[832,880].forEach(function(y){x.beginPath();x.moveTo(40,y);x.bezierCurveTo(300,y-14,600,y+16,980,y-6);x.stroke();});x.globalAlpha=1;sombra(x);},
    en_bodega_fecha:function(x){base(x,'#43475a');losas(x,128,'rgba(0,0,0,.26)');x.strokeStyle='rgba(110,150,255,.75)';x.lineWidth=9;x.strokeRect(120,560,480,300);x.setLineDash([34,24]);x.beginPath();x.arc(512,512,440,0,7);x.stroke();x.setLineDash([]);sombra(x);},
    en_ruta:function(x){base(x,'#26281f',.2);x.fillStyle='rgba(240,232,205,.8)';x.fillRect(0,172,1024,9);x.fillRect(0,860,1024,9);x.fillStyle='rgba(232,184,74,.95)';for(var i=0;i<4;i++){x.fillRect(i*256+30,748,150,14);x.fillRect(i*256+30,268,150,14);}x.fillStyle='#565a49';x.fillRect(0,0,1024,150);x.fillRect(0,892,1024,132);for(i=0;i<16;i++){x.fillStyle=i%2?'#e0b64a':'#17190f';x.fillRect(i*64,150,64,16);x.fillRect(i*64,876,64,16);}ruido(x,1500,['#000','#fff'],.12,5);},
    entregado:function(x){base(x,'#2f6b3f',.1);for(var i=0;i<(chico?3000:9000);i++){x.strokeStyle=['rgba(86,170,96,.5)','rgba(28,80,44,.55)','rgba(130,200,110,.32)'][i%3];x.lineWidth=2;var a=Math.random()*1024,b=Math.random()*1024;x.beginPath();x.moveTo(a,b);x.lineTo(a+Math.random()*8-4,b-7-Math.random()*8);x.stroke();}
      for(i=0;i<9;i++){for(var j=0;j<3;j++){x.fillStyle=['#a89f88','#958c76','#b8ae96'][(i*2+j)%3];var X=262+j*52+(i%2?14:0),Y=640+i*42;x.fillRect(X,Y,47,37);x.fillStyle='rgba(255,255,255,.12)';x.fillRect(X,Y,47,4);}}for(i=0;i<70;i++){x.fillStyle=['#ffe27a','#ffffff','#ff9aa8'][i%3];x.beginPath();x.arc(Math.random()*1024,Math.random()*1024,3.4,0,7);x.fill();}sombra(x);},
    reprogramado:function(x){base(x,'#3d3149',.09);x.save();x.translate(512,512);for(var q=0;q<7;q++){var n=10+q*7,R=80+q*66;for(var i=0;i<n;i++){x.beginPath();x.arc(0,0,R+58,i/n*6.2832,(i+.93)/n*6.2832);x.arc(0,0,R,(i+.93)/n*6.2832,i/n*6.2832,true);x.closePath();x.fillStyle=['rgba(120,86,150,.42)','rgba(86,62,112,.5)','rgba(146,108,178,.36)'][(i*3+q)%3];x.fill();}}x.strokeStyle='rgba(216,170,90,.7)';x.lineWidth=5;x.beginPath();x.arc(0,0,474,0,7);x.stroke();for(i=0;i<60;i++){x.save();x.rotate(i*Math.PI/30);x.fillStyle='rgba(224,186,110,.85)';x.fillRect(-(i%5?2:5),-506,i%5?4:10,i%5?16:28);x.restore();}x.restore();sombra(x);},
    cancelado:function(x){base(x,'#4a4038');losas(x,146,'rgba(0,0,0,.3)');x.save();x.translate(512,512);for(var i=0;i<44;i++){x.fillStyle=i%2?'rgba(214,62,46,.88)':'rgba(240,230,210,.62)';x.beginPath();x.arc(0,0,508,i/44*6.2832,(i+1)/44*6.2832);x.arc(0,0,462,(i+1.35)/44*6.2832,(i+.35)/44*6.2832,true);x.fill();}x.restore();ruido(x,1200,['#000'],.2,7);sombra(x);}};
  ORDEN.forEach(function(k,i){var n=nodos[k],col=new T.Color(n.c),pl=new T.Group();pl.position.set(n.p[0],0,n.p[2]);E.sc.add(pl);
    var d=new T.Mesh(gDisco,mDisco);d.receiveShadow=true;d.castShadow=true;pl.add(d);
    var tS=piso(pl,k,SUELO[k]);if(k==='en_ruta'){tS.wrapS=T.RepeatWrapping;animables.push(function(t){tS.offset.x=(t*.3)%1;});}
    var bo=new T.Mesh(gBorde,oroV);bo.rotation.x=Math.PI/2;bo.position.y=.3;pl.add(bo);
    var mA=new T.ShaderMaterial({transparent:true,fog:false,depthWrite:false,uniforms:{c:{value:col},p:{value:0},t:uT,b:{value:0}},vertexShader:VU,
      fragmentShader:'uniform vec3 c;uniform float p,t,b;varying vec3 vP;void main(){float a=fract(atan(vP.x,-vP.y)/6.28318+.5);float on=smoothstep(p+.004,p-.004,a);float co=fract(a-t*.09);float bri=.16+on*(1.75+1.5*exp(-co*9.))+b*3.;gl_FragColor=vec4(c*bri,1.);}'});
    var aro=new T.Mesh(gAro,mA);aro.rotation.x=-Math.PI/2;aro.position.y=.665;pl.add(aro);
    var mH=new T.ShaderMaterial({transparent:true,fog:false,depthWrite:false,blending:T.AdditiveBlending,uniforms:{c:{value:col},b:{value:.3}},vertexShader:VU,fragmentShader:'uniform vec3 c;uniform float b;varying vec2 vUv;void main(){float d=length(vUv-.5)*24.;float a=exp(-max(d-6.,0.)*.62)*step(5.9,d);gl_FragColor=vec4(c*a*b,1.);}'});
    var halo=new T.Mesh(gHalo,mH);halo.rotation.x=-Math.PI/2;halo.position.y=.03;halo.layers.set(2);pl.add(halo);
    var mO=new T.MeshBasicMaterial({color:col,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false});var onda=new T.Mesh(gOnda,mO);onda.rotation.x=-Math.PI/2;onda.position.y=.05;onda.layers.set(2);pl.add(onda);
    var g=new T.Group(),mod=new T.Group();g.position.set(k==='en_ruta'?0:-.7,.62,-.3);g.add(mod);pl.add(g);
    var esc={en_bodega:.86,en_bodega_fecha:.94,en_ruta:.96,entregado:.88,reprogramado:.88,cancelado:.98}[k],hm=MOD[k](mod,n.c)*esc;
    var hit=new T.Mesh(new T.CylinderGeometry(6,6,hm+1.5,16),new T.MeshBasicMaterial());hit.position.y=(hm+1.5)/2;hit.visible=false;hit.userData.k=k;pl.add(hit);clicables.push(hit);
    est[k]={g:g,pl:pl,esc:esc,hm:hm,n:n,aro:mA,halo:mH,onda:onda,golpe:-10,fase:i*.7,delay:.1+i*.09,p:0};});

  // Paquetes apilados = volumen del estado (un solo lote para todas las estaciones)
  var gCaja=unir(T,[pintada(T,rbox(T,1.08,.86,1.08,.05,1),'#a87440',0,.43,0),pintada(T,new T.BoxGeometry(.24,.875,1.09),'#d0b07c',0,.435,0),pintada(T,new T.BoxGeometry(.4,.02,.3),'#f4efe2',.3,.87,.25)]);
  var CMAX=28,cajas=new T.InstancedMesh(gCaja,new T.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0,envMapIntensity:.4}),CMAX*6),pilas=[],cero=new T.Matrix4().makeScale(0,0,0),mm=new T.Matrix4(),qq=new T.Quaternion(),ejeY=new T.Vector3(0,1,0),pp=new T.Vector3(),es=new T.Vector3();
  cajas.castShadow=cajas.receiveShadow=true;cajas.frustumCulled=false;E.sc.add(cajas);
  var LUG={en_bodega:[4.05,3.35],en_bodega_fecha:[3.5,2.1],en_ruta:[-3.9,-3.3],entregado:[1.9,3.95],reprogramado:[3.7,1.8],cancelado:[3.6,1.6]};
  ORDEN.forEach(function(k,ki){for(var j=0;j<CMAX;j++){var c=j%4,ca=Math.floor(j/4),r=(ki*31+j*17)%10/10-.5;pilas.push({k:k,j:j,x:(c%2)*1.12-.56+r*.1,z:(c>1?1:0)*1.12-.56-r*.08,y:ca*.87,ry:r*.22,s:0});cajas.setMatrixAt(ki*CMAX+j,cero);var to=.8+((ki*13+j*29)%11)/11*.42;cajas.setColorAt(ki*CMAX+j,new T.Color(to,to*(.97+((j*7)%5)*.012),to*.98));}});
  function meta(k){var mx=Math.max.apply(null,ORDEN.map(function(q){return vals[q];}).concat([1]));return vals[k]?Math.max(1,Math.round((chico?14:20)*Math.sqrt(vals[k]/mx))):0;}

  // Rutas: calle con flechas de luz + haces que vuelan entre estaciones
  var rutas=[['en_bodega','en_ruta']].concat(finales.map(function(k){return['en_ruta',k];})),vias=[],furg=[];
  function volumen(r){return r[1]==='en_ruta'?salieron:vals[r[1]];}
  var gVan=null;
  rutas.forEach(function(r,ri){var a=nodos[r[0]].p,b=nodos[r[1]].p,col=new T.Color(nodos[r[1]].c),recto=r[1]==='en_ruta';
    var dx=b[0]-a[0],q0=new T.Vector3(a[0]+6.2,0,a[2]),q3=new T.Vector3(b[0]-6.2,0,b[2]),t1=Math.max(4,dx*.32);
    if(r[1]==='cancelado'){q0.set(a[0]+4.4,0,a[2]+4.4);}if(r[1]==='entregado'){q0.set(a[0]+4.4,0,a[2]-4.4);}
    var cur=new T.CubicBezierCurve3(q0,new T.Vector3(q0.x+(recto?2:t1),0,q0.z+(r[1]==='cancelado'?3:r[1]==='entregado'?-3:0)),new T.Vector3(q3.x-(recto?2:t1),0,b[2]),q3);
    var P=cur.getSpacedPoints(70),an=1.3,vs=[],us=[],ix=[],largo=cur.getLength();
    for(var i=0;i<P.length;i++){var A=P[Math.max(0,i-1)],B=P[Math.min(P.length-1,i+1)],vx=B.x-A.x,vz=B.z-A.z,D=Math.hypot(vx,vz)||1,nx=-vz/D*an,nz=vx/D*an;vs.push(P[i].x+nx,.04,P[i].z+nz,P[i].x-nx,.04,P[i].z-nz);us.push(i/(P.length-1)*largo,-1,i/(P.length-1)*largo,1);if(i){var o=(i-1)*2;ix.push(o,o+2,o+1,o+1,o+2,o+3);}}
    var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('uv',new T.Float32BufferAttribute(us,2));g.setIndex(ix);
    var mV=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,fog:false,depthWrite:false,uniforms:{c:{value:col},t:uT,l:{value:largo},f:{value:0}},vertexShader:VU,
      fragmentShader:'uniform vec3 c;uniform float t,l,f;varying vec2 vUv;void main(){float v=abs(vUv.y);float d=vUv.x-t*3.2+v*.95;float fl=fract(d/2.3);float ch=smoothstep(0.,.05,fl)*smoothstep(.24,.17,fl)*smoothstep(.62,.5,v);float bo=smoothstep(.86,.92,v)*smoothstep(1.,.97,v);float en=smoothstep(0.,1.6,vUv.x)*smoothstep(l,l-1.6,vUv.x);float pu=exp(-fract((vUv.x/l)-t*.16)*9.);vec3 k=vec3(.012,.014,.008)+c*(ch*(.25+1.15*f)+bo*(.55+1.1*pu));gl_FragColor=vec4(k,(.93+.07*bo)*en);}'});
    var via=new T.Mesh(g,mV);via.layers.set(2);via.renderOrder=1;E.sc.add(via);
    // haces
    var nh=chico?4:7,gs=[],alt=recto?6.2:8.6;
    var p0=new T.Vector3(a[0]+2.6,4.2,a[2]),p3=new T.Vector3(b[0]-1.4,3.4,b[2]);
    var pos=[],uv=[],fa=[],idx=[],base=0;
    for(var h=0;h<nh;h++){var k=(h/(nh-1)-.5),cu=new T.CubicBezierCurve3(p0.clone().add(new T.Vector3(0,k*.5,k*2.2)),new T.Vector3(p0.x+dx*.3,alt+Math.abs(k)*-1.4+(h%2)*.9,a[2]+k*4.6),new T.Vector3(p3.x-dx*.3,alt+(h%2)*.5,b[2]+k*4.6),p3.clone().add(new T.Vector3(0,k*.4,k*2)));
      var tg=new T.TubeGeometry(cu,54,.045,5,false),pa=tg.attributes.position,ua=tg.attributes.uv,ii=tg.index;
      for(var j=0;j<pa.count;j++){pos.push(pa.getX(j),pa.getY(j),pa.getZ(j));uv.push(ua.getX(j),0);fa.push((h*.381966)%1);}for(j=0;j<ii.count;j++)idx.push(ii.getX(j)+base);base+=pa.count;tg.dispose();}
    var gh=new T.BufferGeometry();gh.setAttribute('position',new T.Float32BufferAttribute(pos,3));gh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));gh.setAttribute('fa',new T.Float32BufferAttribute(fa,1));gh.setIndex(idx);
    var mH=new T.ShaderMaterial({transparent:true,fog:false,depthWrite:false,blending:T.AdditiveBlending,uniforms:{c:{value:col},t:uT,f:{value:0},v:{value:.2}},
      vertexShader:'attribute float fa;varying float vU,vF;void main(){vU=uv.x;vF=fa;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform vec3 c;uniform float t,f,v;varying float vU,vF;void main(){float vis=step(vF,f);float d=fract(t*v*(.8+vF*.4)+vF*7.-vU);float co=exp(-d*15.)*1.9+exp(-d*90.)*4.;float d2=fract(t*v*(.8+vF*.4)+vF*7.+.5-vU);co+=exp(-d2*20.)*1.1;float en=smoothstep(0.,.06,vU)*smoothstep(1.,.94,vU);gl_FragColor=vec4(mix(c,vec3(1.,.96,.85),exp(-d*90.)*.6)*(co+.075)*en*vis,1.);}'});
    var haz=new T.Mesh(gh,mH);haz.frustumCulled=false;E.sc.add(haz);
    vias.push({r:r,mV:mV,mH:mH});
    // furgones en circulación
    var cv=nodos[r[1]].c,pv=[pintada(T,rbox(T,1.8,1.12,1.02,.1,1),'#d9d2bf',-.32,.92,0),pintada(T,rbox(T,.72,.5,1,.14,1),cv,1.02,.56,0),pintada(T,rbox(T,.62,.62,.94,.16,1),cv,.8,1.0,0)],pc=function(w,h,d,c,x,y,z,rz){var g=new T.BoxGeometry(w,h,d);if(rz)g.rotateZ(rz);pv.push(pintada(T,g,c,x,y,z));};
    pc(.05,.44,.8,'#0d1210',1.11,1.04,0,.35);pc(.34,.3,.955,'#0d1210',.82,1.08,0);pc(1.7,.13,1.03,cv,-.32,.66,0);pc(1.72,.05,1.04,'#c8973a',-.32,.76,0);pc(2.7,.16,.86,'#1b1e14',.06,.3,0);pc(.08,.14,.98,'#15170f',1.4,.38,0);pc(.05,.2,.6,'#15170f',1.385,.58,0);
    [.34,-.34].forEach(function(z){pc(.05,.12,.2,'#fff6da',1.39,.6,z*1.1);pc(.04,.16,.1,'#ff4a35',-1.235,.62,z*1.25);pc(.05,.16,.07,'#15170f',1.0,1.02,z*1.62);});pc(.03,.95,.03,'#8d8875',-1.235,.95,0);pc(.6,.12,.6,'#b9b2a0',-.4,1.51,0);
    [[-.78,.46],[-.78,-.46],[.9,.46],[.9,-.46]].forEach(function(w){var cy=new T.CylinderGeometry(.25,.25,.18,16);cy.rotateX(Math.PI/2);pv.push(pintada(T,cy,'#101209',w[0],.25,w[1]));cy=new T.CylinderGeometry(.14,.14,.2,10);cy.rotateX(Math.PI/2);pv.push(pintada(T,cy,'#b9bbb2',w[0],.25,w[1]));});
    var gv=unir(T,pv);
    var fm=new T.InstancedMesh(gv,new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.1,envMapIntensity:.5}),4);fm.castShadow=true;fm.frustumCulled=false;E.sc.add(fm);
    var luz=new T.PlaneGeometry(4.4,2.4);luz.rotateX(-Math.PI/2);luz.translate(3.4,.09,0);
    var fl=new T.InstancedMesh(luz,new T.ShaderMaterial({transparent:true,fog:false,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;void main(){float y=abs(vUv.y-.5)*2.;float a=smoothstep(.15+vUv.x*.85,0.,y)*pow(max(1.-vUv.x,0.),1.6)*smoothstep(0.,.05,vUv.x);gl_FragColor=vec4(vec3(1.,.86,.55)*a*.75,1.);}'}),4);fl.frustumCulled=false;fl.layers.set(2);fl.renderOrder=2;E.sc.add(fl);
    furg.push({r:r,m:fm,l:fl,cur:cur,n:0,vel:1/largo*2.6});});

  // Dinero por rendir: billete y monedas
  var billete=(function(){var CLI=!!ui.cliente,pos=[-1.5,0,-17.5],pl=new T.Group();pl.position.set(pos[0],0,pos[2]);E.sc.add(pl);
    var cv=document.createElement('canvas');cv.width=1024;cv.height=480;
    function dib(on){var x=cv.getContext('2d');x.clearRect(0,0,1024,480);var gr=x.createLinearGradient(0,0,1024,480);gr.addColorStop(0,on?'#4b8f58':'#565d52');gr.addColorStop(.5,on?'#2f6b3e':'#3f453e');gr.addColorStop(1,on?'#1d4527':'#2c312b');x.fillStyle=gr;x.fillRect(0,0,1024,480);
      x.save();x.globalAlpha=.16;x.strokeStyle='#ffe9a8';x.lineWidth=2;for(var i=0;i<26;i++){x.beginPath();for(var u=0;u<=1024;u+=16)x.lineTo(u,240+Math.sin(u/90+i*.32)*(30+i*7));x.stroke();}x.restore();
      x.strokeStyle=on?'rgba(247,221,140,.85)':'rgba(220,220,210,.5)';x.lineWidth=6;x.beginPath();if(x.roundRect)x.roundRect(34,34,956,412,34);else x.rect(34,34,956,412);x.stroke();
      x.fillStyle=on?'rgba(247,221,140,.16)':'rgba(255,255,255,.08)';x.beginPath();x.arc(236,240,138,0,7);x.fill();x.lineWidth=5;x.stroke();
      x.fillStyle=on?'#f7dd8c':'#d8d8d0';x.font='700 220px "Bebas Neue",Impact,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('$',236,252);
      x.textAlign='left';x.fillStyle='#f6f1df';x.font='700 '+(CLI?92:118)+'px "Bebas Neue",Impact,sans-serif';x.fillText(CLI?'TE LO DEBEMOS':'POR RENDIR',424,214,530);x.font='700 38px "DM Sans",Arial,sans-serif';x.fillStyle=on?'#f0d27a':'#b9b9ae';x.fillText(CLI?'TUS COBROS':'COBROS CONTRA ENTREGA',428,306,520);}
    dib(true);var tx=new T.CanvasTexture(cv);tx.encoding=T.sRGBEncoding;tx.anisotropy=8;
    var mt=new T.MeshStandardMaterial({map:tx,roughness:.5,metalness:.05,side:T.DoubleSide,emissive:0xffffff,emissiveMap:tx,emissiveIntensity:.16});
    // billete con leve curvatura
    function hoja(z,rz,y){var g=new T.PlaneGeometry(6.8,3.2,28,1),p=g.attributes.position;for(var i=0;i<p.count;i++)p.setZ(i,Math.sin((p.getX(i)/6.8+.5)*Math.PI)*.34);g.computeVertexNormals();var m=new T.Mesh(g,mt);m.position.set(0,y,z);m.rotation.z=rz;m.castShadow=true;fl.add(m);}
    var fl=new T.Group();hoja(0,0,0);hoja(-.16,.09,-.16);hoja(-.3,-.07,-.28);fl.position.y=4.1;pl.add(fl);
    var l=Lote(T);[[-2.5,1.6,5],[-1.35,2.2,3],[2.3,1.8,6],[3.3,1.1,3]].forEach(function(c){for(var i=0;i<c[2];i++)l.cil(.55,.55,.17,oro,c[0]+Math.sin(i*2.1)*.05,.1+i*.19,c[1]+Math.cos(i*1.7)*.05,0,0,0,40);});l.fin(pl);
    var mA=new T.MeshBasicMaterial({color:'#ff7a5c',transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending,fog:false}),an=new T.Mesh(new T.RingGeometry(4,4.14,96),mA);an.rotation.x=-Math.PI/2;an.position.y=.05;an.layers.set(2);pl.add(an);
    var hit=new T.Mesh(new T.CylinderGeometry(4,4,7,12),new T.MeshBasicMaterial());hit.position.y=3.5;hit.visible=false;hit.userData.k='por_rendir';pl.add(hit);clicables.push(hit);
    var activo=true,NM=chico?6:9,mo=new T.InstancedMesh((function(){var a=new T.CylinderGeometry(.5,.5,.11,30),b=new T.TorusGeometry(.46,.05,6,30);b.rotateX(Math.PI/2);var g=unir(T,[a.toNonIndexed(),b.toNonIndexed()]);g.rotateX(Math.PI/2);return g;})(),oroV,NM),mM=new T.Matrix4(),mQ=new T.Quaternion(),mE=new T.Euler(),mP=new T.Vector3(),mS=new T.Vector3(1,1,1);mo.frustumCulled=false;mo.castShadow=true;pl.add(mo);
    function monedas(t){for(var i=0;i<NM;i++){var a=i/NM*Math.PI*2+t*.5;mP.set(Math.cos(a)*4,3.9+Math.sin(a*2+t*.7)*.7,Math.sin(a)*2.1);mQ.setFromEuler(mE.set(.2,t*2.2+i*1.7,0));mS.setScalar(activo?1:.0001);mM.compose(mP,mQ,mS);mo.setMatrixAt(i,mM);}mo.instanceMatrix.needsUpdate=true;}
    return {pos:pos,mov:function(t){monedas(t);fl.position.y=4.1+Math.sin(t*1.1)*.22;fl.rotation.y=Math.sin(t*.55)*.3-.08;fl.rotation.x=-.08;var f=(t*.4)%1;an.scale.setScalar(1+f*.4);mA.opacity=(activo?.55:.2)*(1-f);},
      poner:function(on){if(on===activo)return;activo=on;dib(on);tx.needsUpdate=true;mA.color.set(on?'#ff7a5c':'#7a7d6a');}};})();

  // ── Tráfico y luces de la ciudad (se anima en la tarjeta gráfica) ──
  (function(){var n=chico?24:54,g=new T.BoxGeometry(1.5,.2,.42),a=new Float32Array(n*4);for(var i=0;i<n;i++){a[i*4]=(i*.618)%1;a[i*4+1]=i%2?1:-1;a[i*4+2]=.8+((i*37)%10)/18;a[i*4+3]=(i%4)/3;}g.setAttribute('d',new T.InstancedBufferAttribute(a,4));
    var m=new T.InstancedMesh(g,new T.ShaderMaterial({fog:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:uT},
      vertexShader:'attribute vec4 d;uniform float t;varying float vX,vS,vA;void main(){float f=fract(d.x+t*.0085*d.z*d.y);float a=(f-.5)*3.5;float R=45.2+(d.y>0.?0.:2.)+d.w*.5;vec3 c=vec3(sin(a)*R*1.18,.35,-cos(a)*R);vec2 tg=normalize(vec2(cos(a)*1.18,sin(a)));vec3 p=c+vec3(tg.x*position.x-tg.y*position.z,position.y,tg.y*position.x+tg.x*position.z);vX=position.x/1.5*d.y+.5;vS=d.y;vA=smoothstep(0.,.05,f)*smoothstep(1.,.95,f);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader:'varying float vX,vS,vA;void main(){float fr=smoothstep(.72,1.,vX);float at=smoothstep(.9,0.,vX);vec3 c=vS>0.?vec3(1.,.8,.48)*(fr*.95+.05):vec3(1.,.14,.07)*(pow(1.-vX,3.)*.95+.04);gl_FragColor=vec4(c*vA,1.);}'}),n);
    var id=new T.Matrix4();for(i=0;i<n;i++)m.setMatrixAt(i,id);m.frustumCulled=false;m.layers.set(1);E.sc.add(m);
    var N=chico?16:40,ps=new Float32Array(N*3);for(i=0;i<N;i++){var an=(-.5+i/(N-1))*3.5;ps[i*3]=Math.sin(an)*49.2*1.18;ps[i*3+1]=2.1;ps[i*3+2]=-Math.cos(an)*49.2;}
    var gp=new T.BufferGeometry();gp.setAttribute('position',new T.BufferAttribute(ps,3));var pt=new T.Points(gp,new T.PointsMaterial({map:tHumo,color:'#ffc46a',size:2.6,transparent:true,opacity:.42,depthWrite:false,blending:T.AdditiveBlending,fog:false}));pt.layers.set(1);pt.frustumCulled=false;E.sc.add(pt);
    var fa=haloLuz(E.sc,'#ff3b2b',3.2,30,22.6,-70,.8);animables.push(function(t){fa.material.opacity=.1+.8*Math.pow(Math.max(0,Math.sin(t*1.7)),6);});
})();

  // ── Adornos de temporada (30-12-2026): Navidad y Año Nuevo, se ponen y se sacan solos por fecha (window.temporadaPGSO) ──
  (function(){var te=ui.temporada!==undefined?ui.temporada:(window.temporadaPGSO?window.temporadaPGSO():'');if(ui.cliente||(te!=='navidad'&&te!=='anio'))return;var nav=te==='navidad';
    var COL=nav?['#ff3b2b','#38e07a','#ffc24a','#4f8dff']:['#ffc24a','#fff1cf'];
    // Guirnaldas de luces que titilan
    function luces(par,ps,r){var n=ps.length,g=new T.SphereGeometry(r||.11,10,8),a=new Float32Array(n*4);ps.forEach(function(q,i){var c=new T.Color(COL[i%COL.length]);a[i*4]=c.r;a[i*4+1]=c.g;a[i*4+2]=c.b;a[i*4+3]=i;});g.setAttribute('d',new T.InstancedBufferAttribute(a,4));
      var m=new T.InstancedMesh(g,new T.ShaderMaterial({fog:false,uniforms:{t:uT},vertexShader:'attribute vec4 d;uniform float t;varying vec3 vC;void main(){float k=.75+.65*sin(t*2.2+d.w*1.9);vC=d.rgb*(.75+1.15*k);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}'}),n),M4=new T.Matrix4();
      ps.forEach(function(q,i){M4.makeTranslation(q[0],q[1],q[2]);m.setMatrixAt(i,M4);});m.frustumCulled=false;par.add(m);return m;}
    function tramo(A,B,n,cae,v){var o=[];v=v||1;for(var i=0;i<=n;i++){var f=i/n;o.push([A[0]+(B[0]-A[0])*f,A[1]+(B[1]-A[1])*f-cae*Math.abs(Math.sin(f*Math.PI*v)),A[2]+(B[2]-A[2])*f]);}return o;}
    var bo=est.en_bodega.g.children[0],ca=est.entregado.g.children[0],cam=est.en_ruta.g.children[0].children[0];
    luces(bo,tramo([-4.3,3.75,2.98],[4.3,3.75,2.98],chico?18:30,.42,4),.12);luces(bo,tramo([4.5,3.75,2.8],[4.5,3.75,-2.6],chico?8:16,.4,2),.12);
    luces(ca,tramo([-3.2,3.05,2.32],[-.2,5.4,2.32],chico?7:12,.1),.12);luces(ca,tramo([-.2,5.4,2.32],[2.8,3.05,2.32],chico?7:12,.1),.12);
    luces(cam,tramo([-4.9,5.02,1.72],[2,5.02,1.72],chico?14:24,.34,3),.1);
    if(nav){
      // Gorro sobre la cabina del camión
      var go=new T.Group(),k=Pz(),R=1.12,px=0,py=0,an=0;for(var i=0;i<9;i++){var f=i/8,r1=R*(1-f*.97),h=.34;k.cil(R*(1-(f+.125)*.97)>0?R*(1-Math.min(1,f+.125)*.97):.03,r1,h+.1,'#c01822',px,py+h/2,0,0,0,an,26);px-=Math.sin(-an)*-h;px+=0;py+=Math.cos(an)*h;an+=.2;}
      k.esf(.33,'#f7f3ea',px-.05,py+.02,0);k.geo(new T.TorusGeometry(R*1.0,.27,12,34),'#f7f3ea',0,.05,0,Math.PI/2);k.fin(go);go.position.set(3.15,4.78,0);go.rotation.z=.12;go.scale.setScalar(1.05);cam.add(go);
      // Corona en la puerta de la casa
      var co=Pz();co.geo(new T.TorusGeometry(.3,.1,8,22),'#1f7a3d',-1.5,1.75,1.72);for(i=0;i<6;i++)co.esf(.05,i%2?'#e0b64a':'#d5202b',-1.5+Math.cos(i*1.047)*.3,1.75+Math.sin(i*1.047)*.3,1.82);co.fin(ca);
      // Árbol grande con luces, estrella y regalos, entre la bodega y el camión
      var ar=new T.Group(),q=Pz();q.cil(.34,.42,1.1,'#5b3d23',0,.55,0);[[2.5,2.5,2.0],[2.1,2.3,3.4],[1.65,2.1,4.75],[1.15,1.8,6.0],[.7,1.4,7.1]].forEach(function(c,i){q.geo(new T.ConeGeometry(c[0],c[1],22),i%2?'#1d6b3a':'#1a5e33',0,c[2],0);q.geo(new T.TorusGeometry(c[0]*.93,.13,7,26),'#eef4f6',0,c[2]-c[1]/2+.08,0,Math.PI/2);});
      [['#b51a24','#e0b64a',1.5,1.9,.9,.75],['#17190f','#e0b64a',-1.7,1.7,.8,.95],['#f1ece0','#b51a24',.2,2.6,.75,.6],['#b51a24','#f1ece0',-2.6,.6,.7,.65]].forEach(function(b,i){q.red(b[4],b[5],b[4],.05,b[0],b[2],b[5]/2,b[3],0,i*.6).caja(b[4]*1.03,b[5]*1.02,b[4]*.2,b[1],b[2],b[5]/2,b[3],0,i*.6).caja(b[4]*.2,b[5]*1.02,b[4]*1.03,b[1],b[2],b[5]/2,b[3],0,i*.6).esf(.14,b[1],b[2],b[5]+.08,b[3],1.5,.8,1);});q.fin(ar);
      var es5=new T.Shape();for(i=0;i<10;i++){var ra=i%2?.24:.58,aa=i*Math.PI/5+Math.PI/2;es5[i?'lineTo':'moveTo'](Math.cos(aa)*ra,Math.sin(aa)*ra);}es5.closePath();var ge=new T.ExtrudeGeometry(es5,{depth:.14,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:2});ge.translate(0,0,-.07);var st=new T.Mesh(ge,L('#ffc24a',2.1));st.position.y=8.15;ar.add(st);haloLuz(ar,'#ffd27a',3,0,8.15,0,.4);
      var pe=[];for(i=0;i<(chico?34:64);i++){var fy=i/(chico?34:64),al=i*2.4;pe.push([Math.cos(al)*(2.42-fy*2.05),1.15+fy*6.1,Math.sin(al)*(2.42-fy*2.05)]);}luces(ar,pe,.115);animables.push(function(t){st.rotation.y=t*.9;});
      ar.position.set(-11.2,0,-19.5);ar.scale.setScalar(chico?1:1.12);E.sc.add(ar);
      // Nieve
      var N=chico?260:720,pN=new Float32Array(N*3),dN=new Float32Array(N*2);for(i=0;i<N;i++){pN[i*3]=(Math.random()-.5)*120;pN[i*3+1]=Math.random()*34;pN[i*3+2]=-34+Math.random()*72;dN[i*2]=.6+Math.random();dN[i*2+1]=Math.random()*6.28;}
      var gN=new T.BufferGeometry();gN.setAttribute('position',new T.BufferAttribute(pN,3));gN.setAttribute('d',new T.BufferAttribute(dN,2));
      var ni=new T.Points(gN,new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{t:uT,e:{value:E.ren.getPixelRatio()}},vertexShader:'attribute vec2 d;uniform float t,e;varying float a;void main(){vec3 p=position;p.y=mod(p.y-t*d.x*1.5,34.);p.x+=sin(t*.5*d.x+d.y)*1.4;a=smoothstep(0.,2.5,p.y)*smoothstep(34.,28.,p.y);vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=e*d.x*210./-m.z;gl_Position=projectionMatrix*m;}',fragmentShader:'varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.93,.95,1.),a*.62*smoothstep(.5,.12,r));}'}));
      ni.frustumCulled=false;ni.layers.set(2);E.sc.add(ni);
    }else{
      // Fuegos artificiales sobre la ciudad
      var F=chico?4:7,P=chico?60:110,tot=F*P,o=new Float32Array(tot*3),dir=new Float32Array(tot*3),dd=new Float32Array(tot*2),cc=new Float32Array(tot*3),PAL=['#ffc24a','#fff1cf','#ff7a4a','#ffd98a'];
      for(var fi=0;fi<F;fi++){var cx=-46+fi*(92/(F-1))+(Math.random()-.5)*6,cy=13+(fi%3)*4+Math.random()*4,ck=new T.Color(PAL[fi%4]);for(i=0;i<P;i++){var j=fi*P+i,u=Math.random()*2-1,w=Math.random()*6.283,sq=Math.sqrt(1-u*u),ve=5+Math.random()*2.6;o.set([cx,cy,-37],j*3);dir.set([sq*Math.cos(w)*ve,u*ve,sq*Math.sin(w)*ve*.5],j*3);dd.set([fi/F,Math.random()],j*2);cc.set([ck.r,ck.g,ck.b],j*3);}}
      var gF=new T.BufferGeometry();gF.setAttribute('position',new T.BufferAttribute(o,3));gF.setAttribute('v',new T.BufferAttribute(dir,3));gF.setAttribute('d',new T.BufferAttribute(dd,2));gF.setAttribute('c',new T.BufferAttribute(cc,3));
      var fu=new T.Points(gF,new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending,uniforms:{t:uT,e:{value:E.ren.getPixelRatio()}},vertexShader:'attribute vec3 v,c;attribute vec2 d;uniform float t,e;varying vec3 vC;varying float a;void main(){float f=fract(t*.16+d.x);float k=clamp(f/.45,0.,1.);float r=1.-pow(1.-k,3.);vec3 p=position+v*r;p.y-=k*k*3.2;a=step(f,.45)*pow(1.-k,1.3)*(.6+.4*sin(t*20.+d.y*40.));vC=c*4.2;vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=e*600./-m.z;gl_Position=projectionMatrix*m;}',fragmentShader:'varying vec3 vC;varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vC*a*smoothstep(.5,.0,r),1.);}'}));
      fu.frustumCulled=false;fu.layers.set(2);E.sc.add(fu);}
  })();

  // ── Etiquetas ──
  ui.labels.innerHTML='';
  var labs=ORDEN.concat(['por_rendir']).map(function(k){var CLI=ui.cliente&&k==='por_rendir',el=document.createElement('button');el.type='button';el.className='cc3-lab'+(k==='por_rendir'?' cc3-din':'');el.style.setProperty('--c',k==='por_rendir'?'#ff8f6b':nodos[k].c);
    el.title=k==='por_rendir'?(CLI?'Ver tus cobros':'Ver mensajeros con dinero por rendir'):'Ver el detalle';
    el.innerHTML='<b class="n"></b><span class="t"></span><span class="s"></span><i class="p"></i>';
    el.onclick=function(){if(CLI){if(window.__irCobrosCli)window.__irCobrosCli();}else if(ui.onNodo)ui.onNodo(k);};
    ui.labels.appendChild(el);return{k:k,el:el,n:el.children[0],t:el.children[1],s:el.children[2],x:0,y:0,dy:0,w:0,h:0,prev:''};});
  var ini=0;
  function pintar(L){var n,t,s;
    if(L.k==='por_rendir'){var pr=window.__ccPorRendir||{total:0,n:0,mensajeros:[]},on=pr.n>0,CLI=!!ui.cliente,m=(pr.mensajeros||[])[0];billete.poner(on);L.el.classList.toggle('ok',!on);
      n='$'+fmt(pr.total);t=(CLI?'Te lo debemos':'Dinero por rendir')+(on&&!chico?' <em>'+pr.n+(pr.n===1?' cobro':' cobros')+'</em>':'');
      s=CLI?(on?'toca para ver el detalle':'estás al día'):(on?pr.mensajeros.length+' mensajero'+(pr.mensajeros.length===1?'':'s')+(m?' · más: '+titulo(m.m)+' $'+fmt(m.total):''):'todo rendido');}
    else{var k=L.k;n=fmt(vals[k]*ini);t=nodos[k].l+(k==='en_ruta'?' ahora':'')+(finales.indexOf(k)>=0&&salieron?' <em>'+Math.round(vals[k]/salieron*100)+'%</em>':'');s=subNodo(k);}
    var f=n+t+s;if(f===L.prev)return;L.prev=f;L.n.textContent=n;L.t.innerHTML=t;L.s.textContent=s;L.s.style.display=s?'':'none';L.w=0;}
  function todo(){labs.forEach(pintar);
    ORDEN.forEach(function(k){est[k].meta=finales.indexOf(k)>=0?(salieron?vals[k]/salieron:0):(vals[k]?1:0);est[k].cajas=meta(k);});
    var tot=salieron||1;vias.forEach(function(v){var n=volumen(v.r);v.mV.uniforms.f.value=n?.25+.75*Math.sqrt(n/tot):0;v.mH.uniforms.f.value=n?Math.max(.12,Math.sqrt(n/tot)):-1;v.mH.uniforms.v.value=.13+.12*Math.sqrt(n/tot);});
    furg.forEach(function(f){var n=volumen(f.r);f.n=n?Math.max(1,Math.min(f.r[1]==='en_ruta'?2:4,Math.round(4*Math.sqrt(n/tot)))):0;});}
  todo();
  E.repintar=function(){labs.forEach(pintar);};
  // Datos frescos del servidor: reemplaza conteos sin reconstruir la escena.
  E.actualizar=function(c){cargar(c);todo();};
  // En vivo: un envío cambió de estado -> mueve el conteo y destella el destino.
  E.evento=function(desdeE,haciaE){var d=nodoDe(desdeE),h=nodoDe(haciaE);
    if(desdeE&&det[desdeE]>0)det[desdeE]--;if(haciaE)det[haciaE]=(det[haciaE]||0)+1;
    if(d!==h){if(d&&vals[d]>0)vals[d]--;if(h&&vals[h]!=null)vals[h]++;salieron=vals.en_ruta+vals.entregado+vals.reprogramado+vals.cancelado;}
    todo();
    if(d!==h&&h&&est[h]){est[h].golpe=(performance.now()-E.t0)/1000;var L=labs.filter(function(x){return x.k===h;})[0];if(L){var f=document.createElement('i');f.className='mas';f.textContent='+1';L.el.appendChild(f);setTimeout(function(){f.remove();},1500);}}};
  var v=new T.Vector3(),tg=new T.Vector3(),sinC=false;
  // En ruta y Cancelado llevan la etiqueta delante de su plataforma: así no tapan las estaciones de atrás.
  var ABAJO=chico?{en_bodega:1,en_ruta:1,cancelado:1}:{en_ruta:1,cancelado:1};labs.forEach(function(L){if(ABAJO[L.k])L.el.classList.add('aba');});
  function etiquetas(){var S=E.tam(),util=S.w-S.padR,puestas=[];
    function choque(L,y){for(var j=0;j<puestas.length;j++){var o=puestas[j];if(Math.abs(o.px-L.px)<(o.w+L.w)/2+(chico?3:8)&&y>o.fy-o.h-8&&y-L.h<o.fy+8)return o;}return null;}
    labs.forEach(function(L){var s=est[L.k],ab=ABAJO[L.k];if(ab)v.set(s.n.p[0],0,s.n.p[2]+6.4);else if(s)v.set(s.n.p[0]-.4,s.hm+1.5,s.n.p[2]);else v.set(billete.pos[0],6.6,billete.pos[2]);var p=proyectar(E,v,cont);if(!L.w){L.w=L.el.offsetWidth||110;L.h=L.el.offsetHeight||50;}L.px=Math.max(L.w/2+6,Math.min(util-L.w/2-6,p.x));L.py=ab?p.y+14+L.h:p.y;L.vis=p.vis;});
    labs.slice().sort(function(a,b){return b.py-a.py;}).forEach(function(L){var y=L.py,c,ab=ABAJO[L.k];
      for(var i=0;i<7&&(c=choque(L,y));i++)y=ab?c.fy+L.h+9:c.fy-c.h-9;
      L.fy=ab?Math.min(S.h-8,y):Math.max((S.padR?S.padT:0)+L.h+4,y);puestas.push(L);
      var d=L.fy-L.py;L.dy+=(d-L.dy)*.18;var yy=L.py+L.dy;L.el.style.transform='translate3d('+(L.px-L.w/2).toFixed(1)+'px,'+(yy-L.h).toFixed(1)+'px,0)';L.el.style.setProperty('--tallo',Math.max(8,ab?12+L.dy:10-L.dy).toFixed(0)+'px');L.el.style.visibility=L.vis?'visible':'hidden';});}
  E.onTam=function(){labs.forEach(function(L){L.w=0;});};
  E.setTick(function(t,dt){uT.value=t;var s=Math.min(1,dt*3.2),mueve=t<4;
    if(ini<1){var e=Math.min(1,t/1.5);ini=1-Math.pow(1-e,3);if(e>=1)ini=1;labs.forEach(pintar);}
    ORDEN.forEach(function(k,ki){var x=est[k],q=Math.max(0,Math.min(1,(t-x.delay)/.85)),e=q<1?1-Math.pow(1-q,4):1;x.g.scale.setScalar(Math.max(.001,e*x.esc));
      x.p+=((x.meta||0)-x.p)*s*(q>0?1:0);x.aro.uniforms.p.value=x.p;
      var d=t-x.golpe,go=d>=0&&d<1.6?1-d/1.6:0,ho=hov===k?.5:0;x.aro.uniforms.b.value=go*.8+ho*.25;x.halo.uniforms.b.value=.2+.05*Math.sin(t*1.4+x.fase)+go*.9+ho*.35;
      x.onda.material.opacity=go*.9;if(go)x.onda.scale.setScalar(1+(1-go)*.9);
      for(var j=0;j<CMAX;j++){var P=pilas[ki*CMAX+j],on=j<(x.cajas||0)&&t>x.delay+.4+j*.045?1:0;if(Math.abs(P.s-on)<.001)continue;P.s+=(on-P.s)*Math.min(1,dt*9);if(Math.abs(P.s-on)<.004)P.s=on;var lu=LUG[k];
        qq.setFromAxisAngle(ejeY,P.ry);mm.compose(pp.set(x.n.p[0]+lu[0]+P.x,.62+P.y+(1-P.s)*1.6,x.n.p[2]+lu[1]+P.z),qq,es.setScalar(Math.max(.0001,P.s)));cajas.setMatrixAt(ki*CMAX+j,mm);sinC=true;}});
    if(sinC){cajas.instanceMatrix.needsUpdate=true;sinC=false;}
    for(var i=0;i<animables.length;i++)animables[i](t);
    billete.mov(t);
    furg.forEach(function(F){for(var j=0;j<4;j++){if(j>=F.n){F.m.setMatrixAt(j,cero);F.l.setMatrixAt(j,cero);continue;}var f=(j/F.n+t*F.vel)%1;F.cur.getPointAt(f,v);F.cur.getTangentAt(f,tg);var es1=Math.min(1,Math.min(f,1-f)/.06);qq.setFromAxisAngle(ejeY,Math.atan2(-tg.z,tg.x));v.y=.05;mm.compose(v,qq,es.setScalar(Math.max(.0001,es1)));F.m.setMatrixAt(j,mm);F.l.setMatrixAt(j,mm);}F.m.instanceMatrix.needsUpdate=true;F.l.instanceMatrix.needsUpdate=true;});
    etiquetas();});
  E.start();return E;
}
window.__cc3dMotor={crearEscena:crearEscena,montarFlujo:montarFlujo,proyectar:proyectar,fondo:fondo,rbox:rbox,unir:unir,pintada:pintada};
})();
