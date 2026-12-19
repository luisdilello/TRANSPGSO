// Administración → Calculadora de IVA (19-12-2026): todas las formas de calcular IVA que se usan al facturar
// en el SII (desde total, desde neto, desde IVA, precio unitario para la factura, varios montos,
// boleta de honorarios y IVA a pagar del mes). Redondeo como el SII: al peso, mitad hacia arriba.
(function(){
var h=React.createElement,useState=React.useState;
var ORO='#e8c766',TXT='#f1ecda',SUAVE='rgba(233,228,210,.65)',VERDE='#5fcf92',ROJO='#ff7a7a';
var caja={borderRadius:20,background:'radial-gradient(120% 160% at 15% 0%,#3a3f2b 0%,#23271a 50%,#15180f 100%)',border:'1px solid rgba(200,168,75,.35)',boxShadow:'0 18px 38px rgba(20,22,15,.25), inset 0 1px 0 rgba(255,255,255,.07)',color:TXT,padding:'20px 22px'};
var css='.civ-in{width:100%;box-sizing:border-box;padding:11px 13px;border-radius:12px;border:1px solid rgba(232,199,102,.45);background:rgba(255,255,255,.96);font-size:20px;font-weight:700;color:#1a1d13;outline:none;font-family:JetBrains Mono,monospace}'+
 '.civ-tab{cursor:pointer;border-radius:10px;padding:8px 13px;font-size:12.5px;font-weight:800;border:1px solid rgba(232,199,102,.35);background:rgba(255,255,255,.05);color:#f1ecda;font-family:inherit}'+
 '.civ-tab.on{background:linear-gradient(180deg,#f7dd8c,#c9a443);color:#1a1d13;border-color:#c9a443}'+
 '.civ-cp{cursor:pointer;border-radius:8px;padding:4px 10px;font-size:11.5px;font-weight:800;border:1px solid rgba(232,199,102,.5);background:transparent;color:#e8c766;font-family:inherit}.civ-cp:hover{background:rgba(232,199,102,.12)}';
var IVA=0.19;
function rnd(x){return Math.floor(x+0.5+1e-9);}
function num(s){var t=String(s==null?'':s).trim();if(!t)return 0;
  // acepta 6.580.779 · 6580779 · 2100,84 · 2.100,84
  if(/,/.test(t)){t=t.replace(/\./g,'').replace(',','.');}else if(/^\d{1,3}(\.\d{3})+$/.test(t)){t=t.replace(/\./g,'');}
  t=t.replace(/[^0-9.\-]/g,'');var n=parseFloat(t);return isFinite(n)?n:0;}
function clp(n){return '$'+Math.round(n).toLocaleString('es-CL');}
function dec(n,d){return n.toLocaleString('es-CL',{minimumFractionDigits:d,maximumFractionDigits:d});}
function netoDesdeTotal(T){var n0=rnd(T/(1+IVA));for(var k=0;k<=3;k++){var c=[n0+k,n0-k];for(var j=0;j<2;j++){var n=c[j];if(n>=0&&n+rnd(n*IVA)===T)return {neto:n,iva:rnd(n*IVA),exacto:true};}}
  return {neto:n0,iva:rnd(n0*IVA),exacto:false};}

function copiar(v,toast){var t=String(Math.round(v));try{navigator.clipboard.writeText(t).then(function(){toast&&toast('Copiado: '+t);},function(){toast&&toast('No se pudo copiar');});}catch(e){toast&&toast('No se pudo copiar');}}
function copiarTxt(t,toast){try{navigator.clipboard.writeText(t).then(function(){toast&&toast('Copiado: '+t);},function(){toast&&toast('No se pudo copiar');});}catch(e){toast&&toast('No se pudo copiar');}}

function Campo(p){return h('div',null,h('div',{style:{fontSize:11,fontWeight:800,letterSpacing:1.2,color:ORO,textTransform:'uppercase',marginBottom:6}},p.l),
  h('input',{className:'civ-in',inputMode:'decimal',value:p.v,placeholder:p.ph||'0',onChange:function(e){p.set(e.target.value);}}),
  p.ayuda?h('div',{style:{fontSize:11.5,color:SUAVE,marginTop:5}},p.ayuda):null);}
function Fila(p){return h('div',{style:{display:'flex',alignItems:'center',gap:10,padding:'11px 14px',borderRadius:12,background:p.fuerte?'rgba(232,199,102,.12)':'rgba(255,255,255,.04)',border:'1px solid '+(p.fuerte?'rgba(232,199,102,.45)':'rgba(255,255,255,.07)')}},
  h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontSize:13,fontWeight:700,color:p.fuerte?ORO:TXT}},p.l),p.sub?h('div',{style:{fontSize:11,color:SUAVE,marginTop:2}},p.sub):null),
  h('div',{style:{fontFamily:'JetBrains Mono,monospace',fontSize:p.fuerte?22:18,fontWeight:800,color:p.color||TXT,whiteSpace:'nowrap'}},p.txt!=null?p.txt:clp(p.v)),
  h('button',{className:'civ-cp',onClick:function(){if(p.copia!=null)copiarTxt(p.copia,p.toast);else copiar(p.v,p.toast);}},'Copiar'));}
function Aviso(p){return h('div',{style:{padding:'10px 13px',borderRadius:12,fontSize:12.5,lineHeight:1.45,background:p.mal?'rgba(255,90,90,.12)':'rgba(95,207,146,.10)',border:'1px solid '+(p.mal?'rgba(255,90,90,.4)':'rgba(95,207,146,.35)'),color:p.mal?'#ffb3b3':'#bfeccf'}},p.children);}
var col={display:'grid',gap:8};
var dos={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))',gap:18,alignItems:'start'};

function DesdeTotal(p){var _v=useState(''),v=_v[0],set=_v[1];var T=Math.round(num(v));var r=T>0?netoDesdeTotal(T):null;
  return h('div',{style:dos},h('div',{style:col},h(Campo,{l:'Total con IVA',v:v,set:set,ph:'6.580.779',ayuda:'El monto final que quieres que diga la factura.'})),
    r&&h('div',{style:col},h(Fila,{l:'Neto (va en "Precio" del SII)',v:r.neto,fuerte:true,toast:p.toast}),h(Fila,{l:'IVA 19%',v:r.iva,toast:p.toast}),h(Fila,{l:'Total factura',v:r.neto+r.iva,toast:p.toast,color:r.exacto?VERDE:ROJO}),
      r.exacto?h(Aviso,null,'Cuadra exacto: el SII va a calcular el mismo total.'):h(Aviso,{mal:true},'Este total no se puede lograr exacto con un neto en pesos enteros (el SII redondea el IVA). Con este neto la factura queda en '+clp(r.neto+r.iva)+'. Usa la pestaña "Precio unitario" con decimales si necesitas el total exacto.')));}

function DesdeNeto(p){var _v=useState(''),v=_v[0],set=_v[1];var N=num(v);var Nr=rnd(N);var iva=rnd(Nr*IVA);
  return h('div',{style:dos},h('div',{style:col},h(Campo,{l:'Monto neto',v:v,set:set,ph:'5.530.907',ayuda:'Sin IVA (lo que va en Precio × Cantidad).'})),
    N>0&&h('div',{style:col},h(Fila,{l:'Neto',v:Nr,toast:p.toast}),h(Fila,{l:'IVA 19%',v:iva,toast:p.toast}),h(Fila,{l:'Total con IVA',v:Nr+iva,fuerte:true,toast:p.toast})));}

function DesdeIva(p){var _v=useState(''),v=_v[0],set=_v[1];var I=Math.round(num(v));var N=rnd(I/IVA);
  return h('div',{style:dos},h('div',{style:col},h(Campo,{l:'Monto del IVA',v:v,set:set,ph:'1.050.872',ayuda:'Cuando solo conoces el IVA (por ejemplo, de una factura de compra).'})),
    I>0&&h('div',{style:col},h(Fila,{l:'Neto aproximado',v:N,toast:p.toast,sub:'Puede variar en $1 por el redondeo del IVA'}),h(Fila,{l:'IVA',v:I,toast:p.toast}),h(Fila,{l:'Total con IVA',v:N+I,fuerte:true,toast:p.toast})));}

function PrecioUnitario(p){
  var _t=useState(''),v=_t[0],set=_t[1];var _q=useState(''),q=_q[0],setQ=_q[1];var _m=useState('total'),modo=_m[0],setModo=_m[1];
  var X=num(v),Q=num(q);var res=null;
  if(X>0&&Q>0){var N=modo==='total'?netoDesdeTotal(Math.round(X)).neto:Math.round(X);
    var base=N/Q;var mejor=null;
    [2,4].forEach(function(d){if(mejor&&mejor.ok)return;var f=Math.pow(10,d);var p0=Math.round(base*f)/f;
      for(var k=0;k<=30;k++){var cs=[p0+k/f,p0-k/f];for(var j=0;j<2;j++){var pr=Math.round(cs[j]*f)/f;if(pr<=0)continue;var sub=rnd(Q*pr);if(sub===N){mejor={precio:pr,dec:d,sub:sub,ok:true};break;}}if(mejor&&mejor.ok)break;}
      if(!mejor)mejor={precio:p0,dec:d,sub:rnd(Q*p0),ok:false};});
    var ivaR=rnd(mejor.sub*IVA);res={N:N,precio:mejor.precio,dec:mejor.dec,sub:mejor.sub,iva:ivaR,total:mejor.sub+ivaR,ok:mejor.ok};}
  return h('div',{style:dos},h('div',{style:col},
      h('div',{style:{display:'flex',gap:6}},h('button',{className:'civ-tab'+(modo==='total'?' on':''),onClick:function(){setModo('total');}},'Tengo el total con IVA'),h('button',{className:'civ-tab'+(modo==='neto'?' on':''),onClick:function(){setModo('neto');}},'Tengo el neto')),
      h(Campo,{l:modo==='total'?'Total con IVA':'Neto total',v:v,set:set,ph:modo==='total'?'724.499':'608.823'}),
      h(Campo,{l:'Cantidad',v:q,set:setQ,ph:'261',ayuda:'Número de envíos o unidades de esa línea de la factura.'})),
    res&&h('div',{style:col},h(Fila,{l:'Precio unitario (campo Precio del SII)',txt:dec(res.precio,res.dec),copia:res.precio.toFixed(res.dec),fuerte:true,toast:p.toast,sub:res.dec>2?'Con 4 decimales para que cuadre exacto':''}),
      h(Fila,{l:'SubTotal (Cantidad × Precio)',v:res.sub,toast:p.toast}),h(Fila,{l:'IVA 19%',v:res.iva,toast:p.toast}),h(Fila,{l:'Total factura',v:res.total,toast:p.toast,color:res.ok?VERDE:ROJO}),
      res.ok?h(Aviso,null,'Cuadra exacto con el neto '+clp(res.N)+'.'):h(Aviso,{mal:true},'No hay un precio que dé exacto '+clp(res.N)+' con esa cantidad. La diferencia es '+clp(res.sub-res.N)+'. Puedes agregar una línea de ajuste con cantidad 1.')));}

function Varios(p){var _v=useState(''),v=_v[0],set=_v[1];var _m=useState('neto'),modo=_m[0],setModo=_m[1];
  var lineas=String(v).split(/\n/).map(function(x){return x.trim();}).filter(Boolean);
  var filas=lineas.map(function(l){var m=l.match(/^(.*?)[\s:=\t]+([\d.,]+)\s*$/);var nom=m?m[1].trim():'';var val=num(m?m[2]:l);
    var n,i;if(modo==='neto'){n=rnd(val);i=rnd(n*IVA);}else{var r=netoDesdeTotal(Math.round(val));n=r.neto;i=r.iva;}return {nom:nom,n:n,i:i,t:n+i};});
  var sn=filas.reduce(function(a,x){return a+x.n;},0),si=rnd(sn*IVA);
  return h('div',{style:dos},h('div',{style:col},
      h('div',{style:{display:'flex',gap:6}},h('button',{className:'civ-tab'+(modo==='neto'?' on':''),onClick:function(){setModo('neto');}},'Son netos'),h('button',{className:'civ-tab'+(modo==='total'?' on':''),onClick:function(){setModo('total');}},'Traen IVA')),
      h('div',null,h('div',{style:{fontSize:11,fontWeight:800,letterSpacing:1.2,color:ORO,textTransform:'uppercase',marginBottom:6}},'Montos (uno por línea)'),
        h('textarea',{className:'civ-in',rows:7,style:{fontSize:15},value:v,placeholder:'Flex 548.319\nColina 47.059\nPadre Hurtado 13.445',onChange:function(e){set(e.target.value);}}),
        h('div',{style:{fontSize:11.5,color:SUAVE,marginTop:5}},'Puedes poner un nombre antes del monto.'))),
    filas.length>0&&h('div',{style:col},
      h('div',{style:{borderRadius:12,overflow:'hidden',border:'1px solid rgba(255,255,255,.08)'}},
        h('table',{style:{width:'100%',borderCollapse:'collapse',fontSize:12.5,fontFamily:'JetBrains Mono,monospace'}},
          h('thead',null,h('tr',null,['','Neto','IVA','Total'].map(function(x,i){return h('th',{key:i,style:{textAlign:i?'right':'left',padding:'7px 10px',fontSize:10.5,color:ORO,background:'rgba(0,0,0,.25)',fontFamily:'inherit'}},x);}))),
          h('tbody',null,filas.map(function(x,i){return h('tr',{key:i},h('td',{style:{padding:'6px 10px',color:SUAVE,fontFamily:'Inter,sans-serif'}},x.nom||('Línea '+(i+1))),[x.n,x.i,x.t].map(function(z,j){return h('td',{key:j,style:{padding:'6px 10px',textAlign:'right'}},clp(z));}));})))),
      h(Fila,{l:'Neto total',v:sn,toast:p.toast}),h(Fila,{l:'IVA 19% (sobre el neto total)',v:si,toast:p.toast}),h(Fila,{l:'Total factura',v:sn+si,fuerte:true,toast:p.toast}),
      (si!==filas.reduce(function(a,x){return a+x.i;},0))?h(Aviso,null,'El SII calcula el IVA sobre la suma de los netos, por eso puede diferir en $1 de sumar el IVA línea por línea.'):null));}

function Honorarios(p){var _v=useState(''),v=_v[0],set=_v[1];var _m=useState('bruto'),modo=_m[0],setModo=_m[1];var _r=useState('15,25'),rt=_r[0],setRt=_r[1];
  var R=num(rt)/100;var X=Math.round(num(v));var b,ret,liq,ok=true;
  if(X>0&&R>0&&R<1){if(modo==='bruto'){b=X;ret=rnd(b*R);liq=b-ret;}else{b=rnd(X/(1-R));for(var k=-3;k<=3;k++){var bb=b+k;if(bb-rnd(bb*R)===X){b=bb;break;}}ret=rnd(b*R);liq=b-ret;ok=liq===X;}}
  return h('div',{style:dos},h('div',{style:col},
      h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},h('button',{className:'civ-tab'+(modo==='bruto'?' on':''),onClick:function(){setModo('bruto');}},'Tengo el bruto'),h('button',{className:'civ-tab'+(modo==='liquido'?' on':''),onClick:function(){setModo('liquido');}},'Quiero que reciba un líquido')),
      h(Campo,{l:modo==='bruto'?'Monto bruto de la boleta':'Líquido a recibir',v:v,set:set}),
      h(Campo,{l:'Retención (%)',v:rt,set:setRt,ayuda:'Las boletas de honorarios no llevan IVA: llevan retención. Revisa el % vigente del año.'})),
    X>0&&b!=null&&h('div',{style:col},h(Fila,{l:'Bruto (monto de la boleta)',v:b,fuerte:modo==='liquido',toast:p.toast}),h(Fila,{l:'Retención '+rt+'%',v:ret,toast:p.toast}),h(Fila,{l:'Líquido a pagar',v:liq,fuerte:modo==='bruto',toast:p.toast,color:ok?null:ROJO}),
      ok?null:h(Aviso,{mal:true},'No hay un bruto exacto para ese líquido; la diferencia es '+clp(liq-X)+'.')));}

function F29(p){var _d=useState(''),d=_d[0],setD=_d[1];var _c=useState(''),c=_c[0],setC=_c[1];var _r=useState(''),r=_r[0],setR=_r[1];var _m=useState('neto'),modo=_m[0],setModo=_m[1];
  var V=num(d),C=num(c),Rm=Math.round(num(r));
  var deb=modo==='neto'?rnd(V*IVA):Math.round(V),cre=modo==='neto'?rnd(C*IVA):Math.round(C);var res=deb-cre-Rm;
  return h('div',{style:dos},h('div',{style:col},
      h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},h('button',{className:'civ-tab'+(modo==='neto'?' on':''),onClick:function(){setModo('neto');}},'Ingreso netos'),h('button',{className:'civ-tab'+(modo==='iva'?' on':''),onClick:function(){setModo('iva');}},'Ingreso el IVA')),
      h(Campo,{l:modo==='neto'?'Ventas netas del mes':'IVA débito (ventas)',v:d,set:setD}),
      h(Campo,{l:modo==='neto'?'Compras netas con factura':'IVA crédito (compras)',v:c,set:setC}),
      h(Campo,{l:'Remanente del mes anterior',v:r,set:setR,ayuda:'Crédito que sobró el mes pasado (si hubo).'})),
    (V>0||C>0)&&h('div',{style:col},h(Fila,{l:'IVA débito',v:deb,toast:p.toast}),h(Fila,{l:'IVA crédito',v:cre,toast:p.toast}),Rm?h(Fila,{l:'Remanente anterior',v:Rm,toast:p.toast}):null,
      res>=0?h(Fila,{l:'IVA a pagar',v:res,fuerte:true,toast:p.toast}):h(Fila,{l:'Remanente para el próximo mes',v:-res,fuerte:true,color:VERDE,toast:p.toast}),
      h(Aviso,null,'Estimación del IVA del F29. No incluye PPM ni retenciones: revisa la propuesta del SII antes de pagar.')));}

var TABS=[['total','Desde total con IVA',DesdeTotal],['neto','Desde neto',DesdeNeto],['iva','Desde el IVA',DesdeIva],['unit','Precio unitario',PrecioUnitario],['varios','Varios montos',Varios],['hon','Honorarios',Honorarios],['f29','IVA del mes (F29)',F29]];
function CalculadoraIva(props){var _t=useState('total'),tab=_t[0],setTab=_t[1];var T=TABS.filter(function(x){return x[0]===tab;})[0];
  return h('div',{style:{maxWidth:980,margin:'0 auto',display:'grid',gap:16}},h('style',null,css),
    h('div',{style:caja},
      h('div',{style:{fontFamily:'Bebas Neue,sans-serif',fontSize:28,letterSpacing:2,color:ORO,lineHeight:1}},'Calculadora de IVA'),
      h('div',{style:{fontSize:12.5,color:SUAVE,marginTop:4}},'IVA 19%, redondeado al peso como lo hace el SII. Cada resultado se puede copiar.'),
      h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:14}},TABS.map(function(x){return h('button',{key:x[0],className:'civ-tab'+(tab===x[0]?' on':''),onClick:function(){setTab(x[0]);}},x[1]);}))),
    h('div',{style:caja},h(T[2],{key:tab,toast:props.toast})));}
window.CalculadoraIva=CalculadoraIva;
})();
