// Operaciones → Reprogramados y F/H (30-12-2026). F/H = fuera de horario: lo que quedó en Reprogramado desde las 21:00
// (lo marcó el mensajero) o lo que seguía en ruta a las 23:58 (pasa solo, canal 'sistema_fh'). Desde acá se pasan a ruta con un check.
(function(){
var A=window.__app||{},db=A.db;var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useMemo=React.useMemo;
var TXT='#f1ecda',SUAVE='rgba(233,228,210,.72)',ORO='#e8c766',ROJO='#ff8a7d',LILA='#b3a8ff',VERDE='#5fd79a',LIN='1px solid rgba(255,255,255,.1)';
var caja={borderRadius:18,background:'linear-gradient(150deg,#363b29 0%,#23271a 55%,#181b12 100%)',border:'1px solid rgba(200,168,75,.35)',color:TXT,padding:'20px 22px'};
var css='.rp-b{padding:9px 16px;min-height:42px;border-radius:10px;border:1px solid rgba(232,199,102,.45);background:transparent;color:#f1ecda;font:700 14px "DM Sans";cursor:pointer;white-space:nowrap}.rp-b:hover{background:rgba(232,199,102,.12)}.rp-b.p{background:#e8c766;color:#1a1d13;border-color:#e8c766}.rp-b.p:hover{background:#f7dd8c}.rp-b:disabled{opacity:.45;cursor:default}'
+'.rp-in{min-height:42px;padding:9px 11px;border-radius:10px;border:1px solid rgba(232,199,102,.4);background:#fffdf6;font:500 14px "DM Sans";color:#1a1d13;box-sizing:border-box}.rp-b:focus-visible,.rp-in:focus-visible,.rp-g:focus-visible,.rp-c:focus-visible{outline:2px solid #f7dd8c;outline-offset:2px}'
+'.rp input[type=checkbox]{width:20px;height:20px;accent-color:#e8c766;cursor:pointer;flex:none;margin:0}.rp-f{display:grid;grid-template-columns:20px 150px minmax(180px,1.5fr) minmax(150px,1fr) minmax(160px,1.2fr);gap:14px;align-items:center;padding:11px 0 11px 34px;border-top:1px solid rgba(255,255,255,.07);font-size:14px}.rp-c{background:none;border:0;padding:0;color:#e8c766;font:700 14px "JetBrains Mono",monospace;cursor:pointer;text-align:left}.rp-c:hover{text-decoration:underline}'
+'.rp-h{display:flex;align-items:center;gap:14px;padding:13px 0;border-top:1px solid rgba(255,255,255,.14)}.rp-g{background:none;border:0;color:#f1ecda;font:800 15.5px "DM Sans";cursor:pointer;padding:0;text-align:left;flex:1;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.rp-s{font-size:13px;color:rgba(233,228,210,.72);font-weight:600}'
+'.rp-t{width:100%;border-collapse:collapse;font-size:14px;min-width:640px}.rp-t th{text-align:right;font-size:12.5px;font-weight:600;color:rgba(233,228,210,.72);padding:9px 10px}.rp-t tbody tr td{background:transparent!important;color:#f1ecda;text-align:right;padding:10px;border-top:1px solid rgba(255,255,255,.08);font-variant-numeric:tabular-nums}.rp-t th:first-child,.rp-t tbody tr td:first-child{text-align:left;padding-left:0;font-weight:700}'
+'@media(max-width:820px){.rp-in{width:100%}.rp-f{grid-template-columns:20px 1fr;padding-left:0;gap:6px 12px}.rp-f>*{grid-column:2}.rp-f>input{grid-column:1;grid-row:1}.rp-acc{position:sticky;bottom:8px}}';
function nom(m){return String(m||'').replace(/,\s*/g,' ').trim().toUpperCase();}
function tit(s){return String(s||'').toLowerCase().replace(/(^|\s)\S/g,function(m){return m.toUpperCase();});}
function fh(s){return s?new Date(s).toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):'';}
function hoyCL(d){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'}).format(d||new Date());}
function tipoDe(x){return !x.reprog_fh?'normal':x.auto?'auto':'marco';}
var TIPO={normal:'Reprogramado',auto:'F/H automático 23:58',marco:'F/H marcado'};
async function todos(){var out=[],de=0;for(;;){var r=await db.from('envios').select('codigo,cliente,destinatario,direccion,comuna,telefono,fecha,mensajero,monto,reprog_fh,updated_at').eq('estado','reprogramado').order('codigo').range(de,de+999);if(r.error)throw r.error;out=out.concat(r.data||[]);if(!r.data||r.data.length<1000)break;de+=1000;}
  var ult={},n={},c=out.map(function(e){return e.codigo;});
  for(var i=0;i<c.length;i+=150){var q=await db.from('historial_envios').select('codigo_envio,nota,usuario,canal,created_at').eq('estado','reprogramado').in('codigo_envio',c.slice(i,i+150)).order('created_at',{ascending:true}).limit(1000);if(q.error)throw q.error;
    (q.data||[]).forEach(function(x){ult[x.codigo_envio]=x;if(x.canal!=='sistema_fh')n[x.codigo_envio]=(n[x.codigo_envio]||0)+1;});}
  return out.map(function(e){var u=ult[e.codigo]||{};return Object.assign(e,{m:nom(e.mensajero)||'SIN MENSAJERO',auto:u.canal==='sistema_fh',cuando:u.created_at||e.updated_at,nota:u.nota||'',por:u.usuario||'',veces:n[e.codigo]||0});});}

function Panel(props){
  var toast=props.toast||function(){};
  var _v=useState('ahora'),vista=_v[0],setVista=_v[1];
  return h('div',{className:'rp',style:caja},h('style',null,css),
    h('div',{style:{display:'flex',justifyContent:'space-between',gap:14,flexWrap:'wrap',alignItems:'flex-start',marginBottom:18}},
      h('div',{style:{fontSize:14.5,color:SUAVE,maxWidth:640,lineHeight:1.5}},vista==='ahora'?'Desde las 21:00 todo lo que se reprograma queda como F/H, y a las 23:58 lo que sigue en ruta pasa solo a F/H. Marca los que salen hoy y pásalos a ruta juntos.':'Cuántas veces quedó cada mensajero con piezas F/H y qué pasó después con ellas. El día termina a las 06:00.'),
      h('select',{className:'rp-in','aria-label':'Vista',value:vista,onChange:function(e){setVista(e.target.value);}},h('option',{value:'ahora'},'Reprogramados ahora'),h('option',{value:'seg'},'Seguimiento por mensajero'))),
    vista==='ahora'?h(Ahora,{toast:toast}):h(Seguimiento,{toast:toast}));
}

function Ahora(p){
  var toast=p.toast;var _r=useState(null),rows=_r[0],setRows=_r[1];var _e=useState(''),err=_e[0],setErr=_e[1];var _t=useState('todos'),tipo=_t[0],setTipo=_t[1];var _m=useState('todos'),men=_m[0],setMen=_m[1];var _q=useState(''),q=_q[0],setQ=_q[1];
  var _s=useState({}),sel=_s[0],setSel=_s[1];var _a=useState({}),ab=_a[0],setAb=_a[1];var _o=useState(false),oc=_o[0],setOc=_o[1];var _f=useState(null),ficha=_f[0],setFicha=_f[1];
  function cargar(){return todos().then(function(r){setErr('');setRows(r);},function(x){setErr(x.message||String(x));});}
  useEffect(function(){cargar();return A.intervaloVisible?A.intervaloVisible(cargar,60000,['envios'],8000):undefined;},[]);
  var T=rows||[],cnt=useMemo(function(){var o={normal:0,auto:0,marco:0};T.forEach(function(x){o[tipoDe(x)]++;});return o;},[rows]);
  var V=T.filter(function(x){var t=tipoDe(x);return (tipo==='todos'||(tipo==='fh'?t!=='normal':t===tipo))&&(men==='todos'||x.m===men)&&(!q||q.toLowerCase().split(/[\s,;]+/).filter(Boolean).every(function(w){return (x.codigo+' '+x.cliente+' '+x.destinatario+' '+x.direccion+' '+x.comuna+' '+x.m).toLowerCase().indexOf(w)>=0;}));});
  var puede=V.filter(function(x){return x.m!=='SIN MENSAJERO';}),marc=puede.filter(function(x){return sel[x.codigo];}),todo=puede.length>0&&marc.length===puede.length;
  var G={};V.forEach(function(x){(G[x.m]=G[x.m]||[]).push(x);});var gs=Object.keys(G).sort(function(a,b){return G[b].length-G[a].length||a.localeCompare(b);});
  function poner(L,on){setSel(function(o){var n=Object.assign({},o);L.forEach(function(x){n[x.codigo]=on;});return n;});}
  function pasar(){if(!marc.length)return;var ms={};marc.forEach(function(x){ms[x.m]=1;});var nm=Object.keys(ms).length;
    if(!window.confirm('¿Pasar '+marc.length+(marc.length===1?' envío':' envíos')+' a En ruta? Cada uno queda con el mensajero que ya tiene ('+nm+(nm===1?' mensajero':' mensajeros')+').'))return;
    setOc(true);db.rpc('reprogramados_a_ruta',{p_codigos:marc.map(function(x){return x.codigo;})}).then(function(r){setOc(false);if(r.error){toast('No se pudo: '+r.error.message);return;}var n=(r.data&&r.data.ok)||0;toast(n+(n===1?' envío pasó':' envíos pasaron')+' a ruta'+(n<marc.length?'. '+(marc.length-n)+' ya habían cambiado de estado':''));setSel({});cargar();});}
  function excel(){var X=A.exportToExcel;if(!X){toast('No se pudo exportar');return;}X('INFORME REPROGRAMADOS '+hoyCL(),[{name:'Reprogramados',headers:['Código','Tipo','Mensajero','Cliente','Destinatario','Dirección','Comuna','Teléfono','Recepción','Reprogramado el','Motivo','Veces reprogramado','Por cobrar'],rows:V.map(function(x){return [x.codigo,TIPO[tipoDe(x)],tit(x.m),x.cliente,x.destinatario,x.direccion,x.comuna,x.telefono,x.fecha,fh(x.cuando),x.auto?'':x.nota,x.veces,+x.monto||0];})}]);}
  if(err)return h('div',{style:{color:ROJO,padding:'12px 0'}},'No se pudo cargar: '+err);if(!rows)return h('div',{style:{color:SUAVE,padding:'12px 0'}},'Cargando…');
  var mens=Array.from(new Set(T.map(function(x){return x.m;}))).sort();
  return h('div',null,
    h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',marginBottom:16}},
      h('select',{className:'rp-in','aria-label':'Tipo',value:tipo,onChange:function(e){setTipo(e.target.value);}},[['todos','Todos ('+T.length+')'],['fh','Reprogramado F/H ('+(cnt.auto+cnt.marco)+')'],['marco','F/H marcado antes de las 23:58 ('+cnt.marco+')'],['auto','F/H automático 23:58 ('+cnt.auto+')'],['normal','Reprogramado ('+cnt.normal+')']].map(function(o){return h('option',{key:o[0],value:o[0]},o[1]);})),
      h('select',{className:'rp-in','aria-label':'Mensajero',value:men,onChange:function(e){setMen(e.target.value);}},h('option',{value:'todos'},'Todos los mensajeros'),mens.map(function(m){return h('option',{key:m,value:m},tit(m));})),
      h('input',{className:'rp-in',style:{flex:'1 1 220px'},'aria-label':'Buscar',placeholder:'Buscar por código, dirección, comuna o cliente',value:q,onChange:function(e){setQ(e.target.value);}}),
      h('button',{type:'button',className:'rp-b',onClick:excel,disabled:!V.length},'Exportar Excel')),
    !V.length?h('div',{style:{padding:'26px 0',color:SUAVE,borderTop:LIN}},T.length?'No hay reprogramados con ese filtro.':'No hay ningún envío reprogramado en este momento.'):h('div',null,
    h('div',{className:'rp-acc',style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap',padding:'10px 14px',borderRadius:12,background:'#2b301f',border:'1px solid rgba(232,199,102,.35)',marginBottom:6,zIndex:3}},
      h('label',{style:{display:'flex',alignItems:'center',gap:12,fontWeight:800,fontSize:15,cursor:'pointer'}},h('input',{type:'checkbox',checked:todo,ref:function(el){if(el)el.indeterminate=marc.length>0&&!todo;},onChange:function(){poner(puede,!todo);}}),'Marcar todos ('+puede.length+')'),
      h('button',{type:'button',className:'rp-b p',disabled:!marc.length||oc,onClick:pasar},oc?'Pasando…':'Pasar a ruta'+(marc.length?' ('+marc.length+')':''))),
    gs.map(function(m){var L=G[m],sin=m==='SIN MENSAJERO',on=L.filter(function(x){return sel[x.codigo];}).length,open=ab[m]!==undefined?ab[m]:V.length<=60,nf=L.filter(function(x){return x.reprog_fh;}).length;
      return h('div',{key:m},h('div',{className:'rp-h'},h('input',{type:'checkbox','aria-label':'Marcar todos los de '+tit(m),disabled:sin,checked:!sin&&on===L.length,ref:function(el){if(el)el.indeterminate=!sin&&on>0&&on<L.length;},onChange:function(){poner(L,on!==L.length);}}),
          h('button',{type:'button',className:'rp-g','aria-expanded':open,onClick:function(){setAb(function(o){var n=Object.assign({},o);n[m]=!open;return n;});}},sin?'Sin mensajero':tit(m),h('span',{className:'rp-s'},L.length+(L.length===1?' envío':' envíos')+(nf?' · '+nf+' F/H':'')+(sin?' · asígnales mensajero en Envíos para sacarlos a ruta':''))),
          h('span',{className:'rp-s'},open?'Ocultar':'Ver')),
        open&&L.map(function(x){var t=tipoDe(x),viejo=x.cuando&&Date.now()-new Date(x.cuando)>36*36e5;return h('div',{key:x.codigo,className:'rp-f'},h('input',{type:'checkbox','aria-label':'Marcar '+x.codigo,disabled:sin,checked:!sin&&!!sel[x.codigo],onChange:function(){poner([x],!sel[x.codigo]);}}),
          h('button',{type:'button',className:'rp-c',onClick:function(){setFicha(x.codigo);}},x.codigo),
          h('div',null,h('div',{style:{fontWeight:600,overflowWrap:'anywhere'}},x.direccion||'Sin dirección'),h('div',{className:'rp-s'},[x.comuna,x.destinatario].filter(Boolean).join(' · '))),
          h('div',null,h('div',{style:{fontWeight:600}},x.cliente),(+x.monto>0)&&h('div',{style:{fontSize:13,fontWeight:800,color:ROJO}},'Por cobrar $'+Math.round(+x.monto).toLocaleString('es-CL'))),
          h('div',null,h('div',{style:{fontWeight:800,color:t==='normal'?'#e3a6f0':LILA}},TIPO[t]),h('div',{className:'rp-s',style:viejo?{color:ROJO}:null},fh(x.cuando)+(x.auto||!x.nota||/^estado cambiado/i.test(x.nota)?'':' · '+x.nota)+(x.veces>1?' · '+x.veces+' veces':''))));}));})),
    ficha&&h(FichaEnvio,{codigo:ficha,toast:toast,onClose:function(){setFicha(null);cargar();}}));
}
// Ficha gestionable del envío (la misma de Gestión de Envíos)
function FichaEnvio(p){var g=window.__gestionFicha&&window.__gestionFicha();var _l=useState(!!window.GestionEnvios),ok=_l[0],setOk=_l[1];
  useEffect(function(){if(!g||!g.puede){p.toast('No tienes acceso a la ficha del envío');p.onClose();return;}if(!ok)window.loadScriptOnce('gestion-envios','modules/gestion-envios.js').then(function(){setOk(true);},function(){p.toast('No se pudo abrir la ficha');p.onClose();});},[]);
  return ok&&g&&g.puede?h(window.GestionEnvios,Object.assign({},g.props,{soloFicha:{codigo:p.codigo,onClose:p.onClose}})):null;}

function Seguimiento(p){
  var _d=useState(hoyCL(new Date(Date.now()-6*864e5))),desde=_d[0],setDesde=_d[1];var _h=useState(hoyCL()),hasta=_h[0],setHasta=_h[1];var _r=useState(null),D=_r[0],setD=_r[1];var _e=useState(''),err=_e[0],setErr=_e[1];
  useEffect(function(){var vivo=true;if(!desde||!hasta||desde>hasta){setErr('Revisa las fechas.');return;}setD(null);setErr('');db.rpc('reprog_fh_resumen',{p_desde:desde,p_hasta:hasta}).then(function(r){if(!vivo)return;if(r.error)setErr(r.error.message);else setD(r.data);});return function(){vivo=false;};},[desde,hasta]);
  var L=D?D.mensajeros:[],tot=L.reduce(function(a,x){a.t+=x.total;a.m+=x.marco;a.a+=x.automatico;a.p+=x.panel;a.e+=x.entregados;a.b+=x.abiertos;return a;},{t:0,m:0,a:0,p:0,e:0,b:0});
  function excel(){A.exportToExcel&&A.exportToExcel('INFORME REPROGRAMADO FH '+desde+' a '+hasta,[{name:'Por mensajero',headers:['Mensajero','Total F/H','Marcó el mensajero','Automático 23:58','Desde el panel','Entregados después','Siguen abiertos','Días con F/H'],rows:L.map(function(x){return [tit(x.m),x.total,x.marco,x.automatico,x.panel,x.entregados,x.abiertos,x.dias];})}]);}
  return h('div',null,h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center',marginBottom:14}},h('input',{type:'date',className:'rp-in','aria-label':'Desde',value:desde,max:hasta,onChange:function(e){setDesde(e.target.value);}}),h('span',{className:'rp-s'},'al'),h('input',{type:'date',className:'rp-in','aria-label':'Hasta',value:hasta,max:hoyCL(),onChange:function(e){setHasta(e.target.value);}}),h('button',{type:'button',className:'rp-b',onClick:excel,disabled:!L.length},'Exportar Excel')),
    err?h('div',{style:{color:ROJO}},err):!D?h('div',{style:{color:SUAVE}},'Cargando…'):!L.length?h('div',{style:{color:SUAVE,padding:'20px 0'}},'No hubo piezas F/H en esos días.'):
    h('div',{style:{overflowX:'auto'}},h('table',{className:'rp-t'},h('thead',null,h('tr',null,['Mensajero','Total F/H','Marcó él','Automático 23:58','Desde el panel','Entregados después','Siguen abiertos','Días con F/H'].map(function(t){return h('th',{key:t},t);}))),
      h('tbody',null,L.map(function(x){return h('tr',{key:x.m},h('td',null,tit(x.m)),h('td',{style:{fontWeight:800}},x.total),h('td',null,x.marco||'–'),h('td',{style:x.automatico?{color:LILA,fontWeight:700}:null},x.automatico||'–'),h('td',null,x.panel||'–'),h('td',{style:{color:VERDE}},x.entregados||'–'),h('td',{style:x.abiertos?{color:ORO,fontWeight:700}:null},x.abiertos||'–'),h('td',null,x.dias));}),
        h('tr',{style:{fontWeight:800}},h('td',null,'Total'),h('td',null,tot.t),h('td',null,tot.m),h('td',null,tot.a),h('td',null,tot.p),h('td',null,tot.e),h('td',null,tot.b),h('td',null,''))))));
}
window.Reprogramados=Panel;
})();
