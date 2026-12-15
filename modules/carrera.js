// Carrera en vivo (14-12-2026): los mensajeros del día como una competencia 3D. Cada uno avanza por su carril hacia la
// META según el % de sus envíos del día ya entregados. Vehículo por mensajero (mensajeros.vehiculo: auto / moto / bici).
// Tocar un vehículo (o su fila) abre los datos de gestión: avance, estados, primera y última entrega, ritmo, promedio
// entre entregas, inicio de ruta, comunas, por cobrar, última señal GPS y hora estimada de término.
// Solo lectura, salvo el selector de vehículo de cada mensajero.
(function(){
if(window.__carrera)return;
var R=React,h=R.createElement;
function cargarThree(){
  if(window.THREE)return Promise.resolve(window.THREE);
  if(window.__threeP)return window.__threeP;
  window.__threeP=new Promise(function(res,rej){var s=document.createElement('script');s.src='vendor/three-0.149.0.min.js';s.onload=function(){window.THREE?res(window.THREE):rej(new Error('three'));};s.onerror=function(){window.__threeP=null;rej(new Error('three'));};document.head.appendChild(s);});
  return window.__threeP;
}
function cargarPost(){if(window.THREE_POST)return Promise.resolve();if(window.__threePostP)return window.__threePostP;
  window.__threePostP=new Promise(function(res,rej){var s=document.createElement('script');s.src='vendor/three-post-0.149.0.js';s.onload=function(){res();};s.onerror=function(){window.__threePostP=null;rej();};document.head.appendChild(s);});return window.__threePostP;}
function nomM(s){return String(s||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();}
function titulo(s){return String(s||'').toLowerCase().replace(/(^|\s)\S/g,function(c){return c.toUpperCase();});}
function hhmm(d){if(!d)return '—';var x=new Date(d);return x.toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit',hour12:false});}
var PALETA=['#c8102e','#0a4fd6','#9aa3ad','#e9ecef','#d4a72c','#ff6a00','#12805a','#5c6673','#a3121f','#00a3e0','#ffcc00','#c0c6cf','#e02020','#2a5bd7','#00b386','#e35205'];// colores de carrera: rojo, azul, negro, blanco perla, oro, naranja, verde inglés, grafito, burdeo, celeste, amarillo
function colorDe(n){var s=0;for(var i=0;i<n.length;i++)s=(s*31+n.charCodeAt(i))>>>0;return PALETA[s%PALETA.length];}
var VEH={auto:'Furgón',moto:'Moto',bici:'Bicicleta'};
var ESTADOS_FIN=['entregado','reprogramado','cancelado','en_bodega_cancelado','retorno','siniestro'];

// ---------- datos ----------
function todo(q){var out=[];function pag(i){return q().range(i,i+999).then(function(r){if(r.error)throw r.error;out=out.concat(r.data||[]);if((r.data||[]).length===1000)return pag(i+1000);return out;});}return pag(0);}
function cargarDatos(){
  var A=window.__app||{},db=A.db,hoy=(A.fechaHoyCL||function(){return new Date().toISOString().slice(0,10);})();
  var ini=hoy+'T00:00:00-03:00';
  return Promise.all([
    todo(function(){return db.from('envios').select('id,codigo,mensajero,estado,comuna,monto,updated_at').eq('fecha',hoy).neq('estado','eliminado').not('mensajero','is',null).order('id');}),
    todo(function(){return db.from('historial_envios').select('id,codigo_envio,usuario,created_at').eq('estado','entregado').gte('created_at',ini).order('id');}),
    db.from('mensajeros').select('nombre,vehiculo,foto_url,activo'),
    db.from('inicio_ruta').select('mensajero,created_at,flex_app,manuales').eq('fecha',hoy),
    db.from('ubicaciones_mensajeros').select('mensajero,updated_at')
  ]).then(function(r){
    var env=r[0]||[],hist=r[1]||[],mens=(r[2]&&r[2].data)||[],ini=(r[3]&&r[3].data)||[],ubi=(r[4]&&r[4].data)||[];
    var M={};
    env.forEach(function(e){var k=nomM(e.mensajero);if(!k)return;var m=M[k]=M[k]||{k:k,env:[],ent:[]};m.env.push(e);});
    // tiempos de entrega: solo de envíos del día de ese mensajero
    var cods={};Object.keys(M).forEach(function(k){M[k].env.forEach(function(e){cods[e.codigo]=k;});});
    hist.forEach(function(x){var k=cods[x.codigo_envio];if(!k)return;M[k].ent.push(x.created_at);});
    var veh={},foto={};mens.forEach(function(x){veh[nomM(x.nombre)]=x.vehiculo||null;foto[nomM(x.nombre)]=x.foto_url||null;});
    var inicio={};ini.forEach(function(x){var k=nomM(x.mensajero);if(!inicio[k]||x.created_at<inicio[k].created_at)inicio[k]=x;});
    var gps={};ubi.forEach(function(x){gps[nomM(x.mensajero)]=x.updated_at;});
    var lista=Object.keys(M).map(function(k){var m=M[k];var c={};m.env.forEach(function(e){c[e.estado]=(c[e.estado]||0)+1;});
      var tot=m.env.length,ent=c.entregado||0,fin=ESTADOS_FIN.reduce(function(a,s){return a+(c[s]||0);},0);
      var tiempos=m.ent.map(function(t){return new Date(t).getTime();}).sort(function(a,b){return a-b;});
      // un código puede tener más de un registro 'entregado': quedarse con uno por envío
      var primera=tiempos[0]||null,ultima=tiempos[tiempos.length-1]||null;
      var span=primera&&ultima?(ultima-primera)/3600000:0;
      var ritmo=ent>1&&span>0.25?ent/span:null; // entregas por hora
      var prom=ent>1&&span>0?Math.round(span*60/(ent-1)):null; // minutos entre entregas
      var com={};m.env.forEach(function(e){var n=titulo(e.comuna||'Sin comuna');var o=com[n]=com[n]||{n:n,t:0,e:0};o.t++;if(e.estado==='entregado')o.e++;});
      var pcT=m.env.filter(function(e){return +e.monto>0;});var pcCob=pcT.filter(function(e){return e.estado==='entregado';}).reduce(function(a,e){return a+(+e.monto||0);},0);
      var pend=(c.en_ruta||0)+(c.en_bodega||0);
      var eta=ritmo&&pend?new Date(Date.now()+pend/ritmo*3600000):null;
      return {k:k,veh:veh[k]||null,foto:foto[k]||null,color:colorDe(k),tot:tot,ent:ent,fin:fin,c:c,pct:tot?ent/tot:0,primera:primera,ultima:ultima,ritmo:ritmo,prom:prom,
        comunas:Object.keys(com).map(function(n){return com[n];}).sort(function(a,b){return b.t-a.t;}),pcN:pcT.length,pcCob:pcCob,pend:pend,eta:eta,
        inicio:inicio[k]||null,gps:gps[k]||null};});
    lista.sort(function(a,b){return b.pct-a.pct||b.ent-a.ent||a.k.localeCompare(b.k);});
    lista.forEach(function(x,i){x.rank=i+1;});
    return {lista:lista,hoy:hoy,ts:Date.now()};
  });
}

// ---------- escena 3D ----------
function montar(T,cont,lab,onPick){
  // 14-12-2026 v3: estética de alto nivel. Pintura con barniz y reflejos (mapa de entorno PMREM), carrocerías con perfiles
  // curvos extruidos, luces y bajos de neón con halo aditivo, estela de avance por carril, chispas y "+1" en cada entrega,
  // pista oscura brillante con grilla, arco holográfico de META animado. Cámara ortográfica inclinada con leve flotación.
  var L=34,GUT=10.5,MR=3.4,LW=3.1,TH=50*Math.PI/180,ESC=1.65;
  if(T.ColorManagement&&'legacyMode' in T.ColorManagement)T.ColorManagement.legacyMode=false;
  var MOVIL=(window.innerWidth<900)||/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent||'');
  var ren=new T.WebGLRenderer({antialias:!MOVIL,alpha:true,powerPreference:'high-performance'});ren.setPixelRatio(MOVIL?1:Math.min((window.devicePixelRatio||1)*1.25,2));
  ren.shadowMap.enabled=!MOVIL;ren.shadowMap.type=T.PCFSoftShadowMap;ren.outputEncoding=T.sRGBEncoding;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.15;var POST=window.THREE_POST,comp=null,bloom=null;
  cont.appendChild(ren.domElement);ren.domElement.style.display='block';
  var sc=new T.Scene();sc.background=new T.Color(0x15180f);
  // entorno de estudio para reflejos de pintura y vidrio
  var envS=new T.Scene();envS.background=new T.Color(0x0b0d08);
  var panel=function(c,i,w,hh,x,y,z,ry,rx){var m=new T.Mesh(new T.PlaneGeometry(w,hh),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide}));m.position.set(x,y,z);m.rotation.y=ry||0;m.rotation.x=rx||0;envS.add(m);};
  panel(0xffffff,3,14,3,0,9,0,0,Math.PI/2);panel(0xffe2a8,1.8,10,4,-10,3,0,Math.PI/2);panel(0x9fd8ff,1.4,10,4,10,3,0,-Math.PI/2);panel(0xffffff,1.2,12,2.5,0,3,-10,0);
  var pm=new T.PMREMGenerator(ren);var envMap=pm.fromScene(envS,0.03).texture;sc.environment=envMap;pm.dispose();
  var cam=new T.OrthographicCamera(-1,1,1,-1,0.1,500);
  if(POST&&!MOVIL){try{comp=new POST.EffectComposer(ren);comp.addPass(new POST.RenderPass(sc,cam));bloom=new POST.UnrealBloomPass(new T.Vector2(1024,1024),0.42,0.35,0.9);comp.addPass(bloom);comp.addPass(new POST.ShaderPass(POST.GammaCorrectionShader));ren.toneMapping=T.ACESFilmicToneMapping;}catch(e){comp=null;}}
  sc.add(new T.HemisphereLight(0xdfe8ff,0x0c0e08,0.35));
  var sol=new T.DirectionalLight(0xfff1dc,1.6);sol.castShadow=true;sol.shadow.mapSize.set(2048,2048);sol.shadow.bias=-0.0004;sol.shadow.radius=5;sc.add(sol);sc.add(sol.target);
  var grupo=new T.Group();sc.add(grupo);var fx=new T.Group();sc.add(fx);
  var veh={},tags={},nombres={},n=0,Wu=L+GUT+MR;
  // texturas utilitarias
  function texGlow(){var c=document.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d');var g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;}
  function texTrail(){var c=document.createElement('canvas');c.width=256;c.height=32;var x=c.getContext('2d');var g=x.createLinearGradient(0,0,256,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.85,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,.95)');x.fillStyle=g;x.fillRect(0,0,256,32);
    var v=x.createLinearGradient(0,0,0,32);v.addColorStop(0,'rgba(0,0,0,1)');v.addColorStop(.5,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,1)');x.globalCompositeOperation='destination-out';x.fillStyle=v;x.fillRect(0,0,256,32);return new T.CanvasTexture(c);}
  var GLOW=texGlow(),TRAIL=texTrail();var LOGO=null;try{LOGO=new T.TextureLoader().load('vendor/logo-transparente.png');LOGO.encoding=T.sRGBEncoding;LOGO.anisotropy=4;}catch(e){}
  var glow=function(color,s,op){var m=new T.Sprite(new T.SpriteMaterial({map:GLOW,color:color,transparent:true,opacity:op==null?.9:op,blending:T.AdditiveBlending,depthWrite:false}));m.scale.set(s,s,1);return m;};
  var pintura=function(c){return new T.MeshPhysicalMaterial({color:c,metalness:.55,roughness:.28,clearcoat:1,clearcoatRoughness:.08,envMapIntensity:1.25});};
  var negro=new T.MeshStandardMaterial({color:0x0f1012,roughness:.55,metalness:.3});
  var goma=new T.MeshStandardMaterial({color:0x141414,roughness:.9,metalness:0});
  var cromo=new T.MeshStandardMaterial({color:0xd8dde3,roughness:.15,metalness:1,envMapIntensity:1.4});
  var vidrio=new T.MeshPhysicalMaterial({color:0x0a1018,metalness:.2,roughness:.05,clearcoat:1,envMapIntensity:1.6,transparent:true,opacity:.92});
  var piel=new T.MeshStandardMaterial({color:0xe9c4a0,roughness:.6});
  var oroM=new T.MeshPhysicalMaterial({color:0xf2c95c,metalness:.35,roughness:.32,clearcoat:.8,envMapIntensity:1.2});
  var emi=function(c,i){return new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i||2,roughness:.4});};
  var sh=function(m){m.castShadow=true;return m;};
  function extruir(puntos,ancho,bev){var s=new T.Shape();s.moveTo(puntos[0][0],puntos[0][1]);for(var i=1;i<puntos.length;i++){var p=puntos[i];if(p.length===4)s.quadraticCurveTo(p[0],p[1],p[2],p[3]);else s.lineTo(p[0],p[1]);}
    var g=new T.ExtrudeGeometry(s,{depth:ancho,bevelEnabled:true,bevelThickness:bev||0.06,bevelSize:bev||0.06,bevelSegments:4,curveSegments:14,steps:1});g.translate(0,0,-ancho/2);g.computeVertexNormals();return g;}
  function ruedaAuto(r,w,color){var g=new T.Group();var tg=new T.CylinderGeometry(r,r,w,32);tg.rotateX(Math.PI/2);g.add(sh(new T.Mesh(tg,goma)));
    var rim=new T.CylinderGeometry(r*.68,r*.68,w+.02,24);rim.rotateX(Math.PI/2);g.add(new T.Mesh(rim,cromo));
    for(var i=0;i<5;i++){var sp=new T.Mesh(new T.BoxGeometry(r*1.25,r*.14,w+.04),negro);sp.rotation.z=i*Math.PI/5;g.add(sp);}
    var aro=new T.Mesh(new T.TorusGeometry(r*.7,0.018,8,32),emi(color,2.2));aro.position.z=w/2+.02;g.add(aro);var aro2=aro.clone();aro2.position.z=-w/2-.02;g.add(aro2);return g;}
  function hacerVehiculo(tipo,color){var g=new T.Group(),ruedas=[],col=new T.Color(color),paint=pintura(col);
    if(tipo==='bici'){
      [-0.58,0.58].forEach(function(x){var w=new T.Group();w.add(sh(new T.Mesh(new T.TorusGeometry(0.38,0.045,12,40),goma)));var ar=new T.Mesh(new T.TorusGeometry(0.33,0.018,8,40),emi(col,2.5));w.add(ar);
        for(var i=0;i<8;i++){var sp=new T.Mesh(new T.CylinderGeometry(0.006,0.006,0.64,4),cromo);sp.rotation.z=i*Math.PI/8;w.add(sp);}w.position.set(x,0.42,0);g.add(w);ruedas.push(w);});
      var tubo=function(pts,r,m){var c=new T.CatmullRomCurve3(pts.map(function(p){return new T.Vector3(p[0],p[1],0);}));return sh(new T.Mesh(new T.TubeGeometry(c,24,r,8,false),m));};
      g.add(tubo([[-0.58,0.42],[-0.12,0.45],[0.12,0.92],[0.5,0.95],[0.58,0.42]],0.035,paint));g.add(tubo([[-0.12,0.45],[-0.22,0.98]],0.03,paint));
      var bat=sh(new T.Mesh(new T.BoxGeometry(0.42,0.12,0.1),negro));bat.position.set(0.06,0.7,0);bat.rotation.z=0.95;g.add(bat);
      var man=sh(new T.Mesh(new T.CylinderGeometry(0.02,0.02,0.5,8),negro));man.rotation.x=Math.PI/2;man.position.set(0.5,1.03,0);g.add(man);
      var faro=new T.Mesh(new T.SphereGeometry(0.05,12,8),emi(0xfff4d0,4));faro.position.set(0.58,0.98,0);g.add(faro);var gf=glow(0xfff1c8,0.7,.8);gf.position.copy(faro.position);g.add(gf);
      var tor=sh(new T.Mesh(new T.CapsuleGeometry?new T.CapsuleGeometry(0.17,0.42,6,12):new T.CylinderGeometry(0.17,0.2,0.6,12),paint));tor.position.set(0.02,1.33,0);tor.rotation.z=-0.75;g.add(tor);
      var brazo=sh(new T.Mesh(new T.CapsuleGeometry?new T.CapsuleGeometry(0.06,0.36,4,8):new T.CylinderGeometry(0.06,0.06,0.4,8),paint));brazo.position.set(0.32,1.22,0);brazo.rotation.z=-1.2;g.add(brazo);
      var mochila=sh(new T.Mesh(new T.BoxGeometry(0.36,0.38,0.36),oroM));mochila.position.set(-0.2,1.47,0);mochila.rotation.z=-0.55;g.add(mochila);
      var cab=sh(new T.Mesh(new T.SphereGeometry(0.15,20,16),piel));cab.position.set(0.3,1.68,0);g.add(cab);
      var casco=sh(new T.Mesh(new T.SphereGeometry(0.18,24,16,0,Math.PI*2,0,Math.PI*0.55),paint));casco.position.set(0.28,1.71,0);casco.rotation.z=-0.3;g.add(casco);
      var under=glow(col,1.9,.55);under.position.set(0,0.06,0);under.scale.set(1.9,0.7,1);g.add(under);
    }else if(tipo==='moto'){
      [-0.66,0.66].forEach(function(x){var w=ruedaAuto(0.33,0.17,col);w.position.set(x,0.33,0);g.add(w);ruedas.push(w);});
      var carenado=sh(new T.Mesh(extruir([[-0.5,0.45],[-0.2,0.5],[0.1,0.62],[0.5,0.85,0.72,0.72],[0.8,0.5],[0.55,0.38],[0.0,0.36],[-0.5,0.45]],0.3,0.05),paint));g.add(carenado);
      var asiento=sh(new T.Mesh(extruir([[-0.62,0.62],[-0.1,0.66],[0.05,0.72],[-0.1,0.6],[-0.62,0.56]],0.26,0.03),negro));g.add(asiento);
      var escape=sh(new T.Mesh(new T.CylinderGeometry(0.05,0.06,0.5,12),cromo));escape.rotation.z=Math.PI/2+0.2;escape.position.set(-0.42,0.38,0.17);g.add(escape);
      var caja=sh(new T.Mesh(new T.BoxGeometry(0.5,0.46,0.56),new T.MeshPhysicalMaterial({color:0x1f221b,metalness:.5,roughness:.3,clearcoat:1})));caja.position.set(-0.66,1.0,0);g.add(caja);
      var franja=new T.Mesh(new T.BoxGeometry(0.51,0.035,0.57),emi(col,3));franja.position.set(-0.66,0.98,0);g.add(franja);if(LOGO){var lgm=new T.Mesh(new T.PlaneGeometry(0.46,0.27),new T.MeshStandardMaterial({map:LOGO,transparent:true,emissive:0xc8a84b,emissiveMap:LOGO,emissiveIntensity:.5,depthWrite:false}));lgm.position.set(-0.66,1.1,0.29);g.add(lgm);}
      var tor=sh(new T.Mesh(new T.CapsuleGeometry?new T.CapsuleGeometry(0.17,0.4,6,12):new T.CylinderGeometry(0.18,0.21,0.6,12),new T.MeshStandardMaterial({color:0x1d2018,roughness:.7})));tor.position.set(-0.05,1.08,0);tor.rotation.z=-0.95;g.add(tor);
      var brazo=sh(new T.Mesh(new T.CapsuleGeometry?new T.CapsuleGeometry(0.06,0.34,4,8):new T.CylinderGeometry(0.06,0.06,0.4,8),new T.MeshStandardMaterial({color:0x1d2018})));brazo.position.set(0.3,0.95,0);brazo.rotation.z=-1.35;g.add(brazo);
      var casco=sh(new T.Mesh(new T.SphereGeometry(0.21,24,18),paint));casco.position.set(0.22,1.36,0);g.add(casco);
      var visor=new T.Mesh(new T.SphereGeometry(0.215,24,18,-0.9,1.8,1.1,0.7),vidrio);visor.position.copy(casco.position);visor.rotation.y=Math.PI/2;g.add(visor);
      var faro=new T.Mesh(new T.BoxGeometry(0.04,0.07,0.16),emi(0xfff4d0,5));faro.position.set(0.8,0.58,0);g.add(faro);var gf=glow(0xfff1c8,0.6,.75);gf.position.set(0.86,0.58,0);g.add(gf);
      var tl=new T.Mesh(new T.BoxGeometry(0.03,0.05,0.18),emi(0xff2a2a,4));tl.position.set(-0.92,0.82,0);g.add(tl);var gt=glow(0xff3030,0.6,.7);gt.position.set(-0.95,0.82,0);g.add(gt);
      var under=glow(col,2.2,.6);under.position.set(0,0.05,0);under.scale.set(2.2,0.8,1);g.add(under);
    }else{
      // furgón de reparto TransPgso: carrocería plomo metalizado con barniz, logo dorado a los costados y franja del color del mensajero
      var carro=new T.MeshPhysicalMaterial({color:0x8e959c,metalness:.65,roughness:.3,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:1.2});// plomo metalizado
      var cuerpo=sh(new T.Mesh(extruir([[-1.25,0.2],[-1.27,1.12],[-1.18,1.22],[0.5,1.22],[0.62,1.18],[0.98,0.74],[1.18,0.66,1.24,0.5],[1.25,0.26],[1.15,0.18],[-1.25,0.2]],0.98,0.05),carro));g.add(cuerpo);
      var parab=new T.Mesh(extruir([[0.6,1.13],[0.94,0.75],[0.98,0.74],[0.66,1.15],[0.6,1.13]],1.02,0.015),vidrio);g.add(parab);
      [0.535,-0.535].forEach(function(z){var vl=new T.Mesh(new T.PlaneGeometry(0.5,0.3),vidrio);vl.position.set(0.52,0.92,z);vl.rotation.y=z>0?0:Math.PI;g.add(vl);
        var fr=new T.Mesh(new T.PlaneGeometry(2.3,0.1),emi(col,1.8));fr.position.set(-0.1,0.36,z*1.002);fr.rotation.y=z>0?0:Math.PI;g.add(fr);
        if(LOGO){var lg=new T.Mesh(new T.PlaneGeometry(1.25,0.74),new T.MeshStandardMaterial({map:LOGO,transparent:true,roughness:.35,metalness:.3,emissive:0xc8a84b,emissiveMap:LOGO,emissiveIntensity:.15,depthWrite:false}));lg.position.set(-0.45,0.78,z*1.004);lg.rotation.y=z>0?0:Math.PI;g.add(lg);}});
      if(LOGO){var lr=new T.Mesh(new T.PlaneGeometry(1.5,0.89),new T.MeshStandardMaterial({map:LOGO,transparent:true,roughness:.35,metalness:.3,emissive:0xc8a84b,emissiveMap:LOGO,emissiveIntensity:.15,depthWrite:false}));lr.rotation.x=-Math.PI/2;lr.position.set(-0.35,1.285,0);g.add(lr);}
      var franjaT=new T.Mesh(new T.PlaneGeometry(1.74,0.12),emi(col,1.6));franjaT.rotation.x=-Math.PI/2;franjaT.position.set(-0.3,1.282,0.4);g.add(franjaT);var franjaT2=franjaT.clone();franjaT2.position.z=-0.4;g.add(franjaT2);
      var base=sh(new T.Mesh(new T.BoxGeometry(2.52,0.16,1.0),new T.MeshPhysicalMaterial({color:0x22251c,metalness:.5,roughness:.35,clearcoat:.8})));base.position.set(0,0.27,0);g.add(base);
      var defD=sh(new T.Mesh(new T.BoxGeometry(0.12,0.16,1.0),negro));defD.position.set(1.24,0.26,0);g.add(defD);var defT=sh(new T.Mesh(new T.BoxGeometry(0.1,0.14,1.0),negro));defT.position.set(-1.29,0.26,0);g.add(defT);
      [[-0.78,0.5],[0.78,0.5],[-0.78,-0.5],[0.78,-0.5]].forEach(function(p){var w=ruedaAuto(0.28,0.2,col);w.position.set(p[0],0.28,p[1]);g.add(w);ruedas.push(w);});
      [0.34,-0.34].forEach(function(z){var lz=new T.Mesh(new T.BoxGeometry(0.03,0.08,0.24),emi(0xfff4d0,5));lz.position.set(1.25,0.6,z);g.add(lz);var gf=glow(0xfff1c8,0.6,.7);gf.position.set(1.3,0.6,z);g.add(gf);
        var lt=new T.Mesh(new T.BoxGeometry(0.03,0.32,0.1),emi(0xff2020,4));lt.position.set(-1.3,0.72,z*1.25);g.add(lt);});
      var under=glow(col,3.4,.5);under.position.set(0,0.04,0);under.scale.set(3.4,1.4,1);g.add(under);
    }
    g.scale.setScalar(ESC);g.traverse(function(o){o.userData.k=null;});
    return {g:g,ruedas:ruedas};}
  // pista
  var checkerTex=null,metaBand=null,lineas=[];
  // pista en S: todos los carriles siguen la misma curva (paralelos), recta al partir y en la META
  var AMP=0;function OF(x){return x<=0||x>=L?0:AMP*Math.sin(2*Math.PI*x/L);}function SL(x){return x<=0||x>=L?0:AMP*2*Math.PI/L*Math.cos(2*Math.PI*x/L);}
  function llenarCinta(geo,x0,x1,zc,ancho,y){var pos=geo.attributes.position,seg=pos.count/2-1;for(var i=0;i<=seg;i++){var x=x0+(x1-x0)*i/seg,sl=SL(x),nl=Math.sqrt(1+sl*sl),nx=-sl/nl,nz=1/nl,z=zc+OF(x);
      pos.setXYZ(i*2,x-nx*ancho/2,y,z-nz*ancho/2);pos.setXYZ(i*2+1,x+nx*ancho/2,y,z+nz*ancho/2);}pos.needsUpdate=true;geo.computeBoundingSphere();}
  function cinta(x0,x1,zc,ancho,material,y,seg,rep){seg=seg||90;var geo=new T.BufferGeometry();var pos=new Float32Array((seg+1)*6),uv=new Float32Array((seg+1)*4),idx=[];
    for(var i=0;i<=seg;i++){uv[i*4]=i/seg*(rep||1);uv[i*4+1]=0;uv[i*4+2]=i/seg*(rep||1);uv[i*4+3]=1;if(i<seg){var a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}}
    geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setIndex(idx);llenarCinta(geo,x0,x1,zc,ancho,y||0);geo.computeVertexNormals();
    var m=new T.Mesh(geo,material);return m;}
  function texDash(){var c=document.createElement('canvas');c.width=64;c.height=8;var x=c.getContext('2d');x.clearRect(0,0,64,8);x.fillStyle='rgba(235,226,196,.55)';x.fillRect(0,0,30,8);var t=new T.CanvasTexture(c);t.wrapS=T.RepeatWrapping;return t;}
  function pista(){
    while(grupo.children.length)grupo.remove(grupo.children[0]);lineas=[];
    var prof=Math.max(1,n)*LW,zc=prof/2-LW/2;
    var gc=document.createElement('canvas');gc.width=gc.height=128;var gx=gc.getContext('2d');gx.fillStyle='#0c0f0a';gx.fillRect(0,0,128,128);gx.strokeStyle='rgba(200,168,75,.16)';gx.lineWidth=2;gx.strokeRect(0,0,128,128);
    var gt=new T.CanvasTexture(gc);gt.wrapS=gt.wrapT=T.RepeatWrapping;gt.repeat.set((Wu+60)/3,(prof+60)/3);gt.encoding=T.sRGBEncoding;
    var piso=new T.Mesh(new T.PlaneGeometry(Wu+60,prof+60+AMP*2),new T.MeshStandardMaterial({map:gt,roughness:.8,metalness:.2}));piso.rotation.x=-Math.PI/2;piso.position.set(L/2,-0.04,zc);piso.receiveShadow=true;grupo.add(piso);
    var asfM=[new T.MeshPhysicalMaterial({color:0x1c1e1f,roughness:.4,metalness:.35,clearcoat:.4,clearcoatRoughness:.35,envMapIntensity:.55}),new T.MeshPhysicalMaterial({color:0x17191a,roughness:.4,metalness:.35,clearcoat:.4,clearcoatRoughness:.35,envMapIntensity:.55})];
    for(var i=0;i<Math.max(1,n);i++){var cr=cinta(-0.8,L+0.8,i*LW,LW,asfM[i%2],0,120);cr.receiveShadow=true;grupo.add(cr);}
    var dash=texDash(),dM=new T.MeshBasicMaterial({map:dash,transparent:true,depthWrite:false});
    for(var j=1;j<n;j++){grupo.add(cinta(0,L,j*LW-LW/2,0.07,dM,0.008,120,L/1.6));}
    var neon=emi(0xe8c766,1.3);[-LW/2,Math.max(1,n)*LW-LW/2].forEach(function(z){grupo.add(cinta(-0.8,L+0.8,z,0.12,neon,0.02,120));});
    var sal=new T.Mesh(new T.PlaneGeometry(0.16,prof),new T.MeshBasicMaterial({color:0xcfc8b0}));sal.rotation.x=-Math.PI/2;sal.position.set(-0.6,0.01,zc);grupo.add(sal);
    // META: tablero a cuadros animado + arco holográfico
    var cv=document.createElement('canvas');cv.width=cv.height=64;var cx=cv.getContext('2d');for(var a=0;a<4;a++)for(var b=0;b<4;b++){cx.fillStyle=(a+b)%2?'#0d0d0d':'#f4f1e6';cx.fillRect(a*16,b*16,16,16);}
    checkerTex=new T.CanvasTexture(cv);checkerTex.wrapS=checkerTex.wrapT=T.RepeatWrapping;checkerTex.repeat.set(1,Math.max(1,prof/1.1));checkerTex.magFilter=T.NearestFilter;checkerTex.encoding=T.sRGBEncoding;
    var meta=new T.Mesh(new T.PlaneGeometry(1.1,prof),new T.MeshStandardMaterial({map:checkerTex,roughness:.5,emissive:0xffffff,emissiveMap:checkerTex,emissiveIntensity:.25}));meta.rotation.x=-Math.PI/2;meta.position.set(L+0.55,0.012,zc);grupo.add(meta);
    [-LW/2-0.55,prof-LW/2+0.55].forEach(function(z){var p=sh(new T.Mesh(new T.BoxGeometry(0.32,4.2,0.32),oroM));p.position.set(L+0.55,2.1,z);grupo.add(p);var tira=new T.Mesh(new T.BoxGeometry(0.06,3.8,0.34),emi(0xe8c766,3));tira.position.set(L+0.4,2.1,z);grupo.add(tira);});
    var viga=sh(new T.Mesh(new T.BoxGeometry(0.4,0.5,prof+1.5),new T.MeshPhysicalMaterial({color:0x111309,metalness:.6,roughness:.3,clearcoat:1})));viga.position.set(L+0.55,4.3,zc);grupo.add(viga);
    metaBand=new T.Mesh(new T.BoxGeometry(0.42,0.1,prof+1.52),emi(0xe8c766,3.5));metaBand.position.set(L+0.55,4.05,zc);grupo.add(metaBand);
    var cvb=document.createElement('canvas');cvb.width=1024;cvb.height=160;var bx=cvb.getContext('2d');bx.clearRect(0,0,1024,160);bx.shadowColor='#e8c766';bx.shadowBlur=30;bx.fillStyle='#ffe9a6';bx.font='900 120px DM Sans, Arial, sans-serif';bx.textAlign='center';bx.textBaseline='middle';bx.fillText('META',512,86);
    var tb=new T.CanvasTexture(cvb);tb.encoding=T.sRGBEncoding;var ban=new T.Mesh(new T.PlaneGeometry(4.6,0.72),new T.MeshBasicMaterial({map:tb,transparent:true,depthWrite:false}));ban.position.set(L+0.55,5.0,-LW/2-0.9);grupo.add(ban);
    sol.position.set(L*0.25,34,zc+14);sol.target.position.set(L/2,0,zc);var c2=sol.shadow.camera;c2.left=-(L/2+8);c2.right=L/2+8;c2.top=prof/2+10;c2.bottom=-(prof/2+10);c2.near=1;c2.far=100;c2.updateProjectionMatrix();
    encuadre();
  }
  var camBase=new T.Vector3(),camLook=new T.Vector3();
  function encuadre(){
    var W=cont.clientWidth||900;var pxU=W/Wu;var prof=Math.max(1,n)*LW;
    var Hpx=Math.round(((prof+AMP*2)*Math.sin(TH)+LW*1.4+5.2)*pxU);cont.style.height=Hpx+'px';if(lab)lab.style.height=Hpx+'px';
    ren.setSize(W,Hpx);if(comp){comp.setPixelRatio(ren.getPixelRatio());comp.setSize(W,Hpx);if(bloom)bloom.setSize(W*ren.getPixelRatio(),Hpx*ren.getPixelRatio());}var Hu=Hpx/pxU;cam.left=-Wu/2;cam.right=Wu/2;cam.top=Hu/2;cam.bottom=-Hu/2;cam.updateProjectionMatrix();
    var cxw=(L+MR-GUT)/2+0.2,zc=prof/2-LW/2,D=60;camBase.set(cxw,D*Math.sin(TH),zc+D*Math.cos(TH));camLook.set(cxw,0,zc-0.9);cam.position.copy(camBase);cam.lookAt(camLook);
  }
  // estela de avance y efectos
  function hacerEstela(color){var m=cinta(0,0.01,0,0.9,new T.MeshBasicMaterial({map:TRAIL,color:color,transparent:true,opacity:.4,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),0.02,50);grupo.add(m);return m;}
  function hacerRafagas(){var arr=[];for(var i=0;i<3;i++){var r=new T.Mesh(new T.PlaneGeometry(1.4,0.035),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}));r.userData.f=i/3;fx.add(r);arr.push(r);}return arr;}
  var particulas=[];
  function chispas(x,z,color){for(var i=0;i<26;i++){var s=glow(color,0.35+Math.random()*.25,1);s.position.set(x,0.6,z);s.userData={v:new T.Vector3((Math.random()-.3)*5,2+Math.random()*4,(Math.random()-.5)*4),vida:1};fx.add(s);particulas.push(s);}
    var anillo=new T.Mesh(new T.RingGeometry(0.2,0.32,40),new T.MeshBasicMaterial({color:color,transparent:true,opacity:.9,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false}));anillo.rotation.x=-Math.PI/2;anillo.position.set(x,0.05,z);anillo.userData={anillo:1,vida:1};fx.add(anillo);particulas.push(anillo);}
  function masUno(k,dn){var v=veh[k];if(!v)return;var el=document.createElement('div');el.textContent='+'+dn;el.style.cssText='position:absolute;transform:translate(-50%,-50%);font:900 18px DM Sans,sans-serif;color:#7dffb5;text-shadow:0 0 12px #36c47f;pointer-events:none;transition:transform 1.4s ease-out,opacity 1.4s ease-out';
    var p=new T.Vector3(v.x,1.6,v.z+OF(v.x)).project(cam);el.style.left=((p.x+1)/2*ren.domElement.clientWidth)+'px';el.style.top=((1-p.y)/2*ren.domElement.clientHeight)+'px';lab.appendChild(el);
    requestAnimationFrame(function(){el.style.transform='translate(-50%,-180%) scale(1.3)';el.style.opacity='0';});setTimeout(function(){if(el.parentNode)el.parentNode.removeChild(el);},1500);}
  var orden='',prevEnt={};
  function actualizar(lista){
    var claves=lista.map(function(x){return x.k;}).slice().sort().join('|');
    var tiposCambio=lista.some(function(x){var v=veh[x.k];return v&&(x.veh||'auto')!==v.tipo;});
    if(claves!==orden||tiposCambio){
      Object.keys(veh).forEach(function(k){sc.remove(veh[k].g);(veh[k].raf||[]).forEach(function(r){fx.remove(r);});});veh={};lab.innerHTML='';tags={};nombres={};orden=claves;n=lista.length;pista();
      lista.forEach(function(x){var tipo=x.veh||'auto';var v=hacerVehiculo(tipo,x.color);v.tipo=tipo;v.k=x.k;v.x=0;v.z=(x.rank-1)*LW;v.g.position.set(v.x,0,v.z);v.g.traverse(function(o){o.userData.k=x.k;});sc.add(v.g);v.estela=hacerEstela(new T.Color(x.color));v.raf=hacerRafagas();v.con=new T.Mesh(new T.PlaneGeometry(1.7,0.09),new T.MeshBasicMaterial({color:new T.Color(x.color),transparent:true,opacity:.9}));v.con.rotation.x=-Math.PI/2;v.con.position.set(-1.45,0.03,v.z);grupo.add(v.con);var pt=glow(new T.Color(x.color),0.55,1);pt.position.set(-0.55,0.08,0);v.con.add(pt);pt.position.set(0.85,0,0.05);veh[x.k]=v;
        var nm=document.createElement('div');nm.style.cssText='position:absolute;left:10px;transform:translateY(-50%);width:'+Math.round((GUT-1.4)*(cont.clientWidth/Wu))+'px;display:flex;align-items:center;gap:9px;pointer-events:auto;cursor:pointer;font:600 13px DM Sans,system-ui,sans-serif;color:#f1ecda;white-space:nowrap;overflow:hidden;padding:6px 8px;border-radius:12px;transition:background .2s';
        nm.onclick=function(){onPick(x.k);};lab.appendChild(nm);nombres[x.k]=nm;
        var tg=document.createElement('div');tg.style.cssText='position:absolute;transform:translate(0,-50%);pointer-events:auto;cursor:pointer;font:800 12px DM Sans,system-ui,sans-serif;color:#fff;background:rgba(14,16,10,.72);border:1px solid rgba(232,199,102,.55);padding:3px 9px;border-radius:999px;box-shadow:0 0 14px rgba(232,199,102,.25),0 4px 10px rgba(0,0,0,.4);white-space:nowrap;backdrop-filter:blur(4px)';
        tg.onclick=function(){onPick(x.k);};lab.appendChild(tg);tags[x.k]=tg;prevEnt[x.k]=x.ent;});
    }
    lider=lista[0]&&lista[0].ent>0?lista[0].k:null;
    lista.forEach(function(x){var v=veh[x.k];if(!v)return;if(v.pct!=null&&v.pct<1&&x.pct>=1)v.confeti=true;v.pct=x.pct;v.obj=0.2+x.pct*(L-1.6);v.objZ=(x.rank-1)*LW;v.color=x.color;
      if(prevEnt[x.k]!=null&&x.ent>prevEnt[x.k]){v.pendFx=(v.pendFx||0)+(x.ent-prevEnt[x.k]);}prevEnt[x.k]=x.ent;
      var med=x.rank<=3?['linear-gradient(135deg,#fff3b0,#e8b93a)','linear-gradient(135deg,#ffffff,#b9bec7)','linear-gradient(135deg,#ffd2a1,#b8743a)'][x.rank-1]:null;
      nombres[x.k].innerHTML='<span style="flex:none;width:26px;height:26px;border-radius:9px;display:flex;align-items:center;justify-content:center;font:900 12.5px DM Sans,sans-serif;'+(med?'background:'+med+';color:#1a1d13;box-shadow:0 0 14px rgba(232,199,102,.45)':'background:rgba(255,255,255,.06);color:rgba(233,228,210,.75);border:1px solid rgba(255,255,255,.08)')+'">'+x.rank+'</span>'+
        '<span style="flex:none;width:10px;height:10px;border-radius:50%;background:'+x.color+';box-shadow:0 0 10px '+x.color+'"></span><span style="overflow:hidden;text-overflow:ellipsis">'+titulo(x.k)+'</span>';
      var lleno=x.pct>=1;tags[x.k].innerHTML='<b style="color:'+(lleno?'#7dffb5':'#ffe59a')+'">'+x.ent+'</b><span style="opacity:.6">/'+x.tot+'</span>'+(lleno?' <span style="color:#7dffb5">META</span>':'');tags[x.k].style.borderColor=lleno?'rgba(54,196,127,.8)':'rgba(232,199,102,.55)';});
  }
  var ray=new T.Raycaster(),ms=new T.Vector2();
  function click(ev){var r=ren.domElement.getBoundingClientRect();ms.x=((ev.clientX-r.left)/r.width)*2-1;ms.y=-((ev.clientY-r.top)/r.height)*2+1;ray.setFromCamera(ms,cam);
    var objs=[];Object.keys(veh).forEach(function(k){objs.push(veh[k].g);});var hit=ray.intersectObjects(objs,true)[0];if(hit&&hit.object.userData.k)onPick(hit.object.userData.k);}
  ren.domElement.addEventListener('click',click);
  var sel=null,raf=0,t0=performance.now(),v3=new T.Vector3(),intro=0,lider=null;
  var foco=new T.SpotLight(0xffe9b0,0,30,0.32,0.6,1.2);sc.add(foco);sc.add(foco.target);
  function loop(t){raf=requestAnimationFrame(loop);if(document.hidden){t0=t;return;}var dt=Math.min(0.05,(t-t0)/1000);t0=t;var W=ren.domElement.clientWidth,H=ren.domElement.clientHeight;
    if(intro<1){intro=Math.min(1,intro+dt/1.6);var e=1-Math.pow(1-intro,3);cam.zoom=0.62+0.38*e;cam.position.set(camBase.x-6*(1-e),camBase.y,camBase.z);cam.lookAt(camLook);cam.updateProjectionMatrix();}
    if(metaBand)metaBand.material.emissiveIntensity=2.6+Math.sin(t/500)*0.8;
    if(lider&&veh[lider]){var lv=veh[lider];foco.position.set(lv.x,9,lv.z+OF(lv.x)+3);foco.target.position.set(lv.x,0,lv.z+OF(lv.x));foco.intensity=2.2;}else foco.intensity=0;
    Object.keys(veh).forEach(function(k){var v=veh[k];if(v.obj==null)return;var dx=(v.obj-v.x)*Math.min(1,dt*1.3);v.x+=dx;v.z+=(v.objZ-v.z)*Math.min(1,dt*2.2);var zz=v.z+OF(v.x);v.g.position.x=v.x;v.g.position.z=zz;v.g.rotation.y=-Math.atan(SL(v.x));
      v.ruedas.forEach(function(r){r.rotation.z-=(dx/0.3)+(Math.abs(v.obj-v.x)>0.02?0:0);});
      var s=(sel===k?1.18:1)*ESC;v.g.scale.setScalar(v.g.scale.x+(s-v.g.scale.x)*0.2);v.g.position.y=(sel===k?Math.abs(Math.sin(t/220))*0.12:0)+Math.sin(t/260+v.z)*0.012;
      if(v.estela){llenarCinta(v.estela.geometry,-0.6,Math.max(-0.55,v.x-0.9*ESC),v.z,0.9,0.02);v.estela.material.opacity=sel&&sel!==k?.12:.4;}
      if(v.raf){var mov=v.pct<1;v.raf.forEach(function(r,ii){r.userData.f=(r.userData.f+dt*(0.9+ii*0.15))%1;var f=r.userData.f,xx=v.x-1.1*ESC-f*2.6,off=(ii-1)*0.32;r.position.set(xx,0.35+ii*0.25,v.z+OF(xx)+off);r.rotation.set(-Math.PI/2,0,Math.atan(SL(xx)));r.material.opacity=mov?(1-f)*0.5*(sel&&sel!==k?.3:1):0;});}
      if(v.pendFx&&Math.abs(v.obj-v.x)<0.6){chispas(v.x+0.9,zz,v.color);masUno(k,v.pendFx);v.pendFx=0;}
      if(v.confeti&&Math.abs(v.obj-v.x)<0.6){['#ffd54a','#36c47f','#5b8def','#ff6fae','#ffffff'].forEach(function(c){chispas(v.x+1.2,zz,c);});v.confeti=false;}
      if(v.con){v.con.position.z=v.z;v.con.material.opacity=sel&&sel!==k?.25:.9;}
      v3.set(v.x+1.45*ESC,0.55*ESC,zz);v3.project(cam);var tg=tags[k];if(tg){tg.style.left=((v3.x+1)/2*W)+'px';tg.style.top=((1-v3.y)/2*H)+'px';tg.style.outline=sel===k?'2px solid #ffe59a':'none';}
      v3.set(-1.9,0.55*ESC,v.z);v3.project(cam);var nm=nombres[k];if(nm){nm.style.top=((1-v3.y)/2*H)+'px';nm.style.opacity=sel&&sel!==k?.5:1;nm.style.background=sel===k?'rgba(232,199,102,.14)':'transparent';}});
    for(var i=particulas.length-1;i>=0;i--){var p=particulas[i],u=p.userData;u.vida-=dt*(u.anillo?1.1:1.3);
      if(u.anillo){var sc2=1+(1-u.vida)*9;p.scale.set(sc2,sc2,sc2);p.material.opacity=Math.max(0,u.vida*.9);}
      else{u.v.y-=9*dt;p.position.addScaledVector(u.v,dt);p.material.opacity=Math.max(0,u.vida);}
      if(u.vida<=0){fx.remove(p);particulas.splice(i,1);}}
    if(comp)comp.render();else ren.render(sc,cam);}
  raf=requestAnimationFrame(loop);
  function resize(){if(!cont.clientWidth)return;encuadre();Object.keys(nombres).forEach(function(k){nombres[k].style.width=Math.round((GUT-1.4)*(cont.clientWidth/Wu))+'px';});}
  var ro=window.ResizeObserver?new ResizeObserver(function(){resize();}):null;if(ro)ro.observe(cont.parentNode||cont);
  pista();
  return {actualizar:actualizar,seleccionar:function(k){sel=k;},destroy:function(){cancelAnimationFrame(raf);if(ro)ro.disconnect();ren.domElement.removeEventListener('click',click);try{envMap.dispose();ren.dispose();}catch(e){}if(ren.domElement.parentNode)ren.domElement.parentNode.removeChild(ren.domElement);lab.innerHTML='';}};
}

// ---------- detalle del mensajero ----------
function Detalle(p){
  var x=p.x;if(!x)return null;
  var A=window.__app||{},db=A.db;
  var f=function(n){return (n||0).toLocaleString('es-CL');};
  var fila=function(l,v,col){return h('div',{key:l,style:{display:'flex',justifyContent:'space-between',gap:10,padding:'6px 0',borderBottom:'1px solid rgba(255,255,255,.06)',fontSize:12.5}},h('span',{style:{color:'rgba(233,228,210,.7)'}},l),h('b',{style:{color:col||'#fff',textAlign:'right'}},v));};
  var hace=function(t){if(!t)return '—';var m=Math.round((Date.now()-new Date(t).getTime())/60000);return m<1?'ahora':m<60?'hace '+m+' min':'hace '+Math.floor(m/60)+' h '+(m%60)+' min';};
  var est=[['entregado','Entregados','#36c47f'],['en_ruta','En ruta','#e8b84a'],['en_bodega','En bodega','#4aa3c8'],['reprogramado','Reprogramados','#b06ad6'],['cancelado','Cancelados','#e0473f'],['en_bodega_cancelado','Bodega cancelado','#e0473f'],['retorno','Retorno','#e0473f'],['siniestro','Siniestro','#ff6b5e']].filter(function(e){return x.c[e[0]];});
  function cambiarVeh(v){if(!db)return;db.from('mensajeros').update({vehiculo:v}).ilike('nombre',x.k).then(function(r){if(r.error){p.toast&&p.toast('No se guardó: '+r.error.message);return;}p.onVeh&&p.onVeh(x.k,v);});}
  return h('div',{style:{position:'absolute',top:12,right:12,bottom:12,width:'min(330px,calc(100% - 24px))',overflowY:'auto',zIndex:6,padding:'14px 16px',borderRadius:16,background:'rgba(18,20,13,.94)',border:'1px solid rgba(200,168,75,.5)',boxShadow:'0 18px 40px rgba(0,0,0,.5)',color:'#fff',font:'13px DM Sans,system-ui,sans-serif',backdropFilter:'blur(8px)'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:10}},
      x.foto?h('img',{src:x.foto,alt:'',style:{width:42,height:42,borderRadius:12,objectFit:'cover',border:'2px solid '+x.color}}):h('div',{style:{width:42,height:42,borderRadius:12,background:x.color,color:'#1a1d13',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:900,fontSize:18}},x.k.charAt(0)),
      h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:800,fontSize:15}},titulo(x.k)),h('div',{style:{fontSize:11.5,color:'rgba(233,228,210,.65)'}},'Puesto '+x.rank+' de '+p.n+' · '+(VEH[x.veh]||'Vehículo sin definir'))),
      h('button',{type:'button',onClick:p.onClose,style:{border:'1px solid rgba(255,255,255,.2)',background:'transparent',color:'#fff',borderRadius:8,padding:'4px 9px',cursor:'pointer',fontWeight:800}},'×')),
    h('div',{style:{display:'flex',gap:6,marginBottom:12}},['auto','moto','bici'].map(function(v){var on=(x.veh||'')===v;return h('button',{key:v,type:'button',onClick:function(){if(!on)cambiarVeh(v);},style:{flex:1,padding:'6px 4px',borderRadius:9,border:'1px solid '+(on?'#e8c766':'rgba(255,255,255,.16)'),background:on?'linear-gradient(135deg,#e8c766,#b08a2e)':'rgba(255,255,255,.04)',color:on?'#1a1d13':'#e9e4d2',fontWeight:800,fontSize:11.5,cursor:on?'default':'pointer'}},VEH[v]);})),
    h('div',{style:{padding:'12px 14px',borderRadius:12,background:'rgba(255,255,255,.05)',marginBottom:10}},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'baseline'}},h('span',{style:{fontSize:12,color:'rgba(233,228,210,.7)'}},'Entregados del día'),h('span',{style:{fontFamily:'Bebas Neue',fontSize:30,color:'#36c47f'}},f(x.ent)+'/'+f(x.tot))),
      h('div',{style:{height:8,borderRadius:6,background:'rgba(255,255,255,.08)',overflow:'hidden',marginTop:4}},h('div',{style:{width:Math.round(x.pct*100)+'%',height:'100%',background:'linear-gradient(90deg,#36c47f,#e8c766)'}})),
      h('div',{style:{fontSize:11.5,color:'rgba(233,228,210,.7)',marginTop:5}},Math.round(x.pct*100)+'% entregado · '+f(x.fin)+' gestionados · '+f(x.pend)+' pendientes')),
    h('div',{style:{fontSize:10.5,letterSpacing:1.4,fontWeight:800,color:'rgba(233,228,210,.55)',textTransform:'uppercase',margin:'8px 0 2px'}},'Tiempos'),
    fila('Inicio de ruta',x.inicio?hhmm(x.inicio.created_at):'Sin registro'),
    fila('Primera entrega',hhmm(x.primera)),fila('Última entrega',x.ultima?hhmm(x.ultima)+' ('+hace(x.ultima)+')':'—'),
    fila('Ritmo',x.ritmo?x.ritmo.toFixed(1).replace('.',',')+' entregas por hora':'—'),
    fila('Promedio entre entregas',x.prom!=null?x.prom+' min':'—'),
    fila('Término estimado',x.eta?hhmm(x.eta)+' (a este ritmo)':(x.pend?'—':'Ruta completa'),x.eta?'#e8c766':null),
    fila('Última señal GPS',hace(x.gps),x.gps&&Date.now()-new Date(x.gps).getTime()>20*60000?'#ff8f86':null),
    h('div',{style:{fontSize:10.5,letterSpacing:1.4,fontWeight:800,color:'rgba(233,228,210,.55)',textTransform:'uppercase',margin:'12px 0 2px'}},'Estados'),
    est.map(function(e){return fila(e[1],f(x.c[e[0]]),e[2]);}),
    x.pcN?fila('Por cobrar',x.pcN+' envíos · cobrado $'+f(x.pcCob),'#ff9a6b'):null,
    h('div',{style:{fontSize:10.5,letterSpacing:1.4,fontWeight:800,color:'rgba(233,228,210,.55)',textTransform:'uppercase',margin:'12px 0 4px'}},'Su ruta de hoy · '+x.comunas.length+' comuna'+(x.comunas.length===1?'':'s')),
    x.comunas.slice(0,10).map(function(c){var pc=c.t?c.e/c.t:0;return h('div',{key:c.n,style:{padding:'4px 0'}},
      h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:12}},h('span',null,c.n),h('b',null,c.e+'/'+c.t)),
      h('div',{style:{height:4,borderRadius:3,background:'rgba(255,255,255,.07)',overflow:'hidden',marginTop:3}},h('div',{style:{width:Math.round(pc*100)+'%',height:'100%',background:pc>=1?'#36c47f':'#e8c766'}})));}));
}

// ---------- componente ----------
function Carrera(p){
  var refC=R.useRef(null),refL=R.useRef(null),refE=R.useRef(null),refD=R.useRef(null),refS=R.useRef(null);
  var _d=R.useState(null),d=_d[0],setD=_d[1];var _s=R.useState(null),sel=_s[0],setSel=_s[1];var _e=R.useState(''),err=_e[0],setErr=_e[1];
  var cargar=R.useCallback(function(){return cargarDatos().then(function(x){setD(x);setErr('');}).catch(function(e){setErr(e.message||'error');});},[]);
  R.useEffect(function(){cargar();var t=setInterval(cargar,45000);
    var db=(window.__app||{}).db,canal=null,deb=null;
    try{canal=db.channel('carrera-envios').on('postgres_changes',{event:'UPDATE',schema:'public',table:'envios'},function(){clearTimeout(deb);deb=setTimeout(cargar,2500);}).subscribe();}catch(e){}
    return function(){clearInterval(t);clearTimeout(deb);try{if(canal)db.removeChannel(canal);}catch(e){}};},[]);
  R.useEffect(function(){var E=null,vivo=true;
    cargarThree().then(function(T){return cargarPost().then(function(){return T;},function(){return T;});}).then(function(T){if(!vivo||!refC.current)return;try{E=montar(T,refC.current,refL.current,function(k){setSel(function(s){return s===k?null:k;});});refE.current=E;if(refD.current)E.actualizar(refD.current.lista);if(refS.current)E.seleccionar(refS.current);}catch(e){console.error('[carrera]',e);setErr('3d');}}).catch(function(){setErr('3d');});
    return function(){vivo=false;if(E)E.destroy();refE.current=null;};},[]);
  R.useEffect(function(){refD.current=d;if(refE.current&&d)refE.current.actualizar(d.lista);},[d]);
  R.useEffect(function(){refS.current=sel;if(refE.current)refE.current.seleccionar(sel);},[sel]);
  var lista=(d&&d.lista)||[];var x=sel?lista.find(function(y){return y.k===sel;}):null;
  var totE=lista.reduce(function(a,y){return a+y.ent;},0),totT=lista.reduce(function(a,y){return a+y.tot;},0);
  function onVeh(k,v){setD(function(o){if(!o)return o;return Object.assign({},o,{lista:o.lista.map(function(y){return y.k===k?Object.assign({},y,{veh:v}):y;})});});}
  return h('div',{className:'cc3d-grid',style:{display:'grid',gridTemplateColumns:'minmax(0,1fr) 250px',gap:0}},
    h('div',{className:'cc3d-stage',style:{position:'relative',minHeight:520,minWidth:0}},
      h('div',{style:{maxHeight:640,overflowY:'auto',overflowX:'hidden',position:'relative'}},
        h('div',{style:{position:'relative'}},
          h('div',{ref:refC,style:{position:'relative',width:'100%',minHeight:200}}),
          h('div',{ref:refL,style:{position:'absolute',left:0,top:0,right:0,pointerEvents:'none',overflow:'hidden'}}))),
      !d&&!err&&h('div',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:'rgba(233,228,210,.7)',fontSize:13}},'Preparando la carrera…'),
      d&&!lista.length&&h('div',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:'rgba(233,228,210,.7)',fontSize:13}},'Hoy todavía no hay envíos asignados a mensajeros.'),
      err==='3d'&&h('div',{style:{position:'absolute',left:16,top:12,color:'#ffcf8a',fontSize:12,fontWeight:700}},'Este equipo no pudo mostrar el 3D; la tabla de la derecha sigue en vivo.'),
      h('div',{className:'cc3d-hint',style:{position:'absolute',right:14,bottom:10,zIndex:2,padding:'5px 10px',borderRadius:999,background:'rgba(18,20,13,.85)',fontSize:11.5,fontWeight:700,color:'rgba(233,228,210,.75)',display:'flex',alignItems:'center',gap:6,pointerEvents:'none'}},h('span',{style:{width:8,height:8,borderRadius:'50%',background:'#36ff8f',boxShadow:'0 0 10px #36ff8f'}}),'En vivo · avanzan a la META según el % de envíos del día entregados · toca un vehículo'),
      x&&h(Detalle,{x:x,n:lista.length,toast:p.toast,onVeh:onVeh,onClose:function(){setSel(null);}})),
    h('div',{className:'cc3d-side',style:{display:'flex',flexDirection:'column',gap:6,padding:'14px 16px 16px 4px',maxHeight:560,overflowY:'auto'}},
      h('div',{style:{padding:'9px 12px',borderRadius:14,background:'linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.03))',border:'1px solid rgba(255,255,255,.10)'}},
        h('div',{style:{fontSize:10.5,letterSpacing:1.6,textTransform:'uppercase',color:'rgba(233,228,210,.65)',fontWeight:800}},'Entregados hoy'),
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,color:'#36c47f'}},totE.toLocaleString('es-CL')+'/'+totT.toLocaleString('es-CL')),
        h('div',{style:{fontSize:11,color:'rgba(233,228,210,.75)'}},lista.length+' mensajeros en carrera'+(d?' · actualizado '+hhmm(d.ts):''))),
      lista.map(function(y){var on=sel===y.k;return h('div',{key:y.k,onClick:function(){setSel(on?null:y.k);},style:{cursor:'pointer',padding:'7px 9px',borderRadius:11,background:on?'rgba(232,199,102,.16)':'rgba(255,255,255,.03)',border:'1px solid '+(on?'#e8c766':'rgba(255,255,255,.06)')}},
        h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8}},
          h('span',{style:{fontSize:12.5,fontWeight:800,color:'#f1ecda',minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},h('span',{style:{color:y.rank<=3?['#ffd54a','#d9d9d9','#cd8a4a'][y.rank-1]:'rgba(233,228,210,.5)',marginRight:6}},y.rank),titulo(y.k)),
          h('span',{style:{fontFamily:'Bebas Neue',fontSize:18,color:'#fff',whiteSpace:'nowrap'}},y.ent,h('span',{style:{fontSize:14,color:'rgba(233,228,210,.55)'}},'/'+y.tot))),
        h('div',{style:{display:'flex',alignItems:'center',gap:6,marginTop:3}},
          h('div',{style:{flex:1,height:5,borderRadius:4,background:'rgba(255,255,255,.07)',overflow:'hidden'}},h('div',{style:{width:Math.round(y.pct*100)+'%',height:'100%',background:y.color}})),
          h('span',{style:{fontSize:10.5,color:'rgba(233,228,210,.6)',fontWeight:700,width:62,textAlign:'right'}},(VEH[y.veh]||'—')+' '+Math.round(y.pct*100)+'%')));})));
}
window.__carrera={Carrera:Carrera};
})();
