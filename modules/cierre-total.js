// Cierre de Mes (11-12-2026): totalizador del mes con todo lo que entra y sale.
// Fuentes (todo se lee, nada se escribe salvo la fila del mes en cierre_mes):
//  - Cobro a clientes: rpc cierre_cobros (misma regla que Cobros a Clientes: envíos despachados en el mes,
//    facturables = entregado/en ruta/en bodega/reprogramado/por fecha; tipo Colina/PH/10kg/18kg/sección).
//  - Siniestros descontados a clientes (descontado_cliente, fecha del siniestro en el mes).
//  - Cobro de retiros (retiros.cobro, fecha en el mes).
//  - Pago a mensajeros: semanas lunes-domingo que TERMINAN en el mes. Fuente por semana: resumen guardado por
//    el Archivo de Pago -> si no, lo publicado al marcar Pagado -> si no, cierres semanales antiguos. Editable.
//  - Pago a operadores por firmas (soporte_firmas_pagos), gastos registrados (gastos_empresa), cartola (movimientos_banco).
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
function mesAnt(m){var y=+m.slice(0,4),mm=+m.slice(5,7)-1;if(mm<1){mm=12;y--;}return y+'-'+String(mm).padStart(2,'0');}
function nomMes(m){return MESES[+m.slice(5,7)-1]+' '+m.slice(0,4);}
function norm(s){return String(s||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();}
function num(v){var x=String(v==null?'':v).replace(/[^\d-]/g,'');return x===''||x==='-'?0:+x;}
function semanasDelMes(m){var ini=m+'-01',fin=finMes(m);var d=new Date(ini+'T12:00:00');var dow=(d.getDay()+6)%7;var lun=addD(ini,-dow);var out=[];
  for(var l=lun;l<=fin;l=addD(l,7)){var dom=addD(l,6);if(dom>=ini&&dom<=fin)out.push({desde:l,hasta:dom});}return out;}
function todo(q){var out=[];function pag(i){return q().range(i,i+999).then(function(r){if(r.error)throw r.error;out=out.concat(r.data||[]);return (r.data||[]).length===1000?pag(i+1000):out;});}return pag(0);}
function cargarDoc(){if(window.__docPDF)return Promise.resolve(window.__docPDF);var ld=window.loadScriptOnce;return ld?ld('doc-pdf','modules/doc-pdf.js').then(function(){return window.__docPDF;}):Promise.reject(new Error('sin cargador'));}

var css='.ct-wrap{color:'+TXT+'}.ct-card{background:linear-gradient(180deg,#fffdf7,#fbf6ea);border:1px solid '+BD+';border-radius:18px;box-shadow:0 1px 0 #fff inset,0 18px 34px -26px rgba(43,46,32,.45);padding:16px 18px;margin-bottom:16px;min-width:0}'
 +'.ct-h{display:flex;align-items:center;gap:10px;margin-bottom:12px}.ct-h b{font-family:"Bebas Neue",sans-serif;font-size:21px;letter-spacing:1.2px;color:'+TXT+'}.ct-h span{font-size:11.5px;color:'+SUAVE+'}'
 +'.ct-tab{width:100%;border-collapse:collapse;font-size:12.5px}.ct-tab th{font-size:10px;letter-spacing:1px;text-transform:uppercase;color:'+SUAVE+';text-align:left;padding:7px 8px;border-bottom:1px solid '+BD+';white-space:nowrap}'
 +'.ct-tab td{padding:6px 8px;border-bottom:1px dashed rgba(200,168,75,.2);vertical-align:middle}.ct-tab .r{text-align:right;font-family:"JetBrains Mono",monospace;white-space:nowrap}'
 +'.ct-tab tr.t td{font-weight:800;border-top:2px solid '+ORO+';border-bottom:none;background:#f5efdd}.ct-scroll{overflow-x:auto}'
 +'.ct-in{border:1px solid '+BD+';background:#fff;border-radius:8px;padding:5px 8px;font-family:inherit;font-size:12.5px;color:'+TXT+';min-width:0;width:100%;box-sizing:border-box}.ct-in.n{text-align:right;font-family:"JetBrains Mono",monospace;max-width:130px}'
 +'.ct-btn{border:1px solid '+BD+';background:#fff;color:'+TXT+';border-radius:9px;padding:7px 12px;font-weight:800;font-size:12px;cursor:pointer;font-family:inherit;white-space:nowrap}.ct-btn.g{background:linear-gradient(135deg,#f7dd8c,#d9b553);border-color:#c8a84b;color:#2a2310}.ct-btn:disabled{opacity:.5;cursor:default}'
 +'.ct-tag{display:inline-block;font-size:9.5px;font-weight:800;letter-spacing:.5px;padding:1px 7px;border-radius:999px;border:1px solid;white-space:nowrap}'
 +'.ct-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr));gap:16px}'
 +'.ct-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:10px}'
 +'.ct-k{border-radius:14px;padding:12px 14px;background:rgba(255,255,255,.06);border:1px solid rgba(232,199,102,.22)}.ct-k small{display:block;font-size:9.5px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:rgba(243,236,214,.65)}.ct-k b{display:block;font-family:"Bebas Neue",sans-serif;font-size:28px;line-height:1.1;letter-spacing:.5px}.ct-k i{font-style:normal;font-size:11px;color:rgba(243,236,214,.6)}'
 +'.ct-pl td{padding:7px 8px}.ct-pl .sec td{font-size:10px;letter-spacing:1.3px;text-transform:uppercase;font-weight:800;color:'+SUAVE+';padding-top:14px;border-bottom:1px solid '+BD+'}'
 +'.ct-bar{height:10px;border-radius:6px;background:rgba(0,0,0,.06);overflow:hidden;display:flex}';

function Fuente(p){var c={archivo:['Archivo de Pago','#1f8f86'],publicado:['Publicado','#5b6ee1'],antiguo:['Cierre semanal antiguo','#a15c00'],manual:['Manual','#b03030'],ninguna:['Sin datos','#9aa5b1']}[p.f]||['?','#999'];
  return h('span',{className:'ct-tag',style:{color:c[1],borderColor:c[1]+'66',background:c[1]+'12'}},c[0]);}

function CierreTotal(p){
  var toast=p.toast||function(){};
  var _m=useState(function(){try{return localStorage.getItem('cierre_total_mes')||hoyCL().slice(0,7);}catch(e){return hoyCL().slice(0,7);}}),mes=_m[0],setMes=_m[1];
  var _d=useState(null),D=_d[0],setD=_d[1];var _c=useState(false),cargando=_c[0],setCargando=_c[1];var _r=useState(0),rec=_r[0],setRec=_r[1];
  var _f=useState(null),F=_f[0],setF=_f[1];var _g=useState(''),guard=_g[0],setGuard=_g[1];var tG=useRef(null),listo=useRef(false);
  var _v=useState({cli:false,sem:true,fij:true,var:true}),abre=_v[0],setAbre=_v[1];
  useEffect(function(){try{localStorage.setItem('cierre_total_mes',mes);}catch(e){}},[mes]);
  var desde=mes+'-01',hasta=finMes(mes),sems=semanasDelMes(mes);

  // fila editable del mes
  useEffect(function(){var vivo=true;listo.current=false;setF(null);
    db.from('cierre_mes').select('*').eq('mes',mes).maybeSingle().then(function(r){if(!vivo)return;
      if(r.data){setF(r.data);setTimeout(function(){listo.current=true;},0);return;}
      // mes nuevo: copia gastos fijos del último mes guardado (o del cierre antiguo)
      return db.from('cierre_mes').select('fijos,cfg').lt('mes',mes).order('mes',{ascending:false}).limit(1).then(function(q){
        var prev=(q.data||[])[0];if(prev){return {fijos:prev.fijos||[],cfg:{ppm:(prev.cfg||{}).ppm,factor_hon:(prev.cfg||{}).factor_hon}};}
        return db.from('cierres_mensuales').select('data').order('updated_at',{ascending:false}).limit(1).then(function(o){var gf=(((o.data||[])[0]||{}).data||{}).gastosFijos||[];
          return {fijos:gf.filter(function(x){return x&&x.concepto;}).map(function(x,i){return {id:i+1,concepto:x.concepto,monto:+x.monto||0,factura:false};}),cfg:{}};});
      }).then(function(base){if(!vivo)return;setF({mes:mes,fijos:base.fijos,variables:[],cfg:Object.assign({ppm:0.25},base.cfg||{}),notas:'',cerrado:false,_nuevo:true});setTimeout(function(){listo.current=true;},0);});
    });return function(){vivo=false;};},[mes]);
  function cambiar(fn){setF(function(o){var n=JSON.parse(JSON.stringify(o||{}));fn(n);delete n._nuevo;
    if(listo.current){clearTimeout(tG.current);setGuard('Guardando…');tG.current=setTimeout(function(){
      db.from('cierre_mes').upsert({mes:mes,fijos:n.fijos||[],variables:n.variables||[],cfg:n.cfg||{},notas:n.notas||'',cerrado:!!n.cerrado,updated_at:new Date().toISOString()},{onConflict:'mes'}).then(function(r){setGuard(r.error?'No se guardó: '+r.error.message:'Guardado');});},700);}
    return n;});}

  // datos del mes
  useEffect(function(){var vivo=true;setCargando(true);
    var lunes=sems.map(function(s){return s.desde;});
    Promise.all([
      db.rpc('cierre_cobros',{p_desde:desde,p_hasta:hasta}),
      todo(function(){return db.from('siniestros').select('codigo,cliente,descontado_cliente,descontado_cliente_valor,fecha_siniestro,descartado').gte('fecha_siniestro',desde).lte('fecha_siniestro',hasta).eq('descontado_cliente',true);}),
      todo(function(){return db.from('retiros').select('cliente,cobro,pago_mensajero,fecha').gte('fecha',desde).lte('fecha',hasta);}),
      lunes.length?db.from('archivo_pago_semana').select('semana,resumen').in('semana',lunes):Promise.resolve({data:[]}),
      lunes.length?db.from('pagos_publicados').select('semana,total,pagado').in('semana',lunes):Promise.resolve({data:[]}),
      lunes.length?db.from('cierres_semanales').select('fecha_inicio,total_pagado,pago_bruto,extra,consumo,adelanto,envios').in('fecha_inicio',lunes):Promise.resolve({data:[]}),
      db.from('soporte_firmas_pagos').select('operador,desde,hasta,firmas,monto_firmas,sueldo,total').gte('hasta',desde).lte('hasta',hasta),
      db.from('gastos_empresa').select('fecha,monto,categoria,proveedor,tipo_doc,imputacion,descripcion').gte('fecha',desde).lte('fecha',hasta),
      todo(function(){return db.from('movimientos_banco').select('fecha,monto,tipo').gte('fecha',desde).lte('fecha',hasta);})
    ]).then(function(r){if(!vivo)return;
      if(r[0].error)throw r[0].error;
      setD({cobros:r[0].data||[],sinCli:r[1]||[],retiros:r[2]||[],arch:r[3].data||[],pub:r[4].data||[],ant:r[5].data||[],oper:r[6].data||[],gastos:r[7].data||[],banco:r[8]||[]});setCargando(false);
    }).catch(function(e){if(vivo){setCargando(false);toast('No se pudo cargar el cierre: '+(e.message||e));}});
    return function(){vivo=false;};},[mes,rec]);

  var C=useMemo(function(){if(!D||!F)return null;var cfg=F.cfg||{};
    // clientes
    var ivaOv=cfg.iva||{};var cli=D.cobros.filter(function(x){return x.cliente&&+x.neto>0||+x.recibidos>0;}).map(function(x){var neto=Math.round(+x.neto||0);var pi=ivaOv[x.cliente]!=null?!!ivaOv[x.cliente]:!!x.paga_iva;var iva=pi?Math.round(neto*0.19):0;
      return {c:x.cliente,rec:+x.recibidos,ent:+x.entregados,fact:(+x.recibidos)-(+x.no_facturables),neto:neto,iva:iva,total:neto+iva,pagaIva:pi,ivaFicha:!!x.paga_iva,sin:0,ret:0};});
    var cM={};cli.forEach(function(x){cM[norm(x.c)]=x;});
    var sinCli=0;D.sinCli.forEach(function(s){if(s.descartado)return;var v=+s.descontado_cliente_valor||0;sinCli+=v;var o=cM[norm(s.cliente)];if(o)o.sin+=v;});
    var retCobro=0,retPago=0;D.retiros.forEach(function(x){retCobro+=+x.cobro||0;retPago+=+x.pago_mensajero||0;var o=cM[norm(x.cliente)];if(o)o.ret+=+x.cobro||0;});
    cli.sort(function(a,b){return b.total-a.total;});
    var netoCli=cli.reduce(function(a,x){return a+x.neto;},0),ivaDeb=cli.reduce(function(a,x){return a+x.iva;},0);
    // semanas
    var ov=cfg.semOverride||{};
    var semRows=sems.map(function(s){var ar=(D.arch.find(function(x){return x.semana===s.desde;})||{}).resumen;var pub=D.pub.filter(function(x){return x.semana===s.desde;});var an=D.ant.filter(function(x){return x.fecha_inicio===s.desde;});
      var o={desde:s.desde,hasta:s.hasta,fuente:'ninguna',entregas:0,semana:0,extra:0,consumo:0,siniestros:0,multas:0,descuento:0,total:0,ex:null,mens:0,pagados:0};
      if(ar&&ar.tot){var t=ar.tot;Object.assign(o,{fuente:'archivo',entregas:t.n||0,semana:t.semana||0,extra:t.extra||0,consumo:t.consumo||0,siniestros:t.siniestros||0,multas:t.multas||0,descuento:t.descuento||0,total:t.total||0,ex:ar.extras||null,mens:ar.mensajeros||0,pagados:ar.pagados||0});}
      else if(pub.length){var tp=pub.reduce(function(a,x){return a+(+x.total||0);},0);Object.assign(o,{fuente:'publicado',total:tp,semana:tp,mens:pub.length,pagados:pub.filter(function(x){return x.pagado;}).length});}
      else if(an.length){var g=function(k){return an.reduce(function(a,x){return a+(+x[k]||0);},0);};Object.assign(o,{fuente:'antiguo',entregas:g('envios'),semana:g('pago_bruto'),extra:g('extra'),consumo:g('consumo'),descuento:g('adelanto'),total:g('total_pagado'),mens:an.length});}
      if(ov[s.desde]!=null&&ov[s.desde]!==''){var m=+ov[s.desde];o.fuente='manual';o.total=m;if(!o.semana)o.semana=m;}
      return o;});
    var S=function(k){return semRows.reduce(function(a,x){return a+(+x[k]||0);},0);};
    var pagoEntregas=S('semana'),extras=S('extra'),consumo=S('consumo'),sinMen=S('siniestros'),multas=S('multas'),pagadoMens=S('total');
    var ex={periferia:0,comision:0,retiros:0,acuerdos:0,ruleta:0,manual:0},exConDetalle=0;semRows.forEach(function(x){if(x.ex){Object.keys(ex).forEach(function(k){ex[k]+=x.ex[k]||0;});exConDetalle+=x.extra;}});
    // operadores, gastos
    var oper=D.oper.reduce(function(a,x){return a+(+x.monto_firmas||0);},0);
    var gEmp=D.gastos.filter(function(x){return x.imputacion!=='socio'&&x.categoria!=='Adelanto a mensajero';});
    var gSocio=D.gastos.filter(function(x){return x.imputacion==='socio';}).reduce(function(a,x){return a+(+x.monto||0);},0);
    var excl=cfg.exclGastos?true:false;
    var neto=function(m,f){return f?Math.round(m/1.19):m;};var ivaDe=function(m,f){return f?m-Math.round(m/1.19):0;};
    var fij=(F.fijos||[]),vari=(F.variables||[]);
    var fijBruto=fij.reduce(function(a,x){return a+(+x.monto||0);},0),fijNeto=fij.reduce(function(a,x){return a+neto(+x.monto||0,x.factura);},0),fijIva=fijBruto-fijNeto;
    var varBruto=vari.reduce(function(a,x){return a+(+x.monto||0);},0),varNeto=vari.reduce(function(a,x){return a+neto(+x.monto||0,x.factura);},0),varIva=varBruto-varNeto;
    var gBruto=excl?0:gEmp.reduce(function(a,x){return a+(+x.monto||0);},0),gIva=excl?0:gEmp.reduce(function(a,x){return a+ivaDe(+x.monto||0,x.tipo_doc==='factura');},0),gNeto=gBruto-gIva;
    // estado de resultados
    var ingresos=netoCli+retCobro-sinCli+consumo+sinMen+multas;
    var costoMens=pagoEntregas+extras;
    var egresos=costoMens+oper+fijNeto+varNeto+gNeto;
    var resultado=ingresos-egresos;
    // impuestos
    var ivaCred=fijIva+varIva+gIva;var rem=+cfg.remanente||0;var ivaPagar=ivaDeb-ivaCred-rem;
    var ppmBase=netoCli+retCobro-sinCli;var ppm=Math.round(ppmBase*(+cfg.ppm||0)/100);
    var hon=cfg.hon_modo==='auto'?Math.round(costoMens*0.1525):(+cfg.hon||0);
    var f29=Math.max(0,ivaPagar)+ppm+hon;
    // caja
    var cobradoCaja=netoCli+ivaDeb-sinCli+retCobro;var salidas=pagadoMens+oper+fijBruto+varBruto+gBruto+f29;var caja=cobradoCaja-salidas;
    var ab=D.banco.filter(function(x){return x.tipo==='abono';}).reduce(function(a,x){return a+(+x.monto||0);},0),cg=D.banco.filter(function(x){return x.tipo==='cargo';}).reduce(function(a,x){return a+(+x.monto||0);},0);
    var cats={};gEmp.forEach(function(x){cats[x.categoria||'Sin categoría']=(cats[x.categoria||'Sin categoría']||0)+(+x.monto||0);});
    return {cli:cli,netoCli:netoCli,ivaDeb:ivaDeb,sinCli:sinCli,retCobro:retCobro,retPago:retPago,semRows:semRows,pagoEntregas:pagoEntregas,extras:extras,ex:ex,exConDetalle:exConDetalle,consumo:consumo,sinMen:sinMen,multas:multas,pagadoMens:pagadoMens,
      oper:oper,gEmp:gEmp,gSocio:gSocio,gBruto:gBruto,gNeto:gNeto,gIva:gIva,fijBruto:fijBruto,fijNeto:fijNeto,fijIva:fijIva,varBruto:varBruto,varNeto:varNeto,varIva:varIva,
      ingresos:ingresos,costoMens:costoMens,egresos:egresos,resultado:resultado,margen:ingresos?resultado/ingresos:0,ivaCred:ivaCred,rem:rem,ivaPagar:ivaPagar,ppmBase:ppmBase,ppm:ppm,hon:hon,f29:f29,
      cobradoCaja:cobradoCaja,salidas:salidas,caja:caja,bancoAb:ab,bancoCg:cg,cats:cats,entregas:S('entregas'),faltan:semRows.filter(function(x){return x.fuente==='ninguna'||x.fuente==='antiguo';}).length};
  },[D,F]);

  // ---------- exportar ----------
  function plFilas(){var c=C;return [
    ['INGRESOS',null],['Servicio de reparto (neto, '+c.cli.length+' clientes)',c.netoCli],['Cobro de retiros',c.retCobro],['Siniestros descontados a clientes',-c.sinCli],['Consumo del local descontado a mensajeros',c.consumo],['Siniestros cobrados a mensajeros',c.sinMen],['Multas cobradas',c.multas],['Total ingresos netos',c.ingresos,1],
    ['EGRESOS',null],['Pago por entregas a mensajeros',-c.pagoEntregas],['Extras a mensajeros (periferia, retiros, ruleta, comisiones, acuerdos)',-c.extras],['Operadores (pago por firmas)',-c.oper],['Gastos fijos (neto)',-c.fijNeto],['Gastos variables (neto)',-c.varNeto],['Gastos registrados en Conciliación (neto)',-c.gNeto],['Total egresos',-c.egresos,1],
    ['RESULTADO',null],['Resultado operacional del mes',c.resultado,1],['Margen sobre ingresos',null,0,pct(c.margen)]];}
  function exportar(fmt){if(!C)return;var c=C,tit='Cierre de mes '+nomMes(mes);
    if(fmt==='xlsx'){if(!A.exportToExcel){toast('Excel no disponible');return;}
      A.exportToExcel('Cierre_'+mes,[
        {name:'Estado de resultados',headers:['Concepto','Monto'],rows:plFilas().map(function(r){return [r[0],r[3]!=null?r[3]:(r[1]==null?'':Math.round(r[1]))];})},
        {name:'Impuestos F29',headers:['Concepto','Monto'],rows:[['IVA débito (clientes)',c.ivaDeb],['IVA crédito (gastos con factura)',-c.ivaCred],['Remanente mes anterior',-c.rem],['IVA a pagar',Math.max(0,c.ivaPagar)],['PPM ('+((F.cfg||{}).ppm||0)+'% sobre '+$$(c.ppmBase)+')',c.ppm],['Retención boletas de honorarios',c.hon],['Total F29',c.f29]]},
        {name:'Clientes',headers:['Cliente','Recibidos','Facturables','Neto','IVA','Total','Siniestros descontados','Retiros'],rows:c.cli.map(function(x){return [x.c,x.rec,x.fact,x.neto,x.iva,x.total,x.sin,x.ret];}),totalsRow:['TOTAL','','',c.netoCli,c.ivaDeb,c.netoCli+c.ivaDeb,c.sinCli,c.retCobro]},
        {name:'Mensajeros por semana',headers:['Semana','Fuente','Entregas','Pago por entregas','Extras','Consumo','Siniestros','Multas','Total pagado'],rows:c.semRows.map(function(x){return [dmy(x.desde)+' al '+dmy(x.hasta),x.fuente,x.entregas,x.semana,x.extra,x.consumo,x.siniestros,x.multas,x.total];}),totalsRow:['TOTAL','',c.entregas,c.pagoEntregas,c.extras,c.consumo,c.sinMen,c.multas,c.pagadoMens]},
        {name:'Gastos',headers:['Tipo','Concepto','Monto','Con factura'],rows:(F.fijos||[]).map(function(x){return ['Fijo',x.concepto,+x.monto||0,x.factura?'Sí':'No'];}).concat((F.variables||[]).map(function(x){return ['Variable',x.concepto,+x.monto||0,x.factura?'Sí':'No'];})).concat(c.gEmp.map(function(x){return ['Registrado '+dmy(x.fecha),(x.categoria||'')+' · '+(x.proveedor||x.descripcion||''),+x.monto||0,x.tipo_doc==='factura'?'Sí':'No'];}))}
      ]);return;}
    var w=window.open('','_blank');
    cargarDoc().then(function(Dd){var e=Dd.esc,R='text-align:right;font-family:JetBrains Mono,monospace;white-space:nowrap',TS='font-weight:800;background:#F5F0E0;border-top:2px solid #C8A84B';
      var pl='<table class="tabla"><tbody>'+plFilas().map(function(r){if(r[1]==null&&r[3]==null)return '<tr><td colspan="2" style="font-size:10px;letter-spacing:1.5px;font-weight:800;color:#8a7a3a;padding-top:12px">'+e(r[0])+'</td></tr>';
        return '<tr><td style="'+(r[2]?TS:'')+'">'+e(r[0])+'</td><td style="'+R+';'+(r[2]?TS:'')+'">'+(r[3]!=null?r[3]:$$(r[1]))+'</td></tr>';}).join('')+'</tbody></table>';
      var tx='<table class="tabla"><tbody>'+[['IVA débito (clientes que pagan IVA)',$$(c.ivaDeb)],['IVA crédito (gastos con factura)','-'+$$(c.ivaCred)],['Remanente del mes anterior','-'+$$(c.rem)],['IVA a pagar',$$(Math.max(0,c.ivaPagar))],['PPM '+((F.cfg||{}).ppm||0)+'% sobre '+$$(c.ppmBase),$$(c.ppm)],['Retención boletas de honorarios',$$(c.hon)]].map(function(r){return '<tr><td>'+e(r[0])+'</td><td style="'+R+'">'+r[1]+'</td></tr>';}).join('')+'<tr><td style="'+TS+'">Total a pagar en F29</td><td style="'+R+';'+TS+'">'+$$(c.f29)+'</td></tr></tbody></table>';
      var cl='<table class="tabla"><thead><tr><th>Cliente</th><th style="text-align:right">Facturables</th><th style="text-align:right">Neto</th><th style="text-align:right">IVA</th><th style="text-align:right">Siniestros</th><th style="text-align:right">Retiros</th></tr></thead><tbody>'+c.cli.map(function(x){return '<tr><td>'+e(x.c)+'</td><td style="'+R+'">'+x.fact.toLocaleString('es-CL')+'</td><td style="'+R+'">'+$$(x.neto)+'</td><td style="'+R+'">'+$$(x.iva)+'</td><td style="'+R+'">'+(x.sin?'-'+$$(x.sin):'')+'</td><td style="'+R+'">'+(x.ret?$$(x.ret):'')+'</td></tr>';}).join('')
        +'<tr><td style="'+TS+'">Total</td><td style="'+R+';'+TS+'"></td><td style="'+R+';'+TS+'">'+$$(c.netoCli)+'</td><td style="'+R+';'+TS+'">'+$$(c.ivaDeb)+'</td><td style="'+R+';'+TS+'">-'+$$(c.sinCli)+'</td><td style="'+R+';'+TS+'">'+$$(c.retCobro)+'</td></tr></tbody></table>';
      var sm='<table class="tabla"><thead><tr><th>Semana</th><th style="text-align:right">Entregas</th><th style="text-align:right">Pago entregas</th><th style="text-align:right">Extras</th><th style="text-align:right">Descuentos</th><th style="text-align:right">Total pagado</th></tr></thead><tbody>'+c.semRows.map(function(x){return '<tr><td>'+dmy(x.desde)+' al '+dmy(x.hasta)+'</td><td style="'+R+'">'+(x.entregas||'')+'</td><td style="'+R+'">'+$$(x.semana)+'</td><td style="'+R+'">'+$$(x.extra)+'</td><td style="'+R+'">'+$$(x.consumo+x.siniestros+x.multas)+'</td><td style="'+R+'">'+$$(x.total)+'</td></tr>';}).join('')
        +'<tr><td style="'+TS+'">Total</td><td style="'+R+';'+TS+'">'+c.entregas.toLocaleString('es-CL')+'</td><td style="'+R+';'+TS+'">'+$$(c.pagoEntregas)+'</td><td style="'+R+';'+TS+'">'+$$(c.extras)+'</td><td style="'+R+';'+TS+'">'+$$(c.consumo+c.sinMen+c.multas)+'</td><td style="'+R+';'+TS+'">'+$$(c.pagadoMens)+'</td></tr></tbody></table>';
      var gs='<table class="tabla"><thead><tr><th>Gasto</th><th>Tipo</th><th style="text-align:right">Monto</th></tr></thead><tbody>'+(F.fijos||[]).map(function(x){return '<tr><td>'+e(x.concepto)+(x.factura?' (factura)':'')+'</td><td>Fijo</td><td style="'+R+'">'+$$(x.monto)+'</td></tr>';}).join('')+(F.variables||[]).map(function(x){return '<tr><td>'+e(x.concepto)+(x.factura?' (factura)':'')+'</td><td>Variable</td><td style="'+R+'">'+$$(x.monto)+'</td></tr>';}).join('')
        +c.gEmp.map(function(x){return '<tr><td>'+e((x.categoria||'')+' · '+(x.proveedor||x.descripcion||''))+'</td><td>Registrado '+dmy(x.fecha)+'</td><td style="'+R+'">'+$$(x.monto)+'</td></tr>';}).join('')
        +'<tr><td style="'+TS+'">Total</td><td style="'+TS+'"></td><td style="'+R+';'+TS+'">'+$$(c.fijBruto+c.varBruto+c.gBruto)+'</td></tr></tbody></table>';
      var cj='<table class="tabla"><tbody>'+[['Cobrado a clientes (con IVA, menos siniestros, más retiros)',$$(c.cobradoCaja)],['Pagado a mensajeros','-'+$$(c.pagadoMens)],['Operadores','-'+$$(c.oper)],['Gastos fijos, variables y registrados','-'+$$(c.fijBruto+c.varBruto+c.gBruto)],['F29 del mes','-'+$$(c.f29)]].map(function(r){return '<tr><td>'+e(r[0])+'</td><td style="'+R+'">'+r[1]+'</td></tr>';}).join('')+'<tr><td style="'+TS+'">Caja estimada del mes</td><td style="'+R+';'+TS+'">'+$$(c.caja)+'</td></tr>'
        +(c.bancoAb||c.bancoCg?'<tr><td>Banco: abonos '+$$(c.bancoAb)+' · cargos '+$$(c.bancoCg)+'</td><td style="'+R+'">'+$$(c.bancoAb-c.bancoCg)+'</td></tr>':'')+'</tbody></table>';
      var html=Dd.documentoHTML({tipo:'CIERRE DE MES',folio:'CM-'+mes.replace('-',''),fechaDoc:dmy(hoyCL()),titulo:tit,subtitulo:'Del '+dmy(desde)+' al '+dmy(hasta)+(F.cerrado?' · cerrado':' · borrador'),
        metaPares:[['Ingresos netos',$$(c.ingresos)],['Egresos',$$(c.egresos)],['Resultado',$$(c.resultado)],['Margen',pct(c.margen)],['F29 a pagar',$$(c.f29)],['Caja estimada',$$(c.caja)]],
        cuerpo:Dd.seccionHTML(1,'Estado de resultados',pl)+Dd.seccionHTML(2,'Impuestos del mes (F29)',tx)+Dd.seccionHTML(3,'Flujo de caja',cj)+Dd.seccionHTML(4,'Cobro a clientes',cl)+Dd.seccionHTML(5,'Pago a mensajeros por semana',sm)+Dd.seccionHTML(6,'Gastos',gs)+(F.notas?Dd.seccionHTML(7,'Notas','<p>'+e(F.notas)+'</p>'):''),
        cierre:'Cobro a clientes según envíos despachados en el mes y tarifas de cada cliente. Pago a mensajeros por semanas lunes a domingo que terminan en el mes. Valores netos de IVA en el estado de resultados.',nombreArchivo:'Cierre_'+mes});
      Dd.abrir(w,html);}).catch(function(){try{w&&w.close();}catch(x){}toast('No se pudo generar el PDF');});}

  // ---------- UI ----------
  var cerr=F&&F.cerrado;
  var hdr=h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:14}},
    h('div',{style:{fontFamily:'Bebas Neue',fontSize:30,letterSpacing:1.5,color:TXT,lineHeight:1}},'CIERRE DE ',h('span',{style:{color:ORO}},'MES')),
    h('div',{style:{display:'flex',alignItems:'center',gap:4,marginLeft:6}},
      h('button',{className:'ct-btn',onClick:function(){setMes(mesAnt(mes));}},'‹'),
      h('input',{type:'month',value:mes,onChange:function(e){if(e.target.value)setMes(e.target.value);},className:'ct-in',style:{width:150}}),
      h('button',{className:'ct-btn',onClick:function(){var y=+mes.slice(0,4),m=+mes.slice(5,7)+1;if(m>12){m=1;y++;}setMes(y+'-'+String(m).padStart(2,'0'));}},'›')),
    h('span',{style:{fontSize:11.5,color:SUAVE}},guard),
    h('div',{style:{marginLeft:'auto',display:'flex',gap:6,flexWrap:'wrap'}},
      h('button',{className:'ct-btn',onClick:function(){setRec(rec+1);},disabled:cargando},cargando?'Cargando…':'Actualizar'),
      h('button',{className:'ct-btn',onClick:function(){exportar('xlsx');},disabled:!C},'Excel'),
      h('button',{className:'ct-btn',onClick:function(){exportar('pdf');},disabled:!C},'PDF'),
      F?h('button',{className:'ct-btn'+(cerr?'':' g'),onClick:function(){cambiar(function(n){n.cerrado=!n.cerrado;});},title:cerr?'Reabrir para editar gastos y ajustes':'Deja el mes como cerrado (bloquea la edición)'},cerr?'Reabrir mes':'Cerrar mes'):null,
      p.onLegacy?h('button',{className:'ct-btn',onClick:p.onLegacy,title:'Planillas manuales anteriores (liquidación, tarifario, colecta, semanas)'},'Planillas antiguas'):null));
  if(!C)return h('div',{className:'ct-wrap'},h('style',null,css),hdr,h('div',{className:'ct-card',style:{textAlign:'center',color:SUAVE,padding:40}},cargando||!F?'Cargando el cierre de '+nomMes(mes)+'…':'Sin datos'));
  var c=C,cfg=F.cfg||{};
  var kpi=function(l,v,col,sub){return h('div',{className:'ct-k'},h('small',null,l),h('b',{style:{color:col}},v),sub?h('i',null,sub):null);};
  var hero=h('div',{style:{borderRadius:22,padding:'18px 18px 16px',marginBottom:16,background:'radial-gradient(120% 140% at 0% 0%,#3a3f2c,#1c1f15 60%)',color:'#f3ecd6',boxShadow:'0 24px 44px -26px rgba(0,0,0,.6)'}},
    h('div',{style:{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap',alignItems:'baseline',marginBottom:12}},
      h('div',null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:24,letterSpacing:1.5,color:ORO2}},nomMes(mes).toUpperCase()),h('div',{style:{fontSize:11.5,opacity:.7}},'Del '+dmy(desde)+' al '+dmy(hasta)+' · '+sems.length+' semanas de pago · '+c.entregas.toLocaleString('es-CL')+' entregas pagadas')),
      h('span',{className:'ct-tag',style:{color:cerr?'#7ee0ad':ORO2,borderColor:cerr?'#7ee0ad':ORO2}},cerr?'MES CERRADO':'BORRADOR')),
    h('div',{className:'ct-kpis'},
      kpi('Ingresos netos',$$(c.ingresos),'#f3ecd6','reparto '+$$(c.netoCli)),
      kpi('Egresos',$$(c.egresos),'#ffb4a8','mensajeros '+$$(c.costoMens)),
      kpi('Resultado del mes',$$(c.resultado),c.resultado>=0?'#7ee0ad':'#ff8a80','margen '+pct(c.margen)),
      kpi('F29 a pagar',$$(c.f29),ORO2,'IVA '+$$(Math.max(0,c.ivaPagar))+' · PPM '+$$(c.ppm)),
      kpi('Caja estimada',$$(c.caja),c.caja>=0?'#7ee0ad':'#ff8a80','después de F29'),
      kpi('IVA cobrado',$$(c.ivaDeb),'#f3ecd6','crédito '+$$(c.ivaCred))),
    (function(){var tot=Math.max(1,c.ingresos);var segs=[['Mensajeros',c.costoMens,'#d9b553'],['Gastos fijos',c.fijNeto,'#8fa3c9'],['Variables y registrados',c.varNeto+c.gNeto,'#c99a8f'],['Operadores',c.oper,'#9fc98f'],['Resultado',Math.max(0,c.resultado),'#2e9e5b']];
      return h('div',{style:{marginTop:14}},h('div',{style:{fontSize:10,letterSpacing:1.3,textTransform:'uppercase',opacity:.65,marginBottom:6,fontWeight:800}},'¿A dónde va cada peso que entra?'),
        h('div',{className:'ct-bar',style:{height:14,background:'rgba(255,255,255,.08)'}},segs.map(function(s){return h('div',{key:s[0],title:s[0]+' '+$$(s[1])+' ('+pct(s[1]/tot)+')',style:{width:Math.max(0,s[1]/tot*100)+'%',background:s[2]}});})),
        h('div',{style:{display:'flex',gap:14,flexWrap:'wrap',marginTop:7,fontSize:11}},segs.map(function(s){return h('span',{key:s[0],style:{display:'inline-flex',alignItems:'center',gap:5}},h('i',{style:{width:9,height:9,borderRadius:3,background:s[2],display:'inline-block'}}),s[0]+' '+pct(s[1]/tot));})));})());

  var avisos=[];if(c.faltan)avisos.push(c.faltan+' semana(s) sin resumen del Archivo de Pago: ábrelas en el Archivo de Pago para que el pago quede exacto, o escribe el monto a mano.');
  if(c.cli.some(function(x){return x.fact&&!x.neto;}))avisos.push('Hay clientes con envíos facturables y tarifa en $0: '+c.cli.filter(function(x){return x.fact&&!x.neto;}).map(function(x){return x.c;}).join(', ')+'.');
  var avisoEl=avisos.length?h('div',{className:'ct-card',style:{background:'#fff8e6',borderColor:'#e7c97a',padding:'10px 14px'}},avisos.map(function(a,i){return h('div',{key:i,style:{fontSize:12.5,color:'#7a5a10',fontWeight:700,padding:'2px 0'}},a);})):null;

  // estado de resultados
  var row=function(l,v,o){o=o||{};return h('tr',{key:l,className:o.t?'t':''},h('td',null,l,o.sub?h('div',{style:{fontSize:11,color:SUAVE}},o.sub):null),h('td',{className:'r',style:{color:o.col||(v<0?ROJO:TXT)}},o.txt!=null?o.txt:$$(v)));};
  var sec=function(l){return h('tr',{key:'s'+l,className:'sec'},h('td',{colSpan:2},l));};
  var exTxt=c.exConDetalle?['periferia','retiros','ruleta','comision','acuerdos','manual'].filter(function(k){return c.ex[k];}).map(function(k){return ({periferia:'periferia',retiros:'retiros',ruleta:'ruleta',comision:'comisiones',acuerdos:'acuerdos',manual:'manual'})[k]+' '+$$(c.ex[k]);}).join(' · '):'';
  var pl=h('div',{className:'ct-card'},h('div',{className:'ct-h'},h('b',null,'ESTADO DE RESULTADOS'),h('span',null,'valores netos de IVA')),
    h('table',{className:'ct-tab ct-pl'},h('tbody',null,
      sec('Ingresos'),row('Servicio de reparto',c.netoCli,{sub:c.cli.length+' clientes · envíos despachados en el mes'}),row('Cobro de retiros',c.retCobro),row('Siniestros descontados a clientes',-c.sinCli),
      row('Consumo del local',c.consumo,{sub:'descontado en el pago de mensajeros'}),row('Siniestros cobrados a mensajeros',c.sinMen),row('Multas cobradas',c.multas),row('Total ingresos',c.ingresos,{t:1}),
      sec('Egresos'),row('Pago por entregas',-c.pagoEntregas,{sub:c.entregas.toLocaleString('es-CL')+' entregas'}),row('Extras a mensajeros',-c.extras,{sub:exTxt||null}),row('Operadores (firmas)',-c.oper),
      row('Gastos fijos',-c.fijNeto,{sub:c.fijIva?'IVA crédito '+$$(c.fijIva)+' aparte':null}),row('Gastos variables',-c.varNeto),row('Gastos registrados en Conciliación',-c.gNeto,{sub:c.gEmp.length+' gastos'+(c.gSocio?' · retiros del socio '+$$(c.gSocio)+' (no son gasto)':'')}),row('Total egresos',-c.egresos,{t:1}),
      sec('Resultado'),row('Resultado operacional',c.resultado,{t:1,col:c.resultado>=0?VERDE:ROJO}),row('Margen sobre ingresos',0,{txt:pct(c.margen)}),row('Menos PPM del mes',-c.ppm),row('Resultado después de PPM',c.resultado-c.ppm,{t:1,col:c.resultado-c.ppm>=0?VERDE:ROJO}))));

  var inp=function(v,on,o){o=o||{};return h('input',{className:'ct-in'+(o.n?' n':''),value:v==null?'':v,disabled:cerr,placeholder:o.ph||'',inputMode:o.n?'numeric':undefined,onChange:function(e){on(o.n?(e.target.value===''?'':num(e.target.value)):e.target.value);},style:o.st});};
  var imp=h('div',{className:'ct-card'},h('div',{className:'ct-h'},h('b',null,'IMPUESTOS DEL MES (F29)'),h('span',null,'lo que se declara y paga en el mes siguiente')),
    h('table',{className:'ct-tab'},h('tbody',null,
      row('IVA débito',c.ivaDeb,{sub:c.cli.filter(function(x){return x.pagaIva;}).length+' clientes pagan IVA (19%)'}),
      row('IVA crédito',-c.ivaCred,{sub:'gastos marcados con factura: fijos '+$$(c.fijIva)+' · variables '+$$(c.varIva)+' · registrados '+$$(c.gIva)}),
      h('tr',{key:'rem'},h('td',null,'Remanente de crédito del mes anterior'),h('td',{className:'r'},inp(cfg.remanente,function(v){cambiar(function(n){n.cfg=n.cfg||{};n.cfg.remanente=v;});},{n:1,ph:'0'}))),
      row(c.ivaPagar>=0?'IVA a pagar':'Remanente para el mes siguiente',Math.abs(c.ivaPagar),{t:1,col:c.ivaPagar>=0?ROJO:VERDE}),
      h('tr',{key:'ppm'},h('td',null,'PPM',h('div',{style:{fontSize:11,color:SUAVE}},'tasa sobre ingresos netos afectos '+$$(c.ppmBase))),h('td',{className:'r'},h('span',{style:{display:'inline-flex',alignItems:'center',gap:6}},inp(cfg.ppm,function(v){cambiar(function(n){n.cfg=n.cfg||{};n.cfg.ppm=v;});},{n:0,st:{width:64,textAlign:'right'}}),'%',h('b',{style:{minWidth:90}},$$(c.ppm))))),
      h('tr',{key:'hon'},h('td',null,'Retención boletas de honorarios',h('div',{style:{fontSize:11,color:SUAVE}},h('label',{style:{cursor:'pointer'}},h('input',{type:'checkbox',disabled:cerr,checked:cfg.hon_modo==='auto',onChange:function(e){var v=e.target.checked;cambiar(function(n){n.cfg=n.cfg||{};n.cfg.hon_modo=v?'auto':'manual';});}}),' calcular 15,25% del pago a mensajeros'))),
        h('td',{className:'r'},cfg.hon_modo==='auto'?$$(c.hon):inp(cfg.hon,function(v){cambiar(function(n){n.cfg=n.cfg||{};n.cfg.hon=v;});},{n:1,ph:'0'}))),
      row('Total a pagar en F29',c.f29,{t:1,col:ROJO}))));

  var caja=h('div',{className:'ct-card'},h('div',{className:'ct-h'},h('b',null,'FLUJO DE CAJA'),h('span',null,'lo que entra y sale de la cuenta')),
    h('table',{className:'ct-tab'},h('tbody',null,
      row('Cobrado a clientes',c.cobradoCaja,{sub:'neto + IVA − siniestros + retiros'}),row('Pagado a mensajeros',-c.pagadoMens,{sub:'total a pagar de las semanas (ya descontado consumo, siniestros, multas y adelantos)'}),
      row('Operadores',-c.oper),row('Gastos (con IVA)',-(c.fijBruto+c.varBruto+c.gBruto)),row('F29',-c.f29),row('Caja estimada del mes',c.caja,{t:1,col:c.caja>=0?VERDE:ROJO}),
      (c.bancoAb||c.bancoCg)?row('Banco: abonos − cargos',c.bancoAb-c.bancoCg,{sub:'cartola cargada en Conciliación: abonos '+$$(c.bancoAb)+' · cargos '+$$(c.bancoCg)}):row('Banco',0,{txt:'sin cartola del mes',sub:'carga la cartola en Conciliación bancaria para comparar'}))));

  var tg=function(k,l,n,tot){return h('div',{className:'ct-h',style:{cursor:'pointer',marginBottom:abre[k]?12:0},onClick:function(){var o=Object.assign({},abre);o[k]=!o[k];setAbre(o);}},h('b',null,l),h('span',null,n),h('span',{style:{marginLeft:'auto',fontFamily:'JetBrains Mono,monospace',fontWeight:800,color:TXT,fontSize:13}},tot),h('span',{style:{fontSize:14}},abre[k]?'▾':'▸'));};
  var cliEl=h('div',{className:'ct-card'},tg('cli','COBRO A CLIENTES',c.cli.length+' clientes',$$(c.netoCli+c.ivaDeb)),abre.cli?h('div',{className:'ct-scroll'},h('table',{className:'ct-tab'},
    h('thead',null,h('tr',null,['Cliente','Con IVA','Recibidos','Facturables','Neto','IVA','Total','Siniestros','Retiros','% del total'].map(function(x,i){return h('th',{key:i,style:i===1?{textAlign:'center'}:i?{textAlign:'right'}:null},x);}))),
    h('tbody',null,c.cli.map(function(x){return h('tr',{key:x.c},h('td',{style:{fontWeight:700}},x.c,x.pagaIva!==x.ivaFicha?h('span',{style:{fontSize:10,color:'#a15c00',marginLeft:6},title:'En la ficha del cliente está '+(x.ivaFicha?'con':'sin')+' IVA'},'cambiado este mes'):null),
      h('td',{style:{textAlign:'center'}},h('input',{type:'checkbox',checked:x.pagaIva,disabled:cerr,title:'Cobrar con IVA (19%) en este cierre',onChange:function(e){var v=e.target.checked;cambiar(function(n){n.cfg=n.cfg||{};n.cfg.iva=n.cfg.iva||{};if(v===x.ivaFicha)delete n.cfg.iva[x.c];else n.cfg.iva[x.c]=v;});},style:{width:16,height:16,accentColor:'#2e7d4f',cursor:'pointer'}})),h('td',{className:'r'},x.rec.toLocaleString('es-CL')),h('td',{className:'r'},x.fact.toLocaleString('es-CL')),
      h('td',{className:'r'},$$(x.neto)),h('td',{className:'r'},$$(x.iva)),h('td',{className:'r',style:{fontWeight:800}},$$(x.total)),h('td',{className:'r',style:{color:x.sin?ROJO:SUAVE}},x.sin?'-'+$$(x.sin):'—'),h('td',{className:'r'},x.ret?$$(x.ret):'—'),h('td',{className:'r'},pct(x.neto/Math.max(1,c.netoCli))));}),
      h('tr',{className:'t'},h('td',null,'Total'),h('td',{style:{textAlign:'center'}},c.cli.filter(function(x){return x.pagaIva;}).length),h('td',{className:'r'},c.cli.reduce(function(a,x){return a+x.rec;},0).toLocaleString('es-CL')),h('td',{className:'r'},c.cli.reduce(function(a,x){return a+x.fact;},0).toLocaleString('es-CL')),h('td',{className:'r'},$$(c.netoCli)),h('td',{className:'r'},$$(c.ivaDeb)),h('td',{className:'r'},$$(c.netoCli+c.ivaDeb)),h('td',{className:'r'},'-'+$$(c.sinCli)),h('td',{className:'r'},$$(c.retCobro)),h('td',{className:'r'},'100%'))))):null);

  var semEl=h('div',{className:'ct-card'},tg('sem','PAGO A MENSAJEROS',sems.length+' semanas que terminan en el mes',$$(c.pagadoMens)),abre.sem?h('div',{className:'ct-scroll'},h('table',{className:'ct-tab'},
    h('thead',null,h('tr',null,['Semana','Fuente','Entregas','Pago entregas','Extras','Consumo','Siniestros','Multas','Total pagado','Pagados','Monto manual'].map(function(x,i){return h('th',{key:i,style:i>1&&i<10?{textAlign:'right'}:null},x);}))),
    h('tbody',null,c.semRows.map(function(x){return h('tr',{key:x.desde},h('td',{style:{whiteSpace:'nowrap',fontWeight:700}},dmy(x.desde)+' al '+dmy(x.hasta)),h('td',null,h(Fuente,{f:x.fuente})),h('td',{className:'r'},x.entregas?x.entregas.toLocaleString('es-CL'):'—'),
      h('td',{className:'r'},$$(x.semana)),h('td',{className:'r'},$$(x.extra)),h('td',{className:'r'},$$(x.consumo)),h('td',{className:'r'},$$(x.siniestros)),h('td',{className:'r'},$$(x.multas)),h('td',{className:'r',style:{fontWeight:800}},$$(x.total)),h('td',{className:'r'},x.mens?x.pagados+'/'+x.mens:'—'),
      h('td',null,inp((cfg.semOverride||{})[x.desde],function(v){cambiar(function(n){n.cfg=n.cfg||{};n.cfg.semOverride=n.cfg.semOverride||{};if(v===''||v==null)delete n.cfg.semOverride[x.desde];else n.cfg.semOverride[x.desde]=v;});},{n:1,ph:'usar fuente',st:{width:110}})));}),
      h('tr',{className:'t'},h('td',null,'Total'),h('td',null),h('td',{className:'r'},c.entregas.toLocaleString('es-CL')),h('td',{className:'r'},$$(c.pagoEntregas)),h('td',{className:'r'},$$(c.extras)),h('td',{className:'r'},$$(c.consumo)),h('td',{className:'r'},$$(c.sinMen)),h('td',{className:'r'},$$(c.multas)),h('td',{className:'r'},$$(c.pagadoMens)),h('td',null),h('td',null)))),
    h('div',{style:{fontSize:11,color:SUAVE,marginTop:8}},'La semana se trae sola del Archivo de Pago cada vez que se abre allá. Si una semana no tiene resumen, se usa lo publicado al marcar Pagado o el cierre semanal antiguo; el monto manual reemplaza todo.')):null);

  function lista(k,titulo,items,tot){var add=function(){cambiar(function(n){n[k]=n[k]||[];n[k].push({id:Date.now(),concepto:'',monto:0,factura:false});});};
    return h('div',{className:'ct-card'},tg(k==='fijos'?'fij':'var',titulo,(items||[]).length+' conceptos',$$(tot)),abre[k==='fijos'?'fij':'var']?h('div',null,
      h('table',{className:'ct-tab'},h('thead',null,h('tr',null,h('th',null,'Concepto'),h('th',{style:{textAlign:'right'}},'Monto'),h('th',{style:{textAlign:'center'}},'Factura'),h('th',null))),
        h('tbody',null,(items||[]).map(function(x,i){return h('tr',{key:x.id||i},h('td',null,inp(x.concepto,function(v){cambiar(function(n){n[k][i].concepto=v;});},{ph:'Concepto'})),
          h('td',{className:'r'},inp(x.monto,function(v){cambiar(function(n){n[k][i].monto=v===''?0:v;});},{n:1})),
          h('td',{style:{textAlign:'center'}},h('input',{type:'checkbox',disabled:cerr,checked:!!x.factura,title:'Con factura: el IVA va como crédito y el gasto se cuenta neto',onChange:function(e){var v=e.target.checked;cambiar(function(n){n[k][i].factura=v;});}})),
          h('td',{style:{textAlign:'right'}},cerr?null:h('button',{className:'ct-btn',style:{padding:'3px 9px',color:ROJO},onClick:function(){cambiar(function(n){n[k].splice(i,1);});}},'×')));}),
          h('tr',{className:'t'},h('td',null,'Total'),h('td',{className:'r'},$$(tot)),h('td',null),h('td',null)))),
      cerr?null:h('button',{className:'ct-btn g',style:{marginTop:10},onClick:add},'+ Agregar')):null);}

  var regEl=c.gEmp.length?h('div',{className:'ct-card'},h('div',{className:'ct-h'},h('b',null,'GASTOS REGISTRADOS EN CONCILIACIÓN'),h('span',null,c.gEmp.length+' gastos con respaldo'),h('label',{style:{marginLeft:'auto',fontSize:12,cursor:'pointer'}},h('input',{type:'checkbox',disabled:cerr,checked:!cfg.exclGastos,onChange:function(e){var v=!e.target.checked;cambiar(function(n){n.cfg=n.cfg||{};n.cfg.exclGastos=v;});}}),' incluir en el cierre')),
    Object.keys(c.cats).sort(function(a,b){return c.cats[b]-c.cats[a];}).map(function(k){var t=c.gBruto||1;return h('div',{key:k,style:{display:'grid',gridTemplateColumns:'160px 1fr 110px',gap:10,alignItems:'center',fontSize:12.5,padding:'3px 0'}},h('span',null,k),h('div',{className:'ct-bar'},h('div',{style:{width:(c.cats[k]/t*100)+'%',background:ORO}})),h('b',{className:'r',style:{textAlign:'right',fontFamily:'JetBrains Mono,monospace'}},$$(c.cats[k])));})):null;

  var notas=h('div',{className:'ct-card'},h('div',{className:'ct-h'},h('b',null,'NOTAS DEL CIERRE')),h('textarea',{className:'ct-in',rows:3,disabled:cerr,value:F.notas||'',placeholder:'Observaciones del mes, pendientes, acuerdos…',onChange:function(e){var v=e.target.value;cambiar(function(n){n.notas=v;});}}));

  return h('div',{className:'ct-wrap'},h('style',null,css),hdr,hero,avisoEl,
    h('div',{className:'ct-grid2'},pl,h('div',null,imp,caja)),
    cliEl,semEl,
    h('div',{className:'ct-grid2'},lista('fijos','GASTOS FIJOS',F.fijos,c.fijBruto),lista('variables','GASTOS VARIABLES',F.variables,c.varBruto)),
    regEl,notas);
}
window.CierreTotal=CierreTotal;
})();
