// Pgso Market → pestaña "Vendedores" del panel admin (15-12-2026).
// Tiendas del marketplace: alta y condiciones (plan, comisión, cuota, límite de IA), revisión de productos
// antes de publicarse, métricas por tienda (vend_dashboard con p_vendedor) y liquidaciones semanales.
// El usuario de cada vendedor se crea en Gestión de Usuarios con rol "Vendedor" eligiendo su tienda.
(function(){
var E=React.createElement,useState=React.useState,useEffect=React.useEffect;
var db=(window.__app&&window.__app.db)||window.db;
function $$(n){var v=Math.round(+n||0);return (v<0?'-$':'$')+Math.abs(v).toLocaleString('es-CL');}
function dmy(s){return s?String(s).slice(0,10).split('-').reverse().join('-'):'';}
function hoyCL(){return new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function add(s,n){var d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10);}
function okUrl(u){return typeof u==='string'&&/^https:\/\/tiambblslqdloeqdbhrs\.supabase\.co\/storage\/v1\/object\/public\//.test(u);}
var EST={borrador:['Borrador','#8a8672'],en_revision:['En revisión','#b07d10'],publicado:['Publicado','#2e7d4f'],rechazado:['Rechazado','#b03030'],pausado:['Pausado','#2b5c8c']};
var CSS='.mv{display:flex;flex-direction:column;gap:14px}.mv-sub{display:flex;gap:6px;flex-wrap:wrap}.mv-sub button{padding:8px 14px;border-radius:999px;border:1px solid rgba(200,168,75,.4);background:#fff;font:800 12.5px "DM Sans",sans-serif;cursor:pointer;color:#2b2e20}.mv-sub button.on{background:#2b2e20;color:#e8c766;border-color:#2b2e20}.mv-sub em{font-style:normal;background:#b03030;color:#fff;border-radius:999px;padding:0 6px;margin-left:6px;font-size:11px}'+
'.mv-card{background:#fff;border:1px solid rgba(200,168,75,.3);border-radius:16px;padding:14px 16px;box-shadow:0 2px 10px rgba(43,46,32,.06)}.mv-h{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}.mv-h h3{margin:0;font-family:"Bebas Neue",sans-serif;font-size:21px;letter-spacing:1.2px;font-weight:400}'+
'.mv-t{width:100%;border-collapse:collapse;font-size:12.5px}.mv-t th{text-align:left;font-size:10.5px;letter-spacing:1px;text-transform:uppercase;color:#8a8672;padding:7px 8px;border-bottom:1px solid #eee}.mv-t td{padding:8px;border-bottom:1px solid #f2efe6;vertical-align:middle}.mv-w{overflow-x:auto}'+
'.mv-b{border:1px solid rgba(200,168,75,.5);background:#fff;border-radius:10px;padding:7px 12px;font:800 12px "DM Sans",sans-serif;cursor:pointer;color:#2b2e20}.mv-b.p{background:linear-gradient(135deg,#e8c766,#c8a84b);border-color:transparent}.mv-b.v{background:#2e7d4f;color:#fff;border-color:#2e7d4f}.mv-b.r{color:#b03030;border-color:rgba(176,48,48,.45)}.mv-b:disabled{opacity:.45}'+
'.mv-in{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:9px;border:1px solid #ddd5bd;font:500 13px "DM Sans",sans-serif}.mv-f{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.mv-f label{display:flex;flex-direction:column;gap:3px;font-size:10.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:#8a8672}'+
'.mv-pill{display:inline-block;font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;border:1px solid}.mv-rev{display:grid;grid-template-columns:240px minmax(0,1fr) 260px;gap:16px;align-items:start}.mv-fotos{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.mv-fotos img{width:100%;aspect-ratio:1/1;object-fit:contain;background:#faf8f1;border-radius:8px;border:1px solid #eee}'+
'.mv-k{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.mv-k div{background:#faf7ee;border-radius:12px;padding:10px 12px}.mv-k span{display:block;font-size:10.5px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#8a8672}.mv-k b{font-family:"Bebas Neue",sans-serif;font-size:24px;font-weight:400}'+
'.mv-ale{font-size:12px;color:#b03030;border-left:2px solid #b03030;padding-left:8px;margin:3px 0}.mv-chk{font-size:12px;color:#5d5a48;margin:2px 0}.mv-chk.ok{color:#2e7d4f}.mv-empty{padding:16px;color:#8a8672;font-size:13px}'+
'@media (max-width:900px){.mv-rev{grid-template-columns:1fr}.mv-f{grid-template-columns:1fr 1fr}.mv-k{grid-template-columns:1fr 1fr}}';
function pill(e){var x=EST[e]||[e,'#888'];return E('span',{className:'mv-pill',style:{color:x[1],borderColor:x[1]+'66',background:x[1]+'14'}},x[0]);}

function Tiendas(p){var _l=useState(null),l=_l[0],setL=_l[1];var _f=useState(null),f=_f[0],setF=_f[1];var _m=useState(null),met=_m[0],setMet=_m[1];var _r=useState(0),rec=_r[0],setRec=_r[1];
  useEffect(function(){db.from('market_vendedores').select('*').order('nombre_tienda').then(function(r){setL(r.data||[]);});},[rec]);
  function set(k,v){var n=Object.assign({},f);n[k]=v;setF(n);}
  function guardar(){if(!String(f.nombre_tienda||'').trim()){p.toast('Falta el nombre de la tienda');return;}
    var row={nombre_tienda:String(f.nombre_tienda).trim().toUpperCase(),razon_social:f.razon_social||null,rut:f.rut||null,giro:f.giro||null,email:f.email||null,telefono:f.telefono||null,direccion_retiro:f.direccion_retiro||null,comuna_retiro:f.comuna_retiro||null,
      plan:f.plan||'comision',comision_pct:+f.comision_pct||0,cuota_mensual:+f.cuota_mensual||0,estado:f.estado||'activo',ia_limite_dia:+f.ia_limite_dia||0};
    (f.id?db.from('market_vendedores').update(row).eq('id',f.id):db.from('market_vendedores').insert(row)).then(function(r){if(r.error)p.toast('Error: '+r.error.message);else{p.toast(f.id?'Tienda actualizada':'Tienda creada. Ahora crea su usuario en Gestión de Usuarios con rol Vendedor.');setF(null);setRec(rec+1);}});}
  function verMet(v){setMet({v:v,d:null});var h=hoyCL();db.rpc('vend_dashboard',{p_desde:add(h,-29),p_hasta:h,p_vendedor:v.id}).then(function(r){setMet({v:v,d:r.data||{},err:r.error&&r.error.message});});}
  var inp=function(k,l,t){return E('label',null,l,E('input',{className:'mv-in',type:t||'text',value:f[k]==null?'':f[k],onChange:function(e){set(k,e.target.value);}}));};
  return E('div',{className:'mv'},
    f?E('div',{className:'mv-card'},E('div',{className:'mv-h'},E('h3',null,f.id?'Editar tienda':'Nueva tienda'),E('button',{className:'mv-b',onClick:function(){setF(null);}},'Cancelar')),
      E('div',{className:'mv-f'},inp('nombre_tienda','Nombre de la tienda'),inp('razon_social','Razón social'),inp('rut','RUT'),inp('giro','Giro'),inp('email','Correo'),inp('telefono','Teléfono'),inp('direccion_retiro','Dirección de retiro'),inp('comuna_retiro','Comuna de retiro'),
        E('label',null,'Plan',E('select',{className:'mv-in',value:f.plan||'comision',onChange:function(e){set('plan',e.target.value);}},E('option',{value:'comision'},'Comisión por venta'),E('option',{value:'pro'},'Pro: cuota mensual + % menor'))),
        inp('comision_pct','Comisión % (plan Comisión)','number'),inp('cuota_mensual','Cuota mensual (plan Pro)','number'),
        E('label',null,'Estado',E('select',{className:'mv-in',value:f.estado||'activo',onChange:function(e){set('estado',e.target.value);}},E('option',{value:'activo'},'Activa'),E('option',{value:'pausado'},'Pausada'),E('option',{value:'suspendido'},'Suspendida (no entra al portal)'))),
        inp('ia_limite_dia','Imágenes generadas por día','number')),
      E('div',{style:{display:'flex',justifyContent:'flex-end',marginTop:10}},E('button',{className:'mv-b p',onClick:guardar},'Guardar'))):null,
    E('div',{className:'mv-card'},E('div',{className:'mv-h'},E('h3',null,'Tiendas del marketplace'),!f?E('button',{className:'mv-b p',onClick:function(){setF({plan:'comision',comision_pct:(p.cfg&&p.cfg.pct_comision)||12,cuota_mensual:(p.cfg&&p.cfg.cuota_pro)||29990,estado:'activo',ia_limite_dia:15});}},'+ Nueva tienda'):null),
      !l?E('div',{className:'mv-empty'},'Cargando…'):!l.length?E('div',{className:'mv-empty'},'Aún no hay tiendas.'):
      E('div',{className:'mv-w'},E('table',{className:'mv-t'},E('thead',null,E('tr',null,['Tienda','RUT','Plan','Estado','Normas','Banco',''].map(function(t){return E('th',{key:t},t);}))),
        E('tbody',null,l.map(function(v){return E('tr',{key:v.id},E('td',null,E('b',null,v.nombre_tienda),E('div',{style:{fontSize:11,color:'#8a8672'}},v.razon_social||'')),E('td',null,v.rut||'—'),
          E('td',null,v.plan==='pro'?'Pro '+$$(v.cuota_mensual)+' + '+Math.min(v.comision_pct,(p.cfg&&p.cfg.pct_pro)||6)+'%':v.comision_pct+'%'),E('td',null,v.estado),E('td',null,v.acepto_normas_at?'Aceptadas':E('span',{style:{color:'#b07d10'}},'Pendiente')),
          E('td',null,v.n_cuenta?(v.banco||'')+' · '+v.n_cuenta:E('span',{style:{color:'#b07d10'}},'Falta')),
          E('td',{style:{whiteSpace:'nowrap'}},E('button',{className:'mv-b',onClick:function(){verMet(v);}},'Métricas'),' ',E('button',{className:'mv-b',onClick:function(){setF(Object.assign({},v));}},'Editar')));}))))),
    met?E('div',{className:'mv-card'},E('div',{className:'mv-h'},E('h3',null,met.v.nombre_tienda+' · últimos 30 días'),E('button',{className:'mv-b',onClick:function(){setMet(null);}},'Cerrar')),
      met.err?E('div',{className:'mv-empty'},met.err):!met.d?E('div',{className:'mv-empty'},'Cargando…'):(function(){var k=met.d.kpi||{},s=met.d.saldo||{};return E('div',null,
        E('div',{className:'mv-k'},[['Ventas',$$(k.ventas)],['Pedidos',k.pedidos],['Comisión TransPgso',$$(k.comision)],['Calificación',k.calificacion!=null?k.calificacion+' / 5':'—'],['Cancelados',k.cancelados],['Disponible a liquidar',$$(s.disponible)],['Por liberar',$$(s.por_liberar)],['En tránsito',$$(s.en_transito)]].map(function(x){return E('div',{key:x[0]},E('span',null,x[0]),E('b',null,x[1]));})),
        E('div',{style:{fontSize:12,color:'#8a8672',marginTop:8}},'Catálogo: '+Object.keys(met.d.catalogo||{}).map(function(k2){return (EST[k2]||[k2])[0]+' '+met.d.catalogo[k2];}).join(' · ')));})()):null);}

function Revision(p){var _l=useState(null),l=_l[0],setL=_l[1];var _r=useState(0),rec=_r[0],setRec=_r[1];var _m=useState({}),mot=_m[0],setMot=_m[1];var _v=useState({}),vends=_v[0],setVends=_v[1];
  useEffect(function(){db.from('productos').select('*').eq('estado_publicacion','en_revision').order('enviado_revision_at').then(function(r){setL(r.data||[]);p.onCount&&p.onCount((r.data||[]).length);});
    db.from('market_vendedores').select('id,nombre_tienda,acepto_normas_at').then(function(r){var m={};(r.data||[]).forEach(function(v){m[v.id]=v;});setVends(m);});},[rec]);
  function resolver(x,ok){var m=(mot[x.id]||'').trim();if(!ok&&!m){p.toast('Escribe el motivo del rechazo para el vendedor');return;}
    var quien=(window.__app&&window.__app.perfil&&window.__app.perfil.nombre)||'Admin';
    db.from('productos').update({estado_publicacion:ok?'publicado':'rechazado',activo:ok,motivo_rechazo:ok?null:m,revisado_por:quien,revisado_at:new Date().toISOString()}).eq('id',x.id).then(function(r){if(r.error)p.toast('Error: '+r.error.message);else{p.toast(ok?'Publicado en la tienda':'Rechazado: el vendedor verá el motivo');setRec(rec+1);}});}
  var pv=window.__pv;
  if(!l)return E('div',{className:'mv-empty'},'Cargando…');
  if(!l.length)return E('div',{className:'mv-card'},E('div',{className:'mv-empty'},'No hay productos esperando revisión.'));
  return E('div',{className:'mv'},l.map(function(x){var fotos=Array.isArray(x.fotos)&&x.fotos.length?x.fotos:(x.foto_url?[x.foto_url]:[]);var cal=pv?pv.calidadFicha(Object.assign({},x,{fotos:fotos})):null;var ale=pv?pv.alertasLegales(x):[];var v=vends[x.vendedor_id]||{};
    return E('div',{key:x.id,className:'mv-card'},E('div',{className:'mv-rev'},
      E('div',{className:'mv-fotos'},fotos.slice(0,6).map(function(u){return okUrl(u)?E('a',{key:u,href:u,target:'_blank',rel:'noopener noreferrer'},E('img',{src:u,alt:''})):null;})),
      E('div',null,E('div',{style:{fontSize:11,color:'#8a8672',fontWeight:800,letterSpacing:.8,textTransform:'uppercase'}},v.nombre_tienda||'Tienda '+x.vendedor_id,' · enviado '+dmy(x.enviado_revision_at)),
        E('h4',{style:{margin:'4px 0',fontSize:16}},x.nombre),E('div',{style:{fontSize:13,marginBottom:6}},E('b',null,$$(x.precio)),x.precio_antes?E('span',{style:{color:'#8a8672',marginLeft:8,textDecoration:'line-through'}},$$(x.precio_antes)):null,' · stock '+(x.stock_disponible||0)+' · '+(x.condicion||'nuevo')+(x.marca?' · '+x.marca:'')+(x.garantia_meses?' · garantía '+x.garantia_meses+' meses':'')),
        E('div',{style:{fontSize:12.5,color:'#444',whiteSpace:'pre-wrap',maxHeight:160,overflow:'auto'}},x.descripcion||'Sin descripción'),
        x.caracteristicas?E('ul',{style:{fontSize:12,color:'#555',margin:'6px 0',paddingLeft:18}},String(x.caracteristicas).split('\n').filter(Boolean).map(function(c,i){return E('li',{key:i},c);})):null,
        x.certificacion?E('div',{style:{fontSize:12}},'Certificación: '+x.certificacion):null),
      E('div',null,cal?E('div',{style:{marginBottom:8}},E('b',null,'Calidad de ficha: '+cal.score),cal.checks.filter(function(c){return !c[1];}).map(function(c){return E('div',{key:c[0],className:'mv-chk'},'Falta: '+c[0]);})):null,
        ale.length?E('div',{style:{marginBottom:8}},E('b',{style:{color:'#b03030'}},'Alertas legales'),ale.map(function(a){return E('div',{key:a,className:'mv-ale'},a);})):E('div',{className:'mv-chk ok'},'Sin alertas legales automáticas'),
        !v.acepto_normas_at?E('div',{className:'mv-ale'},'La tienda no ha aceptado las normas'):null,
        E('textarea',{className:'mv-in',rows:2,placeholder:'Motivo si lo rechazas (lo ve el vendedor)',value:mot[x.id]||'',onChange:function(e){var n=Object.assign({},mot);n[x.id]=e.target.value;setMot(n);},style:{marginTop:8}}),
        E('div',{style:{display:'flex',gap:6,marginTop:8}},E('button',{className:'mv-b v',onClick:function(){resolver(x,true);}},'Aprobar y publicar'),E('button',{className:'mv-b r',onClick:function(){resolver(x,false);}},'Rechazar')))));}));}

function Liquidaciones(p){var _l=useState(null),l=_l[0],setL=_l[1];var _v=useState({}),vends=_v[0],setVends=_v[1];var _r=useState(0),rec=_r[0],setRec=_r[1];var _b=useState(false),busy=_b[0],setBusy=_b[1];
  useEffect(function(){db.from('market_liquidaciones').select('*').order('desde',{ascending:false}).limit(200).then(function(r){setL(r.data||[]);});
    db.from('market_vendedores').select('id,nombre_tienda,banco,tipo_cuenta,n_cuenta,titular,rut_titular').then(function(r){var m={};(r.data||[]).forEach(function(v){m[v.id]=v;});setVends(m);});},[rec]);
  // La semana a liquidar termina el domingo anterior
  var h=hoyCL();var d=new Date(h+'T12:00:00');var dom=new Date(d);dom.setDate(d.getDate()-((d.getDay()+7)%7||7));var hasta=dom.toISOString().slice(0,10);
  function generar(){setBusy(true);db.rpc('market_generar_liquidaciones',{p_hasta:hasta}).then(function(r){setBusy(false);if(r.error)p.toast('Error: '+r.error.message);else{p.toast(r.data?r.data+' liquidaciones nuevas':'No hay ventas liberadas para liquidar');setRec(rec+1);}});}
  function pagar(x){var quien=(window.__app&&window.__app.perfil&&window.__app.perfil.nombre)||'Admin';db.from('market_liquidaciones').update({estado:'pagada',pagado_at:new Date().toISOString(),pagado_por:quien}).eq('id',x.id).then(function(r){if(r.error)p.toast('Error: '+r.error.message);else{p.toast('Marcada pagada');setRec(rec+1);}});}
  var pend=(l||[]).filter(function(x){return x.estado==='pendiente';}).reduce(function(a,x){return a+(+x.neto||0);},0);
  return E('div',{className:'mv-card'},E('div',{className:'mv-h'},E('div',null,E('h3',null,'Liquidaciones a vendedores'),E('div',{style:{fontSize:12,color:'#8a8672'}},'Se liquida lo entregado hace '+((p.cfg&&p.cfg.dias_liberacion)||7)+' días o más, hasta el '+dmy(hasta)+'. Por pagar: '+$$(pend))),
      E('button',{className:'mv-b p',disabled:busy,onClick:generar},busy?'Generando…':'Generar liquidaciones de la semana')),
    !l?E('div',{className:'mv-empty'},'Cargando…'):!l.length?E('div',{className:'mv-empty'},'Aún no hay liquidaciones.'):
    E('div',{className:'mv-w'},E('table',{className:'mv-t'},E('thead',null,E('tr',null,['Tienda','Semana','Ventas','Comisión','Cuota','Neto a transferir','Cuenta','Estado'].map(function(t){return E('th',{key:t},t);}))),
      E('tbody',null,l.map(function(x){var v=vends[x.vendedor_id]||{};return E('tr',{key:x.id},E('td',null,E('b',null,v.nombre_tienda||x.vendedor_id)),E('td',null,dmy(x.desde)+' al '+dmy(x.hasta)),E('td',null,$$(x.ventas)),E('td',null,$$(x.comision)),E('td',null,x.cuota?$$(x.cuota):'—'),
        E('td',null,E('b',null,$$(x.neto))),E('td',{style:{fontSize:11.5}},v.n_cuenta?[v.banco,v.tipo_cuenta,v.n_cuenta,v.titular,v.rut_titular].filter(Boolean).join(' · '):E('span',{style:{color:'#b07d10'}},'Sin cuenta')),
        E('td',null,x.estado==='pagada'?E('span',{style:{color:'#2e7d4f',fontWeight:800}},'Pagada '+dmy(x.pagado_at)):E('button',{className:'mv-b v',onClick:function(){pagar(x);}},'Marcar pagada')));})))));}

function MarketVendedoresAdmin(props){var toast=props.toast||function(){};var _s=useState('revision'),sub=_s[0],setSub=_s[1];var _c=useState({}),cfg=_c[0],setCfg=_c[1];var _n=useState(0),nRev=_n[0],setNRev=_n[1];
  useEffect(function(){db.from('configuracion').select('valor').eq('clave','market_planes').maybeSingle().then(function(r){if(r.data)setCfg(r.data.valor||{});});
    if(!window.__pv&&window.loadScriptOnce)window.loadScriptOnce('portal-vendedor','modules/portal-vendedor.js').catch(function(){});
    db.from('productos').select('id',{count:'exact',head:true}).eq('estado_publicacion','en_revision').then(function(r){setNRev(r.count||0);});},[]);
  function guardarCfg(){db.from('configuracion').upsert({clave:'market_planes',valor:cfg},{onConflict:'clave'}).then(function(r){toast(r.error?'Error: '+r.error.message:'Condiciones guardadas');});}
  return E('div',{className:'mv'},E('style',null,CSS),
    E('div',{className:'mv-sub'},[['revision','Revisión de productos',nRev],['tiendas','Tiendas'],['liquidaciones','Liquidaciones'],['condiciones','Condiciones']].map(function(t){return E('button',{key:t[0],className:sub===t[0]?'on':'',onClick:function(){setSub(t[0]);}},t[1],t[2]?E('em',null,t[2]):null);})),
    sub==='revision'?E(Revision,{toast:toast,onCount:setNRev}):sub==='tiendas'?E(Tiendas,{toast:toast,cfg:cfg}):sub==='liquidaciones'?E(Liquidaciones,{toast:toast,cfg:cfg}):
    E('div',{className:'mv-card'},E('div',{className:'mv-h'},E('h3',null,'Condiciones del marketplace')),
      E('div',{className:'mv-f'},[['pct_comision','Comisión plan Comisión (%)'],['cuota_pro','Cuota mensual plan Pro ($)'],['pct_pro','Comisión plan Pro (%)'],['dias_liberacion','Días tras la entrega para liberar el dinero']].map(function(x){return E('label',{key:x[0]},x[1],E('input',{className:'mv-in',type:'number',value:cfg[x[0]]==null?'':cfg[x[0]],onChange:function(e){var n=Object.assign({},cfg);n[x[0]]=+e.target.value;setCfg(n);}}));})),
      E('div',{style:{fontSize:12,color:'#8a8672',margin:'8px 0'}},'La comisión de cada tienda se fija en su ficha (Tiendas). Estos valores son los de partida y los que ven los vendedores al comparar planes.'),
      E('button',{className:'mv-b p',onClick:guardarCfg},'Guardar condiciones')));}
window.MarketVendedoresAdmin=MarketVendedoresAdmin;
})();
