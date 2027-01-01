// Control de Por cobrar (18-11-2026). Administración → Por cobrar.
// Flujo: el mensajero cobra al entregar (efectivo o transferencia, informando a qué cuenta) →
// RINDE a diario lo que quedó en su poder (efectivo + transferencias a su cuenta) → acta REN-AAAA-NNNN →
// TransPgso LIQUIDA al cliente (semanal o mensual) lo cobrado → acta LIQ-AAAA-NNNN → se marca pagada.
// Transferencias a la cuenta del cliente no pasan por nosotros: se informan en la liquidación como "pagado directo".
(function(){
var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useMemo=React.useMemo;
var A=window.__app||{};var db=A.db;
var EMP={n:'TransPgso SpA',rut:'78.143.701-8',dir:'Exposición 1170, Santiago Centro',mail:'contacto@transpgso.cl',fono:'+56 9 4211 2940',web:'www.transpgso.cl'};
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function esc(s){return (s==null?'':String(s)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function money(n){return '$'+Math.round(+n||0).toLocaleString('es-CL');}
function dmy(s){if(!s)return '—';var p=String(s).slice(0,10).split('-');return p[2]+'-'+p[1]+'-'+p[0];}
function largo(s){var p=String(s).slice(0,10).split('-');return (+p[2])+' de '+MESES[+p[1]-1]+' de '+p[0];}
function tit(s){return String(s||'').toLowerCase().replace(/(^|\s)\S/g,function(m){return m.toUpperCase();});}
function hoyCL(){return A.fechaHoyCL?A.fechaHoyCL():new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function addD(s,n){var d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return ymd(d);}
function finMes(ym){var y=+ym.slice(0,4),m=+ym.slice(5,7);return ym+'-'+('0'+new Date(y,m,0).getDate()).slice(-2);}
function lunes(s){var d=new Date(s+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return ymd(d);}
function diasDesde(ts){if(!ts)return null;return Math.floor((Date.now()-new Date(ts).getTime())/86400000);}
var DEST={mensajero:['En poder del mensajero','#8a5a00','#fbefd2'],transpgso:['Transferido a TransPgso','#1f5fa8','#e3eefb'],cliente:['Transferido al cliente','#1f6b40','#dff3e7']};
function destinoDe(x){return x.cobro_destino||'mensajero';}
// 24-11-2026: solo Luis (superadmin) puede liquidar envíos cuyo dinero aún tiene el mensajero; solo él elimina actas o quita comprobantes.
// 03-12-2026: Luis pidió que Yohana tenga todos los accesos de esta sección (solo ellos dos entran).
function esLuis(){var p=A.perfil||{};return !!(p.esSuperAdmin||String(p.nombre||'').toUpperCase().trim()==='YOHANA VIVAS');}
// 16-12-2026: nadie (ni Luis) liquida dinero que el mensajero aún no rinde.
// 19-12-2026: nada pasa a Pagar a clientes sin que Yohana lo gestione en el paso 1 (rendición del mensajero o
// confirmación de la transferencia directa del destinatario). por_rendir viene de la base (pendiente_rendir).
function bloqueadoLiq(x){return x.por_rendir!=null?!!x.por_rendir:(!x.rendicion_id&&destinoDe(x)==='mensajero');}
var FORMA_SIN_RESPALDO='Descuento en su pago';
function formaTxt(x){return x.cobro_forma==='transferencia'?'Transferencia':x.cobro_forma==='efectivo'?'Efectivo':'Sin informar';}
function valor(x){return +(x.cobro_monto||x.monto)||0;}
// Lo que el mensajero tiene que entregar en mano (las transferencias a TransPgso o al cliente solo se verifican).
function enMano(x){return destinoDe(x)==='mensajero'?valor(x):0;}
function totMano(L){return L.reduce(function(s,x){return s+enMano(x);},0);}

// ── Actas (HTML imprimible) ──────────────────────────────────────────
function htmlActa(tipo,a,comp){comp=comp||[];
  var F=a.detalle||[],ren=tipo==='ren';var o=location.origin;
  var EA=a._est||{env:{},liqs:{}};var dirCli=ren&&a.forma_recibo===DIRECTO;
  var estF=function(x){var v=Object.assign({},x,EA.env[x.codigo]||{});return estadoDinero(v,EA.liqs);};
  var cuenta={};F.forEach(function(x){var k=estF(x)[0].split(' · ')[0];cuenta[k]=(cuenta[k]||0)+valor(x);});
  // 03-12-2026: en la liquidación (documento para el cliente) solo importa el pago a su cuenta, no por dónde pasó el dinero.
  var pagoTxt=function(x){if(destinoDe(x)==='cliente')return ['Pagado directo a su cuenta por el destinatario','#1f6b40'];if(a.estado==='pagada')return ['Pagado a su cuenta el '+dmy(a.pagada_fecha),'#1f6b40'];return ['Por pagar a su cuenta','#8a5a00'];};
  var filasL=F.map(function(x,i){var pt=pagoTxt(x);return '<tr><td class="n">'+(i+1)+'</td><td class="m">'+esc(x.codigo)+'</td><td>'+dmy(x.fecha)+'</td><td>'+esc(tit(x.destinatario||'—'))+'</td><td class="r">'+money(valor(x))+'</td></tr>';}).join('');
  var filas=F.map(function(x,i){var ef=estF(x);return '<tr><td class="n">'+(i+1)+'</td><td class="m">'+esc(x.codigo)+'</td><td>'+dmy(x.fecha)+'</td><td>'+esc(ren?(x.cliente||'—'):tit(x.mensajero||'—'))+'</td><td>'+esc(tit(x.destinatario||'—'))+'</td><td>'+esc(formaTxt(x))+'</td><td>'+esc((DEST[destinoDe(x)]||['—'])[0])+'</td><td style="font-weight:700;color:'+ef[1]+'">'+esc(ef[0])+'</td><td class="r">'+money(valor(x))+'</td></tr>';}).join('');
  var resumen=ren?[['Mensajero',tit(a.mensajero)],['Paquetes',String(F.length)],['Total a rendir',money(a.total_esperado)],['Monto recibido',money(a.monto_recibido)],['Forma de recibo',a.forma_recibo||'—'],['Diferencia',money((+a.monto_recibido||0)-(+a.total_esperado||0))]]
    :[['Cliente',a.cliente],['Período',(a.desde?dmy(a.desde):'—')+' al '+(a.hasta?dmy(a.hasta):'—')],['Paquetes',String(F.length)],['Total cobrado a destinatarios',money(a.total_cobrado)],['Pagado directo al cliente',money(a.directo_cliente)]].concat(+a.descuento_deuda>0?[['Descuento deuda'+(a.descuento_concepto?' · '+a.descuento_concepto:''),'−'+money(a.descuento_deuda)]]:[]).concat([['A transferir por TransPgso',money(a.a_transferir)]]);
  var dif=ren?(+a.monto_recibido||0)-(+a.total_esperado||0):0;
  return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(nombreActa(tipo,a))+'</title>'
  +'<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;500;700;800&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">'
  +'<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:"DM Sans",Arial,sans-serif;color:#2b2e20;background:#e9e5d8;font-size:12px}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.acc{position:sticky;top:0;display:flex;gap:8px;justify-content:center;padding:10px;background:#2b2e20}.acc button{font:800 13px "DM Sans",Arial;padding:9px 18px;border-radius:9px;border:1px solid #f7dd8c;background:linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829);cursor:pointer}.acc .s{background:transparent;color:#f1ecda}'
  +'.hoja{width:210mm;min-height:297mm;margin:16px auto;background:#fff;padding:15mm;box-shadow:0 10px 30px rgba(0,0,0,.18)}.cab{position:relative;overflow:hidden;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:16px;padding:10px 18px 10px 10px;border-radius:18px;background:linear-gradient(115deg,#575c40 0%,#3A3D2E 42%,#2c2f20 70%,#4a4e36 100%);border:2px solid #C8A84B;box-shadow:0 6px 0 #8a6d1f,0 14px 26px rgba(43,46,32,.28),inset 0 1px 0 rgba(255,255,255,.18);color:#f1ecda}'
  +'.cab:before{content:"";position:absolute;top:-60%;left:30%;width:70%;height:220%;background:radial-gradient(closest-side,rgba(247,221,140,.32),rgba(247,221,140,0));transform:rotate(18deg);pointer-events:none}.cab>*{position:relative}'
  +'.cab img{height:124px;width:auto;max-width:220px;object-fit:contain;border-radius:20px;border:3px solid #e8c766;box-shadow:0 6px 0 #8a6d1f,0 12px 24px rgba(0,0,0,.45)}'
  +'.marca{font-family:"Bebas Neue";font-size:50px;letter-spacing:3px;line-height:.88;background:linear-gradient(180deg,#fff6cf 0%,#f2d27a 45%,#c39a37 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 3px 0 #5a4512) drop-shadow(0 6px 8px rgba(0,0,0,.35))}'
  +'.lema{margin-top:4px;font-size:11px;font-weight:800;letter-spacing:5px;color:#f7dd8c}.cab p{font-size:11.5px;color:#fff;margin-top:7px;font-weight:600;line-height:1.45}.cab p b{color:#f7dd8c}'
  +'.tipo{font-family:"Bebas Neue";font-size:40px;letter-spacing:2px;color:#f7dd8c;text-align:right;line-height:.92;text-shadow:0 2px 0 #b8902f,0 4px 0 #6d531a,0 9px 14px rgba(0,0,0,.45)}'
  +'.num{display:inline-block;margin-top:8px;padding:6px 14px;border-radius:10px;background:linear-gradient(180deg,#fff0b8,#e8c766 55%,#c39a37);color:#2b2e20;font-family:"JetBrains Mono",monospace;font-weight:800;font-size:14px;box-shadow:0 3px 0 #6d531a,0 6px 12px rgba(0,0,0,.3)}.cab .fch{text-align:right;font-size:12px;color:#fff;font-weight:700;margin-top:8px}'
  +'.res{display:grid;grid-template-columns:repeat(3,1fr);gap:10px 16px;margin-top:18px;padding:14px 16px;border:1.5px solid #e3d3a0;border-radius:14px;background:linear-gradient(180deg,#fffdf6,#fbf4df);box-shadow:0 3px 0 #e8d9a8}.res span{display:block;font-size:10px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#a07d22}.res b{font-size:15px;color:#2b2e20}'
  +'.tot{margin-top:14px;padding:16px 20px;border-radius:14px;background:linear-gradient(180deg,#fff4cc,#f5dc8a);border:2px solid #d9b553;box-shadow:0 5px 0 #b8902f,0 10px 18px rgba(184,144,47,.25);display:flex;justify-content:space-between;align-items:center}.tot span{font-size:15px;color:#3A3D2E}.tot b{font-family:"Bebas Neue";font-size:44px;letter-spacing:1px;color:#2b2e20;text-shadow:0 2px 0 rgba(255,255,255,.7)}'
  +'h2{font-family:"Bebas Neue";font-size:21px;letter-spacing:1.5px;color:#3A3D2E;margin:20px 0 8px;padding-left:10px;border-left:6px solid #C8A84B}table{width:100%;border-collapse:separate;border-spacing:0;border-radius:12px;overflow:hidden;box-shadow:0 3px 0 #e3d3a0}th{background:linear-gradient(180deg,#4a4e36,#2f3322);color:#f7dd8c;font-size:10px;font-weight:800;letter-spacing:1px;text-transform:uppercase;text-align:left;padding:9px 8px}td{padding:6px 8px;border-bottom:1px solid #ece6d4;font-size:11px}tr:nth-child(even) td{background:#fbf8f0}td.n{color:#9a9684;width:22px}td.r{text-align:right;font-weight:700}td.m{font-family:"JetBrains Mono",monospace;font-size:10.5px}'
  +'.decl{margin-top:16px;padding:12px 14px;border-left:4px solid #C8A84B;background:#fbf8f0;font-size:11.5px}.firmas{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:46px}.firmas div{border-top:1.5px solid #2b2e20;padding-top:6px;font-size:11px}.firmas b{display:block;font-family:"Bebas Neue";font-size:15px;letter-spacing:1.2px}.dif{color:'+(dif<0?'#b03030':'#2e7d4f')+'}'
  +'.anexo{page-break-before:always}.comp{margin-top:14px;padding:10px;border:1px solid #e3dbc4;border-radius:10px;page-break-inside:avoid;text-align:center}.comp img{max-width:100%;max-height:200mm;border-radius:6px}.cpie{margin-top:6px;font-size:10.5px;color:#5f5e4c;text-align:left}.cpdf{display:block;padding:18px;border-radius:8px;background:#fbf2d6;color:#8a6d1f;font-weight:800;text-decoration:none}'
  +'@page{size:A4;margin:12mm}@media print{body{background:#fff}.acc{display:none}.hoja{width:auto;min-height:0;margin:0;padding:0;box-shadow:none}}</style></head><body>'
  +'<div class="acc"><button onclick="window.print()">Descargar PDF / Imprimir</button><button class="s" onclick="window.close()">Cerrar</button></div><div class="hoja">'
  +'<div class="cab"><img src="'+o+'/logo.jpg" alt="TransPgso"><div><div class="marca">TransPgso</div><div class="lema">LAST MILE DELIVERY</div><p><b>'+EMP.n+'</b> · RUT '+EMP.rut+'<br>'+EMP.dir+'<br>'+EMP.mail+' · '+EMP.fono+'</p></div><div><div class="tipo">'+(ren?'Acta de<br>rendición':'Liquidación<br>de cobros')+'</div><div style="text-align:right"><span class="num">N° '+esc(a.numero)+'</span></div><div class="fch">Santiago, '+largo(a.fecha||hoyCL())+'</div></div></div>'
  +'<div class="res">'+resumen.map(function(r,i){return '<div><span>'+r[0]+'</span><b'+(ren&&i===5?' class="dif"':'')+'>'+esc(r[1])+'</b></div>';}).join('')+'</div>'
  +'<div class="tot"><span style="font-weight:800">'+(ren?(dirCli?'Pagado por el mensajero directo al cliente':'Recibido por TransPgso'):'Monto a transferir al cliente')+'</span><b>'+money(ren?a.monto_recibido:a.a_transferir)+'</b></div>'
  +(!ren&&a.estado==='pagada'?'<div class="tot" style="background:linear-gradient(180deg,#e9f9ef,#bfead0);border-color:#3fae72;box-shadow:0 5px 0 #2e7d4f,0 10px 18px rgba(46,125,79,.22)"><span style="font-weight:900;font-size:17px;color:#1f5c3a;letter-spacing:.5px">PAGADA el '+dmy(a.pagada_fecha)+(a.pagada_ref?' · Ref. '+esc(a.pagada_ref):'')+'</span></div>':'')
  +(ren?'<h2>Estado actual del dinero</h2><div class="res" style="margin-top:0">'+Object.keys(cuenta).map(function(k){return '<div><span>'+esc(k)+'</span><b>'+money(cuenta[k])+'</b></div>';}).join('')+'</div>':'')
  +(ren?'<h2>Detalle de paquetes por cobrar</h2><table><thead><tr><th>#</th><th>Código</th><th>Fecha</th><th>Cliente</th><th>Destinatario</th><th>Forma</th><th>Al cobrar</th><th>Estado actual</th><th style="text-align:right">Monto</th></tr></thead><tbody>'+filas+'</tbody></table>':'<h2>Detalle de paquetes por cobrar</h2><table><thead><tr><th>#</th><th>Código</th><th>Fecha</th><th>Destinatario</th><th style="text-align:right">Monto</th></tr></thead><tbody>'+filasL+'</tbody></table>')
  +(a.nota?'<div class="decl"><b>Observaciones:</b> '+esc(a.nota)+'</div>':'')
  +'<div class="decl">'+(ren?(dirCli?'El mensajero declara haber transferido directamente al cliente (vendedor) los montos cobrados a destinatarios en los paquetes detallados. TransPgso SpA deja constancia y no vuelve a transferir estos montos al cliente.':'El mensajero entrega a TransPgso SpA los montos cobrados a destinatarios en los paquetes detallados, que quedaron en su poder (efectivo o transferencias a su cuenta). Ambas partes firman en conformidad.'):'TransPgso SpA informa al cliente los montos cobrados a sus destinatarios en el período. El monto a transferir excluye los pagos que los destinatarios hicieron directamente a la cuenta del cliente.')+'</div>'
  +'<div class="firmas"><div><b>'+(ren?'Entrega: '+esc(tit(a.mensajero)):'Emite: TransPgso SpA')+'</b>'+(ren?'Mensajero':esc(tit(a.emitida_por||'')))+'</div><div><b>'+(ren?(dirCli?'Recibe: '+esc(F.map(function(x){return x.cliente;}).filter(function(v,i,arr){return v&&arr.indexOf(v)===i;}).join(', ')||'Cliente'):'Recibe: TransPgso SpA'):'Recibe: '+esc(a.cliente))+'</b>'+(ren?(dirCli?'Cliente · registra '+esc(tit(a.recibido_por||'')):esc(tit(a.recibido_por||''))):'Cliente')+'</div></div>'
  +'</div>'
  +(comp.length?'<div class="hoja anexo"><div class="cab"><img src="'+o+'/logo.jpg" alt="TransPgso"><div><div class="marca">TransPgso</div><div class="lema">LAST MILE DELIVERY</div></div><div><div class="tipo">Anexo<br>comprobantes</div><div style="text-align:right"><span class="num">N° '+esc(a.numero)+'</span></div><p style="text-align:right">'+comp.length+' comprobante'+(comp.length>1?'s':'')+' adjunto'+(comp.length>1?'s':'')+'</p></div></div>'
    +comp.map(function(c,i){var img=/^image\//.test(c.tipo||'');var pie='<div class="cpie"><b>Comprobante '+(i+1)+'</b> · '+esc(c.nombre||'')+(c.subido_por?' · subido por '+esc(tit(c.subido_por)):'')+(c.subido_at?' · '+esc(new Date(c.subido_at).toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})):'')+'</div>';
      return '<div class="comp">'+(img?'<img src="'+esc(c.url)+'" alt="">':'<a class="cpdf" href="'+esc(c.url)+'" target="_blank">Comprobante en PDF · abrir documento</a>')+pie+'</div>';}).join('')+'</div>':'')
  +'</body></html>';}
function abrir(html){var w=window.open('','_blank');if(w){w.document.open();w.document.write(html);w.document.close();}}
var BUCKET='comprobantes-cobro';var TIPO_DB={ren:'rendicion',liq:'liquidacion'};
function comprimir(file){if(!/^image\//.test(file.type)||file.type==='image/gif')return Promise.resolve(file);
  return new Promise(function(res){var u=URL.createObjectURL(file),img=new Image();img.onload=function(){var s=Math.min(1,1800/Math.max(img.width,img.height));var c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    c.toBlob(function(b){URL.revokeObjectURL(u);res(b&&b.size<file.size?new File([b],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'}):file);},'image/jpeg',.85);};img.onerror=function(){URL.revokeObjectURL(u);res(file);};img.src=u;});}
async function subirComprobantes(tipo,a,files){var last=null;
  for(var i=0;i<files.length;i++){var f=await comprimir(files[i]);var limpio=String(f.name||'archivo').normalize('NFD').replace(/[^\w.-]+/g,'_').slice(-60);
    var path=TIPO_DB[tipo]+'/'+a.numero+'/'+Date.now()+'_'+i+'_'+limpio;
    var up=await db.storage.from(BUCKET).upload(path,f,{contentType:f.type||'application/octet-stream',upsert:false});if(up.error)throw new Error('No se pudo subir '+f.name+': '+up.error.message);
    var r=await db.rpc('comprobante_cobro',{p_tipo:TIPO_DB[tipo],p_id:a.id,p_accion:'agregar',p_item:{path:path,nombre:files[i].name,tipo:f.type,size:f.size}});if(r.error)throw new Error(r.error.message);last=r.data;
    if(tipo==='ren'){var cods=a.codigos||(a.detalle||[]).map(function(x){return x.codigo;});if(files[i].__cod&&files[i].__cod!=='*'&&cods.indexOf(files[i].__cod)>=0)cods=[files[i].__cod];if(cods.length){var ev=await db.from('evidencias_cobro').insert(cods.map(function(c){return {codigo:c,tipo:'rendicion',path:path,nombre:files[i].name+' · '+a.numero,mime:f.type,size:f.size};}));if(ev.error)throw new Error('El comprobante quedó en el acta, pero no en los paquetes: '+ev.error.message);}}}
  return last;}
async function urlsComprobantes(a){var L=a.comprobantes||[];if(!L.length)return [];var r=await db.storage.from(BUCKET).createSignedUrls(L.map(function(x){return x.path;}),60*60*24*7);
  return L.map(function(x,i){return Object.assign({},x,{url:(r.data&&r.data[i]&&r.data[i].signedUrl)||''});});}
// 23-11-2026: estado actual del dinero de cada paquete (dónde está finalmente el pago).
var DIRECTO='Transferencia directa al cliente';
function estadoDinero(x,liqs){var L=x.liquidacion_id&&liqs?liqs[x.liquidacion_id]:null;
  if(x.cobro_destino==='cliente')return ['Pagado directo al cliente','#1f6b40'];
  if(L&&L.estado==='pagada')return ['Pagado al cliente · '+L.numero+(L.pagada_fecha?' · '+dmy(L.pagada_fecha):''),'#1f6b40'];
  if(L)return ['En TransPgso · '+L.numero+' por pagar','#1f5fa8'];
  if(x.rendicion_id||x.cobro_destino==='transpgso')return ['En TransPgso · por pagar al cliente','#1f5fa8'];
  return ['En poder del mensajero','#8a5a00'];}
async function estadosActuales(cods){var o={},liqs={};if(!cods||!cods.length)return {env:o,liqs:liqs};
  for(var i=0;i<cods.length;i+=200){var r=await db.from('envios').select('codigo,cobro_destino,rendicion_id,liquidacion_id').in('codigo',cods.slice(i,i+200));(r.data||[]).forEach(function(e){o[e.codigo]=e;});}
  var ids=[];Object.keys(o).forEach(function(k){var l=o[k].liquidacion_id;if(l&&ids.indexOf(l)<0)ids.push(l);});
  if(ids.length){var q=await db.from('liquidaciones_cobro').select('id,numero,estado,pagada_fecha').in('id',ids);(q.data||[]).forEach(function(l){liqs[l.id]=l;});}
  return {env:o,liqs:liqs};}
async function verActa(tipo,a,w){w=w||window.open('','_blank');if(w){try{w.document.write('<p style="font-family:sans-serif;padding:30px;color:#555">Preparando acta…</p>');}catch(e){}}
  var html=await construirActa(tipo,a);if(w&&!w.closed){w.document.open();w.document.write(html);w.document.close();}}
async function construirActa(tipo,a){
  var c=[];try{c=await urlsComprobantes(a);}catch(e){}
  try{var evs=await cargarEvidencias(a.codigos||(a.detalle||[]).map(function(x){return x.codigo;}));var fl=[];Object.keys(evs).forEach(function(k){evs[k].forEach(function(e){fl.push(e);});});
    if(tipo!=='ren')fl=fl.filter(function(e){return e.tipo==='pago';});var yaP={};c.forEach(function(x){yaP[x.path]=1;});fl=fl.filter(function(e){return e.tipo!=='rendicion'&&!yaP[e.path];});var fs=await firmarEvidencias(fl);c=c.concat(fs.map(function(e){return {path:e.path,url:e.url,tipo:e.mime,nombre:(TIPO_EV[e.tipo]?TIPO_EV[e.tipo][0]:'Evidencia')+' · '+e.codigo+' · '+(e.nombre||''),subido_por:e.subido_por,subido_at:e.created_at};}));}catch(e){}try{var ea=await estadosActuales(a.codigos||(a.detalle||[]).map(function(x){return x.codigo;}));a=Object.assign({},a,{_est:ea});}catch(e){}var html=htmlActa(tipo,a,c);return html;}
// 24-11-2026: nombre del archivo con el cliente (liquidación) o el mensajero (rendición).
function nombreActa(tipo,a){var ren=tipo==='ren';var quien=String((ren?a.mensajero:a.cliente)||'').trim();
  // 16-12-2026: el nombre dice código(s) de paquete, monto y fecha para encontrarlo sin abrirlo.
  var cods=(a.codigos&&a.codigos.length?a.codigos:(a.detalle||[]).map(function(x){return x.codigo;})).filter(Boolean);
  var cTxt=cods.slice(0,4).join(' ')+(cods.length>4?' y '+(cods.length-4)+' mas':'');
  var monto='$'+Math.round(+(ren?a.monto_recibido:a.a_transferir)||0).toLocaleString('es-CL');var f=String(a.fecha||'').slice(0,10);var fd=f?f.slice(8,10)+'-'+f.slice(5,7)+'-'+f.slice(0,4):'';
  return [(ren?'Rendicion':'Liquidacion'),a.numero,quien.toUpperCase(),monto,fd,cTxt].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]+/g,'').replace(/\s+/g,' ').trim();}
// 16-12-2026: las actas se guardan en la carpeta LIQUIDACIONES PAQUETES POR COBRAR del PC:
// liquidaciones (pago al cliente) en CLIENTES/<cliente>/ y rendiciones (cobro al mensajero) en MENSAJEROS/<mensajero>/.
// El acceso a la carpeta se guarda en IndexedDB (transpgso_carpetas, clave 'porcobrar').
function idbPC(modo,val){return new Promise(function(ok){try{var rq=indexedDB.open('transpgso_carpetas',1);rq.onupgradeneeded=function(){rq.result.createObjectStore('h');};
  rq.onsuccess=function(){try{var tx=rq.result.transaction('h',modo==='get'?'readonly':'readwrite');var st=tx.objectStore('h');if(modo==='get'){var g=st.get('porcobrar');g.onsuccess=function(){ok(g.result||null);};g.onerror=function(){ok(null);};}else{st.put(val,'porcobrar');tx.oncomplete=function(){ok(true);};tx.onerror=function(){ok(false);};}}catch(e){ok(null);}};rq.onerror=function(){ok(null);};}catch(e){ok(null);}});}
function normPC(t){return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(spa|ltda|limitada|sa|eirl)\b/g,'').replace(/[^a-z0-9]/g,'');}
function tokPC(t){return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(function(x){return x.length>=3&&['spa','ltda','limitada','eirl'].indexOf(x)<0;});}
async function carpetaPCValida(hd){try{if(normPC(hd.name)==='liquidacionespaquetesporcobrar')return true;for await(var e of hd.values()){if(e.kind==='directory'&&/^(clientes|mensajeros)$/.test(normPC(e.name)))return true;}return false;}catch(e){return false;}}
// El acceso guardado se lee al cargar el módulo, para que al hacer clic el selector de carpeta se abra
// sin esperas (Chrome exige que se abra justo después del clic; si no, falla en silencio).
var HPC=null;try{idbPC('get').then(function(h){HPC=h||null;});}catch(e){}
async function carpetaPC(pedir,toast){if(!window.showDirectoryPicker){if(pedir&&toast)toast('Este navegador no permite elegir carpeta: se descarga en Descargas');return pedir?'descargas':null;}var hd=HPC;
  if(hd){try{var pm=await hd.queryPermission({mode:'readwrite'});if(pm!=='granted'&&pedir)pm=await hd.requestPermission({mode:'readwrite'});if(pm==='granted')return hd;}catch(e){}if(!pedir)return null;}
  if(!pedir)return null;
  try{var n=await window.showDirectoryPicker({id:'porcobrar',mode:'readwrite'});
    if(!(await carpetaPCValida(n))){if(toast)toast('Esa no es la carpeta LIQUIDACIONES PAQUETES POR COBRAR. Vuelve a apretar Descargar y elige esa.');return null;}
    HPC=n;await idbPC('put',n);return n;}
  catch(e){if(e&&e.name==='AbortError'){if(toast)toast('No se eligió carpeta: no se guardó nada');return null;}if(toast)toast('No se pudo abrir la carpeta ('+(e&&(e.message||e.name))+'). Se descarga en Descargas.');return 'descargas';}}
function bajarHtml(nombre,html){var u=URL.createObjectURL(new Blob([html],{type:'text/html'}));var el=document.createElement('a');el.href=u;el.download=nombre+'.html';document.body.appendChild(el);el.click();el.remove();setTimeout(function(){URL.revokeObjectURL(u);},4000);}
async function subcarpetaPC(raiz,nombre){var n=normPC(nombre),mejor=null,dif=1e9;
  for await(var ent of raiz.values()){if(ent.kind!=='directory')continue;var m=normPC(ent.name);if(!m)continue;if(m===n)return ent;
    var tn=tokPC(nombre),tm=tokPC(ent.name),porPal=tn.length>1&&tm.length>1&&(tn.every(function(x){return tm.indexOf(x)>=0;})||tm.every(function(x){return tn.indexOf(x)>=0;}));
    if(porPal||(n.length>=6&&m.length>=6&&(m.indexOf(n)>=0||n.indexOf(m)>=0))){var d=Math.abs(m.length-n.length);if(d<dif){dif=d;mejor=ent;}}}
  if(mejor)return mejor;var limpio=String(nombre||'Sin nombre').replace(/[\\/:*?"<>|]/g,' ').replace(/\s+/g,' ').trim().toUpperCase();return await raiz.getDirectoryHandle(limpio,{create:true});}
async function guardarActaPC(raiz,tipo,a){var ren=tipo==='ren';var base=await raiz.getDirectoryHandle(ren?'MENSAJEROS':'CLIENTES',{create:true});
  var quien=await subcarpetaPC(base,ren?a.mensajero:a.cliente);var html=await construirActa(tipo,a);var arch=nombreActa(tipo,a)+'.html';
  var fh=await quien.getFileHandle(arch,{create:true});var w=await fh.createWritable();await w.write(new Blob([html],{type:'text/html'}));await w.close();return base.name+' / '+quien.name+' / '+arch;}
async function descargarActas(L,toast){var raiz=await carpetaPC(true,toast);if(!raiz)return;
  if(raiz==='descargas'||!window.showDirectoryPicker){for(var k=0;k<L.length;k++){try{bajarHtml(nombreActa(L[k].tipo,L[k].a),await construirActa(L[k].tipo,L[k].a));}catch(e){}}return;}
  toast('Guardando '+L.length+' acta'+(L.length!==1?'s':'')+'…');
  var ok=0,ult='',err=0,msg='';for(var i=0;i<L.length;i++){try{ult=await guardarActaPC(raiz,L[i].tipo,L[i].a);ok++;}catch(e){err++;msg=e&&(e.message||e.name);}}
  toast(L.length===1&&ok?'Guardado en '+ult:ok+' acta'+(ok!==1?'s':'')+' guardada'+(ok!==1?'s':'')+' en la carpeta'+(err?' · '+err+' con error: '+msg:''));}
// 16-12-2026: al emitir, el acta se guarda sí o sí en su carpeta. Si ya hay permiso no pregunta;
// si no, pide la carpeta en ese mismo clic (y entonces el acta no se abre en otra pestaña: queda en la carpeta).
async function carpetaParaEmitir(toast){if(!window.showDirectoryPicker)return {raiz:null,pidio:false};
  // 22-12-2026: solo en el equipo de Luis se pide la carpeta; Yohana y el resto registran sin que aparezca el selector.
  if(!((A.perfil||{}).esSuperAdmin))return {raiz:null,pidio:false};var hd=HPC;if(!hd){try{hd=await idbPC('get');HPC=hd;}catch(e){}}
  if(hd){try{if((await hd.queryPermission({mode:'readwrite'}))==='granted')return {raiz:hd,pidio:false};}catch(e){}}
  var r=await carpetaPC(true,toast);return {raiz:(r&&r!=='descargas')?r:null,pidio:true};}
async function guardarSeguro(raiz,tipo,a){try{return ' · guardada en '+(await guardarActaPC(raiz,tipo,a));}catch(e){return ' · no se pudo guardar en la carpeta: '+(e&&(e.message||e.name));}}
// Al emitir: si la carpeta ya tiene permiso, se guarda sola (sin preguntar).
async function autoGuardarActa(tipo,a){try{var raiz=await carpetaPC(false);if(raiz&&raiz!=='descargas')await guardarActaPC(raiz,tipo,a);}catch(e){}}
function excelActa(tipo,a){var ex=A.exportToExcel;if(!ex)return;var F=a.detalle||[];ex(nombreActa(tipo,a),[{name:'Detalle',headers:['Código','Fecha','Cliente','Mensajero','Destinatario','Forma','Destino del pago','Monto'],rows:F.map(function(x){return [x.codigo,dmy(x.fecha),x.cliente||'',x.mensajero||'',x.destinatario||'',formaTxt(x),(DEST[destinoDe(x)]||[''])[0],valor(x)];})}]);}

// ── UI (v2, 18-11-2026): misma línea visual del sistema (caja oscura oliva/oro), flujo en 3 pasos
// y vista maestro-detalle: a la izquierda quién debe, a la derecha sus paquetes ya marcados y el cierre.
var K={txt:'#f1ecda',sub:'rgba(240,235,218,.86)',dim:'rgba(240,235,218,.64)',oro:'#e8c766',fila:'rgba(255,255,255,.045)',filaOn:'rgba(232,199,102,.13)',bd:'rgba(255,255,255,.09)',bdOro:'rgba(200,168,75,.45)',
  rojo:'#ff9b8f',verde:'#8fe0a8',ambar:'#f7c55a',azul:'#9cc6ff',
  caja:{borderRadius:20,background:'radial-gradient(120% 160% at 15% 0%,#3a3f2b 0%,#23271a 50%,#15180f 100%)',border:'1px solid rgba(200,168,75,.35)',boxShadow:'0 18px 38px rgba(20,22,15,.25), inset 0 1px 0 rgba(255,255,255,.07)',color:'#f1ecda',padding:'18px 20px'}};
var DESTK={mensajero:['En su poder',K.ambar],transpgso:['Transfirió a TransPgso',K.azul],cliente:['Pagó directo al cliente',K.verde]};
function caja(st){var a=[].slice.call(arguments,1);return h.apply(null,['div',{style:Object.assign({},K.caja,st||{})}].concat(a));}
function boton(t,on,tipo,dis,st){var p=tipo==='prim',d=tipo==='peligro';
  return h('button',{type:'button',onClick:on,disabled:!!dis,style:Object.assign({padding:'8px 14px',borderRadius:10,border:'1px solid '+(p?'#f7dd8c':d?'rgba(255,155,143,.45)':'rgba(200,168,75,.45)'),
    background:p?'linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829)':d?'rgba(176,48,48,.15)':'rgba(255,255,255,.06)',color:p?'#1a1d13':d?K.rojo:K.txt,
    fontWeight:800,fontSize:12.5,cursor:dis?'default':'pointer',opacity:dis?.45:1,boxShadow:p?'0 3px 0 #6d531a':'none',whiteSpace:'nowrap',fontFamily:'inherit'},st||{})},t);}
function eti(t){return h('div',{style:{fontSize:12.5,fontWeight:900,letterSpacing:1.2,textTransform:'uppercase',color:'#f7dd8c'}},t);}
function titulo(t,s){return h('div',{style:{marginBottom:10}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:27,letterSpacing:1.3,lineHeight:1,color:'#fff'}},t),s&&h('div',{style:{fontSize:13,fontWeight:700,color:K.sub,marginTop:4}},s));}
function plural(n,s,p){return n+' '+(n===1?s:(p||s+'s'));}
function iniciales(n){var p=String(n||'').trim().split(/\s+/);return ((p[0]||'')[0]||'')+((p[1]||'')[0]||'');}
function avatar(n,col){return h('div',{style:{width:38,height:38,borderRadius:12,flex:'0 0 38px',display:'grid',placeItems:'center',fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1,
  background:'rgba(232,199,102,.12)',border:'1px solid '+(col||K.bdOro),color:col||K.oro}},iniciales(n).toUpperCase());}
function pill(t,col,fondo){return h('span',{style:{padding:'3px 9px',borderRadius:999,fontSize:11,fontWeight:900,color:col,background:fondo||'rgba(255,255,255,.06)',border:'1px solid '+col+'55',whiteSpace:'nowrap'}},t);}
function diasPill(d){return d==null?null:d<=0?pill('De hoy',K.verde):pill(d===1?'1 día':d+' días',d>=2?K.rojo:K.ambar);}
// 23-11-2026: botón Ver en cada paquete: abre la ficha completa del envío (fotos, historial) sin perder lo marcado.
function verEnvio(codigo){var M=A.Modal,Card=A.EnvioDetalleCard;var el=document.createElement('div');document.body.appendChild(el);var root=ReactDOM.createRoot?ReactDOM.createRoot(el):null;
  function cerrar(){try{root?root.unmount():ReactDOM.unmountComponentAtNode(el);}catch(e){}if(el.parentNode)el.parentNode.removeChild(el);}
  function pintar(cont){var v=M?h(M,{title:'Envío · '+codigo,wide:true,onClose:cerrar},cont):h('div',{style:{position:'fixed',inset:0,zIndex:9990,background:'rgba(0,0,0,.6)',overflowY:'auto',padding:16},onClick:function(ev){if(ev.target===ev.currentTarget)cerrar();}},h('div',{style:{maxWidth:900,margin:'0 auto',background:'#fff',borderRadius:16,padding:16,color:'#2b2e20'}},cont));
    if(root)root.render(v);else ReactDOM.render(v,el);}
  pintar(h('div',{style:{padding:30,textAlign:'center',color:'#777'}},'Cargando envío…'));
  db.from('envios').select('*').eq('codigo',codigo).maybeSingle().then(function(r){if(!r||!r.data){pintar(h('div',{style:{padding:20,textAlign:'center',color:'#777'}},'Este código no existe en Envíos.'));return;}
    pintar(Card?h(Card,{key:codigo,envio:r.data}):h('div',null,'No disponible'));},function(){pintar(h('div',{style:{padding:20,textAlign:'center',color:'#777'}},'No se pudo cargar el envío.'));});}
function botonVer(codigo){return h('button',{type:'button',title:'Ver envío',onClick:function(ev){ev.stopPropagation();verEnvio(codigo);},style:{padding:'5px 12px',borderRadius:8,border:'1px solid rgba(232,199,102,.5)',background:'rgba(232,199,102,.12)',color:'#e8c766',fontWeight:900,fontSize:11.5,cursor:'pointer',fontFamily:'inherit'}},'Ver');}
function tick(on){return h('div',{style:{width:20,height:20,borderRadius:6,flex:'0 0 20px',display:'grid',placeItems:'center',border:'1.5px solid '+(on?'#e8c766':'rgba(255,255,255,.3)'),
  background:on?'linear-gradient(180deg,#f7dd8c,#d9b553)':'transparent',color:'#1a1d13',fontWeight:900,fontSize:13,lineHeight:1}},on?'✓':'');}
var inp={padding:'10px 12px',borderRadius:10,border:'1px solid rgba(200,168,75,.4)',background:'rgba(0,0,0,.25)',color:'#f1ecda',fontSize:14,fontWeight:700,fontFamily:'inherit',outline:'none',width:'100%',boxSizing:'border-box'};
var CSS='.pc-md{display:grid;grid-template-columns:minmax(250px,320px) minmax(0,1fr);gap:14px;align-items:start}.pc-pasos{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}'
  +'.pc-fila{display:grid;grid-template-columns:24px minmax(120px,1fr) minmax(130px,1.1fr) minmax(110px,1fr) minmax(150px,1.2fr) auto auto auto auto;gap:12px;align-items:center}.pc-fila>*{min-width:0}.pc-lb{font-size:9.5px;font-weight:900;letter-spacing:1px;text-transform:uppercase;color:rgba(240,235,218,.6)}'
  +'.pc-fila2{display:grid;grid-template-columns:24px minmax(140px,1.2fr) minmax(120px,1fr) 88px 88px 74px 88px 150px 92px 200px 128px 52px;gap:10px;align-items:center}.pc-fila2>*{min-width:0}'
  +'.pc-fecha{font-family:JetBrains Mono,monospace;font-size:12px;font-weight:700;text-align:center}'
  +'@media (max-width:900px){.pc-md{grid-template-columns:1fr}.cc-fila{grid-template-columns:1fr!important}.pc-pasos{grid-template-columns:1fr}.pc-fila{grid-template-columns:24px 1fr auto auto auto}.pc-fila .pc-x{display:none}.pc-fila2{grid-template-columns:24px 1fr 80px auto 52px}.pc-fila2 .pc-x{display:none}.pc-solo-movil{display:block!important}}@media (min-width:1561px) and (max-width:1750px){.pc-md{grid-template-columns:240px minmax(0,1fr)}.pc-fila2{grid-template-columns:22px 108px minmax(80px,1fr) 80px 80px 54px 80px 142px 84px 178px 150px 50px;gap:8px}}@media (min-width:901px) and (max-width:1560px){.pc-md{grid-template-columns:240px minmax(0,1fr)}.pc-fila2{grid-template-columns:22px 108px minmax(80px,1fr) 78px 78px 52px 78px 104px 78px 128px 104px 48px;gap:7px}.pc-fila2 .pc-x button,.pc-fila2 .pc-x span{white-space:normal!important;display:inline-block;line-height:1.25}}'
  +'.pc-solo-movil{display:none}.pc-it{transition:background .12s}.pc-it:hover{background:rgba(255,255,255,.07)!important}.pc-seg button{flex:1}';

// 19-12-2026: si el acta tiene varios paquetes, cada comprobante se asigna al paquete que corresponde
// (antes quedaba en todos y un pantallazo de $7.990 aparecía en el paquete de $15.990).
// 19-12-2026: también se puede pegar el comprobante copiado (Ctrl+V o botón Pegar), sin descargarlo.
var __pegaPila=[];
function archivosDePortapapeles(items){var out=[];for(var i=0;i<(items||[]).length;i++){var it=items[i];if(it.kind==='file'){var f=it.getAsFile();if(f&&/^image\/|pdf/.test(f.type)){var ext=(f.type.split('/')[1]||'png').replace('jpeg','jpg');out.push(new File([f],'comprobante_pegado_'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+'_'+i+'.'+ext,{type:f.type}));}}}return out;}
if(!window.__pegaPCInst){window.__pegaPCInst=true;document.addEventListener('paste',function(e){if(!__pegaPila.length)return;var fs=archivosDePortapapeles(e.clipboardData&&e.clipboardData.items);if(!fs.length)return;e.preventDefault();__pegaPila[__pegaPila.length-1].current(fs);});}
function SelectorArchivos(p){var ref=React.useRef(null);var L=p.archivos||[];
  var agregarRef=React.useRef(null);agregarRef.current=function(fs){p.setArchivos((p.archivos||[]).concat(fs));};
  React.useEffect(function(){__pegaPila.push(agregarRef);return function(){var i=__pegaPila.indexOf(agregarRef);if(i>=0)__pegaPila.splice(i,1);};},[]);
  function pegarBoton(){if(!(navigator.clipboard&&navigator.clipboard.read)){alert('Usa Ctrl+V para pegar la imagen copiada.');return;}
    navigator.clipboard.read().then(function(its){var ps=[];its.forEach(function(it){var t=(it.types||[]).filter(function(x){return /^image\//.test(x)||/pdf/.test(x);})[0];if(t)ps.push(it.getType(t).then(function(b){var ext=(t.split('/')[1]||'png').replace('jpeg','jpg');return new File([b],'comprobante_pegado_'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+'.'+ext,{type:t});}));});
      if(!ps.length){alert('No hay una imagen copiada. Copia el comprobante y vuelve a intentar.');return;}Promise.all(ps).then(function(fs){agregarRef.current(fs);});},function(){alert('El navegador no dio permiso para leer lo copiado. Haz clic aquí y presiona Ctrl+V.');});}var P=(p.paquetes||[]).filter(function(x){return x&&x.codigo;});var _rf=useState(0),_rr=_rf[1];
  return h('div',{style:{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',marginTop:6}},
    h('input',{ref:ref,type:'file',multiple:true,accept:'image/*,application/pdf',style:{display:'none'},onChange:function(e){var f=[].slice.call(e.target.files||[]);p.setArchivos(L.concat(f));e.target.value='';}}),
    boton('Adjuntar comprobante',function(){ref.current&&ref.current.click();}),
    boton('Pegar imagen copiada',pegarBoton),
    L.length===0&&h('span',{style:{fontSize:12,color:K.dim,fontWeight:700}},(p.texto||'Foto o PDF')+' · o copia la imagen y presiona Ctrl+V'),
    L.map(function(f,i){return h('span',{key:i,style:{display:'inline-flex',alignItems:'center',gap:6,padding:'5px 6px 5px 10px',borderRadius:999,background:'rgba(232,199,102,.12)',border:'1px solid '+K.bdOro,fontSize:12,fontWeight:800,color:K.txt,maxWidth:260}},
      h('span',{style:{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},f.name),
      P.length>1&&h('select',{value:f.__cod||'',title:'Paquete al que corresponde este comprobante',onChange:function(e){f.__cod=e.target.value;_rr(function(n){return n+1;});},style:{fontSize:11.5,fontWeight:800,padding:'3px 5px',borderRadius:7,border:'1px solid '+(f.__cod?K.bdOro:'#ff7a7a'),background:'rgba(0,0,0,.35)',color:f.__cod?K.oro:'#ffb3b3',fontFamily:'inherit',maxWidth:200}},
        h('option',{value:''},'¿De qué paquete?'),h('option',{value:'*'},'Todos los paquetes'),P.map(function(x){return h('option',{key:x.codigo,value:x.codigo},x.codigo+(x.monto!=null?' · $'+Math.round(+x.monto).toLocaleString('es-CL'):''));})),
      h('button',{type:'button',onClick:function(){p.setArchivos(L.filter(function(_,j){return j!==i;}));},style:{border:'none',background:'rgba(255,255,255,.1)',color:K.txt,borderRadius:999,width:20,height:20,cursor:'pointer',fontWeight:900,lineHeight:1}},'×'));}));}
function ModalComprobantes(p){var m=p.m,a=m.a,liq=m.tipo==='liq';var toast=p.toast;
  var _c=useState(null),comp=_c[0],setComp=_c[1];var _f=useState([]),arch=_f[0],setArch=_f[1];var _b=useState(false),busy=_b[0],setBusy=_b[1];
  var _fe=useState(hoyCL()),fecha=_fe[0],setFecha=_fe[1];var _rf=useState(''),refe=_rf[0],setRefe=_rf[1];var _ok=useState(false),conf=_ok[0],setConf=_ok[1];
  function recargar(lista){urlsComprobantes(Object.assign({},a,{comprobantes:lista})).then(setComp).catch(function(){setComp([]);});}
  useEffect(function(){recargar(a.comprobantes||[]);},[]);
  async function subir(){if(!arch.length)return true;setBusy(true);try{var r=await subirComprobantes(m.tipo,a,arch);a.comprobantes=r||a.comprobantes;setArch([]);recargar(a.comprobantes);p.onCambio();return true;}catch(e){toast(e.message);return false;}finally{setBusy(false);}}
  async function quitar(c){if(!window.confirm('Quitar el comprobante "'+(c.nombre||'')+'" del acta?'))return;setBusy(true);
    var r=await db.rpc('comprobante_cobro',{p_tipo:TIPO_DB[m.tipo],p_id:a.id,p_accion:'quitar',p_item:{path:c.path}});
    if(r.error){setBusy(false);toast(r.error.message);return;}if(m.tipo==='ren'){try{await db.from('evidencias_cobro').delete().eq('tipo','rendicion').eq('path',c.path);}catch(_){}}await db.storage.from(BUCKET).remove([c.path]);a.comprobantes=r.data;recargar(r.data);setBusy(false);p.onCambio();}
  async function marcarPagada(){if(!conf){toast('Marca la casilla de confirmación');return;}if(faltaCap){toast('Falta el comprobante de la transferencia: adjúntalo para registrar el pago');return;}
    if(!(await subir()))return;setBusy(true);var r=await db.rpc('pagar_liquidacion_cobro',{p_id:a.id,p_fecha:fecha,p_ref:refe});setBusy(false);
    if(r.error){toast('No se pudo marcar: '+r.error.message);return;}toast(a.numero+' marcada como pagada');p.onCambio();p.onClose();}
  var pagando=liq&&m.pagar&&a.estado!=='pagada';
  // 01-01-2027: sin el comprobante de la transferencia no se registra el pago (también lo exige la base).
  var faltaCap=pagando&&+a.a_transferir>0&&!arch.length&&!(a.comprobantes||[]).length;
  return h('div',{onClick:function(e){if(e.target===e.currentTarget&&!busy)p.onClose();},style:{position:'fixed',inset:0,zIndex:9999,background:'rgba(10,11,7,.6)',display:'grid',placeItems:'center',padding:16}},
    h('div',{style:Object.assign({},K.caja,{width:'min(640px,100%)',maxHeight:'90vh',overflowY:'auto',padding:'20px 22px',boxSizing:'border-box'})},
      h('div',{style:{display:'flex',alignItems:'flex-start',gap:12,marginBottom:14}},
        h('div',{style:{flex:1}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,letterSpacing:1.3,lineHeight:1}},pagando?'Registrar el pago al cliente':'Comprobantes de pago'),
          h('div',{style:{fontSize:12.5,fontWeight:700,color:K.sub,marginTop:4}},a.numero+' · '+(liq?a.cliente:tit(a.mensajero))+' · '+money(liq?a.a_transferir:a.monto_recibido))),
        h('button',{type:'button',onClick:function(){if(!busy)p.onClose();},style:{border:'none',background:'rgba(255,255,255,.08)',color:K.txt,width:32,height:32,borderRadius:10,cursor:'pointer',fontSize:18,fontWeight:900}},'×')),
      // 24-11-2026: resumen claro de qué se está registrando, antes de pedir los datos.
      pagando&&h('div',{style:{padding:'14px 16px',borderRadius:14,background:'rgba(232,199,102,.08)',border:'1px solid '+K.bdOro,marginBottom:14}},
        h('div',{style:{fontSize:13.5,fontWeight:700,lineHeight:1.5}},'Vas a dejar registrado que TransPgso le ',h('b',null,'transfirió '+money(a.a_transferir)),' a ',h('b',null,a.cliente),' por lo cobrado a sus destinatarios.'),
        h('div',{style:{display:'flex',gap:16,flexWrap:'wrap',marginTop:10,fontSize:12.5,fontWeight:800,color:K.sub}},
          h('span',null,plural((a.codigos||[]).length,'envío')),h('span',null,'Cobrado '+money(a.total_cobrado)),+a.directo_cliente?h('span',{style:{color:K.verde}},'Ya recibió directo '+money(a.directo_cliente)):null,h('span',{style:{color:'#f7dd8c'}},'A transferir '+money(a.a_transferir)))),
      pagando&&h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:12,marginBottom:14}},
        h('label',{style:{display:'flex',flexDirection:'column',gap:6}},eti('Fecha de la transferencia'),h('input',{type:'date',value:fecha,onChange:function(e){setFecha(e.target.value);},style:Object.assign({},inp,{colorScheme:'dark'})})),
        h('label',{style:{display:'flex',flexDirection:'column',gap:6}},eti('N° de operación'),h('input',{value:refe,onChange:function(e){setRefe(e.target.value);},placeholder:'Ej: 004512339',style:inp}))),
      eti(pagando?'Comprobante de la transferencia (obligatorio)':'Adjuntar nuevos'),
      h(SelectorArchivos,{archivos:arch,setArchivos:setArch,paquetes:m.tipo==='ren'?(a.detalle||[]).map(function(x){return {codigo:x.codigo,monto:x.monto!=null?x.monto:x.cobro_monto};}):null,texto:'Foto o PDF del comprobante'}),
      h('div',{style:{marginTop:16}},eti('En el acta'+(comp&&comp.length?' ('+comp.length+')':'')),
        comp==null?h('div',{style:{color:K.sub,fontWeight:700,marginTop:8}},'Cargando…'):comp.length===0?h('div',{style:{color:K.dim,fontWeight:700,marginTop:8,fontSize:13}},'Aún no hay comprobantes en esta acta.'):
        h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(140px,1fr))',gap:10,marginTop:8}},comp.map(function(c){var img=/^image\//.test(c.tipo||'');
          return h('div',{key:c.path,style:{borderRadius:12,background:K.fila,border:'1px solid '+K.bd,overflow:'hidden'}},
            h('a',{href:c.url,target:'_blank',rel:'noopener',style:{display:'grid',placeItems:'center',height:110,overflow:'hidden',background:'rgba(0,0,0,.25)',color:K.oro,fontWeight:900,textDecoration:'none',fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1}},img?h('img',{src:c.url,alt:'',style:{width:'100%',height:110,objectFit:'cover'}}):'PDF'),
            h('div',{style:{padding:'7px 9px'}},h('div',{style:{fontSize:11.5,fontWeight:800,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},c.nombre||'Comprobante'),
              h('div',{style:{fontSize:10.5,color:K.dim,fontWeight:700}},c.subido_at?new Date(c.subido_at).toLocaleDateString('es-CL',{timeZone:'America/Santiago'}):''),
              esLuis()&&h('button',{type:'button',onClick:function(){quitar(c);},disabled:busy,style:{marginTop:5,border:'none',background:'none',color:K.rojo,fontWeight:800,fontSize:11.5,cursor:'pointer',padding:0,fontFamily:'inherit'}},'Quitar')));}))),
      h('div',{style:{display:'flex',justifyContent:'flex-end',gap:8,marginTop:18,flexWrap:'wrap'}},
        boton('Ver acta',function(){verActa(m.tipo,a);}),
        pagando?h('label',{style:{flex:'1 1 100%',display:'flex',gap:10,alignItems:'flex-start',padding:'10px 12px',borderRadius:12,background:K.fila,cursor:'pointer',fontSize:12.5,fontWeight:700,lineHeight:1.45}},h('input',{type:'checkbox',checked:conf,onChange:function(e){setConf(e.target.checked);},style:{marginTop:2,width:16,height:16}}),h('span',null,'Confirmo que la transferencia de '+money(a.a_transferir)+' a '+a.cliente+' ya se hizo el '+dmy(fecha)+'. ',h('span',{style:{color:K.sub}},esLuis()?'Podrás corregirlo después si hace falta.':'Después solo Luis podrá modificarlo.'))):null,
        pagando?boton(busy?'Guardando…':faltaCap?'Falta el comprobante':'Registrar pago de '+money(a.a_transferir),marcarPagada,'prim',busy||!conf||faltaCap):boton(busy?'Subiendo…':'Subir al acta',subir,'prim',busy||!arch.length))));}

// 23-11-2026: evidencia por paquete (cobro al destinatario o pago al cliente). Tabla evidencias_cobro + bucket comprobantes-cobro.
var TIPO_EV={cobro:['Evidencia de cobro','Lo que pagó el destinatario (transferencia, foto del efectivo)'],pago:['Evidencia de pago','Pago de TransPgso o del mensajero al cliente']};
var ETQ_EV={cobro:'Evidencia de cobro',pago:'Evidencia de pago',rendicion:'Comprobante de rendición'};
async function cargarEvidencias(cods){var o={};if(!cods||!cods.length)return o;
  for(var i=0;i<cods.length;i+=200){var r=await db.from('evidencias_cobro').select('*').in('codigo',cods.slice(i,i+200)).order('id');(r.data||[]).forEach(function(e){(o[e.codigo]=o[e.codigo]||[]).push(e);});}return o;}
async function firmarEvidencias(L){if(!L.length)return [];var r=await db.storage.from(BUCKET).createSignedUrls(L.map(function(x){return x.path;}),60*60*24*7);
  return L.map(function(x,i){return Object.assign({},x,{url:(r.data&&r.data[i]&&r.data[i].signedUrl)||''});});}
// 16-12-2026: notas internas por paquete (tabla notas_cobro). Nunca salen en la liquidación del cliente.
async function cargarNotas(cods){var o={};if(!cods||!cods.length)return o;
  for(var i=0;i<cods.length;i+=200){var r=await db.from('notas_cobro').select('*').in('codigo',cods.slice(i,i+200)).order('created_at',{ascending:false});(r.data||[]).forEach(function(e){(o[e.codigo]=o[e.codigo]||[]).push(e);});}return o;}
function botonEvi(codigo,n,abrir,nn){return h('button',{type:'button',title:'Evidencia y notas del paquete'+(nn?' ('+nn+' nota'+(nn>1?'s':'')+')':''),onClick:function(ev){ev.stopPropagation();abrir(codigo);},style:{padding:'5px 10px',borderRadius:8,border:'1px solid '+(n?'rgba(87,201,138,.6)':'rgba(255,255,255,.2)'),background:n?'rgba(87,201,138,.14)':'rgba(255,255,255,.05)',color:n?'#7fe0a8':'#f1ecda',fontWeight:900,fontSize:11.5,cursor:'pointer',fontFamily:'inherit',whiteSpace:'nowrap'}},n?'Evidencia ('+n+')':'Evidencia',nn?h('span',{style:{marginLeft:6,padding:'1px 6px',borderRadius:6,background:'rgba(232,199,102,.2)',color:'#f7dd8c',fontSize:10.5}},nn+' nota'+(nn>1?'s':'')):null);}
function ModalEvidencia(p){var toast=p.toast;var _t=useState(p.tipo||'cobro'),tipo=_t[0],setTipo=_t[1];var _f=useState([]),arch=_f[0],setArch=_f[1];var _b=useState(false),busy=_b[0],setBusy=_b[1];var _l=useState(null),lista=_l[0],setLista=_l[1];
  var _n=useState(null),notas=_n[0],setNotas=_n[1];var _tx=useState(''),txt=_tx[0],setTxt=_tx[1];
  function recargarNotas(){cargarNotas([p.codigo]).then(function(o){setNotas(o[p.codigo]||[]);}).catch(function(){setNotas([]);});}
  useEffect(recargarNotas,[]);
  var _rc=useState(null),rastro=_rc[0],setRastro=_rc[1];
  useEffect(function(){Promise.all([db.from('rendiciones_cobro').select('numero,fecha,mensajero,forma_recibo,monto_recibido,total_esperado').contains('codigos',[p.codigo]).order('id'),
    db.from('liquidaciones_cobro').select('numero,fecha,cliente,estado,pagada_fecha,desde,hasta').contains('codigos',[p.codigo]).order('id')]).then(function(rs){setRastro({ren:rs[0].data||[],liq:rs[1].data||[]});}).catch(function(){setRastro({ren:[],liq:[]});});},[]);
  function fdm(s){return s?String(s).slice(8,10)+'-'+String(s).slice(5,7):'';}
  var yo=String((A.perfil&&A.perfil.nombre)||'').trim().toUpperCase();
  async function guardarNota(){var t=txt.trim();if(!t)return;setBusy(true);var r=await db.from('notas_cobro').insert({codigo:p.codigo,texto:t.slice(0,2000)});setBusy(false);
    if(r.error){toast('No se pudo guardar la nota: '+r.error.message);return;}setTxt('');toast('Nota guardada');recargarNotas();if(p.onCambio)p.onCambio();}
  async function borrarNota(n){if(!window.confirm('Borrar esta nota?'))return;setBusy(true);var d=await db.from('notas_cobro').delete().eq('id',n.id).select('id');setBusy(false);
    if(d.error||!(d.data||[]).length){toast('No se pudo borrar la nota'+(d.error?': '+d.error.message:''));return;}recargarNotas();if(p.onCambio)p.onCambio();}
  function recargar(){cargarEvidencias([p.codigo]).then(function(o){return firmarEvidencias(o[p.codigo]||[]);}).then(setLista).catch(function(){setLista([]);});}
  useEffect(recargar,[]);
  async function subir(){if(!arch.length)return;setBusy(true);try{for(var i=0;i<arch.length;i++){var f=arch[i];var ext=(f.name.split('.').pop()||'bin').toLowerCase().replace(/[^a-z0-9]/g,'');
      var path='envio/'+p.codigo.replace(/[^A-Za-z0-9_-]/g,'')+'/'+tipo+'_'+Date.now()+'_'+i+'.'+ext;
      var up=await db.storage.from(BUCKET).upload(path,f,{contentType:f.type||'application/octet-stream',upsert:false});if(up.error)throw new Error('No se pudo subir '+f.name+': '+up.error.message);
      var ins=await db.from('evidencias_cobro').insert({codigo:p.codigo,tipo:tipo,path:path,nombre:f.name,mime:f.type,size:f.size});if(ins.error)throw new Error(ins.error.message);}
    setArch([]);toast('Evidencia guardada');recargar();p.onCambio();}catch(e){toast(e.message);}finally{setBusy(false);}}
  async function quitar(c){if(!window.confirm('Quitar la evidencia "'+(c.nombre||'')+'"?'))return;setBusy(true);var d=await db.from('evidencias_cobro').delete().eq('id',c.id);if(d.error){setBusy(false);toast(d.error.message);return;}
    if(c.tipo!=='rendicion')await db.storage.from(BUCKET).remove([c.path]);setBusy(false);recargar();p.onCambio();}
  return h('div',{onClick:function(e){if(e.target===e.currentTarget&&!busy)p.onClose();},style:{position:'fixed',inset:0,zIndex:9999,background:'rgba(10,11,7,.6)',display:'grid',placeItems:'center',padding:16}},
    h('div',{style:Object.assign({},K.caja,{width:'min(640px,100%)',maxHeight:'90vh',overflowY:'auto',padding:'20px 22px',boxSizing:'border-box'})},
      h('div',{style:{display:'flex',alignItems:'flex-start',gap:12,marginBottom:14}},
        h('div',{style:{flex:1}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,letterSpacing:1.3,lineHeight:1}},'Evidencia del paquete'),
          h('div',{style:{fontSize:12.5,fontWeight:700,color:K.sub,marginTop:4,fontFamily:'JetBrains Mono, monospace'}},p.codigo+(p.info?' · '+p.info:''))),
        h('button',{type:'button',onClick:function(){if(!busy)p.onClose();},style:{border:'none',background:'rgba(255,255,255,.08)',color:K.txt,width:32,height:32,borderRadius:10,cursor:'pointer',fontSize:18,fontWeight:900}},'×')),
      rastro&&h('div',{style:{marginBottom:14,padding:'10px 12px',borderRadius:12,background:'rgba(0,0,0,.22)',border:'1px solid '+K.bd}},eti('Estado del cobro'),
        rastro.ren.length===0?h('div',{style:{fontSize:12.5,fontWeight:700,color:K.ambar,marginTop:6}},'El mensajero aún no lo rinde.'):
        rastro.ren.map(function(r){var desc=/descuento/i.test(r.forma_recibo||'');var l=lunes(String(r.fecha||'').slice(0,10));
          return h('div',{key:r.numero,style:{marginTop:6,fontSize:12.5,fontWeight:700,lineHeight:1.5}},
            h('span',{style:{fontFamily:'JetBrains Mono, monospace',color:K.oro}},r.numero),' · rendido el '+fdm(r.fecha)+' por '+tit(r.mensajero)+' · ',
            h('b',{style:{color:desc?'#f7dd8c':K.txt}},r.forma_recibo||'Sin forma'),
            desc&&h('div',{style:{marginTop:4,padding:'6px 10px',borderRadius:8,background:'rgba(232,199,102,.14)',color:'#f7dd8c',fontWeight:800}},'Descuento en su pago: '+money(r.monto_recibido)+((/semana del (\S+) al (\S+)/.exec(r.nota||''))?' descontado en su pago de la semana del '+RegExp.$1.slice(0,5)+' al '+RegExp.$2.slice(0,5)+'.':', se descuenta desde Archivo de Pago.')));}),
        rastro.liq.map(function(q){return h('div',{key:q.numero,style:{marginTop:6,fontSize:12.5,fontWeight:700}},h('span',{style:{fontFamily:'JetBrains Mono, monospace',color:K.oro}},q.numero),' · liquidado a '+q.cliente+' ('+fdm(q.desde)+' al '+fdm(q.hasta)+') · ',
          h('b',{style:{color:q.estado==='pagada'?K.verde:K.ambar}},q.estado==='pagada'?'Pagado al cliente '+fdm(q.pagada_fecha):'Pendiente de pago al cliente'));})),
      eti('¿Qué vas a adjuntar?'),
      h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,margin:'8px 0 12px'}},Object.keys(TIPO_EV).map(function(k){var on=tipo===k;
        return h('button',{key:k,type:'button',onClick:function(){setTipo(k);},style:{textAlign:'left',padding:'10px 12px',borderRadius:12,cursor:'pointer',fontFamily:'inherit',border:'1px solid '+(on?'#e8c766':'rgba(255,255,255,.14)'),background:on?'rgba(232,199,102,.16)':'rgba(0,0,0,.2)',color:K.txt}},
          h('div',{style:{fontWeight:900,fontSize:13,color:on?'#f7dd8c':K.txt}},TIPO_EV[k][0]),h('div',{style:{fontSize:11.5,fontWeight:700,color:K.sub,marginTop:2}},TIPO_EV[k][1]));})),
      h(SelectorArchivos,{archivos:arch,setArchivos:setArch,texto:'Foto o PDF'}),
      h('div',{style:{fontSize:11.5,fontWeight:700,color:K.sub,marginTop:8}},'En la liquidación que se envía al cliente solo sale la Evidencia de pago. La de cobro y el comprobante de rendición del mensajero son internos.'),
      h('div',{style:{marginTop:16}},eti('Adjuntas'+(lista&&lista.length?' ('+lista.length+')':'')),
        lista==null?h('div',{style:{color:K.sub,fontWeight:700,marginTop:8}},'Cargando…'):lista.length===0?h('div',{style:{color:K.dim,fontWeight:700,marginTop:8,fontSize:13}},'Este paquete aún no tiene evidencia.'):
        h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(140px,1fr))',gap:10,marginTop:8}},lista.map(function(c){var img=/^image\//.test(c.mime||'');
          return h('div',{key:c.id,style:{borderRadius:12,background:K.fila,border:'1px solid '+K.bd,overflow:'hidden'}},
            h('a',{href:c.url,target:'_blank',rel:'noopener',style:{display:'grid',placeItems:'center',height:110,overflow:'hidden',background:'rgba(0,0,0,.25)',color:K.oro,fontWeight:900,textDecoration:'none',fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1}},img?h('img',{src:c.url,alt:'',style:{display:'block',width:'100%',height:110,objectFit:'cover',objectPosition:'top'}}):'PDF'),
            h('div',{style:{padding:'7px 9px'}},h('div',{style:{fontSize:11,fontWeight:900,color:c.tipo==='pago'?'#7fe0a8':c.tipo==='rendicion'?'#8fc1ff':K.oro}},ETQ_EV[c.tipo]||c.tipo),
              h('div',{style:{fontSize:11.5,fontWeight:800,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},c.nombre||'Archivo'),
              h('div',{style:{fontSize:10.5,color:K.dim,fontWeight:700}},new Date(c.created_at).toLocaleDateString('es-CL',{timeZone:'America/Santiago'})+(c.subido_por?' · '+tit(c.subido_por):'')),
              esLuis()&&h('button',{type:'button',onClick:function(){quitar(c);},disabled:busy,style:{marginTop:5,border:'none',background:'none',color:K.rojo,fontWeight:800,fontSize:11.5,cursor:'pointer',padding:0,fontFamily:'inherit'}},'Quitar')));}))),
      h('div',{style:{marginTop:18,paddingTop:14,borderTop:'1px solid '+K.bd}},eti('Notas internas'+(notas&&notas.length?' ('+notas.length+')':'')),
        h('div',{style:{fontSize:11.5,fontWeight:700,color:K.sub,marginTop:4}},'Quedan guardadas con fecha y quién las escribió. No salen en la liquidación del cliente.'),
        h('textarea',{value:txt,maxLength:2000,rows:3,placeholder:'Ej: El destinatario pagará el viernes por transferencia, avisó por WhatsApp.',onChange:function(e){setTxt(e.target.value);},
          onKeyDown:function(e){if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();guardarNota();}},
          style:{marginTop:8,width:'100%',boxSizing:'border-box',padding:'10px 12px',borderRadius:10,border:'1px solid rgba(200,168,75,.4)',background:'rgba(0,0,0,.25)',color:K.txt,fontSize:13.5,fontWeight:600,fontFamily:'inherit',outline:'none',resize:'vertical',minHeight:70}}),
        h('div',{style:{display:'flex',justifyContent:'flex-end',marginTop:6}},boton(busy?'Guardando…':'Agregar nota',guardarNota,'prim',busy||!txt.trim())),
        notas==null?h('div',{style:{color:K.sub,fontWeight:700,marginTop:8}},'Cargando…'):notas.length===0?h('div',{style:{color:K.dim,fontWeight:700,marginTop:8,fontSize:13}},'Sin notas todavía.'):
        h('div',{style:{display:'flex',flexDirection:'column',gap:8,marginTop:10}},notas.map(function(n){var mia=String(n.autor||'').trim().toUpperCase()===yo;
          return h('div',{key:n.id,style:{padding:'9px 12px',borderRadius:10,background:K.fila,border:'1px solid '+K.bd,borderLeft:'3px solid #e8c766'}},
            h('div',{style:{fontSize:13.5,fontWeight:600,lineHeight:1.45,whiteSpace:'pre-wrap',wordBreak:'break-word'}},n.texto),
            h('div',{style:{display:'flex',alignItems:'center',gap:10,marginTop:5,fontSize:10.5,fontWeight:800,color:K.dim}},
              h('span',null,new Date(n.created_at).toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})+(n.autor?' · '+tit(n.autor):'')),
              (mia||esLuis())&&h('button',{type:'button',onClick:function(){borrarNota(n);},disabled:busy,style:{marginLeft:'auto',border:'none',background:'none',color:K.rojo,fontWeight:800,fontSize:11,cursor:'pointer',padding:0,fontFamily:'inherit'}},'Borrar')));}))),
      h('div',{style:{display:'flex',justifyContent:'flex-end',gap:8,marginTop:18}},boton('Cerrar',p.onClose),boton(busy?'Subiendo…':'Guardar evidencia',subir,'prim',busy||!arch.length))));}
// 06-12-2026: Conciliación de Por cobrar contra la cartola del banco (solo Luis y rol Administración).
// Cruza lo que el sistema dice que se movió por la cuenta (pagos a clientes de las liquidaciones, rendiciones
// por transferencia a TransPgso y destinatarios que transfirieron directo) con los movimientos de la cartola.
// La cartola se guarda en movimientos_banco (la misma de Conciliación Bancaria) sin duplicar movimientos.
var CC_CUENTA='0-000-9784496-8';
function ccPuede(){var p=A.perfil||{};return !!(p.esSuperAdmin||p.rol==='administracion'||p.esAdministracion);}
function ccNorm(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/,/g,' ').replace(/\s+/g,' ').trim().toUpperCase();}
function ccPad(n){return (n<10?'0':'')+n;}
function ccIso(d){return d.getFullYear()+'-'+ccPad(d.getMonth()+1)+'-'+ccPad(d.getDate());}
function ccSum(s,n){var d=new Date(String(s).slice(0,10)+'T12:00:00');d.setDate(d.getDate()+n);return ccIso(d);}
function ccDias(a,b){return Math.round((new Date(String(b).slice(0,10)+'T12:00:00')-new Date(String(a).slice(0,10)+'T12:00:00'))/86400000);}
function ccNum(v){if(typeof v==='number')return v;var s=String(v==null?'':v).trim();if(!s)return NaN;var neg=/^-|\(.*\)$/.test(s);s=s.replace(/[^\d,.-]/g,'');if(/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
  if(s.indexOf(',')>=0&&s.lastIndexOf(',')>s.lastIndexOf('.'))s=s.replace(/\./g,'').replace(',','.');else s=s.replace(/,/g,'');var n=parseFloat(s.replace(/-/g,''));return isNaN(n)?NaN:(neg?-n:n);}
function ccFecha(v){if(v instanceof Date)return ccIso(v);if(typeof v==='number'){var d=new Date(Math.round((v-25569)*86400000));return d.getUTCFullYear()+'-'+ccPad(d.getUTCMonth()+1)+'-'+ccPad(d.getUTCDate());}
  var s=String(v||'').trim();var m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);if(m){var y=+m[3];if(y<100)y+=2000;return y+'-'+ccPad(+m[2])+'-'+ccPad(+m[1]);}m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[0]:null;}
// 17-12-2026: lee varios formatos de Excel del banco (cartola histórica, últimos movimientos, cargos/abonos,
// débitos/créditos, giros/depósitos). El archivo "Saldo de Cuentas Corrientes" no trae movimientos: se avisa claro.
function ccLeerCartola(wb){var mejor=null,esSaldo=false;
  var esF=function(c){return c==='FECHA'||/^FECHA (CONTABLE|OPERACION|MOVIMIENTO|TRANSACCION)/.test(c)||c==='FECHA MOV'||c==='FEC';},
      esD=function(c){return /^(DESCRIP|DETALLE|GLOSA|CONCEPTO|TRANSACCION|MOVIMIENTO$|DESCRIPCION MOVIMIENTO)/.test(c);},
      esM=function(c){return c==='MONTO'||/^MONTO( \(\$\)| \$|$)/.test(c)||c==='IMPORTE';},
      esC=function(c){return (/^(CARGOS?|GIROS?|DEBITOS?|EGRESOS?)( \(\$\)| \$)?$/.test(c))||(c.indexOf('CARGO')===0&&c.indexOf('ABONO')<0);},
      esA=function(c){return (/^(ABONOS?|DEPOSITOS?|CREDITOS?|INGRESOS?)( \(\$\)| \$)?$/.test(c))||(c.indexOf('ABONO')===0&&c.indexOf('CARGO')<0);};
  wb.SheetNames.forEach(function(sn){if(mejor)return;var rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:true,defval:null});
    if(rows.slice(0,6).some(function(r){return (r||[]).some(function(c){return /SALDO DE CUENTAS CORRIENTES/.test(ccNorm(c));});}))esSaldo=true;
    for(var i=0;i<Math.min(rows.length,80);i++){var r=(rows[i]||[]).map(ccNorm);var iD=r.findIndex(esD),iF=r.findIndex(esF);if(iD<0||iF<0)continue;
      var iC=r.findIndex(esC),iA=r.findIndex(esA);if(iC>=0&&iA>=0){mejor={rows:rows,hi:i,cab:r,dos:{c:iC,a:iA},iD:iD,iF:iF};break;}
      var iM=r.findIndex(esM);if(iM>=0){mejor={rows:rows,hi:i,cab:r,iD:iD,iF:iF,iM:iM};break;}}});
  if(!mejor){if(esSaldo)throw new Error('Ese archivo es el "Saldo de Cuentas Corrientes": trae solo el saldo, no los movimientos. En el banco descarga la Cartola o "Últimos movimientos" en Excel.');
    throw new Error('No encontré las columnas de fecha, descripción y monto (o cargos y abonos) en el archivo.');}
  var c=mejor.cab,col=function(f){return c.findIndex(f);};
  var iM=mejor.iM!=null?mejor.iM:-1,iD=mejor.iD,iF=mejor.iF,iS=col(function(x){return x==='SALDO'||x.indexOf('SALDO')===0;}),
      iDoc=col(function(x){return x.indexOf('DOCUMENTO')>=0||x==='N DOC'||x==='NRO DOC';}),iSuc=col(function(x){return x.indexOf('SUCURSAL')>=0||x==='OFICINA';}),iCA=col(function(x){return x.indexOf('CARGO')>=0&&x.indexOf('ABONO')>=0||x==='C/A'||x==='TIPO'||x==='D/C';}),iMov=col(function(x){return x.indexOf('MOVIMIENTO')>=0&&x.indexOf('DESCRIP')<0&&x!==c[iD];});
  var movs=[];
  for(var k=mejor.hi+1;k<mejor.rows.length;k++){var r=mejor.rows[k]||[];var t0=ccNorm(r[0]);if(/^(RESUMEN|SALDOS DIARIOS|TOTAL)/.test(t0))break;var f=ccFecha(r[iF]);var desc=String(r[iD]==null?'':r[iD]).replace(/\s+/g,' ').trim();if(!f||!desc)continue;var m,tipo;
    if(mejor.dos){var vc=ccNum(r[mejor.dos.c]),va=ccNum(r[mejor.dos.a]);if(!isNaN(va)&&va){m=va;tipo='abono';}else if(!isNaN(vc)&&vc){m=vc;tipo='cargo';}else continue;}
    else{m=ccNum(r[iM]);if(isNaN(m))continue;var ca=ccNorm(iCA>=0?r[iCA]:'');tipo=ca.indexOf('ABONO')===0||ca==='A'||ca==='CREDITO'?'abono':(ca.indexOf('CARGO')===0||ca==='D'||ca==='DEBITO'?'cargo':(m<0?'cargo':'abono'));}
    movs.push({fecha:f,monto:Math.abs(m),tipo:tipo,descripcion:desc,n_documento:iDoc>=0&&r[iDoc]!=null?String(r[iDoc]).trim():null,sucursal:iSuc>=0&&r[iSuc]!=null?String(r[iSuc]).trim():null,
      n_movimiento:iMov>=0&&r[iMov]!=null?String(r[iMov]).trim():null,saldo:iS>=0?ccNum(r[iS]):null});}
  if(!movs.length)throw new Error('El archivo no tiene movimientos.');return movs;}
// 01-01-2027: busca cada transferencia de rendición en la cartola, por pasadas sobre TODAS (antes iba una por una y un cobro sin
// transferencia, como PGSO000001900, se quedaba con dos abonos de otros mensajeros que sumaban lo mismo):
// 1) monto exacto; 2) dos a cuatro abonos de la MISMA persona (RUT del banco) que sumen el total; 3) abono redondeado hacia arriba (hasta $20).
function emparejarTransf(its,banco,manual,hasta){var res={},usados={};var L=its.slice().sort(function(a,b){return a.fecha<b.fecha?-1:a.fecha>b.fecha?1:0;});
  function dd(b,it){return (new Date(b.fecha)-new Date(it.fecha))/864e5;}
  function libres(it){return banco.filter(function(b){if(usados[b.id]||!(+b.monto>0))return false;var d=dd(b,it);return d>=-3&&d<=7;});}
  function cerca(C,it){return C.sort(function(a,b){return Math.abs(dd(a,it))-Math.abs(dd(b,it))||(+a.monto)-(+b.monto);})[0];}
  L.forEach(function(it){var m=manual[it.ref];if(!m)return;if(m.mov_id)usados[m.mov_id]=1;(m.mov_ids||[]).forEach(function(i){usados[i]=1;});if(m.verificado||m.mov_id||(m.mov_ids||[]).length)res[it.ref]={st:'ok',forma:'Transferencia'};});
  L.forEach(function(it){if(!res[it.ref]&&!(it.monto>0))res[it.ref]={st:'ok',forma:'Transferencia'};});
  L.forEach(function(it){if(res[it.ref])return;var b=cerca(libres(it).filter(function(b){return Math.abs(+b.monto-it.monto)<=1;}),it);if(b){usados[b.id]=1;res[it.ref]={st:'ok',forma:'Transferencia'};}});
  L.forEach(function(it){if(res[it.ref]||it.ref.indexOf('ren:')!==0)return;var P={};libres(it).forEach(function(b){if(+b.monto>it.monto+1)return;var k=(String(b.descripcion||'').trim().match(/^0*(\d{6,9}[\dK])\b/i)||[])[1];if(k)(P[k]=P[k]||[]).push(b);});
    var combo=null;Object.keys(P).forEach(function(k){var C=P[k].slice(0,20);if(combo||C.length<2)return;(function busca(ini,acc,suma){if(combo)return;if(acc.length>=2&&Math.abs(suma-it.monto)<=1){combo=acc.slice();return;}if(acc.length>=4)return;
      for(var j=ini;j<C.length&&!combo;j++){var ns=suma+(+C[j].monto);if(ns>it.monto+1)continue;acc.push(C[j]);busca(j+1,acc,ns);acc.pop();}})(0,[],0);});
    if(combo){combo.forEach(function(b){usados[b.id]=1;});res[it.ref]={st:'ok',forma:'Transferencia ('+combo.length+' movimientos)'};}});
  L.forEach(function(it){if(res[it.ref])return;var b=cerca(libres(it).filter(function(b){var x=+b.monto-it.monto;return x>1&&x<=20;}),it);if(b){usados[b.id]=1;res[it.ref]={st:'ok',forma:'Transferencia redondeada'};}});
  L.forEach(function(it){if(res[it.ref])return;var lim=new Date(new Date(it.fecha+'T12:00:00').getTime()+3*864e5).toISOString().slice(0,10);res[it.ref]={st:(!hasta||hasta<lim)?'falta':'no',forma:'Transferencia'};});
  return res;}
// Rendición pagada parte en transferencia y parte en efectivo: Yohana lo deja en la nota ("RECIBI 11990 EN TRANSFERENCIA Y 1000 EFECTIVO").
// En la cartola se busca solo lo transferido, si con el efectivo de la misma nota se completa lo rendido.
function montoTransferido(r){var t=+r.monto_recibido||0,n=String(r.nota||'').toUpperCase();var a=n.match(/(\d[\d.]*)\s*(?:PESOS\s*)?(?:EN|POR)?\s*TRANSF/),b=n.match(/(\d[\d.]*)\s*(?:PESOS\s*)?(?:EN)?\s*E?FECTIVO/);if(!a||!b)return t;
  var x=+a[1].replace(/\./g,''),y=+b[1].replace(/\./g,'');return x>0&&y>0&&x<t&&x+y>=t-1&&x+y<=t+50?x:t;}
// 01-01-2027: Santander entrega el mismo movimiento distinto según el archivo (provisoria: nombre completo y documento en 0;
// histórica: nombre cortado a 33 letras y con número). La huella no los reconocía y se repetía el período ya cargado.
// Aquí se descartan los que ya están: misma fecha, monto, tipo y mismas 30 primeras letras (respetando cuántos hay de cada uno).
async function cartolaSoloNuevos(db,filas){if(!filas.length)return filas;var K=function(m){return [m.fecha,Math.round(m.monto),m.tipo,String(m.descripcion||'').toUpperCase().replace(/\s+/g,' ').trim().slice(0,30)].join('|');};
  var fs=filas.map(function(m){return m.fecha;}).sort(),ya={},de=0;
  for(;;){var r=await db.from('movimientos_banco').select('id,fecha,monto,tipo,descripcion').eq('cuenta',filas[0].cuenta).gte('fecha',fs[0]).lte('fecha',fs[fs.length-1]).order('id').range(de,de+999);if(r.error)throw r.error;(r.data||[]).forEach(function(m){var k=K(m);ya[k]=(ya[k]||0)+1;});if((r.data||[]).length<1000)break;de+=1000;}
  return filas.filter(function(m){var k=K(m);if(ya[k]>0){ya[k]--;return false;}return true;});}
function ccHuellas(movs){var v={};return movs.map(function(m){var b=[m.fecha,Math.round(m.monto),m.tipo,ccNorm(m.descripcion),m.n_documento||''].join('|');v[b]=(v[b]||0)+1;return b+'#'+v[b];});}
var CC_RUIDO={SPA:1,LTDA:1,EIRL:1,LIMITADA:1,COMERCIAL:1,COMERCIALIZADORA:1,SOCIEDAD:1,DE:1,LA:1,EL:1,LOS:1,LAS:1,Y:1,TRANSFERENCIA:1,TRANSF:1,TRASPASO:1,A:1,DESDE:1,PARA:1,CTA:1,CUENTA:1};
function ccTokens(s){return ccNorm(s).split(/[^A-Z0-9]+/).filter(function(t){return t.length>=3&&!CC_RUIDO[t];});}
function ccParecido(nombre,desc){var a=ccTokens(nombre),dt=ccTokens(desc);var n=0;a.forEach(function(t){if(dt.some(function(x){return x===t||(x.length>=4&&t.indexOf(x)===0)||(t.length>=4&&x.indexOf(t)===0);}))n++;});return n;}
// Nombres con que aparece cada cliente o mensajero en el banco (directorio cuentas_contraparte, el mismo de Conciliación Bancaria).
function ccAlias(dir,quien){var q=ccNorm(quien);return (dir||[]).filter(function(c){return ccNorm(c.vinculo)===q;});}
function ccEsDe(dir,quien,desc){var d=ccNorm(desc);var A2=ccAlias(dir,quien);for(var i=0;i<A2.length;i++){var c=A2[i];if(c.rut&&d.indexOf(ccNorm(c.rut))>=0)return 3;var pt=ccNorm(c.patron);if(pt&&(d.indexOf(pt)>=0||ccParecido(c.patron,desc)>=Math.min(2,ccTokens(c.patron).length)))return 3;}return ccParecido(quien,desc)?1:0;}
function ccEfectivo(a){return /EFECTIVO|EN MANO|CASH/i.test(String(a.pagada_ref||''));}
function ccMeses(){var out=[],d=new Date(hoyCL()+'T12:00:00');d.setDate(1);for(var i=0;i<6;i++){out.push(ccIso(d).slice(0,7));d.setMonth(d.getMonth()-1);}return out;}
var CC_MES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

function NombresBanco(p){var toast=p.toast;var _c=useState(p.clientes[0]||''),cli=_c[0],setCli=_c[1];var _n=useState(''),nom=_n[0],setNom=_n[1];var _r=useState(''),rut=_r[0],setRut=_r[1];var _b=useState(false),busy=_b[0],setBusy=_b[1];
  var al=ccAlias(p.dir,cli);
  async function agregar(){var nm=nom.trim(),rt=rut.replace(/[^0-9kK]/g,'').toUpperCase();if(!cli||(!nm&&!rt)){toast('Escribe el nombre como sale en la cartola o el RUT');return;}
    if(rt)rt=('0000000000'+rt).slice(-10);setBusy(true);var r=await db.from('cuentas_contraparte').insert({patron:nm||rt,modo:'contiene',rut:rt||null,tipo:'cliente',vinculo:cli,concepto:'Pago cliente (Por cobrar)',activo:true});setBusy(false);
    if(r.error){toast(r.error.message);return;}setNom('');setRut('');toast('Guardado');p.onCambio();}
  async function quitar(c){setBusy(true);var r=await db.from('cuentas_contraparte').update({activo:false}).eq('id',c.id);setBusy(false);if(r.error){toast(r.error.message);return;}p.onCambio();}
  var inp={padding:'8px 10px',borderRadius:10,border:'1px solid rgba(232,199,102,.4)',background:'rgba(0,0,0,.25)',color:K.txt,fontFamily:'inherit',fontWeight:700,fontSize:13};
  return h('div',{style:{marginTop:10,padding:'12px 14px',borderRadius:14,background:'rgba(0,0,0,.22)',border:'1px solid '+K.bdOro}},
    h('div',{style:{fontSize:12,fontWeight:700,color:K.sub,marginBottom:8}},'Cómo aparece cada cliente en la cartola. El RUT es lo más seguro: la cartola lo trae al inicio de la descripción. Se comparte con Conciliación Bancaria.'),
    h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}},
      h('select',{value:cli,onChange:function(e){setCli(e.target.value);},style:Object.assign({},inp,{colorScheme:'dark'})},p.clientes.map(function(c){return h('option',{key:c,value:c},c);})),
      h('input',{value:nom,onChange:function(e){setNom(e.target.value.toUpperCase());},placeholder:'Nombre en el banco (ej: ZHONGPING TU)',style:Object.assign({},inp,{flex:'1 1 200px'})}),
      h('input',{value:rut,onChange:function(e){setRut(e.target.value);},placeholder:'RUT (opcional)',style:Object.assign({},inp,{width:150})}),
      boton(busy?'Guardando…':'Agregar',agregar,'prim',busy)),
    h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:10}},al.length===0?h('span',{style:{fontSize:12,color:K.ambar,fontWeight:800}},'Este cliente aún no tiene nombre en el banco.'):
      al.map(function(c){return h('span',{key:c.id,style:{display:'inline-flex',gap:8,alignItems:'center',padding:'5px 10px',borderRadius:999,background:K.fila,border:'1px solid '+K.bd,fontSize:12,fontWeight:800}},
        tit(c.patron)+(c.rut?' · '+c.rut:''),h('button',{type:'button',disabled:busy,onClick:function(){quitar(c);},style:{border:'none',background:'none',color:K.rojo,cursor:'pointer',fontWeight:900,fontFamily:'inherit',padding:0}},'Quitar'));})));}

function ConciliarCobros(p){var toast=p.toast;var rens=p.rens||[],liqs=p.liqs||[];
  var _m=useState(hoyCL().slice(0,7)),mes=_m[0],setMes=_m[1];var _mv=useState(null),movs=_mv[0],setMovs=_mv[1];var _e=useState([]),envs=_e[0],setEnvs=_e[1];
  var _man=useState({}),man=_man[0],setMan=_man[1];var _ev=useState({}),evid=_ev[0],setEvid=_ev[1];var _b=useState(false),busy=_b[0],setBusy=_b[1];
  var _pv=useState(null),prev=_pv[0],setPrev=_pv[1];var _dir=useState([]),dir=_dir[0],setDir=_dir[1];var _na=useState(false),verNombres=_na[0],setVerNombres=_na[1];var _ac=useState(''),abCli=_ac[0],setAbCli=_ac[1];var _al2=useState(''),abLiq=_al2[0],setAbLiq=_al2[1];var _el=useState(null),eligiendo=_el[0],setEligiendo=_el[1];var _sm2=useState([]),selM=_sm2[0],setSelM=_sm2[1];var _f=useState('todos'),fil=_f[0],setFil=_f[1];
  var ini=mes+'-01',fin=ccSum(ccSum(mes+'-28',4).slice(0,7)+'-01',-1);
  function cargar(){setMovs(null);
    db.from('movimientos_banco').select('id,fecha,monto,tipo,descripcion,n_documento').gte('fecha',ccSum(ini,-5)).lte('fecha',ccSum(fin,10)).order('fecha').limit(5000).then(function(r){if(r.error){toast('Cartola: '+r.error.message);setMovs([]);return;}setMovs(r.data||[]);});
    db.from('envios').select('codigo,cliente,destinatario,mensajero,cobro_monto,monto,cobro_at,cobro_forma').eq('cobro_destino','transpgso').gte('cobro_at',ini+'T03:00:00Z').lte('cobro_at',ccSum(fin,1)+'T03:00:00Z').limit(1000).then(function(r){setEnvs(r.data||[]);});
    db.from('cuentas_contraparte').select('id,patron,modo,rut,tipo,vinculo,concepto').eq('activo',true).then(function(r){setDir(r.data||[]);});
    db.from('conciliacion_por_cobrar').select('*').then(function(r){var o={};(r.data||[]).forEach(function(x){o[x.ref]=x;});setMan(o);});}
  useEffect(cargar,[mes]);
  // lo que el sistema dice que pasó por la cuenta en el mes
  var items=useMemo(function(){var L=[];
    liqs.forEach(function(a){if(a.estado!=='pagada'||!(+a.a_transferir>0))return;var f=String(a.pagada_fecha||a.fecha||'').slice(0,10);if(f<ini||f>fin)return;
      L.push({efectivo:ccEfectivo(a),ref:'liq:'+a.id,tipo:'cargo',clase:'Pago a cliente',fecha:f,monto:+a.a_transferir||0,quien:a.cliente,det:a.numero+(a.pagada_ref?' · Op. '+a.pagada_ref:''),acta:a,codigos:a.codigos||[]});});
    rens.forEach(function(r){if(!/TRANSPGSO/i.test(r.forma_recibo||''))return;var f=String(r.fecha||r.created_at||'').slice(0,10);if(f<ini||f>fin)return;
      L.push({ref:'ren:'+r.id,tipo:'abono',clase:'Rendición por transferencia',fecha:f,monto:+r.monto_recibido||0,quien:r.mensajero,det:r.numero,acta:r,codigos:[]});});
    envs.forEach(function(e){var f=new Date(e.cobro_at).toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
      L.push({ref:'env:'+e.codigo,tipo:'abono',clase:'Destinatario transfirió a TransPgso',fecha:f,monto:+(e.cobro_monto||e.monto)||0,quien:e.destinatario||e.cliente,quien2:e.mensajero,det:e.codigo+' · '+(e.cliente||''),codigos:[e.codigo],soloCobro:true});});
    return L.sort(function(a,b){return a.fecha<b.fecha?-1:a.fecha>b.fecha?1:0;});},[liqs,rens,envs,mes]);
  // cruce: primero lo elegido a mano, después automático por monto exacto, fecha cercana y nombre
  var cruce=useMemo(function(){var res={},usados={};if(!movs)return res;var byId={};movs.forEach(function(m){byId[m.id]=m;});
    function win(it,m){var dd=ccDias(it.fecha,m.fecha);return it.tipo==='cargo'?(dd>=-12&&dd<=7):(dd>=-3&&dd<=7);}
    items.forEach(function(it){var x=man[it.ref];if(!x)return;if(x.verificado){res[it.ref]={estado:'ver',manual:true,nota:x.nota,por:x.por,at:x.created_at};return;}if(x.sin_movimiento){res[it.ref]={estado:'sin',manual:true,nota:x.nota};return;}var ids=(x.mov_ids&&x.mov_ids.length)?x.mov_ids:(x.mov_id?[x.mov_id]:[]);var ms2=ids.map(function(i){return byId[i];}).filter(Boolean);if(ms2.length){ms2.forEach(function(m){usados[m.id]=(usados[m.id]||[]).concat(it.ref);});var sm=ms2.reduce(function(a,m){return a+(+m.monto);},0);res[it.ref]={estado:Math.abs(sm-it.monto)<=1?'ok':'dif',mov:ms2[0],movs:ms2.length>1?ms2:null,manual:true};}});
    items.forEach(function(it){if(!res[it.ref]&&it.efectivo)res[it.ref]={estado:'efe'};});
    // 1) mismo monto, de esa persona (nombre o RUT del banco) primero
    items.forEach(function(it){if(res[it.ref])return;var mejor=null,ms=1e9;
      movs.forEach(function(m){if(usados[m.id]||m.tipo!==it.tipo||Math.abs(+m.monto-it.monto)>1||!win(it,m))return;var q=ccEsDe(dir,it.quien,m.descripcion)+(it.quien2?ccEsDe(dir,it.quien2,m.descripcion):0);
        if(!q&&it.tipo==='cargo')return;var s=Math.abs(ccDias(it.fecha,m.fecha))-10*q;if(s<ms){ms=s;mejor=m;}});
      if(mejor){usados[mejor.id]=[it.ref];res[it.ref]={estado:'ok',mov:mejor};}});
    // 2) una sola transferencia que paga varias liquidaciones del mismo cliente
    var porQ={};items.forEach(function(it){if(res[it.ref]||it.tipo!=='cargo')return;(porQ[ccNorm(it.quien)]=porQ[ccNorm(it.quien)]||[]).push(it);});
    Object.keys(porQ).forEach(function(k){var L=porQ[k].slice(0,12);if(L.length<2)return;
      movs.forEach(function(m){if(usados[m.id]||m.tipo!=='cargo'||ccEsDe(dir,L[0].quien,m.descripcion)<3)return;var libres=L.filter(function(it){return !res[it.ref]&&win(it,m);});if(libres.length<2)return;
        var N=libres.length,obj=Math.round(+m.monto),hit=0;for(var mask=3;mask<(1<<N);mask++){if((mask&(mask-1))===0)continue;var sum=0;for(var b=0;b<N;b++)if(mask&(1<<b))sum+=libres[b].monto;if(Math.abs(sum-obj)<=1){hit=mask;break;}}
        if(hit){var refs=[];for(var b2=0;b2<N;b2++)if(hit&(1<<b2)){refs.push(libres[b2].ref);}usados[m.id]=refs;refs.forEach(function(r){res[r]={estado:'ok',mov:m,grupo:refs.length};});}});});
    // 2c) un solo pago hecho en varias transferencias (ej: el mensajero rinde en 2 partes): suma de 2 a 4 movimientos
    items.forEach(function(it){if(res[it.ref])return;
      var pool=movs.filter(function(m){return !usados[m.id]&&m.tipo===it.tipo&&+m.monto<it.monto&&win(it,m);}).map(function(m){return {m:m,q:ccEsDe(dir,it.quien,m.descripcion)+(it.quien2?ccEsDe(dir,it.quien2,m.descripcion):0)};});
      if(it.tipo==='cargo')pool=pool.filter(function(x){return x.q>=3;});
      pool.sort(function(a,b){return b.q-a.q||Math.abs(ccDias(it.fecha,a.m.fecha))-Math.abs(ccDias(it.fecha,b.m.fecha));});pool=pool.slice(0,24);if(pool.length<2)return;
      var best=null;function prueba(idx,start,sum){if(best)return;if(idx.length>=2&&Math.abs(sum-it.monto)<=1){if(idx.some(function(i){return pool[i].q>0;}))best=idx.slice();return;}if(idx.length>=4||sum>it.monto)return;
        for(var j=start;j<pool.length;j++){idx.push(j);prueba(idx,j+1,sum+(+pool[j].m.monto));idx.pop();if(best)return;}}
      prueba([],0,0);if(best){var ms3=best.map(function(i){return pool[i].m;});ms3.forEach(function(m){usados[m.id]=[it.ref];});res[it.ref]={estado:'ok',mov:ms3[0],movs:ms3,partes:ms3.length};}});
    // 3) abonos de rendición o destinatario: mismo monto aunque el nombre no calce (el titular puede ser otra persona)
    items.forEach(function(it){if(res[it.ref]||it.tipo!=='abono')return;var mejor=null,ms=1e9;movs.forEach(function(m){if(usados[m.id]||m.tipo!=='abono'||Math.abs(+m.monto-it.monto)>1||!win(it,m))return;var s=Math.abs(ccDias(it.fecha,m.fecha));if(s<ms){ms=s;mejor=m;}});
      if(mejor){usados[mejor.id]=[it.ref];res[it.ref]={estado:'ok',mov:mejor,debil:true};}});
    // 4) sin calce: el movimiento más parecido de esa persona como pista
    items.forEach(function(it){if(res[it.ref])return;var pos=null,pd=1e9;movs.forEach(function(m){if(usados[m.id]||m.tipo!==it.tipo||!win(it,m)||ccEsDe(dir,it.quien,m.descripcion)<1)return;var s=Math.abs(+m.monto-it.monto);if(s<pd){pd=s;pos=m;}});
      res[it.ref]={estado:pos?'dif':'no',mov:pos};});
    return res;},[items,movs,man,dir]);
  // resumen por cliente: lo pagado según el sistema vs lo transferido a sus cuentas en el mes
  var resumenCli=useMemo(function(){var o={};items.forEach(function(it){if(it.tipo!=='cargo')return;var k=it.quien;var r=o[k]=o[k]||{cli:k,sis:0,efe:0,banco:0,movs:[]};if(it.efectivo)r.efe+=it.monto;else r.sis+=it.monto;});
    Object.keys(o).forEach(function(k){(movs||[]).forEach(function(m){if(m.tipo==='cargo'&&m.fecha>=ini&&m.fecha<=fin&&ccEsDe(dir,k,m.descripcion)>=3){o[k].banco+=+m.monto;o[k].movs.push(m);}});});
    return Object.keys(o).map(function(k){return o[k];});},[items,movs,dir]);
  // evidencias para mirar al lado
  useEffect(function(){var vivo=true;(async function(){var o={};try{
      var cods=[];items.forEach(function(it){cods=cods.concat(it.codigos);});var ev=await cargarEvidencias(cods);
      for(var i=0;i<items.length;i++){var it=items[i];var lst=[];if(it.acta&&(it.acta.comprobantes||[]).length){try{(await urlsComprobantes(it.acta)).forEach(function(c){lst.push({url:c.url,mime:c.tipo,nombre:c.nombre});});}catch(e){}}
        var fl=[];it.codigos.forEach(function(c){(ev[c]||[]).forEach(function(e){if(it.soloCobro?e.tipo==='cobro':e.tipo==='pago')fl.push(e);});});
        if(fl.length){(await firmarEvidencias(fl)).forEach(function(e){if(!lst.some(function(z){return z.url&&z.nombre===e.nombre;}))lst.push({url:e.url,mime:e.mime,nombre:e.nombre});});}
        o[it.ref]=lst;}}catch(e){}if(vivo)setEvid(o);})();return function(){vivo=false;};},[items]);
  // subir cartola
  function leer(file){return new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(e){try{res(XLSX.read(new Uint8Array(e.target.result),{type:'array',cellDates:true}));}catch(x){rej(x);}};fr.onerror=rej;fr.readAsArrayBuffer(file);});}
  async function elegirArchivo(file){if(!file)return;if(!window.XLSX){toast('El lector de Excel aún no carga, intenta en unos segundos');return;}
    if(!/\.(xlsx|xls|csv)$/i.test(file.name)){toast('Sube la cartola en Excel (.xlsx o .xls) tal como la descargas del banco');return;}
    try{var wb=await leer(file);var mv=ccLeerCartola(wb);var fs=mv.map(function(m){return m.fecha;}).sort();setPrev({archivo:file.name,movs:mv,desde:fs[0],hasta:fs[fs.length-1]});}catch(e){toast('Cartola: '+(e.message||e));}}
  async function guardarCartola(){if(!prev)return;setBusy(true);try{var ab=0,ca=0;prev.movs.forEach(function(m){if(m.tipo==='abono')ab+=m.monto;else ca+=m.monto;});
      var cg=await db.from('cargas_cartola').insert({archivo:prev.archivo,formato:'por_cobrar',cuenta:CC_CUENTA,desde:prev.desde,hasta:prev.hasta,abonos:ab,cargos:ca,n_mov:prev.movs.length,usuario:(A.perfil&&A.perfil.nombre)||''}).select('id').single();if(cg.error)throw cg.error;
      var hs=ccHuellas(prev.movs);var filas=prev.movs.map(function(m,i){return {cuenta:CC_CUENTA,fecha:m.fecha,monto:m.monto,tipo:m.tipo,descripcion:m.descripcion,n_documento:m.n_documento,sucursal:m.sucursal,n_movimiento:m.n_movimiento,saldo:m.saldo==null||isNaN(m.saldo)?null:m.saldo,huella:hs[i],carga_id:cg.data.id};});
      var soloN=await cartolaSoloNuevos(db,filas);var nuevos=0;for(var i=0;i<soloN.length;i+=500){var r=await db.from('movimientos_banco').upsert(soloN.slice(i,i+500),{onConflict:'huella',ignoreDuplicates:true}).select('id');if(r.error)throw r.error;nuevos+=(r.data||[]).length;}
      await db.from('cargas_cartola').update({n_nuevos:nuevos}).eq('id',cg.data.id);
      toast('Cartola cargada: '+nuevos+' movimientos nuevos'+(filas.length-nuevos?' ('+(filas.length-nuevos)+' ya estaban)':''));var mm=prev.hasta.slice(0,7);setPrev(null);if(mm!==mes&&ccMeses().indexOf(mm)>=0)setMes(mm);else cargar();}
    catch(e){toast('No se pudo guardar: '+(e.message||e));}setBusy(false);}
  async function asignar(it,movId,sin){setBusy(true);var ids=Array.isArray(movId)?movId:(movId?[movId]:[]);var r=await db.from('conciliacion_por_cobrar').upsert({ref:it.ref,mov_id:sin?null:(ids[0]||null),mov_ids:sin?null:ids,sin_movimiento:!!sin,nota:sin?'Sin movimiento en la cartola':null},{onConflict:'ref'});setSelM([]);setBusy(false);
    if(r.error){toast(r.error.message);return;}setEligiendo(null);cargar();}
  async function marcarOk(lista){var L=Array.isArray(lista)?lista:[lista];if(!L.length)return;setBusy(true);var r=await db.from('conciliacion_por_cobrar').upsert(L.map(function(it){return {ref:it.ref,mov_id:null,mov_ids:null,sin_movimiento:false,verificado:true,nota:'Revisado y OK'};}),{onConflict:'ref'});setBusy(false);
    if(r.error){toast(r.error.message);return;}toast(L.length===1?'Marcada como OK':L.length+' marcadas como OK');setEligiendo(null);cargar();}
  async function soltar(it){setBusy(true);await db.from('conciliacion_por_cobrar').delete().eq('ref',it.ref);setBusy(false);cargar();}

  var n={ok:0,no:0,dif:0,sin:0,efe:0,ver:0};items.forEach(function(it){var c=cruce[it.ref];if(c)n[c.estado]++;});
  var sumNo=0;items.forEach(function(it){var c=cruce[it.ref];if(c&&c.estado!=='ok'&&c.estado!=='sin')sumNo+=it.monto;});
  var vis=items.filter(function(it){var c=cruce[it.ref]||{};return fil==='todos'||(fil==='pend'?(c.estado==='no'||c.estado==='dif'):fil==='sin'?(c.estado==='sin'||c.estado==='efe'):fil==='ok'?(c.estado==='ok'||c.estado==='ver'):c.estado===fil);});
  var hayMovsMes=(movs||[]).some(function(m){return m.fecha>=ini&&m.fecha<=fin;});
  var EST_CC={ok:['Cuadra con la cartola',K.verde],dif:['Monto distinto',K.ambar],no:['No aparece en la cartola',K.rojo],sin:['Marcado sin movimiento',K.dim],efe:['Pagado en efectivo',K.dim],ver:['Revisada y OK',K.verde]};
  function desgloseLiq(it,c){var a=it.acta||{};var F=a.detalle||[];var L=evid[it.ref];var ms=c.movs||(c.mov?[c.mov]:[]);
    return h('div',{style:{padding:'10px 12px 12px',background:'rgba(232,199,102,.06)',borderRadius:'0 0 10px 10px',marginBottom:6,border:'1px solid rgba(232,199,102,.25)',borderTop:'none'}},
      h('div',{style:{display:'flex',gap:14,flexWrap:'wrap',fontSize:12,fontWeight:700,color:K.sub,marginBottom:8}},
        h('span',null,'Período '+dmy(a.desde)+' al '+dmy(a.hasta)),h('span',null,'Emitida '+dmy(a.fecha)+(a.emitida_por?' por '+tit(a.emitida_por):'')),
        h('span',null,'Pagada '+dmy(a.pagada_fecha)+(a.pagada_por?' por '+tit(a.pagada_por):'')),a.pagada_ref?h('span',null,'Referencia: '+a.pagada_ref):null,
        +a.directo_cliente?h('span',null,'Pagado directo al cliente '+money(a.directo_cliente)):null),
      h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1.2,color:K.oro,textTransform:'uppercase',margin:'4px 0'}},'Envíos de esta liquidación ('+F.length+')'),
      F.length===0?h('div',{style:{fontSize:12,color:K.dim,fontWeight:700}},'Sin detalle guardado.'):
      h('div',{style:{overflowX:'auto'}},h('table',{style:{width:'100%',borderCollapse:'collapse',fontSize:12}},
        h('thead',null,h('tr',null,['Código','Fecha','Destinatario','Mensajero','Forma','Destino','Monto'].map(function(t,i){return h('th',{key:t,style:{textAlign:i===6?'right':'left',padding:'5px 8px',fontSize:10,letterSpacing:1,color:K.oro,textTransform:'uppercase',whiteSpace:'nowrap'}},t);}))),
        h('tbody',null,F.map(function(x){return h('tr',{key:x.codigo,style:{borderTop:'1px solid '+K.bd}},
          h('td',{style:{padding:'5px 8px',fontFamily:'JetBrains Mono, monospace',fontWeight:700}},h('button',{type:'button',onClick:function(){verEnvio(x.codigo);},style:{background:'none',border:'none',color:K.oro,fontFamily:'inherit',fontWeight:800,cursor:'pointer',padding:0}},x.codigo)),
          h('td',{style:{padding:'5px 8px',whiteSpace:'nowrap'}},dmy(x.fecha)),h('td',{style:{padding:'5px 8px'}},tit(x.destinatario||'')),h('td',{style:{padding:'5px 8px'}},tit(x.mensajero||'')),
          h('td',{style:{padding:'5px 8px'}},formaTxt(x)),h('td',{style:{padding:'5px 8px'}},(DEST[destinoDe(x)]||[''])[0]),h('td',{style:{padding:'5px 8px',textAlign:'right',fontWeight:800}},money(valor(x))));})),
        h('tfoot',null,h('tr',{style:{borderTop:'1px solid '+K.bdOro}},h('td',{colSpan:6,style:{padding:'6px 8px',fontWeight:900}},'Total cobrado '+money(a.total_cobrado)+(+a.directo_cliente?' − directo al cliente '+money(a.directo_cliente):'')+' = a transferir'),h('td',{style:{padding:'6px 8px',textAlign:'right',fontFamily:'Bebas Neue',fontSize:18}},money(a.a_transferir)))))),
      h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1.2,color:K.oro,textTransform:'uppercase',margin:'12px 0 6px'}},'Comprobante del pago al cliente'),
      !L?h('div',{style:{fontSize:12,color:K.dim}},'Cargando…'):!L.length?h('div',{style:{fontSize:12.5,color:K.ambar,fontWeight:800}},'Esta liquidación no tiene comprobante adjunto.'):
      h('div',{style:{display:'flex',gap:10,flexWrap:'wrap'}},L.map(function(f,i){var img=/^image\//.test(f.mime||'');return h('a',{key:i,href:f.url,target:'_blank',rel:'noopener',title:f.nombre||'Comprobante',style:{display:'block',width:150,borderRadius:10,overflow:'hidden',border:'1px solid '+K.bd,background:'rgba(0,0,0,.3)',textDecoration:'none',color:K.oro}},
        img?h('img',{src:f.url,alt:'',style:{width:'100%',height:190,objectFit:'cover',display:'block'}}):h('div',{style:{height:190,display:'grid',placeItems:'center',fontFamily:'Bebas Neue',fontSize:28}},'PDF'),
        h('div',{style:{padding:'5px 7px',fontSize:10.5,fontWeight:800,color:K.sub,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},f.nombre||'Abrir'));})),
      h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1.2,color:K.oro,textTransform:'uppercase',margin:'12px 0 4px'}},'En la cartola'),
      c.estado==='ver'?h('div',{style:{fontSize:12.5,fontWeight:800,color:K.verde}},'Revisada y marcada OK'+(c.por?' por '+tit(c.por):'')+(c.at?' el '+new Date(c.at).toLocaleDateString('es-CL',{timeZone:'America/Santiago'}):'')):
      ms.length?h('div',null,ms.map(function(m){return h('div',{key:m.id,style:{marginBottom:4}},movTxt(m));})):h('div',{style:{fontSize:12.5,fontWeight:800,color:K.rojo}},'Sin movimiento asociado'),
      h('div',{style:{display:'flex',gap:8,marginTop:10,flexWrap:'wrap'}},a.id?boton('Ver acta de liquidación',function(){verActa('liq',a);}):null,
        c.estado==='ver'?boton('Quitar OK (vuelve a pendiente)',function(){soltar(it);},null,busy):c.estado!=='ok'?boton('Está OK',function(){marcarOk(it);},'prim',busy):null,
        boton(c.estado==='ok'?'Cambiar movimiento':'Elegir movimiento',function(){setSelM(c.manual&&c.mov?(c.movs||[c.mov]).map(function(m){return m.id;}):[]);setEligiendo(eligiendo===it.ref?null:it.ref);})),eligiendo===it.ref?selector(it):null);}
  function detalleCli(r){if(!r)return null;var lis=items.filter(function(it){return it.tipo==='cargo'&&it.quien===r.cli;});
    var cubre={};lis.forEach(function(it){var c=cruce[it.ref]||{};if(c.estado==='ok')(c.movs||[c.mov]).forEach(function(m){if(m)(cubre[m.id]=cubre[m.id]||[]).push(it.det.split(' ·')[0]);});});
    var resp=0,pend=0,efe=0,sinb=0,ver=0;lis.forEach(function(it){var c=cruce[it.ref]||{};if(c.estado==='ver')ver+=it.monto;else if(c.estado==='ok')resp+=it.monto;else if(c.estado==='efe')efe+=it.monto;else if(c.estado==='sin')sinb+=it.monto;else pend+=it.monto;});
    var libres=r.movs.filter(function(m){return !cubre[m.id];});var sl=libres.reduce(function(a,m){return a+(+m.monto);},0);
    var col={ok:K.verde,ver:K.verde,efe:K.dim,sin:K.dim,dif:K.ambar,no:K.rojo};var txt={ok:'Respaldado',ver:'Revisada y OK',efe:'Efectivo',sin:'Sin banco (marcado)',dif:'Monto distinto',no:'No aparece en la cartola'};
    function fila(a,b,c,d,colr,key,onClick,abierto){return h(onClick?'button':'div',{key:key,type:onClick?'button':undefined,onClick:onClick,style:{width:'100%',textAlign:'left',fontFamily:'inherit',color:K.txt,cursor:onClick?'pointer':'default',background:abierto?K.filaOn:'transparent',border:'none',borderRadius:abierto?'10px 10px 0 0':0,display:'grid',gridTemplateColumns:'minmax(120px,1fr) minmax(90px,auto) minmax(150px,1.4fr) auto',gap:10,alignItems:'center',padding:'8px 10px',borderTop:'1px solid '+K.bd,fontSize:12.5}},
      h('div',{style:{fontWeight:800,fontFamily:'JetBrains Mono, monospace',fontSize:12}},a),h('div',{style:{fontWeight:700,color:K.sub}},b),h('div',{style:{fontWeight:700,color:colr||K.sub,minWidth:0,wordBreak:'break-word'}},c),h('div',{style:{fontFamily:'Bebas Neue',fontSize:19,textAlign:'right'}},d));}
    return h('div',{style:{marginTop:12,padding:'12px 14px',borderRadius:14,background:'rgba(0,0,0,.22)',border:'1px solid '+K.bdOro}},
      h('div',{style:{fontFamily:'Bebas Neue',fontSize:20,letterSpacing:1.1}},'Detalle de '+tit(r.cli)),
      h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',margin:'8px 0 10px'}},pill('Respaldado en cartola '+money(resp),K.verde),ver?pill('Revisadas y OK '+money(ver),K.verde):null,pend?pill('Pendiente '+money(pend),K.rojo):null,efe?pill('Efectivo '+money(efe),K.dim):null,sinb?pill('Marcado sin banco '+money(sinb),K.dim):null,sl?pill('En cartola sin liquidación '+money(sl),K.ambar):null),
      (function(){var pendL=lis.filter(function(it){var c=cruce[it.ref]||{};return c.estado==='no'||c.estado==='dif';});var conC=pendL.filter(function(it){return (evid[it.ref]||[]).length>0;});
        return conC.length?h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',margin:'0 0 10px'}},boton('Marcar OK las '+conC.length+' pendientes que tienen comprobante',function(){marcarOk(conC);},null,busy),h('span',{style:{fontSize:11.5,color:K.dim,fontWeight:700}},'Úsalo para las antiguas ya revisadas. Se puede deshacer una por una.')):null;})(),
      h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1.2,color:K.oro,textTransform:'uppercase'}},'Liquidaciones pagadas según el sistema ('+lis.length+')'),
      lis.map(function(it){var c=cruce[it.ref]||{};var ms=c.movs||(c.mov?[c.mov]:[]);var det=txt[c.estado]||'';
        if(c.estado==='ok'&&ms.length)det+=' · '+ms.map(function(m){return dmy(m.fecha)+' '+money(m.monto);}).join(' + ')+(c.grupo?' (junto con otras)':'');
        else if(c.estado==='dif'&&c.mov)det+=' · más parecido: '+dmy(c.mov.fecha)+' '+money(c.mov.monto);
        var ab=abLiq===it.ref;return h(React.Fragment,{key:it.ref},fila(h('span',null,(ab?'▾ ':'▸ ')+it.det.split(' ·')[0]),'Pagada '+dmy(it.fecha),det,money(it.monto),col[c.estado],it.ref,function(){setAbLiq(ab?'':it.ref);},ab),ab?desgloseLiq(it,c):null);}),
      h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1.2,color:K.oro,textTransform:'uppercase',marginTop:14}},'Transferencias a sus cuentas en la cartola ('+r.movs.length+')'),
      r.movs.length===0?h('div',{style:{fontSize:12.5,color:K.sub,fontWeight:700,padding:'6px 0'}},'No hay transferencias a su nombre este mes.'):
      r.movs.map(function(m){var cb=cubre[m.id];return fila(dmy(m.fecha),m.n_documento&&m.n_documento!=='0'?'Doc '+m.n_documento:'',cb?'Paga '+cb.join(', '):'Sin liquidación asociada',money(m.monto),cb?K.verde:K.ambar,m.id);}),
      h('div',{style:{fontSize:11.5,color:K.dim,fontWeight:700,marginTop:10}},'Para cerrar lo pendiente: busca la liquidación abajo y usa Elegir movimiento, o márcala como No está en la cartola si se pagó por otro medio.'));}
  function thumbs(it){var L=evid[it.ref];if(!L)return h('span',{style:{fontSize:11,color:K.dim}},'…');if(!L.length)return h('span',{style:{fontSize:11.5,color:K.ambar,fontWeight:800}},'Sin evidencia');
    return h('div',{style:{display:'flex',gap:5,flexWrap:'wrap'}},L.slice(0,4).map(function(c,i){var img=/^image\//.test(c.mime||'');return h('a',{key:i,href:c.url,target:'_blank',rel:'noopener',title:c.nombre||'Evidencia',
      style:{width:46,height:46,borderRadius:8,overflow:'hidden',display:'grid',placeItems:'center',background:'rgba(0,0,0,.3)',border:'1px solid '+K.bd,color:K.oro,fontWeight:900,fontSize:11,textDecoration:'none'}},img?h('img',{src:c.url,alt:'',style:{display:'block',width:'100%',height:110,objectFit:'cover',objectPosition:'top'}}):'PDF');}));}
  function movTxt(m){return h('div',{style:{fontSize:12,lineHeight:1.35}},h('div',{style:{fontWeight:800}},dmy(m.fecha)+' · '+money(m.monto)),h('div',{style:{color:K.sub,fontWeight:700,wordBreak:'break-word'}},m.descripcion+(m.n_documento?' · Doc '+m.n_documento:'')));}
  function selector(it){var usados={};Object.keys(cruce).forEach(function(k){var c2=cruce[k];if(k===it.ref||c2.estado!=='ok')return;(c2.movs||[c2.mov]).forEach(function(m){if(m)usados[m.id]=1;});});
    var cand=(movs||[]).filter(function(m){return m.tipo===it.tipo&&!usados[m.id]&&Math.abs(ccDias(it.fecha,m.fecha))<=15;}).sort(function(a,b){return Math.abs(+a.monto-it.monto)-Math.abs(+b.monto-it.monto)||Math.abs(ccDias(it.fecha,a.fecha))-Math.abs(ccDias(it.fecha,b.fecha));}).slice(0,30);
    var suma=0;cand.forEach(function(m){if(selM.indexOf(m.id)>=0)suma+=+m.monto;});var cuadra=selM.length&&Math.abs(suma-it.monto)<=1;
    return h('div',{style:{marginTop:8,padding:10,borderRadius:12,background:'rgba(0,0,0,.25)',border:'1px solid '+K.bdOro}},
      h('div',{style:{fontSize:11.5,fontWeight:900,color:K.oro,marginBottom:6}},'Marca el o los movimientos de la cartola que pagan este monto ('+(it.tipo==='cargo'?'cargos':'abonos')+' cercanos). Si se pagó en partes, marca todas.'),
      cand.length===0?h('div',{style:{fontSize:12,color:K.sub,fontWeight:700}},'No hay movimientos cercanos en la cartola cargada.'):
      cand.map(function(m){var on=selM.indexOf(m.id)>=0;return h('button',{key:m.id,type:'button',disabled:busy,onClick:function(){setSelM(on?selM.filter(function(x){return x!==m.id;}):selM.concat(m.id));},style:{display:'flex',gap:10,alignItems:'center',width:'100%',textAlign:'left',padding:'7px 9px',marginBottom:5,borderRadius:9,cursor:'pointer',fontFamily:'inherit',
        border:'1px solid '+(on?'#e8c766':Math.abs(+m.monto-it.monto)<=1?'rgba(143,224,168,.5)':K.bd),background:on?K.filaOn:K.fila,color:K.txt}},h('span',{style:{width:18,height:18,borderRadius:5,flex:'0 0 18px',border:'2px solid '+(on?'#e8c766':K.dim),background:on?'#e8c766':'transparent'}}),movTxt(m));}),
      h('div',{style:{display:'flex',gap:8,marginTop:6,flexWrap:'wrap',alignItems:'center'}},
        selM.length?h('span',{style:{fontWeight:900,fontSize:12.5,color:cuadra?K.verde:K.ambar}},'Marcados '+money(suma)+(cuadra?' · cuadra':suma<it.monto?' · faltan '+money(it.monto-suma):' · sobran '+money(suma-it.monto))):null,
        boton(busy?'Guardando…':'Guardar',function(){asignar(it,selM);},'prim',busy||!selM.length),
        boton('No está en la cartola',function(){asignar(it,null,true);},null,busy),boton('Cerrar',function(){setEligiendo(null);setSelM([]);})));}

  return h('div',{style:{display:'flex',flexDirection:'column',gap:14}},
    caja(null,h('div',{style:{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap',alignItems:'flex-start'}},
        titulo('Conciliación con la cartola','Cruza lo pagado a clientes y lo recibido por transferencia con los movimientos del banco'),
        h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},ccMeses().map(function(m){var on=m===mes;return h('button',{key:m,type:'button',onClick:function(){setMes(m);},style:{padding:'7px 12px',borderRadius:10,cursor:'pointer',fontFamily:'inherit',fontWeight:800,fontSize:12.5,
          border:'1px solid '+(on?'#e8c766':K.bd),background:on?'rgba(232,199,102,.16)':'rgba(255,255,255,.04)',color:on?'#f7dd8c':K.txt}},CC_MES[+m.slice(5,7)-1]+' '+m.slice(0,4));}))),
      prev?h('div',{style:{marginTop:8,padding:'12px 14px',borderRadius:14,background:'rgba(232,199,102,.08)',border:'1px solid '+K.bdOro,display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}},
          h('div',{style:{flex:1,minWidth:220}},h('div',{style:{fontWeight:900}},prev.archivo),h('div',{style:{fontSize:12,color:K.sub,fontWeight:700}},plural(prev.movs.length,'movimiento')+' del '+dmy(prev.desde)+' al '+dmy(prev.hasta)+' · los que ya estaban cargados no se duplican')),
          boton('Cancelar',function(){setPrev(null);},null,busy),boton(busy?'Guardando…':'Cargar cartola',guardarCartola,'prim',busy)):
        h('label',{style:{marginTop:8,display:'block',border:'2px dashed rgba(232,199,102,.45)',borderRadius:14,padding:'14px 16px',cursor:'pointer',textAlign:'center'},
            onDragOver:function(e){e.preventDefault();},onDrop:function(e){e.preventDefault();elegirArchivo(e.dataTransfer.files&&e.dataTransfer.files[0]);}},
          h('input',{type:'file',accept:'.xlsx,.xls,.csv',style:{display:'none'},onChange:function(e){elegirArchivo(e.target.files&&e.target.files[0]);e.target.value='';}}),
          h('div',{style:{fontWeight:900,color:K.oro}},'Subir cartola del banco (Excel)'),h('div',{style:{fontSize:12,color:K.sub,fontWeight:700,marginTop:2}},'Arrástrala aquí o haz clic. Sirve la cartola del mes o la de movimientos; se puede subir varias veces.')),
      movs&&!hayMovsMes?h('div',{style:{marginTop:10,fontSize:12.5,fontWeight:800,color:K.ambar}},'Todavía no hay movimientos de '+CC_MES[+mes.slice(5,7)-1]+' cargados. Sube la cartola para cruzar.'):null),
    resumenCli.length?caja(null,h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:10,flexWrap:'wrap'}},titulo('Por cliente en el mes','Lo que el sistema dice que se le pagó por transferencia vs lo transferido a sus cuentas en la cartola'),boton(verNombres?'Cerrar nombres en el banco':'Nombres en el banco',function(){setVerNombres(!verNombres);})),
      verNombres?h(NombresBanco,{dir:dir,clientes:resumenCli.map(function(r){return r.cli;}),toast:toast,onCambio:cargar}):null,
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))',gap:10,marginTop:verNombres?12:0}},resumenCli.map(function(r){var d=r.banco-r.sis;var al=ccAlias(dir,r.cli);
        var on=abCli===r.cli;return h('button',{key:r.cli,type:'button',onClick:function(){setAbCli(on?'':r.cli);},style:{textAlign:'left',cursor:'pointer',fontFamily:'inherit',color:K.txt,padding:'11px 13px',borderRadius:14,background:on?K.filaOn:K.fila,border:'1px solid '+(on?'#e8c766':al.length?K.bd:'rgba(247,197,90,.45)')}},
          h('div',{style:{fontWeight:900,fontSize:14}},tit(r.cli)),h('div',{style:{fontSize:11.5,fontWeight:700,color:al.length?K.sub:K.ambar,marginTop:2}},al.length?'En el banco: '+al.map(function(c){return tit(c.patron)+(c.rut?' ('+c.rut+')':'');}).join(', '):'Falta su nombre en el banco'),
          h('div',{style:{display:'flex',justifyContent:'space-between',marginTop:8,fontSize:12.5,fontWeight:800}},h('span',null,'Sistema '+money(r.sis)),h('span',null,'Cartola '+money(r.banco))),
          r.efe?h('div',{style:{fontSize:11.5,color:K.dim,fontWeight:700}},'+ '+money(r.efe)+' pagado en efectivo'):null,
          (function(){var pd=0,vr=0;items.forEach(function(it){if(it.tipo!=='cargo'||it.quien!==r.cli)return;var c=cruce[it.ref]||{};if(c.estado==='no'||c.estado==='dif')pd+=it.monto;if(c.estado==='ver')vr+=it.monto;});
            return h('div',{style:{marginTop:6,display:'flex',gap:6,flexWrap:'wrap'}},!al.length?pill('Agrega su nombre para cruzar',K.ambar):pd?pill('Pendiente '+money(pd),K.rojo):pill('Todo OK',K.verde),vr?pill('Revisadas a mano '+money(vr),K.verde):null);})(),
          h('div',{style:{fontSize:11.5,fontWeight:900,color:K.oro,marginTop:8}},on?'Ocultar detalle':'Ver detalle'));})),
      abCli?detalleCli(resumenCli.find(function(r){return r.cli===abCli;})):null):null,
    caja(null,h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:10}},
        [['todos','En el sistema',String(items.length),plural(items.length,'movimiento')+' esperado'+(items.length===1?'':'s'),K.txt],['ok','Cuadran',String(n.ok+n.ver),n.ver?n.ok+' con la cartola · '+n.ver+' revisadas a mano':'con su movimiento en la cartola',K.verde],
         ['pend','Por revisar',String(n.no+n.dif),money(sumNo)+' sin respaldo bancario',n.no+n.dif?K.rojo:K.verde],['sin','Sin banco',String(n.sin+n.efe),'efectivo o marcados a mano',K.dim]].map(function(k){var on=fil===k[0];
          return h('button',{key:k[0],type:'button',onClick:function(){setFil(k[0]);},style:{textAlign:'left',padding:'11px 13px',borderRadius:14,cursor:'pointer',fontFamily:'inherit',color:K.txt,border:'1px solid '+(on?'#e8c766':K.bd),background:on?'rgba(232,199,102,.12)':K.fila}},
            h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1.2,textTransform:'uppercase',color:K.sub}},k[1]),h('div',{style:{fontFamily:'Bebas Neue',fontSize:30,lineHeight:1.05,color:k[4]}},k[2]),h('div',{style:{fontSize:11.5,fontWeight:700,color:K.sub}},k[3]));})),
      h('div',{style:{marginTop:14}},!movs?h('div',{style:{color:K.sub,fontWeight:700}},'Cargando…'):vis.length===0?h('div',{style:{color:K.sub,fontWeight:700}},items.length?'Nada en este filtro.':'No hay pagos ni transferencias registrados en este mes.'):
        vis.map(function(it){var c=cruce[it.ref]||{};var es=EST_CC[c.estado]||['',K.sub];
          return h('div',{key:it.ref,id:'cc-'+it.ref.replace(':','-'),style:{padding:'12px 14px',borderRadius:14,background:K.fila,border:'1px solid '+K.bd,borderLeft:'3px solid '+es[1],marginBottom:8}},
            h('div',{className:'cc-fila',style:{display:'grid',gridTemplateColumns:'minmax(200px,1.3fr) auto minmax(220px,1.4fr)',gap:14,alignItems:'start'}},
              h('div',{style:{minWidth:0}},h('div',{style:{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}},pill(it.clase,it.tipo==='cargo'?K.azul:K.verde),h('span',{style:{fontSize:11.5,color:K.sub,fontWeight:800}},dmy(it.fecha))),
                h('div',{style:{fontWeight:900,fontSize:14,marginTop:5}},tit(it.quien||'')),h('div',{style:{fontSize:11.5,color:K.sub,fontWeight:700,fontFamily:'JetBrains Mono, monospace'}},it.det),
                h('div',{style:{fontFamily:'Bebas Neue',fontSize:24,marginTop:2,color:it.tipo==='cargo'?K.azul:K.verde}},(it.tipo==='cargo'?'− ':'+ ')+money(it.monto))),
              h('div',null,h('div',{style:{fontSize:10,fontWeight:900,letterSpacing:1.1,color:K.oro,textTransform:'uppercase',marginBottom:5}},'Evidencia'),thumbs(it)),
              h('div',{style:{minWidth:0}},h('div',{style:{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap',marginBottom:5}},pill(es[0],es[1]),c.manual?pill('Elegido a mano',K.dim):null,c.grupo?pill('1 transferencia paga '+c.grupo+' liquidaciones',K.azul):null,c.movs?pill('Pagado en '+c.movs.length+' transferencias',K.azul):null,c.debil?pill('Calza el monto, revisa el nombre',K.ambar):null),
                c.movs?h('div',null,c.movs.map(function(m){return h('div',{key:m.id,style:{marginBottom:4}},movTxt(m));}),h('div',{style:{fontSize:12,fontWeight:900,color:Math.abs(c.movs.reduce(function(a,m){return a+(+m.monto);},0)-it.monto)<=1?K.verde:K.ambar}},'Suma '+money(c.movs.reduce(function(a,m){return a+(+m.monto);},0)))):c.mov?movTxt(c.mov):null,!c.movs&&c.estado==='dif'&&c.mov?h('div',{style:{fontSize:12,fontWeight:800,color:K.ambar,marginTop:3}},'Diferencia '+(+c.mov.monto-it.monto>0?'+ ':'− ')+money(Math.abs(+c.mov.monto-it.monto))+' · revisa si es este movimiento'):null,
                h('div',{style:{display:'flex',gap:6,marginTop:7,flexWrap:'wrap'}},
                  c.manual?boton(c.estado==='ver'?'Quitar OK':'Quitar elección',function(){soltar(it);},null,busy):null,
                  c.estado!=='ok'&&c.estado!=='ver'?boton('Está OK',function(){marcarOk(it);},null,busy):null,
                  boton(c.estado==='ok'?'Cambiar movimiento':'Elegir movimiento',function(){setSelM(c.manual&&c.mov?(c.movs||[c.mov]).map(function(m){return m.id;}):[]);setEligiendo(eligiendo===it.ref?null:it.ref);},null,busy||!movs.length)))),
            eligiendo===it.ref?selector(it):null);}))),
    h('div',{style:{fontSize:11.5,color:K.dim,fontWeight:700}},'Un pago a cliente cuadra cuando en la cartola hay una transferencia a su nombre o RUT del banco por el mismo monto (o por la suma de varias liquidaciones), hasta 12 días antes o 7 después de la fecha registrada. Los pagos anotados como efectivo no se buscan en el banco. Lo rendido en efectivo y lo pagado directo al cliente no pasa por la cuenta, por eso no aparece.'));}

function PorCobrar(props){
  var toast=props.toast||function(m){alert(m);};var esAdmin=!!(A.perfil&&(A.perfil.esAdmin||A.perfil.esSuperAdmin));
  var _t=useState('rendir'),tab=_t[0],setTab=_t[1];var _p=useState(null),pend=_p[0],setPend=_p[1];
  var _r=useState(null),rens=_r[0],setRens=_r[1];var _l=useState(null),liqs=_l[0],setLiqs=_l[1];
  var _sm=useState(''),selMen=_sm[0],setSelMen=_sm[1];var _sc=useState(''),selCli=_sc[0],setSelCli=_sc[1];
  var _sel=useState({}),sel=_sel[0],setSel=_sel[1];var _rec=useState(''),recibido=_rec[0],setRecibido=_rec[1];var _dm=useState(''),descM=_dm[0],setDescM=_dm[1];var _dc=useState(''),descC=_dc[0],setDescC=_dc[1];var _dmes=useState(function(){var d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2);}),descMes=_dmes[0],setDescMes=_dmes[1];var _fr=useState(''),formaRec=_fr[0],setFormaRec=_fr[1];var _nt=useState(''),nota=_nt[0],setNota=_nt[1];var _fa=useState([]),archivos=_fa[0],setArchivos=_fa[1];var _md=useState(null),modal=_md[0],setModal=_md[1];
  var _ev=useState({}),evi=_ev[0],setEvi=_ev[1];var _nt=useState({}),nts=_nt[0],setNts=_nt[1];var _me=useState(null),modalEv=_me[0],setModalEv=_me[1];var _al=useState([]),archL=_al[0],setArchL=_al[1];
  var _per=useState('semana_ant'),per=_per[0],setPer=_per[1];var _busy=useState(false),busy=_busy[0],setBusy=_busy[1];var _mes=useState(hoyCL().slice(0,7)),mes=_mes[0],setMes=_mes[1];
  function cargar(){db.rpc('por_cobrar_pendientes',{p_desde:'2026-11-01'}).then(function(r){if(r.error){toast('No se pudo cargar: '+r.error.message);setPend([]);return;}setPend(r.data||[]);cargarEvidencias((r.data||[]).map(function(x){return x.codigo;})).then(setEvi).catch(function(){});cargarNotas((r.data||[]).map(function(x){return x.codigo;})).then(setNts).catch(function(){});});
    db.from('rendiciones_cobro').select('*').order('id',{ascending:false}).limit(500).then(function(r){setRens(r.data||[]);});
    db.from('liquidaciones_cobro').select('*').order('id',{ascending:false}).limit(500).then(function(r){setLiqs(r.data||[]);});
    // 17-12-2026: cartola para verificar transferencias antes de liquidar
    db.from('movimientos_banco').select('id,fecha,monto,descripcion').eq('tipo','abono').gte('fecha','2026-11-01').order('fecha',{ascending:false}).limit(1000).then(function(r){setBanco(r.data||[]);});
    db.from('movimientos_banco').select('fecha').order('fecha',{ascending:false}).limit(1).then(function(r){setBancoHasta(((r.data||[])[0]||{}).fecha||'');});
    db.from('conciliacion_por_cobrar').select('ref,verificado,mov_id,mov_ids,sin_movimiento').then(function(r){var o={};(r.data||[]).forEach(function(x){o[x.ref]=x;});setManC(o);});}
  var _bk=useState(null),banco=_bk[0],setBanco=_bk[1];var _bh=useState(''),bancoHasta=_bh[0],setBancoHasta=_bh[1];var _mc=useState({}),manC=_mc[0],setManC=_mc[1];
  useEffect(cargar,[]);
  var P=pend||[];
  var porRendir=P.filter(function(x){return x.por_rendir!=null?!!x.por_rendir:(!x.rendicion_id&&destinoDe(x)==='mensajero');});
  var porLiquidar=P.filter(function(x){return !x.liquidacion_id;});
  // 17-12-2026: cómo llegó el dinero de cada envío (efectivo / transferencia) y si la transferencia aparece en la cartola.
  // Para liquidar, una transferencia debe estar en la cartola (o marcada "Está OK" en Conciliación); si no, queda para revisión.
  var verifPago=useMemo(function(){var res={};var renById={};(rens||[]).forEach(function(r){renById[r.id]=r;});
    var its=[];(rens||[]).forEach(function(r){var tr=/transferencia a transpgso/i.test(r.forma_recibo||'');if(!tr){res['ren:'+r.id]={st:/descuento/i.test(r.forma_recibo||'')?'desc':'efe',forma:r.forma_recibo||'Efectivo'};return;}
      its.push({ref:'ren:'+r.id,monto:montoTransferido(r),fecha:String(r.fecha||r.created_at||'').slice(0,10)});});
    porLiquidar.forEach(function(x){if(destinoDe(x)==='transpgso'){var f=x.cobro_at?new Date(x.cobro_at).toLocaleDateString('en-CA',{timeZone:'America/Santiago'}):String(x.fecha||'').slice(0,10);its.push({ref:'env:'+x.codigo,monto:valor(x),fecha:f});}});
    Object.assign(res,emparejarTransf(its,banco||[],manC,bancoHasta));
    var out={};porLiquidar.forEach(function(x){if(destinoDe(x)==='cliente')return;var k=destinoDe(x)==='transpgso'?'env:'+x.codigo:(x.rendicion_id?'ren:'+x.rendicion_id:null);if(!k)return;
      out[x.codigo]=res[k]||(x.rendicion_id&&!renById[x.rendicion_id]?{st:'ok',forma:''}:{st:'falta',forma:'Transferencia'});});
    return out;},[rens,banco,bancoHasta,manC,pend]);
  // 19-12-2026: Luis o Yohana pueden dar por buena una transferencia que no calza exacto con la cartola
  // (montos que no son exactos, pagos juntados, etc.). Queda registrado en Conciliación como "Revisado y OK".
  async function okCartola(x){if(!esLuis()){toast('Solo Luis o Yohana pueden dar por buena una transferencia');return;}var k=destinoDe(x)==='transpgso'?'env:'+x.codigo:(x.rendicion_id?'ren:'+x.rendicion_id:'env:'+x.codigo);
    var quien='';try{quien=((window.__app||{}).perfil||{}).nombre||'';}catch(_q){}
    if(!window.confirm('Dar por buena la transferencia de '+x.codigo+' ('+money(valor(x))+')'+(k.indexOf('ren:')===0?' y de su rendición completa':'')+'?\n\nQueda registrado como revisado por '+(quien||'ti')+'.'))return;
    var r=await db.from('conciliacion_por_cobrar').upsert({ref:k,mov_id:null,mov_ids:null,sin_movimiento:false,verificado:true,nota:'Revisado y OK desde Liquidar'+(quien?' por '+quien:'')},{onConflict:'ref'});
    if(r.error){toast('No se pudo marcar: '+r.error.message);return;}
    setManC(function(o){var n=Object.assign({},o);n[k]={ref:k,verificado:true};return n;});setSel(function(o){var n=Object.assign({},o);n[x.codigo]=true;return n;});toast('Transferencia marcada como revisada');}
  function bloqBanco(x){var v=verifPago[x.codigo];return !!(v&&(v.st==='no'||v.st==='falta'));}
  function bloq(x){return bloqueadoLiq(x)||bloqBanco(x);}
  function chipPago(x){var v=verifPago[x.codigo];if(!v)return null;var t,c;
    if(v.st==='efe'){t='Efectivo';c=K.verde;}else if(v.st==='desc'){t='Descuento en su pago';c=K.ambar;}
    else if(v.st==='ok'){t=(x.rendicion_id&&destinoDe(x)!=='transpgso')?'Transf. · en cartola':'Transf. dest. · en cartola';c=K.azul;}
    else if(v.st==='no'){t='Transf. · no está en cartola';c=K.rojo;}else{t='Transf. · falta cartola';c=K.ambar;}
    return h('span',{title:v.st==='no'?'Revísala en Conciliación con la cartola (Está OK o Elegir movimiento)':v.st==='falta'?'Sube la cartola que cubra esta fecha':'',style:{fontSize:10.5,fontWeight:900,color:c,border:'1px solid '+c+'66',background:c+'14',borderRadius:7,padding:'3px 7px',whiteSpace:'nowrap'}},t);}
  var porMen=useMemo(function(){var o={};porRendir.forEach(function(x){var k=x.mensajero||'SIN MENSAJERO';var m=o[k]=o[k]||{men:k,n:0,total:0,maxDias:0,items:[]};m.n++;m.total+=enMano(x);m.trans=(m.trans||0)+(valor(x)-enMano(x));var d=diasDesde(x.cobro_at);if(d!=null&&d>m.maxDias)m.maxDias=d;m.items.push(x);});return Object.keys(o).map(function(k){return o[k];}).sort(function(a,b){return b.maxDias-a.maxDias||b.total-a.total;});},[pend]);
  var porCli=useMemo(function(){var o={};porLiquidar.forEach(function(x){var k=x.cliente||'—';var m=o[k]=o[k]||{cli:k,n:0,total:0,directo:0,sinRendir:0};m.n++;m.total+=valor(x);if(destinoDe(x)==='cliente')m.directo+=valor(x);if(!x.rendicion_id&&destinoDe(x)==='mensajero')m.sinRendir++;});return Object.keys(o).map(function(k){return o[k];}).sort(function(a,b){return (b.total-b.directo)-(a.total-a.directo);});},[pend]);
  var tot=function(L){return L.reduce(function(s,x){return s+valor(x);},0);};
  var atrasados=porMen.filter(function(m){return m.maxDias>=1;});
  var liqPend=(liqs||[]).filter(function(l){return l.estado!=='pagada';});
  var sinDestino=P.filter(function(x){return x.cobro_forma==='transferencia'&&!x.cobro_destino;});

  function rangoPer(){var hoy=hoyCL();if(per==='semana_ant'){var l=addD(lunes(hoy),-7);return [l,addD(l,6)];}if(per==='semana'){var l2=lunes(hoy);return [l2,addD(l2,6)];}if(per==='mes_ant'){var d=new Date(hoy.slice(0,4),+hoy.slice(5,7)-2,1);var f=new Date(d.getFullYear(),d.getMonth()+1,0);return [ymd(d),ymd(f)];}var d2=new Date(hoy.slice(0,4),+hoy.slice(5,7)-1,1);return [ymd(d2),hoy];}
  // Al elegir mensajero o cliente, todo queda marcado de entrada (lo normal es rendir/liquidar todo).
  function elegirMen(k){setSelMen(k);var o={};porRendir.forEach(function(x){if(x.mensajero===k)o[x.codigo]=true;});setSel(o);setRecibido('');setNota('');setFormaRec('Efectivo');setArchivos([]);}
  function marcarPeriodo(cli,p){var hoy=hoyCL(),rg;var pp=p||per;
    if(pp==='semana_ant'){var l=addD(lunes(hoy),-7);rg=[l,addD(l,6)];}else if(pp==='semana'){var l2=lunes(hoy);rg=[l2,addD(l2,6)];}else if(pp==='mes_ant'){var d=new Date(hoy.slice(0,4),+hoy.slice(5,7)-2,1);rg=[ymd(d),ymd(new Date(d.getFullYear(),d.getMonth()+1,0))];}else{rg=[ymd(new Date(hoy.slice(0,4),+hoy.slice(5,7)-1,1)),hoy];}
    var o={};porLiquidar.forEach(function(x){if(x.cliente===cli&&x.fecha>=rg[0]&&x.fecha<=rg[1]&&!bloq(x))o[x.codigo]=true;});setSel(o);}
  function elegirCli(k){if(k!==selCli)setArchL([]);setSelCli(k);setNota('');marcarPeriodo(k);}
  function irTab(k){setTab(k);setSel({});
    if(k==='rendir'&&!selMen&&porMen[0])elegirMen(porMen[0].men);else if(k==='rendir'&&selMen)elegirMen(selMen);
    if(k==='liquidar'&&!selCli&&porCli[0])elegirCli(porCli[0].cli);else if(k==='liquidar'&&selCli)elegirCli(selCli);}
  useEffect(function(){if(pend&&tab==='rendir'&&(!selMen||!porMen.some(function(m){return m.men===selMen;}))){if(porMen[0])elegirMen(porMen[0].men);else setSelMen('');}},[pend]);

  async function rendir(){var items=porRendir.filter(function(x){return x.mensajero===selMen&&sel[x.codigo];});if(!items.length){toast('Marca los paquetes que está rindiendo');return;}
    if(!formaRec){toast('Indica cómo lo entrega: efectivo o transferencia');return;}
    if(formaRec!==FORMA_SIN_RESPALDO&&!archivos.length){toast(formaRec==='Efectivo'?'Adjunta la foto del efectivo recibido':'Adjunta el comprobante de la transferencia');return;}
    if(items.length>1&&archivos.some(function(f){return !f.__cod;})){toast('Indica a qué paquete corresponde cada comprobante (o "Todos los paquetes")');return;}
    var esp=totMano(items),rec=recibido===''?esp:+String(recibido).replace(/\D/g,'');setBusy(true);var cf=await carpetaParaEmitir(toast);var w=cf.pidio?null:window.open('','_blank');
    var r=await db.rpc('crear_rendicion_cobro',{p:{mensajero:selMen,codigos:items.map(function(x){return x.codigo;}),total_esperado:esp,monto_recibido:rec,forma_recibo:formaRec,nota:nota,detalle:items}});
    setBusy(false);if(r.error){if(w)w.close();toast('No se pudo registrar: '+r.error.message);return;}
    var g=await db.from('rendiciones_cobro').select('*').eq('id',r.data).single();
    if(g.data&&archivos.length){try{var cp=await subirComprobantes('ren',g.data,archivos);if(cp)g.data.comprobantes=cp;}catch(e){toast(e.message);}}
    var dn='';if(g.data){if(w)await verActa('ren',g.data,w);dn=cf.raiz?await guardarSeguro(cf.raiz,'ren',g.data):' · no se guardó en la carpeta (puedes usar Descargar)';}
    toast('Rendición '+(g.data&&g.data.numero)+' registrada'+dn);setSel({});setRecibido('');setNota('');setArchivos([]);setFormaRec('');setSelMen('');cargar();}
  async function liquidar(){var rg=rangoPer();var items=porLiquidar.filter(function(x){return x.cliente===selCli&&sel[x.codigo]&&!bloq(x);});if(!items.length){toast('Marca los paquetes a liquidar');return;}
    var total=tot(items),directo=tot(items.filter(function(x){return destinoDe(x)==='cliente';}));var dsc=+String(descM||'').replace(/\D/g,'')||0;
    if(dsc>total-directo){toast('El descuento no puede ser mayor a lo que se le transfiere ('+money(total-directo)+')');return;}if(dsc&&!descC.trim()){toast('Escribe el concepto de la deuda que descuentas');return;}
    if(total-directo-dsc>0&&!archL.length){toast('Falta el comprobante de la transferencia a '+selCli+'. Adjúntalo para poder liquidar');return;}setBusy(true);var cf=await carpetaParaEmitir(toast);var w=cf.pidio?null:window.open('','_blank');
    var r=await db.rpc('crear_liquidacion_cobro',{p:{cliente:selCli,desde:rg[0],hasta:rg[1],codigos:items.map(function(x){return x.codigo;}),total_cobrado:total,directo_cliente:directo,a_transferir:total-directo-dsc,nota:nota,detalle:items,descuento:dsc,descuento_concepto:descC.trim(),descuento_desde:dsc?descMes+'-01':'',descuento_hasta:dsc?finMes(descMes):''}});
    setBusy(false);if(r.error){if(w)w.close();toast('No se pudo emitir: '+r.error.message);return;}
    var g=await db.from('liquidaciones_cobro').select('*').eq('id',r.data).single();
    var sinCap='';if(g.data&&archL.length){try{var cpl=await subirComprobantes('liq',g.data,archL);if(cpl)g.data.comprobantes=cpl;}catch(e){sinCap=e.message||'error de conexión';}}setArchL([]);
    var dn='';if(g.data){if(w)await verActa('liq',g.data,w);dn=cf.raiz?await guardarSeguro(cf.raiz,'liq',g.data):' · no se guardó en la carpeta (puedes usar Descargar)';}
    toast(sinCap?'Liquidación '+g.data.numero+' emitida, pero el comprobante no se pudo subir ('+sinCap+'). Súbelo ahora':'Liquidación '+(g.data&&g.data.numero)+' emitida'+dn);if(sinCap)setModal({tipo:'liq',a:g.data,pagar:true});setSel({});setNota('');setDescM('');setDescC('');cargar();}
  function pagar(l){setModal({tipo:'liq',a:l,pagar:true});}
  function eliminar(tipo,a){if(!window.confirm('Eliminar '+a.numero+'? Los paquetes vuelven a quedar pendientes.'))return;db.rpc('eliminar_acta_cobro',{p_tipo:tipo,p_id:a.id}).then(function(r){if(r.error){toast(r.error.message);return;}toast(a.numero+' eliminada');cargar();});}
  function toggle(c){var o=Object.assign({},sel);o[c]=!sel[c];setSel(o);}

  if(pend==null)return caja({textAlign:'center',padding:40},h('div',{style:{color:K.sub,fontWeight:700}},'Cargando…'));

  // ── Cabecera + los 3 pasos (son también las pestañas) ──
  var paso=function(k,n,t,monto,det,alerta){var on=tab===k;return h('button',{key:k,type:'button',onClick:function(){irTab(k);},style:{textAlign:'left',cursor:'pointer',fontFamily:'inherit',color:K.txt,
      borderRadius:16,padding:'13px 15px',background:on?'linear-gradient(180deg,rgba(232,199,102,.18),rgba(232,199,102,.06))':'rgba(255,255,255,.04)',border:'1px solid '+(on?'#e8c766':K.bd),boxShadow:on?'0 0 0 3px rgba(232,199,102,.12)':'none'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:9}},h('span',{style:{width:28,height:28,borderRadius:8,display:'grid',placeItems:'center',fontFamily:'Bebas Neue',fontSize:19,background:on?'#e8c766':'rgba(255,255,255,.1)',color:on?'#1a1d13':K.txt}},n),
      h('span',{style:{fontWeight:900,fontSize:16,color:'#fff'}},t),alerta&&h('span',{style:{marginLeft:'auto'}},alerta)),
    h('div',{style:{fontFamily:'Bebas Neue',fontSize:32,lineHeight:1,marginTop:8,color:on?'#f7dd8c':K.txt}},monto),
    h('div',{style:{fontSize:13,fontWeight:700,color:K.sub,marginTop:3}},det));};
  var cabecera=caja({marginBottom:14},
    h('style',null,CSS),
    h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:12,flexWrap:'wrap',marginBottom:14}},
      h('div',null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:34,letterSpacing:2,lineHeight:1}},'CONTROL ',h('span',{style:{color:K.oro}},'POR COBRAR')),
        h('div',{style:{fontSize:12.5,fontWeight:700,color:K.sub,marginTop:4}},'El mensajero cobra al entregar → nos rinde a diario → pagamos al cliente semanal o mensual. Cada paso deja su acta.')),
      boton('Actualizar',cargar)),
    h('div',{className:'pc-pasos'},
      paso('rendir','1','Cobrar a mensajeros',money(totMano(porRendir)),porRendir.length?plural(porMen.length,'mensajero')+' · '+plural(porRendir.length,'paquete'):'Todos rindieron',atrasados.length?pill(atrasados.length+' atrasado'+(atrasados.length>1?'s':''),K.rojo):pill('Al día',K.verde)),
      paso('liquidar','2','Pagar a clientes',money(tot(porLiquidar.filter(function(x){return !bloqueadoLiq(x)&&destinoDe(x)!=='cliente';}))),porCli.length?plural(porCli.length,'cliente')+' por liquidar':'Nada por liquidar',liqPend.length?pill(liqPend.length+' sin pagar',K.ambar):null),
      paso('actas','3','Actas e informe del mes',String((rens||[]).filter(function(r){return String(r.fecha).slice(0,7)===mes;}).length+(liqs||[]).filter(function(l){return String(l.fecha).slice(0,7)===mes;}).length),'actas emitidas en '+MESES[+mes.slice(5,7)-1]),
      ccPuede()&&paso('conciliar','4','Conciliar con cartola','Banco','Pagos y transferencias contra la cartola')),
    sinDestino.length>0&&h('div',{style:{marginTop:12,padding:'9px 13px',borderRadius:12,background:'rgba(247,197,90,.1)',border:'1px solid rgba(247,197,90,.35)',fontSize:12.5,fontWeight:700,color:K.ambar}},
      plural(sinDestino.length,'transferencia')+' sin cuenta informada (cobradas antes de pedir el destino). Se tratan como "en su poder" hasta que el mensajero aclare.'));

  var cuerpo;
  // ── PASO 1: rendición del mensajero ──
  if(tab==='rendir'){
    var m=porMen.filter(function(x){return x.men===selMen;})[0];
    var lista=caja({padding:'14px'},titulo('¿Quién debe rendir?','Primero los más atrasados'),
      porMen.length===0?h('div',{style:{padding:'20px 6px',color:K.verde,fontWeight:800}},'Nadie tiene cobros pendientes. Todo rendido.'):
      h('div',{style:{display:'flex',flexDirection:'column',gap:6}},porMen.map(function(x){var on=x.men===selMen;var col=x.maxDias>=2?K.rojo:x.maxDias===1?K.ambar:K.verde;
        return h('div',{key:x.men,className:'pc-it',onClick:function(){elegirMen(x.men);},style:{display:'flex',alignItems:'center',gap:10,padding:'9px 10px',borderRadius:12,cursor:'pointer',
          background:on?K.filaOn:K.fila,border:'1px solid '+(on?'#e8c766':'transparent'),borderLeft:'3px solid '+col}},
          avatar(x.men,on?'#e8c766':null),
          h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:800,fontSize:13.5,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},tit(x.men)),
            h('div',{style:{fontSize:11.5,fontWeight:700,color:K.sub}},plural(x.n,'paquete'))),
          h('div',{style:{textAlign:'right'}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:21,lineHeight:1}},money(x.total)),x.trans>0&&h('div',{style:{fontSize:10.5,fontWeight:800,color:'#7fb2ff'}},'+ '+money(x.trans)+' transf. a verificar'),h('div',{style:{marginTop:3}},diasPill(x.maxDias))));})));
    var detalle;
    if(!m)detalle=caja({padding:'40px 20px',textAlign:'center'},h('div',{style:{color:K.sub,fontWeight:700}},porMen.length?'Elige un mensajero de la lista.':'Cuando un mensajero cobre un paquete aparecerá aquí.'));
    else{var selI=m.items.filter(function(x){return sel[x.codigo];});var esp=totMano(selI);var rec=recibido===''?esp:+recibido;var dif=rec-esp;var todos=selI.length===m.items.length;
      var grupos={};m.items.forEach(function(x){var k=String(x.cobro_at?new Date(x.cobro_at).toLocaleDateString('en-CA',{timeZone:'America/Santiago'}):x.fecha);(grupos[k]=grupos[k]||[]).push(x);});
      detalle=caja({padding:'16px 18px'},
        h('div',{style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',paddingBottom:12,borderBottom:'1px solid '+K.bd}},avatar(m.men,'#e8c766'),
          h('div',{style:{flex:1,minWidth:180}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,letterSpacing:1.2,lineHeight:1}},tit(m.men)),h('div',{style:{fontSize:12.5,fontWeight:700,color:K.sub,marginTop:3}},'Tiene en su poder '+plural(m.n,'cobro')+(m.maxDias>=1?' · el más antiguo de hace '+plural(m.maxDias,'día'):' · todos de hoy'))),
          h('div',{style:{textAlign:'right'}},eti('Debe entregar en mano'),h('div',{style:{fontFamily:'Bebas Neue',fontSize:40,lineHeight:1,color:'#f7dd8c'}},money(m.total)),m.trans>0&&h('div',{style:{fontSize:12,fontWeight:800,color:'#7fb2ff',marginTop:2}},'+ '+money(m.trans)+' en transferencias a verificar'))),
        // Paso a: revisar paquetes
        h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,margin:'14px 0 8px'}},
          h('div',{style:{display:'flex',alignItems:'center',gap:8}},h('span',{style:{fontFamily:'Bebas Neue',fontSize:19,color:'#1a1d13',background:'#f7dd8c',borderRadius:7,padding:'2px 9px'}},'A'),h('b',{style:{fontSize:17,color:'#fff',letterSpacing:.2}},'Revisa los paquetes que te entrega'),h('span',{style:{fontSize:12,color:K.sub,fontWeight:700}},selI.length+' de '+m.items.length+' marcados')),
          h('button',{type:'button',onClick:function(){var o={};m.items.forEach(function(x){o[x.codigo]=!todos;});setSel(o);},style:{background:'none',border:'none',color:K.oro,fontWeight:800,fontSize:12.5,cursor:'pointer',fontFamily:'inherit'}},todos?'Desmarcar todos':'Marcar todos')),
        h('div',{style:{display:'flex',flexDirection:'column',gap:4}},Object.keys(grupos).sort().map(function(g){var dd=diasDesde(g+'T12:00:00');
          return h('div',{key:g},h('div',{style:{fontSize:11,fontWeight:900,letterSpacing:1,color:K.dim,textTransform:'uppercase',margin:'6px 2px 4px'}},'Cobrado el '+dmy(g)+(dd>=1?' · hace '+plural(dd,'día'):' · hoy')),
            grupos[g].map(function(x){var on=!!sel[x.codigo];var sinInf=!x.cobro_forma||(x.cobro_forma==='transferencia'&&!x.cobro_destino);
              return h('div',{key:x.codigo,className:'pc-it pc-fila',onClick:function(){toggle(x.codigo);},style:{padding:'9px 11px',borderRadius:10,cursor:'pointer',background:on?K.filaOn:K.fila,border:'1px solid '+(on?'rgba(232,199,102,.35)':'transparent'),opacity:on?1:.6,marginBottom:4}},
                tick(on),
                h('div',{style:{minWidth:0}},h('div',{style:{fontFamily:'JetBrains Mono, monospace',fontWeight:700,fontSize:12.5}},x.codigo),h('div',{style:{fontSize:11.5,color:K.sub,fontWeight:700,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},x.cliente||'—')),
                // 20-12-2026: más datos para que Yohana gestione: mensajero, comuna, fechas y días sin rendir
                h('div',{className:'pc-x',style:{minWidth:0}},h('div',{className:'pc-lb'},'Mensajero'),h('div',{style:{fontSize:13,fontWeight:800,color:'#fff',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},tit(x.mensajero)),h('div',{style:{fontSize:11,color:K.sub,fontWeight:700,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},tit(x.comuna||''))),
                h('div',{className:'pc-x',style:{minWidth:0}},h('div',{className:'pc-lb'},'Destinatario'),h('div',{style:{fontSize:12.5,fontWeight:700,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},tit(x.destinatario||'—'))),
                (function(){var fe=x.cobro_at?new Date(x.cobro_at):null;var hr=fe?fe.toLocaleTimeString('es-CL',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit'}):'';var fd=fe?fe.toLocaleDateString('en-CA',{timeZone:'America/Santiago'}):'';var dsr=diasDesde(x.cobro_at);
                  return h('div',{className:'pc-x',style:{minWidth:0,fontSize:11.5,fontWeight:700,lineHeight:1.45}},
                    h('div',null,h('span',{className:'pc-lb'},'Llegó '),h('span',{style:{color:K.txt}},dmy(x.fecha))),
                    h('div',null,h('span',{className:'pc-lb'},'Entregó '),h('span',{style:{color:K.txt}},fd?dmy(fd)+' · '+hr:'—')),
                    dsr!=null?h('div',{style:{color:dsr>=2?K.rojo:dsr===1?K.ambar:K.verde,fontWeight:900}},dsr<=0?'Cobrado hoy':'Sin rendir hace '+plural(dsr,'día')):null);})(),
                h('div',{className:'pc-x'},sinInf?pill(x.cobro_forma==='transferencia'?'Transferencia sin cuenta':'Forma sin informar',K.ambar,'rgba(247,197,90,.1)'):(x.cobro_cuenta||destinoDe(x))==='transpgso'?pill('Dice: transf. a TransPgso','#7fb2ff','rgba(31,95,168,.18)'):(x.cobro_cuenta||destinoDe(x))==='cliente'?pill('Dice: transf. al cliente','#7fe0a8','rgba(31,107,64,.18)'):pill(formaTxt(x),K.sub)),
                h('div',{style:{fontFamily:'Bebas Neue',fontSize:21,textAlign:'right'}},money(valor(x))),botonEvi(x.codigo,(evi[x.codigo]||[]).length,function(c){setModalEv({codigo:c,info:tit(x.destinatario||'')+' · '+money(valor(x))});},(nts[x.codigo]||[]).length),botonVer(x.codigo));}));})),
        // Paso b: confirmar monto y forma
        h('div',{style:{display:'flex',alignItems:'center',gap:8,margin:'18px 0 10px'}},h('span',{style:{fontFamily:'Bebas Neue',fontSize:19,color:'#1a1d13',background:'#f7dd8c',borderRadius:7,padding:'2px 9px'}},'B'),h('b',{style:{fontSize:17,color:'#fff',letterSpacing:.2}},'Confirma cuánto te entregó y cómo')),
        h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(290px,1fr))',gap:12}},
          h('label',{style:{display:'flex',flexDirection:'column',gap:6}},eti('Monto recibido'),h('input',{value:recibido===''?'':Number(recibido).toLocaleString('es-CL'),placeholder:money(esp),inputMode:'numeric',onChange:function(e){setRecibido(e.target.value.replace(/\D/g,''));},style:Object.assign({},inp,{fontSize:18,fontFamily:'Bebas Neue',letterSpacing:1})}),
            h('span',{style:{fontSize:11.5,color:K.dim,fontWeight:700}},'Déjalo vacío si entregó exacto')),
          h('div',{style:{display:'flex',flexDirection:'column',gap:6}},eti('Cómo lo entrega (obligatorio)'),h('div',{className:'pc-seg',style:{display:'flex',gap:6,flexWrap:'wrap'}},[['Efectivo','Efectivo'],['Transferencia a TransPgso','Transf. a TransPgso'],['Transferencia directa al cliente','Pagó directo al cliente'],['Descuento en su pago','Desc. en su pago']].map(function(o){var on=formaRec===o[0];
            return h('button',{key:o[0],type:'button',onClick:function(){setFormaRec(o[0]);},style:{padding:'10px 8px',borderRadius:10,fontWeight:800,fontSize:12.5,cursor:'pointer',fontFamily:'inherit',border:'1px solid '+(on?'#e8c766':'rgba(255,255,255,.14)'),background:on?'rgba(232,199,102,.18)':'rgba(0,0,0,.2)',color:on?'#f7dd8c':K.sub}},o[1]);}))),
          h('label',{style:{display:'flex',flexDirection:'column',gap:6,gridColumn:'1 / -1'}},eti('Observación (opcional)'),h('input',{value:nota,onChange:function(e){setNota(e.target.value);},placeholder:'Ej: faltó un billete, lo trae mañana',style:inp}))),
        h('div',{style:{marginTop:12}},eti(formaRec==='Transferencia directa al cliente'?'Comprobante del pago al cliente (obligatorio)':formaRec==='Transferencia a TransPgso'?'Comprobante de la transferencia del mensajero (obligatorio)':formaRec==='Efectivo'?'Foto del efectivo recibido (obligatorio)':formaRec===FORMA_SIN_RESPALDO?'Respaldo (opcional)':'Respaldo (obligatorio)'),h(SelectorArchivos,{archivos:archivos,setArchivos:setArchivos,paquetes:porRendir.filter(function(x){return x.mensajero===selMen&&sel[x.codigo];}).map(function(x){return {codigo:x.codigo,monto:valor(x)};}),texto:formaRec==='Transferencia directa al cliente'?'Adjunta la transferencia que el mensajero hizo directo al vendedor':formaRec==='Transferencia a TransPgso'?'Adjunta la transferencia que el mensajero hizo a TransPgso':'Foto del efectivo recibido u otro respaldo'}),
          h('div',{style:{fontSize:11.5,color:K.dim,marginTop:6,fontWeight:700}},formaRec==='Transferencia directa al cliente'?'Estos paquetes quedan como pagados directo al cliente y no se le vuelven a transferir en la liquidación.':'El comprobante del pago de TransPgso al cliente se adjunta después, en el paso Liquidar.')),
        // Paso c: emitir
        h('div',{style:{marginTop:16,padding:'14px 16px',borderRadius:14,background:'rgba(0,0,0,.25)',border:'1px solid '+K.bdOro,display:'flex',alignItems:'center',gap:16,flexWrap:'wrap'}},
          h('div',null,eti('Recibes'),h('div',{style:{fontFamily:'Bebas Neue',fontSize:36,lineHeight:1,color:'#f7dd8c'}},money(rec))),
          h('div',{style:{flex:1,minWidth:160}},!selI.length?h('span',{style:{color:K.ambar,fontWeight:800,fontSize:13}},'Marca al menos un paquete'):dif===0?h('span',{style:{color:K.verde,fontWeight:800,fontSize:13.5}},'✓ Cuadra con '+plural(selI.length,'paquete')):
            h('span',{style:{color:dif<0?K.rojo:K.verde,fontWeight:800,fontSize:13.5}},(dif<0?'Faltan ':'Sobran ')+money(Math.abs(dif))+' · quedará anotado en el acta')),
          boton(busy?'Registrando…':(!formaRec?'Elige cómo lo entrega':(formaRec!==FORMA_SIN_RESPALDO&&!archivos.length)?'Falta el respaldo':'Registrar y emitir acta'),rendir,'prim',busy||!selI.length||!formaRec||(formaRec!==FORMA_SIN_RESPALDO&&!archivos.length),{padding:'13px 22px',fontSize:14.5})));}
    cuerpo=h('div',{className:'pc-md'},lista,detalle);}
  // ── PASO 2: liquidación al cliente ──
  else if(tab==='conciliar'&&ccPuede()){cuerpo=h(ConciliarCobros,{rens:rens,liqs:liqs,toast:toast});}
  else if(tab==='liquidar'){
    var c=porCli.filter(function(x){return x.cli===selCli;})[0];var rg=rangoPer();
    var listaC=caja({padding:'14px'},titulo('¿A quién le pagamos?','Lo cobrado a sus destinatarios'),
      porCli.length===0?h('div',{style:{padding:'20px 6px',color:K.verde,fontWeight:800}},'No hay cobros pendientes de liquidar.'):
      h('div',{style:{display:'flex',flexDirection:'column',gap:6}},porCli.map(function(x){var on=x.cli===selCli;
        return h('div',{key:x.cli,className:'pc-it',onClick:function(){elegirCli(x.cli);},style:{display:'flex',alignItems:'center',gap:10,padding:'9px 10px',borderRadius:12,cursor:'pointer',background:on?K.filaOn:K.fila,border:'1px solid '+(on?'#e8c766':'transparent')}},
          avatar(x.cli,on?'#e8c766':null),
          h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:800,fontSize:13.5,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},x.cli),
            h('div',{style:{fontSize:11.5,fontWeight:700,color:x.sinRendir?K.ambar:K.sub}},plural(x.n,'paquete')+(x.sinRendir?' · '+x.sinRendir+' sin rendir':''))),
          h('div',{style:{fontFamily:'Bebas Neue',fontSize:21}},money(x.total-x.directo)));})),
      liqPend.length>0&&h('div',{style:{marginTop:14,paddingTop:12,borderTop:'1px solid '+K.bd}},eti('Por pagar · falta registrar la transferencia'),
        h('div',{style:{display:'flex',flexDirection:'column',gap:6,marginTop:8}},liqPend.slice(0,8).map(function(l){return h('div',{key:l.id,style:{display:'flex',alignItems:'center',gap:8,padding:'8px 10px',borderRadius:10,background:K.fila}},
          h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:800,fontSize:12.5}},l.cliente),h('div',{style:{fontSize:11,color:K.sub,fontFamily:'JetBrains Mono, monospace'}},l.numero)),
          h('b',{style:{fontSize:13}},money(l.a_transferir)),boton('Registrar pago',function(){pagar(l);},null,false,{padding:'5px 9px',fontSize:11.5}));}))));
    var detalleC;
    if(!c)detalleC=caja({padding:'40px 20px',textAlign:'center'},h('div',{style:{color:K.sub,fontWeight:700}},porCli.length?'Elige un cliente de la lista.':'Cuando haya cobros entregados aparecerán aquí.'));
    else{var itemsC=porLiquidar.filter(function(x){return x.cliente===selCli;}).sort(function(a,b){return a.fecha<b.fecha?-1:1;});var selL=itemsC.filter(function(x){return sel[x.codigo]&&!bloq(x);});
      var dscL=+String(descM||'').replace(/\D/g,'')||0;var totL=tot(selL),dirL=tot(selL.filter(function(x){return destinoDe(x)==='cliente';}));var sinRen=selL.filter(function(x){return !x.rendicion_id&&destinoDe(x)==='mensajero';}).length;var todosC=itemsC.length&&selL.length===itemsC.length;
      // 01-01-2027: no se liquida sin el comprobante (salvo que no haya nada que transferir).
      var faltaCapL=selL.length>0&&totL-dirL-dscL>0&&!archL.length;
      detalleC=caja({padding:'16px 18px'},
        h('div',{style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',paddingBottom:12,borderBottom:'1px solid '+K.bd}},avatar(c.cli,'#e8c766'),
          h('div',{style:{flex:1,minWidth:180}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,letterSpacing:1.2,lineHeight:1}},c.cli),h('div',{style:{fontSize:12.5,fontWeight:700,color:K.sub,marginTop:3}},plural(c.n,'cobro')+' pendiente'+(c.n>1?'s':'')+' de liquidar')),
          h('div',{style:{textAlign:'right'}},eti('Pendiente total'),h('div',{style:{fontFamily:'Bebas Neue',fontSize:40,lineHeight:1,color:'#f7dd8c'}},money(c.total-c.directo)))),
        h('div',{style:{display:'flex',alignItems:'center',gap:8,margin:'14px 0 8px'}},h('span',{style:{fontFamily:'Bebas Neue',fontSize:19,color:'#1a1d13',background:'#f7dd8c',borderRadius:7,padding:'2px 9px'}},'A'),h('b',{style:{fontSize:17,color:'#fff',letterSpacing:.2}},'Elige qué período le pagas')),
        h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}},[['semana_ant','Semana pasada'],['semana','Esta semana'],['mes_ant','Mes pasado'],['mes','Este mes']].map(function(o){var on=per===o[0];
            return h('button',{key:o[0],type:'button',onClick:function(){setPer(o[0]);marcarPeriodo(selCli,o[0]);},style:{padding:'9px 13px',borderRadius:10,fontWeight:800,fontSize:12.5,cursor:'pointer',fontFamily:'inherit',border:'1px solid '+(on?'#e8c766':'rgba(255,255,255,.14)'),background:on?'rgba(232,199,102,.18)':'rgba(0,0,0,.2)',color:on?'#f7dd8c':K.sub}},o[1]);}),
          h('span',{style:{fontSize:12.5,color:K.sub,fontWeight:700,marginLeft:4}},dmy(rg[0])+' al '+dmy(rg[1]))),
        // 24-11-2026: lista agrupada por dónde está el dinero, para que sea claro qué se paga.
        (function(){var rgP=rangoPer();var dondeDe=function(x){if(bloqueadoLiq(x))return 'men';return destinoDe(x)==='cliente'?'cliente':(x.rendicion_id||destinoDe(x)==='transpgso')?'tp':'men';};
          var GR=[['tp','Dinero en TransPgso · listo para transferir','El mensajero ya nos rindió este dinero.',K.azul],
                  ['men','Falta la gestión de Yohana','Todavía no pasa por el paso 1: el mensajero no ha rendido o Yohana no ha confirmado la transferencia directa.',K.ambar],
                  ['cliente','El cliente ya lo recibió directo','El destinatario le pagó directo al cliente. Se incluye solo para dejar registro: no se transfiere.',K.verde]];
          var nRev=itemsC.filter(function(x){return bloqBanco(x);}).length;
          return h('div',null,
            h('div',{style:{marginTop:14,padding:'10px 14px',borderRadius:12,display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',border:'1px solid '+(nRev?K.rojo+'66':K.bd),background:nRev?'rgba(229,115,115,.08)':'rgba(0,0,0,.18)'}},
              h('div',{style:{flex:1,minWidth:220}},h('div',{style:{fontWeight:900,fontSize:13}},bancoHasta?'Cartola cargada hasta el '+dmy(bancoHasta):'No hay cartola cargada'),
                h('div',{style:{fontSize:11.5,fontWeight:700,color:K.sub,marginTop:2}},nRev?nRev+' transferencia'+(nRev>1?'s':'')+' sin confirmar en la cartola: no se pueden liquidar hasta subir la cartola o revisarlas en Conciliación.':'Primero sube la cartola: el efectivo se liquida directo y cada transferencia se busca sola en la cartola.')),
              ccPuede()&&boton('Subir cartola / revisar',function(){setTab('conciliar');},nRev?'prim':null)),
            h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,margin:'16px 0 4px',flexWrap:'wrap'}},
              h('div',{style:{display:'flex',alignItems:'center',gap:8}},h('span',{style:{fontFamily:'Bebas Neue',fontSize:19,color:'#1a1d13',background:'#f7dd8c',borderRadius:7,padding:'2px 9px'}},'B'),h('b',{style:{fontSize:17,color:'#fff',letterSpacing:.2}},'Marca los envíos que entran en esta liquidación'),h('span',{style:{fontSize:12,color:K.sub,fontWeight:700}},selL.length+' de '+itemsC.length+' marcados')),
              h('button',{type:'button',onClick:function(){var o={};itemsC.forEach(function(x){o[x.codigo]=!todosC&&!bloq(x);});setSel(o);},style:{background:'none',border:'none',color:K.oro,fontWeight:800,fontSize:12.5,cursor:'pointer',fontFamily:'inherit'}},todosC?'Desmarcar todos':'Marcar todos')),
            h('div',{style:{fontSize:12,color:K.sub,fontWeight:600,marginBottom:10}},'El período de arriba marca solo los envíos de esas fechas. Puedes marcar o desmarcar cualquiera tocándolo.'),
            GR.map(function(g){var its=itemsC.filter(function(x){return dondeDe(x)===g[0];});if(!its.length)return null;var marc=its.filter(function(x){return sel[x.codigo];});var todosG=marc.length===its.length;var lock=g[0]==='men';
              return h('div',{key:g[0],style:{marginBottom:12,borderRadius:14,border:'1px solid '+g[3]+'44',background:'rgba(0,0,0,.14)',overflow:'hidden'}},
                h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',padding:'10px 12px',borderBottom:'1px solid '+g[3]+'33',background:g[3]+'14'}},
                  h('span',{style:{width:10,height:10,borderRadius:'50%',background:g[3],flexShrink:0}}),
                  h('div',{style:{flex:1,minWidth:200}},h('div',{style:{fontWeight:900,fontSize:13.5,color:g[3]}},g[1]+' · '+plural(its.length,'envío')),h('div',{style:{fontSize:11.5,color:K.sub,fontWeight:700}},lock?'Solo informativo: no se puede liquidar. Primero Yohana debe gestionarlo en el paso 1 (rendición del mensajero o transferencia directa confirmada, con su respaldo).':g[2])),
                  h('div',{style:{textAlign:'right'}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,lineHeight:1}},money(tot(its))),h('div',{style:{fontSize:11,color:K.sub,fontWeight:700}},marc.length+' marcados')),
                  lock?h('span',{style:{fontSize:11.5,fontWeight:900,color:g[3],border:'1px solid '+g[3]+'66',borderRadius:8,padding:'5px 9px'}},'Bloqueado'):h('button',{type:'button',onClick:function(){var o=Object.assign({},sel);its.forEach(function(x){o[x.codigo]=!todosG&&!bloq(x);});setSel(o);},style:{background:'none',border:'1px solid '+g[3]+'66',borderRadius:8,padding:'5px 9px',color:g[3],fontWeight:800,fontSize:11.5,cursor:'pointer',fontFamily:'inherit'}},todosG?'Quitar todos':'Marcar todos')),
                h('div',{className:'pc-fila2',style:{padding:'8px 17px 0',fontSize:10,fontWeight:900,letterSpacing:1.2,textTransform:'uppercase',color:K.dim}},h('span',null),h('span',null,'Código'),h('span',{className:'pc-x'},'Mensajero a cargo'),h('span',{className:'pc-x',style:{textAlign:'center'}},'Llegó a bodega'),h('span',{className:'pc-x',style:{textAlign:'center'}},'Entregado'),h('span',{className:'pc-x',style:{textAlign:'center'}},'Días'),h('span',{className:'pc-x',style:{textAlign:'center'}},'Rendido'),h('span',{className:'pc-x'},'Estado'),h('span',{style:{textAlign:'right'}},'Monto'),h('span',{className:'pc-x'},'Cómo pagó'),h('span',{className:'pc-x'},'Evidencia'),h('span',null)),
                h('div',{style:{display:'flex',flexDirection:'column',gap:3,padding:6}},its.map(function(x){var on=!!sel[x.codigo];var fuera=x.fecha<rgP[0]||x.fecha>rgP[1];var lock=g[0]==='men'||bloqBanco(x);
                  var rnd=x.rendicion_id&&(rens||[]).find(function(r){return r.id===x.rendicion_id;});var fRend=rnd?String(rnd.fecha||rnd.created_at||'').slice(0,10):(x.cobro_at&&destinoDe(x)!=='mensajero'?new Date(x.cobro_at).toLocaleDateString('en-CA',{timeZone:'America/Santiago'}):'');
                  return h('div',{key:x.codigo,className:'pc-it pc-fila2',onClick:function(){if(g[0]!=='men'&&bloqBanco(x)){okCartola(x);return;}if(lock)return;toggle(x.codigo);},style:{padding:'9px 11px',borderRadius:10,cursor:g[0]==='men'?'not-allowed':'pointer',background:on?K.filaOn:K.fila,border:'1px solid '+(on?'rgba(232,199,102,.4)':'transparent')}},
                    lock?h('div',{title:'Esperando rendición',style:{width:20,height:20,borderRadius:6,display:'grid',placeItems:'center',border:'1.5px dashed rgba(255,255,255,.3)',color:K.dim,fontSize:11,fontWeight:900}},'—'):tick(on),
                    h('div',{style:{minWidth:0}},h('div',{style:{fontFamily:'JetBrains Mono, monospace',fontWeight:700,fontSize:12.5}},x.codigo),h('div',{className:'pc-solo-movil',style:{fontSize:11.5,color:K.sub,fontWeight:700}},tit(x.mensajero))),
                    h('div',{className:'pc-x',title:tit(x.mensajero),style:{fontSize:13.5,fontWeight:800,color:'#fff',minWidth:0,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',textAlign:'left'}},tit(x.mensajero)),
                    h('div',{className:'pc-x pc-fecha',title:'Llegó a bodega'},dmy(x.fecha)),
                    // 19-12-2026: fecha de entrega y días: lo que tardó en entregarse (o lo que lleva en gestión si aún no)
                    (function(){var fe=x.cobro_at?new Date(x.cobro_at).toLocaleDateString('en-CA',{timeZone:'America/Santiago'}):'';return h('div',{className:'pc-x pc-fecha',title:'Entregado'},fe?dmy(fe):'—');})(),
                    (function(){var fl=String(x.fecha||'').slice(0,10);if(!fl)return h('div',{className:'pc-x'},'—');var fe=x.cobro_at?new Date(x.cobro_at).toLocaleDateString('en-CA',{timeZone:'America/Santiago'}):hoyCL();
                      var dd=Math.max(0,Math.round((new Date(fe+'T12:00:00')-new Date(fl+'T12:00:00'))/864e5));var c=dd<=1?K.verde:dd<=3?'#f7dd8c':K.rojo;
                      return h('div',{className:'pc-x',title:x.cobro_at?'Tardó '+dd+(dd===1?' día':' días')+' en entregarse':'Lleva '+dd+(dd===1?' día':' días')+' en gestión',style:{textAlign:'center',fontFamily:'Bebas Neue',fontSize:19,color:c,lineHeight:1}},dd,h('div',{style:{fontFamily:'Inter,sans-serif',fontSize:9,fontWeight:800,letterSpacing:.6,color:K.dim,textTransform:'uppercase'}},x.cobro_at?'tardó':'en gestión'));})(),
                    destinoDe(x)!=='mensajero'&&!x.rendicion_id?h('div',{className:'pc-x',title:destinoDe(x)==='cliente'?'El destinatario le pagó directo al cliente':'El destinatario transfirió directo a TransPgso: no pasa por rendición',style:{textAlign:'center',fontSize:10.5,fontWeight:800,color:K.sub,lineHeight:1.2}},destinoDe(x)==='cliente'?'Pagó directo al cliente':'Transfirió directo'):h('div',{className:'pc-x pc-fecha',title:'Rendido',style:{color:fRend?(fRend.slice(0,10)!==String(x.fecha).slice(0,10)?'#f7dd8c':K.txt):K.dim}},fRend?dmy(fRend):'—'),
                    h('div',{className:'pc-x'},g[0]==='men'?pill('Esperando rendición',K.ambar):bloqBanco(x)?h('button',{type:'button',title:'Dar por buena esta transferencia y poder liquidarla',onClick:function(e){e.stopPropagation();okCartola(x);},style:{fontSize:11,fontWeight:900,color:'#1a1d13',background:'#f7dd8c',border:'none',borderRadius:999,padding:'4px 10px',cursor:'pointer',whiteSpace:'nowrap'}},'Marcar OK'):on?pill('Incluido',K.oro,'rgba(232,199,102,.12)'):fuera?pill('Fuera del período',K.dim):pill('No incluido',K.dim)),
                    h('div',{style:{fontFamily:'Bebas Neue',fontSize:21,textAlign:'right',color:g[0]==='cliente'?K.verde:K.txt}},money(valor(x))),h('div',{className:'pc-x'},chipPago(x)),h('div',{className:'pc-x'},botonEvi(x.codigo,(evi[x.codigo]||[]).length,function(c){setModalEv({codigo:c,info:tit(x.destinatario||'')+' · '+money(valor(x))});},(nts[x.codigo]||[]).length)),botonVer(x.codigo));})));}),
            itemsC.length===0&&h('div',{style:{color:K.sub,fontWeight:700,padding:10}},'Sin paquetes.'));})(),
        h('label',{style:{display:'flex',flexDirection:'column',gap:6,marginTop:14}},eti('Observación (opcional)'),h('input',{value:nota,onChange:function(e){setNota(e.target.value);},placeholder:'Ej: transferencia a cuenta Banco Estado',style:inp})),
        // 16-12-2026: descontar una deuda del cliente con TransPgso. Queda en el acta y como abono en Cobros a Clientes.
        h('div',{style:{marginTop:14,padding:'12px 14px',borderRadius:12,background:'rgba(0,0,0,.2)',border:'1px solid '+(dscL?K.bdOro:K.bd)}},eti('Descontar deuda del cliente (opcional)'),
          h('div',{style:{fontSize:11.5,fontWeight:700,color:K.sub,marginTop:4}},'Se resta de lo que le transferimos y queda como abono en Cobros a Clientes del mes que elijas.'),
          h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:10,marginTop:10}},
            h('label',{style:{display:'flex',flexDirection:'column',gap:6}},eti('Monto'),h('input',{value:descM===''?'':Number(descM).toLocaleString('es-CL'),placeholder:'$0',inputMode:'numeric',onChange:function(e){setDescM(e.target.value.replace(/\D/g,''));},style:inp})),
            h('label',{style:{display:'flex',flexDirection:'column',gap:6}},eti('Cobro del mes'),h('input',{type:'month',value:descMes,onChange:function(e){setDescMes(e.target.value);},style:Object.assign({},inp,{colorScheme:'dark'})})),
            h('label',{style:{display:'flex',flexDirection:'column',gap:6,gridColumn:'span 2'}},eti('Concepto'),h('input',{value:descC,maxLength:160,onChange:function(e){setDescC(e.target.value);},placeholder:'Ej: Servicio de envíos noviembre',style:inp}))),
          dscL>totL-dirL&&h('div',{style:{marginTop:8,fontSize:12,fontWeight:800,color:K.rojo}},'El descuento es mayor a lo que se le transfiere ('+money(totL-dirL)+').')),
        h('div',{style:{marginTop:12}},eti(faltaCapL?'Comprobante de la transferencia al cliente (obligatorio)':'Comprobante de la transferencia al cliente'),h(SelectorArchivos,{archivos:archL,setArchivos:setArchL,texto:'Foto o PDF de la transferencia; queda en la liquidación'}),faltaCapL&&h('div',{style:{marginTop:8,fontSize:12.5,fontWeight:800,color:K.ambar}},'Sin el comprobante no se puede emitir la liquidación.')),
        h('div',{style:{marginTop:16,padding:'14px 16px',borderRadius:14,background:'rgba(0,0,0,.25)',border:'1px solid '+K.bdOro,display:'flex',alignItems:'center',gap:18,flexWrap:'wrap'}},
          h('div',null,eti('Cobrado'),h('div',{style:{fontFamily:'Bebas Neue',fontSize:24,lineHeight:1}},money(totL))),
          h('div',{style:{color:K.dim,fontWeight:900}},'−'),
          h('div',null,eti('Ya lo recibió directo'),h('div',{style:{fontFamily:'Bebas Neue',fontSize:24,lineHeight:1,color:K.verde}},money(dirL))),
          dscL>0&&h('div',{style:{color:K.dim,fontWeight:900}},'−'),
          dscL>0&&h('div',null,eti('Descuento deuda'),h('div',{style:{fontFamily:'Bebas Neue',fontSize:24,lineHeight:1,color:K.ambar}},money(dscL))),
          h('div',{style:{color:K.dim,fontWeight:900}},'='),
          h('div',null,eti('Le transferimos'),h('div',{style:{fontFamily:'Bebas Neue',fontSize:36,lineHeight:1,color:'#f7dd8c'}},money(Math.max(0,totL-dirL-dscL)))),
          h('div',{style:{flex:1,minWidth:150,fontSize:12.5,fontWeight:800,color:sinRen?K.ambar:K.verde}},!selL.length?'Marca al menos un envío':sinRen?'Ojo: '+plural(sinRen,'envío')+' de esta liquidación aún lo tiene el mensajero':plural(selL.length,'envío')+' · todo el dinero ya está en TransPgso o con el cliente'),
          boton(busy?'Emitiendo…':faltaCapL?'Falta el comprobante':'Emitir liquidación',liquidar,'prim',busy||!selL.length||faltaCapL||dscL>totL-dirL||(dscL>0&&!descC.trim()),{padding:'13px 22px',fontSize:14.5})));}
    cuerpo=h('div',{className:'pc-md'},listaC,detalleC);}
  // ── PASO 3: actas e informe del mes ──
  else{var rensMes=(rens||[]).filter(function(r){return String(r.fecha).slice(0,7)===mes;});var liqMes=(liqs||[]).filter(function(l){return String(l.fecha).slice(0,7)===mes;});
    var resumenMes=(function(){var R={};rensMes.forEach(function(r){var k=r.mensajero;var o=R[k]=R[k]||{men:k,n:0,esp:0,rec:0};o.n+=(r.codigos||[]).length;o.esp+=+r.total_esperado;o.rec+=+r.monto_recibido;});return Object.keys(R).map(function(k){return R[k];}).sort(function(a,b){return b.rec-a.rec;});})();
    var sumR=rensMes.reduce(function(s,r){return s+(+r.monto_recibido||0);},0),sumL=liqMes.reduce(function(s,l){return s+(+l.a_transferir||0);},0),sumLp=liqMes.filter(function(l){return l.estado==='pagada';}).reduce(function(s,l){return s+(+l.a_transferir||0);},0);
    var kpi=function(l,v,d,col){return h('div',{style:{padding:'12px 14px',borderRadius:14,background:K.fila,border:'1px solid '+K.bd}},eti(l),h('div',{style:{fontFamily:'Bebas Neue',fontSize:30,lineHeight:1,marginTop:5,color:col||K.txt}},v),h('div',{style:{fontSize:12,fontWeight:700,color:K.sub,marginTop:2}},d));};
    var filaActa=function(a,liq){return h('div',{key:a.id,style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',padding:'10px 12px',borderRadius:12,background:K.fila,marginBottom:6}},
      h('span',{style:{fontFamily:'JetBrains Mono, monospace',fontWeight:700,fontSize:12.5,padding:'4px 9px',borderRadius:7,background:'rgba(232,199,102,.14)',border:'1px solid '+K.bdOro,color:K.oro}},a.numero),
      h('div',{style:{flex:1,minWidth:200}},h('div',{style:{fontWeight:800,fontSize:13.5}},liq?a.cliente:tit(a.mensajero)),h('div',{style:{fontSize:11.5,color:K.sub,fontWeight:700}},plural((a.codigos||[]).length,'paquete')+' · '+dmy(a.fecha)+(liq?' · período '+dmy(a.desde)+' al '+dmy(a.hasta):(a.forma_recibo?' · '+a.forma_recibo:'')))),
      h('div',{style:{fontFamily:'Bebas Neue',fontSize:22}},money(liq?a.a_transferir:a.monto_recibido)),
      liq&&(a.estado==='pagada'?pill('Pagada '+dmy(a.pagada_fecha),K.verde):pill('Por pagar',K.ambar)),
      boton('Ver / PDF',function(){verActa(liq?'liq':'ren',a);},'prim'),boton('Comprobantes'+((a.comprobantes||[]).length?' ('+a.comprobantes.length+')':''),function(){setModal({tipo:liq?'liq':'ren',a:a});}),boton('Excel',function(){excelActa(liq?'liq':'ren',a);}),boton('Descargar',function(){descargarActas([{tipo:liq?'liq':'ren',a:a}],toast);}),
      liq&&a.estado!=='pagada'&&boton('Registrar pago',function(){pagar(a);}),
      esLuis()&&!(liq&&a.estado==='pagada')&&boton('Eliminar',function(){eliminar(liq?'liquidacion':'rendicion',a);},'peligro'));};
    cuerpo=h('div',{style:{display:'flex',flexDirection:'column',gap:14}},
      caja(null,h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:14}},
          h('div',{style:{fontFamily:'Bebas Neue',fontSize:24,letterSpacing:1.3,flex:1}},'Informe de ',h('span',{style:{color:K.oro}},MESES[+mes.slice(5,7)-1]+' '+mes.slice(0,4))),
          h('input',{type:'month',value:mes,onChange:function(e){setMes(e.target.value);},style:Object.assign({},inp,{width:170,padding:'8px 10px',colorScheme:'dark'})}),
          boton('Descargar Excel del mes',function(){var ex=A.exportToExcel;if(!ex)return;ex('Por_cobrar_'+mes,[{name:'Rendiciones',headers:['Número','Fecha','Mensajero','Paquetes','A rendir','Recibido','Diferencia','Forma','Recibió'],rows:rensMes.map(function(r){return [r.numero,dmy(r.fecha),r.mensajero,(r.codigos||[]).length,+r.total_esperado,+r.monto_recibido,(+r.monto_recibido)-(+r.total_esperado),r.forma_recibo||'',r.recibido_por||''];})},
            {name:'Liquidaciones',headers:['Número','Fecha','Cliente','Desde','Hasta','Paquetes','Cobrado','Directo al cliente','A transferir','Estado','Pagada','Referencia'],rows:liqMes.map(function(l){return [l.numero,dmy(l.fecha),l.cliente,dmy(l.desde),dmy(l.hasta),(l.codigos||[]).length,+l.total_cobrado,+l.directo_cliente,+l.a_transferir,l.estado,l.pagada_fecha?dmy(l.pagada_fecha):'',l.pagada_ref||''];})}]);},'prim'),
          boton('Descargar actas del mes',function(){var L=rensMes.map(function(r){return {tipo:'ren',a:r};}).concat(liqMes.map(function(l){return {tipo:'liq',a:l};}));if(!L.length){toast('No hay actas en este mes');return;}descargarActas(L,toast);},null,!(rensMes.length+liqMes.length))),
        h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:10}},
          kpi('Rendido por mensajeros',money(sumR),plural(rensMes.length,'acta')+' de rendición','#f7dd8c'),
          kpi('Liquidado a clientes',money(sumL),plural(liqMes.length,'liquidación','liquidaciones')),
          kpi('Ya pagado',money(sumLp),'transferido a clientes',K.verde),
          kpi('Falta pagar',money(sumL-sumLp),'liquidaciones emitidas sin pagar',sumL-sumLp>0?K.ambar:K.verde))),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(380px,1fr))',gap:14,alignItems:'start'}},
        caja(null,titulo('Mensajeros en el mes','Lo que rindió cada uno y si cuadró'),resumenMes.length===0?h('div',{style:{color:K.sub,fontWeight:700}},'Sin rendiciones este mes.'):
          resumenMes.map(function(r){var d=r.rec-r.esp;return h('div',{key:r.men,style:{display:'flex',alignItems:'center',gap:10,padding:'8px 10px',borderRadius:10,background:K.fila,marginBottom:6}},avatar(r.men),
            h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontWeight:800,fontSize:13.5}},tit(r.men)),h('div',{style:{fontSize:11.5,color:K.sub,fontWeight:700}},plural(r.n,'paquete'))),
            h('div',{style:{textAlign:'right'}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:20}},money(r.rec)),d===0?pill('Cuadra',K.verde):pill((d<0?'Faltó ':'Sobró ')+money(Math.abs(d)),d<0?K.rojo:K.verde)));})),
        caja(null,titulo('Liquidaciones a clientes ('+liqMes.length+')','Lo que debemos transferir y lo ya pagado'),liqMes.length===0?h('div',{style:{color:K.sub,fontWeight:700}},'Ninguna este mes.'):liqMes.map(function(a){return filaActa(a,true);}))),
      caja(null,titulo('Actas de rendición ('+rensMes.length+')','Firmadas por cada mensajero al entregar lo cobrado'),rensMes.length===0?h('div',{style:{color:K.sub,fontWeight:700}},'Ninguna este mes.'):rensMes.map(function(a){return filaActa(a,false);})));}
  return h('div',{style:{color:K.txt}},cabecera,cuerpo,modal&&h(ModalComprobantes,{key:modal.a.id+modal.tipo,m:modal,toast:toast,onClose:function(){setModal(null);},onCambio:cargar}),modalEv&&h(ModalEvidencia,{key:modalEv.codigo,codigo:modalEv.codigo,info:modalEv.info,tipo:tab==='liquidar'?'pago':'cobro',toast:toast,onClose:function(){setModalEv(null);},onCambio:function(){var cs=(pend||[]).map(function(x){return x.codigo;});cargarEvidencias(cs).then(setEvi).catch(function(){});cargarNotas(cs).then(setNts).catch(function(){});}}));
}
window.PorCobrar=PorCobrar;
// 20-12-2026: el portal del cliente abre la liquidación completa con este mismo formato
window.__actaCobro={ver:verActa};
})();
