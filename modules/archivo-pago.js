// Archivo de Pago (08-12-2026) -- el archivo de pago semanal de Luis ("Semana NN - ARCHIVO DE PAGO dd-mm AL dd-mm.xlsx")
// dentro del sistema, con las mismas hojas y columnas:
//   DETALLE DE PAGO: MENSAJERO | ENVÍOS | TARIFA | TOTAL SEMANA | TOTAL ADELANTO | DESCUENTO | PRÉSTAMO PENDIENTE | EXTRA | CONSUMO | TOTAL A PAGAR
//     Total semana = envíos entregados en la semana (lunes a domingo, fecha real de entrega) x tarifa del mensajero
//     Préstamo pendiente = Total adelanto − Descuento (pasa como Total adelanto a la semana siguiente)
//     Extra = periferias + extra por comuna (Yosbel) + retiros + extras acordados + premios de ruleta (todo premio con monto: dinero, consumo y bencina se pagan en plata) + extra manual
//     Total a pagar = Total semana − Descuento − Consumo − Siniestros + Extra
//     Siniestros (09-12-2026): se eligen de la tabla siniestros (check = monto completo, o monto parcial); se guardan en
//     datos.sinDesc y se marcan en siniestros.descontado_mensajero_* (acumulado entre semanas).
//   Liquidación por mensajero: detalle individual descargable en PDF o Excel (y todas juntas en ZIP).
//   Tablas al lado: siniestros a descontar (observación), pago extra por periferias, pago extra por retiros, extras acordados.
//   RESUMEN POR CLIENTE, EQUIPOS (jefes de ruta) y BASE DE DATOS NUEVA. Se descarga como Excel con esas hojas.
// Lo que se edita (celdas amarillas) se guarda por semana en archivo_pago_semana.datos. 14-12-2026: check "Semana cerrada" por semana
// (datos.cerrada): bloquea cambios y deja fuera lo pendiente nuevo (va a la semana abierta); se puede quitar para corregir. Antes: nada se bloqueaba; una semana
// ya pagada se puede corregir después. Solo superadmin y rol Administración.
(function(){
if(window.ArchivoPago)return;
var R=React,h=R.createElement,useState=R.useState,useEffect=R.useEffect,useMemo=R.useMemo,useRef=R.useRef;
var A=window.__app||{},db=A.db;
function hoyCL(){return new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function lunesDe(f){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return iso(d);}
function sumar(f,n){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return iso(d);}
function dm(f){return f?f.slice(8,10)+'-'+f.slice(5,7):'';}
function dmy(f){return f?f.split('-').reverse().join('-'):'';}
function norm(n){return String(n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();}
function num(v){var n=parseFloat(String(v==null?'':v).replace(/\./g,'').replace(',','.'));return isNaN(n)?0:n;}
function $$(n){n=Math.round(+n||0);return (n<0?'-':'')+'$'+Math.abs(n).toLocaleString('es-CL');}
function nf(n){return Math.round(+n||0).toLocaleString('es-CL');}
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function infoSemana(lunes){var dom=sumar(lunes,6);var d=new Date(dom+'T12:00:00');var y=d.getFullYear(),m=d.getMonth();
  var p=new Date(y,m,1);p.setDate(1+((7-p.getDay())%7));var n=Math.round((d-p)/(7*864e5))+1;
  var ult=new Date(y,m+1,0);var ultDom=new Date(ult);ultDom.setDate(ult.getDate()-ult.getDay());
  return{num:n,mes:MESES[m],mesIso:iso(new Date(y,m,1)).slice(0,7),desde:lunes,hasta:dom,ultima:iso(ultDom)===dom};}
function rpcTodo(nombre,args){var out=[];function pag(desde){return db.rpc(nombre,args).range(desde,desde+999).then(function(r){if(r.error)throw r.error;out=out.concat(r.data||[]);if((r.data||[]).length===1000)return pag(desde+1000);return out;});}return pag(0);}

// ── estilo: planilla de trabajo con look futurista (cabecera oscura, acentos oro/cian, cifras tabulares) ──
var AZ='#1b2a3a',AZ2='#eef3f8',AM='#fffaf0',BD='#e3e6ea',TX='#1c2128',ORO='#e8c766',CIAN='#38d6c4',OSC='#12161c';
var MONO='JetBrains Mono, "SF Mono", Consolas, monospace';
(function(){if(document.getElementById('ap-css'))return;var st=document.createElement('style');st.id='ap-css';st.textContent=
 '.ap-wrap{--ap-oro:#e8c766;--ap-cian:#38d6c4}'+
 '.ap-tab{position:relative;transition:all .2s}.ap-tab:hover{color:#fff!important;background:rgba(255,255,255,.08)!important}'+
 '.ap-row:hover>td{background:#f4f9ff!important}.ap-row:hover>td.ap-ed{background:#fff3d6!important}'+
 '.ap-ed{position:relative}.ap-ed:hover{box-shadow:inset 0 0 0 1.5px #e8c766}'+
 '.ap-card{transition:transform .2s,box-shadow .2s}.ap-card:hover{transform:translateY(-2px);box-shadow:0 14px 30px -14px rgba(56,214,196,.45)}'+
 '.ap-scroll::-webkit-scrollbar{height:14px;width:14px}.ap-scroll::-webkit-scrollbar-track{background:rgba(43,46,32,.07);border-radius:8px}.ap-scroll::-webkit-scrollbar-thumb{background:#b8963e;border-radius:8px;border:3px solid transparent;background-clip:padding-box;min-height:48px}.ap-scroll::-webkit-scrollbar-thumb:hover{background:#8f7228;background-clip:padding-box}'+
 '@keyframes apPulse{0%{box-shadow:0 0 0 0 rgba(56,214,196,.55)}70%{box-shadow:0 0 0 8px rgba(56,214,196,0)}100%{box-shadow:0 0 0 0 rgba(56,214,196,0)}}'+
 '.ap-dot{width:8px;height:8px;border-radius:9px;background:#38d6c4;animation:apPulse 2s infinite;display:inline-block}'+
 '@keyframes apIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}.ap-in{animation:apIn .35s ease both}';
 document.head.appendChild(st);})();
var MOV=(window.innerWidth||1200)<720;var NW=MOV?150:370;
var thS={background:'linear-gradient(180deg,#1f2d3d,#17222e)',color:'#dfe7ef',fontWeight:800,fontSize:10.5,letterSpacing:.8,padding:'9px 10px',borderBottom:'2px solid '+ORO,textAlign:'left',whiteSpace:'nowrap',position:'sticky',top:0,zIndex:2,textTransform:'uppercase'};
var tdS={padding:'6px 10px',borderBottom:'1px solid '+BD,fontSize:12.5,color:TX,whiteSpace:'nowrap',background:'#fff'};
var tdN=Object.assign({},tdS,{textAlign:'right',fontFamily:MONO,fontVariantNumeric:'tabular-nums',fontSize:12.3});
var tdT=Object.assign({},tdN,{fontWeight:900,background:'linear-gradient(180deg,#1f2d3d,#17222e)',color:ORO,borderBottom:'none',position:'sticky',bottom:0,zIndex:1});
// 14-12-2026: BLOQ = la semana abierta en pantalla está cerrada (check "Semana cerrada"): las celdas no se editan.
var BLOQ=false;
// 18-12-2026: personal que consume pero no se le descuenta en nómina (lo paga aparte). Configurable en configuracion.consumo_no_descuenta
var STAFF_CONS=['LUIS DI LELLO','FERNANDO ZUÑIGA','FERNANDO CHECK','FERNANDOCHECK'];try{db.from('configuracion').select('valor').eq('clave','consumo_no_descuenta').maybeSingle().then(function(r){if(r&&r.data&&Array.isArray(r.data.valor))STAFF_CONS=r.data.valor.map(function(x){return String(x).toUpperCase().trim();});},function(){});}catch(e){}
// Días que el mensajero lleva con el dinero (desde el día en que lo cobró).
function diasR(x){var d=x.desde||x.fecha;return d?Math.max(0,Math.round((new Date(hoyCL()+'T12:00:00')-new Date(String(d).slice(0,10)+'T12:00:00'))/864e5)):0;}
function txtDias(n){return n===0?'hoy':n===1?'1 día':n+' días';}
function ordR(L){return (L||[]).slice().sort(function(a,b){return String(a.desde||a.fecha).localeCompare(String(b.desde||b.fecha))||(+b.monto||0)-(+a.monto||0);});}
function sumaR(L){return (L||[]).reduce(function(a,x){return a+(+x.monto||0);},0);}
function esStaffCons(n){return STAFF_CONS.indexOf(String(n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase())>=0;}
function nomStaff(n){var k=String(n||'').toUpperCase();return /FERNANDO/.test(k)?'FERNANDO ZUÑIGA':k.trim();}
function Celda(p){var _e=useState(false),ed=_e[0],setEd=_e[1];var _v=useState(''),v=_v[0],setV=_v[1];
  var st=Object.assign({},tdN,{background:p.manual?'#fff1cc':AM,cursor:'text',minWidth:p.w||80,borderLeft:'2px solid '+(p.manual?'#f0b429':'rgba(232,199,102,.35)')});
  if(ed)return h('td',{className:'ap-ed',style:Object.assign({},st,{padding:0})},h('input',{autoFocus:true,value:v,onChange:function(e){setV(e.target.value);},
    onBlur:function(){setEd(false);p.onChange(v===''?null:num(v));},onKeyDown:function(e){if(e.key==='Enter')e.target.blur();if(e.key==='Escape'){setEd(false);}},
    style:{width:'100%',boxSizing:'border-box',border:'none',boxShadow:'inset 0 0 0 2px '+CIAN,background:'#fff',padding:'6px 10px',font:'inherit',textAlign:'right',outline:'none'}}));
  if(BLOQ)return h('td',{style:Object.assign({},st,{cursor:'default',background:'#f4f5f7',borderLeft:'2px solid #d5d9df'}),title:'Semana cerrada'},p.money===false?nf(p.valor):$$(p.valor));
  return h('td',{className:'ap-ed',style:st,title:p.title||'Clic para editar',onClick:function(){setV(p.valor==null?'':String(Math.round(p.valor)));setEd(true);}},p.money===false?nf(p.valor):$$(p.valor));}
function CeldaTxt(p){return h('td',{className:'ap-ed',style:Object.assign({},tdS,{background:AM,padding:0,borderLeft:'2px solid rgba(232,199,102,.35)'})},h('input',{value:p.valor||'',placeholder:p.ph||'',readOnly:BLOQ,onChange:function(e){if(!BLOQ)p.onChange(e.target.value);},style:{width:'100%',minWidth:p.w||0,boxSizing:'border-box',border:'none',background:'transparent',padding:'6px 10px',font:'inherit',outline:'none'}}));}
function Btn(p){return h('button',{type:'button',onClick:p.onClick,disabled:p.disabled,title:p.title,style:Object.assign({padding:'8px 14px',borderRadius:10,border:'1px solid '+(p.prim?'rgba(232,199,102,.9)':p.dark?'rgba(255,255,255,.18)':'rgba(28,33,40,.15)'),
  background:p.prim?'linear-gradient(135deg,#f6dd8a,#c9a242)':p.dark?'rgba(255,255,255,.06)':'#fff',color:p.dark?'#e9eef3':'#1c2128',fontWeight:800,fontSize:12.5,cursor:p.disabled?'default':'pointer',opacity:p.disabled?.5:1,fontFamily:'inherit',boxShadow:p.prim?'0 8px 20px -8px rgba(232,199,102,.8)':'none',backdropFilter:p.dark?'blur(6px)':'none'},p.style||{})},p.children);}
function Titulo(p){return h('div',{style:{display:'flex',alignItems:'center',gap:8,background:'linear-gradient(90deg,#17222e,#1f2d3d)',color:'#e9eef3',fontWeight:900,fontSize:11,letterSpacing:1,padding:'9px 12px',textTransform:'uppercase',borderBottom:'2px solid '+ORO}},h('span',{style:{width:4,height:14,borderRadius:3,background:'linear-gradient(180deg,'+ORO+','+CIAN+')'}}),p.children,p.der?h('span',{style:{marginLeft:'auto',fontFamily:MONO,color:ORO,letterSpacing:0}},p.der):null);}
function Caja(p){return h('div',{className:'ap-in',style:Object.assign({background:'#fff',border:'1px solid '+BD,borderRadius:14,overflow:'hidden',boxShadow:'0 10px 30px -18px rgba(18,22,28,.35)'},p.style||{})},p.children);}
function Spark(p){var v=p.valores,mx=Math.max.apply(null,v.concat([1]));return h('div',{style:{display:'flex',alignItems:'flex-end',gap:2,height:22}},v.map(function(x,i){return h('div',{key:i,title:p.etiquetas?p.etiquetas[i]+': '+x:String(x),style:{width:6,height:Math.max(2,Math.round(x/mx*22)),borderRadius:2,background:x?'linear-gradient(180deg,'+CIAN+',#1f8f86)':'#e3e6ea'}});}));}
function Barra(p){var w=p.max?Math.max(0,Math.min(1,p.valor/p.max)):0;return h('div',{style:{height:8,borderRadius:8,background:'#eef1f4',overflow:'hidden'}},h('div',{style:{height:'100%',width:(w*100)+'%',borderRadius:8,background:p.color||'linear-gradient(90deg,'+CIAN+','+ORO+')'}}));}

// 18-12-2026: consumo de la semana: lo consumido (fecha en la semana), lo descontado en esta nómina (desc_semana),
// por día / bloque / mensajero / producto, y aparte el personal (Luis, Fernando) que paga por su cuenta.
// Igualdad por contenido (la base devuelve las claves en otro orden) y mezcla de tres vías: b = última versión común, m = mía, t = la de la base.
function igual(a,b){if(a===b)return true;if(a==null||b==null)return a==null&&b==null;if(typeof a!=='object'||typeof b!=='object')return false;if(Array.isArray(a)!==Array.isArray(b))return false;
  if(Array.isArray(a))return a.length===b.length&&a.every(function(x,i){return igual(x,b[i]);});var K={};Object.keys(a).concat(Object.keys(b)).forEach(function(k){K[k]=1;});return Object.keys(K).every(function(k){return igual(a[k],b[k]);});}
function fusion(b,m,t){if(igual(m,b))return t;if(igual(t,b)||igual(m,t))return m;var ob=function(x){return x&&typeof x==='object'&&!Array.isArray(x);};
  if(ob(m)&&ob(t)){var B=ob(b)?b:{},o={};Object.keys(t).concat(Object.keys(m)).forEach(function(k){if(k in o)return;var v=fusion(B[k],m[k],t[k]);if(v!==undefined)o[k]=v;});return o;}
  if(Array.isArray(m)&&Array.isArray(t)){var A=Array.isArray(b)?b:[],en=function(L,x){return L.some(function(y){return igual(x,y);});};return t.filter(function(x){return !(en(A,x)&&!en(m,x));}).concat(m.filter(function(x){return !en(A,x)&&!en(t,x);}));}
  return m;}
function ConsumoSemana(p){var sem=p.sem;var _d=useState(null),L=_d[0],setL=_d[1];var _s=useState(null),S=_s[0],setS=_s[1];var _v=useState('dia'),vista=_v[0],setVista=_v[1];var _q=useState(''),q=_q[0],setQ=_q[1];var _x=useState(''),dSel=_x[0],setDSel=_x[1];var _b=useState(false),busy=_b[0],setBusy=_b[1];var _ab=useState(''),abSt=_ab[0],setAbSt=_ab[1];
  var COLS='id,mensajero_nombre,monto,fecha,producto,cantidad,precio_unitario,estado,desc_semana,a_descuento,bloque,cobrado_fecha';
  function cargar(){var out=[];function pag(desde){return db.from('consumos_mensajeros').select(COLS).or('and(fecha.gte.'+sem.desde+',fecha.lte.'+sem.hasta+'),desc_semana.eq.'+sem.desde).order('fecha').range(desde,desde+999).then(function(r){if(r.error)throw r.error;out=out.concat(r.data||[]);return (r.data||[]).length===1000?pag(desde+1000):out;});}
    pag(0).then(function(o){setL(o.filter(function(x){return !esStaffCons(x.mensajero_nombre);}));}).catch(function(e){setL([]);p.toast&&p.toast('Consumo: '+(e.message||e));});
    db.from('consumos_mensajeros').select(COLS).in('mensajero_nombre',STAFF_CONS).order('fecha').limit(2000).then(function(r){setS(r.data||[]);});}
  useEffect(cargar,[sem.desde]);
  var dias=[];for(var i=0;i<7;i++)dias.push(sumar(sem.desde,i));var DN=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  var enSem=function(x){var f=String(x.fecha).slice(0,10);return f>=sem.desde&&f<=sem.hasta;};
  var W=(L||[]).filter(enSem);
  var F=W.filter(function(x){return (!dSel||String(x.fecha).slice(0,10)===dSel)&&(!q||(norm(x.mensajero_nombre)+' '+norm(x.producto)+' '+norm(x.bloque)).indexOf(norm(q))>=0);});
  var sum=function(a){return a.reduce(function(t,x){return t+(+x.monto||0);},0);};
  var tot=sum(F),uds=F.reduce(function(a,x){return a+(+x.cantidad||1);},0);
  var desN=(L||[]).filter(function(x){return x.desc_semana===sem.desde;});var desNant=desN.filter(function(x){return !enSem(x);});
  var pendM=W.filter(function(x){return !x.desc_semana&&x.estado!=='pagado';});
  var Sp=(S||[]).filter(function(x){return x.estado!=='pagado';});
  var porDia=dias.map(function(d){var l=W.filter(function(x){return String(x.fecha).slice(0,10)===d;});var m={};l.forEach(function(x){m[norm(x.mensajero_nombre)]=1;});return {d:d,n:l.length,t:sum(l),men:Object.keys(m).length};});
  var mxD=Math.max.apply(null,porDia.map(function(x){return x.t;}).concat([1]));
  var BLQ={bebidas:'Bebidas',pastelitos:'Pastelitos',otros:'Otros'};function nomB(b){return BLQ[String(b||'otros').toLowerCase()]||(b||'Otros');}
  function agrupa(k,src){var o={};(src||F).forEach(function(x){var c=k==='prod'?(x.producto||'Sin producto'):k==='blq'?nomB(x.bloque):norm(x.mensajero_nombre);var r=o[c]=o[c]||{k:c,n:0,u:0,t:0,desc:0,pend:0,dias:{}};r.n++;r.u+=(+x.cantidad||1);r.t+=(+x.monto||0);if(x.desc_semana)r.desc+=(+x.monto||0);else r.pend+=(+x.monto||0);r.dias[String(x.fecha).slice(0,10)]=1;});return Object.keys(o).map(function(c){return o[c];}).sort(function(a,b){return b.t-a.t;});}
  var men=agrupa('men'),prod=agrupa('prod'),blq=agrupa('blq');
  async function marcarStaff(nom,pagar){var ids=(S||[]).filter(function(x){return nomStaff(x.mensajero_nombre)===nom&&(pagar?x.estado!=='pagado':x.cobrado_fecha&&x.cobrado_fecha>=sem.desde);}).map(function(x){return x.id;});if(!ids.length)return;setBusy(true);
    var r=await db.from('consumos_mensajeros').update(pagar?{estado:'pagado',cobrado_fecha:hoyCL(),a_descuento:false,desc_semana:null}:{estado:'pendiente',cobrado_fecha:null}).in('id',ids);setBusy(false);
    if(r.error){p.toast&&p.toast('No se pudo: '+r.error.message);return;}p.toast&&p.toast(pagar?'Marcado como pagado':'Vuelto a pendiente');cargar();}
  function kpi(t,v,s2,c){return h('div',{style:{flex:'1 1 160px',background:'#fff',border:'1px solid '+BD,borderRadius:12,padding:'10px 12px'}},h('div',{style:{fontSize:10,fontWeight:800,letterSpacing:1,color:'#7a8899',textTransform:'uppercase'}},t),h('div',{style:{fontFamily:MONO,fontWeight:900,fontSize:20,color:c||TX,marginTop:2}},v),s2?h('div',{style:{fontSize:11,color:'#7a8899',fontWeight:600}},s2):null);}
  function tab(k,t){var on=vista===k;return h('button',{type:'button',onClick:function(){setVista(k);},style:{padding:'7px 12px',borderRadius:9,border:'1px solid '+(on?ORO:BD),background:on?'#fff6dc':'#fff',fontWeight:800,fontSize:12,cursor:'pointer',color:TX}},t);}
  var tabla=function(cols,rows,tf){return h('div',{style:{overflow:'auto',maxHeight:'44vh',border:'1px solid '+BD,borderRadius:10}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},
    h('thead',null,h('tr',null,cols.map(function(c,i){return h('th',{key:i,style:Object.assign({},thS,{position:'sticky',top:0,textAlign:i?'right':'left'})},c);}))),
    h('tbody',null,rows.map(function(r,i){return h('tr',{key:i},r.map(function(c,j){return h('td',{key:j,style:j?tdN:Object.assign({},tdS,{whiteSpace:'normal'})},c);}));})),
    tf?h('tfoot',null,h('tr',null,tf.map(function(c,j){return h('td',{key:j,style:Object.assign({},tdT,j?{}:{textAlign:'left'})},c);}))):null));};
  var rojo=function(v){return v?h('span',{style:{color:'#b4232a',fontWeight:800}},$$(v)):'$0';};
  var estadoX=function(x){return x.desc_semana?(x.desc_semana===sem.desde?'Descontado esta nómina':'Descontado sem. '+dm(x.desc_semana)):(x.estado==='pagado'?'Pagado':'Pendiente');};
  var cuerpo=!L?h('div',{style:{padding:30,textAlign:'center',color:'#7a8899',fontWeight:700}},'Cargando consumo…'):
    vista==='dia'?tabla(['Día','Mensajeros','Registros','Total',''],porDia.map(function(x,i){return [h('b',{style:{cursor:'pointer'},onClick:function(){setDSel(dSel===x.d?'':x.d);}},DN[i]+' '+dm(x.d)+(dSel===x.d?' (filtro)':'')),nf(x.men),nf(x.n),$$(x.t),h('div',{style:{width:120,marginLeft:'auto'}},h(Barra,{valor:x.t,max:mxD}))];}),['Semana','',nf(W.length),$$(sum(W)),''])
    // 20-12-2026: por bloque muestra también lo de Luis y Fernando de la semana y el total general
    :vista==='blq'?(function(){var Ss=(S||[]).filter(function(x){return enSem(x)&&(!dSel||String(x.fecha).slice(0,10)===dSel)&&(!q||(norm(x.mensajero_nombre)+' '+norm(x.producto)+' '+norm(x.bloque)).indexOf(norm(q))>=0);});
      var sb=agrupa('blq',Ss),mapS={};sb.forEach(function(r){mapS[r.k]=r;});var mapM={};blq.forEach(function(r){mapM[r.k]=r;});
      var ks=Object.keys(Object.assign({},mapM,mapS));var totS=sum(Ss),totG=tot+totS,udsS=Ss.reduce(function(a,x){return a+(+x.cantidad||1);},0);
      var filas=ks.map(function(k){var m=mapM[k]||{n:0,u:0,t:0},st=mapS[k]||{n:0,u:0,t:0};return {k:k,m:m,s:st,t:m.t+st.t,u:m.u+st.u};}).sort(function(a,b){return b.t-a.t;});
      return tabla(['Bloque','Unidades','Mensajeros','Luis y Fernando','Total','% del total'],filas.map(function(r){return [h('b',null,r.k),nf(r.u),$$(r.m.t),r.s.t?h('span',{style:{color:'#b4232a',fontWeight:800}},$$(r.s.t)):'$0',h('b',null,$$(r.t)),(totG?Math.round(r.t/totG*1000)/10:0)+'%'];}),['TOTAL',nf(uds+udsS),$$(tot),$$(totS),$$(totG),'100%']);})()
    :vista==='men'?tabla(['Mensajero','Días','Registros','Total','Descontado','Pendiente'],men.map(function(r){return [r.k,nf(Object.keys(r.dias).length),nf(r.n),$$(r.t),$$(r.desc),rojo(r.pend)];}),['TOTAL · '+men.length,'',nf(F.length),$$(tot),$$(sum(F.filter(function(x){return x.desc_semana;}))),$$(sum(F.filter(function(x){return !x.desc_semana;})))])
    :vista==='prod'?tabla(['Producto','Bloque','Registros','Unidades','Total'],prod.map(function(r){var b=F.find(function(x){return (x.producto||'Sin producto')===r.k;});return [r.k,nomB(b&&b.bloque),nf(r.n),nf(r.u),$$(r.t)];}),['TOTAL · '+prod.length+' productos','',nf(F.length),nf(uds),$$(tot)])
    :vista==='nom'?tabla(['Fecha consumo · mensajero · producto','Cant.','Monto','Semana del consumo'],desN.map(function(x){return [h('span',null,h('b',{style:{fontFamily:MONO}},dmy(String(x.fecha).slice(0,10))),' '+norm(x.mensajero_nombre),h('div',{style:{fontSize:11,color:'#7a8899'}},(x.producto||'')+' · '+nomB(x.bloque))),nf(x.cantidad||1),$$(x.monto),enSem(x)?'Esta semana':'Anterior ('+dm(lunesDe(String(x.fecha).slice(0,10)))+')'];}),['TOTAL descontado en esta nómina','',$$(sum(desN)),''])
    :tabla(['Fecha · mensajero · producto','Cant.','P. unit.','Monto','Estado'],F.map(function(x){return [h('span',null,h('b',{style:{fontFamily:MONO}},dmy(String(x.fecha).slice(0,10))),' '+norm(x.mensajero_nombre),h('div',{style:{fontSize:11,color:'#7a8899'}},(x.producto||'')+' · '+nomB(x.bloque))),nf(x.cantidad||1),$$(x.precio_unitario),$$(x.monto),estadoX(x)];}),['TOTAL',nf(uds),'',$$(tot),'']);
  // personal (no se descuenta en nómina)
  var staff={};(S||[]).forEach(function(x){var k=nomStaff(x.mensajero_nombre);var r=staff[k]=staff[k]||{k:k,pend:0,np:0,sem:0,pagSem:0,blq:{}};if(x.estado!=='pagado'){r.pend+=(+x.monto||0);r.np++;var b=nomB(x.bloque);r.blq[b]=(r.blq[b]||0)+(+x.monto||0);}if(enSem(x))r.sem+=(+x.monto||0);if(x.cobrado_fecha&&x.cobrado_fecha>=sem.desde)r.pagSem+=(+x.monto||0);});
  var staffL=Object.keys(staff).map(function(k){return staff[k];});
  var panelStaff=h('div',{style:{marginTop:14,border:'1px solid #f1c4c4',background:'#fff7f7',borderRadius:12,padding:12}},
    h('div',{style:{fontWeight:900,fontSize:13,color:'#8a1c22',marginBottom:8}},'Personal (no se descuenta en nómina) · por pagar '+$$(sum(Sp))),
    !S?h('div',{style:{color:'#7a8899',fontWeight:700}},'Cargando…'):staffL.length===0?h('div',{style:{color:'#7a8899',fontWeight:700}},'Sin consumos.'):
    h('div',{style:{display:'flex',gap:10,flexWrap:'wrap'}},staffL.map(function(r){var ab=abSt===r.k;var det=(S||[]).filter(function(x){return nomStaff(x.mensajero_nombre)===r.k;}).sort(function(a,b){return String(b.fecha)<String(a.fecha)?-1:1;});
      return h('div',{key:r.k,onClick:function(){setAbSt(ab?'':r.k);},title:'Clic para ver el detalle',style:{flex:ab?'1 1 100%':'1 1 260px',background:'#fff',border:'1px solid '+(ab?'#e2a3a6':'#f1c4c4'),borderRadius:10,padding:'10px 12px',cursor:'pointer'}},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8}},h('b',null,r.k),h('span',{style:{fontFamily:MONO,fontWeight:900,fontSize:18,color:r.pend?'#b4232a':'#0f7a4a'}},$$(r.pend))),
      h('div',{style:{fontSize:11.5,color:'#7a8899',fontWeight:600,marginTop:2}},(r.np?r.np+' consumos pendientes · ':'Al día · ')+'esta semana consumió '+$$(r.sem)),
      Object.keys(r.blq).length?h('div',{style:{fontSize:11.5,fontWeight:700,marginTop:4}},Object.keys(r.blq).map(function(b){return b+' '+$$(r.blq[b]);}).join(' · ')):null,
      h('div',{style:{display:'flex',flexWrap:'wrap',gap:6,marginTop:8,alignItems:'center'},onClick:function(e){e.stopPropagation();}},r.pend?h(Btn,{disabled:busy,onClick:function(){marcarStaff(r.k,true);}},'Marcar pagado'):null,r.pagSem?h(Btn,{disabled:busy,onClick:function(){marcarStaff(r.k,false);}},'Volver a pendiente'):null,
        det.length?[['pdf','PDF'],['xlsx','Excel'],['html','HTML']].map(function(o){return h(Btn,{key:o[0],onClick:function(){exportarStaff(r.k,det,o[0],nomB,p.toast);}},o[1]);}):null,
        h('span',{onClick:function(){setAbSt(ab?'':r.k);},style:{marginLeft:'auto',fontSize:11.5,fontWeight:800,color:'#8a1c22',cursor:'pointer'}},ab?'Ocultar detalle':'Ver detalle ('+det.length+')')),
      ab?h('div',{style:{marginTop:10},onClick:function(e){e.stopPropagation();}},tabla(['Fecha','Producto','Bloque','Cant.','P. unit.','Monto','Estado'],det.map(function(x){return [h('b',{style:{fontFamily:MONO}},dmy(String(x.fecha).slice(0,10))),x.producto||'',nomB(x.bloque),nf(x.cantidad||1),$$(x.precio_unitario),$$(x.monto),x.estado==='pagado'?h('span',{style:{color:'#0f7a4a',fontWeight:800}},'Pagado'+(x.cobrado_fecha?' '+dm(x.cobrado_fecha):'')):h('span',{style:{color:'#b4232a',fontWeight:800}},'Pendiente')];}),['TOTAL · '+det.length,'','',nf(det.reduce(function(a,x){return a+(+x.cantidad||1);},0)),'',$$(det.reduce(function(a,x){return a+(+x.monto||0);},0)),'Pendiente '+$$(r.pend)])):null);})));
  function exportar(){if(!window.XLSX){p.toast&&p.toast('El exportador aún no carga');return;}var wb=XLSX.utils.book_new();var ap=function(n,a){XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(a),n);};
    ap('Por día',[['Día','Mensajeros','Registros','Total']].concat(porDia.map(function(x,i){return [DN[i]+' '+dmy(x.d),x.men,x.n,x.t];})));
    ap('Por bloque',[['Bloque','Registros','Unidades','Total']].concat(blq.map(function(r){return [r.k,r.n,r.u,r.t];})));
    ap('Por mensajero',[['Mensajero','Días','Registros','Total','Descontado','Pendiente']].concat(men.map(function(r){return [r.k,Object.keys(r.dias).length,r.n,r.t,r.desc,r.pend];})));
    ap('Por producto',[['Producto','Registros','Unidades','Total']].concat(prod.map(function(r){return [r.k,r.n,r.u,r.t];})));
    ap('Descontado nómina',[['Fecha consumo','Mensajero','Producto','Bloque','Monto']].concat(desN.map(function(x){return [dmy(String(x.fecha).slice(0,10)),norm(x.mensajero_nombre),x.producto||'',nomB(x.bloque),+x.monto||0];})));
    ap('Personal',[['Persona','Fecha','Producto','Bloque','Monto','Estado']].concat((S||[]).map(function(x){return [nomStaff(x.mensajero_nombre),dmy(String(x.fecha).slice(0,10)),x.producto||'',nomB(x.bloque),+x.monto||0,x.estado==='pagado'?'Pagado '+(x.cobrado_fecha?dmy(x.cobrado_fecha):''):'Pendiente'];})));
    XLSX.writeFile(wb,'Consumo semana '+dm(sem.desde)+' al '+dm(sem.hasta)+'.xlsx');}
  return h('div',{onClick:p.onClose,style:{position:'fixed',inset:0,background:'rgba(10,14,20,.55)',zIndex:9999,display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'4vh 12px',overflow:'auto'}},
    h('div',{onClick:function(e){e.stopPropagation();},style:{background:'#f6f7f9',borderRadius:16,width:'min(1040px,100%)',boxShadow:'0 20px 60px rgba(0,0,0,.35)',overflow:'hidden'}},
      h('div',{style:{background:'linear-gradient(135deg,#12161c,#1f2d3d)',color:'#fff',padding:'16px 20px',display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}},
        h('div',{style:{flex:1}},h('div',{style:{fontSize:11,fontWeight:800,letterSpacing:1.4,color:CIAN}},'CONSUMO DE LA SEMANA'),h('div',{style:{fontFamily:MONO,fontWeight:900,fontSize:22}},dm(sem.desde)+' → '+dm(sem.hasta))),
        h(Btn,{dark:true,onClick:exportar},'Excel'),h(Btn,{dark:true,onClick:p.onClose},'Cerrar')),
      h('div',{style:{padding:16}},
        h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginBottom:12}},
          kpi('Descontado en esta nómina',$$(sum(desN)),nf(desN.length)+' consumos'+(desNant.length?' · '+$$(sum(desNant))+' son de semanas anteriores':''),'#0f7a4a'),
          kpi('Consumido esta semana',$$(sum(W)),nf(W.length)+' registros · '+(function(){var m={};W.forEach(function(x){m[norm(x.mensajero_nombre)]=1;});return Object.keys(m).length;})()+' mensajeros'),
          kpi('Mensajeros sin descontar',$$(sum(pendM)),'consumido esta semana, aún no descontado',sum(pendM)?'#b4232a':TX),
          kpi('Personal por pagar',$$(sum(Sp)),'Luis y Fernando (no va a nómina)',sum(Sp)?'#b4232a':TX),
          kpi('Promedio por día',$$(sum(W)/7),'')),
        h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center',marginBottom:10}},tab('dia','Por día'),tab('blq','Por bloque'),tab('men','Por mensajero'),tab('prod','Por producto'),tab('nom','Descontado en nómina'),tab('det','Detalle'),
          h('input',{value:q,onChange:function(e){setQ(e.target.value);},placeholder:'Buscar mensajero, producto o bloque',style:{marginLeft:'auto',padding:'7px 10px',borderRadius:9,border:'1px solid '+BD,fontSize:12.5,minWidth:200}}),
          dSel?h('button',{type:'button',onClick:function(){setDSel('');},style:{padding:'7px 10px',borderRadius:9,border:'1px solid '+ORO,background:'#fff6dc',fontWeight:800,fontSize:12,cursor:'pointer'}},'Día '+dm(dSel)+' ×'):null),
        cuerpo,panelStaff)));}
// 30-12-2026: consumo de un administrativo en PDF, Excel o HTML: lo pendiente por bloque y por fecha, y aparte lo ya pagado.
function exportarStaff(nom,det,fmt,nomB,toast){
  var m=function(x){return +x.monto||0;},u=function(x){return +x.cantidad||1;},sum=function(l,f){return l.reduce(function(a,x){return a+f(x);},0);},fd=function(x){return String(x.fecha).slice(0,10);};
  var A=det.slice().sort(function(a,b){return fd(a).localeCompare(fd(b))||String(a.producto||'').localeCompare(String(b.producto||''));}),P=A.filter(function(x){return x.estado!=='pagado';}),G=A.filter(function(x){return x.estado==='pagado';});
  if(!A.length){toast&&toast('No hay consumos para exportar');return;}
  var base=P.length?P:G,desde=fd(base[0]),hasta=fd(base[base.length-1]),arch='Consumo '+nom.normalize('NFD').replace(/[\u0300-\u036f]/g,'')+' al '+dmy(hoyCL());
  function porBloque(l){var o={};l.forEach(function(x){var b=nomB(x.bloque);var q=o[b]=o[b]||{b:b,u:0,t:0};q.u+=u(x);q.t+=m(x);});return Object.keys(o).map(function(k){return o[k];}).sort(function(a,b){return b.t-a.t;});}
  if(fmt==='xlsx'){if(!window.XLSX){toast&&toast('El generador de Excel aún no carga, intenta de nuevo');return;}
    var X=window.XLSX,wb=X.utils.book_new(),pes='"$"#,##0';
    function hoja(n,filas,cols,cd){var w=X.utils.aoa_to_sheet(filas);w['!cols']=cols.map(function(c){return{wch:c};});Object.keys(w).forEach(function(k){var mm=/^([A-Z]+)\d+$/.exec(k);if(mm&&cd.indexOf(mm[1])>=0&&w[k].t==='n')w[k].z=pes;});X.utils.book_append_sheet(wb,w,n);}
    var r0=[['CONSUMO DE '+nom],['Al '+dmy(hoyCL())],[],['Bloque','Unidades','Pendiente']];porBloque(P).forEach(function(q){r0.push([q.b,q.u,q.t]);});r0.push(['TOTAL PENDIENTE',sum(P,u),sum(P,m)]);if(G.length)r0.push(['Ya pagado',sum(G,u),sum(G,m)]);hoja('Resumen',r0,[24,12,14],['C']);
    var cab=['Fecha','Producto','Bloque','Cantidad','Precio unitario','Monto','Estado'],fila=function(x){return [dmy(fd(x)),x.producto||'',nomB(x.bloque),u(x),+x.precio_unitario||0,m(x),x.estado==='pagado'?'Pagado'+(x.cobrado_fecha?' '+dmy(String(x.cobrado_fecha).slice(0,10)):''):'Pendiente'];};
    hoja('Pendiente',[cab].concat(P.map(fila)).concat([['TOTAL','','',sum(P,u),'',sum(P,m),'']]),[12,24,14,10,15,12,20],['E','F']);
    if(G.length)hoja('Pagado',[cab].concat(G.map(fila)).concat([['TOTAL','','',sum(G,u),'',sum(G,m),'']]),[12,24,14,10,15,12,20],['E','F']);
    X.writeFile(wb,arch+'.xlsx');return;}
  var w=fmt==='pdf'?window.open('','_blank'):null;
  (window.__docPDF?Promise.resolve():window.loadScriptOnce('doc-pdf','modules/doc-pdf.js')).then(function(){var D=window.__docPDF,e=D.esc,R='text-align:right;font-family:JetBrains Mono,monospace;white-space:nowrap',TN='font-weight:800;background:#2B2E20;color:#fff';
    function th(t,d){return '<th'+(d?' style="text-align:right"':'')+'>'+t+'</th>';}
    function detalle(l,pag){return '<table class="tabla"><thead><tr>'+th('Fecha')+th('Producto')+th('Bloque')+th('Cant.',1)+th('P. unit.',1)+th('Monto',1)+(pag?th('Pagado el'):'')+'</tr></thead><tbody>'+l.map(function(x){return '<tr><td style="white-space:nowrap"><b>'+dmy(fd(x))+'</b></td><td>'+e(x.producto||'')+'</td><td>'+e(nomB(x.bloque))+'</td><td style="'+R+'">'+u(x)+'</td><td style="'+R+'">'+$$(+x.precio_unitario||0)+'</td><td style="'+R+'">'+$$(m(x))+'</td>'+(pag?'<td>'+(x.cobrado_fecha?dmy(String(x.cobrado_fecha).slice(0,10)):'—')+'</td>':'')+'</tr>';}).join('')
      +'<tr><td colspan="3" style="'+TN+'">Total · '+l.length+(l.length===1?' registro':' registros')+'</td><td style="'+TN+';'+R+'">'+sum(l,u)+'</td><td style="'+TN+'"></td><td style="'+TN+';'+R+'">'+$$(sum(l,m))+'</td>'+(pag?'<td style="'+TN+'"></td>':'')+'</tr></tbody></table>';}
    var n=0,c='';if(P.length){c+=D.seccionHTML(++n,'Pendiente por bloque','<table class="tabla"><thead><tr>'+th('Bloque')+th('Unidades',1)+th('Total',1)+'</tr></thead><tbody>'+porBloque(P).map(function(q){return '<tr><td><b>'+e(q.b)+'</b></td><td style="'+R+'">'+q.u+'</td><td style="'+R+'">'+$$(q.t)+'</td></tr>';}).join('')+'<tr><td style="'+TN+'">Total pendiente</td><td style="'+TN+';'+R+'">'+sum(P,u)+'</td><td style="'+TN+';'+R+'">'+$$(sum(P,m))+'</td></tr></tbody></table>');c+=D.seccionHTML(++n,'Detalle pendiente',detalle(P));}
    if(G.length)c+=D.seccionHTML(++n,'Ya pagado',detalle(G,true));
    var html=D.documentoHTML({tipo:'CONSUMO',folio:'CA-'+hoyCL().replace(/-/g,'').slice(2)+'-'+nom.normalize('NFD').replace(/[^A-Z]/g,'').slice(0,6),fechaDoc:dmy(hoyCL()),titulo:'Consumo de '+nom,subtitulo:(P.length?'Pendiente':'Pagado')+' del '+dmy(desde)+' al '+dmy(hasta),
      metaPares:[['Nombre',nom],['Total pendiente',$$(sum(P,m))],['Registros pendientes',String(P.length)],['Ya pagado',$$(sum(G,m))]],cuerpo:c,cierre:'Consumo de pastelitos, bebidas y otros registrado en el Control de consumos. No se descuenta en la nómina de mensajeros.',nombreArchivo:arch.replace(/\s+/g,'_')});
    if(fmt==='html'){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download=arch+'.html';document.body.appendChild(a);a.click();a.remove();return;}
    D.abrir(w,html);}).catch(function(x){try{w&&w.close();}catch(z){}toast&&toast('No se pudo exportar: '+(x&&x.message||x));});
}
function ArchivoPago(props){var toast=props.toast||function(){};
  var _s=useState(function(){try{var g=localStorage.getItem('archivo_pago_semana');if(g)return g;}catch(e){}var l=lunesDe(hoyCL());return sumar(l,-7);}),lunes=_s[0],setLunes=_s[1];
  var sem=infoSemana(lunes);
  // Los retiros se pagan por mes: en la última semana que cierra en el mes, el aviso trae el mes completo (31-12-2026).
  var retHasta=(function(){var m=sem.hasta.slice(0,7);if(sumar(sem.hasta,7).slice(0,7)===m)return sem.hasta;var d=new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7),0));return m+'-'+String(d.getUTCDate()).padStart(2,'0');})();
  var _tpc=useState(3000),tarPC=_tpc[0],setTarPC=_tpc[1];
  useEffect(function(){db.from('configuracion').select('valor').eq('clave','tarifa_por_cobrar').maybeSingle().then(function(r){if(r&&r.data&&+r.data.valor>0)setTarPC(+r.data.valor);},function(){});},[]);
  var _hj=useState('detalle'),hoja=_hj[0],setHoja=_hj[1];
  var _b=useState(null),base=_b[0],setBase=_b[1];var _m=useState([]),mens=_m[0],setMens=_m[1];var _c=useState([]),clis=_c[0],setClis=_c[1];
  var _vc=useState(false),verCons=_vc[0],setVerCons=_vc[1];
  var _co=useState({}),consSis=_co[0],setConsSis=_co[1];var _rt=useState([]),retSis=_rt[0],setRetSis=_rt[1];
  var _d=useState({}),datos=_d[0],setDatos=_d[1];var _pv=useState(null),prev=_pv[0],setPrev=_pv[1];
  var _eq=useState([]),equipos=_eq[0],setEquipos=_eq[1];var _gu=useState(''),guardado=_gu[0],setGuardado=_gu[1];
  var _ab=useState({}),abiertos=_ab[0],setAbiertos=_ab[1];var _q=useState(''),q=_q[0],setQ=_q[1];
  var _pn=useState({}),prevN=_pn[0],setPrevN=_pn[1];var _bq=useState(''),bq=_bq[0],setBq=_bq[1];var _or=useState('nombre'),orden=_or[0],setOrden=_or[1];var _fl=useState('todos'),filtro=_fl[0],setFiltro=_fl[1];var _pz=useState(true),verPivote=_pz[0],setVerPivote=_pz[1];
  var _sn=useState([]),sinSis=_sn[0],setSinSis=_sn[1];var sinOtras=useRef({});var sinVerde=useRef({});
  var _sv=useState('pend'),sinVer=_sv[0],setSinVer=_sv[1];var _sq=useState(''),sinQ=_sq[0],setSinQ=_sq[1];var _zp=useState(false),zipeando=_zp[0],setZipeando=_zp[1];
  var _rfj=useState(null),retFijo=_rfj[0],setRetFijo=_rfj[1];var _rpg=useState(null),retAsk=_rpg[0],setRetAsk=_rpg[1];
  var _ml=useState([]),multSis=_ml[0],setMultSis=_ml[1];var _ru=useState([]),rulSis=_ru[0],setRulSis=_ru[1];var _cl=useState([]),consList=_cl[0],setConsList=_cl[1];var _cp=useState([]),consPend=_cp[0],setConsPend=_cp[1];var _rp=useState([]),rulPend=_rp[0],setRulPend=_rp[1];var _rs=useState({}),selRul=_rs[0],setSelRul=_rs[1];var _tp=useState([]),retPend=_tp[0],setRetPend=_tp[1];
  // 26-12-2026: adelantos anotados en Mis gastos (chat de Luis) para esta semana de pago. Si falla la lectura no se carga la semana:
  // con un adelanto de menos se guardaría mal lo pendiente.
  var _ac=useState({}),adelChat=_ac[0],setAdelChat=_ac[1];
  function leerAdelChat(l){return db.rpc('archivo_adelantos',{p_semana:l}).then(function(r){if(r.error)throw r.error;var o={};(r.data||[]).forEach(function(x){var k=norm(x.mensajero);o[k]=(o[k]||0)+(+x.monto||0);});return o;});}
  var _rd=useState({disp:[],carg:[]}),rend=_rd[0],setRend=_rd[1]; // 24-12-2026: dinero de Por cobrar que el mensajero no ha rendido
  var _su=useState([]),sinUbi=_su[0],setSinUbi=_su[1]; // 28-12-2026: entregados que la sectorización no pudo ubicar
  // 31-12-2026: la semana puede estar abierta en varias pestañas o equipos. Antes de guardar se lee lo que hay en la base y se
  // mezcla solo lo que cambió aquí (fusion): una pestaña abierta de antes ya no borra lo que se guardó desde otra.
  var est=useRef({}),semAct=useRef(null),cola=useRef(Promise.resolve());semAct.current=sem.desde;
  var cargado=useRef(false);var _rc=useState(0),recarga=_rc[0],setRecarga=_rc[1];var cerrRef=useRef(false);var _cc=useState(false),confCerrar=_cc[0],setConfCerrar=_cc[1];var _pa=useState(null),pagoAsk=_pa[0],setPagoAsk=_pa[1];var pagoTras=useRef(null);
  useEffect(function(){try{localStorage.setItem('archivo_pago_semana',lunes);}catch(e){}setPagoAsk(null);pagoTras.current=null;},[lunes]);
  useEffect(function(){var vivo=true;cargado.current=false;if(pubRef)pubRef.current={};setBase(null);setGuardado('');
    Promise.all([
      rpcTodo('archivo_pago_base',{p_desde:sem.desde,p_hasta:sem.hasta}),
      db.from('mensajeros').select('id,ver_detalle_pago,nombre,tarifa,extra_periferia,periferia_paga_a,extra_comuna,extra_comuna_tarifa,extra_comuna_tarifa_periferia,activo'),
      db.from('clientes').select('nombre,tarifa,tarifa_colina,tarifa_ph,tarifa_10kg,tarifa_18kg,paga_iva'),
      db.from('consumos_mensajeros').select('id,mensajero_nombre,monto,fecha,producto,cantidad,precio_unitario,estado,desc_semana,bloque,a_descuento').or('desc_semana.eq.'+sem.desde+',and(a_descuento.eq.true,estado.eq.pendiente,desc_semana.is.null)').limit(3000),
      db.from('retiros').select('id,mensajero,pago_mensajero,piezas,piezas_t2,fecha,cliente,a_pago,pago_semana').or('pago_semana.eq.'+sem.desde+',and(a_pago.eq.true,pago_semana.is.null)').neq('mensajero','').order('fecha',{ascending:true}).limit(5000),
      db.from('archivo_pago_semana').select('datos').eq('semana',sem.desde).maybeSingle(),
      db.from('archivo_pago_semana').select('datos').eq('semana',sumar(sem.desde,-7)).maybeSingle(),
      db.from('usuarios').select('nombre,equipo').eq('rol','jefe_ruta').eq('activo',true),
      rpcTodo('entregados_por_mensajero_comuna',{p_desde:sumar(sem.desde,-7),p_hasta:sumar(sem.desde,-1)}).catch(function(){return [];}),
      db.from('siniestros').select('id,codigo,mensajero,fecha_siniestro,nota,resolucion,pago_cliente,valor,valor_actualizado,cliente,estado_drive,origen,descontado_mensajero,descontado_mensajero_valor,descontado_mensajero_semana').eq('descartado',false).order('fecha_siniestro',{ascending:true}).order('id',{ascending:true}).limit(3000).then(function(r){var L=(r&&r.data)||[];var cs=L.map(function(x){return x.codigo;});var lotes=[];for(var i=0;i<cs.length;i+=200)lotes.push(cs.slice(i,i+200));
        return Promise.all(lotes.map(function(l){return db.from('envios').select('codigo,cliente,valor_siniestro,destinatario,comuna,estado').in('codigo',l).then(function(x){return (x&&x.data)||[];});})).then(function(R){var E={};R.forEach(function(a){a.forEach(function(e){E[e.codigo]=e;});});L.forEach(function(x){x.envios=E[x.codigo]||null;});return {data:L};});}),
      db.from('incidencias').select('id,mensajero,fecha,motivo,monto,nota,descontado,descontado_semana,aprobado_por').eq('estado','multa').gt('monto',0).lte('fecha',sem.hasta).or('descontado.eq.false,descontado_semana.eq.'+sem.desde).order('fecha',{ascending:true}).limit(1000).then(function(r){var L=(r&&r.data)||[];if(!L.length)return [];
        return db.from('reportes_operador').select('incidencia_id,codigo,comentario,decision,decision_monto').in('incidencia_id',L.map(function(x){return x.id;})).then(function(rr){var R={};((rr&&rr.data)||[]).forEach(function(x){(R[x.incidencia_id]=R[x.incidencia_id]||[]).push(x);});L.forEach(function(x){x.reps=R[x.id]||[];});return L;});}).catch(function(){return [];}),
      db.from('ruleta_giros').select('id,mensajero,semana,premio_nombre,premio_detalle,monto,tipo,entregado,pago_semana').gt('monto',0).or('pago_semana.eq.'+sem.desde+',and(entregado.eq.true,pago_semana.is.null)').limit(500).then(function(r){return (r&&r.data)||[];}).catch(function(){return [];}),
      db.from('consumos_mensajeros').select('id,mensajero_nombre,monto,fecha,producto,cantidad,precio_unitario,estado,desc_semana,bloque,a_descuento').eq('estado','pendiente').is('desc_semana',null).eq('a_descuento',false).order('fecha',{ascending:true}).limit(5000).then(function(r){return (r&&r.data)||[];}).catch(function(){return [];}),
      Promise.all([sumar(sem.desde,-7),sumar(sem.desde,-14)].map(function(l){return db.rpc('ruleta_asignar_puestos',{p_lunes:l}).then(function(){},function(){});})).then(function(){return db.from('ruleta_giros').select('id,mensajero,semana,premio_nombre,premio_detalle,monto,tipo,entregado,pago_semana').gt('monto',0).eq('entregado',false).is('pago_semana',null).order('semana',{ascending:true}).limit(500);}).then(function(r){return (r&&r.data)||[];}).catch(function(){return [];}),
      db.from('retiros').select('id,mensajero,pago_mensajero,piezas,piezas_t2,fecha,cliente,a_pago,pago_semana').eq('a_pago',false).is('pago_semana',null).neq('mensajero','').gt('pago_mensajero',0).lte('fecha',retHasta).order('fecha',{ascending:true}).limit(5000).then(function(r){return (r&&r.data)||[];}).catch(function(){return [];}),
      db.rpc('archivo_por_rendir',{p_semana:sem.desde}).then(function(r){return (r&&r.data)||{disp:[],carg:[]};}).catch(function(){return {disp:[],carg:[]};}),
      leerAdelChat(sem.desde),
      // 31-12-2026: monto fijo mensual por retiros (Guillermo) y en qué semana ya se cargó
      Promise.all([db.from('retiros_tarifas').select('mensajero,fijo_mensual,acuerdos').limit(500),db.from('archivo_pago_semana').select('semana,ac:datos->acordados').gte('semana',sumar(sem.desde,-70)).neq('semana',sem.desde)]).then(function(q){var u={};((q[1]&&q[1].data)||[]).forEach(function(w){(w.ac||[]).forEach(function(x){if(x.fijoRet)u[norm(x.m)+'|'+x.fijoRet]=1;});});return (q[0].error||q[1].error)?null:{t:q[0].data||[],u:u};}).catch(function(){return null;})
    ]).then(function(r){if(!vivo)return;setRetFijo(r[17]||null);
      setAdelChat(r[16]||{});
      // Semana cerrada: solo lo que quedó asignado a esta semana; nada pendiente nuevo entra aquí (va a la semana abierta).
      var cerr=!!(((r[5].data||{}).datos||{}).cerrada);
      if(cerr)r[15]={disp:[],carg:(r[15]||{}).carg||[]};setRend(r[15]||{disp:[],carg:[]});
      if(cerr){r[12]=[];r[13]=[];r[14]=[];
        r[3]={data:((r[3].data)||[]).filter(function(x){return x.desc_semana===sem.desde;})};
        r[4]={data:((r[4].data)||[]).filter(function(x){return x.pago_semana===sem.desde;})};
        r[10]=(r[10]||[]).filter(function(x){return x.descontado_semana===sem.desde;});
        r[11]=(r[11]||[]).filter(function(g){return g.pago_semana===sem.desde;});}
      setConsPend((r[12]||[]).filter(function(x){return !esStaffCons(x.mensajero_nombre);}));setRulPend(r[13]||[]);setRetPend(r[14]||[]);
      var sdL=((r[5].data&&r[5].data.datos)||{}).sinDesc||{};var ot={};((r[9]&&r[9].data)||[]).forEach(function(x){ot[x.codigo]=Math.max(0,(+x.descontado_mensajero_valor||0)-(sdL[x.codigo]?(+sdL[x.codigo].monto||0):0));});
      sinOtras.current=ot;setSinSis((r[9]&&r[9].data)||[]);setMultSis(r[10]||[]);setRulSis(r[11]||[]);setConsList(((r[3].data)||[]).filter(function(x){return !esStaffCons(x.mensajero_nombre);}));
      var pn={};(r[8]||[]).forEach(function(x){pn[x.mensajero]=(pn[x.mensajero]||0)+(+x.n||0);});setPrevN(pn);
      setBase(r[0]||[]);setMens((r[1].data)||[]);setClis((r[2].data)||[]);
      var c={};((r[3].data)||[]).filter(function(x){return !esStaffCons(x.mensajero_nombre);}).forEach(function(x){var k=norm(x.mensajero_nombre);c[k]=(c[k]||0)+(+x.monto||0);});setConsSis(c);
      setRetSis((r[4].data)||[]);var D0=(r[5].data&&r[5].data.datos)||{},e0=est.current[sem.desde];if(r[5].error)throw r[5].error;
      var D1=e0&&e0.pend?fusion(e0.base,e0.dat,D0):D0;e0=e0||(est.current[sem.desde]={});e0.pend=!igual(D1,D0);e0.base=D0;e0.dat=D1;setDatos(D1);setPrev((r[6].data&&r[6].data.datos)||null);
      setEquipos(((r[7].data)||[]).filter(function(u){return (u.equipo||[]).length;}));
      setTimeout(function(){cargado.current=true;},0);
    }).catch(function(e){if(vivo){toast('No se pudo cargar la semana: '+(e.message||e));setBase([]);}});
    return function(){vivo=false;};},[lunes,recarga]);
  useEffect(function(){var vivo=true;setSinUbi([]);if(sem.hasta<'2026-12-28')return;
    Promise.resolve(window.__periferia||(window.loadScriptOnce&&window.loadScriptOnce('periferia','modules/periferia.js'))).then(function(){return window.__periferia.entregadosSinUbicar(sem.desde,sem.hasta);}).then(function(l){if(vivo)setSinUbi(l||[]);}).catch(function(){});
    return function(){vivo=false;};},[lunes,recarga]);
  // Si Yohana recibe el dinero mientras tanto, el paquete sale solo de la lista.
  useEffect(function(){var iv=window.__app.intervaloVisible;if(!iv)return;return iv(function(){if(!cargado.current||cerrRef.current)return;db.rpc('archivo_por_rendir',{p_semana:sem.desde}).then(function(r){if(r&&r.data&&!cerrRef.current)setRend(r.data);},function(){});leerAdelChat(sem.desde).then(function(o){if(!cerrRef.current)setAdelChat(function(a){return JSON.stringify(a)===JSON.stringify(o)?a:o;});},function(){});},120000,['rendiciones_cobro'],5000);},[lunes]);
  function bloq(){if(cerrRef.current){if(!bloq.t||Date.now()-bloq.t>1500){bloq.t=Date.now();toast('La semana está cerrada. Quita el check "Semana cerrada" para modificarla.');}return true;}return false;}
  function cerrarSemana(v){var quien=((window.__app||{}).perfil||{}).nombre||'Administración';
    var e=est.current[sem.desde];if(!e)return;var n=JSON.parse(JSON.stringify(e.dat||{}));if(v)n.cerrada={at:new Date().toISOString(),por:quien};else delete n.cerrada;
    clearTimeout(e.t);setGuardado('Guardando…');setConfCerrar(false);e.dat=n;e.pend=true;
    guardarSem(sem.desde).then(function(r){
      if(r.error){setGuardado('No se guardó: '+r.error.message);return;}setGuardado(v?'Semana cerrada':'Semana abierta');setRecarga(function(x){return x+1;});
      toast(v?'Semana cerrada: lo nuevo (consumo, extras, premios) pasa a la semana abierta':'Semana abierta para modificaciones');});}
  function guardarSem(s){var t=cola.current.then(function(){var e=est.current[s];if(!e)return {};
      return db.from('archivo_pago_semana').select('datos').eq('semana',s).maybeSingle().then(function(q){if(q.error)return q;var env=e.dat,m=fusion(e.base,env,(q.data&&q.data.datos)||{});
        return db.from('archivo_pago_semana').upsert({semana:s,datos:m,updated_at:new Date().toISOString()},{onConflict:'semana'}).then(function(r){if(r.error)return r;
          var sigue=e.dat!==env;e.dat=sigue?fusion(env,e.dat,m):m;e.base=m;e.pend=!igual(e.dat,m);if(semAct.current===s&&!igual(m,env))setDatos(e.dat);return r;});});}).catch(function(x){return {error:x};});
    cola.current=t;return t;}
  // Trae lo que se haya guardado desde otra pestaña o equipo mientras esta estaba abierta.
  function traerCambios(){var s=sem.desde,e=est.current[s];if(!e||!cargado.current||e.pend)return;
    db.from('archivo_pago_semana').select('datos').eq('semana',s).maybeSingle().then(function(q){if(q.error||!q.data||e.pend||est.current[s]!==e)return;var srv=q.data.datos||{};if(igual(srv,e.base))return;
      e.dat=fusion(e.base,e.dat,srv);e.base=srv;if(semAct.current===s)setDatos(e.dat);},function(){});}
  useEffect(function(){var iv=window.__app.intervaloVisible;if(!iv)return;return iv(traerCambios,20000);},[lunes]);
  // Fijos de retiros por cargar: el del mes que cierra esta semana y el del mes anterior si quedó sin cargar (desde diciembre 2026).
  function fijosPend(){if(!retFijo||(datos&&datos.cerrada))return [];var ms=[],m1=sem.hasta.slice(0,7);if(sumar(sem.hasta,7).slice(0,7)!==m1)ms.push(m1);ms.push(sumar(m1+'-01',-1).slice(0,7));var ya={};((datos||{}).acordados||[]).forEach(function(x){if(x.fijoRet)ya[norm(x.m)+'|'+x.fijoRet]=1;});var L=[];
    ms.filter(function(x){return x>='2026-12';}).forEach(function(mm){retFijo.t.forEach(function(t){var a=(t.acuerdos||{})[mm]||{};var v=+a.fijo>0?+a.fijo:(a.tarifa!=null?0:+t.fijo_mensual||0);var k=norm(t.mensajero);if(!(v>0)||a.pagado||ya[k+'|'+mm]||retFijo.u[k+'|'+mm])return;L.push({m:k,monto:v,mes:mm});});});return L;}
  function cambiar(fn){if(bloq())return;var s=sem.desde,e=est.current[s];if(!e||!cargado.current)return;var n=JSON.parse(JSON.stringify(e.dat||{}));fn(n);e.dat=n;e.pend=true;setDatos(n);
    clearTimeout(e.t);setGuardado('Guardando…');e.t=setTimeout(function(){guardarSem(s).then(function(r){if(semAct.current===s&&!est.current[s].pend||r.error)setGuardado(r.error?'No se guardó: '+r.error.message:'Guardado');});},700);}
  // Consumos (módulo Consumos): al marcar Pagado, lo pendiente de ese mensajero pasa a PAGADO con DESC. SEMANA = esta semana; al desmarcar, vuelve a PENDIENTE.
  function syncMultas(f,v){if(bloq())return;var ids=v?f.mulL.map(function(x){return x.id;}):multSis.filter(function(x){return norm(x.mensajero)===f.m&&x.descontado_semana===sem.desde;}).map(function(x){return x.id;});if(!ids.length)return;
marcarMultas(ids,v);}
  function marcarMultas(ids,v){if(bloq()||!ids.length)return;var antes=multSis;var pon=function(d,w){setMultSis(function(l){return l.map(function(x){return ids.indexOf(x.id)>=0?Object.assign({},x,{descontado:d(x),descontado_semana:w(x)}):x;});});};
    pon(function(){return !!v;},function(){return v?sem.desde:null;});
    db.rpc('archivo_marcar_multas',{p_ids:ids,p_semana:sem.desde,p_on:!!v}).then(function(r){if(!r.error)return;toast('No se marcaron las multas: '+r.error.message+'. Desmarca y vuelve a marcar Pagado.');var O={};antes.forEach(function(x){O[x.id]=x;});pon(function(x){return (O[x.id]||x).descontado;},function(x){return (O[x.id]||x).descontado_semana;});});}
  // Detalle de pago en la app: se publica al marcar Pagado. Lo ve el mensajero si tiene "App" activo y no está en un equipo; si está en un equipo lo ve su jefe de ruta.
  function enEquipo(m){return equipos.some(function(j){return (j.equipo||[]).map(norm).indexOf(m)>=0;});}
  function verApp(m){var mm=fichaDe(m);return !!(mm&&mm.ver_detalle_pago)&&!enEquipo(m);}
  function publicar(f,v){if(bloq())return;if(!v){db.from('pagos_publicados').delete().eq('semana',sem.desde).eq('mensajero',f.m).then(function(){});return;}
    var o=reciboOpts(f.m);if(!o)return;var doc=Object.assign({},o);delete doc._lin;
    db.from('pagos_publicados').upsert({semana:sem.desde,mensajero:f.m,visible:verApp(f.m),total:f.total,doc:doc,pagado:f.pagado||hoyCL(),updated_at:new Date().toISOString()},{onConflict:'semana,mensajero'}).then(function(r){if(r.error)toast('No se publicó el detalle en la app: '+r.error.message);});}
  // 24-12-2026: la tarifa escrita en la tabla vale solo para esa semana; la que se repite es la de la ficha del mensajero.
  // Un mensajero nuevo parte en 0: la primera tarifa que se escribe aquí queda también en su ficha.
  function fichaDe(m){var l=mens.filter(function(x){return norm(x.nombre)===m;});return l.find(function(x){return x.activo!==false;})||l[0]||null;}
  function tarFicha(m){var x=fichaDe(m);return x?+x.tarifa||0:0;}
  function guardarFicha(m,v){var x=fichaDe(m);if(!x){toast('No encuentro la ficha de '+m+': la tarifa quedó solo en esta semana');return;}
    db.from('mensajeros').update({tarifa:v}).eq('id',x.id).select('id').then(function(r){if(r.error||!(r.data||[]).length){toast('No se guardó en la ficha: '+(r.error?r.error.message:'sin permiso'));return;}
      setMens(function(l){return l.map(function(y){return y.id===x.id?Object.assign({},y,{tarifa:v}):y;});});toast(m+': '+$$(v)+' quedó como su tarifa fija');});}
  function toggleApp(f,v){var mm=fichaDe(f.m);if(!mm){toast('No encuentro la ficha de '+f.m);return;}
    setMens(function(l){return l.map(function(x){return x.id===mm.id?Object.assign({},x,{ver_detalle_pago:v}):x;});});
    db.from('mensajeros').update({ver_detalle_pago:v}).eq('id',mm.id).then(function(r){if(r.error)toast('No se guardó: '+r.error.message);});
    if(f.pagado)db.from('pagos_publicados').update({visible:v&&!enEquipo(f.m)}).eq('semana',sem.desde).eq('mensajero',f.m).then(function(){});}
  function syncRuleta(f,v){if(bloq())return;var L=rulSis.filter(function(g){return norm(g.mensajero)===f.m&&(v?(g.entregado&&!g.pago_semana):g.pago_semana===sem.desde);});if(!L.length)return;
    var cam={pago_semana:v?sem.desde:null};db.from('ruleta_giros').update(cam).in('id',L.map(function(x){return x.id;})).then(function(r){if(r.error)toast('No se actualizó la ruleta: '+r.error.message);else setRulSis(function(l){return l.map(function(x){return L.some(function(y){return y.id===x.id;})?Object.assign({},x,cam):x;});});});}
  function syncRetiros(f,v){if(bloq())return;if(datos.retiros&&datos.retiros.lista&&datos.retiros.lista.length)return;if(!c.retIncl)return;var L=retSis.filter(function(x){return norm(x.mensajero)===f.m&&(v?(x.a_pago&&!x.pago_semana):x.pago_semana===sem.desde);});if(!L.length)return;
    var cam={pago_semana:v?sem.desde:null};db.from('retiros').update(cam).in('id',L.map(function(x){return x.id;})).then(function(r){if(r.error)toast('No se actualizaron los retiros: '+r.error.message);else setRetSis(function(l){return l.map(function(x){return L.some(function(y){return y.id===x.id;})?Object.assign({},x,cam):x;});});});}
  function syncConsumo(f,v){if(bloq())return;if(f.consManual)return;var L=consList.filter(function(x){return norm(x.mensajero_nombre)===f.m&&(v?(x.a_descuento&&x.estado==='pendiente'&&!x.desc_semana):x.desc_semana===sem.desde);});if(!L.length)return;
    var cam=v?{estado:'pagado',desc_semana:sem.desde}:{estado:'pendiente',desc_semana:null};
    db.from('consumos_mensajeros').update(cam).in('id',L.map(function(x){return x.id;})).then(function(r){if(r.error)toast('No se actualizaron los consumos: '+r.error.message);else setConsList(function(l){return l.map(function(x){return L.some(function(y){return y.id===x.id;})?Object.assign({},x,cam):x;});});});}
  function marcarPago(f,v){if(bloq())return;cambiar(function(n){var x=fila(n,f.m);x.pagado=v?hoyCL():null;if(v)x.tarPag=f.tarifa;else delete x.tarPag;});syncConsumo(f,v);syncRetiros(f,v);syncRuleta(f,v);syncMultas(f,v);publicar(f,v);pagarRendir(f,v);if(v&&f.rendD.length)toast(f.m+' queda debiendo '+$$(sumaR(f.rendD))+' por rendir: no se descontó en este pago.');}
  // 27-12-2026: con adelanto y Descuento en $0 se pregunta antes de marcar Pagado. Si ya se escribió un descuento (aunque sea parcial) no pregunta.
  function descPosible(f){return Math.round(Math.min(f.adelanto,Math.max(0,f.total)));}
  function pedirPago(f,v){if(bloq())return;if(v&&f.adelanto>0&&!f.descuento&&descPosible(f)>0){setPagoAsk(f.m);return;}marcarPago(f,v);}
  function descontarYPagar(f){var d=descPosible(f);pagoTras.current={m:f.m,d:d};setPagoAsk(null);cambiar(function(n){fila(n,f.m).descuento=d;});}
  function avisoPago(){var f=pagoAsk&&c.filas.find(function(x){return x.m===pagoAsk;});if(!f||f.pagado||BLOQ)return null;var d=descPosible(f),q=f.adelanto-d;var cerrar=function(){setPagoAsk(null);};
    var ln=function(t,x,b){return h('div',{style:{display:'flex',justifyContent:'space-between',gap:12,padding:'7px 0',borderTop:'1px solid '+BD,fontWeight:b?900:600}},h('span',null,t),h('span',{style:{fontFamily:MONO}},x));};
    return h('div',{onClick:cerrar,style:{position:'fixed',inset:0,background:'rgba(10,14,20,.55)',zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center',padding:16}},h('div',{role:'dialog','aria-label':'Adelanto sin descontar',onClick:function(e){e.stopPropagation();},style:{background:'#fff',color:TX,borderRadius:14,padding:18,width:'100%',maxWidth:400,boxSizing:'border-box',fontSize:13.5,boxShadow:'0 24px 60px -20px rgba(0,0,0,.6)'}},
      h('div',{style:{fontWeight:900,fontSize:16,marginBottom:4}},'¿Le pagas sin descontar el adelanto?'),h('div',{style:{color:'#5b6876',marginBottom:10}},f.m+' tiene un adelanto pendiente y el Descuento está en $0.'),
      ln('Adelanto pendiente',$$(f.adelanto)),ln('Pago si descuentas '+$$(d),$$(f.total-d),true),ln('Pago sin descontar',$$(f.total)),
      h('div',{style:{color:'#5b6876',fontSize:12,margin:'8px 0 12px'}},(q>0?'Descontando ahora, quedan '+$$(q)+' para la semana siguiente. ':'')+'Si quieres cobrar otro monto, cancela y escríbelo en Descuento.'),
      h('div',{style:{display:'flex',flexDirection:'column',gap:8}},h(Btn,{prim:true,onClick:function(){descontarYPagar(f);}},'Descontar '+$$(d)+' y pagar'),h(Btn,{onClick:function(){setPagoAsk(null);marcarPago(f,true);}},'Pagar sin descontar'),h(Btn,{onClick:cerrar},'Cancelar'))));}
  function fila(n,nombre){n.filas=n.filas||{};n.filas[nombre]=n.filas[nombre]||{};return n.filas[nombre];}

  // ── cálculo (igual a las fórmulas del Excel) ──
  var calc=useMemo(function(){if(!base)return null;
    var M={};mens.forEach(function(m){var k=norm(m.nombre);if(!M[k]||m.activo!==false)M[k]=m;});
    var C={};clis.forEach(function(c){C[norm(c.nombre)]=c;});
    var porM={},porC={},porDia={},comunas={};
    base.forEach(function(e){var m=e.mensajero||'SIN MENSAJERO';var o=porM[m]=porM[m]||{n:0,per:0,ph:0,phPer:0,dias:{},com:{}};o.n++;
      var com=e.comuna||'';if(com.indexOf('PERIFERIA')>=0)o.per++;if(com.indexOf('PADRE HURTADO')===0){if(com.indexOf('PERIFERIA')>=0)o.phPer++;else o.ph++;}
      o.dias[e.fecha_entrega]=(o.dias[e.fecha_entrega]||0)+1;var cc=o.com[com]=o.com[com]||{n:0,dias:{}};cc.n++;cc.dias[e.fecha_entrega]=(cc.dias[e.fecha_entrega]||0)+1;comunas[com]=1;});
    var D=datos||{},F=D.filas||{},P=D.periferias||{},prevF=(prev&&prev.filas)||{};
    // periferias
    var perRows=[];var perPagoA={};
    Object.keys(porM).concat(Object.keys(M).filter(function(k){return +M[k].extra_periferia>0&&M[k].activo!==false;})).forEach(function(k){if(perRows.some(function(x){return x.m===k;}))return;
      var o=porM[k]||{per:0};var mm=M[k]||{};var pp=P[k]||{};var tar=pp.tarifa!=null?pp.tarifa:(+mm.extra_periferia||0);var cant=pp.cant!=null?pp.cant:o.per;
      if(!cant&&!tar)return;if(!cant&&!(+mm.extra_periferia>0))return;
      var paga=norm(mm.periferia_paga_a)||k;perRows.push({m:k,auto:o.per,cant:cant,manual:pp.cant!=null,tarifa:tar,total:cant*tar,pagaA:paga!==k?paga:''});perPagoA[paga]=(perPagoA[paga]||0)+cant*tar;});
    perRows.sort(function(a,b){return a.m.localeCompare(b.m);});
    // extra por comuna (ej. Yosbel: Padre Hurtado y Padre Hurtado - Periferia)
    var comRows=[];Object.keys(M).forEach(function(k){var mm=M[k];if(!mm.extra_comuna||!(+mm.extra_comuna_tarifa>0))return;var o=porM[k]||{ph:0,phPer:0};
      var t1=+mm.extra_comuna_tarifa||0,t2=+mm.extra_comuna_tarifa_periferia||t1;var tot=o.ph*t1+o.phPer*t2;comRows.push({m:k,comuna:mm.extra_comuna,n1:o.ph,t1:t1,n2:o.phPer,t2:t2,total:tot});});
    // retiros
    var ret=D.retiros||{};var incl=ret.incluir!=null?ret.incluir:true;var retRows=[];
    if(ret.lista&&ret.lista.length){retRows=ret.lista.map(function(x){return Object.assign({},x,{m:norm(x.m)});});}
    else{var rr={};retSis.forEach(function(x){var k=norm(x.mensajero);var o=rr[k]=rr[k]||{m:k,cant:0,total:0};o.cant+=1;o.total+=(+x.pago_mensajero||0);});retRows=Object.keys(rr).map(function(k){return rr[k];});}
    var retPor={};if(incl)retRows.forEach(function(x){retPor[x.m]=(retPor[x.m]||0)+(+x.total||0);});
    var acord=D.acordados||[];var acPor={};acord.forEach(function(x){var k=norm(x.m);acPor[k]=(acPor[k]||0)+(+x.monto||0);});
    var comPor={};comRows.forEach(function(x){comPor[x.m]=(comPor[x.m]||0)+x.total;});
    // siniestros a descontar (tabla siniestros + lo elegido esta semana)
    var SD=D.sinDesc||{};var sinRows=[],sinPor={},sinCod={};var vistos={};
    sinSis.forEach(function(s){vistos[s.codigo]=1;var ev=s.envios||{};var valor=s.valor_actualizado!=null?+s.valor_actualizado:(s.valor!=null&&+s.valor>0?+s.valor:(+ev.valor_siniestro||0));var otras=sinOtras.current[s.codigo]||0;var esta=0;
      var noDebe=s.resolucion==='sin_descuento'&&!esta;var sa=noDebe?0:Math.max(0,valor-otras);
      sinRows.push({id:s.id,codigo:s.codigo,m:norm(s.mensajero)||'SIN MENSAJERO',fecha:s.fecha_siniestro,cliente:s.cliente||ev.cliente||'',destinatario:ev.destinatario||'',nota:s.nota||'',resolucion:s.resolucion,pago:s.pago_cliente||'no_pagado',estadoSis:ev.estado||'',estadoDrive:s.estado_drive||'',valorOrig:s.valor!=null?+s.valor:null,valorAct:s.valor_actualizado!=null?+s.valor_actualizado:null,valor:valor,otras:otras,saldoAntes:sa,esta:esta,saldo:noDebe?0:Math.max(0,valor-otras-esta),desc:!!s.descontado_mensajero});});
    Object.keys({}).forEach(function(cod){if(vistos[cod])return;var x=SD[cod];sinRows.push({id:null,codigo:cod,m:norm(x.m),fecha:'',cliente:'',destinatario:'',nota:'',valor:+x.monto||0,otras:0,saldoAntes:+x.monto||0,esta:+x.monto||0,saldo:0,desc:false});});
    var rulPor={},rulL={};rulSis.forEach(function(g){var k=norm(g.mensajero);var m=+g.monto||0;if(!m)return;rulPor[k]=(rulPor[k]||0)+m;(rulL[k]=rulL[k]||[]).push(g);});
    var MD=D.multas||{};var mulRows=[],mulPor={},mulL={};
    // 16-12-2026: solo multas aprobadas por Luis con valor (las de Fernando sin aprobar vuelven al Banco).
    multSis.filter(function(x){return (+x.monto||0)>0&&x.aprobado_por&&x.aprobado_por!=='Histórico';}).forEach(function(x){var k=norm(x.mensajero);var yaPag=!!(F[k]&&F[k].pagado);
      // 27-12-2026: si al mensajero ya se le pagó esta semana, una multa aprobada después no toca ese pago: se descuenta en la semana siguiente.
      var inc=x.descontado_semana===sem.desde?true:yaPag?false:(MD[x.id]!=null?!!MD[x.id]:true);// 14-12-2026: toda multa aprobada sin descontar entra sola en la semana abierta (antes solo desde el 30-11)
      var det=(x.reps||[]).map(function(r){return (r.codigo&&r.codigo!=='—'?r.codigo:'')+(r.comentario?(r.codigo?': ':'')+r.comentario:'')+(r.decision==='multa'&&r.decision_monto?' ($'+nf(r.decision_monto)+')':'');}).filter(Boolean);
      var cods=(x.reps||[]).filter(function(r){return r.decision==='multa';}).map(function(r){return {cod:r.codigo&&r.codigo!=='—'?r.codigo:'',com:r.comentario||'',monto:+r.decision_monto||0};});
      var o={id:x.id,m:k,fecha:x.fecha,motivo:x.motivo||'',nota:x.nota||'',det:det,cods:cods,monto:+x.monto||0,inc:inc,pag:yaPag,manual:MD[x.id]!=null};mulRows.push(o);if(inc&&o.monto){mulPor[k]=(mulPor[k]||0)+o.monto;(mulL[k]=mulL[k]||[]).push(o);}});
    // 17-12-2026: lo que se marca en verde esta semana en la tabla de Siniestros pasa solo a la columna Siniestros
    // del mensajero (valor del siniestro). Si escribes un monto a mano en la columna, manda lo escrito.
    var sinSemPor={};sinSis.forEach(function(s){if(!enSemSin(s))return;var k=norm(s.mensajero);var v=+s.descontado_mensajero_valor||0;if(v){sinSemPor[k]=(sinSemPor[k]||0)+v;}});
    Object.keys(sinSemPor).forEach(function(k){sinPor[k]=sinSemPor[k];});
    Object.keys(F).forEach(function(k){if(F[k]&&F[k].siniestros!=null)sinPor[k]=+F[k].siniestros||0;});
    var renPor={},renL={},renD={};(rend.carg||[]).forEach(function(x){var k=norm(x.mensajero);renPor[k]=(renPor[k]||0)+(+x.monto||0);(renL[k]=renL[k]||[]).push(x);});(rend.disp||[]).forEach(function(x){var k=norm(x.mensajero);(renD[k]=renD[k]||[]).push(x);});
    // filas de pago
    var nombres={};Object.keys(porM).forEach(function(k){nombres[k]=1;});Object.keys(F).forEach(function(k){if(F[k]&&F[k].agregado)nombres[k]=1;});
    Object.keys(perPagoA).concat(Object.keys(retPor),Object.keys(acPor),Object.keys(sinPor),Object.keys(mulPor),Object.keys(rulPor),Object.keys(renPor),Object.keys(adelChat)).forEach(function(k){if(k)nombres[k]=1;});
    var filas=Object.keys(nombres).filter(function(k){return !(F[k]&&F[k].oculto);}).map(function(k){var o=porM[k]||{n:0};var f=F[k]||{};var mm=M[k]||{};
      var tar=f.tarifa!=null?f.tarifa:f.tarPag!=null?f.tarPag:(+mm.tarifa||0);var semT=o.n*tar;
      var pf=prevF[k]||{};var prevPend=(prev&&prev._pend&&prev._pend[k]!=null)?prev._pend[k]:(pf.adelanto!=null?pf.adelanto-(pf.descuento||0):0);
      var chatA=adelChat[k]||0;var adel=f.adelanto!=null?f.adelanto:Math.max(0,prevPend)+chatA;var desc=f.descuento||0;
      var exAuto=(perPagoA[k]||0)+(comPor[k]||0)+(retPor[k]||0)+(acPor[k]||0)+(rulPor[k]||0);var extra=exAuto+(f.extra||0);
      var cons=f.consumo!=null?f.consumo:(consSis[k]||0);
      return{m:k,n:o.n,tarifa:tar,tarManual:f.tarifa!=null,semana:semT,adelanto:adel,adelManual:f.adelanto!=null,adelAuto:Math.max(0,prevPend)+chatA,adelChat:chatA,descuento:desc,pendiente:adel-desc,
        extra:extra,extraManual:f.extra||0,exPer:perPagoA[k]||0,exCom:comPor[k]||0,exRet:retPor[k]||0,exAc:acPor[k]||0,exRul:rulPor[k]||0,rulL:rulL[k]||[],consumo:cons,consManual:f.consumo!=null,siniestros:sinPor[k]||0,sinManual:f.siniestros!=null,sinCod:[],multas:mulPor[k]||0,mulL:mulL[k]||[],rendir:renPor[k]||0,rendL:renL[k]||[],rendD:renD[k]||[],
        total:semT-desc-cons-(sinPor[k]||0)-(mulPor[k]||0)-(renPor[k]||0)+extra,nota:f.nota||'',pagado:f.pagado||null,sinTarifa:!tar&&o.n>0};});
    filas.sort(function(a,b){return a.m.localeCompare(b.m);});
    var tot={n:0,semana:0,adelanto:0,descuento:0,pendiente:0,extra:0,consumo:0,siniestros:0,multas:0,rendir:0,total:0};filas.forEach(function(f){Object.keys(tot).forEach(function(k){tot[k]+=(+f[k]||0);});});
    // resumen por cliente
    var tarM={};filas.forEach(function(f){tarM[f.m]=f.tarifa;});
    // 17-12-2026: envíos Por cobrar (monto>0) se cobran con la tarifa Por cobrar (configuración, $3.000), igual que en Cobros a Clientes
    base.forEach(function(e){var c=norm(e.cliente)||'SIN CLIENTE';var cd=C[c]||{};var o=porC[c]=porC[c]||{c:c,n:0,tarifa:+cd.tarifa||0,cobrado:0,pagado:0,nPC:0};var tf=(+e.monto>0)?tarPC:(+cd.tarifa||0);if(+e.monto>0)o.nPC++;o.n++;o.cobrado+=tf;o.pagado+=(tarM[e.mensajero]||0);
      var d=porDia[e.fecha_entrega]=porDia[e.fecha_entrega]||{f:e.fecha_entrega,n:0,cobrado:0,pagado:0};d.n++;d.cobrado+=(+cd.tarifa||0);d.pagado+=(tarM[e.mensajero]||0);});
    var cliRows=Object.keys(porC).map(function(k){var o=porC[k];o.ganancia=o.cobrado-o.pagado;if(o.n)o.tarifa=Math.round(o.cobrado/o.n);return o;}).sort(function(a,b){return b.cobrado-a.cobrado;});
    var dias=Object.keys(porDia).sort().map(function(k){var d=porDia[k];d.ganancia=d.cobrado-d.pagado;return d;});
    var ingreso=cliRows.reduce(function(a,x){return a+x.cobrado;},0),pagado=filas.reduce(function(a,x){return a+x.semana;},0);
    return{porM:porM,filas:filas,tot:tot,perRows:perRows,comRows:comRows,retRows:retRows,retIncl:incl,acord:acord,sinies:D.siniestros||[],sinRows:sinRows,mulRows:mulRows,
      cliRows:cliRows,dias:dias,ingreso:ingreso,pagado:pagado,M:M,perTotalBase:base.filter(function(e){return (e.comuna||'').indexOf('PERIFERIA')>=0;}).length};
  },[base,mens,clis,consSis,retSis,datos,prev,sinSis,multSis,rulSis,tarPC,rend,adelChat]);
  // 11-12-2026: resumen de la semana para Cierre de Mes (se guarda solo cuando cambia el cálculo).
  var resRef=useRef('');
  useEffect(function(){if(!calc||!cargado.current)return;var t=calc.tot;var ex={periferia:0,comision:0,retiros:0,acuerdos:0,ruleta:0,manual:0};
    calc.filas.forEach(function(f){ex.periferia+=f.exPer||0;ex.comision+=f.exCom||0;ex.retiros+=f.exRet||0;ex.acuerdos+=f.exAc||0;ex.ruleta+=f.exRul||0;ex.manual+=f.extraManual||0;});
    var r={desde:sem.desde,hasta:sem.hasta,tot:t,extras:ex,entregas:calc.base?undefined:undefined,mensajeros:calc.filas.length,pagados:calc.filas.filter(function(f){return f.pagado;}).length,
      filas:calc.filas.map(function(f){return{m:f.m,n:f.n,semana:f.semana,extra:f.extra,descuento:f.descuento,consumo:f.consumo,siniestros:f.siniestros,multas:f.multas,rendir:f.rendir,total:f.total,pagado:f.pagado||null};}),at:new Date().toISOString()};
    var k=JSON.stringify([r.tot,r.extras,r.pagados]);if(k===resRef.current)return;
    var tm=setTimeout(function(){resRef.current=k;db.from('archivo_pago_semana').upsert({semana:sem.desde,resumen:r},{onConflict:'semana'}).then(function(x){if(x.error)console.warn('resumen cierre',x.error.message);});},2500);
    return function(){clearTimeout(tm);};},[calc]);

  // Al elegir «Descontar y pagar», se marca Pagado recién cuando el descuento ya está en el cálculo (así el recibo sale con él).
  useEffect(function(){var t=pagoTras.current;if(!t||!calc)return;var f=calc.filas.find(function(x){return x.m===t.m;});if(!f||f.descuento!==t.d)return;pagoTras.current=null;if(!f.pagado)marcarPago(f,true);},[calc]);
  // Si cambia algo de un mensajero ya pagado, su detalle publicado en la app se actualiza solo.
  var pubRef=useRef({}),pubChk=useRef('');
  // 31-12-2026: si una fila Pagada no tiene su detalle publicado (se desmarcó y volvió a marcar por fuera), se publica al abrir la semana.
  useEffect(function(){if(!calc||!cargado.current||cerrRef.current||pubChk.current===sem.desde)return;var s=sem.desde;var t=setTimeout(function(){if(pubChk.current===s)return;pubChk.current=s;
    db.from('pagos_publicados').select('mensajero').eq('semana',s).then(function(q){if(q.error)return;var ya={};(q.data||[]).forEach(function(x){ya[norm(x.mensajero)]=1;});calc.filas.forEach(function(f){if(f.pagado&&!ya[f.m])publicar(f,true);});});},3000);return function(){clearTimeout(t);};},[calc]);
  useEffect(function(){if(!calc||!cargado.current)return;var t=setTimeout(function(){calc.filas.forEach(function(f){if(!f.pagado)return;var k=f.m,sig=f.total+'|'+f.extra+'|'+f.consumo+'|'+f.siniestros+'|'+f.multas+'|'+f.descuento+'|'+f.adelanto+'|'+f.rendir;if(pubRef.current[k]===undefined){pubRef.current[k]=sig;return;}if(pubRef.current[k]!==sig){pubRef.current[k]=sig;publicar(f,true);}});},2500);return function(){clearTimeout(t);};},[calc]);
  // Guarda lo pendiente de cada mensajero para que la semana siguiente lo traiga como "Total adelanto".
  useEffect(function(){if(!calc||!cargado.current)return;var pend={};calc.filas.forEach(function(f){if(f.pendiente)pend[f.m]=f.pendiente;});
    var ant=(datos&&datos._pend)||{};if(JSON.stringify(pend)!==JSON.stringify(ant)&&(Object.keys(pend).length||Object.keys(ant).length))cambiar(function(n){n._pend=pend;});},[calc]);
  var titulo='Semana '+String(sem.num).padStart(2,'0')+' - ARCHIVO DE PAGO '+dm(sem.desde)+' AL '+dm(sem.hasta);

  // ── descarga Excel con las mismas hojas ──
  function descargar(){if(!calc)return;if(!window.XLSX){toast('El lector de Excel aún no carga');return;}
    var X=window.XLSX,wb=X.utils.book_new();
    function hoja(nombre,aoa,anchos){var ws=X.utils.aoa_to_sheet(aoa);if(anchos)ws['!cols']=anchos.map(function(w){return{wch:w};});X.utils.book_append_sheet(wb,ws,nombre);}
    var det=[['PAGO TOTAL DE MENSAJEROS CON DESCUENTOS',calc.tot.total,'PRESTAMOS O ADELANTOS',calc.tot.pendiente,'PAGO TOTAL DE MENSAJEROS',calc.tot.semana],[],
      ['MENSAJEROS','ENVÍOS','TARIFA','TOTAL SEMANA','TOTAL ADELANTO','DESCUENTO','PRESTAMO PENDIENTE','EXTRA','CONSUMO','SINIESTROS','MULTAS','POR RENDIR','TOTAL A PAGAR','OBSERVACIÓN']];
    calc.filas.forEach(function(f){det.push([f.m,f.n,f.tarifa,f.semana,f.adelanto,f.descuento,f.pendiente,f.extra,f.consumo,f.siniestros,f.multas,f.rendir,f.total,f.nota]);});
    det.push(['TOTAL',calc.tot.n,'',calc.tot.semana,calc.tot.adelanto,calc.tot.descuento,calc.tot.pendiente,calc.tot.extra,calc.tot.consumo,calc.tot.siniestros,calc.tot.multas,calc.tot.rendir,calc.tot.total]);
    det.push([]);det.push(['PAGO EXTRA POR PERIFERIAS']);det.push(['Mensajero','Cant. Periferias','Tarifa por Periferia (CLP)','Total a Pagar (CLP)','Se paga a']);
    calc.perRows.forEach(function(x){det.push([x.m,x.cant,x.tarifa,x.total,x.pagaA]);});
    calc.comRows.forEach(function(x){det.push([x.m+' ('+x.comuna+')',x.n1+x.n2,'',x.total,'']);});
    det.push([]);det.push(['PAGO EXTRA POR RETIROS'+(calc.retIncl?'':' (no incluido esta semana)')]);det.push(['Mensajero','Total retiros','Total a pagar']);
    calc.retRows.forEach(function(x){det.push([x.m,x.cant,x.total]);});
    det.push([]);det.push(['EXTRAS ACORDADOS CON MENSAJEROS (CLP)']);calc.acord.forEach(function(x){det.push([norm(x.m),x.monto,x.nota||'']);});
    det.push([]);det.push(['SINIESTROS DESCONTADOS ESTA SEMANA']);det.push(['Código','Mensajero','Fecha','Cliente','Valor','Descontado antes','Descontado esta semana','Saldo']);calc.sinRows.filter(function(x){return x.esta>0;}).forEach(function(x){det.push([x.codigo,x.m,dmy(x.fecha),x.cliente,x.valor,x.otras,x.esta,x.saldo]);});
    calc.sinies.forEach(function(x){det.push([x.codigo,norm(x.m),'','(nota)','','',x.monto,'']);});
    det.push([]);det.push(['MULTAS (INCIDENCIAS) DE LA SEMANA']);det.push(['Fecha','Mensajero','Falta','Detalle','Monto','Se descuenta']);calc.mulRows.forEach(function(x){(x.cods&&x.cods.length?x.cods:[{cod:'',com:x.det.join(' | '),monto:x.monto}]).forEach(function(cd){det.push([dmy(x.fecha),x.m,x.motivo,(cd.cod?cd.cod+(cd.com?': ':''):'')+(cd.com||''),cd.monto,x.inc?'Sí':'No']);});});
    if(calc.tot.rendir){det.push([]);det.push(['DINERO POR RENDIR DESCONTADO ESTA SEMANA']);det.push(['Mensajero','Código','Cliente','Fecha','Monto','Acta']);calc.filas.forEach(function(f){f.rendL.forEach(function(x){det.push([f.m,(x.codigos||[]).join(', '),x.cliente||'',dmy(x.fecha),+x.monto||0,x.acta||'']);});});}
    hoja('DETALLE DE PAGO',det,[24,9,12,14,14,12,14,12,10,12,10,12,14,30]);
    var res=[['RESUMEN SEMANAL DE OPERACIÓN'],['Período: '+dmy(sem.desde)+' al '+dmy(sem.hasta)+' · '+nf(base.length)+' envíos procesados'],[],
      ['ENVÍOS TOTALES','INGRESO COBRADO','PAGADO A MENSAJEROS','GANANCIA BRUTA','MARGEN BRUTO'],[base.length,calc.ingreso,calc.pagado,calc.ingreso-calc.pagado,calc.ingreso?(calc.ingreso-calc.pagado)/calc.ingreso:0],[],
      ['Cliente','Cantidad de Envíos','Tarifa Cobrada por Envío (CLP)','Producción Cobrada (CLP)','Pagado a mensajeros','Ganancia','% del Total']];
    calc.cliRows.forEach(function(x){res.push([x.c,x.n,x.tarifa,x.cobrado,x.pagado,x.ganancia,calc.ingreso?x.cobrado/calc.ingreso:0]);});
    res.push([]);res.push(['Despachador','Cantidad de Envíos','Tarifa Pagada por Envío (CLP)','Total Producción (CLP)','Días Trabajados','Envíos por Día']);
    calc.filas.filter(function(f){return f.n;}).sort(function(a,b){return b.semana-a.semana;}).forEach(function(f){var dd=Object.keys((calc.porM[f.m]||{}).dias||{}).length;res.push([f.m,f.n,f.tarifa,f.semana,dd,dd?f.n/dd:0]);});
    res.push([]);res.push(['Fecha','Envíos','Cobrado','Pagado','Ganancia']);calc.dias.forEach(function(d){res.push([dmy(d.f),d.n,d.cobrado,d.pagado,d.ganancia]);});
    hoja('RESUMEN POR CLIENTE',res,[26,12,14,16,16,14,10]);
    equipos.forEach(function(j){var eq=(j.equipo||[]).map(norm);var aoa=[['RESUMEN '+j.nombre],['Semana del '+dmy(sem.desde)+' al '+dmy(sem.hasta)],[],['Mensajero','Envíos','Tarifa por envío','Total semana','Adelanto','Descuento adelanto','Préstamo pendiente','Extra','Ruleta','Consumo','Siniestros','Multas','Por rendir','Total a pagar']];
      calc.filas.filter(function(f){return eq.indexOf(f.m)>=0;}).forEach(function(f){aoa.push([f.m,f.n,f.tarifa,f.semana,f.adelanto,f.descuento,f.pendiente,(+f.extra||0)-(+f.exRul||0),+f.exRul||0,f.consumo,f.siniestros,f.multas,f.rendir,f.total]);});
      hoja(String(j.nombre).slice(0,31),aoa,[22,9,12,14,12,14,14,12,10,14]);});
    var bd=[['#','Código','Cliente','Destinatario','Comuna','Mensajero','Estado','Fecha Recepción','Fecha Entrega','Sección','P/U Cliente','P/U Delivery','Ganancia']];
    var Cm={};clis.forEach(function(c){Cm[norm(c.nombre)]=+c.tarifa||0;});var Tm={};calc.filas.forEach(function(f){Tm[f.m]=f.tarifa;});
    base.forEach(function(e,i){var pc=Cm[norm(e.cliente)]||0,pd=Tm[e.mensajero]||0;bd.push([i+1,e.codigo,e.cliente,e.destinatario,e.comuna,e.mensajero,'Entregado',dmy(e.fecha),dmy(e.fecha_entrega),e.seccion||'',pc,pd,pc-pd]);});
    hoja('BASE DE DATOS NUEVA',bd,[6,15,18,24,22,22,10,12,12,10,10,10,10]);
    X.writeFile(wb,titulo+'.xlsx');}

  if(!base||!calc)return h('div',{className:'info-banner',style:{margin:20}},'Cargando la semana del '+dmy(sem.desde)+' al '+dmy(sem.hasta)+'…');
  var c=calc;

  // ── encabezado (banda oscura con indicadores de la semana) ──
  var hojas=[['detalle','Detalle de pago'],['resumen','Resumen por cliente']].concat(equipos.map(function(j){return ['eq:'+j.nombre,j.nombre];})).concat([['base','Base de datos']]);
  var prevTot=Object.keys(prevN).reduce(function(a,k){return a+prevN[k];},0);
  var prevPago=Object.keys(prevN).reduce(function(a,k){var f=c.filas.find(function(x){return x.m===k;});var t=f?f.tarifa:+((c.M[k]||{}).tarifa||0);return a+prevN[k]*t;},0);
  function delta(a,b){if(!b)return null;var d=(a-b)/b*100;return h('span',{style:{fontSize:11,fontWeight:800,color:d>=0?CIAN:'#ff8f86',marginLeft:6}},(d>=0?'▲ ':'▼ ')+Math.abs(d).toFixed(1)+'%');}
  var pagados=c.filas.filter(function(f){return f.pagado;}),porPagar=c.filas.filter(function(f){return !f.pagado&&f.total;});
  var kpis=[
    ['Total a pagar',$$(c.tot.total),porPagar.length+' por pagar · '+pagados.length+' pagados',ORO],
    ['Total semana',$$(c.tot.semana),'envíos × tarifa',null,delta(c.tot.semana,prevPago)],
    ['Envíos entregados',nf(c.tot.n),'semana anterior '+nf(prevTot),null,delta(c.tot.n,prevTot)],
    ['Costo por envío',$$(c.tot.n?(c.tot.semana+c.tot.extra)/c.tot.n:0),'promedio con extras',CIAN],
    ['Extras',$$(c.tot.extra),'periferias, retiros, ruleta y acordados'],
    ['Adelantos pendientes',$$(c.tot.pendiente),c.filas.filter(function(f){return f.pendiente;}).length+' mensajeros','#ffb86b']];
  var alertas=[];
  c.filas.forEach(function(f){if(f.sinTarifa)alertas.push(['err',f.m+' tiene envíos y no tiene tarifa']);if(f.total<0)alertas.push(['err',f.m+' queda con total negativo ('+$$(f.total)+')']);});
  c.filas.forEach(function(f){if(f.rendD.length&&!f.pagado&&f.n)alertas.push(['warn',f.m+' tiene '+$$(sumaR(f.rendD))+' por rendir sin descontar']);});
  var difPer=c.perRows.reduce(function(a,x){return a+x.cant;},0)-c.perTotalBase;if(difPer)alertas.push(['warn','Periferias: '+difPer+' de diferencia con la base']);
  if(sinUbi.length){var su={};sinUbi.forEach(function(e){var k=norm(e.mensajero)||'Sin mensajero';su[k]=(su[k]||0)+1;});alertas.unshift(['warn',(sinUbi.length>1?sinUbi.length+' entregas sin ubicar: pueden ser periferia':'1 entrega sin ubicar: puede ser periferia')+' ('+Object.keys(su).map(function(k){return k+' '+su[k];}).join(', ')+'). Se marcan en Mapa de Rutas, botón Periferia']);}
  c.filas.forEach(function(f){var pn=prevN[f.m]||0;if(pn>=40&&f.n<pn*0.5)alertas.push(['info',f.m+' bajó de '+pn+' a '+f.n+' envíos']);});
  if(!c.retIncl&&c.retRows.length)alertas.push(['warn','Hay retiros marcados a pago que no se están pagando esta semana']);
  var cerrada=!!(datos&&datos.cerrada);cerrRef.current=cerrada;BLOQ=cerrada;
  var sinPagar=c.filas.filter(function(f){return (f.n||f.total)&&!f.pagado;}).length;
  var barraCierre=h('div',{style:{position:'relative',display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',marginTop:14,padding:'10px 14px',borderRadius:14,
      background:cerrada?'linear-gradient(90deg,rgba(63,191,120,.22),rgba(63,191,120,.06))':'rgba(255,255,255,.05)',border:'1px solid '+(cerrada?'rgba(63,191,120,.6)':'rgba(255,255,255,.12)')}},
    h('label',{style:{display:'flex',alignItems:'center',gap:10,cursor:'pointer',fontWeight:900,fontSize:13.5,color:cerrada?'#8ff0b8':'#e9eef3'}},
      h('input',{type:'checkbox',checked:cerrada,onChange:function(e){if(e.target.checked){if(sinPagar&&!confCerrar){setConfCerrar(true);return;}cerrarSemana(true);}else cerrarSemana(false);},style:{width:20,height:20,accentColor:'#3fbf78',cursor:'pointer'}}),
      cerrada?'Semana cerrada':'Cerrar semana (pagada)'),
    h('span',{style:{fontSize:12,color:'rgba(233,238,243,.75)',flex:1,minWidth:220}},cerrada?('Cerrada el '+new Date(datos.cerrada.at).toLocaleDateString('es-CL')+(datos.cerrada.por?' por '+datos.cerrada.por:'')+'. No se puede modificar: el consumo, los extras y los premios nuevos se cargan en la semana abierta. Para corregir algo, quita el check, corrige y vuelve a cerrar.')
      :(sinPagar?sinPagar+' mensajero'+(sinPagar>1?'s':'')+' sin marcar Pagado. ':'Todos marcados como Pagado. ')+'Al cerrarla, esta semana queda fija y lo nuevo pasa a la semana siguiente.'),
    confCerrar&&!cerrada?h('span',{style:{display:'flex',gap:6,alignItems:'center'}},h('span',{style:{fontSize:12,fontWeight:800,color:'#ffd27a'}},'¿Cerrar igual con '+sinPagar+' sin pagar?'),
      h(Btn,{prim:true,onClick:function(){cerrarSemana(true);}},'Sí, cerrar'),h(Btn,{dark:true,onClick:function(){setConfCerrar(false);}},'Cancelar')):null);
  var head=h('div',{className:'ap-in',style:{position:'relative',overflow:'hidden',borderRadius:20,padding:'18px 20px 16px',marginBottom:14,color:'#e9eef3',
      background:'radial-gradient(120% 140% at 0% 0%,#24384d 0%,#141b23 45%,#0e1217 100%)',boxShadow:'0 24px 50px -28px rgba(10,14,20,.8), inset 0 1px 0 rgba(255,255,255,.06)'}},
    h('div',{style:{position:'absolute',inset:0,backgroundImage:'linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px)',backgroundSize:'28px 28px',maskImage:'linear-gradient(180deg,#000,transparent)',WebkitMaskImage:'linear-gradient(180deg,#000,transparent)',pointerEvents:'none'}}),
    h('div',{style:{position:'absolute',right:-80,top:-80,width:260,height:260,borderRadius:'50%',background:'radial-gradient(circle,rgba(56,214,196,.22),transparent 70%)',pointerEvents:'none'}}),
    h('div',{style:{position:'relative',display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
      h('div',{style:{flex:1,minWidth:280}},
        h('div',{style:{display:'flex',alignItems:'center',gap:8,fontSize:10.5,fontWeight:900,letterSpacing:2,color:CIAN,textTransform:'uppercase'}},h('span',{className:'ap-dot'}),'Archivo de pago · semana '+String(sem.num).padStart(2,'0')+' de '+sem.mes),
        h('div',{style:{fontFamily:'Bebas Neue, Oswald, sans-serif',fontSize:34,letterSpacing:1.5,lineHeight:1.05,marginTop:2}},dm(sem.desde)+'  →  '+dm(sem.hasta),h('span',{style:{color:ORO,marginLeft:10,fontSize:22}},sem.desde.slice(0,4))),
        h('div',{style:{fontSize:12,color:'rgba(233,238,243,.65)',marginTop:2}},titulo+'.xlsx'+(guardado?'  ·  '+guardado:''))),
      h(Btn,{dark:true,onClick:function(){setLunes(sumar(lunes,-7));}},'‹ Anterior'),
      h('input',{type:'date',value:lunes,onChange:function(e){if(e.target.value)setLunes(lunesDe(e.target.value));},style:{margin:0,width:150,padding:'8px 10px',borderRadius:10,border:'1px solid rgba(255,255,255,.18)',background:'rgba(255,255,255,.06)',color:'#e9eef3',colorScheme:'dark',fontFamily:'inherit'},title:'Cualquier día de la semana'}),
      h(Btn,{dark:true,onClick:function(){setLunes(sumar(lunes,7));}},'Siguiente ›'),
      h(Btn,{dark:true,onClick:function(){setVerCons(true);},title:'Consumo de la semana: por día, mensajero y producto'},'Consumo'),
      h(Btn,{dark:true,disabled:zipeando,onClick:descargarTodas,title:'El recibo de pago de cada mensajero en PDF, todos en un ZIP'},zipeando?'Generando '+(zipeando===true?'':zipeando)+'…':'Recibos (ZIP)'),
      h(Btn,{prim:true,onClick:descargar},'Descargar Excel')),
    h('div',{style:{position:'relative',display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:10,marginTop:14}},kpis.map(function(k){
      return h('div',{key:k[0],className:'ap-card',style:{padding:'11px 13px',borderRadius:14,background:'linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.02))',border:'1px solid rgba(255,255,255,.1)',backdropFilter:'blur(8px)'}},
        h('div',{style:{fontSize:9.5,fontWeight:900,letterSpacing:1.4,textTransform:'uppercase',color:'rgba(233,238,243,.6)'}},k[0]),
        h('div',{style:{fontFamily:MONO,fontVariantNumeric:'tabular-nums',fontWeight:800,fontSize:20,color:k[3]||'#fff',marginTop:3,whiteSpace:'nowrap'}},k[1],k[4]||null),
        h('div',{style:{fontSize:11,color:'rgba(233,238,243,.55)',marginTop:2}},k[2]));})),
    barraCierre,
    alertas.length?h('div',{style:{position:'relative',display:'flex',gap:6,flexWrap:'wrap',marginTop:12}},alertas.slice(0,8).map(function(a,i){var col=a[0]==='err'?'#ff8f86':a[0]==='warn'?'#ffd27a':CIAN;
      return h('span',{key:i,style:{fontSize:11.5,fontWeight:700,padding:'5px 10px',borderRadius:999,border:'1px solid '+col+'66',background:col+'14',color:col}},a[1]);})):
      h('div',{style:{position:'relative',marginTop:12,fontSize:11.5,fontWeight:700,color:CIAN}},'Sin alertas: tarifas, periferias y totales en orden'),
    h('div',{style:{position:'relative',display:'flex',gap:4,marginTop:14,padding:4,borderRadius:12,background:'rgba(0,0,0,.25)',border:'1px solid rgba(255,255,255,.08)',overflowX:'auto'}},hojas.map(function(t){var on=hoja===t[0];
      return h('button',{key:t[0],type:'button',className:'ap-tab',onClick:function(){setHoja(t[0]);},style:{padding:'8px 14px',border:'none',borderRadius:9,background:on?'linear-gradient(135deg,#f6dd8a,#c9a242)':'transparent',color:on?'#14181d':'rgba(233,238,243,.75)',fontWeight:900,fontSize:12,letterSpacing:.4,cursor:'pointer',whiteSpace:'nowrap',fontFamily:'inherit',boxShadow:on?'0 6px 16px -6px rgba(232,199,102,.8)':'none'}},t[1]);})));
  var tabs=null;

  var cuerpo=null;
  if(hoja==='detalle')cuerpo=hojaDetalle();else if(hoja==='resumen')cuerpo=hojaResumen();else if(hoja==='base')cuerpo=hojaBase();else{var jn=hoja.slice(3);var j=equipos.find(function(x){return x.nombre===jn;});cuerpo=j?hojaEquipo(j):null;}
  return h('div',{className:'ap-wrap',style:{padding:'4px 20px 30px'}},head,cuerpo,avisoPago(),verCons?h(ConsumoSemana,{sem:sem,toast:toast,onClose:function(){setVerCons(false);}}):null);

  // ── DETALLE DE PAGO ──
  function hojaDetalle(){
    var diasL=[];for(var i=0;i<7;i++)diasL.push(sumar(sem.desde,i));var diasEt=diasL.map(function(d){return ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'][diasL.indexOf(d)]+' '+dm(d);});
    var pivote=verPivote?h(Caja,{style:{flex:'0 0 300px',maxHeight:'76vh',overflowY:'auto'}},h('div',{className:'ap-scroll',style:{maxHeight:'76vh',overflowY:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},
      h('thead',null,h('tr',null,h('th',{style:thS},'Etiquetas de fila'),h('th',{style:Object.assign({},thS,{textAlign:'right'})},'Envíos'))),
      h('tbody',null,c.filas.filter(function(f){return f.n;}).map(function(f){var o=c.porM[f.m];var ab=abiertos[f.m];var out=[h('tr',{key:f.m,className:'ap-row',onClick:function(){var n=Object.assign({},abiertos);n[f.m]=!ab;setAbiertos(n);},style:{cursor:'pointer'}},
          h('td',{style:Object.assign({},tdS,{fontWeight:800,background:AZ2})},h('span',{style:{display:'inline-block',width:14,color:'#7a8899'}},ab?'▾':'▸'),f.m),h('td',{style:Object.assign({},tdN,{fontWeight:800,background:AZ2})},nf(f.n)))];
        if(ab)Object.keys(o.com).sort().forEach(function(cm){out.push(h('tr',{key:f.m+cm},h('td',{style:Object.assign({},tdS,{paddingLeft:26,fontWeight:700,color:cm.indexOf('PERIFERIA')>=0?'#1f8f86':TX})},cm||'(sin comuna)'),h('td',{style:tdN},nf(o.com[cm].n))));
          Object.keys(o.com[cm].dias).sort().forEach(function(d){out.push(h('tr',{key:f.m+cm+d},h('td',{style:Object.assign({},tdS,{paddingLeft:42,color:'#7a8899'})},dmy(d)),h('td',{style:Object.assign({},tdN,{color:'#7a8899'})},nf(o.com[cm].dias[d]))));});});
        return out;}),h('tr',null,h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'Total general'),h('td',{style:tdT},nf(c.tot.n))))))):null;
    var t=bq.trim().toUpperCase();
    var vis=c.filas.filter(function(f){if(t&&f.m.indexOf(t)<0)return false;if(filtro==='pend')return !f.pagado&&f.total;if(filtro==='pag')return !!f.pagado;if(filtro==='adel')return f.adelanto||f.pendiente;if(filtro==='extra')return f.extra;return true;});
    vis=vis.slice().sort(function(a,b){if(orden==='total')return b.total-a.total;if(orden==='envios')return b.n-a.n;if(orden==='extra')return b.extra-a.extra;return a.m.localeCompare(b.m);});
    var cols=['Mensajeros','Total a pagar','Envíos (vs sem. ant.)','Tarifa','Total semana','Total adelanto','Descuento','Préstamo pendiente','Extra','Consumo','Siniestros','Multas','Por rendir','Por día','Observación',''];
    var tabla=h(Caja,null,h('div',{className:'ap-scroll',style:{overflowX:'auto',maxHeight:'76vh',overflowY:'auto'}},h('table',{style:{borderCollapse:'separate',borderSpacing:0,width:'100%'}},
      h('thead',null,h('tr',null,cols.map(function(x,i){return h('th',{key:i,style:Object.assign({},thS,{textAlign:i>0&&i<13?'right':'left'},i===0?{left:0,zIndex:3,width:NW,minWidth:NW,maxWidth:NW,boxSizing:'border-box'}:i===1?{left:NW,zIndex:3,boxShadow:'2px 0 0 '+ORO}:{})},i===0?h('span',{style:{display:'flex',alignItems:'center'}},x,h('span',{style:{marginLeft:'auto',display:'flex',gap:MOV?8:14,fontSize:9.5}},h('span',null,'Pagado'),h('span',null,'App'))):x);}))),
      h('tbody',null,vis.map(function(f){var exTit='Periferia '+$$(f.exPer)+(f.exCom?' · Comuna '+$$(f.exCom):'')+(f.exRet?' · Retiros '+$$(f.exRet):'')+(f.exAc?' · Acordado '+$$(f.exAc):'')+(f.exRul?' · Ruleta '+$$(f.exRul):'')+(f.extraManual?' · Manual '+$$(f.extraManual):'');
        var pn=prevN[f.m]||0;var dd=diasL.map(function(d){return ((c.porM[f.m]||{}).dias||{})[d]||0;});
        return h('tr',{key:f.m,className:'ap-row',style:{opacity:f.pagado?.72:1}},
          h('td',{style:Object.assign({},tdS,{fontWeight:800,position:'sticky',left:0,zIndex:1,width:NW,minWidth:NW,maxWidth:NW,boxSizing:'border-box',background:'#fff',overflow:'hidden'},MOV?{whiteSpace:'normal',fontSize:11,lineHeight:1.2,padding:'5px 6px'}:null)},h('div',{style:{display:'flex',alignItems:'center',gap:6}},h('span',{style:{display:'inline-flex',alignItems:MOV?'flex-start':'center',gap:MOV?3:6,flexDirection:MOV?'column':'row',minWidth:0,overflow:'hidden'}},f.m,f.sinTarifa?h('span',{style:{color:'#d64545',fontSize:10.5,fontWeight:900}},'SIN TARIFA'):null,f.tarManual&&f.tarifa>0&&fichaDe(f.m)&&tarFicha(f.m)!==f.tarifa&&!BLOQ?h('button',{type:'button',className:'ap-liq',style:{border:'1px solid #f0b429',background:'#fff8e6',color:'#8a5200',borderRadius:6,padding:'2px 7px',fontSize:10.5,fontWeight:800,letterSpacing:.4,cursor:'pointer',fontFamily:'inherit',whiteSpace:'nowrap'},title:'Esta semana paga '+$$(f.tarifa)+', pero su tarifa fija es '+$$(tarFicha(f.m))+'. Clic para dejar '+$$(f.tarifa)+' como tarifa fija',onClick:function(){guardarFicha(f.m,f.tarifa);}},'FIJAR '+nf(f.tarifa)):null,h('button',{type:'button',className:'ap-liq',title:'Recibo de pago de '+f.m+' (Descargar PDF / Imprimir)',onClick:function(){reciboLiq(f.m);},style:{border:'1px solid '+BD,background:'#f6f8fa',borderRadius:7,padding:'2px 7px',fontSize:10,fontWeight:900,letterSpacing:.4,color:'#1f8f86',cursor:'pointer',fontFamily:'inherit'}},'DETALLE')),h('span',{style:{marginLeft:'auto',display:'flex',alignItems:'center',gap:MOV?6:10,flexShrink:0},title:'Pagado · App'},h('label',{style:{display:'flex',alignItems:'center',gap:4,cursor:'pointer',fontSize:10.5,minWidth:MOV?18:62,fontWeight:700,color:f.pagado?'#1f8f86':'#7a8899'}},
            h('input',{type:'checkbox',checked:!!f.pagado,onChange:function(e){pedirPago(f,e.target.checked);}}),f.pagado?dm(f.pagado):'')),h('span',{title:enEquipo(f.m)?'Está en un equipo: su detalle lo ve el jefe de ruta':'El mensajero ve su detalle de pago en la app cuando marcas Pagado',style:{display:'flex',minWidth:22,justifyContent:'center'}},enEquipo(f.m)?h('span',{style:{fontSize:10.5,fontWeight:800,color:'#7a8899'}},'Jefe'):h('input',{type:'checkbox',checked:verApp(f.m),onChange:function(e){toggleApp(f,e.target.checked);}})))),
          h('td',{style:Object.assign({},tdN,{fontWeight:900,fontSize:13,background:'#e9f7f3',color:f.total<0?'#d64545':'#12352f',position:'sticky',left:NW,zIndex:1,boxShadow:'2px 0 0 '+ORO})},$$(f.total)),
          h('td',{style:tdN,title:pn?'Semana anterior: '+pn:''},nf(f.n),pn?h('span',{style:{fontSize:10,marginLeft:5,color:f.n>=pn?'#1f8f86':'#d64545',fontWeight:800}},(f.n>=pn?'+':'')+(f.n-pn)):null),
          h(Celda,{valor:f.tarifa,manual:f.tarManual,money:false,w:66,title:'Tarifa por envío de esta semana (la de su ficha es '+$$((c.M[f.m]||{}).tarifa||0)+')',onChange:function(v){cambiar(function(n){fila(n,f.m).tarifa=v;});if(v>0&&!tarFicha(f.m))guardarFicha(f.m,v);}}),
          h('td',{style:tdN},$$(f.semana)),
          h(Celda,{valor:f.adelanto,manual:f.adelManual,title:'Total adelanto. Por defecto, lo pendiente de la semana anterior'+(f.adelChat?' más '+$$(f.adelChat)+' anotado en Mis gastos':'')+' ('+$$(f.adelAuto)+')'+(f.adelChat&&f.adelManual?'. Está escrito a mano: borra el valor para usar el automático':''),onChange:function(v){cambiar(function(n){fila(n,f.m).adelanto=v;});}}),
          h(Celda,{valor:f.descuento,onChange:function(v){cambiar(function(n){fila(n,f.m).descuento=v||0;});}}),
          h('td',{style:Object.assign({},tdN,{color:f.pendiente?'#c26a12':'#9aa5b1',fontWeight:f.pendiente?800:400})},$$(f.pendiente)),
          h(Celda,{valor:f.extra,manual:!!f.extraManual,title:exTit+' · Lo que escribas aquí se suma como extra manual',onChange:function(v){cambiar(function(n){fila(n,f.m).extra=(v==null?0:v)-(f.extra-f.extraManual);});}}),
          h(Celda,{valor:f.consumo,manual:f.consManual,title:'Consumo. Por defecto, lo marcado "A descuento" en Consumos que siga pendiente',onChange:function(v){cambiar(function(n){fila(n,f.m).consumo=v;});}}),
          h(Celda,{valor:f.siniestros,manual:f.sinManual,title:'Siniestros a descontar esta semana: suma sola lo marcado en verde abajo. Si escribes un monto (por ejemplo una parte), manda lo escrito.',onChange:function(v){cambiar(function(n){var o=fila(n,f.m);if(v==null||v==='')delete o.siniestros;else o.siniestros=v;});}}),
          h('td',{style:Object.assign({},tdN,{color:f.multas?'#b4232a':'#9aa5b1',fontWeight:f.multas?800:400,cursor:'pointer'}),title:f.mulL.length?f.mulL.map(function(x){return dm(x.fecha)+' '+x.motivo+': '+$$(x.monto);}).join('\n'):'Sin multas esta semana',onClick:function(){var el=document.getElementById('ap-mul');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});}},$$(f.multas),f.mulL.length?h('span',{style:{fontSize:9.5,marginLeft:4,color:'#b4232a'}},'('+f.mulL.length+')'):null),
          celdaRendir(f),
          h('td',{style:tdS},h(Spark,{valores:dd,etiquetas:diasEt})),
          h(CeldaTxt,{valor:f.nota,w:140,onChange:function(v){cambiar(function(n){fila(n,f.m).nota=v;});}}),
          h('td',{style:tdS},h('button',{type:'button',title:'Quitar de esta semana',onClick:function(){cambiar(function(n){fila(n,f.m).oculto=true;});},style:{border:'none',background:'none',color:'#b0b8c1',cursor:'pointer',fontWeight:900}},'×')));}),
        h('tr',null,h('td',{style:Object.assign({},tdT,{textAlign:'left',left:0,zIndex:3,width:NW,minWidth:NW,maxWidth:NW,boxSizing:'border-box'})},'TOTAL'+(vis.length!==c.filas.length?' (todos)':'')+' · pagados '+pagados.length+'/'+c.filas.length),h('td',{style:Object.assign({},tdT,{left:NW,zIndex:3,boxShadow:'2px 0 0 '+ORO})},$$(c.tot.total)),h('td',{style:tdT},nf(c.tot.n)),h('td',{style:tdT}),['semana','adelanto','descuento','pendiente','extra','consumo','siniestros','multas','rendir'].map(function(k){return h('td',{key:k,style:tdT},$$(c.tot[k]));}),h('td',{style:tdT}),h('td',{style:tdT}),h('td',{style:tdT}))))));
    var ocultos=Object.keys((datos.filas)||{}).filter(function(k){return datos.filas[k].oculto;});
    var chip=function(id,l,n){var on=filtro===id;return h('button',{key:id,type:'button',onClick:function(){setFiltro(id);},style:{padding:'6px 11px',borderRadius:999,border:'1px solid '+(on?'#1f8f86':BD),background:on?'linear-gradient(135deg,#38d6c4,#1f8f86)':'#fff',color:on?'#fff':TX,fontWeight:800,fontSize:11.5,cursor:'pointer',fontFamily:'inherit'}},l+(n!=null?' · '+n:''));};
    var barra=h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginBottom:10}},
      h('div',{style:{position:'relative'}},h('input',{value:bq,onChange:function(e){setBq(e.target.value);},placeholder:'Buscar mensajero',style:{padding:'8px 12px',borderRadius:10,border:'1px solid '+BD,minWidth:200,fontFamily:'inherit',fontSize:12.5,outline:'none'}})),
      chip('todos','Todos',c.filas.length),chip('pend','Por pagar',porPagar.length),chip('pag','Pagados',pagados.length),chip('adel','Con adelanto',c.filas.filter(function(f){return f.adelanto||f.pendiente;}).length),chip('extra','Con extra',c.filas.filter(function(f){return f.extra;}).length),
      h('select',{value:orden,onChange:function(e){setOrden(e.target.value);},style:{padding:'7px 10px',borderRadius:10,border:'1px solid '+BD,fontFamily:'inherit',fontSize:12,fontWeight:700}},[['nombre','Ordenar: nombre'],['total','Ordenar: total a pagar'],['envios','Ordenar: envíos'],['extra','Ordenar: extra']].map(function(o){return h('option',{key:o[0],value:o[0]},o[1]);})),
      h(Btn,{onClick:function(){setVerPivote(!verPivote);}},verPivote?'Ocultar tabla de envíos':'Ver tabla de envíos'),
      h('span',{style:{marginLeft:'auto',fontSize:11.5,color:'#7a8899'}},'Borde dorado = se escribe · Ámbar = cambiado a mano · Total a pagar = Total semana − Descuento − Consumo − Siniestros − Multas − Por rendir + Extra'));
    var agregar=h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginTop:10}},
      h('select',{style:{margin:0,maxWidth:280,padding:'8px 10px',borderRadius:10,border:'1px solid '+BD,fontFamily:'inherit',fontSize:12.5},value:'',onChange:function(e){var v=e.target.value;if(!v)return;cambiar(function(n){var f=fila(n,v);f.agregado=true;delete f.oculto;});}},
        h('option',{value:''},'+ Agregar mensajero a la semana'),mens.filter(function(m){return m.activo!==false&&!c.filas.some(function(f){return f.m===norm(m.nombre);});}).sort(function(a,b){return a.nombre.localeCompare(b.nombre);}).map(function(m){return h('option',{key:m.nombre,value:norm(m.nombre)},m.nombre);})),
      ocultos.length?h('span',{style:{fontSize:12,color:'#7a8899'}},'Quitados: ',ocultos.map(function(k){return h('button',{key:k,type:'button',onClick:function(){cambiar(function(n){delete fila(n,k).oculto;});},style:{border:'1px solid '+BD,background:'#fff',borderRadius:8,padding:'3px 9px',marginLeft:4,cursor:'pointer',fontSize:11.5}},k+' ↺');})):null);
    return h('div',null,barra,
      h('div',{style:{display:'flex',gap:12,alignItems:'flex-start',flexWrap:'wrap'}},pivote,h('div',{style:{flex:'1 1 760px',minWidth:0}},panelCargas(),avisoRendir(),avisoConsumo(),avisoRuleta(),avisoRetiros(),tabla,agregar)),
      tablaSiniestros(),tablaMultas(),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(390px,1fr))',gap:14,marginTop:16}},tablaPeriferias(),tablaRetiros(),tablaAcordados()));}

  function tablaPeriferias(){var tp=c.perRows.reduce(function(a,x){return a+x.total;},0),tc=c.perRows.reduce(function(a,x){return a+x.cant;},0);
    var dif=tc-c.perTotalBase;
    return h(Caja,null,h(Titulo,null,'Pago extra por periferias (según la base de datos)'),h('table',{style:{borderCollapse:'collapse',width:'100%'}},
      h('thead',null,h('tr',null,['Mensajero','Cant. Periferias','Tarifa por Periferia','Total a Pagar','Se paga a'].map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i&&i<4?'right':'left'})},t);}))),
      h('tbody',null,c.perRows.map(function(x){return h('tr',{key:x.m},h('td',{style:tdS},x.m),
          h(Celda,{valor:x.cant,manual:x.manual,money:false,w:60,title:'En la base: '+x.auto+'. Escribe otro número si corresponde',onChange:function(v){cambiar(function(n){n.periferias=n.periferias||{};n.periferias[x.m]=n.periferias[x.m]||{};n.periferias[x.m].cant=v;});}}),
          h(Celda,{valor:x.tarifa,money:false,w:60,onChange:function(v){cambiar(function(n){n.periferias=n.periferias||{};n.periferias[x.m]=n.periferias[x.m]||{};n.periferias[x.m].tarifa=v;});}}),
          h('td',{style:tdN},$$(x.total)),h('td',{style:Object.assign({},tdS,{color:'#595959'})},x.pagaA||''));}),
        c.comRows.map(function(x){return h('tr',{key:'c'+x.m},h('td',{style:tdS},x.m,h('div',{style:{fontSize:11,color:'#595959'}},x.comuna+': '+x.n1+' × '+$$(x.t1)+(x.n2?' · '+x.comuna+' - Periferia: '+x.n2+' × '+$$(x.t2):''))),h('td',{style:tdN},nf(x.n1+x.n2)),h('td',{style:tdN},''),h('td',{style:tdN},$$(x.total)),h('td',{style:tdS}));}),
        h('tr',null,h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'TOTAL'),h('td',{style:tdT},nf(tc)),h('td',{style:tdT}),h('td',{style:tdT},$$(tp+c.comRows.reduce(function(a,x){return a+x.total;},0))),h('td',{style:tdT})))),
      h('div',{style:{padding:'6px 10px',fontSize:11.5,color:dif?'#c00000':'#375623',fontWeight:700}},'Total periferias en la base: '+c.perTotalBase+' · Diferencia: '+dif+(dif?' (hay cantidades escritas a mano o periferias sin tarifa)':' (cuadra)')));}

  function tablaRetiros(){var tt=c.retRows.reduce(function(a,x){return a+(+x.total||0);},0);
    function setLista(fn){cambiar(function(n){n.retiros=n.retiros||{};if(!n.retiros.lista||!n.retiros.lista.length)n.retiros.lista=c.retRows.map(function(x){return{m:x.m,cant:x.cant,total:x.total};});fn(n.retiros.lista);});}
    // 29-12-2026: la × de una fila que viene de Retiros los desmarca y vuelven a pendientes (antes la fila reaparecía sola)
    function quitarFila(x,i){if(datos.retiros&&datos.retiros.lista&&datos.retiros.lista.length){setLista(function(l){l.splice(i,1);});return;}
      var L=retSis.filter(function(r){return norm(r.mensajero)===x.m;});if(L.some(function(r){return r.pago_semana;})){toast('Esos retiros ya quedaron pagados con '+x.m+'. Desmarca Pagado primero.');return;}
      quitarRet(L);}
    return h(Caja,null,h(Titulo,null,'Pago extra por retiros (marcados a pago en Retiros)'),
      h('label',{style:{display:'flex',gap:8,alignItems:'center',padding:'6px 10px',fontSize:12.5,fontWeight:700,cursor:'pointer'}},h('input',{type:'checkbox',checked:!!c.retIncl,onChange:function(e){var v=e.target.checked;cambiar(function(n){n.retiros=n.retiros||{};n.retiros.incluir=v;});}}),'Pagar los retiros marcados en esta semana'),
      h('table',{style:{borderCollapse:'collapse',width:'100%'}},h('thead',null,h('tr',null,['Mensajero','Total retiros','Total a pagar',''].map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i===1||i===2?'right':'left'})},t);}))),
        h('tbody',null,c.retRows.map(function(x,i){return h('tr',{key:i},h(CeldaTxt,{valor:x.m,onChange:function(v){setLista(function(l){l[i].m=v.toUpperCase();});}}),
            h(Celda,{valor:+x.cant||0,money:false,w:60,onChange:function(v){setLista(function(l){l[i].cant=v||0;});}}),h(Celda,{valor:+x.total||0,onChange:function(v){setLista(function(l){l[i].total=v||0;});}}),
            h('td',{style:tdS},h('button',{type:'button',title:'Quitar de este pago',onClick:function(){quitarFila(x,i);},style:{border:'none',background:'none',color:'#999',cursor:'pointer',fontWeight:900}},'×')));}),
          h('tr',null,h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'TOTAL'),h('td',{style:tdT}),h('td',{style:tdT},$$(tt)),h('td',{style:tdT})))),
      h('div',{style:{padding:6}},h(Btn,{onClick:function(){setLista(function(l){l.push({m:'',cant:0,total:0});});}},'Agregar fila')));}

  function tablaAcordados(){var tt=c.acord.reduce(function(a,x){return a+(+x.monto||0);},0);
    function setL(fn){cambiar(function(n){n.acordados=n.acordados||[];fn(n.acordados);});}
    return h(Caja,null,h(Titulo,null,'Extras acordados con mensajeros (CLP)'),h('table',{style:{borderCollapse:'collapse',width:'100%'}},
      h('thead',null,h('tr',null,['Mensajero','Monto','Detalle',''].map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i===1?'right':'left'})},t);}))),
      h('tbody',null,c.acord.map(function(x,i){return h('tr',{key:i},h(CeldaTxt,{valor:x.m,ph:'NOMBRE',onChange:function(v){setL(function(l){l[i].m=v.toUpperCase();});}}),h(Celda,{valor:+x.monto||0,onChange:function(v){setL(function(l){l[i].monto=v||0;});}}),
          h(CeldaTxt,{valor:x.nota,onChange:function(v){setL(function(l){l[i].nota=v;});}}),h('td',{style:tdS},h('button',{type:'button',onClick:function(){setL(function(l){l.splice(i,1);});},style:{border:'none',background:'none',color:'#999',cursor:'pointer',fontWeight:900}},'×')));}),
        h('tr',null,h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'TOTAL'),h('td',{style:tdT},$$(tt)),h('td',{style:tdT}),h('td',{style:tdT})))),
      h('div',{style:{padding:6}},h(Btn,{onClick:function(){setL(function(l){l.push({m:'',monto:0,nota:''});});}},'Agregar extra')));}

  // ── LIQUIDACIÓN INDIVIDUAL (detalle de pago de cada mensajero: PDF / Excel) ──
  function liqDatos(m){var f=c.filas.find(function(x){return x.m===m;});if(!f)return null;var o=c.porM[m]||{com:{},dias:{}};
    var com=Object.keys(o.com||{}).sort().map(function(k){return{comuna:k||'(sin comuna)',n:o.com[k].n,tarifa:f.tarifa,sub:o.com[k].n*f.tarifa};});
    var dias=[];for(var i=0;i<7;i++){var d=sumar(sem.desde,i);dias.push({d:d,et:['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'][i]+' '+dm(d),n:(o.dias||{})[d]||0});}
    var ex=[];c.perRows.filter(function(x){return (x.pagaA||x.m)===m&&x.total;}).forEach(function(x){ex.push(['Periferias'+(x.m!==m?' de '+x.m:'')+': '+x.cant+' x '+$$(x.tarifa),x.total]);});
    c.comRows.filter(function(x){return x.m===m&&x.total;}).forEach(function(x){ex.push([x.comuna+': '+x.n1+' x '+$$(x.t1)+(x.n2?' + periferia '+x.n2+' x '+$$(x.t2):''),x.total]);});
    if(f.exRet)ex.push(['Retiros del mes',f.exRet]);
    c.acord.filter(function(x){return norm(x.m)===m&&+x.monto;}).forEach(function(x){ex.push(['Acordado'+(x.nota?': '+x.nota:''),+x.monto]);});
    f.rulL.forEach(function(g){ex.push(['Premio ruleta: '+(g.premio_detalle||g.premio_nombre||'dinero'),+g.monto||0]);});
    if(f.extraManual)ex.push(['Extra',f.extraManual]);
    var de=[];if(f.descuento)de.push(['Descuento de adelanto / préstamo',f.descuento]);if(f.consumo)de.push(['Consumo',f.consumo]);
    if(f.siniestros)de.push(['Siniestros',f.siniestros]);if(f.multas)de.push(['Multas',f.multas]);f.rendL.forEach(function(x){de.push(['Dinero por rendir '+(x.codigos||[]).join(', '),+x.monto||0]);});
    f.sinCod.forEach(function(x){de.push(['Siniestro '+x.codigo+(x.cliente?' ('+x.cliente+')':'')+(x.esta<x.saldoAntes?' parcial, queda '+$$(x.saldo):''),x.esta]);});
    var tEx=ex.reduce(function(a,x){return a+x[1];},0),tDe=de.reduce(function(a,x){return a+x[1];},0);
    return{f:f,com:com,dias:dias,ex:ex,de:de,tEx:tEx,tDe:tDe};}
  function nomArchivo(m,ext){return 'Liquidacion_'+m.replace(/[^A-Z0-9ÑÁÉÍÓÚ]+/gi,'_')+'_Semana_'+String(sem.num).padStart(2,'0')+'_'+dm(sem.desde)+'_al_'+dm(sem.hasta)+'.'+ext;}
  // Recibo de pago semanal: el mismo documento oficial de Pago semanal (modules/doc-pdf.js), con
  // botones Descargar PDF / Imprimir en su pestaña. El ZIP genera esos mismos PDF uno por uno.
  function tit(x){return String(x||'').toLowerCase().replace(/(^|\s)\S/g,function(z){return z.toUpperCase();});}
  function esc(t){return String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  function reciboOpts(m){var L=liqDatos(m);if(!L)return null;var f=L.f;var fmt=function(v){return '$'+nf(v);};
    var items=[];var fila=function(a,b,mo,neg){items.push({c:String(a).replace(/<div[^>]*>/g,' — ').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim(),d:b==null?'':String(b),m:(neg?-1:1)*(+mo||0)});return '<tr><td>'+a+'</td><td style="text-align:right">'+esc(b)+'</td><td style="text-align:right;font-family:JetBrains Mono,monospace'+(neg?';color:#b03030':'')+'">'+(neg?'-':'')+fmt(mo)+'</td></tr>';};
    var lin=fila('Entregas de la semana'+(f.tarManual?' <span style="color:#888">(tarifa acordada esta semana)</span>':''),f.n+' × '+fmt(f.tarifa),f.semana);
    c.perRows.filter(function(x){return (x.pagaA||x.m)===m&&x.total;}).forEach(function(x){lin+=x.m===m?fila('Extra periferia',x.cant+' × '+fmt(x.tarifa),x.total):fila('Periferia abonada',tit(x.m)+': '+x.cant+' × '+fmt(x.tarifa),x.total);});
    c.comRows.filter(function(x){return x.m===m&&x.total;}).forEach(function(x){if(x.n1)lin+=fila('Extra '+esc(tit(x.comuna)),x.n1+' × '+fmt(x.t1),x.n1*x.t1);if(x.n2)lin+=fila('Extra '+esc(tit(x.comuna))+' - Periferia',x.n2+' × '+fmt(x.t2),x.n2*x.t2);});
    if(f.exRet){var rs=c.retRows.find(function(x){return x.m===m;});lin+=fila('Retiros',rs&&rs.cant?rs.cant+(rs.cant==1?' retiro':' retiros'):'',f.exRet);
      if(!(datos.retiros&&datos.retiros.lista&&datos.retiros.lista.length))retSis.filter(function(x){return norm(x.mensajero)===m;}).forEach(function(x){lin+=fila('<span style="color:#888;padding-left:12px">· Retiro '+esc(x.cliente||'')+' ('+((+x.piezas||0)+(+x.piezas_t2||0))+' pzas.)</span>',dmy(x.fecha),+x.pago_mensajero||0);});}
    c.acord.filter(function(x){return norm(x.m)===m&&+x.monto;}).forEach(function(x){lin+=fila('Extra acordado'+(x.nota?' <span style="color:#888">('+esc(x.nota)+')</span>':''),'',+x.monto);});
    f.rulL.forEach(function(g){lin+=fila('Premio ruleta · '+esc(g.premio_detalle||g.premio_nombre||'dinero')+' <span style="color:#888">(semana '+dm(g.semana)+' al '+dm(sumar(g.semana,6))+')</span>','',+g.monto||0);});
    if(f.extraManual)lin+=fila('Extra','',Math.abs(f.extraManual),f.extraManual<0);
    // 31-12-2026: subtotales antes del Total a pagar: lo ganado en la semana y la suma de lo descontado.
    var gano=f.semana+f.extra,descT=gano-f.total;
    function subt(t,v,neg){items.push({c:t,d:'',m:neg?-v:v});var b='background:#F5F0E0;border-top:2px solid #C8A84B;border-bottom:1px solid #C8A84B;font-weight:800;font-size:13px';return '<tr><td style="'+b+'">'+t+'</td><td style="'+b+'"></td><td style="text-align:right;'+b+';font-family:JetBrains Mono,monospace'+(neg?';color:#b03030':'')+'">'+(neg||v<0?'-':'')+fmt(Math.abs(v))+'</td></tr>';}
    if(descT)lin+=subt('Total ganado en la semana',gano);
    var cl=consList.filter(function(x){return norm(x.mensajero_nombre)===m;});
    if(f.consumo){if(!f.consManual&&cl.length)cl.forEach(function(x){lin+=fila('Consumo · '+esc(x.producto||'producto')+((+x.cantidad||1)>1?' <span style="color:#888">('+x.cantidad+' × '+fmt(x.precio_unitario)+')</span>':''),dmy(x.fecha),+x.monto||0,true);});
      else lin+=fila('Consumo','',f.consumo,true);}
    f.mulL.forEach(function(x){(x.cods&&x.cods.length?x.cods:[{cod:'',com:x.det.join(' · '),monto:x.monto}]).forEach(function(cd){lin+=fila('Multa · '+esc(x.motivo)+'<div style="color:#888;font-size:11px;margin-top:2px">'+esc((cd.cod?cd.cod+(cd.com?': ':''):'')+(cd.com||''))+'</div>',dmy(x.fecha),cd.monto,true);});});
    if(f.siniestros)lin+=fila('Descuento por siniestros','',f.siniestros,true);
    f.sinCod.forEach(function(x){lin+=fila('Siniestro · '+esc(x.codigo)+'<div style="color:#888;font-size:11px;margin-top:2px">'+esc([x.cliente,x.destinatario].filter(Boolean).join(' · '))+(x.valor?' · valor '+fmt(x.valor):'')+(x.otras?' · descontado antes '+fmt(x.otras):'')+(x.esta<x.saldoAntes?' · queda pendiente '+fmt(x.saldo):'')+'</div>',dmy(x.fecha),x.esta,true);});
    f.rendL.forEach(function(x){lin+=fila('Dinero por rendir · '+esc((x.codigos||[]).join(', '))+'<div style="color:#888;font-size:11px;margin-top:2px">Cobrado al destinatario el '+dmy(x.desde||x.fecha)+' y no entregado'+(x.cliente?' · '+esc(x.cliente):'')+'</div>',dmy(x.desde||x.fecha),+x.monto||0,true);});
    if(f.descuento)lin+=fila('Descuento de adelanto / préstamo','saldo '+fmt(f.adelanto),f.descuento,true);
    if(descT)lin+=subt('Total descuentos',descT,true);
    var tc='background:#F5F0E0;border-top:2px solid #C8A84B;font-size:13px';
    var cuerpo='<div class="sec"><h2>1. Detalle del pago</h2><table class="tabla"><thead><tr><th>Concepto</th><th style="text-align:right">Detalle</th><th style="text-align:right">Monto</th></tr></thead><tbody>'+lin
      +'<tr><td style="font-weight:800;'+tc+'">Total a pagar</td><td style="'+tc+'"></td><td style="text-align:right;font-weight:800;'+tc+';font-family:JetBrains Mono,monospace">'+(f.total<0?'-':'')+fmt(Math.abs(f.total))+'</td></tr></tbody></table></div>';
    var itemsPago=items.slice();
    if(f.adelanto||f.pendiente)cuerpo+='<div class="sec"><h2>2. Adelantos</h2><table class="tabla"><tbody>'+fila('Adelanto pendiente anterior','',f.adelanto)+(f.descuento?fila('Descontado esta semana','',f.descuento,true):'')+fila('<b>Adelanto pendiente</b>','',f.pendiente)+'</tbody></table></div>';
    var o3=c.porM[m]||{com:{},dias:{}};var dl=[];for(var di=0;di<7;di++)dl.push(sumar(sem.desde,di));
    if(f.n){var nsec=(f.adelanto||f.pendiente)?3:2;cuerpo+='<div class="sec"><h2>'+nsec+'. Entregas por comuna y día</h2><table class="tabla"><thead><tr><th>Comuna</th>'+dl.map(function(d,i){return '<th style="text-align:center">'+['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'][i]+' '+dm(d)+'</th>';}).join('')+'<th style="text-align:right">Total</th></tr></thead><tbody>'
      +Object.keys(o3.com).sort().map(function(k){var cc=o3.com[k];return '<tr><td>'+esc(tit(k||'(sin comuna)'))+'</td>'+dl.map(function(d){return '<td style="text-align:center">'+(cc.dias[d]||'')+'</td>';}).join('')+'<td style="text-align:right;font-weight:700">'+cc.n+'</td></tr>';}).join('')
      +'<tr><td style="font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B">Total</td>'+dl.map(function(d){return '<td style="text-align:center;font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B">'+((o3.dias||{})[d]||0)+'</td>';}).join('')+'<td style="text-align:right;font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B">'+f.n+'</td></tr></tbody></table></div>';}
    if(f.nota)cuerpo+='<div class="sec"><h2>Observación</h2><div style="font-size:12.5px">'+esc(f.nota)+'</div></div>';
    // Cuadro final: lo que ganó, lo que se le descuenta y lo que cobra, uno al lado del otro.
    if(descT){var cj=function(t,v,col,fon,bor){return '<td style="width:33.3%;padding:12px 14px;border:1px solid '+bor+';background:'+fon+';text-align:center"><div style="font-size:10.5px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#5b5f4a">'+t+'</div><div style="font-size:21px;font-weight:900;margin-top:4px;color:'+col+'">'+v+'</div></td>';};
      cuerpo+='<div class="fila" style="margin:16px 0 18px;break-inside:avoid"><table style="width:100%;border-collapse:collapse"><tbody><tr>'+cj('Ganado en la semana',fmt(gano),'#2b2e20','#F5F0E0','#C8A84B')+cj('Descuentos',(descT>0?'-':'+')+fmt(Math.abs(descT)),'#b03030','#fcf3f3','#e3b9b9')+cj('Total a pagar',(f.total<0?'-':'')+fmt(Math.abs(f.total)),'#2E7D32','#F1F8F2','#2E7D32')+'</tr></tbody></table></div>';}
    else cuerpo+='<div class="resultado" style="border-color:#2E7D32;background:#F1F8F2"><div class="gr" style="color:#2E7D32">'+(f.total<0?'-':'')+fmt(Math.abs(f.total))+'</div><div class="dt"><b>Total a pagar a '+esc(tit(m))+'</b><br>Semana '+String(sem.num).padStart(2,'0')+' de '+sem.mes+' · del '+dmy(sem.desde)+' al '+dmy(sem.hasta)+'</div></div>';
    return{_lin:lin,_items:itemsPago,tipo:'RECIBO DE PAGO',folio:'PS-'+sem.desde.replace(/-/g,'').slice(2)+'-'+m.replace(/[^A-Z]/g,'').slice(0,6),fechaDoc:dmy(hoyCL()),
      titulo:'Recibo de pago semanal',subtitulo:'Semana '+String(sem.num).padStart(2,'0')+' · del '+dmy(sem.desde)+' al '+dmy(sem.hasta),
      metaPares:[['Mensajero',tit(m)],['Entregas',String(f.n)],['Tarifa por entrega',fmt(f.tarifa)],['Período','Lunes '+dmy(sem.desde)+' a domingo '+dmy(sem.hasta),2],[descT?'Ganado antes de descuentos':'Ganado en la semana','<span style="font-size:24px;line-height:1.1;font-weight:900;color:#2B2E20">'+(gano<0?'-':'')+fmt(Math.abs(gano))+'</span>',1,true]],
      cuerpo:cuerpo,firmas:['TransPgso SpA · Empleador',tit(m)+' · Recibí conforme'],
      cierre:'Entregas = piezas con estado Entregado y fecha real de entrega dentro de la semana. Cada extra, consumo, multa, siniestro, dinero por rendir y descuento se detalla línea por línea según lo registrado en el Archivo de Pago. Multas = incidencias aprobadas en el Banco de incidencias.',
      nombreArchivo:'Recibo_pago_'+m.replace(/\s+/g,'_')+'_'+sem.desde};}
  function cargarDoc(){if(window.__docPDF)return Promise.resolve(window.__docPDF);var ld=window.loadScriptOnce;if(ld)return ld('doc-pdf','modules/doc-pdf.js').then(function(){return window.__docPDF;});
    return new Promise(function(ok,ko){var sc=document.createElement('script');sc.src='modules/doc-pdf.js';sc.onload=function(){ok(window.__docPDF);};sc.onerror=ko;document.head.appendChild(sc);});}
  function reciboLiq(m){var w=window.open('','_blank');cargarDoc().then(function(D){var o=reciboOpts(m);if(o)D.abrir(w,D.documentoHTML(o));}).catch(function(){try{w&&w.close();}catch(x){}toast('No se pudo generar el recibo');});}
  // genera el PDF del recibo dentro de un iframe oculto (mismo html2pdf y opciones que el botón Descargar PDF)
  function pdfRecibo(D,m){return new Promise(function(ok,ko){var o=reciboOpts(m);if(!o){ok(null);return;}var fr=document.createElement('iframe');
    fr.style.cssText='position:fixed;left:-10000px;top:0;width:820px;height:1200px;border:0;opacity:0;pointer-events:none';document.body.appendChild(fr);var fin=function(v,e){try{fr.remove();}catch(x){}if(e)ko(e);else ok(v);};
    fr.onload=function(){var fw=fr.contentWindow,n=0;(function esperar(){if(fw.html2pdf&&fw.document.fonts){fw.document.fonts.ready.then(function(){var ac=fw.document.querySelector('.acciones');if(ac)ac.style.display='none';var el=fw.document.getElementById('doc');el.style.boxShadow='none';el.style.margin='0';
        fw.html2pdf().set({margin:[10,0,14,0],image:{type:'jpeg',quality:0.95},html2canvas:{scale:2,useCORS:true,backgroundColor:'#ffffff',scrollX:0,scrollY:0,x:0,y:0,windowWidth:794},jsPDF:{unit:'mm',format:'a4',orientation:'portrait'},pagebreak:{mode:['css'],avoid:['.fila','tr','.resultado','.firma','.cierre','.enc','table.meta','h3']}})
          .from(el).toPdf().get('pdf').then(function(pdf){var t=pdf.internal.getNumberOfPages();for(var i=1;i<=t;i++){pdf.setPage(i);pdf.setFontSize(8);pdf.setTextColor(138,141,122);pdf.text('Página '+i+' de '+t,pdf.internal.pageSize.getWidth()-14,pdf.internal.pageSize.getHeight()-6,{align:'right'});pdf.text('TransPgso SpA · www.transpgso.cl',14,pdf.internal.pageSize.getHeight()-6);}fin(pdf.output('arraybuffer'));}).catch(function(e){fin(null,e);});});}
      else if(++n>150)fin(null,new Error('No cargó el generador de PDF'));else setTimeout(esperar,100);})();};
    fr.srcdoc=D.documentoHTML(o);});}
  function nomRecibo(m){return 'Recibo_pago_'+m.replace(/\s+/g,'_')+'_'+sem.desde+'.pdf';}
  function descargarXLS(m){var L=liqDatos(m);if(!L)return;if(!window.XLSX){toast('El lector de Excel aún no carga');return;}var X=window.XLSX,f=L.f;
    var a=[['LIQUIDACIÓN DE PAGO - TRANSPGSO SpA'],['Mensajero',m],['Semana',String(sem.num).padStart(2,'0')+' de '+sem.mes+' · del '+dmy(sem.desde)+' al '+dmy(sem.hasta)],['Estado',f.pagado?'Pagado '+dmy(f.pagado):'Por pagar'],[],
      ['ENVÍOS POR COMUNA'],['Comuna','Envíos','Tarifa','Subtotal']];L.com.forEach(function(x){a.push([x.comuna,x.n,x.tarifa,x.sub]);});a.push(['Total semana',f.n,'',f.semana]);
    a.push([]);a.push(['ENVÍOS POR DÍA']);a.push(L.dias.map(function(d){return d.et;}));a.push(L.dias.map(function(d){return d.n;}));
    a.push([]);a.push(['EXTRAS']);L.ex.forEach(function(x){a.push([x[0],'','',x[1]]);});a.push(['Total extras','','',L.tEx]);
    a.push([]);a.push(['TOTAL GANADO EN LA SEMANA','','',f.semana+f.extra]);
    a.push([]);a.push(['DESCUENTOS']);L.de.forEach(function(x){a.push([x[0],'','',x[1]]);});a.push(['Total descuentos','','',L.tDe]);
    a.push([]);a.push(['TOTAL A PAGAR','','',f.total]);if(f.adelanto||f.pendiente)a.push(['Adelanto / préstamo',f.adelanto,'Queda pendiente',f.pendiente]);if(f.nota)a.push(['Observación',f.nota]);
    var wb=X.utils.book_new(),ws=X.utils.aoa_to_sheet(a);ws['!cols']=[{wch:46},{wch:12},{wch:14},{wch:14},{wch:10},{wch:10},{wch:10}];X.utils.book_append_sheet(wb,ws,'LIQUIDACION');X.writeFile(wb,nomArchivo(m,'xlsx'));}
  function descargarTodas(sel,etq){if(!window.JSZip){toast('El compresor aún no carga, intenta de nuevo');return;}setZipeando(true);
    var lista=Array.isArray(sel)?sel:c.filas.filter(function(f){return f.n||f.total;}).map(function(f){return f.m;});var z=new window.JSZip(),i=0;
    cargarDoc().then(function(D){return new Promise(function(ok,ko){(function sig(){if(i>=lista.length){ok();return;}var m=lista[i++];setZipeando(i+'/'+lista.length);
        pdfRecibo(D,m).then(function(buf){if(buf)z.file(nomRecibo(m),buf);sig();}).catch(ko);})();});})
      .then(function(){return z.generateAsync({type:'blob'});}).then(function(b){var u=URL.createObjectURL(b);var a=document.createElement('a');a.href=u;a.download='Recibos_pago_'+(typeof etq==='string'?etq.replace(/\s+/g,'_')+'_':'')+'Semana_'+String(sem.num).padStart(2,'0')+'_'+sem.desde+'_al_'+sem.hasta+'.zip';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},4000);setZipeando(false);})
      .catch(function(e){setZipeando(false);toast('No se generaron: '+(e&&e.message||e));});}

  // ── SINIESTROS: detalle por mensajero; check = descuenta el saldo completo, casilla = monto parcial ──
  function setSin(x,monto){if(bloq())return;monto=Math.max(0,Math.round(+monto||0));if(x.saldoAntes>0&&monto>x.saldoAntes)monto=x.saldoAntes;
    cambiar(function(n){n.sinDesc=n.sinDesc||{};if(monto>0)n.sinDesc[x.codigo]={m:x.m,monto:monto};else delete n.sinDesc[x.codigo];});
    if(!x.id)return;var acum=x.otras+monto,full=x.valor>0&&acum>=x.valor,ahora=new Date().toISOString(),quien=((window.__app||{}).perfil||{}).nombre||'Archivo de pago';
    var pl={descontado_mensajero:full,descontado_mensajero_valor:acum||null,descontado_mensajero_fecha:acum?ahora:null,descontado_mensajero_por:acum?quien:null};
    if(monto>0)pl.descontado_mensajero_semana=dmy(sem.desde)+' al '+dmy(sem.hasta);else if(!x.otras)pl.descontado_mensajero_semana=null;
    if(full){pl.resolucion='mensajero';pl.resolucion_fecha=ahora;pl.resolucion_por=quien;}else if(x.resolucion==='mensajero'){pl.resolucion='pendiente';}
    db.from('siniestros').update(pl).eq('id',x.id).then(function(r){if(r.error)toast('No se marcó el siniestro '+x.codigo+': '+r.error.message);
      else setSinSis(function(l){return l.map(function(s){return s.id===x.id?Object.assign({},s,pl):s;});});});}
  // 10-12-2026: igual que en el Drive: pintar de verde el monto = ya se le cobró al mensajero (fuera del
  // descuento semanal), y lista desplegable de pago al cliente. Mismos campos que el módulo Siniestros.
  function esVerde(x){return x.resolucion==='mensajero'||!!x.desc;}
  function semLabelSin(){return 'Semana '+dmy(sem.desde)+' al '+dmy(sem.hasta);}
  function enSemSin(s){if(!s.descontado_mensajero)return false;var t=String(s.descontado_mensajero_semana||'');if(t===semLabelSin())return true;
    var m=t.match(/^Marcado a mano (\d{2})-(\d{2})-(\d{4})$/);if(m){var d=m[3]+'-'+m[2]+'-'+m[1];return d>='2026-12-15'&&d>=sem.desde&&d<=sem.hasta;}return false;}// antes del 15-12 el descuento se escribía a mano
  function verdeSin(x){if(bloq())return;if(!x.id)return;
    var ya=esVerde(x);sinVerde.current[x.id]=1;var ahora=new Date().toISOString(),quien=((window.__app||{}).perfil||{}).nombre||'Archivo de pago';
    var pl=ya?{descontado_mensajero:false,descontado_mensajero_valor:null,descontado_mensajero_fecha:null,descontado_mensajero_por:null,descontado_mensajero_semana:null,resolucion:'pendiente',resolucion_fecha:null,resolucion_por:null}
      :{descontado_mensajero:true,descontado_mensajero_valor:x.valor||null,descontado_mensajero_fecha:ahora,descontado_mensajero_por:quien,descontado_mensajero_semana:semLabelSin(),resolucion:'mensajero',resolucion_fecha:ahora,resolucion_por:quien};
    db.from('siniestros').update(pl).eq('id',x.id).then(function(r){if(r.error){toast('No se guardó '+x.codigo+': '+r.error.message);return;}
      sinOtras.current[x.codigo]=ya?0:(x.valor||0);setSinSis(function(l){return l.map(function(q){return q.id===x.id?Object.assign({},q,pl):q;});});
      });}
  function pagoCliSin(x,nuevo){if(bloq())return;if(!x.id)return;var ahora=new Date().toISOString(),quien=((window.__app||{}).perfil||{}).nombre||'Archivo de pago';
    var limpio={descontado_cliente:false,descontado_cliente_valor:null,descontado_cliente_fecha:null,descontado_cliente_por:null};
    var pl=nuevo==='descuento_facturacion'?{pago_cliente:nuevo,pago_cliente_fecha:ahora,pago_cliente_por:quien,descontado_cliente:true,descontado_cliente_valor:x.valor||null,descontado_cliente_fecha:ahora,descontado_cliente_por:quien}
      :Object.assign({pago_cliente:nuevo,pago_cliente_fecha:nuevo==='no_pagado'?null:ahora,pago_cliente_por:nuevo==='no_pagado'?null:quien},limpio);
    db.from('siniestros').update(pl).eq('id',x.id).then(function(r){if(r.error){toast('No se guardó '+x.codigo+': '+r.error.message);return;}
      setSinSis(function(l){return l.map(function(q){return q.id===x.id?Object.assign({},q,pl):q;});});});}
  // 10-12-2026: control de lo cargado a esta semana (consumo, premios de ruleta y retiros): cargar todo lo
  // disponible de una vez y deshacer lo cargado (por tipo, por premio o todo) mientras la fila no esté Pagada.
  function lotes(ids){var L=[];for(var i=0;i<ids.length;i+=200)L.push(ids.slice(i,i+200));return L;}
  function enTabla(){var nom={};c.filas.forEach(function(f){nom[f.m]=f;});return nom;}
  function cargadoSem(){var nom=enTabla();var ok=function(n){var f=nom[norm(n)];return f&&!f.pagado;};
    return {cons:consList.filter(function(x){return x.a_descuento&&(x.desc_semana===sem.desde||(!x.desc_semana&&x.estado==='pendiente'))&&ok(x.mensajero_nombre);}),
      rul:rulSis.filter(function(x){return x.entregado&&!x.pago_semana&&ok(x.mensajero);}),
      ret:(datos.retiros&&datos.retiros.lista&&datos.retiros.lista.length)?[]:retSis.filter(function(x){return x.a_pago&&!x.pago_semana&&ok(x.mensajero);}),ren:(rend.carg||[]).filter(function(x){return ok(x.mensajero);})};}
  function dispSem(){var nom=enTabla();var ok=function(n){return !!nom[norm(n)];};
    var np=function(n){var f=nom[norm(n)];return f&&!f.pagado;};
    return {cons:consPend.filter(function(x){return np(x.mensajero_nombre);}),rul:rulPend.filter(function(x){return np(x.mensajero)&&+x.monto>0;}),ret:(datos.retiros&&datos.retiros.lista&&datos.retiros.lista.length)?[]:retPend.filter(function(x){return ok(x.mensajero)&&!nom[norm(x.mensajero)].pagado;}),ren:(rend.disp||[]).filter(function(x){var f=nom[norm(x.mensajero)];return f&&!f.pagado&&!esTransf(x);})};}
  // 31-12-2026: a una fila ya marcada Pagada no se le carga nada nuevo (consumo, premios, retiros, por rendir): cambiaba un pago ya hecho
  // y lo que se amarra al marcar Pagado quedaba contado también en la semana siguiente.
  function sinPag(L,k){var nom=enTabla(),q={};var ok=L.filter(function(x){var f=nom[norm(x[k])];if(f&&f.pagado){q[f.m]=1;return false;}return true;});q=Object.keys(q);if(q.length)toast(q.join(', ')+(q.length>1?' tienen':' tiene')+' la semana marcada como Pagada: no se le cargó. Quita su check Pagado si aún no le transfieres.');return ok;}
  function quitarCons(L){if(bloq())return Promise.resolve();if(!L.length)return Promise.resolve();var ids=L.map(function(x){return x.id;});
    return Promise.all(lotes(ids).map(function(l){return db.from('consumos_mensajeros').update({a_descuento:false,estado:'pendiente',desc_semana:null}).in('id',l);})).then(function(R){var e=R.find(function(r){return r&&r.error;});if(e){toast('No se quitó el consumo: '+e.error.message);return;}
      setConsList(function(l){return l.filter(function(x){return ids.indexOf(x.id)<0;});});setConsSis(function(o){var n=Object.assign({},o);L.forEach(function(x){var k=norm(x.mensajero_nombre);n[k]=Math.max(0,(n[k]||0)-(+x.monto||0));});return n;});
      setConsPend(function(l){return l.concat(L.map(function(x){return Object.assign({},x,{a_descuento:false,estado:'pendiente',desc_semana:null});}));});});}
  function quitarRul(L){if(bloq())return Promise.resolve();if(!L.length)return Promise.resolve();var ids=L.map(function(x){return x.id;});
    return db.from('ruleta_giros').update({entregado:false,entregado_por:null,entregado_at:null}).in('id',ids).then(function(r){if(r.error){toast('No se quitó el premio: '+r.error.message);return;}
      setRulSis(function(l){return l.filter(function(x){return ids.indexOf(x.id)<0;});});setRulPend(function(l){return l.concat(L.map(function(x){return Object.assign({},x,{entregado:false});}));});});}
  function quitarRet(L){if(bloq())return Promise.resolve();if(!L.length)return Promise.resolve();var ids=L.map(function(x){return x.id;});
    return Promise.all(lotes(ids).map(function(l){return db.from('retiros').update({a_pago:false}).in('id',l);})).then(function(R){var e=R.find(function(r){return r&&r.error;});if(e){toast('No se quitaron los retiros: '+e.error.message);return;}
      setRetSis(function(l){return l.filter(function(x){return ids.indexOf(x.id)<0;});});setRetPend(function(l){return l.concat(L.map(function(x){return Object.assign({},x,{a_pago:false});}));});});}
  function ponerCons(L){if(bloq())return Promise.resolve();L=sinPag(L,'mensajero_nombre');if(!L.length)return Promise.resolve();var ids=L.map(function(x){return x.id;});
    return Promise.all(lotes(ids).map(function(l){return db.from('consumos_mensajeros').update({a_descuento:true,estado:'pagado',desc_semana:sem.desde}).in('id',l);})).then(function(R){var e=R.find(function(r){return r&&r.error;});if(e){toast('No se cargó el consumo: '+e.error.message);return;}
      var nv=L.map(function(x){return Object.assign({},x,{a_descuento:true,estado:'pagado',desc_semana:sem.desde});});setConsList(function(l){return l.concat(nv);});setConsSis(function(o){var n=Object.assign({},o);nv.forEach(function(x){var k=norm(x.mensajero_nombre);n[k]=(n[k]||0)+(+x.monto||0);});return n;});
      setConsPend(function(l){return l.filter(function(x){return ids.indexOf(x.id)<0;});});});}
  function ponerRul(L){if(bloq())return Promise.resolve();L=sinPag(L,'mensajero');if(!L.length)return Promise.resolve();var ids=L.map(function(x){return x.id;});
    return db.from('ruleta_giros').update({entregado:true,entregado_at:new Date().toISOString(),entregado_por:((window.__app||{}).perfil||{}).nombre||'Archivo de pago'}).in('id',ids).then(function(r){if(r.error){toast('No se cargó el premio: '+r.error.message);return;}
      setRulSis(function(l){return l.concat(L.map(function(x){return Object.assign({},x,{entregado:true});}));});setRulPend(function(l){return l.filter(function(x){return ids.indexOf(x.id)<0;});});});}
  function ponerRet(L){if(bloq())return Promise.resolve();L=sinPag(L,'mensajero');if(!L.length)return Promise.resolve();var ids=L.map(function(x){return x.id;});
    return Promise.all(lotes(ids).map(function(l){return db.from('retiros').update({a_pago:true}).in('id',l);})).then(function(R){var e=R.find(function(r){return r&&r.error;});if(e){toast('No se cargaron los retiros: '+e.error.message);return;}
      setRetSis(function(l){return l.concat(L.map(function(x){return Object.assign({},x,{a_pago:true});}));});setRetPend(function(l){return l.filter(function(x){return ids.indexOf(x.id)<0;});});if(!c.retIncl)cambiar(function(n){n.retiros=n.retiros||{};n.retiros.incluir=true;});});}
  // 24-12-2026: dinero por rendir. Cargar = se descuenta en esta semana; al marcar Pagado se emite su rendición
  // "Descuento en su pago" y el paquete queda listo para pagarle al cliente. Desmarcar Pagado la anula.
  function esTransf(x){return !x.acta&&(x.forma==='transferencia'||!!x.cuenta);}
  function rpcRendir(fn,a,err){return db.rpc(fn,a).then(function(r){if(r.error){toast(err+': '+r.error.message);return false;}setRend(r.data);return true;},function(e){toast(err+': '+(e.message||e));return false;});}
  function ponerRen(L,ya){if(bloq())return Promise.resolve();if(!ya)L=sinPag(L,'mensajero');if(!L.length)return Promise.resolve();return rpcRendir('archivo_por_rendir_cargar',{p_semana:sem.desde,p_claves:L.map(function(x){return x.clave;})},'No se cargó el dinero por rendir');}
  function quitarRen(L){if(bloq()||!L.length)return Promise.resolve();return rpcRendir('archivo_por_rendir_quitar',{p_semana:sem.desde,p_claves:L.map(function(x){return x.clave;})},'No se quitó el dinero por rendir');}
  function pagarRendir(f,v){if(bloq())return;if(!(v?f.rendL.some(function(x){return !x.acta;}):f.rendL.some(function(x){return x.creada;})))return;
    rpcRendir('archivo_por_rendir_pagar',{p_semana:sem.desde,p_mensajero:f.m,p_on:!!v},v?'No se marcó como rendido':'No se pudo desmarcar').then(function(ok){if(ok){if(v)toast(f.m+': '+$$(f.rendir)+' por rendir quedó descontado y rendido.');return;}
      // se devuelve el check para no dejar un pago a medias
      cambiar(function(n){fila(n,f.m).pagado=v?null:f.pagado;});syncConsumo(f,!v);syncRetiros(f,!v);syncRuleta(f,!v);syncMultas(f,!v);publicar(f,!v);
      db.rpc('archivo_por_rendir',{p_semana:sem.desde}).then(function(r){if(r&&r.data)setRend(r.data);});});}
  function detR(x){return (x.codigos||[]).join(', ')+' · '+(x.cliente||'')+' · lo tiene desde el '+dmy(x.desde||x.fecha)+' ('+txtDias(diasR(x))+')'+(x.acta?' · '+x.acta+' (descuento en su pago)':x.forma?' · '+x.forma:'');}
  function celdaRendir(f){var d=sumaR(f.rendD),viejo=ordR(f.rendD)[0],directo=ordR(f.rendD).filter(function(x){return !esTransf(x);});
    return h('td',{style:Object.assign({},tdN,{color:f.rendir?'#b4232a':'#9aa5b1',fontWeight:f.rendir?800:400}),title:f.rendL.concat(f.rendD).map(detR).join('\n')||'No tiene dinero por rendir'},$$(f.rendir),
      d?(f.pagado||BLOQ?h('div',{style:{fontSize:10,fontWeight:800,color:'#b4232a'}},'debe '+$$(d)+' desde '+dm(viejo.desde||viejo.fecha)):h('div',null,h('button',{type:'button',title:(directo.length?'Descontar en esta semana:\n'+directo.map(detR).join('\n'):'Informó transferencia: revisa arriba a qué cuenta antes de descontar'),onClick:function(){if(directo.length)ponerRen(directo);else{var el=document.getElementById('ap-rendir');if(el)el.scrollIntoView({behavior:'smooth',block:'center'});}},
        style:{marginTop:2,border:'1px solid #e2a3a6',background:'#fff5f5',color:'#b4232a',borderRadius:7,padding:'2px 7px',fontSize:10.5,fontWeight:900,cursor:'pointer',fontFamily:'inherit',whiteSpace:'nowrap'}},directo.length?'Descontar '+$$(sumaR(directo)):'Por revisar '+$$(d)),h('div',{style:{fontSize:10,fontWeight:800,color:'#a9686c',whiteSpace:'nowrap'}},'desde '+dm(viejo.desde||viejo.fecha)))):null);}
  function avisoRendir(){var L=ordR(rend.disp);if(!L.length||BLOQ)return null;var nom=enTabla();
    var act=L.filter(function(x){var f=nom[norm(x.mensajero)];return f&&!f.pagado;}),ef=act.filter(function(x){return !esTransf(x);}),tr=act.filter(esTransf),pag=L.filter(function(x){var f=nom[norm(x.mensajero)];return f&&f.pagado;}),fu=L.filter(function(x){return !nom[norm(x.mensajero)];});
    var linea=function(t,A,clic){return A.length?h('div',{key:t,style:{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center',marginTop:7}},h('span',{style:{fontSize:11.5,fontWeight:800,color:'#8a4a4e'}},t),A.map(function(x){var n=diasR(x),alto=n>=7,medio=n>=3&&n<7;var s={display:'inline-flex',alignItems:'center',gap:6,border:'1px solid '+(alto?'#b4232a':'#e2a3a6'),background:clic?'#fff':'rgba(255,255,255,.55)',color:'#8f1f27',borderRadius:999,padding:'3px 4px 3px 10px',fontSize:11.5,fontWeight:800,fontFamily:'inherit'};
      var cont=[(clic?'+ ':'')+x.mensajero+' '+$$(x.monto),h('span',{key:'d',style:{borderRadius:999,padding:'2px 8px',fontSize:10.5,fontWeight:900,background:alto?'#b4232a':medio?'#f6c98a':'#f3e3e4',color:alto?'#fff':medio?'#6b3d00':'#8f1f27'}},'desde '+dm(x.desde||x.fecha)+' · '+txtDias(n))];
      return clic?h('button',{key:x.clave,type:'button',title:(clic==='pag'?'Su semana está marcada como Pagada. Toca para descontarlo · ':'Descontar en esta semana · ')+detR(x),onClick:function(){if(clic==='pag'){setRetAsk({ren:x});return;}ponerRen([x]).then(function(ok){if(ok)toast(x.mensajero+': '+$$(x.monto)+' cargado al descuento');});},style:Object.assign({cursor:'pointer'},s)},cont):h('span',{key:x.clave,title:detR(x),style:s},cont);})):null;};
    function dialogoRen(){var x=retAsk&&retAsk.ren,f=x&&nom[norm(x.mensajero)];if(!f||!f.pagado)return null;var cerrar=function(){setRetAsk(null);};var sub={fontSize:12,color:'#5b6876',margin:'4px 2px 12px'};
      return h('div',{onClick:cerrar,style:{position:'fixed',inset:0,background:'rgba(10,14,20,.55)',zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center',padding:16}},h('div',{role:'dialog','aria-label':'Por rendir de '+f.m,onClick:function(e){e.stopPropagation();},style:{background:'#fff',color:TX,borderRadius:14,padding:18,width:'100%',maxWidth:420,boxSizing:'border-box',fontSize:13.5,boxShadow:'0 24px 60px -20px rgba(0,0,0,.6)'}},
        h('div',{style:{fontWeight:900,fontSize:16,marginBottom:4}},f.m+' debe rendir '+$$(x.monto)),h('div',{style:{color:'#5b6876',marginBottom:14}},'Su semana está marcada como Pagada el '+dmy(f.pagado)+' por '+$$(f.total)+'. ¿Ya le transferiste ese pago?'),
        h('div',{style:{display:'flex',flexDirection:'column'}},h(Btn,{prim:true,onClick:function(){cerrar();marcarPago(f,false);ponerRen([x],true).then(function(ok){if(ok)toast(f.m+': '+$$(x.monto)+' cargado al descuento');});}},'No le he pagado: quitar Pagado y descontarlo'),h('div',{style:sub},'Queda por pagar '+$$(f.total-(+x.monto||0))+'.'),
          h(Btn,{onClick:cerrar},'Ya le pagué: dejarlo para la próxima semana'))));}
    return h('div',{id:'ap-rendir',style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',padding:'10px 14px',marginBottom:10,borderRadius:12,border:'1px solid #e6b9bb',background:'linear-gradient(90deg,#fdeeee,#fffafa)'}},dialogoRen(),
      h('div',{style:{flex:'1 1 320px',minWidth:0}},h('div',{style:{fontWeight:900,fontSize:13,color:'#8f1f27'}},'Dinero por rendir de paquetes Por cobrar: '+$$(sumaR(L))+' · '+L.length+(L.length===1?' cobro':' cobros'),h('span',{style:{fontWeight:700,fontSize:11.5,color:'#a9686c',marginLeft:8}},'primero el que lleva más días con el dinero')),
        linea('Listo para descontar:',ef,true),linea('Informó transferencia, revisa a qué cuenta:',tr,true),linea('Su semana está marcada como Pagada, toca para elegir:',pag,'pag'),linea('Sin envíos esta semana:',fu,false)),
      ef.length?h('button',{type:'button',onClick:function(){var s=sumaR(ef);ponerRen(ef).then(function(ok){if(ok)toast('Dinero por rendir cargado al descuento: '+$$(s));});},style:{border:'none',borderRadius:10,padding:'9px 16px',fontWeight:900,fontSize:12.5,cursor:'pointer',fontFamily:'inherit',background:'linear-gradient(135deg,#e58085,#b4232a)',color:'#fff',boxShadow:'0 2px 0 #7a1a20'}},'Descontar '+$$(sumaR(ef))):null);}
  function panelCargas(){var ca=cargadoSem(),di=dispSem();
    var sum=function(L,k){return L.reduce(function(a,x){return a+(+x[k]||0);},0);};
    var T=[['Consumo (descuento)',di.cons,ca.cons,'monto',ponerCons,quitarCons,'#8a6d1a'],['Premios de ruleta (extra)',di.rul,ca.rul,'monto',ponerRul,quitarRul,'#1f5c3a'],['Retiros (extra)',di.ret,ca.ret,'pago_mensajero',ponerRet,quitarRet,'#24466e'],['Dinero por rendir (descuento)',di.ren,ca.ren,'monto',ponerRen,quitarRen,'#a3262d']];
    var hayD=T.some(function(t){return t[1].length;}),hayC=T.some(function(t){return t[2].length;});if(!hayD&&!hayC)return null;
    var b=function(l,f,col,dis,tt){return h('button',{type:'button',onClick:f,disabled:dis,title:tt||'',style:{border:'1px solid '+(dis?BD:col),background:dis?'#f4f5f7':'#fff',color:dis?'#a0a8b2':col,borderRadius:9,padding:'5px 11px',fontWeight:900,fontSize:11.5,cursor:dis?'default':'pointer',fontFamily:'inherit',whiteSpace:'nowrap'}},l);};
    return h('div',{style:{marginBottom:10,borderRadius:12,border:'1px solid '+BD,background:'#fff',overflow:'hidden'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',padding:'9px 12px',background:'linear-gradient(90deg,#17222e,#1f2d3d)',color:'#e9eef3'}},
        h('b',{style:{fontSize:12,letterSpacing:1,textTransform:'uppercase'}},'Cargas de la semana'),h('span',{style:{fontSize:11.5,color:'#b9c4cf'}},'Lo cargado se puede quitar mientras la fila no esté en Pagado'),
        h('span',{style:{marginLeft:'auto',display:'flex',gap:6}},
          h('button',{type:'button',disabled:!hayD,onClick:function(){Promise.all(T.map(function(t){return t[4](t[1]);})).then(function(){toast('Se cargó todo lo disponible.');});},style:{border:'none',borderRadius:9,padding:'6px 12px',fontWeight:900,fontSize:12,cursor:hayD?'pointer':'default',opacity:hayD?1:.5,background:'linear-gradient(135deg,#f7dd8c,#d9b553)',color:'#2a2310',fontFamily:'inherit'}},'Cargar todo lo disponible'),
          h('button',{type:'button',disabled:!hayC,onClick:function(){if(!window.__apDes){window.__apDes=1;toast('Toca otra vez "Deshacer todo" para confirmar.');setTimeout(function(){window.__apDes=0;},4000);return;}window.__apDes=0;Promise.all(T.map(function(t){return t[5](t[2]);})).then(function(){toast('Se quitó todo lo cargado esta semana.');});},style:{border:'1px solid #e2a3a6',borderRadius:9,padding:'6px 12px',fontWeight:900,fontSize:12,cursor:hayC?'pointer':'default',opacity:hayC?1:.5,background:'#fff',color:'#b4232a',fontFamily:'inherit'}},'Deshacer todo'))),
      T.map(function(t){var d=sum(t[1],t[3]),cg=sum(t[2],t[3]);
        return h('div',{key:t[0],style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',padding:'8px 12px',borderTop:'1px solid '+BD}},
          h('b',{style:{fontSize:12.5,color:t[6],minWidth:180}},t[0]),
          h('span',{style:{fontSize:12,color:'#5b6875',fontWeight:700}},'Disponible: ',h('b',{style:{color:TX}},$$(d)),' ('+t[1].length+')'),
          b('Cargar',function(){t[4](t[1]).then(function(){if(t[1].length)toast(t[0]+': cargado '+$$(d));});},t[6],!t[1].length),
          // 18-12-2026: el total cargado en la semana incluye filas ya pagadas; "en filas sin pagar" es lo que se puede quitar
          (function(){if(t[0].indexOf('Consumo')!==0)return h('span',{style:{fontSize:12,color:'#5b6875',fontWeight:700,marginLeft:8}},'Cargado: ',h('b',{style:{color:cg?t[6]:'#a0a8b2'}},$$(cg)),' ('+t[2].length+')');
            var all=consList.filter(function(x){return x.desc_semana===sem.desde;});var ta=sum(all,'monto');
            return h('span',{style:{fontSize:12,color:'#5b6875',fontWeight:700,marginLeft:8}},'Cargado en la semana: ',h('b',{style:{color:ta?t[6]:'#a0a8b2'}},$$(ta)),' ('+all.length+')',all.length!==t[2].length?h('span',{style:{color:'#8a96a3'}},' · en filas sin pagar '+$$(cg)+' ('+t[2].length+')'):null);})(),
          b('Quitar',function(){t[5](t[2]).then(function(){if(t[2].length)toast(t[0]+': se quitó '+$$(cg));});},'#b4232a',!t[2].length,'Devuelve a disponible lo cargado en filas que aún no están en Pagado'),
          t[0].indexOf('Consumo')===0?h('span',{style:{display:'flex',gap:5,alignItems:'center',marginLeft:'auto'}},h('span',{style:{fontSize:11,fontWeight:800,color:'#9a7d2a'}},'Exportar'),['xlsx','html','pdf'].map(function(f){var L=consList.filter(function(x){return x.desc_semana===sem.desde;}).concat(t[1]);return b(f==='xlsx'?'Excel':f.toUpperCase(),function(){exportarConsumo(L,f,t[1].length?'Consumo de la semana':'Consumo descontado esta semana');},t[6],!L.length,'Consumo cargado esta semana más el disponible, por bloque y por día');})):null,
          t[0].indexOf('ruleta')>=0&&t[2].length?h('span',{style:{display:'flex',gap:5,flexWrap:'wrap'}},t[2].map(function(x){return h('button',{key:x.id,type:'button',title:'Quitar solo este premio',onClick:function(){quitarRul([x]);},style:{border:'1px solid #e2a3a6',background:'#fff7f7',color:'#b4232a',borderRadius:999,padding:'2px 8px',fontSize:11,fontWeight:800,cursor:'pointer',fontFamily:'inherit'}},'× '+x.mensajero+' '+$$(x.monto));})):null);}));}
  // 10-12-2026: retiros hechos hasta el domingo de esta semana que todavía no están marcados "A pago" en
  // Retiros. Se cargan al pago cuando Luis decide (todos o por mensajero); al marcar Pagado quedan amarrados.
  function avisoRetiros(){if(datos.retiros&&datos.retiros.lista&&datos.retiros.lista.length)return null;var nom={};c.filas.forEach(function(f){nom[f.m]=1;});
    // 31-12-2026: a quien ya está en Pagado esta semana no se le suma nada (el retiro quedaría contado en dos semanas); y se agregan los montos fijos del mes.
    var L=retPend.filter(function(x){return nom[norm(x.mensajero)];});var FJ=fijosPend();if(!L.length&&!FJ.length)return null;
    var MESN=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
    var pag={};c.filas.forEach(function(f){if(f.pagado)pag[f.m]=1;});
    var por={};L.forEach(function(x){var k=norm(x.mensajero);var o=por[k]=por[k]||{n:0,t:0,d:x.fecha,h:x.fecha};o.n++;o.t+=(+x.pago_mensajero||0);if(x.fecha<o.d)o.d=x.fecha;if(x.fecha>o.h)o.h=x.fecha;});
    var tot=L.reduce(function(a,x){return a+(+x.pago_mensajero||0);},0)+FJ.reduce(function(a,x){return a+x.monto;},0);var ks=Object.keys(por).sort();
    // Con la semana ya marcada Pagada se pregunta: quitar el Pagado (aún no se le paga) o pagar los retiros aparte, amarrados a esta semana.
    function pagarAparte(k,lista,extra){if(bloq())return;var ids=lista.map(function(x){return x.id;});(ids.length?db.from('retiros').update({a_pago:true,pago_semana:sem.desde}).in('id',ids):Promise.resolve({})).then(function(r){if(r.error){toast('No se cargaron: '+r.error.message);return;}
      setRetSis(function(l){return l.concat(lista.map(function(x){return Object.assign({},x,{a_pago:true,pago_semana:sem.desde});}));});setRetPend(function(l){return l.filter(function(x){return ids.indexOf(x.id)<0;});});if(!c.retIncl)cambiar(function(n){n.retiros=n.retiros||{};n.retiros.incluir=true;});cargarFijo(extra);
      toast('Anotado: '+$$(lista.reduce(function(a,x){return a+(+x.pago_mensajero||0);},0)+extra.reduce(function(a,x){return a+x.monto;},0))+' de retiros a '+k+', aparte de su semana');});}
    function dialogo(){var k=typeof retAsk==='string'?retAsk:null,f=k&&c.filas.find(function(x){return x.m===k;});if(!f||!f.pagado)return null;var lista=L.filter(function(x){return norm(x.mensajero)===k;}),extra=FJ.filter(function(x){return x.m===k;});if(!lista.length&&!extra.length)return null;
      var t=lista.reduce(function(a,x){return a+(+x.pago_mensajero||0);},0)+extra.reduce(function(a,x){return a+x.monto;},0);var cerrar=function(){setRetAsk(null);};var sub={fontSize:12,color:'#5b6876',margin:'4px 2px 12px'};
      return h('div',{onClick:cerrar,style:{position:'fixed',inset:0,background:'rgba(10,14,20,.55)',zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center',padding:16}},h('div',{role:'dialog','aria-label':'Retiros de '+k,onClick:function(e){e.stopPropagation();},style:{background:'#fff',color:TX,borderRadius:14,padding:18,width:'100%',maxWidth:420,boxSizing:'border-box',fontSize:13.5,boxShadow:'0 24px 60px -20px rgba(0,0,0,.6)'}},
        h('div',{style:{fontWeight:900,fontSize:16,marginBottom:4}},'Retiros de '+k+': '+$$(t)),h('div',{style:{color:'#5b6876',marginBottom:14}},'Su semana está marcada como Pagada el '+dmy(f.pagado)+' por '+$$(f.total)+'. ¿Ya le transferiste ese pago?'),
        h('div',{style:{display:'flex',flexDirection:'column'}},h(Btn,{prim:true,onClick:function(){cerrar();marcarPago(f,false);cargar(lista,extra);}},'No le he pagado: quitar Pagado y sumar los retiros'),h('div',{style:sub},'Queda por pagar '+$$(f.total+t)+' en total.'),
          h(Btn,{onClick:function(){cerrar();pagarAparte(k,lista,extra);}},'Ya le pagué la semana: anotar los retiros aparte'),h('div',{style:sub},'Sigue en Pagado. Le transfieres solo '+$$(t)+'.'),h(Btn,{onClick:cerrar},'Cancelar'))));}
    function cargarFijo(lista){if(!lista.length)return;cambiar(function(n){n.acordados=n.acordados||[];lista.forEach(function(x){n.acordados.push({m:x.m,monto:x.monto,nota:'Retiros de '+MESN[+x.mes.slice(5,7)-1]+' (monto fijo)',fijoRet:x.mes});});});}
    function cargar(lista,extra){if(bloq())return;var ids=lista.map(function(x){return x.id;});var lotes=[];for(var i=0;i<ids.length;i+=200)lotes.push(ids.slice(i,i+200));
      Promise.all(lotes.map(function(l){return db.from('retiros').update({a_pago:true}).in('id',l);})).then(function(R){var e=R.find(function(r){return r&&r.error;});if(e){toast('No se cargaron los retiros: '+e.error.message);return;}
        var nuevos=lista.map(function(x){return Object.assign({},x,{a_pago:true});});setRetSis(function(l){return l.concat(nuevos);});
        setRetPend(function(l){return l.filter(function(x){return ids.indexOf(x.id)<0;});});if(!c.retIncl)cambiar(function(n){n.retiros=n.retiros||{};n.retiros.incluir=true;});cargarFijo(extra||[]);
        toast('Retiros cargados al pago: '+$$(lista.reduce(function(a,x){return a+(+x.pago_mensajero||0);},0)+(extra||[]).reduce(function(a,x){return a+x.monto;},0)));});}
    function todo(){var a=L.filter(function(x){return !pag[norm(x.mensajero)];}),f=FJ.filter(function(x){return !pag[x.m];});if(!a.length&&!f.length){toast('Los que faltan tienen la semana marcada como Pagada: toca su nombre para cargarlos.');return;}cargar(a,f);}
    var pill=function(key,tit,txt,k,on){return h('button',{key:key,type:'button',title:pag[k]?'La semana de '+k+' está marcada como Pagada. Toca para cargar sus retiros':tit,onClick:function(){if(pag[k])setRetAsk(k);else on();},
      style:{border:'1px solid #a9c1e0',background:'#fff',color:'#24466e',borderRadius:999,padding:'3px 10px',fontSize:11.5,fontWeight:800,cursor:'pointer',fontFamily:'inherit',borderStyle:pag[k]?'dashed':'solid'}},'+ '+txt+(pag[k]?' · semana pagada':''));};
    return h('div',{style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',padding:'10px 14px',marginBottom:10,borderRadius:12,border:'1px solid #b7cbe6',background:'linear-gradient(90deg,#eaf2fb,#f8fbfe)'}},dialogo(),
      h('div',{style:{flex:'1 1 320px',minWidth:0}},h('div',{style:{fontWeight:900,fontSize:13,color:'#24466e'}},'Retiros sin pagar hasta el '+dmy(retHasta)+': '+$$(tot)+' · '+L.length+(L.length===1?' retiro':' retiros')+(FJ.length?' y '+FJ.length+(FJ.length===1?' monto fijo':' montos fijos'):'')),
        h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:6}},ks.map(function(k){var o=por[k];return pill(k,'Cargar solo los retiros de '+k+' ('+dmy(o.d)+' al '+dmy(o.h)+')',k+' '+$$(o.t)+' · '+o.n+(o.n===1?' retiro':' retiros'),k,function(){cargar(L.filter(function(x){return norm(x.mensajero)===k;}));});}),
          FJ.map(function(x){return pill('f'+x.m+x.mes,'Cargar el monto fijo de retiros de '+x.m,x.m+' '+$$(x.monto)+' · fijo de '+MESN[+x.mes.slice(5,7)-1],x.m,function(){cargarFijo([x]);toast('Cargado: '+x.m+' '+$$(x.monto));});}))),
      h('button',{type:'button',onClick:todo,style:{border:'none',borderRadius:10,padding:'9px 16px',fontWeight:900,fontSize:12.5,cursor:'pointer',fontFamily:'inherit',background:'linear-gradient(135deg,#7fb2ea,#2f6fbd)',color:'#fff',boxShadow:'0 2px 0 #1f4f8a'}},'Cargar retiros al pago'));}
  function fDia(f){if(!f)return '';var d=new Date(String(f).slice(0,10)+'T12:00:00');return ['dom','lun','mar','mié','jue','vie','sáb'][d.getDay()]+' '+dmy(String(f).slice(0,10));}
  // 10-12-2026: premios en dinero de la ruleta por pagar (TODOS, de cualquier semana). Luis marca cuáles se
  // pagan en esta semana y los carga; los no marcados siguen disponibles para otra semana.
  function avisoRuleta(){var nom={};c.filas.forEach(function(f){nom[f.m]=1;});
    var L=rulPend.filter(function(x){return +x.monto>0;});if(!L.length)return null;
    var tot=L.reduce(function(a,x){return a+(+x.monto||0);},0);
    var sel=L.filter(function(x){return selRul[x.id];});var totSel=sel.reduce(function(a,x){return a+(+x.monto||0);},0);
    var todos=sel.length===L.length;
    function cargar(){var ok=sinPag(sel.filter(function(x){return nom[norm(x.mensajero)];}),'mensajero');var fuera=sel.filter(function(x){return !nom[norm(x.mensajero)];});
      if(fuera.length)toast(fuera.map(function(x){return x.mensajero;}).join(', ')+' no está en la tabla de esta semana: agrégalo con "Agregar fila" para pagarle el premio.');
      if(!ok.length)return;ponerRul(ok).then(function(){setSelRul({});toast('Premios cargados al pago: '+$$(ok.reduce(function(a,x){return a+(+x.monto||0);},0)));});}
    return h('div',{style:{padding:'10px 14px',marginBottom:10,borderRadius:12,border:'1px solid #b9d9c4',background:'linear-gradient(90deg,#e9f7ee,#f8fdf9)'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
        h('div',{style:{fontWeight:900,fontSize:13,color:'#1f5c3a',flex:'1 1 260px'}},'Premios de ruleta por pagar (todos): '+$$(tot)+' · '+L.length+(L.length===1?' premio':' premios')),
        h('label',{style:{display:'flex',gap:6,alignItems:'center',fontSize:12,fontWeight:800,color:'#1f5c3a',cursor:'pointer'}},h('input',{type:'checkbox',checked:todos,onChange:function(e){var n={};if(e.target.checked)L.forEach(function(x){n[x.id]=1;});setSelRul(n);}}),'Marcar todos'),
        h('button',{type:'button',disabled:!sel.length,onClick:cargar,style:{border:'none',borderRadius:10,padding:'9px 16px',fontWeight:900,fontSize:12.5,cursor:sel.length?'pointer':'default',opacity:sel.length?1:.5,fontFamily:'inherit',background:'linear-gradient(135deg,#7fd3a0,#2e9d62)',color:'#fff',boxShadow:'0 2px 0 #1f6b42'}},sel.length?'Pagar marcados · '+sel.length+' · '+$$(totSel):'Marca los premios a pagar')),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(250px,1fr))',gap:6,marginTop:8}},L.map(function(x){var on=!!selRul[x.id];var enT=!!nom[norm(x.mensajero)];
        return h('label',{key:x.id,title:enT?'':'No está en la tabla de pago de esta semana',style:{display:'flex',alignItems:'center',gap:8,padding:'6px 9px',borderRadius:9,cursor:'pointer',background:on?'#d6f0de':'#fff',border:'1px solid '+(on?'#2e9d62':'#cfe6d6')}},
          h('input',{type:'checkbox',checked:on,onChange:function(e){var v=e.target.checked;setSelRul(function(o){var n=Object.assign({},o);if(v)n[x.id]=1;else delete n[x.id];return n;});}}),
          h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:900,fontSize:12,color:'#1f3b2a'}},x.mensajero),h('div',{style:{fontSize:11,color:'#4f7a60',fontWeight:700}},(x.tipo&&x.tipo!=='dinero'?(x.tipo==='bencina'?'Bencina':x.tipo==='consumo'?'Consumo':String(x.premio_nombre||x.tipo))+' · ':'')+'Ruleta semana '+dmy(String(x.semana).slice(0,10))+' al '+dmy(sumar(String(x.semana).slice(0,10),6))+(enT?'':' · no está en la tabla'))),
          h('b',{style:{fontFamily:MONO,fontSize:13,color:'#1f5c3a'}},$$(x.monto)));})));}
  // 10-12-2026: consumo pendiente: desde qué día hay consumo sin cobrar y hasta qué día se cobra (domingo de
  // la semana que se paga). Se carga todo o por mensajero.
  // 10-12-2026: exportar el consumo pendiente (Excel / HTML / PDF) en tabla ordenada por fecha, con
  // subtotal por día, resumen por mensajero y total general.
  function exportarConsumo(L,fmt,tit){tit=tit||'Consumo sin cobrar';if(!L.length){toast('No hay consumo para exportar');return;}
    function bq(x){var b=String(x.bloque||'').trim().toLowerCase();return b?b.charAt(0).toUpperCase()+b.slice(1):'Sin bloque';}
    function u(x){return +x.cantidad||1;}function m(x){return +x.monto||0;}
    function sum(l,f){return l.reduce(function(a,x){return a+f(x);},0);}
    var A=L.slice().sort(function(a,b){return String(a.fecha).localeCompare(String(b.fecha))||String(a.mensajero_nombre).localeCompare(String(b.mensajero_nombre))||String(a.producto||'').localeCompare(String(b.producto||''));});
    var bloques=[],porB={};A.forEach(function(x){var b=bq(x);if(!porB[b]){porB[b]=[];bloques.push(b);}porB[b].push(x);});bloques.sort();
    var dias=[];A.forEach(function(x){var d=String(x.fecha).slice(0,10);if(dias.indexOf(d)<0)dias.push(d);});dias.sort();
    var ks=[];A.forEach(function(x){var k=norm(x.mensajero_nombre);if(ks.indexOf(k)<0)ks.push(k);});ks.sort();
    function grp(l,kf){var o={};l.forEach(function(x){var k=kf(x);(o[k]=o[k]||[]).push(x);});return o;}
    function fd(x){return String(x.fecha).slice(0,10);}function fm(x){return norm(x.mensajero_nombre);}
    var tot=sum(A,m),uni=sum(A,u),desde=dias[0],hasta=dias[dias.length-1];
    var nomArch=tit.replace(/[^A-Za-z0-9áéíóúñ ]/g,'').replace(/\s+/g,'_')+'_'+desde+'_a_'+hasta;
    if(fmt==='xlsx'){if(typeof XLSX==='undefined'){toast('El generador de Excel aún no carga, intenta de nuevo');return;}
      var wb=XLSX.utils.book_new();
      function hoja(n,rows,cols){var w=XLSX.utils.aoa_to_sheet(rows);w['!cols']=cols.map(function(c){return{wch:c};});XLSX.utils.book_append_sheet(wb,w,n.slice(0,31));}
      var r0=[[tit.toUpperCase()+' · desde '+fDia(desde)+' hasta '+fDia(hasta)],[],['Bloque','Unidades','Total']];
      bloques.forEach(function(b){r0.push([b,sum(porB[b],u),sum(porB[b],m)]);});r0.push(['TOTAL',uni,tot]);r0.push([]);
      r0.push(['Mensajero'].concat(bloques).concat(['Total']));
      ks.forEach(function(k){var l=A.filter(function(x){return fm(x)===k;});r0.push([k].concat(bloques.map(function(b){return sum(l.filter(function(x){return bq(x)===b;}),m);})).concat([sum(l,m)]));});
      r0.push(['TOTAL'].concat(bloques.map(function(b){return sum(porB[b],m);})).concat([tot]));
      hoja('Resumen',r0,[26].concat(bloques.map(function(){return 13;})).concat([13]));
      var r1=[['Fecha','Día'].concat(bloques).concat(['Total'])];
      dias.forEach(function(d){var l=A.filter(function(x){return fd(x)===d;});r1.push([dmy(d),fDia(d).split(' ')[0]].concat(bloques.map(function(b){return sum(l.filter(function(x){return bq(x)===b;}),m);})).concat([sum(l,m)]));});
      r1.push(['TOTAL',''].concat(bloques.map(function(b){return sum(porB[b],m);})).concat([tot]));
      hoja('Totales por día',r1,[12,6].concat(bloques.map(function(){return 13;})).concat([13]));
      bloques.forEach(function(b){var l=porB[b],g=grp(l,fd);var r=[[b.toUpperCase()+' · detalle por día'],[],['Fecha','Día','Mensajero','Producto','Cantidad','Precio unitario','Monto']];
        Object.keys(g).sort().forEach(function(d){g[d].forEach(function(x){r.push([dmy(d),fDia(d).split(' ')[0],x.mensajero_nombre,x.producto||'',u(x),+x.precio_unitario||0,m(x)]);});r.push(['','','Subtotal '+fDia(d),'',sum(g[d],u),'',sum(g[d],m)]);r.push([]);});
        r.push(['','','TOTAL '+b.toUpperCase(),'',sum(l,u),'',sum(l,m)]);
        hoja(b,r,[12,6,26,30,10,14,12]);});
      XLSX.writeFile(wb,nomArch+'.xlsx');return;}
    var w=fmt==='pdf'?window.open('','_blank'):null;
    cargarDoc().then(function(D){var e=D.esc,R='text-align:right;font-family:JetBrains Mono,monospace',TS='font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B',TN='font-weight:800;background:#2B2E20;color:#fff';
      function th(t,r){return '<th'+(r?' style="text-align:right"':'')+'>'+e(t)+'</th>';}
      var rb='<table class="tabla"><thead><tr>'+th('Bloque')+th('Unidades',1)+th('Total',1)+'</tr></thead><tbody>'+bloques.map(function(b){return '<tr><td><b>'+e(b)+'</b></td><td style="'+R+'">'+sum(porB[b],u)+'</td><td style="'+R+'">'+$$(sum(porB[b],m))+'</td></tr>';}).join('')
        +'<tr><td style="'+TN+'">Total</td><td style="'+TN+';'+R+'">'+uni+'</td><td style="'+TN+';'+R+'">'+$$(tot)+'</td></tr></tbody></table>';
      var cruz='<table class="tabla"><thead><tr>'+th('Mensajero')+bloques.map(function(b){return th(b,1);}).join('')+th('Total',1)+'</tr></thead><tbody>'+ks.map(function(k){var l=A.filter(function(x){return fm(x)===k;});return '<tr><td><b>'+e(k)+'</b></td>'+bloques.map(function(b){var v=sum(l.filter(function(x){return bq(x)===b;}),m);return '<td style="'+R+'">'+(v?$$(v):'—')+'</td>';}).join('')+'<td style="'+R+';font-weight:800">'+$$(sum(l,m))+'</td></tr>';}).join('')
        +'<tr><td style="'+TS+'">Total</td>'+bloques.map(function(b){return '<td style="'+TS+';'+R+'">'+$$(sum(porB[b],m))+'</td>';}).join('')+'<td style="'+TS+';'+R+'">'+$$(tot)+'</td></tr></tbody></table>';
      var pd='<table class="tabla"><thead><tr>'+th('Fecha')+bloques.map(function(b){return th(b,1);}).join('')+th('Total',1)+'</tr></thead><tbody>'+dias.map(function(d){var l=A.filter(function(x){return fd(x)===d;});return '<tr><td>'+e(fDia(d))+'</td>'+bloques.map(function(b){var v=sum(l.filter(function(x){return bq(x)===b;}),m);return '<td style="'+R+'">'+(v?$$(v):'—')+'</td>';}).join('')+'<td style="'+R+';font-weight:800">'+$$(sum(l,m))+'</td></tr>';}).join('')
        +'<tr><td style="'+TS+'">Total</td>'+bloques.map(function(b){return '<td style="'+TS+';'+R+'">'+$$(sum(porB[b],m))+'</td>';}).join('')+'<td style="'+TS+';'+R+'">'+$$(tot)+'</td></tr></tbody></table>';
      var n=3,cuerpo=D.seccionHTML(1,'Totales por bloque',rb)+D.seccionHTML(2,'Por mensajero y bloque',cruz)+D.seccionHTML(3,'Totales por día y bloque',pd);
      bloques.forEach(function(b){var l=porB[b],g=grp(l,fd);
        var det='<table class="tabla"><thead><tr>'+th('Fecha')+th('Mensajero')+th('Producto')+th('Cant.',1)+th('P. unit.',1)+th('Monto',1)+'</tr></thead><tbody>';
        Object.keys(g).sort().forEach(function(d){g[d].forEach(function(x,i){det+='<tr><td>'+(i===0?'<b>'+e(fDia(d))+'</b>':'')+'</td><td>'+e(x.mensajero_nombre)+'</td><td>'+e(x.producto||'')+'</td><td style="'+R+'">'+u(x)+'</td><td style="'+R+'">'+$$(+x.precio_unitario||0)+'</td><td style="'+R+'">'+$$(m(x))+'</td></tr>';});
          det+='<tr><td colspan="3" style="'+TS+'">Subtotal '+e(fDia(d))+'</td><td style="'+TS+';'+R+'">'+sum(g[d],u)+'</td><td style="'+TS+'"></td><td style="'+TS+';'+R+'">'+$$(sum(g[d],m))+'</td></tr>';});
        det+='<tr><td colspan="3" style="'+TN+'">Total '+e(b)+'</td><td style="'+TN+';'+R+'">'+sum(l,u)+'</td><td style="'+TN+'"></td><td style="'+TN+';'+R+'">'+$$(sum(l,m))+'</td></tr></tbody></table>';
        cuerpo+=D.seccionHTML(++n,b+' · detalle por día',det);});
      var html=D.documentoHTML({tipo:'CONSUMO DE MENSAJEROS',folio:'CM-'+desde.replace(/-/g,'').slice(2)+'-'+hasta.replace(/-/g,'').slice(2),fechaDoc:dmy(hoyCL()),
        titulo:tit,subtitulo:'Desde el '+fDia(desde)+' hasta el '+fDia(hasta),
        metaPares:[['Total',$$(tot)]].concat(bloques.slice(0,2).map(function(b){return [b,$$(sum(porB[b],m))];})).concat([['Mensajeros',String(ks.length)]]).concat(bloques.slice(2).map(function(b){return [b,$$(sum(porB[b],m))];})).concat([['Unidades',String(uni)],['Días con consumo',String(dias.length)]]),
        cuerpo:cuerpo,cierre:tit==='Consumo sin cobrar'?'Consumo registrado en Consumos con estado pendiente y aún no descontado en ningún pago semanal, separado por bloque.':'Consumo cargado al pago de la semana del '+dmy(sem.desde)+' al '+dmy(sem.hasta)+', más lo que siga sin cobrar, separado por bloque.',nombreArchivo:nomArch});
      if(fmt==='html'){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download=nomArch+'.html';document.body.appendChild(a);a.click();a.remove();return;}
      D.abrir(w,html);var t0=Date.now(),iv=setInterval(function(){try{if(w&&w.html2pdf&&w.descargarPDF){clearInterval(iv);w.descargarPDF();}else if(Date.now()-t0>15000)clearInterval(iv);}catch(x){clearInterval(iv);}},400);
    }).catch(function(){try{w&&w.close();}catch(x){}toast('No se pudo generar el documento');});}
  function avisoConsumo(){var nom={};c.filas.forEach(function(f){nom[f.m]=1;});
    var L=consPend.filter(function(x){return nom[norm(x.mensajero_nombre)];});if(!L.length)return null;
    var por={};L.forEach(function(x){var k=norm(x.mensajero_nombre);var o=por[k]=por[k]||{t:0,n:0,d:x.fecha,h:x.fecha};o.t+=(+x.monto||0);o.n++;if(x.fecha<o.d)o.d=x.fecha;if(x.fecha>o.h)o.h=x.fecha;});
    var tot=L.reduce(function(a,x){return a+(+x.monto||0);},0);var ks=Object.keys(por).sort();
    var desde=L.reduce(function(a,x){return !a||x.fecha<a?x.fecha:a;},null),hasta=L.reduce(function(a,x){return !a||x.fecha>a?x.fecha:a;},null);
    function cargar(lista){lista=sinPag(lista,'mensajero_nombre');if(!lista.length)return;ponerCons(lista).then(function(){toast('Consumo cargado: '+$$(lista.reduce(function(a,x){return a+(+x.monto||0);},0)));});}
    return h('div',{style:{padding:'10px 14px',marginBottom:10,borderRadius:12,border:'1px solid #f0cf7a',background:'linear-gradient(90deg,#fff8e1,#fffdf5)'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}},
        h('div',{style:{flex:'1 1 320px',minWidth:0}},
          h('div',{style:{fontWeight:900,fontSize:13,color:'#6b4e0a'}},'Todo el consumo sin cobrar: '+$$(tot)+' · '+L.length+(L.length===1?' producto':' productos')),
          (function(){var B={};L.forEach(function(x){var b=String(x.bloque||'').trim().toLowerCase()||'sin bloque';B[b]=(B[b]||0)+(+x.monto||0);});return h('div',{style:{fontSize:12,color:'#6b4e0a',marginTop:2,fontWeight:800}},Object.keys(B).sort().map(function(b){return (b.charAt(0).toUpperCase()+b.slice(1))+' '+$$(B[b]);}).join('  ·  '));})(),
          h('div',{style:{fontSize:12,color:'#6b4e0a',marginTop:3,fontWeight:700}},'Pendiente desde el ',h('b',null,fDia(desde)),' hasta el ',h('b',null,fDia(hasta)),' · al cargarlo queda como pagado en Consumos y se descuenta en esta semana')),
        h('div',{style:{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}},
          h('span',{style:{fontSize:11,fontWeight:800,color:'#9a7d2a'}},'Exportar'),
          ['xlsx','html','pdf'].map(function(f){return h('button',{key:f,type:'button',onClick:function(){exportarConsumo(L,f);},style:{border:'1px solid #d9b553',background:'#fff',color:'#6b4e0a',borderRadius:8,padding:'7px 11px',fontWeight:800,fontSize:11.5,cursor:'pointer',fontFamily:'inherit'}},f==='xlsx'?'Excel':f.toUpperCase());}),
          h('button',{type:'button',onClick:function(){cargar(L);},style:{border:'none',borderRadius:10,padding:'9px 16px',fontWeight:900,fontSize:12.5,cursor:'pointer',fontFamily:'inherit',background:'linear-gradient(135deg,#f7dd8c,#d9b553)',color:'#2a2310',boxShadow:'0 2px 0 #a8862c',marginLeft:4}},'Cargar todo el consumo'))),
      h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:8}},ks.map(function(k){var o=por[k];return h('button',{key:k,type:'button',title:'Cargar solo el consumo de '+k,onClick:function(){cargar(L.filter(function(x){return norm(x.mensajero_nombre)===k;}));},
        style:{border:'1px solid #ecd9a0',background:'#fff',color:'#6b4e0a',borderRadius:10,padding:'4px 10px',fontSize:11.5,fontWeight:800,cursor:'pointer',fontFamily:'inherit',textAlign:'left'}},'+ '+k+' '+$$(o.t),h('span',{style:{fontWeight:600,color:'#9a7d2a'}},' · '+(o.d===o.h?fDia(o.d):fDia(o.d)+' a '+fDia(o.h))));})));}
  // 10-12-2026: igual que la hoja SINIESTROS del Drive (CUADROS DE CONTROL): bloques por mes, con
  // estado en el sistema, cliente, valor, valor actualizado, observaciones, forma de pago al cliente y
  // resolución. Además: check = descontar el saldo completo esta semana, casilla = solo una parte.
  function tablaSiniestros(){var rows=c.sinRows;var t=sinQ.trim().toUpperCase();
    var PAGO={no_pagado:['NO SE HA PAGADO','#b03030','#fcecec'],descuento_facturacion:['DESCUENTO DE LA FACTURACIÓN','#1f7a4a','#e8f5ec'],transferencia_proveedor:['TRANSFERENCIA AL PROVEEDOR','#1f7a4a','#e8f5ec'],mediacion:['SE LOGRA MEDIACIÓN','#2f5f94','#e9f1f9'],sin_informar:['SIN INFORMAR','#8a6d1a','#fbf3dc']};
    var RES={pendiente:['POR PAGAR O DESCONTAR','#b03030','#fcecec'],mensajero:['DESCONTADA AL MENSAJERO','#1f7a4a','#e8f5ec'],sin_descuento:['NO HACE FALTA DESCUENTO','#2f5f94','#e9f1f9']};
    var EST={entregado:'Entregado',siniestro:'Siniestro',retorno:'Retorno',cancelado:'Cancelado',en_bodega:'En bodega',en_ruta:'En ruta',reprogramado:'Reprogramado',en_bodega_cancelado:'En bodega cancelado',en_bodega_fecha:'Bodega por fecha'};
    var etq=function(par){return h('span',{style:{display:'inline-block',padding:'2px 7px',borderRadius:6,fontSize:10,fontWeight:900,letterSpacing:.3,color:par[1],background:par[2],whiteSpace:'nowrap'}},par[0]);};
    var esPend=function(x){return !esVerde(x)&&x.resolucion!=='sin_descuento';};
    var vis=rows.filter(function(x){if(t&&(x.codigo+' '+x.m+' '+x.cliente+' '+x.nota).toUpperCase().indexOf(t)<0)return false;if(sinVer==='sem')return esVerde(x);if(sinVer==='pend')return esPend(x)||!!sinVerde.current[x.id];return true;});
    vis=vis.slice().sort(function(a,b){return String(a.fecha||'').localeCompare(String(b.fecha||''));});
    var totPend=rows.filter(esPend).reduce(function(a,x){return a+(x.valor||0);},0),nSem=rows.filter(esVerde).length,nPend=rows.filter(esPend).length;
    var chip=function(id,l){var on=sinVer===id;return h('button',{key:id,type:'button',onClick:function(){setSinVer(id);},style:{padding:'5px 10px',borderRadius:999,border:'1px solid '+(on?'#b4232a':BD),background:on?'linear-gradient(135deg,#e2555c,#a51f26)':'#fff',color:on?'#fff':TX,fontWeight:800,fontSize:11.5,cursor:'pointer',fontFamily:'inherit'}},l);};
    var cols=['','Código','Fecha','Mensajero','Estado en el sistema','Cliente dueño de encomienda','Valor','Valor actualizado','Observaciones','Forma de pago al cliente','Resolución'];
    var NUM={6:1,7:1};
    var cuerpo=[];var mesAct=null;var sub=null;
    var cierraMes=function(){if(!sub)return;cuerpo.push(h('tr',{key:'t'+sub.k},h('td',{colSpan:6,style:Object.assign({},tdS,{background:'#f6f8fa',fontWeight:800,color:'#5b6875',fontSize:11.5})},sub.n+(sub.n===1?' siniestro':' siniestros')),h('td',{style:Object.assign({},tdN,{background:'#f6f8fa',fontWeight:800})},$$(sub.v)),h('td',{colSpan:4,style:Object.assign({},tdS,{background:'#f6f8fa',fontSize:11.5,color:'#5b6875'})},sub.g?('Cobrado: '+$$(sub.g)+'  ·  Pendiente: '+$$(sub.v-sub.g)):'')));};
    vis.forEach(function(x){var mk=String(x.fecha||'').slice(0,7)||'sin';
      if(mk!==mesAct){cierraMes();mesAct=mk;sub={k:mk,n:0,v:0,g:0};var pm=mk.split('-');var tit=mk==='sin'?'SIN FECHA':(MESES[(+pm[1])-1]||'').toUpperCase()+' '+pm[0];
        cuerpo.push(h('tr',{key:'m'+mk},h('td',{colSpan:11,style:Object.assign({},tdS,{background:'linear-gradient(90deg,#fbeeee,#fff)',borderTop:'2px solid #e7b9bc',fontWeight:900,color:'#7a1d22',letterSpacing:1.2,fontSize:12})},h('span',{style:{position:'sticky',left:12}},tit))));}
      sub.n++;sub.v+=x.valor||0;if(esVerde(x))sub.g+=x.valor||0;
      var on=esVerde(x);var est=EST[x.estadoSis]||x.estadoDrive||'';
      cuerpo.push(h('tr',{key:x.id||x.codigo,className:'ap-row',style:{opacity:esPend(x)?1:.75}},
        h('td',{style:Object.assign({},tdS,{textAlign:'center'})},h('input',{type:'checkbox',checked:on,title:on?'Cobrado al mensajero (verde). Desmarca para volver a por pagar o descontar':'Marcar en verde: ya se le cobró al mensajero. No descuenta nada de la nómina',onChange:function(){verdeSin(x);},style:{accentColor:'#2e9e5b',width:16,height:16,cursor:'pointer'}})),
        h('td',{style:Object.assign({},tdS,{fontFamily:MONO,fontWeight:700})},x.codigo),
        h('td',{style:tdS},dmy(x.fecha)),
        h('td',{style:Object.assign({},tdS,{fontWeight:800})},x.m),
        h('td',{style:Object.assign({},tdS,{fontSize:11.5,color:'#5b6875'})},est),
        h('td',{style:Object.assign({},tdS,{maxWidth:200,overflow:'hidden',textOverflow:'ellipsis'})},x.cliente,x.destinatario?h('div',{style:{fontSize:10.5,color:'#7a8899'}},x.destinatario):null),
        (function(){var verde=esVerde(x);var pinta=verde;
          return h('td',{onClick:function(){verdeSin(x);},title:verde?'Cobrado al mensajero. Clic para volver a por pagar o descontar':'Clic para pintar de verde: ya se le cobró al mensajero',style:Object.assign({},tdN,{cursor:'pointer',background:pinta?'#c9ecd2':undefined,color:pinta?'#155c33':undefined,fontWeight:pinta?800:undefined,boxShadow:pinta?'inset 0 0 0 1px #8fd3a5':undefined})},x.valorOrig?$$(x.valorOrig):(x.valor&&x.valorAct==null?$$(x.valor):h('span',{style:{color:pinta?'#155c33':'#c26a12',fontFamily:'inherit',fontWeight:800,fontSize:10.5}},x.valorAct==null?'SIN VALOR':'')));})(),
        h('td',{style:Object.assign({},tdN,{color:x.valorAct!=null?TX:'#c3cad2'})},x.valorAct!=null?$$(x.valorAct):''),
        h('td',{style:Object.assign({},tdS,{whiteSpace:'normal',minWidth:180,maxWidth:280,fontSize:11.5})},x.nota),
        h('td',{style:tdS},(function(){var pp=PAGO[x.pago]||PAGO.no_pagado;return h('select',{value:x.pago in PAGO?x.pago:'no_pagado',onChange:function(e){pagoCliSin(x,e.target.value);},style:{padding:'4px 6px',borderRadius:6,border:'1px solid '+pp[2],background:pp[2],color:pp[1],fontWeight:900,fontSize:10.5,fontFamily:'inherit',cursor:'pointer',outline:'none'}},Object.keys(PAGO).map(function(k){return h('option',{key:k,value:k},PAGO[k][0]);}));})()),
        h('td',{style:tdS},etq(esVerde(x)?RES.mensajero:(RES[x.resolucion]||RES.pendiente)))));});
    cierraMes();
    return h('div',{id:'ap-sin',style:{marginTop:16}},h(Caja,null,h(Titulo,{der:'pendiente '+$$(totPend)},'Siniestros'),
      h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',padding:'8px 10px',borderBottom:'1px solid '+BD}},
        chip('pend','Por pagar o descontar · '+nPend),chip('sem','Cobrados al mensajero · '+nSem),chip('todos','Todos · '+rows.length),
        h('input',{value:sinQ,onChange:function(e){setSinQ(e.target.value);},placeholder:'Buscar código, mensajero, cliente u observación',style:{padding:'6px 10px',borderRadius:9,border:'1px solid '+BD,minWidth:260,fontFamily:'inherit',fontSize:12,outline:'none'}}),
        h('span',{style:{marginLeft:'auto',fontSize:11.5,color:'#7a8899'}},'Check o clic en el valor = verde: se descuenta al mensajero en esta semana y suma en su columna Siniestros. Si escribes un monto a mano en esa columna, manda lo escrito.')),
      h('div',{className:'ap-scroll',style:{overflowX:'auto',maxHeight:'70vh',overflowY:'auto'}},h('table',{style:{borderCollapse:'separate',borderSpacing:0,width:'100%'}},
        h('thead',null,h('tr',null,cols.map(function(x,i){return h('th',{key:i,style:Object.assign({},thS,{textAlign:NUM[i]?'right':'left'})},x);}))),
        h('tbody',null,cuerpo.length?cuerpo:h('tr',null,h('td',{colSpan:14,style:Object.assign({},tdS,{color:'#7a8899',padding:14})},sinVer==='sem'?'Esta semana no se descuenta ningún siniestro.':'No hay siniestros por pagar o descontar.')))))));}

  // ── MULTAS: incidencias que terminaron en multa (Banco de incidencias), por fecha de la falta dentro de la semana ──
  function tablaMultas(){var rows=c.mulRows;var g={};rows.forEach(function(x){(g[x.m]=g[x.m]||[]).push(x);});var ks=Object.keys(g).sort();
    var tt=rows.filter(function(x){return x.inc;}).reduce(function(a,x){return a+x.monto;},0);
    function setM(L,v){if(bloq())return;if(L[0].pag)marcarMultas(L.map(function(x){return x.id;}),v);cambiar(function(n){n.multas=n.multas||{};L.forEach(function(x){n.multas[x.id]=v;});});}
    var cuerpo=[];ks.forEach(function(k){var L=g[k];var sg=L.filter(function(x){return x.inc;}).reduce(function(a,x){return a+x.monto;},0);var allOn=L.every(function(x){return x.inc;});
      cuerpo.push(h('tr',{key:'g'+k},h('td',{style:Object.assign({},tdS,{background:'#fbeeee',borderTop:'1px solid #f0caca'})},h('input',{type:'checkbox',checked:allOn,onChange:function(e){setM(L,e.target.checked);}})),
        h('td',{colSpan:3,style:Object.assign({},tdS,{background:'#fbeeee',borderTop:'1px solid #f0caca',fontWeight:900,color:'#7a1d22'})},k,h('span',{style:{fontWeight:600,color:'#9a5b5f',marginLeft:8,fontSize:11.5}},L.length+(L.length===1?' multa':' multas')+(L[0].pag&&!allOn?' · ya pagado: '+(L.some(function(x){return x.inc;})?'las sin marcar pasan':'pasa'+(L.length>1?'n':''))+' a la semana siguiente':''))),
        h('td',{style:Object.assign({},tdN,{background:'#fbeeee',borderTop:'1px solid #f0caca',fontWeight:900,color:sg?'#b4232a':'#9aa5b1'})},$$(sg))));
      // una fila por código multado (con su valor); casilla, fecha y falta abarcan los códigos de la misma incidencia
      L.forEach(function(x){var C=x.cods&&x.cods.length?x.cods:[{cod:'',com:x.det.join(' · '),monto:x.monto}];var n=C.length;
        C.forEach(function(cd,j){var celdas=[];
          if(j===0){celdas.push(h('td',{key:'c',rowSpan:n,style:Object.assign({},tdS,{paddingLeft:16,verticalAlign:'top'})},h('input',{type:'checkbox',checked:x.inc,title:x.inc?'Se descuenta esta semana':x.pag?'Ya estaba pagado: se descuenta en la semana siguiente':'No se descuenta',onChange:function(e){setM([x],e.target.checked);}})),
            h('td',{key:'f',rowSpan:n,style:Object.assign({},tdS,{verticalAlign:'top'})},dmy(x.fecha)),
            h('td',{key:'m',rowSpan:n,style:Object.assign({},tdS,{whiteSpace:'normal',maxWidth:340,fontWeight:700,verticalAlign:'top'})},x.motivo,n>1?h('div',{style:{fontWeight:600,fontSize:11,color:'#9a5b5f'}},n+' códigos · '+$$(x.monto)):null,x.nota?h('div',{style:{fontWeight:400,fontSize:11,color:'#7a8899'}},x.nota):null));}
          celdas.push(h('td',{key:'d',style:Object.assign({},tdS,{whiteSpace:'normal',maxWidth:380,fontSize:11.5,color:'#4a5560'})},cd.cod?h('b',{style:{fontFamily:MONO,color:TX,marginRight:6}},cd.cod):null,cd.com||(cd.cod?'':'—')),
            h('td',{key:'v',style:Object.assign({},tdN,{color:'#b4232a',fontWeight:700})},$$(cd.monto)));
          cuerpo.push(h('tr',{key:x.id+'_'+j,className:'ap-row',style:{opacity:x.inc?1:.55}},celdas));});});});
    return h('div',{id:'ap-mul',style:{marginTop:16}},h(Caja,null,h(Titulo,{der:'esta semana '+$$(tt)},'Multas por descontar (Banco de incidencias)'),
      h('div',{style:{padding:'8px 10px',fontSize:11.5,color:'#7a8899',borderBottom:'1px solid '+BD}},'Solo multas aprobadas por Luis en el Banco de incidencias, con su valor por código, que aún no se descuentan. Marcadas = se descuentan y salen en el recibo; al marcar Pagado quedan como descontadas también en el Banco.'),
      h('div',{className:'ap-scroll',style:{overflowX:'auto',maxHeight:'50vh',overflowY:'auto'}},h('table',{style:{borderCollapse:'separate',borderSpacing:0,width:'100%'}},
        h('thead',null,h('tr',null,['','Fecha','Falta','Detalle (códigos / comentario)','Monto'].map(function(x,i){return h('th',{key:i,style:Object.assign({},thS,{textAlign:i===4?'right':'left'})},x);}))),
        h('tbody',null,cuerpo.length?cuerpo:h('tr',null,h('td',{colSpan:5,style:Object.assign({},tdS,{color:'#7a8899',padding:14})},'No hay multas con fecha en esta semana.')))))));}

  // ── RESUMEN POR CLIENTE ──
  function hojaResumen(){var gan=c.ingreso-c.pagado;var mg=c.ingreso?gan/c.ingreso:0;
    var kp=function(l,v,sub,col){return h('div',{className:'ap-card',style:{border:'1px solid '+BD,background:'#fff',padding:'12px 14px',flex:'1 1 180px',borderRadius:14,boxShadow:'0 10px 26px -20px rgba(18,22,28,.45)'}},h('div',{style:{fontSize:9.5,fontWeight:900,color:'#7a8899',textTransform:'uppercase',letterSpacing:1.3}},l),h('div',{style:{fontFamily:MONO,fontWeight:800,fontSize:21,color:col||TX,fontVariantNumeric:'tabular-nums'}},v),sub?h('div',{style:{fontSize:11,color:'#7a8899',marginTop:2}},sub):null);};
    var mxC=Math.max.apply(null,c.cliRows.map(function(x){return x.cobrado;}).concat([1]));
    var t1=h(Caja,null,h(Titulo,{der:$$(c.ingreso)},'Producción por cliente'),h('div',{className:'ap-scroll',style:{overflowX:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},
      h('thead',null,h('tr',null,['Cliente','Envíos','Tarifa','Cobrado','Pagado','Ganancia','Margen','Participación'].map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i&&i<7?'right':'left'})},t);}))),
      h('tbody',null,c.cliRows.map(function(x){var m=x.cobrado?x.ganancia/x.cobrado:0;return h('tr',{key:x.c,className:'ap-row'},h('td',{style:Object.assign({},tdS,{fontWeight:700})},x.c),h('td',{style:tdN},nf(x.n)),h('td',{style:Object.assign({},tdN,{color:x.tarifa?TX:'#d64545'})},x.tarifa?$$(x.tarifa):'sin tarifa'),h('td',{style:tdN},$$(x.cobrado)),h('td',{style:tdN},$$(x.pagado)),
          h('td',{style:Object.assign({},tdN,{color:x.ganancia<0?'#d64545':'#1f8f86',fontWeight:800})},$$(x.ganancia)),h('td',{style:Object.assign({},tdN,{color:m<0.15?'#c26a12':TX})},(m*100).toFixed(1)+'%'),
          h('td',{style:Object.assign({},tdS,{minWidth:140})},h('div',{style:{display:'flex',alignItems:'center',gap:8}},h('div',{style:{flex:1}},h(Barra,{valor:x.cobrado,max:mxC})),h('span',{style:{fontFamily:MONO,fontSize:11,color:'#7a8899',width:44,textAlign:'right'}},(c.ingreso?x.cobrado/c.ingreso*100:0).toFixed(1)+'%'))));}),
        h('tr',null,h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'TOTAL'),h('td',{style:tdT},nf(base.length)),h('td',{style:tdT}),h('td',{style:tdT},$$(c.ingreso)),h('td',{style:tdT},$$(c.pagado)),h('td',{style:tdT},$$(gan)),h('td',{style:tdT},(mg*100).toFixed(1)+'%'),h('td',{style:tdT}))))));
    var fsM=c.filas.filter(function(f){return f.n;}).sort(function(a,b){return b.semana-a.semana;});var mxM=Math.max.apply(null,fsM.map(function(f){return f.semana;}).concat([1]));
    var t2=h(Caja,null,h(Titulo,{der:$$(c.pagado)},'Producción por mensajero'),h('div',{className:'ap-scroll',style:{overflowX:'auto',maxHeight:520,overflowY:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},
      h('thead',null,h('tr',null,['Despachador','Envíos','Tarifa','Producción','Días','Envíos/día',''].map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{textAlign:i&&i<6?'right':'left'})},t);}))),
      h('tbody',null,fsM.map(function(f,i){var dd=Object.keys((c.porM[f.m]||{}).dias||{}).length;return h('tr',{key:f.m,className:'ap-row'},h('td',{style:Object.assign({},tdS,{fontWeight:700})},h('span',{style:{display:'inline-block',width:22,color:i<3?ORO:'#9aa5b1',fontFamily:MONO,fontWeight:900}},i+1),f.m),h('td',{style:tdN},nf(f.n)),h('td',{style:tdN},$$(f.tarifa)),h('td',{style:tdN},$$(f.semana)),h('td',{style:tdN},dd),h('td',{style:tdN},dd?(f.n/dd).toFixed(1):'0'),h('td',{style:Object.assign({},tdS,{minWidth:110})},h(Barra,{valor:f.semana,max:mxM})));})))));
    var mxD=Math.max.apply(null,c.dias.map(function(d){return d.cobrado;}).concat([1]));
    var t3=h(Caja,null,h(Titulo,null,'Volumen por día'),
      h('div',{style:{display:'flex',alignItems:'flex-end',gap:10,height:170,padding:'16px 16px 6px'}},c.dias.map(function(d){var w=d.cobrado/mxD;var wp=d.pagado/mxD;
        return h('div',{key:d.f,style:{flex:1,display:'flex',flexDirection:'column',alignItems:'center',gap:4,minWidth:0}},h('div',{style:{fontFamily:MONO,fontSize:10.5,color:'#7a8899'}},nf(d.n)),
          h('div',{style:{width:'100%',maxWidth:46,height:120,display:'flex',alignItems:'flex-end',gap:3}},h('div',{title:'Cobrado '+$$(d.cobrado),style:{flex:1,height:Math.max(3,w*120),borderRadius:'6px 6px 2px 2px',background:'linear-gradient(180deg,'+ORO+',#b8902e)'}}),h('div',{title:'Pagado '+$$(d.pagado),style:{flex:1,height:Math.max(3,wp*120),borderRadius:'6px 6px 2px 2px',background:'linear-gradient(180deg,'+CIAN+',#1f8f86)'}})),
          h('div',{style:{fontSize:11,fontWeight:800,color:TX}},dm(d.f)));})),
      h('div',{style:{display:'flex',gap:14,padding:'0 16px 10px',fontSize:11,color:'#7a8899'}},h('span',null,h('span',{style:{display:'inline-block',width:10,height:10,borderRadius:3,background:ORO,marginRight:5}}),'Cobrado'),h('span',null,h('span',{style:{display:'inline-block',width:10,height:10,borderRadius:3,background:CIAN,marginRight:5}}),'Pagado')),
      h('table',{style:{borderCollapse:'collapse',width:'100%'}},h('thead',null,h('tr',null,['Fecha','Envíos','Cobrado','Pagado','Ganancia'].map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i?'right':'left'})},t);}))),
        h('tbody',null,c.dias.map(function(d){return h('tr',{key:d.f,className:'ap-row'},h('td',{style:tdS},dmy(d.f)),h('td',{style:tdN},nf(d.n)),h('td',{style:tdN},$$(d.cobrado)),h('td',{style:tdN},$$(d.pagado)),h('td',{style:Object.assign({},tdN,{color:'#1f8f86',fontWeight:800})},$$(d.ganancia)));}))));
    var dOp=c.dias.filter(function(d){return d.n;}).length;
    return h('div',null,h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginBottom:14}},kp('Envíos totales',nf(base.length),dOp+' días operados · '+nf(dOp?base.length/dOp:0)+' por día'),kp('Ingreso cobrado',$$(c.ingreso),'ticket promedio '+$$(base.length?c.ingreso/base.length:0)),kp('Pagado a mensajeros',$$(c.pagado),'costo promedio '+$$(base.length?c.pagado/base.length:0)),kp('Ganancia bruta',$$(gan),'por envío '+$$(base.length?gan/base.length:0),'#1f8f86'),kp('Margen bruto',(mg*100).toFixed(1)+'%',c.cliRows.length+' clientes · '+fsM.length+' mensajeros')),
      h('div',{style:{fontSize:11.5,color:'#7a8899',marginBottom:12}},'Ingreso = envíos entregados en la semana × tarifa del cliente, igual que tu hoja. El cobro oficial (Colina, Padre Hurtado, pesados, retornos) sigue en Cobros a Clientes.'),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(480px,1fr))',gap:14}},h('div',{style:{display:'flex',flexDirection:'column',gap:14}},t1,t3),t2));}

  // ── EQUIPO (jefe de ruta) ──
  // ── Exportar el detalle completo de un equipo (jefe de ruta) ──
  function equipoFilas(j){var eq=(j.equipo||[]).map(norm);return c.filas.filter(function(f){return eq.indexOf(f.m)>=0;});}
  function pdfEquipo(j){var w=window.open('','_blank');cargarDoc().then(function(D){var eq=(j.equipo||[]).map(norm),fs=equipoFilas(j);var fmt=function(v){return (v<0?'-$':'$')+nf(Math.abs(v));};
      var t={n:0,semana:0,extra:0,rul:0,descuentos:0,total:0};fs.forEach(function(f){t.n+=f.n;t.semana+=f.semana;t.extra+=f.extra-(+f.exRul||0);t.rul+=(+f.exRul||0);t.descuentos+=f.descuento+f.consumo+f.siniestros+f.multas+f.rendir;t.total+=f.total;});
      var th=function(a,r){return '<th'+(r?' style="text-align:right"':'')+'>'+a+'</th>';},td=function(a,r,b){return '<td style="'+(r?'text-align:right;font-family:JetBrains Mono,monospace;':'')+(b?'font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B;':'')+'">'+a+'</td>';};
      var cuerpo='<div class="sec"><h2>1. Resumen del equipo</h2><table class="tabla"><thead><tr>'+th('Mensajero')+th('Envíos',1)+th('Tarifa',1)+th('Total semana',1)+th('Extra',1)+th('Ruleta',1)+th('Descuentos',1)+th('Total a pagar',1)+'</tr></thead><tbody>'
        +fs.map(function(f){return '<tr>'+td(esc(tit(f.m)))+td(nf(f.n),1)+td(fmt(f.tarifa),1)+td(fmt(f.semana),1)+td(fmt(f.extra-(+f.exRul||0)),1)+td(fmt(+f.exRul||0),1)+td((f.descuento+f.consumo+f.siniestros+f.multas+f.rendir)?'-'+fmt(f.descuento+f.consumo+f.siniestros+f.multas+f.rendir):'$0',1)+td('<b>'+fmt(f.total)+'</b>',1)+'</tr>';}).join('')
        +'<tr>'+td('Total equipo',0,1)+td(nf(t.n),1,1)+td('',1,1)+td(fmt(t.semana),1,1)+td(fmt(t.extra),1,1)+td(fmt(t.rul),1,1)+td(t.descuentos?'-'+fmt(t.descuentos):'$0',1,1)+td(fmt(t.total),1,1)+'</tr></tbody></table></div>';
      var dl=[];for(var i=0;i<7;i++)dl.push(sumar(sem.desde,i));
      cuerpo+='<div class="sec"><h2>2. Entregas por día</h2><table class="tabla"><thead><tr>'+th('Mensajero')+dl.map(function(d,i){return '<th style="text-align:center">'+['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'][i]+' '+dm(d)+'</th>';}).join('')+th('Total',1)+'</tr></thead><tbody>'
        +fs.map(function(f){var o=c.porM[f.m]||{dias:{}};return '<tr>'+td(esc(tit(f.m)))+dl.map(function(d){return '<td style="text-align:center">'+((o.dias||{})[d]||'')+'</td>';}).join('')+td('<b>'+f.n+'</b>',1)+'</tr>';}).join('')
        +'<tr>'+td('Total',0,1)+dl.map(function(d){var tt=fs.reduce(function(a,f){return a+(((c.porM[f.m]||{}).dias||{})[d]||0);},0);return '<td style="text-align:center;font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B">'+tt+'</td>';}).join('')+td(nf(t.n),1,1)+'</tr></tbody></table></div>';
      cuerpo+='<div class="sec"><h2>3. Detalle de pago por mensajero</h2></div>';
      fs.forEach(function(f){var o=reciboOpts(f.m);if(!o)return;cuerpo+='<div class="sec" style="break-inside:avoid"><h3 style="margin:10px 0 6px;font-size:13px">'+esc(tit(f.m))+' <span style="color:#888;font-weight:600">· '+f.n+' entregas · tarifa '+fmt(f.tarifa)+(f.pendiente?' · adelanto pendiente '+fmt(f.pendiente):'')+'</span></h3><table class="tabla"><thead><tr><th>Concepto</th><th style="text-align:right">Detalle</th><th style="text-align:right">Monto</th></tr></thead><tbody>'+o._lin
        +'<tr>'+td('Total a pagar',0,1)+td('',0,1)+td(fmt(f.total),1,1)+'</tr></tbody></table></div>';});
      cuerpo+='<div class="resultado" style="border-color:#2E7D32;background:#F1F8F2"><div class="gr" style="color:#2E7D32">'+fmt(t.total)+'</div><div class="dt"><b>Total a pagar equipo '+esc(j.nombre)+'</b><br>'+fs.length+' mensajeros · '+nf(t.n)+' entregas · semana '+String(sem.num).padStart(2,'0')+' de '+sem.mes+' · del '+dmy(sem.desde)+' al '+dmy(sem.hasta)+'</div></div>';
      D.abrir(w,D.documentoHTML({tipo:'DETALLE DE PAGO DE EQUIPO',folio:'PE-'+sem.desde.replace(/-/g,'').slice(2)+'-'+String(j.nombre).replace(/[^A-Za-z]/g,'').toUpperCase().slice(0,8),fechaDoc:dmy(hoyCL()),
        titulo:'Detalle de pago · '+j.nombre,subtitulo:'Semana '+String(sem.num).padStart(2,'0')+' · del '+dmy(sem.desde)+' al '+dmy(sem.hasta),
        metaPares:[['Equipo',j.nombre],['Mensajeros',String(fs.length)],['Entregas',nf(t.n)],['Total a pagar',fmt(t.total)]],
        cuerpo:cuerpo,firmas:['TransPgso SpA',j.nombre+' · Recibí conforme'],
        cierre:'Detalle de pago de cada mensajero del equipo, con cada extra, consumo, multa, siniestro y descuento registrado en el Archivo de Pago. Entregas = piezas con estado Entregado y fecha real de entrega dentro de la semana.',
        nombreArchivo:'Detalle_pago_'+String(j.nombre).replace(/\s+/g,'_')+'_'+sem.desde}));
    }).catch(function(){try{w&&w.close();}catch(x){}toast('No se pudo generar el detalle del equipo');});}
  function xlsEquipo(j){if(!window.XLSX){toast('El lector de Excel aún no carga');return;}var X=window.XLSX,wb=X.utils.book_new();var fs=equipoFilas(j),eq=(j.equipo||[]).map(norm);
    var a=[['DETALLE DE PAGO '+j.nombre],['Semana '+String(sem.num).padStart(2,'0')+' · del '+dmy(sem.desde)+' al '+dmy(sem.hasta)],[],['Mensajero','Envíos','Tarifa','Total semana','Adelanto','Descuento adelanto','Préstamo pendiente','Extra','Ruleta','Consumo','Siniestros','Multas','Por rendir','Total a pagar']];
    var t=[0,0,0,0,0,0,0,0,0,0,0,0];fs.forEach(function(f){var xr=+f.exRul||0;var v=[f.n,f.semana,f.adelanto,f.descuento,f.pendiente,f.extra-xr,xr,f.consumo,f.siniestros,f.multas,f.rendir,f.total];v.forEach(function(x,i){t[i]+=x;});a.push([f.m,f.n,f.tarifa,f.semana,f.adelanto,f.descuento,f.pendiente,f.extra-xr,xr,f.consumo,f.siniestros,f.multas,f.rendir,f.total]);});
    a.push(['TOTAL EQUIPO',t[0],'',t[1],t[2],t[3],t[4],t[5],t[6],t[7],t[8],t[9],t[10],t[11]]);
    var ws=X.utils.aoa_to_sheet(a);ws['!cols']=[{wch:24},{wch:9},{wch:9},{wch:14},{wch:12},{wch:14},{wch:14},{wch:12},{wch:10},{wch:11},{wch:10},{wch:14}];X.utils.book_append_sheet(wb,ws,'RESUMEN EQUIPO');
    var d=[['Mensajero','Concepto','Detalle','Monto']];fs.forEach(function(f){var o=reciboOpts(f.m);if(!o)return;o._items.forEach(function(it){d.push([f.m,it.c,it.d,it.m]);});d.push([f.m,'TOTAL A PAGAR','',f.total]);d.push([]);});
    var ws2=X.utils.aoa_to_sheet(d);ws2['!cols']=[{wch:22},{wch:70},{wch:22},{wch:12}];X.utils.book_append_sheet(wb,ws2,'DETALLE POR MENSAJERO');
    var dl=[];for(var i=0;i<7;i++)dl.push(sumar(sem.desde,i));var e=[['Fecha'].concat(eq,['Total equipo'])];dl.forEach(function(dd){var tt=0;e.push([dmy(dd)].concat(eq.map(function(m){var n=((c.porM[m]||{}).dias||{})[dd]||0;tt+=n;return n;}),[tt]));});
    X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(e),'ENVIOS POR DIA');
    X.writeFile(wb,'Detalle_pago_'+String(j.nombre).replace(/\s+/g,'_')+'_Semana_'+String(sem.num).padStart(2,'0')+'_'+dm(sem.desde)+'_al_'+dm(sem.hasta)+'.xlsx');}

  function hojaEquipo(j){var eq=(j.equipo||[]).map(norm);var fs=c.filas.filter(function(f){return eq.indexOf(f.m)>=0;}).map(function(f){return Object.assign({},f,{extraSR:(+f.extra||0)-(+f.exRul||0),ruleta:+f.exRul||0});});
    // 18-12-2026: la ruleta va en su propia columna; "Extra" queda con periferias, retiros, acuerdos y manuales
    var t={n:0,semana:0,adelanto:0,descuento:0,pendiente:0,extraSR:0,ruleta:0,consumo:0,siniestros:0,multas:0,rendir:0,total:0};fs.forEach(function(f){Object.keys(t).forEach(function(k){t[k]+=(+f[k]||0);});});
    var diasL=[];for(var i=0;i<7;i++)diasL.push(sumar(sem.desde,i));
    var porCli={};base.forEach(function(e){if(eq.indexOf(e.mensajero)<0)return;var o=porCli[e.cliente||'']=porCli[e.cliente||'']||{};o[e.mensajero]=(o[e.mensajero]||0)+1;});
    function tab(tit,heads,rows){return h(Caja,{style:{marginBottom:12}},h(Titulo,null,tit),h('div',{style:{overflowX:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},h('thead',null,h('tr',null,heads.map(function(x,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i?'right':'left'})},x);}))),h('tbody',null,rows))));}
    return h('div',null,
      h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginBottom:10}},h(Btn,{prim:true,onClick:function(){pdfEquipo(j);}},'Detalle del equipo (PDF)'),h(Btn,{onClick:function(){xlsEquipo(j);}},'Detalle del equipo (Excel)'),h(Btn,{disabled:zipeando,onClick:function(){descargarTodas(equipoFilas(j).map(function(f){return f.m;}),j.nombre);}},zipeando?'Generando '+(zipeando===true?'':zipeando)+'…':'Recibos del equipo (ZIP)'),h('span',{style:{fontSize:11.5,color:'#7a8899'}},fs.length+' mensajeros · '+$$(t.total)+' a pagar')),
      tab('1. Pago de la semana',['Mensajero','Envíos','Tarifa','Total semana','Adelanto','Descuento adelanto','Préstamo pendiente','Extra','Ruleta','Consumo','Siniestros','Multas','Por rendir','Total a pagar'],fs.map(function(f){return h('tr',{key:f.m},h('td',{style:tdS},f.m),h('td',{style:tdN},nf(f.n)),h('td',{style:tdN},$$(f.tarifa)),['semana','adelanto','descuento','pendiente','extraSR','ruleta','consumo','siniestros','multas','rendir','total'].map(function(k){return h('td',{key:k,style:tdN},$$(f[k]));}));}).concat([h('tr',{key:'t'},h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'TOTAL EQUIPO'),h('td',{style:tdT},nf(t.n)),h('td',{style:tdT}),['semana','adelanto','descuento','pendiente','extraSR','ruleta','consumo','siniestros','multas','rendir','total'].map(function(k){return h('td',{key:k,style:tdT},$$(t[k]));}))])),
      (function(){var L=[];fs.forEach(function(f){(f.rulL||[]).forEach(function(g){if(+g.monto)L.push({m:f.m,g:g});});});if(!L.length)return null;
        return tab('Ruleta pagada esta semana',['Mensajero','Premio','Semana ganada','Tipo','Monto'],L.map(function(x,i){return h('tr',{key:i},h('td',{style:tdS},x.m),h('td',{style:tdS},x.g.premio_nombre||''),h('td',{style:tdS},x.g.semana?dm(x.g.semana)+' al '+dm(sumar(x.g.semana,6)):''),h('td',{style:tdS},x.g.tipo==='puesto'?'Podio':'Giro'),h('td',{style:tdN},$$(x.g.monto)));}).concat([h('tr',{key:'t'},h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'TOTAL'),h('td',{style:tdT}),h('td',{style:tdT}),h('td',{style:tdT}),h('td',{style:tdT},$$(t.ruleta)))]));})(),
      tab('2. Pago extra por periferia del equipo',['Mensajero','Envíos periferia','Valor por envío','Monto'],c.perRows.filter(function(x){return eq.indexOf(x.m)>=0;}).map(function(x){return h('tr',{key:x.m},h('td',{style:tdS},x.m),h('td',{style:tdN},nf(x.cant)),h('td',{style:tdN},$$(x.tarifa)),h('td',{style:tdN},$$(x.total)));})),
      tab('3. Envíos por día (fecha de entrega)',['Fecha'].concat(eq,['Total equipo']),diasL.map(function(d){var tt=0;return h('tr',{key:d},h('td',{style:tdS},dmy(d)),eq.map(function(m){var n=((c.porM[m]||{}).dias||{})[d]||0;tt+=n;return h('td',{key:m,style:tdN},nf(n));}),h('td',{style:tdT},nf(tt)));})),
      tab('4. Envíos por cliente',['Cliente'].concat(eq,['Total equipo']),Object.keys(porCli).sort().map(function(cl){var tt=0;return h('tr',{key:cl},h('td',{style:tdS},cl),eq.map(function(m){var n=porCli[cl][m]||0;tt+=n;return h('td',{key:m,style:tdN},nf(n));}),h('td',{style:tdT},nf(tt)));})));}

  // ── BASE DE DATOS NUEVA ──
  function hojaBase(){var Cm={};clis.forEach(function(x){Cm[norm(x.nombre)]=+x.tarifa||0;});var Tm={};c.filas.forEach(function(f){Tm[f.m]=f.tarifa;});
    var t=q.trim().toUpperCase();var L=t?base.filter(function(e){return (e.codigo+' '+e.cliente+' '+e.mensajero+' '+e.comuna+' '+(e.destinatario||'')).toUpperCase().indexOf(t)>=0;}):base;
    var vis=L.slice(0,500);
    return h('div',null,h('div',{style:{display:'flex',gap:10,alignItems:'center',marginBottom:8,flexWrap:'wrap'}},h('input',{className:'form-input',style:{margin:0,maxWidth:340},placeholder:'Buscar código, cliente, mensajero o comuna',value:q,onChange:function(e){setQ(e.target.value);}}),
        h('span',{style:{fontSize:12,color:'#595959'}},nf(L.length)+' filas'+(L.length>500?' (se muestran 500; el Excel trae todas)':''))),
      h(Caja,{style:{overflowX:'auto',maxHeight:'72vh',overflowY:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},
        h('thead',null,h('tr',null,['#','Código','Cliente','Destinatario','Comuna','Mensajero','Fecha Recepción','Fecha Entrega','P/U Cliente','P/U Delivery','Ganancia'].map(function(x,i){return h('th',{key:i,style:thS},x);}))),
        h('tbody',null,vis.map(function(e,i){var pc=Cm[norm(e.cliente)]||0,pd=Tm[e.mensajero]||0;return h('tr',{key:e.codigo+i},h('td',{style:tdN},i+1),h('td',{style:Object.assign({},tdS,{fontFamily:'JetBrains Mono, Consolas, monospace'})},e.codigo),h('td',{style:tdS},e.cliente),h('td',{style:tdS},e.destinatario),h('td',{style:tdS},e.comuna),h('td',{style:tdS},e.mensajero),h('td',{style:tdS},dmy(e.fecha)),h('td',{style:tdS},dmy(e.fecha_entrega)),h('td',{style:tdN},$$(pc)),h('td',{style:tdN},$$(pd)),h('td',{style:tdN},$$(pc-pd)));})))));}
}
window.ArchivoPago=ArchivoPago;
})();
