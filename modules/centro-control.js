// Administración → Centro de control (20-12-2026): informes que prepara el asistente en horarios fijos
// (mañana, dinero, app de mensajeros, clientes, ideas para redes). Solo informa: no ejecuta acciones.
// Tabla informes_asistente; visible para finanzas (Luis, Gerencia, Yohana).
(function(){
var A=window.__app||{};var db=A.db;var h=React.createElement,useState=React.useState,useEffect=React.useEffect;
var ORO='#e8c766',TXT='#f1ecda',SUAVE='rgba(240,235,218,.78)';
var TIPOS=[['todos','Todos'],['manana','Informe de la mañana'],['dinero','Vigilante del dinero'],['app','App de mensajeros'],['clientes','Clientes'],['redes','Ideas para redes']];
var NIV={ok:['Todo en orden','#5fcf92','rgba(95,207,146,.14)'],atencion:['Revisar','#f7dd8c','rgba(247,221,140,.14)'],alerta:['Alerta','#ff7a7a','rgba(255,90,90,.16)']};
var caja={borderRadius:20,background:'radial-gradient(120% 160% at 15% 0%,#3a3f2b 0%,#23271a 50%,#15180f 100%)',border:'1px solid rgba(200,168,75,.35)',boxShadow:'0 18px 38px rgba(20,22,15,.25), inset 0 1px 0 rgba(255,255,255,.07)',color:TXT,padding:'18px 20px'};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
// markdown mínimo: ## títulos, - viñetas, **negrita**, tablas | a | b |
function md(t){var L=String(t||'').split('\n'),o=[],enL=false,tabla=[];
  function inl(x){return esc(x).replace(/\*\*(.+?)\*\*/g,'<b style="color:#fff">$1</b>');}
  function cerrarL(){if(enL){o.push('</ul>');enL=false;}}
  function cerrarT(){if(!tabla.length)return;var f=tabla.filter(function(r){return !/^\|?\s*:?-{2,}/.test(r);});
    o.push('<div style="overflow-x:auto;margin:8px 0"><table style="border-collapse:collapse;width:100%;font-size:12.5px">'+f.map(function(r,i){var c=r.replace(/^\||\|$/g,'').split('|');return '<tr>'+c.map(function(x){return (i?'<td':'<th')+' style="padding:6px 9px;border-bottom:1px solid rgba(255,255,255,.08);text-align:left;'+(i?'':'color:#e8c766;font-size:11px;text-transform:uppercase;letter-spacing:.8px')+'">'+inl(x.trim())+(i?'</td>':'</th>');}).join('')+'</tr>';}).join('')+'</table></div>');tabla=[];}
  L.forEach(function(l){var s=l.trim();
    if(/^\|/.test(s)){cerrarL();tabla.push(s);return;}cerrarT();
    if(/^#{1,3}\s/.test(s)){cerrarL();o.push('<div style="font-family:Bebas Neue,sans-serif;font-size:19px;letter-spacing:1px;color:#e8c766;margin:14px 0 6px">'+inl(s.replace(/^#+\s/,''))+'</div>');return;}
    if(/^[-*]\s/.test(s)){if(!enL){o.push('<ul style="margin:4px 0 4px 18px;padding:0;display:grid;gap:4px">');enL=true;}o.push('<li style="line-height:1.45">'+inl(s.slice(2))+'</li>');return;}
    cerrarL();if(s)o.push('<p style="margin:6px 0;line-height:1.5">'+inl(s)+'</p>');});
  cerrarL();cerrarT();return o.join('');}
function fecha(s){try{return new Date(s).toLocaleString('es-CL',{timeZone:'America/Santiago',weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}catch(e){return '';}}

function CentroControl(props){
  var _t=useState('todos'),tipo=_t[0],setTipo=_t[1];
  var _l=useState(null),lista=_l[0],setLista=_l[1];
  var _a=useState(null),abierto=_a[0],setAbierto=_a[1];
  function cargar(){var q=db.from('informes_asistente').select('*').order('created_at',{ascending:false}).limit(60);if(tipo!=='todos')q=q.eq('tipo',tipo);
    q.then(function(r){if(r.error){props.toast&&props.toast('No se pudo cargar: '+r.error.message);setLista([]);return;}setLista(r.data||[]);if(r.data&&r.data[0]&&abierto==null)setAbierto(r.data[0].id);});}
  useEffect(cargar,[tipo]);
  function marcarLeido(x){if(x.leido)return;db.from('informes_asistente').update({leido:true}).eq('id',x.id).then(function(){setLista(function(L){return (L||[]).map(function(y){return y.id===x.id?Object.assign({},y,{leido:true}):y;});});});}
  var sinLeer=(lista||[]).filter(function(x){return !x.leido;}).length;
  return h('div',{style:{maxWidth:1000,margin:'0 auto',display:'grid',gap:14}},
    h('div',{style:caja},
      h('div',{style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}},
        h('div',null,h('div',{style:{fontFamily:'Bebas Neue,sans-serif',fontSize:30,letterSpacing:2,color:ORO,lineHeight:1}},'Centro de control'),
          h('div',{style:{fontSize:13,color:SUAVE,marginTop:4}},'Informes que se preparan solos en horarios fijos. Solo informan: ninguna acción se ejecuta sin ti.')),
        h('div',{style:{marginLeft:'auto',fontSize:13,fontWeight:900,color:sinLeer?'#f7dd8c':'#5fcf92'}},sinLeer?sinLeer+' sin leer':'Todo leído'),
        h('button',{onClick:cargar,style:{padding:'7px 12px',borderRadius:10,border:'1px solid rgba(232,199,102,.5)',background:'transparent',color:ORO,fontWeight:800,cursor:'pointer',fontFamily:'inherit'}},'Actualizar')),
      h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:14}},TIPOS.map(function(x){var on=tipo===x[0];return h('button',{key:x[0],onClick:function(){setAbierto(null);setTipo(x[0]);},style:{padding:'8px 13px',borderRadius:10,fontSize:12.5,fontWeight:800,cursor:'pointer',fontFamily:'inherit',border:'1px solid '+(on?'#c9a443':'rgba(232,199,102,.35)'),background:on?'linear-gradient(180deg,#f7dd8c,#c9a443)':'rgba(255,255,255,.05)',color:on?'#1a1d13':TXT}},x[1]);}))),
    lista===null?h('div',{className:'empty-state'},'Cargando…'):
    !lista.length?h('div',{style:Object.assign({},caja,{textAlign:'center',color:SUAVE,fontWeight:700})},'Todavía no hay informes. El primero llega en su próximo horario.'):
    lista.map(function(x){var n=NIV[x.nivel]||NIV.ok;var ab=abierto===x.id;var tn=(TIPOS.filter(function(t){return t[0]===x.tipo;})[0]||[0,x.tipo])[1];
      return h('div',{key:x.id,style:Object.assign({},caja,{padding:'14px 18px',borderLeft:'5px solid '+n[1]})},
        h('div',{onClick:function(){setAbierto(ab?null:x.id);marcarLeido(x);},style:{display:'flex',alignItems:'center',gap:10,cursor:'pointer',flexWrap:'wrap'}},
          !x.leido&&h('span',{style:{width:9,height:9,borderRadius:'50%',background:'#f7dd8c',flexShrink:0}}),
          h('div',{style:{flex:1,minWidth:200}},
            h('div',{style:{fontSize:11,fontWeight:900,letterSpacing:1.2,textTransform:'uppercase',color:ORO}},tn+' · '+fecha(x.created_at)),
            h('div',{style:{fontSize:16.5,fontWeight:800,color:'#fff',marginTop:3}},x.titulo),
            x.resumen&&h('div',{style:{fontSize:13,color:SUAVE,marginTop:3,lineHeight:1.4}},x.resumen)),
          h('span',{style:{fontSize:11.5,fontWeight:900,padding:'4px 10px',borderRadius:999,color:n[1],background:n[2],border:'1px solid '+n[1]}},n[0]),
          h('span',{style:{fontSize:12,color:ORO,fontWeight:800}},ab?'Ocultar':'Ver')),
        ab&&h('div',{style:{marginTop:12,paddingTop:12,borderTop:'1px solid rgba(255,255,255,.08)',fontSize:13.5},dangerouslySetInnerHTML:{__html:md(x.contenido)}}));}));
}
window.CentroControl=CentroControl;
})();
