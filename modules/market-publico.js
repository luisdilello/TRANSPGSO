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

// 12-12-2026: datos de transferencia con botones para copiar (uno a uno o todo junto, para pegar en el banco).
function copiarTexto(t){
  try{if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(t).then(function(){return true;},function(){return fallback();});}catch(e){}
  return Promise.resolve(fallback());
  function fallback(){try{var ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:-1000px;opacity:0';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,t.length);var ok=document.execCommand('copy');ta.remove();return ok;}catch(e){return false;}}
}
function DatosTransferencia(props){
  var d=props.datos||{},E=React.createElement;
  var _c=useState(''),cop=_c[0],setCop=_c[1];
  if(!d.numero)return E('div',{style:{fontSize:12.5,color:COLORES.textoSuave}},'Te enviaremos los datos de la cuenta apenas recibamos tu pedido.');
  var filas=[['Nombre',d.titular],['RUT',d.rut],['Banco',d.banco],['Tipo de cuenta',d.tipoCuenta],['N° de cuenta',d.numero],['Email',d.email]].filter(function(f){return f[1];});
  if(props.monto)filas.push(['Monto',formatoCLP(props.monto)]);
  if(props.pedido)filas.push(['Comentario','Pedido '+props.pedido]);
  function copiar(k,t){copiarTexto(t).then(function(ok){setCop(ok?k:'x');setTimeout(function(){setCop('');},1800);});}
  var todo=filas.map(function(f){return f[0]+': '+f[1];}).join('\n');
  return E('div',null,
    E('div',{style:{borderRadius:12,overflow:'hidden',border:'1px solid '+COLORES.borde,background:'#fff'}},
      filas.map(function(f,i){var val=f[0]==='Monto'?String(props.monto):f[0]==='N° de cuenta'?String(f[1]).replace(/[^0-9kK]/g,''):String(f[1]);
        return E('div',{key:f[0],style:{display:'flex',alignItems:'center',gap:10,padding:'9px 12px',borderTop:i?'1px solid '+COLORES.borde:'none'}},
          E('div',{style:{flex:1,minWidth:0}},E('div',{style:{fontSize:10.5,fontWeight:800,letterSpacing:.8,color:COLORES.textoSuave,textTransform:'uppercase'}},f[0]),E('div',{style:{fontSize:14,fontWeight:700,color:COLORES.texto,wordBreak:'break-all',userSelect:'all'}},f[1])),
          E('button',{type:'button',onClick:function(){copiar(f[0],val);},style:{flexShrink:0,border:'1px solid '+(cop===f[0]?COLORES.exito:COLORES.borde),background:cop===f[0]?COLORES.verdeClaro:'#fff',color:cop===f[0]?COLORES.exito:COLORES.texto,borderRadius:8,padding:'7px 10px',fontSize:12,fontWeight:800,cursor:'pointer',fontFamily:'DM Sans',minWidth:74}},cop===f[0]?'Copiado':'Copiar'));})),
    E('button',{type:'button',onClick:function(){copiar('todo',todo);},style:{marginTop:10,width:'100%',border:'none',borderRadius:10,padding:'12px',fontSize:14,fontWeight:800,cursor:'pointer',fontFamily:'DM Sans',background:cop==='todo'?COLORES.exito:COLORES.oscuro,color:cop==='todo'?'#fff':COLORES.dorado}},cop==='todo'?'Datos copiados: pégalos en tu banco':'Copiar todos los datos'),
    cop==='x'&&E('div',{style:{fontSize:12,color:COLORES.peligro,marginTop:6}},'No se pudo copiar. Mantén presionado el dato para copiarlo.'));
}

// 13-12-2026: dirección con sugerencias reales de Google mientras el cliente escribe.
// Usa Places (nuevo) si está disponible en la llave; si no, el Places clásico; si no, el geocodificador.
var RM_BOUNDS={south:-33.8,west:-71.0,north:-33.15,east:-70.4}; // Gran Santiago
function normC(t){return String(t||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();}
function AutocompletarDireccion(props){
  var E=React.createElement;
  var _s=useState([]),sug=_s[0],setSug=_s[1];
  var _a=useState(false),abierto=_a[0],setAbierto=_a[1];
  var _b=useState(false),buscando=_b[0],setBuscando=_b[1];
  var tRef=React.useRef(null),tokRef=React.useRef(null),libRef=React.useRef(null),pidRef=React.useRef(0);
  function lib(){
    if(libRef.current)return Promise.resolve(libRef.current);
    var G=window.google&&window.google.maps;if(!G)return Promise.resolve({modo:'nada'});
    var p=G.importLibrary?G.importLibrary('places').then(function(L){return L&&L.AutocompleteSuggestion?{modo:'nuevo',L:L}:(G.places&&G.places.AutocompleteService?{modo:'clasico'}:{modo:'geo'});},function(){return {modo:'geo'};}):Promise.resolve({modo:'geo'});
    return p.then(function(r){libRef.current=r;return r;});
  }
  function conTiempo(p,ms){return Promise.race([p,new Promise(function(_,j){setTimeout(function(){j(new Error('tiempo'));},ms);})]);}
  function porNuevo(L,txt){
    if(!tokRef.current)tokRef.current=new L.AutocompleteSessionToken();
    return conTiempo(L.AutocompleteSuggestion.fetchAutocompleteSuggestions({input:txt,sessionToken:tokRef.current,includedRegionCodes:['cl'],locationRestriction:RM_BOUNDS,language:'es',region:'cl'}),5000).then(function(r){
      return (r.suggestions||[]).filter(function(x){return x.placePrediction;}).slice(0,5).map(function(x){var pp=x.placePrediction;return {t1:pp.mainText?pp.mainText.text:String(pp.text&&pp.text.text||''),t2:pp.secondaryText?pp.secondaryText.text:'',pp:pp};});});
  }
  function porClasico(txt){var G=window.google.maps;
    return conTiempo(new Promise(function(res,rej){new G.places.AutocompleteService().getPlacePredictions({input:txt,componentRestrictions:{country:'cl'},bounds:RM_BOUNDS,strictBounds:true,types:['address']},function(r,st){if(st==='OK'||st==='ZERO_RESULTS')res((r||[]).slice(0,5).map(function(x){return {t1:x.structured_formatting.main_text,t2:x.structured_formatting.secondary_text,placeId:x.place_id};}));else rej(new Error(st));});}),5000);
  }
  function porGeo(txt){var G=window.google.maps;
    return conTiempo(new Promise(function(res){new G.Geocoder().geocode({address:txt+', Región Metropolitana, Chile',region:'CL',bounds:RM_BOUNDS,componentRestrictions:{country:'CL'}},function(r,st){res(st==='OK'?(r||[]).filter(function(x){var l=x.geometry.location;return l.lat()<-32.9&&l.lat()>-34.3;}).slice(0,5).map(function(x){var f=x.formatted_address.split(',');return {t1:f[0],t2:f.slice(1).join(',').trim(),res:x};}):[]);});}),6000);
  }
  function buscar(txt){
    var id=++pidRef.current;setBuscando(true);
    lib().then(function(l){
      if(l.modo==='nada')return [];
      var intento=l.modo==='nuevo'?porNuevo(l.L,txt):l.modo==='clasico'?porClasico(txt):porGeo(txt);
      return intento.catch(function(){
        // si un servicio no está habilitado en la llave, se pasa al siguiente y se recuerda
        if(l.modo==='nuevo'){var G=window.google.maps;libRef.current={modo:G.places&&G.places.AutocompleteService?'clasico':'geo'};}
        else if(l.modo==='clasico')libRef.current={modo:'geo'};
        else return [];
        return libRef.current.modo==='clasico'?porClasico(txt).catch(function(){libRef.current={modo:'geo'};return porGeo(txt);}):porGeo(txt);
      });
    }).then(function(list){if(id!==pidRef.current)return;setSug(list||[]);setAbierto(true);setBuscando(false);},function(){if(id===pidRef.current){setSug([]);setBuscando(false);}});
  }
  function comunaDe(comps){
    var c=null;(comps||[]).forEach(function(x){var ty=x.types||[];var nm=x.longText||x.long_name;if(!c&&(ty.indexOf('administrative_area_level_3')>=0||ty.indexOf('locality')>=0))c=nm;});
    if(!c)return '';var n=normC(c);var hit=(props.comunas||[]).find(function(k){return normC(k)===n;});return hit||'';
  }
  function calle(comps,fallback){
    var r='',num='';(comps||[]).forEach(function(x){var ty=x.types||[];var nm=x.longText||x.long_name;if(ty.indexOf('route')>=0)r=nm;if(ty.indexOf('street_number')>=0)num=nm;});
    return r?(r+(num?' '+num:'')):fallback;
  }
  function elegir(s){
    setAbierto(false);setSug([]);
    var G=window.google.maps;
    if(s.pp){
      var pl=s.pp.toPlace();
      pl.fetchFields({fields:['addressComponents','location','formattedAddress']}).then(function(){tokRef.current=null;props.onElegir(calle(pl.addressComponents,s.t1),comunaDe(pl.addressComponents));},function(){props.onElegir(s.t1,'');});
    }else if(s.placeId){
      new G.Geocoder().geocode({placeId:s.placeId},function(r,st){var x=st==='OK'&&r&&r[0];props.onElegir(x?calle(x.address_components,s.t1):s.t1,x?comunaDe(x.address_components):'');});
    }else if(s.res){props.onElegir(calle(s.res.address_components,s.t1),comunaDe(s.res.address_components));}
  }
  return E('div',{style:{position:'relative'}},
    E('input',{style:props.style,className:props.className,value:props.value,placeholder:props.placeholder,autoComplete:'off',
      onChange:function(e){var v=e.target.value;props.onChange(v);clearTimeout(tRef.current);if(v.trim().length>=4)tRef.current=setTimeout(function(){buscar(v.trim());},350);else{setSug([]);setAbierto(false);}},
      onFocus:function(){if(sug.length)setAbierto(true);},onBlur:function(){setTimeout(function(){setAbierto(false);},200);}}),
    abierto&&(sug.length>0||buscando)&&E('div',{style:{position:'absolute',left:0,right:0,top:'calc(100% - 10px)',zIndex:20,background:'#fff',border:'1px solid '+COLORES.borde,borderRadius:12,boxShadow:'0 12px 28px rgba(0,0,0,.18)',overflow:'hidden'}},
      buscando&&!sug.length&&E('div',{style:{padding:'10px 12px',fontSize:12.5,color:COLORES.textoSuave}},'Buscando direcciones…'),
      sug.map(function(s,i){return E('button',{key:i,type:'button',onMouseDown:function(e){e.preventDefault();},onClick:function(){elegir(s);},style:{display:'flex',gap:10,alignItems:'flex-start',width:'100%',textAlign:'left',padding:'10px 12px',border:'none',borderTop:i?'1px solid '+COLORES.borde:'none',background:'#fff',cursor:'pointer',fontFamily:'DM Sans'}},
        E('svg',{width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:COLORES.verde,strokeWidth:2,style:{flexShrink:0,marginTop:2}},E('path',{d:'M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21z'}),E('circle',{cx:12,cy:9.5,r:2.5})),
        E('span',{style:{minWidth:0}},E('b',{style:{display:'block',fontSize:13.5,color:COLORES.texto}},s.t1),E('span',{style:{fontSize:11.5,color:COLORES.textoSuave}},s.t2)));}),
      E('div',{style:{padding:'5px 12px',fontSize:10,color:COLORES.textoSuave,textAlign:'right',borderTop:'1px solid '+COLORES.borde}},'Sugerencias de Google')));
}

// 12-12-2026 / 13-12-2026: seguimiento público del pedido, estilo "mis compras": fecha estimada de llegada,
// barra de avance, acciones (nota para la entrega, vecino, portería, opinar, cancelar), ayuda por WhatsApp,
// detalle de la operación con fotos, ahorro, envío, total y medio de pago, y productos recomendados.
function sumarDiasHabiles(fecha,n){var d=new Date(fecha);var c=0;while(c<n){d.setDate(d.getDate()+1);if(d.getDay()!==0)c++;}return d;}
function fechaLlegada(d){
  try{
    var base=d.confirmado_at?new Date(d.confirmado_at):new Date();
    var f=sumarDiasHabiles(base,1);
    var hoy=new Date();var man=sumarDiasHabiles(hoy,0);man.setDate(hoy.getDate()+1);
    var mismoDia=function(a,b){return a.toLocaleDateString('es-CL',{timeZone:'America/Santiago'})===b.toLocaleDateString('es-CL',{timeZone:'America/Santiago'});};
    if(mismoDia(f,hoy))return 'hoy';
    if(mismoDia(f,man))return 'mañana';
    return 'el '+f.toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long',timeZone:'America/Santiago'});
  }catch(e){return '';}
}
function SeguimientoPedido(props){
  var E=React.createElement;
  var _d=useState(undefined),d=_d[0],setD=_d[1];
  var _modal=useState(null),modal=_modal[0],setModal=_modal[1];
  var _txt=useState(''),txt=_txt[0],setTxt=_txt[1];
  var _est=useState(0),est=_est[0],setEst=_est[1];
  var _msg=useState(null),msg=_msg[0],setMsg=_msg[1];
  var _env=useState(false),enviandoA=_env[0],setEnviandoA=_env[1];
  var _det=useState(false),verDet=_det[0],setVerDet=_det[1];
  function cargar(){return db.rpc('market_seguimiento',{p_id:props.id,p_token:props.t}).then(function(r){setD(r.error?null:r.data);},function(){setD(function(x){return x===undefined?null:x;});});}
  useEffect(function(){
    var volvioMP=false;try{var q=new URLSearchParams(location.search);volvioMP=/approved|pending|in_process/.test(q.get('collection_status')||q.get('status')||'');}catch(e){}
    cargar();var iv=setInterval(cargar,volvioMP?5000:60000);return function(){clearInterval(iv);};},[props.id,props.t]);
  function accion(a,valor,ok){setEnviandoA(true);setMsg(null);
    db.rpc('market_pedido_accion',{p_id:props.id,p_token:props.t,p_accion:a,p_valor:valor||{}}).then(function(r){setEnviandoA(false);
      if(r.error){setMsg({e:1,t:r.error.message});return;}setModal(null);setMsg({t:ok});cargar();setTimeout(function(){setMsg(null);},3500);},function(){setEnviandoA(false);setMsg({e:1,t:'No se pudo guardar. Revisa tu conexión.'});});}
  function fh(iso){if(!iso)return '';try{return new Date(iso).toLocaleString('es-CL',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'America/Santiago'});}catch(e){return '';}}
  var em=props.empresa||{};
  var card={background:'#fff',borderRadius:16,border:'1px solid '+COLORES.borde,boxShadow:'0 6px 20px rgba(43,46,32,.06)',overflow:'hidden'};
  var cuerpo,lateral=null;
  if(d===undefined)cuerpo=E('div',{style:Object.assign({},card,{padding:30,textAlign:'center',color:COLORES.textoSuave})},'Buscando tu pedido…');
  else if(!d)cuerpo=E('div',{style:Object.assign({},card,{padding:30,textAlign:'center',color:COLORES.textoSuave})},'No encontramos este pedido. Revisa que el enlace esté completo.');
  else{
    var hist=d.historial||[],enRuta=null,entregado=null;hist.forEach(function(x){if(x.estado==='en_ruta'&&!enRuta)enRuta=x.at;if(x.estado==='entregado')entregado=x.at;});
    if(d.envio_estado==='entregado'&&!entregado)entregado=d.envio_at;if(d.envio_estado==='en_ruta'&&!enRuta)enRuta=d.envio_at;
    var esRet=d.tipo_entrega==='retiro';if(esRet&&d.retirado_at)entregado=d.retirado_at;
    var rech=d.estado_pago==='rechazado',esMP=d.medio==='mercadopago',pagado=d.estado_pago==='confirmado';
    var mpProceso=esMP&&/pending|in_process/.test(d.mp_status||'');
    var paso=esRet?(entregado?2:pagado?1:0):(entregado?3:enRuta?2:pagado?1:0);
    var titulo=entregado?(esRet?'Retiraste tu compra':'Tu compra llegó'):rech?(d.cancelado_cliente?'Cancelaste esta compra':'Pago no confirmado'):enRuta?'Tu compra va en camino':pagado?(esRet?'Tu compra estará lista para retirar':d.envio_estado==='reprogramado'?'Reprogramamos tu entrega':'Estamos preparando tu compra'):(mpProceso?'Tu pago está en proceso':'Esperando tu pago');
    var llega=fechaLlegada(d);
    if(d.fecha_entrega){var fe=new Date(d.fecha_entrega+'T12:00:00'),hy=new Date();hy.setHours(12,0,0,0);var df=Math.round((fe-hy)/864e5);llega=df===0?'hoy':df===1?'mañana':'el '+fechaTexto(fe);}
    var linea=entregado?'Entregado el '+fh(entregado):rech?'':enRuta?'Llega hoy':esRet?(pagado?'Retira '+llega+' en bodega':'Retiro programado para '+llega):pagado?'Llega '+llega:'Si pagas hoy, llega '+(d.fecha_entrega?llega:fechaLlegada({}));
    var sub=rech?(d.nota||'No pudimos confirmar tu pago. Escríbenos para revisarlo.'):(!pagado?(esMP?(mpProceso?'Mercado Pago está procesando tu pago. Te avisaremos apenas se apruebe.':'Completa el pago en Mercado Pago para que preparemos tu pedido.'):'Cuando confirmemos tu transferencia, preparamos tu pedido.'):null);
    var ICON=['M5 12l5 5L20 7','M4 7h16v12H4zM9 7V5h6v2','M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z','M3 11l9-7 9 7v9h-6v-6H9v6H3z'];
    var nombresPaso=esRet?['Recibido','Pagado','Retiro en bodega']:['Recibido','Pagado','En camino','Entregado'];
    var accionesPend=!rech&&!entregado&&!esRet;
    var botones=[
      accionesPend&&['nota','Notas para la entrega','M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',!!d.nota_entrega],
      accionesPend&&['vecino','Entregar a un vecino','M3 11l9-7 9 7v9h-6v-6H9v6H3z',d.entrega_alternativa==='vecino'],
      accionesPend&&['porteria','Entregar en portería','M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4',d.entrega_alternativa==='porteria'],
      entregado&&['opinar','Opinar de la compra','M7 11v9H4v-9zM7 11l4-8c1.5 0 3 1 3 3v3h5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7',!!d.calificacion],
      d.estado_pago==='pendiente'&&['cancelar','Cancelar compra','M6 6l12 12M18 6L6 18',false]
    ].filter(Boolean);
    var ahorro=(d.items||[]).reduce(function(s,it){return s+(+it.precio_antes>0?(it.precio_antes*it.cantidad-it.subtotal):0);},0);
    var subtotalLista=(d.items||[]).reduce(function(s,it){return s+(+it.precio_antes>0?it.precio_antes*it.cantidad:+it.subtotal);},0);
    var ayuda='https://wa.me/'+(em.whatsapp||'')+'?text='+encodeURIComponent('Hola, necesito ayuda con mi pedido Pgso Market N° '+d.id);
    cuerpo=E('div',{style:{display:'flex',flexDirection:'column',gap:14}},
      // Estado y avance
      E('div',{style:Object.assign({},card,{padding:'20px 20px 18px'})},
        !rech&&linea&&E('div',{style:{display:'flex',alignItems:'center',gap:8,fontSize:13.5,marginBottom:6}},E('span',{style:{width:9,height:9,borderRadius:'50%',background:entregado?COLORES.exito:pagado?'#2fb36b':'#e0a12b'}}),E('b',{style:{color:entregado||pagado?COLORES.exito:'#b07d10'}},entregado?'Entregado':pagado?'A tiempo':'Pendiente de pago'),E('span',{style:{color:COLORES.textoSuave}},linea)),
        E('div',{style:{fontFamily:'Bebas Neue',fontSize:32,lineHeight:1.05,letterSpacing:.5,color:rech?COLORES.peligro:COLORES.oscuro}},titulo),
        sub&&E('div',{style:{fontSize:13.5,color:COLORES.textoSuave,marginTop:6,lineHeight:1.5}},sub),
        !rech&&E('div',{style:{display:'flex',alignItems:'center',margin:'22px 4px 6px'}},nombresPaso.map(function(n,i){var hecho=i<=paso,actual=i===paso;
          return E(React.Fragment,{key:i},
            i>0&&E('div',{style:{flex:1,height:4,borderRadius:2,background:i<=paso?COLORES.oscuro:'#ddd8c6'}}),
            E('div',{title:n,style:{width:actual?42:16,height:actual?42:16,borderRadius:'50%',flexShrink:0,background:hecho?COLORES.oscuro:'#fff',border:'3px solid '+(hecho?COLORES.oscuro:'#ddd8c6'),display:'flex',alignItems:'center',justifyContent:'center',boxShadow:actual?'0 0 0 5px rgba(200,168,75,.25)':'none',transition:'all .3s'}},
              actual&&E('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'#e8c766',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round'},E('path',{d:ICON[i]}))));})),
        !rech&&E('div',{style:{display:'flex',justifyContent:'space-between',fontSize:10.5,color:COLORES.textoSuave,fontWeight:700,margin:'0 0 2px'}},nombresPaso.map(function(n,i){return E('span',{key:i,style:{color:i===paso?COLORES.oscuro:undefined}},n);})),
        E('button',{onClick:function(){setVerDet(!verDet);},style:{marginTop:12,background:'none',border:'none',padding:0,color:'#2f6fd6',fontWeight:700,fontSize:13.5,cursor:'pointer',fontFamily:'DM Sans'}},(verDet?'Ocultar':'Ver')+' detalle del envío'),
        verDet&&E('div',{style:{marginTop:10,fontSize:13,color:COLORES.texto,lineHeight:1.6,background:COLORES.fondo,borderRadius:10,padding:'10px 12px'}},
          E('div',null,E('b',null,'Pedido recibido: '),fh(d.creado)),
          d.confirmado_at&&E('div',null,E('b',null,'Pago confirmado: '),fh(d.confirmado_at)),
          enRuta&&E('div',null,E('b',null,'Salió a reparto: '),fh(enRuta)),
          entregado&&E('div',null,E('b',null,'Entregado: '),fh(entregado)),
          d.envio_codigo&&E('div',null,E('b',null,'Código de envío: '),d.envio_codigo),
          E('div',null,E('b',null,esRet?'Retiro: ':'Dirección: '),esRet?String(d.direccion||'').replace(/^Retiro en bodega: /,''):d.direccion+', '+d.comuna),
          d.documento&&d.documento.tipo==='factura'&&E('div',null,E('b',null,'Factura: '),d.documento.razon+' · RUT '+d.documento.rut),
          d.entrega_alternativa&&E('div',null,E('b',null,'Si no estás: '),d.entrega_alternativa==='vecino'?'entregar a un vecino':'entregar en portería'),
          d.nota_entrega&&E('div',null,E('b',null,'Tu nota: '),d.nota_entrega)),
        botones.length>0&&E('div',{style:{display:'flex',gap:10,marginTop:18,overflowX:'auto',paddingBottom:2}},botones.map(function(b){
          return E('button',{key:b[0],onClick:function(){setMsg(null);if(b[0]==='vecino'||b[0]==='porteria'){accion('alternativa',{valor:b[3]?'':b[0]},b[3]?'Listo, quitamos esa indicación.':'Listo, se lo avisamos al mensajero.');return;}setTxt(b[0]==='nota'?(d.nota_entrega||''):(d.comentario||''));setEst(d.calificacion||0);setModal(b[0]);},style:{flex:'0 0 86px',display:'flex',flexDirection:'column',alignItems:'center',gap:6,background:'none',border:'none',cursor:'pointer',padding:0,fontFamily:'DM Sans'}},
            E('span',{style:{width:56,height:56,borderRadius:'50%',background:b[3]?'#fff':'#eef3fb',border:b[3]?'2px solid #2f6fd6':'2px solid transparent',display:'flex',alignItems:'center',justifyContent:'center',position:'relative'}},
              E('svg',{width:24,height:24,viewBox:'0 0 24 24',fill:'none',stroke:b[0]==='cancelar'?COLORES.peligro:'#2f6fd6',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round'},E('path',{d:b[2]})),
              b[3]&&E('span',{style:{position:'absolute',right:-2,bottom:-2,width:18,height:18,borderRadius:'50%',background:'#2f6fd6',color:'#fff',fontSize:11,fontWeight:900,display:'flex',alignItems:'center',justifyContent:'center',border:'2px solid #fff'}},'✓')),
            E('span',{style:{fontSize:11.5,lineHeight:1.25,color:COLORES.texto,textAlign:'center'}},b[1]));})),
        msg&&E('div',{style:{marginTop:10,fontSize:12.5,fontWeight:700,color:msg.e?COLORES.peligro:COLORES.exito}},msg.t),
        d.estado_pago==='pendiente'&&esMP&&!mpProceso&&E('button',{onClick:props.onPagarMP,disabled:props.mpIr&&props.mpIr.e==='cargando',style:{marginTop:16,width:'100%',border:'none',borderRadius:12,padding:'14px',fontSize:15,fontWeight:800,cursor:'pointer',fontFamily:'DM Sans',background:'#009ee3',color:'#fff'}},props.mpIr&&props.mpIr.e==='cargando'?'Abriendo Mercado Pago…':'Pagar con Mercado Pago'),
        props.mpIr&&props.mpIr.e==='error'&&E('div',{style:{color:COLORES.peligro,fontSize:12.5,marginTop:6}},props.mpIr.msg)),
      // Datos de transferencia
      d.estado_pago==='pendiente'&&!esMP&&E('div',{style:Object.assign({},card,{padding:16})},E('div',{style:{fontSize:11,fontWeight:800,letterSpacing:1.5,color:COLORES.textoSuave,marginBottom:8}},'DATOS PARA TRANSFERIR'),E(DatosTransferencia,{datos:props.datos,monto:d.total,pedido:'N° '+d.id})),
      // Ayuda
      em.whatsapp&&E('a',{href:ayuda,target:'_blank',rel:'noopener',style:Object.assign({},card,{display:'flex',alignItems:'center',gap:12,padding:'14px 16px',textDecoration:'none',background:'linear-gradient(90deg,#f1f6ff,#fffbea)'})},
        E('span',{style:{width:32,height:32,borderRadius:'50%',background:'#2f6fd6',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}},E('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'#fff',strokeWidth:2.2,strokeLinecap:'round'},E('path',{d:'M4 13a8 8 0 1 1 16 0v4a2 2 0 0 1-2 2h-1v-6h3M4 13v4a2 2 0 0 0 2 2h1v-6H4'}))),
        E('span',{style:{flex:1,color:'#2f6fd6',fontWeight:700,fontSize:14.5}},'¿Necesitas ayuda?'),E('span',{style:{color:'#2f6fd6',fontSize:20}},'›')),
      // Detalle de la compra (productos)
      E('div',{style:card},
        E('div',{style:{padding:'14px 16px',fontWeight:800,fontSize:15,borderBottom:'1px solid '+COLORES.borde}},'Detalle de la compra'),
        E('div',{style:{display:'flex',gap:12,alignItems:'center',padding:'12px 16px',borderBottom:'1px solid '+COLORES.borde}},
          E('span',{style:{width:44,height:44,borderRadius:10,background:COLORES.fondo,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}},E('svg',{width:22,height:22,viewBox:'0 0 24 24',fill:'none',stroke:COLORES.verde,strokeWidth:2},E('path',{d:'M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21z'}),E('circle',{cx:12,cy:9.5,r:2.5}))),
          E('div',{style:{minWidth:0}},E('div',{style:{fontWeight:700,fontSize:14}},esRet?d.direccion:d.direccion+', '+d.comuna),d.referencia&&E('div',{style:{fontSize:12,color:COLORES.textoSuave}},d.referencia))),
        (d.items||[]).map(function(it,i){return E('div',{key:i,style:{display:'flex',gap:12,alignItems:'center',padding:'12px 16px',borderBottom:'1px solid '+COLORES.borde}},
          E('div',{style:{width:44,height:44,borderRadius:10,overflow:'hidden',background:'#fff',border:'1px solid '+COLORES.borde,flexShrink:0}},it.foto&&E('img',{src:it.foto,alt:'',style:{width:'100%',height:'100%',objectFit:'cover'}})),
          E('div',{style:{flex:1,minWidth:0}},E('div',{style:{fontWeight:700,fontSize:13.5,lineHeight:1.3}},it.nombre),E('div',{style:{fontSize:12,color:COLORES.textoSuave}},(+it.cantidad)+' u.')),
          E('div',{style:{textAlign:'right',flexShrink:0}},E('b',{style:{fontSize:13.5}},formatoCLP(it.subtotal)),+it.precio_antes>0&&E('div',{style:{fontSize:11,color:COLORES.textoSuave,textDecoration:'line-through'}},formatoCLP(it.precio_antes*it.cantidad))));})));
    // Lateral: detalle de la operación y recomendados
    var recs=(props.productos||[]).filter(function(x){return x.foto_url&&x.stock_disponible>0&&!(d.items||[]).some(function(it){return it.pid===x.id;});});
    var rub=(d.items||[]).map(function(it){return it.rubro;});
    recs=recs.filter(function(x){return rub.indexOf(x.rubro_id)>=0;}).concat(recs.filter(function(x){return rub.indexOf(x.rubro_id)<0&&x.destacado;})).slice(0,4);
    lateral=E('div',{style:{display:'flex',flexDirection:'column',gap:14}},
      E('div',{style:Object.assign({},card,{padding:'18px 18px 16px'})},
        E('div',{style:{fontWeight:800,fontSize:17}},'Detalle de la operación'),
        E('div',{style:{fontSize:12.5,color:COLORES.textoSuave,marginTop:2,marginBottom:12}},fh(d.creado)+' · Pedido N° '+d.id),
        E('div',{style:{display:'flex',justifyContent:'space-between',fontSize:13.5,padding:'5px 0'}},E('span',null,'Productos ('+(d.items||[]).length+')'),E('span',null,formatoCLP(ahorro>0?subtotalLista:(d.subtotal||0)))),
        ahorro>0&&E('div',{style:{display:'flex',justifyContent:'space-between',fontSize:13.5,padding:'5px 0'}},E('span',null,'Descuento'),E('span',{style:{color:COLORES.exito}},'- '+formatoCLP(ahorro))),
        E('div',{style:{display:'flex',justifyContent:'space-between',fontSize:13.5,padding:'5px 0'}},E('span',null,esRet?'Retiro en bodega':'Envío'),E('span',{style:{color:+d.despacho>0?COLORES.texto:COLORES.exito}},+d.despacho>0?formatoCLP(d.despacho):'Gratis')),
        +d.descuento_cupon>0&&E('div',{style:{display:'flex',justifyContent:'space-between',fontSize:13.5,padding:'5px 0'}},E('span',null,'Cupón '+(d.cupon||'')),E('span',{style:{color:COLORES.exito}},'- '+formatoCLP(d.descuento_cupon))),
        E('div',{style:{display:'flex',justifyContent:'space-between',fontSize:15,fontWeight:800,padding:'12px 0 4px',marginTop:6,borderTop:'1px solid '+COLORES.borde}},E('span',null,pagado?'Total pagado':'Total a pagar'),E('span',null,formatoCLP(d.total))),
        E('div',{style:{marginTop:12,display:'flex',gap:10,alignItems:'center',background:COLORES.fondo,borderRadius:12,padding:'10px 12px'}},
          E('span',{style:{width:36,height:36,borderRadius:'50%',background:esMP?'#009ee3':COLORES.oscuro,color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontSize:10,fontWeight:900,flexShrink:0}},esMP?'MP':'TRF'),
          E('div',{style:{fontSize:12.5,lineHeight:1.35}},E('b',null,formatoCLP(d.total)),E('div',{style:{color:COLORES.textoSuave}},(esMP?'Mercado Pago':'Transferencia bancaria')+' · '+(pagado?'pagado':rech?'sin pago':'pendiente'))))),
      d.calificacion&&E('div',{style:Object.assign({},card,{padding:'14px 16px',fontSize:13})},E('b',null,'Tu opinión: '),'★★★★★'.slice(0,d.calificacion)+'☆☆☆☆☆'.slice(0,5-d.calificacion),d.comentario&&E('div',{style:{color:COLORES.textoSuave,marginTop:4}},'“'+d.comentario+'”')),
      recs.length>0&&E('div',{style:Object.assign({},card,{padding:'14px 14px 6px'})},
        E('div',{style:{fontWeight:800,fontSize:14,marginBottom:8}},'También te puede interesar'),
        recs.map(function(x){var off=+x.precio_antes>+x.precio;return E('button',{key:x.id,onClick:function(){props.onVerProducto(x.id);},style:{display:'flex',gap:10,alignItems:'center',width:'100%',textAlign:'left',background:'none',border:'none',borderTop:'1px solid '+COLORES.borde,padding:'10px 2px',cursor:'pointer',fontFamily:'DM Sans'}},
          E('img',{src:x.foto_url,alt:'',style:{width:54,height:54,borderRadius:10,objectFit:'cover',border:'1px solid '+COLORES.borde,flexShrink:0}}),
          E('span',{style:{minWidth:0}},E('span',{style:{display:'block',fontSize:13,fontWeight:600,color:COLORES.texto,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:220}},x.nombre),
            E('b',{style:{fontSize:16,color:COLORES.oscuro}},formatoCLP(x.precio)),off&&E('s',{style:{fontSize:11,color:COLORES.textoSuave,marginLeft:6}},formatoCLP(x.precio_antes))));})));
  }
  // Modal de acciones
  var modalEl=modal&&E('div',{onClick:function(e){if(e.target===e.currentTarget)setModal(null);},style:{position:'fixed',inset:0,background:'rgba(20,22,15,.55)',zIndex:200,display:'flex',alignItems:'flex-end',justifyContent:'center'}},
    E('div',{style:{background:'#fff',width:'min(480px,100%)',borderRadius:'18px 18px 0 0',padding:'20px 18px',paddingBottom:'max(20px,env(safe-area-inset-bottom))'}},
      E('div',{style:{fontWeight:800,fontSize:17,marginBottom:4}},modal==='nota'?'Notas para la entrega':modal==='opinar'?'¿Qué te pareció tu compra?':'¿Cancelar la compra?'),
      E('div',{style:{fontSize:13,color:COLORES.textoSuave,marginBottom:12}},modal==='nota'?'El mensajero la verá antes de llegar. Ej: "Tocar timbre del 3B", "Dejar con el conserje".':modal==='opinar'?'Tu opinión nos ayuda a mejorar.':'Como aún no pagas, puedes cancelarla sin costo.'),
      modal==='opinar'&&E('div',{style:{display:'flex',gap:6,marginBottom:12}},[1,2,3,4,5].map(function(n){return E('button',{key:n,onClick:function(){setEst(n);},style:{fontSize:34,lineHeight:1,background:'none',border:'none',cursor:'pointer',color:n<=est?'#e8b30b':'#d8d3c1',padding:0}},'★');})),
      modal!=='cancelar'&&E('textarea',{value:txt,onChange:function(e){setTxt(e.target.value);},rows:3,maxLength:modal==='nota'?300:500,placeholder:modal==='nota'?'Escribe tu nota':'Comentario (opcional)',style:{width:'100%',boxSizing:'border-box',border:'1.5px solid '+COLORES.borde,borderRadius:10,padding:'10px 12px',fontSize:14,fontFamily:'DM Sans',resize:'vertical'}}),
      msg&&msg.e&&E('div',{style:{color:COLORES.peligro,fontSize:12.5,marginTop:6}},msg.t),
      E('div',{style:{display:'flex',gap:10,marginTop:14}},
        E('button',{onClick:function(){setModal(null);},style:{flex:1,padding:'13px',borderRadius:12,border:'1px solid '+COLORES.borde,background:'#fff',fontWeight:800,fontSize:14,cursor:'pointer',fontFamily:'DM Sans'}},'Volver'),
        E('button',{disabled:enviandoA||(modal==='opinar'&&!est),onClick:function(){if(modal==='nota')accion('nota',{texto:txt},'Nota guardada. Se la avisamos al mensajero.');else if(modal==='opinar')accion('calificar',{estrellas:est,comentario:txt},'Gracias por tu opinión.');else accion('cancelar',{},'Compra cancelada.');},style:{flex:1,padding:'13px',borderRadius:12,border:'none',background:modal==='cancelar'?COLORES.peligro:COLORES.oscuro,color:modal==='cancelar'?'#fff':'#e8c766',fontWeight:800,fontSize:14,cursor:'pointer',fontFamily:'DM Sans',opacity:enviandoA||(modal==='opinar'&&!est)?.6:1}},enviandoA?'Guardando…':modal==='cancelar'?'Sí, cancelar':'Guardar'))));
  return E('div',{style:{minHeight:'100vh',background:COLORES.fondo,fontFamily:'DM Sans',color:COLORES.texto}},
    E('style',null,'.sg-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:16px;align-items:start}@media (max-width:820px){.sg-grid{grid-template-columns:1fr}}'),
    E('div',{style:{background:'#12150d',borderBottom:'1px solid rgba(232,199,102,.3)',padding:'12px 18px',paddingTop:'max(12px,env(safe-area-inset-top))'}},
      E('div',{style:{maxWidth:1080,margin:'0 auto',display:'flex',justifyContent:'space-between',alignItems:'center',gap:10}},
        E('div',{style:{display:'flex',alignItems:'center',gap:10,cursor:'pointer'},onClick:props.onVolver},E('img',{src:'logo.jpg',alt:'',style:{width:34,height:34,borderRadius:9,objectFit:'cover',border:'1px solid rgba(232,199,102,.6)'}}),E('div',{style:{fontFamily:'Bebas Neue',fontSize:23,letterSpacing:2,color:'#e8c766'}},'PGSO MARKET')),
        E('button',{onClick:props.onVolver,style:{background:'none',border:'1px solid rgba(232,199,102,.5)',borderRadius:10,padding:'9px 14px',color:'#e8c766',fontWeight:800,fontSize:12,cursor:'pointer',fontFamily:'DM Sans'}},'Seguir comprando'))),
    E('div',{style:{maxWidth:1080,margin:'0 auto',padding:'16px 14px 40px'}},
      E('button',{onClick:props.onVolver,style:{background:'none',border:'none',color:'#2f6fd6',fontWeight:700,fontSize:13,cursor:'pointer',padding:'4px 0 12px',fontFamily:'DM Sans'}},'← Volver a la tienda'),
      E('div',{className:'sg-grid'},cuerpo,lateral)),
    modalEl);
}

// 13-12-2026: checkout. RUT chileno (módulo 11) y fechas de entrega (próximos 3 días hábiles, lun-sáb).
function rutValido(r){r=String(r||'').replace(/[^0-9kK]/g,'').toUpperCase();if(r.length<8)return false;var c=r.slice(0,-1),dv=r.slice(-1),s=0,m=2;for(var i=c.length-1;i>=0;i--){s+=(+c[i])*m;m=m===7?2:m+1;}var d=11-(s%11);return dv===(d===11?'0':d===10?'K':String(d));}
function formatoRut(r){r=String(r||'').replace(/[^0-9kK]/g,'').toUpperCase();if(r.length<2)return r;var c=r.slice(0,-1).replace(/\B(?=(\d{3})+(?!\d))/g,'.');return c+'-'+r.slice(-1);}
function fechasEntrega(){var out=[],d=new Date();d.setHours(12,0,0,0);while(out.length<3){d.setDate(d.getDate()+1);if(d.getDay()!==0)out.push(new Date(d));}return out;}
function isoFecha(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
var DIAS_ES=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'],MESES_ES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function fechaTexto(d){return DIAS_ES[d.getDay()]+' '+d.getDate()+' de '+MESES_ES[d.getMonth()];}

// 13-12-2026: estilos del checkout (claro, tipo Mercado Libre, con la identidad Pgso en la barra superior).
var CSS_CK=''+
'.ck{position:fixed;inset:0;z-index:120;background:#ededed;color:#222;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;font-family:"DM Sans",system-ui,sans-serif}'+
'.ck-wrap{max-width:1120px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}'+
'.ck-top{background:#12150d;border-bottom:2px solid #C8A84B;padding-top:env(safe-area-inset-top);position:sticky;top:0;z-index:3}'+
'.ck-top-in{display:flex;align-items:center;justify-content:space-between;height:58px}'+
'.ck-logo{display:flex;align-items:center;gap:10px;cursor:pointer}.ck-logo img{width:34px;height:34px;border-radius:9px;object-fit:cover;border:1px solid rgba(232,199,102,.6)}.ck-logo span{font-family:"Bebas Neue";font-size:23px;letter-spacing:2px;color:#e8c766}'+
'.ck-top-seg{display:flex;align-items:center;gap:6px;color:#cfc9b0;font-size:12.5px;font-weight:600}'+
'.ck-body{padding-top:14px;padding-bottom:40px}'+
'.ck-volver{background:none;border:none;color:#2f6fd6;font-weight:700;font-size:13px;cursor:pointer;padding:4px 0;font-family:inherit}'+
'.ck h1{font-size:24px;font-weight:600;margin:6px 0 16px;color:#222}'+
'.ck-grid{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:18px;align-items:start}'+
'.ck-der{position:sticky;top:76px}'+
'.ck-card{background:#fff;border-radius:8px;box-shadow:0 1px 2px rgba(0,0,0,.12);padding:20px 22px;margin-bottom:14px}'+
'.ck h2{font-size:17px;font-weight:600;margin:0 0 14px;color:#222}.ck h3{font-size:16px;font-weight:600;margin:0 0 10px;padding-bottom:12px;border-bottom:1px solid #eee}'+
'.ck label{display:block;font-size:13px;color:#555;margin:0 0 6px;font-weight:500}'+
'.ck-in{width:100%;box-sizing:border-box;padding:12px 13px;border:1px solid #bfbfbf;border-radius:6px;font-size:15px;font-family:inherit;background:#fff;color:#222;margin-bottom:12px;outline:none}.ck-in:focus{border-color:#2f6fd6;box-shadow:0 0 0 2px rgba(47,111,214,.18)}.ck-in.mal{border-color:#d93025}'+
'.ck-2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.ck-2>div{min-width:0}'+
'.ck-ayuda{font-size:12px;color:#888;margin:-6px 0 12px}'+
'.ck-op{display:flex;align-items:center;gap:14px;width:100%;text-align:left;background:#fff;border:1px solid #e0e0e0;border-radius:6px;padding:15px 16px;margin-bottom:10px;cursor:pointer;font-family:inherit;color:#222;transition:border-color .15s}'+
'.ck-op.on{border-color:#2f6fd6;box-shadow:inset 0 0 0 1px #2f6fd6}.ck-op:hover{border-color:#9db8e8}'+
'.ck-rd{width:20px;height:20px;border-radius:50%;border:2px solid #bbb;display:flex;align-items:center;justify-content:center;flex-shrink:0}.ck-rd.on{border-color:#2f6fd6}.ck-rd i{width:10px;height:10px;border-radius:50%;background:#2f6fd6}'+
'.ck-op-tx{flex:1;min-width:0}.ck-op-tx b{display:block;font-size:15px;font-weight:600}.ck-op-tx span{display:block;font-size:13px;color:#777;margin-top:2px;overflow-wrap:anywhere}'+
'.ck-op-der{font-size:15px;font-weight:600;white-space:nowrap}'+
'.ck-tag{display:inline-block;margin-top:6px;background:#e6f7ee;color:#00a650;font-size:11px;font-weight:700;padding:3px 7px;border-radius:4px}'+
'.ck-transf{background:#f7f9fc;border-radius:6px;padding:12px;margin-top:2px}'+
'.ck-fact{margin-top:6px;padding-top:6px}'+
'.ck-terms{display:flex!important;gap:10px;align-items:flex-start;font-size:13px!important;line-height:1.5;color:#444!important;padding:4px 4px 10px;cursor:pointer}.ck-terms input{width:18px;height:18px;margin-top:1px;flex-shrink:0}.ck-terms a{color:#2f6fd6;font-weight:600}'+
'.ck-lnk{background:none;border:none;color:#2f6fd6;font-weight:600;font-size:14px;cursor:pointer;padding:4px 0 10px;font-family:inherit}'+
'.ck-mini>div{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #f2f2f2}.ck-mini img,.ck-mini .ph{width:44px;height:44px;border-radius:6px;object-fit:contain;background:#f5f5f5;border:1px solid #eee;flex-shrink:0}.ck-mini>div>div{flex:1;min-width:0}.ck-mini .n{font-size:13px;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.ck-mini .q{font-size:12px;color:#888}.ck-mini b{font-size:13px;font-weight:600;white-space:nowrap}'+
'.ck-ln{display:flex;justify-content:space-between;gap:10px;font-size:14.5px;padding:6px 0;color:#333}.ck-ln.vd{color:#00a650}'+
'.ck-cup{display:flex;gap:8px;margin:4px 0 6px}.ck-cup input{flex:1;min-width:0;padding:10px 12px;border:1px solid #bfbfbf;border-radius:6px;font-size:14px;font-family:inherit;text-transform:uppercase}.ck-cup button{border:none;background:#e3ecfb;color:#2f6fd6;font-weight:700;border-radius:6px;padding:0 16px;cursor:pointer;font-family:inherit}.ck-cup button:disabled{opacity:.5}'+
'.ck-cup-ok{display:flex;justify-content:space-between;gap:10px;align-items:center;background:#e6f7ee;color:#00753a;border-radius:6px;padding:9px 12px;font-size:13px;font-weight:600;margin:4px 0 8px}.ck-cup-ok button{background:none;border:none;color:#2f6fd6;font-weight:700;cursor:pointer;font-family:inherit}'+
'.ck-tot{display:flex;justify-content:space-between;font-size:19px;font-weight:600;border-top:1px solid #eee;margin-top:8px;padding-top:14px}'+
'.ck-ahorro{text-align:right;color:#00a650;font-size:13.5px;font-weight:600;margin-top:4px}'+
'.ck-err{background:#fdecea;color:#b3261e;border-radius:6px;padding:10px 12px;font-size:13px;font-weight:600;margin-top:12px}.ck-err-s{color:#b3261e;font-size:12.5px;margin:-4px 0 10px}'+
'.ck-pagar{width:100%;margin-top:14px;background:#2f6fd6;color:#fff;border:none;border-radius:6px;padding:15px;font-size:15.5px;font-weight:600;cursor:pointer;font-family:inherit}.ck-pagar:hover{background:#2560c0}.ck-pagar:disabled{opacity:.6}'+
'.ck-seg{display:flex;gap:7px;align-items:flex-start;font-size:12px;color:#777;margin-top:12px;line-height:1.4}.ck-seg svg{flex-shrink:0;margin-top:1px;color:#00a650}'+
'.ck-bar{display:none}'+
'@media (max-width:860px){.ck-grid{grid-template-columns:minmax(0,1fr)}.ck-der{position:static}.ck-body{padding-bottom:calc(110px + env(safe-area-inset-bottom))}.ck h1{font-size:21px}.ck-card{padding:16px}.ck-res .ck-pagar{display:none}'+
'.ck-bar{display:grid;grid-template-columns:1fr auto;align-items:center;gap:12px;position:fixed;left:0;right:0;bottom:0;z-index:4;background:#fff;box-shadow:0 -2px 10px rgba(0,0,0,.14);padding:10px max(16px,env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}'+
'.ck-bar small{display:block;font-size:11.5px;color:#777}.ck-bar b{display:block;font-size:19px;font-weight:600}.ck-bar em{display:block;font-style:normal;font-size:11.5px;color:#00a650;font-weight:600}'+
'.ck-bar button{background:#2f6fd6;color:#fff;border:none;border-radius:6px;padding:14px 18px;font-size:15px;font-weight:600;font-family:inherit;cursor:pointer}.ck-bar button:disabled{opacity:.6}'+
'.ck-bar-err{grid-column:1/-1;color:#b3261e;font-size:12.5px;font-weight:600}}'+
'@media (max-width:480px){.ck-2{grid-template-columns:1fr;gap:0}.ck-top-seg{font-size:11.5px}.ck-op{padding:13px 12px;gap:12px}}';

// ── Panel deslizante genérico (carrito/checkout/confirmación). 13-12-2026: fuera de MarketPublico para que
// no se vuelva a crear en cada render (se perdía el foco de los campos y las sugerencias de dirección).
function PanelOverlay(props){
  return React.createElement('div',{style:{position:'fixed',inset:0,background:'rgba(43,46,32,0.5)',zIndex:130,display:'flex',justifyContent:'flex-end'},onClick:function(e){if(e.target===e.currentTarget)props.onClose();}},
    React.createElement('div',{style:{width:'min(420px,100%)',height:'100%',background:COLORES.fondo,color:COLORES.texto,boxShadow:'-8px 0 24px rgba(0,0,0,0.2)',display:'flex',flexDirection:'column',overflow:'hidden'}},
      React.createElement('div',{style:{background:'linear-gradient(135deg,'+COLORES.oscuro+','+COLORES.oscuroMed+')',padding:'16px 20px',paddingTop:'max(16px,env(safe-area-inset-top))',display:'flex',alignItems:'center',justifyContent:'space-between',borderBottom:'3px solid '+COLORES.dorado}},
        React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:19,letterSpacing:1,color:'#fff'}},props.titulo),
        React.createElement('button',{onClick:props.onClose,style:{background:'none',border:'none',color:COLORES.dorado,fontSize:20,cursor:'pointer'}},'✕')
      ),
      React.createElement('div',{style:{flex:1,overflowY:'auto',padding:'18px 20px'}},props.children)
    )
  );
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
  // 13-12-2026: listado estilo tienda de Mercado Libre (filtros laterales, ordenar, navegación de la tienda).
  var _orden=useState('relevantes'),orden=_orden[0],setOrden=_orden[1];
  var _fOf=useState(false),fOferta=_fOf[0],setFOferta=_fOf[1];
  var _fSt=useState(false),fStock=_fSt[0],setFStock=_fSt[1];
  var _fPr=useState(null),fPrecio=_fPr[0],setFPrecio=_fPr[1]; // {min,max,txt}
  var _fMa=useState(''),fMarca=_fMa[0],setFMarca=_fMa[1];
  var _pMin=useState(''),pMin=_pMin[0],setPMin=_pMin[1];
  var _pMax=useState(''),pMax=_pMax[0],setPMax=_pMax[1];
  var _hoja=useState(null),hoja=_hoja[0],setHoja=_hoja[1]; // 'filtros' | 'orden' (teléfono)
  var _catMenu=useState(false),catMenu=_catMenu[0],setCatMenu=_catMenu[1];
  var _shareMsg=useState(''),shareMsg=_shareMsg[0],setShareMsg=_shareMsg[1];
  var _envLink=useState(false),envLink=_envLink[0],setEnvLink=_envLink[1]; // botón flotante "Enviar link"
  var _medio=useState(''),medio=_medio[0],setMedio=_medio[1];
  // 13-12-2026: checkout estilo Mercado Libre (entrega/retiro, día, cupón, boleta o factura).
  var _ent=useState('envio'),entrega=_ent[0],setEntrega=_ent[1];
  var _fe=useState(''),fechaEnt=_fe[0],setFechaEnt=_fe[1];
  var _cupIn=useState(''),cuponIn=_cupIn[0],setCuponIn=_cupIn[1];
  var _cup=useState(null),cupon=_cup[0],setCupon=_cup[1]; // {codigo,descuento,descripcion} | {err}
  var _cupAb=useState(false),cuponAbierto=_cupAb[0],setCuponAbierto=_cupAb[1];
  var _doc=useState({tipo:'boleta',rut:'',razon:'',giro:'',direccion:'',email:''}),docT=_doc[0],setDocT=_doc[1];
  var _mail=useState(''),email=_mail[0],setEmail=_mail[1];
  var _verProd=useState(false),verProd=_verProd[0],setVerProd=_verProd[1];
  var _vend=useState([]),vendidos=_vend[0],setVendidos=_vend[1];
  useEffect(function(){db.rpc('market_mas_vendidos',{p_limite:12}).then(function(r){if(r&&r.data)setVendidos(r.data);},function(){});},[]);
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

  var _toast=useState(null),toastP=_toast[0],setToastP=_toast[1];
  var toastT=React.useRef(null);
  function agregarAlCarrito(producto){
    setToastP(producto);clearTimeout(toastT.current);toastT.current=setTimeout(function(){setToastP(null);},2600);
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
  var DESP=Object.assign({modo:'km',fijo:0,base:1990,kmIncluidos:5,porKm:250,tope:6990,gratisDesde:0,minimoCompra:0,comunasNo:[],bodega:{lat:-33.4638298,lng:-70.6786512}},(configTienda&&configTienda.despacho)||{});
  function normCom(t){return String(t||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();}
  var comunasNoSet={};(DESP.comunasNo||[]).forEach(function(c){comunasNoSet[normCom(c)]=1;});
  function costoDespacho(km,sub){if(+DESP.gratisDesde>0&&sub>=+DESP.gratisDesde)return 0;if(DESP.modo==='fijo')return +DESP.fijo||0;var v=(+DESP.base||0)+Math.max(0,km-(+DESP.kmIncluidos||0))*(+DESP.porKm||0);if(+DESP.tope>0)v=Math.min(v,+DESP.tope);return Math.ceil(v/100)*100;}
  var envioCot=cot.e==='ok'?costoDespacho(cot.km,totalCarrito):null;
  var faltaMinimo=+DESP.minimoCompra>0&&totalCarrito<+DESP.minimoCompra;
  var fechasOp=fechasEntrega();
  var fechaSel=fechaEnt&&fechasOp.some(function(d){return isoFecha(d)===fechaEnt;})?fechaEnt:isoFecha(fechasOp[0]);
  var prodPorId={};productos.forEach(function(x){prodPorId[x.id]=x;});
  var totalLista=carrito.reduce(function(a,i){var pr=prodPorId[i.producto_id],pa=pr&&+pr.precio_antes>i.precio?+pr.precio_antes:i.precio;return a+pa*i.cantidad;},0);
  var descOfertas=Math.max(0,Math.round(totalLista-totalCarrito));
  var envioFinal=entrega==='retiro'?0:envioCot;
  var descCupon=cupon&&cupon.codigo?(+cupon.descuento||0):0;
  var totalFinal=Math.max(0,totalCarrito+(envioFinal||0)-descCupon);
  var cupClave=cupon&&cupon.codigo?cupon.codigo:'';
  useEffect(function(){
    if(!cupClave)return;var vivo=true;
    db.rpc('market_validar_cupon',{p_codigo:cupClave,p_subtotal:totalCarrito,p_envio:envioFinal||0}).then(function(r){if(!vivo)return;var d=r&&r.data;if(d&&d.ok)setCupon(d);else setCupon({err:(d&&d.msg)||'El cupón ya no aplica.'});},function(){});
    return function(){vivo=false;};
  },[cupClave,totalCarrito,envioFinal]);
  function aplicarCupon(){
    var c=String(cuponIn||'').trim();if(!c)return;
    setCupon({cargando:true});
    db.rpc('market_validar_cupon',{p_codigo:c,p_subtotal:totalCarrito,p_envio:envioFinal||0}).then(function(r){var d=r&&r.data;if(r.error||!d){setCupon({err:'No pudimos validar el cupón. Intenta de nuevo.'});return;}setCupon(d.ok?d:{err:d.msg||'Cupón no válido.'});},function(){setCupon({err:'No pudimos validar el cupón. Intenta de nuevo.'});});
  }
  useEffect(function(){
    if(panel!=='checkout'||entrega==='retiro')return;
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
  },[panel,entrega,form.direccion,form.comuna,configTienda]);
  var cantidadItems=carrito.reduce(function(a,i){return a+i.cantidad;},0);

  var mpActivo=!!(configTienda&&configTienda.mercadopago&&configTienda.mercadopago.activo);
  var medioPago=mpActivo?(medio||''):'transferencia';
  var _mpIr=useState(null),mpIr=_mpIr[0],setMpIr=_mpIr[1];
  function irAMercadoPago(id,tok){
    setMpIr({e:'cargando'});
    db.functions.invoke('market-mp-preferencia',{body:{id:id,token:tok,base:location.origin+(/^market\./i.test(location.hostname)?'/?':'/tienda/?')}}).then(function(r){
      var u=r&&r.data&&r.data.url;if(u){window.location.href=u;return;}
      setMpIr({e:'error',msg:(r&&r.data&&r.data.error)||'No pudimos abrir Mercado Pago. Puedes intentar de nuevo o pagar por transferencia.'});
    },function(){setMpIr({e:'error',msg:'No pudimos abrir Mercado Pago. Revisa tu conexión e intenta de nuevo.'});});
  }
  function confirmarPedido(){
    var esRet=entrega==='retiro';
    if(!form.nombre.trim()||!form.telefono.trim()||(!esRet&&(!form.direccion.trim()||!form.comuna))){
      setErrorPedido(esRet?'Completa tu nombre y teléfono para continuar.':'Completa nombre, teléfono, dirección y comuna para continuar.');
      return;
    }
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email||'').trim())){setErrorPedido('Ingresa un email válido: ahí te enviamos la confirmación y el número de seguimiento.');return;}
    if(carrito.length===0){setErrorPedido('Tu carrito está vacío.');return;}
    if(faltaMinimo){setErrorPedido('La compra mínima es de '+formatoCLP(DESP.minimoCompra)+'.');return;}
    if(mpActivo&&!medio){setErrorPedido('Elige cómo quieres pagar.');return;}
    if(docT.tipo==='factura'&&(!rutValido(docT.rut)||!docT.razon.trim()||!docT.giro.trim())){setErrorPedido('Para la factura completa un RUT válido, la razón social y el giro.');return;}
    if(!esRet&&cot.e!=='ok'){setErrorPedido(cot.e==='calc'?'Estamos calculando el envío, espera un momento.':(cot.msg||'Revisa tu dirección para calcular el envío.'));return;}
    if(!acepta){setErrorPedido('Debes aceptar los términos y condiciones para continuar.');return;}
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
      return db.rpc('market_crear_pedido',{p_datos:{medio:medioPago,entrega:entrega,fecha_entrega:fechaSel,cupon:cupon&&cupon.codigo||'',email:String(email||'').trim(),documento:docT.tipo==='factura'?docT:{tipo:'boleta'},nombre:form.nombre,telefono:form.telefono,direccion:entrega==='retiro'?'':form.direccion,comuna:entrega==='retiro'?'':form.comuna,referencia:form.referencia,lat:cot.lat,lng:cot.lng,km:cot.km,comprobante_url:comprobante_url||''},
        p_items:carrito.map(function(i){return {producto_id:i.producto_id,cantidad:i.cantidad};})});
    }).then(function(res){
      if(res.error)throw new Error(res.error.message||'No se pudo crear el pedido.');
      return res.data;
    }).then(function(pedido){
      setPedidoOk({id:pedido.id,total:pedido.total,token:pedido.token,medio:medioPago,retiro:entrega==='retiro',fecha:fechaSel,email:email.trim()});
      setCupon(null);setCuponIn('');
      if(medioPago==='mercadopago'){irAMercadoPago(pedido.id,pedido.token);}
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

  if(seg)return React.createElement(SeguimientoPedido,{id:seg.id,t:seg.t,empresa:empresa,datos:configTienda&&configTienda.datosBancarios,onVolver:cerrarSeguimiento,productos:productos,onVerProducto:function(pid){cerrarSeguimiento();setTimeout(function(){setFichaId(pid);setFFoto(0);setFZoom(false);},50);},onPagarMP:function(){irAMercadoPago(seg.id,seg.t);},mpIr:mpIr});

  // ── 12-12-2026 v2: tienda general con envío a domicilio. Estética tecnológica, efectos 3D
  // (carrusel 3D en la portada, tarjetas que se inclinan con el mouse, categorías en tarjetas) ──
  var conFoto=productos.filter(function(x){return x.foto_url;});
  // Miniaturas livianas (Supabase redimensiona); la ficha sigue mostrando la foto original en alta.
  function mini(u,w){u=String(u||'');return u.indexOf('/storage/v1/object/public/')>0?u.replace('/storage/v1/object/public/','/storage/v1/render/image/public/')+'?width='+w+'&height='+w+'&resize=contain&quality=72':u;}
  var esMovil=typeof window!=='undefined'&&window.innerWidth<820;
  var rubrosCon=rubros.filter(function(r){return productos.some(function(x){return x.rubro_id===r.id;});});
  function nomRubro(n){n=String(n||'');return n===n.toUpperCase()?n.charAt(0)+n.slice(1).toLowerCase():n;}
  function abrirFicha(id){setFichaId(id);setFFoto(0);setFZoom(false);try{db.rpc('market_vista',{p_id:id}).then(function(){},function(){});}catch(e){}}// 15-12-2026: visitas por producto (conversión del portal de vendedores)
  function irProductos(){var el=document.getElementById('pm-productos');if(el)el.scrollIntoView({behavior:'smooth'});}
  function inclinar(e){var el=e.currentTarget,r=el.getBoundingClientRect(),px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;
    el.style.setProperty('--ry',((px-.5)*16).toFixed(2)+'deg');el.style.setProperty('--rx',((.5-py)*12).toFixed(2)+'deg');el.style.setProperty('--gx',(px*100).toFixed(1)+'%');el.style.setProperty('--gy',(py*100).toFixed(1)+'%');}
  function soltar(e){var el=e.currentTarget;el.style.setProperty('--rx','0deg');el.style.setProperty('--ry','0deg');}
  function volar(e,p){try{var card=e.currentTarget.closest('.pm-card');var img=card&&card.querySelector('img');var cart=document.getElementById('pm-cart');if(!img||!cart||!img.animate)return;
    var a=img.getBoundingClientRect(),b=cart.getBoundingClientRect();var c=img.cloneNode();c.style.cssText='position:fixed;z-index:9999;pointer-events:none;border-radius:16px;object-fit:cover;left:'+a.left+'px;top:'+a.top+'px;width:'+a.width+'px;height:'+a.height+'px;box-shadow:0 10px 30px rgba(0,0,0,.4)';document.body.appendChild(c);
    var dx=b.left+b.width/2-(a.left+a.width/2),dy=b.top+b.height/2-(a.top+a.height/2);
    c.animate([{transform:'translate(0,0) scale(1) rotate(0)',opacity:1},{transform:'translate('+dx*.5+'px,'+(dy*.5-120)+'px) scale(.55) rotate(-12deg)',opacity:1,offset:.55},{transform:'translate('+dx+'px,'+dy+'px) scale(.08) rotate(-30deg)',opacity:.3}],{duration:750,easing:'cubic-bezier(.5,0,.2,1)'}).onfinish=function(){c.remove();cart.animate([{transform:'scale(1)'},{transform:'scale(1.18)'},{transform:'scale(1)'}],{duration:320});};}catch(x){}}
  var CSS_PM=''+
  'body{overflow-x:clip!important;overflow-y:visible!important}'+ // body con overflow-x:hidden anulaba las barras fijas (sticky)
  '.pm{--oro:#e8c766;--oro2:#C8A84B;--bg:#0c0e09;--panel:rgba(255,255,255,.045);--linea:rgba(232,199,102,.18);background:var(--bg);color:#f1ecda}'+
  '.pm-grid-bg{background-image:linear-gradient(rgba(232,199,102,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(232,199,102,.06) 1px,transparent 1px);background-size:44px 44px}'+
  '.pm-wrap{max-width:1140px;margin:0 auto;padding-left:max(18px,env(safe-area-inset-left));padding-right:max(18px,env(safe-area-inset-right))}'+
  '.pm-top{position:sticky;top:0;z-index:50;background:rgba(12,14,9,.78);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--linea)}'+
  '.pm-hero{position:relative;overflow:hidden;padding:46px 0 70px}'+
  '.pm-hero:before{content:"";position:absolute;width:720px;height:720px;right:-160px;top:-260px;background:radial-gradient(circle,rgba(232,199,102,.28),transparent 62%);filter:blur(10px);animation:pmPulso 7s ease-in-out infinite}'+
  '.pm-hero:after{content:"";position:absolute;width:520px;height:520px;left:-200px;bottom:-280px;background:radial-gradient(circle,rgba(110,140,70,.35),transparent 65%)}'+
  '@keyframes pmPulso{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(1.12);opacity:1}}'+
  '.pm-hgrid{position:relative;z-index:1;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:30px;align-items:center}'+
  '.pm-badge{display:inline-flex;align-items:center;gap:8px;font-size:11px;font-weight:800;letter-spacing:1.8px;color:var(--oro);border:1px solid var(--linea);background:rgba(232,199,102,.08);border-radius:999px;padding:6px 12px}'+
  '.pm-badge i{width:7px;height:7px;border-radius:50%;background:#5be38f;box-shadow:0 0 10px #5be38f;animation:pmPulso 1.6s infinite}'+
  '.pm-h1{font-family:"Bebas Neue",sans-serif;font-weight:400;font-size:clamp(46px,7vw,84px);line-height:.92;letter-spacing:1px;margin:16px 0 14px;color:#fff}'+
  '.pm-h1 b{font-weight:400;background:linear-gradient(90deg,#fff2c2,#e8c766 40%,#C8A84B 70%,#fff2c2);background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:pmBrillo 5s linear infinite}'+
  '@keyframes pmBrillo{to{background-position:200% center}}'+
  '.pm-lead{font-size:16px;line-height:1.6;color:rgba(241,236,218,.78);max-width:540px;margin:0 0 24px}'+
  '.pm-btn{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:14px;padding:15px 22px;font:800 15px "DM Sans",sans-serif;cursor:pointer;text-decoration:none;transition:transform .15s,box-shadow .15s}'+
  '.pm-btn.p{background:linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829);color:#1a1d13;box-shadow:0 8px 24px rgba(232,199,102,.35)}'+
  '.pm-btn.p:hover{transform:translateY(-2px);box-shadow:0 12px 30px rgba(232,199,102,.5)}'+
  '.pm-btn.s{background:rgba(255,255,255,.06);color:#f1ecda;border:1px solid rgba(255,255,255,.18)}'+
  '.pm-stats{display:flex;gap:26px;margin-top:30px;flex-wrap:wrap}'+
  '.pm-stats b{display:block;font-family:"Bebas Neue";font-size:34px;line-height:1;color:var(--oro)}'+
  '.pm-stats span{font-size:11px;letter-spacing:1.2px;font-weight:700;color:rgba(241,236,218,.6);text-transform:uppercase}'+
  '.pm-stage{position:relative;height:420px;perspective:1100px;display:flex;align-items:center;justify-content:center}'+
  '.pm-ring{position:relative;width:180px;height:230px;transform-style:preserve-3d;animation:pmGira 26s linear infinite}'+
  '.pm-stage:hover .pm-ring{animation-play-state:paused}'+
  '@keyframes pmGira{from{transform:rotateX(-8deg) rotateY(0)}to{transform:rotateX(-8deg) rotateY(-360deg)}}'+
  '.pm-slot{position:absolute;inset:0;border-radius:20px;overflow:hidden;background:#fff;border:1px solid rgba(232,199,102,.5);box-shadow:0 0 30px rgba(232,199,102,.18);cursor:pointer;padding:0}'+
  '.pm-slot img{width:100%;height:76%;object-fit:cover;display:block}'+
  '.pm-slot div{height:24%;background:#16190f;color:#fff;padding:6px 10px;text-align:left;font:700 12px "DM Sans";display:flex;flex-direction:column;justify-content:center}'+
  '.pm-slot div b{color:var(--oro);font-family:"Bebas Neue";font-size:19px;font-weight:400;line-height:1}'+
  '.pm-floor{position:absolute;bottom:22px;left:50%;width:420px;height:80px;margin-left:-210px;background:radial-gradient(ellipse,rgba(232,199,102,.35),transparent 70%);filter:blur(6px)}'+
  '.pm-trust{position:relative;z-index:2;margin-top:-34px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}'+
  '.pm-tr{background:rgba(22,25,15,.85);backdrop-filter:blur(10px);border:1px solid var(--linea);border-radius:16px;padding:14px;display:flex;gap:12px;align-items:center}'+
  '.pm-tr svg{flex-shrink:0}'+
  '.pm-tr b{display:block;font-size:13.5px;color:#fff}.pm-tr span{font-size:11.5px;color:rgba(241,236,218,.6)}'+
  '.pm-sec{padding:54px 0 10px}'+
  '.pm-h2{font-family:"Bebas Neue";font-size:40px;letter-spacing:1px;line-height:1;margin:0;color:#fff}'+
  '.pm-h2 small{display:block;font-family:"DM Sans";font-size:13px;letter-spacing:0;color:rgba(241,236,218,.6);margin-top:6px;font-weight:500}'+
  '.pm-cats{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px;margin-top:20px}'+
  '.pm-cat{position:relative;height:190px;border-radius:20px;border:1px solid var(--linea);background:linear-gradient(145deg,rgba(255,255,255,.07),rgba(255,255,255,.02));overflow:hidden;cursor:pointer;padding:0;text-align:left;color:#fff;font-family:"DM Sans";transform-style:preserve-3d;transform:perspective(900px) rotateX(var(--rx,0)) rotateY(var(--ry,0));transition:transform .18s ease-out,border-color .2s,box-shadow .2s}'+
  '.pm-cat:hover,.pm-cat.on{border-color:var(--oro);box-shadow:0 14px 40px rgba(232,199,102,.2)}'+
  '.pm-cat.on{background:linear-gradient(145deg,rgba(232,199,102,.2),rgba(232,199,102,.04))}'+
  '.pm-cat .ims{position:absolute;right:0;top:10px;width:70%;height:112px;transform-style:preserve-3d}'+
  '.pm-cat .ims img{position:absolute;width:70px;height:70px;object-fit:cover;border-radius:14px;border:2px solid rgba(255,255,255,.9);box-shadow:0 10px 22px rgba(0,0,0,.45);transition:transform .35s}'+
  '.pm-cat .ims img:nth-child(1){right:104px;top:16px;transform:translateZ(6px) rotate(-10deg)}'+
  '.pm-cat .ims img:nth-child(2){right:14px;top:2px;transform:translateZ(18px) rotate(6deg)}'+
  '.pm-cat .ims img:nth-child(3){right:58px;top:22px;transform:translateZ(30px) rotate(-3deg)}'+
  '.pm-cat:hover .ims img:nth-child(1){transform:translateZ(14px) rotate(-16deg) translateX(-10px)}'+
  '.pm-cat:hover .ims img:nth-child(2){transform:translateZ(26px) rotate(12deg) translateY(-6px)}'+
  '.pm-cat:hover .ims img:nth-child(3){transform:translateZ(38px) rotate(0) translateY(4px)}'+
  '.pm-cat .tx{position:absolute;left:0;right:0;bottom:0;padding:26px 16px 14px;transform:translateZ(60px);background:linear-gradient(to top,rgba(14,16,10,.96) 55%,rgba(14,16,10,0));border-radius:0 0 20px 20px}'+
  '.pm-cat .tx b{display:block;font-family:"Bebas Neue";font-size:28px;font-weight:400;letter-spacing:.5px;line-height:1}'+
  '.pm-cat .tx span{font-size:12px;color:var(--oro);font-weight:700}'+
  '.pm-cat .todo{position:absolute;right:18px;top:18px;font-family:"Bebas Neue";font-size:76px;line-height:1;color:rgba(232,199,102,.22)}'+
  '.pm-bar{display:flex;gap:12px;align-items:flex-end;justify-content:space-between;flex-wrap:wrap}'+
  '.pm-search{height:46px;min-width:0;flex:0 1 320px;border-radius:14px;border:1px solid var(--linea);background:rgba(255,255,255,.05);color:#fff;padding:0 16px;font:500 14px "DM Sans";outline:none}'+
  '.pm-search:focus{border-color:var(--oro);box-shadow:0 0 0 3px rgba(232,199,102,.15)}'+
  '.pm-prods{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:20px;margin-top:22px}'+
  '.pm-card{position:relative;border-radius:20px;background:linear-gradient(160deg,#1c2014,#12150d);border:1px solid rgba(255,255,255,.08);transform-style:preserve-3d;transform:perspective(900px) rotateX(var(--rx,0)) rotateY(var(--ry,0));transition:transform .16s ease-out,box-shadow .2s,border-color .2s;display:flex;flex-direction:column;animation:pmEntra .5s both}'+
  '.pm-card:hover{border-color:rgba(232,199,102,.55);box-shadow:0 22px 50px rgba(0,0,0,.5),0 0 0 1px rgba(232,199,102,.25)}'+
  '@keyframes pmEntra{from{opacity:0;transform:translateY(18px)}to{opacity:1}}'+
  '.pm-card .im{position:relative;margin:10px 10px 0;aspect-ratio:1/1;border-radius:14px;overflow:hidden;background:#fff;cursor:pointer;transform:translateZ(30px)}'+
  '.pm-card .im img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .5s}'+
  '.pm-card:hover .im img{transform:scale(1.07)}'+
  '.pm-card .gl{position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at var(--gx,50%) var(--gy,0%),rgba(255,255,255,.35),transparent 55%);opacity:0;transition:opacity .2s}'+
  '.pm-card:hover .gl{opacity:1}'+
  '.pm-card .tag{position:absolute;left:10px;top:10px;background:rgba(12,14,9,.85);color:var(--oro);font:800 10px "DM Sans";letter-spacing:1px;border-radius:999px;padding:4px 9px;text-transform:uppercase}'+
  '.pm-card .bd{padding:12px 14px 14px;display:flex;flex-direction:column;gap:4px;flex:1;transform:translateZ(20px)}'+
  '.pm-card .rb{font-size:10px;font-weight:800;letter-spacing:1.3px;color:var(--oro2);text-transform:uppercase}'+
  '.pm-card .nm{font-weight:700;font-size:14.5px;color:#fff;line-height:1.25;cursor:pointer;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:36px}'+
  '.pm-card .ps{font-size:11.5px;color:rgba(241,236,218,.55);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  '.pm-card .pr{font-family:"Bebas Neue";font-size:28px;line-height:1;color:var(--oro);margin-top:6px}'+
  '.pm-card .pr small{font-family:"DM Sans";font-size:12px;color:rgba(241,236,218,.55);margin-left:4px}'+
  '.pm-add{margin-top:10px;height:42px;border-radius:12px;border:0;font:800 13.5px "DM Sans";cursor:pointer;background:linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829);color:#1a1d13;transition:transform .12s}'+
  '.pm-add:active{transform:scale(.96)}'+
  '.pm-qty{margin-top:10px;height:42px;display:flex;align-items:center;justify-content:space-between;border-radius:12px;border:1px solid var(--oro);padding:0 6px;color:#fff;font-weight:800}'+
  '.pm-qty button{width:32px;height:32px;border-radius:9px;border:0;background:var(--oro);color:#1a1d13;font-size:18px;font-weight:900;cursor:pointer}'+
  '.pm-cart{position:relative;display:flex;align-items:center;gap:8px;border:0;border-radius:12px;padding:10px 14px;font:800 13px "DM Sans";cursor:pointer;background:linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829);color:#1a1d13}'+
  '.pm-wa{position:fixed;right:max(18px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));z-index:60;width:56px;height:56px;border-radius:50%;background:#25d366;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(0,0,0,.4)}'+
  '@media (max-width:820px){.pm-hgrid{grid-template-columns:1fr}.pm-stage{height:280px;order:-1}.pm-ring{width:122px;height:162px}.pm-floor{width:280px;margin-left:-140px}.pm-slot div{font-size:10.5px;padding:4px 7px}.pm-slot div b{font-size:15px}.pm-card,.pm-cat{transform:none!important}.pm-card .im,.pm-card .bd,.pm-cat .tx{transform:none}.pm-cat .ims,.pm-cat .ims img{transform:none!important}.pm-trust{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:-20px}.pm-prods{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.pm-cats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.pm-cat{height:160px}.pm-cat .ims{height:86px}.pm-cat .ims img{width:58px;height:58px}.pm-cat .ims img:nth-child(1){right:78px;top:18px}.pm-cat .ims img:nth-child(2){right:8px;top:4px}.pm-cat .ims img:nth-child(3){right:42px;top:22px}.pm-cat .tx b{font-size:21px}.pm-hero{padding:20px 0 56px}.pm-card .nm{font-size:13px}.pm-card .pr{font-size:23px}}'+
  '@media (max-width:480px){.pm-top .pm-wrap{height:56px!important}.pm-top img{width:32px!important;height:32px!important}.pm-subm{display:none}.pm-cart{padding:9px 12px;font-size:12.5px}.pm-badge{font-size:9.5px;letter-spacing:1.2px}.pm-h1{font-size:44px;margin:12px 0 10px}.pm-lead{font-size:14.5px;margin-bottom:18px}.pm-btn{padding:13px 16px;font-size:14px}.pm-stats{gap:18px;margin-top:22px}.pm-stats b{font-size:28px}.pm-tr{padding:10px;gap:8px}.pm-tr b{font-size:12.5px}.pm-tr span{font-size:10.5px}.pm-h2{font-size:32px}.pm-sec{padding-top:38px}.pm-card .bd{padding:10px 10px 12px}.pm-add{height:38px;font-size:12.5px}.pm-wa{width:50px;height:50px}}'+
  '@media (prefers-reduced-motion:reduce){.pm-ring,.pm-hero:before,.pm-h1 b{animation:none}}'+
  '.pm-envb{position:fixed;left:max(18px,env(safe-area-inset-left));bottom:max(18px,env(safe-area-inset-bottom));z-index:62;height:50px;display:flex;align-items:center;gap:8px;padding:0 18px;border-radius:999px;border:1px solid rgba(232,199,102,.6);background:rgba(18,21,13,.94);backdrop-filter:blur(8px);color:var(--oro);font:800 13.5px "DM Sans";cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.45)}.pm-envb.on,.pm-envb:hover{background:var(--oro);color:#1a1d13}'+
  '.pm-envm{position:fixed;left:max(18px,env(safe-area-inset-left));bottom:calc(max(18px,env(safe-area-inset-bottom)) + 62px);z-index:62;width:240px;background:#181b11;border:1px solid var(--linea);border-radius:16px;padding:8px;box-shadow:0 18px 40px rgba(0,0,0,.55);animation:pmEntra .2s both}'+
  '.pm-envm .t{font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:rgba(241,236,218,.5);padding:6px 8px 8px}'+
  '.pm-envm a,.pm-envm button{display:flex;align-items:center;gap:10px;width:100%;padding:9px 8px;border:0;border-radius:10px;background:none;color:#f1ecda;font:700 14px "DM Sans";text-decoration:none;cursor:pointer;text-align:left}.pm-envm a:hover,.pm-envm button:hover{background:rgba(232,199,102,.1)}'+
  '.pm-envm .ic{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0}'+
  '.pm-nav{position:sticky;top:calc(64px + env(safe-area-inset-top));z-index:49;background:rgba(18,21,13,.96);backdrop-filter:blur(8px);border-bottom:1px solid var(--linea)}'+
  '.pm-nav-in{display:flex;align-items:center;justify-content:space-between;gap:14px;height:52px}'+
  '.pm-nav-l{display:flex;align-items:center;gap:2px;min-width:0;overflow-x:auto;scrollbar-width:none}.pm-nav-l::-webkit-scrollbar{display:none}'+
  '.pm-nav-l>button,.pm-nav-dd>button{background:none;border:0;color:rgba(241,236,218,.78);font:600 13.5px "DM Sans";padding:8px 11px;border-radius:8px;cursor:pointer;white-space:nowrap}'+
  '.pm-nav-l>button:hover,.pm-nav-dd>button:hover,.pm-nav-dd>button.on{color:#fff;background:rgba(255,255,255,.06)}.pm-nav-dd .car{font-size:10px;opacity:.7}'+
  '.pm-nav-dd{position:static}.pm-dd{position:absolute;top:50px;z-index:56;min-width:260px;max-height:70vh;overflow:auto;background:#181b11;border:1px solid var(--linea);border-radius:12px;box-shadow:0 18px 40px rgba(0,0,0,.55);padding:6px}'+
  '.pm-dd button{display:flex;justify-content:space-between;gap:16px;width:100%;background:none;border:0;color:#f1ecda;font:600 13.5px "DM Sans";padding:10px 12px;border-radius:8px;cursor:pointer;text-align:left}.pm-dd button:hover{background:rgba(232,199,102,.1);color:var(--oro)}.pm-dd small{color:rgba(241,236,218,.45)}'+
  '.pm-nav-r{display:flex;align-items:center;gap:8px;flex-shrink:0}'+
  '.pm-nav-bus{width:280px;height:36px;border-radius:10px;border:1px solid var(--linea);background:rgba(255,255,255,.06);color:#fff;padding:0 12px;font:500 13px "DM Sans";outline:none}.pm-nav-bus:focus{border-color:var(--oro)}'+
  '.pm-share{display:flex;align-items:center;gap:6px;background:none;border:1px solid var(--linea);color:var(--oro);font:700 12.5px "DM Sans";padding:8px 12px;border-radius:10px;cursor:pointer;white-space:nowrap}'+
  '.pm-vermas{background:none;border:0;color:#6ea8ff;font:700 13.5px "DM Sans";cursor:pointer;padding:0 0 8px}'+
  '.pm-fila-w{position:relative}.pm-fila{scrollbar-width:none}.pm-fila::-webkit-scrollbar{display:none}'+
  '.pm-fl{position:absolute;top:42%;z-index:2;width:44px;height:44px;border-radius:50%;border:1px solid var(--linea);background:rgba(24,27,17,.92);color:var(--oro);font-size:26px;line-height:1;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.45)}.pm-fl.l{left:-14px}.pm-fl.r{right:-14px}'+
  '.pm-lst{display:grid;grid-template-columns:250px minmax(0,1fr);gap:26px;align-items:start}'+
  '.pm-lst-side{position:sticky;top:130px;max-height:calc(100vh - 144px);overflow:auto;scrollbar-width:thin;padding-right:4px}'+
  '.pm-lst-t{font-family:"Bebas Neue";font-size:34px;font-weight:400;letter-spacing:.5px;margin:0;color:#fff;line-height:1}.pm-lst-n{font-size:12.5px;color:rgba(241,236,218,.55);margin:4px 0 14px}'+
  '.pm-side{display:flex;flex-direction:column;gap:10px}'+
  '.pm-sw{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;text-align:left;background:var(--panel);border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:12px 14px;cursor:pointer;color:#f1ecda;font-family:"DM Sans"}.pm-sw.fijo{cursor:default}'+
  '.pm-sw .tx b{display:block;font-size:13.5px;font-weight:700}.pm-sw .tx small{display:block;font-size:11px;color:rgba(241,236,218,.5);margin-top:2px}'+
  '.pm-sw .tg{width:36px;height:20px;border-radius:999px;background:rgba(255,255,255,.15);position:relative;flex-shrink:0;transition:background .2s}.pm-sw .tg i{position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .2s}.pm-sw.on .tg{background:var(--oro2)}.pm-sw.on .tg i{left:18px}'+
  '.pm-fil{padding:12px 2px 4px}.pm-fil h4{margin:0 0 6px;font-size:14px;font-weight:800;color:#fff}'+
  '.pm-fil>button{display:block;width:100%;text-align:left;background:none;border:0;color:rgba(241,236,218,.72);font:500 13px "DM Sans";padding:5px 0;cursor:pointer}.pm-fil>button:hover,.pm-fil>button.on{color:var(--oro)}.pm-fil>button.on{font-weight:800}.pm-fil small{color:rgba(241,236,218,.4)}'+
  '.pm-fil>button.quitar{color:#6ea8ff;font-weight:700}'+
  '.pm-rng{display:flex;align-items:center;gap:6px;margin-top:8px}.pm-rng input{flex:1;min-width:0;height:34px;border-radius:8px;border:1px solid var(--linea);background:rgba(255,255,255,.05);color:#fff;padding:0 8px;font:500 12.5px "DM Sans";outline:none}.pm-rng span{color:rgba(241,236,218,.4)}.pm-rng button{width:34px;height:34px;border-radius:50%;border:0;background:rgba(232,199,102,.2);color:var(--oro);font-size:20px;cursor:pointer;flex-shrink:0}'+
  '.pm-limpiar{margin-top:6px;background:none;border:1px solid var(--linea);color:var(--oro);border-radius:10px;padding:9px;font:700 12.5px "DM Sans";cursor:pointer}'+
  '.pm-lst-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.pm-lst-mob{display:none}'+
  '.pm-chips{display:flex;gap:6px;flex-wrap:wrap}.pm-chips button{background:rgba(232,199,102,.12);border:1px solid rgba(232,199,102,.35);color:var(--oro);border-radius:999px;padding:6px 11px;font:700 12px "DM Sans";cursor:pointer}'+
  '.pm-ord{font-size:13px;color:rgba(241,236,218,.6)}.pm-ord select{background:none;border:0;color:#6ea8ff;font:700 13px "DM Sans";cursor:pointer;outline:none}.pm-ord option{background:#181b11;color:#fff}'+
  '.pm-mob-btns{display:none}'+
  '.pm-lst .pm-prods{margin-top:14px;grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}'+
  '.pm-card .tag.mv{background:#ff7733;color:#fff;border-radius:4px}'+
  '.pm-card .antes{font-size:12px;color:rgba(241,236,218,.45);margin-top:4px}.pm-card .antes+.pr{margin-top:0}'+
  '.pm-card .pr .off{font-family:"DM Sans";font-size:12.5px;font-weight:800;color:#5be38f;margin-left:7px;letter-spacing:0}'+
  '.pm-card .llega{align-self:flex-start;font-size:11.5px;font-weight:800;color:#5be38f;background:rgba(91,227,143,.1);border-radius:4px;padding:2px 6px;margin-top:4px}'+
  '.pm-card .vend{font-size:11px;color:rgba(241,236,218,.5)}'+
  '.pm-hoja-bg{position:fixed;inset:0;z-index:110;background:rgba(0,0,0,.6);display:flex;align-items:flex-end}'+
  '.pm-hoja{width:100%;max-height:85vh;overflow:auto;background:#14170e;border-top:2px solid var(--oro2);border-radius:18px 18px 0 0;padding:14px max(16px,env(safe-area-inset-right)) calc(18px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));animation:pmEntra .25s both}'+
  '.pm-hoja-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.pm-hoja-h b{font-size:17px;color:#fff}.pm-hoja-h button{background:none;border:0;color:var(--oro);font-size:20px;cursor:pointer}'+
  '.pm-hoja .pm-fil>button{padding:10px 0;font-size:14.5px;border-bottom:1px solid rgba(255,255,255,.05)}'+
  '@media (max-width:900px){.pm-nav-bus{width:180px}}'+
  '@media (max-width:820px){.pm-lst{grid-template-columns:minmax(0,1fr)}.pm-lst-side{display:none}.pm-lst-mob{display:block;width:100%}.pm-ord-d{display:none}.pm-mob-btns{display:flex;gap:8px;width:100%}.pm-mob-btns button{flex:1;height:42px;border-radius:12px;border:1px solid var(--linea);background:rgba(255,255,255,.05);color:#f1ecda;font:700 13px "DM Sans";cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 10px}.pm-lst .pm-prods{grid-template-columns:repeat(2,minmax(0,1fr))}.pm-fl{display:none}.pm-nav-r .pm-nav-bus{display:none}.pm-nav-in{height:46px;gap:8px}.pm-share{padding:7px 10px}.pm-dd{left:12px;right:12px;min-width:0;top:46px}}'+
  '@media (max-width:480px){.pm-nav{top:calc(56px + env(safe-area-inset-top))}}'+
  '@media (max-width:820px){.pm-lst-mob .pm-lst-n{margin-bottom:8px}}'+
  // 15-12-2026: paleta híbrida (Luis eligió la B): barra, portada y pie en oliva oscuro; catálogo claro para que luzcan las fotos;
  // dorado solo en botones, ofertas y detalles.
  '.pm{--bg:#F5F4F0;--ink:#2B2E20;--suave:#6F725F;--borde:#E4E1D6;--oroT:#8A6D1F;background:var(--bg);color:var(--ink)}'+
  '.pm-top{background:rgba(43,46,32,.96)}.pm-nav{background:#3A3D2E}'+
  '.pm-hero{background:#2B2E20;color:#f1ecda;padding-bottom:84px}'+
  '.pm-tr{background:#fff;border:1px solid var(--borde);box-shadow:0 10px 28px rgba(43,46,32,.12)}.pm-tr b{color:var(--ink)}.pm-tr span{color:var(--suave)}.pm-tr svg path{stroke:#B08F30}'+
  '.pm-h2{color:var(--ink)}.pm-h2 small{color:var(--suave)}'+
  '.pm-cat{background:#fff;border:1px solid var(--borde);color:var(--ink);box-shadow:0 2px 10px rgba(43,46,32,.05)}.pm-cat:hover,.pm-cat.on{border-color:#C8A84B;box-shadow:0 14px 34px rgba(43,46,32,.14)}.pm-cat.on{background:#fffdf6}'+
  '.pm-cat .tx{background:linear-gradient(to top,#fff 58%,rgba(255,255,255,0))}.pm-cat .tx span{color:var(--oroT)}.pm-cat .todo{color:rgba(200,168,75,.35)}.pm-cat .ims img{border-color:#fff;box-shadow:0 8px 18px rgba(43,46,32,.18)}'+
  '.pm-search{background:#fff;border-color:var(--borde);color:var(--ink)}'+
  '.pm-card{background:#fff;border:1px solid var(--borde);box-shadow:0 2px 10px rgba(43,46,32,.05)}.pm-card:hover{border-color:#C8A84B;box-shadow:0 18px 40px rgba(43,46,32,.16)}'+
  '.pm-card .gl{background:radial-gradient(circle at var(--gx,50%) var(--gy,0%),rgba(200,168,75,.16),transparent 55%)}'+
  '.pm-card .rb{color:var(--oroT)}.pm-card .nm{color:var(--ink)}.pm-card .ps,.pm-card .vend,.pm-card .antes{color:var(--suave)}'+
  '.pm-card .pr{color:var(--ink)}.pm-card .pr small{color:var(--suave)}.pm-card .pr .off{color:#1f9d55}.pm-card .llega{color:#1a7f45;background:#e6f5ec}'+
  '.pm-qty{color:var(--ink)}'+
  '.pm-vermas{color:#2f6fd6}'+
  '.pm-fl{background:#fff;border-color:var(--borde);color:var(--ink);box-shadow:0 6px 18px rgba(43,46,32,.18)}'+
  '.pm-lst-t{color:var(--ink)}.pm-lst-n{color:var(--suave)}'+
  '.pm-sw{background:#fff;border-color:var(--borde);color:var(--ink)}.pm-sw .tx small{color:var(--suave)}.pm-sw .tg{background:#d9d6cb}'+
  '.pm-fil h4{color:var(--ink)}.pm-fil>button{color:#4d5040}.pm-fil>button:hover,.pm-fil>button.on{color:var(--oroT)}.pm-fil small{color:#9a9c8c}.pm-fil>button.quitar{color:#2f6fd6}'+
  '.pm-rng input{background:#fff;border-color:var(--borde);color:var(--ink)}.pm-rng span{color:#9a9c8c}.pm-rng button{background:rgba(200,168,75,.18);color:var(--oroT)}'+
  '.pm-limpiar{border-color:var(--borde);color:var(--oroT)}'+
  '.pm-chips button{background:#fff8e3;border-color:rgba(200,168,75,.45);color:var(--oroT)}'+
  '.pm-ord{color:var(--suave)}.pm-ord select{color:#2f6fd6}.pm-ord option{background:#fff;color:var(--ink)}'+
  '.pm-mob-btns button{background:#fff!important;border-color:var(--borde)!important;color:var(--ink)!important}'+
  '.pm-hoja{background:#fff}.pm-hoja-h b{color:var(--ink)}.pm-hoja-h button{color:var(--oroT)}.pm-hoja .pm-fil>button{border-bottom-color:#eee}'+
  '.pm-fila>button{background:#fff!important;border:1px solid var(--borde)!important;color:var(--ink)!important;box-shadow:0 2px 10px rgba(43,46,32,.05)}.pm-fila>button b{color:var(--ink)!important}.pm-fila>button s{color:var(--suave)!important}'+
  '.pm-fila>button div[style*="5be38f"]{color:#1a7f45!important}'+
  '.pm-vacio-l{color:var(--suave)!important}';
  // Carrusel: primero los productos destacados (de distintas categorías), después el resto.
  var ringBase=conFoto.filter(function(x){return x.destacado;}).concat(conFoto.filter(function(x){return !x.destacado;}));
  var ringItems=ringBase.slice(0,Math.min(8,ringBase.length));
  while(ringItems.length>0&&ringItems.length<6)ringItems=ringItems.concat(ringItems).slice(0,6);
  var radio=ringItems.length?(esMovil?Math.max(150,Math.round(66/Math.tan(Math.PI/ringItems.length))+14):Math.max(220,Math.round(100/Math.tan(Math.PI/ringItems.length))+20)):0;
  var ico=function(d){return React.createElement('svg',{width:24,height:24,viewBox:'0 0 24 24',fill:'none',stroke:'#e8c766',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round'},React.createElement('path',{d:d}));};

  return React.createElement('div',{className:'pm',style:{minHeight:'100vh',fontFamily:'DM Sans',paddingBottom:90}},
    React.createElement('style',null,CSS_PM),

    // ── Barra superior ──
    React.createElement('div',{className:'pm-top',style:{paddingTop:'env(safe-area-inset-top)'}},
      React.createElement('div',{className:'pm-wrap',style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,height:64}},
        React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,minWidth:0,cursor:'pointer'},onClick:function(){window.scrollTo({top:0,behavior:'smooth'});}},
          React.createElement('img',{src:'logo.jpg',alt:'',style:{width:38,height:38,borderRadius:10,objectFit:'cover',border:'1px solid rgba(232,199,102,.6)'}}),
          React.createElement('div',{style:{minWidth:0}},
            React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:24,letterSpacing:2,color:'#e8c766',lineHeight:1}},'PGSO MARKET'),
            React.createElement('div',{className:'pm-subm',style:{fontSize:9.5,color:'rgba(241,236,218,.6)',letterSpacing:1.4,marginTop:2,whiteSpace:'nowrap'}},'TIENDA ONLINE · ENVÍO A DOMICILIO'))),
        React.createElement('div',{style:{display:'flex',alignItems:'center',gap:8}},
          misPedidos.length>0&&React.createElement('button',{onClick:function(){setPanel('mispedidos');},className:'pm-btn s',style:{padding:'10px 12px',fontSize:12,borderRadius:12,whiteSpace:'nowrap'}},'Mis pedidos'),
          React.createElement('button',{id:'pm-cart',className:'pm-cart',onClick:function(){setPanel('carrito');}},
            React.createElement('svg',{width:19,height:19,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2.2,strokeLinecap:'round',strokeLinejoin:'round',style:{display:'block'}},React.createElement('circle',{cx:9,cy:20,r:1.4}),React.createElement('circle',{cx:18,cy:20,r:1.4}),React.createElement('path',{d:'M2 3h3l2.6 12.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L22 7H6.2'})),
            cantidadItems>0?formatoCLP(totalCarrito):'Carrito',
            cantidadItems>0&&React.createElement('span',{style:{position:'absolute',top:-7,right:-7,background:'#e0473c',color:'#fff',borderRadius:10,fontSize:10,fontWeight:800,padding:'2px 6px',minWidth:16,textAlign:'center'}},Math.round(cantidadItems*10)/10))))),

    renderNavTienda(),
    catMenu&&React.createElement('div',{style:{position:'fixed',inset:0,zIndex:48},onClick:function(){setCatMenu(false);}}),
    !tiendaAbierta&&React.createElement('div',{style:{background:'#3a1512',color:'#ffb3a8',textAlign:'center',padding:'10px 16px',fontSize:13,fontWeight:600}},
      (configTienda&&configTienda.mensajeCerrado)||'Pgso Market está cerrado por el momento. Puedes ver el catálogo, pero no se pueden generar pedidos ahora mismo.'),

    // ── Portada con carrusel 3D ──
    React.createElement('div',{className:'pm-hero pm-grid-bg'},
      React.createElement('div',{className:'pm-wrap pm-hgrid'},
        React.createElement('div',null,
          React.createElement('div',{className:'pm-badge'},React.createElement('i'),'TIENDA ONLINE · DESPACHO EN SANTIAGO'),
          React.createElement('h1',{className:'pm-h1'},'Compra lo que necesitas. ',React.createElement('b',null,'Te lo llevamos a la puerta.')),
          React.createElement('p',{className:'pm-lead'},'Productos para tu casa, tu día a día y mucho más, con despacho a domicilio en Santiago por la flota de TransPgso. Compras en minutos y sigues tu pedido en línea hasta que llega.'),
          React.createElement('div',{style:{display:'flex',gap:10,flexWrap:'wrap'}},
            React.createElement('button',{className:'pm-btn p',onClick:irProductos},'Ver productos',React.createElement('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2.4,strokeLinecap:'round'},React.createElement('path',{d:'M5 12h14M13 6l6 6-6 6'}))),
            empresa.whatsapp&&React.createElement('a',{className:'pm-btn s',href:'https://wa.me/'+empresa.whatsapp+'?text='+encodeURIComponent('Hola, tengo una consulta sobre Pgso Market'),target:'_blank',rel:'noopener'},'Hablar con nosotros')),
          React.createElement('div',{className:'pm-stats'},
            React.createElement('div',null,React.createElement('b',null,productos.length),React.createElement('span',null,'productos')),
            React.createElement('div',null,React.createElement('b',null,rubrosCon.length),React.createElement('span',null,'categorías')),
            React.createElement('div',null,React.createElement('b',null,'24 H'),React.createElement('span',null,'despacho hábil')))),
        ringItems.length>0&&React.createElement('div',{className:'pm-stage'},
          React.createElement('div',{className:'pm-floor'}),
          React.createElement('div',{className:'pm-ring'},ringItems.map(function(x,i){
            return React.createElement('button',{key:i,className:'pm-slot',onClick:function(){abrirFicha(x.id);},style:{transform:'rotateY('+(i*360/ringItems.length)+'deg) translateZ('+radio+'px)'}},
              React.createElement('img',{src:mini(x.foto_url,360),alt:x.nombre,decoding:'async'}),
              React.createElement('div',null,React.createElement('span',{style:{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},x.nombre),React.createElement('b',null,formatoCLP(x.precio))));}))))),

    // ── Beneficios ──
    React.createElement('div',{className:'pm-wrap'},
      React.createElement('div',{className:'pm-trust'},
        [['Envío a domicilio','Flota propia en Santiago','M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
         ['Pago seguro','Mercado Pago o transferencia','M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
         ['Pago por transferencia','Rápido y sin comisiones','M3 6h18v12H3zM3 10h18M7 15h4'],
         ['Seguimiento en línea','Sabes dónde va tu pedido','M3 12h4l3-8 4 16 3-8h4']].map(function(t){
          return React.createElement('div',{key:t[0],className:'pm-tr'},ico(t[2]),React.createElement('div',{style:{minWidth:0}},React.createElement('b',null,t[0]),React.createElement('span',null,t[1])));}))),

    // ── Ofertas y lo más vendido (filas deslizables) ──
    (function(){
      var filas=[];
      var ofertas=productos.filter(function(x){return +x.precio_antes>+x.precio&&x.stock_disponible>0;});
      if(ofertas.length)filas.push(['Ofertas','Precios rebajados por tiempo limitado',ofertas,{oferta:true,orden:'descuento'}]);
      var mv=vendidos.map(function(v){return productos.find(function(x){return x.id===v.producto_id;});}).filter(function(x){return x&&x.stock_disponible>0;});
      if(mv.length>=3)filas.push(['Lo más vendido','Lo que más están comprando',mv,{orden:'vendidos'}]);
      var dest=productos.filter(function(x){return x.destacado&&x.foto_url&&x.stock_disponible>0;});
      if(dest.length>=4)filas.push(['Destacados de la semana','Elegidos por el equipo Pgso',dest,{}]);
      return filas.map(function(f,fi){var rid='pm-fila-'+fi;
        function mover(d){var el=document.getElementById(rid);if(el)el.scrollBy({left:d*el.clientWidth*0.85,behavior:'smooth'});}
        return React.createElement('div',{key:f[0],className:'pm-wrap pm-sec',style:{paddingBottom:0}},
          React.createElement('div',{style:{display:'flex',alignItems:'flex-end',gap:14,flexWrap:'wrap'}},
            React.createElement('h2',{className:'pm-h2'},f[0],React.createElement('small',null,f[1])),
            React.createElement('button',{type:'button',className:'pm-vermas',onClick:function(){irListado(f[3]);}},'Ver más')),
          React.createElement('div',{className:'pm-fila-w'},
          React.createElement('button',{type:'button',className:'pm-fl l','aria-label':'Anterior',onClick:function(){mover(-1);}},'‹'),
          React.createElement('button',{type:'button',className:'pm-fl r','aria-label':'Siguiente',onClick:function(){mover(1);}},'›'),
          React.createElement('div',{id:rid,className:'pm-fila',style:{display:'flex',gap:14,overflowX:'auto',scrollSnapType:'x mandatory',padding:'16px 2px 8px',WebkitOverflowScrolling:'touch'}},
            f[2].map(function(x){var off=+x.precio_antes>+x.precio;
              return React.createElement('button',{key:x.id,onClick:function(){abrirFicha(x.id);},style:{flex:'0 0 168px',scrollSnapAlign:'start',textAlign:'left',padding:0,border:'1px solid rgba(232,199,102,.25)',borderRadius:16,background:'linear-gradient(160deg,#1c2014,#12150d)',cursor:'pointer',overflow:'hidden',fontFamily:'DM Sans',color:'#fff'}},
                React.createElement('div',{style:{position:'relative',background:'#fff',aspectRatio:'1/1'}},React.createElement('img',{src:mini(x.foto_url,320),alt:x.nombre,style:{width:'100%',height:'100%',objectFit:'cover',display:'block'}}),
                  off&&React.createElement('span',{style:{position:'absolute',left:8,top:8,background:'#e0473c',color:'#fff',borderRadius:999,padding:'3px 8px',fontSize:11,fontWeight:800}},'-'+Math.round((1-x.precio/x.precio_antes)*100)+'%')),
                React.createElement('div',{style:{padding:'9px 10px 11px'}},
                  React.createElement('div',{style:{fontSize:12.5,fontWeight:700,lineHeight:1.25,height:31,overflow:'hidden'}},x.nombre),
                  esMasVendido(x.id)&&React.createElement('span',{style:{display:'inline-block',marginTop:5,background:'#ff7733',color:'#fff',fontSize:9.5,fontWeight:800,letterSpacing:.6,borderRadius:3,padding:'2px 5px'}},'MÁS VENDIDO'),
                  React.createElement('div',{style:{marginTop:5,display:'flex',alignItems:'baseline',gap:6}},React.createElement('b',{style:{fontFamily:'Bebas Neue',fontSize:22,fontWeight:400,color:'#e8c766'}},formatoCLP(x.precio)),off&&React.createElement('s',{style:{fontSize:11,color:'rgba(241,236,218,.45)'}},formatoCLP(x.precio_antes))),
                  React.createElement('div',{style:{marginTop:3,fontSize:11,fontWeight:700,color:'#5be38f'}},textoLlega())));}))));});
    })(),

    // ── Categorías en tarjetas 3D ──
    rubrosCon.length>0&&React.createElement('div',{className:'pm-wrap pm-sec'},
      React.createElement('h2',{className:'pm-h2'},'Explora por categoría',React.createElement('small',null,'Elige una categoría para ver sus productos.')),
      React.createElement('div',{className:'pm-cats'},
        [{id:'todos',nombre:'Todo el catálogo'}].concat(rubrosCon).map(function(r){
          var ps=r.id==='todos'?productos:productos.filter(function(x){return x.rubro_id===r.id;});
          var ims=ps.filter(function(x){return x.foto_url;}).slice(0,3);
          var on=String(rubroActivo)===String(r.id);
          return React.createElement('button',{key:r.id,className:'pm-cat'+(on?' on':''),onMouseMove:inclinar,onMouseLeave:soltar,onClick:function(){setRubroActivo(r.id);setTimeout(irProductos,60);}},
            r.id==='todos'&&React.createElement('div',{className:'todo'},ps.length),
            r.id!=='todos'&&React.createElement('div',{className:'ims'},ims.map(function(x){return React.createElement('img',{key:x.id,src:mini(x.foto_url,180),alt:''});})),
            React.createElement('div',{className:'tx'},React.createElement('b',null,r.id==='todos'?r.nombre:nomRubro(r.nombre)),React.createElement('span',null,ps.length+' producto'+(ps.length!==1?'s':'')+'  →')));}))),

    // ── Productos: listado con filtros y orden ──
    renderListado(),

    toastP&&!panel&&React.createElement('div',{style:{position:'fixed',left:'50%',transform:'translateX(-50%)',top:'max(78px,calc(env(safe-area-inset-top) + 78px))',zIndex:80,display:'flex',alignItems:'center',gap:10,background:'rgba(22,25,15,.96)',border:'1px solid rgba(232,199,102,.5)',borderRadius:14,padding:'8px 10px 8px 8px',boxShadow:'0 12px 30px rgba(0,0,0,.45)',color:'#fff',maxWidth:'calc(100vw - 32px)',animation:'pmEntra .3s both'}},
      toastP.foto_url&&React.createElement('img',{src:mini(toastP.foto_url,96),alt:'',style:{width:40,height:40,borderRadius:8,objectFit:'cover',background:'#fff'}}),
      React.createElement('div',{style:{minWidth:0}},React.createElement('div',{style:{fontSize:11,color:'#5be38f',fontWeight:800}},'Agregado al carrito'),React.createElement('div',{style:{fontSize:12.5,fontWeight:700,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',maxWidth:200}},toastP.nombre)),
      React.createElement('button',{onClick:function(){setToastP(null);setPanel('carrito');},style:{border:0,borderRadius:10,background:'#e8c766',color:'#1a1d13',fontWeight:800,fontSize:12,padding:'8px 10px',cursor:'pointer',fontFamily:'DM Sans',whiteSpace:'nowrap'}},'Ver carrito')),
    // 13-12-2026: botón flotante para enviar rápido el enlace de la tienda por WhatsApp o mensaje de texto.
    !panel&&!hoja&&(function(){
      var E=React.createElement,url=location.origin+(esHostMarket?'/':'/tienda/');
      var txt='Mira Pgso Market, tienda online con envío a domicilio en Santiago: '+url;
      var abajo=cantidadItems>0?'max(96px,calc(env(safe-area-inset-bottom) + 96px))':undefined;
      return E(React.Fragment,null,
        envLink&&E('div',{style:{position:'fixed',inset:0,zIndex:61},onClick:function(){setEnvLink(false);}}),
        envLink&&E('div',{className:'pm-envm',style:{bottom:abajo?'calc('+abajo+' + 64px)':undefined}},
          E('div',{className:'t'},'Enviar el enlace de la tienda'),
          E('a',{href:'https://wa.me/?text='+encodeURIComponent(txt),target:'_blank',rel:'noopener',onClick:function(){setEnvLink(false);}},E('span',{className:'ic',style:{background:'#25d366'}},E('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'#fff'},E('path',{d:'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z'}))),'WhatsApp'),
          E('a',{href:'sms:?&body='+encodeURIComponent(txt),onClick:function(){setEnvLink(false);}},E('span',{className:'ic',style:{background:'#2f6fd6'}},E('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'#fff',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round'},E('path',{d:'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z'}))),'Mensaje de texto'),
          E('button',{type:'button',onClick:function(){copiarTexto(url).then(function(ok){setShareMsg(ok?'Enlace copiado':'No se pudo copiar');setTimeout(function(){setShareMsg('');},2000);});setEnvLink(false);}},E('span',{className:'ic',style:{background:'#3a3d2e'}},E('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'#fff',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round'},E('path',{d:'M8 8h12v12H8zM4 16V4h12'}))),'Copiar enlace'),
          navigator.share&&E('button',{type:'button',onClick:function(){setEnvLink(false);navigator.share({title:'Pgso Market',text:'Mira Pgso Market, tienda online con envío a domicilio en Santiago',url:url}).catch(function(){});}},E('span',{className:'ic',style:{background:'#7a4fd6'}},E('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'#fff',strokeWidth:2,strokeLinecap:'round'},E('circle',{cx:18,cy:5,r:2.5}),E('circle',{cx:6,cy:12,r:2.5}),E('circle',{cx:18,cy:19,r:2.5}),E('path',{d:'M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4'}))),'Más opciones')),
        E('button',{type:'button',className:'pm-envb'+(envLink?' on':''),style:{bottom:abajo},onClick:function(){setEnvLink(!envLink);}},
          E('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2.2,strokeLinecap:'round',strokeLinejoin:'round'},E('path',{d:'M22 2L11 13M22 2l-7 20-4-9-9-4z'})),
          shareMsg||'Enviar link'));
    })(),
    empresa.whatsapp&&React.createElement('a',{className:'pm-wa',href:'https://wa.me/'+empresa.whatsapp+'?text='+encodeURIComponent('Hola, tengo una consulta sobre Pgso Market'),target:'_blank',rel:'noopener',title:'Escríbenos por WhatsApp',style:{bottom:cantidadItems>0&&!panel?'max(96px,calc(env(safe-area-inset-bottom) + 96px))':undefined}},
      React.createElement('svg',{width:28,height:28,viewBox:'0 0 24 24',fill:'#fff'},React.createElement('path',{d:'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.2z'}))),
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
            p.proveedor&&E('div',{style:{fontSize:12,color:COLORES.textoSuave,marginTop:-6}},'Vendido por ',E('b',{style:{color:COLORES.texto}},p.proveedor),' · despachado por Pgso Market'),
            p.vendedor_id&&E('div',{style:{fontSize:11.5,color:COLORES.textoSuave,marginTop:2}},[(p.condicion&&p.condicion!=='nuevo')?('Producto '+p.condicion):'Producto nuevo','Garantía '+Math.max(6,+p.garantia_meses||6)+' meses','Derecho a retracto de 10 días desde que lo recibes'].join(' · ')),
            E('div',{style:{fontFamily:'Bebas Neue',fontSize:34,lineHeight:1,letterSpacing:1,color:COLORES.oscuro}},p.nombre),
            E('div',{style:{display:'flex',alignItems:'baseline',gap:8,flexWrap:'wrap'}},E('span',{style:{fontFamily:'Bebas Neue',fontSize:38,color:COLORES.verde,lineHeight:1}},formatoCLP(p.precio)),E('span',{style:{fontSize:13,color:COLORES.textoSuave}},unidadLabel(p.unidad_venta)),+p.precio_antes>+p.precio&&E('s',{style:{fontSize:15,color:COLORES.textoSuave}},formatoCLP(p.precio_antes)),+p.precio_antes>+p.precio&&E('span',{style:{background:'#e0473c',color:'#fff',borderRadius:8,padding:'2px 8px',fontSize:12,fontWeight:800}},'Ahorras '+formatoCLP(p.precio_antes-p.precio))),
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
    cantidadItems>0&&!panel&&React.createElement('div',{style:{position:'fixed',left:0,right:0,bottom:0,padding:'12px 18px',paddingBottom:'max(12px,env(safe-area-inset-bottom))',background:'rgba(18,21,13,.96)',backdropFilter:'blur(10px)',borderTop:'1px solid rgba(232,199,102,.35)',boxShadow:'0 -4px 16px rgba(0,0,0,0.08)',zIndex:60}},
      React.createElement('div',{style:{maxWidth:960,margin:'0 auto',display:'flex',alignItems:'center',justifyContent:'space-between',gap:14}},
        React.createElement('div',null,
          React.createElement('div',{style:{fontSize:10,color:'rgba(241,236,218,.6)',letterSpacing:1,textTransform:'uppercase'}},(Math.round(cantidadItems*10)/10)+' producto'+(cantidadItems!==1?'s':'')),
          React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:22,color:'#e8c766'}},formatoCLP(totalCarrito))
        ),
        React.createElement('button',{className:'pm-btn p',style:{padding:'12px 20px'},onClick:function(){setPanel('carrito');}},'Ver carrito')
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
        React.createElement('div',{style:{fontSize:12,color:COLORES.textoSuave,marginTop:-8,marginBottom:14}},'El envío a domicilio se calcula al confirmar tu pedido.'),
        faltaMinimo&&React.createElement('div',{style:{background:'#fff6e0',color:'#8a6d1f',borderRadius:8,padding:'10px 12px',fontSize:12.5,marginBottom:12,fontWeight:600}},'La compra mínima es de '+formatoCLP(DESP.minimoCompra)+'. Te faltan '+formatoCLP(DESP.minimoCompra-totalCarrito)+'.'),
        React.createElement('button',{style:Object.assign({},sBtnPrimario,{width:'100%',opacity:tiendaAbierta&&!faltaMinimo?1:0.5}),disabled:!tiendaAbierta||faltaMinimo,onClick:function(){setPanel('checkout');}},tiendaAbierta?'Continuar con el pedido →':'Tienda cerrada')
      )
    ),

    // ── Checkout a página completa ──
    panel==='checkout'&&renderCheckout(),

    // ── Panel: CONFIRMACIÓN ──
    panel==='confirmacion'&&pedidoOk&&React.createElement(PanelOverlay,{onClose:function(){setPanel(null);},titulo:'Pedido recibido',ocultarVolver:true},
      React.createElement('div',{style:{textAlign:'center',padding:'6px 0 24px'}},
        React.createElement('div',{style:{width:64,height:64,borderRadius:'50%',background:COLORES.verdeClaro,border:'2px solid '+COLORES.verde,margin:'0 auto 12px',display:'flex',alignItems:'center',justifyContent:'center'}},
          React.createElement('svg',{width:30,height:30,viewBox:'0 0 24 24',fill:'none',stroke:COLORES.verde,strokeWidth:3,strokeLinecap:'round',strokeLinejoin:'round'},React.createElement('path',{d:'M5 12l5 5L20 7'}))),
        React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:30,letterSpacing:1,color:COLORES.oscuro}},'Pedido N° '+pedidoOk.id),
        pedidoOk.fecha&&React.createElement('div',{style:{fontSize:13.5,color:COLORES.exito,fontWeight:700,marginBottom:6}},(pedidoOk.retiro?'Retiro en bodega el ':'Entrega el ')+fechaTexto(new Date(pedidoOk.fecha+'T12:00:00'))),
        React.createElement('div',{style:{fontSize:14,color:COLORES.texto,marginBottom:6}},pedidoOk.medio==='mercadopago'?'Total a pagar: ':'Total a transferir: ',React.createElement('b',null,formatoCLP(pedidoOk.total))),
        pedidoOk.medio!=='mercadopago'&&React.createElement('div',{style:{fontSize:13,color:COLORES.textoSuave,marginBottom:16,lineHeight:1.5}},'Copia los datos, pégalos en tu banco y escribe tu número de pedido en el comentario. '+(pedidoOk.retiro?'Cuando confirmemos tu pago, preparamos tu pedido para que lo retires en bodega.':'Cuando confirmemos tu pago, preparamos y despachamos tu pedido.')),
        pedidoOk.medio==='mercadopago'?React.createElement('div',{style:{textAlign:'center',background:COLORES.verdeClaro,borderRadius:10,padding:14,marginBottom:16,fontSize:13.5}},
            !mpIr||mpIr.e==='cargando'?'Abriendo Mercado Pago para que completes el pago…':React.createElement(React.Fragment,null,React.createElement('div',{style:{color:COLORES.peligro,marginBottom:10}},mpIr.msg),React.createElement('button',{style:sBtnPrimario,onClick:function(){irAMercadoPago(pedidoOk.id,pedidoOk.token);}},'Intentar de nuevo'))):
        React.createElement('div',{style:{textAlign:'left',background:COLORES.verdeClaro,borderRadius:10,padding:12,marginBottom:16}},renderDatosBancarios(configTienda&&configTienda.datosBancarios,pedidoOk.total,'N° '+pedidoOk.id)),
        // 13-12-2026: el número de seguimiento se entrega recién cuando el panel confirma el pedido (llega por correo).
        React.createElement('div',{style:{textAlign:'left',background:'#fff',border:'1px solid '+COLORES.borde,borderRadius:10,padding:'12px 14px',marginBottom:16,fontSize:13,lineHeight:1.55,color:COLORES.texto}},
          React.createElement('b',{style:{display:'block',marginBottom:4}},'Revisa tu correo'),
          'Te enviamos el resumen de tu compra a ',React.createElement('b',null,pedidoOk.email||'tu email'),'. Cuando confirmemos tu pago te llegará otro correo con tu ',React.createElement('b',null,'número de seguimiento'),' y todos los detalles de la entrega.'),
        React.createElement('div',{style:{display:'flex',gap:8,justifyContent:'center',flexWrap:'wrap'}},
          React.createElement('button',{style:sBtnPrimario,onClick:function(){setPanel(null);}},'Seguir comprando'))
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

  function renderDatosBancarios(d,monto,pedido){return React.createElement(DatosTransferencia,{datos:d,monto:monto,pedido:pedido});}
  // ── 13-12-2026: listado al estilo de una tienda de Mercado Libre: filtros a la izquierda,
  // ordenar por, cantidad de resultados, etiquetas "Más vendido" y "Llega mañana". En teléfono, filtros en hoja inferior.
  function normTx(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');}
  function unidadesVendidas(id){var v=vendidos.find(function(x){return x.producto_id===id;});return v?+v.unidades:0;}
  function esMasVendido(id){var ix=vendidos.findIndex(function(x){return x.producto_id===id;});return ix>=0&&ix<5&&+vendidos[ix].unidades>=3;}
  function textoLlega(){var f=fechasEntrega()[0],m=new Date();m.setDate(m.getDate()+1);return isoFecha(f)===isoFecha(m)?'Llega mañana':'Llega el '+DIAS_ES[f.getDay()];}
  function irListado(cfg){cfg=cfg||{};setRubroActivo(cfg.rubro||'todos');setFOferta(!!cfg.oferta);setFStock(false);setFPrecio(null);setFMarca('');setPMin('');setPMax('');if(cfg.orden)setOrden(cfg.orden);setCatMenu(false);setTimeout(irProductos,60);}
  function compartirTienda(){
    var url=location.origin+(esHostMarket?'/':'/tienda/');
    if(navigator.share){navigator.share({title:'Pgso Market',text:'Mira la tienda Pgso Market, con envío a domicilio en Santiago',url:url}).catch(function(){});return;}
    copiarTexto(url).then(function(ok){setShareMsg(ok?'Enlace copiado':'No se pudo copiar');setTimeout(function(){setShareMsg('');},2000);});
  }
  function filtrosActivos(){return (fOferta?1:0)+(fStock?1:0)+(fPrecio?1:0)+(fMarca?1:0)+(rubroActivo!=='todos'?1:0);}
  function limpiarFiltros(){setRubroActivo('todos');setFOferta(false);setFStock(false);setFPrecio(null);setFMarca('');setPMin('');setPMax('');setBusca('');}

  function renderNavTienda(){
    var E=React.createElement;
    var cats=rubrosCon;
    return E('div',{className:'pm-nav'},E('div',{className:'pm-wrap pm-nav-in'},
      E('div',{className:'pm-nav-l'},
        E('button',{type:'button',onClick:function(){limpiarFiltros();setOrden('relevantes');window.scrollTo({top:0,behavior:'smooth'});}},'Inicio'),
        E('div',{className:'pm-nav-dd'},
          E('button',{type:'button',className:catMenu?'on':'',onClick:function(){setCatMenu(!catMenu);}},'Categorías ',E('span',{className:'car'},'▾')),
          catMenu&&E('div',{className:'pm-dd'},cats.map(function(r){var n=productos.filter(function(x){return x.rubro_id===r.id;}).length;
            return E('button',{key:r.id,type:'button',onClick:function(){irListado({rubro:r.id});}},E('span',null,nomRubro(r.nombre)),E('small',null,n));}))),
        E('button',{type:'button',onClick:function(){irListado({oferta:true,orden:'descuento'});}},'Ofertas'),
        E('button',{type:'button',onClick:function(){irListado({orden:'vendidos'});}},'Más vendidos'),
        E('button',{type:'button',onClick:function(){irListado({});}},'Todos los productos')),
      E('div',{className:'pm-nav-r'},
        E('input',{className:'pm-nav-bus',value:busca,placeholder:'Buscar productos, marcas y más…',onChange:function(e){setBusca(e.target.value);},onKeyDown:function(e){if(e.key==='Enter')irProductos();}}),
        E('button',{type:'button',className:'pm-share',onClick:compartirTienda},E('svg',{width:15,height:15,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round'},E('circle',{cx:18,cy:5,r:2.5}),E('circle',{cx:6,cy:12,r:2.5}),E('circle',{cx:18,cy:19,r:2.5}),E('path',{d:'M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4'})),shareMsg||'Compartir'))));
  }

  function renderListado(){
    var E=React.createElement,qb=normTx(busca).trim();
    var base=productos.filter(function(p){return !qb||normTx([p.nombre,p.presentacion,p.marca,p.codigo].join(' ')).indexOf(qb)>=0;});
    var enRubro=rubroActivo==='todos'?base:base.filter(function(p){return String(p.rubro_id)===String(rubroActivo);});
    var lista=enRubro.filter(function(p){
      if(fOferta&&!(+p.precio_antes>+p.precio))return false;
      if(fStock&&!(p.stock_disponible>0))return false;
      if(fMarca&&String(p.marca||'').trim()!==fMarca)return false;
      if(fPrecio&&((fPrecio.min!=null&&+p.precio<fPrecio.min)||(fPrecio.max!=null&&+p.precio>fPrecio.max)))return false;
      return true;});
    var desc=function(p){return +p.precio_antes>+p.precio?1-p.precio/p.precio_antes:0;};
    lista=lista.slice().sort(function(a,b){
      var sa=(a.stock_disponible>0?0:1)-(b.stock_disponible>0?0:1);if(sa)return sa;
      if(orden==='menor')return a.precio-b.precio;
      if(orden==='mayor')return b.precio-a.precio;
      if(orden==='vendidos')return unidadesVendidas(b.id)-unidadesVendidas(a.id)||(b.destacado?1:0)-(a.destacado?1:0);
      if(orden==='descuento')return desc(b)-desc(a);
      return (b.destacado?1:0)-(a.destacado?1:0)||unidadesVendidas(b.id)-unidadesVendidas(a.id)||desc(b)-desc(a);});
    // Rangos de precio según los productos que se están viendo
    var precios=enRubro.map(function(p){return +p.precio;}).sort(function(a,b){return a-b;});
    function redondo(v){var m=v<10000?500:v<50000?1000:5000;return Math.max(m,Math.round(v/m)*m);}
    var rangos=[];
    if(precios.length>=6){var q1=redondo(precios[Math.floor(precios.length/3)]),q2=redondo(precios[Math.floor(precios.length*2/3)]);
      if(q2>q1)rangos=[{min:null,max:q1,txt:'Hasta '+formatoCLP(q1)},{min:q1,max:q2,txt:formatoCLP(q1)+' a '+formatoCLP(q2)},{min:q2,max:null,txt:'Más de '+formatoCLP(q2)}];}
    var marcas={};enRubro.forEach(function(p){var m=String(p.marca||'').trim();if(m)marcas[m]=(marcas[m]||0)+1;});
    var listaMarcas=Object.keys(marcas).sort(function(a,b){return marcas[b]-marcas[a];}).slice(0,8);
    var nOf=enRubro.filter(function(p){return +p.precio_antes>+p.precio;}).length;
    var ORD=[['relevantes','Más relevantes'],['vendidos','Más vendidos'],['menor','Menor precio'],['mayor','Mayor precio'],['descuento','Mayor descuento']];
    var titulo=rubroActivo==='todos'?(fOferta&&!qb?'Ofertas':qb?'“'+busca.trim()+'”':'Todos los productos'):nomRubro((rubros.find(function(r){return String(r.id)===String(rubroActivo);})||{}).nombre);
    function sw(on,fn,t,sub){return E('button',{type:'button',className:'pm-sw'+(on?' on':''),onClick:fn},E('span',{className:'tx'},E('b',null,t),sub&&E('small',null,sub)),E('span',{className:'tg'},E('i')));}
    function aplicarPrecio(){var mn=+String(pMin).replace(/\D/g,'')||null,mx=+String(pMax).replace(/\D/g,'')||null;if(!mn&&!mx){setFPrecio(null);return;}setFPrecio({min:mn,max:mx,txt:mn&&mx?formatoCLP(mn)+' a '+formatoCLP(mx):mn?'Desde '+formatoCLP(mn):'Hasta '+formatoCLP(mx)});}
    var lateral=E('div',{className:'pm-side'},
      sw(fOferta,function(){setFOferta(!fOferta);},'En oferta',nOf+' producto'+(nOf!==1?'s':'')+' con descuento'),
      sw(fStock,function(){setFStock(!fStock);},'Solo con stock',null),
      E('div',{className:'pm-sw fijo'},E('span',{className:'tx'},E('b',{style:{color:'#5be38f'}},textoLlega()),E('small',null,'Pagando hoy, en toda la Región Metropolitana'))),
      E('div',{className:'pm-fil'},E('h4',null,'Categorías'),
        rubroActivo!=='todos'&&E('button',{type:'button',className:'quitar',onClick:function(){setRubroActivo('todos');}},'Ver todas'),
        rubrosCon.map(function(r){var n=base.filter(function(x){return x.rubro_id===r.id;}).length;if(!n)return null;var on=String(rubroActivo)===String(r.id);
          return E('button',{key:r.id,type:'button',className:on?'on':'',onClick:function(){setRubroActivo(on?'todos':r.id);setFMarca('');setFPrecio(null);}},nomRubro(r.nombre),E('small',null,' ('+n+')'));})),
      E('div',{className:'pm-fil'},E('h4',null,'Precio'),
        fPrecio&&E('button',{type:'button',className:'quitar',onClick:function(){setFPrecio(null);setPMin('');setPMax('');}},'Quitar: '+fPrecio.txt),
        !fPrecio&&rangos.map(function(g){return E('button',{key:g.txt,type:'button',onClick:function(){setFPrecio(g);}},g.txt);}),
        E('div',{className:'pm-rng'},
          E('input',{inputMode:'numeric',placeholder:'Mínimo',value:pMin,onChange:function(e){setPMin(e.target.value);},onKeyDown:function(e){if(e.key==='Enter')aplicarPrecio();}}),
          E('span',null,'—'),
          E('input',{inputMode:'numeric',placeholder:'Máximo',value:pMax,onChange:function(e){setPMax(e.target.value);},onKeyDown:function(e){if(e.key==='Enter')aplicarPrecio();}}),
          E('button',{type:'button',onClick:aplicarPrecio,'aria-label':'Aplicar precio'},'›'))),
      listaMarcas.length>1&&E('div',{className:'pm-fil'},E('h4',null,'Marca'),
        fMarca&&E('button',{type:'button',className:'quitar',onClick:function(){setFMarca('');}},'Quitar: '+fMarca),
        !fMarca&&listaMarcas.map(function(m){return E('button',{key:m,type:'button',onClick:function(){setFMarca(m);}},m,E('small',null,' ('+marcas[m]+')'));})),
      filtrosActivos()>0&&E('button',{type:'button',className:'pm-limpiar',onClick:limpiarFiltros},'Limpiar filtros'));
    var selOrden=E('label',{className:'pm-ord'},'Ordenar por ',E('select',{value:orden,onChange:function(e){setOrden(e.target.value);}},ORD.map(function(o){return E('option',{key:o[0],value:o[0]},o[1]);})));
    return E('div',{id:'pm-productos',className:'pm-wrap pm-sec',style:{scrollMarginTop:124,paddingBottom:50}},
      E('div',{className:'pm-lst'},
        E('div',{className:'pm-lst-side'},
          E('h2',{className:'pm-lst-t'},titulo),
          E('div',{className:'pm-lst-n'},lista.length+' resultado'+(lista.length!==1?'s':'')),
          lateral),
        E('div',{style:{minWidth:0}},
          E('div',{className:'pm-lst-top'},
            E('div',{className:'pm-lst-mob'},E('input',{className:'pm-search',style:{width:'100%',marginBottom:14,boxSizing:'border-box'},value:busca,placeholder:'Buscar productos, marcas y más…',onChange:function(e){setBusca(e.target.value);}}),E('h2',{className:'pm-lst-t'},titulo),E('div',{className:'pm-lst-n'},lista.length+' resultado'+(lista.length!==1?'s':''))),
            E('div',{className:'pm-chips'},
              fOferta&&E('button',{type:'button',onClick:function(){setFOferta(false);}},'En oferta ✕'),
              fStock&&E('button',{type:'button',onClick:function(){setFStock(false);}},'Con stock ✕'),
              fPrecio&&E('button',{type:'button',onClick:function(){setFPrecio(null);setPMin('');setPMax('');}},fPrecio.txt+' ✕'),
              fMarca&&E('button',{type:'button',onClick:function(){setFMarca('');}},fMarca+' ✕'),
              qb&&E('button',{type:'button',onClick:function(){setBusca('');}},'“'+busca.trim()+'” ✕')),
            E('div',{className:'pm-ord-d'},selOrden),
            E('div',{className:'pm-mob-btns'},
              E('button',{type:'button',onClick:function(){setHoja('filtros');}},'Filtrar'+(filtrosActivos()?' ('+filtrosActivos()+')':'')),
              E('button',{type:'button',onClick:function(){setHoja('orden');}},'Ordenar: '+ORD.filter(function(o){return o[0]===orden;})[0][1]))),
          lista.length===0&&E('div',{className:'pm-vacio-l',style:{textAlign:'center',color:'rgba(241,236,218,.6)',padding:'60px 20px',fontSize:14}},'No encontramos productos con estos filtros. ',E('button',{type:'button',onClick:limpiarFiltros,style:{background:'none',border:0,color:'#e8c766',fontWeight:800,cursor:'pointer',fontFamily:'DM Sans',fontSize:14}},'Limpiar filtros')),
          E('div',{className:'pm-prods'},lista.map(function(p,idx){return tarjetaProducto(p,idx);})))),
      hoja&&E('div',{className:'pm-hoja-bg',onClick:function(e){if(e.target===e.currentTarget)setHoja(null);}},
        E('div',{className:'pm-hoja'},
          E('div',{className:'pm-hoja-h'},E('b',null,hoja==='orden'?'Ordenar por':'Filtrar'),E('button',{type:'button',onClick:function(){setHoja(null);}},'✕')),
          hoja==='orden'?E('div',{className:'pm-fil'},ORD.map(function(o){return E('button',{key:o[0],type:'button',className:orden===o[0]?'on':'',onClick:function(){setOrden(o[0]);setHoja(null);}},o[1]);})):lateral,
          hoja==='filtros'&&E('button',{type:'button',className:'pm-add',style:{width:'100%',marginTop:14},onClick:function(){setHoja(null);irProductos();}},'Ver '+lista.length+' resultado'+(lista.length!==1?'s':'')))));
  }

  function tarjetaProducto(p,idx){
    var E=React.createElement;
    var enCarro=carrito.find(function(i){return i.producto_id===p.id;});
    var sinStock=p.stock_disponible<=0,off=+p.precio_antes>+p.precio,uv=unidadesVendidas(p.id);
    var rn=nomRubro((rubros.find(function(r){return r.id===p.rubro_id;})||{}).nombre);
    return E('div',{key:p.id,className:'pm-card',onMouseMove:inclinar,onMouseLeave:soltar,style:{animationDelay:Math.min(idx,12)*40+'ms',opacity:sinStock?.55:1}},
      E('div',{className:'im',onClick:function(){abrirFicha(p.id);}},
        p.foto_url?E('img',{src:mini(p.foto_url,480),alt:p.nombre,loading:'lazy',onError:function(e){e.target.style.display='none';}}):E('div',{style:{width:'100%',height:'100%',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'Bebas Neue',fontSize:34,color:'#c9c4ad'}},'PGSO'),
        E('div',{className:'gl'}),
        sinStock?E('span',{className:'tag',style:{color:'#ff9a8a'}},'Agotado'):esMasVendido(p.id)?E('span',{className:'tag mv'},'Más vendido'):p.destacado?E('span',{className:'tag'},'Destacado'):null),
      E('div',{className:'bd'},
        E('div',{className:'rb'},rn),
        E('div',{className:'nm',onClick:function(){abrirFicha(p.id);}},p.nombre),
        uv>=5?E('div',{className:'ps'},'+'+Math.floor(uv)+' vendidos'):E('div',{className:'ps'},[p.presentacion,p.marca].filter(Boolean).join(' · ')||' '),
        off&&E('s',{className:'antes'},formatoCLP(p.precio_antes)),
        E('div',{className:'pr'},formatoCLP(p.precio),off?E('span',{className:'off'},Math.round((1-p.precio/p.precio_antes)*100)+'% OFF'):E('small',null,unidadLabel(p.unidad_venta))),
        !sinStock&&E('div',{className:'llega'},textoLlega()),
        p.proveedor&&E('div',{className:'vend'},'Vendido por '+p.proveedor),
        sinStock?E('div',{className:'pm-qty',style:{justifyContent:'center',borderColor:'#E4E1D6',color:'#9a9c8c'}},'Sin stock'):
        enCarro?E('div',{className:'pm-qty'},
          E('button',{onClick:function(){cambiarCantidad(p.id,-pasoCantidad(p.unidad_venta));}},'−'),
          E('span',null,enCarro.cantidad+(p.unidad_venta==='kg'?' kg':'')),
          E('button',{onClick:function(){cambiarCantidad(p.id,pasoCantidad(p.unidad_venta));}},'+')):
        E('button',{className:'pm-add',onClick:function(e){volar(e,p);agregarAlCarrito(p);}},'Agregar al carrito')));
  }
  // ── 13-12-2026: "Finaliza tu compra" a página completa, al estilo de Mercado Libre.
  // Es una función que devuelve elementos (no un componente), para no perder el foco de los campos.
  function renderCheckout(){
    var E=React.createElement,esRet=entrega==='retiro';
    var AZ='#2f6fd6',VD='#00a650';
    var bod=(DESP.bodega&&DESP.bodega.direccion)||'Exposición 1170, Santiago Centro';
    var comunasOk=COMUNAS_CHILE.filter(function(c){return c.indexOf('PERIFERIA')===-1&&!comunasNoSet[normCom(c)];});
    function set(k,v){setForm(function(f){var o={};o[k]=v;return Object.assign({},f,o);});setErrorPedido(null);}
    function setD(k,v){setDocT(function(d){var o={};o[k]=v;return Object.assign({},d,o);});setErrorPedido(null);}
    function radio(on){return E('span',{className:'ck-rd'+(on?' on':'')},on&&E('i'));}
    function opcion(on,onClick,titulo,sub,der,extra){return E('button',{type:'button',className:'ck-op'+(on?' on':''),onClick:onClick},radio(on),E('span',{className:'ck-op-tx'},E('b',null,titulo),sub&&E('span',null,sub),extra),der!=null&&E('span',{className:'ck-op-der'},der));}
    var precioEnvio=cot.e==='ok'?(envioCot===0?E('span',{style:{color:VD}},'Gratis'):formatoCLP(envioCot)):cot.e==='calc'?'Calculando…':'';
    var fechaD=fechasOp.filter(function(d){return isoFecha(d)===fechaSel;})[0]||fechasOp[0];
    var manana=isoFecha(fechasOp[0])===isoFecha((function(){var d=new Date();d.setDate(d.getDate()+1);return d;})());
    var btnTxt=enviando?'Procesando…':(medioPago==='mercadopago'?'Pagar con Mercado Pago':'Confirmar compra');
    var listo=esRet||cot.e==='ok';
    var cantTot=carrito.reduce(function(a,i){return a+(i.unidad_venta==='kg'?1:i.cantidad);},0);

    var resumen=E('div',{className:'ck-card ck-res'},
      E('h3',null,'Resumen de compra'),
      E('button',{type:'button',className:'ck-lnk',onClick:function(){setVerProd(!verProd);}},(verProd?'Ocultar':'Ver')+' productos ('+cantTot+')'),
      verProd&&E('div',{className:'ck-mini'},carrito.map(function(i){return E('div',{key:i.producto_id},
        i.foto_url?E('img',{src:mini(i.foto_url,96),alt:''}):E('span',{className:'ph'}),
        E('div',null,E('div',{className:'n'},i.nombre),E('div',{className:'q'},'Cantidad: '+i.cantidad+(i.unidad_venta==='kg'?' kg':''))),
        E('b',null,formatoCLP(i.precio*i.cantidad)));})),
      E('div',{className:'ck-ln'},E('span',null,cantTot===1?'Producto':'Productos ('+cantTot+')'),E('span',null,formatoCLP(totalLista))),
      descOfertas>0&&E('div',{className:'ck-ln vd'},E('span',null,'Descuentos'),E('span',null,'-'+formatoCLP(descOfertas))),
      E('div',{className:'ck-ln'},E('span',null,esRet?'Retiro en bodega':'Envío'),E('span',null,esRet?E('span',{style:{color:VD}},'Gratis'):(cot.e==='ok'?(envioCot===0?E('span',{style:{color:VD}},'Gratis'):formatoCLP(envioCot)):E('span',{style:{color:'#999',fontSize:13}},cot.e==='calc'?'Calculando…':'Ingresa tu dirección')))),
      descCupon>0&&E('div',{className:'ck-ln vd'},E('span',null,'Cupón '+cupon.codigo),E('span',null,'-'+formatoCLP(descCupon))),
      cupon&&cupon.codigo?E('div',{className:'ck-cup-ok'},E('span',null,cupon.descripcion),E('button',{type:'button',onClick:function(){setCupon(null);setCuponIn('');}},'Quitar')):
      !cuponAbierto?E('button',{type:'button',className:'ck-lnk',onClick:function(){setCuponAbierto(true);}},'Ingresar código de cupón'):
      E('div',null,E('div',{className:'ck-cup'},
          E('input',{value:cuponIn,placeholder:'Código de cupón',autoCapitalize:'characters',onChange:function(e){setCuponIn(e.target.value.toUpperCase());if(cupon&&cupon.err)setCupon(null);},onKeyDown:function(e){if(e.key==='Enter')aplicarCupon();}}),
          E('button',{type:'button',onClick:aplicarCupon,disabled:!cuponIn.trim()||(cupon&&cupon.cargando)},cupon&&cupon.cargando?'…':'Aplicar')),
        cupon&&cupon.err&&E('div',{className:'ck-err-s'},cupon.err)),
      E('div',{className:'ck-tot'},E('span',null,'Total'),E('span',null,listo?formatoCLP(totalFinal):formatoCLP(totalCarrito-descCupon)+' + envío')),
      (descOfertas+descCupon)>0&&E('div',{className:'ck-ahorro'},'Ahorraste '+formatoCLP(descOfertas+descCupon)),
      errorPedido&&E('div',{className:'ck-err'},errorPedido),
      E('button',{type:'button',className:'ck-pagar',disabled:enviando,onClick:confirmarPedido},btnTxt),
      E('div',{className:'ck-seg'},E('svg',{width:14,height:14,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2},E('path',{d:'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z'})),'Compra protegida: si no recibes tu pedido, te devolvemos el dinero.'));

    return E('div',{className:'ck'},
      E('style',null,CSS_CK),
      E('div',{className:'ck-top'},E('div',{className:'ck-wrap ck-top-in'},
        E('div',{className:'ck-logo',onClick:function(){setPanel(null);}},E('img',{src:'logo.jpg',alt:''}),E('span',null,'PGSO MARKET')),
        E('div',{className:'ck-top-seg'},E('svg',{width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2},E('rect',{x:5,y:11,width:14,height:10,rx:2}),E('path',{d:'M8 11V7a4 4 0 018 0v4'})),'Compra segura'))),
      E('div',{className:'ck-wrap ck-body'},
        E('button',{type:'button',className:'ck-volver',onClick:function(){setPanel('carrito');}},'← Volver al carrito'),
        E('h1',null,'Finaliza tu compra'),
        E('div',{className:'ck-grid'},
          E('div',{className:'ck-izq'},
            // Entrega
            E('div',{className:'ck-card'},
              E('h2',null,'Elige la forma de entrega'),
              opcion(!esRet,function(){setEntrega('envio');setErrorPedido(null);},'Envío a domicilio',cot.e==='ok'&&cot.dirG?cot.dirG:'Despachamos en la Región Metropolitana',!esRet?precioEnvio:null),
              opcion(esRet,function(){setEntrega('retiro');setErrorPedido(null);},'Retiro en bodega',bod+' · lunes a sábado',E('span',{style:{color:VD}},'Gratis'))),
            // Datos
            E('div',{className:'ck-card'},
              E('h2',null,esRet?'¿Quién retira?':'¿Dónde lo enviamos?'),
              E('div',{className:'ck-2'},
                E('div',null,E('label',null,'Nombre y apellido'),E('input',{className:'ck-in',value:form.nombre,autoComplete:'name',onChange:function(e){set('nombre',e.target.value);},placeholder:'Ej: María Pérez'})),
                E('div',null,E('label',null,'Teléfono'),E('input',{className:'ck-in',type:'tel',inputMode:'tel',autoComplete:'tel',value:form.telefono,onChange:function(e){set('telefono',e.target.value);},placeholder:'+56 9 1234 5678'}))),
              !esRet&&E(React.Fragment,null,
                E('label',null,'Dirección'),
                E(AutocompletarDireccion,{style:{},className:'ck-in',value:form.direccion,placeholder:'Escribe tu calle y número',comunas:comunasOk,
                  onChange:function(v){set('direccion',v);},
                  onElegir:function(dir,com){setForm(function(f){return Object.assign({},f,{direccion:dir,comuna:com||f.comuna});});}}),
                E('div',{className:'ck-ayuda'},'Elige tu dirección de la lista para evitar errores.'),
                E('div',{className:'ck-2'},
                  E('div',null,E('label',null,'Comuna'),E('select',{className:'ck-in',value:form.comuna,onChange:function(e){set('comuna',e.target.value);}},E('option',{value:''},'Selecciona'),comunasOk.map(function(c){return E('option',{key:c,value:c},c);}))),
                  E('div',null,E('label',null,'Depto, casa o referencia (opcional)'),E('input',{className:'ck-in',value:form.referencia,onChange:function(e){set('referencia',e.target.value);},placeholder:'Ej: Depto 402, portón negro'}))),
                cot.e==='err'&&E('div',{className:'ck-err-s'},cot.msg)),
              E('label',null,'Email'),
              E('input',{className:'ck-in'+(email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())?' mal':''),type:'email',inputMode:'email',autoComplete:'email',value:email,onChange:function(e){setEmail(e.target.value);setErrorPedido(null);},placeholder:'tunombre@correo.cl'}),
              E('div',{className:'ck-ayuda'},'Te enviamos aquí la confirmación de tu compra y tu número de seguimiento.')),
            // Día
            E('div',{className:'ck-card'},
              E('h2',null,esRet?'¿Qué día retiras?':'¿Cuándo quieres recibirlo?'),
              fechasOp.map(function(d,ix){var iso=isoFecha(d),on=iso===fechaSel;
                var tit=(esRet?'Retira ':'Llega ')+(ix===0&&manana?'mañana':'el '+DIAS_ES[d.getDay()]);
                return E(React.Fragment,{key:iso},opcion(on,function(){setFechaEnt(iso);},tit,fechaTexto(d)+(esRet?' · de 10:00 a 18:00':' · entre 10:00 y 20:00'),ix===0?E('span',{className:'ck-tag'},'Lo antes posible'):null));}),
              E('div',{className:'ck-ayuda',style:{marginTop:8}},'Los pagos por transferencia se despachan una vez confirmado el pago.')),
            // Pago
            E('div',{className:'ck-card'},
              E('h2',null,'Elige cómo pagar'),
              mpActivo&&opcion(medio==='mercadopago',function(){setMedio('mercadopago');setErrorPedido(null);},'Mercado Pago','Tarjeta de crédito, débito o dinero en cuenta. Aprobación inmediata.',null),
              opcion(medioPago==='transferencia',function(){setMedio('transferencia');setErrorPedido(null);},'Transferencia bancaria','Copia los datos y pégalos en tu banco.',null),
              medioPago==='transferencia'&&E('div',{className:'ck-transf'},
                renderDatosBancarios(configTienda&&configTienda.datosBancarios,listo?totalFinal:null),
                E('label',{style:{marginTop:12}},'Adjuntar comprobante (opcional)'),
                E('input',{type:'file',accept:'image/*,.pdf',style:{fontSize:12,maxWidth:'100%'},onChange:function(e){setComprobante(e.target.files&&e.target.files[0]?e.target.files[0]:null);}}))),
            // Facturación
            E('div',{className:'ck-card'},
              E('h2',null,'Facturación'),
              opcion(docT.tipo==='boleta',function(){setD('tipo','boleta');},'Boleta','A nombre de quien compra.',null),
              opcion(docT.tipo==='factura',function(){setD('tipo','factura');},'Factura','Para empresas. Necesitamos los datos tributarios.',null),
              docT.tipo==='factura'&&E('div',{className:'ck-fact'},
                E('div',{className:'ck-2'},
                  E('div',null,E('label',null,'RUT empresa'),E('input',{className:'ck-in'+(docT.rut&&!rutValido(docT.rut)?' mal':''),value:docT.rut,onChange:function(e){setD('rut',e.target.value);},onBlur:function(){if(rutValido(docT.rut))setD('rut',formatoRut(docT.rut));},placeholder:'76.123.456-7'})),
                  E('div',null,E('label',null,'Razón social'),E('input',{className:'ck-in',value:docT.razon,onChange:function(e){setD('razon',e.target.value);}}))),
                E('div',{className:'ck-2'},
                  E('div',null,E('label',null,'Giro'),E('input',{className:'ck-in',value:docT.giro,onChange:function(e){setD('giro',e.target.value);}})),
                  E('div',null,E('label',null,'Email de facturación'),E('input',{className:'ck-in',type:'email',value:docT.email,onChange:function(e){setD('email',e.target.value);}}))),
                E('label',null,'Dirección tributaria'),E('input',{className:'ck-in',value:docT.direccion,onChange:function(e){setD('direccion',e.target.value);}}))),
            E('label',{className:'ck-terms'},
              E('input',{type:'checkbox',checked:acepta,onChange:function(e){setAcepta(e.target.checked);setErrorPedido(null);}}),
              E('span',null,'Acepto los ',E('a',{href:'#',onClick:function(e){e.preventDefault();setLegalVer('terminos');}},'términos y condiciones'),', la ',E('a',{href:'#',onClick:function(e){e.preventDefault();setLegalVer('despacho');}},'política de despacho y devoluciones'),' y la ',E('a',{href:'#',onClick:function(e){e.preventDefault();setLegalVer('privacidad');}},'política de privacidad'),'.'))),
          E('div',{className:'ck-der'},resumen))),
      // Barra fija en teléfonos
      E('div',{className:'ck-bar'},
        E('div',null,E('small',null,'Total'),E('b',null,listo?formatoCLP(totalFinal):formatoCLP(totalCarrito-descCupon)+' + envío'),(descOfertas+descCupon)>0&&E('em',null,'Ahorras '+formatoCLP(descOfertas+descCupon))),
        E('button',{type:'button',disabled:enviando,onClick:confirmarPedido},btnTxt),
        errorPedido&&E('div',{className:'ck-bar-err'},errorPedido)));
  }
}

window.MarketPublico=MarketPublico;
})();
