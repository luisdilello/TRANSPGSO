// Control de retiros (09-12-2026) -- la "Planilla Retiros" del Drive dentro del sistema:
//   Hoja del mes: cada día con Fecha | Cliente | Retiros confirmados (dirección) | Mensajero | Confirmado | Piezas TURNO 1 |
//   Piezas TURNO 2 | Retirado | En bodega | Respaldos | Cobro a cliente (1.190 si tiene menos de 5 piezas) | Pago al mensajero.
//   PLANILLA RETIROS: directorio de clientes de retiro (dirección, comuna, mensajero a cargo, suplente, canal, tipo Fijo/Se confirma/Ocasional),
//   CONTROL PAGOS DE RETIRO A MENSAJEROS (retiros del mes × tarifa de cada uno, o monto fijo mensual) y cobro a clientes (retiros < 5 piezas × 1.190).
// Todo vive en la tabla retiros (la misma que ve el mensajero en su app para marcar Retirado y subir respaldos) + retiros_clientes + retiros_tarifas.
// Pago al mensajero: igual que Consumos, se marca "A pago" (por línea, por día o el mes completo) y lo marcado entra al Archivo de Pago;
// al marcar Pagado al mensajero allí, sus retiros quedan con pago_semana = esa semana. El cobro (cobro) entra al recibo de cobro del cliente.
// (09-12-2026, Luis: sin columnas Retirado / En bodega / Respaldos y sin "cargar retiros fijos"; acceso solo Luis y Yohana.)
(function(){
if(window.ControlRetiros)return;
var R=React,h=R.createElement,useState=R.useState,useEffect=R.useEffect;
var db=(window.__app&&window.__app.db)||window.db;
function hoyCL(){return new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function sumar(f,n){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return iso(d);}
function dmy(f){return f?f.split('-').reverse().join('-'):'';}
function norm(n){return String(n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();}
function nf(n){return Math.round(+n||0).toLocaleString('es-CL');}
function $$(n){return '$'+nf(n);}
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
var DIAS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
var ORO='#C8A84B',OSC='#2b2e20',BD='#ecdfb8',CREMA='#FBF6E6',MONO='JetBrains Mono, Consolas, monospace';
var th={background:OSC,color:'#e9e4d2',fontSize:10,fontWeight:800,letterSpacing:.7,textTransform:'uppercase',padding:'7px 7px',textAlign:'left',whiteSpace:'nowrap'};
var td={padding:'3px 5px',borderBottom:'1px solid #f2ead2',fontSize:12.5,verticalAlign:'middle'};
var inp={width:'100%',boxSizing:'border-box',border:'1px solid transparent',background:'transparent',padding:'5px 6px',font:'inherit',fontSize:12.5,borderRadius:6,outline:'none'};
var TIPOS=['Fijo LUN-SAB','Fijo LUN-VIE','Se confirma','Ocasional'];
function Btn(p){return h('button',{type:'button',onClick:p.onClick,disabled:p.disabled,title:p.title,style:Object.assign({padding:'7px 13px',borderRadius:9,border:'1px solid '+(p.prim?ORO:'rgba(43,46,32,.18)'),background:p.prim?'linear-gradient(135deg,#e4c976,#C8A84B)':p.dark?'rgba(255,255,255,.08)':'#fff',color:p.dark?'#fff':OSC,fontWeight:800,fontSize:12,cursor:p.disabled?'default':'pointer',fontFamily:'inherit',opacity:p.disabled?.5:1},p.style||{})},p.children);}
function Chk(p){return h('td',{style:Object.assign({},td,{textAlign:'center',width:p.w||64})},h('input',{type:'checkbox',checked:!!p.v,title:p.title,onChange:function(e){p.on(e.target.checked);}}),p.extra||null);}
function fotosDe(r){try{var a=JSON.parse(r.fotos_respaldo||'[]');return Array.isArray(a)?a.map(function(x){return typeof x==='string'?x:(x&&(x.url||x.src));}).filter(Boolean):[];}catch(e){return r.fotos_respaldo&&/^https?:/.test(r.fotos_respaldo)?[r.fotos_respaldo]:[];}}

// Fila nueva al pie de cada día (componente estable para no perder lo que se escribe)
function NuevaFila(p){var _f=useState({cliente:'',direccion:'',mensajero:'',t1:''}),f=_f[0],setF=_f[1];
  function elegir(c){var d=p.dir[norm(c)]||{};setF(Object.assign({},f,{cliente:c,direccion:d.direccion||f.direccion}));/* 31-12-2026 (pedido de Yohana): el mensajero no se pone solo, siempre se elige */}
  function add(){if(!f.cliente.trim()){p.toast('Falta el cliente');return;}if(!f.mensajero.trim())p.toast('Agregado sin mensajero: complétalo para que se le pague a quien corresponde');p.agregar(p.fecha,f).then(function(ok){if(ok)setF({cliente:'',direccion:'',mensajero:'',t1:''});});}
  var dash={border:'1px dashed #e4d494'};
  return h('tr',null,h('td',{style:Object.assign({},td,{color:'#c4c7b4'})},p.n),
    h('td',{style:td},h('input',{list:'ret-clientes',value:f.cliente,placeholder:'Cliente',onChange:function(e){elegir(e.target.value);},style:Object.assign({},inp,dash,{fontWeight:700})})),
    h('td',{style:td},h('input',{value:f.direccion,placeholder:'Dirección',onChange:function(e){setF(Object.assign({},f,{direccion:e.target.value}));},style:Object.assign({},inp,dash)})),
    h('td',{style:td},h('input',{list:'ret-mensajeros',value:f.mensajero,placeholder:'Mensajero',onChange:function(e){setF(Object.assign({},f,{mensajero:e.target.value}));},style:Object.assign({},inp,dash)})),
    h('td',{style:td}),h('td',{style:td},h('input',{type:'number',min:0,value:f.t1,placeholder:'0',onChange:function(e){setF(Object.assign({},f,{t1:e.target.value}));},onKeyDown:function(e){if(e.key==='Enter')add();},style:Object.assign({},inp,dash,{textAlign:'right'})})),
    h('td',{colSpan:5,style:td},h(Btn,{prim:true,onClick:add,style:{padding:'4px 10px',fontSize:11}},'Agregar retiro')));}

function ControlRetiros(props){var toast=props.toast||function(){};
  var _m=useState(function(){return hoyCL().slice(0,7);}),mes=_m[0],setMes=_m[1];
  var _r=useState(null),rows=_r[0],setRows=_r[1];var _d=useState([]),dir=_d[0],setDir=_d[1];var _t=useState([]),tars=_t[0],setTars=_t[1];
  var _c=useState([]),clis=_c[0],setClis=_c[1];var _ms=useState([]),mens=_ms[0],setMens=_ms[1];var _cf=useState({min_piezas:5,tarifa_minima:1190}),cfg=_cf[0],setCfg=_cf[1];
  var _v=useState('dias'),vista=_v[0],setVista=_v[1];var _q=useState(''),q=_q[0],setQ=_q[1];var _g=useState(0),gen=_g[0],setGen=_g[1];var _vd=useState(false),soloCon=_vd[0],setSoloCon=_vd[1];
  var quien=((window.__app||{}).perfil||{}).nombre||'';
  var desde=mes+'-01',hasta=iso(new Date(+mes.slice(0,4),+mes.slice(5,7),0));
  // 10-12-2026: las piezas de cada retiro se llenan solas con los paquetes de ese cliente ingresados con esa
  // fecha (retiros_autollenar). Si alguien escribe la cantidad a mano, queda fija y ya no se toca.
  useEffect(function(){var vivo=true;setRows(null);
    db.rpc('retiros_autollenar',{p_desde:desde,p_hasta:hasta}).then(function(){},function(){}).then(function(){if(!vivo)return;
    Promise.all([
      db.from('retiros').select('*').gte('fecha',desde).lte('fecha',hasta).order('fecha',{ascending:true}).order('orden',{ascending:true}).limit(5000),
      db.from('retiros_clientes').select('*').order('orden',{ascending:true}),
      db.from('retiros_tarifas').select('*').order('mensajero',{ascending:true}),
      db.from('clientes').select('nombre'),
      db.from('mensajeros').select('nombre,activo').eq('activo',true),
      db.from('configuracion').select('valor').eq('clave','retiro_cobro_minimo').maybeSingle()
    ]).then(function(r){if(!vivo)return;if(r[0].error){toast('No se pudieron cargar los retiros: '+r[0].error.message);setRows([]);return;}
      setRows(r[0].data||[]);setDir(r[1].data||[]);setTars(r[2].data||[]);setClis(((r[3].data)||[]).map(function(x){return x.nombre;}));
      setMens(((r[4].data)||[]).map(function(x){return norm(x.nombre);}).filter(function(v,i,a){return a.indexOf(v)===i;}).sort());
      var v=r[5]&&r[5].data&&r[5].data.valor;if(v){try{setCfg(typeof v==='string'?JSON.parse(v):v);}catch(e){}}});});
    return function(){vivo=false;};},[mes,gen]);
  var D={};dir.forEach(function(x){D[norm(x.cliente)]=x;});var T={};tars.forEach(function(x){T[norm(x.mensajero)]=x;});
  // 31-12-2026: acuerdo de un solo mes (retiros_tarifas.acuerdos = {"2026-12":{tarifa, fijo, pagado}}). Manda sobre la tarifa y el fijo normales de ese mes.
  function acDe(t,ms){return (t&&t.acuerdos&&t.acuerdos[ms])||null;}
  function fijoDe(t,ms){var a=acDe(t,ms);if(a&&+a.fijo>0)return +a.fijo;if(a&&a.tarifa!=null)return 0;return t&&+t.fijo_mensual>0?+t.fijo_mensual:0;}
  function tarifaDe(t,ms){var a=acDe(t,ms);if(a&&a.tarifa!=null)return +a.tarifa||0;return t?(+t.tarifa||0):1000;}
  function pagoDe(m,f){var t=T[norm(m)],ms=String(f||'').slice(0,7);if(!norm(m))return 0;return fijoDe(t,ms)>0?0:tarifaDe(t,ms);}
  function cobroDe(cli,t1,t2){var esCli=clis.some(function(c){return norm(c)===norm(cli);});return esCli&&((+t1||0)+(+t2||0))<(+cfg.min_piezas||5)?(+cfg.tarifa_minima||1190):0;}
  function guardar(x,c){if('piezas' in c&&!('piezas_auto' in c))c.piezas_auto=false;var n=Object.assign({},x,c);if('cliente' in c||'piezas' in c||'piezas_t2' in c){c.cobro=cobroDe(n.cliente,n.piezas,n.piezas_t2);n.cobro=c.cobro;}if('mensajero' in c){c.pago_mensajero=pagoDe(n.mensajero,n.fecha);n.pago_mensajero=c.pago_mensajero;}
    setRows(function(l){return l.map(function(r){return r.id===x.id?n:r;});});
    db.from('retiros').update(c).eq('id',x.id).then(function(r){if(r.error){toast('No se guardó: '+r.error.message);setGen(gen+1);}});}
  function agregar(fecha,f){var cli=String(f.cliente).trim();var cliN=(clis.find(function(c){return norm(c)===norm(cli);}))||cli.toUpperCase();var m=norm(f.mensajero);var t1=f.t1===''?null:(+f.t1||0);
    var orden=(rows||[]).filter(function(r){return r.fecha===fecha;}).reduce(function(a,r){return Math.max(a,+r.orden||0);},0)+1;
    var reg={fecha:fecha,cliente:cliN,direccion:f.direccion||null,mensajero:m,confirmado:true,piezas:t1,retirado:false,en_bodega:false,respaldos:false,pago_mensajero:pagoDe(m,fecha),cobro:cobroDe(cliN,t1,0),orden:orden,origen:'sistema',creado_por:quien};
    return db.from('retiros').insert(reg).select().single().then(function(r){if(r.error){toast('No se agregó: '+r.error.message);return false;}setRows(function(l){return l.concat([r.data]);});return true;});}
  function borrar(x){setRows(function(l){return l.filter(function(r){return r.id!==x.id;});});db.from('retiros').delete().eq('id',x.id).then(function(r){if(r.error){toast('No se eliminó: '+r.error.message);setGen(gen+1);}});}
  function marcarPago(L,v){L=L.filter(function(r){return !r.pago_semana&&!!r.a_pago!==v;});if(!L.length)return;var ids=L.map(function(x){return x.id;});
    setRows(function(l){return l.map(function(r){return ids.indexOf(r.id)>=0?Object.assign({},r,{a_pago:v}):r;});});
    var lotes=[];for(var i=0;i<ids.length;i+=200)lotes.push(ids.slice(i,i+200));
    Promise.all(lotes.map(function(b){return db.from('retiros').update({a_pago:v}).in('id',b);})).then(function(rs){if(rs.some(function(r){return r.error;})){toast('No se guardó todo');setGen(gen+1);}});}
  function diaPagoChk(L){var eleg=L.filter(function(r){return !r.pago_semana;});var on=eleg.filter(function(r){return r.a_pago;}).length;var ya=L.length-eleg.length;if(!L.length)return null;var all=eleg.length&&on===eleg.length;
    return h('label',{title:'Marca o desmarca todo el día para el pago a mensajeros',style:{display:'flex',alignItems:'center',gap:6,padding:'4px 10px',borderRadius:20,border:'1px solid '+(all?'#cfe7d6':'#e4d494'),background:all?'#e3f3e8':'#fff',fontSize:11.5,fontWeight:900,color:all?'#1a6b3a':'#7a5500',cursor:eleg.length?'pointer':'default'}},
      h('input',{type:'checkbox',checked:!!all||(!eleg.length&&ya>0),disabled:!eleg.length,ref:function(el){if(el)el.indeterminate=!!(on&&!all);},onChange:function(e){marcarPago(eleg,e.target.checked);}}),
      'A pago',h('span',{style:{fontWeight:700,color:'#9a9d8a'}},(eleg.length?on+' de '+eleg.length:'')+(ya?' · '+ya+' ya pagado(s)':'')));}

  if(!rows)return h('div',{className:'info-banner',style:{margin:20}},'Cargando retiros…');
  var hoy=hoyCL();var listaF=[];for(var dd=desde;dd<=hasta;dd=sumar(dd,1))listaF.push(dd);
  var y=+mes.slice(0,4),mm=+mes.slice(5,7);function cambiarMes(n){var d=new Date(y,mm-1+n,1);setMes(iso(d).slice(0,7));}
  // resumen del mes (igual a PLANILLA RETIROS)
  var porM={};rows.forEach(function(r){var k=norm(r.mensajero)||'(SIN MENSAJERO)';var o=porM[k]=porM[k]||{m:k,n:0,pago:0};o.n++;o.pago+=(+r.pago_mensajero||0);});
  Object.keys(porM).forEach(function(k){var t=T[k];porM[k].fijo=fijoDe(t,mes);porM[k].tarifa=porM[k].fijo?null:tarifaDe(t,mes);porM[k].fijoPag=!!(porM[k].fijo&&(acDe(t,mes)||{}).pagado);porM[k].total=porM[k].fijo||porM[k].pago;});
  tars.forEach(function(t){var k=norm(t.mensajero);var fj=fijoDe(t,mes);if(!porM[k]&&fj>0)porM[k]={m:k,n:0,pago:0,tarifa:null,fijo:fj,fijoPag:!!(acDe(t,mes)||{}).pagado,total:fj};});
  var porC={};rows.forEach(function(r){if(!(+r.cobro>0))return;var k=r.cliente;var o=porC[k]=porC[k]||{c:k,n:0,total:0};o.n++;o.total+=(+r.cobro||0);});
  var totPago=Object.keys(porM).reduce(function(a,k){return a+porM[k].total;},0),totCobro=Object.keys(porC).reduce(function(a,k){return a+porC[k].total;},0);
  var totPiezas=rows.reduce(function(a,r){return a+(+r.piezas||0)+(+r.piezas_t2||0);},0);
  var elegMes=rows.filter(function(r){return !r.pago_semana;});var marcadoPago=elegMes.filter(function(r){return r.a_pago;}).reduce(function(a,r){return a+(+r.pago_mensajero||0);},0);var mesTodo=elegMes.length&&elegMes.every(function(r){return r.a_pago;});
  var kpi=function(l,v,s,col){return h('div',{style:{flex:'1 1 160px',padding:'11px 13px',borderRadius:13,background:'linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.03))',border:'1px solid rgba(255,255,255,.1)'}},
    h('div',{style:{fontSize:9.5,fontWeight:900,letterSpacing:1.3,textTransform:'uppercase',color:'rgba(233,228,210,.62)'}},l),h('div',{style:{fontFamily:MONO,fontWeight:800,fontSize:19,color:col||'#fff',marginTop:2}},v),s?h('div',{style:{fontSize:11,color:'rgba(233,228,210,.6)'}},s):null);};
  var head=h('div',{style:{borderRadius:18,padding:'16px 18px',marginBottom:14,background:'radial-gradient(120% 120% at 20% 0%,#3b402c,#1a1d13)',border:'1px solid rgba(200,168,75,.38)',color:'#fff'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
      h('div',{style:{flex:1,minWidth:240}},h('div',{style:{fontFamily:'Bebas Neue, Oswald, sans-serif',fontSize:30,letterSpacing:2,lineHeight:1}},'Control de retiros'),
        h('div',{style:{fontSize:12.5,color:'rgba(233,228,210,.72)',marginTop:3}},'Retiros de '+MESES[mm-1]+' '+y+' · el pago entra al Archivo de Pago y el cobro al recibo de cada cliente')),
      h(Btn,{dark:true,onClick:function(){cambiarMes(-1);}},'‹ Mes anterior'),
      h('div',{style:{fontWeight:900,fontSize:14,minWidth:120,textAlign:'center',textTransform:'uppercase',letterSpacing:1,color:ORO}},MESES[mm-1]+' '+y),
      h(Btn,{dark:true,onClick:function(){cambiarMes(1);}},'Mes siguiente ›'),
      h(Btn,{prim:true,onClick:exportar},'Descargar Excel')),
    h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginTop:12}},
      kpi('Retiros del mes',nf(rows.length),nf(totPiezas)+' piezas'),
      kpi('Pago a mensajeros',$$(totPago),'por retiro + montos fijos',ORO),
      kpi('Cobro a clientes',$$(totCobro),Object.keys(porC).reduce(function(a,k){return a+porC[k].n;},0)+' retiros con menos de '+cfg.min_piezas+' piezas','#7fd6a4'),
      kpi('Marcado a pago',$$(marcadoPago),elegMes.filter(function(r){return r.a_pago;}).length+' de '+elegMes.length+' retiros sin pagar','#ffb86b')),
    h('div',{style:{display:'flex',gap:4,marginTop:12,padding:4,borderRadius:11,background:'rgba(0,0,0,.25)',width:'fit-content',flexWrap:'wrap'}},[['dias','Días del mes'],['resumen','Resumen del mes'],['clientes','Clientes de retiro'],['tarifas','Pago por mensajero']].map(function(t){var on=vista===t[0];
      return h('button',{key:t[0],type:'button',onClick:function(){setVista(t[0]);},style:{padding:'7px 13px',border:'none',borderRadius:8,background:on?'linear-gradient(135deg,#f6dd8a,#c9a242)':'transparent',color:on?'#14181d':'rgba(233,228,210,.78)',fontWeight:900,fontSize:12,cursor:'pointer',fontFamily:'inherit'}},t[1]);})));
  var listas=h(R.Fragment,null,h('datalist',{id:'ret-clientes'},dir.map(function(x){return h('option',{key:x.cliente,value:x.cliente});}).concat(clis.filter(function(c){return !D[norm(c)];}).map(function(c){return h('option',{key:'c'+c,value:c});}))),
    h('datalist',{id:'ret-mensajeros'},mens.concat(tars.map(function(t){return norm(t.mensajero);}).filter(function(m){return mens.indexOf(m)<0;})).map(function(m){return h('option',{key:m,value:m});})));
  var cuerpo=vista==='dias'?vistaDias():vista==='resumen'?vistaResumen():vista==='clientes'?vistaClientes():vistaTarifas();
  return h('div',{style:{padding:'4px 20px 30px'}},head,listas,cuerpo);

  function vistaDias(){var t=q.trim().toUpperCase();
    return h('div',null,
      h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginBottom:12}},
        h('input',{value:q,onChange:function(e){setQ(e.target.value);},placeholder:'Buscar cliente o mensajero',style:{padding:'8px 12px',borderRadius:9,border:'1px solid '+BD,minWidth:220,fontFamily:'inherit'}}),
        (hoy>=desde&&hoy<=hasta)?h(Btn,{onClick:function(){var el=document.getElementById('ret-'+hoy);if(el)el.scrollIntoView({behavior:'smooth',block:'start'});}},'Ir a hoy'):null,
        elegMes.length?h(Btn,{prim:!mesTodo,onClick:function(){marcarPago(elegMes,!mesTodo);},title:'Marca todos los retiros sin pagar de '+MESES[mm-1]+' para que entren al Archivo de Pago'},mesTodo?'Quitar el mes completo del pago':'Marcar mes completo a pago'):null,
        h('label',{style:{display:'flex',alignItems:'center',gap:6,fontSize:12,fontWeight:700,color:'#5c5f4e'}},h('input',{type:'checkbox',checked:soloCon,onChange:function(e){setSoloCon(e.target.checked);}}),'Solo días con retiros'),
        h('span',{style:{marginLeft:'auto',fontSize:11.5,color:'#7a7d6a'}},'"A pago" (mes, día o línea) = entra al próximo pago en el Archivo de Pago · Cobro = '+$$(cfg.tarifa_minima)+' si tiene menos de '+cfg.min_piezas+' piezas')),
      listaF.map(function(f){return h(R.Fragment,{key:f},Dia(f,t));}));}
  function Dia(f,filtro){var d=new Date(f+'T12:00:00');var L=rows.filter(function(r){return r.fecha===f&&(!filtro||(norm(r.cliente)+' '+norm(r.mensajero)).indexOf(filtro)>=0);});
    if((filtro||soloCon)&&!L.length)return null;
    var pz=L.reduce(function(a,r){return a+(+r.piezas||0)+(+r.piezas_t2||0);},0),cb=L.reduce(function(a,r){return a+(+r.cobro||0);},0),pg=L.reduce(function(a,r){return a+(+r.pago_mensajero||0);},0);
    return h('div',{id:'ret-'+f,style:{background:'#fff',border:'1px solid '+BD,borderRadius:14,marginBottom:14,overflow:'hidden',boxShadow:'0 8px 24px -18px rgba(43,46,32,.4)'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',padding:'9px 14px',background:CREMA,borderBottom:'2px solid '+ORO}},
        h('div',{style:{fontWeight:900,fontSize:14.5,textTransform:'uppercase',letterSpacing:.5,color:OSC}},DIAS[d.getDay()]+' '+dmy(f)),
        f===hoy?h('span',{style:{fontSize:10.5,fontWeight:900,color:'#1a6b3a',background:'#e3f3e8',borderRadius:20,padding:'2px 9px'}},'HOY'):null,
        h('span',{style:{fontSize:11.5,color:'#7a7d6a',fontWeight:700}},L.length+' retiros · '+nf(pz)+' piezas'),
        diaPagoChk(L),
        h('span',{style:{marginLeft:'auto',fontSize:12,fontWeight:800,fontFamily:MONO,color:'#1a6b3a'}},'Cobro '+$$(cb)),h('span',{style:{fontSize:12,fontWeight:800,fontFamily:MONO,color:'#7a5500'}},'Pago '+$$(pg))),
      h('div',{style:{overflowX:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%',minWidth:980}},
        h('thead',null,h('tr',null,['N°','Cliente','Retiros confirmados','Mensajero','Confirmado','Piezas turno 1','Piezas turno 2','Cobro cliente','Pago mensajero','A pago',''].map(function(x,i){return h('th',{key:i,style:Object.assign({},th,{textAlign:(i===4||i===9)?'center':(i>=5&&i<=8)?'right':'left'})},x);}))),
        h('tbody',null,L.map(function(r,i){var sinCli=!clis.some(function(c){return norm(c)===norm(r.cliente);});
          return h('tr',{key:r.id,style:{background:'#fff'}},h('td',{style:Object.assign({},td,{color:'#9a9d8a',width:24})},i+1),
            h('td',{style:Object.assign({},td,{minWidth:170})},h('input',{list:'ret-clientes',defaultValue:r.cliente,title:sinCli?'No coincide con un cliente del sistema: no se cobra':'',onBlur:function(e){var v=e.target.value.trim();if(v&&v!==r.cliente)guardar(r,{cliente:(clis.find(function(c){return norm(c)===norm(v);}))||v.toUpperCase()});},style:Object.assign({},inp,{fontWeight:800,color:sinCli?'#9a6a00':OSC})})),
            h('td',{style:Object.assign({},td,{minWidth:180})},h('input',{defaultValue:r.direccion||'',onBlur:function(e){if(e.target.value!==(r.direccion||''))guardar(r,{direccion:e.target.value});},style:inp})),
            h('td',{style:Object.assign({},td,{minWidth:160})},h('input',{list:'ret-mensajeros',defaultValue:r.mensajero||'',placeholder:'Falta mensajero',onBlur:function(e){var v=norm(e.target.value);if(v!==norm(r.mensajero))guardar(r,{mensajero:v});},style:Object.assign({},inp,{fontWeight:700},norm(r.mensajero)?null:{border:'1px solid #d9a441',background:'#fff6e0'})})),
            h(Chk,{v:r.confirmado,on:function(v){guardar(r,{confirmado:v});}}),
            h('td',{style:Object.assign({},td,{width:80})},h('input',{type:'number',min:0,key:'p'+r.id+'-'+r.piezas,defaultValue:r.piezas==null?'':r.piezas,title:r.piezas_auto?'Llenado solo con los paquetes ingresados de este cliente ese día. Si lo cambias a mano queda fijo.':'',onBlur:function(e){var v=e.target.value===''?null:Math.max(0,+e.target.value||0);if(v!==r.piezas)guardar(r,{piezas:v});},style:Object.assign({},inp,{textAlign:'right',fontFamily:MONO,color:r.piezas_auto?'#1f6fa8':undefined})})),
            h('td',{style:Object.assign({},td,{width:80})},h('input',{type:'number',min:0,defaultValue:r.piezas_t2==null?'':r.piezas_t2,onBlur:function(e){var v=e.target.value===''?null:Math.max(0,+e.target.value||0);if(v!==r.piezas_t2)guardar(r,{piezas_t2:v});},style:Object.assign({},inp,{textAlign:'right',fontFamily:MONO})})),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:700,color:+r.cobro?'#1a6b3a':'#c4c7b4'})},+r.cobro?nf(r.cobro):'—'),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:700,color:+r.pago_mensajero?'#7a5500':'#c4c7b4'})},+r.pago_mensajero?nf(r.pago_mensajero):'—'),
            h('td',{style:Object.assign({},td,{textAlign:'center',width:90})},h('input',{type:'checkbox',checked:!!(r.a_pago||r.pago_semana),disabled:!!r.pago_semana,title:r.pago_semana?'Ya pagado en el Archivo de Pago':'Entra al próximo pago del mensajero',onChange:function(e){marcarPago([r],e.target.checked);}}),r.pago_semana?h('div',{style:{fontSize:9.5,color:'#7a7d6a'}},'Pagado sem '+r.pago_semana.slice(8,10)+'-'+r.pago_semana.slice(5,7)):null),
            h('td',{style:Object.assign({},td,{width:22})},h('button',{type:'button',title:'Eliminar',onClick:function(){borrar(r);},style:{border:'none',background:'none',color:'#c4c7b4',cursor:'pointer',fontWeight:900}},'×')));}),
          filtro?null:h(NuevaFila,{fecha:f,n:L.length+1,dir:D,agregar:agregar,toast:toast}),
          L.length?h('tr',null,h('td',{colSpan:5,style:Object.assign({},td,{fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO})},'TOTAL · '+L.length+' retiros'),
            h('td',{colSpan:2,style:Object.assign({},td,{textAlign:'center',fontFamily:MONO,fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO})},nf(pz)+' piezas'),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO})},nf(cb)),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO})},nf(pg)),h('td',{colSpan:2,style:Object.assign({},td,{background:CREMA,borderTop:'2px solid '+ORO,textAlign:'center',fontSize:11,fontWeight:800,color:'#7a5500'})},L.filter(function(r){return r.a_pago||r.pago_semana;}).length+' de '+L.length+' a pago')):null))));}

  function vistaResumen(){var ks=Object.keys(porM).sort(),kc=Object.keys(porC).sort();
    var caja=function(tit,heads,body,foot){return h('div',{style:{background:'#fff',border:'1px solid '+BD,borderRadius:14,overflow:'hidden',flex:'1 1 460px',minWidth:0}},
      h('div',{style:{padding:'9px 12px',fontWeight:900,fontSize:12,letterSpacing:1,color:'#7a5500',background:CREMA,borderBottom:'2px solid '+ORO}},tit),
      h('table',{style:{borderCollapse:'collapse',width:'100%'}},h('thead',null,h('tr',null,heads.map(function(x,i){return h('th',{key:i,style:Object.assign({},th,{textAlign:i?'right':'left'})},x);}))),h('tbody',null,body,foot)));};
    var tf=function(cells){return h('tr',null,cells.map(function(c,i){return h('td',{key:i,style:Object.assign({},td,{fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO,textAlign:i?'right':'left',fontFamily:i?MONO:'inherit'})},c);}));};
    return h('div',{style:{display:'flex',gap:14,flexWrap:'wrap',alignItems:'flex-start'}},
      caja('CONTROL PAGOS DE RETIRO A MENSAJEROS · '+MESES[mm-1].toUpperCase(),['Mensajero','Total retiros','Tarifa','Total a pagar'],ks.map(function(k){var o=porM[k];return h('tr',{key:k},h('td',{style:Object.assign({},td,{fontWeight:800})},k),h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO})},nf(o.n)),
          h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,color:'#7a7d6a'})},o.fijo?(o.fijoPag?'Fijo · ya pagado':'Fijo mensual'):$$(o.tarifa)),h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:800})},$$(o.total)));}),
        tf(['TOTAL',nf(ks.reduce(function(a,k){return a+porM[k].n;},0)),'',$$(totPago)])),
      caja('COBRO DE RETIROS A CLIENTES (MENOS DE '+cfg.min_piezas+' PIEZAS) · '+MESES[mm-1].toUpperCase(),['Cliente','Total retiros','Valor','Total a cobrar'],kc.map(function(k){var o=porC[k];return h('tr',{key:k},h('td',{style:Object.assign({},td,{fontWeight:800})},k),h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO})},nf(o.n)),
          h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,color:'#7a7d6a'})},$$(cfg.tarifa_minima)),h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:800})},$$(o.total)));}),
        tf(['TOTAL',nf(kc.reduce(function(a,k){return a+porC[k].n;},0)),'',$$(totCobro)])),
      h('div',{style:{flexBasis:'100%',fontSize:11.5,color:'#7a7d6a'}},'El pago de los retiros marcados "A pago" se suma en el Archivo de Pago de la semana que estés pagando. Los montos fijos (ej. Guillermo) se cargan desde el aviso "Retiros sin pagar" del Archivo de Pago en la última semana del mes; si dicen "ya pagado" no aparecen ahí. El cobro sale en el recibo de cobro de cada cliente.'));}

  function vistaClientes(){function upd(x,c){setDir(dir.map(function(d){return d.cliente===x.cliente?Object.assign({},d,c):d;}));db.from('retiros_clientes').update(c).eq('cliente',x.cliente).then(function(r){if(r.error)toast('No se guardó: '+r.error.message);});}
    var _n='';function add(){var n=window.__retNuevoCli;n=norm(n);if(!n){toast('Escribe el nombre del cliente');return;}db.from('retiros_clientes').insert({cliente:(clis.find(function(c){return norm(c)===n;}))||n,orden:dir.length+1,tipo:'Se confirma'}).select().single().then(function(r){if(r.error)toast('No se agregó: '+r.error.message);else setDir(dir.concat([r.data]));});}
    var tx=function(x,k,w,list){return h('td',{style:Object.assign({},td,{minWidth:w||100})},h('input',{list:list,defaultValue:x[k]||'',onBlur:function(e){var v=e.target.value.trim();if(k==='mensajero')v=norm(v);if(v!==(x[k]||''))upd(x,(function(){var o={};o[k]=v||null;return o;})());},style:inp}));};
    return h('div',{style:{background:'#fff',border:'1px solid '+BD,borderRadius:14,overflow:'hidden'}},
      h('div',{style:{overflowX:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%',minWidth:1100}},h('thead',null,h('tr',null,['Cliente','Retiro activo','Dirección','Comuna','Mensajero a cargo','Suplente','Canal cliente','Tipo de retiro','Orden'].map(function(x,i){return h('th',{key:i,style:th},x);}))),
        h('tbody',null,dir.map(function(x){var sinCli=!clis.some(function(c){return norm(c)===norm(x.cliente);});return h('tr',{key:x.cliente,style:{opacity:x.activo===false?.6:1}},
          h('td',{style:Object.assign({},td,{fontWeight:800,whiteSpace:'nowrap',color:sinCli?'#9a6a00':OSC}),title:sinCli?'No coincide con un cliente del sistema: sus retiros no se cobran':''},x.cliente),
          h('td',{style:Object.assign({},td,{textAlign:'center'})},h('input',{type:'checkbox',checked:x.activo!==false,onChange:function(e){upd(x,{activo:e.target.checked});}})),
          tx(x,'direccion',200),tx(x,'comuna',110),tx(x,'mensajero',160,'ret-mensajeros'),tx(x,'suplente',130),tx(x,'canal',90),
          h('td',{style:Object.assign({},td,{minWidth:130})},h('select',{value:x.tipo||'',onChange:function(e){upd(x,{tipo:e.target.value||null});},style:inp},h('option',{value:''},'—'),TIPOS.map(function(t){return h('option',{key:t,value:t},t);}))),
          h('td',{style:Object.assign({},td,{width:70})},h('input',{type:'number',defaultValue:x.orden,onBlur:function(e){var v=+e.target.value||0;if(v!==+x.orden)upd(x,{orden:v});},style:Object.assign({},inp,{textAlign:'right'})})));})))),
      h('div',{style:{padding:10,display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}},h('input',{list:'ret-clientes',placeholder:'Nuevo cliente de retiro',onChange:function(e){window.__retNuevoCli=e.target.value;},style:{padding:'7px 10px',borderRadius:9,border:'1px solid '+BD,minWidth:240,fontFamily:'inherit'}}),h(Btn,{prim:true,onClick:add},'Agregar cliente'),
        h('span',{style:{fontSize:11.5,color:'#7a7d6a'}},'Al escribir un cliente en un día, se completa sola su dirección; el mensajero lo elige quien lo anota. Nombre en ámbar = no coincide con un cliente del sistema (no se cobra).')));}

  // 31-12-2026: una sola tabla por mes: valor por retiro, retiros fijos y total. "Solo este mes" = lo escrito vale para el mes en pantalla y después vuelve lo normal.
  function vistaTarifas(){
    function guardarT(x,c){var nueva=!T[x.mensajero];var n=Object.assign({mensajero:x.mensajero,tarifa:1000,fijo_mensual:0,acuerdos:{},nota:null},x,c);
      setTars(nueva?tars.concat([n]):tars.map(function(t){return norm(t.mensajero)===x.mensajero?Object.assign({},t,c):t;}));
      var q=nueva?db.from('retiros_tarifas').insert({mensajero:n.mensajero,tarifa:n.tarifa,fijo_mensual:n.fijo_mensual,acuerdos:n.acuerdos||{},nota:n.nota}):db.from('retiros_tarifas').update(c).eq('mensajero',T[x.mensajero].mensajero);
      return q.then(function(r){if(r.error){toast('No se guardó: '+r.error.message);setGen(gen+1);return null;}return n;});}
    function add(){var n=norm(window.__retNuevoMen);if(!n){toast('Escribe el mensajero');return;}if(lista.some(function(x){return x.mensajero===n;})){toast(n+' ya está en la tabla');return;}guardarT({mensajero:n},{tarifa:1000});}
    var esSolo=function(x){var a=acDe(x,mes);return !!(a&&(a.tarifa!=null||+a.fijo>0));};
    var conAc=function(x,a){var A=Object.assign({},x.acuerdos||{});var o={};Object.keys(a).forEach(function(k){if(a[k]!=null&&a[k]!==false)o[k]=a[k];});if(Object.keys(o).length)A[mes]=o;else delete A[mes];return A;};
    // El cambio se aplica al tiro a los retiros del mes en pantalla que aún no se pagan, para que el total cuadre.
    function aplicarA(n){var f=fijoDe(n,mes),v=f>0?0:tarifaDe(n,mes);var ids=rows.filter(function(r){return norm(r.mensajero)===n.mensajero&&!r.pago_semana&&(+r.pago_mensajero||0)!==v;}).map(function(r){return r.id;});if(!ids.length)return;
      setRows(function(l){return l.map(function(r){return ids.indexOf(r.id)>=0?Object.assign({},r,{pago_mensajero:v}):r;});});
      db.from('retiros').update({pago_mensajero:v}).in('id',ids).then(function(r){if(r.error){toast('No se actualizaron los retiros: '+r.error.message);setGen(gen+1);}else toast(ids.length+(ids.length===1?' retiro':' retiros')+' de '+n.mensajero+' en '+MESES[mm-1]+(f>0?': van dentro del fijo':' a '+$$(v)));});}
    function poner(x,k,v){var c;if(esSolo(x)){var a=Object.assign({},acDe(x,mes));if(k==='fijo'){a.fijo=v>0?v:null;if(!(v>0)&&a.tarifa==null)a.tarifa=+x.tarifa||0;}else a.tarifa=v;c={acuerdos:conAc(x,a)};}else c=k==='fijo'?{fijo_mensual:v}:{tarifa:v};
      guardarT(x,c).then(function(n){if(n)aplicarA(n);});}
    function solo(x,on){var a=acDe(x,mes)||{};if(on){var f=fijoDe(x,mes);guardarT(x,{acuerdos:conAc(x,{tarifa:tarifaDe(x,mes),fijo:f>0?f:null,pagado:a.pagado})});}
      else guardarT(x,{tarifa:tarifaDe(x,mes),fijo_mensual:fijoDe(x,mes),acuerdos:conAc(x,{pagado:a.pagado})});}
    function pagadoF(x,on){guardarT(x,{acuerdos:conAc(x,Object.assign({},acDe(x,mes)||{},{pagado:on||null}))});}
    var lista=tars.map(function(t){return Object.assign({},t,{mensajero:norm(t.mensajero)});});Object.keys(porM).forEach(function(k){if(k!=='(SIN MENSAJERO)'&&!T[k])lista.push({mensajero:k,tarifa:1000,fijo_mensual:0,acuerdos:{}});});
    lista.sort(function(a,b){return a.mensajero.localeCompare(b.mensajero);});
    var num=function(x,k,v,w,nor){return h('td',{style:Object.assign({},td,{width:w,textAlign:'right'})},h('input',{type:'number',min:0,key:x.mensajero+k+mes+v,placeholder:'—',defaultValue:k==='fijo'&&!v?'':v,'aria-label':(k==='fijo'?'Retiros fijos de ':'Valor por retiro de ')+x.mensajero,onBlur:function(e){var z=Math.max(0,+e.target.value||0);if(z!==v)poner(x,k,z);},style:Object.assign({},inp,{textAlign:'right',fontFamily:MONO})}),
      esSolo(x)&&nor!==v?h('div',{style:{fontSize:10.5,color:'#7a7d6a',marginTop:2}},'normal '+(nor?$$(nor):'sin fijo')):null);};
    var tot=0,nT=0,fT=0;lista.forEach(function(x){var o=porM[x.mensajero];if(!o)return;tot+=o.total;nT+=o.n;fT+=o.fijo||0;});
    var tfd=function(v,i){return h('td',{key:i,style:Object.assign({},td,{fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO,textAlign:i?'right':'left',fontFamily:i?MONO:'inherit',fontSize:i===4?15:undefined})},v);};
    return h('div',{style:{background:'#fff',border:'1px solid '+BD,borderRadius:14,overflow:'hidden',maxWidth:1120}},
      h('div',{style:{padding:'9px 12px',fontWeight:900,fontSize:12,letterSpacing:1,color:'#7a5500',background:CREMA}},'PAGO DE RETIROS · '+MESES[mm-1].toUpperCase()+' '+y),
      h('div',{style:{overflowX:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%',minWidth:900}},h('thead',null,h('tr',null,['Mensajero','Retiros','Valor por retiro','Retiros fijos','Total','Fijo pagado','Solo este mes','Nota'].map(function(t,i){return h('th',{key:i,style:Object.assign({},th,{textAlign:i>=1&&i<=4?'right':i===5||i===6?'center':'left'})},t);}))),
        h('tbody',null,lista.map(function(x){var o=porM[x.mensajero]||{n:0,total:0},f=fijoDe(x,mes),pag=!!(f&&(acDe(x,mes)||{}).pagado);return h('tr',{key:x.mensajero},h('td',{style:Object.assign({},td,{fontWeight:800,whiteSpace:'nowrap'})},x.mensajero),
          h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,width:70})},o.n||'—'),
          num(x,'tarifa',tarifaDe(x,mes),130,+x.tarifa||0),num(x,'fijo',f,140,+x.fijo_mensual||0),
          h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:900,width:120,color:o.total?OSC:'#c4c7b4'})},o.total?$$(o.total):'—'),
          h('td',{style:Object.assign({},td,{textAlign:'center',width:90})},f?h('input',{type:'checkbox',checked:pag,'aria-label':'Fijo pagado a '+x.mensajero,title:'Ya se le pagó el fijo de '+MESES[mm-1]+': no aparece por pagar en el Archivo de Pago',onChange:function(e){pagadoF(x,e.target.checked);}}):null),
          h('td',{style:Object.assign({},td,{textAlign:'center',width:90})},h('input',{type:'checkbox',checked:esSolo(x),'aria-label':'Solo este mes, '+x.mensajero,title:'Marcado: estos valores valen solo en '+MESES[mm-1]+'. Sin marcar: siguen los meses que vienen',onChange:function(e){solo(x,e.target.checked);}})),
          h('td',{style:td},h('input',{key:x.nota||'',defaultValue:x.nota||'',onBlur:function(e){if(e.target.value!==(x.nota||''))guardarT(x,{nota:e.target.value});},style:inp})));}),
          h('tr',null,['TOTAL',nf(nT),'',fT?$$(fT):'—',$$(tot),'','',''].map(tfd))))),
      h('div',{style:{padding:10,display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}},h('input',{list:'ret-mensajeros',placeholder:'Mensajero',onChange:function(e){window.__retNuevoMen=e.target.value;},style:{padding:'7px 10px',borderRadius:9,border:'1px solid '+BD,minWidth:220,fontFamily:'inherit'}}),h(Btn,{prim:true,onClick:add},'Agregar mensajero'),
        h('span',{style:{fontSize:11.5,color:'#7a7d6a',flexBasis:'100%'}},'Retiros fijos = se le paga ese monto en el mes y no por retiro. Al cambiar un valor se actualizan los retiros de '+MESES[mm-1]+' que aún no se pagan. "Solo este mes" = el próximo mes vuelve a su valor normal.')));}

  function exportar(){if(!window.XLSX){toast('El lector de Excel aún no carga');return;}var X=window.XLSX,wb=X.utils.book_new();
    var a=[['Fecha','Cliente','Retiros confirmados','Mensajero','Confirmado','Piezas TURNO 1','Piezas TURNO 2','Cobro a Cliente','Pago Mensajero','A pago']];
    rows.forEach(function(r){a.push([dmy(r.fecha),r.cliente,r.direccion||'',r.mensajero||'',r.confirmado?'SÍ':'NO',r.piezas==null?'':+r.piezas,r.piezas_t2==null?'':+r.piezas_t2,+r.cobro||'',+r.pago_mensajero||'',r.pago_semana?'Pagado sem '+dmy(r.pago_semana):(r.a_pago?'SÍ':'NO')]);});
    var ws=X.utils.aoa_to_sheet(a);ws['!cols']=[{wch:11},{wch:22},{wch:30},{wch:22},{wch:10},{wch:13},{wch:13},{wch:9},{wch:10},{wch:10},{wch:13},{wch:13}];X.utils.book_append_sheet(wb,ws,MESES[mm-1].toUpperCase());
    var p=[['CONTROL PAGOS DE RETIRO A MENSAJEROS'],['MES','MENSAJEROS','TOTAL RETIROS','TARIFA','TOTAL A PAGAR']];Object.keys(porM).sort().forEach(function(k){var o=porM[k];p.push([MESES[mm-1].toUpperCase(),k,o.n,o.fijo?'FIJO':o.tarifa,o.total]);});p.push(['','','','TOTAL',totPago]);
    p.push([]);p.push(['COBRO A CLIENTES (MENOS DE '+cfg.min_piezas+' PIEZAS)']);p.push(['MES','CLIENTES','TOTAL RETIROS','VALOR','TOTAL A PAGAR']);Object.keys(porC).sort().forEach(function(k){var o=porC[k];p.push([MESES[mm-1].toUpperCase(),k,o.n,cfg.tarifa_minima,o.total]);});p.push(['','','','TOTAL',totCobro]);
    X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(p),'PLANILLA RETIROS');
    var c=[['Cliente','Retiro activo','Dirección','Comuna','Mensajero a cargo','Suplente','Canal cliente','Tipo de retiro']];dir.forEach(function(x){c.push([x.cliente,x.activo!==false?'SÍ':'NO',x.direccion||'',x.comuna||'',x.mensajero||'',x.suplente||'',x.canal||'',x.tipo||'']);});
    X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(c),'CLIENTES DE RETIRO');
    X.writeFile(wb,'Planilla_retiros_'+MESES[mm-1]+'_'+y+'.xlsx');}
}
window.ControlRetiros=ControlRetiros;
})();
