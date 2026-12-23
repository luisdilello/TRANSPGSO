// 22-12-2026: Informe de urgencias del Centro de Control (botones HTML / PDF del detalle por estado).
// Luis: "que se vean las urgencias de paquetes no gestionados con más de un día, en orden, con fecha, con nombre
// del responsable, movimientos raros de administrativos y falta de gestión".
// Solo uso interno (nunca para el portal del cliente). No escribe nada: lee envios e historial_envios.
(function(){
var H=3600000,TZ='America/Santiago';
var FINAL={entregado:1,reprogramado:1,cancelado:1};
var LBL={en_bodega:'En bodega',en_bodega_fecha:'Bodega por fecha',sin_asignar:'Sin asignar',en_ruta:'En ruta',entregado:'Entregado',reprogramado:'Reprogramado',cancelado:'Cancelado',retorno:'Retorno',siniestro:'Siniestro',en_bodega_cancelado:'Bodega cancelado'};
// notas que escribe el sistema solo: no son un motivo
var AUTO=/^(Estado cambiado|Asignado|Auto-asignado|Reasignado|Retiro masivo|Colecta|Cargado|Importado|Escaneo|Comuna marcada)/i;
function E(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function nom(s){return String(s||'').replace(/^Admin:\s*/i,'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim();}
function tit(s){return nom(s).toLowerCase().replace(/(^|[\s(\-])([a-záéíóúñü])/g,function(m,a,b){return a+b.toUpperCase();});}
function dmy(f){if(!f)return '—';var a=String(f).slice(0,10).split('-');return a[2]+'-'+a[1]+'-'+a[0];}
var _fd=new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}),_fh=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function dia(t){return _fd.format(new Date(t));}
function hora(t){return _fh.format(new Date(t));}
function dm(t){return dmy(dia(t)).slice(0,5);}
function hace(h){if(h<1)return '< 1 h';if(h<24)return Math.floor(h)+' h';var d=Math.floor(h/24),r=Math.floor(h%24);return d+(d===1?' día':' días')+(r?' '+r+' h':'');}
function fotos(g){try{var v=g;for(var i=0;i<2&&typeof v==='string';i++)v=JSON.parse(v);return Array.isArray(v)?v.length:0;}catch(e){return 0;}}
function motivo(n){var t=String(n||'').trim();return t&&!AUTO.test(t)?t:'';}
function pl(n,a,b){return n+' '+(n===1?a:b);}

function analizar(envios,hist,ahora){
  ahora=+new Date(ahora||Date.now());var hoy=dia(ahora);
  var por={};(hist||[]).forEach(function(x){(por[x.codigo_envio]=por[x.codigo_envio]||[]).push(x);});
  var raros=[],cierresAdm=[];
  var items=envios.map(function(e){
    var hs=(por[e.codigo]||[]).slice().sort(function(a,b){return new Date(a.created_at)-new Date(b.created_at);})
      .filter(function(x){return nom(x.usuario).toLowerCase()!=='sistema';})
      .map(function(x){return {est:x.estado,nota:String(x.nota||'').trim(),usr:nom(x.usuario),adm:x.canal==='panel_admin',app:x.canal==='app_mensajero',t:+new Date(x.created_at),gps:x.gestion_lat!=null,fotos:fotos(x.gestion_fotos)};});
    var ult=hs[hs.length-1]||null;
    var base=ult?ult.t:+new Date(e.created_at||(e.fecha+'T12:00:00-03:00'));
    var it={e:e,hs:hs,ult:ult,h:Math.max(0,(ahora-base)/H),alertas:[],mens:nom(e.mensajero),dRec:Math.round((new Date(hoy+'T12:00:00Z')-new Date(String(e.fecha).slice(0,10)+'T12:00:00Z'))/864e5)};
    // responsable: quien lo tiene asignado; en bodega (o sin mensajero), quien hizo el último movimiento
    var enCalle=e.estado==='en_ruta'||e.estado==='reprogramado'||e.estado==='cancelado';
    it.resp=(enCalle&&it.mens)||(ult&&ult.usr)||it.mens||'Sin responsable';
    it.rolResp=enCalle&&it.mens?'Mensajero asignado':(ult?'Hizo el último movimiento':'');
    var prog=e.fecha_programada?String(e.fecha_programada).slice(0,10):'';
    it.prog=prog;it.programado=prog>hoy;it.vencida=!!prog&&prog<hoy;
    // motivo y último cierre (reprogramado / cancelado)
    var cierres=hs.filter(function(x){return x.est==='reprogramado'||x.est==='cancelado'||(x.est==='en_bodega_fecha'&&x.app);});
    var uc=cierres[cierres.length-1]||null,rutas=hs.filter(function(x){return x.est==='en_ruta';});
    for(var i=cierres.length-1;i>=0&&!it.motivo;i--)it.motivo=motivo(cierres[i].nota);
    it.motivo=it.motivo||'';
    // intentos = días distintos en que se intentó y no se entregó
    var di={};cierres.forEach(function(x){di[dia(x.t)]=1;});it.intentos=Object.keys(di).length;
    // ---- falta de gestión ----
    var al=function(k,t,q){it.alertas.push({k:k,t:t,q:q||it.resp});};
    if(it.vencida&&e.estado!=='retorno'&&e.estado!=='entregado')al('vencida','Fecha prometida vencida ('+dmy(prog).slice(0,5)+')');
    if(uc&&(e.estado==='reprogramado'||e.estado==='cancelado')){
      if(!it.motivo)al('motivo','Sin motivo',uc.usr);
      else if(/reagenda/i.test(it.motivo)&&!prog)al('sinfecha','Reagendado sin fecha nueva',uc.usr);
      if(uc.app&&!uc.fotos)al('fotos','Sin fotos',uc.usr);
      if(uc.app&&!uc.gps)al('gps','Sin GPS',uc.usr);
      if(uc.app){var rp=rutas.filter(function(x){return x.t<=uc.t;}).pop();if(rp&&(uc.t-rp.t)<10*60000)al('expres','Cerrado a los '+Math.max(1,Math.round((uc.t-rp.t)/60000))+' min de salir',uc.usr);}
    }
    if(!rutas.length&&it.dRec>=1&&!it.programado)al('noruta','Nunca salió a ruta');
    if(it.intentos>=2)al('intentos',it.intentos+' días de intento sin entregar');
    var ent=null;hs.forEach(function(x){if(x.est==='entregado')ent=x;else if(ent&&x.app&&x.est!=='entregado'){al('desentrego','Marcó entregado ('+dm(ent.t)+' '+hora(ent.t)+') y luego '+(LBL[x.est]||x.est).toLowerCase(),x.usr);ent=null;}});
    // ---- movimientos de administrativos para revisar ----
    var r=function(x,tipo,det){raros.push({e:e,usr:x.usr,t:x.t,tipo:tipo,det:det});};
    hs.forEach(function(x,i){if(!x.adm)return;var a=hs[i-1];
      if(FINAL[x.est]&&!/^Importado/i.test(x.nota)){cierresAdm.push({x:x,e:e});
        // ¿el mensajero gestionó en la calle después de la última salida?
        var ur=-1;for(var j=i-1;j>=0;j--)if(hs[j].est==='en_ruta'){ur=j;break;}
        var gest=hs.slice(ur+1,i).some(function(y){return y.app&&(FINAL[y.est]||y.est==='en_bodega_fecha');});
        if(!gest)r(x,'Cierre sin gestión del mensajero','Marcó '+(LBL[x.est]||x.est).toLowerCase()+' desde el panel'+(motivo(x.nota)?': '+motivo(x.nota):', sin motivo'));
        if(a&&a.est==='en_ruta'&&a.adm&&x.t-a.t<15*60000)r(x,'Asignado y cerrado en minutos','Asignó a las '+hora(a.t)+' y marcó '+(LBL[x.est]||x.est).toLowerCase()+' a las '+hora(x.t));
      }
      if(a&&a.app&&(a.est==='entregado'||a.est==='cancelado')&&x.est!==a.est)r(x,'Cambió lo que marcó el mensajero',tit(a.usr)+' marcó '+(LBL[a.est]||a.est).toLowerCase()+' ('+dm(a.t)+' '+hora(a.t)+') y pasó a '+(LBL[x.est]||x.est).toLowerCase());
      var hh=+hora(x.t).slice(0,2);if(hh>=1&&hh<6)r(x,'Movimiento de madrugada','Pasó a '+(LBL[x.est]||x.est).toLowerCase()+' a las '+hora(x.t));
    });
    // varias asignaciones desde el panel el mismo día a mensajeros distintos
    var asg={};hs.forEach(function(x){var m=x.adm&&x.nota.match(/^Asignado a (.+?) desde panel/i);if(m){var k=dia(x.t);(asg[k]=asg[k]||[]).push({x:x,m:nom(m[1])});}});
    Object.keys(asg).forEach(function(k){var l=asg[k].filter(function(y,i,z){return !i||z[i-1].m!==y.m;});if(l.length>=2)r(l[l.length-1].x,'Reasignado varias veces el mismo día',l.map(function(y){return tit(y.m)+' '+hora(y.x.t);}).join(' → '));});
    // ---- nivel ----
    it.cerrado=e.estado==='retorno'||e.estado==='entregado';
    it.nivel=it.cerrado||it.programado||it.h<24?0:it.h>=72?3:it.h>=48||it.vencida?2:1;
    return it;
  });
  // cierres masivos: 5 o más cierres del mismo administrativo en 5 minutos
  var masivos=[],pu={};cierresAdm.forEach(function(c){var k=c.x.usr+'|'+c.x.est;(pu[k]=pu[k]||[]).push(c);});
  Object.keys(pu).forEach(function(k){var l=pu[k].sort(function(a,b){return a.x.t-b.x.t;}),g=[];
    var cierra=function(){if(g.length>=5)masivos.push({usr:g[0].x.usr,est:g[0].x.est,n:g.length,t0:g[0].x.t,t1:g[g.length-1].x.t,cods:g.map(function(y){return y.e.codigo;})});};
    l.forEach(function(c){if(g.length&&c.x.t-g[0].x.t>5*60000){cierra();g=[];}g.push(c);});cierra();});
  var urg=items.filter(function(i){return i.nivel>0;}).sort(function(a,b){return b.nivel-a.nivel||b.h-a.h||String(a.e.fecha).localeCompare(String(b.e.fecha));});
  var resto=items.filter(function(i){return !i.nivel;}).sort(function(a,b){return (a.programado?1:0)-(b.programado?1:0)||b.h-a.h;});
  // un mismo movimiento puede cumplir varias condiciones: queda en una sola fila
  var um={},uni=[];raros.forEach(function(r){var k=r.e.codigo+'|'+r.t+'|'+r.usr;if(um[k]){um[k].tipos.push(r.tipo);um[k].dets.push(r.det);}else{um[k]=r;r.tipos=[r.tipo];r.dets=[r.det];uni.push(r);}});
  raros=uni.sort(function(a,b){return b.t-a.t;});
  return {ahora:ahora,items:items,urg:urg,resto:resto,raros:raros,masivos:masivos};
}

var NIV={3:['Crítico','#b3261e','#fdecea'],2:['Alto','#c2570c','#fff1e3'],1:['Medio','#9a7a26','#fdf6dc'],0:['Al día','#2e7d4f','#eaf6ee']};
var CSS='<style>'
+'.u-k{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin:0 0 16px}.u-k>div{border:1px solid #e4d3a0;border-radius:10px;padding:9px 10px;background:linear-gradient(180deg,#fff,#fbf5e4);box-shadow:0 6px 12px -10px rgba(43,46,32,.6)}'
+'.u-k .l{font-size:8.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:#6b6e5c;line-height:1.3;min-height:22px}.u-k .v{font-size:23px;font-weight:900;line-height:1.1;color:#2b2e20}'
+'table.u{width:100%;border-collapse:collapse;font-size:9.8px;line-height:1.4;border:1.5px solid #d9c27a;table-layout:fixed}'
+'table.u th{background:#f3e3ad;color:#3a3d2e;text-align:left;padding:6px 7px;font-size:8.3px;letter-spacing:.7px;text-transform:uppercase;font-weight:900;border:1px solid #d9c27a}'
+'table.u td{padding:6px 7px;border:1px solid #eadcae;vertical-align:top;overflow-wrap:anywhere}table.u tr{page-break-inside:avoid;break-inside:avoid}'
+'table.u .n{text-align:right}.u-c{font-family:"JetBrains Mono",monospace;font-weight:700;font-size:9.8px;color:#1a1d13}.u-g{color:#6b6e5c}'
+'.u-b{display:inline-block;padding:1px 7px;border-radius:999px;color:#fff;font-weight:800;font-size:8.6px}'
+'.u-a{display:inline-block;margin:2px 3px 0 0;padding:1px 6px;border-radius:5px;background:#fdecea;border:1px solid #efb7b1;color:#8f1d16;font-weight:700;font-size:8.7px}'
+'.u-nota{font-size:10px;color:#6b6e5c;margin:0 0 8px;line-height:1.5}.u-ok{padding:9px 12px;border:1px solid #b9dcc6;background:#eef8f1;border-radius:8px;font-weight:700;color:#2e7d4f}'
+'</style>';
function tab(cols,filas){return '<table class="u"><tr>'+cols.map(function(c){return '<th'+(c[1]?' style="width:'+c[1]+'px"':'')+(c[2]?' class="n"':'')+'>'+c[0]+'</th>';}).join('')+'</tr>'+filas.join('')+'</table>';}
function sec(t,b){return '<div class="sec"><h2>'+t+'</h2>'+b+'</div>';}
function ultimo(i){var u=i.ult;return u?'<b>'+dm(u.t)+' '+hora(u.t)+'</b><br>'+E(LBL[u.est]||u.est)+'<br><span class="u-g">'+E(tit(u.usr))+(u.adm?' (panel)':'')+'</span>':'<span class="u-g">Sin registro</span>';}
function chips(a){return a.map(function(x){return '<span class="u-a">'+E(x.t)+'</span>';}).join('');}
function fila(i,n){var v=NIV[i.nivel],e=i.e;return '<tr><td style="background:'+v[2]+';border-left:4px solid '+v[1]+'"><b>'+n+'</b></td>'
  +'<td style="background:'+v[2]+'"><span class="u-b" style="background:'+v[1]+'">'+(i.cerrado?'Cerrado':i.programado?'Con fecha':v[0])+'</span><br><b style="font-size:11px;color:'+v[1]+'">'+(i.programado?'para '+dmy(i.prog).slice(0,5):E(hace(i.h)))+'</b></td>'
  +'<td><span class="u-c">'+E(e.codigo)+'</span><br>'+E(e.cliente||'—')+'<br><span class="u-g">Llegó '+dmy(e.fecha)+'</span></td>'
  +'<td><b>'+E(tit(i.resp))+'</b><br><span class="u-g">'+E(i.rolResp)+'</span></td><td>'+ultimo(i)+'</td>'
  +'<td>'+E(tit(e.destinatario)||'—')+(e.telefono?' · '+E(e.telefono):'')+'<br><span class="u-g">'+E(e.direccion||'Sin dirección')+'</span><br><b>'+E(tit(e.comuna)||'Sin comuna')+'</b></td>'
  +'<td>'+(i.motivo?E(i.motivo):'<span class="u-g">—</span>')+(+e.monto>0?'<br><b>Por cobrar $'+(+e.monto).toLocaleString('es-CL')+'</b>':'')+(i.alertas.length?'<br>'+chips(i.alertas):'')+'</td></tr>';}
var COLS=[['#',34],['Sin gestión',78],['Paquete',104],['Responsable',88],['Último movimiento',90],['Destino',0],['Motivo y alertas',142]];
function agrupa(a,f){var o={};a.forEach(function(x){var k=f(x);(o[k]=o[k]||[]).push(x);});return Object.keys(o).map(function(k){return {k:k,l:o[k]};}).sort(function(a,b){return b.l.length-a.l.length||a.k.localeCompare(b.k,'es');});}

// devuelve {html, resumen} para meter en el cuerpo del documento
function cuerpo(envios,hist,o){o=o||{};var A=analizar(envios,hist,o.ahora),n=0,S=[];
  var c=function(k){return A.urg.filter(function(i){return i.nivel===k;}).length;};
  var conF=A.items.filter(function(i){return i.alertas.length;});var nAdm=A.raros.length;
  S.push(CSS+'<div class="u-k">'+[['Total en este estado',A.items.length,'#2b2e20'],['Crítico: 3 días o más',c(3),NIV[3][1]],['Alto: 2 días o fecha vencida',c(2),NIV[2][1]],['Medio: más de 1 día',c(1),NIV[1][1]],['Con falta de gestión',conF.length,'#b3261e'],['Movimientos de administrativos',nAdm,'#5b4a8a']]
    .map(function(k){return '<div><div class="l">'+k[0]+'</div><div class="v" style="color:'+(k[1]?k[2]:'#2e7d4f')+'">'+k[1].toLocaleString('es-CL')+'</div></div>';}).join('')+'</div>');
  if(A.urg.length){
    var g=agrupa(A.urg,function(i){return i.resp;}).sort(function(a,b){var ca=a.l.filter(function(i){return i.nivel===3;}).length,cb=b.l.filter(function(i){return i.nivel===3;}).length;return cb-ca||b.l.length-a.l.length||b.l[0].h-a.l[0].h;});
    S.push(sec((++n)+'. A quién llamar primero',tab([['Responsable',150],['Paquetes',68,1],['Críticos',62,1],['El más antiguo',150],['Códigos',0]],g.map(function(x){var m=x.l[0];return '<tr><td><b>'+E(tit(x.k))+'</b></td><td class="n"><b>'+x.l.length+'</b></td><td class="n" style="color:#b3261e;font-weight:800">'+(x.l.filter(function(i){return i.nivel===3;}).length||'')+'</td><td>'+E(hace(m.h))+(m.ult?' <span class="u-g">(desde '+dm(m.ult.t)+')</span>':'')+'</td><td class="u-c" style="font-weight:400">'+x.l.slice(0,12).map(function(i){return E(i.e.codigo);}).join(', ')+(x.l.length>12?' <span class="u-g">y '+(x.l.length-12)+' más en el detalle</span>':'')+'</td></tr>';}))));
    S.push(sec((++n)+'. Urgencias: más de un día sin gestión ('+A.urg.length+')','<p class="u-nota">Primero las críticas; dentro de cada nivel, de la más antigua a la más reciente. "Sin gestión" es el tiempo corrido desde el último movimiento registrado del paquete.</p>'+tab(COLS,A.urg.map(function(i,x){return fila(i,x+1);}))));
  }else S.push(sec((++n)+'. Urgencias','<div class="u-ok">Ningún paquete lleva más de un día sin gestión.</div>'));
  // administrativos
  if(nAdm){var ga=agrupa(A.raros,function(r){return r.usr;});
    var b='<p class="u-nota">Cambios hechos desde el panel que se salen de lo normal. Son para revisar: pueden tener una explicación válida.</p>'
      +tab([['Administrativo',150],['Total',52,1],['Qué hizo',0]],ga.map(function(x){return '<tr><td><b>'+E(tit(x.k))+'</b></td><td class="n"><b>'+x.l.length+'</b></td><td>'+agrupa([].concat.apply([],x.l.map(function(r){return r.tipos;})),function(t){return t;}).map(function(t){return E(t.k)+': <b>'+t.l.length+'</b>';}).join('<br>')+'</td></tr>';}));
    if(A.masivos.length)b+='<div style="height:8px"></div>'+tab([['Cierres masivos',150],['Cuándo',116],['Paquetes',68,1],['Códigos',0]],A.masivos.map(function(m){return '<tr><td><b>'+E(tit(m.usr))+'</b><br>'+E(LBL[m.est]||m.est)+'</td><td>'+dm(m.t0)+' '+hora(m.t0)+' a '+hora(m.t1)+'</td><td class="n"><b>'+m.n+'</b></td><td class="u-c" style="font-weight:400">'+m.cods.map(E).join(', ')+'</td></tr>';}));
    if(A.raros.length)b+='<div style="height:8px"></div>'+tab([['Fecha',62],['Administrativo',108],['Paquete',104],['Mensajero',92],['Qué pasó',0]],A.raros.map(function(r){return '<tr><td><b>'+dm(r.t)+'</b><br>'+hora(r.t)+'</td><td>'+E(tit(r.usr))+'</td><td><span class="u-c">'+E(r.e.codigo)+'</span><br><span class="u-g">'+E(r.e.cliente||'')+'</span></td><td>'+E(tit(r.e.mensajero)||'—')+'</td><td>'+r.tipos.map(function(t,i){return '<b>'+E(t)+'</b><br>'+E(r.dets[i]);}).join('<br>')+'</td></tr>';}));
    S.push(sec((++n)+'. Movimientos raros de administrativos ('+nAdm+')',b));
  }else S.push(sec((++n)+'. Movimientos raros de administrativos','<div class="u-ok">Sin movimientos fuera de lo normal en estos paquetes.</div>'));
  // falta de gestión
  if(conF.length){var fl=[];conF.forEach(function(i){i.alertas.forEach(function(a){fl.push({q:a.q,a:a,i:i});});});
    S.push(sec((++n)+'. Falta de gestión por responsable ('+pl(conF.length,'paquete','paquetes')+')',tab([['Responsable',150],['Paquetes',68,1],['Qué faltó',0]],agrupa(fl,function(f){return f.q;}).map(function(x){var cs={};x.l.forEach(function(f){cs[f.i.e.codigo]=1;});x.n=Object.keys(cs).length;return x;}).sort(function(a,b){return b.n-a.n;}).map(function(x){
      return '<tr><td><b>'+E(tit(x.k))+'</b></td><td class="n"><b>'+x.n+'</b></td><td>'+agrupa(x.l,function(f){return f.a.k;}).map(function(t){var NM={vencida:'Fecha prometida vencida',motivo:'Sin motivo',sinfecha:'Reagendado sin fecha nueva',fotos:'Sin fotos',gps:'Sin GPS',expres:'Cerrado a menos de 10 min de salir',noruta:'Nunca salió a ruta',intentos:'2 o más días de intento sin entregar',desentrego:'Marcó entregado y después lo cambió'};
        return '<div style="margin-bottom:3px"><b>'+NM[t.k]+' ('+t.l.length+'):</b> <span class="u-c" style="font-weight:400">'+t.l.map(function(f){return E(f.i.e.codigo);}).join(', ')+'</span></div>';}).join('')+'</td></tr>';}))));
  }
  if(A.resto.length)S.push(sec((++n)+'. Al día: con movimiento en las últimas 24 horas, programados o cerrados ('+A.resto.length+')',tab(COLS,A.resto.map(function(i,x){return fila(i,x+1);}))));
  var dist=function(t,f){return '<div style="flex:1;min-width:0">'+tab([[t,0],['Total',50,1],['Urgentes',68,1]],agrupa(A.items,f).map(function(x){var u=x.l.filter(function(i){return i.nivel;}).length;return '<tr><td>'+E(x.k)+'</td><td class="n"><b>'+x.l.length+'</b></td><td class="n" style="color:#b3261e;font-weight:800">'+(u||'')+'</td></tr>';}))+'</div>';};
  S.push(sec((++n)+'. Resumen por comuna y cliente','<div style="display:flex;gap:12px;align-items:flex-start">'+dist('Comuna',function(i){return tit(i.e.comuna)||'Sin comuna';})+dist('Cliente',function(i){return String(i.e.cliente||'').trim()||'Sin cliente';})+'</div>'));
  return {html:S.join(''),A:A};
}
window.__informeUrgencias={analizar:analizar,cuerpo:cuerpo};
})();
