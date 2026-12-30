// Sistema → Nuevos ingresos (30-12-2026). Se crea un link personal para cada repartidor o administrativo nuevo; la persona
// completa su ficha y sube sus documentos en ingreso.html, y acá se revisa, se aprueba o se le pide corregir.
// Datos personales: la base solo los entrega a Super Admin, Gerencia y puestos con permiso (puede_ver_ingresos()).
(function(){
var A=window.__app||{};var db=A.db,I=window.__INGRESO;var h=React.createElement,useState=React.useState,useEffect=React.useEffect;
var TXT='#f1ecda',SUAVE='rgba(233,228,210,.72)',ORO='#e8c766',VERDE='#36c47f',ROJO='#ff8a7d',AZUL='#8fb1ff',LIN='1px solid rgba(255,255,255,.1)';
var caja={borderRadius:18,background:'linear-gradient(150deg,#363b29 0%,#23271a 55%,#181b12 100%)',border:'1px solid rgba(200,168,75,.35)',color:TXT,padding:'20px 22px'};
var EST={link:['Link sin abrir','#b9b6a4'],en_proceso:['Completando',AZUL],recibida:['Por revisar',ORO],por_corregir:['Corrigiendo','#ffb27a'],aprobada:['Aprobada',VERDE],rechazada:['No sigue',ROJO]};
var TIPO={repartidor:'Repartidor',administrativo:'Administrativo'};
var css='.ig-b{padding:9px 15px;min-height:40px;border-radius:10px;border:1px solid rgba(232,199,102,.45);background:transparent;color:#f1ecda;font:700 13.5px "DM Sans";cursor:pointer;white-space:nowrap}.ig-b:hover{background:rgba(232,199,102,.12)}.ig-b.p{background:#e8c766;color:#1a1d13;border-color:#e8c766}.ig-b.p:hover{background:#f7dd8c}.ig-b:disabled{opacity:.5;cursor:default}'
+'.ig-b:focus-visible,.ig-in:focus-visible{outline:2px solid #f7dd8c;outline-offset:2px}.ig-in{width:100%;min-height:42px;padding:9px 11px;border-radius:10px;border:1px solid rgba(232,199,102,.4);background:#fffdf6;font:500 14px "DM Sans";color:#1a1d13}'
+'.ig-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px 22px}.ig-l{font-size:12.5px;color:rgba(233,228,210,.72);font-weight:600;margin-bottom:4px;display:block}.ig-v{font-size:15px;font-weight:600;overflow-wrap:anywhere}'
+'.ig-f{display:flex;align-items:center;gap:14px;padding:14px 0;border-top:1px solid rgba(255,255,255,.1);flex-wrap:wrap}.ig-n{flex:1 1 220px;min-width:0}.ig-a{display:flex;gap:8px;flex-wrap:wrap}.ig-f>.ig-a{flex:0 0 330px;justify-content:flex-end}@media(max-width:640px){.ig-a,.ig-f>.ig-a{width:100%;flex:1 1 100%}.ig-a .ig-b{flex:1}}';
function tk(){var a=new Uint8Array(30);crypto.getRandomValues(a);return btoa(String.fromCharCode.apply(null,a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');}
function link(x){return 'https://sistema.transpgso.cl/ingreso.html#'+x.token;}
function tel(t){var n=String(t||'').replace(/\D/g,'');return n.length===9?'56'+n:n.length===8?'569'+n:n;}
function tit(s){return String(s||'').toLowerCase().replace(/(^|\s)\S/g,function(m){return m.toUpperCase();});}
function wa(x){var n=tit(String(x.nombre).split(' ')[0]);var t=x.estado==='por_corregir'?'Hola '+n+', revisamos tu ficha de ingreso a TransPgso y hay algo por corregir: '+(x.mensaje||'')+'\n\nEntra con este mismo link:\n'+link(x):x.tipo==='repartidor'?'Hola '+n+', gracias por tu interés en repartir con TransPgso.\n\nEn este link están las condiciones del trabajo y tu ficha de ingreso. Es personal, no lo compartas:\n'+link(x)+'\n\nTen a mano estos documentos, vigentes y legibles:\n'+I.INFO.docs.map(function(t){return '• '+t;}).join('\n')+'\n\nSi repartes en moto u otro vehículo motorizado, también:\n'+I.INFO.docsMotor.map(function(t){return '• '+t;}).join('\n')+'\n\nTiene que estar todo enviado antes de empezar.'
  :'Hola '+n+', bienvenido/a a TransPgso. Completa tu ficha de ingreso y sube tus documentos en este link. Es personal, no lo compartas:\n'+link(x);
  return 'https://wa.me/'+(tel(x.telefono).length>=11?tel(x.telefono):'')+'?text='+encodeURIComponent(t);}
function fh(s){return s?new Date(s).toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):'—';}
function ff(s){return /^\d{4}-\d{2}-\d{2}$/.test(s||'')?s.split('-').reverse().join('-'):s;}
function clp(v){var n=+String(v||'').replace(/[^\d]/g,'');return n?'$'+n.toLocaleString('es-CL'):'';}
function val(c,d){var v=(d||{})[c.k];return !v?'—':c.t==='fecha'?ff(v):c.t==='monto'?clp(v):v;}
function vencido(x){return ['link','en_proceso','por_corregir'].indexOf(x.estado)>=0&&new Date(x.vence_at)<new Date();}
function b(t,on,p,x){return h('button',Object.assign({type:'button',className:'ig-b'+(p?' p':''),onClick:on},x||{}),t);}
function Chip(p){var e=EST[p.x.estado]||[p.x.estado,TXT];var v=vencido(p.x);return h('span',{style:{display:'inline-flex',alignItems:'center',gap:7,fontSize:13.5,fontWeight:700,color:v?ROJO:e[1],whiteSpace:'nowrap'}},h('span',{style:{width:9,height:9,borderRadius:9,background:v?ROJO:e[1]}}),v?'Link vencido':e[0]);}
function campo(c,d,set){var v=d[c.k]||'';return h('div',{key:c.k,style:c.w?{gridColumn:'1/-1'}:null},h('label',{className:'ig-l',htmlFor:'ig_'+c.k},c.l),
  c.t==='sel'?h('select',{id:'ig_'+c.k,className:'ig-in',value:v,onChange:function(e){set(c.k,e.target.value);}},h('option',{value:''},'Elegir'),c.o.map(function(o){return h('option',{key:o},o);}))
  :h('input',{id:'ig_'+c.k,className:'ig-in',type:c.t==='fecha'?'date':'text',inputMode:c.t==='monto'?'numeric':undefined,value:c.t==='monto'?clp(v):v,onChange:function(e){set(c.k,c.t==='monto'?e.target.value.replace(/\D/g,''):e.target.value);}}));}

function Panel(props){
  var toast=props.toast||function(){},yo=props.usuario||'';
  var _r=useState(null),rows=_r[0],setRows=_r[1];var _e=useState(''),err=_e[0],setErr=_e[1];
  var _f=useState('activos'),f=_f[0],setF=_f[1];var _q=useState(''),q=_q[0],setQ=_q[1];
  var _n=useState(null),nuevo=_n[0],setNuevo=_n[1];var _c=useState(null),creado=_c[0],setCreado=_c[1];var _a=useState(null),ab=_a[0],setAb=_a[1];var _o=useState(false),ocup=_o[0],setOcup=_o[1];
  function cargar(){return db.from('ingresos').select('*,ingresos_docs(*)').order('created_at',{ascending:false}).limit(500).then(function(r){if(r.error){setErr(r.error.message);return;}setErr('');setRows(r.data||[]);});}
  useEffect(function(){cargar();return A.intervaloVisible?A.intervaloVisible(cargar,60000,['ingresos'],3000):undefined;},[]);
  function copiar(x){var u=link(x);(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(function(){toast('Link copiado');},function(){window.prompt('Copia el link:',u);});}
  function crear(){var n=(nuevo.nombre||'').trim();if(n.length<2){toast('Escribe el nombre');return;}if(!nuevo.tipo){toast('Elige si es repartidor o administrativo');return;}setOcup(true);
    db.from('ingresos').insert({token:tk(),tipo:nuevo.tipo,nombre:n,telefono:(nuevo.telefono||'').trim()||null,creado_por:yo}).select('*').single().then(function(r){setOcup(false);if(r.error){toast('No se pudo crear: '+r.error.message);return;}setNuevo(null);setCreado(r.data);cargar();});}
  function renovar(x){db.from('ingresos').update({vence_at:new Date(Date.now()+15*864e5).toISOString()}).eq('id',x.id).then(function(r){toast(r.error?'Error: '+r.error.message:'Link activo por 15 días más');cargar();});}
  var act=ab&&(rows||[]).find(function(x){return x.id===ab;});
  if(act)return h('div',null,h('style',null,css),h(Ficha,{key:act.id,x:act,toast:toast,yo:yo,sa:props.esSuperAdmin,copiar:copiar,renovar:renovar,volver:function(){setAb(null);cargar();},cargar:cargar}));
  var L=(rows||[]).filter(function(x){return (f==='todos'||(f==='activos'?['aprobada','rechazada'].indexOf(x.estado)<0:x.estado===f))&&(!q||(x.nombre+' '+(x.telefono||'')+' '+((x.datos||{}).rut||'')).toLowerCase().indexOf(q.toLowerCase())>=0);});
  var rev=(rows||[]).filter(function(x){return x.estado==='recibida';}).length;
  return h('div',{style:caja},h('style',null,css),
    h('div',{style:{display:'flex',justifyContent:'space-between',gap:14,flexWrap:'wrap',alignItems:'center'}},
      h('div',{style:{fontSize:14.5,color:SUAVE,maxWidth:560,lineHeight:1.5}},'Crea un link para cada persona. Ella completa su ficha y sube sus documentos desde el celular, y todo queda guardado aquí.'),
      b('Crear link',function(){setCreado(null);setNuevo({tipo:'repartidor'});},true)),
    nuevo&&h('div',{style:{marginTop:18,paddingTop:18,borderTop:LIN}},h('div',{className:'ig-g'},
      h('div',null,h('label',{className:'ig-l',htmlFor:'ig_t'},'Ingresa como'),h('select',{id:'ig_t',className:'ig-in',value:nuevo.tipo,onChange:function(e){setNuevo(Object.assign({},nuevo,{tipo:e.target.value}));}},h('option',{value:'repartidor'},'Repartidor'),h('option',{value:'administrativo'},'Administrativo'))),
      h('div',null,h('label',{className:'ig-l',htmlFor:'ig_n'},'Nombre'),h('input',{id:'ig_n',className:'ig-in',autoFocus:true,maxLength:120,value:nuevo.nombre||'',onChange:function(e){setNuevo(Object.assign({},nuevo,{nombre:e.target.value}));},onKeyDown:function(e){if(e.key==='Enter')crear();}})),
      h('div',null,h('label',{className:'ig-l',htmlFor:'ig_c'},'WhatsApp'),h('input',{id:'ig_c',className:'ig-in',type:'tel',maxLength:30,placeholder:'9 1234 5678',value:nuevo.telefono||'',onChange:function(e){setNuevo(Object.assign({},nuevo,{telefono:e.target.value}));},onKeyDown:function(e){if(e.key==='Enter')crear();}}))),
      h('div',{className:'ig-a',style:{marginTop:14}},b(ocup?'Creando…':'Crear',crear,true,{disabled:ocup}),b('Cancelar',function(){setNuevo(null);}))),
    creado&&h('div',{style:{marginTop:18,padding:16,borderRadius:12,background:'rgba(54,196,127,.12)',border:'1px solid rgba(54,196,127,.45)'}},h('div',{style:{fontWeight:800,fontSize:15.5}},'Link listo para '+creado.nombre),h('div',{style:{fontSize:13,color:SUAVE,margin:'4px 0 12px',overflowWrap:'anywhere'}},link(creado)+' · dura 15 días'),
      h('div',{className:'ig-a'},h('a',{className:'ig-b p',style:{textDecoration:'none',display:'inline-flex',alignItems:'center',justifyContent:'center'},href:wa(creado),target:'_blank',rel:'noopener'},'Enviar por WhatsApp'),b('Copiar link',function(){copiar(creado);}),b('Cerrar',function(){setCreado(null);}))),
    h('div',{style:{display:'flex',gap:10,flexWrap:'wrap',margin:'20px 0 14px',alignItems:'center'}},
      h('select',{className:'ig-in',style:{width:'auto',minWidth:180},'aria-label':'Filtrar',value:f,onChange:function(e){setF(e.target.value);}},[['activos','En curso'],['recibida','Por revisar'+(rev?' ('+rev+')':'')],['aprobada','Aprobadas'],['rechazada','No siguen'],['todos','Todas']].map(function(o){return h('option',{key:o[0],value:o[0]},o[1]);})),
      h('input',{className:'ig-in',style:{flex:'1 1 200px',width:'auto'},'aria-label':'Buscar',placeholder:'Buscar por nombre, RUT o celular',value:q,onChange:function(e){setQ(e.target.value);}})),
    err?h('div',{style:{padding:'16px 0',color:ROJO}},'No se pudo cargar: '+err):!rows?h('div',{style:{padding:'16px 0',color:SUAVE}},'Cargando…'):!L.length?h('div',{style:{padding:'22px 0',color:SUAVE,borderTop:LIN}},rows.length?'No hay fichas con ese filtro.':'Todavía no hay fichas. Crea el primer link.'):
    L.map(function(x){var D=I.documentos(x.tipo,x.datos).filter(function(o){return o.req;}),ok=D.filter(function(o){return x.ingresos_docs.some(function(d){return d.tipo===o.k&&!d.rechazado;});}).length,abierto=['link','en_proceso','por_corregir'].indexOf(x.estado)>=0;
      return h('div',{key:x.id,className:'ig-f'},h('div',{className:'ig-n'},h('div',{style:{fontWeight:800,fontSize:16}},x.nombre),h('div',{style:{fontSize:13.5,color:SUAVE,marginTop:2}},TIPO[x.tipo]+(x.telefono?' · '+x.telefono:'')+' · creada '+fh(x.created_at).slice(0,10))),
        h('div',{style:{flex:'0 0 170px'}},h(Chip,{x:x}),h('div',{style:{fontSize:13,color:SUAVE,marginTop:2}},x.estado==='link'?'':ok+' de '+D.length+' documentos')),
        h('div',{className:'ig-a'},abierto&&(vencido(x)?b('Reactivar link',function(){renovar(x);}):b('Copiar link',function(){copiar(x);})),
          abierto&&!vencido(x)&&h('a',{className:'ig-b',style:{textDecoration:'none',display:'inline-flex',alignItems:'center',justifyContent:'center'},href:wa(x),target:'_blank',rel:'noopener'},'WhatsApp'),b(x.estado==='recibida'?'Revisar':'Ver ficha',function(){setAb(x.id);},x.estado==='recibida')));}));
}

function Ficha(p){
  var x=p.x,toast=p.toast;var _i=useState(function(){var o=Object.assign({},x.interno);I.INTERNO[x.tipo].forEach(function(c){if(c.def&&!o[c.k])o[c.k]=c.def;});return o;}),int=_i[0],setInt=_i[1];
  var _n=useState(x.nota_interna||''),nota=_n[0],setNota=_n[1];var _s=useState(false),sucio=_s[0],setSucio=_s[1];var _c=useState(false),corr=_c[0],setCorr=_c[1];var _m=useState(''),msg=_m[0],setMsg=_m[1];var _u=useState({}),urls=_u[0],setUrls=_u[1];var _o=useState(false),oc=_o[0],setOc=_o[1];
  var docs=x.ingresos_docs.slice().sort(function(a,b){return a.created_at<b.created_at?-1:1;});var req=I.documentos(x.tipo,x.datos);
  useEffect(function(){if(!docs.length)return;db.storage.from('ingresos').createSignedUrls(docs.map(function(d){return d.path;}),3600).then(function(r){var m={};(r.data||[]).forEach(function(s){if(s.signedUrl)m[s.path]=s.signedUrl;});setUrls(m);});},[docs.map(function(d){return d.id;}).join()]);
  function upd(o,t){setOc(true);return db.from('ingresos').update(o).eq('id',x.id).then(function(r){setOc(false);if(r.error){toast('No se guardó: '+r.error.message);return false;}if(t)toast(t);p.cargar();return true;});}
  function guardar(){return upd({interno:int,nota_interna:nota||null},'Guardado').then(function(ok){if(ok)setSucio(false);return ok;});}
  function estado(e,t){return upd({estado:e,interno:int,nota_interna:nota||null,revisado_por:p.yo,revisado_at:new Date().toISOString()},t).then(function(ok){if(ok)setSucio(false);});}
  function marcar(d){db.from('ingresos_docs').update({rechazado:!d.rechazado}).eq('id',d.id).then(function(r){if(r.error){toast('Error: '+r.error.message);return;}p.cargar();if(!d.rechazado)setCorr(true);});}
  var malos=docs.filter(function(d){return d.rechazado;});
  function nomDoc(d){return (I.DOC[d.tipo]||[d.tipo])[0];}
  function pedir(){var m=msg.trim();if(!m&&malos.length)m='Vuelve a subir: '+malos.map(nomDoc).join(', ')+'.';if(!m){toast('Escribe qué tiene que corregir');return;}
    upd({estado:'por_corregir',mensaje:m,vence_at:new Date(Date.now()+15*864e5).toISOString(),revisado_por:p.yo,revisado_at:new Date().toISOString()},'Ficha abierta para que la corrija. Avísale por WhatsApp').then(function(ok){if(ok)setCorr(false);});}
  function abrir(d,baja){var w=baja?null:window.open('','_blank');var ext=d.path.split('.').pop();db.storage.from('ingresos').createSignedUrl(d.path,600,baja?{download:(nomDoc(d)+' '+x.nombre+'.'+ext).replace(/[^\wáéíóúñÁÉÍÓÚÑ .-]/g,'')}:undefined).then(function(r){if(r.error){w&&w.close();toast('No se pudo abrir: '+r.error.message);return;}if(baja){var a=document.createElement('a');a.href=r.data.signedUrl;document.body.appendChild(a);a.click();a.remove();}else if(w)w.location.href=r.data.signedUrl;});}
  function todos(){docs.forEach(function(d,i){setTimeout(function(){abrir(d,true);},i*900);});toast('Descargando '+docs.length+' archivos');}
  function borrar(){if(!window.confirm('¿Eliminar la ficha de '+x.nombre+' con todos sus documentos? No se puede recuperar.'))return;setOc(true);
    (docs.length?db.storage.from('ingresos').remove(docs.map(function(d){return d.path;})):Promise.resolve({})).then(function(r){if(r.error){setOc(false);toast('No se eliminó: '+r.error.message);return;}return db.from('ingresos').delete().eq('id',x.id).then(function(q){setOc(false);if(q.error){toast('No se eliminó: '+q.error.message);return;}toast('Ficha eliminada');p.volver();});});}
  function pdf(){var w=window.open('','_blank');window.loadScriptOnce('doc-pdf','modules/doc-pdf.js').then(function(){var D=window.__docPDF,n=0;
    var sec=function(t,cs,d){n++;return D.seccionHTML(n,t,D.metaHTML(cs.map(function(c){return [c.lp||c.l,val(c,d),c.w?4:2];})));};
    var cu=I.SEC[x.tipo].map(function(s){return sec(s.t.replace('Tus datos','Datos personales').replace(/^Tus? /,'').replace(/^./,function(m){return m.toUpperCase();}).replace('Cuenta para tus pagos','Cuenta para pagos'),s.c.filter(function(c){return I.visible(c,x.datos);}),x.datos);}).join('')+sec(x.tipo==='repartidor'?'Condiciones del servicio':'Condiciones del contrato',I.INTERNO[x.tipo],int);
    n++;cu+=D.seccionHTML(n,'Documentos',D.metaHTML(req.filter(function(o){return o.req||docs.some(function(d){return d.tipo===o.k;});}).map(function(o){return [o.l,docs.some(function(d){return d.tipo===o.k&&!d.rechazado;})?'Recibido'+(o.k==='antecedentes'&&x.datos.antecedentes_fecha?' · emitido '+ff(x.datos.antecedentes_fecha):''):'Pendiente',2];})));
    D.abrir(w,D.documentoHTML({tipo:'FICHA DE INGRESO',folio:'',fechaDoc:fh(x.recibida_at||x.created_at).slice(0,10),titulo:'Ficha de '+x.tipo,subtitulo:x.nombre,cuerpo:cu,firmas:['Firma '+(x.tipo==='repartidor'?'del repartidor':'del trabajador'),'TransPgso SpA'],nombreArchivo:'Ficha de ingreso '+x.nombre}));}).catch(function(){w&&w.close();toast('No se pudo generar el PDF');});}
  var H=function(t){return h('div',{style:{fontFamily:'Bebas Neue',fontSize:23,letterSpacing:1,color:ORO,margin:'28px 0 12px'}},t);};
  var enviada=['recibida','aprobada','rechazada'].indexOf(x.estado)>=0;
  return h('div',{style:caja},
    h('div',{style:{display:'flex',justifyContent:'space-between',gap:14,flexWrap:'wrap',alignItems:'flex-start'}},
      h('div',{style:{minWidth:0}},b('Volver',function(){if(!sucio||window.confirm('Hay cambios sin guardar. ¿Salir igual?'))p.volver();}),h('div',{style:{fontWeight:800,fontSize:25,marginTop:14,lineHeight:1.2}},x.nombre),h('div',{style:{color:SUAVE,fontSize:14,margin:'4px 0 6px'}},TIPO[x.tipo]+(x.recibida_at?' · enviada '+fh(x.recibida_at):'')+(x.revisado_por?' · revisada por '+tit(x.revisado_por):'')),h(Chip,{x:x})),
      h('div',{className:'ig-a'},b('Ficha en PDF',pdf),docs.length>0&&b('Descargar documentos',todos),!enviada&&(vencido(x)?b('Reactivar link',function(){p.renovar(x);}):b('Copiar link',function(){p.copiar(x);})),!enviada&&!vencido(x)&&h('a',{className:'ig-b',style:{textDecoration:'none',display:'inline-flex',alignItems:'center',justifyContent:'center'},href:wa(x),target:'_blank',rel:'noopener'},'WhatsApp'))),
    x.estado==='por_corregir'&&x.mensaje&&h('div',{style:{marginTop:14,fontSize:14.5}},h('b',null,'Le pediste corregir: '),x.mensaje),
    I.SEC[x.tipo].map(function(s){return h('div',{key:s.t},H(s.t.replace('Tus datos','Datos personales').replace('Tu vehículo','Vehículo').replace('Tu experiencia y horario','Experiencia y horario').replace('Tu previsión','Previsión').replace('Cuenta para tus pagos','Cuenta para pagos')),h('div',{className:'ig-g'},s.c.filter(function(c){return I.visible(c,x.datos);}).map(function(c){var v=val(c,x.datos),venc=/_vence$/.test(c.k)&&x.datos[c.k]&&new Date(x.datos[c.k]+'T23:59:59')<new Date();return h('div',{key:c.k,style:c.t==='area'?{gridColumn:'1/-1'}:null},h('span',{className:'ig-l'},c.lp||c.l),h('div',{className:'ig-v',style:venc?{color:ROJO}:null},v+(venc?' (vencido)':'')));})));}),
    x.datos.comentario&&h('div',{style:{marginTop:16}},h('span',{className:'ig-l'},'Comentario'),h('div',{className:'ig-v'},x.datos.comentario)),
    H('Documentos'),h('div',null,req.map(function(o){var ds=docs.filter(function(d){return d.tipo===o.k;});if(!ds.length)return o.req?h('div',{key:o.k,className:'ig-f'},h('div',{className:'ig-n',style:{fontWeight:700}},o.l),h('span',{style:{color:ROJO,fontWeight:700,fontSize:13.5}},'Falta')):null;
      return ds.map(function(d){var img=/\.(jpg|png|webp)$/.test(d.path);return h('div',{key:d.id,className:'ig-f'},h('button',{type:'button','aria-label':'Abrir '+o.l,onClick:function(){abrir(d);},style:{width:72,height:54,padding:0,borderRadius:8,border:LIN,background:'#fffdf6',overflow:'hidden',cursor:'pointer',font:'800 13px "DM Sans"',color:'#3A3D2E'}},img&&urls[d.path]?h('img',{src:urls[d.path],alt:'',loading:'lazy',style:{width:'100%',height:'100%',objectFit:'cover',display:'block'}}):img?'Foto':'PDF'),
        h('div',{className:'ig-n'},h('div',{style:{fontWeight:700}},o.k==='otro'&&d.nombre?d.nombre:o.l),h('div',{style:{fontSize:13,color:d.rechazado?ROJO:SUAVE}},d.rechazado?'No sirve, tiene que subirlo de nuevo':(o.k==='antecedentes'&&x.datos.antecedentes_fecha?'Emitido el '+ff(x.datos.antecedentes_fecha)+' · subido ':'')+fh(d.created_at))),
        h('div',{className:'ig-a'},b('Abrir',function(){abrir(d);}),b('Descargar',function(){abrir(d,true);}),x.estado!=='aprobada'&&b(d.rechazado?'Sí sirve':'No sirve',function(){marcar(d);})));});})),
    H(x.tipo==='repartidor'?'Condiciones del servicio':'Condiciones del contrato'),h('div',{style:{fontSize:13.5,color:SUAVE,margin:'-6px 0 12px'}},'Esto lo completan ustedes. La persona no lo ve en su link.'),
    h('div',{className:'ig-g'},I.INTERNO[x.tipo].map(function(c){return campo(c,int,function(k,v){setSucio(true);setInt(function(o){var n=Object.assign({},o);n[k]=v;return n;});});})),
    h('div',{style:{marginTop:14}},h('label',{className:'ig-l',htmlFor:'ig_nota'},'Observaciones internas'),h('textarea',{id:'ig_nota',className:'ig-in',rows:2,maxLength:2000,value:nota,onChange:function(e){setSucio(true);setNota(e.target.value);}})),
    h('div',{style:{marginTop:12}},b('Guardar cambios',guardar,sucio,{disabled:oc||!sucio})),
    corr&&h('div',{style:{marginTop:22,paddingTop:18,borderTop:LIN}},h('label',{className:'ig-l',htmlFor:'ig_msg'},'¿Qué tiene que corregir?'),h('textarea',{id:'ig_msg',className:'ig-in',rows:3,maxLength:500,placeholder:malos.length?'Vuelve a subir: '+malos.map(nomDoc).join(', ')+'.':'Ej: la foto del carnet salió borrosa',value:msg,onChange:function(e){setMsg(e.target.value);}}),h('div',{className:'ig-a',style:{marginTop:10}},b('Devolver para corregir',pedir,true,{disabled:oc}),b('Cancelar',function(){setCorr(false);}))),
    h('div',{style:{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap',marginTop:26,paddingTop:18,borderTop:LIN}},
      h('div',{className:'ig-a'},x.estado==='recibida'&&b('Aprobar',function(){if(malos.length){toast('Hay documentos marcados como que no sirven');return;}estado('aprobada','Ficha aprobada');},!corr,{disabled:oc}),enviada&&!corr&&b('Pedir corrección',function(){setCorr(true);}),x.estado!=='aprobada'&&x.estado!=='rechazada'&&b('No sigue en el proceso',function(){if(window.confirm('¿Cerrar la ficha de '+x.nombre+'? Su link dejará de funcionar.'))estado('rechazada','Ficha cerrada');},false,{disabled:oc}),x.estado==='rechazada'&&b('Volver a revisar',function(){estado('recibida','Ficha reabierta');},false,{disabled:oc})),
      p.sa&&b('Eliminar ficha',borrar,false,{disabled:oc,style:{color:ROJO,borderColor:'rgba(255,138,125,.5)'}})));
}
window.Ingresos=Panel;
})();
