// Administración → Instructivos (19-12-2026): pasos de trámites que se hacen cada cierto tiempo
// (pago mensual de impuestos F29, etc.) para no perderlos. Tabla instructivos; solo finanzas.
(function(){
var A=window.__app||{};var db=A.db;var h=React.createElement,useState=React.useState,useEffect=React.useEffect;
var ORO='#e8c766',TXT='#f1ecda',SUAVE='rgba(233,228,210,.65)';
var caja={borderRadius:20,background:'radial-gradient(120% 160% at 15% 0%,#3a3f2b 0%,#23271a 50%,#15180f 100%)',border:'1px solid rgba(200,168,75,.35)',boxShadow:'0 18px 38px rgba(20,22,15,.25), inset 0 1px 0 rgba(255,255,255,.07)',color:TXT,padding:'20px 22px'};
var css='.ins-btn{transition:filter .12s;cursor:pointer;border-radius:10px;padding:7px 14px;font-size:12.5px;font-weight:700;border:1px solid rgba(232,199,102,.5);background:transparent;color:#e8c766}.ins-btn:hover{filter:brightness(1.15)}'+
 '.ins-btn.pri{background:linear-gradient(180deg,#e8c766,#c8a84b);color:#1a1d13;border-color:#c8a84b}.ins-btn.del{color:#ff8a8a;border-color:rgba(255,90,90,.45)}'+
 '.ins-in{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1px solid rgba(232,199,102,.4);background:rgba(255,255,255,.95);font-size:13px;color:#1a1d13;outline:none;font-family:inherit}';
function quien(){try{return (A.perfil&&A.perfil.nombre)||'';}catch(e){return '';}}
function fechaTxt(s){try{return new Date(s).toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});}catch(e){return '';}}

function Editor(p){
  var it=p.item;
  var _t=useState(it.titulo||''),titulo=_t[0],setTitulo=_t[1];
  var _c=useState(it.categoria||''),cat=_c[0],setCat=_c[1];
  var _p=useState((it.pasos||[]).join('\n')),pasos=_p[0],setPasos=_p[1];
  var _n=useState(it.notas||''),notas=_n[0],setNotas=_n[1];
  var _g=useState(false),guardando=_g[0],setGuardando=_g[1];
  function guardar(){
    if(!titulo.trim()){p.toast&&p.toast('Falta el título');return;}
    var lista=pasos.split('\n').map(function(x){return x.trim();}).filter(Boolean);
    var fila={titulo:titulo.trim(),categoria:cat.trim()||'General',pasos:lista,notas:notas,actualizado_por:quien(),updated_at:new Date().toISOString()};
    setGuardando(true);
    var q=it.id?db.from('instructivos').update(fila).eq('id',it.id):db.from('instructivos').insert(fila);
    q.then(function(r){setGuardando(false);if(r.error){p.toast&&p.toast('No se pudo guardar: '+r.error.message);return;}p.toast&&p.toast('Instructivo guardado');p.listo();});
  }
  return h('div',{style:{display:'grid',gap:10}},
    h('div',{style:{display:'grid',gridTemplateColumns:'minmax(0,2fr) minmax(0,1fr)',gap:10}},
      h('div',null,h('div',{style:{fontSize:11,color:SUAVE,marginBottom:4}},'Título'),h('input',{className:'ins-in',value:titulo,onChange:function(e){setTitulo(e.target.value);}})),
      h('div',null,h('div',{style:{fontSize:11,color:SUAVE,marginBottom:4}},'Categoría'),h('input',{className:'ins-in',value:cat,placeholder:'Impuestos, Bancos, Previred…',onChange:function(e){setCat(e.target.value);}}))),
    h('div',null,h('div',{style:{fontSize:11,color:SUAVE,marginBottom:4}},'Pasos (uno por línea)'),
      h('textarea',{className:'ins-in',rows:Math.max(6,pasos.split('\n').length+1),value:pasos,onChange:function(e){setPasos(e.target.value);}})),
    h('div',null,h('div',{style:{fontSize:11,color:SUAVE,marginBottom:4}},'Notas (opcional: fechas límite, datos a tener a mano)'),
      h('textarea',{className:'ins-in',rows:3,value:notas,onChange:function(e){setNotas(e.target.value);}})),
    h('div',{style:{display:'flex',gap:8,justifyContent:'flex-end'}},
      h('button',{className:'ins-btn',onClick:p.cancelar},'Cancelar'),
      h('button',{className:'ins-btn pri',disabled:guardando,onClick:guardar},guardando?'Guardando…':'Guardar')));
}

function Instructivos(props){
  var _l=useState(null),lista=_l[0],setLista=_l[1];
  var _e=useState(null),editando=_e[0],setEditando=_e[1];
  var _a=useState({}),abiertos=_a[0],setAbiertos=_a[1];
  var _b=useState(null),borrar=_b[0],setBorrar=_b[1];
  function cargar(){db.from('instructivos').select('*').order('orden').order('titulo').then(function(r){if(r.error){props.toast&&props.toast('No se pudo cargar: '+r.error.message);setLista([]);return;}setLista(r.data||[]);var o={};(r.data||[]).forEach(function(x){o[x.id]=true;});setAbiertos(function(prev){return Object.keys(prev).length?prev:o;});});}
  useEffect(cargar,[]);
  function eliminar(it){db.from('instructivos').delete().eq('id',it.id).then(function(r){setBorrar(null);if(r.error){props.toast&&props.toast('No se pudo eliminar: '+r.error.message);return;}props.toast&&props.toast('Instructivo eliminado');cargar();});}
  function copiar(it){var t=it.titulo+'\n'+(it.pasos||[]).map(function(x,i){return (i+1)+'. '+x;}).join('\n')+(it.notas?'\n\n'+it.notas:'');
    try{navigator.clipboard.writeText(t).then(function(){props.toast&&props.toast('Pasos copiados');},function(){props.toast&&props.toast('No se pudo copiar');});}catch(e){props.toast&&props.toast('No se pudo copiar');}}
  var grupos={};(lista||[]).forEach(function(x){var c=x.categoria||'General';(grupos[c]=grupos[c]||[]).push(x);});
  return h('div',{style:{maxWidth:900,margin:'0 auto',display:'grid',gap:16}},
    h('style',null,css),
    h('div',{style:Object.assign({},caja,{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'})},
      h('div',null,
        h('div',{style:{fontFamily:'Bebas Neue,sans-serif',fontSize:28,letterSpacing:2,color:ORO,lineHeight:1}},'Instructivos'),
        h('div',{style:{fontSize:12.5,color:SUAVE,marginTop:4}},'Pasos de los trámites que se repiten cada mes, guardados para no perderlos.')),
      !editando&&h('button',{className:'ins-btn pri',onClick:function(){setEditando({});}},'Nuevo instructivo')),
    editando&&h('div',{style:caja},
      h('div',{style:{fontSize:13,fontWeight:800,color:ORO,marginBottom:12,letterSpacing:1}},editando.id?'EDITAR INSTRUCTIVO':'NUEVO INSTRUCTIVO'),
      h(Editor,{item:editando,toast:props.toast,cancelar:function(){setEditando(null);},listo:function(){setEditando(null);cargar();}})),
    lista===null?h('div',{className:'empty-state'},'Cargando…'):
    !lista.length?h('div',{className:'empty-state'},'Todavía no hay instructivos.'):
    Object.keys(grupos).sort().map(function(cat){return h('div',{key:cat,style:{display:'grid',gap:12}},
      h('div',{style:{fontSize:11,fontWeight:800,letterSpacing:1.6,color:'#7a7d6a',textTransform:'uppercase',marginLeft:4}},cat),
      grupos[cat].map(function(it){var ab=!!abiertos[it.id];return h('div',{key:it.id,style:caja},
        h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,cursor:'pointer'},onClick:function(){setAbiertos(function(o){var n=Object.assign({},o);n[it.id]=!ab;return n;});}},
          h('div',null,
            h('div',{style:{fontSize:17,fontWeight:800,color:TXT}},it.titulo),
            h('div',{style:{fontSize:11,color:SUAVE,marginTop:3}},(it.pasos||[]).length+' pasos'+(it.updated_at?' · actualizado '+fechaTxt(it.updated_at)+(it.actualizado_por?' por '+it.actualizado_por:''):''))),
          h('div',{style:{fontSize:12,color:ORO,fontWeight:700}},ab?'Ocultar':'Ver')),
        ab&&h('div',{style:{marginTop:14}},
          h('ol',{style:{margin:0,padding:0,listStyle:'none',display:'grid',gap:8}},
            (it.pasos||[]).map(function(paso,i){return h('li',{key:i,style:{display:'flex',gap:12,alignItems:'flex-start',padding:'10px 12px',borderRadius:12,background:'rgba(255,255,255,.04)',border:'1px solid rgba(255,255,255,.06)'}},
              h('span',{style:{flexShrink:0,width:26,height:26,borderRadius:'50%',background:'linear-gradient(180deg,#e8c766,#c8a84b)',color:'#1a1d13',fontWeight:900,fontSize:13,display:'flex',alignItems:'center',justifyContent:'center'}},i+1),
              h('span',{style:{fontSize:14,lineHeight:1.45,paddingTop:3}},paso));})),
          it.notas&&h('div',{style:{marginTop:12,padding:'10px 12px',borderRadius:12,background:'rgba(232,199,102,.08)',border:'1px dashed rgba(232,199,102,.35)',fontSize:13,lineHeight:1.5,whiteSpace:'pre-wrap'}},it.notas),
          h('div',{style:{display:'flex',gap:8,justifyContent:'flex-end',marginTop:14,flexWrap:'wrap'}},
            borrar===it.id?[
              h('span',{key:'q',style:{fontSize:12.5,color:'#ff8a8a',alignSelf:'center'}},'¿Eliminar este instructivo?'),
              h('button',{key:'n',className:'ins-btn',onClick:function(){setBorrar(null);}},'No'),
              h('button',{key:'s',className:'ins-btn del',onClick:function(){eliminar(it);}},'Sí, eliminar')]:[
              h('button',{key:'c',className:'ins-btn',onClick:function(){copiar(it);}},'Copiar pasos'),
              h('button',{key:'e',className:'ins-btn',onClick:function(){setEditando(it);window.scrollTo({top:0,behavior:'smooth'});}},'Editar'),
              h('button',{key:'d',className:'ins-btn del',onClick:function(){setBorrar(it.id);}},'Eliminar')])));}));}));
}
window.Instructivos=Instructivos;
})();
