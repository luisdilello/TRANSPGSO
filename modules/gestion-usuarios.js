(function(){
var useEffect=React.useEffect, useState=React.useState;
var Badge=window.__app.Badge, Modal=window.__app.Modal, db=window.__app.db, normNombre=window.__app.normNombre, sbSelect=window.__app.sbSelect, DocumentosMensajero=window.__app.DocumentosMensajero;
// 15-12-2026: tienda del marketplace para el rol Vendedor
function VendTiendaSel(p){var _l=React.useState([]),l=_l[0],setL=_l[1];React.useEffect(function(){db.from('market_vendedores').select('id,nombre_tienda,estado').order('nombre_tienda').then(function(r){setL(r.data||[]);});},[]);
  return React.createElement('div',{className:'form-group',style:{marginBottom:16}},React.createElement('label',{className:'form-label'},'Tienda del vendedor'),
    React.createElement('select',{className:'form-input',value:p.valor||'',onChange:function(e){p.onChange(e.target.value);}},React.createElement('option',{value:''},'Elegir tienda…'),l.map(function(v){return React.createElement('option',{key:v.id,value:v.id},v.nombre_tienda+(v.estado!=='activo'?' ('+v.estado+')':''));})),
    React.createElement('small',{style:{color:'var(--text-soft)'}},'Las tiendas se crean en Pgso Market > Vendedores > Tiendas.'));}
function GestionUsuarios(_ref13){let toast=_ref13.toast,esAdmin=_ref13.esAdmin,esSuperAdmin=_ref13.esSuperAdmin;const _useState13=useState([]),usuarios=_useState13[0],setUsuarios=_useState13[1];const _useState14=useState(true),loading=_useState14[0],setLoading=_useState14[1];const _useState15=useState(false),showForm=_useState15[0],setShowForm=_useState15[1];const _useState16=useState(null),editando=_useState16[0],setEditando=_useState16[1];const _useState17=useState({nombre:'',email:'',clave:'123456',rol:'operador',activo:true,mensajero_id:''}),form=_useState17[0],setForm=_useState17[1];const _useState18=useState(false),guardando=_useState18[0],setGuardando=_useState18[1];const _useState19=useState(''),buscar=_useState19[0],setBuscar=_useState19[1];const _useFR=useState('todos'),filtroRol=_useFR[0],setFiltroRol=_useFR[1];useEffect(()=>{cargarUsuarios();},[]);async function cargarUsuarios(){setLoading(true);try{const{data,error}=await db.from('usuarios_publico').select('id,nombre,email,rol,activo,foto_url,mensajero_id,created_at,cliente_nombre,equipo,vendedor_id').order('nombre');if(error){const r2=await db.from('usuarios_publico').select('id,nombre,email,rol,activo,foto_url,mensajero_id,created_at,cliente_nombre').order('nombre');if(r2.data)setUsuarios(r2.data);}else if(data)setUsuarios(data);}catch(e){console.warn(e);}setLoading(false);}function abrirNuevo(){setForm({nombre:'',email:'',clave:'123456',rol:'operador',activo:true,mensajero_id:''});setEditando(null);setShowForm(true);}
// Ficha de mensajero (pagos) vinculada al usuario — se usa para el selector del formulario
// de Rider y para saber que ficha de 'mensajeros' hay que mantener sincronizada con este nombre.
const _msjMen=useState([]),mensajerosDb=_msjMen[0],setMensajerosDb=_msjMen[1];
useEffect(()=>{db.from('mensajeros').select('id,nombre,activo').order('nombre').then(({data})=>{if(data)setMensajerosDb(data);});},[]);
// Ficha de cliente vinculada al usuario (rol Cliente) — igual que con mensajeros, se usa
// para sugerir clientes existentes y para saber si hay que crear la ficha automáticamente.
const _cliDb=useState([]),clientesDb=_cliDb[0],setClientesDb=_cliDb[1];
useEffect(()=>{db.from('clientes').select('id,nombre,activo').order('nombre').then(({data})=>{if(data)setClientesDb(data);});},[]);
const _usDocU=useState(null),docsUsuario=_usDocU[0],setDocsUsuario=_usDocU[1];
// Estado modal clave
var _vcState=React.useState(null);var verClaveUser=_vcState[0];var setVerClaveUser=_vcState[1];
var _ncState=React.useState('');var nuevaClave=_ncState[0];var setNuevaClave=_ncState[1];

// supabase-js solo expone un mensaje generico ('Edge Function returned a non-2xx
// status code') cuando una Edge Function responde con error - el motivo real (ej.
// 'ese email ya esta en uso') viene en el cuerpo JSON de la respuesta, en error.context.
async function extraerErrorEdge(error){
  try{
    if(error&&error.context&&typeof error.context.json==='function'){
      const body=await error.context.json();
      if(body&&body.error)return body.error;
    }
  }catch(_e){}
  return(error&&error.message)||'Error desconocido';
}
function verClave(u){setVerClaveUser(u);setNuevaClave('');}

async function guardarNuevaClave(){
  if(!nuevaClave||nuevaClave.length<4){toast('⚠ Clave debe tener al menos 4 caracteres');return;}
  try{
    // Antes esto solo pisaba la columna 'clave' (texto) y el usuario NUNCA podia entrar
    // con la clave nueva, porque la contraseña real vive en Supabase Auth. Ahora se llama
    // a la Edge Function admin-users (usa permisos de servicio) para cambiarla de verdad.
    const{data,error}=await db.functions.invoke('admin-users',{body:{action:'reset_password',usuarioId:verClaveUser.id,nuevaClave}});
    if(error||(data&&data.error))throw new Error((data&&data.error)||await extraerErrorEdge(error));
    setUsuarios(function(prev){return prev.map(function(u){
      return u.id===verClaveUser.id?Object.assign({},u,{clave:nuevaClave}):u;
    });});
    toast('✓ Clave actualizada para '+verClaveUser.nombre+' — ya puede entrar con la clave nueva');
    setVerClaveUser(null);
    setNuevaClave('');
  }catch(e){toast('⚠ Error: '+e.message);}
}

// Gestión de Usuarios es la única fuente de verdad para el nombre de un rider.
// El resto del sistema (ficha de mensajero para tarifas, y el historial guardado como
// texto libre en otras tablas) se sincroniza automáticamente cada vez que se guarda un
// cambio de nombre aquí — así el admin nunca tiene que ir a cambiarlo en varios lados.
async function sincronizarNombreMensajero(mensajeroId,nombreViejo,nombreNuevo){
  if(!mensajeroId) return;
  try{
    await db.from('mensajeros').update({nombre:nombreNuevo}).eq('id',mensajeroId);
    if(nombreViejo && nombreViejo!==nombreNuevo){
      const tablasTexto=[
        ['envios','mensajero'],
        ['colectas','mensajero'],
        ['notificaciones','mensajero'],
        ['retiros','mensajero'],
        ['ubicaciones_mensajeros','mensajero'],
        ['ayudas','mensajero'],
        ['cierres_semanales','mensajero_nombre'],
        ['prestamos_mensajeros','mensajero_nombre'],
        ['tarifas_comunas','mensajero_nombre'],
        ['asignaciones_mapa','mensajero_nombre']
      ];
      for(const[tabla,col]of tablasTexto){
        await db.from(tabla).update({[col]:nombreNuevo}).eq(col,nombreViejo);
      }
    }
  }catch(e){
    toast('⚠ El usuario se guardó, pero no se pudo sincronizar el nombre en el resto del sistema: '+e.message);
  }
}
function abrirEditar(u){if(u.rol==='superadmin'&&!esSuperAdmin){toast('Solo el Super Admin puede editar a otro Super Admin');return;}if(u.rol==='administracion'&&!esSuperAdmin){toast('Solo el Super Admin puede editar a un usuario de Administración');return;}setForm({nombre:u.nombre,email:u.email,clave:'',rol:u.rol,activo:u.activo,mensajero_id:u.mensajero_id||'',equipo:Array.isArray(u.equipo)?u.equipo:[],vendedor_id:u.vendedor_id||''});setEditando(u);setShowForm(true);}// Si el rol es Cliente y el nombre escrito no coincide con ninguna ficha existente en
// 'clientes', se crea una nueva automáticamente (igual que con la ficha de mensajero de
// un Rider) — así el admin no tiene que ir primero a Gestión de Clientes a darla de alta.
async function resolverClienteFicha(nombreCliente){
  const nombreNorm=(nombreCliente||'').trim().toUpperCase();
  if(!nombreNorm)return;
  const existente=clientesDb.find(function(c){return(c.nombre||'').trim().toUpperCase()===nombreNorm;});
  if(existente)return;
  const{error:errCli}=await db.from('clientes').insert({nombre:nombreNorm,activo:true});
  if(errCli)throw errCli;
  setClientesDb(function(prev){return[...prev,{nombre:nombreNorm,activo:true}].sort(function(a,b){return a.nombre.localeCompare(b.nombre);});});
}
// 02-12-2026: ya no se pide correo. Se entra con el NOMBRE (resolver_email_login); el correo
// @transpgso.cl es interno y se genera solo a partir del nombre.
function slugEmail(n){return String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'.').replace(/^\.+|\.+$/g,'')||'usuario';}
async function guardar(){if(!form.nombre||(!editando&&!form.clave)){toast(editando?'⚠ Completa el nombre':'⚠ Completa nombre y clave');return;}if(form.rol==='vendedor'&&!form.vendedor_id){toast('Elige la tienda del vendedor. Si no existe, créala primero en Pgso Market > Vendedores > Tiendas.');return;}if(!editando&&form.clave.length<6){toast('⚠ La clave debe tener al menos 6 caracteres');return;}if(editando&&!form.email){toast('⚠ Este usuario no tiene correo interno');return;}if(!form.rol){toast('⚠ Selecciona un rol');return;}if(form.rol==='cliente'&&!(form.cliente_nombre||'').trim()){toast('⚠ Escribe el nombre del cliente');return;}if(form.rol==='superadmin'&&!esSuperAdmin){toast('No puedes asignar el rol Super Admin');return;}if(editando&&editando.rol==='superadmin'&&!esSuperAdmin){toast('Solo el Super Admin puede modificar a otro Super Admin');return;}setGuardando(true);try{
  const emailNuevo=form.email.toLowerCase().trim();
  if(editando){
    // Si es Rider y el admin dejó el selector de ficha en blanco (por ej. la desvinculó a
    // propósito), se crea una ficha nueva automáticamente en vez de dejarlo sin tarifas.
    let mensajeroIdFinal=form.mensajero_id||null;
    if(form.rol==='rider'&&!mensajeroIdFinal){
      const{data:nuevoM,error:errM}=await db.from('mensajeros').insert({nombre:normNombre(form.nombre),activo:true,tarifa:1800,tarifa_retiro:500,ver_ganancias:false}).select().single();
      if(errM)throw errM;
      mensajeroIdFinal=nuevoM.id;
    }
    if(form.rol==='cliente'){
      await resolverClienteFicha(form.cliente_nombre);
    }
    // Datos de perfil (no-credenciales) se siguen guardando directo en la tabla
    const datosUpdate={nombre:normNombre(form.nombre),email:emailNuevo,rol:form.rol,activo:form.activo,mensajero_id:mensajeroIdFinal,cliente_nombre:form.cliente_nombre||null,equipo:form.rol==='jefe_ruta'?(form.equipo||[]):null,vendedor_id:form.rol==='vendedor'?(+form.vendedor_id||null):null};
    const{error}=await db.from('usuarios').update(datosUpdate).eq('id',editando.id);
    if(error)throw error;
    // Email y clave SI son credenciales de acceso real (Supabase Auth) — van por la Edge Function
    if(emailNuevo!==(editando.email||'').toLowerCase().trim()){
      const{data:d1,error:e1}=await db.functions.invoke('admin-users',{body:{action:'update_email',usuarioId:editando.id,nuevoEmail:emailNuevo}});
      if(e1||(d1&&d1.error))throw new Error((d1&&d1.error)||await extraerErrorEdge(e1));
    }
    if(form.clave){
      const{data:d2,error:e2}=await db.functions.invoke('admin-users',{body:{action:'reset_password',usuarioId:editando.id,nuevaClave:form.clave}});
      if(e2||(d2&&d2.error))throw new Error((d2&&d2.error)||await extraerErrorEdge(e2));
    }
    // Sincronizar nombre con la ficha de mensajero (pagos) y con el historial guardado como
    // texto libre en el resto del sistema — Gestión de Usuarios manda, el resto se alinea solo.
    // El historial solo se reescribe si es la MISMA ficha de siempre (rename real); si se
    // vinculó o creó una ficha distinta, no se toca el historial de la ficha anterior.
    if(mensajeroIdFinal){
      const mismaFicha=editando.mensajero_id&&String(editando.mensajero_id)===String(mensajeroIdFinal);
      await sincronizarNombreMensajero(mensajeroIdFinal, mismaFicha?editando.nombre:null, datosUpdate.nombre);
    }
    toast('✓ Usuario actualizado');
  }else{
    const nomN=normNombre(form.nombre);
    const{data:dupU}=await db.from('usuarios').select('id,nombre').eq('activo',true);
    if((dupU||[]).some(function(x){return normNombre(x.nombre)===nomN;})){throw new Error('Ya existe un usuario activo llamado '+nomN+'. Como se entra con el nombre, ponle algo que lo distinga (ej. segundo apellido).');}
    // Si ya hay una ficha de pagos activa con ese nombre y sin usuario (p.ej. de un intento anterior
    // que falló), se reutiliza en vez de crear otra (antes chocaba con uq_mensajeros_nombre_activo).
    let fichaLibreId=null;
    if(form.rol==='rider'&&!form.mensajero_id){
      const{data:fichas}=await db.from('mensajeros').select('id,nombre').eq('activo',true);
      const{data:vinc}=await db.from('usuarios').select('mensajero_id').not('mensajero_id','is',null);
      const ocup=new Set((vinc||[]).map(function(x){return String(x.mensajero_id);}));
      const libre=(fichas||[]).find(function(m){return normNombre(m.nombre)===nomN&&!ocup.has(String(m.id));});
      if(libre)fichaLibreId=libre.id;
    }
    let mensajeroIdFinal=form.mensajero_id||fichaLibreId||null;
    if(form.rol==='rider'&&!mensajeroIdFinal){
      const{data:nuevoM,error:errM}=await db.from('mensajeros').insert({nombre:normNombre(form.nombre),activo:true,tarifa:1800,tarifa_retiro:500,ver_ganancias:false}).select().single();
      if(errM)throw errM;
      mensajeroIdFinal=nuevoM.id;
    }else if(form.rol==='rider'&&mensajeroIdFinal){
      // Se vinculó una ficha existente (ej. un mensajero que ya tenía tarifas cargadas
      // pero aún no tenía cuenta) — se renombra para que quede igual al usuario nuevo.
      await sincronizarNombreMensajero(mensajeroIdFinal, null, normNombre(form.nombre));
    }
    if(form.rol==='cliente'){
      await resolverClienteFicha(form.cliente_nombre);
    }
    // Alta de usuario: la Edge Function crea la cuenta REAL en Supabase Auth ademas de
    // la fila en 'usuarios' — antes esto solo insertaba la fila y el usuario nuevo
    // nunca podia loguearse.
    const fichaCreada=(form.rol==='rider'&&!form.mensajero_id&&!fichaLibreId)?mensajeroIdFinal:null;
    const{data:emUs}=await db.from('usuarios').select('email');
    const usados=new Set((emUs||[]).map(function(x){return String(x.email||'').toLowerCase();}));
    const base=slugEmail(form.nombre);let creado=false,ultimoErr='';
    for(let i=0;i<8&&!creado;i++){
      const em=base+(i?String(i+1):'')+'@transpgso.cl';
      if(usados.has(em))continue;
      const{data,error}=await db.functions.invoke('admin-users',{body:{action:'create',nombre:form.nombre,email:em,clave:form.clave,rol:form.rol,mensajero_id:mensajeroIdFinal,cliente_nombre:form.cliente_nombre||null,equipo:form.rol==='jefe_ruta'?(form.equipo||[]):null,vendedor_id:form.rol==='vendedor'?(+form.vendedor_id||null):null}});
      if(!error&&!(data&&data.error)){creado=true;break;}
      ultimoErr=(data&&data.error)||await extraerErrorEdge(error);
      if(!/already|registered|exist|duplic|registrad/i.test(String(ultimoErr)))break;
    }
    if(!creado){
      if(fichaCreada){try{await db.from('mensajeros').update({activo:false}).eq('id',fichaCreada);}catch(_){}}
      throw new Error(ultimoErr||'No se pudo crear el usuario');
    }
    toast('✓ Usuario creado — entra con su nombre ('+nomN+') y su clave');
  }
  setShowForm(false);cargarUsuarios();
}catch(e){toast('⚠ Error: '+e.message);}setGuardando(false);}async function toggleActivo(u){try{await db.from('usuarios').update({activo:!u.activo}).eq('id',u.id);setUsuarios(prev=>prev.map(x=>x.id===u.id?{...x,activo:!u.activo}:x));toast(`Usuario ${!u.activo?'activado':'pausado'}`);}catch(e){toast('⚠ Error: '+e.message);}}async function eliminar(u){if(!window.confirm(`¿Eliminar usuario ${u.nombre}?`))return;try{await db.from('usuarios').delete().eq('id',u.id);setUsuarios(prev=>prev.filter(x=>x.id!==u.id));toast('Usuario eliminado');}catch(e){toast('⚠ Error: '+e.message);}}const ROLES=[{val:'superadmin',label:'Super Admin',color:'#b03030',desc:'Acceso total + eliminar datos'},{val:'admin',label:'Admin',color:'#C8A84B',desc:'Gestión operacional'},{val:'operador',label:'Operador',color:'#2e7d4f',desc:'Sin acceso a finanzas'},{val:'administracion',label:'Administración',color:'#6a4fb3',desc:'Gastos, pagos, cobros y banco'},{val:'rider',label:'Rider',color:'#b07d10',desc:'Solo sus envíos asignados'},{val:'jefe_ruta',label:'Jefe de ruta',color:'#c2571a',desc:'Supervisa a su equipo, solo lectura'},{val:'vendedor',label:'Vendedor',color:'#7a4fc9',desc:'Portal de su tienda en Pgso Market'},{val:'cliente',label:'Cliente',color:'#1a6b8a',desc:'Solo sus envíos y analítica'}];const usuariosFiltrados=usuarios.filter(u=>(filtroRol==='todos'||u.rol===filtroRol)&&(!buscar||u.nombre.toLowerCase().includes(buscar.toLowerCase())||u.email.toLowerCase().includes(buscar.toLowerCase()))).sort((a,b)=>((b.activo?1:0)-(a.activo?1:0))||(a.nombre||'').localeCompare(b.nombre||'','es'));/* 04-11-2026: activos primero, inactivos al final con su separador */const nActivosF=usuariosFiltrados.filter(u=>u.activo).length;
const idsMensajeroVinculados=new Set(usuarios.filter(u=>u.mensajero_id&&(!editando||u.id!==editando.id)).map(u=>u.mensajero_id));
const mensajerosDisponibles=mensajerosDb.filter(m=>!idsMensajeroVinculados.has(m.id));if(!esAdmin)return/*#__PURE__*/React.createElement("div",{style:{textAlign:'center',padding:'60px 20px'}},/*#__PURE__*/React.createElement("div",{style:{fontSize:13,fontWeight:800,letterSpacing:2,color:'var(--gold)',marginBottom:16}},"ACCESO RESTRINGIDO"),/*#__PURE__*/React.createElement("div",{style:{fontFamily:'Bebas Neue',fontSize:24,color:'var(--dark)',letterSpacing:2}},"Acceso Restringido"));return/*#__PURE__*/React.createElement("div",null,/*#__PURE__*/React.createElement("div",{className:"section-head"},/*#__PURE__*/React.createElement("div",{className:"section-title"},"Gesti\xF3n de ",/*#__PURE__*/React.createElement("span",null,"Usuarios")),/*#__PURE__*/React.createElement("button",{className:"btn-add",onClick:abrirNuevo},"+ Nuevo Usuario")),/*#__PURE__*/React.createElement("div",{className:"stats-grid",style:{marginBottom:20}},ROLES.map(r=>/*#__PURE__*/React.createElement("div",{key:r.val,className:"stat-card",onClick:()=>setFiltroRol(prev=>prev===r.val?'todos':r.val),style:{cursor:'pointer',border:filtroRol===r.val?`2px solid ${r.color}`:undefined}},/*#__PURE__*/React.createElement("div",{className:"stat-label"},r.label,"s"),/*#__PURE__*/React.createElement("div",{className:"stat-value",style:{color:r.color,fontSize:32}},usuarios.filter(u=>u.rol===r.val).length),/*#__PURE__*/React.createElement("div",{className:"stat-sub"},r.desc))),/*#__PURE__*/React.createElement("div",{className:"stat-card",onClick:()=>setFiltroRol('todos'),style:{cursor:'pointer',border:filtroRol==='todos'?'2px solid var(--gold)':undefined}},/*#__PURE__*/React.createElement("div",{className:"stat-label"},"Total"),/*#__PURE__*/React.createElement("div",{className:"stat-value"},usuarios.length),/*#__PURE__*/React.createElement("div",{className:"stat-sub"},usuarios.filter(u=>u.activo).length," activos"))),/*#__PURE__*/React.createElement("div",{className:"toolbar",style:{marginBottom:16}},/*#__PURE__*/React.createElement("input",{className:"search-box",placeholder:"Buscar por nombre o email...",value:buscar,onChange:e=>setBuscar(e.target.value)}),/*#__PURE__*/React.createElement("button",{className:"btn-secondary",onClick:cargarUsuarios},"\u21BA Actualizar")),loading?/*#__PURE__*/React.createElement("div",{className:"empty-state"},"Cargando usuarios..."):/*#__PURE__*/React.createElement("div",{className:"table-wrap"},/*#__PURE__*/React.createElement("table",null,/*#__PURE__*/React.createElement("thead",null,/*#__PURE__*/React.createElement("tr",null,/*#__PURE__*/React.createElement("th",null,"#"),/*#__PURE__*/React.createElement("th",null,"Nombre"),/*#__PURE__*/React.createElement("th",null,"Email"),/*#__PURE__*/React.createElement("th",null,"Rol"),/*#__PURE__*/React.createElement("th",null,"Clave"),/*#__PURE__*/React.createElement("th",null,"Estado"),/*#__PURE__*/React.createElement("th",null,"Acciones"))),/*#__PURE__*/React.createElement("tbody",null,usuariosFiltrados.map((u,i)=>{const rol=ROLES.find(r=>r.val===u.rol)||{label:u.rol,color:'#7a7d6a'};const sep=(i===0||i===nActivosF)?React.createElement("tr",{key:"sep_"+i},React.createElement("td",{colSpan:7,style:{background:u.activo?"rgba(46,125,79,0.12)":"rgba(176,0,32,0.08)",color:u.activo?"#2e7d4f":"#b00020",fontFamily:"Bebas Neue",letterSpacing:2,fontSize:15,padding:"10px 16px"}},(u.activo?"Activos (":"Inactivos (")+(u.activo?nActivosF:usuariosFiltrados.length-nActivosF)+")")):null;return[sep,/*#__PURE__*/React.createElement("tr",{key:u.id,style:u.activo?undefined:{opacity:0.75}},/*#__PURE__*/React.createElement("td",{style:{textAlign:'center',fontFamily:'JetBrains Mono',fontSize:11,color:'var(--text-soft)',background:'var(--cream)',fontWeight:700}},i+1),/*#__PURE__*/React.createElement("td",{style:{fontWeight:700}},u.nombre),/*#__PURE__*/React.createElement("td",{style:{fontFamily:'JetBrains Mono',fontSize:11,color:'var(--text-mid)'}},u.email),/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("span",{style:{padding:'3px 10px',borderRadius:20,fontSize:11,fontWeight:700,background:`${rol.color}22`,color:rol.color}},rol.label)),/*#__PURE__*/React.createElement("td",{style:{fontFamily:'JetBrains Mono',fontSize:12,letterSpacing:2}},'••••••'),/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement(Badge,{type:u.activo?'active':'paused'},u.activo?'● Activo':'● Inactivo')),/*#__PURE__*/React.createElement("td",null,/*#__PURE__*/React.createElement("div",{style:{display:'flex',gap:6}},u.rol==='superadmin'&&!esSuperAdmin?/*#__PURE__*/React.createElement("span",{style:{fontSize:10,color:'rgba(176,48,48,0.6)',padding:'4px 8px',border:'1px solid rgba(176,48,48,0.2)',borderRadius:6}},"Solo Super Admin"):[/*#__PURE__*/React.createElement("button",{key:'e',className:"action-btn btn-edit",onClick:()=>abrirEditar(u)},"Editar"),u.rol==='rider'&&/*#__PURE__*/React.createElement("button",{key:'docs',style:{padding:'4px 10px',borderRadius:6,border:'1px solid rgba(200,168,75,0.4)',background:u.mensajero_id?'rgba(200,168,75,0.08)':'rgba(0,0,0,0.03)',color:u.mensajero_id?'var(--gold)':'var(--text-soft)',cursor:u.mensajero_id?'pointer':'not-allowed',fontSize:11,fontWeight:700},title:u.mensajero_id?'':'Vincula una ficha de mensajero (Editar) para poder subir documentos',disabled:!u.mensajero_id,onClick:()=>u.mensajero_id&&setDocsUsuario(u)},"Docs"),esSuperAdmin&&/*#__PURE__*/React.createElement("button",{key:'c',className:"action-btn",style:{background:"rgba(200,168,75,0.15)",color:"var(--gold)",border:"1px solid rgba(200,168,75,0.4)"},onClick:()=>verClave(u)},"Clave"),/*#__PURE__*/React.createElement("button",{key:'a',className:`action-btn ${u.activo?'btn-pause':'btn-edit'}`,onClick:()=>toggleActivo(u)},u.activo?'Pausar':'Activar'),/*#__PURE__*/React.createElement("button",{key:'d',className:"action-btn btn-delete",onClick:()=>eliminar(u)},"\u2715")])))];}),usuariosFiltrados.length===0&&/*#__PURE__*/React.createElement("tr",null,/*#__PURE__*/React.createElement("td",{colSpan:7,className:"empty-state"},"No hay usuarios registrados"))))),verClaveUser&&/*#__PURE__*/React.createElement(Modal,{title:'Restablecer clave de '+verClaveUser.nombre,onClose:()=>setVerClaveUser(null)},/*#__PURE__*/React.createElement('div',{style:{marginBottom:16}},/*#__PURE__*/React.createElement('div',{style:{background:'var(--cream)',border:'1px solid var(--border)',borderRadius:8,padding:'12px 16px',marginBottom:12}},/*#__PURE__*/React.createElement('div',{style:{fontSize:11,color:'var(--text-soft)',textTransform:'uppercase',letterSpacing:1,marginBottom:4}},'Usuario'),/*#__PURE__*/React.createElement('div',{style:{fontWeight:700,fontSize:14}},verClaveUser.nombre),/*#__PURE__*/React.createElement('div',{style:{fontSize:12,color:'var(--text-soft)'}},verClaveUser.email)),/*#__PURE__*/React.createElement('div',{className:'form-group'},/*#__PURE__*/React.createElement('label',{className:'form-label'},'Nueva clave'),/*#__PURE__*/React.createElement('input',{className:'form-input',type:'text',placeholder:'Escribe la nueva clave...',value:nuevaClave,onChange:function(e){setNuevaClave(e.target.value);},style:{fontFamily:'JetBrains Mono',letterSpacing:2,fontSize:14}}))),/*#__PURE__*/React.createElement('div',{className:'modal-actions'},/*#__PURE__*/React.createElement('button',{className:'btn-secondary',onClick:function(){setNuevaClave('123456');},style:{color:'#e67e22',border:'1px solid rgba(230,126,34,0.3)'}},'\u21BA Resetear a 123456'),/*#__PURE__*/React.createElement('button',{className:'btn-secondary',onClick:()=>setVerClaveUser(null)},'Cancelar'),/*#__PURE__*/React.createElement('button',{className:'btn-primary',onClick:guardarNuevaClave},'Guardar clave'))),docsUsuario&&/*#__PURE__*/React.createElement(DocumentosMensajero,{mensajero:{id:docsUsuario.mensajero_id,nombre:docsUsuario.nombre},toast:toast,onClose:()=>setDocsUsuario(null)}),showForm&&/*#__PURE__*/React.createElement(Modal,{title:editando?`Editar: ${editando.nombre}`:'Nuevo Usuario',onClose:()=>setShowForm(false)},/*#__PURE__*/React.createElement("div",{style:{marginBottom:20}},/*#__PURE__*/React.createElement("label",{className:"form-label"},"Rol del Usuario"),/*#__PURE__*/React.createElement("div",{style:{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8}},ROLES.filter(r=>esSuperAdmin||(r.val!=='superadmin'&&r.val!=='administracion')).map(r=>/*#__PURE__*/React.createElement("button",{key:r.val,onClick:()=>setForm(f=>({...f,rol:r.val})),style:{padding:'12px 8px',borderRadius:10,border:`2px solid ${form.rol===r.val?r.color:'var(--border)'}`,background:form.rol===r.val?`${r.color}15`:'#fff',cursor:'pointer',textAlign:'center',transition:'all 0.15s'}},/*#__PURE__*/React.createElement("div",{style:{width:34,height:34,borderRadius:10,marginBottom:6,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:900,fontSize:12,letterSpacing:.5,color:'#fff',background:'linear-gradient(160deg,'+r.color+','+r.color+'aa)',boxShadow:'0 4px 10px '+r.color+'55, inset 0 1px 0 rgba(255,255,255,.35)'}},r.val==='admin'?'AD':r.val==='superadmin'?'SA':r.val==='operador'?'OP':r.val==='administracion'?'AM':r.val==='cliente'?'CL':'RD'),/*#__PURE__*/React.createElement("div",{style:{fontSize:12,fontWeight:700,color:form.rol===r.val?r.color:'var(--text)'}},r.label),/*#__PURE__*/React.createElement("div",{style:{fontSize:10,color:'var(--text-soft)',marginTop:2}},r.desc))))),/*#__PURE__*/React.createElement("div",{className:"form-row"},/*#__PURE__*/React.createElement("div",{className:"form-group"},/*#__PURE__*/React.createElement("label",{className:"form-label"},"Nombre completo"),/*#__PURE__*/React.createElement("div",null,
  /*#__PURE__*/React.createElement("input",{className:"form-input",
    placeholder:"JUAN PEREZ",
    value:form.nombre,
    onChange:e=>{var v=e.target.value.toUpperCase().replace(/,/g,'').replace(/[^A-Z0-9ÁÉÍÓÚÜÑ ]/g,'');setForm(f=>({...f,nombre:v}));}
  }),
  /*#__PURE__*/React.createElement("div",{style:{marginTop:5,fontSize:11,fontWeight:700,
    color:form.nombre.trim().split(' ').filter(Boolean).length===2?'#2e7d4f':'#b03030'}},
    form.nombre.trim()===''?'Escribe NOMBRE APELLIDO en mayúsculas':
    form.nombre.trim().split(' ').filter(Boolean).length===1?'⚠ Falta el apellido':
    form.nombre.trim().split(' ').filter(Boolean).length===2?'✓ Correcto':
    '⚠ Solo 1 nombre y 1 apellido, sin comas'
  )
))),/*#__PURE__*/React.createElement("div",{className:"form-group"},/*#__PURE__*/React.createElement("label",{className:"form-label"},"Usuario para entrar"),/*#__PURE__*/React.createElement("div",{className:"form-input",style:{background:"rgba(200,168,75,0.08)",fontWeight:700}},normNombre(form.nombre||"")||"—"),/*#__PURE__*/React.createElement("div",{style:{fontSize:11,color:"var(--text-soft)",marginTop:4}},"Entra con su nombre y su clave. No necesita correo.")),/*#__PURE__*/React.createElement("div",{className:"form-row"},/*#__PURE__*/React.createElement("div",{className:"form-group"},/*#__PURE__*/React.createElement("label",{className:"form-label"},"Contrase\xF1a"),/*#__PURE__*/React.createElement("input",{className:"form-input",placeholder:editando?"Dejar en blanco para mantener la actual":"M\xEDnimo 6 caracteres",value:form.clave,onChange:e=>setForm(f=>({...f,clave:e.target.value}))})),/*#__PURE__*/React.createElement("div",{className:"form-group"},/*#__PURE__*/React.createElement("label",{className:"form-label"},"Estado"),/*#__PURE__*/React.createElement("select",{className:"form-input",value:form.activo?'true':'false',onChange:e=>setForm(f=>({...f,activo:e.target.value==='true'}))},/*#__PURE__*/React.createElement("option",{value:"true"},"Activo"),/*#__PURE__*/React.createElement("option",{value:"false"},"Pausado")))),form.rol==='cliente'&&/*#__PURE__*/React.createElement("div",{className:"form-group",style:{marginBottom:16}},
  /*#__PURE__*/React.createElement("label",{className:"form-label"},"Nombre del Cliente"),
  /*#__PURE__*/React.createElement("input",{className:"form-input",list:"clientes-datalist",placeholder:"Ej: PBCLIS EXPRESS",value:form.cliente_nombre||'',onChange:e=>setForm(f=>({...f,cliente_nombre:e.target.value.toUpperCase()}))}),
  /*#__PURE__*/React.createElement("datalist",{id:"clientes-datalist"},clientesDb.map(c=>/*#__PURE__*/React.createElement("option",{key:c.id,value:c.nombre}))),
  /*#__PURE__*/React.createElement("div",{style:{fontSize:11,color:'var(--text-soft)',marginTop:4}},"Si el nombre ya existe en Clientes se vincula a esa ficha; si no existe, se crea automáticamente al guardar.")
),
form.rol==='vendedor'&&React.createElement(VendTiendaSel,{valor:form.vendedor_id,onChange:function(v){setForm(Object.assign({},form,{vendedor_id:v}));}}),
form.rol==='jefe_ruta'&&React.createElement("div",{className:"form-group",style:{marginBottom:16}},
  React.createElement("label",{className:"form-label"},"Equipo a cargo ("+((form.equipo||[]).length)+")"),
  React.createElement("div",{style:{display:'flex',flexWrap:'wrap',gap:6,maxHeight:360,overflowY:'auto',padding:8,border:'1px solid var(--border)',borderRadius:10,background:'var(--cream)'}},
    usuarios.filter(u=>u.rol==='rider'&&u.activo).concat((form.equipo||[]).filter(n=>!usuarios.some(u=>u.rol==='rider'&&u.activo&&String(u.nombre||'').toUpperCase().trim()===n)).map(n=>({id:'x'+n,nombre:n}))).sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre),'es')).map(m=>{const nom=String(m.nombre||'').toUpperCase().trim();const on=(form.equipo||[]).indexOf(nom)>=0;
      return React.createElement("button",{key:m.id,type:"button",onClick:()=>setForm(f=>{const eq=(f.equipo||[]).slice();const i=eq.indexOf(nom);if(i>=0)eq.splice(i,1);else eq.push(nom);return {...f,equipo:eq};}),
        style:{padding:'6px 10px',borderRadius:999,border:'1px solid '+(on?'#c2571a':'var(--border)'),background:on?'#c2571a':'#fff',color:on?'#fff':'var(--text)',fontSize:12,fontWeight:700,cursor:'pointer'}},m.nombre);})),
  React.createElement("div",{style:{fontSize:11,color:'var(--text-soft)',marginTop:4}},"Ve en tiempo real las entregas, fotos, incidencias y mapa de estos mensajeros, sin poder modificar nada.")),
form.rol==='rider'&&/*#__PURE__*/React.createElement("div",{className:"form-group",style:{marginBottom:16}},/*#__PURE__*/React.createElement("label",{className:"form-label"},"Ficha de pagos (mensajero)"),/*#__PURE__*/React.createElement("select",{className:"form-input",value:form.mensajero_id||'',onChange:e=>setForm(f=>({...f,mensajero_id:e.target.value}))},/*#__PURE__*/React.createElement("option",{value:""},editando&&editando.mensajero_id?'— Crear una ficha nueva (se deja de usar la actual) —':'— Crear una ficha nueva automáticamente —'),mensajerosDisponibles.map(m=>/*#__PURE__*/React.createElement("option",{key:m.id,value:m.id},m.nombre+(m.activo?'':' (pausado)')))),/*#__PURE__*/React.createElement("div",{style:{fontSize:11,color:'var(--text-soft)',marginTop:4}},"Ahí se configuran sus tarifas por entrega, retiro y comuna. Si dejas esta opción vacía se crea una ficha nueva automáticamente con el mismo nombre.")),form.rol==='rider'&&/*#__PURE__*/React.createElement("div",{className:"info-banner",style:{marginBottom:16}},"El Rider entrará al sistema con su nombre y clave, y ver\xE1 directamente su app m\xF3vil con sus env\xEDos asignados."),/*#__PURE__*/React.createElement("div",{className:"modal-actions"},/*#__PURE__*/React.createElement("button",{className:"btn-secondary",onClick:()=>setShowForm(false)},"Cancelar"),/*#__PURE__*/React.createElement("button",{className:"btn-primary",onClick:guardar,disabled:guardando},guardando?'Guardando...':editando?'Guardar Cambios':'Crear Usuario'))));}
window.GestionUsuarios = GestionUsuarios;
})();
