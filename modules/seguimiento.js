// Seguimiento de mensajeros (20-11-2026).
// El admin marca mensajeros desde Centro de control → En ruta ahora → Por mensajero (botón "Seguir").
// Cada 60 s se consulta seguimiento_mensajeros() y se avisa (aviso en pantalla + sonido + notificación del navegador) cuando:
//  - lleva X minutos sin entregar teniendo paquetes en ruta,
//  - su GPS no se actualiza hace X minutos,
//  - está detenido en el mismo lugar X minutos sin gestionar nada,
//  - acumula N gestiones seguidas sin entregar (reprogramado/cancelado),
//  - terminó su ruta.
// Lo que se sigue y los umbrales quedan guardados en este navegador. Solo lectura: no escribe nada en la base.
// 10-12-2026: medición de gestión en vivo (seguimiento_detalle: ritmo, tiempos, pausas, comunas, evidencia, cobros)
// y reporte de gestión (doc-pdf) al terminar el seguimiento, cuando el mensajero termina la ruta o con el botón Reporte.
(function(){
if(window.SegMens)return;
var A=window.__app||{},db=A.db,R=React,h=R.createElement;
var KEY='seg_mens_v1';
var DEF={sinEntrega:10,sinGps:10,quieto:15,racha:3,terminar:true,sonido:true};
function leer(){try{var o=JSON.parse(localStorage.getItem(KEY)||'{}');return {mens:Array.isArray(o.mens)?o.mens:[],cfg:Object.assign({},DEF,o.cfg||{}),desde:o.desde||{},dia:o.dia||null,al:Array.isArray(o.al)?o.al:[]};}catch(e){return {mens:[],cfg:Object.assign({},DEF),desde:{},al:[]};}}
var S=leer();
function guardar(){try{localStorage.setItem(KEY,JSON.stringify({mens:S.mens,cfg:S.cfg,desde:S.desde,dia:S.dia,al:(S.al||[]).slice(0,300)}));}catch(e){}}
var subs=[];function emit(){subs.forEach(function(f){try{f();}catch(e){}});}
function guardarAbierto(){try{localStorage.setItem('seg_mens_abierto',abierto?'1':'0');}catch(e){}}
var datos={},det={},alertas=(S.al||[]).slice(0,40),estadoAlerta={},posHist={},enRutaPrev={},timer=null,abierto=(function(){try{return localStorage.getItem('seg_mens_abierto')==='1';}catch(e){return false;}})();
function norm(n){return String(n||'').replace(/,\s*/g,' ').trim().toUpperCase();}
function tit(n){return String(n||'').toLowerCase().replace(/\b\w/g,function(c){return c.toUpperCase();});}
function minDesde(iso,ahora){if(!iso)return null;return Math.floor((ahora-new Date(iso).getTime())/60000);}
function distM(a,b){var R6=6371000,t=Math.PI/180;var dLa=(b.lat-a.lat)*t,dLo=(b.lng-a.lng)*t;var x=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(a.lat*t)*Math.cos(b.lat*t)*Math.sin(dLo/2)*Math.sin(dLo/2);return 2*R6*Math.asin(Math.sqrt(x));}
function hoy(){return new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}

function beep(){if(!S.cfg.sonido)return;try{var C=window.AudioContext||window.webkitAudioContext;if(!C)return;var c=window.__segAC||(window.__segAC=new C());[0,0.18].forEach(function(t,i){var o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=i?1046:784;g.gain.setValueAtTime(0.0001,c.currentTime+t);g.gain.exponentialRampToValueAtTime(0.25,c.currentTime+t+0.02);g.gain.exponentialRampToValueAtTime(0.0001,c.currentTime+t+0.16);o.connect(g);g.connect(c.destination);o.start(c.currentTime+t);o.stop(c.currentTime+t+0.18);});}catch(e){}}
function notificar(titulo,cuerpo,tipo,men){
  var a={id:Date.now()+Math.random(),t:Date.now(),titulo:titulo,cuerpo:cuerpo,tipo:tipo,men:men,visto:false};
  alertas.unshift(a);alertas=alertas.slice(0,40);S.al=[a].concat(S.al||[]).slice(0,300);guardar();beep();
  try{if(window.Notification&&Notification.permission==='granted'){var n=new Notification(titulo,{body:cuerpo,tag:'seg-'+men+'-'+tipo,icon:'logo.jpg'});n.onclick=function(){window.focus();abierto=true;emit();};}}catch(e){}
  toasts.push(a);setTimeout(function(){toasts=toasts.filter(function(x){return x!==a;});emit();},12000);emit();
}
var toasts=[];
function avisoUnaVez(men,tipo,activo,titulo,cuerpo){var k=men+'|'+tipo;if(activo){if(!estadoAlerta[k]){estadoAlerta[k]=true;notificar(titulo,cuerpo,tipo,men);}}else estadoAlerta[k]=false;}

function evaluar(d){
  var ahora=new Date(d.ahora||Date.now()).getTime(),m=d.mensajero,c=S.cfg,nom=tit(m);
  var desde=S.desde[m]?new Date(S.desde[m]).getTime():ahora;
  // posición
  if(d.lat!=null&&d.lng!=null&&d.gps_at){var L=posHist[m]=posHist[m]||[];var last=L[L.length-1];if(!last||last.at!==d.gps_at)L.push({lat:+d.lat,lng:+d.lng,at:d.gps_at,t:new Date(d.gps_at).getTime()});while(L.length>90)L.shift();}
  var enRuta=+d.en_ruta||0;
  // 1) sin entregar
  var refE=Math.max(d.ult_entrega?new Date(d.ult_entrega).getTime():0,desde);
  var minSinE=Math.floor((ahora-refE)/60000);
  avisoUnaVez(m,'sinEntrega',enRuta>0&&c.sinEntrega>0&&minSinE>=c.sinEntrega,nom+': '+minSinE+' min sin entregar','Tiene '+enRuta+' paquete'+(enRuta===1?'':'s')+' en ruta. Última entrega: '+(d.ult_entrega?new Date(d.ult_entrega).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'America/Santiago'}):'ninguna hoy')+'.');
  // 2) sin GPS
  var minGps=minDesde(d.gps_at,ahora);
  avisoUnaVez(m,'sinGps',enRuta>0&&c.sinGps>0&&(minGps==null||minGps>=c.sinGps),nom+': sin señal GPS',minGps==null?'No hay ubicación registrada hoy.':'Su ubicación no se actualiza hace '+minGps+' min.');
  // 3) detenido
  var quieto=false,minQ=0,L2=posHist[m]||[];
  if(enRuta>0&&c.quieto>0&&L2.length>=2){var fin=L2[L2.length-1];var ini=null;for(var i=L2.length-1;i>=0;i--){if(distM(L2[i],fin)>150)break;ini=L2[i];}
    if(ini){minQ=Math.floor((fin.t-ini.t)/60000);var gest=d.ult_gestion?new Date(d.ult_gestion).getTime():0;quieto=minQ>=c.quieto&&gest<ini.t&&(ahora-fin.t)<c.quieto*60000;}}
  avisoUnaVez(m,'quieto',quieto,nom+': detenido '+minQ+' min','Lleva '+minQ+' min en el mismo lugar sin gestionar paquetes.');
  // 4) racha sin entregar
  var u=Array.isArray(d.ultimas)?d.ultimas:[];var racha=0;for(var j=0;j<u.length;j++){if(u[j]==='entregado')break;racha++;}
  avisoUnaVez(m,'racha',c.racha>0&&racha>=c.racha,nom+': '+racha+' sin entregar seguidas','Sus últimas '+racha+' gestiones fueron reprogramadas o canceladas.');
  // 5) terminó
  if(c.terminar&&enRutaPrev[m]>0&&enRuta===0)notificar(nom+' terminó su ruta',(+d.entregados||0)+' entregados hoy · '+(+d.no_entregados||0)+' no entregados. Clic para ver el reporte de gestión.','fin',m);
  enRutaPrev[m]=enRuta;
  d._minSinE=enRuta>0?minSinE:null;d._minGps=minGps;d._racha=racha;d._quieto=quieto?minQ:0;
  d._alerta=enRuta>0&&((c.sinEntrega&&minSinE>=c.sinEntrega)||(c.sinGps&&(minGps==null||minGps>=c.sinGps))||quieto)||(c.racha&&racha>=c.racha);
}
function consultar(){
  if(!S.mens.length||!db)return;
  db.rpc('seguimiento_mensajeros',{p_mens:S.mens}).then(function(r){if(r.error||!Array.isArray(r.data))return;var nd={};r.data.forEach(function(d){evaluar(d);nd[d.mensajero]=d;});datos=nd;emit();},function(){});
  S.mens.forEach(function(m){db.rpc('seguimiento_detalle',{p_men:m}).then(function(r){if(r.error||!r.data)return;det[m]=r.data;det[m]._m=metricas(m,r.data);emit();},function(){});});
}
function arrancar(){if(timer)return;consultar();timer=setInterval(consultar,60000);}
function parar(){if(timer){clearInterval(timer);timer=null;}}
function pedirPermiso(){try{if(window.Notification&&Notification.permission==='default')Notification.requestPermission();}catch(e){}}

// ── Medición de gestión (10-12-2026) ──
var GEST={entregado:1,reprogramado:1,cancelado:1,en_bodega_fecha:1,siniestro:1};
var ESTL={entregado:'Entregado',reprogramado:'Reprogramado',cancelado:'Cancelado',en_bodega_fecha:'Por fecha de entrega',siniestro:'Siniestro',en_ruta:'En ruta',en_bodega:'En bodega',retorno:'Retorno',en_bodega_cancelado:'En bodega cancelado'};
function hm(t){return t?new Date(t).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'America/Santiago'}):'—';}
function dur(min){if(min==null||isNaN(min))return '—';min=Math.max(0,Math.round(min));return min<60?min+' min':Math.floor(min/60)+' h '+(min%60?(min%60)+' min':'');}
function pct(a,b){return b?Math.round(a*1000/b)/10:0;}
function clp(n){return '$'+Math.round(+n||0).toLocaleString('es-CL');}
function metricas(m,D){
  var ahora=new Date(D.ahora||Date.now()).getTime();var envs=D.envios||[];var E={};envs.forEach(function(e){E[e.codigo]=e;});
  var H=(D.hist||[]).map(function(x){return Object.assign({},x,{t:new Date(x.created_at).getTime()});}).sort(function(a,b){return a.t-b.t;});
  var G=H.filter(function(x){return GEST[x.estado]&&(!x.usuario||norm(x.usuario)===m);});
  var sal=H.filter(function(x){return x.estado==='en_ruta';});
  var salida=sal.length?sal[0].t:null,ultSalida=sal.length?sal[sal.length-1].t:null;
  var cnt={entregado:0,reprogramado:0,cancelado:0,en_bodega_fecha:0,siniestro:0};G.forEach(function(x){cnt[x.estado]++;});
  var ent=cnt.entregado,noEnt=G.length-ent;var enRuta=envs.filter(function(e){return e.estado==='en_ruta';}).length;
  var asign=envs.length;var primeraG=G.length?G[0].t:null,ultG=G.length?G[G.length-1].t:null,primeraE=null;G.some(function(x){if(x.estado==='entregado'){primeraE=x.t;return true;}return false;});
  var finRef=enRuta>0?ahora:(ultG||ahora);
  var minRuta=salida?(finRef-salida)/60000:null;
  var hActiva=primeraG?Math.max((finRef-primeraG)/3600000,1/60):0;
  var ritmoE=hActiva?ent/hActiva:0,ritmoG=hActiva?G.length/hActiva:0;
  var gaps=[];for(var i=1;i<G.length;i++)gaps.push({min:(G[i].t-G[i-1].t)/60000,de:G[i-1].t,a:G[i].t});
  if(enRuta>0&&ultG)gaps.push({min:(ahora-ultG)/60000,de:ultG,a:null,abierta:true});
  var gC=gaps.filter(function(g){return !g.abierta;});var prom=gC.length?gC.reduce(function(a,g){return a+g.min;},0)/gC.length:null;
  var mayor=gaps.reduce(function(a,g){return !a||g.min>a.min?g:a;},null);
  var pausas=gaps.filter(function(g){return g.min>=20;});
  var fin=null;if(enRuta>0&&ritmoG>0)fin=ahora+enRuta/ritmoG*3600000;
  var porHora={};G.forEach(function(x){var hh=new Date(x.t).toLocaleString('en-GB',{hour:'2-digit',hour12:false,timeZone:'America/Santiago'});var o=porHora[hh]=porHora[hh]||{e:0,n:0};if(x.estado==='entregado')o.e++;else o.n++;});
  var com={};envs.forEach(function(e){var k=e.comuna||'Sin comuna';var o=com[k]=com[k]||{tot:0,ent:0,ruta:0,no:0};o.tot++;if(e.estado==='entregado')o.ent++;else if(e.estado==='en_ruta')o.ruta++;else o.no++;});
  var cli={};envs.forEach(function(e){var k=e.cliente||'—';var o=cli[k]=cli[k]||{tot:0,ent:0};o.tot++;if(e.estado==='entregado')o.ent++;});
  var mot={};G.forEach(function(x){if(x.estado!=='entregado'){var k=(x.nota||ESTL[x.estado]||x.estado).trim().toUpperCase().slice(0,80);mot[k]=(mot[k]||0)+1;}});
  var conGps=G.filter(function(x){return x.lat!=null&&x.lng!=null;});var ver=G.filter(function(x){return x.ver===true;}).length;
  var dists=G.filter(function(x){return x.dist!=null;}).map(function(x){return +x.dist;});var distProm=dists.length?dists.reduce(function(a,b){return a+b;},0)/dists.length:null;
  var km=0;for(var j=1;j<conGps.length;j++){var dd=distM({lat:+conGps[j-1].lat,lng:+conGps[j-1].lng},{lat:+conGps[j].lat,lng:+conGps[j].lng});if(dd<30000)km+=dd;}
  var P=posHist[m]||[];var kmGps=0;for(var k2=1;k2<P.length;k2++){var d2=distM(P[k2-1],P[k2]);if(d2<20000)kmGps+=d2;}
  var fotos=G.filter(function(x){return x.estado==='entregado';});var fotosProm=fotos.length?fotos.reduce(function(a,x){return a+(+x.nfotos||0);},0)/fotos.length:null;
  var cobro=envs.filter(function(e){return +e.monto>0;});var cobrado=cobro.filter(function(e){return e.estado==='entregado';}).reduce(function(a,e){return a+(+e.monto||0);},0);var porCobrar=cobro.filter(function(e){return e.estado==='en_ruta';}).reduce(function(a,e){return a+(+e.monto||0);},0);
  var reint=0,vistos={};G.forEach(function(x){if(vistos[x.codigo])reint++;vistos[x.codigo]=1;});
  return {ahora:ahora,envs:envs,E:E,G:G,H:H,salida:salida,ultSalida:ultSalida,cnt:cnt,ent:ent,noEnt:noEnt,enRuta:enRuta,asign:asign,primeraG:primeraG,ultG:ultG,primeraE:primeraE,minRuta:minRuta,ritmoE:ritmoE,ritmoG:ritmoG,
    prom:prom,mayor:mayor,pausas:pausas,fin:fin,porHora:porHora,com:com,cli:cli,mot:mot,conGps:conGps.length,ver:ver,distProm:distProm,km:Math.max(km,kmGps)/1000,fotosProm:fotosProm,cobrado:cobrado,porCobrar:porCobrar,nCobro:cobro.length,reint:reint,
    efTot:pct(ent,ent+noEnt+enRuta),efOp:pct(ent,ent+cnt.reprogramado+cnt.cancelado),primeraTras:salida&&primeraE?(primeraE-salida)/60000:null,gps:D.gps};
}
function reporte(m,final){
  var w=window.open('','_blank');if(w){w.document.write('<meta charset="utf-8"><p style="font-family:Arial;padding:30px;color:#555">Preparando reporte de '+tit(m)+'…</p>');}
  var go=function(D){var load=window.loadScriptOnce?window.loadScriptOnce('doc-pdf','modules/doc-pdf.js'):Promise.resolve();
    Promise.resolve(load).then(function(){var P=window.__docPDF;if(!P){if(w)w.document.body.innerHTML='<p>No se pudo cargar el generador de documentos.</p>';return;}
      var html=P.documentoHTML(armarReporte(m,D,P,final));P.abrir(w,html);});};
  if(!db){return;}
  db.rpc('seguimiento_detalle',{p_men:m}).then(function(r){if(r.error||!r.data){if(w)w.document.body.innerHTML='<p>No se pudo leer la información: '+((r.error&&r.error.message)||'')+'</p>';return;}var D=r.data;D._m=metricas(m,D);det[m]=D;go(D);},function(e){if(w)w.document.body.innerHTML='<p>Error: '+(e&&e.message)+'</p>';});
}
function armarReporte(m,D,P,final){
  var M=D._m,e=P.esc,nom=tit(m),ahora=M.ahora,desde=S.desde[m]?new Date(S.desde[m]).getTime():null;
  var tabla=function(cab,filas,anchos){return '<table class="tabla"><tr>'+cab.map(function(c,i){return '<th'+(anchos&&anchos[i]?' style="width:'+anchos[i]+'"':'')+'>'+e(c)+'</th>';}).join('')+'</tr>'+(filas.length?filas.map(function(f){return '<tr>'+f.map(function(c){return '<td>'+c+'</td>';}).join('')+'</tr>';}).join(''):'<tr><td colspan="'+cab.length+'" style="color:#888">Sin datos.</td></tr>')+'</table>';};
  var barra=function(v,max,col){var w=max?Math.round(v*100/max):0;return '<div style="display:flex;align-items:center;gap:6px"><div style="flex:1;height:8px;background:#EFE8D4;border-radius:4px;overflow:hidden"><div style="width:'+w+'%;height:100%;background:'+(col||'#2e7d4f')+'"></div></div><b style="min-width:22px;text-align:right">'+v+'</b></div>';};
  var c='';
  var col=M.efTot>=90?'#2e7d4f':M.efTot>=75?'#C8A84B':'#b03030';
  c+='<div class="resultado" style="border-color:'+col+';background:'+col+'0d"><div class="gr" style="color:'+col+'">EFECTIVIDAD '+M.efTot+'% · '+M.ent+' DE '+(M.ent+M.noEnt+M.enRuta)+' ENTREGADOS</div><div class="dt">'
    +'Efectividad operativa <b>'+M.efOp+'%</b> · Ritmo <b>'+(Math.round(M.ritmoE*10)/10)+' entregas/h</b> · Tiempo en ruta <b>'+dur(M.minRuta)+'</b>'+(M.enRuta?' · Quedan <b>'+M.enRuta+'</b> en ruta':' · Ruta terminada')+'</div></div>';
  c+=P.seccionHTML(1,'Resumen de la jornada',P.metaHTML([
    ['Mensajero',nom,2],['Fecha',new Date(ahora).toLocaleDateString('es-CL',{timeZone:'America/Santiago'})],['Estado',M.enRuta?'En ruta':'Ruta terminada'],
    ['Seguimiento desde',desde?hm(desde):'—'],['Hasta',hm(ahora)],['Duración del seguimiento',desde?dur((ahora-desde)/60000):'—'],['Avisos generados',String((S.al||[]).filter(function(a){return a.men===m;}).length)],
    ['Paquetes del día',String(M.asign)],['Entregados',String(M.ent)],['No entregados',String(M.noEnt)],['Pendientes en ruta',String(M.enRuta)],
    ['Reprogramados',String(M.cnt.reprogramado)],['Cancelados',String(M.cnt.cancelado)],['Por fecha de entrega',String(M.cnt.en_bodega_fecha)],['Siniestros',String(M.cnt.siniestro)],
    ['Efectividad total',M.efTot+'%'],['Efectividad operativa',M.efOp+'%'],['Reintentos en el día',String(M.reint)],['Clientes atendidos',String(Object.keys(M.cli).length)]]));
  c+=P.seccionHTML(2,'Tiempos y ritmo',P.metaHTML([
    ['Salida a ruta (primer escaneo)',hm(M.salida)],['Último escaneo',hm(M.ultSalida)],['Primera gestión',hm(M.primeraG)],['Última gestión',hm(M.ultG)],
    ['Tiempo hasta la primera entrega',dur(M.primeraTras)],['Tiempo en ruta',dur(M.minRuta)],['Entregas por hora',String(Math.round(M.ritmoE*10)/10)],['Gestiones por hora',String(Math.round(M.ritmoG*10)/10)],
    ['Promedio entre gestiones',dur(M.prom)],['Mayor tiempo sin gestionar',M.mayor?dur(M.mayor.min)+' ('+hm(M.mayor.de)+' a '+(M.mayor.a?hm(M.mayor.a):'ahora')+')':'—',2],['Pausas de 20 min o más',String(M.pausas.length)],
    ['Término estimado',M.fin?hm(M.fin)+' (al ritmo actual)':(M.enRuta?'Sin ritmo suficiente':'Terminó '+hm(M.ultG))],['Distancia aproximada',M.km?(Math.round(M.km*10)/10)+' km':'Sin datos GPS'],['Última ubicación GPS',M.gps&&M.gps.at?hm(M.gps.at):'—'],['Precisión GPS',M.gps&&M.gps.acc!=null?Math.round(M.gps.acc)+' m':'—']]));
  var hs=Object.keys(M.porHora).sort();var mx=hs.reduce(function(a,k){return Math.max(a,M.porHora[k].e+M.porHora[k].n);},0);
  c+=P.seccionHTML(3,'Gestiones por hora',tabla(['Hora','Entregados','No entregados','Total'],hs.map(function(k){var o=M.porHora[k];return [k+':00 – '+k+':59',barra(o.e,mx,'#2e7d4f'),barra(o.n,mx,'#b03030'),String(o.e+o.n)];}),['110px','','','60px']));
  var cs=Object.keys(M.com).sort(function(a,b){return M.com[b].tot-M.com[a].tot;});
  c+=P.seccionHTML(4,'Avance por comuna',tabla(['Comuna','Paquetes','Entregados','No entregados','En ruta','Efectividad'],cs.map(function(k){var o=M.com[k];return [e(k),String(o.tot),String(o.ent),String(o.no),String(o.ruta),pct(o.ent,o.tot)+'%'];})));
  var cl=Object.keys(M.cli).sort(function(a,b){return M.cli[b].tot-M.cli[a].tot;});
  c+=P.seccionHTML(5,'Por cliente',tabla(['Cliente','Paquetes','Entregados','Efectividad'],cl.map(function(k){var o=M.cli[k];return [e(k),String(o.tot),String(o.ent),pct(o.ent,o.tot)+'%'];})));
  var noE=M.G.filter(function(x){return x.estado!=='entregado';});
  c+=P.seccionHTML(6,'No entregados y motivos',(Object.keys(M.mot).length?'<p style="margin:0 0 6px">'+Object.keys(M.mot).sort(function(a,b){return M.mot[b]-M.mot[a];}).map(function(k){return '<b>'+e(k)+'</b>: '+M.mot[k];}).join(' · ')+'</p>':'')
    +tabla(['Hora','Código','Comuna','Destinatario','Resultado','Motivo'],noE.map(function(x){var en=M.E[x.codigo]||{};return [hm(x.t),'<b>'+e(x.codigo)+'</b>',e(en.comuna||''),e(en.destinatario||''),P.badgeEstado(x.estado),e(x.nota||'')];}),['50px','100px','','','110px','']));
  c+=P.seccionHTML(7,'Evidencia y control',P.metaHTML([
    ['Fotos promedio por entrega',M.fotosProm!=null?String(Math.round(M.fotosProm*10)/10):'—'],['Gestiones con ubicación',M.conGps+' de '+M.G.length],['Verificadas en el destino',M.ver+' ('+pct(M.ver,M.G.length)+'%)'],['Distancia promedio al destino',M.distProm!=null?Math.round(M.distProm)+' m':'—'],
    ['Paquetes por cobrar',String(M.nCobro)],['Cobrado en entregas',clp(M.cobrado)],['Por cobrar aún en ruta',clp(M.porCobrar)],['Dinero a rendir',clp(M.cobrado)]]));
  c+=P.seccionHTML(8,'Pausas de 20 minutos o más',tabla(['Desde','Hasta','Duración'],M.pausas.map(function(g){return [hm(g.de),g.a?hm(g.a):'Sigue (sin gestionar)',dur(g.min)];}),['100px','160px','']));
  var al=(S.al||[]).filter(function(a){return a.men===m;}).slice().reverse();
  c+=P.seccionHTML(9,'Avisos del seguimiento',tabla(['Hora','Aviso','Detalle'],al.map(function(a){return [hm(a.t),'<b>'+e(a.titulo)+'</b>',e(a.cuerpo)];}),['50px','','']));
  var prev=null;
  c+=P.seccionHTML(10,'Detalle de gestiones',tabla(['Hora','Código','Cliente','Comuna','Destinatario','Resultado','Desde la anterior','Ubicación'],M.G.map(function(x){var en=M.E[x.codigo]||{};var gap=prev?dur((x.t-prev)/60000):(M.salida?dur((x.t-M.salida)/60000)+' desde la salida':'—');prev=x.t;
    return [hm(x.t),'<b>'+e(x.codigo)+'</b>',e(en.cliente||''),e(en.comuna||''),e(en.destinatario||''),P.badgeEstado(x.estado)+(x.nota&&x.estado!=='entregado'?'<br/><span style="color:#888">'+e(x.nota)+'</span>':''),gap,x.ver===true?'<span style="color:#2e7d4f">Verificada'+(x.dist!=null?' ('+Math.round(x.dist)+' m)':'')+'</span>':(x.lat!=null?(x.dist!=null?Math.round(x.dist)+' m del destino':'Registrada'):'—')];}),['44px','96px','','','','','80px','']));
  var pend=M.envs.filter(function(x){return x.estado==='en_ruta';});
  if(pend.length)c+=P.seccionHTML(11,'Pendientes en ruta al cierre',tabla(['Código','Cliente','Comuna','Destinatario','Dirección'],pend.map(function(x){return ['<b>'+e(x.codigo)+'</b>',e(x.cliente||''),e(x.comuna||''),e(x.destinatario||''),e(x.direccion||'')];})));
  var f=new Date(ahora).toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
  return {tipo:'Reporte de gestión',folio:m.replace(/\s+/g,'-')+'-'+f,fechaDoc:f.split('-').reverse().join('-'),titulo:'Medición de gestión — '+nom,
    subtitulo:(final?'Seguimiento finalizado':'Corte parcial')+' a las '+hm(ahora)+' · '+M.asign+' paquetes del día',cuerpo:c,
    cierre:'Reporte generado automáticamente desde el Seguimiento de mensajeros del sistema TransPgso.',nombreArchivo:'Reporte_gestion_'+m.replace(/\s+/g,'_')+'_'+f};
}
var API={
  esta:function(n){return S.mens.indexOf(norm(n))>=0;},
  toggle:function(n,sinReporte){n=norm(n);if(!n)return;var i=S.mens.indexOf(n);if(i>=0){if(!sinReporte)reporte(n,true);S.mens.splice(i,1);delete S.desde[n];delete datos[n];Object.keys(estadoAlerta).forEach(function(k){if(k.indexOf(n+'|')===0)delete estadoAlerta[k];});}else{S.mens.push(n);S.desde[n]=new Date().toISOString();pedirPermiso();}
    S.dia=hoy();guardar();if(S.mens.length){parar();arrancar();}else parar();emit();},
  lista:function(){return S.mens.slice();},
  reporte:function(m){reporte(norm(m));},
  terminar:function(m){m=norm(m);if(S.mens.indexOf(m)>=0)API.toggle(m);else reporte(m,true);},
  sub:function(f){subs.push(f);return function(){subs=subs.filter(function(x){return x!==f;});};}
};
window.SegMens=API;

// ── Panel flotante ──
var expandido={};
function kpi(l,v,col,sub){return h('div',{style:{background:'rgba(0,0,0,.22)',borderRadius:9,padding:'6px 8px',minWidth:0}},h('div',{style:{fontSize:9.5,fontWeight:900,letterSpacing:.8,textTransform:'uppercase',color:'rgba(233,228,210,.55)'}},l),h('div',{style:{fontFamily:'Bebas Neue',fontSize:21,lineHeight:1.05,color:col||K.txt,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},v),sub?h('div',{style:{fontSize:10,color:'rgba(233,228,210,.55)',fontWeight:700}},sub):null);}
function fila(l,v,col){return h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,fontSize:11.5,padding:'2px 0',color:K.sub,fontWeight:700}},h('span',null,l),h('b',{style:{color:col||K.txt,textAlign:'right'}},v));}
function bot(l,f,prim){return h('button',{type:'button',onClick:f,style:{flex:1,border:'1px solid '+(prim?'#f7dd8c':'rgba(200,168,75,.4)'),background:prim?'linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829)':'rgba(255,255,255,.06)',color:prim?'#1a1d13':K.txt,borderRadius:8,padding:'6px 8px',fontSize:11.5,fontWeight:900,cursor:'pointer',fontFamily:'inherit'}},l);}
function tarjeta(m,d){var D=det[m],M=D&&D._m;var c=S.cfg;
  var base=h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'2px 10px',fontSize:11.5,color:K.sub,fontWeight:700,marginTop:5,paddingLeft:17}},
    h('span',{style:{color:d._minSinE!=null&&c.sinEntrega&&d._minSinE>=c.sinEntrega?K.rojo:K.sub}},'Últ. entrega: '+(d.ult_entrega?hace(minDesde(d.ult_entrega,Date.now())):'ninguna')),
    h('span',{style:{color:c.sinGps&&(d._minGps==null||d._minGps>=c.sinGps)?K.rojo:K.sub}},'GPS: '+hace(d._minGps)),
    d._quieto>0&&h('span',{style:{color:K.ambar,gridColumn:'1 / -1'}},'Detenido hace '+d._quieto+' min'),
    d._racha>=2&&h('span',{style:{color:K.ambar,gridColumn:'1 / -1'}},d._racha+' gestiones seguidas sin entregar'));
  if(!M)return h('div',null,base,h('div',{style:{fontSize:11,color:K.sub,paddingLeft:17,marginTop:4}},'Cargando medición…'));
  var tot=M.ent+M.noEnt+M.enRuta;var colEf=M.efTot>=90?K.verde:M.efTot>=75?K.ambar:K.rojo;var ex=!!expandido[m];
  var barraTot=h('div',{style:{display:'flex',height:7,borderRadius:4,overflow:'hidden',background:'rgba(255,255,255,.08)',margin:'8px 0 2px'}},
    h('div',{style:{width:pct(M.ent,tot)+'%',background:K.verde}}),h('div',{style:{width:pct(M.noEnt,tot)+'%',background:K.rojo}}),h('div',{style:{width:pct(M.enRuta,tot)+'%',background:K.oro,opacity:.6}}));
  var cs=Object.keys(M.com).sort(function(a,b){return M.com[b].tot-M.com[a].tot;}).slice(0,8);
  var ult=M.G.slice(-8).reverse();
  return h('div',null,base,
    h('div',{style:{marginTop:8}},
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:6}},
        kpi('Entregados',String(M.ent),K.verde,'de '+tot+' del día'),kpi('No entregados',String(M.noEnt),M.noEnt?K.rojo:K.txt,M.cnt.reprogramado+' repr · '+M.cnt.cancelado+' canc'),kpi('En ruta',String(M.enRuta),K.oro,M.porCobrar?clp(M.porCobrar)+' por cobrar':null),
        kpi('Efectividad',M.efTot+'%',colEf,'operativa '+M.efOp+'%'),kpi('Ritmo',(Math.round(M.ritmoE*10)/10)+'/h',K.txt,'entregas por hora'),kpi('En ruta hace',dur(M.minRuta),K.txt,'salió '+hm(M.salida)),
        kpi('Prom. entre gest.',dur(M.prom),K.txt,null),kpi('Mayor pausa',M.mayor?dur(M.mayor.min):'—',M.mayor&&M.mayor.min>=20?K.ambar:K.txt,M.mayor?hm(M.mayor.de)+' a '+(M.mayor.a?hm(M.mayor.a):'ahora'):null),kpi('Termina aprox.',M.fin?hm(M.fin):(M.enRuta?'—':'Listo'),K.txt,M.fin?'al ritmo actual':null)),
      barraTot,
      ex&&h('div',{style:{marginTop:8,padding:'8px 10px',borderRadius:9,background:'rgba(0,0,0,.2)'}},
        h('div',{style:{fontSize:10,fontWeight:900,letterSpacing:1.1,color:K.oro,textTransform:'uppercase',marginBottom:3}},'Tiempos'),
        fila('Primer escaneo / último',hm(M.salida)+' / '+hm(M.ultSalida)),fila('Primera / última gestión',hm(M.primeraG)+' / '+hm(M.ultG)),fila('Hasta la primera entrega',dur(M.primeraTras)),
        fila('Gestiones por hora',String(Math.round(M.ritmoG*10)/10)),fila('Pausas de 20 min o más',String(M.pausas.length),M.pausas.length?K.ambar:null),fila('Distancia aprox.',M.km?(Math.round(M.km*10)/10)+' km':'sin datos'),
        fila('Verificadas en el destino',M.ver+' de '+M.G.length),fila('Fotos promedio por entrega',M.fotosProm!=null?String(Math.round(M.fotosProm*10)/10):'—'),fila('Reintentos',String(M.reint)),
        M.nCobro?fila('Cobrado / por cobrar',clp(M.cobrado)+' / '+clp(M.porCobrar)):null,
        h('div',{style:{fontSize:10,fontWeight:900,letterSpacing:1.1,color:K.oro,textTransform:'uppercase',margin:'8px 0 3px'}},'Por comuna'),
        cs.map(function(k){var o=M.com[k];return h('div',{key:k,style:{display:'flex',alignItems:'center',gap:6,fontSize:11,fontWeight:700,color:K.sub,padding:'2px 0'}},
          h('span',{style:{width:110,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},tit(k)),
          h('div',{style:{flex:1,display:'flex',height:6,borderRadius:3,overflow:'hidden',background:'rgba(255,255,255,.08)'}},h('div',{style:{width:pct(o.ent,o.tot)+'%',background:K.verde}}),h('div',{style:{width:pct(o.no,o.tot)+'%',background:K.rojo}})),
          h('b',{style:{color:K.txt,minWidth:38,textAlign:'right'}},o.ent+'/'+o.tot));}),
        h('div',{style:{fontSize:10,fontWeight:900,letterSpacing:1.1,color:K.oro,textTransform:'uppercase',margin:'8px 0 3px'}},'Últimas gestiones'),
        ult.length?ult.map(function(x,i){var en=M.E[x.codigo]||{};var okE=x.estado==='entregado';return h('div',{key:i,style:{display:'flex',gap:6,fontSize:11,padding:'2px 0',color:K.sub,fontWeight:700}},
          h('b',{style:{color:K.txt,minWidth:36}},hm(x.t)),h('span',{style:{color:okE?K.verde:K.rojo,minWidth:78}},ESTL[x.estado]||x.estado),
          h('span',{style:{flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},tit(en.comuna||'')+(x.nota&&!okE?' · '+x.nota:'')));}):h('div',{style:{fontSize:11,color:K.sub}},'Todavía no gestiona paquetes.')),
      h('div',{style:{display:'flex',gap:6,marginTop:8}},
        bot(ex?'Ocultar detalle':'Ver detalle',function(){expandido[m]=!ex;emit();}),
        d.lat!=null?bot('Mapa',function(){window.open('https://www.google.com/maps?q='+d.lat+','+d.lng,'_blank','noopener');}):null,
        bot('Reporte',function(){reporte(m,false);}),
        bot('Terminar',function(){API.terminar(m);},true))));}

var K={oro:'#e8c766',txt:'#f1ecda',sub:'rgba(233,228,210,.7)',rojo:'#ff8f80',verde:'#8fe0a8',ambar:'#f7c55a'};
var caja={background:'radial-gradient(120% 160% at 15% 0%,#3a3f2b 0%,#23271a 50%,#15180f 100%)',border:'1px solid rgba(200,168,75,.45)',boxShadow:'0 18px 38px rgba(0,0,0,.45)',color:K.txt,borderRadius:16,fontFamily:'inherit'};
function hace(m){return m==null?'—':m<1?'recién':m<60?'hace '+m+' min':'hace '+Math.floor(m/60)+' h '+(m%60)+' min';}
function Panel(){
  var _f=R.useState(0),setF=_f[1];R.useEffect(function(){return API.sub(function(){setF(function(x){return x+1;});});},[]);
  var _c=R.useState(false),verCfg=_c[0],setVerCfg=_c[1];
  if(!S.mens.length&&!toasts.length)return null;
  var nAl=S.mens.filter(function(m){return datos[m]&&datos[m]._alerta;}).length;
  var cfgIn=function(k,lab,suf){return h('label',{key:k,style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,fontSize:12.5,fontWeight:700,color:K.sub,padding:'4px 0'}},lab,
    h('span',null,h('input',{type:'number',min:0,value:S.cfg[k],onChange:function(e){S.cfg[k]=Math.max(0,+e.target.value||0);guardar();emit();},style:{width:56,padding:'4px 6px',borderRadius:7,border:'1px solid rgba(200,168,75,.4)',background:'rgba(0,0,0,.3)',color:K.txt,fontWeight:800,textAlign:'center',fontFamily:'inherit'}}),' '+suf));};
  return h('div',null,
    h('div',{style:{position:'fixed',right:16,bottom:16,zIndex:99998,display:'flex',flexDirection:'column',gap:8,alignItems:'flex-end',maxWidth:'calc(100vw - 32px)'}},
      toasts.slice(-3).map(function(a){var col=a.tipo==='fin'?K.verde:a.tipo==='racha'||a.tipo==='quieto'?K.ambar:K.rojo;
        return h('div',{key:a.id,onClick:function(){if(a.tipo==='fin'&&a.men)reporte(a.men,true);abierto=true;toasts=toasts.filter(function(x){return x!==a;});emit();},style:Object.assign({},caja,{width:330,maxWidth:'100%',padding:'12px 14px',borderLeft:'4px solid '+col,cursor:'pointer'})},
          h('div',{style:{fontWeight:900,fontSize:13.5,color:col}},a.titulo),h('div',{style:{fontSize:12.5,color:K.sub,marginTop:3,lineHeight:1.4}},a.cuerpo));}),
      S.mens.length>0&&(abierto?
        h('div',{style:Object.assign({},caja,{width:430,maxWidth:'100%',maxHeight:'82vh',display:'flex',flexDirection:'column',overflow:'hidden'})},
          h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'12px 14px',borderBottom:'1px solid rgba(255,255,255,.08)'}},
            h('div',{style:{flex:1}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.4,color:K.oro,lineHeight:1}},'Seguimiento'),h('div',{style:{fontSize:11.5,color:K.sub,fontWeight:700,marginTop:2}},S.mens.length+' mensajero'+(S.mens.length>1?'s':'')+' · se revisa cada minuto')),
            h('button',{type:'button',onClick:function(){setVerCfg(!verCfg);},style:{border:'1px solid rgba(200,168,75,.4)',background:verCfg?'rgba(232,199,102,.2)':'rgba(255,255,255,.06)',color:K.txt,borderRadius:8,padding:'5px 9px',fontSize:11.5,fontWeight:800,cursor:'pointer'}},'Avisos'),
            h('button',{type:'button',title:'Minimizar (el seguimiento sigue funcionando)',onClick:function(){abierto=false;guardarAbierto();emit();},style:{border:'1px solid rgba(255,255,255,.18)',background:'rgba(255,255,255,.06)',color:K.txt,borderRadius:8,width:28,height:28,cursor:'pointer',fontSize:18,lineHeight:1,fontWeight:900}},'–')),
          verCfg&&h('div',{style:{padding:'8px 14px',borderBottom:'1px solid rgba(255,255,255,.08)',background:'rgba(0,0,0,.2)'}},
            cfgIn('sinEntrega','Avisar si no entrega en','min'),cfgIn('sinGps','Avisar si el GPS no se actualiza en','min'),cfgIn('quieto','Avisar si está detenido','min'),cfgIn('racha','Avisar tras no entregas seguidas','gest.'),
            h('label',{style:{display:'flex',justifyContent:'space-between',fontSize:12.5,fontWeight:700,color:K.sub,padding:'4px 0'}},'Avisar cuando termine la ruta',h('input',{type:'checkbox',checked:!!S.cfg.terminar,onChange:function(e){S.cfg.terminar=e.target.checked;guardar();emit();}})),
            h('label',{style:{display:'flex',justifyContent:'space-between',fontSize:12.5,fontWeight:700,color:K.sub,padding:'4px 0'}},'Sonido',h('input',{type:'checkbox',checked:!!S.cfg.sonido,onChange:function(e){S.cfg.sonido=e.target.checked;guardar();emit();}})),
            window.Notification&&Notification.permission!=='granted'&&h('button',{type:'button',onClick:function(){try{Notification.requestPermission().then(emit);}catch(e){}},style:{marginTop:6,width:'100%',padding:'7px',borderRadius:8,border:'1px solid #f7dd8c',background:'linear-gradient(180deg,#f7dd8c,#d9b553 55%,#ae8829)',color:'#1a1d13',fontWeight:900,fontSize:12,cursor:'pointer'}},'Activar notificaciones del navegador'),
            h('div',{style:{fontSize:10.5,color:'rgba(233,228,210,.5)',marginTop:4}},'0 = no avisar. Los avisos funcionan mientras el sistema esté abierto en alguna pestaña.')),
          h('div',{style:{overflowY:'auto',padding:'8px 10px'}},
            S.mens.map(function(m){var d=datos[m];var al=d&&d._alerta;
              return h('div',{key:m,style:{padding:'9px 10px',borderRadius:11,marginBottom:6,background:al?'rgba(255,143,128,.12)':'rgba(255,255,255,.05)',border:'1px solid '+(al?'rgba(255,143,128,.45)':'transparent')}},
                h('div',{style:{display:'flex',alignItems:'center',gap:8}},
                  h('span',{style:{width:9,height:9,borderRadius:'50%',background:!d?'#777':al?K.rojo:(+d.en_ruta?K.verde:K.oro),boxShadow:'0 0 6px currentColor',flexShrink:0}}),
                  h('b',{style:{flex:1,fontSize:13.5}},tit(m)),
                  d&&h('span',{style:{fontFamily:'Bebas Neue',fontSize:20,lineHeight:1}},String(+d.en_ruta||0),h('span',{style:{fontSize:11,color:K.sub,fontFamily:'inherit',fontWeight:700}},' en ruta')),
                  h('button',{type:'button',title:'Terminar seguimiento y ver el reporte de gestión',onClick:function(){API.terminar(m);},style:{border:'none',background:'none',color:'rgba(233,228,210,.5)',cursor:'pointer',fontSize:14}},'×')),
                d?tarjeta(m,d):h('div',{style:{fontSize:11.5,color:K.sub,paddingLeft:17,marginTop:4}},'Consultando…'));}),
            alertas.length>0&&h('div',{style:{marginTop:8,paddingTop:8,borderTop:'1px solid rgba(255,255,255,.08)'}},
              h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1.2,textTransform:'uppercase',color:K.oro,marginBottom:4}},'Últimos avisos'),
              alertas.slice(0,10).map(function(a){return h('div',{key:a.id,style:{fontSize:11.5,color:K.sub,padding:'3px 0'}},h('b',{style:{color:K.txt}},new Date(a.t).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit',hour12:false})+' '),a.titulo);}))))
        :h('button',{type:'button',title:'Abrir el seguimiento',onClick:function(){abierto=true;guardarAbierto();emit();},style:Object.assign({},caja,{padding:'10px 16px',cursor:'pointer',display:'flex',alignItems:'center',gap:10,fontWeight:900,fontSize:13})},
          h('span',{style:{width:10,height:10,borderRadius:'50%',background:nAl?K.rojo:K.verde,boxShadow:'0 0 8px '+(nAl?K.rojo:K.verde)}}),
          'Siguiendo '+S.mens.length,nAl?h('span',{style:{color:K.rojo}},' · '+nAl+' con alerta'):null))));
}
function montar(){if(document.getElementById('seg-mens-root'))return;var el=document.createElement('div');el.id='seg-mens-root';document.body.appendChild(el);
  if(ReactDOM.createRoot)ReactDOM.createRoot(el).render(h(Panel));else ReactDOM.render(h(Panel),el);}
// Un día nuevo empieza limpio
if(S.dia&&S.dia!==hoy()){S.mens=[];S.desde={};guardar();}
if(document.body)montar();else document.addEventListener('DOMContentLoaded',montar);
if(S.mens.length)arrancar();
})();
