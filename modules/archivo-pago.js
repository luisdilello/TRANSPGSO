// Archivo de Pago (08-12-2026) -- el archivo de pago semanal de Luis ("Semana NN - ARCHIVO DE PAGO dd-mm AL dd-mm.xlsx")
// dentro del sistema, con las mismas hojas y columnas:
//   DETALLE DE PAGO: MENSAJERO | ENVÍOS | TARIFA | TOTAL SEMANA | TOTAL ADELANTO | DESCUENTO | PRÉSTAMO PENDIENTE | EXTRA | CONSUMO | TOTAL A PAGAR
//     Total semana = envíos entregados en la semana (lunes a domingo, fecha real de entrega) x tarifa del mensajero
//     Préstamo pendiente = Total adelanto − Descuento (pasa como Total adelanto a la semana siguiente)
//     Extra = periferias + extra por comuna (Yosbel) + retiros + extras acordados + extra manual
//     Total a pagar = Total semana − Descuento − Consumo + Extra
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

// ── estilo tipo planilla ──
var AZ='#305496',AZ2='#D9E1F2',AM='#FFF2CC',BD='#BFBFBF',TX='#1f1f1f';
var thS={background:AZ,color:'#fff',fontWeight:800,fontSize:11.5,padding:'6px 8px',border:'1px solid '+AZ,textAlign:'left',whiteSpace:'nowrap',position:'sticky',top:0,zIndex:1};
var tdS={padding:'4px 8px',border:'1px solid '+BD,fontSize:12.5,color:TX,whiteSpace:'nowrap',background:'#fff'};
var tdN=Object.assign({},tdS,{textAlign:'right',fontFamily:'JetBrains Mono, Consolas, monospace'});
var tdT=Object.assign({},tdN,{fontWeight:800,background:AZ2});
function Celda(p){var _e=useState(false),ed=_e[0],setEd=_e[1];var _v=useState(''),v=_v[0],setV=_v[1];
  var st=Object.assign({},tdN,{background:p.manual?'#FFE699':AM,cursor:'text',minWidth:p.w||80});
  if(ed)return h('td',{style:Object.assign({},st,{padding:0})},h('input',{autoFocus:true,value:v,onChange:function(e){setV(e.target.value);},
    onBlur:function(){setEd(false);p.onChange(v===''?null:num(v));},onKeyDown:function(e){if(e.key==='Enter')e.target.blur();if(e.key==='Escape'){setEd(false);}},
    style:{width:'100%',boxSizing:'border-box',border:'2px solid #2f75b5',padding:'3px 6px',font:'inherit',textAlign:'right',outline:'none'}}));
  return h('td',{style:st,title:p.title||'Clic para editar',onClick:function(){setV(p.valor==null?'':String(Math.round(p.valor)));setEd(true);}},p.money===false?nf(p.valor):$$(p.valor));}
function CeldaTxt(p){return h('td',{style:Object.assign({},tdS,{background:AM,padding:0})},h('input',{value:p.valor||'',placeholder:p.ph||'',onChange:function(e){p.onChange(e.target.value);},style:{width:'100%',boxSizing:'border-box',border:'none',background:'transparent',padding:'4px 8px',font:'inherit'}}));}
function Btn(p){return h('button',{type:'button',onClick:p.onClick,disabled:p.disabled,title:p.title,style:Object.assign({padding:'7px 13px',borderRadius:9,border:'1px solid '+(p.prim?'#b8902e':'rgba(43,46,32,.2)'),background:p.prim?'linear-gradient(180deg,#f0d27a,#c8a84b)':'#fff',color:'#2b2e20',fontWeight:800,fontSize:12.5,cursor:p.disabled?'default':'pointer',opacity:p.disabled?.5:1,fontFamily:'inherit'},p.style||{})},p.children);}
function Titulo(p){return h('div',{style:{background:AZ,color:'#fff',fontWeight:900,fontSize:12,letterSpacing:.6,padding:'6px 10px',textTransform:'uppercase'}},p.children);}
function Caja(p){return h('div',{style:Object.assign({background:'#fff',border:'1px solid '+BD,borderRadius:4,overflow:'hidden'},p.style||{})},p.children);}

function ArchivoPago(props){var toast=props.toast||function(){};
  var _s=useState(function(){try{var g=localStorage.getItem('archivo_pago_semana');if(g)return g;}catch(e){}var l=lunesDe(hoyCL());return sumar(l,-7);}),lunes=_s[0],setLunes=_s[1];
  var sem=infoSemana(lunes);
  var _hj=useState('detalle'),hoja=_hj[0],setHoja=_hj[1];
  var _b=useState(null),base=_b[0],setBase=_b[1];var _m=useState([]),mens=_m[0],setMens=_m[1];var _c=useState([]),clis=_c[0],setClis=_c[1];
  var _co=useState({}),consSis=_co[0],setConsSis=_co[1];var _rt=useState([]),retSis=_rt[0],setRetSis=_rt[1];
  var _d=useState({}),datos=_d[0],setDatos=_d[1];var _pv=useState(null),prev=_pv[0],setPrev=_pv[1];
  var _eq=useState([]),equipos=_eq[0],setEquipos=_eq[1];var _gu=useState(''),guardado=_gu[0],setGuardado=_gu[1];
  var _ab=useState({}),abiertos=_ab[0],setAbiertos=_ab[1];var _q=useState(''),q=_q[0],setQ=_q[1];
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
      db.from('usuarios').select('nombre,equipo').eq('rol','jefe_ruta').eq('activo',true)
    ]).then(function(r){if(!vivo)return;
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
    // filas de pago
    var nombres={};Object.keys(porM).forEach(function(k){nombres[k]=1;});Object.keys(F).forEach(function(k){if(F[k]&&F[k].agregado)nombres[k]=1;});
    Object.keys(perPagoA).concat(Object.keys(retPor),Object.keys(acPor)).forEach(function(k){if(k)nombres[k]=1;});
    var filas=Object.keys(nombres).filter(function(k){return !(F[k]&&F[k].oculto);}).map(function(k){var o=porM[k]||{n:0};var f=F[k]||{};var mm=M[k]||{};
      var tar=f.tarifa!=null?f.tarifa:(+mm.tarifa||0);var semT=o.n*tar;
      var pf=prevF[k]||{};var prevPend=(prev&&prev._pend&&prev._pend[k]!=null)?prev._pend[k]:(pf.adelanto!=null?pf.adelanto-(pf.descuento||0):0);
      var adel=f.adelanto!=null?f.adelanto:Math.max(0,prevPend);var desc=f.descuento||0;
      var exAuto=(perPagoA[k]||0)+(comPor[k]||0)+(retPor[k]||0)+(acPor[k]||0);var extra=exAuto+(f.extra||0);
      var cons=f.consumo!=null?f.consumo:(consSis[k]||0);
      return{m:k,n:o.n,tarifa:tar,tarManual:f.tarifa!=null,semana:semT,adelanto:adel,adelManual:f.adelanto!=null,adelAuto:Math.max(0,prevPend),descuento:desc,pendiente:adel-desc,
        extra:extra,extraManual:f.extra||0,exPer:perPagoA[k]||0,exCom:comPor[k]||0,exRet:retPor[k]||0,exAc:acPor[k]||0,consumo:cons,consManual:f.consumo!=null,
        total:semT-desc-cons+extra,nota:f.nota||'',sinTarifa:!tar&&o.n>0};});
    filas.sort(function(a,b){return a.m.localeCompare(b.m);});
    var tot={n:0,semana:0,adelanto:0,descuento:0,pendiente:0,extra:0,consumo:0,total:0};filas.forEach(function(f){Object.keys(tot).forEach(function(k){tot[k]+=f[k];});});
    // resumen por cliente
    var tarM={};filas.forEach(function(f){tarM[f.m]=f.tarifa;});
    base.forEach(function(e){var c=norm(e.cliente)||'SIN CLIENTE';var cd=C[c]||{};var o=porC[c]=porC[c]||{c:c,n:0,tarifa:+cd.tarifa||0,cobrado:0,pagado:0};o.n++;o.cobrado+=(+cd.tarifa||0);o.pagado+=(tarM[e.mensajero]||0);
      var d=porDia[e.fecha_entrega]=porDia[e.fecha_entrega]||{f:e.fecha_entrega,n:0,cobrado:0,pagado:0};d.n++;d.cobrado+=(+cd.tarifa||0);d.pagado+=(tarM[e.mensajero]||0);});
    var cliRows=Object.keys(porC).map(function(k){var o=porC[k];o.ganancia=o.cobrado-o.pagado;return o;}).sort(function(a,b){return b.cobrado-a.cobrado;});
    var dias=Object.keys(porDia).sort().map(function(k){var d=porDia[k];d.ganancia=d.cobrado-d.pagado;return d;});
    var ingreso=cliRows.reduce(function(a,x){return a+x.cobrado;},0),pagado=filas.reduce(function(a,x){return a+x.semana;},0);
    return{porM:porM,filas:filas,tot:tot,perRows:perRows,comRows:comRows,retRows:retRows,retIncl:incl,acord:acord,sinies:D.siniestros||[],
      cliRows:cliRows,dias:dias,ingreso:ingreso,pagado:pagado,M:M,perTotalBase:base.filter(function(e){return (e.comuna||'').indexOf('PERIFERIA')>=0;}).length};
  },[base,mens,clis,consSis,retSis,datos,prev]);

  // Guarda lo pendiente de cada mensajero para que la semana siguiente lo traiga como "Total adelanto".
  useEffect(function(){if(!calc||!cargado.current)return;var pend={};calc.filas.forEach(function(f){if(f.pendiente)pend[f.m]=f.pendiente;});
    var ant=(datos&&datos._pend)||{};if(JSON.stringify(pend)!==JSON.stringify(ant)&&(Object.keys(pend).length||Object.keys(ant).length))cambiar(function(n){n._pend=pend;});},[calc]);
  var titulo='Semana '+String(sem.num).padStart(2,'0')+' - ARCHIVO DE PAGO '+dm(sem.desde)+' AL '+dm(sem.hasta);

  // ── descarga Excel con las mismas hojas ──
  function descargar(){if(!calc)return;if(!window.XLSX){toast('El lector de Excel aún no carga');return;}
    var X=window.XLSX,wb=X.utils.book_new();
    function hoja(nombre,aoa,anchos){var ws=X.utils.aoa_to_sheet(aoa);if(anchos)ws['!cols']=anchos.map(function(w){return{wch:w};});X.utils.book_append_sheet(wb,ws,nombre);}
    var det=[['PAGO TOTAL DE MENSAJEROS CON DESCUENTOS',calc.tot.total,'PRESTAMOS O ADELANTOS',calc.tot.pendiente,'PAGO TOTAL DE MENSAJEROS',calc.tot.semana],[],
      ['MENSAJEROS','ENVÍOS','TARIFA','TOTAL SEMANA','TOTAL ADELANTO','DESCUENTO','PRESTAMO PENDIENTE','EXTRA','CONSUMO','TOTAL A PAGAR','OBSERVACIÓN']];
    calc.filas.forEach(function(f){det.push([f.m,f.n,f.tarifa,f.semana,f.adelanto,f.descuento,f.pendiente,f.extra,f.consumo,f.total,f.nota]);});
    det.push(['TOTAL',calc.tot.n,'',calc.tot.semana,calc.tot.adelanto,calc.tot.descuento,calc.tot.pendiente,calc.tot.extra,calc.tot.consumo,calc.tot.total]);
    det.push([]);det.push(['PAGO EXTRA POR PERIFERIAS']);det.push(['Mensajero','Cant. Periferias','Tarifa por Periferia (CLP)','Total a Pagar (CLP)','Se paga a']);
    calc.perRows.forEach(function(x){det.push([x.m,x.cant,x.tarifa,x.total,x.pagaA]);});
    calc.comRows.forEach(function(x){det.push([x.m+' ('+x.comuna+')',x.n1+x.n2,'',x.total,'']);});
    det.push([]);det.push(['PAGO EXTRA POR RETIROS'+(calc.retIncl?'':' (no incluido esta semana)')]);det.push(['Mensajero','Total retiros','Total a pagar']);
    calc.retRows.forEach(function(x){det.push([x.m,x.cant,x.total]);});
    det.push([]);det.push(['EXTRAS ACORDADOS CON MENSAJEROS (CLP)']);calc.acord.forEach(function(x){det.push([norm(x.m),x.monto,x.nota||'']);});
    det.push([]);det.push(['OBSERVACIONES DE DESCUENTO POR SINIESTROS']);det.push(['Código','Mensajero','Monto a descontar']);calc.sinies.forEach(function(x){det.push([x.codigo,norm(x.m),x.monto]);});
    hoja('DETALLE DE PAGO',det,[24,9,9,14,14,12,14,12,10,14,30]);
    var res=[['RESUMEN SEMANAL DE OPERACIÓN'],['Período: '+dmy(sem.desde)+' al '+dmy(sem.hasta)+' · '+nf(base.length)+' envíos procesados'],[],
      ['ENVÍOS TOTALES','INGRESO COBRADO','PAGADO A MENSAJEROS','GANANCIA BRUTA','MARGEN BRUTO'],[base.length,calc.ingreso,calc.pagado,calc.ingreso-calc.pagado,calc.ingreso?(calc.ingreso-calc.pagado)/calc.ingreso:0],[],
      ['Cliente','Cantidad de Envíos','Tarifa Cobrada por Envío (CLP)','Producción Cobrada (CLP)','Pagado a mensajeros','Ganancia','% del Total']];
    calc.cliRows.forEach(function(x){res.push([x.c,x.n,x.tarifa,x.cobrado,x.pagado,x.ganancia,calc.ingreso?x.cobrado/calc.ingreso:0]);});
    res.push([]);res.push(['Despachador','Cantidad de Envíos','Tarifa Pagada por Envío (CLP)','Total Producción (CLP)','Días Trabajados','Envíos por Día']);
    calc.filas.filter(function(f){return f.n;}).sort(function(a,b){return b.semana-a.semana;}).forEach(function(f){var dd=Object.keys((calc.porM[f.m]||{}).dias||{}).length;res.push([f.m,f.n,f.tarifa,f.semana,dd,dd?f.n/dd:0]);});
    res.push([]);res.push(['Fecha','Envíos','Cobrado','Pagado','Ganancia']);calc.dias.forEach(function(d){res.push([dmy(d.f),d.n,d.cobrado,d.pagado,d.ganancia]);});
    hoja('RESUMEN POR CLIENTE',res,[26,12,14,16,16,14,10]);
    equipos.forEach(function(j){var eq=(j.equipo||[]).map(norm);var aoa=[['RESUMEN '+j.nombre],['Semana del '+dmy(sem.desde)+' al '+dmy(sem.hasta)],[],['Mensajero','Envíos','Tarifa por envío','Total semana','Adelanto','Descuento adelanto','Préstamo pendiente','Extra','Consumo','Total a pagar']];
      calc.filas.filter(function(f){return eq.indexOf(f.m)>=0;}).forEach(function(f){aoa.push([f.m,f.n,f.tarifa,f.semana,f.adelanto,f.descuento,f.pendiente,f.extra,f.consumo,f.total]);});
      hoja(String(j.nombre).slice(0,31),aoa,[22,9,12,14,12,14,14,12,10,14]);});
    var bd=[['#','Código','Cliente','Destinatario','Comuna','Mensajero','Estado','Fecha Recepción','Fecha Entrega','Sección','P/U Cliente','P/U Delivery','Ganancia']];
    var Cm={};clis.forEach(function(c){Cm[norm(c.nombre)]=+c.tarifa||0;});var Tm={};calc.filas.forEach(function(f){Tm[f.m]=f.tarifa;});
    base.forEach(function(e,i){var pc=Cm[norm(e.cliente)]||0,pd=Tm[e.mensajero]||0;bd.push([i+1,e.codigo,e.cliente,e.destinatario,e.comuna,e.mensajero,'Entregado',dmy(e.fecha),dmy(e.fecha_entrega),e.seccion||'',pc,pd,pc-pd]);});
    hoja('BASE DE DATOS NUEVA',bd,[6,15,18,24,22,22,10,12,12,10,10,10,10]);
    X.writeFile(wb,titulo+'.xlsx');}

  if(!base||!calc)return h('div',{className:'info-banner',style:{margin:20}},'Cargando la semana del '+dmy(sem.desde)+' al '+dmy(sem.hasta)+'…');
  var c=calc;

  // ── encabezado ──
  var hojas=[['detalle','DETALLE DE PAGO'],['resumen','RESUMEN POR CLIENTE']].concat(equipos.map(function(j){return ['eq:'+j.nombre,j.nombre];})).concat([['base','BASE DE DATOS NUEVA']]);
  var head=h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:12}},
    h('div',{style:{flex:1,minWidth:260}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,letterSpacing:1,color:'var(--dark,#2b2e20)'}},titulo),
      h('div',{style:{fontSize:12,color:'var(--text-soft,#6b6b5e)'}},'Semana del '+dmy(sem.desde)+' al '+dmy(sem.hasta)+' · mes de '+sem.mes+' · '+nf(base.length)+' envíos entregados'+(guardado?' · '+guardado:''))),
    h(Btn,{onClick:function(){setLunes(sumar(lunes,-7));}},'Semana anterior'),
    h('input',{type:'date',value:lunes,onChange:function(e){if(e.target.value)setLunes(lunesDe(e.target.value));},className:'form-input',style:{margin:0,width:150},title:'Cualquier día de la semana'}),
    h(Btn,{onClick:function(){setLunes(sumar(lunes,7));}},'Semana siguiente'),
    h(Btn,{prim:true,onClick:descargar},'Descargar Excel'));
  var tabs=h('div',{style:{display:'flex',gap:2,borderBottom:'2px solid '+AZ,marginBottom:12,overflowX:'auto'}},hojas.map(function(t){var on=hoja===t[0];
    return h('button',{key:t[0],type:'button',onClick:function(){setHoja(t[0]);},style:{padding:'8px 14px',borderTop:'1px solid '+(on?AZ:BD),borderLeft:'1px solid '+(on?AZ:BD),borderRight:'1px solid '+(on?AZ:BD),borderBottom:'none',borderRadius:'6px 6px 0 0',background:on?AZ:'#f3f3f3',color:on?'#fff':TX,fontWeight:800,fontSize:12,cursor:'pointer',whiteSpace:'nowrap',fontFamily:'inherit'}},t[1]);}));

  var cuerpo=null;
  if(hoja==='detalle')cuerpo=hojaDetalle();else if(hoja==='resumen')cuerpo=hojaResumen();else if(hoja==='base')cuerpo=hojaBase();else{var jn=hoja.slice(3);var j=equipos.find(function(x){return x.nombre===jn;});cuerpo=j?hojaEquipo(j):null;}
  return h('div',{style:{padding:'4px 20px 30px'}},head,tabs,cuerpo);

  // ── DETALLE DE PAGO ──
  function hojaDetalle(){
    var kp=function(l,v,col){return h('div',{style:{border:'1px solid '+BD,background:'#fff',padding:'8px 12px',minWidth:200}},h('div',{style:{fontSize:10.5,fontWeight:900,color:'#595959',textTransform:'uppercase',letterSpacing:.5}},l),h('div',{style:{fontFamily:'JetBrains Mono, Consolas, monospace',fontWeight:900,fontSize:18,color:col||TX}},$$(v)));};
    var pivote=h(Caja,{style:{flex:'0 0 310px',maxHeight:'78vh',overflowY:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},
      h('thead',null,h('tr',null,h('th',{style:thS},'Etiquetas de fila'),h('th',{style:Object.assign({},thS,{textAlign:'right'})},'Envíos'))),
      h('tbody',null,c.filas.filter(function(f){return f.n;}).map(function(f){var o=c.porM[f.m];var ab=abiertos[f.m];var out=[h('tr',{key:f.m,onClick:function(){var n=Object.assign({},abiertos);n[f.m]=!ab;setAbiertos(n);},style:{cursor:'pointer'}},
          h('td',{style:Object.assign({},tdS,{fontWeight:800,background:AZ2})},(ab?'− ':'+ ')+f.m),h('td',{style:Object.assign({},tdN,{fontWeight:800,background:AZ2})},nf(f.n)))];
        if(ab)Object.keys(o.com).sort().forEach(function(cm){out.push(h('tr',{key:f.m+cm},h('td',{style:Object.assign({},tdS,{paddingLeft:22,fontWeight:700})},cm||'(sin comuna)'),h('td',{style:tdN},nf(o.com[cm].n))));
          Object.keys(o.com[cm].dias).sort().forEach(function(d){out.push(h('tr',{key:f.m+cm+d},h('td',{style:Object.assign({},tdS,{paddingLeft:38,color:'#595959'})},dmy(d)),h('td',{style:Object.assign({},tdN,{color:'#595959'})},nf(o.com[cm].dias[d]))));});});
        return out;}),h('tr',null,h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'Total general'),h('td',{style:tdT},nf(c.tot.n))))));
    var cols=['MENSAJEROS','ENVÍOS','TARIFA','TOTAL SEMANA','TOTAL ADELANTO','DESCUENTO','PRÉSTAMO PENDIENTE','EXTRA','CONSUMO','TOTAL A PAGAR','OBSERVACIÓN',''];
    var tabla=h(Caja,{style:{overflowX:'auto',maxHeight:'78vh',overflowY:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},
      h('thead',null,h('tr',null,cols.map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{textAlign:i>0&&i<10?'right':'left'})},t);}))),
      h('tbody',null,c.filas.map(function(f){var exTit='Periferia '+$$(f.exPer)+(f.exCom?' · Comuna '+$$(f.exCom):'')+(f.exRet?' · Retiros '+$$(f.exRet):'')+(f.exAc?' · Acordado '+$$(f.exAc):'')+(f.extraManual?' · Manual '+$$(f.extraManual):'');
        return h('tr',{key:f.m},
          h('td',{style:Object.assign({},tdS,{fontWeight:700})},f.m,f.sinTarifa?h('span',{style:{color:'#c00000',fontSize:11,marginLeft:6}},'sin tarifa'):null),
          h('td',{style:tdN},nf(f.n)),
          h(Celda,{valor:f.tarifa,manual:f.tarManual,money:false,w:70,title:'Tarifa por envío de esta semana (la de su ficha es '+$$((c.M[f.m]||{}).tarifa||0)+')',onChange:function(v){cambiar(function(n){fila(n,f.m).tarifa=v;});}}),
          h('td',{style:tdN},$$(f.semana)),
          h(Celda,{valor:f.adelanto,manual:f.adelManual,title:'Total adelanto. Por defecto, lo pendiente de la semana anterior ('+$$(f.adelAuto)+')',onChange:function(v){cambiar(function(n){fila(n,f.m).adelanto=v;});}}),
          h(Celda,{valor:f.descuento,onChange:function(v){cambiar(function(n){fila(n,f.m).descuento=v||0;});}}),
          h('td',{style:Object.assign({},tdN,{color:f.pendiente?'#c55a11':TX})},$$(f.pendiente)),
          h(Celda,{valor:f.extra,manual:!!f.extraManual,title:exTit+' · Lo que escribas aquí se suma como extra manual',onChange:function(v){cambiar(function(n){fila(n,f.m).extra=(v==null?0:v)-(f.extra-f.extraManual);});}}),
          h(Celda,{valor:f.consumo,manual:f.consManual,title:'Consumo. Por defecto, lo registrado en el sistema esta semana',onChange:function(v){cambiar(function(n){fila(n,f.m).consumo=v;});}}),
          h('td',{style:Object.assign({},tdN,{fontWeight:900,background:'#E2EFDA'})},$$(f.total)),
          h(CeldaTxt,{valor:f.nota,ph:'',onChange:function(v){cambiar(function(n){fila(n,f.m).nota=v;});}}),
          h('td',{style:tdS},h('button',{type:'button',title:'Quitar de esta semana',onClick:function(){cambiar(function(n){fila(n,f.m).oculto=true;});},style:{border:'none',background:'none',color:'#999',cursor:'pointer',fontWeight:900}},'×')));}),
        h('tr',null,h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'TOTAL'),h('td',{style:tdT},nf(c.tot.n)),h('td',{style:tdT}),['semana','adelanto','descuento','pendiente','extra','consumo','total'].map(function(k){return h('td',{key:k,style:tdT},$$(c.tot[k]));}),h('td',{style:tdT}),h('td',{style:tdT})))));
    var ocultos=Object.keys((datos.filas)||{}).filter(function(k){return datos.filas[k].oculto;});
    var agregar=h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginTop:8}},
      h('select',{className:'form-input',style:{margin:0,maxWidth:260},value:'',onChange:function(e){var v=e.target.value;if(!v)return;cambiar(function(n){var f=fila(n,v);f.agregado=true;delete f.oculto;});}},
        h('option',{value:''},'Agregar mensajero a la semana…'),mens.filter(function(m){return m.activo!==false&&!c.filas.some(function(f){return f.m===norm(m.nombre);});}).sort(function(a,b){return a.nombre.localeCompare(b.nombre);}).map(function(m){return h('option',{key:m.nombre,value:norm(m.nombre)},m.nombre);})),
      ocultos.length?h('span',{style:{fontSize:12,color:'#595959'}},'Quitados: ',ocultos.map(function(k){return h('button',{key:k,type:'button',onClick:function(){cambiar(function(n){delete fila(n,k).oculto;});},style:{border:'1px solid '+BD,background:'#fff',borderRadius:6,padding:'2px 8px',marginLeft:4,cursor:'pointer',fontSize:11.5}},k+' ↺');})):null,
      h('span',{style:{fontSize:11.5,color:'#595959'}},'Amarillo = se escribe · Naranjo = cambiado a mano esta semana · Total a pagar = Total semana − Descuento − Consumo + Extra'));
    return h('div',null,
      h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginBottom:12}},kp('Pago total de mensajeros con descuentos',c.tot.total,'#375623'),kp('Préstamos o adelantos pendientes',c.tot.pendiente,'#c55a11'),kp('Pago total de mensajeros (total semana)',c.tot.semana)),
      h('div',{style:{display:'flex',gap:12,alignItems:'flex-start',flexWrap:'wrap'}},pivote,h('div',{style:{flex:'1 1 760px',minWidth:0}},tabla,agregar)),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(380px,1fr))',gap:12,marginTop:14}},tablaPeriferias(),tablaRetiros(),tablaAcordados(),tablaSiniestros()));}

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

  function tablaSiniestros(){var tt=c.sinies.reduce(function(a,x){return a+(+x.monto||0);},0);
    function setL(fn){cambiar(function(n){n.siniestros=n.siniestros||[];fn(n.siniestros);});}
    return h(Caja,null,h(Titulo,null,'Observaciones de descuento por siniestros'),h('table',{style:{borderCollapse:'collapse',width:'100%'}},
      h('thead',null,h('tr',null,['Código','Mensajero','Monto a descontar',''].map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i===2?'right':'left'})},t);}))),
      h('tbody',null,c.sinies.map(function(x,i){return h('tr',{key:i},h(CeldaTxt,{valor:x.codigo,onChange:function(v){setL(function(l){l[i].codigo=v.trim();});}}),h(CeldaTxt,{valor:x.m,onChange:function(v){setL(function(l){l[i].m=v.toUpperCase();});}}),
          h(Celda,{valor:+x.monto||0,onChange:function(v){setL(function(l){l[i].monto=v||0;});}}),h('td',{style:tdS},h('button',{type:'button',onClick:function(){setL(function(l){l.splice(i,1);});},style:{border:'none',background:'none',color:'#999',cursor:'pointer',fontWeight:900}},'×')));}),
        h('tr',null,h('td',{style:Object.assign({},tdT,{textAlign:'left'}),colSpan:2},'TOTAL'),h('td',{style:tdT},$$(tt)),h('td',{style:tdT})))),
      h('div',{style:{padding:6,display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}},h(Btn,{onClick:function(){setL(function(l){l.push({codigo:'',m:'',monto:0});});}},'Agregar'),
        h('span',{style:{fontSize:11.5,color:'#595959'}},'Es una nota, como en tu Excel: para descontarlo escribe el monto en DESCUENTO del mensajero.')));}

  // ── RESUMEN POR CLIENTE ──
  function hojaResumen(){var gan=c.ingreso-c.pagado;
    var kp=function(l,v,fmt){return h('div',{style:{border:'1px solid '+BD,background:'#fff',padding:'10px 14px',flex:'1 1 180px'}},h('div',{style:{fontSize:10.5,fontWeight:900,color:'#595959',textTransform:'uppercase',letterSpacing:.5}},l),h('div',{style:{fontFamily:'JetBrains Mono, Consolas, monospace',fontWeight:900,fontSize:20}},fmt?fmt(v):$$(v)));};
    var t1=h(Caja,null,h(Titulo,null,'Tarifas cobradas a clientes'),h('div',{style:{overflowX:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},
      h('thead',null,h('tr',null,['Cliente','Envíos','Tarifa cobrada','Producción cobrada','Pagado a mensajeros','Ganancia','% del total'].map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i?'right':'left'})},t);}))),
      h('tbody',null,c.cliRows.map(function(x){return h('tr',{key:x.c},h('td',{style:tdS},x.c),h('td',{style:tdN},nf(x.n)),h('td',{style:Object.assign({},tdN,{color:x.tarifa?TX:'#c00000'})},x.tarifa?$$(x.tarifa):'sin tarifa'),h('td',{style:tdN},$$(x.cobrado)),h('td',{style:tdN},$$(x.pagado)),h('td',{style:Object.assign({},tdN,{color:x.ganancia<0?'#c00000':'#375623'})},$$(x.ganancia)),h('td',{style:tdN},(c.ingreso?x.cobrado/c.ingreso*100:0).toFixed(1)+'%'));}),
        h('tr',null,h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'TOTAL'),h('td',{style:tdT},nf(base.length)),h('td',{style:tdT}),h('td',{style:tdT},$$(c.ingreso)),h('td',{style:tdT},$$(c.pagado)),h('td',{style:tdT},$$(gan)),h('td',{style:tdT},'100%'))))));
    var t2=h(Caja,null,h(Titulo,null,'Tarifas pagadas a mensajeros'),h('div',{style:{overflowX:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},
      h('thead',null,h('tr',null,['Despachador','Envíos','Tarifa','Total producción','Días trabajados','Envíos por día'].map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i?'right':'left'})},t);}))),
      h('tbody',null,c.filas.filter(function(f){return f.n;}).sort(function(a,b){return b.semana-a.semana;}).map(function(f){var dd=Object.keys((c.porM[f.m]||{}).dias||{}).length;return h('tr',{key:f.m},h('td',{style:tdS},f.m),h('td',{style:tdN},nf(f.n)),h('td',{style:tdN},$$(f.tarifa)),h('td',{style:tdN},$$(f.semana)),h('td',{style:tdN},dd),h('td',{style:tdN},dd?(f.n/dd).toFixed(1):'0'));})))));
    var t3=h(Caja,null,h(Titulo,null,'Volumen por día'),h('table',{style:{borderCollapse:'collapse',width:'100%'}},
      h('thead',null,h('tr',null,['Fecha','Envíos','Cobrado','Pagado','Ganancia'].map(function(t,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i?'right':'left'})},t);}))),
      h('tbody',null,c.dias.map(function(d){return h('tr',{key:d.f},h('td',{style:tdS},dmy(d.f)),h('td',{style:tdN},nf(d.n)),h('td',{style:tdN},$$(d.cobrado)),h('td',{style:tdN},$$(d.pagado)),h('td',{style:tdN},$$(d.ganancia)));}))));
    return h('div',null,h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginBottom:12}},kp('Envíos totales',base.length,nf),kp('Ingreso cobrado',c.ingreso),kp('Pagado a mensajeros',c.pagado),kp('Ganancia bruta',gan),kp('Margen bruto',c.ingreso?gan/c.ingreso:0,function(v){return (v*100).toFixed(1)+'%';})),
      h('div',{style:{fontSize:11.5,color:'#595959',marginBottom:10}},'Ingreso = envíos entregados en la semana × tarifa del cliente (igual que tu hoja). El cobro oficial con Colina, Padre Hurtado, pesados y retornos sigue en Cobros a Clientes.'),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(460px,1fr))',gap:12}},t1,h('div',{style:{display:'flex',flexDirection:'column',gap:12}},t2,t3)));}

  // ── EQUIPO (jefe de ruta) ──
  function hojaEquipo(j){var eq=(j.equipo||[]).map(norm);var fs=c.filas.filter(function(f){return eq.indexOf(f.m)>=0;});
    var t={n:0,semana:0,adelanto:0,descuento:0,pendiente:0,extra:0,consumo:0,total:0};fs.forEach(function(f){Object.keys(t).forEach(function(k){t[k]+=f[k];});});
    var diasL=[];for(var i=0;i<7;i++)diasL.push(sumar(sem.desde,i));
    var porCli={};base.forEach(function(e){if(eq.indexOf(e.mensajero)<0)return;var o=porCli[e.cliente||'']=porCli[e.cliente||'']||{};o[e.mensajero]=(o[e.mensajero]||0)+1;});
    function tab(tit,heads,rows){return h(Caja,{style:{marginBottom:12}},h(Titulo,null,tit),h('div',{style:{overflowX:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},h('thead',null,h('tr',null,heads.map(function(x,i){return h('th',{key:i,style:Object.assign({},thS,{position:'static',textAlign:i?'right':'left'})},x);}))),h('tbody',null,rows))));}
    return h('div',null,
      tab('1. Pago de la semana',['Mensajero','Envíos','Tarifa','Total semana','Adelanto','Descuento adelanto','Préstamo pendiente','Extra','Consumo','Total a pagar'],fs.map(function(f){return h('tr',{key:f.m},h('td',{style:tdS},f.m),h('td',{style:tdN},nf(f.n)),h('td',{style:tdN},$$(f.tarifa)),['semana','adelanto','descuento','pendiente','extra','consumo','total'].map(function(k){return h('td',{key:k,style:tdN},$$(f[k]));}));}).concat([h('tr',{key:'t'},h('td',{style:Object.assign({},tdT,{textAlign:'left'})},'TOTAL EQUIPO'),h('td',{style:tdT},nf(t.n)),h('td',{style:tdT}),['semana','adelanto','descuento','pendiente','extra','consumo','total'].map(function(k){return h('td',{key:k,style:tdT},$$(t[k]));}))])),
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
