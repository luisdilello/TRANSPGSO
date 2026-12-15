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
function nomM(s){return String(s||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();}
function titulo(s){return String(s||'').toLowerCase().replace(/(^|\s)\S/g,function(c){return c.toUpperCase();});}
function hhmm(d){if(!d)return '—';var x=new Date(d);return x.toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit',hour12:false});}
var PALETA=['#e8c766','#36c47f','#5b8def','#e0473f','#b06ad6','#ff9a6b','#4aa3c8','#f2f2f2','#9ccc65','#ff6fae','#26c6da','#ffb300','#8d6e63','#7e57c2','#66bb6a','#ef5350'];
function colorDe(n){var s=0;for(var i=0;i<n.length;i++)s=(s*31+n.charCodeAt(i))>>>0;return PALETA[s%PALETA.length];}
var VEH={auto:'Auto',moto:'Moto',bici:'Bicicleta'};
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
  var W=cont.clientWidth||800,H=cont.clientHeight||520;
  var ren=new T.WebGLRenderer({antialias:true,alpha:true});ren.setPixelRatio(Math.min(window.devicePixelRatio||1,2));ren.setSize(W,H);cont.appendChild(ren.domElement);
  var sc=new T.Scene();sc.fog=new T.Fog(0x14170f,60,140);
  var cam=new T.PerspectiveCamera(42,W/H,0.1,400);
  sc.add(new T.HemisphereLight(0xfff4d6,0x20241a,0.9));var dl=new T.DirectionalLight(0xffffff,0.8);dl.position.set(-20,40,30);sc.add(dl);
  var L=44,LW=2.4,grupo=new T.Group();sc.add(grupo);
  var veh={},etiquetas={},carriles=[];
  var mat=function(c,o){return new T.MeshStandardMaterial(Object.assign({color:c,roughness:.55,metalness:.15},o||{}));};
  var rueda=function(r,w){var g=new T.CylinderGeometry(r,r,w,16);g.rotateX(Math.PI/2);var m=new T.Mesh(g,mat(0x1b1b1b,{roughness:.9}));return m;};
  function hacerVehiculo(tipo,color){var g=new T.Group(),ruedas=[];var c=new T.Color(color);
    if(tipo==='bici'){
      [-0.55,0.55].forEach(function(x){var t=new T.Mesh(new T.TorusGeometry(0.36,0.05,8,20),mat(0x222222));t.position.set(x,0.38,0);g.add(t);ruedas.push(t);});
      var cuadro=new T.Mesh(new T.BoxGeometry(1.1,0.06,0.06),mat(c));cuadro.position.set(0,0.62,0);g.add(cuadro);
      var tubo=new T.Mesh(new T.BoxGeometry(0.06,0.5,0.06),mat(c));tubo.position.set(-0.1,0.85,0);g.add(tubo);
      var cuerpo=new T.Mesh(new T.CapsuleGeometry?new T.CapsuleGeometry(0.17,0.42,4,8):new T.CylinderGeometry(0.17,0.17,0.6,10),mat(c));cuerpo.position.set(0,1.25,0);cuerpo.rotation.z=-0.35;g.add(cuerpo);
      var cab=new T.Mesh(new T.SphereGeometry(0.16,14,12),mat(0xf1d3b3));cab.position.set(0.16,1.62,0);g.add(cab);
      var casco=new T.Mesh(new T.SphereGeometry(0.17,14,12,0,Math.PI*2,0,Math.PI/2),mat(c));casco.position.set(0.16,1.66,0);g.add(casco);
    }else if(tipo==='moto'){
      [-0.6,0.6].forEach(function(x){var r=rueda(0.33,0.16);r.position.set(x,0.33,0);g.add(r);ruedas.push(r);});
      var tanque=new T.Mesh(new T.BoxGeometry(1.15,0.32,0.34),mat(c));tanque.position.set(0,0.62,0);g.add(tanque);
      var asiento=new T.Mesh(new T.BoxGeometry(0.5,0.1,0.32),mat(0x111111));asiento.position.set(-0.25,0.83,0);g.add(asiento);
      var caja=new T.Mesh(new T.BoxGeometry(0.42,0.38,0.5),mat(0xc8a84b));caja.position.set(-0.62,1.02,0);g.add(caja);
      var cuerpo2=new T.Mesh(new T.CylinderGeometry(0.17,0.19,0.6,10),mat(c));cuerpo2.position.set(-0.05,1.15,0);cuerpo2.rotation.z=-0.25;g.add(cuerpo2);
      var casco2=new T.Mesh(new T.SphereGeometry(0.2,14,12),mat(c,{metalness:.5}));casco2.position.set(0.05,1.55,0);g.add(casco2);
      var visor=new T.Mesh(new T.BoxGeometry(0.06,0.1,0.26),mat(0x111111,{metalness:.8}));visor.position.set(0.24,1.55,0);g.add(visor);
    }else{
      [[-0.62,0.42],[0.62,0.42],[-0.62,-0.42],[0.62,-0.42]].forEach(function(p){var r=rueda(0.24,0.18);r.position.set(p[0],0.24,p[1]);g.add(r);ruedas.push(r);});
      var base=new T.Mesh(new T.BoxGeometry(1.8,0.42,0.86),mat(c,{metalness:.35}));base.position.y=0.48;g.add(base);
      var cabina=new T.Mesh(new T.BoxGeometry(0.95,0.36,0.78),mat(0x2a3140,{metalness:.6,roughness:.2}));cabina.position.set(-0.1,0.86,0);g.add(cabina);
      var luz=new T.Mesh(new T.BoxGeometry(0.05,0.1,0.6),mat(0xfff2b0,{emissive:0xfff2b0,emissiveIntensity:.6}));luz.position.set(0.91,0.52,0);g.add(luz);
    }
    g.traverse(function(o){o.userData.esVeh=true;});
    return {g:g,ruedas:ruedas};}
  function pista(n){
    while(grupo.children.length)grupo.remove(grupo.children[0]);
    var prof=n*LW;
    var piso=new T.Mesh(new T.PlaneGeometry(L+30,prof+30),mat(0x1d2116,{roughness:1}));piso.rotation.x=-Math.PI/2;piso.position.set(L/2,-0.02,prof/2-LW/2);grupo.add(piso);
    var asf=new T.Mesh(new T.PlaneGeometry(L+4,prof),mat(0x2b2e2a,{roughness:.95}));asf.rotation.x=-Math.PI/2;asf.position.set(L/2,0,prof/2-LW/2);grupo.add(asf);
    for(var i=1;i<n;i++){for(var x=0;x<L;x+=2.2){var d=new T.Mesh(new T.PlaneGeometry(1.1,0.07),mat(0xd8d2bf,{roughness:.6}));d.rotation.x=-Math.PI/2;d.position.set(x+0.6,0.01,i*LW-LW/2);grupo.add(d);}}
    var sal=new T.Mesh(new T.PlaneGeometry(0.25,prof),mat(0xffffff));sal.rotation.x=-Math.PI/2;sal.position.set(0,0.012,prof/2-LW/2);grupo.add(sal);
    // meta a cuadros
    var cv=document.createElement('canvas');cv.width=32;cv.height=256;var cx=cv.getContext('2d');for(var a=0;a<2;a++)for(var b=0;b<16;b++){cx.fillStyle=(a+b)%2?'#111':'#fff';cx.fillRect(a*16,b*16,16,16);}
    var tx=new T.CanvasTexture(cv);tx.wrapT=T.RepeatWrapping;tx.repeat.set(1,Math.max(1,n/2));
    var meta=new T.Mesh(new T.PlaneGeometry(1.2,prof),new T.MeshBasicMaterial({map:tx}));meta.rotation.x=-Math.PI/2;meta.position.set(L,0.013,prof/2-LW/2);grupo.add(meta);
    var oro=mat(0xc8a84b,{metalness:.6,roughness:.3});
    [-LW/2-0.4,prof-LW/2+0.4].forEach(function(z){var p=new T.Mesh(new T.CylinderGeometry(0.18,0.18,4.2,12),oro);p.position.set(L,2.1,z);grupo.add(p);});
    var cvb=document.createElement('canvas');cvb.width=512;cvb.height=96;var bx=cvb.getContext('2d');bx.fillStyle='#1a1d13';bx.fillRect(0,0,512,96);bx.fillStyle='#e8c766';bx.font='bold 64px Bebas Neue, DM Sans, sans-serif';bx.textAlign='center';bx.textBaseline='middle';bx.fillText('META',256,52);
    var banF=new T.Mesh(new T.PlaneGeometry(prof+0.8,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(cvb),side:T.DoubleSide}));banF.rotation.y=-Math.PI/2;banF.position.set(L-0.12,4.2,prof/2-LW/2);grupo.add(banF);
    var banB=new T.Mesh(new T.BoxGeometry(0.2,1.05,prof+0.8),mat(0x1a1d13));banB.position.set(L,4.2,prof/2-LW/2);grupo.add(banB);
    // cámara: de frente-costado, alto según cantidad de carriles
    var zc=prof/2-LW/2;cam.position.set(L*0.42,10+n*0.85,zc+16+n*1.45);cam.lookAt(L*0.55,0,zc);
  }
  var orden=[];
  function actualizar(lista){
    var claves=lista.map(function(x){return x.k;}).sort();
    if(claves.join('|')!==orden.join('|')||Object.keys(veh).some(function(k){var x=lista.find(function(y){return y.k===k;});return x&&(x.veh||'auto')!==veh[k].tipo;})){
      Object.keys(veh).forEach(function(k){sc.remove(veh[k].g);});veh={};lab.innerHTML='';etiquetas={};orden=claves;pista(claves.length||1);
      claves.forEach(function(k,i){var x=lista.find(function(y){return y.k===k;});var tipo=x.veh||'auto';var v=hacerVehiculo(tipo,x.color);v.tipo=tipo;v.k=k;v.z=i*LW;v.x=0.9;v.g.position.set(v.x,0,v.z);v.g.traverse(function(o){o.userData.k=k;});sc.add(v.g);veh[k]=v;
        var el=document.createElement('div');el.style.cssText='position:absolute;transform:translate(-50%,-100%);white-space:nowrap;pointer-events:auto;cursor:pointer;font:700 11px DM Sans,system-ui,sans-serif;color:#fff;padding:3px 7px;border-radius:8px;background:rgba(18,20,13,.82);border:1px solid rgba(255,255,255,.14);box-shadow:0 4px 10px rgba(0,0,0,.35)';
        el.onclick=function(){onPick(k);};lab.appendChild(el);etiquetas[k]=el;});
    }
    lista.forEach(function(x){var v=veh[x.k];if(!v)return;v.obj=1+x.pct*(L-2.2);var el=etiquetas[x.k];
      var medalla=x.rank<=3?['#ffd54a','#d9d9d9','#cd8a4a'][x.rank-1]:null;
      el.innerHTML=(medalla?'<span style="display:inline-block;width:15px;height:15px;line-height:15px;text-align:center;border-radius:50%;background:'+medalla+';color:#1a1d13;font-size:10px;margin-right:5px">'+x.rank+'</span>':'<span style="color:rgba(233,228,210,.55);margin-right:4px">#'+x.rank+'</span>')+
        '<span style="color:'+x.color+'">●</span> '+titulo(x.k).split(' ')[0]+' <b style="color:#e8c766">'+x.ent+'/'+x.tot+'</b>';});
  }
  var ray=new T.Raycaster(),ms=new T.Vector2();
  function click(ev){var r=ren.domElement.getBoundingClientRect();ms.x=((ev.clientX-r.left)/r.width)*2-1;ms.y=-((ev.clientY-r.top)/r.height)*2+1;ray.setFromCamera(ms,cam);
    var objs=[];Object.keys(veh).forEach(function(k){objs.push(veh[k].g);});var hit=ray.intersectObjects(objs,true)[0];if(hit&&hit.object.userData.k)onPick(hit.object.userData.k);}
  ren.domElement.addEventListener('click',click);
  var sel=null,raf=0,t0=performance.now(),v3=new T.Vector3();
  function loop(t){raf=requestAnimationFrame(loop);var dt=Math.min(0.05,(t-t0)/1000);t0=t;
    Object.keys(veh).forEach(function(k){var v=veh[k];if(v.obj==null)return;var dx=(v.obj-v.x)*Math.min(1,dt*1.6);v.x+=dx;v.g.position.x=v.x;
      v.ruedas.forEach(function(r){if(v.tipo==='bici')r.rotation.z-=dx/0.36;else r.rotation.z-=dx/0.3;});
      var s=sel===k?1.25:1;v.g.scale.setScalar(v.g.scale.x+(s-v.g.scale.x)*0.2);v.g.position.y=sel===k?0.05+Math.sin(t/180)*0.05:0;
      var el=etiquetas[k];if(el){v3.set(v.x,(v.tipo==='auto'?1.4:2.1)*v.g.scale.x,v.z);v3.project(cam);var W2=ren.domElement.clientWidth,H2=ren.domElement.clientHeight;
        el.style.left=((v3.x+1)/2*W2)+'px';el.style.top=((1-v3.y)/2*H2)+'px';el.style.zIndex=String(1000-Math.round(v3.z*500));el.style.outline=sel===k?'2px solid #e8c766':'none';}});
    ren.render(sc,cam);}
  raf=requestAnimationFrame(loop);
  function resize(){var w=cont.clientWidth,hh=cont.clientHeight;if(!w||!hh)return;ren.setSize(w,hh);cam.aspect=w/hh;cam.updateProjectionMatrix();}
  var ro=window.ResizeObserver?new ResizeObserver(resize):null;if(ro)ro.observe(cont);
  return {actualizar:actualizar,seleccionar:function(k){sel=k;},destroy:function(){cancelAnimationFrame(raf);if(ro)ro.disconnect();ren.domElement.removeEventListener('click',click);try{ren.dispose();}catch(e){}if(ren.domElement.parentNode)ren.domElement.parentNode.removeChild(ren.domElement);lab.innerHTML='';}};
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
    cargarThree().then(function(T){if(!vivo||!refC.current)return;try{E=montar(T,refC.current,refL.current,function(k){setSel(function(s){return s===k?null:k;});});refE.current=E;if(refD.current)E.actualizar(refD.current.lista);if(refS.current)E.seleccionar(refS.current);}catch(e){console.error('[carrera]',e);setErr('3d');}}).catch(function(){setErr('3d');});
    return function(){vivo=false;if(E)E.destroy();refE.current=null;};},[]);
  R.useEffect(function(){refD.current=d;if(refE.current&&d)refE.current.actualizar(d.lista);},[d]);
  R.useEffect(function(){refS.current=sel;if(refE.current)refE.current.seleccionar(sel);},[sel]);
  var lista=(d&&d.lista)||[];var x=sel?lista.find(function(y){return y.k===sel;}):null;
  var totE=lista.reduce(function(a,y){return a+y.ent;},0),totT=lista.reduce(function(a,y){return a+y.tot;},0);
  function onVeh(k,v){setD(function(o){if(!o)return o;return Object.assign({},o,{lista:o.lista.map(function(y){return y.k===k?Object.assign({},y,{veh:v}):y;})});});}
  return h('div',{className:'cc3d-grid',style:{display:'grid',gridTemplateColumns:'minmax(0,1fr) 250px',gap:0}},
    h('div',{className:'cc3d-stage',style:{position:'relative',minHeight:520,height:'100%',minWidth:0,touchAction:'pan-y'}},
      h('div',{ref:refC,style:{position:'absolute',inset:0}}),
      h('div',{ref:refL,style:{position:'absolute',inset:0,pointerEvents:'none',overflow:'hidden'}}),
      !d&&!err&&h('div',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:'rgba(233,228,210,.7)',fontSize:13}},'Preparando la carrera…'),
      d&&!lista.length&&h('div',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:'rgba(233,228,210,.7)',fontSize:13}},'Hoy todavía no hay envíos asignados a mensajeros.'),
      err==='3d'&&h('div',{style:{position:'absolute',left:16,top:12,color:'#ffcf8a',fontSize:12,fontWeight:700}},'Este equipo no pudo mostrar el 3D; la tabla de la derecha sigue en vivo.'),
      h('div',{className:'cc3d-hint',style:{position:'absolute',left:16,bottom:14,fontSize:11.5,fontWeight:700,color:'rgba(233,228,210,.75)',display:'flex',alignItems:'center',gap:6,pointerEvents:'none'}},h('span',{style:{width:8,height:8,borderRadius:'50%',background:'#36ff8f',boxShadow:'0 0 10px #36ff8f'}}),'En vivo · avanzan a la META según el % de envíos del día entregados · toca un vehículo'),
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
