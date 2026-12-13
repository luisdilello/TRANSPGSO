// modules/market-publico.js
// ─────────────────────────────────────────────────────────────────────────
// PGSO MARKET — catálogo público (sin login) de alimentos del campo: verduras,
// hortalizas, carnicería, pescadería y embutidos. Tienda propia de TransPgso
// (no es marketplace multi-proveedor). Se accede vía https://sistema.transpgso.cl/?portal=market
// (ver el enganche en index.html, función App(), rama esMarketPublico).
//
// Fase 1 (esta versión): pago por transferencia bancaria con confirmación MANUAL de un
// admin desde el panel "Pedidos Market" (modules/pedidos-market-admin.js). NO depende de
// Webpay/Transbank todavía -- ver claude/Propuesta_Pgso_Market.md en el proyecto para el
// diseño completo y la Fase 2 (Webpay Plus) planificada.
//
// Cuando el admin confirma el pago de un pedido, SE CREA UN ENVÍO NUEVO en la tabla
// `envios` (fuente='market') y desde ahí el pedido corre por la MISMA máquina de estados,
// mismos mensajeros y mismas reglas que cualquier paquete de TransPgso -- esa parte vive en
// pedidos-market-admin.js, no acá. Este archivo SOLO es el catálogo/carrito/checkout público.
//
// Corre como <script> global clásico (sin módulos/bundler, igual que el resto del sistema).
// OJO: index.html envuelve TODO su código en window.addEventListener('DOMContentLoaded',...),
// así que db/confirmarCodigo/COMUNAS_CHILE/etc NO son identificadores globales de verdad --
// viven adentro de ese closure. Lo que SÍ es global es window.__app (un objeto que ese
// closure llena a propósito con lo que los módulos lazy-load necesitan) y window.React
// (viene del <script src> de cdnjs). Mismo patrón que ya usa modules/gestion-envios.js.
(function(){
var useState=React.useState,useEffect=React.useEffect;
var db=window.__app.db;
var COMUNAS_CHILE=window.__app.COMUNAS_CHILE;

var RUBRO_ICONOS={
  'Verduras':'🥦','Hortalizas':'🥬','Carnicería':'🥩','Pescadería':'🐟','Embutidos':'🌭'
};
function iconoRubro(nombre){return RUBRO_ICONOS[nombre]||'🛒';}

function formatoCLP(n){return '$'+Math.round(n||0).toLocaleString('es-CL');}

function unidadLabel(u){
  if(u==='kg')return '/kg';
  if(u==='paquete')return '/paquete';
  return 'c/u';
}

// Paso de cantidad: los productos por kg permiten fracciones (0.5 kg), el resto es entero.
function pasoCantidad(u){return u==='kg'?0.5:1;}

var COLORES={
  fondo:'#faf7ee',
  fondoCard:'#ffffff',
  oscuro:'#2b2e20',
  oscuroMed:'#3a3d2e',
  verde:'#3a5a40',
  verdeClaro:'#e8f0e6',
  dorado:'#C8A84B',
  texto:'#2b2e20',
  textoSuave:'#7a7d6a',
  borde:'rgba(43,46,32,0.13)',
  peligro:'#b03030',
  exito:'#2e7d4f'
};

// 12-12-2026: seguimiento público del pedido (enlace privado con token, rpc market_seguimiento).
function SeguimientoPedido(props){
  var E=React.createElement;
  var _d=useState(undefined),d=_d[0],setD=_d[1];
  useEffect(function(){var vivo=true;
    function cargar(){db.rpc('market_seguimiento',{p_id:props.id,p_token:props.t}).then(function(r){if(vivo)setD(r.error?null:r.data);},function(){if(vivo)setD(function(x){return x===undefined?null:x;});});}
    cargar();var iv=setInterval(cargar,60000);return function(){vivo=false;clearInterval(iv);};},[props.id,props.t]);
  function fh(iso){if(!iso)return '';try{return new Date(iso).toLocaleString('es-CL',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'America/Santiago'});}catch(e){return '';}}
  var cuerpo;
  if(d===undefined)cuerpo=E('div',{style:{padding:30,textAlign:'center',color:COLORES.textoSuave}},'Buscando tu pedido…');
  else if(!d)cuerpo=E('div',{style:{padding:30,textAlign:'center',color:COLORES.textoSuave}},'No encontramos este pedido. Revisa que el enlace esté completo.');
  else{
    var hist=d.historial||[],enRuta=null,entregado=null;hist.forEach(function(x){if(x.estado==='en_ruta'&&!enRuta)enRuta=x.at;if(x.estado==='entregado')entregado=x.at;});
    if(d.envio_estado==='entregado'&&!entregado)entregado=d.envio_at;if(d.envio_estado==='en_ruta'&&!enRuta)enRuta=d.envio_at;
    var rech=d.estado_pago==='rechazado';
    var pasos=[['Pedido recibido',d.creado,true],['Pago confirmado',d.confirmado_at,d.estado_pago==='confirmado'],['En camino',enRuta,!!enRuta||!!entregado],['Entregado',entregado,!!entregado]];
    var actual=entregado?'Entregado':rech?'Pago no confirmado':enRuta?'En camino':d.estado_pago==='confirmado'?(d.envio_estado==='reprogramado'?'Reprogramado':'Preparando tu pedido'):'Esperando tu pago';
    var sub=entregado?'Tu pedido fue entregado. Gracias por comprar en Pgso Market.':rech?(d.nota||'No pudimos confirmar tu transferencia. Escríbenos para revisarlo.'):enRuta?'Un mensajero va camino a '+d.comuna+'.':d.estado_pago==='confirmado'?(d.envio_estado==='reprogramado'?'No pudimos entregarlo en el intento anterior. Te contactaremos para coordinar.':'Tu pago está confirmado. Lo preparamos para el despacho.'):'Cuando confirmemos tu transferencia, preparamos tu pedido.';
    cuerpo=E('div',null,
      E('div',{style:{padding:'20px 20px 14px',borderBottom:'1px solid '+COLORES.borde}},
        E('div',{style:{fontSize:11,fontWeight:800,letterSpacing:2,color:COLORES.textoSuave}},'PEDIDO N° '+d.id+' · '+fh(d.creado)),
        E('div',{style:{fontFamily:'Bebas Neue',fontSize:38,lineHeight:1,margin:'6px 0 4px',color:rech?COLORES.peligro:entregado?COLORES.exito:COLORES.oscuro}},actual),
        E('div',{style:{fontSize:14,color:COLORES.texto,lineHeight:1.5}},sub)),
      !rech&&E('div',{style:{padding:'18px 20px 6px'}},pasos.map(function(p,i){return E('div',{key:i,style:{display:'flex',gap:12,alignItems:'flex-start',paddingBottom:i<3?16:4,position:'relative'}},
        i<3&&E('div',{style:{position:'absolute',left:11,top:24,bottom:0,width:2,background:p[2]&&pasos[i+1][2]?COLORES.verde:COLORES.borde}}),
        E('div',{style:{width:24,height:24,borderRadius:'50%',flexShrink:0,background:p[2]?COLORES.verde:'#fff',border:'2px solid '+(p[2]?COLORES.verde:COLORES.borde),display:'flex',alignItems:'center',justifyContent:'center'}},p[2]&&E('svg',{width:12,height:12,viewBox:'0 0 24 24',fill:'none',stroke:'#fff',strokeWidth:4,strokeLinecap:'round'},E('path',{d:'M5 12l5 5L20 7'}))),
        E('div',null,E('div',{style:{fontWeight:800,fontSize:14,color:p[2]?COLORES.texto:COLORES.textoSuave}},p[0]),p[1]&&p[2]&&E('div',{style:{fontSize:12,color:COLORES.textoSuave}},fh(p[1]))));})),
      E('div',{style:{padding:'10px 20px 18px'}},
        E('div',{style:{fontSize:11,fontWeight:800,letterSpacing:1.5,color:COLORES.textoSuave,margin:'8px 0 6px'}},'DETALLE'),
        (d.items||[]).map(function(it,i){return E('div',{key:i,style:{display:'flex',justifyContent:'space-between',gap:10,fontSize:13.5,padding:'7px 0',borderTop:'1px solid '+COLORES.borde}},E('span',null,(+it.cantidad)+' × '+it.nombre),E('b',null,formatoCLP(it.subtotal)));}),
        d.despacho!=null&&E('div',{style:{display:'flex',justifyContent:'space-between',gap:10,fontSize:13.5,padding:'7px 0',borderTop:'1px solid '+COLORES.borde}},E('span',null,'Envío'+(d.km?' ('+String(d.km).replace('.',',')+' km)':'')),E('b',null,+d.despacho>0?formatoCLP(d.despacho):'Gratis')),
        E('div',{style:{display:'flex',justifyContent:'space-between',fontFamily:'Bebas Neue',fontSize:22,color:COLORES.verde,paddingTop:8,borderTop:'2px solid '+COLORES.oscuro}},E('span',null,'TOTAL'),E('span',null,formatoCLP(d.total))),
        E('div',{style:{fontSize:12.5,color:COLORES.textoSuave,marginTop:10}},'Entrega en: '+d.direccion+', '+d.comuna)));
  }
  var em=props.empresa||{};
  return E('div',{style:{minHeight:'100vh',background:COLORES.fondo,fontFamily:'DM Sans',color:COLORES.texto}},
    E('div',{style:{background:'linear-gradient(135deg,'+COLORES.oscuro+','+COLORES.oscuroMed+')',borderBottom:'3px solid '+COLORES.dorado,padding:'16px 20px',paddingTop:'max(16px,env(safe-area-inset-top))'}},
      E('div',{style:{maxWidth:560,margin:'0 auto',display:'flex',justifyContent:'space-between',alignItems:'center'}},
        E('div',{style:{fontFamily:'Bebas Neue',fontSize:26,letterSpacing:2,color:COLORES.dorado}},'PGSO MARKET'),
        E('button',{onClick:props.onVolver,style:{background:'none',border:'1px solid rgba(200,168,75,.5)',borderRadius:10,padding:'9px 14px',color:COLORES.dorado,fontWeight:800,fontSize:12,cursor:'pointer',fontFamily:'DM Sans'}},'Ir a la tienda'))),
    E('div',{style:{maxWidth:560,margin:'0 auto',padding:'20px 16px 40px'}},
      E('div',{style:{background:'#fff',borderRadius:16,border:'1px solid '+COLORES.borde,overflow:'hidden',boxShadow:'0 8px 24px rgba(43,46,32,.08)'}},cuerpo),
      (em.whatsapp||em.telefono)&&E('div',{style:{textAlign:'center',fontSize:12.5,color:COLORES.textoSuave,marginTop:16}},'¿Dudas con tu pedido? ',em.whatsapp?E('a',{href:'https://wa.me/'+em.whatsapp,target:'_blank',rel:'noopener',style:{color:COLORES.verde,fontWeight:800}},'Escríbenos por WhatsApp'):em.telefono)));
}

function MarketPublico(){
  var _rubros=useState([]),rubros=_rubros[0],setRubros=_rubros[1];
  var _productos=useState([]),productos=_productos[0],setProductos=_productos[1];
  var _cargando=useState(true),cargando=_cargando[0],setCargando=_cargando[1];
  var _errorCarga=useState(false),errorCarga=_errorCarga[0],setErrorCarga=_errorCarga[1];
  var _rubroActivo=useState('todos'),rubroActivo=_rubroActivo[0],setRubroActivo=_rubroActivo[1];
  var _config=useState(null),configTienda=_config[0],setConfigTienda=_config[1];
  var _carrito=useState([]),carrito=_carrito[0],setCarrito=_carrito[1];
  var _panel=useState(null),panel=_panel[0],setPanel=_panel[1]; // null | 'carrito' | 'checkout' | 'confirmacion'
  var _form=useState({nombre:'',telefono:'',direccion:'',comuna:'',referencia:''}),form=_form[0],setForm=_form[1];
  var _comprobante=useState(null),comprobante=_comprobante[0],setComprobante=_comprobante[1];
  var _enviando=useState(false),enviando=_enviando[0],setEnviando=_enviando[1];
  var _errorPedido=useState(null),errorPedido=_errorPedido[0],setErrorPedido=_errorPedido[1];
  var _pedidoOk=useState(null),pedidoOk=_pedidoOk[0],setPedidoOk=_pedidoOk[1];
  var _ficha=useState(null),fichaId=_ficha[0],setFichaId=_ficha[1];
  var _legDef=useState(null),legDef=_legDef[0],setLegDef=_legDef[1];
  var _legal=useState(null),legalVer=_legal[0],setLegalVer=_legal[1];
  var _acepta=useState(false),acepta=_acepta[0],setAcepta=_acepta[1];
  var _seg=useState(function(){try{var q=new URLSearchParams(location.search);var id=q.get('pedido'),t=q.get('t');return id&&t?{id:+id,t:t}:null;}catch(e){return null;}}),seg=_seg[0],setSeg=_seg[1];
  var _mis=useState(function(){try{return JSON.parse(localStorage.getItem('pgso_market_pedidos')||'[]');}catch(e){return [];}}),misPedidos=_mis[0],setMisPedidos=_mis[1];
  var _copiado=useState(false),copiado=_copiado[0],setCopiado=_copiado[1];
  var _cot=useState({e:'idle'}),cot=_cot[0],setCot=_cot[1];
  var _busca=useState(''),busca=_busca[0],setBusca=_busca[1];
  var _fFoto=useState(0),fFoto=_fFoto[0],setFFoto=_fFoto[1];
  var _fZoom=useState(false),fZoom=_fZoom[0],setFZoom=_fZoom[1];
  var _fOrig=useState('50% 50%'),fOrig=_fOrig[0],setFOrig=_fOrig[1];

  useEffect(function(){cargarCatalogo();},[]);

  function cargarCatalogo(){
    setCargando(true);setErrorCarga(false);
    Promise.all([
      db.from('rubros').select('*').eq('activo',true).order('orden'),
      db.from('productos').select('*').eq('activo',true).order('nombre'),
      db.from('configuracion').select('*').eq('clave','market_config').maybeSingle()
    ]).then(function(res){
      fetch('/modules/market-legales.json?v='+(window.__MODULES_VERSION||'1')).then(function(r){return r.json();}).then(setLegDef,function(){});
      var rRubros=res[0],rProd=res[1],rCfg=res[2];
      if(rRubros.error||rProd.error){setErrorCarga(true);setCargando(false);return;}
      setRubros(rRubros.data||[]);
      setProductos(rProd.data||[]);
      setConfigTienda((rCfg&&rCfg.data&&rCfg.data.valor)||{tiendaAbierta:true,datosBancarios:{}});
      setCargando(false);
    }).catch(function(){setErrorCarga(true);setCargando(false);});
  }

  var tiendaAbierta=!configTienda||configTienda.tiendaAbierta!==false;
  var empresa=Object.assign({},(legDef&&legDef.empresa)||{},(configTienda&&configTienda.empresa)||{});
  var legales=Object.assign({},(legDef&&legDef.legales)||{},(configTienda&&configTienda.legales)||{});
  var esHostMarket=/^market\./i.test(location.hostname);
  function urlPedido(id,t){return location.origin+(esHostMarket?'/?':'/tienda/?')+'pedido='+id+'&t='+t;}
  function abrirSeguimiento(id,t){setSeg({id:id,t:t});setPanel(null);try{history.pushState(null,'',urlPedido(id,t));}catch(e){}}
  function cerrarSeguimiento(){setSeg(null);try{history.pushState(null,'',location.origin+'/'+(esHostMarket?'':'?portal=market'));}catch(e){}}

  var _qb=String(busca||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  var productosFiltrados=(rubroActivo==='todos'?productos:productos.filter(function(p){return String(p.rubro_id)===String(rubroActivo);})).filter(function(p){return !_qb||[p.nombre,p.presentacion,p.marca].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').indexOf(_qb)>=0;}).slice().sort(function(a,b){return (b.destacado?1:0)-(a.destacado?1:0);});

  function agregarAlCarrito(producto){
    setCarrito(function(prev){
      var ix=prev.findIndex(function(i){return i.producto_id===producto.id;});
      if(ix>=0){
        var copy=prev.slice();
        copy[ix]=Object.assign({},copy[ix],{cantidad:copy[ix].cantidad+pasoCantidad(producto.unidad_venta)});
        return copy;
      }
      return prev.concat([{producto_id:producto.id,nombre:producto.nombre,precio:producto.precio,unidad_venta:producto.unidad_venta,foto_url:producto.foto_url,cantidad:pasoCantidad(producto.unidad_venta)}]);
    });
  }
  function cambiarCantidad(producto_id,delta){
    setCarrito(function(prev){
      return prev.map(function(i){
        if(i.producto_id!==producto_id)return i;
        var nueva=Math.round((i.cantidad+delta)*100)/100;
        return Object.assign({},i,{cantidad:nueva});
      }).filter(function(i){return i.cantidad>0.001;});
    });
  }
  function quitarDelCarrito(producto_id){
    setCarrito(function(prev){return prev.filter(function(i){return i.producto_id!==producto_id;});});
  }

  var totalCarrito=carrito.reduce(function(a,i){return a+i.precio*i.cantidad;},0);
  // 12-12-2026: despacho por kilómetro desde la bodega (Exposición 1170). Se calcula con la dirección
  // (Google Maps: ruta en auto); el servidor vuelve a validar la distancia y cobra el mismo valor.
  var DESP=Object.assign({base:1990,kmIncluidos:5,porKm:250,tope:6990,gratisDesde:0,minimoCompra:0,comunasNo:[],bodega:{lat:-33.4638298,lng:-70.6786512}},(configTienda&&configTienda.despacho)||{});
  function normCom(t){return String(t||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();}
  var comunasNoSet={};(DESP.comunasNo||[]).forEach(function(c){comunasNoSet[normCom(c)]=1;});
  function costoDespacho(km,sub){if(+DESP.gratisDesde>0&&sub>=+DESP.gratisDesde)return 0;var v=(+DESP.base||0)+Math.max(0,km-(+DESP.kmIncluidos||0))*(+DESP.porKm||0);if(+DESP.tope>0)v=Math.min(v,+DESP.tope);return Math.ceil(v/100)*100;}
  var envioCot=cot.e==='ok'?costoDespacho(cot.km,totalCarrito):null;
  var faltaMinimo=+DESP.minimoCompra>0&&totalCarrito<+DESP.minimoCompra;
  useEffect(function(){
    if(panel!=='checkout')return;
    var dir=String(form.direccion||'').trim(),com=form.comuna;
    if(dir.length<5||!com){setCot({e:'idle'});return;}
    setCot({e:'calc'});var vivo=true;
    var t=setTimeout(function(){
      var G=window.google&&window.google.maps;
      if(!G){setCot({e:'err',msg:'No pudimos calcular el envío. Recarga la página.'});return;}
      new G.Geocoder().geocode({address:dir+', '+com+', Región Metropolitana, Chile',region:'CL',componentRestrictions:{country:'CL'}},function(r,st){
        if(!vivo)return;
        if(st!=='OK'||!r[0]){setCot({e:'err',msg:'No encontramos esa dirección. Revisa calle y número.'});return;}
        var loc=r[0].geometry.location,lat=loc.lat(),lng=loc.lng();
        if(lat<-34.4||lat>-32.8||lng<-71.8||lng>-69.7){setCot({e:'err',msg:'La dirección queda fuera de la Región Metropolitana.'});return;}
        new G.DistanceMatrixService().getDistanceMatrix({origins:[{lat:+DESP.bodega.lat,lng:+DESP.bodega.lng}],destinations:[{lat:lat,lng:lng}],travelMode:'DRIVING'},function(dm,s2){
          if(!vivo)return;
          var el=s2==='OK'&&dm&&dm.rows&&dm.rows[0]&&dm.rows[0].elements[0];
          var km=el&&el.status==='OK'?el.distance.value/1000:null;
          if(km==null){var R=6371,toR=Math.PI/180,dLa=(lat-DESP.bodega.lat)*toR,dLo=(lng-DESP.bodega.lng)*toR;var h=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(DESP.bodega.lat*toR)*Math.cos(lat*toR)*Math.sin(dLo/2)*Math.sin(dLo/2);km=2*R*Math.asin(Math.sqrt(h))*1.4;}
          setCot({e:'ok',km:Math.round(km*10)/10,lat:lat,lng:lng,dirG:r[0].formatted_address});
        });
      });
    },900);
    return function(){vivo=false;clearTimeout(t);};
  },[panel,form.direccion,form.comuna,configTienda]);
  var cantidadItems=carrito.reduce(function(a,i){return a+i.cantidad;},0);

  function confirmarPedido(){
    if(!form.nombre.trim()||!form.telefono.trim()||!form.direccion.trim()||!form.comuna){
      setErrorPedido('Completa nombre, teléfono, dirección y comuna para continuar.');
      return;
    }
    if(carrito.length===0){setErrorPedido('Tu carrito está vacío.');return;}
    if(!acepta){setErrorPedido('Debes aceptar los términos y condiciones para continuar.');return;}
    if(faltaMinimo){setErrorPedido('La compra mínima es de '+formatoCLP(DESP.minimoCompra)+'.');return;}
    if(cot.e!=='ok'){setErrorPedido(cot.e==='calc'?'Estamos calculando el envío, espera un momento.':(cot.msg||'Revisa tu dirección para calcular el envío.'));return;}
    setEnviando(true);setErrorPedido(null);
    var subirComprobante=Promise.resolve(null);
    if(comprobante){
      var nombreArchivo='comprobante_'+Date.now()+'_'+comprobante.name.replace(/[^a-zA-Z0-9._-]/g,'_');
      subirComprobante=db.storage.from('market-comprobantes').upload(nombreArchivo,comprobante,{cacheControl:'3600',upsert:false}).then(function(res){
        if(res.error)throw new Error('No se pudo subir el comprobante. Puedes enviar tu pedido igual y mandarnos el comprobante después.');
        var pub=db.storage.from('market-comprobantes').getPublicUrl(nombreArchivo);
        return (pub&&pub.data&&pub.data.publicUrl)||null;
      });
    }
    // 12-12-2026: el pedido se crea con market_crear_pedido (servidor): toma precios y stock reales,
    // valida datos y devuelve un enlace privado de seguimiento. Antes el insert directo fallaba para el público.
    subirComprobante.then(function(comprobante_url){
      return db.rpc('market_crear_pedido',{p_datos:{nombre:form.nombre,telefono:form.telefono,direccion:form.direccion,comuna:form.comuna,referencia:form.referencia,lat:cot.lat,lng:cot.lng,km:cot.km,comprobante_url:comprobante_url||''},
        p_items:carrito.map(function(i){return {producto_id:i.producto_id,cantidad:i.cantidad};})});
    }).then(function(res){
      if(res.error)throw new Error(res.error.message||'No se pudo crear el pedido.');
      return res.data;
    }).then(function(pedido){
      setPedidoOk({id:pedido.id,total:pedido.total,token:pedido.token});
      var mp=[{id:pedido.id,t:pedido.token,total:pedido.total,fecha:new Date().toISOString()}].concat(misPedidos).slice(0,20);setMisPedidos(mp);
      try{localStorage.setItem('pgso_market_pedidos',JSON.stringify(mp));}catch(e){}
      setAcepta(false);
      setCarrito([]);
      setForm({nombre:'',telefono:'',direccion:'',comuna:'',referencia:''});
      setComprobante(null);
      setPanel('confirmacion');
      setEnviando(false);
    }).catch(function(e){
      setErrorPedido((e&&e.message)||'No se pudo enviar el pedido. Intenta de nuevo.');
      setEnviando(false);
    });
  }

  // ── Estilos base reutilizables ──
  var sChip=function(activo){return{padding:'8px 16px',borderRadius:20,fontSize:13,fontWeight:700,cursor:'pointer',border:'1.5px solid '+(activo?COLORES.verde:COLORES.borde),background:activo?COLORES.verde:'#fff',color:activo?'#fff':COLORES.textoSuave,whiteSpace:'nowrap',flexShrink:0,transition:'all .15s'};};
  var sBtnPrimario={background:COLORES.verde,color:'#fff',border:'none',borderRadius:10,padding:'12px 20px',fontSize:14,fontWeight:700,cursor:'pointer',fontFamily:'DM Sans'};
  var sBtnSecundario={background:'#fff',color:COLORES.verde,border:'1.5px solid '+COLORES.verde,borderRadius:10,padding:'12px 20px',fontSize:14,fontWeight:700,cursor:'pointer',fontFamily:'DM Sans'};
  var sInput={width:'100%',padding:'11px 13px',borderRadius:9,border:'1.5px solid '+COLORES.borde,fontSize:14,fontFamily:'DM Sans',boxSizing:'border-box',marginBottom:12,background:'#fff',color:COLORES.texto};
  var sLabel={fontSize:11,fontWeight:700,color:COLORES.textoSuave,letterSpacing:1,textTransform:'uppercase',marginBottom:6,display:'block'};

  if(cargando){
    return React.createElement('div',{style:{minHeight:'100vh',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',background:COLORES.fondo,fontFamily:'DM Sans',color:COLORES.verde,gap:14}},
      React.createElement('div',{style:{fontSize:40}},'🥬'),
      React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:2}},'CARGANDO PGSO MARKET...')
    );
  }
  if(errorCarga){
    return React.createElement('div',{style:{minHeight:'100vh',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',background:COLORES.fondo,fontFamily:'DM Sans',color:COLORES.peligro,gap:14,padding:24,textAlign:'center'}},
      React.createElement('div',{style:{fontSize:15,fontWeight:700}},'No pudimos cargar el catálogo.'),
      React.createElement('button',{style:sBtnPrimario,onClick:cargarCatalogo},'Reintentar')
    );
  }

  if(seg)return React.createElement(SeguimientoPedido,{id:seg.id,t:seg.t,empresa:empresa,onVolver:cerrarSeguimiento});

  return React.createElement('div',{style:{minHeight:'100vh',background:COLORES.fondo,fontFamily:'DM Sans',color:COLORES.texto,paddingBottom:90}},

    // ── Header (12-12-2026: rediseño para que se entienda al tiro que es una tienda) ──
    React.createElement('style',null,'.pm-hero{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:28px;align-items:center}.pm-pasos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.pm-trust{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.pm-card{transition:transform .18s,box-shadow .18s}.pm-card:hover{transform:translateY(-3px);box-shadow:0 12px 26px rgba(43,46,32,.14)!important}@media (max-width:760px){.pm-hero{grid-template-columns:1fr;gap:18px}.pm-pasos{grid-template-columns:1fr}.pm-trust{grid-template-columns:repeat(2,minmax(0,1fr))}.pm-h1{font-size:40px!important}}'),
    React.createElement('div',{style:{position:'sticky',top:0,zIndex:50,background:'rgba(43,46,32,.97)',backdropFilter:'blur(6px)',borderBottom:'3px solid '+COLORES.dorado,padding:'10px 20px',paddingTop:'max(10px,env(safe-area-inset-top))',boxShadow:'0 4px 16px rgba(0,0,0,0.25)'}},
      React.createElement('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,maxWidth:1080,margin:'0 auto'}},
        React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,minWidth:0}},
          React.createElement('img',{src:'logo.jpg',alt:'',style:{width:40,height:40,borderRadius:10,objectFit:'cover',border:'1px solid rgba(200,168,75,.6)'}}),
          React.createElement('div',{style:{minWidth:0}},
            React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:25,letterSpacing:2,color:COLORES.dorado,lineHeight:1}},'PGSO MARKET'),
            React.createElement('div',{style:{fontSize:10,color:'rgba(255,255,255,0.7)',letterSpacing:1.2,marginTop:2,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},'TIENDA ONLINE · DESPACHO A DOMICILIO'))),
        React.createElement('div',{style:{display:'flex',alignItems:'center',gap:8}},
        misPedidos.length>0&&React.createElement('button',{onClick:function(){setPanel('mispedidos');},style:{background:'none',border:'1px solid rgba(200,168,75,.5)',borderRadius:10,padding:'10px 12px',color:COLORES.dorado,fontSize:12,fontWeight:800,cursor:'pointer',fontFamily:'DM Sans'}},'Mis pedidos'),
        React.createElement('button',{onClick:function(){setPanel('carrito');},style:{position:'relative',display:'flex',alignItems:'center',gap:8,background:COLORES.dorado,border:'none',borderRadius:10,padding:'10px 14px',color:'#1f2116',fontSize:13,fontWeight:800,cursor:'pointer',fontFamily:'DM Sans'}},
          React.createElement('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2.2,strokeLinecap:'round',strokeLinejoin:'round',style:{display:'block'}},React.createElement('circle',{cx:9,cy:20,r:1.4}),React.createElement('circle',{cx:18,cy:20,r:1.4}),React.createElement('path',{d:'M2 3h3l2.6 12.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L22 7H6.2'})),
          cantidadItems>0?formatoCLP(totalCarrito):'Carrito',
          cantidadItems>0&&React.createElement('span',{style:{position:'absolute',top:-7,right:-7,background:COLORES.peligro,color:'#fff',borderRadius:10,fontSize:10,fontWeight:800,padding:'2px 6px',minWidth:16,textAlign:'center'}},cantidadItems)
        ))
      )
    ),

    !tiendaAbierta&&React.createElement('div',{style:{background:'#fdecec',borderBottom:'1px solid '+COLORES.peligro,color:COLORES.peligro,textAlign:'center',padding:'10px 16px',fontSize:13,fontWeight:600}},
      (configTienda&&configTienda.mensajeCerrado)||'Pgso Market está cerrado por el momento. Puedes ver el catálogo, pero no se pueden generar pedidos ahora mismo.'
    ),

    // ── Portada ──
    React.createElement('div',{style:{background:'radial-gradient(120% 140% at 85% 0%,#4a5232 0%,#2b2e20 55%,#1d2015 100%)',color:'#fff',padding:'34px 20px 38px'}},
      React.createElement('div',{className:'pm-hero',style:{maxWidth:1080,margin:'0 auto'}},
        React.createElement('div',null,
          React.createElement('div',{style:{display:'inline-block',fontSize:11,fontWeight:800,letterSpacing:1.6,color:'#1f2116',background:COLORES.dorado,borderRadius:999,padding:'5px 12px',marginBottom:14}},'COMPRA ONLINE EN SANTIAGO'),
          React.createElement('h1',{className:'pm-h1',style:{fontFamily:'Bebas Neue',fontWeight:400,fontSize:56,lineHeight:.95,letterSpacing:1,margin:'0 0 12px',color:'#fff'}},'Verduras frescas y productos para tu hogar, ',React.createElement('span',{style:{color:COLORES.dorado}},'directo a tu puerta')),
          React.createElement('p',{style:{fontSize:15.5,lineHeight:1.55,color:'rgba(255,255,255,.82)',margin:'0 0 20px',maxWidth:520}},'Elige tus productos, paga por transferencia y te lo llevamos a casa con la flota de reparto de TransPgso. Sigue tu pedido en línea hasta que llegue.'),
          React.createElement('div',{style:{display:'flex',gap:10,flexWrap:'wrap'}},
            React.createElement('button',{onClick:function(){var el=document.getElementById('pm-productos');if(el)el.scrollIntoView({behavior:'smooth'});},style:{background:COLORES.dorado,color:'#1f2116',border:'none',borderRadius:12,padding:'14px 22px',fontSize:15,fontWeight:800,cursor:'pointer',fontFamily:'DM Sans'}},'Ver productos'),
            empresa.whatsapp&&React.createElement('a',{href:'https://wa.me/'+empresa.whatsapp+'?text='+encodeURIComponent('Hola, tengo una consulta sobre Pgso Market'),target:'_blank',rel:'noopener',style:{border:'1.5px solid rgba(255,255,255,.4)',color:'#fff',borderRadius:12,padding:'13px 20px',fontSize:15,fontWeight:700,textDecoration:'none',fontFamily:'DM Sans'}},'Consultar por WhatsApp'))),
        (function(){var fotos=productos.filter(function(x){return x.foto_url;}).slice(0,4);if(!fotos.length)return null;
          return React.createElement('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}},fotos.map(function(x,i){
            return React.createElement('button',{key:x.id,onClick:function(){setFichaId(x.id);setFFoto(0);setFZoom(false);},style:{padding:0,border:'none',cursor:'pointer',borderRadius:16,overflow:'hidden',aspectRatio:'1/1',background:'#fff',boxShadow:'0 10px 24px rgba(0,0,0,.35)',transform:i%2?'translateY(14px)':'none',position:'relative'}},
              React.createElement('img',{src:x.foto_url,alt:x.nombre,style:{width:'100%',height:'100%',objectFit:'cover',display:'block'}}),
              React.createElement('span',{style:{position:'absolute',left:8,bottom:8,background:'rgba(255,255,255,.95)',color:COLORES.oscuro,borderRadius:8,padding:'3px 8px',fontSize:11.5,fontWeight:800,fontFamily:'DM Sans'}},formatoCLP(x.precio)));}));})())),

    // ── Por qué comprar ──
    React.createElement('div',{style:{maxWidth:1080,margin:'-18px auto 0',padding:'0 20px',position:'relative'}},
      React.createElement('div',{className:'pm-trust',style:{background:'#fff',borderRadius:16,border:'1px solid '+COLORES.borde,boxShadow:'0 8px 24px rgba(43,46,32,.1)',padding:'14px 16px'}},
        [['Despacho a domicilio','Con nuestra propia flota, en Santiago','M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
         ['Envío según distancia','Calculado desde nuestra bodega','M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
         ['Pago por transferencia','Datos al confirmar tu pedido','M3 6h18v12H3zM3 10h18M7 15h4'],
         ['Sigue tu pedido','Enlace con el estado en línea','M4 12l5 5L20 6']].map(function(t){
          return React.createElement('div',{key:t[0],style:{display:'flex',gap:10,alignItems:'flex-start'}},
            React.createElement('div',{style:{width:36,height:36,borderRadius:10,background:COLORES.verdeClaro,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}},
              React.createElement('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:COLORES.verde,strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round'},React.createElement('path',{d:t[2]}))),
            React.createElement('div',{style:{minWidth:0}},React.createElement('div',{style:{fontWeight:800,fontSize:13,color:COLORES.texto}},t[0]),React.createElement('div',{style:{fontSize:11.5,color:COLORES.textoSuave,lineHeight:1.35}},t[1])));}))),

    // ── Rubros + buscador ──
    React.createElement('div',{id:'pm-productos',style:{maxWidth:1080,margin:'0 auto',padding:'28px 20px 4px',scrollMarginTop:80}},
      React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:12,flexWrap:'wrap',marginBottom:12}},
        React.createElement('div',null,
          React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:32,letterSpacing:1,color:COLORES.oscuro,lineHeight:1}},'Nuestros productos'),
          React.createElement('div',{style:{fontSize:13,color:COLORES.textoSuave,marginTop:3}},'Toca un producto para ver su foto y detalles. Precios con IVA incluido.')),
        React.createElement('input',{value:busca,onChange:function(e){setBusca(e.target.value);},placeholder:'Buscar producto',style:{height:40,border:'1.5px solid '+COLORES.borde,borderRadius:10,padding:'0 12px',fontSize:14,fontFamily:'DM Sans',minWidth:0,flex:'0 1 260px',background:'#fff'}})),
      React.createElement('div',{style:{display:'flex',gap:8,overflowX:'auto',paddingBottom:4,WebkitOverflowScrolling:'touch'}},
        React.createElement('button',{style:sChip(rubroActivo==='todos'),onClick:function(){setRubroActivo('todos');}},'Todo ('+productos.length+')'),
        rubros.filter(function(r){return productos.some(function(x){return x.rubro_id===r.id;});}).map(function(r){
          var n=productos.filter(function(x){return x.rubro_id===r.id;}).length;
          var nom=String(r.nombre||'');nom=nom===nom.toUpperCase()?nom.charAt(0)+nom.slice(1).toLowerCase():nom;
          return React.createElement('button',{key:r.id,style:sChip(String(rubroActivo)===String(r.id)),onClick:function(){setRubroActivo(r.id);}},nom+' ('+n+')');
        })
      )
    ),

    // ── Grilla de productos ──
    React.createElement('div',{style:{maxWidth:1080,margin:'0 auto',padding:'14px 20px 40px'}},
      productosFiltrados.length===0&&React.createElement('div',{style:{textAlign:'center',color:COLORES.textoSuave,padding:'60px 20px',fontSize:14}},
        busca?'No encontramos productos con esa búsqueda.':'No hay productos disponibles en esta sección por ahora.'
      ),
      React.createElement('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(165px,1fr))',gap:16}},
        productosFiltrados.map(function(p){
          var enCarro=carrito.find(function(i){return i.producto_id===p.id;});
          var sinStock=p.stock_disponible<=0;
          return React.createElement('div',{key:p.id,className:'pm-card',style:{background:COLORES.fondoCard,borderRadius:14,border:'1px solid '+COLORES.borde,overflow:'hidden',display:'flex',flexDirection:'column',boxShadow:'0 2px 8px rgba(43,46,32,0.06)',opacity:sinStock?0.55:1}},
            React.createElement('div',{onClick:function(){setFichaId(p.id);setFFoto(0);setFZoom(false);},style:{aspectRatio:'1/1',cursor:'pointer',background:COLORES.verdeClaro,display:'flex',alignItems:'center',justifyContent:'center',fontSize:38,overflow:'hidden'}},
              p.foto_url?React.createElement('img',{src:p.foto_url,style:{width:'100%',height:'100%',objectFit:'cover'},onError:function(e){e.target.style.display='none';}}):iconoRubro((rubros.find(function(r){return r.id===p.rubro_id;})||{}).nombre)
            ),
            React.createElement('div',{style:{padding:'10px 12px',display:'flex',flexDirection:'column',flex:1,gap:6}},
              React.createElement('div',{onClick:function(){setFichaId(p.id);setFFoto(0);setFZoom(false);},style:{fontWeight:700,fontSize:13,lineHeight:1.25,cursor:'pointer'}},p.nombre),
              p.presentacion&&React.createElement('div',{style:{fontSize:11,color:COLORES.textoSuave}},p.presentacion),

              React.createElement('div',{style:{marginTop:'auto',display:'flex',alignItems:'baseline',gap:4}},
                React.createElement('span',{style:{fontFamily:'Bebas Neue',fontSize:19,color:COLORES.verde}},formatoCLP(p.precio)),
                React.createElement('span',{style:{fontSize:11,color:COLORES.textoSuave}},unidadLabel(p.unidad_venta))
              ),
              sinStock?React.createElement('div',{style:{fontSize:11,fontWeight:700,color:COLORES.peligro,textAlign:'center',padding:'8px 0'}},'Agotado'):
              (enCarro?React.createElement('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',background:COLORES.verdeClaro,borderRadius:8,padding:'4px 6px'}},
                React.createElement('button',{onClick:function(){cambiarCantidad(p.id,-pasoCantidad(p.unidad_venta));},style:{background:COLORES.verde,color:'#fff',border:'none',borderRadius:6,width:26,height:26,fontSize:16,cursor:'pointer',lineHeight:'26px',padding:0}},'−'),
                React.createElement('span',{style:{fontSize:12,fontWeight:700}},enCarro.cantidad+(p.unidad_venta==='kg'?' kg':'')),
                React.createElement('button',{onClick:function(){cambiarCantidad(p.id,pasoCantidad(p.unidad_venta));},style:{background:COLORES.verde,color:'#fff',border:'none',borderRadius:6,width:26,height:26,fontSize:16,cursor:'pointer',lineHeight:'26px',padding:0}},'+')
              ):React.createElement('button',{onClick:function(){agregarAlCarrito(p);},style:{background:COLORES.verde,color:'#fff',border:'none',borderRadius:8,padding:'8px 0',fontSize:12,fontWeight:700,cursor:'pointer'}},'Agregar al carrito'))
            )
          );
        })
      )
    ),

    // ── Ficha del producto (12-12-2026): foto en tamaño completo con zoom, galería y datos ──
    (function(){var p=productos.find(function(x){return x.id===fichaId;});if(!p)return null;
      var fotos=[];if(p.foto_url)fotos.push(p.foto_url);(p.fotos||[]).forEach(function(u){if(u&&fotos.indexOf(u)<0)fotos.push(u);});
      var foto=fotos[fFoto]||fotos[0];var enCarro=carrito.find(function(i){return i.producto_id===p.id;});var sinStock=p.stock_disponible<=0;
      var rub=(rubros.find(function(r){return r.id===p.rubro_id;})||{}).nombre||'';
      var carac=String(p.caracteristicas||'').split(/\n+/).map(function(x){return x.replace(/^[-•*\s]+/,'').trim();}).filter(Boolean);
      var datos=[['Marca',p.marca],['Origen',p.origen],['Presentación',p.presentacion],['Se vende',p.unidad_venta==='kg'?'Por kilo':p.unidad_venta==='paquete'?'Por paquete':'Por unidad']].filter(function(d){return d[1];});
      function mover(e){var r=e.currentTarget.getBoundingClientRect();setFOrig(((e.clientX-r.left)/r.width*100)+'% '+((e.clientY-r.top)/r.height*100)+'%');}
      var E=React.createElement;
      return E('div',{onClick:function(e){if(e.target===e.currentTarget)setFichaId(null);},style:{position:'fixed',inset:0,zIndex:120,background:'rgba(20,22,15,.6)',display:'flex',alignItems:'flex-start',justifyContent:'center',overflowY:'auto',padding:'max(16px,env(safe-area-inset-top)) 12px 24px'}},
        E('div',{style:{position:'relative',width:'100%',maxWidth:920,background:'#fff',borderRadius:18,overflow:'hidden',display:'flex',flexWrap:'wrap',boxShadow:'0 30px 70px rgba(0,0,0,.35)'}},
          E('button',{onClick:function(){setFichaId(null);},style:{position:'absolute',top:12,right:12,zIndex:3,width:36,height:36,borderRadius:'50%',border:0,background:'rgba(255,255,255,.95)',boxShadow:'0 2px 10px rgba(0,0,0,.18)',fontSize:20,cursor:'pointer'}},'×'),
          E('div',{style:{flex:'1 1 360px',minWidth:0,background:'#f6f4ee',padding:14,display:'flex',flexDirection:'column',gap:10}},
            foto?E('div',{onClick:function(e){mover(e);setFZoom(!fZoom);},onMouseMove:fZoom?mover:undefined,style:{aspectRatio:'1/1',borderRadius:12,overflow:'hidden',background:'#fff',cursor:fZoom?'zoom-out':'zoom-in'}},
              E('img',{src:foto,alt:p.nombre,style:{width:'100%',height:'100%',objectFit:'contain',display:'block',transformOrigin:fOrig,transform:fZoom?'scale(2.4)':'none',transition:'transform .15s'}})):
              E('div',{style:{aspectRatio:'1/1',display:'flex',alignItems:'center',justifyContent:'center',fontSize:80}},iconoRubro(rub)),
            fotos.length>1&&E('div',{style:{display:'flex',gap:8,overflowX:'auto'}},fotos.map(function(u,i){return E('button',{key:u,onClick:function(){setFFoto(i);setFZoom(false);},style:{flex:'0 0 60px',height:60,padding:0,borderRadius:10,overflow:'hidden',border:'2px solid '+(i===fFoto?COLORES.dorado:'transparent'),background:'#fff',cursor:'pointer'}},E('img',{src:u,alt:'',style:{width:'100%',height:'100%',objectFit:'cover'}}));}))),
          E('div',{style:{flex:'1 1 320px',minWidth:0,padding:'22px 22px 20px',display:'flex',flexDirection:'column',gap:12}},
            rub&&E('div',{style:{fontSize:10.5,fontWeight:800,letterSpacing:1.3,textTransform:'uppercase',color:'#a08530'}},rub),
            E('div',{style:{fontFamily:'Bebas Neue',fontSize:34,lineHeight:1,letterSpacing:1,color:COLORES.oscuro}},p.nombre),
            E('div',{style:{display:'flex',alignItems:'baseline',gap:8}},E('span',{style:{fontFamily:'Bebas Neue',fontSize:38,color:COLORES.verde,lineHeight:1}},formatoCLP(p.precio)),E('span',{style:{fontSize:13,color:COLORES.textoSuave}},unidadLabel(p.unidad_venta))),
            p.descripcion&&E('div',{style:{fontSize:14,lineHeight:1.6,color:'#4a4d3c',whiteSpace:'pre-line'}},p.descripcion),
            carac.length>0&&E('ul',{style:{margin:0,paddingLeft:18,display:'flex',flexDirection:'column',gap:4,fontSize:13.5,color:'#3d402f'}},carac.map(function(c,i){return E('li',{key:i},c);})),
            datos.length>0&&E('div',{style:{borderTop:'1px solid '+COLORES.borde}},datos.map(function(d){return E('div',{key:d[0],style:{display:'flex',justifyContent:'space-between',gap:12,padding:'8px 0',borderBottom:'1px solid '+COLORES.borde,fontSize:13}},E('span',{style:{color:COLORES.textoSuave}},d[0]),E('b',null,d[1]));})),
            E('div',{style:{marginTop:'auto',paddingTop:6}},
              sinStock?E('div',{style:{fontWeight:700,color:COLORES.peligro}},'Agotado por ahora'):
              enCarro?E('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',background:COLORES.verdeClaro,borderRadius:12,padding:'8px 10px'}},
                E('button',{onClick:function(){cambiarCantidad(p.id,-pasoCantidad(p.unidad_venta));},style:{background:COLORES.verde,color:'#fff',border:'none',borderRadius:8,width:38,height:38,fontSize:20,cursor:'pointer'}},'−'),
                E('span',{style:{fontWeight:800}},enCarro.cantidad+(p.unidad_venta==='kg'?' kg':'')+' en el carrito'),
                E('button',{onClick:function(){cambiarCantidad(p.id,pasoCantidad(p.unidad_venta));},style:{background:COLORES.verde,color:'#fff',border:'none',borderRadius:8,width:38,height:38,fontSize:20,cursor:'pointer'}},'+')):
              E('button',{onClick:function(){agregarAlCarrito(p);},style:{width:'100%',background:COLORES.verde,color:'#fff',border:'none',borderRadius:12,padding:'14px 0',fontSize:15,fontWeight:800,cursor:'pointer'}},'Agregar al carrito')))));
    })(),

    // ── Pie de la tienda: datos de la empresa y textos legales ──
    React.createElement('footer',{style:{background:COLORES.oscuro,color:'rgba(255,255,255,.75)',marginTop:20,padding:'28px 20px 34px',fontSize:12.5,lineHeight:1.7}},
      React.createElement('div',{style:{maxWidth:960,margin:'0 auto',display:'flex',flexWrap:'wrap',gap:'22px 40px',justifyContent:'space-between'}},
        React.createElement('div',{style:{minWidth:0}},
          React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:2,color:COLORES.dorado}},'PGSO MARKET'),
          React.createElement('div',null,empresa.razon||'TransPgso SpA',empresa.rut?' · RUT '+empresa.rut:''),
          empresa.direccion&&React.createElement('div',null,empresa.direccion),
          empresa.despacho&&React.createElement('div',{style:{marginTop:6,maxWidth:340}},empresa.despacho)),
        React.createElement('div',null,
          React.createElement('div',{style:{fontWeight:800,color:'#fff',marginBottom:4,letterSpacing:1,fontSize:11}},'CONTACTO'),
          empresa.email&&React.createElement('div',{style:{userSelect:'all'}},empresa.email),
          empresa.telefono&&React.createElement('div',{style:{userSelect:'all'}},empresa.telefono),
          empresa.whatsapp&&React.createElement('a',{href:'https://wa.me/'+empresa.whatsapp,target:'_blank',rel:'noopener',style:{color:COLORES.dorado,fontWeight:700,textDecoration:'none'}},'Escríbenos por WhatsApp'),
          empresa.instagram&&React.createElement('div',null,React.createElement('a',{href:'https://instagram.com/'+empresa.instagram,target:'_blank',rel:'noopener',style:{color:COLORES.dorado,textDecoration:'none'}},'@'+empresa.instagram))),
        React.createElement('div',null,
          React.createElement('div',{style:{fontWeight:800,color:'#fff',marginBottom:4,letterSpacing:1,fontSize:11}},'INFORMACIÓN'),
          [['terminos','Términos y condiciones'],['despacho','Despacho y devoluciones'],['privacidad','Política de privacidad']].map(function(x){return React.createElement('div',{key:x[0]},React.createElement('a',{href:'#',onClick:function(e){e.preventDefault();setLegalVer(x[0]);},style:{color:'rgba(255,255,255,.85)',textDecoration:'none'}},x[1]));}),
          misPedidos.length>0&&React.createElement('div',null,React.createElement('a',{href:'#',onClick:function(e){e.preventDefault();setPanel('mispedidos');},style:{color:'rgba(255,255,255,.85)',textDecoration:'none'}},'Mis pedidos')))),
      React.createElement('div',{style:{maxWidth:960,margin:'18px auto 0',paddingTop:14,borderTop:'1px solid rgba(255,255,255,.1)',fontSize:11,color:'rgba(255,255,255,.5)'}},'© '+new Date().getFullYear()+' '+(empresa.razon||'TransPgso SpA')+'. Precios en pesos chilenos con IVA incluido.')),

    // ── Barra fija de carrito cuando hay items y el panel está cerrado ──
    cantidadItems>0&&!panel&&React.createElement('div',{style:{position:'fixed',left:0,right:0,bottom:0,padding:'14px 20px',paddingBottom:'max(14px,env(safe-area-inset-bottom))',background:'#fff',borderTop:'1px solid '+COLORES.borde,boxShadow:'0 -4px 16px rgba(0,0,0,0.08)',zIndex:60}},
      React.createElement('div',{style:{maxWidth:960,margin:'0 auto',display:'flex',alignItems:'center',justifyContent:'space-between',gap:14}},
        React.createElement('div',null,
          React.createElement('div',{style:{fontSize:10,color:COLORES.textoSuave,letterSpacing:1,textTransform:'uppercase'}},cantidadItems+' producto'+(cantidadItems!==1?'s':'')),
          React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:20,color:COLORES.verde}},formatoCLP(totalCarrito))
        ),
        React.createElement('button',{style:sBtnPrimario,onClick:function(){setPanel('carrito');}},'Ver carrito →')
      )
    ),

    // ── Panel: CARRITO ──
    panel==='carrito'&&React.createElement(PanelOverlay,{onClose:function(){setPanel(null);},titulo:'Tu carrito'},
      carrito.length===0?React.createElement('div',{style:{textAlign:'center',color:COLORES.textoSuave,padding:'40px 0'}},'Tu carrito está vacío.'):
      React.createElement(React.Fragment,null,
        React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:10,marginBottom:16}},
          carrito.map(function(i){
            return React.createElement('div',{key:i.producto_id,style:{display:'flex',alignItems:'center',gap:10,padding:'10px 0',borderBottom:'1px solid '+COLORES.borde}},
              React.createElement('div',{style:{flex:1}},
                React.createElement('div',{style:{fontWeight:700,fontSize:13}},i.nombre),
                React.createElement('div',{style:{fontSize:11,color:COLORES.textoSuave}},formatoCLP(i.precio)+' '+unidadLabel(i.unidad_venta))
              ),
              React.createElement('button',{onClick:function(){cambiarCantidad(i.producto_id,-pasoCantidad(i.unidad_venta));},style:{background:COLORES.verdeClaro,color:COLORES.verde,border:'none',borderRadius:6,width:26,height:26,fontSize:16,cursor:'pointer',padding:0}},'−'),
              React.createElement('span',{style:{fontSize:13,fontWeight:700,minWidth:34,textAlign:'center'}},i.cantidad+(i.unidad_venta==='kg'?'kg':'')),
              React.createElement('button',{onClick:function(){cambiarCantidad(i.producto_id,pasoCantidad(i.unidad_venta));},style:{background:COLORES.verdeClaro,color:COLORES.verde,border:'none',borderRadius:6,width:26,height:26,fontSize:16,cursor:'pointer',padding:0}},'+'),
              React.createElement('div',{style:{fontWeight:700,fontSize:13,minWidth:70,textAlign:'right'}},formatoCLP(i.precio*i.cantidad)),
              React.createElement('button',{onClick:function(){quitarDelCarrito(i.producto_id);},style:{background:'none',border:'none',color:COLORES.peligro,fontSize:16,cursor:'pointer',padding:'0 4px'}},'✕')
            );
          })
        ),
        React.createElement('div',{style:{display:'flex',justifyContent:'space-between',fontFamily:'Bebas Neue',fontSize:20,color:COLORES.verde,padding:'10px 0',borderTop:'2px solid '+COLORES.oscuro,marginBottom:16}},
          React.createElement('span',null,'SUBTOTAL'),React.createElement('span',null,formatoCLP(totalCarrito))
        ),
        React.createElement('div',{style:{fontSize:12,color:COLORES.textoSuave,marginTop:-8,marginBottom:14}},'El envío se calcula según la distancia a tu dirección'+(+DESP.gratisDesde>0?' (gratis sobre '+formatoCLP(DESP.gratisDesde)+')':'')+'.'),
        faltaMinimo&&React.createElement('div',{style:{background:'#fff6e0',color:'#8a6d1f',borderRadius:8,padding:'10px 12px',fontSize:12.5,marginBottom:12,fontWeight:600}},'La compra mínima es de '+formatoCLP(DESP.minimoCompra)+'. Te faltan '+formatoCLP(DESP.minimoCompra-totalCarrito)+'.'),
        React.createElement('button',{style:Object.assign({},sBtnPrimario,{width:'100%',opacity:tiendaAbierta&&!faltaMinimo?1:0.5}),disabled:!tiendaAbierta||faltaMinimo,onClick:function(){setPanel('checkout');}},tiendaAbierta?'Continuar con el pedido →':'Tienda cerrada')
      )
    ),

    // ── Panel: CHECKOUT ──
    panel==='checkout'&&React.createElement(PanelOverlay,{onClose:function(){setPanel(null);},titulo:'Datos de entrega y pago'},
      React.createElement('div',null,
        React.createElement('label',{style:sLabel},'Nombre completo'),
        React.createElement('input',{style:sInput,value:form.nombre,onChange:function(e){setForm(Object.assign({},form,{nombre:e.target.value}));},placeholder:'Ej: María Pérez'}),
        React.createElement('label',{style:sLabel},'Teléfono'),
        React.createElement('input',{style:sInput,value:form.telefono,onChange:function(e){setForm(Object.assign({},form,{telefono:e.target.value}));},placeholder:'+56 9 1234 5678'}),
        React.createElement('label',{style:sLabel},'Dirección'),
        React.createElement('input',{style:sInput,value:form.direccion,onChange:function(e){setForm(Object.assign({},form,{direccion:e.target.value}));},placeholder:'Calle, número, depto/casa'}),
        React.createElement('label',{style:sLabel},'Comuna'),
        React.createElement('select',{style:sInput,value:form.comuna,onChange:function(e){setForm(Object.assign({},form,{comuna:e.target.value}));}},
          React.createElement('option',{value:''},'Selecciona tu comuna'),
          COMUNAS_CHILE.filter(function(c){return c.indexOf('PERIFERIA')===-1&&!comunasNoSet[normCom(c)];}).map(function(c){return React.createElement('option',{key:c,value:c},c);})
        ),
        React.createElement('label',{style:sLabel},'Referencia (opcional)'),
        React.createElement('input',{style:sInput,value:form.referencia,onChange:function(e){setForm(Object.assign({},form,{referencia:e.target.value}));},placeholder:'Ej: Portón negro, casa del fondo'}),

        React.createElement('div',{style:{background:'#fff',border:'1px solid '+COLORES.borde,borderRadius:10,padding:'12px 14px',marginBottom:14,fontSize:13}},
          React.createElement('div',{style:{display:'flex',justifyContent:'space-between',padding:'3px 0'}},React.createElement('span',null,'Productos'),React.createElement('b',null,formatoCLP(totalCarrito))),
          React.createElement('div',{style:{display:'flex',justifyContent:'space-between',padding:'3px 0',gap:10}},
            React.createElement('span',null,'Envío'+(cot.e==='ok'?' ('+String(cot.km).replace('.',',')+' km)':'')),
            React.createElement('b',{style:{color:cot.e==='err'?COLORES.peligro:COLORES.texto,textAlign:'right'}},cot.e==='ok'?(envioCot===0?'Gratis':formatoCLP(envioCot)):cot.e==='calc'?'Calculando…':cot.e==='err'?'—':'Ingresa tu dirección')),
          cot.e==='err'&&React.createElement('div',{style:{color:COLORES.peligro,fontSize:12,marginTop:4}},cot.msg),
          cot.e==='ok'&&cot.dirG&&React.createElement('div',{style:{color:COLORES.textoSuave,fontSize:11.5,marginTop:4}},'Entrega en: '+cot.dirG)),
        React.createElement('div',{style:{background:COLORES.verdeClaro,border:'1px solid '+COLORES.verde,borderRadius:10,padding:14,marginTop:6,marginBottom:16}},
          React.createElement('div',{style:{fontWeight:700,fontSize:12,color:COLORES.verde,marginBottom:8,letterSpacing:0.5}},'PAGO POR TRANSFERENCIA'),
          renderDatosBancarios(configTienda&&configTienda.datosBancarios),
          React.createElement('div',{style:{fontSize:11,color:COLORES.textoSuave,marginTop:8}},'Envía tu pedido y adjunta el comprobante (opcional). Un encargado confirmará tu pago y ahí despachamos tu pedido.'+(empresa.despacho?' '+empresa.despacho:''))
        ),

        React.createElement('label',{style:sLabel},'Adjuntar comprobante (opcional)'),
        React.createElement('input',{type:'file',accept:'image/*,.pdf',style:{marginBottom:16},onChange:function(e){setComprobante(e.target.files&&e.target.files[0]?e.target.files[0]:null);}}),

        React.createElement('label',{style:{display:'flex',gap:10,alignItems:'flex-start',fontSize:12.5,lineHeight:1.45,marginBottom:14,cursor:'pointer'}},
          React.createElement('input',{type:'checkbox',checked:acepta,onChange:function(e){setAcepta(e.target.checked);},style:{width:18,height:18,marginTop:1,flexShrink:0}}),
          React.createElement('span',null,'Acepto los ',React.createElement('a',{href:'#',onClick:function(e){e.preventDefault();setLegalVer('terminos');},style:{color:COLORES.verde,fontWeight:700}},'términos y condiciones'),', la ',React.createElement('a',{href:'#',onClick:function(e){e.preventDefault();setLegalVer('despacho');},style:{color:COLORES.verde,fontWeight:700}},'política de despacho y devoluciones'),' y la ',React.createElement('a',{href:'#',onClick:function(e){e.preventDefault();setLegalVer('privacidad');},style:{color:COLORES.verde,fontWeight:700}},'política de privacidad'),'.')),
        errorPedido&&React.createElement('div',{style:{background:'#fdecec',color:COLORES.peligro,borderRadius:8,padding:'10px 12px',fontSize:12,marginBottom:14,fontWeight:600}},errorPedido),

        React.createElement('div',{style:{display:'flex',justifyContent:'space-between',fontFamily:'Bebas Neue',fontSize:20,color:COLORES.verde,padding:'10px 0',borderTop:'2px solid '+COLORES.oscuro,marginBottom:16}},
          React.createElement('span',null,'TOTAL A PAGAR'),React.createElement('span',null,envioCot==null?formatoCLP(totalCarrito)+' + envío':formatoCLP(totalCarrito+envioCot))
        ),
        React.createElement('button',{style:Object.assign({},sBtnPrimario,{width:'100%',opacity:enviando||cot.e!=='ok'?0.6:1}),disabled:enviando,onClick:confirmarPedido},enviando?'Enviando pedido...':'Confirmar pedido')
      )
    ),

    // ── Panel: CONFIRMACIÓN ──
    panel==='confirmacion'&&pedidoOk&&React.createElement(PanelOverlay,{onClose:function(){setPanel(null);},titulo:'Pedido recibido',ocultarVolver:true},
      React.createElement('div',{style:{textAlign:'center',padding:'6px 0 24px'}},
        React.createElement('div',{style:{width:64,height:64,borderRadius:'50%',background:COLORES.verdeClaro,border:'2px solid '+COLORES.verde,margin:'0 auto 12px',display:'flex',alignItems:'center',justifyContent:'center'}},
          React.createElement('svg',{width:30,height:30,viewBox:'0 0 24 24',fill:'none',stroke:COLORES.verde,strokeWidth:3,strokeLinecap:'round',strokeLinejoin:'round'},React.createElement('path',{d:'M5 12l5 5L20 7'}))),
        React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:30,letterSpacing:1,color:COLORES.oscuro}},'Pedido N° '+pedidoOk.id),
        React.createElement('div',{style:{fontSize:14,color:COLORES.texto,marginBottom:6}},'Total a transferir: ',React.createElement('b',null,formatoCLP(pedidoOk.total))),
        React.createElement('div',{style:{fontSize:13,color:COLORES.textoSuave,marginBottom:16,lineHeight:1.5}},'Si aún no transfieres, usa los datos de abajo e indica tu número de pedido en el comentario. Cuando confirmemos tu pago, preparamos y despachamos tu pedido.'),
        React.createElement('div',{style:{textAlign:'left',background:COLORES.verdeClaro,borderRadius:10,padding:12,marginBottom:16}},renderDatosBancarios(configTienda&&configTienda.datosBancarios)),
        pedidoOk.token&&React.createElement('div',{style:{textAlign:'left',background:'#fff',border:'1px solid '+COLORES.borde,borderRadius:10,padding:12,marginBottom:16}},
          React.createElement('div',{style:sLabel},'Enlace para seguir tu pedido'),
          React.createElement('div',{style:{fontSize:12,wordBreak:'break-all',color:COLORES.texto,userSelect:'all'}},urlPedido(pedidoOk.id,pedidoOk.token)),
          React.createElement('div',{style:{display:'flex',gap:8,marginTop:10,flexWrap:'wrap'}},
            React.createElement('button',{style:Object.assign({},sBtnSecundario,{padding:'8px 14px',fontSize:12}),onClick:function(){var u=urlPedido(pedidoOk.id,pedidoOk.token);try{navigator.clipboard.writeText(u).then(function(){setCopiado(true);setTimeout(function(){setCopiado(false);},2000);},function(){});}catch(e){}}},copiado?'Copiado':'Copiar enlace'),
            React.createElement('a',{href:'https://wa.me/?text='+encodeURIComponent('Mi pedido Pgso Market N° '+pedidoOk.id+': '+urlPedido(pedidoOk.id,pedidoOk.token)),target:'_blank',rel:'noopener',style:Object.assign({},sBtnSecundario,{padding:'8px 14px',fontSize:12,textDecoration:'none'})},'Guardar en WhatsApp'))),
        React.createElement('div',{style:{display:'flex',gap:8,justifyContent:'center',flexWrap:'wrap'}},
          pedidoOk.token&&React.createElement('button',{style:sBtnPrimario,onClick:function(){abrirSeguimiento(pedidoOk.id,pedidoOk.token);}},'Ver estado del pedido'),
          React.createElement('button',{style:sBtnSecundario,onClick:function(){setPanel(null);}},'Seguir comprando'))
      )
    ),

    // ── Mis pedidos (los guardados en este dispositivo) ──
    panel==='mispedidos'&&React.createElement(PanelOverlay,{onClose:function(){setPanel(null);},titulo:'Mis pedidos'},
      misPedidos.length===0?React.createElement('div',{style:{color:COLORES.textoSuave,fontSize:13}},'No hay pedidos guardados en este dispositivo.'):
      misPedidos.map(function(m){return React.createElement('button',{key:m.id,onClick:function(){abrirSeguimiento(m.id,m.t);},style:{display:'flex',width:'100%',justifyContent:'space-between',alignItems:'center',gap:10,padding:'12px 14px',marginBottom:8,borderRadius:10,border:'1px solid '+COLORES.borde,background:'#fff',cursor:'pointer',fontFamily:'DM Sans',textAlign:'left'}},
        React.createElement('div',null,React.createElement('div',{style:{fontWeight:800}},'Pedido N° '+m.id),React.createElement('div',{style:{fontSize:11.5,color:COLORES.textoSuave}},new Date(m.fecha).toLocaleDateString('es-CL'))),
        React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:20,color:COLORES.verde}},formatoCLP(m.total)));})),

    // ── Textos legales ──
    legalVer&&React.createElement(PanelOverlay,{onClose:function(){setLegalVer(null);},titulo:{terminos:'Términos y condiciones',despacho:'Despacho y devoluciones',privacidad:'Política de privacidad'}[legalVer]},
      React.createElement('div',{style:{fontSize:13.5,lineHeight:1.65,color:COLORES.texto,whiteSpace:'pre-line'}},legales[legalVer]||'Cargando…'),
      legales.actualizado&&React.createElement('div',{style:{fontSize:11,color:COLORES.textoSuave,marginTop:16}},'Última actualización: '+legales.actualizado.split('-').reverse().join('-')))
  );

  // ── Subcomponente: panel deslizante genérico (carrito/checkout/confirmación) ──
  function PanelOverlay(props){
    return React.createElement('div',{style:{position:'fixed',inset:0,background:'rgba(43,46,32,0.5)',zIndex:100,display:'flex',justifyContent:'flex-end'},onClick:function(e){if(e.target===e.currentTarget)props.onClose();}},
      React.createElement('div',{style:{width:'min(420px,100%)',height:'100%',background:COLORES.fondo,boxShadow:'-8px 0 24px rgba(0,0,0,0.2)',display:'flex',flexDirection:'column',overflow:'hidden'}},
        React.createElement('div',{style:{background:'linear-gradient(135deg,'+COLORES.oscuro+','+COLORES.oscuroMed+')',padding:'16px 20px',paddingTop:'max(16px,env(safe-area-inset-top))',display:'flex',alignItems:'center',justifyContent:'space-between',borderBottom:'3px solid '+COLORES.dorado}},
          React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:19,letterSpacing:1,color:'#fff'}},props.titulo),
          React.createElement('button',{onClick:props.onClose,style:{background:'none',border:'none',color:COLORES.dorado,fontSize:20,cursor:'pointer'}},'✕')
        ),
        React.createElement('div',{style:{flex:1,overflowY:'auto',padding:'18px 20px'}},props.children)
      )
    );
  }

  function renderDatosBancarios(d){
    if(!d||!d.numero){
      return React.createElement('div',{style:{fontSize:12,color:COLORES.textoSuave}},'Los datos de la cuenta te los confirmaremos apenas recibamos tu pedido.');
    }
    return React.createElement('div',{style:{fontSize:12,lineHeight:1.6,color:COLORES.texto}},
      React.createElement('div',null,React.createElement('strong',null,'Banco: '),d.banco||'—'),
      React.createElement('div',null,React.createElement('strong',null,'Tipo de cuenta: '),d.tipoCuenta||'—'),
      React.createElement('div',null,React.createElement('strong',null,'N° de cuenta: '),d.numero||'—'),
      React.createElement('div',null,React.createElement('strong',null,'RUT: '),d.rut||'—'),
      React.createElement('div',null,React.createElement('strong',null,'Titular: '),d.titular||'—'),
      d.email&&React.createElement('div',null,React.createElement('strong',null,'Email: '),d.email)
    );
  }
}

window.MarketPublico=MarketPublico;
})();
