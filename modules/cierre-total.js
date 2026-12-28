// Cierre de Mes (11-12-2026): totalizador del mes con todo lo que entra y sale.
// Fuentes (todo se lee, nada se escribe salvo la fila del mes en cierre_mes):
//  - Cobro a clientes: 14-12-2026 MOTOR ÚNICO -- el mismo cálculo oficial de Cobros a Clientes (window.__app.cobrosOficialPeriodo,
//    generarReciboCobro en modo 'calculo': estado al cierre, cancelados de períodos ya pagados con IVA, check de retiros por
//    cliente, siniestros descontados). La rpc cierre_cobros queda solo como CONTROL: cuenta los envíos en el servidor para
//    comprobar que el cálculo no perdió ninguno.
//  - Lista de control del cierre (semáforo) y cierre con foto congelada (cierre_mes.snapshot).
//  - Siniestros descontados a clientes (descontado_cliente, fecha del siniestro en el mes).
//  - Cobro de retiros (retiros.cobro, fecha en el mes).
//  - Pago a mensajeros: semanas lunes-domingo que TERMINAN en el mes. Fuente por semana: resumen guardado por
//    el Archivo de Pago -> si no, lo publicado al marcar Pagado -> si no, cierres semanales antiguos. Editable.
//  - Pago a operadores: incidencias con multa (incidencias.comision_monto), gastos registrados (gastos_empresa), cartola (movimientos_banco).
//  - Gastos fijos y variables: lista del mes (se copia del mes anterior al abrir uno nuevo).
// Impuestos: IVA débito (clientes que pagan IVA) - crédito (gastos con factura) - remanente; PPM = tasa x ingresos
// netos afectos; retención de boletas de honorarios (manual o 15,25% del pago bruto).
(function(){
var A=window.__app||{};var db=A.db;var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useMemo=React.useMemo,useRef=React.useRef;
var ORO='#c8a84b',ORO2='#e8c766',OSC='#1c1f15',VERDE='#2e7d4f',ROJO='#b03030',TXT='#2b2e20',SUAVE='#7a7d6a',BD='rgba(200,168,75,.28)';
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function $$(n){var v=Math.round(+n||0);return (v<0?'-$':'$')+Math.abs(v).toLocaleString('es-CL');}
function pct(n){return (isFinite(n)?(n*100).toFixed(1):'0.0')+'%';}
function dmy(s){return s?String(s).slice(0,10).split('-').reverse().join('-'):'';}
function hoyCL(){return A.fechaHoyCL?A.fechaHoyCL():new Date().toISOString().slice(0,10);}
function addD(f,n){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function finMes(m){var y=+m.slice(0,4),mm=+m.slice(5,7);var d=new Date(y,mm,0);return m+'-'+String(d.getDate()).padStart(2,'0');}
// 28-12-2026 (Luis): pago a un proveedor que vuelve a la empresa por el mismo monto al mes siguiente. No es gasto ni ganancia del negocio: va aparte.
var CAT_RET='Pago con retorno';
function mesAnt(m){var y=+m.slice(0,4),mm=+m.slice(5,7)-1;if(mm<1){mm=12;y--;}return y+'-'+String(mm).padStart(2,'0');}
function mesSig(m){var y=+m.slice(0,4),mm=+m.slice(5,7)+1;if(mm>12){mm=1;y++;}return y+'-'+String(mm).padStart(2,'0');}
function nomMes(m){return MESES[+m.slice(5,7)-1]+' '+m.slice(0,4);}
function norm(s){return String(s||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();}
function num(v){var x=String(v==null?'':v).replace(/[^\d-]/g,'');return x===''||x==='-'?0:+x;}
function semanasDelMes(m){var ini=m+'-01',fin=finMes(m);var d=new Date(ini+'T12:00:00');var dow=(d.getDay()+6)%7;var lun=addD(ini,-dow);var out=[];
  for(var l=lun;l<=fin;l=addD(l,7)){var dom=addD(l,6);if(dom>=ini&&dom<=fin)out.push({desde:l,hasta:dom});}return out;}
function semanasSolapadas(m){var ini=m+'-01',fin=finMes(m);var d=new Date(ini+'T12:00:00');var dow=(d.getDay()+6)%7;var lun=addD(ini,-dow);var out=[];
  for(var l=lun;l<=fin;l=addD(l,7))out.push({desde:l,hasta:addD(l,6)});return out;}
function todo(q){var out=[];function pag(i){return q().range(i,i+999).then(function(r){if(r.error)throw r.error;out=out.concat(r.data||[]);return (r.data||[]).length===1000?pag(i+1000):out;});}return pag(0);}
function cargarMotor(){var f=A.cobrosOficialPeriodo||(window.__app&&window.__app.cobrosOficialPeriodo);if(f)return Promise.resolve(f);
  var ld=window.loadScriptOnce;if(!ld)return Promise.reject(new Error('sin cargador'));
  return ld('pagos-mensajeros','modules/pagos-mensajeros.js').then(function(){var g=window.__app&&window.__app.cobrosOficialPeriodo;if(!g)throw new Error('motor de cobro no disponible');return g;});}
function quienSoy(){try{return db.auth.getUser().then(function(r){var id=r&&r.data&&r.data.user&&r.data.user.id;if(!id)return '';return db.from('usuarios').select('nombre').eq('auth_id',id).maybeSingle().then(function(u){return (u.data&&u.data.nombre)||'';});}).catch(function(){return '';});}catch(e){return Promise.resolve('');}}
function realFijo(c,i){return ((c&&c.cub)||[]).find(function(q){return q.fila===i;})||null;}
function montoFijo(c,x,i){var q=realFijo(c,i);return (+x.monto||0)+(q?q.exc||0:0);}
function c_gEmpLen(D){return (D.gastos||[]).filter(function(x){return x.imputacion!=='socio'&&x.categoria!=='Adelanto a mensajero'&&x.categoria!=='Impuestos y SII'&&x.categoria!==CAT_RET;}).length;}
function cargarDoc(){if(window.__docPDF)return Promise.resolve(window.__docPDF);var ld=window.loadScriptOnce;return ld?ld('doc-pdf','modules/doc-pdf.js').then(function(){return window.__docPDF;}):Promise.reject(new Error('sin cargador'));}

var css='.ct-wrap{color:'+TXT+';font-family:"DM Sans",system-ui,-apple-system,"Segoe UI",sans-serif}.ct-card{background:#fffdf9;border:1px solid rgba(43,46,32,.07);border-radius:20px;box-shadow:0 1px 2px rgba(43,46,32,.04),0 14px 30px -24px rgba(43,46,32,.35);padding:18px 20px;margin-bottom:16px;min-width:0}'
 +'.ct-h{display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap}.ct-h b{font-size:17px;font-weight:800;letter-spacing:-.2px;color:'+TXT+'}.ct-h span{font-size:12.5px;color:'+SUAVE+'}'
 +'.ct-tab{width:100%;border-collapse:collapse;font-size:13.5px}.ct-tab th{font-size:11.5px;font-weight:700;color:'+SUAVE+';text-align:left;padding:9px 10px;border-bottom:1px solid rgba(43,46,32,.08);white-space:nowrap}'
 +'.ct-tab td{padding:10px 10px;border-bottom:1px solid rgba(43,46,32,.06);vertical-align:middle}.ct-tab td div{line-height:1.35}.ct-tab .r{text-align:right;font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap}'
 +'.ct-tab tr.t td{font-weight:800;border-top:none;border-bottom:none;background:#f4f1e8}.ct-tab tr.t td:first-child{border-radius:12px 0 0 12px}.ct-tab tr.t td:last-child{border-radius:0 12px 12px 0}.ct-scroll{overflow-x:auto}'
 +'.ct-in{border:1px solid rgba(43,46,32,.14);background:#fff;border-radius:10px;padding:7px 10px;font-family:inherit;font-size:13px;color:'+TXT+';min-width:0;width:100%;box-sizing:border-box;outline:none}.ct-in:focus{border-color:#c8a84b;box-shadow:0 0 0 3px rgba(200,168,75,.18)}.ct-in.n{text-align:right;font-variant-numeric:tabular-nums;max-width:140px}'
 +'.ct-btn{border:1px solid rgba(43,46,32,.12);background:#fff;color:'+TXT+';border-radius:999px;padding:8px 14px;font-weight:700;font-size:12.5px;cursor:pointer;font-family:inherit;white-space:nowrap;transition:background .15s}.ct-btn:hover{background:#f6f3ea}.ct-btn.g{background:#2b2e20;border-color:#2b2e20;color:#fff}.ct-btn.g:hover{background:#3a3e2c}.ct-btn:disabled{opacity:.5;cursor:default}'
 +'.ct-tag{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;padding:3px 10px;border-radius:999px;border:1px solid;white-space:nowrap;background:#fff}'
 +'.ct-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr));gap:16px}'
 +'.ct-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:10px}'
 +'.ct-k{border-radius:16px;padding:13px 15px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08)}.ct-k small{display:block;font-size:12px;font-weight:600;color:rgba(243,236,214,.7)}.ct-k b{display:block;font-size:24px;font-weight:800;line-height:1.25;letter-spacing:-.4px;font-variant-numeric:tabular-nums}.ct-k i{font-style:normal;font-size:11.5px;color:rgba(243,236,214,.6)}'
 +'.ct-pl td{padding:10px 10px}.ct-pl .sec td,.ct-tab .sec td{font-size:12px;font-weight:800;color:'+SUAVE+';padding-top:16px;border-bottom:none}'
 +'.ct-bar{height:10px;border-radius:6px;background:rgba(0,0,0,.06);overflow:hidden;display:flex}';

// 27-12-2026: los gastos de Mis gastos llenan solos el cuadro Gastos variables, con su información y respaldo.
var COL_G='id,fecha,sin_dia,monto,categoria,proveedor,rut_proveedor,n_documento,tipo_doc,imputacion,descripcion,origen,iva,medio,moneda,monto_original,tasa,comprobantes,movimiento_id,mensajero,semana_pago,texto_original';
var NOM_G={'Retiro del socio':'Adelanto','Sueldo Luis':'Sueldo','Ganancia Luis':'Ganancia','Otro cobro Luis':'Otro cobro','Insumos y materiales':'Materiales para paquetes','Local y bodega':'Arreglos y seguridad del local','Arreglos y seguridad':'Arreglos y seguridad del local','Muebles y equipos':'Muebles y equipos del local','Aseo':'Aseo del local','Alimentación':'Comida del equipo','Remuneraciones y previsión':'Viajes, bonos y ayudas al equipo','Software y suscripciones':'Sistema y aplicaciones','Mantención de vehículos':'Vehículos y bicicargo','Peajes y TAG':'Peajes, TAG y estacionamiento','Honorarios y asesorías':'Asesorías y trámites','Otro':'Sin clasificar'};
function nomG(c){return NOM_G[c]||c||'Sin clasificar';}
function titG(x){return x.descripcion||x.proveedor||nomG(x.categoria);}
function dolG(x){return x.moneda&&x.moneda!=='CLP'&&+x.monto_original?x.moneda+' '+(+x.monto_original).toLocaleString('es-CL')+(+x.tasa?' a $'+(+x.tasa).toLocaleString('es-CL'):''):'';}
var MED_G={transferencia:'Transferencia',debito:'Débito',credito:'Crédito',efectivo:'Efectivo',binance:'Binance',zelle:'Zelle',paypal:'PayPal',remesa:'Remesa'};
function medG(m){return m?(MED_G[m]||m.charAt(0).toUpperCase()+m.slice(1)):'';}
function infoG(x){return [x.sin_dia?'sin día exacto':dmy(x.fecha),medG(x.medio),x.proveedor&&titG(x).toLowerCase().indexOf(x.proveedor.toLowerCase())<0?x.proveedor:'',x.n_documento?'N° '+x.n_documento:'',dolG(x)].filter(Boolean).join(' · ');}
function respG(x){var a=[];var n=(x.comprobantes||[]).length;if(n)a.push(x.tipo_doc==='factura'?'Factura':n>1?n+' fotos':'Foto');if(x.origen==='correo'&&x.proveedor!=='Anthropic')a.push('Correo');if(x.movimiento_id)a.push('Banco');return a;}
function FichaGasto(p){var x=p.x;var _u=useState({}),urls=_u[0],setU=_u[1];var _e=useState(null),ex=_e[0],setE=_e[1];var _b=useState(false),busy=_b[0],setB=_b[1];var fotos=x.comprobantes||[];
  useEffect(function(){var v=true;fotos.forEach(function(q){db.storage.from('gastos-empresa').createSignedUrl(q,3600).then(function(r){if(v)setU(function(o){var n=Object.assign({},o);n[q]=r.data?r.data.signedUrl:'x';return n;});});});return function(){v=false;};},[fotos.join('|')]);
  useEffect(function(){var v=true;Promise.all([db.from('gastos_correo').select('fecha,asunto,remitente,texto,enlace').eq('gasto_id',x.id).limit(1),x.movimiento_id?db.from('movimientos_banco').select('fecha,monto,descripcion').eq('id',x.movimiento_id).limit(1):Promise.resolve({data:[]})]).then(function(r){if(v)setE({c:(r[0].data||[])[0]||null,b:(r[1].data||[])[0]||null});},function(){if(v)setE({});});return function(){v=false;};},[x.id]);
  function subir(files){var fs=[].slice.call(files||[]).filter(function(f){return f&&/^image\/|pdf$/.test(f.type);});if(!fs.length||busy)return;setB(true);
    Promise.all(fs.map(function(f){var ext=f.type==='application/pdf'?'pdf':(f.name&&f.name.split('.').pop())||'png';var q='cierre-variables/'+p.mes+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,7)+'.'+ext;return db.storage.from('gastos-empresa').upload(q,f,{contentType:f.type,upsert:false}).then(function(r){if(r.error)throw r.error;return q;});}))
    .then(function(qs){var nv=fotos.concat(qs);return db.from('gastos_empresa').update({comprobantes:nv,updated_at:new Date().toISOString()}).eq('id',x.id).select('id').then(function(r){if(r.error)throw r.error;if(!(r.data||[]).length)throw new Error('sin permiso');setB(false);p.onCambio(x.id,{comprobantes:nv});p.toast('Respaldo guardado');});}).catch(function(e){setB(false);p.toast('No se pudo guardar: '+(e.message||e));});}
  var fl=function(a,b){return b?h('div',{key:a,style:{display:'flex',justifyContent:'space-between',gap:14,padding:'7px 0',borderBottom:'1px solid rgba(43,46,32,.07)'}},h('span',{style:{color:SUAVE,flex:'none'}},a),h('b',{style:{textAlign:'right',overflowWrap:'anywhere'}},b)):null;};
  var caja=function(t,k){return h('div',{style:{background:'#f6f1e2',borderRadius:12,padding:'10px 12px',marginTop:8,lineHeight:1.45}},h('b',null,t),k);};
  var hay=fotos.length||(ex&&(ex.c||ex.b));
  return h('div',{onClick:p.onClose,style:{position:'fixed',inset:0,background:'rgba(20,22,15,.55)',zIndex:9999,display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'4vh 12px',overflowY:'auto'}},h('div',{role:'dialog','aria-label':'Detalle del gasto',onClick:function(e){e.stopPropagation();},style:{background:'#fffdf9',color:TXT,borderRadius:18,padding:18,width:'100%',maxWidth:480,boxSizing:'border-box',fontSize:13.5}},
    h('div',{style:{display:'flex',alignItems:'flex-start',gap:10,marginBottom:8}},h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:800,fontSize:17,overflowWrap:'anywhere'}},titG(x)),h('div',{style:{fontWeight:800,fontSize:22}},$$(x.monto))),h('button',{type:'button',className:'ct-btn',onClick:p.onClose},'Cerrar')),
    fl('Tipo',nomG(x.categoria)),fl('Fecha',x.sin_dia?'Sin día exacto':dmy(x.fecha)),fl('Medio',medG(x.medio)),fl('Proveedor',x.proveedor),fl('RUT',x.rut_proveedor),fl('N° de documento',x.n_documento),fl('Factura',x.tipo_doc==='factura'?'Sí'+(x.iva!=null?' · IVA '+$$(x.iva):''):'No'),fl('En dólares',dolG(x)),fl('Mensajero',x.mensajero),fl('Se descuenta en la semana del',x.semana_pago?dmy(x.semana_pago):''),fl('Anotado desde',{chat:'Chat de Mis gastos',notas:'Tus notas',correo:'Correo o cartola, solo',cartola:'Cartola del banco'}[x.origen]||'Mis gastos'),fl('Como lo escribiste',x.texto_original),
    h('div',{style:{fontWeight:800,fontSize:14.5,margin:'14px 0 4px'}},'Respaldo'),
    fotos.map(function(q){var u=urls[q];return h('div',{key:q,style:{marginTop:8}},!u?h('div',{style:{color:SUAVE}},'Abriendo…'):u==='x'?h('div',{style:{color:ROJO}},'No se pudo abrir este archivo.'):/\.pdf$/i.test(q)?h('a',{className:'ct-btn',href:u,target:'_blank',rel:'noopener',style:{display:'inline-block',textDecoration:'none'}},'Abrir PDF'):h('a',{href:u,target:'_blank',rel:'noopener'},h('img',{src:u,alt:'Respaldo de '+titG(x),style:{display:'block',maxWidth:'100%',maxHeight:460,margin:'0 auto',borderRadius:12,border:'1px solid rgba(43,46,32,.1)'}})));}),
    ex&&ex.c&&ex.c.remitente?caja('Comprobante del correo',h(React.Fragment,null,h('div',{style:{fontSize:12,color:SUAVE}},dmy(ex.c.fecha)+' · '+(ex.c.asunto||'')+' · '+ex.c.remitente),h('div',{style:{whiteSpace:'pre-line',overflowWrap:'anywhere',marginTop:4}},ex.c.texto),/^https:\/\/mail\.google\.com\//.test(ex.c.enlace||'')?h('a',{href:ex.c.enlace,target:'_blank',rel:'noopener',style:{display:'inline-block',padding:'6px 0 0',fontWeight:700,color:'#7a5c12'}},'Abrir el correo original'):null)):null,
    ex&&ex.b?caja('Movimiento del banco',h('div',{style:{overflowWrap:'anywhere'}},dmy(ex.b.fecha)+' · '+(ex.b.descripcion||'')+' · '+$$(ex.b.monto))):null,
    !ex?h('div',{style:{color:SUAVE}},'Buscando respaldo…'):!hay?h('div',{style:{color:ROJO,fontWeight:700}},'Todavía no tiene respaldo.'):null,
    h('label',{className:'ct-btn',style:{display:'inline-block',marginTop:12,cursor:'pointer',opacity:busy?.5:1}},busy?'Guardando…':'Subir respaldo',h('input',{type:'file',accept:'image/*,application/pdf',multiple:true,disabled:busy,style:{display:'none'},onChange:function(e){subir(e.target.files);e.target.value='';}})),
    h('div',{style:{fontSize:11.5,color:SUAVE,marginTop:10}},'Para cambiar el monto, el tipo o el mes, edítalo en Mis gastos. Aquí se actualiza solo.')));}
function Fuente(p){var c={archivo:['Archivo de Pago','#1f8f86'],publicado:['Publicado','#5b6ee1'],excel:['Tu Excel de pago','#2f7d32'],antiguo:['Cierre semanal antiguo','#a15c00'],manual:['Manual','#b03030'],ninguna:['Sin datos','#9aa5b1']}[p.f]||['?','#999'];
  return h('span',{className:'ct-tag',style:{color:c[1],borderColor:c[1]+'66',background:c[1]+'12'}},c[0]);}

function CierreTotal(p){
  var toast=p.toast||function(){};
  var _m=useState(function(){try{return localStorage.getItem('cierre_total_mes')||hoyCL().slice(0,7);}catch(e){return hoyCL().slice(0,7);}}),mes=_m[0],setMes=_m[1];
  var _d=useState(null),D=_d[0],setD=_d[1];var _c=useState(false),cargando=_c[0],setCargando=_c[1];var _r=useState(0),rec=_r[0],setRec=_r[1];
  var _f=useState(null),F=_f[0],setF=_f[1];var _g=useState(''),guard=_g[0],setGuard=_g[1];var tG=useRef(null),listo=useRef(false),forzarRef=useRef(false);
  var _v=useState({cli:false,sem:true,fij:true,var:true,chk:true}),abre=_v[0],setAbre=_v[1];
  var _pg=useState(''),prog=_pg[0],setProg=_pg[1];var _cz=useState(false),panelCierre=_cz[0],setPanelCierre=_cz[1];var _mo=useState(''),motivo=_mo[0],setMotivo=_mo[1];
  var _ql=useState(''),yo=_ql[0],setYo=_ql[1];useEffect(function(){quienSoy().then(setYo);},[]);
  // 20-12-2026: gastos que el supervisor de correos registra solo (Anthropic, etc.)
  var _gc=useState([]),gc=_gc[0],setGc=_gc[1];var _gr=useState(0),gcRec=_gr[0],setGcRec=_gr[1];
  useEffect(function(){var vivo=true;db.from('gastos_variables_correo').select('*').eq('mes',mes).order('fecha').then(function(r){if(vivo)setGc((r&&r.data)||[]);});return function(){vivo=false;};},[mes,gcRec]);
  function gcCambiar(id,obj){setGc(function(a){return a.map(function(x){return x.id===id?Object.assign({},x,obj):x;});});db.from('gastos_variables_correo').update(obj).eq('id',id).then(function(r){if(r.error)alert(r.error.message);});}
  useEffect(function(){try{localStorage.setItem('cierre_total_mes',mes);}catch(e){}},[mes]);
  var desde=mes+'-01',hasta=finMes(mes),sems=semanasDelMes(mes),semsSol=semanasSolapadas(mes);

  // fila editable del mes
  useEffect(function(){var vivo=true;listo.current=false;setF(null);
    db.from('cierre_mes').select('*').eq('mes',mes).maybeSingle().then(function(r){if(!vivo)return;
      if(r.data){setF(r.data);setTimeout(function(){listo.current=true;},0);return;}
      // mes nuevo: copia gastos fijos del último mes guardado (o del cierre antiguo)
      // julio y agosto 2026 tienen su propia lista en el cierre antiguo: esa manda sobre la de otro mes
      var viejos=function(d){return ((d||{}).gastosFijos||[]).filter(function(x){return x&&x.concepto;}).map(function(x,i){return {id:i+1,concepto:x.concepto,monto:+x.monto||0,factura:false};});};
      return db.from('cierres_mensuales').select('data').eq('mes',nomMes(mes)).maybeSingle().then(function(v){var pf=viejos((v.data||{}).data);if(pf.length)return {fijos:pf,cfg:{}};
      return db.from('cierre_mes').select('fijos,cfg').lt('mes',mes).order('mes',{ascending:false}).limit(1).then(function(q){
        var prev=(q.data||[])[0];if(prev){return {fijos:prev.fijos||[],cfg:Object.assign({ppm:(prev.cfg||{}).ppm,factor_hon:(prev.cfg||{}).factor_hon},(prev.cfg||{}).sinPaquete?{sinPaquete:prev.cfg.sinPaquete}:{})};}
        return db.from('cierres_mensuales').select('data').order('updated_at',{ascending:false}).limit(1).then(function(o){var gf=(((o.data||[])[0]||{}).data||{}).gastosFijos||[];
          return {fijos:viejos({gastosFijos:gf}),cfg:{}};});
      });}).then(function(base){if(!vivo)return;setF({mes:mes,fijos:base.fijos,variables:[],cfg:Object.assign({ppm:0.25},base.cfg||{}),notas:'',cerrado:false,_nuevo:true});setTimeout(function(){listo.current=true;},0);});
    });return function(){vivo=false;};},[mes]);
  function cambiar(fn){setF(function(o){var n=JSON.parse(JSON.stringify(o||{}));fn(n);delete n._nuevo;
    if(listo.current){clearTimeout(tG.current);setGuard('Guardando…');tG.current=setTimeout(function(){
      db.from('cierre_mes').upsert({mes:mes,fijos:n.fijos||[],variables:n.variables||[],cfg:n.cfg||{},notas:n.notas||'',cerrado:!!n.cerrado,cerrado_at:n.cerrado_at||null,cerrado_por:n.cerrado_por||null,snapshot:n.snapshot||null,updated_at:new Date().toISOString()},{onConflict:'mes'}).then(function(r){setGuard(r.error?'No se guardó: '+r.error.message:'Guardado');});},700);}
    return n;});}

  // Lo que llega a Mis gastos mientras el Cierre está abierto entra solo, sin recalcular todo el mes.
  var _fg=useState(null),fichaG=_fg[0],setFichaG=_fg[1];var _ga=useState({}),gAb=_ga[0],setGAb=_ga[1];var _um=useState(null),ultMes=_um[0],setUltMes=_um[1];
  useEffect(function(){setFichaG(null);var iv=(window.__app||{}).intervaloVisible;if(!iv)return;var vivo=true;var fin=iv(function(){db.from('gastos_empresa').select(COL_G).eq('mes_cuenta',mes).then(function(r){if(!vivo||r.error||!r.data)return;setD(function(d){return !d||d.mesG!==mes||JSON.stringify(d.gastos)===JSON.stringify(r.data)?d:Object.assign({},d,{gastos:r.data});});},function(){});},60000,['gastos_empresa'],3000);return function(){vivo=false;if(typeof fin==='function')fin();};},[mes]);
  useEffect(function(){setUltMes(null);if(!D||D.mesG!==mes||D.gastos.length)return;var vivo=true;db.from('gastos_empresa').select('mes_cuenta').order('mes_cuenta',{ascending:false}).limit(1).then(function(r){if(vivo)setUltMes(((r.data||[])[0]||{}).mes_cuenta||null);},function(){});return function(){vivo=false;};},[D,mes]);
  // datos del mes
  useEffect(function(){var vivo=true;setCargando(true);
    var lunes=sems.concat(semsSol).map(function(s){return s.desde;}).filter(function(x,i,a){return a.indexOf(x)===i;});
    var ini0=semsSol.length?semsSol[0].desde:desde,fin0=semsSol.length?semsSol[semsSol.length-1].hasta:hasta;
    Promise.all([
      db.rpc('cierre_cobros',{p_desde:desde,p_hasta:hasta}),
      todo(function(){return db.from('siniestros').select('codigo,cliente,descontado_cliente,descontado_cliente_valor,fecha_siniestro,descartado').gte('fecha_siniestro',desde).lte('fecha_siniestro',hasta).eq('descontado_cliente',true);}),
      todo(function(){return db.from('retiros').select('cliente,cobro,pago_mensajero,fecha,mensajero').gte('fecha',desde).lte('fecha',hasta);}),
      lunes.length?db.from('archivo_pago_semana').select('semana,resumen,datos').in('semana',lunes):Promise.resolve({data:[]}),
      lunes.length?db.from('pagos_publicados').select('semana,total,pagado').in('semana',lunes):Promise.resolve({data:[]}),
      lunes.length?db.from('cierres_semanales').select('fecha_inicio,total_pagado,pago_bruto,extra,consumo,adelanto,envios').in('fecha_inicio',lunes):Promise.resolve({data:[]}),
      db.from('soporte_firmas_pagos').select('operador,desde,hasta,firmas,monto_firmas,sueldo,total').gte('hasta',desde).lte('hasta',hasta),
      db.from('gastos_empresa').select(COL_G).eq('mes_cuenta',mes),
      todo(function(){return db.from('movimientos_banco').select('fecha,monto,tipo,cliente_nombre,mensajero_nombre,asignado_semana,conciliado').gte('fecha',desde).lte('fecha',hasta);}),
      db.from('cobros_cliente_estado').select('cliente,desde,hasta,pagado,total_pagado,pagado_at,pagado_por').gte('desde',desde).lte('hasta',hasta),
      lunes.length?db.from('ruleta_giros').select('mensajero,semana,monto,entregado,pago_semana,premio_nombre').in('semana',lunes).gt('monto',0):Promise.resolve({data:[]}),
      db.from('incidencias').select('mensajero,fecha,estado,monto,descontado,comision_operador,comision_monto').gte('fecha',desde).lte('fecha',hasta),
      db.from('siniestros').select('codigo,cliente,mensajero,confirmado,descartado,fecha_siniestro,descontado_cliente,descontado_cliente_valor,descontado_mensajero,descontado_mensajero_valor,resolucion').gte('fecha_siniestro',desde).lte('fecha_siniestro',hasta),
      db.from('conciliacion_meses').select('estado').eq('mes',mes).maybeSingle(),
      db.from('movimientos_banco').select('fecha,monto,cliente_nombre').eq('tipo','abono').not('cliente_nombre','is',null).gte('fecha',desde).lte('fecha',finMes(mesSig(mes))),
      db.rpc('cierre_entregas_por_dia',{p_desde:ini0,p_hasta:fin0}),
      lunes.length?db.from('incidencias').select('id,comision_monto,descontado_semana').eq('estado','multa').eq('descontado',true).not('comision_operador','is',null).in('descontado_semana',sems.map(function(x){return x.desde;})):Promise.resolve({data:[]}),
      db.from('cierre_mes').select('mes,cfg,snapshot').lt('mes',mes).order('mes',{ascending:false}).limit(4),
      // 27-12-2026: semanas pagadas con el Excel de pago (se cargan en Conciliación bancaria). Es lo que de verdad se pagó, así que manda.
      lunes.length?todo(function(){return db.from('pagos_excel_semana').select('semana_inicio,mensajero,envios,total_semana,descuento,extra,consumo,total_pagar,iva_extra').in('semana_inicio',lunes).order('id');}):Promise.resolve([]),
      db.from('gastos_empresa').select('monto,proveedor').eq('mes_cuenta',mesAnt(mes)).eq('categoria',CAT_RET)
    ]).then(function(r){if(!vivo)return;
      if(r[0].error)throw r[0].error;
      var base={cobros:r[0].data||[],sinCli:r[1]||[],retiros:r[2]||[],arch:r[3].data||[],pub:r[4].data||[],ant:r[5].data||[],oper:r[6].data||[],gastos:r[7].data||[],mesG:mes,banco:r[8]||[],
        estCob:r[9].data||[],ruleta:r[10].data||[],incid:r[11].data||[],sinAll:r[12].data||[],conc:(r[13]&&r[13].data)||null,abonosCli:r[14].data||[],
        epd:(function(){var m={};((r[15]&&r[15].data)||[]).forEach(function(x){m[x.fecha]=+x.entregas||0;});return m;})(),previos:(r[17]&&r[17].data)||[],incidDesc:(r[16]&&r[16].data)||[],xls:r[18]||[],retAnt:(r[19]&&r[19].data)||[]};
      setProg('Calculando cobro a clientes…');
      return cargarMotor().then(function(motor){
        var cl=p.clientes||[];
        return motor(desde,hasta,cl,{forzar:forzarRef.current,onProg:function(a,b){if(vivo&&b)setProg('Calculando cobro a clientes '+a+' de '+b);}}).then(function(of){
          // períodos pagados que no son el mes completo (quincenas, semanas): se recalculan para ver si el cobro cambió después de pagado
          var rangos={};base.estCob.forEach(function(e){if(e.pagado&&!(e.desde===desde&&e.hasta===hasta))rangos[e.desde+'|'+e.hasta]=1;});
          var ks=Object.keys(rangos),sub={};
          return ks.reduce(function(pr,k){return pr.then(function(){var a=k.split('|');return motor(a[0],a[1],cl,{}).then(function(x){sub[k]=x;},function(){sub[k]=null;});});},Promise.resolve()).then(function(){
            forzarRef.current=false;if(!vivo)return;base.of=of;base.sub=sub;setD(base);setProg('');setCargando(false);});
        });
      });
    }).catch(function(e){if(vivo){setCargando(false);setProg('');toast('No se pudo cargar el cierre: '+(e.message||e));}});
    return function(){vivo=false;};},[mes,rec]);

  var Clive=useMemo(function(){if(!D||!F||!D.of||D.mesG!==mes||F.mes!==mes)return null;var cfg=F.cfg||{};
    // clientes: MOTOR ÚNICO (el mismo cálculo de Cobros a Clientes)
    var cls=p.clientes||[];var fichaDe=function(n){var k=norm(n);return cls.find(function(c){return norm(c.nombre)===k;})||null;};
    var rpcRec={};D.cobros.forEach(function(x){rpcRec[x.cliente]=+x.recibidos||0;});
    var OF=D.of.porCliente||{};
    var abCli={};D.abonosCli.forEach(function(a){var k=norm(a.cliente_nombre);abCli[k]=(abCli[k]||0)+(+a.monto||0);});
    var cli=Object.keys(OF).map(function(n){var o=OF[n]||{};var cd=fichaDe(n)||{};var pi=!!(cd.pagaIVA!=null?cd.pagaIVA:cd.paga_iva);
      var pag=D.estCob.filter(function(e){return e.cliente===n&&e.pagado;});var pagado=pag.reduce(function(a,e){return a+(+e.total_pagado||0);},0);
      if(o.error)return {c:n,error:true,rec:(D.of.recibidos||{})[n]||0,rpcRec:rpcRec[n],ent:0,fact:0,nf:0,neto:0,iva:0,aj:0,ajN:0,ajI:0,man:0,sin:0,ret:0,retOff:0,total:0,pagaIva:pi,pagado:pagado,pag:pag,sinTarifa:0,servicios:[],banco:abCli[norm(n)]||0};
      var aj=Math.round(+o.ajusteAutoMonto||0),ajN=pi?Math.round(aj/1.19):aj;
      return {c:n,rec:+o.envios||0,rpcRec:rpcRec[n],ent:+o.entregados||0,fact:+o.facturables||0,nf:+o.noFacturables||0,neto:Math.round(+o.totalNeto||0),iva:Math.round(+o.iva||0),aj:aj,ajN:ajN,ajI:aj-ajN,man:Math.round(+o.ajusteManual||0),
        sin:Math.round(+o.totalSiniestro||0),ret:Math.round(+o.totalCobroRetiros||0),retOff:(+o.retirosPeriodo||0)&&!(+o.totalCobroRetiros)?Math.round(+o.retirosPeriodo):0,total:Math.round(+o.totalAPagar||0),pagaIva:pi,
        pagado:pagado,pag:pag,sinTarifa:+o.sinTarifa||0,servicios:o.servicios||[],banco:abCli[norm(n)]||0};});
    var enOf={};cli.forEach(function(x){enOf[norm(x.c)]=1;});
    // 27-12-2026 (Luis): meses de antes del sistema completo: el cobro real es el de los recibos que él envió, no el recálculo
    var REC=cfg.recibos&&(cfg.recibos.items||[]).length&&!cfg.recibos.off?cfg.recibos.items:null;
    if(REC)cli=REC.map(function(q){var s0=cli.find(function(x){return norm(x.c)===norm(q.c);})||{};var n=+q.neto||0,iv=+q.iva||0,t=n+iv+(+q.ret||0)-(+q.sin||0);
      return {c:q.c,rec:s0.rec||0,ent:s0.ent||0,fact:s0.fact||0,nf:s0.nf||0,neto:n,iva:iv,aj:0,ajN:0,ajI:0,man:0,sin:+q.sin||0,ret:+q.ret||0,retOff:0,total:t,pagaIva:iv>0,pagado:q.pag?t:0,pag:[],sinTarifa:0,servicios:[{tipo:'recibo',cant:s0.fact||0,monto:n}],banco:s0.banco||0};});
    // retiros y siniestros de clientes sin envíos en el mes (no pasan por el cálculo por cliente)
    var retExtra=0,retPago=0,sinExtra=0;D.retiros.forEach(function(x){retPago+=+x.pago_mensajero||0;if(REC||enOf[norm(x.cliente)])return;var cd=fichaDe(x.cliente);if(cd&&(cd.cobra_retiros===false||cd.cobraRetiros===false))return;retExtra+=+x.cobro||0;});
    cli.sort(function(a,b){return b.total-a.total;});
    var Sm=function(k){return cli.reduce(function(a,x){return a+(+x[k]||0);},0);};
    // 28-12-2026: el nombre del cliente en Siniestros puede venir escrito distinto (SUPERXIYU / SUPER XIYU) y se restaba dos veces. Se compara el total del mes contra lo ya descontado por cliente.
    if(!REC)sinExtra=Math.max(0,Math.round(D.sinCli.reduce(function(a,x){return a+(x.descartado?0:+x.descontado_cliente_valor||0);},0)-Sm('sin')));
    var netoCli=Sm('neto'),ajCli=Sm('ajN')+Sm('man'),ivaDeb=Sm('iva')+Sm('ajI'),sinCli=Sm('sin')+sinExtra,retCobro=Sm('ret')+retExtra,totalCli=Sm('total')+retExtra-sinExtra,pagadoCli=Sm('pagado');
    // semanas
    var ov=cfg.semOverride||{};
    var filaSem=function(s){var ar=(D.arch.find(function(x){return x.semana===s.desde;})||{}).resumen;var pub=D.pub.filter(function(x){return x.semana===s.desde;});var an=D.ant.filter(function(x){return x.fecha_inicio===s.desde;});
      var arF=D.arch.find(function(x){return x.semana===s.desde;})||{};var cg=D.banco.filter(function(x){return x.tipo==='cargo'&&x.asignado_semana===s.desde;}).reduce(function(a,x){return a+(+x.monto||0);},0);
      var o={desde:s.desde,hasta:s.hasta,fuente:'ninguna',entregas:0,semana:0,extra:0,consumo:0,siniestros:0,multas:0,descuento:0,total:0,ex:null,mens:0,pagados:0,cerrada:!!(arF.datos&&arF.datos.cerrada),banco:cg};
      // quien tiene sueldo fijo en el mes no se cuenta además por paquete (cfg.sinPaquete)
      var xl=(D.xls||[]).filter(function(x){return x.semana_inicio===s.desde&&!(cfg.sinPaquete||[]).some(function(q){return norm(q.m)===norm(x.mensajero)&&s.desde>=(q.desde||'');});});
      if(xl.length){var gx=function(k){return xl.reduce(function(a,x){return a+(+x[k]||0);},0);};Object.assign(o,{fuente:'excel',entregas:gx('envios'),semana:gx('total_semana'),extra:gx('extra')-gx('iva_extra'),ivaExtra:gx('iva_extra'),descuento:gx('descuento'),total:gx('total_pagar'),mens:xl.length,pagados:xl.length,cerrada:true});}
      else if(ar&&ar.tot){var t=Object.assign({},ar.tot);var fsp=(ar.filas||[]).filter(function(x){return (cfg.sinPaquete||[]).some(function(q){return norm(q.m)===norm(x.m)&&s.desde>=(q.desde||'');});});
        fsp.forEach(function(x){['n','semana','extra','consumo','siniestros','multas','descuento','total','rendir'].forEach(function(k){if(t[k]!=null)t[k]=(+t[k]||0)-(+x[k]||0);});});Object.assign(o,{fuente:'archivo',entregas:t.n||0,semana:t.semana||0,extra:t.extra||0,consumo:t.consumo||0,siniestros:t.siniestros||0,multas:t.multas||0,rendir:t.rendir||0,descuento:t.descuento||0,total:t.total||0,ex:ar.extras||null,mens:(ar.mensajeros||0)-fsp.length,pagados:ar.pagados||0});}
      else if(pub.length){var tp=pub.reduce(function(a,x){return a+(+x.total||0);},0);Object.assign(o,{fuente:'publicado',total:tp,semana:tp,mens:pub.length,pagados:pub.filter(function(x){return x.pagado;}).length});}
      else if(an.length){var g=function(k){return an.reduce(function(a,x){return a+(+x[k]||0);},0);};Object.assign(o,{fuente:'antiguo',entregas:g('envios'),semana:g('pago_bruto'),extra:g('extra'),consumo:g('consumo'),descuento:g('adelanto'),total:g('total_pagado'),mens:an.length});}
      if(ov[s.desde]!=null&&ov[s.desde]!==''){var m=+ov[s.desde];o.fuente='manual';o.total=m;if(!o.semana)o.semana=m;}
      return o;};
    var semRows=sems.map(filaSem);
    // 14-12-2026: COSTO DEL MES por días de entrega. El pago se sigue haciendo por semana (regla: la semana es del mes donde
    // termina), pero para saber cuánto se ganó en el mes cada semana se reparte según las entregas de sus días que caen en el mes.
    var epd=D.epd||{};var devRows=semsSol.map(function(s){var o=filaSem(s);var tot=0,den=0,dias=0;for(var i=0;i<7;i++){var f=addD(s.desde,i);var n=epd[f]||0;tot+=n;if(f>=desde&&f<=hasta){den+=n;dias++;}}
      // si el sistema todavía no tenía todas las entregas de esa semana, se reparte por días de trabajo (lunes a sábado)
      var hab=0;for(var j=0;j<6;j++){var fj=addD(s.desde,j);if(fj>=desde&&fj<=hasta)hab++;}
      var poco=o.fuente==='excel'&&tot<o.entregas*.8;if(poco)den=Math.round(o.entregas*hab/6);
      o.parte=poco?hab/6:tot>0?den/tot:dias/7;o.entMes=den;return o;});
    var SD=function(k){return devRows.reduce(function(a,x){return a+(+x[k]||0)*x.parte;},0);};
    var devSinDatos=devRows.filter(function(x){return x.fuente==='ninguna'&&x.parte>0;});
    var S=function(k){return semRows.reduce(function(a,x){return a+(+x[k]||0);},0);};
    var pagoEntregas=Math.round(SD('semana')),extras=Math.round(SD('extra')),consumo=Math.round(devRows.reduce(function(a,x){return a+(x.fuente==='excel'?0:(+x.consumo||0)*x.parte);},0)),sinMen=(function(){
      // 28-12-2026 (Luis): cada siniestro se le descuenta al mensajero, aunque sea semanas después; se cuenta en el mes del siniestro, junto con lo que se le descontó al cliente
      var l=D.sinAll.filter(function(x){return !x.descartado&&x.descontado_mensajero&&(REC||x.descontado_cliente);}).reduce(function(a,x){return a+(+x.descontado_mensajero_valor||0);},0);
      if(REC){var ya=(F.variables||[]).reduce(function(a,x){return a+(+x.monto<0&&/siniestro/i.test(x.concepto||'')?-x.monto:0);},0);l=Math.min(l,Math.max(0,sinCli-ya));}
      return Math.round(l);})(),multas=Math.round(SD('multas')),pagadoMens=S('total');
    var entregasMes=devRows.reduce(function(a,x){return a+x.entMes;},0);
    var ex={periferia:0,comision:0,retiros:0,acuerdos:0,ruleta:0,manual:0},exConDetalle=0;devRows.forEach(function(x){if(x.ex){Object.keys(ex).forEach(function(k){ex[k]+=Math.round((x.ex[k]||0)*x.parte);});exConDetalle+=x.extra*x.parte;}});
    // operadores, gastos
    var oper=(D.incidDesc||[]).reduce(function(a,x){return a+(+x.comision_monto||0);},0);// 14-12-2026: operadores ganan por incidencia con multa (ya no por firma)
    var gEmp=D.gastos.filter(function(x){return x.imputacion!=='socio'&&x.categoria!=='Adelanto a mensajero'&&x.categoria!=='Impuestos y SII'&&x.categoria!==CAT_RET;});
    var retPag=D.gastos.filter(function(x){return x.categoria===CAT_RET;}).reduce(function(a,x){return a+(+x.monto||0);},0),retAnt=(D.retAnt||[]).reduce(function(a,x){return a+(+x.monto||0);},0);
    var retQ=D.gastos.filter(function(x){return x.categoria===CAT_RET;}).concat(D.retAnt||[]).map(function(x){return x.proveedor;}).filter(function(x,i,a){return x&&a.indexOf(x)===i;}).join(', ');
    var gSocio=D.gastos.filter(function(x){return x.imputacion==='socio';}).reduce(function(a,x){return a+(+x.monto||0);},0);
    var excl=cfg.exclGastos?true:false;
    var neto=function(m,f){return f?Math.round(m/1.19):m;};var ivaDe=function(m,f){return f?m-Math.round(m/1.19):0;};
    var fij=(F.fijos||[]);var gcV=(gc||[]).filter(function(x){return !x.descartado;});
    var variTodo=(F.variables||[]).map(function(x){return {monto:+x.monto||0,factura:!!x.factura,tipo:x.tipo||'empresa'};}).concat(gcV.map(function(x){return {monto:+x.monto||0,factura:!!x.factura,tipo:x.tipo};}));
    var vari=variTodo.filter(function(x){return x.tipo!=='adelanto';});
    // 26-12-2026: los adelantos anotados en Mis gastos (retiros del socio) entran aquí; sueldo, ganancia e IVA ya cobrados van aparte
    var socioDe=function(f){return D.gastos.filter(function(x){return x.imputacion==='socio'&&f(x.categoria);}).reduce(function(a,x){return a+(+x.monto||0);},0);};
    var sueldoCob=socioDe(function(k){return k==='Sueldo Luis';}),ganCob=socioDe(function(k){return k==='Ganancia Luis';});
    var adel=variTodo.filter(function(x){return x.tipo==='adelanto';}).reduce(function(a,x){return a+x.monto;},0)+socioDe(function(k){return ['Sueldo Luis','Ganancia Luis','Retiro de IVA','Otro cobro Luis','Socio Luis Trompiz'].indexOf(k)<0;}),adelSoc=socioDe(function(k){return k==='Socio Luis Trompiz';});
    var sueldoLuis=fij.filter(function(x){return /luis\s+di\s*lello/i.test(x.concepto||'');}).reduce(function(a,x){return a+(+x.monto||0);},0);
    var adelSueldo=Math.min(adel,sueldoLuis),adelGan=adel-adelSueldo;
    var fijBruto=fij.reduce(function(a,x){return a+(+x.monto||0);},0),fijNeto=fij.reduce(function(a,x){return a+neto(+x.monto||0,x.factura);},0),fijIva=fijBruto-fijNeto;
    var varBruto=vari.reduce(function(a,x){return a+(+x.monto||0);},0),varNeto=vari.reduce(function(a,x){return a+neto(+x.monto||0,x.factura);},0),varIva=varBruto-varNeto;
    // 26-12-2026: lo que se anota solo desde el correo o la cartola (Copec, autopistas, Anthropic) primero se cubre con el gasto fijo del mismo tipo; solo suma lo que se pase
    var fx=function(re){return fij.filter(function(x){return re.test(x.concepto||'');}).reduce(function(a,x){return a+(+x.monto||0);},0);};
    // 27-12-2026 (Luis): el monto fijo de combustible/autopistas y el de sistema es un estimado; lo anotado en Mis gastos, venga de donde venga, es el gasto real. Se cuenta uno solo: el mayor.
    // El estacionamiento no entra: tiene su propio gasto fijo.
    var esEst=function(x){return /estacionamiento|parking/i.test(x.descripcion||'');};
    var soloG=function(x){return !esEst(x)&&['Combustible','Peajes y TAG','Software y suscripciones'].indexOf(x.categoria)>=0;};
    var cub=excl?[]:[['Combustible y autopistas',['Combustible','Peajes y TAG'],/combustible|bencina|autopista|peaje|\btag\b/i],['Sistema y aplicaciones',['Software y suscripciones'],/software|sistema|\bti\b/i]].map(function(q){var t=gEmp.filter(function(x){return soloG(x)&&q[1].indexOf(x.categoria)>=0;}).reduce(function(a,x){return a+(+x.monto||0);},0),f=fx(q[2]);var fi=-1;fij.forEach(function(x,i){if(fi<0&&+x.monto>0&&q[2].test(x.concepto||''))fi=i;});
      // 27-12-2026 (Luis): si lo real ya pasó el estimado, el gasto fijo del mes muestra y cuenta lo que se lleva hasta hoy
      var ivT=gEmp.reduce(function(a,x){return a+(soloG(x)&&q[1].indexOf(x.categoria)>=0&&x.tipo_doc==='factura'?(x.iva!=null?+x.iva:ivaDe(+x.monto||0,true)):0);},0),iv=fi>=0&&fij[fi].factura?0:ivT;
      return {n:q[0],real:t,fijo:f,cub:f>0?t:0,exc:f>0?Math.max(0,t-f):0,iva:iv,ivaT:ivT,fila:fi};}).filter(function(q){return q.cub>0;});
    cub.forEach(function(q){fijBruto+=q.exc;fijNeto+=q.exc-q.iva;fijIva+=q.iva;});
    var cubTot=cub.reduce(function(a,q){return a+q.cub;},0);
    var gBruto=excl?0:gEmp.reduce(function(a,x){return a+(+x.monto||0);},0)-cubTot,gIva=excl?0:gEmp.reduce(function(a,x){return a+(x.tipo_doc==='factura'&&x.iva!=null?+x.iva:ivaDe(+x.monto||0,x.tipo_doc==='factura'));},0)-cub.reduce(function(a,q){return a+q.ivaT;},0),gNeto=gBruto-gIva;
    // estado de resultados
    var ingresos=netoCli+ajCli+retCobro-sinCli+consumo+sinMen+multas;
    var costoMens=pagoEntregas+extras;
    var egresos=costoMens+oper+fijNeto+varNeto+gNeto;
    var resultado=ingresos-egresos;
    // impuestos
    var ivaCred=fijIva+varIva+gIva;var rem=+cfg.remanente||0;var ivaPagar=ivaDeb-ivaCred-rem;
    var ppmBase=netoCli+ajCli+retCobro-sinCli;var ppm=Math.round(ppmBase*(+cfg.ppm||0)/100);
    var hon=cfg.hon_modo==='auto'?Math.round(costoMens*0.1525):(+cfg.hon||0);
    // IVA: se paga completo, se posterga o se paga una parte (beneficio de postergación). Por defecto, completo.
    var ivaMes=Math.max(0,ivaPagar);var ivaModo=cfg.iva_modo||'completo';
    var ivaHoy=ivaModo==='postergar'?0:(ivaModo==='parcial'?Math.min(ivaMes,Math.max(0,+cfg.iva_parcial||0)):ivaMes);var ivaPost=ivaMes-ivaHoy;
    // IVA postergado de meses anteriores que se paga en este F29: sugerido desde los cierres anteriores (lo postergado hace 2 meses), editable
    var mPost=mesAnt(mesAnt(mes));var prevPost=(D.previos||[]).filter(function(x){return x.mes===mPost;}).reduce(function(a,x){return a+(+((x.snapshot||{}).C||{}).ivaPost||0);},0);
    var ivaAnt=cfg.iva_ant!=null&&cfg.iva_ant!==''?+cfg.iva_ant:prevPost;
    var f29=ivaHoy+ivaAnt+ppm+hon;
    // caja
    var rendir=S('rendir'); // descontado a mensajeros por cobros no rendidos: ese dinero es del cliente y sale al liquidarle
    var cobradoCaja=totalCli;var salidas=pagadoMens+rendir+oper+fijBruto+varBruto+gBruto+f29+retPag;var caja=cobradoCaja-salidas;var porCobrarCli=REC?REC.reduce(function(a,q){return a+(q.debe?(+q.neto||0)+(+q.iva||0)+(+q.ret||0)-(+q.sin||0):0);},0):Math.max(0,totalCli-pagadoCli);
    var ab=D.banco.filter(function(x){return x.tipo==='abono';}).reduce(function(a,x){return a+(+x.monto||0);},0),cg=D.banco.filter(function(x){return x.tipo==='cargo';}).reduce(function(a,x){return a+(+x.monto||0);},0);
    var cats={};gEmp.forEach(function(x){cats[x.categoria||'Sin categoría']=(cats[x.categoria||'Sin categoría']||0)+(+x.monto||0);});
    // ---------- LISTA DE CONTROL ----------
    var chk=[];var add=function(k,niv,tit,det){chk.push({k:k,niv:niv,tit:tit,det:det||''});};
    var catsM={};gEmp.forEach(function(x){if(!soloG(x)){var k=esEst(x)?'Estacionamiento':x.categoria;catsM[k]=(catsM[k]||0)+(+x.monto||0);}});
    var rep2=[['Estacionamiento',/estacionamiento/i],['Arriendo',/arriendo/i],['Servicios básicos',/servicios b/i],['Internet y telefonía',/tel[eé]fono|internet/i]].filter(function(r){return catsM[r[0]]&&fx(r[1]);});
    add('doble',rep2.length?'warn':'ok','Gastos sin repetir entre fijos y registrados',rep2.length?rep2.map(function(r){return r[0]+': '+$$(catsM[r[0]])+' registrados y '+$$(fx(r[1]))+' en Gastos fijos';}).join(' · ')+'. Si es el mismo gasto, baja el monto fijo para no contarlo dos veces.':'');
    if(cub.length)add('cubierto','ok','Combustible, autopistas y sistema sin contarse dos veces',cub.map(function(q){return q.n+': '+$$(q.real)+' reales contra '+$$(q.fijo)+' estimados en Gastos fijos'+(q.real>q.fijo?', se cuenta lo real':', ya está cubierto');}).join(' · ')+'.');
    if(REC)add('recibos','ok','Cobro a clientes según tus recibos',cli.length+' recibos del mes. '+(cfg.recibos.fuente||''));
    var errC=cli.filter(function(x){return x.error;});
    add('calc',errC.length?'err':'ok','Cobro a clientes calculado con el motor oficial',errC.length?'No se pudo calcular: '+errC.map(function(x){return x.c;}).join(', ')+'. Usa Actualizar.':REC?'Se usan tus recibos de cobro de este mes.':cli.length+' clientes, el mismo cálculo de Cobros a Clientes.');
    var st=cli.filter(function(x){return x.sinTarifa>0;});
    add('tarifa',st.length?'err':'ok','Todos los envíos tienen tarifa',st.length?st.map(function(x){return x.c+' ('+x.sinTarifa+')';}).join(', ')+': cárgala en Gestión de Clientes.':'');
    var cnt=cli.filter(function(x){return !x.error&&x.rpcRec!=null&&x.rpcRec!==x.rec;});var faltaRpc=D.cobros.filter(function(x){return x.cliente&&+x.recibidos>0&&!OF[x.cliente];});
    add('conteo',cnt.length||faltaRpc.length?'err':'ok','Envíos contados = envíos en la base',(cnt.length||faltaRpc.length)?cnt.map(function(x){return x.c+': cálculo '+x.rec+' vs base '+x.rpcRec;}).concat(faltaRpc.map(function(x){return x.cliente+': '+x.recibidos+' envíos sin calcular';})).join(' · ')+'. Usa Actualizar.':'Control cruzado contra el servidor: ningún envío perdido ni repetido.');
    var ar=cli.filter(function(x){if(x.error)return false;var sv=x.servicios.reduce(function(a,y){return a+(+y.monto||0);},0);return Math.abs(sv-x.neto)>1||Math.abs(x.neto+x.iva-x.sin+x.ret+x.man+x.aj-x.total)>1;});
    add('arit',ar.length?'err':'ok','Cuadre aritmético de cada cobro',ar.length?'No cuadra: '+ar.map(function(x){return x.c;}).join(', '):'Servicios = neto y neto + IVA − siniestros + retiros + ajustes = total, cliente por cliente.');
    // 14-12-2026: clientes con precio especial XL/XXL sin ningún paquete marcado en el mes (para que no se pase por alto)
    var xl=[];cli.forEach(function(x){if(x.error||REC)return;var cd=fichaDe(x.c)||{};var nor=+(cd.tarifa||0);
      [['d10kg','XL',cd.tarifa10kg!=null?cd.tarifa10kg:cd.tarifa_10kg],['d18kg','XXL',cd.tarifa18kg!=null?cd.tarifa18kg:cd.tarifa_18kg]].forEach(function(t){var v=+t[2]||0;if(!(v>0&&Math.abs(v-nor)>0.5))return;
        var sv=(x.servicios||[]).find(function(y){return y.tipo===t[0];});if(!sv||!+sv.cant)xl.push(x.c+' ('+t[1]+')');});});
    add('xl',xl.length?'warn':'ok','Paquetes XL y XXL marcados',xl.length?'Tienen precio especial y ningún paquete marcado en el mes: '+xl.join(', ')+'. Márcalos en Cobros a Clientes > Marcar pesados.':'Cada cliente con precio XL o XXL tiene sus paquetes marcados, o no aplica.');
    var camb=[];D.estCob.forEach(function(e){if(!e.pagado)return;var act=null;if(e.desde===desde&&e.hasta===hasta){var o=OF[e.cliente];act=o&&!o.error?Math.round(+o.totalAPagar):null;}else{var sb=D.sub&&D.sub[e.desde+'|'+e.hasta];var o2=sb&&sb.porCliente&&sb.porCliente[e.cliente];act=o2&&!o2.error?Math.round(+o2.totalAPagar):null;}
      if(act!=null&&Math.abs(act-(+e.total_pagado||0))>1)camb.push(e.cliente+' '+dmy(e.desde)+' al '+dmy(e.hasta)+': pagado '+$$(e.total_pagado)+', hoy '+$$(act));});
    add('camb',camb.length?'warn':'ok','Cobros pagados sin cambios posteriores',camb.length?camb.join(' · ')+'. La diferencia se descuenta sola en el próximo cobro de ese cliente.':'');
    var porCob=cli.filter(function(x){return !x.error&&!REC&&x.total>0&&x.pagado<x.total-1;});
    add('pag',porCob.length?'warn':'ok','Cobros del mes marcados como pagados',REC?'Mes con recibos: el pago se ve en el banco.':porCob.length?porCob.length+' de '+cli.length+' clientes con saldo por cobrar ('+$$(porCob.reduce(function(a,x){return a+x.total-x.pagado;},0))+').':'Todos pagados.');
    var ebc=(D.of.estados||{}).en_bodega_cancelado||0;
    add('ebc',ebc&&hasta<hoyCL()?'warn':'ok','En Bodega Cancelado resueltos',ebc?ebc+' envío(s) del mes siguen En Bodega Cancelado: al cierre de mes pásalos a Retorno (no se cobran).':'');
    var sinP=REC?[]:D.sinAll.filter(function(x){return !x.descartado&&x.descontado_cliente&&!x.descontado_mensajero&&x.resolucion!=='sin_descuento';});
    add('sinmen',sinP.length?'warn':'ok','Siniestros descontados a los mensajeros',sinP.length?sinP.length+' por '+$$(sinP.reduce(function(a,x){return a+(+x.descontado_cliente_valor||0);},0))+' sin descontar: '+sinP.slice(0,8).map(function(x){return x.codigo+(x.mensajero?' ('+x.mensajero+')':' (sin mensajero)');}).join(', ')+'.':'');
    var sinD=D.sinAll.filter(function(x){return !x.confirmado&&!x.descartado;});
    add('sin',sinD.length?'err':'ok','Siniestros del mes decididos',sinD.length?sinD.length+' siniestro(s) sin confirmar ni descartar: '+sinD.slice(0,8).map(function(x){return x.codigo;}).join(', ')+(sinD.length>8?'…':''):'');
    var semAb=semRows.filter(function(x){return !x.cerrada;});
    add('sem',semAb.length?'err':'ok','Semanas del Archivo de Pago cerradas',semAb.length?semAb.map(function(x){return dmy(x.desde)+' al '+dmy(x.hasta);}).join(' · ')+' sin el check "Semana cerrada".':sems.length+' semanas cerradas.');
    var rulP=D.ruleta.filter(function(x){return x.entregado&&!x.pago_semana;}),rulN=D.ruleta.filter(function(x){return !x.entregado;});
    add('rul',rulP.length?'err':(rulN.length?'warn':'ok'),'Premios de la ruleta pagados',rulP.length?rulP.length+' premio(s) entregados sin semana de pago: '+rulP.map(function(x){return x.mensajero;}).join(', '):(rulN.length?rulN.length+' premio(s) aún no entregados: '+rulN.map(function(x){return x.mensajero;}).join(', '):''));
    var incPc=D.incid.filter(function(x){return x.estado==='por_clasificar';}),incM=D.incid.filter(function(x){return x.estado==='multa'&&!x.descontado&&+x.monto>0;});
    add('inc',incPc.length?'err':(incM.length?'warn':'ok'),'Incidencias del mes resueltas',incPc.length?incPc.length+' incidencia(s) por clasificar en el Banco de Incidencias.':(incM.length?incM.length+' multa(s) sin descontar ('+$$(incM.reduce(function(a,x){return a+(+x.monto||0);},0))+').':''));
    var retSP=D.retiros.filter(function(x){return x.mensajero&&!(+x.pago_mensajero>0);}),retSC=D.retiros.filter(function(x){var cd=fichaDe(x.cliente);return !(+x.cobro>0)&&!(cd&&(cd.cobra_retiros===false||cd.cobraRetiros===false));});
    add('ret',retSP.length?'err':(retSC.length?'warn':'ok'),'Retiros con pago y cobro',retSP.length?retSP.length+' retiro(s) sin pago al mensajero.':(retSC.length?retSC.length+' retiro(s) sin cobro a un cliente que sí paga retiros.':D.retiros.length+' retiros del mes completos.'));
    var fijOk=(F.fijos||[]).length&&(F.fijos||[]).every(function(x){return x.concepto&&+x.monto>0;});
    add('fij',fijOk?'ok':'err','Gastos fijos cargados',fijOk?(F.fijos||[]).length+' conceptos.':'Faltan gastos fijos o hay montos en $0.');
    add('var',(F.variables||[]).length||c_gEmpLen(D)?'ok':'warn','Gastos variables registrados',(F.variables||[]).length+' en la lista del cierre · '+c_gEmpLen(D)+' anotados en Mis gastos.'+(function(){var q=gEmp.filter(function(x){return !respG(x).length;}).length;return q?' '+q+' sin respaldo.':'';})());
    var cAb=D.banco.length,conc=D.conc&&D.conc.estado;
    add('banco',!cAb?'err':(conc==='cerrado'?'ok':'warn'),'Cartola del banco cargada y conciliada',!cAb?'No hay cartola del mes: cárgala en Conciliación bancaria.':(conc==='cerrado'?D.banco.length+' movimientos, conciliación cerrada.':D.banco.length+' movimientos cargados; falta cerrar la conciliación del mes.'));
    var semBan=semRows.filter(function(x){return x.banco>0&&Math.abs(x.banco-x.total)>1;});
    add('semban',semBan.length?'warn':'ok','Pago a mensajeros = transferencias del banco',semBan.length?semBan.map(function(x){return dmy(x.desde)+': archivo '+$$(x.total)+' vs banco '+$$(x.banco);}).join(' · '):'Cada semana con cargos asignados en Conciliación coincide con el Archivo de Pago.');
    if(devSinDatos.length)add('dev','warn','Costo de mensajeros completo',devSinDatos.map(function(x){return dmy(x.desde)+' al '+dmy(x.hasta);}).join(' · ')+': semana con días del mes sin datos de pago. Ábrela en el Archivo de Pago.');
    return {chk:chk,ivaMes:ivaMes,ivaHoy:ivaHoy,ivaPost:ivaPost,ivaAnt:ivaAnt,prevPost:prevPost,ivaModo:ivaModo,porCobrarCli:porCobrarCli,entregasMes:entregasMes,devRows:devRows.map(function(x){return {desde:x.desde,hasta:x.hasta,parte:x.parte,semana:x.semana,extra:x.extra,entMes:x.entMes};}),ajCli:ajCli,totalCli:totalCli,pagadoCli:pagadoCli,retExtra:retExtra,sinExtra:sinExtra,recibos:!!REC,cli:cli,netoCli:netoCli,ivaDeb:ivaDeb,sinCli:sinCli,retCobro:retCobro,retPago:retPago,semRows:semRows,pagoEntregas:pagoEntregas,extras:extras,ex:ex,exConDetalle:exConDetalle,consumo:consumo,sinMen:sinMen,multas:multas,pagadoMens:pagadoMens,
      oper:oper,gLista:D.gastos.filter(function(x){return x.imputacion!=='socio';}),cub:cub,gEmp:gEmp,gSocio:gSocio,gBruto:gBruto,gNeto:gNeto,gIva:gIva,fijBruto:fijBruto,fijNeto:fijNeto,fijIva:fijIva,adel:adel,sueldoLuis:sueldoLuis,adelSueldo:adelSueldo,adelGan:adelGan,sueldoCob:sueldoCob,ganCob:ganCob,adelSoc:adelSoc,varBruto:varBruto,varNeto:varNeto,varIva:varIva,
      ingresos:ingresos,costoMens:costoMens,egresos:egresos,resultado:resultado,retPag:retPag,retAnt:retAnt,retQ:retQ,margen:ingresos?resultado/ingresos:0,ivaCred:ivaCred,rem:rem,ivaPagar:ivaPagar,ppmBase:ppmBase,ppm:ppm,hon:hon,f29:f29,
      rendir:rendir,cobradoCaja:cobradoCaja,salidas:salidas,caja:caja,bancoAb:ab,bancoCg:cg,cats:cats,entregas:S('entregas'),faltan:semRows.filter(function(x){return x.fuente==='ninguna'||x.fuente==='antiguo';}).length};
  },[D,F,p.clientes,gc,mes]);
  // 28-12-2026: la ganancia del mes queda guardada para la cuenta de Luis en Mis gastos (así no se recalcula todo allá)
  var resG=useRef('');useEffect(function(){if(!Clive||cargando||!F||F._nuevo||F.cerrado||F.mes!==mes)return;var v=Math.round(Clive.resultado),k=mes+'|'+v;if(resG.current===k||(F.resumen&&F.resumen.resultado===v))return;
    var t=setTimeout(function(){resG.current=k;db.from('cierre_mes').update({resumen:{resultado:v,ingresos:Math.round(Clive.ingresos),egresos:Math.round(Clive.egresos),at:new Date().toISOString()}}).eq('mes',mes).then(function(){},function(){});},1500);return function(){clearTimeout(t);};},[Clive,cargando,F,mes]);
  // Mes cerrado: se muestran los números congelados al cerrar (snapshot). Lo que cambió después se ve como aviso y pasa al mes siguiente.
  var C=(F&&F.cerrado&&F.snapshot&&F.snapshot.C)?F.snapshot.C:Clive;

  // ---------- exportar ----------
  function plFilas(){var c=C;return [
    ['INGRESOS',null],['Servicio de reparto (neto, '+c.cli.length+' clientes)',c.netoCli],['Cancelados de períodos ya cobrados y ajustes',c.ajCli||0],['Cobro de retiros',c.retCobro],['Siniestros descontados a clientes',-c.sinCli],['Consumo del local descontado a mensajeros',c.consumo],['Siniestros cobrados a mensajeros',c.sinMen],['Multas cobradas',c.multas],['Total ingresos netos',c.ingresos,1],
    ['EGRESOS',null],['Pago por entregas a mensajeros',-c.pagoEntregas],['Extras a mensajeros (periferia, retiros, ruleta, comisiones, acuerdos)',-c.extras],['Operadores (incidencias con multa)',-c.oper],['Gastos fijos (neto)',-c.fijNeto],['Gastos variables (neto)',-(c.varNeto+c.gNeto)],['Total egresos',-c.egresos,1],
    ['RESULTADO',null],['Resultado operacional del mes',c.resultado,1],['Margen sobre ingresos',null,0,pct(c.margen)]].concat(c.retPag||c.retAnt?[['GANANCIA TRIBUTARIA',null],['Vuelve lo pagado el mes anterior',c.retAnt||0],['Pagado este mes, vuelve el siguiente',-(c.retPag||0)],['Resultado con la ganancia tributaria',c.resultado-(c.retPag||0)+(c.retAnt||0),1]]:[]);}
  function exportar(fmt){if(!C)return;var c=C,tit='Cierre de mes '+nomMes(mes);
    if(fmt==='xlsx'){if(!A.exportToExcel){toast('Excel no disponible');return;}
      A.exportToExcel('Cierre_'+mes,[
        {name:'Estado de resultados',headers:['Concepto','Monto'],rows:plFilas().map(function(r){return [r[0],r[3]!=null?r[3]:(r[1]==null?'':Math.round(r[1]))];})},
        {name:'Impuestos F29',headers:['Concepto','Monto'],rows:[['IVA débito (clientes)',c.ivaDeb],['IVA crédito (gastos con factura)',-c.ivaCred],['Remanente mes anterior',-c.rem],['IVA del mes',Math.max(0,c.ivaPagar)],['IVA postergado (no se paga ahora)',-(c.ivaPost||0)],['IVA postergado de meses anteriores',c.ivaAnt||0],['PPM ('+((F.cfg||{}).ppm||0)+'% sobre '+$$(c.ppmBase)+')',c.ppm],['Retención boletas de honorarios',c.hon],['Total F29',c.f29]]},
        {name:'Clientes',headers:['Cliente','Recibidos','Facturables','Neto','IVA','Siniestros descontados','Retiros','Ajustes','Total a cobrar','Marcado pagado'],rows:c.cli.map(function(x){return [x.c,x.rec,x.fact,x.neto,x.iva,x.sin,x.ret,(x.aj||0)+(x.man||0),x.total,x.pagado||0];}),totalsRow:['TOTAL','','',c.netoCli,c.ivaDeb,c.sinCli,c.retCobro,'',c.totalCli,c.pagadoCli]},
        {name:'Lista de control',headers:['Control','Estado','Detalle'],rows:(c.chk||[]).map(function(k){return [k.tit,{ok:'OK',warn:'Revisar',err:'Pendiente'}[k.niv],k.det];})},
        {name:'Mensajeros por semana',headers:['Semana','Fuente','Entregas','Pago por entregas','Extras','Consumo','Siniestros','Multas','Total pagado'],rows:c.semRows.map(function(x){return [dmy(x.desde)+' al '+dmy(x.hasta),x.fuente,x.entregas,x.semana,x.extra,x.consumo,x.siniestros,x.multas,x.total];}),totalsRow:['TOTAL','',c.entregas,c.pagoEntregas,c.extras,c.consumo,c.sinMen,c.multas,c.pagadoMens]},
        {name:'Gastos',headers:['Tipo','Concepto','Monto','Con factura','Fecha','Información','Respaldo'],rows:(F.fijos||[]).map(function(x,i){var q=realFijo(c,i);return ['Fijo',x.concepto,montoFijo(c,x,i),x.factura?'Sí':'No','',q&&q.exc?'Real hasta hoy · estimado '+$$(q.fijo):'',''];}).concat((F.variables||[]).map(function(x){return ['Variable',x.concepto,+x.monto||0,x.factura?'Sí':'No','','',(x.fotos||[]).length?'Foto':''];})).concat((F.cfg||{}).exclGastos?[]:c.gEmp.map(function(x){return ['Variable · '+nomG(x.categoria),titG(x),+x.monto||0,x.tipo_doc==='factura'?'Sí':'No',x.sin_dia?'':dmy(x.fecha),infoG(x),respG(x).join(', ')||'Falta'];})).concat((c.cub||[]).map(function(q){return ['Ya está en Gastos fijos',q.n,-q.cub,'','','',''];}))}
      ]);return;}
    var w=window.open('','_blank');
    cargarDoc().then(function(Dd){var e=Dd.esc,R='text-align:right;font-family:JetBrains Mono,monospace;white-space:nowrap',TS='font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B';
      var pl='<table class="tabla"><tbody>'+plFilas().map(function(r){if(r[1]==null&&r[3]==null)return '<tr><td colspan="2" style="font-size:10px;letter-spacing:1.5px;font-weight:800;color:#8a7a3a;padding-top:12px">'+e(r[0])+'</td></tr>';
        return '<tr><td style="'+(r[2]?TS:'')+'">'+e(r[0])+'</td><td style="'+R+';'+(r[2]?TS:'')+'">'+(r[3]!=null?r[3]:$$(r[1]))+'</td></tr>';}).join('')+'</tbody></table>';
      var tx='<table class="tabla"><tbody>'+[['IVA débito (clientes que pagan IVA)',$$(c.ivaDeb)],['IVA crédito (gastos con factura)','-'+$$(c.ivaCred)],['Remanente del mes anterior','-'+$$(c.rem)],['IVA del mes',$$(Math.max(0,c.ivaPagar))],['IVA postergado (no se paga ahora)','-'+$$(c.ivaPost||0)],['IVA postergado de meses anteriores',$$(c.ivaAnt||0)],['PPM '+((F.cfg||{}).ppm||0)+'% sobre '+$$(c.ppmBase),$$(c.ppm)],['Retención boletas de honorarios',$$(c.hon)]].map(function(r){return '<tr><td>'+e(r[0])+'</td><td style="'+R+'">'+r[1]+'</td></tr>';}).join('')+'<tr><td style="'+TS+'">Total a pagar en F29</td><td style="'+R+';'+TS+'">'+$$(c.f29)+'</td></tr></tbody></table>';
      var cl='<table class="tabla"><thead><tr><th>Cliente</th><th style="text-align:right">Facturables</th><th style="text-align:right">Neto</th><th style="text-align:right">IVA</th><th style="text-align:right">Siniestros</th><th style="text-align:right">Retiros</th></tr></thead><tbody>'+c.cli.map(function(x){return '<tr><td>'+e(x.c)+'</td><td style="'+R+'">'+x.fact.toLocaleString('es-CL')+'</td><td style="'+R+'">'+$$(x.neto)+'</td><td style="'+R+'">'+$$(x.iva)+'</td><td style="'+R+'">'+(x.sin?'-'+$$(x.sin):'')+'</td><td style="'+R+'">'+(x.ret?$$(x.ret):'')+'</td></tr>';}).join('')
        +'<tr><td style="'+TS+'">Total</td><td style="'+R+';'+TS+'"></td><td style="'+R+';'+TS+'">'+$$(c.netoCli)+'</td><td style="'+R+';'+TS+'">'+$$(c.ivaDeb)+'</td><td style="'+R+';'+TS+'">-'+$$(c.sinCli)+'</td><td style="'+R+';'+TS+'">'+$$(c.retCobro)+'</td></tr></tbody></table>';
      var sm='<table class="tabla"><thead><tr><th>Semana</th><th style="text-align:right">Entregas</th><th style="text-align:right">Pago entregas</th><th style="text-align:right">Extras</th><th style="text-align:right">Descuentos</th><th style="text-align:right">Total pagado</th></tr></thead><tbody>'+c.semRows.map(function(x){return '<tr><td>'+dmy(x.desde)+' al '+dmy(x.hasta)+'</td><td style="'+R+'">'+(x.entregas||'')+'</td><td style="'+R+'">'+$$(x.semana)+'</td><td style="'+R+'">'+$$(x.extra)+'</td><td style="'+R+'">'+$$(x.consumo+x.siniestros+x.multas)+'</td><td style="'+R+'">'+$$(x.total)+'</td></tr>';}).join('')
        +'<tr><td style="'+TS+'">Total</td><td style="'+R+';'+TS+'">'+c.entregas.toLocaleString('es-CL')+'</td><td style="'+R+';'+TS+'">'+$$(c.pagoEntregas)+'</td><td style="'+R+';'+TS+'">'+$$(c.extras)+'</td><td style="'+R+';'+TS+'">'+$$(c.consumo+c.sinMen+c.multas)+'</td><td style="'+R+';'+TS+'">'+$$(c.pagadoMens)+'</td></tr></tbody></table>';
      var gs='<table class="tabla"><thead><tr><th>Gasto</th><th>Tipo</th><th style="text-align:right">Monto</th></tr></thead><tbody>'+(F.fijos||[]).map(function(x,i){return '<tr><td>'+e(x.concepto)+(x.factura?' (factura)':'')+'</td><td>Fijo</td><td style="'+R+'">'+$$(montoFijo(c,x,i))+'</td></tr>';}).join('')+(F.variables||[]).map(function(x){return '<tr><td>'+e(x.concepto)+(x.factura?' (factura)':'')+'</td><td>Variable</td><td style="'+R+'">'+$$(x.monto)+'</td></tr>';}).join('')
        +((F.cfg||{}).exclGastos?[]:c.gEmp).map(function(x){return '<tr><td>'+e(titG(x))+(x.tipo_doc==='factura'?' (factura)':'')+'<div style="font-size:10px;color:#777">'+e(infoG(x)+(respG(x).length?' · respaldo: '+respG(x).join(', ').toLowerCase():''))+'</div></td><td>'+e(nomG(x.categoria))+'</td><td style="'+R+'">'+$$(x.monto)+'</td></tr>';}).join('')+(c.cub||[]).map(function(q){return '<tr><td>'+e(q.n)+'</td><td>Ya está en Gastos fijos</td><td style="'+R+'">-'+$$(q.cub)+'</td></tr>';}).join('')
        +'<tr><td style="'+TS+'">Total</td><td style="'+TS+'"></td><td style="'+R+';'+TS+'">'+$$(c.fijBruto+c.varBruto+c.gBruto)+'</td></tr></tbody></table>';
      var cj='<table class="tabla"><tbody>'+[['Cobrado a clientes (con IVA, menos siniestros, más retiros)',$$(c.cobradoCaja)],['Pagado a mensajeros','-'+$$(c.pagadoMens)]].concat(c.rendir?[['Por cobrar descontado a mensajeros (se paga al cliente)','-'+$$(c.rendir)]]:[],[['Operadores','-'+$$(c.oper)],['Gastos fijos y variables','-'+$$(c.fijBruto+c.varBruto+c.gBruto)],['F29 del mes','-'+$$(c.f29)]]).map(function(r){return '<tr><td>'+e(r[0])+'</td><td style="'+R+'">'+r[1]+'</td></tr>';}).join('')+'<tr><td style="'+TS+'">Caja estimada del mes</td><td style="'+R+';'+TS+'">'+$$(c.caja)+'</td></tr>'
        +(c.bancoAb||c.bancoCg?'<tr><td>Banco: abonos '+$$(c.bancoAb)+' · cargos '+$$(c.bancoCg)+'</td><td style="'+R+'">'+$$(c.bancoAb-c.bancoCg)+'</td></tr>':'')+'</tbody></table>';
      var html=Dd.documentoHTML({tipo:'CIERRE DE MES',folio:'CM-'+mes.replace('-',''),fechaDoc:dmy(hoyCL()),titulo:tit,subtitulo:'Del '+dmy(desde)+' al '+dmy(hasta)+(F.cerrado?' · cerrado':' · borrador'),
        metaPares:[['Ingresos netos',$$(c.ingresos)],['Egresos',$$(c.egresos)],['Resultado',$$(c.resultado)],['Margen',pct(c.margen)],['F29 a pagar',$$(c.f29)],['Caja estimada',$$(c.caja)]],
        cuerpo:Dd.seccionHTML(1,'Estado de resultados',pl)+Dd.seccionHTML(2,'Impuestos del mes (F29)',tx)+Dd.seccionHTML(3,'Flujo de caja',cj)+Dd.seccionHTML(4,'Cobro a clientes',cl)+Dd.seccionHTML(5,'Pago a mensajeros por semana',sm)+Dd.seccionHTML(6,'Gastos',gs)+(F.notas?Dd.seccionHTML(7,'Notas','<p>'+e(F.notas)+'</p>'):''),
        cierre:'Cobro a clientes según envíos despachados en el mes y tarifas de cada cliente. Pago a mensajeros por semanas lunes a domingo que terminan en el mes. Valores netos de IVA en el estado de resultados.',nombreArchivo:'Cierre_'+mes});
      Dd.abrir(w,html);}).catch(function(){try{w&&w.close();}catch(x){}toast('No se pudo generar el PDF');});}

  // ---------- UI ----------
  var cerr=F&&F.cerrado;
  var hdr=h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:14}},
    h('div',{style:{fontSize:26,fontWeight:800,letterSpacing:-.5,color:TXT,lineHeight:1}},'Cierre de ',h('span',{style:{color:ORO}},'mes')),
    h('div',{style:{display:'flex',alignItems:'center',gap:4,marginLeft:6}},
      h('button',{className:'ct-btn',onClick:function(){setMes(mesAnt(mes));}},'‹'),
      h('input',{type:'month',value:mes,onChange:function(e){if(e.target.value)setMes(e.target.value);},className:'ct-in',style:{width:150}}),
      h('button',{className:'ct-btn',onClick:function(){var y=+mes.slice(0,4),m=+mes.slice(5,7)+1;if(m>12){m=1;y++;}setMes(y+'-'+String(m).padStart(2,'0'));}},'›')),
    h('span',{style:{fontSize:11.5,color:SUAVE}},guard),
    h('div',{style:{marginLeft:'auto',display:'flex',gap:6,flexWrap:'wrap'}},
      h('button',{className:'ct-btn',onClick:function(){forzarRef.current=true;setRec(rec+1);},disabled:cargando,title:'Vuelve a traer todo y recalcula cada cliente desde cero'},cargando?(prog||'Cargando…'):'Actualizar'),
      h('button',{className:'ct-btn',onClick:function(){exportar('xlsx');},disabled:!C},'Excel'),
      h('button',{className:'ct-btn',onClick:function(){exportar('pdf');},disabled:!C},'PDF'),
      F?h('button',{className:'ct-btn'+(cerr?'':' g'),disabled:!cerr&&!Clive,onClick:function(){
          if(cerr){cambiar(function(n){n.cerrado=false;n.cfg=n.cfg||{};(n.cfg.reaperturas=n.cfg.reaperturas||[]).push({at:new Date().toISOString(),por:yo});});setPanelCierre(false);return;}
          setPanelCierre(!panelCierre);},title:cerr?'Reabrir para corregir (queda anotado)':'Revisa la lista de control y cierra el mes'},cerr?'Reabrir mes':'Cerrar mes'):null,
      p.onLegacy?h('button',{className:'ct-btn',onClick:p.onLegacy,title:'Planillas manuales anteriores (liquidación, tarifario, colecta, semanas)'},'Planillas antiguas'):null));
  if(!C)return h('div',{className:'ct-wrap'},h('style',null,css),hdr,h('div',{className:'ct-card',style:{textAlign:'center',color:SUAVE,padding:40}},cargando||!F?(prog||'Cargando el cierre de '+nomMes(mes)+'…'):'Sin datos'));
  var c=C,cfg=F.cfg||{};
  var kpi=function(l,v,col,sub){return h('div',{className:'ct-k'},h('small',null,l),h('b',{style:{color:col}},v),sub?h('i',null,sub):null);};
  var hero=h('div',{style:{borderRadius:22,padding:'18px 18px 16px',marginBottom:16,background:'radial-gradient(120% 140% at 0% 0%,#3a3f2c,#1c1f15 60%)',color:'#f3ecd6',boxShadow:'0 24px 44px -26px rgba(0,0,0,.6)'}},
    h('div',{style:{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap',alignItems:'baseline',marginBottom:12}},
      h('div',null,h('div',{style:{fontSize:22,fontWeight:800,letterSpacing:-.3,color:ORO2}},nomMes(mes).charAt(0).toUpperCase()+nomMes(mes).slice(1)),h('div',{style:{fontSize:11.5,opacity:.7}},'Del '+dmy(desde)+' al '+dmy(hasta)+' · '+sems.length+' semanas de pago · '+c.entregas.toLocaleString('es-CL')+' entregas pagadas')),
      h('span',{className:'ct-tag',style:{color:cerr?'#7ee0ad':ORO2,borderColor:cerr?'#7ee0ad':ORO2}},cerr?'MES CERRADO':'BORRADOR')),
    h('div',{className:'ct-kpis'},
      kpi('Ganancia del mes',$$(c.resultado),c.resultado>=0?'#7ee0ad':'#ff8a80','de cada $100 te quedan $'+Math.round((c.margen||0)*100)),
      kpi('Lo que ganaste por trabajar',$$(c.ingresos),'#f3ecd6','sin IVA'),
      kpi('Lo que gastaste',$$(c.egresos),'#ffb4a8','mensajeros '+$$(c.costoMens)),
      kpi('F29 a pagar',$$(c.f29),ORO2,c.ivaPost?'IVA postergado '+$$(c.ivaPost):'IVA '+$$(c.ivaHoy||0)+' · PPM '+$$(c.ppm)),
      kpi('Te deben clientes',$$(c.porCobrarCli||0),'#f3ecd6','del mes, con IVA'),
      kpi('Banco del mes',(c.bancoAb||c.bancoCg)?$$(c.bancoAb-c.bancoCg):'sin cartola',(c.bancoAb-c.bancoCg)>=0?'#7ee0ad':'#ff8a80','entró − salió')),
    (function(){var tot=Math.max(1,c.ingresos);var segs=[['Mensajeros',c.costoMens,'#d9b553'],['Gastos fijos',c.fijNeto,'#8fa3c9'],['Gastos variables',c.varNeto+c.gNeto,'#c99a8f'],['Operadores',c.oper,'#9fc98f'],['Resultado',Math.max(0,c.resultado),'#2e9e5b']];
      return h('div',{style:{marginTop:14}},h('div',{style:{fontSize:10,letterSpacing:1.3,textTransform:'uppercase',opacity:.65,marginBottom:6,fontWeight:800}},'¿A dónde va cada peso que entra?'),
        h('div',{className:'ct-bar',style:{height:14,background:'rgba(255,255,255,.08)'}},segs.map(function(s){return h('div',{key:s[0],title:s[0]+' '+$$(s[1])+' ('+pct(s[1]/tot)+')',style:{width:Math.max(0,s[1]/tot*100)+'%',background:s[2]}});})),
        h('div',{style:{display:'flex',gap:14,flexWrap:'wrap',marginTop:7,fontSize:11}},segs.map(function(s){return h('span',{key:s[0],style:{display:'inline-flex',alignItems:'center',gap:5}},h('i',{style:{width:9,height:9,borderRadius:3,background:s[2],display:'inline-block'}}),s[0]+' '+pct(s[1]/tot));})));})());

  var chk=(Clive&&Clive.chk)||c.chk||[];var nErr=chk.filter(function(k){return k.niv==='err';}).length,nWarn=chk.filter(function(k){return k.niv==='warn';}).length;
  var colN={ok:VERDE,warn:'#b7791f',err:ROJO},txtN={ok:'OK',warn:'Revisar',err:'Pendiente'};
  function cerrarMes(forzado){if(!Clive)return;var snapC=JSON.parse(JSON.stringify(Clive));
    cambiar(function(n){n.cerrado=true;n.cerrado_at=new Date().toISOString();n.cerrado_por=yo||'';n.snapshot={C:snapC,at:n.cerrado_at,por:yo||'',forzado:!!forzado,motivo:forzado?motivo:'',pendientes:forzado?chk.filter(function(k){return k.niv==='err';}).map(function(k){return k.tit+': '+k.det;}):[]};});
    setPanelCierre(false);setMotivo('');toast('Mes cerrado: los números quedan congelados.');}
  var panelEl=panelCierre&&!cerr?h('div',{className:'ct-card',style:{borderColor:nErr?'#e0a0a0':'#9fd3b2',background:nErr?'#fff6f5':'#f3fbf6'}},
    h('div',{className:'ct-h'},h('b',null,'Cerrar '+nomMes(mes)),h('span',null,nErr?nErr+' punto(s) pendientes en la lista de control':'Lista de control sin pendientes')),
    h('div',{style:{fontSize:12.5,color:TXT,marginBottom:10}},'Al cerrar se congela una foto de todos los números del mes. Si después cambia algo (una devolución, un siniestro, un gasto atrasado) el mes cerrado no se mueve: la diferencia aparece como aviso y entra en el mes siguiente.'),
    nErr?h('div',null,h('div',{style:{fontSize:12.5,fontWeight:800,color:ROJO,marginBottom:6}},'Hay puntos pendientes. Para cerrar igual escribe el motivo (queda anotado con tu nombre):'),
      h('textarea',{className:'ct-in',rows:2,value:motivo,placeholder:'Motivo para cerrar con pendientes',onChange:function(e){setMotivo(e.target.value);}}),
      h('div',{style:{display:'flex',gap:8,marginTop:8}},h('button',{className:'ct-btn',onClick:function(){setPanelCierre(false);}},'Cancelar'),h('button',{className:'ct-btn',style:{color:ROJO,borderColor:'#e0a0a0'},disabled:motivo.trim().length<5,onClick:function(){cerrarMes(true);}},'Cerrar con pendientes'))):
      h('div',{style:{display:'flex',gap:8}},h('button',{className:'ct-btn',onClick:function(){setPanelCierre(false);}},'Cancelar'),h('button',{className:'ct-btn g',onClick:function(){cerrarMes(false);}},'Cerrar el mes'))):null;
  var snapEl=null;if(cerr&&F.snapshot){var sn=F.snapshot,dif=Clive?[['Resultado',sn.C.resultado,Clive.resultado],['Cobro a clientes',sn.C.totalCli,Clive.totalCli],['Pago a mensajeros',sn.C.pagadoMens,Clive.pagadoMens],['F29',sn.C.f29,Clive.f29]].filter(function(x){return x[1]!=null&&x[2]!=null&&Math.abs(x[1]-x[2])>1;}):[];
    snapEl=h('div',{className:'ct-card',style:{background:'#f3fbf6',borderColor:'#9fd3b2',padding:'10px 14px'}},
      h('div',{style:{fontSize:12.5,fontWeight:800,color:VERDE}},'Mes cerrado el '+new Date(sn.at).toLocaleDateString('es-CL')+' a las '+new Date(sn.at).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'})+(sn.por?' por '+sn.por:'')+'. Los números de esta pantalla son la foto del cierre.'),
      sn.forzado?h('div',{style:{fontSize:12,color:'#7a5a10',marginTop:4}},'Cerrado con pendientes. Motivo: '+sn.motivo):null,
      dif.length?h('div',{style:{fontSize:12,color:'#7a5a10',marginTop:4,fontWeight:700}},'Cambió después del cierre: '+dif.map(function(x){return x[0]+' '+$$(x[1])+' → '+$$(x[2]);}).join(' · ')+'. Esa diferencia entra en el mes siguiente.'):(Clive?h('div',{style:{fontSize:12,color:SUAVE,marginTop:4}},'Sin cambios desde el cierre.'):null));}
  var chkEl=h('div',{className:'ct-card'},
    h('div',{className:'ct-h',style:{cursor:'pointer',marginBottom:abre.chk?12:0},onClick:function(){setAbre(Object.assign({},abre,{chk:!abre.chk}));}},h('b',null,'Lista de control del cierre'),
      h('span',null,nErr?nErr+' pendiente(s)':(nWarn?'sin pendientes · '+nWarn+' para revisar':'todo en orden')),
      h('span',{className:'ct-tag',style:{marginLeft:'auto',color:nErr?ROJO:(nWarn?'#b7791f':VERDE),borderColor:nErr?ROJO:(nWarn?'#b7791f':VERDE)}},nErr?'NO LISTO':(nWarn?'LISTO CON AVISOS':'LISTO')),h('span',{style:{fontSize:14}},abre.chk?'▾':'▸')),
    abre.chk?h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,420px),1fr))',gap:10}},chk.slice().sort(function(x,y){var o={err:0,warn:1,ok:2};return o[x.niv]-o[y.niv];}).map(function(k){var col=colN[k.niv];
      return h('div',{key:k.k,style:{display:'flex',gap:12,alignItems:'flex-start',padding:'12px 14px',borderRadius:14,background:k.niv==='ok'?'#f7faf8':(k.niv==='warn'?'#fdf8ec':'#fdf1ef'),border:'1px solid '+(k.niv==='ok'?'rgba(46,125,79,.12)':(k.niv==='warn'?'rgba(183,121,31,.2)':'rgba(176,48,48,.2)'))}},
        h('span',{style:{flex:'0 0 auto',width:10,height:10,borderRadius:99,background:col,marginTop:5,boxShadow:'0 0 0 4px '+col+'22'}}),
        h('div',{style:{minWidth:0,flex:1}},
          h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,alignItems:'baseline'}},h('div',{style:{fontWeight:700,fontSize:13.5,color:TXT}},k.tit),h('span',{style:{fontSize:11.5,fontWeight:700,color:col,whiteSpace:'nowrap'}},txtN[k.niv])),
          k.det?h('div',{style:{fontSize:12.5,color:'#6b6e5f',marginTop:3,lineHeight:1.45,overflowWrap:'anywhere'}},k.det):null));})):null);
  // 14-12-2026: bloque "¿Cuánto ganaste?" con estilo moderno (DM Sans, cifras tabulares, barras de proporción).
  var FS='"DM Sans",system-ui,-apple-system,"Segoe UI",sans-serif';
  var money=function(v){return $$(v);};
  var maxIn=Math.max(1,c.ingresos+c.sinCli+Math.abs(Math.min(0,c.ajCli||0)));var maxOut=Math.max(1,c.egresos);
  var item=function(t,v,o){o=o||{};var base=o.out?maxOut:maxIn;var w=Math.min(100,Math.abs(v)/base*100);var neg=v<0;
    return h('div',{key:t,style:{padding:'11px 0',borderBottom:'1px solid rgba(43,46,32,.06)'}},
      h('div',{style:{display:'flex',justifyContent:'space-between',gap:12,alignItems:'baseline'}},
        h('div',{style:{minWidth:0}},h('div',{style:{fontSize:14,fontWeight:600,color:'#23261b'}},t),o.sub?h('div',{style:{fontSize:12,color:'#8a8c7d',marginTop:2}},o.sub):null),
        h('div',{style:{fontSize:15,fontWeight:700,fontVariantNumeric:'tabular-nums',whiteSpace:'nowrap',color:neg?'#c2473a':'#23261b'}},(neg?'− ':'')+money(Math.abs(v)))),
      h('div',{style:{height:5,borderRadius:99,background:'rgba(43,46,32,.06)',marginTop:8,overflow:'hidden'}},h('div',{style:{height:'100%',width:w+'%',borderRadius:99,background:o.col||(neg?'#f0a59a':'#7cc9a0')}})));};
  var panel=function(tit,acc,bg,hijos,totT,totV){return h('div',{style:{background:bg,borderRadius:18,padding:'16px 18px 14px',minWidth:0,border:'1px solid rgba(43,46,32,.06)'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:8,marginBottom:4}},h('span',{style:{width:8,height:8,borderRadius:99,background:acc}}),h('span',{style:{fontSize:12,fontWeight:700,color:'#6b6e5f',letterSpacing:.3}},tit)),
      hijos,
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'baseline',paddingTop:12}},h('span',{style:{fontSize:14,fontWeight:700,color:'#23261b'}},totT),h('span',{style:{fontSize:20,fontWeight:800,fontVariantNumeric:'tabular-nums',color:acc}},money(totV))));};
  var gana=c.resultado>=0,pesos=Math.round((c.margen||0)*100);
  var simpleEl=h('div',{className:'ct-card',style:{fontFamily:FS,padding:'20px 20px 16px',borderRadius:22}},
    h('div',{style:{display:'flex',flexWrap:'wrap',gap:16,alignItems:'center',justifyContent:'space-between',padding:'18px 22px',borderRadius:18,marginBottom:16,
        background:gana?'linear-gradient(135deg,#e9f7ef,#d6f0e1)':'linear-gradient(135deg,#fdeeee,#f9dcd8)',border:'1px solid '+(gana?'#bfe5cf':'#f0c4bd')}},
      h('div',{style:{minWidth:0}},
        h('div',{style:{fontSize:13,fontWeight:600,color:gana?'#2f7a52':'#a23b30'}},(gana?'Ganaste':'Perdiste')+' en '+nomMes(mes)),
        h('div',{style:{fontSize:'clamp(30px,5vw,44px)',fontWeight:800,letterSpacing:-1,lineHeight:1.1,fontVariantNumeric:'tabular-nums',color:gana?'#1f6b45':'#a23b30'}},money(Math.abs(c.resultado))),
        h('div',{style:{fontSize:13,color:'#5d6152',marginTop:4}},gana?'De cada $100 que cobraste, te quedaron $'+pesos+'.':'Gastaste más de lo que ganaste por trabajar.')),
      h('div',{style:{display:'flex',gap:10,flexWrap:'wrap'}},
        h('div',{style:{background:'rgba(255,255,255,.7)',borderRadius:14,padding:'10px 14px',minWidth:150}},h('div',{style:{fontSize:11.5,color:'#7a7d6a',fontWeight:600}},'PPM del mes'),h('div',{style:{fontSize:17,fontWeight:700,fontVariantNumeric:'tabular-nums',color:'#c2473a'}},'− '+money(c.ppm)),h('div',{style:{fontSize:11,color:'#8a8c7d'}},'adelanto de renta, vuelve en abril')),
        h('div',{style:{background:'#fff',borderRadius:14,padding:'10px 14px',minWidth:150,boxShadow:'0 6px 16px -10px rgba(0,0,0,.25)'}},h('div',{style:{fontSize:11.5,color:'#7a7d6a',fontWeight:600}},'Te queda después del PPM'),h('div',{style:{fontSize:20,fontWeight:800,fontVariantNumeric:'tabular-nums',color:c.resultado-c.ppm>=0?'#1f6b45':'#a23b30'}},money(c.resultado-c.ppm))))),
    h('div',{className:'ct-grid2'},
      panel('Lo que entró por tu trabajo','#2f9e6a','#f6fbf8',[
        item('Envíos cobrados a clientes',c.netoCli,{sub:c.cli.reduce(function(a,x){return a+x.fact;},0).toLocaleString('es-CL')+' envíos · '+c.cli.length+' clientes'}),
        c.ajCli?item('Devoluciones de meses ya cobrados',c.ajCli,{sub:'envíos cobrados antes y devueltos después'}):null,
        c.retCobro?item('Retiros cobrados',c.retCobro):null,
        c.sinCli?item('Siniestros descontados a clientes',-c.sinCli,{sub:'paquetes perdidos que les reconociste'}):null,
        (c.consumo+c.sinMen+c.multas)?item('Descuentos a mensajeros',c.consumo+c.sinMen+c.multas,{sub:'consumo del local, siniestros y multas'}):null],'Total que entró',c.ingresos),
      panel('Lo que te costó','#d0604f','#fdf8f6',[
        item('Pago a mensajeros por entregas',-c.pagoEntregas,{out:1,sub:(c.entregasMes||0).toLocaleString('es-CL')+' entregas en los días del mes'}),
        c.extras?item('Extras a mensajeros',-c.extras,{out:1,sub:'periferia, retiros, premios, comisiones'}):null,
        c.oper?item('Comisión a operadores por multas',-c.oper,{out:1,sub:'$ por cada multa reportada; sale del descuento al mensajero'}):null,
        item('Gastos fijos',-c.fijNeto,{out:1,sub:'arriendo, sueldos, servicios, créditos'}),
        (c.varNeto+c.gNeto)?item('Otros gastos del mes',-(c.varNeto+c.gNeto),{out:1}):null],'Total que salió',c.egresos)),
    h('div',{style:{fontSize:12,color:'#8a8c7d',marginTop:12,lineHeight:1.5}},'Montos sin IVA: el IVA lo cobras para el SII y se lo entregas en el F29 (más abajo). Las semanas de mensajeros que cruzan dos meses se reparten según las entregas de cada día.'));
  var avisos=[];if(c.faltan)avisos.push(c.faltan+' semana(s) sin resumen del Archivo de Pago: ábrelas en el Archivo de Pago para que el pago quede exacto, o escribe el monto a mano.');

  var avisoEl=avisos.length?h('div',{className:'ct-card',style:{background:'#fff8e6',borderColor:'#e7c97a',padding:'10px 14px'}},avisos.map(function(a,i){return h('div',{key:i,style:{fontSize:12.5,color:'#7a5a10',fontWeight:700,padding:'2px 0'}},a);})):null;

  // estado de resultados
  var row=function(l,v,o){o=o||{};return h('tr',{key:l,className:o.t?'t':''},h('td',null,l,o.sub?h('div',{style:{fontSize:11,color:SUAVE}},o.sub):null),h('td',{className:'r',style:{color:o.col||(v<0?ROJO:TXT)}},o.txt!=null?o.txt:$$(v)));};
  var sec=function(l){return h('tr',{key:'s'+l,className:'sec'},h('td',{colSpan:2},l));};
  var exTxt=c.exConDetalle?['periferia','retiros','ruleta','comision','acuerdos','manual'].filter(function(k){return c.ex[k];}).map(function(k){return ({periferia:'periferia',retiros:'retiros',ruleta:'ruleta',comision:'comisiones',acuerdos:'acuerdos',manual:'manual'})[k]+' '+$$(c.ex[k]);}).join(' · '):'';
  var pl=h('div',{className:'ct-card'},h('div',{className:'ct-h'},h('b',null,'Estado de resultados'),h('span',null,'valores netos de IVA')),
    h('table',{className:'ct-tab ct-pl'},h('tbody',null,
      sec('Ingresos'),row('Servicio de reparto',c.netoCli,{sub:c.cli.length+' clientes · '+(c.recibos?'según tus recibos de cobro':'mismo cálculo de Cobros a Clientes')}),(c.ajCli?row('Cancelados de períodos ya cobrados',c.ajCli,{sub:'devueltos después de cobrar un período pagado'}):null),row('Cobro de retiros',c.retCobro),row('Siniestros descontados a clientes',-c.sinCli),
      row('Consumo del local',c.consumo,{sub:'descontado en el pago de mensajeros'}),row('Siniestros cobrados a mensajeros',c.sinMen,{sub:'los del mes, aunque se descuenten en semanas siguientes'}),row('Multas cobradas',c.multas),row('Total ingresos',c.ingresos,{t:1}),
      sec('Egresos'),row('Pago por entregas',-c.pagoEntregas,{sub:(c.entregasMes||0).toLocaleString('es-CL')+' entregas de los días del mes (las semanas se reparten por día)'}),row('Extras a mensajeros',-c.extras,{sub:exTxt||null}),row('Comisión a operadores por multas',-c.oper,{sub:'sale de las multas descontadas a mensajeros'}),
      row('Gastos fijos',-c.fijNeto,{sub:c.fijIva?'IVA crédito '+$$(c.fijIva)+' aparte':null}),row('Gastos variables',-(c.varNeto+c.gNeto),{sub:(c.gEmp.length&&!cfg.exclGastos?c.gEmp.length+' anotados en Mis gastos':'')+(c.varIva+c.gIva?' · IVA crédito '+$$(c.varIva+c.gIva)+' aparte':'')||null}),row('Total egresos',-c.egresos,{t:1}),
      sec('Resultado'),row('Resultado operacional',c.resultado,{t:1,col:c.resultado>=0?VERDE:ROJO}),row('Margen sobre ingresos',0,{txt:pct(c.margen)}),row('Menos PPM del mes',-c.ppm),row('Resultado después de PPM',c.resultado-c.ppm,{t:1,col:c.resultado-c.ppm>=0?VERDE:ROJO}),
      (c.retPag||c.retAnt)?sec('Ganancia tributaria'+(c.retQ?' · '+c.retQ:'')):null,
      c.retAnt?row('Vuelve lo pagado en '+nomMes(mesAnt(mes)),c.retAnt,{sub:'se suma el mes siguiente de haberlo pagado'}):null,
      c.retPag?row('Pagado este mes',-c.retPag,{sub:'vuelve en '+nomMes(mesSig(mes))}):null,
      (c.retPag||c.retAnt)?row('Resultado con la ganancia tributaria',c.resultado-c.retPag+c.retAnt,{t:1,col:c.resultado-c.retPag+c.retAnt>=0?VERDE:ROJO}):null)));

  var inp=function(v,on,o){o=o||{};return h('input',{className:'ct-in'+(o.n?' n':''),value:v==null?'':v,disabled:cerr,placeholder:o.ph||'',inputMode:o.n?'numeric':undefined,onChange:function(e){on(o.n?(e.target.value===''?'':num(e.target.value)):e.target.value);},style:o.st});};
  var imp=h('div',{className:'ct-card'},h('div',{className:'ct-h'},h('b',null,'Impuestos del mes (F29)'),h('span',null,'lo que se declara y paga en el mes siguiente')),
    h('table',{className:'ct-tab'},h('tbody',null,
      row('IVA débito',c.ivaDeb,{sub:c.cli.filter(function(x){return x.pagaIva;}).length+' clientes pagan IVA (19%)'}),
      row('IVA crédito',-c.ivaCred,{sub:'gastos marcados con factura: fijos '+$$(c.fijIva)+' · variables '+$$(c.varIva+c.gIva)}),
      h('tr',{key:'rem'},h('td',null,'Remanente de crédito del mes anterior'),h('td',{className:'r'},inp(cfg.remanente,function(v){cambiar(function(n){n.cfg=n.cfg||{};n.cfg.remanente=v;});},{n:1,ph:'0'}))),
      row(c.ivaPagar>=0?'IVA del mes':'Remanente para el mes siguiente',Math.abs(c.ivaPagar),{t:1,col:c.ivaPagar>=0?ROJO:VERDE}),
      c.ivaMes>0?h('tr',{key:'ivam'},h('td',{colSpan:2},
        h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}},h('span',{style:{fontSize:12,fontWeight:800,marginRight:4}},'¿Cómo pagas el IVA?'),
          [['completo','Completo'],['postergar','Postergar todo'],['parcial','Pagar una parte']].map(function(o){var a=(cfg.iva_modo||'completo')===o[0];return h('button',{key:o[0],className:'ct-btn'+(a?' g':''),disabled:cerr,onClick:function(){cambiar(function(n){n.cfg=n.cfg||{};n.cfg.iva_modo=o[0];});}},o[1]);}),
          (cfg.iva_modo==='parcial')?h('span',{style:{display:'inline-flex',alignItems:'center',gap:6}},'pago ahora',inp(cfg.iva_parcial,function(v){cambiar(function(n){n.cfg=n.cfg||{};n.cfg.iva_parcial=v;});},{n:1,ph:'0',st:{width:120}})):null),
        h('div',{style:{fontSize:11.5,color:SUAVE,marginTop:5}},c.ivaPost?'Pagas '+$$(c.ivaHoy)+' ahora y quedan '+$$(c.ivaPost)+' postergados (por lo general se pagan en el F29 de dos meses después). Quedan anotados como deuda.':'Se paga todo el IVA en el F29.'))):null,
      c.ivaMes>0&&c.ivaPost?row('IVA que pagas ahora',c.ivaHoy,{col:ROJO}):null,
      h('tr',{key:'ivaant'},h('td',null,'IVA postergado de meses anteriores que pagas en este F29',h('div',{style:{fontSize:11,color:SUAVE}},c.prevPost?'sugerido: lo postergado en '+nomMes(mesAnt(mesAnt(mes)))+' ('+$$(c.prevPost)+')':'si postergaste IVA antes, escribe lo que vence ahora')),
        h('td',{className:'r'},inp(cfg.iva_ant!=null&&cfg.iva_ant!==''?cfg.iva_ant:(c.prevPost||''),function(v){cambiar(function(n){n.cfg=n.cfg||{};n.cfg.iva_ant=v;});},{n:1,ph:'0'}))),
      h('tr',{key:'ppm'},h('td',null,'PPM',h('div',{style:{fontSize:11,color:SUAVE}},'tasa sobre ingresos netos afectos '+$$(c.ppmBase))),h('td',{className:'r'},h('span',{style:{display:'inline-flex',alignItems:'center',gap:6}},inp(cfg.ppm,function(v){cambiar(function(n){n.cfg=n.cfg||{};n.cfg.ppm=v;});},{n:0,st:{width:64,textAlign:'right'}}),'%',h('b',{style:{minWidth:90}},$$(c.ppm))))),
      h('tr',{key:'hon'},h('td',null,'Retención boletas de honorarios',h('div',{style:{fontSize:11,color:SUAVE}},h('label',{style:{cursor:'pointer'}},h('input',{type:'checkbox',disabled:cerr,checked:cfg.hon_modo==='auto',onChange:function(e){var v=e.target.checked;cambiar(function(n){n.cfg=n.cfg||{};n.cfg.hon_modo=v?'auto':'manual';});}}),' calcular 15,25% del pago a mensajeros'))),
        h('td',{className:'r'},cfg.hon_modo==='auto'?$$(c.hon):inp(cfg.hon,function(v){cambiar(function(n){n.cfg=n.cfg||{};n.cfg.hon=v;});},{n:1,ph:'0'}))),
      row('Total a pagar en F29',c.f29,{t:1,col:ROJO}))));

  var caja=h('div',{className:'ct-card'},h('div',{className:'ct-h'},h('b',null,'Lo que te deben y lo que debes'),h('span',null,'plata pendiente al cierre del mes')),
    h('table',{className:'ct-tab'},h('tbody',null,
      sec('Te deben'),row('Clientes, cobros del mes sin pagar',c.porCobrarCli||0,{sub:'total del mes con IVA '+$$(c.cobradoCaja)+' · ya marcado pagado '+$$(c.pagadoCli||0),col:VERDE}),
      sec('Debes'),row('F29 de '+nomMes(mes)+' (se paga en '+nomMes(mesSig(mes))+')',c.f29,{col:ROJO,sub:'IVA '+$$((c.ivaHoy||0)+(c.ivaAnt||0))+' · PPM '+$$(c.ppm)+(c.hon?' · retención '+$$(c.hon):'')}),
      c.ivaPost?row('IVA postergado de este mes',c.ivaPost,{col:ROJO,sub:'queda como deuda para un F29 próximo'}):null,
      sec('Banco en '+nomMes(mes)),
      (c.bancoAb||c.bancoCg)?h(React.Fragment,null,row('Entró a la cuenta',c.bancoAb,{sub:'pagos de clientes y otros depósitos (incluye cobros de meses anteriores)'}),row('Salió de la cuenta',-c.bancoCg,{sub:'mensajeros, gastos, impuestos y todo lo demás'}),row(c.bancoAb-c.bancoCg>=0?'La cuenta creció':'La cuenta bajó',c.bancoAb-c.bancoCg,{t:1,col:c.bancoAb-c.bancoCg>=0?VERDE:ROJO,sub:'no es la ganancia: al banco entran y salen platas de otros meses'})):row('Banco',0,{txt:'sin cartola del mes',sub:'carga la cartola en Conciliación bancaria'}))));

  var tg=function(k,l,n,tot){return h('div',{className:'ct-h',style:{cursor:'pointer',marginBottom:abre[k]?12:0},onClick:function(){var o=Object.assign({},abre);o[k]=!o[k];setAbre(o);}},h('b',null,l),h('span',null,n),h('span',{style:{marginLeft:'auto',fontVariantNumeric:'tabular-nums',fontWeight:800,color:TXT,fontSize:15}},tot),h('span',{style:{fontSize:14}},abre[k]?'▾':'▸'));};
  var cliEl=h('div',{className:'ct-card'},tg('cli','Cobro a clientes',c.cli.length+' clientes · '+(c.recibos?'según tus recibos de cobro':'mismo cálculo de Cobros a Clientes'),$$(c.totalCli)),abre.cli?h('div',{className:'ct-scroll'},h('table',{className:'ct-tab'},
    h('thead',null,h('tr',null,['Cliente','IVA','Recibidos','Facturables','Neto','IVA','Siniestros','Retiros','Ajustes','Total a cobrar','Pagado','Banco'].map(function(x,i){return h('th',{key:i,style:i===1?{textAlign:'center'}:i?{textAlign:'right'}:null},x);}))),
    h('tbody',null,c.cli.map(function(x){var aj=(x.aj||0)+(x.man||0);var est=x.error?['Error',ROJO]:(x.pagado>=x.total-1&&x.total>0?['Pagado',VERDE]:(x.pagado>0?['Parcial','#b7791f']:[c.recibos?'Sin marcar':'Por cobrar',SUAVE]));
      return h('tr',{key:x.c},h('td',{style:{fontWeight:700}},x.c,x.retOff?h('div',{style:{fontSize:10.5,color:SUAVE,fontWeight:600}},'retiros no se cobran ('+$$(x.retOff)+')'):null),
      h('td',{style:{textAlign:'center',fontSize:11,fontWeight:800,color:x.pagaIva?VERDE:SUAVE}},x.pagaIva?'Sí':'No'),h('td',{className:'r'},x.rec.toLocaleString('es-CL')),h('td',{className:'r'},x.fact.toLocaleString('es-CL')),
      h('td',{className:'r'},$$(x.neto)),h('td',{className:'r'},$$(x.iva)),h('td',{className:'r',style:{color:x.sin?ROJO:SUAVE}},x.sin?'-'+$$(x.sin):'—'),h('td',{className:'r'},x.ret?$$(x.ret):'—'),h('td',{className:'r',style:{color:aj?ROJO:SUAVE}},aj?$$(aj):'—'),
      h('td',{className:'r',style:{fontWeight:800}},$$(x.total)),h('td',{className:'r'},h('span',{className:'ct-tag',style:{color:est[1],borderColor:est[1]}},est[0]),x.pagado?h('div',{style:{fontSize:11}},$$(x.pagado)):null),h('td',{className:'r',style:{color:SUAVE}},x.banco?$$(x.banco):'—'));}),
      h('tr',{className:'t'},h('td',null,'Total'),h('td',{style:{textAlign:'center'}},c.cli.filter(function(x){return x.pagaIva;}).length),h('td',{className:'r'},c.cli.reduce(function(a,x){return a+x.rec;},0).toLocaleString('es-CL')),h('td',{className:'r'},c.cli.reduce(function(a,x){return a+x.fact;},0).toLocaleString('es-CL')),h('td',{className:'r'},$$(c.netoCli)),h('td',{className:'r'},$$(c.ivaDeb)),h('td',{className:'r'},'-'+$$(c.sinCli)),h('td',{className:'r'},$$(c.retCobro)),h('td',{className:'r'},$$(c.cli.reduce(function(a,x){return a+(x.aj||0)+(x.man||0);},0))),h('td',{className:'r'},$$(c.totalCli)),h('td',{className:'r'},$$(c.pagadoCli||0)),h('td',null)))),
    h('div',{style:{fontSize:11,color:SUAVE,marginTop:8}},c.recibos?'Cada fila es el recibo que le enviaste al cliente. '+((((F||{}).cfg||{}).recibos||{}).fuente||''):'Cada fila es el mismo cobro de la tarjeta del cliente en Cobros a Clientes (período mes). Banco = abonos asignados al cliente en Conciliación, del mes y el siguiente.'+(c.retExtra||c.sinExtra?' Incluye retiros ('+$$(c.retExtra)+') o siniestros ('+$$(c.sinExtra)+') de clientes sin envíos en el mes.':''))):null);

  var semEl=h('div',{className:'ct-card'},tg('sem','Pago a mensajeros',sems.length+' semanas que terminan en el mes',$$(c.pagadoMens)),abre.sem?h('div',{className:'ct-scroll'},h('table',{className:'ct-tab'},
    h('thead',null,h('tr',null,['Semana','Fuente','Entregas','Pago entregas','Extras','Consumo','Siniestros','Multas','Total pagado','Pagados','Banco','Cerrada','Monto manual'].map(function(x,i){return h('th',{key:i,style:i>1&&i<10?{textAlign:'right'}:null},x);}))),
    h('tbody',null,c.semRows.map(function(x){return h('tr',{key:x.desde},h('td',{style:{whiteSpace:'nowrap',fontWeight:700}},dmy(x.desde)+' al '+dmy(x.hasta)),h('td',null,h(Fuente,{f:x.fuente})),h('td',{className:'r'},x.entregas?x.entregas.toLocaleString('es-CL'):'—'),
      h('td',{className:'r'},$$(x.semana)),h('td',{className:'r'},$$(x.extra),x.ivaExtra?h('div',{style:{fontSize:10.5,color:SUAVE}},'aparte IVA '+$$(x.ivaExtra)):null),h('td',{className:'r'},$$(x.consumo)),h('td',{className:'r'},$$(x.siniestros)),h('td',{className:'r'},$$(x.multas)),h('td',{className:'r',style:{fontWeight:800}},$$(x.total)),h('td',{className:'r'},x.mens?x.pagados+'/'+x.mens:'—'),
      h('td',{className:'r',style:{color:x.banco&&Math.abs(x.banco-x.total)>1?'#b7791f':SUAVE}},x.banco?$$(x.banco):'—'),h('td',{style:{textAlign:'center'}},h('span',{className:'ct-tag',style:{color:x.cerrada?VERDE:ROJO,borderColor:x.cerrada?VERDE:ROJO}},x.cerrada?'Sí':'No')),
      h('td',null,inp((cfg.semOverride||{})[x.desde],function(v){cambiar(function(n){n.cfg=n.cfg||{};n.cfg.semOverride=n.cfg.semOverride||{};if(v===''||v==null)delete n.cfg.semOverride[x.desde];else n.cfg.semOverride[x.desde]=v;});},{n:1,ph:'usar fuente',st:{width:110}})));}),
      h('tr',{className:'t'},h('td',null,'Total'),h('td',null),h('td',{className:'r'},c.entregas.toLocaleString('es-CL')),h('td',{className:'r'},$$(c.pagoEntregas)),h('td',{className:'r'},$$(c.extras)),h('td',{className:'r'},$$(c.consumo)),h('td',{className:'r'},$$(c.semRows.reduce(function(a,x){return a+(+x.siniestros||0);},0))),h('td',{className:'r'},$$(c.multas)),h('td',{className:'r'},$$(c.pagadoMens)),h('td',null),h('td',null),h('td',null),h('td',null)))),
    h('div',{style:{fontSize:11,color:SUAVE,marginTop:8}},'Si cargaste el Excel de pago de la semana en Conciliación bancaria, manda ese. Si no, la semana se trae sola del Archivo de Pago cada vez que se abre allá. Si una semana no tiene resumen, se usa lo publicado al marcar Pagado o el cierre semanal antiguo; el monto manual reemplaza todo.')):null);

  function lista(k,titulo,items,tot){if(k==='variables')return listaVar(items,tot);var add=function(){cambiar(function(n){n[k]=n[k]||[];n[k].push({id:Date.now(),concepto:'',monto:0,factura:false});});};
    return h('div',{className:'ct-card'},tg(k==='fijos'?'fij':'var',titulo,(items||[]).length+' conceptos',$$(tot)),abre[k==='fijos'?'fij':'var']?h('div',null,
      h('table',{className:'ct-tab'},h('thead',null,h('tr',null,h('th',null,'Concepto'),h('th',{style:{textAlign:'right'}},'Monto'),h('th',{style:{textAlign:'center'}},'Factura'),h('th',null))),
        h('tbody',null,(items||[]).map(function(x,i){return h('tr',{key:x.id||i},h('td',null,inp(x.concepto,function(v){cambiar(function(n){n[k][i].concepto=v;});},{ph:'Concepto'})),
          h('td',{className:'r'},(function(){var q=realFijo(c,i),poner=function(v){cambiar(function(n){n[k][i].monto=v===''?0:v;});};if(!q)return inp(x.monto,poner,{n:1});
            if(!q.exc)return h('div',null,inp(x.monto,poner,{n:1}),h('div',{style:{fontSize:11.5,fontWeight:500,color:SUAVE,marginTop:3}},'llevas '+$$(q.real)));
            return h('div',null,h('div',{style:{fontWeight:800,fontSize:15}},$$(montoFijo(c,x,i))),h('div',{style:{fontSize:11.5,fontWeight:500,color:'#b7791f'}},'real hasta hoy'),h('div',{style:{display:'flex',justifyContent:'flex-end',alignItems:'center',gap:6,marginTop:3,fontSize:11.5,fontWeight:500,color:SUAVE}},'estimado',inp(x.monto,poner,{n:1,st:{width:92,padding:'3px 7px',fontSize:12}})));})()),
          h('td',{style:{textAlign:'center'}},h('input',{type:'checkbox',disabled:cerr,checked:!!x.factura,title:'Con factura: el IVA va como crédito y el gasto se cuenta neto',onChange:function(e){var v=e.target.checked;cambiar(function(n){n[k][i].factura=v;});}})),
          h('td',{style:{textAlign:'right'}},cerr?null:h('button',{className:'ct-btn',style:{padding:'3px 9px',color:ROJO},onClick:function(){cambiar(function(n){n[k].splice(i,1);});}},'×')));}),
          h('tr',{className:'t'},h('td',null,'Total'),h('td',{className:'r'},$$(tot)),h('td',null),h('td',null)))),
      cerr?null:h('button',{className:'ct-btn g',style:{marginTop:10},onClick:add},'+ Agregar')):null);}

  function subirFoto(i,files){var fs=[].slice.call(files||[]).filter(function(f){return f&&/^image\/|pdf$/.test(f.type);});if(!fs.length)return;
    Promise.all(fs.map(function(f){var ext=(f.name&&f.name.split('.').pop())||(f.type==='application/pdf'?'pdf':'png');var ruta='cierre-variables/'+mes+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,7)+'.'+ext;
      return db.storage.from('gastos-empresa').upload(ruta,f,{contentType:f.type,upsert:false}).then(function(r){if(r.error)throw r.error;return ruta;});}))
    .then(function(rs){cambiar(function(n){var it=n.variables[i];it.fotos=(it.fotos||[]).concat(rs);});}).catch(function(e){alert('No se pudo subir: '+(e.message||e));});}
  function verFoto(ruta){db.storage.from('gastos-empresa').createSignedUrl(ruta,600).then(function(r){if(r.error){alert(r.error.message);return;}window.open(r.data.signedUrl,'_blank');});}
  function tipoSel(v,on,dis){return h('div',{style:{display:'inline-flex',borderRadius:999,border:'1px solid rgba(43,46,32,.14)',overflow:'hidden'}},[['empresa','Empresa'],['adelanto','Adelanto mío']].map(function(o){var a=(v||'empresa')===o[0];return h('button',{key:o[0],type:'button',disabled:dis,onClick:function(){on(o[0]);},style:{border:0,padding:'5px 10px',fontSize:11.5,fontWeight:800,cursor:dis?'default':'pointer',fontFamily:'inherit',background:a?(o[0]==='adelanto'?'#b7791f':'#2b2e20'):'#fff',color:a?'#fff':SUAVE}},o[1]);}));}
  function listaVar(items,tot){items=items||[];var add=function(){cambiar(function(n){n.variables=n.variables||[];n.variables.push({id:Date.now(),concepto:'',monto:0,factura:false,tipo:'empresa',fotos:[]});});};
    var gcV=gc||[];var gE=c.gEmp||[];var n=items.length+gcV.filter(function(x){return !x.descartado;}).length+gE.length;tot=(+tot||0)+(c.gBruto||0);
    var vivoG=(D&&D.mesG===mes&&D.gastos)||[];var gSoc=vivoG.filter(function(x){return x.imputacion==='socio';}),gFue=(c.gLista||[]).filter(function(x){return x.imputacion!=='socio'&&gE.indexOf(x)<0&&(x.categoria==='Adelanto a mensajero'||x.categoria==='Impuestos y SII'||x.categoria===CAT_RET);});
    var porF=function(a,b){return String(a.fecha).localeCompare(String(b.fecha))||(a.id||0)-(b.id||0);};var sm=function(L){return L.reduce(function(a,x){return a+(+x.monto||0);},0);};
    var grupos=[];(function(){var m={};gE.forEach(function(x){var k=nomG(x.categoria);(m[k]=m[k]||[]).push(x);});Object.keys(m).sort(function(a,b){return sm(m[b])-sm(m[a]);}).forEach(function(k){grupos.push(['g:'+k,k,m[k],true]);});})();
    var filasG=function(g,fuera){var k=g[0],L=g[2].slice().sort(porF),ab=gAb[k]!=null?gAb[k]:g[3];var falta=L.filter(function(x){return !respG(x).length;}).length;
      var cab=h('tr',{key:k,onClick:function(){setGAb(function(o){var n=Object.assign({},o);n[k]=!ab;return n;});},style:{cursor:'pointer',background:fuera?'#fbf6ea':'#f8f5ec'}},h('td',{colSpan:2,style:{fontWeight:800}},h('span',{style:{display:'inline-block',width:16,color:SUAVE}},ab?'▾':'▸'),g[1],h('span',{style:{fontWeight:600,color:SUAVE,fontSize:12,marginLeft:8}},L.length),g[4]?h('div',{style:{fontWeight:500,fontSize:11.5,color:SUAVE,paddingLeft:16}},g[4]):null),h('td',{className:'r',style:{fontWeight:800,color:fuera?'#b7791f':TXT}},$$(sm(L))),h('td',null),h('td',{style:{fontSize:11.5,color:falta?'#b7791f':VERDE,whiteSpace:'nowrap'}},falta?falta+' sin respaldo':'Todo con respaldo'),h('td',null));
      return [cab].concat(ab?L.map(function(x){var R=respG(x);return h('tr',{key:k+x.id,onClick:function(){if(x.id)setFichaG(x);},style:{cursor:x.id?'pointer':'default'}},h('td',null,h('div',{style:{fontWeight:700,paddingLeft:16}},titG(x)),h('div',{style:{fontSize:11.5,color:SUAVE,paddingLeft:16}},infoG(x))),
        h('td',null,h('span',{className:'ct-tag',style:{color:x.imputacion==='socio'?'#b7791f':x.categoria==='Adelanto a mensajero'?'#3b6ea5':TXT,borderColor:'rgba(43,46,32,.16)'}},x.imputacion==='socio'?(x.categoria==='Socio Luis Trompiz'?'Socio':nomG(x.categoria)+' mío'):x.categoria==='Adelanto a mensajero'?'Adelanto a mensajero':'Empresa')),
        h('td',{className:'r'},$$(x.monto)),h('td',{style:{textAlign:'center',fontSize:12}},x.tipo_doc==='factura'?h(React.Fragment,null,h('b',{style:{color:VERDE}},'Sí'),x.iva!=null?h('div',{style:{fontSize:11,color:SUAVE,whiteSpace:'nowrap'}},'IVA '+$$(x.iva)):null):h('span',{style:{color:SUAVE}},'No')),
        h('td',null,x.id?h('button',{type:'button',className:'ct-btn',style:{padding:'4px 11px',fontSize:11.5,color:R.length?TXT:'#b7791f',borderColor:R.length?'rgba(43,46,32,.12)':'rgba(183,121,31,.5)'},onClick:function(e){e.stopPropagation();setFichaG(x);}},R.length?R.join(' · '):'Falta respaldo'):null),h('td',null));}):[]);};
    var totTxt=$$(tot)+(c.adel?' · adelantos '+$$(c.adel):'');
    return h('div',{className:'ct-card'},tg('var','Gastos variables',n+' conceptos',totTxt),abre['var']?h('div',null,
      h('div',{className:'ct-scroll'},h('table',{className:'ct-tab'},h('thead',null,h('tr',null,h('th',null,'Concepto'),h('th',null,'Tipo'),h('th',{style:{textAlign:'right'}},'Monto'),h('th',{style:{textAlign:'center'}},'Factura'),h('th',null,'Respaldo'),h('th',null))),
        h('tbody',null,items.map(function(x,i){var fotos=x.fotos||[];return h('tr',{key:x.id||i},
          h('td',null,inp(x.concepto,function(v){cambiar(function(n){n.variables[i].concepto=v;});},{ph:'Concepto'})),
          h('td',null,tipoSel(x.tipo,function(v){cambiar(function(n){n.variables[i].tipo=v;});},cerr)),
          h('td',{className:'r'},inp(x.monto,function(v){cambiar(function(n){n.variables[i].monto=v===''?0:v;});},{n:1})),
          h('td',{style:{textAlign:'center'}},h('input',{type:'checkbox',disabled:cerr||x.tipo==='adelanto',checked:!!x.factura&&x.tipo!=='adelanto',title:'Con factura: el IVA va como crédito y el gasto se cuenta neto',onChange:function(e){var v=e.target.checked;cambiar(function(n){n.variables[i].factura=v;});}})),
          h('td',null,h('div',{style:{display:'flex',gap:5,flexWrap:'wrap',alignItems:'center'}},
            fotos.map(function(f,k){return h('span',{key:f,style:{display:'inline-flex',alignItems:'center',gap:2}},h('button',{type:'button',className:'ct-btn',style:{padding:'3px 9px',fontSize:11},onClick:function(){verFoto(f);}},'Ver '+(k+1)),cerr?null:h('button',{type:'button',title:'Quitar',className:'ct-btn',style:{padding:'3px 7px',fontSize:11,color:ROJO},onClick:function(){cambiar(function(n){n.variables[i].fotos=(n.variables[i].fotos||[]).filter(function(z){return z!==f;});});}},'×'));}),
            cerr?null:h('label',{className:'ct-btn',style:{padding:'3px 10px',fontSize:11,cursor:'pointer'}},'Subir',h('input',{type:'file',accept:'image/*,application/pdf',multiple:true,style:{display:'none'},onChange:function(e){subirFoto(i,e.target.files);e.target.value='';}})),
            cerr?null:h('input',{placeholder:'o pega aquí (Ctrl+V)',onPaste:function(e){var fs=[].slice.call((e.clipboardData&&e.clipboardData.files)||[]);if(fs.length){e.preventDefault();subirFoto(i,fs);}},onChange:function(){},value:'',style:{width:120,fontSize:11,padding:'4px 8px',borderRadius:999,border:'1px dashed rgba(43,46,32,.25)',background:'transparent',fontFamily:'inherit'}}))),
          h('td',{style:{textAlign:'right'}},cerr?null:h('button',{className:'ct-btn',style:{padding:'3px 9px',color:ROJO},onClick:function(){cambiar(function(n){n.variables.splice(i,1);});}},'×')));}),
        gcV.map(function(x){var off=x.descartado;return h('tr',{key:'gc'+x.id,style:{opacity:off?0.45:1}},
          h('td',null,h('div',{style:{fontWeight:700}},x.concepto),h('div',{style:{fontSize:11,color:SUAVE}},'Registrado desde el correo · '+dmy(x.fecha)+(x.monto_original&&x.moneda_original&&x.moneda_original!=='CLP'?' · '+x.moneda_original+' '+x.monto_original:'')+(x.cuenta_correo?' · '+x.cuenta_correo:''))),
          h('td',null,tipoSel(x.tipo,function(v){gcCambiar(x.id,{tipo:v});},cerr||off)),
          h('td',{className:'r',style:{fontWeight:700}},$$(x.monto)),
          h('td',{style:{textAlign:'center'}},h('input',{type:'checkbox',disabled:cerr||off||x.tipo==='adelanto',checked:!!x.factura&&x.tipo!=='adelanto',onChange:function(e){gcCambiar(x.id,{factura:e.target.checked});}})),
          h('td',{style:{fontSize:11,color:SUAVE}},'Correo'),
          h('td',{style:{textAlign:'right'}},cerr?null:h('button',{className:'ct-btn',style:{padding:'3px 9px',fontSize:11},onClick:function(){gcCambiar(x.id,{descartado:!off});}},off?'Volver a contar':'No contar')));}),
        grupos.map(function(g){return filasG(g);}),
        cfg.exclGastos?null:(c.cub||[]).map(function(q){return h('tr',{key:'cub'+q.n},h('td',{colSpan:2},h('div',{style:{fontWeight:700}},'Ya está en Gastos fijos: '+q.n.toLowerCase()),h('div',{style:{fontSize:11.5,color:SUAVE}},'Se cuenta allá · estimado '+$$(q.fijo)+(q.real>q.fijo?', te pasaste '+$$(q.real-q.fijo):', dentro del estimado'))),h('td',{className:'r',style:{color:VERDE}},'-'+$$(q.cub)),h('td',null),h('td',null),h('td',null));}),
        h('tr',{className:'t'},h('td',{colSpan:2},'Total gasto de la empresa'),h('td',{className:'r'},$$(tot)),h('td',null),h('td',null),h('td',null)),
        gSoc.length?filasG(['adel','Tus adelantos y cobros',gSoc,false,'No son gasto de la empresa: salen de tu sueldo o tu ganancia'],true):null,
        gFue.length?filasG(['fuera','Adelantos a mensajeros, impuestos y pagos con retorno',gFue,false,'No se suman aquí: van en el pago al mensajero o en el F29'],true):null,
        (c.adel&&!gSoc.length)?h('tr',{className:'t'},h('td',{style:{color:'#b7791f'}},'Total adelantos tuyos'),h('td',null),h('td',{className:'r',style:{color:'#b7791f'}},$$(c.adel)),h('td',null),h('td',null),h('td',null)):null))),
      gE.length?h('label',{style:{display:'inline-flex',alignItems:'center',gap:6,fontSize:12.5,color:SUAVE,marginTop:10,cursor:cerr?'default':'pointer'}},h('input',{type:'checkbox',disabled:cerr,checked:!cfg.exclGastos,onChange:function(e){var v=!e.target.checked;cambiar(function(n){n.cfg=n.cfg||{};n.cfg.exclGastos=v;});}}),'Contar en el cierre lo anotado en Mis gastos'):null,
      !n&&!vivoG.length&&!cargando?h('div',{style:{marginTop:10,padding:'12px 14px',borderRadius:14,background:'#f6f1e2',fontSize:13,lineHeight:1.5}},'En '+nomMes(mes)+' no hay nada anotado en Mis gastos. Lo que envíes con fecha de ese mes aparece aquí solo.',ultMes&&ultMes!==mes?h('div',{style:{marginTop:8}},h('button',{type:'button',className:'ct-btn',onClick:function(){setMes(ultMes);}},'Ver '+nomMes(ultMes)+', donde está lo último que enviaste')):null):null,
      (c.adel||c.sueldoCob)?h('div',{style:{marginTop:12,padding:'12px 14px',borderRadius:14,background:'#fbf3e2',border:'1px solid rgba(183,121,31,.3)',fontSize:12.5,lineHeight:1.6}},
        h('div',{style:{fontWeight:800,fontSize:13.5,marginBottom:4}},'Tus adelantos del mes'),
        c.sueldoLuis?h('div',null,'Sueldo '+$$(c.sueldoLuis)+' − adelantos '+$$(c.adelSueldo)+(c.sueldoCob?' − ya cobrado '+$$(c.sueldoCob):'')+' = ',h('b',null,(c.sueldoLuis-c.adelSueldo-(c.sueldoCob||0))<0?$$(c.adelSueldo+c.sueldoCob-c.sueldoLuis)+' cobrado de más':$$(c.sueldoLuis-c.adelSueldo-(c.sueldoCob||0))+' por pagarte')):h('div',null,'No hay un sueldo tuyo en Gastos fijos este mes.'),
        c.adelGan?h('div',null,'Se descuentan de tu ganancia: ',h('b',{style:{color:ROJO}},$$(c.adelGan)),' · ganancia después de PPM ',h('b',null,$$(c.resultado-c.ppm-c.adelGan))):null,
        h('div',{style:{fontSize:11,color:SUAVE,marginTop:4}},'Los adelantos no se cuentan como gasto de la empresa: son parte de tu sueldo o de tu ganancia.')):null,
      cerr?null:h('button',{className:'ct-btn g',style:{marginTop:10},onClick:add},'+ Agregar')):null);}

  var socEl=c.adelSoc?h('div',{style:{marginBottom:10,padding:'12px 14px',borderRadius:14,background:'#fbf3e2',border:'1px solid rgba(183,121,31,.3)',fontSize:13}},h('b',null,'Enviado al socio Luis Trompiz: '+$$(c.adelSoc)),h('div',{style:{fontSize:11.5,color:SUAVE,marginTop:2}},'No es gasto de la empresa ni sale de tu sueldo. Va a cuenta de su ganancia.')):null;
  var notas=h('div',{className:'ct-card'},h('div',{className:'ct-h'},h('b',null,'Notas del cierre')),h('textarea',{className:'ct-in',rows:3,disabled:cerr,value:F.notas||'',placeholder:'Observaciones del mes, pendientes, acuerdos…',onChange:function(e){var v=e.target.value;cambiar(function(n){n.notas=v;});}}));

  return h('div',{className:'ct-wrap'},h('style',null,css),hdr,panelEl,snapEl,hero,simpleEl,chkEl,avisoEl,
    h('div',{className:'ct-grid2'},pl,h('div',null,imp,caja)),
    cliEl,semEl,
    lista('fijos','Gastos fijos',F.fijos,c.fijBruto),lista('variables','Gastos variables',F.variables,c.varBruto),
    socEl,notas,fichaG?h(FichaGasto,{key:fichaG.id,x:(D&&D.gastos||[]).find(function(y){return y.id===fichaG.id;})||fichaG,mes:mes,toast:toast,onClose:function(){setFichaG(null);},onCambio:function(id,o){setD(function(d){return d?Object.assign({},d,{gastos:d.gastos.map(function(y){return y.id===id?Object.assign({},y,o):y;})}):d;});}}):null);
}
window.CierreTotal=CierreTotal;
})();
