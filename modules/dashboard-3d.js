// Centro de control 3D del Dashboard (08-11-2026).
// Dos vistas en Three.js sobre los envíos del período filtrado:
//  - Mapa 3D de comunas: torres hexagonales ubicadas geográficamente; altura = envíos, color = efectividad total.
//  - Flujo de estados: modelos 3D por estado (bodega, camión, casa, reloj, caja cancelada) con pila de cajas proporcional y partículas que viajan Bodega → En ruta → Entregado / Reprogramado / Cancelado.
// Solo lectura: no escribe nada en la base.
(function(){
if(window.__dash3d)return;
var R=React,h=R.createElement;
function cargarThree(){
  if(window.THREE)return Promise.resolve(window.THREE);
  if(window.__threeP)return window.__threeP;
  window.__threeP=new Promise(function(res,rej){var s=document.createElement('script');s.src='vendor/three-0.149.0.min.js';s.onload=function(){window.THREE?res(window.THREE):rej(new Error('three'));};s.onerror=function(){window.__threeP=null;rej(new Error('three'));};document.head.appendChild(s);});
  return window.__threeP;
}
function norm(s){return String(s||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();}
// Coordenadas aproximadas (centro) de las comunas de la RM.
var COORD={
'SANTIAGO':[-33.4489,-70.6693],'PROVIDENCIA':[-33.4314,-70.6093],'LAS CONDES':[-33.4080,-70.5670],'VITACURA':[-33.3900,-70.5900],
'LO BARNECHEA':[-33.3500,-70.5180],'NUNOA':[-33.4569,-70.5975],'LA REINA':[-33.4450,-70.5400],'PENALOLEN':[-33.4870,-70.5410],
'MACUL':[-33.4920,-70.5990],'LA FLORIDA':[-33.5220,-70.5880],'PUENTE ALTO':[-33.6110,-70.5750],'SAN JOAQUIN':[-33.4950,-70.6280],
'SAN MIGUEL':[-33.4970,-70.6510],'PEDRO AGUIRRE CERDA':[-33.4900,-70.6780],'LO ESPEJO':[-33.5200,-70.6890],'LA CISTERNA':[-33.5300,-70.6630],
'EL BOSQUE':[-33.5620,-70.6760],'SAN RAMON':[-33.5370,-70.6420],'LA GRANJA':[-33.5370,-70.6230],'LA PINTANA':[-33.5830,-70.6340],
'SAN BERNARDO':[-33.5920,-70.7050],'ESTACION CENTRAL':[-33.4590,-70.6980],'CERRILLOS':[-33.4960,-70.7160],'MAIPU':[-33.5100,-70.7570],
'QUINTA NORMAL':[-33.4280,-70.6970],'LO PRADO':[-33.4440,-70.7250],'PUDAHUEL':[-33.4400,-70.7600],'CERRO NAVIA':[-33.4250,-70.7400],
'RENCA':[-33.4050,-70.7280],'QUILICURA':[-33.3600,-70.7300],'CONCHALI':[-33.3840,-70.6750],'HUECHURABA':[-33.3670,-70.6330],
'RECOLETA':[-33.4060,-70.6400],'INDEPENDENCIA':[-33.4160,-70.6650],'COLINA':[-33.2030,-70.6750],'LAMPA':[-33.2850,-70.8760],
'PADRE HURTADO':[-33.5670,-70.8150],'PENAFLOR':[-33.6060,-70.8760],'TALAGANTE':[-33.6650,-70.9300],'CALERA DE TANGO':[-33.6300,-70.7700],
'PIRQUE':[-33.6350,-70.5500],'BUIN':[-33.7320,-70.7420],'SAN JOSE DE MAIPO':[-33.6420,-70.3520],'EL MONTE':[-33.6800,-71.0200],
'ISLA DE MAIPO':[-33.7500,-70.9000],'ALHUE':[-34.0300,-71.1000],'CURACAVI':[-33.4030,-71.1330],'MARIA PINTO':[-33.5150,-71.1200],'MELIPILLA':[-33.6870,-71.2150],'SAN PEDRO':[-33.8950,-71.4600],'TILTIL':[-33.0830,-70.9270],'PAINE':[-33.8070,-70.7400]};
var ALIAS={'STGO':'SANTIAGO','SANTIAGO CENTRO':'SANTIAGO','MAIPO':'MAIPU','EST CENTRAL':'ESTACION CENTRAL','PAC':'PEDRO AGUIRRE CERDA'};
function coordDe(c){var n=norm(c);n=ALIAS[n]||n;if(!COORD[n]&&/\s[-–]\s/.test(n)){n=n.split(/\s[-–]\s/)[0].trim();n=ALIAS[n]||n;}return COORD[n]?{n:n,c:COORD[n]}:null;}
function cargarGeo(){if(window.__rmGeo)return Promise.resolve(window.__rmGeo);if(window.__rmGeoP)return window.__rmGeoP;window.__rmGeoP=fetch('vendor/rm-comunas.json').then(function(r){if(!r.ok)throw new Error('geo');return r.json();}).then(function(j){window.__rmGeo=j;return j;}).catch(function(e){window.__rmGeoP=null;throw e;});return window.__rmGeoP;}
function efColor(T,ef,lo,hi){
  if(ef==null)return new T.Color('#8a8f78');
  var a=new T.Color('#e0473f'),b=new T.Color('#e8b84a'),c=new T.Color('#36c47f');
  lo=lo==null?0.9:lo;hi=hi==null?1:hi;var t=Math.max(0,Math.min(1,(ef-lo)/Math.max(0.005,hi-lo)));
  return t<0.5?a.lerp(b,t*2):b.lerp(c,(t-0.5)*2);
}
var ACENTOS={'NUNOA':'Ñuñoa','MAIPU':'Maipú','CONCHALI':'Conchalí','PENALOLEN':'Peñalolén','ESTACION CENTRAL':'Estación Central','SAN JOAQUIN':'San Joaquín','SAN RAMON':'San Ramón','PENAFLOR':'Peñaflor','SAN JOSE DE MAIPO':'San José de Maipo','ALHUE':'Alhué','CURACAVI':'Curacaví','MARIA PINTO':'María Pinto','PEDRO AGUIRRE CERDA':'Pedro Aguirre Cerda','LO BARNECHEA':'Lo Barnechea','ISLA DE MAIPO':'Isla de Maipo','CALERA DE TANGO':'Calera de Tango','SAN JOSE':'San José'};
function titulo(s){var k=String(s||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();if(ACENTOS[k])return ACENTOS[k];return s.toLowerCase().replace(/(^|\s)\S/g,function(x){return x.toUpperCase();}).replace(/ (De|Del|La|Las|Los|El) /g,function(x){return x.toLowerCase();});}

// ── Motor 3D (modules/centro-3d-motor.js): cámara, luces, efectos y escena del flujo ──
function cargarMotor(){if(window.__cc3dMotor)return Promise.resolve(window.__cc3dMotor);if(!window.loadScriptOnce)return Promise.reject(new Error('motor'));
  return window.loadScriptOnce('cc3d-motor','modules/centro-3d-motor.js').then(function(){return window.__cc3dMotor;}).catch(function(e){if(window.__moduleLoaders)window.__moduleLoaders['cc3d-motor']=null;throw e;});}
function proyectar(E,v,cont){return window.__cc3dMotor.proyectar(E,v,cont);}

// ── Vista 1: mapa de comunas ──
function montarMapa(T,cont,datos,ui,geo){
  var tip=ui.tip,labels=ui.labels;
  var meshes=[],ray=new T.Raycaster(),ptr=new T.Vector2(),hov=null;
  // 10-11-2026: mapa plano y casi cenital, norte arriba, encuadrado en las comunas con volumen real
  // (sin torres: tapaban el mapa). El volumen se lee por el brillo de cada comuna.
  var byN={};datos.forEach(function(d){byN[d.n]=d;});
  var max=Math.max.apply(null,datos.map(function(d){return d.total;}).concat([1]));
  var X=function(lng){return (lng+70.65)*105;},Y=function(lat){return (lat+33.47)*105;};var centros={};
  var bx0=1e9,bx1=-1e9,bz0=1e9,bz1=-1e9;
  // encuadre: núcleo que concentra ~88% del volumen (las comunas rurales grandes no achican la ciudad)
  var pts=[],sw=0,mx=0,mz=0;
  geo.forEach(function(f){var d=byN[norm(f.n)];if(!d||!d.total)return;var a0=1e9,a1=-1e9,c0=1e9,c1=-1e9;
    f.r.forEach(function(ring){ring.forEach(function(p){var x=X(p[0]),z=-Y(p[1]);if(x<a0)a0=x;if(x>a1)a1=x;if(z<c0)c0=z;if(z>c1)c1=z;});});
    var q={x:(a0+a1)/2,z:(c0+c1)/2,w:d.total};pts.push(q);sw+=q.w;mx+=q.x*q.w;mz+=q.z*q.w;});
  if(sw){mx/=sw;mz/=sw;pts.sort(function(a,b){return Math.hypot(a.x-mx,a.z-mz)-Math.hypot(b.x-mx,b.z-mz);});
    var acc=0;for(var qi=0;qi<pts.length;qi++){var q=pts[qi];if(q.x-4<bx0)bx0=q.x-4;if(q.x+4>bx1)bx1=q.x+4;if(q.z-4<bz0)bz0=q.z-4;if(q.z+4>bz1)bz1=q.z+4;acc+=q.w;if(acc>=sw*0.8)break;}}
  if(bx0>bx1){bx0=-30;bx1=30;bz0=-30;bz1=30;}
  var Wc=cont.clientWidth||900,Hc=cont.clientHeight||420,asp=Wc/Hc,movil=Wc<600;
  var spanX=(bx1-bx0)*1.02,spanZ=(bz1-bz0)*1.02;
  var rFit=Math.max(spanZ/0.62,spanX/(0.62*Math.max(asp,movil?0.9:1.85)));rFit*=movil?0.6:0.8;rFit=Math.max(40,Math.min(230,rFit));
  var E=window.__cc3dMotor.crearEscena(T,cont,{fov:38,ref:1.85,libre:true,entorno:false,hemi:0.5,sol:0.62,pad:ui.pad,r:rFit,pol:0.42,az:0.0001,tx:(bx0+bx1)/2,tz:(bz0+bz1)/2+rFit*0.04,quieto:true,rMin:18,rMax:300,fogNear:rFit+120,fogFar:rFit+320,bloom:0.5,bloomTh:0.75,onLost:ui.onLost,
    onMove:function(e){var b=E.ren.domElement.getBoundingClientRect();ptr.x=(e.clientX-b.left)/b.width*2-1;ptr.y=-(e.clientY-b.top)/b.height*2+1;
      ray.setFromCamera(ptr,E.cam);var hit=ray.intersectObjects(meshes,false)[0];var m=hit?hit.object:null;
      if(hov&&hov!==m){hov.material.emissiveIntensity=hov.userData.ei;}
      hov=m;if(m){m.material.emissiveIntensity=Math.min(1,m.userData.ei+0.35);var d=m.userData.d;
        tip.style.display='block';tip.style.left=Math.min(cont.clientWidth-210,e.clientX-b.left+14)+'px';tip.style.top=(e.clientY-b.top+14)+'px';
        if(!d.total){tip.innerHTML='<div style="font-family:Bebas Neue;font-size:20px;letter-spacing:1px;color:#ffe59a">'+titulo(d.n)+'</div><div style="font-size:12px;opacity:.75">Provincia de '+d.prov+' · sin envíos en el período</div>';return;}
        tip.innerHTML='<div style="font-family:Bebas Neue;font-size:20px;letter-spacing:1px;color:#ffe59a">'+titulo(d.n)+'</div>'
          +'<div style="font-size:12px;opacity:.85;margin-bottom:6px">'+d.total.toLocaleString('es-CL')+' envíos · efectividad '+(d.ef==null?'—':(Math.round(d.ef*1000)/10)+'%')+'</div>'
          +[['Entregados',d.entregado,'#36c47f'],['En ruta',d.en_ruta,'#e8b84a'],['En bodega',d.en_bodega,'#4aa3c8'],['Reprogramados',d.reprogramado,'#b06ad6'],['Cancelados',d.cancelado,'#e0473f'],['Siniestros',d.siniestro,'#ff7a3d'],['Retornos',d.retorno,'#c49a4a'],['Bodega cancelado',d.en_bodega_cancelado,'#d08a4a'],['Bodega por fecha',d.en_bodega_fecha,'#5b8fd6']]
            .filter(function(x){return x[1];}).map(function(x){return '<div style="display:flex;justify-content:space-between;gap:18px;font-size:12px"><span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:'+x[2]+';margin-right:6px"></i>'+x[0]+'</span><b>'+x[1]+'</b></div>';}).join('');
      }else tip.style.display='none';},
    onLeave:function(){tip.style.display='none';}});
  // suelo amplio y oscuro (la región completa se pierde en la niebla hacia la cordillera y la costa)
  var piso=new T.Mesh(new T.CircleGeometry(260,96),new T.MeshStandardMaterial({color:0x1d2116,roughness:1}));piso.rotation.x=-Math.PI/2;piso.position.y=-0.05;piso.receiveShadow=true;E.sc.add(piso);
  var grid=new T.PolarGridHelper(150,24,10,96,0xc8a84b,0xc8a84b);grid.material.transparent=true;grid.material.opacity=0.07;grid.position.y=-0.02;E.sc.add(grid);
  var lineMat=new T.LineBasicMaterial({color:0xffe08a,transparent:true,opacity:0.9});
  var i=0,torres=[];
    geo.forEach(function(f){
    var key=norm(f.n);var d=byN[key];
    var shapes=f.r.map(function(ring){return new T.Shape(ring.map(function(p){return new T.Vector2(X(p[0]),Y(p[1]));}));});
    var g=new T.ExtrudeGeometry(shapes,{depth:1,bevelEnabled:false});g.rotateX(-Math.PI/2);
    // separación entre comunas: cada losa se encoge levemente hacia su centro (deja una "calle" oscura entre comunas)
    g.computeBoundingBox();var b0=g.boundingBox,ccx=(b0.min.x+b0.max.x)/2,ccz=(b0.min.z+b0.max.z)/2,tam=Math.max(1,Math.min(b0.max.x-b0.min.x,b0.max.z-b0.min.z));
    var fs=Math.max(0.9,1-0.5/tam);g.translate(-ccx,0,-ccz);g.scale(fs,1,fs);g.translate(ccx,0,ccz);
    centros[key]={x:ccx,z:ccz,r:tam*0.25};
    var con=!!(d&&d.total);
    // losa del mapa: tono crema/oliva, teñida suave según efectividad si tiene envíos
    var paleta=[0xe9dcae,0xd8c48a,0xf1e6c2,0xcdb877,0xe2d29f,0xc9b26b];
    var vari=(f.n.length*7+f.n.charCodeAt(0)*3)%paleta.length;
    var colL=con?efColor(T,d.ef,ui.lo,ui.hi).multiplyScalar([0.42,0.55,0.68,0.48,0.62,0.36][vari]):new T.Color([0x2a2f22,0x24291c,0x2f3424][vari%3]);
    var eiL=con?0.05+0.5*Math.sqrt(d.total/max):0.03;var matL=new T.MeshStandardMaterial({color:colL,emissive:colL,emissiveIntensity:eiL,roughness:0.7,metalness:0.1});
    var losa=new T.Mesh(g,matL);losa.receiveShadow=true;losa.castShadow=false;losa.scale.y=0.001;
    var hl=con?0.6:0.3;
    losa.userData={d:d||{n:key,total:0,prov:f.p},h:hl,ei:eiL,delay:0,losa:true,cx:ccx,cz:ccz};
    if(d)d.prov=f.p;
    losa.add(new T.LineSegments(new T.EdgesGeometry(g,25),con?lineMat:new T.LineBasicMaterial({color:0xc8a84b,transparent:true,opacity:0.55})));
    E.sc.add(losa);meshes.push(losa);
    if(con)torres.push(losa);
  });
  // etiquetas HTML para las 8 comunas con más envíos
  var top=torres.slice().sort(function(a,b){return b.userData.d.total-a.userData.d.total;}).slice(0,(labels.clientWidth||900)<600?12:60);
  labels.innerHTML='';var lab=top.map(function(m){var el=document.createElement('div');
    el.style.cssText='position:absolute;transform:translate(-50%,-50%);pointer-events:none;white-space:nowrap;text-align:center;color:#fff;font:700 10.5px DM Sans,system-ui,sans-serif;padding:2px 5px 1px;border-radius:8px;background:rgba(17,19,12,.62);line-height:1.1';
    el.innerHTML=titulo(m.userData.d.n)+'<div style="color:#ffe59a;font-family:Bebas Neue;font-size:14px;letter-spacing:.5px">'+m.userData.d.total.toLocaleString('es-CL')+'</div>';labels.appendChild(el);return{el:el,m:m};});
  var v=new T.Vector3();
  // 10-11-2026: PULSOS EN VIVO. Cada entrega / reprogramación / cancelación real enciende un punto de luz
  // en el mapa (haz vertical + onda en el piso + etiqueta con el mensajero) y deja una marca que se
  // atenúa de a poco: con el tiempo el mapa muestra dónde se está entregando.
  var cvP=document.createElement('canvas');cvP.width=cvP.height=128;var xP=cvP.getContext('2d');var grP=xP.createRadialGradient(64,64,0,64,64,64);grP.addColorStop(0,'rgba(255,255,255,1)');grP.addColorStop(0.25,'rgba(255,255,255,.55)');grP.addColorStop(1,'rgba(255,255,255,0)');xP.fillStyle=grP;xP.fillRect(0,0,128,128);
  var texP=new T.CanvasTexture(cvP),pulsos=[],marcas=[],tActual=0;
  var cvH=document.createElement('canvas');cvH.width=8;cvH.height=128;var xH=cvH.getContext('2d');var grH=xH.createLinearGradient(0,0,0,128);grH.addColorStop(0,'rgba(255,255,255,0)');grH.addColorStop(1,'rgba(255,255,255,1)');xH.fillStyle=grH;xH.fillRect(0,0,8,128);var texH=new T.CanvasTexture(cvH);
  E.pulso=function(pos,color,texto,sub){
    var x,z;
    if(pos&&pos.lat!=null&&pos.lng!=null){x=X(+pos.lng);z=-Y(+pos.lat);}
    else{var c=centros[norm(pos&&pos.comuna||'')];if(!c)return false;var a=Math.random()*Math.PI*2,rr=Math.random()*c.r;x=c.x+Math.cos(a)*rr;z=c.z+Math.sin(a)*rr;}
    var col=new T.Color(color);
    var grupo=new T.Group();grupo.position.set(x,0,z);E.sc.add(grupo);
    var haz=new T.Mesh(new T.CylinderGeometry(0.3,0.8,16,16,1,true),new T.MeshBasicMaterial({map:texH,color:col,transparent:true,opacity:0.9,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));haz.position.y=8;grupo.add(haz);
    var flash=new T.Mesh(new T.PlaneGeometry(9,9),new T.MeshBasicMaterial({map:texP,color:col,transparent:true,opacity:1,depthWrite:false,blending:T.AdditiveBlending}));flash.rotation.x=-Math.PI/2;flash.position.y=1.15;grupo.add(flash);
    var onda=new T.Mesh(new T.RingGeometry(0.8,1.15,48),new T.MeshBasicMaterial({color:col,transparent:true,opacity:1,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));onda.rotation.x=-Math.PI/2;onda.position.y=1.2;grupo.add(onda);
    var nucleo=new T.Mesh(new T.SphereGeometry(0.45,16,16),new T.MeshBasicMaterial({color:col.clone().multiplyScalar(1.6)}));nucleo.position.y=1.4;grupo.add(nucleo);
    var el=document.createElement('div');el.style.cssText='position:absolute;transform:translate(-50%,-100%);pointer-events:none;white-space:nowrap;padding:4px 10px;border-radius:10px;background:rgba(14,16,10,.88);border:1px solid '+color+';box-shadow:0 0 16px '+color+'88;color:#fff;font:800 11.5px DM Sans,system-ui,sans-serif;transition:opacity .6s;z-index:5';
    el.innerHTML=texto+(sub?'<div style="font:700 10.5px DM Sans,system-ui,sans-serif;color:'+color+'">'+sub+'</div>':'');labels.appendChild(el);
    pulsos.push({g:grupo,haz:haz,flash:flash,onda:onda,nucleo:nucleo,el:el,t0:tActual,x:x,z:z});
    // marca persistente (atenuada)
    var mk=new T.Mesh(new T.PlaneGeometry(2.6,2.6),new T.MeshBasicMaterial({map:texP,color:col,transparent:true,opacity:0.0,depthWrite:false,blending:T.AdditiveBlending}));mk.rotation.x=-Math.PI/2;mk.position.set(x,1.05,z);E.sc.add(mk);
    marcas.push({m:mk,t0:tActual});if(marcas.length>400){var vieja=marcas.shift();E.sc.remove(vieja.m);vieja.m.geometry.dispose();vieja.m.material.dispose();}
    return true;};
  E.setTick(function(t){
    tActual=t;
    for(var pi=pulsos.length-1;pi>=0;pi--){var P=pulsos[pi],dt=t-P.t0,k=dt/5;
      if(k>=1){E.sc.remove(P.g);P.g.traverse(function(o){if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});P.el.remove();pulsos.splice(pi,1);continue;}
      P.haz.material.opacity=0.95*(1-k);P.haz.scale.set(1+k*0.6,0.4+Math.min(1,dt*2.5)*0.6,1+k*0.6);
      P.flash.material.opacity=Math.max(0,1-k*1.4);P.flash.scale.setScalar(1+k*0.8);
      var ko=(dt%1.1)/1.1;P.onda.scale.setScalar(1+ko*9);P.onda.material.opacity=(1-ko)*(1-k);
      P.nucleo.position.y=1.4+Math.sin(dt*6)*0.25;
      v.set(P.x,5,P.z);var pp=proyectar(E,v,cont);P.el.style.left=pp.x+'px';P.el.style.top=pp.y+'px';P.el.style.display=pp.vis?'block':'none';P.el.style.opacity=k>0.8?String((1-k)*5):'1';}
    marcas.forEach(function(M){var dt=t-M.t0;M.m.material.opacity=dt<3?Math.min(0.85,dt/3*0.85):Math.max(0.28,0.85-(dt-3)/600);});
    meshes.forEach(function(m){var u=m.userData;var k=Math.max(0,Math.min(1,(t-u.delay)/0.9));var e=1-Math.pow(1-k,3);m.scale.y=Math.max(0.001,u.h*e);
      if(!u.losa){m.position.y=(u.base||0)*Math.min(1,t/0.9)+(m===hov?0.35:0);u.cap.position.set(u.cx,m.position.y+m.scale.y+0.06,u.cz);}});
    // todas las comunas con envíos llevan rótulo; si dos se pisan, el de menos envíos se corre arriba/abajo
    var puestos=[];
    lab.forEach(function(L){v.set(L.m.userData.cx,0.8,L.m.userData.cz);var p=proyectar(E,v,cont);
      if(!p.vis){L.el.style.display='none';return;}
      if(!L.w){L.w=L.el.offsetWidth||60;L.h=L.el.offsetHeight||24;}
      var offs=[0,-L.h*0.75,L.h*0.75,-L.h*1.4,L.h*1.4,-L.h*2],ok=0,y=p.y;
      for(var oi=0;oi<offs.length;oi++){var yy=p.y+offs[oi],hit=false;
        for(var pj=0;pj<puestos.length;pj++){var Q=puestos[pj];if(Math.abs(Q.x-p.x)<(Q.w+L.w)/2+2&&Math.abs(Q.y-yy)<(Q.h+L.h)/2){hit=true;break;}}
        if(!hit){y=yy;ok=1;break;}}
      puestos.push({x:p.x,y:y,w:L.w,h:L.h});
      L.el.style.left=p.x+'px';L.el.style.top=y+'px';L.el.style.display='block';L.el.style.opacity=ok?'1':'0.55';});
  });
  E.start();return E;
}

// ── Vista 2: flujo de estados (la escena está en modules/centro-3d-motor.js) ──
// 10-11-2026: cada estado cae en una estación, así las 5 estaciones suman el total del período
// (antes quedaban fuera bodega por fecha, retorno, bodega cancelado y siniestro).
var GRUPO_NODO={en_bodega:'en_bodega',en_bodega_fecha:'en_bodega_fecha',sin_asignar:'en_bodega',en_ruta:'en_ruta',entregado:'entregado',reprogramado:'reprogramado',cancelado:'cancelado',retorno:'cancelado',siniestro:'cancelado',en_bodega_cancelado:'cancelado'};
function nodoDe(e){return GRUPO_NODO[e]||null;}
// ── Componente ──

// Vista de respaldo sin 3D (equipos sin WebGL disponible): mismos datos en tarjetas y barras.
function Vista2D(p){
  var res=p.res,c=res.cnt,f=function(n){return (n||0).toLocaleString('es-CL');};
  var cuerpo;
  if(p.modo==='flujo'){
    var salieron=(c.en_ruta||0)+(c.entregado||0)+(c.reprogramado||0)+(c.cancelado||0)+(c.siniestro||0)+(c.retorno||0)+(c.en_bodega_cancelado||0);
    var et=[['En bodega',(c.en_bodega||0),'#4fb3d9'],['Bodega por fecha',(c.en_bodega_fecha||0),'#5b8def'],['En ruta ahora',c.en_ruta||0,'#e8c766'],['Entregado',c.entregado||0,'#36c47f'],['Reprogramado',c.reprogramado||0,'#c58cff'],['Cancelado / retorno',(c.cancelado||0)+(c.retorno||0)+(c.siniestro||0)+(c.en_bodega_cancelado||0),'#ff7b70']];
    cuerpo=h('div',{style:{display:'flex',alignItems:'stretch',gap:10,flexWrap:'wrap',justifyContent:'center',padding:'0 10px'}},et.map(function(x,i){
      return h('div',{key:x[0],style:{flex:'1 1 130px',maxWidth:180,padding:'16px 14px',borderRadius:16,textAlign:'center',background:'linear-gradient(160deg,rgba(255,255,255,.10),rgba(255,255,255,.03))',border:'1px solid '+x[2]+'88',boxShadow:'0 0 18px '+x[2]+'33, inset 0 1px 0 rgba(255,255,255,.08)'}},
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:40,lineHeight:1,color:x[2],textShadow:'0 0 16px '+x[2]+'66'}},f(x[1])),
        h('div',{style:{fontSize:11.5,fontWeight:800,letterSpacing:1,textTransform:'uppercase',color:'rgba(233,228,210,.85)',marginTop:6}},x[0]),
        i>=3&&salieron>0&&h('div',{style:{fontSize:11,color:'rgba(233,228,210,.6)',marginTop:3}},(Math.round(x[1]/salieron*1000)/10)+'% de los que salieron'));}));
  }else{
    var top=res.datos.slice().sort(function(a,b){return b.total-a.total;}).slice(0,10),max=top.length?top[0].total:1;
    cuerpo=h('div',{style:{width:'100%',maxWidth:640,padding:'0 18px'}},top.map(function(d){var ef=d.ef,col=ef==null?'#b9b5a5':ef>=0.95?'#36c47f':ef>=0.85?'#e8b84a':'#e0473f';
      return h('div',{key:d.n,style:{marginBottom:9}},
        h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:12.5,fontWeight:700,color:'#f1ecda',marginBottom:3}},h('span',null,titulo(d.n)),h('span',null,f(d.total)+' · '+(ef==null?'—':(Math.round(ef*1000)/10)+'%'))),
        h('div',{style:{height:10,borderRadius:6,background:'rgba(255,255,255,.08)',overflow:'hidden'}},h('div',{style:{width:Math.max(3,d.total/max*100)+'%',height:'100%',borderRadius:6,background:'linear-gradient(90deg,'+col+'aa,'+col+')',boxShadow:'0 0 10px '+col+'66'}})));}));
  }
  return h('div',{style:{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:18,padding:'20px 0'}},
    cuerpo,
    h('div',{style:{display:'flex',alignItems:'center',gap:10,fontSize:11.5,color:'rgba(233,228,210,.6)'}},
      'Vista simple: este equipo no permitió dibujar en 3D.',
      h('button',{type:'button',onClick:p.onReintentar,style:{padding:'6px 12px',borderRadius:9,cursor:'pointer',fontWeight:800,fontSize:11.5,border:'1px solid #e8c766',background:'linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829)',color:'#1a1d13',boxShadow:'0 2px 0 #6d531a'}},'Reintentar 3D')));
}


// Aviso flotante del último movimiento en vivo (abajo a la derecha del escenario).
var NOM_EST={en_bodega:'En bodega',en_ruta:'En ruta',entregado:'Entregado',reprogramado:'Reprogramado',cancelado:'Cancelado',siniestro:'Siniestro',retorno:'Retorno',en_bodega_cancelado:'Bodega cancelado',en_bodega_fecha:'Bodega por fecha'};
var COL_EST={en_bodega_fecha:'#5b8def',en_bodega:'#4aa3c8',en_ruta:'#e8b84a',entregado:'#36c47f',reprogramado:'#b06ad6',cancelado:'#e0473f'};
function AvisoVivo(p){var e=p.ev,col=COL_EST[e.estado]||'#e8c766';
  return h('div',{style:{position:'absolute',right:16,bottom:14,zIndex:3,display:'flex',alignItems:'center',gap:10,padding:'8px 14px',borderRadius:12,background:'rgba(16,18,12,.9)',border:'1px solid '+col,boxShadow:'0 0 18px '+col+'55',animation:'ccVivoIn 8s ease forwards',pointerEvents:'none'}},
    h('style',null,'@keyframes ccVivoIn{0%{opacity:0;transform:translateY(8px)}6%{opacity:1;transform:none}85%{opacity:1}100%{opacity:0}}@keyframes ccDot{0%,100%{opacity:1}50%{opacity:.3}}'),
    h('span',{style:{width:8,height:8,borderRadius:'50%',background:'#36c47f',boxShadow:'0 0 8px #36c47f',animation:'ccDot 1s infinite'}}),
    h('span',{style:{fontSize:12,fontWeight:800,color:'rgba(233,228,210,.75)',letterSpacing:1}},'EN VIVO'),
    h('span',{style:{fontSize:12.5,fontWeight:700,color:'#f1ecda'}},(e.mensajero?String(e.mensajero).replace(/,\s*/g,' ')+' · ':'')+(e.comuna?titulo(norm(e.comuna))+' · ':'')),
    h('span',{style:{fontSize:12.5,fontWeight:900,color:col}},NOM_EST[e.estado]||e.estado));
}

// Actividad en vivo: resumen de los últimos 15 minutos + lista de movimientos (de → a), con motivo
// cuando es reprogramado/cancelado/retorno. Se ve abajo a la derecha del escenario.
// 23-11-2026: miniaturas de las fotos que sube el mensajero, en el cuadro En vivo (solo panel interno).
function fotosDeEnvio(v){try{var a=v;for(var i=0;i<2&&typeof a==='string';i++)a=JSON.parse(a);if(!Array.isArray(a)||!a.length)return null;
  if(typeof a[0]==='string')return a.filter(function(u){return typeof u==='string'&&/^https?:/.test(u);});
  var it=a.filter(function(x){return x&&Array.isArray(x.fotos)&&x.fotos.length;});var u=it[it.length-1];return u?u.fotos.filter(function(f){return typeof f==='string'&&/^https?:/.test(f);}):[];}catch(e){return null;}}
var _cacheFotos={};
function MiniFotos(p){var _f=R.useState(p.fotos&&p.fotos.length?p.fotos:(_cacheFotos[p.codigo]||null)),f=_f[0],setF=_f[1];
  R.useEffect(function(){if(f&&f.length)return;var db=window.__app&&window.__app.db;if(!db)return;var vivo=true;
    var pedir=function(){db.from('envios').select('fotos_entrega').eq('codigo',p.codigo).maybeSingle().then(function(q){if(!vivo)return;var x=fotosDeEnvio(q&&q.data&&q.data.fotos_entrega)||[];if(x.length){_cacheFotos[p.codigo]=x;setF(x);}});};
    pedir();var t=setTimeout(pedir,20000);return function(){vivo=false;clearTimeout(t);};},[p.codigo]);
  if(!f||!f.length)return null;
  return h('div',{style:{display:'flex',gap:5,marginTop:5}},f.slice(0,4).map(function(u,i){return h('img',{key:i,src:u,loading:'lazy',alt:'',onClick:function(ev){ev.stopPropagation();p.onVer(f,i);},
    style:{width:44,height:44,objectFit:'cover',borderRadius:7,border:'1px solid rgba(232,199,102,.35)',cursor:'zoom-in',background:'#111'}});}),
    f.length>4?h('span',{style:{alignSelf:'center',fontSize:11,color:'rgba(233,228,210,.6)',fontWeight:800}},'+'+(f.length-4)):null);}
function VisorFotos(p){var _i=R.useState(p.i||0),i=_i[0],setI=_i[1];var n=p.fotos.length;
  R.useEffect(function(){function k(e){if(e.key==='Escape')p.onClose();else if(e.key==='ArrowRight')setI(function(x){return (x+1)%n;});else if(e.key==='ArrowLeft')setI(function(x){return (x-1+n)%n;});}window.addEventListener('keydown',k);return function(){window.removeEventListener('keydown',k);};},[]);
  var nav=function(t,d){return n>1?h('button',{type:'button',onClick:function(ev){ev.stopPropagation();setI(function(x){return (x+d+n)%n;});},style:{width:44,height:44,borderRadius:22,border:'1px solid rgba(255,255,255,.3)',background:'rgba(0,0,0,.5)',color:'#fff',fontSize:20,fontWeight:900,cursor:'pointer'}},t):null;};
  return ReactDOM.createPortal(h('div',{onClick:p.onClose,style:{position:'fixed',inset:0,zIndex:99999,background:'rgba(0,0,0,.88)',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:12,padding:16}},
    h('div',{style:{color:'#e8c766',font:'800 13px DM Sans,system-ui,sans-serif'}},p.titulo+(n>1?' · '+(i+1)+' de '+n:'')),
    h('div',{style:{display:'flex',alignItems:'center',gap:12,maxWidth:'100%'}},nav('‹',-1),h('img',{src:p.fotos[i],onClick:function(ev){ev.stopPropagation();},style:{maxWidth:'min(86vw,900px)',maxHeight:'78vh',borderRadius:12,objectFit:'contain'}}),nav('›',1)),
    h('div',{style:{color:'rgba(255,255,255,.6)',fontSize:12}},'Toca fuera de la foto para cerrar')),document.body);}
var MALOS={reprogramado:1,cancelado:1,retorno:1,siniestro:1,en_bodega_cancelado:1};
function FeedVivo(p){
  var ahora=Date.now(),ev=p.eventos,ult=ev.filter(function(e){return ahora-e.t<15*60000;});
  var minV=Math.max(1,Math.min(15,(ahora-(p.inicio||ahora))/60000));
  var c=function(est){return ult.filter(function(e){return e.estado===est;}).length;};
  var ent=c('entregado'),rep=c('reprogramado'),mal=ult.filter(function(e){return MALOS[e.estado]&&e.estado!=='reprogramado';}).length;
  var porMen={};ult.forEach(function(e){if(!p.cliente&&e.estado==='entregado'&&e.mensajero){porMen[e.mensajero]=(porMen[e.mensajero]||0)+1;}});
  var top=Object.keys(porMen).sort(function(a,b){return porMen[b]-porMen[a];})[0];
  var hm=function(t){return new Date(t).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit',hour12:false});};
  var nm=function(s){return String(s||'').replace(/,\s*/g,' ');};
  var lista=p.abierto?ev:ev.slice(0,2);
  var movil=!!p.movil;
  var _vz=R.useState(null),visor=_vz[0],setVisor=_vz[1];
  // 23-11-2026: el cuadro En vivo se puede minimizar (se recuerda en este navegador).
  var _mn=R.useState(function(){try{return localStorage.getItem('cc_feed_min')==='1';}catch(e){return false;}}),mini=_mn[0],setMiniS=_mn[1];
  var setMini=function(v){setMiniS(v);try{localStorage.setItem('cc_feed_min',v?'1':'0');}catch(e){}};
  if(mini)return h('button',{type:'button',onClick:function(){setMini(false);},title:'Mostrar actividad en vivo',className:movil?'cc3d-feed-m':'cc3d-feed-d',style:Object.assign({display:'inline-flex',alignItems:'center',gap:8,padding:'8px 12px',borderRadius:999,background:'rgba(14,16,10,.92)',border:'1px solid rgba(232,199,102,.45)',color:'#e8c766',font:'900 11.5px DM Sans,system-ui,sans-serif',letterSpacing:1.2,cursor:'pointer',boxShadow:'0 10px 22px rgba(0,0,0,.45)'},movil?{margin:'10px 12px 0'}:{position:'absolute',right:12,bottom:12,zIndex:3})},
    h('style',null,'@keyframes ccDot{0%,100%{opacity:1}50%{opacity:.3}}'),
    h('span',{style:{width:8,height:8,borderRadius:'50%',background:'#36c47f',boxShadow:'0 0 8px #36c47f',animation:'ccDot 1s infinite'}}),
    'EN VIVO',h('span',{style:{color:'#36c47f'}},ent+' entr.'),rep?h('span',{style:{color:'#c58cff'}},rep+' reprog.'):null,mal?h('span',{style:{color:'#ff7b70'}},mal+' canc.'):null,
    h('span',{style:{color:'rgba(233,228,210,.7)',fontSize:14,lineHeight:1}},'▴'));
  return h('div',{className:movil?'cc3d-feed-m':'cc3d-feed-d',style:movil?{margin:'10px 12px 0',borderRadius:14,background:'rgba(14,16,10,.92)',border:'1px solid rgba(232,199,102,.4)',overflow:'hidden'}:{position:'absolute',right:12,bottom:12,zIndex:3,width:360,maxWidth:'calc(100% - 24px)',borderRadius:14,background:'rgba(14,16,10,.92)',border:'1px solid rgba(232,199,102,.4)',boxShadow:'0 14px 30px rgba(0,0,0,.5)',backdropFilter:'blur(8px)',WebkitBackdropFilter:'blur(8px)',overflow:'hidden'}},
    h('style',null,'@keyframes ccDot{0%,100%{opacity:1}50%{opacity:.3}}@keyframes ccEvIn{from{opacity:0;transform:translateX(12px)}to{opacity:1;transform:none}}'),
    h('div',{onClick:p.onToggle,style:{cursor:'pointer',padding:'9px 12px',borderBottom:'1px solid rgba(255,255,255,.08)'}},
      h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}},
        h('div',{style:{display:'flex',alignItems:'center',gap:7}},
          h('span',{style:{width:8,height:8,borderRadius:'50%',background:'#36c47f',boxShadow:'0 0 8px #36c47f',animation:'ccDot 1s infinite'}}),
          h('span',{style:{fontSize:11.5,fontWeight:900,letterSpacing:1.3,color:'#e8c766'}},minV>=15?'EN VIVO · ÚLTIMOS 15 MIN':'EN VIVO · ÚLTIMOS '+Math.ceil(minV)+' MIN')),
        h('div',{style:{display:'flex',alignItems:'center',gap:8}},h('span',{style:{fontSize:11,fontWeight:800,color:'rgba(233,228,210,.65)'}},p.abierto?'Ver menos':'Ver todo ('+ev.length+')'),
          h('button',{type:'button',title:'Minimizar',onClick:function(ev2){ev2.stopPropagation();setMini(true);},style:{width:24,height:22,borderRadius:7,border:'1px solid rgba(255,255,255,.18)',background:'rgba(255,255,255,.06)',color:'#f1ecda',fontWeight:900,fontSize:14,lineHeight:1,cursor:'pointer',padding:0}},'–'))),
      h('div',{style:{display:'flex',gap:12,marginTop:6,alignItems:'baseline',flexWrap:'wrap'}},
        h('span',null,h('b',{style:{fontFamily:'Bebas Neue',fontSize:24,color:'#36c47f',lineHeight:1}},ent),h('span',{style:{fontSize:11.5,color:'rgba(233,228,210,.75)',fontWeight:700}},' entregas')),
        h('span',null,h('b',{style:{fontFamily:'Bebas Neue',fontSize:24,color:'#b06ad6',lineHeight:1}},rep),h('span',{style:{fontSize:11.5,color:'rgba(233,228,210,.75)',fontWeight:700}},' reprog.')),
        h('span',null,h('b',{style:{fontFamily:'Bebas Neue',fontSize:24,color:mal?'#ff7b70':'rgba(233,228,210,.5)',lineHeight:1}},mal),h('span',{style:{fontSize:11.5,color:'rgba(233,228,210,.75)',fontWeight:700}},' cancel./ret.')),
        h('span',{style:{fontSize:11.5,color:'rgba(233,228,210,.75)',fontWeight:700}},minV>=5?'≈ '+(Math.round(ent/minV*60))+' entregas/h':'ritmo en '+Math.ceil(5-minV)+' min')),
      top&&h('div',{style:{fontSize:11.5,color:'rgba(233,228,210,.75)',marginTop:3}},'Más activo: ',h('b',{style:{color:'#f1ecda'}},nm(top)),' · '+porMen[top]+' entrega'+(porMen[top]!==1?'s':''))),
    h('div',{style:{maxHeight:p.abierto?260:'none',overflowY:p.abierto?'auto':'visible'}},
      lista.map(function(e){var col=COL_EST[e.estado]||(MALOS[e.estado]?'#ff7b70':'#e8c766');var malo=MALOS[e.estado];
        return h('div',{key:e.t+e.codigo,style:{padding:'7px 12px',borderBottom:'1px solid rgba(255,255,255,.05)',borderLeft:'3px solid '+col,animation:'ccEvIn .35s ease-out',background:malo?'rgba(255,90,70,.06)':'transparent'}},
          h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,alignItems:'baseline'}},
            h('span',{style:{fontSize:12.5,fontWeight:800,color:'#f1ecda',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},p.cliente?(e.destinatario||('Envío '+e.codigo)):(nm(e.mensajero)||'Sin mensajero')),
            h('span',{style:{fontSize:11,color:'rgba(233,228,210,.55)',fontFamily:'JetBrains Mono',flexShrink:0}},hm(e.t))),
          h('div',{style:{fontSize:11.5,color:'rgba(233,228,210,.75)',marginTop:1}},
            (NOM_EST[e.antes]||e.antes||'')+' → ',h('b',{style:{color:col}},NOM_EST[e.estado]||e.estado),
            ' · '+(e.comuna?titulo(norm(e.comuna)):'Sin comuna')+(!p.cliente&&e.cliente?' · '+e.cliente:'')),
          h('div',{style:{fontSize:10.5,color:'rgba(233,228,210,.5)',fontFamily:'JetBrains Mono',marginTop:1}},e.codigo),
          !p.cliente&&(e.estado==='entregado'||e.estado==='reprogramado'||MALOS[e.estado])?h(MiniFotos,{codigo:e.codigo,fotos:e.fotos,onVer:function(f,i){setVisor({fotos:f,i:i,titulo:(nm(e.mensajero)||'')+' · '+e.codigo});}}):null,
          malo&&e.nota&&h('div',{style:{fontSize:11.5,color:'#ffb4a8',marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'},title:e.nota},'Motivo: '+e.nota));})),
    visor&&h(VisorFotos,{fotos:visor.fotos,i:visor.i,titulo:visor.titulo,onClose:function(){setVisor(null);}}));
}
// Detalle por comuna de una estación del flujo (solo comuna y cantidad).
var NODO_INFO={en_bodega:['En bodega','#4aa3c8','pendientes en bodega'],en_bodega_fecha:['Bodega por fecha','#5b8def','esperando su fecha de entrega'],en_ruta:['En ruta ahora','#e8b84a','todavía en ruta'],entregado:['Entregado','#36c47f','entregados'],reprogramado:['Reprogramado','#b06ad6','reprogramados'],cancelado:['Cancelado y retorno','#e0473f','cancelados, retornos y siniestros']};
// 11-11-2026: cada comuna del panel se abre y muestra sus paquetes; cada paquete abre la ficha del
// envío (mismo detalle que Gestión de Envíos) con Anterior/Siguiente. En el portal del cliente solo lista.
// 23-12-2026: quien puede entrar a Envíos gestiona desde aquí con la misma ficha de Gestión de Envíos
// (mensajero, estado, datos, notas, fotos, reportar). El resto y el portal del cliente siguen viendo la ficha de lectura.
function VerEnvio3D(p){
  var G=null;try{G=window.__gestionFicha&&window.__gestionFicha();}catch(e){G=null;}
  var _l=R.useState(window.GestionEnvios?'ok':'no'),listo=_l[0],setListo=_l[1];
  var puede=!!(G&&G.puede&&window.loadScriptOnce);
  R.useEffect(function(){if(!puede||listo!=='no')return;window.loadScriptOnce('gestion-envios','modules/gestion-envios.js').then(function(){setListo(window.GestionEnvios?'ok':'err');},function(){if(window.__moduleLoaders)window.__moduleLoaders['gestion-envios']=null;setListo('err');});},[]);
  if(!puede||listo==='err')return h(VerEnvioLectura,p);
  if(listo!=='ok')return null;
  var n=p.codigos.length,cod=p.codigos[p.i];
  return h(window.GestionEnvios,Object.assign({},G.props,{soloFicha:{codigo:cod,posicion:(p.i+1)+' de '+n+' · '+p.titulo,
    onAnterior:p.i>0?function(){p.mover(-1);}:null,onSiguiente:p.i<n-1?function(){p.mover(1);}:null,onClose:p.onClose,onCambio:p.onCambio}}));
}
function VerEnvioLectura(p){
  var A=window.__app||{},db=A.db;var cod=p.codigos[p.i];
  var _e=R.useState(null),env=_e[0],setEnv=_e[1];
  R.useEffect(function(){var vivo=true;setEnv('cargando');db.from('envios').select('*').eq('codigo',cod).maybeSingle().then(function(q){if(vivo)setEnv(q&&q.data?q.data:{codigo:cod,_noExiste:true});});return function(){vivo=false;};},[cod]);
  R.useEffect(function(){function k(e){if(e.key==='ArrowRight')p.mover(1);else if(e.key==='ArrowLeft')p.mover(-1);else if(e.key==='Escape')p.onClose();}window.addEventListener('keydown',k);return function(){window.removeEventListener('keydown',k);};},[p.i]);
  var M=A.Modal,Card=A.EnvioDetalleCard;if(!M)return null;
  var nb=function(l,d,dis){return h('button',{type:'button',className:'btn-secondary',disabled:dis,onClick:function(){p.mover(d);},style:{padding:'6px 14px',fontSize:12,opacity:dis?.4:1}},l);};
  return h(M,{title:'Envío · '+cod,sub:(p.i+1)+' de '+p.codigos.length+' · '+p.titulo+' · usa ← → para avanzar',wide:true,onClose:p.onClose},
    h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,marginBottom:12}},h('div',{style:{display:'flex',gap:6}},nb('← Anterior',-1,p.i===0),nb('Siguiente →',1,p.i>=p.codigos.length-1)),
      h('button',{type:'button',className:'btn-secondary',style:{padding:'6px 14px',fontSize:12},onClick:p.onClose},'Cerrar')),
    env==='cargando'||!env?h('div',{style:{padding:30,textAlign:'center',color:'var(--text-soft)'}},'Cargando envío…'):
    env._noExiste?h('div',{style:{padding:20,textAlign:'center'}},'Este código ya no existe.'):
    (Card?h(Card,{key:env.codigo,envio:env}):null));
}
// 23-11-2026: panel del billete "Dinero por rendir": mensajeros con cobros pendientes, monto y antigüedad.
function PanelPorRendir(p){var d=p.data||{total:0,n:0,mensajeros:[]};var C='#ff9a6b';var ms=d.mensajeros||[];
  var hoy=new Date(new Date().toLocaleString('en-US',{timeZone:'America/Santiago'}));
  var dias=function(f){if(!f)return '';var x=new Date(f+'T12:00:00');var n=Math.max(0,Math.round((hoy-x)/864e5));return n===0?'hoy':n===1?'desde ayer':'hace '+n+' días';};
  var max=ms.reduce(function(a,m){return Math.max(a,+m.total||0);},0)||1;var $=function(v){return '$'+Math.round(+v||0).toLocaleString('es-CL');};
  return h('div',{style:{position:'absolute',top:'var(--ptop,12px)',left:12,bottom:12,width:340,maxWidth:'calc(100% - 24px)',zIndex:4,display:'flex',flexDirection:'column',borderRadius:16,background:'rgba(16,18,12,.95)',border:'1px solid '+C,boxShadow:'0 18px 40px rgba(0,0,0,.55),0 0 24px '+C+'44',backdropFilter:'blur(8px)',WebkitBackdropFilter:'blur(8px)',overflow:'hidden'}},
    h('div',{style:{padding:'14px 16px 10px',borderBottom:'1px solid rgba(255,255,255,.08)',display:'flex',alignItems:'flex-start',gap:10}},
      h('div',{style:{flex:1}},h('div',{style:{font:'800 11px DM Sans,system-ui,sans-serif',letterSpacing:2,color:C,textTransform:'uppercase'}},'Dinero por rendir'),
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:34,lineHeight:1.05,color:'#fff'}},$(d.total)),
        h('div',{style:{fontSize:12,color:'rgba(233,228,210,.75)',fontWeight:700}},(d.n||0)+(d.n===1?' cobro':' cobros')+' · '+ms.length+' mensajero'+(ms.length===1?'':'s'))),
      h('button',{type:'button',onClick:p.onClose,style:{background:'none',border:'1px solid rgba(255,255,255,.2)',color:'#fff',borderRadius:8,width:28,height:28,cursor:'pointer',fontWeight:800}},'×')),
    h('div',{style:{flex:1,overflowY:'auto',padding:'8px 12px'}},
      ms.length?ms.map(function(m){return h('div',{key:m.m,style:{padding:'9px 4px',borderBottom:'1px solid rgba(255,255,255,.06)'}},
        h('div',{style:{display:'flex',alignItems:'baseline',gap:8}},h('div',{style:{flex:1,color:'#fff',fontWeight:800,fontSize:13}},titulo(m.m)),h('div',{style:{fontFamily:'Bebas Neue',fontSize:20,color:'#ffd9a0'}},$(m.total))),
        h('div',{style:{height:5,borderRadius:3,background:'rgba(255,255,255,.08)',margin:'5px 0 4px'}},h('div',{style:{height:'100%',width:Math.max(4,Math.round((+m.total||0)/max*100))+'%',borderRadius:3,background:'linear-gradient(90deg,#b3261e,'+C+')'}})),
        h('div',{style:{fontSize:11.5,color:'rgba(233,228,210,.65)',fontWeight:700}},(m.n||0)+(m.n===1?' cobro':' cobros')+(m.desde?' · pendiente '+dias(m.desde):'')));})
      :h('div',{style:{padding:24,textAlign:'center',color:'rgba(233,228,210,.7)',fontWeight:700}},'Todo rendido. No hay dinero pendiente.')),
    h('div',{style:{padding:12,borderTop:'1px solid rgba(255,255,255,.08)'}},
      h('button',{type:'button',onClick:function(){if(window.__setTab)window.__setTab('por-cobrar');},style:{width:'100%',padding:'11px 14px',borderRadius:10,border:'none',cursor:'pointer',fontWeight:800,fontSize:13,color:'#2b2410',background:'linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829)'}},'Ir a Control Por cobrar')));}
function DetalleNodo(p){
  var inf=NODO_INFO[p.k]||[p.k,'#e8c766',''];
  // 20-11-2026: seguimiento de mensajeros (modules/seguimiento.js) — botón Seguir en la vista Por mensajero.
  var _sg=R.useState(0),setSg=_sg[1];
  R.useEffect(function(){var off=null,vivo=true;var engancha=function(){if(window.SegMens&&vivo)off=window.SegMens.sub(function(){setSg(function(x){return x+1;});});setSg(function(x){return x+1;});};
    if(window.SegMens)engancha();else if(window.loadScriptOnce)window.loadScriptOnce('segmens','modules/seguimiento.js').then(engancha,function(){});
    return function(){vivo=false;if(off)off();};},[]);
  var _a=R.useState(null),abierta=_a[0],setAbierta=_a[1];
  var _v=R.useState(null),ver=_v[0],setVer=_v[1];
  var _q=R.useState(''),q=_q[0],setQ=_q[1];
  // 17-11-2026: agrupar por comuna o por mensajero (ver quién sigue con carga). Se recuerda la última elección.
  var _ag=R.useState(function(){try{return localStorage.getItem('dash3d_agrupar')||'comuna';}catch(e){return 'comuna';}}),agr=_ag[0],setAgrS=_ag[1];
  var porMen=agr==='mensajero'&&!p.cliente;
  function setAgr(v){setAgrS(v);setAbierta(null);try{localStorage.setItem('dash3d_agrupar',v);}catch(e){}}
  // Motivo / comentario del último cambio al estado actual (historial_envios.nota)
  var _nt=R.useState({}),notas=_nt[0],setNotas=_nt[1];
  var m={},paqs={},vv=p.vivo||{};p.envios.forEach(function(e){if(nodoDe(vv[e.codigo]||e.estado)!==p.k)return;var c=porMen?(String(e.mensajero||'').trim()?String(e.mensajero).replace(/,\s*/g,' ').trim():'Sin mensajero'):(e.comuna&&String(e.comuna).trim()?titulo(norm(e.comuna)):'Sin comuna');m[c]=(m[c]||0)+1;(paqs[c]=paqs[c]||[]).push(e);});
  // total del día por mensajero (todos los estados) para mostrar 'quedan/total'
  var totMen={},resMen={};if(porMen)p.envios.forEach(function(e){var c=String(e.mensajero||'').trim()?String(e.mensajero).replace(/,\s*/g,' ').trim():'Sin mensajero';totMen[c]=(totMen[c]||0)+1;
    // 15-12-2026: por mensajero, cuánto entregó y cuánto le queda (Luis: el 'tanto/tanto' no se entendía)
    var k=nodoDe(vv[e.codigo]||e.estado),r=resMen[c]||(resMen[c]={ent:0,ruta:0,otros:0});if(k==='entregado')r.ent++;else if(k==='en_ruta')r.ruta++;else r.otros++;});
  var lista=Object.keys(m).map(function(c){return{c:c,n:m[c]};}).sort(function(a,b){return b.n-a.n||a.c.localeCompare(b.c,'es');});
  var tot=lista.reduce(function(a,x){return a+x.n;},0),max=lista.length?lista[0].n:1;
  R.useEffect(function(){
    if(!abierta)return;var A=window.__app||{},db=A.db;if(!db)return;
    var arr=abierta==='*'?[].concat.apply([],Object.keys(paqs).map(function(c){return paqs[c];})):(paqs[abierta]||[]);
    var est={};arr.forEach(function(e){if(notas[e.codigo]===undefined)est[e.codigo]=vv[e.codigo]||e.estado;});
    var cods=Object.keys(est).slice(0,400);if(!cods.length)return;
    var vivo=true,trozos=[];for(var i=0;i<cods.length;i+=100)trozos.push(cods.slice(i,i+100));
    Promise.all(trozos.map(function(t){return db.from('historial_envios').select('codigo_envio,estado,nota,usuario,created_at').in('codigo_envio',t).order('created_at',{ascending:false}).limit(1500);}))
      .then(function(rs){if(!vivo)return;var nn={};cods.forEach(function(c){nn[c]=null;});
        rs.forEach(function(r){((r&&r.data)||[]).forEach(function(x){var c=x.codigo_envio;if(nn[c]||x.estado!==est[c])return;var t=String(x.nota||'').trim();
          if(!t||/^(Estado cambiado|Asignado|Auto-asignado|Retiro masivo|Colecta|Cargado|Importado|Escaneo)/i.test(t)){if(nn[c]===null)nn[c]=undefined;return;}
          nn[c]={nota:t,usuario:x.usuario,ts:x.created_at};});});
        Object.keys(nn).forEach(function(c){if(nn[c]===undefined)nn[c]=null;});
        setNotas(function(o){return Object.assign({},o,nn);});},function(){});
    return function(){vivo=false;};
  },[abierta]);
  var nm=function(s){return String(s||'').replace(/,\s*/g,' ').trim();};
  // 30-12-2026: cancelados que siguen en mano del mensajero (estado 'cancelado', aún no devueltos a bodega) hace más de
  // 48 horas. Se buscan de cualquier fecha: los más viejos casi siempre quedan fuera del período elegido.
  var _mo=R.useState([]),moraT=_mo[0],setMora=_mo[1];
  R.useEffect(function(){
    var db=(window.__app||{}).db;if(p.k!=='cancelado'||p.cliente||!db)return;var vivo=true;
    (async function(){
      var q=await db.from('envios').select('codigo,cliente,comuna,mensajero,destinatario,direccion,updated_at').eq('estado','cancelado').order('updated_at',{ascending:true}).limit(1000);if(q.error)return;
      var es=(q.data||[]).filter(function(e){return nm(e.mensajero);}),hs={};
      for(var i=0;i<es.length;i+=50)for(var d=0;;d+=1000){var g=await db.from('historial_envios').select('id,codigo_envio,estado,created_at').in('codigo_envio',es.slice(i,i+50).map(function(e){return e.codigo;})).order('id',{ascending:true}).range(d,d+999);if(g.error)return;
        (g.data||[]).forEach(function(x){(hs[x.codigo_envio]=hs[x.codigo_envio]||[]).push(x);});if((g.data||[]).length<1000)break;}
      var ah=Date.now(),out=[];
      es.forEach(function(e){var desde=null;(hs[e.codigo]||[]).sort(function(a,b){return new Date(a.created_at)-new Date(b.created_at);}).forEach(function(x){if(x.estado==='cancelado'){if(!desde)desde=x.created_at;}else desde=null;});
        var h0=(ah-new Date(desde||e.updated_at))/36e5;if(h0>48)out.push({codigo:e.codigo,m:nm(e.mensajero),cliente:e.cliente||'',dest:e.destinatario||'',dir:e.direccion||'',comuna:e.comuna&&String(e.comuna).trim()?titulo(norm(e.comuna)):'Sin comuna',dias:Math.floor(h0/24)});});
      out.sort(function(a,b){return b.dias-a.dias;});if(vivo)setMora(out);
    })().catch(function(){});
    return function(){vivo=false;};
  },[p.k,tot]);
  var mora=moraT.filter(function(x){return !vv[x.codigo]||vv[x.codigo]==='cancelado';}),moraDe={},moraCod={};
  mora.forEach(function(x){var c=porMen?x.m:x.comuna;(moraDe[c]=moraDe[c]||[]).push(x);moraCod[x.codigo]=x.dias;});
  var ROJO='#ff5f55';
  function verMora(arr,i){setVer({codigos:arr.map(function(x){return x.codigo;}),i:i,titulo:'Más de 2 días en mano'});}
  // 30-12-2026: pestaña Antiguos — paquetes de este estado recibidos hace 2 días o más, de cualquier fecha (no depende
  // del período elegido), del más viejo al más nuevo, con cuántos intentos llevan y su último movimiento.
  var EST_ANT={en_bodega:['en_bodega','sin_asignar'],en_bodega_fecha:['en_bodega_fecha'],en_ruta:['en_ruta'],reprogramado:['reprogramado'],cancelado:['cancelado','en_bodega_cancelado']};
  var hayAnt=!p.cliente&&!!EST_ANT[p.k];
  var _an=R.useState(false),verAnt=_an[0],setVerAnt=_an[1];
  var _al=R.useState(null),antT=_al[0],setAntT=_al[1];
  var _ah=R.useState({}),antH=_ah[0],setAntH=_ah[1];
  R.useEffect(function(){
    var db=(window.__app||{}).db;if(!hayAnt||!db)return;var vivo=true;
    (async function(){
      var hoyS=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'}),lim=new Date(new Date(hoyS+'T12:00:00Z').getTime()-2*864e5).toISOString().slice(0,10),out=[];
      for(var d=0;;d+=1000){var g=await db.from('envios').select('codigo,cliente,comuna,mensajero,destinatario,direccion,estado,fecha,fecha_programada').in('estado',EST_ANT[p.k]).lte('fecha',lim).order('fecha',{ascending:true}).order('codigo',{ascending:true}).range(d,d+999);
        if(g.error)throw g.error;out=out.concat(g.data||[]);if((g.data||[]).length<1000)break;}
      out.forEach(function(e){e._d=Math.round((new Date(hoyS+'T12:00:00Z')-new Date(String(e.fecha).slice(0,10)+'T12:00:00Z'))/864e5);});
      if(vivo)setAntT(out);
    })().catch(function(){if(vivo)setAntT('error');});
    return function(){vivo=false;};
  },[p.k,tot]);
  var antig=Array.isArray(antT)?antT.filter(function(e){return !vv[e.codigo]||EST_ANT[p.k].indexOf(vv[e.codigo])>=0;}):[];
  R.useEffect(function(){
    var db=(window.__app||{}).db;if(!verAnt||!antig.length||!db)return;var vivo=true;
    (async function(){var cs=antig.map(function(e){return e.codigo;}),o={};
      for(var i=0;i<cs.length;i+=80)for(var d=0;;d+=1000){var g=await db.from('historial_envios').select('id,codigo_envio,estado,nota,created_at').in('codigo_envio',cs.slice(i,i+80)).order('id',{ascending:true}).range(d,d+999);if(g.error)throw g.error;
        (g.data||[]).forEach(function(x){var k=o[x.codigo_envio]=o[x.codigo_envio]||{int:0,ult:null,nota:''};if(x.estado==='reprogramado')k.int++;if(!k.ult||x.created_at>k.ult)k.ult=x.created_at;
          var t=String(x.nota||'').trim();if((x.estado==='reprogramado'||x.estado==='cancelado')&&t&&!/^(Estado cambiado|Asignado|Auto-asignado|Reasignado|Corrección de estado)/i.test(t))k.nota=t;});if((g.data||[]).length<1000)break;}
      if(vivo)setAntH(o);})().catch(function(){});
    return function(){vivo=false;};
  },[verAnt,antT]);
  function haceT(ts){var hs=(Date.now()-new Date(ts))/36e5;return hs<1?'hace menos de 1 hora':hs<24?'hace '+Math.floor(hs)+' h':Math.floor(hs/24)===1?'hace 1 día':'hace '+Math.floor(hs/24)+' días';}
  function listaAntiguos(){
    var vis=filtra(antig),gr=[['Más de 7 días',function(e){return e._d>7;},ROJO],['De 4 a 7 días',function(e){return e._d>=4&&e._d<=7;},'#ff9a4d'],['De 2 a 3 días',function(e){return e._d<4;},'#e8c766']];
    var cods=[];gr.forEach(function(g){vis.forEach(function(e){if(g[1](e))cods.push(e.codigo);});});
    return h('div',{style:{overflowY:'auto',padding:'8px 12px 12px',flex:'1 1 auto',minHeight:0}},
      antT===null?h('div',{style:{padding:16,fontSize:13,color:'rgba(233,228,210,.7)'}},'Buscando…'):
      antT==='error'?h('div',{style:{padding:16,fontSize:13,color:ROJO,fontWeight:700}},'No se pudieron cargar los antiguos. Cierra y abre el cuadro.'):
      !vis.length?h('div',{style:{padding:16,fontSize:13,color:'rgba(233,228,210,.7)'}},q?'Sin coincidencias.':'No hay paquetes de 2 días o más en este estado.'):
      gr.map(function(g){var es=vis.filter(g[1]);if(!es.length)return null;
        return h('div',{key:g[0],style:{marginBottom:10}},
          h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'baseline',padding:'4px 2px 5px',color:g[2],fontWeight:900,fontSize:13}},g[0],h('span',{style:{fontFamily:'Bebas Neue',fontSize:20,fontWeight:400}},es.length)),
          es.map(function(e){var x=antH[e.codigo],f=String(e.fecha).slice(0,10).split('-'),mm=nm(e.mensajero),fp=e.fecha_programada?String(e.fecha_programada).slice(0,10).split('-'):null;
            var donde=e.estado==='en_bodega_cancelado'?'En bodega, por devolver'+(mm?' · lo tuvo '+titulo(mm):''):p.k==='en_bodega'||p.k==='en_bodega_fecha'?'En bodega'+(mm?' · asignado a '+titulo(mm):''):mm?titulo(mm):'Sin mensajero';
            var abrir=function(){setVer({codigos:cods,i:cods.indexOf(e.codigo),titulo:inf[0]+' · Antiguos'});};
            return h('div',{key:e.codigo,role:'button',tabIndex:0,title:'Abrir el envío',onClick:abrir,onKeyDown:function(ev){if(ev.key==='Enter')abrir();},style:{margin:'0 0 5px',padding:'7px 9px',borderRadius:9,background:'rgba(255,255,255,.05)',borderLeft:'3px solid '+g[2],cursor:'pointer'}},
              h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,alignItems:'baseline'}},h('span',{style:{fontFamily:'JetBrains Mono',fontSize:12.5,fontWeight:700,color:'#fff'}},e.codigo),h('span',{style:{fontSize:12.5,fontWeight:900,color:g[2],whiteSpace:'nowrap'}},e._d+' días')),
              h('div',{style:{fontSize:12,fontWeight:800,color:donde!=='Sin mensajero'?'#ffd9a0':'#ff8a3d',marginTop:2}},donde),
              h('div',{style:{fontSize:11.5,color:'rgba(233,228,210,.8)',marginTop:1,lineHeight:1.35}},[e.destinatario&&titulo(e.destinatario),e.direccion,e.comuna&&titulo(norm(e.comuna))].filter(Boolean).join(' · ')||'Sin destinatario ni dirección'),
              h('div',{style:{fontSize:11,color:'rgba(233,228,210,.6)',marginTop:2}},[e.cliente,'recibido '+f[2]+'-'+f[1],fp&&'programado para '+fp[2]+'-'+fp[1]].filter(Boolean).join(' · ')),
              x&&h('div',{style:{fontSize:11,color:'rgba(233,228,210,.6)',marginTop:1}},[x.int?'reprogramado '+x.int+(x.int===1?' vez':' veces'):'',x.ult&&'último movimiento '+haceT(x.ult)].filter(Boolean).join(' · ')),
              x&&x.nota&&h('div',{style:{marginTop:4,padding:'4px 8px',borderRadius:7,background:inf[1]+'1f',border:'1px solid '+inf[1]+'55',fontSize:11.5,color:'#fff',lineHeight:1.35,whiteSpace:'pre-wrap'}},x.nota));}));}));
  }
  // 24-11-2026: exportar el detalle del estado como informe (HTML descargable o PDF), con la pinta de los informes TransPgso.
  var _ex=R.useState(''),exp=_ex[0],setExp=_ex[1];
  async function exportarUrgencias(modo,w,D,db,todos){
    if(!window.__informeUrgencias&&window.loadScriptOnce)await window.loadScriptOnce('informe-urgencias','modules/informe-urgencias.js');
    var U=window.__informeUrgencias;if(!U)throw new Error('No se pudo cargar el informe de urgencias');
    var CAMPOS='codigo,cliente,destinatario,telefono,direccion,comuna,fecha,estado,mensajero,monto,fecha_programada,created_at';
    var malo=function(r){if(!r||r.error)throw new Error((r&&r.error&&r.error.message)||'sin respuesta de la base');return r.data||[];};
    var fechas=p.envios.map(function(e){return String(e.fecha||'').slice(0,10);}).filter(Boolean).sort(),f0=fechas[0],f1=fechas[fechas.length-1];
    var cods=todos.map(function(e){return e.codigo;}),env=[],i,d,q;
    for(i=0;i<cods.length;i+=100)env=env.concat(malo(await db.from('envios').select(CAMPOS).in('codigo',cods.slice(i,i+100))));
    // el estado se lee de nuevo: si un paquete ya cambió, no sale en el informe
    env=env.filter(function(e){return nodoDe(e.estado)===p.k;});
    // lo más atrasado suele quedar fuera del período elegido: se agrega lo anterior que sigue en este estado
    var antes=0,crudos=p.k==='cancelado'?['cancelado']:Object.keys(GRUPO_NODO).filter(function(x){return GRUPO_NODO[x]===p.k;});
    if(f0)for(d=0;;d+=1000){q=malo(await db.from('envios').select(CAMPOS).in('estado',crudos).lt('fecha',f0).order('codigo',{ascending:true}).range(d,d+999));env=env.concat(q);antes+=q.length;if(q.length<1000)break;}
    if(!env.length)throw new Error('ya no quedan envíos en este estado');
    var hist=[],cs=env.map(function(e){return e.codigo;});
    for(i=0;i<cs.length;i+=80)for(d=0;;d+=1000){q=malo(await db.from('historial_envios').select('codigo_envio,estado,nota,usuario,canal,created_at,gestion_lat,gestion_fotos').in('codigo_envio',cs.slice(i,i+80)).order('id',{ascending:true}).range(d,d+999));hist=hist.concat(q);if(q.length<1000)break;}
    var dmy=function(f){var a=String(f).slice(0,10).split('-');return a[2]+'-'+a[1]+'-'+a[0];};
    var ahora=new Date().toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    var hoyS=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
    var periodo=f0?(f0===f1?dmy(f0):dmy(f0)+' al '+dmy(f1)):'—';
    var nombre='INFORME URGENCIAS '+inf[0].toUpperCase()+' '+dmy(hoyS);
    var html=D.documentoHTML({tipo:'URGENCIAS',folio:dmy(hoyS).replace(/-/g,''),fechaDoc:dmy(hoyS),titulo:'Urgencias · '+inf[0],
      subtitulo:'Período recibido: '+periodo+(antes?' + '+antes+' de días anteriores que siguen pendientes':'')+' · foto al '+ahora,cuerpo:U.cuerpo(env,hist).html,
      cierre:'Informe interno generado desde el Centro de Control con el historial de cada envío al momento de exportar. Horarios en hora de Chile continental.',nombreArchivo:nombre});
    entregar(modo,w,D,html,nombre);
  }
  function entregar(modo,w,D,html,nombre){
    if(modo==='pdf'){D.abrir(w,html);var t0=Date.now(),iv=setInterval(function(){try{if(w.html2pdf&&w.descargarPDF){clearInterval(iv);w.descargarPDF();}else if(Date.now()-t0>15000)clearInterval(iv);}catch(e){clearInterval(iv);}},400);}
    else{var b=new Blob([html],{type:'text/html'});var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=nombre+'.html';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},30000);}
  }
  async function exportar(modo){if(exp)return;var w=modo==='pdf'?window.open('','_blank'):null;setExp(modo);
    try{if(!window.__docPDF&&window.loadScriptOnce)await window.loadScriptOnce('doc-pdf','modules/doc-pdf.js');var D=window.__docPDF;if(!D)throw new Error('No se pudo cargar el generador de informes');
      var A=window.__app||{},db=A.db;var todos=[].concat.apply([],Object.keys(paqs).map(function(c){return paqs[c];}));
      // 22-12-2026: uso interno -> informe de urgencias (modules/informe-urgencias.js). El cliente y 'Entregado' siguen con el resumen.
      if(!p.cliente&&p.k!=='entregado'&&db){await exportarUrgencias(modo,w,D,db,todos);return;}
      var E2=function(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
      var dmy=function(f){if(!f)return '—';var a=String(f).slice(0,10).split('-');return a[2]+'-'+a[1]+'-'+a[0];};
      var conNota=p.k==='reprogramado'||p.k==='cancelado';var nts={};
      if(conNota&&db){var cods=todos.map(function(e){return e.codigo;}).slice(0,3000);var est={};todos.forEach(function(e){est[e.codigo]=vv[e.codigo]||e.estado;});
        for(var i=0;i<cods.length;i+=100){var rr=await db.from('historial_envios').select('codigo_envio,estado,nota,created_at').in('codigo_envio',cods.slice(i,i+100)).order('created_at',{ascending:false}).limit(1500);
          ((rr&&rr.data)||[]).forEach(function(x){var c=x.codigo_envio;if(nts[c]!==undefined||x.estado!==est[c])return;var t=String(x.nota||'').trim();if(!t||/^(Estado cambiado|Asignado|Auto-asignado|Retiro masivo|Colecta|Cargado|Importado|Escaneo)/i.test(t))return;nts[c]=t;});}}
      var fechas=p.envios.map(function(e){return String(e.fecha||'').slice(0,10);}).filter(Boolean).sort();var f0=fechas[0],f1=fechas[fechas.length-1];
      var periodo=f0?(f0===f1?dmy(f0):dmy(f0)+' al '+dmy(f1)):'—';var totDia=p.envios.length;
      var agrupa=function(fn){var o={};todos.forEach(function(e){var k=fn(e);o[k]=(o[k]||0)+1;});return Object.keys(o).map(function(k){return [k,o[k]];}).sort(function(a,b){return b[1]-a[1]||a[0].localeCompare(b[0],'es');});};
      var tabla=function(tit,col,rows){return '<div class="sec"><h2>'+tit+'</h2><table class="tabla"><tr><th style="width:24px">#</th><th>'+col+'</th><th style="width:80px;text-align:right">Envíos</th><th style="width:70px;text-align:right">%</th></tr>'+rows.map(function(x,i){return '<tr><td>'+(i+1)+'</td><td>'+E2(x[0])+'</td><td style="text-align:right"><b>'+x[1].toLocaleString('es-CL')+'</b></td><td style="text-align:right">'+(tot?(x[1]*100/tot).toFixed(1).replace('.',','):'0')+'%</td></tr>';}).join('')+'</table></div>';};
      var porCom=agrupa(function(e){return e.comuna&&String(e.comuna).trim()?titulo(norm(e.comuna)):'Sin comuna';});
      var porMen2=agrupa(function(e){return nm(e.mensajero)||'Sin mensajero';});var porCli=agrupa(function(e){return String(e.cliente||'').trim()||'Sin cliente';});
      var n=0,secs=[];secs.push(tabla((++n)+'. Por comuna','Comuna',porCom));
      if(!p.cliente){secs.push(tabla((++n)+'. Por mensajero','Mensajero',porMen2));secs.push(tabla((++n)+'. Por cliente','Cliente',porCli));}
      var orden=todos.slice().sort(function(a,b){return String(a.comuna||'').localeCompare(String(b.comuna||''),'es')||String(a.codigo).localeCompare(String(b.codigo));});
      secs.push('<div class="sec"><h2>'+(++n)+'. Detalle de envíos</h2><table class="tabla"><tr><th style="width:22px">#</th><th style="width:96px">Código</th><th style="width:62px">Fecha</th>'+(p.cliente?'':'<th style="width:90px">Cliente</th><th style="width:96px">Mensajero</th>')+'<th>Destinatario · dirección</th><th style="width:84px">Comuna</th>'+(conNota?'<th style="width:150px">Motivo</th>':'')+'</tr>'
        +orden.map(function(e,i){return '<tr><td>'+(i+1)+'</td><td style="font-family:monospace">'+E2(e.codigo)+'</td><td>'+dmy(e.fecha)+'</td>'+(p.cliente?'':'<td>'+E2(e.cliente||'—')+'</td><td>'+E2(titulo(nm(e.mensajero))||'—')+'</td>')+'<td>'+E2(titulo(e.destinatario||''))+'<br><span style="color:#777">'+E2(e.direccion||'')+'</span></td><td>'+E2(e.comuna?titulo(norm(e.comuna)):'—')+'</td>'+(conNota?'<td>'+E2(nts[e.codigo]||'—')+'</td>':'')+'</tr>';}).join('')+'</table></div>');
      var ahora=new Date().toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
      var hoyS=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
      var nombre='INFORME '+inf[0].toUpperCase()+' '+dmy(hoyS);
      var meta=[['Estado',inf[0],2],['Período',periodo,2],['Envíos en este estado',tot.toLocaleString('es-CL')],['% del total',totDia?(tot*100/totDia).toFixed(1).replace('.',',')+'% de '+totDia.toLocaleString('es-CL'):'—'],['Comunas',String(porCom.length)]];
      if(!p.cliente)meta.push(['Mensajeros',String(porMen2.length)],['Clientes',String(porCli.length)]);if(meta.length%2)meta.push(['Foto al',ahora]);
      var html=D.documentoHTML({tipo:'RESUMEN DE ESTADO',folio:dmy(hoyS).replace(/-/g,''),fechaDoc:dmy(hoyS),titulo:'Resumen · '+inf[0],subtitulo:'Período: '+periodo+' · foto al '+ahora,metaPares:meta,cuerpo:secs.join(''),
        cierre:'Resumen generado desde el Centro de Control de TransPgso con los envíos del período seleccionado, en el estado que tenían al momento de exportar. Horarios en hora de Chile continental.',nombreArchivo:nombre});
      entregar(modo,w,D,html,nombre);
    }catch(e){if(w)try{w.close();}catch(x){}alert('No se pudo exportar: '+e.message);}finally{setExp('');}}
  var filtra=function(arr){if(!q)return arr;var s=q.toLowerCase();return arr.filter(function(e){return (String(e.codigo)+' '+(e.destinatario||'')+' '+(e.direccion||'')+' '+(e.cliente||'')+' '+nm(e.mensajero)).toLowerCase().indexOf(s)>=0;});};
  var angosto=typeof window!=='undefined'&&window.innerWidth<700;
  return h('div',{style:{position:'absolute',top:'var(--ptop,12px)',left:12,bottom:12,width:angosto?'calc(100% - 24px)':(abierta?400:334),maxWidth:'calc(100% - 24px)',zIndex:4,display:'flex',flexDirection:'column',borderRadius:16,background:'rgba(16,18,12,.95)',border:'1px solid '+inf[1],boxShadow:'0 18px 40px rgba(0,0,0,.55),0 0 24px '+inf[1]+'44',backdropFilter:'blur(8px)',WebkitBackdropFilter:'blur(8px)',transition:'width .2s',overflow:'hidden'}},
    ver&&window.ReactDOM&&ReactDOM.createPortal(h(VerEnvio3D,{codigos:ver.codigos,i:ver.i,titulo:ver.titulo,mover:function(d){setVer(function(v){if(!v)return v;var ni=v.i+d;return ni<0||ni>=v.codigos.length?v:Object.assign({},v,{i:ni});});},onClose:function(){setVer(null);}}),document.body),
    h('div',{style:{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:8,padding:'14px 16px 10px',borderBottom:'1px solid rgba(255,255,255,.08)'}},
      h('div',null,
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.6,color:inf[1],lineHeight:1}},inf[0]),
        h('div',{style:{fontSize:12.5,color:'rgba(233,228,210,.8)',marginTop:4,fontWeight:700}},tot.toLocaleString('es-CL')+' '+inf[2]+' · '+lista.length+(porMen?' mensajero':' comuna')+(lista.length!==1?'s':'')),
        h('div',{style:{fontSize:11,color:'rgba(233,228,210,.55)',marginTop:3}},verAnt?'Recibidos hace 2 días o más, de cualquier fecha, del más viejo al más nuevo. Toca un paquete para abrirlo.':porMen?(p.k==='en_ruta'?'Número grande: lo que aún lleva en ruta / total de envíos del día. Barra verde: lo que ya gestionó hoy. Toca un mensajero para ver sus paquetes.':'Número grande: sus envíos en este estado / total de envíos del día. Toca un mensajero para ver sus paquetes.'):'Toca una comuna para ver sus paquetes')),
      h('div',{style:{display:'flex',gap:6,flexShrink:0}},
        tot>0&&[['html','HTML'],['pdf','PDF']].map(function(o){return h('button',{key:o[0],type:'button',onClick:function(){exportar(o[0]);},disabled:!!exp,title:'Exportar este estado en '+o[1],style:{height:30,padding:'0 10px',borderRadius:9,border:'1px solid '+inf[1],background:inf[1]+'22',color:'#fff',cursor:exp?'wait':'pointer',fontSize:11.5,fontWeight:900,letterSpacing:.5,opacity:exp&&exp!==o[0]?.5:1}},exp===o[0]?'…':o[1]);}),
        h('button',{type:'button',onClick:p.onClose,title:'Cerrar',style:{width:30,height:30,borderRadius:9,border:'1px solid rgba(255,255,255,.18)',background:'rgba(255,255,255,.06)',color:'#f1ecda',cursor:'pointer',fontSize:16,lineHeight:1,flexShrink:0}},'×'))),
    // 30-12-2026: cuántos de los reprogramados son fuera de horario y acceso para pasarlos a ruta.
    !p.cliente&&p.k==='reprogramado'&&tot>0&&(function(){var nf=0;Object.keys(paqs).forEach(function(c){paqs[c].forEach(function(e){if(e.reprog_fh)nf++;});});
      return h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,margin:'10px 12px 0',padding:'9px 12px',borderRadius:10,background:'rgba(143,130,238,.16)',border:'1px solid rgba(143,130,238,.5)'}},
        h('span',{style:{fontSize:13,fontWeight:700,color:'#e6e2ff'}},nf?nf.toLocaleString('es-CL')+' de '+tot.toLocaleString('es-CL')+(nf===1?' es F/H':' son F/H'):'Ninguno es F/H'),
        window.__irA&&h('button',{type:'button',onClick:function(){window.__irA('reprogramados');},style:{padding:'8px 12px',borderRadius:8,border:0,background:'#e8c766',color:'#1a1d13',fontSize:12.5,fontWeight:800,cursor:'pointer',whiteSpace:'nowrap'}},'Pasar a ruta'));})(),
    !p.cliente&&(tot>0||antig.length>0)&&h('div',{style:{display:'flex',gap:4,padding:'8px 12px 0'}},[['comuna','Por comuna'],['mensajero','Por mensajero']].concat(hayAnt?[['antiguos','Antiguos'+(Array.isArray(antT)?' ('+antig.length+')':'')]]:[]).map(function(o){var on=o[0]==='antiguos'?verAnt:!verAnt&&agr===o[0];return h('button',{key:o[0],type:'button',onClick:function(){if(o[0]==='antiguos')setVerAnt(true);else{setVerAnt(false);setAgr(o[0]);}},style:{flex:1,padding:'6px 8px',borderRadius:8,border:'1px solid '+(on?inf[1]:'rgba(255,255,255,.15)'),background:on?inf[1]+'33':'rgba(255,255,255,.04)',color:on?'#fff':'rgba(233,228,210,.75)',fontWeight:800,fontSize:12,cursor:'pointer'}},o[1]);})),
    (tot>0||antig.length>0)&&h('div',{style:{padding:'8px 12px 0'}},h('input',{value:q,onChange:function(e){setQ(e.target.value);if(e.target.value&&!abierta)setAbierta('*');},placeholder:'Buscar código, destinatario, dirección…',style:{width:'100%',boxSizing:'border-box',padding:'7px 10px',borderRadius:9,border:'1px solid rgba(255,255,255,.15)',background:'rgba(255,255,255,.06)',color:'#f1ecda',fontSize:12.5,outline:'none'}})),
    // 30-12-2026: los paquetes uno por uno (no un resumen); cada uno abre su ficha.
    !verAnt&&mora.length>0&&h('div',{style:{margin:'8px 12px 0',padding:'8px 8px 6px',borderRadius:10,border:'1px solid '+ROJO,background:'rgba(224,71,63,.14)',flexShrink:0,maxHeight:'42%',display:'flex',flexDirection:'column',minHeight:0}},
      h('div',{style:{fontSize:12.5,fontWeight:900,color:ROJO,lineHeight:1.25,padding:'0 2px 5px',flexShrink:0}},mora.length+(mora.length===1?' cancelado':' cancelados')+' con más de 2 días en mano de mensajeros'),
      h('div',{style:{overflowY:'auto',minHeight:0}},mora.map(function(x,ix){return h('div',{key:x.codigo,role:'button',tabIndex:0,title:'Abrir el envío',onClick:function(){verMora(mora,ix);},onKeyDown:function(ev){if(ev.key==='Enter')verMora(mora,ix);},
        style:{margin:'0 0 5px',padding:'6px 9px',borderRadius:8,background:'rgba(0,0,0,.32)',borderLeft:'3px solid '+ROJO,cursor:'pointer'}},
        h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,alignItems:'baseline'}},h('span',{style:{fontFamily:'JetBrains Mono',fontSize:12.5,fontWeight:700,color:'#fff'}},x.codigo),h('span',{style:{fontSize:12,fontWeight:900,color:ROJO,whiteSpace:'nowrap'}},x.dias+' días')),
        h('div',{style:{fontSize:12,fontWeight:800,color:'#ffd9a0',marginTop:2}},titulo(x.m)),
        h('div',{style:{fontSize:11.5,color:'rgba(233,228,210,.8)',marginTop:1,lineHeight:1.35}},[x.dest&&titulo(x.dest),x.dir,x.comuna].filter(Boolean).join(' · ')),
        x.cliente&&h('div',{style:{fontSize:11,color:'rgba(233,228,210,.55)',marginTop:1}},x.cliente));}))),
    verAnt?listaAntiguos():
    lista.length===0?h('div',{style:{padding:16,fontSize:13,color:'rgba(233,228,210,.7)'}},'No hay envíos en este estado.'):
    h('div',{style:{overflowY:'auto',padding:'8px 12px 12px',flex:'1 1 auto',minHeight:0}},lista.map(function(x){var sc=x.c==='Sin comuna'||x.c==='Sin mensajero';var ab=abierta===x.c||abierta==='*';var ps=ab?filtra(paqs[x.c]||[]):[];
      if(abierta==='*'&&q&&!ps.length)return null;
      return h('div',{key:x.c,style:{borderBottom:'1px solid rgba(255,255,255,.05)'}},
        h('div',{onClick:function(){setAbierta(abierta===x.c?null:x.c);},style:{padding:'7px 4px',cursor:'pointer'}},
          h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:10}},
            h('span',{style:{fontSize:13.5,fontWeight:700,color:sc?'#ffcf8a':'#f1ecda',display:'flex',alignItems:'center',gap:6,minWidth:0}},h('span',{style:{display:'inline-block',width:14,color:inf[1],transition:'transform .15s',transform:ab?'rotate(90deg)':'none'}},'›'),x.c,
              porMen&&!sc&&window.SegMens&&(function(){var on=window.SegMens.esta(x.c);return h('button',{type:'button',title:on?'Dejar de seguir':'Seguir y recibir avisos',onClick:function(ev){ev.stopPropagation();window.SegMens.toggle(x.c);},
                style:{marginLeft:4,padding:'2px 8px',borderRadius:6,border:'1px solid '+(on?'#f7dd8c':'rgba(255,255,255,.22)'),background:on?'linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829)':'rgba(255,255,255,.05)',color:on?'#1a1d13':'rgba(233,228,210,.8)',fontSize:10.5,fontWeight:900,cursor:'pointer',whiteSpace:'nowrap'}},on?'Siguiendo':'Seguir');})()),
            // 14-12-2026: por mensajero, 'lo que lleva en este estado / total del día' (ej. 53/121)
            h('span',{title:porMen&&totMen[x.c]?x.n+' de '+totMen[x.c]+' envíos del día':'',style:{fontFamily:'Bebas Neue',fontSize:21,color:'#fff',lineHeight:1,whiteSpace:'nowrap'}},x.n.toLocaleString('es-CL'))),
          // 24-11-2026: por mensajero se explica el número y la barra muestra su avance del día (antes '1 / 32' con barra casi vacía confundía).
          porMen&&resMen[x.c]?(function(){var r=resMen[x.c],T=totMen[x.c]||1,pe=Math.round(r.ent*100/T),pr=Math.round(r.ruta*100/T);
            var chip=function(t,n,col){return h('span',{style:{display:'inline-flex',alignItems:'baseline',gap:4,padding:'2px 8px',borderRadius:999,background:col+'22',border:'1px solid '+col+'55',fontSize:11.5,fontWeight:800,color:col,whiteSpace:'nowrap'}},t,h('b',{style:{fontFamily:'Bebas Neue',fontSize:16,fontWeight:400,color:'#fff'}},n));};
            return h('div',null,h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:4}},chip('Entregó',r.ent,'#36c47f'),chip('Le quedan',r.ruta,'#e8c766'),r.otros?chip('Reprog. u otros',r.otros,'#b48cff'):null,
                h('span',{style:{fontSize:11,color:'rgba(233,228,210,.55)',fontWeight:700,alignSelf:'center'}},'de '+T+' del día')),
              h('div',{style:{height:6,marginTop:5,borderRadius:4,background:'rgba(255,255,255,.07)',overflow:'hidden',display:'flex'}},h('div',{style:{width:pe+'%',background:'linear-gradient(90deg,#2e9a5e,#36c47f)'}}),h('div',{style:{width:pr+'%',background:'#e8c766'}})));})():
          h('div',{style:{height:5,marginTop:4,borderRadius:4,background:'rgba(255,255,255,.07)',overflow:'hidden'}},h('div',{style:{width:Math.max(3,x.n/max*100)+'%',height:'100%',borderRadius:4,background:inf[1],boxShadow:'0 0 8px '+inf[1]}})),
          moraDe[x.c]&&h('div',{style:{marginTop:5,fontSize:11.5,fontWeight:800,color:ROJO,lineHeight:1.45}},'Más de 2 días en mano:',moraDe[x.c].map(function(z,ix){return h('div',{key:z.codigo,title:'Abrir el envío',onClick:function(ev){ev.stopPropagation();verMora(moraDe[x.c],ix);},style:{cursor:'pointer'}},h('span',{style:{fontFamily:'JetBrains Mono',color:'#fff',textDecoration:'underline',textDecorationColor:ROJO}},z.codigo),' · '+(porMen?z.comuna:titulo(z.m))+' · '+z.dias+' días');}))),
        ab&&h('div',{style:{padding:'2px 0 8px'}},ps.map(function(e,ix){
          return h('div',{key:e.codigo,onClick:p.cliente?undefined:function(){setVer({codigos:ps.map(function(z){return z.codigo;}),i:ix,titulo:inf[0]+' · '+x.c});},
            style:{margin:'4px 0',padding:'7px 9px',borderRadius:9,background:'rgba(255,255,255,.05)',borderLeft:'3px solid '+inf[1],cursor:p.cliente?'default':'pointer'}},
            h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,alignItems:'center'}},
              h('span',{style:{fontFamily:'JetBrains Mono',fontSize:12,fontWeight:700,color:'#fff'}},e.codigo,p.k==='reprogramado'&&e.reprog_fh?h('span',{style:{marginLeft:8,fontFamily:'DM Sans',fontSize:11,fontWeight:800,color:'#c9c0ff'}},'F/H'):null),
              !p.cliente&&h('span',{style:{fontSize:10.5,fontWeight:800,color:'#1a1d13',background:'linear-gradient(180deg,#f7dd8c,#d9b553)',padding:'1px 8px',borderRadius:6}},'Ver')),
            e.destinatario!==undefined&&h('div',{style:{fontSize:12,color:'#f1ecda',marginTop:2}},e.destinatario||'—'),
            e.direccion!==undefined&&h('div',{style:{fontSize:11.5,color:e.direccion?'rgba(233,228,210,.7)':'#ff8a3d'}},e.direccion||'Sin dirección'),
            moraCod[e.codigo]&&h('div',{style:{marginTop:3,fontSize:11.5,fontWeight:900,color:ROJO}},'Hace '+moraCod[e.codigo]+' días en mano del mensajero'),
            notas[e.codigo]&&h('div',{style:{marginTop:5,padding:'5px 8px',borderRadius:7,background:inf[1]+'1f',border:'1px solid '+inf[1]+'55',fontSize:11.5,color:'#fff',lineHeight:1.35,whiteSpace:'pre-wrap'}},
              h('span',{style:{fontSize:9.5,fontWeight:900,letterSpacing:1,textTransform:'uppercase',color:inf[1],marginRight:6}},p.k==='entregado'?'Comentario':'Motivo'),notas[e.codigo].nota),
            notas[e.codigo]===undefined&&h('div',{style:{marginTop:4,fontSize:10.5,color:'rgba(233,228,210,.4)'}},'Buscando motivo…'),
            h('div',{style:{fontSize:11,color:'rgba(233,228,210,.55)',marginTop:3}},[e.cliente,porMen?(e.comuna?titulo(norm(e.comuna)):''):(!p.cliente&&nm(e.mensajero))].filter(Boolean).join(' · ')));}),
          !ps.length&&h('div',{style:{fontSize:12,color:'rgba(233,228,210,.6)',padding:'4px 6px'}},'Sin coincidencias.')));})));
}
function CentroControl3D(props){
  var envios=props.envios||[];
  var _m=R.useState(function(){try{var v=localStorage.getItem('dash3d_vista')||'flujo';return v==='carrera'?'flujo':v;}catch(e){return 'flujo';}}),modo=_m[0],setModo=_m[1];if(props.cliente&&modo==='carrera')modo='flujo';
  var _g=R.useState(0),gen=_g[0],setGen=_g[1];
  var _e=R.useState(''),err=_e[0],setErr=_e[1];
  var reintRef=R.useRef(0);
  var deltasRef=R.useRef({});
  var _nd=R.useState(null),nodoSel=_nd[0],setNodoSel=_nd[1];
  // 10-11-2026: en vivo. Cada cambio de estado real (Supabase Realtime) mueve el conteo sin recargar la escena.
  var refE=R.useRef(null),vivoRef=R.useRef({}),inicioVivo=R.useRef(0);
  var _dl=R.useState({}),deltas=_dl[0],setDeltas=_dl[1];
  var _ul=R.useState([]),eventos=_ul[0],setEventos=_ul[1];
  var _fx=R.useState(false),feedAbierto=_fx[0],setFeedAbierto=_fx[1];
  var _tk=R.useState(0),setTick2=_tk[1];
  // 23-11-2026: dinero de cobros contra entrega que los mensajeros aún no rinden (RPC dinero_por_rendir).
  var _pr=R.useState(null),porRendir=_pr[0],setPorRendir=_pr[1];
  // 24-11-2026: en el portal del cliente el billete muestra lo cobrado a sus destinatarios que aún está por pagarle (solo sus envíos).
  R.useEffect(function(){if(!props.cliente)return;var db=window.__app&&window.__app.db;if(!db)return;var vivo=true;
    function c(){var hoy=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
      db.rpc('mis_cobros_cliente',{p_desde:hoy,p_hasta:hoy}).then(function(r){if(!vivo||!r||r.error||!r.data)return;
        var L=r.data.pendientes||[];
        window.__ccPorRendir={total:L.reduce(function(a,x){return a+(+x.cobrado_monto||+x.monto||0);},0),n:L.length,mensajeros:[],cliente:true};
        try{refE.current&&refE.current.repintar&&refE.current.repintar();}catch(e){}},function(){});}
    c();var iv=setInterval(c,300000);return function(){vivo=false;clearInterval(iv);};},[]);
  R.useEffect(function(){if(props.cliente)return;var db=window.__app&&window.__app.db;if(!db)return;var vivo=true;
    function c(){db.rpc('dinero_por_rendir').then(function(r){if(vivo&&r&&r.data){var D=r.data;if(props.mensajero){var nm=function(x){return String(x||'').toUpperCase().replace(/,/g,' ').replace(/\s+/g,' ').trim();},L=(D.mensajeros||[]).filter(function(x){return nm(x.m)===nm(props.mensajero);});D={mensajeros:L,n:L.reduce(function(a,x){return a+(+x.n||0);},0),total:L.reduce(function(a,x){return a+(+x.total||0);},0)};}setPorRendir(D);window.__ccPorRendir=D;try{refE.current&&refE.current.repintar&&refE.current.repintar();}catch(e){}}},function(){});}
    c();var iv=setInterval(c,300000);return function(){vivo=false;clearInterval(iv);};},[]);
  R.useEffect(function(){var iv=setInterval(function(){setTick2(function(x){return x+1;});},30000);return function(){clearInterval(iv);};},[]);
  var refNodo=R.useRef(setNodoSel);refNodo.current=setNodoSel;
  var refC=R.useRef(null),refTip=R.useRef(null),refLab=R.useRef(null);
  var _kb=R.useState(''),keyEscena=_kb[0],setKeyEscena=_kb[1];var ultReconst=R.useRef(0);
  var res=R.useMemo(function(){
    var pc={},cnt={},sinCoord={};
    envios.forEach(function(e){cnt[e.estado]=(cnt[e.estado]||0)+1;if(!e.comuna)return;var k=coordDe(e.comuna);
      if(!k){var nn=norm(e.comuna);sinCoord[nn]=(sinCoord[nn]||0)+1;return;}
      var d=pc[k.n]||(pc[k.n]={n:k.n,c:k.c,total:0});d.total++;d[e.estado]=(d[e.estado]||0)+1;});
    // Efectividad por comuna con la fórmula oficial (Efectividad Total): entregados / (total − en_bodega_fecha).
    // Incluye siniestros, retornos y cancelados, que la operativa no ve.
    var INC=['cancelado','siniestro','retorno','en_bodega_cancelado'];
    var datos=Object.keys(pc).map(function(k){var d=pc[k];var den=d.total-(d.en_bodega_fecha||0);d.ef=den>0?(d.entregado||0)/den:null;
      d.inc=INC.reduce(function(a,x){return a+(d[x]||0);},0);d.sinEnt=den-(d.entregado||0);return d;});
    var conEf=datos.filter(function(d){return d.ef!=null&&d.total>=(props.cliente?10:30);});
    var mejor=conEf.slice().sort(function(a,b){return b.ef-a.ef||b.total-a.total;})[0];
    var peor=conEf.slice().sort(function(a,b){return a.ef-b.ef||b.inc-a.inc;})[0];
    var masInc=datos.slice().sort(function(a,b){return b.inc-a.inc||(b.siniestro||0)-(a.siniestro||0);})[0];
    var sinComuna=0;envios.forEach(function(e){if(!e.comuna||!String(e.comuna).trim())sinComuna++;});
    var nSinCoord=Object.keys(sinCoord).reduce(function(a,k){return a+sinCoord[k];},0);
    var top=datos.slice().sort(function(a,b){return b.total-a.total;})[0];
    var key=datos.map(function(d){return d.n+':'+d.total+':'+(d.entregado||0);}).join('|')+'#'+JSON.stringify(cnt);
    var lo=peor?peor.ef:0.9,hi=mejor?mejor.ef:1;if(hi-lo<0.01)lo=Math.max(0,hi-0.01);
    return{datos:datos,cnt:cnt,mejor:mejor,peor:peor,masInc:masInc,top:top,key:key,nComunas:datos.length,lo:lo,hi:hi,sinComuna:sinComuna,nSinCoord:nSinCoord,total:envios.length};
  },[envios]);
  // Datos nuevos del servidor: se toman como verdad (se descartan los ajustes en vivo ya incorporados)
  // y la escena del flujo actualiza sus números sin reconstruirse.
  R.useEffect(function(){
    var m={};envios.forEach(function(e){m[e.codigo]=e.estado;});vivoRef.current=m;setDeltas({});if(!inicioVivo.current)inicioVivo.current=Date.now();
    try{refE.current&&refE.current.actualizar&&refE.current.actualizar(res.cnt);}catch(e){}
  },[res.key]);
  R.useEffect(function(){
    var db=window.__app&&window.__app.db;if(!db||!db.channel)return;
    var canal=db.channel('cc3d-envios-'+Date.now()).on('postgres_changes',{event:'UPDATE',schema:'public',table:'envios'},function(pl){
      var nw=pl&&pl.new;if(!nw||!nw.codigo)return;var antes=vivoRef.current[nw.codigo];
      if(antes===undefined||antes===nw.estado)return;
      vivoRef.current[nw.codigo]=nw.estado;
      setDeltas(function(d){var x=Object.assign({},d);x[antes]=(x[antes]||0)-1;x[nw.estado]=(x[nw.estado]||0)+1;return x;});
      setEventos(function(ev){return [{codigo:nw.codigo,antes:antes,estado:nw.estado,mensajero:nw.mensajero,destinatario:nw.destinatario,comuna:nw.comuna,cliente:nw.cliente,nota:nw.nota,fotos:fotosDeEnvio(nw.fotos_entrega),t:Date.now()}].concat(ev).slice(0,60);});
      try{refE.current&&refE.current.evento&&refE.current.evento(antes,nw.estado,nw.codigo);}catch(e){}
      // Mapa: punto de luz donde ocurrió (GPS del envío > ubicación actual del mensajero > comuna)
      try{var ColP={entregado:'#36ff8f',reprogramado:'#c77dff',cancelado:'#ff4d4d',retorno:'#ff8a3d',siniestro:'#ff8a3d',en_bodega_cancelado:'#ff4d4d'}[nw.estado];
        if(ColP&&refE.current&&refE.current.pulso){
          var enRM=function(la,lo){la=+la;lo=+lo;return la<-32.8&&la>-34.4&&lo<-69.6&&lo>-71.9;};
          var nomM=String(nw.mensajero||'').replace(/,\s*/g,' ');
          var etq=props.cliente?(nw.destinatario||('Envío '+nw.codigo)):(nomM||'Sin mensajero'),sub=(NOM_EST[nw.estado]||nw.estado)+(nw.comuna?' · '+titulo(norm(nw.comuna)):'');
          var lanzar=function(pos){try{if(refE.current&&refE.current.pulso)refE.current.pulso(pos,ColP,etq,sub);}catch(e){}};
          if(nw.lat&&nw.lng&&enRM(nw.lat,nw.lng))lanzar({lat:nw.lat,lng:nw.lng});
          else if(nw.mensajero&&!props.cliente){db.from('ubicaciones_mensajeros').select('lat,lng,updated_at').eq('mensajero',nw.mensajero).limit(1).then(function(r){var u=r&&r.data&&r.data[0];
            if(u&&enRM(u.lat,u.lng)&&Date.now()-new Date(u.updated_at).getTime()<20*60000)lanzar({lat:u.lat,lng:u.lng});else lanzar({comuna:nw.comuna});},function(){lanzar({comuna:nw.comuna});});}
          else lanzar({comuna:nw.comuna});
        }}catch(e){}
    }).subscribe();
    return function(){try{db.removeChannel(canal);}catch(e){}};
  },[]);
  // Reconstrucción de la escena: el flujo solo al cambiar de vista (los números se actualizan en vivo);
  // el mapa como máximo cada 90 s o si cambia el conjunto de comunas.
  R.useEffect(function(){
    if(modo==='carrera')return;
    var estructura=res.datos.map(function(d){return d.n;}).sort().join('|');
    var k=(envios.length?'D':'V')+(modo==='flujo'?'flujo':(estructura+'#'+res.total));
    if(!keyEscena||modo==='flujo'||keyEscena.split('#')[0]!==(envios.length?'D':'V')+estructura||keyEscena.charAt(0)!==(envios.length?'D':'V')||Date.now()-ultReconst.current>90000){if(k!==keyEscena){ultReconst.current=Date.now();setKeyEscena(k);}}
  },[res.key,modo]);
  R.useEffect(function(){
    var E=null,vivo=true;setErr('');
    if(!keyEscena)return;
    if(modo==='carrera')return;
    if(!envios.length)return;
    Promise.all([cargarThree().then(function(T){return cargarMotor().then(function(){return T;});}),modo==='mapa'?cargarGeo():null]).then(function(rr){var T=rr[0],geo=rr[1];if(!vivo||!refC.current)return;
      var ui={titulo:titulo,nodoDe:nodoDe,pad:function(){var c=refC.current,w=c?c.clientWidth:0;return w>=900?{r:292,t:70}:{r:0,t:64};},cliente:!!props.cliente,lo:res.lo,hi:res.hi,tip:refTip.current,labels:refLab.current,onNodo:function(k){if(k==='por_rendir'&&props.cliente){if(window.__irCobrosCli)window.__irCobrosCli();return;}refNodo.current(function(prev){return k&&prev!==k?k:(k?null:null);});},onLost:function(){setTimeout(function(){setGen(function(g){return g+1;});},800);}};
      try{var cntVivo=Object.assign({},res.cnt);Object.keys(vivoRef.current).length&&Object.keys(deltasRef.current).forEach(function(k){cntVivo[k]=Math.max(0,(cntVivo[k]||0)+deltasRef.current[k]);});
        E=modo==='flujo'?window.__cc3dMotor.montarFlujo(T,refC.current,cntVivo,ui):montarMapa(T,refC.current,res.datos,ui,geo);refE.current=E;window.__cc3dE=E;reintRef.current=0;}
      catch(e){console.error('[cc3d]',e);
        try{refC.current.innerHTML='';if(refLab.current)refLab.current.innerHTML='';}catch(e2){}
        // Un reintento automático (el navegador a veces libera el contexto WebGL un momento después).
        if(reintRef.current<1){reintRef.current++;setTimeout(function(){if(vivo)setGen(function(g){return g+1;});},1200);}
        else setErr('3d');}
    }).catch(function(){setErr('3d');});
    return function(){vivo=false;refE.current=null;if(E)E.destroy();if(refLab.current)refLab.current.innerHTML='';};
  },[modo,keyEscena,gen]);
  function cambiar(m){setModo(m);try{if(m!=='carrera')localStorage.setItem('dash3d_vista',m);}catch(e){}}
  var tab=function(v,l){return h('button',{key:v,type:'button',className:modo===v?'on':'',onClick:function(){cambiar(v);}},l);};
  deltasRef.current=deltas;
  var c=Object.assign({},res.cnt);Object.keys(deltas).forEach(function(k){c[k]=Math.max(0,(c[k]||0)+deltas[k]);});
  var f=function(n){return (n||0).toLocaleString('es-CL');};
  var p1=function(v){return (Math.round(v*1000)/10).toLocaleString('es-CL')+'%';};
  var partes=function(arr){return arr.filter(function(x){return x[0];}).map(function(x){return f(x[0])+' '+x[1];}).join(' · ');};
  var tot=res.total,denT=tot-(c.en_bodega_fecha||0),ent=c.entregado||0,efT=denT>0?ent/denT:null;
  var pend=(c.en_bodega||0)+(c.en_ruta||0)+(c.reprogramado||0),inc=(c.cancelado||0)+(c.siniestro||0)+(c.retorno||0)+(c.en_bodega_cancelado||0);
  // fila del panel lateral: dato, detalle y barra segmentada opcional
  var fila=function(k,lbl,val,sub,col,barra,click){return h(click?'button':'div',Object.assign({key:k,className:'cc3-f',style:{'--c':col}},click?{type:'button',onClick:click,title:'Ver detalle'}:{}),
    h('span',{className:'l'},lbl),h('b',{title:typeof val==='string'?val:''},val),
    barra&&h('span',{className:'bar'},barra.filter(function(x){return x[0]>0;}).map(function(x,i){return h('i',{key:i,style:{flexGrow:x[0],background:x[1]}});})),
    sub&&h('span',{className:'s'},sub));};
  var anillo=function(){var C=2*Math.PI*34,v=efT||0;return h('div',{key:'ef',className:'cc3-ef'},
    h('svg',{viewBox:'0 0 84 84',width:84,height:84},h('defs',null,h('linearGradient',{id:'cc3g',x1:0,y1:1,x2:1,y2:0},h('stop',{offset:'0%',stopColor:'#1f8f59'}),h('stop',{offset:'100%',stopColor:'#5ff0a4'}))),
      h('circle',{cx:42,cy:42,r:34,fill:'none',stroke:'rgba(255,255,255,.08)',strokeWidth:7}),
      h('circle',{cx:42,cy:42,r:34,fill:'none',stroke:'url(#cc3g)',strokeWidth:7,strokeLinecap:'round',strokeDasharray:C,strokeDashoffset:C*(1-v),transform:'rotate(-90 42 42)',style:{transition:'stroke-dashoffset 1.1s cubic-bezier(.22,1,.36,1)',filter:'drop-shadow(0 0 5px rgba(54,196,127,.55))'}})),
    h('div',null,h('span',{className:'l'},'Efectividad total'),h('b',null,efT==null?'—':p1(efT)),h('span',{className:'s'},f(ent)+' de '+f(denT)+(denT-ent>0?' · '+f(denT-ent)+' sin entregar':''))));};
  var pe=res.peor,mi=res.masInc,sub3d=props.subtitulo?props.subtitulo:modo==='mapa'?(props.cliente?'Tus envíos en la Región Metropolitana. Brillo = envíos, color = efectividad':'Región Metropolitana. Brillo = envíos, color = efectividad total. Arrastra para mover, rueda para acercar'):(props.cliente?'Recorrido de tus envíos: de bodega a ruta y su resultado final':'Recorrido de los envíos del período: de bodega a ruta y su resultado final');
  return h('div',{className:'cc3'+(modo==='carrera'?' cc3-car':'')},
    h('style',null,CSS3),
    h('div',{className:'cc3-head'},
      h('div',{className:'tit'},h('h2',null,props.titulo||(props.cliente?'Seguimiento en vivo':'Centro de control')),h('p',null,sub3d)),
      h('div',{className:'cc3-tabs'},tab('flujo','Flujo de estados'),tab('mapa','Mapa de la RM'),props.cliente?null:tab('carrera','Carrera en vivo'))),
    modo==='carrera'?h(CarreraWrap,{toast:props.toast}):
    h(R.Fragment,null,
      h('div',{className:'cc3-stage'},
        h('div',{ref:refC,style:{position:'absolute',inset:0}}),
        h('div',{ref:refLab,className:'cc3-labs'}),
        h('div',{ref:refTip,className:'cc3-tip'}),
        !envios.length&&h('div',{className:'cc3-vacio'},'Sin envíos en el período.'),
        modo==='flujo'&&nodoSel==='por_rendir'&&h(PanelPorRendir,{key:'pr',data:porRendir,onClose:function(){setNodoSel(null);}}),
        modo==='flujo'&&nodoSel&&nodoSel!=='por_rendir'&&h(DetalleNodo,{key:nodoSel,cliente:!!props.cliente,k:nodoSel,envios:envios,vivo:vivoRef.current,rev:deltas,onClose:function(){setNodoSel(null);}}),
        eventos.length>0&&h(FeedVivo,{cliente:!!props.cliente,inicio:inicioVivo.current,eventos:eventos,abierto:feedAbierto,onToggle:function(){setFeedAbierto(!feedAbierto);}}),
        !nodoSel&&!err&&envios.length>0&&h('div',{className:'cc3-pie'},
          modo==='mapa'?[h('span',{key:'a'},'Efectividad '+Math.floor(res.lo*1000)/10+'%'),h('i',{key:'b',className:'esc'}),h('span',{key:'c'},Math.ceil(res.hi*1000)/10+'%'),h('span',{key:'d',className:'luz'},'Cada entrega enciende un punto de luz')]:'Toca una estación para ver su detalle'),
        err&&envios.length>0&&h(Vista2D,{modo:modo,res:res,onReintentar:function(){reintRef.current=0;setErr('');setGen(function(g){return g+1;});}})),
      eventos.length>0&&h(FeedVivo,{cliente:!!props.cliente,movil:true,inicio:inicioVivo.current,eventos:eventos,abierto:feedAbierto,onToggle:function(){setFeedAbierto(!feedAbierto);}}),
      h('aside',{className:'cc3-side'},
        anillo(),
        fila('pend','Pendientes ahora',f(pend),pend?partes([[c.en_ruta,'en ruta'],[c.en_bodega,'en bodega'],[c.reprogramado,'reprog.']]):'Todo resuelto','#e8b84a',pend?[[c.en_ruta,'#e8b84a'],[c.en_bodega,'#4aa3c8'],[c.reprogramado,'#b06ad6']]:null),
        fila('inc','Incidencias',f(inc),inc?partes([[c.siniestro,'siniestros'],[c.retorno,'retornos'],[c.en_bodega_cancelado,'bodega canc.'],[c.cancelado,'cancel.']]):'Sin incidencias','#ff8f86',inc?[[c.siniestro,'#ff7a3d'],[c.retorno,'#c49a4a'],[c.en_bodega_cancelado,'#d08a4a'],[c.cancelado,'#e0473f']]:null),
        !props.cliente&&porRendir&&porRendir.n>0?fila('din','Dinero por rendir','$'+f(Math.round(porRendir.total)),f(porRendir.n)+' cobros · '+porRendir.mensajeros.length+' mensajero'+(porRendir.mensajeros.length===1?'':'s'),'#ff9a6b',null,function(){if(window.__setTab)window.__setTab('por-cobrar');}):null,
        fila('pe',props.cliente?'Menor efectividad':'Comuna a revisar',pe?titulo(pe.n):'—',pe?p1(pe.ef)+' · '+f(pe.sinEnt)+' sin entregar de '+f(pe.total-(pe.en_bodega_fecha||0))+(pe.siniestro?' · '+pe.siniestro+' siniestro'+(pe.siniestro>1?'s':''):''):(props.cliente?'Mín. 10 envíos':'Mín. 30 envíos'),'#ff6b5e'),
        mi&&mi.inc>0&&(!pe||mi.n!==pe.n)?fila('mi','Más incidencias',titulo(mi.n),f(mi.inc)+' · '+partes([[mi.siniestro,'sin.'],[mi.retorno,'ret.'],[mi.en_bodega_cancelado,'bod. canc.'],[mi.cancelado,'canc.']]),'#ffb07a'):null,
        fila('top','Mayor volumen',res.top?titulo(res.top.n):'—',res.top?f(res.top.total)+' envíos · '+p1(res.top.total/(tot||1))+' del total':'','#ffe59a'),
        h('div',{key:'cob',className:'cc3-cob'},f(res.nComunas)+' comunas con envíos',
          (res.sinComuna||res.nSinCoord)?h('em',null,[res.sinComuna?f(res.sinComuna)+' sin comuna':null,res.nSinCoord?f(res.nSinCoord)+' con comuna no reconocida':null].filter(Boolean).join(' · ')+' (fuera del mapa)'):null))));
}
// Estilo del Centro de Control (23-12-2026): la escena ocupa toda la tarjeta y los datos van encima en paneles de vidrio.
var CSS3=[
'.cc3{position:relative;container-type:inline-size;margin-bottom:20px;border-radius:24px;overflow:hidden;background:#1a1d13;color:#f1ecda;box-shadow:0 30px 60px -28px rgba(20,22,15,.6),0 0 0 1px rgba(200,168,75,.28)}',
'.cc3-stage{--ptop:78px;position:relative;height:clamp(650px,86vh,780px);touch-action:pan-y}',
'.cc3-head{position:absolute;z-index:3;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:flex-start;gap:14px;padding:20px 22px 26px;pointer-events:none;background:linear-gradient(180deg,rgba(20,23,14,.78),rgba(20,23,14,0))}',
'.cc3-car .cc3-head{position:relative;background:none;padding-bottom:12px}.cc3-head>*{pointer-events:auto}.cc3-head .tit{pointer-events:none}',
".cc3-head h2{margin:0;font:400 30px/1 'Bebas Neue',sans-serif;letter-spacing:2px;color:#fff}.cc3-head p{margin:5px 0 0;font-size:12.5px;line-height:1.35;color:rgba(241,236,218,.68);max-width:560px}",
'.cc3-tabs{display:flex;gap:2px;padding:4px;border-radius:14px;background:rgba(12,14,8,.62);border:1px solid rgba(255,255,255,.09);flex:none}',
".cc3-tabs button{padding:9px 15px;border:0;border-radius:10px;background:transparent;color:rgba(241,236,218,.72);font:700 12.5px 'DM Sans',system-ui,sans-serif;cursor:pointer;white-space:nowrap;transition:background .2s,color .2s}.cc3-tabs button:hover{color:#fff;background:rgba(255,255,255,.07)}.cc3-tabs button.on{background:#d9b553;color:#1a1d13}",
'.cc3 button:focus-visible{outline:2px solid #f7dd8c;outline-offset:2px}',
'.cc3-labs{position:absolute;inset:0;pointer-events:none;overflow:hidden}',
".cc3-lab{position:absolute;left:0;top:0;will-change:transform;pointer-events:auto;display:grid;justify-items:start;gap:1px;padding:7px 12px 8px;border-radius:13px;border:1px solid rgba(255,255,255,.1);background:linear-gradient(180deg,rgba(31,35,23,.9),rgba(17,19,12,.9));box-shadow:0 12px 26px -10px rgba(0,0,0,.75),inset 0 1px 0 rgba(255,255,255,.07);color:#f1ecda;font-family:'DM Sans',system-ui,sans-serif;text-align:left;white-space:nowrap;cursor:pointer;transition:border-color .2s,background .2s}",
'.cc3-lab:hover,.cc3-lab.on{border-color:var(--c);background:linear-gradient(180deg,rgba(44,49,33,.95),rgba(22,25,16,.95))}',
".cc3-lab .n{font:400 29px/1 'Bebas Neue',sans-serif;letter-spacing:.5px;color:#fff;font-variant-numeric:tabular-nums}",
".cc3-lab .t{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#f1ecda}.cc3-lab .t:before{content:'';width:7px;height:7px;border-radius:50%;background:var(--c);box-shadow:0 0 8px var(--c)}.cc3-lab .t em{font-style:normal;color:var(--c);filter:brightness(1.25)}",
'.cc3-lab .s{font-size:11px;font-weight:500;color:rgba(241,236,218,.66)}',
".cc3-lab .p{position:absolute;left:50%;top:100%;width:1px;height:var(--tallo,12px);background:linear-gradient(180deg,var(--c),transparent);pointer-events:none}",
".cc3-lab.aba .p{top:auto;bottom:100%;background:linear-gradient(0deg,var(--c),transparent)}",
".cc3-lab .mas{position:absolute;right:10px;top:4px;font:400 20px/1 'Bebas Neue',sans-serif;color:var(--c);animation:cc3mas 1.4s ease-out forwards;pointer-events:none}@keyframes cc3mas{to{transform:translateY(-30px);opacity:0}}",
'.cc3-din .n{color:#ffd9a0}.cc3-din.ok{--c:#8a8f78!important}.cc3-din.ok .n{color:#cfd3c4}',
".cc3-tip{position:absolute;display:none;pointer-events:none;z-index:4;min-width:190px;padding:11px 13px;border-radius:14px;background:rgba(18,20,13,.95);border:1px solid rgba(232,199,102,.45);color:#fff;font:12px 'DM Sans',system-ui,sans-serif;box-shadow:0 18px 36px -10px rgba(0,0,0,.7)}",
'.cc3-vacio{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:rgba(241,236,218,.7);font-size:13px}',
'.cc3-pie{position:absolute;left:22px;bottom:18px;display:flex;align-items:center;gap:9px;font-size:12px;font-weight:600;color:rgba(241,236,218,.66);pointer-events:none}.cc3-pie:has(.esc){padding:7px 12px;border-radius:10px;background:rgba(17,19,12,.78);color:#f1ecda}.cc3-pie .esc{width:120px;height:6px;border-radius:6px;background:linear-gradient(90deg,#e0473f,#e8b84a,#36c47f)}.cc3-pie .luz{margin-left:10px}',
'.cc3-side{position:absolute;z-index:2;right:16px;top:78px;bottom:16px;width:268px;box-sizing:border-box;display:flex;flex-direction:column;padding:4px 16px 10px;border-radius:18px;background:linear-gradient(180deg,rgba(30,34,22,.9),rgba(17,19,12,.92));border:1px solid rgba(255,255,255,.09);box-shadow:0 24px 44px -20px rgba(0,0,0,.8),inset 0 1px 0 rgba(255,255,255,.06);overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(200,168,75,.5) transparent}',
".cc3-side .l{font-size:11.5px;font-weight:600;color:rgba(241,236,218,.66)}.cc3-side b{font:400 23px/1.1 'Bebas Neue',sans-serif;letter-spacing:.6px;color:var(--c,#fff)}.cc3-side .s{font-size:11.5px;line-height:1.35;color:rgba(241,236,218,.8)}",
'.cc3-ef{display:flex;align-items:center;gap:13px;padding:8px 0;flex:none}.cc3-ef svg{flex:none;margin-left:-3px}.cc3-ef>div{display:grid;gap:1px;min-width:0}.cc3-ef b{font-size:36px;line-height:1;color:#5fe39f}',
'.cc3-f{display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr);align-items:center;column-gap:10px;row-gap:2px;padding:6px 0;border:0;border-top:1px solid rgba(255,255,255,.08);background:none;color:inherit;font-family:inherit;text-align:left;flex:1 0 auto;align-content:center}.cc3-f b{justify-self:end;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cc3-f .s,.cc3-f .bar{grid-column:1/-1}button.cc3-f{cursor:pointer}button.cc3-f:hover .l{color:#fff}',
'.cc3-side .bar{display:flex;gap:2px;height:5px}.cc3-side .bar i{min-width:4px;border-radius:3px;flex-basis:0}',
'.cc3-cob{padding-top:8px;border-top:1px solid rgba(255,255,255,.08);font-size:11.5px;color:rgba(241,236,218,.66);flex:none}.cc3-cob em{display:block;font-style:normal;font-weight:600;color:#ffcf8a}',
'.cc3 .cc3d-feed-m{display:none!important}.cc3 .cc3d-feed-d{right:300px!important;bottom:16px!important}',
'@container (max-width:899px){.cc3-stage{--ptop:12px}.cc3-head{position:relative;flex-direction:column;gap:12px;padding:16px 16px 4px;background:none}.cc3-head h2{font-size:26px}.cc3-tabs{width:100%;box-sizing:border-box;overflow-x:auto}.cc3-tabs button{flex:1;padding:10px 4px;font-size:11.5px}.cc3-stage{height:clamp(380px,104cqw,560px)}.cc3-side{position:static;width:auto;margin:10px 12px 14px;padding:2px 14px 12px;display:grid;grid-template-columns:1fr 1fr;column-gap:18px}.cc3-ef,.cc3-cob{grid-column:1/-1}.cc3-f{align-content:start}.cc3 .cc3d-feed-d{display:none!important}.cc3 .cc3d-feed-m{display:block!important}.cc3 button.cc3d-feed-m{display:inline-flex!important}.cc3-pie{left:14px;bottom:10px;font-size:11px}.cc3-pie .luz{display:none}}',
'@container (max-width:560px){.cc3-head p{display:none}.cc3-pie:not(:has(.esc)){display:none}.cc3-lab{padding:4px 8px 5px;border-radius:10px}.cc3-lab .n{font-size:20px}.cc3-lab .t{font-size:10.5px;gap:4px}.cc3-lab .t:before{width:6px;height:6px}.cc3-lab .s{display:none!important}}',
'@container (max-width:400px){.cc3-side{grid-template-columns:1fr}}'
].join('\n');
// 14-12-2026: Carrera en vivo de mensajeros (modules/carrera.js, se carga solo al abrir la pestaña)
function CarreraWrap(p){var _c=R.useState(!!window.__carrera),ok=_c[0],setOk=_c[1];var _e=R.useState(false),er=_e[0],setEr=_e[1];
  R.useEffect(function(){if(ok)return;var ld=window.loadScriptOnce;if(!ld){setEr(true);return;}ld('carrera','modules/carrera.js').then(function(){setOk(!!window.__carrera);},function(){setEr(true);});},[]);
  if(ok)return h(window.__carrera.Carrera,p);
  return h('div',{style:{minHeight:300,display:'flex',alignItems:'center',justifyContent:'center',color:'rgba(233,228,210,.7)',fontSize:13}},er?'No se pudo cargar la carrera.':'Cargando la carrera…');}
window.__dash3d={CentroControl3D:CentroControl3D};
})();
