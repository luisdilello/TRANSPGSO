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
    Promise.all([db.rpc('plan_salida_datos',{p_fecha:fecha}),db.from('plan_salida').select('*').eq('fecha',fecha)]).then(function(r){
      if(r[0].error){toast('No se pudo cargar: '+r[0].error.message);setCargando(false);return;}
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
  var btn=function(l,f,prim,tt,dis){return h('button',{type:'button',onClick:f,title:tt||'',disabled:dis,style:{border:'1px solid '+(prim?'#f7dd8c':'rgba(200,168,75,.45)'),background:prim?'linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829)':'rgba(255,255,255,.06)',color:prim?'#1a1d13':K.txt,borderRadius:10,padding:'8px 13px',fontWeight:900,fontSize:12.5,cursor:dis?'default':'pointer',opacity:dis?.5:1,fontFamily:'inherit',whiteSpace:'nowrap',boxShadow:prim?'0 3px 0 #8a6a1f':'none'}},l);};
  var ayuda=function(t){return h('span',{title:t,style:{display:'inline-grid',placeItems:'center',width:16,height:16,borderRadius:'50%',border:'1px solid rgba(232,199,102,.6)',color:K.oro,fontSize:10,fontWeight:900,cursor:'help',marginLeft:6,verticalAlign:'middle'}},'?');};
  var kpi=function(l,v,col,sub,tt){return h('div',{className:'ps-kpi',title:tt||'',style:{flex:'1 1 150px',minWidth:140,padding:'12px 14px',borderRadius:14,background:'linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,.02))',border:'1px solid rgba(255,255,255,.08)',transform:'perspective(600px) rotateX(6deg)',transformOrigin:'bottom'}},
    h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1.2,textTransform:'uppercase',color:K.sub}},l),h('div',{style:{fontFamily:'Bebas Neue',fontSize:36,lineHeight:1,color:col||K.txt,textShadow:'0 0 18px '+(col||'#fff')+'44'}},v),sub?h('div',{style:{fontSize:11.5,color:K.sub,fontWeight:700,marginTop:2}},sub):null);};

  // ── paso a paso ──
  var pasos=[
    {ok:totCarga>0,t:'Revisa la carga',d:totCarga+' piezas para salir en '+conCarga.length+' comunas'},
    {ok:mens.some(function(m){return m.reg&&m.reg.disponible===false;})||asignados.length>0,t:'Marca quién no viene',d:'Usa "No viene hoy" en la tarjeta del mensajero'},
    {ok:pctCub>=100&&totCarga>0,t:'Asigna las comunas',d:pctCub+'% cubierto · '+sinCubrir.length+' comunas sin nadie'},
    {ok:avisos.filter(function(a){return a.t!=='azul';}).length===0&&asignados.length>0,t:'Revisa los avisos',d:avisos.length?avisos.length+' avisos':'Sin avisos'},
    {ok:asignados.length>0&&asignados.every(function(m){return m.reg.confirmado;}),t:'Confirma y comparte',d:'Marca Confirmado y copia el plan a WhatsApp'}];

  // ── tablero 3D de cobertura ──
  function tablero(){var secs={};conCarga.forEach(function(c){(secs[c.sec]=secs[c.sec]||[]).push(c);});var orden=Object.keys(secs).sort(function(a,b){return (secs[a][0].orden)-(secs[b][0].orden);});
    var mx=Math.max.apply(null,[10].concat(conCarga.map(function(c){return c.carga;})));var H=130,W=30,D=11;
    return h('div',{style:Object.assign({},caja,{padding:'16px 18px 10px',marginBottom:14,overflow:'hidden'})},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:10,flexWrap:'wrap',marginBottom:6}},
        h('div',null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:2,color:'#fff',lineHeight:1}},'Mapa de cobertura',ayuda('Cada torre es una comuna: su altura es lo que hay para salir. Verde = asignada completa, ámbar = asignada en parte, rojo = nadie asignado. Toca una torre para ir a esa comuna.')),
          h('div',{style:{fontSize:12,color:K.sub,marginTop:3}},'Agrupado por sector, de poniente a sur')),
        h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},[['Cubierta',K.verde],['En parte',K.ambar],['Sin asignar',K.rojo]].map(function(x){return h('span',{key:x[0],style:{display:'inline-flex',alignItems:'center',gap:6,fontSize:11.5,fontWeight:800,color:K.sub,padding:'4px 10px',borderRadius:999,background:'rgba(255,255,255,.05)'}},h('i',{style:{width:9,height:9,borderRadius:3,background:x[1],boxShadow:'0 0 8px '+x[1]}}),x[0]);}))),
      h('div',{style:{overflowX:'auto',paddingBottom:6}},h('div',{style:{display:'flex',alignItems:'flex-end',gap:18,minWidth:'max-content',paddingTop:30}},
        orden.map(function(s){return h('div',{key:s,style:{display:'flex',flexDirection:'column',alignItems:'stretch'}},
          h('div',{style:{display:'flex',alignItems:'flex-end',gap:8,padding:'0 6px'}},secs[s].sort(function(a,b){return a.orden-b.orden;}).map(function(c,j){
            var cu=Math.min(c.carga,cubierto[c.comuna]||0);var col=cu>=c.carga?K.verde:cu>0?K.ambar:K.rojo;var hh=Math.max(10,Math.round(c.carga/mx*H));var sel=selCom===c.comuna;var hv=hover===c.comuna;
            var pila=function(f){return h('div',{style:{position:'absolute',inset:0,display:'flex',flexDirection:'column-reverse',filter:f||'none'}},
              h('div',{style:{flex:cu||0.0001,background:'linear-gradient(90deg,'+col+','+col+'bb)'}}),h('div',{style:{flex:Math.max(0,c.carga-cu)||0.0001,background:'linear-gradient(90deg,'+K.rojo+'99,'+K.rojo+'66)'}}));};
            return h('div',{key:c.comuna,onClick:function(){setSelCom(sel?'':c.comuna);var e=document.getElementById('ps-c-'+c.comuna);if(e&&!sel)e.scrollIntoView({behavior:'smooth',block:'center'});},onMouseEnter:function(){setHover(c.comuna);},onMouseLeave:function(){setHover('');},
              title:tit(c.comuna)+': '+c.carga+' para salir · '+cu+' asignadas',style:{display:'flex',flexDirection:'column',alignItems:'center',cursor:'pointer',width:W+D+12,transform:hv||sel?'translateY(-6px)':'none',transition:'transform .2s'}},
              h('div',{style:{fontFamily:'Bebas Neue',fontSize:17,color:sel?K.oro:'#fff',marginBottom:D+2,textShadow:'0 0 10px '+col+'88'}},c.carga),
              h('div',{className:'ps-rise',style:{position:'relative',width:W,height:hh,marginRight:D,animationDelay:(j*0.04)+'s'}},
                h('div',{style:{position:'absolute',left:0,bottom:0,width:W,height:hh,boxShadow:sel?'0 0 0 2px '+K.oro+',0 0 20px '+K.oro+'99':'none'}},pila()),
                h('div',{style:{position:'absolute',left:W,bottom:0,width:D,height:hh,transform:'skewY(-45deg)',transformOrigin:'left bottom'}},pila('brightness(.55)')),
                h('div',{style:{position:'absolute',left:0,top:-D,width:W,height:D,background:col,filter:'brightness(1.3)',transform:'skewX(-45deg)',transformOrigin:'left bottom'}}),
                h('div',{style:{position:'absolute',left:-6,bottom:-7,width:W+D+12,height:10,borderRadius:'50%',background:'radial-gradient(ellipse,rgba(0,0,0,.55),transparent 70%)'}})),
              h('div',{style:{marginTop:8,fontSize:10,fontWeight:800,color:sel?K.oro:K.sub,textAlign:'center',lineHeight:1.15,height:26,overflow:'hidden',width:W+D+14}},tit(c.comuna)));})),
          h('div',{style:{marginTop:4,height:4,borderRadius:2,background:SEC_COL[s]||'#888',boxShadow:'0 0 10px '+(SEC_COL[s]||'#888')}}),
          h('div',{style:{textAlign:'center',fontSize:10.5,fontWeight:900,letterSpacing:1.2,textTransform:'uppercase',color:SEC_COL[s]||K.sub,marginTop:4}},s));}))));}

  // ── tarjeta de comuna ──
  function tarjetaComuna(c){var L=porCom[c.comuna]||[];var cu=Math.min(c.carga,cubierto[c.comuna]||0);var col=c.carga===0?'rgba(255,255,255,.25)':cu>=c.carga?K.verde:cu>0?K.ambar:K.rojo;var sel=selCom===c.comuna;var dov=dragOver===c.comuna;
    var sug=!L.length&&c.carga>0?candidatos(c.comuna).slice(0,3):[];
    return h('div',{key:c.comuna,id:'ps-c-'+c.comuna,className:'ps-card',
      onClick:function(){if(selMen){var ya=(plan[selMen]&&plan[selMen].asign||[]).some(function(a){return a.c===c.comuna;});if(ya)quitar(selMen,c.comuna);else asignar(selMen,c.comuna,null);return;}setSelCom(sel?'':c.comuna);},
      onDragOver:function(e){e.preventDefault();if(dragOver!==c.comuna)setDragOver(c.comuna);},onDragLeave:function(){setDragOver('');},
      onDrop:function(e){e.preventDefault();setDragOver('');var m=e.dataTransfer.getData('text/ps-men');var de=e.dataTransfer.getData('text/ps-de');if(!m)return;if(de)mover(m,de,c.comuna);else asignar(m,c.comuna,null);},
      style:{position:'relative',padding:'12px 13px 11px',borderRadius:15,cursor:'pointer',background:dov?'linear-gradient(160deg,rgba(232,199,102,.22),rgba(232,199,102,.06))':'linear-gradient(160deg,#272b1d,#191c12)',
        border:'1px solid '+(sel||dov?K.oro:'rgba(255,255,255,.07)'),borderLeft:'4px solid '+col,boxShadow:(sel||dov?'0 0 0 1px '+K.oro+',':'')+'0 14px 22px -16px rgba(0,0,0,.9)',color:K.txt,opacity:c.carga===0?.55:1}},
      h('div',{style:{display:'flex',alignItems:'center',gap:8}},
        c.ruta?h('span',{style:{fontFamily:'JetBrains Mono,monospace',fontSize:10.5,fontWeight:900,padding:'2px 6px',borderRadius:6,background:'rgba(232,199,102,.16)',color:K.oro}},'R'+c.ruta):null,
        h('b',{style:{flex:1,fontSize:13.5,letterSpacing:.3}},tit(c.comuna)),
        h('span',{style:{fontFamily:'Bebas Neue',fontSize:30,lineHeight:.9,color:c.carga?'#fff':K.sub}},c.carga)),
      h('div',{style:{display:'flex',gap:5,flexWrap:'wrap',marginTop:6}},
        [['Bodega',c.bodega,K.azul,'Llegaron y no han salido'],['Reprog.',c.reprog,K.lila,'Reprogramados para volver a salir'],['Por fecha',conFecha?c.por_fecha_vence:0,K.ambar,'Bodega por fecha de entrega que ya vence hoy'],['En ruta',c.en_ruta,K.verde,'Ya están en la calle (no cuentan para la salida)'],['Atrasados',c.bodega_atrasado,K.rojo,'En bodega desde días anteriores'],['Por cobrar',c.por_cobrar,K.oro,'Piezas con cobro contra entrega'],['>10 kg',c.pesados,'#ff9f6b','Piezas pesadas']].filter(function(x){return +x[1]>0;}).map(function(x){
          return h('span',{key:x[0],title:x[3],style:{fontSize:10.5,fontWeight:800,padding:'2px 7px',borderRadius:999,background:x[2]+'22',color:x[2],border:'1px solid '+x[2]+'44'}},x[0]+' '+x[1]);})),
      c.carga>0&&h('div',{style:{height:5,borderRadius:3,background:'rgba(255,255,255,.08)',overflow:'hidden',margin:'8px 0 6px'}},h('div',{style:{width:Math.round(cu*100/c.carga)+'%',height:'100%',background:col,boxShadow:'0 0 8px '+col,transition:'width .4s'}})),
      L.length?h('div',{style:{display:'flex',flexDirection:'column',gap:5,marginTop:4}},L.map(function(a){var m=M[a.m];var ed=editCant&&editCant.m===a.m&&editCant.c===c.comuna;
        return h('div',{key:a.m,draggable:true,onDragStart:function(e){e.stopPropagation();e.dataTransfer.setData('text/ps-men',a.m);e.dataTransfer.setData('text/ps-de',c.comuna);},onClick:function(e){e.stopPropagation();},
          style:{display:'flex',alignItems:'center',gap:7,padding:'4px 6px 4px 4px',borderRadius:10,background:'rgba(255,255,255,.06)',border:'1px solid rgba(255,255,255,.08)',cursor:'grab'}},
          h('span',{style:{width:22,height:22,borderRadius:'50%',background:colorDe(a.m),color:'#111',fontSize:10,fontWeight:900,display:'grid',placeItems:'center',flexShrink:0}},ini(a.m)),
          h('span',{style:{flex:1,fontSize:12,fontWeight:800,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},tit(a.m)),
          m&&!m.af[c.comuna]?h('span',{title:'No ha repartido en esta comuna el último mes',style:{fontSize:10,color:K.azul,fontWeight:900}},'nuevo'):null,
          ed?h('input',{autoFocus:true,type:'number',min:0,defaultValue:a.cant==null?'':a.cant,placeholder:'auto',onBlur:function(e){var v=e.target.value===''?null:Math.max(0,Math.round(+e.target.value||0));setCant(a.m,c.comuna,v);setEditCant(null);},onKeyDown:function(e){if(e.key==='Enter')e.target.blur();if(e.key==='Escape')setEditCant(null);},style:{width:54,padding:'2px 4px',borderRadius:6,border:'1px solid '+K.oro,background:'#111',color:'#fff',fontWeight:800,fontSize:12}})
            :h('span',{onClick:function(e){e.stopPropagation();setEditCant({m:a.m,c:c.comuna});},title:a.cant==null?'Reparto automático. Toca para fijar una cantidad':'Cantidad fija. Toca para cambiarla (vacío = automático)',style:{fontFamily:'Bebas Neue',fontSize:17,color:a.cant==null?K.oro:'#fff',minWidth:24,textAlign:'right',borderBottom:'1px dashed rgba(232,199,102,.5)'}},a._v),
          h('button',{type:'button',title:'Quitar de esta comuna',onClick:function(e){e.stopPropagation();quitar(a.m,c.comuna);},style:{border:'none',background:'none',color:K.sub,cursor:'pointer',fontSize:14,padding:'0 2px'}},'×'));}))
      :c.carga>0?h('div',{style:{marginTop:4}},
        h('div',{style:{fontSize:11,color:K.rojo,fontWeight:800,marginBottom:sug.length?5:0}},'Sin asignar · arrastra un mensajero aquí'),
        sug.length?h('div',{style:{display:'flex',gap:5,flexWrap:'wrap'}},h('span',{style:{fontSize:10.5,color:K.sub,fontWeight:800,alignSelf:'center'}},'Sugeridos:'),sug.map(function(x){
          return h('button',{key:x.m.k,type:'button',title:(x.af?'Repartió '+x.af.n+' piezas aquí el último mes · ':'Sin experiencia aquí · ')+'le quedan ~'+Math.max(0,Math.round(x.libre))+' de capacidad',onClick:function(e){e.stopPropagation();asignar(x.m.k,c.comuna,null);},
            style:{fontSize:11,fontWeight:800,padding:'3px 8px',borderRadius:999,border:'1px solid rgba(95,208,138,.45)',background:'rgba(95,208,138,.12)',color:K.verde,cursor:'pointer',fontFamily:'inherit'}},'+ '+tit(x.m.k).split(' ')[0]+(x.af?' ('+x.af.n+')':''));})):null):null);}

  // ── tarjeta de mensajero ──
  function tarjetaMen(m){var r=m.reg||{};var cg=cargaMen[m.k]||0;var pc=Math.min(130,Math.round(cg*100/m.cap));var no=r.disponible===false;var sel=selMen===m.k;
    var colB=pc>115?K.rojo:pc>=80?K.verde:pc>0?K.ambar:'rgba(255,255,255,.2)';
    return h('div',{key:m.k,draggable:!no,onDragStart:function(e){e.dataTransfer.setData('text/ps-men',m.k);e.dataTransfer.effectAllowed='copyMove';},
      onClick:function(){setSelMen(sel?'':m.k);if(!sel&&selCom){asignar(m.k,selCom,null);setSelCom('');}},
      className:'ps-card',style:{padding:'10px 11px',borderRadius:14,cursor:no?'default':'grab',background:sel?'linear-gradient(160deg,rgba(232,199,102,.24),rgba(232,199,102,.06))':'linear-gradient(160deg,#272b1d,#191c12)',border:'1px solid '+(sel?K.oro:'rgba(255,255,255,.07)'),opacity:no?.5:1,color:K.txt,boxShadow:'0 12px 20px -16px rgba(0,0,0,.9)'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:9}},
        m.foto_url?h('img',{src:m.foto_url,alt:'',style:{width:34,height:34,borderRadius:'50%',objectFit:'cover',border:'2px solid '+colorDe(m.k)}}):h('span',{style:{width:34,height:34,borderRadius:'50%',background:'radial-gradient(circle at 30% 30%,#fff8,'+colorDe(m.k)+')',color:'#111',fontWeight:900,fontSize:12.5,display:'grid',placeItems:'center',flexShrink:0,boxShadow:'0 4px 10px rgba(0,0,0,.5)'}},ini(m.k)),
        h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:900,fontSize:13,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},tit(m.k)),
          h('div',{style:{fontSize:10.5,color:K.sub,fontWeight:700}},(m.capReal?'Ritmo ~'+m.cap+'/día':'Sin historial reciente')+(m.ef!=null?' · Ef. '+m.ef+'%':'')+(m.en_ruta?' · '+m.en_ruta+' en ruta':'')+(m.ent_hoy?' · '+m.ent_hoy+' entregados hoy':''))),
        h('div',{style:{textAlign:'right'}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:24,lineHeight:.9,color:cg?'#fff':K.sub}},cg),h('div',{style:{fontSize:9.5,color:K.sub,fontWeight:800}},'de '+m.cap))),
      h('div',{style:{height:6,borderRadius:3,background:'rgba(255,255,255,.08)',overflow:'hidden',margin:'7px 0 6px'}},h('div',{style:{width:Math.min(100,pc)+'%',height:'100%',background:colB,boxShadow:'0 0 8px '+colB,transition:'width .4s'}})),
      (r.asign||[]).length?h('div',{style:{display:'flex',gap:4,flexWrap:'wrap',marginBottom:5}},r.asign.map(function(a){var x=(porCom[a.c]||[]).find(function(z){return z.m===m.k;});return h('span',{key:a.c,style:{fontSize:10.5,fontWeight:800,padding:'2px 7px',borderRadius:999,background:(SEC_COL[(C[a.c]||{}).sec]||'#888')+'26',color:SEC_COL[(C[a.c]||{}).sec]||K.txt,border:'1px solid '+(SEC_COL[(C[a.c]||{}).sec]||'#888')+'55'}},tit(a.c)+' '+((x&&x._v)||0));})):null,
      h('div',{style:{fontSize:10.5,color:K.sub,fontWeight:700,lineHeight:1.45}},'Conoce: ',(m.comunas||[]).slice(0,4).map(function(z,i){var hay=C[z.c]&&C[z.c].carga>0;return h('span',{key:z.c,style:{color:hay?K.txt:K.sub}},(i?', ':'')+tit(z.c)+' ('+z.n+')');}),!(m.comunas||[]).length?'sin datos':null),
      sel&&h('div',{onClick:function(e){e.stopPropagation();},style:{marginTop:8,paddingTop:8,borderTop:'1px solid rgba(255,255,255,.08)',display:'flex',flexDirection:'column',gap:6}},
        h('div',{style:{fontSize:11,color:K.oro,fontWeight:800}},'Toca las comunas para asignárselas o quitárselas.'),
        h('div',{style:{display:'flex',gap:6,alignItems:'center'}},h('span',{style:{fontSize:11,color:K.sub,fontWeight:800,width:60}},'Salida'),h('input',{type:'time',value:r.hora_salida||'',onChange:function(e){var v=e.target.value;cambiar(m.k,function(x){x.hora_salida=v;});},style:{flex:1,padding:'4px 6px',borderRadius:7,border:'1px solid rgba(200,168,75,.4)',background:'rgba(0,0,0,.3)',color:K.txt,fontFamily:'inherit',colorScheme:'dark'}})),
        h('input',{placeholder:'Nota para este mensajero (ej. pasar a retiro)',defaultValue:r.nota||'',onBlur:function(e){var v=e.target.value.trim();if(v!==(r.nota||''))cambiar(m.k,function(x){x.nota=v;});},style:{padding:'6px 8px',borderRadius:7,border:'1px solid rgba(200,168,75,.4)',background:'rgba(0,0,0,.3)',color:K.txt,fontFamily:'inherit',fontSize:12}}),
        h('div',{style:{display:'flex',gap:6}},
          btn(r.confirmado?'Confirmado':'Confirmar salida',function(){cambiar(m.k,function(x){x.confirmado=!x.confirmado;});},!!r.confirmado,'Marca que el mensajero ya sabe su ruta'),
          btn(no?'Sí viene hoy':'No viene hoy',function(){cambiar(m.k,function(x){x.disponible=!(x.disponible!==false);if(x.disponible===false)x.asign=[];});setSelMen('');}))));}

  // ── listas ──
  var q=sinTilde(busq).toUpperCase();
  var listaM=mens.filter(function(m){if(q&&sinTilde(m.k).indexOf(q)<0)return false;var no=m.reg&&m.reg.disponible===false;var as=m.reg&&(m.reg.asign||[]).length;
    if(filMen==='disp')return !no&&!as&&(m.dias21>0||m.en_ruta>0||m.ent_hoy>0);if(filMen==='asig')return !!as;if(filMen==='no')return no;return true;});
  if(selCom){var cs=candidatos(selCom).map(function(x){return x.m.k;});listaM.sort(function(a,b){var ia=cs.indexOf(a.k),ib=cs.indexOf(b.k);return (ia<0?999:ia)-(ib<0?999:ib);});}
  else listaM.sort(function(a,b){return (b.ent21||0)-(a.ent21||0);});
  var qc=sinTilde(busqC).toUpperCase();
  var listaC=comunas.filter(function(c){return !qc||sinTilde(c.comuna).indexOf(qc)>=0;});
  var grupos=[];
  if(vistaC==='sector'){var gs={};listaC.forEach(function(c){(gs[c.sec]=gs[c.sec]||[]).push(c);});grupos=Object.keys(gs).map(function(s){return {t:s,l:gs[s].sort(function(a,b){return a.orden-b.orden||a.comuna.localeCompare(b.comuna);})};}).sort(function(a,b){return a.l[0].orden-b.l[0].orden;});}
  else grupos=[{t:vistaC==='sin'?'Sin asignar':'Por carga',l:listaC.filter(function(c){return vistaC!=='sin'||(c.carga>0&&!(porCom[c.comuna]||[]).length);}).sort(function(a,b){return b.carga-a.carga;})}];
  var nFil={disp:mens.filter(function(m){return !(m.reg&&m.reg.disponible===false)&&!(m.reg&&(m.reg.asign||[]).length)&&(m.dias21>0||m.en_ruta>0||m.ent_hoy>0);}).length,asig:asignados.length,no:mens.filter(function(m){return m.reg&&m.reg.disponible===false;}).length,todos:mens.length};

  var css='.ps-card{transition:transform .18s ease,box-shadow .18s ease}.ps-card:hover{transform:perspective(700px) rotateX(3deg) translateY(-3px);box-shadow:0 22px 28px -18px rgba(0,0,0,.95)!important}'
    +'@keyframes psRise{from{transform:scaleY(0);opacity:0}to{transform:scaleY(1);opacity:1}}.ps-rise{transform-origin:bottom;animation:psRise .7s cubic-bezier(.2,.9,.3,1.2) both}'
    +'.ps-kpi{transition:transform .25s}.ps-kpi:hover{transform:perspective(600px) rotateX(0deg) translateY(-2px)!important}'
    +'.ps-grid{display:grid;grid-template-columns:minmax(0,1fr) 370px;gap:14px;align-items:start}@media(max-width:1100px){.ps-grid{grid-template-columns:1fr}}'
    +'.ps-chip{border:1px solid rgba(200,168,75,.4);background:rgba(255,255,255,.05);color:#f1ecda;border-radius:999px;padding:5px 11px;font-weight:800;font-size:11.5px;cursor:pointer;font-family:inherit}.ps-chip.on{background:linear-gradient(180deg,#f7dd8c,#c9a443);color:#1a1d13;border-color:#f7dd8c}';

  return h('div',{ref:rootRef,style:{padding:'6px 0 40px'}},h('style',null,css),
    // HERO
    h('div',{style:Object.assign({},caja,{padding:'18px 20px',marginBottom:14,position:'relative',overflow:'hidden'})},
      h('div',{style:{position:'absolute',right:-60,top:-80,width:300,height:300,borderRadius:'50%',background:'radial-gradient(circle,rgba(232,199,102,.18),transparent 65%)',pointerEvents:'none'}}),
      h('div',{style:{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap',alignItems:'flex-start'}},
        h('div',null,h('div',{style:{fontSize:11,fontWeight:900,letterSpacing:2.4,color:K.oro,textTransform:'uppercase'}},'Operaciones · Planificación diaria'),
          h('div',{style:{fontFamily:'Bebas Neue',fontSize:40,letterSpacing:1.5,lineHeight:1,marginTop:2}},'Plan de salida'),
          h('div',{style:{fontSize:13,color:K.sub,fontWeight:700,marginTop:4,textTransform:'capitalize'}},fLarga(fecha)+(hora?' · actualizado '+hora:''))),
        h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}},
          h('input',{type:'date',value:fecha,onChange:function(e){if(e.target.value){setFecha(e.target.value);setSelCom('');setSelMen('');}},style:{padding:'8px 10px',borderRadius:10,border:'1px solid rgba(200,168,75,.45)',background:'rgba(0,0,0,.3)',color:K.txt,fontFamily:'inherit',fontWeight:800,colorScheme:'dark'}}),
          btn('Sugerir plan',sugerir,true,'Asigna las comunas sin cubrir a los mensajeros que más conocen esa comuna, del mismo sector y con capacidad libre'),
          btn('Copiar plan anterior',copiarAnterior,false,'Repite las asignaciones del último plan guardado'),
          btn('WhatsApp',copiarWsp,false,'Copia el plan en texto listo para pegar en el grupo',!asignados.length),
          btn('PDF',pdf,false,'Plan en documento oficial para imprimir o enviar',!asignados.length),
          btn('Actualizar',function(){cargar();},false),
          btn('Limpiar plan',limpiar,false,'Quita todas las asignaciones del día (pide confirmar)',!asignados.length))),
      h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginTop:14}},
        kpi('Para salir',totCarga,'#fff',conCarga.length+' comunas','En bodega + reprogramados'+(conFecha?' + por fecha que vence hoy':'')),
        kpi('Asignado',pctCub+'%',pctCub>=100?K.verde:pctCub>=60?K.ambar:K.rojo,totCub+' piezas'),
        kpi('Sin asignar',totCarga-totCub,totCarga-totCub?K.rojo:K.verde,sinCubrir.length+' comunas sin nadie'),
        kpi('Mensajeros',asignados.length+'/'+disp.length,K.oro,'asignados / disponibles'),
        kpi('Capacidad',capTot,capTot>=totCub?K.verde:K.ambar,'ritmo normal de los asignados','Suma de lo que entregan en un día normal (últimas 3 semanas)'),
        kpi('En ruta ahora',enRutaTot,K.azul,'ya en la calle'))),
    // AYUDA / PASOS + AVISOS
    h('div',{style:Object.assign({},caja,{padding:'12px 16px',marginBottom:14})},
      h('div',{style:{display:'flex',alignItems:'center',gap:10,justifyContent:'space-between',flexWrap:'wrap'}},
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:20,letterSpacing:1.6,color:K.oro}},'Cómo armar el plan',ayuda('Arrastra un mensajero desde la derecha hasta una comuna. También puedes tocar una comuna y después un mensajero (o al revés). El número dorado junto al nombre es el reparto automático; tócalo para fijar una cantidad si una comuna la reparten dos.')),
        h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}},
          h('label',{style:{display:'flex',gap:6,alignItems:'center',fontSize:12,fontWeight:800,color:K.sub,cursor:'pointer'}},h('input',{type:'checkbox',checked:conFecha,onChange:function(e){setConFecha(e.target.checked);}}),'Sumar "por fecha" que vence hoy'),
          btn(verAyuda?'Ocultar ayuda':'Ver ayuda',function(){setVerAyuda(!verAyuda);}))),
      verAyuda&&h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:8,marginTop:10}},pasos.map(function(p,i){
        return h('div',{key:i,style:{display:'flex',gap:9,alignItems:'flex-start',padding:'9px 10px',borderRadius:12,background:p.ok?'rgba(95,208,138,.1)':'rgba(255,255,255,.04)',border:'1px solid '+(p.ok?'rgba(95,208,138,.35)':'rgba(255,255,255,.07)')}},
          h('span',{style:{width:24,height:24,borderRadius:'50%',display:'grid',placeItems:'center',fontWeight:900,fontSize:12,flexShrink:0,background:p.ok?K.verde:'rgba(255,255,255,.1)',color:p.ok?'#0e2a17':K.txt}},p.ok?'✓':String(i+1)),
          h('div',null,h('div',{style:{fontWeight:900,fontSize:12.5}},p.t),h('div',{style:{fontSize:11,color:K.sub,fontWeight:700,marginTop:2}},p.d)));})),
      avisos.length>0&&h('div',{style:{marginTop:10,display:'flex',gap:6,flexWrap:'wrap',maxHeight:110,overflowY:'auto'}},avisos.slice(0,40).map(function(a){var col=a.t==='rojo'?K.rojo:a.t==='ambar'?K.ambar:K.azul;
        return h('button',{key:a.k,type:'button',onClick:a.acc,style:{fontSize:11.5,fontWeight:800,padding:'5px 10px',borderRadius:10,border:'1px solid '+col+'55',background:col+'18',color:col,cursor:'pointer',fontFamily:'inherit',textAlign:'left'}},a.txt);})),
      (selMen||selCom)&&h('div',{style:{marginTop:10,padding:'8px 12px',borderRadius:10,background:'rgba(232,199,102,.14)',border:'1px solid rgba(232,199,102,.4)',fontSize:12.5,fontWeight:800,color:K.oro,display:'flex',justifyContent:'space-between',gap:10,alignItems:'center'}},
        selMen?'Seleccionado '+tit(selMen)+': toca las comunas para asignárselas o quitárselas.':'Seleccionada '+tit(selCom)+': toca un mensajero para asignarlo (arriba están los más recomendados).',
        btn('Listo',function(){setSelMen('');setSelCom('');}))),
    tablero(),
    // GRID principal
    h('div',{className:'ps-grid'},
      h('div',{style:{minWidth:0}},
        h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginBottom:10}},
          h('input',{value:busqC,onChange:function(e){setBusqC(e.target.value);},placeholder:'Buscar comuna',style:{padding:'8px 12px',borderRadius:10,border:'1px solid #d8cfae',minWidth:200,fontFamily:'inherit',fontWeight:700}}),
          [['sector','Por sector'],['carga','Por carga'],['sin','Sin asignar · '+sinCubrir.length]].map(function(o){return h('button',{key:o[0],type:'button',className:'ps-chip'+(vistaC===o[0]?' on':''),onClick:function(){setVistaC(o[0]);},style:vistaC===o[0]?null:{color:'#2b2e20',background:'#fff',borderColor:'#d8cfae'}},o[1]);})),
        grupos.map(function(g){var sum=g.l.reduce(function(s,c){return s+c.carga;},0);var cub=g.l.reduce(function(s,c){return s+Math.min(c.carga,cubierto[c.comuna]||0);},0);
          return h('div',{key:g.t,style:{marginBottom:16}},
            h('div',{style:{display:'flex',alignItems:'center',gap:10,margin:'4px 2px 8px'}},h('span',{style:{width:10,height:10,borderRadius:3,background:SEC_COL[g.t]||K.oro2,boxShadow:'0 0 10px '+(SEC_COL[g.t]||K.oro2)}}),
              h('b',{style:{fontSize:13,letterSpacing:1.6,textTransform:'uppercase',color:'#2b2e20'}},(vistaC==='sector'?'Sector ':'')+g.t),
              h('span',{style:{fontSize:12,fontWeight:700,color:'#6b6e5c'}},sum+' para salir · '+cub+' asignadas'),
              h('div',{style:{flex:1,height:1,background:'linear-gradient(90deg,#d8cfae,transparent)'}})),
            h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(235px,1fr))',gap:10}},g.l.map(tarjetaComuna)));})),
      h('div',{ref:sideRef,style:{alignSelf:'stretch',minHeight:sidePos?400:0}},h('div',{className:'ps-side',style:Object.assign({},caja,sidePos?{position:'fixed',top:sidePos.top,left:sidePos.left,width:sidePos.width,height:sidePos.height,zIndex:50}:{maxHeight:'80vh'},{display:'flex',flexDirection:'column',overflow:'hidden'})},
        h('div',{style:{padding:'12px 14px 8px',borderBottom:'1px solid rgba(255,255,255,.07)'}},
          h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.6,color:K.oro,lineHeight:1}},'Mensajeros',ayuda('Arrastra la tarjeta a una comuna. La barra muestra lo asignado frente a lo que entrega en un día normal (verde = bien cargado, rojo = sobrecargado). "Conoce" son las comunas donde más repartió el último mes.')),
          h('input',{value:busq,onChange:function(e){setBusq(e.target.value);},placeholder:'Buscar mensajero',style:{width:'100%',boxSizing:'border-box',marginTop:8,padding:'7px 10px',borderRadius:9,border:'1px solid rgba(200,168,75,.4)',background:'rgba(0,0,0,.3)',color:K.txt,fontFamily:'inherit'}}),
          h('div',{style:{display:'flex',gap:5,flexWrap:'wrap',marginTop:8}},[['disp','Disponibles'],['asig','Asignados'],['no','No vienen'],['todos','Todos']].map(function(o){return h('button',{key:o[0],type:'button',className:'ps-chip'+(filMen===o[0]?' on':''),onClick:function(){setFilMen(o[0]);}},o[1]+' · '+nFil[o[0]]);}))),
        h('div',{style:{overflowY:'auto',padding:10,display:'flex',flexDirection:'column',gap:8}},
          selCom&&h('div',{style:{fontSize:11.5,color:K.oro,fontWeight:800,padding:'0 2px'}},'Ordenados por recomendación para '+tit(selCom)),
          listaM.length?listaM.map(tarjetaMen):h('div',{style:{fontSize:12,color:K.sub,padding:12,textAlign:'center'}},filMen==='disp'?'No quedan mensajeros disponibles sin asignar.':'Sin mensajeros en esta lista.'))))),
    // RESUMEN
    asignados.length>0&&h('div',{style:Object.assign({},caja,{padding:'14px 16px',marginTop:16})},
      h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.6,color:K.oro,marginBottom:8}},'Resumen del plan'),
      h('div',{style:{overflowX:'auto'}},h('table',{style:{width:'100%',borderCollapse:'collapse',fontSize:12.5}},
        h('thead',null,h('tr',null,['Mensajero','Salida','Comunas','Piezas','Ritmo normal','Carga','Estado'].map(function(x,i){return h('th',{key:i,style:{textAlign:i>=3&&i<=5?'right':'left',padding:'7px 8px',fontSize:10.5,letterSpacing:1.2,textTransform:'uppercase',color:K.oro,borderBottom:'1px solid '+K.linea}},x);}))),
        h('tbody',null,asignados.slice().sort(function(a,b){return (cargaMen[b.k]||0)-(cargaMen[a.k]||0);}).map(function(m){var cg=cargaMen[m.k]||0;var pc=Math.round(cg*100/m.cap);
          return h('tr',{key:m.k,onClick:function(){setSelMen(m.k);},style:{cursor:'pointer',borderBottom:'1px solid rgba(255,255,255,.05)'}},
            h('td',{style:{padding:'7px 8px',fontWeight:900}},tit(m.k)),h('td',{style:{padding:'7px 8px'}},m.reg.hora_salida||'—'),
            h('td',{style:{padding:'7px 8px'}},(m.reg.asign||[]).map(function(a){return tit(a.c);}).join(', ')),
            h('td',{style:{padding:'7px 8px',textAlign:'right',fontFamily:'Bebas Neue',fontSize:18}},cg),h('td',{style:{padding:'7px 8px',textAlign:'right'}},m.cap),
            h('td',{style:{padding:'7px 8px',textAlign:'right',fontWeight:900,color:pc>115?K.rojo:pc>=80?K.verde:K.ambar}},pc+'%'),
            h('td',{style:{padding:'7px 8px',color:m.reg.confirmado?K.verde:K.sub,fontWeight:800}},m.reg.confirmado?'Confirmado':'Por confirmar'));})))))
  );
}
window.PlanSalida=PlanSalida;
})();
