// Control de consumos (09-12-2026) -- el "CONTROL PASTELITOS" del Drive dentro del sistema, igual:
//   cada día del mes tiene dos bloques, PASTELITOS y BEBIDAS, con N° | NOMBRE | PRODUCTO | CANT. | MONTO | DESC. SEMANA | ESTADO.
//   MONTO = CANT. × precio del producto (LISTAS → "Productos y precios"). ESTADO: PENDIENTE / PAGADO.
//   Al pie de cada bloque: TOTAL y "N pendiente(s)"; en pastelitos, el pago al proveedor del día (PAGADO AIXA / POR PAGAR).
// Todo queda en consumos_mensajeros (bloque, estado, desc_semana) y entra solo al Archivo de Pago:
//   el consumo que se descuenta = lo marcado "A descuento" (check por día o por línea) que siga pendiente + lo ya descontado en esa semana (desc_semana).
//   (09-12-2026: el corte no es por fecha; Luis elige qué días van a descuento.) Se muestra el mes completo, todos los días.
//   Al marcar Pagado al mensajero en el Archivo de Pago, sus consumos pendientes pasan a PAGADO con DESC. SEMANA = esa semana.
(function(){
if(window.ControlConsumos)return;
var R=React,h=R.createElement,useState=R.useState,useEffect=R.useEffect,useMemo=R.useMemo;
var db=(window.__app&&window.__app.db)||window.db;
function hoyCL(){return new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function sumar(f,n){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return iso(d);}
function lunesDe(f){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return iso(d);}
function dm(f){return f?f.slice(8,10)+'-'+f.slice(5,7):'';}
function dmy(f){return f?f.split('-').reverse().join('-'):'';}
function norm(n){return String(n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();}
function nf(n){return Math.round(+n||0).toLocaleString('es-CL');}
function $$(n){return '$'+nf(n);}
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
var DIAS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
function semInfo(f){var l=lunesDe(f),dom=sumar(l,6);var d=new Date(dom+'T12:00:00');var p=new Date(d.getFullYear(),d.getMonth(),1);p.setDate(1+((7-p.getDay())%7));var n=Math.round((d-p)/(7*864e5))+1;return{lunes:l,dom:dom,num:n,mes:MESES[d.getMonth()]};}
var ORO='#C8A84B',OSC='#2b2e20',BD='#ecdfb8',CREMA='#FBF6E6',MONO='JetBrains Mono, Consolas, monospace';
var th={background:OSC,color:'#e9e4d2',fontSize:10,fontWeight:800,letterSpacing:.8,textTransform:'uppercase',padding:'7px 8px',textAlign:'left',whiteSpace:'nowrap'};
var td={padding:'4px 6px',borderBottom:'1px solid #f2ead2',fontSize:12.5,verticalAlign:'middle'};
var inp={width:'100%',boxSizing:'border-box',border:'1px solid transparent',background:'transparent',padding:'5px 6px',font:'inherit',fontSize:12.5,borderRadius:6,outline:'none'};
function Btn(p){return h('button',{type:'button',onClick:p.onClick,disabled:p.disabled,title:p.title,style:Object.assign({padding:'7px 13px',borderRadius:9,border:'1px solid '+(p.prim?ORO:'rgba(43,46,32,.18)'),background:p.prim?'linear-gradient(135deg,#e4c976,#C8A84B)':p.dark?'rgba(255,255,255,.08)':'#fff',color:p.dark?'#fff':OSC,fontWeight:800,fontSize:12,cursor:p.disabled?'default':'pointer',fontFamily:'inherit',opacity:p.disabled?.5:1},p.style||{})},p.children);}

function Bloque(p){var agregar=p.api.agregar,guardar=p.api.guardar,borrar=p.api.borrar,marcarDia=p.api.marcarDia,proveedor=p.api.proveedor,precio=p.precio;var _nf=useState({nombre:'',producto:'',cantidad:1}),nf_=_nf[0],setNf=_nf[1];
    var pr=p.pr;var tot=p.lista.reduce(function(a,r){return a+(+r.monto||0);},0),pend=p.lista.filter(function(r){return r.estado==='pendiente';}).length;
    function add(){agregar(p.fecha,p.bloque,{nombre:nf_.nombre,producto:nf_.producto||(pr[0]&&pr.length===1?pr[0].nombre:''),cantidad:nf_.cantidad}).then(function(ok){if(ok)setNf({nombre:'',producto:nf_.producto,cantidad:1});});}
    return h('div',{style:{borderRight:'1px solid #f2ead2',minWidth:0}},
      h('div',{style:{padding:'7px 12px',fontSize:11,fontWeight:900,letterSpacing:1.2,color:'#7a5500',background:'#FCF9EF',display:'flex',alignItems:'center',gap:8}},p.titulo,
        p.lista.length?h('span',{style:{marginLeft:'auto',display:'flex',gap:6}},h('button',{type:'button',onClick:function(){marcarDia(p.fecha,p.bloque,'pagado');},style:{border:'1px solid #cfe7d6',background:'#f1f8f2',color:'#1a6b3a',borderRadius:6,fontSize:10,fontWeight:800,padding:'2px 7px',cursor:'pointer'}},'Todo pagado'),h('button',{type:'button',onClick:function(){marcarDia(p.fecha,p.bloque,'pendiente');},style:{border:'1px solid #f0caca',background:'#fbeeee',color:'#b03030',borderRadius:6,fontSize:10,fontWeight:800,padding:'2px 7px',cursor:'pointer'}},'Todo pendiente')):null),
      h('div',{style:{overflowX:'auto'}},h('table',{style:{borderCollapse:'collapse',width:'100%'}},
        h('thead',null,h('tr',null,['N°','Nombre','Producto','Cant.','Monto ($)','Desc.','Desc. semana','Estado',''].map(function(x,i){return h('th',{key:i,style:Object.assign({},th,{textAlign:i===3||i===4?'right':'left'})},x);}))),
        h('tbody',null,p.lista.map(function(r,i){var pend=r.estado==='pendiente';
          return h('tr',{key:r.id},h('td',{style:Object.assign({},td,{color:'#9a9d8a',width:26})},i+1),
            h('td',{style:Object.assign({},td,{minWidth:170})},h('input',{list:'cons-nombres',defaultValue:r.mensajero_nombre,onBlur:function(e){var v=norm(e.target.value);if(v&&v!==r.mensajero_nombre)guardar(r,{mensajero_nombre:v});},style:Object.assign({},inp,{fontWeight:700})})),
            h('td',{style:Object.assign({},td,{minWidth:120})},h('select',{value:r.producto||'',onChange:function(e){guardar(r,{producto:e.target.value});},style:inp},(pr.some(function(x){return x.nombre===r.producto;})?[]:[h('option',{key:'_',value:r.producto||''},r.producto||'')]).concat(pr.map(function(x){return h('option',{key:x.nombre,value:x.nombre},x.nombre);})))),
            h('td',{style:Object.assign({},td,{width:56})},h('input',{type:'number',min:1,defaultValue:r.cantidad,onBlur:function(e){var v=Math.max(1,+e.target.value||1);if(v!==+r.cantidad)guardar(r,{cantidad:v});},style:Object.assign({},inp,{textAlign:'right'})})),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:700})},nf(r.monto)),
            h('td',{style:Object.assign({},td,{width:40,textAlign:'center'})},h('input',{type:'checkbox',checked:!!(r.a_descuento||r.desc_semana),disabled:!!r.desc_semana,title:r.desc_semana?'Ya descontado en el pago':'Va a descuento en el próximo pago',onChange:function(e){p.api.marcarDesc([r],e.target.checked);}})),
            h('td',{style:Object.assign({},td,{fontSize:11,color:'#7a7d6a',whiteSpace:'nowrap'})},r.desc_semana?'Sem '+dm(r.desc_semana)+' al '+dm(sumar(r.desc_semana,6)):'—'),
            h('td',{style:Object.assign({},td,{minWidth:112})},h('select',{value:r.estado,onChange:function(e){guardar(r,{estado:e.target.value});},style:Object.assign({},inp,{fontWeight:900,fontSize:11,color:pend?'#b03030':'#1a6b3a',background:pend?'#fbe6e6':'#e3f3e8',borderRadius:20,padding:'4px 8px'})},h('option',{value:'pendiente'},'PENDIENTE'),h('option',{value:'pagado'},'PAGADO'))),
            h('td',{style:Object.assign({},td,{width:22})},h('button',{type:'button',title:'Eliminar',onClick:function(){borrar(r);},style:{border:'none',background:'none',color:'#c4c7b4',cursor:'pointer',fontWeight:900}},'×')));}),
          h('tr',null,h('td',{style:Object.assign({},td,{color:'#c4c7b4'})},p.lista.length+1),
            h('td',{style:td},h('input',{list:'cons-nombres',value:nf_.nombre,placeholder:'Nombre',onChange:function(e){setNf(Object.assign({},nf_,{nombre:e.target.value}));},onKeyDown:function(e){if(e.key==='Enter')add();},style:Object.assign({},inp,{border:'1px dashed #e4d494'})})),
            h('td',{style:td},h('select',{value:nf_.producto,onChange:function(e){if(e.target.value==='__nuevo'){p.api.irProductos();return;}setNf(Object.assign({},nf_,{producto:e.target.value}));},style:Object.assign({},inp,{border:'1px dashed #e4d494'})},h('option',{value:''},'Producto'),pr.map(function(x){return h('option',{key:x.nombre,value:x.nombre},x.nombre+' ($'+nf(x.precio)+')');}),h('option',{value:'__nuevo'},'+ Agregar o editar productos…'))),
            h('td',{style:td},h('input',{type:'number',min:1,value:nf_.cantidad,onChange:function(e){setNf(Object.assign({},nf_,{cantidad:e.target.value}));},onKeyDown:function(e){if(e.key==='Enter')add();},style:Object.assign({},inp,{textAlign:'right',border:'1px dashed #e4d494'})})),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,color:'#9a9d8a'})},nf((+nf_.cantidad||0)*(precio[nf_.producto]||0))),
            h('td',{colSpan:4,style:td},h(Btn,{prim:true,onClick:add,style:{padding:'4px 10px',fontSize:11}},'Agregar'))),
          h('tr',null,h('td',{colSpan:4,style:Object.assign({},td,{fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO})},'TOTAL'),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO})},nf(tot)),
            h('td',{colSpan:4,style:Object.assign({},td,{background:CREMA,borderTop:'2px solid '+ORO,fontSize:11.5,fontWeight:800,color:pend?'#b03030':'#1a6b3a'})},pend+' pendiente(s)',
              p.prov!=null?h('select',{value:p.prov?'si':'no',onChange:function(e){proveedor(p.fecha,e.target.value==='si');},title:'Pago al proveedor de este día',style:{marginLeft:8,fontSize:10.5,fontWeight:900,borderRadius:20,padding:'3px 8px',border:'1px solid '+(p.prov?'#cfe7d6':'#f0d9a6'),background:p.prov?'#e3f3e8':'#fff6df',color:p.prov?'#1a6b3a':'#9a6a00',fontFamily:'inherit'}},h('option',{value:'si'},'PAGADO AIXA'),h('option',{value:'no'},'POR PAGAR')):null))))));}


function ControlConsumos(props){var toast=props.toast||function(){};
  var _m=useState(function(){return hoyCL().slice(0,7);}),mes=_m[0],setMes=_m[1];
  var _r=useState(null),rows=_r[0],setRows=_r[1];var _p=useState([]),prods=_p[0],setProds=_p[1];var _bl=useState([]),bloques=_bl[0],setBloques=_bl[1];var _d=useState({}),dias=_d[0],setDias=_d[1];
  var _n=useState([]),nombres=_n[0],setNombres=_n[1];var _v=useState('dias'),vista=_v[0],setVista=_v[1];var _x=useState([]),extraDias=_x[0],setExtraDias=_x[1];
  var _s=useState(function(){return lunesDe(hoyCL());}),semRes=_s[0],setSemRes=_s[1];var _q=useState(''),q=_q[0],setQ=_q[1];var _g=useState(0),gen=_g[0],setGen=_g[1];
  var _pf=useState(null),pendFuera=_pf[0],setPendFuera=_pf[1];
  var _ad=useState(null),adm=_ad[0],setAdm=_ad[1];var _sa=useState(function(){return lunesDe(hoyCL());}),semAdm=_sa[0],setSemAdm=_sa[1];var _np=useState(''),nuevaP=_np[0],setNuevaP=_np[1];
  // Cobro a administrativos: personas marcadas como administrativo (consumos_personas); su consumo se cobra por semana (lunes a domingo) + lo pendiente de antes.
  useEffect(function(){if(vista!=='admin')return;var vivo=true;setAdm(null);var dom=sumar(semAdm,6);
    db.from('consumos_personas').select('*').then(function(rp){var per=((rp&&rp.data)||[]).filter(function(x){return x.administrativo!==false;}).map(function(x){return x.nombre;});
      if(!per.length){if(vivo)setAdm({per:[],rows:[]});return;}
      return db.from('consumos_mensajeros').select('*').in('mensajero_nombre',per).lte('fecha',dom).or('estado.eq.pendiente,and(fecha.gte.'+semAdm+',fecha.lte.'+dom+')').order('fecha',{ascending:true}).limit(3000).then(function(r){if(vivo)setAdm({per:per,rows:(r&&r.data)||[]});});})
    .catch(function(e){if(vivo){toast('No se pudo cargar: '+(e.message||e));setAdm({per:[],rows:[]});}});
    return function(){vivo=false;};},[vista,semAdm,gen]);
  var quien=((window.__app||{}).perfil||{}).nombre||'';
  var desde=mes+'-01',hasta=iso(new Date(+mes.slice(0,4),+mes.slice(5,7),0));
  useEffect(function(){var vivo=true;setRows(null);
    Promise.all([
      db.from('consumos_mensajeros').select('*').gte('fecha',desde).lte('fecha',hasta).order('fecha',{ascending:true}).order('orden',{ascending:true}).limit(5000),
      db.from('consumos_productos').select('*').order('orden',{ascending:true}),
      db.from('consumos_bloques').select('*').order('orden',{ascending:true}),
      db.from('consumos_dias').select('*').gte('fecha',desde).lte('fecha',hasta),
      db.from('mensajeros').select('nombre,activo').eq('activo',true),
      db.from('consumos_mensajeros').select('mensajero_nombre,monto,fecha').eq('estado','pendiente').lt('fecha',desde).limit(2000)
    ]).then(function(r){if(!vivo)return;if(r[0].error){toast('No se pudieron cargar los consumos: '+r[0].error.message);setRows([]);return;}
      setRows(r[0].data||[]);setProds(r[1].data||[]);setBloques((r[2].data||[]).length?r[2].data:[{clave:'pastelitos',nombre:'Pastelitos',proveedor:true},{clave:'bebidas',nombre:'Bebidas'}]);var d={};(r[3].data||[]).forEach(function(x){d[x.fecha]=x;});setDias(d);
      var ns={};(r[4].data||[]).forEach(function(m){ns[norm(m.nombre)]=1;});(r[0].data||[]).forEach(function(x){ns[norm(x.mensajero_nombre)]=1;});['LUIS DI LELLO','FERNANDO ZUÑIGA'].forEach(function(n){ns[n]=1;});setNombres(Object.keys(ns).sort());
      setPendFuera(r[5].data||[]);});
    return function(){vivo=false;};},[mes,gen]);
  var precio={};prods.forEach(function(p){precio[p.nombre]=+p.precio||0;});
  function prodsDe(b){return prods.filter(function(p){return p.activo!==false&&p.bloque===b;});}

  function guardar(x,cambios){var n=Object.assign({},x,cambios);if('producto' in cambios||'cantidad' in cambios){var pu=precio[n.producto]!=null?precio[n.producto]:(+n.precio_unitario||0);n.precio_unitario=pu;n.monto=(+n.cantidad||0)*pu;cambios.precio_unitario=pu;cambios.monto=n.monto;}
    if(cambios.estado==='pendiente'){cambios.desc_semana=null;n.desc_semana=null;}
    setRows(function(l){return l.map(function(r){return r.id===x.id?n:r;});});
    db.from('consumos_mensajeros').update(cambios).eq('id',x.id).then(function(r){if(r.error){toast('No se guardó: '+r.error.message);setGen(gen+1);}});}
  function agregar(fecha,bloque,f){var nom=norm(f.nombre);if(!nom||!f.producto){toast('Falta nombre o producto');return Promise.resolve(false);}var c=Math.max(1,+f.cantidad||1),pu=precio[f.producto]||0;var si=semInfo(fecha);
    var orden=(rows||[]).filter(function(r){return r.fecha===fecha&&r.bloque===bloque;}).reduce(function(a,r){return Math.max(a,+r.orden||0);},0)+1;
    var reg={fecha:fecha,mensajero_nombre:nom,producto:f.producto,cantidad:c,precio_unitario:pu,monto:c*pu,bloque:bloque,estado:'pendiente',orden:orden,origen:'sistema',creado_por:quien,semana:dmy(si.lunes)+' al '+dmy(si.dom)};
    return db.from('consumos_mensajeros').insert(reg).select().single().then(function(r){if(r.error){toast('No se agregó: '+r.error.message);return false;}setRows(function(l){return l.concat([r.data]);});if(nombres.indexOf(nom)<0)setNombres(nombres.concat([nom]).sort());return true;});}
  function borrar(x){setRows(function(l){return l.filter(function(r){return r.id!==x.id;});});db.from('consumos_mensajeros').delete().eq('id',x.id).then(function(r){if(r.error){toast('No se eliminó: '+r.error.message);setGen(gen+1);}});}
  function proveedor(fecha,v){setDias(function(d){var n=Object.assign({},d);n[fecha]=Object.assign({},n[fecha]||{fecha:fecha},{proveedor_pagado:v});return n;});
    db.from('consumos_dias').upsert({fecha:fecha,proveedor_pagado:v,updated_at:new Date().toISOString()},{onConflict:'fecha'}).then(function(r){if(r.error)toast('No se guardó: '+r.error.message);});}
  function marcarDesc(L,v){L=L.filter(function(r){return !r.desc_semana&&!!r.a_descuento!==v;});if(!L.length)return;var ids=L.map(function(x){return x.id;});
    setRows(function(l){return l.map(function(r){return ids.indexOf(r.id)>=0?Object.assign({},r,{a_descuento:v}):r;});});
    db.from('consumos_mensajeros').update({a_descuento:v}).in('id',ids).then(function(r){if(r.error){toast('No se guardó: '+r.error.message);setGen(gen+1);}});}
  function marcarDia(fecha,bloque,estado){var L=(rows||[]).filter(function(r){return r.fecha===fecha&&r.bloque===bloque&&r.estado!==estado;});if(!L.length)return;
    setRows(function(l){return l.map(function(r){return L.some(function(x){return x.id===r.id;})?Object.assign({},r,{estado:estado},estado==='pendiente'?{desc_semana:null}:{}):r;});});
    db.from('consumos_mensajeros').update(Object.assign({estado:estado},estado==='pendiente'?{desc_semana:null}:{})).in('id',L.map(function(x){return x.id;})).then(function(r){if(r.error){toast('No se guardó: '+r.error.message);setGen(gen+1);}});}

  var api={marcarDesc:marcarDesc,agregar:agregar,guardar:guardar,borrar:borrar,marcarDia:marcarDia,proveedor:proveedor,irProductos:function(){setVista('productos');window.scrollTo(0,0);}};
  if(!rows)return h('div',{className:'info-banner',style:{margin:20}},'Cargando consumos…');
  var hoy=hoyCL();
  var fechas={};rows.forEach(function(r){fechas[r.fecha]=1;});extraDias.forEach(function(f){if(f>=desde&&f<=hasta)fechas[f]=1;});if(hoy>=desde&&hoy<=hasta)fechas[hoy]=1;
  for(var dd=desde;dd<=hasta;dd=sumar(dd,1))fechas[dd]=1;var listaF=Object.keys(fechas).sort();
  var tMes=rows.reduce(function(a,r){return a+(+r.monto||0);},0),tPend=rows.filter(function(r){return r.estado==='pendiente';}).reduce(function(a,r){return a+(+r.monto||0);},0);
  var pendAnt=(pendFuera||[]).reduce(function(a,r){return a+(+r.monto||0);},0);
  var tProvPend=listaF.filter(function(f){return !(dias[f]&&dias[f].proveedor_pagado);}).reduce(function(a,f){return a+rows.filter(function(r){return r.fecha===f;}).reduce(function(s,r){return s+(+r.monto||0);},0);},0);
  var y=+mes.slice(0,4),mm=+mes.slice(5,7);
  function cambiarMes(n){var d=new Date(y,mm-1+n,1);setMes(iso(d).slice(0,7));}
  var kpi=function(l,v,s,col){return h('div',{style:{flex:'1 1 170px',padding:'11px 13px',borderRadius:13,background:'linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.03))',border:'1px solid rgba(255,255,255,.1)'}},
    h('div',{style:{fontSize:9.5,fontWeight:900,letterSpacing:1.3,textTransform:'uppercase',color:'rgba(233,228,210,.62)'}},l),h('div',{style:{fontFamily:MONO,fontWeight:800,fontSize:19,color:col||'#fff',marginTop:2}},v),s?h('div',{style:{fontSize:11,color:'rgba(233,228,210,.6)'}},s):null);};
  var head=h('div',{style:{borderRadius:18,padding:'16px 18px',marginBottom:14,background:'radial-gradient(120% 120% at 20% 0%,#3b402c,#1a1d13)',border:'1px solid rgba(200,168,75,.38)',color:'#fff'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
      h('div',{style:{flex:1,minWidth:240}},h('div',{style:{fontFamily:'Bebas Neue, Oswald, sans-serif',fontSize:30,letterSpacing:2,lineHeight:1}},'Control de consumos'),
        h('div',{style:{fontSize:12.5,color:'rgba(233,228,210,.72)',marginTop:3}},'Pastelitos y bebidas de '+MESES[mm-1]+' '+y+' · lo pendiente se descuenta solo en el Archivo de Pago')),
      h(Btn,{dark:true,onClick:function(){cambiarMes(-1);}},'‹ Mes anterior'),
      h('div',{style:{fontWeight:900,fontSize:14,minWidth:120,textAlign:'center',textTransform:'uppercase',letterSpacing:1,color:ORO}},MESES[mm-1]+' '+y),
      h(Btn,{dark:true,onClick:function(){cambiarMes(1);}},'Mes siguiente ›'),
      h(Btn,{prim:true,onClick:exportar},'Descargar Excel')),
    h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginTop:12}},
      kpi('Consumo del mes',$$(tMes),rows.length+' registros'),
      kpi('Pendiente de descontar',$$(tPend),rows.filter(function(r){return r.estado==='pendiente';}).length+' pendiente(s)','#ffb86b'),
      kpi('Marcado a descuento',$$(rows.filter(function(r){return r.a_descuento&&r.estado==='pendiente'&&!r.desc_semana;}).reduce(function(a,r){return a+(+r.monto||0);},0)),'entra en el próximo pago','#ff8f86'),
      kpi('Pagado / descontado',$$(tMes-tPend),'','#7fd6a4'),
      kpi('Por pagar al proveedor',$$(tProvPend),listaF.filter(function(f){return !(dias[f]&&dias[f].proveedor_pagado)&&rows.some(function(r){return r.fecha===f;});}).length+' día(s)',ORO),
      pendAnt?kpi('Pendiente de meses anteriores',$$(pendAnt),(pendFuera||[]).length+' registro(s)','#ff8f86'):null),
    h('div',{style:{display:'flex',gap:4,marginTop:12,padding:4,borderRadius:11,background:'rgba(0,0,0,.25)',width:'fit-content'}},[['dias','Días del mes'],['semana','Por mensajero'],['admin','Cobro administrativos'],['productos','Productos y precios']].map(function(t){var on=vista===t[0];
      return h('button',{key:t[0],type:'button',onClick:function(){setVista(t[0]);},style:{padding:'7px 13px',border:'none',borderRadius:8,background:on?'linear-gradient(135deg,#f6dd8a,#c9a242)':'transparent',color:on?'#14181d':'rgba(233,228,210,.78)',fontWeight:900,fontSize:12,cursor:'pointer',fontFamily:'inherit'}},t[1]);})));

  var cuerpo=vista==='dias'?vistaDias():vista==='semana'?vistaSemana():vista==='admin'?vistaAdmin():vistaProductos();
  return h('div',{style:{padding:'4px 20px 30px'}},head,
    h('datalist',{id:'cons-nombres'},nombres.map(function(n){return h('option',{key:n,value:n});})),cuerpo);

  // ── DÍAS: igual a la hoja del mes del Drive ──
  function vistaDias(){var t=q.trim().toUpperCase();
    return h('div',null,
      h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginBottom:12}},
        h('input',{value:q,onChange:function(e){setQ(e.target.value);},placeholder:'Buscar nombre',style:{padding:'8px 12px',borderRadius:9,border:'1px solid '+BD,minWidth:200,fontFamily:'inherit'}}),
        (hoy>=desde&&hoy<=hasta)?h(Btn,{onClick:function(){var el=document.getElementById('cons-'+hoy);if(el)el.scrollIntoView({behavior:'smooth',block:'start'});}},'Ir a hoy'):null,
        h('span',{style:{marginLeft:'auto',fontSize:11.5,color:'#7a7d6a'}},'Check "A descuento" (por día o por línea) = entra en el próximo pago · MONTO = CANT. × precio · PAGADO = ya pagado o descontado')),
      listaF.map(function(f){return h(R.Fragment,{key:f},Dia({fecha:f,filtro:t}));}));}
  function Dia(p){var f=p.fecha,d=new Date(f+'T12:00:00'),si=semInfo(f);var prov=!!(dias[f]&&dias[f].proveedor_pagado);
    var BL=bloques.filter(function(b){return b.activo!==false;});var claves=BL.map(function(b){return b.clave;});
    var porB={};BL.forEach(function(b){porB[b.clave]=[];});var otros=[];
    rows.forEach(function(r){if(r.fecha!==f||(p.filtro&&norm(r.mensajero_nombre).indexOf(p.filtro)<0))return;if(porB[r.bloque])porB[r.bloque].push(r);else otros.push(r);});
    var todosD=[].concat.apply(otros,BL.map(function(b){return porB[b.clave];}));
    if(p.filtro&&!todosD.length)return null;
    return h('div',{id:'cons-'+f,style:{background:'#fff',border:'1px solid '+BD,borderRadius:14,marginBottom:14,overflow:'hidden',boxShadow:'0 8px 24px -18px rgba(43,46,32,.4)'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',padding:'10px 14px',background:CREMA,borderBottom:'2px solid '+ORO}},
        h('div',{style:{fontWeight:900,fontSize:14.5,textTransform:'uppercase',letterSpacing:.5,color:OSC}},DIAS[d.getDay()]+' '+dmy(f)),
        h('span',{style:{fontSize:11.5,color:'#7a7d6a',fontWeight:700}},'Semana '+String(si.num).padStart(2,'0')+' de '+si.mes+' ('+dm(si.lunes)+' al '+dm(si.dom)+')'),
        f===hoy?h('span',{style:{fontSize:10.5,fontWeight:900,color:'#1a6b3a',background:'#e3f3e8',borderRadius:20,padding:'2px 9px'}},'HOY'):null,
        (function(){var todos=rows.filter(function(r){return r.fecha===f;});var eleg=todos.filter(function(r){return !r.desc_semana;});var on=eleg.filter(function(r){return r.a_descuento;}).length;var ya=todos.length-eleg.length;
          if(!todos.length)return null;var all=eleg.length&&on===eleg.length;
          return h('label',{title:'Marca o desmarca todo el día para descuento en el pago',style:{display:'flex',alignItems:'center',gap:6,padding:'4px 10px',borderRadius:20,border:'1px solid '+(all?'#e2a1a1':'#e4d494'),background:all?'#fbe6e6':'#fff',fontSize:11.5,fontWeight:900,color:all?'#b03030':'#7a5500',cursor:eleg.length?'pointer':'default'}},
            h('input',{type:'checkbox',checked:!!all||(!eleg.length&&ya>0),disabled:!eleg.length,ref:function(el){if(el)el.indeterminate=!!(on&&!all);},onChange:function(e){marcarDesc(eleg,e.target.checked);}}),
            'A descuento',h('span',{style:{fontWeight:700,color:'#9a9d8a'}},(eleg.length?on+' de '+eleg.length:'')+(ya?' · '+ya+' ya descontado(s)':'')));})(),
        h('span',{style:{marginLeft:'auto',fontSize:13,fontWeight:900,fontFamily:MONO}},$$(todosD.reduce(function(a,r){return a+(+r.monto||0);},0)))),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(700px,1fr))',gap:0}},
        BL.map(function(b,bi){return h(Bloque,{key:b.clave,fecha:f,bloque:b.clave,titulo:(bi?f.split('-').reverse().join('/')+' ':'')+String(b.nombre).toUpperCase(),lista:porB[b.clave],prov:b.proveedor?prov:null,pr:prodsDe(b.clave),precio:precio,api:api});}),
        otros.length?h(Bloque,{key:'_otros',fecha:f,bloque:'otros',titulo:'OTROS',lista:otros,pr:prods.filter(function(x){return x.activo!==false;}),precio:precio,api:api}):null));}
  // ── POR MENSAJERO: lo que se descuenta en cada semana ──
  function vistaSemana(){var si=semInfo(semRes);var L=rows.filter(function(r){return r.fecha>=si.lunes&&r.fecha<=si.dom;});
    var por={};L.forEach(function(r){var k=norm(r.mensajero_nombre);var o=por[k]=por[k]||{n:k,pend:0,pag:0,items:[]};o[r.estado==='pendiente'?'pend':'pag']+=(+r.monto||0);o.items.push(r);});
    var ks=Object.keys(por).sort();var tp=ks.reduce(function(a,k){return a+por[k].pend;},0),tg=ks.reduce(function(a,k){return a+por[k].pag;},0);
    return h('div',{style:{background:'#fff',border:'1px solid '+BD,borderRadius:14,overflow:'hidden'}},
      h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',padding:'10px 14px',background:CREMA,borderBottom:'2px solid '+ORO}},
        h(Btn,{onClick:function(){setSemRes(sumar(semRes,-7));}},'‹'),h('div',{style:{fontWeight:900}},'Semana '+String(si.num).padStart(2,'0')+' de '+si.mes+' · '+dmy(si.lunes)+' al '+dmy(si.dom)),h(Btn,{onClick:function(){setSemRes(sumar(semRes,7));}},'›'),
        (si.lunes<desde||si.dom>hasta)?h('span',{style:{fontSize:11.5,color:'#9a6a00'}},'(esta semana cruza de mes: cambia el mes arriba para ver los otros días)'):null),
      h('table',{style:{borderCollapse:'collapse',width:'100%'}},h('thead',null,h('tr',null,['Nombre','Detalle','Pendiente (se descuenta)','Pagado','Total'].map(function(x,i){return h('th',{key:i,style:Object.assign({},th,{textAlign:i>=2?'right':'left'})},x);}))),
        h('tbody',null,ks.map(function(k){var o=por[k];return h('tr',{key:k},h('td',{style:Object.assign({},td,{fontWeight:800,whiteSpace:'nowrap'})},k),
            h('td',{style:Object.assign({},td,{fontSize:11.5,color:'#5c5f4e'})},o.items.map(function(r){return dm(r.fecha)+' '+r.producto+(r.cantidad>1?' x'+r.cantidad:'')+(r.estado==='pagado'?' (pagado)':'');}).join(' · ')),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:800,color:o.pend?'#b03030':'#9a9d8a'})},$$(o.pend)),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,color:'#1a6b3a'})},$$(o.pag)),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:800})},$$(o.pend+o.pag)));}),
          h('tr',null,h('td',{colSpan:2,style:Object.assign({},td,{fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO})},'TOTAL SEMANA'),[tp,tg,tp+tg].map(function(v,i){return h('td',{key:i,style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO})},$$(v));})))));}

  // ── COBRO ADMINISTRATIVOS (semanal) ──
  function vistaAdmin(){var si=semInfo(semAdm),dom=si.dom;
    var cab=h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',padding:'10px 14px',background:CREMA,borderBottom:'2px solid '+ORO}},
      h(Btn,{onClick:function(){setSemAdm(sumar(semAdm,-7));}},'‹'),h('div',{style:{fontWeight:900}},'Semana '+String(si.num).padStart(2,'0')+' de '+si.mes+' · '+dmy(si.lunes)+' al '+dmy(dom)),h(Btn,{onClick:function(){setSemAdm(sumar(semAdm,7));}},'›'),
      h('span',{style:{marginLeft:'auto',fontSize:11.5,color:'#7a7d6a'}},'Consumo de la semana + lo que quedó pendiente de antes. "Cobrado" lo pasa a PAGADO.'));
    if(!adm)return h('div',{style:{background:'#fff',border:'1px solid '+BD,borderRadius:14,overflow:'hidden'}},cab,h('div',{style:{padding:16,color:'#7a7d6a'}},'Cargando…'));
    var por={};adm.per.forEach(function(n){por[n]={n:n,items:[],pend:0,sem:0,cob:0};});
    adm.rows.forEach(function(r){var o=por[norm(r.mensajero_nombre)];if(!o)return;o.items.push(r);var m=+r.monto||0;if(r.fecha>=si.lunes)o.sem+=m;if(r.estado==='pendiente')o.pend+=m;else o.cob+=m;});
    var ks=adm.per.slice().sort();var tp=ks.reduce(function(a,k){return a+por[k].pend;},0);
    function cobrar(o,v){var L=o.items.filter(function(r){return v?r.estado==='pendiente':(r.estado==='pagado'&&!!r.cobrado_fecha);});if(!L.length)return;var cam=v?{estado:'pagado',cobrado_fecha:hoyCL()}:{estado:'pendiente',cobrado_fecha:null};
      db.from('consumos_mensajeros').update(cam).in('id',L.map(function(x){return x.id;})).then(function(r){if(r.error)toast('No se guardó: '+r.error.message);else{toast(v?'Marcado como cobrado':'Vuelto a pendiente');setGen(gen+1);}});}
    function quitar(n){db.from('consumos_personas').update({administrativo:false}).eq('nombre',n).then(function(){setGen(gen+1);});}
    function agregarP(){var n=norm(nuevaP);if(!n)return;db.from('consumos_personas').upsert({nombre:n,administrativo:true},{onConflict:'nombre'}).then(function(r){if(r.error)toast('No se agregó: '+r.error.message);else{setNuevaP('');setGen(gen+1);}});}
    return h('div',{style:{background:'#fff',border:'1px solid '+BD,borderRadius:14,overflow:'hidden'}},cab,
      h('table',{style:{borderCollapse:'collapse',width:'100%'}},h('thead',null,h('tr',null,['Administrativo','Detalle','Consumo semana','Por cobrar','Cobrado','',''].map(function(x,i){return h('th',{key:i,style:Object.assign({},th,{textAlign:i>=2&&i<=4?'right':'left'})},x);}))),
        h('tbody',null,ks.map(function(k){var o=por[k];return h('tr',{key:k},h('td',{style:Object.assign({},td,{fontWeight:800,whiteSpace:'nowrap'})},k),
            h('td',{style:Object.assign({},td,{fontSize:11.5,color:'#5c5f4e'})},o.items.length?o.items.map(function(r){return dm(r.fecha)+' '+r.producto+(r.cantidad>1?' x'+r.cantidad:'')+' $'+nf(r.monto)+(r.estado==='pagado'?' (cobrado)':'');}).join(' · '):'Sin consumo'),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO})},$$(o.sem)),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:900,color:o.pend?'#b03030':'#9a9d8a'})},$$(o.pend)),
            h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,color:'#1a6b3a'})},$$(o.cob)),
            h('td',{style:Object.assign({},td,{whiteSpace:'nowrap'})},o.pend?h(Btn,{prim:true,onClick:function(){cobrar(o,true);},style:{padding:'4px 10px',fontSize:11}},'Cobrado'):(o.cob?h(Btn,{onClick:function(){cobrar(o,false);},style:{padding:'4px 10px',fontSize:11}},'Deshacer'):null),' ',o.items.length?h(Btn,{onClick:function(){reciboAdm(o,si);},style:{padding:'4px 10px',fontSize:11}},'Detalle (PDF)'):null),
            h('td',{style:Object.assign({},td,{width:24})},h('button',{type:'button',title:'Quitar de administrativos',onClick:function(){quitar(k);},style:{border:'none',background:'none',color:'#c4c7b4',cursor:'pointer',fontWeight:900}},'×')));}),
          h('tr',null,h('td',{colSpan:3,style:Object.assign({},td,{fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO})},'TOTAL POR COBRAR'),h('td',{style:Object.assign({},td,{textAlign:'right',fontFamily:MONO,fontWeight:900,background:CREMA,borderTop:'2px solid '+ORO})},$$(tp)),h('td',{colSpan:3,style:Object.assign({},td,{background:CREMA,borderTop:'2px solid '+ORO})})))),
      h('div',{style:{padding:10,display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}},
        h('input',{list:'cons-nombres',value:nuevaP,onChange:function(e){setNuevaP(e.target.value);},placeholder:'Nombre del administrativo',style:{padding:'7px 10px',borderRadius:9,border:'1px solid '+BD,minWidth:240,fontFamily:'inherit'}}),
        h(Btn,{prim:true,onClick:agregarP},'Agregar administrativo'),
        h('span',{style:{fontSize:11.5,color:'#7a7d6a'}},'Usa el mismo nombre con que se anota en los días.')));}
  function reciboAdm(o,si){var w=window.open('','_blank');var ld=window.loadScriptOnce?window.loadScriptOnce('doc-pdf','modules/doc-pdf.js'):Promise.resolve();
    ld.then(function(){var D=window.__docPDF;var e=function(x){return String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;');};var tot=o.items.reduce(function(a,r){return a+(+r.monto||0);},0);
      var lin=o.items.map(function(r){return '<tr><td>'+dmy(r.fecha)+'</td><td>'+e(r.producto)+'</td><td style="text-align:right">'+r.cantidad+' × $'+nf(r.precio_unitario)+'</td><td style="text-align:right;font-family:JetBrains Mono,monospace">$'+nf(r.monto)+'</td><td>'+(r.estado==='pendiente'?'Por cobrar':'Cobrado')+'</td></tr>';}).join('');
      var cuerpo='<div class="sec"><h2>1. Detalle de consumo</h2><table class="tabla"><thead><tr><th>Fecha</th><th>Producto</th><th style="text-align:right">Cant. × precio</th><th style="text-align:right">Monto</th><th>Estado</th></tr></thead><tbody>'+lin
        +'<tr><td colspan="3" style="font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B">Total</td><td style="text-align:right;font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B;font-family:JetBrains Mono,monospace">$'+nf(tot)+'</td><td style="background:#F5F0E0;border-top:2px solid #C8A84B"></td></tr></tbody></table></div>'
        +'<div class="resultado" style="border-color:#b03030;background:#fdf3f3"><div class="gr" style="color:#b03030">$'+nf(o.pend)+'</div><div class="dt"><b>Por cobrar a '+e(o.n)+'</b><br>Semana '+String(si.num).padStart(2,'0')+' de '+si.mes+' · del '+dmy(si.lunes)+' al '+dmy(si.dom)+'</div></div>';
      D.abrir(w,D.documentoHTML({tipo:'COBRO DE CONSUMO',folio:'CC-'+si.lunes.replace(/-/g,'').slice(2)+'-'+o.n.replace(/[^A-Z]/g,'').slice(0,6),fechaDoc:dmy(hoyCL()),titulo:'Cobro de consumo semanal',subtitulo:'Semana '+String(si.num).padStart(2,'0')+' · del '+dmy(si.lunes)+' al '+dmy(si.dom),
        metaPares:[['Nombre',o.n],['Consumo de la semana','$'+nf(o.sem)],['Por cobrar','$'+nf(o.pend)]],cuerpo:cuerpo,firmas:['TransPgso SpA',o.n+' · Recibí conforme'],
        cierre:'Consumo de pastelitos y bebidas registrado en el Control de consumos. Incluye lo que haya quedado pendiente de semanas anteriores.',nombreArchivo:'Cobro_consumo_'+o.n.replace(/\s+/g,'_')+'_'+si.lunes}));})
    .catch(function(){try{w&&w.close();}catch(x){}toast('No se pudo generar el detalle');});}

  // ── PRODUCTOS Y PRECIOS (la hoja LISTAS) ──
  function vistaProductos(){function upd(p,c){setProds(prods.map(function(x){return x.id===p.id?Object.assign({},x,c):x;}));db.from('consumos_productos').update(c).eq('id',p.id).then(function(r){if(r.error)toast('No se guardó: '+r.error.message);});}
    function updB(b,c){setBloques(bloques.map(function(x){return x.clave===b.clave?Object.assign({},x,c):x;}));db.from('consumos_bloques').update(c).eq('clave',b.clave).then(function(r){if(r.error)toast('No se guardó: '+r.error.message);});}
    function addB(){var base='bloque'+(bloques.length+1),k=base,i2=1;while(bloques.some(function(x){return x.clave===k;}))k=base+'_'+(++i2);
      db.from('consumos_bloques').insert({clave:k,nombre:'Nuevo bloque',orden:bloques.length+1}).select().single().then(function(r){if(r.error)toast('No se agregó: '+r.error.message);else setBloques(bloques.concat([r.data]));});}
    var cajaB=h('div',{style:{background:'#fff',border:'1px solid '+BD,borderRadius:14,overflow:'hidden',maxWidth:720,marginBottom:16}},
      h('div',{style:{padding:'9px 12px',fontWeight:900,fontSize:12,letterSpacing:1,color:'#7a5500',background:CREMA,borderBottom:'2px solid '+ORO}},'BLOQUES DE CADA DÍA'),
      h('table',{style:{borderCollapse:'collapse',width:'100%'}},h('thead',null,h('tr',null,['Bloque','Orden','Pago a proveedor','Activo'].map(function(x,i){return h('th',{key:i,style:th},x);}))),
        h('tbody',null,bloques.map(function(b){var n=prods.filter(function(x){return x.bloque===b.clave;}).length;return h('tr',{key:b.clave},
          h('td',{style:td},h('input',{defaultValue:b.nombre,onBlur:function(e){var v=e.target.value.trim();if(v&&v!==b.nombre)updB(b,{nombre:v});},style:Object.assign({},inp,{fontWeight:700})}),h('div',{style:{fontSize:10.5,color:'#9a9d8a',paddingLeft:6}},n+' producto(s)')),
          h('td',{style:Object.assign({},td,{width:80})},h('input',{type:'number',defaultValue:b.orden,onBlur:function(e){var v=+e.target.value||0;if(v!==+b.orden)updB(b,{orden:v});},style:Object.assign({},inp,{textAlign:'right'})})),
          h('td',{style:Object.assign({},td,{width:140})},h('input',{type:'checkbox',checked:!!b.proveedor,title:'Muestra al pie del bloque PAGADO AIXA / POR PAGAR',onChange:function(e){updB(b,{proveedor:e.target.checked});}})),
          h('td',{style:Object.assign({},td,{width:70})},h('input',{type:'checkbox',checked:b.activo!==false,onChange:function(e){updB(b,{activo:e.target.checked});}})));}))),
      h('div',{style:{padding:10,display:'flex',gap:8,alignItems:'center'}},h(Btn,{prim:true,onClick:addB},'Agregar bloque'),h('span',{style:{fontSize:11.5,color:'#7a7d6a'}},'Cada bloque aparece en todos los días, con sus propios productos. Ponle nombre y asígnale productos abajo.')));
    return h('div',null,cajaB,h('div',{style:{background:'#fff',border:'1px solid '+BD,borderRadius:14,overflow:'hidden',maxWidth:720}},
      h('table',{style:{borderCollapse:'collapse',width:'100%'}},h('thead',null,h('tr',null,['Producto','Precio','Bloque','Activo'].map(function(x,i){return h('th',{key:i,style:th},x);}))),
        h('tbody',null,prods.map(function(p){return h('tr',{key:p.id},
          h('td',{style:td},h('input',{defaultValue:p.nombre,onBlur:function(e){var v=e.target.value.trim();if(v&&v!==p.nombre)upd(p,{nombre:v});},style:Object.assign({},inp,{fontWeight:700})})),
          h('td',{style:Object.assign({},td,{width:110})},h('input',{type:'number',defaultValue:p.precio,onBlur:function(e){var v=Math.max(0,+e.target.value||0);if(v!==+p.precio)upd(p,{precio:v});},style:Object.assign({},inp,{textAlign:'right',fontFamily:MONO})})),
          h('td',{style:Object.assign({},td,{width:140})},h('select',{value:p.bloque,onChange:function(e){upd(p,{bloque:e.target.value});},style:inp},bloques.map(function(b){return h('option',{key:b.clave,value:b.clave},b.nombre);}))),
          h('td',{style:Object.assign({},td,{width:70})},h('input',{type:'checkbox',checked:p.activo!==false,onChange:function(e){upd(p,{activo:e.target.checked});}})));}))),
      h('div',{style:{padding:10,display:'flex',gap:8,alignItems:'center'}},h(Btn,{prim:true,onClick:function(){db.from('consumos_productos').insert({nombre:'Nuevo producto '+(prods.length+1),precio:0,bloque:(bloques[bloques.length-1]||{clave:'bebidas'}).clave,orden:prods.length+1}).select().single().then(function(r){if(r.error)toast('No se agregó: '+r.error.message);else setProds(prods.concat([r.data]));});}},'Agregar producto'),
        h('span',{style:{fontSize:11.5,color:'#7a7d6a'}},'Cambiar un precio afecta solo los consumos que se agreguen o editen desde ahora.'))));}

  function exportar(){if(!window.XLSX){toast('El lector de Excel aún no carga');return;}var X=window.XLSX,wb=X.utils.book_new();
    var a=[['CONTROL DE CONSUMOS · '+MESES[mm-1].toUpperCase()+' '+y],[]];
    listaF.forEach(function(f){var d=new Date(f+'T12:00:00');bloques.map(function(x){return x.clave;}).forEach(function(b){var L=rows.filter(function(r){return r.fecha===f&&r.bloque===b;});if(!L.length)return;
      a.push([DIAS[d.getDay()].toUpperCase()+' '+dmy(f)+' · '+String((bloques.find(function(x){return x.clave===b;})||{nombre:b}).nombre).toUpperCase()]);a.push(['N°','NOMBRE','PRODUCTO','CANT.','MONTO ($)','A DESCUENTO','DESC. SEMANA','ESTADO']);
      L.forEach(function(r,i){a.push([i+1,r.mensajero_nombre,r.producto,+r.cantidad,+r.monto,(r.a_descuento||r.desc_semana)?'SÍ':'NO',r.desc_semana?dmy(r.desc_semana)+' al '+dmy(sumar(r.desc_semana,6)):'',r.estado==='pendiente'?'PENDIENTE':'PAGADO']);});
      a.push(['TOTAL','','','',L.reduce(function(s,r){return s+(+r.monto||0);},0),'','',L.filter(function(r){return r.estado==='pendiente';}).length+' pendiente(s)'+((bloques.find(function(x){return x.clave===b;})||{}).proveedor?' · '+((dias[f]&&dias[f].proveedor_pagado)?'PAGADO AIXA':'POR PAGAR'):'')]);a.push([]);});});
    var ws=X.utils.aoa_to_sheet(a);ws['!cols']=[{wch:8},{wch:24},{wch:16},{wch:7},{wch:11},{wch:24},{wch:26}];X.utils.book_append_sheet(wb,ws,MESES[mm-1].toUpperCase());
    var por={};rows.forEach(function(r){var k=norm(r.mensajero_nombre);var o=por[k]=por[k]||[0,0];o[r.estado==='pendiente'?0:1]+=(+r.monto||0);});
    var b=[['NOMBRE','PENDIENTE','PAGADO','TOTAL']];Object.keys(por).sort().forEach(function(k){b.push([k,por[k][0],por[k][1],por[k][0]+por[k][1]]);});X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(b),'POR NOMBRE');
    X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet([['PRODUCTO','PRECIO','BLOQUE']].concat(prods.map(function(p){return [p.nombre,+p.precio,p.bloque];}))),'LISTAS');
    X.writeFile(wb,'Control_consumos_'+MESES[mm-1]+'_'+y+'.xlsx');}
}
window.ControlConsumos=ControlConsumos;
})();
