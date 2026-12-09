// Archivo de Pago (08-12-2026) -- el archivo de pago semanal de Luis ("Semana NN - ARCHIVO DE PAGO dd-mm AL dd-mm.xlsx")
// dentro del sistema, con las mismas hojas y columnas:
//   DETALLE DE PAGO: MENSAJERO | ENVÍOS | TARIFA | TOTAL SEMANA | TOTAL ADELANTO | DESCUENTO | PRÉSTAMO PENDIENTE | EXTRA | CONSUMO | TOTAL A PAGAR
//     Total semana = envíos entregados en la semana (lunes a domingo, fecha real de entrega) x tarifa del mensajero
//     Préstamo pendiente = Total adelanto − Descuento (pasa como Total adelanto a la semana siguiente)
//     Extra = periferias + extra por comuna (Yosbel) + retiros + extras acordados + extra manual
//     Total a pagar = Total semana − Descuento − Consumo − Siniestros + Extra
//     Siniestros (09-12-2026): se eligen de la tabla siniestros (check = monto completo, o monto parcial); se guardan en
//     datos.sinDesc y se marcan en siniestros.descontado_mensajero_* (acumulado entre semanas).
//   Liquidación por mensajero: detalle individual descargable en PDF o Excel (y todas juntas en ZIP).
//   Tablas al lado: siniestros a descontar (observación), pago extra por periferias, pago extra por retiros, extras acordados.
//   RESUMEN POR CLIENTE, EQUIPOS (jefes de ruta) y BASE DE DATOS NUEVA. Se descarga como Excel con esas hojas.
// Lo que se edita (celdas amarillas) se guarda por semana en archivo_pago_semana.datos. Nada se bloquea: una semana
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
 '.ap-scroll::-webkit-scrollbar{height:9px;width:9px}.ap-scroll::-webkit-scrollbar-thumb{background:#c9ced6;border-radius:9px}'+
 '@keyframes apPulse{0%{box-shadow:0 0 0 0 rgba(56,214,196,.55)}70%{box-shadow:0 0 0 8px rgba(56,214,196,0)}100%{box-shadow:0 0 0 0 rgba(56,214,196,0)}}'+
 '.ap-dot{width:8px;height:8px;border-radius:9px;background:#38d6c4;animation:apPulse 2s infinite;display:inline-block}'+
 '@keyframes apIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}.ap-in{animation:apIn .35s ease both}';
 document.head.appendChild(st);})();
var thS={background:'linear-gradient(180deg,#1f2d3d,#17222e)',color:'#dfe7ef',fontWeight:800,fontSize:10.5,letterSpacing:.8,padding:'9px 10px',borderBottom:'2px solid '+ORO,textAlign:'left',whiteSpace:'nowrap',position:'sticky',top:0,zIndex:2,textTransform:'uppercase'};
var tdS={padding:'6px 10px',borderBottom:'1px solid '+BD,fontSize:12.5,color:TX,whiteSpace:'nowrap',background:'#fff'};
var tdN=Object.assign({},tdS,{textAlign:'right',fontFamily:MONO,fontVariantNumeric:'tabular-nums',fontSize:12.3});
var tdT=Object.assign({},tdN,{fontWeight:900,background:'linear-gradient(180deg,#1f2d3d,#17222e)',color:ORO,borderBottom:'none',position:'sticky',bottom:0,zIndex:1});
function Celda(p){var _e=useState(false),ed=_e[0],setEd=_e[1];var _v=useState(''),v=_v[0],setV=_v[1];
  var st=Object.assign({},tdN,{background:p.manual?'#fff1cc':AM,cursor:'text',minWidth:p.w||80,borderLeft:'2px solid '+(p.manual?'#f0b429':'rgba(232,199,102,.35)')});
  if(ed)return h('td',{className:'ap-ed',style:Object.assign({},st,{padding:0})},h('input',{autoFocus:true,value:v,onChange:function(e){setV(e.target.value);},
    onBlur:function(){setEd(false);p.onChange(v===''?null:num(v));},onKeyDown:function(e){if(e.key==='Enter')e.target.blur();if(e.key==='Escape'){setEd(false);}},
    style:{width:'100%',boxSizing:'border-box',border:'none',boxShadow:'inset 0 0 0 2px '+CIAN,background:'#fff',padding:'6px 10px',font:'inherit',textAlign:'right',outline:'none'}}));
  return h('td',{className:'ap-ed',style:st,title:p.title||'Clic para editar',onClick:function(){setV(p.valor==null?'':String(Math.round(p.valor)));setEd(true);}},p.money===false?nf(p.valor):$$(p.valor));}
function CeldaTxt(p){return h('td',{className:'ap-ed',style:Object.assign({},tdS,{background:AM,padding:0,borderLeft:'2px solid rgba(232,199,102,.35)'})},h('input',{value:p.valor||'',placeholder:p.ph||'',onChange:function(e){p.onChange(e.target.value);},style:{width:'100%',minWidth:p.w||0,boxSizing:'border-box',border:'none',background:'transparent',padding:'6px 10px',font:'inherit',outline:'none'}}));}
function Btn(p){return h('button',{type:'button',onClick:p.onClick,disabled:p.disabled,title:p.title,style:Object.assign({padding:'8px 14px',borderRadius:10,border:'1px solid '+(p.prim?'rgba(232,199,102,.9)':p.dark?'rgba(255,255,255,.18)':'rgba(28,33,40,.15)'),
  background:p.prim?'linear-gradient(135deg,#f6dd8a,#c9a242)':p.dark?'rgba(255,255,255,.06)':'#fff',color:p.dark?'#e9eef3':'#1c2128',fontWeight:800,fontSize:12.5,cursor:p.disabled?'default':'pointer',opacity:p.disabled?.5:1,fontFamily:'inherit',boxShadow:p.prim?'0 8px 20px -8px rgba(232,199,102,.8)':'none',backdropFilter:p.dark?'blur(6px)':'none'},p.style||{})},p.children);}
function Titulo(p){return h('div',{style:{display:'flex',alignItems:'center',gap:8,background:'linear-gradient(90deg,#17222e,#1f2d3d)',color:'#e9eef3',fontWeight:900,fontSize:11,letterSpacing:1,padding:'9px 12px',textTransform:'uppercase',borderBottom:'2px solid '+ORO}},h('span',{style:{width:4,height:14,borderRadius:3,background:'linear-gradient(180deg,'+ORO+','+CIAN+')'}}),p.children,p.der?h('span',{style:{marginLeft:'auto',fontFamily:MONO,color:ORO,letterSpacing:0}},p.der):null);}
function Caja(p){return h('div',{className:'ap-in',style:Object.assign({background:'#fff',border:'1px solid '+BD,borderRadius:14,overflow:'hidden',boxShadow:'0 10px 30px -18px rgba(18,22,28,.35)'},p.style||{})},p.children);}
function Spark(p){var v=p.valores,mx=Math.max.apply(null,v.concat([1]));return h('div',{style:{display:'flex',alignItems:'flex-end',gap:2,height:22}},v.map(function(x,i){return h('div',{key:i,title:p.etiquetas?p.etiquetas[i]+': '+x:String(x),style:{width:6,height:Math.max(2,Math.round(x/mx*22)),borderRadius:2,background:x?'linear-gradient(180deg,'+CIAN+',#1f8f86)':'#e3e6ea'}});}));}
function Barra(p){var w=p.max?Math.max(0,Math.min(1,p.valor/p.max)):0;return h('div',{style:{height:8,borderRadius:8,background:'#eef1f4',overflow:'hidden'}},h('div',{style:{height:'100%',width:(w*100)+'%',borderRadius:8,background:p.color||'linear-gradient(90deg,'+CIAN+','+ORO+')'}}));}

function ArchivoPago(props){var toast=props.toast||function(){};
  var _s=useState(function(){try{var g=localStorage.getItem('archivo_pago_semana');if(g)return g;}catch(e){}var l=lunesDe(hoyCL());return sumar(l,-7);}),lunes=_s[0],setLunes=_s[1];
  var sem=infoSemana(lunes);
  var _hj=useState('detalle'),hoja=_hj[0],setHoja=_hj[1];
  var _b=useState(null),base=_b[0],setBase=_b[1];var _m=useState([]),mens=_m[0],setMens=_m[1];var _c=useState([]),clis=_c[0],setClis=_c[1];
  var _co=useState({}),consSis=_co[0],setConsSis=_co[1];var _rt=useState([]),retSis=_rt[0],setRetSis=_rt[1];
  var _d=useState({}),datos=_d[0],setDatos=_d[1];var _pv=useState(null),prev=_pv[0],setPrev=_pv[1];
  var _eq=useState([]),equipos=_eq[0],setEquipos=_eq[1];var _gu=useState(''),guardado=_gu[0],setGuardado=_gu[1];
  var _ab=useState({}),abiertos=_ab[0],setAbiertos=_ab[1];var _q=useState(''),q=_q[0],setQ=_q[1];
  var _pn=useState({}),prevN=_pn[0],setPrevN=_pn[1];var _bq=useState(''),bq=_bq[0],setBq=_bq[1];var _or=useState('nombre'),orden=_or[0],setOrden=_or[1];var _fl=useState('todos'),filtro=_fl[0],setFiltro=_fl[1];var _pz=useState(true),verPivote=_pz[0],setVerPivote=_pz[1];
  var _sn=useState([]),sinSis=_sn[0],setSinSis=_sn[1];var sinOtras=useRef({});var _lq=useState(null),liq=_lq[0],setLiq=_lq[1];
  var _sv=useState('pend'),sinVer=_sv[0],setSinVer=_sv[1];var _sq=useState(''),sinQ=_sq[0],setSinQ=_sq[1];var _zp=useState(false),zipeando=_zp[0],setZipeando=_zp[1];
  var tGuardar=useRef(null),cargado=useRef(false);
  useEffect(function(){try{localStorage.setItem('archivo_pago_semana',lunes);}catch(e){}},[lunes]);
  useEffect(function(){var vivo=true;cargado.current=false;setBase(null);setGuardado('');
    Promise.all([
      rpcTodo('archivo_pago_base',{p_desde:sem.desde,p_hasta:sem.hasta}),
      db.from('mensajeros').select('nombre,tarifa,extra_periferia,periferia_paga_a,extra_comuna,extra_comuna_tarifa,extra_comuna_tarifa_periferia,activo'),
      db.from('clientes').select('nombre,tarifa,tarifa_colina,tarifa_ph,tarifa_10kg,tarifa_18kg,paga_iva'),
      db.from('consumos_mensajeros').select('mensajero_nombre,monto,fecha').gte('fecha',sem.desde).lte('fecha',sem.hasta),
      db.from('retiros').select('mensajero,pago_mensajero,piezas,fecha').gte('fecha',sem.mesIso+'-01').lte('fecha',sem.hasta).neq('mensajero',''),
      db.from('archivo_pago_semana').select('datos').eq('semana',sem.desde).maybeSingle(),
      db.from('archivo_pago_semana').select('datos').eq('semana',sumar(sem.desde,-7)).maybeSingle(),
      db.from('usuarios').select('nombre,equipo').eq('rol','jefe_ruta').eq('activo',true),
      rpcTodo('entregados_por_mensajero_comuna',{p_desde:sumar(sem.desde,-7),p_hasta:sumar(sem.desde,-1)}).catch(function(){return [];}),
      db.from('siniestros').select('id,codigo,mensajero,fecha_siniestro,nota,resolucion,descontado_mensajero,descontado_mensajero_valor,descontado_mensajero_semana,envios(cliente,valor_siniestro,destinatario,comuna)').eq('descartado',false).order('fecha_siniestro',{ascending:true}).limit(2000)
    ]).then(function(r){if(!vivo)return;
      var sdL=((r[5].data&&r[5].data.datos)||{}).sinDesc||{};var ot={};((r[9]&&r[9].data)||[]).forEach(function(x){ot[x.codigo]=Math.max(0,(+x.descontado_mensajero_valor||0)-(sdL[x.codigo]?(+sdL[x.codigo].monto||0):0));});
      sinOtras.current=ot;setSinSis((r[9]&&r[9].data)||[]);
      var pn={};(r[8]||[]).forEach(function(x){pn[x.mensajero]=(pn[x.mensajero]||0)+(+x.n||0);});setPrevN(pn);
      setBase(r[0]||[]);setMens((r[1].data)||[]);setClis((r[2].data)||[]);
      var c={};((r[3].data)||[]).forEach(function(x){var k=norm(x.mensajero_nombre);c[k]=(c[k]||0)+(+x.monto||0);});setConsSis(c);
      setRetSis((r[4].data)||[]);setDatos((r[5].data&&r[5].data.datos)||{});setPrev((r[6].data&&r[6].data.datos)||null);
      setEquipos(((r[7].data)||[]).filter(function(u){return (u.equipo||[]).length;}));
      setTimeout(function(){cargado.current=true;},0);
    }).catch(function(e){if(vivo){toast('No se pudo cargar la semana: '+(e.message||e));setBase([]);}});
    return function(){vivo=false;};},[lunes]);
  function cambiar(fn){setDatos(function(d){var n=JSON.parse(JSON.stringify(d||{}));fn(n);
    if(cargado.current){clearTimeout(tGuardar.current);setGuardado('Guardando…');tGuardar.current=setTimeout(function(){
      db.from('archivo_pago_semana').upsert({semana:sem.desde,datos:n,updated_at:new Date().toISOString()},{onConflict:'semana'}).then(function(r){setGuardado(r.error?'No se guardó: '+r.error.message:'Guardado');});},700);}
    return n;});}
  function fila(n,nombre){n.filas=n.filas||{};n.filas[nombre]=n.filas[nombre]||{};return n.filas[nombre];}

  // ── cálculo (igual a las fórmulas del Excel) ──
  var calc=useMemo(function(){if(!base)return null;
    var M={};mens.forEach(function(m){M[norm(m.nombre)]=m;});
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
    var ret=D.retiros||{};var incl=ret.incluir!=null?ret.incluir:sem.ultima;var retRows=[];
    if(ret.lista){retRows=ret.lista.map(function(x){return Object.assign({},x,{m:norm(x.m)});});}
    else{var rr={};retSis.forEach(function(x){var k=norm(x.mensajero);var o=rr[k]=rr[k]||{m:k,cant:0,total:0};o.cant+=(+x.piezas||1);o.total+=(+x.pago_mensajero||0);});retRows=Object.keys(rr).map(function(k){return rr[k];});}
    var retPor={};if(incl)retRows.forEach(function(x){retPor[x.m]=(retPor[x.m]||0)+(+x.total||0);});
    var acord=D.acordados||[];var acPor={};acord.forEach(function(x){var k=norm(x.m);acPor[k]=(acPor[k]||0)+(+x.monto||0);});
    var comPor={};comRows.forEach(function(x){comPor[x.m]=(comPor[x.m]||0)+x.total;});
    // siniestros a descontar (tabla siniestros + lo elegido esta semana)
    var SD=D.sinDesc||{};var sinRows=[],sinPor={},sinCod={};var vistos={};
    sinSis.forEach(function(s){if(s.resolucion==='sin_descuento'&&!SD[s.codigo])return;vistos[s.codigo]=1;var ev=s.envios||{};var valor=+ev.valor_siniestro||0;var otras=sinOtras.current[s.codigo]||0;var esta=SD[s.codigo]?(+SD[s.codigo].monto||0):0;
      sinRows.push({id:s.id,codigo:s.codigo,m:norm(s.mensajero)||'SIN MENSAJERO',fecha:s.fecha_siniestro,cliente:ev.cliente||'',destinatario:ev.destinatario||'',nota:s.nota||'',resolucion:s.resolucion,valor:valor,otras:otras,saldoAntes:Math.max(0,valor-otras),esta:esta,saldo:Math.max(0,valor-otras-esta),desc:!!s.descontado_mensajero});});
    Object.keys(SD).forEach(function(cod){if(vistos[cod])return;var x=SD[cod];sinRows.push({id:null,codigo:cod,m:norm(x.m),fecha:'',cliente:'',destinatario:'',nota:'',valor:+x.monto||0,otras:0,saldoAntes:+x.monto||0,esta:+x.monto||0,saldo:0,desc:false});});
    sinRows.forEach(function(x){if(x.esta>0){sinPor[x.m]=(sinPor[x.m]||0)+x.esta;(sinCod[x.m]=sinCod[x.m]||[]).push(x);}});
    // filas de pago
    var nombres={};Object.keys(porM).forEach(function(k){nombres[k]=1;});Object.keys(F).forEach(function(k){if(F[k]&&F[k].agregado)nombres[k]=1;});
    Object.keys(perPagoA).concat(Object.keys(retPor),Object.keys(acPor),Object.keys(sinPor)).forEach(function(k){if(k)nombres[k]=1;});
    var filas=Object.keys(nombres).filter(function(k){return !(F[k]&&F[k].oculto);}).map(function(k){var o=porM[k]||{n:0};var f=F[k]||{};var mm=M[k]||{};
      var tar=f.tarifa!=null?f.tarifa:(+mm.tarifa||0);var semT=o.n*tar;
      var pf=prevF[k]||{};var prevPend=(prev&&prev._pend&&prev._pend[k]!=null)?prev._pend[k]:(pf.adelanto!=null?pf.adelanto-(pf.descuento||0):0);
      var adel=f.adelanto!=null?f.adelanto:Math.max(0,prevPend);var desc=f.descuento||0;
      var exAuto=(perPagoA[k]||0)+(comPor[k]||0)+(retPor[k]||0)+(acPor[k]||0);var extra=exAuto+(f.extra||0);
      var cons=f.consumo!=null?f.consumo:(consSis[k]||0);
      return{m:k,n:o.n,tarifa:tar,tarManual:f.tarifa!=null,semana:semT,adelanto:adel,adelManual:f.adelanto!=null,adelAuto:Math.max(0,prevPend),descuento:desc,pendiente:adel-desc,
        extra:extra,extraManual:f.extra||0,exPer:perPagoA[k]||0,exCom:comPor[k]||0,exRet:retPor[k]||0,exAc:acPor[k]||0,consumo:cons,consManual:f.consumo!=null,siniestros:sinPor[k]||0,sinCod:sinCod[k]||[],
        total:semT-desc-cons-(sinPor[k]||0)+extra,nota:f.nota||'',pagado:f.pagado||null,sinTarifa:!tar&&o.n>0};});
    filas.sort(function(a,b){return a.m.localeCompare(b.m);});
    var tot={n:0,semana:0,adelanto:0,descuento:0,pendiente:0,extra:0,consumo:0,siniestros:0,total:0};filas.forEach(function(f){Object.keys(tot).forEach(function(k){tot[k]+=(+f[k]||0);});});
    // resumen por cliente
    var tarM={};filas.forEach(function(f){tarM[f.m]=f.tarifa;});
    base.forEach(function(e){var c=norm(e.cliente)||'SIN CLIENTE';var cd=C[c]||{};var o=porC[c]=porC[c]||{c:c,n:0,tarifa:+cd.tarifa||0,cobrado:0,pagado:0};o.n++;o.cobrado+=(+cd.tarifa||0);o.pagado+=(tarM[e.mensajero]||0);
      var d=porDia[e.fecha_entrega]=porDia[e.fecha_entrega]||{f:e.fecha_entrega,n:0,cobrado:0,pagado:0};d.n++;d.cobrado+=(+cd.tarifa||0);d.pagado+=(tarM[e.mensajero]||0);});
    var cliRows=Object.keys(porC).map(function(k){var o=porC[k];o.ganancia=o.cobrado-o.pagado;return o;}).sort(function(a,b){return b.cobrado-a.cobrado;});
    var dias=Object.keys(porDia).sort().map(function(k){var d=porDia[k];d.ganancia=d.cobrado-d.pagado;return d;});
    var ingreso=cliRows.reduce(function(a,x){return a+x.cobrado;},0),pagado=filas.reduce(function(a,x){return a+x.semana;},0);
    return{porM:porM,filas:filas,tot:tot,perRows:perRows,comRows:comRows,retRows:retRows,retIncl:incl,acord:acord,sinies:D.siniestros||[],sinRows:sinRows,
      cliRows:cliRows,dias:dias,ingreso:ingreso,pagado:pagado,M:M,perTotalBase:base.filter(function(e){return (e.comuna||'').indexOf('PERIFERIA')>=0;}).length};
  },[base,mens,clis,consSis,retSis,datos,prev,sinSis]);

  // Guarda lo pendiente de cada mensajero para que la semana siguiente lo traiga como "Total adelanto".
  useEffect(function(){if(!calc||!cargado.current)return;var pend={};calc.filas.forEach(function(f){if(f.pendiente)pend[f.m]=f.pendiente;});
    var ant=(datos&&datos._pend)||{};if(JSON.stringify(pend)!==JSON.stringify(ant)&&(Object.keys(pend).length||Object.keys(ant).length))cambiar(function(n){n._pend=pend;});},[calc]);
  var titulo='Semana '+String(sem.num).padStart(2,'0')+' - ARCHIVO DE PAGO '+dm(sem.desde)+' AL '+dm(sem.hasta);

  // ── descarga Excel con las mismas hojas ──
  function descargar(){if(!calc)return;if(!window.XLSX){toast('El lector de Excel aún no carga');return;}
    var X=window.XLSX,wb=X.utils.book_new();
    function hoja(nombre,aoa,anchos){var ws=X.utils.aoa_to_sheet(aoa);if(anchos)ws['!cols']=anchos.map(function(w){return{wch:w};});X.utils.book_append_sheet(wb,ws,nombre);}
    var det=[['PAGO TOTAL DE MENSAJEROS CON DESCUENTOS',calc.tot.total,'PRESTAMOS O ADELANTOS',calc.tot.pendiente,'PAGO TOTAL DE MENSAJEROS',calc.tot.semana],[],
      ['MENSAJEROS','ENVÍOS','TARIFA','TOTAL SEMANA','TOTAL ADELANTO','DESCUENTO','PRESTAMO PENDIENTE','EXTRA','CONSUMO','SINIESTROS','TOTAL A PAGAR','OBSERVACIÓN']];
    calc.filas.forEach(function(f){det.push([f.m,f.n,f.tarifa,f.semana,f.adelanto,f.descuento,f.pendiente,f.extra,f.consumo,f.siniestros,f.total,f.nota]);});
    det.push(['TOTAL',calc.tot.n,'',calc.tot.semana,calc.tot.adelanto,calc.tot.descuento,calc.tot.pendiente,calc.tot.extra,calc.tot.consumo,calc.tot.siniestros,calc.tot.total]);
    det.push([]);det.push(['PAGO EXTRA POR PERIFERIAS']);det.push(['Mensajero','Cant. Periferias','Tarifa por Periferia (CLP)','Total a Pagar (CLP)','Se paga a']);
    calc.perRows.forEach(function(x){det.push([x.m,x.cant,x.tarifa,x.total,x.pagaA]);});
    calc.comRows.forEach(function(x){det.push([x.m+' ('+x.comuna+')',x.n1+x.n2,'',x.total,'']);});
    det.push([]);det.push(['PAGO EXTRA POR RETIROS'+(calc.retIncl?'':' (no incluido esta semana)')]);det.push(['Mensajero','Total retiros','Total a pagar']);
    calc.retRows.forEach(function(x){det.push([x.m,x.cant,x.total]);});
    det.push([]);det.push(['EXTRAS ACORDADOS CON MENSAJEROS (CLP)']);calc.acord.forEach(function(x){det.push([norm(x.m),x.monto,x.nota||'']);});
    det.push([]);det.push(['SINIESTROS DESCONTADOS ESTA SEMANA']);det.push(['Código','Mensajero','Fecha','Cliente','Valor','Descontado antes','Descontado esta semana','Saldo']);calc.sinRows.filter(function(x){return x.esta>0;}).forEach(function(x){det.push([x.codigo,x.m,dmy(x.fecha),x.cliente,x.valor,x.otras,x.esta,x.saldo]);});
    calc.sinies.forEach(function(x){det.push([x.codigo,norm(x.m),'','(nota)','','',x.monto,'']);});
    hoja('DETALLE DE PAGO',det,[24,9,12,14,14,12,14,12,10,12,14,30]);
    var res=[['RESUMEN SEMANAL DE OPERACIÓN'],['Período: '+dmy(sem.desde)+' al '+dmy(sem.hasta)+' · '+nf(base.length)+' envíos procesados'],[],
      ['ENVÍOS TOTALES','INGRESO COBRADO','PAGADO A MENSAJEROS','GANANCIA BRUTA','MARGEN BRUTO'],[base.length,calc.ingreso,calc.pagado,calc.ingreso-calc.pagado,calc.ingreso?(calc.ingreso-calc.pagado)/calc.ingreso:0],[],
      ['Cliente','Cantidad de Envíos','Tarifa Cobrada por Envío (CLP)','Producción Cobrada (CLP)','Pagado a mensajeros','Ganancia','% del Total']];
    calc.cliRows.forEach(function(x){res.push([x.c,x.n,x.tarifa,x.cobrado,x.pagado,x.ganancia,calc.ingreso?x.cobrado/calc.ingreso:0]);});
    res.push([]);res.push(['Despachador','Cantidad de Envíos','Tarifa Pagada por Envío (CLP)','Total Producción (CLP)','Días Trabajados','Envíos por Día']);
    calc.filas.filter(function(f){return f.n;}).sort(function(a,b){return b.semana-a.semana;}).forEach(function(f){var dd=Object.keys((calc.porM[f.m]||{}).dias||{}).length;res.push([f.m,f.n,f.tarifa,f.semana,dd,dd?f.n/dd:0]);});
    res.push([]);res.push(['Fecha','Envíos','Cobrado','Pagado','Ganancia']);calc.dias.forEach(function(d){res.push([dmy(d.f),d.n,d.cobrado,d.pagado,d.ganancia]);});
    hoja('RESUMEN POR CLIENTE',res,[26,12,14,16,16,14,10]);
    equipos.forEach(function(j){var eq=(j.equipo||[]).map(norm);var aoa=[['RESUMEN '+j.nombre],['Semana del '+dmy(sem.desde)+' al '+dmy(sem.hasta)],[],['Mensajero','Envíos','Tarifa por envío','Total semana','Adelanto','Descuento adelanto','Préstamo pendiente','Extra','Consumo','Siniestros','Total a pagar']];
      calc.filas.filter(function(f){return eq.indexOf(f.m)>=0;}).forEach(function(f){aoa.push([f.m,f.n,f.tarifa,f.semana,f.adelanto,f.descuento,f.pendiente,f.extra,f.consumo,f.siniestros,f.total]);});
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
    ['Extras',$$(c.tot.extra),'periferias, retiros y acordados'],
    ['Adelantos pendientes',$$(c.tot.pendiente),c.filas.filter(function(f){return f.pendiente;}).length+' mensajeros','#ffb86b']];
  var alertas=[];
  c.filas.forEach(function(f){if(f.sinTarifa)alertas.push(['err',f.m+' tiene envíos y no tiene tarifa']);if(f.total<0)alertas.push(['err',f.m+' queda con total negativo ('+$$(f.total)+')']);});
  var difPer=c.perRows.reduce(function(a,x){return a+x.cant;},0)-c.perTotalBase;if(difPer)alertas.push(['warn','Periferias: '+difPer+' de diferencia con la base']);
  c.filas.forEach(function(f){var pn=prevN[f.m]||0;if(pn>=40&&f.n<pn*0.5)alertas.push(['info',f.m+' bajó de '+pn+' a '+f.n+' envíos']);});
  if(!c.retIncl&&c.retRows.length&&sem.ultima)alertas.push(['warn','Es la última semana del mes y los retiros no están incluidos']);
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
      h(Btn,{dark:true,disabled:zipeando,onClick:descargarTodas,title:'Un PDF por mensajero, todos en un ZIP'},zipeando?'Generando…':'Liquidaciones (ZIP)'),
      h(Btn,{prim:true,onClick:descargar},'Descargar Excel')),
    h('div',{style:{position:'relative',display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:10,marginTop:14}},kpis.map(function(k){
      return h('div',{key:k[0],className:'ap-card',style:{padding:'11px 13px',borderRadius:14,background:'linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.02))',border:'1px solid rgba(255,255,255,.1)',backdropFilter:'blur(8px)'}},
        h('div',{style:{fontSize:9.5,fontWeight:900,letterSpacing:1.4,textTransform:'uppercase',color:'rgba(233,238,243,.6)'}},k[0]),
        h('div',{style:{fontFamily:MONO,fontVariantNumeric:'tabular-nums',fontWeight:800,fontSize:20,color:k[3]||'#fff',marginTop:3,whiteSpace:'nowrap'}},k[1],k[4]||null),
        h('div',{style:{fontSize:11,color:'rgba(233,238,243,.55)',marginTop:2}},k[2]));})),
    alertas.length?h('div',{style:{position:'relative',display:'flex',gap:6,flexWrap:'wrap',marginTop:12}},alertas.slice(0,8).map(function(a,i){var col=a[0]==='err'?'#ff8f86':a[0]==='warn'?'#ffd27a':CIAN;
      return h('span',{key:i,style:{fontSize:11.5,fontWeight:700,padding:'5px 10px',borderRadius:999,border:'1px solid '+col+'66',background:col+'14',color:col}},a[1]);})):
      h('div',{style:{position:'relative',marginTop:12,fontSize:11.5,fontWeight:700,color:CIAN}},'Sin alertas: tarifas, periferias y totales en orden'),
    h('div',{style:{position:'relative',display:'flex',gap:4,marginTop:14,padding:4,borderRadius:12,background:'rgba(0,0,0,.25)',border:'1px solid rgba(255,255,255,.08)',overflowX:'auto'}},hojas.map(function(t){var on=hoja===t[0];
      return h('button',{key:t[0],type:'button',className:'ap-tab',onClick:function(){setHoja(t[0]);},style:{padding:'8px 14px',border:'none',borderRadius:9,background:on?'linear-gradient(135deg,#f6dd8a,#c9a242)':'transparent',color:on?'#14181d':'rgba(233,238,243,.75)',fontWeight:900,fontSize:12,letterSpacing:.4,cursor:'pointer',whiteSpace:'nowrap',fontFamily:'inherit',boxShadow:on?'0 6px 16px -6px rgba(232,199,102,.8)':'none'}},t[1]);})));
  var tabs=null;

  var cuerpo=null;
  if(hoja==='detalle')cuerpo=hojaDetalle();else if(hoja==='resumen')cuerpo=hojaResumen();else if(hoja==='base')cuerpo=hojaBase();else{var jn=hoja.slice(3);var j=equipos.find(function(x){return x.nombre===jn;});cuerpo=j?hojaEquipo(j):null;}
  return h('div',{className:'ap-wrap',style:{padding:'4px 20px 30px'}},head,cuerpo,liq?modalLiq():null);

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
    var cols=['Mensajeros','Envíos (vs sem. ant.)','Tarifa','Total semana','Total adelanto','Descuento','Préstamo pendiente','Extra','Consumo','Siniestros','Total a pagar','Por día','Pagado','Observación',''];
    var tabla=h(Caja,null,h('div',{className:'ap-scroll',style:{overflowX:'auto',maxHeight:'76vh',overflowY:'auto'}},h('table',{style:{borderCollapse:'separate',borderSpacing:0,width:'100%'}},
      h('thead',null,h('tr',null,cols.map(function(x,i){return h('th',{key:i,style:Object.assign({},thS,{textAlign:i>0&&i<11?'right':'left'},i===0?{left:0,zIndex:3}:{})},x);}))),
      h('tbody',null,vis.map(function(f){var exTit='Periferia '+$$(f.exPer)+(f.exCom?' · Comuna '+$$(f.exCom):'')+(f.exRet?' · Retiros '+$$(f.exRet):'')+(f.exAc?' · Acordado '+$$(f.exAc):'')+(f.extraManual?' · Manual '+$$(f.extraManual):'');
        var pn=prevN[f.m]||0;var dd=diasL.map(function(d){return ((c.porM[f.m]||{}).dias||{})[d]||0;});
        return h('tr',{key:f.m,className:'ap-row',style:{opacity:f.pagado?.72:1}},
          h('td',{style:Object.assign({},tdS,{fontWeight:800,position:'sticky',left:0,zIndex:1,boxShadow:'2px 0 0 '+BD})},h('span',{style:{display:'inline-flex',alignItems:'center',gap:6}},f.m,f.sinTarifa?h('span',{style:{color:'#d64545',fontSize:10.5,fontWeight:900}},'SIN TARIFA'):null,h('button',{type:'button',className:'ap-liq',title:'Ver y descargar la liquidación de '+f.m,onClick:function(){setLiq(f.m);},style:{border:'1px solid '+BD,background:'#f6f8fa',borderRadius:7,padding:'2px 7px',fontSize:10,fontWeight:900,letterSpacing:.4,color:'#1f8f86',cursor:'pointer',fontFamily:'inherit'}},'DETALLE'))),
          h('td',{style:tdN,title:pn?'Semana anterior: '+pn:''},nf(f.n),pn?h('span',{style:{fontSize:10,marginLeft:5,color:f.n>=pn?'#1f8f86':'#d64545',fontWeight:800}},(f.n>=pn?'+':'')+(f.n-pn)):null),
          h(Celda,{valor:f.tarifa,manual:f.tarManual,money:false,w:66,title:'Tarifa por envío de esta semana (la de su ficha es '+$$((c.M[f.m]||{}).tarifa||0)+')',onChange:function(v){cambiar(function(n){fila(n,f.m).tarifa=v;});}}),
          h('td',{style:tdN},$$(f.semana)),
          h(Celda,{valor:f.adelanto,manual:f.adelManual,title:'Total adelanto. Por defecto, lo pendiente de la semana anterior ('+$$(f.adelAuto)+')',onChange:function(v){cambiar(function(n){fila(n,f.m).adelanto=v;});}}),
          h(Celda,{valor:f.descuento,onChange:function(v){cambiar(function(n){fila(n,f.m).descuento=v||0;});}}),
          h('td',{style:Object.assign({},tdN,{color:f.pendiente?'#c26a12':'#9aa5b1',fontWeight:f.pendiente?800:400})},$$(f.pendiente)),
          h(Celda,{valor:f.extra,manual:!!f.extraManual,title:exTit+' · Lo que escribas aquí se suma como extra manual',onChange:function(v){cambiar(function(n){fila(n,f.m).extra=(v==null?0:v)-(f.extra-f.extraManual);});}}),
          h(Celda,{valor:f.consumo,manual:f.consManual,title:'Consumo. Por defecto, lo registrado en el sistema esta semana',onChange:function(v){cambiar(function(n){fila(n,f.m).consumo=v;});}}),
          h('td',{style:Object.assign({},tdN,{color:f.siniestros?'#b4232a':'#9aa5b1',fontWeight:f.siniestros?800:400,cursor:'pointer'}),title:f.sinCod.length?f.sinCod.map(function(x){return x.codigo+': '+$$(x.esta);}).join('\n'):'Sin siniestros esta semana. Se eligen en la tabla de siniestros (abajo)',onClick:function(){var el=document.getElementById('ap-sin');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});}},$$(f.siniestros),f.sinCod.length?h('span',{style:{fontSize:9.5,marginLeft:4,color:'#b4232a'}},'('+f.sinCod.length+')'):null),
          h('td',{style:Object.assign({},tdN,{fontWeight:900,fontSize:13,background:'linear-gradient(90deg,#effaf7,#e3f6f1)',color:f.total<0?'#d64545':'#12352f'})},$$(f.total)),
          h('td',{style:tdS},h(Spark,{valores:dd,etiquetas:diasEt})),
          h('td',{style:tdS},h('label',{style:{display:'flex',alignItems:'center',gap:6,cursor:'pointer',fontSize:11.5,fontWeight:700,color:f.pagado?'#1f8f86':'#7a8899'}},
            h('input',{type:'checkbox',checked:!!f.pagado,onChange:function(e){var v=e.target.checked;cambiar(function(n){fila(n,f.m).pagado=v?hoyCL():null;});}}),f.pagado?dm(f.pagado):'')),
          h(CeldaTxt,{valor:f.nota,w:140,onChange:function(v){cambiar(function(n){fila(n,f.m).nota=v;});}}),
          h('td',{style:tdS},h('button',{type:'button',title:'Quitar de esta semana',onClick:function(){cambiar(function(n){fila(n,f.m).oculto=true;});},style:{border:'none',background:'none',color:'#b0b8c1',cursor:'pointer',fontWeight:900}},'×')));}),
        h('tr',null,h('td',{style:Object.assign({},tdT,{textAlign:'left',left:0,zIndex:3})},'TOTAL'+(vis.length!==c.filas.length?' (todos)':'')),h('td',{style:tdT},nf(c.tot.n)),h('td',{style:tdT}),['semana','adelanto','descuento','pendiente','extra','consumo','siniestros','total'].map(function(k){return h('td',{key:k,style:tdT},$$(c.tot[k]));}),h('td',{style:tdT}),h('td',{style:tdT},pagados.length+'/'+c.filas.length),h('td',{style:tdT}),h('td',{style:tdT}))))));
    var ocultos=Object.keys((datos.filas)||{}).filter(function(k){return datos.filas[k].oculto;});
    var chip=function(id,l,n){var on=filtro===id;return h('button',{key:id,type:'button',onClick:function(){setFiltro(id);},style:{padding:'6px 11px',borderRadius:999,border:'1px solid '+(on?'#1f8f86':BD),background:on?'linear-gradient(135deg,#38d6c4,#1f8f86)':'#fff',color:on?'#fff':TX,fontWeight:800,fontSize:11.5,cursor:'pointer',fontFamily:'inherit'}},l+(n!=null?' · '+n:''));};
    var barra=h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginBottom:10}},
      h('div',{style:{position:'relative'}},h('input',{value:bq,onChange:function(e){setBq(e.target.value);},placeholder:'Buscar mensajero',style:{padding:'8px 12px',borderRadius:10,border:'1px solid '+BD,minWidth:200,fontFamily:'inherit',fontSize:12.5,outline:'none'}})),
      chip('todos','Todos',c.filas.length),chip('pend','Por pagar',porPagar.length),chip('pag','Pagados',pagados.length),chip('adel','Con adelanto',c.filas.filter(function(f){return f.adelanto||f.pendiente;}).length),chip('extra','Con extra',c.filas.filter(function(f){return f.extra;}).length),
      h('select',{value:orden,onChange:function(e){setOrden(e.target.value);},style:{padding:'7px 10px',borderRadius:10,border:'1px solid '+BD,fontFamily:'inherit',fontSize:12,fontWeight:700}},[['nombre','Ordenar: nombre'],['total','Ordenar: total a pagar'],['envios','Ordenar: envíos'],['extra','Ordenar: extra']].map(function(o){return h('option',{key:o[0],value:o[0]},o[1]);})),
      h(Btn,{onClick:function(){setVerPivote(!verPivote);}},verPivote?'Ocultar tabla de envíos':'Ver tabla de envíos'),
      h('span',{style:{marginLeft:'auto',fontSize:11.5,color:'#7a8899'}},'Borde dorado = se escribe · Ámbar = cambiado a mano · Total a pagar = Total semana − Descuento − Consumo − Siniestros + Extra'));
    var agregar=h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginTop:10}},
      h('select',{style:{margin:0,maxWidth:280,padding:'8px 10px',borderRadius:10,border:'1px solid '+BD,fontFamily:'inherit',fontSize:12.5},value:'',onChange:function(e){var v=e.target.value;if(!v)return;cambiar(function(n){var f=fila(n,v);f.agregado=true;delete f.oculto;});}},
        h('option',{value:''},'+ Agregar mensajero a la semana'),mens.filter(function(m){return m.activo!==false&&!c.filas.some(function(f){return f.m===norm(m.nombre);});}).sort(function(a,b){return a.nombre.localeCompare(b.nombre);}).map(function(m){return h('option',{key:m.nombre,value:norm(m.nombre)},m.nombre);})),
      ocultos.length?h('span',{style:{fontSize:12,color:'#7a8899'}},'Quitados: ',ocultos.map(function(k){return h('button',{key:k,type:'button',onClick:function(){cambiar(function(n){delete fila(n,k).oculto;});},style:{border:'1px solid '+BD,background:'#fff',borderRadius:8,padding:'3px 9px',marginLeft:4,cursor:'pointer',fontSize:11.5}},k+' ↺');})):null);
    return h('div',null,barra,
      h('div',{style:{display:'flex',gap:12,alignItems:'flex-start',flexWrap:'wrap'}},pivote,h('div',{style:{flex:'1 1 760px',minWidth:0}},tabla,agregar)),
      tablaSiniestros(),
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
    function setLista(fn){cambiar(function(n){n.retiros=n.retiros||{};if(!n.retiros.lista)n.retiros.lista=c.retRows.map(function(x){return{m:x.m,cant:x.cant,total:x.total};});fn(n.retiros.lista);});}
    return h(Caja,null,h(Titulo,null,'Pago extra por retiros realizados ('+sem.mes+')'),
      h('label',{style:{display:'flex',gap:8,alignItems:'center',padding:'6px 10px',fontSize:12.5,fontWeight:700,cursor:'pointer'}},h('input',{type:'checkbox',checked:!!c.retIncl,onChange:function(e){var v=e.target.checked;cambiar(function(n){n.retiros=n.retiros||{};n.retiros.incluir=v;});}}),'Pagar los retiros en esta semana'+(sem.ultima?' (última semana del mes)':'')),
      h('table',{style:{borderCollapse:'collapse',width:'100%'}},h('thead',null,h('tr',null,['Mensajero','Total retiros','Total a pagar',''].map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i===1||i===2?'right':'left'})},t);}))),
        h('tbody',null,c.retRows.map(function(x,i){return h('tr',{key:i},h(CeldaTxt,{valor:x.m,onChange:function(v){setLista(function(l){l[i].m=v.toUpperCase();});}}),
            h(Celda,{valor:+x.cant||0,money:false,w:60,onChange:function(v){setLista(function(l){l[i].cant=v||0;});}}),h(Celda,{valor:+x.total||0,onChange:function(v){setLista(function(l){l[i].total=v||0;});}}),
            h('td',{style:tdS},h('button',{type:'button',onClick:function(){setLista(function(l){l.splice(i,1);});},style:{border:'none',background:'none',color:'#999',cursor:'pointer',fontWeight:900}},'×')));}),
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
    if(f.extraManual)ex.push(['Extra',f.extraManual]);
    var de=[];if(f.descuento)de.push(['Descuento de adelanto / préstamo',f.descuento]);if(f.consumo)de.push(['Consumo',f.consumo]);
    f.sinCod.forEach(function(x){de.push(['Siniestro '+x.codigo+(x.cliente?' ('+x.cliente+')':'')+(x.esta<x.saldoAntes?' parcial, queda '+$$(x.saldo):''),x.esta]);});
    var tEx=ex.reduce(function(a,x){return a+x[1];},0),tDe=de.reduce(function(a,x){return a+x[1];},0);
    return{f:f,com:com,dias:dias,ex:ex,de:de,tEx:tEx,tDe:tDe};}
  function nomArchivo(m,ext){return 'Liquidacion_'+m.replace(/[^A-Z0-9ÑÁÉÍÓÚ]+/gi,'_')+'_Semana_'+String(sem.num).padStart(2,'0')+'_'+dm(sem.desde)+'_al_'+dm(sem.hasta)+'.'+ext;}
  function cargarPDF(){if(window.jspdf&&window.jspdf.jsPDF)return Promise.resolve(window.jspdf.jsPDF);return new Promise(function(ok,ko){var sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';sc.onload=function(){ok(window.jspdf.jsPDF);};sc.onerror=function(){ko(new Error('No cargó el generador de PDF'));};document.head.appendChild(sc);});}
  // Mismo formato y colores del "Detalle de Pago" de Pagos Mensajeros (crema / dorado, firmas).
  function liqTabla(m,L){var f=L.f;var rows=L.com.map(function(x){return{comuna:x.comuna,cant:x.n,tarifa:x.tarifa,sub:x.sub};});
    c.perRows.filter(function(x){return (x.pagaA||x.m)===m&&x.total;}).forEach(function(x){rows.push({comuna:'Periferia'+(x.m!==m?' ('+x.m+')':''),cant:x.cant,tarifa:x.tarifa,sub:x.total});});
    c.comRows.filter(function(x){return x.m===m&&x.total;}).forEach(function(x){if(x.n1)rows.push({comuna:'Extra '+x.comuna,cant:x.n1,tarifa:x.t1,sub:x.n1*x.t1});if(x.n2)rows.push({comuna:'Extra '+x.comuna+' - Periferia',cant:x.n2,tarifa:x.t2,sub:x.n2*x.t2});});
    var aj=[];if(f.exRet)aj.push({l:'Retiros del mes',v:f.exRet,pos:true});
    c.acord.filter(function(x){return norm(x.m)===m&&+x.monto;}).forEach(function(x){aj.push({l:'Extra acordado'+(x.nota?': '+x.nota:''),v:+x.monto,pos:true});});
    if(f.extraManual)aj.push({l:'Extra / Bono',v:f.extraManual,pos:f.extraManual>0});
    if(f.consumo)aj.push({l:'Consumo Local',v:-f.consumo,pos:false});
    f.sinCod.forEach(function(x){aj.push({l:'Siniestro '+x.codigo+(x.cliente?' ('+x.cliente+')':'')+(x.esta<x.saldoAntes?' · parcial, queda $'+nf(x.saldo):''),v:-x.esta,pos:false});});
    if(f.descuento)aj.push({l:'Descuento de deuda (saldo $'+nf(f.adelanto)+' · queda $'+nf(f.pendiente)+')',v:-f.descuento,pos:false});
    var bruto=rows.reduce(function(a,x){return a+x.sub;},0),cant=L.com.reduce(function(a,x){return a+x.cant;},0);
    return{rows:rows,aj:aj,bruto:bruto,cant:f.n,ncom:L.com.length};}
  function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(ch){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];});}
  function htmlLiq(m,imprimir){var L=liqDatos(m);if(!L)return '';var f=L.f,T=liqTabla(m,L);var logo=((document.querySelector('.logo-img')||{}).src)||'';
    var semana=dmy(sem.desde)+' al '+dmy(sem.hasta);var fechaPago=f.pagado?dmy(f.pagado):dmy(hoyCL());var est=f.pagado?'PAGADO':'PENDIENTE';
    var fc=function(n){return (n<0?'-$':'$')+nf(Math.abs(n));};
    var filasC=T.rows.map(function(x){return '<tr><td>'+esc(x.comuna)+'</td><td class="c">'+x.cant+'</td><td class="r">'+fc(x.tarifa)+'</td><td class="r sub">'+fc(x.sub)+'</td></tr>';}).join('');
    var filasA=T.aj.map(function(x){return '<tr><td>'+esc(x.l)+'</td><td class="r" style="color:'+(x.pos?'#1a6b3a':'#b03030')+';font-weight:700">'+(x.pos?'+':'')+fc(x.v)+'</td></tr>';}).join('');
    return '<!DOCTYPE html><html><head><meta charset="UTF-8"/><link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>'+
    '<title>Detalle de Pago - '+esc(m)+'</title><style>'+
    '*{box-sizing:border-box;margin:0;padding:0;}@page{size:A4;margin:14mm 16mm;}'+
    'body{font-family:"DM Sans",Arial,sans-serif;padding:26px;background:#FEF8EA;color:#2b2e20;font-size:13px;}'+
    '.sheet{max-width:680px;margin:0 auto;background:#fff;border-radius:14px;box-shadow:0 1px 3px rgba(43,46,32,0.08);border:1px solid #ecdfb8;overflow:hidden;}'+
    '.topbar{height:6px;background:linear-gradient(90deg,#C8A84B,#e4c976,#C8A84B);}.pad{padding:22px 28px;}'+
    '.header{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #f0e6c8;padding-bottom:14px;margin-bottom:16px;}'+
    '.logo{display:flex;align-items:center;gap:10px;}.logo img{width:46px;height:46px;object-fit:contain;border-radius:8px;}'+
    '.brand{font-size:19px;font-family:"Bebas Neue",sans-serif;letter-spacing:2px;color:#2b2e20;line-height:1;}.brand-sub{font-size:8px;color:#9a9d8a;letter-spacing:2px;text-transform:uppercase;margin-top:2px;}'+
    '.titulo{font-size:15px;font-weight:800;color:#C8A84B;letter-spacing:0.5px;}.meta{font-size:11px;color:#7a7d6a;margin-top:3px;}.meta b{color:#2b2e20;}'+
    '.mens-row{display:flex;align-items:center;justify-content:space-between;background:#FBF6E6;border:1px solid #f0e6c8;border-radius:10px;padding:11px 16px;margin-bottom:16px;}'+
    '.mens-nombre{font-size:15px;font-weight:800;color:#2b2e20;}.mens-sub{font-size:10px;color:#9a9d8a;letter-spacing:1px;text-transform:uppercase;margin-top:1px;}'+
    '.badge{padding:4px 14px;border-radius:20px;font-size:10px;font-weight:800;letter-spacing:0.5px;}.badge-pagado{background:#e3f3e8;color:#1a6b3a;}.badge-pendiente{background:#fbe6e6;color:#b03030;}'+
    '.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px;}.tile{background:#FBF6E6;border:1px solid #f0e6c8;border-radius:10px;padding:10px 12px;text-align:center;}'+
    '.tile-label{font-size:9px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#9a9d8a;}.tile-val{font-size:17px;font-weight:800;color:#2b2e20;margin-top:3px;}'+
    '.section-title{font-size:10px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#7a5500;margin:0 0 8px;padding-bottom:5px;border-bottom:2px solid #C8A84B;}'+
    'table{width:100%;border-collapse:collapse;margin-bottom:16px;}table th{font-size:9px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;color:#9a9d8a;text-align:left;padding:6px 8px;border-bottom:2px solid #f0e6c8;}'+
    'table td{font-size:12px;padding:6px 8px;border-bottom:1px solid #f5efdc;}table tr:last-child td{border-bottom:none;}table tr:nth-child(even) td{background:#FCF9EF;}'+
    '.c{text-align:center;}.r{text-align:right;font-variant-numeric:tabular-nums;}.sub{font-weight:700;color:#2b2e20;}'+
    '.tfoot td{border-top:2px solid #C8A84B;border-bottom:none;font-weight:800;background:#fff!important;padding-top:8px;}'+
    '.total-box{background:linear-gradient(135deg,#2b2e20,#1c1e14);color:#fff;border-radius:12px;padding:16px 22px;display:flex;align-items:center;justify-content:space-between;margin:18px 0;}'+
    '.total-label{font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#C8A84B;font-weight:700;}.total-val{font-size:26px;font-weight:800;}'+
    '.obs-box{background:#FFFBEF;border:1px solid #e4d494;border-radius:8px;padding:10px 14px;font-size:11px;color:#7a5500;margin-bottom:16px;}'+
    '.firma-box{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:26px;}.firma-area{border-top:2px solid #C8A84B;padding-top:8px;text-align:center;font-size:9px;color:#9a9d8a;font-weight:700;letter-spacing:1px;text-transform:uppercase;}'+
    '.firma-nombre{font-size:12px;color:#2b2e20;font-weight:700;text-transform:none;letter-spacing:0;margin-top:2px;}.footer-note{text-align:center;font-size:9px;color:#c4c7b4;margin-top:20px;letter-spacing:0.5px;}'+
    '@media print{body{padding:0;background:#fff;}.sheet{max-width:100%;border-radius:0;border:none;box-shadow:none;}}'+
    '</style></head><body><div class="sheet"><div class="topbar"></div><div class="pad">'+
    '<div class="header"><div class="logo">'+(logo?'<img src="'+esc(logo)+'" onerror="this.style.display=\'none\'"/>':'')+'<div><div class="brand">TRANSPGSO</div><div class="brand-sub">Last Mile Delivery</div></div></div>'+
    '<div style="text-align:right"><div class="titulo">Detalle de Pago</div><div class="meta">Semana <b>'+semana+'</b></div><div class="meta">Pago: <b>'+fechaPago+'</b></div></div></div>'+
    '<div class="mens-row"><div><div class="mens-nombre">'+esc(m)+'</div><div class="mens-sub">Mensajero</div></div><span class="badge '+(f.pagado?'badge-pagado':'badge-pendiente')+'">'+est+'</span></div>'+
    '<div class="tiles"><div class="tile"><div class="tile-label">Paquetes Entregados</div><div class="tile-val">'+T.cant+'</div></div><div class="tile"><div class="tile-label">Comunas</div><div class="tile-val">'+T.ncom+'</div></div><div class="tile"><div class="tile-label">Pago Bruto</div><div class="tile-val">'+fc(T.bruto)+'</div></div></div>'+
    '<div class="section-title">Detalle por Comuna</div><table><thead><tr><th>Comuna</th><th class="c">Paquetes</th><th class="r">Valor / Paquete</th><th class="r">Subtotal</th></tr></thead><tbody>'+filasC+'</tbody>'+
    '<tfoot><tr class="tfoot"><td>Total</td><td class="c">'+T.cant+'</td><td></td><td class="r">'+fc(T.bruto)+'</td></tr></tfoot></table>'+
    (filasA?'<div class="section-title">Ajustes y Descuentos</div><table><tbody>'+filasA+'</tbody></table>':'')+
    (f.nota?'<div class="obs-box"><strong>Observaciones:</strong> '+esc(f.nota)+'</div>':'')+
    '<div class="total-box"><div class="total-label">Total Neto a Pagar</div><div class="total-val">'+fc(f.total)+'</div></div>'+
    '<div class="firma-box"><div class="firma-area">Recibí Conforme<div class="firma-nombre">'+esc(m)+'</div></div><div class="firma-area">Firma Responsable<div class="firma-nombre">TransPgso SpA</div></div></div>'+
    '<div class="footer-note">Detalle de pago generado automáticamente por TransPgso · '+new Date().toLocaleString('es-CL',{timeZone:'America/Santiago'})+'</div>'+
    '</div></div>'+(imprimir?'<script>window.onload=function(){setTimeout(function(){window.print();},350);}<\/script>':'')+'</body></html>';}
  function imprimirLiq(m){var w=window.open('','_blank','width=760,height=900');if(!w){toast('El navegador bloqueó la ventana: permite ventanas emergentes');return;}w.document.write(htmlLiq(m,true));w.document.close();}
  // PDF directo (para el ZIP): mismo diseño crema / dorado dibujado con jsPDF.
  function logoData(){try{var im=document.querySelector('.logo-img');if(!im||!im.naturalWidth)return null;var cv=document.createElement('canvas');cv.width=im.naturalWidth;cv.height=im.naturalHeight;cv.getContext('2d').drawImage(im,0,0);return cv.toDataURL('image/png');}catch(e){return null;}}
  function pdfLiq(JS,m,logo){var L=liqDatos(m);if(!L)return null;var f=L.f,T=liqTabla(m,L);var doc=new JS({unit:'mm',format:'a4'});var W=210,mg=16,WW=W-2*mg,y;
    function clp(v){return (v<0?'-$':'$')+nf(Math.abs(v));}
    function col(hx){return [parseInt(hx.slice(1,3),16),parseInt(hx.slice(3,5),16),parseInt(hx.slice(5,7),16)];}
    function fill(hx){doc.setFillColor.apply(doc,col(hx));}function txt(hx){doc.setTextColor.apply(doc,col(hx));}function drw(hx){doc.setDrawColor.apply(doc,col(hx));}
    function chk(hh){if(y+hh>280){doc.addPage();y=18;}}
    fill('#C8A84B');doc.rect(0,0,W,2.2,'F');y=10;
    var lx=mg;if(logo){try{doc.addImage(logo,'PNG',mg,y,14,14);lx=mg+17;}catch(e){}}
    doc.setFont('helvetica','bold');doc.setFontSize(17);txt('#2b2e20');doc.text('TRANSPGSO',lx,y+7.5);doc.setFont('helvetica','normal');doc.setFontSize(6.5);txt('#9a9d8a');doc.text('LAST MILE DELIVERY',lx,y+11.5);
    doc.setFont('helvetica','bold');doc.setFontSize(13);txt('#C8A84B');doc.text('Detalle de Pago',W-mg,y+4,{align:'right'});
    doc.setFont('helvetica','normal');doc.setFontSize(8.5);txt('#7a7d6a');doc.text('Semana '+dmy(sem.desde)+' al '+dmy(sem.hasta),W-mg,y+9,{align:'right'});doc.text('Pago: '+(f.pagado?dmy(f.pagado):dmy(hoyCL())),W-mg,y+13.5,{align:'right'});
    y+=18;drw('#f0e6c8');doc.setLineWidth(0.6);doc.line(mg,y,W-mg,y);y+=5;
    fill('#FBF6E6');drw('#f0e6c8');doc.setLineWidth(0.3);doc.roundedRect(mg,y,WW,13,2,2,'FD');doc.setFont('helvetica','bold');doc.setFontSize(11.5);txt('#2b2e20');doc.text(m,mg+5,y+6);
    doc.setFont('helvetica','normal');doc.setFontSize(7);txt('#9a9d8a');doc.text('MENSAJERO',mg+5,y+10.2);
    var est=f.pagado?'PAGADO':'PENDIENTE';fill(f.pagado?'#e3f3e8':'#fbe6e6');doc.roundedRect(W-mg-28,y+3.5,23,6,3,3,'F');doc.setFont('helvetica','bold');doc.setFontSize(7.5);txt(f.pagado?'#1a6b3a':'#b03030');doc.text(est,W-mg-16.5,y+7.6,{align:'center'});
    y+=18;var tw=(WW-6)/3;[['PAQUETES ENTREGADOS',String(T.cant)],['COMUNAS',String(T.ncom)],['PAGO BRUTO',clp(T.bruto)]].forEach(function(k,i){var x=mg+i*(tw+3);fill('#FBF6E6');drw('#f0e6c8');doc.roundedRect(x,y,tw,16,2,2,'FD');
      doc.setFont('helvetica','bold');doc.setFontSize(6.8);txt('#9a9d8a');doc.text(k[0],x+tw/2,y+5.5,{align:'center'});doc.setFontSize(13);txt('#2b2e20');doc.text(k[1],x+tw/2,y+12.5,{align:'center'});});
    y+=23;
    function titulo(t){chk(14);doc.setFont('helvetica','bold');doc.setFontSize(8);txt('#7a5500');doc.text(t.toUpperCase(),mg,y);drw('#C8A84B');doc.setLineWidth(0.6);doc.line(mg,y+1.8,W-mg,y+1.8);y+=6;}
    titulo('Detalle por Comuna');
    var cw=[WW-85,25,30,30];function fila(vals,opt){opt=opt||{};var lines=doc.splitTextToSize(String(vals[0]),cw[0]-3);var hh=Math.max(6.5,lines.length*4+2.5);chk(hh);
      if(opt.zebra){fill('#FCF9EF');doc.rect(mg,y,WW,hh,'F');}var x=mg;doc.setFont('helvetica',opt.bold?'bold':'normal');doc.setFontSize(opt.head?6.8:9);txt(opt.head?'#9a9d8a':'#2b2e20');
      vals.forEach(function(v,i){var al=i===0?null:(i===1?'center':'right');if(i===0)doc.text(lines,x+2,y+4.3);else if(v!=='')doc.text(String(v),al==='center'?x+cw[i]/2:x+cw[i]-2,y+4.3,{align:al});x+=cw[i];});
      if(opt.head){drw('#f0e6c8');doc.setLineWidth(0.6);doc.line(mg,y+hh,W-mg,y+hh);}else if(opt.foot){}else{drw('#f5efdc');doc.setLineWidth(0.2);doc.line(mg,y+hh,W-mg,y+hh);}y+=hh;}
    fila(['COMUNA','PAQUETES','VALOR / PAQUETE','SUBTOTAL'],{head:true,bold:true});
    T.rows.forEach(function(r,i){fila([r.comuna,r.cant,clp(r.tarifa),clp(r.sub)],{zebra:i%2===1});});
    drw('#C8A84B');doc.setLineWidth(0.6);doc.line(mg,y,W-mg,y);fila(['Total',T.cant,'',clp(T.bruto)],{bold:true,foot:true});y+=5;
    if(T.aj.length){titulo('Ajustes y Descuentos');T.aj.forEach(function(a,i){var lines=doc.splitTextToSize(a.l,WW-40);var hh=Math.max(6.5,lines.length*4+2.5);chk(hh);if(i%2){fill('#FCF9EF');doc.rect(mg,y,WW,hh,'F');}
      doc.setFont('helvetica','normal');doc.setFontSize(9);txt('#2b2e20');doc.text(lines,mg+2,y+4.3);doc.setFont('helvetica','bold');txt(a.pos?'#1a6b3a':'#b03030');doc.text((a.pos?'+':'')+clp(a.v),W-mg-2,y+4.3,{align:'right'});
      drw('#f5efdc');doc.setLineWidth(0.2);doc.line(mg,y+hh,W-mg,y+hh);y+=hh;});y+=5;}
    if(f.nota){var nl=doc.splitTextToSize('Observaciones: '+f.nota,WW-8);var nh=nl.length*4+5;chk(nh);fill('#FFFBEF');drw('#e4d494');doc.setLineWidth(0.3);doc.roundedRect(mg,y,WW,nh,2,2,'FD');doc.setFont('helvetica','normal');doc.setFontSize(8.5);txt('#7a5500');doc.text(nl,mg+4,y+5);y+=nh+5;}
    chk(20);fill('#2b2e20');doc.roundedRect(mg,y,WW,16,3,3,'F');doc.setFont('helvetica','bold');doc.setFontSize(8);txt('#C8A84B');doc.text('TOTAL NETO A PAGAR',mg+7,y+9.5);doc.setFontSize(17);txt('#ffffff');doc.text(clp(f.total),W-mg-7,y+10.5,{align:'right'});y+=30;
    chk(16);var fw=(WW-12)/2;[[m,'RECIBÍ CONFORME'],['TransPgso SpA','FIRMA RESPONSABLE']].forEach(function(k,i){var x=mg+i*(fw+12);drw('#C8A84B');doc.setLineWidth(0.6);doc.line(x,y,x+fw,y);doc.setFont('helvetica','bold');doc.setFontSize(6.8);txt('#9a9d8a');doc.text(k[1],x+fw/2,y+4.5,{align:'center'});doc.setFontSize(9);txt('#2b2e20');doc.text(k[0],x+fw/2,y+9,{align:'center'});});
    var n=doc.getNumberOfPages();for(var pi=1;pi<=n;pi++){doc.setPage(pi);doc.setFont('helvetica','normal');doc.setFontSize(6.8);txt('#c4c7b4');doc.text('Detalle de pago generado automáticamente por TransPgso · '+new Date().toLocaleString('es-CL',{timeZone:'America/Santiago'}),W/2,290,{align:'center'});}
    return doc;}
  function descargarPDF(m){cargarPDF().then(function(JS){var d=pdfLiq(JS,m,logoData());if(d)d.save(nomArchivo(m,'pdf'));}).catch(function(e){toast(e.message||String(e));});}
  function descargarXLS(m){var L=liqDatos(m);if(!L)return;if(!window.XLSX){toast('El lector de Excel aún no carga');return;}var X=window.XLSX,f=L.f;
    var a=[['LIQUIDACIÓN DE PAGO - TRANSPGSO SpA'],['Mensajero',m],['Semana',String(sem.num).padStart(2,'0')+' de '+sem.mes+' · del '+dmy(sem.desde)+' al '+dmy(sem.hasta)],['Estado',f.pagado?'Pagado '+dmy(f.pagado):'Por pagar'],[],
      ['ENVÍOS POR COMUNA'],['Comuna','Envíos','Tarifa','Subtotal']];L.com.forEach(function(x){a.push([x.comuna,x.n,x.tarifa,x.sub]);});a.push(['Total semana',f.n,'',f.semana]);
    a.push([]);a.push(['ENVÍOS POR DÍA']);a.push(L.dias.map(function(d){return d.et;}));a.push(L.dias.map(function(d){return d.n;}));
    a.push([]);a.push(['EXTRAS']);L.ex.forEach(function(x){a.push([x[0],'','',x[1]]);});a.push(['Total extras','','',L.tEx]);
    a.push([]);a.push(['DESCUENTOS']);L.de.forEach(function(x){a.push([x[0],'','',x[1]]);});a.push(['Total descuentos','','',L.tDe]);
    a.push([]);a.push(['TOTAL A PAGAR','','',f.total]);if(f.adelanto||f.pendiente)a.push(['Adelanto / préstamo',f.adelanto,'Queda pendiente',f.pendiente]);if(f.nota)a.push(['Observación',f.nota]);
    var wb=X.utils.book_new(),ws=X.utils.aoa_to_sheet(a);ws['!cols']=[{wch:46},{wch:12},{wch:14},{wch:14},{wch:10},{wch:10},{wch:10}];X.utils.book_append_sheet(wb,ws,'LIQUIDACION');X.writeFile(wb,nomArchivo(m,'xlsx'));}
  function descargarTodas(){if(!window.JSZip){toast('El compresor aún no carga, intenta de nuevo');return;}setZipeando(true);
    cargarPDF().then(function(JS){var z=new window.JSZip();var lg=logoData();c.filas.filter(function(f){return f.n||f.total;}).forEach(function(f){var d=pdfLiq(JS,f.m,lg);if(d)z.file(nomArchivo(f.m,'pdf'),d.output('arraybuffer'));});
      return z.generateAsync({type:'blob'});}).then(function(b){var u=URL.createObjectURL(b);var a=document.createElement('a');a.href=u;a.download='Liquidaciones_Semana_'+String(sem.num).padStart(2,'0')+'_'+dm(sem.desde)+'_al_'+dm(sem.hasta)+'.zip';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},4000);setZipeando(false);})
      .catch(function(e){setZipeando(false);toast('No se generaron: '+(e.message||e));});}
  function modalLiq(){if(!liqDatos(liq))return null;
    return h('div',{onClick:function(e){if(e.target===e.currentTarget)setLiq(null);},style:{position:'fixed',inset:0,zIndex:9999,background:'rgba(10,14,20,.55)',backdropFilter:'blur(3px)',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'3vh 14px',overflowY:'auto'}},
      h('div',{className:'ap-in',style:{width:'100%',maxWidth:760,background:'#FEF8EA',borderRadius:16,overflow:'hidden',boxShadow:'0 30px 70px -20px rgba(0,0,0,.6)'}},
        h('iframe',{title:'Detalle de pago',srcDoc:htmlLiq(liq,false),style:{display:'block',width:'100%',height:'74vh',border:'none',background:'#FEF8EA'}}),
        h('div',{style:{display:'flex',gap:8,padding:'12px 16px',flexWrap:'wrap',borderTop:'1px solid #ecdfb8',background:'#fff'}},
          h(Btn,{prim:true,onClick:function(){descargarPDF(liq);}},'Descargar PDF'),
          h(Btn,{onClick:function(){imprimirLiq(liq);}},'Imprimir'),
          h(Btn,{onClick:function(){descargarXLS(liq);}},'Descargar Excel'),
          h('span',{style:{marginLeft:'auto'}}),h(Btn,{onClick:function(){setLiq(null);}},'Cerrar'))));}

  // ── SINIESTROS: detalle por mensajero; check = descuenta el saldo completo, casilla = monto parcial ──
  function setSin(x,monto){monto=Math.max(0,Math.round(+monto||0));if(x.saldoAntes>0&&monto>x.saldoAntes)monto=x.saldoAntes;
    cambiar(function(n){n.sinDesc=n.sinDesc||{};if(monto>0)n.sinDesc[x.codigo]={m:x.m,monto:monto};else delete n.sinDesc[x.codigo];});
    if(!x.id)return;var acum=x.otras+monto,full=x.valor>0&&acum>=x.valor,ahora=new Date().toISOString(),quien=((window.__app||{}).perfil||{}).nombre||'Archivo de pago';
    var pl={descontado_mensajero:full,descontado_mensajero_valor:acum||null,descontado_mensajero_fecha:acum?ahora:null,descontado_mensajero_por:acum?quien:null};
    if(monto>0)pl.descontado_mensajero_semana=dmy(sem.desde)+' al '+dmy(sem.hasta);else if(!x.otras)pl.descontado_mensajero_semana=null;
    if(full){pl.resolucion='mensajero';pl.resolucion_fecha=ahora;pl.resolucion_por=quien;}else if(x.resolucion==='mensajero'){pl.resolucion='pendiente';}
    db.from('siniestros').update(pl).eq('id',x.id).then(function(r){if(r.error)toast('No se marcó el siniestro '+x.codigo+': '+r.error.message);
      else setSinSis(function(l){return l.map(function(s){return s.id===x.id?Object.assign({},s,pl):s;});});});}
  function tablaSiniestros(){var rows=c.sinRows;var t=sinQ.trim().toUpperCase();
    var vis=rows.filter(function(x){if(t&&(x.codigo+' '+x.m+' '+x.cliente).toUpperCase().indexOf(t)<0)return false;if(sinVer==='sem')return x.esta>0;if(sinVer==='pend')return x.esta>0||x.saldoAntes>0||(!x.valor&&!x.desc);return true;});
    var grupos={};vis.forEach(function(x){(grupos[x.m]=grupos[x.m]||[]).push(x);});var ks=Object.keys(grupos).sort();
    var totSem=rows.reduce(function(a,x){return a+x.esta;},0),totPend=rows.reduce(function(a,x){return a+x.saldo;},0),nSem=rows.filter(function(x){return x.esta>0;}).length;
    var chip=function(id,l){var on=sinVer===id;return h('button',{key:id,type:'button',onClick:function(){setSinVer(id);},style:{padding:'5px 10px',borderRadius:999,border:'1px solid '+(on?'#b4232a':BD),background:on?'linear-gradient(135deg,#e2555c,#a51f26)':'#fff',color:on?'#fff':TX,fontWeight:800,fontSize:11.5,cursor:'pointer',fontFamily:'inherit'}},l);};
    var cols=['','Código','Fecha','Cliente / destinatario','Valor','Descontado antes','Saldo antes','Descontar esta semana','Queda'];
    var cuerpo=[];ks.forEach(function(k){var g=grupos[k];var sg=g.reduce(function(a,x){return a+x.esta;},0),pg=g.reduce(function(a,x){return a+x.saldoAntes;},0);var enPago=c.filas.some(function(f){return f.m===k;});
      var todos=g.filter(function(x){return x.saldoAntes>0;});var todosOn=todos.length&&todos.every(function(x){return x.esta>=x.saldoAntes;});
      cuerpo.push(h('tr',{key:'g'+k},h('td',{style:Object.assign({},tdS,{background:'#fbeeee',borderTop:'1px solid #f0caca'})},todos.length?h('input',{type:'checkbox',checked:!!todosOn,title:'Descontar todos los de '+k,onChange:function(e){var v=e.target.checked;todos.forEach(function(x){setSin(x,v?x.saldoAntes:0);});}}):null),
        h('td',{colSpan:5,style:Object.assign({},tdS,{background:'#fbeeee',borderTop:'1px solid #f0caca',fontWeight:900,color:'#7a1d22'})},k,h('span',{style:{fontWeight:600,color:'#9a5b5f',marginLeft:8,fontSize:11.5}},g.length+(g.length===1?' siniestro':' siniestros')+' · saldo '+$$(pg)+(enPago?'':' · no tiene pago esta semana'))),
        h('td',{style:Object.assign({},tdN,{background:'#fbeeee',borderTop:'1px solid #f0caca'})}),h('td',{style:Object.assign({},tdN,{background:'#fbeeee',borderTop:'1px solid #f0caca',fontWeight:900,color:sg?'#b4232a':'#9aa5b1'})},$$(sg)),h('td',{style:Object.assign({},tdN,{background:'#fbeeee',borderTop:'1px solid #f0caca'})})));
      g.forEach(function(x){var on=x.saldoAntes>0&&x.esta>=x.saldoAntes;
        cuerpo.push(h('tr',{key:x.codigo,className:'ap-row'},
          h('td',{style:Object.assign({},tdS,{paddingLeft:16})},h('input',{type:'checkbox',checked:on,disabled:!x.saldoAntes,title:x.saldoAntes?'Descontar el saldo completo ('+$$(x.saldoAntes)+')':(x.valor?'Ya descontado completo':'Sin valor registrado: escribe el monto en la casilla'),onChange:function(e){setSin(x,e.target.checked?x.saldoAntes:0);}})),
          h('td',{style:Object.assign({},tdS,{fontFamily:MONO,fontWeight:700})},x.codigo,x.nota?h('div',{style:{fontFamily:'inherit',fontSize:10.5,color:'#7a8899',fontWeight:400,maxWidth:220,whiteSpace:'normal'}},x.nota):null),
          h('td',{style:tdS},dmy(x.fecha)),
          h('td',{style:Object.assign({},tdS,{maxWidth:220,overflow:'hidden',textOverflow:'ellipsis'})},x.cliente,x.destinatario?h('div',{style:{fontSize:10.5,color:'#7a8899'}},x.destinatario):null),
          h('td',{style:tdN},x.valor?$$(x.valor):h('span',{style:{color:'#c26a12',fontFamily:'inherit',fontWeight:800,fontSize:10.5}},'SIN VALOR')),
          h('td',{style:Object.assign({},tdN,{color:x.otras?TX:'#9aa5b1'})},$$(x.otras)),
          h('td',{style:tdN},$$(x.saldoAntes)),
          h(Celda,{valor:x.esta,manual:x.esta>0&&x.esta<x.saldoAntes,w:110,title:'Monto a descontar esta semana. Escribe solo una parte si corresponde (máximo el saldo)',onChange:function(v){setSin(x,v||0);}}),
          h('td',{style:Object.assign({},tdN,{color:x.saldo?'#c26a12':'#1f8f86',fontWeight:700})},x.valor?$$(x.saldo):'')));});});
    return h('div',{id:'ap-sin',style:{marginTop:16}},h(Caja,null,h(Titulo,{der:'esta semana '+$$(totSem)},'Siniestros a descontar a mensajeros'),
      h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',padding:'8px 10px',borderBottom:'1px solid '+BD}},
        chip('pend','Pendientes'),chip('sem','Descontados esta semana · '+nSem),chip('todos','Todos'),
        h('input',{value:sinQ,onChange:function(e){setSinQ(e.target.value);},placeholder:'Buscar código, mensajero o cliente',style:{padding:'6px 10px',borderRadius:9,border:'1px solid '+BD,minWidth:220,fontFamily:'inherit',fontSize:12,outline:'none'}}),
        h('span',{style:{marginLeft:'auto',fontSize:11.5,color:'#7a8899'}},'Check = descuenta el saldo completo · Casilla = solo una parte · Queda pendiente total: '+$$(totPend))),
      h('div',{className:'ap-scroll',style:{overflowX:'auto',maxHeight:'60vh',overflowY:'auto'}},h('table',{style:{borderCollapse:'separate',borderSpacing:0,width:'100%'}},
        h('thead',null,h('tr',null,cols.map(function(x,i){return h('th',{key:i,style:Object.assign({},thS,{textAlign:i>=4?'right':'left'})},x);}))),
        h('tbody',null,cuerpo.length?cuerpo:h('tr',null,h('td',{colSpan:9,style:Object.assign({},tdS,{color:'#7a8899',padding:14})},sinVer==='sem'?'Esta semana no se descuenta ningún siniestro.':'No hay siniestros pendientes de descontar.'))))),
      c.sinies.length?h('div',{style:{padding:'8px 10px',fontSize:11.5,color:'#595959',borderTop:'1px solid '+BD}},'Notas anteriores (solo referencia): ',c.sinies.map(function(x){return (x.codigo||'')+' '+norm(x.m)+' '+$$(x.monto);}).join(' · ')):null));}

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
  function hojaEquipo(j){var eq=(j.equipo||[]).map(norm);var fs=c.filas.filter(function(f){return eq.indexOf(f.m)>=0;});
    var t={n:0,semana:0,adelanto:0,descuento:0,pendiente:0,extra:0,consumo:0,siniestros:0,total:0};fs.forEach(function(f){Object.keys(t).forEach(function(k){t[k]+=(+f[k]||0);});});
    var diasL=[];for(var i=0;i<7;i++)diasL.push(sumar(sem.desde,i));
    var porCli={};base.forEach(function(e){if(eq.indexOf(e.mensajero)<0)return;var o=porCli[e.cliente||'']=porCli[e.cliente||'']||{};o[e.mensajero]=(o[e.mensajero]||0)+1;});
    function tab(tit,heads,rows){return h(Caja,{style:{marginBottom:12}},h(Titulo,null,tit),h('div',{style:{overflowX:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},h('thead',null,h('tr',null,heads.map(function(x,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i?'right':'left'})},x);}))),h('tbody',null,rows))));}
    return h('div',null,
      tab('1. Pago de la semana',['Mensajero','Envíos','Tarifa','Total semana','Adelanto','Descuento adelanto','Préstamo pendiente','Extra','Consumo','Siniestros','Total a pagar'],fs.map(function(f){return h('tr',{key:f.m},h('td',{style:tdS},f.m),h('td',{style:tdN},nf(f.n)),h('td',{style:tdN},$$(f.tarifa)),['semana','adelanto','descuento','pendiente','extra','consumo','siniestros','total'].map(function(k){return h('td',{key:k,style:tdN},$$(f[k]));}));}).concat([h('tr',{key:'t'},h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'TOTAL EQUIPO'),h('td',{style:tdT},nf(t.n)),h('td',{style:tdT}),['semana','adelanto','descuento','pendiente','extra','consumo','siniestros','total'].map(function(k){return h('td',{key:k,style:tdT},$$(t[k]));}))])),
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
