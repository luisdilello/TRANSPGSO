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

// 13-12-2026: cupones de descuento para la tienda (porcentaje, monto fijo o envío gratis).
// 15-12-2026: marketplace de vendedores (modules/market-vendedores-admin.js, se carga al abrir la pestaña)
function TabVendedoresLazy(props){var _l=useState(!!window.MarketVendedoresAdmin),listo=_l[0],setListo=_l[1];
  useEffect(function(){if(!listo&&window.loadScriptOnce)window.loadScriptOnce('market-vendedores-admin','modules/market-vendedores-admin.js').then(function(){setListo(true);}).catch(function(){});},[]);
  return listo&&window.MarketVendedoresAdmin?React.createElement(window.MarketVendedoresAdmin,props):React.createElement('div',{className:'mx-empty'},'Cargando…');}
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

// Crea el envío en `envios` para un pedido ya pagado (ver confirmar en MxDetalle).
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


// ═══════════════════════════════════════════════════════════════════════
// 13-12-2026: CENTRO DE CONTROL PGSO MARKET. Encabezado oscuro con estado de la tienda y accesos,
// pestaña Resumen (indicadores, ventas por día, productos, categorías, comunas, comisiones por
// proveedor, stock) y Pedidos (buscador, etapas, periodo, exportar, ficha lateral con acciones).
// Los datos se recargan solos cada 30 segundos.
// ═══════════════════════════════════════════════════════════════════════
var MX_CSS=''+
'.mx{--mx-bg:#0e110b;--mx-p:#161a10;--mx-p2:#1c2114;--mx-l:rgba(232,199,102,.16);--mx-oro:#e8c766;--mx-t:#f1ecda;--mx-s:rgba(241,236,218,.55);--mx-ok:#4fd18b;--mx-warn:#f0b43c;--mx-bad:#ff6b5e;--mx-az:#6ea8ff}'+
'.mx-hd{position:relative;overflow:hidden;background:radial-gradient(1200px 300px at 85% -40%,rgba(232,199,102,.18),transparent 60%),linear-gradient(135deg,#0c0e09,#171b10);border:1px solid var(--mx-l);border-radius:20px;padding:20px 22px 0;color:var(--mx-t);margin-bottom:18px}'+
'.mx-hd:before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(232,199,102,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(232,199,102,.05) 1px,transparent 1px);background-size:36px 36px;mask-image:linear-gradient(to bottom,#000,transparent);pointer-events:none}'+
'.mx-hd>*{position:relative}'+
'.mx-r1{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}'+
'.mx-tt{display:flex;align-items:center;gap:14px}.mx-tt .ic{width:46px;height:46px;border-radius:14px;background:linear-gradient(160deg,#2a2f1c,#12150d);border:1px solid var(--mx-l);display:flex;align-items:center;justify-content:center;box-shadow:0 0 24px rgba(232,199,102,.15) inset}'+
'.mx-tt h2{margin:0;font-family:"Bebas Neue",sans-serif;font-size:30px;letter-spacing:2px;color:#fff;line-height:1;font-weight:400}.mx-tt p{margin:3px 0 0;font-size:12px;color:var(--mx-s)}'+
'.mx-st{display:inline-flex;align-items:center;gap:7px;font-size:11.5px;font-weight:800;letter-spacing:.6px;padding:6px 11px;border-radius:999px;border:1px solid}'+
'.mx-st i{width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 10px currentColor;animation:mxPulse 2s infinite}'+
'@keyframes mxPulse{0%,100%{opacity:1}50%{opacity:.35}}'+
'.mx-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}'+
'.mx-b{height:36px;display:inline-flex;align-items:center;gap:7px;padding:0 13px;border-radius:10px;border:1px solid var(--mx-l);background:rgba(255,255,255,.04);color:var(--mx-t);font:700 12.5px "DM Sans",sans-serif;cursor:pointer;text-decoration:none;white-space:nowrap;transition:all .15s}'+
'.mx-b:hover{border-color:var(--mx-oro);color:var(--mx-oro)}.mx-b.g{background:linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829);color:#1a1d13;border-color:#ae8829}.mx-b.g:hover{color:#1a1d13;filter:brightness(1.07)}'+
'.mx-tabs{display:flex;gap:4px;margin-top:18px;overflow-x:auto;scrollbar-width:none}.mx-tabs::-webkit-scrollbar{display:none}'+
'.mx-tab{display:flex;align-items:center;gap:8px;padding:12px 16px;border:0;background:none;color:var(--mx-s);font:800 12px "DM Sans",sans-serif;letter-spacing:1px;text-transform:uppercase;cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap}'+
'.mx-tab:hover{color:#fff}.mx-tab.on{color:var(--mx-oro);border-bottom-color:var(--mx-oro)}'+
'.mx-tab em{font-style:normal;background:var(--mx-bad);color:#fff;border-radius:999px;font-size:10px;padding:1px 7px;letter-spacing:0}.mx-tab em.n{background:rgba(232,199,102,.2);color:var(--mx-oro)}'+
'.mx-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;margin-bottom:16px}'+
'.mx-k{position:relative;overflow:hidden;background:linear-gradient(160deg,#1a1e13,#0f120b);border:1px solid var(--mx-l);border-radius:16px;padding:14px 16px;color:var(--mx-t);text-align:left;font-family:"DM Sans",sans-serif}'+
'.mx-k.btn{cursor:pointer;transition:transform .15s,border-color .15s}.mx-k.btn:hover{transform:translateY(-2px);border-color:var(--mx-oro)}'+
'.mx-k span{display:block;font-size:10.5px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:var(--mx-s)}'+
'.mx-k b{display:block;font-family:"Bebas Neue",sans-serif;font-weight:400;font-size:32px;line-height:1.05;margin-top:6px;color:#fff;letter-spacing:.5px}'+
'.mx-k small{display:block;font-size:11.5px;color:var(--mx-s);margin-top:2px}.mx-k small.up{color:var(--mx-ok)}.mx-k small.dn{color:var(--mx-bad)}'+
'.mx-k:after{content:"";position:absolute;right:-30px;top:-30px;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,var(--glow,rgba(232,199,102,.18)),transparent 70%)}'+
'.mx-g2{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:16px;margin-bottom:16px}.mx-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:16px}'+
'.mx-c{background:#fff;border:1px solid var(--border);border-radius:16px;padding:16px 18px;min-width:0;box-shadow:0 1px 2px rgba(0,0,0,.03)}'+
'.mx-c.dk{background:linear-gradient(160deg,#171b11,#0e110b);border-color:var(--mx-l);color:var(--mx-t)}'+
'.mx-ch{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}.mx-ch h3{margin:0;font-size:14.5px;font-weight:800;color:var(--dark)}.mx-c.dk .mx-ch h3{color:#fff}.mx-ch small{font-size:11.5px;color:var(--text-soft)}.mx-c.dk .mx-ch small{color:var(--mx-s)}'+
'.mx-seg{display:inline-flex;background:rgba(255,255,255,.06);border:1px solid var(--mx-l);border-radius:9px;padding:2px}.mx-seg button{border:0;background:none;color:var(--mx-s);font:700 11.5px "DM Sans";padding:5px 10px;border-radius:7px;cursor:pointer}.mx-seg button.on{background:var(--mx-oro);color:#1a1d13}'+
'.mx-chart{position:relative;height:210px}.mx-chart svg{width:100%;height:100%;display:block;overflow:visible}'+
'.mx-tip{position:absolute;pointer-events:none;background:#000;border:1px solid var(--mx-oro);color:#fff;font-size:11.5px;padding:6px 9px;border-radius:8px;white-space:nowrap;transform:translate(-50%,-110%)}'+
'.mx-rk{display:flex;flex-direction:column;gap:9px}.mx-rk>div{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center}'+
'.mx-rk img,.mx-rk .ph{width:38px;height:38px;border-radius:9px;object-fit:cover;background:#f3f1ea;border:1px solid var(--border)}'+
'.mx-rk .n{font-size:12.5px;font-weight:700;color:var(--dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mx-rk .s{font-size:11px;color:var(--text-soft)}.mx-rk .v{font-size:12.5px;font-weight:800;color:var(--dark);text-align:right}'+
'.mx-bar{height:6px;border-radius:999px;background:#efece2;overflow:hidden;margin-top:4px}.mx-bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#C8A84B,#e8c766)}'+
'.mx-donut{display:flex;align-items:center;gap:16px}.mx-donut svg{width:110px;height:110px;flex-shrink:0}.mx-lg{display:flex;flex-direction:column;gap:7px;font-size:12.5px}.mx-lg div{display:flex;align-items:center;gap:8px}.mx-lg i{width:10px;height:10px;border-radius:3px;flex-shrink:0}'+
'.mx-feed{display:flex;flex-direction:column}.mx-feed>button{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border:0;border-bottom:1px solid rgba(255,255,255,.06);background:none;text-align:left;cursor:pointer;color:var(--mx-t);font-family:"DM Sans"}.mx-feed>button:last-child{border-bottom:0}'+
'.mx-feed .d{width:9px;height:9px;border-radius:50%;margin-top:5px;flex-shrink:0;box-shadow:0 0 8px currentColor}.mx-feed b{font-size:12.5px}.mx-feed small{display:block;font-size:11px;color:var(--mx-s)}'+
'.mx-alert{display:flex;align-items:center;gap:12px;background:linear-gradient(90deg,rgba(240,180,60,.16),rgba(240,180,60,.04));border:1px solid rgba(240,180,60,.45);border-radius:14px;padding:12px 16px;margin-bottom:12px;color:var(--dark);font-size:13px}.mx-alert b{color:#8a5d00}.mx-alert button{margin-left:auto}'+
'.mx-tb{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}'+
'.mx-in{height:40px;border:1px solid var(--border);border-radius:11px;padding:0 13px 0 36px;font:inherit;font-size:13.5px;background:#fff url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2716%27 height=%2716%27 fill=%27none%27 stroke=%27%237a7d6a%27 stroke-width=%272%27%3E%3Ccircle cx=%277%27 cy=%277%27 r=%275%27/%3E%3Cpath d=%27M11 11l4 4%27/%3E%3C/svg%3E") no-repeat 12px center;flex:1 1 260px;min-width:0;outline:none}.mx-in:focus{border-color:#C8A84B;box-shadow:0 0 0 3px rgba(200,168,75,.18)}'+
'.mx-sel{height:40px;border:1px solid var(--border);border-radius:11px;padding:0 10px;font:inherit;font-size:13px;background:#fff;cursor:pointer}'+
'.mx-bl{height:40px;padding:0 14px;border-radius:11px;border:1px solid var(--border);background:#fff;font:700 12.5px "DM Sans";cursor:pointer;color:var(--dark);white-space:nowrap;display:inline-flex;align-items:center;gap:6px}.mx-bl:hover{border-color:#C8A84B}.mx-bl.p{background:var(--dark);color:#f7dd8c;border-color:var(--dark)}.mx-bl.ok{background:#1f7a4a;color:#fff;border-color:#1f7a4a}.mx-bl.bad{color:#b3261e;border-color:rgba(179,38,30,.35)}.mx-bl:disabled{opacity:.55;cursor:default}'+
'.mx-pipe{display:flex;gap:8px;overflow-x:auto;margin-bottom:14px;scrollbar-width:none;padding-bottom:2px}.mx-pipe::-webkit-scrollbar{display:none}'+
'.mx-pp{flex:1 0 128px;text-align:left;border:1px solid var(--border);background:#fff;border-radius:14px;padding:10px 13px;cursor:pointer;font-family:"DM Sans";transition:all .15s;position:relative}'+
'.mx-pp b{display:block;font-family:"Bebas Neue";font-size:26px;font-weight:400;line-height:1;color:var(--dark)}.mx-pp span{font-size:11px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:var(--text-soft)}'+
'.mx-pp:before{content:"";position:absolute;left:0;top:12px;bottom:12px;width:3px;border-radius:0 3px 3px 0;background:var(--c)}'+
'.mx-pp.on{background:var(--dark);border-color:var(--dark)}.mx-pp.on b{color:#f7dd8c}.mx-pp.on span{color:rgba(247,221,140,.7)}'+
'.mx-tbl{background:#fff;border:1px solid var(--border);border-radius:16px;overflow:hidden}'+
'.mx-row{display:grid;grid-template-columns:86px minmax(0,1.5fr) minmax(0,1.2fr) 120px 110px 150px 22px;gap:14px;align-items:center;padding:12px 16px;border-top:1px solid var(--border);cursor:pointer;transition:background .12s;width:100%;background:none;border-left:0;border-right:0;border-bottom:0;text-align:left;font-family:"DM Sans";color:var(--dark)}'+
'.mx-row:hover{background:#fbf9f2}.mx-row.hd{cursor:default;background:#f7f5ee;font-size:10.5px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--text-soft);border-top:0;padding:10px 16px}.mx-row.nw{background:linear-gradient(90deg,rgba(232,199,102,.18),transparent 60%)}'+
'.mx-row .id{font-family:"Bebas Neue";font-size:21px;letter-spacing:.5px;line-height:1}.mx-row .id small{display:block;font-family:"DM Sans";font-size:10.5px;color:var(--text-soft);letter-spacing:0;margin-top:3px}'+
'.mx-row .cl b{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mx-row .cl span{font-size:11.5px;color:var(--text-soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}'+
'.mx-ths{display:flex;align-items:center}.mx-ths img,.mx-ths .ph{width:30px;height:30px;border-radius:8px;object-fit:cover;border:2px solid #fff;margin-left:-8px;background:#f3f1ea;box-shadow:0 1px 3px rgba(0,0,0,.12)}.mx-ths img:first-child,.mx-ths .ph:first-child{margin-left:0}.mx-ths em{font-style:normal;font-size:11.5px;color:var(--text-soft);margin-left:6px;white-space:nowrap}'+
'.mx-tot{font-family:"Bebas Neue";font-size:21px;line-height:1;text-align:right}.mx-tot small{display:block;font-family:"DM Sans";font-size:10.5px;color:var(--text-soft)}'+
'.mx-pill{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:800;padding:4px 9px;border-radius:999px;white-space:nowrap;background:var(--bg);color:var(--c)}.mx-pill i{width:6px;height:6px;border-radius:50%;background:currentColor}'+
'.mx-tm{display:block;font-size:10.5px;font-weight:700;margin-top:4px}'+
'.mx-dw-bg{position:fixed;inset:0;z-index:9990;background:rgba(10,12,8,.45);backdrop-filter:blur(2px);animation:mxFade .2s}'+
'@keyframes mxFade{from{opacity:0}}@keyframes mxSlide{from{transform:translateX(40px);opacity:0}}'+
'.mx-dw{position:fixed;top:0;right:0;bottom:0;z-index:9991;width:min(560px,100%);background:#f8f6f0;box-shadow:-20px 0 60px rgba(0,0,0,.3);display:flex;flex-direction:column;animation:mxSlide .25s ease-out}'+
'.mx-dwh{background:linear-gradient(135deg,#0c0e09,#1a1e12);color:#fff;padding:18px 20px;padding-top:max(18px,env(safe-area-inset-top));border-bottom:2px solid #C8A84B}'+
'.mx-dwh .t{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.mx-dwh h3{margin:0;font-family:"Bebas Neue";font-size:30px;font-weight:400;letter-spacing:1px;line-height:1}.mx-dwh p{margin:4px 0 0;font-size:12px;color:var(--mx-s)}'+
'.mx-dwh .x{background:rgba(255,255,255,.08);border:1px solid var(--mx-l);color:var(--mx-oro);width:34px;height:34px;border-radius:10px;cursor:pointer;font-size:17px;flex-shrink:0}'+
'.mx-steps{display:flex;align-items:center;margin-top:16px}.mx-steps>div{display:flex;flex-direction:column;align-items:center;gap:5px;font-size:10px;font-weight:800;letter-spacing:.5px;color:var(--mx-s);text-transform:uppercase;width:64px;text-align:center}.mx-steps>div i{width:14px;height:14px;border-radius:50%;border:2px solid rgba(255,255,255,.25);background:#0e110b}.mx-steps>div.ok{color:var(--mx-oro)}.mx-steps>div.ok i{background:var(--mx-oro);border-color:var(--mx-oro);box-shadow:0 0 10px rgba(232,199,102,.6)}.mx-steps>span{flex:1;height:2px;background:rgba(255,255,255,.15);margin-bottom:17px}.mx-steps>span.ok{background:var(--mx-oro)}'+
'.mx-dwb{flex:1;overflow-y:auto;padding:16px 18px 24px;display:flex;flex-direction:column;gap:12px}'+
'.mx-bx{background:#fff;border:1px solid var(--border);border-radius:14px;padding:13px 15px}.mx-bx h4{margin:0 0 9px;font-size:10.5px;font-weight:900;letter-spacing:1.3px;text-transform:uppercase;color:var(--text-soft)}'+
'.mx-kv{display:grid;grid-template-columns:120px minmax(0,1fr);gap:6px 10px;font-size:13px}.mx-kv span{color:var(--text-soft)}.mx-kv b{font-weight:700;overflow-wrap:anywhere}'+
'.mx-it{display:flex;gap:10px;align-items:center;padding:7px 0;border-top:1px solid var(--border)}.mx-it:first-of-type{border-top:0}.mx-it img,.mx-it .ph{width:42px;height:42px;border-radius:9px;object-fit:cover;background:#f3f1ea;border:1px solid var(--border);flex-shrink:0}.mx-it div{flex:1;min-width:0;font-size:13px}.mx-it small{display:block;color:var(--text-soft);font-size:11.5px}'+
'.mx-sum div{display:flex;justify-content:space-between;font-size:13px;padding:3px 0}.mx-sum .t{font-size:16px;font-weight:800;border-top:1px solid var(--border);margin-top:6px;padding-top:8px}'+
'.mx-dwf{padding:12px 18px;padding-bottom:max(12px,env(safe-area-inset-bottom));border-top:1px solid var(--border);background:#fff;display:flex;gap:8px;flex-wrap:wrap}'+
'.mx-empty{text-align:center;padding:50px 20px;color:var(--text-soft);font-size:13.5px}'+
'.mx-low{display:flex;flex-direction:column;gap:6px}.mx-low>div{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;padding:6px 0;border-bottom:1px dashed var(--border)}.mx-low>div:last-child{border-bottom:0}'+
'@media (max-width:1200px){.mx-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.mx-row{grid-template-columns:76px minmax(0,1.4fr) minmax(0,1fr) 110px 130px 22px}.mx-row .c-it{display:none}}'+
'@media (max-width:900px){.mx-g2,.mx-g3{grid-template-columns:minmax(0,1fr)}}'+
'@media (max-width:720px){.mx-hd{padding:16px 16px 0;border-radius:16px}.mx-tt h2{font-size:24px}.mx-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.mx-k b{font-size:26px}'+
'.mx-row{grid-template-columns:minmax(0,1fr) auto;gap:6px 10px;padding:12px 14px}.mx-row.hd{display:none}.mx-row .c-dir,.mx-row .c-it,.mx-row .c-ar{display:none}.mx-row .c-tot{grid-column:2;grid-row:1}.mx-row .c-cl{grid-column:1/-1}.mx-row .c-st{grid-column:1/-1}.mx-row .id{display:flex;gap:8px;align-items:baseline}.mx-row .id small{margin:0}}';

var MX_ETAPAS=[
  {k:'todos',l:'Todos',c:'#8a8d7a'},
  {k:'pago',l:'Por pagar',c:'#e0a12b'},
  {k:'despachar',l:'Por despachar',c:'#2f6fd6'},
  {k:'retiro',l:'Por retirar',c:'#7a4fd6'},
  {k:'ruta',l:'En ruta',c:'#0aa0b4'},
  {k:'entregado',l:'Entregados',c:'#1f9d55'},
  {k:'rechazado',l:'Anulados',c:'#c0392b'}
];
var MX_ENV_LBL={en_bodega:'En bodega',en_ruta:'En ruta',entregado:'Entregado',reprogramado:'Reprogramado',en_bodega_fecha:'Programado',retorno:'Retorno',en_bodega_cancelado:'Cancelado',cancelado:'Cancelado'};
function mxEtapa(p,env){
  if(p.estado_pago==='rechazado')return 'rechazado';
  if(p.estado_pago!=='confirmado')return 'pago';
  if(p.tipo_entrega==='retiro')return p.retirado_at?'entregado':'retiro';
  var e=env&&env.estado;
  if(e==='entregado')return 'entregado';
  if(e==='en_ruta')return 'ruta';
  return 'despachar';
}
var MX_UNO={todos:'',pago:'Por pagar',despachar:'Por despachar',retiro:'Por retirar',ruta:'En ruta',entregado:'Entregado',rechazado:'Anulado'};
function mxEt(k){return MX_ETAPAS.find(function(e){return e.k===k;})||MX_ETAPAS[0];}
function mxDia(iso){try{return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'}).format(new Date(iso));}catch(e){return '';}}
function mxHace(iso){var m=Math.round((Date.now()-new Date(iso))/60000);if(m<1)return 'recién';if(m<60)return 'hace '+m+' min';var h=Math.round(m/60);if(h<24)return 'hace '+h+' h';var d=Math.round(h/24);return d===1?'ayer':'hace '+d+' días';}
function mxCorto(n){n=Math.round(+n||0);if(n>=1e6)return '$'+(n/1e6).toFixed(1).replace('.',',')+'M';if(n>=1e4)return '$'+Math.round(n/1000)+'k';return fmtCLP(n);}
function mxMini(u,w){u=String(u||'');return u.indexOf('/storage/v1/object/public/')>0?u.replace('/storage/v1/object/public/','/storage/v1/render/image/public/')+'?width='+w+'&height='+w+'&resize=cover&quality=70':u;}
function mxIco(d,c,s){return React.createElement('svg',{width:s||16,height:s||16,viewBox:'0 0 24 24',fill:'none',stroke:c||'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round'},React.createElement('path',{d:d}));}
var MX_IC={tienda:'M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6',link:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',ext:'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',dl:'M12 4v11M7 10l5 5 5-5M4 20h16',ref:'M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6',wa:'M3 21l1.6-4.8A8.5 8.5 0 1 1 8 19.6z',map:'M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',cp:'M8 8h12v12H8zM4 16V4h12'};

function PedidosMarketAdmin(props){
  var toast=props.toast,usuario=props.usuario,E=React.createElement;
  var _t=useState('resumen'),tab=_t[0],setTab=_t[1];
  var _d=useState(null),data=_d[0],setData=_d[1];
  var _cfg=useState(null),cfg=_cfg[0],setCfg=_cfg[1];
  var _upd=useState(null),upd=_upd[0],setUpd=_upd[1];
  var _nuevos=useState({}),nuevos=_nuevos[0],setNuevos=_nuevos[1];
  var _sel=useState(null),sel=_sel[0],setSel=_sel[1];
  var _filtroIni=useState(null),filtroIni=_filtroIni[0],setFiltroIni=_filtroIni[1];
  var idsPrev=React.useRef(null);
  function cargar(silencioso){
    return Promise.all([
      db.from('pedidos_market').select('*').order('created_at',{ascending:false}).limit(2000),
      db.from('productos').select('id,nombre,foto_url,precio,stock_disponible,rubro_id,proveedor,comision_pct,activo,codigo'),
      db.from('rubros').select('id,nombre'),
      db.from('configuracion').select('valor').eq('clave','market_config').maybeSingle()
    ]).then(function(r){
      if(r[0].error){if(!silencioso)toast&&toast('No se pudieron cargar los pedidos');return;}
      var peds=r[0].data||[],ids=peds.map(function(p){return p.id;}),envIds=peds.map(function(p){return p.envio_id;}).filter(Boolean);
      return Promise.all([
        ids.length?db.from('items_pedido').select('*').in('pedido_id',ids):Promise.resolve({data:[]}),
        envIds.length?db.from('envios').select('id,codigo,estado,mensajero,updated_at').in('id',envIds):Promise.resolve({data:[]})
      ]).then(function(r2){
        var items={};(r2[0].data||[]).forEach(function(it){(items[it.pedido_id]=items[it.pedido_id]||[]).push(it);});
        var envs={};(r2[1].data||[]).forEach(function(e){envs[e.id]=e;});
        var prods={};(r[1].data||[]).forEach(function(p){prods[p.id]=p;});
        if(idsPrev.current){var nv={};peds.forEach(function(p){if(idsPrev.current.indexOf(p.id)<0)nv[p.id]=1;});if(Object.keys(nv).length){setNuevos(function(o){return Object.assign({},o,nv);});toast&&toast('Nuevo pedido en Pgso Market');}}
        idsPrev.current=ids;
        setData({pedidos:peds,items:items,envs:envs,prods:prods,prodList:r[1].data||[],rubros:r[2].data||[]});
        setCfg((r[3].data&&r[3].data.valor)||{});
        setUpd(new Date());
      });
    });
  }
  useEffect(function(){cargar();var t=setInterval(function(){if(!document.hidden)cargar(true);},30000);return function(){clearInterval(t);};},[]);
  var abierta=!cfg||cfg.tiendaAbierta!==false,mp=!!(cfg&&cfg.mercadopago&&cfg.mercadopago.activo);
  var urlTienda='https://sistema.transpgso.cl/tienda/';
  function alternarTienda(){
    if(!cfg)return;var v=Object.assign({},cfg,{tiendaAbierta:!abierta});
    db.from('configuracion').update({valor:v,updated_at:new Date().toISOString()}).eq('clave','market_config').select().then(function(r){
      if(r.error||!r.data||!r.data.length){toast&&toast('No se pudo cambiar el estado de la tienda');return;}
      setCfg(v);toast&&toast(v.tiendaAbierta?'Tienda abierta: ya se pueden hacer pedidos':'Tienda cerrada: se ve el catálogo pero no se reciben pedidos');});
  }
  var porPagar=0,porDesp=0,porRet=0;
  if(data)data.pedidos.forEach(function(p){var e=mxEtapa(p,data.envs[p.envio_id]);if(e==='pago')porPagar++;else if(e==='despachar')porDesp++;else if(e==='retiro')porRet++;});
  var tabs=[['resumen','Resumen'],['pedidos','Pedidos',porPagar],['productos','Catálogo'],['vendedores','Vendedores'],['rubros','Rubros'],['cupones','Cupones'],['config','Configuración']];
  function irPedidos(f){setFiltroIni(f);setTab('pedidos');}
  return E('div',{className:'mx'},
    E('style',null,MX_CSS),
    E('div',{className:'mx-hd'},
      E('div',{className:'mx-r1'},
        E('div',{className:'mx-tt'},
          E('div',{className:'ic'},mxIco(MX_IC.tienda,'#e8c766',24)),
          E('div',null,E('h2',null,'PGSO MARKET'),E('p',null,'Centro de control de la tienda online'+(upd?' · actualizado '+upd.toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'}):'')))),
        E('div',{className:'mx-acts'},
          E('span',{className:'mx-st',style:{color:abierta?'#4fd18b':'#ff6b5e',borderColor:abierta?'rgba(79,209,139,.4)':'rgba(255,107,94,.4)',background:abierta?'rgba(79,209,139,.08)':'rgba(255,107,94,.08)'}},E('i'),abierta?'TIENDA ABIERTA':'TIENDA CERRADA'),
          E('span',{className:'mx-st',style:{color:mp?'#6ea8ff':'rgba(241,236,218,.5)',borderColor:mp?'rgba(110,168,255,.4)':'rgba(255,255,255,.12)'}},mp?'MERCADO PAGO ACTIVO':'MERCADO PAGO INACTIVO'),
          E('button',{className:'mx-b',onClick:alternarTienda,disabled:!cfg},abierta?'Cerrar tienda':'Abrir tienda'),
          E('button',{className:'mx-b',onClick:function(){try{navigator.clipboard.writeText(urlTienda);toast&&toast('Enlace de la tienda copiado');}catch(e){}}},mxIco(MX_IC.link),'Copiar enlace'),
          E('a',{className:'mx-b g',href:urlTienda,target:'_blank',rel:'noopener'},mxIco(MX_IC.ext),'Ver tienda'))),
      E('div',{className:'mx-tabs'},tabs.map(function(t){return E('button',{key:t[0],className:'mx-tab'+(tab===t[0]?' on':''),onClick:function(){setTab(t[0]);}},t[1],t[2]>0&&E('em',null,t[2]));}))),
    tab==='resumen'&&(data?E(MxResumen,{data:data,irPedidos:irPedidos,abrir:function(p){setSel(p.id);},porPagar:porPagar,porDesp:porDesp,porRet:porRet,setTab:setTab}):E('div',{className:'mx-empty'},'Cargando indicadores…')),
    tab==='pedidos'&&(data?E(MxPedidos,{data:data,nuevos:nuevos,filtroIni:filtroIni,abrir:function(p){setSel(p.id);setNuevos(function(o){var c=Object.assign({},o);delete c[p.id];return c;});},recargar:cargar,toast:toast}):E('div',{className:'mx-empty'},'Cargando pedidos…')),
    tab==='productos'&&React.createElement(TabProductos,{toast:toast}),
    tab==='vendedores'&&React.createElement(TabVendedoresLazy,{toast:toast}),
    tab==='rubros'&&React.createElement(TabRubros,{toast:toast}),
    tab==='cupones'&&React.createElement(TabCupones,{toast:toast}),
    tab==='config'&&React.createElement(TabConfig,{toast:toast}),
    sel&&data&&E(MxDetalle,{pedido:data.pedidos.find(function(p){return p.id===sel;}),data:data,usuario:usuario,toast:toast,cerrar:function(){setSel(null);},recargar:cargar}));
}

// ── Resumen ──
function MxResumen(props){
  var E=React.createElement,d=props.data;
  var _r=useState(30),rango=_r[0],setRango=_r[1];
  var _tip=useState(null),tip=_tip[0],setTip=_tip[1];
  var hoy=mxDia(new Date());
  var conf=d.pedidos.filter(function(p){return p.estado_pago==='confirmado';});
  function diaMenos(n){var x=new Date();x.setDate(x.getDate()-n);return mxDia(x);}
  function sumEntre(desde,hasta){var s=0,n=0;conf.forEach(function(p){var k=mxDia(p.confirmado_at||p.created_at);if(k>=desde&&k<=hasta){s+=+p.monto_total||0;n++;}});return {s:s,n:n};}
  var vHoy=sumEntre(hoy,hoy),vAyer=sumEntre(diaMenos(1),diaMenos(1));
  var v7=sumEntre(diaMenos(6),hoy),v7p=sumEntre(diaMenos(13),diaMenos(7));
  var mesIni=hoy.slice(0,8)+'01',vMes=sumEntre(mesIni,hoy);
  var tick=v7.n?Math.round(v7.s/v7.n):0;
  var pend=d.pedidos.filter(function(p){return p.estado_pago==='pendiente';}),montoPend=pend.reduce(function(a,p){return a+(+p.monto_total||0);},0);
  function delta(a,b){if(!b)return a?{t:'nuevo',c:'up'}:{t:'sin cambios',c:''};var x=Math.round((a-b)/b*100);return {t:(x>=0?'+':'')+x+'% vs semana anterior',c:x>=0?'up':'dn'};}
  var dl=delta(v7.s,v7p.s);
  // Serie diaria
  var serie=[];for(var i=rango-1;i>=0;i--){var k=diaMenos(i);serie.push({k:k,v:0,n:0});}
  var idx={};serie.forEach(function(x,j){idx[x.k]=j;});
  conf.forEach(function(p){var k=mxDia(p.confirmado_at||p.created_at);if(idx[k]!=null){serie[idx[k]].v+=+p.monto_total||0;serie[idx[k]].n++;}});
  var max=Math.max.apply(null,serie.map(function(x){return x.v;}).concat([1]));
  var W=100/serie.length;
  // Productos y categorías (30 días, pagados)
  var lim=diaMenos(29),porProd={},porRub={},porCom={},porProv={};
  conf.forEach(function(p){if(mxDia(p.confirmado_at||p.created_at)<lim)return;
    if(p.tipo_entrega!=='retiro'){var c=p.comuna||'—';porCom[c]=(porCom[c]||0)+1;}
    (d.items[p.id]||[]).forEach(function(it){var pr=d.prods[it.producto_id]||{};
      var o=porProd[it.producto_id]=porProd[it.producto_id]||{n:it.producto_nombre,f:pr.foto_url,u:0,v:0};o.u+=+it.cantidad||0;o.v+=+it.subtotal||0;
      var rn=((d.rubros.find(function(r){return r.id===pr.rubro_id;})||{}).nombre)||'Otros';porRub[rn]=(porRub[rn]||0)+(+it.subtotal||0);
      if(pr.proveedor){var pv=porProv[pr.proveedor]=porProv[pr.proveedor]||{v:0,c:0};pv.v+=+it.subtotal||0;pv.c+=(+it.subtotal||0)*(+pr.comision_pct||0)/100;}});});
  var top=Object.keys(porProd).map(function(k){return porProd[k];}).sort(function(a,b){return b.v-a.v;}).slice(0,6);
  var rubs=Object.keys(porRub).map(function(k){return [k,porRub[k]];}).sort(function(a,b){return b[1]-a[1];}).slice(0,6);
  var rubMax=rubs.length?rubs[0][1]:1;
  var coms=Object.keys(porCom).map(function(k){return [k,porCom[k]];}).sort(function(a,b){return b[1]-a[1];}).slice(0,6);
  var provs=Object.keys(porProv).map(function(k){return [k,porProv[k]];});
  // Medios y entrega
  var mT=0,mM=0,eE=0,eR=0;conf.forEach(function(p){if(p.medio_pago==='mercadopago')mM++;else mT++;if(p.tipo_entrega==='retiro')eR++;else eE++;});
  function donut(parts){var tot=parts.reduce(function(a,x){return a+x[1];},0)||1,ac=0,R=15.9;
    return E('svg',{viewBox:'0 0 42 42'},E('circle',{cx:21,cy:21,r:R,fill:'none',stroke:'rgba(0,0,0,.06)',strokeWidth:5}),
      parts.map(function(x,i){var len=x[1]/tot*100,el=E('circle',{key:i,cx:21,cy:21,r:R,fill:'none',stroke:x[2],strokeWidth:5,strokeDasharray:len+' '+(100-len),strokeDashoffset:25-ac,strokeLinecap:len>3?'round':'butt'});ac+=len;return el;}),
      E('text',{x:21,y:23.5,textAnchor:'middle',fontSize:7,fontWeight:800,fill:'var(--dark)'},tot===1&&!parts.some(function(x){return x[1];})?0:tot));}
  // Stock
  var activos=d.prodList.filter(function(p){return p.activo;});
  var agot=activos.filter(function(p){return (+p.stock_disponible||0)<=0;}),bajo=activos.filter(function(p){var s=+p.stock_disponible||0;return s>0&&s<=5;});
  // Actividad
  var feed=d.pedidos.slice(0,8);
  var kpis=[
    {l:'Ventas de hoy',v:fmtCLP(vHoy.s),s:vHoy.n+' pedido'+(vHoy.n!==1?'s':'')+' · ayer '+mxCorto(vAyer.s),g:'rgba(79,209,139,.22)'},
    {l:'Últimos 7 días',v:mxCorto(v7.s),s:dl.t,c:dl.c},
    {l:'Este mes',v:mxCorto(vMes.s),s:vMes.n+(vMes.n===1?' pedido pagado':' pedidos pagados')},
    {l:'Ticket promedio',v:fmtCLP(tick),s:'últimos 7 días'},
    {l:'Por cobrar',v:String(props.porPagar),s:fmtCLP(montoPend)+' esperando pago',g:'rgba(240,180,60,.3)',go:'pago'},
    {l:'Por despachar',v:String(props.porDesp+props.porRet),s:props.porDesp+(props.porDesp===1?' envío':' envíos')+' · '+props.porRet+(props.porRet===1?' retiro':' retiros'),g:'rgba(110,168,255,.3)',go:props.porDesp?'despachar':'retiro'}];
  return E('div',null,
    E('div',{className:'mx-kpis'},kpis.map(function(k){return E(k.go?'button':'div',{key:k.l,className:'mx-k'+(k.go?' btn':''),style:{'--glow':k.g},onClick:k.go?function(){props.irPedidos(k.go);}:undefined},E('span',null,k.l),E('b',null,k.v),E('small',{className:k.c||''},k.s));})),
    E('div',{className:'mx-g2'},
      E('div',{className:'mx-c dk'},
        E('div',{className:'mx-ch'},E('div',null,E('h3',null,'Ventas pagadas por día'),E('small',null,fmtCLP(serie.reduce(function(a,x){return a+x.v;},0))+' en '+rango+' días · '+(function(n){return n+(n===1?' pedido':' pedidos');})(serie.reduce(function(a,x){return a+x.n;},0)))),
          E('div',{className:'mx-seg'},[7,14,30].map(function(n){return E('button',{key:n,className:rango===n?'on':'',onClick:function(){setRango(n);}},n+' días');}))),
        E('div',{className:'mx-chart',onMouseLeave:function(){setTip(null);}},
          E('svg',{viewBox:'0 0 100 60',preserveAspectRatio:'none'},
            E('defs',null,E('linearGradient',{id:'mxg',x1:0,y1:0,x2:0,y2:1},E('stop',{offset:0,stopColor:'#f7dd8c'}),E('stop',{offset:1,stopColor:'#8a6d1f'}))),
            [15,30,45].map(function(y){return E('line',{key:y,x1:0,x2:100,y1:y,y2:y,stroke:'rgba(255,255,255,.06)',strokeWidth:.2});}),
            serie.map(function(x,j){var h=x.v/max*54;return E('rect',{key:x.k,x:j*W+W*0.18,y:58-h,width:W*0.64,height:Math.max(h,x.v?0.8:0.3),rx:Math.min(.8,W*.2),fill:x.v?'url(#mxg)':'rgba(255,255,255,.08)',onMouseEnter:function(){setTip({j:j,x:x});}});})),
          tip&&E('div',{className:'mx-tip',style:{left:((tip.j+.5)*W)+'%',top:Math.max(8,(1-(tip.x.v/max)*0.9)*100)+'%'}},E('b',null,fmtCLP(tip.x.v)),' · '+tip.x.n+' pedido'+(tip.x.n!==1?'s':''),E('div',{style:{color:'rgba(255,255,255,.6)'}},tip.x.k.split('-').reverse().join('-')))),
        E('div',{style:{display:'flex',justifyContent:'space-between',fontSize:10.5,color:'rgba(241,236,218,.45)',marginTop:6}},E('span',null,serie[0].k.split('-').reverse().slice(0,2).join('-')),E('span',null,'hoy'))),
      E('div',{className:'mx-c dk'},
        E('div',{className:'mx-ch'},E('h3',null,'Actividad reciente'),E('small',null,'en vivo')),
        feed.length===0?E('div',{style:{color:'rgba(241,236,218,.5)',fontSize:13}},'Todavía no hay pedidos.'):
        E('div',{className:'mx-feed'},feed.map(function(p){var et=mxEt(mxEtapa(p,d.envs[p.envio_id]));
          return E('button',{key:p.id,onClick:function(){props.abrir(p);}},E('span',{className:'d',style:{background:et.c,color:et.c}}),E('div',{style:{flex:1,minWidth:0}},E('b',null,'N° '+p.id+' · '+String(p.comprador_nombre||'').split(' ').slice(0,2).join(' ')),E('small',null,MX_UNO[mxEtapa(p,d.envs[p.envio_id])]+' · '+fmtCLP(p.monto_total)+' · '+mxHace(p.created_at))));})))),
    E('div',{className:'mx-g3'},
      E('div',{className:'mx-c'},
        E('div',{className:'mx-ch'},E('h3',null,'Productos más vendidos'),E('small',null,'30 días')),
        top.length===0?E('div',{className:'mx-empty',style:{padding:20}},'Sin ventas pagadas en el periodo.'):
        E('div',{className:'mx-rk'},top.map(function(t,i){return E('div',{key:i},t.f?E('img',{src:mxMini(t.f,80),alt:''}):E('span',{className:'ph'}),E('div',{style:{minWidth:0}},E('div',{className:'n'},t.n),E('div',{className:'s'},Math.round(t.u*10)/10+' unidades')),E('div',{className:'v'},fmtCLP(t.v)));}))),
      E('div',{className:'mx-c'},
        E('div',{className:'mx-ch'},E('h3',null,'Ventas por categoría'),E('small',null,'30 días')),
        rubs.length===0?E('div',{className:'mx-empty',style:{padding:20}},'Sin datos todavía.'):
        E('div',{className:'mx-rk'},rubs.map(function(r){return E('div',{key:r[0],style:{gridTemplateColumns:'minmax(0,1fr) auto'}},E('div',{style:{minWidth:0}},E('div',{className:'n'},r[0]),E('div',{className:'mx-bar'},E('i',{style:{width:Math.max(4,r[1]/rubMax*100)+'%'}}))),E('div',{className:'v'},fmtCLP(r[1])));}))),
      E('div',{className:'mx-c'},
        E('div',{className:'mx-ch'},E('h3',null,'Cómo compran'),E('small',null,conf.length+' pagados')),
        E('div',{className:'mx-donut'},donut([['Transferencia',mT,'#C8A84B'],['Mercado Pago',mM,'#009ee3']]),E('div',{className:'mx-lg'},E('div',null,E('i',{style:{background:'#C8A84B'}}),'Transferencia · '+mT),E('div',null,E('i',{style:{background:'#009ee3'}}),'Mercado Pago · '+mM))),
        E('div',{className:'mx-donut',style:{marginTop:12}},donut([['Envío',eE,'#2b2e20'],['Retiro',eR,'#7a4fd6']]),E('div',{className:'mx-lg'},E('div',null,E('i',{style:{background:'#2b2e20'}}),'Envío a domicilio · '+eE),E('div',null,E('i',{style:{background:'#7a4fd6'}}),'Retiro en bodega · '+eR))))),
    E('div',{className:'mx-g3'},
      E('div',{className:'mx-c'},
        E('div',{className:'mx-ch'},E('h3',null,'Comunas con más pedidos'),E('small',null,'30 días')),
        coms.length===0?E('div',{className:'mx-empty',style:{padding:20}},'Sin envíos todavía.'):
        E('div',{className:'mx-rk'},coms.map(function(c){return E('div',{key:c[0],style:{gridTemplateColumns:'minmax(0,1fr) auto'}},E('div',{style:{minWidth:0}},E('div',{className:'n'},c[0]),E('div',{className:'mx-bar'},E('i',{style:{width:Math.max(4,c[1]/coms[0][1]*100)+'%'}}))),E('div',{className:'v'},c[1]));}))),
      E('div',{className:'mx-c'},
        E('div',{className:'mx-ch'},E('h3',null,'Comisiones por proveedor'),E('small',null,'30 días')),
        provs.length===0?E('div',{className:'mx-empty',style:{padding:20}},'Sin ventas de productos de proveedores en el periodo.'):
        E('div',{className:'mx-low'},provs.map(function(p){return E('div',{key:p[0]},E('span',null,E('b',null,p[0]),E('br'),E('small',{style:{color:'var(--text-soft)'}},'Vendido '+fmtCLP(p[1].v))),E('b',{style:{color:'#1f7a4a'}},fmtCLP(p[1].c)));}))),
      E('div',{className:'mx-c'},
        E('div',{className:'mx-ch'},E('h3',null,'Inventario'),E('button',{className:'mx-bl',style:{height:30,fontSize:11.5},onClick:function(){props.setTab('productos');}},'Ir al catálogo')),
        E('div',{style:{display:'flex',gap:10,marginBottom:10}},
          E('div',{style:{flex:1,background:'#fdecea',borderRadius:12,padding:'8px 12px'}},E('b',{style:{fontFamily:'Bebas Neue',fontSize:26,color:'#b3261e',display:'block',lineHeight:1}},agot.length),E('small',{style:{fontSize:11,fontWeight:700,color:'#b3261e'}},'AGOTADOS')),
          E('div',{style:{flex:1,background:'#fff6e0',borderRadius:12,padding:'8px 12px'}},E('b',{style:{fontFamily:'Bebas Neue',fontSize:26,color:'#8a5d00',display:'block',lineHeight:1}},bajo.length),E('small',{style:{fontSize:11,fontWeight:700,color:'#8a5d00'}},'STOCK BAJO (≤5)')),
          E('div',{style:{flex:1,background:'#e9f6ee',borderRadius:12,padding:'8px 12px'}},E('b',{style:{fontFamily:'Bebas Neue',fontSize:26,color:'#1f7a4a',display:'block',lineHeight:1}},activos.length),E('small',{style:{fontSize:11,fontWeight:700,color:'#1f7a4a'}},'PUBLICADOS'))),
        E('div',{className:'mx-low'},agot.concat(bajo).slice(0,5).map(function(p){return E('div',{key:p.id},E('span',{style:{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},p.nombre),E('b',{style:{color:(+p.stock_disponible||0)<=0?'#b3261e':'#8a5d00',whiteSpace:'nowrap'}},(+p.stock_disponible||0)<=0?'Agotado':'Quedan '+p.stock_disponible));})))));
}

// ── Pedidos ──
function MxPedidos(props){
  var E=React.createElement,d=props.data;
  var _f=useState(props.filtroIni||'todos'),f=_f[0],setF=_f[1];
  var _q=useState(''),q=_q[0],setQ=_q[1];
  var _per=useState('todo'),per=_per[0],setPer=_per[1];
  useEffect(function(){if(props.filtroIni)setF(props.filtroIni);},[props.filtroIni]);
  function norm(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');}
  var hoy=mxDia(new Date());function diaMenos(n){var x=new Date();x.setDate(x.getDate()-n);return mxDia(x);}
  var desde=per==='hoy'?hoy:per==='7'?diaMenos(6):per==='30'?diaMenos(29):'';
  var base=d.pedidos.filter(function(p){
    if(desde&&mxDia(p.created_at)<desde)return false;
    if(q){var t=norm([p.id,p.comprador_nombre,p.comprador_telefono,p.comuna,p.email,p.envio_codigo,p.direccion].join(' '));if(t.indexOf(norm(q).trim())<0)return false;}
    return true;});
  var cuenta={};base.forEach(function(p){var e=mxEtapa(p,d.envs[p.envio_id]);cuenta[e]=(cuenta[e]||0)+1;});cuenta.todos=base.length;
  var lista=f==='todos'?base:base.filter(function(p){return mxEtapa(p,d.envs[p.envio_id])===f;});
  var monto=lista.filter(function(p){return p.estado_pago!=='rechazado';}).reduce(function(a,p){return a+(+p.monto_total||0);},0);
  function exportar(){
    var cols=['N°','Fecha','Etapa','Cliente','Teléfono','Email','Entrega','Dirección','Comuna','Fecha entrega','Productos','Subtotal','Envío','Cupón','Descuento','Total','Medio de pago','Estado de pago','Código envío','Estado envío','Documento','RUT','Razón social','Giro'];
    var filas=lista.map(function(p){var env=d.envs[p.envio_id]||{},doc=p.documento||{};
      return [p.id,fmtFechaHora(p.created_at),mxEt(mxEtapa(p,env)).l,p.comprador_nombre,p.comprador_telefono,p.email||'',p.tipo_entrega==='retiro'?'Retiro':'Envío',p.direccion,p.comuna,p.fecha_entrega||'',(d.items[p.id]||[]).map(function(i){return i.cantidad+' x '+i.producto_nombre;}).join(' | '),p.subtotal_productos||'',p.costo_despacho||0,p.cupon||'',p.descuento_cupon||0,p.monto_total,p.medio_pago==='mercadopago'?'Mercado Pago':'Transferencia',p.estado_pago,p.envio_codigo||'',MX_ENV_LBL[env.estado]||env.estado||'',doc.tipo==='factura'?'Factura':'Boleta',doc.rut||'',doc.razon||'',doc.giro||''];});
    var csv='﻿'+[cols].concat(filas).map(function(r){return r.map(function(v){v=String(v==null?'':v);return /[";\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}).join(';');}).join('\n');
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='pedidos_pgso_market_'+hoy+'.csv';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},500);
  }
  var vencen=d.pedidos.filter(function(p){return p.estado_pago==='pendiente'&&(Date.now()-new Date(p.created_at))>18*3600000;});
  return E('div',null,
    vencen.length>0&&E('div',{className:'mx-alert'},mxIco('M12 8v5M12 16.5v.5M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z','#b07d10',20),E('span',null,E('b',null,vencen.length+' pedido'+(vencen.length!==1?'s':'')+' por vencer: '),'se anulan solos a las 24 horas sin pago. Revisa si llegó la transferencia.'),E('button',{className:'mx-bl',onClick:function(){setF('pago');}},'Ver')),
    E('div',{className:'mx-pipe'},MX_ETAPAS.map(function(e){return E('button',{key:e.k,className:'mx-pp'+(f===e.k?' on':''),style:{'--c':e.c},onClick:function(){setF(e.k);}},E('b',null,cuenta[e.k]||0),E('span',null,e.l));})),
    E('div',{className:'mx-tb'},
      E('input',{className:'mx-in',value:q,onChange:function(e){setQ(e.target.value);},placeholder:'Buscar por N°, cliente, teléfono, comuna o código de envío'}),
      E('select',{className:'mx-sel',value:per,onChange:function(e){setPer(e.target.value);}},E('option',{value:'todo'},'Todo el historial'),E('option',{value:'hoy'},'Hoy'),E('option',{value:'7'},'Últimos 7 días'),E('option',{value:'30'},'Últimos 30 días')),
      E('button',{className:'mx-bl',onClick:function(){props.recargar();}},mxIco(MX_IC.ref),'Actualizar'),
      E('button',{className:'mx-bl p',onClick:exportar,disabled:!lista.length},mxIco(MX_IC.dl),'Exportar Excel')),
    E('div',{style:{fontSize:12,color:'var(--text-soft)',margin:'0 2px 8px'}},lista.length+' pedido'+(lista.length!==1?'s':'')+' · '+fmtCLP(monto)+' en total'),
    lista.length===0?E('div',{className:'mx-tbl'},E('div',{className:'mx-empty'},'No hay pedidos con estos filtros.')):
    E('div',{className:'mx-tbl'},
      E('div',{className:'mx-row hd'},E('span',null,'Pedido'),E('span',null,'Cliente'),E('span',{className:'c-dir'},'Entrega'),E('span',{className:'c-it'},'Productos'),E('span',{style:{textAlign:'right'}},'Total'),E('span',null,'Estado'),E('span')),
      lista.map(function(p){var env=d.envs[p.envio_id],etk=mxEtapa(p,env),et=mxEt(etk),its=d.items[p.id]||[];
        var restan=p.estado_pago==='pendiente'?24*3600000-(Date.now()-new Date(p.created_at)):null;
        return E('button',{key:p.id,className:'mx-row'+(props.nuevos[p.id]?' nw':''),onClick:function(){props.abrir(p);}},
          E('div',{className:'id'},'N° '+p.id,E('small',null,mxHace(p.created_at))),
          E('div',{className:'cl c-cl'},E('b',null,p.comprador_nombre),E('span',null,p.comprador_telefono+(p.documento&&p.documento.tipo==='factura'?' · Factura':'')+(p.cupon?' · Cupón '+p.cupon:''))),
          E('div',{className:'cl c-dir'},E('b',{style:{fontSize:12.5}},p.tipo_entrega==='retiro'?'Retiro en bodega':p.comuna),E('span',null,(p.fecha_entrega?(p.tipo_entrega==='retiro'?'Retira ':'Entrega ')+String(p.fecha_entrega).split('-').reverse().slice(0,2).join('-'):'')+(env&&env.mensajero?' · '+env.mensajero:''))),
          E('div',{className:'mx-ths c-it'},its.slice(0,3).map(function(it,i){var pr=d.prods[it.producto_id];return pr&&pr.foto_url?E('img',{key:i,src:mxMini(pr.foto_url,64),alt:''}):E('span',{key:i,className:'ph'});}),E('em',null,its.length+' prod.')),
          E('div',{className:'mx-tot c-tot'},fmtCLP(p.monto_total),E('small',null,p.medio_pago==='mercadopago'?'Mercado Pago':'Transferencia')),
          E('div',{className:'c-st'},E('span',{className:'mx-pill',style:{'--c':et.c,'--bg':et.c+'1f'}},E('i'),MX_UNO[etk]||et.l),
            restan!=null&&E('span',{className:'mx-tm',style:{color:restan<6*3600000?'#c0392b':'#8a8d7a'}},restan>0?'Vence en '+Math.max(1,Math.round(restan/3600000))+' h':'Por anularse')),
          E('span',{className:'c-ar',style:{color:'var(--text-soft)',fontSize:18}},'›'));})));
}

// ── Ficha lateral del pedido ──
function MxDetalle(props){
  var E=React.createElement,p=props.pedido,d=props.data,toast=props.toast,usuario=props.usuario;
  var _b=useState(false),busy=_b[0],setBusy=_b[1];
  var _rz=useState(null),motivo=_rz[0],setMotivo=_rz[1];
  if(!p)return null;
  var env=d.envs[p.envio_id],etk=mxEtapa(p,env),et=mxEt(etk),its=d.items[p.id]||[],doc=p.documento||{};
  var quien=(usuario&&(usuario.nombre||usuario.email))||'Admin';
  var url='https://sistema.transpgso.cl/tienda/?pedido='+p.id+'&t='+p.token;
  var tel=String(p.comprador_telefono||'').replace(/\D/g,'');if(tel.length===9)tel='56'+tel;
  var nom=String(p.comprador_nombre||'').split(' ')[0];
  var msgWa={pago:'Hola '+nom+', te escribimos de Pgso Market por tu pedido N° '+p.id+' ('+fmtCLP(p.monto_total)+'). Aún no vemos el pago, ¿necesitas ayuda? Puedes ver los datos aquí: '+url,
    despachar:'Hola '+nom+', confirmamos el pago de tu pedido N° '+p.id+'. Ya lo estamos preparando para el despacho. Síguelo aquí: '+url,
    retiro:'Hola '+nom+', tu pedido N° '+p.id+' está pagado. Puedes retirarlo en nuestra bodega de Exposición 1170, Santiago Centro'+(p.fecha_entrega?' desde el '+String(p.fecha_entrega).split('-').reverse().join('-'):'')+', de 10:00 a 18:00.',
    ruta:'Hola '+nom+', tu pedido N° '+p.id+' va en camino y llega hoy. Síguelo aquí: '+url,
    entregado:'Hola '+nom+', gracias por comprar en Pgso Market. Nos encantaría saber tu opinión del pedido N° '+p.id+': '+url,
    rechazado:'Hola '+nom+', te escribimos de Pgso Market por tu pedido N° '+p.id+'.'}[etk];
  function fin(ok,msg){setBusy(false);if(msg)toast&&toast(msg);if(ok)props.recargar(true);}
  function confirmar(){
    if(busy)return;setBusy(true);
    db.from('pedidos_market').select('estado_pago').eq('id',p.id).single().then(function(chk){
      if(chk.error||!chk.data||chk.data.estado_pago==='confirmado'){fin(true,'Este pedido ya estaba confirmado');return;}
      if(p.tipo_entrega==='retiro'){
        db.from('pedidos_market').update({estado_pago:'confirmado',confirmado_por:quien,confirmado_at:new Date().toISOString()}).eq('id',p.id).select().then(function(r){fin(!r.error,r.error?'No se pudo confirmar el pago':'Pago confirmado. El cliente retira en bodega.');});
        return;}
      insertarEnvioMarket(p).then(function(envio){
        return db.from('pedidos_market').update({estado_pago:'confirmado',envio_id:envio.id,envio_codigo:envio.codigo,confirmado_por:quien,confirmado_at:new Date().toISOString()}).eq('id',p.id).select().then(function(u){
          if(u.error)throw u.error;
          sbRegistrarHistorial(envio.codigo,'en_bodega','Pedido Pgso Market N°'+p.id,quien,'panel_admin');
          fin(true,'Pago confirmado. Envío '+envio.codigo+' creado y listo para despachar.');});
      }).catch(function(e){fin(false,(e&&e.message)||'No se pudo confirmar el pago');});
    });
  }
  function rechazar(){
    setBusy(true);
    db.from('pedidos_market').update({estado_pago:'rechazado',nota:motivo||p.nota,confirmado_por:quien,confirmado_at:new Date().toISOString()}).eq('id',p.id).select().then(function(r){setMotivo(null);fin(!r.error,r.error?'No se pudo anular el pedido':'Pedido anulado');});
  }
  function correo(accion,tipo){
    var w=accion==='vista'?window.open('','_blank'):null;
    setBusy(true);
    db.functions.invoke('market-correo',{body:{accion:accion,id:p.id,tipo:tipo}}).then(function(r){
      setBusy(false);var d=r&&r.data;
      if(accion==='vista'){if(d&&d.html&&w){w.document.open();w.document.write(d.html);w.document.close();}else{if(w)w.close();toast&&toast('No se pudo generar la vista del correo');}return;}
      if(d&&d.ok){toast&&toast('Correo enviado a '+p.email);props.recargar(true);}
      else toast&&toast(d&&d.motivo==='sin_resend'?'Falta activar el envío de correos (RESEND_API_KEY en Supabase)':'No se pudo enviar el correo'+(d&&d.detalle?': '+d.detalle:''));
    },function(){setBusy(false);if(w)w.close();toast&&toast('No se pudo contactar el servicio de correos');});
  }
  function retirado(){
    setBusy(true);
    db.from('pedidos_market').update({retirado_at:new Date().toISOString(),retirado_por:quien}).eq('id',p.id).select().then(function(r){fin(!r.error,r.error?'No se pudo registrar el retiro':'Retiro registrado');});
  }
  var pasos=p.tipo_entrega==='retiro'?['Recibido','Pagado','Retirado']:['Recibido','Pagado','En ruta','Entregado'];
  var nivel=etk==='rechazado'?0:etk==='pago'?1:etk==='despachar'||etk==='retiro'?2:etk==='ruta'?3:p.tipo_entrega==='retiro'?3:4;
  var subtotal=+p.subtotal_productos||its.reduce(function(a,i){return a+(+i.subtotal||0);},0);
  return E(React.Fragment,null,
    E('div',{className:'mx-dw-bg',onClick:props.cerrar}),
    E('div',{className:'mx-dw',role:'dialog'},
      E('div',{className:'mx-dwh'},
        E('div',{className:'t'},
          E('div',null,E('h3',null,'Pedido N° '+p.id),E('p',null,fmtFechaHora(p.created_at)+' · '+mxHace(p.created_at))),
          E('div',{style:{display:'flex',gap:8,alignItems:'center'}},E('span',{className:'mx-pill',style:{'--c':et.c,'--bg':'rgba(255,255,255,.92)'}},E('i'),MX_UNO[etk]||et.l),E('button',{className:'x',onClick:props.cerrar,'aria-label':'Cerrar'},'✕'))),
        etk!=='rechazado'&&E('div',{className:'mx-steps'},pasos.map(function(s,i){return E(React.Fragment,{key:s},i>0&&E('span',{className:i<nivel?'ok':''}),E('div',{className:i<nivel?'ok':''},E('i'),s));}))),
      E('div',{className:'mx-dwb'},
        E('div',{className:'mx-bx'},E('h4',null,'Cliente'),
          E('div',{className:'mx-kv'},
            E('span',null,'Nombre'),E('b',null,p.comprador_nombre),
            E('span',null,'Teléfono'),E('b',null,p.comprador_telefono),
            p.email&&E('span',null,'Email'),p.email&&E('b',null,p.email),
            E('span',null,'Documento'),E('b',null,doc.tipo==='factura'?'Factura':'Boleta'))),
        doc.tipo==='factura'&&E('div',{className:'mx-bx',style:{background:'#fffaf0',borderColor:'#f0e2b8'}},E('h4',null,'Datos para la factura'),
          E('div',{className:'mx-kv'},E('span',null,'RUT'),E('b',null,doc.rut),E('span',null,'Razón social'),E('b',null,doc.razon),doc.giro&&E('span',null,'Giro'),doc.giro&&E('b',null,doc.giro),doc.direccion&&E('span',null,'Dirección'),doc.direccion&&E('b',null,doc.direccion),doc.email&&E('span',null,'Email'),doc.email&&E('b',null,doc.email))),
        E('div',{className:'mx-bx'},E('h4',null,p.tipo_entrega==='retiro'?'Retiro en bodega':'Entrega a domicilio'),
          E('div',{className:'mx-kv'},
            E('span',null,p.tipo_entrega==='retiro'?'Lugar':'Dirección'),E('b',null,p.tipo_entrega==='retiro'?String(p.direccion||'').replace(/^Retiro en bodega: /,''):p.direccion+', '+p.comuna),
            p.referencia&&E('span',null,'Referencia'),p.referencia&&E('b',null,p.referencia),
            p.fecha_entrega&&E('span',null,'Día elegido'),p.fecha_entrega&&E('b',null,new Date(p.fecha_entrega+'T12:00:00').toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'})),
            p.km_despacho!=null&&E('span',null,'Distancia'),p.km_despacho!=null&&E('b',null,String(p.km_despacho).replace('.',',')+' km desde la bodega'),
            env&&E('span',null,'Envío'),env&&E('b',null,env.codigo+' · '+(MX_ENV_LBL[env.estado]||env.estado)+(env.mensajero?' · '+env.mensajero:'')),
            p.retirado_at&&E('span',null,'Retirado'),p.retirado_at&&E('b',null,fmtFechaHora(p.retirado_at)+(p.retirado_por?' · '+p.retirado_por:'')),
            p.nota_entrega&&E('span',null,'Nota del cliente'),p.nota_entrega&&E('b',null,p.nota_entrega),
            p.entrega_alternativa&&E('span',null,'Si no está'),p.entrega_alternativa&&E('b',null,p.entrega_alternativa==='vecino'?'Entregar a un vecino':'Entregar en portería')),
          p.lat&&p.tipo_entrega!=='retiro'&&E('a',{className:'mx-bl',style:{marginTop:10,textDecoration:'none'},href:'https://www.google.com/maps?q='+p.lat+','+p.lng,target:'_blank',rel:'noopener'},mxIco(MX_IC.map),'Ver en el mapa')),
        E('div',{className:'mx-bx'},E('h4',null,'Productos ('+its.length+')'),
          its.map(function(it){var pr=d.prods[it.producto_id]||{};return E('div',{key:it.id,className:'mx-it'},pr.foto_url?E('img',{src:mxMini(pr.foto_url,90),alt:''}):E('span',{className:'ph'}),E('div',null,E('b',null,it.producto_nombre),E('small',null,(+it.cantidad)+' × '+fmtCLP(it.precio_unitario)+(pr.codigo?' · '+pr.codigo:'')+(pr.proveedor?' · '+pr.proveedor:''))),E('b',null,fmtCLP(it.subtotal)));}),
          E('div',{className:'mx-sum',style:{marginTop:8}},
            E('div',null,E('span',null,'Productos'),E('span',null,fmtCLP(subtotal))),
            E('div',null,E('span',null,p.tipo_entrega==='retiro'?'Retiro en bodega':'Envío'),E('span',null,+p.costo_despacho>0?fmtCLP(p.costo_despacho):'Gratis')),
            +p.descuento_cupon>0&&E('div',{style:{color:'#1f7a4a'}},E('span',null,'Cupón '+p.cupon),E('span',null,'- '+fmtCLP(p.descuento_cupon))),
            E('div',{className:'t'},E('span',null,'Total'),E('span',null,fmtCLP(p.monto_total))))),
        E('div',{className:'mx-bx'},E('h4',null,'Pago'),
          E('div',{className:'mx-kv'},
            E('span',null,'Medio'),E('b',null,p.medio_pago==='mercadopago'?'Mercado Pago'+(p.mp_status?' · '+({approved:'aprobado',pending:'pendiente',in_process:'en proceso',rejected:'rechazado'}[p.mp_status]||p.mp_status):''):'Transferencia bancaria'),
            p.confirmado_at&&E('span',null,p.estado_pago==='rechazado'?'Anulado':'Confirmado'),p.confirmado_at&&E('b',null,fmtFechaHora(p.confirmado_at)+(p.confirmado_por?' · '+p.confirmado_por:'')),
            p.nota&&E('span',null,'Nota'),p.nota&&E('b',null,p.nota)),
          p.comprobante_url&&E('a',{className:'mx-bl',style:{marginTop:10,textDecoration:'none'},href:p.comprobante_url,target:'_blank',rel:'noreferrer'},mxIco(MX_IC.ext),'Ver comprobante')),
        E('div',{className:'mx-bx'},E('h4',null,'Correos al cliente'),
          !p.email?E('div',{style:{fontSize:13,color:'var(--text-soft)'}},'Este pedido no tiene email registrado.'):
          E(React.Fragment,null,
            E('div',{className:'mx-kv'},
              E('span',null,'Email'),E('b',null,p.email),
              E('span',null,'Compra recibida'),E('b',{style:{color:p.correo_recibido_at?'#1f7a4a':'var(--text-soft)'}},p.correo_recibido_at?'Enviado '+fmtFechaHora(p.correo_recibido_at):'No enviado'),
              E('span',null,'Confirmación'),E('b',{style:{color:p.correo_confirmado_at?'#1f7a4a':'var(--text-soft)'}},p.correo_confirmado_at?'Enviado '+fmtFechaHora(p.correo_confirmado_at):(p.estado_pago==='confirmado'?'No enviado':'Se envía al confirmar')),
              p.correo_error&&E('span',null,'Error'),p.correo_error&&E('b',{style:{color:'#b3261e'}},p.correo_error)),
            E('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}},
              E('button',{className:'mx-bl',disabled:busy,onClick:function(){correo('vista','recibido');}},'Ver correo de compra'),
              p.estado_pago==='confirmado'&&E('button',{className:'mx-bl',disabled:busy,onClick:function(){correo('vista','confirmado');}},'Ver correo de confirmación'),
              E('button',{className:'mx-bl',disabled:busy,onClick:function(){correo('reenviar',p.estado_pago==='confirmado'?'confirmado':'recibido');}},'Reenviar '+(p.estado_pago==='confirmado'?'confirmación':'resumen'))))),
        p.calificacion&&E('div',{className:'mx-bx'},E('h4',null,'Opinión del cliente'),E('div',{style:{color:'#C8A84B',fontSize:18,letterSpacing:2}},'★★★★★'.slice(0,p.calificacion)+'☆☆☆☆☆'.slice(0,5-p.calificacion)),p.comentario_cliente&&E('div',{style:{fontSize:13,marginTop:4}},'“'+p.comentario_cliente+'”')),
        motivo!=null&&E('div',{className:'mx-bx',style:{borderColor:'rgba(179,38,30,.35)'}},E('h4',null,'Anular pedido'),
          E('input',{className:'mx-in',style:{paddingLeft:12,width:'100%',boxSizing:'border-box',background:'#fff'},placeholder:'Motivo (opcional, lo ve el cliente)',value:motivo,onChange:function(e){setMotivo(e.target.value);}}),
          E('div',{style:{display:'flex',gap:8,marginTop:10}},E('button',{className:'mx-bl bad',disabled:busy,onClick:rechazar},'Confirmar anulación'),E('button',{className:'mx-bl',onClick:function(){setMotivo(null);}},'Volver')))),
      E('div',{className:'mx-dwf'},
        etk==='pago'&&E('button',{className:'mx-bl ok',disabled:busy,onClick:confirmar},busy?'Procesando…':(p.tipo_entrega==='retiro'?'Confirmar pago y avisar al cliente':'Confirmar pago y enviar seguimiento')),
        etk==='rechazado'&&E('button',{className:'mx-bl ok',disabled:busy,onClick:confirmar},busy?'Procesando…':'El pago sí llegó: confirmar'),
        etk==='retiro'&&E('button',{className:'mx-bl ok',disabled:busy,onClick:retirado},'Marcar como retirado'),
        tel.length>=10&&E('a',{className:'mx-bl',style:{textDecoration:'none'},href:'https://wa.me/'+tel+'?text='+encodeURIComponent(msgWa||''),target:'_blank',rel:'noopener'},mxIco(MX_IC.wa),'WhatsApp'),
        p.token&&E('button',{className:'mx-bl',onClick:function(){try{navigator.clipboard.writeText(url);toast&&toast('Enlace de seguimiento copiado');}catch(e){}}},mxIco(MX_IC.cp),'Seguimiento'),
        etk==='pago'&&motivo==null&&E('button',{className:'mx-bl bad',onClick:function(){setMotivo('');}},'Anular'))));
}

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
