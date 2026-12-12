// Permisos (12-12-2026) — pantalla nueva. Tres pestañas:
//  · Puestos: qué secciones ve cada puesto de trabajo (y los roles sin puesto), con la descripción de qué
//    permite cada una. Se guarda en la tabla permisos con clave 'acc:<sección>' (y las claves antiguas que
//    todavía leen algunos módulos). La primera vez que se toca un puesto se fijan todas sus secciones con lo
//    que ve hoy, para que nada cambie solo.
//  · Personas: puesto de cada trabajador, Gerencia (ve todo salvo lo exclusivo de Luis), corregir estados,
//    supervisión operativa y control Por cobrar; y la lista de lo que termina viendo cada uno.
//  · Solo tú: lo exclusivo del Super Admin y qué de eso se le abre a Gerencia.
// El catálogo (ACCESOS) y la regla (acc) viven en index.html.
(function(){
var A=window.__app||{};var db=A.db;var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useMemo=React.useMemo;
var ORO='#c8a84b',TXT='#2b2e20',SUAVE='#7a7d6a',BD='rgba(200,168,75,.28)',VERDE='#2e7d4f',ROJO='#b03030',AZUL='#3f5bd1',MOR='#7a4fd1';
var css='.pm-card{background:linear-gradient(180deg,#fffdf7,#fbf6ea);border:1px solid '+BD+';border-radius:16px;padding:14px 16px;margin-bottom:12px;min-width:0}'
 +'.pm-sw{position:relative;width:38px;height:22px;border-radius:999px;border:none;cursor:pointer;flex-shrink:0;transition:background .15s;padding:0}.pm-sw i{position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:left .15s}.pm-sw.on i{left:19px}.pm-sw:disabled{cursor:default;opacity:.55}'
 +'.pm-it{display:flex;gap:12px;align-items:flex-start;padding:9px 6px;border-top:1px dashed rgba(200,168,75,.22)}.pm-it:first-of-type{border-top:none}'
 +'.pm-tag{font-size:9.5px;font-weight:800;letter-spacing:.4px;padding:1px 7px;border-radius:999px;border:1px solid;white-space:nowrap}'
 +'.pm-btn{border:1px solid '+BD+';background:#fff;color:'+TXT+';border-radius:9px;padding:6px 11px;font-weight:800;font-size:12px;cursor:pointer;font-family:inherit;white-space:nowrap}.pm-btn.g{background:linear-gradient(135deg,#f7dd8c,#d9b553);border-color:'+ORO+';color:#2a2310}'
 +'.pm-in{border:1px solid '+BD+';background:#fff;border-radius:9px;padding:7px 10px;font-family:inherit;font-size:13px;color:'+TXT+';min-width:0}'
 +'.pm-lay{display:grid;grid-template-columns:270px minmax(0,1fr);gap:16px;align-items:start}@media(max-width:900px){.pm-lay{grid-template-columns:minmax(0,1fr)}}'
 +'.pm-rol{display:block;width:100%;text-align:left;border:1px solid '+BD+';background:#fff;border-radius:12px;padding:10px 12px;margin-bottom:8px;cursor:pointer;font-family:inherit;color:'+TXT+'}.pm-rol.on{background:#2b2e20;color:#f3ecd6;border-color:#2b2e20}';
function Sw(p){return h('button',{type:'button',className:'pm-sw'+(p.on?' on':''),disabled:p.dis,title:p.title,onClick:p.onClick,style:{background:p.on?(p.col||VERDE):'#cfcab8'}},h('i'));}
function Tag(p){return h('span',{className:'pm-tag',style:{color:p.c,borderColor:p.c+'66',background:p.c+'12'},title:p.t||''},p.x);}

function Permisos(p){
  var toast=p.toast||function(){};var permisos=p.permisos||{};var setPermisos=p.setPermisos;
  var ACC=window.__ACCESOS||[];var defRol=window.__accDefaultRol;
  var _t=useState('puestos'),tabV=_t[0],setTabV=_t[1];
  var _p=useState([]),puestos=_p[0],setPuestos=_p[1];var _u=useState([]),users=_u[0],setUsers=_u[1];var _a=useState({}),asig=_a[0],setAsig=_a[1];
  var _s=useState(null),selRol=_s[0],setSelRol=_s[1];var _q=useState(''),q=_q[0],setQ=_q[1];
  var _cb=useState([]),cobrosList=_cb[0],setCobrosList=_cb[1];var _gx=useState([]),gerExtra=_gx[0],setGerExtra=_gx[1];
  var _np=useState(''),nuevo=_np[0],setNuevo=_np[1];var _ren=useState(null),ren=_ren[0],setRen=_ren[1];var _del=useState(null),delConf=_del[0],setDelConf=_del[1];var _vp=useState(null),verPer=_vp[0],setVerPer=_vp[1];
  function cargar(){
    db.from('puestos').select('*').order('id').then(function(r){setPuestos(r.data||[]);});
    db.from('usuarios').select('id,nombre,rol,activo,gerencia,puede_corregir_estados,ver_supervision_operativa').in('rol',['superadmin','admin','administracion','operador']).eq('activo',true).order('nombre').then(function(r){setUsers(r.data||[]);});
    db.from('usuario_puesto').select('usuario_id,puesto_id').then(function(r){var m={};(r.data||[]).forEach(function(x){m[x.usuario_id]=x.puesto_id;});setAsig(m);});
    db.from('configuracion').select('clave,valor').in('clave',['cobros_gestionan','gerencia_extra']).then(function(r){(r.data||[]).forEach(function(x){if(x.clave==='cobros_gestionan')setCobrosList(Array.isArray(x.valor)?x.valor:[]);if(x.clave==='gerencia_extra')setGerExtra(Array.isArray(x.valor)?x.valor:[]);});});}
  useEffect(cargar,[]);
  var roles=puestos.map(function(x){return {rol:'puesto:'+x.id,l:x.nombre,puesto:x,sub:'Puesto de trabajo'};}).concat([{rol:'admin',l:'Admin sin puesto',sub:'Usuarios Admin sin puesto asignado'},{rol:'administracion',l:'Administración',sub:'Rol Administración'},{rol:'operador',l:'Operador',sub:'Rol Operador (supervisa mensajeros)'}]);
  useEffect(function(){if(!selRol&&puestos.length)setSelRol('puesto:'+puestos[0].id);},[puestos.length]);
  var todos=[];ACC.forEach(function(g){g.items.forEach(function(it){todos.push(it);});});
  function efectivo(rol,it){if(it.dueno||it.fin)return false;var v=permisos[rol+'|acc:'+it.k];if(v!==undefined)return v===true;if(it.def&&it.def.t==='persona')return false;return !!defRol(it,rol,permisos);}
  function miembros(rol){return users.filter(function(u){if(rol.indexOf('puesto:')===0)return asig[u.id]===+rol.slice(7);if(rol==='admin')return u.rol==='admin'&&!asig[u.id];return u.rol===rol;});}
  function guardar(rol,cambios){var filas=[];var tiene=todos.some(function(it){return permisos[rol+'|acc:'+it.k]!==undefined;});
    if(!tiene)todos.forEach(function(it){if(it.dueno||it.fin)return;if(cambios[it.k]===undefined)filas.push({seccion:'acc:'+it.k,rol:rol,permitido:efectivo(rol,it)});});
    Object.keys(cambios).forEach(function(k){var it=window.__ACCESOS&&todos.find(function(x){return x.k===k;});var v=cambios[k];filas.push({seccion:'acc:'+k,rol:rol,permitido:v});
      var leg=(it&&it.leg)||[];if(v)leg.forEach(function(l){filas.push({seccion:l,rol:rol,permitido:true});});else if(leg.length)filas.push({seccion:leg[leg.length-1],rol:rol,permitido:false});});
    var dedup={};filas.forEach(function(f){dedup[f.seccion]=f;});filas=Object.keys(dedup).map(function(k){return dedup[k];});
    setPermisos(function(prev){var n=Object.assign({},prev);filas.forEach(function(f){n[f.rol+'|'+f.seccion]=f.permitido;});return n;});
    db.from('permisos').upsert(filas,{onConflict:'seccion,rol'}).then(function(r){if(r.error)toast('No se guardó: '+r.error.message);});}
  function copiarDe(origen,destino){var c={};todos.forEach(function(it){if(!it.dueno&&!it.fin)c[it.k]=efectivo(origen,it);});guardar(destino,c);toast('Accesos copiados');}
  function crearPuesto(){var n=nuevo.trim();if(!n)return;db.from('puestos').insert({nombre:n}).select().single().then(function(r){if(r.error){toast('Error: '+r.error.message);return;}setNuevo('');setPuestos(function(l){return l.concat([r.data]);});setSelRol('puesto:'+r.data.id);
    var c={};todos.forEach(function(it){if(!it.dueno&&!it.fin)c[it.k]=it.k==='dashboard';});guardar('puesto:'+r.data.id,c);toast('Puesto creado: '+n+' (solo con Dashboard; activa lo que necesite)');});}
  function renombrar(x,n){n=(n||'').trim();setRen(null);if(!n||n===x.nombre)return;db.from('puestos').update({nombre:n}).eq('id',x.id).then(function(r){if(r.error){toast('Error: '+r.error.message);return;}setPuestos(function(l){return l.map(function(y){return y.id===x.id?Object.assign({},y,{nombre:n}):y;});});});}
  function eliminarPuesto(x){if(delConf!==x.id){setDelConf(x.id);setTimeout(function(){setDelConf(null);},4000);return;}setDelConf(null);
    db.from('permisos').delete().eq('rol','puesto:'+x.id).then(function(){return db.from('puestos').delete().eq('id',x.id);}).then(function(r){if(r&&r.error){toast('Error: '+r.error.message);return;}setSelRol(null);cargar();toast('Puesto eliminado; sus usuarios quedan como "Admin sin puesto"');});}
  function asignar(u,pid){var q=pid?db.from('usuario_puesto').upsert({usuario_id:u.id,puesto_id:+pid,updated_at:new Date().toISOString()},{onConflict:'usuario_id'}):db.from('usuario_puesto').delete().eq('usuario_id',u.id);
    q.then(function(r){if(r.error){toast('Error: '+r.error.message);return;}setAsig(function(m){var n=Object.assign({},m);if(pid)n[u.id]=+pid;else delete n[u.id];return n;});toast(u.nombre+': cambio aplicado (lo verá al recargar)');});}
  function flag(u,campo,v){db.from('usuarios').update(function(){var o={};o[campo]=v;return o;}()).eq('id',u.id).then(function(r){if(r.error){toast('No se guardó: '+r.error.message);return;}setUsers(function(l){return l.map(function(x){if(x.id!==u.id)return x;var n=Object.assign({},x);n[campo]=v;return n;});});});}
  function cobros(u,v){var nm=String(u.nombre||'').trim().toUpperCase();var l=cobrosList.filter(function(x){return x!==nm;});if(v)l.push(nm);
    db.from('configuracion').upsert({clave:'cobros_gestionan',valor:l,updated_at:new Date().toISOString()},{onConflict:'clave'}).then(function(r){if(r.error){toast('No se guardó: '+r.error.message);return;}setCobrosList(l);});}
  function extra(k,v){var l=gerExtra.filter(function(x){return x!==k;});if(v)l.push(k);
    db.from('configuracion').upsert({clave:'gerencia_extra',valor:l,updated_at:new Date().toISOString()},{onConflict:'clave'}).then(function(r){if(r.error){toast('No se guardó: '+r.error.message);return;}setGerExtra(l);toast('Listo: Gerencia lo verá al recargar');});}
  function rolDe(u){if(u.rol==='admin')return asig[u.id]?'puesto:'+asig[u.id]:'admin';return u.rol;}
  function veSecciones(u){if(u.rol==='superadmin')return todos;if(u.gerencia)return todos.filter(function(it){return !it.dueno||gerExtra.indexOf(it.k)>=0;});var r=rolDe(u);
    return todos.filter(function(it){if(it.def&&it.def.t==='persona'){if(permisos[r+'|acc:'+it.k]===true)return true;return it.persona==='cobros'?cobrosList.indexOf(String(u.nombre||'').trim().toUpperCase())>=0:!!u.ver_supervision_operativa;}return efectivo(r,it);});}

  var tabs=h('div',{style:{display:'flex',gap:4,background:'#2b2e20',borderRadius:10,padding:4}},[['puestos','Puestos'],['personas','Personas'],['solo','Solo tú']].map(function(t){var on=tabV===t[0];return h('button',{key:t[0],onClick:function(){setTabV(t[0]);},style:{border:'none',borderRadius:7,padding:'7px 16px',fontWeight:800,fontSize:12,letterSpacing:.8,textTransform:'uppercase',cursor:'pointer',fontFamily:'inherit',background:on?'linear-gradient(135deg,#f7dd8c,#d9b553)':'transparent',color:on?'#2a2310':'rgba(255,255,255,.6)'}},t[1]);}));
  var head=h('div',{style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',marginBottom:14}},h('div',{style:{fontFamily:'Bebas Neue',fontSize:30,letterSpacing:1.5,color:TXT,lineHeight:1}},'PERMI',h('span',{style:{color:ORO}},'SOS')),tabs,
    h('span',{style:{fontSize:12,color:SUAVE,marginLeft:'auto',maxWidth:520}},'Cada trabajador ve solo lo que tenga su puesto. Los cambios se aplican la próxima vez que la persona recarga la página.'));

  // ---------- Puestos ----------
  function vistaPuestos(){var r=roles.find(function(x){return x.rol===selRol;})||roles[0];if(!r)return h('div',{className:'pm-card'},'Cargando…');
    var on=todos.filter(function(it){return efectivo(r.rol,it);}).length,tot=todos.filter(function(it){return !it.dueno&&!it.fin;}).length;var mm=miembros(r.rol);var qq=q.trim().toLowerCase();
    var lista=h('div',null,roles.map(function(x){var m=miembros(x.rol),n=todos.filter(function(it){return efectivo(x.rol,it);}).length;return h('button',{key:x.rol,className:'pm-rol'+(x.rol===r.rol?' on':''),onClick:function(){setSelRol(x.rol);}},
        h('div',{style:{display:'flex',justifyContent:'space-between',gap:8}},h('b',{style:{fontSize:13.5}},x.l),h('span',{style:{fontSize:11,fontWeight:800,opacity:.75}},n+' secciones')),
        h('div',{style:{fontSize:11,opacity:.7,marginTop:3}},m.length?m.map(function(u){return u.nombre;}).join(', '):x.sub));}),
      h('div',{className:'pm-card',style:{padding:10}},h('div',{style:{fontSize:10.5,fontWeight:800,letterSpacing:1,color:SUAVE,marginBottom:6}},'NUEVO PUESTO'),h('div',{style:{display:'flex',gap:6}},h('input',{className:'pm-in',value:nuevo,placeholder:'Ej: Bodega',onChange:function(e){setNuevo(e.target.value);},onKeyDown:function(e){if(e.key==='Enter')crearPuesto();},style:{flex:1}}),h('button',{className:'pm-btn g',onClick:crearPuesto},'Crear'))));
    var cab=h('div',{className:'pm-card',style:{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}},
      h('div',{style:{minWidth:0}},ren===r.rol&&r.puesto?h('input',{className:'pm-in',autoFocus:true,defaultValue:r.l,onBlur:function(e){renombrar(r.puesto,e.target.value);},onKeyDown:function(e){if(e.key==='Enter')renombrar(r.puesto,e.target.value);}}):
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,letterSpacing:1,lineHeight:1}},r.l),h('div',{style:{fontSize:12,color:SUAVE,marginTop:3}},on+' de '+tot+' secciones · '+(mm.length?mm.map(function(u){return u.nombre;}).join(', '):'sin personas asignadas'))),
      h('div',{style:{marginLeft:'auto',display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}},
        h('input',{className:'pm-in',placeholder:'Buscar sección…',value:q,onChange:function(e){setQ(e.target.value);},style:{width:170}}),
        h('select',{className:'pm-in',value:'',onChange:function(e){if(e.target.value)copiarDe(e.target.value,r.rol);}},h('option',{value:''},'Copiar accesos de…'),roles.filter(function(x){return x.rol!==r.rol;}).map(function(x){return h('option',{key:x.rol,value:x.rol},x.l);})),
        r.puesto?h('button',{className:'pm-btn',onClick:function(){setRen(r.rol);}},'Renombrar'):null,
        r.puesto?h('button',{className:'pm-btn',onClick:function(){eliminarPuesto(r.puesto);},style:{color:delConf===r.puesto.id?'#fff':ROJO,background:delConf===r.puesto.id?ROJO:'#fff',borderColor:ROJO}},delConf===r.puesto.id?'Confirmar eliminar':'Eliminar'):null));
    var grupos=ACC.map(function(g){var its=g.items.filter(function(it){return !qq||(it.l+' '+it.d).toLowerCase().indexOf(qq)>=0;});if(!its.length)return null;
      var edit=its.filter(function(it){return !it.dueno&&!it.fin;}),nOn=edit.filter(function(it){return efectivo(r.rol,it);}).length;
      return h('div',{key:g.g,className:'pm-card'},h('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:6}},h('b',{style:{fontFamily:'Bebas Neue',fontSize:19,letterSpacing:1}},g.g.toUpperCase()),h('span',{style:{fontSize:11.5,color:SUAVE}},nOn+' de '+edit.length),
          edit.length?h('div',{style:{marginLeft:'auto',display:'flex',alignItems:'center',gap:6,fontSize:11.5,color:SUAVE}},'Todo el grupo',h(Sw,{on:nOn===edit.length,onClick:function(){var c={},v=nOn!==edit.length;edit.forEach(function(it){c[it.k]=v;});guardar(r.rol,c);}})):null),
        its.map(function(it){var lock=it.dueno||it.fin;var v=efectivo(r.rol,it);return h('div',{key:it.k,className:'pm-it',style:{opacity:lock?.72:1}},
          h(Sw,{on:v,dis:lock,title:lock?(it.dueno?'Exclusivo del Super Admin (ver pestaña Solo tú)':'Datos financieros: solo Super Admin y Gerencia'):'',onClick:function(){guardar(r.rol,(function(){var c={};c[it.k]=!v;return c;})());}}),
          h('div',{style:{minWidth:0,flex:1}},h('div',{style:{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}},h('b',{style:{fontSize:13.5}},it.l),
              it.dueno?h(Tag,{x:'Solo tú',c:ROJO}):null,it.fin?h(Tag,{x:'Solo Super Admin y Gerencia',c:MOR,t:'La base de datos solo entrega estos datos a Super Admin y Gerencia'}):null,it.def&&it.def.t==='persona'?h(Tag,{x:'También por persona',c:AZUL,t:'Además de por puesto, se puede dar a una persona en la pestaña Personas'}):null),
            h('div',{style:{fontSize:12,color:SUAVE,marginTop:2,lineHeight:1.4}},it.d)));}));});
    return h('div',{className:'pm-lay'},lista,h('div',{style:{minWidth:0}},cab,grupos));}

  // ---------- Personas ----------
  function vistaPersonas(){var staff=users.filter(function(u){return u.rol!=='superadmin';});
    return h('div',null,h('div',{className:'pm-card',style:{fontSize:12.5,color:SUAVE,lineHeight:1.5}},h('b',{style:{color:TXT}},'Gerencia: '),'ve todo lo del Super Admin salvo lo marcado "Solo tú" (ver pestaña Solo tú) y puede abrir los datos financieros (Archivo de Pago, Consumos, Retiros). Solo tú puedes dar o quitar Gerencia.'),
      staff.map(function(u){var ve=veSecciones(u);var abierto=verPer===u.id;var cob=cobrosList.indexOf(String(u.nombre||'').trim().toUpperCase())>=0;
        return h('div',{key:u.id,className:'pm-card'},
          h('div',{style:{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}},
            h('div',{style:{minWidth:200}},h('b',{style:{fontSize:15}},u.nombre),h('div',{style:{fontSize:11.5,color:SUAVE,marginTop:2}},({admin:'Admin',administracion:'Administración',operador:'Operador'})[u.rol]||u.rol)),
            u.rol==='admin'?h('label',{style:{display:'flex',flexDirection:'column',gap:3,fontSize:10.5,fontWeight:800,color:SUAVE,letterSpacing:.6}},'PUESTO',h('select',{className:'pm-in',value:asig[u.id]||'',disabled:!!u.gerencia,onChange:function(e){asignar(u,e.target.value);}},h('option',{value:''},'Sin puesto'),puestos.map(function(x){return h('option',{key:x.id,value:x.id},x.nombre);}))):null,
            h('div',{style:{display:'flex',gap:14,flexWrap:'wrap',marginLeft:'auto'}},
              u.rol==='admin'?h('div',{style:{display:'flex',alignItems:'center',gap:7,fontSize:12,fontWeight:800}},h(Sw,{on:!!u.gerencia,col:MOR,onClick:function(){flag(u,'gerencia',!u.gerencia);}}),'Gerencia'):null,
              h('div',{style:{display:'flex',alignItems:'center',gap:7,fontSize:12},title:'Sacar envíos de Entregado/Retorno con motivo (queda registrado)'},h(Sw,{on:!!u.puede_corregir_estados,onClick:function(){flag(u,'puede_corregir_estados',!u.puede_corregir_estados);}}),'Corregir estados'),
              h('div',{style:{display:'flex',alignItems:'center',gap:7,fontSize:12}},h(Sw,{on:!!u.ver_supervision_operativa,onClick:function(){flag(u,'ver_supervision_operativa',!u.ver_supervision_operativa);}}),'Supervisión'),
              h('div',{style:{display:'flex',alignItems:'center',gap:7,fontSize:12}},h(Sw,{on:cob,onClick:function(){cobros(u,!cob);}}),'Control Por cobrar'))),
          h('div',{style:{marginTop:8,fontSize:12}},h('button',{className:'pm-btn',onClick:function(){setVerPer(abierto?null:u.id);}},(abierto?'Ocultar':'Ver')+' lo que ve ('+ve.length+')'),
            abierto?h('div',{style:{display:'flex',flexWrap:'wrap',gap:6,marginTop:8}},ve.map(function(it){return h('span',{key:it.k,className:'pm-tag',style:{color:TXT,borderColor:BD,background:'#fff',fontSize:11}},it.g+' · '+it.l);})):null));}),
      window.__CorreccionesEstadoPanel?h(window.__CorreccionesEstadoPanel,{toast:toast}):null);}

  // ---------- Solo tú ----------
  function vistaSolo(){var duenos=todos.filter(function(it){return it.dueno;});
    var internos=[['Eliminar siniestros','Siniestros → Eliminar seleccionados. Queda copia en siniestros_eliminados.'],['Eliminar propuestas y versiones','Propuestas comerciales → Eliminar.'],['Dar o quitar Gerencia','Pestaña Personas.'],['Crear o editar usuarios Super Admin y Administración','Sistema → Usuarios.'],['Gastos de la empresa','Dentro de Conciliación Bancaria.']];
    return h('div',null,h('div',{className:'pm-card'},h('div',{style:{fontFamily:'Bebas Neue',fontSize:20,letterSpacing:1,marginBottom:4}},'SECCIONES EXCLUSIVAS'),h('div',{style:{fontSize:12,color:SUAVE,marginBottom:6}},'Nadie más las ve. Si activas "Gerencia también", Gerencia las ve.'),
        duenos.map(function(it){var on=gerExtra.indexOf(it.k)>=0;return h('div',{key:it.k,className:'pm-it'},h(Sw,{on:on,col:MOR,onClick:function(){extra(it.k,!on);}}),h('div',{style:{flex:1}},h('b',null,it.l),h('div',{style:{fontSize:12,color:SUAVE}},it.d)),h('span',{style:{fontSize:11.5,color:on?MOR:SUAVE,fontWeight:800}},on?'Gerencia también':'Solo tú'));})),
      h('div',{className:'pm-card'},h('div',{style:{fontFamily:'Bebas Neue',fontSize:20,letterSpacing:1,marginBottom:4}},'ACCIONES SOLO TUYAS'),h('div',{style:{fontSize:12,color:SUAVE,marginBottom:6}},'Están bloqueadas también en la base de datos. Dime cuáles más quieres que sean solo tuyas (por ejemplo borrar envíos, clientes o pagos) y las agrego aquí.'),
        internos.map(function(x){return h('div',{key:x[0],className:'pm-it'},h('span',{style:{width:9,height:9,borderRadius:3,background:ROJO,marginTop:6,flexShrink:0}}),h('div',null,h('b',null,x[0]),h('div',{style:{fontSize:12,color:SUAVE}},x[1])));})));}

  return h('div',null,h('style',null,css),head,tabV==='puestos'?vistaPuestos():tabV==='personas'?vistaPersonas():vistaSolo());
}
window.PermisosNuevo=Permisos;
})();
