(function(){
var useEffect=React.useEffect, useMemo=React.useMemo, useRef=React.useRef, useState=React.useState;
// Regla "manual vs Flex" (ver uso en onExcel y en resumenCuadreCierre más abajo): un código que
// empieza con "PGSO" fue generado por el sistema porque el envío se ingresó sin código propio --
// eso es lo que en la operación se llama "manual". Cualquier otro código (numérico, ML, etc.) es
// Flex. Se saca a nivel de módulo (antes vivía solo dentro de onExcel) para que el nuevo panel en
// pantalla "Cuadre de Cierre" y el Excel exportado usen EXACTAMENTE la misma función y nunca puedan
// quedar desincronizados.
var esManualPorCodigo=function(cod){return/^PGSO/i.test(cod||'');};
// NUEVO 2026-10-01: clasificación de "tipo" de envío para cobro (Colina/Padre Hurtado/10kg/18kg/
// normal) y los grupos facturable/no facturable -- duplicados TEXTUALMENTE desde
// modules/pagos-mensajeros.js (getTipoEnvioCobro / ESTADOS_FACTURABLE_RESUMEN), que a su vez los
// duplica de generarReciboCobro en index.html -- mismo patrón que ya usa el proyecto (ver
// comentario en pagos-mensajeros.js) para que el monto estimado del nuevo "Cuadre de Cierre" de
// abajo NUNCA quede desalineado del que muestra "Cobros a Clientes" ni del Recibo de Cobro
// oficial. Si alguna vez se ajusta la regla en esos archivos, hay que replicar el cambio acá.
var getTipoEnvioCobroGE=function(e){
  var kg=parseFloat(e.peso)||0;
  var com=(e.comuna||'').toUpperCase();
  if(com.includes('COLINA'))return'colina';
  if(com.includes('PADRE HURTADO')||com.includes('HURTADO'))return'ph';
  if(kg>18)return'18kg';
  if(kg>10)return'10kg';
  return'normal';
};
var ESTADOS_FACTURABLE_GE=['entregado','en_ruta','en_bodega','reprogramado','siniestro','en_bodega_fecha'];
// Fix 2026-10-02: reset de las propiedades que el <thead th> global (fondo oscuro degradado,
// texto dorado con text-shadow, mayúsculas, Bebas Neue) le impone a CUALQUIER tabla de la app.
// La tabla chica y clara de "Cuadre vs. Cliente" lo heredaba sin querer y el texto (sobre todo
// el azul de "CLIENTE DICE") quedaba ilegible encima del fondo oscuro. Se aplica a cada <th> de
// esa tabla (el <tr> no alcanza a tapar el fondo si el <th> queda transparente encima).
var THEAD_RESET={background:'transparent',color:'var(--text)',textShadow:'none',textTransform:'none',letterSpacing:'normal',fontFamily:'inherit',fontSize:'inherit',fontWeight:700};
// 09-11-2026: aviso cuando la fecha impresa en la etiqueta Flex es de otro día que la recepción.
// Solo informativo: la fecha de recepción no cambia.
// 30-12-2026: Reprogramado F/H es 'reprogramado' con la marca reprog_fh (ver estadoVista en index.html).
function estE(e){var v=e._estadoEfectivo||e.estado;return v==='reprogramado'&&e.reprog_fh?'reprogramado_fh':v;}
function estV(e){return e.estado==='reprogramado'&&e.reprog_fh?'reprogramado_fh':e.estado;}
function estH(h){return h.estado==='reprogramado'&&h.fh?'reprogramado_fh':h.estado;}
function listaDe(m,f){return m[f==='reprogramado_fh'?'reprogramado':f]||[];}
function esFH(e){return !!e.reprog_fh&&e.estado==='reprogramado';}
function chipFechaEtiqueta(e){
  var fe=e&&e.fecha_etiqueta;if(!fe||!e.fecha||fe===e.fecha)return null;
  var fut=fe>e.fecha,d=fe.slice(8,10)+'-'+fe.slice(5,7);
  return React.createElement('span',{title:'La etiqueta trae fecha '+d+' y se recibió el '+e.fecha.slice(8,10)+'-'+e.fecha.slice(5,7)+(fut?': es para un día posterior.':': la etiqueta es de un día anterior.'),
    style:{marginLeft:6,fontSize:9,padding:'1px 6px',borderRadius:4,fontWeight:800,letterSpacing:0.4,whiteSpace:'nowrap',background:fut?'rgba(240,185,74,.22)':'rgba(120,110,80,.14)',color:fut?'#8a5a00':'#5a5240',border:'1px solid '+(fut?'rgba(240,185,74,.7)':'rgba(120,110,80,.35)')}},'ETIQUETA '+d);
}
var AdminEditarEnvio=window.__app.AdminEditarEnvio, abrirVentanaEtiquetas=window.__app.abrirVentanaEtiquetas, COMUNAS_CHILE=window.__app.COMUNAS_CHILE, ESTADOS_ENVIO=window.__app.ESTADOS_ENVIO, EnvioDetalleCard=window.__app.EnvioDetalleCard, EtiquetaPreview=window.__app.EtiquetaPreview, ExportBtn=window.__app.ExportBtn, FotosEntregaConRecarga=window.__app.FotosEntregaConRecarga, Modal=window.__app.Modal, matchComuna=window.__app.matchComuna, esComunaValida=window.__app.esComunaValida, confirmarCodigo=window.__app.confirmarCodigo, crearEntradaHistorial=window.__app.crearEntradaHistorial, db=window.__app.db, diasDesdeFecha=window.__app.diasDesdeFecha, esEnvioAtrasado=window.__app.esEnvioAtrasado, UMBRAL_ATRASO_DIAS=window.__app.UMBRAL_ATRASO_DIAS, calcularBaseTardio=window.__app.calcularBaseTardio, esEnvioTardio=window.__app.esEnvioTardio, horasTardanza=window.__app.horasTardanza, UMBRAL_TARDIO_HORAS=window.__app.UMBRAL_TARDIO_HORAS, estadoBadge=window.__app.estadoBadge, estadoInfo=window.__app.estadoInfo, exportToExcel=window.__app.exportToExcel, fechaHoyCL=window.__app.fechaHoyCL, imprimirFotoEtiqueta=window.__app.imprimirFotoEtiqueta, lsLoad=window.__app.lsLoad, lsSave=window.__app.lsSave, normalizarNombre=window.__app.normalizarNombre, perfil=window.__app.perfil, playSound=window.__app.playSound, subirFotoStorage=window.__app.subirFotoStorage, sbRegistrarHistorial=window.__app.sbRegistrarHistorial, sbRegistrarHistorialLote=window.__app.sbRegistrarHistorialLote, fetchPaginadoParalelo=window.__app.fetchPaginadoParalelo, fetchPorDiasParalelo=window.__app.fetchPorDiasParalelo, fetchEntregadosPorFechaReal=window.__app.fetchEntregadosPorFechaReal, fetchPorFechaRealDeEstado=window.__app.fetchPorFechaRealDeEstado, intervaloVisible=window.__app.intervaloVisible, marcasCambiosEnvios=window.__app.marcasCambiosEnvios, traerEnviosCambiados=window.__app.traerEnviosCambiados, traerHistorialNuevo=window.__app.traerHistorialNuevo, calcularEstadoEfectivo=window.__app.calcularEstadoEfectivo, limiteDiaChileUTC=window.__app.limiteDiaChileUTC;

// Corrección de estados finales (2026-10-20): solo usuarios con el permiso individual
// "puede_corregir_estados" (Fernando y Yohana; lo asigna solo el Super Admin). Pide un motivo
// obligatorio y pasa por la función corregir_estado() de la base, que valida el permiso, deja
// el motivo en el historial y en la tabla correcciones_estado.
function _escHtml(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function pedirMotivoCorreccion(texto){return new Promise(function(res){
  var ov=document.createElement('div');
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px';
  ov.innerHTML='<div style="background:#fff;color:#1a1d13;border-radius:12px;max-width:460px;width:100%;padding:20px;font-family:DM Sans,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.3)">'+
    '<div style="font-weight:700;font-size:17px;margin-bottom:6px">Corrección de estado</div>'+
    '<div style="font-size:13px;color:#555;margin-bottom:12px;line-height:1.45">'+_escHtml(texto)+'<br>Queda registrada con tu nombre, la hora y el motivo.</div>'+
    '<textarea rows="3" style="width:100%;box-sizing:border-box;border:1px solid #ccc;border-radius:8px;padding:8px;font-family:inherit;font-size:14px" placeholder="Motivo de la corrección (obligatorio)"></textarea>'+
    '<div data-err style="color:#b03030;font-size:12px;min-height:16px;margin-top:4px"></div>'+
    '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px">'+
    '<button data-a="c" type="button" style="padding:9px 16px;border-radius:8px;border:1px solid #ccc;background:#fff;cursor:pointer;font-weight:600">Cancelar</button>'+
    '<button data-a="o" type="button" style="padding:9px 16px;border-radius:8px;border:0;background:#C8A84B;color:#1a1d13;cursor:pointer;font-weight:700">Corregir</button></div></div>';
  document.body.appendChild(ov);
  var ta=ov.querySelector('textarea'),err=ov.querySelector('[data-err]');setTimeout(function(){ta.focus();},30);
  function cerrar(v){if(ov.parentNode)ov.parentNode.removeChild(ov);res(v);}
  ov.querySelector('[data-a="c"]').onclick=function(){cerrar(null);};
  ov.querySelector('[data-a="o"]').onclick=function(){var m=ta.value.trim();if(m.length<5){err.textContent='Escribe el motivo (mínimo 5 caracteres).';ta.focus();return;}cerrar(m);};
});}
function GestionEnvios(_ref26){var _detalleEnvio$mensaje;let mensajeros=_ref26.mensajeros,clientes=_ref26.clientes,toast=_ref26.toast,esSuperAdmin=_ref26.esSuperAdmin,esAdmin=_ref26.esAdmin,usuario=_ref26.usuario,codigoInicial=_ref26.codigoInicial,onCodigoInicialConsumido=_ref26.onCodigoInicialConsumido;
// 23-12-2026: soloFicha = {codigo, posicion, onAnterior, onSiguiente, onClose, onCambio}. Muestra SOLO la ficha del envío, con
// las mismas reglas y botones de Gestión de Envíos, para gestionar desde otras pantallas (ej. "Ver" en el
// Centro de control). En este modo no se descarga ni se guarda la lista general.
const soloFicha=_ref26.soloFicha||null;
const _useState60=useState(()=>soloFicha?[]:lsLoad('gestion_envios',[])),envios=_useState60[0],setEnvios=_useState60[1];const _useState61=useState('lista'),subTab=_useState61[0],setSubTab=_useState61[1];const _useState62=useState(''),search=_useState62[0],setSearch=_useState62[1];const _useState63=useState('todos'),filtroEst=_useState63[0],setFiltroEst=_useState63[1];const _useState64=useState('todos'),filtroCli=_useState64[0],setFiltroCli=_useState64[1];const _useState65=useState('todos'),filtroMen=_useState65[0],setFiltroMen=_useState65[1];const _useState65b=useState('todos'),filtroFuente=_useState65b[0],setFiltroFuente=_useState65b[1];
// FIX 2026-10-03: antes esto era un selector de 3 botones ("VISTA:" -- 'cierre'/'actual'/'fusion')
// que el admin podía cambiar a mano. Luis reportó que el selector lo confundía ("estos filtros me
// vuelven un desastre") y que en Gestión de Envíos solo debería existir UNA vista -- y en los
// hechos solo usaba 'fusion' (pedida el 22-09-2026 para ver "recibido" y "resuelto" a la vez sin
// cambiar de botón). Las otras dos ya no aportaban nada que 'fusion' no mostrara: 'cierre' usa
// SIEMPRE el criterio "resuelto" (fecha real del último movimiento) para Entregado/Retorno, que es
// el único que importa para pagar mensajeros y cobrar clientes -- y 'fusion' hace EXACTAMENTE lo
// mismo para esos dos estados, mostrando además el número "recibido" al lado sin costo extra.
// 'actual' (estado en vivo) era solo para seguimiento operativo, nunca para pagar/cobrar. Por eso
// ahora 'vistaEstado' queda fijo en 'fusion' (sin botones, sin localStorage) -- el resto del
// archivo sigue intacto porque toda la lógica de abajo ya sabía tratar 'fusion' como el modo
// correcto para pagar/cobrar.
const vistaEstado='fusion';
// NUEVO 2026-09-22 (vista 'fusion', "Recibido + Resuelto"): las tarjetas siempre muestran los dos
// números a la vez (recibido y resuelto). Para la TABLA/export de abajo, en vez de pedirle a Luis
// que elija manualmente entre los dos criterios (eso fue lo primero que se probó, pero generaba
// confusión: Retorno daba 16 con un criterio y 25 con el otro, y Luis SIEMPRE necesita el 25 --
// ver hilo "no entiendes o que?"), el sistema decide solo, por estado, igual que 'cierre':
// -- 'Todos' y el resto de los estados (Reprogramado, Cancelado, Siniestro, En Bodega, En Ruta)
//    usan "recibido" (despachado en el rango) -- coincide con el pivot de Luis por Fecha Recepción
//    y con el badge "recibidos en el período".
// -- Entregado y Retorno SIEMPRE usan "resuelto" (fecha REAL del evento, sin importar cuándo se
//    despachó) -- igual que en 'cierre', y como establecen los fixes históricos "Retorno usa
//    fecha real de gestion, no fecha de despacho" / Entregado con fecha real de entrega. Un envío
//    despachado el 29-08 pero retornado el 05-09 (dentro del rango elegido) cuenta como retorno de
//    este período -- coincide con el badge "retorno resuelto en el período", que nunca cambia.
// La vista 'actual' (estado en vivo) no se toca -- sigue exactamente igual que antes.
const usaRecibido=vistaEstado==='actual'||(vistaEstado==='fusion'&&filtroEst!=='entregado'&&filtroEst!=='retorno');
// Antes "⚠ Atrasados" era un simple interruptor on/off que solo miraba envíos 'en_ruta' con
// UMBRAL_ATRASO_DIAS+ días sin entregar. Luis pidió que también se puedan ver ahí los envíos que
// llevan 2 o más veces en estado Reprogramado (sin importar hace cuántos días fue la última
// reagenda) -- así que ahora es un desplegable de 3 modos: 'combinado' (junta ambos grupos,
// modo por defecto), 'atrasados' (solo el criterio de siempre) y 'reprogramados' (solo los
// reprogramados 2+ veces). 'off' apaga el filtro y muestra todo, como antes al hacer clic de
// nuevo en el botón.
const _useFiltroAtrasoModo=useState('off'),filtroAtrasoModo=_useFiltroAtrasoModo[0],setFiltroAtrasoModo=_useFiltroAtrasoModo[1];
const _useAtrasoDropdown=useState(false),atrasoDropdownOpen=_useAtrasoDropdown[0],setAtrasoDropdownOpen=_useAtrasoDropdown[1];
// Modal de detalle completo: se abre al hacer clic en el botón "⚠ Atrasados" (no en la flechita
// ▾, que sigue abriendo el desplegable de modo). Muestra cada pieza no entregada con toda su
// información (estilo Consulta Express) y el motivo real de la reagenda/atraso, con un botón
// para exportar el mismo informe en Word y HTML.
const _useFEtq=useState(false),filtroEtq=_useFEtq[0],setFiltroEtq=_useFEtq[1];
const esEtqOtroDia=e=>!!(e&&e.fecha_etiqueta&&e.fecha&&String(e.fecha_etiqueta).slice(0,10)!==String(e.fecha).slice(0,10));
const _useAtrasadosDetalle=useState(false),atrasadosDetalleOpen=_useAtrasadosDetalle[0],setAtrasadosDetalleOpen=_useAtrasadosDetalle[1];
const atrasoDropdownRef=useRef();
useEffect(function(){
  function handler(e){if(atrasoDropdownRef.current&&!atrasoDropdownRef.current.contains(e.target))setAtrasoDropdownOpen(false);}
  document.addEventListener('mousedown',handler);
  return function(){document.removeEventListener('mousedown',handler);};
},[]);
// Motivos de reagenda cargados por el admin (tabla 'configuracion', clave 'motivos_reprogramacion')
// -- se usan tanto en el modal de administración de motivos (más abajo) como para mostrar el
// motivo real (en vez de la nota cruda) al exportar el HTML por cliente.
const _useMotivosAdmin=useState([]),motivosAdmin=_useMotivosAdmin[0],setMotivosAdmin=_useMotivosAdmin[1];
const _useMotivosModal=useState(false),motivosModalOpen=_useMotivosModal[0],setMotivosModalOpen=_useMotivosModal[1];
useEffect(function(){
  if(soloFicha)return;
  (async function(){
    try{
      const{data}=await db.from('configuracion').select('valor').eq('clave','motivos_reprogramacion').maybeSingle();
      if(data&&Array.isArray(data.valor))setMotivosAdmin(data.valor);
    }catch(e){}
  })();
},[]);
const _motivosCargados=useRef(false);
useEffect(function(){if(motivosAdmin.length>0)_motivosCargados.current=true;},[motivosAdmin]);
useEffect(function(){
  if(!_motivosCargados.current&&motivosAdmin.length===0)return;
  const t=setTimeout(function(){
    db.from('configuracion').upsert({clave:'motivos_reprogramacion',valor:motivosAdmin,updated_at:new Date().toISOString()},{onConflict:'clave'}).then(function(r){if(r&&r.error)console.warn('Motivos reagenda: error guardando:',r.error.message);});
  },800);
  return function(){clearTimeout(t);};
},[motivosAdmin]);
// Tasa de Gestión (Fase 1 - fundación): interruptor on/off para pedirle foto+GPS al mensajero
// al Reprogramar/Cancelar (tabla 'configuracion', clave 'gestion_verificada_geo'). Luis pidió
// explícitamente que se pueda apagar para emergencias -- así el mensajero nunca queda bloqueado
// si hace falta despachar rápido y sin complicaciones. Por ahora esto SOLO guarda la evidencia
// (ver EnvioAccion en la app del mensajero); todavía no se muestra ninguna métrica con esto.
const _useGestionGeoCfg=useState({activo:false,radio_metros:150,estados:['reprogramado']}),gestionGeoCfg=_useGestionGeoCfg[0],setGestionGeoCfg=_useGestionGeoCfg[1];
const _useGestionGeoModal=useState(false),gestionGeoModalOpen=_useGestionGeoModal[0],setGestionGeoModalOpen=_useGestionGeoModal[1];
// NUEVO 05-10-2026: bitácora de acciones masivas (ver registrarAccionMasiva más abajo).
const _useBitacoraOpen=useState(false),bitacoraOpen=_useBitacoraOpen[0],setBitacoraOpen=_useBitacoraOpen[1];
const _useBitacoraRows=useState(null),bitacoraRows=_useBitacoraRows[0],setBitacoraRows=_useBitacoraRows[1];
const _gestionGeoCargado=useRef(false);
useEffect(function(){
  if(soloFicha)return;
  (async function(){
    try{
      const{data}=await db.from('configuracion').select('valor').eq('clave','gestion_verificada_geo').maybeSingle();
      // 'cancelado' se filtra siempre, aunque quede guardado en la config vieja -- ver comentario
      // en el texto de arriba: nunca implica una visita real al domicilio del cliente.
      if(data&&data.valor&&typeof data.valor==='object')setGestionGeoCfg({activo:!!data.valor.activo,radio_metros:data.valor.radio_metros||150,estados:(Array.isArray(data.valor.estados)?data.valor.estados:['reprogramado']).filter(function(x){return x==='reprogramado';})});
    }catch(e){}
    _gestionGeoCargado.current=true;
  })();
},[]);
useEffect(function(){
  if(!_gestionGeoCargado.current)return;
  const t=setTimeout(function(){
    db.from('configuracion').upsert({clave:'gestion_verificada_geo',valor:gestionGeoCfg,updated_at:new Date().toISOString()},{onConflict:'clave'}).then(function(r){if(r&&r.error)console.warn('Gestión verificada GPS: error guardando:',r.error.message);});
  },800);
  return function(){clearTimeout(t);};
},[gestionGeoCfg]);
// Conteo real de cuántas veces cada envío actualmente Reprogramado pasó por ese estado --
// no se puede confiar en el campo local envio.historial (para envíos recién sincronizados desde
// Supabase solo trae un placeholder de un solo evento, ver el merge de sincronizarDesdeSupabase),
// así que se consulta historial_envios directo, agrupando por código, solo para los códigos que
// AHORA MISMO están en Reprogramado (el resto no importa para este conteo).
const _useReprogCount=useState({}),reprogCount=_useReprogCount[0],setReprogCount=_useReprogCount[1];
const codigosReprogramadosActuales=useMemo(function(){return envios.filter(function(e){return e.estado==='reprogramado';}).map(function(e){return e.codigo;});},[envios]);
useEffect(function(){
  let cancelado=false;
  (async function(){
    if(codigosReprogramadosActuales.length===0){if(!cancelado)setReprogCount({});return;}
    try{
      const conteo={};
      const BATCH=200;
      for(let i=0;i<codigosReprogramadosActuales.length;i+=BATCH){
        const lote=codigosReprogramadosActuales.slice(i,i+BATCH);
        const{data}=await db.from('historial_envios').select('codigo_envio').eq('estado','reprogramado').or('canal.is.null,canal.neq.sistema_fh').in('codigo_envio',lote);
        (data||[]).forEach(function(row){conteo[row.codigo_envio]=(conteo[row.codigo_envio]||0)+1;});
      }
      if(!cancelado)setReprogCount(conteo);
    }catch(e){console.warn('Conteo reprogramados error:',e.message);}
  })();
  return function(){cancelado=true;};
},[codigosReprogramadosActuales.join(',')]);
function esReprogramadoRepetido(e){return e.estado==='reprogramado'&&(reprogCount[e.codigo]||0)>=2;}
// NUEVO: Luis pidió que el modal de "Detalle completo" de Atrasados muestre TODAS las piezas
// reprogramadas sin importar cuántas veces (antes solo entraban desde la 2da reprogramación,
// igual que el filtro rápido de la tabla). Este criterio más amplio se usa SOLO en ese modal --
// la tabla principal, su dropdown de filtro rápido y exportarHTMLPorCliente siguen exigiendo 2+.
function esReprogramadoAlMenos1Vez(e){return e.estado==='reprogramado';}
const _useSortCol=useState(null),sortCol=_useSortCol[0],setSortCol=_useSortCol[1];const _useSortDir=useState('asc'),sortDir=_useSortDir[0],setSortDir=_useSortDir[1];const _useState66=useState(new Set()),selected=_useState66[0],setSelected=_useState66[1];const _useState67=useState(false),asignarModal=_useState67[0],setAsignarModal=_useState67[1];const _useState68=useState(''),mensajeroAsignar=_useState68[0],setMensajeroAsignar=_useState68[1];const _repDet=useState(false),reportarDetalle=_repDet[0],setReportarDetalle=_repDet[1];const _repDetI=useState(null),reportadoDetalle=_repDetI[0],setReportadoDetalle=_repDetI[1];const _useState69=useState(null),detalleEnvio=_useState69[0],setDetalleEnvio=_useState69[1];useEffect(()=>{setReportarDetalle(false);if(!detalleEnvio){return;}var cod=detalleEnvio.codigo;db.from('reportes_operador').select('codigo,motivo,comentario,reportado_por,created_at').eq('codigo',cod).eq('fecha',fechaHoyCL()).order('created_at',{ascending:false}).limit(1).then(function(r){var x=r&&r.data&&r.data[0];setReportadoDetalle(x?{codigo:cod,falta:x.motivo,accion:x.comentario,reportado_por:x.reportado_por}:null);},function(){});},[detalleEnvio&&detalleEnvio.codigo]);const _useHistReal=useState([]),historialReal=_useHistReal[0],setHistorialReal=_useHistReal[1];const _useFotosReloadKey=useState(0),fotosReloadKey=_useFotosReloadKey[0],setFotosReloadKey=_useFotosReloadKey[1];const _useHistCarg=useState(false),cargandoHistorial=_useHistCarg[0],setCargandoHistorial=_useHistCarg[1];const _useEntregasReal=useState({}),entregasReal=_useEntregasReal[0],setEntregasReal=_useEntregasReal[1];const _useState70=useState(1),page=_useState70[0],setPage=_useState70[1];const _useState71=useState(false),sincronizando=_useState71[0],setSincronizando=_useState71[1];const _useState71b=useState(false),showListaNegra=_useState71b[0],setShowListaNegra=_useState71b[1];const _useState71cc=useState(false),cambiarClienteModal=_useState71cc[0],setCambiarClienteModal=_useState71cc[1];const _useState71tt=useState(false),showTardiosModal=_useState71tt[0],setShowTardiosModal=_useState71tt[1];const _useState71dd=useState(''),clienteCambio=_useState71dd[0],setClienteCambio=_useState71dd[1];
const _useState71c=useState(false),showPDFModal=_useState71c[0],setShowPDFModal=_useState71c[1];
const _useState71d=useState(''),clientePDF=_useState71d[0],setClientePDF=_useState71d[1];
const _useState71e=useState(null),pdfPreview=_useState71e[0],setPdfPreview=_useState71e[1];
const _useState71f=useState(false),procesandoPDF=_useState71f[0],setProcesandoPDF=_useState71f[1];
const _useState71g=useState(''),progresoPDF=_useState71g[0],setProgresoPDF=_useState71g[1];
const _uPerGE=useState('hoy'),periodo=_uPerGE[0],setPeriodo=_uPerGE[1];
const _uMesGE=useState(new Date().toISOString().slice(0,7)),mesFiltro=_uMesGE[0],setMesFiltro=_uMesGE[1];
const _uD1GE=useState(''),desde=_uD1GE[0],setDesde=_uD1GE[1];
const _uD2GE=useState(''),hasta=_uD2GE[0],setHasta=_uD2GE[1];
const _uCuadreClienteOpen=useState(false),cuadreClienteAbierto=_uCuadreClienteOpen[0],setCuadreClienteAbierto=_uCuadreClienteOpen[1];
// NUEVO 2026-10-01: números que el CLIENTE informa por día de despacho (Flex/Manual/Devolución +
// nota), para la tabla "Cuadre vs Cliente" de más abajo -- TransPgso no tiene cómo saber estos
// valores por sí solo (vienen de un reporte externo del cliente), así que Luis los escribe acá
// mientras cuadra. Se guardan en localStorage (igual que el resto del módulo, ver lsLoad/lsSave
// de 'gestion_envios' arriba) clave por cliente+día -- así sobreviven aunque cambie el rango de
// fechas elegido o se recargue la página, y no se pierden si ajusta el filtro sin querer.
const _uCuadreCli=useState(()=>lsLoad('cuadre_cliente_inputs',{})),cuadreClienteInputs=_uCuadreCli[0],setCuadreClienteInputs=_uCuadreCli[1];
useEffect(()=>{lsSave('cuadre_cliente_inputs',cuadreClienteInputs);},[cuadreClienteInputs]);
function setCuadreClienteCampo(dia,campo,valor){
  const clave=filtroCli+'::'+dia;
  setCuadreClienteInputs(prev=>({...prev,[clave]:{...(prev[clave]||{}),[campo]:valor}}));
}
const pdfRef=useRef();const _usePS=useState(50),PAGE_SIZE=_usePS[0],setPageSize=_usePS[1];const edicionesRecientesRef=useRef({});useEffect(()=>{if(soloFicha)return;lsSave('gestion_envios',envios);},[envios]);
// ── Confirmación de cambios críticos ────────────────────────────────
// Antes, cambiar mensajero/cliente/comuna/estado (en la tabla o en el detalle) se aplicaba
// al toque -- ni bien se elegía la opción, la fila se iba de inmediato a otro filtro/estado --
// y eso generaba errores constantes porque era imposible revisar o recordar cuál era el valor
// anterior. Ahora esos 4 campos piden confirmación (mostrando el valor anterior y el nuevo)
// antes de aplicar el cambio de verdad; el resto de los campos (monto, nota, teléfono, etc.)
// se siguen guardando al instante como hasta ahora.
const _useConfirmCambio=useState(null),confirmCambio=_useConfirmCambio[0],setConfirmCambio=_useConfirmCambio[1]; // {campoLabel,anterior,nuevo,ejecutar}
function pedirConfirmacionCambio(campoLabel,anterior,nuevo,ejecutar){
  setConfirmCambio({campoLabel,anterior,nuevo,ejecutar});
}
function aplicarConfirmCambio(){
  const c=confirmCambio;
  setConfirmCambio(null);
  if(c&&typeof c.ejecutar==='function') c.ejecutar();
}
function cancelarConfirmCambio(){
  // Antes esto quedaba mudo -- si un operador tocaba fuera del cuadro sin querer (muy fácil
  // trabajando rápido, fila tras fila) el cambio se cancelaba sin ningún aviso: la fila se
  // quedaba igual que antes y parecía que el sistema "no hizo caso", así que volvían a
  // intentarlo varias veces. Ahora siempre se avisa qué pasó.
  setConfirmCambio(null);
  toast('✕ Cambio cancelado — no se modificó nada');
}
// 'Retorno' solo lo puede colocar un admin o super admin (a pedido de Luis: hasta ahora el estado
// terminal era 'Cancelado' y no habia forma de anotar/verificar el retorno fisico a bodega).
// Los operadores ven y filtran envios en 'Retorno' igual que cualquier otro estado, pero no
// pueden asignarselo — se les oculta de todos los botones/selectores que ESCRIBEN el estado.
const _usePC=useState(false),_puedeCorr=_usePC[0],_setPuedeCorr=_usePC[1];useEffect(()=>{let vivo=true;(async()=>{try{const ss=await db.auth.getSession();const uid=ss&&ss.data&&ss.data.session&&ss.data.session.user&&ss.data.session.user.id;if(!uid)return;const r=await db.from('usuarios').select('puede_corregir_estados').eq('auth_id',uid).maybeSingle();if(vivo&&r&&r.data)_setPuedeCorr(!!r.data.puede_corregir_estados);}catch(e){}})();return()=>{vivo=false;};},[]);
const estadosEditables=useMemo(()=>(esAdmin||esSuperAdmin)?ESTADOS_ENVIO:ESTADOS_ENVIO.filter(est=>!est.soloAdmin),[esAdmin,esSuperAdmin]);
// 12-10-2026 (pedido de Luis: "debe dar el cambio específicamente de las piezas gestionadas"):
// antes este efecto volvía a descargar el período COMPLETO cada 3 min (sincronizarDesdeSupabase,
// más entregados/retornos/demás estados por fecha real, cada uno con su propio setInterval) --
// en "Semana" eran ~12-15 MB por vuelta y por pestaña, y en un cierre de mes mucho más. Ahora la
// carga completa se hace UNA vez al abrir la pantalla o cambiar de período, y después
// sincronizarCambios() pregunta cada minuto (solo con la pestaña visible) por las piezas que
// cambiaron: envíos con updated_at nuevo (lo mantiene un trigger en Supabase desde el 12-10-2026)
// y eventos nuevos de historial_envios. Ver sincronizarCambios más abajo.
const cursoresCambiosRef=useRef({env:null,hist:null,elim:null,clave:null});
const syncCambiosEnCursoRef=useRef(false);
useEffect(()=>{
  if(soloFicha)return;
  const clave=periodo+'|'+mesFiltro+'|'+desde+'|'+hasta;
  cursoresCambiosRef.current={env:null,hist:null,elim:null,clave:clave};
  let vigente=true;
  (async function(){
    // Las marcas se toman ANTES de la carga completa: lo que cambie mientras se descarga igual
    // se recoge en la primera vuelta incremental (y el margen de 2 min cubre lo que esté en vuelo).
    try{const m=await marcasCambiosEnvios();if(vigente&&cursoresCambiosRef.current.clave===clave)Object.assign(cursoresCambiosRef.current,{env:m.env,hist:m.hist,elim:m.elim});}catch(_e){}
    if(vigente)sincronizarDesdeSupabase();
  })();
  const limpiar=intervaloVisible(sincronizarCambios,60000,['envios']);
  return()=>{vigente=false;limpiar();};
},[periodo,mesFiltro,desde,hasta]);// Antes cada 60s: se sube a 3 min (igual que los otros dos auto-refrescos de esta pantalla, ver más abajo) -- es de solo lectura, no necesita ser al segundo, y así no se repiten 3 consultas por minuto por cada pestaña de Gestión de Envíos que quede abierta.// Igual que el sistema anterior de Luis: por defecto solo trae el DIA EN CURSO (rapido), y solo trae
// mas cuando el usuario cambia de periodo (Semana/Mes/Rango). Antes se traia SIEMPRE la tabla
// completa cada 60s sin importar el filtro visible, lo que iba a pesar cada vez mas a medida
// que crece el historico. Este helper calcula el rango de fechas exacto para el periodo activo
// (mismo criterio que enPeriodoGE, mas abajo) y se lo pasamos a Supabase para que filtre alla,
// no acá en el navegador.
function limitesPeriodoGE(){
  const hoy=fechaHoyCL();
  if(periodo==='hoy')return{desde:hoy,hasta:hoy};
  if(periodo==='ayer'){const d=new Date(hoy+'T12:00:00');d.setDate(d.getDate()-1);const ay=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return{desde:ay,hasta:ay};}
  if(periodo==='semana'){const d=new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));const lunes=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return{desde:lunes,hasta:hoy};}
  if(periodo==='mes'){const mes=mesFiltro||hoy.slice(0,7);const[y,m]=mes.split('-').map(Number);const ultimoDia=new Date(y,m,0).getDate();return{desde:mes+'-01',hasta:mes+'-'+String(ultimoDia).padStart(2,'0')};}
  if(periodo==='rango')return{desde:desde||null,hasta:hasta||null};
  return{desde:null,hasta:null};
}
// El bucket 'Entregado' (tarjeta, lista y export) usa la fecha REAL de entrega
// (historial_envios), no la fecha de despacho como el resto de los buckets (En Bodega, En Ruta,
// Reprogramado, etc.) -- este es el mismo criterio que ya usan Pagos Mensajeros y la app del
// mensajero para calcular lo que se paga. Por eso puede haber paquetes despachados ANTES del
// periodo elegido pero entregados DENTRO de el (o viceversa): 'Entregado' deja de ser un
// subconjunto de 'Todos' (que sigue siendo por fecha de despacho) -- es la naturaleza de la
// pregunta ("¿que se entrego esta semana?" es distinto de "¿que se despacho esta semana?").
const _uEntPerReal=useState([]),entregadosPeriodoReal=_uEntPerReal[0],setEntregadosPeriodoReal=_uEntPerReal[1];
const _uCargEntReal=useState(false),cargandoEntregadosReal=_uCargEntReal[0],setCargandoEntregadosReal=_uCargEntReal[1];
async function cargarEntregadosPeriodoReal(){
  const{desde:desdeQ,hasta:hastaQ}=limitesPeriodoGE();
  if(!desdeQ||!hastaQ){setEntregadosPeriodoReal([]);return;}
  setCargandoEntregadosReal(true);
  try{
    const COLS_ENT='id,codigo,cliente,destinatario,telefono,direccion,comuna,referencia,fecha,estado,mensajero,monto,en_un_cambio,nota,nota_admin,fuente,peso,valor_siniestro,tuvo_siniestro,updated_at,created_at,aviso_tardio,fecha_etiqueta,reprog_fh';
    const rows=await fetchEntregadosPorFechaReal(desdeQ,hastaQ,COLS_ENT);
    const normalizados=rows.map(function(sb){
      return{id:sb.id,codigo:sb.codigo,cliente:sb.cliente||'',destinatario:sb.destinatario||'',telefono:sb.telefono||'',
        direccion:sb.direccion||'',comuna:sb.comuna||'',referencia:sb.referencia||'',fecha:sb.fecha||'',
        estado:sb.estado||'entregado',mensajero:sb.mensajero||'',monto:sb.monto||0,enUnCambio:sb.en_un_cambio||false,
        nota:sb.nota||'',nota_admin:sb.nota_admin||'',fuente:sb.fuente||'propio',peso:sb.peso||null,
        valor_siniestro:sb.valor_siniestro||null,tuvo_siniestro:sb.tuvo_siniestro||false,created_at:sb.created_at||null,
        updated_at:sb.updated_at||null,aviso_tardio:sb.aviso_tardio||false,fecha_etiqueta:sb.fecha_etiqueta||null,reprog_fh:!!sb.reprog_fh,
        historial:[{fecha:sb.created_at,estado:sb.estado,nota:'Desde Supabase'}],_synced:true,
        _fechaRealEntrega:sb._fechaRealEntrega,_fechaRealEntregaISO:sb._fechaRealEntregaISO};
    });
    setEntregadosPeriodoReal(normalizados);
    // Estos códigos pueden no estar en 'entregasReal' (ese mapa solo se llena para los códigos
    // que trajo el fetch acotado por fecha de DESPACHO -- ver sincronizarDesdeSupabase) -- sin
    // esto, 'fechaEntregaDe()' mostraría la fecha de creación del registro en vez de la fecha
    // real de entrega para los paquetes despachados fuera del período pero entregados dentro.
    setEntregasReal(prev=>{const merged={...prev};normalizados.forEach(function(e){if(e._fechaRealEntregaISO)merged[e.codigo]=e._fechaRealEntregaISO;});return merged;});
  }catch(eReal){console.warn('Error cargando entregados por fecha real:',eReal.message);}
  setCargandoEntregadosReal(false);
}
useEffect(()=>{if(soloFicha)return;cargarEntregadosPeriodoReal();},[periodo,mesFiltro,desde,hasta]);// 12-10-2026: sin refresco periódico; los cambios llegan por sincronizarCambios().// Antes cada 60s: se sube a 3 min por la misma razón que sincronizarDesdeSupabase de arriba.
// Mismo criterio que 'Entregado' arriba, pero para 'Retorno': Luis reporto que al sacar los
// retornos de la quincena 2 de un cliente (filtro de fecha en Gestion de Envios) le salian 18
// paquetes cuando en realidad eran 14 -- el filtro estaba usando la fecha de DESPACHO
// (envios.fecha) en vez de la fecha en que el ultimo estado 'retorno' quedo registrado en
// historial_envios. Con esto 'Retorno' deja de ser subconjunto de 'Todos' igual que 'Entregado':
// puede haber paquetes despachados ANTES del periodo pero retornados DENTRO de el (o al reves).
const _uRetPerReal=useState([]),retornadosPeriodoReal=_uRetPerReal[0],setRetornadosPeriodoReal=_uRetPerReal[1];
const _uCargRetReal=useState(false),cargandoRetornadosReal=_uCargRetReal[0],setCargandoRetornadosReal=_uCargRetReal[1];
async function cargarRetornadosPeriodoReal(){
  const{desde:desdeQ,hasta:hastaQ}=limitesPeriodoGE();
  if(!desdeQ||!hastaQ){setRetornadosPeriodoReal([]);return;}
  setCargandoRetornadosReal(true);
  try{
    const COLS_RET='id,codigo,cliente,destinatario,telefono,direccion,comuna,referencia,fecha,estado,mensajero,monto,en_un_cambio,nota,nota_admin,fuente,peso,valor_siniestro,tuvo_siniestro,updated_at,created_at,aviso_tardio,fecha_etiqueta,reprog_fh';
    const rows=await fetchPorFechaRealDeEstado('retorno',desdeQ,hastaQ,COLS_RET);
    const normalizados=rows.map(function(sb){
      return{id:sb.id,codigo:sb.codigo,cliente:sb.cliente||'',destinatario:sb.destinatario||'',telefono:sb.telefono||'',
        direccion:sb.direccion||'',comuna:sb.comuna||'',referencia:sb.referencia||'',fecha:sb.fecha||'',
        estado:sb.estado||'retorno',mensajero:sb.mensajero||'',monto:sb.monto||0,enUnCambio:sb.en_un_cambio||false,
        nota:sb.nota||'',nota_admin:sb.nota_admin||'',fuente:sb.fuente||'propio',peso:sb.peso||null,
        valor_siniestro:sb.valor_siniestro||null,tuvo_siniestro:sb.tuvo_siniestro||false,created_at:sb.created_at||null,
        updated_at:sb.updated_at||null,aviso_tardio:sb.aviso_tardio||false,fecha_etiqueta:sb.fecha_etiqueta||null,reprog_fh:!!sb.reprog_fh,
        historial:[{fecha:sb.created_at,estado:sb.estado,nota:'Desde Supabase'}],_synced:true,
        _fechaRealEstado:sb._fechaRealEstado,_fechaRealEstadoISO:sb._fechaRealEstadoISO};
    });
    setRetornadosPeriodoReal(normalizados);
  }catch(eReal){console.warn('Error cargando retornados por fecha real:',eReal.message);}
  setCargandoRetornadosReal(false);
}
useEffect(()=>{if(soloFicha)return;cargarRetornadosPeriodoReal();},[periodo,mesFiltro,desde,hasta]);// 12-10-2026: sin refresco periódico; los cambios llegan por sincronizarCambios().// Antes cada 60s: se sube a 3 min por la misma razón que las otras dos.
// Luis (16-09-2026), cruzando Gestión de Envíos contra el Drive de un cliente: "para mí, al
// colocar rango de fechas busco es todo lo gestionado dentro de ese rango" -- es decir, el mismo
// criterio de "fecha real del evento" que ya usan Entregado/Retorno arriba, pero para TODOS los
// demás estados (En Bodega, En Ruta, Reprogramado, Cancelado, Siniestro, En Bodega Cancelado, En
// Bodega por Fecha de Entrega). Antes esos usaban 'enviosPeriodoEfectivo' (estado CONGELADO al
// cierre, solo para lo DESPACHADO en el rango -- ver comentario mas abajo), que responde una
// pregunta distinta ("¿cómo quedó lo que salió en este rango?" en vez de "¿qué se gestionó en
// este rango?"). fetchPorFechaRealDeEstado ya estaba escrita para aceptar cualquier estado (fue
// generalizada justo para esto la primera vez que se agregó 'retorno', ver su comentario en
// index.html) así que se reusa tal cual, en paralelo, para el resto.
const ESTADOS_OTROS_REAL=ESTADOS_ENVIO.filter(function(est){return est.val!=='entregado'&&est.val!=='retorno';}).map(function(est){return est.val;});
const _uOtrosPerReal=useState({}),otrosPeriodoReal=_uOtrosPerReal[0],setOtrosPeriodoReal=_uOtrosPerReal[1];
const _uCargOtrosReal=useState(false),cargandoOtrosReal=_uCargOtrosReal[0],setCargandoOtrosReal=_uCargOtrosReal[1];
async function cargarOtrosPeriodoReal(){
  const{desde:desdeQ,hasta:hastaQ}=limitesPeriodoGE();
  if(!desdeQ||!hastaQ){setOtrosPeriodoReal({});return;}
  // Solo hace falta en vista 'cierre' -- en 'actual' estos estados se miran directo contra
  // enviosPeriodo/e.estado en vivo (igual que Entregado/Retorno en ese modo). Nos ahorramos
  // disparar 7 consultas paralelas a historial_envios cuando no se van a usar para nada; mismo
  // espíritu de precaución que el guard de 'actual' en cargarEnviosPeriodoEfectivo más abajo
  // (URGENTE fix incidente 07-09) -- acá con más razón, porque esto son 7 estados a la vez en
  // vez de 1, y 'En Ruta'/'En Bodega' pueden tener mucho volumen de eventos.
  if(vistaEstado==='actual')return;
  setCargandoOtrosReal(true);
  try{
    const COLS_OTROS='id,codigo,cliente,destinatario,telefono,direccion,comuna,referencia,fecha,estado,mensajero,monto,en_un_cambio,nota,nota_admin,fuente,peso,valor_siniestro,tuvo_siniestro,updated_at,created_at,aviso_tardio,fecha_etiqueta,reprog_fh';
    const resultados=await Promise.all(ESTADOS_OTROS_REAL.map(function(est){return fetchPorFechaRealDeEstado(est,desdeQ,hastaQ,COLS_OTROS).then(function(rows){return{est:est,rows:rows};});}));
    const mapa={};
    resultados.forEach(function(r){
      mapa[r.est]=r.rows.map(function(sb){
        return{id:sb.id,codigo:sb.codigo,cliente:sb.cliente||'',destinatario:sb.destinatario||'',telefono:sb.telefono||'',
          direccion:sb.direccion||'',comuna:sb.comuna||'',referencia:sb.referencia||'',fecha:sb.fecha||'',
          estado:sb.estado||r.est,mensajero:sb.mensajero||'',monto:sb.monto||0,enUnCambio:sb.en_un_cambio||false,
          nota:sb.nota||'',nota_admin:sb.nota_admin||'',fuente:sb.fuente||'propio',peso:sb.peso||null,
          valor_siniestro:sb.valor_siniestro||null,tuvo_siniestro:sb.tuvo_siniestro||false,created_at:sb.created_at||null,
          updated_at:sb.updated_at||null,aviso_tardio:sb.aviso_tardio||false,fecha_etiqueta:sb.fecha_etiqueta||null,reprog_fh:!!sb.reprog_fh,
          historial:[{fecha:sb.created_at,estado:sb.estado,nota:'Desde Supabase'}],_synced:true,
          _fechaRealEstado:sb._fechaRealEstado,_fechaRealEstadoISO:sb._fechaRealEstadoISO};
      });
    });
    setOtrosPeriodoReal(mapa);
  }catch(eOtros){console.warn('Error cargando otros estados por fecha real:',eOtros.message);}
  setCargandoOtrosReal(false);
}
useEffect(()=>{if(soloFicha)return;cargarOtrosPeriodoReal();},[periodo,mesFiltro,desde,hasta,vistaEstado]);// 12-10-2026: sin refresco periódico; los cambios llegan por sincronizarCambios().
// ── sincronizarCambios (NUEVO 12-10-2026) ──────────────────────────────────────────────
// Trae SOLO lo que cambió desde la última vuelta y lo aplica pieza por pieza:
//  1) envíos con updated_at posterior al último visto → se actualizan en la lista (o se agregan
//     si son del período), respetando las ediciones propias de los últimos 10 s;
//  2) eventos nuevos de historial_envios → cada código que cambió de estado se mueve entre los
//     conjuntos "por fecha real" (entregados / retornos / demás estados) según su estado actual
//     y la hora real del evento, sin volver a calcular esos conjuntos completos;
//  3) envíos eliminados por un admin (envios_eliminados_log) → se quitan de la pantalla.
// Si algo falla o llegan demasiados cambios juntos, la próxima vuelta hace la carga completa.
const COLS_CAMBIOS='id,codigo,cliente,destinatario,telefono,direccion,comuna,referencia,fecha,estado,mensajero,monto,en_un_cambio,nota,nota_admin,fuente,peso,valor_siniestro,tuvo_siniestro,updated_at,created_at,aviso_tardio,fecha_etiqueta,reprog_fh';
function normalizarFilaSB(sb,extra){
  return Object.assign({id:sb.id,codigo:sb.codigo,cliente:sb.cliente||'',destinatario:sb.destinatario||'',telefono:sb.telefono||'',
    direccion:sb.direccion||'',comuna:sb.comuna||'',referencia:sb.referencia||'',fecha:sb.fecha||'',
    estado:sb.estado||'en_bodega',mensajero:sb.mensajero||'',monto:sb.monto||0,enUnCambio:sb.en_un_cambio||false,
    nota:sb.nota||'',nota_admin:sb.nota_admin||'',fuente:sb.fuente||'propio',peso:sb.peso||null,
    valor_siniestro:sb.valor_siniestro||null,tuvo_siniestro:sb.tuvo_siniestro||false,created_at:sb.created_at||null,
    updated_at:sb.updated_at||null,aviso_tardio:sb.aviso_tardio||false,fecha_etiqueta:sb.fecha_etiqueta||null,reprog_fh:!!sb.reprog_fh,
    historial:[{fecha:sb.created_at,estado:sb.estado,nota:'Desde Supabase'}],_synced:true},extra||{});
}
async function sincronizarCambios(){
  const cur=cursoresCambiosRef.current;
  if(!cur.env||cur.hist==null)return;// la carga completa todavía no fija las marcas
  if(syncCambiosEnCursoRef.current)return;
  syncCambiosEnCursoRef.current=true;
  const claveAlEmpezar=cur.clave;
  try{
    const[resEnv,resHist]=await Promise.all([traerEnviosCambiados(cur.env,COLS_CAMBIOS,null,null),traerHistorialNuevo(cur.hist)]);
    let eliminadosNuevos=[];
    try{
      const rEl=await db.from('envios_eliminados_log').select('codigo,eliminado_en').gt('eliminado_en',cur.elim).order('eliminado_en',{ascending:true}).limit(1000);
      if(!rEl.error&&rEl.data){eliminadosNuevos=rEl.data;if(rEl.data.length)cur.elim=rEl.data[rEl.data.length-1].eliminado_en;}
    }catch(_e){}// solo los admin pueden leer este log; para el resto se ignora
    if(cursoresCambiosRef.current.clave!==claveAlEmpezar)return;// cambió el período mientras se consultaba
    if(!resEnv.completo){// demasiados cambios juntos (ej. importación masiva): carga completa
      sincronizarDesdeSupabase();cargarEntregadosPeriodoReal();cargarRetornadosPeriodoReal();cargarOtrosPeriodoReal();
      const m=await marcasCambiosEnvios();Object.assign(cursoresCambiosRef.current,{env:m.env,hist:m.hist});
      return;
    }
    cur.env=resEnv.cursor;cur.hist=resHist.cursor;
    const filas={};resEnv.rows.forEach(function(r){filas[r.codigo]=r;});
    // Códigos con eventos nuevos que no vinieron en la consulta de envíos (no debería pasar con el
    // trigger, pero por las dudas): se piden puntualmente.
    const faltan=[...new Set(resHist.eventos.map(function(h){return h.codigo_envio;}))].filter(function(c){return !filas[c];});
    for(let i=0;i<faltan.length;i+=200){
      const r=await db.from('envios').select(COLS_CAMBIOS).in('codigo',faltan.slice(i,i+200));
      if(!r.error)(r.data||[]).forEach(function(x){filas[x.codigo]=x;});
    }
    const cambiados=Object.keys(filas);
    const codElim=new Set(eliminadosNuevos.map(function(x){return x.codigo;}));
    if(!cambiados.length&&!codElim.size)return;
    const{desde:dQ,hasta:hQ}=limitesPeriodoGE();
    const enPeriodo=function(f){return(!dQ||f>=dQ)&&(!hQ||f<=hQ);};
    // 1) lista principal
    const ahora=Date.now();
    setEnvios(function(prev){
      const idx={};prev.forEach(function(e,i){idx[e.codigo]=i;});
      const out=prev.slice();
      cambiados.forEach(function(cod){
        const sb=filas[cod];if(sb.estado==='eliminado')return;
        const ed=edicionesRecientesRef.current[cod];const reciente=ed&&(ahora-ed.ts)<10000;
        if(idx[cod]!==undefined){
          const e=out[idx[cod]];
          out[idx[cod]]=Object.assign({},e,normalizarFilaSB(sb,{id:e.id||sb.id,historial:e.historial||[]}),reciente?{estado:ed.estado,mensajero:ed.mensajero}:{});
        }else if(enPeriodo(sb.fecha)){
          out.push(normalizarFilaSB(sb));
        }
      });
      return codElim.size?out.filter(function(e){return !codElim.has(e.codigo);}):out;
    });
    // 2) conjuntos por fecha real: el código sale de los conjuntos cuyo estado ya no tiene, y entra
    //    al de su estado actual si el evento de ese estado ocurrió dentro del período.
    if(dQ&&hQ&&(resHist.eventos.length||codElim.size)){
      const iniTs=new Date(limiteDiaChileUTC(dQ,false)).getTime(),finTs=new Date(limiteDiaChileUTC(hQ,true)).getTime();
      const ultimoEvento={};resHist.eventos.forEach(function(h){ultimoEvento[h.codigo_envio+'|'+h.estado]=h.created_at;});
      const aplicar=function(lista,estadoLista,camposFecha){
        let cambio=false;const fuera=new Set();const nuevos=[];const refrescar={};
        cambiados.forEach(function(cod){
          const sb=filas[cod];
          if(codElim.has(cod)||sb.estado!==estadoLista){fuera.add(cod);return;}
          const ts=ultimoEvento[cod+'|'+estadoLista];
          if(!ts){refrescar[cod]=sb;return;}// sigue en este estado sin evento nuevo: solo se refrescan sus datos (mensajero, cliente, etc.)
          const t=new Date(ts).getTime();
          fuera.add(cod);
          if(t>=iniTs&&t<=finTs){const extra={};extra[camposFecha[0]]=fechaHoyCL(new Date(ts));extra[camposFecha[1]]=ts;nuevos.push(normalizarFilaSB(sb,extra));}
        });
        codElim.forEach(function(c){fuera.add(c);});
        const base=lista.filter(function(e){if(fuera.has(e.codigo)){cambio=true;return false;}return true;}).map(function(e){
          const sb=refrescar[e.codigo];if(!sb)return e;cambio=true;
          const extra={};camposFecha.forEach(function(k){extra[k]=e[k];});return normalizarFilaSB(sb,extra);
        });
        if(nuevos.length)cambio=true;
        return cambio?base.concat(nuevos):lista;
      };
      setEntregadosPeriodoReal(function(prev){return aplicar(prev,'entregado',['_fechaRealEntrega','_fechaRealEntregaISO']);});
      setRetornadosPeriodoReal(function(prev){return aplicar(prev,'retorno',['_fechaRealEstado','_fechaRealEstadoISO']);});
      setOtrosPeriodoReal(function(prev){
        const out={};let cambio=false;
        Object.keys(prev||{}).forEach(function(est){const n=aplicar(prev[est]||[],est,['_fechaRealEstado','_fechaRealEstadoISO']);if(n!==prev[est])cambio=true;out[est]=n;});
        return cambio?out:prev;
      });
      const entregasNuevas={};resHist.eventos.forEach(function(h){if(h.estado==='entregado')entregasNuevas[h.codigo_envio]=h.created_at;});
      if(Object.keys(entregasNuevas).length)setEntregasReal(function(prev){return Object.assign({},prev,entregasNuevas);});
    }
  }catch(err){
    console.warn('Actualización de cambios falló, se reintenta en la próxima vuelta:',err&&err.message);
  }finally{
    syncCambiosEnCursoRef.current=false;
  }
}
async function sincronizarDesdeSupabase(){setSincronizando(true);try{
  // Solo trae el periodo activo (Hoy por defecto), no la tabla completa. Se pagina en bloques
  // de 1000 igual que antes por si un periodo amplio (Mes/Rango grande) supera esa cantidad,
  // pero para 'Hoy' — el caso de uso normal del dia a dia — es tipicamente una sola pagina.
  const COLS='id,codigo,cliente,destinatario,telefono,direccion,comuna,referencia,fecha,estado,mensajero,monto,en_un_cambio,nota,nota_admin,fuente,peso,valor_siniestro,tuvo_siniestro,updated_at,created_at,aviso_tardio,fecha_etiqueta,reprog_fh';
  const{desde:desdeQ,hasta:hastaQ}=limitesPeriodoGE();
  // Si el periodo es 'Rango' pero aun no se eligieron las dos fechas, antes esto caia en el
  // fallback de mas abajo y traia la TABLA COMPLETA de envios (miles de filas) sin que el
  // usuario lo haya pedido -- ademas de mostrar de mas, esto se repetia cada 60s (auto-sync)
  // pudiendo sobrecargar la base. Ahora simplemente no trae nada hasta que ambas fechas esten.
  if(periodo==='rango'&&(!desdeQ||!hastaQ)){setSincronizando(false);return;}
  // Se ordena por 'id' (llave primaria, nunca cambia) para que la paginación sea siempre estable
  // sin importar cuántas filas se editen mientras se está trayendo el periodo — antes se ordenaba
  // por 'updated_at', una columna que cambia constantemente en vivo, y eso podia duplicar/saltear
  // filas entre paginas. Se pagina en PARALELO (fetchPaginadoParalelo) en vez de una pagina a la
  // vez para que un periodo grande (Semana/Mes/Rango) no tarde varios segundos en cargar.
  // Con ambos bordes de fecha definidos (Hoy/Semana/Mes, y Rango una vez elegidas las fechas)
  // se reparte por dia en paralelo (mucho mas rapido); si falta algun borde (Rango sin fechas
  // aun elegidas) se usa el fallback secuencial por cursor.
  const rows=(desdeQ&&hastaQ)
    ?await fetchPorDiasParalelo(desdeQ,hastaQ,function(fecha,cursor,limite){
      return db.from('envios').select(COLS).neq('estado','eliminado').eq('fecha',fecha).gt('id',cursor).order('id',{ascending:true}).limit(limite);
    },'ge')
    :await fetchPaginadoParalelo(function(cursor,limite){
      let _q=db.from('envios').select(COLS).neq('estado','eliminado');
      if(desdeQ)_q=_q.gte('fecha',desdeQ);
      if(hastaQ)_q=_q.lte('fecha',hastaQ);
      return _q.gt('id',cursor).order('id',{ascending:true}).limit(limite);
    });
  // Fechas de entrega REALES: se leen de historial_envios (fuente de verdad sincronizada),
  // no del historial local en cache del navegador, que puede quedar obsoleto o mezclado
  // entre dispositivos y hacer parecer que un envío se entregó antes de recibirse.
  // Acotado a los codigos del periodo que acabamos de traer (antes traia TODO historial_envios
  // con estado 'entregado' de siempre, otra consulta pesada e innecesaria para ver solo hoy).
  try{
    const codigosPeriodo=[...new Set(rows.map(r=>r.codigo))];
    const hBloque=500;const lotes=[];
    for(let hi=0;hi<codigosPeriodo.length;hi+=hBloque)lotes.push(codigosPeriodo.slice(hi,hi+hBloque));
    // En paralelo (antes uno detras de otro) — con periodos grandes esto podia ser varias
    // vueltas de red innecesariamente lentas.
    const resultados=await Promise.all(lotes.map(function(lote){return db.from('historial_envios').select('codigo_envio,created_at').eq('estado','entregado').in('codigo_envio',lote);}));
    let histRows=[];resultados.forEach(function(_h){if(!_h.error)histRows=histRows.concat(_h.data||[]);});
    setEntregasReal(prev=>{const merged={...prev};histRows.forEach(function(h){if(!merged[h.codigo_envio])merged[h.codigo_envio]=h.created_at;});return merged;});
  }catch(eHist){console.warn('Error cargando fechas de entrega reales:',eHist.message);}
  // Defensa adicional: aunque la paginación ya es estable por 'id', se deduplica por
  // 'codigo' al construir 'merged' (si por cualquier motivo llegara un código repetido,
  // se queda con la última versión en vez de contarlo dos veces).
  const rowsUnicas=[];const vistos={};rows.forEach(function(r){if(vistos[r.codigo])return;vistos[r.codigo]=true;rowsUnicas.push(r);});
  setEnvios(prev=>{const mapaLocal={};prev.forEach(e=>{mapaLocal[e.codigo]=e;});const ahora=Date.now();const merged=rowsUnicas.map(sb=>{var _mapaLocal$sb$codigo,_mapaLocal$sb$codigo2;const local=mapaLocal[sb.codigo];const edicionReciente=edicionesRecientesRef.current[sb.codigo];const usarLocalReciente=edicionReciente&&(ahora-edicionReciente.ts)<10000;return{id:((_mapaLocal$sb$codigo=mapaLocal[sb.codigo])==null?void 0:_mapaLocal$sb$codigo.id)||sb.id,codigo:sb.codigo,cliente:sb.cliente||'',destinatario:sb.destinatario||'',telefono:sb.telefono||'',direccion:sb.direccion||'',comuna:sb.comuna||'',referencia:sb.referencia||'',fecha:sb.fecha||fechaHoyCL(),estado:usarLocalReciente?edicionReciente.estado:(sb.estado||'en_bodega'),mensajero:usarLocalReciente?edicionReciente.mensajero:(sb.mensajero||''),monto:sb.monto||0,enUnCambio:sb.en_un_cambio||false,nota:sb.nota||'',nota_admin:sb.nota_admin||'',fuente:sb.fuente||'propio',peso:sb.peso||null,valor_siniestro:sb.valor_siniestro||null,created_at:sb.created_at||null,aviso_tardio:sb.aviso_tardio||false,fecha_etiqueta:sb.fecha_etiqueta||null,reprog_fh:!!sb.reprog_fh,historial:((_mapaLocal$sb$codigo2=mapaLocal[sb.codigo])==null?void 0:_mapaLocal$sb$codigo2.historial)||[{fecha:sb.created_at,estado:sb.estado,nota:'Desde Supabase'}],_synced:true};});const codigosSupabase=new Set(rowsUnicas.map(e=>e.codigo));const eliminados=new Set(lsLoad('envios_eliminados',[]));// FIX (03-10-2026): antes este filtro excluía con "&&e._synced!==true" a cualquier envío YA
// sincronizado que no viniera en el batch actual -- es decir, cada vez que este auto-sync corría
// (cada 3 min, o al cambiar de período), el período activo era 'hoy' por defecto, así que
// cualquier envío de OTRO día que ya estuviera en el cache local compartido ('gestion_envios',
// el mismo localStorage que usan el Dashboard y Mapa de Rutas) se BORRABA silenciosamente del
// cache -- aunque el usuario nunca haya tocado nada, solo por dejar Gestión de Envíos abierta.
// Esto es el mismo bug que ya se había corregido en el sync global de 8 días (ver comentario
// "nunca elimina del cache local" en intentarSync, más abajo en index.html) pero acá seguía sin
// corregir: afectaba en particular a "Todos"/"Pendientes" del Mapa de Rutas, que leen directo de
// este cache sin fetch propio -- un envío reprogramado hace más de un día podía desaparecer del
// mapa sin que nadie lo tocara. Ahora, igual que el otro sync, esta sincronización solo
// ACTUALIZA/AGREGA los códigos que trae y nunca elimina del cache local ningún código fuera de
// su período activo (el historial completo queda intacto, salvo los marcados explícitamente
// como eliminados en 'envios_eliminados').
const soloLocal=prev.filter(e=>!codigosSupabase.has(e.codigo)&&!eliminados.has(e.codigo));const mergedFiltrado=merged.filter(e=>!eliminados.has(e.codigo));return[...mergedFiltrado,...soloLocal];});toast(rows.length>0?`✓ Sincronizado: ${rows.length} envíos desde la nube`:'✓ Sincronizado: 0 envíos activos en la nube');}catch(e){toast('⚠ Error de sincronización: '+e.message);}setSincronizando(false);}useEffect(()=>{if(soloFicha)return;const channel=db.channel('admin-envios').on('postgres_changes',{event:'UPDATE',schema:'public',table:'envios',filter:'fecha=eq.'+fechaHoyCL()},payload=>{const sb=payload.new;const edicionReciente=edicionesRecientesRef.current[sb.codigo];const esPropio=edicionReciente&&(Date.now()-edicionReciente.ts)<10000;
  // Antes este canal en vivo solo propagaba estado/mensajero/nota -- el cliente (y
  // destinatario/direccion/comuna) se quedaban pegados con lo que fuera que tuviera la fila
  // en memoria, aunque cambiaran en Supabase, porque este es uno de los pocos caminos que
  // actualiza una fila SIN esperar el sync completo de 3 min (que ademas solo trae codigos
  // DENTRO del periodo activo -- uno despachado otro dia nunca se refrescaba solo). Ahora se
  // propagan tambien esos campos (con respaldo al valor local si vinieran vacios/null).
  const camposExtra=e=>({cliente:sb.cliente||e.cliente,destinatario:sb.destinatario||e.destinatario,direccion:sb.direccion||e.direccion,comuna:sb.comuna||e.comuna});
  setEnvios(prev=>prev.map(e=>{if(e.codigo!==sb.codigo)return e;if(esPropio)return{...e,estado:sb.estado,mensajero:sb.mensajero||e.mensajero,nota:sb.nota||e.nota,...camposExtra(e)};if(e.historial.length>0&&e.historial[e.historial.length-1].estado===sb.estado&&e.historial[e.historial.length-1].nota==='Actualizado por Rider')return{...e,...camposExtra(e)};return{...e,estado:sb.estado,mensajero:sb.mensajero||e.mensajero,nota:sb.nota||e.nota,...camposExtra(e),historial:[...e.historial,{fecha:new Date().toISOString(),estado:sb.estado,nota:'Actualizado por Rider'}]};}));}).subscribe();return()=>{db.removeChannel(channel);};},[]);
// El sync automatico (mas arriba) y el canal en vivo (justo arriba) solo cubren envios DENTRO
// del periodo activo (Hoy/Semana/Mes/etc) -- si alguien busca un codigo puntual despachado
// OTRO dia (fuera del periodo que se esta mirando), ninguno de los dos lo refresca nunca, sin
// importar cuanto tiempo pase. Antes eso significaba que buscar ese codigo podia mostrar datos
// desactualizados (cliente/mensajero vacios aunque ya estuvieran asignados en Supabase) hasta
// que alguien recargara la pagina a mano -- confuso para operadores y para responder consultas
// de clientes (caso real: Luis). Ahora, cuando el buscador tiene algo que parece un codigo real
// (6+ digitos, soporta pegar varios de una vez via el modo de busqueda masiva), se va a buscar
// ese/esos codigo(s) fresco directo a Supabase -- aparte del periodo activo -- y se
// actualiza/agrega en la lista local, asi buscar un codigo siempre muestra el dato real.
useEffect(()=>{
  const candidatosBus=[...new Set(search.split(/[\n,;\s]+/).map(t=>t.trim()).map(t=>/^pgso\d+$/i.test(t)?t.toUpperCase():t).filter(t=>/^(\d{6,}|PGSO\d{6,})$/.test(t)))];
  if(!candidatosBus.length)return;
  const timerBus=setTimeout(async()=>{
    try{
      const eliminadosBus=new Set(lsLoad('envios_eliminados',[]));
      const codigosBuscar=candidatosBus.filter(c=>!eliminadosBus.has(c));
      if(!codigosBuscar.length)return;
      const COLS_BUS='id,codigo,cliente,destinatario,telefono,direccion,comuna,referencia,fecha,estado,mensajero,monto,en_un_cambio,nota,nota_admin,fuente,peso,valor_siniestro,tuvo_siniestro,updated_at,created_at,aviso_tardio,fecha_etiqueta,reprog_fh';
      const LOTE_BUS=200;const lotesBus=[];
      for(let i=0;i<codigosBuscar.length;i+=LOTE_BUS)lotesBus.push(codigosBuscar.slice(i,i+LOTE_BUS));
      const resultadosBus=await Promise.all(lotesBus.map(function(lote){return db.from('envios').select(COLS_BUS).neq('estado','eliminado').in('codigo',lote);}));
      let dataBus=[];resultadosBus.forEach(function(r){if(!r.error)dataBus=dataBus.concat(r.data||[]);});
      if(!dataBus.length)return;
      const ahoraBus=Date.now();
      setEnvios(prev=>{
        const mapaLocal={};prev.forEach(e=>{mapaLocal[e.codigo]=e;});
        dataBus.forEach(function(sb){
          const local=mapaLocal[sb.codigo];
          const edicionReciente=edicionesRecientesRef.current[sb.codigo];
          const usarLocalReciente=edicionReciente&&(ahoraBus-edicionReciente.ts)<10000;
          mapaLocal[sb.codigo]={id:(local&&local.id)||sb.id,codigo:sb.codigo,cliente:sb.cliente||'',destinatario:sb.destinatario||'',telefono:sb.telefono||'',direccion:sb.direccion||'',comuna:sb.comuna||'',referencia:sb.referencia||'',fecha:sb.fecha||fechaHoyCL(),estado:usarLocalReciente?edicionReciente.estado:(sb.estado||'en_bodega'),mensajero:usarLocalReciente?edicionReciente.mensajero:(sb.mensajero||''),monto:sb.monto||0,enUnCambio:sb.en_un_cambio||false,nota:sb.nota||'',nota_admin:sb.nota_admin||'',fuente:sb.fuente||'propio',peso:sb.peso||null,valor_siniestro:sb.valor_siniestro||null,tuvo_siniestro:sb.tuvo_siniestro||false,created_at:sb.created_at||null,updated_at:sb.updated_at||null,aviso_tardio:sb.aviso_tardio||false,fecha_etiqueta:sb.fecha_etiqueta||null,reprog_fh:!!sb.reprog_fh,historial:(local&&local.historial)||[{fecha:sb.created_at,estado:sb.estado,nota:'Desde Supabase'}],_synced:true};
        });
        return Object.values(mapaLocal);
      });
    }catch(eBuscar){console.warn('Error refrescando códigos buscados:',eBuscar.message);}
  },500);
  return()=>clearTimeout(timerBus);
},[search]);
function cargarHistorialReal(codigo){
  if(!codigo){setHistorialReal([]);return;}
  setCargandoHistorial(true);
  // gestion_lat/gestion_lng/gestion_precision_m/gestion_distancia_m/gestion_verificada (Fase 1):
  // evidencia geo-verificada de Reprogramado -- se pide acá para poder mostrar, junto a cada
  // entrada del historial, qué tan lejos quedó el mensajero del domicilio real y un link a Maps
  // (Luis pidió poder auditar esto visualmente, no solo confiar en el booleano).
  db.from('historial_envios').select('id,estado,fh,nota,usuario,canal,created_at,gestion_lat,gestion_lng,gestion_precision_m,gestion_distancia_m,gestion_verificada').eq('codigo_envio',codigo).order('created_at',{ascending:false}).then(function(res){
    setHistorialReal((res&&res.data)||[]);
    setCargandoHistorial(false);
  }).catch(function(){setHistorialReal([]);setCargandoHistorial(false);});
}
useEffect(()=>{cargarHistorialReal(detalleEnvio&&detalleEnvio.codigo);},[detalleEnvio&&detalleEnvio.codigo]);
const _useSF=useState(''),fichaEstado=_useSF[0],setFichaEstado=_useSF[1];// '' | 'cargando' | 'no'
const _useSFocup=useState(false),fichaOcupada=_useSFocup[0],setFichaOcupada=_useSFocup[1];
useEffect(()=>{
  if(!soloFicha||!soloFicha.codigo)return;
  let vivo=true;setFichaEstado('cargando');setDetalleEnvio(null);setEdicionesCampo({});
  db.from('envios').select('*').eq('codigo',soloFicha.codigo).maybeSingle().then(function(r){
    if(!vivo)return;
    if(!r||r.error||!r.data){setFichaEstado('no');return;}
    const sb=r.data;const fila=Object.assign({},sb,{cliente:sb.cliente||'',destinatario:sb.destinatario||'',telefono:sb.telefono||'',direccion:sb.direccion||'',comuna:sb.comuna||'',referencia:sb.referencia||'',mensajero:sb.mensajero||'',nota:sb.nota||'',nota_admin:sb.nota_admin||'',monto:sb.monto||0,enUnCambio:sb.en_un_cambio||false,fuente:sb.fuente||'propio',historial:[{fecha:sb.created_at,estado:sb.estado,nota:'Desde Supabase'}],_synced:true});
    setEnvios([fila]);setDetalleEnvio(fila);setFichaEstado('');
  },function(){if(vivo)setFichaEstado('no');});
  return()=>{vivo=false;};
},[soloFicha&&soloFicha.codigo]);
// Relee el envío después de un cambio para mostrar lo que realmente quedó guardado en la base.
async function releerFicha(cod){
  try{const r=await db.from('envios').select('estado,mensajero,nota,reprog_fh').eq('codigo',cod).maybeSingle();
    if(r&&r.data){const d={estado:r.data.estado,reprog_fh:!!r.data.reprog_fh,mensajero:r.data.mensajero||'',nota:r.data.nota||''};
      setDetalleEnvio(prev=>prev&&prev.codigo===cod?Object.assign({},prev,d):prev);setEnvios(prev=>prev.map(e=>e.codigo===cod?Object.assign({},e,d):e));
      if(soloFicha&&soloFicha.onCambio)soloFicha.onCambio(cod,r.data.estado);}}catch(_e){}
  setFotosReloadKey(k=>k+1);setTimeout(()=>cargarHistorialReal(cod),400);
}
function cerrarFicha(){setDetalleEnvio(null);if(soloFicha&&soloFicha.onClose)soloFicha.onClose();}
// Asignar mensajero desde la ficha: misma regla que el selector de la tabla (pasa a En ruta y queda en el historial).
function asignarDesdeFicha(val){
  const e=detalleEnvio;if(!e||val===(e.mensajero||''))return;
  const nuevoEstado=val?'en_ruta':e.estado;
  if(val&&nuevoEstado!==e.estado&&!window.__app.transicionPermitidaAdmin(e.estado,'en_ruta',false)){toast(e.codigo+': '+window.__app.motivoTransicionBloqueada(e.estado,'en_ruta'));return;}
  pedirConfirmacionCambio('Mensajero',e.mensajero||'Sin asignar',(val||'Sin asignar')+(nuevoEstado!==e.estado?' · pasa a '+estadoInfo(nuevoEstado).label:''),async()=>{
    setFichaOcupada(true);
    const r=await conReintento(()=>db.from('envios').update({mensajero:val,estado:nuevoEstado}).eq('codigo',e.codigo));
    if(r.ok&&val)await sbRegistrarHistorial(e.codigo,nuevoEstado,'Asignado a '+val+' desde panel admin',usuario?.nombre||'Admin','panel_admin');
    toast(r.ok?'✓ Mensajero actualizado':textoErrorGuardado(r,e.codigo));
    await releerFicha(e.codigo);setFichaOcupada(false);
  });
}
function estadoDesdeFicha(val){
  const e=detalleEnvio;if(!e||val===e.estado)return;
  pedirConfirmacionCambio('Estado',estadoInfo(e.estado).label,estadoInfo(val).label,async()=>{setFichaOcupada(true);await cambiarEstado(new Set([e.id]),val);await releerFicha(e.codigo);setFichaOcupada(false);});
}
function barraFicha(){
  const e=detalleEnvio;const est=estadosEditables.some(x=>x.val===e.estado);
  const lab={fontSize:12,fontWeight:700,color:'#5a5d4a',marginBottom:5,display:'block'},sel={width:'100%',margin:0,fontSize:14,fontWeight:700,padding:'10px 12px'};
  const lista=mensajerosActivos.some(m=>m.nombre===e.mensajero)||!e.mensajero?mensajerosActivos:[{id:'act',nombre:e.mensajero}].concat(mensajerosActivos);
  return React.createElement('div',{style:{marginBottom:14,padding:'14px 16px',borderRadius:14,background:'#fffdf6',border:'1px solid rgba(200,168,75,.5)',opacity:fichaOcupada?.6:1,pointerEvents:fichaOcupada?'none':'auto'}},
    React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,marginBottom:10}},React.createElement('b',{style:{fontSize:15,color:'#23271b'}},'Gestionar'),React.createElement('span',{style:{fontSize:12,color:'#6b6a58'}},fichaOcupada?'Guardando…':'Cada cambio pide confirmación y queda en el historial')),
    React.createElement('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:12}},
      React.createElement('label',null,React.createElement('span',{style:lab},'Mensajero'),React.createElement('select',{className:'form-input',style:sel,value:e.mensajero||'',onChange:ev=>asignarDesdeFicha(ev.target.value)},React.createElement('option',{value:''},'Sin asignar'),lista.map(m=>React.createElement('option',{key:m.id,value:m.nombre},m.nombre.replace(/,\s*/g,' '))))),
      React.createElement('label',null,React.createElement('span',{style:lab},'Estado'),React.createElement('select',{className:'form-input',disabled:!est,title:est?undefined:'Este estado solo lo puede cambiar un administrador',style:Object.assign({},sel,{color:estadoInfo(e.estado).color}),value:e.estado,onChange:ev=>estadoDesdeFicha(ev.target.value)},(est?estadosEditables:[estadoInfo(e.estado)]).map(x=>React.createElement('option',{key:x.val,value:x.val},x.val===e.estado?estadoInfo(estV(e)).label:x.label))))));
}
// Llega desde el buscador del Mapa de Rutas ("Ver ficha completa" en el pin de un envío
// encontrado): en vez de duplicar el modal de detalle allá, el Mapa solo guarda el código y
// salta a esta pestaña -- acá se busca ese código en la lista local y se abre la MISMA ficha
// de siempre. Si el código todavía no llegó al sync local (recién se creó, o el sync está en
// curso) este efecto reintenta solo porque depende de `envios`: en cuanto aparezca ahí, se abre.
useEffect(()=>{
  if(!codigoInicial)return;
  const match=envios.find(function(e){return e.codigo===codigoInicial;})||filtrados.find(function(e){return e.codigo===codigoInicial;});
  if(match){
    setDetalleEnvio(match);
    if(onCodigoInicialConsumido)onCodigoInicialConsumido();
  }
},[codigoInicial,envios]);
const _useSiniDet=useState([]),siniestroDetalle=_useSiniDet[0],setSiniestroDetalle=_useSiniDet[1];
// Ficha del envío en Gestión de Envíos: antes mostraba los campos en tarjetas de solo lectura
// arriba y, más abajo, un panel aparte 'Editar Campos del Envío' que repetía Código/Dirección/Comuna
// -- Luis pidió que sea una sola vista, sin duplicar información, con todos los campos editables ahí
// mismo. 'edicionesCampo' guarda, por cada campo que se está editando en este momento, su valor en
// borrador (la sola presencia de la clave en el objeto indica que ese campo está en modo edición).
const _useEdicionesCampo=useState({}),edicionesCampo=_useEdicionesCampo[0],setEdicionesCampo=_useEdicionesCampo[1];
useEffect(()=>{if(!detalleEnvio||!detalleEnvio.tuvo_siniestro){setSiniestroDetalle([]);return;}db.from('siniestros').select('*').eq('codigo',detalleEnvio.codigo).order('created_at',{ascending:false}).then(function(res){setSiniestroDetalle((res&&res.data)||[]);}).catch(function(){setSiniestroDetalle([]);});},[detalleEnvio&&detalleEnvio.codigo,detalleEnvio&&detalleEnvio.tuvo_siniestro]);
// FIX 2026-10-03 (Secciones): catálogo de secciones activas (ej. "XXL") que Luis administra
// desde Administración · Secciones -- se carga una sola vez al abrir Gestión de Envíos, no por
// cada ficha, porque son pocas filas y cambian poco. Se usa para el selector "Sección" de la
// ficha del envío (ver CAMPOS_ENVIO_DETALLE/renderCampoEditable más abajo).
const _useSeccionesActivas=useState([]),seccionesActivas=_useSeccionesActivas[0],setSeccionesActivas=_useSeccionesActivas[1];
useEffect(()=>{db.from('secciones_envio').select('nombre').eq('activo',true).order('nombre').then(function(res){setSeccionesActivas(((res&&res.data)||[]).map(function(s){return s.nombre;}));}).catch(function(){setSeccionesActivas([]);});},[]);
function canalInfo(canal){
  if(canal==='sistema_fh')return{label:'Automático 23:58',bg:'rgba(81,64,196,0.12)',color:'#5140c4'};
  if(canal==='app_mensajero')return{label:'📱 App Mensajero',bg:'rgba(46,125,79,0.12)',color:'#2e7d4f'};
  if(canal==='panel_admin')return{label:'🖥 Panel Admin',bg:'rgba(27,58,107,0.12)',color:'#1B3A6B'};
  if(canal==='cliente')return{label:'🌐 Cliente',bg:'rgba(200,168,75,0.15)',color:'#a0842a'};
  return{label:'⚙ Sistema',bg:'rgba(122,125,106,0.12)',color:'#7a7d6a'};
}
const mensajerosActivos=mensajeros.filter(m=>m.activo);const clientesActivos=clientes.filter(c=>c.activo);function importarPDF(file,cliente){
  if(!cliente){toast('⚠ Selecciona un cliente primero');return;}
  setProcesandoPDF(true);
  setProgresoPDF('📄 Leyendo PDF...');
  const reader=new FileReader();
  reader.onload=async e=>{
    try{
      const arrayBuffer=e.target.result;
      if(!window.pdfjsLib){throw new Error('pdf.js no cargado. Recarga la página.');}
      window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const pdfDoc=await conTimeout(window.pdfjsLib.getDocument({data:arrayBuffer}).promise,30000,'cargar documento PDF');
      const totalPags=pdfDoc.numPages;
      setProgresoPDF('📄 PDF cargado · '+totalPags+' páginas · Extrayendo datos...');
      const envios=[];
      for(let i=1;i<=totalPags;i++){
        if(i%10===0||i===1){
            setProgresoPDF('⚙ Procesando página '+i+' / '+totalPags+'...');
            await new Promise(r=>setTimeout(r,0)); // yield al browser para re-render
          }
        try{
          const page=await conTimeout(pdfDoc.getPage(i),20000,'getPage pág '+i);
          // Extraer texto
          const tc=await conTimeout(page.getTextContent(),20000,'getTextContent pág '+i);
          const lineas=[];
          let lastY=-1,linea='';
          tc.items.forEach(it=>{
            const y=Math.round(it.transform[5]);
            if(lastY!==-1&&Math.abs(y-lastY)>3){lineas.push(linea.trim());linea='';}
            linea+=it.str;
            lastY=y;
          });
          if(linea.trim())lineas.push(linea.trim());
          const texto=lineas.filter(l=>l).join('\n');
          // Parsear campos
          let codigo='',destinatario='',direccion='',referencia='',comuna='',fecha=fechaHoyCL(),zona='';
          const meses={ENE:'01',FEB:'02',MAR:'03',ABR:'04',MAY:'05',JUN:'06',JUL:'07',AGO:'08',SEP:'09',OCT:'10',NOV:'11',DIC:'12'};
          // Palabras clave que NO son comunas
          const NO_COMUNA=/^(RESIDENCIAL|FLEX|ANILLO|DISTRIBUIDOR|PUNTO|Pack|Venta|Envio|Avenida|Quilicura|Recorta|Color|Unidad|Led|ZONA|SECTOR|NORTE|SUR|ESTE|ORIENTE|PONIENTE|CENTRO)/i;
          let flexIdx=-1;
          lineas.forEach((l,idx)=>{
            // Código
            const mCod=l.match(/Envio[:\s]+(\d[\d\s]{5,})/i);
            if(mCod&&!codigo)codigo=mCod[1].replace(/\s+/g,'');
            // Fecha
            const mFecha=l.match(/(\d{2})\s+(ENE|FEB|MAR|ABR|MAY|JUN|JUL|AGO|SEP|OCT|NOV|DIC)/i);
            if(mFecha){fecha=new Date().getFullYear()+'-'+(meses[mFecha[2].toUpperCase()]||'01')+'-'+mFecha[1];}
            // Marcar índice de FLEX
            if(/FLEX/i.test(l))flexIdx=idx;
            // ANILLO: marcar zona
            if(/^ANILLO/i.test(l))zona=l.trim();
            // Dirección
            const mDir=l.match(/^Direcci[oó]n[:\s]+(.+)/i);
            if(mDir&&!direccion)direccion=mDir[1].trim();
            // Referencia
            const mRef=l.match(/^Referencia[:\s]+(.+)/i);
            if(mRef){let rv=mRef[1].replace(/^Referencia[:\s]*/i,'').trim();if(rv)referencia=referencia?referencia+' '+rv:rv;}
            // Destinatario
            const mDest=l.match(/^Destinatario[:\s]+(.+)/i);
            if(mDest&&!destinatario)destinatario=mDest[1].replace(/\([^)]*\)/g,'').trim();
          });
          // Buscar comuna: primera línea TODO MAYÚSCULAS después de FLEX que no sea keyword
          // Funciona con y sin ANILLO porque en ambos casos la comuna viene después de FLEX
          if(flexIdx>=0&&!comuna){
            for(let ci=flexIdx+1;ci<lineas.length&&ci<flexIdx+8;ci++){
              const c=lineas[ci]?.trim()||'';
              if(!c)continue;
              const esMayus=c===c.toUpperCase()&&/[A-ZÁÉÍÓÚÑ]/.test(c);
              if(esMayus&&c.length>3&&!NO_COMUNA.test(c)&&!/^\d/.test(c)){
                // Evitar duplicar (PUDAHUEL PUDAHUEL → tomar solo 1)
                // Si la siguiente igual también es la misma, tomamos esta
                comuna=c;
                break;
              }
              // Si encontramos ANILLO, la siguiente línea válida es la comuna
              if(/^ANILLO/i.test(c)){
                for(let ci2=ci+1;ci2<lineas.length&&ci2<ci+4;ci2++){
                  const c2=lineas[ci2]?.trim()||'';
                  if(c2&&c2===c2.toUpperCase()&&c2.length>3&&!NO_COMUNA.test(c2)&&!/^\d/.test(c2)){
                    comuna=c2;break;
                  }
                }
                if(comuna)break;
              }
              // Si llegamos a Direccion, paramos
              if(/^Direcci/i.test(c))break;
            }
          }
          // Etiqueta del sitio propio de DMT (otro formato; ver leerEtiquetasDMT en index.html)
          let telefonoEt='';const dmt=(window.__app.leerEtiquetasDMT(tc.items)||[])[0];
          if(dmt){codigo=dmt.codigo;destinatario=dmt.destinatario;direccion=dmt.direccion;referencia=dmt.referencia;comuna=dmt.comuna;telefonoEt=dmt.telefono;}
          if(!comuna)console.warn('PDF Flex: no se detecto comuna en pagina '+i+' (codigo '+codigo+'). Lineas extraidas:',lineas);
          if(!codigo)continue;
          // Renderizar página como imagen
          let foto_etiqueta=null;
          if(i<=totalPags){
            try{
              const vp=page.getViewport({scale:1.5});
              const cv=document.createElement('canvas');
              cv.width=vp.width;cv.height=vp.height;
              await conTimeout(page.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise,15000,'render pág '+i);
              foto_etiqueta=cv.toDataURL('image/jpeg',0.72);
              cv.width=0;cv.height=0; // liberar memoria
              foto_etiqueta=await subirFotoStorage(foto_etiqueta,codigo,'etq','etiquetas');
            }catch(re){console.warn('Error render pág '+i,re);}
          }
          envios.push({
            id:Date.now()+i,
            codigo,cliente,destinatario,direccion,referencia,
            comuna:matchComuna(comuna.toUpperCase()),zona,telefono:telefonoEt,fecha,
            estado:'en_bodega',mensajero:'',monto:0,
            nota:referencia?'Ref: '+referencia:'',
            fuente:'externo',foto_etiqueta,
            historial:[{fecha:new Date().toISOString(),estado:'en_bodega',nota:'PDF Flex · '+cliente}]
          });
        }catch(pe){console.warn('Error página '+i+':',pe.message);}
      }
      if(!envios.length){toast('⚠ No se encontraron envíos en el PDF');setProcesandoPDF(false);setProgresoPDF('');return;}
      const conFoto=envios.filter(e=>e.foto_etiqueta).length;
      setProgresoPDF('✅ Listo · '+envios.length+' envíos · '+conFoto+' con foto');
      setPdfPreview({envios,cliente,total:envios.length,conFoto});
      setProcesandoPDF(false);
      setProgresoPDF('');
    }catch(err){
      toast('⚠ Error procesando PDF: '+err.message);
      setProcesandoPDF(false);setProgresoPDF('');
    }
  };
  reader.readAsArrayBuffer(file);
}
function confirmarImportPDF(){
  if(!pdfPreview)return;
  const nuevos=pdfPreview.envios;
  setEnvios(prev=>{
    const mapaExist={};
    prev.forEach(e=>{mapaExist[e.codigo]=e;});
    const procesados=nuevos.map(n=>{
      if(mapaExist[n.codigo]){
        const exist=mapaExist[n.codigo];
        return{...exist,
          destinatario:exist.destinatario||n.destinatario,
          direccion:exist.direccion||n.direccion,
          comuna:exist.comuna||n.comuna,
          cliente:exist.cliente||n.cliente,
          referencia:exist.referencia||n.referencia,
          nota:exist.nota||n.nota,
        };
      }
      return n;
    });
    const codigosNuevos=new Set(nuevos.map(n=>n.codigo));
    const soloLocales=prev.filter(e=>!codigosNuevos.has(e.codigo));
    // Sync a Supabase en background
    (async()=>{
      // Antes un error de upsert acá quedaba completamente silencioso: el envío se veía
      // "importado" en pantalla (queda en el estado local) pero nunca llegaba a Supabase, sin
      // ningún aviso al admin. Ahora se juntan los códigos que fallaron y se avisa con un toast
      // al terminar, para no perder envíos importados sin que nadie se entere.
      const codigosFallidos=[];
      // 04-12-2026: si el código ya existe en la base (aunque no esté cargado en pantalla), recargar el PDF
      // solo actualiza los datos de la etiqueta: nunca el estado, el mensajero ni la fecha (caso MR SHENG).
      const yaEnBase=new Set();
      // 15-12-2026: si no se puede verificar qué códigos ya existen, NO se guarda nada (antes seguía y el upsert
      // podía devolver a En Bodega piezas ya entregadas).
      try{const cods=procesados.map(x=>x.codigo);for(let k=0;k<cods.length;k+=200){const r=await db.from('envios').select('codigo,fuente').in('codigo',cods.slice(k,k+200));if(r.error)throw r.error;(r.data||[]).forEach(x=>yaEnBase.add(x.codigo));}}
      catch(_e){toast('No se pudo verificar el PDF contra la base. No se guardó nada; vuelve a cargarlo.');return;}
      for(const e of procesados){
        try{
          if(yaEnBase.has(e.codigo)){
            // 15-12-2026: pieza ya recibida -> no se pisa; solo se completan campos vacíos.
            const cur=(await db.from('envios').select('destinatario,direccion,comuna,referencia,cliente,foto_etiqueta').eq('codigo',e.codigo).maybeSingle()).data||{};
            const datos={};['destinatario','direccion','comuna','referencia','cliente'].forEach(k=>{if(e[k]&&!cur[k])datos[k]=e[k];});if(e.foto_etiqueta&&!cur.foto_etiqueta)datos.foto_etiqueta=e.foto_etiqueta;
            if(Object.keys(datos).length){const _u=await db.from('envios').update(datos).eq('codigo',e.codigo);if(_u&&_u.error)throw _u.error;}
            continue;
          }
          const upsertData={codigo:e.codigo,cliente:e.cliente||'',destinatario:e.destinatario||'',telefono:e.telefono||'',direccion:e.direccion||'',comuna:e.comuna||'',referencia:e.referencia||'',fecha:e.fecha||fechaHoyCL(),estado:e.estado||'en_bodega',mensajero:e.mensajero||'',monto:0,en_un_cambio:false,nota:e.nota||'',fuente:'externo'};
          if(e.foto_etiqueta)upsertData.foto_etiqueta=e.foto_etiqueta;
          const _up=await db.from('envios').upsert(upsertData,{onConflict:'codigo',ignoreDuplicates:true});if(_up&&_up.error)throw _up.error;
          sbRegistrarHistorial(e.codigo,upsertData.estado,'Importado por PDF (admin)',usuario?.nombre||'Admin','panel_admin');
        }catch(err){
          codigosFallidos.push(e.codigo);
          console.warn('Error al sincronizar envío importado por PDF:',e.codigo,err.message);
        }
      }
      if(codigosFallidos.length>0){
        toast('⚠ '+codigosFallidos.length+' envío(s) del PDF no se pudieron guardar en la nube: '+codigosFallidos.slice(0,5).join(', ')+(codigosFallidos.length>5?'...':'')+'. Reintenta sincronizar.');
      }
    })();
    return[...soloLocales,...procesados];
  });
  const nuevosCount=pdfPreview.envios.filter(n=>{const local=lsLoad('gestion_envios',[]);return!local.find(e=>e.codigo===n.codigo);}).length;
  toast(`✓ PDF procesado: ${pdfPreview.total} envíos · ${nuevosCount} nuevos · ${pdfPreview.total-nuevosCount} actualizados · Cliente: ${pdfPreview.cliente}`);
  setPdfPreview(null);
  setShowPDFModal(false);
  setClientePDF('');
}
// FIX 05-11-2026: Supabase NO lanza excepción cuando la base rechaza el cambio (devuelve {error}).
// Antes esto se tomaba como éxito: el panel mostraba "✓" y dejaba una línea en el historial, pero
// el cambio no quedaba guardado (caso Yohana: entregado → en ruta bloqueado por la base).
// Ahora un {error} cuenta como fallo; si es un rechazo de regla (no de red) no se reintenta.
function _esRechazoRegla(msg,code){return code==='P0001'||code==='42501'||code==='23514'||/TRANSICION_NO_PERMITIDA|SIN_PERMISO|row-level security|violates/i.test(msg||'');}
function textoErrorGuardado(r,codigo){var m=(r&&r.error)||'';if(/TRANSICION_NO_PERMITIDA/.test(m)){var mm=m.match(/TRANSICION_NO_PERMITIDA:\s*(\w+)\s*->\s*(\w+)/);var ei=window.__app.estadoInfo;var de=mm?(ei?ei(mm[1]).label:mm[1]):'';var a=mm?(ei?ei(mm[2]).label:mm[2]):'';return '⚠️ '+(codigo?codigo+': ':'')+'no se guardó. La base no permite pasar de '+de+' a '+a+'. Usa "Corregir estado" (requiere permiso de corrección).';}if(/row-level security|SIN_PERMISO|42501/.test(m))return '⚠️ '+(codigo?codigo+': ':'')+'no se guardó: tu usuario no tiene permiso para este cambio.';return '⚠️ '+(codigo?codigo+' ':'')+'no se pudo guardar en el servidor — reintenta con mejor señal'+(m?' ('+m.slice(0,120)+')':'');}
async function conReintento(fn,intentos){if(intentos===void 0){intentos=3;}let ultimo='';for(let i=0;i<intentos;i++){try{const res=await fn();if(res&&res.error){ultimo=res.error.message||String(res.error);if(_esRechazoRegla(ultimo,res.error.code)){console.warn('Supabase rechazó el cambio:',ultimo);return{ok:false,error:ultimo,rechazo:true};}throw new Error(ultimo);}return{ok:true};}catch(err){ultimo=(err&&err.message)||ultimo;console.warn('Supabase sync error (intento '+(i+1)+'/'+intentos+'):',ultimo);if(i<intentos-1){await new Promise(r=>setTimeout(r,600*(i+1)));}}}return{ok:false,error:ultimo};}
// FIX 2026-09-19 (raiz del bug de 'cambio de estado que no hace nada'): 'envios' es un cache
// general acotado a los ~1000 envios mas recientes por fecha de despacho (para no recargar
// miles de filas en memoria/DOM -- ver Sync inicial). Un envio con muchos dias de antiguedad
// puede quedar fuera de ese cache aunque se siga viendo y gestionando hoy (la vista 'Gestionado
// en el periodo' lo trae con su propia consulta, independiente de 'envios'). Antes, CUALQUIER
// accion que hiciera 'envios.filter(e=>ids.has(e.id))' para reconstruir el envio a partir de un
// id simplemente no encontraba nada para esas filas -- y como no hay ids sueltos sin una fila
// real detras, el resultado era una accion que no hacia NADA, sin ningun error. Esta funcion la
// usan todas esas acciones (cambiar estado, asignar mensajero, eliminar, imprimir etiquetas):
// busca primero en 'envios' y, para lo que falte, en 'filtrados' (lo que se esta mostrando en
// pantalla ahora mismo) -- entre ambas siempre está la fila real que originó la acción.
function resolverEnviosPorId(idsBuscados){
  const origen=new Map();
  for(const e of envios){if(idsBuscados.has(e.id))origen.set(e.id,e);}
  for(const e of filtrados){if(idsBuscados.has(e.id)&&!origen.has(e.id))origen.set(e.id,e);}
  return Array.from(origen.values());
}

// ── BITÁCORA DE ACCIONES MASIVAS (NUEVO 05-10-2026) ─────────────────────────────────────────────
// Incidente del 05-10-2026: 1.545 envíos pasaron a Retorno desde el panel y NO quedó registrado en
// ninguna parte quién lanzó la acción, con qué selección ni con qué filtros -- solo se pudo
// reconstruir a medias con los logs del servidor. Desde ahora, toda acción que toque 2 o más
// envíos de una vez (cambio de estado, asignación de mensajero, cambio de cliente) escribe ANTES
// de ejecutarse una fila en la tabla 'acciones_masivas_log' con: quién, qué, cuántos, en qué
// estado/cliente estaban, qué filtros había en pantalla, la lista completa de códigos y el
// contexto técnico del click (si fue un click real de mouse/teclado o uno generado por un
// programa, si la pestaña estaba visible y con foco, versión de la app). Si la fila no se puede
// guardar, la acción masiva NO se ejecuta (mismo criterio que el log de "Eliminar permanente").
// Al terminar se anota cuántos se procesaron; si la pestaña se cierra a medias, la fila queda en
// 'iniciada' con el último avance conocido. Se consulta en pantalla con el botón "Acciones masivas".
function contextoAccionMasiva(ev){
  const c={};
  try{
    c.clickReal=ev&&typeof ev.isTrusted==='boolean'?ev.isTrusted:(ev&&ev.nativeEvent&&typeof ev.nativeEvent.isTrusted==='boolean'?ev.nativeEvent.isTrusted:null);
    c.tipoEvento=ev&&ev.type?ev.type:null;
    c.dispositivoPuntero=ev&&ev.nativeEvent&&ev.nativeEvent.pointerType?ev.nativeEvent.pointerType:null;
    c.navegadorAutomatizado=!!navigator.webdriver;
    c.pestanaVisible=document.visibilityState;
    c.conFoco=document.hasFocus();
    c.userAgent=navigator.userAgent;
    c.versionApp=window.__MODULES_VERSION||null;
    c.ventana=window.innerWidth+'x'+window.innerHeight;
    c.horaLocal=new Date().toString();
  }catch(_e){}
  return c;
}
// Devuelve el id de la fila creada, null si no hacía falta registrar (menos de 2 envíos), o
// false si NO se pudo registrar (en ese caso quien llama debe abortar la acción).
async function registrarAccionMasiva(accion,valorNuevo,afectados,ctx){
  if(!afectados||afectados.length<2)return null;
  try{
    const porEstado={},porCliente={};let fMin='',fMax='';
    afectados.forEach(e=>{
      porEstado[e.estado||'']=(porEstado[e.estado||'']||0)+1;
      porCliente[e.cliente||'']=(porCliente[e.cliente||'']||0)+1;
      if(e.fecha){if(!fMin||e.fecha<fMin)fMin=e.fecha;if(!fMax||e.fecha>fMax)fMax=e.fecha;}
    });
    let email=null;
    try{const s=await db.auth.getSession();email=(s&&s.data&&s.data.session&&s.data.session.user&&s.data.session.user.email)||null;}catch(_e){}
    const fila={usuario:(usuario&&usuario.nombre)||'Admin',email:email,modulo:'gestion_envios',accion:accion,valor_nuevo:valorNuevo||null,cantidad:afectados.length,
      desglose:{porEstado:porEstado,porCliente:porCliente,fechaMin:fMin,fechaMax:fMax},
      filtros:{periodo:periodo,mesFiltro:mesFiltro,desde:desde,hasta:hasta,estado:filtroEst,cliente:filtroCli,mensajero:filtroMen,tipo:filtroFuente,busqueda:String(search||'').slice(0,500),totalEnPantalla:filtrados.length,seleccionados:selected.size},
      codigos:afectados.map(e=>e.codigo),contexto:ctx||contextoAccionMasiva(null)};
    const r=await db.from('acciones_masivas_log').insert(fila).select('id').single();
    if(r.error||!r.data)throw (r.error||new Error('sin id'));
    return r.data.id;
  }catch(err){
    console.error('registrarAccionMasiva: no se pudo guardar la bitácora',err&&err.message);
    return false;
  }
}
async function avanzarAccionMasiva(logId,procesados,fallidos,terminada){
  if(!logId)return;
  try{
    const upd={procesados:procesados||0,fallidos:fallidos||0};
    if(terminada){upd.estado=(fallidos||0)>0?'terminada_con_fallas':'terminada';upd.terminado_en=new Date().toISOString();}
    await db.from('acciones_masivas_log').update(upd).eq('id',logId);
  }catch(_e){}
}
async function abrirBitacoraAcciones(){
  setBitacoraOpen(true);setBitacoraRows(null);
  try{
    const r=await db.from('acciones_masivas_log').select('id,created_at,usuario,email,accion,valor_nuevo,cantidad,desglose,filtros,contexto,estado,procesados,fallidos,terminado_en').order('created_at',{ascending:false}).limit(200);
    if(r.error)throw r.error;
    setBitacoraRows(r.data||[]);
  }catch(err){setBitacoraRows([]);toast('No se pudo cargar la bitácora: '+(err&&err.message||''));}
}
function descargarBitacoraAccion(row){
  db.from('acciones_masivas_log').select('*').eq('id',row.id).single().then(r=>{
    if(r.error||!r.data){toast('No se pudo descargar el detalle');return;}
    const d=r.data;
    exportToExcel('Accion_masiva_'+d.id,[
      {name:'Resumen',headers:['Campo','Valor'],rows:[['ID',d.id],['Fecha',String(d.created_at)],['Usuario',d.usuario||''],['Email',d.email||''],['Acción',d.accion],['Valor nuevo',d.valor_nuevo||''],['Cantidad',d.cantidad],['Procesados',d.procesados],['Fallidos',d.fallidos],['Estado',d.estado],['Terminó',String(d.terminado_en||'')],['Estados previos',JSON.stringify((d.desglose||{}).porEstado||{})],['Clientes',JSON.stringify((d.desglose||{}).porCliente||{})],['Filtros en pantalla',JSON.stringify(d.filtros||{})],['Contexto del click',JSON.stringify(d.contexto||{})]]},
      {name:'Códigos',headers:['#','Código'],rows:(d.codigos||[]).map((c,i)=>[i+1,c])}
    ]);
  });
}
async function cambiarEstado(ids,nuevoEstado,nota,onProgreso){if(nota===void 0){nota='';}let _okCE=0,_failCE=0;
let enviosAfectados=resolverEnviosPorId(ids);
if(enviosAfectados.length===0){console.error('cambiarEstado: no se encontro ningun envio para los ids dados (esto no deberia pasar)',Array.from(ids));return;}
{const _tpa=window.__app.transicionPermitidaAdmin,_mtb=window.__app.motivoTransicionBloqueada;const _bloq=enviosAfectados.filter(e=>e.estado!==nuevoEstado&&!_tpa(e.estado,nuevoEstado,esSuperAdmin||_puedeCorr));const _igual=enviosAfectados.filter(e=>e.estado===nuevoEstado);if(_bloq.length||_igual.length){const _fuera=new Set([..._bloq,..._igual].map(e=>e.id));enviosAfectados=enviosAfectados.filter(e=>!_fuera.has(e.id));ids=new Set(Array.from(ids).filter(id=>!_fuera.has(id)));if(_bloq.length&&_puedeCorr){const _desc=(_bloq.length===1?('Envío '+_bloq[0].codigo+': '+estadoInfo(_bloq[0].estado).label):(_bloq.length+' envíos'))+' → '+estadoInfo(nuevoEstado).label+'. Este cambio está fuera del orden normal de estados.';const _mot=await pedirMotivoCorreccion(_desc);if(_mot){let _okC=0,_failC=0;const _hechos=new Set();for(const e of _bloq){try{const rr=await db.rpc('corregir_estado',{p_codigo:e.codigo,p_nuevo:nuevoEstado,p_motivo:_mot});if(rr.error)throw rr.error;_okC++;_hechos.add(e.id);if(nuevoEstado==='siniestro'&&window.__app&&window.__app.registrarSiniestro){try{await window.__app.registrarSiniestro(e.codigo,e.mensajero||'',_mot);}catch(_s){}}}catch(errC){_failC++;console.warn('corregir_estado',e.codigo,errC&&errC.message);}}if(_okC)setEnvios(prev=>prev.map(e=>_hechos.has(e.id)?{...e,estado:nuevoEstado,historial:[...(e.historial||[]),crearEntradaHistorial(nuevoEstado,'Corrección: '+_mot,usuario?.nombre||'Admin')]}:e));toast(_failC?('Corregidos '+_okC+' de '+_bloq.length+' · '+_failC+' no se pudieron guardar, reintenta'):('Corrección guardada: '+_okC+' envío'+(_okC!==1?'s':'')+' → '+estadoInfo(nuevoEstado).label));}else toast('Corrección cancelada: no se cambió ningún estado');}else if(_bloq.length)toast(_bloq.length===1?(_bloq[0].codigo+': '+_mtb(_bloq[0].estado,nuevoEstado)):(_bloq.length+' envíos no cambiaron de estado: '+_mtb(_bloq[0].estado,nuevoEstado)+(_bloq.some(e=>e.estado!==_bloq[0].estado)?' (y otros)':'')));if(enviosAfectados.length===0){if(!_bloq.length)toast('Los envíos ya están en '+estadoInfo(nuevoEstado).label);return{ok:0,fail:_bloq.length};}}}
setEnvios(prev=>{const idsEnPrev=new Set(prev.map(e=>e.id));const actualizados=prev.map(e=>{if(!ids.has(e.id))return e;const notaFinal=nota||`Estado cambiado a ${estadoInfo(nuevoEstado).label}`+(e.mensajero?` (mensajero: ${e.mensajero.replace(/,\s*/g,' ')})`:'');return{...e,estado:nuevoEstado,reprog_fh:nuevoEstado==='reprogramado'&&(e.estado==='reprogramado'?!!e.reprog_fh:window.esHoraFH()),mensajero:nuevoEstado==='sin_asignar'?'':e.mensajero,historial:[...e.historial,crearEntradaHistorial(nuevoEstado,notaFinal,usuario?.nombre||'Admin')]};});const faltantes=enviosAfectados.filter(e=>!idsEnPrev.has(e.id)).map(e=>{const notaFinal=nota||`Estado cambiado a ${estadoInfo(nuevoEstado).label}`+(e.mensajero?` (mensajero: ${e.mensajero.replace(/,\s*/g,' ')})`:'');return{...e,estado:nuevoEstado,reprog_fh:nuevoEstado==='reprogramado'&&(e.estado==='reprogramado'?!!e.reprog_fh:window.esHoraFH()),mensajero:nuevoEstado==='sin_asignar'?'':e.mensajero,historial:[...(e.historial||[]),crearEntradaHistorial(nuevoEstado,notaFinal,usuario?.nombre||'Admin')]};});return faltantes.length?[...actualizados,...faltantes]:actualizados;});setSelected(new Set());toast(`✓ ${ids.size} envío${ids.size>1?'s':''} → ${estadoInfo(nuevoEstado).label}`);for(const e of enviosAfectados){const r=await conReintento(()=>db.from('envios').upsert({codigo:e.codigo,cliente:e.cliente||'',destinatario:e.destinatario||'',telefono:e.telefono||'',direccion:e.direccion||'',comuna:e.comuna||'',referencia:e.referencia||'',fecha:e.fecha||fechaHoyCL(),estado:nuevoEstado,mensajero:nuevoEstado==='sin_asignar'?'':e.mensajero,monto:e.monto||0,en_un_cambio:e.enUnCambio||false,nota:nota||e.nota||'',fuente:e.fuente||'propio'},{onConflict:'codigo'}));if(r.ok){_okCE++;sbRegistrarHistorial(e.codigo,nuevoEstado,nota||`Estado cambiado a ${estadoInfo(nuevoEstado).label}`,usuario?.nombre||'Admin','panel_admin');if(nuevoEstado==='siniestro'&&window.__app&&window.__app.registrarSiniestro){try{await window.__app.registrarSiniestro(e.codigo,e.mensajero||'',nota||'');}catch(errSin){console.warn('registrarSiniestro error:',errSin.message);}}}else{_failCE++;toast(textoErrorGuardado(r,e.codigo));}if(typeof onProgreso==='function'){try{onProgreso(_okCE,_failCE);}catch(_eP){}}}return{ok:_okCE,fail:_failCE};}async function asignarMensajero(ev){if(!mensajeroAsignar){toast('Selecciona un mensajero');return;}let ids=selected;let enviosSeleccionados=resolverEnviosPorId(ids);
if(enviosSeleccionados.length===0){console.error('asignarMensajero: no se encontro ningun envio para los ids dados (esto no deberia pasar)',Array.from(ids));return;}
{const _tpa=window.__app.transicionPermitidaAdmin,_mtb=window.__app.motivoTransicionBloqueada;const _bloq=enviosSeleccionados.filter(e=>!_tpa(e.estado,'en_ruta',esSuperAdmin||_puedeCorr));if(_bloq.length){const _fuera=new Set(_bloq.map(e=>e.id));enviosSeleccionados=enviosSeleccionados.filter(e=>!_fuera.has(e.id));ids=new Set(Array.from(ids).filter(id=>!_fuera.has(id)));toast(_bloq.length===1?(_bloq[0].codigo+': '+_mtb(_bloq[0].estado,'en_ruta')):(_bloq.length+' envíos no se asignaron: '+_mtb(_bloq[0].estado,'en_ruta')+(_bloq.some(e=>e.estado!==_bloq[0].estado)?' (y otros)':'')));if(enviosSeleccionados.length===0)return;}}
const _logAsig=await registrarAccionMasiva('asignar_mensajero',mensajeroAsignar,enviosSeleccionados,contextoAccionMasiva(ev&&ev.type?ev:null));
if(_logAsig===false){toast('No se pudo guardar el registro de esta acción masiva — no se asignó ningún envío. Reintenta.');return;}
let _okAsig=0,_failAsig=0;
enviosSeleccionados.forEach(e=>{edicionesRecientesRef.current[e.codigo]={estado:'en_ruta',mensajero:mensajeroAsignar,ts:Date.now()};});setEnvios(prev=>{const idsEnPrev=new Set(prev.map(e=>e.id));const actualizados=prev.map(e=>{if(!ids.has(e.id))return e;return{...e,mensajero:mensajeroAsignar,estado:'en_ruta',historial:[...e.historial,crearEntradaHistorial('en_ruta',`Asignado a ${mensajeroAsignar}`,usuario?.nombre||'Admin')]};});const faltantes=enviosSeleccionados.filter(e=>!idsEnPrev.has(e.id)).map(e=>({...e,mensajero:mensajeroAsignar,estado:'en_ruta',historial:[...(e.historial||[]),crearEntradaHistorial('en_ruta',`Asignado a ${mensajeroAsignar}`,usuario?.nombre||'Admin')]}));return faltantes.length?[...actualizados,...faltantes]:actualizados;});for(const e of enviosSeleccionados){const r=await conReintento(()=>db.from('envios').upsert({codigo:e.codigo,cliente:e.cliente||'',destinatario:e.destinatario||'',telefono:e.telefono||'',direccion:e.direccion||'',comuna:e.comuna||'',referencia:e.referencia||'',fecha:e.fecha||fechaHoyCL(),estado:'en_ruta',mensajero:mensajeroAsignar,monto:e.monto||0,en_un_cambio:e.enUnCambio||false,nota:e.nota||'',fuente:e.fuente||'propio'},{onConflict:'codigo'}));if(r.ok){_okAsig++;sbRegistrarHistorial(e.codigo,'en_ruta','Asignado a '+mensajeroAsignar+' desde panel admin',usuario?.nombre||'Admin','panel_admin');}else{_failAsig++;toast(textoErrorGuardado(r,e.codigo));}if(_logAsig&&(_okAsig+_failAsig)%200===0)avanzarAccionMasiva(_logAsig,_okAsig,_failAsig,false);}await avanzarAccionMasiva(_logAsig,_okAsig,_failAsig,true);setSelected(new Set());setAsignarModal(false);playSound('ruta');toast(`✓ ${ids.size} envío${ids.size>1?'s':''} asignado${ids.size>1?'s':''} a ${mensajeroAsignar} · Sincronizado`);}async function eliminarSeleccionados(){
  if(!esSuperAdmin){toast('Solo el Super Admin puede eliminar envíos');return;}
  const count=selected.size;
  if(!window.confirm(`¿Eliminar PERMANENTEMENTE ${count} envío${count>1?'s':''} de Supabase? Esta acción NO SE PUEDE DESHACER.`))return;
  
  const enviosElim=resolverEnviosPorId(selected);
  if(enviosElim.length===0){console.error('eliminarSeleccionados: no se encontro ningun envio para los ids seleccionados (esto no deberia pasar)',Array.from(selected));return;}

  const codigosElim=enviosElim.map(e=>e.codigo).filter(Boolean);
  const enviosPorCodigo=new Map(enviosElim.map(e=>[e.codigo,e]));

  toast('⏳ Eliminando '+count+' envíos...');

  try{
    /* Eliminar en lotes de 50 para no saturar Supabase. OJO: Supabase/PostgREST no tira error
       si el DELETE afecta 0 filas (ej. el codigo no matchea exactamente por espacios, comillas
       de Excel u otra causa) - "sin error" no es lo mismo que "borrado de verdad". Por eso,
       despues de cada lote, se vuelve a consultar cuales de esos codigos SIGUEN existiendo y
       solo se consideran borrados los que realmente desaparecieron.
       FIX 2026-09-23 (caso PGSO000000504/505/506 -- ver hilo "quien modifico"): antes, un
       "Eliminar permanente" borraba el envio Y su historial en el mismo paso, así que si algo
       se borraba por error (o alguien necesitaba investigarlo despues) no quedaba NINGUN rastro
       en ninguna tabla -- ni que existio, ni quien lo borro, ni cuando. Ahora, ANTES de borrar
       cada lote, se guarda una copia completa de cada envio (con su historial tal cual estaba)
       en envios_eliminados_log, junto con el nombre de quien esta eliminando y la fecha/hora.
       Esa tabla no tiene politica de UPDATE ni DELETE para nadie -- es de solo lectura una vez
       escrita, a proposito. Un envio que por algun motivo no se pudo dejar registrado en el log
       NO se borra en esta pasada (mejor que quede pendiente de reintentar a que desaparezca sin
       dejar rastro otra vez). */
    const BATCH=50;
    let erroresRed=0;
    const sobrevivientes=[];
    const noLogueados=[];
    for(let i=0;i<codigosElim.length;i+=BATCH){
      const lote=codigosElim.slice(i,i+BATCH);

      let historialLote=[];
      try{
        const hist=await db.from('historial_envios').select('*').in('codigo_envio',lote);
        historialLote=hist.data||[];
      }catch(histErr){console.warn('No se pudo leer historial antes de borrar (lote '+(i/BATCH+1)+'):',histErr.message);}
      const historialPorCodigo=new Map();
      historialLote.forEach(h=>{const arr=historialPorCodigo.get(h.codigo_envio)||[];arr.push(h);historialPorCodigo.set(h.codigo_envio,arr);});

      const filasLog=lote.map(cod=>{const e=enviosPorCodigo.get(cod);return{codigo:cod,cliente:(e&&e.cliente)||null,snapshot:e||{},historial_snapshot:historialPorCodigo.get(cod)||[],usuario:usuario?.nombre||'Admin'};});
      const logR=await db.from('envios_eliminados_log').insert(filasLog);
      if(logR.error){
        console.warn('No se pudo guardar el log de auditoria (lote '+(i/BATCH+1)+'), este lote NO se borra:',logR.error.message);
        noLogueados.push(...lote);
        continue;
      }

      const r=await db.from('envios').delete().in('codigo',lote);
      if(r.error){
        erroresRed+=lote.length;
        console.warn('Error lote '+(i/BATCH+1)+':',r.error.message);
        continue;
      }
      try{
        const chk=await db.from('envios').select('codigo').in('codigo',lote);
        const codigosVivos=new Set((chk.data||[]).map(x=>x.codigo));
        lote.forEach(cod=>{if(codigosVivos.has(cod))sobrevivientes.push(cod);});
      }catch(chkErr){console.warn('No se pudo verificar el borrado:',chkErr.message);}
    }
    const codigosBorradosOk=codigosElim.filter(cod=>!sobrevivientes.includes(cod)&&!noLogueados.includes(cod));
    // También borrar de historial_envios (solo lo que sí se confirmó borrado -- ya quedó a salvo en envios_eliminados_log)
    if(codigosBorradosOk.length>0){
      await db.from('historial_envios').delete().in('codigo_envio',codigosBorradosOk);
    }
    // Lista negra local (solo lo confirmado)
    const eliminadosPrev=lsLoad('envios_eliminados',[]);
    lsSave('envios_eliminados',[...new Set([...eliminadosPrev,...codigosBorradosOk])]);
    // Borrar del estado local solo lo confirmado; lo que sobrevivió o no se pudo loguear se deja visible
    const idsBorradosOk=enviosElim.filter(e=>codigosBorradosOk.includes(e.codigo)).map(e=>e.id);
    setEnvios(prev=>prev.filter(e=>!idsBorradosOk.includes(e.id)));
    setSelected(new Set());
    if(noLogueados.length>0){
      toast('⚠ '+codigosBorradosOk.length+' eliminados · '+noLogueados.length+' NO se borraron porque no se pudo guardar su registro de auditoría (reintenta): '+noLogueados.join(', '));
    }else if(sobrevivientes.length>0){
      toast('⚠ '+codigosBorradosOk.length+' eliminados · '+sobrevivientes.length+' NO se pudieron borrar en Supabase (sigue en la base): '+sobrevivientes.join(', '));
    }else if(erroresRed>0){
      toast('⚠ '+(count-erroresRed)+' eliminados · '+erroresRed+' con error de red');
    }else{
      toast('🗑 '+count+' envío'+(count>1?'s':'')+' eliminado'+(count>1?'s':'')+' permanentemente · queda registrado en el log de auditoría');
    }
  }catch(e){
    console.error('Error eliminando:',e);
    toast('⚠ Error: '+e.message);
  }
}

// Descarga un archivo .html real (no solo una ventana de impresión) -- se usa para el export
// "un archivo por cliente" de reagendas, porque el objetivo es poder ADJUNTAR ese archivo en un
// correo o WhatsApp al cliente, no solo verlo/imprimirlo en el momento.
function descargarArchivoHTML(nombreArchivo,contenidoHTML){
  const blob=new Blob([contenidoHTML],{type:'text/html;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=nombreArchivo;document.body.appendChild(a);a.click();
  setTimeout(()=>{document.body.removeChild(a);URL.revokeObjectURL(url);},1500);
}

// Texto fijo que Luis pidió que vaya SIEMPRE en cada HTML que se le manda a un cliente sobre
// piezas en reagenda: deja claro que TransPgso ya hizo 2 intentos demostrables, y que un 3er
// intento requiere que el cliente lo pida expresamente con teléfono o dirección corregidos --
// si no, el caso queda cerrado de nuestra parte.
const AVISO_POLITICA_REINTENTOS='<div class="aviso"><b>Sobre nuestra gestión de entregas:</b> TransPgso realiza <b>2 intentos de entrega demostrables</b> por cada envío, ya sea mediante el registro de la visita al domicilio o mediante el motivo documentado por el cual no fue posible realizar la entrega. Las piezas detalladas en este documento corresponden a envíos que se encuentran actualmente en estado <b>Reprogramado</b>, habiendo agotado o estando en curso de estos intentos.<br/><br/>En caso de necesitar un <b>3er intento de entrega</b>, este debe ser solicitado expresamente por el cliente, indicando la corrección del <b>número de teléfono</b> y/o la <b>dirección correcta</b> de destino. En caso de no contar con esta información actualizada, no será posible realizar un tercer intento y damos por <b>cerrada nuestra gestión</b> respecto a la(s) pieza(s) indicada(s).</div>';

// Exporta un archivo HTML descargable POR CADA CLIENTE con las piezas actualmente atrasadas o
// reprogramadas 2+ veces (según lo que esté filtrado en pantalla), listo para reenviar día a día
// notificando la reagenda y el motivo. Respeta los filtros activos (cliente/mensajero/tipo/búsqueda)
// y, si hay un modo de Atrasados activo, respeta también ese modo; si el modo está en 'off' toma
// igual el combinado (atrasados en ruta + reprogramados repetidos) para no exportar la lista completa
// de envíos por error.
function exportarHTMLPorCliente(){
  const base=filtradosOrdenados.filter(e=>filtroAtrasoModo==='atrasados'?esEnvioAtrasado(e):filtroAtrasoModo==='reprogramados'?esReprogramadoRepetido(e):(esEnvioAtrasado(e)||esReprogramadoRepetido(e)));
  if(base.length===0){toast('⚠ No hay envíos atrasados o reprogramados para exportar con los filtros actuales');return;}
  const porCliente={};
  base.forEach(e=>{const c=e.cliente||'Sin cliente';(porCliente[c]=porCliente[c]||[]).push(e);});
  const motivoDe=e=>(e.nota&&e.nota.trim())||'Reagenda registrada sin motivo detallado por el mensajero.';
  const fechaReporte=new Date().toLocaleDateString('es-CL',{day:'2-digit',month:'2-digit',year:'numeric'});
  const clientesLista=Object.keys(porCliente);
  clientesLista.forEach((cliente,idx)=>{
    const envs=porCliente[cliente];
    const filas=envs.map((e,i)=>`<tr style="background:${i%2===0?'#fff':'#fdf9f2'}">
      <td style="font-family:monospace;font-size:11px;font-weight:700">${e.codigo}</td>
      <td>${e.destinatario||'—'}</td>
      <td>${e.direccion||''}${e.comuna?', '+e.comuna:''}</td>
      <td style="white-space:nowrap">${fmtFecha(e.fecha)}</td>
      <td>${esReprogramadoRepetido(e)?'<span style="color:#8a1d1d;font-weight:700">'+(reprogCount[e.codigo]||2)+'x Reprogramado</span>':'Atrasado en ruta'}</td>
      <td>${motivoDe(e)}</td>
    </tr>`).join('');
    const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<title>Reagendas ${cliente} - ${fechaReporte}</title>
<style>*{box-sizing:border-box;margin:0;padding:0;}body{font-family:Arial,sans-serif;padding:28px;background:#FEF8EA;font-size:13px;color:#2b2e20;}
.hdr{border-bottom:3px solid #C8A84B;padding-bottom:14px;margin-bottom:20px;}
.brand{font-size:22px;font-weight:900;letter-spacing:2px;}
.sub{font-size:12px;color:#7a7d6a;margin-top:4px;}
table{width:100%;border-collapse:collapse;margin-bottom:22px;}thead tr{background:#2b2e20;}
thead th{color:#C8A84B;padding:8px 10px;font-size:10px;letter-spacing:1px;text-transform:uppercase;text-align:left;}
tbody td{padding:8px 10px;border-bottom:1px solid #f0e8d0;font-size:12px;vertical-align:top;}
.aviso{background:#fff;border:1px solid #e2d6ae;border-radius:10px;padding:16px 18px;font-size:12px;line-height:1.65;color:#3a3d2e;}
.aviso b{color:#2b2e20;}
@media print{body{padding:14px;background:#fff;}}</style></head><body>
${window.cabeceraPGSO?window.cabeceraPGSO({tipo:'Aviso de<br>reagenda',numero:fechaReporte,extra:'Cliente: '+cliente}):''}
<table><thead><tr><th>Código</th><th>Destinatario</th><th>Dirección</th><th>Última reagenda</th><th>Situación</th><th>Motivo</th></tr></thead><tbody>${filas}</tbody></table>
${AVISO_POLITICA_REINTENTOS}
</body></html>`;
    const nombreArchivo='Reagenda_'+cliente.replace(/[^a-zA-Z0-9-_]+/g,'_')+'_'+fechaReporte.replace(/\//g,'-')+'.html';
    setTimeout(()=>descargarArchivoHTML(nombreArchivo,html),idx*350);
  });
  toast(`✓ Generando ${clientesLista.length} archivo${clientesLista.length>1?'s':''} HTML (uno por cliente)`);
}

// Situación + motivo real de una pieza no entregada -- se usa en el modal "Detalle completo" de
// Atrasados y en el informe que se exporta desde ahí. Para reprogramados el motivo es la nota que
// dejó el mensajero al reagendar (o el aviso genérico si no dejó nada); para atrasados en ruta no
// existe una nota de reagenda (nunca se marcó), así que se explica que sigue en camino.
function situacionMotivoDe(e){
  if(esReprogramadoAlMenos1Vez(e)){
    return{
      situacion:(reprogCount[e.codigo]||1)+'x Reprogramado',
      motivo:(e.nota&&e.nota.trim())||'Reagenda registrada sin motivo detallado por el mensajero.'
    };
  }
  return{
    situacion:'Atrasado en ruta ('+diasDesdeFecha(e.fecha)+' día'+(diasDesdeFecha(e.fecha)===1?'':'s')+' sin entregar)',
    motivo:'Aún en ruta -- el mensajero no ha marcado entrega ni reagenda para esta pieza. Revisar directamente con el mensajero asignado.'
  };
}

// Descarga un .doc que Word abre directo con la tabla ya formada -- un .doc es en el fondo HTML
// con el namespace de Word declarado en el <html>, así que no hace falta ninguna librería extra
// para generar un Word real desde el navegador (mismo truco que usan la mayoría de los paneles
// administrativos para "Exportar a Word" sin backend).
function descargarArchivoWord(nombreArchivo,contenidoHTML){
  const blob=new Blob(['﻿',contenidoHTML],{type:'application/msword'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=nombreArchivo;document.body.appendChild(a);a.click();
  setTimeout(()=>{document.body.removeChild(a);URL.revokeObjectURL(url);},1500);
}

// Informe general de piezas no entregadas (atrasadas en ruta + reprogramadas repetidas), para el
// botón de exportar del modal "Detalle completo" de Atrasados. formato==='word' agrega el
// namespace de MS Word al <html> para que Word lo abra directo; formato==='html' genera el mismo
// documento como .html normal (para verlo en el navegador o adjuntarlo).
function generarInformeAtrasados(items,formato){
  if(items.length===0){toast('⚠ No hay piezas para incluir en el informe');return;}
  const fechaReporte=new Date().toLocaleDateString('es-CL',{day:'2-digit',month:'2-digit',year:'numeric'});
  const horaReporte=new Date().toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'});
  const filas=items.map((e,i)=>{
    const sm=situacionMotivoDe(e);
    return`<tr style="background:${i%2===0?'#fff':'#fdf9f2'}">
      <td style="font-family:monospace;font-size:11px;font-weight:700">${e.codigo}</td>
      <td>${e.cliente||'—'}</td>
      <td>${e.destinatario||'—'}</td>
      <td>${e.telefono||'—'}</td>
      <td>${e.direccion||''}${e.comuna?', '+e.comuna:''}</td>
      <td>${(e.mensajero||'—').replace(/,\s*/g,' ')}</td>
      <td style="white-space:nowrap">${fmtFecha(e.fecha)}</td>
      <td style="color:#8a1d1d;font-weight:700;white-space:nowrap">${sm.situacion}</td>
      <td>${sm.motivo}</td>
    </tr>`;
  }).join('');
  const wordNs=formato==='word'?' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"':'';
  const wordMeta=formato==='word'?'<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->':'';
  const html=`<!DOCTYPE html><html${wordNs}><head><meta charset="UTF-8"/>${wordMeta}
<title>Piezas No Entregadas - ${fechaReporte}</title>
<style>*{box-sizing:border-box;margin:0;padding:0;}body{font-family:Arial,sans-serif;padding:28px;background:#FEF8EA;font-size:13px;color:#2b2e20;}
.hdr{border-bottom:3px solid #C8A84B;padding-bottom:14px;margin-bottom:20px;}
.brand{font-size:22px;font-weight:900;letter-spacing:2px;}
.sub{font-size:12px;color:#7a7d6a;margin-top:4px;}
table{width:100%;border-collapse:collapse;margin-bottom:22px;}thead tr{background:#2b2e20;}
thead th{color:#C8A84B;padding:8px 10px;font-size:10px;letter-spacing:1px;text-transform:uppercase;text-align:left;}
tbody td{padding:8px 10px;border-bottom:1px solid #f0e8d0;font-size:12px;vertical-align:top;}
.resumen{font-size:12px;color:#3a3d2e;margin-bottom:16px;}
@media print{body{padding:14px;background:#fff;}}</style></head><body>
${window.cabeceraPGSO?window.cabeceraPGSO({tipo:'Piezas no<br>entregadas',numero:fechaReporte+' '+horaReporte}):''}
<div class="resumen"><b>${items.length}</b> pieza${items.length>1?'s':''} sin entregar al momento de generar este informe.</div>
<table><thead><tr><th>Código</th><th>Cliente</th><th>Destinatario</th><th>Teléfono</th><th>Dirección</th><th>Mensajero</th><th>Fecha Recepción</th><th>Situación</th><th>Motivo</th></tr></thead><tbody>${filas}</tbody></table>
</body></html>`;
  const nombreArchivo='Informe_Atrasados_'+fechaHoyCL()+(formato==='word'?'.doc':'.html');
  if(formato==='word')descargarArchivoWord(nombreArchivo,html);else descargarArchivoHTML(nombreArchivo,html);
  toast('✓ Informe '+(formato==='word'?'Word':'HTML')+' generado ('+items.length+' piezas)');
}
const hoyGE=fechaHoyCL();
const lunesStrGE=(()=>{const d=new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})();
const ayerStrGE=(()=>{const d=new Date(hoyGE+'T12:00:00');d.setDate(d.getDate()-1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})();
// 07-12-2026: el archivo exportado dice qué es (cliente, período y filtros), ej: Envios_HOME_ELECTRO_Noviembre_2026.xlsx
function nombreExportGE(){const MES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const dm=f=>{const p=String(f||'').split('-');return p.length===3?p[2]+'-'+p[1]+'-'+p[0]:String(f||'');};
  const m=mesFiltro||hoyGE.slice(0,7);
  const per=periodo==='hoy'?dm(hoyGE):periodo==='ayer'?dm(ayerStrGE):periodo==='semana'?'Semana_'+dm(lunesStrGE)+'_al_'+dm(hoyGE):periodo==='mes'?MES[+m.slice(5,7)-1]+'_'+m.slice(0,4):periodo==='rango'?dm(desde)+'_al_'+dm(hasta):'Todas_las_fechas';
  const partes=['Envios',filtroCli&&filtroCli!=='todos'?filtroCli:'Todos_los_clientes',per];
  if(filtroMen&&filtroMen!=='todos')partes.push(filtroMen);
  if(filtroEst&&filtroEst!=='todos'){try{partes.push(estadoInfo(filtroEst).label);}catch(_){partes.push(filtroEst);}}
  if(search&&String(search).trim())partes.push('busqueda_'+String(search).trim().slice(0,20));
  return partes.join('_').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9_\-]+/g,'_').replace(/_+/g,'_').replace(/^_|_$/g,'').slice(0,150);}
function enPeriodoGE(e){
  const fi=(e.fecha||'').slice(0,10);
  if(periodo==='hoy')return fi===hoyGE;
  if(periodo==='ayer')return fi===ayerStrGE;
  if(periodo==='semana')return fi>=lunesStrGE&&fi<=hoyGE;
  if(periodo==='mes')return fi.startsWith(mesFiltro||hoyGE.slice(0,7));
  // Rango: antes, si faltaba alguna fecha, mostraba de mas (todo lo que hubiera para el lado
  // sin tope). Ahora exige ambas fechas elegidas -- si falta alguna, no muestra nada.
  if(periodo==='rango')return!!desde&&!!hasta&&fi>=desde&&fi<=hasta;
  return true;
}
const enviosPeriodo=useMemo(()=>envios.filter(enPeriodoGE),[envios,periodo,mesFiltro,desde,hasta]);
// enviosPeriodoEfectivo: YA NO se usa para filtrar por un estado puntual (En Bodega, En Ruta,
// Reprogramado, Cancelado, Siniestro, En Bodega Cancelado, En Bodega por Fecha de Entrega) --
// desde el 16-09-2026 esos usan 'otrosPeriodoReal' (ver más arriba, mismo mecanismo de "fecha
// real" que Entregado/Retorno). Esta lista (estado CONGELADO al cierre, solo para lo DESPACHADO
// en el rango) sigue viva únicamente para la tarjeta/tabla "Todos" SIN búsqueda -- ver
// 'filtrados' y 'atrasadosDetalleFiltrados' más abajo -- porque esa vista responde una pregunta
// distinta a propósito ("¿cuánto se despachó en este rango?", no "¿qué se gestionó?"). Luis
// reporto originalmente el mismo problema mirando 'Todos'/una quincena cerrada: un envio
// despachado en agosto podia mostrar 'Retorno' (su estado de HOY) aunque ese retorno se haya
// gestionado recien en septiembre, DESPUES de que la quincena de agosto ya habia cerrado.
// calcularEstadoEfectivo (index.html) detecta solo los envios con algun evento de historial
// POSTERIOR al cierre (el "drift", se espera chico) y unicamente para esos recalcula cual era
// su estado real al cierre -- el resto conserva su estado en vivo tal cual (ya es correcto,
// porque nada cambio despues del cierre).
const _uEnvPerEfec=useState([]),enviosPeriodoEfectivo=_uEnvPerEfec[0],setEnviosPeriodoEfectivo=_uEnvPerEfec[1];
// Guard contra ejecuciones superpuestas: 'envios' se actualiza en tiempo real (ver "TIEMPO
// REAL" en el header), así que enviosPeriodo puede recalcularse (nueva referencia) mientras
// un calculo anterior de calcularEstadoEfectivo todavia esta en vuelo -- sin esto, una
// respuesta vieja que llega tarde podia pisar el resultado de una mas nueva.
const efectivoGenRef=useRef(0);
const efectivoCacheRef=useRef({clave:null,estados:null});
async function cargarEnviosPeriodoEfectivo(){
  const miGen=++efectivoGenRef.current;
  // En vista 'actual' (estado en vivo) este cálculo no se usa para nada (stats/filtrados miran
  // directo enviosPeriodo) -- nos ahorramos la paginación completa de historial_envios que hace
  // calcularEstadoEfectivo (justo la que en el pasado saturó la base, ver comentario de abajo).
  if(vistaEstado==='actual'){if(miGen===efectivoGenRef.current)setEnviosPeriodoEfectivo(enviosPeriodo);return;}
  const{hasta:hastaQ}=limitesPeriodoGE();
  if(!hastaQ||!enviosPeriodo.length){if(miGen===efectivoGenRef.current)setEnviosPeriodoEfectivo(enviosPeriodo);return;}
  // 12-10-2026: si el período termina hoy o después, el "estado al cierre" ES el estado actual
  // (no hay eventos posteriores al cierre que deshacer) -- no hace falta paginar historial_envios.
  if(hastaQ>=fechaHoyCL()){if(miGen===efectivoGenRef.current)setEnviosPeriodoEfectivo(enviosPeriodo);efectivoCacheRef.current={clave:null,estados:null};return;}
  // Período ya cerrado: los cambios que llegan ahora (actualización incremental) son POSTERIORES al
  // cierre, así que no cambian el estado al cierre ya calculado. Se recalcula con historial solo la
  // primera vez para este período (o si cambió el conjunto de envíos); en las demás vueltas se
  // reusan los estados al cierre ya calculados y solo se refrescan los demás campos.
  const claveEfec=periodo+'|'+mesFiltro+'|'+desde+'|'+hasta;
  const cache=efectivoCacheRef.current;
  if(cache.clave===claveEfec&&cache.estados&&enviosPeriodo.every(function(e){return cache.estados[e.codigo]!==undefined;})){
    const reusado=enviosPeriodo.map(function(e){const c=cache.estados[e.codigo];return Object.assign({},e,{_estadoEfectivo:c.est,_fechaEfectivaISO:c.fecha});});
    if(miGen===efectivoGenRef.current)setEnviosPeriodoEfectivo(reusado);
    return;
  }
  try{
    const hastaISO=limiteDiaChileUTC(hastaQ,true);
    const rows=await calcularEstadoEfectivo(enviosPeriodo,hastaISO);
    if(miGen===efectivoGenRef.current){
      setEnviosPeriodoEfectivo(rows);
      const estados={};rows.forEach(function(r){estados[r.codigo]={est:r._estadoEfectivo||r.estado,fecha:r._fechaEfectivaISO||null};});
      efectivoCacheRef.current={clave:claveEfec,estados:estados};
    }
  }catch(eEfec){console.warn('Error calculando estado efectivo:',eEfec.message);if(miGen===efectivoGenRef.current)setEnviosPeriodoEfectivo(enviosPeriodo);}
}
// URGENTE (fix incidente 07-09): este efecto dependia de 'enviosPeriodo', que cambia de
// referencia CADA VEZ que 'envios' se actualiza por tiempo real (ver "TIEMPO REAL" en el
// header) -- con varios admins con un Rango/Mes activo y actividad constante de mensajeros,
// esto disparaba cargarEnviosPeriodoEfectivo (que pagina TODO historial_envios con
// created_at > cierre) miles de veces por hora, saturando la base de datos y provocando
// "canceling statement due to statement timeout" en TODO el sistema -- incluida la app de
// mensajeros, que no tiene nada que ver con esta pantalla. Se limita a como maximo 1
// ejecucion real cada 5 segundos por pestaña (throttle): si ya pasaron 5s+ desde la ultima
// corrida, dispara al toque; si no, agenda para completar los 5s. Los cambios reales de
// filtro (periodo/mes/desde/hasta) casi siempre caen en el primer caso, asi que la pantalla
// sigue sintiendose instantanea -- lo que se corta es el disparo repetido por cada tick de
// tiempo real mientras el filtro no cambio.
const efectivoUltimaCorridaRef=useRef(0);
useEffect(()=>{
  if(soloFicha)return;
  const ahora=Date.now();
  const transcurrido=ahora-efectivoUltimaCorridaRef.current;
  const espera=transcurrido>5000?0:5000-transcurrido;
  const t=setTimeout(()=>{efectivoUltimaCorridaRef.current=Date.now();cargarEnviosPeriodoEfectivo();},espera);
  return()=>clearTimeout(t);
},[enviosPeriodo,periodo,mesFiltro,desde,hasta,vistaEstado]);
const baseTardioMap=useMemo(()=>calcularBaseTardio(envios),[envios]);
const tardiosPendientes=useMemo(()=>enviosPeriodo.filter(e=>esEnvioTardio(e,baseTardioMap)&&!e.aviso_tardio),[enviosPeriodo,baseTardioMap]);
async function marcarAvisoTardio(id,codigo,valor){
  setEnvios(prev=>prev.map(x=>x.id===id?{...x,aviso_tardio:valor}:x));
  try{
    const{error:errUpd}=await db.from('envios').update({aviso_tardio:valor}).eq('codigo',codigo);
    if(errUpd)toast('⚠ Error guardando: '+errUpd.message);
    else toast(valor?`✓ ${codigo} marcado como avisado al cliente`:`${codigo} vuelve a quedar pendiente de avisar`);
  }catch(e){toast('⚠ '+e.message);}
}
const clientesUnicos=[...new Set(envios.map(e=>e.cliente).filter(Boolean))].sort();const mensajerosUnicos=[...new Set(envios.map(e=>e.mensajero).filter(Boolean))].sort();const fuentesUnicas=[...new Set(envios.map(e=>e.fuente).filter(Boolean))].sort();// 20-11-2026: filtro "Por cobrar" = envíos con monto a cobrar al destinatario (monto > 0), de cualquier fuente.
function matchTipoEnvio(e){return filtroFuente==='todos'||(filtroFuente==='__porcobrar'?(Number(e.monto)||0)>0:e.fuente===filtroFuente);}
function fuenteLabel(f){const m={etiqueta:'Manual (Etiqueta)',flex:'PDF Flex',externo:'Excel',propio:'Excel (propio)',sistema:'Excel (sistema)',colecta_AM:'Colecta AM',colecta_PM:'Colecta PM',cliente:'Portal Cliente',retiro_masivo:'Retiro Masivo'};return m[f]||f;}
// 'Todos' filtrado solo por fecha de despacho (enviosPeriodo) dejaba afuera los mismos casos que
// 'Entregado' y 'Retorno' ya resuelven por separado con su fecha real (despachado antes del periodo
// pero entregado/retornado dentro de el, o al reves) -- Luis reporto que buscando un codigo puntual
// con el filtro en 'Todos' no aparecia nada, pero ese mismo codigo si aparecia filtrando por
// 'Retorno'. Si 'Retorno' y 'Entregado' tienen su propia lista "real", 'Todos' tiene que ser el
// superset de ambas, no solo lo que calza por fecha de despacho.
const todosPeriodoReal=useMemo(()=>{
  const vistos=new Set();const out=[];
  const otrosFlat=ESTADOS_OTROS_REAL.reduce(function(acc,est){return acc.concat(otrosPeriodoReal[est]||[]);},[]);
  [...otrosFlat,...entregadosPeriodoReal,...retornadosPeriodoReal].forEach(e=>{if(!vistos.has(e.codigo)){vistos.add(e.codigo);out.push(e);}});
  return out;
},[otrosPeriodoReal,entregadosPeriodoReal,retornadosPeriodoReal]);
const filtrados=useMemo(()=>{const q=search.trim().toLowerCase();
  // El bucket 'Entregado' se arma con la fecha REAL de entrega (ver entregadosPeriodoReal mas
  // arriba), no filtrando enviosPeriodo (que esta acotado por fecha de despacho) -- por eso usa
  // su propia lista en vez de 'enviosPeriodo.filter(estado==="entregado")'. 'Retorno' usa el
  // mismo criterio (ver retornadosPeriodoReal mas arriba). 'Todos' CON busqueda usa el superset
  // de las tres (ver todosPeriodoReal mas arriba) para que buscar un codigo puntual nunca de 0
  // resultados aunque ese mismo codigo aparezca filtrando por 'Entregado' o 'Retorno'. Pero
  // 'Todos' SIN busqueda -- la vista general que se usa para saber cuantas piezas se recibieron
  // en el periodo, armar manifiestos, etc. -- debe seguir mostrando solo lo despachado DENTRO del
  // periodo elegido: si no, un envio despachado dias antes pero entregado/retornado justo hoy se
  // sumaba igual al total de "Hoy", inflando el conteo real de piezas recibidas (caso real
  // reportado por el equipo: 189 despachados hoy pero 218 mostrados en 'Todos'+'Hoy').
  // Vista 'actual': todo sale de enviosPeriodo (despachados en el rango) mirando el estado EN
  // VIVO de cada uno (e.estado) -- Entregado/Retorno dejan de tener lista propia por fecha real,
  // se tratan como cualquier otro estado. Vista 'cierre': un estado puntual (ni Entregado/Retorno
  // ni 'Todos') usa 'otrosPeriodoReal[filtroEst]' -- mismo criterio de "fecha real" que
  // Entregado/Retorno, ver comentario junto a su declaración. 'Todos' SIN búsqueda sigue usando
  // 'enviosPeriodoEfectivo' (despachado en el rango) a propósito -- ver comentario ahí.
  const baseLista=usaRecibido?enviosPeriodo:(filtroEst==='entregado'?entregadosPeriodoReal:filtroEst==='retorno'?retornadosPeriodoReal:filtroEst==='todos'?todosPeriodoReal:listaDe(otrosPeriodoReal,filtroEst));
  return baseLista.filter(e=>{const qTerms=q.split(/[\n,;\s]+/).map(t=>t.trim().toLowerCase()).filter(Boolean);
      const esMultiple=qTerms.length>1;
      const matchQ=!q||(esMultiple
        ?qTerms.some(t=>e.codigo.toLowerCase()===t||e.codigo.toLowerCase().includes(t))
        :e.codigo.toLowerCase().includes(q)||e.destinatario.toLowerCase().includes(q)||e.direccion.toLowerCase().includes(q)||e.comuna.toLowerCase().includes(q)||e.cliente.toLowerCase().includes(q)||(e.mensajero||'').toLowerCase().includes(q)||estadoInfo(estE(e)).label.toLowerCase().includes(q)||(e.fecha||'').toLowerCase().includes(q));const matchEst=filtroEst==='todos'?true:filtroEst==='reprogramado_fh'?esFH(e):(usaRecibido?e.estado===filtroEst:(filtroEst==='entregado'||filtroEst==='retorno'||(e._estadoEfectivo||e.estado)===filtroEst));const matchCli=filtroCli==='todos'||e.cliente===filtroCli;const matchMen=filtroMen==='todos'||e.mensajero===filtroMen;const matchFuente=matchTipoEnvio(e);const matchAtraso=filtroAtrasoModo==='off'?true:filtroAtrasoModo==='atrasados'?esEnvioAtrasado(e):filtroAtrasoModo==='reprogramados'?esReprogramadoRepetido(e):(esEnvioAtrasado(e)||esReprogramadoRepetido(e));return matchQ&&matchEst&&matchCli&&matchMen&&matchFuente&&matchAtraso&&(!filtroEtq||esEtqOtroDia(e));});},[filtroEtq,envios,entregadosPeriodoReal,retornadosPeriodoReal,todosPeriodoReal,enviosPeriodoEfectivo,otrosPeriodoReal,enviosPeriodo,vistaEstado,usaRecibido,filtroEst,search,filtroCli,filtroMen,filtroFuente,filtroAtrasoModo,reprogCount]);
// Cantidad de envíos atrasados en el período actual (antes del filtro de "solo atrasados"),
// para mostrar el contador en el botón de filtro sin que el usuario tenga que activarlo primero.
const atrasadosCount=useMemo(()=>enviosPeriodo.filter(esEnvioAtrasado).length,[enviosPeriodo]);
const etqOtroDiaCount=useMemo(()=>enviosPeriodo.filter(esEtqOtroDia).length,[enviosPeriodo]);
// Un envío no puede estar a la vez 'en_ruta' (criterio de Atrasados) y 'reprogramado' (criterio
// de Reprogramados repetidos) -- el estado es único por envío -- así que sumar ambos conteos
// para el modo "Todos" nunca duplica un mismo envío.
const reprogramadosRepetidosCount=useMemo(()=>enviosPeriodo.filter(esReprogramadoRepetido).length,[enviosPeriodo,reprogCount]);
const combinadoAtrasoCount=atrasadosCount+reprogramadosRepetidosCount;
// Orden alfabético/numérico al hacer clic en el encabezado de una columna — clic de nuevo
// invierte el orden (asc/desc). null=sin ordenar (orden de llegada/sincronización).
function valorOrden(e,col){switch(col){case'codigo':return(e.codigo||'').toLowerCase();case'cliente':return(e.cliente||'').toLowerCase();case'destinatario':return(e.destinatario||'').toLowerCase();case'direccion':return(e.direccion||'').toLowerCase();case'comuna':return(e.comuna||'').toLowerCase();case'mensajero':return(e.mensajero||'').toLowerCase();case'estado':return estadoInfo(estE(e)).label.toLowerCase();case'fecha':return e.fecha||'';case'monto':return e.monto||0;default:return'';}}
const filtradosOrdenados=useMemo(()=>{if(!sortCol)return filtrados;const copia=filtrados.slice();copia.sort((a,b)=>{const va=valorOrden(a,sortCol),vb=valorOrden(b,sortCol);let cmp;if(typeof va==='number'&&typeof vb==='number')cmp=va-vb;else cmp=String(va).localeCompare(String(vb),'es');return sortDir==='asc'?cmp:-cmp;});return copia;},[filtrados,sortCol,sortDir]);
// Piezas que ve el modal "Detalle completo" de Atrasados -- mismo criterio que usa
// exportarHTMLPorCliente: respeta los filtros activos en pantalla (cliente/mensajero/tipo/
// búsqueda) y el modo elegido en el desplegable (atrasados/reprogramados/combinado); si el modo
// está en 'off' toma igual el combinado para no mostrar la lista completa de envíos por error.
// Base filtrada SOLO para el modal de Detalle completo: repite el mismo criterio de
// cliente/mensajero/tipo/estado/búsqueda que 'filtrados' (arriba), pero SIN pasar por su propio
// filtro de atraso -- ese sigue exigiendo 2+ reprogramaciones para el filtro rápido de la tabla
// principal, y este modal ahora debe mostrar también los reprogramados de una sola vez.
const atrasadosDetalleFiltrados=useMemo(()=>{
  const q=search.trim().toLowerCase();
  const baseLista=usaRecibido?enviosPeriodo:(filtroEst==='entregado'?entregadosPeriodoReal:filtroEst==='retorno'?retornadosPeriodoReal:filtroEst==='todos'?todosPeriodoReal:listaDe(otrosPeriodoReal,filtroEst));
  return baseLista.filter(e=>{
    const qTerms=q.split(/[\n,;\s]+/).map(t=>t.trim().toLowerCase()).filter(Boolean);
    const esMultiple=qTerms.length>1;
    const matchQ=!q||(esMultiple
      ?qTerms.some(t=>e.codigo.toLowerCase()===t||e.codigo.toLowerCase().includes(t))
      :e.codigo.toLowerCase().includes(q)||e.destinatario.toLowerCase().includes(q)||e.direccion.toLowerCase().includes(q)||e.comuna.toLowerCase().includes(q)||e.cliente.toLowerCase().includes(q)||(e.mensajero||'').toLowerCase().includes(q)||estadoInfo(estE(e)).label.toLowerCase().includes(q)||(e.fecha||'').toLowerCase().includes(q));
    const matchEst=filtroEst==='todos'?true:filtroEst==='reprogramado_fh'?esFH(e):(usaRecibido?e.estado===filtroEst:(filtroEst==='entregado'||filtroEst==='retorno'||(e._estadoEfectivo||e.estado)===filtroEst));
    const matchCli=filtroCli==='todos'||e.cliente===filtroCli;
    const matchMen=filtroMen==='todos'||e.mensajero===filtroMen;
    const matchFuente=matchTipoEnvio(e);
    return matchQ&&matchEst&&matchCli&&matchMen&&matchFuente;
  });
},[enviosPeriodo,entregadosPeriodoReal,retornadosPeriodoReal,todosPeriodoReal,enviosPeriodoEfectivo,otrosPeriodoReal,vistaEstado,usaRecibido,filtroEst,search,filtroCli,filtroMen,filtroFuente]);
const atrasadosDetalleBase=useMemo(()=>atrasadosDetalleFiltrados.filter(e=>filtroAtrasoModo==='atrasados'?esEnvioAtrasado(e):filtroAtrasoModo==='reprogramados'?esReprogramadoAlMenos1Vez(e):(esEnvioAtrasado(e)||esReprogramadoAlMenos1Vez(e))),[atrasadosDetalleFiltrados,filtroAtrasoModo,reprogCount]);
// Conteos de las pestañas del modal (Todos/Atrasados en ruta/Reprogramados) -- a diferencia de
// atrasadosCount/reprogramadosRepetidosCount (que solo miran el período, para el botón/dropdown
// de la tabla principal), estos SÍ respetan los filtros de cliente/mensajero/tipo/búsqueda que
// ahora se pueden cambiar dentro del propio modal, para que la pestaña muestre el número real de
// lo que se está viendo.
const atrasadosCountModal=useMemo(()=>atrasadosDetalleFiltrados.filter(esEnvioAtrasado).length,[atrasadosDetalleFiltrados]);
const reprogramadosCountModal=useMemo(()=>atrasadosDetalleFiltrados.filter(esReprogramadoAlMenos1Vez).length,[atrasadosDetalleFiltrados]);
const combinadoAtrasoCountModal=atrasadosCountModal+reprogramadosCountModal;
function toggleSort(col){if(sortCol===col)setSortDir(d=>d==='asc'?'desc':'asc');else{setSortCol(col);setSortDir('asc');}setPage(1);}
function iconoSort(col){if(sortCol!==col)return'';return sortDir==='asc'?' ▲':' ▼';}
const totalPags=Math.max(1,Math.ceil(filtradosOrdenados.length/PAGE_SIZE));const paginado=filtradosOrdenados.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
// Las opciones de Cliente/Comuna/Mensajero son las MISMAS en las 50 filas de la página -- antes
// se generaba un array de <option> nuevo por cada fila (50 veces), lo que con decenas de
// clientes/comunas/mensajeros activos significaba miles de elementos <option> recreados en
// CADA edición de la tabla (cambiar un estado, tipear en el buscador, etc.), obligando a React a
// recorrerlos todos de nuevo aunque ninguno haya cambiado. Esto era una causa real y medible de
// la lentitud reportada (Luis: un cambio de estado podía demorar hasta ~1 minuto en reflejarse
// en pantalla con el período "Mes"/"Rango" cargado, por el tamaño de la tabla). Ahora se arma UNA
// sola vez por lista y se reutiliza el mismo array en las 50 filas -- React lo detecta como "sin
// cambios" y se salta ese trabajo por completo. No cambia nada visible ni de comportamiento.
const clienteOptionsShared=useMemo(()=>clientesActivos.map(c=>React.createElement("option",{key:c.id,value:c.nombre},c.nombre)),[clientesActivos]);
const comunaOptionsShared=useMemo(()=>COMUNAS_CHILE.map(c=>React.createElement("option",{key:c,value:c},c)),[]);
const mensajeroOptionsShared=useMemo(()=>mensajerosActivos.map(m=>React.createElement("option",{key:m.id,value:m.nombre},m.nombre.replace(/,\s*/g,' '))),[mensajerosActivos]);
// FIX 2026-09-22 (fusión "Recibido + Resuelto"): antes esto era UN solo 'stats', calculado
// distinto según vistaEstado ('actual' contaba en vivo sobre enviosPeriodo, 'cierre' contaba con
// las listas de fecha real). Luis pidió una 3ra vista que muestre AMBOS números a la vez por
// estado (recibido en el rango vs. resuelto en el rango, sin restarlos -- eso lo hace él con su
// propia fórmula de cobro), así que ahora se calculan los dos conjuntos siempre, sin importar qué
// vista esté activa -- ninguno de los dos depende de vistaEstado, así que no hay costo extra de
// red: enviosPeriodo/entregadosPeriodoReal/retornadosPeriodoReal ya se cargaban siempre, y
// otrosPeriodoReal ya se cargaba en cualquier vista que no fuera 'actual' (ver el guard en
// cargarOtrosPeriodoReal más arriba, que sigue sirviendo tal cual para la nueva vista 'fusion').
// FIX 2026-09-22 (tarjetas no respetaban Cliente/Mensajero/Tipo): Luis armó su propio Excel de
// SUPER XIYU (pivot por Fecha Recepción) y le dio 3.151 para el 01-15/09 -- pero con el filtro
// CLIENTE en "SUPER XIYU" el panel seguía mostrando 13.953 en la tarjeta Todos, el mismo número
// que con "Todos los clientes". Razón: 'stats' (y ahora 'statsRecibido'/'statsResuelto') SIEMPRE
// contaron sobre TODA la empresa -- el filtro de Cliente/Mensajero/Tipo (filtroCli/filtroMen/
// filtroFuente) solo se aplicaba a la TABLA de abajo ('filtrados'), nunca a las tarjetas de
// arriba. Esto no lo causó el cambio de hoy: ya pasaba en las dos vistas de siempre, solo que con
// menos clientes activos en el sistema hace semanas el total de la empresa por casualidad se
// parecía al de un solo cliente grande y no se notaba. Con más clientes activos ahora sí se nota,
// y es justo el número que Luis necesita para cobrar por cliente -- así que las tarjetas (y los
// dos números de arriba: recibidos/retorno resuelto) ahora respetan los mismos tres filtros que
// ya respeta la tabla.
function matchFiltrosTarjeta(e){return(filtroCli==='todos'||e.cliente===filtroCli)&&(filtroMen==='todos'||e.mensajero===filtroMen)&&matchTipoEnvio(e);}
const enviosPeriodoTarjetas=useMemo(()=>enviosPeriodo.filter(matchFiltrosTarjeta),[enviosPeriodo,filtroCli,filtroMen,filtroFuente]);
const entregadosPeriodoRealTarjetas=useMemo(()=>entregadosPeriodoReal.filter(matchFiltrosTarjeta),[entregadosPeriodoReal,filtroCli,filtroMen,filtroFuente]);
const retornadosPeriodoRealTarjetas=useMemo(()=>retornadosPeriodoReal.filter(matchFiltrosTarjeta),[retornadosPeriodoReal,filtroCli,filtroMen,filtroFuente]);
const todosPeriodoRealTarjetas=useMemo(()=>todosPeriodoReal.filter(matchFiltrosTarjeta),[todosPeriodoReal,filtroCli,filtroMen,filtroFuente]);
const statsRecibido=useMemo(()=>{const s={};s.reprogramado_fh=enviosPeriodoTarjetas.filter(esFH).length;ESTADOS_ENVIO.forEach(est=>{s[est.val]=enviosPeriodoTarjetas.filter(e=>e.estado===est.val).length;});return s;},[enviosPeriodoTarjetas]);
const statsResuelto=useMemo(()=>{const s={};s.reprogramado_fh=(otrosPeriodoReal.reprogramado||[]).filter(matchFiltrosTarjeta).filter(esFH).length;ESTADOS_ENVIO.forEach(est=>{s[est.val]=est.val==='entregado'?entregadosPeriodoRealTarjetas.length:est.val==='retorno'?retornadosPeriodoRealTarjetas.length:(otrosPeriodoReal[est.val]||[]).filter(matchFiltrosTarjeta).length;});return s;},[otrosPeriodoReal,entregadosPeriodoRealTarjetas,retornadosPeriodoRealTarjetas,filtroCli,filtroMen,filtroFuente]);
// Reprogramado y F/H → En ruta todos juntos, cada uno con el mensajero que ya tiene (rpc reprogramados_a_ruta).
async function pasarReprogramadosARuta(lista){
  if(!window.confirm('¿Pasar '+lista.length+(lista.length===1?' reprogramado':' reprogramados')+' a En ruta? Cada uno queda con el mensajero que ya tiene.'))return;
  const r=await db.rpc('reprogramados_a_ruta',{p_codigos:lista.map(e=>e.codigo)});
  if(r.error){toast('No se pudo: '+r.error.message);return;}
  const ok=new Set((r.data&&r.data.codigos)||[]);
  setEnvios(prev=>prev.map(e=>ok.has(e.codigo)?{...e,estado:'en_ruta',reprog_fh:false}:e));setSelected(new Set());
  toast(ok.size+(ok.size===1?' envío pasó':' envíos pasaron')+' a ruta'+(ok.size<lista.length?'. '+(lista.length-ok.size)+' ya habían cambiado de estado':''));
}
function toggleSelect(id){setSelected(prev=>{const s=new Set(prev);if(s.has(id))s.delete(id);else s.add(id);return s;});}function toggleAll(){const todosIds=new Set(filtrados.map(e=>e.id));if(selected.size===filtrados.length&&filtrados.every(e=>selected.has(e.id)))setSelected(new Set());else setSelected(todosIds);}async function imprimirEtiquetasSeleccionadas(){
  const seleccionados=resolverEnviosPorId(selected);
  if(seleccionados.length===0)return;
  toast('Buscando etiquetas...');
  try{
    const CHUNK=200;
    const codigos=seleccionados.map(e=>e.codigo);
    let filas=[];
    for(let i=0;i<codigos.length;i+=CHUNK){
      const lote=codigos.slice(i,i+CHUNK);
      const {data,error}=await db.from('envios').select('codigo,foto_etiqueta').in('codigo',lote);
      if(error)throw error;
      filas=filas.concat(data||[]);
    }
    const conFoto=new Map(filas.filter(f=>f.foto_etiqueta).map(f=>[f.codigo,f.foto_etiqueta]));
    const urls=seleccionados.filter(e=>conFoto.has(e.codigo)).map(e=>conFoto.get(e.codigo));
    // Los que no tienen foto escaneada (ej. cargados por Excel) no se descartan: se genera
    // la etiqueta del sistema (tamaño 100x150mm, con QR) a partir de sus propios datos.
    const sinFoto=seleccionados.filter(e=>!conFoto.has(e.codigo));
    if(urls.length>0)imprimirFotoEtiqueta(urls);
    if(sinFoto.length>0){
      const logoSrc=(document.querySelector('.logo-img')||{}).src||'';
      const lista=sinFoto.map(e=>({id:e.id,codigo:e.codigo,cliente:e.cliente,destinatario:e.destinatario,telefono:e.telefono,direccion:e.direccion,comuna:e.comuna,referencia:e.referencia,monto:e.monto,nota:e.nota,fecha:e.fecha,enUnCambio:e.enUnCambio}));
      abrirVentanaEtiquetas(lista,logoSrc);
    }
    if(urls.length>0&&sinFoto.length>0)toast('✓ '+urls.length+' con foto escaneada · '+sinFoto.length+' generadas por el sistema');
    else if(sinFoto.length>0)toast('✓ '+sinFoto.length+' etiqueta'+(sinFoto.length>1?'s':'')+' generada'+(sinFoto.length>1?'s':'')+' por el sistema');
    else toast('✓ '+urls.length+' etiqueta'+(urls.length>1?'s':'')+' con foto escaneada');
    setSelected(new Set());
  }catch(e){toast('⚠ Error buscando etiquetas: '+e.message);}
}const fmtFecha=f=>{try{return new Date(f+'T12:00:00').toLocaleDateString('es-CL');}catch(e){return f;}};const fechaEntregaDe=e=>{if(entregasReal&&entregasReal[e.codigo])return entregasReal[e.codigo];if(e.historial&&e.historial.length>0){const ent=[...e.historial].reverse().find(h=>h.estado==='entregado');if(ent&&ent.fecha)return ent.fecha;}if(e.estado==='entregado'&&e.updated_at)return e.updated_at;return'';};const fmtFechaHora=iso=>{try{return new Date(iso).toLocaleString('es-CL',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'});}catch(e){return iso||'';}};
// NUEVO 2026-10-01: "Cuadre de Cierre" -- Luis venía exportando a Excel y pivoteando a mano para
// cuadrar un cliente/mes (ej. Super Xiyu), y esos números no calzaban con el Dashboard porque el
// Dashboard usa otra base de cálculo a propósito (fecha de despacho + estado en vivo, fijado con
// Luis el 2026-09-07/08 para la facturación real) -- ver hilo "necesito automatizar la cuadratura
// de cierres de mes". Luis pidió explícitamente usar "la lógica que aplicamos en Gestión de
// Envíos" (fecha REAL de entrega/resolución) como la verdad para este cuadre, y como herramienta
// NUEVA y separada -- sin tocar el Dashboard ni el Recibo de Cobro. Este memo arma el mismo
// desglose día por día (Flex vs Manual, Entregados vs Retornados) que ya calculaba onExcel para
// la hoja "Resumen" del Excel exportado, para mostrarlo también directamente en pantalla -- misma
// fuente de datos (entregadosPeriodoRealTarjetas/retornadosPeriodoRealTarjetas, ya acotada a la
// fecha real DENTRO del período elegido y filtrada por cliente/mensajero/fuente) y misma función
// esManualPorCodigo, para que el panel en pantalla y el Excel exportado NUNCA puedan mostrar
// números distintos. onExcel más abajo fue refactorizado para reusar este mismo resultado.
const resumenCuadreCierre=useMemo(()=>{
  const diaMap=new Map();
  const sumarAlDia=(dia,campo)=>{if(!dia)return;if(!diaMap.has(dia))diaMap.set(dia,{entFlex:0,entManual:0,retFlex:0,retManual:0});diaMap.get(dia)[campo]++;};
  entregadosPeriodoRealTarjetas.forEach(e=>{const feReal=e._fechaRealEntregaISO||fechaEntregaDe(e);if(!feReal)return;sumarAlDia(fechaHoyCL(feReal),esManualPorCodigo(e.codigo)?'entManual':'entFlex');});
  retornadosPeriodoRealTarjetas.forEach(e=>{const feReal=e._fechaRealEstadoISO||e.fecha;if(!feReal)return;sumarAlDia(fechaHoyCL(feReal),esManualPorCodigo(e.codigo)?'retManual':'retFlex');});
  const diasOrdenados=[...diaMap.keys()].sort();
  let totalEntFlex=0,totalEntManual=0,totalRetFlex=0,totalRetManual=0;
  const filas=diasOrdenados.map(dia=>{
    const d=diaMap.get(dia);const entTotal=d.entFlex+d.entManual;const retTotal=d.retFlex+d.retManual;
    totalEntFlex+=d.entFlex;totalEntManual+=d.entManual;totalRetFlex+=d.retFlex;totalRetManual+=d.retManual;
    return{dia,entFlex:d.entFlex,entManual:d.entManual,entTotal,retFlex:d.retFlex,retManual:d.retManual,retTotal,neto:entTotal-retTotal};
  });
  const totalEntTotal=totalEntFlex+totalEntManual,totalRetTotal=totalRetFlex+totalRetManual;
  return{filas,totalEntFlex,totalEntManual,totalEntTotal,totalRetFlex,totalRetManual,totalRetTotal,neto:totalEntTotal-totalRetTotal};
},[entregadosPeriodoRealTarjetas,retornadosPeriodoRealTarjetas,entregasReal]);
// FIX 2026-10-03: se quitó el cálculo 'cobroEstimadoCuadre' (monto estimado en $ que mostraba el
// panel "Cuadre de Cierre", ver comentario junto a ese panel más abajo) -- Luis confirmó que no lo
// usa ("NO LO USO Y NO CREO QUE LO VAYA A USAR"). El panel que lo mostraba se eliminó también.
// NUEVO 2026-10-01: "Cuadre vs Cliente" -- Luis compara a mano, por día de RETIRO (despacho), lo
// que el cliente le informa (Flex/Manual) contra lo que tiene TransPgso, para detectar diferencias
// ANTES de cobrar (ver su planilla de ejemplo para Super Xiyu 16-30/09). A propósito agrupa por
// FECHA DE DESPACHO (e.fecha) y no por fecha real de entrega como el resto de este panel -- así es
// como el cliente lo reporta: lo que te retiré tal día, contando TODOS los códigos despachados ese
// día sin importar su estado actual (verificado contra Supabase: coincide exacto con los días de
// su planilla, ej. 17-09 → 286 Flex + 13 Manual = 299).
// FIX 2026-10-01 (antes de mandarlo): la v1 de este memo restaba acá mismo, día por día, los
// envíos en estado "retorno" como "Devolución" de ESE día de despacho -- pero cruzando con el
// archivo real de Luis, el "Retorno resuelto" NO se adjudica al día en que se despachó: Luis lo
// pone como un ÚNICO ajuste al final del período completo (ej. sus 10 retornos de Super Xiyu
// 16-30/09 se despacharon en 8 días distintos, pero los 10 aparecen juntos en la fila del último
// día) -- exactamente igual que la fórmula ya existente "TOTAL A PAGAR (recibido − retorno)" de
// arriba. Por eso acá NO se resta nada por día: cada día muestra Flex/Manual/Total tal cual se
// despachó, y el retorno se compara UNA sola vez más abajo contra retornadosPeriodoRealTarjetas
// (la misma cifra que ya usa esa fórmula), para no inventar un criterio nuevo.
const cuadreDespachoPorDia=useMemo(()=>{
  const porDia=new Map();
  enviosPeriodoTarjetas.forEach(e=>{
    const dia=(e.fecha||'').slice(0,10);
    if(!dia)return;
    if(!porDia.has(dia))porDia.set(dia,{flex:0,manual:0});
    const g=porDia.get(dia);
    if(esManualPorCodigo(e.codigo))g.manual++;else g.flex++;
  });
  return[...porDia.keys()].sort().map(dia=>{
    const g=porDia.get(dia);
    return{dia,flex:g.flex,manual:g.manual,total:g.flex+g.manual};
  });
},[enviosPeriodoTarjetas]);
// Guarda un campo de la ficha del envío (usado por la grilla unificada de abajo, que reemplaza
// tanto las tarjetas de solo lectura como el panel separado "Editar Campos del Envío" que existían
// antes -- ahora todo es un solo lugar y cada campo se edita ahí mismo con un click).
async function guardarCampoDetalle(campo,valor){
  if(!detalleEnvio)return;
  const codigoAntes=detalleEnvio.codigo;
  const entrada=crearEntradaHistorial(detalleEnvio.estado,campo+' cambiado a "'+valor+'"',usuario?.nombre||'Admin');
  setDetalleEnvio(prev=>prev?Object.assign({},prev,{[campo]:valor,historial:[...(prev.historial||[]),entrada]}):prev);
  setEnvios(prev=>prev.map(e=>e.id===detalleEnvio.id?Object.assign({},e,{[campo]:valor,historial:[...(e.historial||[]),entrada]}):e));
  try{
    // Si se edita dirección o comuna, hay que limpiar lat/lng cacheado -- si no, el Mapa de
    // Rutas sigue mostrando el pin en la ubicación VIEJA (reusa esas coordenadas en vez de
    // volver a geocodificar) aunque la dirección ya haya quedado bien guardada acá.
    const upd={[campo]:valor};
    if(campo==='direccion'||campo==='comuna'){upd.lat=null;upd.lng=null;}
    const rG=await db.from('envios').update(upd).eq('codigo',codigoAntes);
    if(rG&&rG.error)throw rG.error;
    toast('✓ '+campo+' actualizado');
    if(soloFicha&&soloFicha.onCambio)soloFicha.onCambio(campo==='codigo'?valor:codigoAntes,null);
  }catch(err){toast('⚠ Error al guardar: '+err.message);const ant=detalleEnvio[campo];setDetalleEnvio(prev=>prev?Object.assign({},prev,{[campo]:ant}):prev);setEnvios(prev=>prev.map(e=>e.id===detalleEnvio.id?Object.assign({},e,{[campo]:ant}):e));}
}
// Catálogo de campos de la ficha: 'tipo' controla qué input se muestra al editar. El de Comuna
// usa COMUNAS_CHILE (el catálogo real y siempre actualizado) en vez de la lista corta hardcodeada
// que tenía el panel viejo.
const CAMPOS_ENVIO_DETALLE=[
  {key:'codigo',label:'Código',tipo:'text'},
  {key:'destinatario',label:'Destinatario',tipo:'text'},
  {key:'telefono',label:'Teléfono',tipo:'text'},
  {key:'direccion',label:'Dirección',tipo:'text'},
  {key:'comuna',label:'Comuna',tipo:'select',opciones:COMUNAS_CHILE},
  {key:'mensajero',label:'Mensajero',tipo:'text'},
  {key:'fecha',label:'Fecha',tipo:'date'},
  {key:'monto',label:'Monto',tipo:'number'},
  // FIX 2026-10-03 (Secciones): 'seccion' no trae 'opciones' fijas acá -- a diferencia de Comuna
  // (lista estática COMUNAS_CHILE), el catálogo de secciones lo administra Luis desde
  // Administración · Secciones y puede cambiar en cualquier momento, así que renderCampoEditable
  // arma el <select> en vivo con el estado 'seccionesActivas' (ver arriba) en vez de una lista
  // fija acá.
  {key:'seccion',label:'Sección',tipo:'seccion'}
];
function valorMostradoCampo(campo,v){
  if(campo==='monto')return v>0?'$'+Number(v).toLocaleString('es-CL'):'—';
  if(campo==='fecha')return v?fmtFecha(v):'—';
  if(campo==='mensajero')return(v&&v.replace(/,\s*/g,' '))||'Sin asignar';
  if(campo==='seccion')return v||'Sin sección';
  return(v!=null&&v!=='')?v:'—';
}
function iniciarEdicionCampo(campo,valorActual){
  setEdicionesCampo(prev=>Object.assign({},prev,{[campo]:valorActual!=null?String(valorActual):''}));
}
function cancelarEdicionCampo(campo){
  setEdicionesCampo(prev=>{const n=Object.assign({},prev);delete n[campo];return n;});
}
async function confirmarEdicionCampo(campo,tipo){
  const bruto=edicionesCampo[campo];
  const valor=tipo==='number'?(parseFloat(bruto)||0):bruto;
  // Mensajero y Comuna son 2 de los campos críticos -- aunque acá ya hay un paso de
  // "✎ Editar" antes de guardar, ese ✓ aplicaba directo sin mostrar valor anterior vs nuevo.
  // Ahora pasan por el mismo modal de confirmación que el resto de la tabla/detalle.
  // FIX 2026-10-03 (Secciones): 'seccion' se suma a este grupo -- también afecta dinero (cambia
  // la tarifa de cobro y de pago de este envío puntual), así que amerita el mismo paso de
  // confirmación antes de aplicar el cambio.
  if(campo==='mensajero'||campo==='comuna'||campo==='seccion'){
    const anterior=detalleEnvio[campo];
    const etiquetaVacio=campo==='mensajero'?'Sin asignar':campo==='comuna'?'Sin comuna':'Sin sección';
    const valorFinal=campo==='seccion'?(valor||null):valor;
    if(String(valorFinal||'')===String(anterior||'')){cancelarEdicionCampo(campo);return;}
    const labelCampo=campo==='mensajero'?'Mensajero':campo==='comuna'?'Comuna':'Sección';
    pedirConfirmacionCambio(labelCampo,anterior||etiquetaVacio,valorFinal||etiquetaVacio,async()=>{await guardarCampoDetalle(campo,valorFinal);});
    cancelarEdicionCampo(campo);
    return;
  }
  await guardarCampoDetalle(campo,valor);
  cancelarEdicionCampo(campo);
}
function renderCampoEditable(campo){
  const enEdicion=Object.prototype.hasOwnProperty.call(edicionesCampo,campo.key);
  const valorActual=detalleEnvio[campo.key];
  const vacio=valorActual==null||valorActual===''||(campo.key==='monto'&&!(valorActual>0));
  const setE=v=>setEdicionesCampo(prev=>Object.assign({},prev,{[campo.key]:v}));
  return React.createElement("div",{key:campo.key,className:'edx-f'+(enEdicion?' edx-on':''),onClick:enEdicion?undefined:()=>iniciarEdicionCampo(campo.key,valorActual),title:enEdicion?undefined:'Tocar para editar'},
    React.createElement("div",{className:'edx-lab'},campo.label,!enEdicion&&React.createElement("span",{className:'edx-pen'},"Editar")),
    enEdicion
      ?React.createElement("div",{style:{display:'flex',gap:6},onClick:e=>e.stopPropagation()},
          campo.tipo==='select'
            ?React.createElement("select",{className:'form-input',value:edicionesCampo[campo.key],onChange:e=>setE(e.target.value),autoFocus:true,style:{margin:0}},campo.opciones.map(o=>React.createElement("option",{key:o,value:o},o)))
            :campo.tipo==='seccion'
            ?React.createElement("select",{className:'form-input',value:edicionesCampo[campo.key],onChange:e=>setE(e.target.value),autoFocus:true,style:{margin:0}},
                React.createElement("option",{value:''},"Sin sección"),seccionesActivas.map(x=>React.createElement("option",{key:x,value:x},x)))
            :React.createElement("input",{className:'form-input',type:campo.tipo==='number'?'number':campo.tipo==='date'?'date':'text',value:edicionesCampo[campo.key],onChange:e=>setE(e.target.value),onKeyDown:e=>{if(e.key==='Enter')confirmarEdicionCampo(campo.key,campo.tipo);if(e.key==='Escape')cancelarEdicionCampo(campo.key);},autoFocus:true,style:{margin:0,fontSize:14}}),
          React.createElement("button",{className:'edx-ok',onClick:()=>confirmarEdicionCampo(campo.key,campo.tipo)},"Guardar"),
          React.createElement("button",{className:'edx-no',onClick:()=>cancelarEdicionCampo(campo.key)},"Cancelar"))
      :React.createElement("div",{className:'edx-val'+(vacio?' edx-vacio':'')},valorMostradoCampo(campo.key,valorActual))
  );
}
// 15-12-2026: rediseño de la ficha del envío (Luis: "tiene la información correcta pero se ve antiguo").
var EDX_CSS='.edx-wrap{font-family:"DM Sans",system-ui,sans-serif;color:#23261a}'
+'.edx-hero{border-radius:18px;padding:18px 20px;background:linear-gradient(135deg,#23261a 0%,#353a26 100%);color:#f3efe2;margin-bottom:14px;position:relative;overflow:hidden}'
+'.edx-hero:after{content:"";position:absolute;right:-60px;top:-60px;width:200px;height:200px;border-radius:50%;background:radial-gradient(circle,rgba(200,168,75,.28),transparent 70%)}'
+'.edx-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;position:relative;z-index:1}'
+'.edx-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:.2px}'
+'.edx-pill i{width:7px;height:7px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor}'
+'.edx-cod{font-family:"JetBrains Mono",monospace;font-size:12.5px;padding:5px 10px;border-radius:8px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);cursor:pointer;color:#e8e2cc}'
+'.edx-cod:hover{background:rgba(255,255,255,.14)}'
+'.edx-tag{font-size:11px;font-weight:700;padding:5px 10px;border-radius:8px;background:rgba(200,168,75,.18);color:#e8c766}'
+'.edx-dest{font-size:24px;font-weight:800;letter-spacing:-.3px;line-height:1.15;position:relative;z-index:1}'
+'.edx-dir{font-size:14px;color:rgba(243,239,226,.75);margin-top:4px;position:relative;z-index:1}'
+'.edx-acc{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;position:relative;z-index:1}'
+'.edx-acc a,.edx-acc span{font-size:12px;font-weight:700;padding:7px 12px;border-radius:10px;background:rgba(255,255,255,.08);color:#f3efe2;text-decoration:none;border:1px solid rgba(255,255,255,.1)}'
+'.edx-acc a:hover{background:rgba(255,255,255,.16)}'
+'.edx-cli{display:flex;align-items:center;gap:10px;margin-top:14px;padding-top:14px;border-top:1px solid rgba(255,255,255,.1);position:relative;z-index:1}'
+'.edx-cli label{font-size:11px;font-weight:700;color:rgba(243,239,226,.55);text-transform:uppercase;letter-spacing:1px}'
+'.edx-cli select{flex:1;min-width:0;padding:8px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#fff;font:700 14px "DM Sans",sans-serif;outline:none;cursor:pointer}'
+'.edx-cli select option{color:#23261a}'
+'.edx-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}'
+'.edx-k{background:#fff;border:1px solid rgba(43,46,32,.08);border-radius:14px;padding:12px 14px;box-shadow:0 1px 2px rgba(43,46,32,.05)}'
+'.edx-k b{display:block;font-size:10.5px;font-weight:700;color:#8a8672;text-transform:uppercase;letter-spacing:.8px;margin-bottom:5px}'
+'.edx-k div{font-size:18px;font-weight:800;color:#23261a;line-height:1.15}'
+'.edx-k small{display:block;font-size:11.5px;color:#8a8672;margin-top:3px}'
+'.edx-sec{font-size:11px;font-weight:800;color:#8a8672;text-transform:uppercase;letter-spacing:1.2px;margin:18px 2px 8px}'
+'.edx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr));gap:8px}'
+'.edx-f{background:#fff;border:1px solid rgba(43,46,32,.08);border-radius:12px;padding:10px 14px;cursor:pointer;transition:border-color .15s,box-shadow .15s;min-width:0}'
+'.edx-f:hover{border-color:rgba(200,168,75,.6);box-shadow:0 2px 10px rgba(43,46,32,.07)}'
+'.edx-f.edx-on{cursor:default;border-color:#C8A84B;box-shadow:0 0 0 3px rgba(200,168,75,.15)}'
+'.edx-lab{display:flex;justify-content:space-between;align-items:center;font-size:10.5px;font-weight:700;color:#8a8672;text-transform:uppercase;letter-spacing:.8px;margin-bottom:4px}'
+'.edx-pen{font-size:10.5px;color:#b08f30;text-transform:none;letter-spacing:0;opacity:0;transition:opacity .15s}'
+'.edx-f:hover .edx-pen{opacity:1}'
+'.edx-val{font-size:15px;font-weight:600;color:#23261a;overflow-wrap:anywhere}'
+'.edx-vacio{color:#b5b19e;font-weight:500}'
+'.edx-ok,.edx-no{border:none;border-radius:9px;padding:6px 12px;font:700 12px "DM Sans",sans-serif;cursor:pointer;white-space:nowrap}'
+'.edx-ok{background:#2e7d4f;color:#fff}.edx-no{background:rgba(43,46,32,.08);color:#23261a}'
+'.edx-seg{display:flex;gap:4px;padding:4px;border-radius:12px;background:rgba(43,46,32,.06)}'
+'.edx-seg button{flex:1;border:none;border-radius:9px;padding:9px 8px;font:700 13px "DM Sans",sans-serif;cursor:pointer;background:transparent;color:#5d5a48}'
+'.edx-seg button.on{background:#fff;color:#23261a;box-shadow:0 1px 4px rgba(43,46,32,.15)}'
+'.edx-seg button.on.xl{background:linear-gradient(135deg,#C8A84B,#a8842e);color:#fff}'
+'.edx-nota{border-radius:12px;padding:11px 14px;font-size:13.5px;background:rgba(200,168,75,.1);border:1px solid rgba(200,168,75,.3);color:#4a4636;margin-top:8px}'
+'.edx-tl{position:relative;padding-left:22px;max-height:340px;overflow-y:auto;background:#fff;border:1px solid rgba(43,46,32,.08);border-radius:14px;padding-top:6px;padding-bottom:6px}'
+'.edx-tl-it{position:relative;padding:10px 12px 10px 6px;display:flex;gap:10px;align-items:flex-start}'
+'.edx-tl-it:before{content:"";position:absolute;left:-12px;top:0;bottom:0;width:2px;background:rgba(43,46,32,.08)}'
+'.edx-tl-it:after{content:"";position:absolute;left:-17px;top:15px;width:12px;height:12px;border-radius:50%;background:var(--dc);box-shadow:0 0 0 3px #fff,0 0 0 4px rgba(43,46,32,.08)}'
+'.edx-tl-it:first-child:before{top:16px}.edx-tl-it:last-child:before{bottom:calc(100% - 16px)}';
function edxCss(){if(document.getElementById('edx-css'))return;var st=document.createElement('style');st.id='edx-css';st.textContent=EDX_CSS;document.head.appendChild(st);}
function edxDur(ms){if(!(ms>0))return '—';var m=Math.round(ms/60000);if(m<60)return m+' min';var h=Math.floor(m/60);if(h<48)return h+' h '+(m%60?(m%60)+' min':'');return Math.round(h/24)+' días';}
function edxResumen(){
  const e=detalleEnvio;const cd=clientesActivos.find(c=>c.nombre===e.cliente)||(clientes||[]).find(c=>c.nombre===e.cliente)||{};
  const kg=parseFloat(e.peso)||0;const com=String(e.comuna||'').toUpperCase();const pc=(parseFloat(e.monto)||0)>0;
  let tipo='Normal',val=+cd.tarifa||0;
  if(kg>18&&(+cd.tarifa18kg||+cd.tarifa10kg)){tipo='XXL';val=+cd.tarifa18kg||+cd.tarifa10kg;}
  else if(kg>10&&+cd.tarifa10kg){tipo='XL';val=+cd.tarifa10kg;}
  else if(com.includes('COLINA')&&+cd.tarifaColina){tipo='Colina';val=+cd.tarifaColina;}
  else if(com.includes('HURTADO')&&+cd.tarifaPH){tipo='Padre Hurtado';val=+cd.tarifaPH;}
  else if(pc){tipo='Por cobrar';val=+window.__tarPorCobrar||3000;}
  const hist=(historialReal||[]).slice().sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  const ini=e.created_at?new Date(e.created_at):(hist[0]?new Date(hist[0].created_at):null);
  const ent=hist.filter(h=>h.estado==='entregado').pop();
  const reag=hist.filter(h=>h.estado==='reprogramado'||h.estado==='en_bodega_fecha').length;
  const tiempo=ini?(ent?edxDur(new Date(ent.created_at)-ini):edxDur(Date.now()-ini)):'—';
  const fmt=n=>'$'+Math.round(n||0).toLocaleString('es-CL');
  return React.createElement("div",{className:'edx-kpis'},
    React.createElement("div",{className:'edx-k'},React.createElement("b",null,'Cobro al cliente'),React.createElement("div",null,val?fmt(val):'—'),React.createElement("small",null,tipo+(cd.pagaIVA?' · + IVA':''))),
    React.createElement("div",{className:'edx-k'},React.createElement("b",null,ent?'Tiempo de entrega':'Tiempo en curso'),React.createElement("div",null,tiempo),React.createElement("small",null,ini?'desde '+ini.toLocaleDateString('es-CL',{day:'2-digit',month:'2-digit'})+' '+ini.toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'}):'sin fecha de ingreso')),
    React.createElement("div",{className:'edx-k'},React.createElement("b",null,'Reagendas'),React.createElement("div",null,String(reag)),React.createElement("small",null,reag?'intentos antes del cierre':'sin reagendas')),
    React.createElement("div",{className:'edx-k'},React.createElement("b",null,pc?'Por cobrar':'Tipo de envío'),React.createElement("div",null,pc?fmt(e.monto):fuenteLabel(e.fuente||'')||'—'),React.createElement("small",null,pc?'a cobrar al destinatario':(hist.length+' movimientos en el historial'))));
}
function edxHero(){
  const e=detalleEnvio;const inf=estadoInfo(estV(e));const tel=String(e.telefono||'').replace(/[^0-9+]/g,'');
  const q=encodeURIComponent([e.direccion,e.comuna,'Chile'].filter(Boolean).join(', '));
  return React.createElement("div",{className:'edx-hero'},
    React.createElement("div",{className:'edx-top'},
      React.createElement("span",{className:'edx-pill',style:{background:'#fff',color:inf.color}},React.createElement("i",null),inf.label),
      React.createElement("span",{className:'edx-cod',title:'Copiar código',onClick:()=>{try{navigator.clipboard.writeText(e.codigo).then(()=>toast('Código copiado'),()=>{});}catch(_){}}},e.codigo),
      (parseFloat(e.monto)||0)>0&&React.createElement("span",{className:'edx-tag'},'Por cobrar $'+Number(e.monto).toLocaleString('es-CL')),
      e.tuvo_siniestro&&React.createElement("span",{className:'edx-tag',style:{background:'rgba(220,70,70,.2)',color:'#ff9b9b'}},'Siniestro')),
    React.createElement("div",{className:'edx-dest'},e.destinatario||'Sin destinatario'),
    React.createElement("div",{className:'edx-dir'},[e.direccion,e.comuna].filter(Boolean).join(' · ')||'Sin dirección'),
    React.createElement("div",{className:'edx-acc'},
      (e.direccion||e.comuna)&&React.createElement("a",{href:'https://www.google.com/maps/search/?api=1&query='+q,target:'_blank',rel:'noopener noreferrer'},'Ver en mapa'),
      tel&&React.createElement("a",{href:'https://wa.me/'+(tel.length===9?'56'+tel:tel.replace(/^\+/,'')),target:'_blank',rel:'noopener noreferrer'},'WhatsApp '+e.telefono),
      React.createElement("span",null,'Mensajero: '+((e.mensajero&&e.mensajero.replace(/,\s*/g,' '))||'Sin asignar'))),
    React.createElement("div",{className:'edx-cli'},React.createElement("label",null,'Cliente'),
      React.createElement("select",{value:e.cliente||'',onChange:ev=>{const nc=ev.target.value;if(nc===(e.cliente||''))return;pedirConfirmacionCambio('Cliente',e.cliente||'Sin cliente',nc||'Sin cliente',async()=>{setDetalleEnvio(prev=>({...prev,cliente:nc}));setEnvios(prev=>prev.map(ev2=>ev2.codigo===e.codigo?{...ev2,cliente:nc}:ev2));await db.from('envios').update({cliente:nc}).eq('codigo',e.codigo);toast('Cliente cambiado a '+nc);});}},
        React.createElement("option",{value:''},'Sin cliente'),clientesActivos.map(c=>React.createElement("option",{key:c.id,value:c.nombre},c.nombre)))));
}
// Nota privada (solo admin) y valor del siniestro: antes vivían en el panel separado "Editar
// Campos del Envío" más abajo del historial -- ahora son parte de la misma ficha unificada, con
// el mismo mecanismo de edición de un click que el resto de los campos.
function renderCampoLargo(campo,label,tipo,candado){
  const enEdicion=Object.prototype.hasOwnProperty.call(edicionesCampo,campo);
  const valorActual=detalleEnvio[campo];
  const txt=tipo==='number'?(valorActual>0?'$'+Number(valorActual).toLocaleString('es-CL'):''):(valorActual||'');
  return React.createElement("div",{key:campo,className:'edx-f'+(enEdicion?' edx-on':''),style:{marginTop:8,background:candado?'#fffdf6':'#fff7f6',borderColor:candado?'rgba(200,168,75,.35)':'rgba(176,48,48,.3)'},onClick:enEdicion?undefined:()=>iniciarEdicionCampo(campo,valorActual)},
    React.createElement("div",{className:'edx-lab'},label,!enEdicion&&React.createElement("span",{className:'edx-pen'},"Editar")),
    enEdicion
      ?React.createElement("div",{style:{display:'flex',gap:6},onClick:e=>e.stopPropagation()},
          React.createElement("input",{className:'form-input',type:tipo,value:edicionesCampo[campo],onChange:e=>setEdicionesCampo(prev=>Object.assign({},prev,{[campo]:e.target.value})),onKeyDown:e=>{if(e.key==='Enter')confirmarEdicionCampo(campo,tipo);if(e.key==='Escape')cancelarEdicionCampo(campo);},autoFocus:true,style:{margin:0}}),
          React.createElement("button",{className:'edx-ok',onClick:()=>confirmarEdicionCampo(campo,tipo)},"Guardar"),
          React.createElement("button",{className:'edx-no',onClick:()=>cancelarEdicionCampo(campo)},"Cancelar"))
      :React.createElement("div",{className:'edx-val'+(txt?'':' edx-vacio'),style:{fontSize:14,fontWeight:500}},txt||'Sin nota')
  );
}
// Ficha del envío + confirmación de cambios. La usan la pantalla completa y el modo soloFicha.
const fichaUI=React.createElement(React.Fragment,null,confirmCambio&&/*#__PURE__*/React.createElement('div',{style:{position:'relative',zIndex:1300}},React.createElement(Modal,{title:'¿Confirmas este cambio?',onClose:cancelarConfirmCambio,blockBackdropClose:true},
  React.createElement('div',{style:{padding:'4px 4px 18px'}},
    React.createElement('div',{style:{fontSize:11,color:'var(--text-mid)',marginBottom:10,fontWeight:700,textTransform:'uppercase',letterSpacing:1.5}},confirmCambio.campoLabel),
    React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',fontSize:15}},
      React.createElement('span',{style:{padding:'6px 10px',borderRadius:8,background:'rgba(176,48,48,0.08)',border:'1px solid rgba(176,48,48,0.25)',color:'#8a2020',textDecoration:'line-through'}},confirmCambio.anterior),
      React.createElement('span',{style:{color:'var(--gold)',fontSize:18}},'→'),
      React.createElement('span',{style:{padding:'6px 10px',borderRadius:8,background:'rgba(46,125,79,0.1)',border:'1px solid rgba(46,125,79,0.3)',color:'#2e7d4f',fontWeight:700}},confirmCambio.nuevo)
    )
  ),
  React.createElement('div',{className:'modal-actions'},
    React.createElement('button',{className:'btn-secondary',onClick:cancelarConfirmCambio},'Cancelar'),
    React.createElement('button',{className:'btn-primary',onClick:aplicarConfirmCambio,autoFocus:true},'✓ Confirmar')
  )
)),reportarDetalle&&detalleEnvio&&window.OperacionesReportarModal&&React.createElement(window.OperacionesReportarModal,{envio:detalleEnvio,toast:toast,nombreUsuario:(window.__app.perfil&&window.__app.perfil.nombre)||null,onClose:function(){setReportarDetalle(false);},onDone:function(fila){setReportadoDetalle(Object.assign({codigo:detalleEnvio.codigo},fila||{}));}}),detalleEnvio&&/*#__PURE__*/React.createElement(Modal,{title:'Envío '+detalleEnvio.codigo,sub:soloFicha&&soloFicha.posicion||undefined,wide:true,onClose:cerrarFicha},
  soloFicha&&(soloFicha.onAnterior||soloFicha.onSiguiente)&&React.createElement('div',{style:{display:'flex',gap:6,marginBottom:12}},
    React.createElement('button',{type:'button',className:'btn-secondary',disabled:!soloFicha.onAnterior,onClick:soloFicha.onAnterior||undefined,style:{padding:'7px 14px',fontSize:12.5,opacity:soloFicha.onAnterior?1:.4}},'Anterior'),
    React.createElement('button',{type:'button',className:'btn-secondary',disabled:!soloFicha.onSiguiente,onClick:soloFicha.onSiguiente||undefined,style:{padding:'7px 14px',fontSize:12.5,opacity:soloFicha.onSiguiente?1:.4}},'Siguiente')),
  // Exportar PDF (28-10-2026): comprobante de entrega / informe de estado (modules/doc-pdf.js).
  React.createElement('div',{style:{display:'flex',justifyContent:'flex-end',alignItems:'center',gap:8,marginBottom:12,flexWrap:'wrap'}},
    // Reportar (05-11-2026): exactamente el mismo modal de Firmas en Vivo (modules/operaciones.js):
    // agregar al informe de operadores, dejar constancia en el Cierre Diario o multar.
    reportadoDetalle&&reportadoDetalle.codigo===detalleEnvio.codigo?React.createElement('span',{title:'Falta: '+(reportadoDetalle.falta||'—')+(reportadoDetalle.accion?'\nAcción: '+reportadoDetalle.accion:''),style:{fontSize:11,fontWeight:700,color:'#b03030',padding:'6px 10px',border:'1px solid rgba(176,48,48,0.3)',borderRadius:6,background:'rgba(176,48,48,0.06)'}},'Reportado'+(reportadoDetalle.reportado_por?' por '+reportadoDetalle.reportado_por:'')):
    React.createElement('button',{type:'button',onClick:function(){loadScriptOnce('operaciones','modules/operaciones.js').then(function(){setReportarDetalle(true);}).catch(function(){toast('No se pudo abrir Reportar');});},style:{padding:'8px 14px',borderRadius:6,border:'1px solid rgba(176,48,48,0.35)',background:'rgba(176,48,48,0.06)',color:'#b03030',fontWeight:700,fontSize:12,cursor:'pointer'}},'⚠ Reportar'),
    React.createElement(window.BotonPDFIdiomas,{codigo:detalleEnvio.codigo,className:'btn-primary',style:{padding:'8px 16px',fontSize:12}})),
  /*#__PURE__*/detalleEnvio.fuente==='etiqueta'&&React.createElement("div",{style:{display:'flex',justifyContent:'center',marginBottom:16}},/*#__PURE__*/React.createElement(EtiquetaPreview,{envio:detalleEnvio,logoSrc:(document.querySelector('.logo-img')||{}).src||''})),
  (edxCss(),null),
  edxHero(),
  soloFicha&&barraFicha(),
  edxResumen(),
  // ── Banner de siniestro ──
  /*#__PURE__*/detalleEnvio.tuvo_siniestro&&React.createElement('div',{style:{marginBottom:16,padding:'10px 14px',background:'rgba(198,40,40,0.08)',border:'1px solid rgba(198,40,40,0.35)',borderRadius:8,color:'#C62828'}},
    React.createElement('div',{style:{fontWeight:700,fontSize:13}},'⚠ Este código tuvo un Siniestro registrado'),
    siniestroDetalle.length===0?React.createElement('div',{style:{fontSize:11,marginTop:4,opacity:0.8}},'Cargando detalle del siniestro...'):
    siniestroDetalle.map(function(s){return React.createElement('div',{key:s.id,style:{fontSize:12,marginTop:6,lineHeight:1.6}},
      'Fecha: '+(s.fecha_siniestro||'—')+' · Mensajero: '+(s.mensajero||'—')+' · Valor del paquete: '+(detalleEnvio.valor_siniestro?'$'+Number(detalleEnvio.valor_siniestro).toLocaleString('es-CL'):'—'),
      React.createElement('br',null),
      'Descuento a cliente: ',s.descontado_cliente?'✓ Aplicado ($'+Number(s.descontado_cliente_valor||0).toLocaleString('es-CL')+')':'Pendiente',
      ' · Descuento a mensajero: ',s.descontado_mensajero?'✓ Aplicado ($'+Number(s.descontado_mensajero_valor||0).toLocaleString('es-CL')+', semana '+s.descontado_mensajero_semana+')':'Pendiente'
    );}),
    React.createElement('div',{style:{fontSize:11,marginTop:6,opacity:0.85}},'Para aplicar o deshacer un descuento, ve a la sección "⚠ Siniestros".')
  ),
  // ── Datos ──
  React.createElement("div",{className:'edx-sec'},'Datos del envío'),
  React.createElement("div",{className:'edx-grid',style:{marginBottom:8}},
    CAMPOS_ENVIO_DETALLE.map(campo=>renderCampoEditable(campo))),
  React.createElement("div",{className:'edx-sec'},'Tamaño para el cobro'),
  React.createElement("div",null,
    // 14-12-2026: tamaño del paquete para el cobro. XL = más de 7 kg, XXL = más de 17 kg (cada cliente tiene su precio).
    // Se guarda en envios.peso como marca (11 = XL, 19 = XXL, 0 = normal), que es lo que lee el cobro.
    (function(){const kg=parseFloat(detalleEnvio.peso)||0;const act=kg>18?'xxl':kg>10?'xl':'normal';
      const op=[['normal','Normal',0],['xl','XL · más de 7 kg',11],['xxl','XXL · más de 17 kg',19]];
      return React.createElement("div",{key:'tamano',className:'edx-f',style:{cursor:'default'}},
        React.createElement("div",{className:'edx-seg'},op.map(o=>{const on=act===o[0];return React.createElement("button",{key:o[0],type:'button',className:(on?'on':'')+(on&&o[0]!=='normal'?' xl':''),
          onClick:()=>{if(on)return;pedirConfirmacionCambio('Tamaño',op.find(x=>x[0]===act)[1],o[1],async()=>{await guardarCampoDetalle('peso',o[2]);});}},o[1]);})),
        React.createElement("div",{style:{fontSize:11.5,color:'#8a8672',marginTop:8}},'XL y XXL se cobran con el precio especial de '+(detalleEnvio.cliente||'el cliente')+'.'));})()
  ),
  React.createElement("div",{className:'edx-sec'},'Notas'),
  renderCampoLargo('nota_admin','Nota privada · solo administración','text',true),
  detalleEnvio.estado==='siniestro'&&renderCampoLargo('valor_siniestro','Valor del producto siniestrado ($) — solo administrativos','number',false),
  detalleEnvio.nota&&React.createElement("div",{className:'edx-nota'},React.createElement("b",{style:{display:'block',fontSize:10.5,textTransform:'uppercase',letterSpacing:.8,color:'#8a8672',marginBottom:3}},'Indicación de entrega'),detalleEnvio.nota),
  React.createElement("div",{className:'edx-sec'},'Historial'),
  React.createElement("div",{className:'edx-tl',style:{marginBottom:16}},
    cargandoHistorial?React.createElement("div",{style:{padding:16,textAlign:'center',color:'var(--text-soft)',fontSize:12}},"Cargando historial..."):
    historialReal.length===0?React.createElement("div",{style:{padding:16,textAlign:'center',color:'var(--text-soft)',fontSize:12}},"Sin registros de historial detallado para este envío (puede ser un paquete anterior a esta función)."):
    historialReal.map((h,i)=>/*#__PURE__*/React.createElement("div",{key:h.id||i,className:'edx-tl-it',style:{'--dc':estadoInfo(estH(h)).color}},
      /*#__PURE__*/React.createElement("div",{style:{flex:1}},
        /*#__PURE__*/React.createElement("div",{style:{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}},
          /*#__PURE__*/React.createElement("span",{style:{fontSize:13,fontWeight:700,color:estadoInfo(estH(h)).color}},estadoInfo(estH(h)).label),
          /*#__PURE__*/React.createElement("span",{style:{fontSize:9,fontWeight:700,padding:'1px 7px',borderRadius:10,background:canalInfo(h.canal).bg,color:canalInfo(h.canal).color}},canalInfo(h.canal).label)
        ),
        /*#__PURE__*/React.createElement("div",{style:{fontSize:12,color:'var(--text-mid)',marginTop:3,fontWeight:600}},h.usuario||'Sistema'),
        h.nota&&/*#__PURE__*/React.createElement("div",{style:{fontSize:11,color:'var(--text-soft)',marginTop:2,fontStyle:'italic'}},h.nota),
        // Evidencia geo-verificada (Fase 1/Tasa de Gestión): solo existe en entradas Reprogramado
        // con la verificación GPS activa. gestion_verificada true = quedó dentro del radio
        // configurado (verde); false = el mensajero SÍ mandó GPS pero quedó fuera del radio (rojo,
        // para que salte a la vista si algo no corresponde); null con lat/lng presente = no se pudo
        // comparar contra el domicilio (ej. el envío todavía no tenía coordenadas geocodificadas en
        // ese momento) -- ninguno de los dos casos es un error de carga, así que se muestra neutro.
        h.gestion_lat!=null&&h.gestion_lng!=null&&/*#__PURE__*/React.createElement("div",{style:{marginTop:5,display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}},
          /*#__PURE__*/React.createElement("span",{style:{fontSize:10,fontWeight:800,padding:'2px 8px',borderRadius:10,whiteSpace:'nowrap',background:h.gestion_verificada===true?'rgba(46,125,79,0.12)':h.gestion_verificada===false?'rgba(176,48,48,0.14)':'rgba(122,125,106,0.12)',color:h.gestion_verificada===true?'#2e7d4f':h.gestion_verificada===false?'#b03030':'#7a7d6a',border:'1px solid '+(h.gestion_verificada===true?'rgba(46,125,79,0.4)':h.gestion_verificada===false?'rgba(176,48,48,0.5)':'rgba(122,125,106,0.3)')}},
            h.gestion_verificada===true?'✓ Dentro del radio':h.gestion_verificada===false?'⚠ FUERA DEL RADIO':'○ Sin comparar',
            h.gestion_distancia_m!=null?(' · '+Math.round(h.gestion_distancia_m)+' m del domicilio'):''
          ),
          /*#__PURE__*/React.createElement("a",{href:'https://www.google.com/maps?q='+h.gestion_lat+','+h.gestion_lng,target:'_blank',rel:'noopener noreferrer',onClick:function(ev){ev.stopPropagation();},style:{fontSize:10,fontWeight:700,color:'var(--gold)',textDecoration:'underline'}},'📍 Ver ubicación en Maps')
        )
      ),
      /*#__PURE__*/React.createElement("div",{style:{fontSize:10,color:'var(--text-soft)',fontFamily:'JetBrains Mono',whiteSpace:'nowrap',textAlign:'right'}},new Date(h.created_at).toLocaleString('es-CL',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'})),
      (esAdmin||esSuperAdmin)&&React.createElement("button",{onClick:async()=>{
        if(!window.confirm('¿Borrar esta entrada del historial? No se puede deshacer.'))return;
        // Antes, borrar la entrada que representaba el estado ACTUAL dejaba un aviso rojo aparte
        // ("Revertir al estado anterior") que había que confirmar con un click extra. Luis pidió
        // que no exista ese botón: si borrás la entrada del estado vigente, el envío cae solo al
        // estado de la entrada más reciente que quede en el historial -- sin un paso manual más,
        // y sin dejar un nuevo registro de "cambio de estado" (es una corrección, no un evento nuevo).
        const eraLaActual=historialReal.length>0&&historialReal[0].id===h.id;
        try{
          await db.from('historial_envios').delete().eq('id',h.id);
          const restante=historialReal.filter(x=>x.id!==h.id);
          setHistorialReal(restante);
          if(eraLaActual&&restante.length>0&&restante[0].estado!==detalleEnvio.estado){
            const nuevoEstado=restante[0].estado;
            try{await db.from('envios').update({estado:nuevoEstado}).eq('codigo',detalleEnvio.codigo);}catch(errEst){console.warn('No se pudo sincronizar el estado tras borrar historial:',errEst.message);}
            setDetalleEnvio(prev=>prev?Object.assign({},prev,{estado:nuevoEstado}):prev);
            setEnvios(prev=>prev.map(e=>e.id===detalleEnvio.id?Object.assign({},e,{estado:nuevoEstado}):e));
            toast('✓ Entrada borrada — el envío volvió a "'+estadoInfo(nuevoEstado).label+'"');
          }else{
            toast('✓ Entrada de historial borrada');
          }
        }catch(e){toast('⚠ No se pudo borrar la entrada del historial: '+e.message);}
      },title:'Borrar entrada',style:{background:'none',border:'none',color:'var(--danger)',cursor:'pointer',fontSize:14,fontWeight:700,padding:'0 4px',lineHeight:1,flexShrink:0}},'✕')
    ))
  ),
  /*#__PURE__*/React.createElement(FotosEntregaConRecarga,{key:detalleEnvio.codigo+'_'+fotosReloadKey,codigo:detalleEnvio.codigo,fotoEtiquetaInicial:detalleEnvio.foto_etiqueta,esAdmin:(esAdmin||esSuperAdmin)}),
  React.createElement("div",{className:'edx-sec'},'Cambiar estado'),
  /*#__PURE__*/React.createElement("div",{style:{display:'flex',gap:8,flexWrap:'wrap'}},estadosEditables.map(est=>/*#__PURE__*/React.createElement("button",{key:est.val,onClick:()=>{if(est.val===detalleEnvio.estado)return;if(soloFicha){estadoDesdeFicha(est.val);return;}pedirConfirmacionCambio('Estado',estadoInfo(detalleEnvio.estado).label,est.label,async()=>{await cambiarEstado(new Set([detalleEnvio.id]),est.val);const _cod=detalleEnvio.codigo;try{const _r=await db.from('envios').select('estado').eq('codigo',_cod).maybeSingle();const _est=(_r&&_r.data&&_r.data.estado)||est.val;setDetalleEnvio(prev=>prev&&prev.codigo===_cod?({...prev,estado:_est}):prev);}catch(_e){setDetalleEnvio(prev=>({...prev,estado:est.val}));}setFotosReloadKey&&setFotosReloadKey(k=>k+1);setTimeout(()=>cargarHistorialReal(_cod),400);});},style:{padding:'6px 12px',borderRadius:7,border:'1px solid '+est.color,background:detalleEnvio.estado===est.val?est.bg:'transparent',color:est.color,fontSize:11,fontWeight:700,cursor:'pointer',opacity:detalleEnvio.estado===est.val?1:0.7}},detalleEnvio.estado===est.val?'✓ ':'',est.label))),
  /*#__PURE__*/React.createElement("div",{className:"modal-actions"},/*#__PURE__*/React.createElement("button",{className:"btn-secondary",onClick:cerrarFicha},"Cerrar"))));
if(soloFicha)return React.createElement(React.Fragment,null,
  fichaEstado&&React.createElement(Modal,{title:'Envío '+soloFicha.codigo,onClose:cerrarFicha},React.createElement('div',{style:{padding:'26px 10px',textAlign:'center',color:'var(--text-soft)'}},fichaEstado==='no'?'No se pudo abrir este envío. Puede que ya no exista.':'Cargando envío…')),
  fichaUI);
return/*#__PURE__*/React.createElement("div",{className:"ge-x sec-cockpit"},/*#__PURE__*/React.createElement("div",{className:"section-head",style:{flexWrap:'wrap',gap:10}},/*#__PURE__*/React.createElement("div",{style:{display:'flex',alignItems:'center',gap:12}},/*#__PURE__*/React.createElement("div",{className:"section-title"},"Gesti\xF3n de ",/*#__PURE__*/React.createElement("span",null,"Env\xEDos")),/*#__PURE__*/React.createElement("div",{style:{display:'flex',alignItems:'center',gap:6,background:'rgba(54,196,127,0.15)',border:'1px solid rgba(54,196,127,0.45)',borderRadius:20,padding:'4px 11px'}},/*#__PURE__*/React.createElement("div",{style:{width:8,height:8,borderRadius:'50%',background:'#36c47f',boxShadow:'0 0 8px #36c47f',animation:'pulse 2s infinite'}}),/*#__PURE__*/React.createElement("span",{style:{fontSize:10,color:'#6fe0a5',fontWeight:800,letterSpacing:1}},"TIEMPO REAL"))),/*#__PURE__*/React.createElement("div",{style:{display:'flex',gap:8,flexWrap:'wrap'}},/*#__PURE__*/React.createElement("button",{onClick:sincronizarDesdeSupabase,disabled:sincronizando,className:'btn-futurista btn-f-dark',style:{display:'flex',alignItems:'center',gap:6,opacity:sincronizando?0.7:1}},sincronizando?'↺ Sincronizando...':'↺ Sincronizar Riders'),
  (()=>{const listaNegraCount=lsLoad('envios_eliminados',[]).length;return/*#__PURE__*/React.createElement("button",{onClick:()=>setShowListaNegra(v=>!v),style:{padding:'8px 14px',borderRadius:8,border:'1px solid '+(listaNegraCount>0?'rgba(176,48,48,0.8)':'rgba(100,100,100,0.4)'),background:showListaNegra?'rgba(176,48,48,0.25)':(listaNegraCount>0?'rgba(176,48,48,0.15)':'rgba(80,80,80,0.12)'),color:'#ffffff',cursor:'pointer',fontWeight:700,fontSize:12,display:'flex',alignItems:'center',gap:6}},"⊘ Lista negra",(listaNegraCount>0&&/*#__PURE__*/React.createElement("span",{style:{background:'rgba(176,48,48,0.3)',borderRadius:10,padding:'1px 7px',fontSize:11}},listaNegraCount)));})(),/*#__PURE__*/React.createElement("input",{id:"gestion-pdf-inp",ref:pdfRef,type:"file",accept:"application/pdf",style:{display:'none'},onChange:e=>{const f=e.target.files[0];if(!f)return;importarPDF(f,window._colecta_pdf_cliente||clientePDF);e.target.value='';}})  ,/*#__PURE__*/React.createElement("button",{onClick:()=>setSubTab('nuevo'),className:'btn-futurista btn-f-gold'},"+ Nuevo Env\xEDo"))),showPDFModal&&/*#__PURE__*/React.createElement(Modal,{title:'📄 Importar PDF Flex',onClose:()=>{setShowPDFModal(false);setPdfPreview(null);setClientePDF('');}},
  !pdfPreview&&/*#__PURE__*/React.createElement('div',null,
    /*#__PURE__*/React.createElement('div',{className:'form-group'},
      /*#__PURE__*/React.createElement('label',{className:'form-label'},'1. Selecciona el cliente al que corresponde este PDF'),
      /*#__PURE__*/React.createElement('select',{className:'form-input',value:clientePDF,onChange:e=>setClientePDF(e.target.value)},
        /*#__PURE__*/React.createElement('option',{value:''},'Seleccionar cliente...'),
        clientesActivos.map(c=>/*#__PURE__*/React.createElement('option',{key:c.id,value:c.nombre},c.nombre))
      )
    ),
    clientePDF&&/*#__PURE__*/React.createElement('div',{className:'form-group'},
      /*#__PURE__*/React.createElement('label',{className:'form-label'},'2. Sube el PDF de etiquetas Flex'),
      procesandoPDF
        ?/*#__PURE__*/React.createElement('div',{style:{padding:'24px 16px'}},
            /*#__PURE__*/React.createElement('div',{style:{textAlign:'center',marginBottom:16}},
              /*#__PURE__*/React.createElement('div',{style:{fontSize:32,marginBottom:8,animation:'spin 1.5s linear infinite',display:'inline-block'}},'⏳'),
              /*#__PURE__*/React.createElement('div',{style:{fontWeight:700,color:'var(--dark)',marginBottom:4}},'Procesando PDF...'),
              /*#__PURE__*/React.createElement('div',{style:{fontSize:13,color:'var(--gold)',fontWeight:600,minHeight:20}},progresoPDF)
            ),
            /*#__PURE__*/React.createElement('div',{style:{background:'var(--cream)',borderRadius:10,height:8,overflow:'hidden',border:'1px solid var(--border)'}},
              /*#__PURE__*/React.createElement('div',{style:{
                height:'100%',
                borderRadius:10,
                background:'linear-gradient(90deg,var(--gold),#a87d2a)',
                width:(()=>{if(!progresoPDF)return'5%';const m=progresoPDF.match(/(\d+)\s*\/\s*(\d+)/);if(m){const pct=Math.round(parseInt(m[1])/parseInt(m[2])*100);return Math.max(10,pct)+'%';}if(progresoPDF.includes('Listo')||progresoPDF.includes('✅'))return'100%';if(progresoPDF.includes('Finalizando'))return'92%';if(progresoPDF.includes('Renderizando'))return'70%';if(progresoPDF.includes('IA')||progresoPDF.includes('extrayendo'))return'40%';if(progresoPDF.includes('Leyendo')||progresoPDF.includes('cargado'))return'15%';return'8%';})(),
                transition:'width 0.4s ease'
              }})
            ),
            /*#__PURE__*/React.createElement('div',{style:{textAlign:'center',fontSize:11,color:'var(--text-soft)',marginTop:8}},
              'Esto puede tomar 30-60 segundos para PDFs grandes'
            )
          )
        :/*#__PURE__*/React.createElement('div',{onClick:()=>pdfRef.current.click(),style:{border:'2px dashed rgba(200,168,75,0.4)',borderRadius:10,padding:'24px',textAlign:'center',cursor:'pointer',background:'rgba(200,168,75,0.04)',transition:'all 0.2s'},onMouseEnter:e=>e.currentTarget.style.borderColor='var(--gold)',onMouseLeave:e=>e.currentTarget.style.borderColor='rgba(200,168,75,0.4)'},
            /*#__PURE__*/React.createElement('div',{style:{fontSize:36,marginBottom:8}},'📄'),
            /*#__PURE__*/React.createElement('div',{style:{fontWeight:700,marginBottom:4}},'Clic para seleccionar PDF'),
            /*#__PURE__*/React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)'}},'Archivo .pdf de etiquetas Flex · Todos los envíos se cargarán al cliente: ',/*#__PURE__*/React.createElement('strong',{style:{color:'var(--gold)'}},clientePDF))
          )
    ),
    /*#__PURE__*/React.createElement('div',{className:'modal-actions'},
      /*#__PURE__*/React.createElement('button',{className:'btn-secondary',onClick:()=>{setShowPDFModal(false);setClientePDF('');}},'Cancelar')
    )
  ),
  pdfPreview&&/*#__PURE__*/React.createElement('div',null,
    /*#__PURE__*/React.createElement('div',{style:{background:'rgba(200,168,75,0.08)',border:'1px solid var(--gold-border)',borderRadius:8,padding:'12px 16px',marginBottom:16}},
      /*#__PURE__*/React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1.5,color:'var(--dark)',marginBottom:4}},'✓ PDF Procesado'),
      /*#__PURE__*/React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)'}},pdfPreview.total,' envíos encontrados',pdfPreview.conFoto>0?' · ':'',(pdfPreview.conFoto>0&&/*#__PURE__*/React.createElement('span',{style:{color:'var(--success)',fontWeight:700}},'📷 '+pdfPreview.conFoto+' con foto etiqueta')),(' · Cliente: '),/*#__PURE__*/React.createElement('strong',{style:{color:'var(--gold)'}},pdfPreview.cliente))
    ),
    /*#__PURE__*/React.createElement('div',{style:{maxHeight:300,overflowY:'auto',border:'1px solid var(--border)',borderRadius:8,marginBottom:16}},
      /*#__PURE__*/React.createElement('table',null,
        /*#__PURE__*/React.createElement('thead',null,/*#__PURE__*/React.createElement('tr',null,
          /*#__PURE__*/React.createElement('th',null,'Código'),
          /*#__PURE__*/React.createElement('th',null,'Destinatario'),
          /*#__PURE__*/React.createElement('th',null,'Dirección'),
          /*#__PURE__*/React.createElement('th',null,'Comuna')
        )),
        /*#__PURE__*/React.createElement('tbody',null,pdfPreview.envios.slice(0,20).map((e,i)=>
          /*#__PURE__*/React.createElement('tr',{key:i},
            /*#__PURE__*/React.createElement('td',{style:{fontFamily:'JetBrains Mono',fontSize:11,fontWeight:700}},e.codigo),
            /*#__PURE__*/React.createElement('td',{style:{fontSize:11}},e.destinatario||'—'),
            /*#__PURE__*/React.createElement('td',{style:{fontSize:11,color:'var(--text-soft)',maxWidth:120,overflow:'hidden',textOverflow:'ellipsis'}},e.direccion||'—'),
            /*#__PURE__*/React.createElement('td',null,/*#__PURE__*/React.createElement('span',{style:{background:'var(--dark-deep)',color:'var(--gold)',padding:'2px 6px',borderRadius:4,fontSize:10,fontWeight:700}},e.comuna||'—'))
          )
        )),
        pdfPreview.envios.length>20&&/*#__PURE__*/React.createElement('tbody',null,/*#__PURE__*/React.createElement('tr',null,
          /*#__PURE__*/React.createElement('td',{colSpan:4,style:{textAlign:'center',color:'var(--text-soft)',fontSize:12,padding:'8px'}},
            '...y '+(pdfPreview.envios.length-20)+' más'
          )
        ))
      )
    ),
    /*#__PURE__*/React.createElement('div',{className:'modal-actions'},
      /*#__PURE__*/React.createElement('button',{className:'btn-secondary',onClick:()=>{setPdfPreview(null);}}, '← Volver'),
      /*#__PURE__*/React.createElement('button',{className:'btn-primary',onClick:confirmarImportPDF},'✓ Confirmar · '+pdfPreview.total+' envíos → '+pdfPreview.cliente)
    )
  )
),
showListaNegra&&(()=>{const lista=lsLoad('envios_eliminados',[]);return/*#__PURE__*/React.createElement("div",{style:{background:'#fff',border:'1px solid rgba(176,48,48,0.25)',borderTop:'3px solid #e05555',borderRadius:10,padding:20,marginBottom:16,boxShadow:'0 2px 10px rgba(43,46,32,0.07)'}},
  React.createElement("div",{style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:14,flexWrap:'wrap',gap:8}},
    React.createElement("div",null,
      React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1.5,color:'var(--dark)'}},"Lista Negra — Envíos eliminados"),
      React.createElement("div",{style:{fontSize:12,color:'var(--text-soft)',marginTop:2}},"Estos códigos fueron eliminados manualmente y no volverán al sincronizar. ",React.createElement("strong",null,lista.length," código",lista.length!==1?'s':''," bloqueado",lista.length!==1?'s':''))
    ),
    React.createElement("div",{style:{display:'flex',gap:8}},
      lista.length>0&&React.createElement("button",{onClick:()=>{if(!window.confirm('¿Limpiar toda la lista negra? Los códigos podrán volver a sincronizarse desde Supabase.'))return;lsSave('envios_eliminados',[]);setShowListaNegra(false);toast('Lista negra limpiada');},style:{padding:'7px 14px',borderRadius:8,border:'1px solid rgba(176,48,48,0.3)',background:'rgba(176,48,48,0.06)',color:'#e05555',cursor:'pointer',fontWeight:700,fontSize:12}},"🗑 Limpiar todo"),
      React.createElement("button",{onClick:()=>setShowListaNegra(false),style:{padding:'7px 14px',borderRadius:8,border:'1px solid var(--border)',background:'var(--cream)',color:'var(--text-soft)',cursor:'pointer',fontWeight:700,fontSize:12}},"Cerrar")
    )
  ),
  lista.length===0
    ?React.createElement("div",{style:{textAlign:'center',padding:'20px',color:'var(--text-soft)',fontSize:13}},"✅ Lista vacía — no hay códigos bloqueados")
    :React.createElement("div",{style:{display:'flex',flexWrap:'wrap',gap:8,maxHeight:220,overflowY:'auto',padding:'4px 0'}},
      lista.map((cod,i)=>React.createElement("div",{key:cod,style:{display:'flex',alignItems:'center',gap:6,background:'rgba(176,48,48,0.06)',border:'1px solid rgba(176,48,48,0.2)',borderRadius:8,padding:'6px 10px'}},
        React.createElement("span",{style:{fontFamily:'JetBrains Mono',fontSize:12,fontWeight:700,color:'var(--dark)'}},cod),
        React.createElement("button",{onClick:()=>{const nueva=lista.filter(c=>c!==cod);lsSave('envios_eliminados',nueva);toast('Código '+cod+' quitado de lista negra');},style:{background:'none',border:'none',color:'rgba(176,48,48,0.6)',cursor:'pointer',fontSize:14,lineHeight:1,padding:'0 2px'}},"×")
      ))
    )
);
})(),
/*#__PURE__*/React.createElement('div',{className:'ge-band',style:{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap',padding:'10px 20px 12px'}},
  /*#__PURE__*/React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:20,letterSpacing:2.6,color:'#e8c766'}},'Período'),
  /*#__PURE__*/React.createElement('div',{style:{display:'inline-flex',gap:4,padding:4,borderRadius:14,background:'rgba(0,0,0,.35)',border:'1px solid rgba(255,255,255,.08)',boxShadow:'inset 0 2px 6px rgba(0,0,0,.45)'}},
  [{val:'hoy',label:'Hoy'},{val:'ayer',label:'Ayer'},{val:'semana',label:'Esta semana'},{val:'mes',label:'Mes'},{val:'rango',label:'Rango'}].map(function(p){return/*#__PURE__*/React.createElement('button',{key:p.val,onClick:function(){setPeriodo(p.val);setPage(1);},style:{padding:'10px 20px',borderRadius:11,border:'1px solid '+(periodo===p.val?'#f7dd8c':'transparent'),background:periodo===p.val?'linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829)':'transparent',color:periodo===p.val?'#1a1d13':'rgba(241,236,218,.82)',fontWeight:800,fontSize:15,cursor:'pointer',whiteSpace:'nowrap',boxShadow:periodo===p.val?'0 3px 0 #6d531a,0 6px 14px rgba(200,168,75,.35),inset 0 1px 0 rgba(255,255,255,.55)':'none'}},p.label);})),
  periodo==='mes'&&/*#__PURE__*/React.createElement('input',{type:'month',value:mesFiltro,onChange:function(e){setMesFiltro(e.target.value);setPage(1);},style:{padding:'5px 10px',borderRadius:8,border:'1px solid var(--gold)',fontSize:12,outline:'none',color:'var(--dark)'}}),
  periodo==='rango'&&/*#__PURE__*/React.createElement(React.Fragment,null,
    /*#__PURE__*/React.createElement('input',{type:'date',value:desde,onChange:function(e){setDesde(e.target.value);setPage(1);},style:{padding:'5px 10px',borderRadius:8,border:'1px solid var(--border)',fontSize:12,outline:'none'}}),
    /*#__PURE__*/React.createElement('span',{style:{color:'var(--text-soft)',fontSize:12}},'al'),
    /*#__PURE__*/React.createElement('input',{type:'date',value:hasta,onChange:function(e){setHasta(e.target.value);setPage(1);},style:{padding:'5px 10px',borderRadius:8,border:'1px solid var(--border)',fontSize:12,outline:'none'}})
  ),
  /*#__PURE__*/React.createElement('div',{style:{marginLeft:'auto',display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
    // NUEVO 2026-09-22: se agrega "retorno resuelto" al lado del contador de siempre -- Luis
    // necesita los dos números (recibido y retorno resuelto) a simple vista, sin cambiar de
    // vista, para armar su fórmula de cobro (recibido menos retorno). El primero (recibido) es
    // el mismo contador de siempre, solo con la etiqueta aclarada; el segundo es nuevo.
    // FIX 2026-10-03: Luis pidió que estos badges funcionen como filtro -- al hacer clic, ahora
    // aplican el mismo filtro que ya existía más abajo en las tarjetas de estado. "Recibidos en el
    // período" = tarjeta "Todos" (con 'vistaEstado' fijo en 'fusion', 'Todos' YA usa el criterio
    // "recibido" -- ver 'usaRecibido' más arriba -- así que el número calza exacto). "Retorno
    // resuelto en el período" = tarjeta "Retorno" (incluida en ESTADOS_ENVIO, siempre usa fecha
    // real sin importar la vista). El tercer badge (TOTAL A PAGAR) NO tiene filtro propio -- es una
    // resta entre dos criterios distintos (recibido vs. resuelto), no una lista de códigos real, así
    // que no hay ningún filtro que muestre exactamente "eso": se deja sin onClick a propósito.
    /*#__PURE__*/React.createElement('span',{onClick:()=>{setFiltroEst('todos');setPage(1);},title:'Envíos DESPACHADOS dentro del rango elegido (columna Fecha), en cualquier estado que estén ahora -- es el "recibido" de la fórmula de cobro (recibido − retorno). Clic para filtrar la tabla por esto.',className:'ge-badge',style:{display:'flex',alignItems:'center',gap:10,fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1,color:'#f1ecda',background:'linear-gradient(160deg,rgba(255,255,255,.10),rgba(255,255,255,.03))',border:'1px solid rgba(232,199,102,.45)',borderRadius:14,padding:'7px 16px',boxShadow:'inset 0 1px 0 rgba(255,255,255,.08)',cursor:'pointer'}},
      sincronizando?/*#__PURE__*/React.createElement('span',{style:{fontSize:13,fontFamily:'DM Sans',color:'var(--text-soft)'}},'Sincronizando...'):/*#__PURE__*/React.createElement(React.Fragment,null,
        /*#__PURE__*/React.createElement('span',{style:{color:'#e8c766',fontSize:28,lineHeight:1,textShadow:'0 0 14px rgba(232,199,102,.45)'}},enviosPeriodoTarjetas.length.toLocaleString('es-CL')),
        /*#__PURE__*/React.createElement('span',{style:{fontSize:11,fontFamily:'DM Sans',color:'rgba(233,228,210,.75)',letterSpacing:0,textTransform:'none',fontWeight:700}},'recibidos en el período')
      )
    ),
    /*#__PURE__*/React.createElement('span',{onClick:()=>{setFiltroEst('retorno');setPage(1);},title:'Envíos cuyo ÚLTIMO movimiento a Retorno ocurrió dentro del rango elegido, sin importar cuándo se despacharon -- mismo criterio que la vista "Resuelto en el período". Es el "retorno" de la fórmula de cobro (recibido − retorno). Clic para filtrar la tabla por esto.',className:'ge-badge',style:{display:'flex',alignItems:'center',gap:10,fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1,color:'#f1ecda',background:'linear-gradient(160deg,rgba(255,120,110,.14),rgba(255,255,255,.03))',border:'1px solid rgba(255,123,112,.5)',borderRadius:14,padding:'7px 16px',boxShadow:'inset 0 1px 0 rgba(255,255,255,.08)',cursor:'pointer'}},
      cargandoRetornadosReal?/*#__PURE__*/React.createElement('span',{style:{fontSize:13,fontFamily:'DM Sans',color:'var(--text-soft)'}},'Actualizando...'):/*#__PURE__*/React.createElement(React.Fragment,null,
        /*#__PURE__*/React.createElement('span',{style:{color:'#ff7b70',fontSize:28,lineHeight:1,textShadow:'0 0 14px rgba(255,123,112,.45)'}},retornadosPeriodoRealTarjetas.length.toLocaleString('es-CL')),
        /*#__PURE__*/React.createElement('span',{style:{fontSize:11,fontFamily:'DM Sans',color:'rgba(233,228,210,.75)',letterSpacing:0,textTransform:'none',fontWeight:700}},'retorno resuelto en el período')
      )
    ),
    // NUEVO 2026-09-23: tercer badge con el resultado YA calculado -- Luis pidió "una vista con
    // esta lógica" en vez de tener que restar los dos números de arriba a mano cada vez. Se pone
    // acá (fuera del selector de VISTA, junto a los otros dos) para que se vea SIEMPRE, sin
    // importar en qué vista esté parado -- es la fórmula de cobro (recibido − retorno) ya resuelta.
    /*#__PURE__*/React.createElement('span',{title:'Total a pagar/facturar = recibidos en el período MENOS retorno resuelto en el período. Ya calculado -- no hace falta restar a mano ni cambiar de vista. Este número es una resta entre dos criterios distintos (recibido y resuelto), no corresponde a una lista real de códigos -- por eso, a diferencia de los otros dos badges, no tiene filtro propio.',style:{display:'flex',alignItems:'center',gap:10,fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1,color:'#fff',background:'linear-gradient(180deg,#3fc27c,#23885a)',border:'1px solid #5fd896',borderRadius:14,padding:'7px 16px',boxShadow:'0 3px 0 #145a38,0 8px 18px rgba(54,196,127,.3),inset 0 1px 0 rgba(255,255,255,.35)'}},
      (sincronizando||cargandoRetornadosReal)?/*#__PURE__*/React.createElement('span',{style:{fontSize:13,fontFamily:'DM Sans',color:'#fff'}},'Calculando...'):/*#__PURE__*/React.createElement(React.Fragment,null,
        /*#__PURE__*/React.createElement('span',{style:{color:'#fff',fontSize:28,lineHeight:1}},(enviosPeriodoTarjetas.length-retornadosPeriodoRealTarjetas.length).toLocaleString('es-CL')),
        /*#__PURE__*/React.createElement('span',{style:{fontSize:11,fontFamily:'DM Sans',color:'rgba(255,255,255,0.85)',letterSpacing:0,textTransform:'none'}},'TOTAL A PAGAR (recibido − retorno)')
      )
    )
  )
),
// FIX 2026-10-03: se eliminó por completo el panel "Cuadre de Cierre" (la caja con "🧾 Cuadre de
// cierre (fecha real): X entregados − Y retornados = Z neto", el monto "$ a cobrar" debajo y el
// botón "Ver día por día") -- Luis confirmó que no lo usa y que no lo va a usar ("NO LO USO Y NO
// CREO QUE LO VAYA A USAR"). 'resumenCuadreCierre' (la función que calculaba estos números) NO se
// tocó -- sigue alimentando la hoja "Resumen" del Excel exportado más abajo, que sí se usa.
// NUEVO 2026-10-01: "Cuadre vs Cliente" -- la segunda mitad de lo que Luis hacía a mano en su
// planilla (ver Hoja1 del ejemplo que mandó para Super Xiyu): comparar, día de despacho por día
// de despacho, lo que el cliente le informa (Flex/Manual) contra lo que tiene TransPgso
// (cuadreDespachoPorDia más arriba), para pescar diferencias ANTES de cobrar. El retorno NO se
// compara por día (ver el comentario en cuadreDespachoPorDia) -- se compara UNA sola vez, igual
// que la fórmula ya existente "TOTAL A PAGAR (recibido − retorno)". El lado "CLIENTE DICE" es
// texto que Luis escribe a mano porque viene de un reporte externo del cliente -- TransPgso no
// tiene cómo saberlo solo -- y queda guardado en el navegador (cuadreClienteInputs) para que no
// se pierda entre sesiones. Solo tiene sentido con UN cliente elegido.
filtroCli!=='todos'&&React.createElement('div',{style:{background:'#fff',border:'1px solid var(--border)',borderRadius:10,padding:'10px 14px',marginBottom:16}},
  React.createElement('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:8}},
    React.createElement('div',{style:{fontSize:12,color:'var(--text)'}},
      React.createElement('span',{style:{fontWeight:700}},'📋 Cuadre vs. Cliente'),
      React.createElement('span',{style:{color:'var(--text-soft)',marginLeft:6}},'— lo que informa el cliente vs. lo que tiene TransPgso, por día de despacho.')
    ),
    React.createElement('button',{type:'button',onClick:()=>setCuadreClienteAbierto(v=>!v),className:'btn-secondary',style:{fontSize:11,whiteSpace:'nowrap',padding:'4px 10px'}},cuadreClienteAbierto?'Ocultar ▲':'Comparar con el cliente ▼')
  ),
  cuadreClienteAbierto&&React.createElement('div',{style:{marginTop:10,overflowX:'auto'}},
    cuadreDespachoPorDia.length===0?React.createElement('div',{style:{padding:'10px 0',fontSize:12,color:'var(--text-soft)'}},'No hay envíos despachados en este período/filtro.'):
    (()=>{
      const claveRetorno=filtroCli+'::__RETORNO__';
      const ciRet=cuadreClienteInputs[claveRetorno]||{};
      const retornoTransPgso=retornadosPeriodoRealTarjetas.length;
      const retornoCliente=(ciRet.valor===undefined||ciRet.valor==='')?null:(+ciRet.valor||0);
      const sumaClienteFlexManual=cuadreDespachoPorDia.reduce((a,d)=>{
        const ci=cuadreClienteInputs[filtroCli+'::'+d.dia]||{};
        const f=(ci.flex===undefined||ci.flex==='')?0:(+ci.flex||0);
        const m=(ci.manual===undefined||ci.manual==='')?0:(+ci.manual||0);
        return a+f+m;
      },0);
      const algunDiaConDatos=cuadreDespachoPorDia.some(d=>{const ci=cuadreClienteInputs[filtroCli+'::'+d.dia]||{};return ci.flex!==undefined&&ci.flex!==''||ci.manual!==undefined&&ci.manual!=='';});
      const totalPagarCliente=(algunDiaConDatos&&retornoCliente!==null)?sumaClienteFlexManual-retornoCliente:null;
      const totalPagarTransPgso=enviosPeriodoTarjetas.length-retornoTransPgso;
      const difFinal=totalPagarCliente!==null?totalPagarCliente-totalPagarTransPgso:null;
      const inputStyle={width:48,padding:'2px 4px',fontSize:11,border:'1px solid var(--border)',borderRadius:4,textAlign:'right'};
      return React.createElement(React.Fragment,null,
        React.createElement('table',{style:{width:'100%',fontSize:11,borderCollapse:'collapse',minWidth:640}},
          // Fix 2026-10-02: el <thead> global de la app pinta fondo oscuro + texto dorado con
          // text-shadow (pensado para la tabla grande de envíos). Esta tabla es chica/clara y
          // heredaba ese fondo oscuro sin que el texto (sobre todo "CLIENTE DICE" en azul) se
          // alcanzara a leer encima. Se fuerza un fondo claro y se resetean las propiedades de
          // texto que vienen del estilo global, en cada <th> (el <tr> no alcanza a taparlas).
          React.createElement('thead',null,
            React.createElement('tr',{style:{background:'var(--gold-dim)'}},
              React.createElement('th',{rowSpan:2,style:{...THEAD_RESET,padding:'5px 8px',textAlign:'left',borderBottom:'2px solid var(--gold)',verticalAlign:'bottom'}},'Día (despacho)'),
              React.createElement('th',{colSpan:3,style:{...THEAD_RESET,padding:'4px 6px',textAlign:'center',borderBottom:'1px solid var(--border)',color:'#1B3A6B'}},'CLIENTE DICE'),
              React.createElement('th',{colSpan:3,style:{...THEAD_RESET,padding:'4px 6px',textAlign:'center',borderBottom:'1px solid var(--border)'}},'TRANSPGSO'),
              React.createElement('th',{rowSpan:2,style:{...THEAD_RESET,padding:'5px 8px',textAlign:'right',borderBottom:'2px solid var(--gold)',verticalAlign:'bottom'}},'Dif.'),
              React.createElement('th',{rowSpan:2,style:{...THEAD_RESET,padding:'5px 8px',textAlign:'left',borderBottom:'2px solid var(--gold)',verticalAlign:'bottom'}},'Nota')
            ),
            React.createElement('tr',{style:{background:'var(--gold-dim)'}},
              ['Flex','Manual','Total'].map((h,i)=>React.createElement('th',{key:'c'+i,style:{...THEAD_RESET,padding:'3px 6px',textAlign:'right',borderBottom:'2px solid var(--gold)',color:'#1B3A6B',fontWeight:600}},h)),
              ['Flex','Manual','Total'].map((h,i)=>React.createElement('th',{key:'t'+i,style:{...THEAD_RESET,padding:'3px 6px',textAlign:'right',borderBottom:'2px solid var(--gold)',fontWeight:600}},h))
            )
          ),
          React.createElement('tbody',null,
            cuadreDespachoPorDia.map((d,i)=>{
              const clave=filtroCli+'::'+d.dia;
              const ci=cuadreClienteInputs[clave]||{};
              const cFlex=(ci.flex===undefined||ci.flex==='')?null:(+ci.flex||0);
              const cManual=(ci.manual===undefined||ci.manual==='')?null:(+ci.manual||0);
              const tieneDatosCliente=cFlex!==null||cManual!==null;
              const cTotal=tieneDatosCliente?(cFlex||0)+(cManual||0):null;
              const dif=tieneDatosCliente?cTotal-d.total:null;
              return React.createElement('tr',{key:d.dia,style:{background:i%2===0?'#fff':'rgba(27,58,107,0.03)'}},
                React.createElement('td',{style:{padding:'4px 8px',fontFamily:'JetBrains Mono'}},fmtFecha(d.dia)),
                React.createElement('td',{style:{padding:'3px 6px'}},React.createElement('input',{type:'number',value:ci.flex!==undefined?ci.flex:'',onChange:ev=>setCuadreClienteCampo(d.dia,'flex',ev.target.value),style:inputStyle})),
                React.createElement('td',{style:{padding:'3px 6px'}},React.createElement('input',{type:'number',value:ci.manual!==undefined?ci.manual:'',onChange:ev=>setCuadreClienteCampo(d.dia,'manual',ev.target.value),style:inputStyle})),
                React.createElement('td',{style:{padding:'4px 8px',textAlign:'right',fontWeight:700}},tieneDatosCliente?cTotal:'—'),
                React.createElement('td',{style:{padding:'4px 8px',textAlign:'right'}},d.flex),
                React.createElement('td',{style:{padding:'4px 8px',textAlign:'right'}},d.manual),
                React.createElement('td',{style:{padding:'4px 8px',textAlign:'right',fontWeight:700}},d.total),
                React.createElement('td',{style:{padding:'4px 8px',textAlign:'right',fontWeight:700,color:dif===null?'var(--text-soft)':dif===0?'var(--success)':'var(--danger)'}},dif===null?'—':(dif>0?'+':'')+dif),
                React.createElement('td',{style:{padding:'3px 6px'}},React.createElement('input',{type:'text',value:ci.nota||'',placeholder:'—',onChange:ev=>setCuadreClienteCampo(d.dia,'nota',ev.target.value),style:{width:150,padding:'2px 4px',fontSize:11,border:'1px solid var(--border)',borderRadius:4}}))
              );
            })
          )
        ),
        React.createElement('div',{style:{marginTop:12,paddingTop:10,borderTop:'2px solid var(--gold)',fontSize:12}},
          React.createElement('div',{style:{color:'var(--text-soft)',fontSize:10,marginBottom:6,fontStyle:'italic'}},'El retorno no se adjudica a un día de despacho -- se compara una sola vez, igual que la fórmula "Recibido − Retorno".'),
          React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:6}},
            React.createElement('span',{style:{minWidth:170,fontWeight:700}},'Retorno resuelto en el período:'),
            React.createElement('span',{style:{color:'#1B3A6B'}},'Cliente dice'),
            React.createElement('input',{type:'number',value:ciRet.valor!==undefined?ciRet.valor:'',onChange:ev=>setCuadreClienteCampo('__RETORNO__','valor',ev.target.value),style:inputStyle}),
            React.createElement('span',{style:{color:'var(--text-soft)'}},'vs. TransPgso'),
            React.createElement('span',{style:{fontWeight:700,color:'#c86a6a'}},retornoTransPgso),
            retornoCliente!==null&&React.createElement('span',{style:{fontWeight:700,color:retornoCliente-retornoTransPgso===0?'var(--success)':'var(--danger)'}},'Dif. ',(retornoCliente-retornoTransPgso>0?'+':''),retornoCliente-retornoTransPgso)
          ),
          React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
            React.createElement('span',{style:{minWidth:170,fontWeight:700}},'TOTAL A PAGAR (Recibido − Retorno):'),
            React.createElement('span',{style:{color:'#1B3A6B'}},'Cliente: ',React.createElement('strong',null,totalPagarCliente!==null?totalPagarCliente.toLocaleString('es-CL'):'— (faltan datos)')),
            React.createElement('span',{style:{color:'var(--text-soft)'}},'vs.'),
            React.createElement('span',null,'TransPgso: ',React.createElement('strong',null,totalPagarTransPgso.toLocaleString('es-CL'))),
            difFinal!==null&&React.createElement('span',{style:{fontWeight:700,padding:'2px 10px',borderRadius:8,background:difFinal===0?'rgba(46,125,79,0.12)':'rgba(176,48,48,0.12)',color:difFinal===0?'var(--success)':'var(--danger)'}},difFinal===0?'✓ Cuadra':'Diferencia: '+(difFinal>0?'+':'')+difFinal)
          )
        )
      );
    })()
  )
),
// FIX 2026-10-03: se quitó por completo el selector de botones "VISTA:" (ver comentario junto a
// la declaración de 'vistaEstado' más arriba) -- ya no hay nada que elegir, 'vistaEstado' queda
// fijo en 'fusion' y las tarjetas de abajo siempre muestran "recibido"+"resuelto" juntas.
sincronizando?/*#__PURE__*/React.createElement("div",{className:'ge-cards',style:{textAlign:'center',padding:'22px',color:'rgba(233,228,210,.75)',fontSize:13}},'Sincronizando historial completo desde la nube...'):
/*#__PURE__*/React.createElement("div",{className:'ge-cards',style:{display:'flex',gap:10,flexWrap:'wrap',overflowX:'auto'}},[{val:'todos',label:'Todos',color:'var(--gold)'}].concat(ESTADOS_ENVIO.reduce((a,x)=>a.concat(x.val==='reprogramado'?[x,{val:'reprogramado_fh',label:'Reprogramado F/H',color:'#8f82ee'}]:[x]),[])).map(est=>{
  // NUEVO 2026-09-22 (vista 'fusion'): 'countRecibido'/'countResuelto' se calculan SIEMPRE (no
  // solo en 'fusion') para no repetir la lógica -- en las otras dos vistas solo se usa 'count'
  // (el que corresponde a esa vista), igual que antes.
  const countRecibido=est.val==='todos'?enviosPeriodoTarjetas.length:statsRecibido[est.val]||0;
  const countResuelto=est.val==='todos'?todosPeriodoRealTarjetas.length:statsResuelto[est.val]||0;
  const count=vistaEstado==='actual'?countRecibido:countResuelto;
  const active=filtroEst===est.val;const accentColor=est.color||'var(--gold)';return/*#__PURE__*/React.createElement("div",{key:est.val,onClick:()=>{setFiltroEst(est.val);setPage(1);},style:{
  padding:'14px 16px',borderRadius:14,cursor:'pointer',minWidth:vistaEstado==='fusion'?140:100,flex:'1 1 130px',textAlign:'center',
  background:active?'linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.05))':'linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.02))',
  border:'1px solid '+(active?accentColor:'rgba(255,255,255,.10)'),
  borderTop:'3px solid '+(active?accentColor:'rgba(255,255,255,.10)'),
  boxShadow:active?'0 0 22px '+accentColor+'55, inset 0 1px 0 rgba(255,255,255,.12)':'inset 0 1px 0 rgba(255,255,255,.06)',
  transform:active?'translateY(-3px)':'none',
  transition:'all 0.25s cubic-bezier(0.34,1.56,0.64,1)'}},
  vistaEstado==='fusion'
    ?/*#__PURE__*/React.createElement("div",{style:{display:'flex',gap:8,justifyContent:'center',alignItems:'baseline'}},
        /*#__PURE__*/React.createElement("div",null,
          /*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:26,lineHeight:1,color:active?accentColor:'rgba(241,236,218,.85)',transition:'all 0.25s'}},countRecibido),
          /*#__PURE__*/React.createElement("div",{style:{fontSize:7,fontWeight:600,letterSpacing:0.5,color:active?accentColor:'rgba(233,228,210,.55)',opacity:0.75,marginTop:1}},'recibido')
        ),
        /*#__PURE__*/React.createElement("div",{style:{width:1,alignSelf:'stretch',background:active?accentColor+'66':'rgba(255,255,255,.12)'}}),
        /*#__PURE__*/React.createElement("div",null,
          /*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:26,lineHeight:1,color:active?accentColor:'rgba(241,236,218,.85)',transition:'all 0.25s'}},countResuelto),
          /*#__PURE__*/React.createElement("div",{style:{fontSize:7,fontWeight:600,letterSpacing:0.5,color:active?accentColor:'rgba(233,228,210,.55)',opacity:0.75,marginTop:1}},'resuelto')
        )
      )
    :/*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:42,lineHeight:1,
    color:active?accentColor:'rgba(241,236,218,.85)',
    textShadow:active?'0 0 12px '+accentColor+'88':'none',
    filter:active?'drop-shadow(0 2px 2px rgba(43,46,32,0.2))':'none',
    transition:'all 0.25s'}},count),
  /*#__PURE__*/React.createElement("div",{style:{fontSize:9,fontWeight:700,letterSpacing:2,textTransform:'uppercase',color:active?accentColor:'rgba(233,228,210,.55)',marginTop:8,transition:'all 0.25s'}},est.label,
    // 'Entregado' se calcula con la fecha REAL de entrega (igual que Pagos Mensajeros), no con
    // la fecha de despacho como el resto de las tarjetas -- por eso puede no calzar exactamente
    // con 'Todos' menos la suma del resto. Se avisa aca mismo para no repetir la confusion.
    est.val==='entregado'&&(vistaEstado==='cierre'||vistaEstado==='fusion')&&/*#__PURE__*/React.createElement("div",{style:{fontSize:7,fontWeight:600,letterSpacing:0.5,textTransform:'none',color:active?accentColor:'rgba(233,228,210,.55)',opacity:0.75,marginTop:2}},cargandoEntregadosReal?'actualizando…':'"resuelto" = fecha real de entrega')));})),selected.size>0&&/*#__PURE__*/React.createElement("div",{style:{background:'linear-gradient(145deg,#ffffff,#f5eedc)',border:'1px solid rgba(200,168,75,0.3)',borderTop:'3px solid var(--gold)',borderRadius:14,padding:'16px 20px',marginBottom:16,boxShadow:'6px 6px 16px rgba(43,46,32,0.12),-2px -2px 8px rgba(255,255,255,0.9)'}},
  // Encabezado
  React.createElement("div",{style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:10}},
    React.createElement("div",{style:{display:'flex',alignItems:'center',gap:8}},
      React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:32,color:'var(--gold)',lineHeight:1,filter:'drop-shadow(0 0 8px rgba(200,168,75,0.4))'}},selected.size),
      React.createElement("span",{style:{fontSize:11,color:'var(--text-soft)',fontWeight:700,letterSpacing:2,textTransform:'uppercase'}},"envío",selected.size>1?'s':'',' seleccionado',selected.size>1?'s':'')
    ),
    React.createElement("button",{type:'button',onClick:()=>setSelected(new Set()),style:{background:'none',border:'1px solid rgba(43,46,32,.3)',borderRadius:8,color:'#3A3D2E',cursor:'pointer',fontSize:12,fontWeight:700,padding:'6px 12px'}},"Quitar selección")
  ),
  // 30-12-2026: la selección se mantiene al cambiar la búsqueda; se avisa si hay marcados que no se ven, para no imprimir de más.
  (function(){const vis=new Set(filtrados.map(e=>e.id));const fuera=resolverEnviosPorId(selected).filter(e=>!vis.has(e.id));return fuera.length?React.createElement("div",{style:{fontSize:13,color:'#9c2b20',fontWeight:700,marginBottom:10,lineHeight:1.5}},(fuera.length===1?'Hay 1 marcado que no se ve en esta búsqueda: ':'Hay '+fuera.length+' marcados que no se ven en esta búsqueda: ')+fuera.slice(0,6).map(e=>e.codigo).join(', ')+(fuera.length>6?' y '+(fuera.length-6)+' más':'')):null;})(),
  // Botones en dos filas
  React.createElement("div",{style:{display:'flex',gap:8,flexWrap:'wrap'}},
    React.createElement("button",{onClick:()=>setAsignarModal(true),className:'btn-futurista btn-f-gold',style:{display:'flex',alignItems:'center',gap:6}},"Asignar mensajero"),
    React.createElement("button",{onClick:()=>setCambiarClienteModal(true),className:'btn-futurista btn-f-ghost',style:{display:'flex',alignItems:'center',gap:6}},"Cambiar cliente"),
    React.createElement("button",{onClick:imprimirEtiquetasSeleccionadas,className:'btn-futurista btn-f-ghost',style:{display:'flex',alignItems:'center',gap:6}},"🖨 Imprimir etiquetas"),
    // FIX 05-10-2026 (incidente: 1.545 envíos de septiembre, 1.526 de ellos ENTREGADOS, de todos
    // los clientes, pasaron a Retorno en 8 minutos): estos botones ejecutaban cambiarEstado() sobre
    // TODA la selección con un solo click, sin ninguna confirmación -- y el checkbox del encabezado
    // de la tabla (toggleAll) selecciona TODO lo filtrado (todas las páginas, no solo la visible),
    // así que un click de más acá cambiaba miles de envíos de una. Ahora SIEMPRE se pide confirmar
    // (mismo modal que el cambio de estado fila por fila), mostrando cuántos envíos son y en qué
    // estado están hoy; y si son más de 50, además hay que escribir la cantidad exacta.
    (()=>{const rp=resolverEnviosPorId(selected).filter(e=>e.estado==='reprogramado'&&e.mensajero);return rp.length>0&&React.createElement("button",{onClick:()=>pasarReprogramadosARuta(rp),className:'btn-futurista btn-f-gold'},'Pasar reprogramados a ruta ('+rp.length+')');})(),
    estadosEditables.map(est=>React.createElement("button",{key:est.val,onClick:(ev)=>{
      const ctxClick=contextoAccionMasiva(ev);
      const ids=new Set(selected);
      const afectados=resolverEnviosPorId(ids);
      const porEstado={};
      afectados.forEach(e=>{const l=estadoInfo(e.estado).label;porEstado[l]=(porEstado[l]||0)+1;});
      const desglose=Object.keys(porEstado).sort((a,b)=>porEstado[b]-porEstado[a]).map(l=>porEstado[l].toLocaleString('es-CL')+' '+l).join(' · ');
      pedirConfirmacionCambio('Estado — CAMBIO MASIVO',ids.size.toLocaleString('es-CL')+' envío'+(ids.size>1?'s':'')+' seleccionado'+(ids.size>1?'s':'')+(desglose?' ('+desglose+')':''),est.label,async()=>{
        if(ids.size>50){
          const resp=window.prompt('Vas a cambiar '+ids.size.toLocaleString('es-CL')+' envíos a "'+est.label+'".\n\nPara confirmar, escribe la cantidad exacta de envíos ('+ids.size+'):');
          if(resp===null||String(resp).replace(/\D/g,'')!==String(ids.size)){toast('Cambio masivo cancelado — no se modificó ningún envío');return;}
        }
        const logId=await registrarAccionMasiva('cambiar_estado',est.val,afectados,ctxClick);
        if(logId===false){toast('No se pudo guardar el registro de esta acción masiva — no se modificó ningún envío. Reintenta.');return;}
        const res=await cambiarEstado(ids,est.val,'',(ok,fail)=>{if(logId&&(ok+fail)%200===0)avanzarAccionMasiva(logId,ok,fail,false);});
        await avanzarAccionMasiva(logId,res?res.ok:0,res?res.fail:0,true);
      });
    },style:{padding:'10px 18px',borderRadius:10,border:'2px solid '+est.color,background:'linear-gradient(145deg,'+est.color+'25,'+est.color+'0a)',color:est.color,fontSize:11,fontWeight:700,cursor:'pointer',letterSpacing:1.5,whiteSpace:'nowrap',fontFamily:'Bebas Neue',boxShadow:'4px 4px 10px '+est.color+'33,-2px -2px 6px rgba(255,255,255,0.9),inset 0 1px 0 rgba(255,255,255,0.3)',transition:'all 0.2s'}},est.icon||'→',' ',est.label)),
    esSuperAdmin&&React.createElement("button",{onClick:eliminarSeleccionados,className:'btn-futurista btn-f-danger',style:{marginLeft:'auto'}},"Eliminar permanente")
  )
),/*#__PURE__*/React.createElement("div",{className:"toolbar",style:{marginBottom:12}},/*#__PURE__*/React.createElement("textarea",{className:"search-box",placeholder:"Buscar por código, destinatario, dirección...\nPega múltiples códigos (uno por línea) para búsqueda masiva",value:search,onChange:window.onChangeEscaneo?window.onChangeEscaneo(setSearch,function(){setPage(1);}):function(e){setSearch(e.target.value);setPage(1);},rows:search.split("\n").length>1?Math.min(search.split("\n").length,4):1,style:{resize:"vertical",minHeight:38,fontFamily:"inherit",fontSize:13,lineHeight:1.4}}),/*#__PURE__*/React.createElement("select",{className:"filter-btn",style:{background:'#fff'},value:filtroCli,onChange:e=>{setFiltroCli(e.target.value);setPage(1);}},/*#__PURE__*/React.createElement("option",{value:"todos"},"Todos los clientes"),clientesUnicos.map(c=>/*#__PURE__*/React.createElement("option",{key:c,value:c},c))),/*#__PURE__*/React.createElement("select",{className:"filter-btn",style:{background:'#fff'},value:filtroMen,onChange:e=>{setFiltroMen(e.target.value);setPage(1);}},/*#__PURE__*/React.createElement("option",{value:"todos"},"Todos los mensajeros"),mensajerosUnicos.map(m=>/*#__PURE__*/React.createElement("option",{key:m,value:m},m.replace(/,\s*/g,' ')))),/*#__PURE__*/React.createElement("select",{className:"filter-btn",style:{background:'#fff'},value:filtroFuente,onChange:e=>{setFiltroFuente(e.target.value);setPage(1);}},/*#__PURE__*/React.createElement("option",{value:"todos"},"Todos los tipos"),/*#__PURE__*/React.createElement("option",{value:"__porcobrar"},"Por cobrar"),fuentesUnicas.map(f=>/*#__PURE__*/React.createElement("option",{key:f,value:f},fuenteLabel(f)))),/*#__PURE__*/React.createElement("div",{ref:atrasoDropdownRef,style:{position:'relative',display:'flex'}},/*#__PURE__*/React.createElement("button",{type:"button",className:"filter-btn",onClick:()=>setAtrasadosDetalleOpen(true),title:"Ver el detalle completo de todas las piezas no entregadas (con motivo) y exportar el informe",style:{background:filtroAtrasoModo!=='off'?'var(--danger)':'#fff',color:filtroAtrasoModo!=='off'?'#fff':'var(--danger)',border:'1px solid var(--danger)',borderRight:'1px solid rgba(255,255,255,0.35)',borderTopRightRadius:0,borderBottomRightRadius:0,fontWeight:700,display:'flex',alignItems:'center',gap:6,whiteSpace:'nowrap',cursor:'pointer'}},'⚠ Atrasados',combinadoAtrasoCount>0&&/*#__PURE__*/React.createElement("span",{style:{background:filtroAtrasoModo!=='off'?'rgba(255,255,255,0.25)':'rgba(176,48,48,0.12)',padding:'1px 7px',borderRadius:10,fontSize:11}},filtroAtrasoModo==='atrasados'?atrasadosCount:filtroAtrasoModo==='reprogramados'?reprogramadosRepetidosCount:combinadoAtrasoCount)),/*#__PURE__*/React.createElement("button",{type:"button",className:"filter-btn",onClick:()=>setAtrasoDropdownOpen(o=>!o),title:"Elegir qué mostrar: todos, solo atrasados en ruta o solo reprogramados repetidos",style:{background:filtroAtrasoModo!=='off'?'var(--danger)':'#fff',color:filtroAtrasoModo!=='off'?'#fff':'var(--danger)',border:'1px solid var(--danger)',borderLeft:'none',borderTopLeftRadius:0,borderBottomLeftRadius:0,padding:'9px 10px',cursor:'pointer'}},/*#__PURE__*/React.createElement("span",{style:{fontSize:9}},'▾')),atrasoDropdownOpen&&/*#__PURE__*/React.createElement("div",{style:{position:'absolute',top:'calc(100% + 4px)',left:0,background:'#fff',border:'1px solid var(--border)',borderRadius:8,boxShadow:'0 4px 16px rgba(0,0,0,0.18)',zIndex:50,minWidth:230,overflow:'hidden'}},[{modo:'combinado',label:'Todos',count:combinadoAtrasoCount},{modo:'atrasados',label:'Atrasados en ruta',count:atrasadosCount},{modo:'reprogramados',label:'Reprogramados repetidos',count:reprogramadosRepetidosCount}].map(function(op,i){return/*#__PURE__*/React.createElement("button",{key:op.modo,type:"button",onClick:function(){setFiltroAtrasoModo(function(prev){return prev===op.modo?'off':op.modo;});setAtrasoDropdownOpen(false);setPage(1);},style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,width:'100%',padding:'10px 14px',background:filtroAtrasoModo===op.modo?'rgba(176,48,48,0.08)':'#fff',border:'none',borderBottom:i<2?'1px solid var(--border)':'none',cursor:'pointer',fontSize:13,color:'var(--text)',fontWeight:filtroAtrasoModo===op.modo?700:400,textAlign:'left'}},/*#__PURE__*/React.createElement("span",null,filtroAtrasoModo===op.modo?'✓ ':'',op.label),/*#__PURE__*/React.createElement("span",{style:{background:'rgba(176,48,48,0.12)',color:'var(--danger)',padding:'1px 7px',borderRadius:10,fontSize:11}},op.count));})))),/* 06-11-2026: 'Motivos de reagenda' y 'Acciones masivas' se movieron a Sistema → Listado de incidencias */(esAdmin||esSuperAdmin)&&/*#__PURE__*/React.createElement("button",{type:"button",className:"filter-btn",onClick:()=>setGestionGeoModalOpen(true),title:"Activar/desactivar la verificación por foto+GPS al Reprogramar",style:{background:gestionGeoCfg.activo?'rgba(46,125,79,0.1)':'#fff',color:gestionGeoCfg.activo?'var(--success)':'var(--text-soft)',border:'1px solid var(--border)',fontWeight:600,whiteSpace:'nowrap',cursor:'pointer'}},gestionGeoCfg.activo?'📍 Verificación GPS: ON':'📍 Verificación GPS: OFF'),/*#__PURE__*/React.createElement("button",{type:'button',className:"filter-btn",onClick:()=>setFiltroEtq(v=>!v),title:'Muestra solo los envíos cuya fecha impresa en la etiqueta es distinta a su fecha de recepción (no cambia la fecha de recepción)',style:{whiteSpace:'nowrap',cursor:'pointer',fontWeight:800,border:'1px solid '+(filtroEtq?'#e0a020':'rgba(224,160,32,.55)'),background:filtroEtq?'linear-gradient(180deg,#ffd980,#e0a020)':'rgba(224,160,32,.08)',color:filtroEtq?'#2a1d00':'#8a5a00',boxShadow:filtroEtq?'0 3px 0 #8a5a00,0 6px 14px rgba(224,160,32,.3)':'0 2px 0 rgba(138,90,0,.2)'}},(filtroEtq?'Quitar filtro · ':'')+'Etiqueta de otro día ('+etqOtroDiaCount+')'),tardiosPendientes.length>0&&/*#__PURE__*/React.createElement("div",{style:{background:'rgba(200,168,75,0.12)',border:'1px solid rgba(200,168,75,0.5)',borderRadius:10,padding:'12px 16px',marginBottom:12,fontSize:13,color:'var(--text)',display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:10}},/*#__PURE__*/React.createElement("span",null,"\u23F1 ",/*#__PURE__*/React.createElement("strong",null,tardiosPendientes.length)," env\xEDo",tardiosPendientes.length!==1?'s':''," ",tardiosPendientes.length===1?'se registr\xF3':'se registraron'," ",UMBRAL_TARDIO_HORAS,"+ horas despu\xE9s que el resto de su cliente/d\xEDa \u2014 revisa si hay que avisarle al cliente antes de cobrar."),/*#__PURE__*/React.createElement("button",{className:"btn-secondary",onClick:()=>setShowTardiosModal(true)},"Ver detalle")),envios.length===0&&/*#__PURE__*/React.createElement("div",{className:"info-banner"},"\uD83D\uDCE5 Importa el archivo del sistema (CARGA_PGSO) o un Excel propio. Si tu Excel ya tiene c\xF3digos (ML, Falabella, Shopify) se respetan tal cual. Si no tiene c\xF3digo, se genera uno PGSO autom\xE1ticamente."),filtrados.length>0&&/*#__PURE__*/React.createElement("div",{style:{fontSize:12,color:'var(--text-soft)',marginBottom:12,display:'flex',justifyContent:'space-between',alignItems:'center',padding:'4px 0'}},/*#__PURE__*/React.createElement("span",null,/*#__PURE__*/React.createElement("strong",{style:{color:'var(--gold)'}},filtrados.length.toLocaleString('es-CL'))," env\xEDos",filtroEst!=='todos'?` · ${estadoInfo(filtroEst).label}`:''),/*#__PURE__*/React.createElement(ExportBtn,{label:"Exportar",onPDF:()=>{var _document$querySelect10;const logoSrc=((_document$querySelect10=document.querySelector('.logo-img'))==null?void 0:_document$querySelect10.src)||'';const win=window.open('','_blank','width=1000,height=700');const filas=filtradosOrdenados.slice(0,500).map((e,i)=>`
                <tr style="background:${i%2===0?'#fff':'#fdf9f2'}">
                  <td style="text-align:center;color:#7a7d6a;font-size:10px">${i+1}</td>
                  <td style="font-family:monospace;font-size:10px;font-weight:700">${e.codigo}</td>
                  <td>${e.cliente}</td>
                  <td style="font-weight:600">${e.destinatario}</td>
                  <td>${e.direccion}</td>
                  <td style="font-weight:700">${e.comuna}</td>
                  <td>${e.mensajero?e.mensajero.replace(/,\s*/g,' '):'—'}</td>
                  <td><span style="padding:2px 8px;border-radius:10px;font-size:9px;font-weight:700;
                    background:${estadoInfo(estV(e)).bg};color:${estadoInfo(estV(e)).color}">${estadoInfo(estV(e)).label}</span></td>
                  <td style="text-align:right">${e.monto>0?'$'+e.monto.toLocaleString('es-CL'):'—'}</td>
                </tr>`).join('');win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"/>
              <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap" rel="stylesheet"/>
              <title>Envíos TransPgso</title>
              <style>*{box-sizing:border-box;margin:0;padding:0;}body{font-family:Arial,sans-serif;padding:24px;background:#FEF8EA;font-size:11px;}
              .hdr{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #C8A84B;padding-bottom:12px;margin-bottom:18px;}
              .logo{display:flex;align-items:center;gap:10px;}.logo img{width:50px;height:50px;object-fit:contain;border-radius:7px;}
              .brand{font-size:18px;font-family:'Bebas Neue',sans-serif;font-weight:900;letter-spacing:2px;color:#2b2e20;}
              table{width:100%;border-collapse:collapse;}thead tr{background:#2b2e20;}
              thead th{color:#C8A84B;padding:7px 8px;font-size:9px;letter-spacing:1px;text-transform:uppercase;}
              tbody td{padding:6px 8px;border-bottom:1px solid #f0e8d0;font-size:10px;}
              @media print{body{padding:14px;background:#fff;}}</style></head><body>
              ${window.cabeceraPGSO?window.cabeceraPGSO({tipo:'Listado<br>de envíos',numero:filtrados.length+' envíos',fecha:window.fechaLargaPGSO?window.fechaLargaPGSO():''}):''}
              <table><thead><tr><th>#</th><th>Código</th><th>Cliente</th><th>Destinatario</th><th>Dirección</th><th>Comuna</th><th>Mensajero</th><th>Estado</th><th>Monto</th></tr></thead>
              <tbody>${filas}</tbody></table>
              <script>window.onload=()=>{window.print()}<\/script></body></html>`);win.document.close();},onExcel:async()=>{const headers=['#','Código','Cliente','Destinatario','Teléfono','Dirección','Comuna','Mensajero','Estado','Monto por cobrar','Fecha Recepción','Fecha Entrega','Colecta','Nota'];
// NUEVO 05-10-2026 (pedido de Luis: "no hay forma de que totalice todo en una hoja?"): antes,
// para cuadrar un cierre había que cruzar a mano DOS hojas -- "Envíos" (lo recibido en el
// período) y "Retorno resuelto" (los retornos del período) -- y no calzaban entre sí: de los 16
// retornos de ANDES en septiembre solo 12 aparecían en "Envíos", porque los otros 4 eran envíos
// recibidos en agosto cuyo retorno se resolvió en septiembre. Ahora la hoja "Envíos" trae TODO lo
// que cuenta para el período en una sola lista: lo recibido + los retornos resueltos en el período
// que no estaban en la lista (se agregan al final), con 3 columnas numéricas (1/0/−1) para que
// Excel sume y filtre solo, una columna que explica cómo cuenta cada fila, y una fila TOTAL al
// final (fórmula SUBTOTAL: si se filtra la hoja, el total se recalcula sobre lo visible).
// Las filas extra solo se agregan con la tarjeta "Todos" y sin búsqueda ni filtro de atrasados
// (si el admin filtró a mano la lista, se exporta exactamente lo que filtró).
const headersCierre=headers.concat(['Recibido en el período','Retorno resuelto en el período','Se cobra (recibido − retorno)','Cómo cuenta']);
const _codRecibidos=new Set(enviosPeriodoTarjetas.map(e=>e.codigo));
const _mapaRetResuelto=new Map(retornadosPeriodoRealTarjetas.map(e=>[e.codigo,e]));
const _vistaCompleta=filtroEst==='todos'&&!String(search||'').trim()&&filtroAtrasoModo==='off';
const _yaEnLista=new Set(filtradosOrdenados.map(e=>e.codigo));
const _extrasRetorno=_vistaCompleta?retornadosPeriodoRealTarjetas.filter(e=>!_yaEnLista.has(e.codigo)):[];
const _listaExport=filtradosOrdenados.concat(_extrasRetorno);
const rows=_listaExport.map((e,i)=>{
  // Antes esta columna solo se llenaba para 'entregado' (via fechaEntregaDe) y cortaba a mano
  // los primeros 10 caracteres del ISO que llega en UTC -- eso dejaba SIEMPRE vacíos los
  // retornos (que sí tienen su propia fecha real en '_fechaRealEstadoISO', igual que se ve en
  // la columna Fecha de la tabla) y podía mostrar un día equivocado para entregas confirmadas
  // cerca de la medianoche de Chile, porque la fecha UTC no siempre es la misma fecha en Chile.
  // Ahora se busca la fecha real del ESTADO FINAL que tenga el envío (sea cual sea), y se
  // convierte esa fecha/hora al día calendario de Chile (fechaHoyCL) antes de formatear.
  // FIX 2026-09-22 (Excel exportado no coincidía con el panel): esta línea usaba
  // 'e._estadoEfectivo||e.estado' -- _estadoEfectivo es el estado que tenía el envío CONGELADO al
  // cierre del rango elegido (útil solo para el aviso "🕓 al cierre: X" que se ve en la tabla).
  // Como resultado, exportar 'Todos' en 'Resuelto en el período' (antes 'Gestionado en el período') podía mostrar un código como
  // "Entregado" en la columna Estado aunque ahora mismo ESTÉ en Retorno en el sistema -- y el
  // conteo de "Retorno" del archivo exportado no coincidía con el número que muestra la tarjeta
  // Retorno en pantalla (que sí usa el estado en vivo). El selector de Estado en la fila de la
  // tabla siempre usó 'e.estado' (en vivo) como valor principal -- este export ahora hace lo
  // mismo, para que la columna Estado del Excel sea siempre la del sistema ahora mismo.
  const estActual=e.estado;
  let feReal='';
  if(estActual==='entregado')feReal=fechaEntregaDe(e);
  else if(estActual==='retorno')feReal=e._fechaRealEstadoISO||((_mapaRetResuelto.get(e.codigo)||{})._fechaRealEstadoISO)||'';
  if(!feReal&&e.historial&&e.historial.length>0){
    const ent=[...e.historial].reverse().find(h=>h.estado===estActual);
    if(ent&&ent.fecha)feReal=ent.fecha;
  }
  if(!feReal&&e.updated_at)feReal=e.updated_at;
  const _rec=_codRecibidos.has(e.codigo)?1:0;
  const _ret=_mapaRetResuelto.has(e.codigo)?1:0;
  const _como=_rec&&_ret?'Recibido y retornado en el período':(_rec?(estActual==='retorno'?'Recibido en el período (su retorno se resolvió fuera del período)':'Recibido en el período'):(_ret?'Retorno de un envío recibido antes del período':''));
  return[i+1,e.codigo,e.cliente,e.destinatario,e.telefono,e.direccion,e.comuna,(e.mensajero||'').replace(/,\s*/g,' '),estadoInfo(estActual).label,e.monto,fmtFecha(e.fecha),feReal?fmtFecha(fechaHoyCL(feReal)):'—',e.nota||'',e.nota_admin||'',_rec,_ret,_rec-_ret,_como];
});
const _nFilas=rows.length;
const _sumaCol=(idx)=>rows.reduce((a,r)=>a+(Number(r[idx])||0),0);
const _celdaTotal=(idx,letra)=>({t:'n',v:_sumaCol(idx),f:'SUBTOTAL(109,'+letra+'2:'+letra+(_nFilas+1)+')'});
const totalsRowCierre=_nFilas>0?['','TOTAL','','','','','','','','','','','','',_celdaTotal(14,'O'),_celdaTotal(15,'P'),_celdaTotal(16,'Q'),'Recibidos − retornos resueltos = total a cobrar']:null;
const sheets=[{name:'Envíos',headers:headersCierre,rows,totalsRow:totalsRowCierre}];
// NUEVO 2026-09-22 (vista 'fusion', "Recibido + Resuelto"): se agrega una segunda hoja "Retorno
// resuelto" con la lista EXACTA de retornos resueltos en el período (misma fuente que la tarjeta
// "retorno resuelto en el período" -- retornadosPeriodoRealTarjetas, ya filtrada por
// cliente/mensajero/tipo igual que la hoja "Envíos"). Necesario porque, como se probó con Luis con
// los códigos 47972008310 / 47894779905, la columna Estado de la hoja "Envíos" es SIEMPRE el
// estado EN VIVO de cada envío -- filtrar esa hoja a mano por "Retorno" nunca da el número correcto
// de retornos del período (el estado en vivo puede cambiar después de cerrado el período). Para
// pagar/cobrar hay que usar esta segunda hoja tal cual, nunca filtrar la primera por Estado.
// FIX 2026-09-29: esta hoja se agregaba solo si vistaEstado==='fusion' -- ahora se agrega SIEMPRE
// (su fuente de datos ya se calcula sin depender de vistaEstado), para que la hoja "Resumen" de
// abajo tenga siempre los datos de retorno disponibles sin importar qué vista tenía abierta el
// admin al exportar.
const rowsRetorno=retornadosPeriodoRealTarjetas.map((e,i)=>{
  const feReal=e._fechaRealEstadoISO||'';
  return[i+1,e.codigo,e.cliente,e.destinatario,e.telefono,e.direccion,e.comuna,(e.mensajero||'').replace(/,\s*/g,' '),estadoInfo('retorno').label,e.monto,fmtFecha(e.fecha),feReal?fmtFecha(fechaHoyCL(feReal)):'—',e.nota||'',e.nota_admin||''];
});
sheets.push({name:'Retorno resuelto',headers,rows:rowsRetorno});
// NUEVO 2026-09-29: hoja "Resumen" con tabla día por día (Entregados vs Retornados, separando
// Flex/Manual) ya armada -- reemplaza el paso manual de tabla dinámica que hacía Luis en Excel.
// REFACTOR 2026-10-01: esta hoja antes recalculaba el desglose día por día acá mismo -- ahora
// reusa resumenCuadreCierre (definido arriba, misma fuente de datos y misma regla Flex/Manual),
// que es el MISMO cálculo que alimenta el nuevo panel "Cuadre de Cierre" en pantalla -- para que
// el Excel exportado y lo que se ve en pantalla nunca puedan mostrar números distintos.
const filasResumenDia=resumenCuadreCierre.filas.map(f=>[fmtFecha(f.dia),f.entFlex,f.entManual,f.entTotal,f.retFlex,f.retManual,f.retTotal,f.neto]);
const totalesDia=['TOTAL',resumenCuadreCierre.totalEntFlex,resumenCuadreCierre.totalEntManual,resumenCuadreCierre.totalEntTotal,resumenCuadreCierre.totalRetFlex,resumenCuadreCierre.totalRetManual,resumenCuadreCierre.totalRetTotal,resumenCuadreCierre.neto];
// Se conservan las 3 líneas de totales que ya existían (fórmula de cobro recibido − retorno),
// ahora como columnas finales de la misma hoja, para no perder ese número que Luis ya usaba.
const totalRecibidos=enviosPeriodoTarjetas.length;
const totalRetornoResuelto=retornadosPeriodoRealTarjetas.length;
sheets.push({name:'Resumen',headers:['Fecha','Entregados Flex','Entregados Manual','Entregados Total','Retornados Flex','Retornados Manual','Retornados Total','Neto (Entregados − Retornados)'],rows:[
  ...filasResumenDia,
  totalesDia,
  ['','','','','','','',''],
  ['Recibidos en el período','','','','','','',totalRecibidos],
  ['Retorno resuelto en el período','','','','','','',totalRetornoResuelto],
  ['TOTAL A PAGAR (recibido − retorno)','','','','','','',totalRecibidos-totalRetornoResuelto]
]});
// 20-11-2026: hoja "Por cobrar" con el estado del cobro de cada envío con monto (cobro, dónde está el dinero, rendición y pago al cliente).
try{const _pc=_listaExport.filter(e=>(Number(e.monto)||0)>0);
  if(_pc.length){const _cods=_pc.map(e=>e.codigo),_info={};
    for(let i=0;i<_cods.length;i+=200){const r=await db.from('envios').select('codigo,cobro_forma,cobro_monto,cobro_destino,cobro_at,rendicion_id,liquidacion_id').in('codigo',_cods.slice(i,i+200));(r.data||[]).forEach(x=>{_info[x.codigo]=x;});}
    const _dest={transpgso:'Transferencia a TransPgso',mensajero:'En poder del mensajero',cliente:'Pagado directo al cliente'};
    const _rowsPC=_pc.map((e,i)=>{const c=_info[e.codigo]||{};const est=e.estado;const ent=est==='entregado';const forma=c.cobro_forma?String(c.cobro_forma).toLowerCase():'';
      const destino=ent?(c.cobro_destino?(_dest[c.cobro_destino]||c.cobro_destino):(forma==='transferencia'?'Sin informar':'En poder del mensajero')):'';
      const enMensajero=c.cobro_destino==='mensajero'||(!c.cobro_destino&&forma!=='transferencia');
      const rend=!ent?'':(enMensajero?(c.rendicion_id?'Rendido':'Pendiente de rendir'):'No aplica');
      return[i+1,e.codigo,e.cliente,e.destinatario,e.comuna,(e.mensajero||'').replace(/,\s*/g,' '),estadoInfo(est).label,Number(e.monto)||0,ent?'Sí':'No',ent?(Number(c.cobro_monto)||Number(e.monto)||0):0,forma?forma.charAt(0).toUpperCase()+forma.slice(1):(ent?'Sin informar':''),destino,rend,ent?(c.liquidacion_id?'Pagado':'Pendiente'):'',c.cobro_at?fmtFecha(fechaHoyCL(c.cobro_at)):''];});
    const _n=_rowsPC.length;
    sheets.splice(1,0,{name:'Por cobrar',headers:['#','Código','Cliente','Destinatario','Comuna','Mensajero','Estado','Monto a cobrar','¿Cobrado?','Monto cobrado','Forma de pago','Dónde está el dinero','Rendición del mensajero','Pago al cliente','Fecha de cobro'],rows:_rowsPC,
      totalsRow:['','TOTAL','','','','','',{t:'n',v:_rowsPC.reduce((a,r)=>a+r[7],0),f:'SUBTOTAL(109,H2:H'+(_n+1)+')'},'',{t:'n',v:_rowsPC.reduce((a,r)=>a+r[9],0),f:'SUBTOTAL(109,J2:J'+(_n+1)+')'},'','','','','']});}
}catch(_e){console.warn('hoja Por cobrar',_e);}
exportToExcel(nombreExportGE(),sheets);},onHTMLCliente:exportarHTMLPorCliente,htmlClienteLabel:'Exportar HTML por cliente — Reagendas',extras:[{label:'Revisar direcciones y exportar para Circuit / Spoke',onClick:function(){
  var lista=(filtrados||[]).filter(function(e){return e.estado==='en_ruta'||e.estado==='en_bodega'||e.estado==='reprogramado'||e.estado==='sin_asignar';});
  if(!lista.length){toast('No hay envíos pendientes (en ruta, en bodega o reprogramados) en la lista filtrada.');return;}
  if(lista.length>600&&!window.confirm('Son '+lista.length+' direcciones; revisarlas en el mapa toma unos minutos. Conviene filtrar por mensajero o comuna. ¿Continuar igual?'))return;
  loadScriptOnce('revisar-direcciones','modules/revisar-direcciones.js').then(function(){window.__revDir.abrir(lista,{conExportar:true});}).catch(function(err){toast('No se pudo abrir la revisión: '+(err&&err.message||''));});
}},{label:'Exportar para Circuit / Spoke sin revisar (un archivo por mensajero)',onClick:async function(){
  var ex=window.__app.exportarCircuit;var lista=(filtrados||[]).filter(function(e){return e.estado==='en_ruta'||e.estado==='en_bodega'||e.estado==='reprogramado'||e.estado==='sin_asignar';});
  if(!lista.length){toast('No hay envíos pendientes (en ruta, en bodega o reprogramados) en la lista filtrada.');return;}
  var grupos={};lista.forEach(function(e){var m=(e.mensajero||'SIN MENSAJERO').replace(/,\s*/g,' ').trim();(grupos[m]=grupos[m]||[]).push(e);});
  var nombres=Object.keys(grupos);
  if(nombres.length>1&&!window.confirm('Se descargarán '+nombres.length+' archivos, uno por mensajero ('+lista.length+' envíos). ¿Continuar?'))return;
  for(var i=0;i<nombres.length;i++){await ex(grupos[nombres[i]],'Ruta_'+nombres[i].replace(/\s+/g,'_')+'_'+fechaHoyCL());await new Promise(function(r){setTimeout(r,600);});}
  toast('Exportado para Circuit/Spoke: '+lista.length+' envíos en '+nombres.length+' archivo'+(nombres.length>1?'s':''));
}}]})),paginado.length>0&&/*#__PURE__*/React.createElement("div",{className:"table-wrap"},/*#__PURE__*/React.createElement("table",null,/*#__PURE__*/React.createElement("thead",null,/*#__PURE__*/React.createElement("tr",null,/*#__PURE__*/React.createElement("th",{style:{width:32,textAlign:'center'}},/*#__PURE__*/React.createElement("input",{type:"checkbox",checked:selected.size===paginado.length&&paginado.length>0,onChange:toggleAll,style:{cursor:'pointer'}})),/*#__PURE__*/React.createElement("th",null,"#"),/*#__PURE__*/React.createElement("th",{style:{cursor:'pointer',userSelect:'none'},onClick:()=>toggleSort('codigo')},"C\xF3digo",iconoSort('codigo')),/*#__PURE__*/React.createElement("th",{style:{cursor:'pointer',userSelect:'none'},onClick:()=>toggleSort('cliente')},"Cliente",iconoSort('cliente')),/*#__PURE__*/React.createElement("th",{style:{cursor:'pointer',userSelect:'none'},onClick:()=>toggleSort('destinatario')},"Destinatario",iconoSort('destinatario')),/*#__PURE__*/React.createElement("th",{style:{cursor:'pointer',userSelect:'none'},onClick:()=>toggleSort('direccion')},"Direcci\xF3n",iconoSort('direccion')),/*#__PURE__*/React.createElement("th",{style:{cursor:'pointer',userSelect:'none'},onClick:()=>toggleSort('comuna')},"Comuna",iconoSort('comuna')),/*#__PURE__*/React.createElement("th",{style:{cursor:'pointer',userSelect:'none'},onClick:()=>toggleSort('mensajero')},"Mensajero",iconoSort('mensajero')),/*#__PURE__*/React.createElement("th",{style:{cursor:'pointer',userSelect:'none'},onClick:()=>toggleSort('estado')},"Estado",iconoSort('estado')),/*#__PURE__*/React.createElement("th",{style:{cursor:'pointer',userSelect:'none'},onClick:()=>toggleSort('fecha')},"Fecha",iconoSort('fecha')),/*#__PURE__*/React.createElement("th",{style:{cursor:'pointer',userSelect:'none'},onClick:()=>toggleSort('monto')},"Monto",iconoSort('monto')),/*#__PURE__*/React.createElement("th",null))),/*#__PURE__*/React.createElement("tbody",null,paginado.map((e,i)=>{const rowNum=(page-1)*PAGE_SIZE+i+1;const sel=selected.has(e.id);const tardio=esEnvioTardio(e,baseTardioMap)&&!e.aviso_tardio;return/*#__PURE__*/React.createElement("tr",{key:e.id,style:{background:sel?'rgba(200,168,75,0.06)':(e.tuvo_siniestro?'rgba(198,40,40,0.08)':(esEnvioAtrasado(e)?'rgba(176,48,48,0.06)':(tardio?'rgba(200,168,75,0.09)':''))),borderLeft:e.tuvo_siniestro?'3px solid #C62828':(esEnvioAtrasado(e)?'3px solid var(--danger)':(tardio?'3px solid var(--gold)':'3px solid transparent')),cursor:'pointer'},onClick:()=>toggleSelect(e.id)},/*#__PURE__*/React.createElement("td",{style:{textAlign:'center'},onClick:ev=>ev.stopPropagation()},/*#__PURE__*/React.createElement("input",{type:"checkbox",checked:sel,onChange:()=>toggleSelect(e.id),style:{cursor:'pointer'}})),/*#__PURE__*/React.createElement("td",{style:{textAlign:'center',fontFamily:'JetBrains Mono',fontSize:11,color:'var(--text-soft)',background:'var(--cream)',fontWeight:700}},rowNum),/*#__PURE__*/React.createElement("td",{style:{fontFamily:'JetBrains Mono',fontSize:11,fontWeight:700,color:'var(--dark)'}},e.codigo,chipFechaEtiqueta(e),e.fuente==='externo'&&/*#__PURE__*/React.createElement("span",{style:{marginLeft:6,fontSize:9,background:'rgba(27,58,107,0.1)',color:'#1B3A6B',padding:'1px 6px',borderRadius:4,fontWeight:700,letterSpacing:0.5}},"ML"),e.tuvo_siniestro&&/*#__PURE__*/React.createElement("span",{title:'Este código tuvo un siniestro registrado',style:{marginLeft:6,fontSize:9,background:'#C62828',color:'#fff',padding:'1px 6px',borderRadius:4,fontWeight:700,letterSpacing:0.5,whiteSpace:'nowrap'}},"⚠ SINIESTRO"),esEnvioTardio(e,baseTardioMap)&&(e.aviso_tardio?/*#__PURE__*/React.createElement("span",{onClick:ev=>{ev.stopPropagation();marcarAvisoTardio(e.id,e.codigo,false);},title:'Cliente ya avisado de este código agregado tarde. Click para deshacer.',style:{marginLeft:6,fontSize:9,background:'rgba(46,125,79,0.1)',color:'var(--success)',padding:'1px 6px',borderRadius:4,fontWeight:700,letterSpacing:0.5,cursor:'pointer',whiteSpace:'nowrap'}},"✓ Avisado"):/*#__PURE__*/React.createElement("span",{onClick:ev=>{ev.stopPropagation();marcarAvisoTardio(e.id,e.codigo,true);},title:'Se registró '+horasTardanza(e,baseTardioMap)+'h después que el resto de este cliente/día — el cliente puede no reconocerlo al pagar. Click para marcar que ya se le avisó.',style:{marginLeft:6,fontSize:9,background:'rgba(200,168,75,0.15)',color:'#8a6d1a',padding:'1px 6px',borderRadius:4,fontWeight:700,letterSpacing:0.5,cursor:'pointer',whiteSpace:'nowrap'}},"⏱ Tardío"))),/*#__PURE__*/React.createElement("td",{onClick:ev=>ev.stopPropagation()},/*#__PURE__*/React.createElement("select",{className:"td-select",value:e.cliente||'',style:{fontWeight:700},onChange:ev=>{const val=ev.target.value;if(val===(e.cliente||''))return;pedirConfirmacionCambio('Cliente',e.cliente||'Sin cliente',val||'Sin cliente',async()=>{const entrada=crearEntradaHistorial(e.estado,`Cliente cambiado a ${val||'Sin cliente'}`,usuario?.nombre||'Admin');setEnvios(prev=>prev.some(x=>x.id===e.id)?prev.map(x=>x.id===e.id?{...x,cliente:val,historial:[...x.historial,entrada]}:x):[...prev,{...e,cliente:val,historial:[...(e.historial||[]),entrada]}]);const r=await conReintento(()=>db.from('envios').update({cliente:val}).eq('codigo',e.codigo));toast(r.ok?'✓ Cliente → '+val:'⚠️ No se pudo guardar en el servidor — reintenta con mejor señal');});}},/*#__PURE__*/React.createElement("option",{value:''},"Sin cliente"),clienteOptionsShared)),/*#__PURE__*/React.createElement("td",{style:{fontSize:12,maxWidth:130,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'},title:e.destinatario||''},e.destinatario||'—'),/*#__PURE__*/React.createElement("td",{style:{fontSize:11,color:'var(--text-mid)',maxWidth:140,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'},title:e.direccion||''},e.direccion||'—'),/*#__PURE__*/React.createElement("td",{onClick:ev=>ev.stopPropagation()},e.comuna&&!esComunaValida(e.comuna)&&/*#__PURE__*/React.createElement("span",{title:'"'+e.comuna+'" no coincide con ninguna comuna real de la Región Metropolitana — corrígela desde el desplegable o en Administración · Comunas',style:{color:'#b03030',fontWeight:900,marginRight:4,cursor:'help'}},"⚠"),/*#__PURE__*/React.createElement("select",{className:"td-select",value:matchComuna(e.comuna)||'',style:{fontFamily:'Bebas Neue',letterSpacing:1,fontSize:11},onChange:ev=>{const val=ev.target.value;if(val===(e.comuna||''))return;pedirConfirmacionCambio('Comuna',e.comuna||'Sin comuna',val||'Sin comuna',async()=>{const entrada=crearEntradaHistorial(e.estado,`Comuna cambiada a ${val||'Sin comuna'}`,usuario?.nombre||'Admin');setEnvios(prev=>prev.some(x=>x.id===e.id)?prev.map(x=>x.id===e.id?{...x,comuna:val,historial:[...x.historial,entrada]}:x):[...prev,{...e,comuna:val,historial:[...(e.historial||[]),entrada]}]);const r=await conReintento(()=>{/* 28-12-2026: pasar entre comuna y su periferia es una decisión a mano: queda fija y el sistema la aprende */const _b=x=>String(x||'').replace(/\s*-\s*PERIFERIA\s*$/i,'').trim().toUpperCase();return val&&_b(val)===_b(e.comuna)&&/PERIFERIA/i.test(val)!==/PERIFERIA/i.test(e.comuna||'')?db.rpc('marcar_periferia',{p_codigo:e.codigo,p_periferia:/PERIFERIA/i.test(val)}).then(r=>r.error||r.data==='ok'?r:{error:{message:'No se pudo marcar: '+r.data}}):db.from('envios').update({comuna:val,lat:null,lng:null}).eq('codigo',e.codigo);});toast(r.ok?'✓ Comuna actualizada':textoErrorGuardado(r,e.codigo));});}},/*#__PURE__*/React.createElement("option",{value:''},"Sin comuna"),comunaOptionsShared)),/*#__PURE__*/React.createElement("td",{onClick:ev=>ev.stopPropagation()},/*#__PURE__*/React.createElement("select",{className:"td-select",value:e.mensajero||'',onChange:ev=>{const val=ev.target.value;if(val===(e.mensajero||''))return;pedirConfirmacionCambio('Mensajero',e.mensajero||'Sin asignar',val||'Sin asignar',async()=>{const nuevoEstado=val?'en_ruta':e.estado;edicionesRecientesRef.current[e.codigo]={estado:nuevoEstado,mensajero:val,ts:Date.now()};setEnvios(prev=>prev.some(x=>x.id===e.id)?prev.map(x=>x.id===e.id?{...x,mensajero:val,estado:nuevoEstado}:x):[...prev,{...e,mensajero:val,estado:nuevoEstado}]);const r=await conReintento(()=>db.from('envios').update({mensajero:val,estado:nuevoEstado}).eq('codigo',e.codigo));if(r.ok&&val)sbRegistrarHistorial(e.codigo,nuevoEstado,'Asignado a '+val+' desde panel admin',usuario?.nombre||'Admin','panel_admin');toast(r.ok?'✓ Mensajero actualizado':textoErrorGuardado(r,e.codigo));});}},/*#__PURE__*/React.createElement("option",{value:''},"Sin asignar"),mensajeroOptionsShared)),/*#__PURE__*/React.createElement("td",{onClick:ev=>ev.stopPropagation()},/*#__PURE__*/React.createElement("select",{className:"td-select",value:e.estado,disabled:!estadosEditables.some(est=>est.val===e.estado),title:!estadosEditables.some(est=>est.val===e.estado)?'Este estado solo lo puede cambiar un admin':undefined,style:{borderColor:estadoInfo(e.estado).color||'rgba(200,168,75,0.2)',color:estadoInfo(e.estado).color||'var(--dark)',fontWeight:700,opacity:estadosEditables.some(est=>est.val===e.estado)?1:0.7},onChange:ev=>{const val=ev.target.value;if(val===e.estado)return;pedirConfirmacionCambio('Estado',estadoInfo(e.estado).label,estadoInfo(val).label,async()=>{edicionesRecientesRef.current[e.codigo]={estado:val,mensajero:e.mensajero,ts:Date.now()};await cambiarEstado(new Set([e.id]),val);});}},(estadosEditables.some(est=>est.val===e.estado)?estadosEditables:[...estadosEditables,estadoInfo(e.estado)]).map(est=>/*#__PURE__*/React.createElement("option",{key:est.val,value:est.val},est.val===e.estado?estadoInfo(estV(e)).label:est.label))),esEnvioAtrasado(e)&&/*#__PURE__*/React.createElement("span",{title:'Sin entregar hace '+diasDesdeFecha(e.fecha)+' día(s)',style:{marginLeft:6,fontSize:10,fontWeight:700,color:'var(--danger)',whiteSpace:'nowrap'}},'⚠ '+diasDesdeFecha(e.fecha)+'d'),e._estadoEfectivo&&e._estadoEfectivo!==e.estado?/*#__PURE__*/React.createElement("div",{title:'Este envío pasó a "'+estadoInfo(e.estado).label+'" DESPUÉS de que cerró el rango de fechas elegido — al cierre de ese rango su estado era "'+estadoInfo(e._estadoEfectivo).label+'".',style:{fontSize:9,color:'#7a5c1a',marginTop:3,fontWeight:700,whiteSpace:'nowrap'}},'🕓 al cierre: ',estadoInfo(e._estadoEfectivo).label):null),/*#__PURE__*/React.createElement("td",{style:{fontFamily:'JetBrains Mono',fontSize:11,color:'var(--text-soft)'}},React.createElement("div",null,fmtFecha(e.fecha)),e.estado==='entregado'&&fechaEntregaDe(e)?React.createElement("div",{style:{color:'var(--success)',marginTop:2}},fmtFechaHora(fechaEntregaDe(e))):null,e.estado==='retorno'&&e._fechaRealEstadoISO?React.createElement("div",{title:'Fecha real en que quedó Retorno (según historial), distinta de la fecha de despacho de arriba',style:{color:'#7a5c1a',marginTop:2}},'↩️ ',fmtFechaHora(e._fechaRealEstadoISO)):null),/*#__PURE__*/React.createElement("td",{style:{fontFamily:'JetBrains Mono',fontSize:11,color:e.monto>0?'var(--success)':'var(--text-soft)'}},e.monto>0?'$'+e.monto.toLocaleString('es-CL'):'—'),/*#__PURE__*/React.createElement("td",{style:{whiteSpace:'nowrap',minWidth:50},onClick:ev=>ev.stopPropagation()},/*#__PURE__*/React.createElement("button",{className:"action-btn btn-edit",onClick:()=>setDetalleEnvio(e)},"Ver")));})))),/*#__PURE__*/React.createElement("div",{style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:14,flexWrap:'wrap',gap:10}},
  /*#__PURE__*/React.createElement("div",{style:{display:'flex',alignItems:'center',gap:8}},
    /*#__PURE__*/React.createElement("span",{style:{fontSize:11,color:'var(--text-soft)'}},"Ver"),
    /*#__PURE__*/React.createElement("select",{value:PAGE_SIZE,onChange:e=>{setPageSize(+e.target.value);setPage(1);},style:{padding:'5px 8px',borderRadius:7,border:'1px solid var(--border)',fontSize:12,background:'var(--cream)',color:'var(--text)',cursor:'pointer',outline:'none'}},
      [25,50,100].map(n=>/*#__PURE__*/React.createElement("option",{key:n,value:n},n))
    ),
    /*#__PURE__*/React.createElement("span",{style:{fontSize:11,color:'var(--text-soft)'}},"por página")
  ),
  totalPags>1&&/*#__PURE__*/React.createElement("div",{className:"pagination",style:{margin:0}},/*#__PURE__*/React.createElement("button",{className:"page-btn",disabled:page===1,onClick:()=>setPage(p=>p-1)},"\u2039"),Array.from({length:Math.min(totalPags,7)},(_,i)=>i+1).map(p=>/*#__PURE__*/React.createElement("button",{key:p,className:'page-btn'+(page===p?' active':''),onClick:()=>setPage(p)},p)),totalPags>7&&/*#__PURE__*/React.createElement("span",{className:"page-info"},"...",totalPags),/*#__PURE__*/React.createElement("button",{className:"page-btn",disabled:page===totalPags,onClick:()=>setPage(p=>p+1)},"\u203A")),
  /*#__PURE__*/React.createElement("span",{className:"page-info",style:{margin:0}},(page-1)*PAGE_SIZE+1,"-",Math.min(page*PAGE_SIZE,filtrados.length)," de ",filtrados.length.toLocaleString('es-CL'))
),showTardiosModal&&/*#__PURE__*/React.createElement(Modal,{title:'⏱ Envíos tardíos pendientes de avisar ('+tardiosPendientes.length+')',onClose:()=>setShowTardiosModal(false)},tardiosPendientes.length===0?React.createElement("div",{style:{padding:'20px 0',textAlign:'center',color:'var(--text-soft)',fontSize:13}},"No hay envíos tardíos pendientes de avisar 🎉"):React.createElement("div",{style:{maxHeight:'60vh',overflowY:'auto'}},React.createElement("table",null,React.createElement("thead",null,React.createElement("tr",null,React.createElement("th",null,"Código"),React.createElement("th",null,"Cliente"),React.createElement("th",null,"Fecha"),React.createElement("th",null,"Diferencia"),React.createElement("th",null))),React.createElement("tbody",null,tardiosPendientes.map(e=>React.createElement("tr",{key:e.id},React.createElement("td",{style:{fontFamily:'JetBrains Mono',fontSize:11,fontWeight:700}},e.codigo),React.createElement("td",{style:{fontSize:12}},e.cliente),React.createElement("td",{style:{fontFamily:'JetBrains Mono',fontSize:11,color:'var(--text-soft)'}},fmtFecha(e.fecha)),React.createElement("td",{style:{fontSize:11,color:'#8a6d1a',fontWeight:700}},'+'+horasTardanza(e,baseTardioMap)+'h'),React.createElement("td",null,React.createElement("button",{className:"action-btn btn-edit",onClick:()=>marcarAvisoTardio(e.id,e.codigo,true)},"✓ Marcar avisado")))))))),cambiarClienteModal&&/*#__PURE__*/React.createElement(Modal,{title:'Cambiar cliente · '+selected.size+' envío'+(selected.size>1?'s':''),onClose:()=>setCambiarClienteModal(false)},
  /*#__PURE__*/React.createElement("div",{className:"form-group"},
    /*#__PURE__*/React.createElement("label",{className:"form-label"},"Nuevo cliente"),
    /*#__PURE__*/React.createElement("select",{className:"form-input",value:clienteCambio,onChange:e=>setClienteCambio(e.target.value),autoFocus:true},
      /*#__PURE__*/React.createElement("option",{value:""},"Seleccionar..."),
      clientesActivos.map(c=>/*#__PURE__*/React.createElement("option",{key:c.id,value:c.nombre},c.nombre))
    )
  ),
  /*#__PURE__*/React.createElement("div",{style:{padding:'10px 14px',background:'var(--gold-dim)',borderRadius:8,border:'1px solid var(--gold-border)',fontSize:12,color:'var(--text-mid)',marginBottom:16}},
    "Se cambiará el cliente de ",/*#__PURE__*/React.createElement("strong",null,selected.size)," envíos seleccionados."
  ),
  /*#__PURE__*/React.createElement("div",{className:"modal-actions"},
    /*#__PURE__*/React.createElement("button",{className:"btn-secondary",onClick:()=>setCambiarClienteModal(false)},"Cancelar"),
    /*#__PURE__*/React.createElement("button",{className:"btn-confirm",onClick:async()=>{
      if(!clienteCambio)return;
      const ids=Array.from(selected);
      const afectadosCli=filtrados.filter(e=>ids.includes(e.id));
      const codigos=afectadosCli.map(e=>e.codigo);
      const logCli=await registrarAccionMasiva('cambiar_cliente',clienteCambio,afectadosCli,contextoAccionMasiva(null));
      if(logCli===false){toast('No se pudo guardar el registro de esta acción masiva — no se cambió ningún envío. Reintenta.');return;}
      setEnvios(prev=>prev.map(e=>selected.has(e.id)?{...e,cliente:clienteCambio}:e));
      let okCli=0,failCli=0;
      for(let i=0;i<codigos.length;i+=50){
        const lote=codigos.slice(i,i+50);
        const rCli=await db.from('envios').update({cliente:clienteCambio}).in('codigo',lote);
        if(rCli&&rCli.error)failCli+=lote.length;else okCli+=lote.length;
      }
      await avanzarAccionMasiva(logCli,okCli,failCli,true);
      toast('✓ '+codigos.length+' envíos → '+clienteCambio);
      setSelected(new Set());setCambiarClienteModal(false);setClienteCambio('');
    }},"Confirmar cambio")
  )
),
asignarModal&&/*#__PURE__*/React.createElement(Modal,{title:'Asignar '+selected.size+' envío'+(selected.size>1?'s':''),onClose:()=>setAsignarModal(false)},/*#__PURE__*/React.createElement("div",{className:"form-group"},/*#__PURE__*/React.createElement("label",{className:"form-label"},"Selecciona el mensajero"),/*#__PURE__*/React.createElement("select",{className:"form-input",value:mensajeroAsignar,onChange:e=>setMensajeroAsignar(e.target.value),autoFocus:true},/*#__PURE__*/React.createElement("option",{value:""},"Seleccionar..."),mensajerosActivos.map(m=>/*#__PURE__*/React.createElement("option",{key:m.id,value:m.nombre},m.nombre.replace(/,\s*/g,' '))))),/*#__PURE__*/React.createElement("div",{style:{padding:'10px 14px',background:'var(--gold-dim)',borderRadius:8,border:'1px solid var(--gold-border)',fontSize:12,color:'var(--text-mid)',marginBottom:16}},"Los env\xEDos pasar\xE1n autom\xE1ticamente a estado ",/*#__PURE__*/React.createElement("strong",null,"Asignado"),"."),/*#__PURE__*/React.createElement("div",{className:"modal-actions"},/*#__PURE__*/React.createElement("button",{className:"btn-secondary",onClick:()=>setAsignarModal(false)},"Cancelar"),/*#__PURE__*/React.createElement("button",{className:"btn-primary",onClick:asignarMensajero},"Asignar"))),fichaUI,atrasadosDetalleOpen&&/*#__PURE__*/React.createElement(Modal,{title:'⚠ Piezas No Entregadas — Detalle Completo',wide:true,onClose:()=>setAtrasadosDetalleOpen(false)},
  /*#__PURE__*/React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)',marginBottom:14,lineHeight:1.5}},'Todas las piezas no entregadas del período elegido abajo: atrasadas en ruta o reprogramadas (sin importar si van en la 1ra reagenda o en varias), con toda su información y el motivo real de cada una. Respeta los filtros de cliente, mensajero, tipo y búsqueda activos en la pantalla.'),
  /*#__PURE__*/React.createElement('div',{style:{display:'flex',gap:8,alignItems:'center',marginBottom:14,flexWrap:'wrap'}},
    /*#__PURE__*/React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:12,letterSpacing:2,color:'var(--text-soft)',marginRight:2}},'PERÍODO:'),
    [{val:'hoy',label:'Hoy'},{val:'ayer',label:'Ayer'},{val:'semana',label:'Esta semana'},{val:'mes',label:'Mes'},{val:'rango',label:'Rango'}].map(function(p){return/*#__PURE__*/React.createElement('button',{key:p.val,type:'button',onClick:function(){setPeriodo(p.val);setPage(1);},style:{padding:'5px 14px',borderRadius:20,border:'1px solid '+(periodo===p.val?'var(--gold)':'var(--border)'),background:periodo===p.val?'rgba(200,168,75,0.12)':'#fff',color:periodo===p.val?'var(--gold)':'var(--text-soft)',fontWeight:700,fontSize:11,cursor:'pointer'}},p.label);}),
    periodo==='mes'&&/*#__PURE__*/React.createElement('input',{type:'month',value:mesFiltro,onChange:function(e){setMesFiltro(e.target.value);setPage(1);},style:{padding:'4px 8px',borderRadius:8,border:'1px solid var(--gold)',fontSize:11,outline:'none',color:'var(--dark)'}}),
    periodo==='rango'&&/*#__PURE__*/React.createElement(React.Fragment,null,
      /*#__PURE__*/React.createElement('input',{type:'date',value:desde,onChange:function(e){setDesde(e.target.value);setPage(1);},style:{padding:'4px 8px',borderRadius:8,border:'1px solid var(--border)',fontSize:11,outline:'none'}}),
      /*#__PURE__*/React.createElement('span',{style:{color:'var(--text-soft)',fontSize:11}},'al'),
      /*#__PURE__*/React.createElement('input',{type:'date',value:hasta,onChange:function(e){setHasta(e.target.value);setPage(1);},style:{padding:'4px 8px',borderRadius:8,border:'1px solid var(--border)',fontSize:11,outline:'none'}})
    )
  ),
  /*#__PURE__*/React.createElement('div',{style:{display:'flex',gap:8,alignItems:'center',marginBottom:18,flexWrap:'wrap'}},
    /*#__PURE__*/React.createElement('div',{style:{fontFamily:'Bebas Neue',fontSize:12,letterSpacing:2,color:'var(--text-soft)',marginRight:2}},'FILTRAR POR:'),
    /*#__PURE__*/React.createElement('select',{value:filtroCli,onChange:function(e){setFiltroCli(e.target.value);setPage(1);},style:{padding:'5px 10px',borderRadius:8,border:'1px solid var(--border)',fontSize:11,background:'#fff',color:'var(--text)',cursor:'pointer'}},
      /*#__PURE__*/React.createElement('option',{value:'todos'},'Todos los clientes'),
      clientesUnicos.map(function(c){return/*#__PURE__*/React.createElement('option',{key:c,value:c},c);})
    ),
    /*#__PURE__*/React.createElement('select',{value:filtroMen,onChange:function(e){setFiltroMen(e.target.value);setPage(1);},style:{padding:'5px 10px',borderRadius:8,border:'1px solid var(--border)',fontSize:11,background:'#fff',color:'var(--text)',cursor:'pointer'}},
      /*#__PURE__*/React.createElement('option',{value:'todos'},'Todos los mensajeros'),
      mensajerosUnicos.map(function(m){return/*#__PURE__*/React.createElement('option',{key:m,value:m},m.replace(/,\s*/g,' '));})
    ),
    /*#__PURE__*/React.createElement('select',{value:filtroFuente,onChange:function(e){setFiltroFuente(e.target.value);setPage(1);},style:{padding:'5px 10px',borderRadius:8,border:'1px solid var(--border)',fontSize:11,background:'#fff',color:'var(--text)',cursor:'pointer'}},
      /*#__PURE__*/React.createElement('option',{value:'todos'},'Todos los tipos'),
      /*#__PURE__*/React.createElement('option',{value:'__porcobrar'},'Por cobrar'),
      fuentesUnicas.map(function(f){return/*#__PURE__*/React.createElement('option',{key:f,value:f},fuenteLabel(f));})
    ),
    (filtroCli!=='todos'||filtroMen!=='todos'||filtroFuente!=='todos')&&/*#__PURE__*/React.createElement('button',{type:'button',onClick:function(){setFiltroCli('todos');setFiltroMen('todos');setFiltroFuente('todos');setPage(1);},style:{padding:'5px 10px',borderRadius:8,border:'1px solid var(--border)',background:'transparent',color:'var(--text-soft)',fontSize:11,cursor:'pointer'}},'✕ Quitar filtros')
  ),
  /*#__PURE__*/React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:12,marginBottom:18}},
    /*#__PURE__*/React.createElement('div',{style:{display:'flex',gap:2,background:'var(--dark)',borderRadius:10,padding:4}},
      [{modo:'combinado',label:'Todos ('+combinadoAtrasoCountModal+')'},{modo:'atrasados',label:'Atrasados en ruta ('+atrasadosCountModal+')'},{modo:'reprogramados',label:'Reprogramados ('+reprogramadosCountModal+')'}].map(function(op){
        const activo=(filtroAtrasoModo==='off'?'combinado':filtroAtrasoModo)===op.modo;
        return/*#__PURE__*/React.createElement('button',{key:op.modo,type:'button',onClick:()=>setFiltroAtrasoModo(op.modo),style:{padding:'7px 14px',borderRadius:8,border:'none',cursor:'pointer',fontSize:11,fontWeight:700,letterSpacing:0.3,background:activo?'var(--gold)':'transparent',color:activo?'var(--dark-deep)':'rgba(255,255,255,0.6)',whiteSpace:'nowrap'}},op.label);
      })
    ),
    /*#__PURE__*/React.createElement('div',{style:{display:'flex',gap:8}},
      /*#__PURE__*/React.createElement('button',{type:'button',className:'btn-secondary',title:'Descarga un archivo .doc con esta lista, listo para abrir en Word',onClick:()=>generarInformeAtrasados(atrasadosDetalleBase,'word')},'📄 Exportar Word'),
      /*#__PURE__*/React.createElement('button',{type:'button',className:'btn-secondary',title:'Descarga un archivo .html con esta lista',onClick:()=>generarInformeAtrasados(atrasadosDetalleBase,'html')},'🌐 Exportar HTML')
    )
  ),
  atrasadosDetalleBase.length===0?/*#__PURE__*/React.createElement('div',{className:'empty-state'},'No hay piezas atrasadas ni reprogramadas con los filtros actuales.'):
  atrasadosDetalleBase.map(function(e){
    const sm=situacionMotivoDe(e);
    return/*#__PURE__*/React.createElement('div',{key:e.codigo,style:{marginBottom:22,paddingBottom:22,borderBottom:'2px solid var(--border)'}},
      /*#__PURE__*/React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:8,marginBottom:8}},
        /*#__PURE__*/React.createElement('span',{style:{fontSize:11,fontWeight:700,padding:'4px 10px',borderRadius:12,background:'rgba(176,48,48,0.12)',color:'var(--danger)',whiteSpace:'nowrap'}},'⚠ '+sm.situacion)
      ),
      /*#__PURE__*/React.createElement('div',{style:{fontSize:12,color:'var(--text-mid)',marginBottom:12,padding:'8px 12px',background:'rgba(176,48,48,0.06)',borderRadius:8,borderLeft:'3px solid var(--danger)'}},
        /*#__PURE__*/React.createElement('b',null,'Motivo: '),sm.motivo
      ),
      /*#__PURE__*/React.createElement(EnvioDetalleCard,{envio:e})
    );
  })
),bitacoraOpen&&/*#__PURE__*/React.createElement(Modal,{title:'Registro de acciones masivas',onClose:()=>setBitacoraOpen(false)},
  React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)',marginBottom:12,lineHeight:1.5}},'Cada acción que toca 2 o más envíos de una vez queda anotada acá antes de ejecutarse. "Descargar" baja el detalle completo con la lista de códigos.'),
  bitacoraRows===null?React.createElement('div',{style:{padding:'20px 0',textAlign:'center',color:'var(--text-soft)',fontSize:13}},'Cargando…'):
  bitacoraRows.length===0?React.createElement('div',{style:{padding:'20px 0',textAlign:'center',color:'var(--text-soft)',fontSize:13}},'Todavía no hay acciones masivas registradas.'):
  React.createElement('div',{style:{maxHeight:'62vh',overflowY:'auto'}},bitacoraRows.map(row=>{
    const nombresAccion={cambiar_estado:'Cambio de estado',asignar_mensajero:'Asignación de mensajero',cambiar_cliente:'Cambio de cliente'};
    const valor=row.accion==='cambiar_estado'?estadoInfo(row.valor_nuevo).label:(row.valor_nuevo||'');
    const colgada=row.estado==='iniciada'&&(Date.now()-new Date(row.created_at).getTime())>10*60000;
    const estadoTxt=row.estado==='terminada'?'Terminada':row.estado==='terminada_con_fallas'?'Terminada con '+row.fallidos+' fallas':colgada?'INTERRUMPIDA — alcanzó '+row.procesados+' de '+row.cantidad:'En curso — '+row.procesados+' de '+row.cantidad;
    const estadoColor=row.estado==='terminada'?'var(--success)':'var(--danger)';
    const porEstado=(row.desglose||{}).porEstado||{};
    const porCliente=(row.desglose||{}).porCliente||{};
    const txtEstados=Object.keys(porEstado).sort((a,b)=>porEstado[b]-porEstado[a]).map(k=>porEstado[k]+' '+estadoInfo(k).label).join(' · ');
    const clis=Object.keys(porCliente).sort((a,b)=>porCliente[b]-porCliente[a]);
    const txtClientes=clis.slice(0,4).map(k=>(k||'Sin cliente')+' ('+porCliente[k]+')').join(' · ')+(clis.length>4?' · +'+(clis.length-4)+' clientes más':'');
    const f=row.filtros||{},c=row.contexto||{};
    const origen=c.clickReal===false?'Click generado por un programa (no por mouse/teclado)':c.navegadorAutomatizado?'Navegador controlado por automatización':c.clickReal===true?'Click real de mouse/teclado':'Origen del click no registrado';
    const origenAlerta=c.clickReal===false||c.navegadorAutomatizado||c.pestanaVisible==='hidden'||c.conFoco===false;
    return React.createElement('div',{key:row.id,style:{border:'1px solid var(--border)',borderLeft:'3px solid '+estadoColor,borderRadius:10,padding:'10px 12px',marginBottom:10,background:'#fff'}},
      React.createElement('div',{style:{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap',alignItems:'baseline'}},
        React.createElement('div',{style:{fontWeight:700,fontSize:13,color:'var(--dark)'}},(nombresAccion[row.accion]||row.accion)+' → '+valor+' · '+Number(row.cantidad).toLocaleString('es-CL')+' envíos'),
        React.createElement('div',{style:{fontFamily:'JetBrains Mono',fontSize:11,color:'var(--text-soft)'}},fmtFechaHora(row.created_at))),
      React.createElement('div',{style:{fontSize:12,color:'var(--text-mid)',marginTop:4}},'Usuario: ',React.createElement('strong',null,row.usuario||'—'),row.email?' ('+row.email+')':''),
      React.createElement('div',{style:{fontSize:12,fontWeight:700,color:estadoColor,marginTop:2}},estadoTxt),
      React.createElement('div',{style:{fontSize:11,color:'var(--text-soft)',marginTop:4,lineHeight:1.5}},'Estaban en: '+(txtEstados||'—')),
      React.createElement('div',{style:{fontSize:11,color:'var(--text-soft)',lineHeight:1.5}},'Clientes: '+(txtClientes||'—')+' · Fechas: '+fmtFecha((row.desglose||{}).fechaMin||'')+' a '+fmtFecha((row.desglose||{}).fechaMax||'')),
      React.createElement('div',{style:{fontSize:11,color:'var(--text-soft)',lineHeight:1.5}},'Filtros en pantalla: período '+(f.periodo||'—')+(f.desde||f.hasta?' ('+(f.desde||'')+' a '+(f.hasta||'')+')':'')+' · estado '+(f.estado||'todos')+' · cliente '+(f.cliente||'todos')+' · '+(f.totalEnPantalla!=null?f.totalEnPantalla+' en pantalla':'')),
      React.createElement('div',{style:{fontSize:11,color:origenAlerta?'var(--danger)':'var(--text-soft)',fontWeight:origenAlerta?700:400,lineHeight:1.5}},origen+(c.pestanaVisible?' · pestaña '+(c.pestanaVisible==='visible'?'visible':'oculta'):'')+(c.conFoco===false?' · sin foco':'')),
      React.createElement('div',{style:{marginTop:6}},React.createElement('button',{className:'action-btn btn-edit',onClick:()=>descargarBitacoraAccion(row)},'Descargar detalle')));
  }))
),motivosModalOpen&&/*#__PURE__*/React.createElement(Modal,{title:'⚙ Motivos de Reagenda',onClose:()=>setMotivosModalOpen(false)},/*#__PURE__*/React.createElement("div",{style:{fontSize:12,color:'var(--text-soft)',marginBottom:14,lineHeight:1.5}},"Estos motivos aparecen como lista desplegable en la app del mensajero al marcar un envío como Reprogramado, en vez del cuadro de texto libre. Si no dejas ningún motivo activo, el mensajero sigue viendo el cuadro de texto libre de siempre."),/*#__PURE__*/React.createElement("div",{className:"section-head"},/*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:14,letterSpacing:1.5,color:'var(--dark)'}},"Catálogo de motivos"),/*#__PURE__*/React.createElement("button",{className:"btn-add",onClick:()=>{const nid=Math.max.apply(null,[0].concat(motivosAdmin.map(m=>m.id)))+1;setMotivosAdmin(prev=>prev.concat([{id:nid,texto:'',activo:true}]));}},"+ Agregar")),/*#__PURE__*/React.createElement("div",{className:"table-wrap"},/*#__PURE__*/React.createElement("table",null,/*#__PURE__*/React.createElement("thead",null,/*#__PURE__*/React.createElement("tr",null,/*#__PURE__*/React.createElement("th",null,"Motivo"),/*#__PURE__*/React.createElement("th",{style:{width:80,textAlign:'center'}},"Activo"),/*#__PURE__*/React.createElement("th",{style:{width:50}}))),/*#__PURE__*/React.createElement("tbody",null,motivosAdmin.length===0?/*#__PURE__*/React.createElement("tr",null,/*#__PURE__*/React.createElement("td",{colSpan:3,style:{textAlign:'center',color:'var(--text-soft)',fontSize:12,padding:'14px 0'}},"Sin motivos cargados todavía — agrega el primero")):motivosAdmin.map((m,i)=>/*#__PURE__*/React.createElement("tr",{key:m.id,style:{background:i%2===0?'#fff':'var(--cream)'}},/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("input",{className:'form-input',value:m.texto,placeholder:'Ej: Cliente no se encontraba en el domicilio',onChange:e=>{const v=e.target.value;setMotivosAdmin(prev=>prev.map(x=>x.id===m.id?Object.assign({},x,{texto:v}):x));},style:{margin:0}})),/*#__PURE__*/React.createElement("td",{style:{textAlign:'center'}},/*#__PURE__*/React.createElement("button",{onClick:()=>{setMotivosAdmin(prev=>prev.map(x=>x.id===m.id?Object.assign({},x,{activo:x.activo===false}):x));},style:{background:'none',border:'none',cursor:'pointer',color:m.activo!==false?'var(--success)':'var(--text-soft)',fontWeight:700,fontSize:14}},m.activo!==false?'✓':'○')),/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("button",{onClick:()=>{const mid=m.id;setMotivosAdmin(prev=>prev.filter(x=>x.id!==mid));},style:{padding:'4px 8px',borderRadius:6,border:'none',background:'rgba(176,48,48,0.1)',color:'#b03030',cursor:'pointer',fontSize:12}},"x"))))))))
,gestionGeoModalOpen&&/*#__PURE__*/React.createElement(Modal,{title:'📍 Verificación por Geolocalización (Tasa de Gestión)',onClose:()=>setGestionGeoModalOpen(false)},
/*#__PURE__*/React.createElement("div",{style:{fontSize:12,color:'var(--text-soft)',marginBottom:14,lineHeight:1.5}},"Al Reprogramar un envío, la app del mensajero puede pedir 1 foto y capturar su ubicación GPS para dejar registrado que realmente visitó el punto (estilo Mercado Libre Flex). Si el mensajero no tiene señal GPS o está fuera del radio configurado, igual puede guardar la entrega -- solo queda marcado como \"no verificado\" para la futura métrica de efectividad. Apágalo en emergencias si no quieres exigirle esto al mensajero."),
/*#__PURE__*/React.createElement("div",{style:{fontSize:11,color:'var(--text-soft)',marginBottom:14,padding:'8px 12px',background:'rgba(200,168,75,0.08)',borderRadius:8,borderLeft:'3px solid var(--gold)'}},"Solo aplica a Reprogramado. Cancelado queda afuera a propósito: muchas veces se decide en la bodega antes de salir a ruta, o en la casa del mensajero al llegar -- no implica una visita real al domicilio del cliente, así que pedir o contar GPS ahí no tendría sentido."),
/*#__PURE__*/React.createElement("div",{style:{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'12px 14px',background:gestionGeoCfg.activo?'rgba(46,125,79,0.08)':'var(--cream)',borderRadius:8,marginBottom:16,border:'1px solid var(--border)'}},
  /*#__PURE__*/React.createElement("div",{style:{fontWeight:700,fontSize:13,color:'var(--dark)'}},gestionGeoCfg.activo?'Verificación ACTIVADA':'Verificación DESACTIVADA'),
  /*#__PURE__*/React.createElement("button",{type:"button",onClick:()=>setGestionGeoCfg(prev=>Object.assign({},prev,{activo:!prev.activo})),style:{padding:'8px 18px',borderRadius:20,border:'none',cursor:'pointer',fontWeight:700,fontSize:12,background:gestionGeoCfg.activo?'var(--success)':'#ccc',color:'#fff'}},gestionGeoCfg.activo?'ON':'OFF')
),
/*#__PURE__*/React.createElement("div",null,
  /*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:14,letterSpacing:1.5,color:'var(--dark)',marginBottom:8}},"Radio de tolerancia (metros)"),
  /*#__PURE__*/React.createElement("input",{type:'number',className:'form-input',value:gestionGeoCfg.radio_metros,min:20,max:1000,onChange:e=>{const v=parseInt(e.target.value,10);setGestionGeoCfg(prev=>Object.assign({},prev,{radio_metros:isNaN(v)?150:v}));},style:{maxWidth:120}}),
  /*#__PURE__*/React.createElement("div",{style:{fontSize:11,color:'var(--text-soft)',marginTop:6}},"Si el mensajero confirma dentro de este radio respecto a la dirección del envío, queda verificado. Recomendado: 150 metros.")
)
));}
window.GestionEnvios = GestionEnvios;
})();
