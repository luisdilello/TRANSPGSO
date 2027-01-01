// Checklist diario del equipo administrativo (03-12-2026). Menú: Checklist.
// Cada persona marca sus actividades del día; todo el equipo ve el avance. Cada uno marca solo lo suyo
// (Luis puede marcar cualquiera). Datos: tabla checklist_dia (fecha, persona, checks, nota).
(function(){
var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useRef=React.useRef;
var A=window.__app||{};var db=A.db;
// cuando: dia (lun-sáb) · lunes · mes1 (lunes 1ª semana del mes) · finmes (últimos 3 días) · libre (referencia, no se marca)
var P=[
 {u:'FERNANDO ZUÑIGA',ini:'FZ',corto:'Fernando',car:'Jefe de Operaciones',hor:'',g:[
  ['Apertura',[
   ['f1','Revisar asistencia: quién llegó y quién faltó, y redistribuir rutas si falta alguien','Supervisión',null,'dia','supervision'],
   ['f2','Revisar que toda la carga ingresada quede asignada (ningún paquete en bodega sin mensajero)','Envíos','Incluye reprogramados y paquetes de días anteriores.','dia','envios'],
   ['f3','Armar y revisar las rutas, con periferia','Dashboard · Carga por comuna','Marca varias comunas para sumar lo de un mensajero.','dia','dashboard'],
   ['f4','Enviar el aviso de la mañana a los mensajeros','Comunicados',null,'dia','comunicados']]],
  ['Durante el día',[
   ['f5','Seguir atrasos y reprogramados','KPI Mensajeros',null,'dia','ruta-vivo'],
   ['f6','Resolver los casos que escalan Liz, Hiram, Yohana o los mensajeros (direcciones, clientes ausentes, descuadres de inicio de ruta)','Envíos','Los mensajeros no le preguntan al cliente: te consultan a ti.','dia','envios'],
   ['f7','Marcar Pieza gestionada en las incidencias resueltas','Operaciones · Incidencias',null,'dia','incidencias'],
   ['f8','Reportar cada falta con código y evidencia','Operaciones · Incidencias',null,'dia','incidencias']]],
  ['Tarde y cierre',[
   ['f9','Enviar el aviso de la tarde a los mensajeros','Comunicados',null,'dia','comunicados'],
   ['f10','Revisar los paquetes que quedaron en ruta sin estado final y que vuelvan a bodega','KPI Mensajeros',null,'dia','ruta-vivo'],
   ['f11','Completar Novedades del día e Informe de cierre','Informes','Novedades del día e Informe de cierre.','dia','informes|novedades'],
   ['f12','Dejar planificado el día siguiente: mensajeros disponibles y rutas','Mapas y Rutas',null,'dia','mapa-rutas']]],
  ['Lunes',[
   ['f13','Dejar gestionadas todas las incidencias de la semana, antes de que Luis decida','Operaciones · Incidencias',null,'lunes','incidencias'],
   ['f14','Revisar la efectividad de la semana por mensajero y conversar con los más bajos','KPI Mensajeros',null,'lunes','ruta-vivo']]]
 ]},
 {u:'YOHANA VIVAS',ini:'YV',corto:'Yohana',car:'Supervisora de Operaciones y Comercial',hor:'',g:[
  ['Mañana',[
   ['y1','Importar los PDF de cada cliente, revisando que el cliente elegido sea el correcto','Colecta · Lector/Scanner','Con mala señal, confirmar después que quedaron cargados.','dia','colecta-admin'],
   ['y2','Ingresar la carga del día escaneando','Colecta · Lector/Scanner',null,'dia','colecta-admin'],
   ['y3','Hacer las etiquetas de los paquetes que llegan sin etiqueta (manuales)','Envíos Manuales',null,'dia','etiquetas']]],
  ['Durante el día',[
   ['y4','Responder a clientes: estado de envíos y reclamos','Consulta Express','Usar el link de seguimiento.','dia','consulta-express'],
   ['y5','Seguir atrasos y reprogramados','KPI Mensajeros',null,'dia','ruta-vivo'],
   ['y6','Anotar los retiros del día y el consumo en el local','Pago Semanal · Retiros y consumo',null,'dia','pagos|semanal'],
   ['y7','Registrar siniestros y emitir el acta cuando corresponda','Actas de siniestro','Solo si hubo.','dia','informes|siniestros'],
   ['y8','Marcar Pieza gestionada en las incidencias que le toquen','Operaciones · Incidencias','Solo marca incidencias.','dia','incidencias'],
   ['y9','Reportar cada falta con código y evidencia','Operaciones · Incidencias',null,'dia','incidencias']]],
  ['Cierre',[
   ['y10','Recibir devoluciones y dejar cada paquete con su estado','Envíos',null,'dia','envios'],
   ['y11','Recibir el efectivo y verificar transferencias de cada mensajero, con respaldo, y registrar el acta','Control Por cobrar','Así se le borra el cobro de la app.','dia','por-cobrar'],
   ['y12','Revisar que nadie quede con cobros atrasados sin rendir','Control Por cobrar',null,'dia','por-cobrar']]],
  ['Lunes',[
   ['y13','Liquidar a cada cliente y registrar el pago con el comprobante de la transferencia','Control Por cobrar · Liquidar',null,'lunes','por-cobrar'],
   ['y14','Cargar retiros, consumo, siniestros y adelantos de la semana','Pago Semanal',null,'lunes','pagos|semanal']]]
 ]},
 {u:'JOSE VIVAS',ini:'JV',corto:'José',car:'Administración',hor:'',g:[
  ['Diario',[
   ['j1','Registrar cada gasto de la cuenta de la empresa con pantallazo y ficha','Conciliación Bancaria',null,'dia','conciliacion'],
   ['j2','Registrar los adelantos a mensajeros','Conciliación Bancaria','Solo si hubo.','dia','conciliacion'],
   ['j3','Revisar que no haya movimientos de dinero raros o sin respaldo','Conciliación Bancaria',null,'dia','conciliacion']]],
  ['Lunes',[
   ['j4','Generar y enviar el recibo de cobro de cada cliente (semana lunes a domingo)','Cobros a Clientes',null,'lunes','pagos|cobros'],
   ['j5','Preparar el pago de mensajeros, con las multas ya decididas por Luis','Pago Semanal',null,'lunes','pagos|semanal'],
   ['j6','Seguimiento a clientes con recibos sin pagar','Cobros a Clientes',null,'lunes','pagos|cobros'],
   ['j7','Pagar a los mensajeros los retiros del mes anterior','Pago Semanal',null,'mes1','pagos|semanal']]],
  ['Fin de mes',[['j8','Cuadrar ingresos contra gastos y pagos del mes','Cierre de Mes',null,'finmes','cierre']]]
 ]},
 {u:'LIZ TROMPIZ',ini:'LT',corto:'Liz',car:'Operadora · turno mañana',hor:'Lun–sáb 08:30–17:30',g:'OPERADOR'},
 {u:'HIRAM GUARIRAPA',ini:'HG',corto:'Hiram',car:'Operador · turno tarde/noche',hor:'Lun–sáb 17:30–23:00',g:'OPERADOR'},
 {u:'LUIS DI LELLO',ini:'LD',corto:'Luis',car:'Dueño · decisiones',hor:'',g:[
  ['Lunes',[
   ['u1','Decidir correctiva, multa o descartar, código a código','Banco de incidencias','Antes del Pago Semanal.','lunes','banco-incidencias'],
   ['u2','Cerrar el extra por firmas de Liz e Hiram','Pago de Administrativos',null,'lunes','pagos|soporte'],
   ['u3','Revisar quién clasificó a la ruleta','Ruleta de incentivos',null,'lunes','ruleta']]],
  ['Fin de mes',[['u4','Sueldo de Liz e Hiram','Pago de Administrativos',null,'finmes','pagos|soporte']]],
  ['Cuando haga falta',[['u5','Tarifas, precios, usuarios y permisos','Tarifas · Usuarios · Permisos','Sin fecha fija.','libre']]]
 ]}
];
// Liz e Hiram hacen lo mismo, cada uno en su turno y con todos los mensajeros.
var G_OPERADOR=[
  ['Al iniciar el turno',[
   ['o1','Confirmar que todos los mensajeros enviaron los respaldos de salida de bodega','Supervisión','Pantallazos de Flex y de la app interna.','dia','supervision'],
   ['o2','Confirmar que cada mensajero salió con toda la carga escaneada en Pgso y Flex','Supervisión',null,'dia','supervision'],
   ['o3','Revisar los avisos de inicio de ruta sin cuadrar y avisar a Fernando','Checklist · Inicios de ruta','Aparecen en la vista Todos y como aviso abajo a la derecha.','dia','checklist']]],
  ['Toda la jornada',[
   ['o4','Firmar las entregas desde el panel con su propio usuario','Firmas Operadores','Nunca entrando a la cuenta del mensajero.','dia','firmas'],
   ['o5','Revisar la evidencia completa de cada entrega','Firmas en Vivo','Ahí entran las entregas en vivo con sus fotos: etiqueta, fachada, entrega y datos de quien recibe.','dia','firmas-vivo'],
   ['o6','Seguir atrasos y reprogramados y avisar a Fernando o Yohana','KPI Mensajeros',null,'dia','ruta-vivo'],
   ['o7','Reportar cada falta con código y evidencia','Operaciones · Incidencias',null,'dia','incidencias']]],
  ['Al cerrar el turno',[
   ['o8','Revisar el cierre de cada mensajero contra Flex','Cierre Flex',null,'dia','cierre-flex']]]
];
P.forEach(function(p){if(p.g==='OPERADOR')p.g=G_OPERADOR;});
// 03-12-2026: atajo de cada tarea. Luis elige a qué sección lleva (o ninguna); se guarda en configuracion.checklist_atajos.
var SECCIONES=[['dashboard','Dashboard'],['envios','Envíos'],['consulta-express','Consulta Express'],['colecta-admin','Colecta · Lector/Scanner'],['etiquetas','Colecta · Envíos Manuales'],
 ['pagos|semanal','Pago Semanal'],['pagos|soporte','Pago de Administrativos'],['pagos|tarifas','Tarifas de Pago'],['pagos|cobros','Cobros a Clientes'],['cierre','Cierre de Mes'],['conciliacion','Conciliación Bancaria'],['ruleta','Ruleta de incentivos'],['por-cobrar','Control Por cobrar'],
 ['ruta-vivo','KPI Mensajeros'],['firmas','Firmas Operadores'],['firmas-vivo','Firmas en Vivo'],['incidencias','Incidencias'],['banco-incidencias','Banco de incidencias'],['mapa-rutas','Mapas y Rutas'],['cierre-flex','Cierre Flex'],['comunas','Comunas'],['comunicados','Comunicados'],['supervision','Supervisión'],
 ['informes|cierre','Informe de cierre'],['informes|novedades','Novedades del día'],['informes|libre','Informe libre'],['informes|envios','Envíos automáticos'],['informes|retornos','Actas de retorno'],['informes|siniestros','Actas de siniestro'],
 ['mensajeros','Mensajeros'],['clientes','Clientes'],['usuarios','Usuarios'],['sistema-incidencias','Listado de incidencias'],['checklist','Checklist · Inicios de ruta']];
// Opciones de atajo por tarea: solo las secciones donde de verdad se hace esa labor.
var OPC={
 f1:['supervision','ruta-vivo','mapa-rutas'],f2:['envios','colecta-admin','mapa-rutas'],f3:['dashboard','mapa-rutas','comunas'],f4:['comunicados'],
 f5:['ruta-vivo','supervision','envios'],f6:['envios','consulta-express','checklist'],f7:['incidencias'],f8:['incidencias'],f9:['comunicados'],
 f10:['ruta-vivo','envios','cierre-flex'],f11:['informes|novedades','informes|cierre'],f12:['mapa-rutas','mensajeros'],f13:['incidencias','banco-incidencias'],f14:['ruta-vivo','dashboard'],
 y1:['colecta-admin'],y2:['colecta-admin','envios'],y3:['etiquetas'],y4:['consulta-express','envios','clientes'],y5:['ruta-vivo','envios'],y6:['pagos|semanal'],
 y7:['informes|siniestros','pagos|semanal'],y8:['incidencias'],y9:['incidencias'],y10:['envios','informes|retornos'],y11:['por-cobrar'],y12:['por-cobrar'],y13:['por-cobrar'],y14:['pagos|semanal'],
 j1:['conciliacion'],j2:['conciliacion'],j3:['conciliacion'],j4:['pagos|cobros'],j5:['pagos|semanal'],j6:['pagos|cobros'],j7:['pagos|semanal'],j8:['cierre','conciliacion'],
 o1:['supervision','firmas-vivo'],o2:['supervision','cierre-flex'],o3:['checklist'],o4:['firmas','firmas-vivo'],o5:['firmas-vivo','firmas'],o6:['ruta-vivo','supervision'],o7:['incidencias'],o8:['cierre-flex','ruta-vivo'],
 u1:['banco-incidencias'],u2:['pagos|soporte'],u3:['ruleta'],u4:['pagos|soporte']};
function opcionesDe(t){var o=OPC[t[0]];if(!o){o=t[5]?[t[5]]:[];}return o;}
function nombreSec(id){var x=SECCIONES.filter(function(s){return s[0]===id;})[0];return x?x[1]:id;}
var DIAS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
var K={txt:'#f1ecda',sub:'rgba(233,228,210,.7)',dim:'rgba(233,228,210,.45)',oro:'#e8c766',fila:'rgba(255,255,255,.045)',filaOn:'rgba(95,207,146,.12)',bd:'rgba(255,255,255,.09)',verde:'#5fcf92',ambar:'#f2b45a',
  caja:{borderRadius:20,background:'radial-gradient(120% 160% at 15% 0%,#3a3f2b 0%,#23271a 50%,#15180f 100%)',border:'1px solid rgba(200,168,75,.35)',boxShadow:'0 18px 38px rgba(20,22,15,.25), inset 0 1px 0 rgba(255,255,255,.07)',color:'#f1ecda',padding:'18px 20px'}};
function hoyCL(){return A.fechaHoyCL?A.fechaHoyCL():new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function D(s){return new Date(s+'T12:00:00');}
function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function add(s,n){var d=D(s);d.setDate(d.getDate()+n);return ymd(d);}
function lunes(s){var d=D(s);d.setDate(d.getDate()-((d.getDay()+6)%7));return ymd(d);}
function norm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();}
function toca(c,s){var d=D(s),dow=d.getDay(),dia=d.getDate(),ult=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  if(c==='libre'||dow===0)return false;if(c==='lunes')return dow===1;if(c==='mes1')return dow===1&&dia<=7;if(c==='finmes')return dia>ult-3;return true;}
function tareasDe(p,s){var out=[];p.g.forEach(function(gr){var ts=gr[1].filter(function(t){return toca(t[4]||'dia',s);});if(ts.length)out.push([gr[0],ts]);});return out;}
function libresDe(p){var out=[];p.g.forEach(function(gr){gr[1].forEach(function(t){if(t[4]==='libre')out.push(t);});});return out;}
function hora(iso){try{return new Date(iso).toLocaleTimeString('es-CL',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit'});}catch(e){return '';}}
function tit(s){return String(s||'').toLowerCase().replace(/(^|\s)\S/g,function(m){return m.toUpperCase();});}

function Checklist(props){
  var toast=props.toast||function(){};var perfil=A.perfil||{};
  var yo=norm(perfil.nombre);var esLuis=!!perfil.esSuperAdmin;
  var miP=P.filter(function(p){return norm(p.u)===yo;})[0];
  var _f=useState(hoyCL()),fecha=_f[0],setFecha=_f[1];
  var _s=useState(miP?miP.u:'todos'),sel=_s[0],setSel=_s[1];
  var _d=useState({}),docs=_d[0],setDocs=_d[1];
  var _c=useState(true),cargando=_c[0],setCargando=_c[1];
  var _n=useState(''),nota=_n[0],setNota=_n[1];var _ng=useState(''),notaG=_ng[0],setNotaG=_ng[1];
  var _at=useState(null),atajos=_at[0],setAtajos=_at[1];
  useEffect(function(){db.from('configuracion').select('valor').eq('clave','checklist_atajos').maybeSingle().then(function(r){var v=r&&r.data&&r.data.valor;setAtajos(v&&typeof v==='object'&&!Array.isArray(v)?v:{});},function(){setAtajos({});});},[]);
  function atajoDe(t){var op=opcionesDe(t);if(atajos&&Object.prototype.hasOwnProperty.call(atajos,t[0])){var v=atajos[t[0]]||'';if(v===''||op.indexOf(v)>=0)return v;}return t[5]&&op.indexOf(t[5])>=0?t[5]:(op[0]||'');}
  function cambiarAtajo(t,v){var n=Object.assign({},atajos||{});n[t[0]]=v;setAtajos(n);
    db.from('configuracion').upsert({clave:'checklist_atajos',valor:n},{onConflict:'clave'}).then(function(r){if(r.error)toast('No se pudo guardar el atajo: '+r.error.message);else toast(v?'Atajo: '+nombreSec(v):'Atajo quitado');});}
  function irAtajo(dest){if(dest==='checklist'){setSel('todos');window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'});}else if(props.irA)props.irA(dest);}
  var _ir=useState([]),inicios=_ir[0],setInicios=_ir[1];var _iq=useState(''),iq=_iq[0],setIq=_iq[1];var _if=useState('todos'),ifil=_if[0],setIfil=_if[1];var _iz=useState(null),izoom=_iz[0],setIzoom=_iz[1];
  useEffect(function(){var vivo=true;function c(){db.rpc('inicios_ruta_dia',{p_fecha:fecha}).then(function(r){if(vivo&&r&&Array.isArray(r.data))setInicios(r.data);},function(){});}c();var t=setInterval(function(){if(document.visibilityState==='visible')c();},30000);return function(){vivo=false;clearInterval(t);};},[fecha]);
  // 19-12-2026: carga del día por cliente (Yohana carga en el sistema lo de cada cliente)
  var _cc=useState(null),cargaCli=_cc[0],setCargaCli=_cc[1];
  useEffect(function(){var vivo=true;setCargaCli(null);function c(){db.rpc('carga_clientes_dia',{p_fecha:fecha}).then(function(r){if(!vivo)return;if(r&&Array.isArray(r.data))setCargaCli(r.data);else setCargaCli([]);},function(){if(vivo)setCargaCli([]);});}c();var t=setInterval(function(){if(document.visibilityState==='visible')c();},60000);return function(){vivo=false;clearInterval(t);};},[fecha]);
  var notaRef=useRef(null);var editandoNota=useRef(false);
  var sem=lunes(fecha),fin=add(sem,6);
  function k(f,u){return f+'|'+norm(u);}
  function cargar(){return db.from('checklist_dia').select('*').gte('fecha',sem).lte('fecha',fin).then(function(r){setCargando(false);if(r.error){toast('No se pudo cargar el checklist: '+r.error.message);return;}
    var o={};(r.data||[]).forEach(function(x){o[k(x.fecha,x.persona)]=x;});setDocs(o);});}
  useEffect(function(){setCargando(true);cargar();var t=setInterval(function(){if(document.visibilityState==='visible')cargar();},30000);return function(){clearInterval(t);};},[sem]);
  function doc(f,u){return docs[k(f,u)]||{checks:{},nota:''};}
  function cuenta(f,p){var c=doc(f,p.u).checks||{},n=0,t=0;tareasDe(p,f).forEach(function(gr){gr[1].forEach(function(x){t++;if(c[x[0]])n++;});});return [n,t];}
  function puedeMarcar(p){return esLuis||norm(p.u)===yo;}
  useEffect(function(){if(sel==='todos')return;if(!editandoNota.current){setNota(doc(fecha,sel).nota||'');setNotaG('');}},[sel,fecha,docs]);
  function guardar(p,cambio){var actual=doc(fecha,p.u);var nuevo={fecha:fecha,persona:p.u,checks:cambio.checks!=null?cambio.checks:(actual.checks||{}),nota:cambio.nota!=null?cambio.nota:(actual.nota||''),updated_at:new Date().toISOString(),updated_by:perfil.nombre||''};
    setDocs(function(o){var c=Object.assign({},o);c[k(fecha,p.u)]=nuevo;return c;});
    return db.from('checklist_dia').upsert(nuevo,{onConflict:'fecha,persona'}).then(function(r){if(r.error){toast('No se pudo guardar: '+r.error.message);cargar();return false;}return true;});}
  function toggle(p,t){if(!puedeMarcar(p)){toast('Solo '+tit(p.u)+' puede marcar sus actividades');return;}
    var c=Object.assign({},doc(fecha,p.u).checks||{});if(c[t])delete c[t];else c[t]={at:new Date().toISOString(),por:perfil.nombre||''};guardar(p,{checks:c});}
  var tNota=useRef(null);
  function onNota(p,v){setNota(v);editandoNota.current=true;setNotaG('Guardando…');clearTimeout(tNota.current);
    tNota.current=setTimeout(function(){guardar(p,{nota:v}).then(function(ok){editandoNota.current=false;setNotaG(ok?'Guardado':'No se pudo guardar');});},800);}

  var d=D(fecha),hoy=hoyCL(),pasado=fecha<hoy;
  var tot=0,ok=0;P.forEach(function(p){var x=cuenta(fecha,p);ok+=x[0];tot+=x[1];});
  var btn=function(t,fn,on,extra){return h('button',{type:'button',onClick:fn,style:Object.assign({padding:'7px 12px',borderRadius:9,border:'1px solid '+(on?'#e8c766':'rgba(232,199,102,.35)'),background:on?'#e8c766':'rgba(255,255,255,.06)',color:on?'#1a1d13':K.txt,fontWeight:800,fontSize:13,cursor:'pointer',fontFamily:'inherit'},extra||{})},t);};
  var barra=function(n,t,alto){var pc=t?Math.round(n*100/t):0;return h('div',{style:{flex:1,height:alto||8,borderRadius:6,background:'rgba(255,255,255,.1)',overflow:'hidden'}},h('div',{style:{width:pc+'%',height:'100%',background:K.verde,transition:'width .25s'}}));};
  var av=function(p,on,tam){tam=tam||30;return h('div',{style:{width:tam,height:tam,borderRadius:'50%',display:'grid',placeItems:'center',flexShrink:0,fontWeight:900,fontSize:tam>36?15:11,background:on?'#e8c766':'rgba(232,199,102,.14)',color:on?'#1a1d13':K.oro}},p.ini);};

  // cabecera + semana
  var cab=h('div',{style:Object.assign({},K.caja,{padding:'16px 18px'})},
    h('div',{style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}},
      h('div',{style:{flex:'1 1 260px',minWidth:0}},
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:30,letterSpacing:1.4,lineHeight:1,color:'#fff'}},(fecha===hoy?'Hoy · ':'')+DIAS[d.getDay()]+' '+d.getDate()+' de '+MESES[d.getMonth()]),
        h('div',{style:{fontSize:13,color:K.sub,fontWeight:700,marginTop:4}},d.getDay()===0?'Domingo: no hay actividades programadas.':(props.solo?'Carga de cada cliente y salida de cada mensajero':ok+' de '+tot+' actividades marcadas'+(d.getDay()===1?' · hoy toca el cierre semanal':'')))),
      h('div',{style:{display:'flex',gap:6,alignItems:'center'}},btn('‹',function(){setFecha(add(fecha,-1));}),
        h('input',{type:'date',value:fecha,onChange:function(e){if(e.target.value)setFecha(e.target.value);},style:{padding:'6px 8px',borderRadius:9,border:'1px solid rgba(232,199,102,.35)',background:'rgba(255,255,255,.06)',color:K.txt,fontFamily:'inherit',fontWeight:700,colorScheme:'dark'}}),
        btn('›',function(){setFecha(add(fecha,1));}),btn('Hoy',function(){setFecha(hoy);},fecha===hoy))),
    h('div',{style:{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:6,marginTop:14}},[0,1,2,3,4,5,6].map(function(i){var s=add(sem,i),dd=D(s),a=0,b=0;P.forEach(function(p){var x=cuenta(s,p);a+=x[0];b+=x[1];});var on=s===fecha;
      return h('button',{key:s,type:'button',onClick:function(){setFecha(s);},style:{padding:'7px 4px 8px',borderRadius:12,cursor:'pointer',fontFamily:'inherit',textAlign:'center',color:K.txt,opacity:dd.getDay()===0?.5:1,
        border:'1px solid '+(on?'#e8c766':K.bd),background:on?'rgba(232,199,102,.16)':K.fila}},
        h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1.2,color:K.sub,textTransform:'uppercase'}},DIAS[dd.getDay()].slice(0,3)+(s===hoy?' · hoy':'')),
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,lineHeight:1.05}},dd.getDate()),
        props.solo?null:h('div',{style:{display:'flex',marginTop:4}},barra(a,b,4)));})),
    props.solo?null:h('div',{style:{display:'flex',gap:8,overflowX:'auto',marginTop:14,paddingBottom:2}},
      [{u:'todos',ini:'EQ',corto:'Todos'}].concat(P).map(function(p){var on=sel===p.u;var x=p.u==='todos'?[ok,tot]:cuenta(fecha,p);
        return h('button',{key:p.u,type:'button',onClick:function(){editandoNota.current=false;setSel(p.u);},style:{flex:'0 0 auto',display:'flex',alignItems:'center',gap:8,padding:'5px 12px 5px 5px',borderRadius:999,cursor:'pointer',fontFamily:'inherit',fontWeight:800,fontSize:13,
          border:'1px solid '+(on?'#e8c766':K.bd),background:on?'rgba(232,199,102,.16)':K.fila,color:K.txt}},av(p,on,28),p.corto,h('span',{style:{fontFamily:'JetBrains Mono, monospace',fontSize:11,color:K.sub}},x[0]+'/'+x[1]));})));

  var cuerpo;
  if(cargando)cuerpo=h('div',{style:Object.assign({},K.caja,{color:K.sub,fontWeight:700})},'Cargando…');
  else if(sel==='todos'){
    cuerpo=h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))',gap:10}},P.map(function(p){var x=cuenta(fecha,p),fal=x[1]-x[0];var dn=doc(fecha,p.u);
      return h('button',{key:p.u,type:'button',onClick:function(){setSel(p.u);},style:Object.assign({},K.caja,{padding:'14px 16px',textAlign:'left',cursor:'pointer',fontFamily:'inherit',display:'flex',flexDirection:'column',gap:8})},
        h('div',{style:{display:'flex',alignItems:'center',gap:10}},av(p,false,36),h('div',{style:{minWidth:0}},h('div',{style:{fontWeight:900,fontSize:15}},tit(p.u)),h('div',{style:{fontSize:12,color:K.sub}},p.car+(p.hor?' · '+p.hor:'')))),
        h('div',{style:{display:'flex',alignItems:'center',gap:10}},barra(x[0],x[1]),h('b',{style:{fontFamily:'JetBrains Mono, monospace',fontSize:12.5}},x[0]+'/'+x[1])),
        h('div',{style:{fontSize:12,fontWeight:700,color:pasado&&fal>0?K.ambar:K.sub}},x[1]===0?'Sin actividades este día':fal===0?'Todo marcado':fal+(fal===1?' pendiente':' pendientes')+(pasado?' (día pasado)':'')),
        dn.nota?h('div',{style:{fontSize:12,color:K.txt,background:'rgba(0,0,0,.22)',borderRadius:8,padding:'6px 9px'}},'Nota: '+dn.nota):null);}));
  }else{
    var p=P.filter(function(x){return x.u===sel;})[0]||P[0];var x=cuenta(fecha,p),c=doc(fecha,p.u).checks||{};var grs=tareasDe(p,fecha),libres=libresDe(p);var puede=puedeMarcar(p);
    cuerpo=h('div',{style:Object.assign({},K.caja,{padding:0,overflow:'hidden'})},
      h('div',{style:{display:'flex',alignItems:'center',gap:14,flexWrap:'wrap',padding:'14px 18px',borderBottom:'1px solid '+K.bd,background:'rgba(0,0,0,.18)'}},av(p,true,46),
        h('div',null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:28,letterSpacing:1.2,lineHeight:1,color:'#fff'}},tit(p.u)),h('div',{style:{fontSize:12.5,color:K.sub}},p.car+(p.hor?' · '+p.hor:''))),
        h('div',{style:{flex:'1 1 220px',display:'flex',alignItems:'center',gap:10,minWidth:0}},barra(x[0],x[1]),h('b',{style:{fontFamily:'JetBrains Mono, monospace',fontSize:13}},x[0]+'/'+x[1]))),
      !puede&&h('div',{style:{padding:'8px 18px',fontSize:12,color:K.ambar,fontWeight:800}},'Solo lectura: cada persona marca sus propias actividades.'),
      grs.length===0&&libres.length===0?h('div',{style:{padding:20,color:K.sub,fontWeight:700}},'No hay actividades programadas este día.'):null,
      grs.map(function(gr){return h('div',{key:gr[0],style:{padding:'4px 14px 8px'}},
        h('div',{style:{fontSize:11,fontWeight:900,letterSpacing:1.8,color:K.oro,textTransform:'uppercase',margin:'12px 4px 6px'}},gr[0]),
        gr[1].map(function(t){var hc=c[t[0]];var ext=t[4]&&t[4]!=='dia';
          return h('div',{key:t[0],role:'checkbox','aria-checked':!!hc,tabIndex:puede?0:-1,onClick:function(){toggle(p,t[0]);},onKeyDown:function(e){if(e.key===' '||e.key==='Enter'){e.preventDefault();toggle(p,t[0]);}},
            style:{display:'flex',gap:12,alignItems:'flex-start',padding:'10px 12px',borderRadius:12,marginBottom:4,cursor:puede?'pointer':'default',background:hc?K.filaOn:K.fila,border:'1px solid '+(ext?'rgba(242,180,90,.3)':'transparent')}},
            h('div',{style:{width:24,height:24,borderRadius:7,flexShrink:0,marginTop:1,display:'grid',placeItems:'center',border:'2px solid '+(hc?K.verde:'rgba(255,255,255,.35)'),background:hc?K.verde:'transparent',color:'#10140c',fontWeight:900,fontSize:15}},hc?'✓':''),
            h('div',{style:{flex:1,minWidth:0}},
              h('div',{style:{fontWeight:700,fontSize:14,color:hc?K.sub:K.txt}},t[1],t[4]==='lunes'?tag('lunes'):t[4]==='mes1'?tag('1ª semana'):t[4]==='finmes'?tag('fin de mes'):null),
              t[3]?h('div',{style:{fontSize:12.5,color:K.sub,marginTop:2}},t[3]):null,
              hc?h('div',{style:{fontSize:11.5,color:K.verde,fontWeight:800,marginTop:3}},'Marcado'+(hc.por&&norm(hc.por)!==norm(p.u)?' por '+tit(hc.por):'')+(hc.at?' · '+hora(hc.at):'')):null),
            (function(){var dest=atajoDe(t);
              if(esLuis&&opcionesDe(t).length)return h('div',{onClick:function(e){e.stopPropagation();},style:{display:'flex',gap:4,alignItems:'center',flexShrink:0}},
                h('select',{value:dest,title:'Atajo de esta tarea',onChange:function(e){cambiarAtajo(t,e.target.value);},style:{maxWidth:190,fontSize:11.5,fontWeight:700,padding:'4px 6px',borderRadius:7,border:'1px solid rgba(232,199,102,.4)',background:'rgba(0,0,0,.3)',color:K.oro,fontFamily:'inherit',colorScheme:'dark'}},
                  h('option',{value:''},'Sin atajo'),opcionesDe(t).map(function(id){return h('option',{key:id,value:id},nombreSec(id));})),
                dest?h('button',{type:'button',onClick:function(){irAtajo(dest);},title:'Ir a '+nombreSec(dest),style:{fontSize:12,fontWeight:900,color:'#1a1d13',background:K.oro,border:'none',borderRadius:7,padding:'4px 9px',cursor:'pointer'}},'Ir ›'):null);
              if(!dest)return null;
              return h('button',{type:'button',onClick:function(e){e.stopPropagation();irAtajo(dest);},title:'Ir a '+nombreSec(dest),style:{fontSize:11,fontWeight:800,color:'#1a1d13',background:K.oro,border:'none',borderRadius:6,padding:'4px 8px',whiteSpace:'nowrap',maxWidth:220,overflow:'hidden',textOverflow:'ellipsis',cursor:'pointer',fontFamily:'inherit',flexShrink:0}},'Ir a '+nombreSec(dest)+' ›');})());}));}),
      libres.length?h('div',{style:{padding:'4px 14px 8px'}},h('div',{style:{fontSize:11,fontWeight:900,letterSpacing:1.8,color:K.oro,textTransform:'uppercase',margin:'12px 4px 6px'}},'Sin fecha fija'),
        libres.map(function(t){return h('div',{key:t[0],style:{display:'flex',gap:12,padding:'8px 12px',borderRadius:12,background:K.fila,color:K.sub,fontSize:13.5}},h('div',{style:{flex:1}},t[1]),h('span',{style:{fontSize:11,fontWeight:800,color:K.oro}},t[2]));})):null,
      h('div',{style:{padding:'6px 18px 18px'}},
        h('label',{style:{display:'block',fontSize:11,fontWeight:900,letterSpacing:1.8,color:K.oro,textTransform:'uppercase',margin:'8px 0 6px'}},'Observación del día'),
        h('textarea',{ref:notaRef,value:nota,disabled:!puede,onChange:function(e){onNota(p,e.target.value);},placeholder:puede?'Qué quedó pendiente o pasó algo fuera de lo normal':'Sin observación',rows:3,
          style:{width:'100%',boxSizing:'border-box',resize:'vertical',padding:'9px 11px',borderRadius:10,border:'1px solid '+K.bd,background:'rgba(0,0,0,.25)',color:K.txt,fontFamily:'inherit',fontSize:13.5}}),
        h('div',{style:{fontSize:11.5,color:K.dim,marginTop:4,minHeight:16}},notaG)));
  }
  function tag(t){return h('span',{style:{marginLeft:8,fontSize:10,fontWeight:900,letterSpacing:1,textTransform:'uppercase',color:K.ambar,background:'rgba(242,180,90,.13)',borderRadius:5,padding:'2px 6px',verticalAlign:1}},t);}

  var flujo=h('div',{style:{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap',fontSize:12.5,color:'var(--text-soft)'}},h('b',{style:{color:'var(--text,#2b2e20)'}},'Incidencias:'),
    [['Reportan','Liz, Hiram, Fernando, Yohana'],['Pieza gestionada','Fernando / Yohana'],['Decide','Luis'],['Descuenta','Pago Semanal']].map(function(s,i){return h(React.Fragment,{key:s[0]},i?h('span',null,'›'):null,
      h('span',{style:{background:'#fff',border:'1px solid rgba(43,46,32,.15)',borderRadius:8,padding:'4px 9px',color:'#2b2e20',fontWeight:800}},s[0]+' ',h('span',{style:{fontWeight:500,color:'#6b6a58'}},s[1])));}));

  // 03-12-2026: inicios de ruta del día (pantallazo de Flex vs PGSO)
  // 10-12-2026: en tarjetas con miniatura ampliable del pantallazo (como Firmas en Vivo), buscador y filtro.
  var qI=String(iq||'').toUpperCase().trim();
  var listI=inicios.filter(function(x){if(qI&&String(x.mensajero||'').toUpperCase().indexOf(qI)<0)return false;if(ifil==='no')return !x.cuadra;if(ifil==='si')return !!x.cuadra;return true;});
  var nNo=inicios.filter(function(x){return !x.cuadra;}).length;
  var chipI=function(id,l){var on=ifil===id;return h('button',{key:id,type:'button',onClick:function(){setIfil(id);},style:{border:'1px solid '+(on?'#f7dd8c':'rgba(200,168,75,.4)'),background:on?'linear-gradient(180deg,#f7dd8c,#c9a443)':'rgba(255,255,255,.05)',color:on?'#1a1d13':K.txt,borderRadius:999,padding:'5px 11px',fontWeight:800,fontSize:11.5,cursor:'pointer',fontFamily:'inherit'}},l);};
  var tarjI=function(x){var ok=!!x.cuadra;var col=ok?K.verde:K.ambar;var dif=(x.flex_app==null?null:x.flex_app-(+x.flex_pgso||0));var img=x.captura_url&&/^https:\/\//.test(x.captura_url)?x.captura_url:null;
    var dato=function(l,v,c){return h('div',{style:{minWidth:0}},h('div',{style:{fontSize:9.5,fontWeight:800,letterSpacing:1.1,color:K.dim,textTransform:'uppercase'}},l),h('div',{style:{fontFamily:'JetBrains Mono, monospace',fontSize:17,fontWeight:700,color:c||K.txt,lineHeight:1.2}},v));};
    return h('div',{key:x.id,className:'ck-ini',style:{display:'flex',gap:12,alignItems:'stretch',padding:10,borderRadius:12,background:'rgba(255,255,255,.035)',border:'1px solid '+K.bd,borderLeft:'3px solid '+col}},
      h('div',{onClick:function(){if(img)setIzoom(x);},title:img?'Ver pantallazo':'',className:img?'ck-thumb':'',style:{flex:'0 0 58px',height:84,borderRadius:8,overflow:'hidden',background:'#0e100a',border:'1px solid '+K.bd,cursor:img?'zoom-in':'default',position:'relative'}},
        img?h('img',{src:img,alt:'Pantallazo de Flex',loading:'lazy',style:{width:'100%',height:'100%',objectFit:'cover',objectPosition:'top',filter:'grayscale(.85) brightness(.8)',transition:'filter .2s'}}):h('div',{style:{display:'grid',placeItems:'center',height:'100%',color:K.dim,fontSize:9.5,textAlign:'center'}},'Sin foto')),
      h('div',{style:{flex:1,minWidth:0,display:'flex',flexDirection:'column',justifyContent:'space-between'}},
        h('div',{style:{display:'flex',alignItems:'baseline',gap:8}},
          h('div',{style:{flex:1,minWidth:0,fontWeight:800,fontSize:13.5,color:K.txt,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},tit(x.mensajero)),
          h('span',{style:{fontSize:11,color:K.sub,fontWeight:700,whiteSpace:'nowrap'}},hora(x.at))),
        h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:6,marginTop:4}},dato('Flex',x.flex_app==null?'?':x.flex_app),dato('PGSO',x.flex_pgso),dato('Dif.',dif==null?'—':(dif>0?'+':'')+dif,dif?col:K.verde)),
        h('div',{style:{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap',marginTop:4,fontSize:10.5,fontWeight:700,color:K.dim}},
          h('span',{style:{color:col,fontWeight:800,letterSpacing:.5}},ok?'Cuadra':'No cuadra'),
          x.lectura==='escrita'?h('span',null,'· número escrito'):null,
          x.manuales?h('span',null,'· +'+x.manuales+' manual'+(x.manuales===1?'':'es')):null)));};
  var panelInicios=h('div',{style:Object.assign({},K.caja,{padding:'14px 16px'})},
    h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:12}},
      h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.2,color:'#fff'}},'Inicios de ruta'),
      h('div',{style:{fontSize:12,color:K.sub,fontWeight:700}},inicios.length+(inicios.length===1?' mensajero':' mensajeros')+' · '+nNo+' sin cuadrar'),
      h('input',{value:iq,onChange:function(e){setIq(e.target.value);},placeholder:'Buscar mensajero',style:{marginLeft:'auto',minWidth:200,padding:'7px 11px',borderRadius:10,border:'1px solid rgba(200,168,75,.4)',background:'rgba(0,0,0,.3)',color:K.txt,fontFamily:'inherit',fontSize:12.5,outline:'none'}}),
      chipI('todos','Todos · '+inicios.length),chipI('no','No cuadran · '+nNo),chipI('si','Cuadran · '+(inicios.length-nNo))),
    inicios.length===0?h('div',{style:{fontSize:13,color:K.sub}},'Ningún mensajero ha iniciado ruta este día.'):
    listI.length===0?h('div',{style:{fontSize:13,color:K.sub}},'Ningún inicio coincide con la búsqueda.'):
    h('style',null,'.ck-thumb:hover img{filter:none!important}.ck-ini{transition:background .15s}.ck-ini:hover{background:rgba(255,255,255,.06)!important}'),h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))',gap:10}},listI.map(tarjI)),
    izoom&&h('div',{onClick:function(){setIzoom(null);},style:{position:'fixed',inset:0,zIndex:100000,background:'rgba(8,9,6,.88)',display:'flex',alignItems:'center',justifyContent:'center',padding:20,cursor:'zoom-out'}},
      h('div',{onClick:function(e){e.stopPropagation();},style:{display:'flex',flexDirection:'column',alignItems:'center',gap:10,maxHeight:'100%'}},
        h('div',{style:{color:'#fff',fontWeight:900,fontSize:15}},tit(izoom.mensajero)+' · Flex '+(izoom.flex_app==null?'?':izoom.flex_app)+' / PGSO '+izoom.flex_pgso+' · '+hora(izoom.at)),
        h('img',{src:izoom.captura_url,alt:'Pantallazo de Flex',style:{maxWidth:'92vw',maxHeight:'82vh',borderRadius:12,boxShadow:'0 20px 60px rgba(0,0,0,.6)'}}),
        h('div',{style:{display:'flex',gap:8}},h('a',{href:izoom.captura_url,target:'_blank',rel:'noopener',style:{color:K.oro,fontWeight:800,fontSize:13}},'Abrir en otra pestaña'),
          h('button',{type:'button',onClick:function(){setIzoom(null);},style:{border:'1px solid rgba(255,255,255,.3)',background:'rgba(255,255,255,.1)',color:'#fff',borderRadius:8,padding:'4px 12px',fontWeight:800,cursor:'pointer'}},'Cerrar')))));
  var panelCarga=(function(){
    if(!props.solo&&sel!=='todos'&&norm(sel)!=='YOHANA VIVAS')return null;
    var dw=D(fecha).getDay();if(dw===0)return null;
    var lst=cargaCli||[];
    var cargados=lst.filter(function(x){return x.cargados>0;}).sort(function(a,b){return b.cargados-a.cargados;});
    var faltan=lst.filter(function(x){return x.cargados===0&&x.mismo_dia>0;});
    var noSuelen=lst.filter(function(x){return x.cargados===0&&!x.mismo_dia;});
    var total=cargados.reduce(function(a,x){return a+x.cargados;},0);
    var DIAS_PL=['domingos','lunes','martes','miércoles','jueves','viernes','sábados'];
    var fUlt=function(s){if(!s)return '';var d=D(s);return d.getDate()+'/'+(d.getMonth()+1);};
    var tarj=function(x,falta){return h('div',{key:x.cliente,style:{padding:'10px 12px',borderRadius:12,minWidth:0,
        background:falta?'rgba(255,77,77,.14)':'rgba(95,207,146,.10)',border:'1px solid '+(falta?'rgba(255,90,90,.55)':'rgba(95,207,146,.35)'),borderLeft:'4px solid '+(falta?'#ff5a5a':K.verde)}},
      h('div',{style:{fontWeight:800,fontSize:12.5,color:falta?'#ffb3b3':K.txt,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},tit(x.cliente)),
      falta?h('div',{style:{marginTop:4}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:20,letterSpacing:1,color:'#ff6b6b',lineHeight:1}},'Falta cargar'),
          h('div',{style:{fontSize:10.5,color:K.sub,marginTop:3}},x.ultima?'Última carga: '+fUlt(x.ultima):''))
        :h('div',{style:{display:'flex',alignItems:'baseline',gap:6,marginTop:2}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:30,lineHeight:1,color:K.verde}},x.cargados),
          h('div',{style:{fontSize:10.5,color:K.sub,fontWeight:700}},(x.cargados===1?'paquete':'paquetes')+(x.ultima_carga?' · '+hora(x.ultima_carga):''))));};
    return h('div',{style:Object.assign({},K.caja,{padding:'14px 16px'})},
      h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:12}},
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.2,color:'#fff'}},'Carga de clientes'),
        cargaCli===null?h('div',{style:{fontSize:12,color:K.sub,fontWeight:700}},'Cargando…'):
        h('div',{style:{fontSize:12,color:K.sub,fontWeight:700}},cargados.length+' cargados · '+total+' paquetes'),
        cargaCli!==null&&h('div',{style:{marginLeft:'auto',fontSize:12.5,fontWeight:900,padding:'4px 10px',borderRadius:8,background:faltan.length?'rgba(255,77,77,.18)':'rgba(95,207,146,.16)',color:faltan.length?'#ff6b6b':K.verde}},
          faltan.length?(faltan.length+(faltan.length===1?' cliente falta por cargar':' clientes faltan por cargar')):'Todos los clientes cargados')),
      cargaCli!==null&&h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(150px,1fr))',gap:8}},
        faltan.map(function(x){return tarj(x,true);}),cargados.map(function(x){return tarj(x,false);})),
      cargaCli!==null&&noSuelen.length?h('div',{style:{marginTop:10,fontSize:11.5,color:K.dim,fontWeight:700}},'No suelen cargar los '+DIAS_PL[dw]+': '+noSuelen.map(function(x){return tit(x.cliente);}).join(', ')):null,
      h('div',{style:{marginTop:8,fontSize:10.5,color:K.dim}},'Cuenta los paquetes con fecha de recepción de este día. En rojo, los clientes que suelen cargar este día de la semana y todavía no tienen nada cargado.'));
  })();
  return h('div',{style:{display:'flex',flexDirection:'column',gap:14}},cab,panelCarga,panelInicios,props.solo?null:cuerpo,props.solo?null:flujo);
}
window.Checklist=Checklist;
})();
