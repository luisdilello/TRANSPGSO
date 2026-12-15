// Portal del VENDEDOR de Pgso Market (15-12-2026).
// Cada vendedor entra con su usuario (rol 'vendedor', creado por el admin en Gestión de Usuarios, igual que
// mensajeros y clientes) y ve SOLO lo suyo: métricas de su tienda, sus productos, sus pedidos y su dinero.
// Reglas que se cuidan en la base (no solo en pantalla):
//  - El vendedor nunca se autopublica: envía a revisión y TransPgso aprueba (trigger trg_producto_vendedor).
//  - Si cambia el contenido de un producto publicado (nombre, fotos, descripción...), vuelve a revisión.
//  - Comisión y plan los fija el admin (trigger trg_vendedor_protege); la comisión se congela en cada venta.
//  - El dinero se libera N días después de la entrega (configuracion.market_planes.dias_liberacion) y se paga
//    en liquidaciones semanales (market_liquidaciones).
//  - Las métricas vienen de RPCs security definer (vend_dashboard, vend_pedidos) filtradas al vendedor.
(function(){
var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useMemo=React.useMemo,useRef=React.useRef;
var db=(window.__app&&window.__app.db)||window.db;
var C={bg:'#0f120b',panel:'#1c2016',panel2:'#252a1d',bd:'rgba(255,255,255,.09)',txt:'#f1ecda',sub:'rgba(233,228,210,.68)',dim:'rgba(233,228,210,.42)',oro:'#e8c766',oro2:'#c8a84b',verde:'#5fcf92',ambar:'#f2b45a',rojo:'#ff7f6e',azul:'#7fb2ff',morado:'#c79bff'};
var EST={borrador:['Borrador',C.dim],en_revision:['En revisión',C.ambar],publicado:['Publicado',C.verde],rechazado:['Rechazado',C.rojo],pausado:['Pausado',C.azul]};
function $$(n){var v=Math.round(+n||0);return (v<0?'-$':'$')+Math.abs(v).toLocaleString('es-CL');}
function num(n){return (Math.round(+n||0)).toLocaleString('es-CL');}
function pct(n,d){return d?Math.round(n*1000/d)/10:0;}
function hoyCL(){return new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function D(s){return new Date(s+'T12:00:00');}
function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function add(s,n){var d=D(s);d.setDate(d.getDate()+n);return ymd(d);}
function dm(s){return s?String(s).slice(8,10)+'-'+String(s).slice(5,7):'';}
function dmy(s){return s?String(s).slice(0,10).split('-').reverse().join('-'):'';}
function tit(s){return String(s||'').toLowerCase().replace(/(^|\s)\S/g,function(m){return m.toUpperCase();});}
function okUrl(u){return typeof u==='string'&&/^https:\/\/tiambblslqdloeqdbhrs\.supabase\.co\/storage\/v1\/object\/public\//.test(u);}
var IVA=0.19;

// Palabras que disparan una alerta legal (revisión rápida; la revisión final la hace TransPgso).
var PROHIBIDOS=[['arma','Armas, municiones y réplicas'],['pistola','Armas, municiones y réplicas'],['municion','Armas, municiones y réplicas'],['cuchillo tactico','Armas blancas'],['fuegos artificiales','Fuegos artificiales'],['petardo','Fuegos artificiales'],
  ['vape','Vapeadores y tabaco'],['vaper','Vapeadores y tabaco'],['cigarr','Vapeadores y tabaco'],['tabaco','Vapeadores y tabaco'],['cerveza','Bebidas alcohólicas'],['vino ','Bebidas alcohólicas'],['pisco','Bebidas alcohólicas'],['whisky','Bebidas alcohólicas'],['licor','Bebidas alcohólicas'],
  ['medicamento','Medicamentos'],['receta medica','Medicamentos'],['antibiotico','Medicamentos'],['cura ','Promesas de curación'],['adelgaza','Promesas de salud'],['bajar de peso','Promesas de salud'],
  ['replica','Réplicas de marca'],['imitacion','Réplicas de marca'],['tipo original','Réplicas de marca'],['aaa ','Réplicas de marca'],['clon','Réplicas de marca'],
  ['mascota viva','Animales vivos'],['cachorro','Animales vivos'],['fruta','Frutas y hortalizas (no se venden en Pgso Market)'],['verdura','Frutas y hortalizas (no se venden en Pgso Market)'],['hortaliza','Frutas y hortalizas (no se venden en Pgso Market)'],
  ['cannabis','Drogas'],['marihuana','Drogas'],['espia','Espionaje o vigilancia oculta'],['inhibidor','Inhibidores de señal']];
var ELECTRICO=/\b(electric|enchufe|cargador|alargador|zapatilla|ampolleta|led|bateria|calefactor|estufa|hervidor|plancha|secador|220 ?v|voltaje|usb)/;
function norm(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();}
function alertasLegales(p){var t=' '+norm([p.nombre,p.descripcion,p.caracteristicas,p.marca].join(' '))+' ';var out=[];
  PROHIBIDOS.forEach(function(x){if(t.indexOf(x[0])>=0&&out.indexOf(x[1])<0)out.push(x[1]);});
  if(ELECTRICO.test(t)&&!String(p.certificacion||'').trim())out.push('Producto eléctrico: indica la certificación SEC (código del sello)');
  if(/\b(original|garantizado|100%)\b/.test(t)&&!String(p.marca||'').trim())out.push('Dices "original" pero no indicas la marca');
  return out;}
function calidadFicha(p){var fotos=(p.fotos||[]).filter(Boolean);var car=String(p.caracteristicas||'').split('\n').filter(function(x){return x.trim();});
  var cks=[
    ['Al menos 3 fotos',fotos.length>=3,15],
    ['Título claro (20 a 70 letras)',String(p.nombre||'').trim().length>=20&&String(p.nombre||'').trim().length<=70,10],
    ['Título sin MAYÚSCULAS sostenidas',!/[A-ZÁÉÍÓÚÑ]{6,}/.test(String(p.nombre||'').replace(/\b[A-Z0-9]{2,5}\b/g,'')),5],
    ['Descripción de 150 letras o más',String(p.descripcion||'').trim().length>=150,15],
    ['4 características o más',car.length>=4,10],
    ['Marca indicada',!!String(p.marca||'').trim(),5],
    ['Garantía de 6 meses o más (ley)',(+p.garantia_meses||0)>=6,10],
    ['Peso y medidas del paquete',(+p.peso_kg>0)&&(+p.largo_cm>0)&&(+p.ancho_cm>0)&&(+p.alto_cm>0),10],
    ['Precio y stock',(+p.precio>0)&&(+p.stock_disponible>0),10],
    ['Sin alertas legales',alertasLegales(p).length===0,10]];
  var s=0;cks.forEach(function(c){if(c[1])s+=c[2];});return {score:s,checks:cks};}
// Precio público (IVA incluido) → lo que queda para el vendedor
function desglose(precio,comPct,costo,facturaIva){precio=+precio||0;var com=Math.round(precio*(+comPct||0)/100);var iva=facturaIva?Math.round(precio-precio/(1+IVA)):0;
  var recibe=precio-com;var gan=recibe-iva-(+costo||0);return {precio:precio,com:com,iva:iva,recibe:recibe,costo:+costo||0,ganancia:gan,margen:precio?gan/precio:0};}
function precioParaMargen(costo,comPct,margenObj,facturaIva){// ganancia = P(1-c) - P(1-1/1.19)*f - costo = m*P  → P = costo / (1 - c - ivaFrac - m)
  var c=(+comPct||0)/100,iv=facturaIva?(1-1/(1+IVA)):0,m=(+margenObj||0)/100;var den=1-c-iv-m;if(den<=0)return null;return Math.ceil((+costo||0)/den/10)*10;}

// ── UI base ──
function Chip(t,on,fn,color){return h('button',{key:t,type:'button',onClick:fn,className:'pv-chip'+(on?' on':''),style:on&&color?{background:color,borderColor:color}:null},t);}
function Caja(p){return h('div',{className:'pv-caja'+(p.className?' '+p.className:''),style:p.style},p.children);}
function Tit(t,s,der){return h('div',{className:'pv-tit'},h('div',null,h('h3',null,t),s?h('p',null,s):null),der||null);}
function Pill(est){var e=EST[est]||[est,C.dim];return h('span',{className:'pv-pill',style:{color:e[1],borderColor:e[1]+'66',background:e[1]+'1a'}},e[0]);}
function Delta(a,b){if(!b&&!a)return null;if(!b)return h('span',{className:'pv-delta up'},'nuevo');var d=(a-b)/b*100;var up=d>=0;return h('span',{className:'pv-delta '+(up?'up':'down')},(up?'+':'')+Math.round(d)+'%');}
function Kpi(lbl,val,sub,col,delta){return h('div',{className:'pv-kpi'},h('span',null,lbl),h('b',{style:col?{color:col}:null},val),h('div',{className:'pv-kpi-s'},delta||null,sub?h('small',null,sub):null));}
function Spark(serie,campo,col){var W=640,H=150,P=8;var vals=serie.map(function(x){return +x[campo]||0;});var mx=Math.max.apply(null,vals.concat([1]));var n=vals.length;
  if(n<2)return h('div',{className:'pv-vacio'},'Sin datos del período');
  var X=function(i){return P+i*(W-2*P)/(n-1);},Y=function(v){return H-P-(v/mx)*(H-2*P-14);};
  var d=vals.map(function(v,i){return (i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1);}).join(' ');
  var a=d+' L'+X(n-1).toFixed(1)+' '+(H-P)+' L'+X(0).toFixed(1)+' '+(H-P)+' Z';var imx=vals.indexOf(mx);
  return h('svg',{viewBox:'0 0 '+W+' '+H,className:'pv-spark',preserveAspectRatio:'none'},
    h('defs',null,h('linearGradient',{id:'pvg'+campo,x1:0,y1:0,x2:0,y2:1},h('stop',{offset:'0%',stopColor:col,stopOpacity:.45}),h('stop',{offset:'100%',stopColor:col,stopOpacity:0}))),
    h('path',{d:a,fill:'url(#pvg'+campo+')'}),h('path',{d:d,fill:'none',stroke:col,strokeWidth:2.4,strokeLinejoin:'round'}),
    mx>0?h('circle',{cx:X(imx),cy:Y(mx),r:4,fill:'#fff',stroke:col,strokeWidth:2}):null);}
function Anillo(v,col,lbl){var r=34,c=2*Math.PI*r,p=Math.max(0,Math.min(100,v));return h('div',{className:'pv-anillo'},h('svg',{viewBox:'0 0 84 84',width:84,height:84},
  h('circle',{cx:42,cy:42,r:r,fill:'none',stroke:'rgba(255,255,255,.08)',strokeWidth:8}),
  h('circle',{cx:42,cy:42,r:r,fill:'none',stroke:col,strokeWidth:8,strokeLinecap:'round',strokeDasharray:c,strokeDashoffset:c*(1-p/100),transform:'rotate(-90 42 42)'}),
  h('text',{x:42,y:47,textAnchor:'middle',fontSize:18,fontWeight:800,fill:'#fff'},Math.round(p))),lbl?h('span',null,lbl):null);}
function Periodo(p){var hoy=hoyCL();var ops=[['7','7 días'],['30','30 días'],['mes','Este mes'],['ant','Mes anterior'],['90','90 días']];
  return h('div',{className:'pv-chips'},ops.map(function(o){return Chip(o[1],p.v===o[0],function(){p.set(o[0]);});}));}
function rango(v){var hoy=hoyCL();if(v==='mes')return [hoy.slice(0,8)+'01',hoy];if(v==='ant'){var d=D(hoy.slice(0,8)+'01');d.setDate(0);var fin=ymd(d);return [fin.slice(0,8)+'01',fin];}var n=+v||30;return [add(hoy,-(n-1)),hoy];}

// ── INICIO ──
function Inicio(p){var _v=useState('30'),per=_v[0],setPer=_v[1];var _d=useState(null),d=_d[0],setD=_d[1];var _e=useState(''),err=_e[0],setErr=_e[1];
  var rg=rango(per);
  useEffect(function(){setD(null);db.rpc('vend_dashboard',{p_desde:rg[0],p_hasta:rg[1]}).then(function(r){if(r.error)setErr(r.error.message);else{setErr('');setD(r.data);p.onData&&p.onData(r.data);}});},[per,p.recarga]);
  if(err)return h(Caja,null,h('div',{className:'pv-err'},'No se pudo cargar: '+err));
  if(!d)return h('div',{className:'pv-cargando'},'Cargando tu tienda…');
  var k=d.kpi||{},s=d.saldo||{},vend=d.vendedor||{};var ticket=k.pedidos?k.ventas/k.pedidos:0,ticketAnt=k.pedidos_ant?k.ventas_ant/k.pedidos_ant:0;
  var conv=k.vistas?pct(k.pedidos,k.vistas):0;var cancel=(k.pedidos+k.cancelados)?pct(k.cancelados,k.pedidos+k.cancelados):0;
  var cat=d.catalogo||{};var top=d.top||[];var fichas=top.length?Math.round(top.reduce(function(a,x){return a+(x.estado==='publicado'?1:0);},0)*100/top.length):0;
  // Salud de la tienda: calificación, cancelaciones, stock, catálogo publicado
  var salud=Math.round((k.calificacion?(k.calificacion/5)*35:25)+(35*(1-Math.min(cancel,20)/20))+(15*(1-Math.min((d.stock_bajo||[]).length,5)/5))+(15*fichas/100));
  var alertas=[];
  (d.stock_bajo||[]).forEach(function(x){alertas.push([C.ambar,'Stock bajo: '+x.nombre+' ('+num(x.stock)+' disponibles)','productos']);});
  if(cat.rechazado)alertas.push([C.rojo,cat.rechazado+' producto'+(cat.rechazado>1?'s':'')+' rechazado'+(cat.rechazado>1?'s':'')+': revisa el motivo y corrígelo','productos']);
  if(cat.en_revision)alertas.push([C.azul,cat.en_revision+' en revisión por TransPgso (normalmente menos de 24 horas)','productos']);
  if(k.pendientes_pago)alertas.push([C.ambar,k.pendientes_pago+' pedido'+(k.pendientes_pago>1?'s':'')+' esperando pago del comprador','pedidos']);
  if(!vend.acepto_normas_at)alertas.push([C.rojo,'Acepta las normas del marketplace para poder publicar','normas']);
  if(!(p.vend&&p.vend.n_cuenta))alertas.push([C.ambar,'Completa tus datos bancarios para recibir tus liquidaciones','tienda']);
  var neto=k.ventas-k.comision;
  return h('div',{className:'pv-col'},
    h('div',{className:'pv-row-between'},h(Periodo,{v:per,set:setPer}),h('small',{className:'pv-dim'},dmy(rg[0])+' al '+dmy(rg[1]))),
    h('div',{className:'pv-kpis'},
      Kpi('Ventas',$$(k.ventas),'vs período anterior',C.oro,Delta(k.ventas,k.ventas_ant)),
      Kpi('Pedidos',num(k.pedidos),num(k.unidades)+' unidades',null,Delta(k.pedidos,k.pedidos_ant)),
      Kpi('Ticket promedio',$$(ticket),null,null,Delta(ticket,ticketAnt)),
      Kpi('Lo que recibes',$$(neto),'después de comisión '+$$(k.comision),C.verde),
      Kpi('Conversión',conv+'%',num(k.vistas)+' visitas a tus productos',conv>=2?C.verde:C.txt),
      Kpi('Entrega promedio',k.horas_entrega!=null?(k.horas_entrega<48?k.horas_entrega+' h':Math.round(k.horas_entrega/24)+' días'):'—','desde que se confirma el pago'),
      Kpi('Calificación',k.calificacion!=null?k.calificacion+' / 5':'—',k.n_calificaciones+' opiniones',k.calificacion>=4.5?C.verde:(k.calificacion?C.ambar:null)),
      Kpi('Cancelaciones',cancel+'%',k.cancelados+' pedidos',cancel>5?C.rojo:C.verde)),
    h('div',{className:'pv-g2'},
      h(Caja,null,Tit('Ventas por día',$$(k.ventas)+' en el período'),Spark(d.serie||[],'ventas',C.oro),
        h('div',{className:'pv-eje'},h('span',null,dm(rg[0])),h('span',null,dm(rg[1])))),
      h(Caja,{className:'pv-salud'},Tit('Salud de tu tienda','Calificación, cancelaciones, stock y catálogo'),
        h('div',{className:'pv-salud-in'},Anillo(salud,salud>=80?C.verde:salud>=60?C.ambar:C.rojo),
          h('div',{className:'pv-salud-t'},h('b',null,salud>=80?'Excelente':salud>=60?'Buena, con mejoras':'Necesita atención'),
            h('small',null,'Las tiendas sobre 80 puntos se destacan primero en Pgso Market.'))))),
    alertas.length?h(Caja,null,Tit('Para hacer hoy',alertas.length+' pendiente'+(alertas.length>1?'s':'')),
      alertas.map(function(a,i){return h('button',{key:i,type:'button',className:'pv-alerta',onClick:function(){p.ir(a[2]);}},h('i',{style:{background:a[0]}}),h('span',null,a[1]),h('em',null,'Ver'));})):null,
    h('div',{className:'pv-g3'},
      h(Caja,null,Tit('Tu dinero','Se libera '+(s.dias_liberacion||7)+' días después de la entrega'),
        h('div',{className:'pv-saldo'},h('div',null,h('span',null,'Disponible para liquidar'),h('b',{style:{color:C.verde}},$$(s.disponible))),
          h('div',null,h('span',null,'Por liberar'),h('b',{style:{color:C.ambar}},$$(s.por_liberar)),s.proxima_liberacion?h('small',null,'próxima: '+dmy(String(s.proxima_liberacion).slice(0,10))):null),
          h('div',null,h('span',null,'En camino al comprador'),h('b',{style:{color:C.azul}},$$(s.en_transito))))),
      h(Caja,null,Tit('Estado de tus envíos','Pedidos pagados del período'),
        (function(){var e=d.envios||{};var tot=(e.preparacion||0)+(e.en_bodega||0)+(e.en_ruta||0)+(e.entregado||0);var L=[['En preparación',e.preparacion||0,C.dim],['En bodega TransPgso',e.en_bodega||0,C.ambar],['En ruta',e.en_ruta||0,C.azul],['Entregados',e.entregado||0,C.verde]];
          return h('div',null,h('div',{className:'pv-barra'},L.map(function(x){return x[1]?h('i',{key:x[0],style:{flex:x[1],background:x[2]}}):null;})),
            L.map(function(x){return h('div',{key:x[0],className:'pv-ley'},h('i',{style:{background:x[2]}}),h('span',null,x[0]),h('b',null,num(x[1])));}),tot?null:h('div',{className:'pv-vacio'},'Sin pedidos pagados en el período'));})()),
      h(Caja,null,Tit('Dónde te compran','Comunas con más pedidos'),
        (d.comunas||[]).length?(function(){var mx=Math.max.apply(null,d.comunas.map(function(c){return +c.ventas||0;}).concat([1]));return d.comunas.slice(0,7).map(function(c){return h('div',{key:c.comuna,className:'pv-hbar'},h('span',null,tit(c.comuna)),h('div',null,h('i',{style:{width:Math.max(4,(+c.ventas||0)*100/mx)+'%'}})),h('b',null,$$(c.ventas)));});})():h('div',{className:'pv-vacio'},'Todavía sin ventas en el período'))),
    h(Caja,null,Tit('Rendimiento por producto','Visitas, conversión y ganancia de cada publicación'),
      top.length?h('div',{className:'pv-tabla-w'},h('table',{className:'pv-tabla'},h('thead',null,h('tr',null,['Producto','Estado','Precio','Stock','Visitas','Ventas','Unid.','Conversión','Ganancia/unid.'].map(function(t){return h('th',{key:t},t);}))),
        h('tbody',null,top.map(function(x){var dg=desglose(x.precio,x.comision_pct!=null?x.comision_pct:(vend.comision_pct||12),x.costo,true);var cv=x.vistas?pct(x.pedidos,x.vistas):0;
          return h('tr',{key:x.id},h('td',null,h('div',{className:'pv-prod'},okUrl(x.foto)?h('img',{src:x.foto,alt:''}):h('div',{className:'pv-noimg'}),h('span',null,x.nombre))),h('td',null,Pill(x.estado)),h('td',null,$$(x.precio)),
            h('td',{style:{color:(+x.stock||0)<=2?C.ambar:null}},num(x.stock)),h('td',null,num(x.vistas)),h('td',null,$$(x.ventas)),h('td',null,num(x.unidades)),h('td',null,cv+'%'),
            h('td',{style:{color:x.costo?(dg.ganancia>0?C.verde:C.rojo):C.dim}},x.costo?$$(dg.ganancia):'falta costo'));})))):h('div',{className:'pv-vacio'},'Aún no tienes productos. Crea el primero en la pestaña Productos.')),
    (d.resenas||[]).length?h(Caja,null,Tit('Lo que dicen tus compradores'),d.resenas.map(function(r,i){return h('div',{key:i,className:'pv-resena'},h('b',null,'★'.repeat(r.c||0)+'☆'.repeat(5-(r.c||0))),h('span',null,r.t||'Sin comentario'),h('small',null,dmy(r.f)));})):null);}

// ── Subida de fotos (se comprimen en el navegador) ──
function comprimir(file){return new Promise(function(ok,no){var img=new Image();var u=URL.createObjectURL(file);img.onload=function(){var m=1600,w=img.width,hh=img.height;var k=Math.min(1,m/Math.max(w,hh));var c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(hh*k);
  var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){b?ok(b):no(new Error('No se pudo leer la imagen'));},'image/jpeg',0.88);};img.onerror=function(){no(new Error('Archivo de imagen no válido'));};img.src=u;});}
async function subirFoto(vid,file){var b=await comprimir(file);var path='vendedores/'+vid+'/'+Date.now()+'_'+Math.random().toString(36).slice(2,8)+'.jpg';
  var r=await db.storage.from('market-productos').upload(path,b,{contentType:'image/jpeg',upsert:false});if(r.error)throw r.error;return db.storage.from('market-productos').getPublicUrl(path).data.publicUrl;}

// ── EDITOR DE PRODUCTO ──
var VACIO={nombre:'',marca:'',condicion:'nuevo',rubro_id:'',descripcion:'',caracteristicas:'',precio:'',precio_antes:'',stock_disponible:'',stock_minimo:2,sku:'',peso_kg:'',largo_cm:'',ancho_cm:'',alto_cm:'',garantia_meses:6,origen:'',certificacion:'',costo:'',presentacion:'',fotos:[],estado_publicacion:'borrador'};
var ESTILOS_IA=[['estudio','Fondo blanco de estudio','Fotografía de producto profesional sobre fondo blanco puro, luz de estudio suave, sombra natural bajo el producto, nítida, centrada, sin texto ni logos agregados. Mantén el producto exactamente igual: forma, colores, etiquetas y proporciones.'],
  ['escena','En uso (lifestyle)','Fotografía lifestyle realista del mismo producto en uso en un hogar chileno moderno, luz natural, composición limpia, sin personas reconocibles, sin texto. Mantén el producto exactamente igual.'],
  ['detalle','Detalle de cerca','Primer plano macro del mismo producto mostrando textura y terminaciones, fondo neutro difuminado, luz de estudio, sin texto. Mantén el producto exactamente igual.'],
  ['premium','Premium oscuro','Fotografía publicitaria premium del mismo producto sobre superficie oscura mate con luz de borde dorada sutil, reflejo suave, sin texto. Mantén el producto exactamente igual.']];
function Editor(p){var vend=p.vend||{};var _f=useState(function(){var b=Object.assign({},VACIO,p.prod||{});b.fotos=Array.isArray(b.fotos)&&b.fotos.length?b.fotos.slice():(b.foto_url?[b.foto_url]:[]);['precio','precio_antes','stock_disponible','peso_kg','largo_cm','ancho_cm','alto_cm','costo'].forEach(function(k){if(b[k]==null)b[k]='';});return b;}),f=_f[0],setF=_f[1];
  var _b=useState(false),busy=_b[0],setBusy=_b[1];var _ia=useState(null),ia=_ia[0],setIa=_ia[1];var _ib=useState(''),iaBusy=_ib[0],setIaBusy=_ib[1];var _ip=useState(''),iaPrompt=_ip[0],setIaPrompt=_ip[1];var _iu=useState(null),iaUso=_iu[0],setIaUso=_iu[1];
  var _fi=useState(false),facIva=_fi[0],setFacIva=_fi[1];
  var fileRef=useRef(null);
  useEffect(function(){db.rpc('vend_ia_disponible').then(function(r){if(r.data)setIaUso(r.data);});},[]);
  function set(k,v){setF(function(o){var n=Object.assign({},o);n[k]=v;return n;});}
  var cal=calidadFicha(f);var ale=alertasLegales(f);var dg=desglose(f.precio,vend.plan==='pro'?Math.min(vend.comision_pct,(p.cfg&&p.cfg.pct_pro)||6):vend.comision_pct,f.costo,facIva);
  var bloqueado=f.estado_publicacion==='en_revision';
  async function onFotos(e){var fs=Array.prototype.slice.call(e.target.files||[]);e.target.value='';if(!fs.length)return;setBusy(true);
    try{var urls=[];for(var i=0;i<fs.length&&f.fotos.length+urls.length<10;i++)urls.push(await subirFoto(vend.id,fs[i]));setF(function(o){return Object.assign({},o,{fotos:o.fotos.concat(urls)});});}
    catch(er){p.toast('No se pudo subir la foto: '+(er.message||er));}setBusy(false);}
  function quitarFoto(i){setF(function(o){var a=o.fotos.slice();a.splice(i,1);return Object.assign({},o,{fotos:a});});}
  function principal(i){setF(function(o){var a=o.fotos.slice();var x=a.splice(i,1)[0];a.unshift(x);return Object.assign({},o,{fotos:a});});}
  async function llamarIA(body,etiqueta){setIaBusy(etiqueta);try{var r=await db.functions.invoke('generar-imagen-producto',{body:body});var res=r.data;
      if(r.error){try{var t=await r.error.context.json();res={error:t.error};}catch(_){res={error:r.error.message};}}
      if(!res||res.error)throw new Error((res&&res.error)||'No se pudo');db.rpc('vend_ia_disponible').then(function(x){if(x.data)setIaUso(x.data);});return res;}
    catch(er){var m=String(er.message||er);if(/billing|quota|limit/i.test(m)&&!/límite de/.test(m))m='El servicio de imágenes no está disponible en este momento. Avísale a TransPgso.';p.toast(m);return null;}finally{setIaBusy('');}}
  async function redactar(){var datos='Producto: '+f.nombre+'\nMarca: '+f.marca+'\nCondición: '+f.condicion+'\nDatos del vendedor: '+f.descripcion+'\nCaracterísticas: '+f.caracteristicas+'\nOrigen: '+f.origen;
    var r=await llamarIA({modo:'texto',datos:datos},'texto');if(r&&r.ficha)setIa(r.ficha);}
  function aplicarFicha(){var x=ia||{};setF(function(o){return Object.assign({},o,{nombre:x.titulo||o.nombre,descripcion:x.descripcion||o.descripcion,caracteristicas:Array.isArray(x.caracteristicas)?x.caracteristicas.join('\n'):o.caracteristicas});});setIa(null);p.toast('Ficha aplicada: revísala antes de enviar');}
  async function mejorar(est){if(!f.fotos.length){p.toast('Primero sube una foto real del producto');return;}var e=ESTILOS_IA.find(function(x){return x[0]===est;});
    var r=await llamarIA({modo:'editar',imagen_url:f.fotos[0],prompt:e[2]+' Producto: '+f.nombre},est);if(r&&r.url){setF(function(o){return Object.assign({},o,{fotos:o.fotos.concat([r.url])});});p.toast('Foto nueva agregada al final');}}
  async function crearDesdeTexto(){var t=iaPrompt.trim()||('Fotografía de producto profesional de '+f.nombre+(f.marca?' marca '+f.marca:'')+', fondo blanco, luz de estudio, sin texto');
    var r=await llamarIA({modo:'generar',prompt:t},'generar');if(r&&r.url){setF(function(o){return Object.assign({},o,{fotos:o.fotos.concat([r.url])});});p.toast('Imagen creada. Recuerda: debe representar fielmente tu producto.');}}
  async function guardar(estado){
    if(!String(f.nombre).trim()){p.toast('Falta el nombre del producto');return;}
    if(estado==='en_revision'){if(!p.aceptoNormas){p.toast('Antes de enviar a revisión acepta las normas del marketplace');return;}
      if(cal.score<70){p.toast('La ficha está en '+cal.score+' puntos. Completa lo que falta (mínimo 70) para enviarla.');return;}
      if(!f.rubro_id){p.toast('Elige la categoría');return;}}
    setBusy(true);
    var row={nombre:String(f.nombre).trim(),marca:f.marca||null,condicion:f.condicion,rubro_id:f.rubro_id?+f.rubro_id:null,descripcion:f.descripcion||null,caracteristicas:f.caracteristicas||null,
      precio:+f.precio||0,precio_antes:+f.precio_antes>+f.precio?+f.precio_antes:null,stock_disponible:+f.stock_disponible||0,stock_minimo:+f.stock_minimo||0,sku:f.sku||null,peso_kg:+f.peso_kg||null,
      largo_cm:+f.largo_cm||null,ancho_cm:+f.ancho_cm||null,alto_cm:+f.alto_cm||null,garantia_meses:+f.garantia_meses||null,origen:f.origen||null,certificacion:f.certificacion||null,costo:+f.costo||null,presentacion:f.presentacion||null,
      fotos:f.fotos,foto_url:f.fotos[0]||null,unidad_venta:'unidad',proveedor:vend.nombre_tienda||null,estado_publicacion:estado||f.estado_publicacion,vendedor_id:vend.id};
    var r=f.id?await db.from('productos').update(row).eq('id',f.id).select('id,estado_publicacion').single():await db.from('productos').insert(row).select('id,estado_publicacion').single();
    setBusy(false);if(r.error){p.toast('No se pudo guardar: '+r.error.message);return;}
    p.toast(r.data.estado_publicacion==='en_revision'?'Enviado a revisión. TransPgso lo revisa y te avisa.':'Guardado');p.onSaved();}
  var inp=function(k,ph,tipo,extra){return h('input',Object.assign({className:'pv-in',value:f[k]==null?'':f[k],placeholder:ph||'',type:tipo||'text',disabled:bloqueado,onChange:function(e){set(k,e.target.value);}},extra||{}));};
  var lab=function(t,el,hint,cls){return h('label',{className:'pv-lab'+(cls?' '+cls:'')},h('span',null,t),el,hint?h('small',null,hint):null);};
  return h('div',{className:'pv-modal',onClick:function(e){if(e.target===e.currentTarget)p.onClose();}},h('div',{className:'pv-modal-in'},
    h('div',{className:'pv-modal-h'},h('div',null,h('h3',null,f.id?'Editar producto':'Nuevo producto'),h('div',{className:'pv-row'},Pill(f.estado_publicacion),f.motivo_rechazo&&f.estado_publicacion==='rechazado'?h('small',{style:{color:C.rojo}},'Motivo: '+f.motivo_rechazo):null)),h('button',{type:'button',className:'pv-x',onClick:p.onClose},'Cerrar')),
    bloqueado?h('div',{className:'pv-aviso'},'Este producto está en revisión. Podrás editarlo cuando TransPgso responda.'):null,
    f.estado_publicacion==='publicado'?h('div',{className:'pv-aviso azul'},'Puedes cambiar precio y stock sin revisión. Si cambias nombre, fotos o descripción, vuelve a revisión antes de mostrarse.'):null,
    h('div',{className:'pv-ed'},
      h('div',{className:'pv-ed-main'},
        h('div',{className:'pv-sec'},'Fotos ('+f.fotos.length+'/10)'),
        h('div',{className:'pv-fotos'},f.fotos.map(function(u,i){return h('div',{key:u,className:'pv-foto'+(i===0?' prin':'')},h('img',{src:u,alt:''}),i===0?h('em',null,'Principal'):null,
            !bloqueado?h('div',{className:'pv-foto-acc'},i?h('button',{type:'button',onClick:function(){principal(i);}},'Principal'):null,h('button',{type:'button',onClick:function(){quitarFoto(i);}},'Quitar')):null);}),
          !bloqueado&&f.fotos.length<10?h('button',{type:'button',className:'pv-foto-add',onClick:function(){fileRef.current&&fileRef.current.click();},disabled:busy},busy?'Subiendo…':'+ Subir fotos'):null,
          h('input',{ref:fileRef,type:'file',accept:'image/*',multiple:true,style:{display:'none'},onChange:onFotos})),
        !bloqueado?h('div',{className:'pv-ia'},
          h('div',{className:'pv-ia-h'},h('b',null,'Estudio de imagen'),iaUso?h('small',null,(iaUso.limite-iaUso.usadas)+' de '+iaUso.limite+' imágenes disponibles hoy'):null),
          h('p',null,'Sube una foto real con el celular y conviértela en foto de catálogo. El sistema mantiene tu producto y cambia fondo y luz.'),
          h('div',{className:'pv-ia-b'},ESTILOS_IA.map(function(e){return h('button',{key:e[0],type:'button',disabled:!!iaBusy||!f.fotos.length,onClick:function(){mejorar(e[0]);}},iaBusy===e[0]?'Creando…':e[1]);})),
          h('div',{className:'pv-row',style:{marginTop:8}},h('input',{className:'pv-in',placeholder:'O describe una imagen nueva (opcional)',value:iaPrompt,onChange:function(e){setIaPrompt(e.target.value);}}),
            h('button',{type:'button',className:'pv-btn',disabled:!!iaBusy,onClick:crearDesdeTexto},iaBusy==='generar'?'Creando…':'Crear imagen')),
          h('small',{className:'pv-dim'},'Las imágenes deben mostrar fielmente el producto que entregas. Una foto engañosa es motivo de rechazo.')):null,
        h('div',{className:'pv-sec'},'Datos del producto'),
        h('div',{className:'pv-form'},
          lab('Nombre del producto',inp('nombre','Ej. Hervidor eléctrico acero inoxidable 1,7 L 2200 W'),String(f.nombre||'').length+'/70 · qué es, marca o modelo y el dato clave','s2'),
          lab('Categoría',h('select',{className:'pv-in',value:f.rubro_id||'',disabled:bloqueado,onChange:function(e){set('rubro_id',e.target.value);}},h('option',{value:''},'Elegir…'),(p.rubros||[]).map(function(r){return h('option',{key:r.id,value:r.id},r.nombre);}))),
          lab('Condición',h('select',{className:'pv-in',value:f.condicion,disabled:bloqueado,onChange:function(e){set('condicion',e.target.value);}},[['nuevo','Nuevo'],['reacondicionado','Reacondicionado'],['usado','Usado']].map(function(o){return h('option',{key:o[0],value:o[0]},o[1]);}))),
          lab('Marca',inp('marca','Ej. Thomas')),lab('Modelo / SKU',inp('sku','Tu código interno')),
          lab('Descripción',h('textarea',{className:'pv-in',rows:5,value:f.descripcion||'',disabled:bloqueado,onChange:function(e){set('descripcion',e.target.value);},placeholder:'Qué es, para qué sirve, qué incluye la caja, materiales, cuidados.'}),String(f.descripcion||'').length+' letras','s2'),
          lab('Características (una por línea)',h('textarea',{className:'pv-in',rows:4,value:f.caracteristicas||'',disabled:bloqueado,onChange:function(e){set('caracteristicas',e.target.value);},placeholder:'Capacidad: 1,7 L\nPotencia: 2200 W\nMaterial: acero inoxidable'}),null,'s2'),
          h('div',{className:'s2 pv-row'},h('button',{type:'button',className:'pv-btn ia',disabled:!!iaBusy||bloqueado||!String(f.nombre).trim(),onClick:redactar},iaBusy==='texto'?'Redactando…':'Redactar ficha automática'),h('small',{className:'pv-dim'},'Escribe el nombre y lo que sepas; el sistema ordena la ficha y te avisa qué falta.')),
          ia?h('div',{className:'s2 pv-ia-res'},h('b',null,ia.titulo),h('p',null,ia.descripcion),Array.isArray(ia.caracteristicas)?h('ul',null,ia.caracteristicas.map(function(c,i){return h('li',{key:i},c);})):null,
            (ia.alertas||[]).length?h('div',{className:'pv-aviso'},'Alertas: '+ia.alertas.join(' · ')):null,(ia.faltantes||[]).length?h('div',{className:'pv-aviso azul'},'Te falta indicar: '+ia.faltantes.join(' · ')):null,
            h('div',{className:'pv-row'},h('button',{type:'button',className:'pv-btn p',onClick:aplicarFicha},'Usar esta ficha'),h('button',{type:'button',className:'pv-btn',onClick:function(){setIa(null);}},'Descartar'))):null,
          lab('Origen',inp('origen','Ej. China, Chile')),lab('Garantía (meses)',inp('garantia_meses','6','number',{min:6}),'La garantía legal en Chile es de 6 meses como mínimo'),
          lab('Certificación (si es eléctrico, a gas o juguete)',inp('certificacion','Ej. Sello SEC código …'),null,'s2'),
          lab('Peso del paquete (kg)',inp('peso_kg','0,8','number',{step:'0.01'})),
          h('div',{className:'pv-lab'},h('span',null,'Medidas del paquete (cm)'),h('div',{className:'pv-row'},inp('largo_cm','Largo','number'),inp('ancho_cm','Ancho','number'),inp('alto_cm','Alto','number')))),
        h('div',{className:'pv-sec'},'Precio y stock'),
        h('div',{className:'pv-form'},
          lab('Precio de venta (IVA incluido)',inp('precio','19990','number'),'Es el precio final que ve el comprador. El envío se calcula aparte.'),
          lab('Precio antes (opcional, para mostrar oferta)',inp('precio_antes','24990','number'),+f.precio_antes>+f.precio?Math.round((1-f.precio/f.precio_antes)*100)+'% de descuento':'Debe ser un precio real que hayas cobrado antes'),
          lab('Stock disponible',inp('stock_disponible','10','number')),lab('Avisarme cuando quede',inp('stock_minimo','2','number')),
          lab('Tu costo por unidad (privado)',inp('costo','Solo lo ves tú','number'),'Se usa para calcular tu ganancia real'))),
      h('div',{className:'pv-ed-side'},
        h('div',{className:'pv-side-card'},h('div',{className:'pv-row-between'},h('b',null,'Calidad de la ficha'),h('span',{className:'pv-score',style:{color:cal.score>=80?C.verde:cal.score>=70?C.ambar:C.rojo}},cal.score)),
          h('div',{className:'pv-prog'},h('i',{style:{width:cal.score+'%',background:cal.score>=80?C.verde:cal.score>=70?C.ambar:C.rojo}})),
          cal.checks.map(function(c){return h('div',{key:c[0],className:'pv-check'+(c[1]?' ok':'')},h('i',null,c[1]?'✓':''),h('span',null,c[0]));}),
          h('small',{className:'pv-dim'},'Mínimo 70 para enviar a revisión. Sobre 80 tu producto aparece mejor posicionado.')),
        ale.length?h('div',{className:'pv-side-card rojo'},h('b',null,'Revisión legal'),ale.map(function(a){return h('div',{key:a,className:'pv-ale'},a);}),h('small',null,'Productos prohibidos o sin certificación se rechazan. Revisa Normas.')):h('div',{className:'pv-side-card verde'},h('b',null,'Revisión legal'),h('small',null,'No se detectaron problemas. TransPgso igual revisa cada producto antes de publicarlo.')),
        h('div',{className:'pv-side-card'},h('b',null,'Lo que ganas por venta'),
          h('label',{className:'pv-tog'},h('input',{type:'checkbox',checked:facIva,onChange:function(e){setFacIva(e.target.checked);}}),'Emito factura o boleta afecta a IVA'),
          [['Precio de venta',dg.precio],['Comisión TransPgso ('+(vend.plan==='pro'?Math.min(vend.comision_pct,(p.cfg&&p.cfg.pct_pro)||6):vend.comision_pct)+'%)',-dg.com],facIva?['IVA que pagas al SII',-dg.iva]:null,['Tu costo',-dg.costo]].filter(Boolean).map(function(x){return h('div',{key:x[0],className:'pv-line'},h('span',null,x[0]),h('b',null,$$(x[1])));}),
          h('div',{className:'pv-line tot'},h('span',null,'Ganancia por unidad'),h('b',{style:{color:dg.ganancia>0?C.verde:C.rojo}},$$(dg.ganancia))),
          h('div',{className:'pv-line'},h('span',null,'Margen'),h('b',null,Math.round(dg.margen*1000)/10+'%')),
          f.costo?h('small',{className:'pv-dim'},'Para ganar 30%: '+(precioParaMargen(f.costo,vend.comision_pct,30,facIva)?$$(precioParaMargen(f.costo,vend.comision_pct,30,facIva)):'—')):h('small',{className:'pv-dim'},'Ingresa tu costo para ver tu ganancia real.')))),
    h('div',{className:'pv-modal-f'},
      f.id&&(f.estado_publicacion==='borrador'||f.estado_publicacion==='rechazado')?h('button',{type:'button',className:'pv-btn rojo',disabled:busy,onClick:async function(){if(window.confirm('¿Borrar este producto?')){var r=await db.from('productos').delete().eq('id',f.id);if(r.error)p.toast('No se pudo borrar: '+r.error.message);else{p.toast('Borrado');p.onSaved();}}}},'Borrar'):h('span'),
      h('div',{className:'pv-row'},
        f.estado_publicacion==='publicado'?h('button',{type:'button',className:'pv-btn',disabled:busy,onClick:function(){guardar('pausado');}},'Pausar publicación'):null,
        f.estado_publicacion==='pausado'?h('button',{type:'button',className:'pv-btn',disabled:busy,onClick:function(){guardar('publicado');}},'Reactivar'):null,
        !bloqueado&&f.estado_publicacion!=='publicado'&&f.estado_publicacion!=='pausado'?h('button',{type:'button',className:'pv-btn',disabled:busy,onClick:function(){guardar('borrador');}},'Guardar borrador'):null,
        !bloqueado&&(f.estado_publicacion==='publicado'||f.estado_publicacion==='pausado')?h('button',{type:'button',className:'pv-btn p',disabled:busy,onClick:function(){guardar(f.estado_publicacion);}},busy?'Guardando…':'Guardar cambios'):null,
        !bloqueado&&f.estado_publicacion!=='publicado'&&f.estado_publicacion!=='pausado'?h('button',{type:'button',className:'pv-btn p',disabled:busy,onClick:function(){guardar('en_revision');}},busy?'Enviando…':'Enviar a revisión'):null))));}

// ── PRODUCTOS ──
function Productos(p){var _l=useState(null),lista=_l[0],setLista=_l[1];var _f=useState('todos'),fil=_f[0],setFil=_f[1];var _e=useState(null),ed=_e[0],setEd=_e[1];var _q=useState(''),q=_q[0],setQ=_q[1];var _r=useState(0),rec=_r[0],setRec=_r[1];
  useEffect(function(){db.from('productos').select('*').eq('vendedor_id',p.vend.id).order('updated_at',{ascending:false}).then(function(r){setLista(r.data||[]);});},[rec]);
  if(!lista)return h('div',{className:'pv-cargando'},'Cargando productos…');
  var cnt={};lista.forEach(function(x){cnt[x.estado_publicacion]=(cnt[x.estado_publicacion]||0)+1;});
  var ver=lista.filter(function(x){return (fil==='todos'||x.estado_publicacion===fil)&&(!q||norm(x.nombre+' '+(x.sku||'')).indexOf(norm(q))>=0);});
  return h('div',{className:'pv-col'},
    h('div',{className:'pv-row-between'},h('div',{className:'pv-chips'},Chip('Todos ('+lista.length+')',fil==='todos',function(){setFil('todos');}),Object.keys(EST).map(function(k){return cnt[k]?Chip(EST[k][0]+' ('+cnt[k]+')',fil===k,function(){setFil(k);}):null;})),
      h('div',{className:'pv-row'},h('input',{className:'pv-in',placeholder:'Buscar',value:q,onChange:function(e){setQ(e.target.value);},style:{width:180}}),h('button',{type:'button',className:'pv-btn p',onClick:function(){setEd({});}},'+ Nuevo producto'))),
    ver.length?h('div',{className:'pv-grid'},ver.map(function(x){var cal=calidadFicha(Object.assign({},x,{fotos:Array.isArray(x.fotos)&&x.fotos.length?x.fotos:(x.foto_url?[x.foto_url]:[])}));
      return h('button',{key:x.id,type:'button',className:'pv-card',onClick:function(){setEd(x);}},
        h('div',{className:'pv-card-img'},okUrl(x.foto_url)?h('img',{src:x.foto_url,alt:''}):h('div',{className:'pv-noimg big'},'Sin foto'),h('div',{className:'pv-card-pill'},Pill(x.estado_publicacion))),
        h('div',{className:'pv-card-b'},h('b',null,x.nombre),h('div',{className:'pv-row-between'},h('span',{className:'pv-precio'},$$(x.precio)),h('small',{style:{color:(+x.stock_disponible||0)<=(+x.stock_minimo||2)?C.ambar:C.sub}},num(x.stock_disponible)+' en stock')),
          h('div',{className:'pv-row-between'},h('small',{className:'pv-dim'},num(x.vistas)+' visitas'),h('small',{style:{color:cal.score>=80?C.verde:cal.score>=70?C.ambar:C.rojo}},'Ficha '+cal.score)),
          x.estado_publicacion==='rechazado'&&x.motivo_rechazo?h('small',{style:{color:C.rojo}},x.motivo_rechazo):null));})):h(Caja,null,h('div',{className:'pv-vacio'},lista.length?'No hay productos con ese filtro.':'Todavía no tienes productos. Crea el primero: sube fotos con tu celular y el estudio de imagen te ayuda con la ficha.')),
    ed?h(Editor,{prod:ed.id?ed:null,vend:p.vend,rubros:p.rubros,cfg:p.cfg,aceptoNormas:!!p.vend.acepto_normas_at,toast:p.toast,onClose:function(){setEd(null);},onSaved:function(){setEd(null);setRec(rec+1);p.recargar();}}):null);}

// ── PEDIDOS ──
function Pedidos(p){var _v=useState('30'),per=_v[0],setPer=_v[1];var _l=useState(null),l=_l[0],setL=_l[1];var rg=rango(per);
  useEffect(function(){setL(null);db.rpc('vend_pedidos',{p_desde:rg[0],p_hasta:rg[1]}).then(function(r){setL(r.data||[]);});},[per]);
  function est(x){if(x.cancelado)return ['Cancelado',C.rojo];if(x.estado_pago==='pendiente')return ['Esperando pago',C.ambar];if(x.entregado_at)return ['Entregado',C.verde];if(x.envio_estado==='en_ruta')return ['En ruta',C.azul];if(x.envio)return ['En bodega TransPgso',C.ambar];return ['Preparar para retiro',C.oro];}
  return h('div',{className:'pv-col'},h(Periodo,{v:per,set:setPer}),
    !l?h('div',{className:'pv-cargando'},'Cargando pedidos…'):!l.length?h(Caja,null,h('div',{className:'pv-vacio'},'Sin pedidos en el período.')):
    l.map(function(x){var e=est(x);var tot=0,com=0;(x.items||[]).forEach(function(i){tot+=+i.subtotal||0;com+=+i.comision||0;});
      return h(Caja,{key:x.pedido,className:'pv-ped'},
        h('div',{className:'pv-row-between'},h('div',null,h('b',null,'Pedido #'+x.pedido),h('small',{className:'pv-dim'},' · '+new Date(x.creado).toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' · '+tit(x.comprador)+' · '+tit(x.comuna||''))),
          h('span',{className:'pv-pill',style:{color:e[1],borderColor:e[1]+'66',background:e[1]+'1a'}},e[0])),
        (x.items||[]).map(function(i,k){return h('div',{key:k,className:'pv-line'},h('span',null,num(i.cantidad)+' × '+i.producto),h('b',null,$$(i.subtotal)));}),
        h('div',{className:'pv-line tot'},h('span',null,'Recibes (después de comisión '+$$(com)+')'),h('b',{style:{color:C.verde}},$$(tot-com))),
        x.envio?h('small',{className:'pv-dim'},'Seguimiento TransPgso: '+x.envio+(x.entregado_at?' · entregado '+dmy(String(x.entregado_at).slice(0,10)):'')):null,
        x.calificacion?h('small',null,'★'.repeat(x.calificacion)+' '+(x.comentario||'')):null);}));}

// ── FINANZAS ──
function Finanzas(p){var _l=useState(null),l=_l[0],setL=_l[1];var _dd=useState(null),dd=_dd[0],setDd=_dd[1];var d=dd||{};
  useEffect(function(){if(!dd){var rg=rango('30');db.rpc('vend_dashboard',{p_desde:rg[0],p_hasta:rg[1]}).then(function(r){if(r.data)setDd(r.data);});}},[]);var s=d.saldo||{};var cfg=p.cfg||{};var vend=p.vend;
  useEffect(function(){db.from('market_liquidaciones').select('*').eq('vendedor_id',vend.id).order('desde',{ascending:false}).limit(52).then(function(r){setL(r.data||[]);});},[]);
  var k=d.kpi||{};var ventasMes=k.ventas||0;var pctC=+cfg.pct_comision||vend.comision_pct||12,pctP=+cfg.pct_pro||6,cuota=+cfg.cuota_pro||29990;
  var costoC=ventasMes*pctC/100,costoP=cuota+ventasMes*pctP/100;var eq=pctC>pctP?Math.round(cuota/((pctC-pctP)/100)):null;
  return h('div',{className:'pv-col'},
    h('div',{className:'pv-kpis'},Kpi('Disponible para liquidar',$$(s.disponible),'entregado hace '+(s.dias_liberacion||7)+' días o más',C.verde),Kpi('Por liberar',$$(s.por_liberar),s.proxima_liberacion?'próxima liberación '+dmy(String(s.proxima_liberacion).slice(0,10)):null,C.ambar),
      Kpi('En camino',$$(s.en_transito),'pedidos pagados aún no entregados',C.azul),Kpi('Tu plan',vend.plan==='pro'?'Pro':'Comisión',vend.plan==='pro'?$$(vend.cuota_mensual)+' al mes + '+Math.min(vend.comision_pct,pctP)+'%':vend.comision_pct+'% por venta',C.oro)),
    h(Caja,null,Tit('Cómo y cuándo recibes tu dinero'),
      h('ol',{className:'pv-ol'},h('li',null,'El comprador paga a TransPgso (transferencia o Mercado Pago).'),h('li',null,'TransPgso retira tu producto o lo llevas a la bodega, y lo entrega con su flota.'),
        h('li',null,'Desde la entrega corren '+(s.dias_liberacion||7)+' días para devoluciones o reclamos (derecho a retracto y garantía).'),h('li',null,'Cada lunes se arma la liquidación de lo liberado y se transfiere a tu cuenta, descontando la comisión'+(vend.plan==='pro'?' y la cuota del plan':'')+'.'),
        h('li',null,'Tú emites la boleta o factura del producto al comprador. TransPgso factura su comisión y el envío.'))),
    h(Caja,null,Tit('¿Qué plan te conviene?','Con tus ventas de los últimos 30 días: '+$$(ventasMes)),
      h('div',{className:'pv-planes'},
        h('div',{className:'pv-plan'+(vend.plan!=='pro'?' on':'')},h('b',null,'Comisión'),h('span',null,pctC+'% por venta, sin cuota'),h('em',null,'Te costaría '+$$(costoC)+' al mes')),
        h('div',{className:'pv-plan'+(vend.plan==='pro'?' on':'')},h('b',null,'Pro'),h('span',null,$$(cuota)+' al mes + '+pctP+'% por venta'),h('em',null,'Te costaría '+$$(costoP)+' al mes'))),
      eq?h('small',{className:'pv-dim'},'El plan Pro conviene cuando vendes más de '+$$(eq)+' al mes. '+(ventasMes>eq?'Con tus ventas actuales te conviene Pro: pídelo a TransPgso.':'Por ahora te conviene el plan Comisión.')):null),
    h(Caja,null,Tit('Liquidaciones','Una por semana'),
      !l?h('div',{className:'pv-cargando'},'Cargando…'):!l.length?h('div',{className:'pv-vacio'},'Aún no hay liquidaciones.'):
      h('div',{className:'pv-tabla-w'},h('table',{className:'pv-tabla'},h('thead',null,h('tr',null,['Semana','Ventas','Comisión','Cuota','Ajuste','Recibes','Estado'].map(function(t){return h('th',{key:t},t);}))),
        h('tbody',null,l.map(function(x){return h('tr',{key:x.id},h('td',null,dmy(x.desde)+' al '+dmy(x.hasta)),h('td',null,$$(x.ventas)),h('td',null,'-'+$$(x.comision)),h('td',null,x.cuota?'-'+$$(x.cuota):'—'),h('td',null,x.ajuste?$$(x.ajuste)+(x.ajuste_nota?' ('+x.ajuste_nota+')':''):'—'),
          h('td',{style:{fontWeight:800}},$$(x.neto)),h('td',null,x.estado==='pagada'?h('span',{style:{color:C.verde}},'Pagada '+dmy(String(x.pagado_at||'').slice(0,10))):h('span',{style:{color:C.ambar}},'Por pagar')));}))))));}

// ── CALCULADORA ──
function Calculadora(p){var vend=p.vend;var _s=useState({costo:'',margen:30,precio:'',meta:500000,desc:10,iva:false}),s=_s[0],setS=_s[1];function set(k,v){var n=Object.assign({},s);n[k]=v;setS(n);}
  var com=vend.plan==='pro'?Math.min(vend.comision_pct,(p.cfg&&p.cfg.pct_pro)||6):vend.comision_pct;
  var sug=precioParaMargen(s.costo,com,s.margen,s.iva);var precio=+s.precio||sug||0;var dg=desglose(precio,com,s.costo,s.iva);
  var precioOf=Math.round(precio*(1-(+s.desc||0)/100));var dgOf=desglose(precioOf,com,s.costo,s.iva);var extraUnid=dgOf.ganancia>0&&dg.ganancia>0?Math.ceil(dg.ganancia/dgOf.ganancia*100-100):null;
  var unidMeta=dg.ganancia>0?Math.ceil((+s.meta||0)/dg.ganancia):null;
  var f=function(k,l,ph,suf){return h('label',{className:'pv-lab'},h('span',null,l),h('div',{className:'pv-row'},h('input',{className:'pv-in',type:'number',value:s[k],placeholder:ph,onChange:function(e){set(k,e.target.value);}}),suf?h('small',null,suf):null));};
  return h('div',{className:'pv-g2'},
    h(Caja,null,Tit('Precio ideal','Cuánto cobrar para ganar lo que quieres'),
      h('div',{className:'pv-form'},f('costo','Tu costo por unidad','5000'),f('margen','Margen que quieres ganar','30','%'),f('precio','Precio que piensas cobrar (opcional)','—'),
        h('label',{className:'pv-tog s2'},h('input',{type:'checkbox',checked:s.iva,onChange:function(e){set('iva',e.target.checked);}}),'Emito boleta o factura afecta a IVA')),
      h('div',{className:'pv-big'},h('span',null,'Precio sugerido (IVA incluido)'),h('b',null,sug?$$(sug):'—')),
      [['Precio de venta',dg.precio],['Comisión TransPgso ('+com+'%)',-dg.com],s.iva?['IVA al SII',-dg.iva]:null,['Tu costo',-dg.costo]].filter(Boolean).map(function(x){return h('div',{key:x[0],className:'pv-line'},h('span',null,x[0]),h('b',null,$$(x[1])));}),
      h('div',{className:'pv-line tot'},h('span',null,'Ganancia por unidad'),h('b',{style:{color:dg.ganancia>0?C.verde:C.rojo}},$$(dg.ganancia)+' ('+Math.round(dg.margen*1000)/10+'%)'))),
    h('div',{className:'pv-col'},
      h(Caja,null,Tit('¿Me conviene una oferta?'),f('desc','Descuento','10','%'),
        h('div',{className:'pv-line'},h('span',null,'Precio en oferta'),h('b',null,$$(precioOf))),h('div',{className:'pv-line'},h('span',null,'Ganancia por unidad en oferta'),h('b',{style:{color:dgOf.ganancia>0?C.verde:C.rojo}},$$(dgOf.ganancia))),
        h('small',{className:'pv-dim'},extraUnid!=null?'Para ganar lo mismo necesitas vender '+extraUnid+'% más unidades.':'Con ese descuento pierdes plata en cada venta.')),
      h(Caja,null,Tit('Meta del mes'),f('meta','Ganancia que quieres este mes','500000'),
        h('div',{className:'pv-big'},h('span',null,'Unidades que tienes que vender'),h('b',null,unidMeta?num(unidMeta):'—')),
        unidMeta?h('small',{className:'pv-dim'},'Unas '+Math.ceil(unidMeta/26)+' por día hábil. Con tu conversión actual necesitas cerca de '+num(Math.ceil(unidMeta/Math.max(0.01,((p.dash&&p.dash.kpi&&p.dash.kpi.vistas)?(p.dash.kpi.pedidos/p.dash.kpi.vistas):0.02))))+' visitas.'):null)));}

// ── MI TIENDA ──
function MiTienda(p){var vend=p.vend;var _f=useState(Object.assign({},vend)),f=_f[0],setF=_f[1];var _b=useState(false),busy=_b[0],setBusy=_b[1];var fileRef=useRef(null);
  function set(k,v){var n=Object.assign({},f);n[k]=v;setF(n);}
  async function guardar(){setBusy(true);var campos=['nombre_tienda','razon_social','rut','giro','email','telefono','direccion_retiro','comuna_retiro','banco','tipo_cuenta','n_cuenta','titular','rut_titular','logo_url','descripcion'];var row={};campos.forEach(function(k){row[k]=f[k]||null;});
    var r=await db.from('market_vendedores').update(row).eq('id',vend.id);setBusy(false);if(r.error)p.toast('No se pudo guardar: '+r.error.message);else{p.toast('Datos guardados');p.recargar();}}
  async function logo(e){var fl=e.target.files[0];e.target.value='';if(!fl)return;setBusy(true);try{var u=await subirFoto(vend.id,fl);set('logo_url',u);}catch(er){p.toast('No se pudo subir: '+(er.message||er));}setBusy(false);}
  var inp=function(k,l,ph,cls,dis){return h('label',{className:'pv-lab'+(cls?' '+cls:'')},h('span',null,l),h('input',{className:'pv-in',value:f[k]||'',placeholder:ph||'',disabled:!!dis,onChange:function(e){set(k,e.target.value);}}));};
  return h('div',{className:'pv-col'},
    h(Caja,null,Tit('Tu tienda','Así te ven los compradores'),
      h('div',{className:'pv-row',style:{alignItems:'center',gap:16,marginBottom:12}},h('div',{className:'pv-logo'},okUrl(f.logo_url)?h('img',{src:f.logo_url,alt:''}):h('span',null,String(f.nombre_tienda||'?').slice(0,1))),
        h('button',{type:'button',className:'pv-btn',onClick:function(){fileRef.current&&fileRef.current.click();}},'Cambiar logo'),h('input',{ref:fileRef,type:'file',accept:'image/*',style:{display:'none'},onChange:logo})),
      h('div',{className:'pv-form'},inp('nombre_tienda','Nombre de la tienda'),inp('razon_social','Razón social'),inp('rut','RUT de la empresa','12.345.678-9',null,!!vend.rut),inp('giro','Giro'),inp('email','Correo de contacto'),inp('telefono','Teléfono'),
        h('label',{className:'pv-lab s2'},h('span',null,'Descripción de la tienda'),h('textarea',{className:'pv-in',rows:3,value:f.descripcion||'',onChange:function(e){set('descripcion',e.target.value);}})))),
    h(Caja,null,Tit('Retiro de productos','Dónde pasa TransPgso a buscar tus ventas'),h('div',{className:'pv-form'},inp('direccion_retiro','Dirección de retiro','Calle y número',null),inp('comuna_retiro','Comuna'))),
    h(Caja,null,Tit('Cuenta para tus liquidaciones','Debe estar a nombre de la empresa o del titular registrado'),
      h('div',{className:'pv-form'},inp('banco','Banco'),inp('tipo_cuenta','Tipo de cuenta','Corriente / Vista / Ahorro'),inp('n_cuenta','Número de cuenta'),inp('titular','Titular'),inp('rut_titular','RUT del titular'))),
    h('div',{className:'pv-row-between'},h('small',{className:'pv-dim'},'Plan, comisión y estado de la tienda los define TransPgso.'),h('button',{type:'button',className:'pv-btn p',disabled:busy,onClick:guardar},busy?'Guardando…':'Guardar datos')));}

// ── NORMAS ──
var NORMAS=[
  ['Precio y publicación','El precio publicado es el precio final con IVA incluido, en pesos chilenos. El costo del envío lo calcula TransPgso y se muestra antes de pagar. No se pueden publicar precios "antes" que nunca existieron.'],
  ['Información veraz','La ficha debe describir el producto tal como es: marca, modelo, estado (nuevo, usado o reacondicionado), medidas, contenido de la caja. Las fotos, incluidas las mejoradas en el estudio de imagen, deben mostrar fielmente el producto que se entrega.'],
  ['Garantía legal de 6 meses','Todo producto nuevo tiene garantía legal de 6 meses desde que se recibe. Si falla, el comprador elige entre cambio, reparación o devolución del dinero. El vendedor responde por esa garantía.'],
  ['Derecho a retracto de 10 días','En compras por internet el comprador puede arrepentirse dentro de 10 días desde que recibe el producto, salvo excepciones (perecibles, productos personalizados o de uso personal). El producto debe volver sin uso y con su embalaje.'],
  ['Boleta o factura','El vendedor emite la boleta o factura de su producto al comprador. TransPgso factura solo su comisión y el servicio de envío.'],
  ['Productos prohibidos','No se pueden vender: armas, municiones y réplicas; fuegos artificiales; medicamentos y productos con promesas de curación; tabaco y vapeadores; bebidas alcohólicas; drogas; animales vivos; falsificaciones o réplicas de marca; inhibidores de señal; artículos de espionaje; frutas y hortalizas; cualquier producto ilegal o robado.'],
  ['Productos que requieren certificación','Artículos eléctricos, a gas y juguetes eléctricos deben tener la certificación de la SEC y su etiquetado. Se indica el código del sello en la ficha.'],
  ['Propiedad intelectual','Solo se publican marcas originales y fotos propias o creadas en el estudio de imagen del portal. No se usan fotos de otras tiendas ni logos de marcas que no se venden.'],
  ['Preparación y retiro','Cada venta debe quedar lista para retiro el mismo día hábil o el siguiente, embalada y rotulada con el número de pedido. El stock publicado debe ser real: vender sin stock afecta la salud de la tienda.'],
  ['Pagos y liquidaciones','El comprador paga a TransPgso. El dinero se libera 7 días después de la entrega y se liquida cada semana, descontando la comisión del plan. Los reclamos y devoluciones del período se descuentan de la liquidación.'],
  ['Revisión y suspensión','TransPgso revisa cada producto antes de publicarlo y puede rechazarlo o pausarlo. Incumplir estas normas, tener muchas cancelaciones o reclamos puede suspender la tienda.']];
function Normas(p){var vend=p.vend;var _b=useState(false),busy=_b[0],setBusy=_b[1];
  async function aceptar(){setBusy(true);var r=await db.from('market_vendedores').update({acepto_normas_at:new Date().toISOString()}).eq('id',vend.id);setBusy(false);if(r.error)p.toast('Error: '+r.error.message);else{p.toast('Normas aceptadas');p.recargar();}}
  return h('div',{className:'pv-col'},h(Caja,null,Tit('Normas de Pgso Market','Basadas en la Ley del Consumidor (19.496) y la Ley Pro Consumidor (21.398)'),
      NORMAS.map(function(n,i){return h('div',{key:i,className:'pv-norma'},h('b',null,(i+1)+'. '+n[0]),h('p',null,n[1]));}),
      h('div',{className:'pv-fuentes'},'Fuentes: ',h('a',{href:'https://www.sernac.cl/portal/604/w3-propertyname-786.html',target:'_blank',rel:'noopener noreferrer'},'SERNAC, Ley Pro Consumidor'),' · ',h('a',{href:'https://www.mercadolibre.cl/seguro_publicacion.html',target:'_blank',rel:'noopener noreferrer'},'buenas prácticas de publicación'))),
    vend.acepto_normas_at?h(Caja,null,h('div',{style:{color:C.verde,fontWeight:800}},'Aceptaste las normas el '+new Date(vend.acepto_normas_at).toLocaleDateString('es-CL'))):
      h(Caja,null,h('div',{className:'pv-row-between'},h('span',null,'Para publicar productos debes aceptar estas normas.'),h('button',{type:'button',className:'pv-btn p',disabled:busy,onClick:aceptar},busy?'Guardando…':'Acepto las normas'))));}

var CSS='.pv-app{min-height:100vh;background:radial-gradient(1200px 600px at 80% -10%,rgba(232,199,102,.14),transparent 60%),radial-gradient(900px 500px at -10% 10%,rgba(127,178,255,.08),transparent 60%),'+C.bg+';color:'+C.txt+';font-family:"DM Sans",system-ui,sans-serif}'+
'.pv-top{position:sticky;top:0;z-index:50;background:rgba(15,18,11,.82);backdrop-filter:blur(14px);border-bottom:1px solid rgba(232,199,102,.25);padding-top:env(safe-area-inset-top)}'+
'.pv-top-in{max-width:1240px;margin:0 auto;padding:10px max(16px,env(safe-area-inset-left));display:flex;align-items:center;gap:12px}'+
'.pv-brand{margin-right:auto;line-height:1.05}.pv-brand b{font-family:"Bebas Neue",sans-serif;font-size:25px;letter-spacing:2.4px;color:'+C.oro+'}.pv-brand span{display:block;font-size:11px;letter-spacing:1.6px;color:'+C.sub+';text-transform:uppercase}'+
'.pv-tabs{max-width:1240px;margin:0 auto;padding:0 max(16px,env(safe-area-inset-left)) 10px;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}.pv-tabs::-webkit-scrollbar{display:none}'+
'.pv-main{max-width:1240px;margin:0 auto;padding:18px max(16px,env(safe-area-inset-left)) 60px}'+
'.pv-chip{padding:8px 14px;border-radius:999px;border:1px solid '+C.bd+';background:rgba(255,255,255,.04);color:'+C.txt+';font:800 12.5px "DM Sans",sans-serif;cursor:pointer;white-space:nowrap;transition:all .15s}.pv-chip:hover{border-color:rgba(232,199,102,.5)}.pv-chip.on{background:'+C.oro+';border-color:'+C.oro+';color:#1a1d13}'+
'.pv-chips{display:flex;gap:6px;flex-wrap:wrap}.pv-col{display:flex;flex-direction:column;gap:14px}.pv-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.pv-row-between{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}'+
'.pv-caja{background:linear-gradient(180deg,'+C.panel2+','+C.panel+');border:1px solid '+C.bd+';border-radius:18px;padding:16px 18px;box-shadow:0 14px 30px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.05);min-width:0}'+
'.pv-tit{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:12px}.pv-tit h3{margin:0;font-family:"Bebas Neue",sans-serif;font-size:21px;letter-spacing:1.3px;color:#fff;font-weight:400}.pv-tit p{margin:2px 0 0;font-size:12px;color:'+C.sub+'}'+
'.pv-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.pv-kpi{background:linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:1px solid '+C.bd+';border-radius:16px;padding:12px 14px;min-width:0}'+
'.pv-kpi>span{display:block;font-size:10.5px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:'+C.sub+'}.pv-kpi>b{display:block;font-family:"Bebas Neue",sans-serif;font-size:30px;letter-spacing:.5px;font-weight:400;line-height:1.1;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'.pv-kpi-s{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:2px}.pv-kpi-s small{font-size:11px;color:'+C.dim+'}.pv-delta{font-size:11px;font-weight:800;padding:1px 7px;border-radius:999px}.pv-delta.up{background:rgba(95,207,146,.15);color:'+C.verde+'}.pv-delta.down{background:rgba(255,127,110,.15);color:'+C.rojo+'}'+
'.pv-g2{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:14px}.pv-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}'+
'.pv-spark{width:100%;height:150px;display:block}.pv-eje{display:flex;justify-content:space-between;font-size:11px;color:'+C.dim+'}'+
'.pv-salud-in{display:flex;gap:16px;align-items:center}.pv-salud-t b{display:block;font-size:16px}.pv-salud-t small{color:'+C.sub+'}.pv-anillo{display:flex;flex-direction:column;align-items:center}'+
'.pv-alerta{display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:rgba(255,255,255,.03);border:1px solid '+C.bd+';border-radius:12px;padding:10px 12px;margin-top:6px;color:'+C.txt+';font:600 13px "DM Sans",sans-serif;cursor:pointer}.pv-alerta i{width:8px;height:8px;border-radius:50%;flex:none}.pv-alerta span{flex:1}.pv-alerta em{font-style:normal;color:'+C.oro+';font-size:12px;font-weight:800}'+
'.pv-saldo>div{display:flex;flex-direction:column;padding:8px 0;border-top:1px solid '+C.bd+'}.pv-saldo>div:first-child{border-top:none}.pv-saldo span{font-size:12px;color:'+C.sub+'}.pv-saldo b{font-family:"Bebas Neue",sans-serif;font-size:26px;font-weight:400}.pv-saldo small{font-size:11px;color:'+C.dim+'}'+
'.pv-barra{display:flex;height:12px;border-radius:999px;overflow:hidden;background:rgba(255,255,255,.06);margin-bottom:10px}.pv-ley{display:flex;align-items:center;gap:8px;font-size:12.5px;padding:3px 0}.pv-ley i{width:9px;height:9px;border-radius:3px}.pv-ley span{flex:1;color:'+C.sub+'}'+
'.pv-hbar{display:grid;grid-template-columns:110px 1fr auto;gap:8px;align-items:center;font-size:12.5px;padding:3px 0}.pv-hbar span{color:'+C.sub+';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pv-hbar div{height:8px;background:rgba(255,255,255,.06);border-radius:999px;overflow:hidden}.pv-hbar i{display:block;height:100%;background:linear-gradient(90deg,'+C.oro2+','+C.oro+');border-radius:999px}'+
'.pv-tabla-w{overflow-x:auto}.pv-tabla{width:100%;border-collapse:collapse;font-size:12.5px}.pv-tabla th{text-align:left;font-size:10.5px;letter-spacing:1px;text-transform:uppercase;color:'+C.oro+';padding:8px;border-bottom:1px solid rgba(232,199,102,.25);white-space:nowrap}.pv-tabla td{padding:8px;border-bottom:1px solid '+C.bd+';white-space:nowrap}'+
'.pv-tabla tr,.pv-tabla tbody tr,.pv-tabla thead tr{background:transparent!important}.pv-tabla td{background:transparent!important;color:'+C.txt+'}.pv-tabla tbody tr:hover td{background:rgba(232,199,102,.06)!important}.pv-tabla thead th{background:transparent!important}'+
'.pv-prod{display:flex;align-items:center;gap:8px;min-width:180px;white-space:normal}.pv-prod img,.pv-noimg{width:36px;height:36px;border-radius:8px;object-fit:cover;background:rgba(255,255,255,.06);flex:none}'+
'.pv-pill{display:inline-block;font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;border:1px solid;white-space:nowrap}'+
'.pv-resena{display:grid;grid-template-columns:90px 1fr auto;gap:10px;font-size:13px;padding:7px 0;border-top:1px solid '+C.bd+'}.pv-resena b{color:'+C.oro+';letter-spacing:1px}.pv-resena small{color:'+C.dim+'}'+
'.pv-vacio,.pv-cargando{color:'+C.sub+';padding:14px 4px;font-size:13px}.pv-err{color:'+C.rojo+';font-weight:800}.pv-dim{color:'+C.dim+'}'+
'.pv-btn{border:1px solid rgba(232,199,102,.4);background:rgba(255,255,255,.05);color:'+C.txt+';border-radius:11px;padding:9px 14px;font:800 13px "DM Sans",sans-serif;cursor:pointer;transition:all .15s}.pv-btn:hover{border-color:'+C.oro+'}.pv-btn:disabled{opacity:.45;cursor:default}'+
'.pv-btn.p{background:linear-gradient(135deg,#f3d77e,'+C.oro2+');color:#1a1d13;border-color:transparent}.pv-btn.rojo{border-color:rgba(255,127,110,.5);color:'+C.rojo+'}.pv-btn.ia{background:linear-gradient(135deg,rgba(199,155,255,.22),rgba(127,178,255,.18));border-color:rgba(199,155,255,.5)}'+
'.pv-in{width:100%;box-sizing:border-box;padding:9px 11px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(0,0,0,.28);color:'+C.txt+';font:500 13.5px "DM Sans",sans-serif;outline:none;color-scheme:dark}.pv-in:focus{border-color:'+C.oro+'}.pv-in:disabled{opacity:.6}'+
'.pv-form{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pv-form .s2{grid-column:1 / -1}.pv-lab{display:flex;flex-direction:column;gap:4px;min-width:0}.pv-lab>span{font-size:11px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:'+C.sub+'}.pv-lab small{font-size:11px;color:'+C.dim+'}'+
'.pv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}.pv-card{text-align:left;padding:0;border-radius:16px;overflow:hidden;border:1px solid '+C.bd+';background:'+C.panel+';color:'+C.txt+';cursor:pointer;font-family:inherit;transition:transform .15s,border-color .15s}.pv-card:hover{transform:translateY(-2px);border-color:rgba(232,199,102,.45)}'+
'.pv-card-img{position:relative;aspect-ratio:1/1;background:#fff}.pv-card-img img{width:100%;height:100%;object-fit:contain}.pv-card-pill{position:absolute;top:8px;left:8px}.pv-card-pill .pv-pill{background:rgba(15,18,11,.85)!important}.pv-noimg.big{width:100%;height:100%;border-radius:0;display:flex;align-items:center;justify-content:center;color:'+C.dim+';background:rgba(255,255,255,.04)}'+
'.pv-card-b{padding:10px 12px;display:flex;flex-direction:column;gap:4px}.pv-card-b b{font-size:13.5px;line-height:1.3}.pv-precio{font-family:"Bebas Neue",sans-serif;font-size:22px;color:'+C.oro+'}'+
'.pv-modal{position:fixed;inset:0;z-index:200;background:rgba(5,7,3,.72);backdrop-filter:blur(6px);display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:20px 12px}'+
'.pv-modal-in{width:min(1120px,100%);background:linear-gradient(180deg,#232818,#171a11);border:1px solid rgba(232,199,102,.3);border-radius:20px;box-shadow:0 30px 80px rgba(0,0,0,.6)}'+
'.pv-modal-h{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:16px 20px;border-bottom:1px solid '+C.bd+'}.pv-modal-h h3{margin:0 0 4px;font-family:"Bebas Neue",sans-serif;font-size:26px;letter-spacing:1.4px;font-weight:400}'+
'.pv-modal-f{display:flex;justify-content:space-between;gap:10px;padding:14px 20px;border-top:1px solid '+C.bd+';position:sticky;bottom:0;background:#171a11;border-radius:0 0 20px 20px;flex-wrap:wrap}'+
'.pv-x{background:none;border:1px solid '+C.bd+';color:'+C.sub+';border-radius:10px;padding:7px 12px;cursor:pointer;font:700 12px "DM Sans",sans-serif}'+
'.pv-ed{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:18px;padding:16px 20px}.pv-ed-side{display:flex;flex-direction:column;gap:12px}'+
'.pv-sec{font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:'+C.oro+';margin:16px 0 8px}.pv-sec:first-child{margin-top:0}'+
'.pv-fotos{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}.pv-foto{position:relative;aspect-ratio:1/1;border-radius:12px;overflow:hidden;background:#fff;border:2px solid transparent}.pv-foto.prin{border-color:'+C.oro+'}.pv-foto img{width:100%;height:100%;object-fit:contain}'+
'.pv-foto em{position:absolute;top:4px;left:4px;font-style:normal;font-size:10px;font-weight:800;background:'+C.oro+';color:#1a1d13;padding:2px 6px;border-radius:6px}.pv-foto-acc{position:absolute;inset:auto 0 0 0;display:flex;gap:2px;opacity:0;transition:opacity .15s}.pv-foto:hover .pv-foto-acc{opacity:1}'+
'.pv-foto-acc button{flex:1;border:none;background:rgba(15,18,11,.85);color:#fff;font:700 10.5px "DM Sans",sans-serif;padding:5px 2px;cursor:pointer}.pv-foto-add{aspect-ratio:1/1;border-radius:12px;border:2px dashed rgba(232,199,102,.45);background:rgba(232,199,102,.05);color:'+C.oro+';font:800 13px "DM Sans",sans-serif;cursor:pointer}'+
'.pv-ia{margin-top:12px;padding:12px 14px;border-radius:14px;background:linear-gradient(135deg,rgba(199,155,255,.12),rgba(127,178,255,.08));border:1px solid rgba(199,155,255,.3)}.pv-ia-h{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.pv-ia-h small{color:'+C.sub+'}.pv-ia p{margin:4px 0 8px;font-size:12.5px;color:'+C.sub+'}'+
'.pv-ia-b{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.pv-ia-b button{border:1px solid rgba(199,155,255,.4);background:rgba(15,18,11,.5);color:'+C.txt+';border-radius:10px;padding:8px 6px;font:700 12px "DM Sans",sans-serif;cursor:pointer}.pv-ia-b button:disabled{opacity:.45;cursor:default}'+
'.pv-ia-res{padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(199,155,255,.3);font-size:13px}.pv-ia-res p{color:'+C.sub+';white-space:pre-wrap}.pv-ia-res ul{margin:6px 0;padding-left:18px;color:'+C.sub+'}'+
'.pv-aviso{margin:10px 20px 0;padding:10px 12px;border-radius:12px;background:rgba(242,180,90,.12);border:1px solid rgba(242,180,90,.4);color:#f7d9a6;font-size:12.5px}.pv-aviso.azul{background:rgba(127,178,255,.1);border-color:rgba(127,178,255,.35);color:#c9dcff}.pv-ia-res .pv-aviso{margin:8px 0}'+
'.pv-side-card{padding:14px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid '+C.bd+';display:flex;flex-direction:column;gap:6px}.pv-side-card.rojo{border-color:rgba(255,127,110,.45);background:rgba(255,127,110,.07)}.pv-side-card.verde{border-color:rgba(95,207,146,.35);background:rgba(95,207,146,.06)}'+
'.pv-score{font-family:"Bebas Neue",sans-serif;font-size:30px}.pv-prog{height:7px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden}.pv-prog i{display:block;height:100%;border-radius:999px}'+
'.pv-check{display:flex;gap:8px;align-items:center;font-size:12.5px;color:'+C.sub+'}.pv-check i{width:16px;height:16px;border-radius:5px;border:1px solid rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-style:normal;font-size:11px;font-weight:900;flex:none}.pv-check.ok{color:'+C.txt+'}.pv-check.ok i{background:'+C.verde+';border-color:'+C.verde+';color:#0f120b}'+
'.pv-ale{font-size:12.5px;color:#ffc2b8;padding-left:10px;border-left:2px solid '+C.rojo+'}.pv-line{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:4px 0;color:'+C.sub+'}.pv-line b{color:'+C.txt+'}.pv-line.tot{border-top:1px solid '+C.bd+';margin-top:4px;padding-top:8px;color:'+C.txt+';font-weight:800}'+
'.pv-tog{display:flex;gap:8px;align-items:center;font-size:12.5px;color:'+C.sub+';cursor:pointer}.pv-tog input{accent-color:'+C.oro+';width:16px;height:16px}'+
'.pv-ped .pv-line{border-top:1px dashed '+C.bd+'}.pv-ol{margin:0;padding-left:20px;color:'+C.sub+';font-size:13.5px;line-height:1.7}'+
'.pv-planes{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:8px}.pv-plan{padding:14px;border-radius:14px;border:1px solid '+C.bd+';background:rgba(255,255,255,.03);display:flex;flex-direction:column;gap:3px}.pv-plan.on{border-color:'+C.oro+';background:rgba(232,199,102,.08)}.pv-plan b{font-family:"Bebas Neue",sans-serif;font-size:22px;font-weight:400;letter-spacing:1px;color:'+C.oro+'}.pv-plan span{font-size:13px}.pv-plan em{font-style:normal;font-size:12px;color:'+C.sub+'}'+
'.pv-big{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:12px 14px;margin:12px 0 6px;border-radius:12px;background:rgba(232,199,102,.08);border:1px solid rgba(232,199,102,.3)}.pv-big span{font-size:12.5px;color:'+C.sub+'}.pv-big b{font-family:"Bebas Neue",sans-serif;font-size:32px;font-weight:400;color:'+C.oro+'}'+
'.pv-logo{width:72px;height:72px;border-radius:18px;overflow:hidden;background:rgba(232,199,102,.12);display:flex;align-items:center;justify-content:center;font-family:"Bebas Neue",sans-serif;font-size:36px;color:'+C.oro+'}.pv-logo img{width:100%;height:100%;object-fit:cover}'+
'.pv-norma{padding:10px 0;border-top:1px solid '+C.bd+'}.pv-norma b{font-size:14px}.pv-norma p{margin:4px 0 0;font-size:13px;color:'+C.sub+';line-height:1.55}.pv-fuentes{margin-top:10px;font-size:12px;color:'+C.dim+'}.pv-fuentes a{color:'+C.oro+'}'+
'.pv-gate{max-width:560px;margin:60px auto;text-align:center}'+
'@media (max-width:980px){.pv-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.pv-g2,.pv-g3{grid-template-columns:minmax(0,1fr)}.pv-ed{grid-template-columns:minmax(0,1fr)}}'+
'@media (max-width:620px){.pv-form{grid-template-columns:1fr}.pv-ia-b{grid-template-columns:1fr 1fr}.pv-planes{grid-template-columns:1fr}.pv-kpi>b{font-size:25px}.pv-hbar{grid-template-columns:86px 1fr auto}}';

function VendedorApp(props){var usuario=props.usuario||{};
  var _v=useState(null),vend=_v[0],setVend=_v[1];var _e=useState(''),err=_e[0],setErr=_e[1];var _t=useState(function(){try{return localStorage.getItem('pv_tab')||'inicio';}catch(e){return 'inicio';}}),tab=_t[0],setTab=_t[1];
  var _r=useState([]),rubros=_r[0],setRubros=_r[1];var _c=useState({}),cfg=_c[0],setCfg=_c[1];var _rc=useState(0),rec=_rc[0],setRec=_rc[1];var _d=useState(null),dash=_d[0],setDash=_d[1];var _ts=useState(''),toastMsg=_ts[0],setToastMsg=_ts[1];
  useEffect(function(){if(!document.getElementById('pv-css')){var s=document.createElement('style');s.id='pv-css';s.textContent=CSS;document.head.appendChild(s);}},[]);
  useEffect(function(){db.rpc('mi_vendedor_id').then(function(r){if(r.error){setErr(r.error.message);return;}if(!r.data){setErr('Tu usuario no tiene una tienda asignada o la tienda está suspendida. Contacta a TransPgso.');return;}
      db.from('market_vendedores').select('*').eq('id',r.data).single().then(function(x){if(x.error)setErr(x.error.message);else setVend(x.data);});});
    db.from('rubros').select('id,nombre').eq('activo',true).order('orden').then(function(r){setRubros(r.data||[]);});
    db.from('configuracion').select('valor').eq('clave','market_planes').maybeSingle().then(function(r){if(r.data)setCfg(r.data.valor||{});});},[rec]);
  useEffect(function(){if(!toastMsg)return;var t=setTimeout(function(){setToastMsg('');},3600);return function(){clearTimeout(t);};},[toastMsg]);
  function ir(t){setTab(t);try{localStorage.setItem('pv_tab',t);}catch(e){}window.scrollTo({top:0});}
  var toast=function(m){setToastMsg(m);};var recargar=function(){setRec(function(x){return x+1;});};
  var TABS=[['inicio','Inicio'],['productos','Productos'],['pedidos','Pedidos'],['finanzas','Finanzas'],['calc','Calculadora'],['tienda','Mi tienda'],['normas','Normas']];
  return h('div',{className:'pv-app'},
    h('div',{className:'pv-top'},h('div',{className:'pv-top-in'},h('div',{className:'pv-brand'},h('b',null,'PGSO MARKET'),h('span',null,'Portal vendedor'+(vend?' · '+vend.nombre_tienda:''))),
        h('button',{type:'button',className:'pv-x',onClick:props.onLogout},'Salir')),
      vend?h('div',{className:'pv-tabs'},TABS.map(function(t){return Chip(t[1],tab===t[0],function(){ir(t[0]);});})):null),
    h('div',{className:'pv-main'},
      err?h(Caja,{className:'pv-gate'},h('div',{className:'pv-err'},err)):!vend?h('div',{className:'pv-cargando'},'Cargando…'):
      tab==='productos'?h(Productos,{vend:vend,rubros:rubros,cfg:cfg,toast:toast,recargar:recargar}):
      tab==='pedidos'?h(Pedidos,{vend:vend}):
      tab==='finanzas'?h(Finanzas,{vend:vend,cfg:cfg,dash:dash}):
      tab==='calc'?h(Calculadora,{vend:vend,cfg:cfg,dash:dash}):
      tab==='tienda'?h(MiTienda,{vend:vend,toast:toast,recargar:recargar}):
      tab==='normas'?h(Normas,{vend:vend,toast:toast,recargar:recargar}):
      h(Inicio,{vend:vend,ir:ir,recarga:rec,onData:setDash})),
    toastMsg?h('div',{style:{position:'fixed',left:'50%',bottom:'calc(20px + env(safe-area-inset-bottom))',transform:'translateX(-50%)',zIndex:300,background:'#2b2e20',color:'#fff',border:'1px solid '+C.oro,borderRadius:12,padding:'11px 16px',fontWeight:700,fontSize:13.5,boxShadow:'0 12px 30px rgba(0,0,0,.5)',maxWidth:'90vw'}},toastMsg):null);}
window.VendedorApp=VendedorApp;
window.__pv={calidadFicha:calidadFicha,alertasLegales:alertasLegales,desglose:desglose,precioParaMargen:precioParaMargen};
})();
