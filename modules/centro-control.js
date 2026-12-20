// Administración → Centro de control (20-12-2026): oficina 3D de los supervisores (tareas programadas que
// preparan informes) + chat con cada uno (función asistente-chat) + informes guardados.
// Solo informan: ninguna acción sobre dinero, envíos o pagos. Tablas: informes_asistente, agentes_instrucciones,
// agentes_chat. Visible para finanzas (Luis, Gerencia, Yohana).
(function(){
var A=window.__app||{};var db=A.db;var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useRef=React.useRef;
var ORO='#e8c766',TXT='#f1ecda',SUAVE='rgba(240,235,218,.78)';
var AG=[
  {k:'manana',n:'Supervisor de la Mañana',corto:'Mañana',hor:'Lun a sáb · 7:17',col:'#f2c14e',rol:'Carga por cliente, entregas, efectividad, atrasados y por cobrar.'},
  {k:'dinero',n:'Vigilante del Dinero',corto:'Dinero',hor:'Todos los días · 22:13',col:'#5fcf92',rol:'Por cobrar sin rendir, cartola, liquidaciones, cuadre de pagos y facturas.'},
  {k:'app',n:'Supervisor de la App',corto:'App',hor:'Todos los días · 21:07',col:'#6fb6ff',rol:'Errores de la app de mensajeros: cámara, fotos, sincronización y versiones.'},
  {k:'clientes',n:'Supervisor de Clientes',corto:'Clientes',hor:'Lunes · 8:23',col:'#c58cff',rol:'Volumen y efectividad por cliente, clientes en riesgo y comunas.'},
  {k:'redes',n:'Creativo de Redes',corto:'Redes',hor:'Lunes · 9:11',col:'#ff8a5c',rol:'Ideas de videos y carruseles narrados por el Pegaso, con datos reales.'}];
var AGK={};AG.forEach(function(a){AGK[a.k]=a;});
var NIV={ok:['Todo en orden','#5fcf92','rgba(95,207,146,.14)'],atencion:['Revisar','#f7dd8c','rgba(247,221,140,.14)'],alerta:['Alerta','#ff7a7a','rgba(255,90,90,.16)']};
var caja={borderRadius:20,background:'radial-gradient(120% 160% at 15% 0%,#3a3f2b 0%,#23271a 50%,#15180f 100%)',border:'1px solid rgba(200,168,75,.35)',boxShadow:'0 18px 38px rgba(20,22,15,.25), inset 0 1px 0 rgba(255,255,255,.07)',color:TXT,padding:'18px 20px'};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function md(t){var L=String(t||'').split('\n'),o=[],enL=false,tabla=[];
  function inl(x){return esc(x).replace(/\*\*(.+?)\*\*/g,'<b style="color:#fff">$1</b>');}
  function cerrarL(){if(enL){o.push('</ul>');enL=false;}}
  function cerrarT(){if(!tabla.length)return;var f=tabla.filter(function(r){return !/^\|?\s*:?-{2,}/.test(r);});
    o.push('<div style="overflow-x:auto;margin:8px 0"><table style="border-collapse:collapse;width:100%;font-size:12.5px">'+f.map(function(r,i){var c=r.replace(/^\||\|$/g,'').split('|');return '<tr>'+c.map(function(x){return (i?'<td':'<th')+' style="padding:6px 9px;border-bottom:1px solid rgba(255,255,255,.08);text-align:left;'+(i?'':'color:#e8c766;font-size:11px;text-transform:uppercase;letter-spacing:.8px')+'">'+inl(x.trim())+(i?'</td>':'</th>');}).join('')+'</tr>';}).join('')+'</table></div>');tabla=[];}
  L.forEach(function(l){var s=l.trim();
    if(/^\|/.test(s)){cerrarL();tabla.push(s);return;}cerrarT();
    if(/^#{1,3}\s/.test(s)){cerrarL();o.push('<div style="font-family:Bebas Neue,sans-serif;font-size:19px;letter-spacing:1px;color:#e8c766;margin:14px 0 6px">'+inl(s.replace(/^#+\s/,''))+'</div>');return;}
    if(/^[-*]\s/.test(s)){if(!enL){o.push('<ul style="margin:4px 0 4px 18px;padding:0;display:grid;gap:4px">');enL=true;}o.push('<li style="line-height:1.45">'+inl(s.slice(2))+'</li>');return;}
    cerrarL();if(s)o.push('<p style="margin:6px 0;line-height:1.5">'+inl(s)+'</p>');});
  cerrarL();cerrarT();return o.join('');}
function fecha(s){try{return new Date(s).toLocaleString('es-CL',{timeZone:'America/Santiago',weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}catch(e){return '';}}
function haceTxt(s){if(!s)return 'sin informes';var m=Math.round((Date.now()-new Date(s).getTime())/60000);if(m<60)return 'hace '+m+' min';var hh=Math.round(m/60);if(hh<48)return 'hace '+hh+' h';return 'hace '+Math.round(hh/24)+' días';}
function cargarThree(){if(window.THREE)return Promise.resolve(window.THREE);return new Promise(function(res,rej){var s=document.createElement('script');s.src='vendor/three-0.149.0.min.js';s.onload=function(){window.THREE?res(window.THREE):rej(new Error('three'));};s.onerror=function(){rej(new Error('three'));};document.head.appendChild(s);});}
function webglOk(){try{var c=document.createElement('canvas');return !!(window.WebGLRenderingContext&&(c.getContext('webgl2')||c.getContext('webgl')));}catch(e){return false;}}

// ---------- Oficina 3D ----------
function Oficina(props){
  var ref=useRef(null),api=useRef(null);var _e=useState(null),err=_e[0],setErr=_e[1];
  useEffect(function(){if(!webglOk()){setErr('Este equipo no soporta 3D.');return;}var vivo=true,fin=null;
    cargarThree().then(function(T){if(!vivo)return;try{fin=montar(T);}catch(e){console.warn('oficina',e);setErr('No se pudo dibujar la oficina.');}}).catch(function(){setErr('No se pudo cargar el motor 3D.');});
    function tex(T,lin,col,nivel){var c=document.createElement('canvas');c.width=512;c.height=300;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,300);g.addColorStop(0,'#0f1a14');g.addColorStop(1,'#060a08');x.fillStyle=g;x.fillRect(0,0,512,300);
      x.fillStyle=col;x.fillRect(0,0,512,10);x.fillStyle='#fff';x.font='bold 38px sans-serif';x.fillText(lin[0],24,62);
      x.fillStyle='rgba(255,255,255,.75)';x.font='26px sans-serif';x.fillText(lin[1],24,108);
      var n=NIV[nivel]||null;if(n){x.fillStyle=n[1];x.beginPath();x.arc(36,168,13,0,7);x.fill();x.font='bold 30px sans-serif';x.fillText(n[0],60,180);}
      x.fillStyle='rgba(255,255,255,.6)';x.font='24px sans-serif';x.fillText(lin[2]||'',24,236);x.fillText(lin[3]||'',24,272);
      for(var i=0;i<6;i++){x.fillStyle='rgba(232,199,102,'+(0.15+0.1*i)+')';x.fillRect(330+i*26,250-(10+((i*37)%60)),18,10+((i*37)%60));}
      var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;}
    function etiqueta(T,txt,col){var c=document.createElement('canvas');c.width=512;c.height=110;var x=c.getContext('2d');
      x.fillStyle='rgba(10,12,8,.82)';x.strokeStyle=col;x.lineWidth=5;var r=40;x.beginPath();x.moveTo(r,6);x.arcTo(506,6,506,104,r);x.arcTo(506,104,6,104,r);x.arcTo(6,104,6,6,r);x.arcTo(6,6,506,6,r);x.fill();x.stroke();
      x.fillStyle='#fff';x.font='bold 46px sans-serif';x.textAlign='center';x.fillText(txt,256,72);
      var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;var s=new T.Sprite(new T.SpriteMaterial({map:t,depthWrite:false}));s.scale.set(2.6,0.56,1);return s;}
    function montar(T){
      var el=ref.current;var W=el.clientWidth,H=el.clientHeight;
      var rd=new T.WebGLRenderer({antialias:true});rd.setPixelRatio(Math.min(1.6,window.devicePixelRatio||1));rd.setSize(W,H);rd.outputEncoding=T.sRGBEncoding;rd.toneMapping=T.ACESFilmicToneMapping;rd.shadowMap.enabled=true;rd.shadowMap.type=T.PCFSoftShadowMap;
      el.appendChild(rd.domElement);rd.domElement.style.display='block';
      var sc=new T.Scene();sc.background=new T.Color('#090b08');sc.fog=new T.Fog('#090b08',22,48);
      var cam=new T.PerspectiveCamera(34,W/H,0.1,200);
      sc.add(new T.HemisphereLight('#fff1d6','#0b0c08',0.55));
      var sol=new T.DirectionalLight('#ffe2b0',1.0);sol.position.set(6,14,8);sol.castShadow=true;sol.shadow.mapSize.set(2048,2048);var s2=sol.shadow.camera;s2.left=-14;s2.right=14;s2.top=14;s2.bottom=-14;sc.add(sol);
      var M=function(o){return new T.MeshStandardMaterial(o);};
      var piso=new T.Mesh(new T.CircleGeometry(16,64),M({color:'#151810',roughness:0.35,metalness:0.4}));piso.rotation.x=-Math.PI/2;piso.receiveShadow=true;sc.add(piso);
      [[7.2,0.06,'#c8a84b'],[9.6,0.03,'#8a7232']].forEach(function(q){var a=new T.Mesh(new T.RingGeometry(q[0],q[0]+q[1]*2,96),new T.MeshBasicMaterial({color:q[2],side:T.DoubleSide}));a.rotation.x=-Math.PI/2;a.position.y=0.01;sc.add(a);});
      // logo central: disco dorado con el pegaso (logo del sistema)
      var tl=new T.TextureLoader();tl.load('logo.jpg',function(t){t.encoding=T.sRGBEncoding;var d=new T.Mesh(new T.CylinderGeometry(1.5,1.5,0.18,48),[M({color:'#c8a84b',metalness:0.9,roughness:0.25}),M({map:t,roughness:0.5}),M({color:'#c8a84b'})]);d.position.set(0,0.1,-1.2);d.castShadow=true;sc.add(d);});
      var puestos=[];var n=AG.length;
      AG.forEach(function(a,i){var ang=-0.8+i*(1.6/(n-1));var R=5.6;var px=Math.sin(ang)*R,pz=Math.cos(ang)*R-4.2;
        var g=new T.Group();g.position.set(px,0,pz);g.rotation.y=ang;sc.add(g);
        var mesa=new T.Mesh(new T.BoxGeometry(2.4,0.1,1.1),M({color:'#f3efe4',roughness:0.25,metalness:0.1}));mesa.position.set(0,0.95,0.2);mesa.castShadow=true;mesa.receiveShadow=true;g.add(mesa);
        [[-1.1,-0.4],[1.1,-0.4],[-1.1,0.7],[1.1,0.7]].forEach(function(p){var pata=new T.Mesh(new T.CylinderGeometry(0.035,0.035,0.92,10),M({color:'#9aa0a6',metalness:0.9,roughness:0.3}));pata.position.set(p[0],0.47,p[1]-0.1+0.2);g.add(pata);});
        var pant=new T.Mesh(new T.PlaneGeometry(1.5,0.88),new T.MeshBasicMaterial({map:tex(T,[a.corto,'Cargando…','',''],a.col,null)}));pant.position.set(0,1.62,-0.2);g.add(pant);
        var marco=new T.Mesh(new T.BoxGeometry(1.6,0.98,0.05),M({color:'#1b1d18',metalness:0.6,roughness:0.3}));marco.position.set(0,1.62,-0.23);g.add(marco);
        var pie=new T.Mesh(new T.CylinderGeometry(0.04,0.04,0.55,8),M({color:'#555',metalness:0.8}));pie.position.set(0,1.2,-0.25);g.add(pie);
        // supervisor (robot dorado)
        var cuerpo=new T.Group();cuerpo.position.set(0,0,1.15);g.add(cuerpo);
        var silla=new T.Mesh(new T.BoxGeometry(0.75,0.1,0.7),M({color:'#2b2e20',roughness:0.6}));silla.position.set(0,0.55,0.05);cuerpo.add(silla);
        var resp=new T.Mesh(new T.BoxGeometry(0.75,0.85,0.1),M({color:'#2b2e20',roughness:0.6}));resp.position.set(0,1.0,0.4);cuerpo.add(resp);
        var torso=new T.Mesh(new T.CapsuleGeometry?new T.CapsuleGeometry(0.28,0.42,6,14):new T.CylinderGeometry(0.28,0.3,0.7,16),M({color:'#c8a84b',metalness:0.85,roughness:0.28}));torso.position.set(0,1.05,0.1);torso.castShadow=true;cuerpo.add(torso);
        var cabeza=new T.Group();cabeza.position.set(0,1.62,0.08);cuerpo.add(cabeza);
        var crane=new T.Mesh(new T.SphereGeometry(0.27,24,18),M({color:'#3A3D2E',metalness:0.7,roughness:0.3}));crane.castShadow=true;cabeza.add(crane);
        var visorM=new T.MeshStandardMaterial({color:a.col,emissive:new T.Color(a.col),emissiveIntensity:1.4,roughness:0.2});
        var visor=new T.Mesh(new T.BoxGeometry(0.36,0.09,0.06),visorM);visor.position.set(0,0.02,-0.25);cabeza.add(visor);
        var antena=new T.Mesh(new T.SphereGeometry(0.05,10,8),visorM);antena.position.set(0,0.36,0);cabeza.add(antena);
        var palo=new T.Mesh(new T.CylinderGeometry(0.012,0.012,0.12,6),M({color:'#c8a84b',metalness:0.9}));palo.position.set(0,0.3,0);cabeza.add(palo);
        [-1,1].forEach(function(sg){var br=new T.Mesh(new T.CylinderGeometry(0.06,0.06,0.5,10),M({color:'#c8a84b',metalness:0.85,roughness:0.3}));br.position.set(sg*0.33,1.05,-0.12);br.rotation.x=1.1;cuerpo.add(br);});
        var anillo=new T.Mesh(new T.TorusGeometry(0.75,0.04,10,48),new T.MeshBasicMaterial({color:a.col}));anillo.rotation.x=Math.PI/2;anillo.position.set(0,0.04,1.2);g.add(anillo);
        var luz=new T.PointLight(a.col,0.9,4.2);luz.position.set(0,2.0,0.6);g.add(luz);
        var et=etiqueta(T,a.corto,a.col);et.position.set(0,2.55,-0.25);g.add(et);
        var hit=new T.Mesh(new T.BoxGeometry(2.6,3,2.6),new T.MeshBasicMaterial({visible:false}));hit.position.set(0,1.5,0.6);hit.userData.k=a.k;g.add(hit);
        puestos.push({a:a,g:g,pant:pant,cabeza:cabeza,anillo:anillo,luz:luz,visorM:visorM,hit:hit,fase:i*1.3,trab:false});});
      var rotY=0,dist=14.5,alt=6.2,arr=null;
      function cam0(){cam.position.set(Math.sin(rotY)*dist,alt,Math.cos(rotY)*dist);cam.lookAt(0,1.3,-2.6);}cam0();
      var dom=rd.domElement;dom.style.cursor='grab';
      var ray=new T.Raycaster(),m2=new T.Vector2(),movido=0;
      function down(e){arr={x:e.clientX,r:rotY};movido=0;dom.style.cursor='grabbing';}
      function move(e){if(!arr){var r0=dom.getBoundingClientRect();m2.x=((e.clientX-r0.left)/r0.width)*2-1;m2.y=-((e.clientY-r0.top)/r0.height)*2+1;ray.setFromCamera(m2,cam);var it=ray.intersectObjects(puestos.map(function(p){return p.hit;}));dom.style.cursor=it.length?'pointer':'grab';return;}var dx=e.clientX-arr.x;movido=Math.abs(dx);rotY=Math.max(-0.9,Math.min(0.9,arr.r-dx*0.005));cam0();}
      function up(e){var era=arr;arr=null;dom.style.cursor='grab';if(era&&movido<5){var r0=dom.getBoundingClientRect();m2.x=((e.clientX-r0.left)/r0.width)*2-1;m2.y=-((e.clientY-r0.top)/r0.height)*2+1;ray.setFromCamera(m2,cam);var it=ray.intersectObjects(puestos.map(function(p){return p.hit;}));if(it.length&&props.onSel)props.onSel(it[0].object.userData.k);}}
      function wheel(e){e.preventDefault();dist=Math.max(10,Math.min(22,dist+e.deltaY*0.01));alt=dist*0.46;cam0();}
      dom.addEventListener('pointerdown',down);window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);dom.addEventListener('wheel',wheel,{passive:false});
      var raf,t0=performance.now();
      function loop(){raf=requestAnimationFrame(loop);var t=(performance.now()-t0)/1000;
        puestos.forEach(function(p){var sel=props.selRef.current===p.a.k;p.cabeza.position.y=1.62+Math.sin(t*1.6+p.fase)*0.03;p.cabeza.rotation.y=Math.sin(t*0.5+p.fase)*0.35+(p.trab?Math.sin(t*9)*0.08:0);
          p.anillo.rotation.z=t*(p.trab?3:0.6);var s=sel?1.25+Math.sin(t*4)*0.06:1;p.anillo.scale.set(s,s,s);p.luz.intensity=(sel?1.8:0.9)+(p.trab?Math.sin(t*12)*0.5:0);p.visorM.emissiveIntensity=1.2+Math.sin(t*3+p.fase)*0.4+(p.trab?0.8:0);});
        rd.render(sc,cam);}
      loop();
      function resize(){var w=el.clientWidth,hh=el.clientHeight;if(!w||!hh)return;rd.setSize(w,hh);cam.aspect=w/hh;cam.updateProjectionMatrix();}
      var ro=window.ResizeObserver?new ResizeObserver(resize):null;if(ro)ro.observe(el);
      api.current={pantalla:function(k,lin,nivel){var p=puestos.filter(function(x){return x.a.k===k;})[0];if(!p)return;var old=p.pant.material.map;p.pant.material.map=tex(T,lin,p.a.col,nivel);p.pant.material.needsUpdate=true;if(old)old.dispose();},
        trabajando:function(k,v){puestos.forEach(function(p){if(p.a.k===k)p.trab=v;});}};
      if(props.onListo)props.onListo(api.current);
      return function(){cancelAnimationFrame(raf);if(ro)ro.disconnect();dom.removeEventListener('pointerdown',down);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);dom.removeEventListener('wheel',wheel);rd.dispose();try{el.removeChild(dom);}catch(e){}};}
    return function(){vivo=false;if(fin)fin();};},[]);
  return h('div',{style:{position:'relative',height:props.alto||460,borderRadius:18,overflow:'hidden',border:'1px solid rgba(200,168,75,.35)',background:'#090b08'}},
    h('div',{ref:ref,style:{position:'absolute',inset:0}}),
    err&&h('div',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:SUAVE,fontWeight:700}},err),
    h('div',{style:{position:'absolute',left:14,bottom:10,fontSize:11.5,color:'rgba(240,235,218,.6)',fontWeight:700,pointerEvents:'none'}},'Arrastra para girar · rueda para acercar · toca un supervisor para hablar con él'));
}

// ---------- Chat ----------
function Chat(props){var ag=props.ag;
  var _m=useState(null),msgs=_m[0],setMsgs=_m[1];var _t=useState(''),txt=_t[0],setTxt=_t[1];var _b=useState(false),busy=_b[0],setBusy=_b[1];
  var _ta=useState(null),tareas=_ta[0],setTareas=_ta[1];var fin=useRef(null);
  function cargar(){db.from('agentes_chat').select('rol,texto,usuario,created_at').eq('agente',ag.k).order('created_at',{ascending:false}).limit(30).then(function(r){setMsgs((r.data||[]).reverse());});
    db.from('agentes_instrucciones').select('id,texto,creado_por,created_at').eq('agente',ag.k).eq('activa',true).order('id').then(function(r){setTareas(r.data||[]);});}
  useEffect(function(){setMsgs(null);cargar();},[ag.k]);
  useEffect(function(){if(fin.current)fin.current.scrollTop=fin.current.scrollHeight;},[msgs,busy]);
  async function enviar(t){var m=(t||txt).trim();if(!m||busy)return;setTxt('');setBusy(true);props.onTrab&&props.onTrab(true);
    setMsgs(function(L){return (L||[]).concat([{rol:'user',texto:m,created_at:new Date().toISOString()}]);});
    try{var r=await db.functions.invoke('asistente-chat',{body:{agente:ag.k,mensaje:m}});
      var d=r.data||{};if(r.error||d.error)throw new Error(d.error||(r.error&&r.error.message)||'error');
      setMsgs(function(L){return (L||[]).concat([{rol:'assistant',texto:d.respuesta,created_at:new Date().toISOString()}]);});cargar();}
    catch(e){setMsgs(function(L){return (L||[]).concat([{rol:'assistant',texto:'No pude responder ahora ('+String(e.message||e).slice(0,120)+'). Intenta de nuevo.',created_at:new Date().toISOString()}]);});}
    setBusy(false);props.onTrab&&props.onTrab(false);}
  async function quitar(t){var r=await db.from('agentes_instrucciones').update({activa:false,quitada_at:new Date().toISOString()}).eq('id',t.id);if(r.error){props.toast&&props.toast('No se pudo quitar');return;}props.toast&&props.toast('Tarea quitada');cargar();}
  var sug=['¿Qué es lo más urgente hoy?','Resúmeme tu último informe','Agrega una tarea: …','¿Qué tareas extra tienes?'];
  return h('div',{style:{display:'grid',gap:10}},
    h('div',{style:{display:'flex',alignItems:'center',gap:12}},
      h('div',{style:{width:44,height:44,borderRadius:14,background:'radial-gradient(circle at 35% 30%,'+ag.col+',#2b2e20)',boxShadow:'0 4px 0 #6d531a, 0 0 18px '+ag.col+'66',flexShrink:0}}),
      h('div',{style:{minWidth:0}},h('div',{style:{fontFamily:'Bebas Neue,sans-serif',fontSize:24,letterSpacing:1.2,color:'#fff',lineHeight:1}},ag.n),
        h('div',{style:{fontSize:12,color:SUAVE,marginTop:3}},ag.rol+' · '+ag.hor))),
    tareas&&tareas.length?h('div',{style:{padding:'8px 10px',borderRadius:12,background:'rgba(232,199,102,.08)',border:'1px dashed rgba(232,199,102,.35)'}},
      h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1.2,color:ORO,textTransform:'uppercase',marginBottom:4}},'Tareas extra que revisa en cada informe'),
      tareas.map(function(t){return h('div',{key:t.id,style:{display:'flex',gap:8,alignItems:'center',fontSize:12.5,padding:'3px 0'}},h('span',{style:{color:ORO,fontWeight:900}},'#'+t.id),h('span',{style:{flex:1}},t.texto),h('button',{onClick:function(){quitar(t);},style:{border:'1px solid rgba(255,120,120,.5)',background:'transparent',color:'#ff9a9a',borderRadius:7,fontSize:11,fontWeight:800,padding:'2px 8px',cursor:'pointer',fontFamily:'inherit'}},'Quitar'));})):null,
    h('div',{ref:fin,style:{height:330,overflowY:'auto',display:'flex',flexDirection:'column',gap:8,padding:'10px 4px'}},
      msgs===null?h('div',{style:{color:SUAVE}},'Cargando…'):!msgs.length?h('div',{style:{color:SUAVE,fontSize:13,lineHeight:1.5}},'Pregúntale lo que necesites saber de su área, o pídele que revise algo nuevo en cada informe. Solo consulta datos: no mueve dinero ni cambia envíos.'):
      msgs.map(function(m,i){var yo=m.rol==='user';return h('div',{key:i,style:{alignSelf:yo?'flex-end':'flex-start',maxWidth:'88%',padding:'9px 12px',borderRadius:14,fontSize:13.5,lineHeight:1.45,
        background:yo?'linear-gradient(180deg,#f7dd8c,#d9b553)':'rgba(255,255,255,.06)',color:yo?'#1a1d13':TXT,border:yo?'none':'1px solid rgba(255,255,255,.08)'}},
        yo?m.texto:h('div',{dangerouslySetInnerHTML:{__html:md(m.texto)}}));}),
      busy&&h('div',{style:{alignSelf:'flex-start',fontSize:12.5,color:ag.col,fontWeight:800}},ag.corto+' está revisando los datos…')),
    h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},sug.map(function(s){return h('button',{key:s,onClick:function(){if(/…$/.test(s))setTxt(s.replace('…',''));else enviar(s);},style:{fontSize:11.5,fontWeight:800,padding:'5px 10px',borderRadius:999,border:'1px solid rgba(232,199,102,.4)',background:'rgba(255,255,255,.04)',color:TXT,cursor:'pointer',fontFamily:'inherit'}},s);})),
    h('div',{style:{display:'flex',gap:8}},
      h('textarea',{value:txt,rows:2,placeholder:'Escríbele a '+ag.corto+'…',onChange:function(e){setTxt(e.target.value);},onKeyDown:function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();enviar();}},
        style:{flex:1,resize:'none',borderRadius:12,border:'1px solid rgba(232,199,102,.45)',background:'rgba(255,255,255,.96)',color:'#1a1d13',padding:'10px 12px',fontSize:13.5,fontFamily:'inherit',outline:'none'}}),
      h('button',{onClick:function(){enviar();},disabled:busy||!txt.trim(),style:{padding:'0 18px',borderRadius:12,border:'none',fontWeight:900,fontSize:13.5,cursor:busy?'wait':'pointer',background:'linear-gradient(180deg,#f7dd8c,#c9a443)',color:'#1a1d13',opacity:busy||!txt.trim()?0.55:1,fontFamily:'inherit'}},'Enviar')));
}

function CentroControl(props){
  var _t=useState('todos'),tipo=_t[0],setTipo=_t[1];
  var _l=useState(null),lista=_l[0],setLista=_l[1];
  var _u=useState({}),ult=_u[0],setUlt=_u[1];
  var _a=useState(null),abierto=_a[0],setAbierto=_a[1];
  var _s=useState('manana'),sel=_s[0],setSel=_s[1];var selRef=useRef('manana');selRef.current=sel;
  var ofi=useRef(null);
  function cargar(){var q=db.from('informes_asistente').select('*').order('created_at',{ascending:false}).limit(60);if(tipo!=='todos')q=q.eq('tipo',tipo);
    q.then(function(r){if(r.error){props.toast&&props.toast('No se pudo cargar: '+r.error.message);setLista([]);return;}setLista(r.data||[]);});
    db.from('informes_asistente').select('tipo,titulo,nivel,created_at,leido').order('created_at',{ascending:false}).limit(80).then(function(r){var o={};(r.data||[]).forEach(function(x){if(!o[x.tipo])o[x.tipo]=Object.assign({sinLeer:0},x);if(!x.leido)o[x.tipo].sinLeer=(o[x.tipo].sinLeer||0)+1;});setUlt(o);});}
  useEffect(cargar,[tipo]);
  useEffect(function(){if(!ofi.current)return;AG.forEach(function(a){var u=ult[a.k];ofi.current.pantalla(a.k,[a.corto,u?haceTxt(u.created_at):'Sin informes',u?String(u.titulo).slice(0,30):'Próximo: '+a.hor,u&&u.sinLeer?u.sinLeer+' sin leer':''],u?u.nivel:null);});},[ult,ofi.current]);
  function marcarLeido(x){if(x.leido)return;db.from('informes_asistente').update({leido:true}).eq('id',x.id).then(function(){setLista(function(L){return (L||[]).map(function(y){return y.id===x.id?Object.assign({},y,{leido:true}):y;});});});}
  var sinLeer=(lista||[]).filter(function(x){return !x.leido;}).length;
  var TIPOS=[['todos','Todos']].concat(AG.map(function(a){return [a.k,a.n];}));
  return h('div',{style:{maxWidth:1280,margin:'0 auto',display:'grid',gap:14}},
    h('div',{style:caja},
      h('div',{style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',marginBottom:14}},
        h('div',null,h('div',{style:{fontFamily:'Bebas Neue,sans-serif',fontSize:32,letterSpacing:2,color:ORO,lineHeight:1}},'Centro de control'),
          h('div',{style:{fontSize:13,color:SUAVE,marginTop:4}},'Tus supervisores revisan el sistema en horarios fijos y te dejan su informe. Puedes hablar con cada uno y pedirle que revise algo nuevo. Solo informan: no mueven dinero ni cambian datos.')),
        h('button',{onClick:cargar,style:{marginLeft:'auto',padding:'7px 12px',borderRadius:10,border:'1px solid rgba(232,199,102,.5)',background:'transparent',color:ORO,fontWeight:800,cursor:'pointer',fontFamily:'inherit'}},'Actualizar')),
      h('style',null,'.cc-grid{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(320px,1fr);gap:16px}@media(max-width:980px){.cc-grid{grid-template-columns:1fr}}'),h('div',{className:'cc-grid'},
        h(Oficina,{alto:520,selRef:selRef,onSel:function(k){setSel(k);},onListo:function(api){ofi.current=api;setUlt(function(u){return Object.assign({},u);});}}),
        h('div',{style:{background:'rgba(0,0,0,.25)',borderRadius:18,padding:14,border:'1px solid rgba(255,255,255,.06)'}},
          h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginBottom:12}},AG.map(function(a){var on=sel===a.k;var u=ult[a.k];return h('button',{key:a.k,onClick:function(){setSel(a.k);},style:{padding:'6px 10px',borderRadius:10,fontSize:12,fontWeight:800,cursor:'pointer',fontFamily:'inherit',border:'1px solid '+(on?a.col:'rgba(232,199,102,.3)'),background:on?a.col:'rgba(255,255,255,.04)',color:on?'#1a1d13':TXT}},a.corto,u&&u.sinLeer?h('span',{style:{marginLeft:6,fontSize:10.5,background:on?'#1a1d13':a.col,color:on?a.col:'#1a1d13',borderRadius:999,padding:'0 6px'}},u.sinLeer):null);})),
          h(Chat,{key:sel,ag:AGK[sel],toast:props.toast,onTrab:function(v){ofi.current&&ofi.current.trabajando(sel,v);}})))),
    h('div',{style:caja},
      h('div',{style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}},
        h('div',{style:{fontFamily:'Bebas Neue,sans-serif',fontSize:24,letterSpacing:1.5,color:'#fff'}},'Informes'),
        h('div',{style:{marginLeft:'auto',fontSize:13,fontWeight:900,color:sinLeer?'#f7dd8c':'#5fcf92'}},sinLeer?sinLeer+' sin leer':'Todo leído')),
      h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:12}},TIPOS.map(function(x){var on=tipo===x[0];return h('button',{key:x[0],onClick:function(){setAbierto(null);setTipo(x[0]);},style:{padding:'8px 13px',borderRadius:10,fontSize:12.5,fontWeight:800,cursor:'pointer',fontFamily:'inherit',border:'1px solid '+(on?'#c9a443':'rgba(232,199,102,.35)'),background:on?'linear-gradient(180deg,#f7dd8c,#c9a443)':'rgba(255,255,255,.05)',color:on?'#1a1d13':TXT}},x[1]);}))),
    lista===null?h('div',{className:'empty-state'},'Cargando…'):
    !lista.length?h('div',{style:Object.assign({},caja,{textAlign:'center',color:SUAVE,fontWeight:700})},'Todavía no hay informes. El primero llega en su próximo horario.'):
    lista.map(function(x){var n=NIV[x.nivel]||NIV.ok;var ab=abierto===x.id;var ag=AGK[x.tipo]||{n:x.tipo,col:ORO};
      return h('div',{key:x.id,style:Object.assign({},caja,{padding:'14px 18px',borderLeft:'5px solid '+n[1]})},
        h('div',{onClick:function(){setAbierto(ab?null:x.id);marcarLeido(x);},style:{display:'flex',alignItems:'center',gap:10,cursor:'pointer',flexWrap:'wrap'}},
          !x.leido&&h('span',{style:{width:9,height:9,borderRadius:'50%',background:'#f7dd8c',flexShrink:0}}),
          h('div',{style:{flex:1,minWidth:200}},
            h('div',{style:{fontSize:11,fontWeight:900,letterSpacing:1.2,textTransform:'uppercase',color:ag.col}},ag.n+' · '+fecha(x.created_at)),
            h('div',{style:{fontSize:16.5,fontWeight:800,color:'#fff',marginTop:3}},x.titulo),
            x.resumen&&h('div',{style:{fontSize:13,color:SUAVE,marginTop:3,lineHeight:1.4}},x.resumen)),
          h('span',{style:{fontSize:11.5,fontWeight:900,padding:'4px 10px',borderRadius:999,color:n[1],background:n[2],border:'1px solid '+n[1]}},n[0]),
          h('span',{style:{fontSize:12,color:ORO,fontWeight:800}},ab?'Ocultar':'Ver')),
        ab&&h('div',{style:{marginTop:12,paddingTop:12,borderTop:'1px solid rgba(255,255,255,.08)',fontSize:13.5},dangerouslySetInnerHTML:{__html:md(x.contenido)}}));}));
}
window.CentroControl=CentroControl;
})();
