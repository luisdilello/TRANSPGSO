// Plan de salida (10-12-2026).
// Planificación diaria de rutas: lo que hay para salir por comuna (en bodega + reprogramados + por fecha
// que ya vence) y los mensajeros disponibles con su capacidad, efectividad y las comunas que conocen.
// Se asigna arrastrando un mensajero a una comuna (o tocando uno y luego el otro). El plan queda en la
// tabla plan_salida (por fecha y mensajero) y se ve en vivo en todos los computadores.
// Ayudas: pasos guiados, avisos (comunas sin cubrir, sobrecarga, sectores lejanos, sin experiencia),
// sugerencia automática, copiar el plan anterior, texto para WhatsApp y PDF del plan.
(function(){
if(window.PlanSalida)return;
var R=React,h=R.createElement,useState=R.useState,useEffect=R.useEffect,useRef=R.useRef,useMemo=R.useMemo;
var K={bg:'#14170f',bg2:'#1f2318',oro:'#e8c766',oro2:'#c8a84b',txt:'#f1ecda',sub:'rgba(233,228,210,.66)',verde:'#5fd08a',rojo:'#ff8a7a',ambar:'#f5c25a',azul:'#6fb6ff',lila:'#c88bff',linea:'rgba(200,168,75,.28)'};
var CAP_DEF=60;
function hoyCL(){return new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function norm(n){return String(n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();}
function tit(n){return String(n||'').toLowerCase().replace(/(^|\s)\S/g,function(c){return c.toUpperCase();});}
function sinTilde(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'');}
function sector(c){if(window.__sectorComuna)return window.__sectorComuna(c);return {orden:999,sector:'Otras',ruta:''};}
function ini(n){var p=tit(n).split(' ').filter(Boolean);return ((p[0]||'')[0]||'')+((p[1]||'')[0]||'');}
function colorDe(n){var x=0;for(var i=0;i<n.length;i++)x=(x*31+n.charCodeAt(i))%360;return 'hsl('+x+',55%,55%)';}
function fLarga(f){try{return new Date(f+'T12:00:00').toLocaleDateString('es-CL',{weekday:'long',day:'2-digit',month:'2-digit'});}catch(e){return f;}}
var SEC_COL={'Poniente':'#4fb3a9','Norte':'#6f8cff','Centro':'#e8c766','Oriente':'#c88bff','Sur-oriente':'#ff9f6b','Sur':'#7fd37a','Otras':'#9aa0a6'};

function PlanSalida(props){
  var A=window.__app||{},db=A.db,toast=props.toast||function(){};
  var quien=((A.perfil||{}).nombre)||'Sistema';
  var _f=useState(hoyCL()),fecha=_f[0],setFecha=_f[1];
  var _d=useState(null),datos=_d[0],setDatos=_d[1];
  var _p=useState({}),plan=_p[0],setPlan=_p[1];
  var _c=useState(true),cargando=_c[0],setCargando=_c[1];
  var _sc=useState(''),selCom=_sc[0],setSelCom=_sc[1];
  var _sm=useState(''),selMen=_sm[0],setSelMen=_sm[1];
  var _fm=useState('disp'),filMen=_fm[0],setFilMen=_fm[1];
  var _bq=useState(''),busq=_bq[0],setBusq=_bq[1];
  var _bc=useState(''),busqC=_bc[0],setBusqC=_bc[1];
  var _pf=useState(true),conFecha=_pf[0],setConFecha=_pf[1];
  var _vc=useState('sector'),vistaC=_vc[0],setVistaC=_vc[1];
  var _ed=useState(null),editCant=_ed[0],setEditCant=_ed[1];
  var _ay=useState(true),verAyuda=_ay[0],setVerAyuda=_ay[1];
  var _hv=useState(''),hover=_hv[0],setHover=_hv[1];
  var _dg=useState(''),dragOver=_dg[0],setDragOver=_dg[1];
  var _hr=useState(''),hora=_hr[0],setHora=_hr[1];
  var pendGuardar=useRef({}),planRef=useRef(plan);planRef.current=plan;
  var _fj=useState({}),fijas=_fj[0],setFijas=_fj[1];var autoRef=useRef({});var _ex=useState(true),verExc=_ex[0],setVerExc=_ex[1];
  // 10-12-2026: panel de mensajeros fijo a la vista (sticky no funciona dentro del contenedor con scroll
  // de la app) y desplazamiento automático al arrastrar cerca del borde de la pantalla.
  var rootRef=useRef(null),sideRef=useRef(null);var _sp=useState(null),sidePos=_sp[0],setSidePos=_sp[1];
  useEffect(function(){var raf=0;
    function medir(){raf=0;var el=sideRef.current;if(!el||window.innerWidth<=1100){setSidePos(null);return;}var r=el.getBoundingClientRect();var top=Math.max(10,r.top);var bottom=Math.min(window.innerHeight-10,r.bottom);
      setSidePos(function(p){var n={top:top,left:r.left,width:r.width,height:Math.max(260,Math.min(window.innerHeight-20,bottom-top))};return p&&p.top===n.top&&p.left===n.left&&p.width===n.width&&p.height===n.height?p:n;});}
    function pedir(){if(!raf)raf=requestAnimationFrame(medir);}
    window.addEventListener('scroll',pedir,true);window.addEventListener('resize',pedir);var iv=setInterval(pedir,800);pedir();
    return function(){window.removeEventListener('scroll',pedir,true);window.removeEventListener('resize',pedir);clearInterval(iv);if(raf)cancelAnimationFrame(raf);};},[]);
  useEffect(function(){
    function scroller(){var el=rootRef.current&&rootRef.current.parentElement;while(el&&el!==document.body){var st=getComputedStyle(el);if(/(auto|scroll)/.test(st.overflowY)&&el.scrollHeight>el.clientHeight+5)return el;el=el.parentElement;}return document.scrollingElement||document.documentElement;}
    function onOver(e){var y=e.clientY,H=window.innerHeight,z=110,v=0;if(y<z)v=-Math.ceil((z-y)/4);else if(y>H-z)v=Math.ceil((y-(H-z))/4);if(v){var sc=scroller();sc.scrollTop+=v;}}
    document.addEventListener('dragover',onOver);return function(){document.removeEventListener('dragover',onOver);};},[]);

  function cargar(silencio){
    if(!silencio)setCargando(true);
    Promise.all([db.rpc('plan_salida_datos',{p_fecha:fecha}),db.from('plan_salida').select('*').eq('fecha',fecha),db.from('plan_rutas_fijas').select('*')]).then(function(r){
      if(r[0].error){toast('No se pudo cargar: '+r[0].error.message);setCargando(false);return;}
      var fj={};((r[2]&&r[2].data)||[]).forEach(function(x){fj[norm(x.mensajero)]={comunas:x.comunas||[],dias:x.dias||[1,2,3,4,5,6]};});setFijas(fj);
      if(!((r[1]&&r[1].data)||[]).length&&fecha>=hoyCL()&&!autoRef.current[fecha]&&Object.keys(fj).length){autoRef.current[fecha]=1;setTimeout(function(){aplicarFijasCon(r[0].data,fj,{},true);},0);}
      setDatos(r[0].data);var p={};((r[1]&&r[1].data)||[]).forEach(function(x){p[norm(x.mensajero)]={asign:Array.isArray(x.asign)?x.asign:[],nota:x.nota||'',hora_salida:x.hora_salida||'',confirmado:!!x.confirmado,disponible:x.disponible!==false};});
      // no pisar lo que se está guardando
      Object.keys(pendGuardar.current).forEach(function(m){if(planRef.current[m])p[m]=planRef.current[m];});
      setPlan(p);setCargando(false);setHora(new Date().toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit',hour12:false}));
    },function(e){toast('Error: '+(e&&e.message));setCargando(false);});
  }
  useEffect(function(){cargar();var iv=setInterval(function(){if(!document.hidden)cargar(true);},90000);
    var ch=null;try{ch=db.channel('plan-salida-'+fecha).on('postgres_changes',{event:'*',schema:'public',table:'plan_salida',filter:'fecha=eq.'+fecha},function(){cargar(true);}).subscribe();}catch(e){}
    return function(){clearInterval(iv);try{if(ch)db.removeChannel(ch);}catch(e){}};},[fecha]);

  // ── guardar (por mensajero, con espera corta) ──
  function guardar(m,reg){
    clearTimeout(pendGuardar.current[m]);
    pendGuardar.current[m]=setTimeout(function(){delete pendGuardar.current[m];
      var vacio=(!reg||(!reg.asign.length&&reg.disponible!==false&&!reg.nota&&!reg.hora_salida&&!reg.confirmado));
      var q=vacio?db.from('plan_salida').delete().eq('fecha',fecha).eq('mensajero',m)
        :db.from('plan_salida').upsert({fecha:fecha,mensajero:m,asign:reg.asign,nota:reg.nota||null,hora_salida:reg.hora_salida||null,confirmado:!!reg.confirmado,disponible:reg.disponible!==false,updated_by:quien,updated_at:new Date().toISOString()},{onConflict:'fecha,mensajero'});
      q.then(function(r){if(r&&r.error)toast('No se guardó el plan de '+tit(m)+': '+r.error.message);});
    },500);
  }
  function cambiar(m,fn){setPlan(function(p){var n=Object.assign({},p);var reg=Object.assign({asign:[],nota:'',hora_salida:'',confirmado:false,disponible:true},n[m]||{});reg.asign=reg.asign.slice();fn(reg);n[m]=reg;guardar(m,reg);return n;});}
  function asignar(m,c,cant){m=norm(m);if(!m||!c)return;
    var reg=plan[m];if(reg&&reg.disponible===false){toast(tit(m)+' está marcado como no disponible hoy.');return;}
    cambiar(m,function(r){if(r.asign.some(function(a){return a.c===c;}))return;r.asign.push({c:c,cant:cant==null?null:cant});});}
  function quitar(m,c){cambiar(m,function(r){r.asign=r.asign.filter(function(a){return a.c!==c;});});}
  function setCant(m,c,v){cambiar(m,function(r){r.asign=r.asign.map(function(a){return a.c===c?{c:c,cant:v}:a;});});}
  // ── rutas fijas (10-12-2026): cada mensajero fijo sale con sus comunas de siempre; el día solo se ajustan excepciones ──
  function claveComuna(D,c){var b=sinTilde(String(c||'')).toUpperCase().trim();var L=(D&&D.comunas)||[];for(var i=0;i<L.length;i++){if(sinTilde(L[i].comuna)===b)return L[i].comuna;}return String(c||'').toUpperCase().trim();}
  function aplicarFijasCon(D,fj,pl,auto){var dia=new Date(fecha+'T12:00:00').getDay()||7;var act={};((D&&D.mensajeros)||[]).forEach(function(m){act[norm(m.nombre)]=1;});var n=0,men=0;
    Object.keys(fj).forEach(function(m){if(!act[m])return;var f=fj[m];if((f.dias||[]).indexOf(dia)<0)return;var reg=pl[m];if(reg&&reg.disponible===false)return;
      var nuevas=(f.comunas||[]).map(function(c){return claveComuna(D,c);}).filter(function(c){return !(reg&&(reg.asign||[]).some(function(a){return a.c===c;}));});
      if(!nuevas.length)return;men++;n+=nuevas.length;cambiar(m,function(r){nuevas.forEach(function(c){if(!r.asign.some(function(a){return a.c===c;}))r.asign.push({c:c,cant:null});});});});
    if(n)toast((auto?'Rutas fijas cargadas solas: ':'Rutas fijas aplicadas: ')+men+' mensajeros. Solo ajusta lo que cambie hoy.');else if(!auto)toast('Las rutas fijas ya estaban aplicadas.');}
  function aplicarFijas(){aplicarFijasCon(datos,fijas,plan,false);}
  function esFija(m,c){var f=fijas[m];if(!f)return false;var b=sinTilde(c);return (f.comunas||[]).some(function(x){return sinTilde(String(x).toUpperCase())===b;});}
  function fijar(m){var reg=plan[m];var cs=((reg&&reg.asign)||[]).map(function(a){return a.c;});if(!cs.length){toast('Primero asígnale comunas.');return;}var dias=(fijas[m]&&fijas[m].dias)||[1,2,3,4,5,6];
    db.from('plan_rutas_fijas').upsert({mensajero:m,comunas:cs,dias:dias,updated_by:quien,updated_at:new Date().toISOString()},{onConflict:'mensajero'}).then(function(r){if(r.error){toast('No se guardó la ruta fija: '+r.error.message);return;}
      setFijas(function(f){var n=Object.assign({},f);n[m]={comunas:cs,dias:dias};return n;});toast('Ruta fija de '+tit(m)+': '+cs.map(tit).join(', ')+'. Se cargará sola cada día.');});}
  function quitarFija(m){db.from('plan_rutas_fijas').delete().eq('mensajero',m).then(function(r){if(r.error){toast('Error: '+r.error.message);return;}setFijas(function(f){var n=Object.assign({},f);delete n[m];return n;});toast(tit(m)+' ya no tiene ruta fija.');});}
  function diasFija(m,d){var f=fijas[m];if(!f)return;var ds=(f.dias||[]).slice();var i=ds.indexOf(d);if(i>=0)ds.splice(i,1);else ds.push(d);ds.sort();
    db.from('plan_rutas_fijas').update({dias:ds,updated_by:quien,updated_at:new Date().toISOString()}).eq('mensajero',m).then(function(r){if(r.error){toast('Error: '+r.error.message);return;}setFijas(function(x){var n=Object.assign({},x);n[m]=Object.assign({},f,{dias:ds});return n;});});}
  function fijarTodos(){var L=Object.keys(plan).filter(function(m){return (plan[m].asign||[]).length;});if(!L.length){toast('No hay asignaciones para guardar.');return;}
    if(!window.__psFijT){window.__psFijT=1;toast('Toca otra vez para guardar el plan de hoy como rutas fijas de '+L.length+' mensajeros.');setTimeout(function(){window.__psFijT=0;},4000);return;}window.__psFijT=0;L.forEach(fijar);}
  function mover(m,de,a){if(de===a)return;cambiar(m,function(r){var x=r.asign.find(function(z){return z.c===de;});r.asign=r.asign.filter(function(z){return z.c!==de&&z.c!==a;});r.asign.push({c:a,cant:null});});}

  if(!datos)return h('div',{style:{padding:40,textAlign:'center',color:'#6b6e5c',fontWeight:700}},cargando?'Cargando plan de salida…':'Sin datos');

  // ── datos derivados ──
  var ing={};(datos.ingreso||[]).forEach(function(x){ing[x.comuna]=+x.n||0;});
  var comunas=(datos.comunas||[]).filter(function(x){return x.comuna!=='SIN COMUNA'||(+x.bodega+ +x.reprog)>0;}).map(function(x){
    var carga=(+x.bodega||0)+(+x.reprog||0)+(conFecha?(+x.por_fecha_vence||0):0);var s=sector(x.comuna);
    return Object.assign({},x,{carga:carga,sec:s.sector,ruta:s.ruta,orden:s.orden,ing:ing[x.comuna]||0});});
  var C={};comunas.forEach(function(c){C[c.comuna]=c;});
  var mens=(datos.mensajeros||[]).map(function(m){var k=norm(m.nombre);var cap=m.dias21>=2?Math.round(m.ent21/m.dias21):CAP_DEF;
    var af={};(m.comunas||[]).forEach(function(z){af[z.c]=z;});
    return Object.assign({},m,{k:k,cap:Math.max(15,cap),capReal:m.dias21>=2,ef:m.tot21?Math.round(m.ent21*1000/m.tot21)/10:null,af:af,reg:plan[k]||null});});
  var M={};mens.forEach(function(m){M[m.k]=m;});
  // asignaciones por comuna y carga por mensajero
  var porCom={};Object.keys(plan).forEach(function(m){(plan[m].asign||[]).forEach(function(a){(porCom[a.c]=porCom[a.c]||[]).push({m:m,cant:a.cant});});});
  var cargaMen={},cubierto={};
  Object.keys(porCom).forEach(function(c){var L=porCom[c],tot=(C[c]||{}).carga||0;var fijo=L.reduce(function(s,a){return s+(a.cant!=null?+a.cant:0);},0);var lib=L.filter(function(a){return a.cant==null;});
    var resto=Math.max(0,tot-fijo);var parte=lib.length?Math.ceil(resto/lib.length):0;var asig=0;
    L.forEach(function(a){var v=a.cant!=null?+a.cant:Math.min(parte,Math.max(0,resto-asig+(a.cant!=null?0:0)));if(a.cant==null){v=Math.min(parte,resto);resto-=v;}a._v=v;cargaMen[a.m]=(cargaMen[a.m]||0)+v;asig+=v;});
    cubierto[c]=lib.length?tot:Math.min(tot,fijo);});
  var totCarga=comunas.reduce(function(s,c){return s+c.carga;},0);
  var totCub=comunas.reduce(function(s,c){return s+Math.min(c.carga,cubierto[c.comuna]||0);},0);
  var conCarga=comunas.filter(function(c){return c.carga>0;});
  var sinCubrir=conCarga.filter(function(c){return !(porCom[c.comuna]||[]).length;}).sort(function(a,b){return b.carga-a.carga;});
  var parcial=conCarga.filter(function(c){var cu=cubierto[c.comuna]||0;return (porCom[c.comuna]||[]).length&&cu<c.carga;});
  var disp=mens.filter(function(m){return !(m.reg&&m.reg.disponible===false);});
  var asignados=mens.filter(function(m){return m.reg&&(m.reg.asign||[]).length;});
  var capTot=asignados.reduce(function(s,m){return s+m.cap;},0);
  var enRutaTot=comunas.reduce(function(s,c){return s+(+c.en_ruta||0);},0);
  var pctCub=totCarga?Math.round(totCub*100/totCarga):0;

  // avisos
  var avisos=[];
  sinCubrir.slice(0,8).forEach(function(c){avisos.push({t:'rojo',k:'c:'+c.comuna,txt:tit(c.comuna)+' tiene '+c.carga+' piezas y nadie asignado',acc:function(){setSelCom(c.comuna);var e=document.getElementById('ps-c-'+c.comuna);if(e)e.scrollIntoView({behavior:'smooth',block:'center'});}});});
  parcial.forEach(function(c){avisos.push({t:'ambar',k:'p:'+c.comuna,txt:tit(c.comuna)+': cubiertas '+(cubierto[c.comuna]||0)+' de '+c.carga+' (cantidades fijas)',acc:function(){setSelCom(c.comuna);}});});
  asignados.forEach(function(m){var cg=cargaMen[m.k]||0;if(cg>m.cap*1.15)avisos.push({t:'ambar',k:'s:'+m.k,txt:tit(m.k)+' lleva '+cg+' piezas y su ritmo normal es '+m.cap+' al día',acc:function(){setSelMen(m.k);}});
    var secs={};(m.reg.asign||[]).forEach(function(a){secs[(C[a.c]||{}).sec||sector(a.c).sector]=1;});var ns=Object.keys(secs).filter(function(s){return s!=='Otras';});
    if(ns.length>1)avisos.push({t:'ambar',k:'x:'+m.k,txt:tit(m.k)+' tiene comunas de sectores distintos ('+ns.join(', ')+')',acc:function(){setSelMen(m.k);}});
    (m.reg.asign||[]).forEach(function(a){if(!m.af[a.c]&&(C[a.c]||{}).carga>0)avisos.push({t:'azul',k:'n:'+m.k+a.c,txt:tit(m.k)+' no ha repartido en '+tit(a.c)+' el último mes',acc:function(){setSelMen(m.k);}});});
    if(m.en_ruta>0)avisos.push({t:'azul',k:'r:'+m.k,txt:tit(m.k)+' todavía tiene '+m.en_ruta+' en ruta',acc:function(){setSelMen(m.k);}});});
  var nRojo=avisos.filter(function(a){return a.t==='rojo';}).length;

  // sugerencias para una comuna
  function candidatos(c){var co=C[c]||{carga:0,sec:sector(c).sector};
    return disp.map(function(m){var af=m.af[c];var cg=cargaMen[m.k]||0;var libre=m.cap-cg;var secs=(m.reg&&m.reg.asign||[]).map(function(a){return (C[a.c]||{}).sec;});
      var mismoSec=secs.length?secs.indexOf(co.sec)>=0:null;
      var sc=(af?af.n*2+af.e:0)+(mismoSec===true?60:mismoSec===false?-80:0)+Math.min(libre,co.carga)*0.8-(m.en_ruta>0?40:0)+(m.ef||0)*0.3;
      return {m:m,sc:sc,af:af,libre:libre,mismoSec:mismoSec};}).filter(function(x){return !(x.m.reg&&x.m.reg.asign||[]).some(function(a){return a.c===c;});}).sort(function(a,b){return b.sc-a.sc;});}
  function sugerir(){var simCarga=Object.assign({},cargaMen);var simPlan={};Object.keys(plan).forEach(function(m){simPlan[m]=(plan[m].asign||[]).map(function(a){return a.c;});});
    var nuevos=0;sinCubrir.forEach(function(c){var rest=c.carga;var cands=disp.map(function(m){var af=m.af[c.comuna];var secs=(simPlan[m.k]||[]).map(function(x){return (C[x]||{}).sec;});var ms=secs.length?secs.indexOf(c.sec)>=0:null;var libre=m.cap-(simCarga[m.k]||0);
        return {m:m,libre:libre,sc:(af?af.n*2+af.e:0)+(ms===true?60:ms===false?-600:0)+(m.en_ruta>0?-40:0)};}).filter(function(x){return x.libre>=Math.min(10,rest)&&x.sc>-300;}).sort(function(a,b){return b.sc-a.sc||b.libre-a.libre;});
      for(var i=0;i<cands.length&&rest>0;i++){var x=cands[i];if(!x.m.af[c.comuna]&&i>0&&rest<15)break;var v=Math.min(rest,x.libre);var todo=v>=rest;
        asignar(x.m.k,c.comuna,todo&&i===0?null:v);simCarga[x.m.k]=(simCarga[x.m.k]||0)+v;(simPlan[x.m.k]=simPlan[x.m.k]||[]).push(c.comuna);rest-=v;nuevos++;}});
    toast(nuevos?'Sugerencia aplicada: '+nuevos+' asignaciones. Revisa y ajusta.':'No hay comunas sin cubrir o no queda capacidad disponible.');}
  function copiarAnterior(){var L=datos.ayer||[];if(!L.length){toast('No hay un plan anterior guardado.');return;}var n=0;
    L.forEach(function(r){var m=norm(r.mensajero);if(!M[m])return;(r.asign||[]).forEach(function(a){if(C[a.c]&&C[a.c].carga>0){asignar(m,a.c,null);n++;}});});
    toast(n?'Se copiaron '+n+' asignaciones del plan del '+String(L[0].fecha).split('-').reverse().join('-')+'.':'El plan anterior no tiene comunas con carga hoy.');}
  function limpiar(){if(!window.__psLimpiar){window.__psLimpiar=Date.now();toast('Toca "Limpiar plan" otra vez para confirmar.');setTimeout(function(){window.__psLimpiar=0;},4000);return;}window.__psLimpiar=0;
    Object.keys(plan).forEach(function(m){cambiar(m,function(r){r.asign=[];r.confirmado=false;});});toast('Plan limpio.');}
  function textoPlan(){var L=asignados.slice().sort(function(a,b){return (cargaMen[b.k]||0)-(cargaMen[a.k]||0);});
    var t='*PLAN DE SALIDA '+fLarga(fecha).toUpperCase()+'*\n\n';
    L.forEach(function(m){var r=m.reg;t+='*'+tit(m.k)+'*'+(r.hora_salida?' · '+r.hora_salida:'')+'\n'+(r.asign||[]).map(function(a){var x=(porCom[a.c]||[]).find(function(z){return z.m===m.k;});return '  • '+tit(a.c)+' ('+((x&&x._v)||0)+')';}).join('\n')+'\n  Total: '+(cargaMen[m.k]||0)+' piezas'+(r.nota?'\n  Nota: '+r.nota:'')+'\n\n';});
    if(sinCubrir.length)t+='_Sin asignar: '+sinCubrir.map(function(c){return tit(c.comuna)+' ('+c.carga+')';}).join(', ')+'_\n';
    return t;}
  function copiarWsp(){var t=textoPlan();try{navigator.clipboard.writeText(t).then(function(){toast('Plan copiado. Pégalo en WhatsApp.');},function(){window.prompt('Copia el plan:',t);});}catch(e){window.prompt('Copia el plan:',t);}}
  function pdf(){var w=window.open('','_blank');var load=window.loadScriptOnce?window.loadScriptOnce('doc-pdf','modules/doc-pdf.js'):Promise.resolve();
    Promise.resolve(load).then(function(){var P=window.__docPDF;if(!P)return;var e=P.esc;
      var tabla=function(cab,f){return '<table class="tabla"><tr>'+cab.map(function(c){return '<th>'+e(c)+'</th>';}).join('')+'</tr>'+f.map(function(r){return '<tr>'+r.map(function(c){return '<td>'+c+'</td>';}).join('')+'</tr>';}).join('')+'</table>';};
      var cu='';cu+=P.seccionHTML(1,'Resumen',P.metaHTML([['Fecha',fLarga(fecha)],['Para salir',String(totCarga)],['Asignado',totCub+' ('+pctCub+'%)'],['Sin asignar',String(totCarga-totCub)],['Mensajeros asignados',String(asignados.length)],['Disponibles',String(disp.length)],['Capacidad estimada',String(capTot)],['En ruta ahora',String(enRutaTot)]]));
      cu+=P.seccionHTML(2,'Salida por mensajero',tabla(['Mensajero','Salida','Comunas','Piezas','Ritmo normal','Nota'],asignados.map(function(m){var r=m.reg;return ['<b>'+e(tit(m.k))+'</b>',e(r.hora_salida||'—'),(r.asign||[]).map(function(a){var x=(porCom[a.c]||[]).find(function(z){return z.m===m.k;});return e(tit(a.c))+' ('+((x&&x._v)||0)+')';}).join('<br/>'),'<b>'+(cargaMen[m.k]||0)+'</b>',m.cap+'/día',e(r.nota||'')];})));
      cu+=P.seccionHTML(3,'Carga por comuna',tabla(['Comuna','Sector','En bodega','Reprog.','Por fecha','Para salir','Asignado a'],conCarga.sort(function(a,b){return a.orden-b.orden;}).map(function(c){return ['<b>'+e(tit(c.comuna))+'</b>',e(c.sec+(c.ruta?' · R'+c.ruta:'')),String(c.bodega),String(c.reprog),String(conFecha?c.por_fecha_vence:0),'<b>'+c.carga+'</b>',(porCom[c.comuna]||[]).map(function(a){return e(tit(a.m))+' ('+a._v+')';}).join('<br/>')||'<span style="color:#b03030;font-weight:700">Sin asignar</span>'];})));
      var no=mens.filter(function(m){return m.reg&&m.reg.disponible===false;});if(no.length)cu+=P.seccionHTML(4,'No disponibles hoy',tabla(['Mensajero','Nota'],no.map(function(m){return [e(tit(m.k)),e(m.reg.nota||'')];})));
      P.abrir(w,P.documentoHTML({tipo:'Plan de salida',folio:fecha,fechaDoc:fecha.split('-').reverse().join('-'),titulo:'Plan de salida — '+fLarga(fecha),subtitulo:asignados.length+' mensajeros · '+totCarga+' piezas para salir',cuerpo:cu,cierre:'Plan armado en el sistema TransPgso por '+quien+'.',nombreArchivo:'Plan_salida_'+fecha}));});}

  // ── estilos base ──
  var caja={background:'radial-gradient(130% 140% at 10% 0%,#30351f 0%,#1d2015 55%,#14170f 100%)',border:'1px solid '+K.linea,borderRadius:18,color:K.txt,boxShadow:'0 24px 40px -24px rgba(10,12,6,.8), inset 0 1px 0 rgba(255,255,255,.06)'};
  var btn=function(l,f,prim,tt,dis){return h('button',{type:'button',onClick:f,title:tt||'',disabled:dis,className:'ps-btn',style:{border:'1px solid '+(prim?'#f7dd8c':'rgba(200,168,75,.45)'),background:prim?'linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829)':'rgba(255,255,255,.06)',color:prim?'#1a1d13':K.txt,borderRadius:11,padding:'9px 14px',fontWeight:900,fontSize:12.5,cursor:dis?'default':'pointer',opacity:dis?.5:1,fontFamily:'inherit',whiteSpace:'nowrap',boxShadow:prim?'0 4px 0 #8a6a1f,0 8px 18px -6px rgba(232,199,102,.5)':'0 3px 0 rgba(0,0,0,.35)'}},l);};
  var btnL=function(l,f,tt,dis){return h('button',{type:'button',onClick:f,title:tt||'',disabled:dis,className:'ps-btn',style:{border:'1px solid #d8cfae',background:'#fff',color:'#2b2e20',borderRadius:10,padding:'7px 12px',fontWeight:800,fontSize:12,cursor:dis?'default':'pointer',opacity:dis?.5:1,fontFamily:'inherit',whiteSpace:'nowrap',boxShadow:'0 3px 0 #d8cfae'}},l);};
  var ayuda=function(t){return h('span',{title:t,style:{display:'inline-grid',placeItems:'center',width:16,height:16,borderRadius:'50%',border:'1px solid rgba(232,199,102,.6)',color:K.oro,fontSize:10,fontWeight:900,cursor:'help',marginLeft:6,verticalAlign:'middle'}},'?');};
  var ring=function(pct,size,col,inner){var p=Math.max(0,Math.min(100,pct));return h('div',{style:{width:size,height:size,borderRadius:'50%',background:'conic-gradient('+col+' '+(p*3.6)+'deg, rgba(255,255,255,.08) 0)',display:'grid',placeItems:'center',boxShadow:'0 0 24px '+col+'55',flexShrink:0}},h('div',{style:{width:size-size*0.18,height:size-size*0.18,borderRadius:'50%',background:'radial-gradient(circle at 35% 30%,#2b301f,#14170f)',display:'grid',placeItems:'center',textAlign:'center'}},inner));};
  var av=function(k,sz,ring2){return h('span',{style:{width:sz,height:sz,borderRadius:'50%',background:'radial-gradient(circle at 30% 28%,rgba(255,255,255,.75),'+colorDe(k)+' 55%,#000 140%)',color:'#111',fontWeight:900,fontSize:Math.round(sz*0.36),display:'grid',placeItems:'center',flexShrink:0,boxShadow:(ring2?'0 0 0 2px '+ring2+',':'')+'0 4px 10px rgba(0,0,0,.55)'}},ini(k));};
  var nFijos=Object.keys(fijas).filter(function(m){return M[m];}).length;
  var noVienen=mens.filter(function(m){return m.reg&&m.reg.disponible===false;});
  var fijosNoVienen=noVienen.filter(function(m){return fijas[m.k];});

  // ── HUD ──
  var colCub=pctCub>=100?K.verde:pctCub>=70?K.ambar:K.rojo;
  var hud=h('div',{style:Object.assign({},caja,{padding:'16px 18px',marginBottom:14,position:'relative',overflow:'hidden'})},
    h('div',{style:{position:'absolute',inset:0,background:'repeating-linear-gradient(90deg,rgba(232,199,102,.035) 0 1px,transparent 1px 46px),repeating-linear-gradient(0deg,rgba(232,199,102,.035) 0 1px,transparent 1px 46px)',pointerEvents:'none'}}),
    h('div',{style:{position:'relative',display:'flex',gap:18,alignItems:'center',flexWrap:'wrap'}},
      ring(pctCub,132,colCub,h('div',null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:40,lineHeight:.9,color:colCub}},pctCub+'%'),h('div',{style:{fontSize:10,fontWeight:900,letterSpacing:1.2,color:K.sub}},'CUBIERTO'))),
      h('div',{style:{flex:'1 1 280px',minWidth:0}},
        h('div',{style:{fontSize:11,fontWeight:900,letterSpacing:2.4,color:K.oro,textTransform:'uppercase'}},'Centro de mando · salida del día'),
        h('div',{style:{display:'flex',alignItems:'baseline',gap:12,flexWrap:'wrap'}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:42,letterSpacing:1.5,lineHeight:1}},'Plan de salida'),
          h('input',{type:'date',value:fecha,onChange:function(e){if(e.target.value){setFecha(e.target.value);setSelCom('');setSelMen('');}},style:{padding:'6px 9px',borderRadius:9,border:'1px solid rgba(200,168,75,.45)',background:'rgba(0,0,0,.35)',color:K.txt,fontFamily:'inherit',fontWeight:800,colorScheme:'dark'}})),
        h('div',{style:{fontSize:12.5,color:K.sub,fontWeight:700,textTransform:'capitalize',marginTop:2}},fLarga(fecha)+(hora?' · en vivo '+hora:'')),
        h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}},
          [['Para salir',totCarga,'#fff'],['Sin asignar',totCarga-totCub,totCarga-totCub?K.rojo:K.verde],['En la calle',enRutaTot,K.azul],['Mensajeros',asignados.length+'/'+disp.length,K.oro],['Rutas fijas',nFijos,K.lila],['Capacidad',capTot,capTot>=totCub?K.verde:K.ambar]].map(function(x){
            return h('div',{key:x[0],className:'ps-stat',style:{padding:'7px 12px',borderRadius:12,background:'linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.02))',border:'1px solid rgba(255,255,255,.08)',boxShadow:'0 4px 0 rgba(0,0,0,.35)'}},
              h('div',{style:{fontSize:9.5,fontWeight:900,letterSpacing:1.2,color:K.sub,textTransform:'uppercase'}},x[0]),h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,lineHeight:1,color:x[2]}},x[1]));}))),
      h('div',{style:{display:'flex',flexDirection:'column',gap:7,alignItems:'stretch',minWidth:200}},
        btn('1 · Cargar rutas fijas',aplicarFijas,!asignados.length,'Asigna a cada mensajero sus comunas de siempre (los que no vienen se saltan)'),
        btn('2 · Cubrir lo que falta',sugerir,!!asignados.length&&sinCubrir.length>0,'Asigna las comunas sin cubrir a quien más las conoce, del mismo sector y con espacio'),
        h('div',{style:{display:'flex',gap:6}},btn('WhatsApp',copiarWsp,false,'Copia el plan listo para pegar en el grupo',!asignados.length),btn('PDF',pdf,false,'Plan en documento oficial',!asignados.length),btn('Actualizar',function(){cargar();}))),
    ));

  // ── excepciones del día (lo único que hay que resolver) ──
  var exc=[];
  fijosNoVienen.forEach(function(m){var cs=(fijas[m.k].comunas||[]).map(function(c){return claveComuna(datos,c);}).filter(function(c){return C[c]&&C[c].carga>0&&!(porCom[c]||[]).length;});
    exc.push({t:'rojo',k:'nv'+m.k,ico:av(m.k,26,K.rojo),txt:tit(m.k)+' no viene',sub:cs.length?'Quedan sin cubrir: '+cs.map(tit).join(', '):'Sus comunas ya están cubiertas',acc:function(){setFilMen('no');setSelMen(m.k);}});});
  sinCubrir.forEach(function(c){var sg=candidatos(c.comuna)[0];exc.push({t:'rojo',k:'sc'+c.comuna,ico:h('span',{style:{fontFamily:'Bebas Neue',fontSize:22,color:K.rojo,width:26,textAlign:'center'}},c.carga),txt:tit(c.comuna)+' sin mensajero',sub:sg?'Sugerido: '+tit(sg.m.k)+(sg.af?' (conoce la comuna)':''):'Sin sugerencia',
    btn:sg?{l:'+ '+tit(sg.m.k).split(' ')[0],f:function(){asignar(sg.m.k,c.comuna,null);}}:null,acc:function(){setSelCom(c.comuna);var e=document.getElementById('ps-c-'+c.comuna);if(e)e.scrollIntoView({behavior:'smooth',block:'center'});}});});
  avisos.filter(function(a){return a.t==='ambar';}).forEach(function(a){exc.push({t:'ambar',k:a.k,ico:h('span',{style:{width:26,textAlign:'center',color:K.ambar,fontWeight:900}},'!'),txt:a.txt,acc:a.acc});});
  var excPanel=h('div',{style:Object.assign({},caja,{padding:'12px 14px',marginBottom:14})},
    h('div',{style:{display:'flex',alignItems:'center',gap:10,justifyContent:'space-between',flexWrap:'wrap'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:10}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.6,color:exc.length?K.ambar:K.verde}},exc.length?'Por resolver hoy · '+exc.length:'Todo listo para salir'),
        ayuda('Con las rutas fijas el plan se arma solo. Aquí aparece solo lo que cambia hoy: quién no viene, comunas sin mensajero y sobrecargas. Resuélvelo con el botón de cada fila o arrastrando un mensajero a la comuna.')),
      h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}},
        h('label',{style:{display:'flex',gap:6,alignItems:'center',fontSize:12,fontWeight:800,color:K.sub,cursor:'pointer'}},h('input',{type:'checkbox',checked:conFecha,onChange:function(e){setConFecha(e.target.checked);}}),'Sumar "por fecha" que vence hoy'),
        btn(verExc?'Ocultar':'Ver',function(){setVerExc(!verExc);}))),
    verExc&&exc.length>0&&h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(270px,1fr))',gap:8,marginTop:10,maxHeight:260,overflowY:'auto'}},exc.map(function(x){var col=x.t==='rojo'?K.rojo:K.ambar;
      return h('div',{key:x.k,onClick:x.acc,className:'ps-exc',style:{display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:12,background:col+'14',border:'1px solid '+col+'44',cursor:'pointer'}},x.ico,
        h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:900,fontSize:12.5,color:K.txt}},x.txt),x.sub?h('div',{style:{fontSize:11,color:K.sub,fontWeight:700,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},x.sub):null),
        x.btn?h('button',{type:'button',onClick:function(e){e.stopPropagation();x.btn.f();},style:{border:'1px solid rgba(95,208,138,.5)',background:'rgba(95,208,138,.15)',color:K.verde,borderRadius:9,padding:'5px 9px',fontWeight:900,fontSize:11.5,cursor:'pointer',fontFamily:'inherit',whiteSpace:'nowrap'}},x.btn.l):null);})),
    (selMen||selCom)&&h('div',{style:{marginTop:10,padding:'8px 12px',borderRadius:10,background:'rgba(232,199,102,.14)',border:'1px solid rgba(232,199,102,.4)',fontSize:12.5,fontWeight:800,color:K.oro,display:'flex',justifyContent:'space-between',gap:10,alignItems:'center'}},
      selMen?'Jugador seleccionado: '+tit(selMen)+'. Toca comunas en el tablero para darle o quitarle.':'Comuna seleccionada: '+tit(selCom)+'. Toca un mensajero para asignarlo.',btn('Listo',function(){setSelMen('');setSelCom('');})));

  // ── tablero 3D de cobertura (torres) ──
  function tablero(){var secs={};conCarga.forEach(function(c){(secs[c.sec]=secs[c.sec]||[]).push(c);});var orden=Object.keys(secs).sort(function(a,b){return (secs[a][0].orden)-(secs[b][0].orden);});
    var mx=Math.max.apply(null,[10].concat(conCarga.map(function(c){return c.carga;})));var H=110,W=26,D=10;
    return h('div',{style:Object.assign({},caja,{padding:'14px 16px 8px',marginBottom:14,overflow:'hidden'})},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:4}},
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:20,letterSpacing:2,color:'#fff'}},'Mapa de cobertura',ayuda('Cada torre es una comuna: altura = lo que hay para salir. Verde cubierta, ámbar en parte, rojo sin nadie. Tócala para ir a la comuna.')),
        h('div',{style:{display:'flex',gap:8}},[['Cubierta',K.verde],['En parte',K.ambar],['Sin nadie',K.rojo]].map(function(x){return h('span',{key:x[0],style:{display:'inline-flex',alignItems:'center',gap:6,fontSize:11,fontWeight:800,color:K.sub}},h('i',{style:{width:9,height:9,borderRadius:3,background:x[1],boxShadow:'0 0 8px '+x[1]}}),x[0]);}))),
      h('div',{style:{overflowX:'auto',paddingBottom:4}},h('div',{style:{display:'flex',alignItems:'flex-end',gap:16,minWidth:'max-content',paddingTop:26}},
        orden.map(function(s){return h('div',{key:s,style:{display:'flex',flexDirection:'column'}},
          h('div',{style:{display:'flex',alignItems:'flex-end',gap:6,padding:'0 4px'}},secs[s].sort(function(a,b){return a.orden-b.orden;}).map(function(c,j){
            var cu=Math.min(c.carga,cubierto[c.comuna]||0);var col=cu>=c.carga?K.verde:cu>0?K.ambar:K.rojo;var hh=Math.max(10,Math.round(c.carga/mx*H));var sel=selCom===c.comuna;
            var pila=function(f){return h('div',{style:{position:'absolute',inset:0,display:'flex',flexDirection:'column-reverse',filter:f||'none'}},h('div',{style:{flex:cu||0.0001,background:'linear-gradient(90deg,'+col+','+col+'bb)'}}),h('div',{style:{flex:Math.max(0,c.carga-cu)||0.0001,background:'linear-gradient(90deg,'+K.rojo+'99,'+K.rojo+'66)'}}));};
            return h('div',{key:c.comuna,onClick:function(){setSelCom(sel?'':c.comuna);var e=document.getElementById('ps-c-'+c.comuna);if(e&&!sel)e.scrollIntoView({behavior:'smooth',block:'center'});},title:tit(c.comuna)+': '+c.carga+' para salir · '+cu+' asignadas',className:'ps-tower',style:{display:'flex',flexDirection:'column',alignItems:'center',cursor:'pointer',width:W+D+10}},
              h('div',{style:{fontFamily:'Bebas Neue',fontSize:15,color:sel?K.oro:'#fff',marginBottom:D+2}},c.carga),
              h('div',{className:'ps-rise',style:{position:'relative',width:W,height:hh,marginRight:D,animationDelay:(j*0.04)+'s'}},
                h('div',{style:{position:'absolute',left:0,bottom:0,width:W,height:hh,boxShadow:sel?'0 0 0 2px '+K.oro+',0 0 18px '+K.oro+'99':'none'}},pila()),
                h('div',{style:{position:'absolute',left:W,bottom:0,width:D,height:hh,transform:'skewY(-45deg)',transformOrigin:'left bottom'}},pila('brightness(.55)')),
                h('div',{style:{position:'absolute',left:0,top:-D,width:W,height:D,background:col,filter:'brightness(1.3)',transform:'skewX(-45deg)',transformOrigin:'left bottom'}})),
              h('div',{style:{marginTop:7,fontSize:9.5,fontWeight:800,color:sel?K.oro:K.sub,textAlign:'center',lineHeight:1.1,height:22,overflow:'hidden',width:W+D+12}},tit(c.comuna)));})),
          h('div',{style:{marginTop:3,height:4,borderRadius:2,background:SEC_COL[s]||'#888',boxShadow:'0 0 10px '+(SEC_COL[s]||'#888')}}),
          h('div',{style:{textAlign:'center',fontSize:10,fontWeight:900,letterSpacing:1.2,textTransform:'uppercase',color:SEC_COL[s]||K.sub,marginTop:3}},s));}))));}

  // ── casilla de comuna (tablero de juego) ──
  function casilla(c){var L=porCom[c.comuna]||[];var cu=Math.min(c.carga,cubierto[c.comuna]||0);var col=c.carga===0?'#555c48':cu>=c.carga?K.verde:cu>0?K.ambar:K.rojo;var sel=selCom===c.comuna;var dov=dragOver===c.comuna;var sc=SEC_COL[c.sec]||K.oro2;
    var sg=!L.length&&c.carga>0?candidatos(c.comuna)[0]:null;
    var det=[['En bodega',c.bodega],['Reprogramados',c.reprog],['Por fecha que vence',conFecha?c.por_fecha_vence:0],['En ruta (ya salió)',c.en_ruta],['Atrasados en bodega',c.bodega_atrasado],['Por cobrar',c.por_cobrar],['Más de 10 kg',c.pesados]].filter(function(x){return +x[1]>0;}).map(function(x){return x[0]+': '+x[1];}).join('\n');
    return h('div',{key:c.comuna,id:'ps-c-'+c.comuna,title:tit(c.comuna)+'\n'+det,className:'ps-tile'+(c.carga>0&&!L.length?' ps-alert':'')+(dov?' ps-dov':''),
      onClick:function(){if(selMen){var ya=(plan[selMen]&&plan[selMen].asign||[]).some(function(a){return a.c===c.comuna;});if(ya)quitar(selMen,c.comuna);else asignar(selMen,c.comuna,null);return;}setSelCom(sel?'':c.comuna);},
      onDragOver:function(e){e.preventDefault();if(dragOver!==c.comuna)setDragOver(c.comuna);},onDragLeave:function(){setDragOver('');},
      onDrop:function(e){e.preventDefault();setDragOver('');var m=e.dataTransfer.getData('text/ps-men');var de=e.dataTransfer.getData('text/ps-de');if(!m)return;if(de)mover(m,de,c.comuna);else asignar(m,c.comuna,null);},
      style:{'--sc':sc,'--st':col,position:'relative',padding:'10px 11px 9px',borderRadius:14,cursor:'pointer',color:K.txt,opacity:c.carga===0&&!L.length?.45:1,
        background:'linear-gradient(165deg,'+col+'22 0%,#262a1b 38%,#181b11 100%)',border:'1px solid '+(sel||dov?K.oro:col+'55'),
        boxShadow:(sel?'0 0 0 2px '+K.oro+',':'')+'0 1px 0 rgba(255,255,255,.12) inset,0 6px 0 '+sc+'66,0 7px 0 rgba(0,0,0,.55),0 16px 20px -8px rgba(0,0,0,.7)'}},
      h('div',{style:{display:'flex',alignItems:'flex-start',gap:6}},
        h('div',{style:{flex:1,minWidth:0}},
          h('div',{style:{display:'flex',alignItems:'center',gap:5}},c.ruta?h('span',{style:{fontFamily:'JetBrains Mono,monospace',fontSize:9.5,fontWeight:900,padding:'1px 5px',borderRadius:5,background:sc+'33',color:sc}},'R'+c.ruta):null,
            c.bodega_atrasado?h('span',{title:'Hay piezas atrasadas en bodega',style:{width:7,height:7,borderRadius:'50%',background:K.rojo,boxShadow:'0 0 6px '+K.rojo}}):null),
          h('div',{style:{fontWeight:900,fontSize:13,lineHeight:1.15,marginTop:3,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},tit(c.comuna))),
        h('div',{style:{textAlign:'right'}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:32,lineHeight:.85,color:c.carga?'#fff':K.sub,textShadow:'0 0 14px '+col+'66'}},c.carga),
          c.reprog?h('div',{style:{fontSize:9.5,fontWeight:900,color:K.lila}},c.reprog+' repr.'):null)),
      c.carga>0&&h('div',{style:{height:5,borderRadius:3,background:'rgba(0,0,0,.35)',overflow:'hidden',margin:'7px 0 7px'}},h('div',{style:{width:Math.round(cu*100/c.carga)+'%',height:'100%',background:col,boxShadow:'0 0 8px '+col,transition:'width .4s'}})),
      L.length?h('div',{style:{display:'flex',gap:5,flexWrap:'wrap'}},L.map(function(a){var fj=esFija(a.m,c.comuna);var ed=editCant&&editCant.m===a.m&&editCant.c===c.comuna;
        return h('div',{key:a.m,draggable:true,className:'ps-token',onDragStart:function(e){e.stopPropagation();e.dataTransfer.setData('text/ps-men',a.m);e.dataTransfer.setData('text/ps-de',c.comuna);},onClick:function(e){e.stopPropagation();setSelMen(selMen===a.m?'':a.m);},
          title:tit(a.m)+(fj?' · ruta fija':'')+'\nArrástralo a otra comuna para moverlo. Toca el número para fijar cantidad.',
          style:{display:'flex',alignItems:'center',gap:5,padding:'3px 6px 3px 3px',borderRadius:999,background:selMen===a.m?'rgba(232,199,102,.25)':'rgba(0,0,0,.35)',border:'1px solid '+(fj?K.lila+'88':'rgba(255,255,255,.1)'),cursor:'grab'}},
          av(a.m,22,fj?K.lila:null),h('span',{style:{fontSize:11.5,fontWeight:800,maxWidth:92,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},tit(a.m).split(' ')[0]+' '+((tit(a.m).split(' ')[1]||'')[0]||'')),
          ed?h('input',{autoFocus:true,type:'number',min:0,defaultValue:a.cant==null?'':a.cant,placeholder:'auto',onClick:function(e){e.stopPropagation();},onBlur:function(e){var v=e.target.value===''?null:Math.max(0,Math.round(+e.target.value||0));setCant(a.m,c.comuna,v);setEditCant(null);},onKeyDown:function(e){if(e.key==='Enter')e.target.blur();if(e.key==='Escape')setEditCant(null);},style:{width:46,padding:'1px 3px',borderRadius:6,border:'1px solid '+K.oro,background:'#111',color:'#fff',fontWeight:800,fontSize:11}})
            :h('b',{onClick:function(e){e.stopPropagation();setEditCant({m:a.m,c:c.comuna});},style:{fontFamily:'Bebas Neue',fontSize:15,color:a.cant==null?K.oro:'#fff',cursor:'text'}},a._v),
          h('span',{onClick:function(e){e.stopPropagation();quitar(a.m,c.comuna);},title:'Quitar',className:'ps-x',style:{color:K.sub,fontWeight:900,fontSize:13,padding:'0 2px',cursor:'pointer'}},'×'));}))
      :c.carga>0?h('div',{style:{display:'flex',alignItems:'center',gap:6,justifyContent:'space-between'}},h('span',{style:{fontSize:10.5,color:K.rojo,fontWeight:900,letterSpacing:.5}},'SIN MENSAJERO'),
        sg?h('button',{type:'button',onClick:function(e){e.stopPropagation();asignar(sg.m.k,c.comuna,null);},title:(sg.af?'Repartió '+sg.af.n+' aquí el último mes':'Sin experiencia aquí')+' · capacidad libre ~'+Math.max(0,Math.round(sg.libre)),
          style:{fontSize:11,fontWeight:900,padding:'3px 9px',borderRadius:999,border:'1px solid rgba(95,208,138,.5)',background:'rgba(95,208,138,.15)',color:K.verde,cursor:'pointer',fontFamily:'inherit'}},'+ '+tit(sg.m.k).split(' ')[0]):null):null);}

  // ── jugador (mensajero) ──
  function jugador(m){var r=m.reg||{};var cg=cargaMen[m.k]||0;var pc=Math.round(cg*100/m.cap);var no=r.disponible===false;var sel=selMen===m.k;var fj=fijas[m.k];
    var colB=pc>115?K.rojo:pc>=80?K.verde:pc>0?K.ambar:'rgba(255,255,255,.25)';
    return h('div',{key:m.k,draggable:!no,className:'ps-player'+(sel?' on':''),onDragStart:function(e){e.dataTransfer.setData('text/ps-men',m.k);e.dataTransfer.effectAllowed='copyMove';},
      onClick:function(){if(selCom&&!no){asignar(m.k,selCom,null);setSelCom('');return;}setSelMen(sel?'':m.k);},
      title:tit(m.k)+'\nRitmo normal ~'+m.cap+'/día'+(m.ef!=null?' · Efectividad '+m.ef+'%':'')+'\nConoce: '+(m.comunas||[]).slice(0,5).map(function(z){return tit(z.c)+' ('+z.n+')';}).join(', ')+(fj?'\nRuta fija: '+fj.comunas.map(tit).join(', '):''),
      style:{display:'flex',flexDirection:'column',alignItems:'center',gap:4,padding:'9px 6px 8px',borderRadius:14,cursor:no?'default':'grab',opacity:no?.4:1,position:'relative',
        background:sel?'linear-gradient(170deg,rgba(232,199,102,.3),rgba(232,199,102,.06))':'linear-gradient(170deg,#2a2e1f,#181b11)',border:'1px solid '+(sel?K.oro:'rgba(255,255,255,.07)'),boxShadow:'0 4px 0 rgba(0,0,0,.45),0 10px 16px -10px rgba(0,0,0,.8)'}},
      fj?h('span',{title:'Tiene ruta fija',style:{position:'absolute',top:5,left:6,fontSize:8.5,fontWeight:900,letterSpacing:.6,color:K.lila,background:K.lila+'22',borderRadius:5,padding:'1px 4px'}},'FIJA'):null,
      m.en_ruta?h('span',{title:m.en_ruta+' todavía en ruta',style:{position:'absolute',top:5,right:6,fontSize:8.5,fontWeight:900,color:K.azul,background:K.azul+'22',borderRadius:5,padding:'1px 4px'}},m.en_ruta+' RUTA'):null,
      h('div',{style:{marginTop:8}},ring(Math.min(100,pc),50,colB,m.foto_url?h('img',{src:m.foto_url,alt:'',style:{width:38,height:38,borderRadius:'50%',objectFit:'cover'}}):av(m.k,38))),
      h('div',{style:{fontSize:11.5,fontWeight:900,textAlign:'center',lineHeight:1.1,maxWidth:'100%',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},tit(m.k).split(' ').slice(0,2).join(' ')),
      h('div',{style:{fontSize:10,fontWeight:800,color:no?K.rojo:K.sub}},no?'No viene':h('span',null,h('b',{style:{color:cg?'#fff':K.sub,fontFamily:'Bebas Neue',fontSize:15}},cg),' / '+m.cap)));}
  function ficha(m){var r=m.reg||{};var fj=fijas[m.k];var no=r.disponible===false;var cg=cargaMen[m.k]||0;var D=['L','M','X','J','V','S','D'];
    return h('div',{style:{padding:12,borderRadius:14,background:'linear-gradient(170deg,rgba(232,199,102,.16),rgba(0,0,0,.2))',border:'1px solid '+K.oro+'66',marginBottom:10}},
      h('div',{style:{display:'flex',gap:10,alignItems:'center'}},av(m.k,40,K.oro),h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:900,fontSize:14}},tit(m.k)),
        h('div',{style:{fontSize:11,color:K.sub,fontWeight:700}},'Ritmo ~'+m.cap+'/día'+(m.ef!=null?' · Ef. '+m.ef+'%':'')+(m.ent_hoy?' · '+m.ent_hoy+' entregados hoy':''))),
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:30,color:'#fff'}},cg)),
      h('div',{style:{fontSize:11,color:K.sub,fontWeight:700,marginTop:6,lineHeight:1.45}},'Conoce: '+((m.comunas||[]).slice(0,5).map(function(z){return tit(z.c)+' ('+z.n+')';}).join(', ')||'sin datos')),
      h('div',{style:{marginTop:8,padding:'8px 9px',borderRadius:10,background:'rgba(200,139,255,.1)',border:'1px solid rgba(200,139,255,.3)'}},
        h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1,color:K.lila,textTransform:'uppercase'}},'Ruta fija'),
        fj?h('div',null,h('div',{style:{fontSize:12,fontWeight:800,marginTop:3}},fj.comunas.map(tit).join(', ')),
          h('div',{style:{display:'flex',gap:4,marginTop:6}},D.map(function(d,i){var on=(fj.dias||[]).indexOf(i+1)>=0;return h('button',{key:d,type:'button',title:'Sale este día',onClick:function(){diasFija(m.k,i+1);},style:{width:26,height:24,borderRadius:7,border:'1px solid '+(on?K.lila:'rgba(255,255,255,.15)'),background:on?K.lila+'44':'transparent',color:on?'#fff':K.sub,fontWeight:900,fontSize:11,cursor:'pointer'}},d);}))):
          h('div',{style:{fontSize:11.5,color:K.sub,fontWeight:700,marginTop:3}},'Sin ruta fija. Asígnale sus comunas de siempre y toca "Guardar como ruta fija".'),
        h('div',{style:{display:'flex',gap:6,marginTop:8,flexWrap:'wrap'}},btn(fj?'Actualizar ruta fija':'Guardar como ruta fija',function(){fijar(m.k);},false,'Las comunas que tiene hoy pasan a ser su ruta de siempre'),fj?btn('Quitar fija',function(){quitarFija(m.k);}):null)),
      h('div',{style:{display:'flex',gap:6,alignItems:'center',marginTop:8}},h('span',{style:{fontSize:11,color:K.sub,fontWeight:800}},'Salida'),h('input',{type:'time',value:r.hora_salida||'',onChange:function(e){var v=e.target.value;cambiar(m.k,function(x){x.hora_salida=v;});},style:{flex:1,padding:'4px 6px',borderRadius:7,border:'1px solid rgba(200,168,75,.4)',background:'rgba(0,0,0,.3)',color:K.txt,fontFamily:'inherit',colorScheme:'dark'}})),
      h('input',{key:'n'+m.k,placeholder:'Nota (ej. pasar a retiro)',defaultValue:r.nota||'',onBlur:function(e){var v=e.target.value.trim();if(v!==(r.nota||''))cambiar(m.k,function(x){x.nota=v;});},style:{width:'100%',boxSizing:'border-box',marginTop:6,padding:'6px 8px',borderRadius:7,border:'1px solid rgba(200,168,75,.4)',background:'rgba(0,0,0,.3)',color:K.txt,fontFamily:'inherit',fontSize:12}}),
      h('div',{style:{display:'flex',gap:6,marginTop:8,flexWrap:'wrap'}},
        btn(r.confirmado?'Confirmado':'Confirmar',function(){cambiar(m.k,function(x){x.confirmado=!x.confirmado;});},!!r.confirmado),
        btn(no?'Sí viene hoy':'No viene hoy',function(){var vaNo=!no;cambiar(m.k,function(x){x.disponible=!vaNo;if(vaNo)x.asign=[];});if(!vaNo&&fj){setTimeout(function(){aplicarFijasCon(datos,{[m.k]:fj},{},false);},50);}}),
        btn('Cerrar',function(){setSelMen('');})));}

  // ── listas ──
  var q=sinTilde(busq).toUpperCase();
  var listaM=mens.filter(function(m){if(q&&sinTilde(m.k).indexOf(q)<0)return false;var no=m.reg&&m.reg.disponible===false;var as=m.reg&&(m.reg.asign||[]).length;
    if(filMen==='disp')return !no&&!as&&(m.dias21>0||m.en_ruta>0||m.ent_hoy>0||fijas[m.k]);if(filMen==='asig')return !!as;if(filMen==='no')return no;return true;});
  if(selCom){var cs=candidatos(selCom).map(function(x){return x.m.k;});listaM.sort(function(a,b){var ia=cs.indexOf(a.k),ib=cs.indexOf(b.k);return (ia<0?999:ia)-(ib<0?999:ib);});}
  else listaM.sort(function(a,b){return (b.ent21||0)-(a.ent21||0);});
  var qc=sinTilde(busqC).toUpperCase();
  var listaC=comunas.filter(function(c){return (!qc||sinTilde(c.comuna).indexOf(qc)>=0)&&(c.carga>0||(porCom[c.comuna]||[]).length);});
  var grupos=[];
  if(vistaC==='sector'){var gs={};listaC.forEach(function(c){(gs[c.sec]=gs[c.sec]||[]).push(c);});grupos=Object.keys(gs).map(function(s){return {t:s,l:gs[s].sort(function(a,b){return a.orden-b.orden||a.comuna.localeCompare(b.comuna);})};}).sort(function(a,b){return a.l[0].orden-b.l[0].orden;});}
  else grupos=[{t:vistaC==='sin'?'Sin mensajero':'Por carga',l:listaC.filter(function(c){return vistaC!=='sin'||(c.carga>0&&!(porCom[c.comuna]||[]).length);}).sort(function(a,b){return b.carga-a.carga;})}];
  var nFil={disp:mens.filter(function(m){return !(m.reg&&m.reg.disponible===false)&&!(m.reg&&(m.reg.asign||[]).length)&&(m.dias21>0||m.en_ruta>0||m.ent_hoy>0||fijas[m.k]);}).length,asig:asignados.length,no:noVienen.length,todos:mens.length};

  var css='.ps-tile{transition:transform .2s cubic-bezier(.2,.9,.3,1.3),box-shadow .2s}.ps-tile:hover{transform:translateY(-4px) rotateX(6deg)}'
    +'.ps-dov{transform:translateY(-6px) scale(1.03)!important}'
    +'@keyframes psPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,138,122,.0),0 6px 0 var(--sc),0 7px 0 rgba(0,0,0,.55)}50%{box-shadow:0 0 0 3px rgba(255,138,122,.35),0 6px 0 var(--sc),0 7px 0 rgba(0,0,0,.55)}}.ps-alert{animation:psPulse 2.2s ease-in-out infinite}'
    +'.ps-player{transition:transform .18s cubic-bezier(.2,.9,.3,1.4)}.ps-player:hover{transform:translateY(-4px) scale(1.04)}.ps-player.on{transform:translateY(-3px)}'
    +'.ps-token{transition:transform .15s}.ps-token:hover{transform:scale(1.06)}.ps-x{opacity:.55}.ps-token:hover .ps-x{opacity:1;color:#ff8a7a}'
    +'.ps-btn{transition:transform .1s}.ps-btn:active{transform:translateY(3px)}.ps-exc{transition:transform .15s}.ps-exc:hover{transform:translateX(3px)}'
    +'@keyframes psRise{from{transform:scaleY(0);opacity:0}to{transform:scaleY(1);opacity:1}}.ps-rise{transform-origin:bottom;animation:psRise .7s cubic-bezier(.2,.9,.3,1.2) both}.ps-tower{transition:transform .2s}.ps-tower:hover{transform:translateY(-5px)}'
    +'.ps-grid{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:14px;align-items:start}@media(max-width:1100px){.ps-grid{grid-template-columns:1fr}}'
    +'.ps-chip{border:1px solid rgba(200,168,75,.4);background:rgba(255,255,255,.05);color:#f1ecda;border-radius:999px;padding:5px 11px;font-weight:800;font-size:11.5px;cursor:pointer;font-family:inherit}.ps-chip.on{background:linear-gradient(180deg,#f7dd8c,#c9a443);color:#1a1d13;border-color:#f7dd8c}'
    +'.ps-board{perspective:1800px}.ps-isla{transform:rotateX(10deg);transform-origin:50% 0;transform-style:preserve-3d}';

  return h('div',{ref:rootRef,style:{padding:'6px 0 40px'}},h('style',null,css),
    hud,excPanel,tablero(),
    h('div',{className:'ps-grid'},
      h('div',{style:{minWidth:0}},
        h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginBottom:10}},
          h('input',{value:busqC,onChange:function(e){setBusqC(e.target.value);},placeholder:'Buscar comuna',style:{padding:'8px 12px',borderRadius:10,border:'1px solid #d8cfae',minWidth:200,fontFamily:'inherit',fontWeight:700}}),
          [['sector','Tablero por sector'],['carga','Por carga'],['sin','Sin mensajero · '+sinCubrir.length]].map(function(o){return h('button',{key:o[0],type:'button',className:'ps-chip'+(vistaC===o[0]?' on':''),onClick:function(){setVistaC(o[0]);},style:vistaC===o[0]?null:{color:'#2b2e20',background:'#fff',borderColor:'#d8cfae'}},o[1]);}),
          h('span',{style:{marginLeft:'auto',display:'flex',gap:6,flexWrap:'wrap'}},btnL('Copiar plan anterior',copiarAnterior,'Repite las asignaciones del último plan guardado'),btnL('Guardar todo como fijas',fijarTodos,'Las asignaciones de hoy pasan a ser la ruta fija de cada mensajero'),btnL('Limpiar',limpiar,'Quita todas las asignaciones del día (pide confirmar)',!asignados.length))),
        h('div',{className:'ps-board'},grupos.map(function(g){var sum=g.l.reduce(function(s,c){return s+c.carga;},0);var cub=g.l.reduce(function(s,c){return s+Math.min(c.carga,cubierto[c.comuna]||0);},0);var sc=SEC_COL[g.t]||K.oro2;
          return h('div',{key:g.t,style:{marginBottom:18,padding:'12px 12px 16px',borderRadius:20,background:'radial-gradient(140% 120% at 0% 0%,'+sc+'26,transparent 55%),linear-gradient(180deg,#22261a,#15180f)',border:'1px solid '+sc+'44',boxShadow:'0 10px 0 '+sc+'22,0 22px 30px -18px rgba(0,0,0,.8)'}},
            h('div',{style:{display:'flex',alignItems:'center',gap:10,margin:'0 4px 12px',color:K.txt}},h('span',{style:{width:12,height:12,borderRadius:4,background:sc,boxShadow:'0 0 12px '+sc}}),
              h('b',{style:{fontFamily:'Bebas Neue',fontSize:21,letterSpacing:2,color:sc}},(vistaC==='sector'?'Sector ':'')+g.t),
              h('span',{style:{fontSize:12,fontWeight:800,color:K.sub}},sum+' para salir'),
              h('div',{style:{flex:1,height:6,borderRadius:3,background:'rgba(255,255,255,.07)',overflow:'hidden',maxWidth:220}},h('div',{style:{width:(sum?Math.round(cub*100/sum):100)+'%',height:'100%',background:cub>=sum?K.verde:K.ambar}})),
              h('span',{style:{fontSize:12,fontWeight:900,color:cub>=sum?K.verde:K.ambar}},(sum?Math.round(cub*100/sum):100)+'%')),
            h('div',{className:'ps-isla',style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(190px,1fr))',gap:12}},g.l.map(casilla)));}))),
      h('div',{ref:sideRef,style:{alignSelf:'stretch',minHeight:sidePos?400:0}},h('div',{style:Object.assign({},caja,sidePos?{position:'fixed',top:sidePos.top,left:sidePos.left,width:sidePos.width,height:sidePos.height,zIndex:50}:{maxHeight:'80vh'},{display:'flex',flexDirection:'column',overflow:'hidden'})},
        h('div',{style:{padding:'12px 14px 8px',borderBottom:'1px solid rgba(255,255,255,.07)'}},
          h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.6,color:K.oro,lineHeight:1}},'Equipo',ayuda('Arrastra un jugador a una comuna del tablero, o tócalo y luego toca las comunas. El anillo es su carga frente a lo que entrega en un día normal. FIJA = tiene ruta de siempre. Tócalo para ver su ficha y guardar su ruta fija.')),
          h('input',{value:busq,onChange:function(e){setBusq(e.target.value);},placeholder:'Buscar mensajero',style:{width:'100%',boxSizing:'border-box',marginTop:8,padding:'7px 10px',borderRadius:9,border:'1px solid rgba(200,168,75,.4)',background:'rgba(0,0,0,.3)',color:K.txt,fontFamily:'inherit'}}),
          h('div',{style:{display:'flex',gap:5,flexWrap:'wrap',marginTop:8}},[['disp','Libres'],['asig','En el plan'],['no','No vienen'],['todos','Todos']].map(function(o){return h('button',{key:o[0],type:'button',className:'ps-chip'+(filMen===o[0]?' on':''),onClick:function(){setFilMen(o[0]);}},o[1]+' · '+nFil[o[0]]);}))),
        h('div',{style:{overflowY:'auto',padding:10}},
          selMen&&M[selMen]?ficha(M[selMen]):null,
          selCom&&h('div',{style:{fontSize:11.5,color:K.oro,fontWeight:800,padding:'0 2px 8px'}},'Recomendados primero para '+tit(selCom)),
          listaM.length?h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(104px,1fr))',gap:8}},listaM.map(jugador)):h('div',{style:{fontSize:12,color:K.sub,padding:12,textAlign:'center'}},filMen==='disp'?'Todos los mensajeros ya están en el plan.':'Sin mensajeros en esta lista.'))))),
    asignados.length>0&&h('div',{style:Object.assign({},caja,{padding:'14px 16px',marginTop:16})},
      h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.6,color:K.oro,marginBottom:8}},'Resumen del plan'),
      h('div',{style:{overflowX:'auto'}},h('table',{style:{width:'100%',borderCollapse:'collapse',fontSize:12.5}},
        h('thead',null,h('tr',null,['Mensajero','Salida','Comunas','Piezas','Ritmo normal','Carga','Estado'].map(function(x,i){return h('th',{key:i,style:{textAlign:i>=3&&i<=5?'right':'left',padding:'7px 8px',fontSize:10.5,letterSpacing:1.2,textTransform:'uppercase',color:K.oro,borderBottom:'1px solid '+K.linea}},x);}))),
        h('tbody',null,asignados.slice().sort(function(a,b){return (cargaMen[b.k]||0)-(cargaMen[a.k]||0);}).map(function(m){var cg=cargaMen[m.k]||0;var pc=Math.round(cg*100/m.cap);
          return h('tr',{key:m.k,onClick:function(){setSelMen(m.k);},style:{cursor:'pointer',color:K.txt,borderBottom:'1px solid rgba(255,255,255,.05)'}},
            h('td',{style:{padding:'7px 8px',fontWeight:900}},tit(m.k),fijas[m.k]?h('span',{style:{marginLeft:6,fontSize:9,fontWeight:900,color:K.lila}},'FIJA'):null),h('td',{style:{padding:'7px 8px'}},m.reg.hora_salida||'—'),
            h('td',{style:{padding:'7px 8px'}},(m.reg.asign||[]).map(function(a){return tit(a.c);}).join(', ')),
            h('td',{style:{padding:'7px 8px',textAlign:'right',fontFamily:'Bebas Neue',fontSize:18}},cg),h('td',{style:{padding:'7px 8px',textAlign:'right'}},m.cap),
            h('td',{style:{padding:'7px 8px',textAlign:'right',fontWeight:900,color:pc>115?K.rojo:pc>=80?K.verde:K.ambar}},pc+'%'),
            h('td',{style:{padding:'7px 8px',color:m.reg.confirmado?K.verde:K.sub,fontWeight:800}},m.reg.confirmado?'Confirmado':'Por confirmar'));})))))
  );
}
window.PlanSalida=PlanSalida;
})();
