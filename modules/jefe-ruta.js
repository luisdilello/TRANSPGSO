// Rol "Jefe de ruta" (05-12-2026): supervisa en tiempo real, SOLO LECTURA, a los mensajeros de su equipo
// (usuarios.equipo). Todo se lee por RPCs security definer (jefe_*), filtradas en el servidor a su equipo.
(function(){
var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useRef=React.useRef;
var db=(window.__app&&window.__app.db)||window.db;
var C={bg:'#12150d',panel:'#1f2318',panel2:'#272c1e',bd:'rgba(255,255,255,.09)',txt:'#f1ecda',sub:'rgba(233,228,210,.68)',dim:'rgba(233,228,210,.42)',oro:'#e8c766',verde:'#5fcf92',ambar:'#f2b45a',rojo:'#ff7f6e',azul:'#7fb2ff',morado:'#c79bff'};
var EST={entregado:['Entregado',C.verde],reprogramado:['Reprogramado',C.morado],cancelado:['Cancelado',C.rojo],en_ruta:['En ruta',C.azul],en_bodega:['En bodega',C.ambar],en_bodega_fecha:['Por fecha',C.ambar],retorno:['Retorno',C.rojo]};
var PALETA=['#e8c766','#7fb2ff','#5fcf92','#ff9d6e','#c79bff','#6ee0e0','#ff7fb0','#b8e06e'];
function hoyCL(){return new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function D(s){return new Date(s+'T12:00:00');}
function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function add(s,n){var d=D(s);d.setDate(d.getDate()+n);return ymd(d);}
function lunes(s){var d=D(s);d.setDate(d.getDate()-((d.getDay()+6)%7));return ymd(d);}
function tit(s){return String(s||'').toLowerCase().replace(/(^|\s)\S/g,function(m){return m.toUpperCase();});}
function corto(s){var p=tit(s).split(' ');return p[0]+(p[1]?' '+p[1][0]+'.':'');}
function hora(iso){try{return new Date(iso).toLocaleTimeString('es-CL',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit'});}catch(e){return '';}}
function hace(iso){if(!iso)return null;var m=Math.round((Date.now()-new Date(iso).getTime())/60000);if(m<1)return 'recién';if(m<60)return 'hace '+m+' min';var hh=Math.floor(m/60);return hh<24?'hace '+hh+' h '+(m%60)+' min':'hace '+Math.floor(hh/24)+' d';}
function pct(a,b){return b?Math.round(a*1000/b)/10:0;}
function okUrl(u){return typeof u==='string'&&/^https:\/\/tiambblslqdloeqdbhrs\.supabase\.co\/storage\/v1\/object\/public\//.test(u);}
function fotosDe(e){var f=e.fotos_entrega;if(typeof f==='string'){try{f=JSON.parse(f);}catch(x){f=null;}}if(!Array.isArray(f)||!f.length)return {fotos:[],video:null,nota:''};var u=f[f.length-1]||{};return {fotos:(u.fotos||[]).filter(okUrl),video:okUrl(u.video)?u.video:null,nota:u.nota||''};}
function useIntervalo(fn,ms,deps){useEffect(function(){fn();var t=setInterval(function(){if(document.visibilityState==='visible')fn();},ms);return function(){clearInterval(t);};},deps);}

function Chip(t,on,fn,color){return h('button',{key:t,type:'button',onClick:fn,style:{padding:'7px 13px',borderRadius:999,border:'1px solid '+(on?(color||C.oro):C.bd),background:on?(color||C.oro):'rgba(255,255,255,.04)',color:on?'#1a1d13':C.txt,fontWeight:800,fontSize:12.5,cursor:'pointer',whiteSpace:'nowrap',fontFamily:'inherit'}},t);}
function Caja(props){return h('div',{style:Object.assign({background:'linear-gradient(180deg,'+C.panel2+','+C.panel+')',border:'1px solid '+C.bd,borderRadius:16,padding:'14px 16px',boxShadow:'0 10px 24px rgba(0,0,0,.25), inset 0 1px 0 rgba(255,255,255,.05)'},props.style||{})},props.children);}
function Num(v,lbl,col){return h('div',{style:{textAlign:'center',minWidth:58}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,lineHeight:1,color:col||C.txt}},v),h('div',{style:{fontSize:10,fontWeight:800,letterSpacing:.6,color:C.sub,textTransform:'uppercase',marginTop:2}},lbl));}
function Periodo(p){var hoy=hoyCL();var ops=[['hoy','Hoy'],['ayer','Ayer'],['semana','Esta semana'],['mes','Mes'],['rango','Rango']];
  return h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}},ops.map(function(o){return Chip(o[1],p.modo===o[0],function(){p.set(o[0]);});}),
    p.modo==='rango'&&h('div',{style:{display:'flex',gap:6,alignItems:'center'}},
      h('input',{type:'date',value:p.desde,max:hoy,onChange:function(e){p.setR(e.target.value,p.hasta);},style:inpSt}),h('span',{style:{color:C.sub}},'al'),
      h('input',{type:'date',value:p.hasta,max:hoy,onChange:function(e){p.setR(p.desde,e.target.value);},style:inpSt})));}
var inpSt={padding:'6px 8px',borderRadius:9,border:'1px solid '+C.bd,background:'rgba(0,0,0,.3)',color:C.txt,fontFamily:'inherit',fontWeight:700,colorScheme:'dark'};
function rangoDe(modo,d,hs){var hoy=hoyCL();if(modo==='hoy')return [hoy,hoy];if(modo==='ayer'){var a=add(hoy,-1);return [a,a];}if(modo==='semana')return [lunes(hoy),hoy];if(modo==='mes')return [hoy.slice(0,8)+'01',hoy];return [d||hoy,hs||hoy];}

// ── POR COBRAR: dinero que el mensajero cobró y todavía no rinde (queda hasta que la oficina registre la rendición) ──
function $$(n){return '$'+Math.round(+n||0).toLocaleString('es-CL');}
var FORMA={efectivo:'Efectivo',transferencia:'Transferencia',debito:'Débito',credito:'Crédito',tarjeta:'Tarjeta'};
function usePorCobrar(){var _d=useState(null),d=_d[0],setD=_d[1];useIntervalo(function(){db.rpc('jefe_por_cobrar').then(function(r){if(r.data)setD(r.data);});},30000,[]);return d;}
function diasDesde(iso){if(!iso)return 0;var a=new Date(new Date(iso).toLocaleDateString('en-CA',{timeZone:'America/Santiago'})+'T12:00:00');return Math.round((D(hoyCL())-a)/86400000);}
function AvisoCobros(p){var d=p.data;if(!d||!(d.por_rendir||[]).length)return null;var mano=0,tr=0,por={};d.por_rendir.forEach(function(x){if(x.destino==='mensajero')mano+=+x.monto||0;else tr+=+x.monto||0;por[x.mensajero]=1;});
  return h('button',{type:'button',onClick:p.ir,style:{textAlign:'left',width:'100%',cursor:'pointer',fontFamily:'inherit',color:C.txt,background:'linear-gradient(180deg,rgba(255,127,110,.18),rgba(255,127,110,.08))',border:'1px solid rgba(255,127,110,.55)',borderRadius:16,padding:'12px 16px',display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}},
    h('div',{style:{flex:1,minWidth:200}},h('div',{style:{fontWeight:900,color:C.rojo,fontSize:14}},'Dinero sin rendir · '+d.por_rendir.length+' paquete'+(d.por_rendir.length===1?'':'s')),
      h('div',{style:{fontSize:12.5,color:C.sub,marginTop:2}},Object.keys(por).map(tit).join(', '))),
    h('div',{style:{textAlign:'right'}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,color:C.rojo,lineHeight:1}},$$(mano)),h('div',{style:{fontSize:11,color:C.sub,fontWeight:700}},'en mano'+(tr?' · + '+$$(tr)+' transf.':''))));}
function PorCobrar(p){var d=usePorCobrar();var _f=useState(''),fil=_f[0],setFil=_f[1];
  if(!d)return h('div',{style:{color:C.sub,padding:20}},'Cargando…');
  var pr=(d.por_rendir||[]).filter(function(x){return !fil||x.mensajero===fil;}),er=(d.en_ruta||[]).filter(function(x){return !fil||x.mensajero===fil;});
  var grupos={};pr.forEach(function(x){(grupos[x.mensajero]=grupos[x.mensajero]||[]).push(x);});
  function fila(x,rendir){var dd=rendir?diasDesde(x.cobro_at):0;var tr=rendir&&x.destino!=='mensajero';
    return h('div',{key:x.codigo,style:{display:'flex',gap:10,alignItems:'center',padding:'9px 0',borderTop:'1px solid '+C.bd,flexWrap:'wrap'}},
      h('div',{style:{flex:1,minWidth:180,fontSize:12.5,color:C.sub,lineHeight:1.4}},h('span',{style:{fontFamily:'JetBrains Mono',color:C.txt,fontWeight:700}},x.codigo),' · '+tit(x.comuna||''),h('br'),
        [tit(x.destinatario||''),x.cliente||''].filter(Boolean).join(' · '),rendir?h('div',{style:{fontWeight:700,color:tr?C.azul:(dd>=1?C.rojo:C.ambar)}},(FORMA[x.forma]||tit(x.forma||'Sin forma'))+(tr?' a TransPgso · la oficina debe confirmarla':' · cobrado '+(dd===0?'hoy ':dd===1?'ayer ':'hace '+dd+' días ')+hora(x.cobro_at))):h('div',{style:{color:C.azul,fontWeight:700}},'Aún no entregado · '+((EST[x.estado]||[x.estado])[0]))),
      h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,color:rendir?(tr?C.azul:C.rojo):C.txt}},$$(x.monto)));}
  var tot=0,mano=0;pr.forEach(function(x){tot+=+x.monto||0;if(x.destino==='mensajero')mano+=+x.monto||0;});
  return h('div',{style:{display:'flex',flexDirection:'column',gap:12}},
    h('div',{style:{display:'flex',gap:6,overflowX:'auto',paddingBottom:2}},Chip('Todos',!fil,function(){setFil('');}),(p.equipo||[]).map(function(m){return Chip(corto(m),fil===m,function(){setFil(m);});})),
    h(Caja,{style:{display:'flex',gap:10,flexWrap:'wrap',justifyContent:'space-between',alignItems:'center'}},
      h('div',null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.2,color:'#fff'}},'Por rendir'),h('div',{style:{fontSize:12,color:C.sub}},'Queda aquí hasta que la oficina registre la rendición')),
      h('div',{style:{display:'flex',gap:8}},Num(pr.length,'Paquetes',pr.length?C.rojo:C.verde),Num($$(mano),'En mano',mano?C.rojo:C.txt),Num($$(tot-mano),'Transf.',C.azul))),
    pr.length===0?h(Caja,null,h('div',{style:{color:C.verde,fontWeight:800}},'Todo rendido. Nadie del equipo tiene dinero pendiente.')):
    Object.keys(grupos).map(function(m){var l=grupos[m];var s=0,sm=0;l.forEach(function(x){s+=+x.monto||0;if(x.destino==='mensajero')sm+=+x.monto||0;});
      return h(Caja,{key:m,style:{borderLeft:'3px solid '+C.rojo}},h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginBottom:4}},
        h('b',{style:{fontSize:15}},tit(m)),h('span',{style:{fontWeight:900,color:C.rojo,fontSize:13}},'Debe entregar '+$$(sm)+(s>sm?' · + '+$$(s-sm)+' transf.':''))),l.map(function(x){return fila(x,true);}));}),
    er.length?h(Caja,null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:20,letterSpacing:1.1,color:'#fff'}},'Por cobrar en ruta ('+er.length+')'),h('div',{style:{fontSize:12,color:C.sub,marginBottom:4}},'Paquetes con cobro que todavía no se entregan'),er.map(function(x){return fila(x,false);})):null);}

// ── CARGA DE RUTAS FIJAS (15-12-2026): cuánto hay para las comunas que hace el equipo, para planificar AM y PM ──
function Carga(p){var _d=useState(null),d=_d[0],setD=_d[1];var _e=useState(''),err=_e[0],setErr=_e[1];var _f=useState(''),fil=_f[0],setFil=_f[1];
  useIntervalo(function(){db.rpc('jefe_carga').then(function(r){if(r.error)setErr(r.error.message);else{setErr('');setD(r.data);}});},60000,[]);
  if(err)return h(Caja,null,h('div',{style:{color:C.rojo,fontWeight:800}},'No se pudo cargar: '+err));
  if(!d)return h('div',{style:{color:C.sub,padding:20}},'Cargando…');
  var rutas=d.rutas||[],coms=d.comunas||[];var byC={};coms.forEach(function(c){byC[c.comuna]=c;});
  if(!rutas.length)return h(Caja,null,h('div',{style:{color:C.ambar,fontWeight:800}},'Tu equipo no tiene rutas fijas para hoy. La administración las asigna en Planificar salida.'));
  var T={ps:0,er:0,am:0,pm:0};coms.forEach(function(c){T.ps+=+c.por_salir||0;T.er+=+c.en_ruta||0;T.am+=+c.hoy_am||0;T.pm+=+c.hoy_pm||0;});
  var sinRuta=(p.equipo||[]).filter(function(m){return !rutas.some(function(r){return r.m===String(m).toUpperCase().trim();});});
  function tag(t,n,col){return n?h('span',{style:{fontSize:11,fontWeight:800,padding:'3px 8px',borderRadius:999,background:col+'22',color:col,border:'1px solid '+col+'55',whiteSpace:'nowrap'}},t+' '+n):null;}
  function filaC(cn,yo){var c=byC[cn]||{comuna:cn};var otros=(c.mensajeros||[]).filter(function(x){return x!==yo;});
    return h('div',{key:cn,style:{display:'flex',gap:12,alignItems:'center',padding:'11px 0',borderTop:'1px solid '+C.bd,flexWrap:'wrap'}},
      h('div',{style:{flex:'1 1 180px',minWidth:0}},
        h('div',{style:{fontWeight:900,fontSize:15}},tit(cn)),
        otros.length?h('div',{style:{fontSize:11.5,color:C.dim,marginTop:1}},'Compartida con '+otros.map(corto).join(', ')):null,
        h('div',{style:{display:'flex',gap:5,flexWrap:'wrap',marginTop:6}},
          tag('Atrasados',+c.atrasados,C.rojo),tag('Reprogramados',+c.reprog,C.morado),tag('Por fecha',+c.por_fecha,C.ambar),tag('Periferia',+c.periferia,C.azul),tag('Por cobrar',+c.por_cobrar,C.oro))),
      h('div',{style:{display:'flex',gap:6}},Num(+c.por_salir||0,'Por salir',(+c.por_salir)?C.oro:C.dim),Num(+c.en_ruta||0,'En ruta',C.azul),Num((+c.hoy_am||0)+' / '+(+c.hoy_pm||0),'Hoy AM / PM',C.txt)));}
  var lista=rutas.filter(function(r){return !fil||r.m===fil;});
  return h('div',{style:{display:'flex',flexDirection:'column',gap:12}},
    h('div',{style:{display:'flex',gap:6,overflowX:'auto',paddingBottom:2}},Chip('Todos',!fil,function(){setFil('');}),rutas.map(function(r){return Chip(corto(r.m),fil===r.m,function(){setFil(r.m);});})),
    h(Caja,{style:{display:'flex',gap:10,flexWrap:'wrap',justifyContent:'space-between',alignItems:'center'}},
      h('div',null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.2,color:'#fff'}},'Carga de rutas fijas'),
        h('div',{style:{fontSize:12,color:C.sub}},'Solo las comunas que hace tu equipo · se actualiza cada minuto')),
      h('div',{style:{display:'flex',gap:8}},Num(T.ps,'Por salir',C.oro),Num(T.er,'En ruta',C.azul),Num(T.am,'Ingreso AM',C.txt),Num(T.pm,'Ingreso PM',C.txt))),
    lista.map(function(r){var tot=0;(r.comunas||[]).forEach(function(cn){tot+=+((byC[cn]||{}).por_salir)||0;});
      return h(Caja,{key:r.m},
        h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginBottom:2}},
          h('b',{style:{fontSize:16}},tit(r.m)),h('span',{style:{fontWeight:900,color:C.oro,fontSize:13}},tot+' por salir en '+(r.comunas||[]).length+' comuna'+((r.comunas||[]).length===1?'':'s'))),
        (r.comunas||[]).slice().sort(function(a,b){return (+((byC[b]||{}).por_salir)||0)-(+((byC[a]||{}).por_salir)||0);}).map(function(cn){return filaC(cn,r.m);}));}),
    sinRuta.length&&!fil?h('div',{style:{fontSize:12,color:C.dim}},'Sin ruta fija hoy: '+sinRuta.map(tit).join(', ')):null,
    h('div',{style:{fontSize:11.5,color:C.dim}},'Por salir: en bodega + reprogramados + los de fecha programada que vencen hoy. Hoy AM / PM: paquetes que entraron hoy antes y después de las 13:00. Periferia ya va incluida en Por salir.'));}

// ── INICIO: resumen del día por mensajero ──
function Inicio(p){var _r=useState(null),res=_r[0],setRes=_r[1];var hoy=hoyCL();var cob=usePorCobrar();
  useIntervalo(function(){db.rpc('jefe_resumen',{p_desde:hoy,p_hasta:hoy}).then(function(r){if(r.data)setRes(r.data);});},30000,[]);
  if(!res)return h('div',{style:{color:C.sub,padding:20}},'Cargando…');
  var t={e:0,r:0,c:0,ru:0,i:0};res.forEach(function(x){t.e+=x.entregados_hoy;t.r+=x.reprogramados;t.c+=x.cancelados;t.ru+=x.en_ruta_ahora;t.i+=x.incidencias;});
  return h('div',{style:{display:'flex',flexDirection:'column',gap:12}},
    h(AvisoCobros,{data:cob,ir:p.irCobros}),
    h(Caja,{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',justifyContent:'space-between'}},
      h('div',null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:22,letterSpacing:1.2,color:'#fff'}},'Tu equipo hoy'),h('div',{style:{fontSize:12,color:C.sub}},res.length+' mensajeros · se actualiza solo')),
      h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},Num(t.e,'Entregados',C.verde),Num(t.ru,'En ruta',C.azul),Num(t.r,'Reprog.',C.morado),Num(t.i,'Incidencias',t.i?C.ambar:C.txt))),
    h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(250px,1fr))',gap:10}},res.map(function(x,i){
      var tot=x.entregados_hoy+x.reprogramados+x.cancelados;var ef=pct(x.entregados_hoy,tot);var ult=x.ultima_gestion;var min=ult?(Date.now()-new Date(ult).getTime())/60000:1e9;
      var colU=min<30?C.verde:min<90?C.ambar:C.rojo;
      return h('button',{key:x.mensajero,type:'button',onClick:function(){p.ver(x.mensajero);},style:{textAlign:'left',cursor:'pointer',fontFamily:'inherit',color:C.txt,background:'linear-gradient(180deg,'+C.panel2+','+C.panel+')',border:'1px solid '+C.bd,borderTop:'3px solid '+PALETA[i%PALETA.length],borderRadius:16,padding:'12px 14px',display:'flex',flexDirection:'column',gap:8}},
        h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}},h('b',{style:{fontSize:15}},tit(x.mensajero)),
          h('span',{style:{fontSize:11,fontWeight:800,color:colU}},ult?'Última gestión '+hace(ult):'Sin gestiones hoy')),
        h('div',{style:{display:'flex',justifyContent:'space-between'}},Num(x.entregados_hoy,'Entregados',C.verde),Num(x.en_ruta_ahora,'En ruta',C.azul),Num(x.reprogramados,'Reprog.',C.morado),Num(x.incidencias,'Incid.',x.incidencias?C.ambar:C.dim)),
        h('div',{style:{display:'flex',alignItems:'center',gap:8}},h('div',{style:{flex:1,height:7,borderRadius:5,background:'rgba(255,255,255,.1)',overflow:'hidden'}},h('div',{style:{width:ef+'%',height:'100%',background:ef>=95?C.verde:ef>=85?C.ambar:C.rojo}})),
          h('span',{style:{fontFamily:'JetBrains Mono',fontSize:11.5,color:C.sub}},tot?'Ef. '+ef+'%':'Ef. —')));})));}

// ── ENTREGAS: cantidades por período ──
function Entregas(){var _m=useState('semana'),modo=_m[0],setModo=_m[1];var hoy=hoyCL();var _d=useState(lunes(hoy)),desde=_d[0],setDesde=_d[1];var _h=useState(hoy),hasta=_h[0],setHasta=_h[1];
  var _r=useState(null),res=_r[0],setRes=_r[1];var rg=rangoDe(modo,desde,hasta);
  useIntervalo(function(){setRes(null);db.rpc('jefe_resumen',{p_desde:rg[0],p_hasta:rg[1]}).then(function(r){if(r.data)setRes(r.data);});},60000,[rg[0],rg[1]]);
  var th={padding:'8px 10px',fontSize:10.5,fontWeight:900,letterSpacing:.8,color:C.oro,textTransform:'uppercase',textAlign:'right',borderBottom:'1px solid '+C.bd,whiteSpace:'nowrap'};
  var td={padding:'9px 10px',fontSize:13,textAlign:'right',borderBottom:'1px solid rgba(255,255,255,.05)',fontFamily:'JetBrains Mono'};
  var dias=[];if(res){for(var s=rg[0];s<=rg[1]&&dias.length<31;s=add(s,1))dias.push(s);}
  var t={e:0,r:0,c:0,n:0};(res||[]).forEach(function(x){t.e+=x.entregados;t.r+=x.reprogramados;t.c+=x.cancelados;t.n+=x.total;});
  return h('div',{style:{display:'flex',flexDirection:'column',gap:12}},
    h(Caja,null,h(Periodo,{modo:modo,set:setModo,desde:desde,hasta:hasta,setR:function(a,b){setDesde(a);setHasta(b<a?a:b);}}),
      h('div',{style:{fontSize:12,color:C.sub,marginTop:8}},'Del '+rg[0].split('-').reverse().join('-')+' al '+rg[1].split('-').reverse().join('-')+' · por fecha de recepción del paquete')),
    !res?h('div',{style:{color:C.sub,padding:14}},'Cargando…'):
    h(Caja,{style:{padding:0,overflowX:'auto'}},h('table',{style:{width:'100%',borderCollapse:'collapse',minWidth:560,color:C.txt}},
      h('thead',null,h('tr',null,h('th',{style:Object.assign({},th,{textAlign:'left'})},'Mensajero'),h('th',{style:th},'Entregados'),h('th',{style:th},'Reprog.'),h('th',{style:th},'Cancel.'),h('th',{style:th},'Total'),h('th',{style:th},'Ef. total'),h('th',{style:th},'Ef. operativa'))),
      h('tbody',null,res.map(function(x){var op=x.entregados+x.reprogramados+x.cancelados;return h('tr',{key:x.mensajero},
        h('td',{style:Object.assign({},td,{textAlign:'left',fontFamily:'inherit',fontWeight:800})},tit(x.mensajero)),h('td',{style:Object.assign({},td,{color:C.verde,fontWeight:800})},x.entregados),h('td',{style:Object.assign({},td,{color:C.morado})},x.reprogramados),
        h('td',{style:Object.assign({},td,{color:C.rojo})},x.cancelados),h('td',{style:td},x.total),h('td',{style:td},pct(x.entregados,x.total)+'%'),h('td',{style:td},pct(x.entregados,op)+'%'));}),
        h('tr',null,h('td',{style:Object.assign({},td,{textAlign:'left',fontFamily:'inherit',fontWeight:900,color:C.oro})},'TOTAL'),h('td',{style:Object.assign({},td,{fontWeight:900,color:C.verde})},t.e),h('td',{style:td},t.r),h('td',{style:td},t.c),h('td',{style:td},t.n),h('td',{style:td},pct(t.e,t.n)+'%'),h('td',{style:td},pct(t.e,t.e+t.r+t.c)+'%'))))),
    res&&dias.length>1&&h(Caja,{style:{padding:0,overflowX:'auto'}},h('div',{style:{padding:'12px 14px 4px',fontFamily:'Bebas Neue',fontSize:18,letterSpacing:1,color:'#fff'}},'Entregados por día'),
      h('table',{style:{borderCollapse:'collapse',color:C.txt,minWidth:'100%'}},h('thead',null,h('tr',null,h('th',{style:Object.assign({},th,{textAlign:'left'})},''),dias.map(function(d){var dd=D(d);return h('th',{key:d,style:th},['Do','Lu','Ma','Mi','Ju','Vi','Sá'][dd.getDay()]+' '+dd.getDate());}))),
        h('tbody',null,res.map(function(x){var mx=Math.max.apply(null,dias.map(function(d){return (x.por_dia||{})[d]||0;}).concat([1]));return h('tr',{key:x.mensajero},h('td',{style:Object.assign({},td,{textAlign:'left',fontFamily:'inherit',fontWeight:800,whiteSpace:'nowrap'})},corto(x.mensajero)),
          dias.map(function(d){var v=(x.por_dia||{})[d]||0;return h('td',{key:d,style:Object.assign({},td,{background:v?'rgba(95,207,146,'+(0.08+0.32*v/mx)+')':'transparent',color:v?C.txt:C.dim})},v||'·');}));})))));}

// ── FIRMAS EN VIVO: gestiones del equipo con fotos ──
function Vivo(p){var _l=useState(null),lista=_l[0],setLista=_l[1];var _f=useState(p.filtro||''),fil=_f[0],setFil=_f[1];var _v=useState(null),visor=_v[0],setVisor=_v[1];
  useEffect(function(){setFil(p.filtro||'');},[p.filtro]);
  useIntervalo(function(){var desde=new Date(hoyCL()+'T00:00:00-03:00').toISOString();db.rpc('jefe_gestiones',{p_desde:desde,p_limit:200}).then(function(r){if(r.data)setLista(r.data);});},20000,[]);
  var vis=(lista||[]).filter(function(e){return !fil||String(e.mensajero).toUpperCase()===fil;});
  return h('div',{style:{display:'flex',flexDirection:'column',gap:12}},
    h('div',{style:{display:'flex',gap:6,overflowX:'auto',paddingBottom:2}},Chip('Todos',!fil,function(){setFil('');}),(p.equipo||[]).map(function(m){return Chip(corto(m),fil===m,function(){setFil(m);});})),
    !lista?h('div',{style:{color:C.sub,padding:14}},'Cargando…'):vis.length===0?h(Caja,null,h('div',{style:{color:C.sub}},'Todavía no hay gestiones hoy.')):
    h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:10}},vis.map(function(e){var f=fotosDe(e);var es=EST[e.estado]||[e.estado,C.sub];
      return h(Caja,{key:e.codigo+e.updated_at,style:{padding:12,display:'flex',flexDirection:'column',gap:8,borderLeft:'3px solid '+es[1]}},
        h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}},h('b',{style:{fontSize:14}},tit(e.mensajero)),h('span',{style:{fontSize:11.5,fontWeight:900,color:es[1]}},es[0].toUpperCase()+' · '+hora(e.updated_at))),
        h('div',{style:{fontSize:12.5,color:C.sub,lineHeight:1.4}},h('span',{style:{fontFamily:'JetBrains Mono',color:C.txt}},e.codigo),' · '+(e.comuna||''),h('br'),tit(e.destinatario||'')+(e.direccion?' · '+e.direccion:'')),
        f.nota?h('div',{style:{fontSize:12.5,color:C.txt,background:'rgba(0,0,0,.25)',borderRadius:8,padding:'6px 9px'}},f.nota):null,
        f.fotos.length?h('div',{style:{display:'flex',gap:6,overflowX:'auto'}},f.fotos.map(function(u,i){return h('img',{key:u,src:u,loading:'lazy',alt:'Foto '+(i+1),onClick:function(){setVisor({fotos:f.fotos,i:i});},style:{width:84,height:84,objectFit:'cover',borderRadius:9,cursor:'zoom-in',border:'1px solid '+C.bd,flexShrink:0}});})):
          h('div',{style:{fontSize:12,color:e.estado==='entregado'?C.rojo:C.dim,fontWeight:700}},e.estado==='entregado'?'Sin fotos':'Sin fotos (no es entrega)'),
        f.video?h('a',{href:f.video,target:'_blank',rel:'noopener',style:{fontSize:12.5,fontWeight:800,color:C.oro}},'Ver video de la entrega'):null);})),
    visor&&h('div',{onClick:function(ev){if(ev.target===ev.currentTarget)setVisor(null);},style:{position:'fixed',inset:0,zIndex:9999,background:'rgba(0,0,0,.92)',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:10,padding:12}},
      h('img',{src:visor.fotos[visor.i],alt:'Foto',style:{maxWidth:'100%',maxHeight:'80vh',objectFit:'contain',borderRadius:10}}),
      h('div',{style:{display:'flex',gap:8}},visor.fotos.length>1&&Chip('Anterior',false,function(){setVisor({fotos:visor.fotos,i:(visor.i-1+visor.fotos.length)%visor.fotos.length});}),
        Chip('Cerrar',true,function(){setVisor(null);}),visor.fotos.length>1&&Chip('Siguiente',false,function(){setVisor({fotos:visor.fotos,i:(visor.i+1)%visor.fotos.length});}))));}

// ── INCIDENCIAS: solo lectura ──
function Incidencias(p){var _m=useState('semana'),modo=_m[0],setModo=_m[1];var hoy=hoyCL();var _d=useState(lunes(hoy)),desde=_d[0],setDesde=_d[1];var _h=useState(hoy),hasta=_h[0],setHasta=_h[1];
  var _r=useState(null),res=_r[0],setRes=_r[1];var _f=useState(''),fil=_f[0],setFil=_f[1];var rg=rangoDe(modo,desde,hasta);
  useIntervalo(function(){setRes(null);db.rpc('jefe_incidencias',{p_desde:rg[0],p_hasta:rg[1]}).then(function(r){if(r.data)setRes(r.data);});},60000,[rg[0],rg[1]]);
  var vis=(res||[]).filter(function(x){return !fil||String(x.mensajero).toUpperCase()===fil;});
  return h('div',{style:{display:'flex',flexDirection:'column',gap:12}},
    h(Caja,null,h(Periodo,{modo:modo,set:setModo,desde:desde,hasta:hasta,setR:function(a,b){setDesde(a);setHasta(b<a?a:b);}}),
      h('div',{style:{display:'flex',gap:6,overflowX:'auto',marginTop:10}},Chip('Todos',!fil,function(){setFil('');}),(p.equipo||[]).map(function(m){var n=(res||[]).filter(function(x){return String(x.mensajero).toUpperCase()===m;}).length;return Chip(corto(m)+' · '+n,fil===m,function(){setFil(m);});}))),
    !res?h('div',{style:{color:C.sub,padding:14}},'Cargando…'):vis.length===0?h(Caja,null,h('div',{style:{color:C.verde,fontWeight:800}},'Sin incidencias en este período.')):
    vis.map(function(x){var ev=Array.isArray(x.evidencias)?x.evidencias:[];var est=x.decision?(x.decision==='descartar'||x.decision==='descartada'?'Descartada':x.decision==='correctiva'?'Correctiva':x.decision==='multa'?'Con descuento':tit(x.decision)):x.resuelto?'Gestionada':'En revisión';
      return h(Caja,{key:x.id,style:{padding:12,borderLeft:'3px solid '+C.ambar,display:'flex',flexDirection:'column',gap:6}},
        h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,flexWrap:'wrap'}},h('b',{style:{fontSize:14}},tit(x.mensajero)),h('span',{style:{fontSize:11.5,fontWeight:800,color:C.sub}},String(x.fecha).split('-').reverse().join('-')+' · '+est)),
        h('div',{style:{fontWeight:800,color:C.ambar,fontSize:13.5}},x.motivo||'Incidencia'),
        x.comentario?h('div',{style:{fontSize:13,color:C.txt}},x.comentario):null,
        x.codigo?h('div',{style:{fontSize:12,color:C.sub}},'Código ',h('span',{style:{fontFamily:'JetBrains Mono',color:C.txt}},x.codigo),x.comuna?' · '+x.comuna:''):null,
        ev.length?h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},ev.map(function(u,i){var url=typeof u==='string'?u:(u&&(u.url||u.publicUrl));return okUrl(url)?h('a',{key:i,href:url,target:'_blank',rel:'noopener',style:{fontSize:12,fontWeight:800,color:C.oro}},'Evidencia '+(i+1)):null;})):null);}),
    h('div',{style:{fontSize:11.5,color:C.dim}},'Solo lectura. Las decisiones y descuentos los maneja la administración.'));}

// ── BUSCAR: por código, dirección, destinatario, comuna, teléfono o cliente ──
// 09-12-2026: Pagos del equipo -- el detalle de pago de cada mensajero del equipo que Luis publica desde el Archivo de Pago (al marcar Pagado).
// 18-12-2026: Ruleta del equipo: premios ganados (giro y podio), montos, si ya se pagaron, y cómo funciona.
function Ruleta(p){var _d=useState(null),d=_d[0],setD=_d[1];var _e=useState(''),err=_e[0],setErr=_e[1];
  useEffect(function(){db.rpc('jefe_ruleta').then(function(r){if(r.error)setErr(r.error.message);else setD(r.data||{});});},[]);
  if(err)return h(Caja,null,h('div',{style:{color:C.rojo,fontWeight:800}},'No se pudo cargar: '+err));
  if(!d)return h('div',{style:{color:C.sub,padding:20}},'Cargando…');
  var rg=d.reglas||{},G=d.giros||[];var DIAS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];var dia=DIAS[+rg.dia_apertura||2];
  var pu=rg.puestos||[10000,5000,5000];var $=function(n){return '$'+Math.round(+n||0).toLocaleString('es-CL');};
  var porSem={};G.forEach(function(g){(porSem[g.semana]=porSem[g.semana]||[]).push(g);});var sems=Object.keys(porSem).sort().reverse();
  var tot=G.reduce(function(a,g){return a+(+g.monto||0);},0),pend=G.filter(function(g){return !g.pagado;}).reduce(function(a,g){return a+(+g.monto||0);},0);
  var porM={};G.forEach(function(g){var k=g.mensajero;var r=porM[k]=porM[k]||{m:k,n:0,t:0,podio:0};r.n++;r.t+=(+g.monto||0);if(g.tipo==='puesto')r.podio++;});var rank=Object.keys(porM).map(function(k){return porM[k];}).sort(function(a,b){return b.t-a.t;});
  function regla(n,t,txt){return h('div',{style:{display:'flex',gap:10,alignItems:'flex-start',padding:'8px 0',borderTop:n>1?'1px solid '+C.bd:'none'}},h('span',{style:{fontFamily:'Bebas Neue',fontSize:20,color:C.oro,minWidth:22}},n),h('div',null,h('div',{style:{fontWeight:900,fontSize:14}},t),h('div',{style:{fontSize:12.5,color:C.sub,fontWeight:600,marginTop:2,lineHeight:1.45}},txt)));}
  return h('div',{style:{display:'flex',flexDirection:'column',gap:12}},
    h(Caja,null,h('div',{style:{fontFamily:'Bebas Neue',fontSize:24,letterSpacing:1}},'Cómo funciona la ruleta'),
      regla(1,'Se abre el '+dia,'Cada semana (lunes a domingo) se evalúa y la ruleta se abre el '+dia+' siguiente en la app de cada mensajero. Antes de ese día se ve, pero no se puede girar.'),
      regla(2,'Cómo ganar el giro','Terminar la semana con Copa de Oro o mejor, efectividad de '+(rg.min_efectividad||98)+'% o más y '+(rg.sin_incidencias!==false?'sin incidencias: una correctiva o una multa en la semana quita el giro':'sin multas')+'. Es un giro por semana.'),
      regla(3,'Premio por quedar en el podio','Además del giro, los 3 primeros de la semana sin incidencias ganan un premio fijo: 1º lugar '+$(pu[0])+', 2º lugar '+$(pu[1])+', 3º lugar '+$(pu[2])+'.'),
      regla(4,'Cómo se paga','Los premios en dinero se pagan en el pago semanal del mensajero.')),
    h('div',{style:{display:'flex',gap:10,flexWrap:'wrap'}},
      h(Caja,{style:{flex:'1 1 160px'}},Num(G.length,'premios ganados',C.oro)),h(Caja,{style:{flex:'1 1 160px'}},h('div',{style:{textAlign:'center'}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,color:C.verde}},$(tot)),h('div',{style:{fontSize:11,color:C.sub,fontWeight:800}},'total ganado (12 semanas)'))),
      h(Caja,{style:{flex:'1 1 160px'}},h('div',{style:{textAlign:'center'}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,color:pend?C.ambar:C.verde}},$(pend)),h('div',{style:{fontSize:11,color:C.sub,fontWeight:800}},'por pagar')))),
    rank.length?h(Caja,null,h('div',{style:{fontWeight:900,marginBottom:6}},'Por mensajero'),rank.map(function(r){return h('div',{key:r.m,style:{display:'flex',justifyContent:'space-between',gap:10,padding:'7px 0',borderTop:'1px solid '+C.bd,fontSize:13.5,fontWeight:700}},h('span',null,tit(r.m)),h('span',{style:{color:C.sub}},r.n+' premio'+(r.n>1?'s':'')+(r.podio?' · '+r.podio+' podio':'')),h('b',{style:{color:C.oro}},$(r.t)));})):null,
    sems.length===0?h(Caja,null,h('div',{style:{color:C.sub,fontWeight:700}},'Nadie del equipo ha ganado todavía en las últimas 12 semanas.')):
    sems.map(function(sm){var L=porSem[sm];return h(Caja,{key:sm},h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:6}},h('b',null,'Semana del '+sm.slice(8,10)+'-'+sm.slice(5,7)+' al '+add(sm,6).slice(8,10)+'-'+add(sm,6).slice(5,7)),h('span',{style:{color:C.oro,fontWeight:900}},$(L.reduce(function(a,g){return a+(+g.monto||0);},0)))),
      L.map(function(g,i){var pod=g.tipo==='puesto';return h('div',{key:i,style:{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',padding:'8px 0',borderTop:'1px solid '+C.bd}},
        h('span',{style:{fontSize:11,fontWeight:900,padding:'3px 8px',borderRadius:999,background:(pod?C.oro:C.azul)+'22',color:pod?C.oro:C.azul,border:'1px solid '+(pod?C.oro:C.azul)+'55'}},pod?'Podio':'Giro'),
        h('div',{style:{flex:'1 1 160px'}},h('div',{style:{fontWeight:900}},tit(g.mensajero)),h('div',{style:{fontSize:11.5,color:C.sub,fontWeight:700}},(g.entregas?g.entregas+' entregas · ':'')+(g.efectividad?g.efectividad+'% efectividad':''))),
        h('div',{style:{fontWeight:800}},g.premio+(g.detalle?' · '+g.detalle:'')),h('b',{style:{color:C.oro,minWidth:70,textAlign:'right'}},$(g.monto)),
        h('span',{style:{fontSize:11,fontWeight:800,color:g.pagado?C.verde:C.ambar}},g.pagado?'Pagado':'Por pagar'));}));}));}
function Pagos(p){var _l=useState(null),lista=_l[0],setLista=_l[1];var _d=useState(null),doc=_d[0],setDoc=_d[1];
  useEffect(function(){db.from('pagos_publicados').select('semana,mensajero,total,pagado,doc').order('semana',{ascending:false}).limit(400).then(function(r){setLista((r&&r.data)||[]);}).catch(function(){setLista([]);});},[]);
  function dmy(f){return f?String(f).slice(0,10).split('-').reverse().join('-'):'';}
  function abrir(x){var ld=window.loadScriptOnce?window.loadScriptOnce('doc-pdf','modules/doc-pdf.js'):Promise.resolve();ld.then(function(){setDoc(window.__docPDF.documentoHTML(x.doc).replace('</body>','<style>@media (max-width:820px){.acciones{flex-wrap:wrap;padding:8px}.acciones button.sec:nth-child(2){display:none}#doc{margin:6px auto!important;box-shadow:none!important}}</style><script>(function(){var d=document.getElementById(\"doc\");function fit(){var w=window.innerWidth;if(w<820){d.style.zoom=((w-8)/794).toFixed(4);}else{d.style.zoom=\"\";}}fit();window.addEventListener(\"resize\",fit);var o=window.descargarPDF;if(o){window.descargarPDF=function(){d.style.zoom=\"\";o();setTimeout(fit,7000);};}})();<\/script>'+'</body>'));}).catch(function(){});}
  if(doc)return h('div',{style:{position:'fixed',inset:0,zIndex:9000,background:C.bg,display:'flex',flexDirection:'column'}},h('div',{style:{display:'flex',alignItems:'center',gap:10,padding:'10px 14px',background:C.panel,color:C.txt}},h('button',{type:'button',onClick:function(){setDoc(null);},style:{border:'none',background:'rgba(255,255,255,.1)',color:C.txt,borderRadius:10,padding:'8px 14px',fontWeight:800}},'Volver'),h('b',null,'Detalle de pago')),
    h('iframe',{title:'Detalle de pago',srcDoc:doc,style:{flex:1,border:'none',background:'#fff',width:'100%'}}));
  if(lista===null)return h('div',{style:{color:C.sub,padding:20}},'Cargando…');
  if(!lista.length)return h('div',{style:{color:C.sub,padding:20}},'Aún no hay pagos publicados de tu equipo.');
  var sem={};lista.forEach(function(x){(sem[x.semana]=sem[x.semana]||[]).push(x);});
  return h('div',{style:{display:'flex',flexDirection:'column',gap:14}},Object.keys(sem).sort().reverse().map(function(k){var L=sem[k].sort(function(a,b){return a.mensajero.localeCompare(b.mensajero);});var tot=L.reduce(function(a,x){return a+(+x.total||0);},0);
    return h('div',{key:k,style:{background:C.panel,border:'1px solid '+C.bd,borderRadius:14,overflow:'hidden'}},
      h('div',{style:{display:'flex',alignItems:'center',padding:'10px 14px',borderBottom:'1px solid '+C.bd}},h('b',{style:{color:C.txt}},'Semana del '+dmy(k)+' al '+dmy(add(k,6))),h('span',{style:{marginLeft:'auto',color:C.oro,fontWeight:900}},'$'+Math.round(tot).toLocaleString('es-CL'))),
      L.map(function(x){return h('button',{key:x.mensajero,type:'button',onClick:function(){abrir(x);},style:{display:'flex',width:'100%',alignItems:'center',gap:10,padding:'11px 14px',border:'none',borderBottom:'1px solid '+C.bd,background:'transparent',color:C.txt,cursor:'pointer',textAlign:'left'}},
        h('span',{style:{flex:1,fontWeight:700}},x.mensajero),h('span',{style:{color:C.sub,fontSize:12}},'Pagado '+dmy(x.pagado)),h('span',{style:{fontWeight:900,color:C.oro,minWidth:90,textAlign:'right'}},'$'+Math.round(+x.total||0).toLocaleString('es-CL')));}));}));}
function Buscar(p){var _q=useState(''),q=_q[0],setQ=_q[1];var _r=useState(null),res=_r[0],setRes=_r[1];var _c=useState(false),carg=_c[0],setCarg=_c[1];var _v=useState(null),visor=_v[0],setVisor=_v[1];var seq=useRef(0);
  function limpiar(v){try{return window.limpiarEscaneoTexto?window.limpiarEscaneoTexto(v):v;}catch(e){return v;}}
  useEffect(function(){var t=String(q).trim();if(t.length<3){setRes(null);return;}var mi=++seq.current;setCarg(true);
    var tm=setTimeout(function(){db.rpc('jefe_buscar',{p_q:limpiar(t)}).then(function(r){if(mi!==seq.current)return;setCarg(false);setRes(r.data||[]);});},350);return function(){clearTimeout(tm);};},[q]);
  return h('div',{style:{display:'flex',flexDirection:'column',gap:12}},
    h(Caja,null,h('input',{type:'search',autoFocus:true,value:q,placeholder:'Código, dirección, destinatario, comuna, teléfono o cliente',onChange:function(e){setQ(e.target.value);},
      style:Object.assign({},inpSt,{width:'100%',boxSizing:'border-box',padding:'12px 14px',fontSize:15})}),
      h('div',{style:{fontSize:11.5,color:C.dim,marginTop:6}},'Busca en los envíos de tu equipo de los últimos 4 meses. Escribe al menos 3 letras o números.')),
    carg?h('div',{style:{color:C.sub,padding:'0 4px'}},'Buscando…'):
    res&&res.length===0?h(Caja,null,h('div',{style:{color:C.sub}},'Sin resultados en los envíos de tu equipo.')):
    res?h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:10}},res.map(function(e){var f=fotosDe(e);var es=EST[e.estado]||[e.estado,C.sub];
      return h(Caja,{key:e.codigo,style:{padding:12,display:'flex',flexDirection:'column',gap:7,borderLeft:'3px solid '+es[1]}},
        h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,alignItems:'center'}},h('span',{style:{fontFamily:'JetBrains Mono',fontWeight:800,fontSize:14}},e.codigo),h('span',{style:{fontSize:11.5,fontWeight:900,color:es[1]}},es[0].toUpperCase())),
        h('div',{style:{fontSize:12.5,color:C.sub,lineHeight:1.45}},
          h('div',null,h('b',{style:{color:C.txt}},tit(e.destinatario||'Sin destinatario'))),
          h('div',null,(e.direccion||'')+(e.comuna?' · '+tit(e.comuna):'')),
          e.referencia?h('div',null,'Ref: '+e.referencia):null,
          h('div',null,'Mensajero: '+tit(e.mensajero||'')+' · Cliente: '+(e.cliente||'')),
          h('div',null,'Fecha '+(e.fecha||'')+(e.updated_at?' · último cambio '+new Date(e.updated_at).toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):''))),
        f.nota||e.nota?h('div',{style:{fontSize:12.5,color:C.txt,background:'rgba(0,0,0,.25)',borderRadius:8,padding:'6px 9px'}},f.nota||e.nota):null,
        f.fotos.length?h('div',{style:{display:'flex',gap:6,overflowX:'auto'}},f.fotos.map(function(u,i){return h('img',{key:u,src:u,loading:'lazy',alt:'Foto '+(i+1),onClick:function(){setVisor({fotos:f.fotos,i:i});},style:{width:76,height:76,objectFit:'cover',borderRadius:9,cursor:'zoom-in',border:'1px solid '+C.bd,flexShrink:0}});})):null,
        f.video?h('a',{href:f.video,target:'_blank',rel:'noopener',style:{fontSize:12.5,fontWeight:800,color:C.oro}},'Ver video de la entrega'):null);})):null,
    visor&&h('div',{onClick:function(ev){if(ev.target===ev.currentTarget)setVisor(null);},style:{position:'fixed',inset:0,zIndex:9999,background:'rgba(0,0,0,.92)',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:10,padding:12}},
      h('img',{src:visor.fotos[visor.i],alt:'Foto',style:{maxWidth:'100%',maxHeight:'80vh',objectFit:'contain',borderRadius:10}}),
      h('div',{style:{display:'flex',gap:8}},visor.fotos.length>1&&Chip('Anterior',false,function(){setVisor({fotos:visor.fotos,i:(visor.i-1+visor.fotos.length)%visor.fotos.length});}),
        Chip('Cerrar',true,function(){setVisor(null);}),visor.fotos.length>1&&Chip('Siguiente',false,function(){setVisor({fotos:visor.fotos,i:(visor.i+1)%visor.fotos.length});}))));}

// ── MAPA ──
var COORDS={};
function Mapa(p){var _f=useState(hoyCL()),fecha=_f[0],setFecha=_f[1];var _l=useState(null),lista=_l[0],setLista=_l[1];var _s=useState(''),fil=_s[0],setFil=_s[1];var _g=useState(''),msg=_g[0],setMsg=_g[1];
  var ref=useRef(null),mapa=useRef(null),marks=useRef([]),info=useRef(null),sesion=useRef(0),rid=useRef({});
  var _gm=useState(!!(window.google&&window.google.maps)),gOk=_gm[0],setGOk=_gm[1];var _gt=useState(0),gTry=_gt[0],setGTry=_gt[1];
  useEffect(function(){if(gOk)return;var t=setInterval(function(){if(window.google&&window.google.maps){setGOk(true);clearInterval(t);}else setGTry(function(x){return x+1;});},500);return function(){clearInterval(t);};},[gOk]);
  var _u=useState([]),ubic=_u[0],setUbic=_u[1];
  useIntervalo(function(){db.rpc('jefe_ubicaciones').then(function(r){if(r.data)setUbic(r.data);});},15000,[]);
  useIntervalo(function(){db.rpc('jefe_mapa',{p_fecha:fecha}).then(function(r){if(r.data)setLista(r.data);});},60000,[fecha]);
  useEffect(function(){if(!gOk||!ref.current||mapa.current)return;mapa.current=new google.maps.Map(ref.current,{center:{lat:-33.45,lng:-70.65},zoom:11,gestureHandling:'greedy',mapTypeControl:false,streetViewControl:false,
    styles:[{elementType:'geometry',stylers:[{color:'#242a1c'}]},{elementType:'labels.text.fill',stylers:[{color:'#cfc9b2'}]},{elementType:'labels.text.stroke',stylers:[{color:'#15180f'}]},{featureType:'road',elementType:'geometry',stylers:[{color:'#3a4130'}]},{featureType:'water',stylers:[{color:'#16202a'}]},{featureType:'poi',stylers:[{visibility:'off'}]}]});info.current=new google.maps.InfoWindow();});
  useEffect(function(){var m=mapa.current;if(!m||!lista)return;var mi=++sesion.current;marks.current.forEach(function(x){x.setMap(null);});marks.current=[];
    var eq=p.equipo||[];var vis=lista.filter(function(e){return !fil||String(e.mensajero).toUpperCase()===fil;});var bounds=new google.maps.LatLngBounds();var n=0;
    function poner(e,lat,lng){if(mi!==sesion.current)return;var i=Math.max(0,eq.indexOf(String(e.mensajero).toUpperCase()));var col=e.estado==='entregado'?C.verde:e.estado==='reprogramado'?C.morado:e.estado==='cancelado'?C.rojo:PALETA[i%PALETA.length];
      var mk=new google.maps.Marker({position:{lat:lat,lng:lng},map:m,title:e.codigo,icon:{path:google.maps.SymbolPath.CIRCLE,scale:e.estado==='en_ruta'?7:6,fillColor:col,fillOpacity:.95,strokeColor:'#111',strokeWeight:1.5}});
      mk.addListener('click',function(){var d=document.createElement('div');d.style.cssText='font-family:DM Sans,sans-serif;color:#222;font-size:13px;max-width:240px';var es=(EST[e.estado]||[e.estado])[0];
        [[tit(e.mensajero),'700'],[es+' · '+e.codigo,'600'],[(e.direccion||'')+(e.comuna?', '+e.comuna:''),'400']].forEach(function(r){var x=document.createElement('div');x.textContent=r[0];x.style.fontWeight=r[1];d.appendChild(x);});info.current.setContent(d);info.current.open(m,mk);});
      marks.current.push(mk);bounds.extend({lat:lat,lng:lng});n++;}
    var falta=[];vis.forEach(function(e){if(e.lat&&e.lng)poner(e,+e.lat,+e.lng);else if(COORDS[e.codigo])poner(e,COORDS[e.codigo].lat,COORDS[e.codigo].lng);else if(e.direccion)falta.push(e);});
    if(n)m.fitBounds(bounds);
    var lim=falta.slice(0,120);setMsg(lim.length?'Ubicando '+lim.length+' direcciones…':'');if(!lim.length)return;var g=new google.maps.Geocoder();var k=0;
    (function sig(){if(mi!==sesion.current)return;if(k>=lim.length){setMsg(falta.length>lim.length?'Se muestran '+(n)+' puntos (hay más sin ubicar).':'');if(n)m.fitBounds(bounds);return;}var e=lim[k++];
      g.geocode({address:e.direccion+', '+(e.comuna||'')+', Región Metropolitana, Chile'},function(rs,st){if(st==='OK'&&rs[0]){var l=rs[0].geometry.location;COORDS[e.codigo]={lat:l.lat(),lng:l.lng()};poner(e,l.lat(),l.lng());}setTimeout(sig,140);});})();},[lista,fil,gOk]);
  var esHoy=fecha===hoyCL();
  useEffect(function(){var m=mapa.current;if(!m)return;var eq=p.equipo||[];var vivos={};
    (esHoy?ubic:[]).forEach(function(u){var nom=String(u.mensajero).toUpperCase();if(fil&&nom!==fil)return;vivos[nom]=1;var i=Math.max(0,eq.indexOf(nom));var col=PALETA[i%PALETA.length];
      var min=(Date.now()-new Date(u.updated_at).getTime())/60000;var viejo=min>15||u.activo===false;var pos={lat:+u.lat,lng:+u.lng};
      var ini=tit(nom).split(' ').map(function(x){return x[0]||'';}).join('').slice(0,2);
      var icon={path:'M0-30c-8 0-14 6-14 14 0 10 14 22 14 22s14-12 14-22c0-8-6-14-14-14z',fillColor:viejo?'#8a8a7a':col,fillOpacity:1,strokeColor:'#111',strokeWeight:2,scale:1.1,labelOrigin:new google.maps.Point(0,-16)};
      var lab={text:ini,color:'#111',fontWeight:'900',fontSize:'12px'};
      var mk=rid.current[nom];if(!mk){mk=new google.maps.Marker({map:m,zIndex:9999});mk.addListener('click',function(){var d=document.createElement('div');d.style.cssText='font-family:DM Sans,sans-serif;color:#222;font-size:13px';var x=mk.__d||{};
        [[tit(x.n),'800'],[x.t,'500']].forEach(function(r){var e=document.createElement('div');e.textContent=r[0];e.style.fontWeight=r[1];d.appendChild(e);});info.current.setContent(d);info.current.open(m,mk);});rid.current[nom]=mk;}
      mk.setPosition(pos);mk.setIcon(icon);mk.setLabel(lab);mk.setTitle(tit(nom));mk.setMap(m);
      mk.__d={n:nom,t:(viejo?'Sin señal reciente · ':'En vivo · ')+'ubicación '+hace(u.updated_at)};});
    Object.keys(rid.current).forEach(function(k){if(!vivos[k])rid.current[k].setMap(null);});},[ubic,fil,esHoy,gOk,lista]);
  function centrar(u){var m=mapa.current;if(!m)return;m.panTo({lat:+u.lat,lng:+u.lng});m.setZoom(15);var mk=rid.current[String(u.mensajero).toUpperCase()];if(mk)google.maps.event.trigger(mk,'click');}
  var cuenta=function(est){return (lista||[]).filter(function(e){return (!fil||String(e.mensajero).toUpperCase()===fil)&&e.estado===est;}).length;};
  return h('div',{style:{display:'flex',flexDirection:'column',gap:10}},
    h(Caja,{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}},h('input',{type:'date',value:fecha,max:hoyCL(),onChange:function(e){if(e.target.value)setFecha(e.target.value);},style:inpSt}),
      h('div',{style:{display:'flex',gap:6,overflowX:'auto'}},Chip('Todos',!fil,function(){setFil('');}),(p.equipo||[]).map(function(m,i){return Chip(corto(m),fil===m,function(){setFil(m);},PALETA[i%PALETA.length]);})),
      h('div',{style:{marginLeft:'auto',display:'flex',gap:10,fontSize:12,fontWeight:800}},h('span',{style:{color:C.verde}},'Entregados '+cuenta('entregado')),h('span',{style:{color:C.morado}},'Reprog. '+cuenta('reprogramado')),h('span',{style:{color:C.azul}},'En ruta '+cuenta('en_ruta')))),
    msg?h('div',{style:{fontSize:12,color:C.sub}},msg):null,
    esHoy?h('div',{style:{display:'flex',gap:6,overflowX:'auto',paddingBottom:2}},(p.equipo||[]).filter(function(n){return !fil||n===fil;}).map(function(n,i){var u=ubic.find(function(x){return String(x.mensajero).toUpperCase()===n;});var col=PALETA[Math.max(0,(p.equipo||[]).indexOf(n))%PALETA.length];
      var min=u?(Date.now()-new Date(u.updated_at).getTime())/60000:null;var ok=u&&min<=15&&u.activo!==false;
      return h('button',{key:n,type:'button',disabled:!u,onClick:function(){if(u)centrar(u);},style:{display:'flex',alignItems:'center',gap:7,padding:'7px 11px',borderRadius:12,border:'1px solid '+C.bd,background:'rgba(255,255,255,.04)',color:C.txt,cursor:u?'pointer':'default',whiteSpace:'nowrap',fontFamily:'inherit',flexShrink:0}},
        h('span',{style:{width:10,height:10,borderRadius:99,background:ok?col:'#777',boxShadow:ok?'0 0 0 3px rgba(95,207,146,.25)':'none'}}),
        h('span',{style:{fontWeight:800,fontSize:12.5}},corto(n)),h('span',{style:{fontSize:11,color:ok?C.verde:C.dim,fontWeight:700}},u?(ok?'en vivo · ':'')+hace(u.updated_at):'sin ubicación'));})):null,
    gOk?h('div',{ref:ref,style:{height:'62vh',minHeight:360,borderRadius:16,overflow:'hidden',border:'1px solid '+C.bd}}):h(Caja,null,h('div',{style:{color:C.sub}},gTry<20?'Cargando mapa…':'El mapa no cargó. Revisa la conexión y recarga.')),
    h('div',{style:{fontSize:11.5,color:C.dim}},'Pin con iniciales: el mensajero en vivo (gris si su ubicación tiene más de 15 min). Verde: entregado · Morado: reprogramado · Rojo: cancelado · Color del mensajero: en ruta o pendiente.'));}

function JefeRutaApp(props){var usuario=props.usuario||{};var _i=useState(null),infoE=_i[0],setInfo=_i[1];var _e=useState(''),err=_e[0],setErr=_e[1];
  var _t=useState(function(){try{return localStorage.getItem('jefe_tab')||'inicio';}catch(e){return 'inicio';}}),tab=_t[0],setTab=_t[1];var _fv=useState(''),filVivo=_fv[0],setFilVivo=_fv[1];
  useEffect(function(){db.rpc('jefe_info').then(function(r){if(r.error)setErr(r.error.message);else setInfo(r.data);});},[]);
  function ir(t){setTab(t);try{localStorage.setItem('jefe_tab',t);}catch(e){}window.scrollTo({top:0});}
  var eq=(infoE&&infoE.equipo)||[];
  var TABS=[['inicio','Inicio'],['carga','Carga de rutas'],['vivo','Firmas en vivo'],['entregas','Entregas'],['cobros','Por cobrar'],['incidencias','Incidencias'],['mapa','Mapa'],['buscar','Buscar'],['ruleta','Ruleta'],['pagos','Pagos']];
  return h('div',{style:{minHeight:'100vh',background:'radial-gradient(120% 80% at 50% 0%,#232818 0%,'+C.bg+' 60%)',color:C.txt,fontFamily:'DM Sans,sans-serif'}},
    h('div',{style:{position:'sticky',top:0,zIndex:50,background:'linear-gradient(180deg,#3a3d2e,#2b2e20)',borderBottom:'2px solid #c8a84b',paddingTop:'env(safe-area-inset-top)'}},
      h('div',{style:{maxWidth:1200,margin:'0 auto',padding:'10px max(14px,env(safe-area-inset-left))',display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
        h('div',{style:{marginRight:'auto',lineHeight:1.1}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:24,letterSpacing:2.5,color:C.oro}},'TRANSPGSO'),
          h('div',{style:{fontSize:11,letterSpacing:1.6,color:'#d9d3bd',textTransform:'uppercase'}},'Jefe de ruta · '+tit(usuario.nombre||''))),
        h('button',{type:'button',onClick:props.onLogout,style:{padding:'7px 12px',borderRadius:9,border:'1px solid rgba(232,199,102,.4)',background:'rgba(255,255,255,.06)',color:C.txt,fontWeight:800,cursor:'pointer',fontFamily:'inherit'}},'Salir')),
      h('div',{style:{maxWidth:1200,margin:'0 auto',padding:'0 max(14px,env(safe-area-inset-left)) 10px',display:'flex',gap:6,overflowX:'auto'}},TABS.map(function(t){return Chip(t[1],tab===t[0],function(){ir(t[0]);});}))),
    h('div',{style:{maxWidth:1200,margin:'0 auto',padding:'14px max(14px,env(safe-area-inset-left)) 40px'}},
      err?h(Caja,null,h('div',{style:{color:C.rojo,fontWeight:800}},'No se pudo abrir: '+err)):
      !infoE?h('div',{style:{color:C.sub}},'Cargando…'):
      eq.length===0?h(Caja,null,h('div',{style:{color:C.ambar,fontWeight:800}},'Todavía no tienes mensajeros asignados. Pide a la administración que te asigne tu equipo.')):
      tab==='inicio'?h(Inicio,{equipo:eq,irCobros:function(){ir('cobros');},ver:function(m){setFilVivo(m);ir('vivo');}}):
      tab==='carga'?h(Carga,{equipo:eq}):
      tab==='cobros'?h(PorCobrar,{equipo:eq}):
      tab==='vivo'?h(Vivo,{equipo:eq,filtro:filVivo}):
      tab==='entregas'?h(Entregas,{equipo:eq}):
      tab==='incidencias'?h(Incidencias,{equipo:eq}):
      tab==='buscar'?h(Buscar,{equipo:eq}):
      tab==='ruleta'?h(Ruleta,{equipo:eq}):
      tab==='pagos'?h(Pagos,{equipo:eq}):
      h(Mapa,{equipo:eq})));
}
window.JefeRutaApp=JefeRutaApp;
})();
