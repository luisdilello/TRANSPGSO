// modules/pedidos-market-admin.js
// ─────────────────────────────────────────────────────────────────────────
// PGSO MARKET — panel admin: confirmar/rechazar pagos de pedidos (transferencia, Fase 1),
// gestionar catálogo (rubros y productos) y configurar datos bancarios / si la tienda está
// abierta. Ver claude/Propuesta_Pgso_Market.md (proyecto) para el diseño completo.
//
// Al CONFIRMAR un pago se crea un ENVÍO NUEVO en `envios` (fuente='market', mismas reglas
// que cualquier paquete: ESTADOS_ADQUIRIBLES_ESCANEO, offline, mínimo 2 fotos para entregar,
// etc. -- nada de eso se toca acá, solo se inserta la fila) y se deja registrado en el
// historial con sbRegistrarHistorial (helper global ya usado por el resto del sistema).
//
// Solo visible para admin/superadmin (ver index.html, botón de nav 'market') -- no pasa por
// el sistema de Permisos todavía.
//
// Corre como <script> global clásico. OJO: index.html envuelve TODO su código en
// window.addEventListener('DOMContentLoaded',...), así que db/confirmarCodigo/fechaHoyCL/etc
// NO son identificadores globales de verdad -- viven adentro de ese closure. Lo que SÍ es
// global es window.__app (objeto que ese closure llena a propósito) y window.React. Mismo
// patrón que ya usa modules/gestion-envios.js.
(function(){
var useState=React.useState,useEffect=React.useEffect;
var db=window.__app.db;
var confirmarCodigo=window.__app.confirmarCodigo;
var sbRegistrarHistorial=window.__app.sbRegistrarHistorial;
var fechaHoyCL=window.__app.fechaHoyCL;
// sincronizarContadorPGSO NO está expuesto en window.__app (solo se usa en el bootstrap
// inicial) -- se replica acá mismo el resync liviano contra la misma RPC que usa esa función,
// para el caso raro de choque de código PGSO (ver insertarEnvioMarket más abajo).
var PGSO_KEY='transpgso_v2_pgso_counter';
function resincronizarContadorPGSO(){
  return db.rpc('obtener_max_codigo_pgso').then(function(res){
    try{
      if(res&&res.data){
        var m=/^PGSO(\d+)$/.exec(res.data);
        if(m){
          var maxDb=parseInt(m[1],10);
          var actual=parseInt(localStorage.getItem(PGSO_KEY)||'0',10);
          if(maxDb>actual)localStorage.setItem(PGSO_KEY,String(maxDb));
        }
      }
    }catch(e){}
  }).catch(function(){});
}

var ESTADOS_PAGO=[
  {val:'pendiente',label:'Pendiente',color:'#b07d10',bg:'rgba(176,125,16,0.12)'},
  {val:'confirmado',label:'Confirmado',color:'#2e7d4f',bg:'rgba(46,125,79,0.1)'},
  {val:'rechazado',label:'Rechazado',color:'#b03030',bg:'rgba(176,48,48,0.1)'}
];
function estadoInfo(v){return ESTADOS_PAGO.find(function(e){return e.val===v;})||ESTADOS_PAGO[0];}

function fmtCLP(n){return '$'+Math.round(n||0).toLocaleString('es-CL');}
function fmtFechaHora(iso){
  if(!iso)return'—';
  try{var d=new Date(iso);return d.toLocaleDateString('es-CL')+' '+d.toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'});}catch(e){return iso;}
}

function PedidosMarketAdmin(props){
  var toast=props.toast,usuario=props.usuario;
  var _subTab=useState('pedidos'),subTab=_subTab[0],setSubTab=_subTab[1];

  return React.createElement('div',null,
    React.createElement('div',{style:{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}},
      [['pedidos','Pedidos'],['productos','Catálogo'],['rubros','Rubros'],['cupones','Cupones'],['config','Configuración']].map(function(t){
        return React.createElement('button',{key:t[0],onClick:function(){setSubTab(t[0]);},style:{padding:'10px 18px',fontSize:12,fontWeight:700,letterSpacing:0.5,textTransform:'uppercase',background:'none',border:'none',borderBottom:'3px solid '+(subTab===t[0]?'var(--gold)':'transparent'),color:subTab===t[0]?'var(--gold)':'var(--text-mid)',cursor:'pointer'}},t[1]);
      })
    ),
    subTab==='pedidos'&&React.createElement(TabPedidos,{toast:toast,usuario:usuario}),
    subTab==='productos'&&React.createElement(TabProductos,{toast:toast}),
    subTab==='rubros'&&React.createElement(TabRubros,{toast:toast}),
    subTab==='cupones'&&React.createElement(TabCupones,{toast:toast}),
    subTab==='config'&&React.createElement(TabConfig,{toast:toast})
  );
}

// 13-12-2026: cupones de descuento para la tienda (porcentaje, monto fijo o envío gratis).
function TabCupones(props){
  var E=React.createElement,toast=props.toast;
  var _l=useState(null),lista=_l[0],setLista=_l[1];
  var vacio={codigo:'',tipo:'pct',valor:'',minimo:'',usos_max:'',vence:'',descripcion:''};
  var _f=useState(vacio),f=_f[0],setF=_f[1];
  var _g=useState(false),guardando=_g[0],setGuardando=_g[1];
  function cargar(){db.from('market_cupones').select('*').order('created_at',{ascending:false}).then(function(r){setLista(r.data||[]);});}
  useEffect(cargar,[]);
  function set(k,v){var o={};o[k]=v;setF(Object.assign({},f,o));}
  function crear(){
    var cod=String(f.codigo||'').trim().toUpperCase().replace(/\s+/g,'');
    if(!cod){toast&&toast('Escribe el código del cupón');return;}
    if(f.tipo!=='envio'&&!(+f.valor>0)){toast&&toast('Indica el valor del descuento');return;}
    if(f.tipo==='pct'&&+f.valor>90){toast&&toast('El porcentaje máximo es 90%');return;}
    setGuardando(true);
    db.from('market_cupones').insert({codigo:cod,tipo:f.tipo,valor:f.tipo==='envio'?0:+f.valor,minimo:+f.minimo||0,usos_max:+f.usos_max>0?+f.usos_max:null,vence:f.vence||null,descripcion:f.descripcion.trim()||null}).then(function(r){
      setGuardando(false);
      if(r.error){toast&&toast(r.error.code==='23505'?'Ese código ya existe':'No se pudo crear el cupón');return;}
      toast&&toast('Cupón '+cod+' creado');setF(vacio);cargar();
    });
  }
  function toggle(c){db.from('market_cupones').update({activo:!c.activo}).eq('id',c.id).then(function(r){if(r.error){toast&&toast('No se pudo actualizar');return;}cargar();});}
  function desc(c){return c.tipo==='pct'?(+c.valor)+'% de descuento':c.tipo==='monto'?fmtCLP(c.valor)+' de descuento':'Envío gratis';}
  return E('div',null,
    E('div',{style:{background:'#fff',border:'1px solid var(--border)',borderRadius:10,padding:16,marginBottom:16}},
      E('div',{style:{fontWeight:700,marginBottom:10}},'Nuevo cupón'),
      E('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:10}},
        E('div',null,E('label',{className:'form-label'},'Código'),E('input',{className:'form-input',value:f.codigo,placeholder:'VERANO15',onChange:function(e){set('codigo',e.target.value.toUpperCase());}})),
        E('div',null,E('label',{className:'form-label'},'Tipo'),E('select',{className:'form-input',value:f.tipo,onChange:function(e){set('tipo',e.target.value);}},E('option',{value:'pct'},'Porcentaje'),E('option',{value:'monto'},'Monto fijo'),E('option',{value:'envio'},'Envío gratis'))),
        f.tipo!=='envio'&&E('div',null,E('label',{className:'form-label'},f.tipo==='pct'?'Descuento (%)':'Descuento ($)'),E('input',{className:'form-input',type:'number',value:f.valor,onChange:function(e){set('valor',e.target.value);}})),
        E('div',null,E('label',{className:'form-label'},'Compra mínima ($)'),E('input',{className:'form-input',type:'number',value:f.minimo,placeholder:'0',onChange:function(e){set('minimo',e.target.value);}})),
        E('div',null,E('label',{className:'form-label'},'Usos máximos'),E('input',{className:'form-input',type:'number',value:f.usos_max,placeholder:'Sin límite',onChange:function(e){set('usos_max',e.target.value);}})),
        E('div',null,E('label',{className:'form-label'},'Vence'),E('input',{className:'form-input',type:'date',value:f.vence,onChange:function(e){set('vence',e.target.value);}}))),
      E('label',{className:'form-label'},'Texto que ve el cliente (opcional)'),
      E('input',{className:'form-input',value:f.descripcion,placeholder:'Ej: 15% de descuento de verano',onChange:function(e){set('descripcion',e.target.value);}}),
      E('button',{className:'btn-primary',disabled:guardando,onClick:crear,style:{marginTop:6}},guardando?'Guardando...':'Crear cupón')),
    lista===null?E('div',{style:{color:'var(--text-soft)'}},'Cargando...'):lista.length===0?E('div',{className:'info-banner'},'Todavía no hay cupones.'):
    E('div',{style:{display:'flex',flexDirection:'column',gap:8}},lista.map(function(c){
      var vencido=c.vence&&c.vence<fechaHoyCL(),agotado=c.usos_max!=null&&c.usos>=c.usos_max;
      return E('div',{key:c.id,style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',background:'#fff',border:'1px solid var(--border)',borderLeft:'4px solid '+(c.activo&&!vencido&&!agotado?'var(--success)':'#bbb'),borderRadius:10,padding:'10px 14px'}},
        E('div',{style:{flex:1,minWidth:180}},
          E('div',{style:{fontFamily:'monospace',fontWeight:800,fontSize:15,letterSpacing:1}},c.codigo),
          E('div',{style:{fontSize:12,color:'var(--text-soft)'}},(c.descripcion||desc(c))+(+c.minimo>0?' · desde '+fmtCLP(c.minimo):'')+(c.vence?' · vence '+String(c.vence).split('-').reverse().join('-'):''))),
        E('div',{style:{fontSize:12,textAlign:'right'}},E('b',null,c.usos+(c.usos_max!=null?' / '+c.usos_max:'')),E('div',{style:{color:'var(--text-soft)'}},'usos')),
        E('span',{style:{fontSize:10,fontWeight:700,padding:'2px 10px',borderRadius:12,background:c.activo&&!vencido&&!agotado?'#e6f7ee':'#eee',color:c.activo&&!vencido&&!agotado?'#00753a':'#777'}},!c.activo?'PAUSADO':vencido?'VENCIDO':agotado?'AGOTADO':'ACTIVO'),
        E('button',{className:'action-btn',onClick:function(){toggle(c);}},c.activo?'Pausar':'Activar'));})));
}

// ═══════════════════════════════════════════════════════════════════════
// TAB: PEDIDOS — confirmar/rechazar pagos
// ═══════════════════════════════════════════════════════════════════════
function TabPedidos(props){
  var toast=props.toast,usuario=props.usuario;
  var _pedidos=useState([]),pedidos=_pedidos[0],setPedidos=_pedidos[1];
  var _items=useState({}),itemsPorPedido=_items[0],setItemsPorPedido=_items[1];
  var _cargando=useState(true),cargando=_cargando[0],setCargando=_cargando[1];
  var _filtro=useState('pendiente'),filtro=_filtro[0],setFiltro=_filtro[1];
  var _expandido=useState(null),expandido=_expandido[0],setExpandido=_expandido[1];
  var _procesandoId=useState(null),procesandoId=_procesandoId[0],setProcesandoId=_procesandoId[1];
  var _rechazoId=useState(null),rechazoId=_rechazoId[0],setRechazoId=_rechazoId[1];
  var _rechazoNota=useState(''),rechazoNota=_rechazoNota[0],setRechazoNota=_rechazoNota[1];

  useEffect(function(){cargarPedidos();},[]);

  function cargarPedidos(){
    setCargando(true);
    db.from('pedidos_market').select('*').order('created_at',{ascending:false}).then(function(res){
      if(res.error){toast&&toast('⚠ No se pudieron cargar los pedidos');setCargando(false);return;}
      var lista=res.data||[];
      setPedidos(lista);
      setCargando(false);
      var ids=lista.map(function(p){return p.id;});
      if(ids.length===0)return;
      db.from('items_pedido').select('*').in('pedido_id',ids).then(function(resItems){
        if(resItems.error)return;
        var mapa={};
        (resItems.data||[]).forEach(function(it){
          if(!mapa[it.pedido_id])mapa[it.pedido_id]=[];
          mapa[it.pedido_id].push(it);
        });
        setItemsPorPedido(mapa);
      });
    });
  }

  // Crea el envío en `envios` para un pedido ya pagado. Reintenta hasta 3 veces si el código
  // PGSO generado localmente choca con uno ya existente (mismo patrón que usa Portal Cliente
  // al crear envíos manuales -- ver insertarEnvioConReintento en index.html).
  function insertarEnvioMarket(pedido){
    var base={
      cliente:'PGSO MARKET',
      destinatario:pedido.comprador_nombre,
      telefono:pedido.comprador_telefono,
      direccion:pedido.direccion,
      comuna:pedido.comuna,
      referencia:pedido.referencia||'',
      monto:0,
      fecha:fechaHoyCL(),
      fecha_programada:pedido.fecha_entrega||null,
      estado:'en_bodega',
      mensajero:'',
      nota:'Pedido Pgso Market N°'+pedido.id,
      fuente:'market',
      lat:pedido.lat!=null?+pedido.lat:null,lng:pedido.lng!=null?+pedido.lng:null
    };
    function intentar(intentos){
      // confirmarCodigo() es SÍNCRONA (lee/escribe localStorage, no devuelve Promise) --
      // a diferencia de getSiguienteCodigo() en PortalCliente que la envuelve en async solo
      // para poder usar await ahí. Acá se usa directo, sin .then().
      var codigo=confirmarCodigo();
      return db.from('envios').insert(Object.assign({codigo:codigo},base)).select().single().then(function(res){
          if(!res.error)return res.data;
          if(res.error.code==='23505'&&intentos<2){
            return resincronizarContadorPGSO().then(function(){return intentar(intentos+1);});
          }
          throw res.error;
        });
    }
    return intentar(0);
  }

  function confirmarPago(pedido){
    if(procesandoId)return;
    setProcesandoId(pedido.id);
    // Reconfirma contra el servidor que el pedido siga 'pendiente' justo antes de crear el
    // envío -- evita duplicar el envío si dos administradores intentan confirmar el mismo
    // pedido casi al mismo tiempo.
    db.from('pedidos_market').select('estado_pago').eq('id',pedido.id).single().then(function(chk){
      if(chk.error||!chk.data||chk.data.estado_pago==='confirmado'){
        toast&&toast('Este pedido ya fue confirmado. Recarga la lista.');
        setProcesandoId(null);
        cargarPedidos();
        return;
      }
      // 13-12-2026: retiro en bodega no genera envío; solo queda confirmado para entregar en mesón.
      if(pedido.tipo_entrega==='retiro'){
        db.from('pedidos_market').update({estado_pago:'confirmado',confirmado_por:(usuario&&(usuario.nombre||usuario.email))||'Admin',confirmado_at:new Date().toISOString()}).eq('id',pedido.id).select().then(function(upd){
          setProcesandoId(null);
          if(upd.error){toast&&toast('No se pudo confirmar el pago');return;}
          toast&&toast('Pago confirmado. El cliente retira en bodega.');cargarPedidos();
        });
        return;
      }
      insertarEnvioMarket(pedido).then(function(envio){
        return db.from('pedidos_market').update({
          estado_pago:'confirmado',envio_id:envio.id,envio_codigo:envio.codigo,
          confirmado_por:(usuario&&(usuario.nombre||usuario.email))||'Admin',confirmado_at:new Date().toISOString()
        }).eq('id',pedido.id).select().then(function(upd){
          if(upd.error)throw upd.error;
          sbRegistrarHistorial(envio.codigo,'en_bodega','Pedido Pgso Market N°'+pedido.id,(usuario&&(usuario.nombre||usuario.email))||'Admin','panel_admin');
          toast&&toast('Pago confirmado. Envío '+envio.codigo+' creado y listo para despachar.');
          setProcesandoId(null);
          cargarPedidos();
        });
      }).catch(function(e){
        toast&&toast('⚠ '+((e&&e.message)||'No se pudo confirmar el pago'));
        setProcesandoId(null);
      });
    });
  }

  function rechazarPago(pedido){
    setProcesandoId(pedido.id);
    db.from('pedidos_market').update({
      estado_pago:'rechazado',nota:rechazoNota||pedido.nota,
      confirmado_por:(usuario&&(usuario.nombre||usuario.email))||'Admin',confirmado_at:new Date().toISOString()
    }).eq('id',pedido.id).select().then(function(res){
      setProcesandoId(null);
      if(res.error){toast&&toast('⚠ No se pudo rechazar el pedido');return;}
      toast&&toast('Pedido marcado como rechazado');
      setRechazoId(null);setRechazoNota('');
      cargarPedidos();
    });
  }

  var pedidosFiltrados=filtro==='todos'?pedidos:pedidos.filter(function(p){return p.estado_pago===filtro;});

  if(cargando)return React.createElement('div',{style:{textAlign:'center',padding:'60px 20px',color:'var(--text-soft)'}},'Cargando pedidos...');

  return React.createElement('div',null,
    React.createElement('div',{style:{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}},
      [['todos','Todos'],['pendiente','Pendientes'],['confirmado','Confirmados'],['rechazado','Rechazados']].map(function(f){
        var n=f[0]==='todos'?pedidos.length:pedidos.filter(function(p){return p.estado_pago===f[0];}).length;
        return React.createElement('button',{key:f[0],onClick:function(){setFiltro(f[0]);},style:{padding:'6px 14px',borderRadius:20,fontSize:11,fontWeight:700,cursor:'pointer',border:'1px solid '+(filtro===f[0]?'var(--gold)':'var(--border)'),background:filtro===f[0]?'rgba(200,168,75,0.15)':'var(--cream)',color:filtro===f[0]?'var(--dark)':'var(--text-mid)'}},f[1]+' ('+n+')');
      })
    ),
    pedidosFiltrados.length===0&&React.createElement('div',{className:'info-banner'},'No hay pedidos en esta categoría.'),
    React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:10}},
      pedidosFiltrados.map(function(p){
        var info=estadoInfo(p.estado_pago);
        var items=itemsPorPedido[p.id]||[];
        var abierto=expandido===p.id;
        return React.createElement('div',{key:p.id,style:{background:'#fff',border:'1px solid var(--border)',borderLeft:'4px solid '+info.color,borderRadius:10,padding:14,boxShadow:'0 2px 8px rgba(43,46,32,0.06)'}},
          React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:12,flexWrap:'wrap',cursor:'pointer'},onClick:function(){setExpandido(abierto?null:p.id);}},
            React.createElement('div',null,
              React.createElement('div',{style:{fontWeight:700,fontSize:14}},'Pedido N° '+p.id+' — '+p.comprador_nombre),
              React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)'}},p.comprador_telefono+' · '+(p.tipo_entrega==='retiro'?'Retira en bodega':p.direccion+', '+p.comuna)),
              (p.fecha_entrega||p.tipo_entrega==='retiro'||(p.documento&&p.documento.tipo==='factura')||p.cupon)&&React.createElement('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:4}},
                p.tipo_entrega==='retiro'&&React.createElement('span',{style:{fontSize:10,fontWeight:700,padding:'2px 8px',borderRadius:10,background:'#efe6ff',color:'#5b3fa8'}},'RETIRO EN BODEGA'),
                p.fecha_entrega&&React.createElement('span',{style:{fontSize:10,fontWeight:700,padding:'2px 8px',borderRadius:10,background:'#e6f0ff',color:'#2f6fd6'}},(p.tipo_entrega==='retiro'?'RETIRA ':'ENTREGA ')+String(p.fecha_entrega).split('-').reverse().join('-')),
                p.documento&&p.documento.tipo==='factura'&&React.createElement('span',{style:{fontSize:10,fontWeight:700,padding:'2px 8px',borderRadius:10,background:'#fff4d6',color:'#8a6d1f'}},'FACTURA'),
                p.cupon&&React.createElement('span',{style:{fontSize:10,fontWeight:700,padding:'2px 8px',borderRadius:10,background:'#e6f7ee',color:'#00753a'}},'CUPÓN '+p.cupon)),
              React.createElement('div',{style:{fontSize:11,color:'var(--text-soft)',marginTop:2}},fmtFechaHora(p.created_at))
            ),
            React.createElement('div',{style:{textAlign:'right'}},
              React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:20,color:'var(--dark)'}},fmtCLP(p.monto_total)),
              React.createElement('span',{style:{fontSize:10,fontWeight:700,padding:'2px 10px',borderRadius:12,background:info.bg,color:info.color}},info.label.toUpperCase())
            )
          ),
          abierto&&React.createElement('div',{style:{marginTop:12,paddingTop:12,borderTop:'1px dashed var(--border)'}},
            p.token&&(function(){var url=(window.__MARKET_BASE||'https://sistema.transpgso.cl/tienda/?')+'pedido='+p.id+'&t='+p.token;var tel=String(p.comprador_telefono||'').replace(/\D/g,'');if(tel.length===9)tel='56'+tel;
              return React.createElement('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginBottom:10,fontSize:12}},
                React.createElement('span',{style:{color:'var(--text-soft)'}},'Seguimiento del comprador:'),
                React.createElement('button',{className:'action-btn',onClick:function(e){e.stopPropagation();try{navigator.clipboard.writeText(url);toast&&toast('Enlace copiado');}catch(x){}}},'Copiar enlace'),
                tel.length>=10&&React.createElement('a',{className:'action-btn',href:'https://wa.me/'+tel+'?text='+encodeURIComponent('Hola '+String(p.comprador_nombre||'').split(' ')[0]+', aquí puedes seguir tu pedido Pgso Market N° '+p.id+': '+url),target:'_blank',rel:'noopener',style:{textDecoration:'none'}},'Enviar por WhatsApp'));})(),
            items.length>0&&React.createElement('div',{style:{marginBottom:10}},
              items.map(function(it){
                return React.createElement('div',{key:it.id,style:{display:'flex',justifyContent:'space-between',fontSize:12,padding:'3px 0'}},
                  React.createElement('span',null,it.cantidad+' × '+it.producto_nombre),
                  React.createElement('span',{style:{fontWeight:600}},fmtCLP(it.subtotal))
                );
              })
            ),
            p.costo_despacho!=null&&p.subtotal_productos!=null&&React.createElement('div',{style:{fontSize:12,marginBottom:8,paddingTop:6,borderTop:'1px dashed var(--border)'}},
              React.createElement('div',{style:{display:'flex',justifyContent:'space-between'}},React.createElement('span',null,'Productos'),React.createElement('b',null,fmtCLP(p.subtotal_productos))),
              React.createElement('div',{style:{display:'flex',justifyContent:'space-between'}},React.createElement('span',null,p.tipo_entrega==='retiro'?'Retiro en bodega':'Envío'+(p.km_despacho!=null?' ('+String(p.km_despacho).replace('.',',')+' km desde la bodega)':'')),React.createElement('b',null,+p.costo_despacho>0?fmtCLP(p.costo_despacho):'Gratis'))),
            +p.descuento_cupon>0&&React.createElement('div',{style:{fontSize:12,marginBottom:6,display:'flex',justifyContent:'space-between'}},React.createElement('span',null,'Cupón '+p.cupon),React.createElement('b',{style:{color:'var(--success)'}},'- '+fmtCLP(p.descuento_cupon))),
            p.documento&&p.documento.tipo==='factura'&&React.createElement('div',{style:{fontSize:12,marginBottom:8,background:'#fffaf0',border:'1px solid #f0e2b8',borderRadius:8,padding:'8px 10px'}},
              React.createElement('b',null,'Emitir factura a: '),p.documento.razon+' · RUT '+p.documento.rut+(p.documento.giro?' · Giro: '+p.documento.giro:'')+(p.documento.direccion?' · '+p.documento.direccion:'')+(p.documento.email?' · '+p.documento.email:'')),
            p.email&&React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)',marginBottom:6}},'Email: '+p.email),
            p.referencia&&React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)',marginBottom:6}},'Referencia: '+p.referencia),
            p.nota_entrega&&React.createElement('div',{style:{fontSize:12,marginBottom:6}},React.createElement('b',null,'Nota del cliente: '),p.nota_entrega),
            p.entrega_alternativa&&React.createElement('div',{style:{fontSize:12,marginBottom:6}},React.createElement('b',null,'Si no hay nadie: '),p.entrega_alternativa==='vecino'?'entregar a un vecino':'entregar en portería'),
            p.calificacion&&React.createElement('div',{style:{fontSize:12,marginBottom:6}},React.createElement('b',null,'Opinión: '),'★★★★★'.slice(0,p.calificacion)+'☆☆☆☆☆'.slice(0,5-p.calificacion)+(p.comentario_cliente?' · '+p.comentario_cliente:'')),
            p.medio_pago==='mercadopago'&&React.createElement('div',{style:{fontSize:12,marginBottom:6,color:'#009ee3',fontWeight:700}},'Pago con Mercado Pago'+(p.mp_status?' · '+({approved:'aprobado',pending:'pendiente',in_process:'en proceso',rejected:'rechazado'}[p.mp_status]||p.mp_status):'')),
            p.comprobante_url&&React.createElement('a',{href:p.comprobante_url,target:'_blank',rel:'noreferrer',style:{fontSize:12,color:'var(--gold)',fontWeight:700,display:'inline-block',marginBottom:8}},'Ver comprobante adjunto'),
            p.estado_pago==='confirmado'&&React.createElement('div',{style:{fontSize:12,color:'var(--success)',fontWeight:600}},(p.tipo_entrega==='retiro'?'Pagado · retira en bodega':'Envío creado: '+(p.envio_codigo||'—'))+' · confirmado por '+(p.confirmado_por||'—')+' el '+fmtFechaHora(p.confirmado_at)),
            p.estado_pago==='rechazado'&&React.createElement('div',{style:{fontSize:12,color:'var(--danger)',fontWeight:600}},(String(p.nota||'').indexOf('Anulado automáticamente')===0?'Anulado sin pago':'Rechazado por '+(p.confirmado_por||'—')+(p.confirmado_at?' el '+fmtFechaHora(p.confirmado_at):''))+(p.nota?' — "'+p.nota+'"':'')),
            p.estado_pago==='rechazado'&&React.createElement('div',{style:{marginTop:8}},React.createElement('button',{className:'btn-secondary',disabled:procesandoId===p.id,onClick:function(e){e.stopPropagation();confirmarPago(p);},style:{padding:'7px 14px',fontSize:12}},procesandoId===p.id?'Procesando...':'El pago sí llegó: confirmar y crear envío')),
            p.estado_pago==='pendiente'&&React.createElement('div',{style:{display:'flex',gap:8,marginTop:10,flexWrap:'wrap'}},
              React.createElement('button',{className:'btn-primary',disabled:procesandoId===p.id,onClick:function(e){e.stopPropagation();confirmarPago(p);},style:{padding:'8px 18px'}},procesandoId===p.id?'Procesando...':(p.tipo_entrega==='retiro'?'Confirmar pago (retiro en bodega)':'Confirmar pago y crear envío')),
              rechazoId===p.id?React.createElement(React.Fragment,null,
                React.createElement('input',{className:'form-input',placeholder:'Motivo (opcional)',value:rechazoNota,onChange:function(e){setRechazoNota(e.target.value);},style:{width:200,margin:0}}),
                React.createElement('button',{className:'action-btn btn-delete',onClick:function(e){e.stopPropagation();rechazarPago(p);}},'Confirmar rechazo')
              ):React.createElement('button',{className:'btn-secondary',onClick:function(e){e.stopPropagation();setRechazoId(p.id);},style:{padding:'8px 18px'}},'Rechazar')
            )
          )
        );
      })
    )
  );
}

// ═══════════════════════════════════════════════════════════════════════
// TAB: PRODUCTOS
// ═══════════════════════════════════════════════════════════════════════
// 12-12-2026: catálogo de productos rediseñado. Grilla tipo catálogo profesional con buscador,
// filtros por rubro/estado y orden; al hacer clic en un producto se abre su ficha con la foto en
// tamaño completo (zoom y pantalla completa), galería, ficha técnica y ventas. Crear/editar se hace
// en un panel aparte (mismos datos de siempre + código, marca, origen, presentación, características y fotos extra).
var MK_CSS=''+
'.mk-top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:14px}'+
'.mk-h1{font-family:"Bebas Neue",sans-serif;font-size:30px;letter-spacing:1.5px;color:var(--dark);line-height:1}'+
'.mk-sub{font-size:12px;color:var(--text-soft);margin-top:3px}'+
'.mk-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}'+
'.mk-kpi{background:#fff;border:1px solid var(--border);border-radius:14px;padding:12px 14px}'+
'.mk-kpi b{display:block;font-family:"Bebas Neue",sans-serif;font-size:28px;line-height:1;color:var(--dark)}'+
'.mk-kpi span{font-size:10.5px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--text-soft)}'+
'.mk-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;background:#fff;border:1px solid var(--border);border-radius:14px;padding:10px 12px;margin-bottom:12px}'+
'.mk-search{flex:1 1 220px;min-width:0;height:38px;border:1px solid var(--border);border-radius:10px;padding:0 12px;font:inherit;font-size:13px;background:var(--cream)}'+
'.mk-sel{height:38px;border:1px solid var(--border);border-radius:10px;padding:0 10px;font:inherit;font-size:12.5px;background:#fff}'+
'.mk-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px}'+
'.mk-chip{padding:7px 14px;border-radius:999px;border:1px solid var(--border);background:#fff;font:inherit;font-size:12px;font-weight:700;color:var(--dark);cursor:pointer;white-space:nowrap}'+
'.mk-chip.on{background:var(--dark);color:#f7dd8c;border-color:var(--dark)}'+
'.mk-chip i{font-style:normal;opacity:.6;margin-left:6px;font-weight:600}'+
'.mk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:18px}'+
'.mk-card{position:relative;background:#fff;border:1px solid var(--border);border-radius:16px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column;transition:transform .18s,box-shadow .18s,border-color .18s;text-align:left;padding:0;font:inherit;color:inherit}'+
'.mk-card:hover{transform:translateY(-3px);box-shadow:0 14px 30px rgba(43,46,32,.13);border-color:var(--gold-border,#C8A84B)}'+
'.mk-card:focus-visible{outline:2px solid #C8A84B;outline-offset:2px}'+
'.mk-img{position:relative;aspect-ratio:1/1;background:#f6f4ee;overflow:hidden}'+
'.mk-img img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .35s}'+
'.mk-card:hover .mk-img img{transform:scale(1.05)}'+
'.mk-noimg{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-family:"Bebas Neue";font-size:44px;color:rgba(43,46,32,.18);letter-spacing:2px}'+
'.mk-tag{position:absolute;top:10px;left:10px;padding:3px 9px;border-radius:999px;font-size:10px;font-weight:900;letter-spacing:.8px;text-transform:uppercase;background:rgba(255,255,255,.94);box-shadow:0 2px 6px rgba(0,0,0,.08)}'+
'.mk-tag.r{left:auto;right:10px}'+
'.mk-body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:3px;flex:1}'+
'.mk-rub{font-size:10px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#a08530}'+
'.mk-name{font-weight:700;font-size:14.5px;color:var(--dark);line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:36px}'+
'.mk-pres{font-size:11.5px;color:var(--text-soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'.mk-foot{display:flex;align-items:flex-end;justify-content:space-between;margin-top:auto;padding-top:8px;gap:8px}'+
'.mk-price{font-family:"Bebas Neue",sans-serif;font-size:25px;letter-spacing:.5px;color:var(--dark);line-height:1}'+
'.mk-price small{font-family:inherit;font-size:12px;color:var(--text-soft);margin-left:4px;font-weight:600}'+
'.mk-stock{font-size:11px;font-weight:700;white-space:nowrap}'+
'.mk-ov{position:fixed;inset:0;z-index:9998;background:rgba(20,22,15,.62);display:flex;align-items:flex-start;justify-content:center;padding:28px 14px;overflow-y:auto;backdrop-filter:blur(3px)}'+
'.mk-fic{width:100%;max-width:1060px;background:#fff;border-radius:20px;overflow:hidden;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);box-shadow:0 30px 70px rgba(0,0,0,.35);animation:mkIn .25s ease-out}'+
'@keyframes mkIn{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}'+
'.mk-vis{background:#f6f4ee;padding:18px;display:flex;flex-direction:column;gap:10px;min-width:0}'+
'.mk-zoom{position:relative;aspect-ratio:1/1;border-radius:14px;overflow:hidden;background:#fff;cursor:zoom-in}'+
'.mk-zoom img{width:100%;height:100%;object-fit:contain;display:block;transition:transform .15s ease-out}'+
'.mk-zoom.z{cursor:zoom-out}.mk-zoom.z img{transform:scale(2.4)}'+
'.mk-thumbs{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px}'+
'.mk-thumbs button{flex:0 0 64px;height:64px;border-radius:10px;overflow:hidden;border:2px solid transparent;padding:0;background:#fff;cursor:pointer}'+
'.mk-thumbs button.on{border-color:#C8A84B}.mk-thumbs img{width:100%;height:100%;object-fit:cover;display:block}'+
'.mk-info{padding:24px 26px;display:flex;flex-direction:column;gap:14px;min-width:0}'+
'.mk-tit{font-family:"Bebas Neue",sans-serif;font-size:36px;letter-spacing:1px;line-height:1;color:var(--dark)}'+
'.mk-big{font-family:"Bebas Neue",sans-serif;font-size:42px;line-height:1;color:var(--dark)}'+
'.mk-desc{font-size:13.5px;line-height:1.6;color:#4a4d3c;white-space:pre-line}'+
'.mk-sec{font-size:10.5px;font-weight:900;letter-spacing:1.4px;text-transform:uppercase;color:var(--text-soft);margin-bottom:6px}'+
'.mk-tab{width:100%;border-collapse:collapse;font-size:12.5px}'+
'.mk-tab td{padding:8px 0;border-top:1px solid var(--border);vertical-align:top}'+
'.mk-tab td:first-child{color:var(--text-soft);width:42%}.mk-tab td:last-child{font-weight:700;color:var(--dark)}'+
'.mk-feat{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}'+
'.mk-feat li{font-size:13px;color:#3d402f;padding-left:18px;position:relative}'+
'.mk-feat li:before{content:"";position:absolute;left:2px;top:7px;width:7px;height:7px;border-radius:50%;background:#C8A84B}'+
'.mk-sales{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}'+
'.mk-sales div{background:var(--cream);border-radius:12px;padding:10px}'+
'.mk-sales b{display:block;font-family:"Bebas Neue";font-size:24px;line-height:1;color:var(--dark)}'+
'.mk-sales span{font-size:10px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:var(--text-soft)}'+
'.mk-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:6px}'+
'.mk-btn{height:40px;padding:0 18px;border-radius:11px;font:inherit;font-size:13px;font-weight:800;cursor:pointer;border:1px solid var(--border);background:#fff;color:var(--dark)}'+
'.mk-btn.p{background:var(--dark);color:#f7dd8c;border-color:var(--dark)}'+
'.mk-btn.g{background:linear-gradient(180deg,#e3c46a,#C8A84B);color:#1f2116;border-color:#b8973c}'+
'.mk-x{position:absolute;top:14px;right:14px;width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.95);box-shadow:0 2px 10px rgba(0,0,0,.18);cursor:pointer;font-size:20px;line-height:38px;color:var(--dark);z-index:3}'+
'.mk-nav{position:absolute;top:50%;transform:translateY(-50%);width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.92);box-shadow:0 2px 8px rgba(0,0,0,.15);cursor:pointer;font-size:20px;color:var(--dark);z-index:2}'+
'.mk-full{position:fixed;inset:0;z-index:10000;background:#0c0d09;display:flex;align-items:center;justify-content:center;cursor:zoom-out}'+
'.mk-full img{max-width:96vw;max-height:94vh;object-fit:contain}'+
'.mk-ed{width:100%;max-width:860px;background:#fff;border-radius:20px;padding:22px 24px;box-shadow:0 30px 70px rgba(0,0,0,.35);animation:mkIn .25s ease-out}'+
'.mk-f{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 14px}'+
'.mk-f label{display:flex;flex-direction:column;gap:5px;font-size:10.5px;font-weight:900;letter-spacing:1px;text-transform:uppercase;color:var(--text-soft);min-width:0}'+
'.mk-f input,.mk-f select,.mk-f textarea{height:40px;border:1px solid var(--border);border-radius:10px;padding:0 12px;font:inherit;font-size:13.5px;text-transform:none;letter-spacing:0;font-weight:500;color:var(--dark);background:#fff;min-width:0}'+
'.mk-f textarea{height:auto;padding:10px 12px;resize:vertical}'+
'.mk-f .s2{grid-column:span 2}'+
'.mk-ph{display:flex;gap:8px;flex-wrap:wrap}'+
'.mk-ph div{position:relative;width:84px;height:84px;border-radius:12px;overflow:hidden;border:1px solid var(--border)}'+
'.mk-ph img{width:100%;height:100%;object-fit:cover}'+
'.mk-ph button{position:absolute;top:4px;right:4px;width:22px;height:22px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;cursor:pointer;font-size:13px;line-height:22px;padding:0}'+
'.mk-ph .pr{position:absolute;left:4px;bottom:4px;font-size:9px;font-weight:900;background:#C8A84B;color:#1f2116;padding:1px 6px;border-radius:6px}'+
'@media (max-width:820px){.mk-fic{grid-template-columns:1fr}.mk-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.mk-info{padding:18px}.mk-f{grid-template-columns:1fr}.mk-f .s2{grid-column:auto}.mk-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}.mk-ov{padding:0}.mk-fic,.mk-ed{border-radius:0;min-height:100%}}';

function mkFotos(p){var a=[];if(p&&p.foto_url)a.push(p.foto_url);((p&&p.fotos)||[]).forEach(function(u){if(u&&a.indexOf(u)<0)a.push(u);});return a;}
function mkUnidad(u){return u==='kg'?'por kg':u==='paquete'?'por paquete':'por unidad';}
function mkUnidadCorta(u){return u==='kg'?'/kg':u==='paquete'?'/paquete':'c/u';}
function mkCant(n){var v=+n||0;return (Math.round(v*10)/10).toLocaleString('es-CL');}
function mkFecha(iso){if(!iso)return '—';try{return new Date(iso).toLocaleDateString('es-CL',{day:'2-digit',month:'short',year:'numeric',timeZone:'America/Santiago'});}catch(e){return '—';}}
function mkStock(p){var s=+p.stock_disponible||0;if(s<=0)return {t:'Sin stock',c:'var(--danger)'};if(s<=5)return {t:'Quedan '+mkCant(s),c:'#b07d10'};return {t:'Stock '+mkCant(s),c:'var(--success)'};}

function FichaProducto(props){
  var p=props.p,h=React.createElement;
  var fotos=mkFotos(p);
  var _i=useState(0),iFoto=_i[0],setIFoto=_i[1];
  var _z=useState(false),zoom=_z[0],setZoom=_z[1];
  var _o=useState('50% 50%'),orig=_o[0],setOrig=_o[1];
  var _f=useState(false),full=_f[0],setFull=_f[1];
  var _v=useState(null),ventas=_v[0],setVentas=_v[1];
  useEffect(function(){setIFoto(0);setZoom(false);setVentas(null);
    db.from('items_pedido').select('cantidad,subtotal,pedido_id,pedidos_market(estado_pago,created_at)').eq('producto_id',p.id).limit(2000).then(function(r){
      var L=((r&&r.data)||[]).filter(function(x){return x.pedidos_market&&x.pedidos_market.estado_pago==='confirmado';});
      var ult=L.reduce(function(m,x){var t=x.pedidos_market.created_at;return !m||t>m?t:m;},null);
      setVentas({uni:L.reduce(function(s,x){return s+(+x.cantidad||0);},0),monto:L.reduce(function(s,x){return s+(+x.subtotal||0);},0),pedidos:L.length,ult:ult});
    },function(){setVentas({uni:0,monto:0,pedidos:0,ult:null});});
  },[p.id]);
  useEffect(function(){function k(e){if(full){if(e.key==='Escape')setFull(false);return;}
      if(e.key==='Escape')props.onClose();else if(e.key==='ArrowRight')props.onNav(1);else if(e.key==='ArrowLeft')props.onNav(-1);}
    window.addEventListener('keydown',k);var ov=document.body.style.overflow;document.body.style.overflow='hidden';
    return function(){window.removeEventListener('keydown',k);document.body.style.overflow=ov;};},[full,p.id]);
  var foto=fotos[iFoto]||'';var st=mkStock(p);
  var carac=String(p.caracteristicas||'').split(/\n+/).map(function(s){return s.replace(/^[-•*\s]+/,'').trim();}).filter(Boolean);
  var filas=[['Código',p.codigo],['Rubro',props.rubro],['Proveedor',p.proveedor],['Comisión',p.comision_pct!=null?String(p.comision_pct).replace('.',',')+'% · '+fmtCLP((+p.precio||0)*(+p.comision_pct)/100)+' por unidad':(p.proveedor?'Sin definir':null)],['Precio por mayor',p.precio_mayorista],['Marca',p.marca],['Origen',p.origen],['Presentación',p.presentacion],['Unidad de venta',mkUnidad(p.unidad_venta).replace('por ','Por ')],['Stock disponible',mkCant(p.stock_disponible)],['Estado en la tienda',p.activo?'Visible':'Oculto'],['Creado',mkFecha(p.created_at)],['Última actualización',mkFecha(p.updated_at)]].filter(function(f){return f[1]!=null&&f[1]!=='';});
  function mover(e){var r=e.currentTarget.getBoundingClientRect();setOrig(((e.clientX-r.left)/r.width*100).toFixed(1)+'% '+((e.clientY-r.top)/r.height*100).toFixed(1)+'%');}
  return h('div',{className:'mk-ov',onClick:function(e){if(e.target===e.currentTarget)props.onClose();}},
    h('div',{className:'mk-fic',style:{position:'relative'}},
      h('button',{className:'mk-x',onClick:props.onClose,title:'Cerrar (Esc)'},'×'),
      h('div',{className:'mk-vis'},
        h('div',{style:{position:'relative'}},
          foto?h('div',{className:'mk-zoom'+(zoom?' z':''),onClick:function(e){mover(e);setZoom(!zoom);},onMouseMove:zoom?mover:undefined},
              h('img',{src:foto,alt:p.nombre,style:{transformOrigin:orig}})):
            h('div',{className:'mk-zoom',style:{cursor:'default'}},h('div',{className:'mk-noimg'},'SIN FOTO')),
          props.total>1&&h('button',{className:'mk-nav',style:{left:10},onClick:function(){props.onNav(-1);},title:'Anterior'},'‹'),
          props.total>1&&h('button',{className:'mk-nav',style:{right:10},onClick:function(){props.onNav(1);},title:'Siguiente'},'›')),
        h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,fontSize:11.5,color:'var(--text-soft)'}},
          h('span',null,foto?(zoom?'Mueve el mouse para recorrer la foto':'Haz clic en la foto para acercar'):''),
          foto&&h('button',{className:'mk-btn',style:{height:32,padding:'0 12px',fontSize:12},onClick:function(){setFull(true);}},'Pantalla completa')),
        fotos.length>1&&h('div',{className:'mk-thumbs'},fotos.map(function(u,i){return h('button',{key:u,className:i===iFoto?'on':'',onClick:function(){setIFoto(i);setZoom(false);}},h('img',{src:u,alt:''}));}))),
      h('div',{className:'mk-info'},
        h('div',null,
          h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginBottom:8}},
            h('span',{className:'mk-rub'},props.rubro),
            p.destacado&&h('span',{className:'badge',style:{background:'rgba(200,168,75,.16)',color:'#8a6d1f'}},'Destacado'),
            h('span',{className:'badge',style:{background:p.activo?'rgba(46,125,79,0.1)':'rgba(176,48,48,0.1)',color:p.activo?'var(--success)':'var(--danger)'}},p.activo?'Visible en la tienda':'Oculto')),
          h('div',{className:'mk-tit'},p.nombre),
          (p.marca||p.presentacion)&&h('div',{style:{fontSize:13,color:'var(--text-soft)',marginTop:4}},[p.marca,p.presentacion].filter(Boolean).join(' · '))),
        h('div',{style:{display:'flex',alignItems:'flex-end',gap:12,flexWrap:'wrap'}},
          h('div',{className:'mk-big'},fmtCLP(p.precio)),
          h('div',{style:{fontSize:13,color:'var(--text-soft)',paddingBottom:5}},mkUnidad(p.unidad_venta)+' · IVA incluido'),
          h('div',{className:'mk-stock',style:{color:st.c,paddingBottom:6,marginLeft:'auto'}},st.t)),
        p.descripcion?h('div',{className:'mk-desc'},p.descripcion):h('div',{className:'mk-desc',style:{color:'var(--text-soft)',fontStyle:'italic'}},'Sin descripción. Agrégala en Editar para completar la ficha.'),
        carac.length>0&&h('div',null,h('div',{className:'mk-sec'},'Características'),h('ul',{className:'mk-feat'},carac.map(function(c,i){return h('li',{key:i},c);}))),
        h('div',null,h('div',{className:'mk-sec'},'Ficha técnica'),h('table',{className:'mk-tab'},h('tbody',null,filas.map(function(f){return h('tr',{key:f[0]},h('td',null,f[0]),h('td',null,f[1]));})))),
        h('div',null,h('div',{className:'mk-sec'},'Ventas confirmadas'),
          ventas==null?h('div',{style:{fontSize:12,color:'var(--text-soft)'}},'Cargando…'):
          h('div',{className:'mk-sales'},
            h('div',null,h('b',null,mkCant(ventas.uni)),h('span',null,p.unidad_venta==='kg'?'kg vendidos':'vendidos')),
            h('div',null,h('b',null,ventas.pedidos),h('span',null,'pedidos')),
            h('div',null,h('b',null,fmtCLP(ventas.monto)),h('span',null,'vendido'))),
          ventas&&ventas.ult&&h('div',{style:{fontSize:11.5,color:'var(--text-soft)',marginTop:6}},'Última venta: '+mkFecha(ventas.ult))),
        h('div',{className:'mk-acts'},
          h('button',{className:'mk-btn p',onClick:function(){props.onEditar(p);}},'Editar producto'),
          h('button',{className:'mk-btn',onClick:function(){props.onToggle(p);}},p.activo?'Ocultar de la tienda':'Mostrar en la tienda'),
          h('button',{className:'mk-btn',onClick:function(){props.onDuplicar(p);}},'Duplicar'),
          h('div',{style:{marginLeft:'auto',fontSize:11.5,color:'var(--text-soft)',alignSelf:'center'}},(props.idx+1)+' de '+props.total)))),
    full&&foto&&h('div',{className:'mk-full',onClick:function(){setFull(false);}},h('img',{src:foto,alt:p.nombre}),
      h('button',{className:'mk-x',style:{position:'fixed'},onClick:function(){setFull(false);}},'×')));
}

function TabProductos(props){
  var toast=props.toast,h=React.createElement;
  var _productos=useState([]),productos=_productos[0],setProductos=_productos[1];
  var _rubros=useState([]),rubros=_rubros[0],setRubros=_rubros[1];
  var _cargando=useState(true),cargando=_cargando[0],setCargando=_cargando[1];
  var vacio={id:null,nombre:'',descripcion:'',rubro_id:'',precio:'',unidad_venta:'unidad',stock_disponible:'',activo:true,foto_url:'',fotos:[],codigo:'',marca:'',origen:'',presentacion:'',caracteristicas:'',destacado:false,proveedor:'',comision_pct:'',precio_mayorista:'',precio_antes:''};
  var _form=useState(null),form=_form[0],setFormRaw=_form[1];
  function setForm(v){setFormRaw(v);}
  var _guardando=useState(false),guardando=_guardando[0],setGuardando=_guardando[1];
  var _subiendoFoto=useState(false),subiendoFoto=_subiendoFoto[0],setSubiendoFoto=_subiendoFoto[1];
  var _iaAbierto=useState(false),iaAbierto=_iaAbierto[0],setIaAbierto=_iaAbierto[1];
  var _iaPrompt=useState(''),iaPrompt=_iaPrompt[0],setIaPrompt=_iaPrompt[1];
  var _iaGenerando=useState(false),iaGenerando=_iaGenerando[0],setIaGenerando=_iaGenerando[1];
  var _iaPreview=useState(''),iaPreview=_iaPreview[0],setIaPreview=_iaPreview[1];
  var _iaFotoPrevia=useState(''),iaFotoPrevia=_iaFotoPrevia[0],setIaFotoPrevia=_iaFotoPrevia[1];
  var _q=useState(''),q=_q[0],setQ=_q[1];
  var _rub=useState('todos'),fRub=_rub[0],setFRub=_rub[1];
  var _est=useState('todos'),fEst=_est[0],setFEst=_est[1];
  var _ord=useState('nombre'),orden=_ord[0],setOrden=_ord[1];
  var _sel=useState(null),selId=_sel[0],setSelId=_sel[1];

  useEffect(function(){cargar();},[]);
  function cargar(){
    return Promise.all([db.from('rubros').select('*').order('orden'),db.from('productos').select('*').order('nombre')]).then(function(res){
      setRubros((res[0].data)||[]);setProductos((res[1].data)||[]);setCargando(false);});
  }
  function rubroDe(p){return (rubros.find(function(r){return r.id===p.rubro_id;})||{}).nombre||'Sin rubro';}

  function subirArchivo(file){
    var nombreArchivo='producto_'+Date.now()+'_'+Math.random().toString(36).slice(2,6)+'_'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
    return db.storage.from('market-productos').upload(nombreArchivo,file,{cacheControl:'31536000',upsert:false}).then(function(res){
      if(res.error)throw res.error;var pub=db.storage.from('market-productos').getPublicUrl(nombreArchivo);return (pub&&pub.data&&pub.data.publicUrl)||'';});
  }
  function subirFotos(files){
    var L=[].slice.call(files||[]);if(!L.length)return;setSubiendoFoto(true);
    Promise.all(L.map(subirArchivo)).then(function(urls){setSubiendoFoto(false);urls=urls.filter(Boolean);
      setFormRaw(function(f){var n=Object.assign({},f);var todas=mkFotos(f).concat(urls);n.foto_url=todas[0]||'';n.fotos=todas.slice(1);return n;});
    },function(){setSubiendoFoto(false);toast&&toast('No se pudo subir la foto');});
  }
  function quitarFoto(u){setFormRaw(function(f){var todas=mkFotos(f).filter(function(x){return x!==u;});return Object.assign({},f,{foto_url:todas[0]||'',fotos:todas.slice(1)});});}
  function hacerPrincipal(u){setFormRaw(function(f){var todas=[u].concat(mkFotos(f).filter(function(x){return x!==u;}));return Object.assign({},f,{foto_url:todas[0],fotos:todas.slice(1)});});}

  function construirPromptIA(){
    var rubroNombre=(rubros.find(function(r){return String(r.id)===String(form.rubro_id);})||{}).nombre||'';
    var partes=['Fotografía de producto estilo catálogo profesional de tienda online, fondo blanco liso, luz natural suave, alta resolución, producto centrado y completo, sin texto ni marcas de agua ni manos ni personas.'];
    partes.push('Producto: '+(form.nombre.trim()||'producto de la tienda')+(rubroNombre?' ('+rubroNombre+')':'')+(form.presentacion?', '+form.presentacion:'')+'.');
    if(form.descripcion.trim())partes.push(form.descripcion.trim()+'.');
    return partes.join(' ');
  }
  function abrirGeneradorIA(){
    if(!form.nombre.trim()){toast&&toast('Escribe primero el nombre del producto');return;}
    setIaFotoPrevia(form.foto_url||'');setIaPrompt(construirPromptIA());setIaPreview('');setIaAbierto(true);
  }
  function generarImagenIA(){
    if(!iaPrompt.trim()){toast&&toast('Escribe una descripción para generar la imagen');return;}
    setIaGenerando(true);setIaPreview('');
    db.functions.invoke('generar-imagen-producto',{body:{prompt:iaPrompt.trim()}}).then(function(res){
      setIaGenerando(false);
      var data=res&&res.data;var err=(res&&res.error)||(data&&data.error);
      if(err||!data||!data.url){
        var mostrar=function(m){m=String(m||'No se pudo generar la imagen');
          if(/billing|hard limit|quota|insufficient/i.test(m))m='La cuenta de OpenAI se quedó sin saldo o llegó a su límite de gasto. Hay que recargar en platform.openai.com > Billing.';
          else if(/verif/i.test(m))m='OpenAI pide verificar la organización para generar imágenes (platform.openai.com > Settings > Organization).';
          else if(/safety|policy|rejected/i.test(m))m='OpenAI rechazó la descripción. Cambia el texto y vuelve a intentar.';
          toast&&toast(m);};
        if(data&&data.error){mostrar(data.error);return;}
        var ctx=err&&err.context;
        if(ctx&&typeof ctx.json==='function'){ctx.json().then(function(j){mostrar(j&&j.error);},function(){mostrar(err&&err.message);});}
        else mostrar(err&&err.message);
        return;
      }
      setIaPreview(data.url);
      setFormRaw(function(f){var todas=[data.url].concat(mkFotos(f).filter(function(x){return x!==iaPreview;}));return Object.assign({},f,{foto_url:todas[0],fotos:todas.slice(1)});});
      toast&&toast('Foto generada y agregada al producto');
    }).catch(function(e){setIaGenerando(false);toast&&toast((e&&e.message)||'No se pudo generar la imagen');});
  }
  function cerrarGeneradorIA(){setIaAbierto(false);setIaPreview('');}
  function cancelarGeneradorIA(){
    if(iaPreview)setFormRaw(function(f){var todas=mkFotos(f).filter(function(x){return x!==iaPreview;});return Object.assign({},f,{foto_url:todas[0]||'',fotos:todas.slice(1)});});
    setIaAbierto(false);setIaPreview('');
  }

  function guardar(){
    if(!form.nombre.trim()||!form.rubro_id||!form.precio){toast&&toast('Completa nombre, rubro y precio');return;}
    setGuardando(true);
    var t=function(v){v=String(v==null?'':v).trim();return v||null;};
    var payload={
      nombre:form.nombre.trim(),descripcion:t(form.descripcion),rubro_id:Number(form.rubro_id),precio:Number(form.precio)||0,
      unidad_venta:form.unidad_venta,stock_disponible:Number(form.stock_disponible)||0,activo:!!form.activo,
      foto_url:form.foto_url||null,fotos:form.fotos||[],codigo:t(form.codigo),marca:t(form.marca),origen:t(form.origen),
      presentacion:t(form.presentacion),caracteristicas:t(form.caracteristicas),destacado:!!form.destacado,proveedor:t(form.proveedor),comision_pct:form.comision_pct===''||form.comision_pct==null?null:Number(form.comision_pct),precio_mayorista:t(form.precio_mayorista),precio_antes:+form.precio_antes>0?Number(form.precio_antes):null,updated_at:new Date().toISOString()
    };
    var q2=form.id?db.from('productos').update(payload).eq('id',form.id):db.from('productos').insert(payload);
    q2.select().then(function(res){
      setGuardando(false);
      if(res.error){toast&&toast('No se pudo guardar el producto: '+res.error.message);return;}
      toast&&toast('Producto guardado');
      var nuevo=res.data&&res.data[0];setFormRaw(null);setIaAbierto(false);
      cargar().then(function(){if(nuevo)setSelId(nuevo.id);});
    });
  }
  function editar(p){
    setIaAbierto(false);setIaPreview('');
    setFormRaw(Object.assign({},vacio,{id:p.id,nombre:p.nombre||'',descripcion:p.descripcion||'',rubro_id:p.rubro_id||'',precio:p.precio,unidad_venta:p.unidad_venta||'unidad',stock_disponible:p.stock_disponible,activo:p.activo,foto_url:p.foto_url||'',fotos:p.fotos||[],codigo:p.codigo||'',marca:p.marca||'',origen:p.origen||'',presentacion:p.presentacion||'',caracteristicas:p.caracteristicas||'',destacado:!!p.destacado,proveedor:p.proveedor||'',comision_pct:p.comision_pct==null?'':p.comision_pct,precio_mayorista:p.precio_mayorista||'',precio_antes:p.precio_antes||''}));
    setSelId(null);
  }
  function duplicar(p){editar(p);setFormRaw(function(f){return Object.assign({},f,{id:null,nombre:f.nombre+' (copia)',codigo:''});});}
  function toggleActivo(p){
    db.from('productos').update({activo:!p.activo,updated_at:new Date().toISOString()}).eq('id',p.id).select().then(function(res){
      if(res.error){toast&&toast('No se pudo cambiar: '+res.error.message);return;}toast&&toast(p.activo?'Producto oculto de la tienda':'Producto visible en la tienda');cargar();});
  }

  if(cargando)return h('div',{style:{textAlign:'center',padding:'60px 20px',color:'var(--text-soft)'}},'Cargando catálogo…');

  var qn=q.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  var lista=productos.filter(function(p){
    if(fRub!=='todos'&&String(p.rubro_id)!==String(fRub))return false;
    if(fEst==='activos'&&!p.activo)return false;if(fEst==='ocultos'&&p.activo)return false;
    if(fEst==='sinstock'&&+p.stock_disponible>0)return false;if(fEst==='destacados'&&!p.destacado)return false;
    if(qn){var t=[p.nombre,p.descripcion,p.codigo,p.marca,p.origen,p.presentacion,rubroDe(p)].join(' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');if(t.indexOf(qn)<0)return false;}
    return true;});
  lista.sort(function(a,b){
    if(orden==='precio_asc')return (+a.precio)-(+b.precio);if(orden==='precio_desc')return (+b.precio)-(+a.precio);
    if(orden==='stock')return (+a.stock_disponible)-(+b.stock_disponible);if(orden==='recientes')return String(b.updated_at||b.created_at).localeCompare(String(a.updated_at||a.created_at));
    if(a.destacado!==b.destacado)return a.destacado?-1:1;return String(a.nombre).localeCompare(String(b.nombre),'es');});
  var idxSel=lista.findIndex(function(p){return p.id===selId;});
  var sel=idxSel>=0?lista[idxSel]:null;
  var cntRub=function(id){return productos.filter(function(p){return String(p.rubro_id)===String(id);}).length;};
  var activos=productos.filter(function(p){return p.activo;}).length,sinStock=productos.filter(function(p){return +p.stock_disponible<=0;}).length;
  var valorInv=productos.reduce(function(s,p){return s+(+p.precio||0)*(+p.stock_disponible||0);},0);
  var F=form,setF=function(k,v){setFormRaw(function(f){var n=Object.assign({},f);n[k]=v;return n;});};
  var inp=function(k,lbl,extra,cls){return h('label',{className:cls||''},lbl,h('input',Object.assign({value:F[k]==null?'':F[k],onChange:function(e){setF(k,e.target.value);}},extra||{})));};

  return h('div',null,h('style',null,MK_CSS),
    h('div',{className:'mk-top'},
      h('div',null,h('div',{className:'mk-h1'},'Catálogo Pgso Market'),h('div',{className:'mk-sub'},'Haz clic en un producto para ver su ficha y la foto en tamaño completo.')),
      h('button',{className:'mk-btn g',onClick:function(){setIaAbierto(false);setFormRaw(Object.assign({},vacio,{rubro_id:fRub!=='todos'?fRub:''}));}},'Nuevo producto')),
    h('div',{className:'mk-kpis'},
      h('div',{className:'mk-kpi'},h('b',null,productos.length),h('span',null,'productos')),
      h('div',{className:'mk-kpi'},h('b',{style:{color:'var(--success)'}},activos),h('span',null,'visibles en la tienda')),
      h('div',{className:'mk-kpi'},h('b',{style:{color:sinStock?'var(--danger)':'var(--dark)'}},sinStock),h('span',null,'sin stock')),
      h('div',{className:'mk-kpi'},h('b',null,fmtCLP(valorInv)),h('span',null,'valor del stock'))),
    h('div',{className:'mk-bar'},
      h('input',{className:'mk-search',placeholder:'Buscar por nombre, código, marca u origen',value:q,onChange:function(e){setQ(e.target.value);}}),
      h('select',{className:'mk-sel',value:fEst,onChange:function(e){setFEst(e.target.value);}},[['todos','Todos los estados'],['activos','Visibles'],['ocultos','Ocultos'],['sinstock','Sin stock'],['destacados','Destacados']].map(function(o){return h('option',{key:o[0],value:o[0]},o[1]);})),
      h('select',{className:'mk-sel',value:orden,onChange:function(e){setOrden(e.target.value);}},[['nombre','Orden: nombre'],['precio_asc','Precio: menor a mayor'],['precio_desc','Precio: mayor a menor'],['stock','Stock: menor primero'],['recientes','Últimos actualizados']].map(function(o){return h('option',{key:o[0],value:o[0]},o[1]);}))),
    h('div',{className:'mk-chips'},
      h('button',{className:'mk-chip'+(fRub==='todos'?' on':''),onClick:function(){setFRub('todos');}},'Todo',h('i',null,productos.length)),
      rubros.filter(function(r){return cntRub(r.id)>0;}).map(function(r){return h('button',{key:r.id,className:'mk-chip'+(String(fRub)===String(r.id)?' on':''),onClick:function(){setFRub(String(r.id));}},r.nombre,h('i',null,cntRub(r.id)));})),
    lista.length===0?h('div',{className:'info-banner'},productos.length?'Ningún producto coincide con la búsqueda.':'Todavía no hay productos cargados.'):
    h('div',{className:'mk-grid'},lista.map(function(p){var st=mkStock(p),fotos=mkFotos(p);
      return h('button',{key:p.id,type:'button',className:'mk-card',onClick:function(){setSelId(p.id);},style:{opacity:p.activo?1:.62}},
        h('div',{className:'mk-img'},fotos[0]?h('img',{src:fotos[0],alt:p.nombre,loading:'lazy'}):h('div',{className:'mk-noimg'},'PGSO'),
          !p.activo?h('span',{className:'mk-tag',style:{color:'var(--danger)'}},'Oculto'):p.destacado?h('span',{className:'mk-tag',style:{color:'#8a6d1f'}},'Destacado'):null,
          fotos.length>1&&h('span',{className:'mk-tag r',style:{color:'var(--dark)'}},fotos.length+' fotos')),
        h('div',{className:'mk-body'},
          h('div',{className:'mk-rub'},rubroDe(p)),
          h('div',{className:'mk-name'},p.nombre),
          h('div',{className:'mk-pres'},[p.presentacion,p.marca].filter(Boolean).join(' · ')||' '),
          h('div',{className:'mk-foot'},h('div',{className:'mk-price'},fmtCLP(p.precio),h('small',null,mkUnidadCorta(p.unidad_venta))),h('div',{className:'mk-stock',style:{color:st.c}},st.t))));})),
    sel&&h(FichaProducto,{p:sel,rubro:rubroDe(sel),idx:idxSel,total:lista.length,onClose:function(){setSelId(null);},
      onNav:function(d){var n=lista.length;if(!n)return;setSelId(lista[(idxSel+d+n)%n].id);},onEditar:editar,onToggle:toggleActivo,onDuplicar:duplicar}),
    F&&h('div',{className:'mk-ov',onClick:function(e){if(e.target===e.currentTarget&&!guardando)setFormRaw(null);}},
      h('div',{className:'mk-ed'},
        h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}},
          h('div',{className:'mk-h1',style:{fontSize:26}},F.id?'Editar producto':'Nuevo producto'),
          h('button',{className:'mk-btn',style:{height:34,padding:'0 12px'},onClick:function(){setFormRaw(null);}},'Cerrar')),
        h('div',{className:'mk-f'},
          inp('nombre','Nombre *',null,'s2'),
          h('label',null,'Rubro *',h('select',{value:F.rubro_id,onChange:function(e){setF('rubro_id',e.target.value);}},h('option',{value:''},'Selecciona un rubro'),rubros.map(function(r){return h('option',{key:r.id,value:r.id},r.nombre);}))),
          inp('codigo','Código / SKU',{placeholder:'Opcional'}),
          inp('precio','Precio (IVA incluido) *',{type:'number',min:0}),
          inp('precio_antes','Precio antes (para mostrar oferta)',{type:'number',min:0,placeholder:'Vacío = sin oferta'}),
          h('label',null,'Unidad de venta',h('select',{value:F.unidad_venta,onChange:function(e){setF('unidad_venta',e.target.value);}},h('option',{value:'unidad'},'Unidad'),h('option',{value:'kg'},'Kilo (kg)'),h('option',{value:'paquete'},'Paquete'))),
          inp('stock_disponible','Stock disponible',{type:'number',min:0}),
          inp('presentacion','Presentación',{placeholder:'Ej: malla de 1 kg, caja de 12 unidades'}),
          inp('marca','Marca',{placeholder:'Opcional'}),
          inp('origen','Origen',{placeholder:'Ej: Importado'}),
          inp('proveedor','Proveedor (si se vende por comisión)',{placeholder:'Vacío = producto propio'}),
          inp('comision_pct','Comisión % para TransPgso',{type:'number',min:0,max:100,step:0.5,placeholder:'Ej: 10'}),
          inp('precio_mayorista','Precio por mayor del proveedor',{placeholder:'Ej: $25.800 bulto x 20 unidades'}),
          h('label',{className:'s2'},'Descripción',h('textarea',{rows:3,value:F.descripcion||'',onChange:function(e){setF('descripcion',e.target.value);},placeholder:'Cómo es el producto, para qué sirve, cómo conservarlo'})),
          h('label',{className:'s2'},'Características (una por línea)',h('textarea',{rows:3,value:F.caracteristicas||'',onChange:function(e){setF('caracteristicas',e.target.value);},placeholder:'Cosecha del día\nCalibre grande\nSin químicos'})),
          h('div',{className:'s2'},
            h('div',{className:'mk-sec'},'Fotos (la primera es la principal; sube en la mayor calidad posible)'),
            h('div',{className:'mk-ph'},mkFotos(F).map(function(u,i){return h('div',{key:u},h('img',{src:u,alt:'',onClick:function(){hacerPrincipal(u);},style:{cursor:i?'pointer':'default'},title:i?'Usar como principal':''}),i===0&&h('span',{className:'pr'},'PRINCIPAL'),h('button',{type:'button',onClick:function(){quitarFoto(u);},title:'Quitar'},'×'));}),
              h('label',{style:{width:84,height:84,borderRadius:12,border:'2px dashed var(--border)',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',fontSize:11,textAlign:'center',padding:6}},subiendoFoto?'Subiendo…':'Agregar fotos',
                h('input',{type:'file',accept:'image/*',multiple:true,style:{display:'none'},disabled:subiendoFoto,onChange:function(e){subirFotos(e.target.files);e.target.value='';}}))),
            h('button',{type:'button',className:'mk-btn',style:{height:34,marginTop:10,fontSize:12},onClick:abrirGeneradorIA},'Generar foto de catálogo'),
            iaAbierto&&h('div',{style:{marginTop:10,padding:14,background:'var(--cream)',border:'1px solid var(--gold-border)',borderRadius:12}},
              h('textarea',{className:'form-input',rows:3,value:iaPrompt,onChange:function(e){setIaPrompt(e.target.value);},style:{width:'100%',resize:'vertical',fontFamily:'inherit'}}),
              h('div',{style:{fontSize:10.5,color:'var(--text-soft)',marginTop:4}},'Puedes editar la descripción antes de generar. Cada foto tiene un costo pequeño en la cuenta de OpenAI.'),
              h('div',{style:{display:'flex',gap:8,marginTop:10,flexWrap:'wrap'}},
                h('button',{type:'button',className:'mk-btn p',disabled:iaGenerando,onClick:generarImagenIA,style:{height:34,fontSize:12}},iaGenerando?'Generando…':(iaPreview?'Generar otra':'Generar foto')),
                iaPreview&&h('button',{type:'button',className:'mk-btn g',onClick:cerrarGeneradorIA,style:{height:34,fontSize:12}},'Usar esta'),
                h('button',{type:'button',className:'mk-btn',onClick:cancelarGeneradorIA,style:{height:34,fontSize:12}},'Cancelar')),
              iaGenerando&&h('div',{style:{fontSize:11,color:'var(--text-soft)',marginTop:10}},'Generando foto… puede tardar unos segundos.'))),
          h('label',{style:{flexDirection:'row',alignItems:'center',gap:8}},h('input',{type:'checkbox',checked:!!F.activo,onChange:function(e){setF('activo',e.target.checked);},style:{width:18,height:18}}),'Visible en la tienda'),
          h('label',{style:{flexDirection:'row',alignItems:'center',gap:8}},h('input',{type:'checkbox',checked:!!F.destacado,onChange:function(e){setF('destacado',e.target.checked);},style:{width:18,height:18}}),'Destacado (sale primero)')),
        h('div',{style:{display:'flex',gap:8,marginTop:18,justifyContent:'flex-end'}},
          h('button',{className:'mk-btn',onClick:function(){setFormRaw(null);}},'Cancelar'),
          h('button',{className:'mk-btn p',disabled:guardando||subiendoFoto,onClick:guardar},guardando?'Guardando…':(F.id?'Guardar cambios':'Crear producto'))))));
}

// ═══════════════════════════════════════════════════════════════════════
// TAB: RUBROS
// ═══════════════════════════════════════════════════════════════════════
function TabRubros(props){
  var toast=props.toast;
  var _rubros=useState([]),rubros=_rubros[0],setRubros=_rubros[1];
  var _cargando=useState(true),cargando=_cargando[0],setCargando=_cargando[1];
  var _nuevo=useState({nombre:'',orden:''}),nuevo=_nuevo[0],setNuevo=_nuevo[1];
  var _guardando=useState(false),guardando=_guardando[0],setGuardando=_guardando[1];

  useEffect(function(){cargar();},[]);
  function cargar(){
    setCargando(true);
    db.from('rubros').select('*').order('orden').then(function(res){setRubros((res.data)||[]);setCargando(false);});
  }
  function agregar(){
    if(!nuevo.nombre.trim()){toast&&toast('⚠ Ingresa un nombre de rubro');return;}
    setGuardando(true);
    db.from('rubros').insert({nombre:nuevo.nombre.trim(),orden:Number(nuevo.orden)||(rubros.length+1),activo:true}).select().then(function(res){
      setGuardando(false);
      if(res.error){toast&&toast('⚠ No se pudo crear el rubro');return;}
      setNuevo({nombre:'',orden:''});
      cargar();
    });
  }
  function actualizar(r,cambios){
    db.from('rubros').update(cambios).eq('id',r.id).select().then(function(res){if(!res.error)cargar();});
  }

  if(cargando)return React.createElement('div',{style:{textAlign:'center',padding:'60px 20px',color:'var(--text-soft)'}},'Cargando rubros...');

  return React.createElement('div',null,
    React.createElement('div',{className:'panel',style:{marginBottom:20}},
      React.createElement('div',{className:'panel-title'},'➕ Nuevo rubro'),
      React.createElement('div',{style:{display:'flex',gap:10,alignItems:'flex-end',flexWrap:'wrap'}},
        React.createElement('div',{className:'form-group',style:{flex:1,minWidth:180}},
          React.createElement('label',{className:'form-label'},'Nombre'),
          React.createElement('input',{className:'form-input',value:nuevo.nombre,onChange:function(e){setNuevo(Object.assign({},nuevo,{nombre:e.target.value}));},placeholder:'Ej: Frutos secos'})
        ),
        React.createElement('div',{className:'form-group',style:{width:100}},
          React.createElement('label',{className:'form-label'},'Orden'),
          React.createElement('input',{className:'form-input',type:'number',value:nuevo.orden,onChange:function(e){setNuevo(Object.assign({},nuevo,{orden:e.target.value}));},placeholder:String(rubros.length+1)})
        ),
        React.createElement('button',{className:'btn-primary',disabled:guardando,onClick:agregar,style:{padding:'10px 20px'}},'Crear rubro')
      )
    ),
    React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:8}},
      rubros.map(function(r){
        return React.createElement('div',{key:r.id,style:{display:'flex',alignItems:'center',gap:12,background:'#fff',border:'1px solid var(--border)',borderRadius:10,padding:'10px 14px'}},
          React.createElement('input',{className:'form-input',style:{margin:0,flex:1},defaultValue:r.nombre,onBlur:function(e){if(e.target.value.trim()&&e.target.value.trim()!==r.nombre)actualizar(r,{nombre:e.target.value.trim()});}}),
          React.createElement('input',{className:'form-input',type:'number',style:{margin:0,width:80},defaultValue:r.orden,onBlur:function(e){var v=Number(e.target.value);if(!isNaN(v)&&v!==r.orden)actualizar(r,{orden:v});}}),
          React.createElement('button',{className:'action-btn',onClick:function(){actualizar(r,{activo:!r.activo});},style:{background:r.activo?'rgba(46,125,79,0.1)':'rgba(176,48,48,0.1)',color:r.activo?'var(--success)':'var(--danger)'}},r.activo?'Activo':'Oculto')
        );
      })
    )
  );
}

// ═══════════════════════════════════════════════════════════════════════
// TAB: CONFIGURACIÓN — datos bancarios y estado de la tienda
// ═══════════════════════════════════════════════════════════════════════
function TabConfig(props){
  var toast=props.toast;
  var _config=useState(null),config=_config[0],setConfig=_config[1];
  var _cargando=useState(true),cargando=_cargando[0],setCargando=_cargando[1];
  var _guardando=useState(false),guardando=_guardando[0],setGuardando=_guardando[1];

  useEffect(function(){cargar();},[]);
  function cargar(){
    setCargando(true);
    db.from('configuracion').select('*').eq('clave','market_config').maybeSingle().then(function(res){
      var v=(res.data&&res.data.valor)||{};
      fetch('/modules/market-legales.json?v='+(window.__MODULES_VERSION||'1')).then(function(r){return r.json();}).then(function(def){
        setConfig(function(c){if(!c)return c;return Object.assign({},c,{empresa:Object.assign({},def.empresa||{},c.empresa||{}),legales:Object.assign({},def.legales||{},c.legales||{})});});},function(){});
      setConfig({
        _otros:v,empresa:v.empresa||{},legales:v.legales||{},
        tiendaAbierta:v.tiendaAbierta!==false,
        mensajeCerrado:v.mensajeCerrado||'',
        datosBancarios:Object.assign({banco:'',tipoCuenta:'',numero:'',rut:'',titular:'',email:''},v.datosBancarios||{})
      });
      setCargando(false);
    });
  }
  function guardar(){
    setGuardando(true);
    var val=Object.assign({},config._otros||{},config);delete val._otros;
    val.legales=Object.assign({},val.legales||{},{actualizado:new Date().toLocaleDateString('sv-SE',{timeZone:'America/Santiago'})});
    db.from('configuracion').update({valor:val,updated_at:new Date().toISOString()}).eq('clave','market_config').select().then(function(res){
      setGuardando(false);
      if(res.error){toast&&toast('No se pudo guardar la configuración');return;}
      toast&&toast('Configuración guardada');
    });
  }
  function setBanco(campo,valor){
    setConfig(function(c){return Object.assign({},c,{datosBancarios:Object.assign({},c.datosBancarios,(function(){var o={};o[campo]=valor;return o;})())});});
  }

  if(cargando||!config)return React.createElement('div',{style:{textAlign:'center',padding:'60px 20px',color:'var(--text-soft)'}},'Cargando configuración...');

  return React.createElement('div',{className:'panel'},
    React.createElement('div',{className:'panel-title'},'Configuración de Pgso Market'),
    React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:16,padding:'12px 16px',background:config.tiendaAbierta?'rgba(46,125,79,0.08)':'rgba(176,48,48,0.08)',borderRadius:10}},
      React.createElement('input',{type:'checkbox',checked:config.tiendaAbierta,onChange:function(e){setConfig(Object.assign({},config,{tiendaAbierta:e.target.checked}));},id:'tienda-abierta'}),
      React.createElement('label',{htmlFor:'tienda-abierta',style:{fontWeight:700,fontSize:13}},config.tiendaAbierta?'Tienda ABIERTA -- el público puede hacer pedidos':'Tienda CERRADA -- el catálogo se ve pero no se pueden generar pedidos')
    ),
    !config.tiendaAbierta&&React.createElement('div',{className:'form-group',style:{marginBottom:16}},
      React.createElement('label',{className:'form-label'},'Mensaje que verán los compradores'),
      React.createElement('input',{className:'form-input',value:config.mensajeCerrado,onChange:function(e){setConfig(Object.assign({},config,{mensajeCerrado:e.target.value}));},placeholder:'Ej: Volvemos a recibir pedidos el lunes.'})
    ),
    (function(){var mp=Object.assign({activo:false},(config.mercadopago)||(config._otros&&config._otros.mercadopago)||{});
      return React.createElement('div',{style:{display:'flex',alignItems:'flex-start',gap:10,margin:'16px 0',padding:'12px 16px',borderRadius:10,background:mp.activo?'rgba(0,158,227,0.08)':'var(--cream)',border:'1px solid '+(mp.activo?'#009ee3':'var(--border)')}},
        React.createElement('input',{type:'checkbox',id:'mp-activo',checked:!!mp.activo,onChange:function(e){var v=e.target.checked;setConfig(function(c){return Object.assign({},c,{mercadopago:Object.assign({},mp,{activo:v})});});},style:{marginTop:3}}),
        React.createElement('label',{htmlFor:'mp-activo',style:{fontSize:13}},React.createElement('b',null,'Pago con Mercado Pago'),React.createElement('div',{style:{fontSize:11.5,color:'var(--text-soft)',marginTop:2}},'Activa esta opción solo después de cargar la llave de Mercado Pago (MP_ACCESS_TOKEN) en Supabase. Con Mercado Pago el pedido se confirma y el envío se crea solo cuando el pago se aprueba.')));})(),
    React.createElement('div',{style:{fontWeight:700,fontSize:13,margin:'16px 0 10px',color:'var(--dark)'}},'Datos bancarios (se muestran al comprador al pagar)'),
    React.createElement('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:14}},
      [['banco','Banco'],['tipoCuenta','Tipo de cuenta'],['numero','N° de cuenta'],['rut','RUT'],['titular','Titular'],['email','Email de aviso (opcional)']].map(function(f){
        return React.createElement('div',{className:'form-group',key:f[0]},
          React.createElement('label',{className:'form-label'},f[1]),
          React.createElement('input',{className:'form-input',value:config.datosBancarios[f[0]]||'',onChange:function(e){setBanco(f[0],e.target.value);}})
        );
      })
    ),
    (function(){var D=Object.assign({modo:'km',fijo:2990,base:1990,kmIncluidos:5,porKm:250,tope:6990,gratisDesde:0,minimoCompra:0,comunasNo:[],bodega:{direccion:'Exposición 1170, Santiago Centro',lat:-33.4638298,lng:-70.6786512}},config.despacho||{});
      var setD=function(k,v){setConfig(function(c){var d=Object.assign({},D,c.despacho||{});d[k]=v;return Object.assign({},c,{despacho:d});});};
      var norm=function(t){return String(t||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();};
      var no={};(D.comunasNo||[]).forEach(function(c){no[norm(c)]=1;});
      var COM=(window.__app&&window.__app.COMUNAS_CHILE||[]).filter(function(c){return c.indexOf('PERIFERIA')===-1;});
      var ej=function(km){var v=(+D.base||0)+Math.max(0,km-(+D.kmIncluidos||0))*(+D.porKm||0);if(+D.tope>0)v=Math.min(v,+D.tope);return fmtCLP(Math.ceil(v/100)*100);};
      return React.createElement('div',null,
        React.createElement('div',{style:{fontWeight:700,fontSize:13,margin:'22px 0 4px',color:'var(--dark)'}},'Despacho'),
        React.createElement('div',{style:{display:'flex',gap:8,margin:'6px 0 12px',flexWrap:'wrap'}},
          [['fijo','Precio fijo'],['km','Según kilómetros']].map(function(m){return React.createElement('button',{key:m[0],type:'button',onClick:function(){setD('modo',m[0]);},style:{padding:'8px 16px',borderRadius:999,fontWeight:800,fontSize:12.5,cursor:'pointer',border:'1px solid '+(D.modo===m[0]?'var(--dark)':'var(--border)'),background:D.modo===m[0]?'var(--dark)':'#fff',color:D.modo===m[0]?'#f7dd8c':'var(--dark)'}},m[1]);})),
        React.createElement('div',{style:{fontSize:11.5,color:'var(--text-soft)',marginBottom:10}},D.modo==='fijo'?'Todos los pedidos pagan el mismo envío, sin importar la distancia.':'Se cobra según los kilómetros en auto desde la bodega ('+(D.bodega&&D.bodega.direccion||'Exposición 1170')+') hasta la dirección del comprador.'),
        React.createElement('div',{style:{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:14}},
          (D.modo==='fijo'?[['fijo','Precio del envío $']]:[['base','Cargo base $'],['kmIncluidos','Km incluidos en el base'],['porKm','Por km adicional $'],['tope','Tope del envío $ (0 = sin tope)']]).concat([['gratisDesde','Envío gratis desde $ (0 = nunca)'],['minimoCompra','Compra mínima $ (0 = sin mínimo)']]).map(function(f){
            return React.createElement('div',{className:'form-group',key:f[0]},React.createElement('label',{className:'form-label'},f[1]),
              React.createElement('input',{className:'form-input',type:'number',min:0,value:D[f[0]],onChange:function(e){setD(f[0],e.target.value===''?0:+e.target.value);}}));})),
        D.modo!=='fijo'&&React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)',margin:'2px 0 12px'}},'Ejemplos: 3 km '+ej(3)+' · 8 km '+ej(8)+' · 15 km '+ej(15)+' · 25 km '+ej(25)),
        React.createElement('div',{className:'form-label',style:{marginBottom:6}},'Comunas con despacho (toca para activar o desactivar)'),
        React.createElement('div',{style:{display:'flex',flexWrap:'wrap',gap:6,marginBottom:6}},COM.map(function(c){var off=!!no[norm(c)];
          return React.createElement('button',{key:c,type:'button',onClick:function(){var L=(D.comunasNo||[]).filter(function(x){return norm(x)!==norm(c);});if(!off)L.push(norm(c));setD('comunasNo',L);},
            style:{padding:'5px 10px',borderRadius:999,fontSize:11,fontWeight:700,cursor:'pointer',border:'1px solid '+(off?'var(--border)':'var(--success)'),background:off?'#fff':'rgba(46,125,79,0.1)',color:off?'var(--text-soft)':'var(--success)',textDecoration:off?'line-through':'none'}},c);})));
    })(),
    React.createElement('div',{style:{fontWeight:700,fontSize:13,margin:'22px 0 10px',color:'var(--dark)'}},'Datos de la empresa (pie de la tienda y seguimiento)'),
    React.createElement('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:14}},
      [['razon','Razón social'],['rut','RUT'],['direccion','Dirección'],['email','Email de contacto'],['telefono','Teléfono'],['whatsapp','WhatsApp (solo números, ej: 56912345678)'],['instagram','Instagram (sin @)'],['despacho','Frase de despacho (se muestra en la tienda)']].map(function(f){
        return React.createElement('div',{className:'form-group',key:f[0]},React.createElement('label',{className:'form-label'},f[1]),
          React.createElement('input',{className:'form-input',value:(config.empresa||{})[f[0]]||'',onChange:function(e){var v=e.target.value;setConfig(function(c){var em=Object.assign({},c.empresa||{});em[f[0]]=v;return Object.assign({},c,{empresa:em});});}}));})),
    React.createElement('div',{style:{fontWeight:700,fontSize:13,margin:'22px 0 4px',color:'var(--dark)'}},'Textos legales de la tienda'),
    React.createElement('div',{style:{fontSize:11.5,color:'var(--text-soft)',marginBottom:10}},'El comprador debe aceptarlos antes de confirmar su pedido. Conviene que un abogado los revise.'),
    [['terminos','Términos y condiciones'],['despacho','Despacho y devoluciones'],['privacidad','Política de privacidad']].map(function(f){
      return React.createElement('div',{className:'form-group',key:f[0],style:{marginBottom:12}},React.createElement('label',{className:'form-label'},f[1]),
        React.createElement('textarea',{className:'form-input',rows:10,value:(config.legales||{})[f[0]]||'',style:{width:'100%',resize:'vertical',fontFamily:'inherit',lineHeight:1.5},onChange:function(e){var v=e.target.value;setConfig(function(c){var lg=Object.assign({},c.legales||{});lg[f[0]]=v;return Object.assign({},c,{legales:lg});});}}));}),
    React.createElement('div',{style:{display:'flex',justifyContent:'flex-end',marginTop:16}},
      React.createElement('button',{className:'btn-primary',disabled:guardando,onClick:guardar,style:{padding:'10px 24px'}},guardando?'Guardando...':'Guardar configuración')
    )
  );
}

window.PedidosMarketAdmin=PedidosMarketAdmin;
})();
