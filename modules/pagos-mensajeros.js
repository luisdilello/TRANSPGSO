(function(){
// 24-12-2026: tarifa 0 = mensajero nuevo sin tarifa asignada (paga 0); los 1.200 solo aplican si no hay dato.
function tarOr(){for(var i=0;i<arguments.length;i++){var v=arguments[i];if(v!=null&&v!==''&&!isNaN(+v))return +v;}return 1200;}

var useEffect=React.useEffect, useRef=React.useRef, useState=React.useState;

var ExportBtn=window.__app.ExportBtn, HistorialCierres=window.__app.HistorialCierres, PlanillaRetiros=window.__app.PlanillaRetiros, db=window.__app.db, exportToExcel=window.__app.exportToExcel, fechaHoyCL=window.__app.fechaHoyCL, lsLoad=window.__app.lsLoad, lsSave=window.__app.lsSave, fetchPorDiasParalelo=window.__app.fetchPorDiasParalelo, fetchPaginadoParalelo=window.__app.fetchPaginadoParalelo, fetchPorFechaRealDeEstado=window.__app.fetchPorFechaRealDeEstado, matchComuna=window.__app.matchComuna, generarReciboCobro=window.__app.generarReciboCobro;

// Registro de consumo local (colaciones, bebidas, etc.) por mensajero, ítem por ítem.
// Cada entrada queda guardada en Supabase (tabla consumos_mensajeros) asociada a la
// semana activa, para que el total quede persistido semana a semana y disponible
// más adelante para Cierre de Mes / historial. El total de la semana se sincroniza
// automáticamente hacia pagos.consumo vía onTotalChange (updatePago).
function ConsumoModal(props){
  var p=props.p, semana=props.semana, productosLocal=props.productosLocal, toast=props.toast, onClose=props.onClose, onTotalChange=props.onTotalChange;
  var _items=useState([]),items=_items[0],setItems=_items[1];
  var _cargando=useState(true),cargando=_cargando[0],setCargando=_cargando[1];
  var productosActivos=(productosLocal||[]).filter(function(x){return x.activo!==false;});
  var _prodSel=useState(function(){return productosActivos.length>0?productosActivos[0].id:null;}),prodSel=_prodSel[0],setProdSel=_prodSel[1];
  var _cant=useState(1),cant=_cant[0],setCant=_cant[1];
  var _guardando=useState(false),guardando=_guardando[0],setGuardando=_guardando[1];

  var nombreNorm=(p.nombre||'').toUpperCase().replace(/,\s*/g,' ').replace(/\s+/g,' ').trim();

  function aplicarTotal(lista){
    var total=lista.reduce(function(a,it){return a+(+it.monto||0);},0);
    onTotalChange(total);
  }

  function cargar(){
    setCargando(true);
    db.from('consumos_mensajeros').select('*').eq('semana',semana).eq('mensajero_nombre',nombreNorm).order('fecha',{ascending:true}).then(function(r){
      var data=(r&&r.data)||[];
      setItems(data);
      setCargando(false);
      aplicarTotal(data);
    });
  }

  useEffect(function(){cargar();},[]);

  function agregar(){
    var prod=productosActivos.find(function(x){return x.id===prodSel;});
    if(!prod){toast&&toast('⚠ Selecciona un producto');return;}
    var cantidad=+cant||1;
    var monto=cantidad*(prod.precio||0);
    setGuardando(true);
    db.from('consumos_mensajeros').insert({
      semana:semana,fecha:fechaHoyCL(),mensajero_nombre:nombreNorm,
      producto:prod.nombre,cantidad:cantidad,precio_unitario:prod.precio||0,monto:monto
    }).then(function(r){
      setGuardando(false);
      if(r&&r.error){toast&&toast('⚠ Error: '+r.error.message);return;}
      setCant(1);
      cargar();
    });
  }

  function eliminar(id){
    db.from('consumos_mensajeros').delete().eq('id',id).then(function(r){
      if(r&&r.error){toast&&toast('⚠ Error: '+r.error.message);return;}
      cargar();
    });
  }

  var total=items.reduce(function(a,it){return a+(+it.monto||0);},0);

  // Resumen agrupado por producto (ej. "Almuerzo: $10.500", "Cafe: $2.400") -- Luis pidió ver
  // cuánto fue en cada tipo de consumo, no solo el detalle ítem por ítem que ya se mostraba abajo
  // (esa lista se deja igual). Se calcula sobre los mismos 'items' ya cargados, sin tocar nada
  // en Supabase.
  var resumenPorProducto=(function(){
    var mapa={};
    var orden=[];
    items.forEach(function(it){
      var nombreProd=it.producto||'(Sin producto)';
      if(!mapa[nombreProd]){mapa[nombreProd]={cantidad:0,monto:0};orden.push(nombreProd);}
      mapa[nombreProd].cantidad+=(+it.cantidad||0);
      mapa[nombreProd].monto+=(+it.monto||0);
    });
    return orden.map(function(nombreProd){return{producto:nombreProd,cantidad:mapa[nombreProd].cantidad,monto:mapa[nombreProd].monto};}).sort(function(a,b){return b.monto-a.monto;});
  })();

  return React.createElement('div',{style:{position:'fixed',top:0,left:0,right:0,bottom:0,background:'rgba(0,0,0,0.45)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999},onClick:onClose},
    React.createElement('div',{style:{background:'#fff',borderRadius:14,padding:20,width:420,maxWidth:'92vw',maxHeight:'85vh',overflowY:'auto'},onClick:function(e){e.stopPropagation();}},
      React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:4}},
        React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1,color:'var(--dark)'}},'🍽 Consumo Local'),
        React.createElement('button',{onClick:onClose,style:{border:'none',background:'none',fontSize:18,cursor:'pointer',color:'var(--text-soft)'}},'✕')
      ),
      React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)',marginBottom:14}},p.nombre.replace(/,\s*/g,' ')+' — Semana: '+semana),
      productosActivos.length===0?React.createElement('div',{style:{fontSize:12,color:'var(--danger)',marginBottom:10,background:'rgba(176,48,48,0.06)',padding:10,borderRadius:8}},'No hay productos activos en la pestaña "Productos". Agrega uno primero para poder registrar consumo.'):
      React.createElement('div',{style:{display:'flex',gap:8,marginBottom:14,alignItems:'flex-end'}},
        React.createElement('div',{style:{flex:1}},
          React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3}},'Producto'),
          React.createElement('select',{value:prodSel||'',onChange:function(e){setProdSel(+e.target.value);},style:{width:'100%',padding:'7px 8px',borderRadius:7,border:'1px solid var(--border)',fontSize:12,outline:'none'}},
            productosActivos.map(function(pr){return React.createElement('option',{key:pr.id,value:pr.id},pr.nombre+' — $'+Math.round(pr.precio).toLocaleString('es-CL'));})
          )
        ),
        React.createElement('div',{style:{width:64}},
          React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3}},'Cant.'),
          React.createElement('input',{type:'number',min:1,value:cant,onChange:function(e){setCant(e.target.value);},onFocus:function(e){e.target.select();},style:{width:'100%',padding:'7px 8px',borderRadius:7,border:'1px solid var(--border)',fontSize:12,outline:'none'}})
        ),
        React.createElement('button',{onClick:agregar,disabled:guardando,style:{padding:'8px 14px',borderRadius:7,border:'none',background:'var(--gold)',color:'#2b2e20',fontWeight:700,fontSize:12,cursor:guardando?'default':'pointer',opacity:guardando?0.6:1}},guardando?'...':'+ Agregar')
      ),
      !cargando&&resumenPorProducto.length>0&&React.createElement('div',{style:{display:'flex',flexWrap:'wrap',gap:6,marginBottom:10}},
        resumenPorProducto.map(function(r){return React.createElement('div',{key:r.producto,style:{display:'flex',alignItems:'center',gap:6,background:'rgba(176,48,48,0.06)',border:'1px solid rgba(176,48,48,0.18)',borderRadius:20,padding:'4px 10px',fontSize:11}},
          React.createElement('span',{style:{fontWeight:700,color:'var(--text)'}},r.producto),
          React.createElement('span',{style:{color:'var(--text-soft)'}},'× '+r.cantidad),
          React.createElement('span',{style:{fontFamily:'JetBrains Mono',fontWeight:700,color:'var(--danger)'}},'$'+Math.round(r.monto).toLocaleString('es-CL'))
        );})
      ),
      React.createElement('div',{style:{maxHeight:220,overflowY:'auto',border:'1px solid var(--border)',borderRadius:8}},
        cargando?React.createElement('div',{style:{padding:14,fontSize:12,color:'var(--text-soft)',textAlign:'center'}},'Cargando...'):
        items.length===0?React.createElement('div',{style:{padding:14,fontSize:12,color:'var(--text-soft)',textAlign:'center'}},'Sin consumos registrados esta semana.'):
        items.map(function(it){return React.createElement('div',{key:it.id,style:{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'8px 12px',borderBottom:'1px solid var(--border)',fontSize:12}},
          React.createElement('div',null,
            React.createElement('div',{style:{fontWeight:600}},it.producto+' × '+it.cantidad),
            React.createElement('div',{style:{fontSize:10,color:'var(--text-soft)'}},it.fecha)
          ),
          React.createElement('div',{style:{display:'flex',alignItems:'center',gap:8}},
            React.createElement('span',{style:{fontFamily:'JetBrains Mono',color:'var(--danger)',fontWeight:600}},'$'+Math.round(it.monto).toLocaleString('es-CL')),
            React.createElement('button',{onClick:function(){eliminar(it.id);},style:{border:'none',background:'rgba(176,48,48,0.1)',color:'#b03030',borderRadius:5,width:20,height:20,cursor:'pointer',fontSize:11}},'×')
          )
        );})
      ),
      React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:14,paddingTop:12,borderTop:'2px solid var(--border)'}},
        React.createElement('span',{style:{fontSize:12,fontWeight:700,color:'var(--text)'}},'TOTAL CONSUMO SEMANA'),
        React.createElement('span',{style:{fontFamily:'JetBrains Mono',fontSize:16,fontWeight:900,color:'var(--danger)'}},'$'+Math.round(total).toLocaleString('es-CL'))
      )
    )
  );
}

// Antes semanaActual() (adentro de PagosMensajeros) solo calculaba la semana de HOY -- si un
// consumo se registraba con una fecha de una semana distinta (backfill/corrección), había que
// etiquetarlo igual con la semana que estuviera activa en pantalla, lo que lo dejaba mezclado con
// la semana equivocada. Esta versión hace lo mismo pero para CUALQUIER fecha, así cada consumo
// backfillado queda agrupado en SU propia semana real (lunes a sábado), sin importar qué semana
// esté abierta en la pestaña de Pagos en ese momento.

// Catálogo de faltas del Reglamento Operativo (sección 7: Clasificación de Faltas, más los
// protocolos de bodega/entrega/cierre de jornada). La cantidad de envíos sugerida es un
// criterio de partida (editable en el momento de aplicar) -- el Reglamento solo fija montos
// en pesos para dos casos puntuales (protocolo de bodega: $1.000 fijo; entrega no cumplida el
// mismo día: costo de mensajero de emergencia, $2.500 por encomienda); para el resto, la
// gravedad Leve/Grave/Crítica que define el propio Reglamento (sección 7) es la que orienta
// el número de envíos sugerido aquí. Luis puede ajustar cualquier valor antes de aplicar.
// Se centralizó en window.__app.CATALOGO_FALTAS_REGLAMENTO (ver index.html) porque
// modules/operaciones.js también lo necesita (botón "Reportar" de Firmas en Vivo) -- una sola
// fuente de verdad para algo que afecta plata real de mensajeros.
var CATALOGO_FALTAS_REGLAMENTO=window.__app.CATALOGO_FALTAS_REGLAMENTO;

// Modal de descuentos/multas por falta operativa, por mensajero -- se abre desde el botón
// "🎯 Descuentos" de la tarjeta (carnet) de Pagos. Cada aplicación queda guardada dentro del
// propio objeto de pago (p.penalizaciones), que ya se respalda automáticamente en Supabase
// junto con el resto de "pagos" (mismo mecanismo que tarifa/adelanto/préstamo) -- no requiere
// tabla ni migración nueva. El monto se calcula una sola vez al aplicar (envíos × tarifa
// vigente de ese mensajero en ese momento), igual que Consumo Local.
function PenalizacionModal(props){
  var p=props.p, onClose=props.onClose, onAplicar=props.onAplicar, onEliminar=props.onEliminar, toast=props.toast;
  // Lista local -- igual que ConsumoModal: se inicializa una sola vez desde props.p.penalizaciones
  // y se actualiza al toque en aplicar()/eliminar(), en vez de leer directo de props.p (que queda
  // congelado en el objeto de pago que había cuando se abrió el modal y no se refresca solo).
  var _items=useState(function(){return props.p.penalizaciones||[];}),items=_items[0],setItems=_items[1];
  var _sel=useState(CATALOGO_FALTAS_REGLAMENTO[0].label),faltaSel=_sel[0],setFaltaSel=_sel[1];
  var _envios=useState(CATALOGO_FALTAS_REGLAMENTO[0].envios),envios=_envios[0],setEnvios=_envios[1];
  var _nota=useState(''),nota=_nota[0],setNota=_nota[1];

  function onChangeFalta(label){
    setFaltaSel(label);
    var item=CATALOGO_FALTAS_REGLAMENTO.find(function(f){return f.label===label;});
    setEnvios(item?item.envios:0);
  }

  function aplicar(){
    var e=+envios||0;
    if(e<=0){toast&&toast('⚠ Ingresa una cantidad de envíos mayor a 0');return;}
    var monto=Math.round(e*(+p.tarifa||0));
    var item={id:Date.now(),motivo:faltaSel,envios:e,monto:monto,nota:nota||'',fecha:fechaHoyCL()};
    setItems(function(prev){return prev.concat([item]);});
    onAplicar(item);
    setNota('');
    toast&&toast('✓ Descuento aplicado: -'+e+' envíos');
  }

  function eliminar(itemId){
    setItems(function(prev){return prev.filter(function(x){return x.id!==itemId;});});
    onEliminar(itemId);
  }

  var lista=items;
  var totalEnvios=lista.reduce(function(a,x){return a+(x.envios||0);},0);
  var totalMonto=lista.reduce(function(a,x){return a+(x.monto||0);},0);
  var grupos=['Leve','Grave','Crítica','Otro'];

  return React.createElement('div',{style:{position:'fixed',top:0,left:0,right:0,bottom:0,background:'rgba(0,0,0,0.45)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999},onClick:onClose},
    React.createElement('div',{style:{background:'#fff',borderRadius:14,padding:20,width:460,maxWidth:'92vw',maxHeight:'85vh',overflowY:'auto'},onClick:function(e){e.stopPropagation();}},
      React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:4}},
        React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1,color:'var(--dark)'}},'🎯 Descuentos por Falta'),
        React.createElement('button',{onClick:onClose,style:{border:'none',background:'none',fontSize:18,cursor:'pointer',color:'var(--text-soft)'}},'✕')
      ),
      React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)',marginBottom:14}},p.nombre.replace(/,\s*/g,' ')+' · Según Reglamento Operativo'),
      React.createElement('div',{style:{display:'flex',gap:8,marginBottom:10,alignItems:'flex-end',flexWrap:'wrap'}},
        React.createElement('div',{style:{flex:'2 1 220px'}},
          React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3}},'Tipo de falta'),
          React.createElement('select',{value:faltaSel,onChange:function(e){onChangeFalta(e.target.value);},style:{width:'100%',padding:'7px 8px',borderRadius:7,border:'1px solid var(--border)',fontSize:12,outline:'none'}},
            grupos.map(function(g){
              return React.createElement('optgroup',{key:g,label:g},
                CATALOGO_FALTAS_REGLAMENTO.filter(function(f){return f.grupo===g;}).map(function(f){
                  return React.createElement('option',{key:f.label,value:f.label},f.label+(f.envios>0?' (-'+f.envios+')':''));
                })
              );
            })
          )
        ),
        React.createElement('div',{style:{width:100}},
          React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3}},'Envíos'),
          React.createElement('input',{type:'number',min:0,value:envios,onChange:function(e){setEnvios(e.target.value);},style:{width:'100%',padding:'6px 8px',borderRadius:7,border:'1px solid var(--border)',fontSize:12,outline:'none',fontFamily:'JetBrains Mono'}})
        ),
        React.createElement('button',{onClick:aplicar,style:{padding:'8px 14px',borderRadius:8,border:'none',background:'var(--danger)',color:'#fff',fontWeight:700,fontSize:12,cursor:'pointer'}},'− Aplicar')
      ),
      React.createElement('input',{type:'text',placeholder:'Nota / detalle (opcional)...',value:nota,onChange:function(e){setNota(e.target.value);},
        style:{width:'100%',padding:'7px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:12,outline:'none',marginBottom:14,boxSizing:'border-box'}}),
      lista.length===0?React.createElement('div',{style:{textAlign:'center',padding:'16px 0',color:'var(--text-soft)',fontSize:13}},'Sin descuentos aplicados esta semana.'):
        React.createElement('div',{style:{border:'1px solid var(--border)',borderRadius:8,marginBottom:12,overflow:'hidden'}},
          lista.map(function(x,i){
            return React.createElement('div',{key:x.id,style:{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'8px 12px',background:i%2===0?'#fff':'var(--cream)',borderBottom:'1px solid var(--border)',gap:8}},
              React.createElement('div',{style:{flex:1,minWidth:0}},
                React.createElement('div',{style:{fontSize:12,fontWeight:600,display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}},
                  x.motivo,
                  // Si la multa vino de "⚠ Reportar" en Firmas en Vivo (Operaciones), queda
                  // enlazada al código concreto del envío que la originó -- Luis: "si tengo un
                  // reporte o multa deberia de estar enlazado". Los descuentos aplicados a mano
                  // acá (sin pasar por Firmas en Vivo) no tienen código y no muestran el badge.
                  x.codigo?React.createElement('span',{style:{fontFamily:'JetBrains Mono',fontSize:10,fontWeight:700,color:'#a87d2a',background:'rgba(200,168,75,0.14)',padding:'1px 6px',borderRadius:4}},x.codigo):null
                ),
                x.nota?React.createElement('div',{style:{fontSize:11,color:'var(--text-soft)'}},x.nota):null,
                React.createElement('div',{style:{fontSize:10,color:'var(--text-soft)'}},x.fecha)
              ),
              React.createElement('span',{style:{fontFamily:'JetBrains Mono',fontWeight:700,color:'var(--danger)',whiteSpace:'nowrap'}},'-'+x.envios+' ($'+Math.round(x.monto).toLocaleString('es-CL')+')'),
              React.createElement('button',{onClick:function(){eliminar(x.id);},style:{padding:'2px 7px',borderRadius:4,border:'none',background:'rgba(176,48,48,0.1)',color:'#b03030',cursor:'pointer'}},'x')
            );
          })
        ),
      React.createElement('div',{style:{display:'flex',justifyContent:'space-between',padding:'10px 12px',background:'rgba(176,48,48,0.08)',fontWeight:700,borderRadius:8,marginBottom:14}},
        React.createElement('span',null,'TOTAL PENALIZADO'),
        React.createElement('span',{style:{fontFamily:'JetBrains Mono',color:'var(--danger)'}},'-'+totalEnvios+' envíos ($'+Math.round(totalMonto).toLocaleString('es-CL')+')')
      ),
      React.createElement('div',{style:{display:'flex',justifyContent:'flex-end'}},React.createElement('button',{onClick:onClose,style:{padding:'8px 16px',borderRadius:8,border:'1px solid var(--border)',background:'var(--cream)',color:'var(--text-main)',fontSize:12,cursor:'pointer'}},'Cerrar'))
    )
  );
}

function calcularSemanaDeFecha(fechaStr){
  var d=new Date(fechaStr+'T12:00:00');
  var lunes=new Date(d);
  lunes.setDate(d.getDate()-((d.getDay()+6)%7));
  var sabado=new Date(lunes);
  sabado.setDate(lunes.getDate()+6);
  var fmt=function(x){return x.toLocaleDateString('es-CL',{day:'2-digit',month:'2-digit',year:'numeric'});};
  return fmt(lunes)+' al '+fmt(sabado);
}

// Normaliza un nombre de mensajero para poder compararlo/matchearlo sin que importen comas,
// espacios dobles ni mayúsculas/minúsculas -- antes vivía SOLO dentro de ConsumoDiario, se subió
// acá arriba porque aplicarMultaExterna (más abajo) también la necesita para encontrar el pago
// correcto dentro del blob de la semana.
function normNombreConsumo(n){return(n||'').toUpperCase().replace(/,\s*/g,' ').replace(/\s+/g,' ').trim();}

// Aplica una multa/descuento a un mensajero DESDE OTRO MÓDULO (hoy: modules/operaciones.js,
// botón "Reportar" de Firmas en Vivo) -- hace exactamente lo mismo que aplicar()/onAplicar en
// PenalizacionModal (mismo cálculo de monto, mismo formato de item), pero en vez de operar
// sobre el estado local `pagos` de esta pantalla, lee y escribe directo la fila de
// pagos_mensajeros_semanales de la semana correspondiente -- por eso hace su propio
// select-modify-update (lectura fresca justo antes de escribir) y toca SOLO el arreglo
// `penalizaciones` del mensajero encontrado, sin tocar nada más de esa fila ni de los demás
// mensajeros (es plata real de nómina, no hay margen para pisar datos a ciegas).
// `codigo` (el envío que originó el reporte desde Firmas en Vivo) queda guardado en el item --
// Luis pidió que la multa quede ENLAZADA al paquete concreto y se vea en el carnet de pago del
// mensajero, no solo como un monto suelto.
// Devuelve {ok:true,monto,item} o {ok:false,motivo:'sin_semana'|'sin_mensajero'|'error',mensaje?}.
async function aplicarMultaExterna(nombreMensajero,motivo,envios,nota,fecha,codigo){
  try{
    var semana=calcularSemanaDeFecha(fecha);
    var r=await db.from('pagos_mensajeros_semanales').select('data').eq('semana',semana).maybeSingle();
    if(r.error)return{ok:false,motivo:'error',mensaje:r.error.message};
    if(!r.data||!r.data.data||!Array.isArray(r.data.data.pagos))return{ok:false,motivo:'sin_semana'};
    var blob=r.data.data;
    var nombreNorm=normNombreConsumo(nombreMensajero);
    var idx=blob.pagos.findIndex(function(p){return normNombreConsumo(p.nombre)===nombreNorm;});
    if(idx===-1)return{ok:false,motivo:'sin_mensajero'};
    var pago=blob.pagos[idx];
    var env=+envios||0;
    var monto=Math.round(env*(+pago.tarifa||0));
    var item={id:Date.now(),motivo:motivo,envios:env,monto:monto,nota:nota||'',fecha:fecha,origen:'firmas_vivo',codigo:codigo||null};
    var nuevoPago=Object.assign({},pago,{penalizaciones:(pago.penalizaciones||[]).concat([item])});
    var nuevosPagos=blob.pagos.slice();
    nuevosPagos[idx]=nuevoPago;
    var nuevoBlob=Object.assign({},blob,{pagos:nuevosPagos});
    var w=await db.from('pagos_mensajeros_semanales').update({data:nuevoBlob,updated_at:new Date().toISOString()}).eq('semana',semana);
    if(w.error)return{ok:false,motivo:'error',mensaje:w.error.message};
    return{ok:true,monto:monto,item:item};
  }catch(e){
    return{ok:false,motivo:'error',mensaje:e&&e.message?e.message:'desconocido'};
  }
}
window.__app.aplicarMultaExterna=aplicarMultaExterna;

// Pantalla de carga rápida de consumo, día a día, para TODOS los mensajeros a la vez -- pensada
// para que quien anota los consumos (colaciones, bebidas, etc.) no tenga que entrar mensajero por
// mensajero desde la tabla de Pagos: acá aparecen todos en una lista (como la Planilla de
// Retiros), cada uno con su propio selector de producto y cantidad. Cada "+ Agregar" hace el
// mismo insert inmediato a consumos_mensajeros que el modal individual (ConsumoModal) -- no es un
// borrador local: queda guardado con la fecha real apenas se aprieta el botón. El total de la
// columna derecha se lee directo de `pagos` (que a su vez se mantiene sincronizado en tiempo real
// contra consumos_mensajeros por sincronizarConsumoDesdeDB en PagosMensajeros), así que apenas se
// agrega algo acá, ese mismo total ya se ve actualizado en la tabla de Pagos sin recargar nada.
//
// Luis pidió dos cosas más: (1) poder ingresar un consumo en CUALQUIER fecha (no solo hoy), para
// poder corregir si se les olvidó anotar algo un día anterior; y (2) poder VER el consumo filtrado
// por un día puntual o un rango de fechas, no solo el acumulado de "esta semana". Por eso ahora
// hay un selector FECHA en el formulario de carga (antes se guardaba siempre con fechaHoyCL()), y
// un selector "Ver por" con tres modos: Esta semana (el comportamiento de siempre, en vivo desde
// `pagos`), Un día, y Rango de fechas -- estos dos últimos hacen su PROPIA consulta directa a
// consumos_mensajeros filtrando por `fecha` (independiente de `semana` y de sincronizarConsumoDesdeDB,
// que solo sigue la semana activa de la pestaña Pagos), agrupan por mensajero, y permiten ver el
// detalle día por día de cada ítem con opción de eliminarlo.
function ConsumoDiario(props){
  var mensajeros=props.mensajeros||[],pagos=props.pagos||[],productosLocal=props.productosLocal,semana=props.semana,toast=props.toast,onAbrirDetalle=props.onAbrirDetalle,onConsumoGuardado=props.onConsumoGuardado;
  var productosActivos=(productosLocal||[]).filter(function(x){return x.activo!==false;});
  // Antes esto listaba TODOS los mensajeros activos como filas fijas -- con equipos grandes la
  // lista queda eterna para encontrar a uno solo. Ahora la carga es al revés: arriba hay un
  // único selector (mensajero + producto + cantidad) para agregar rápido, y abajo solo aparecen
  // los que YA tienen algún consumo cargado esta semana -- la lista larga desaparece y solo
  // "los que consuman" quedan visibles, creciendo de a uno a medida que se van agregando.
  var _selMensajero=useState(''),selMensajero=_selMensajero[0],setSelMensajero=_selMensajero[1];
  var _selProd=useState(productosActivos.length>0?productosActivos[0].id:null),selProd=_selProd[0],setSelProd=_selProd[1];
  var _cant=useState(1),cant=_cant[0],setCant=_cant[1];
  var _fechaSel=useState(fechaHoyCL()),fechaSel=_fechaSel[0],setFechaSel=_fechaSel[1];
  var _guardando=useState(false),guardando=_guardando[0],setGuardando=_guardando[1];
  var _busqueda=useState(''),busqueda=_busqueda[0],setBusqueda=_busqueda[1];

  // ── "Ver por": Esta semana (en vivo, comportamiento de siempre) / Un día / Rango de fechas ──
  var _modoVer=useState('semana'),modoVer=_modoVer[0],setModoVer=_modoVer[1];
  var _verFecha=useState(fechaHoyCL()),verFecha=_verFecha[0],setVerFecha=_verFecha[1];
  var _verDesde=useState(fechaHoyCL()),verDesde=_verDesde[0],setVerDesde=_verDesde[1];
  var _verHasta=useState(fechaHoyCL()),verHasta=_verHasta[0],setVerHasta=_verHasta[1];
  var _consumoRango=useState([]),consumoRango=_consumoRango[0],setConsumoRango=_consumoRango[1];
  var _cargandoRango=useState(false),cargandoRango=_cargandoRango[0],setCargandoRango=_cargandoRango[1];
  var _detalleNombre=useState(null),detalleNombre=_detalleNombre[0],setDetalleNombre=_detalleNombre[1];
  // normNombreConsumo ahora vive arriba, a nivel de módulo (la necesita también aplicarMultaExterna).

  var activos=mensajeros.filter(function(m){return m.activo!==false&&m.activo!=='paused'&&m.nombre&&m.nombre.trim();});
  var activosOrdenados=activos.slice().sort(function(a,b){return a.nombre.localeCompare(b.nombre,'es');});

  function consumoDe(nombre){
    var nombreNorm=normNombreConsumo(nombre);
    var pago=pagos.find(function(p){return normNombreConsumo(p.nombre)===nombreNorm;});
    return pago?(pago.consumo||0):0;
  }

  function cargarConsumoRango(desde,hasta){
    setCargandoRango(true);
    db.from('consumos_mensajeros').select('*').gte('fecha',desde).lte('fecha',hasta).order('fecha',{ascending:true}).then(function(r){
      setCargandoRango(false);
      if(r&&r.error){toast&&toast('⚠ Error: '+r.error.message);setConsumoRango([]);return;}
      setConsumoRango((r&&r.data)||[]);
    });
  }

  useEffect(function(){
    if(modoVer==='dia')cargarConsumoRango(verFecha,verFecha);
    else if(modoVer==='rango')cargarConsumoRango(verDesde,verHasta);
  },[modoVer,verFecha,verDesde,verHasta]);

  function agregar(){
    if(!selMensajero){toast&&toast('⚠ Selecciona un mensajero');return;}
    var prod=productosActivos.find(function(x){return x.id===selProd;});
    if(!prod){toast&&toast('⚠ Selecciona un producto');return;}
    var cantidad=+cant||1;
    var monto=cantidad*(prod.precio||0);
    var nombreNorm=normNombreConsumo(selMensajero);
    var fechaFinal=fechaSel||fechaHoyCL();
    var semanaFinal=calcularSemanaDeFecha(fechaFinal);
    setGuardando(true);
    db.from('consumos_mensajeros').insert({
      semana:semanaFinal,fecha:fechaFinal,mensajero_nombre:nombreNorm,
      producto:prod.nombre,cantidad:cantidad,precio_unitario:prod.precio||0,monto:monto
    }).then(function(r){
      setGuardando(false);
      if(r&&r.error){toast&&toast('⚠ Error: '+r.error.message);return;}
      setCant(1);
      toast&&toast('✓ '+prod.nombre+' agregado a '+selMensajero.split(',')[0].split(' ')[0]+(fechaFinal!==fechaHoyCL()?' ('+fechaFinal+')':''));
      // El mensajero elegido se mantiene seleccionado a propósito -- así, si compró varias
      // cosas distintas, se pueden ir agregando una tras otra sin tener que volver a buscarlo.
      // Si la fecha cargada cae dentro del día/rango que se está viendo ahora mismo, refresca
      // esa vista para que el ítem recién agregado aparezca al toque, sin recargar la página.
      if(modoVer==='dia'&&fechaFinal===verFecha)cargarConsumoRango(verFecha,verFecha);
      else if(modoVer==='rango'&&fechaFinal>=verDesde&&fechaFinal<=verHasta)cargarConsumoRango(verDesde,verHasta);
      // Antes esto dependía SOLO de Supabase Realtime para que la columna "Consumo" de la
      // pestaña Pagos se actualizara sola -- pero la tabla consumos_mensajeros no estaba
      // suscrita a la publicación de Realtime, así que ese aviso nunca llegaba y el monto se
      // quedaba pegado en el valor viejo hasta que alguien recargaba toda la página entera
      // (aunque el dato ya estaba bien guardado en la base). Ahora, además de Realtime (ya
      // habilitado), se refresca de una vez aquí mismo apenas se guarda -- así no depende de
      // que esa suscripción esté funcionando para verse reflejado.
      onConsumoGuardado&&onConsumoGuardado();
    });
  }

  function eliminarItemRango(id){
    db.from('consumos_mensajeros').delete().eq('id',id).then(function(r){
      if(r&&r.error){toast&&toast('⚠ Error: '+r.error.message);return;}
      if(modoVer==='dia')cargarConsumoRango(verFecha,verFecha);
      else if(modoVer==='rango')cargarConsumoRango(verDesde,verHasta);
    });
  }

  // Solo los que YA tienen consumo cargado esta semana -- la lista corta que pidió Luis.
  var conConsumo=activosOrdenados.filter(function(m){return consumoDe(m.nombre)>0;});
  if(busqueda.trim()){
    var q=busqueda.trim().toUpperCase();
    conConsumo=conConsumo.filter(function(m){return m.nombre.toUpperCase().includes(q);});
  }

  // ── Totales por mensajero para los modos Un día / Rango (independiente de `pagos`) ──
  var totalesRangoPorNombre={};
  consumoRango.forEach(function(it){
    var k=normNombreConsumo(it.mensajero_nombre);
    totalesRangoPorNombre[k]=(totalesRangoPorNombre[k]||0)+(+it.monto||0);
  });
  var nombresRango=Object.keys(totalesRangoPorNombre).sort(function(a,b){return a.localeCompare(b,'es');});
  if(busqueda.trim()){
    var q2=busqueda.trim().toUpperCase();
    nombresRango=nombresRango.filter(function(n){return n.includes(q2);});
  }

  var detalleItems=detalleNombre?consumoRango.filter(function(it){return normNombreConsumo(it.mensajero_nombre)===detalleNombre;}).sort(function(a,b){return (a.fecha||'').localeCompare(b.fecha||'');}):[];
  var detalleTotal=detalleItems.reduce(function(a,it){return a+(+it.monto||0);},0);

  var etiquetaPeriodo=modoVer==='semana'?('Semana: '+semana):modoVer==='dia'?('Día: '+verFecha):('Rango: '+verDesde+' al '+verHasta);
  var etiquetaLista=modoVer==='semana'?'esta semana':modoVer==='dia'?'este día':'este rango';

  return React.createElement('div',null,
    React.createElement('div',{className:'section-head'},
      React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:14,letterSpacing:1.5,color:'var(--dark)'}},'Consumo Diario — ',etiquetaPeriodo)
    ),
    productosActivos.length===0
      ?React.createElement('div',{className:'info-banner'},'⚠ No hay productos activos en la pestaña "Productos". Agrega uno primero para poder registrar consumo.')
      :React.createElement(React.Fragment,null,
        // ── Selector para agregar (con fecha elegible, para poder corregir días anteriores) ──
        React.createElement('div',{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'flex-end',background:'#fff',border:'1px solid var(--border)',borderTop:'3px solid var(--gold)',borderRadius:10,padding:16,marginBottom:20}},
          React.createElement('div',{style:{flex:'2 1 240px',minWidth:200}},
            React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3,letterSpacing:1}},'MENSAJERO'),
            React.createElement('select',{value:selMensajero,onChange:function(e){setSelMensajero(e.target.value);},style:{width:'100%',padding:'9px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:13,outline:'none',fontWeight:600}},
              React.createElement('option',{value:''},'Selecciona un mensajero...'),
              activosOrdenados.map(function(m){return React.createElement('option',{key:m.nombre,value:m.nombre},m.nombre.replace(/,\s*/g,' '));})
            )
          ),
          React.createElement('div',{style:{flex:'2 1 220px',minWidth:180}},
            React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3,letterSpacing:1}},'PRODUCTO'),
            React.createElement('select',{value:selProd||'',onChange:function(e){setSelProd(+e.target.value);},style:{width:'100%',padding:'9px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:13,outline:'none'}},
              productosActivos.map(function(pr){return React.createElement('option',{key:pr.id,value:pr.id},pr.nombre+' — $'+Math.round(pr.precio).toLocaleString('es-CL'));})
            )
          ),
          React.createElement('div',{style:{width:70}},
            React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3,letterSpacing:1}},'CANT.'),
            React.createElement('input',{type:'number',min:1,value:cant,onChange:function(e){setCant(e.target.value);},onFocus:function(e){e.target.select();},style:{width:'100%',padding:'9px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:13,textAlign:'center',outline:'none'}})
          ),
          React.createElement('div',{style:{width:150}},
            React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3,letterSpacing:1}},'FECHA'),
            React.createElement('input',{type:'date',value:fechaSel,max:fechaHoyCL(),onChange:function(e){setFechaSel(e.target.value);},style:{width:'100%',padding:'9px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:13,outline:'none'}})
          ),
          React.createElement('button',{onClick:agregar,disabled:guardando,style:{padding:'10px 20px',borderRadius:7,border:'none',background:'var(--gold)',color:'#2b2e20',fontWeight:700,fontSize:13,cursor:guardando?'default':'pointer',opacity:guardando?0.6:1}},guardando?'Guardando...':'+ Agregar')
        ),
        fechaSel!==fechaHoyCL()?React.createElement('div',{style:{fontSize:11,color:'var(--gold)',background:'rgba(199,168,88,0.12)',padding:'6px 10px',borderRadius:7,marginTop:-12,marginBottom:16,fontWeight:600}},'📅 Vas a registrar este consumo con fecha ',fechaSel,' (no hoy) — quedará en la semana que le corresponda a esa fecha.'):null,
        // ── Selector "Ver por": Esta semana / Un día / Rango de fechas ──────
        React.createElement('div',{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'flex-end',marginBottom:14}},
          React.createElement('div',{style:{display:'flex',gap:4}},
            [['semana','Esta semana'],['dia','Un día'],['rango','Rango de fechas']].map(function(opt){
              return React.createElement('button',{key:opt[0],onClick:function(){setModoVer(opt[0]);},style:{padding:'7px 12px',borderRadius:20,border:'1px solid '+(modoVer===opt[0]?'var(--gold)':'var(--border)'),background:modoVer===opt[0]?'var(--gold)':'#fff',color:modoVer===opt[0]?'#2b2e20':'var(--text-soft)',fontWeight:700,fontSize:11,cursor:'pointer'}},opt[1]);
            })
          ),
          modoVer==='dia'?React.createElement('div',null,
            React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3,letterSpacing:1}},'DÍA'),
            React.createElement('input',{type:'date',value:verFecha,max:fechaHoyCL(),onChange:function(e){setVerFecha(e.target.value);},style:{padding:'7px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:12,outline:'none'}})
          ):null,
          modoVer==='rango'?React.createElement(React.Fragment,null,
            React.createElement('div',null,
              React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3,letterSpacing:1}},'DESDE'),
              React.createElement('input',{type:'date',value:verDesde,max:verHasta,onChange:function(e){setVerDesde(e.target.value);},style:{padding:'7px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:12,outline:'none'}})
            ),
            React.createElement('div',null,
              React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3,letterSpacing:1}},'HASTA'),
              React.createElement('input',{type:'date',value:verHasta,min:verDesde,max:fechaHoyCL(),onChange:function(e){setVerHasta(e.target.value);},style:{padding:'7px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:12,outline:'none'}})
            )
          ):null
        ),
        // ── Lista: quienes tienen consumo en el período elegido ─────────────
        React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10,flexWrap:'wrap',gap:8}},
          React.createElement('div',{style:{fontSize:12,fontWeight:700,color:'var(--text)',letterSpacing:0.5}},'Consumo registrado ',etiquetaLista),
          React.createElement('input',{type:'text',placeholder:'🔍 Buscar...',value:busqueda,onChange:function(e){setBusqueda(e.target.value);},style:{padding:'7px 10px',borderRadius:8,border:'1px solid var(--border)',fontSize:12,outline:'none',minWidth:180}})
        ),
        modoVer==='semana'?(
          conConsumo.length===0
            ?React.createElement('div',{className:'info-banner'},'Aún no hay consumo registrado esta semana. Usa el selector de arriba para agregar el primero.')
            :React.createElement('div',{className:'table-wrap'},
              React.createElement('table',null,
                React.createElement('thead',null,React.createElement('tr',null,
                  React.createElement('th',null,'Mensajero'),
                  React.createElement('th',{style:{width:150,textAlign:'right'}},'Consumo Semana')
                )),
                React.createElement('tbody',null,
                  conConsumo.map(function(m){
                    return React.createElement('tr',{key:m.nombre},
                      React.createElement('td',{style:{fontWeight:700,whiteSpace:'nowrap'}},m.nombre.replace(/,\s*/g,' ')),
                      React.createElement('td',{className:'mono',style:{textAlign:'right',color:'var(--danger)',fontWeight:700,cursor:'pointer'},onClick:function(){onAbrirDetalle&&onAbrirDetalle(m);},title:'Clic para ver el detalle de la semana o eliminar un ítem'},'$',Math.round(consumoDe(m.nombre)).toLocaleString('es-CL'))
                    );
                  })
                )
              )
            )
        ):(
          cargandoRango
            ?React.createElement('div',{className:'info-banner'},'Cargando...')
            :nombresRango.length===0
              ?React.createElement('div',{className:'info-banner'},'No hay consumo registrado en '+etiquetaLista+'.')
              :React.createElement('div',{className:'table-wrap'},
                React.createElement('table',null,
                  React.createElement('thead',null,React.createElement('tr',null,
                    React.createElement('th',null,'Mensajero'),
                    React.createElement('th',{style:{width:150,textAlign:'right'}},'Consumo del período')
                  )),
                  React.createElement('tbody',null,
                    nombresRango.map(function(n){
                      return React.createElement('tr',{key:n},
                        React.createElement('td',{style:{fontWeight:700,whiteSpace:'nowrap'}},n.replace(/,\s*/g,' ')),
                        React.createElement('td',{className:'mono',style:{textAlign:'right',color:'var(--danger)',fontWeight:700,cursor:'pointer'},onClick:function(){setDetalleNombre(n);},title:'Clic para ver el detalle día por día o eliminar un ítem'},'$',Math.round(totalesRangoPorNombre[n]).toLocaleString('es-CL'))
                      );
                    })
                  )
                )
              )
        ),
        // ── Detalle día por día del período elegido, con opción de eliminar ítems ──
        detalleNombre?React.createElement('div',{style:{position:'fixed',top:0,left:0,right:0,bottom:0,background:'rgba(0,0,0,0.45)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999},onClick:function(){setDetalleNombre(null);}},
          React.createElement('div',{style:{background:'#fff',borderRadius:14,padding:20,width:420,maxWidth:'92vw',maxHeight:'85vh',overflowY:'auto'},onClick:function(e){e.stopPropagation();}},
            React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:4}},
              React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1,color:'var(--dark)'}},'🍽 Detalle de Consumo'),
              React.createElement('button',{onClick:function(){setDetalleNombre(null);},style:{border:'none',background:'none',fontSize:18,cursor:'pointer',color:'var(--text-soft)'}},'✕')
            ),
            React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)',marginBottom:14}},detalleNombre.replace(/,\s*/g,' ')+' — '+etiquetaPeriodo),
            React.createElement('div',{style:{maxHeight:280,overflowY:'auto',border:'1px solid var(--border)',borderRadius:8}},
              detalleItems.length===0?React.createElement('div',{style:{padding:14,fontSize:12,color:'var(--text-soft)',textAlign:'center'}},'Sin ítems en este período.'):
              detalleItems.map(function(it){return React.createElement('div',{key:it.id,style:{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'8px 12px',borderBottom:'1px solid var(--border)',fontSize:12}},
                React.createElement('div',null,
                  React.createElement('div',{style:{fontWeight:600}},it.producto+' × '+it.cantidad),
                  React.createElement('div',{style:{fontSize:10,color:'var(--text-soft)'}},it.fecha)
                ),
                React.createElement('div',{style:{display:'flex',alignItems:'center',gap:8}},
                  React.createElement('span',{style:{fontFamily:'JetBrains Mono',color:'var(--danger)',fontWeight:600}},'$'+Math.round(it.monto).toLocaleString('es-CL')),
                  React.createElement('button',{onClick:function(){eliminarItemRango(it.id);},style:{border:'none',background:'rgba(176,48,48,0.1)',color:'#b03030',borderRadius:5,width:20,height:20,cursor:'pointer',fontSize:11}},'×')
                )
              );})
            ),
            React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:14,paddingTop:12,borderTop:'2px solid var(--border)'}},
              React.createElement('span',{style:{fontSize:12,fontWeight:700,color:'var(--text)'}},'TOTAL'),
              React.createElement('span',{style:{fontFamily:'JetBrains Mono',fontSize:16,fontWeight:900,color:'var(--danger)'}},'$'+Math.round(detalleTotal).toLocaleString('es-CL'))
            )
          )
        ):null
      )
  );
}

// Pago por efectividad de entrega: además del pago normal (tarifa x envío), el admin puede
// activar (por separado) un BONO fijo para el mensajero que llegue a una efectividad mínima
// esa semana, y/o un DESCUENTO fijo para el que quede por debajo de otro % (más bajo, dejando
// una zona neutra entre los dos donde no pasa nada). La efectividad es entregados/asignados,
// mismo criterio 'en_bodega' excluido que usa el calendario "Mis Entregas" del mensajero. Se
// guarda en la tabla genérica 'configuracion' (clave 'criterio_pago_efectividad'), igual que
// 'motivos_reprogramacion' en Gestión de Envíos -- no crea tabla nueva. El bono se SUMA y el
// descuento se RESTA del Total a Pagar (igual que "Extra" y "Consumo" respectivamente), sin
// tocar ningún otro cálculo existente (tarifa, IVA, consumo, adelanto, préstamo, siniestro
// siguen exactamente igual que antes de esta función).
// Tasa de Gestión (Fase 4, decisión de Luis): el DESCUENTO día-por-día ya no cuenta como "no
// entregado" un paquete que terminó Reprogramado con evidencia geo-verificada (foto+GPS, ver
// Fase 1) -- eso demuestra que el mensajero SÍ visitó el punto, así que penalizarlo sería el
// mismo error que ya se corrigió en Efectividad/Analítica. El BONO no cambia: sigue exigiendo
// entrega real (efectividad pura), a propósito -- Luis decidió que el premio, a diferencia del
// castigo, debe seguir midiendo entregas efectivas. Ver calcularEnviosSemana más abajo
// (gestionVerifCodigos) para el detalle de cómo se excluye.
function CriterioEfectividadModal(props){
  var criterio=props.criterio, onGuardar=props.onGuardar, onClose=props.onClose;
  var _bonAct=useState(!!criterio.bonoActivo),bonoActivo=_bonAct[0],setBonoActivo=_bonAct[1];
  var _umbBon=useState(criterio.umbralBonoPct!=null?criterio.umbralBonoPct:90),umbralBono=_umbBon[0],setUmbralBono=_umbBon[1];
  var _bon=useState(criterio.bono||0),bono=_bon[0],setBono=_bon[1];
  var _descAct=useState(!!criterio.descuentoActivo),descuentoActivo=_descAct[0],setDescuentoActivo=_descAct[1];
  var _umbDesc=useState(criterio.umbralDescuentoPct!=null?criterio.umbralDescuentoPct:70),umbralDescuento=_umbDesc[0],setUmbralDescuento=_umbDesc[1];
  var _desc=useState(criterio.descuento||0),descuento=_desc[0],setDescuento=_desc[1];

  function guardar(){
    onGuardar({
      bonoActivo:bonoActivo,umbralBonoPct:+umbralBono||0,bono:+bono||0,
      descuentoActivo:descuentoActivo,umbralDescuentoPct:+umbralDescuento||0,descuento:+descuento||0
    });
    onClose();
  }

  return React.createElement('div',{style:{position:'fixed',top:0,left:0,right:0,bottom:0,background:'rgba(0,0,0,0.45)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999},onClick:onClose},
    React.createElement('div',{style:{background:'#fff',borderRadius:14,padding:22,width:440,maxWidth:'92vw',maxHeight:'85vh',overflowY:'auto'},onClick:function(e){e.stopPropagation();}},
      React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}},
        React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1,color:'var(--dark)'}},'🎯 Pago por Efectividad'),
        React.createElement('button',{onClick:onClose,style:{border:'none',background:'none',fontSize:18,cursor:'pointer',color:'var(--text-soft)'}},'✕')
      ),
      React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)',marginBottom:16,lineHeight:1.4}},'El bono se evalúa con la efectividad de TODA la semana (entregados / asignados, sin contar paquetes que aún no salieron a ruta). El descuento se evalúa DÍA POR DÍA: cada día que la efectividad de ese día quede bajo el mínimo, se descuenta el monto configurado por CADA paquete que ese día quedó sin entregar. Ninguno de los dos reemplaza el pago normal por tarifa -- el bono se suma y el descuento se resta del Total a Pagar, igual que "Extra" y "Consumo".'),

      React.createElement('div',{style:{border:'1px solid var(--gold-border)',borderRadius:10,padding:'12px 14px',marginBottom:14,background:'rgba(200,168,75,0.06)'}},
        React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:12}},
          React.createElement('input',{type:'checkbox',checked:bonoActivo,onChange:function(e){setBonoActivo(e.target.checked);},style:{width:16,height:16,cursor:'pointer'}}),
          React.createElement('label',{style:{fontSize:13,fontWeight:700,color:'var(--dark)',cursor:'pointer'},onClick:function(){setBonoActivo(function(v){return !v;});}},'🏆 Bono por buena efectividad')
        ),
        React.createElement('div',{style:{display:'flex',gap:10}},
          React.createElement('div',{style:{flex:1}},
            React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3}},'Efectividad mínima (%)'),
            React.createElement('input',{type:'number',min:0,max:100,value:umbralBono,onChange:function(e){setUmbralBono(e.target.value);},onFocus:function(e){e.target.select();},style:{width:'100%',padding:'8px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:13,outline:'none'}})
          ),
          React.createElement('div',{style:{flex:1}},
            React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3}},'Bono ($)'),
            React.createElement('input',{type:'number',min:0,value:bono,onChange:function(e){setBono(e.target.value);},onFocus:function(e){e.target.select();},style:{width:'100%',padding:'8px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:13,outline:'none'}})
          )
        ),
        React.createElement('div',{style:{fontSize:10,color:'var(--text-soft)',marginTop:6}},'Se paga si la efectividad llega o supera este %.')
      ),

      React.createElement('div',{style:{border:'1px solid rgba(176,48,48,0.3)',borderRadius:10,padding:'12px 14px',marginBottom:8,background:'rgba(176,48,48,0.05)'}},
        React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:12}},
          React.createElement('input',{type:'checkbox',checked:descuentoActivo,onChange:function(e){setDescuentoActivo(e.target.checked);},style:{width:16,height:16,cursor:'pointer'}}),
          React.createElement('label',{style:{fontSize:13,fontWeight:700,color:'var(--dark)',cursor:'pointer'},onClick:function(){setDescuentoActivo(function(v){return !v;});}},'⚠ Descuento por incumplir efectividad')
        ),
        React.createElement('div',{style:{display:'flex',gap:10}},
          React.createElement('div',{style:{flex:1}},
            React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3}},'Efectividad máxima antes de descontar (%)'),
            React.createElement('input',{type:'number',min:0,max:100,value:umbralDescuento,onChange:function(e){setUmbralDescuento(e.target.value);},onFocus:function(e){e.target.select();},style:{width:'100%',padding:'8px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:13,outline:'none'}})
          ),
          React.createElement('div',{style:{flex:1}},
            React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',display:'block',marginBottom:3}},'Descuento ($)'),
            React.createElement('input',{type:'number',min:0,value:descuento,onChange:function(e){setDescuento(e.target.value);},onFocus:function(e){e.target.select();},style:{width:'100%',padding:'8px 10px',borderRadius:7,border:'1px solid var(--border)',fontSize:13,outline:'none'}})
          )
        ),
        React.createElement('div',{style:{fontSize:10,color:'var(--text-soft)',marginTop:6}},'Por cada día que la efectividad de ESE día quede por debajo de este %, se descuenta este monto MULTIPLICADO por los paquetes que ese día quedaron sin entregar (no un monto único por semana).'),
        React.createElement('div',{style:{fontSize:10,color:'var(--text-soft)',marginTop:6,padding:'6px 8px',background:'rgba(200,168,75,0.08)',borderRadius:6,borderLeft:'3px solid var(--gold)'}},'Un paquete Reprogramado con foto y GPS verificado (el mensajero sí visitó el punto) nunca cuenta como "sin entregar" para este descuento -- aunque no se haya podido entregar, no es una ausencia real.'),
        (+umbralDescuento>=+umbralBono)&&React.createElement('div',{style:{fontSize:10,color:'var(--danger)',marginTop:4,fontWeight:700}},'⚠ El % del descuento debería ser menor que el % del bono, para dejar una zona neutra entre los dos.')
      ),

      React.createElement('div',{style:{fontSize:11,color:'var(--text-soft)',marginBottom:4}},'Al guardar, "Calcular Envíos Semana" vuelve a correr para aplicar los cambios a la semana actual.'),
      React.createElement('div',{style:{display:'flex',justifyContent:'flex-end',gap:8,marginTop:14}},
        React.createElement('button',{onClick:onClose,className:'btn-secondary'},'Cancelar'),
        React.createElement('button',{onClick:guardar,className:'btn-futurista btn-f-gold'},'Guardar')
      )
    )
  );
}

// Vista "carnet" por mensajero -- mismos datos y acciones que la tabla de Pagos (Tarifa,
// Extra, Adelanto y Préstamo editables; Consumo y Saldo Pendiente abren sus modales; Estado
// se puede marcar PAGADO/PENDIENTE), pero en formato de tarjeta individual con el mismo
// lenguaje visual que las tarjetas KPI del dashboard (.stat-card). El botón "🎯 Descuentos"
// queda visible pero deshabilitado a propósito -- se habilita cuando estén cargadas las
// reglas de descuento del nuevo reglamento operativo (pendiente de definir con Luis).
function PagosTarjetas(props){
  var pagos=props.pagos, montoPago=props.montoPago, updatePago=props.updatePago,
      marcarEstado=props.marcarEstado,
      setConsumoModal=props.setConsumoModal, setPrestamosModal=props.setPrestamosModal,
      exportarComprobante=props.exportarComprobante, prestamosDB=props.prestamosDB,
      setPenalizacionModal=props.setPenalizacionModal,
      excluirDescuentoEfectividad=props.excluirDescuentoEfectividad,
      esAdmin=props.esAdmin, eliminarPenalizacion=props.eliminarPenalizacion,
      saldoDeudaDe=props.saldoDeudaDe, textoPeriferia=props.textoPeriferia, setAdelantosModal=props.setAdelantosModal;

  // Qué tarjetas tienen el desglose de Descuento por Efectividad desplegado -- Luis pidió poder
  // abrir el detalle completo (fecha + código de cada paquete) en vez de depender solo del
  // tooltip al pasar el mouse, con una X para excluir un paquete puntual si el descuento no
  // corresponde.
  var _useExpandEfect=useState({}),expandidoEfect=_useExpandEfect[0],setExpandidoEfect=_useExpandEfect[1];
  // Mismo desplegable para Penalización -- Luis: "asi como puedo desplegar y ver y eliminar la
  // penalizacion de baja efectividad pueda hacer lo mismo con [el paquete] reportado por algun
  // operador o supervisor". El botón ✕ para borrar cada multa solo se muestra si esAdmin=true
  // ("que solo yo pueda borrar") -- un operador con acceso de solo vista a Pagos Mensajeros (vía
  // el permiso 'pagos' en Permisos) puede ver el detalle pero no eliminar nada desde acá.
  var _useExpandPenal=useState({}),expandidoPenal=_useExpandPenal[0],setExpandidoPenal=_useExpandPenal[1];

  if(pagos.length===0){
    return React.createElement('div',{className:'empty-state'},'Sin resultados');
  }

  function fila(label,valorNode,color){
    return React.createElement('div',{key:label,style:{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'6px 0',borderBottom:'1px solid rgba(0,0,0,0.05)'}},
      React.createElement('span',{style:{fontSize:11,color:'var(--text-soft)',textTransform:'uppercase',letterSpacing:0.5}},label),
      React.createElement('span',{style:{fontFamily:'JetBrains Mono',fontSize:12,fontWeight:600,color:color||'var(--text-main)'}},valorNode)
    );
  }

  function inputMini(valor,onChange,color){
    return React.createElement('input',{type:'number',value:valor,onChange:onChange,onFocus:function(e){e.target.select();},
      style:{width:80,padding:'3px 6px',background:'var(--cream)',border:'1px solid var(--border)',borderRadius:6,fontFamily:'JetBrains Mono',fontSize:12,textAlign:'right',outline:'none',color:color||'var(--text-main)'}});
  }

  return React.createElement('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:16}},
    pagos.map(function(p){
      var m=montoPago(p);
      var key=p.nombre.toUpperCase().trim();
      var saldoPrestamo=(prestamosDB[key]&&prestamosDB[key].saldo)||0;
      var pagado=p.estado==='PAGADO';

      return React.createElement('div',{key:p.id,className:'stat-card',style:{'--card-accent':pagado?'#2e7d4f':'#C8A84B',borderTop:'4px solid '+(pagado?'#2e7d4f':'#C8A84B'),padding:'18px 18px 14px'}},
        // Encabezado: nombre + estado
        React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:10,gap:8}},
          React.createElement('div',{style:{fontWeight:800,fontSize:15,lineHeight:1.25}},p.nombre.replace(/,\s*/g,' ')),
          React.createElement('button',{
            onClick:function(){marcarEstado(p);},
            style:{padding:'4px 10px',borderRadius:6,border:'none',cursor:'pointer',fontSize:10,fontWeight:700,whiteSpace:'nowrap',
              background:pagado?'rgba(46,125,79,0.15)':'rgba(200,168,75,0.15)',
              color:pagado?'var(--success)':'var(--gold)'}
          },pagado?'✓ PAGADO':'PENDIENTE')
        ),
        // Envíos + efectividad
        React.createElement('div',{style:{display:'flex',gap:14,marginBottom:12,fontSize:11,color:'var(--text-soft)',flexWrap:'wrap'}},
          React.createElement('span',null,p.envios,' envíos'),
          p.efectividad!=null&&React.createElement('span',{style:{color:p.efectividad>=0.95?'var(--success)':'var(--danger)',fontWeight:700}},(p.efectividad*100).toFixed(1),'% efectividad')
        ),
        // Detalle
        React.createElement('div',{style:{marginBottom:10}},
          fila('Tarifa','$'+Math.round(p.tarifa||0).toLocaleString('es-CL')),
          fila('Pago Calc.','$'+Math.round(p.bruto-(p.extraPeriferia||0)).toLocaleString('es-CL'),'var(--success)'),
          (p.extraPeriferia||0)>0?fila('Periferia',React.createElement('span',{title:textoPeriferia?textoPeriferia(p):''},'+$'+Math.round(p.extraPeriferia).toLocaleString('es-CL')),'#2980b9'):null,
          fila('Consumo',React.createElement('span',{style:{cursor:'pointer'},onClick:function(){setConsumoModal(p);},title:'Clic para editar consumo'},'$'+Math.round(p.consumo||0).toLocaleString('es-CL')+' ✎'),'var(--danger)'),
          fila('Siniestro',React.createElement('span',{title:(p.detalleSiniestro&&p.detalleSiniestro.length)?('Código(s): '+p.detalleSiniestro.map(function(d){return d.codigo;}).join(', ')):'Sin descuentos por siniestro esta semana'},'$'+Math.round(p.descSiniestro||0).toLocaleString('es-CL')),'#C62828'),
          fila('Extra',inputMini(p.extra,function(e){updatePago(p.id,'extra',e.target.value);}),'#2980b9'),
          (p.bonoEfectividad||0)>0?fila('Bono Efect.','$'+Math.round(p.bonoEfectividad).toLocaleString('es-CL'),'#7a6ba8'):null,
          (p.descuentoEfectividad||0)>0?fila('Desc. Efect.',React.createElement('span',{
            style:{cursor:(p.detalleEfectividad&&p.detalleEfectividad.length)?'pointer':'default'},
            title:(p.detalleEfectividad&&p.detalleEfectividad.length)?'Clic para ver el detalle completo':'',
            onClick:function(){if(!(p.detalleEfectividad&&p.detalleEfectividad.length))return;setExpandidoEfect(function(prev){return Object.assign({},prev,{[p.id]:!prev[p.id]});});}
          },'$'+Math.round(p.descuentoEfectividad).toLocaleString('es-CL')+' ('+(p.paquetesNoEntregadosEfectividad||0)+' paq. en '+(p.diasBajoEfectividad||0)+' día'+(p.diasBajoEfectividad===1?'':'s')+')'+((p.detalleEfectividad&&p.detalleEfectividad.length)?(expandidoEfect[p.id]?' ▲':' ▼'):'')),'var(--danger)'):null,
          (expandidoEfect[p.id]&&p.detalleEfectividad&&p.detalleEfectividad.length)?React.createElement('div',{key:'detEfect-'+p.id,style:{background:'rgba(176,48,48,0.06)',border:'1px solid rgba(176,48,48,0.25)',borderRadius:8,padding:'8px 10px',margin:'2px 0 6px'}},
            p.detalleEfectividad.map(function(d,di){
              return React.createElement('div',{key:d.fecha+'-'+di,style:{marginBottom:di<p.detalleEfectividad.length-1?8:0,paddingBottom:di<p.detalleEfectividad.length-1?8:0,borderBottom:di<p.detalleEfectividad.length-1?'1px solid rgba(176,48,48,0.15)':'none'}},
                React.createElement('div',{style:{fontSize:10,fontWeight:800,color:'var(--text-main)',marginBottom:4,textTransform:'uppercase',letterSpacing:0.3}},
                  new Date(d.fecha+'T12:00:00').toLocaleDateString('es-CL')+' · '+d.paquetes+' paq. sin entregar (bajo el umbral de efectividad ese día)'
                ),
                (d.codigos&&d.codigos.length?d.codigos:[]).map(function(cod){
                  return React.createElement('div',{key:cod,style:{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'3px 0'}},
                    React.createElement('span',{style:{fontFamily:'JetBrains Mono',fontSize:11}},cod),
                    React.createElement('button',{
                      onClick:function(){excluirDescuentoEfectividad(p.id,d.fecha,cod);},
                      title:'Excluir este paquete del descuento por efectividad',
                      style:{border:'none',background:'transparent',color:'var(--danger)',cursor:'pointer',fontWeight:800,fontSize:13,padding:'0 6px',lineHeight:1}
                    },'✕')
                  );
                }),
                (!d.codigos||!d.codigos.length)?React.createElement('div',{style:{fontSize:11,color:'var(--text-soft)',fontStyle:'italic'}},'Sin código registrado para este día'):null
              );
            })
          ):null,
          // Mismo tratamiento que Desc. Efectividad: clic para desplegar el detalle completo de
          // cada multa (código del paquete si vino de "⚠ Reportar" en Firmas en Vivo, motivo,
          // fecha y nota) en vez de depender solo del tooltip -- Luis: "es demasiado importante
          // que esto se detalle... el código, el motivo, la fecha". El botón ✕ para eliminar cada
          // multa solo aparece si esAdmin=true ("que solo yo pueda borrar").
          (p.penalizacion||0)>0?fila('Penalización',React.createElement('span',{
            style:{cursor:(p.penalizaciones&&p.penalizaciones.length)?'pointer':'default'},
            title:(p.penalizaciones&&p.penalizaciones.length)?'Clic para ver el detalle completo':'',
            onClick:function(){if(!(p.penalizaciones&&p.penalizaciones.length))return;setExpandidoPenal(function(prev){return Object.assign({},prev,{[p.id]:!prev[p.id]});});}
          },'-'+(p.penalizaciones||[]).reduce(function(a,x){return a+(x.envios||0);},0)+' env. ($'+Math.round(p.penalizacion).toLocaleString('es-CL')+')'+((p.penalizaciones&&p.penalizaciones.length)?(expandidoPenal[p.id]?' ▲':' ▼'):'')),'var(--danger)'):null,
          (expandidoPenal[p.id]&&p.penalizaciones&&p.penalizaciones.length)?React.createElement('div',{key:'detPenal-'+p.id,style:{background:'rgba(176,48,48,0.06)',border:'1px solid rgba(176,48,48,0.25)',borderRadius:8,padding:'8px 10px',margin:'2px 0 6px'}},
            p.penalizaciones.map(function(x,xi){
              const fechaFmt=x.fecha?new Date(x.fecha+'T12:00:00').toLocaleDateString('es-CL'):'sin fecha';
              return React.createElement('div',{key:x.id||xi,style:{marginBottom:xi<p.penalizaciones.length-1?8:0,paddingBottom:xi<p.penalizaciones.length-1?8:0,borderBottom:xi<p.penalizaciones.length-1?'1px solid rgba(176,48,48,0.15)':'none'}},
                React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:8}},
                  React.createElement('div',{style:{minWidth:0}},
                    React.createElement('div',{style:{fontSize:11,fontWeight:800,color:'var(--text-main)'}},x.motivo),
                    React.createElement('div',{style:{fontSize:10,color:'var(--text-soft)',marginTop:2}},fechaFmt+' · '+(x.envios||0)+' env. · $'+Math.round(x.monto||0).toLocaleString('es-CL')+(x.nota?' · '+x.nota:'')),
                    x.codigo?React.createElement('div',{style:{fontFamily:'JetBrains Mono',fontSize:11,marginTop:3}},x.codigo):React.createElement('div',{style:{fontSize:10,color:'var(--text-soft)',fontStyle:'italic',marginTop:3}},'Sin código de envío asociado')
                  ),
                  esAdmin?React.createElement('button',{
                    onClick:function(){
                      if(!window.confirm('¿Eliminar esta multa de '+p.nombre.replace(/,\s*/g,' ')+'?\n\n'+x.motivo+(x.codigo?' · Código '+x.codigo:'')+'\n$'+Math.round(x.monto||0).toLocaleString('es-CL')+'\n\nEl monto se va a sumar de vuelta al Total a Pagar.'))return;
                      eliminarPenalizacion(p.id,x.id);
                    },
                    title:'Eliminar esta multa',
                    style:{border:'none',background:'transparent',color:'var(--danger)',cursor:'pointer',fontWeight:800,fontSize:13,padding:'0 6px',lineHeight:1,flexShrink:0}
                  },'✕'):null
                )
              );
            })
          ):null,
          fila('Desc. Deuda',inputMini(p.adelanto,function(e){updatePago(p.id,'adelanto',e.target.value);}),'#e67e22'),
          (function(){
            var sd=saldoDeudaDe?saldoDeudaDe(p):{antes:0,queda:0};
            if(sd.antes<=0)return null;
            return fila('Saldo Deuda',React.createElement('span',{style:{cursor:'pointer'},onClick:function(){setAdelantosModal&&setAdelantosModal(p.nombre);},title:'Ver historial de la cuenta'},'$'+Math.round(sd.antes).toLocaleString('es-CL')+' · queda $'+Math.round(sd.queda).toLocaleString('es-CL')),'#c0392b');
          })(),
          (p.prestamo||0)>0?fila('Préstamo',inputMini(p.prestamo,function(e){updatePago(p.id,'prestamo',e.target.value);}),'#c0392b'):null,
          saldoPrestamo>0?fila('Saldo Préstamo',React.createElement('span',{style:{cursor:'pointer'},onClick:function(){setPrestamosModal(p.nombre);},title:'Ver historial de préstamos'},'$'+Math.round(saldoPrestamo).toLocaleString('es-CL')),'#c0392b'):null
        ),
        // Nota
        React.createElement('input',{type:'text',placeholder:'Nota...',value:p.obs||'',onChange:function(e){updatePago(p.id,'obs',e.target.value);},
          style:{width:'100%',padding:'6px 10px',borderRadius:6,border:'1px solid var(--border)',fontSize:11,outline:'none',marginBottom:12,boxSizing:'border-box'}}),
        // Total a pagar
        React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'10px 0',borderTop:'1px solid var(--border)',marginBottom:10}},
          React.createElement('span',{style:{fontSize:11,color:'var(--text-soft)',textTransform:'uppercase',letterSpacing:0.5,fontWeight:700}},'Total a Pagar'),
          React.createElement('span',{style:{fontFamily:'JetBrains Mono',fontSize:16,fontWeight:800,color:m.total>=0?'var(--success)':'var(--danger)'}},'$'+Math.round(m.total).toLocaleString('es-CL'))
        ),
        // Acciones
        React.createElement('div',{style:{display:'flex',gap:8}},
          React.createElement('button',{onClick:function(){exportarComprobante(p);},
            style:{flex:1,padding:'8px',borderRadius:8,border:'1px solid var(--border)',background:'var(--cream)',color:'var(--text-main)',fontSize:11,cursor:'pointer',fontWeight:600}
          },'🧾 Detalle de Pago'),
          React.createElement('button',{
            onClick:function(){setPenalizacionModal(p);},
            title:'Aplicar descuento por falta según el Reglamento Operativo',
            style:{flex:1,padding:'8px',borderRadius:8,border:'1px solid rgba(176,48,48,0.35)',background:'rgba(176,48,48,0.06)',color:'var(--danger)',fontSize:11,cursor:'pointer',fontWeight:600}
          },'🎯 Descuentos')
        )
      );
    })
  );
}

// Modal genérico de historial de movimientos, compartido por Préstamos y Adelantos -- antes
// Préstamos tenía un botón "Ver historial" que llamaba a setPrestamosModal(p.nombre) pero
// NINGÚN componente leía ese estado para mostrar algo, así que el clic no hacía nada visible.
// Ahora ambos (prestamosModal y adelantosModal) renderizan este mismo modal.
function HistorialSaldoModal(_ref){
  var tabla=_ref.tabla, titulo=_ref.titulo, mensajero=_ref.mensajero, campoMonto=_ref.campoMonto, onClose=_ref.onClose;
  var _st=React.useState(null); var filas=_st[0]; var setFilas=_st[1];
  var _ld=React.useState(true); var cargando=_ld[0]; var setCargando=_ld[1];
  React.useEffect(function(){
    setCargando(true);
    db.from(tabla).select('*').eq('mensajero_nombre',mensajero).order('created_at',{ascending:false})
      .then(function(r){ setFilas(r.data||[]); setCargando(false); });
  },[tabla,mensajero]);
  return /*#__PURE__*/React.createElement("div",{style:{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center'},onClick:onClose},
    /*#__PURE__*/React.createElement("div",{style:{background:'#fff',borderRadius:12,padding:24,maxWidth:560,width:'92%',maxHeight:'80vh',overflow:'auto'},onClick:function(e){e.stopPropagation();}},
      /*#__PURE__*/React.createElement("div",{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}},
        /*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1}},titulo+' — '+(mensajero||'').replace(/,\s*/g,' ')),
        /*#__PURE__*/React.createElement("button",{onClick:onClose,style:{border:'none',background:'transparent',fontSize:20,cursor:'pointer',color:'var(--text-soft)'}},'✕')
      ),
      cargando?/*#__PURE__*/React.createElement("div",{style:{padding:20,textAlign:'center',color:'var(--text-soft)'}},'Cargando...'):
      (!filas||filas.length===0)?/*#__PURE__*/React.createElement("div",{style:{padding:20,textAlign:'center',color:'var(--text-soft)'}},'Sin movimientos registrados.'):
      /*#__PURE__*/React.createElement("div",{className:"table-wrap"},/*#__PURE__*/React.createElement("table",null,
        /*#__PURE__*/React.createElement("thead",null,/*#__PURE__*/React.createElement("tr",null,
          /*#__PURE__*/React.createElement("th",null,"Semana"),
          /*#__PURE__*/React.createElement("th",null,"Monto"),
          /*#__PURE__*/React.createElement("th",null,"Descontado"),
          /*#__PURE__*/React.createElement("th",null,"Saldo"),
          /*#__PURE__*/React.createElement("th",null,"Nota"),
          /*#__PURE__*/React.createElement("th",null,"Fecha")
        )),
        /*#__PURE__*/React.createElement("tbody",null,filas.map(function(f,i){
          return /*#__PURE__*/React.createElement("tr",{key:f.id||i},
            /*#__PURE__*/React.createElement("td",null,f.semana),
            /*#__PURE__*/React.createElement("td",{className:"mono"},"$"+Math.round(f[campoMonto]||0).toLocaleString('es-CL')),
            /*#__PURE__*/React.createElement("td",{className:"mono"},"$"+Math.round(f.monto_descontado||0).toLocaleString('es-CL')),
            /*#__PURE__*/React.createElement("td",{className:"mono",style:{fontWeight:700}},"$"+Math.round(f.saldo_pendiente||0).toLocaleString('es-CL')),
            /*#__PURE__*/React.createElement("td",null,((f.tipo&&(f[campoMonto]||0)>0)?((TIPOS_DEUDA_LBL[f.tipo]||f.tipo)+(f.codigo?' '+f.codigo:'')+' · '):'')+(f.nota||'—')),
            /*#__PURE__*/React.createElement("td",{style:{fontSize:11,color:'var(--text-soft)'}},f.created_at?new Date(f.created_at).toLocaleString('es-CL'):'—')
          );
        }))
      ))
    )
  );
}

// Pestaña "Adelantos": permite registrar un adelanto nuevo que solicita un mensajero (esto SUMA
// a su saldo pendiente), ver el saldo pendiente de cada uno, corregirlo a mano si hace falta
// (el saldo es editable, como pidió Luis), y ver el historial completo de movimientos. El
// descuento semanal real de cada adelanto se sigue haciendo desde la columna "Adelanto" de la
// tabla de Pagos (igual que Préstamo) -- ahí el admin anota cuánto se descuenta ESTA semana, y
// si no alcanza a cubrir todo el saldo, el resto queda pendiente solo y aparece de nuevo la
// semana siguiente (arrastre automático vía adelantosDB).
// 12-10-2026: la cuenta de deuda del mensajero junta TODO lo que Luis descuenta "a convenir" en
// cada pago -- adelantos, préstamos, siniestros y otros cargos -- en un solo saldo, igual que la
// columna TOTAL ADELANTO de su planilla. Cada cargo queda con su tipo (y el código si es un
// siniestro) para no perder qué parte de la deuda es qué.
var TIPOS_DEUDA_LBL={adelanto:'Adelanto',prestamo:'Préstamo',siniestro:'Siniestro',otro:'Otro'};
function AdelantosTab(_ref2){
  var mensajeros=_ref2.mensajeros, adelantosDB=_ref2.adelantosDB, toast=_ref2.toast,
      registrarAdelanto=_ref2.registrarAdelanto, ajustarSaldoAdelanto=_ref2.ajustarSaldoAdelanto,
      onVerHistorial=_ref2.onVerHistorial;

  var _nom=React.useState(''); var nombreSel=_nom[0]; var setNombreSel=_nom[1];
  var _mon=React.useState(''); var monto=_mon[0]; var setMonto=_mon[1];
  var _nota=React.useState(''); var nota=_nota[0]; var setNota=_nota[1];
  var _fecha=React.useState(function(){return fechaHoyCL();}); var fechaAdelanto=_fecha[0]; var setFechaAdelanto=_fecha[1];
  var _tipo=React.useState('adelanto'); var tipo=_tipo[0]; var setTipo=_tipo[1];
  var _cod=React.useState(''); var codigo=_cod[0]; var setCodigo=_cod[1];
  var _edit=React.useState(null); var editandoKey=_edit[0]; var setEditandoKey=_edit[1];
  var _editVal=React.useState(''); var editandoVal=_editVal[0]; var setEditandoVal=_editVal[1];

  var nombresOrdenados=(mensajeros||[]).slice().sort(function(a,b){return (a.nombre||'').localeCompare(b.nombre||'');});

  var saldos=Object.keys(adelantosDB||{}).map(function(key){return {key:key,saldo:adelantosDB[key].saldo,updated_at:adelantosDB[key].updated_at};}).filter(function(s){return s.saldo>0;}).sort(function(a,b){return b.saldo-a.saldo;});

  // Lista de adelantos recién registrados (NO los descuentos semanales ni los ajustes manuales de
  // saldo -- esos ya tienen su propia vista en "🕘 Historial" de cada mensajero) para que, apenas
  // se van anotando, queden visibles debajo del formulario con la fecha que se les asignó, sin
  // tener que entrar mensajero por mensajero. Se distinguen por su nota: guardarAdelanto siempre
  // anota 'Descuento {semana}' y ajustarSaldoAdelanto siempre anota 'Ajuste manual del saldo';
  // cualquier otra fila viene de este formulario (submitNuevo → registrarAdelanto).
  var _lista=React.useState([]); var listaAdelantos=_lista[0]; var setListaAdelantos=_lista[1];
  var _cargandoLista=React.useState(true); var cargandoLista=_cargandoLista[0]; var setCargandoLista=_cargandoLista[1];

  function esAdelantoNuevo(row){
    var n=row.nota||'';
    return n.indexOf('Descuento ')!==0 && n.indexOf('Reversa descuento ')!==0 && n!=='Ajuste manual del saldo';
  }

  function cargarListaAdelantos(){
    setCargandoLista(true);
    db.from('adelantos_mensajeros').select('*').order('fecha',{ascending:false}).order('created_at',{ascending:false}).limit(200).then(function(r){
      setListaAdelantos(((r&&r.data)||[]).filter(esAdelantoNuevo));
      setCargandoLista(false);
    });
  }
  React.useEffect(function(){cargarListaAdelantos();},[]);

  function nombreCrudo(key){
    var m=(mensajeros||[]).find(function(mm){return (mm.nombre||'').toUpperCase().trim()===key;});
    return m?m.nombre:key;
  }
  function formatear(n){return (n||'').replace(/,\s*/g,' ');}

  function submitNuevo(){
    if(!nombreSel){toast&&toast('⚠ Elegí un mensajero');return;}
    var m=parseFloat(monto);
    if(!m||m<=0){toast&&toast('⚠ Ingresá un monto válido');return;}
    if(!fechaAdelanto){toast&&toast('⚠ Elegí una fecha');return;}
    Promise.resolve(registrarAdelanto(nombreSel,m,nota,fechaAdelanto,tipo,tipo==='siniestro'?codigo.trim():'')).then(cargarListaAdelantos);
    setMonto('');setNota('');setCodigo('');
  }

  function guardarEdicion(key){
    var v=parseFloat(editandoVal);
    if(isNaN(v)||v<0){toast&&toast('⚠ Monto inválido');return;}
    ajustarSaldoAdelanto(nombreCrudo(key),v);
    setEditandoKey(null);setEditandoVal('');
  }

  return /*#__PURE__*/React.createElement("div",{style:{padding:'0 20px 20px'}},
    /*#__PURE__*/React.createElement("div",{style:{background:'#fff',border:'1px solid var(--border)',borderTop:'3px solid var(--gold)',borderRadius:10,padding:20,marginBottom:20,boxShadow:'0 2px 10px rgba(43,46,32,0.07)'}},
      /*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:14,letterSpacing:1.5,color:'var(--dark)',marginBottom:12}},"Registrar Cargo a la Cuenta"),
      /*#__PURE__*/React.createElement("div",{style:{display:'flex',gap:10,flexWrap:'wrap',alignItems:'flex-end'}},
        /*#__PURE__*/React.createElement("div",{style:{minWidth:220}},
          /*#__PURE__*/React.createElement("label",{className:"form-label"},"Mensajero"),
          /*#__PURE__*/React.createElement("select",{className:"form-input",value:nombreSel,onChange:function(e){setNombreSel(e.target.value);},style:{margin:0}},
            /*#__PURE__*/React.createElement("option",{value:""},"Seleccionar..."),
            nombresOrdenados.map(function(m){return /*#__PURE__*/React.createElement("option",{key:m.id||m.nombre,value:m.nombre},formatear(m.nombre));})
          )
        ),
        React.createElement("div",{style:{width:140}},
          React.createElement("label",{className:"form-label"},"Tipo"),
          React.createElement("select",{className:"form-input",value:tipo,onChange:function(e){setTipo(e.target.value);},style:{margin:0}},
            Object.keys(TIPOS_DEUDA_LBL).map(function(k){return React.createElement("option",{key:k,value:k},TIPOS_DEUDA_LBL[k]);})
          )
        ),
        tipo==='siniestro'?React.createElement("div",{style:{width:170}},
          React.createElement("label",{className:"form-label"},"Código del envío"),
          React.createElement("input",{className:"form-input",type:"text",value:codigo,onChange:function(e){setCodigo(e.target.value);},style:{margin:0}})
        ):null,
        /*#__PURE__*/React.createElement("div",{style:{width:150}},
          /*#__PURE__*/React.createElement("label",{className:"form-label"},"Monto ($)"),
          /*#__PURE__*/React.createElement("input",{className:"form-input",type:"number",value:monto,onChange:function(e){setMonto(e.target.value);},style:{margin:0}})
        ),
        /*#__PURE__*/React.createElement("div",{style:{width:160}},
          /*#__PURE__*/React.createElement("label",{className:"form-label"},"Fecha"),
          /*#__PURE__*/React.createElement("input",{className:"form-input",type:"date",value:fechaAdelanto,onChange:function(e){setFechaAdelanto(e.target.value);},style:{margin:0}})
        ),
        /*#__PURE__*/React.createElement("div",{style:{flex:'1 1 200px',minWidth:180}},
          /*#__PURE__*/React.createElement("label",{className:"form-label"},"Nota (opcional)"),
          /*#__PURE__*/React.createElement("input",{className:"form-input",type:"text",placeholder:"Ej: Adelanto por urgencia",value:nota,onChange:function(e){setNota(e.target.value);},style:{margin:0}})
        ),
        /*#__PURE__*/React.createElement("button",{className:"btn-add",onClick:submitNuevo},"+ Registrar Cargo")
      )
    ),
    /*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:14,letterSpacing:1.5,color:'var(--dark)',marginBottom:10}},"Cargos Registrados"),
    cargandoLista?/*#__PURE__*/React.createElement("div",{className:"info-banner"},"Cargando..."):
    listaAdelantos.length===0?/*#__PURE__*/React.createElement("div",{className:"info-banner"},"Todavía no se ha registrado ningún cargo."):
    /*#__PURE__*/React.createElement("div",{className:"table-wrap",style:{maxHeight:320,overflowY:'auto',marginBottom:20}},/*#__PURE__*/React.createElement("table",null,
      /*#__PURE__*/React.createElement("thead",null,/*#__PURE__*/React.createElement("tr",null,
        /*#__PURE__*/React.createElement("th",null,"Fecha"),
        /*#__PURE__*/React.createElement("th",null,"Mensajero"),
        React.createElement("th",null,"Tipo"),
        /*#__PURE__*/React.createElement("th",null,"Monto"),
        /*#__PURE__*/React.createElement("th",null,"Nota")
      )),
      /*#__PURE__*/React.createElement("tbody",null,listaAdelantos.map(function(row){
        return /*#__PURE__*/React.createElement("tr",{key:row.id},
          /*#__PURE__*/React.createElement("td",{style:{fontSize:11,color:'var(--text-soft)',whiteSpace:'nowrap'}},row.fecha?new Date(row.fecha+'T00:00:00').toLocaleDateString('es-CL'):'—'),
          /*#__PURE__*/React.createElement("td",{style:{fontWeight:700}},formatear(row.mensajero_nombre)),
          React.createElement("td",{style:{fontSize:11}},(TIPOS_DEUDA_LBL[row.tipo]||'Adelanto')+(row.codigo?' · '+row.codigo:'')),
          /*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("span",{className:"mono",style:{color:'#e67e22',fontWeight:700}},"$",Math.round(row.monto_adelanto||0).toLocaleString('es-CL'))),
          /*#__PURE__*/React.createElement("td",{style:{fontSize:11,color:'var(--text-soft)'}},row.nota||'—')
        );
      }))
    )),
    /*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:14,letterSpacing:1.5,color:'var(--dark)',marginBottom:10}},"Saldos Pendientes"),
    saldos.length===0?/*#__PURE__*/React.createElement("div",{className:"info-banner"},"Ningún mensajero tiene deuda pendiente."):
    /*#__PURE__*/React.createElement("div",{className:"table-wrap"},/*#__PURE__*/React.createElement("table",null,
      /*#__PURE__*/React.createElement("thead",null,/*#__PURE__*/React.createElement("tr",null,
        /*#__PURE__*/React.createElement("th",null,"Mensajero"),
        /*#__PURE__*/React.createElement("th",null,"Saldo Pendiente"),
        /*#__PURE__*/React.createElement("th",null,"Última actualización"),
        /*#__PURE__*/React.createElement("th",{style:{width:220}},"Acciones")
      )),
      /*#__PURE__*/React.createElement("tbody",null,saldos.map(function(s){
        var raw=nombreCrudo(s.key);
        var enEdicion=editandoKey===s.key;
        return /*#__PURE__*/React.createElement("tr",{key:s.key},
          /*#__PURE__*/React.createElement("td",{style:{fontWeight:700}},formatear(raw)),
          /*#__PURE__*/React.createElement("td",null,enEdicion?
            /*#__PURE__*/React.createElement("input",{type:"number",autoFocus:true,value:editandoVal,onChange:function(e){setEditandoVal(e.target.value);},style:{width:100,padding:'4px 6px',borderRadius:6,border:'1px solid var(--border)',fontFamily:'JetBrains Mono',fontSize:11}}):
            /*#__PURE__*/React.createElement("span",{className:"mono",style:{color:'#e67e22',fontWeight:700}},"$",Math.round(s.saldo).toLocaleString('es-CL'))
          ),
          /*#__PURE__*/React.createElement("td",{style:{fontSize:11,color:'var(--text-soft)'}},s.updated_at?new Date(s.updated_at).toLocaleString('es-CL'):'—'),
          /*#__PURE__*/React.createElement("td",{style:{display:'flex',gap:6}},
            enEdicion?[
              /*#__PURE__*/React.createElement("button",{key:"g",className:'btn-futurista btn-f-success',style:{padding:'4px 10px',fontSize:11},onClick:function(){guardarEdicion(s.key);}},"✓ Guardar"),
              /*#__PURE__*/React.createElement("button",{key:"c",className:'btn-futurista btn-f-ghost',style:{padding:'4px 10px',fontSize:11},onClick:function(){setEditandoKey(null);}},"Cancelar")
            ]:[
              /*#__PURE__*/React.createElement("button",{key:"e",className:'btn-futurista btn-f-ghost',style:{padding:'4px 10px',fontSize:11},onClick:function(){setEditandoKey(s.key);setEditandoVal(String(Math.round(s.saldo)));}},"✎ Corregir"),
              /*#__PURE__*/React.createElement("button",{key:"h",className:'btn-futurista btn-f-ghost',style:{padding:'4px 10px',fontSize:11},onClick:function(){onVerHistorial(raw);}},"🕘 Historial")
            ]
          )
        );
      }))
    ))
  );
}

// Clasifica un envío entregado en el mismo tipo de tarifa que usa el Recibo de Cobro oficial
// (Calendario de Cobros): Colina y Padre Hurtado tienen tarifa propia, y los paquetes pesados
// (>10kg / >18kg) también, aparte de la tarifa "normal". Se repite la misma lógica acá para que
// el monto estimado de este resumen no quede desalineado del recibo real que se termina emitiendo.
// Chico y local en vez de depender de la constante global "barColor" de index.html: los demás
// helpers que este módulo necesita de fuera vienen siempre explícitos via window.__app (ver el
// destructure al inicio del archivo), así que se mantiene la misma convención acá.
function colorEfectividadCobro(v){return v>=0.95?'#2e7d4f':'#b03030';}

function getTipoEnvioCobro(e,cd){
  var esPC=(parseFloat(e.monto)||0)>0;// 14-12-2026: Por cobrar = tarifa única en vez de la normal; XL/XXL/Colina/PH mandan
  var kg=parseFloat(e.peso)||0;
  var com=(e.comuna||'').toUpperCase();
  var loc=com.includes('COLINA')?'colina':((com.includes('PADRE HURTADO')||com.includes('HURTADO'))?'ph':null);
  var w=kg>18?'18kg':(kg>10?'10kg':null);
  // 08-12-2026: pesado en Colina/PH -> la tarifa más alta de las dos (mismo criterio que generarReciboCobro)
  if(loc&&w){cd=cd||{};var tl=loc==='colina'?(cd.tarifaColina||cd.tarifa||0):(cd.tarifaPH||cd.tarifa||0);var tw=w==='18kg'?(cd.tarifa18kg||cd.tarifa10kg||cd.tarifa||0):(cd.tarifa10kg||cd.tarifa||0);return tw>tl?w:loc;}
  var t0=loc||w||'normal';if(!esPC)return t0;
  cd=cd||{};var n=+cd.tarifa||0;var te=t0==='colina'?+cd.tarifaColina||0:t0==='ph'?+cd.tarifaPH||0:t0==='18kg'?(+cd.tarifa18kg||+cd.tarifa10kg||0):t0==='10kg'?+cd.tarifa10kg||0:0;
  return (te>0&&te!==n)?t0:'porcobrar';// sin precio especial de tamaño/comuna, el por cobrar va a su tarifa única
}

// Agrupa envíos de un período por cliente y calcula cuánto habría que cobrarle a cada uno,
// usando la tarifa (y el desglose Colina/PH/10kg/18kg) que tiene configurada en Gestión de
// Clientes. OJO: esto es una vista RÁPIDA para dimensionar el cobro del período de un vistazo --
// no reemplaza el Recibo de Cobro oficial de Calendario de Cobros, que además permite ajustes
// manuales, descuenta siniestros ya aplicados a un cliente y suma cobros de retiro.
// Facturable = Entregado + todo lo que sigue pendiente de resolución (en ruta/en bodega/
// reprogramado, se cobra como si fuera entregado hasta que se resuelva) + Siniestro (tarifa
// base, con descuento aparte). No Facturable = Cancelado + En Bodega Cancelado + Retorno, un
// solo grupo (mismas reglas que generarReciboCobro en index.html -- ver comentario ahí para el
// porqué). Antes esta vista rápida solo contaba estado==='entregado' como facturable, lo que
// además de subestimar el cobro dejaba "en_bodega_cancelado" completamente invisible (ni
// entregado, ni cancelado, ni retorno).
var ESTADOS_FACTURABLE_RESUMEN=['entregado','en_ruta','en_bodega','reprogramado','en_bodega_fecha'];
var ESTADOS_NO_FACTURABLE_RESUMEN=['cancelado','en_bodega_cancelado','retorno','siniestro'];// 08-12-2026: siniestro no se cobra
function calcularResumenCobrosClientes(envios,clientes,tarifasSeccionPorCliente){
  tarifasSeccionPorCliente=tarifasSeccionPorCliente||{};
  var porCliente={};
  (envios||[]).forEach(function(e){
    var c=e.cliente||'Sin cliente';
    if(!porCliente[c])porCliente[c]={nombre:c,total:0,entregados:0,cancelados:0,siniestros:0,grupos:{normal:0,d10kg:0,d18kg:0,colina:0,ph:0,porcobrar:0},gruposSeccion:{}};
    var g=porCliente[c];
    g.total++;
    if(e.estado==='entregado')g.entregados++;// KPI de efectividad real (entrega física), no de facturación
    if(ESTADOS_FACTURABLE_RESUMEN.indexOf(e.estado)!==-1){
      // FIX 2026-10-03 (Secciones): mismo criterio que generarReciboCobro (index.html) -- si el
      // envío tiene sección asignada Y este cliente tiene tarifa configurada para ella, esa
      // tarifa REEMPLAZA la clasificación normal por comuna/peso para ese envío puntual.
      var tarsSecCli=tarifasSeccionPorCliente[c]||{};
      if(e.seccion&&tarsSecCli[e.seccion]!==undefined){
        g.gruposSeccion[e.seccion]=(g.gruposSeccion[e.seccion]||0)+1;
      }else{
        var t=getTipoEnvioCobro(e,(clientes||[]).find(function(x){return x.nombre===c;}));
        if(t==='10kg')g.grupos.d10kg++;else if(t==='18kg')g.grupos.d18kg++;else if(t==='colina')g.grupos.colina++;else if(t==='ph')g.grupos.ph++;else if(t==='porcobrar')g.grupos.porcobrar++;else g.grupos.normal++;
      }
    }
    if(ESTADOS_NO_FACTURABLE_RESUMEN.indexOf(e.estado)!==-1)g.cancelados++;
    if(e.estado==='siniestro'||e.tuvo_siniestro)g.siniestros++;
  });
  return Object.keys(porCliente).map(function(nombre){
    var g=porCliente[nombre];
    var cliData=(clientes||[]).find(function(c){return c.nombre===nombre;})||{};
    // Colina y Padre Hurtado: si el cliente no tiene tarifa especial cargada para esos tipos,
    // se cobran igual que Flex normal (mismo criterio que en generarReciboCobro, index.html) --
    // antes quedaban en $0 en este resumen rápido.
    var tar={normal:cliData.tarifa||0,d10kg:cliData.tarifa10kg||cliData.tarifa||0,d18kg:cliData.tarifa18kg||cliData.tarifa10kg||cliData.tarifa||0,colina:cliData.tarifaColina||cliData.tarifa||0,ph:cliData.tarifaPH||cliData.tarifa||0};
    var montoNeto=g.grupos.normal*tar.normal+g.grupos.d10kg*tar.d10kg+g.grupos.d18kg*tar.d18kg+g.grupos.colina*tar.colina+g.grupos.ph*tar.ph+g.grupos.porcobrar*(window.__tarPorCobrar||3000);
    // Secciones: se suman aparte, ya con su propia tarifa de cliente (ya reemplazaron la
    // clasificación normal arriba, así que acá solo se agregan, nunca se duplican).
    var tarsSecCli=tarifasSeccionPorCliente[nombre]||{};
    montoNeto+=Object.keys(g.gruposSeccion).reduce(function(sum,sec){return sum+(g.gruposSeccion[sec]*(tarsSecCli[sec]||0));},0);
    var iva=cliData.pagaIVA?Math.round(montoNeto*0.19):0;
    return Object.assign({},g,{montoNeto:montoNeto,iva:iva,montoTotal:montoNeto+iva,efectividad:g.total>0?g.entregados/g.total:0});
  }).sort(function(a,b){return b.montoTotal-a.montoTotal;});
}

// Arma el HTML del resumen (mismo documento sirve para la vista de impresión/PDF y para la
// descarga .html, para no mantener dos plantillas separadas).
function construirHTMLResumenCobros(periodoLabel,resumen,totales){
  var fmtCLP=function(n){return '$'+Math.round(n).toLocaleString('es-CL');};
  var filas=resumen.map(function(r,i){
    return '<tr style="background:'+(i%2===0?'#fff':'#fdf9f2')+'">'
      +'<td style="padding:8px 10px;font-weight:700">'+r.nombre+'</td>'
      +'<td style="padding:8px 10px;text-align:center">'+r.total+'</td>'
      +'<td style="padding:8px 10px;text-align:center;color:#2E7D32;font-weight:700">'+r.entregados+'</td>'
      +'<td style="padding:8px 10px;text-align:center">'+(r.total>0?(r.efectividad*100).toFixed(1)+'%':'—')+'</td>'
      +'<td style="padding:8px 10px;text-align:right;font-family:monospace">'+fmtCLP(r.montoNeto)+'</td>'
      +'<td style="padding:8px 10px;text-align:right;font-family:monospace">'+fmtCLP(r.iva)+'</td>'
      +'<td style="padding:8px 10px;text-align:right;font-family:monospace;font-weight:700;color:#A0842A">'+fmtCLP(r.montoTotal)+'</td>'
      +'</tr>';
  }).join('');
  var efTotal=totales.total>0?((totales.entregados/totales.total)*100).toFixed(1)+'%':'—';
  return '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"/>'
    +'<title>Cobros a Clientes - '+periodoLabel+'</title>'
    +'<style>*{box-sizing:border-box;margin:0;padding:0;}body{font-family:Arial,sans-serif;padding:28px;background:#F9F6EE;font-size:13px;color:#2b2e20;}'
    +'.hdr{border-bottom:3px solid #C8A84B;padding-bottom:14px;margin-bottom:20px;}'
    +'.brand{font-size:22px;font-weight:900;letter-spacing:2px;color:#A0842A;}'
    +'.sub{font-size:12px;color:#7a7d6a;margin-top:4px;}'
    +'table{width:100%;border-collapse:collapse;margin-bottom:18px;}thead tr{background:#2b2e20;}'
    +'thead th{color:#C8A84B;padding:8px 10px;font-size:10px;letter-spacing:1px;text-transform:uppercase;text-align:left;}'
    +'tbody td{border-bottom:1px solid #f0e8d0;font-size:12px;}'
    +'tfoot td{padding:10px;font-weight:900;border-top:2px solid #C8A84B;background:#FDF8EC;}'
    +'.nota{font-size:11px;color:#7a7d6a;line-height:1.6}'
    +'@media print{body{padding:14px;background:#fff;}}</style></head><body>'
    +(window.cabeceraPGSO?window.cabeceraPGSO({tipo:'Resumen de<br>cobros',numero:periodoLabel,fecha:window.fechaLargaPGSO?window.fechaLargaPGSO():''}):'')
    +'<table><thead><tr><th>Cliente</th><th style="text-align:center">Recibidos</th><th style="text-align:center">Entregados</th><th style="text-align:center">Efectividad</th><th style="text-align:right">Neto</th><th style="text-align:right">IVA</th><th style="text-align:right">Total a Cobrar</th></tr></thead><tbody>'+filas+'</tbody>'
    +'<tfoot><tr><td>TOTALES</td><td style="text-align:center">'+totales.total+'</td><td style="text-align:center">'+totales.entregados+'</td><td style="text-align:center">'+efTotal+'</td><td style="text-align:right">'+fmtCLP(totales.montoNeto)+'</td><td style="text-align:right">'+fmtCLP(totales.iva)+'</td><td style="text-align:right">'+fmtCLP(totales.montoTotal)+'</td></tr></tfoot></table>'
    +'<div class="nota">Este resumen es una vista rápida por período: no incluye ajustes manuales, descuentos por siniestro ya aplicados ni cobros de retiro. Para emitir el Recibo de Cobro oficial de un cliente en particular (con esos ajustes incluidos), usa Calendario de Cobros.</div>'
    +'</body></html>';
}

// Documento de UN cliente puntual dentro de "Cobros a Clientes" -- Luis pidió que el botón
// "Detalle de Cobro" de la tabla "Resumen por Cliente" muestre EXACTAMENTE el mismo documento
// que ya arma Calendario de Cobros (el botón "📄 Recibo"), solo que con el rótulo "Detalle de
// Cobro" en vez de "Recibo de Cobro". La primera versión de este botón armaba su propio HTML
// simplificado a mano (con menos secciones y sin los datos bancarios) y además abría un
// window.print() automático -- Luis lo reportó: "funciona bien desde el dashboard pero no
// desde cobro a clientes... suelta un pdf que no es el mismo". Ahora este botón reutiliza
// generarReciboCobro (el mismo generador de index.html, expuesto vía window.__app) pasándole
// 'Detalle de Cobro' como título, así el cálculo, el diseño y los gráficos quedan
// idénticos al Recibo oficial, y no dispara ningún print automático.

// Pestaña "Cobros a Clientes": antes esta sección solo mostraba lo que hay que PAGARLE a los
// mensajeros -- no había ninguna vista de lo que hay que COBRARLE a los clientes. Este resumen
// deja ver de un vistazo, por día/semana/mes/rango, cuánto se le cobraría a cada cliente activo
// según sus entregas y su tarifa, sin tener que entrar cliente por cliente al Calendario de
// Cobros (que sigue siendo, sin cambios, donde se emite el Recibo de Cobro oficial).
// 08-11-2026: Calendario Cobros (antes entrada aparte del menú) vive ahora como vista dentro de Cobros a Clientes (solo Super Admin).
function cacheDB(){if(cacheDB.p)return cacheDB.p;cacheDB.p=new Promise(function(ok){try{var rq=indexedDB.open('transpgso_cobros',1);rq.onupgradeneeded=function(){rq.result.createObjectStore('kv');};rq.onsuccess=function(){ok(rq.result);};rq.onerror=function(){ok(null);};}catch(e){ok(null);}});return cacheDB.p;}
function cacheLeer(k){k='v2:'+k;return cacheDB().then(function(d){if(!d)return null;return new Promise(function(ok){try{var r=d.transaction('kv','readonly').objectStore('kv').get(k);r.onsuccess=function(){ok(r.result||null);};r.onerror=function(){ok(null);};}catch(e){ok(null);}});});}
function contarPeriodo(desde,hasta){return db.from('envios').select('id',{count:'exact',head:true}).neq('estado','eliminado').gte('fecha',desde).lte('fecha',hasta).then(function(r){return r&&!r.error&&typeof r.count==='number'?r.count:null;},function(){return null;});}
function cacheGuardar(k,v){k='v2:'+k;return cacheDB().then(function(d){if(!d)return;try{d.transaction('kv','readwrite').objectStore('kv').put(v,k);}catch(e){}});}
function huellaEnvios(lista){var hsh=5381,str;(lista||[]).slice().sort(function(a,b){return a.codigo<b.codigo?-1:a.codigo>b.codigo?1:0;}).forEach(function(e){str=e.codigo+':'+e.estado+':'+(e.comuna||'')+':'+(e.peso||0)+':'+(e.seccion||'')+':'+(e.tuvo_siniestro?1:0)+':'+(+e.monto>0?1:0)+';';for(var i=0;i<str.length;i++)hsh=((hsh<<5)+hsh+str.charCodeAt(i))|0;});return (lista||[]).length+'#'+hsh;}
// 14-12-2026: MOTOR ÚNICO DE COBRO. Lo usan Cobros a Clientes y el Cierre de Mes: mismos envíos (caché persistente +
// solo cambios), misma huella y el mismo generarReciboCobro en modo 'calculo'. Así el cierre del mes no tiene un cálculo propio.
function huellaCobro(desde,hasta,cd,sec,sinList,lista){cd=cd||{};var cr=!(cd.cobra_retiros===false||cd.cobraRetiros===false);
  var sinH=(sinList||[]).filter(function(x){return x.descontado_cliente;}).map(function(x){return x.codigo+':'+(+x.descontado_cliente_valor||0);}).sort().join(',');
  return 'r3|'+desde+'|'+hasta+'|'+[cd.tarifa,cd.tarifa10kg,cd.tarifa18kg,cd.tarifaColina,cd.tarifaPH,cd.pagaIVA,cr].join(',')+'|'+JSON.stringify(sec||{})+'|'+sinH+'|'+huellaEnvios(lista);}
var CAMPOS_ENV_COBRO='id,codigo,cliente,fecha,estado,comuna,peso,tuvo_siniestro,seccion,monto,updated_at';
function cargarEnviosPeriodo(desde,hasta,forzar){
  var CC=window.__cobrosCache=window.__cobrosCache||{env:{},of:{}};var kE=desde+'|'+hasta;
  function maxUpd(L){var m='';(L||[]).forEach(function(x){if(x.updated_at&&x.updated_at>m)m=x.updated_at;});return m;}
  function completo(){return fetchPorDiasParalelo(desde,hasta,function(fecha,cursor,limite){
      return db.from('envios').select(CAMPOS_ENV_COBRO).neq('estado','eliminado').eq('fecha',fecha).gt('id',cursor).order('id',{ascending:true}).limit(limite);
    }).then(function(data){data=data||[];CC.env[kE]={data:data,sync:maxUpd(data)||new Date().toISOString(),ts:Date.now()};cacheGuardar('env:'+kE,CC.env[kE]);return data;});}
  function delta(base){var dsd=new Date(new Date(base.sync).getTime()-5*60000).toISOString();var out=[];
    function pag(i){return db.from('envios').select(CAMPOS_ENV_COBRO).gt('updated_at',dsd).order('updated_at',{ascending:true}).range(i,i+999).then(function(r){
      if(r.error)throw r.error;out=out.concat(r.data||[]);if((r.data||[]).length===1000){if(out.length>=20000)return null;return pag(i+1000);}return out;});}
    return pag(0).then(function(L){if(L===null)return completo();
      var mapa={};base.data.forEach(function(e){mapa[e.codigo]=e;});var cambio=false;
      L.forEach(function(e){var dentro=e.fecha>=desde&&e.fecha<=hasta&&e.estado!=='eliminado';var ant=mapa[e.codigo];
        if(dentro){if(!ant||ant.estado!==e.estado||ant.comuna!==e.comuna||ant.peso!==e.peso||ant.seccion!==e.seccion||ant.tuvo_siniestro!==e.tuvo_siniestro||ant.monto!==e.monto||ant.cliente!==e.cliente||ant.fecha!==e.fecha)cambio=true;mapa[e.codigo]=e;}
        else if(ant){delete mapa[e.codigo];cambio=true;}});
      var data=cambio?Object.keys(mapa).map(function(k){return mapa[k];}):base.data;
      // 21-12-2026: los envíos BORRADOS no aparecen como cambio; si el total del período no calza, se recarga entero.
      return contarPeriodo(desde,hasta).then(function(n){if(n!==null&&n!==data.length)return completo();
      CC.env[kE]={data:data,sync:maxUpd(L)>base.sync?maxUpd(L):base.sync,ts:Date.now()};cacheGuardar('env:'+kE,CC.env[kE]);return data;});});}
  if(forzar)return completo();
  var mem=CC.env[kE];
  // Si ya hay en memoria un período que CONTIENE este (p.ej. el mes completo para una quincena), se parte de ahí filtrado.
  if(!(mem&&mem.data))Object.keys(CC.env).some(function(k){var a=k.split('|');var b=CC.env[k];if(k!==kE&&a[0]<=desde&&a[1]>=hasta&&b&&b.data&&b.sync){mem={data:b.data.filter(function(e){return e.fecha>=desde&&e.fecha<=hasta;}),sync:b.sync};return true;}return false;});
  return (mem&&mem.data?Promise.resolve(mem):cacheLeer('env:'+kE)).then(function(base){if(base&&base.data&&base.sync){CC.env[kE]=base;return delta(base);}return completo();});
}
function cargarSiniestrosCobro(desde,hasta){
  return db.from('siniestros').select('id,codigo,fecha_siniestro,descontado_cliente,descontado_cliente_valor,descartado,cliente').gte('fecha_siniestro',desde).lte('fecha_siniestro',hasta).then(function(r){
    var sins=(r.data||[]).filter(function(x){return !x.descartado;});if(!sins.length)return {};
    var cods=sins.map(function(x){return x.codigo;}),lotes=[];for(var i=0;i<cods.length;i+=150)lotes.push(cods.slice(i,i+150));
    return Promise.all(lotes.map(function(l){return db.from('envios').select('codigo,cliente').in('codigo',l);})).then(function(rs){
      var env={};rs.forEach(function(x){(x.data||[]).forEach(function(e){env[e.codigo]=e;});});
      var m={};sins.forEach(function(x){var e=env[x.codigo]||{};var k=String(e.cliente||x.cliente||'Sin cliente').trim().toUpperCase();(m[k]=m[k]||[]).push(x);});return m;});});
}
function cobrosOficialPeriodo(desde,hasta,clientes,opts){opts=opts||{};
  var CC=window.__cobrosCache=window.__cobrosCache||{env:{},of:{}};var kE=desde+'|'+hasta;
  var tieneOf=Object.keys(CC.of).some(function(k){return k.indexOf(kE+'|')===0;});
  return Promise.all([cargarEnviosPeriodo(desde,hasta,opts.forzar),cargarSiniestrosCobro(desde,hasta),
      db.from('secciones_tarifa_cliente').select('cliente_nombre,seccion_nombre,tarifa').then(function(r){var m={};(r.data||[]).forEach(function(s){(m[s.cliente_nombre]=m[s.cliente_nombre]||{})[s.seccion_nombre]=s.tarifa;});return m;}),
      tieneOf?Promise.resolve(null):cacheLeer('of:'+kE)])
    .then(function(x){var env=x[0]||[],sin=x[1]||{},sec=x[2]||{};if(x[3])Object.keys(x[3]).forEach(function(k){if(!CC.of[k])CC.of[k]=x[3][k];});
      var porCli={};env.forEach(function(e){var n=e.cliente||'Sin cliente';(porCli[n]=porCli[n]||[]).push(e);});
      var res=calcularResumenCobrosClientes(env,clientes,sec);var nombres=res.filter(function(r){return r.total>0;}).map(function(r){return r.nombre;});
      var out={},pend=[];
      nombres.forEach(function(n){var cd=(clientes||[]).find(function(c){return c.nombre===n;})||{};var fp=huellaCobro(desde,hasta,cd,sec[n],sin[String(n).trim().toUpperCase()],porCli[n]||[]);var k=kE+'|'+n;
        var c=CC.of[k];if(!opts.forzar&&c&&c.fp===fp&&c.res&&!c.res.error)out[n]=c.res;else pend.push({n:n,k:k,fp:fp,cd:cd});});
      var i=0,hechos=0;if(opts.onProg)opts.onProg(0,pend.length);
      function sig(){if(i>=pend.length)return Promise.resolve();var p=pend[i++];
        return generarReciboCobro(p.n,porCli[p.n]||[],'',p.cd,undefined,undefined,'calculo','Detalle de Cobro',undefined,{desde:desde,hasta:hasta})
          .then(function(r){var c=r&&r.calculo?Object.assign({},r.calculo,{ajusteAutoDetalle:r.ajusteAutoDetalle||[]}):{error:true};out[p.n]=c;if(!c.error)CC.of[p.k]={fp:p.fp,res:c};},function(){out[p.n]={error:true};})
          .then(function(){hechos++;if(opts.onProg)opts.onProg(hechos,pend.length);return sig();});}
      return Promise.all([sig(),sig(),sig()]).then(function(){
        if(pend.length){var o={};Object.keys(CC.of).forEach(function(k){if(k.indexOf(kE+'|')===0)o[k]=CC.of[k];});cacheGuardar('of:'+kE,o);}
        var cnt={};nombres.forEach(function(n){cnt[n]=(porCli[n]||[]).length;});var est={};env.forEach(function(e){est[e.estado]=(est[e.estado]||0)+1;});
        return {porCliente:out,recibidos:cnt,estados:est,totalEnvios:env.length};});
    });
}
window.__app.cobrosOficialPeriodo=cobrosOficialPeriodo;
// 27-12-2026: la pantalla de cobros en teléfono (antes el resumen quedaba encimado). En computador no cambia nada.
var CSS_COB='.cbc-nav .btn-f-ghost{background:rgba(255,255,255,.08);color:#efe9d6;border-color:rgba(232,199,102,.45);box-shadow:none;backdrop-filter:none}.cbc-nav .btn-f-ghost:hover{color:#fff}'
 +'@media(max-width:900px){.cbc-g{grid-template-columns:minmax(0,1fr)!important}}'
 +'@media(max-width:760px){.cbc,.cbc-tabs{padding-left:0!important;padding-right:0!important}.cbc-tabs>div{width:auto!important}.cbc-tabs button{flex:1 1 0;padding-left:8px!important;padding-right:8px!important}'
 +'.cbc-h{padding:18px 14px 16px!important;border-radius:20px!important}.cbc-h>div:first-child>div{width:100%}'
 +'.cbc-p{display:flex!important}.cbc-p>span{flex:1 1 auto;display:flex}.cbc-p button{flex:1;padding:10px 4px!important;min-height:42px;font-size:12.5px!important}'
 +'.cbc-nav{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto;gap:8px!important}.cbc-nav.rg{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)}.cbc-nav .form-input{width:100%!important;min-width:0;min-height:44px;box-sizing:border-box;font-size:15px;padding:8px 4px;text-align:center;white-space:nowrap}.cbc-nav .btn-futurista{min-height:44px;padding:8px 10px!important;letter-spacing:1px}'
 +'.cbc-k{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:9px!important}.cbc-k>div{padding:12px 13px!important;min-width:0}.cbc-k>div:first-child{grid-column:1/-1}.cbc-k>div:first-child>div:nth-child(2){font-size:42px!important}.cbc-k>div>div:nth-child(2){font-size:28px!important}'
 +'.cbc-t{gap:8px!important}.cbc-t>.form-input{max-width:none!important;flex:1 1 100%;min-height:44px;font-size:16px}.cbc-t>button{flex:1 1 0;min-height:42px;padding-left:4px!important;padding-right:4px!important;white-space:nowrap}.cbc-t>.btn-futurista{flex:1 1 calc(50% - 8px)}.cbc-t>div{flex:1 1 100%}.cbc-t>div>button{flex:1;min-height:40px}.cbc-t>.cbc-sep{display:none}}';
function CobrosConCalendario(p){
  var _v=React.useState('cobros'),v=_v[0],setV=_v[1];
  var Cal=window.CalendarioCobros;
  var puedeCal=p.esSuperAdmin&&typeof Cal==='function';
  var btn=function(k,t){var a=v===k;return React.createElement('button',{key:k,type:'button',onClick:function(){setV(k);},style:{padding:'10px 18px',borderRadius:10,border:'none',cursor:'pointer',fontWeight:800,fontSize:13,letterSpacing:.4,background:a?'linear-gradient(135deg,#e8c766,#b08a2e)':'transparent',color:a?'#1a1d13':'#e9e4d2',boxShadow:a?'0 6px 14px rgba(200,168,75,.35)':'none'}},t);};
  return React.createElement('div',null,
    puedeCal&&React.createElement('div',{className:'cbc-tabs',style:{padding:'0 20px'}},React.createElement('div',{style:{display:'flex',gap:4,padding:4,marginBottom:16,borderRadius:14,background:'linear-gradient(180deg,#2f3325,#1c1f15)',boxShadow:'0 10px 20px -12px rgba(20,22,15,.6)',width:'fit-content'}},btn('cobros','Cobros del período'),btn('calendario','Calendario'))),
    v==='calendario'&&puedeCal?React.createElement(Cal,{clientes:p.clientes,usuario:p.usuario,toast:p.toast}):React.createElement(CobrosClientesTab,{clientes:p.clientes,toast:p.toast}));
}
function CobrosClientesTab(_ref4){
  var clientes=_ref4.clientes||[], toast=_ref4.toast;
  var _tipo=React.useState('mes'); var tipoPeriodo=_tipo[0]; var setTipoPeriodo=_tipo[1];
  var _dia=React.useState(function(){return fechaHoyCL();}); var diaSel=_dia[0]; var setDiaSel=_dia[1];
  var _sem=React.useState(function(){return fechaHoyCL();}); var semSel=_sem[0]; var setSemSel=_sem[1];
  var _mes=React.useState(function(){return fechaHoyCL().slice(0,7);}); var mesSel=_mes[0]; var setMesSel=_mes[1];
  var _qui=React.useState(function(){return fechaHoyCL();}); var quiSel=_qui[0]; var setQuiSel=_qui[1];
  var _rDesde=React.useState(function(){return fechaHoyCL();}); var rangoDesde=_rDesde[0]; var setRangoDesde=_rDesde[1];
  var _rHasta=React.useState(function(){return fechaHoyCL();}); var rangoHasta=_rHasta[0]; var setRangoHasta=_rHasta[1];
  var _env=React.useState([]); var envios=_env[0]; var setEnvios=_env[1];
  var _carg=React.useState(false); var cargando=_carg[0]; var setCargando=_carg[1];
  // Verificación de piezas "Recibido vs. Retornado" -- Luis (02-10-2026): la lógica real de
  // cobro es simple ("si el cliente envía 100 y se retornan 10, se cobran 90") y necesitaba
  // tenerla disponible ACÁ, en Cobros a Clientes, en vez de tener que ir a buscarla entre las
  // 3 vistas de Gestión de Envíos (que ya está sobrecargada). Recibido = despachado en el rango
  // (fecha de recepción, igual que 'envios'/'resumen' de abajo). Retornado = NO por fecha de
  // despacho, sino por la fecha en que ese código quedó en estado Retorno DENTRO del rango
  // pedido (mismo mecanismo ya probado -- fetchPorFechaRealDeEstado -- que usa Gestión de
  // Envíos para "Resuelto en el período"), que es exactamente el criterio que Luis describió.
  // Esta tabla es solo un conteo de PIEZAS para cuadrar rápido a simple vista -- no reemplaza
  // el cálculo de $ con tarifas de la tabla de abajo ni el Recibo de Cobro oficial.
  var _ret=React.useState([]); var retornos=_ret[0]; var setRetornos=_ret[1];
  var _cargRet=React.useState(false); var cargandoRetornos=_cargRet[0]; var setCargandoRetornos=_cargRet[1];

  function fmtCorta(f){return new Date(f+'T12:00:00').toLocaleDateString('es-CL');}

  function rangoActivo(){
    if(tipoPeriodo==='dia')return{desde:diaSel,hasta:diaSel,label:'Día '+fmtCorta(diaSel)};
    if(tipoPeriodo==='semana'){
      var d=new Date(semSel+'T12:00:00');
      var lunes=new Date(d);lunes.setDate(d.getDate()-((d.getDay()+6)%7));
      var sabado=new Date(lunes);sabado.setDate(lunes.getDate()+6); // 08-11-2026: semana de lunes a domingo, igual que el pago
      var desde=fechaHoyCL(lunes),hasta=fechaHoyCL(sabado);
      return{desde:desde,hasta:hasta,label:'Semana '+fmtCorta(desde)+' al '+fmtCorta(hasta)};
    }
    if(tipoPeriodo==='quincena'){
      var pq=quiSel.split('-');var yq=+pq[0],mq=+pq[1],dq=+pq[2];var mmq=pq[0]+'-'+pq[1];
      var udq=new Date(yq,mq,0).getDate();
      var dQ=dq<=15?mmq+'-01':mmq+'-16',hQ=dq<=15?mmq+'-15':mmq+'-'+String(udq).padStart(2,'0');
      var nmq=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
      return{desde:dQ,hasta:hQ,label:(dq<=15?'1ª':'2ª')+' quincena '+nmq[mq-1]+' '+yq};
    }
    if(tipoPeriodo==='mes'){
      var partes=mesSel.split('-');var y=+partes[0],m=+partes[1];
      var desde=mesSel+'-01';
      var ultimoDia=new Date(y,m,0).getDate();
      var hasta=mesSel+'-'+String(ultimoDia).padStart(2,'0');
      var nombresMes=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
      return{desde:desde,hasta:hasta,label:nombresMes[m-1]+' '+y};
    }
    return{desde:rangoDesde,hasta:rangoHasta,label:fmtCorta(rangoDesde)+' al '+fmtCorta(rangoHasta)};
  }

  var periodo=rangoActivo();
  var _recE=React.useState(0),recEnv=_recE[0],setRecEnv=_recE[1];
  var _pes=React.useState(null),modPes=_pes[0],setModPes=_pes[1];

  // 14-12-2026: caché de la sesión (sobrevive si la pantalla se vuelve a montar al minimizar o cambiar de pestaña).
  // Con datos guardados se muestran al instante y se refrescan en segundo plano solo si tienen más de 3 minutos.
  // 14-12-2026: CACHÉ PERSISTENTE (IndexedDB del navegador): los envíos del período y el cálculo de cada cliente quedan
  // guardados; al recargar la página se muestran al instante y solo se piden a la base los envíos que CAMBIARON desde la
  // última vez (updated_at). Solo se recalculan los clientes cuyos datos cambiaron. "Actualizar" fuerza todo de nuevo.
  var CC=window.__cobrosCache=window.__cobrosCache||{env:{},of:{}};
  var CAMPOS_ENV='id,codigo,cliente,fecha,estado,comuna,peso,tuvo_siniestro,seccion,monto,updated_at';
  React.useEffect(function(){
    var cancelado=false;var kE=periodo.desde+'|'+periodo.hasta;var mem=CC.env[kE];var forzar=!!(mem&&mem.forzar);
    function maxUpd(L){var m='';(L||[]).forEach(function(x){if(x.updated_at&&x.updated_at>m)m=x.updated_at;});return m;}
    function completo(){if(!cancelado&&!(mem&&mem.data))setCargando(true);
      return fetchPorDiasParalelo(periodo.desde,periodo.hasta,function(fecha,cursor,limite){
        return db.from('envios').select(CAMPOS_ENV).neq('estado','eliminado').eq('fecha',fecha).gt('id',cursor).order('id',{ascending:true}).limit(limite);
      }).then(function(data){data=data||[];var prev=mem&&mem.data;
        CC.env[kE]={data:data,sync:maxUpd(data)||new Date().toISOString(),ts:Date.now()};cacheGuardar('env:'+kE,CC.env[kE]);
        if(!cancelado){if(!(prev&&huellaEnvios(prev)===huellaEnvios(data)))setEnvios(data);setCargando(false);}});}
    function delta(base){var desde=new Date(new Date(base.sync).getTime()-5*60000).toISOString();var out=[];
      function pag(i){return db.from('envios').select(CAMPOS_ENV).gt('updated_at',desde).order('updated_at',{ascending:true}).range(i,i+999).then(function(r){
        if(r.error)throw r.error;out=out.concat(r.data||[]);if((r.data||[]).length===1000){if(out.length>=20000)return null;return pag(i+1000);}return out;});}
      return pag(0).then(function(L){if(L===null)return completo();
        var mapa={};base.data.forEach(function(e){mapa[e.codigo]=e;});var cambio=false;
        L.forEach(function(e){var dentro=e.fecha>=periodo.desde&&e.fecha<=periodo.hasta&&e.estado!=='eliminado';var ant=mapa[e.codigo];
          if(dentro){if(!ant||ant.estado!==e.estado||ant.comuna!==e.comuna||ant.peso!==e.peso||ant.seccion!==e.seccion||ant.tuvo_siniestro!==e.tuvo_siniestro||ant.monto!==e.monto||ant.cliente!==e.cliente||ant.fecha!==e.fecha)cambio=true;mapa[e.codigo]=e;}
          else if(ant){delete mapa[e.codigo];cambio=true;}});
        var data=cambio?Object.keys(mapa).map(function(k){return mapa[k];}):base.data;
        return contarPeriodo(periodo.desde,periodo.hasta).then(function(n){if(n!==null&&n!==data.length)return completo();
        CC.env[kE]={data:data,sync:maxUpd(L)>base.sync?maxUpd(L):base.sync,ts:Date.now()};cacheGuardar('env:'+kE,CC.env[kE]);
        if(!cancelado){if(cambio)setEnvios(data);setCargando(false);}});});}
    (forzar?Promise.resolve(null):(mem&&mem.data?Promise.resolve(mem):Promise.all([cacheLeer('env:'+kE),cacheLeer('of:'+kE)]).then(function(x){if(x[1])Object.assign(CC.of,x[1]);return x[0];})))
      .then(function(base){if(cancelado)return;
        if(base&&base.data&&base.sync){CC.env[kE]=base;setEnvios(base.data);setCargando(false);return delta(base);}
        return completo();})
      .catch(function(e){console.warn('Error cargando envíos para Cobros a Clientes:',e&&e.message);if(!cancelado)setCargando(false);});
    return function(){cancelado=true;};
  },[periodo.desde,periodo.hasta,recEnv]);
  function guardarOficialCache(){var kE=periodo.desde+'|'+periodo.hasta;clearTimeout(guardarOficialCache.t);guardarOficialCache.t=setTimeout(function(){var o={};Object.keys(CC.of).forEach(function(k){if(k.indexOf(kE+'|')===0)o[k]=CC.of[k];});cacheGuardar('of:'+kE,o);},800);}

  // FIX 2026-10-03 (Secciones): tarifas de sección configuradas por cliente (ver
  // secciones_tarifa_cliente) -- se cargan una sola vez, no por período, porque son pocas filas y
  // así este resumen queda alineado con generarReciboCobro (index.html) sin depender de volver a
  // pedirlas cada vez que cambia el rango de fechas.
  var _uSecCli=React.useState({}),tarifasSeccionPorCliente=_uSecCli[0],setTarifasSeccionPorCliente=_uSecCli[1];
  React.useEffect(function(){
    var cancelado=false;
    db.from('secciones_tarifa_cliente').select('cliente_nombre,seccion_nombre,tarifa').then(function(res){
      if(cancelado)return;
      var mapa={};
      (res.data||[]).forEach(function(s){
        if(!mapa[s.cliente_nombre])mapa[s.cliente_nombre]={};
        mapa[s.cliente_nombre][s.seccion_nombre]=s.tarifa;
      });
      setTarifasSeccionPorCliente(mapa);
    }).catch(function(e){console.warn('Error cargando tarifas de sección por cliente:',e.message);});
    return function(){cancelado=true;};
  },[]);

  React.useEffect(function(){
    var cancelado=false;
    setCargandoRetornos(true);
    fetchPorFechaRealDeEstado('retorno',periodo.desde,periodo.hasta,'codigo,cliente,fecha')
      .then(function(data){if(!cancelado){setRetornos(data||[]);setCargandoRetornos(false);}})
      .catch(function(e){console.warn('Error cargando retornos (fecha real) para Cobros a Clientes:',e.message);if(!cancelado){setRetornos([]);setCargandoRetornos(false);}});
    return function(){cancelado=true;};
  },[periodo.desde,periodo.hasta]);

  // 21-12-2026: clientes desactivados en Gestión de Clientes no aparecen en Cobros a Clientes.
  var resumen=React.useMemo(function(){var inact={};(clientes||[]).forEach(function(c){if(c&&c.activo===false)inact[String(c.nombre||'').trim().toUpperCase()]=1;});
    return calcularResumenCobrosClientes(envios,clientes,tarifasSeccionPorCliente).filter(function(r){return !inact[String(r.nombre||'').trim().toUpperCase()];});},[envios,clientes,tarifasSeccionPorCliente]);
  // ── 14-12-2026: TOTAL OFICIAL. La tarjeta ya no estima: cada cliente se calcula con generarReciboCobro
  // en modo 'calculo' (el MISMO cálculo del Detalle de cobro: tarifas por tipo, secciones, IVA, siniestros
  // descontados del período, retiros del período y ajuste por cancelados de períodos ya pagados). Se
  // recalcula cada vez que se abre o cambia el período, así el cobro refleja el estado actual de cada envío.
  var _uSinCli=React.useState({}),sinPorCliente=_uSinCli[0],setSinPorCliente=_uSinCli[1];var _sOk=React.useState(false),sinOk=_sOk[0],setSinOk=_sOk[1];
  var _of=React.useState({}),oficial=_of[0],setOficial=_of[1];
  var _ofT=React.useState(0),ofTick=_ofT[0],setOfTick=_ofT[1];
  var _ofP=React.useState(''),ofProg=_ofP[0],setOfProg=_ofP[1];
  var _est=React.useState({}),estados=_est[0],setEstados=_est[1];
  var _busyC=React.useState({}),busyCli=_busyC[0],setBusyCli=_busyC[1];
  var rangoCobro={desde:periodo.desde,hasta:periodo.hasta};
  var _cobRet=React.useState({}); var cobRetOver=_cobRet[0]; var setCobRetOver=_cobRet[1];
  function cliDataDe(nombre){var c=(clientes||[]).find(function(c){return c.nombre===nombre;})||{};if(cobRetOver[nombre]!==undefined)c=Object.assign({},c,{cobra_retiros:cobRetOver[nombre],cobraRetiros:cobRetOver[nombre]});return c;}
  function cobraRetirosDe(nombre){var c=cliDataDe(nombre);return !(c.cobra_retiros===false||c.cobraRetiros===false);}
  function toggleCobraRetiros(nombre){var nv=!cobraRetirosDe(nombre);var c=(clientes||[]).find(function(x){return x.nombre===nombre;});
    setCobRetOver(function(o){var x=Object.assign({},o);x[nombre]=nv;return x;});
    var q=c&&c.id?db.from('clientes').update({cobra_retiros:nv}).eq('id',c.id):db.from('clientes').update({cobra_retiros:nv}).eq('nombre',nombre);
    q.then(function(r){if(r.error){toast&&toast('No se guardó: '+r.error.message);setCobRetOver(function(o){var x=Object.assign({},o);x[nombre]=!nv;return x;});}else{toast&&toast(nv?'Retiros se cobran a '+nombre:'Retiros no se cobran a '+nombre);}});
  }
  function enviosDeNombre(nombre){return envios.filter(function(e){return (e.cliente||'Sin cliente')===nombre;});}
  function calcularOficial(nombre){
    return generarReciboCobro(nombre,enviosDeNombre(nombre),periodo.label,cliDataDe(nombre),undefined,undefined,'calculo','Detalle de Cobro',undefined,rangoCobro)
      .then(function(res){return res&&res.calculo?Object.assign({},res.calculo,{ajusteAutoDetalle:res.ajusteAutoDetalle||[]}):null;});
  }
  // Huella de lo que entra al cálculo de un cliente: sus envíos (código, estado, comuna, peso, sección), su tarifa y el período.
  // Si la huella no cambió, se usa el resultado ya calculado: no se vuelve a calcular al minimizar o volver a la pantalla.
  function huellaCliente(nombre){return huellaCobro(periodo.desde,periodo.hasta,cliDataDe(nombre),tarifasSeccionPorCliente[nombre]||{},sinPorCliente[String(nombre||'').trim().toUpperCase()],enviosDeNombre(nombre));}
  React.useEffect(function(){
    if(cargando||!sinOk)return;var vivo=true;
    var nombres=resumen.filter(function(r){return r.total>0;}).map(function(r){return r.nombre;});
    var listos={},pend=[];nombres.forEach(function(n){var k=periodo.desde+'|'+periodo.hasta+'|'+n;var c=CC.of[k];var fp=huellaCliente(n);if(c&&c.fp===fp&&c.res&&!c.res.error)listos[n]=c.res;else pend.push({n:n,k:k,fp:fp});});
    setOficial(function(o){var x={};nombres.forEach(function(n){if(listos[n])x[n]=listos[n];else if(o[n]&&!o[n].error)x[n]=o[n];});return x;});
    if(!pend.length){setOfProg('');return function(){vivo=false;};}
    var i=0,hechos=0;
    function sig(){if(!vivo||i>=pend.length)return Promise.resolve();var p=pend[i++];
      return calcularOficial(p.n).then(function(c){hechos++;if(c){CC.of[p.k]={fp:p.fp,res:c};guardarOficialCache();}if(!vivo)return;setOfProg(hechos<pend.length?hechos+' de '+pend.length:'');setOficial(function(o){var x=Object.assign({},o);x[p.n]=c||{error:true};return x;});},
        function(){if(!vivo)return;hechos++;setOficial(function(o){var x=Object.assign({},o);x[p.n]={error:true};return x;});}).then(sig);}
    setOfProg('0 de '+pend.length);
    Promise.all([sig(),sig(),sig()]);
    return function(){vivo=false;};
  },[cargando,envios,clientes,tarifasSeccionPorCliente,ofTick,sinOk,sinPorCliente,cobRetOver]);
  function recalcularCliente(nombre){calcularOficial(nombre).then(function(c){if(c){CC.of[periodo.desde+'|'+periodo.hasta+'|'+nombre]={fp:huellaCliente(nombre),res:c};guardarOficialCache();setOficial(function(o){var x=Object.assign({},o);x[nombre]=c;return x;});}});}
  React.useEffect(function(){var vivo=true;
    db.from('cobros_cliente_estado').select('*').eq('desde',periodo.desde).eq('hasta',periodo.hasta).then(function(r){if(!vivo)return;var m={};(r.data||[]).forEach(function(x){m[x.cliente]=x;});setEstados(m);});
    cargarFacturas();
    return function(){vivo=false;};
  },[periodo.desde,periodo.hasta]);
  // 16-12-2026: deudas del cliente descontadas en una liquidación de Por cobrar (abonos a este cobro).
  var _abn=React.useState({}),abonos=_abn[0],setAbonos=_abn[1];
  function normAb(t){return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(spa|ltda|limitada|eirl)\b/g,'').replace(/[^a-z0-9]/g,'');}
  React.useEffect(function(){var vivo=true;
    db.from('liquidaciones_cobro').select('numero,cliente,fecha,descuento_deuda,descuento_concepto,descuento_desde,descuento_hasta').gt('descuento_deuda',0).lte('descuento_desde',periodo.hasta).gte('descuento_hasta',periodo.desde)
      .then(function(r){if(!vivo)return;var m={};(r.data||[]).forEach(function(x){var k=normAb(x.cliente);(m[k]=m[k]||[]).push(x);});setAbonos(m);},function(){});
    return function(){vivo=false;};},[periodo.desde,periodo.hasta]);
  function quienSoy(){return ((window.__app||{}).perfil||{}).nombre||'Administración';}
  function guardarEstado(nombre,cambios){
    var fila=Object.assign({cliente:nombre,desde:periodo.desde,hasta:periodo.hasta,periodo_label:periodo.label,updated_at:new Date().toISOString()},cambios);
    return db.from('cobros_cliente_estado').upsert(fila,{onConflict:'cliente,desde,hasta'}).select().single().then(function(r){
      if(r.error)throw r.error;setEstados(function(m){var x=Object.assign({},m);x[nombre]=r.data;return x;});return r.data;});
  }
  // 18-12-2026: factura del cobro. Franja roja = falta factura; verde = cargada. El cliente la ve y descarga en su portal.
  var _fac=React.useState({}),facturas=_fac[0],setFacturas=_fac[1];var _fb=React.useState({}),facBusy=_fb[0],setFacBusy=_fb[1];
  function slugCli(n){return String(n||'').toUpperCase().trim().replace(/[^A-Z0-9]+/g,'_');}
  function cargarFacturas(){db.from('facturas_cliente').select('*').eq('desde',periodo.desde).eq('hasta',periodo.hasta).order('id').then(function(r){var m={};(r.data||[]).forEach(function(x){var k=String(x.cliente).toUpperCase().trim();(m[k]=m[k]||[]).push(x);});setFacturas(m);});}
  function facDe(n){return facturas[String(n).toUpperCase().trim()]||[];}
  // Lee el total de la factura (PDF con texto). Busca montos junto a "TOTAL" y toma el mayor; si no hay, null.
  function leerTotalFactura(f){if(f.type!=='application/pdf'||!window.pdfjsLib)return Promise.resolve(null);
    window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    return f.arrayBuffer().then(function(buf){return window.pdfjsLib.getDocument({data:buf}).promise;}).then(function(pdf){var ps=[];for(var i=1;i<=Math.min(pdf.numPages,3);i++)ps.push(pdf.getPage(i).then(function(pg){return pg.getTextContent();}).then(function(tc){return tc.items.map(function(it){return it.str;}).join(' ');}));return Promise.all(ps);})
      .then(function(tx){var t=tx.join(' \n ').replace(/\s+/g,' ');var num=function(x){return +String(x).replace(/\$|\s/g,'').replace(/\./g,'').replace(',','.');};
        var re=/TOTAL(?!\s*NETO|\s*EXENTO|\s*IVA)[^0-9$]{0,25}\$?\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{4,})/gi,m,c=[];while((m=re.exec(t)))c.push(num(m[1]));
        if(!c.length){var r2=/\$\s*([0-9]{1,3}(?:\.[0-9]{3})+)/g;while((m=r2.exec(t)))c.push(num(m[1]));}
        c=c.filter(function(x){return x>0&&x<1e10;});return c.length?Math.max.apply(null,c):null;}).catch(function(){return null;});}
  function confirmarFactura(f){db.from('facturas_cliente').update({confirmada:true,confirmada_por:quienSoy()}).eq('id',f.id).then(function(r){if(r.error){toast&&toast('No se pudo: '+r.error.message);return;}toast&&toast('Monto de la factura confirmado');cargarFacturas();});}
  function subirFactura(nombre,files){files=Array.prototype.filter.call(files||[],function(f){return f&&(f.type==='application/pdf'||/^image\//.test(f.type));});if(!files.length){toast&&toast('Elige el PDF (o imagen) de la factura');return;}
    setFacBusy(function(b){var x=Object.assign({},b);x[nombre]=true;return x;});
    Promise.all(files.map(function(f,i){var ext=f.type==='application/pdf'?'pdf':(f.type.split('/')[1]||'png').replace('jpeg','jpg');var path=slugCli(nombre)+'/'+periodo.desde+'_'+periodo.hasta+'/'+Date.now()+'_'+i+'.'+ext;
      return db.storage.from('facturas-clientes').upload(path,f,{contentType:f.type,upsert:false}).then(function(r){if(r.error)throw r.error;
        return leerTotalFactura(f).then(function(ml){var esp=(oficial[nombre]&&!oficial[nombre].error)?Math.round(oficial[nombre].totalAPagar):null;
          return db.from('facturas_cliente').insert({cliente:nombre,desde:periodo.desde,hasta:periodo.hasta,path:path,nombre:f.name||('factura.'+ext),tipo:f.type,monto:esp,monto_leido:ml,confirmada:!!(ml!=null&&esp!=null&&Math.abs(ml-esp)<=1)}).then(function(r2){if(r2.error)throw r2.error;});});});}))
    .then(function(){toast&&toast('Factura cargada: '+nombre+'. Ya la ve en su portal.');cargarFacturas();},function(e){toast&&toast('No se pudo cargar la factura: '+(e.message||e));})
    .then(function(){setFacBusy(function(b){var x=Object.assign({},b);delete x[nombre];return x;});});}
  function verFactura(f){var w=window.open('','_blank');db.storage.from('facturas-clientes').createSignedUrl(f.path,600).then(function(r){if(r.error||!r.data){if(w)w.close();toast&&toast('No se pudo abrir la factura');return;}if(w)w.location.href=r.data.signedUrl;else window.location.href=r.data.signedUrl;});}
  function quitarFactura(f){db.from('facturas_cliente').delete().eq('id',f.id).then(function(r){if(r.error){toast&&toast('No se pudo quitar: '+r.error.message);return;}db.storage.from('facturas-clientes').remove([f.path]).then(function(){});toast&&toast('Factura quitada');cargarFacturas();});}
  function datosFactura(r){var c=cliDataDe(r.nombre);var of=oficial[r.nombre];
    var campos=[['Razón social',c.razon_social||r.nombre],['RUT',c.rut],['Giro',c.giro],['Dirección',[c.direccion,c.comuna,c.ciudad].filter(Boolean).join(', ')],['Correo facturación',c.correo_facturacion||c.email],
      ['Detalle','Servicio de despacho de última milla, período '+String(periodo.desde).split('-').reverse().join('-')+' al '+String(periodo.hasta).split('-').reverse().join('-')],
      ['Neto',of&&!of.error?String(Math.round(of.totalNeto!=null?of.totalNeto:(of.neto||0))):''],['Total',of&&!of.error?String(Math.round(of.totalAPagar)):'']];
    function copiar(t){try{navigator.clipboard.writeText(t).then(function(){toast&&toast('Copiado');},function(){toast&&toast('No se pudo copiar');});}catch(e){toast&&toast('No se pudo copiar');}}
    var faltan=['RUT','Giro','Dirección'].filter(function(k){var x=campos.find(function(cc){return cc[0]===k;});return !x[1];});
    return h('details',{style:{marginBottom:10,borderRadius:12,border:'1px solid rgba(58,61,46,.14)',background:'rgba(255,255,255,.7)',padding:'6px 10px'}},
      h('summary',{style:{cursor:'pointer',fontSize:11,fontWeight:800,letterSpacing:1.1,textTransform:'uppercase',color:'var(--text-soft)'}},'Datos para la factura'+(faltan.length?' · faltan '+faltan.join(', ').toLowerCase():'')),
      h('div',{style:{marginTop:6}},campos.map(function(x){return h('div',{key:x[0],style:{display:'flex',alignItems:'center',gap:8,padding:'4px 0',borderTop:'1px dashed rgba(58,61,46,.12)',fontSize:12.5}},
          h('span',{style:{width:118,flex:'none',color:'var(--text-soft)',fontWeight:700}},x[0]),h('span',{style:{flex:1,fontWeight:700,wordBreak:'break-word',color:x[1]?'var(--dark)':'#b03030'}},x[1]?(x[0]==='Neto'||x[0]==='Total'?fmt(+x[1]):x[1]):'Falta en la ficha'),
          x[1]?h('button',{type:'button',onClick:function(){copiar(x[1]);},style:{border:'1px solid rgba(200,168,75,.6)',background:'#fff',borderRadius:8,padding:'2px 8px',fontSize:11,fontWeight:800,cursor:'pointer',color:'#7a5a10'}},'Copiar'):null);}),
        h('button',{type:'button',onClick:function(){copiar(campos.filter(function(x){return x[1];}).map(function(x){return x[0]+': '+(x[0]==='Neto'||x[0]==='Total'?fmt(+x[1]):x[1]);}).join('\n'));},style:{marginTop:6,border:0,background:'#3A3D2E',color:'#f1ecda',borderRadius:8,padding:'5px 12px',fontSize:11.5,fontWeight:800,cursor:'pointer'}},'Copiar todo')));}
  function franjaFactura(r){var L=facDe(r.nombre);var ok=L.length>0;var busy=!!facBusy[r.nombre];var idIn='facin-'+r.nombre.replace(/[^A-Za-z0-9]/g,'_');
    var esp=(oficial[r.nombre]&&!oficial[r.nombre].error)?Math.round(oficial[r.nombre].totalAPagar):null;
    var sumL=L.reduce(function(a,f){return a+(+f.monto_leido||0);},0);var alerta=ok&&!L.every(function(f){return f.confirmada;})&&!(esp!=null&&L.every(function(f){return f.monto_leido!=null;})&&Math.abs(sumL-esp)<=1);
    var noLeida=L.filter(function(f){return f.monto_leido==null;}).length;
    // 18-12-2026: clientes quincenales suben varias facturas: se suman y se comparan con el total del período
    var parcial=alerta&&!noLeida&&esp!=null&&sumL<esp-1;
    return h('div',{onDragOver:function(e){e.preventDefault();},onDrop:function(e){e.preventDefault();subirFactura(r.nombre,e.dataTransfer.files);},onPaste:function(e){var it=(e.clipboardData&&e.clipboardData.files)||[];if(it.length){e.preventDefault();subirFactura(r.nombre,it);}},tabIndex:0,
      style:{margin:'-16px -16px 14px',padding:'8px 16px',borderRadius:'20px 20px 0 0',background:alerta?'linear-gradient(90deg,#b8740f,#d99a22)':ok?'linear-gradient(90deg,#1f8a52,#2e9d5f)':'linear-gradient(90deg,#b8322b,#d2473c)',color:'#fff',display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',outline:'none'}},
      h('span',{style:{fontSize:11,fontWeight:900,letterSpacing:1.3,textTransform:'uppercase'}},busy?'Leyendo y subiendo factura…':parcial?'Facturado en parte':alerta?'Revisar monto de la factura':ok?(L.length>1?L.length+' facturas cargadas':'Factura cargada'):'Falta la factura'),
      alerta?h('div',{style:{flexBasis:'100%',fontSize:12,fontWeight:700,lineHeight:1.4}},
        parcial?('Facturado '+fmt(sumL)+' de '+fmt(esp)+' · falta '+fmt(esp-sumL)+'. Sube la otra factura o confirma. '):
        (noLeida?'No pude leer el total de '+(noLeida>1?noLeida+' facturas':'la factura'):(L.length>1?'Las '+L.length+' facturas suman '+fmt(sumL):'La factura dice '+fmt(sumL)))+(esp!=null?' · el cobro es '+fmt(esp):'')+'. ',
        h('button',{type:'button',onClick:function(){L.forEach(function(f){if(!f.confirmada)confirmarFactura(f);});},style:{background:'#fff',color:'#8a5a06',border:0,borderRadius:999,padding:'3px 12px',fontWeight:900,fontSize:11.5,cursor:'pointer',fontFamily:'inherit',marginLeft:4}},'Confirmo que el monto es correcto')):null,
      ok?L.map(function(f){return h('span',{key:f.id,style:{display:'flex',gap:8,alignItems:'center',fontSize:11.5,fontWeight:700}},
        h('button',{type:'button',onClick:function(){verFactura(f);},style:{background:'rgba(255,255,255,.18)',border:0,color:'#fff',borderRadius:999,padding:'2px 10px',fontWeight:800,fontSize:11.5,cursor:'pointer',fontFamily:'inherit'}},'Ver'+(f.monto_leido!=null?' '+fmt(f.monto_leido):'')),
        h('button',{type:'button',onClick:function(){quitarFactura(f);},style:{background:'none',border:0,color:'rgba(255,255,255,.85)',fontWeight:800,fontSize:11,cursor:'pointer',fontFamily:'inherit',textDecoration:'underline'}},'Quitar'));}):null,
      h('label',{htmlFor:idIn,style:{marginLeft:'auto',fontSize:11.5,fontWeight:900,cursor:'pointer',background:'rgba(255,255,255,.2)',borderRadius:999,padding:'3px 12px'}},ok?'Agregar':'Cargar factura'),
      h('input',{id:idIn,type:'file',accept:'application/pdf,image/*',style:{display:'none'},onChange:function(e){subirFactura(r.nombre,e.target.files);e.target.value='';}}));}
  // 16-12-2026: comprobante de pago del cliente en su tarjeta (subir, arrastrar o pegar con Ctrl+V). Bucket privado comprobantes-cobro.
  var _cpb=React.useState({}),compBusy=_cpb[0],setCompBusy=_cpb[1];
  function subirComprobantes(nombre,files){files=Array.prototype.filter.call(files||[],function(f){return f&&(/^image\//.test(f.type)||f.type==='application/pdf');});
    if(!files.length){toast&&toast('Pega o elige una imagen o PDF del comprobante');return;}
    setCompBusy(function(b){var x=Object.assign({},b);x[nombre]=true;return x;});
    var base='cobro-cliente/'+String(nombre).replace(/[^A-Za-z0-9]+/g,'_')+'/'+periodo.desde+'_'+periodo.hasta+'/';
    Promise.all(files.map(function(f,i){var ext=f.type==='application/pdf'?'pdf':(f.type.split('/')[1]||'png').replace('jpeg','jpg');var path=base+Date.now()+'_'+i+'.'+ext;
      return db.storage.from('comprobantes-cobro').upload(path,f,{contentType:f.type,upsert:false}).then(function(r){if(r.error)throw r.error;return {path:path,tipo:f.type,nombre:f.name||('comprobante.'+ext),at:new Date().toISOString(),por:quienSoy()};});}))
    .then(function(nuevos){var prev=((estados[nombre]||{}).comprobantes)||[];return guardarEstado(nombre,{comprobantes:prev.concat(nuevos)});})
    .then(function(){toast&&toast('Comprobante guardado: '+nombre);},function(e){toast&&toast('No se pudo guardar el comprobante: '+(e.message||e));})
    .then(function(){setCompBusy(function(b){var x=Object.assign({},b);delete x[nombre];return x;});});}
  function verComprobante(c){var w=window.open('','_blank');db.storage.from('comprobantes-cobro').createSignedUrl(c.path,600).then(function(r){if(r.error||!r.data){if(w)w.close();toast&&toast('No se pudo abrir el comprobante');return;}if(w)w.location.href=r.data.signedUrl;else window.location.href=r.data.signedUrl;});}
  function quitarComprobante(nombre,i){var prev=(((estados[nombre]||{}).comprobantes)||[]).slice();prev.splice(i,1);guardarEstado(nombre,{comprobantes:prev}).then(function(){toast&&toast('Comprobante quitado');},function(e){toast&&toast('Error: '+(e.message||e));});}
  function slotComprobante(r){var lst=((estados[r.nombre]||{}).comprobantes)||[];var busy=!!compBusy[r.nombre];var idIn='cmpin-'+r.nombre.replace(/[^A-Za-z0-9]/g,'_');
    return h('div',{tabIndex:0,title:'Haz clic aquí y pega con Ctrl+V, arrastra el archivo o elígelo',
      onPaste:function(e){var it=(e.clipboardData&&e.clipboardData.files)||[];if(it.length){e.preventDefault();subirComprobantes(r.nombre,it);}},
      onDragOver:function(e){e.preventDefault();},onDrop:function(e){e.preventDefault();subirComprobantes(r.nombre,e.dataTransfer.files);},
      style:{border:'1.5px dashed '+(lst.length?'#2e9d5f':'rgba(200,168,75,.6)'),borderRadius:12,padding:'8px 10px',marginBottom:10,background:lst.length?'rgba(46,157,95,.06)':'rgba(200,168,75,.05)',outline:'none',display:'flex',flexDirection:'column',gap:6}},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}},
        h('span',{style:{fontSize:11,fontWeight:800,letterSpacing:.8,textTransform:'uppercase',color:lst.length?'#2e7d4f':'var(--text-soft)'}},busy?'Subiendo…':(lst.length?'Comprobante de pago ('+lst.length+')':'Comprobante de pago')),
        h('label',{htmlFor:idIn,style:{fontSize:11.5,fontWeight:800,color:'#8a6d1f',cursor:'pointer'}},'Cargar'),
        h('input',{id:idIn,type:'file',accept:'image/*,application/pdf',multiple:true,style:{display:'none'},onChange:function(e){var f=e.target.files;subirComprobantes(r.nombre,f);e.target.value='';}})),
      lst.length?lst.map(function(c,i){return h('div',{key:c.path,style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,fontSize:11.5}},
          h('button',{type:'button',onClick:function(){verComprobante(c);},style:{background:'none',border:0,padding:0,color:'#2b5c8c',fontWeight:700,cursor:'pointer',textAlign:'left',fontFamily:'inherit',fontSize:11.5}},(c.tipo==='application/pdf'?'PDF':'Imagen')+' · '+new Date(c.at).toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' · '+(c.por||'')),
          h('button',{type:'button',onClick:function(){quitarComprobante(r.nombre,i);},style:{background:'none',border:0,color:'#b03030',fontWeight:800,cursor:'pointer',fontSize:11,fontFamily:'inherit'}},'Quitar'));}):
        h('div',{style:{fontSize:11.5,color:'var(--text-soft)'}},window.matchMedia('(max-width:760px)').matches?'Toca Cargar para subir la foto o el PDF.':'Haz clic aquí y pega con Ctrl+V, arrastra la imagen o PDF, o usa Cargar.'));}
  function marcarPagado(nombre){
    var of=oficial[nombre];if(!of||of.error){toast&&toast('Espera a que termine el cálculo del cobro');return;}
    var es=estados[nombre]||{};setBusyCli(function(b){var x=Object.assign({},b);x[nombre]=true;return x;});
    var fin=function(msg){setBusyCli(function(b){var x=Object.assign({},b);delete x[nombre];return x;});if(msg)toast&&toast(msg);};
    if(es.pagado){
      (es.recibo_id?db.from('recibos_cobro').delete().eq('id',es.recibo_id):Promise.resolve({})).then(function(){
        return guardarEstado(nombre,{pagado:false,pagado_at:null,pagado_por:null,total_pagado:null,detalle:null,recibo_id:null});
      }).then(function(){fin('Pago quitado: '+nombre+' vuelve a pendiente');},function(e){fin('No se pudo quitar el pago: '+(e.message||e));});
      return;}
    var envs=enviosDeNombre(nombre);var dias=Array.from(new Set(envs.map(function(e){return e.fecha;}).filter(Boolean))).sort();
    db.from('recibos_cobro').insert({cliente:nombre,dias:dias,periodo_label:periodo.label+' (pagado)',total_envios:of.envios,total_entregados:of.entregados,
      efectividad:of.envios?Math.round(of.entregados/of.envios*1000)/10:0,generado_por:quienSoy(),ajuste_monto:0,ajuste_nota:null,
      ajuste_auto_monto:of.ajusteAutoMonto||0,ajuste_auto_detalle:of.ajusteAutoDetalle||[]}).select('id').single().then(function(r){
      if(r.error)throw r.error;
      var det=Object.assign({},of);delete det.ajusteAutoDetalle;
      return guardarEstado(nombre,{pagado:true,pagado_at:new Date().toISOString(),pagado_por:quienSoy(),total_pagado:of.totalAPagar,detalle:det,recibo_id:r.data.id});
    }).then(function(){fin('Pagado: '+nombre+' · '+('$'+Math.round(of.totalAPagar).toLocaleString('es-CL')));},function(e){fin('No se pudo marcar el pago: '+(e.message||e));});
  }
  function enviarWhatsApp(nombre){
    var of=oficial[nombre];if(!of||of.error){toast&&toast('Espera a que termine el cálculo del cobro');return;}
    var w=window.open('','_blank');var es=estados[nombre]||{};var cd=cliDataDe(nombre);
    var clave=(es.link&&(String(es.link).match(/[?&]d=([A-Za-z0-9_-]+)/)||[])[1])||(function(){var a=new Uint8Array(18);crypto.getRandomValues(a);return Array.from(a).map(function(b){return ('0'+b.toString(16)).slice(-2);}).join('');})();
    var url='https://sistema.transpgso.cl/cobro/?d='+clave;
    setBusyCli(function(b){var x=Object.assign({},b);x[nombre]=true;return x;});
    generarReciboCobro(nombre,enviosDeNombre(nombre),periodo.label,cd,undefined,undefined,'html','Detalle de Cobro',undefined,rangoCobro).then(function(res){
      if(!res||!res.html)throw new Error('No se pudo armar el detalle');
      return db.storage.from('cobros-detalle').upload(clave+'.html',new Blob([res.html],{type:'text/html;charset=utf-8'}),{upsert:true,contentType:'text/html; charset=utf-8',cacheControl:'60'});
    }).then(function(up){
      if(up.error)throw up.error;
      var tel=String(cd.contacto1_telefono||cd.contacto1Telefono||cd.telefono||'').replace(/\D/g,'');if(tel.length===9)tel='56'+tel;if(tel.length===8)tel='569'+tel;
      var saludo=String(cd.contacto1_nombre||cd.contacto1Nombre||cd.contacto||'').trim().split(' ')[0];
      var txt='Hola'+(saludo?' '+saludo:'')+', te enviamos el detalle de cobro de TransPgso de '+periodo.label+'.\n\nTotal a pagar: $'+Math.round(of.totalAPagar).toLocaleString('es-CL')+' ('+of.facturables+' envíos facturables).\n\nPuedes ver el detalle completo, envío por envío, aquí:\n'+url+'\n\nCualquier duda nos escribes. Gracias.';
      var wa='https://wa.me/'+(tel.length>=11?tel:'')+'?text='+encodeURIComponent(txt);
      if(w)w.location.href=wa;else window.open(wa,'_blank');
      return guardarEstado(nombre,{enviado_at:new Date().toISOString(),enviado_por:quienSoy(),link:url});
    }).then(function(){setBusyCli(function(b){var x=Object.assign({},b);delete x[nombre];return x;});},function(e){
      if(w)w.close();setBusyCli(function(b){var x=Object.assign({},b);delete x[nombre];return x;});toast&&toast('No se pudo preparar el enlace: '+(e.message||e));});
  }
  // Siniestros registrados del período por cliente (08-11-2026): hoja de Siniestros (confirmados, no
  // descartados, fecha del siniestro en el período) + cliente y valor desde el envío. Informativo: el
  // monto que se resta al cliente es el que se marcó "descontar a cliente" (se aplica en el Recibo de Cobro).
  React.useEffect(function(){
    var cancelado=false;
    db.from('siniestros').select('id,codigo,mensajero,fecha_siniestro,pago_cliente,descontado_cliente,descontado_cliente_valor,descontado_mensajero,descontado_mensajero_valor,confirmado,descartado,valor,valor_actualizado,cliente,nota').gte('fecha_siniestro',periodo.desde).lte('fecha_siniestro',periodo.hasta).order('fecha_siniestro',{ascending:true}).then(function(r){
      if(cancelado)return;var sins=(r.data||[]).filter(function(x){return !x.descartado;});
      if(!sins.length){setSinPorCliente({});setSinOk(true);return;}
      var cods=sins.map(function(x){return x.codigo;}),lotes=[];for(var i=0;i<cods.length;i+=150)lotes.push(cods.slice(i,i+150));
      return Promise.all(lotes.map(function(l){return db.from('envios').select('codigo,cliente,valor_siniestro').in('codigo',l);})).then(function(rs){
        if(cancelado)return;var env={};rs.forEach(function(x){(x.data||[]).forEach(function(e){env[e.codigo]=e;});});
        var m={};sins.forEach(function(x){var e=env[x.codigo]||{};var k=String(e.cliente||x.cliente||'Sin cliente').trim().toUpperCase();var vv=x.valor_actualizado!=null&&+x.valor_actualizado?+x.valor_actualizado:(x.valor!=null&&+x.valor?+x.valor:(e.valor_siniestro!=null&&+e.valor_siniestro?+e.valor_siniestro:null));(m[k]=m[k]||[]).push(Object.assign({},x,{valor:vv}));});
        setSinPorCliente(m);setSinOk(true);});
    }).catch(function(e){console.warn('Error cargando siniestros para Cobros a Clientes:',e.message);setSinOk(true);});
    return function(){cancelado=true;};
  },[periodo.desde,periodo.hasta]);
  // 11-12-2026: gestionar desde la tarjeta del cliente qué siniestros se le descuentan (mismo criterio
  // que el Archivo de Pago: "Descuento de la facturación" marca descontado_cliente con su valor, que
  // es lo que resta el Recibo de Cobro). Nada es automático: lo decide quien cobra.
  function sinCliSet(cliK,x,nuevo){var nmP=(resumen.find(function(z){return String(z.nombre||'').trim().toUpperCase()===cliK;})||{}).nombre;if(nmP&&(estados[nmP]||{}).pagado){toast&&toast('El cobro de '+nmP+' está pagado: sus siniestros quedan cerrados. Quita el pagado para modificarlos.');return;}
    var quien=((window.__app||{}).perfil||{}).nombre||'Cobros a Clientes';var ahora=new Date().toISOString();
    var limpio={descontado_cliente:false,descontado_cliente_valor:null,descontado_cliente_fecha:null,descontado_cliente_por:null};
    var pl=nuevo==='descuento_facturacion'?{pago_cliente:nuevo,pago_cliente_fecha:ahora,pago_cliente_por:quien,descontado_cliente:true,descontado_cliente_valor:x.valor||null,descontado_cliente_fecha:ahora,descontado_cliente_por:quien}:Object.assign({pago_cliente:nuevo,pago_cliente_fecha:nuevo==='no_pagado'?null:ahora,pago_cliente_por:nuevo==='no_pagado'?null:quien},limpio);
    if(nuevo==='descuento_facturacion'&&!x.valor){toast&&toast('Este siniestro no tiene valor: escríbelo en Siniestros antes de descontarlo');return;}
    var ant=Object.assign({},x);
    setSinPorCliente(function(m){var n=Object.assign({},m);n[cliK]=(n[cliK]||[]).map(function(y){return y.id===x.id?Object.assign({},y,pl):y;});return n;});
    db.from('siniestros').update(pl).eq('id',x.id).then(function(r){if(!r.error){var nm=(resumen.find(function(z){return String(z.nombre||'').trim().toUpperCase()===cliK;})||{}).nombre;if(nm)recalcularCliente(nm);}if(r.error){toast&&toast('No se guardó: '+r.error.message);setSinPorCliente(function(m){var n=Object.assign({},m);n[cliK]=(n[cliK]||[]).map(function(y){return y.id===x.id?ant:y;});return n;});}});}
  var PAGO_CLI_TXT={no_pagado:'Sin resolver',descuento_facturacion:'Descuento en factura',transferencia_proveedor:'Transferencia',mediacion:'Mediación',sin_informar:'Sin informar'};
  // 24-12-2026: listado de siniestros de la tarjeta de un cliente en Excel, PDF o HTML. Es para enviárselo al cliente:
  // no lleva el mensajero ni la nota interna.
  var _exS=React.useState(null),expSin=_exS[0],setExpSin=_exS[1];
  async function exportarSiniestros(nombre,ss,formato){if(expSin)return;
    var w=formato==='pdf'?window.open('','_blank'):null;
    if(formato==='pdf'&&!w){toast&&toast('El navegador bloqueó la ventana. Habilita las ventanas emergentes para exportar.');return;}
    if(w){w.document.write('<meta charset="utf-8"><p style="font-family:Arial;padding:30px;color:#555">Preparando el listado…</p>');w.document.close();}
    setExpSin(nombre+formato);
    try{
      var E={},cods=ss.map(function(x){return x.codigo;}).filter(Boolean);
      for(var i=0;i<cods.length;i+=200){var q=await db.from('envios').select('codigo,destinatario,comuna').in('codigo',cods.slice(i,i+200));if(q.error)throw q.error;(q.data||[]).forEach(function(e){E[e.codigo]=e;});}
      var fd=function(s){return String(s||'').slice(0,10).split('-').reverse().join('-');};
      var L=ss.map(function(x){var e=E[x.codigo]||{};return {cod:x.codigo||'',fecha:fd(x.fecha_siniestro),dest:e.destinatario||'',com:e.comuna||'',pago:PAGO_CLI_TXT[x.pago_cliente||'no_pagado']||x.pago_cliente,valor:+x.valor||0,desc:x.descontado_cliente?(+x.descontado_cliente_valor||0):0};});
      var tv=L.reduce(function(a,x){return a+x.valor;},0),td=L.reduce(function(a,x){return a+x.desc;},0),per=fd(periodo.desde)+' al '+fd(periodo.hasta);
      var arch='Siniestros '+String(nombre).replace(/[^\p{L}\p{N} _-]+/gu,' ').replace(/\s+/g,' ').trim()+' '+fd(periodo.desde)+' al '+fd(periodo.hasta);
      if(formato==='excel'){
        exportToExcel(arch,[{name:'Siniestros',headers:['N°','Código','Fecha','Destinatario','Comuna','Forma de pago','Valor','Descuento en el cobro'],
          rows:L.map(function(x,i){return [i+1,x.cod,x.fecha,x.dest,x.com,x.pago,x.valor||'Por definir',x.desc];}),totalsRow:['','TOTAL','','','','',tv,td]}]);
      }else{
        await loadScriptOnce('doc-pdf','modules/doc-pdf.js');var D=window.__docPDF,e=D.esc,R='text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums',TS='font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B';
        var html=D.documentoHTML({tipo:'SINIESTROS',folio:'',fechaDoc:fd(new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'})),titulo:'Listado de siniestros',subtitulo:'Período del '+per,
          metaPares:[['Cliente',nombre],['Siniestros',String(L.length)],['Valor total',fmt(tv)],['Descuento en el cobro',fmt(td)]],
          cuerpo:'<div class="sec"><h2>Detalle</h2><table class="tabla"><thead><tr><th>N°</th><th>Código</th><th>Fecha</th><th>Destinatario</th><th>Comuna</th><th>Forma de pago</th><th style="text-align:right">Valor</th><th style="text-align:right">Descuento</th></tr></thead><tbody>'
            +L.map(function(x,i){return '<tr><td>'+(i+1)+'</td><td style="white-space:nowrap;font-weight:700">'+e(x.cod)+'</td><td style="white-space:nowrap">'+x.fecha+'</td><td>'+e(x.dest)+'</td><td>'+e(x.com)+'</td><td>'+e(x.pago)+'</td><td style="'+R+'">'+(x.valor?fmt(x.valor):'Por definir')+'</td><td style="'+R+'">'+(x.desc?fmt(x.desc):'—')+'</td></tr>';}).join('')
            +'<tr><td style="'+TS+'" colspan="6">Total</td><td style="'+R+';'+TS+'">'+fmt(tv)+'</td><td style="'+R+';'+TS+'">'+fmt(td)+'</td></tr></tbody></table></div>',
          nombreArchivo:arch});
        if(formato==='pdf'){D.abrir(w,html.replace(/<\/body><\/html>\s*$/,function(){return '<scr'+'ipt>(function(){var n=0,t=setInterval(function(){if(typeof html2pdf!=="undefined"&&document.readyState==="complete"){clearInterval(t);descargarPDF();}else if(++n>40)clearInterval(t);},250);})();</scr'+'ipt></body></html>';}));}
        else{var u=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=arch+'.html';document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(u);},1500);}
      }
    }catch(x){if(w)w.close();toast&&toast('No se pudo exportar: '+(x&&x.message||x));}
    setExpSin(null);}

  // Recibido = r.total de 'resumen' (ya cuenta TODO envío de ese cliente despachado en el
  // rango, sin importar su estado). Retornado = conteo de 'retornos' (fecha real, arriba).
  // Un cliente puede tener retornos resueltos en el rango de códigos despachados ANTES del
  // rango (o después) -- por eso esta lista no es necesariamente subconjunto de 'resumen', y se
  // arma con la unión de ambos nombres de cliente para no perder ninguno.
  var verificacionPiezas=React.useMemo(function(){
    var retPorCliente={};
    (retornos||[]).forEach(function(e){
      var c=e.cliente||'Sin cliente';
      retPorCliente[c]=(retPorCliente[c]||0)+1;
    });
    var nombres=new Set(resumen.map(function(r){return r.nombre;}));
    Object.keys(retPorCliente).forEach(function(c){nombres.add(c);});
    return Array.from(nombres).map(function(nombre){
      var recibido=(resumen.find(function(r){return r.nombre===nombre;})||{}).total||0;
      var retornado=retPorCliente[nombre]||0;
      return{nombre:nombre,recibido:recibido,retornado:retornado,aCobrar:recibido-retornado};
    }).sort(function(a,b){return b.recibido-a.recibido;});
  },[resumen,retornos]);
  var verificacionTotales=React.useMemo(function(){
    return verificacionPiezas.reduce(function(a,r){return{recibido:a.recibido+r.recibido,retornado:a.retornado+r.retornado,aCobrar:a.aCobrar+r.aCobrar};},{recibido:0,retornado:0,aCobrar:0});
  },[verificacionPiezas]);
  function exportarVerificacionExcel(){
    var headers=['Cliente','Recibido','Retornado (resuelto en el rango)','A cobrar (piezas)'];
    var rows=verificacionPiezas.map(function(r){return[r.nombre,r.recibido,r.retornado,r.aCobrar];});
    rows.push(['TOTALES',verificacionTotales.recibido,verificacionTotales.retornado,verificacionTotales.aCobrar]);
    exportToExcel('Recibido_vs_Retornado_'+periodo.desde+'_a_'+periodo.hasta,[{name:'Recibido vs Retornado',headers:headers,rows:rows}]);
  }
  var totales=React.useMemo(function(){
    return resumen.reduce(function(a,r){return{total:a.total+r.total,entregados:a.entregados+r.entregados,montoNeto:a.montoNeto+r.montoNeto,iva:a.iva+r.iva,montoTotal:a.montoTotal+r.montoTotal};},{total:0,entregados:0,montoNeto:0,iva:0,montoTotal:0});
  },[resumen]);

  function exportarPDF(){
    var win=window.open('','_blank','width=1000,height=700');
    if(!win){toast&&toast('⚠ El navegador bloqueó la ventana. Habilita ventanas emergentes para exportar.');return;}
    win.document.write(construirHTMLResumenCobros(periodo.label,resumen,totales)+'<scr'+'ipt>window.onload=function(){window.print();}</scr'+'ipt>');
    win.document.close();
  }
  function exportarHTML(){
    var html=construirHTMLResumenCobros(periodo.label,resumen,totales);
    var nombreArchivo='Cobros_Clientes_'+periodo.desde+'_a_'+periodo.hasta+'.html';
    var blob=new Blob([html],{type:'text/html;charset=utf-8'});
    var url=URL.createObjectURL(blob);
    var a=document.createElement('a');
    a.href=url;a.download=nombreArchivo;document.body.appendChild(a);a.click();
    setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(url);},1500);
  }

  // "📋 Detalle de Cobro" / "⬇ Descargar" por fila -- reutiliza generarReciboCobro (el MISMO
  // generador que usa el botón "📄 Recibo" de Calendario de Cobros, expuesto vía window.__app),
  // pasándole 'Detalle de Cobro' como título. Así el cálculo, el diseño y los gráficos son
  // idénticos al Recibo oficial (antes esta pestaña armaba su propio HTML simplificado y
  // terminaba mostrando un documento distinto, con menos datos, y con un print automático que
  // el Recibo real no tiene -- por eso Luis reportó "suelta un pdf que no es el mismo").
  function enviosDeCliente(r){
    return envios.filter(function(e){return (e.cliente||'Sin cliente')===r.nombre;});
  }
  function abrirDetalleCobro(r){
    var cliData=(clientes||[]).find(function(c){return c.nombre===r.nombre;})||{};
    generarReciboCobro(r.nombre,enviosDeCliente(r),periodo.label,cliData,undefined,undefined,undefined,'Detalle de Cobro',undefined,{desde:periodo.desde,hasta:periodo.hasta});
  }
  // 15-12-2026: Luis pidió que "Descargar" guarde directo en la carpeta de cada cliente
  // (RECIBOS DE COBROS/<Cliente>/<MES>/). Se usa la API de carpetas del navegador (Chrome/Edge en
  // computador): la primera vez se elige la carpeta "RECIBOS DE COBROS" y queda recordada. Se busca
  // la subcarpeta del cliente aunque el nombre no sea idéntico (mayúsculas, tildes, SPA/LTDA);
  // si no existe se crea. Donde la API no existe (celular, Safari) se descarga como antes.
  var _cr=React.useState(''); var carpetaNom=_cr[0]; var setCarpetaNom=_cr[1];
  var MESES_C=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
  function idbCarpeta(modo,val){return new Promise(function(ok){try{var rq=indexedDB.open('transpgso_carpetas',1);rq.onupgradeneeded=function(){rq.result.createObjectStore('h');};
    rq.onsuccess=function(){try{var tx=rq.result.transaction('h',modo==='get'?'readonly':'readwrite');var st=tx.objectStore('h');if(modo==='get'){var g=st.get('recibos');g.onsuccess=function(){ok(g.result||null);};g.onerror=function(){ok(null);};}else{st.put(val,'recibos');tx.oncomplete=function(){ok(true);};tx.onerror=function(){ok(false);};}}catch(e){ok(null);}};rq.onerror=function(){ok(null);};}catch(e){ok(null);}});}
  React.useEffect(function(){if(!window.showDirectoryPicker)return;idbCarpeta('get').then(function(hd){if(hd&&hd.name)setCarpetaNom(hd.name);});},[]);
  // La carpeta elegida debe ser la que contiene las carpetas de TODOS los clientes (RECIBOS DE COBROS).
  // Si eligen una carpeta de un cliente (ej. SUPER XIYU) se rechaza: antes eso creaba subcarpetas
  // de otros clientes adentro de ese cliente.
  async function carpetaValida(hd){try{if(normC(hd.name)==='recibosdecobros')return true;var n=0;for await(var e of hd.values()){if(e.kind==='directory'&&!/^(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)$/i.test(e.name))n++;if(n>=8)return true;}
      return false;}catch(e){return false;}}
  async function elegirCarpeta(){try{var hd=await window.showDirectoryPicker({id:'recibos-cobro',mode:'readwrite'});
      if(!(await carpetaValida(hd))){toast&&toast('Esa carpeta no es RECIBOS DE COBROS (la que tiene una carpeta por cliente). Elige esa.');return null;}
      await idbCarpeta('put',hd);setCarpetaNom(hd.name);return hd;}catch(e){return null;}}
  // Pide/valida permiso ANTES de generar el documento (el permiso necesita el clic reciente).
  async function carpetaLista(){if(!window.showDirectoryPicker)return null;var hd=await idbCarpeta('get');
    if(hd){try{var pm=await hd.queryPermission({mode:'readwrite'});if(pm!=='granted')pm=await hd.requestPermission({mode:'readwrite'});if(pm==='granted'&&(await carpetaValida(hd)))return hd;}catch(e){}}
    toast&&toast('Elige la carpeta RECIBOS DE COBROS (solo la primera vez)');return await elegirCarpeta();}
  function normC(t){return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(spa|ltda|limitada|sa|eirl|s\.a)\b/g,'').replace(/[^a-z0-9]/g,'');}
  function tokC(t){return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(function(x){return x.length>=3&&['spa','ltda','limitada','eirl'].indexOf(x)<0;});}
  async function subcarpeta(raiz,nombre){var n=normC(nombre),mejor=null,dif=1e9;
    for await(var ent of raiz.values()){if(ent.kind!=='directory')continue;var m=normC(ent.name);if(!m)continue;
      if(m===n)return ent;var tn=tokC(nombre),tm=tokC(ent.name),porPal=tn.length&&tm.length&&(tn.every(function(x){return tm.indexOf(x)>=0;})||tm.every(function(x){return tn.indexOf(x)>=0;}));if(porPal||n.length>=5&&m.length>=5&&(m.indexOf(n)===0||n.indexOf(m)===0||m.indexOf(n)>=0||n.indexOf(m)>=0)){var d=Math.abs(m.length-n.length);if(d<dif){dif=d;mejor=ent;}}}
    if(mejor)return mejor;var limpio=String(nombre||'Sin nombre').replace(/[\\/:*?"<>|]/g,' ').trim().toLowerCase().replace(/\b\w/g,function(c){return c.toUpperCase();});
    return await raiz.getDirectoryHandle(limpio,{create:true});}
  function nombreArchivo(nom){var d=periodo.desde,hs=periodo.hasta;var mes=MESES_C[(+hs.slice(5,7))-1];
    var esMes=d.slice(8)==='01'&&d.slice(0,7)===hs.slice(0,7)&&new Date(+hs.slice(0,4),+hs.slice(5,7),0).getDate()===+hs.slice(8);
    var tramo=esMes?mes:(d===hs?d.slice(8)+'-'+d.slice(5,7):d.slice(8)+'-'+d.slice(5,7)+' AL '+hs.slice(8)+'-'+hs.slice(5,7));
    return {mes:mes,archivo:('DETALLE DE COBRO '+String(nom||'').toUpperCase()+' '+tramo).replace(/[\\/:*?"<>|]/g,' ').replace(/\s+/g,' ').trim()+'.html'};}
  async function guardarEnCarpeta(raiz,nom,html){var cli=await subcarpeta(raiz,nom);var na=nombreArchivo(nom);var mesD=null;for await(var em of cli.values()){if(em.kind==='directory'&&tokC(em.name).indexOf(na.mes.toLowerCase())>=0){mesD=em;break;}}if(!mesD)mesD=await cli.getDirectoryHandle(na.mes,{create:true});
    var fh=await mesD.getFileHandle(na.archivo,{create:true});var w=await fh.createWritable();await w.write(new Blob([html],{type:'text/html'}));await w.close();return cli.name+' / '+mesD.name+' / '+na.archivo;}
  async function descargarDetalleCobro(r){
    var cliData=(clientes||[]).find(function(c){return c.nombre===r.nombre;})||{};
    var raiz=await carpetaLista();
    if(!raiz){generarReciboCobro(r.nombre,enviosDeCliente(r),periodo.label,cliData,undefined,undefined,'descargar','Detalle de Cobro',undefined,{desde:periodo.desde,hasta:periodo.hasta});return;}
    try{var res=await generarReciboCobro(r.nombre,enviosDeCliente(r),periodo.label,cliData,undefined,undefined,'html','Detalle de Cobro',undefined,{desde:periodo.desde,hasta:periodo.hasta});
      if(!res||!res.html)throw new Error('no se generó el documento');var donde=await guardarEnCarpeta(raiz,r.nombre,res.html);toast&&toast('Guardado en '+donde);}
    catch(e){toast&&toast('No se pudo guardar en la carpeta: '+(e&&e.message?e.message:e));}
  }

  // "Descargar todos" -- Luis (02-10-2026): "aquí debería poder descargar todos automáticamente
  // en sus carpetas correspondientes". Antes solo existía "⬇ Descargar" por fila (una descarga
  // HTML por cliente) -- bajar los ~20-30 clientes de a uno era tedioso, y además el navegador
  // bloquea descargas múltiples disparadas en loop después de las primeras pocas. Esta función
  // genera el MISMO documento que "📋 Detalle de Cobro" para CADA cliente del resumen (reutiliza
  // generarReciboCobro con modo='html' -- no abre ventana ni dispara descarga individual, solo
  // devuelve el HTML) y arma un único .zip con una CARPETA por cliente adentro, para que al
  // descomprimirlo queden "en sus carpetas correspondientes" tal como lo pidió. Se generan de a
  // uno, no en paralelo, porque generarReciboCobro hace varias consultas a Supabase por cliente
  // (ajuste automático de períodos anteriores) y lanzarlas todas juntas de golpe sobrecargaría
  // al servidor sin necesidad.
  var _zipDesc=React.useState(false); var descargandoZip=_zipDesc[0]; var setDescargandoZip=_zipDesc[1];
  var _zipProg=React.useState(''); var zipProgreso=_zipProg[0]; var setZipProgreso=_zipProg[1];
  async function descargarTodosZip(){
    if(typeof JSZip==='undefined'){
      toast&&toast('⚠ No se pudo cargar el generador de ZIP. Recarga la página e intenta de nuevo.');
      return;
    }
    var clientesConDatos=resumen.filter(function(r){return r.total>0;});
    if(clientesConDatos.length===0){
      toast&&toast('No hay clientes con envíos en este período.');
      return;
    }
    var raizT=await carpetaLista();
    if(raizT){setDescargandoZip(true);var okN=0,errs=[];
      try{for(var j=0;j<clientesConDatos.length;j++){var rr=clientesConDatos[j];setZipProgreso((j+1)+' de '+clientesConDatos.length+': '+rr.nombre);
          var cd=(clientes||[]).find(function(c){return c.nombre===rr.nombre;})||{};
          try{var rs=await generarReciboCobro(rr.nombre,enviosDeCliente(rr),periodo.label,cd,undefined,undefined,'html','Detalle de Cobro',undefined,{desde:periodo.desde,hasta:periodo.hasta});
            if(rs&&rs.html){await guardarEnCarpeta(raizT,rr.nombre,rs.html);okN++;}}catch(e2){errs.push(rr.nombre);}}
        toast&&toast('Guardados '+okN+' detalles en sus carpetas'+(errs.length?' · fallaron: '+errs.join(', '):''));}
      finally{setDescargandoZip(false);setZipProgreso('');}
      return;}
    setDescargandoZip(true);
    try{
      var zip=new JSZip();
      for(var i=0;i<clientesConDatos.length;i++){
        var r=clientesConDatos[i];
        setZipProgreso((i+1)+' de '+clientesConDatos.length+': '+r.nombre);
        var cliData=(clientes||[]).find(function(c){return c.nombre===r.nombre;})||{};
        var res=await generarReciboCobro(r.nombre,enviosDeCliente(r),periodo.label,cliData,undefined,undefined,'html','Detalle de Cobro',undefined,{desde:periodo.desde,hasta:periodo.hasta});
        var html=res&&res.html;
        if(!html)continue;
        var carpeta=(r.nombre||'Sin_nombre').replace(/[^a-zA-Z0-9 ÁÉÍÓÚÑáéíóúñ]/g,'_').trim()||'Sin_nombre';
        var archivo='Detalle_de_Cobro_'+carpeta.replace(/ /g,'_')+'_'+fechaHoyCL()+'.html';
        zip.folder(carpeta).file(archivo,html);
      }
      setZipProgreso('Comprimiendo...');
      var blob=await zip.generateAsync({type:'blob'});
      var url=URL.createObjectURL(blob);
      var a=document.createElement('a');
      a.href=url;a.download='Cobros_Clientes_'+periodo.desde+'_a_'+periodo.hasta+'.zip';
      document.body.appendChild(a);a.click();document.body.removeChild(a);
      setTimeout(function(){URL.revokeObjectURL(url);},10000);
      toast&&toast('✓ Descarga lista: '+clientesConDatos.length+' clientes en el .zip');
    }catch(e){
      console.error('Error generando ZIP de Cobros a Clientes:',e);
      toast&&toast('⚠ Error generando el .zip: '+(e&&e.message?e.message:e));
    }finally{
      setDescargandoZip(false);
      setZipProgreso('');
    }
  }

  // 08-12-2026: paquetes pesados. El sistema no recibe el peso real, así que Luis los marcaba a mano en su Excel
  // (XL = más de 10 kg, XXL = más de 18 kg). Aquí se pegan los códigos y queda guardado en envios.peso
  // (11 o 19 kg), que es lo que usa el cobro para aplicar la tarifa de >10 kg o >18 kg de cada cliente.
  async function guardarPesados(){var m=modPes;var cods=Array.from(new Set(String(m.txt||'').split(/[^A-Za-z0-9]+/).map(function(x){return x.trim().toUpperCase();}).filter(function(x){return x.length>=6;})));
    if(!cods.length){toast&&toast('Pega al menos un código');return;}
    setModPes(Object.assign({},m,{busy:true}));var peso=m.tipo==='18'?19:m.tipo==='10'?11:null;var ok=[],no=[];
    for(var i=0;i<cods.length;i+=150){var l=cods.slice(i,i+150);var r=await db.from('envios').update({peso:peso}).in('codigo',l).select('codigo,cliente');
      if(r.error){setModPes(Object.assign({},m,{busy:false}));toast&&toast('Error: '+r.error.message);return;}(r.data||[]).forEach(function(x){ok.push(x);});}
    cods.forEach(function(c){if(!ok.some(function(x){return x.codigo===c;}))no.push(c);});
    setModPes(Object.assign({},m,{busy:false,res:{ok:ok,no:no}}));setRecEnv(function(x){return x+1;});}
  var tiposPeriodo=[{val:'dia',label:'Día'},{val:'semana',label:'Semana'},{val:'quincena',label:'Quincena'},{val:'mes',label:'Mes'},{val:'rango',label:'Rango'}];
  // ── UI (08-11-2026: rediseño completo) ──
  var h=React.createElement;
  var _q=React.useState(''); var q=_q[0]; var setQ=_q[1];
  var _ord=React.useState('monto'); var orden=_ord[0]; var setOrden=_ord[1];
  var _vista=React.useState('tarjetas'); var vistaC=_vista[0]; var setVistaC=_vista[1];
  var _abV=React.useState(false); var verVerif=_abV[0]; var setVerVerif=_abV[1];
  var fmt=function(n){return '$'+Math.round(+n||0).toLocaleString('es-CL');};
  var pctF=function(x){return (isFinite(x)?x*100:0).toFixed(1).replace('.',',')+'%';};
  var tit=function(s){return String(s||'').toLowerCase().replace(/(^|\s)\S/g,function(m){return m.toUpperCase();});};
  var retPor={};verificacionPiezas.forEach(function(v){retPor[v.nombre]=v;});
  // 08-12-2026: la tarjeta usa los MISMOS envíos que el detalle facturable. Antes "Retornadas" contaba los
  // retornos resueltos dentro del período (por fecha real) y "A cobrar" = recibidas − esos retornos, mientras
  // el cobro usa el estado actual: un envío entregado y después cancelado/siniestro/retorno quedaba
  // "a cobrar" en la tarjeta pero fuera del cobro (caso HUANG XIUDAN nov-2026: 550 vs 549).
  var cuentaCli=function(r){var dev=+r.cancelados||0;
    var cob=0;Object.keys(r.grupos||{}).forEach(function(k){cob+=+r.grupos[k]||0;});Object.keys(r.gruposSeccion||{}).forEach(function(k){cob+=+r.gruposSeccion[k]||0;});
    return {retornado:dev,aCobrar:cob,otros:Math.max(0,r.total-r.entregados-dev)};};
  var cliPor={};(clientes||[]).forEach(function(c){cliPor[c.nombre]=c;});
  var lista=resumen.filter(function(r){return !q||r.nombre.toUpperCase().indexOf(q.trim().toUpperCase())>=0;}).slice();
  lista.sort(function(a,b){if(orden==='nombre')return a.nombre.localeCompare(b.nombre,'es');if(orden==='envios')return b.total-a.total;if(orden==='efectividad')return b.efectividad-a.efectividad;return b.montoTotal-a.montoTotal;});
  var maxMonto=Math.max.apply(null,resumen.map(function(r){return r.montoTotal;}).concat([1]));
  var top=resumen.slice().sort(function(a,b){return b.montoTotal-a.montoTotal;}).slice(0,8);
  var colEf=function(x){return x>=0.97?'#2e7d4f':x>=0.9?'#c8a84b':'#b03030';};
  var TIPOS=[['normal','Normal','tarifa'],['colina','Colina','tarifaColina'],['ph','Padre Hurtado','tarifaPH'],['d10kg','XL (más de 7 kg)','tarifa10kg'],['d18kg','XXL (más de 17 kg)','tarifa18kg'],['porcobrar','Por cobrar','tarifaPorCobrar']];
  var anillo=function(v,size,col){var r=size/2-5,c=2*Math.PI*r;return h('svg',{width:size,height:size,viewBox:'0 0 '+size+' '+size,style:{flex:'none'}},
    h('circle',{cx:size/2,cy:size/2,r:r,fill:'none',stroke:'rgba(43,46,32,.1)',strokeWidth:6}),
    h('circle',{cx:size/2,cy:size/2,r:r,fill:'none',stroke:col,strokeWidth:6,strokeLinecap:'round',strokeDasharray:c,strokeDashoffset:c*(1-Math.max(0,Math.min(1,v))),transform:'rotate(-90 '+size/2+' '+size/2+')'}),
    h('text',{x:'50%',y:'54%',textAnchor:'middle',fontSize:size*0.24,fontWeight:800,fill:'#2b2e20',fontFamily:'DM Sans'},Math.round(v*100)+'%'));};
  var kpi=function(l,v,c,s){return h('div',{style:{flex:'1 1 170px',padding:'14px 16px',borderRadius:16,background:'linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.03))',border:'1px solid rgba(255,255,255,.1)'}},
    h('div',{style:{fontSize:10.5,fontWeight:800,letterSpacing:1.5,textTransform:'uppercase',color:'rgba(233,228,210,.65)'}},l),
    h('div',{style:{fontFamily:'Bebas Neue',fontSize:32,lineHeight:1.05,color:c,textShadow:'0 0 16px '+c+'44'}},v),s?h('div',{style:{fontSize:11.5,color:'rgba(233,228,210,.7)'}},s):null);};
  var pill=function(a,txt,on){return h('button',{type:'button',onClick:on,style:{padding:'8px 16px',borderRadius:10,border:'none',cursor:'pointer',fontWeight:800,fontSize:12.5,background:a?'linear-gradient(135deg,#e8c766,#b08a2e)':'transparent',color:a?'#1a1d13':'#e9e4d2',boxShadow:a?'0 6px 14px rgba(200,168,75,.35)':'none'}},txt);};
  var chipO=function(v,l,st,set){var a=st===v;return h('button',{key:v,type:'button',onClick:function(){set(v);},style:{padding:'7px 13px',borderRadius:999,border:'1px solid '+(a?'#c8a84b':'var(--border)'),background:a?'rgba(200,168,75,.18)':'#fff',fontWeight:700,fontSize:12,cursor:'pointer'}},l);};
  var desplazar=function(n){if(tipoPeriodo==='dia'){var d=new Date(diaSel+'T12:00:00');d.setDate(d.getDate()+n);setDiaSel(fechaHoyCL(d));}else if(tipoPeriodo==='semana'){var s=new Date(semSel+'T12:00:00');s.setDate(s.getDate()+7*n);setSemSel(fechaHoyCL(s));}else if(tipoPeriodo==='quincena'){var q=quiSel.split('-');var dd=+q[2];var y=+q[0],mo=+q[1]-1;var nueva=dd<=15?(n>0?new Date(y,mo,16):new Date(y,mo-1,16)):(n>0?new Date(y,mo+1,1):new Date(y,mo,1));setQuiSel(fechaHoyCL(nueva));}else if(tipoPeriodo==='mes'){var p=mesSel.split('-');var m=new Date(+p[0],+p[1]-1+n,1);setMesSel(m.getFullYear()+'-'+String(m.getMonth()+1).padStart(2,'0'));}};
  var totalPiezasCobrar=verificacionTotales.aCobrar;
  var sinTarifa=resumen.filter(function(r){return r.total>0&&!r.montoNeto;});

  // Caja del total de cada tarjeta: muestra el cálculo oficial (el mismo del Detalle de cobro) línea por línea.
  function cajaTotal(r){
    var of=oficial[r.nombre],es=estados[r.nombre]||{};var fila=function(l,v,c){return h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:12.5,opacity:.92,color:c||'inherit'}},h('span',null,l),h('b',{className:'mono'},v));};
    var cuerpo;
    if(!of)cuerpo=h('div',{style:{fontSize:12.5,opacity:.8,padding:'6px 0'}},'Calculando el cobro…');
    else if(of.error)cuerpo=h('div',{style:{fontSize:12.5,color:'#ff9a8a',padding:'6px 0'}},'No se pudo calcular. Actualiza.');
    else{
      var dif=es.pagado&&es.total_pagado!=null?Math.round(of.totalAPagar-(+es.total_pagado)):0;
      cuerpo=h(React.Fragment,null,
        (of.servicios||[]).map(function(sv){return h('div',{key:sv.label,style:{display:'flex',justifyContent:'space-between',fontSize:12,opacity:.85}},h('span',null,sv.label+' · '+sv.cant+' × '+fmt(sv.tarifa)),h('b',{className:'mono',style:{color:sv.tarifa>0?'inherit':'#ff9a8a'}},sv.tarifa>0?fmt(sv.monto):'sin tarifa'));}),
        h('div',{style:{borderTop:'1px solid rgba(255,255,255,.12)',margin:'5px 0'}}),
        fila('Neto',fmt(of.totalNeto)),
        fila('IVA',fmt(of.iva)),
        of.totalSiniestro?fila('Siniestros descontados','−'+fmt(of.totalSiniestro),'#ffb3a8'):null,
        (of.retirosPeriodo||of.totalCobroRetiros)?(function(){var on=cobraRetirosDe(r.nombre);var rv=of.retirosPeriodo||of.totalCobroRetiros;
          return h('label',{title:es.pagado?'Cobro pagado: quita el pagado para cambiarlo':'Marca si los retiros van en el cobro de este cliente',style:{display:'flex',justifyContent:'space-between',alignItems:'center',fontSize:12.5,opacity:.92,color:on?'#bfe3ff':'rgba(243,236,214,.5)',cursor:es.pagado?'not-allowed':'pointer'}},
            h('span',{style:{display:'inline-flex',alignItems:'center',gap:7}},h('input',{type:'checkbox',checked:on,disabled:!!es.pagado,onChange:function(){toggleCobraRetiros(r.nombre);},style:{width:15,height:15,margin:0,accentColor:'#7ee0ad',cursor:'inherit'}}),on?'Retiros del período':'Retiros del período (no se cobran)'),
            h('b',{className:'mono',style:{textDecoration:on?'none':'line-through'}},(on?'+':'')+fmt(rv)));})():null,
        of.ajusteAutoMonto?fila('Cancelados de períodos ya pagados',fmt(of.ajusteAutoMonto),'#ffb3a8'):null,
        h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:6,paddingTop:6,borderTop:'1px solid rgba(232,199,102,.35)'}},
          h('span',{style:{fontSize:11,fontWeight:800,letterSpacing:1.5,textTransform:'uppercase',color:'#e8c766'}},es.pagado?'Total cobrado':'Total a cobrar'),
          h('span',{style:{fontFamily:'Bebas Neue',fontSize:30,lineHeight:1,color:'#7ee0ad'}},fmt(of.totalAPagar))),
        (function(){var ab=abonos[normAb(r.nombre)]||[];if(!ab.length)return null;var sab=ab.reduce(function(a,x){return a+(+x.descuento_deuda||0);},0);
          return h('div',{style:{marginTop:6,paddingTop:6,borderTop:'1px dashed rgba(255,255,255,.15)'}},
            ab.map(function(x){return h('div',{key:x.numero},fila('Descontado en '+x.numero+(x.descuento_concepto?' · '+x.descuento_concepto:''),'−'+fmt(x.descuento_deuda),'#bfe3ff'));}),
            h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:4}},h('span',{style:{fontSize:11,fontWeight:800,letterSpacing:1.5,textTransform:'uppercase',color:'#e8c766'}},'Saldo por cobrar'),
              h('span',{style:{fontFamily:'Bebas Neue',fontSize:24,lineHeight:1,color:of.totalAPagar-sab>0?'#ffd27a':'#7ee0ad'}},fmt(Math.max(0,of.totalAPagar-sab)))),
            of.totalAPagar-sab<0?h('div',{style:{fontSize:11.5,fontWeight:800,color:'#ffd27a'}},'Se descontó '+fmt(sab-of.totalAPagar)+' más de lo que debía este período'):null);})(),
        of.sinTarifa?h('div',{style:{marginTop:6,fontSize:11.5,fontWeight:800,color:'#ff9a8a'}},of.sinTarifa+' envío'+(of.sinTarifa>1?'s':'')+' sin tarifa: cárgala en Gestión de Clientes'):null,
        es.pagado?h('div',{style:{marginTop:6,fontSize:11.5,color:'#b9f0cf'}},'Pagado el '+new Date(es.pagado_at).toLocaleDateString('es-CL')+(es.pagado_por?' · '+es.pagado_por:'')+' · '+fmt(es.total_pagado)):null,
        dif?h('div',{style:{marginTop:4,fontSize:11.5,fontWeight:800,color:'#ffd27a'}},'El cobro cambió '+(dif>0?'+':'−')+fmt(Math.abs(dif))+' desde el pago (cambió el estado de algún envío)'):null,
        es.enviado_at&&!es.pagado?h('div',{style:{marginTop:4,fontSize:11.5,color:'rgba(243,236,214,.7)'}},'Enviado por WhatsApp el '+new Date(es.enviado_at).toLocaleDateString('es-CL')):null);
    }
    return h('div',{style:{borderRadius:14,padding:'10px 14px',background:'linear-gradient(160deg,#2f3325,#1c1f15)',color:'#f3ecd6',marginBottom:10}},cuerpo);
  }
  var totOf=resumen.reduce(function(a,r){var of=oficial[r.nombre];if(of&&!of.error){a.total+=of.totalAPagar;a.listos++;if((estados[r.nombre]||{}).pagado)a.pagado+=of.totalAPagar;}return a;},{total:0,pagado:0,listos:0});
  var nConCobro=resumen.filter(function(r){return r.total>0;}).length;
  return h('div',{className:'cbc',style:{padding:'0 20px 24px'}},h('style',null,CSS_COB),
    // ── HERO ──
    h('div',{className:'cbc-h',style:{borderRadius:22,padding:'20px 22px',marginBottom:18,background:'radial-gradient(120% 120% at 15% 0%,#3e4430,#1a1d13 70%)',border:'1px solid rgba(200,168,75,.4)',boxShadow:'0 26px 50px -26px rgba(20,22,15,.75)'}},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'flex-start',flexWrap:'wrap',gap:14,marginBottom:16}},
        h('div',{style:{minWidth:0,maxWidth:'100%'}},
          h('div',{style:{fontFamily:'Bebas Neue',fontSize:32,letterSpacing:2.4,color:'#fff',lineHeight:1}},'Cobros a clientes'),
          h('div',{style:{fontSize:13,color:'rgba(233,228,210,.78)',marginTop:5}},periodo.label+' · resumen de lo que corresponde cobrar según envíos y tarifa de cada cliente'),
          h('div',{className:'cbc-p',style:{display:'inline-flex',gap:4,padding:4,marginTop:12,borderRadius:12,background:'rgba(0,0,0,.25)',border:'1px solid rgba(255,255,255,.08)'}},tiposPeriodo.map(function(t){return h('span',{key:t.val},pill(tipoPeriodo===t.val,t.label,function(){setTipoPeriodo(t.val);}));}))),
        h('div',{className:'cbc-nav'+(tipoPeriodo==='rango'?' rg':''),style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}},
          tipoPeriodo!=='rango'?h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:function(){desplazar(-1);},style:{padding:'8px 12px'}},'Anterior'):null,
          tipoPeriodo==='dia'?h('input',{className:'form-input',type:'date',value:diaSel,onChange:function(e){setDiaSel(e.target.value);},style:{margin:0,width:155}}):null,
          tipoPeriodo==='semana'?h('input',{className:'form-input',type:'date',value:semSel,onChange:function(e){setSemSel(e.target.value);},style:{margin:0,width:155},title:'Cualquier día de la semana'}):null,
          tipoPeriodo==='quincena'?h('input',{className:'form-input',type:'date',value:quiSel,onChange:function(e){if(e.target.value)setQuiSel(e.target.value);},style:{margin:0,width:155},title:'Cualquier día de la quincena'}):null,
          tipoPeriodo==='mes'?h('input',{className:'form-input',type:'month',value:mesSel,onChange:function(e){setMesSel(e.target.value);},style:{margin:0,width:160}}):null,
          tipoPeriodo==='rango'?h(React.Fragment,null,h('input',{className:'form-input',type:'date',value:rangoDesde,onChange:function(e){setRangoDesde(e.target.value);},style:{margin:0,width:150}}),h('span',{style:{color:'#e9e4d2'}},'a'),h('input',{className:'form-input',type:'date',value:rangoHasta,onChange:function(e){setRangoHasta(e.target.value);},style:{margin:0,width:150}})):null,
          tipoPeriodo!=='rango'?h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:function(){desplazar(1);},style:{padding:'8px 12px'}},'Siguiente'):null)),
      h('div',{className:'cbc-g',style:{display:'grid',gridTemplateColumns:'minmax(0,1.6fr) minmax(260px,1fr)',gap:14}},
        h('div',{className:'cbc-k',style:{display:'flex',gap:10,flexWrap:'wrap',alignContent:'flex-start'}},
          kpi('Total del período',cargando||totOf.listos<nConCobro?(ofProg?'Calculando '+ofProg:'…'):fmt(totOf.total),'#7ee0ad','igual al detalle de cobro de cada cliente'),
          kpi('Por cobrar',cargando||totOf.listos<nConCobro?'…':fmt(totOf.total-totOf.pagado),'#ffd27a',Object.keys(estados).filter(function(k){return estados[k].pagado;}).length+' de '+nConCobro+' clientes pagados'),
          kpi('Neto',cargando?'…':fmt(totales.montoNeto),'#ffe59a','IVA '+fmt(totales.iva)),
          kpi('Piezas recibidas',cargando?'…':totales.total.toLocaleString('es-CL'),'#9fd3ea',totales.entregados.toLocaleString('es-CL')+' entregadas'),
          kpi('Retornadas',cargandoRetornos?'…':verificacionTotales.retornado.toLocaleString('es-CL'),'#ff8f86','A cobrar: '+totalPiezasCobrar.toLocaleString('es-CL')+' piezas'),
          kpi('Efectividad',totales.total?pctF(totales.entregados/totales.total):'—',totales.total&&totales.entregados/totales.total>=0.97?'#7ee0ad':'#ffe59a','entregadas / recibidas'),
          kpi('Clientes',resumen.length,'#c9b7ff',sinTarifa.length?(sinTarifa.length+' sin tarifa cargada'):'todos con tarifa')),
        h('div',{style:{padding:'12px 14px',borderRadius:16,background:'rgba(255,255,255,.05)',border:'1px solid rgba(255,255,255,.1)'}},
          h('div',{style:{fontSize:10.5,fontWeight:800,letterSpacing:1.5,textTransform:'uppercase',color:'rgba(233,228,210,.65)',marginBottom:8}},'Participación en el cobro'),
          top.map(function(r,i){var w=totales.montoTotal?r.montoTotal/totales.montoTotal:0;return h('div',{key:r.nombre,style:{marginBottom:7}},
            h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:11.5,color:'#efe9d6',marginBottom:3}},h('span',{style:{fontWeight:700,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},tit(r.nombre)),h('span',{style:{fontFamily:'JetBrains Mono'}},pctF(w))),
            h('div',{style:{height:8,borderRadius:6,background:'rgba(255,255,255,.08)',overflow:'hidden'}},h('div',{className:'dx-rise',style:{height:'100%',width:(w*100)+'%',borderRadius:6,transformOrigin:'left',background:i===0?'linear-gradient(90deg,#7ee0ad,#2e9d62)':'linear-gradient(90deg,#f0d27a,#b08a2e)',boxShadow:'0 0 10px rgba(232,199,102,.35)'}})));}),
          !top.length?h('div',{style:{fontSize:12,color:'rgba(233,228,210,.6)'}},'Sin datos en el período.'):null))),
    modPes?h('div',{onClick:function(e){if(e.target===e.currentTarget&&!modPes.busy)setModPes(null);},style:{position:'fixed',inset:0,zIndex:9999,background:'rgba(20,22,14,.6)',display:'flex',alignItems:'center',justifyContent:'center',padding:16}},
      h('div',{style:{background:'#fffdf6',borderRadius:18,padding:20,width:'min(560px,100%)',maxHeight:'90vh',overflowY:'auto',boxShadow:'0 30px 60px rgba(0,0,0,.35)'}},
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:24,letterSpacing:1}},'Marcar paquetes pesados'),
        h('div',{style:{fontSize:12.5,color:'var(--text-soft)',margin:'4px 0 12px'}},'Pega los códigos (uno por línea o separados por coma). Se cobran con el precio XL (más de 7 kg) o XXL (más de 17 kg) de cada cliente. También puedes marcar uno por uno en el detalle del envío.'),
        h('div',{style:{display:'flex',gap:6,marginBottom:10,flexWrap:'wrap'}},[['10','XL (más de 7 kg)'],['18','XXL (más de 17 kg)'],['0','Quitar marca (normal)']].map(function(o){var a=modPes.tipo===o[0];return h('button',{key:o[0],type:'button',onClick:function(){setModPes(Object.assign({},modPes,{tipo:o[0],res:null}));},style:{padding:'7px 12px',borderRadius:10,cursor:'pointer',fontWeight:800,fontSize:12.5,border:'1px solid '+(a?'#c8a84b':'rgba(43,46,32,.15)'),background:a?'#f6e9bf':'#fff'}},o[1]);})),
        h('textarea',{value:modPes.txt,onChange:function(e){setModPes(Object.assign({},modPes,{txt:e.target.value,res:null}));},rows:8,placeholder:'48435571863\nPGSO000001348',className:'form-input',style:{width:'100%',boxSizing:'border-box',fontFamily:'JetBrains Mono, monospace',fontSize:12.5}}),
        modPes.res?h('div',{style:{marginTop:10,fontSize:12.5}},h('div',{style:{color:'#2e7d4f',fontWeight:800}},modPes.res.ok.length+' marcados'+(modPes.res.ok.length?': '+Object.entries(modPes.res.ok.reduce(function(a,x){a[x.cliente]=(a[x.cliente]||0)+1;return a;},{})).map(function(kv){return kv[0]+' '+kv[1];}).join(', '):'')),
          modPes.res.no.length?h('div',{style:{color:'#b03030',fontWeight:800,marginTop:4}},'No encontrados ('+modPes.res.no.length+'): '+modPes.res.no.join(', ')):null):null,
        h('div',{style:{display:'flex',gap:8,justifyContent:'flex-end',marginTop:14}},
          h('button',{type:'button',className:'btn-futurista btn-f-ghost',disabled:modPes.busy,onClick:function(){setModPes(null);}},'Cerrar'),
          h('button',{type:'button',className:'btn-futurista btn-f-gold',disabled:modPes.busy,onClick:guardarPesados},modPes.busy?'Guardando...':'Guardar')))):null,
    // ── barra de herramientas ──
    h('div',{className:'cbc-t',style:{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',marginBottom:16}},
      h('input',{className:'form-input',placeholder:'Buscar cliente',value:q,onChange:function(e){setQ(e.target.value);},style:{margin:0,maxWidth:260}}),
      chipO('monto','Mayor cobro',orden,setOrden),chipO('envios','Más envíos',orden,setOrden),chipO('efectividad','Efectividad',orden,setOrden),chipO('nombre','Nombre',orden,setOrden),
      h('div',{style:{display:'inline-flex',gap:2,padding:3,borderRadius:10,background:'rgba(43,46,32,.07)'}},[['tarjetas','Tarjetas'],['tabla','Tabla']].map(function(o){var a=vistaC===o[0];return h('button',{key:o[0],type:'button',onClick:function(){setVistaC(o[0]);},style:{padding:'6px 12px',borderRadius:8,border:'none',cursor:'pointer',fontWeight:800,fontSize:12,background:a?'#fff':'transparent',boxShadow:a?'0 2px 6px rgba(0,0,0,.1)':'none'}},o[1]);})),
      h('div',{className:'cbc-sep',style:{flex:1}}),
      descargandoZip?h('span',{style:{fontSize:11.5,color:'var(--text-soft)'}},'Generando '+zipProgreso+'…'):null,
      h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:function(){var kE=periodo.desde+'|'+periodo.hasta;if(CC.env[kE])CC.env[kE].forzar=true;Object.keys(CC.of).forEach(function(k){if(k.indexOf(kE+'|')===0)delete CC.of[k];});setRecEnv(function(x){return x+1;});setOfTick(function(x){return x+1;});db.from('cobros_cliente_estado').select('*').eq('desde',periodo.desde).eq('hasta',periodo.hasta).then(function(r2){var m={};(r2.data||[]).forEach(function(x){m[x.cliente]=x;});setEstados(m);});},style:{padding:'8px 14px'}},'Actualizar'),
      h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:function(){setModPes({txt:'',tipo:'18',busy:false,res:null});},style:{padding:'8px 14px'}},'Marcar pesados'),
      h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:exportarPDF,style:{padding:'8px 14px'}},'Exportar PDF'),
      h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:exportarHTML,style:{padding:'8px 14px'}},'Exportar HTML'),
      window.showDirectoryPicker?h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:elegirCarpeta,title:'Carpeta donde se guardan los detalles (una subcarpeta por cliente y por mes)',style:{padding:'8px 14px'}},carpetaNom?'Carpeta: '+carpetaNom:'Elegir carpeta'):null,
      h('button',{type:'button',className:'btn-futurista btn-f-gold',disabled:descargandoZip||!resumen.length,onClick:descargarTodosZip,style:{padding:'8px 14px'}},descargandoZip?'Generando...':(window.showDirectoryPicker?'Descargar todos':'Descargar todos (ZIP)'))),
    h('div',{style:{fontSize:12,color:'var(--text-soft)',marginBottom:14}},'El total de cada tarjeta es el mismo del Detalle de cobro: tarifas por tipo, IVA, siniestros descontados, retiros y cancelados de períodos ya pagados. Se recalcula con el estado actual de cada envío cada vez que abres o actualizas.'),
    // ── clientes ──
    cargando?h('div',{className:'info-banner'},'Cargando envíos del período...'):
    !lista.length?h('div',{className:'info-banner'},resumen.length?'Ningún cliente coincide con la búsqueda.':'No hay envíos registrados en este período.'):
    vistaC==='tarjetas'?h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(min(100%,380px),1fr))',gap:16,marginBottom:22}},
      lista.map(function(r,idx){var cd=cliPor[r.nombre]||{};var v=cuentaCli(r);var rank=resumen.indexOf(r)+1;
        // 14-12-2026: el tarifario del cliente siempre a la vista. Si el cliente tiene un precio especial (distinto del normal)
        // para XL, XXL, Colina o Padre Hurtado, la línea aparece aunque no haya paquetes, para que no se pase por alto marcarlos.
        var tarEsp=function(t){var v=+cd[t[2]]||0;return t[0]!=='normal'&&t[0]!=='porcobrar'&&v>0&&Math.abs(v-(+cd.tarifa||0))>0.5;};
        var tipos=TIPOS.filter(function(t){return r.grupos[t[0]]||tarEsp(t);});var secs=Object.keys(r.gruposSeccion||{});var tsc=tarifasSeccionPorCliente[r.nombre]||{};
        var esP=(estados[r.nombre]||{}).pagado;return h('div',{key:r.nombre,style:{position:'relative',display:'flex',flexDirection:'column',padding:'16px 16px 14px',borderRadius:20,background:esP?'radial-gradient(130% 90% at 0% 0%,#f4fff8,#dff5e7 60%,#c6ebd3)':'radial-gradient(130% 90% at 0% 0%,#ffffff,#fbf6ea 60%,#f2e8cf)',border:esP?'2px solid #2e9d5f':'1px solid rgba(200,168,75,.35)',borderTop:esP?'2px solid #2e9d5f':'1px solid #fff',boxShadow:'0 1px 0 #fff inset,0 -4px 0 '+(esP?'#2e9d5f':(r.montoNeto?'#c8a84b':'#b03030'))+' inset,0 24px 40px -26px rgba(43,46,32,.45),0 5px 12px rgba(43,46,32,.06)'}},
          // 18-12-2026: la franja de factura solo para clientes que pagan IVA (los demás no requieren factura)
          (cd.pagaIVA||facDe(r.nombre).length)?franjaFactura(r):null,
          cd.pagaIVA?datosFactura(r):null,
          esP&&h('div',{style:{position:'absolute',top:-11,right:16,background:'#2e9d5f',color:'#fff',fontSize:10.5,fontWeight:900,letterSpacing:1.2,padding:'4px 10px',borderRadius:999,boxShadow:'0 4px 10px rgba(46,157,95,.35)'}},'PAGADO'),
          h('div',{style:{display:'flex',alignItems:'center',gap:12,marginBottom:12}},
            h('div',{style:{width:44,height:44,borderRadius:12,flex:'none',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'Bebas Neue',fontSize:20,color:'#2b2e20',background:rank<=3?'radial-gradient(circle at 32% 28%,#fff6cf,#f0cd62 40%,#b8902e 85%)':'linear-gradient(160deg,#fff,#ece4cc)',boxShadow:'0 6px 12px rgba(168,132,46,.25),inset 0 -3px 6px rgba(0,0,0,.12),inset 0 3px 6px rgba(255,255,255,.7)'}},'#'+rank),
            h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:800,fontSize:15.5,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},r.nombre),
              h('div',{style:{fontSize:11.5,color:'var(--text-soft)'}},(cd.pagaIVA?'Paga IVA':'Sin IVA')+' · tarifa '+fmt(cd.tarifa||0))),
            anillo(r.efectividad,52,colEf(r.efectividad))),
          h('div',{style:{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:6,marginBottom:10}},
            (function(){var o=oficial[r.nombre];if(o&&!o.error){v={retornado:o.noFacturables,aCobrar:o.facturables};}return [['Recibidas',r.total,'var(--dark)'],['Entregadas',r.entregados,'#2e7d4f'],['Retornadas',v.retornado,v.retornado?'#b03030':'var(--text-soft)'],['A cobrar',v.aCobrar,'#a0842a']];})().map(function(x){return h('div',{key:x[0],style:{padding:'8px 6px',borderRadius:10,background:'#fff',border:'1px solid rgba(200,168,75,.22)',textAlign:'center'}},
              h('div',{style:{fontSize:9.5,fontWeight:800,letterSpacing:1,textTransform:'uppercase',color:'var(--text-soft)'}},x[0]),h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,color:x[2],lineHeight:1.1}},(+x[1]||0).toLocaleString('es-CL')));})),
          (tipos.length||secs.length)?h('div',{style:{marginBottom:10}},
            h('div',{style:{fontSize:10,fontWeight:800,letterSpacing:1.3,textTransform:'uppercase',color:'var(--text-soft)',marginBottom:5}},'Detalle facturable'),
            tipos.map(function(t){var n=r.grupos[t[0]]||0;var tar=t[0]==='porcobrar'?(window.__tarPorCobrar||3000):t[0]==='colina'?(cd.tarifaColina||cd.tarifa||0):t[0]==='ph'?(cd.tarifaPH||cd.tarifa||0):(cd[t[2]]||0);
              if(!n){var pesado=t[0]==='d10kg'||t[0]==='d18kg';
                return h('div',{key:t[0],style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,fontSize:12.5,padding:'5px 8px',margin:'3px 0',borderRadius:8,background:'rgba(183,121,31,.08)',border:'1px dashed rgba(183,121,31,.35)'}},
                  h('span',{style:{color:'#7a5a10'}},t[1],h('span',{style:{marginLeft:6}},'0 × '+fmt(tar)),h('div',{style:{fontSize:11,opacity:.85}},pesado?'Tiene precio especial y no hay ninguno marcado':'Tiene precio especial y no hay envíos en esa comuna')),
                  pesado&&!esP?h('button',{type:'button',onClick:function(){setModPes({txt:'',tipo:t[0]==='d18kg'?'18':'10',busy:false,res:null});},style:{border:'1px solid rgba(183,121,31,.45)',background:'#fff',color:'#7a5a10',borderRadius:999,padding:'4px 10px',fontSize:11.5,fontWeight:700,cursor:'pointer',whiteSpace:'nowrap'}},'Marcar '+(t[0]==='d18kg'?'XXL':'XL')):null);}
              return h('div',{key:t[0],style:{display:'flex',justifyContent:'space-between',gap:8,fontSize:12.5,padding:'4px 0',borderBottom:'1px dashed rgba(200,168,75,.22)'}},
              h('span',null,t[1],h('span',{style:{color:'var(--text-soft)',marginLeft:6}},n+' × '+fmt(tar))),h('b',{className:'mono',style:{color:tar?'var(--dark)':'#b03030'}},tar?fmt(n*tar):'sin tarifa'));}),
            // 15-12-2026: envíos que al cierre del período seguían en ruta y pasaron a Retorno/Siniestro DESPUÉS.
            // El recibo oficial los cobra en este período (regla de Luis) y se restan solos en el cobro siguiente.
            // Antes la tarjeta no los mostraba y el detalle no sumaba lo mismo que el total.
            (function(){var o=oficial[r.nombre];if(!o||o.error)return null;var sum=0;Object.keys(r.grupos||{}).forEach(function(k){sum+=+r.grupos[k]||0;});var n=(+o.facturables||0)-sum;if(n<=0)return null;var tar=+cd.tarifa||0;
              return h('div',{key:'pendcierre',style:{fontSize:12.5,padding:'5px 8px',margin:'3px 0',borderRadius:8,background:'rgba(43,92,140,.06)',border:'1px dashed rgba(43,92,140,.3)'}},
                h('div',{style:{display:'flex',justifyContent:'space-between',gap:8}},h('span',null,'Pendientes al cierre',h('span',{style:{color:'var(--text-soft)',marginLeft:6}},n+' × '+fmt(tar))),h('b',{className:'mono'},fmt(n*tar))),
                h('div',{style:{fontSize:11,color:'#2b5c8c',marginTop:2}},'Seguían en ruta al cerrar el período y pasaron a Retorno después. Se cobran aquí y se restan solos en el cobro siguiente.'));})(),
            secs.map(function(s){var n=r.gruposSeccion[s];return h('div',{key:s,style:{display:'flex',justifyContent:'space-between',gap:8,fontSize:12.5,padding:'4px 0',borderBottom:'1px dashed rgba(200,168,75,.22)'}},h('span',null,'Sección '+s,h('span',{style:{color:'var(--text-soft)',marginLeft:6}},n+' × '+fmt(tsc[s]||0))),h('b',{className:'mono'},fmt(n*(tsc[s]||0))));})):null,
          (function(){var cliK=String(r.nombre||'').trim().toUpperCase();var ss=sinPorCliente[cliK]||[];if(!ss.length)return null;
            var tv=ss.reduce(function(a,x){return a+(x.valor||0);},0),sinV=ss.filter(function(x){return !x.valor;}).length,desc=ss.reduce(function(a,x){return a+(x.descontado_cliente?(+x.descontado_cliente_valor||0):0);},0),nDesc=ss.filter(function(x){return x.descontado_cliente;}).length;
            return h('div',{style:{marginBottom:10,padding:'8px 10px',borderRadius:12,background:'rgba(211,47,47,.05)',border:'1px solid rgba(211,47,47,.22)'}},
              h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,fontSize:10,fontWeight:800,letterSpacing:1.3,textTransform:'uppercase',color:'#b03030',marginBottom:3}},
                h('span',null,'Siniestros del período ('+ss.length+')'+(esP?' · cerrados':'')),h('span',{className:'mono',style:{letterSpacing:0}},fmt(tv)+(sinV?' · '+sinV+' sin valor':''))),
              h('div',{style:{display:'flex',alignItems:'center',justifyContent:'flex-end',gap:5,margin:'2px 0 5px'}},h('span',{style:{fontSize:10.5,fontWeight:700,color:'var(--text-soft)',marginRight:2}},'Exportar'),
                [['excel','Excel'],['pdf','PDF'],['html','HTML']].map(function(b){return h('button',{key:b[0],type:'button',disabled:!!expSin,title:'Descargar los siniestros de '+r.nombre+' en '+b[1],onClick:function(){exportarSiniestros(r.nombre,ss,b[0]);},style:{border:'1px solid rgba(176,48,48,.35)',background:'#fff',color:'#b03030',borderRadius:999,padding:'2px 9px',fontSize:10.5,fontWeight:800,fontFamily:'inherit',cursor:expSin?'default':'pointer',opacity:expSin&&expSin!==r.nombre+b[0]?.5:1}},expSin===r.nombre+b[0]?'…':b[1]);})),
              (function(){var conV=ss.filter(function(x){return x.valor;});var todos=conV.length>0&&conV.every(function(x){return x.descontado_cliente;});
                return h('label',{style:{display:'flex',alignItems:'center',gap:7,fontSize:11,fontWeight:800,color:'#5a4a1a',marginBottom:5,cursor:conV.length?'pointer':'default'}},
                  h('input',{type:'checkbox',checked:todos,disabled:esP||!conV.length,onChange:function(e){var on=e.target.checked;conV.forEach(function(x){if(!!x.descontado_cliente!==on)sinCliSet(cliK,x,on?'descuento_facturacion':'no_pagado');});},style:{accentColor:'#2e7d4f',width:15,height:15}}),
                  'Marcar todos ('+conV.length+')',h('span',{style:{fontWeight:500,color:'var(--text-soft)',marginLeft:4}},'· o uno por uno abajo'));})(),
              h('div',{style:{maxHeight:190,overflowY:'auto',paddingRight:2}},ss.map(function(x){var pc=x.pago_cliente||'no_pagado';var on=!!x.descontado_cliente;var colP=pc==='no_pagado'?'#a15c00':pc==='descuento_facturacion'?'#b03030':'#2e7d4f';
                return h('div',{key:x.id,style:{display:'grid',gridTemplateColumns:'auto 1fr auto',gap:'2px 8px',alignItems:'center',fontSize:11.5,padding:'4px 2px',borderBottom:'1px dashed rgba(211,47,47,.14)',background:on?'rgba(46,125,79,.07)':'transparent',borderRadius:6}},
                  h('input',{type:'checkbox',checked:on,title:on?'Se descuenta en el cobro. Desmarca para quitarlo':(x.valor?'Descontar '+fmt(x.valor)+' en este cobro':'Sin valor: no se puede descontar'),disabled:esP||(!on&&!x.valor),onChange:function(e){sinCliSet(cliK,x,e.target.checked?'descuento_facturacion':'no_pagado');},style:{accentColor:'#2e7d4f',width:15,height:15,cursor:'pointer',gridRow:'span 2'}}),
                  h('span',{style:{minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},h('span',{className:'mono'},x.codigo),h('span',{style:{color:'var(--text-soft)',marginLeft:6}},String(x.fecha_siniestro||'').slice(8,10)+'-'+String(x.fecha_siniestro||'').slice(5,7)+(x.mensajero?' · '+String(x.mensajero).replace(/,\s*/g,' '):''))),
                  x.valor?h('b',{className:'mono',style:{color:on?'#2e7d4f':'#8a1f1f',textAlign:'right'}},(on?'−':'')+fmt(x.valor)):h('span',{style:{fontSize:10,fontWeight:800,color:'#a15c00',textAlign:'right'}},'Falta valor'),
                  h('select',{value:pc,disabled:esP,title:esP?'Cobro pagado: siniestros cerrados':'Forma de pago al cliente',onChange:function(e){sinCliSet(cliK,x,e.target.value);},style:{gridColumn:'2 / span 2',justifySelf:'start',fontSize:10,fontWeight:800,color:colP,background:colP+'12',border:'1px solid '+colP+'55',borderRadius:999,padding:'1px 6px',fontFamily:'inherit',cursor:'pointer',maxWidth:'100%'}},
                    Object.keys(PAGO_CLI_TXT).map(function(k){return h('option',{key:k,value:k},PAGO_CLI_TXT[k]);})));})),
              h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:11.5,fontWeight:800,marginTop:6,color:desc?'#2e7d4f':'var(--text-soft)'}},h('span',null,'A descontar en el cobro ('+nDesc+')'),h('span',{className:'mono'},desc?'−'+fmt(desc):'$0')));})(),
          h('div',{style:{flex:1}}),
          cajaTotal(r),
          slotComprobante(r),
          h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},
            h('button',{type:'button',className:'btn-futurista btn-f-gold',onClick:function(){abrirDetalleCobro(r);},style:{flex:'1 1 120px',padding:'9px 12px'}},'Detalle de cobro'),
            h('button',{type:'button',className:'btn-futurista btn-f-ghost',disabled:!!busyCli[r.nombre],onClick:function(){enviarWhatsApp(r.nombre);},style:{flex:'1 1 100px',padding:'9px 12px'}},(estados[r.nombre]||{}).enviado_at?'Reenviar WhatsApp':'WhatsApp'),
            h('button',{type:'button',disabled:!!busyCli[r.nombre]||!oficial[r.nombre],onClick:function(){marcarPagado(r.nombre);},style:{flex:'1 1 120px',padding:'9px 12px',borderRadius:12,cursor:'pointer',fontWeight:800,fontSize:12.5,fontFamily:'inherit',border:esP?'1px solid #2e9d5f':'1px solid #2e9d5f',background:esP?'#fff':'linear-gradient(180deg,#3fbf78,#2e9d5f)',color:esP?'#2e7d4f':'#fff'}},busyCli[r.nombre]?'Guardando…':(esP?'Quitar pagado':'Marcar pagado')),
            h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:function(){descargarDetalleCobro(r);},style:{padding:'9px 12px'}},'Descargar')));
      })):
    h('div',{className:'table-wrap',style:{marginBottom:22}},h('table',null,
      h('thead',null,h('tr',null,['#','Cliente','Recibidas','Entregadas','Retornadas','A cobrar','Efectividad','Neto','IVA','Total a cobrar',''].map(function(c,i){return h('th',{key:i,style:i>1&&i<10?{textAlign:'right'}:null},c);}))),
      h('tbody',null,lista.map(function(r){var v=cuentaCli(r);return h('tr',{key:r.nombre},
        h('td',{className:'mono'},resumen.indexOf(r)+1),h('td',{style:{fontWeight:700}},r.nombre),
        h('td',{className:'mono',style:{textAlign:'right'}},r.total),h('td',{className:'mono',style:{textAlign:'right',color:'#2e7d4f'}},r.entregados),
        h('td',{className:'mono',style:{textAlign:'right',color:v.retornado?'#b03030':'var(--text-soft)'}},v.retornado),h('td',{className:'mono',style:{textAlign:'right',fontWeight:700}},v.aCobrar),
        h('td',{className:'mono',style:{textAlign:'right',color:colEf(r.efectividad)}},pctF(r.efectividad)),
        h('td',{className:'mono',style:{textAlign:'right'}},oficial[r.nombre]&&!oficial[r.nombre].error?fmt(oficial[r.nombre].totalNeto):'…'),h('td',{className:'mono',style:{textAlign:'right',color:'var(--text-soft)'}},oficial[r.nombre]&&!oficial[r.nombre].error?fmt(oficial[r.nombre].iva):'…'),
        h('td',{className:'mono',style:{textAlign:'right',fontWeight:800,color:(estados[r.nombre]||{}).pagado?'#2e9d5f':'#a0842a',background:(estados[r.nombre]||{}).pagado?'rgba(46,157,95,.1)':'transparent'}},oficial[r.nombre]&&!oficial[r.nombre].error?fmt(oficial[r.nombre].totalAPagar)+((estados[r.nombre]||{}).pagado?' · pagado':''):'…'),
        h('td',null,h('div',{style:{display:'flex',gap:6}},h('button',{type:'button',className:'btn-futurista btn-f-gold',onClick:function(){abrirDetalleCobro(r);},style:{padding:'5px 10px',fontSize:11}},'Detalle'),h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:function(){descargarDetalleCobro(r);},style:{padding:'5px 10px',fontSize:11}},'Descargar'))));}),
        h('tr',{style:{background:'var(--dark)'}},h('td',null),h('td',{style:{color:'#ffe59a',fontWeight:800}},'TOTALES'),
          h('td',{className:'mono',style:{textAlign:'right',color:'#fff'}},totales.total),h('td',{className:'mono',style:{textAlign:'right',color:'#fff'}},totales.entregados),
          h('td',{className:'mono',style:{textAlign:'right',color:'#fff'}},verificacionTotales.retornado),h('td',{className:'mono',style:{textAlign:'right',color:'#fff'}},verificacionTotales.aCobrar),
          h('td',{className:'mono',style:{textAlign:'right',color:'#fff'}},totales.total?pctF(totales.entregados/totales.total):'—'),
          h('td',{className:'mono',style:{textAlign:'right',color:'#fff'}},fmt(resumen.reduce(function(x,r){var o=oficial[r.nombre];return x+(o&&!o.error?o.totalNeto:0);},0))),h('td',{className:'mono',style:{textAlign:'right',color:'#fff'}},fmt(resumen.reduce(function(x,r){var o=oficial[r.nombre];return x+(o&&!o.error?o.iva:0);},0))),
          h('td',{className:'mono',style:{textAlign:'right',color:'#7ee0ad',fontWeight:800}},totOf.listos<nConCobro?'…':fmt(totOf.total)),h('td',null))))),
    // ── Recibido vs retornado ──
    h('div',{style:{borderRadius:20,padding:'16px 18px',background:'radial-gradient(130% 90% at 0% 0%,#ffffff,#fbf6ea 60%,#f2e8cf)',border:'1px solid rgba(200,168,75,.35)',boxShadow:'0 22px 40px -26px rgba(43,46,32,.4)'}},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:10}},
        h('div',null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:2,color:'var(--dark)'}},'Recibido vs. retornado'),
          h('div',{style:{fontSize:12,color:'var(--text-soft)',maxWidth:820,lineHeight:1.45}},'Recibido = despachados en el período (fecha de recepción). Retornado = quedaron en Retorno dentro del período (fecha real del estado). A cobrar = recibido − retornado; es un conteo de piezas para cuadrar rápido.')),
        h('div',{style:{display:'flex',gap:8}},
          h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:function(){setVerVerif(!verVerif);},style:{padding:'8px 14px'}},verVerif?'Ocultar detalle':'Ver detalle'),
          h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:exportarVerificacionExcel,style:{padding:'8px 14px'}},'Exportar Excel'))),
      h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginTop:12}},
        [['Recibido',verificacionTotales.recibido,'#1565c0'],['Retornado',verificacionTotales.retornado,'#b03030'],['A cobrar',verificacionTotales.aCobrar,'#2e7d4f']].map(function(x){return h('div',{key:x[0],style:{flex:'1 1 160px',padding:'10px 14px',borderRadius:14,background:'#fff',border:'1px solid rgba(200,168,75,.3)',borderBottom:'4px solid '+x[2]}},
          h('div',{style:{fontSize:10.5,fontWeight:800,letterSpacing:1.3,textTransform:'uppercase',color:'var(--text-soft)'}},x[0]),h('div',{style:{fontFamily:'Bebas Neue',fontSize:30,color:x[2]}},cargandoRetornos&&x[0]!=='Recibido'?'…':(+x[1]).toLocaleString('es-CL')));})),
      verVerif?(cargandoRetornos?h('div',{className:'info-banner',style:{marginTop:12}},'Calculando retornos del período...'):
        h('div',{className:'table-wrap',style:{marginTop:12}},h('table',null,
          h('thead',null,h('tr',null,h('th',null,'Cliente'),h('th',{style:{textAlign:'right'}},'Recibido'),h('th',{style:{textAlign:'right'}},'Retornado'),h('th',{style:{textAlign:'right'}},'A cobrar (piezas)'))),
          h('tbody',null,verificacionPiezas.map(function(r){return h('tr',{key:r.nombre},h('td',{style:{fontWeight:700}},r.nombre),h('td',{className:'mono',style:{textAlign:'right'}},r.recibido),h('td',{className:'mono',style:{textAlign:'right',color:r.retornado?'#b03030':'var(--text-soft)'}},r.retornado),h('td',{className:'mono',style:{textAlign:'right',fontWeight:700,color:'#2e7d4f'}},r.aCobrar));}))))):null));
}

// 12-10-2026: pestaña "Tarifas de Pago" -- ÚNICA fuente de tarifas de pago a mensajeros, armada
// igual que la planilla semanal de Luis: tarifa plana por pieza + extra por cada pieza de periferia
// (y a quién se le paga ese extra). Todo se guarda en la tabla mensajeros (tarifa, extra_periferia,
// periferia_paga_a), la misma que lee Gestión de Mensajeros y las Ganancias del rider. Ya no se
// usan tarifas por comuna (tarifas_comunas queda sin uso). Al guardar se recalcula la semana.
function normNombreTarifa(n){return(n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').toUpperCase().trim();}
function TarifasPagoTab(props){
  // 08-11-2026: rediseño. Lee las fichas frescas de la tabla mensajeros (tarifa, periferia, extra por comuna,
  // tarifa de retiro) y las muestra como tarjetas editables; se guardan solo los campos cambiados.
  var toast=props.toast, onGuardado=props.onGuardado, h=React.createElement;
  var _l=React.useState(null); var lista=_l[0]; var setLista=_l[1];
  var _ed=React.useState({}); var edits=_ed[0]; var setEdits=_ed[1];
  var _guard=React.useState(false); var guardando=_guard[0]; var setGuardando=_guard[1];
  var _busq=React.useState(''); var busq=_busq[0]; var setBusq=_busq[1];
  var _fil=React.useState('todos'); var filtro=_fil[0]; var setFiltro=_fil[1];
  var _ord=React.useState('nombre'); var orden=_ord[0]; var setOrden=_ord[1];
  function cargar(){db.from('mensajeros').select('id,nombre,activo,tarifa,extra_periferia,periferia_paga_a,extra_comuna,extra_comuna_tarifa,tarifa_retiro').then(function(r){
    if(r.error){toast&&toast('Error: '+r.error.message);setLista([]);return;}
    var vistos={};setLista((r.data||[]).filter(function(m){return m.activo!==false;}).filter(function(m){var k=normNombreTarifa(m.nombre);if(vistos[k])return false;vistos[k]=true;return true;}));});}
  React.useEffect(cargar,[]);
  function valor(m,c){var e=edits[m.id];if(e&&e[c]!==undefined)return e[c];var v=m[c];if(v==null)return (c==='periferia_paga_a'||c==='extra_comuna')?'':0;return v;}
  function setCampo(m,c,v){setEdits(function(p){var n=Object.assign({},p);n[m.id]=Object.assign({},n[m.id]||{});n[m.id][c]=v;return n;});}
  var dirty=Object.keys(edits).length;
  async function guardar(){
    setGuardando(true);
    try{
      var ids=Object.keys(edits);
      for(var i=0;i<ids.length;i++){
        var m=(lista||[]).find(function(x){return String(x.id)===String(ids[i]);});if(!m)continue;
        var e=edits[ids[i]],upd={};
        if(e.tarifa!==undefined)upd.tarifa=Math.round(+e.tarifa||0);
        if(e.extra_periferia!==undefined)upd.extra_periferia=Math.round(+e.extra_periferia||0);
        if(e.periferia_paga_a!==undefined)upd.periferia_paga_a=e.periferia_paga_a?normNombreTarifa(e.periferia_paga_a):null;
        if(e.extra_comuna!==undefined)upd.extra_comuna=e.extra_comuna?String(e.extra_comuna).trim().toUpperCase():null;
        if(e.extra_comuna_tarifa!==undefined)upd.extra_comuna_tarifa=Math.round(+e.extra_comuna_tarifa||0);
        if(e.tarifa_retiro!==undefined)upd.tarifa_retiro=Math.round(+e.tarifa_retiro||0);
        var r=await db.from('mensajeros').update(upd).eq('id',m.id);
        if(r.error)throw new Error(m.nombre+': '+r.error.message);
      }
      setEdits({});toast&&toast('Tarifas guardadas ('+ids.length+' mensajero'+(ids.length===1?'':'s')+')');cargar();onGuardado&&onGuardado();
    }catch(e){toast&&toast('Error al guardar: '+e.message);}
    setGuardando(false);
  }
  var fmt=function(n){return '$'+Math.round(+n||0).toLocaleString('es-CL');};
  if(!lista)return h('div',{className:'info-banner',style:{margin:'0 20px'}},'Cargando tarifas...');
  var todos=lista.slice();
  var conPer=todos.filter(function(m){return +valor(m,'extra_periferia')>0;}),conCom=todos.filter(function(m){return valor(m,'extra_comuna')&&+valor(m,'extra_comuna_tarifa')>0;});
  var tarifas=todos.map(function(m){return +valor(m,'tarifa')||0;}).filter(function(x){return x>0;});
  var prom=tarifas.length?tarifas.reduce(function(a,b){return a+b;},0)/tarifas.length:0;
  var mx=Math.max.apply(null,tarifas.concat([1])),mn=tarifas.length?Math.min.apply(null,tarifas):0;
  var dist={};tarifas.forEach(function(t){dist[t]=(dist[t]||0)+1;});var distK=Object.keys(dist).map(Number).sort(function(a,b){return a-b;});var maxDist=Math.max.apply(null,distK.map(function(k){return dist[k];}).concat([1]));
  var vis=todos.filter(function(m){var k=normNombreTarifa(m.nombre);if(busq.trim()&&k.indexOf(busq.trim().toUpperCase())<0)return false;
    if(filtro==='periferia')return +valor(m,'extra_periferia')>0;if(filtro==='comuna')return !!valor(m,'extra_comuna');if(filtro==='editados')return !!edits[m.id];return true;});
  vis.sort(function(a,b){return orden==='tarifa'?(+valor(b,'tarifa'))-(+valor(a,'tarifa')):normNombreTarifa(a.nombre).localeCompare(normNombreTarifa(b.nombre),'es');});
  var kpi=function(l,v,c,s){return h('div',{style:{flex:'1 1 170px',padding:'14px 16px',borderRadius:16,background:'linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.03))',border:'1px solid rgba(255,255,255,.1)'}},
    h('div',{style:{fontSize:10.5,fontWeight:800,letterSpacing:1.5,textTransform:'uppercase',color:'rgba(233,228,210,.65)'}},l),h('div',{style:{fontFamily:'Bebas Neue',fontSize:32,lineHeight:1.05,color:c,textShadow:'0 0 16px '+c+'44'}},v),s?h('div',{style:{fontSize:11.5,color:'rgba(233,228,210,.7)'}},s):null);};
  var chip=function(v,l){var a=filtro===v;return h('button',{key:v,type:'button',onClick:function(){setFiltro(v);},style:{padding:'7px 13px',borderRadius:999,border:'1px solid '+(a?'#c8a84b':'var(--border)'),background:a?'rgba(200,168,75,.18)':'#fff',fontWeight:700,fontSize:12,cursor:'pointer'}},l);};
  var campo=function(m,c,label,color,ancho,pre){var cambiado=edits[m.id]&&edits[m.id][c]!==undefined;return h('label',{style:{display:'flex',flexDirection:'column',gap:4,flex:'1 1 '+(ancho||110)+'px',minWidth:0}},
    h('span',{style:{fontSize:10,fontWeight:800,letterSpacing:1.2,textTransform:'uppercase',color:'var(--text-soft)'}},label),
    h('div',{style:{display:'flex',alignItems:'center',borderRadius:10,background:'#fff',border:'1px solid '+(cambiado?'#c8a84b':'rgba(200,168,75,.3)'),boxShadow:cambiado?'0 0 0 3px rgba(200,168,75,.2)':'inset 0 2px 4px rgba(0,0,0,.05)',padding:'0 10px'}},
      pre?h('span',{style:{color:'var(--text-soft)',fontSize:13,marginRight:2}},pre):null,
      h('input',{type:'number',value:valor(m,c),onFocus:function(e){e.target.select();},onChange:function(e){setCampo(m,c,e.target.value);},style:{width:'100%',border:'none',outline:'none',background:'transparent',padding:'8px 0',fontFamily:'JetBrains Mono',fontSize:15,fontWeight:700,color:color||'var(--dark)',textAlign:'right'}})));};
  return h('div',{style:{padding:'0 20px 90px'}},
    h('div',{style:{borderRadius:20,padding:'18px 20px',marginBottom:18,background:'radial-gradient(120% 120% at 20% 0%,#3b402c,#1a1d13)',border:'1px solid rgba(200,168,75,.38)',boxShadow:'0 22px 40px -22px rgba(20,22,15,.7)'}},
      h('div',{style:{display:'flex',justifyContent:'space-between',flexWrap:'wrap',gap:12,marginBottom:14}},
        h('div',null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:28,letterSpacing:2.2,color:'#fff',lineHeight:1}},'Tarifas de pago'),
          h('div',{style:{fontSize:12.5,color:'rgba(233,228,210,.75)',marginTop:4,maxWidth:760,lineHeight:1.45}},'Única fuente de tarifas para Pago Semanal y el Resumen. Pago = piezas entregadas × tarifa base + extra por pieza de periferia (comunas "- PERIFERIA") + extra por comuna si corresponde. El extra de periferia se le puede abonar a otro mensajero.')),
        h('div',{style:{display:'flex',alignItems:'flex-end',gap:4,height:70,padding:'0 6px'}},distK.map(function(k){return h('div',{key:k,title:fmt(k)+': '+dist[k]+' mensajeros',style:{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'flex-end',height:'100%'}},
          h('div',{style:{fontSize:10,color:'#fff',fontWeight:800}},dist[k]),h('div',{style:{width:22,height:Math.max(4,Math.round(dist[k]/maxDist*44)),borderRadius:'5px 5px 2px 2px',background:'linear-gradient(180deg,#f0d27a,#a8842e)'}}),h('div',{style:{fontSize:9.5,color:'rgba(233,228,210,.7)',marginTop:2}},(k/1000).toFixed(k%1000?2:1).replace('.',',')+'k'));}))),
      h('div',{style:{display:'flex',gap:10,flexWrap:'wrap'}},
        kpi('Mensajeros activos',todos.length,'#9fd3ea'),
        kpi('Tarifa promedio',fmt(prom),'#ffe59a','entre '+fmt(mn)+' y '+fmt(mx)),
        kpi('Con extra periferia',conPer.length,'#7ee0ad',conPer.map(function(m){return normNombreTarifa(m.nombre).split(' ')[0]+' '+fmt(valor(m,'extra_periferia'));}).slice(0,4).join(' · ')),
        kpi('Con extra por comuna',conCom.length,'#ffb27a',conCom.map(function(m){return normNombreTarifa(m.nombre).split(' ')[0]+' · '+valor(m,'extra_comuna');}).join(' · ')))),
    h('div',{style:{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',marginBottom:16}},
      h('input',{className:'form-input',placeholder:'Buscar mensajero',value:busq,onChange:function(e){setBusq(e.target.value);},style:{margin:0,maxWidth:280}}),
      chip('todos','Todos ('+todos.length+')'),chip('periferia','Con periferia ('+conPer.length+')'),chip('comuna','Extra por comuna ('+conCom.length+')'),dirty?chip('editados','Editados ('+dirty+')'):null,
      h('div',{style:{flex:1}}),
      h('div',{style:{display:'flex',gap:6}},[['nombre','Nombre'],['tarifa','Mayor tarifa']].map(function(o){var a=orden===o[0];return h('button',{key:o[0],type:'button',onClick:function(){setOrden(o[0]);},style:{padding:'7px 12px',borderRadius:999,border:'1px solid '+(a?'#c8a84b':'var(--border)'),background:a?'rgba(200,168,75,.18)':'#fff',fontWeight:700,fontSize:12,cursor:'pointer'}},o[1]);}))),
    h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(min(100%,360px),1fr))',gap:16}},
      vis.map(function(m){var k=normNombreTarifa(m.nombre);var ex=+valor(m,'extra_periferia')||0;var editado=!!edits[m.id];var t=+valor(m,'tarifa')||0;
        return h('div',{key:m.id,style:{position:'relative',padding:'16px 16px 14px',borderRadius:18,background:'radial-gradient(130% 90% at 0% 0%,#ffffff,#fbf6ea 60%,#f2e8cf)',border:'1px solid '+(editado?'#c8a84b':'rgba(200,168,75,.35)'),borderTop:'1px solid #fff',boxShadow:'0 1px 0 #fff inset,0 -4px 0 '+(editado?'#e8a33a':'#c8a84b')+' inset,0 22px 36px -24px rgba(43,46,32,.45),0 4px 10px rgba(43,46,32,.06)'}},
          h('div',{style:{display:'flex',alignItems:'center',gap:12,marginBottom:12}},
            h('div',{style:{width:42,height:42,borderRadius:'50%',flex:'none',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'Bebas Neue',fontSize:18,color:'#2b2e20',background:'radial-gradient(circle at 32% 28%,#fff6cf,#f0cd62 40%,#b8902e 85%)',boxShadow:'0 6px 12px rgba(168,132,46,.3),inset 0 -3px 6px rgba(0,0,0,.2),inset 0 3px 6px rgba(255,255,255,.7)'}},k.split(' ').map(function(x){return x[0];}).slice(0,2).join('')),
            h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:800,fontSize:15,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},k),
              h('div',{style:{display:'flex',alignItems:'center',gap:6,marginTop:4}},h('div',{className:'tubo',style:{flex:1,height:7}},h('div',{className:'tubo-fill',style:{width:(t/mx*100)+'%',background:'linear-gradient(180deg,#f0d27a,#c8a84b 60%,#a8842e)'}})),h('span',{style:{fontSize:10.5,color:'var(--text-soft)'}},prom?((t>=prom?'+':'')+Math.round((t-prom)/prom*100)+'% vs prom.'):''))),
            editado?h('span',{style:{fontSize:10,fontWeight:800,color:'#a0642a',background:'rgba(232,163,58,.15)',border:'1px solid rgba(232,163,58,.5)',borderRadius:999,padding:'2px 8px'}},'Sin guardar'):null),
          h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginBottom:10}},
            campo(m,'tarifa','Tarifa por pieza','#1a1d13',120,'$'),
            campo(m,'extra_periferia','Extra periferia',ex>0?'#1565c0':'#9a9a8a',110,'$'),
            campo(m,'tarifa_retiro','Por retiro','#8a5a2b',100,'$')),
          h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',alignItems:'flex-end'}},
            h('label',{style:{display:'flex',flexDirection:'column',gap:4,flex:'1 1 150px',minWidth:0,opacity:ex>0?1:.5}},
              h('span',{style:{fontSize:10,fontWeight:800,letterSpacing:1.2,textTransform:'uppercase',color:'var(--text-soft)'}},'Periferia se abona a'),
              h('select',{value:valor(m,'periferia_paga_a')?normNombreTarifa(valor(m,'periferia_paga_a')):'',disabled:!(ex>0),onChange:function(e){setCampo(m,'periferia_paga_a',e.target.value);},style:{padding:'8px 10px',borderRadius:10,border:'1px solid rgba(200,168,75,.3)',fontSize:12.5,background:'#fff'}},
                h('option',{value:''},'Al mismo mensajero'),
                todos.filter(function(o){return normNombreTarifa(o.nombre)!==k;}).sort(function(a,b){return normNombreTarifa(a.nombre).localeCompare(normNombreTarifa(b.nombre),'es');}).map(function(o){return h('option',{key:o.id,value:normNombreTarifa(o.nombre)},normNombreTarifa(o.nombre));}))),
            h('label',{style:{display:'flex',flexDirection:'column',gap:4,flex:'1 1 120px',minWidth:0}},
              h('span',{style:{fontSize:10,fontWeight:800,letterSpacing:1.2,textTransform:'uppercase',color:'var(--text-soft)'}},'Extra en comuna'),
              h('input',{list:'tp-comunas',placeholder:'Ninguna',value:valor(m,'extra_comuna'),onChange:function(e){setCampo(m,'extra_comuna',e.target.value.toUpperCase());},style:{padding:'8px 10px',borderRadius:10,border:'1px solid rgba(200,168,75,.3)',fontSize:12.5,background:'#fff'}})),
            valor(m,'extra_comuna')?campo(m,'extra_comuna_tarifa','$ por pieza','#c26a12',90,'$'):null));
      })),
    h('datalist',{id:'tp-comunas'},(typeof COMUNAS_CHILE!=='undefined'?COMUNAS_CHILE:['PADRE HURTADO','PUENTE ALTO','COLINA','LAMPA','SAN BERNARDO']).filter(function(c){return !/PERIFERIA/.test(c);}).map(function(c){return h('option',{key:c,value:c});})),
    // barra de guardado flotante
    dirty?h('div',{style:{position:'fixed',left:'50%',bottom:22,transform:'translateX(-50%)',zIndex:9000,display:'flex',alignItems:'center',gap:14,padding:'12px 16px 12px 20px',borderRadius:16,background:'linear-gradient(160deg,#2f3325,#1c1f15)',border:'1px solid rgba(200,168,75,.5)',boxShadow:'0 20px 40px rgba(0,0,0,.4)',color:'#f3ecd6'}},
      h('span',{style:{fontWeight:700,fontSize:13.5}},dirty+' mensajero'+(dirty===1?'':'s')+' con cambios sin guardar'),
      h('button',{type:'button',className:'btn-futurista btn-f-ghost',onClick:function(){setEdits({});},style:{padding:'8px 14px'}},'Descartar'),
      h('button',{type:'button',className:'btn-futurista btn-f-gold',disabled:guardando,onClick:guardar,style:{padding:'8px 18px'}},guardando?'Guardando...':'Guardar cambios')):null);
}

// 12-10-2026: "Soporte Firmas" -- pago a las operadoras de teletrabajo que firman las entregas de
// ciertos mensajeros (Hiram: Jorge y Martín Gatica; Liz: Felipe Jara y Jonathan Ramírez). Cada
// firma = una pieza entregada por esos mensajeros en el período (fecha real de entrega, igual que
// el pago a mensajeros) x tarifa por firma, más el sueldo fijo. Reservado a Super Admin: la
// pestaña solo se muestra a Super Admin y las tablas soporte_firmas / soporte_firmas_pagos tienen
// RLS es_superadmin_activo(), así que un admin u operador no puede leerlas ni por la API.
function fechaISO(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function quincenaDe(fechaStr,desplazamiento){
  var d=new Date(fechaStr+'T12:00:00');
  var y=d.getFullYear(),m=d.getMonth(),primera=d.getDate()<=15;
  var idx=(y*12+m)*2+(primera?0:1)+(desplazamiento||0);
  var yy=Math.floor(idx/24),mm=Math.floor((idx%24)/2),pp=idx%2;
  var desde=new Date(yy,mm,pp===0?1:16),hasta=pp===0?new Date(yy,mm,15):new Date(yy,mm+1,0);
  return{desde:fechaISO(desde),hasta:fechaISO(hasta)};
}
// 08-11-2026: Soporte Firmas se paga por MES DE PAGO, igual que el pago a mensajeros: semanas de
// lunes a domingo y cada semana pertenece al mes donde termina (su domingo). Ej.: noviembre 2026 =
// semanas del 26-10 al 29-11; octubre 2026 = del 28-09 al 25-10. El sueldo es mensual (una vez por
// mes) y el extra por firmas se cierra semana a semana en orden de fechas.
function mesPagoDe(fechaStr,desplazamiento){
  var d=new Date(fechaStr+'T12:00:00');d.setDate(d.getDate()+((7-d.getDay())%7)); // domingo de su semana
  var y=d.getFullYear(),m=d.getMonth()+(desplazamiento||0);
  var ini=new Date(y,m,1);y=ini.getFullYear();m=ini.getMonth();
  var primerDom=new Date(y,m,1);primerDom.setDate(1+((7-primerDom.getDay())%7));
  var desde=new Date(primerDom);desde.setDate(desde.getDate()-6);
  var ult=new Date(y,m+1,0);var hasta=new Date(ult);hasta.setDate(ult.getDate()-ult.getDay());
  return{desde:fechaISO(desde),hasta:fechaISO(hasta),mes:ini.toLocaleDateString('es-CL',{month:'long',year:'numeric'})};
}
function semanasEntre(desde,hasta){var out=[],d=new Date(desde+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));var h=new Date(hasta+'T12:00:00');while(d<=h){out.push(fechaISO(d));d.setDate(d.getDate()+7);}return out;}
function PagoSemanalLazy(props){
  var _r=React.useState(!!window.__pagoSemanal),listo=_r[0],setListo=_r[1];
  React.useEffect(function(){if(!listo)loadScriptOnce('pago-semanal','modules/pago-semanal.js').then(function(){setListo(true);}).catch(function(){props.toast&&props.toast('No se pudo cargar Pago Semanal');});},[]);
  return listo?React.createElement(window.__pagoSemanal.PagoSemanal,props):React.createElement('div',{className:'info-banner',style:{margin:'0 20px'}},'Cargando...');
}
// 14-12-2026: PAGO DE OPERADORES por incidencias. Los operadores ya no ganan por firma: ganan un monto fijo por cada
// incidencia que reportaron y que terminó en MULTA (incidencias.estado='multa', comision_operador = quien la reportó).
// Regla de Luis: la comisión SALE de la multa, así que se gana cuando la multa se le DESCUENTA al mensajero en el Archivo de
// Pago (incidencias.descontado=true, descontado_semana dentro del mes de pago). Las aprobadas sin descontar se muestran aparte.
// El valor por incidencia vive en configuracion.comision_incidencia (lo usa clasificar_incidencia al aprobar la multa) y
// se puede cambiar aquí. El sueldo base mensual de Hiram y Liz sigue en soporte_firmas.sueldo.
function SoporteFirmasTab(props){
  var toast=props.toast,h=React.createElement,hoy=fechaHoyCL();
  var _per=React.useState(function(){return mesPagoDe(hoy,0);}),periodo=_per[0],setPeriodo=_per[1];
  var _ops=React.useState(null),ops=_ops[0],setOps=_ops[1];
  var _inc=React.useState(null),inc=_inc[0],setInc=_inc[1];var _pen=React.useState([]),pend=_pen[0],setPend=_pen[1];
  var _val=React.useState(null),valor=_val[0],setValor=_val[1];var _valE=React.useState(''),valorEd=_valE[0],setValorEd=_valE[1];
  var _hist=React.useState([]),hist=_hist[0],setHist=_hist[1];
  var _ab=React.useState({}),abierto=_ab[0],setAbierto=_ab[1];
  var _dirty=React.useState({}),dirty=_dirty[0],setDirty=_dirty[1];
  var _conf=React.useState(null),confirmar=_conf[0],setConfirmar=_conf[1];
  function cargarHist(){db.from('soporte_firmas_pagos').select('*').order('created_at',{ascending:false}).limit(30).then(function(r){setHist((r&&r.data)||[]);});}
  React.useEffect(function(){
    db.from('soporte_firmas').select('*').eq('activo',true).order('operador').then(function(r){if(r.error){toast&&toast('Error: '+r.error.message);setOps([]);return;}setOps(r.data||[]);});
    db.from('configuracion').select('valor').eq('clave','comision_incidencia').maybeSingle().then(function(r){var v=r&&r.data?+r.data.valor:300;setValor(isFinite(v)?v:300);setValorEd(String(isFinite(v)?v:300));});
    cargarHist();
  },[]);
  React.useEffect(function(){setInc(null);
    var CAMPOS='id,fecha,mensajero,motivo,monto,comision_operador,comision_monto,aprobado_at,descontado,descontado_semana';
    db.from('incidencias').select(CAMPOS).eq('estado','multa').eq('descontado',true).not('comision_operador','is',null).gte('descontado_semana',periodo.desde).lte('descontado_semana',periodo.hasta).order('descontado_semana',{ascending:true}).limit(5000)
      .then(function(r){if(r.error){toast&&toast('Error: '+r.error.message);setInc([]);return;}setInc(r.data||[]);});
    db.from('incidencias').select(CAMPOS).eq('estado','multa').eq('descontado',false).not('comision_operador','is',null).order('fecha',{ascending:true}).limit(5000)
      .then(function(r){setPend((r&&r.data)||[]);});
  },[periodo.desde,periodo.hasta]);
  var primer=function(n){return String(n||'').trim().toUpperCase().split(/\s+/)[0];};
  function guardarValor(){var v=Math.max(0,Math.round(+String(valorEd).replace(/[^\d]/g,'')||0));
    db.from('configuracion').upsert({clave:'comision_incidencia',valor:v,updated_at:new Date().toISOString()},{onConflict:'clave'}).then(function(r){
      if(r.error){toast&&toast('No se guardó: '+r.error.message);return;}
      setValor(v);setValorEd(String(v));
      // las multas del período que aún no se pagan toman el valor nuevo
      var ids=(inc||[]).concat(pend||[]).map(function(x){return x.id;});
      if(!ids.length){toast&&toast('Valor por incidencia: $'+v.toLocaleString('es-CL'));return;}
      db.from('incidencias').update({comision_monto:v}).in('id',ids).then(function(u){
        if(u.error){toast&&toast('Valor guardado, pero no se actualizaron las multas del período: '+u.error.message);return;}
        setInc((inc||[]).map(function(x){return Object.assign({},x,{comision_monto:v});}));setPend((pend||[]).map(function(x){return Object.assign({},x,{comision_monto:v});}));toast&&toast('Valor por incidencia: $'+v.toLocaleString('es-CL')+' (aplicado a las multas del período)');});
    });}
  function setSueldo(op,v){setOps(function(p){return p.map(function(o){return o.id===op.id?Object.assign({},o,{sueldo:v}):o;});});setDirty(Object.assign({},dirty,{[op.id]:true}));}
  function guardarSueldo(op){db.from('soporte_firmas').update({sueldo:+op.sueldo||0,updated_at:new Date().toISOString()}).eq('id',op.id).then(function(r){if(r.error){toast&&toast('Error: '+r.error.message);return;}var d=Object.assign({},dirty);delete d[op.id];setDirty(d);toast&&toast('Sueldo guardado');});}

  // personas: operadores con sueldo + quien tenga comisiones en el período
  var personas=[];var idx={};
  (ops||[]).forEach(function(o){var k=primer(o.operador);idx[k]={k:k,nombre:o.operador,op:o,lista:[]};personas.push(idx[k]);});
  (inc||[]).forEach(function(x){var k=primer(x.comision_operador);if(!idx[k]){idx[k]={k:k,nombre:x.comision_operador,op:null,lista:[]};personas.push(idx[k]);}
    if(idx[k].nombre.split(/\s+/).length<String(x.comision_operador).split(/\s+/).length)idx[k].nombre=x.comision_operador;idx[k].lista.push(x);});
  (pend||[]).forEach(function(x){var k=primer(x.comision_operador);if(!idx[k]){idx[k]={k:k,nombre:x.comision_operador,op:null,lista:[]};personas.push(idx[k]);}(idx[k].pend=idx[k].pend||[]).push(x);});
  personas.forEach(function(p){p.n=p.lista.length;p.pend=p.pend||[];p.com=p.lista.reduce(function(a,x){return a+(x.comision_monto!=null?+x.comision_monto:(valor||0));},0);p.sueldo=p.op?(+p.op.sueldo||0):0;p.total=p.sueldo+p.com;});
  personas.sort(function(a,b){return b.total-a.total;});
  var fmt=function(n){return '$'+Math.round(n||0).toLocaleString('es-CL');};
  var dmy=function(f){return f?f.split('-').reverse().join('-'):'';};
  var totalGen=personas.reduce(function(a,p){return a+p.total;},0),totalInc=personas.reduce(function(a,p){return a+p.n;},0);
  var pagadoDe=function(p){return hist.find(function(x){return primer(x.operador)===p.k&&x.desde===periodo.desde&&x.hasta===periodo.hasta;});};

  function registrar(p){
    db.from('soporte_firmas_pagos').insert({operador:p.nombre,desde:periodo.desde,hasta:periodo.hasta,firmas:p.n,tarifa_firma:valor||0,monto_firmas:p.com,sueldo:p.sueldo,total:p.total,
      detalle:{tipo:'incidencias',valor_incidencia:valor,incidencias:p.lista.map(function(x){return {id:x.id,fecha:x.fecha,mensajero:x.mensajero,motivo:x.motivo,multa:x.monto,descontado_semana:x.descontado_semana,comision:x.comision_monto};})}}).then(function(r){
      if(r.error){toast&&toast('Error: '+r.error.message);return;}setConfirmar(null);toast&&toast('Pago registrado a '+p.nombre);cargarHist();});}
  function recibo(p){var w=window.open('','_blank');
    var e=function(x){return String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');};
    var R='text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap',TS='font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B';
    var filas=p.lista.map(function(x){return '<tr><td>'+dmy(x.fecha)+'</td><td>'+e(x.mensajero)+'</td><td>'+e(x.motivo||'')+'<br><span style="font-size:10px;color:#777">Multa '+(x.monto?fmt(x.monto):'sin monto')+' · descontada semana del '+dmy(x.descontado_semana)+'</span></td><td style="'+R+'">'+fmt(x.comision_monto!=null?x.comision_monto:valor)+'</td></tr>';}).join('');
    var cuerpo='<div class="sec"><h2>1. Multas descontadas a mensajeros que dan comisión</h2><table class="tabla"><thead><tr><th>Fecha</th><th>Mensajero</th><th>Motivo</th><th style="text-align:right">Comisión</th></tr></thead><tbody>'+(filas||'<tr><td colspan="4">Sin incidencias en el período</td></tr>')
      +'<tr><td style="'+TS+'" colspan="3">'+p.n+' incidencia'+(p.n!==1?'s':'')+'</td><td style="'+R+';'+TS+'">'+fmt(p.com)+'</td></tr></tbody></table></div>'
      +'<div class="sec"><h2>2. Resumen de pago</h2><table class="tabla"><tbody>'+(p.sueldo?'<tr><td>Sueldo base mensual</td><td style="'+R+'">'+fmt(p.sueldo)+'</td></tr>':'')
      +'<tr><td>Incidencias con multa ('+p.n+' × '+fmt(valor)+')</td><td style="'+R+'">'+fmt(p.com)+'</td></tr><tr><td style="'+TS+'">Total a pagar</td><td style="'+R+';'+TS+'">'+fmt(p.total)+'</td></tr></tbody></table></div>';
    loadScriptOnce('doc-pdf','modules/doc-pdf.js').then(function(){var D=window.__docPDF;
      D.abrir(w,D.documentoHTML({tipo:'RECIBO DE PAGO',folio:'OP-'+periodo.hasta.slice(0,7).replace('-','')+'-'+p.k.replace(/[^A-Z]/g,'').slice(0,6),fechaDoc:dmy(hoy),
        titulo:'Recibo de pago — Operador(a)',subtitulo:'Mes de pago '+(periodo.mes||(dmy(periodo.desde)+' al '+dmy(periodo.hasta))),
        metaPares:[['Operador(a)',p.nombre],['Período','Del '+dmy(periodo.desde)+' al '+dmy(periodo.hasta),2],['Valor por incidencia con multa',fmt(valor)],['Sueldo base mensual',p.sueldo?fmt(p.sueldo):'—']],
        cuerpo:cuerpo,firmas:['TransPgso SpA · Empleador',p.nombre+' · Recibí conforme'],
        cierre:'Se paga cada incidencia reportada por el operador(a) que terminó en multa y que se le descontó al mensajero en el Archivo de Pago dentro del período. La comisión sale de ese descuento.',
        nombreArchivo:'Recibo_Operador_'+p.k+'_'+periodo.desde+'_al_'+periodo.hasta}));
    }).catch(function(){try{w&&w.close();}catch(x){}toast&&toast('No se pudo generar el recibo');});}

  var FS='"DM Sans",system-ui,-apple-system,"Segoe UI",sans-serif',TXT='#23261b',SUA='#7a7d6a';
  var btn=function(t,on,o){o=o||{};return h('button',{type:'button',onClick:on,disabled:o.dis,style:{border:'1px solid '+(o.dark?'#2b2e20':'rgba(43,46,32,.14)'),background:o.dark?'#2b2e20':'#fff',color:o.dark?'#fff':TXT,borderRadius:999,padding:'8px 14px',fontWeight:700,fontSize:12.5,cursor:o.dis?'default':'pointer',opacity:o.dis?.5:1,fontFamily:'inherit',whiteSpace:'nowrap'}},t);};
  var inpS={border:'1px solid rgba(43,46,32,.14)',borderRadius:10,padding:'8px 10px',fontFamily:'inherit',fontSize:14,fontVariantNumeric:'tabular-nums',textAlign:'right',width:120,outline:'none',background:'#fff'};
  var cargando=ops===null||inc===null||valor===null;
  return h('div',{style:{padding:'0 20px 24px',fontFamily:FS,color:TXT}},
    // barra superior
    h('div',{style:{display:'flex',gap:10,alignItems:'flex-end',flexWrap:'wrap',marginBottom:16}},
      h('div',null,h('div',{style:{fontSize:12,color:SUA,fontWeight:600,marginBottom:4}},'Desde'),h('input',{type:'date',value:periodo.desde,onChange:function(e){setPeriodo({desde:e.target.value,hasta:periodo.hasta});},style:Object.assign({},inpS,{width:150,textAlign:'left'})})),
      h('div',null,h('div',{style:{fontSize:12,color:SUA,fontWeight:600,marginBottom:4}},'Hasta'),h('input',{type:'date',value:periodo.hasta,onChange:function(e){setPeriodo({desde:periodo.desde,hasta:e.target.value});},style:Object.assign({},inpS,{width:150,textAlign:'left'})})),
      btn('Mes actual',function(){setPeriodo(mesPagoDe(hoy,0));}),btn('Mes anterior',function(){setPeriodo(mesPagoDe(hoy,-1));}),
      h('div',{style:{marginLeft:'auto',display:'flex',alignItems:'center',gap:8,background:'#fffdf9',border:'1px solid rgba(43,46,32,.08)',borderRadius:14,padding:'8px 12px'}},
        h('span',{style:{fontSize:13,fontWeight:600}},'Valor por incidencia con multa'),
        h('input',{value:valorEd,inputMode:'numeric',onChange:function(e){setValorEd(e.target.value);},style:Object.assign({},inpS,{width:90})}),
        btn('Guardar',guardarValor,{dark:1,dis:valor!=null&&String(valor)===String(valorEd).replace(/[^\d]/g,'')}))),
    periodo.mes?h('div',{style:{fontSize:13,color:SUA,margin:'-6px 0 16px'}},'Mes de pago ',h('b',{style:{color:TXT}},periodo.mes.charAt(0).toUpperCase()+periodo.mes.slice(1)),' · del '+dmy(periodo.desde)+' al '+dmy(periodo.hasta)):null,
    cargando?h('div',{style:{padding:30,textAlign:'center',color:SUA}},'Cargando…'):
    h(React.Fragment,null,
      // resumen
      h('div',{style:{display:'flex',flexWrap:'wrap',gap:12,marginBottom:18}},
        [['Total a pagar a operadores',fmt(totalGen),'#1f6b45'],['Multas descontadas que dan comisión',String(totalInc),TXT],['Valor por incidencia',fmt(valor),TXT]].map(function(k){return h('div',{key:k[0],style:{flex:'1 1 200px',background:'#fffdf9',border:'1px solid rgba(43,46,32,.07)',borderRadius:18,padding:'14px 18px'}},
          h('div',{style:{fontSize:12.5,color:SUA,fontWeight:600}},k[0]),h('div',{style:{fontSize:28,fontWeight:800,letterSpacing:-.5,fontVariantNumeric:'tabular-nums',color:k[2]}},k[1]));})),
      personas.length===0?h('div',{style:{padding:30,textAlign:'center',color:SUA}},'Sin operadores ni incidencias con multa en el período.'):
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,440px),1fr))',gap:16}},
        personas.map(function(p){var pg=pagadoDe(p);var ab=!!abierto[p.k];
          return h('div',{key:p.k,style:{background:'#fffdf9',border:'1px solid '+(pg?'#bfe5cf':'rgba(43,46,32,.07)'),borderRadius:20,padding:'18px 20px',boxShadow:'0 14px 30px -24px rgba(43,46,32,.35)'}},
            h('div',{style:{display:'flex',alignItems:'center',gap:12,marginBottom:14}},
              h('div',{style:{width:44,height:44,borderRadius:14,background:'#f1ead4',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:800,fontSize:18,color:'#8a6d1f'}},p.k.charAt(0)),
              h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontSize:17,fontWeight:800}},p.nombre),h('div',{style:{fontSize:12.5,color:SUA}},p.op?'Operador(a) de teletrabajo · sueldo + incidencias':'Solo incidencias con multa')),
              pg?h('span',{style:{fontSize:12,fontWeight:700,color:'#2f7a52',background:'#e9f7ef',borderRadius:999,padding:'4px 10px'}},'Pagado '+new Date(pg.created_at).toLocaleDateString('es-CL')):null),
            p.op?h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'10px 0',borderBottom:'1px solid rgba(43,46,32,.06)'}},
              h('span',{style:{fontSize:14,fontWeight:600}},'Sueldo base mensual'),
              h('span',{style:{display:'flex',gap:8,alignItems:'center'}},h('input',{value:p.op.sueldo,inputMode:'numeric',onChange:function(e){setSueldo(p.op,e.target.value.replace(/[^\d]/g,''));},style:inpS}),dirty[p.op.id]?btn('Guardar',function(){guardarSueldo(p.op);},{dark:1}):null)):null,
            h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'10px 0',borderBottom:'1px solid rgba(43,46,32,.06)',cursor:p.n?'pointer':'default'},onClick:function(){if(p.n)setAbierto(Object.assign({},abierto,{[p.k]:!ab}));}},
              h('div',null,h('div',{style:{fontSize:14,fontWeight:600}},'Multas descontadas a mensajeros'),h('div',{style:{fontSize:12,color:SUA}},p.n+' × '+fmt(valor)+(p.n?(ab?' · ocultar detalle':' · ver detalle'):''))),
              h('span',{style:{fontSize:15,fontWeight:700,fontVariantNumeric:'tabular-nums'}},fmt(p.com))),
            ab?h('div',{style:{maxHeight:260,overflowY:'auto',margin:'6px 0',borderRadius:12,background:'#f7f5ee'}},p.lista.map(function(x){return h('div',{key:x.id,style:{display:'flex',gap:10,justifyContent:'space-between',padding:'8px 12px',borderBottom:'1px solid rgba(43,46,32,.05)',fontSize:12.5}},
              h('span',{style:{minWidth:0}},h('b',null,dmy(x.fecha)),' · '+(x.mensajero||'')+(x.motivo?' · '+x.motivo:''),h('div',{style:{fontSize:11.5,color:SUA}},'Multa '+(x.monto?fmt(x.monto):'sin monto')+' · descontada semana del '+dmy(x.descontado_semana))),h('span',{style:{fontVariantNumeric:'tabular-nums',whiteSpace:'nowrap'}},fmt(x.comision_monto!=null?x.comision_monto:valor)));})):null,
            p.pend.length?h('div',{style:{marginTop:8,padding:'10px 12px',borderRadius:12,background:'#fdf8ec',border:'1px solid rgba(183,121,31,.18)',fontSize:12.5,color:'#7a5a10'}},
              h('b',null,p.pend.length+' multa'+(p.pend.length!==1?'s':'')+' aprobada'+(p.pend.length!==1?'s':'')+' aún sin descontar'),' · '+fmt(p.pend.length*(valor||0))+' que se suman solos cuando se descuenten al mensajero en el Archivo de Pago.',
              h('div',{style:{marginTop:6,maxHeight:120,overflowY:'auto'}},p.pend.map(function(x){return h('div',{key:x.id,style:{fontSize:11.5}},dmy(x.fecha)+' · '+(x.mensajero||'')+(x.motivo?' · '+x.motivo:'')+(x.monto?' · multa '+fmt(x.monto):' · multa sin monto'));}))):null,
            h('div',{style:{display:'flex',alignItems:'baseline',justifyContent:'space-between',padding:'14px 0 4px'}},h('span',{style:{fontSize:14,fontWeight:700}},'Total del mes'),h('span',{style:{fontSize:28,fontWeight:800,letterSpacing:-.5,fontVariantNumeric:'tabular-nums',color:'#1f6b45'}},fmt(p.total))),
            confirmar===p.k?h('div',{style:{marginTop:10,padding:'12px 14px',borderRadius:14,background:'#f4f1e8',fontSize:13}},'¿Registrar el pago de '+fmt(p.total)+' a '+p.nombre+' por este período?',
              h('div',{style:{display:'flex',gap:8,marginTop:10}},btn('Cancelar',function(){setConfirmar(null);}),btn('Sí, registrar pago',function(){registrar(p);},{dark:1}))):
            h('div',{style:{display:'flex',gap:8,marginTop:10,flexWrap:'wrap'}},btn('Recibo de pago',function(){recibo(p);}),pg?null:btn('Registrar pago',function(){setConfirmar(p.k);},{dark:1,dis:!p.total})));}))));
}

function PagosMensajeros(_ref18){let mensajeros=_ref18.mensajeros,mensajerosDia=_ref18.mensajerosDia,esAdmin=_ref18.esAdmin,toast=_ref18.toast,clientes=_ref18.clientes||[];
// Permisos GRANULARES dentro de "Pagos y Cobros": antes era un único interruptor (todo o nada),
// asi que para que un rol viera la Planilla de Retiros (que usan a diario) tambien quedaba
// viendo la tabla de Pagos con montos, adelantos y prestamos de cada mensajero -- informacion
// que Luis no quiere que Admin (a diferencia de Super Admin) tenga por que ver. Ahora cada
// pestaña interna (Pagos/Retiros/Productos/Consumo/Historial) tiene su propio permiso; si no
// llega la prop (por compatibilidad con algún llamado viejo) se asume acceso total, igual que
// el comportamiento de siempre.
var pp=_ref18.permisosPago||{pagos:true,tarifas:true,cobros:true,retiros:true,productos:true,consumo:true,adelantos:true,historial:true};
// 12-10-2026: nueva pestaña 'Tarifas de Pago' (usa el mismo permiso que 'Pagos' -- muestra y edita
// tarifas de cada mensajero, así que quien no ve Pagos tampoco la ve). 'Adelantos' pasa a llamarse
// 'Adelantos y Deudas' porque ahora registra también préstamos y siniestros a descontar.
// 'Soporte Firmas' (pago a las operadoras que firman entregas en nombre de mensajeros) es solo
// para Super Admin, además protegido por RLS en las tablas soporte_firmas*.
var esSuperAdminPagos=!!_ref18.esSuperAdmin;
var TABS_PAGOS=[{val:'semanal',label:'Pago Semanal',permAny:['pagos','retiros','consumo','siniestros']},{val:'soporte',label:'Pago de Operadores',soloSuper:true},{val:'tarifas',label:'Tarifas de Pago'},{val:'cobros',label:'Cobros a Clientes'}];
var tabsVisibles=TABS_PAGOS.filter(function(t){if(t.soloSuper)return esSuperAdminPagos;if(t.permAny)return t.permAny.some(function(k){return pp[k]!==false;});return pp[t.perm||t.val]!==false;});
const semanaActual=()=>{const hoy=new Date();const lunes=new Date(hoy);lunes.setDate(hoy.getDate()-((hoy.getDay()+6)%7));const sabado=new Date(lunes);sabado.setDate(lunes.getDate()+6);const fmt=d=>d.toLocaleDateString('es-CL',{day:'2-digit',month:'2-digit',year:'numeric'});return`${fmt(lunes)} al ${fmt(sabado)}`;};const _useState34=useState(semanaActual()),semana=_useState34[0],setSemana=_useState34[1];

// Fechas de rango para calcular envíos

var _fi=React.useState(()=>{var h=new Date();var lu=new Date(h);lu.setDate(h.getDate()-((h.getDay()+6)%7));return fechaHoyCL(lu);});

var fechaInicio=_fi[0];var setFechaInicio=_fi[1];

var _ff=React.useState(()=>{var h=new Date();var lu=new Date(h);lu.setDate(h.getDate()-((h.getDay()+6)%7));var sa=new Date(lu);sa.setDate(lu.getDate()+6);return fechaHoyCL(sa);});

var fechaFin=_ff[0];var setFechaFin=_ff[1];

var _calc=React.useState(false);var calculando=_calc[0];var setCalculando=_calc[1];

var _prDB=React.useState({});var prestamosDB=_prDB[0];var setPrestamosDB=_prDB[1];

var _prMod=React.useState(null);var prestamosModal=_prMod[0];var setPrestamosModal=_prMod[1];

var _adDB=React.useState({});var adelantosDB=_adDB[0];var setAdelantosDB=_adDB[1];

var _adMod=React.useState(null);var adelantosModal=_adMod[0];var setAdelantosModal=_adMod[1];

React.useEffect(function(){

  db.from('prestamos_mensajeros').select('*').gt('saldo_pendiente',0)

    .order('updated_at',{ascending:false})

    .then(function(r){

      if(!r.data)return;

      var mapa={};

      r.data.forEach(function(row){

        var key=row.mensajero_nombre.toUpperCase().trim();

        if(!mapa[key]||new Date(row.updated_at)>new Date(mapa[key].updated_at))

          mapa[key]={saldo:row.saldo_pendiente,updated_at:row.updated_at};

      });

      setPrestamosDB(mapa);

    });

},[]);

// Igual que prestamosDB pero para adelantos: guarda solo el ÚLTIMO saldo_pendiente de cada
// mensajero (la tabla es un historial donde cada fila es un movimiento, nunca se actualiza
// una fila existente) para saber cuánto le queda pendiente y arrastrarlo a la semana que sigue.
React.useEffect(function(){

  db.from('adelantos_mensajeros').select('*').gt('saldo_pendiente',0)

    .order('updated_at',{ascending:false})

    .then(function(r){

      if(!r.data)return;

      var mapa={};

      r.data.forEach(function(row){

        var key=row.mensajero_nombre.toUpperCase().trim();

        if(!mapa[key]||new Date(row.updated_at)>new Date(mapa[key].updated_at))

          mapa[key]={saldo:row.saldo_pendiente,updated_at:row.updated_at};

      });

      setAdelantosDB(mapa);

    });

},[]);

async function cerrarSemana(){

  if(!confirm('¿Guardar ahora mismo el cierre de la semana '+semana+'?\nEsto ya se guarda solo automáticamente, este botón solo lo fuerza al instante.'))return;

  toast('💾 Guardando cierre semanal...');

  try{

    await autoGuardarCierreSemanal();

    toast('✓ Semana '+semana+' guardada correctamente');

  }catch(e){toast('⚠ Error: '+e.message);}

}

async function guardarPrestamo(nombre,montoDesc,saldoPrev,sem){

  var nuevoSaldo=Math.max(0,saldoPrev-montoDesc);

  try{

    await db.from('prestamos_mensajeros').insert({

      mensajero_nombre:nombre,semana:sem,monto_prestado:0,

      monto_descontado:montoDesc,saldo_pendiente:nuevoSaldo,nota:'Descuento '+sem

    });

    setPrestamosDB(function(prev){

      var n=Object.assign({},prev);

      n[nombre.toUpperCase().trim()]={saldo:nuevoSaldo,updated_at:new Date().toISOString()};

      return n;

    });

  }catch(e){console.warn(e);}

  return nuevoSaldo;

}

// Descuenta un adelanto al marcar un pago como PAGADO -- mismo patrón que guardarPrestamo:
// inserta un movimiento nuevo con el saldo resultante en vez de pisar uno existente, así queda
// historial completo. Si lo que se descuenta ESTA semana (p.adelanto, que el admin edita a mano
// en la tabla de Pagos) no alcanza a cubrir todo el saldo, el resto queda pendiente solo y
// vuelve a aparecer la semana que sigue -- sin que nadie tenga que hacer nada extra.
async function guardarAdelanto(nombre,montoDesc,saldoPrev,sem){

  var nuevoSaldo=Math.max(0,saldoPrev-montoDesc);

  try{

    await db.from('adelantos_mensajeros').insert({

      mensajero_nombre:nombre,semana:sem,monto_adelanto:0,

      monto_descontado:montoDesc,saldo_pendiente:nuevoSaldo,nota:'Descuento '+sem

    });

    setAdelantosDB(function(prev){

      var n=Object.assign({},prev);

      n[nombre.toUpperCase().trim()]={saldo:nuevoSaldo,updated_at:new Date().toISOString()};

      return n;

    });

  }catch(e){console.warn(e);}

  return nuevoSaldo;

}

// Registra una SOLICITUD nueva de adelanto (el mensajero pide plata) -- esto SUMA al saldo
// pendiente en vez de restar. Esta es la pieza que a Préstamos le faltaba: sin esto, la única
// forma de "crear" un préstamo era escribir un monto directo en la fila de Pagos y marcarla
// PAGADO, lo que fijaba a la vez el monto pedido Y el descuento en el mismo paso.
async function registrarAdelanto(nombre,monto,nota,fecha,tipo,codigo){

  var key=nombre.toUpperCase().trim();

  var saldoPrev=(adelantosDB[key]&&adelantosDB[key].saldo)||0;

  var nuevoSaldo=saldoPrev+monto;

  try{

    await db.from('adelantos_mensajeros').insert({

      mensajero_nombre:nombre,semana:semana,monto_adelanto:monto,fecha:fecha||fechaHoyCL(),

      monto_descontado:0,saldo_pendiente:nuevoSaldo,tipo:tipo||'adelanto',codigo:codigo||null,nota:nota||((TIPOS_DEUDA_LBL[tipo]||'Adelanto')+' registrado '+semana)

    });

    setAdelantosDB(function(prev){

      var n=Object.assign({},prev);

      n[key]={saldo:nuevoSaldo,updated_at:new Date().toISOString()};

      return n;

    });

    toast&&toast('✓ Cargo registrado: $'+Math.round(monto).toLocaleString('es-CL')+' · nueva deuda $'+Math.round(nuevoSaldo).toLocaleString('es-CL'));

  }catch(e){console.warn(e);toast&&toast('⚠ Error al registrar el adelanto');}

}

// Corrige a mano el saldo pendiente de un adelanto (Luis pidió que sean "modificables"). Igual
// que las demás operaciones, no pisa una fila -- inserta un movimiento de ajuste nuevo, así el
// historial siempre muestra por qué cambió el saldo.
async function ajustarSaldoAdelanto(nombre,nuevoSaldo){

  var key=nombre.toUpperCase().trim();

  var saldoPrev=(adelantosDB[key]&&adelantosDB[key].saldo)||0;

  var nuevoSaldoFinal=Math.max(0,nuevoSaldo);

  try{

    await db.from('adelantos_mensajeros').insert({

      mensajero_nombre:nombre,semana:semana,monto_adelanto:nuevoSaldoFinal>saldoPrev?(nuevoSaldoFinal-saldoPrev):0,

      monto_descontado:nuevoSaldoFinal<saldoPrev?(saldoPrev-nuevoSaldoFinal):0,saldo_pendiente:nuevoSaldoFinal,

      nota:'Ajuste manual del saldo'

    });

    setAdelantosDB(function(prev){

      var n=Object.assign({},prev);

      n[key]={saldo:nuevoSaldoFinal,updated_at:new Date().toISOString()};

      return n;

    });

    toast&&toast('✓ Saldo de adelanto ajustado');

  }catch(e){console.warn(e);toast&&toast('⚠ Error al ajustar el saldo');}

}

// Antes el descuento del préstamo al marcar PAGADO solo estaba conectado en UNA de las tres
// formas de cambiar el estado de un pago (el botón dentro del detalle de una tarjeta KPI) --
// el <select> de la tabla principal y el botón de la vista de Tarjetas cambiaban el estado
// pero jamás avisaban a prestamos_mensajeros, así que el saldo del mensajero nunca bajaba salvo
// que el admin usara justo esa pantalla puntual. Ahora las tres pasan por esta única función,
// y también dispara el mismo descuento para Adelantos.
// prestamoDescontado/adelantoDescontado marcan si ESTE pago ya aplicó su descuento, para que
// alternar PAGADO/PENDIENTE varias veces no vuelva a restar el mismo monto del saldo cada vez.
async function marcarEstado(p,nuevoEstadoForzado){
  const nuevoEstado=nuevoEstadoForzado||(p.estado==='PAGADO'?'PENDIENTE':'PAGADO');
  updatePago(p.id,'estado',nuevoEstado);
  // 12-10-2026: nada queda "cerrado". Si un pago marcado PAGADO vuelve a PENDIENTE (para corregir
  // un error), se devuelve a la cuenta de deuda / préstamo lo que se había descontado, así se puede
  // cambiar el monto y volver a marcar PAGADO sin que el saldo quede descontado dos veces.
  if(nuevoEstado==='PENDIENTE'&&p.adelantoDescontado&&(+p.adelanto||0)>0){
    const k=p.nombre.toUpperCase().trim();
    const saldoAct=(adelantosDB[k]&&adelantosDB[k].saldo)||0;
    const nuevoSaldo=saldoAct+(+p.adelanto);
    try{
      await db.from('adelantos_mensajeros').insert({mensajero_nombre:p.nombre,semana:semana,monto_adelanto:+p.adelanto,monto_descontado:0,saldo_pendiente:nuevoSaldo,tipo:'otro',nota:'Reversa descuento '+semana+' (pago vuelto a pendiente)'});
      setAdelantosDB(function(prev){var n=Object.assign({},prev);n[k]={saldo:nuevoSaldo,updated_at:new Date().toISOString()};return n;});
    }catch(e){console.warn(e);}
    updatePago(p.id,'adelantoDescontado',false);
  }
  if(nuevoEstado==='PENDIENTE'&&p.prestamoDescontado&&(+p.prestamo||0)>0){
    const k2=p.nombre.toUpperCase().trim();
    const saldoAct2=(prestamosDB[k2]&&prestamosDB[k2].saldo)||0;
    const nuevoSaldo2=saldoAct2+(+p.prestamo);
    try{
      await db.from('prestamos_mensajeros').insert({mensajero_nombre:p.nombre,semana:semana,monto_prestado:+p.prestamo,monto_descontado:0,saldo_pendiente:nuevoSaldo2,nota:'Reversa descuento '+semana+' (pago vuelto a pendiente)'});
      setPrestamosDB(function(prev){var n=Object.assign({},prev);n[k2]={saldo:nuevoSaldo2,updated_at:new Date().toISOString()};return n;});
    }catch(e){console.warn(e);}
    updatePago(p.id,'prestamoDescontado',false);
  }
  if(nuevoEstado==='PAGADO'&&p.prestamo>0&&!p.prestamoDescontado){
    const key=p.nombre.toUpperCase().trim();
    const saldoAnterior=(prestamosDB[key]&&prestamosDB[key].saldo)||p.prestamo;
    await guardarPrestamo(p.nombre,p.prestamo,saldoAnterior,semana);
    updatePago(p.id,'prestamoDescontado',true);
    toast&&toast('💾 Saldo préstamo actualizado: $'+Math.max(0,saldoAnterior-p.prestamo).toLocaleString('es-CL'));
  }
  if(nuevoEstado==='PAGADO'&&p.adelanto>0&&!p.adelantoDescontado){
    const key2=p.nombre.toUpperCase().trim();
    const saldoAnteriorAd=(adelantosDB[key2]&&adelantosDB[key2].saldo)||p.adelanto;
    await guardarAdelanto(p.nombre,p.adelanto,saldoAnteriorAd,semana);
    updatePago(p.id,'adelantoDescontado',true);
    toast&&toast('💾 Saldo adelanto actualizado: $'+Math.max(0,saldoAnteriorAd-p.adelanto).toLocaleString('es-CL'));
  }
}

// 08-11-2026: menú unificado. Las secciones antiguas (Pagos, Siniestros, Planilla Retiros, Consumo Diario,
// Productos, Adelantos, Historial) redirigen a Pago Semanal en la pestaña equivalente.
var LEGADO_PAGOS={pagos:'pagos',historial:'pagos',adelantos:'pagos',siniestros:'siniestros',retiros:'retiros',consumo:'consumo',productos:'consumo'};
var tabReal=function(t){return LEGADO_PAGOS[t]?'semanal':(t||'semanal');};
const _usePagosTab=useState(()=>tabReal(window._pagosTab)),pagosTab=_usePagosTab[0],setPagosTabRaw=_usePagosTab[1];
const _useVistaSem=useState(()=>LEGADO_PAGOS[window._pagosTab]||null),vistaSem=_useVistaSem[0],setVistaSem=_useVistaSem[1];
const _useVerProd=useState(false),verProductos=_useVerProd[0],setVerProductos=_useVerProd[1];
var setPagosTab=function(t){if(LEGADO_PAGOS[t])setVistaSem(LEGADO_PAGOS[t]);setPagosTabRaw(tabReal(t));};
React.useEffect(()=>{window._pagosTab=pagosTab;},[pagosTab]);
// 12-10-2026: la subsección se elige desde el menú desplegable 'Administración' (index.html).
React.useEffect(()=>{if(_ref18.subTab)setPagosTab(_ref18.subTab);},[_ref18.subTab]);

// Si el rol no tiene permiso para la pestaña activa (recien entra, o un Super Admin le acaba
// de quitar el permiso mientras la tenia abierta), lo manda a la primera pestaña que SI puede
// ver -- asi nunca queda "atascado" en una pestaña sin acceso ni ve por un instante contenido
// que no deberia.
React.useEffect(()=>{
  if(tabsVisibles.length===0)return;
  if(!tabsVisibles.some(function(t){return t.val===pagosTab;}))setPagosTab(tabsVisibles[0].val);
},[pp.pagos,pp.cobros,pp.retiros,pp.productos,pp.consumo,pp.adelantos,pp.historial]);

const _useRetiros=useState([]),retirosDB=_useRetiros[0],setRetirosDB=_useRetiros[1];

const _useProds=useState(()=>lsLoad('productos_local',[{id:1,nombre:'Almuerzo',precio:3500,activo:true},{id:2,nombre:'Cafe',precio:800,activo:true},{id:3,nombre:'Cinta embalaje',precio:1200,activo:true}])),productosLocal=_useProds[0],setProductosLocal=_useProds[1];

const _prodsCargado=useRef(false);

React.useEffect(()=>{

  (async()=>{

    try{

      const{data}=await db.from('configuracion').select('valor').eq('clave','productos_venta').maybeSingle();

      if(data&&Array.isArray(data.valor)&&data.valor.length>0)setProductosLocal(data.valor);

    }catch(e){}

    _prodsCargado.current=true;

  })();

},[]);

// Criterio de pago por efectividad: mismo patrón de carga/guardado que 'productos_venta' arriba,
// solo que en la clave 'criterio_pago_efectividad' de la tabla genérica 'configuracion'.
const CRITERIO_EF_DEFAULT={bonoActivo:false,umbralBonoPct:90,bono:0,descuentoActivo:false,umbralDescuentoPct:70,descuento:0};
const _useCriterioEf=useState(CRITERIO_EF_DEFAULT),criterioEf=_useCriterioEf[0],setCriterioEf=_useCriterioEf[1];
const _criterioEfCargado=useRef(false);
React.useEffect(()=>{
  (async()=>{
    try{
      const{data}=await db.from('configuracion').select('valor').eq('clave','criterio_pago_efectividad').maybeSingle();
      if(data&&data.valor&&typeof data.valor==='object'){
        var v=data.valor;
        // Compatibilidad con la forma anterior (solo bono, sin descuento): {activo,umbralPct,bono}
        // -- si ya existe un guardado viejo, se migra a los campos nuevos en vez de perderlo.
        var migrado=('bonoActivo' in v)?v:Object.assign({},v,{
          bonoActivo:v.activo!=null?v.activo:CRITERIO_EF_DEFAULT.bonoActivo,
          umbralBonoPct:v.umbralPct!=null?v.umbralPct:CRITERIO_EF_DEFAULT.umbralBonoPct
        });
        setCriterioEf(Object.assign({},CRITERIO_EF_DEFAULT,migrado));
      }
    }catch(e){}
    _criterioEfCargado.current=true;
  })();
},[]);
React.useEffect(()=>{
  if(!_criterioEfCargado.current)return;
  const t=setTimeout(()=>{
    db.from('configuracion').upsert({clave:'criterio_pago_efectividad',valor:criterioEf,updated_at:new Date().toISOString()},{onConflict:'clave'}).then(function(r){if(r&&r.error)console.warn('Criterio pago efectividad: error guardando en Supabase:',r.error.message);});
  },500);
  return()=>clearTimeout(t);
},[criterioEf]);
// Recalcular automáticamente cuando el criterio termina de cargar (por si ya estaba activo
// antes de que este componente se montara) y cada vez que el admin lo guarda desde el modal --
// así el bono/descuento quedan aplicados sin que haga falta apretar "Calcular"/"Recalcular" a mano.
React.useEffect(()=>{
  if(!_criterioEfCargado.current)return;
  if(!_pagosCargados.current)return;
  if((criterioEf.bonoActivo||criterioEf.descuentoActivo)&&fechaInicio&&fechaFin)calcularEnviosSemana();
},[criterioEf.bonoActivo,criterioEf.umbralBonoPct,criterioEf.bono,criterioEf.descuentoActivo,criterioEf.umbralDescuentoPct,criterioEf.descuento]);
const _useCriterioModal=useState(false),criterioModalAbierto=_useCriterioModal[0],setCriterioModalAbierto=_useCriterioModal[1];
// Vista previa (solo en pantalla, no toca nada guardado ni recalcula en Supabase): permite
// ver de un click cómo quedarían los montos SIN aplicar el bono/descuento por efectividad,
// para comparar contra lo que se está aplicando de verdad. No modifica criterioEf.
const _useVistaPrevia=useState(false),vistaPreviaSinCriterio=_useVistaPrevia[0],setVistaPreviaSinCriterio=_useVistaPrevia[1];

const [consumoDetalle,setConsumoDetalle]=useState({});

const _useRetiroFecha=useState(fechaHoyCL()),retiroFecha=_useRetiroFecha[0],setRetiroFecha=_useRetiroFecha[1];

const _useConsumoModal=useState(null),consumoModal=_useConsumoModal[0],setConsumoModal=_useConsumoModal[1];
const _usePenalizacionModal=useState(null),penalizacionModal=_usePenalizacionModal[0],setPenalizacionModal=_usePenalizacionModal[1];

const _useExpandido=useState({}),expandido=_useExpandido[0],setExpandido=_useExpandido[1];

/* Nota: la carga de retiros del dia para esta pantalla la hace PlanillaRetiros (con tiempo real

   + polling contra la tabla retiros). Antes habia aca un efecto duplicado que leia

   retiros_planilla_+fecha de localStorage y, si encontraba algo, jamas consultaba Supabase

   (cortaba con un return temprano) ademas de una confirmacion/cobro por cliente que se

   guardaba solo en el dispositivo y nunca se leia en ninguna pantalla. Se elimino: no aportaba

   datos reales y competia por pisar retirosDB con una copia local vieja. */const _useState35=useState(fechaHoyCL()),fechaPago=_useState35[0],setFechaPago=_useState35[1];const _useState36=useState(null),verComprobante=_useState36[0],setVerComprobante=_useState36[1];const _useState38=useState(null),pagosFiltro=_useState38[0],setPagosFiltro=_useState38[1];const buildPagos=()=>{

  // Calcular desde envíos reales del sistema (lunes a sábado de la semana actual)

  const hoy=new Date();

  const lunes=new Date(hoy); lunes.setDate(hoy.getDate()-((hoy.getDay()+6)%7)); lunes.setHours(0,0,0,0);

  const domingo=new Date(lunes); domingo.setDate(lunes.getDate()+6); domingo.setHours(23,59,59,999);

  const lunesStr=fechaHoyCL(lunes);

  const domingoStr=fechaHoyCL(domingo);

  // Leer envíos locales

  const enviosLocal=lsLoad('gestion_envios',[]);

  const enviosSemana=enviosLocal.filter(e=>{

    // Fecha de entrega real desde historial

    let fechaEnt=e.fecha;

    if(e.historial&&e.historial.length>0){

      const h=[...e.historial].reverse().find(x=>x.estado==='entregado');

      if(h)fechaEnt=(h.fecha||'').slice(0,10);

    }

    return e.estado==='entregado'&&fechaEnt>=lunesStr&&fechaEnt<=domingoStr;

  });

  // Agrupar por mensajero

  const menMap={};

  mensajeros.forEach(m=>{menMap[m.nombre]={nombre:m.nombre,tarifa:tarOr(m.tarifa),tarifaRetiro:m.tarifaRetiro||500,envios:0,retiros:0};});

  enviosSemana.forEach(e=>{

    const n=(e.mensajero||'').trim().toUpperCase();

    if(!n)return;

    if(!menMap[n])menMap[n]={nombre:n,tarifa:1200,tarifaRetiro:500,envios:0,retiros:0};

    menMap[n].envios++;

  });

  // Agregar mensajeros activos que no tienen envíos esta semana

  mensajeros.filter(m=>m.activo!==false&&m.activo!=='paused').forEach(m=>{

    if(!menMap[m.nombre])menMap[m.nombre]={nombre:m.nombre,tarifa:tarOr(m.tarifa),tarifaRetiro:m.tarifaRetiro||500,envios:0,retiros:0};

  });

  return Object.values(menMap).filter(m=>m.nombre&&m.nombre.trim()).map((m,i)=>{

    const tarifa=tarOr(m.tarifa);

    const bruto=m.envios*tarifa;

    const savedPago=lsLoad('pagos_semana',[]).find(p=>p.nombre===m.nombre)||{};

    return{id:i+1,nombre:m.nombre,envios:m.envios,tarifa,bruto,ajuste:0,iva:0,tipoIVA:'ninguno',totalBruto:bruto,adelanto:0,extra:savedPago.extra||0,prestamo:0,consumo:savedPago.consumo||0,descSiniestro:savedPago.descSiniestro||0,totalPagar:bruto+(savedPago.extra||0)-(savedPago.consumo||0)-(savedPago.descSiniestro||0),estado:savedPago.estado||'PENDIENTE',obs:savedPago.obs||''};

  });

};const _useState40=useState(()=>{

  const saved=lsLoad('pagos_semana',[]);

  // Cruzar con mensajeros actuales para actualizar nombres y tarifas

  if(saved.length>0){

    // Construir mapa de mensajeros actuales por nombre normalizado

    const menMapActual={};

    mensajeros.forEach(m=>{

      // Indexar por nombre normalizado (sin comas, uppercase)

      const key=m.nombre.replace(/,\s*/g,' ').toUpperCase().trim();

      menMapActual[key]=m;

    });

    // Actualizar cada pago con datos actuales del mensajero

    // Filtrar pausados del saved

    const activosNombres=new Set(mensajeros.filter(m=>m.activo!==false&&m.activo!=='paused').map(m=>m.nombre.replace(/,\s*/g,' ').toUpperCase().trim()));

    const savedActivos=saved.filter(p=>activosNombres.has(p.nombre.replace(/,\s*/g,' ').toUpperCase().trim())||!menMapActual[p.nombre.replace(/,\s*/g,' ').toUpperCase().trim()]);

    const updated=savedActivos.map(p=>{

      const keyP=p.nombre.replace(/,\s*/g,' ').toUpperCase().trim();

      const menActual=menMapActual[keyP];

      if(menActual){

        const tarifa=tarOr(menActual.tarifa,p.tarifa);

        // Respetar tarifas por comuna si quedaron guardadas (ver calcularEnviosSemana)

        let bruto;

        if(p.enviosPorComuna && Object.keys(p.enviosPorComuna).length>0){

          bruto=Object.keys(p.enviosPorComuna).reduce((sum,com)=>{

            const tar=tarifa;

            return sum+(p.enviosPorComuna[com]*tar);

          },0);

        } else {

          bruto=p.envios*tarifa;

        }

        // FIX 2026-10-03 (Secciones): sumar aparte el bruto de las secciones guardadas (ver

        // calcularEnviosSemana) -- esa tarifa ya reemplazó la de comuna para esos envíos, así que

        // acá solo se agrega, nunca se duplica.

        if(p.enviosPorSeccion && Object.keys(p.enviosPorSeccion).length>0){

          bruto+=Object.keys(p.enviosPorSeccion).reduce((sum,sec)=>{

            const tar=(p.tarsSec&&p.tarsSec[sec]!==undefined)?p.tarsSec[sec]:0;

            return sum+(p.enviosPorSeccion[sec]*tar);

          },0);

        }

        bruto+=(p.extraPeriferia||0); // 12-10-2026: extra periferia (ver calcularEnviosSemana)
        const totalBruto=bruto+(p.ajuste||0)-(p.iva||0);

        const totalPagar=totalBruto+(p.extra||0)+(p.bonoEfectividad||0)-(p.descuentoEfectividad||0)-(p.adelanto||0)-(p.prestamo||0)-(p.consumo||0)-(p.descSiniestro||0)-(p.penalizacion||0);

        return{...p,nombre:menActual.nombre,tarifa,bruto,totalBruto,totalPagar};

      }

      return p;

    });

    // Agregar mensajeros nuevos que no estaban en pagos guardados

    const savedNames=new Set(updated.map(p=>p.nombre.replace(/,\s*/g,' ').toUpperCase().trim()));

    const nuevos=mensajeros.filter(m=>m.activo!==false&&!savedNames.has(m.nombre.replace(/,\s*/g,' ').toUpperCase().trim()))

      .map((m,i)=>({id:Date.now()+i,nombre:m.nombre,envios:0,tarifa:tarOr(m.tarifa),bruto:0,ajuste:0,iva:0,tipoIVA:'ninguno',totalBruto:0,adelanto:0,extra:0,prestamo:0,consumo:0,descSiniestro:0,penalizacion:0,totalPagar:0,estado:'PENDIENTE',obs:''}));

    return updated.concat(nuevos);

  }

  return buildPagos();

}),pagos=_useState40[0],setPagos=_useState40[1];useEffect(()=>{lsSave('pagos_semana',pagos);},[pagos]);
// Mensajeros inactivos: NO deben seguir apareciendo en Pagos (tabla, tarjetas ni TOTALES) una vez
// desactivados. 'pagos' solo filtraba por mensajero activo al CREAR una fila nueva (import diario,
// "Calcular Envíos Semana", sincronización de mensajerosDia) -- pero esas filas se guardan en el
// arreglo 'pagos' (initializer de useState que corre una sola vez al montar) y ningún efecto las
// vuelve a sacar si el mensajero se desactiva DESPUÉS de que su fila ya existía. Resultado: un
// mensajero dado de baja a mitad de semana se quedaba pegado en la vista con $0 indefinidamente.
// Se filtra acá, a nivel de visualización -- no se borra la fila de 'pagos' ni de localStorage,
// así que si el admin lo reactiva por error, su fila (y lo que llevaba acumulado) reaparece tal
// cual, sin recalcular nada.
const nombresActivosSet=React.useMemo(()=>new Set(mensajeros.filter(m=>m.activo!==false).map(m=>m.nombre.replace(/,\s*/g,' ').toUpperCase().trim())),[mensajeros]);
function mensajeroActivo(p){return nombresActivosSet.has((p.nombre||'').replace(/,\s*/g,' ').toUpperCase().trim());}

// Barra de filtro/orden de la tabla principal de pagos: buscar por nombre y ordenar A-Z / Z-A
// por mensajero. Solo afecta qué filas se muestran y en qué orden — la fila de TOTALES sigue
// sumando TODOS los pagos VISIBLES (de mensajeros activos) de la semana, filtrados por búsqueda
// o no, para que nunca se lea como si el total mostrado fuera parcial.
const _useStatePagosBusqueda=useState(''),pagosBusqueda=_useStatePagosBusqueda[0],setPagosBusqueda=_useStatePagosBusqueda[1];
const _useStatePagosOrden=useState(null),pagosOrden=_useStatePagosOrden[0],setPagosOrden=_useStatePagosOrden[1];
const _useStatePagosVista=useState('tabla'),pagosVista=_useStatePagosVista[0],setPagosVista=_useStatePagosVista[1];
const pagosMostrados=React.useMemo(()=>{
  let arr=pagos.filter(mensajeroActivo);
  if(pagosBusqueda&&pagosBusqueda.trim()){
    const q=pagosBusqueda.trim().toUpperCase();
    arr=arr.filter(p=>p.nombre.toUpperCase().includes(q));
  }
  if(pagosOrden==='asc')arr=[...arr].sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
  else if(pagosOrden==='desc')arr=[...arr].sort((a,b)=>b.nombre.localeCompare(a.nombre,'es'));
  return arr;
},[pagos,pagosBusqueda,pagosOrden,nombresActivosSet]);

// Consumo: consumos_mensajeros es la única fuente de verdad (cada ítem que se agrega, desde
// donde sea -- el modal de un mensajero puntual en la tabla de Pagos, o la pantalla nueva
// "Consumo Diario" que lista a todos-- queda ahí con su fecha real). Antes la columna Consumo
// de la tabla de Pagos solo se refrescaba para UN mensajero cuando el admin abría SU modal
// puntual; si el consumo se cargaba desde otro lado sin pasar por ese modal, la tabla se veía
// desactualizada hasta que alguien lo abriera. Con esto se recalculan los totales de TODOS
// los mensajeros apenas cambia algo en consumos_mensajeros (alta o baja, desde cualquier
// pantalla), en tiempo real vía Supabase Realtime -- así "Consumo Diario" y la columna
// Consumo de Pagos siempre muestran el mismo número, sin que quede nada "en el aire".
function sincronizarConsumoDesdeDB(sem){
  if(!sem)return;
  db.from('consumos_mensajeros').select('mensajero_nombre,monto').eq('semana',sem).then(function(r){
    if(!r||!r.data)return;
    var totales={};
    r.data.forEach(function(row){
      var k=(row.mensajero_nombre||'').toUpperCase().replace(/,\s*/g,' ').replace(/\s+/g,' ').trim();
      totales[k]=(totales[k]||0)+(parseFloat(row.monto)||0);
    });
    setPagos(function(prev){
      var cambio=false;
      var next=prev.map(function(p){
        var k=p.nombre.toUpperCase().replace(/,\s*/g,' ').replace(/\s+/g,' ').trim();
        var nuevoConsumo=totales[k]||0;
        if(Math.abs(nuevoConsumo-(p.consumo||0))<0.5)return p;
        cambio=true;
        var totalPagar=p.totalBruto+(p.extra||0)+(p.bonoEfectividad||0)-(p.descuentoEfectividad||0)-(p.adelanto||0)-(p.prestamo||0)-nuevoConsumo-(p.descSiniestro||0)-(p.penalizacion||0);
        return Object.assign({},p,{consumo:nuevoConsumo,totalPagar:totalPagar});
      });
      return cambio?next:prev;
    });
  });
}
React.useEffect(function(){
  sincronizarConsumoDesdeDB(semana);
  var canalKey='consumo-mensajeros-'+semana.replace(/[^a-zA-Z0-9]/g,'');
  var canal=db.channel(canalKey).on('postgres_changes',{event:'*',schema:'public',table:'consumos_mensajeros',filter:'semana=eq.'+semana},function(){sincronizarConsumoDesdeDB(semana);}).subscribe();
  return function(){db.removeChannel(canal);};
},[semana]);

// ── Respaldo en Supabase de Pago Mensajeros (mismo patrón que Cierre de Mes) ──

const _pagosCargados=useRef(false);

const _usePagosListos=useState(false),pagosListos=_usePagosListos[0],setPagosListos=_usePagosListos[1];

useEffect(()=>{

  let cancelado=false;

  _pagosCargados.current=false;

  setPagosListos(false);

  (async()=>{

    let intentos=0;

    let logrado=false;

    while(intentos<4&&!cancelado&&!logrado){

      try{

        const{data,error}=await db.from('pagos_mensajeros_semanales').select('data').eq('semana',semana).single();

        if(error&&error.code!=='PGRST116'){

          // Error de red/timeout (no es simplemente "no existe todavia esta semana"): reintentar

          intentos++;

          if(intentos<4){await new Promise(r=>setTimeout(r,800));continue;}

        }

        if(!cancelado&&!error&&data&&data.data&&Array.isArray(data.data.pagos)&&data.data.pagos.length>0){

          // Respetar el bruto guardado tal cual: puede venir de un calculo por tarifa

          // de comuna (calcularEnviosSemana), que es mas especifico que envios*tarifa plana.

          setPagos(data.data.pagos);

        }

        logrado=true;

      }catch(e){

        console.warn('Pago Mensajeros: error cargando desde Supabase (intento '+(intentos+1)+'):',e.message);

        intentos++;

        if(intentos<4)await new Promise(r=>setTimeout(r,800));

      }

    }

    _pagosCargados.current=true;

    if(!cancelado)setPagosListos(true);

    // Auto-cálculo: apenas se termina de cargar el respaldo de esta semana,

    // se recalcula automáticamente contra los envíos reales (mismo cálculo que

    // el botón "Calcular"), así el admin nunca ve un número viejo/desactualizado

    // sin tener que acordarse de apretar un botón. Los botones Calcular/Recalcular

    // quedan disponibles como respaldo manual (ej. después de importar Excel o

    // cambiar el roster de mensajeros activos).

    if(!cancelado&&fechaInicio&&fechaFin){

      calcularEnviosSemana();

    }

  })();

  return()=>{cancelado=true;};

},[semana]);

// Trae los descuentos por siniestro ya marcados para esta semana (sección Siniestros) y los
// suma dentro de cada pago (mismo criterio que 'consumo'), recalculando el total a pagar. No
// escribe nada de vuelta a la tabla 'siniestros' -- ese registro es de solo lectura desde acá.
// Además de la suma, se guarda el detalle código por código (p.detalleSiniestro) -- Luis pidió
// poder ver EXACTAMENTE qué paquete(s) generaron el descuento en el Detalle de Pago, no solo
// el monto total.
useEffect(()=>{
  if(!_pagosCargados.current)return;
  const normNomSin=n=>(n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();
  db.from('siniestros').select('codigo,mensajero,descontado_mensajero_valor,fecha_siniestro').eq('descontado_mensajero_semana',semana).eq('descontado_mensajero',true).then(function(r){
    if(r.error){console.warn('Error cargando descuentos de siniestro:',r.error.message);return;}
    const sumaPorMensajero={};
    const detallePorMensajero={};
    (r.data||[]).forEach(function(s){
      const key=normNomSin(s.mensajero);
      if(!key)return;
      sumaPorMensajero[key]=(sumaPorMensajero[key]||0)+(parseFloat(s.descontado_mensajero_valor)||0);
      if(!detallePorMensajero[key])detallePorMensajero[key]=[];
      detallePorMensajero[key].push({codigo:s.codigo,valor:parseFloat(s.descontado_mensajero_valor)||0,fecha:s.fecha_siniestro||''});
    });
    setPagos(prev=>prev.map(p=>{
      const key=normNomSin(p.nombre);
      const nuevoDesc=sumaPorMensajero[key]||0;
      const nuevoDetalle=detallePorMensajero[key]||[];
      if((p.descSiniestro||0)===nuevoDesc&&(p.detalleSiniestro||[]).length===nuevoDetalle.length)return p;
      const updated={...p,descSiniestro:nuevoDesc,detalleSiniestro:nuevoDetalle};
      updated.totalPagar=updated.totalBruto+(updated.extra||0)+(updated.bonoEfectividad||0)-(updated.descuentoEfectividad||0)-(updated.adelanto||0)-(updated.prestamo||0)-(updated.consumo||0)-(updated.descSiniestro||0)-(updated.penalizacion||0);
      return updated;
    }));
  }).catch(function(e){console.warn('Error cargando descuentos de siniestro:',e.message);});
},[semana,_pagosCargados.current]);

useEffect(()=>{

  if(!_pagosCargados.current)return; // no pisar Supabase con datos vacíos antes de terminar de cargar

  const t=setTimeout(()=>{

    db.from('pagos_mensajeros_semanales').upsert({semana,data:{pagos,fechaPago},updated_at:new Date().toISOString()},{onConflict:'semana'}).then(function(r){if(r.error)console.warn('Pago Mensajeros: error guardando en Supabase:',r.error.message);});

    autoGuardarCierreSemanal();

  },2500);

  return()=>clearTimeout(t);

},[semana,pagos,fechaPago]);

async function autoGuardarCierreSemanal(){

  if(!pagos||pagos.length===0)return;

  try{

    // Borra lo que ya había guardado de esta semana y vuelve a insertar fresco (evita duplicados al repetirse)

    await db.from('cierres_semanales').delete().eq('semana',semana);

    var records=pagos.map(function(p){

      var key=p.nombre.toUpperCase().trim();

      var saldoDB=(prestamosDB[key]&&prestamosDB[key].saldo)||0;

      return{

        semana:semana,

        fecha_inicio:fechaInicio||null,

        fecha_fin:fechaFin||null,

        fecha_cierre:new Date().toISOString(),

        mensajero_nombre:p.nombre,

        envios:p.envios||0,

        tarifa:p.tarifa||0,

        pago_bruto:p.bruto||0,

        consumo:p.consumo||0,

        extra:p.extra||0,

        asignados:p.asignados!=null?p.asignados:null,

        efectividad_pct:p.efectividad!=null?Math.round(p.efectividad*1000)/10:null,

        bono_efectividad:p.bonoEfectividad||0,

        descuento_efectividad:p.descuentoEfectividad||0,

        adelanto:p.adelanto||0,

        prestamo_descontado:p.prestamo||0,

        saldo_prestamo:saldoDB,

        total_pagado:p.totalPagar||0,

        estado:p.estado||'PENDIENTE',

        obs:p.obs||''

      };

    });

    await db.from('cierres_semanales').insert(records);

  }catch(e){console.warn('Auto-cierre semanal: error guardando:',e.message);}

}

useEffect(()=>{try{localStorage.setItem('transpgso_v2_productos_local',JSON.stringify(productosLocal));}catch(e){};},[productosLocal]);

useEffect(()=>{if(!_prodsCargado.current)return;const t=setTimeout(()=>{db.from('configuracion').upsert({clave:'productos_venta',valor:productosLocal,updated_at:new Date().toISOString()},{onConflict:'clave'}).then(function(r){if(r&&r.error)console.warn('Productos venta: error guardando en Supabase:',r.error.message);});},1000);return()=>clearTimeout(t);},[productosLocal]);

useEffect(()=>{

  // Si no hay pagos guardados y hay mensajeros, construir

  if(pagos.length===0&&mensajeros.length>0){

    const built=buildPagos();

    if(built.length>0)setPagos(built);

  }

  // SIEMPRE sincronizar tarifas desde Supabase cuando cambian los mensajeros

  if(mensajeros.length>0&&pagos.length>0){

    const normNom=n=>(n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();

    const tarifaMap={};

    mensajeros.forEach(m=>{tarifaMap[normNom(m.nombre)]=tarOr(m.tarifa);});

    setPagos(prev=>prev.map(p=>{

      const tarifaActual=tarOr(tarifaMap[normNom(p.nombre)],p.tarifa);

      if(tarifaActual===p.tarifa)return p; // sin cambio de tarifa base: no tocar bruto (puede venir de tarifa por comuna)

      // Solo si la tarifa BASE realmente cambio, actualizamos tarifa mostrada.

      // El bruto/total NO se recalcula aca para no pisar un calculo por comuna ya hecho;

      // el admin debe usar 'Calcular Envios Semana' para refrescar el monto real.

      return{...p,tarifa:tarifaActual};

    }));

  }

},[mensajeros,pagos.length]);useEffect(()=>{if(mensajerosDia.length>0){const normNom2=n=>(n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();const tarifaMap={};mensajeros.forEach(m=>{tarifaMap[normNom2(m.nombre)]=tarOr(m.tarifa);});setPagos(prev=>{const prevMap={};prev.forEach(p=>{prevMap[normNom2(p.nombre)]=p;});return mensajerosDia.filter(m=>m.total>0).map((m,i)=>{const tarifa=tarOr(tarifaMap[normNom2(m.nombre)]);const bruto=m.entregados*tarifa;const existing=prevMap[normNom2(m.nombre)];if(existing)return{...existing,envios:m.entregados};return{id:m.id||i,nombre:m.nombre,envios:m.entregados,tarifa,bruto,ajuste:0,iva:0,totalBruto:bruto,adelanto:0,extra:0,prestamo:0,consumo:0,descSiniestro:0,penalizacion:0,totalPagar:bruto,estado:'PENDIENTE',obs:''};});});}},[mensajerosDia]);function updatePago(id,field,val){setPagos(prev=>prev.map(p=>{if(p.id!==id)return p;const strFields=['estado','obs','tipoIVA','prestamoDescontado','adelantoDescontado'];const updated={...p,[field]:strFields.includes(field)?val:+val};if(field==='tipoIVA'){if(val==='ninguno'){updated.iva=0;}else if(val==='manual'){}else{const rate=val==='honorarios'?0.1525:val==='factura'?0.19:0;updated.iva=Math.round(updated.bruto*rate/(1+rate));}}if(field==='tarifa'){updated.bruto=updated.envios*+val+(updated.extraPeriferia||0);const rate=updated.tipoIVA==='honorarios'?0.1525:updated.tipoIVA==='factura'?0.19:0;if(rate>0)updated.iva=Math.round(updated.bruto*rate/(1+rate));}if(!strFields.includes(field)){updated.totalBruto=updated.bruto+updated.ajuste-updated.iva;updated.totalPagar=updated.totalBruto+updated.extra+(updated.bonoEfectividad||0)-(updated.descuentoEfectividad||0)-updated.adelanto-updated.prestamo-updated.consumo-(updated.descSiniestro||0)-(updated.penalizacion||0);}if(field==='tipoIVA'){updated.totalBruto=updated.bruto+updated.ajuste-updated.iva;updated.totalPagar=updated.totalBruto+updated.extra+(updated.bonoEfectividad||0)-(updated.descuentoEfectividad||0)-updated.adelanto-updated.prestamo-updated.consumo-(updated.descSiniestro||0)-(updated.penalizacion||0);}return updated;}));}
// Luis pidió, sobre el desglose de Descuento por Efectividad de la tarjeta de pago, poder
// "excluir" un paquete puntual si el descuento de ese código no corresponde (ej. el mensajero
// tiene un justificativo). Al excluirlo: (1) se resta ESE paquete del detalle y del monto
// descontado de ESTE pago -- ya, sin esperar a un recálculo -- y (2) se guarda el código
// excluido en p.excluidosEfectividad para que la próxima vez que corra "Calcular Envíos
// Semana" (incluso automático al recargar la página) NO vuelva a aparecer, ya que ese cálculo
// recorre todo de nuevo desde 'envios'/'historial_envios' y si no tuviera en cuenta esta
// lista, el paquete excluido reaparecería con el próximo recálculo.
function excluirDescuentoEfectividad(pagoId,fecha,codigo){
  setPagos(function(prev){
    return prev.map(function(p){
      if(p.id!==pagoId)return p;
      if(!window.confirm('¿Excluir el paquete '+codigo+' ('+new Date(fecha+'T12:00:00').toLocaleDateString('es-CL')+') del descuento por efectividad de '+p.nombre.replace(/,\s*/g,' ')+'?\n\nEl monto de ese paquete se va a sumar de vuelta al Total a Pagar.'))return p;
      var excluidosPrevios=p.excluidosEfectividad||[];
      var yaExcluido=excluidosPrevios.some(function(x){return x.fecha===fecha&&x.codigo===codigo;});
      var nuevosExcluidos=yaExcluido?excluidosPrevios:excluidosPrevios.concat([{fecha:fecha,codigo:codigo}]);
      var nuevoDetalle=(p.detalleEfectividad||[]).map(function(d){
        if(d.fecha!==fecha)return d;
        var teniaCodigo=(d.codigos||[]).indexOf(codigo)!==-1;
        var nuevosCodigos=(d.codigos||[]).filter(function(c){return c!==codigo;});
        return Object.assign({},d,{codigos:nuevosCodigos,paquetes:Math.max((d.paquetes||0)-(teniaCodigo?1:0),0)});
      }).filter(function(d){return (d.paquetes||0)>0;});
      var nuevoTotalPaquetes=nuevoDetalle.reduce(function(a,d){return a+(d.paquetes||0);},0);
      var nuevoDescuento=nuevoTotalPaquetes*(+criterioEf.descuento||0);
      var updated=Object.assign({},p,{excluidosEfectividad:nuevosExcluidos,detalleEfectividad:nuevoDetalle,paquetesNoEntregadosEfectividad:nuevoTotalPaquetes,diasBajoEfectividad:nuevoDetalle.length,descuentoEfectividad:nuevoDescuento});
      updated.totalPagar=updated.totalBruto+(updated.extra||0)+(updated.bonoEfectividad||0)-nuevoDescuento-(updated.adelanto||0)-(updated.prestamo||0)-(updated.consumo||0)-(updated.descSiniestro||0)-(updated.penalizacion||0);
      if(toast)toast('✓ Paquete '+codigo+' excluido del descuento por efectividad');
      return updated;
    });
  });
}
function aplicarPenalizacion(pagoId,item){
  setPagos(function(prev){
    return prev.map(function(p){
      if(p.id!==pagoId)return p;
      var lista=(p.penalizaciones||[]).concat([item]);
      var totalPenal=lista.reduce(function(a,x){return a+(x.monto||0);},0);
      var updated=Object.assign({},p,{penalizaciones:lista,penalizacion:totalPenal});
      updated.totalPagar=updated.totalBruto+(updated.extra||0)+(updated.bonoEfectividad||0)-(updated.descuentoEfectividad||0)-(updated.adelanto||0)-(updated.prestamo||0)-(updated.consumo||0)-(updated.descSiniestro||0)-(updated.penalizacion||0);
      return updated;
    });
  });
}
function eliminarPenalizacion(pagoId,itemId){
  setPagos(function(prev){
    return prev.map(function(p){
      if(p.id!==pagoId)return p;
      var lista=(p.penalizaciones||[]).filter(function(x){return x.id!==itemId;});
      var totalPenal=lista.reduce(function(a,x){return a+(x.monto||0);},0);
      var updated=Object.assign({},p,{penalizaciones:lista,penalizacion:totalPenal});
      updated.totalPagar=updated.totalBruto+(updated.extra||0)+(updated.bonoEfectividad||0)-(updated.descuentoEfectividad||0)-(updated.adelanto||0)-(updated.prestamo||0)-(updated.consumo||0)-(updated.descSiniestro||0)-(updated.penalizacion||0);
      return updated;
    });
  });
}
async function calcularEnviosSemana(){

  if(!fechaInicio||!fechaFin){toast('Selecciona el rango de fechas');return;}

  setCalculando(true);

  toast('⏳ Calculando envíos...');

  try{

    // ANTES: se armaba el listado de "entregados del período" buscando envíos cuya columna

    // 'fecha' (la fecha en que se ASIGNÓ/cargó el envío, no en que se entregó) cayera dentro

    // del rango pedido. El problema: un paquete cargado un sábado pero entregado recién el

    // lunes siguiente cruza de semana, y con ese criterio se contaba (y pagaba) en la semana

    // de carga en vez de la semana real de entrega — inflando esa semana en uno y de paso

    // descuadrando el conteo que ve el propio mensajero en "Mis Entregas" (caso detectado por

    // Luis: Domingo cobró 174 y el sistema mostraba 175/177 esa semana).

    // AHORA: se usa la fecha real en que CADA paquete pasó a 'entregado', tomada de

    // historial_envios — una bitácora de eventos que no se pisa después aunque el envío se

    // edite más tarde (a diferencia de la columna 'fecha' o 'updated_at', que si cambian con

    // cualquier edición posterior). Solo se recurre a la fecha de asignación como respaldo

    // para el puñado de envíos entregados que no tienen ese evento registrado (datos

    // antiguos, de antes de que existiera el historial, o cargados por importación masiva).

    // Se trae TODO sin acotar por fecha (paginado) porque la fecha real de entrega puede

    // caer fuera del rango que se buscaría si se acotara por la fecha de asignación.

    var todosEntregados=await fetchPaginadoParalelo(function(cursor,limite){

      return db.from('envios').select('id,codigo,mensajero,estado,fecha,comuna,seccion')

        .eq('estado','entregado').gt('id',cursor).order('id',{ascending:true}).limit(limite);

    });

    var porCodigo={};

    todosEntregados.forEach(function(e){porCodigo[e.codigo]=e;});

    var histEntregas=await fetchPaginadoParalelo(function(cursor,limite){

      return db.from('historial_envios').select('id,codigo_envio,created_at')

        .eq('estado','entregado').gt('id',cursor).order('id',{ascending:true}).limit(limite);

    },0);

    // Si un envío pasó a 'entregado' más de una vez (ej. se deshizo por error y se volvió a

    // marcar), vale la última vez real.

    var ultimaEntregaPorCodigo={};

    histEntregas.forEach(function(h){

      var actual=ultimaEntregaPorCodigo[h.codigo_envio];

      if(!actual||new Date(h.created_at)>new Date(actual.created_at))ultimaEntregaPorCodigo[h.codigo_envio]=h;

    });

    var data=[];

    var sinHistorial=0;

    Object.keys(porCodigo).forEach(function(cod){

      var e=porCodigo[cod];

      var h=ultimaEntregaPorCodigo[cod];

      var fechaRealEntrega=h?fechaHoyCL(new Date(h.created_at)):e.fecha; // respaldo: fecha de asignación

      if(!h)sinHistorial++;

      // _fechaRealEntrega queda pegada a cada registro (no solo en esta variable local) porque
      // más abajo se necesita día por día para el descuento por efectividad diaria -- ver
      // entregadosPorDia.
      if(fechaRealEntrega>=fechaInicio&&fechaRealEntrega<=fechaFin)data.push(Object.assign({},e,{_fechaRealEntrega:fechaRealEntrega}));

    });

    if(sinHistorial>0)console.warn('calcularEnviosSemana: '+sinHistorial+' envíos entregados sin registro en historial_envios (se usó su fecha de asignación como respaldo).');

    toast(''+data.length+' registros encontrados...');

    var conteo={};

    data.forEach(function(e){

      var n=(e.mensajero||'').replace(/,\s*/g,' ').toUpperCase().trim();

      if(!n||n==='SIN ASIGNAR'||n==='')return;

      conteo[n]=(conteo[n]||0)+1;

    });

    // (No se aplica aqui un calculo intermedio con tarifa plana: se espera a tener

    // las tarifas por comuna para hacer el calculo correcto de una sola vez, evitando

    // mostrar un monto transitorio incorrecto).

    // Cargar tarifas por comuna de todos los mensajeros

    // Normalizar nombres: quitar comas para comparar con envios

    var normNombre=function(n){return (n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').toUpperCase().trim();};

    var mensajerosList=pagos.map(function(p){return p.nombre.toUpperCase().trim();});

    var mensajerosListNorm=pagos.map(function(p){return normNombre(p.nombre);});

    // Buscar tarifas con nombre exacto Y con nombre normalizado

    var rTar={data:[]}; // 12-10-2026: ya no se usan tarifas por comuna (tarifa única por mensajero)

    var tarifasComunaMap={};

    var tarifasComunaMapPrimerNombre={};

    (rTar.data||[]).forEach(function(t){

      // Indexar por nombre normalizado (sin comas) y tambien por primer nombre, como respaldo

      var key=normNombre(t.mensajero_nombre);

      var primerN=key.split(' ')[0];

      if(!tarifasComunaMap[key])tarifasComunaMap[key]={};

      // matchComuna normaliza acentos/mayúsculas/coma final -- así una tarifa cargada como
      // "Maipú" sí se encuentra aunque el envío haya quedado guardado como "MAIPU" sin acento.
      var comunaTar=matchComuna(t.comuna)||t.comuna.toUpperCase().trim();

      tarifasComunaMap[key][comunaTar]=t.tarifa;

      if(!tarifasComunaMapPrimerNombre[primerN])tarifasComunaMapPrimerNombre[primerN]={};

      tarifasComunaMapPrimerNombre[primerN][comunaTar]=t.tarifa;

    });

    // FIX 2026-10-03 (Secciones): además de las tarifas por comuna, se cargan las tarifas por
    // "sección" (bono especial, ej. "XXL") que cada mensajero pueda tener configuradas. Decisión
    // tomada con Luis: si un envío tiene una sección asignada Y ese mensajero tiene una tarifa
    // configurada para esa sección, esa tarifa REEMPLAZA por completo la tarifa de comuna para
    // ese envío puntual (no se suman ambas) -- si el envío tiene sección pero ESE mensajero no
    // tiene tarifa configurada para ella, el envío cae de vuelta en la clasificación normal por
    // comuna, sin romper nada para quien no usa secciones.
    var rTarSec=await db.from('secciones_tarifa_mensajero')

      .select('mensajero_nombre,seccion_nombre,tarifa');

    var tarifasSeccionMap={};

    var tarifasSeccionMapPrimerNombre={};

    (rTarSec.data||[]).forEach(function(t){

      var key=normNombre(t.mensajero_nombre);

      var primerN=key.split(' ')[0];

      if(!tarifasSeccionMap[key])tarifasSeccionMap[key]={};

      tarifasSeccionMap[key][t.seccion_nombre]=t.tarifa;

      if(!tarifasSeccionMapPrimerNombre[primerN])tarifasSeccionMapPrimerNombre[primerN]={};

      tarifasSeccionMapPrimerNombre[primerN][t.seccion_nombre]=t.tarifa;

    });

    // Construir conteo detallado por mensajero y comuna

    var conteoDetalle={};

    // FIX 2026-10-03 (Secciones): conteo PARALELO al de comuna, solo para los envíos que caen en
    // una sección con tarifa configurada para ese mensajero (ver tarifasSeccionMap arriba) -- esos
    // envíos NO entran a conteoDetalle (por eso el 'return' dentro del if de abajo), para que su
    // tarifa de comuna no se cuente además de la de sección.
    var conteoSeccionDetalle={};

    data.forEach(function(e){

      var n=normNombre(e.mensajero||'');

      if(!n||n==='SIN ASIGNAR'||n==='')return;

      if(e.seccion){

        var tarsSecMensajero=tarifasSeccionMap[n]||tarifasSeccionMapPrimerNombre[n.split(' ')[0]]||{};

        if(tarsSecMensajero[e.seccion]!==undefined){

          if(!conteoSeccionDetalle[n])conteoSeccionDetalle[n]={};

          if(!conteoSeccionDetalle[n][e.seccion])conteoSeccionDetalle[n][e.seccion]=0;

          conteoSeccionDetalle[n][e.seccion]++;

          return; // reemplaza la clasificación por comuna -- no se cuenta dos veces

        }

      }

      // Igual que con tarifasComunaMap: se agrupa por matchComuna para que variantes de acento
      ///mayúscula de una misma comuna real (MAIPU vs Maipú) caigan en el mismo casillero y no
      // partan en dos el conteo ni la tarifa aplicada. Si no matchea ninguna comuna real, se
      // agrupa igual (con el texto tal cual) para no perder el envío del conteo/pago -- pero el
      // comprobante y el panel de Administración · Comunas van a mostrar ese valor como está,
      // sin disfrazarlo de comuna válida.
      var c=matchComuna(e.comuna)||(e.comuna||'').toUpperCase().trim();

      if(!conteoDetalle[n])conteoDetalle[n]={};

      if(!conteoDetalle[n][c])conteoDetalle[n][c]=0;

      conteoDetalle[n][c]++;

    });

    // 12-10-2026: configuración de pago por mensajero (pestaña "Tarifas de Pago"). Luis paga en la
    // práctica con UNA tarifa plana por mensajero + un extra por cada pieza de periferia, y en su
    // planilla semanal el extra de periferia de un mensajero puede pagársele a OTRO (ej. el de
    // Martín Gatica va a Jorge Gatica). Ya NO se usan tarifas por comuna (tarifas_comunas): al
    // comparar la Semana 04 del Excel contra el sistema, 31 de 36 mensajeros daban distinto
    // justamente por esas tarifas por comuna viejas, que nadie mantenía. Periferia = solo la
    // entrega cuya comuna viene identificada como "... - PERIFERIA".
    // 12-10-2026 (unificado): tarifa base, extra de periferia y a quién se paga ese extra salen
    // SOLO de la ficha del mensajero (tabla mensajeros) -- la misma que editan "Tarifas de Pago" y
    // Gestión de Mensajeros, y la que ve el mensajero en sus Ganancias. Se lee fresco de la base.
    var rMensCfg=await db.from('mensajeros').select('nombre,tarifa,extra_periferia,periferia_paga_a,activo');
    var mensCfg={};
    ((rMensCfg&&rMensCfg.data)||[]).forEach(function(m){var k=normNombre(m.nombre);if(!mensCfg[k]||m.activo)mensCfg[k]=m;});
    var cfgPagoDe=function(n){var m=mensCfg[n]||{};return{tarifa:+m.tarifa||0,extraPeriferia:+m.extra_periferia||0,periferiaPagaA:m.periferia_paga_a||''};};
    var periferiaPorMens={};
    data.forEach(function(e){
      var n=normNombre(e.mensajero||'');
      if(!n||n==='SIN ASIGNAR')return;
      if(/PERIFERIA/i.test(e.comuna||''))periferiaPorMens[n]=(periferiaPorMens[n]||0)+1;
    });
    var extraPeriferiaPara={};
    Object.keys(periferiaPorMens).forEach(function(n){
      var c=cfgPagoDe(n);
      var tar=+c.extraPeriferia||0;
      if(tar<=0)return;
      var ben=normNombre(c.periferiaPagaA||'')||n;
      if(!extraPeriferiaPara[ben])extraPeriferiaPara[ben]={monto:0,detalle:[]};
      extraPeriferiaPara[ben].monto+=periferiaPorMens[n]*tar;
      extraPeriferiaPara[ben].detalle.push({de:n,piezas:periferiaPorMens[n],tarifa:tar,monto:periferiaPorMens[n]*tar});
    });
    var nombresPagosNorm=new Set(pagos.map(function(p){return normNombre(p.nombre);}));
    var periferiaSinDestino=Object.keys(extraPeriferiaPara).filter(function(b){return !nombresPagosNorm.has(b);});
    if(periferiaSinDestino.length)toast('⚠ Extra de periferia sin mensajero activo al que pagarlo: '+periferiaSinDestino.join(', '));
    // Bono por efectividad: además de los entregados (arriba), hace falta el total de envíos
    // ASIGNADOS a cada mensajero en el rango (para el % entregados/asignados). Mismo criterio
    // 'en_bodega' excluido que ya usa el calendario "Mis Entregas" del mensajero (ver
    // CalendarioEntregasRider en index.html) -- un paquete que aún no salió a ruta (recién
    // escaneado por Colecta/Retiro Masivo/Excel) no cuenta todavía como "asignado". Solo se
    // consulta cuando el bono está activo, para no sumar una consulta extra de nada si Luis
    // no está usando esta función.
    var todosAsignados=(criterioEf.bonoActivo||criterioEf.descuentoActivo)?await fetchPaginadoParalelo(function(cursor,limite){
      return db.from('envios').select('id,codigo,mensajero,estado,fecha')
        .gte('fecha',fechaInicio).lte('fecha',fechaFin).neq('estado','en_bodega').neq('estado','eliminado').neq('estado','en_bodega_fecha')
        .gt('id',cursor).order('id',{ascending:true}).limit(limite);
    }):[];
    var conteoAsignados={};
    todosAsignados.forEach(function(e){
      var n=normNombre(e.mensajero||'');
      if(!n||n==='SIN ASIGNAR'||n==='')return;
      conteoAsignados[n]=(conteoAsignados[n]||0)+1;
    });

    // Desglose DÍA POR DÍA (además del total semanal de arriba), solo para el descuento por
    // efectividad: Luis pidió que el descuento no sea un monto fijo por toda la semana, sino que
    // se evalúe día por día y se aplique por CADA paquete que ese día quedó sin entregar. Mismo
    // criterio de fechas que ya usa "Mis Entregas" del mensajero (CalendarioEntregasRider en
    // index.html): lo asignado se agrupa por la fecha de asignación (columna 'fecha'), lo
    // entregado se agrupa por la fecha REAL en que pasó a 'entregado' (historial_envios) -- un
    // mismo paquete puede haberse asignado un día y entregado otro, así que no se puede
    // simplemente cruzar por índice, hay que agrupar cada lado por su propia fecha.
    // Además del conteo, se guarda el CÓDIGO de cada paquete asignado/entregado ese día
    // (asignadosCodigosPorDia/entregadosCodigosPorDia) -- así, cuando un día queda bajo el
    // umbral, más abajo se arma la lista EXACTA de qué código(s) no se entregaron ese día
    // (Luis pidió poder ver qué paquete específico penalizó, no solo un número).
    var asignadosPorDia={};
    var asignadosCodigosPorDia={};
    todosAsignados.forEach(function(e){
      var n=normNombre(e.mensajero||'');
      if(!n||n==='SIN ASIGNAR'||n==='')return;
      var f=e.fecha;
      if(!asignadosPorDia[n])asignadosPorDia[n]={};
      asignadosPorDia[n][f]=(asignadosPorDia[n][f]||0)+1;
      if(!asignadosCodigosPorDia[n])asignadosCodigosPorDia[n]={};
      if(!asignadosCodigosPorDia[n][f])asignadosCodigosPorDia[n][f]=[];
      if(e.codigo)asignadosCodigosPorDia[n][f].push(e.codigo);
    });
    var entregadosPorDia={};
    var entregadosCodigosPorDia={};
    data.forEach(function(e){
      var n=normNombre(e.mensajero||'');
      if(!n||n==='SIN ASIGNAR'||n==='')return;
      var f=e._fechaRealEntrega||e.fecha;
      if(!entregadosPorDia[n])entregadosPorDia[n]={};
      entregadosPorDia[n][f]=(entregadosPorDia[n][f]||0)+1;
      if(!entregadosCodigosPorDia[n])entregadosCodigosPorDia[n]={};
      if(!entregadosCodigosPorDia[n][f])entregadosCodigosPorDia[n][f]=new Set();
      if(e.codigo)entregadosCodigosPorDia[n][f].add(e.codigo);
    });

    // Tasa de Gestión (Fase 4): códigos con AL MENOS un evento Reprogramado con evidencia
    // geo-verificada (foto+GPS, ver Fase 1) en historial_envios -- no importa qué día quedó ese
    // evento ni a qué mensajero pertenece, porque más abajo solo se usa para filtrar, código por
    // código, la lista de "faltantes" que ya arma cada mensajero/día (esa lista ya está acotada
    // a sus propios asignados). No hace falta acotar por fecha: un código que hoy sigue
    // Reprogramado y no aparece en 'data' (entregados) de todos modos solo importa si además
    // quedó "asignado" dentro del rango pedido (ver asigCodDia más abajo), así que no hay riesgo
    // de arrastrar exclusiones de otras semanas. Solo se consulta cuando el descuento está
    // activo -- es la única parte de Pagos que usa Tasa de Gestión (decisión de Luis: el Bono
    // sigue exigiendo entrega real, sin cambios).
    var histReprogVerif=(criterioEf.descuentoActivo)?await fetchPaginadoParalelo(function(cursor,limite){
      return db.from('historial_envios').select('id,codigo_envio')
        .eq('estado','reprogramado').eq('gestion_verificada',true).gt('id',cursor).order('id',{ascending:true}).limit(limite);
    },0):[];
    var gestionVerifCodigos=new Set();
    histReprogVerif.forEach(function(h){if(h.codigo_envio)gestionVerifCodigos.add(h.codigo_envio);});

    // Actualizar pagos con cálculo por tarifa de comuna

    setPagos(function(prev){

      return prev.map(function(p){

        var key=normNombre(p.nombre);

        var enviosPorComuna=conteoDetalle[key]||{};

        var totalEnviosComuna=Object.values(enviosPorComuna).reduce(function(a,b){return a+b;},0);

        var tarsCom={}; // 12-10-2026: tarifa única por mensajero, sin tarifas por comuna
        var tarifaUnica=tarOr(mensCfg[key]?cfgPagoDe(key).tarifa:null,p.tarifa);

        // Calcular bruto usando tarifa específica por comuna

        var bruto=Object.keys(enviosPorComuna).reduce(function(sum,com){

          var tar=tarifaUnica;

          return sum+(enviosPorComuna[com]*tar);

        },0);

        // FIX 2026-10-03 (Secciones): se suma aparte el bruto de los envíos que quedaron en una
        // sección con tarifa propia para este mensajero (ver conteoSeccionDetalle arriba) -- esta
        // tarifa ya REEMPLAZÓ la de comuna para esos envíos (no entraron a enviosPorComuna), así
        // que acá solo se agrega, nunca se duplica.
        var enviosPorSeccion=conteoSeccionDetalle[key]||{};

        var tarsSec=tarifasSeccionMap[key]||tarifasSeccionMapPrimerNombre[key.split(' ')[0]]||{};

        var totalEnviosSeccion=Object.values(enviosPorSeccion).reduce(function(a,b){return a+b;},0);

        bruto+=Object.keys(enviosPorSeccion).reduce(function(sum,sec){

          var tar=tarsSec[sec]!==undefined?tarsSec[sec]:0;

          return sum+(enviosPorSeccion[sec]*tar);

        },0);

        var totalEnvios=totalEnviosComuna+totalEnviosSeccion;

        if(totalEnvios===0){bruto=0;}

        // 12-10-2026: el extra de periferia va DENTRO del bruto (así todas las fórmulas de Total a
        // Pagar lo incluyen sin tocarlas) pero queda aparte en extraPeriferia/detallePeriferia para
        // mostrarlo separado en tabla, tarjeta, Detalle de Pago y Excel.
        var perMens=extraPeriferiaPara[key]||{monto:0,detalle:[]};

        bruto+=perMens.monto;

        var totalBruto=bruto+(p.ajuste||0)-(p.iva||0);

        // Pago por efectividad: 'asignados' se recalcula solo si el bono y/o el descuento están
        // activos (arriba); si ambos están desactivados se conserva lo último guardado (normalmente 0).
        var criterioEfActivo=criterioEf.bonoActivo||criterioEf.descuentoActivo;
        var asignados=conteoAsignados[key]!==undefined?conteoAsignados[key]:(p.asignados||0);

        var efectividad=(criterioEfActivo&&asignados>0)?Math.min(totalEnvios/asignados,1):(p.efectividad!=null?p.efectividad:null);

        var bonoEfectividad=(criterioEf.bonoActivo&&asignados>0&&efectividad!=null&&(efectividad*100)>=(+criterioEf.umbralBonoPct||0))?(+criterioEf.bono||0):0;

        // Descuento por efectividad: ahora se evalúa DÍA POR DÍA (no la semana completa como el
        // bono, que sigue igual arriba) -- por cada día donde el mensajero tuvo paquetes
        // asignados y su efectividad de ESE día (entregados reales ese día / asignados ese día)
        // quedó por debajo del umbral, se descuenta el monto configurado MULTIPLICADO por la
        // cantidad de paquetes que ese día quedaron sin entregar. Así un mal día con muchos
        // paquetes pesa más que un mal día con pocos, en vez de un monto fijo único sin importar
        // cuántos paquetes fallaron. diasBajoEfectividad/paquetesNoEntregadosEfectividad quedan
        // guardados aparte solo para poder mostrar el detalle (cuántos días, cuántos paquetes) en
        // la tarjeta y el Detalle de Pago. Además, detalleEfectividad guarda por cada día bajo el
        // umbral el CÓDIGO exacto de cada paquete que quedó sin entregar ese día (Luis pidió ver
        // qué paquete específico penalizó, no solo un número) -- se calcula como los códigos
        // asignados ese día que NO están entre los entregados ese mismo día -- Y TAMPOCO en
        // gestionVerifCodigos (Tasa de Gestión, Fase 4): un Reprogramado con foto+GPS verificado
        // nunca entra a esta lista, porque el mensajero sí visitó el punto aunque no haya podido
        // entregar (decisión de Luis: esto es solo para el Descuento, el Bono sigue igual).
        // excluidosEfectividad: paquetes que Luis excluyó a mano desde la tarjeta de pago (botón
        // ✕ en el desglose) porque ese descuento puntual no correspondía. Se filtran ACÁ, antes
        // de armar detalleEfectividad, para que un recálculo completo (este mismo botón, o el
        // auto-cálculo al recargar la página) no los vuelva a traer -- si no se respetara esta
        // lista, la exclusión manual se perdería en cuanto se recalculara de nuevo.
        var excluidosSet=new Set((p.excluidosEfectividad||[]).map(function(x){return x.fecha+'|'+x.codigo;}));
        var diasBajoEfectividad=0,paquetesNoEntregadosEfectividad=0,detalleEfectividad=[];
        if(criterioEf.descuentoActivo){
          var asigDia=asignadosPorDia[key]||{};
          var entDia=entregadosPorDia[key]||{};
          var asigCodDia=asignadosCodigosPorDia[key]||{};
          var entCodDia=entregadosCodigosPorDia[key]||{};
          Object.keys(asigDia).sort().forEach(function(f){
            var asigD=asigDia[f]||0;
            if(asigD<=0)return;
            var entD=entDia[f]||0;
            var efecD=Math.min(entD/asigD,1);
            if((efecD*100)<(+criterioEf.umbralDescuentoPct||0)){
              var entSet=entCodDia[f]||new Set();
              // gestionVerifDCount: de los códigos ASIGNADOS ese día, cuántos son Reprogramado
              // geo-verificado y no cuentan ya como entregados ese mismo día -- se restan de
              // faltantesConteo (que si no, seguiría contándolos como "sin entregar" por ser un
              // conteo numérico asigD-entD, no un cruce por código).
              var gestionVerifDCount=(asigCodDia[f]||[]).filter(function(c){return gestionVerifCodigos.has(c)&&!entSet.has(c);}).length;
              var faltantesConteo=Math.max(asigD-entD-gestionVerifDCount,0);
              var codigosFaltantesTodos=(asigCodDia[f]||[]).filter(function(c){return!entSet.has(c)&&!gestionVerifCodigos.has(c);});
              var codigosFaltantes=codigosFaltantesTodos.filter(function(c){return!excluidosSet.has(f+'|'+c);});
              var excluidosEsteDia=codigosFaltantesTodos.length-codigosFaltantes.length;
              var faltantes=Math.max(faltantesConteo-excluidosEsteDia,0);
              if(faltantes<=0)return; // se excluyeron todos los paquetes de este día -- no cuenta como incidente
              diasBajoEfectividad++;
              paquetesNoEntregadosEfectividad+=faltantes;
              detalleEfectividad.push({fecha:f,paquetes:faltantes,codigos:codigosFaltantes});
            }
          });
        }
        var descuentoEfectividad=paquetesNoEntregadosEfectividad*(+criterioEf.descuento||0);

        var totalPagar=totalBruto+(p.extra||0)+bonoEfectividad-descuentoEfectividad-(p.adelanto||0)-(p.prestamo||0)-(p.consumo||0)-(p.descSiniestro||0)-(p.penalizacion||0);

        // Se guarda el detalle por comuna para que "Recalcular" (recalcAll) pueda

        // recomputar el bruto respetando tarifas especiales por comuna, en vez de

        // aplicar una tarifa plana.

        return Object.assign({},p,{tarifa:tarifaUnica,envios:totalEnvios,bruto:bruto,extraPeriferia:perMens.monto,detallePeriferia:perMens.detalle,totalBruto:totalBruto,totalPagar:totalPagar,enviosPorComuna:enviosPorComuna,tarsCom:tarsCom,enviosPorSeccion:enviosPorSeccion,tarsSec:tarsSec,asignados:asignados,efectividad:efectividad,bonoEfectividad:bonoEfectividad,descuentoEfectividad:descuentoEfectividad,diasBajoEfectividad:diasBajoEfectividad,paquetesNoEntregadosEfectividad:paquetesNoEntregadosEfectividad,detalleEfectividad:detalleEfectividad});

      });

    });

    var total=Object.values(conteo).reduce(function(a,b){return a+b;},0);

    toast('✓ '+total+' envíos calculados');

  }catch(e){

    console.error('calcularEnviosSemana error:',e);

    toast('⚠ Error: '+e.message);

  }

  setCalculando(false);

}

function recalcAll(){

  // Construir mapa de mensajeros ACTIVOS actuales

  const menMap={};

  mensajeros.filter(m=>m.activo!==false).forEach(m=>{

    const key=m.nombre.replace(/,\s*/g,' ').toUpperCase().trim();

    menMap[key]={nombre:m.nombre,tarifa:tarOr(m.tarifa)};

  });

  const activosKeys=new Set(Object.keys(menMap));

  setPagos(prev=>{

    // Filtrar pausados y actualizar datos

    const updated=prev

      .filter(p=>activosKeys.has(p.nombre.replace(/,\s*/g,' ').toUpperCase().trim()))

      .map(p=>{

        const key=p.nombre.replace(/,\s*/g,' ').toUpperCase().trim();

        const menActual=menMap[key];

        const nombre=menActual?menActual.nombre:p.nombre;

        const tarifa=menActual?menActual.tarifa:tarOr(p.tarifa);

        // Si tenemos el detalle de envíos por comuna (cargado por "Calcular"),

        // respetar las tarifas especiales por comuna en vez de aplicar una tarifa

        // plana a todos los envíos (bug: Gustavo Román $9.100 en vez de $10.300).

        let bruto;

        if(p.enviosPorComuna && Object.keys(p.enviosPorComuna).length>0){

          bruto=Object.keys(p.enviosPorComuna).reduce((sum,com)=>{

            const tar=tarifa;

            return sum+(p.enviosPorComuna[com]*tar);

          },0);

        } else {

          bruto=p.envios*tarifa;

        }

        // FIX 2026-10-03 (Secciones): ver la misma nota en buildPagos más arriba -- se agrega el

        // bruto de secciones guardadas aparte, sin duplicar lo ya reemplazado en enviosPorComuna.

        if(p.enviosPorSeccion && Object.keys(p.enviosPorSeccion).length>0){

          bruto+=Object.keys(p.enviosPorSeccion).reduce((sum,sec)=>{

            const tar=(p.tarsSec&&p.tarsSec[sec]!==undefined)?p.tarsSec[sec]:0;

            return sum+(p.enviosPorSeccion[sec]*tar);

          },0);

        }

        bruto+=(p.extraPeriferia||0); // 12-10-2026: extra periferia (ver calcularEnviosSemana)
        const totalBruto=bruto+(p.ajuste||0)-(p.iva||0);

        const totalPagar=totalBruto+(p.extra||0)+(p.bonoEfectividad||0)-(p.descuentoEfectividad||0)-(p.adelanto||0)-(p.prestamo||0)-(p.consumo||0)-(p.descSiniestro||0)-(p.penalizacion||0);

        return{...p,nombre,tarifa,bruto,totalBruto,totalPagar};

      });

    // Agregar mensajeros activos nuevos que no estaban

    const updatedNames=new Set(updated.map(p=>p.nombre.replace(/,\s*/g,' ').toUpperCase().trim()));

    const nuevos=mensajeros.filter(m=>m.activo!==false&&!updatedNames.has(m.nombre.replace(/,\s*/g,' ').toUpperCase().trim()))

      .map((m,i)=>({id:Date.now()+i,nombre:m.nombre,envios:0,tarifa:tarOr(m.tarifa),bruto:0,ajuste:0,iva:0,tipoIVA:'ninguno',totalBruto:0,adelanto:0,extra:0,prestamo:0,consumo:0,descSiniestro:0,penalizacion:0,totalPagar:0,estado:'PENDIENTE',obs:''}));

    return updated.concat(nuevos);

  });

}
// Antes había que apretar el botón "Recalcular" a mano cada vez que cambiaba algo en
// Administración · Mensajeros (una tarifa nueva, un mensajero dado de baja/alta) para que la
// tabla de Pagos se enterara -- si nadie lo apretaba, quedaba mostrando datos viejos sin que se
// notara. Ahora se sincroniza sola: apenas cambia algo relevante del roster de mensajeros
// (comparando una "firma" liviana en vez de la referencia del array, que cambia en cada
// render del padre aunque no haya cambios reales) se llama a recalcAll() en silencio.
const firmaMensajeros=mensajeros.map(m=>m.nombre+'|'+tarOr(m.tarifa)+'|'+(m.activo!==false)).sort().join(';');
const _firmaMensajerosPrev=useRef(null);
React.useEffect(()=>{
  if(!_pagosCargados.current)return;
  if(_firmaMensajerosPrev.current===null){_firmaMensajerosPrev.current=firmaMensajeros;return;}
  if(_firmaMensajerosPrev.current===firmaMensajeros)return;
  _firmaMensajerosPrev.current=firmaMensajeros;
  recalcAll();
},[firmaMensajeros]);
// Devuelve los montos de bono/descuento/total a pagar que corresponden a un pago 'p',
// respetando la Vista Previa (ver estado vistaPreviaSinCriterio más arriba): si está activa,
// simula cómo quedaría el pago SIN el bono/descuento por efectividad, solo para mostrarlo en
// pantalla -- nunca toca p.totalPagar, p.bonoEfectividad ni p.descuentoEfectividad reales, así
// que exportar a Excel/PDF o guardar sigue usando siempre los valores de verdad.
function montoPago(p){
  if(!vistaPreviaSinCriterio)return{bono:p.bonoEfectividad||0,desc:p.descuentoEfectividad||0,total:p.totalPagar};
  return{bono:0,desc:0,total:p.totalBruto+(p.extra||0)-(p.adelanto||0)-(p.prestamo||0)-(p.consumo||0)-(p.descSiniestro||0)-(p.penalizacion||0)};
}
const totales=pagos.filter(mensajeroActivo).reduce((a,p)=>{const m=montoPago(p);return{envios:a.envios+p.envios,bruto:a.bruto+p.bruto,adelanto:a.adelanto+p.adelanto,extra:a.extra+p.extra,bonoEfectividad:a.bonoEfectividad+m.bono,descuentoEfectividad:a.descuentoEfectividad+m.desc,prestamo:a.prestamo+p.prestamo,iva:a.iva+p.iva,consumo:a.consumo+(p.consumo||0),descSiniestro:a.descSiniestro+(p.descSiniestro||0),total:a.total+m.total,pendientes:a.pendientes+(p.estado==='PENDIENTE'?1:0),pagados:a.pagados+(p.estado==='PAGADO'?1:0)};},{envios:0,bruto:0,adelanto:0,extra:0,bonoEfectividad:0,descuentoEfectividad:0,prestamo:0,iva:0,consumo:0,descSiniestro:0,total:0,pendientes:0,pagados:0});// 12-10-2026: helpers de la planilla nueva (periferia + cuenta corriente de deuda).
// Exportar con las mismas columnas que la planilla semanal de Luis (DETALLE DE PAGO), para la
// marcha blanca: así se compara columna contra columna con su Excel.
function exportarPlanillaExcel(){
  const lista=pagos.filter(mensajeroActivo).slice().sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
  const headers=['#','Mensajero','Envíos','Tarifa','Total Semana','Extra Periferia','Extra / Bono','Bono Efect.','Desc. Efect.','Deuda (saldo)','Descuento Deuda','Deuda Pendiente','Consumo','Siniestro','Penalización','Total a Pagar','Estado','Observaciones'];
  const t={e:0,b:0,per:0,ex:0,bo:0,de:0,sa:0,ad:0,q:0,co:0,si:0,pe:0,tot:0};
  const rows=lista.map((p,i)=>{
    const m=montoPago(p);const sd=saldoDeudaDe(p);const prod=Math.round(p.bruto-(p.extraPeriferia||0));
    t.e+=p.envios||0;t.b+=prod;t.per+=p.extraPeriferia||0;t.ex+=p.extra||0;t.bo+=m.bono||0;t.de+=m.desc||0;t.sa+=sd.antes;t.ad+=+p.adelanto||0;t.q+=sd.queda;t.co+=p.consumo||0;t.si+=p.descSiniestro||0;t.pe+=p.penalizacion||0;t.tot+=m.total||0;
    return[i+1,p.nombre.replace(/,\s*/g,' '),p.envios||0,p.tarifa||0,prod,Math.round(p.extraPeriferia||0),Math.round(p.extra||0),Math.round(m.bono||0),Math.round(m.desc||0),Math.round(sd.antes),Math.round(+p.adelanto||0),Math.round(sd.queda),Math.round(p.consumo||0),Math.round(p.descSiniestro||0),Math.round(p.penalizacion||0),Math.round(m.total),p.estado,p.obs||''];
  });
  const totRow=['','TOTALES',t.e,'',Math.round(t.b),Math.round(t.per),Math.round(t.ex),Math.round(t.bo),Math.round(t.de),Math.round(t.sa),Math.round(t.ad),Math.round(t.q),Math.round(t.co),Math.round(t.si),Math.round(t.pe),Math.round(t.tot),'',''];
  const perRows=[];
  lista.forEach(p=>(p.detallePeriferia||[]).forEach(d=>perRows.push([p.nombre.replace(/,\s*/g,' '),d.de,d.piezas,d.tarifa,Math.round(d.monto)])));
  const hojas=[{name:'Pagos',headers,rows,totalsRow:totRow}];
  if(perRows.length)hojas.push({name:'Periferia',headers:['Se paga a','Piezas de','Piezas','$ por pieza','Monto'],rows:perRows});
  exportToExcel('Planilla_Pago_'+semana.replace(/\s/g,'_'),hojas);
}
const totPeriferia=pagos.filter(mensajeroActivo).reduce((a,p)=>a+(p.extraPeriferia||0),0);
function textoPeriferia(p){
  const det=p.detallePeriferia||[];
  if(!det.length)return 'Sin extra de periferia esta semana';
  return det.map(d=>(d.de===normNombrePago(p.nombre)?'Propias':'De '+d.de)+': '+d.piezas+' piezas x $'+Math.round(d.tarifa).toLocaleString('es-CL')+' = $'+Math.round(d.monto).toLocaleString('es-CL')).join('\n');
}
function normNombrePago(n){return(n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').toUpperCase().trim();}
// Deuda del mensajero (tabla adelantos_mensajeros): 'antes' = saldo antes del descuento de esta
// semana, 'queda' = lo que queda después. Si el pago ya se marcó PAGADO, el descuento ya se
// restó del saldo guardado, así que se reconstruye el 'antes' sumándolo de vuelta.
function saldoDeudaDe(p){
  const key=p.nombre.toUpperCase().trim();
  const s=(adelantosDB[key]&&adelantosDB[key].saldo)||0;
  const d=+p.adelanto||0;
  if(p.adelantoDescontado)return{antes:s+d,queda:s};
  return{antes:s,queda:Math.max(0,s-d)};
}
function celdaSaldoDeuda(p){
  const sd=saldoDeudaDe(p);
  if(sd.antes<=0&&!(p.adelanto>0))return '—';
  return React.createElement('span',null,
    React.createElement('span',{style:{cursor:'pointer'},onClick:()=>setAdelantosModal(p.nombre),title:'Ver historial de la cuenta'},'$'+Math.round(sd.antes).toLocaleString('es-CL')),
    (sd.antes>0&&p.estado!=='PAGADO'&&Math.round(+p.adelanto||0)!==Math.round(sd.antes))?React.createElement('button',{onClick:()=>updatePago(p.id,'adelanto',Math.round(sd.antes)),title:'Descontar todo el saldo esta semana',style:{marginLeft:6,border:'1px solid rgba(192,57,43,0.35)',background:'transparent',color:'#c0392b',borderRadius:5,fontSize:10,padding:'1px 6px',cursor:'pointer'}},'Todo'):null,
    React.createElement('div',{style:{fontSize:10,color:'var(--text-soft)',fontWeight:400}},'queda $'+Math.round(sd.queda).toLocaleString('es-CL'))
  );
}
const fmtCLP=n=>`$${Math.round(n).toLocaleString('es-CL')}`;function exportarComprobante(p){var _document$querySelect5;const win=window.open('','_blank','width=650,height=860');const logoSrc=((_document$querySelect5=document.querySelector('.logo-img'))==null?void 0:_document$querySelect5.src)||'';
    // Detalle por comuna: se arma con lo que ya calculó 'Calcular Envíos Semana' (p.enviosPorComuna +
    // p.tarsCom, ver calcularEnviosSemana más arriba) -- así el comprobante muestra exactamente lo
    // que se usó para calcular el pago, comuna por comuna, sin recalcular nada acá. Si el mensajero
    // se importó por Excel (sin ese detalle), se cae a una sola fila "General" con la tarifa plana.
    const filasComuna=(p.enviosPorComuna&&Object.keys(p.enviosPorComuna).length>0)
      ?Object.keys(p.enviosPorComuna).sort().map(function(com){
          const cant=p.enviosPorComuna[com];
          const tar=(p.tarifa||0);
          return{comuna:com||'SIN COMUNA',cant:cant,tarifa:tar,subtotal:cant*tar};
        })
      :[{comuna:'General',cant:p.envios,tarifa:p.tarifa,subtotal:p.bruto-(p.extraPeriferia||0)}];
    // 12-10-2026: extra de periferia, un renglón por origen (propias o de otro mensajero) -- el bruto
    // ya lo incluye, así que el total de esta tabla sigue cuadrando con el Pago Calculado.
    const filasPeriferia=(p.detallePeriferia||[]).map(function(d){
      return{comuna:'Extra periferia'+(d.de===normNombrePago(p.nombre)?'':' · de '+d.de),cant:d.piezas,tarifa:d.tarifa,subtotal:d.monto};
    });
    // FIX 2026-10-03 (Secciones): un renglón aparte por cada sección con bono configurado para
    // este mensajero (ver calcularEnviosSemana) -- marcado "· Sección" para que no se confunda con
    // una comuna real; esa tarifa ya reemplazó la de comuna para esos envíos puntuales.
    const filasSeccion=(p.enviosPorSeccion&&Object.keys(p.enviosPorSeccion).length>0)
      ?Object.keys(p.enviosPorSeccion).sort().map(function(sec){
          const cant=p.enviosPorSeccion[sec];
          const tar=(p.tarsSec&&p.tarsSec[sec]!==undefined)?p.tarsSec[sec]:0;
          return{comuna:sec+' · Sección',cant:cant,tarifa:tar,subtotal:cant*tar};
        })
      :[];
    // Descuento Efectividad y Descuento por Siniestro: en vez de una sola línea con el monto
    // agregado, se abre UN RENGLÓN POR CADA INCIDENTE -- Luis pidió que quede "bien detallado:
    // código, incidencia y explicación", no un total sin desglosar. Si el pago viene de un
    // respaldo guardado en Supabase de ANTES de este cambio (no se volvió a correr "Calcular
    // Envíos Semana"/no se recargaron los siniestros todavía), se cae a una sola línea con el
    // monto total como antes, dejando claro que falta recalcular para ver el detalle.
    const filasEfectividad=(p.detalleEfectividad&&p.detalleEfectividad.length)
      ?p.detalleEfectividad.map(function(d){
          const montoDia=d.paquetes*(+criterioEf.descuento||0);
          const fechaFmt=new Date(d.fecha+'T12:00:00').toLocaleDateString('es-CL');
          const cods=d.codigos&&d.codigos.length?d.codigos.join(', '):'sin código registrado';
          return{label:'Descuento Efectividad · '+fechaFmt+' · Código(s) no entregado(s): '+cods+' · '+d.paquetes+' paq. bajo el umbral de efectividad ese día',val:-montoDia,positivo:false};
        })
      :((p.descuentoEfectividad||0)>0?[{label:'Descuento Efectividad ('+(p.paquetesNoEntregadosEfectividad||0)+' paq. en '+(p.diasBajoEfectividad||0)+' día'+(p.diasBajoEfectividad===1?'':'s')+') -- recalcular "Calcular Envíos Semana" para ver el código de cada paquete',val:-p.descuentoEfectividad,positivo:false}]:[]);
    const filasSiniestro=(p.detalleSiniestro&&p.detalleSiniestro.length)
      ?p.detalleSiniestro.map(function(d){
          const fechaFmt=d.fecha?new Date(d.fecha+'T12:00:00').toLocaleDateString('es-CL'):'sin fecha';
          return{label:'Descuento por Siniestro · Código: '+(d.codigo||'sin código registrado')+' · Siniestro del '+fechaFmt,val:-d.valor,positivo:false};
        })
      :((p.descSiniestro||0)>0?[{label:'Descuento por Siniestro',val:-p.descSiniestro,positivo:false}]:[]);
    // Penalización por Falta: mismo criterio -- un renglón por multa, con el código del envío
    // que la originó (si vino de "⚠ Reportar" en Firmas en Vivo), el motivo/falta, la fecha y la
    // nota, en vez de un solo monto agregado. Las multas aplicadas a mano (sin pasar por Firmas
    // en Vivo) no tienen código, así que ese dato simplemente no aparece para esas.
    const filasPenalizacion=(p.penalizaciones&&p.penalizaciones.length)
      ?p.penalizaciones.map(function(x){
          const fechaFmt=x.fecha?new Date(x.fecha+'T12:00:00').toLocaleDateString('es-CL'):'sin fecha';
          const cod=x.codigo?(' · Código: '+x.codigo):'';
          const notaTxt=x.nota?(' · '+x.nota):'';
          return{label:'Penalización · '+x.motivo+cod+' · '+fechaFmt+notaTxt+' ('+(x.envios||0)+' env.)',val:-(x.monto||0),positivo:false};
        })
      :[];
    const filasDescuento=[].concat(
      [
        p.ajuste!==0?{label:'Ajuste',val:p.ajuste,positivo:p.ajuste>0}:null,
        p.iva>0?{label:'IVA / Descuento',val:-p.iva,positivo:false}:null,
        p.extra>0?{label:'Extra / Bono',val:p.extra,positivo:true}:null,
        (p.bonoEfectividad||0)>0?{label:'Bono Efectividad'+(p.efectividad!=null?' ('+(p.efectividad*100).toFixed(1)+'%)':''),val:p.bonoEfectividad,positivo:true}:null
      ].filter(Boolean),
      filasEfectividad,
      p.consumo>0?[{label:'Consumo Local',val:-p.consumo,positivo:false}]:[],
      filasSiniestro,
      filasPenalizacion,
      [
        p.adelanto>0?(function(){var sd=saldoDeudaDe(p);return{label:'Descuento de deuda (saldo $'+Math.round(sd.antes).toLocaleString('es-CL')+' · queda $'+Math.round(sd.queda).toLocaleString('es-CL')+')',val:-p.adelanto,positivo:false};})():null,
        p.prestamo>0?{label:'Préstamo Descontado',val:-p.prestamo,positivo:false}:null
      ].filter(Boolean)
    );
    const filasComunaHtml=filasComuna.concat(filasSeccion,filasPeriferia).map(function(f){
      return`<tr><td>${f.comuna}</td><td class="c">${f.cant}</td><td class="r">${fmtCLP(f.tarifa)}</td><td class="r sub">${fmtCLP(f.subtotal)}</td></tr>`;
    }).join('');
    const filasDescuentoHtml=filasDescuento.length?filasDescuento.map(function(f){
      return`<tr><td>${f.label}</td><td class="r" style="color:${f.positivo?'#1a6b3a':'#b03030'};font-weight:700">${f.positivo?'+':''}${fmtCLP(f.val)}</td></tr>`;
    }).join(''):'';
    win.document.write(`<!DOCTYPE html><html><head>
    <meta charset="UTF-8"/>
    <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>
    <title>Detalle de Pago - ${p.nombre.replace(/,\s*/g,' ')}</title>
    <style>
      *{box-sizing:border-box;margin:0;padding:0;}
      @page{size:A4;margin:14mm 16mm;}
      body{font-family:'DM Sans',Arial,sans-serif;padding:26px;background:#FEF8EA;color:#2b2e20;font-size:13px;}
      .sheet{max-width:680px;margin:0 auto;background:#fff;border-radius:14px;box-shadow:0 1px 3px rgba(43,46,32,0.08);border:1px solid #ecdfb8;overflow:hidden;}
      .topbar{height:6px;background:linear-gradient(90deg,#C8A84B,#e4c976,#C8A84B);}
      .pad{padding:22px 28px;}
      .header{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #f0e6c8;padding-bottom:14px;margin-bottom:16px;}
      .logo{display:flex;align-items:center;gap:10px;}
      .logo img{width:46px;height:46px;object-fit:contain;border-radius:8px;}
      .brand{font-size:19px;font-family:'Bebas Neue',sans-serif;letter-spacing:2px;color:#2b2e20;line-height:1;}
      .brand-sub{font-size:8px;color:#9a9d8a;letter-spacing:2px;text-transform:uppercase;margin-top:2px;}
      .titulo{font-size:15px;font-weight:800;color:#C8A84B;letter-spacing:0.5px;}
      .meta{font-size:11px;color:#7a7d6a;margin-top:3px;}
      .meta b{color:#2b2e20;}
      .mens-row{display:flex;align-items:center;justify-content:space-between;background:#FBF6E6;border:1px solid #f0e6c8;border-radius:10px;padding:11px 16px;margin-bottom:16px;}
      .mens-nombre{font-size:15px;font-weight:800;color:#2b2e20;}
      .mens-sub{font-size:10px;color:#9a9d8a;letter-spacing:1px;text-transform:uppercase;margin-top:1px;}
      .badge{padding:4px 14px;border-radius:20px;font-size:10px;font-weight:800;letter-spacing:0.5px;}
      .badge-pagado{background:#e3f3e8;color:#1a6b3a;}
      .badge-pendiente{background:#fbe6e6;color:#b03030;}
      .tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px;}
      .tile{background:#FBF6E6;border:1px solid #f0e6c8;border-radius:10px;padding:10px 12px;text-align:center;}
      .tile-label{font-size:9px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#9a9d8a;}
      .tile-val{font-size:17px;font-weight:800;color:#2b2e20;margin-top:3px;font-family:'DM Sans',sans-serif;}
      .section-title{font-size:10px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#7a5500;margin:0 0 8px;padding-bottom:5px;border-bottom:2px solid #C8A84B;display:flex;align-items:center;gap:6px;}
      table{width:100%;border-collapse:collapse;margin-bottom:16px;}
      table th{font-size:9px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;color:#9a9d8a;text-align:left;padding:6px 8px;border-bottom:2px solid #f0e6c8;}
      table td{font-size:12px;padding:6px 8px;border-bottom:1px solid #f5efdc;}
      table tr:last-child td{border-bottom:none;}
      table tr:nth-child(even) td{background:#FCF9EF;}
      .c{text-align:center;}
      .r{text-align:right;font-variant-numeric:tabular-nums;}
      .sub{font-weight:700;color:#2b2e20;}
      .tfoot td{border-top:2px solid #C8A84B;border-bottom:none;font-weight:800;background:#fff!important;padding-top:8px;}
      .total-box{background:linear-gradient(135deg,#2b2e20,#1c1e14);color:#fff;border-radius:12px;padding:16px 22px;display:flex;align-items:center;justify-content:space-between;margin:18px 0;}
      .total-label{font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#C8A84B;font-weight:700;}
      .total-val{font-size:26px;font-weight:800;font-family:'DM Sans',sans-serif;}
      .obs-box{background:#FFFBEF;border:1px solid #e4d494;border-radius:8px;padding:10px 14px;font-size:11px;color:#7a5500;margin-bottom:16px;}
      .firma-box{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:26px;}
      .firma-area{border-top:2px solid #C8A84B;padding-top:8px;text-align:center;font-size:9px;color:#9a9d8a;font-weight:700;letter-spacing:1px;text-transform:uppercase;}
      .firma-nombre{font-size:12px;color:#2b2e20;font-weight:700;text-transform:none;letter-spacing:0;margin-top:2px;}
      .footer-note{text-align:center;font-size:9px;color:#c4c7b4;margin-top:20px;letter-spacing:0.5px;}
      @media print{
        body{padding:0;background:#fff;}
        .sheet{max-width:100%;border-radius:0;border:none;box-shadow:none;}
      }
    </style>
    </head><body>
    <div class="sheet">
      <div class="pad">${window.cabeceraPGSO?window.cabeceraPGSO({tipo:'Detalle<br>de pago',numero:'Semana '+semana,fecha:'Pago: '+new Date(fechaPago+'T12:00:00').toLocaleDateString('es-CL')}):''}

        <div class="mens-row">
          <div>
            <div class="mens-nombre">${p.nombre.replace(/,\s*/g,' ')}</div>
            <div class="mens-sub">Mensajero</div>
          </div>
          <span class="badge ${p.estado==='PAGADO'?'badge-pagado':'badge-pendiente'}">${p.estado}</span>
        </div>

        <div class="tiles">
          <div class="tile"><div class="tile-label">Paquetes Entregados</div><div class="tile-val">${p.envios}</div></div>
          <div class="tile"><div class="tile-label">Comunas</div><div class="tile-val">${filasComuna.length+filasSeccion.length}</div></div>
          <div class="tile"><div class="tile-label">Pago Bruto</div><div class="tile-val">${fmtCLP(p.bruto)}</div></div>
        </div>

        <div class="section-title">📦 Detalle por Comuna</div>
        <table>
          <thead><tr><th>Comuna</th><th class="c">Paquetes</th><th class="r">Valor / Paquete</th><th class="r">Subtotal</th></tr></thead>
          <tbody>${filasComunaHtml}</tbody>
          <tfoot><tr class="tfoot"><td>Total</td><td class="c">${p.envios}</td><td></td><td class="r">${fmtCLP(p.bruto)}</td></tr></tfoot>
        </table>

        ${filasDescuentoHtml?`
        <div class="section-title">⚖ Ajustes y Descuentos</div>
        <table><tbody>${filasDescuentoHtml}</tbody></table>`:''}

        ${p.obs?`<div class="obs-box"><strong>Observaciones:</strong> ${p.obs}</div>`:''}

        <div class="total-box">
          <div class="total-label">Total Neto a Pagar</div>
          <div class="total-val">${fmtCLP(p.totalPagar)}</div>
        </div>

        <div class="firma-box">
          <div class="firma-area">Recibí Conforme<div class="firma-nombre">${p.nombre.replace(/,\s*/g,' ')}</div></div>
          <div class="firma-area">Firma Responsable<div class="firma-nombre">TransPgso SpA</div></div>
        </div>

        <div class="footer-note">Detalle de pago generado automáticamente por TransPgso · ${new Date().toLocaleString('es-CL')}</div>
      </div>
    </div>
    <script>window.onload=()=>{window.print()}<\/script>
    </body></html>`);win.document.close();}function exportarResumen(){var _document$querySelect6;const win=window.open('','_blank','width=1000,height=700');const logoSrc=((_document$querySelect6=document.querySelector('.logo-img'))==null?void 0:_document$querySelect6.src)||'';const filas=pagos.map((p,i)=>`

      <tr style="background:${i%2===0?'#fff':'#fdf9f2'}">

        <td style="text-align:center;color:#7a7d6a;font-weight:700">${i+1}</td>

        <td style="font-weight:700">${p.nombre.replace(/,\s*/g,' ')}</td>

        <td style="text-align:center">${p.envios}</td>

        <td style="text-align:right">$${p.tarifa.toLocaleString('es-CL')}</td>

        <td style="text-align:right">$${Math.round(p.bruto).toLocaleString('es-CL')}</td>

        <td style="text-align:right;color:${p.ajuste!==0?p.ajuste>0?'#1a6b3a':'#b03030':'#7a7d6a'}">${p.ajuste!==0?'$'+Math.round(p.ajuste).toLocaleString('es-CL'):'—'}</td>

        <td style="text-align:right;color:#b03030">${p.iva>0?'$'+Math.round(p.iva).toLocaleString('es-CL'):'—'}</td>

        <td style="text-align:right">${p.extra>0?'$'+Math.round(p.extra).toLocaleString('es-CL'):'—'}</td>

        <td style="text-align:right;color:#b03030">${p.adelanto>0?'$'+Math.round(p.adelanto).toLocaleString('es-CL'):'—'}</td>

        <td style="text-align:right;color:#b03030">${p.prestamo>0?'$'+Math.round(p.prestamo).toLocaleString('es-CL'):'—'}</td>

        <td style="text-align:right;font-weight:700;color:${p.totalPagar>=0?'#1a6b3a':'#b03030'}">$${Math.round(p.totalPagar).toLocaleString('es-CL')}</td>

        <td style="text-align:center"><span style="padding:3px 10px;border-radius:12px;font-size:10px;font-weight:700;background:${p.estado==='PAGADO'?'rgba(26,107,58,0.12)':'rgba(176,48,48,0.1)'};color:${p.estado==='PAGADO'?'#1a6b3a':'#b03030'}">${p.estado}</span></td>

      </tr>`).join('');win.document.write(`<!DOCTYPE html><html><head>

    <meta charset="UTF-8"/><title>Resumen de Pagos - ${semana}</title>

    <style>

      *{box-sizing:border-box;margin:0;padding:0;}

      body{font-family:Arial,sans-serif;padding:24px;background:#fff;font-size:11px;color:#2b2e20;}

      .header{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #C8A84B;padding-bottom:14px;margin-bottom:20px;}

      .logo{display:flex;align-items:center;gap:10px;}

      .logo img{width:54px;height:54px;object-fit:contain;border-radius:6px;}

      .brand{font-size:18px;font-family:'Bebas Neue',sans-serif;font-weight:900;letter-spacing:2px;}

      .kpi-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-bottom:20px;}

      .kpi-box{background:#f9f5eb;border:1px solid #e0d8c0;border-top:3px solid #C8A84B;border-radius:8px;padding:12px;text-align:center;}

      .kpi-val{font-size:20px;font-weight:900;color:#2b2e20;}

      .kpi-label{font-size:9px;color:#7a7d6a;letter-spacing:1.5px;text-transform:uppercase;margin-top:3px;}

      table{width:100%;border-collapse:collapse;}

      thead tr{background:#2b2e20;}

      thead th{color:#C8A84B;padding:8px 8px;text-align:left;font-size:9px;letter-spacing:1.5px;text-transform:uppercase;}

      tbody td{padding:7px 8px;border-bottom:1px solid #f0e8d0;font-size:10px;}

      tfoot tr{background:#2b2e20;}

      tfoot td{color:#C8A84B;padding:8px 8px;font-weight:700;font-size:11px;}

      @media print{body{padding:14px;}}

    </style>

    </head><body>

    ${window.cabeceraPGSO?window.cabeceraPGSO({tipo:'Resumen<br>semanal de pago',numero:'Semana '+semana,fecha:'Fecha de pago: '+new Date(fechaPago+'T12:00:00').toLocaleDateString('es-CL')}):''}

    <div class="kpi-grid">

      <div class="kpi-box"><div class="kpi-val">${totales.envios.toLocaleString('es-CL')}</div><div class="kpi-label">Total Envíos</div></div>

      <div class="kpi-box"><div class="kpi-val" style="color:#1a6b3a">$${Math.round(totales.bruto).toLocaleString('es-CL')}</div><div class="kpi-label">Pago Bruto</div></div>

      <div class="kpi-box"><div class="kpi-val" style="color:#b03030">$${Math.round(totales.adelanto).toLocaleString('es-CL')}</div><div class="kpi-label">Total Adelantos</div></div>

      <div class="kpi-box"><div class="kpi-val" style="font-size:16px;color:#1a6b3a">$${Math.round(totales.total).toLocaleString('es-CL')}</div><div class="kpi-label">Total a Pagar</div></div>

      <div class="kpi-box"><div class="kpi-val">${totales.pendientes}</div><div class="kpi-label">Pendientes</div></div>

    </div>

    <table>

      <thead><tr>

        <th style="width:36px">#</th>

        <th style="text-align:left">Mensajero</th>

        <th>Envíos</th>

        <th>Pago Calc.</th>

        <th>Consumo</th>

        <th>Extra</th>

        <th>Adelanto</th>

        <th>Préstamo semana</th>

        <th>Saldo Pend.</th>

        <th>Total a Pagar</th>

        <th>Estado</th>

        <th style="width:36px"></th>

      </tr></thead>

      <tbody>${filas}</tbody>

      <tfoot><tr>

        <td></td><td>TOTALES</td>

        <td style="text-align:center">${totales.envios.toLocaleString('es-CL')}</td>

        <td style="text-align:right">$${Math.round(totales.bruto).toLocaleString('es-CL')}</td>

        <td style="text-align:right">$${Math.round(totales.consumo||0).toLocaleString('es-CL')}</td>

        <td style="text-align:right">${totales.extra>0?'$'+Math.round(totales.extra).toLocaleString('es-CL'):'—'}</td>

        <td style="text-align:right">$${Math.round(totales.adelanto).toLocaleString('es-CL')}</td>

        <td style="text-align:right">$${Math.round(totales.prestamo).toLocaleString('es-CL')}</td>

        <td></td>

        <td style="text-align:right">$${Math.round(totales.total).toLocaleString('es-CL')}</td>

        <td style="text-align:center">${totales.pendientes} pend. / ${totales.pagados} pag.</td>

        <td></td>

      </tr></tfoot>

    </table>

    <div style="margin-top:16px;font-size:9px;color:#7a7d6a;text-align:right">Generado: ${new Date().toLocaleString('es-CL')} · TransPgso SpA</div>

    <script>window.onload=()=>{window.print()}<\/script>

    </body></html>`);win.document.close();}if(!esAdmin)return/*#__PURE__*/React.createElement("div",{style:{textAlign:'center',padding:'60px 20px'}},/*#__PURE__*/React.createElement("div",{style:{fontSize:48,marginBottom:16}},"\uD83D\uDD10"),/*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:24,color:'var(--dark)',letterSpacing:2}},"Acceso Restringido"),/*#__PURE__*/React.createElement("div",{style:{fontSize:13,color:'var(--text-soft)',marginTop:8}},"Solo los administradores pueden ver los pagos de mensajeros."));if(tabsVisibles.length===0)return/*#__PURE__*/React.createElement("div",{style:{textAlign:'center',padding:'60px 20px'}},/*#__PURE__*/React.createElement("div",{style:{fontSize:48,marginBottom:16}},"🔐"),/*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:24,color:'var(--dark)',letterSpacing:2}},"Sin acceso habilitado"),/*#__PURE__*/React.createElement("div",{style:{fontSize:13,color:'var(--text-soft)',marginTop:8}},"Tu rol no tiene ninguna sección de Pagos y Cobros habilitada. Pide a un Super Admin que te habilite al menos una en Permisos."));return React.createElement(React.Fragment,null,/*#__PURE__*/React.createElement("div",{className:"pm-root tab-"+pagosTab+(verProductos&&vistaSem==='consumo'?' sub-productos':'')},/*#__PURE__*/React.createElement("div",{className:"section-head"},

  /*#__PURE__*/React.createElement("div",{className:"section-title"},"Administración ",/*#__PURE__*/React.createElement("span",null,((TABS_PAGOS.find(t=>t.val===pagosTab)||{}).label)||"")),

  /*#__PURE__*/React.createElement("div",{style:{display:'flex',gap:6}},

    null

  ),pp.pagos&&pagosTab==='pagos'&&/*#__PURE__*/React.createElement("div",{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}},/*#__PURE__*/React.createElement("button",{className:'btn-futurista '+((criterioEf.bonoActivo||criterioEf.descuentoActivo)?'btn-f-gold':'btn-f-ghost'),onClick:()=>setCriterioModalAbierto(true),title:[criterioEf.bonoActivo?('Bono: \u2265'+criterioEf.umbralBonoPct+'% \u2192 +$'+Math.round(criterioEf.bono).toLocaleString('es-CL')):null,criterioEf.descuentoActivo?('Descuento: <'+criterioEf.umbralDescuentoPct+'% \u2192 -$'+Math.round(criterioEf.descuento).toLocaleString('es-CL')):null].filter(Boolean).join(' | ')||'Pago por efectividad desactivado -- clic para configurar'},"\uD83C\uDFAF Criterio Efectividad"),(criterioEf.bonoActivo||criterioEf.descuentoActivo)&&/*#__PURE__*/React.createElement("button",{className:'btn-futurista '+(vistaPreviaSinCriterio?'btn-f-danger':'btn-f-ghost'),onClick:()=>setVistaPreviaSinCriterio(v=>!v),title:vistaPreviaSinCriterio?'Viendo los montos SIN bono/descuento por efectividad (vista previa, no se guarda nada) -- clic para volver a lo real':'Ver c\u00F3mo quedar\u00EDan los montos SIN aplicar el bono/descuento por efectividad, sin tocar nada guardado'},vistaPreviaSinCriterio?"\uD83D\uDC41\uFE0F Viendo: SIN Efectividad":"\uD83D\uDC41\uFE0F Vista Previa"),/*#__PURE__*/React.createElement(ExportBtn,{label:"Exportar",onPDF:exportarResumen,onExcel:exportarPlanillaExcel}))),pp.pagos&&/*#__PURE__*/React.createElement("div",{className:"pm-pagos-main"},/*#__PURE__*/React.createElement("div",{style:{background:'#fff',border:'1px solid var(--border)',borderTop:'3px solid var(--gold)',borderRadius:10,padding:20,marginBottom:20,boxShadow:'0 2px 10px rgba(43,46,32,0.07)'}},/*#__PURE__*/React.createElement("div",{className:"form-row"},/*#__PURE__*/React.createElement("div",{className:"form-group",style:{marginBottom:0}},/*#__PURE__*/React.createElement("label",{className:"form-label"},"Período / Semana"),

/*#__PURE__*/React.createElement("div",{style:{display:"flex",gap:8,alignItems:"center"}},

  /*#__PURE__*/React.createElement("input",{

    type:"date",className:"form-input",style:{flex:1},

    value:fechaInicio||"",

    onChange:e=>{

      setFechaInicio(e.target.value);

      if(e.target.value&&fechaFin){

        var d1=new Date(e.target.value+"T12:00:00"),d2=new Date(fechaFin+"T12:00:00");

        setSemana(d1.toLocaleDateString("es-CL",{day:"2-digit",month:"2-digit",year:"numeric"})+' al '+d2.toLocaleDateString("es-CL",{day:"2-digit",month:"2-digit",year:"numeric"}));

      }

    }

  }),

  /*#__PURE__*/React.createElement("span",{style:{color:"var(--text-soft)",fontSize:12}},"al"),

  /*#__PURE__*/React.createElement("input",{

    type:"date",className:"form-input",style:{flex:1},

    value:fechaFin||"",

    onChange:e=>{

      setFechaFin(e.target.value);

      if(fechaInicio&&e.target.value){

        var d1=new Date(fechaInicio+"T12:00:00"),d2=new Date(e.target.value+"T12:00:00");

        setSemana(d1.toLocaleDateString("es-CL",{day:"2-digit",month:"2-digit",year:"numeric"})+' al '+d2.toLocaleDateString("es-CL",{day:"2-digit",month:"2-digit",year:"numeric"}));

      }

    }

  }),

  /*#__PURE__*/React.createElement("button",{

    className:"btn-primary",

    style:{whiteSpace:"nowrap",padding:"8px 14px",fontSize:12},

    onClick:calcularEnviosSemana

  },"Calcular")

)),/*#__PURE__*/React.createElement("div",{className:"form-group",style:{marginBottom:0}},/*#__PURE__*/React.createElement("label",{className:"form-label"},"Fecha de Pago"),/*#__PURE__*/React.createElement("input",{className:"form-input",type:"date",value:fechaPago,onChange:e=>setFechaPago(e.target.value)})))),/*#__PURE__*/React.createElement("div",{className:"stats-grid",style:{marginBottom:20}},[{label:'Total Envíos',val:totales.envios.toLocaleString('es-CL'),cls:'',filtro:null},{label:'Pago Bruto',val:'$'+Math.round(totales.bruto).toLocaleString('es-CL'),cls:'green',filtro:null},{label:'Extra Periferia',val:'$'+Math.round(totPeriferia).toLocaleString('es-CL'),cls:'gold',filtro:null},{label:'Desc. Deudas',val:'$'+Math.round(totales.adelanto).toLocaleString('es-CL'),cls:'red',filtro:null},{label:'Consumo Local',val:'$'+Math.round(totales.consumo).toLocaleString('es-CL'),cls:'red',filtro:'consumo'},{label:'Descuento Siniestro',val:'$'+Math.round(totales.descSiniestro||0).toLocaleString('es-CL'),cls:'red',filtro:'descSiniestro'},{label:'Extras / Bonos',val:'$'+Math.round(totales.extra).toLocaleString('es-CL'),cls:'gold',filtro:'extra'},{label:'Total a Pagar',val:'$'+Math.round(totales.total).toLocaleString('es-CL'),cls:'green',filtro:null},{label:'Pendientes',val:totales.pendientes,cls:'red',filtro:'PENDIENTE'},{label:'Pagados',val:totales.pagados,cls:'green',filtro:'PAGADO'}].map(s=>/*#__PURE__*/React.createElement("div",{key:s.label,className:"stat-card",onClick:()=>s.filtro&&setPagosFiltro(pagosFiltro===s.filtro?null:s.filtro),style:{cursor:s.filtro?'pointer':'default',border:pagosFiltro===s.filtro?'2px solid var(--gold)':'1px solid var(--border)',transition:'all 0.2s'}},/*#__PURE__*/React.createElement("div",{className:"stat-label"},s.label),/*#__PURE__*/React.createElement("div",{className:`stat-value ${s.cls}`,style:{fontSize:s.val.toString().length>8?'20px':'28px'}},s.val),s.filtro&&/*#__PURE__*/React.createElement("div",{style:{marginTop:6,fontSize:10,color:'var(--gold)',fontWeight:700,letterSpacing:1}},pagosFiltro===s.filtro?'▲ Ocultar':'▼ Ver detalle')))),pagosFiltro&&(()=>{const filtrados=pagosFiltro==='PENDIENTE'||pagosFiltro==='PAGADO'?pagos.filter(p=>p.estado===pagosFiltro):pagosFiltro==='consumo'?pagos.filter(p=>(p.consumo||0)>0):pagosFiltro==='descSiniestro'?pagos.filter(p=>(p.descSiniestro||0)>0):pagosFiltro==='extra'?pagos.filter(p=>(p.extra||0)>0):pagos;const titulos={'PENDIENTE':'Mensajeros Pendientes de Pago','PAGADO':'Mensajeros Pagados','consumo':'Con Consumo Local','descSiniestro':'Con Descuento por Siniestro','extra':'Con Extras / Bonos'};const colores={'PENDIENTE':'var(--danger)','PAGADO':'var(--success)','consumo':'var(--warning)','descSiniestro':'#C62828','extra':'var(--success)'};if(!pagosListos){return/*#__PURE__*/React.createElement("div",{style:{textAlign:'center',padding:'60px 20px',color:'var(--text-soft)'}},"Cargando pagos...");}return/*#__PURE__*/React.createElement("div",{style:{background:'#fff',border:'1px solid var(--border)',borderTop:'3px solid '+colores[pagosFiltro],borderRadius:10,padding:20,marginBottom:20,boxShadow:'0 2px 10px rgba(43,46,32,0.07)'}},/*#__PURE__*/React.createElement("div",{style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:14,flexWrap:'wrap',gap:8}},/*#__PURE__*/React.createElement("div",null,/*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:20,letterSpacing:1.5,color:'var(--dark)'}},titulos[pagosFiltro],/*#__PURE__*/React.createElement("span",{style:{fontFamily:'JetBrains Mono',fontSize:14,color:colores[pagosFiltro],marginLeft:12}},filtrados.length," mensajero",filtrados.length!==1?'s':'')),/*#__PURE__*/React.createElement("div",{style:{fontSize:12,color:'var(--text-soft)',marginTop:2}},semana&&'Período: '+semana)),/*#__PURE__*/React.createElement("div",{style:{display:'flex',gap:8}},/*#__PURE__*/React.createElement(ExportBtn,{label:"Exportar",onPDF:()=>{var _document$querySelect7;const logoSrc=((_document$querySelect7=document.querySelector('.logo-img'))==null?void 0:_document$querySelect7.src)||'';const win=window.open('','_blank','width=900,height=700');const filas=filtrados.map((p,i)=>`

                      <tr style="background:${i%2===0?'#fff':'#fdf9f2'}">

                        <td style="text-align:center;color:#7a7d6a">${i+1}</td>

                        <td style="font-weight:700">${p.nombre.replace(/,\s*/g,' ')}</td>

                        <td style="text-align:center">${p.envios}</td>

                        <td style="text-align:right">$${Math.round(p.bruto).toLocaleString('es-CL')}</td>

                        ${pagosFiltro==='consumo'?`<td style="text-align:right;color:#b03030">$${Math.round(p.consumo||0).toLocaleString('es-CL')}</td>`:''}

                        ${pagosFiltro==='descSiniestro'?`<td style="text-align:right;color:#C62828">$${Math.round(p.descSiniestro||0).toLocaleString('es-CL')}</td>`:''}

                        ${pagosFiltro==='extra'?`<td style="text-align:right;color:#1a6b3a">$${Math.round(p.extra||0).toLocaleString('es-CL')}</td>`:''}

                        <td style="text-align:right;font-weight:700;color:${p.totalPagar>=0?'#1a6b3a':'#b03030'}">$${Math.round(p.totalPagar).toLocaleString('es-CL')}</td>

                        <td><span style="padding:2px 10px;border-radius:10px;font-size:10px;font-weight:700;

                          background:${p.estado==='PAGADO'?'rgba(26,107,58,0.12)':'rgba(176,48,48,0.09)'};

                          color:${p.estado==='PAGADO'?'#1a6b3a':'#b03030'}">${p.estado}</span></td>

                      </tr>`).join('');const totalFiltrado=filtrados.reduce((a,p)=>a+p.totalPagar,0);win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"/>

                    <title>${titulos[pagosFiltro]} - ${semana}</title>

                    <style>*{box-sizing:border-box;margin:0;padding:0;}body{font-family:Arial,sans-serif;padding:24px;background:#FEF8EA;font-size:11px;color:#2b2e20;}

                    .hdr{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #C8A84B;padding-bottom:12px;margin-bottom:18px;}

                    .logo{display:flex;align-items:center;gap:10px;}.logo img{width:50px;height:50px;object-fit:contain;border-radius:7px;}

                    .brand{font-size:18px;font-family:'Bebas Neue',sans-serif;font-weight:900;letter-spacing:2px;color:#2b2e20;}

                    table{width:100%;border-collapse:collapse;}thead tr{background:#2b2e20;}

                    thead th{color:#C8A84B;padding:8px 10px;font-size:9px;letter-spacing:1.5px;text-transform:uppercase;}

                    tbody td{padding:7px 10px;border-bottom:1px solid #f0e8d0;}

                    tfoot tr{background:#2b2e20;}tfoot td{color:#C8A84B;padding:8px 10px;font-weight:700;}

                    @media print{body{padding:14px;background:#fff;}}</style></head><body>

                    ${window.cabeceraPGSO?window.cabeceraPGSO({tipo:titulos[pagosFiltro],numero:'Semana '+semana,extra:filtrados.length+' mensajeros · $'+Math.round(totalFiltrado).toLocaleString('es-CL')}):''}

                    <table><thead><tr><th>#</th><th>Mensajero</th><th>Envíos</th><th>Pago Bruto</th>

                    ${pagosFiltro==='consumo'?'<th>Consumo</th>':''}

                    ${pagosFiltro==='descSiniestro'?'<th>Siniestro</th>':''}

                    ${pagosFiltro==='extra'?'<th>Extra/Bono</th>':''}

                    <th>Total a Pagar</th><th>Estado</th></tr></thead>

                    <tbody>${filas}</tbody>

                    <tfoot><tr><td></td><td>TOTALES</td><td></td>

                    <td style="text-align:right">$${Math.round(filtrados.reduce((a,p)=>a+p.bruto,0)).toLocaleString('es-CL')}</td>

                    ${pagosFiltro==='consumo'||pagosFiltro==='descSiniestro'||pagosFiltro==='extra'?'<td></td>':''}

                    <td style="text-align:right">$${Math.round(totalFiltrado).toLocaleString('es-CL')}</td>

                    <td></td></tr></tfoot></table>

                    <script>window.onload=()=>{window.print()}<\/script>

                    </body></html>`);win.document.close();},onExcel:()=>{const headers=['#','Mensajero','Envíos','Pago Bruto',...(pagosFiltro==='consumo'?['Consumo Local']:[]),...(pagosFiltro==='descSiniestro'?['Descuento Siniestro']:[]),...(pagosFiltro==='extra'?['Extra/Bono']:[]),'Total a Pagar','Estado'];const rows=filtrados.map((p,i)=>[i+1,p.nombre.replace(/,\s*/g,' '),p.envios,Math.round(p.bruto),...(pagosFiltro==='consumo'?[Math.round(p.consumo||0)]:[]),...(pagosFiltro==='descSiniestro'?[Math.round(p.descSiniestro||0)]:[]),...(pagosFiltro==='extra'?[Math.round(p.extra||0)]:[]),Math.round(p.totalPagar),p.estado]);exportToExcel(titulos[pagosFiltro].replace(/\s/g,'_')+'_'+semana.replace(/\s/g,'_'),[{name:titulos[pagosFiltro].slice(0,31),headers,rows}]);}}),/*#__PURE__*/React.createElement("button",{className:"btn-secondary",onClick:()=>setPagosFiltro(null)},"\u2715 Cerrar"))),/*#__PURE__*/React.createElement("div",{className:"table-wrap",style:{maxHeight:360,overflowY:'auto'}},/*#__PURE__*/React.createElement("table",null,/*#__PURE__*/React.createElement("thead",null,/*#__PURE__*/React.createElement("tr",null,

  /*#__PURE__*/React.createElement("th",{style:{width:36,textAlign:'center'}},"#"),

  /*#__PURE__*/React.createElement("th",null,"Mensajero"),

  /*#__PURE__*/React.createElement("th",{style:{textAlign:'center'}},"Envíos"),

  /*#__PURE__*/React.createElement("th",null,"Pago Calc."),

  /*#__PURE__*/React.createElement("th",{style:{color:'var(--danger)'}},"Consumo"),

  /*#__PURE__*/React.createElement("th",{style:{color:'#C62828'}},"Siniestro"),

  /*#__PURE__*/React.createElement("th",{style:{color:'#2980b9'}},"Extra"),

  /*#__PURE__*/React.createElement("th",{style:{color:'#e67e22'}},"Adelanto"),

  /*#__PURE__*/React.createElement("th",{style:{color:'#c0392b'}},"Préstamo"),

  /*#__PURE__*/React.createElement("th",{style:{color:'#c0392b'}},"Saldo Pend."),

  /*#__PURE__*/React.createElement("th",{style:{fontWeight:700}},"Total a Pagar"),

  /*#__PURE__*/React.createElement("th",null,"Estado"),

  /*#__PURE__*/React.createElement("th",{style:{width:40}},""))),/*#__PURE__*/React.createElement("tbody",null,filtrados.map((p,i)=>/*#__PURE__*/React.createElement(React.Fragment,{key:p.id},

  // Fila principal compacta

  /*#__PURE__*/React.createElement("tr",{style:{background:p.estado==='PAGADO'?'rgba(46,125,79,0.06)':'',cursor:'default',borderBottom:'1px solid var(--border)'}},

    /*#__PURE__*/React.createElement("td",{style:{textAlign:'center',fontFamily:'JetBrains Mono',fontSize:11,color:'var(--text-soft)',background:'var(--cream)',fontWeight:700}},i+1),

    /*#__PURE__*/React.createElement("td",{style:{fontWeight:700,fontSize:13}},p.nombre.replace(/,\s*/g,' ')),

    /*#__PURE__*/React.createElement("td",{className:"mono",style:{textAlign:'center'}},p.envios),

    /*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'var(--success)',fontWeight:600}},"$",Math.round(p.bruto).toLocaleString('es-CL')),

    /*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'var(--danger)',cursor:'pointer'},onClick:()=>setConsumoModal(p),title:'Clic para editar consumo'},

      "$",Math.round(p.consumo||0).toLocaleString('es-CL'),

      /*#__PURE__*/React.createElement('span',{style:{fontSize:9,marginLeft:3,color:'var(--gold)',opacity:0.7}},'✎')

    ),

    /*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'#C62828'},title:(p.descSiniestro||0)>0?'Descontado desde la sección Siniestros para esta semana':'Sin descuentos por siniestro esta semana'},

      "$",Math.round(p.descSiniestro||0).toLocaleString('es-CL')

    ),

    /*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("input",{style:{width:72,padding:'4px 6px',background:'var(--cream)',border:'1px solid var(--border)',borderRadius:6,color:'#2980b9',fontFamily:'JetBrains Mono',fontSize:11,textAlign:'right',outline:'none'},type:"number",value:p.extra,onChange:e=>updatePago(p.id,'extra',e.target.value),onFocus:e=>e.target.select()})),

    /*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'#e67e22'}},

      p.adelanto>0?"$"+Math.round(p.adelanto).toLocaleString('es-CL'):'—'

    ),

    /*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'#c0392b'}},

      p.prestamo>0?"$"+Math.round(p.prestamo).toLocaleString('es-CL'):'—'

    ),

    /*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'#c0392b',fontWeight:600,cursor:'pointer'},

      onClick:()=>setPrestamosModal(p.nombre),

      title:'Ver historial de préstamos'

    },(()=>{

      const key=p.nombre.toUpperCase().trim();

      const s=(prestamosDB[key]?.saldo)||0;

      return s>0?React.createElement('span',{style:{background:'rgba(192,57,43,0.1)',padding:'2px 6px',borderRadius:4}},'$'+Math.round(s).toLocaleString('es-CL')):'—';

    })()),

    /*#__PURE__*/React.createElement("td",{className:"mono",style:{fontWeight:700,color:p.totalPagar>=0?'var(--success)':'var(--danger)',fontSize:13}},"$",Math.round(p.totalPagar).toLocaleString('es-CL')),

    /*#__PURE__*/React.createElement("td",{style:{textAlign:'center'}},

      /*#__PURE__*/React.createElement('button',{

        onClick:()=>marcarEstado(p),

        style:{padding:'4px 10px',borderRadius:6,border:'none',cursor:'pointer',fontSize:11,fontWeight:700,

          background:p.estado==='PAGADO'?'rgba(46,125,79,0.15)':'rgba(200,168,75,0.15)',

          color:p.estado==='PAGADO'?'var(--success)':'var(--gold)'}

      },p.estado==='PAGADO'?'✓ PAGADO':'PENDIENTE')

    ),

    /*#__PURE__*/React.createElement("td",{style:{textAlign:'center'}},

      /*#__PURE__*/React.createElement('button',{

        onClick:()=>setExpandido(prev=>({...prev,[p.id]:!prev[p.id]})),

        style:{width:26,height:26,borderRadius:6,border:'1px solid var(--border)',background:'var(--cream)',cursor:'pointer',fontSize:14,display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto',transition:'transform 0.2s',transform:expandido[p.id]?'rotate(180deg)':'rotate(0deg)'}

      },'▾')

    )

  ),

  // Panel expandible con campos avanzados

  expandido[p.id]&&/*#__PURE__*/React.createElement("tr",{style:{background:'rgba(200,168,75,0.03)',borderBottom:'2px solid rgba(200,168,75,0.15)'}},

    /*#__PURE__*/React.createElement("td",{colSpan:12},

      /*#__PURE__*/React.createElement('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12,padding:'12px 16px'}},

        /*#__PURE__*/React.createElement('div',null,

          /*#__PURE__*/React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',letterSpacing:1,textTransform:'uppercase',display:'block',marginBottom:4}},'Tarifa por envío'),

React.createElement('div',{style:{fontFamily:'JetBrains Mono',fontSize:12,padding:'6px 0'},title:'La tarifa se cambia en Tarifas de Pago'},'$'+Math.round(p.tarifa||0).toLocaleString('es-CL'))

        ),

        /*#__PURE__*/React.createElement('div',null,

          /*#__PURE__*/React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',letterSpacing:1,textTransform:'uppercase',display:'block',marginBottom:4}},'Adelanto ($)'),

          /*#__PURE__*/React.createElement('input',{type:'number',value:p.adelanto,onChange:e=>updatePago(p.id,'adelanto',e.target.value),

            style:{width:'100%',padding:'6px 10px',borderRadius:6,border:'1px solid var(--border)',fontSize:12,background:'#fff',outline:'none',fontFamily:'JetBrains Mono',color:'#e67e22'}})

        ),

        /*#__PURE__*/React.createElement('div',null,

          /*#__PURE__*/React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',letterSpacing:1,textTransform:'uppercase',display:'block',marginBottom:4}},'Descontar préstamo esta semana'),

          /*#__PURE__*/React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:4}},

            /*#__PURE__*/React.createElement('input',{type:'number',value:p.prestamo,onChange:e=>updatePago(p.id,'prestamo',e.target.value),

              style:{width:'100%',padding:'6px 10px',borderRadius:6,border:'1px solid rgba(192,57,43,0.4)',fontSize:12,background:'#fff',outline:'none',fontFamily:'JetBrains Mono',color:'#c0392b'}}),

            (()=>{

              const key=p.nombre.toUpperCase().trim();

              const s=(prestamosDB[key]?.saldo)||0;

              if(s>0)return React.createElement('div',{

                style:{fontSize:10,color:'#c0392b',background:'rgba(192,57,43,0.08)',padding:'3px 7px',borderRadius:4,cursor:'pointer'},

                onClick:()=>setPrestamosModal(p.nombre)

              },'Saldo: $'+Math.round(s).toLocaleString('es-CL')+' — ver historial');

              return React.createElement('div',{

                style:{fontSize:10,color:'#888',cursor:'pointer'},

                onClick:()=>setPrestamosModal(p.nombre)

              },'+ Registrar préstamo nuevo');

            })()

          )

        ),

        /*#__PURE__*/React.createElement('div',null,

          /*#__PURE__*/React.createElement('label',{style:{fontSize:10,color:'var(--text-soft)',letterSpacing:1,textTransform:'uppercase',display:'block',marginBottom:4}},'Observación'),

          /*#__PURE__*/React.createElement('input',{type:'text',value:p.obs||'',placeholder:'Nota interna...',onChange:e=>updatePago(p.id,'obs',e.target.value),

            style:{width:'100%',padding:'6px 10px',borderRadius:6,border:'1px solid var(--border)',fontSize:12,background:'#fff',outline:'none'}})

        ),

        /*#__PURE__*/React.createElement('div',{style:{display:'flex',alignItems:'flex-end'}},

          /*#__PURE__*/React.createElement('button',{

            onClick:()=>exportarComprobante(p),

            style:{width:'100%',padding:'8px',borderRadius:8,border:'1px solid var(--border)',background:'var(--cream)',color:'var(--text-main)',fontSize:11,cursor:'pointer',fontWeight:600}

          },'🧾 Ver Detalle de Pago')

        )

      )

    )

  ))),filtrados.length===0&&/*#__PURE__*/React.createElement("tr",null,/*#__PURE__*/React.createElement("td",{colSpan:13,className:"empty-state"},"Sin resultados"))))));})(),pagos.length===0&&/*#__PURE__*/React.createElement("div",{className:"info-banner"},"\uD83D\uDCE5 Importa el archivo del d\xEDa primero para generar los pagos autom\xE1ticamente."),pagos.length>0&&/*#__PURE__*/React.createElement("div",{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginBottom:10}},/*#__PURE__*/React.createElement("input",{type:'text',placeholder:'🔍 Buscar mensajero...',value:pagosBusqueda,onChange:e=>setPagosBusqueda(e.target.value),style:{flex:'1 1 220px',minWidth:180,padding:'8px 12px',borderRadius:8,border:'1px solid var(--border)',fontSize:12,outline:'none'}}),/*#__PURE__*/React.createElement("button",{className:'btn-futurista btn-f-ghost',onClick:()=>setPagosOrden(pagosOrden==='asc'?'desc':pagosOrden==='desc'?null:'asc'),title:'Ordenar alfab\xE9ticamente por mensajero'},pagosOrden==='asc'?'⬇ A-Z':pagosOrden==='desc'?'⬆ Z-A':'↕ Ordenar A-Z'),/*#__PURE__*/React.createElement("div",{style:{display:'flex',border:'1px solid var(--border)',borderRadius:8,overflow:'hidden'}},React.createElement("button",{onClick:()=>setPagosVista('tabla'),style:{padding:'7px 12px',border:'none',cursor:'pointer',fontSize:11,fontWeight:700,background:pagosVista==='tabla'?'rgba(200,168,75,0.15)':'transparent',color:pagosVista==='tabla'?'var(--gold)':'var(--text-soft)'}},'☰ Tabla'),React.createElement("button",{onClick:()=>setPagosVista('tarjetas'),style:{padding:'7px 12px',border:'none',cursor:'pointer',fontSize:11,fontWeight:700,background:pagosVista==='tarjetas'?'rgba(200,168,75,0.15)':'transparent',color:pagosVista==='tarjetas'?'var(--gold)':'var(--text-soft)'}},'🪪 Tarjetas')),pagosBusqueda&&/*#__PURE__*/React.createElement("button",{className:'btn-secondary',onClick:()=>setPagosBusqueda('')},'✕ Limpiar'),(pagosBusqueda||pagosOrden)&&/*#__PURE__*/React.createElement("span",{style:{fontSize:11,color:'var(--text-soft)'}},pagosMostrados.length," de ",pagos.filter(mensajeroActivo).length," mensajeros")),vistaPreviaSinCriterio&&/*#__PURE__*/React.createElement("div",{style:{background:'rgba(176,48,48,0.08)',border:'1px solid var(--danger)',borderRadius:8,padding:'8px 14px',marginBottom:10,fontSize:12,fontWeight:700,color:'var(--danger)',display:'flex',alignItems:'center',gap:8}},"👁️ VISTA PREVIA: se están mostrando los montos SIN el bono/descuento por efectividad -- esto es solo para comparar, no cambia ni guarda nada. Clic en \"Viendo: SIN Efectividad\" para volver a los montos reales."),/*#__PURE__*/pagosVista==='tabla'?React.createElement("div",{className:"table-wrap"},/*#__PURE__*/React.createElement("table",null,/*#__PURE__*/React.createElement("thead",null,/*#__PURE__*/React.createElement("tr",null,React.createElement("th",{style:{width:36,textAlign:"center"}},"#"),React.createElement("th",null,"Mensajero"),React.createElement("th",{style:{textAlign:"center"}},"Envíos"),React.createElement("th",{style:{textAlign:"center"}},"Tarifa"),React.createElement("th",null,"Pago Calc."),React.createElement("th",{style:{color:"#2980b9"},title:"Extra por piezas de periferia (ver Tarifas de Pago)"},"Periferia"),React.createElement("th",{style:{color:"var(--danger)"}},"Consumo"),React.createElement("th",{style:{color:"#C62828"}},"Siniestro"),React.createElement("th",{style:{color:"#2980b9"}},"Extra"),React.createElement("th",{style:{color:"#7a6ba8",textAlign:"center"}},"Efectividad"),React.createElement("th",{style:{color:"#7a6ba8"}},"Bono Efect."),React.createElement("th",{style:{color:"#b03030"}},"Desc. Efect."),React.createElement("th",{style:{color:"#e67e22"},title:"Cuánto se descuenta ESTA semana de la deuda del mensajero (adelantos, préstamos, siniestros). Se acuerda en cada pago."},"Desc. Deuda"),React.createElement("th",{style:{color:"#c0392b"},title:"Deuda total del mensajero y lo que queda después del descuento de esta semana"},"Saldo Deuda"),React.createElement("th",{style:{fontWeight:700}},"Total a Pagar"),React.createElement("th",null,"Estado"),React.createElement("th",null,"Nota"),React.createElement("th",{style:{width:60}},"Acc."))),/*#__PURE__*/React.createElement("tbody",null,pagosMostrados.map((p,i)=>((m)=>/*#__PURE__*/React.createElement("tr",{key:p.id,style:{background:p.estado==='PAGADO'?'rgba(46,125,79,0.04)':''}},/*#__PURE__*/React.createElement("td",{style:{textAlign:'center',fontFamily:'JetBrains Mono',fontSize:11,color:'var(--text-soft)',background:'var(--cream)',fontWeight:700}},i+1),/*#__PURE__*/React.createElement("td",{style:{fontWeight:700,whiteSpace:'nowrap'}},p.nombre.replace(/,\s*/g,' ')),/*#__PURE__*/React.createElement("td",{className:"mono",style:{textAlign:'center'}},p.envios),React.createElement("td",{className:"mono",style:{textAlign:"center"},title:"La tarifa se cambia en Tarifas de Pago"},"$",Math.round(p.tarifa||0).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'var(--success)',fontWeight:600}},"$",Math.round(p.bruto-(p.extraPeriferia||0)).toLocaleString('es-CL')),React.createElement("td",{className:"mono",style:{color:(p.extraPeriferia||0)>0?'#2980b9':'var(--text-soft)',fontWeight:600},title:textoPeriferia(p)},"$",Math.round(p.extraPeriferia||0).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'var(--danger)',cursor:'pointer',fontWeight:600},onClick:()=>setConsumoModal(p),title:'Clic para registrar consumo'},"$",Math.round(p.consumo||0).toLocaleString('es-CL'),/*#__PURE__*/React.createElement('span',{style:{fontSize:9,marginLeft:3,color:'var(--gold)',opacity:0.7}},'✎')),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'#C62828',fontWeight:600},title:(p.descSiniestro||0)>0?'Descontado desde la sección Siniestros para esta semana':'Sin descuentos por siniestro esta semana'},"$",Math.round(p.descSiniestro||0).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("input",{style:{width:72,padding:'4px 6px',background:'var(--cream)',border:'1px solid var(--border)',borderRadius:6,color:'var(--success)',fontFamily:'JetBrains Mono',fontSize:11,textAlign:'right',outline:'none'},type:"number",value:p.extra,onChange:e=>updatePago(p.id,'extra',e.target.value),onFocus:e=>e.target.select()})),/*#__PURE__*/React.createElement("td",{className:"mono",style:{textAlign:'center',color:p.efectividad==null?'var(--text-soft)':(p.efectividad>=0.95?'var(--success)':'var(--danger)'),fontWeight:600},title:p.asignados?p.envios+' entregados de '+p.asignados+' asignados':'Sin datos de asignados (requiere "Calcular Envíos Semana" con el bono activo)'},p.efectividad!=null?(p.efectividad*100).toFixed(1)+'%':'—'),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:(m.bono||0)>0?'#7a6ba8':'var(--text-soft)',fontWeight:600},title:'Bono automático por efectividad (ver botón \uD83C\uDFAF Criterio Efectividad)'},"$",Math.round(m.bono||0).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:(m.desc||0)>0?'var(--danger)':'var(--text-soft)',fontWeight:600},title:'Descuento automático por incumplir efectividad (ver botón \uD83C\uDFAF Criterio Efectividad)'},"$",Math.round(m.desc||0).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("input",{style:{width:72,padding:'4px 6px',background:'var(--cream)',border:'1px solid rgba(176,48,48,0.3)',borderRadius:6,color:'var(--danger)',fontFamily:'JetBrains Mono',fontSize:11,textAlign:'right',outline:'none'},type:"number",value:p.adelanto,onChange:e=>updatePago(p.id,'adelanto',e.target.value),onFocus:e=>e.target.select()})),React.createElement("td",{className:"mono",style:{color:"#c0392b",fontWeight:600,whiteSpace:"nowrap"}},celdaSaldoDeuda(p)),/*#__PURE__*/React.createElement("td",{style:{fontFamily:'JetBrains Mono',fontWeight:700,fontSize:12,color:m.total>=0?'var(--success)':'var(--danger)',whiteSpace:'nowrap'}},"$",Math.round(m.total).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("select",{value:p.estado,onChange:e=>marcarEstado(p,e.target.value),style:{padding:'4px 8px',borderRadius:6,border:'1px solid var(--border)',background:p.estado==='PAGADO'?'rgba(46,125,79,0.1)':'rgba(176,48,48,0.06)',color:p.estado==='PAGADO'?'var(--success)':'var(--danger)',fontWeight:700,fontSize:11,cursor:'pointer',outline:'none'}},/*#__PURE__*/React.createElement("option",{value:"PENDIENTE"},"PENDIENTE"),/*#__PURE__*/React.createElement("option",{value:"PAGADO"},"PAGADO"))),/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("input",{style:{width:100,padding:'4px 6px',background:'var(--cream)',border:'1px solid var(--border)',borderRadius:6,color:'var(--text)',fontSize:11,outline:'none'},placeholder:"Nota...",value:p.obs,onChange:e=>updatePago(p.id,'obs',e.target.value)})),/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("button",{className:"action-btn btn-edit",onClick:()=>exportarComprobante(p),title:"Ver detalle de pago"},"\uD83D\uDCC4"))))(montoPago(p))),/*#__PURE__*/React.createElement("tr",{className:"totales-row"},/*#__PURE__*/React.createElement("td",null),/*#__PURE__*/React.createElement("td",{style:{fontFamily:'Bebas Neue',fontSize:13,letterSpacing:1}},"TOTALES"),/*#__PURE__*/React.createElement("td",{className:"mono",style:{textAlign:'center',fontWeight:700}},totales.envios.toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",null),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'var(--success)',fontWeight:700}},"$",Math.round(totales.bruto-totPeriferia).toLocaleString('es-CL')),React.createElement("td",{className:"mono",style:{color:'#2980b9',fontWeight:700}},"$",Math.round(totPeriferia).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'var(--danger)'}},"$",Math.round(totales.consumo).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'#C62828'}},"$",Math.round(totales.descSiniestro||0).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'var(--success)'}},"$",Math.round(totales.extra).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",null),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'#7a6ba8',fontWeight:700}},"$",Math.round(totales.bonoEfectividad||0).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'var(--danger)',fontWeight:700}},"$",Math.round(totales.descuentoEfectividad||0).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'var(--danger)'}},"$",Math.round(totales.adelanto).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",null),/*#__PURE__*/React.createElement("td",{className:"mono",style:{color:'var(--success)',fontWeight:700,fontSize:13}},"$",Math.round(totales.total).toLocaleString('es-CL')),/*#__PURE__*/React.createElement("td",null),/*#__PURE__*/React.createElement("td",null),/*#__PURE__*/React.createElement("td",{style:{color:'var(--text-soft)',fontSize:12}},totales.pagados," pag. / ",totales.pendientes," pend."))))):React.createElement(PagosTarjetas,{pagos:pagosMostrados,montoPago:montoPago,updatePago:updatePago,marcarEstado:marcarEstado,setConsumoModal:setConsumoModal,setPrestamosModal:setPrestamosModal,exportarComprobante:exportarComprobante,prestamosDB:prestamosDB,setPenalizacionModal:setPenalizacionModal,excluirDescuentoEfectividad:excluirDescuentoEfectividad,esAdmin:esAdmin,eliminarPenalizacion:eliminarPenalizacion,saldoDeudaDe:saldoDeudaDe,textoPeriferia:textoPeriferia,setAdelantosModal:setAdelantosModal})),

  (pagosTab==='semanal'&&(pp.pagos!==false||pp.retiros!==false||pp.consumo!==false||pp.siniestros!==false))&&React.createElement("div",{className:"pm-tab-semanal"},React.createElement(PagoSemanalLazy,{toast:toast,vista:vistaSem,puedeProductos:pp.productos!==false,verProductos:verProductos,onProductos:function(){setVerProductos(function(x){return !x;});},puedePagos:pp.pagos!==false,puedeRetiros:pp.retiros!==false,puedeConsumo:pp.consumo!==false,puedeSiniestros:pp.siniestros!==false,onVista:function(v){setVistaSem(v);},mensajeros:mensajeros,clientes:clientes,esAdmin:esAdmin,esSuperAdmin:_ref18.esSuperAdmin})),esSuperAdminPagos&&React.createElement("div",{className:"pm-tab-soporte"},pagosTab==='soporte'?React.createElement(SoporteFirmasTab,{mensajeros:mensajeros,toast:toast}):null),pp.tarifas&&React.createElement("div",{className:"pm-tab-tarifas"},React.createElement(TarifasPagoTab,{mensajeros:mensajeros,toast:toast,onGuardado:function(){if(fechaInicio&&fechaFin)setTimeout(calcularEnviosSemana,800);}})),pp.historial&&/*#__PURE__*/React.createElement("div",{className:"pm-tab-historial",style:{display:pagosTab==='historial'?'block':'none',padding:'0 20px 20px'}},/*#__PURE__*/React.createElement(HistorialCierres,{db:db})),pp.cobros&&/*#__PURE__*/React.createElement("div",{className:"pm-tab-cobros"},/*#__PURE__*/React.createElement(CobrosConCalendario,{clientes:clientes,toast:toast,usuario:_ref18.usuario,esSuperAdmin:esSuperAdminPagos})),pp.adelantos&&/*#__PURE__*/React.createElement("div",{className:"pm-tab-adelantos"},/*#__PURE__*/React.createElement(AdelantosTab,{mensajeros:mensajeros,adelantosDB:adelantosDB,toast:toast,registrarAdelanto:registrarAdelanto,ajustarSaldoAdelanto:ajustarSaldoAdelanto,onVerHistorial:setAdelantosModal})),pp.retiros&&/*#__PURE__*/React.createElement("div",{className:"pm-tab-retiros"},

  /*#__PURE__*/React.createElement(PlanillaRetiros,{clientes:clientes,mensajeros:mensajeros,retirosDB:retirosDB,setRetirosDB:setRetirosDB,retiroFecha:retiroFecha,setRetiroFecha:setRetiroFecha,toast:toast})

),

  pp.productos&&/*#__PURE__*/React.createElement("div",{className:"pm-tab-productos"},/*#__PURE__*/React.createElement("div",{className:"section-head"},/*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:14,letterSpacing:1.5,color:'var(--dark)'}},"Productos en Venta"),/*#__PURE__*/React.createElement("button",{className:"btn-add",onClick:function(){var nid=Math.max.apply(null,[0].concat(productosLocal.map(function(p){return p.id;}))).valueOf()+1;setProductosLocal(function(prev){return prev.concat([{id:nid,nombre:'',precio:0,activo:true}]);});}},"+ Agregar")),/*#__PURE__*/React.createElement("div",{className:"table-wrap"},/*#__PURE__*/React.createElement("table",null,/*#__PURE__*/React.createElement("thead",null,/*#__PURE__*/React.createElement("tr",null,/*#__PURE__*/React.createElement("th",null,"Producto"),/*#__PURE__*/React.createElement("th",{style:{width:160}},"Precio ($)"),/*#__PURE__*/React.createElement("th",{style:{width:80,textAlign:"center"}},"Activo"),/*#__PURE__*/React.createElement("th",{style:{width:50}}))),/*#__PURE__*/React.createElement("tbody",null,productosLocal.map(function(p,i){return/*#__PURE__*/React.createElement("tr",{key:p.id,style:{background:i%2===0?"#fff":"var(--cream)"}},/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("input",{className:"form-input",value:p.nombre,placeholder:"Ej: Almuerzo",onChange:function(e){var v=e.target.value;setProductosLocal(function(prev){return prev.map(function(x){return x.id===p.id?Object.assign({},x,{nombre:v}):x;});});},style:{margin:0}})),/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("input",{className:"form-input",type:"number",value:p.precio,onChange:function(e){var v=parseInt(e.target.value)||0;setProductosLocal(function(prev){return prev.map(function(x){return x.id===p.id?Object.assign({},x,{precio:v}):x;});});},style:{margin:0}})),/*#__PURE__*/React.createElement("td",{style:{textAlign:"center"}},/*#__PURE__*/React.createElement("span",{style:{color:p.activo!==false?"var(--success)":"var(--text-soft)",fontWeight:700}},p.activo!==false?"✓":"○")),/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("button",{onClick:function(){var pid=p.id;setProductosLocal(function(prev){return prev.filter(function(x){return x.id!==pid;});});},style:{padding:"4px 8px",borderRadius:6,border:"none",background:"rgba(176,48,48,0.1)",color:"#b03030",cursor:"pointer",fontSize:12}},"x")));}))))),(pp.consumo!==false)&&/*#__PURE__*/React.createElement("div",{className:"pm-tab-consumo",style:{padding:'0 20px 20px'}},/*#__PURE__*/React.createElement(ConsumoDiario,{mensajeros:mensajeros,pagos:pagos,productosLocal:productosLocal,semana:semana,toast:toast,onConsumoGuardado:function(){sincronizarConsumoDesdeDB(semana);},onAbrirDetalle:function(m){
  var nombreNorm=(m.nombre||'').toUpperCase().replace(/,\s*/g,' ').replace(/\s+/g,' ').trim();
  var pago=pagos.find(function(p){return p.nombre.toUpperCase().replace(/,\s*/g,' ').replace(/\s+/g,' ').trim()===nombreNorm;});
  if(pago)setConsumoModal(pago);else toast&&toast('⚠ Aún no aparece en la tabla de Pagos de esta semana.');
}})),consumoModal&&React.createElement(ConsumoModal,{p:consumoModal,semana:semana,productosLocal:productosLocal,toast:toast,onClose:()=>setConsumoModal(null),onTotalChange:function(total){updatePago(consumoModal.id,'consumo',total);}}),penalizacionModal&&React.createElement(PenalizacionModal,{p:penalizacionModal,toast:toast,onClose:()=>setPenalizacionModal(null),onAplicar:function(item){aplicarPenalizacion(penalizacionModal.id,item);},onEliminar:function(itemId){eliminarPenalizacion(penalizacionModal.id,itemId);}}),criterioModalAbierto&&React.createElement(CriterioEfectividadModal,{criterio:criterioEf,onGuardar:setCriterioEf,onClose:()=>setCriterioModalAbierto(false)}),prestamosModal&&React.createElement(HistorialSaldoModal,{tabla:'prestamos_mensajeros',titulo:'Historial de Préstamo',campoMonto:'monto_prestado',mensajero:prestamosModal,onClose:()=>setPrestamosModal(null)}),adelantosModal&&React.createElement(HistorialSaldoModal,{tabla:'adelantos_mensajeros',titulo:'Cuenta de Deuda',campoMonto:'monto_adelanto',mensajero:adelantosModal,onClose:()=>setAdelantosModal(null)})));}

window.PagosMensajeros = PagosMensajeros;

})();
