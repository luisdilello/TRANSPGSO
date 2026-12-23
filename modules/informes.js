(function(){
var h=React.createElement, useState=React.useState, useEffect=React.useEffect, useMemo=React.useMemo;
var db=window.__app.db, fechaHoyCL=window.__app.fechaHoyCL, exportToExcel=window.__app.exportToExcel;

// ══════════════════════════════════════════════════════════════════════════════════════
// SECCIÓN INFORMES (NUEVO 11-10-2026)
// Dos subsecciones:
//  1) Informe libre: el personal escribe y el sistema le da el formato TransPgso (mismo estilo
//     que los Recibos de Cobro / Cierre de Ruta). El texto queda tal cual lo escribieron; el
//     sistema NO lo reescribe. Se guarda en la tabla 'informes'.
//  2) Informe de cierre: 100% automático, por día / semana / mes / rango. Los números salen de
//     la función SQL public.informe_cierre_dia(p_dia) (ver su comentario en Supabase):
//       - Carga que llegó   = envíos con fecha = día (por cliente).
//       - Salió a ruta      = códigos con evento 'en_ruta' ese día (vale el último del día;
//                             el mensajero se toma de ese evento). NO cuenta FERNANDOCHECK
//                             (usuario de Fernando Zúñiga donde se apartan piezas de otras
//                             fechas o con tema de salida): va aparte como "retenidas".
//       - Cortes 19-23h     = de lo que salió a ruta, cuántos quedaron ENTREGADOS hasta esa hora.
//       - Final de ruta     = último estado registrado después de salir, hasta las 06:00 del día
//                             siguiente (entregado / reprogramado / cancelado / pendiente / otro).
//       - % de entrega      = entregados ÷ salió a ruta (pedido de Luis: base = lo que salió).
//       - % operacional     = entregados ÷ (entregados + reprogramados + cancelados), la misma
//                             "Efectividad Operativa" del resto del sistema.
//     Las notas del personal administrativo (tabla 'informe_cierre_notas') salen dentro del informe.
// ══════════════════════════════════════════════════════════════════════════════════════
var LOGO_B64='data:image/png;base64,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';
var HORAS_CORTE=[19,20,21,22,23];

/*<NUCLEO_INFORME>*/
// Todo lo que está entre las marcas NUCLEO_INFORME es puro (sin React ni pantalla). La Edge Function
// 'enviar-informes' (supabase/functions/enviar-informes) descarga ESTE archivo publicado y ejecuta
// este bloque, para que el correo automático sea idéntico al informe del panel sin redeploy.
// OJO: no usar aquí React, window ni document fuera de funciones que el correo no llama, y no
// mover/renombrar las marcas.
function escHTML(s){return (s==null?'':String(s)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function estiloBaseHTML(titulo){
  return '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=5"/><meta name="theme-color" content="#C8A84B"/><title>'+escHTML(titulo)+'</title>'
    +'<style>*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}body{font-family:"DM Sans",system-ui,sans-serif;background:#F9F6EE;color:#444}'
    +'.barra-acciones{display:flex;gap:8px;justify-content:flex-end;max-width:980px;margin:12px auto 0;padding:0 16px}.barra-acciones button{background:#C8A84B;color:#fff;border:none;border-radius:8px;padding:8px 14px;font-weight:700;font-size:12px;cursor:pointer}'
    +'details.alerta-det summary::-webkit-details-marker{display:none}details.alerta-det[open] .ver-det{opacity:.6}'
    +'@media print{.barra-acciones{display:none}body{background:#fff}.encabezado{position:static!important;box-shadow:none!important}.tarjeta{break-inside:avoid;box-shadow:none!important}@page{margin:12mm}}</style></head><body>';
}
// Nombre de los archivos exportados (pedido de Luis 08-11-2026): "INFORME <tipo> <fecha>".
function limpiarNombreArchivo(n){return String(n||'').replace(/[\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim();}
function nombreArchivoInforme(tipo,desde,hasta){var f=fmtDMYn(desde)+(hasta&&hasta!==desde?' AL '+fmtDMYn(hasta):'');return limpiarNombreArchivo('INFORME '+tipo+(f?' '+f:''));}
function fmtDMYn(s){var p=String(s||'').split('-');return p.length===3?p[2]+'-'+p[1]+'-'+p[0]:String(s||'');}
function nombreArchivoLibre(inf){var t=String((inf&&inf.titulo)||'').trim().replace(/^informe(\s+(de|del|sobre))?\s*/i,'');return nombreArchivoInforme(t?t.toUpperCase():'LIBRE',inf&&inf.fecha_informe);}
// Barra del documento: imprimir / PDF y descargar el mismo documento como .html con su nombre.
function barraAccionesHTML(nombre){
  if(!nombre)return '<div class="barra-acciones"><button onclick="window.print()">Imprimir / Guardar PDF</button></div>';
  return '<div class="barra-acciones"><button onclick="window.print()">Imprimir / Guardar PDF</button><button onclick="descargarEsteHTML()" style="background:#2B2E20;color:#E8C766">Descargar HTML</button></div>'
    +'<script>function descargarEsteHTML(){var b=new Blob(["<!DOCTYPE html>"+document.documentElement.outerHTML],{type:"text/html"});var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download='+JSON.stringify(nombre+'.html')+';document.body.appendChild(a);a.click();a.remove();}<\/script>';
}
function headerReciboHTML(subtitulo,badge){
  // 20-12-2026: encabezado de marca común (cabeceraPGSO en index.html)
  var tipo=escHTML(subtitulo).replace(/ · /g,'<br>');
  if(window.cabeceraPGSO)return '<div class="encabezado" style="max-width:980px;margin:0 auto;padding:16px 16px 0">'+window.cabeceraPGSO({tipo:tipo,numero:badge?escHTML(badge):'',fecha:window.fechaLargaPGSO?window.fechaLargaPGSO():'',logo:LOGO_B64})+'</div>';
  return '<div style="padding:14px 16px;font-weight:900;color:#A0842A">TransPgso SpA · '+escHTML(subtitulo)+'</div>';
}

function tarjetaHTML(tituloSeccion,contenidoHTML){
  return '<div class="tarjeta" style="background:#fff;border-radius:14px;border:1.5px solid #EDE3C8;box-shadow:0 2px 12px rgba(168,132,48,.09);overflow:hidden;margin-bottom:16px"><div style="background:linear-gradient(135deg,#FDF8EC,#F5F0E0);padding:12px 18px;border-bottom:2px solid #C8A84B;display:flex;align-items:center;gap:8px"><span style="width:3px;height:16px;background:#C8A84B;border-radius:2px;flex-shrink:0;display:block"></span><span style="font-weight:700;font-size:14px;color:#A0842A">'+escHTML(tituloSeccion)+'</span></div><div style="padding:16px">'+contenidoHTML+'</div></div>';
}
function infoBoxHTML(label,valor,destacado){
  return '<div style="background:#FDF8EC;border-radius:8px;padding:10px 12px;border:1px solid #EDE3C8"><label style="display:block;font-size:9px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#A0842A;margin-bottom:2px">'+escHTML(label)+'</label><span style="font-size:'+(destacado?'20px':'13px')+';color:#333;font-weight:'+(destacado?'800':'500')+';white-space:pre-wrap">'+escHTML(valor==null||valor===''?'—':valor)+'</span></div>';
}
function gridHTML(cols,itemsHTML){return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax('+cols+'px,1fr));gap:8px">'+itemsHTML.join('')+'</div>';}
// columnas: [{key,label,num:true}] · filas: objetos · filaTotal opcional (se pinta en negrita)
function tablaHTML(columnas,filas,filaTotal,compacta){
  if(!filas||filas.length===0)return '<div style="font-size:12px;color:#999;padding:8px 0">Sin registros.</div>';
  var pad=compacta?'6px 5px':'7px 8px',fs=compacta?'11px':'12px';
  var th=function(c){return '<th style="text-align:'+(c.num?'right':'left')+';padding:'+pad+';font-size:'+(compacta?'9px':'10px')+';text-transform:uppercase;letter-spacing:1px;color:#A0842A;border-bottom:2px solid #EDE3C8;white-space:nowrap">'+escHTML(c.label)+'</th>';};
  var td=function(c,f,neg){return '<td style="padding:'+pad+';font-size:'+fs+';border-bottom:1px solid #F0EAD6;color:#444;text-align:'+(c.num?'right':'left')+';'+(c.num?'white-space:nowrap;font-variant-numeric:tabular-nums;':'')+(neg?'font-weight:800;background:#FDF8EC;':'')+'">'+(c.html?(f[c.key]==null?'':f[c.key]):escHTML(f[c.key]==null?'':f[c.key]))+'</td>';};
  var trs=filas.map(function(f){return '<tr>'+columnas.map(function(c){return td(c,f,false);}).join('')+'</tr>';}).join('');
  if(filaTotal)trs+='<tr>'+columnas.map(function(c){return td(c,filaTotal,true);}).join('')+'</tr>';
  return '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse">'+'<tr>'+columnas.map(th).join('')+'</tr>'+trs+'</table></div>';
}
function piePaginaHTML(texto){
  return '<div style="font-size:10px;color:#999;text-align:center;padding:10px 16px 24px;line-height:1.6">TransPgso SpA · RUT 78.143.701-8 · Exposición 1170, Santiago · contacto@transpgso.cl'+(texto?'<br/>'+texto:'')+'</div>';
}
// 23-12-2026: idioma elegido en el Centro de informes (es / en / zh). Todo lo que se abre o descarga pasa por aquí.
function traductor(){var T=window.__traducir;return T&&T.idioma!=='es'?T:null;}
// Documento para la vista previa en el idioma elegido: mientras traduce se ve el original.
function useDocIdioma(html,idioma,toast){
  var _d=useState({de:'',id:'es',html:''}),d=_d[0],setD=_d[1];var _t=useState(false),trad=_t[0],setTrad=_t[1];
  useEffect(function(){
    if(!html||idioma==='es'||!window.__traducir){setTrad(false);return;}
    var vivo=true;setTrad(true);
    var t=setTimeout(function(){window.__traducir.html(html,idioma).then(function(x){if(vivo){setD({de:html,id:idioma,html:x});setTrad(false);var u=window.__traducir.ultimo;if(u&&u.sin&&toast)toast(u.aviso||'Algunas partes quedaron en español');}},
      function(e){if(vivo){setTrad(false);toast&&toast('No se pudo traducir: '+(e.message||e));}});},500);
    return function(){vivo=false;clearTimeout(t);};
  },[html,idioma]);
  return {html:idioma!=='es'&&d.de===html&&d.id===idioma?d.html:html,traduciendo:trad};
}
function abrirVentanaHTML(ventana,html){
  var T=traductor();if(T){T.abrir(ventana||window.open('','_blank'),html);return;}
  var w=ventana||window.open('','_blank');
  if(!w){var mt=String(html).match(/<title>([^<]*)<\/title>/);descargarHTML(((mt&&mt[1])||'INFORME')+'.html',html);return;}
  w.document.open();w.document.write(html);w.document.close();
}
function descargarHTML(nombreArchivo,htmlContent){
  var T=traductor();if(T){T.descargar(nombreArchivo,htmlContent);return;}
  var blob=new Blob([htmlContent],{type:'text/html'});
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');a.href=url;a.download=nombreArchivo;
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  setTimeout(function(){URL.revokeObjectURL(url);},2000);
}

// ── Fechas ─────────────────────────────────────────────────────────────────────────────
function parseYMD(s){var p=String(s||'').split('-');return new Date(+p[0],(+p[1]||1)-1,+p[2]||1);}
function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function lunesDe(s){var d=parseYMD(s);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;}
function sumarDias(s,n){var d=parseYMD(s);d.setDate(d.getDate()+n);return ymd(d);}
function fmtDMY(s){var p=String(s||'').split('-');return p.length===3?p[2]+'-'+p[1]+'-'+p[0]:String(s||'');}
function fmtDiaLargo(s){var d=parseYMD(s);var dia=d.toLocaleDateString('es-CL',{weekday:'long'});return dia.charAt(0).toUpperCase()+dia.slice(1)+' '+fmtDMY(s);}
function listaDias(desde,hasta){var out=[];var d=desde;var guard=0;while(d<=hasta&&guard<400){out.push(d);d=sumarDias(d,1);guard++;}return out;}
var MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
function limitesPeriodo(modo,fechaDia,mes,desde,hasta){
  if(modo==='dia')return{desde:fechaDia,hasta:fechaDia,label:fmtDiaLargo(fechaDia)};
  if(modo==='semana'){var l=ymd(lunesDe(fechaDia));var dom=sumarDias(l,6);return{desde:l,hasta:dom,label:'Semana del '+fmtDMY(l)+' al '+fmtDMY(dom)};}
  if(modo==='mes'){var p=String(mes||'').split('-');var ini=p[0]+'-'+p[1]+'-01';var fin=ymd(new Date(+p[0],+p[1],0));return{desde:ini,hasta:fin,label:MESES[(+p[1])-1]+' '+p[0]};}
  return{desde:desde,hasta:hasta,label:'Del '+fmtDMY(desde)+' al '+fmtDMY(hasta)};
}
function pct(a,b){return b>0?(a/b*100).toFixed(1).replace('.',',')+'%':'—';}
function fmtN(n){return Number(n||0).toLocaleString('es-CL');}
function horaCL(iso){try{return new Date(iso).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'America/Santiago'});}catch(e){return '';}}
function fechaHoraCL(iso){try{return new Date(iso).toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});}catch(e){return '';}}
// ¿Ya pasó la hora de corte 'hora' del día 'dia' (hora de Chile)?
function cortePasado(dia,hora){
  var hoy=fechaHoyCL();
  if(dia<hoy)return true;
  if(dia>hoy)return false;
  var hNow=+new Intl.DateTimeFormat('en-GB',{timeZone:'America/Santiago',hour:'2-digit',hour12:false}).format(new Date());
  return hNow>=hora;
}

// ══════════════════════════════════════════════════════════════════════════════════════
// INFORME DE CIERRE — agregación (uno o varios días)
// ══════════════════════════════════════════════════════════════════════════════════════
function agregarDias(dias){
  var t={llegada:0,manual:0,salida:0,salidaDia:0,salidaAnt:0,cortes:HORAS_CORTE.map(function(){return 0;}),ent:0,rep:0,can:0,pen:0,otr:0,tardias:0,diaEnCurso:false,retenidas:0,retenidasDia:0,retenidasEnt:0,
    noSalio:0,noSalioRet:0,noSalioCodigos:[],retenidasCodigos:[],sinFotosCodigos:[],sinCierreCodigos:[],cal:{ent:0,fotos2:0,sinFotos:0,panel:0,rep:0,repGps:0}};
  var men={},cli={},sin={},nsCli={},nsEst={},marc={};
  dias.forEach(function(d){
    (d.sin_salida||[]).forEach(function(x){var y=sin[x.mensajero]||(sin[x.mensajero]={mensajero:x.mensajero,dias:0,entregas:0});y.dias++;y.entregas+=+x.entregas_del_dia||0;});
    t.llegada+=+d.llegada.total||0;t.manual+=+d.llegada.manual||0;
    t.salida+=+d.salida.total||0;t.salidaDia+=+d.salida.del_dia||0;t.salidaAnt+=+d.salida.anteriores||0;
    (d.cortes||[]).forEach(function(c,i){t.cortes[i]+=+c.entregados||0;});
    var f=d.final||{};t.ent+=+f.entregados||0;t.rep+=+f.reprogramados||0;t.can+=+f.cancelados||0;t.pen+=+f.pendientes||0;t.otr+=+f.otros||0;t.tardias+=+f.tardias||0;
    if(!cortePasado(d.dia,23))t.diaEnCurso=true;
    var rt=d.retenidas||{};t.retenidas+=+rt.total||0;t.retenidasDia+=+rt.del_dia||0;t.retenidasEnt+=+rt.entregados_despues||0;
    (rt.codigos||[]).forEach(function(c){t.retenidasCodigos.push(Object.assign({dia:d.dia},c));});
    (d.sin_cierre||[]).forEach(function(c){t.sinCierreCodigos.push(Object.assign({dia:d.dia},c));});
    var ns=d.no_salio||{};t.noSalio+=+ns.total||0;t.noSalioRet+=+ns.retenidas||0;
    (ns.por_cliente||[]).forEach(function(c){nsCli[c.cliente]=(nsCli[c.cliente]||0)+(+c.n||0);});
    (ns.por_estado||[]).forEach(function(c){nsEst[c.estado]=(nsEst[c.estado]||0)+(+c.n||0);});
    (ns.codigos||[]).forEach(function(c){t.noSalioCodigos.push(Object.assign({dia:d.dia},c));});
    var cq=d.calidad||{};t.cal.ent+=+cq.entregados||0;t.cal.fotos2+=+cq.con_2_fotos||0;t.cal.sinFotos+=+cq.sin_2_fotos||0;t.cal.panel+=+cq.desde_panel||0;t.cal.rep+=+cq.reprogramados||0;t.cal.repGps+=+cq.reprog_con_gps||0;
    (cq.marcadas_por||[]).forEach(function(u){marc[u.usuario]=(marc[u.usuario]||0)+(+u.n||0);});
    (cq.codigos_sin_fotos||[]).forEach(function(c){t.sinFotosCodigos.push(Object.assign({dia:d.dia},c));});
    (d.mensajeros||[]).forEach(function(m){
      var x=men[m.mensajero]||(men[m.mensajero]={mensajero:m.mensajero,dias:0,salida:0,cortes:HORAS_CORTE.map(function(){return 0;}),ent:0,rep:0,can:0,pen:0,otr:0,primera:null,fotos2:0,sinFotos:0,panel:0,repGps:0});
      x.dias++;x.salida+=+m.salida||0;(m.cortes||[]).forEach(function(v,i){x.cortes[i]+=+v||0;});
      x.ent+=+m.entregados||0;x.rep+=+m.reprogramados||0;x.can+=+m.cancelados||0;x.pen+=+m.pendientes||0;x.otr+=+m.otros||0;
      x.fotos2+=+m.con_2_fotos||0;x.sinFotos+=+m.sin_2_fotos||0;x.panel+=+m.desde_panel||0;x.repGps+=+m.reprog_con_gps||0;
      if(dias.length===1)x.primera=m.primera_salida;
    });
    (d.clientes||[]).forEach(function(c){
      var y=cli[c.cliente]||(cli[c.cliente]={cliente:c.cliente,llegada:0,salida:0,ent:0,rep:0,can:0,pen:0,noSalio:0});y.noSalio+=+c.no_salio||0;
      y.llegada+=+c.llegada||0;y.salida+=+c.salida||0;y.ent+=+c.entregados||0;y.rep+=+c.reprogramados||0;y.can+=+c.cancelados||0;y.pen+=+c.pendientes||0;
    });
  });
  t.mensajeros=Object.keys(men).map(function(k){return men[k];}).sort(function(a,b){return b.salida-a.salida||a.mensajero.localeCompare(b.mensajero);});
  t.sinSalida=Object.keys(sin).map(function(k){return sin[k];}).sort(function(a,b){return b.dias-a.dias||a.mensajero.localeCompare(b.mensajero);});
  t.nDias=dias.length;
  t.noSalioPorCliente=Object.keys(nsCli).map(function(k){return{cliente:k,n:nsCli[k]};}).sort(function(a,b){return b.n-a.n;});
  t.noSalioPorEstado=Object.keys(nsEst).map(function(k){return{estado:k,n:nsEst[k]};}).sort(function(a,b){return b.n-a.n;});
  t.marcadasPor=Object.keys(marc).map(function(k){return{usuario:k,n:marc[k]};}).sort(function(a,b){return b.n-a.n;});
  t.clientes=Object.keys(cli).map(function(k){return cli[k];}).sort(function(a,b){return b.llegada-a.llegada||b.salida-a.salida;});
  return t;
}
function oper(ent,rep,can){return pct(ent,ent+rep+can);}
var NOMBRES_ESTADO={en_bodega:'En bodega',en_ruta:'En ruta',entregado:'Entregado',reprogramado:'Reprogramado',cancelado:'Cancelado',siniestro:'Siniestro',retorno:'Retorno',en_bodega_cancelado:'En bodega cancelado',en_bodega_fecha:'En bodega por fecha',sin_asignar:'Sin asignar'};
function nombreEstado(e){return NOMBRES_ESTADO[e]||e||'—';}
function pctNum(a,b){return b>0?a/b*100:null;}
function celdaCorte(n,base){return fmtN(n)+'<div style="font-size:9px;color:#A0842A;font-weight:700">'+pct(n,base)+'</div>';}

function construirFilasCierre(dias,t){
  var multi=dias.length>1;
  var cortes=HORAS_CORTE.map(function(hh,i){
    var pasado=multi?true:cortePasado(dias[0].dia,hh);
    return{corte:(i===HORAS_CORTE.length-1?'Corte final ':'Corte ')+hh+':00',entregados:pasado?fmtN(t.cortes[i]):'En curso',pct:pasado?pct(t.cortes[i],t.salida):'—',porEntregar:pasado?fmtN(t.salida-t.cortes[i]):'—'};
  });
  cortes.push({corte:'Final de ruta',entregados:fmtN(t.ent),pct:pct(t.ent,t.salida),porEntregar:fmtN(t.salida-t.ent)});
  var clientes=t.clientes.map(function(c){return{cliente:c.cliente,noSalio:c.noSalio?fmtN(c.noSalio):'—',llegada:fmtN(c.llegada),salida:fmtN(c.salida),ent:fmtN(c.ent),rep:fmtN(c.rep),can:fmtN(c.can),pen:fmtN(c.pen),pct:pct(c.ent,c.salida)};});
  var totCli={cliente:'TOTAL',noSalio:fmtN(t.noSalio),llegada:fmtN(t.llegada),salida:fmtN(t.salida),ent:fmtN(t.ent),rep:fmtN(t.rep),can:fmtN(t.can),pen:fmtN(t.pen),pct:pct(t.ent,t.salida)};
  var mens=t.mensajeros.map(function(m){
    var o={mensajero:m.mensajero,dias:m.dias,salida:fmtN(m.salida),ent:fmtN(m.ent),rep:fmtN(m.rep),can:fmtN(m.can),pen:fmtN(m.pen+m.otr),pct:pct(m.ent,m.salida),oper:oper(m.ent,m.rep,m.can),primera:m.primera?horaCL(m.primera):''};
    HORAS_CORTE.forEach(function(hh,i){o['c'+hh]=(multi||cortePasado(dias[0].dia,hh))?celdaCorte(m.cortes[i],m.salida):'—';});
    return o;
  });
  var totMen={mensajero:'TOTAL ('+t.mensajeros.length+' mensajeros)',dias:'',salida:fmtN(t.salida),ent:fmtN(t.ent),rep:fmtN(t.rep),can:fmtN(t.can),pen:fmtN(t.pen+t.otr),pct:pct(t.ent,t.salida),oper:oper(t.ent,t.rep,t.can),primera:''};
  HORAS_CORTE.forEach(function(hh,i){totMen['c'+hh]=(multi||cortePasado(dias[0].dia,hh))?celdaCorte(t.cortes[i],t.salida):'—';});
  var porDia=dias.map(function(d){
    var f=d.final||{};var sal=+d.salida.total||0;
    var o={fecha:fmtDiaLargo(d.dia),llegada:fmtN(d.llegada.total),salida:fmtN(sal),ent:fmtN(f.entregados),pct:pct(f.entregados,sal),oper:oper(+f.entregados||0,+f.reprogramados||0,+f.cancelados||0)};
    HORAS_CORTE.forEach(function(hh,i){o['c'+hh]=cortePasado(d.dia,hh)?pct((d.cortes[i]||{}).entregados||0,sal):'—';});
    return o;
  });
  var sinSalida=t.sinSalida.map(function(x){return{mensajero:x.mensajero,dias:x.dias+' de '+dias.length,entregas:x.entregas?fmtN(x.entregas):'—'};});
  var calidad=t.mensajeros.map(function(m){return{mensajero:m.mensajero,ent:fmtN(m.ent),fotos2:fmtN(m.fotos2)+' ('+pct(m.fotos2,m.ent)+')',sinFotos:m.sinFotos?fmtN(m.sinFotos):'—',panel:m.panel?fmtN(m.panel)+' ('+pct(m.panel,m.ent)+')':'—',rep:fmtN(m.rep),repGps:m.rep?fmtN(m.repGps)+' ('+pct(m.repGps,m.rep)+')':'—'};});
  var totCal={mensajero:'TOTAL',ent:fmtN(t.cal.ent),fotos2:fmtN(t.cal.fotos2)+' ('+pct(t.cal.fotos2,t.cal.ent)+')',sinFotos:fmtN(t.cal.sinFotos),panel:fmtN(t.cal.panel)+' ('+pct(t.cal.panel,t.cal.ent)+')',rep:fmtN(t.cal.rep),repGps:fmtN(t.cal.repGps)+' ('+pct(t.cal.repGps,t.cal.rep)+')'};
  var noSalio=t.noSalioCodigos.map(function(c){return{dia:fmtDMY(c.dia),codigo:c.codigo,cliente:c.cliente,comuna:c.comuna||'—',destinatario:c.destinatario||'—',estado:nombreEstado(c.estado)+(c.retenida?' · retenida FERNANDOCHECK':'')};});
  return{cortes:cortes,clientes:clientes,totCli:totCli,mens:mens,totMen:totMen,porDia:porDia,sinSalida:sinSalida,calidad:calidad,totCal:totCal,noSalio:noSalio};
}


// ══════════════════════════════════════════════════════════════════════════════════════
// ALERTAS (arriba del informe). Umbrales editables por un admin; se guardan en la tabla
// 'configuracion' (clave 'informe_cierre_alertas'), mismo mecanismo que otras pantallas.
// ══════════════════════════════════════════════════════════════════════════════════════
var CFG_ALERTAS_DEFAULT={entregaMinGlobal:90,entregaMinMensajero:85,entregaMinCliente:85,minPiezas:5,horaSalidaTarde:'16:00',caidaPuntos:5,maxNoSalio:0,maxPctOperador:0};
// Cada alerta trae 'detalle' ({columnas, filas}) para poder abrirla y ver qué la causa.
function calcularAlertas(dias,t,prevT,cfg){
  var c=Object.assign({},CFG_ALERTAS_DEFAULT,cfg||{});
  var A=[];var multi=dias.length>1;var cerrado=!t.diaEnCurso;
  var colDia=multi?[{key:'dia',label:'Día'}]:[];
  var conDia=function(arr){return arr.map(function(x){return Object.assign({},x,{dia:x.dia?fmtDMY(x.dia):''});});};
  var filaMen=function(m){return{mensajero:m.mensajero,salida:fmtN(m.salida),ent:fmtN(m.ent),rep:fmtN(m.rep),can:fmtN(m.can),pen:fmtN(m.pen+m.otr),pct:pct(m.ent,m.salida),primera:m.primera?horaCL(m.primera):''};};
  var colsMen=[{key:'mensajero',label:'Mensajero'},{key:'salida',label:'Llevó',num:true},{key:'ent',label:'Entregados',num:true},{key:'rep',label:'Reprog.',num:true},{key:'can',label:'Cancel.',num:true},{key:'pen',label:'Sin cierre',num:true},{key:'pct',label:'% entrega',num:true}];
  var pFinal=pctNum(t.ent,t.salida),pOper=pctNum(t.ent,t.ent+t.rep+t.can);
  if(cerrado&&pFinal!=null&&pFinal<c.entregaMinGlobal){
    var peores=t.mensajeros.filter(function(m){return m.salida>=c.minPiezas;}).sort(function(a,b){return pctNum(a.ent,a.salida)-pctNum(b.ent,b.salida);}).slice(0,10);
    A.push({nivel:'alta',texto:'% de entrega final de '+pct(t.ent,t.salida)+', bajo la meta de '+c.entregaMinGlobal+'%.',detalle:{nota:'Los 10 mensajeros con menor % de entrega (los que más bajaron el total):',columnas:colsMen,filas:peores.map(filaMen)}});
  }
  if(!multi&&prevT&&cerrado){
    var pPrev=pctNum(prevT.ent,prevT.salida),oPrev=pctNum(prevT.ent,prevT.ent+prevT.rep+prevT.can);
    var comp={columnas:[{key:'ind',label:'Indicador'},{key:'ant',label:'Día anterior',num:true},{key:'hoy',label:'Este día',num:true}],filas:[
      {ind:'Llegó',ant:fmtN(prevT.llegada),hoy:fmtN(t.llegada)},{ind:'Salió a ruta',ant:fmtN(prevT.salida),hoy:fmtN(t.salida)},{ind:'Entregados',ant:fmtN(prevT.ent),hoy:fmtN(t.ent)},
      {ind:'Reprogramados',ant:fmtN(prevT.rep),hoy:fmtN(t.rep)},{ind:'Cancelados',ant:fmtN(prevT.can),hoy:fmtN(t.can)},{ind:'% de entrega final',ant:pct(prevT.ent,prevT.salida),hoy:pct(t.ent,t.salida)},{ind:'% operacional',ant:oper(prevT.ent,prevT.rep,prevT.can),hoy:oper(t.ent,t.rep,t.can)}]};
    if(pFinal!=null&&pPrev!=null&&pPrev-pFinal>=c.caidaPuntos)A.push({nivel:'alta',texto:'El % de entrega final cayó '+(pPrev-pFinal).toFixed(1).replace('.',',')+' puntos contra el día anterior ('+pct(prevT.ent,prevT.salida)+' → '+pct(t.ent,t.salida)+').',detalle:comp});
    if(pOper!=null&&oPrev!=null&&oPrev-pOper>=c.caidaPuntos)A.push({nivel:'alta',texto:'El % operacional cayó '+(oPrev-pOper).toFixed(1).replace('.',',')+' puntos contra el día anterior.',detalle:comp});
  }
  if(t.cal.sinFotos>0)A.push({nivel:'alta',texto:fmtN(t.cal.sinFotos)+' entrega'+(t.cal.sinFotos>1?'s':'')+' sin las 2 fotos de respaldo.',
    detalle:{columnas:colDia.concat([{key:'codigo',label:'Código'},{key:'mensajero',label:'Mensajero'},{key:'cliente',label:'Cliente'},{key:'fotos',label:'Fotos',num:true}]),filas:conDia(t.sinFotosCodigos)}});
  if(cerrado){
    var mBajo=t.mensajeros.filter(function(m){return m.salida>=c.minPiezas&&pctNum(m.ent,m.salida)<c.entregaMinMensajero;});
    if(mBajo.length)A.push({nivel:'media',texto:mBajo.length+' mensajero'+(mBajo.length>1?'s':'')+' bajo '+c.entregaMinMensajero+'% de entrega: '+mBajo.map(function(m){return m.mensajero+' ('+pct(m.ent,m.salida)+')';}).join(', ')+'.',detalle:{columnas:colsMen,filas:mBajo.map(filaMen)}});
    var cBajo=t.clientes.filter(function(x){return x.salida>=c.minPiezas&&pctNum(x.ent,x.salida)<c.entregaMinCliente;});
    if(cBajo.length)A.push({nivel:'media',texto:cBajo.length+' cliente'+(cBajo.length>1?'s':'')+' bajo '+c.entregaMinCliente+'% de entrega: '+cBajo.map(function(x){return x.cliente+' ('+pct(x.ent,x.salida)+')';}).join(', ')+'.',
      detalle:{columnas:[{key:'cliente',label:'Cliente'},{key:'salida',label:'Salió a ruta',num:true},{key:'ent',label:'Entregados',num:true},{key:'rep',label:'Reprog.',num:true},{key:'can',label:'Cancel.',num:true},{key:'pen',label:'Pend.',num:true},{key:'pct',label:'% entrega',num:true}],filas:cBajo.map(function(x){return{cliente:x.cliente,salida:fmtN(x.salida),ent:fmtN(x.ent),rep:fmtN(x.rep),can:fmtN(x.can),pen:fmtN(x.pen),pct:pct(x.ent,x.salida)};})}});
    if(t.pen+t.otr>0)A.push({nivel:'media',texto:fmtN(t.pen+t.otr)+' pieza'+(t.pen+t.otr>1?'s':'')+' que salieron a ruta quedaron sin cierre (sin entrega, reagenda ni cancelación).',
      detalle:{columnas:colDia.concat([{key:'codigo',label:'Código'},{key:'mensajero',label:'Mensajero'},{key:'cliente',label:'Cliente'},{key:'estadoTxt',label:'Estado registrado'}]),filas:conDia(t.sinCierreCodigos).map(function(x){return Object.assign(x,{estadoTxt:x.estado==='en_ruta'?'Sigue en ruta (sin gestión)':nombreEstado(x.estado)});})}});
  }
  if(!multi){
    var hLim=String(c.horaSalidaTarde||'16:00');
    var tarde=t.mensajeros.filter(function(m){return m.primera&&horaCL(m.primera)>hLim;});
    if(tarde.length)A.push({nivel:'media',texto:tarde.length+' mensajero'+(tarde.length>1?'s':'')+' salió después de las '+hLim+': '+tarde.map(function(m){return m.mensajero+' ('+horaCL(m.primera)+')';}).join(', ')+'.',
      detalle:{columnas:[{key:'mensajero',label:'Mensajero'},{key:'primera',label:'Hora de salida',num:true},{key:'salida',label:'Llevó',num:true},{key:'ent',label:'Entregados',num:true},{key:'pct',label:'% entrega',num:true}],filas:tarde.map(filaMen)}});
  }
  if(t.noSalio>c.maxNoSalio)A.push({nivel:'media',texto:fmtN(t.noSalio)+' pieza'+(t.noSalio>1?'s':'')+' llegaron y no salieron a ruta ('+t.noSalioPorCliente.slice(0,4).map(function(x){return x.cliente+': '+x.n;}).join(', ')+(t.noSalioPorCliente.length>4?'…':'')+').',
    detalle:{nota:'Por cliente: '+t.noSalioPorCliente.map(function(x){return x.cliente+' '+x.n;}).join(' · ')+'. Estado al cierre: '+t.noSalioPorEstado.map(function(x){return nombreEstado(x.estado)+' '+x.n;}).join(' · ')+'.',
      columnas:colDia.concat([{key:'codigo',label:'Código'},{key:'cliente',label:'Cliente'},{key:'comuna',label:'Comuna'},{key:'estadoTxt',label:'Estado al cierre'}]),filas:conDia(t.noSalioCodigos).map(function(x){return Object.assign(x,{estadoTxt:nombreEstado(x.estado)+(x.retenida?' · retenida':'')});})}});
  var pPanel=pctNum(t.cal.panel,t.cal.ent);
  if(c.maxPctOperador>0&&pPanel!=null&&pPanel>c.maxPctOperador)A.push({nivel:'media',texto:pct(t.cal.panel,t.cal.ent)+' de las entregas las marcó un operador y no el mensajero desde la app (límite '+c.maxPctOperador+'%).',
    detalle:{nota:'Marcadas por: '+t.marcadasPor.map(function(u){return u.usuario+' ('+fmtN(u.n)+')';}).join(' · '),columnas:[{key:'mensajero',label:'Mensajero'},{key:'ent',label:'Entregados',num:true},{key:'panel',label:'Marcadas por operador',num:true},{key:'pct',label:'%',num:true}],
      filas:t.mensajeros.filter(function(m){return m.panel>0;}).sort(function(a,b){return b.panel-a.panel;}).map(function(m){return{mensajero:m.mensajero,ent:fmtN(m.ent),panel:fmtN(m.panel),pct:pct(m.panel,m.ent)};})}});
  if(t.retenidas>0)A.push({nivel:'info',texto:fmtN(t.retenidas)+' pieza'+(t.retenidas>1?'s':'')+' retenida'+(t.retenidas>1?'s':'')+' por operación en FERNANDOCHECK.',
    detalle:{columnas:colDia.concat([{key:'codigo',label:'Código'},{key:'cliente',label:'Cliente'},{key:'carga',label:'Carga'},{key:'estadoTxt',label:'Cómo terminó'}]),filas:conDia(t.retenidasCodigos).map(function(x){return Object.assign(x,{carga:x.del_dia?'Del día':'De días anteriores',estadoTxt:x.estado==='en_ruta'?'Sigue retenida':nombreEstado(x.estado)});})}});
  if(t.diaEnCurso)A.push({nivel:'info',texto:'Las alertas de % final, mensajeros, clientes y piezas sin cierre se activan cuando termina el día (después del corte de las 23:00).'});
  return A;
}
var MAX_FILAS_DETALLE=200;
// 22-12-2026: alerta ordenada: título + total + cada mensajero/cliente/comuna en su propia etiqueta con su valor.
function partirLista(t){var out=[],d=0,cur='';for(var i=0;i<t.length;i++){var c=t[i];if(c==='(')d++;if(c===')')d--;
  if(c===','&&d===0&&t[i+1]===' '&&/[A-ZÁÉÍÓÚÑ0-9]/.test(t[i+2]||'')){out.push(cur.trim());cur='';i++;continue;}cur+=c;}if(cur.trim())out.push(cur.trim());return out;}
function lineaAlerta(texto,e){texto=String(texto||'');var tit=texto,lista=null;
  var m=texto.match(/^([^()]{4,120}?):\s+(.+)$/);
  if(m){var it=partirLista(m[2].replace(/\.$/,''));if(it.length>=2){tit=m[1];lista=it;}}
  if(!lista){var tx=texto.replace(/\.$/,'');if(tx.slice(-1)===')'){var d=0,k=-1;for(var q=tx.length-1;q>=0;q--){if(tx[q]===')')d++;if(tx[q]==='('){d--;if(d===0){k=q;break;}}}
    if(k>0){var inner=tx.slice(k+1,-1);if(/:/.test(inner)){var it2=partirLista(inner.replace(/\.\.\.|…/g,'').replace(/,\s*$/,''));if(it2.length>=2){tit=tx.slice(0,k).trim();lista=it2;}}}}}
  var badge='<span style="display:inline-block;font-size:9.5px;font-weight:900;letter-spacing:1.2px;color:#fff;background:'+e[1]+';padding:3px 8px;border-radius:999px;box-shadow:inset 0 -1px 0 rgba(0,0,0,.2)">'+e[2]+'</span>';
  if(!lista)return badge+'<span style="font-size:13.5px;color:#2b2e20;line-height:1.45;flex:1;font-weight:700">'+escHTML(texto)+'</span>';
  var chips=lista.map(function(x){var n=x,v='';var a=x.match(/^(.*?)\s*\(([^()]+)\)$/),b=x.match(/^(.*?):\s*(.+)$/);if(a){n=a[1];v=a[2];}else if(b){n=b[1];v=b[2];}
    var num=parseFloat(String(v).replace(/\./g,'').replace(',','.'));return {n:n,v:v,num:isNaN(num)?null:num,pct:/%/.test(v)};});
  if(chips.every(function(c){return c.pct&&c.num!=null;}))chips.sort(function(p,q){return p.num-q.num;});
  var html=chips.map(function(c){return '<span style="display:inline-flex;align-items:stretch;border-radius:8px;overflow:hidden;border:1px solid '+e[1]+'40;background:#fff;font-size:11.5px;box-shadow:0 2px 5px -3px rgba(0,0,0,.25)">'
    +'<span style="padding:4px 8px;font-weight:700;color:#2b2e20">'+escHTML(c.n)+'</span>'+(c.v?'<span style="padding:4px 8px;font-weight:900;color:'+e[1]+';background:'+e[0]+';border-left:1px solid '+e[1]+'30;font-variant-numeric:tabular-nums">'+escHTML(c.v)+'</span>':'')+'</span>';}).join('');
  return badge+'<div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:800;color:#2b2e20;line-height:1.35">'+escHTML(tit)+'</div>'
    +'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'+html+'</div></div>';}
function alertasHTML(A,compacto){
  var reales=A.filter(function(a){return a.nivel!=='info';});
  var estilo={alta:['#FDECEC','#C62828','ALTA'],media:['#FFF4E5','#B26A00','MEDIA'],info:['#F3F1EA','#7a7d6a','INFO']};
  var items=A.map(function(a){
    var e=estilo[a.nivel];
    var linea=lineaAlerta(a.texto,e);
    var caja='background:'+e[0]+';border:1px solid '+e[1]+'33;border-left:5px solid '+e[1]+';border-radius:12px;margin-bottom:8px;box-shadow:0 6px 14px -10px rgba(43,46,32,.45)';
    var det=a.detalle;
    if(compacto||!det||!det.filas||!det.filas.length)return '<div style="display:flex;gap:12px;align-items:flex-start;padding:11px 14px;'+caja+'">'+linea+'</div>';
    var filas=det.filas.slice(0,MAX_FILAS_DETALLE);
    return '<details class="alerta-det" style="'+caja+'"><summary style="display:flex;gap:12px;align-items:flex-start;padding:11px 14px;cursor:pointer;list-style:none">'+linea+'<span class="ver-det" style="font-size:11px;font-weight:700;color:'+e[1]+';white-space:nowrap;padding-top:1px">Ver detalle ('+fmtN(det.filas.length)+')</span></summary>'
      +'<div style="background:#fff;margin:0 8px 8px;border-radius:6px;padding:8px 10px">'
      +(det.nota?'<div style="font-size:11px;color:#666;margin-bottom:6px">'+escHTML(det.nota)+'</div>':'')
      +tablaHTML(det.columnas,filas,null,true)
      +(det.filas.length>MAX_FILAS_DETALLE?'<div style="font-size:11px;color:#888;margin-top:6px">Se muestran '+MAX_FILAS_DETALLE+' de '+fmtN(det.filas.length)+'. La lista completa está en el Excel.</div>':'')
      +'</div></details>';
  }).join('');
  var hayDet=!compacto&&A.some(function(a){return a.detalle&&a.detalle.filas&&a.detalle.filas.length;});
  if(hayDet)items='<div class="barra-acciones" style="margin:0 0 8px;padding:0;max-width:none"><button onclick="var d=document.querySelectorAll(\'details.alerta-det\'),abrir=!Array.prototype.some.call(d,function(x){return x.open;});d.forEach(function(x){x.open=abrir;});">Abrir / cerrar todos los detalles</button></div>'+items;
  if(!reales.length)items='<div style="background:#EAF6EC;border-left:4px solid #2E7D32;border-radius:8px;padding:9px 12px;margin-bottom:6px;font-size:13px;font-weight:700;color:#2E7D32">Sin alertas: todo dentro de las metas.</div>'+items;
  return tarjetaHTML('Alertas'+(reales.length?' ('+reales.length+')':''),items);
}
// Gráficos e indicadores del documento (08-11-2026). Strings puros: los usa también el correo.
function heroCierreHTML(t){
  var pF=pctNum(t.ent,t.salida),pO=pctNum(t.ent,t.ent+t.rep+t.can);
  var col=function(v){return v==null?'#bbb':v>=97?'#4fd18b':v>=93?'#a5d86e':v>=88?'#f0b94a':'#ff7b70';};
  var k=function(l,v,c,sub){return '<td style="padding:10px 12px;vertical-align:top;width:20%"><div style="font-size:9px;letter-spacing:1.5px;text-transform:uppercase;color:rgba(233,228,210,.7);font-weight:800">'+escHTML(l)+'</div><div style="font-size:26px;font-weight:900;color:'+c+';line-height:1.15;font-variant-numeric:tabular-nums">'+escHTML(v)+'</div>'+(sub?'<div style="font-size:10px;color:rgba(233,228,210,.7)">'+escHTML(sub)+'</div>':'')+'</td>';};
  return '<div class="tarjeta" style="border-radius:14px;overflow:hidden;margin-bottom:16px;background:#1c1f15;background-image:radial-gradient(120% 90% at 30% 0%,#3a3f2b 0%,#22261a 45%,#14170f 100%);border:1px solid #8a6a1c;-webkit-print-color-adjust:exact;print-color-adjust:exact"><table style="width:100%;border-collapse:collapse"><tr>'
    +k('Llegó',fmtN(t.llegada),'#ffffff')+k('Salió a ruta',fmtN(t.salida),'#ffe59a',fmtN(t.salidaDia)+' del día · '+fmtN(t.salidaAnt)+' anteriores')+k('Entregados',fmtN(t.ent),'#4fd18b')
    +k('% entrega final',pct(t.ent,t.salida),col(pF))+k('% operacional',oper(t.ent,t.rep,t.can),col(pO))
    +'</tr></table></div>';
}
function svgCortesHTML(t,dias){
  var multi=dias.length>1,pts=HORAS_CORTE.map(function(hh,i){var pas=multi||cortePasado(dias[0].dia,hh);return{l:hh+':00',v:pas?pctNum(t.cortes[i],t.salida):null};});
  pts.push({l:'Final',v:pctNum(t.ent,t.salida)});
  var W=900,H=220,PL=46,PR=20,PT=24,PB=34;var vals=pts.filter(function(x){return x.v!=null;}).map(function(x){return x.v;});
  if(!vals.length)return '<div style="font-size:12px;color:#999">Aún no hay cortes cumplidos.</div>';
  var yMin=Math.max(0,Math.floor((Math.min.apply(null,vals)-5)/10)*10);
  var X=function(i){return PL+i*(W-PL-PR)/(pts.length-1);},Y=function(v){return PT+(1-(v-yMin)/(100-yMin||1))*(H-PT-PB);};
  var d='',f=null,l=null;pts.forEach(function(x,i){if(x.v==null)return;var q=[X(i),Y(x.v)];d+=(d?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1);if(!f)f=q;l=q;});
  var g='';for(var v=yMin;v<=100;v+=(100-yMin)>40?20:10)g+='<line x1="'+PL+'" x2="'+(W-PR)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" stroke="#EDE3C8" stroke-dasharray="3 4"/><text x="'+(PL-8)+'" y="'+(Y(v)+3).toFixed(1)+'" text-anchor="end" font-size="11" fill="#A0842A" font-weight="700">'+v+'%</text>';
  var area=f&&l&&f!==l?'<path d="'+d+' L'+l[0].toFixed(1)+' '+(H-PB)+' L'+f[0].toFixed(1)+' '+(H-PB)+' Z" fill="#C8A84B" fill-opacity=".16"/>':'';
  var dots=pts.map(function(x,i){return (x.v!=null?'<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(x.v).toFixed(1)+'" r="'+(i===pts.length-1?6:4.5)+'" fill="#fff" stroke="#A0842A" stroke-width="2.5"/><text x="'+X(i).toFixed(1)+'" y="'+(Y(x.v)-11).toFixed(1)+'" text-anchor="middle" font-size="12" font-weight="800" fill="#333">'+x.v.toFixed(1).replace('.',',')+'%</text>':'')
    +'<text x="'+X(i).toFixed(1)+'" y="'+(H-PB+18)+'" text-anchor="middle" font-size="11" fill="'+(x.v==null?'#bbb':'#666')+'" font-weight="700">'+x.l+(x.v==null?' (en curso)':'')+'</text>';}).join('');
  return '<svg viewBox="0 0 '+W+' '+H+'" width="100%" style="display:block">'+g+area+'<path d="'+d+'" fill="none" stroke="#C8A84B" stroke-width="3" stroke-linejoin="round"/>'+dots+'</svg>';
}
function svgTendenciaHTML(dias){
  var pts=dias.map(function(d){var sal=+d.salida.total||0;return{d:d.dia,sal:sal,v:pctNum(+(d.final||{}).entregados||0,sal)};});
  var W=900,H=220,PL=46,PR=20,PT=20,PB=30,maxS=Math.max.apply(null,pts.map(function(x){return x.sal;}).concat([1]));
  var vals=pts.filter(function(x){return x.v!=null;}).map(function(x){return x.v;});var yMin=vals.length?Math.max(0,Math.floor((Math.min.apply(null,vals)-3)/5)*5):0;
  var bw=(W-PL-PR)/Math.max(1,pts.length),X=function(i){return PL+bw*i+bw/2;},Y=function(v){return PT+(1-(v-yMin)/(100-yMin||1))*(H-PT-PB);};
  var cada=Math.ceil(pts.length/14),o='';
  [yMin,(yMin+100)/2,100].forEach(function(v){o+='<line x1="'+PL+'" x2="'+(W-PR)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" stroke="#EDE3C8" stroke-dasharray="3 4"/><text x="'+(PL-8)+'" y="'+(Y(v)+3).toFixed(1)+'" text-anchor="end" font-size="11" fill="#A0842A" font-weight="700">'+Math.round(v)+'%</text>';});
  pts.forEach(function(x,i){var hh=x.sal/maxS*(H-PT-PB)*0.5;o+='<rect x="'+(X(i)-bw*0.32).toFixed(1)+'" y="'+(H-PB-hh).toFixed(1)+'" width="'+(bw*0.64).toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="3" fill="#7fb7d6" fill-opacity=".28"/>';
    if(i%cada===0||i===pts.length-1)o+='<text x="'+X(i).toFixed(1)+'" y="'+(H-PB+16)+'" text-anchor="middle" font-size="10.5" fill="#666" font-weight="700">'+x.d.slice(8,10)+'/'+x.d.slice(5,7)+'</text>';});
  var d=pts.map(function(x,i){return x.v==null?'':(i?'L':'M')+X(i).toFixed(1)+' '+Y(x.v).toFixed(1);}).join(' ');
  o+='<path d="'+d+'" fill="none" stroke="#C8A84B" stroke-width="3" stroke-linejoin="round"/>';
  pts.forEach(function(x,i){if(x.v!=null)o+='<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(x.v).toFixed(1)+'" r="3.8" fill="#fff" stroke="#A0842A" stroke-width="2"/>';});
  return '<div style="font-size:11px;color:#888;margin-bottom:6px">Línea dorada: % de entrega final de cada día · barras celestes: salida a ruta.</div><svg viewBox="0 0 '+W+' '+H+'" width="100%" style="display:block">'+o+'</svg>';
}
// ── Secciones adicionales del cierre (08-11-2026): indicadores operacionales, incidencias de
// operadores (resumen) y carga por comuna. Datos de la función SQL public.informe_cierre_extra.
function ritmoFranjas(t,dias){
  var multi=dias.length>1,out=[],prev=0;
  HORAS_CORTE.forEach(function(hh,i){var pas=multi||cortePasado(dias[0].dia,hh);if(!pas)return;var v=t.cortes[i]||0;out.push({franja:(i===0?'Hasta las ':hh-1+':00 a ')+hh+':00',n:v-prev,acum:v});prev=v;});
  if(!t.diaEnCurso)out.push({franja:'Después de las 23:00',n:Math.max(0,t.ent-prev),acum:t.ent});
  return out;
}
function esFernando(n){return /^FERNANDO/i.test(String(n||''))&&!/CHECK/i.test(String(n||''));}
function indicadoresOperacionHTML(t,dias,extra){
  var nm=t.mensajeros.length||0,est=(extra&&extra.estados)||{};
  // Promedio por mensajero y por día trabajado (en períodos de varios días no se mezclan días).
  var jornadas=t.mensajeros.reduce(function(a,m){return a+(m.dias||1);},0);
  var prom=function(a){return jornadas?(a/jornadas).toFixed(1).replace('.',','):'—';};
  var cajas=[
    infoBoxHTML('Mensajeros en ruta',String(nm),true),
    infoBoxHTML('Piezas por mensajero al día',prom(t.salida),true),
    infoBoxHTML('Entregas por mensajero al día',prom(t.ent),true),
    infoBoxHTML('Carga del día que salió el mismo día',pct(t.salidaDia,t.llegada),true),
    infoBoxHTML('Salida que venía de días anteriores',pct(t.salidaAnt,t.salida)+' ('+fmtN(t.salidaAnt)+')'),
    infoBoxHTML('Reprogramados sobre salida',pct(t.rep,t.salida)+' ('+fmtN(t.rep)+')'),
    infoBoxHTML('Cancelados sobre salida',pct(t.can,t.salida)+' ('+fmtN(t.can)+')'),
    infoBoxHTML('Llegó y no salió a ruta',fmtN(t.noSalio)+' ('+pct(t.noSalio,t.llegada)+')'),
    infoBoxHTML('Mensajeros activos sin salir',String(t.sinSalida.length)),
    infoBoxHTML('Entregas marcadas por operador',fmtN(t.cal.panel)+' ('+pct(t.cal.panel,t.cal.ent)+')')
  ];
  if(extra&&extra.siniestros&&extra.siniestros.total)cajas.push(infoBoxHTML('Siniestros registrados',fmtN(extra.siniestros.total)+(extra.siniestros.por_mensajero&&extra.siniestros.por_mensajero.length?' · '+extra.siniestros.por_mensajero.slice(0,3).map(function(x){return x.mensajero+' '+x.n;}).join(', '):'')));
  if(extra&&extra.retiros&&extra.retiros.registros)cajas.push(infoBoxHTML('Retiros',fmtN(extra.retiros.registros)+' retiros · '+fmtN(extra.retiros.piezas)+' piezas'));
  if(extra&&extra.colectas&&extra.colectas.registros)cajas.push(infoBoxHTML('Colectas',fmtN(extra.colectas.registros)+' de '+fmtN(extra.colectas.clientes)+' clientes'));
  var fr=ritmoFranjas(t,dias);
  var ritmo=fr.length?'<div style="height:12px"></div><div style="font-size:11px;font-weight:700;color:#A0842A;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px">Ritmo de entrega por franja horaria</div>'
    +tablaHTML([{key:'franja',label:'Franja'},{key:'n',label:'Entregas en la franja',num:true},{key:'acum',label:'Acumulado',num:true},{key:'p',label:'% de la salida',num:true}],fr.map(function(x){return{franja:x.franja,n:fmtN(x.n),acum:fmtN(x.acum),p:pct(x.acum,t.salida)};}),null,true):'';
  var estados=Object.keys(est).length?'<div style="height:12px"></div><div style="font-size:11px;font-weight:700;color:#A0842A;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px">Estado actual de la carga recibida en el período</div>'
    +gridHTML(130,['entregado','en_ruta','en_bodega','reprogramado','cancelado','siniestro','retorno','en_bodega_cancelado','en_bodega_fecha'].filter(function(k){return est[k];}).map(function(k){var tot=Object.keys(est).reduce(function(a,x){return a+(+est[x]||0);},0);return infoBoxHTML(nombreEstado(k),fmtN(est[k])+' ('+pct(est[k],tot)+')');})):'';
  return tarjetaHTML('Indicadores de la operación',gridHTML(170,cajas)+ritmo+estados);
}
function incidenciasHTML(extra,compacto){
  var I=extra&&extra.incidencias;if(!I)return '';
  if(!I.total)return tarjetaHTML('Incidencias reportadas por operadores','<div style="font-size:12px;color:#2E7D32;font-weight:700">Sin incidencias reportadas por los operadores en el período.</div>');
  var pend=I.total-I.resueltas;
  var resFer=+I.resueltas_fernando||0;
  var head=gridHTML(150,[infoBoxHTML('Reportadas',fmtN(I.total),true),infoBoxHTML('Piezas distintas',fmtN(I.codigos),true),infoBoxHTML('Resueltas',fmtN(I.resueltas)+' ('+pct(I.resueltas,I.total)+')',true),
    infoBoxHTML('Resueltas por Fernando',pct(resFer,I.total)+' ('+fmtN(resFer)+' de '+fmtN(I.total)+')',true),infoBoxHTML('Pendientes de revisión',fmtN(pend),true)]);
  var oper=(I.por_operador||[]).map(function(x){return x.nombre+': '+fmtN(x.n);}).join(' · ');
  var men=(I.por_mensajero||[]).slice(0,compacto?5:12);
  var filas=men.map(function(m){
    var mot=(m.motivos||[]).map(function(x){return x.motivo+(x.n>1?' ('+x.n+')':'');}).join('; ');
    var sol=(m.soluciones||[]).map(function(x){return x.resolucion+(x.n>1?' ('+x.n+')':'');}).join('; ');
    return{mensajero:m.mensajero,n:fmtN(m.n),pq:mot,res:fmtN(m.resueltas)+' de '+fmtN(m.n),sol:sol||(m.resueltas?'Resuelta sin detalle':'Sin solución registrada')};});
  var cols=[{key:'mensajero',label:'Mensajero'},{key:'n',label:'Reportes',num:true},{key:'pq',label:'Por qué'},{key:'res',label:'Resueltas',num:true},{key:'sol',label:'Solución dada'}];
  var mot=(I.por_motivo||[]).map(function(x){return{motivo:x.motivo,n:fmtN(x.n),p:pct(x.n,I.total),r:fmtN(x.resueltas)};});
  return tarjetaHTML('Incidencias reportadas por operadores (resumen)',
    head
    +'<div style="font-size:11px;color:#888;margin:8px 0 10px">Reportadas por: '+escHTML(oper)+'. La revisión y solución de cada incidencia corresponde a Fernando Zúñiga (Jefe de Operaciones).</div>'
    +'<div style="font-size:11px;font-weight:700;color:#A0842A;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px">Mensajeros más reportados</div>'
    +tablaHTML(cols,filas,null,true)
    +((I.por_mensajero||[]).length>men.length?'<div style="font-size:11px;color:#888;margin-top:6px">'+fmtN(I.por_mensajero.length-men.length)+' mensajero(s) más con menos reportes.</div>':'')
    +(compacto?'':'<div style="height:12px"></div><div style="font-size:11px;font-weight:700;color:#A0842A;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px">Motivos</div>'
      +tablaHTML([{key:'motivo',label:'Motivo'},{key:'n',label:'Reportes',num:true},{key:'p',label:'% del total',num:true},{key:'r',label:'Resueltas',num:true}],mot,null,true)));
}
function comunasHTML(extra){
  var C=(extra&&extra.comunas)||[];if(!C.length)return '';
  var filas=C.slice(0,40).map(function(c){var base=c.total-(c.bodega_fecha||0);return{comuna:c.comuna,total:fmtN(c.total),ent:fmtN(c.entregado),p:pct(c.entregado,base),pend:c.pendiente?fmtN(c.pendiente):'—',rep:c.reprogramado?fmtN(c.reprogramado):'—',inc:(c.cancelado+c.siniestro+c.retorno+c.bodega_cancelado)?fmtN(c.cancelado+c.siniestro+c.retorno+c.bodega_cancelado):'—'};});
  return tarjetaHTML('Carga por comuna (estado actual de lo recibido en el período)',
    '<div style="font-size:11px;color:#888;margin-bottom:8px">% de entrega = entregados ÷ (recibidos − en bodega por fecha). "No entregados" suma cancelados, siniestros, retornos y bodega cancelado.</div>'
    +tablaHTML([{key:'comuna',label:'Comuna'},{key:'total',label:'Recibidos',num:true},{key:'ent',label:'Entregados',num:true},{key:'p',label:'% entrega',num:true},{key:'pend',label:'Pendientes',num:true},{key:'rep',label:'Reprog.',num:true},{key:'inc',label:'No entregados',num:true}],filas,null,true)
    +(C.length>40?'<div style="font-size:11px;color:#888;margin-top:6px">Se muestran 40 de '+C.length+' comunas.</div>':''));
}
// opciones.compacto = versión para el cuerpo de un correo (Gmail recorta los mensajes de más de
// ~100 KB): deja alertas, resumen, cortes, clientes y notas; el informe completo va adjunto.
function htmlInformeCierre(dias,t,notas,periodo,generadoPor,alertas,opciones){
  var multi=dias.length>1;var compacto=!!(opciones&&opciones.compacto);var extra=(opciones&&opciones.extra)||null;
  var F=construirFilasCierre(dias,t);
  var colsCortes=[{key:'corte',label:'Corte'},{key:'entregados',label:'Entregados acumulados',num:true},{key:'pct',label:'% sobre salida a ruta',num:true},{key:'porEntregar',label:'Sin entregar',num:true}];
  var colsCli=[{key:'cliente',label:'Cliente'},{key:'llegada',label:'Llegó',num:true},{key:'noSalio',label:'Llegó y no salió',num:true},{key:'salida',label:'Salió a ruta',num:true},{key:'ent',label:'Entregados',num:true},{key:'rep',label:'Reprog.',num:true},{key:'can',label:'Cancel.',num:true},{key:'pen',label:'Pend.',num:true},{key:'pct',label:'% entrega',num:true}];
  var colsMen=[{key:'mensajero',label:'Mensajero'}].concat(multi?[{key:'dias',label:'Días',num:true}]:[{key:'primera',label:'Salió',num:true}]).concat([{key:'salida',label:'Llevó',num:true}])
    .concat(HORAS_CORTE.map(function(hh){return{key:'c'+hh,label:hh+':00',num:true,html:true};}))
    .concat([{key:'ent',label:'Final',num:true},{key:'rep',label:'Reprog.',num:true},{key:'can',label:'Cancel.',num:true},{key:'pen',label:'Pend.',num:true},{key:'pct',label:'% entrega',num:true},{key:'oper',label:'% operac.',num:true}]);
  var colsDia=[{key:'fecha',label:'Día'},{key:'llegada',label:'Llegó',num:true},{key:'salida',label:'Salió',num:true}]
    .concat(HORAS_CORTE.map(function(hh){return{key:'c'+hh,label:hh+':00',num:true};}))
    .concat([{key:'ent',label:'Entregados',num:true},{key:'pct',label:'% final',num:true},{key:'oper',label:'% operac.',num:true}]);
  var notasHTML=notas.length===0?'<div style="font-size:12px;color:#999">Sin notas del personal para este período.</div>':notas.map(function(n){
    return '<div style="border-left:3px solid #C8A84B;background:#FDF8EC;border-radius:6px;padding:10px 12px;margin-bottom:8px"><div style="font-size:10px;color:#A0842A;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:4px">'+escHTML(fmtDiaLargo(n.fecha))+' · '+escHTML(n.autor||'—')+' · '+escHTML(horaCL(n.created_at))+'</div><div style="font-size:13px;color:#333;white-space:pre-wrap;line-height:1.5">'+escHTML(n.texto)+'</div></div>';
  }).join('');
  var titulo=periodo.desde?nombreArchivoInforme('DE CIERRE',periodo.desde,periodo.hasta):limpiarNombreArchivo('INFORME DE CIERRE '+periodo.label);
  return estiloBaseHTML(titulo)
    +headerReciboHTML('Informe de Cierre · Operaciones',periodo.label)
    +(compacto?'':barraAccionesHTML(titulo))
    +'<div style="padding:16px;max-width:980px;margin:0 auto">'
    +(compacto?'<div style="background:#FDF8EC;border:1px solid #EDE3C8;border-radius:10px;padding:10px 14px;font-size:12px;color:#A0842A;font-weight:700;margin-bottom:16px">Resumen del informe. El informe completo (mensajeros, calidad, carga que no salió con sus códigos y detalle) va adjunto en este correo.</div>':'')
    +(t.diaEnCurso?'<div style="background:#FFF4E5;border:1px solid #E8B04B;color:#8a5a00;border-radius:10px;padding:10px 14px;font-size:12px;font-weight:700;margin-bottom:16px">El día de hoy todavía está en curso: los cortes que aún no llegan su hora y el final de ruta se completarán solos al volver a generar el informe.</div>':'')
    +heroCierreHTML(t)
    +(alertas?alertasHTML(alertas,compacto):'')
    +(compacto?'':tarjetaHTML('Avance por corte horario (% entregado sobre lo que salió a ruta)',svgCortesHTML(t,dias)))
    +(multi&&!compacto?tarjetaHTML('Tendencia diaria',svgTendenciaHTML(dias)):'')
    +tarjetaHTML('Resumen del '+(multi?'período':'día'),
       gridHTML(150,[infoBoxHTML('Período',periodo.label),infoBoxHTML('Días incluidos',String(dias.length)),infoBoxHTML('Generado por',generadoPor),infoBoxHTML('Generado el',fechaHoraCL(new Date().toISOString()))])
      +'<div style="height:10px"></div>'
      +gridHTML(150,[infoBoxHTML('Carga que llegó',fmtN(t.llegada),true),infoBoxHTML('Salió a ruta',fmtN(t.salida),true),infoBoxHTML('Entregados (final de ruta)',fmtN(t.ent),true),infoBoxHTML('% de entrega final',pct(t.ent,t.salida),true),infoBoxHTML('% operacional total',oper(t.ent,t.rep,t.can),true)])
      +'<div style="height:10px"></div>'
      +gridHTML(150,[infoBoxHTML('Salida: carga del día',fmtN(t.salidaDia)),infoBoxHTML('Salida: de días anteriores',fmtN(t.salidaAnt)),infoBoxHTML('Reprogramados',fmtN(t.rep)),infoBoxHTML('Cancelados',fmtN(t.can)),infoBoxHTML('Sin cierre (pendiente / otro)',fmtN(t.pen+t.otr)),infoBoxHTML('Entregados después de las 23:00',fmtN(t.tardias)),infoBoxHTML('Retenidas por operación (FERNANDOCHECK)',fmtN(t.retenidas)+(t.retenidas?' · '+fmtN(t.retenidasDia)+' del día · '+fmtN(t.retenidasEnt)+' entregadas después':''))]))
    +(compacto?'':indicadoresOperacionHTML(t,dias,extra))
    +(extra?incidenciasHTML(extra,compacto):'')
    +tarjetaHTML('Cortes horarios — avance de entrega sobre lo que salió a ruta',tablaHTML(colsCortes,F.cortes))
    +(compacto?tarjetaHTML('Carga que llegó y no salió a ruta ('+fmtN(t.noSalio)+')',t.noSalio?gridHTML(200,[infoBoxHTML('Por cliente',t.noSalioPorCliente.map(function(c){return c.cliente+': '+c.n;}).join('\n')),infoBoxHTML('Estado al cierre',t.noSalioPorEstado.map(function(c){return nombreEstado(c.estado)+': '+c.n;}).join('\n'))]):'<div style="font-size:12px;color:#2E7D32;font-weight:700">Toda la carga que llegó salió a ruta.</div>'):tarjetaHTML('Carga que llegó y no salió a ruta ('+fmtN(t.noSalio)+')',
       (t.noSalio===0?'<div style="font-size:12px;color:#2E7D32;font-weight:700">Toda la carga que llegó salió a ruta '+(multi?'el mismo día.':'ese día.')+'</div>':
        gridHTML(200,[infoBoxHTML('Llegó y no salió',fmtN(t.noSalio)+' de '+fmtN(t.llegada)+' ('+pct(t.noSalio,t.llegada)+')',true),infoBoxHTML('De esas, retenidas por operación',fmtN(t.noSalioRet)),infoBoxHTML('Por cliente',t.noSalioPorCliente.map(function(c){return c.cliente+': '+c.n;}).join('\n')),infoBoxHTML('Estado al cierre',t.noSalioPorEstado.map(function(c){return nombreEstado(c.estado)+': '+c.n;}).join('\n'))])
        +'<div style="height:10px"></div>'
        +tablaHTML((multi?[{key:'dia',label:'Día'}]:[]).concat([{key:'codigo',label:'Código'},{key:'cliente',label:'Cliente'},{key:'comuna',label:'Comuna'},{key:'destinatario',label:'Destinatario'},{key:'estado',label:'Estado al cierre'}]),F.noSalio.slice(0,300),null,true)
        +(F.noSalio.length>300?'<div style="font-size:11px;color:#888;margin-top:6px">Se muestran 300 de '+fmtN(F.noSalio.length)+'. La lista completa está en el Excel.</div>':''))))
    +tarjetaHTML('Carga por cliente',tablaHTML(colsCli,F.clientes,F.totCli))
    +(compacto?'':comunasHTML(extra))
    +(compacto?tarjetaHTML('Mensajeros y calidad',gridHTML(170,[infoBoxHTML('Mensajeros en ruta',String(t.mensajeros.length),true),infoBoxHTML('No salieron (activos)',String(t.sinSalida.length),true),infoBoxHTML('Entregas con 2+ fotos',pct(t.cal.fotos2,t.cal.ent),true),infoBoxHTML('Marcadas por operador',fmtN(t.cal.panel)+' ('+pct(t.cal.panel,t.cal.ent)+')',true)])):'')
    +(compacto?'':tarjetaHTML('Mensajeros que salieron a ruta',tablaHTML(colsMen,F.mens,F.totMen,true)))
    +(compacto?'':tarjetaHTML('Calidad de entrega',
       gridHTML(170,[infoBoxHTML('Entregas con 2 o más fotos',pct(t.cal.fotos2,t.cal.ent),true),infoBoxHTML('Entregas sin 2 fotos',fmtN(t.cal.sinFotos),true),infoBoxHTML('Marcadas por operador (no desde la app)',fmtN(t.cal.panel)+' ('+pct(t.cal.panel,t.cal.ent)+')',true),infoBoxHTML('Reprogramados con GPS',fmtN(t.cal.repGps)+' de '+fmtN(t.cal.rep)+' ('+pct(t.cal.repGps,t.cal.rep)+')',true)])
       +(t.marcadasPor.length?'<div style="font-size:11px;color:#888;margin:8px 0 2px">Marcadas por: '+escHTML(t.marcadasPor.map(function(u){return u.usuario+' ('+fmtN(u.n)+')';}).join(' · '))+'</div>':'')
       +'<div style="height:8px"></div>'
       +tablaHTML([{key:'mensajero',label:'Mensajero'},{key:'ent',label:'Entregados',num:true},{key:'fotos2',label:'Con 2+ fotos',num:true},{key:'sinFotos',label:'Sin 2 fotos',num:true},{key:'panel',label:'Marcadas por operador',num:true},{key:'rep',label:'Reprog.',num:true},{key:'repGps',label:'Reprog. con GPS',num:true}],F.calidad,F.totCal,true)))
    +(compacto?'':tarjetaHTML('Mensajeros activos que no salieron a ruta ('+F.sinSalida.length+')',
       (F.sinSalida.length?'<div style="font-size:11px;color:#888;margin-bottom:8px">Mensajeros activos en el sistema sin ninguna salida a ruta registrada '+(multi?'en esos días':'ese día')+'. "Entregas registradas" = entregas marcadas con su usuario aunque no haya salido a ruta ese día.</div>':'')
       +tablaHTML([{key:'mensajero',label:'Mensajero'}].concat(multi?[{key:'dias',label:'Días sin salir',num:true}]:[]).concat([{key:'entregas',label:'Entregas registradas',num:true}]),F.sinSalida,null,true)))
    +(multi&&!compacto?tarjetaHTML('Detalle por día (% de entrega en cada corte)',tablaHTML(colsDia,F.porDia,null,true)):'')
    +tarjetaHTML('Notas del personal administrativo',notasHTML)
    +'</div>'
    +piePaginaHTML('Informe generado automáticamente desde el sistema. Llegó = envíos recibidos con fecha del día. Salió a ruta = envíos asignados a un mensajero ese día (incluye carga de días anteriores; no incluye las piezas retenidas por operación en el usuario FERNANDOCHECK, que se informan aparte). Cortes = entregados hasta esa hora. Final de ruta = último estado hasta las 06:00 del día siguiente. % operacional = entregados ÷ (entregados + reprogramados + cancelados).')
    +'</body></html>';
}

/*</NUCLEO_INFORME>*/
function exportarCierreExcel(dias,t,notas,periodo,extra){
  var multi=dias.length>1;
  var F=construirFilasCierre(dias,t);
  var hojas=[];
  hojas.push({name:'Resumen',headers:['Indicador','Valor'],rows:[
    ['Período',periodo.label],['Días incluidos',dias.length],['Carga que llegó',t.llegada],['Salió a ruta',t.salida],['Salida: carga del día',t.salidaDia],['Salida: de días anteriores',t.salidaAnt],
    ['Entregados (final de ruta)',t.ent],['Reprogramados',t.rep],['Cancelados',t.can],['Sin cierre (pendiente / otro)',t.pen+t.otr],['Entregados después de las 23:00',t.tardias],['Retenidas por operación (FERNANDOCHECK)',t.retenidas],['Retenidas: carga del día',t.retenidasDia],['Retenidas: entregadas después',t.retenidasEnt],['Llegó y no salió',t.noSalio],['Entregas con 2+ fotos',pct(t.cal.fotos2,t.cal.ent)],['Marcadas por operador',t.cal.panel],['Reprogramados con GPS',t.cal.repGps],
    ['% de entrega final',pct(t.ent,t.salida)],['% operacional total',oper(t.ent,t.rep,t.can)]]});
  hojas.push({name:'Cortes',headers:['Corte','Entregados acumulados','% sobre salida a ruta','Sin entregar'],rows:F.cortes.map(function(c){return[c.corte,c.entregados,c.pct,c.porEntregar];})});
  hojas.push({name:'Clientes',headers:['Cliente','Llegó','Salió a ruta','Entregados','Reprogramados','Cancelados','Pendientes','% entrega'],
    rows:t.clientes.map(function(c){return[c.cliente,c.llegada,c.salida,c.ent,c.rep,c.can,c.pen,pct(c.ent,c.salida)];}),totalsRow:['TOTAL',t.llegada,t.salida,t.ent,t.rep,t.can,t.pen,pct(t.ent,t.salida)]});
  hojas.push({name:'Mensajeros',headers:['Mensajero','Días','Llevó'].concat(HORAS_CORTE.map(function(hh){return 'Entregados '+hh+':00';})).concat(['Entregados final','Reprogramados','Cancelados','Pendientes','% entrega','% operacional']),
    rows:t.mensajeros.map(function(m){return[m.mensajero,m.dias,m.salida].concat(m.cortes).concat([m.ent,m.rep,m.can,m.pen+m.otr,pct(m.ent,m.salida),oper(m.ent,m.rep,m.can)]);}),
    totalsRow:['TOTAL','',t.salida].concat(t.cortes).concat([t.ent,t.rep,t.can,t.pen+t.otr,pct(t.ent,t.salida),oper(t.ent,t.rep,t.can)])});
  if(multi)hojas.push({name:'Por día',headers:['Día','Llegó','Salió a ruta'].concat(HORAS_CORTE.map(function(hh){return '% '+hh+':00';})).concat(['Entregados','% final','% operacional']),
    rows:F.porDia.map(function(d){return[d.fecha,d.llegada,d.salida].concat(HORAS_CORTE.map(function(hh){return d['c'+hh];})).concat([d.ent,d.pct,d.oper]);})});
  hojas.push({name:'Llegó y no salió',headers:['Día','Código','Cliente','Comuna','Destinatario','Estado al cierre','Retenida por operación'],rows:t.noSalioCodigos.map(function(c){return[fmtDMY(c.dia),c.codigo,c.cliente,c.comuna||'',c.destinatario||'',nombreEstado(c.estado),c.retenida?'Sí':''];})});
  hojas.push({name:'Calidad',headers:['Mensajero','Entregados','Con 2+ fotos','Sin 2 fotos','Marcadas por operador','Reprogramados','Reprog. con GPS'],rows:t.mensajeros.map(function(m){return[m.mensajero,m.ent,m.fotos2,m.sinFotos,m.panel,m.rep,m.repGps];}),totalsRow:['TOTAL',t.cal.ent,t.cal.fotos2,t.cal.sinFotos,t.cal.panel,t.cal.rep,t.cal.repGps]});
  hojas.push({name:'Retenidas',headers:['Día','Código','Cliente','Carga','Cómo terminó'],rows:t.retenidasCodigos.map(function(c){return[fmtDMY(c.dia),c.codigo,c.cliente,c.del_dia?'Del día':'De días anteriores',c.estado==='en_ruta'?'Sigue retenida':nombreEstado(c.estado)];})});
  hojas.push({name:'Sin cierre',headers:['Día','Código','Mensajero','Cliente','Estado registrado'],rows:t.sinCierreCodigos.map(function(c){return[fmtDMY(c.dia),c.codigo,c.mensajero,c.cliente,c.estado==='en_ruta'?'Sigue en ruta (sin gestión)':nombreEstado(c.estado)];})});
  hojas.push({name:'Sin 2 fotos',headers:['Día','Código','Mensajero','Cliente','Fotos'],rows:t.sinFotosCodigos.map(function(c){return[fmtDMY(c.dia),c.codigo,c.mensajero,c.cliente,c.fotos];})});
  hojas.push({name:'Sin salida',headers:['Mensajero','Días sin salir','Días del período','Entregas registradas'],rows:t.sinSalida.map(function(x){return[x.mensajero,x.dias,dias.length,x.entregas];})});
  if(extra&&extra.incidencias&&extra.incidencias.total){var I=extra.incidencias;
    hojas.push({name:'Incidencias',headers:['Mensajero','Reportes','Por qué','Resueltas','Solución dada'],rows:(I.por_mensajero||[]).map(function(m){return[m.mensajero,m.n,(m.motivos||[]).map(function(x){return x.motivo+' ('+x.n+')';}).join('; '),m.resueltas,(m.soluciones||[]).map(function(x){return x.resolucion+' ('+x.n+')';}).join('; ')];}),
      totalsRow:['TOTAL',I.total,'',I.resueltas,'Resueltas por Fernando: '+(I.resueltas_fernando||0)+' ('+pct(I.resueltas_fernando||0,I.total)+')']});}
  if(extra&&extra.comunas&&extra.comunas.length)hojas.push({name:'Comunas',headers:['Comuna','Recibidos','Entregados','% entrega','Pendientes','Reprogramados','Cancelados','Siniestros','Retornos','Bodega cancelado','Bodega por fecha'],rows:extra.comunas.map(function(c){return[c.comuna,c.total,c.entregado,pct(c.entregado,c.total-(c.bodega_fecha||0)),c.pendiente,c.reprogramado,c.cancelado,c.siniestro,c.retorno,c.bodega_cancelado,c.bodega_fecha];})});
  hojas.push({name:'Notas',headers:['Día','Autor','Hora','Nota'],rows:notas.map(function(n){return[fmtDMY(n.fecha),n.autor||'',horaCL(n.created_at),n.texto];})});
  exportToExcel(nombreArchivoInforme('DE CIERRE',periodo.desde,periodo.hasta),hojas);
}

// Trae los días en paralelo (de a 4 para no saturar la base). Cada día tarda ~0,5 s en el servidor.
async function traerDias(lista,onAvance){
  var resultados=new Array(lista.length);var i=0;var hechos=0;
  async function worker(){
    while(i<lista.length){
      var idx=i++;
      var r=await db.rpc('informe_cierre_dia',{p_dia:lista[idx]});
      if(r.error)throw r.error;
      resultados[idx]=r.data;hechos++;if(onAvance)onAvance(hechos,lista.length);
    }
  }
  var ws=[];for(var k=0;k<Math.min(4,lista.length);k++)ws.push(worker());
  await Promise.all(ws);
  return resultados;
}

// ══════════════════════════════════════════════════════════════════════════════════════
// UI COMÚN DE INFORMES (08-11-2026) — estilo oscuro/dorado igual al Centro de control.
// ══════════════════════════════════════════════════════════════════════════════════════
var IX={
  fondo:'radial-gradient(120% 90% at 30% 0%,#3a3f2b 0%,#22261a 45%,#14170f 100%)',
  borde:'1px solid rgba(200,168,75,.35)',
  sombra:'0 24px 50px rgba(20,22,15,.30), inset 0 1px 0 rgba(255,255,255,.08)',
  txt:'#e9e4d2',suave:'rgba(233,228,210,.66)',oro:'#e8c766',verde:'#36c47f',rojo:'#ff7b70',ambar:'#f0b94a',azul:'#7fc4e6',morado:'#c08ae6'
};
function ixCaja(extra){return Object.assign({position:'relative',borderRadius:20,overflow:'hidden',background:IX.fondo,border:IX.borde,boxShadow:IX.sombra,color:IX.txt},extra||{});}
function ixVidrio(extra){return Object.assign({borderRadius:14,background:'linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.03))',border:'1px solid rgba(255,255,255,.10)',boxShadow:'inset 0 1px 0 rgba(255,255,255,.08)'},extra||{});}
function ixEtiqueta(t){return h('div',{style:{fontSize:10.5,letterSpacing:1.6,textTransform:'uppercase',color:IX.suave,fontWeight:800}},t);}
function ixTitulo(t,sub){return h('div',null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,letterSpacing:2.2,color:'#fff',lineHeight:1}},t),sub&&h('div',{style:{fontSize:12,color:IX.suave,marginTop:3}},sub));}
function ixBoton(txt,on,o){o=o||{};var prim=!!o.prim;return h('button',{type:'button',onClick:on,disabled:o.disabled,title:o.title,style:{padding:o.chico?'7px 12px':'9px 16px',borderRadius:10,cursor:o.disabled?'default':'pointer',fontWeight:800,fontSize:o.chico?11.5:12.5,letterSpacing:.4,whiteSpace:'nowrap',opacity:o.disabled?.55:1,
  border:'1px solid '+(prim||o.activo?'#e8c766':'rgba(255,255,255,.16)'),background:prim||o.activo?'linear-gradient(135deg,#e8c766,#b08a2e)':'rgba(255,255,255,.06)',color:prim||o.activo?'#1a1d13':IX.txt,boxShadow:prim||o.activo?'0 6px 14px rgba(200,168,75,.35)':'none'}},txt);}
function ixKpi(lbl,val,o){o=o||{};var col=o.color||'#fff';
  return h('div',{key:lbl,style:ixVidrio({padding:'12px 14px',flex:o.flex||'1 1 150px',minWidth:0})},
    ixEtiqueta(lbl),
    h('div',{style:{fontFamily:'Bebas Neue',fontSize:o.grande?36:30,lineHeight:1.05,color:col,textShadow:'0 0 16px '+col+'55',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},val),
    o.delta!=null&&o.delta!==''&&h('div',{style:{fontSize:11,fontWeight:800,color:o.deltaColor||IX.suave}},o.delta),
    o.sub&&h('div',{style:{fontSize:11.5,color:IX.suave,marginTop:1}},o.sub));}
// Variación vs período anterior. esPct = puntos porcentuales; mejorAlto = subir es bueno.
function ixDelta(act,ant,esPct,mejorAlto){
  if(ant==null||act==null||!isFinite(ant)||!isFinite(act))return null;
  var d=act-ant;if(Math.abs(d)<(esPct?0.05:0.5))return{t:'= igual que el día anterior',c:IX.suave};
  var bueno=mejorAlto===false?d<0:d>0;
  var txt=(d>0?'▲ +':'▼ −')+(esPct?Math.abs(d).toFixed(1).replace('.',',')+' pts':fmtN(Math.abs(Math.round(d))))+' vs día anterior';
  return{t:txt,c:mejorAlto==null?IX.suave:(bueno?IX.verde:IX.rojo)};}
function ixColorPct(p){return p==null?IX.suave:p>=97?IX.verde:p>=93?'#9bd36a':p>=88?IX.ambar:IX.rojo;}
function copiarAlPortapapeles(txt,toast,msg){
  var ok=function(){toast&&toast(msg||'Copiado');};
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(ok,function(){fallback();});return;}}catch(e){}
  fallback();
  function fallback(){var ta=document.createElement('textarea');ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');ok();}catch(e){toast&&toast('No se pudo copiar');}document.body.removeChild(ta);}
}

// ── Gráficos SVG (React) ──
function GraficoCortes(p){
  var t=p.t,dias=p.dias,multi=dias.length>1;
  var pts=HORAS_CORTE.map(function(hh,i){var pas=multi||cortePasado(dias[0].dia,hh);return{l:hh+':00',v:pas?pctNum(t.cortes[i],t.salida):null,n:t.cortes[i]};});
  pts.push({l:'Final',v:pctNum(t.ent,t.salida),n:t.ent});
  var W=820,H=230,PL=40,PR=16,PT=20,PB=30;
  var vals=pts.filter(function(x){return x.v!=null;}).map(function(x){return x.v;});
  var yMin=vals.length?Math.max(0,Math.floor((Math.min.apply(null,vals)-5)/10)*10):0;
  var X=function(i){return PL+i*(W-PL-PR)/(pts.length-1);},Y=function(v){return PT+(1-(v-yMin)/(100-yMin||1))*(H-PT-PB);};
  var valid=pts.map(function(x,i){return x.v==null?null:[X(i),Y(x.v)];});
  var linea='',first=null,last=null;valid.forEach(function(q){if(!q)return;linea+=(linea?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1);if(!first)first=q;last=q;});
  var area=first&&last&&first!==last?linea+' L'+last[0].toFixed(1)+' '+(H-PB)+' L'+first[0].toFixed(1)+' '+(H-PB)+' Z':'';
  var grid=[];for(var v=yMin;v<=100;v+=(100-yMin)>40?20:10)grid.push(v);
  return h('svg',{viewBox:'0 0 '+W+' '+H,width:'100%',style:{display:'block',overflow:'visible'}},
    h('defs',null,h('linearGradient',{id:'gcA',x1:0,y1:0,x2:0,y2:1},h('stop',{offset:'0%',stopColor:'#e8c766',stopOpacity:.45}),h('stop',{offset:'100%',stopColor:'#e8c766',stopOpacity:0}))),
    grid.map(function(g){return h('g',{key:g},h('line',{x1:PL,x2:W-PR,y1:Y(g),y2:Y(g),stroke:'rgba(255,255,255,.08)',strokeDasharray:g===100?'':'3 4'}),h('text',{x:PL-6,y:Y(g)+3,textAnchor:'end',fontSize:9.5,fill:IX.suave,fontWeight:700},g+'%'));}),
    area&&h('path',{d:area,fill:'url(#gcA)'}),
    linea&&h('path',{d:linea,fill:'none',stroke:'#e8c766',strokeWidth:2.8,strokeLinejoin:'round',strokeLinecap:'round',style:{filter:'drop-shadow(0 0 6px rgba(232,199,102,.6))'}}),
    pts.map(function(x,i){return h('g',{key:x.l},
      x.v!=null&&h('circle',{cx:X(i),cy:Y(x.v),r:i===pts.length-1?5.5:4,fill:i===pts.length-1?ixColorPct(x.v):'#1a1d13',stroke:'#e8c766',strokeWidth:2},h('title',null,x.l+': '+fmtN(x.n)+' entregados ('+pct(x.n,t.salida)+')')),
      x.v!=null&&h('text',{x:X(i),y:Y(x.v)-10,textAnchor:'middle',fontSize:10.5,fontWeight:800,fill:'#fff'},x.v.toFixed(1).replace('.',',')+'%'),
      h('text',{x:X(i),y:H-PB+16,textAnchor:'middle',fontSize:10,fill:x.v==null?'rgba(233,228,210,.35)':IX.suave,fontWeight:700},x.v==null?x.l+' · en curso':x.l));}));
}
function Dona(p){
  var segs=p.segs.filter(function(s){return s.n>0;}),tot=segs.reduce(function(a,s){return a+s.n;},0),size=p.size||150,r=size/2-12,c=2*Math.PI*r,acc=0;
  return h('div',{style:{display:'flex',alignItems:'center',gap:16,flexWrap:'wrap'}},
    h('div',{style:{position:'relative',width:size,height:size,flex:'none'}},
      h('svg',{width:size,height:size,style:{transform:'rotate(-90deg)',filter:'drop-shadow(0 8px 14px rgba(0,0,0,.4))'}},
        h('circle',{cx:size/2,cy:size/2,r:r,fill:'none',stroke:'rgba(255,255,255,.08)',strokeWidth:18}),
        segs.map(function(s){var len=tot?s.n/tot*c:0;var el=h('circle',{key:s.l,cx:size/2,cy:size/2,r:r,fill:'none',stroke:s.c,strokeWidth:18,strokeDasharray:len+' '+(c-len),strokeDashoffset:-acc},h('title',null,s.l+': '+fmtN(s.n)));acc+=len;return el;})),
      h('div',{style:{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center'}},
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:30,color:'#fff',lineHeight:1}},p.centro),
        h('div',{style:{fontSize:9.5,letterSpacing:1.4,color:IX.suave,fontWeight:800,textTransform:'uppercase'}},p.centroSub))),
    h('div',{style:{display:'flex',flexDirection:'column',gap:6,minWidth:150,flex:1}},
      p.segs.map(function(s){return h('div',{key:s.l,style:{display:'flex',alignItems:'center',gap:8,fontSize:12}},
        h('span',{style:{width:10,height:10,borderRadius:3,background:s.c,boxShadow:'0 0 8px '+s.c}}),
        h('span',{style:{flex:1,color:IX.txt}},s.l),
        h('b',{style:{color:'#fff',fontVariantNumeric:'tabular-nums'}},fmtN(s.n)),
        h('span',{style:{color:IX.suave,minWidth:46,textAlign:'right'}},tot?pct(s.n,tot):'—'));})));
}
function BarrasPct(p){
  // filas: [{l, v (0-100), sub}] — barra 3D con brillo
  return h('div',{style:{display:'flex',flexDirection:'column',gap:7}},
    p.filas.length===0?h('div',{style:{fontSize:12,color:IX.suave}},p.vacio||'Sin datos.'):
    p.filas.map(function(f){var col=f.color||ixColorPct(f.v);return h('div',{key:f.l,title:f.tip||''},
      h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,fontSize:12,marginBottom:3}},
        h('span',{style:{color:IX.txt,fontWeight:700,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},f.l),
        h('span',{style:{color:col,fontWeight:800,whiteSpace:'nowrap'}},f.vTxt!=null?f.vTxt:(f.v==null?'—':f.v.toFixed(1).replace('.',',')+'%'),f.sub&&h('span',{style:{color:IX.suave,fontWeight:600}},' · '+f.sub))),
      h('div',{style:{height:9,borderRadius:6,background:'rgba(255,255,255,.08)',boxShadow:'inset 0 1px 3px rgba(0,0,0,.5)',overflow:'hidden'}},
        h('div',{style:{position:'relative',height:'100%',width:Math.max(0,Math.min(100,f.ancho!=null?f.ancho:(f.v||0)))+'%',borderRadius:6,background:'linear-gradient(180deg,'+col+','+col+'aa)',boxShadow:'0 0 10px '+col+'88',transition:'width 1s cubic-bezier(.22,1,.36,1)'}},
          h('div',{style:{position:'absolute',left:2,right:2,top:1,height:'40%',borderRadius:6,background:'linear-gradient(180deg,rgba(255,255,255,.55),rgba(255,255,255,0))'}}))));}));
}
function TendenciaDias(p){
  var dias=p.dias;var W=1300,H=230,PL=44,PR=16,PT=18,PB=28;
  var pts=dias.map(function(d){var sal=+d.salida.total||0,f=d.final||{};return{d:d.dia,sal:sal,v:pctNum(+f.entregados||0,sal)};});
  var maxS=Math.max.apply(null,pts.map(function(x){return x.sal;}).concat([1]));
  var vals=pts.filter(function(x){return x.v!=null;}).map(function(x){return x.v;});
  var yMin=vals.length?Math.max(0,Math.floor((Math.min.apply(null,vals)-3)/5)*5):0;
  var bw=(W-PL-PR)/Math.max(1,pts.length);
  var X=function(i){return PL+bw*i+bw/2;},Y=function(v){return PT+(1-(v-yMin)/(100-yMin||1))*(H-PT-PB);};
  var linea=pts.map(function(x,i){return x.v==null?'':((i?'L':'M')+X(i).toFixed(1)+' '+Y(x.v).toFixed(1));}).join(' ');
  var cada=Math.ceil(pts.length/12);
  return h('svg',{viewBox:'0 0 '+W+' '+H,width:'100%',style:{display:'block',overflow:'visible'}},
    [yMin,(yMin+100)/2,100].map(function(g){return h('g',{key:g},h('line',{x1:PL,x2:W-PR,y1:Y(g),y2:Y(g),stroke:'rgba(255,255,255,.08)',strokeDasharray:'3 4'}),h('text',{x:PL-6,y:Y(g)+3,textAnchor:'end',fontSize:9.5,fill:IX.suave,fontWeight:700},Math.round(g)+'%'));}),
    pts.map(function(x,i){var hh=(x.sal/maxS)*(H-PT-PB)*0.55;return h('rect',{key:'b'+i,x:X(i)-bw*0.32,y:H-PB-hh,width:bw*0.64,height:hh,rx:3,fill:'rgba(127,196,230,.22)',stroke:'rgba(127,196,230,.45)'},h('title',null,fmtDiaLargo(x.d)+': salió '+fmtN(x.sal)));}),
    h('path',{d:linea,fill:'none',stroke:'#e8c766',strokeWidth:2.6,strokeLinejoin:'round',style:{filter:'drop-shadow(0 0 6px rgba(232,199,102,.6))'}}),
    pts.map(function(x,i){return h('g',{key:'p'+i},
      x.v!=null&&h('circle',{cx:X(i),cy:Y(x.v),r:3.6,fill:ixColorPct(x.v),stroke:'#1a1d13',strokeWidth:1.5},h('title',null,fmtDiaLargo(x.d)+' — '+x.v.toFixed(1).replace('.',',')+'% de entrega · salió '+fmtN(x.sal))),
      (i%cada===0||i===pts.length-1)&&h('text',{x:X(i),y:H-PB+15,textAnchor:'middle',fontSize:9.5,fill:IX.suave,fontWeight:700},x.d.slice(8,10)+'/'+x.d.slice(5,7)));}));
}

// Texto corto del cierre para pegar en WhatsApp o correo.
function textoResumenCierre(dias,t,alertas,periodo,extra){
  var multi=dias.length>1,L=[];
  L.push('*Informe de cierre TransPgso*');L.push(periodo.label);L.push('');
  L.push('Llegó: '+fmtN(t.llegada)+' · Salió a ruta: '+fmtN(t.salida));
  L.push('Entregados: '+fmtN(t.ent)+' ('+pct(t.ent,t.salida)+' de entrega final)');
  L.push('% operacional: '+oper(t.ent,t.rep,t.can));
  L.push('Reprogramados: '+fmtN(t.rep)+' · Cancelados: '+fmtN(t.can)+' · Sin cierre: '+fmtN(t.pen+t.otr));
  if(t.noSalio)L.push('Llegó y no salió: '+fmtN(t.noSalio));
  var cs=HORAS_CORTE.map(function(hh,i){return (multi||cortePasado(dias[0].dia,hh))?hh+'h '+pct(t.cortes[i],t.salida):null;}).filter(Boolean);
  if(cs.length)L.push('Cortes: '+cs.join(' · '));
  var I=extra&&extra.incidencias;
  if(I&&I.total){L.push('');L.push('*Incidencias de operadores*');L.push('Reportadas: '+fmtN(I.total)+' · Resueltas: '+fmtN(I.resueltas)+' ('+pct(I.resueltas,I.total)+') · Resueltas por Fernando: '+pct(I.resueltas_fernando||0,I.total));
    (I.por_mensajero||[]).slice(0,5).forEach(function(m){L.push('- '+m.mensajero+': '+m.n+' ('+((m.motivos||[])[0]||{}).motivo+')');});}
  var al=(alertas||[]).filter(function(a){return a.nivel!=='info';});
  if(al.length){L.push('');L.push('*Alertas ('+al.length+')*');al.forEach(function(a){L.push('- '+a.texto);});}
  else{L.push('');L.push('Sin alertas: todo dentro de las metas.');}
  return L.join('\n');
}

function CockpitCierre(p){
  var d=p.datos,t=d.total,pv=d.prevTotal,dias=d.dias,multi=dias.length>1,al=p.alertas||[];
  var nAlta=al.filter(function(a){return a.nivel==='alta';}).length,nMedia=al.filter(function(a){return a.nivel==='media';}).length;
  var pF=pctNum(t.ent,t.salida),pO=pctNum(t.ent,t.ent+t.rep+t.can);
  var pvF=pv?pctNum(pv.ent,pv.salida):null,pvO=pv?pctNum(pv.ent,pv.ent+pv.rep+pv.can):null;
  var dl=function(a,b,esPct,mejor){if(multi||!pv||t.diaEnCurso)return null;return ixDelta(a,b,esPct,mejor);};
  var kp=function(lbl,val,o,dd){var x=dd;return ixKpi(lbl,val,Object.assign({},o,{delta:x&&x.t,deltaColor:x&&x.c}));};
  var minP=(p.cfg&&p.cfg.minPiezas)||5;
  var mens=t.mensajeros.filter(function(m){return m.salida>=minP;}).map(function(m){return{l:m.mensajero,v:pctNum(m.ent,m.salida),sub:fmtN(m.ent)+'/'+fmtN(m.salida),tip:'Reprog. '+m.rep+' · Cancel. '+m.can+' · Sin cierre '+(m.pen+m.otr)};});
  var mejores=mens.slice().sort(function(a,b){return b.v-a.v;}).slice(0,6),peores=mens.slice().sort(function(a,b){return a.v-b.v;}).slice(0,6);
  var clis=t.clientes.filter(function(c){return c.salida>0;}).slice(0,8).map(function(c){return{l:c.cliente,v:pctNum(c.ent,c.salida),sub:fmtN(c.ent)+'/'+fmtN(c.salida)+(c.noSalio?' · '+c.noSalio+' no salió':'')};});
  var panel=function(tit,sub,cont,extra){return h('div',{style:ixVidrio(Object.assign({padding:'14px 16px',minWidth:0},extra||{}))},h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,marginBottom:10}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1.4,color:'#fff'}},tit),sub&&h('div',{style:{fontSize:11,color:IX.suave}},sub)),cont);};
  return h('div',{style:ixCaja({marginBottom:14,padding:'18px 20px 20px'})},
    h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:12,flexWrap:'wrap',marginBottom:14}},
      ixTitulo('Cierre · '+d.periodo.label,(multi?dias.length+' días':'Un día')+' · '+(t.diaEnCurso?'en curso, se completa al volver a generar':'cerrado')+' · '+t.mensajeros.length+' mensajeros en ruta'),
      h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}},
        h('span',{style:{padding:'5px 11px',borderRadius:999,fontSize:11,fontWeight:800,background:nAlta?'rgba(255,123,112,.16)':'rgba(54,196,127,.14)',border:'1px solid '+(nAlta?'rgba(255,123,112,.5)':'rgba(54,196,127,.45)'),color:nAlta?IX.rojo:IX.verde}},nAlta?nAlta+' alerta'+(nAlta>1?'s':'')+' alta'+(nAlta>1?'s':''):'Sin alertas altas'),
        nMedia>0&&h('span',{style:{padding:'5px 11px',borderRadius:999,fontSize:11,fontWeight:800,background:'rgba(240,185,74,.14)',border:'1px solid rgba(240,185,74,.45)',color:IX.ambar}},nMedia+' media'+(nMedia>1?'s':'')),
        p.acciones)),
    h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginBottom:12}},
      kp('Carga que llegó',fmtN(t.llegada),{sub:t.manual?fmtN(t.manual)+' manuales':null},dl(t.llegada,pv&&pv.llegada,false,null)),
      kp('Salió a ruta',fmtN(t.salida),{sub:fmtN(t.salidaDia)+' del día · '+fmtN(t.salidaAnt)+' anteriores'},dl(t.salida,pv&&pv.salida,false,null)),
      kp('Entregados',fmtN(t.ent),{color:IX.verde,sub:t.tardias?fmtN(t.tardias)+' después de las 23:00':null},dl(t.ent,pv&&pv.ent,false,true)),
      kp('% entrega final',pF==null?'—':pct(t.ent,t.salida),{color:ixColorPct(pF),grande:true},dl(pF,pvF,true,true)),
      kp('% operacional',pO==null?'—':oper(t.ent,t.rep,t.can),{color:ixColorPct(pO),grande:true},dl(pO,pvO,true,true)),
      kp('Sin cierre',fmtN(t.pen+t.otr),{color:(t.pen+t.otr)?IX.ambar:IX.verde,sub:fmtN(t.rep)+' reprog. · '+fmtN(t.can)+' cancel.'},dl(t.pen+t.otr,pv&&(pv.pen+pv.otr),false,false))),
    h('div',{style:{display:'grid',gridTemplateColumns:'minmax(0,1.5fr) minmax(0,1fr)',gap:12,marginBottom:12},className:'informes-grid'},
      panel('Avance por corte horario','% entregado sobre lo que salió a ruta',h(GraficoCortes,{t:t,dias:dias})),
      panel('Resultado de la ruta',fmtN(t.salida)+' piezas',h(Dona,{centro:pF==null?'—':pct(t.ent,t.salida),centroSub:'entregado',segs:[{l:'Entregados',n:t.ent,c:IX.verde},{l:'Reprogramados',n:t.rep,c:IX.morado},{l:'Cancelados',n:t.can,c:IX.rojo},{l:'Sin cierre',n:t.pen+t.otr,c:IX.ambar}]}))),
    multi&&h('div',{style:{marginBottom:12}},panel('Tendencia diaria','línea = % de entrega final · barras = salida a ruta',h(TendenciaDias,{dias:dias}))),
    h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))',gap:12}},
      panel('Mensajeros destacados','mín. '+minP+' piezas',h(BarrasPct,{filas:mejores,vacio:'Sin mensajeros con '+minP+'+ piezas.'})),
      panel('Mensajeros a reforzar','menor % de entrega',h(BarrasPct,{filas:peores,vacio:'Sin mensajeros con '+minP+'+ piezas.'})),
      panel('Clientes','% de entrega sobre salida',h(BarrasPct,{filas:clis,vacio:'Sin salida a ruta.'})),
      panel('Calidad de respaldo',null,h(BarrasPct,{filas:[
        {l:'Entregas con 2+ fotos',v:pctNum(t.cal.fotos2,t.cal.ent),sub:fmtN(t.cal.fotos2)+'/'+fmtN(t.cal.ent)},
        {l:'Marcadas desde la app',v:pctNum(t.cal.ent-t.cal.panel,t.cal.ent),sub:fmtN(t.cal.panel)+' por operador'},
        {l:'Reprogramados con GPS',v:pctNum(t.cal.repGps,t.cal.rep),sub:fmtN(t.cal.repGps)+'/'+fmtN(t.cal.rep)},
        {l:'Carga que salió a ruta',v:pctNum(t.llegada-t.noSalio,t.llegada),sub:fmtN(t.noSalio)+' no salió'}].filter(function(x){return x.v!=null;})}))),
    p.datos.extra&&h(PanelIncidencias,{I:p.datos.extra.incidencias,panel:panel,t:t,dias:dias,extra:p.datos.extra}));
}
function PanelIncidencias(p){
  var I=p.I||{total:0},t=p.t,panel=p.panel;
  var men=(I.por_mensajero||[]).slice(0,8),maxN=men.length?men[0].n:1;
  var resF=+I.resueltas_fernando||0,pF=pctNum(resF,I.total);
  var fr=ritmoFranjas(t,p.dias),maxF=Math.max.apply(null,fr.map(function(x){return x.n;}).concat([1]));
  var nm=t.mensajeros.length||0,jorn=t.mensajeros.reduce(function(a,m){return a+(m.dias||1);},0);
  return h('div',{style:{display:'grid',gridTemplateColumns:'minmax(0,1.6fr) minmax(0,1fr)',gap:12,marginTop:12},className:'informes-grid'},
    panel('Incidencias reportadas por operadores',I.total?fmtN(I.total)+' reportes · '+fmtN(I.codigos)+' piezas':'sin reportes',
      !I.total?h('div',{style:{fontSize:12,color:IX.verde,fontWeight:700}},'Sin incidencias reportadas en el período.'):
      h('div',null,
        h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginBottom:12}},
          ixKpi('Reportadas',fmtN(I.total),{flex:'1 1 110px'}),
          ixKpi('Resueltas',pct(I.resueltas,I.total),{color:I.resueltas>=I.total?IX.verde:IX.ambar,sub:fmtN(I.resueltas)+' de '+fmtN(I.total),flex:'1 1 110px'}),
          ixKpi('Resueltas por Fernando',pF==null?'—':pct(resF,I.total),{color:pF>=90?IX.verde:pF>=50?IX.ambar:IX.rojo,sub:fmtN(resF)+' de '+fmtN(I.total),flex:'1 1 150px'}),
          ixKpi('Pendientes',fmtN(I.total-I.resueltas),{color:(I.total-I.resueltas)?IX.rojo:IX.verde,flex:'1 1 110px'})),
        h('div',{style:{fontSize:11,color:IX.suave,marginBottom:8}},'Reportadas por: '+(I.por_operador||[]).map(function(x){return x.nombre+' '+x.n;}).join(' · ')),
        h('div',{style:{display:'flex',flexDirection:'column',gap:8}},men.map(function(m){
          var mot=(m.motivos||[]).map(function(x){return x.motivo+(x.n>1?' ('+x.n+')':'');}).join(' · ');
          var sol=(m.soluciones||[]).map(function(x){return x.resolucion;}).join(' · ');
          return h('div',{key:m.mensajero,style:{padding:'8px 10px',borderRadius:10,background:'rgba(0,0,0,.18)',border:'1px solid rgba(255,255,255,.07)'}},
            h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,alignItems:'baseline'}},
              h('b',{style:{color:'#fff',fontSize:12.5}},m.mensajero),
              h('span',{style:{fontSize:11.5,fontWeight:800,color:m.resueltas>=m.n?IX.verde:IX.ambar}},m.n+' reporte'+(m.n>1?'s':'')+' · '+m.resueltas+' gestionado'+(m.resueltas===1?'':'s'))),
            h('div',{style:{height:6,borderRadius:4,background:'rgba(255,255,255,.08)',margin:'5px 0',overflow:'hidden'}},h('div',{style:{height:'100%',width:(m.n/maxN*100)+'%',background:'linear-gradient(90deg,#ff7b70,#f0b94a)',borderRadius:4}})),
            h('div',{style:{fontSize:11,color:IX.txt}},h('span',{style:{color:IX.suave}},'Por qué: '),mot),
            h('div',{style:{fontSize:11,color:sol?IX.verde:IX.suave,marginTop:2}},h('span',{style:{color:IX.suave}},'Solución: '),sol||(m.resueltas?'resuelta sin detalle':'sin solución registrada')));})))),
    panel('Pulso de la operación',nm+' mensajeros en ruta',
      h('div',null,
        h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginBottom:12}},
          ixKpi('Piezas por mensajero al día',jorn?(t.salida/jorn).toFixed(1).replace('.',','):'—',{flex:'1 1 120px'}),
          ixKpi('Salió el mismo día',pct(t.salidaDia,t.llegada),{color:IX.oro,flex:'1 1 120px'})),
        fr.length>0&&h('div',null,
          h('div',{style:{fontSize:10.5,letterSpacing:1.4,textTransform:'uppercase',color:IX.suave,fontWeight:800,marginBottom:6}},'Entregas por franja horaria'),
          h('div',{style:{display:'flex',alignItems:'flex-end',gap:6,height:120}},fr.map(function(x){var hh=Math.max(4,x.n/maxF*100);return h('div',{key:x.franja,title:x.franja+': '+fmtN(x.n)+' entregas',style:{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'flex-end',height:'100%'}},
            h('div',{style:{fontSize:10,fontWeight:800,color:'#fff',marginBottom:3}},fmtN(x.n)),
            h('div',{style:{width:'100%',height:hh+'%',borderRadius:'6px 6px 2px 2px',background:'linear-gradient(180deg,#ffe59a,#c8a84b 60%,#8a6a1c)',boxShadow:'0 0 10px rgba(232,199,102,.4)'}}),
            h('div',{style:{fontSize:9,color:IX.suave,marginTop:4,textAlign:'center',lineHeight:1.1}},x.franja.replace('Hasta las ','≤').replace('Después de las ','>').replace(':00 a ','-').replace(':00','h')));}))),
        p.extra.siniestros&&p.extra.siniestros.total>0&&h('div',{style:{marginTop:10,fontSize:11.5,color:IX.txt}},h('b',{style:{color:IX.rojo}},fmtN(p.extra.siniestros.total)+' siniestros'),' · '+(p.extra.siniestros.por_mensajero||[]).slice(0,3).map(function(x){return x.mensajero+' '+x.n;}).join(', ')))));
}

// ── Encabezado de la sección (navegación entre los 4 tipos de informe) ──
function HubInformes(p){
  var _s=useState({}),st=_s[0],setSt=_s[1];
  useEffect(function(){
    var vivo=true,hoy=fechaHoyCL(),ayer=sumarDias(hoy,-1),acc={};
    var put=function(k,v){acc[k]=v;if(vivo)setSt(Object.assign({},acc));};
    if(p.ver.cierre)db.rpc('informe_cierre_dia',{p_dia:ayer}).then(function(r){if(r.data){var s=+r.data.salida.total||0,e=+(r.data.final||{}).entregados||0;put('cierre',s?pct(e,s)+' entrega ayer':'Sin salida ayer');}}).catch(function(){});
    if(p.ver.novedades)db.from('cierres_ruta').select('estado_reporte').eq('fecha',hoy).then(function(r){var f=(r&&r.data)||[];put('novedades',!f.length?'Sin reporte hoy':f.some(function(x){return x.estado_reporte==='cerrado';})?'Hoy: cerrado':'Hoy: borrador');}).catch(function(){});
    if(p.ver.libre)db.from('informes').select('id',{count:'exact',head:true}).then(function(r){put('libre',(r&&r.count!=null?fmtN(r.count):'—')+' guardados');}).catch(function(){});
    if(p.ver.retornos){var m0=hoy.slice(0,7)+'-01';db.from('actas_retorno').select('id',{count:'exact',head:true}).gte('fecha',m0).then(function(r){var n=(r&&r.count)||0;put('retornos',n+' acta'+(n===1?'':'s')+' este mes');}).catch(function(){});}
    if(p.ver.siniestros){var m1=hoy.slice(0,7)+'-01';db.from('actas_siniestro').select('id',{count:'exact',head:true}).eq('anulada',false).gte('fecha',m1).then(function(r){var n=(r&&r.count)||0;put('siniestros',n+' acta'+(n===1?'':'s')+' este mes');}).catch(function(){});}
    if(p.ver.envios)db.from('informe_envios').select('activo').then(function(r){var f=(r&&r.data)||[];put('envios',f.filter(function(x){return x.activo;}).length+' activo'+(f.filter(function(x){return x.activo;}).length===1?'':'s')+' de '+f.length);}).catch(function(){});
    return function(){vivo=false;};
  },[]);
  var items=[
    {k:'cierre',t:'Informe de cierre',d:'Automático por día, semana, mes o rango: cortes, mensajeros, clientes y alertas.'},
    {k:'novedades',t:'Novedades del día',d:'Revisión de ruta, firmas, respaldos y pendientes del turno.'},
    {k:'libre',t:'Informe libre',d:'Redacta con plantillas e imágenes; sale con formato TransPgso.'},
    {k:'envios',t:'Envíos automáticos',d:'Programa qué informe llega por correo, cuándo y a quién.'},
    {k:'retornos',t:'Actas de retorno',d:'Por cliente: marca los paquetes devueltos y genera el acta en PDF o Excel.'},
    {k:'siniestros',t:'Actas de siniestro',d:'Ingresa los códigos y la situación; el informe se redacta solo, con número correlativo.'}
  ].filter(function(x){return p.ver[x.k];});
  return h('div',{style:ixCaja({marginBottom:16,padding:'18px 20px'})},
    h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:10,flexWrap:'wrap',marginBottom:14}},
      ixTitulo('Centro de informes','Elige el tipo de informe. Todos se exportan con el formato de TransPgso.'),
      h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
        h('span',{style:{fontSize:12.5,fontWeight:700,color:IX.suave}},'Idioma del informe'),
        h('div',{role:'group','aria-label':'Idioma del informe',style:{display:'inline-flex',gap:3,padding:3,borderRadius:11,background:'rgba(0,0,0,.3)',border:'1px solid rgba(255,255,255,.1)'}},
          [['es','Español'],['en','English'],['zh','中文']].map(function(o){var on=(p.idioma||'es')===o[0];return h('button',{key:o[0],type:'button','aria-pressed':on,onClick:function(){p.onIdioma(o[0]);},style:{padding:'7px 13px',borderRadius:8,border:'none',cursor:'pointer',fontWeight:700,fontSize:13,background:on?'#d9b553':'transparent',color:on?'#1a1d13':IX.txt}},o[1]);})))),
    h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:10}},
      items.map(function(x,i){var a=p.sub===x.k;return h('button',{key:x.k,type:'button',onClick:function(){p.onSub(x.k);},className:'ix-hub-card',
        style:{textAlign:'left',cursor:'pointer',padding:'14px 16px',borderRadius:16,position:'relative',overflow:'hidden',color:IX.txt,
          border:'1px solid '+(a?'#e8c766':'rgba(255,255,255,.12)'),
          background:a?'linear-gradient(150deg,rgba(232,199,102,.28),rgba(176,138,46,.12) 60%,rgba(255,255,255,.03))':'linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.02))',
          boxShadow:a?'0 14px 30px -10px rgba(232,199,102,.45), inset 0 1px 0 rgba(255,255,255,.2)':'inset 0 1px 0 rgba(255,255,255,.06)'}},
        h('div',{style:{position:'absolute',right:-8,top:-14,fontFamily:'Bebas Neue',fontSize:78,lineHeight:1,color:a?'rgba(232,199,102,.22)':'rgba(255,255,255,.05)'}},'0'+(i+1)),
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:20,letterSpacing:1.4,color:a?'#ffe59a':'#fff',position:'relative'}},x.t),
        h('div',{style:{fontSize:11.5,color:IX.suave,lineHeight:1.4,margin:'4px 0 10px',position:'relative',minHeight:32}},x.d),
        h('div',{style:{display:'inline-block',padding:'3px 10px',borderRadius:999,fontSize:10.5,fontWeight:800,letterSpacing:.4,background:'rgba(0,0,0,.28)',border:'1px solid rgba(255,255,255,.12)',color:a?'#ffe59a':IX.txt,position:'relative'}},st[x.k]||'…'));})));
}

function InformeCierre(props){
  var usuario=props.usuario, esAdmin=props.esAdmin||props.esSuperAdmin, toast=props.toast;
  var nombreUsuario=(usuario&&usuario.nombre)||'—';
  var hoy=fechaHoyCL();
  var _modo=useState('dia'),modo=_modo[0],setModo=_modo[1];
  var _fd=useState(hoy),fechaDia=_fd[0],setFechaDia=_fd[1];
  var _mes=useState(hoy.slice(0,7)),mes=_mes[0],setMes=_mes[1];
  var _d1=useState(sumarDias(hoy,-6)),desde=_d1[0],setDesde=_d1[1];
  var _d2=useState(hoy),hasta=_d2[0],setHasta=_d2[1];
  var _datos=useState(null),datos=_datos[0],setDatos=_datos[1];
  var _cargando=useState(false),cargando=_cargando[0],setCargando=_cargando[1];
  var _avance=useState(''),avance=_avance[0],setAvance=_avance[1];
  var _notas=useState([]),notas=_notas[0],setNotas=_notas[1];
  var _txt=useState(''),textoNota=_txt[0],setTextoNota=_txt[1];
  var _fn=useState(hoy),fechaNota=_fn[0],setFechaNota=_fn[1];
  var _guardandoNota=useState(false),guardandoNota=_guardandoNota[0],setGuardandoNota=_guardandoNota[1];

  var periodo=useMemo(function(){return limitesPeriodo(modo,fechaDia,mes,desde,hasta);},[modo,fechaDia,mes,desde,hasta]);

  async function cargarNotas(p){
    var r=await db.from('informe_cierre_notas').select('id,created_at,fecha,autor,texto,auth_uid').gte('fecha',p.desde).lte('fecha',p.hasta).order('fecha',{ascending:true}).order('created_at',{ascending:true});
    if(r.error){toast('No se pudieron cargar las notas: '+r.error.message);return;}
    setNotas(r.data||[]);
  }
  async function generar(pForzado){
    var p=(pForzado&&pForzado.desde)?pForzado:periodo;
    if(!p.desde||!p.hasta||p.desde>p.hasta){toast('Revisa el rango de fechas');return;}
    var dias=listaDias(p.desde,p.hasta>hoy?hoy:p.hasta);
    if(dias.length===0){toast('El período elegido todavía no empieza');return;}
    if(dias.length>93){toast('El rango máximo es de 93 días');return;}
    setCargando(true);setAvance('');
    try{
      var conPrev=dias.length===1;
      var lista=conPrev?dias.concat([sumarDias(dias[0],-1)]):dias;
      var res=await traerDias(lista,function(a,b){if(b>2)setAvance(a+' de '+b+' días');});
      var prev=conPrev?res.pop():null;
      var ex=null;try{var rx=await db.rpc('informe_cierre_extra',{p_desde:p.desde,p_hasta:(p.hasta>hoy?hoy:p.hasta)});if(!rx.error)ex=rx.data;}catch(_e){}
      setDatos({periodo:p,dias:res,total:agregarDias(res),prevTotal:prev?agregarDias([prev]):null,extra:ex});
      setFechaNota(dias[dias.length-1]);
      await cargarNotas(p);
    }catch(err){toast('No se pudo generar el informe: '+(err&&err.message||err));}
    setCargando(false);setAvance('');
  }
  useEffect(function(){generar();},[]);// el día de hoy se genera solo al abrir

  async function agregarNota(){
    var texto=textoNota.trim();
    if(!texto){toast('Escribe la nota');return;}
    setGuardandoNota(true);
    var r=await db.from('informe_cierre_notas').insert({fecha:fechaNota,autor:nombreUsuario,texto:texto});
    setGuardandoNota(false);
    if(r.error){toast('No se pudo guardar la nota: '+r.error.message);return;}
    setTextoNota('');toast('Nota agregada al informe');
    if(datos)await cargarNotas(datos.periodo);
  }
  async function borrarNota(n){
    if(!window.confirm('¿Borrar esta nota?'))return;
    var r=await db.from('informe_cierre_notas').delete().eq('id',n.id);
    if(r.error){toast('No se pudo borrar: '+r.error.message);return;}
    if(datos)await cargarNotas(datos.periodo);
  }

  var _cfgA=useState(CFG_ALERTAS_DEFAULT),cfgAlertas=_cfgA[0],setCfgAlertas=_cfgA[1];
  var _cfgB=useState(null),cfgBorrador=_cfgB[0],setCfgBorrador=_cfgB[1];
  useEffect(function(){
    db.from('configuracion').select('valor').eq('clave','informe_cierre_alertas').maybeSingle().then(function(r){if(r&&r.data&&r.data.valor)setCfgAlertas(Object.assign({},CFG_ALERTAS_DEFAULT,r.data.valor));});
  },[]);
  async function guardarCfgAlertas(){
    var v=Object.assign({},cfgBorrador);
    ['entregaMinGlobal','entregaMinMensajero','entregaMinCliente','minPiezas','caidaPuntos','maxNoSalio','maxPctOperador'].forEach(function(k){v[k]=Number(v[k])||0;});
    var r=await db.from('configuracion').upsert({clave:'informe_cierre_alertas',valor:v,updated_at:new Date().toISOString()},{onConflict:'clave'});
    if(r.error){toast('No se pudo guardar: '+r.error.message);return;}
    setCfgAlertas(v);setCfgBorrador(null);toast('Metas de alertas guardadas');
  }
  var alertas=useMemo(function(){return datos?calcularAlertas(datos.dias,datos.total,datos.prevTotal,cfgAlertas):null;},[datos,cfgAlertas]);
  var html=useMemo(function(){return datos?htmlInformeCierre(datos.dias,datos.total,notas,datos.periodo,nombreUsuario,alertas,{extra:datos.extra}):'';},[datos,notas,nombreUsuario,alertas]);
  var docI=useDocIdioma(html,props.idioma||'es',toast);
  var diasDatos=datos?datos.dias.map(function(d){return d.dia;}):[];

  var chip=function(v,label){return h('button',{key:v,className:'filter-btn',onClick:function(){setModo(v);},style:modo===v?{background:'var(--gold)',color:'var(--dark-deep)',borderColor:'var(--gold)',fontWeight:700}:{background:'#fff'}},label);};
  // Atajos: fijan el período y generan de inmediato.
  function atajo(k){
    var m='dia',fd=hoy,ms=hoy.slice(0,7);
    if(k==='ayer')fd=sumarDias(hoy,-1);
    else if(k==='semana')m='semana';
    else if(k==='semana_ant'){m='semana';fd=sumarDias(hoy,-7);}
    else if(k==='mes')m='mes';
    else if(k==='mes_ant'){m='mes';var y=+hoy.slice(0,4),mm=+hoy.slice(5,7)-1;if(mm<1){mm=12;y--;}ms=y+'-'+String(mm).padStart(2,'0');}
    setModo(m);setFechaDia(fd);setMes(ms);
    generar(limitesPeriodo(m,fd,ms,desde,hasta));
  }
  var ATAJOS=[['hoy','Hoy'],['ayer','Ayer'],['semana','Esta semana'],['semana_ant','Semana pasada'],['mes','Este mes'],['mes_ant','Mes pasado']];
  var nombreArchivo=datos?nombreArchivoInforme('DE CIERRE',datos.periodo.desde,datos.periodo.hasta):'';
  var acciones=datos&&h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},
    ixBoton('Imprimir / PDF',function(){abrirVentanaHTML(null,html);},{prim:true,chico:true}),
    ixBoton('Excel',function(){exportarCierreExcel(datos.dias,datos.total,notas,datos.periodo,datos.extra);},{chico:true}),
    ixBoton('HTML',function(){descargarHTML(nombreArchivo+'.html',html);},{chico:true}),
    ixBoton('Copiar resumen',function(){var tx=textoResumenCierre(datos.dias,datos.total,alertas,datos.periodo,datos.extra),T=traductor(),ok='Resumen copiado: pégalo en WhatsApp o correo';if(!T){copiarAlPortapapeles(tx,toast,ok);return;}toast('Traduciendo el resumen…');T.texto(tx,T.idioma).then(function(x){copiarAlPortapapeles(x,toast,ok);},function(e){toast('No se pudo traducir: '+(e.message||e));});},{chico:true,title:'Texto corto con los números y alertas'}));
  return h('div',null,
    h('div',{className:'panel',style:{marginBottom:14}},
      h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center',marginBottom:12}},
        h('span',{style:{fontSize:10.5,fontWeight:800,letterSpacing:1.4,color:'var(--text-soft)',textTransform:'uppercase',marginRight:4}},'Rápido'),
        ATAJOS.map(function(a){return h('button',{key:a[0],className:'filter-btn',disabled:cargando,onClick:function(){atajo(a[0]);},style:{background:'linear-gradient(180deg,#2f3325,#1c1f15)',color:'#ffe59a',borderColor:'rgba(200,168,75,.5)',fontWeight:700}},a[1]);})),
      h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginBottom:12}},chip('dia','Día'),chip('semana','Semana'),chip('mes','Mes'),chip('rango','Rango de fechas')),
      h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',alignItems:'flex-end'}},
        (modo==='dia'||modo==='semana')&&h('div',null,h('label',{className:'form-label'},modo==='dia'?'Día':'Cualquier día de la semana'),h('input',{type:'date',className:'form-input',value:fechaDia,max:hoy,onChange:function(e){setFechaDia(e.target.value);}})),
        modo==='mes'&&h('div',null,h('label',{className:'form-label'},'Mes'),h('input',{type:'month',className:'form-input',value:mes,max:hoy.slice(0,7),onChange:function(e){setMes(e.target.value);}})),
        modo==='rango'&&h('div',null,h('label',{className:'form-label'},'Desde'),h('input',{type:'date',className:'form-input',value:desde,max:hoy,onChange:function(e){setDesde(e.target.value);}})),
        modo==='rango'&&h('div',null,h('label',{className:'form-label'},'Hasta'),h('input',{type:'date',className:'form-input',value:hasta,max:hoy,onChange:function(e){setHasta(e.target.value);}})),
        h('button',{className:'btn-primary',onClick:generar,disabled:cargando,style:{height:40}},cargando?('Generando'+(avance?' · '+avance:'…')):'Generar informe'),
        h('div',{style:{fontSize:12,color:'var(--text-soft)',paddingBottom:10}},periodo.label)
      )
    ),
    cargando&&!datos&&h('div',{style:ixCaja({marginBottom:14,padding:'40px 20px',textAlign:'center',color:IX.suave,fontSize:13})},'Generando informe'+(avance?' · '+avance:'…')),
    datos&&h(CockpitCierre,{datos:datos,alertas:alertas,cfg:cfgAlertas,acciones:acciones}),
    h('div',{className:'informes-grid',style:{display:'grid',gridTemplateColumns:esAdmin&&datos?'minmax(0,1.3fr) minmax(0,1fr)':'1fr',gap:14,alignItems:'start',marginBottom:14}},
    datos&&h('div',{className:'panel',style:{margin:0}},
      h('div',{className:'panel-title'},'Notas del personal administrativo'+(notas.length?' ('+notas.length+')':'')),
      h('div',{style:{fontSize:12,color:'var(--text-soft)',marginBottom:10}},'Las notas salen dentro del informe, firmadas con tu nombre y la hora.'),
      h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',alignItems:'flex-start'}},
        diasDatos.length>1&&h('div',null,h('label',{className:'form-label'},'Día de la nota'),h('select',{className:'form-input',value:fechaNota,onChange:function(e){setFechaNota(e.target.value);}},diasDatos.map(function(d){return h('option',{key:d,value:d},fmtDiaLargo(d));}))),
        h('textarea',{className:'form-input',value:textoNota,onChange:function(e){setTextoNota(e.target.value);},rows:3,placeholder:'Ej.: Ruta de La Florida salió tarde por retraso de colecta de MR SHENG; 2 mensajeros con falla mecánica.',style:{flex:1,minWidth:240,resize:'vertical',fontFamily:'inherit'}}),
        h('button',{className:'btn-primary',onClick:agregarNota,disabled:guardandoNota},guardandoNota?'Guardando…':'Agregar nota')
      ),
      notas.length>0&&h('div',{style:{marginTop:12,display:'flex',flexDirection:'column',gap:6,maxHeight:260,overflowY:'auto'}},notas.map(function(n){
        var puedeBorrar=esAdmin||n.autor===nombreUsuario;
        return h('div',{key:n.id,style:{display:'flex',gap:10,alignItems:'flex-start',background:'var(--cream)',borderLeft:'3px solid var(--gold)',borderRadius:6,padding:'8px 10px'}},
          h('div',{style:{flex:1}},h('div',{style:{fontSize:10,fontWeight:700,color:'var(--gold)',letterSpacing:1,textTransform:'uppercase'}},fmtDiaLargo(n.fecha)+' · '+(n.autor||'—')+' · '+horaCL(n.created_at)),h('div',{style:{fontSize:13,whiteSpace:'pre-wrap',marginTop:2}},n.texto)),
          puedeBorrar&&h('button',{className:'action-btn',onClick:function(){borrarNota(n);}},'Borrar'));
      }))
    ),
    esAdmin&&h('div',{className:'panel',style:{margin:0}},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,flexWrap:'wrap'}},
        h('div',null,h('div',{className:'panel-title',style:{marginBottom:4}},'Metas de las alertas'),
          h('div',{style:{fontSize:12,color:'var(--text-soft)'}},'Entrega mínima '+cfgAlertas.entregaMinGlobal+'% · mensajero '+cfgAlertas.entregaMinMensajero+'% · cliente '+cfgAlertas.entregaMinCliente+'% · salida tarde después de '+cfgAlertas.horaSalidaTarde+' · caída de '+cfgAlertas.caidaPuntos+' puntos')),
        !cfgBorrador&&h('button',{className:'btn-secondary',onClick:function(){setCfgBorrador(Object.assign({},cfgAlertas));}},'Editar metas')),
      cfgBorrador&&h('div',{style:{marginTop:12}},
        h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:10}},
          [['entregaMinGlobal','% de entrega mínimo del día','number'],['entregaMinMensajero','% mínimo por mensajero','number'],['entregaMinCliente','% mínimo por cliente','number'],['minPiezas','Evaluar solo con al menos (piezas)','number'],['horaSalidaTarde','Salida tarde después de','time'],['caidaPuntos','Caída contra el día anterior (puntos)','number'],['maxNoSalio','Avisar si "llegó y no salió" supera','number'],['maxPctOperador','% máx. marcadas por operador (0 = no avisar)','number']].map(function(f){
            return h('div',{key:f[0]},h('label',{className:'form-label'},f[1]),h('input',{type:f[2],className:'form-input',value:cfgBorrador[f[0]],onChange:function(e){var v=e.target.value;setCfgBorrador(function(p){var n=Object.assign({},p);n[f[0]]=v;return n;});}}));
          })),
        h('div',{style:{display:'flex',gap:8,marginTop:12}},
          h('button',{className:'btn-primary',onClick:guardarCfgAlertas},'Guardar metas'),
          h('button',{className:'btn-secondary',onClick:function(){setCfgBorrador(null);}},'Cancelar')))
    ),
    ),
    datos&&h('div',{className:'panel'},
      h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',marginBottom:10}},
        h('div',{className:'panel-title',style:{margin:0}},'Documento del informe · '+datos.periodo.label+(docI.traduciendo?' · traduciendo…':'')),
        h('div',{style:{fontSize:12,color:'var(--text-soft)'}},'Así queda al imprimir, descargar o enviar por correo. Las alertas se abren para ver el detalle.')),
      h('iframe',{title:'Vista previa del informe',srcDoc:docI.html,style:{width:'100%',height:'78vh',opacity:docI.traduciendo?.45:1,transition:'opacity .2s',border:'1px solid var(--border)',borderRadius:10,background:'#F9F6EE'}})
    )
  );
}

// ══════════════════════════════════════════════════════════════════════════════════════
// INFORME LIBRE
// Formato del texto (se explica en pantalla): una línea en blanco separa párrafos; una línea que
// empieza con "# " es un subtítulo; las líneas que empiezan con "- " forman una lista.
// ══════════════════════════════════════════════════════════════════════════════════════
// Imágenes dentro del informe (28-10-2026): cada imagen es una línea propia con el formato
// [imagen:URL] y opcionalmente un pie de foto después, ej.: [imagen:https://...jpg] Paquete dañado.
// Las fotos se suben a Storage (bucket evidencias, carpeta informes/) y en el texto queda solo la URL.
var RE_IMG_INFORME=/^\[imagen:(https?:\/\/[^\]\s]+)\]\s*(.*)$/;
function comprimirImagenInforme(file,maxW){
  maxW=maxW||1600;
  return new Promise(function(res,rej){
    var url=URL.createObjectURL(file);var img=new Image();
    img.onload=function(){
      var w=img.naturalWidth,hh=img.naturalHeight;if(w>maxW){hh=Math.round(hh*maxW/w);w=maxW;}
      var c=document.createElement('canvas');c.width=w;c.height=hh;var ctx=c.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,w,hh);ctx.drawImage(img,0,0,w,hh);URL.revokeObjectURL(url);
      c.toBlob(function(b){b?res(b):rej(new Error('No se pudo procesar la imagen'));},'image/jpeg',0.85);
    };
    img.onerror=function(){URL.revokeObjectURL(url);rej(new Error('Formato de imagen no soportado'));};
    img.src=url;
  });
}
async function subirImagenInforme(file){
  var blob=await comprimirImagenInforme(file);
  var fn='informes/'+Date.now()+'_'+Math.random().toString(36).slice(2,8)+'.jpg';
  var r=await db.storage.from('evidencias').upload(fn,blob,{contentType:'image/jpeg',upsert:false});
  if(r.error)throw new Error(r.error.message);
  var u=db.storage.from('evidencias').getPublicUrl(fn);
  return u&&u.data&&u.data.publicUrl;
}
function cuerpoAHTML(texto){
  var lineas=String(texto||'').replace(/\r/g,'').split('\n');
  var out=[];var parrafo=[];var lista=[];
  function cerrarParrafo(){if(parrafo.length){out.push('<p style="font-size:14px;line-height:1.7;color:#333;margin:0 0 12px;white-space:pre-wrap">'+escHTML(parrafo.join('\n'))+'</p>');parrafo=[];}}
  function cerrarLista(){if(lista.length){out.push('<ul style="margin:0 0 12px 20px;font-size:14px;line-height:1.7;color:#333">'+lista.map(function(l){return '<li>'+escHTML(l)+'</li>';}).join('')+'</ul>');lista=[];}}
  lineas.forEach(function(l){
    var t=l.trim();
    if(t===''){cerrarParrafo();cerrarLista();return;}
    var mImg=t.match(RE_IMG_INFORME);
    if(mImg){cerrarParrafo();cerrarLista();
      var url=escHTML(mImg[1]),pie=(mImg[2]||'').trim();
      out.push('<figure style="margin:14px 0;text-align:center;page-break-inside:avoid;break-inside:avoid">'
        +'<a href="'+url+'" target="_blank" rel="noopener"><img src="'+url+'" style="max-width:100%;max-height:520px;border-radius:8px;border:1px solid #EDE3C8"/></a>'
        +(pie?'<figcaption style="font-size:12px;color:#777;margin-top:6px">'+escHTML(pie)+'</figcaption>':'')+'</figure>');
      return;}
    if(/^#\s+/.test(t)){cerrarParrafo();cerrarLista();out.push('<div style="font-weight:800;font-size:15px;color:#A0842A;margin:18px 0 8px;padding-bottom:4px;border-bottom:1px solid #EDE3C8">'+escHTML(t.replace(/^#\s+/,''))+'</div>');return;}
    if(/^[-•]\s+/.test(t)){cerrarParrafo();lista.push(t.replace(/^[-•]\s+/,''));return;}
    cerrarLista();parrafo.push(l);
  });
  cerrarParrafo();cerrarLista();
  return out.join('')||'<div style="font-size:12px;color:#999">Sin contenido.</div>';
}
function htmlInformeLibre(inf){
  var titulo=inf.titulo||'Informe';
  return estiloBaseHTML(nombreArchivoLibre(inf))
    +headerReciboHTML('Informe',fmtDMY(inf.fecha_informe))
    +barraAccionesHTML(nombreArchivoLibre(inf))
    +'<div style="padding:16px;max-width:900px;margin:0 auto">'
    +tarjetaHTML(titulo,gridHTML(160,[infoBoxHTML('Fecha',fmtDiaLargo(inf.fecha_informe)),infoBoxHTML('Elaborado por',inf.autor),infoBoxHTML('Dirigido a',inf.destinatario||'—')])
      +'<div style="height:16px"></div>'+cuerpoAHTML(inf.cuerpo))
    +'</div>'+piePaginaHTML('')+'</body></html>';
}

// Documento profesional (modules/doc-pdf.js). Si no se puede cargar, se usa el formato anterior.
async function verInformeLibre(w,inf){
  try{await loadScriptOnce('doc-pdf','modules/doc-pdf.js');var T=traductor();window.__docPDF.abrir(w,window.__docPDF.conIdioma(T?T.idioma:'es',function(){return window.__docPDF.informeLibreHTML(Object.assign({},inf,{nombreArchivo:nombreArchivoLibre(inf)}));}));}
  catch(e){abrirVentanaHTML(w,htmlInformeLibre(inf));}
}
// Plantillas del informe libre (08-11-2026): dejan la estructura lista para completar.
var PLANTILLAS_LIBRE=[
  {k:'incidencia',t:'Incidencia en ruta',titulo:'Informe de incidencia en ruta',cuerpo:'# Resumen\nQué pasó, en una o dos líneas.\n\n# Datos de la ruta\n- Mensajero: \n- Comuna / sector: \n- Hora aproximada: \n- Códigos involucrados: \n\n# Descripción de los hechos\n\n# Acciones tomadas\n- \n\n# Estado actual y próximos pasos\n- '},
  {k:'siniestro',t:'Siniestro de pieza',titulo:'Siniestro pieza ',cuerpo:'# Identificación\n- Código: \n- Cliente: \n- Destinatario / comuna: \n- Mensajero a cargo: \n- Fecha del siniestro: \n\n# Descripción\nCómo y dónde ocurrió.\n\n# Respaldos\nAgrega aquí las fotos de la pieza, del lugar o de la conversación.\n\n# Responsabilidad y monto\n- Responsable: \n- Valor declarado: \n- Descuento a aplicar: \n\n# Conclusión'},
  {k:'entrega',t:'Entrega equivocada',titulo:'Entrega equivocada',cuerpo:'# Pieza\n- Código: \n- Cliente: \n- Dirección correcta: \n- Dirección donde se entregó: \n- Mensajero: \n\n# Qué pasó\n\n# Gestión de recuperación\n- Contacto con quien recibió: \n- Resultado: \n\n# Medida correctiva'},
  {k:'reclamo',t:'Reclamo de cliente',titulo:'Respuesta a reclamo de ',cuerpo:'# Reclamo recibido\n- Cliente: \n- Fecha del reclamo: \n- Canal: \n- Códigos: \n\n# Revisión realizada\nQué se revisó en el sistema (estados, fotos, GPS, firmas).\n\n# Resultado\n\n# Compromiso\n- '},
  {k:'procedimiento',t:'Procedimiento',titulo:'Procedimiento de ',cuerpo:'# Objetivo\n\n# Alcance\nA quién aplica y desde cuándo.\n\n# Pasos\n- Paso 1: \n- Paso 2: \n- Paso 3: \n\n# Responsables\n- \n\n# Control\nCómo se verifica que se cumple.'},
  {k:'cliente',t:'Informe a cliente',titulo:'Informe de servicio ',cuerpo:'# Período informado\n\n# Resumen del servicio\n- Piezas recibidas: \n- Entregadas: \n- % de entrega: \n\n# Novedades del período\n\n# Observaciones'}
];
var LS_BORRADOR_LIBRE='informe_libre_borrador';
function InformeLibre(props){
  var usuario=props.usuario, esAdmin=props.esAdmin||props.esSuperAdmin, toast=props.toast;
  var nombreUsuario=(usuario&&usuario.nombre)||'—';
  var vacio=function(){return{id:null,titulo:'',fecha_informe:fechaHoyCL(),destinatario:'',cuerpo:'',autor:nombreUsuario};};
  var _lista=useState([]),lista=_lista[0],setLista=_lista[1];
  var _ed=useState(vacio),ed=_ed[0],setEd=_ed[1];
  var _guardando=useState(false),guardando=_guardando[0],setGuardando=_guardando[1];
  var _busq=useState(''),busq=_busq[0],setBusq=_busq[1];
  var _fa=useState(''),fAutor=_fa[0],setFAutor=_fa[1];
  var _fm=useState(''),fMes=_fm[0],setFMes=_fm[1];
  var _vista=useState('editar'),vista=_vista[0],setVista=_vista[1];
  var _subiendo=useState(0),subiendo=_subiendo[0],setSubiendo=_subiendo[1];
  var _rec=useState(null),recuperable=_rec[0],setRecuperable=_rec[1];
  var _doc=useState(!!window.__docPDF),docListo=_doc[0],setDocListo=_doc[1];
  var taRef=React.useRef(null), fileRef=React.useRef(null);
  useEffect(function(){if(!docListo&&typeof loadScriptOnce==='function')loadScriptOnce('doc-pdf','modules/doc-pdf.js').then(function(){setDocListo(true);}).catch(function(){});},[]);
  // Borrador local: si se cerró la pestaña sin guardar, se ofrece recuperarlo.
  useEffect(function(){try{var b=JSON.parse(localStorage.getItem(LS_BORRADOR_LIBRE)||'null');if(b&&(b.titulo||b.cuerpo))setRecuperable(b);}catch(e){}},[]);
  useEffect(function(){if(ed.id)return;var t=setTimeout(function(){try{if(ed.titulo||ed.cuerpo)localStorage.setItem(LS_BORRADOR_LIBRE,JSON.stringify(ed));}catch(e){}},600);return function(){clearTimeout(t);};},[ed]);
  function limpiarBorrador(){try{localStorage.removeItem(LS_BORRADOR_LIBRE);}catch(e){}setRecuperable(null);}

  async function agregarImagenes(files){
    var arr=Array.prototype.filter.call(files||[],function(f){return f&&/^image\//.test(f.type);});
    if(!arr.length){toast('Selecciona un archivo de imagen');return;}
    setSubiendo(function(n){return n+arr.length;});
    var lineas=[];
    for(var i=0;i<arr.length;i++){
      try{var url=await subirImagenInforme(arr[i]);if(url)lineas.push('[imagen:'+url+']');}
      catch(e){toast('No se pudo subir una imagen: '+e.message);}
      setSubiendo(function(n){return Math.max(0,n-1);});
    }
    if(!lineas.length)return;
    insertarBloque(lineas.join('\n'));
    toast(lineas.length===1?'Imagen agregada':lineas.length+' imágenes agregadas');
  }
  function insertarBloque(txtIns,seleccionar){
    var ta=taRef.current;
    setEd(function(p){
      var txt=p.cuerpo||'';var pos=(ta&&typeof ta.selectionStart==='number')?ta.selectionStart:txt.length;
      var antes=txt.slice(0,pos),despues=txt.slice(pos);
      var ins=(antes&&!/\n$/.test(antes)?'\n':'')+txtIns+'\n';
      var nuevo=antes+ins+despues;
      setTimeout(function(){if(ta){ta.focus();var c=(antes+ins).length-1;ta.setSelectionRange(c,c);}},0);
      return Object.assign({},p,{cuerpo:nuevo});
    });
  }
  // Aplica un prefijo a las líneas seleccionadas (o inserta una línea nueva si no hay selección).
  function prefijar(pref,ejemplo){
    var ta=taRef.current;if(!ta){insertarBloque(pref+ejemplo);return;}
    var a=ta.selectionStart,b=ta.selectionEnd,txt=ed.cuerpo||'';
    if(a===b){insertarBloque(pref+ejemplo);return;}
    var ini=txt.lastIndexOf('\n',a-1)+1;var sel=txt.slice(ini,b);
    var nuevo=sel.split('\n').map(function(l){return l.trim()?(l.replace(/^(#\s+|[-•]\s+)/,'')).replace(/^/,pref):l;}).join('\n');
    setEd(Object.assign({},ed,{cuerpo:txt.slice(0,ini)+nuevo+txt.slice(b)}));
  }
  function onPegar(e){
    var items=(e.clipboardData&&e.clipboardData.items)||[];var fs=[];
    for(var i=0;i<items.length;i++){if(items[i].kind==='file'&&/^image\//.test(items[i].type)){var f=items[i].getAsFile();if(f)fs.push(f);}}
    if(fs.length){e.preventDefault();agregarImagenes(fs);}
  }
  function onSoltar(e){if(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files.length){e.preventDefault();agregarImagenes(e.dataTransfer.files);}}
  function quitarImagen(url){setEd(function(p){return Object.assign({},p,{cuerpo:(p.cuerpo||'').split('\n').filter(function(l){var m=l.trim().match(RE_IMG_INFORME);return !(m&&m[1]===url);}).join('\n')});});}
  var imagenesEd=(ed.cuerpo||'').split('\n').map(function(l){var m=l.trim().match(RE_IMG_INFORME);return m?{url:m[1],pie:(m[2]||'').trim()}:null;}).filter(Boolean);
  function usarPlantilla(k){
    var pl=PLANTILLAS_LIBRE.find(function(x){return x.k===k;});if(!pl)return;
    if((ed.cuerpo||'').trim()&&!window.confirm('Esto reemplaza el contenido actual por la plantilla "'+pl.t+'". ¿Continuar?'))return;
    setEd(Object.assign({},ed,{titulo:ed.titulo||pl.titulo,cuerpo:pl.cuerpo}));setVista('editar');
  }

  async function cargar(){
    var r=await db.from('informes').select('id,created_at,updated_at,autor,titulo,fecha_informe,destinatario,cuerpo').order('fecha_informe',{ascending:false}).order('created_at',{ascending:false}).limit(500);
    if(r.error){toast('No se pudieron cargar los informes: '+r.error.message);return;}
    setLista(r.data||[]);
  }
  useEffect(function(){cargar();},[]);
  async function guardar(){
    if(!ed.titulo.trim()){toast('Ponle un título al informe');return null;}
    if(!ed.cuerpo.trim()){toast('El informe está vacío');return null;}
    if(subiendo>0){toast('Espera a que terminen de subir las imágenes');return null;}
    setGuardando(true);
    var fila={titulo:ed.titulo.trim(),fecha_informe:ed.fecha_informe||fechaHoyCL(),destinatario:ed.destinatario.trim()||null,cuerpo:ed.cuerpo,updated_at:new Date().toISOString()};
    var r;
    if(ed.id)r=await db.from('informes').update(fila).eq('id',ed.id).select('*').single();
    else{fila.autor=nombreUsuario;r=await db.from('informes').insert(fila).select('*').single();}
    setGuardando(false);
    if(r.error||!r.data){toast('No se pudo guardar: '+(r.error&&r.error.message||''));return null;}
    limpiarBorrador();
    setEd({id:r.data.id,titulo:r.data.titulo,fecha_informe:r.data.fecha_informe,destinatario:r.data.destinatario||'',cuerpo:r.data.cuerpo,autor:r.data.autor});
    cargar();
    return r.data;
  }
  async function generar(){
    var w=window.open('','_blank');
    var inf=await guardar();
    if(!inf){if(w)w.close();return;}
    await verInformeLibre(w,inf);
    toast('Informe guardado y generado');
  }
  async function eliminar(inf){
    if(!window.confirm('¿Eliminar el informe "'+inf.titulo+'"?'))return;
    var r=await db.from('informes').delete().eq('id',inf.id);
    if(r.error){toast('No se pudo eliminar: '+r.error.message);return;}
    if(ed.id===inf.id)setEd(vacio());
    cargar();
  }
  function editar(i){setEd({id:i.id,titulo:i.titulo,fecha_informe:i.fecha_informe,destinatario:i.destinatario||'',cuerpo:i.cuerpo,autor:i.autor});setVista('editar');window.scrollTo({top:0,behavior:'smooth'});}
  function duplicar(i){setEd({id:null,titulo:i.titulo+' (copia)',fecha_informe:fechaHoyCL(),destinatario:i.destinatario||'',cuerpo:i.cuerpo,autor:nombreUsuario});setVista('editar');window.scrollTo({top:0,behavior:'smooth'});toast('Copia lista para editar. Se guarda como un informe nuevo.');}

  var autores=Array.from(new Set(lista.map(function(i){return i.autor||'—';}))).sort();
  var meses=Array.from(new Set(lista.map(function(i){return String(i.fecha_informe||'').slice(0,7);}).filter(Boolean))).sort().reverse();
  var filtrada=lista.filter(function(i){var q=busq.trim().toLowerCase();
    if(fAutor&&(i.autor||'—')!==fAutor)return false;
    if(fMes&&String(i.fecha_informe||'').slice(0,7)!==fMes)return false;
    return !q||(i.titulo||'').toLowerCase().indexOf(q)>=0||(i.autor||'').toLowerCase().indexOf(q)>=0||(i.cuerpo||'').toLowerCase().indexOf(q)>=0||(i.destinatario||'').toLowerCase().indexOf(q)>=0;});
  var mesAct=fechaHoyCL().slice(0,7);
  var nMes=lista.filter(function(i){return String(i.fecha_informe||'').slice(0,7)===mesAct;}).length;
  var set=function(k){return function(e){var v=e.target.value;setEd(function(p){var n=Object.assign({},p);n[k]=v;return n;});};};
  var palabras=(ed.cuerpo||'').replace(/\[imagen:[^\]]+\]/g,'').trim().split(/\s+/).filter(Boolean).length;
  var htmlPrev=vista==='previa'?(docListo&&window.__docPDF?window.__docPDF.conIdioma(props.idioma||'es',function(){return window.__docPDF.informeLibreHTML(Object.assign({},ed,{autor:ed.autor||nombreUsuario,nombreArchivo:nombreArchivoLibre(ed)}));}):htmlInformeLibre(ed)):'';
  var docL=useDocIdioma(htmlPrev,props.idioma||'es',toast);
  var nombreMes=function(m){var p=m.split('-');return MESES[+p[1]-1]+' '+p[0];};
  var tb=function(txt,on,tit){return h('button',{type:'button',onClick:on,title:tit,style:{padding:'6px 11px',borderRadius:8,border:'1px solid var(--border)',background:'#fff',fontSize:12,fontWeight:700,cursor:'pointer',color:'var(--text)'}},txt);};
  var snippet=function(c){return String(c||'').replace(/\[imagen:[^\]]+\][^\n]*/g,'').replace(/^#\s+/gm,'').replace(/^[-•]\s+/gm,'').replace(/\s+/g,' ').trim().slice(0,110);};

  return h('div',null,
    h('div',{style:ixCaja({marginBottom:14,padding:'16px 20px'})},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap',marginBottom:12}},
        ixTitulo('Informe libre','Escribe con tus palabras: el sistema le da el formato oficial con folio, firmas y figuras numeradas.'),
        h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},ixBoton('Nuevo informe',function(){setEd(vacio());setVista('editar');},{prim:true}))),
      h('div',{style:{display:'flex',gap:10,flexWrap:'wrap'}},
        ixKpi('Informes guardados',fmtN(lista.length)),
        ixKpi('Este mes',fmtN(nMes),{color:IX.oro}),
        ixKpi('Autores',fmtN(autores.length),{color:IX.azul}),
        ixKpi('Último',lista[0]?fmtDMY(lista[0].fecha_informe):'—',{sub:lista[0]?(lista[0].autor||''):null,flex:'1 1 190px'}))),
    recuperable&&!ed.id&&!(ed.titulo||ed.cuerpo)&&h('div',{style:{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',padding:'10px 14px',borderRadius:12,marginBottom:14,background:'rgba(200,168,75,.12)',border:'1px solid rgba(200,168,75,.45)'}},
      h('div',{style:{flex:1,fontSize:13}},h('b',null,'Hay un borrador sin guardar'),': "'+(recuperable.titulo||'Sin título')+'".'),
      h('button',{className:'btn-primary',onClick:function(){setEd(Object.assign(vacio(),recuperable,{id:null}));setRecuperable(null);}},'Recuperar'),
      h('button',{className:'btn-secondary',onClick:limpiarBorrador},'Descartar')),
    h('div',{style:{display:'grid',gridTemplateColumns:'minmax(0,2fr) minmax(280px,1fr)',gap:14,alignItems:'start'},className:'informes-grid'},
    h('div',{className:'panel',style:{margin:0}},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:12}},
        h('div',{className:'panel-title',style:{margin:0}},ed.id?'Editando informe':'Nuevo informe'),
        h('div',{style:{display:'flex',gap:3,padding:3,borderRadius:10,background:'linear-gradient(180deg,#2f3325,#1c1f15)'}},
          [['editar','Editar'],['previa','Vista previa']].map(function(o){var a=vista===o[0];return h('button',{key:o[0],type:'button',onClick:function(){setVista(o[0]);},style:{padding:'6px 14px',borderRadius:8,border:'none',cursor:'pointer',fontWeight:800,fontSize:12,background:a?'linear-gradient(135deg,#e8c766,#b08a2e)':'transparent',color:a?'#1a1d13':'#e9e4d2'}},o[1]);}))),
      vista==='editar'&&h('div',null,
        h('div',{style:{marginBottom:12}},
          h('div',{style:{fontSize:10.5,fontWeight:800,letterSpacing:1.4,color:'var(--text-soft)',textTransform:'uppercase',marginBottom:6}},'Empezar desde una plantilla'),
          h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},PLANTILLAS_LIBRE.map(function(pl){return h('button',{key:pl.k,type:'button',className:'dx-card',onClick:function(){usarPlantilla(pl.k);},style:{padding:'8px 12px',borderRadius:10,cursor:'pointer',fontSize:12,fontWeight:700,border:'1px solid rgba(200,168,75,.4)',background:'radial-gradient(130% 90% at 20% 0%,#fff 0%,#faf5e8 60%,#efe5cb 100%)',boxShadow:'0 6px 12px -8px rgba(110,84,20,.5)',color:'var(--text)'}},pl.t);}))),
        h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:10,marginBottom:10}},
          h('div',{style:{gridColumn:'1/-1'}},h('label',{className:'form-label'},'Título'),h('input',{className:'form-input',value:ed.titulo,onChange:set('titulo'),placeholder:'Ej.: Informe de incidencia ruta Maipú'})),
          h('div',null,h('label',{className:'form-label'},'Fecha'),h('input',{type:'date',className:'form-input',value:ed.fecha_informe,onChange:set('fecha_informe')})),
          h('div',null,h('label',{className:'form-label'},'Dirigido a (opcional)'),h('input',{className:'form-input',value:ed.destinatario,onChange:set('destinatario'),placeholder:'Ej.: Gerencia / Cliente ANDES'}))
        ),
        h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:8,flexWrap:'wrap',marginBottom:6}},
          h('label',{className:'form-label',style:{margin:0}},'Contenido'),
          h('div',{style:{display:'flex',gap:5,flexWrap:'wrap'}},
            tb('Subtítulo',function(){prefijar('# ','Nuevo subtítulo');},'Convierte la línea en subtítulo'),
            tb('Lista',function(){prefijar('- ','Punto de la lista');},'Convierte las líneas seleccionadas en lista'),
            tb('Párrafo',function(){var ta=taRef.current;if(!ta)return;var a=ta.selectionStart,b=ta.selectionEnd,txt=ed.cuerpo||'';var ini=txt.lastIndexOf('\n',a-1)+1;setEd(Object.assign({},ed,{cuerpo:txt.slice(0,ini)+txt.slice(ini,b).split('\n').map(function(l){return l.replace(/^(#\s+|[-•]\s+)/,'');}).join('\n')+txt.slice(b)}));},'Quita subtítulo o lista'),
            tb('Fecha y hora',function(){insertarBloque(fechaHoraCL(new Date().toISOString()));},'Inserta la fecha y hora actual'),
            tb(subiendo>0?('Subiendo '+subiendo+'…'):'Imagen',function(){fileRef.current&&fileRef.current.click();},'Sube una o más fotos donde está el cursor'))),
        h('textarea',{ref:taRef,className:'form-input',value:ed.cuerpo,onChange:set('cuerpo'),onPaste:onPegar,onDrop:onSoltar,onDragOver:function(e){e.preventDefault();},rows:18,placeholder:'Escribe el informe o elige una plantilla arriba.\n\nUna línea en blanco separa párrafos.\n# Así se escribe un subtítulo\n- Así se escribe un punto de una lista\n\nImágenes: botón "Imagen", o pégalas / arrástralas aquí.',style:{width:'100%',resize:'vertical',fontFamily:'inherit',lineHeight:1.6}}),
        h('input',{ref:fileRef,type:'file',accept:'image/*',multiple:true,style:{display:'none'},onChange:function(e){var f=e.target.files;agregarImagenes(f);e.target.value='';}}),
        h('div',{style:{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap',fontSize:11,color:'var(--text-soft)',marginTop:6}},
          h('span',null,fmtN(palabras)+' palabras · '+imagenesEd.length+' imagen'+(imagenesEd.length===1?'':'es')+(ed.id?'':' · borrador guardado en este equipo')),
          h('span',null,'Pie de foto: escríbelo en la misma línea, después del ]')),
        imagenesEd.length>0&&h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}},imagenesEd.map(function(im,ix){
          return h('div',{key:im.url+ix,style:{width:110,border:'1px solid var(--border)',borderRadius:8,padding:4,background:'#fff',textAlign:'center'}},
            h('img',{src:im.url,style:{width:'100%',height:80,objectFit:'cover',borderRadius:6,display:'block'}}),
            h('div',{style:{fontSize:10,color:'var(--text-soft)',margin:'3px 0',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},'Figura '+(ix+1)+(im.pie?' · '+im.pie:'')),
            h('button',{className:'action-btn',type:'button',style:{marginTop:2,fontSize:10,padding:'2px 8px'},onClick:function(){quitarImagen(im.url);}},'Quitar'));
        }))),
      vista==='previa'&&h('iframe',{title:'Vista previa',srcDoc:docL.html,style:{width:'100%',height:'72vh',opacity:docL.traduciendo?.45:1,transition:'opacity .2s',border:'1px solid var(--border)',borderRadius:10,background:'#fff'}}),
      h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}},
        h('button',{className:'btn-primary',onClick:generar,disabled:guardando},'Guardar y generar PDF'),
        h('button',{className:'btn-secondary',onClick:function(){guardar().then(function(r){if(r)toast('Informe guardado');});},disabled:guardando},guardando?'Guardando…':'Guardar'),
        h('button',{className:'btn-secondary',onClick:function(){copiarAlPortapapeles((ed.titulo?ed.titulo+'\n\n':'')+String(ed.cuerpo||'').replace(/\[imagen:[^\]]+\]\s*/g,'[Imagen] '),toast,'Texto copiado');}},'Copiar texto'),
        h('button',{className:'btn-secondary',onClick:function(){if((ed.titulo||ed.cuerpo)&&!ed.id&&!window.confirm('¿Empezar uno nuevo? El borrador actual se descarta.'))return;limpiarBorrador();setEd(vacio());setVista('editar');}},'Nuevo')
      )
    ),
    h('div',{className:'panel',style:{margin:0}},
      h('div',{className:'panel-title'},'Informes guardados'),
      h('input',{className:'form-input',value:busq,onChange:function(e){setBusq(e.target.value);},placeholder:'Buscar por título, autor, destinatario o texto',style:{marginBottom:8}}),
      h('div',{style:{display:'flex',gap:6,marginBottom:10}},
        h('select',{className:'form-input',value:fAutor,onChange:function(e){setFAutor(e.target.value);},style:{flex:1,minWidth:0}},h('option',{value:''},'Todos los autores'),autores.map(function(a){return h('option',{key:a,value:a},a);})),
        h('select',{className:'form-input',value:fMes,onChange:function(e){setFMes(e.target.value);},style:{flex:1,minWidth:0}},h('option',{value:''},'Todos los meses'),meses.map(function(m){return h('option',{key:m,value:m},nombreMes(m));}))),
      h('div',{style:{fontSize:11,color:'var(--text-soft)',marginBottom:6}},fmtN(filtrada.length)+' de '+fmtN(lista.length)),
      filtrada.length===0?h('div',{style:{fontSize:12,color:'var(--text-soft)',padding:'10px 0'}},'No hay informes con ese filtro.'):
      h('div',{style:{display:'flex',flexDirection:'column',gap:8,maxHeight:'78vh',overflowY:'auto',paddingRight:2}},filtrada.map(function(i){
        var puede=esAdmin||i.autor===nombreUsuario,act=ed.id===i.id;
        var nImg=(String(i.cuerpo||'').match(/\[imagen:/g)||[]).length;
        return h('div',{key:i.id,className:'dx-card',style:{border:'1px solid '+(act?'var(--gold)':'rgba(200,168,75,.25)'),borderRadius:12,padding:'10px 12px',background:act?'linear-gradient(135deg,#fffaf0,#f6ecd2)':'radial-gradient(130% 90% at 20% 0%,#fff 0%,#fbf7ec 70%)',boxShadow:act?'0 8px 18px -10px rgba(168,132,46,.6)':'0 4px 10px -8px rgba(110,84,20,.4)'}},
          h('div',{style:{display:'flex',justifyContent:'space-between',gap:8}},
            h('div',{style:{fontWeight:800,fontSize:13,color:'var(--dark)'}},i.titulo),
            h('div',{style:{fontFamily:'JetBrains Mono',fontSize:10,color:'var(--text-soft)',whiteSpace:'nowrap'}},'INF-'+String(i.id).padStart(5,'0'))),
          h('div',{style:{fontSize:11,color:'var(--text-soft)',marginTop:2}},fmtDMY(i.fecha_informe)+' · '+(i.autor||'—')+(i.destinatario?' · para '+i.destinatario:'')+(nImg?' · '+nImg+' imagen'+(nImg>1?'es':''):'')),
          snippet(i.cuerpo)&&h('div',{style:{fontSize:11.5,color:'var(--text-mid)',marginTop:4,lineHeight:1.4}},snippet(i.cuerpo)+'…'),
          h('div',{style:{display:'flex',gap:6,marginTop:8,flexWrap:'wrap'}},
            h('button',{className:'action-btn btn-edit',onClick:function(){var w=window.open('','_blank');verInformeLibre(w,i);}},'Ver PDF'),
            puede&&h('button',{className:'action-btn',onClick:function(){editar(i);}},'Editar'),
            h('button',{className:'action-btn',onClick:function(){duplicar(i);}},'Duplicar'),
            puede&&h('button',{className:'action-btn',onClick:function(){eliminar(i);}},'Eliminar')));
      }))
    ))
  );
}


// ══════════════════════════════════════════════════════════════════════════════════════
// ENVÍOS AUTOMÁTICOS (solo admin). Cada fila de 'informe_envios' es un envío programado; los
// procesa la Edge Function 'enviar-informes' (pg_cron cada 10 min). El correo trae un resumen en
// el cuerpo y el informe completo adjunto. Servicio de correo: Resend (secreto RESEND_API_KEY).
// ══════════════════════════════════════════════════════════════════════════════════════
var DIAS_SEMANA=['','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
function describirEnvio(e){
  if(e.tipo==='diario')return 'Todos los días a las '+e.hora+' · informa '+(e.hora>='23:00'?'el mismo día':'el día anterior');
  if(e.tipo==='semanal')return 'Cada '+DIAS_SEMANA[e.dia_semana].toLowerCase()+' a las '+e.hora+' · informa '+(e.dia_semana===7&&e.hora>='23:00'?'la semana que termina':'la semana anterior (lunes a domingo)');
  return 'El día 1 de cada mes a las '+e.hora+' · informa el mes anterior';
}
function parsearCorreos(txt){return String(txt||'').split(/[\s,;]+/).map(function(x){return x.trim().toLowerCase();}).filter(Boolean);}
// Próximo envío según la programación (hora de Chile).
function proximoEnvio(e){
  if(!e||!e.activo)return null;
  var hoy=fechaHoyCL(),ahora=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date());
  var hora=String(e.hora||'23:30').slice(0,5);
  for(var i=0;i<40;i++){
    var d=sumarDias(hoy,i),dt=parseYMD(d),dow=((dt.getDay()+6)%7)+1;
    var ok=e.tipo==='diario'||(e.tipo==='semanal'&&dow===(+e.dia_semana||1))||(e.tipo==='mensual'&&dt.getDate()===1);
    if(!ok)continue;if(i===0&&hora<=ahora)continue;
    return{fecha:d,hora:hora,texto:(i===0?'Hoy':i===1?'Mañana':fmtDiaLargo(d))+' a las '+hora};
  }
  return null;
}
var PRESETS_ENVIO=[
  {t:'Cierre diario',sub:'Todos los días 23:30',v:{nombre:'Informe de cierre diario',tipo:'diario',hora:'23:30',dia_semana:1}},
  {t:'Resumen de la mañana',sub:'Todos los días 08:00 · día anterior',v:{nombre:'Cierre del día anterior',tipo:'diario',hora:'08:00',dia_semana:1}},
  {t:'Cierre semanal',sub:'Lunes 08:00 · semana anterior',v:{nombre:'Informe de cierre semanal',tipo:'semanal',hora:'08:00',dia_semana:1}},
  {t:'Cierre mensual',sub:'Día 1 a las 08:00 · mes anterior',v:{nombre:'Informe de cierre mensual',tipo:'mensual',hora:'08:00',dia_semana:1}}
];
function EnviosAutomaticos(props){
  var toast=props.toast, usuario=props.usuario;
  var vacio=function(){return{id:null,nombre:'Informe de cierre diario',tipo:'diario',hora:'23:30',dia_semana:1,destinatarios:'',activo:true};};
  var _l=useState(null),lista=_l[0],setLista=_l[1];
  var _log=useState([]),log=_log[0],setLog=_log[1];
  var _ed=useState(null),ed=_ed[0],setEd=_ed[1];
  var _env=useState(null),enviando=_env[0],setEnviando=_env[1];
  async function cargar(){
    var r=await db.from('informe_envios').select('*').order('created_at',{ascending:true});
    if(r.error){toast('No se pudieron cargar los envíos: '+r.error.message);setLista([]);return;}
    setLista(r.data||[]);
    var l=await db.from('informe_envios_log').select('id,created_at,nombre,periodo,destinatarios,ok,detalle,manual').order('created_at',{ascending:false}).limit(60);
    if(!l.error)setLog(l.data||[]);
  }
  useEffect(function(){cargar();},[]);
  async function guardar(){
    var correos=parsearCorreos(ed.destinatarios);
    var malos=correos.filter(function(c){return !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c);});
    if(!ed.nombre.trim()){toast('Ponle un nombre');return;}
    if(!correos.length){toast('Agrega al menos un correo');return;}
    if(malos.length){toast('Correo no válido: '+malos.join(', '));return;}
    var fila={nombre:ed.nombre.trim(),tipo:ed.tipo,hora:ed.hora||'23:30',dia_semana:+ed.dia_semana||1,destinatarios:correos,activo:!!ed.activo};
    var r=ed.id?await db.from('informe_envios').update(fila).eq('id',ed.id):await db.from('informe_envios').insert(Object.assign({creado_por:(usuario&&usuario.nombre)||null},fila));
    if(r.error){toast('No se pudo guardar: '+r.error.message);return;}
    setEd(null);toast('Envío guardado');cargar();
  }
  async function alternar(e){var r=await db.from('informe_envios').update({activo:!e.activo}).eq('id',e.id);if(r.error){toast(r.error.message);return;}cargar();}
  async function eliminar(e){if(!window.confirm('¿Eliminar el envío "'+e.nombre+'"?'))return;var r=await db.from('informe_envios').delete().eq('id',e.id);if(r.error){toast(r.error.message);return;}cargar();}
  async function enviarAhora(e){
    setEnviando(e.id);
    try{
      var r=await db.functions.invoke('enviar-informes',{body:{accion:'enviar_ahora',id:e.id}});
      var data=r.data||{};
      if(r.error||data.error){
        var msg=data.error;
        if(!msg&&r.error&&r.error.context&&typeof r.error.context.json==='function'){try{var j=await r.error.context.json();msg=j&&j.error;}catch(_e){}}
        throw new Error(msg||(r.error&&r.error.message)||'Error desconocido');
      }
      toast('Enviado: '+(data.periodo||''));
    }catch(err){toast('No se pudo enviar: '+(err&&err.message||err));}
    setEnviando(null);cargar();
  }
  var set=function(k){return function(ev){var v=ev.target.type==='checkbox'?ev.target.checked:ev.target.value;setEd(function(p){var n=Object.assign({},p);n[k]=v;return n;});};};
  var L=lista||[],act=L.filter(function(e){return e.activo;});
  var hace30=new Date(Date.now()-30*86400000).toISOString();
  var log30=log.filter(function(x){return x.created_at>=hace30;}),ok30=log30.filter(function(x){return x.ok;}).length,fal30=log30.length-ok30;
  var proxs=act.map(function(e){return {e:e,p:proximoEnvio(e)};}).filter(function(x){return x.p;}).sort(function(a,b){return (a.p.fecha+a.p.hora)<(b.p.fecha+b.p.hora)?-1:1;});
  var correosUnicos=Array.from(new Set([].concat.apply([],L.map(function(e){return e.destinatarios||[];}))));
  var tipoTxt={diario:'Diario',semanal:'Semanal',mensual:'Mensual'};
  return h('div',null,
    h('div',{style:ixCaja({marginBottom:14,padding:'16px 20px'})},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap',marginBottom:12}},
        ixTitulo('Envíos automáticos por correo','El correo trae el resumen en el cuerpo y el informe completo adjunto, con los mismos números del panel.'),
        !ed&&ixBoton('Nuevo envío',function(){setEd(vacio());},{prim:true})),
      h('div',{style:{display:'flex',gap:10,flexWrap:'wrap'}},
        ixKpi('Programados',fmtN(L.length),{sub:act.length+' activo'+(act.length===1?'':'s')}),
        ixKpi('Próximo envío',proxs[0]?proxs[0].p.hora:'—',{color:IX.oro,sub:proxs[0]?proxs[0].p.texto.replace(/ a las .*/,'')+' · '+proxs[0].e.nombre:'Nada programado',flex:'1 1 220px'}),
        ixKpi('Enviados (30 días)',fmtN(ok30),{color:IX.verde}),
        ixKpi('Fallidos (30 días)',fmtN(fal30),{color:fal30?IX.rojo:IX.verde}),
        ixKpi('Destinatarios',fmtN(correosUnicos.length),{color:IX.azul}))),
    ed&&h('div',{className:'panel',style:{marginBottom:14}},
      h('div',{className:'panel-title'},ed.id?'Editar envío':'Nuevo envío'),
      !ed.id&&h('div',{style:{marginBottom:12}},
        h('div',{style:{fontSize:10.5,fontWeight:800,letterSpacing:1.4,color:'var(--text-soft)',textTransform:'uppercase',marginBottom:6}},'Configuraciones rápidas'),
        h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:8}},PRESETS_ENVIO.map(function(pr){var a=ed.tipo===pr.v.tipo&&ed.hora===pr.v.hora;return h('button',{key:pr.t,type:'button',className:'dx-card',onClick:function(){setEd(Object.assign({},ed,pr.v));},style:{textAlign:'left',padding:'10px 12px',borderRadius:12,cursor:'pointer',border:'1px solid '+(a?'var(--gold)':'rgba(200,168,75,.35)'),background:a?'linear-gradient(135deg,#fff5d6,#efdca0)':'radial-gradient(130% 90% at 20% 0%,#fff 0%,#faf5e8 60%,#efe5cb 100%)',boxShadow:'0 6px 12px -8px rgba(110,84,20,.5)'}},h('div',{style:{fontWeight:800,fontSize:13,color:'var(--dark)'}},pr.t),h('div',{style:{fontSize:11,color:'var(--text-soft)'}},pr.sub));}))),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:10}},
        h('div',{style:{gridColumn:'1/-1'}},h('label',{className:'form-label'},'Nombre'),h('input',{className:'form-input',value:ed.nombre,onChange:set('nombre')})),
        h('div',null,h('label',{className:'form-label'},'Informe'),h('select',{className:'form-input',value:ed.tipo,onChange:set('tipo')},h('option',{value:'diario'},'Cierre diario'),h('option',{value:'semanal'},'Cierre semanal'),h('option',{value:'mensual'},'Cierre mensual'))),
        ed.tipo==='semanal'&&h('div',null,h('label',{className:'form-label'},'Día de envío'),h('select',{className:'form-input',value:ed.dia_semana,onChange:set('dia_semana')},[1,2,3,4,5,6,7].map(function(d){return h('option',{key:d,value:d},DIAS_SEMANA[d]);}))),
        h('div',null,h('label',{className:'form-label'},'Hora (Chile)'),h('input',{type:'time',className:'form-input',value:ed.hora,onChange:set('hora')})),
        h('div',{style:{gridColumn:'1/-1'}},h('label',{className:'form-label'},'Destinatarios (separados por coma o salto de línea)'),h('textarea',{className:'form-input',rows:2,value:ed.destinatarios,onChange:set('destinatarios'),placeholder:'contacto@transpgso.cl, fernando@transpgso.cl',style:{resize:'vertical',fontFamily:'inherit'}}),
          correosUnicos.length>0&&h('div',{style:{display:'flex',gap:5,flexWrap:'wrap',marginTop:6}},correosUnicos.filter(function(c){return parsearCorreos(ed.destinatarios).indexOf(c)<0;}).map(function(c){return h('button',{key:c,type:'button',onClick:function(){setEd(Object.assign({},ed,{destinatarios:(ed.destinatarios.trim()?ed.destinatarios.trim().replace(/[,;\s]+$/,'')+', ':'')+c}));},style:{padding:'3px 9px',borderRadius:999,border:'1px dashed rgba(200,168,75,.6)',background:'#fff',fontSize:11,cursor:'pointer',color:'var(--text-mid)'}},'+ '+c);}))),
        h('label',{style:{display:'flex',alignItems:'center',gap:8,fontSize:13}},h('input',{type:'checkbox',checked:!!ed.activo,onChange:set('activo')}),'Activo')
      ),
      h('div',{style:{marginTop:10,padding:'10px 12px',borderRadius:10,background:'rgba(200,168,75,.10)',border:'1px solid rgba(200,168,75,.35)',fontSize:12.5}},
        h('b',null,describirEnvio({tipo:ed.tipo,hora:ed.hora||'23:30',dia_semana:+ed.dia_semana||1})),
        (function(){var px=proximoEnvio({activo:true,tipo:ed.tipo,hora:ed.hora,dia_semana:ed.dia_semana});return px?h('div',{style:{color:'var(--text-soft)',marginTop:2}},'Primer envío: '+px.texto):null;})()),
      h('div',{style:{display:'flex',gap:8,marginTop:12}},h('button',{className:'btn-primary',onClick:guardar},'Guardar'),h('button',{className:'btn-secondary',onClick:function(){setEd(null);}},'Cancelar'))
    ),
    h('div',{className:'panel',style:{marginBottom:14}},
      h('div',{className:'panel-title'},'Envíos programados'),
      lista===null?h('div',{style:{fontSize:12,color:'var(--text-soft)'}},'Cargando…'):
      L.length===0?h('div',{style:{textAlign:'center',padding:'26px 10px'}},
        h('div',{style:{fontSize:14,fontWeight:800,color:'var(--dark)',marginBottom:4}},'Todavía no hay envíos programados'),
        h('div',{style:{fontSize:12,color:'var(--text-soft)',marginBottom:12}},'Crea el primero con una configuración rápida: el cierre diario a las 23:30 es el más usado.'),
        h('button',{className:'btn-primary',onClick:function(){setEd(vacio());}},'Crear envío')):
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(320px,1fr))',gap:10}},L.map(function(e){
        var px=proximoEnvio(e);
        return h('div',{key:e.id,className:'dx-card',style:{border:'1px solid '+(e.activo?'rgba(200,168,75,.5)':'var(--border)'),borderRadius:14,padding:'12px 14px',background:e.activo?'radial-gradient(130% 90% at 20% 0%,#fff 0%,#faf5e8 60%,#efe5cb 100%)':'#f6f5f0',opacity:e.activo?1:0.78,boxShadow:e.activo?'0 10px 20px -12px rgba(110,84,20,.5)':'none'}},
          h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,alignItems:'flex-start'}},
            h('div',{style:{minWidth:0}},
              h('div',{style:{fontWeight:800,fontSize:14,color:'var(--dark)'}},e.nombre),
              h('div',{style:{fontSize:12,color:'var(--text-mid)'}},describirEnvio(e))),
            h('span',{style:{flex:'none',padding:'3px 9px',borderRadius:999,fontSize:10.5,fontWeight:800,letterSpacing:.5,background:e.activo?'rgba(46,125,79,.12)':'rgba(0,0,0,.06)',color:e.activo?'#1f6b40':'#777',border:'1px solid '+(e.activo?'rgba(46,125,79,.35)':'rgba(0,0,0,.12)')}},e.activo?(tipoTxt[e.tipo]||e.tipo)+' · activo':'Pausado')),
          h('div',{style:{display:'flex',gap:14,flexWrap:'wrap',margin:'8px 0',fontSize:11.5}},
            h('div',null,h('div',{style:{fontSize:9.5,fontWeight:800,letterSpacing:1.2,color:'var(--text-soft)',textTransform:'uppercase'}},'Próximo'),h('div',{style:{fontWeight:700}},px?px.texto:'—')),
            h('div',null,h('div',{style:{fontSize:9.5,fontWeight:800,letterSpacing:1.2,color:'var(--text-soft)',textTransform:'uppercase'}},'Último'),h('div',{style:{fontWeight:700,color:e.ultimo_error?'var(--danger)':'inherit'}},e.ultimo_envio_at?fechaHoraCL(e.ultimo_envio_at):'Nunca'))),
          h('div',{style:{fontSize:11.5,color:'var(--text-soft)',overflow:'hidden',textOverflow:'ellipsis'}},'Para: '+(e.destinatarios||[]).join(', ')),
          e.ultimo_error&&h('div',{style:{fontSize:11,color:'var(--danger)',marginTop:4,fontWeight:700}},'Último error: '+e.ultimo_error),
          h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:10}},
            h('button',{className:'action-btn btn-edit',disabled:enviando===e.id,onClick:function(){enviarAhora(e);}},enviando===e.id?'Enviando…':'Enviar ahora'),
            h('button',{className:'action-btn',onClick:function(){setEd({id:e.id,nombre:e.nombre,tipo:e.tipo,hora:e.hora,dia_semana:e.dia_semana,destinatarios:(e.destinatarios||[]).join(', '),activo:e.activo});window.scrollTo({top:0,behavior:'smooth'});}},'Editar'),
            h('button',{className:'action-btn',onClick:function(){alternar(e);}},e.activo?'Pausar':'Activar'),
            h('button',{className:'action-btn',onClick:function(){eliminar(e);}},'Eliminar')));
      }))
    ),
    h('div',{className:'panel'},
      h('div',{className:'panel-title'},'Historial de envíos'),
      log.length===0?h('div',{style:{fontSize:12,color:'var(--text-soft)'}},'Todavía no se ha enviado ningún informe.'):
      h('div',{className:'table-wrap'},h('table',null,
        h('thead',null,h('tr',null,['Fecha','Estado','Envío','Período','Destinatarios'].map(function(c){return h('th',{key:c},c);}))),
        h('tbody',null,log.map(function(l){return h('tr',{key:l.id},
          h('td',{style:{fontFamily:'JetBrains Mono',fontSize:11.5,whiteSpace:'nowrap'}},fechaHoraCL(l.created_at)),
          h('td',null,h('span',{style:{padding:'2px 9px',borderRadius:999,fontSize:11,fontWeight:800,background:l.ok?'rgba(46,125,79,.12)':'rgba(176,48,48,.10)',color:l.ok?'#1f6b40':'#a02828'}},l.ok?'Enviado':'Falló'),l.manual&&h('span',{style:{marginLeft:6,fontSize:10.5,color:'var(--text-soft)'}},'manual')),
          h('td',{style:{fontSize:12}},l.nombre||'—',(!l.ok&&l.detalle)&&h('div',{style:{fontSize:11,color:'var(--danger)'}},l.detalle)),
          h('td',{style:{fontSize:12}},l.periodo||(l.ok?l.detalle:'')||'—'),
          h('td',{style:{fontSize:11.5,color:'var(--text-soft)'}},(l.destinatarios||[]).join(', ')));})))))
  );
}

function Informes(props){
  var puedeLibre=props.puedeVerLibre!==false, puedeCierre=props.puedeVerCierre!==false, esAdm=props.puedeVerEnvios!=null?!!props.puedeVerEnvios:!!(props.esAdmin||props.esSuperAdmin);
  // 12-10-2026: la antigua sección "Operaciones" (informe de novedades del día para Fernando, Liz e
  // Hiram + Firmas en Vivo) vive ahora acá como subsecciones. Sus componentes vienen de
  // modules/operaciones.js (window.OperacionesNovedades / window.OperacionesFirmasEnVivo), que
  // index.html carga al entrar a Informes; sus permisos siguen siendo los de 'operaciones'.
  var puedeNov=!!props.puedeVerNovedades, puedeFV=false; // Firmas en Vivo se movió a Operaciones (12-10-2026)
  var inicial=function(){
    if(props.sub)return props.sub;
    if(puedeCierre)return 'cierre';
    if(puedeNov)return 'novedades';
    if(puedeLibre)return 'libre';
    if(puedeFV)return 'firmas-vivo';
    return 'cierre';
  };
  var _sub=useState(inicial),sub=_sub[0],setSub=_sub[1];
  // 12-10-2026: la subsección se elige desde el menú desplegable 'Informes' (index.html).
  React.useEffect(function(){if(props.sub)setSub(props.sub);},[props.sub]);
  var TITULOS={cierre:'Informe de cierre',novedades:'Novedades del día',libre:'Informe libre',envios:'Envíos automáticos',retornos:'Actas de retorno',siniestros:'Actas de siniestro'};
  var puedeRet=props.puedeVerRetornos!=null?!!props.puedeVerRetornos:(puedeCierre||!!props.esAdmin||!!props.esSuperAdmin);
  var _ar=useState(!!window.ActasRetorno),arListo=_ar[0],setArListo=_ar[1];
  var _as=useState(!!window.ActasSiniestro),asListo=_as[0],setAsListo=_as[1];
  React.useEffect(function(){if(sub==='siniestros'&&!asListo&&typeof loadScriptOnce==='function')loadScriptOnce('acta-siniestro','modules/acta-siniestro.js').then(function(){setAsListo(true);}).catch(function(){});},[sub]);
  React.useEffect(function(){if(sub==='retornos'&&!arListo&&typeof loadScriptOnce==='function')loadScriptOnce('acta-retorno','modules/acta-retorno.js').then(function(){setArListo(true);}).catch(function(){});},[sub]);
  var chipStyle=function(active){return active?{background:'rgba(200,168,75,0.18)',borderColor:'var(--gold)',color:'var(--gold)'}:undefined;};
  var opsListo=!!(window.OperacionesNovedades&&window.OperacionesFirmasEnVivo);
  var cargandoOps=h('div',{style:{textAlign:'center',padding:'40px 20px',color:'var(--text-soft)'}},'Cargando...');
  // Las subsecciones de Operaciones usan puedeVerCierre con otro significado: se les pasa una
  // copia de props sin los permisos de Informes para no mezclarlos.
  var opsProps={mensajeros:props.mensajeros,clientes:props.clientes,toast:props.toast,usuario:props.usuario,esAdmin:props.esAdmin,esSuperAdmin:props.esSuperAdmin};
  // 23-12-2026: idioma de lo que se genera en esta sección. Al salir vuelve a español.
  var _id=useState('es'),idioma=_id[0],setIdioma=_id[1];
  function elegirIdioma(i){
    if(i==='es'){if(window.__traducir)window.__traducir.poner('es');setIdioma('es');return;}
    loadScriptOnce('traducir','modules/traducir-informe.js').then(function(){window.__traducir.poner(i);setIdioma(i);},function(){window.__moduleLoaders['traducir']=null;props.toast&&props.toast('No se pudo cargar el traductor');});
  }
  React.useEffect(function(){return function(){if(window.__traducir)window.__traducir.poner('es');};},[]);
  var ver={cierre:puedeCierre,novedades:puedeNov,libre:puedeLibre,envios:esAdm,retornos:puedeRet,siniestros:puedeRet};
  return h('div',{className:'dashx'},
    h('style',null,'@media (max-width:820px){.informes-grid{grid-template-columns:1fr!important}}.ix-hub-card{transition:transform .3s cubic-bezier(.2,.8,.2,1),box-shadow .3s}.ix-hub-card:hover{transform:perspective(700px) rotateX(7deg) translateY(-4px)}'),
    h(HubInformes,{sub:sub,onSub:setSub,ver:ver,idioma:idioma,onIdioma:elegirIdioma}),
    sub==='cierre'&&puedeCierre&&h(InformeCierre,Object.assign({},props,{idioma:idioma})),
    sub==='novedades'&&puedeNov&&(opsListo?h(window.OperacionesNovedades,opsProps):cargandoOps),
    sub==='libre'&&puedeLibre&&h(InformeLibre,Object.assign({},props,{idioma:idioma})),
    sub==='firmas-vivo'&&puedeFV&&(opsListo?h(window.OperacionesFirmasEnVivo,opsProps):cargandoOps),
    sub==='envios'&&esAdm&&h(EnviosAutomaticos,props),
    sub==='retornos'&&puedeRet&&(arListo&&window.ActasRetorno?h(window.ActasRetorno,{toast:props.toast,esAdmin:!!(props.esAdmin||props.esSuperAdmin)}):cargandoOps),
    sub==='siniestros'&&puedeRet&&(asListo&&window.ActasSiniestro?h(window.ActasSiniestro,{toast:props.toast,mensajeros:props.mensajeros,clientes:props.clientes}):cargandoOps),
    !puedeLibre&&!puedeCierre&&!puedeNov&&!puedeFV&&h('div',{style:{textAlign:'center',padding:'40px 20px',color:'var(--text-soft)'}},'No tienes acceso a ninguna subsección de Informes. Pídele a un administrador que te habilite el permiso desde Permisos.')
  );
}

window.Informes=Informes;
// 20-12-2026: el Supervisor de la Mañana (Centro de control) exporta el informe de cierre oficial de un día.
window.__informeCierre={
  html:async function(dia,analisis,listo){
    var res=await traerDias([dia,sumarDias(dia,-1)]);var prev=res.pop();
    var ex=null;try{var rx=await db.rpc('informe_cierre_extra',{p_desde:dia,p_hasta:dia});if(!rx.error)ex=rx.data;}catch(_e){}
    var cfg=CFG_ALERTAS_DEFAULT;try{var rc=await db.from('configuracion').select('valor').eq('clave','informe_cierre_alertas').maybeSingle();if(rc&&rc.data&&rc.data.valor)cfg=Object.assign({},CFG_ALERTAS_DEFAULT,rc.data.valor);}catch(_e){}
    var rn=await db.from('informe_cierre_notas').select('id,created_at,fecha,autor,texto').eq('fecha',dia).order('created_at',{ascending:true});
    var per=limitesPeriodo('dia',dia,dia.slice(0,7),dia,dia);var t=agregarDias(res);
    var html=htmlInformeCierre(res,t,(rn&&rn.data)||[],per,'Supervisor de la Mañana',calcularAlertas(res,t,agregarDias([prev]),cfg),{extra:ex});
    if(analisis){
      // 22-12-2026: el análisis va debajo del encabezado de la empresa; si viene ya armado (listo) se inserta tal cual.
      var bloque=listo?'<div style="max-width:980px;margin:0 auto;padding:0 16px">'+analisis+'</div>':'<div style="max-width:1100px;margin:16px auto 0;padding:16px 22px;border-radius:14px;border:1px solid rgba(200,168,75,.5);background:#fffaf0;font-family:system-ui,sans-serif;font-size:13.5px;line-height:1.55;color:#2b2e20">'+analisis+'</div>';
      var e=html.indexOf('<div class="encabezado"'),fin=-1;
      if(e>=0){var d=0,re=/<(\/?)div\b/g,m;re.lastIndex=e;while((m=re.exec(html))){d+=m[1]?-1:1;if(d===0){fin=html.indexOf('>',m.index)+1;break;}}}
      // los botones Imprimir / Descargar quedan junto al encabezado, arriba del análisis
      var ba=fin>0?html.indexOf('<div class="barra-acciones"',fin):-1;
      if(ba>=0&&ba-fin<40){var d2=0,re2=/<(\/?)div\b/g,m2;re2.lastIndex=ba;while((m2=re2.exec(html))){d2+=m2[1]?-1:1;if(d2===0){fin=html.indexOf('>',m2.index)+1;break;}}}
      if(fin>0)html=html.slice(0,fin)+bloque+html.slice(fin);
      else{var i=html.search(/<body[^>]*>/i);if(i>=0){var j=html.indexOf('>',i)+1;html=html.slice(0,j)+bloque+html.slice(j);}}}
    return {html:html,nombre:nombreArchivoInforme('DE CIERRE',dia,dia)};
  },
  abrir:function(w,html){abrirVentanaHTML(w,html);},
  descargar:function(nombre,html){descargarHTML(nombre,html);}
};
})();
