// Seguimiento en vivo (23-12-2026). Operaciones → Seguimiento en vivo.
// Un solo lugar para ver quién necesita atención, su ruta, las fotos de cada entrega y resolverlo sin cambiar de sección.
// Datos: RPC seguimiento_vivo(día), seguimiento_todos(día) y seguimiento_mensajero(día, mensajero). Mismas reglas que KPI Mensajeros "Hoy en vivo"
// (meta 22:00, 10 puntos de tolerancia, detenido = 45 min sin movimiento, sin GPS = 5 min).
// Para gestionar reutiliza lo que ya existe: ficha de Envíos (soloFicha), firma de Firmas Operadores y Reportar de Operaciones.
(function(){
var R=React,h=R.createElement,useState=R.useState,useEffect=R.useEffect,useMemo=R.useMemo,useRef=R.useRef;
var A=window.__app||{},db=A.db;
var EXCLUIR={'ALEJANDRO PADRINO':1,'ELY MENSAJERO':1,'FERNANDOCHECK':1,'FERNANDO CHECK':1,'TODO ENVIO':1,'SIN MENSAJERO':1};
var PARTIDA=13; // antes de esta hora, quien no ha gestionado nada todavía no parte: no se marca detenido ni sin GPS
var META=22,TOL=10,DETENIDO=45,GPS_MIN=5,PAG=12;
var RO='#ff8378',AM='#f2b45a',VE='#6fdca1',MO='#b59bf0',OR='#e8c766',GR='#b9b698';
function norm(s){return String(s||'').toUpperCase().replace(/,/g,' ').replace(/\s+/g,' ').trim();}
function tit(s){return String(s||'').toLowerCase().replace(/(^|[\s(-])\S/g,function(m){return m.toUpperCase();});}
function hoyCL(){return A.fechaHoyCL?A.fechaHoyCL():new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function addD(s,n){var d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function minCL(d){var p=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit',hour12:false}).format(d).split(':');return (+p[0]%24)*60+(+p[1]);}
function hora(d){return d?new Intl.DateTimeFormat('es-CL',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(d)):'—';}
function fechaLarga(s){return tit(new Intl.DateTimeFormat('es-CL',{timeZone:'UTC',weekday:'long'}).format(new Date(s+'T12:00:00Z')))+' '+new Intl.DateTimeFormat('es-CL',{timeZone:'UTC',day:'numeric',month:'long'}).format(new Date(s+'T12:00:00Z'));}
function dur(m){return m<60?m+' min':Math.floor(m/60)+' h '+(m%60)+' min';}
function fmt(n){return Math.round(+n||0).toLocaleString('es-CL');}
function pl(n,a,b){return fmt(n)+' '+(n===1?a:b);}
function acc(k){try{return !!(window.__acc&&window.__acc(k));}catch(e){return false;}}
function yo(){return (A.perfil&&A.perfil.nombre)||(window.__app.perfil&&window.__app.perfil.nombre)||'Admin';}
function ficha(){try{return window.__gestionFicha?window.__gestionFicha():null;}catch(e){return null;}}
function carga(k,src){return window.loadScriptOnce(k,src).catch(function(e){if(window.__moduleLoaders)window.__moduleLoaders[k]=null;throw e;});}
function cargarThree(){if(window.THREE)return Promise.resolve(window.THREE);if(window.__threeP)return window.__threeP;
  window.__threeP=new Promise(function(ok,no){var s=document.createElement('script');s.src='vendor/three-0.149.0.min.js';s.onload=function(){window.THREE?ok(window.THREE):no(new Error('three'));};s.onerror=function(){window.__threeP=null;no(new Error('three'));};document.head.appendChild(s);});return window.__threeP;}
function esVideo(u){return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(u||'');}
function esUrl(u){return /^(https?:|data:image|data:video|blob:)/i.test(String(u||''));}
function telOk(t){var d=String(t||'').replace(/\D/g,'');if(d.length===9&&d[0]==='9')d='56'+d;return /^569\d{8}$/.test(d)?'+'+d:null;}
function telVer(t){var d=String(t||'').replace(/\D/g,'').replace(/^56/,'');return d.length===9?d[0]+' '+d.slice(1,5)+' '+d.slice(5):t;}

// ── Señales por las que una entrega se debe mirar ──
function motivos(p){var L=[],s=p.senales||[],d=p.auto&&p.auto.d||{};
  if(s.indexOf('sin_respaldo')>=0)L.push('Se cerró como '+(p.estado_final||'')+' sin ninguna foto');
  if(s.indexOf('pocas_fotos')>=0)L.push(p.nf?'Tiene solo '+p.nf+' foto, el mínimo son 2':'Se entregó sin fotos');
  if(s.indexOf('lejos')>=0)L.push('Se marcó a '+fmt(p.dist)+' m de la dirección');
  if(s.indexOf('rafaga')>=0)L.push('Cerró 5 o más entregas en 3 minutos en direcciones distintas');
  if(s.indexOf('fotos_mala')>=0)L.push('Fotos rechazadas en la revisión: '+(d.resumen||'no prueban la entrega'));
  if(s.indexOf('fotos_dudosa')>=0)L.push('Fotos incompletas: '+(d.resumen||'conviene mirarlas'));
  return L;}
function nombre(p){return tit(p.destinatario)||tit(p.direccion)||p.codigo||'Falta general';}
function lugar(p){return [p.destinatario?p.direccion:'',tit(p.comuna)].filter(Boolean).join(', ')||(p.direccion||p.codigo?'Sin comuna':'');}
function abierto(p){return (p.senales||[]).length>0&&!p.rev&&!p.rep;}
var EST_TXT={en_ruta:['En ruta','#e8b84a'],entregado:['Entregado','#4fd694'],reprogramado:['Reprogramado','#c58ae6'],cancelado:['Cancelado','#ff7168'],en_bodega_fecha:['Bodega por fecha','#86abf7'],en_bodega_cancelado:['Cancelado en bodega','#ef9550'],retorno:['Retorno','#cda571'],siniestro:['Siniestro','#ff8450'],en_bodega:['En bodega','#6cc2e4']};
var EST_SOL={en_ruta:'#e8b84a',entregado:'#36c47f',reprogramado:'#b06ad6',cancelado:'#e0473f',en_bodega:'#4aa3c8',en_bodega_fecha:'#5b8def',retorno:'#a07a4a',en_bodega_cancelado:'#d8782a',siniestro:'#ff5a1f'};
var EST_ORD=['en_ruta','entregado','reprogramado','cancelado','en_bodega_fecha','en_bodega_cancelado','retorno','siniestro'];
var EST_C={en_ruta:'en ruta',entregado:'entregados',reprogramado:'reprogramados',cancelado:'cancelados',en_bodega_fecha:'en bodega por fecha',en_bodega_cancelado:'cancelados en bodega',retorno:'en retorno',siniestro:'siniestro',en_bodega:'en bodega'};
var EST_1={reprogramado:'reprogramado',cancelado:'cancelado',en_bodega_cancelado:'cancelado en bodega'};
function estC(e,n){return (n===1&&EST_1[e])||EST_C[e]||estN(e)[0].toLowerCase();}
function suma(o){return Object.keys(o||{}).reduce(function(a,k){return a+o[k];},0);}
// Comentario que dejó el mensajero (sin las notas que escribe el sistema).
function comentario(p){var n=String(p.nota_final||'').replace(/\(registro recuperado[^)]*\)/i,'').trim();return n&&!/^(Colecta|Retiro masivo|Cargado|Asignad|Asignación|Importado|Escaneo|Auto-asignado|Cambio|Estado cambiado|Actualizado|Comuna marcada|Ingresado por|Reprogramado por fecha)/i.test(n)?n:'';}
function estN(e){return EST_TXT[e]||[tit(String(e||'').replace(/_/g,' ')),GR];}
function estTxt(p){return estN(p.estado_final||'en_ruta');}

var CSS='.sv{color:#f1ecda;font-size:14.5px;line-height:1.42}.sv *{box-sizing:border-box}.sv button,.svm button{font-family:inherit}'+
'.sv .cj,.svm .cj{border-radius:20px;background:radial-gradient(120% 170% at 12% 0%,#3b402c 0%,#23271a 48%,#14170f 100%);border:1px solid rgba(200,168,75,.34);box-shadow:0 14px 30px rgba(20,22,15,.2),inset 0 1px 0 rgba(255,255,255,.08);padding:18px;min-width:0}'+
'.sv-h1{font:400 34px/1 "Bebas Neue";letter-spacing:1.5px;color:#fff}.sv-h2{font:400 25px/1.08 "Bebas Neue";letter-spacing:.9px;color:#fff;overflow-wrap:anywhere}.sv-h3{font-weight:700;font-size:14.5px;color:#e8c766;margin:17px 0 8px}.sv-s{font-size:13px;color:rgba(233,228,210,.76)}'+
'.sv-b{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:38px;border:1px solid rgba(232,199,102,.42);background:rgba(255,255,255,.05);color:#f1ecda;border-radius:10px;padding:7px 14px;font-weight:700;font-size:13.5px;cursor:pointer;text-decoration:none;white-space:nowrap;transition:background .15s,transform .1s}.sv-b:hover{background:rgba(255,255,255,.11)}.sv-b:active{transform:translateY(1px)}.sv-b:disabled{opacity:.45;cursor:default}.sv-b.p{background:linear-gradient(180deg,#f0d27a,#c8a84b);color:#1a1d13;border-color:#c8a84b;box-shadow:0 3px 0 #7d6526}.sv-b.r{background:#c94d41;border-color:#c94d41;color:#fff}.sv-b.on{background:#e8c766;color:#1a1d13;border-color:#e8c766}'+
'.sv button:focus-visible,.svm button:focus-visible,.sv a:focus-visible,.sv input:focus-visible,.svm textarea:focus-visible{outline:2px solid #ffe59a;outline-offset:2px}'+
'.sv-al{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}.sv-a{display:flex;align-items:center;gap:12px;text-align:left;border-radius:15px;border:1px solid rgba(232,199,102,.24);background:linear-gradient(170deg,#383d2b,#22261a);padding:10px 16px;box-shadow:0 5px 0 #0f120b;color:#f1ecda;cursor:pointer;transition:transform .12s,box-shadow .12s}.sv-a:hover{transform:translateY(-2px)}.sv-a b{font:400 36px/1 "Bebas Neue"}.sv-a span{font-weight:700;font-size:14px;line-height:1.2}.sv-a.on{border-color:#e8c766;box-shadow:0 5px 0 #7d6526;transform:translateY(2px)}'+
'.sv-g{display:grid;grid-template-columns:304px minmax(0,1fr);gap:15px;align-items:start}.sv-g.con{grid-template-columns:304px minmax(0,1fr) minmax(330px,400px)}'+
'.sv-lista{max-height:calc(100vh - 150px);overflow-y:auto;scrollbar-width:thin;scrollbar-color:#6a6b4b transparent;overscroll-behavior:contain}.sv-me{display:flex;width:100%;gap:12px;align-items:center;padding:9px 10px;border-radius:14px;border:1px solid transparent;background:none;color:inherit;text-align:left;cursor:pointer}.sv-me:hover{background:rgba(255,255,255,.05)}.sv-me.on{background:rgba(232,199,102,.13);border-color:#e8c766}.sv-me b{font-size:15px;display:block}.sv-me i{font-style:normal;font-weight:700;font-size:13px;display:block;margin-top:1px}'+
'.sv-esc{position:relative;height:318px;border-radius:15px;overflow:hidden;background:#1a1d13;border:1px solid rgba(255,255,255,.07)}.sv-esc>div{position:absolute;inset:0}.sv3-c{pointer-events:none;overflow:hidden}.sv3-r{position:absolute;left:0;top:0;padding:4px 10px 5px;border-radius:9px;background:rgba(16,18,11,.88);font-size:12.5px;line-height:1.25;white-space:nowrap;max-width:240px}.sv3-r b{display:block;color:#fff;overflow:hidden;text-overflow:ellipsis}.sv3-r span{color:var(--c);font-weight:700}'+
'.sv-pq{border-radius:15px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.045);padding:13px;display:grid;gap:10px;cursor:pointer;text-align:left;color:inherit}.sv-pq:hover{border-color:rgba(232,199,102,.45)}.sv-pq.on{border-color:#e8c766;background:rgba(232,199,102,.09)}.sv-pq b{font-size:15px}'+
'.sv-fs{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px}.sv-f{height:82px;border-radius:9px;overflow:hidden;border:0;padding:0;background:#0e100a;cursor:zoom-in;position:relative;width:100%}.sv-f img,.sv-f video{width:100%;height:100%;object-fit:cover;display:block}.sv-f span{position:absolute;left:0;right:0;bottom:0;padding:9px 7px 4px;font-size:11.5px;font-weight:700;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.75));text-align:left}.sv-f.g{height:118px}'+
'.sv-av{border-radius:12px;padding:10px 12px;font-size:13.5px;background:rgba(242,180,90,.13)}.sv-av.ro{background:rgba(255,131,120,.13)}.sv-av p{margin:0 0 3px}.sv-av p:last-child{margin:0}'+
'.sv-fi{display:flex;flex-wrap:wrap;gap:8px}.sv-in{width:100%;min-height:42px;border:1px solid rgba(232,199,102,.38);background:rgba(0,0,0,.28);border-radius:11px;padding:9px 13px;color:#fff;font:inherit;outline:none}.sv-in::placeholder{color:rgba(233,228,210,.6)}.sv-in option,.sv-in optgroup{color:#222;background:#fff}'+
'.sv-hi{display:grid;gap:7px;font-size:13.5px}.sv-hi b{color:#e8c766;margin-right:7px}.sv-ba{position:relative;height:13px;border-radius:9px;background:rgba(255,255,255,.1)}.sv-ba>i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#3fae76,#6fdca1);transition:width .8s}.sv-ba>u{position:absolute;top:-6px;width:3px;height:25px;margin-left:-1px;background:#ffe59a;border-radius:2px}'+
'.sv-le{display:flex;gap:6px 18px;flex-wrap:wrap;font-size:13px;color:rgba(233,228,210,.8);margin:9px 0 14px}.sv-le i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}'+
'.sv-at{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:11px 0;border-top:1px solid rgba(255,255,255,.09)}.sv-at:first-child{border-top:0}'+
'.sv3-r em{display:block;font-style:normal;color:#e9e4d2;font-size:12px}.sv3-n{position:absolute;left:0;top:0;text-align:center;line-height:1.25;color:#f1ecda;white-space:nowrap;overflow:hidden}.sv3-n b{display:block;font-size:12px;overflow:hidden;text-overflow:ellipsis}.sv3-n span{display:block;font-size:11.5px;color:rgba(233,228,210,.75)}.sv3-n:hover b{color:#e8c766}.sv-qd{display:flex;flex-wrap:wrap;gap:2px 9px;font-size:12.5px;margin-top:2px}.sv-qd span{white-space:nowrap}.sv-qd i{display:inline-block!important;width:9px;height:9px;border-radius:3px;margin:0 5px 0 0!important}.sv-dm{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:9px;margin:4px 0 14px}.sv-dm .sv-d b{font-size:29px}.sv-ho{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px;color:rgba(233,228,210,.8);margin:0 0 14px}.sv-ho b{color:#fff}.sv-esc.gr{height:clamp(520px,74vh,780px)}'+
'.sv-ds{display:grid;grid-template-columns:repeat(auto-fit,minmax(136px,1fr));gap:10px}.sv-d{position:relative;overflow:hidden;text-align:left;border-radius:14px;border:1px solid rgba(255,255,255,.1);background:linear-gradient(170deg,#383d2b,#22261a);padding:11px 14px 13px;box-shadow:0 4px 0 #0f120b;color:#f1ecda;cursor:pointer;transition:transform .12s,border-color .2s}.sv-d:hover{transform:translateY(-2px)}.sv-d b{display:block;font:400 35px/1 "Bebas Neue";color:var(--c)}.sv-d span{display:block;font-weight:700;font-size:13.5px;line-height:1.2;margin-top:3px}.sv-d small{font-size:12.5px;color:rgba(233,228,210,.72)}.sv-d>i{position:absolute;left:0;bottom:0;height:4px;background:var(--c);transition:width .8s}.sv-d.on{border-color:var(--c);transform:translateY(2px);box-shadow:0 2px 0 #0f120b}.sv-d.go{animation:svGo 1.3s ease-out}@keyframes svGo{0%{border-color:var(--c);background-color:#565c3f}100%{border-color:rgba(255,255,255,.1)}}'+
'.sv-av2{display:flex;flex-wrap:wrap;gap:9px;align-items:center}.sv-c{display:inline-flex;align-items:center;gap:8px;min-height:38px;border-radius:11px;border:1px solid rgba(43,46,32,.22);background:#2b2f21;color:#f1ecda;padding:6px 14px;font-weight:700;font-size:13.5px;cursor:pointer}.sv-c b{font:400 21px/1 "Bebas Neue"}.sv-c:hover{background:#383d2b}.sv-c.on{background:#e8c766;color:#1a1d13;border-color:#c8a84b}.sv-c.on b{color:#1a1d13!important}'+
'.sv-st{display:flex;height:13px;border-radius:8px;overflow:hidden;background:rgba(255,255,255,.1)}.sv-st i{display:block;height:100%;transition:width .8s}'+
'.sv-fl{display:grid;grid-template-columns:minmax(0,1.4fr) 112px minmax(0,1fr) minmax(0,1.1fr) auto;gap:12px;align-items:center;width:100%;text-align:left;background:none;border:0;border-top:1px solid rgba(255,255,255,.08);color:inherit;padding:10px 8px;cursor:pointer;font-size:14px}.sv-fl:hover,.sv-fl.on{background:rgba(232,199,102,.1)}.sv-fl>*{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
'.sv-2d{display:flex;align-items:flex-end;gap:4px;padding:14px;overflow-x:auto;height:100%}.sv-2d button{flex:1 0 15px;border:0;border-radius:4px 4px 0 0;padding:0;cursor:pointer;background:rgba(255,255,255,.09);height:100%;display:flex;align-items:flex-end}.sv-2d button i{display:block;width:100%;border-radius:4px 4px 0 0}'+
'.sv-bus{position:relative}.sv-res{position:absolute;z-index:30;left:0;right:0;top:46px;border-radius:13px;background:#1d2015;border:1px solid #c8a84b;box-shadow:0 16px 34px rgba(0,0,0,.45);overflow:hidden}.sv-res button{display:block;width:100%;text-align:left;border:0;border-top:1px solid rgba(255,255,255,.08);background:none;color:#f1ecda;padding:10px 13px;cursor:pointer;font-size:13.5px}.sv-res button:hover{background:rgba(232,199,102,.14)}.sv-res button:first-child{border-top:0}'+
'.svm{position:fixed;inset:0;z-index:1200;background:rgba(14,16,10,.82);display:flex;align-items:center;justify-content:center;padding:18px;color:#f1ecda;font-size:14.5px;line-height:1.42}.svm *{box-sizing:border-box}.svm .cj{max-height:92vh;overflow-y:auto;width:min(560px,100%)}.svm .cj.an{width:min(1180px,100%)}'+
'.svm-r{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:18px}.svm-g{height:min(64vh,620px);border-radius:14px;background:#0b0d08;display:flex;align-items:center;justify-content:center;overflow:hidden}.svm-g img,.svm-g video{max-width:100%;max-height:100%;object-fit:contain}.sv-k{display:inline-block;min-width:20px;padding:0 5px;border-radius:5px;background:rgba(0,0,0,.28);font-size:11.5px;text-align:center}'+
'@media(max-width:1280px){.sv-g.con{grid-template-columns:280px minmax(0,1fr)}.sv-g.con>.sv-der{grid-column:2}.sv-g{grid-template-columns:280px minmax(0,1fr)}}'+
'@media(max-width:899px){.sv-ds{grid-template-columns:1fr 1fr 1fr;gap:8px}.sv-d{padding:9px 10px 12px}.sv-d b{font-size:28px}.sv-d span{font-size:12.5px}.sv-esc.gr{height:430px}.sv3-n b{font-size:10px}.sv3-n span{font-size:9.5px}.sv-c{padding:5px 11px}.sv-fl{grid-template-columns:minmax(0,1fr) auto;gap:3px 10px}.sv-g,.sv-g.con{grid-template-columns:minmax(0,1fr)}.sv-g.con>.sv-der{grid-column:1}.sv-al{grid-template-columns:1fr 1fr;gap:9px}.sv-a{padding:8px 12px;gap:9px}.sv-a b{font-size:29px}.sv-a span{font-size:13px}.sv-a:last-child{grid-column:1/-1}.sv .cj{padding:14px;border-radius:17px}.sv-h1{font-size:29px}.sv-esc{height:290px}.sv-lista{max-height:none}.sv-b{min-height:42px}.svm{padding:8px}.svm-r{grid-template-columns:minmax(0,1fr)}.svm-g{height:46vh}.sv-k{display:none}.sv-tapa{flex:1}}'+
'@media(prefers-reduced-motion:reduce){.sv *{transition:none!important}}';

function Btn(t,f,c,o){return h('button',Object.assign({type:'button',className:'sv-b '+(c||''),onClick:function(e){e.stopPropagation();f(e);}},o||{}),t);}
function Aro(p){var t=50,r=21,L=2*Math.PI*r,v=Math.max(0,Math.min(100,p.v));return h('svg',{width:t,height:t,style:{flex:'none'},'aria-hidden':true},h('circle',{cx:25,cy:25,r:r,fill:'none',stroke:'rgba(255,255,255,.12)',strokeWidth:5}),
  v>0&&h('circle',{cx:25,cy:25,r:r,fill:'none',stroke:p.c,strokeWidth:5,strokeLinecap:'round',strokeDasharray:(L*v/100)+' '+L,transform:'rotate(-90 25 25)'}),h('text',{x:25,y:30.5,textAnchor:'middle',fill:'#fff',style:{font:'400 16px "Bebas Neue"'}},(v>99&&v<100?99:Math.round(v))+'%'));}
function Foto(p){var u=p.u;if(!esUrl(u))return null;return h('button',{type:'button',className:'sv-f'+(p.g?' g':''),'aria-label':'Ampliar '+(p.t||'foto'),onClick:function(e){e.stopPropagation();p.onClick&&p.onClick();}},esVideo(u)?h('video',{src:u,muted:true,preload:'metadata'}):h('img',{src:u,loading:'lazy',alt:p.t||'Foto de la entrega',onLoad:function(e){var i=e.target;if(i.naturalHeight>i.naturalWidth*1.75)i.style.objectPosition='50% 9%';}}),p.t&&h('span',null,p.t));}

// ── Escena 3D (si el equipo no puede, muestra barras) ──
function Escena(p){
  var ref=useRef(null),capa=useRef(null),E=useRef(null),vivo=useRef({}),prev=useRef('');vivo.current=p;var _f=useState(false),falla=_f[0],setFalla=_f[1];
  useEffect(function(){if(falla)return;var ok=true;
    Promise.all([cargarThree(),carga('cc3d-motor','modules/centro-3d-motor.js'),carga('seguimiento-3d','modules/seguimiento-3d.js')]).then(function(){
      if(!ok||!ref.current)return;ref.current.parentNode.style.height='';var prevAnt=prev.current;var bs=String(p.clave).split('#')[0],ui={rapido:prevAnt===bs,nombre:function(n){return tit(n);},onSel:function(k,m){vivo.current.onSel(k,m);},onGrupo:function(m){vivo.current.onGrupo&&vivo.current.onGrupo(m);},sel:function(){return vivo.current.sel;},onLost:function(){if(ok)setFalla(true);}};
      prev.current=bs;try{E.current=window.__seg3d[p.modo](window.THREE,ref.current,capa.current,vivo.current.datos,ui);window.__svE=E.current;}catch(e){console.warn('[seguimiento] sin 3D',e);if(ref.current)ref.current.innerHTML='';setFalla(true);}
    }).catch(function(e){console.warn('[seguimiento] sin 3D',e);if(ok)setFalla(true);});
    return function(){ok=false;if(E.current){try{E.current.destroy();}catch(e){}E.current=null;}if(capa.current)capa.current.innerHTML='';};},[p.clave,falla]);
  useEffect(function(){if(E.current)E.current.actualizar(p.datos);},[p.datos]);
  if(falla){var L=p.modo==='todos'?[]:p.modo==='flota'?p.datos.map(function(d){return {k:d.k,a:d.p,c:{mal:RO,med:AM,ok:VE,fin:VE}[d.color],t:d.nombre+' '+Math.round(d.p)+'%'};}):p.datos.paq.map(function(d){return {k:d.k,a:d.e==='en_ruta'?30:75,c:EST_SOL[d.e]||GR,t:d.t+' '+d.k+' '+d.s};});
    if(p.modo==='todos')return h('div',{className:'sv-esc gr',style:{overflowY:'auto',padding:10}},h('div',{style:{position:'static',display:'flex',flexWrap:'wrap',gap:3}},p.datos.paq.map(function(d){return h('button',{key:d.k,type:'button',title:d.t+' '+d.k+' '+d.s,'aria-label':d.k,onClick:function(){p.onSel(d.k,d.men);},style:{width:13,height:13,border:0,borderRadius:3,padding:0,cursor:'pointer',background:EST_SOL[d.e]||GR,opacity:!p.datos.est||p.datos.est===d.e||(p.datos.est==='mirar'&&d.f)?1:.15}});})));
    return h('div',{className:'sv-esc'},h('div',{className:'sv-2d'},L.map(function(x){return h('button',{key:x.k,type:'button',title:x.t,'aria-label':x.t,onClick:function(){p.onSel(x.k);},style:p.sel===x.k?{outline:'2px solid #ffe59a'}:null},h('i',{style:{height:Math.max(3,x.a)+'%',background:x.c}}));})));}
  return h('div',{className:'sv-esc'+(p.modo==='todos'?' gr':''),role:'img','aria-label':p.rotulo},h('div',{ref:ref}),h('div',{ref:capa,className:'sv3-c'}));
}

function Capa(p){useEffect(function(){function k(e){if(e.key==='Escape')p.onClose();}window.addEventListener('keydown',k);return function(){window.removeEventListener('keydown',k);};});
  return ReactDOM.createPortal(h('div',{className:'svm',role:'dialog','aria-modal':true,onClick:function(e){if(e.target===e.currentTarget)p.onClose();}},h('div',{className:'cj'+(p.ancho?' an':'')},p.children)),document.body);}

// ── Ver fotos en grande ──
function Visor(p){var _i=useState(p.i||0),i=_i[0],setI=_i[1],L=p.fotos;
  useEffect(function(){function k(e){if(e.key==='ArrowRight')setI(function(x){return Math.min(L.length-1,x+1);});if(e.key==='ArrowLeft')setI(function(x){return Math.max(0,x-1);});}window.addEventListener('keydown',k);return function(){window.removeEventListener('keydown',k);};},[]);
  return h(Capa,{ancho:true,onClose:p.onClose},h('div',{style:{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',marginBottom:12}},h('div',{className:'sv-h2'},L[i].t+' ('+(i+1)+' de '+L.length+')'),Btn('Cerrar',p.onClose)),
    h('div',{className:'svm-g'},esVideo(L[i].u)?h('video',{src:L[i].u,controls:true}):h('img',{src:L[i].u,alt:L[i].t})),h('div',{className:'sv-fi',style:{marginTop:12,justifyContent:'center'}},Btn('Anterior',function(){setI(Math.max(0,i-1));},'',{disabled:i===0}),Btn('Siguiente',function(){setI(Math.min(L.length-1,i+1));},'',{disabled:i===L.length-1})));}

// ── Revisión rápida: una por una, con teclado ──
function Rapida(p){
  var _c=useState(p.items.map(function(x){return x.codigo||('f'+x.falta.id);})),cola=_c[0];var _i=useState(0),i=_i[0],setI=_i[1];var _f=useState(0),fi=_f[0],setF=_f[1];var _o=useState(false),oc=_o[0],setOc=_o[1];var _h=useState(0),hechas=_h[0],setH=_h[1];
  var ini=useRef(p.items);var x=ini.current[i],fin=i>=ini.current.length;
  function sig(){setF(0);setI(function(v){return v+1;});}
  function hacer(f){if(oc||!x)return;setOc(true);Promise.resolve(f(x)).then(function(ok){setOc(false);if(ok){setH(function(v){return v+1;});sig();}},function(){setOc(false);});}
  var ref=useRef({});ref.current={hacer:hacer,x:x,oc:oc,fin:fin,p:p};
  useEffect(function(){function k(e){var c=ref.current;if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName||'')||c.fin||c.oc||c.p.bloqueo())return;
    if(e.key==='1'){e.preventDefault();c.hacer(c.p.onBien);}else if(e.key==='2'){e.preventDefault();c.hacer(c.p.onMal);}else if(e.key==='3'){e.preventDefault();sig();}else if(e.key==='ArrowRight')setF(function(v){return v+1;});else if(e.key==='ArrowLeft')setF(function(v){return v-1;});}
    window.addEventListener('keydown',k);return function(){window.removeEventListener('keydown',k);};},[]);
  if(fin)return h(Capa,{onClose:p.onClose},h('div',{className:'sv-h2'},'Listo, no queda ninguna'),h('p',{style:{margin:'8px 0 16px'}},'Revisaste '+pl(hechas,'entrega','entregas')+' de '+tit(p.mensajero)+(ini.current.length>hechas?' y dejaste '+pl(ini.current.length-hechas,'pendiente','pendientes')+' para después.':'.')),Btn('Volver',p.onClose,'p'));
  var L=p.fotosDe(x);L=L.filter(function(f){return f.t!=='Etiqueta';}).concat(L.filter(function(f){return f.t==='Etiqueta';}));var n=L.length,j=n?((fi%n)+n)%n:0,falta=x.falta;
  return h(Capa,{ancho:true,onClose:p.onClose},
    h('div',{style:{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center',marginBottom:12}},h('div',null,h('div',{className:'sv-h2'},'Revisión rápida, '+(i+1)+' de '+ini.current.length),h('div',{className:'sv-s'},tit(p.mensajero))),Btn('Cerrar',p.onClose)),
    h('div',{className:'svm-r'},h('div',null,h('div',{className:'svm-g'},n?(esVideo(L[j].u)?h('video',{key:L[j].u,src:L[j].u,controls:true}):h('img',{key:L[j].u,src:L[j].u,alt:L[j].t})):h('div',{style:{padding:30,textAlign:'center'}},'Esta gestión no tiene fotos.')),
      n>1&&h('div',{className:'sv-fs',style:{marginTop:10}},L.map(function(f,q){return h('div',{key:q,style:{borderRadius:11,outline:q===j?'2px solid #e8c766':'none'}},h(Foto,{u:f.u,t:f.t,onClick:function(){setF(q);}}));}))),
      h('div',null,h('div',{className:'sv-h2'},nombre(x)),h('div',{className:'sv-s'},lugar(x)),h('div',{className:'sv-s',style:{marginTop:4}},[x.codigo,x.cliente,x.estado_final&&estTxt(x)[0]+' '+hora(x.ts_final)].filter(Boolean).join(' · ')),
        x.indicacion&&h('div',{className:'sv-s',style:{marginTop:8}},h('b',null,'Indicación: '),x.indicacion),
        h('div',{className:'sv-av',style:{margin:'14px 0'}},falta?h(R.Fragment,null,h('p',null,h('b',null,falta.motivo)),falta.comentario&&h('p',null,falta.comentario)):null,motivos(x).map(function(m){return h('p',{key:m},m);})),
        h('div',{style:{display:'grid',gap:9}},
          Btn([falta?'Descartar, está bien':'Está bien',h('span',{key:'k',className:'sv-k'},'1')],function(){hacer(p.onBien);},'p',{disabled:oc}),
          Btn([falta?'Confirmar falta':'Reportar falta',h('span',{key:'k',className:'sv-k'},'2')],function(){hacer(p.onMal);},'r',{disabled:oc}),
          Btn(['Dejar para después',h('span',{key:'k',className:'sv-k'},'3')],sig,'',{disabled:oc}),
          x.codigo&&p.onGestionar&&Btn('Abrir y gestionar el envío',function(){p.onGestionar(x.codigo);})))));
}

function SeguimientoVivo(props){
  var toast=props.toast||function(){};
  var _d=useState(hoyCL()),dia=_d[0],setDia=_d[1];var _r=useState(null),res=_r[0],setRes=_r[1];var _e=useState(''),err=_e[0],setErr=_e[1];var _u=useState(null),ult=_u[0],setUlt=_u[1];
  var _s=useState(null),sel=_s[0],setSel=_s[1];var _dt=useState(null),det=_dt[0],setDet=_dt[1];var _tb=useState('todo'),tab=_tb[0],setTab=_tb[1];var _p=useState(null),pk=_p[0],setPk=_p[1];var _n=useState(PAG),lim=_n[0],setLim=_n[1];
  var _f=useState(null),filtro=_f[0],setFiltro=_f[1];var _q=useState(''),q=_q[0],setQ=_q[1];var _qr=useState(null),qr=_qr[0],setQr=_qr[1];var _k=useState(0),setTick=_k[1];
  var _m=useState(null),modal=_m[0],setModal=_m[1];var _v=useState(null),visor=_v[0],setVisor=_v[1];var _g=useState(null),gest=_g[0],setGest=_g[1];var _fr=useState(null),firma=_fr[0],setFirma=_fr[1];var _rp=useState(null),rep=_rp[0],setRep=_rp[1];var _fa=useState(null),fal=_fa[0],setFal=_fa[1];
  var _to=useState(null),tod=_to[0],setTod=_to[1];var _es=useState(null),est=_es[0],setEst=_es[1];var _pm=useState(null),pkM=_pm[0],setPkM=_pm[1];
  var _vt=useState(function(){try{return localStorage.getItem('sv_vista')==='mens'?'mens':'env';}catch(e){return 'env';}}),vt=_vt[0],setVt0=_vt[1];function setVt(v){setVt0(v);try{localStorage.setItem('sv_vista',v);}catch(e){}}
  var _cl=useState(''),cli=_cl[0],setCli=_cl[1];var _or=useState('urg'),ord=_or[0],setOrd=_or[1];var _kf=useState(null),kfi=_kf[0],setKfi=_kf[1];
  var quien=sel||pkM;
  var _mo=useState(function(){return window.innerWidth<900;}),movil=_mo[0],setMovil=_mo[1];var tope=useRef(null),selR=useRef(null);selR.current=quien;var verTod=useRef(false);verTod.current=(!sel&&vt==='env')||!!cli;var diaR=useRef(dia);diaR.current=dia;
  var esHoy=dia===hoyCL();
  var puedeEnvio=!!(ficha()&&ficha().puede),puedeFirmar=acc('firmas'),puedeReportar=acc('incidencias')||acc('firmas-vivo')||acc('firmas'),puedeAvisar=acc('comunicados');

  function cargar(){var d=diaR.current;return db.rpc('seguimiento_vivo',{p_dia:d}).then(function(r){if(d!==diaR.current)return;if(r.error){setErr(r.error.message);return;}setErr('');setRes(r.data);setUlt(new Date());},function(e){setErr(String(e&&e.message||e));});}
  function cargarDet(){var m=selR.current,d=diaR.current;if(!m)return Promise.resolve();return db.rpc('seguimiento_mensajero',{p_dia:d,p_mensajero:m}).then(function(r){if(m!==selR.current||d!==diaR.current)return;if(r.error){toast('No se pudo cargar la ruta: '+r.error.message);return;}setDet(r.data);},function(){});}
  function cargarTodos(){if(!verTod.current)return;var d=diaR.current;db.rpc('seguimiento_todos',{p_dia:d}).then(function(r){if(d!==diaR.current)return;if(r.error){toast('No se pudieron cargar los envíos: '+r.error.message);return;}setTod(r.data);},function(){});}
  function todo(){cargar();cargarDet();cargarTodos();}
  useEffect(function(){setRes(null);cargar();if(!esHoy)return;var iv=A.intervaloVisible;if(iv)return iv(todo,30000,['envios','reportes_operador','entregas_revisadas'],10000);var id=setInterval(function(){if(!document.hidden)todo();},30000);return function(){clearInterval(id);};},[dia]);
  useEffect(function(){setLim(PAG);setTab('todo');},[sel,dia]);
  useEffect(function(){setDet(null);cargarDet();},[quien,dia]);
  useEffect(function(){setLim(PAG);},[est]);
  useEffect(function(){if(verTod.current&&(!tod||tod.dia!==dia||sel===null))cargarTodos();},[sel,dia,vt,cli]);
  useEffect(function(){var t=setInterval(function(){if(!document.hidden)setTick(function(x){return x+1;});},20000);function rz(){setMovil(window.innerWidth<900);}window.addEventListener('resize',rz);return function(){clearInterval(t);window.removeEventListener('resize',rz);};},[]);
  function arriba(){if(tope.current&&movil)setTimeout(function(){tope.current&&tope.current.scrollIntoView({behavior:'auto',block:'start'});},30);}
  function abrir(m,cod){setSel(m);setPkM(null);setPk(cod||null);setQr(null);arriba();}
  function abrirTodos(e){setSel(null);setPk(null);setPkM(null);setFiltro(null);if(e!==undefined){setEst(e);if(e)setVt('env');}if(movil&&e)setTimeout(function(){var c=document.querySelector('.sv-cen');c&&c.scrollIntoView({block:'start'});},60);else arriba();}
  function elegir(k,m){setPkM(m||null);setPk(k);arriba();}
  function cambiarDia(d){setSel(null);setPk(null);setPkM(null);setEst(null);setTod(null);setDia(d);}
  function volver(){if(movil&&pk){setPk(null);setPkM(null);}else{setSel(null);setPk(null);}arriba();}

  var EO=['entregado','reprogramado','en_bodega_fecha','cancelado','en_bodega_cancelado','retorno','siniestro','en_bodega','en_ruta'];
  var lis0=useMemo(function(){if(!tod||tod.dia!==dia)return null;return tod.paq.filter(function(x){return !EXCLUIR[x[1]];}).map(function(x){return {k:x[0],men:x[1],e:x[2],ts:x[3]?x[3]*1000:null,t:tit(x[4])||x[0],f:!!x[5],cli:x[6]||'',com:x[7]||'',s:estN(x[2])[0]+(x[3]?' '+hora(x[3]*1000):'')+' · '+tit(x[1])};}).sort(function(a,b){return a.men<b.men?-1:a.men>b.men?1:EO.indexOf(a.e)-EO.indexOf(b.e)||(a.ts||0)-(b.ts||0);});},[tod,dia]);
  var clis=useMemo(function(){var c={};(lis0||[]).forEach(function(x){if(x.cli)c[x.cli]=(c[x.cli]||0)+1;});return Object.keys(c).sort(function(a,b){return c[b]-c[a];}).map(function(k){return [k,c[k]];});},[lis0]);
  var lisT=useMemo(function(){return lis0&&cli?lis0.filter(function(x){return x.cli===cli;}):lis0;},[lis0,cli]);
  // Cuántos paquetes sacó cada mensajero y en qué estado quedaron (con filtro de cliente si hay uno elegido)
  var PE=useMemo(function(){if(cli){var c={};(lisT||[]).forEach(function(x){var o=c[x.men]=c[x.men]||{};o[x.e]=(o[x.e]||0)+1;});return c;}return (res&&res.por_estado)||{};},[res,cli,lisT]);

  // ── Estado de cada mensajero ──
  var ahora=new Date(),minA=esHoy?minCL(ahora):1440;
  var filas=useMemo(function(){if(!res)return [];var F=res.faltas||{},X=res.extra||{},vistos={};
    var L=(res.mensajeros||[]).filter(function(m){return !EXCLUIR[norm(m.mensajero)];}).map(function(m){var n=norm(m.mensajero);vistos[n]=1;
      var ent=+m.ent||0,sal=+m.salida||0,pend=+m.pen||0,cerr=ent+(+m.rep||0)+(+m.can||0)+(+m.otr||0),ms=m.primera_salida?minCL(new Date(m.primera_salida)):null,esp=null;
      if(ms!=null){var tt=META*60-ms;esp=tt>0?Math.max(0,Math.min(100,(minA-ms)/tt*100)):100;}
      var hA=esHoy&&m.ultima_actividad?Math.max(0,Math.round((ahora-new Date(m.ultima_actividad))/60000)):null,hE=esHoy&&m.ultima_entrega?Math.max(0,Math.round((ahora-new Date(m.ultima_entrega))/60000)):null;
      var pC=sal?cerr/sal*100:0,sinPartir=esHoy&&cerr===0&&minA<PARTIDA*60,estado=pend===0?'terminado':sinPartir?'espera':!esHoy?'atrasado':(hA!=null&&hA>=DETENIDO)?'detenido':(esp!=null&&pC<esp-TOL)?'atrasado':'ok';
      var g=(res.gps||{})[n],gm=g&&g.at?Math.floor((ahora-new Date(g.at))/60000):null,sinGps=esHoy&&pend>0&&!sinPartir&&(gm==null||gm>=GPS_MIN);
      var hs=m.primera_salida?Math.max(.25,((esHoy?ahora:new Date(m.ultima_entrega||m.primera_salida))-new Date(m.primera_salida))/36e5):null,rit=hs&&ent?ent/hs:null,eta=esHoy&&pend&&rit?new Date(+ahora+pend/rit*36e5):null;
      var sos=(X[n]&&X[n].sos)||0,fal=F[n]||0,o={n:n,raw:m.mensajero,ent:ent,sal:sal,pend:pend,rep:+m.rep||0,can:+m.can||0,otr:+m.otr||0,cerr:cerr,p:pC,esp:esp,estado:estado,hA:hA,hE:hE,sinGps:sinGps,gm:gm,rit:rit,eta:eta,sos:sos,fal:fal,etq:+m.etq_futura||0,cerro:!!(g&&g.activo===false),cortes:m.cortes||[],comunas:(res.comunas||{})[n]||[],tel:(res.contacto||{})[n],ultE:m.ultima_entrega};
      o.tarde=!!(eta&&minA+(eta-ahora)/60000>=META*60);
      if(estado==='detenido'){o.pr=0;o.mot='Detenido '+dur(hA);o.col='mal';}else if(sinGps){o.pr=1;o.mot=gm==null?'Sin ubicación':'Sin GPS '+dur(gm);o.col='mal';}
      else if(estado==='espera'){o.pr=4;o.mot='Aún no parte';o.col='ok';}
      else if(estado==='atrasado'){o.pr=2;o.mot=esHoy?'Va '+Math.round(esp-pC)+' puntos atrás':pl(pend,'quedó sin cerrar','quedaron sin cerrar');o.col='med';}
      else if(sos){o.pr=3;o.mot=pl(sos,'entrega por mirar','entregas por mirar');o.col='med';}else if(fal){o.pr=3;o.mot=pl(fal,'falta por revisar','faltas por revisar');o.col='med';}
      else if(estado==='terminado'){o.pr=5;o.mot='Terminó '+hora(m.ultima_entrega);o.col='fin';}else{o.pr=4;o.mot='Al día';o.col='ok';}
      return o;});
    Object.keys(F).forEach(function(n){if(vistos[n]||EXCLUIR[n]||!F[n])return;L.push({n:n,raw:n,fuera:true,ent:0,sal:0,pend:0,rep:0,can:0,cerr:0,p:0,esp:null,estado:'fuera',sos:0,fal:F[n],comunas:[],tel:(res.contacto||{})[n],pr:6,mot:pl(F[n],'falta por revisar','faltas por revisar'),col:'med'});});
    return L.sort(function(a,b){return a.pr-b.pr||(b.sos+b.fal)-(a.sos+a.fal)||(a.p-(a.esp||0))-(b.p-(b.esp||0));});},[res,dia,Math.floor(minA/1)]);
  filas.forEach(function(f){var o=PE[f.n]||{};f.pe=o;f.st=suma(o);f.se=o.entregado||0;f.sq=f.st-f.se;});
  var enRuta=filas.filter(function(f){return !f.fuera&&(!cli||f.st>0);});
  var T=enRuta.reduce(function(a,f){a.sal+=f.sal;a.ent+=f.ent;a.pend+=f.pend;a.rep+=f.rep;a.can+=f.can;a.cerr+=f.cerr;if(f.esp!=null&&f.estado!=='espera'){a.es+=f.esp*f.sal;a.en+=f.sal;}return a;},{sal:0,ent:0,pend:0,rep:0,can:0,cerr:0,es:0,en:0});
  var pF=T.sal?T.cerr/T.sal*100:0,eF=T.en?T.es/T.en:null;
  var AL=[{k:'det',t:'Detenidos',c:RO,f:function(f){return f.estado==='detenido';}},{k:'gps',t:'Sin GPS',c:RO,f:function(f){return f.sinGps;}},{k:'rit',t:esHoy?'Bajo el ritmo':'Con piezas sin cerrar',c:AM,f:function(f){return f.estado==='atrasado';}},
    {k:'sos',t:'Entregas por mirar',c:AM,f:function(f){return f.sos>0;},n:function(L){return L.reduce(function(a,f){return a+f.sos;},0);}},{k:'fal',t:'Faltas por revisar',c:AM,f:function(f){return f.fal>0;},n:function(L){return L.reduce(function(a,f){return a+f.fal;},0);}}];
  var fa=AL.filter(function(a){return a.k===filtro;})[0],qq=norm(q);
  var vis=filas.filter(function(f){if(fa?!fa.f(f):(f.fuera&&!qq))return false;if(cli&&!f.st)return false;return !qq||f.n.indexOf(qq)>=0||(qr&&qr.length)||/\d{4}/.test(qq);});
  if(!fa&&ord!=='urg')vis=vis.slice().sort({q:function(a,b){return b.sq-a.sq;},e:function(a,b){return (a.st?a.se/a.st:2)-(b.st?b.se/b.st:2);},s:function(a,b){return b.st-a.st;},n:function(a,b){return a.n<b.n?-1:1;}}[ord]);
  if(filtro==='sos')vis=vis.slice().sort(function(a,b){return b.sos-a.sos;});if(filtro==='fal')vis=vis.slice().sort(function(a,b){return b.fal-a.fal;});
  if(qq&&filas.some(function(f){return f.n.indexOf(qq)>=0;}))vis=vis.filter(function(f){return f.n.indexOf(qq)>=0;});

  // ── Buscar un paquete por código, destinatario o dirección ──
  useEffect(function(){var t=q.trim(),muerta=false;if(t.length<4){setQr(null);return;}var id=setTimeout(function(){
      var C='codigo,destinatario,direccion,comuna,estado,mensajero',l=t.replace(/[%,()*\\]/g,' ').trim(),esCod=/^[A-Z]{0,6}\d[\dA-Z-]{3,}$/i.test(t),viva=function(r){if(!muerta)setQr((r&&r.data)||[]);},no=function(){if(!muerta)setQr([]);};
      // Código completo: directo por índice. Parcial, destinatario o dirección: solo envíos recientes, para que responda rápido.
      function parcial(){var b=db.from('envios').select(C).gte('fecha',addD(diaR.current,esCod?-30:-12));b=esCod?b.ilike('codigo','%'+l+'%'):b.or('destinatario.ilike.%'+l+'%,direccion.ilike.%'+l+'%');b.order('fecha',{ascending:false}).limit(6).then(viva,no);}
      if(esCod)db.from('envios').select(C).eq('codigo',l.toUpperCase()).limit(1).then(function(r){if(r&&r.data&&r.data.length)viva(r);else parcial();},no);else parcial();},420);return function(){muerta=true;clearTimeout(id);};},[q]);
  function irPaquete(e){var n=norm(e.mensajero),f=enRuta.filter(function(x){return x.n===n;})[0];setQ('');setQr(null);if(f){abrir(n,e.codigo);}else if(puedeEnvio)gestionar(e.codigo);else toast('Ese paquete no salió a ruta el '+dia.slice(8)+'-'+dia.slice(5,7));}

  // ── Paquetes del mensajero elegido ──
  var fila=filas.filter(function(f){return f.n===sel;})[0]||null;
  var P=(det&&det.paquetes)||[],FA=(det&&det.faltas)||[];
  var fm=useMemo(function(){var o={};FA.forEach(function(f){if(f.codigo)o[f.codigo]=o[f.codigo]||f;});return o;},[det]);
  var orden=useMemo(function(){return P.filter(function(p){return !cli||p.cliente===cli;}).sort(function(a,b){var x=a.ts_final?0:1,y=b.ts_final?0:1;return x-y||String(a.ts_final||a.ts_salida).localeCompare(String(b.ts_final||b.ts_salida));});},[det,cli]);
  var revisar=useMemo(function(){var L=orden.filter(function(p){return p.estado_final&&(abierto(p)||fm[p.codigo]);}).map(function(p){return fm[p.codigo]?Object.assign({},p,{falta:fm[p.codigo]}):p;});var en={};P.forEach(function(p){en[p.codigo]=1;});
    var usadas={};L.forEach(function(p){if(p.falta)usadas[p.falta.id]=1;});FA.forEach(function(f){if(usadas[f.id])return;var p=en[f.codigo]&&P.filter(function(x){return x.codigo===f.codigo;})[0];L.push(Object.assign({},p||{codigo:f.codigo,destinatario:'',direccion:'',comuna:f.comuna,cliente:f.cliente,estado_final:f.estado,fotos:f.evidencias||[],senales:[],ajeno:true},{falta:f}));});
    var peso=function(p){return (p.falta?2:0)+((p.senales||[]).length)+((p.senales||[]).indexOf('fotos_mala')>=0?2:0)+((p.senales||[]).indexOf('lejos')>=0?2:0);};return L.filter(function(p){return !cli||p.cliente===cli;}).sort(function(a,b){return peso(b)-peso(a);});},[det,cli]);
  var ePaq=function(p){return p.estado_final||'en_ruta';},peM={};orden.forEach(function(p){var e=ePaq(p);peM[e]=(peM[e]||0)+1;});
  var grupos={rev:revisar,pend:orden.filter(function(p){return !p.estado_final;})};var revM={};revisar.forEach(function(p){if(p.codigo)revM[p.codigo]=p;});
  var pAct=pk?(revisar.filter(function(p){return p.codigo===pk;})[0]||P.filter(function(p){return p.codigo===pk;})[0]):null;
  var d3f=useMemo(function(){return enRuta.map(function(f){return {k:f.n,nombre:tit(f.n),p:f.p,esp:esHoy&&f.estado!=='espera'?f.esp:null,color:f.col,motivo:f.mot,seg:[['entregado',f.ent],['reprogramado',f.rep],['cancelado',f.can],['retorno',f.otr],['en_ruta',f.pend]].filter(function(x){return x[1]>0;}).map(function(x){return [x[0],x[1]/(f.sal||1)*100];})};});},[filas]);
  var d3r=useMemo(function(){return {paq:orden.map(function(p){return {k:p.codigo,e:p.estado_final||'en_ruta',f:!!(p.estado_final&&(abierto(p)||fm[p.codigo])),t:nombre(p),s:estTxt(p)[0]+(p.ts_final?' '+hora(p.ts_final):'')};}),hechos:orden.filter(function(p){return p.estado_final;}).length};},[orden]);

  var d3t=useMemo(function(){return lisT?{paq:lisT,est:est}:null;},[lisT,est]);
  var clT=useMemo(function(){if(!lisT)return '';var c={};lisT.forEach(function(x){c[x.men]=(c[x.men]||0)+1;});return Object.keys(c).map(function(k){return k+c[k];}).join('|');},[lisT]);
  var lisF=useMemo(function(){if(!lisT||!est)return [];return lisT.filter(function(x){return est==='mirar'?x.f:x.e===est;}).sort(function(a,b){return (b.ts||0)-(a.ts||0);});},[lisT,est]);
  // conteo por estado, con un destello cuando cambia
  var ES={},totE=0;Object.keys(PE).forEach(function(m){if(EXCLUIR[m])return;Object.keys(PE[m]).forEach(function(k){ES[k]=(ES[k]||0)+PE[m][k];});});var ckE=dia+cli;Object.keys(ES).forEach(function(k){totE+=ES[k];});var antE=useRef({}),goR=useRef({});
  Object.keys(ES).concat(EST_ORD).forEach(function(k){var v=ES[k]||0,a=antE.current[ckE+k];if(a!=null&&a!==v)goR.current[k]=(goR.current[k]||0)+1;antE.current[ckE+k]=v;});
  var tilesE=EST_ORD.concat(Object.keys(ES).filter(function(k){return EST_ORD.indexOf(k)<0;}));

  function fotosDe(p){var L=[];if(esUrl(p.etiqueta))L.push({u:p.etiqueta,t:'Etiqueta'});(p.fotos||[]).filter(esUrl).forEach(function(u,i){L.push({u:u,t:esVideo(u)?'Video':'Foto '+(i+1)});});return L;}

  // ── Acciones ──
  function parche(cod,c){setDet(function(d){return d?Object.assign({},d,{paquetes:d.paquetes.map(function(p){return p.codigo===cod?Object.assign({},p,c):p;})}):d;});}
  function sinFalta(id){setDet(function(d){return d?Object.assign({},d,{faltas:d.faltas.filter(function(f){return f.id!==id;})}):d;});}
  async function marcar(p,r){if(!p.codigo||p.ajeno)return true;var x=await db.from('entregas_revisadas').upsert({codigo:p.codigo,dia:dia,mensajero:quien,resultado:r},{onConflict:'codigo,dia',ignoreDuplicates:true});if(x.error){toast('No se pudo guardar la revisión: '+x.error.message);return false;}parche(p.codigo,{rev:{por:yo(),r:r}});return true;}
  async function resolver(f,confirmar,motivo,obs){
    var a=await db.from('reportes_sugeridos').select('estado_revision,revisado_por').eq('id',f.id).maybeSingle();
    if(a.error){toast('No se pudo: '+a.error.message);return false;}
    if(!a.data||a.data.estado_revision!=='pendiente'){toast('Esa falta ya la revisó '+((a.data&&a.data.revisado_por)||'otra persona'));sinFalta(f.id);return true;}
    var y=await db.rpc('mi_nombre_staff'),n=(y&&y.data)||yo(),up={estado_revision:confirmar?'confirmado':'descartado',revisado_por:n,revisado_at:new Date().toISOString()};
    if(confirmar){var fs=(f.evidencias||[]).filter(function(u){return typeof u==='string'&&/^https?:/.test(u);});
      var ins=await db.from('reportes_operador').insert({fecha:f.fecha,codigo:f.codigo||null,mensajero:f.mensajero,cliente:f.cliente||null,comuna:f.comuna||null,estado:f.estado||null,motivo:motivo||f.motivo,comentario:[obs,f.comentario&&(obs?'Detectado: '+f.comentario:f.comentario)].filter(Boolean).join('\n')||null,reportado_por:n,evidencias:fs.length?fs:null}).select('id').single();
      if(ins.error){toast('No se pudo reportar: '+ins.error.message);return false;}up.reporte_id=ins.data.id;}
    var u=await db.from('reportes_sugeridos').update(up).eq('id',f.id);if(u.error){toast('No se pudo: '+u.error.message);return false;}
    sinFalta(f.id);return true;}
  async function bien(p){if(p.falta&&!(await resolver(p.falta,false)))return false;var ok=await marcar(p,'ok');if(ok){toast(p.falta?'Falta descartada':'Entrega revisada');cargar();}return ok;}
  function mal(p){return new Promise(function(ok){setFal({p:p,fin:ok});});}
  async function guardarFalta(p,motivo,obs){
    if(p.falta){if(!(await resolver(p.falta,true,motivo,obs)))return false;}
    else{var n='';try{var y=await db.rpc('mi_nombre_staff');n=(y&&y.data)||'';}catch(e){}var fs=(p.fotos||[]).filter(function(u){return /^https?:/.test(u);});
      var ins=await db.from('reportes_operador').insert({fecha:dia,codigo:p.codigo||null,mensajero:quien,cliente:p.cliente||null,comuna:p.comuna||null,estado:p.estado||null,motivo:motivo,comentario:obs||null,reportado_por:n||yo(),evidencias:fs.length?fs:null});
      if(ins.error){toast('No se pudo reportar: '+ins.error.message);return false;}parche(p.codigo,{rep:{por:n||yo(),motivo:motivo}});}
    await marcar(p,'reportada');toast('Falta reportada, quedó en Incidencias');cargar();return true;}
  function reportar(p,fin){carga('operaciones','modules/operaciones.js').then(function(){if(!window.OperacionesReportarModal)throw 0;setRep({p:p,fin:fin||function(){}});}).catch(function(){toast('No se pudo abrir el reporte');fin&&fin(false);});}
  function gestionar(cod){carga('gestion-envios','modules/gestion-envios.js').then(function(){setGest(cod);},function(){toast('No se pudo abrir el envío');});}
  function firmar(p){Promise.all([carga('firmas','modules/firmas.js'),db.from('envios').select('codigo,destinatario,direccion,comuna,estado,mensajero,telefono,monto,nota').eq('codigo',p.codigo).maybeSingle(),db.from('configuracion').select('valor').eq('clave','motivos_reprogramacion').maybeSingle()]).then(function(r){var e=r[1]&&r[1].data,m=r[2]&&r[2].data;if(!e||!window.FirmasGestionEntrega){toast('No se pudo abrir la firma');return;}
      setFirma({envio:e,motivos:m&&Array.isArray(m.valor)?m.valor.filter(function(x){return x&&x.activo!==false;}):[]});},function(){toast('No se pudo abrir la firma');});}
  var G=tab==='rev'?revisar:tab==='todo'?orden.slice().reverse():orden.filter(function(p){return ePaq(p)===tab;}).reverse();
  function abrirKpi(t){carga('kpi-mensajeros','modules/kpi-mensajeros.js').then(function(){if(window.KpiFichaMensajero)setKfi({n:sel,t:t});else toast('No se pudo abrir');},function(){toast('No se pudo abrir');});}
  // Junta la gestión completa (fotos, comentario, hora) de lo que está en pantalla.
  async function juntar(avance){var dd=dia,vale=function(p,men){return !cli||p.cliente===cli;};
    if(sel)return G.map(function(p){return Object.assign({men:sel},p);});
    var ms=enRuta.map(function(f){return f.n;}),out=[],i=0,hechos=0;
    async function w(){while(i<ms.length){var m=ms[i++],r=await db.rpc('seguimiento_mensajero',{p_dia:dd,p_mensajero:m});if(r.error)throw r.error;(r.data.paquetes||[]).forEach(function(p){if(!vale(p))return;if(est&&est!=='mirar'&&(p.estado_final||'en_ruta')!==est)return;out.push(Object.assign({men:m},p));});avance(++hechos,ms.length);}}
    await Promise.all([w(),w(),w(),w()]);if(est==='mirar'){var k={};lisF.forEach(function(x){k[x.k]=1;});out=out.filter(function(p){return k[p.codigo];});}
    return out.sort(function(a,b){return a.men<b.men?-1:a.men>b.men?1:String(a.ts_final||'z').localeCompare(String(b.ts_final||'z'));});}
  var tituloExp=(sel?tit(sel):'Todos los mensajeros')+(sel?(tab==='todo'?'':' - '+(tab==='rev'?'Por revisar':estN(tab)[0])):est?' - '+(est==='mirar'?'Por mirar':estN(est)[0]):'')+(cli?' - '+cli:''),cuantos=sel?G.length:est?lisF.length:totE;
  function llamar(f){if(telOk(f.tel))window.location.href='tel:'+telOk(f.tel);else setModal({t:'tel',f:f});}

  // ── Pantalla ──
  if(err&&!res)return h('div',{className:'sv'},h('style',null,CSS),h('div',{className:'cj'},h('div',{className:'sv-h2'},'No se pudo cargar el seguimiento'),h('p',null,err),Btn('Reintentar',cargar,'p')));
  if(!res)return h('div',{className:'sv'},h('style',null,CSS),h('div',{className:'cj',style:{minHeight:240,display:'grid',placeItems:'center'}},'Cargando la ruta…'));
  var verLista=!movil||(!sel&&!pk),verCentro=!movil||!pk,verFicha=!!pk,cabeza=!movil||(!sel&&!pk);
  var atender=enRuta.filter(function(f){return f.pr<=3;}).slice(0,6);

  function tarjeta(p){var e=estTxt(p),L=fotosDe(p),mm=motivos(p),on=pk===p.codigo,cl=p.codigo||('f'+p.falta.id);
    return h('div',{key:cl,className:'sv-pq'+(on?' on':''),role:'button',tabIndex:0,onKeyDown:function(ev){if(ev.key==='Enter'&&ev.target===ev.currentTarget)p.codigo&&setPk(p.codigo);},onClick:function(){if(p.codigo){setPk(p.codigo);arriba();}}},
      h('div',{style:{display:'flex',gap:10,alignItems:'flex-start'}},h('div',{style:{flex:1,minWidth:0}},h('b',null,nombre(p)),h('div',{className:'sv-s'},lugar(p))),
        h('div',{style:{textAlign:'right',flex:'none'}},h('div',{style:{color:e[1],fontWeight:700,fontSize:13.5}},e[0]+(p.ts_final?' '+hora(p.ts_final):'')),h('div',{className:'sv-s',style:{fontSize:12.5}},p.codigo))),
      L.length>0&&h('div',{className:'sv-fs'},L.slice(0,5).map(function(f,i){return h(Foto,{key:i,u:f.u,t:f.t,onClick:function(){setVisor({fotos:L,i:i});}});})),
      tab==='rev'&&h('div',{className:'sv-av'+(p.falta?' ro':'')},p.falta&&h('p',null,h('b',null,p.falta.motivo),p.falta.fecha!==dia?' ('+p.falta.fecha.slice(8)+'-'+p.falta.fecha.slice(5,7)+')':''),p.falta&&p.falta.comentario&&h('p',null,p.falta.comentario),!p.falta&&mm.map(function(m){return h('p',{key:m},m);})),
      comentario(p)&&h('div',{style:{fontSize:13.5}},h('b',{style:{fontSize:13.5,color:OR}},'Comentario: '),comentario(p)),
      tab!=='rev'&&revM[p.codigo]&&h('div',{style:{color:AM,fontWeight:700,fontSize:13}},'Hay que mirarlo: '+(revM[p.codigo].falta?revM[p.codigo].falta.motivo:mm[0]||'')),
      p.rep&&!p.rev&&h('div',{className:'sv-s'},'Reportada por '+tit(p.rep.por)+': '+p.rep.motivo),
      tab!=='rev'&&p.estado_final==='entregado'&&p.nf<2&&h('div',{className:'sv-s',style:{color:AM}},p.nf?'Solo 1 foto':'Sin fotos'),
      p.rev&&h('div',{className:'sv-s'},(p.rev.r==='ok'?'Revisada por ':'Reportada por ')+tit(p.rev.por)),
      h('div',{className:'sv-fi',style:{justifyContent:'flex-end'}},p.codigo&&h(LinkSeg,{c:p.codigo}),tab==='rev'&&puedeReportar&&h(R.Fragment,null,h(Accion,{t:p.falta?'Descartar':'Está bien',f:function(){return bien(p);}}),h(Accion,{t:p.falta?'Confirmar falta':'Reportar falta',c:'r',f:function(){return mal(p);}}))));}

  var seg2=function(k,t){return h('button',{type:'button',className:'sv-b'+(vt===k?' on':''),'aria-pressed':vt===k,onClick:function(){setVt(k);if(k==='mens')setEst(null);}},t);};
  var leE=tilesE.filter(function(k){return ES[k];}).map(function(k){return h('span',{key:k},h('i',{style:{background:EST_SOL[k]||GR}}),estN(k)[0]);});
  var centro=!sel?h('div',{className:'cj sv-cen',style:{scrollMarginTop:12}},
      h('div',{style:{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap',alignItems:'center',marginBottom:12}},h('div',null,h('div',{className:'sv-h2'},est?(est==='mirar'?'Envíos por mirar':'Envíos: '+estN(est)[0]):'Todos los envíos'),
          enRuta.length>0&&h('div',{className:'sv-s'},vt==='env'?'Cada grupo es un mensajero y cada bloque un envío, ordenados por estado. Toca un bloque o el nombre.':'Cada torre es un mensajero. Tócala para abrir su ruta.')),
        h('div',{className:'sv-fi'},est&&Btn('Quitar filtro',function(){setEst(null);setFiltro(null);}),seg2('env','Envíos'),seg2('mens','Mensajeros'),enRuta.length>0&&Btn('Exportar',function(){setModal({t:'exp'});}))),
      enRuta.length?h(R.Fragment,null,
        vt==='env'?(d3t?h(Escena,{modo:'todos',clave:'t'+dia+clT+(movil?'m':'')+(pk?'#a':'#'),datos:d3t,sel:pk,onSel:elegir,onGrupo:function(m){abrir(m);},rotulo:'Todos los envíos del día en 3D'}):h('div',{className:'sv-esc gr',style:{display:'grid',placeItems:'center'}},'Cargando los envíos…')):
          h(Escena,{modo:'flota',clave:'f'+dia+enRuta.map(function(f){return f.n;}).sort().join('|')+(movil?'m':''),datos:d3f,sel:sel,onSel:function(k){abrir(k);},rotulo:'Avance de cada mensajero en 3D'}),
        h('div',{className:'sv-le'},leE,vt==='mens'&&esHoy&&h('span',null,h('i',{style:{background:'#ffe59a',height:4,borderRadius:2,verticalAlign:'middle'}}),'Dónde debería ir')),h(Cortes,{L:enRuta,sal:T.sal,min:minA,no:!!cli})):
        h('div',{style:{padding:'34px 10px',textAlign:'center'}},h('div',{style:{fontWeight:700,fontSize:16}},esHoy?'Todavía nadie salió a ruta hoy':'Ese día no hubo salidas'),h('div',{className:'sv-s',style:{margin:'6px 0 16px'}},esHoy?'Cuando asignes la primera carga, los envíos aparecen acá solos.':''),esHoy&&Btn('Ver el día anterior',function(){cambiarDia(addD(dia,-1));},'p')),
      vt==='env'&&est&&lisT&&h('div',null,h('div',{className:'sv-h3',style:{marginTop:4}},pl(lisF.length,'envío','envíos')),lisF.slice(0,lim*2).map(function(x){return h('div',{key:x.k,role:'button',tabIndex:0,className:'sv-fl'+(pk===x.k?' on':''),onKeyDown:function(e){if(e.key==='Enter'&&e.target===e.currentTarget)elegir(x.k,x.men);},onClick:function(){elegir(x.k,x.men);}},h('b',null,x.t),h('span',null,x.k),h('span',{className:'sv-s'},tit(x.men)),h('span',{style:{color:estN(x.e)[1],fontWeight:700}},estN(x.e)[0]+(x.ts?' '+hora(x.ts):'')),h('span',null,h(LinkSeg,{c:x.k,s:1})));}),
        lisF.length>lim*2&&h('div',{style:{marginTop:12}},Btn('Ver más',function(){setLim(lim+PAG*2);}))),
      !est&&atender.length>0&&h('div',null,h('div',{className:'sv-h3',style:{marginTop:4}},esHoy?'Qué atender ahora':'Qué quedó por revisar'),atender.map(function(f){
        var acto=f.estado==='detenido'?'Llámalo y pregunta qué pasó. Tiene '+pl(f.pend,'paquete pendiente','paquetes pendientes')+'.':f.sinGps?(f.cerro?'Cerró la app. ':'')+'Pídele que la abra y active la ubicación. Tiene '+pl(f.pend,'pendiente','pendientes')+'.':f.estado==='atrasado'?(esHoy?'Tiene '+pl(f.pend,'pendiente','pendientes')+(f.eta?' y a este ritmo termina a las '+hora(f.eta):'')+'. Evalúa pasarle carga a otro.':'Revisa qué pasó con cada pieza.'):'Mira las fotos y marca si están bien o reporta la falta.';
        return h('div',{key:f.n,className:'sv-at'},h('div',{style:{minWidth:0}},h('b',null,tit(f.n)),h('span',{style:{color:f.col==='mal'?RO:AM,fontWeight:700}},'  '+f.mot),h('div',{className:'sv-s'},acto)),h('div',{className:'sv-fi',style:{flexWrap:'nowrap'}},esHoy&&f.pr<=1&&Btn('Llamar',function(){llamar(f);}),Btn('Abrir',function(){abrir(f.n);},'p')));})))
    :h('div',{className:'cj'},
      h('div',{style:{display:'flex',gap:13,alignItems:'center',flexWrap:'wrap'}},movil&&Btn('Volver',volver),fila&&!fila.fuera&&h(Aro,{v:fila.st?fila.se/fila.st*100:0,c:VE}),
        h('div',{style:{flex:'1 1 230px',minWidth:0}},h('div',{className:'sv-h2'},tit(sel)),h('div',{className:'sv-s'},fila&&!fila.fuera?[fila.comunas.slice(0,2).map(tit).join(' y '),fila.eta?'termina cerca de las '+hora(fila.eta):null,fila.hE!=null?'última entrega hace '+dur(fila.hE):fila.ultE?'última entrega '+hora(fila.ultE):null,fila.rit?(Math.round(fila.rit*10)/10).toLocaleString('es-CL')+' entregas por hora':null,fila.etq?fila.etq+' con etiqueta de otro día':null].filter(Boolean).join(' · '):'No salió a ruta este día'),
          fila&&fila.pr<=2&&h('div',{style:{color:fila.col==='mal'?RO:AM,fontWeight:700,fontSize:13.5,marginTop:2}},fila.mot+(fila.sinGps&&fila.cerro?', cerró la app':''))),
        !movil&&Btn('Ver todos',function(){abrirTodos(null);})),
      fila&&h('div',{className:'sv-fi',style:{margin:'13px 0'}},Btn('Llamar',function(){llamar(fila);},'p'),telOk(fila.tel)&&h('a',{className:'sv-b',href:'https://wa.me/'+telOk(fila.tel).slice(1),target:'_blank',rel:'noopener'},'WhatsApp'),puedeAvisar&&Btn('Enviar aviso',function(){setModal({t:'aviso',f:fila});}),
        puedeEnvio&&esHoy&&grupos.pend.length>0&&Btn('Reasignar pendientes',function(){setModal({t:'reas',f:fila});}),!fila.fuera&&acc('ruta-vivo')&&Btn('Mapa de la ruta',function(){abrirKpi('hoy');}),acc('ruta-vivo')&&Btn('Rendimiento',function(){abrirKpi('rend');}),orden.length>0&&Btn('Exportar',function(){setModal({t:'exp'});}),telOk(fila.tel)&&Btn('Cambiar teléfono',function(){setModal({t:'tel',f:fila});})),
      !det?h('div',{style:{padding:50,textAlign:'center'}},'Cargando sus paquetes…'):h(R.Fragment,null,
        P.length>0&&h(R.Fragment,null,h(Escena,{modo:'ruta',clave:'r'+dia+sel+P.length+(movil?'m':''),datos:d3r,sel:pk,onSel:function(k){elegir(k);},rotulo:'Ruta de '+tit(sel)+' en 3D'}),
          h('div',{className:'sv-le',style:{marginBottom:6}},revisar.length>0&&h('span',null,h('i',{style:{background:'#fff4c4',transform:'rotate(45deg)',width:8,height:8,borderRadius:1}}),'Hay que mirarlo'))),
        h('div',{className:'sv-dm'},[['todo',orden.length,esHoy?'Salió con':'Salió con','#fff']].concat(EO.slice().filter(function(e){return peM[e];}).map(function(e){return [e,peM[e],e==='en_ruta'?(esHoy?'Le quedan en ruta':'Quedó sin cerrar'):e==='entregado'?'Entregó':estN(e)[0],estN(e)[1],peM[e]/(orden.length||1)*100];})).concat(revisar.length?[['rev',revisar.length,'Por revisar',AM]]:[]).map(function(t){return h('button',{key:t[0],type:'button',className:'sv-d'+(tab===t[0]?' on':''),style:{'--c':t[3]},'aria-pressed':tab===t[0],onClick:function(){setTab(t[0]);setLim(PAG);}},h('b',null,fmt(t[1])),h('span',null,t[2]),t[4]!=null&&h('small',null,Math.round(t[4])+'%'));})),
        fila&&!fila.fuera&&h(Cortes,{L:[fila],sal:fila.sal,min:minA,no:!!cli}),
        h('div',{className:'sv-fi',style:{margin:'0 0 11px',alignItems:'baseline'}},h('div',{className:'sv-h3',style:{margin:0}},tab==='todo'?'Todos sus paquetes':tab==='rev'?'Por revisar':estN(tab)[0]),tab==='rev'&&revisar.length>1&&puedeReportar&&h('span',{style:{marginLeft:'auto'}},Btn('Revisión rápida',function(){setModal({t:'rapida',items:revisar.slice()});},'p'))),
        G.length?h('div',{style:{display:'grid',gap:11}},G.slice(0,lim).map(tarjeta),G.length>lim&&Btn('Ver '+Math.min(PAG*2,G.length-lim)+' más',function(){setLim(lim+PAG*2);})):h('div',{style:{padding:'26px 10px',textAlign:'center'}},tab==='rev'?'No hay nada por revisar de '+tit(sel)+'.':'No hay paquetes en este grupo.')));

  return h('div',{className:'sv',ref:tope,style:{scrollMarginTop:70}},h('style',null,CSS),h('div',{style:{display:'grid',gap:15}},
    cabeza&&h('div',{className:'cj',style:{display:'grid',gridTemplateColumns:movil?'minmax(0,1fr)':'auto minmax(0,1fr) 300px',gap:movil?14:30,alignItems:'center'}},
      h('div',null,h('div',{className:'sv-h1'},'Seguimiento en vivo'),h('div',{className:'sv-s',style:{marginTop:7,display:'flex',gap:9,alignItems:'center',flexWrap:'wrap'}},fechaLarga(dia)+(esHoy&&ult?', '+hora(ult):''),h('input',{type:'date',value:dia,max:hoyCL(),'aria-label':'Elegir otro día',onChange:function(e){if(e.target.value){cambiarDia(e.target.value);}},className:'sv-in',style:{width:142,minHeight:32,padding:'3px 8px',fontSize:13,colorScheme:'dark'}}),!esHoy&&Btn('Volver a hoy',function(){cambiarDia(hoyCL());},'',{style:{minHeight:32,padding:'3px 10px'}}))),
      h('div',null,h('div',{style:{display:'flex',justifyContent:'space-between',gap:'4px 14px',flexWrap:'wrap',marginBottom:10}},h('span',null,h('b',{style:{font:'400 27px/1 "Bebas Neue"',color:VE,marginRight:7}},(totE?Math.round((ES.entregado||0)/totE*1000)/10:0).toLocaleString('es-CL')+'%'),'entregado: '+fmt(ES.entregado||0)+' de '+fmt(totE)+(totE?', pendientes '+fmt(totE-(ES.entregado||0)):'')),h('span',{className:'sv-s',style:{alignSelf:'flex-end'}},pl(enRuta.length,'mensajero','mensajeros')+(eF!=null&&esHoy&&!cli?' · gestionado '+Math.round(pF)+'%, debería ir en '+Math.round(eF)+'%':''))),
        h('div',{style:{position:'relative'}},h('div',{className:'sv-st'},['entregado','reprogramado','en_bodega_fecha','cancelado','en_bodega_cancelado','retorno','siniestro','en_ruta'].map(function(k){return ES[k]?h('i',{key:k,title:estN(k)[0]+' '+ES[k],style:{width:(ES[k]/(totE||1)*100)+'%',background:EST_SOL[k],opacity:k==='en_ruta'?.45:1}}):null;})),eF!=null&&esHoy&&!cli&&h('u',{title:'Dónde debería ir',style:{position:'absolute',top:-6,left:eF+'%',width:3,height:25,background:'#ffe59a',borderRadius:2}}))),
      h('div',{className:'sv-bus',style:{display:'grid',gap:8}},h('input',{className:'sv-in',type:'search',value:q,placeholder:'Código, mensajero o dirección','aria-label':'Buscar código, mensajero o dirección',onChange:function(e){setQ(e.target.value);}}),
        qr&&q.trim().length>=4&&(qr.length>0||!vis.length)&&h('div',{className:'sv-res'},qr.length?qr.map(function(e){return h('button',{key:e.codigo,type:'button',onClick:function(){irPaquete(e);}},h('b',null,tit(e.destinatario)||e.codigo),h('div',{className:'sv-s'},[e.codigo,e.direccion,e.mensajero?tit(norm(e.mensajero)):'Sin mensajero'].filter(Boolean).join(' · ')));}):h('div',{style:{padding:13}},'No encontré ese paquete ni mensajero.')),
        h('select',{className:'sv-in','aria-label':'Filtrar por cliente',value:cli,onFocus:function(){if(!lis0){verTod.current=true;cargarTodos();}},onChange:function(e){setCli(e.target.value);}},h('option',{value:''},'Todos los clientes'),cli&&!clis.some(function(c){return c[0]===cli;})&&h('option',{value:cli},cli),clis.map(function(c){return h('option',{key:c[0],value:c[0]},c[0]+' ('+c[1]+')');})))),
    cabeza&&h('div',{className:'sv-ds'},tilesE.map(function(k){var n=ES[k]||0,p=totE?n/totE*100:0;return h('button',{key:k+(goR.current[k]||0),type:'button',className:'sv-d'+(est===k?' on':'')+(goR.current[k]?' go':''),style:{'--c':estN(k)[1]},'aria-pressed':est===k,onClick:function(){abrirTodos(est===k?null:k);}},h('b',null,fmt(n)),h('span',null,estN(k)[0]),h('small',null,p>0&&p<1?'menos del 1%':Math.round(p)+'% de la salida'),h('i',{style:{width:p+'%'}}));}),
      esHoy&&res.bodega&&h('div',{className:'sv-d',style:{'--c':estN('en_bodega')[1],cursor:'default'}},h('b',null,fmt(res.bodega.en_bodega)),h('span',null,'En bodega'),h('small',null,'sin salir'))),
    cabeza&&h('div',{className:'sv-av2'},AL.map(function(a){var L=filas.filter(a.f),n=a.n?a.n(L):L.length;return h('button',{key:a.k,type:'button',className:'sv-c'+(filtro===a.k?' on':''),'aria-pressed':filtro===a.k,onClick:function(){var on=filtro!==a.k;if(a.k==='sos')abrirTodos(on?'mirar':null);else if(est==='mirar')setEst(null);setFiltro(on?a.k:null);}},h('b',{style:{color:n?a.c:VE}},fmt(n)),a.t);})),
    h('div',{className:'sv-g'+(verFicha&&!movil?' con':'')},
      verLista&&h('div',{className:'cj',style:{padding:'14px 8px',position:movil?'static':'sticky',top:84,order:movil&&!sel?2:0}},h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,padding:'0 9px 10px'}},h('span',{className:'sv-h2'},fa?fa.t:'Mensajeros'),fa?Btn('Ver todos',function(){setFiltro(null);if(est==='mirar')setEst(null);},'',{style:{minHeight:30,padding:'2px 10px'}}):h('select',{className:'sv-in','aria-label':'Ordenar mensajeros',value:ord,onChange:function(e){setOrd(e.target.value);},style:{width:'auto',minHeight:32,padding:'3px 6px',fontSize:13}},[['urg','Más urgentes'],['q','Más les falta'],['e','Menor entrega'],['s','Más paquetes'],['n','Por nombre']].map(function(o){return h('option',{key:o[0],value:o[0]},o[1]);}))),
        h('div',{className:'sv-lista'},!fa&&!q&&enRuta.length>0&&h('button',{type:'button',className:'sv-me'+(!sel?' on':''),onClick:function(){abrirTodos(null);}},h(Aro,{v:totE?(ES.entregado||0)/totE*100:0,c:VE}),h('div',{style:{minWidth:0,flex:1}},h('b',null,'Todos'),h('div',{className:'sv-s'},'Salieron '+fmt(totE)+', entregados '+fmt(ES.entregado||0)),h(Quedo,{o:ES,hoy:esHoy}))),vis.length?vis.map(function(f){return h('button',{key:f.n,type:'button',className:'sv-me'+(sel===f.n?' on':''),onClick:function(){abrir(f.n);}},h(Aro,{v:f.st?f.se/f.st*100:0,c:f.col==='mal'?RO:VE}),h('div',{style:{minWidth:0,flex:1}},h('b',null,tit(f.n)),f.fuera?h('div',{className:'sv-s'},'No salió a ruta'):h(R.Fragment,null,h('div',{className:'sv-s'},'Salió con '+f.st+', entregó '+f.se),h(Quedo,{o:f.pe,hoy:esHoy})),
          (filtro==='sos'||filtro==='fal'||f.pr<=3||f.pr===6)&&h('i',{style:{color:f.col==='mal'?RO:AM}},filtro==='sos'?pl(f.sos,'entrega por mirar','entregas por mirar'):filtro==='fal'?pl(f.fal,'falta por revisar','faltas por revisar'):f.mot)));}):h('div',{style:{padding:'18px 10px',textAlign:'center'}},fa?'Nadie en este grupo. Todo bien por acá.':q?'Ningún mensajero con ese nombre.':'Nadie en ruta.'))),
      verCentro&&centro,
      verFicha&&h('div',{className:'sv-der',style:movil?null:{position:'sticky',top:84,maxHeight:'calc(100vh - 100px)',overflowY:'auto',borderRadius:20,scrollbarWidth:'thin',scrollbarColor:'#6a6b4b transparent'}},!pAct?h('div',{className:'cj',style:{padding:40,textAlign:'center'}},det?'Ese paquete ya no está en esta ruta.':'Cargando el envío…',h('div',{style:{marginTop:14}},Btn('Cerrar',function(){setPk(null);setPkM(null);}))):h(Ficha,{key:pAct.codigo+(pAct.estado||''),p:pAct,dia:dia,movil:movil,onVolver:function(){setPk(null);setPkM(null);arriba();},onAbrirRuta:!sel&&pkM?function(){abrir(pkM,pk);}:null,mensajero:quien,toast:toast,onVisor:setVisor,fotosDe:fotosDe,
        onBien:puedeReportar&&revisar.some(function(x){return x.codigo===pAct.codigo;})?function(){return bien(pAct);}:null,onMal:puedeReportar?function(){return mal(pAct);}:null,onGestionar:puedeEnvio?function(){gestionar(pAct.codigo);}:null,onFirmar:puedeFirmar?function(){firmar(pAct);}:null,onMover:function(d){if(!sel){var LT=est?lisF:lisT||[],q2=LT.map(function(x){return x.k;}).indexOf(pk),y=LT[q2+d];if(y)elegir(y.k,y.men);return;}var L=G,i=L.map(function(x){return x.codigo;}).indexOf(pAct.codigo),z=L[i+d];if(z&&z.codigo)setPk(z.codigo);}})))),
    modal&&modal.t==='exp'&&h(Exportar,{titulo:tituloExp,n:cuantos,dia:dia,juntar:juntar,toast:toast,onClose:function(){setModal(null);}}),
    kfi&&window.KpiFichaMensajero&&ReactDOM.createPortal(h(window.KpiFichaMensajero,{nombre:kfi.n,tab:kfi.t,dia:dia,puedeRend:!!(window.__app.perfil&&(window.__app.perfil.esAdmin||window.__app.perfil.esSuperAdmin||window.__app.perfil.esAdministracion)),vivoFilas:filas.map(function(f){return {nombre:f.n,estado:f.estado};}),onClose:function(){setKfi(null);}}),document.body),
    modal&&modal.t==='tel'&&h(Telefono,{f:modal.f,toast:toast,onClose:function(){setModal(null);},onOk:function(t){setRes(function(r){var c=Object.assign({},r.contacto);c[modal.f.n]=t;return Object.assign({},r,{contacto:c});});setModal(null);}}),
    modal&&modal.t==='aviso'&&h(Aviso,{f:modal.f,toast:toast,onClose:function(){setModal(null);}}),
    modal&&modal.t==='reas'&&h(Reasignar,{f:modal.f,pend:grupos.pend,toast:toast,onClose:function(){setModal(null);todo();}}),
    modal&&modal.t==='rapida'&&h(Rapida,{items:modal.items,mensajero:sel,fotosDe:fotosDe,onBien:bien,onMal:mal,onGestionar:puedeEnvio?gestionar:null,bloqueo:function(){return !!(rep||gest||fal);},onClose:function(){if(rep||gest||fal)return;setModal(null);todo();}}),
    visor&&h(Visor,{fotos:visor.fotos,i:visor.i,onClose:function(){setVisor(null);}}),
    gest&&window.GestionEnvios&&ficha()&&ReactDOM.createPortal(h('div',{style:{position:'relative',zIndex:1300}},h(window.GestionEnvios,Object.assign({},ficha().props,{soloFicha:{codigo:gest,posicion:'',onAnterior:null,onSiguiente:null,onClose:function(){setGest(null);todo();},onCambio:function(){todo();}}}))),document.body),
    firma&&ReactDOM.createPortal(h('div',{style:{position:'relative',zIndex:1300}},h(window.FirmasGestionEntrega,{envio:firma.envio,mensajeroNombre:firma.envio.mensajero,adminNombre:yo(),motivosReprogramacion:firma.motivos,toast:toast,onClose:function(){setFirma(null);},onGuardado:function(){setFirma(null);todo();}})),document.body),
    fal&&h(Falta,{p:fal.p,mensajero:quien,onMulta:!fal.p.falta&&window.__app.perfil&&window.__app.perfil.esSuperAdmin?function(){var x=fal;setFal(null);reportar(x.p,x.fin);}:null,onClose:function(){var x=fal;setFal(null);x.fin(false);},onOk:function(m,o){var x=fal;return guardarFalta(x.p,m,o).then(function(ok){if(ok){setFal(null);x.fin(true);}return ok;});}}),
    rep&&ReactDOM.createPortal(h(window.OperacionesReportarModal,{envio:{codigo:rep.p.codigo,mensajero:rep.p.mensajero_hoy||quien,cliente:rep.p.cliente,comuna:rep.p.comuna,estado:rep.p.estado},toast:toast,nombreUsuario:yo(),sinMulta:!(window.__app.perfil&&window.__app.perfil.esSuperAdmin),onClose:function(){var r=rep;setRep(null);if(!r.hecho)r.fin(false);},onDone:function(){var r=rep;r.hecho=true;marcar(r.p,'reportada').then(function(){r.fin(true);cargar();});}}),document.body));
}
function Accion(p){var _o=useState(false),o=_o[0],setO=_o[1],vivo=useRef(true);useEffect(function(){vivo.current=true;return function(){vivo.current=false;};},[]);
  return Btn(o?'Guardando…':p.t,function(){setO(true);Promise.resolve(p.f()).then(function(){if(vivo.current)setO(false);},function(){if(vivo.current)setO(false);});},p.c,{disabled:o,style:p.s});}

// Lo que no se entregó, separado por estado.
function Quedo(p){var o=p.o||{},L=['en_ruta','reprogramado','en_bodega_fecha','cancelado','en_bodega_cancelado','retorno','siniestro','en_bodega'].filter(function(k){return o[k];}),n=L.reduce(function(a,k){return a+o[k];},0);
  if(!n)return suma(o)?h('div',{className:'sv-qd',style:{color:'#8fe3b5'}},'Entregó todo'):null;
  return h('div',{className:'sv-qd'},h('span',{style:{fontWeight:700}},'Pendientes '+fmt(n)),L.map(function(k){return h('span',{key:k,style:{color:estN(k)[1]}},h('i',{style:{background:EST_SOL[k]||GR}}),fmt(o[k])+' '+estC(k,o[k]));}));}
// Entregados acumulados a cada hora (mismos cortes del Informe de cierre).
function Cortes(p){if(p.no||!p.sal)return null;var c=[19,20,21,22,23].map(function(hh,i){return p.min>=hh*60?[hh,p.L.reduce(function(a,f){return a+(+(f.cortes||[])[i]||0);},0)]:null;}).filter(Boolean);if(!c.length)return null;
  return h('div',{className:'sv-ho'},h('span',null,'Entregados acumulados:'),c.map(function(x){return h('span',{key:x[0]},x[0]+':00 ',h('b',null,fmt(x[1])),' ('+Math.round(x[1]/p.sal*100)+'%)');}));}
function copiar(v,ok){function f2(){var t=document.createElement('textarea');t.value=v;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();try{document.execCommand('copy');ok();}catch(e){}t.remove();}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(ok,f2);else f2();}
function Copiar(p){var _o=useState(false),o=_o[0],setO=_o[1];return Btn(o?(p.ok||'Copiado'):p.t,function(){copiar(p.v,function(){setO(true);setTimeout(function(){setO(false);},1800);});},p.c,{style:p.s});}
function LinkSeg(p){return h(Copiar,{v:'https://sistema.transpgso.cl/seguimiento.html?c='+encodeURIComponent(p.c),t:p.s?'Copiar link':'Copiar link de seguimiento',ok:'Link copiado',c:p.g?'p':'',s:p.s?{minHeight:30,padding:'3px 10px',fontSize:12.5}:null});}
// Exporta lo que está en pantalla: Excel o la gestión con fotos y comentarios.
function Exportar(p){var _o=useState(''),o=_o[0],setO=_o[1],mucho=p.n>600,dm=p.dia.slice(8)+'-'+p.dia.slice(5,7)+'-'+p.dia.slice(0,4);
  function correr(f){setO('Preparando…');p.juntar(function(a,b){setO('Juntando la gestión, '+a+' de '+b+' mensajeros');}).then(f).then(function(){p.toast('Archivo descargado');p.onClose();},function(e){setO('');p.toast('No se pudo exportar: '+((e&&e.message)||e));});}
  function excel(L){var nom=('Gestion '+p.titulo+' '+dm).replace(/[^\wÁÉÍÓÚÑáéíóúñ -]+/g,'').replace(/\s+/g,'_');A.exportToExcel(nom,[{name:'Gestión',headers:['Código','Mensajero','Cliente','Destinatario','Dirección','Comuna','Estado','Hora','Fotos','Comentario','Por cobrar','Distancia (m)','Reportado','Link de seguimiento'],
      rows:L.map(function(x){return [x.codigo,tit(x.men),x.cliente||'',tit(x.destinatario),x.direccion||'',tit(x.comuna),estTxt(x)[0],x.ts_final?hora(x.ts_final):'',+x.nf||0,comentario(x),+x.monto||0,x.dist==null?'':x.dist,x.rep?x.rep.motivo:'','https://sistema.transpgso.cl/seguimiento.html?c='+encodeURIComponent(x.codigo)];})}]);}
  function html(L){return carga('operaciones','modules/operaciones.js').then(function(){var nt={};L.forEach(function(x){if(comentario(x))nt[x.codigo]={nota:comentario(x)};});
      window.__exportarFirmasVivoHTML(L.map(function(x){return {codigo:x.codigo,estado:estTxt(x)[0]+(x.ts_final?' '+hora(x.ts_final):''),cliente:x.cliente,destinatario:x.destinatario?tit(x.destinatario):x.direccion,comuna:tit(x.comuna),mensajero:tit(x.men),foto_etiqueta:x.etiqueta||null,fotos_entrega:JSON.stringify((x.fotos||[]).filter(function(u){return !esVideo(u);}))};}),p.titulo+' '+dm,nt,'Gestión');});}
  return h(Capa,{onClose:o?function(){}:p.onClose},h('div',{className:'sv-h2'},'Exportar gestión'),h('p',{style:{margin:'6px 0 14px'}},p.titulo+', '+dm+': '+pl(p.n,'envío','envíos')+'.'),
    o?h('div',{style:{padding:'14px 0'}},o):h('div',{style:{display:'grid',gap:9}},Btn('Excel con todos los datos',function(){correr(excel);},'p'),Btn('Documento con fotos y comentarios',function(){correr(html);},'',{disabled:mucho}),mucho&&h('div',{className:'sv-s'},'El documento con fotos permite hasta 600 envíos. Elige un mensajero, un cliente o un estado.')),
    h('div',{className:'sv-fi',style:{marginTop:15,justifyContent:'flex-end'}},Btn('Cerrar',p.onClose,'',{disabled:!!o})));}

// ── Ficha del paquete ──
function Ficha(x){var p=x.p,_e=useState(null),e=_e[0],setE=_e[1],_h=useState(null),hi=_h[0],setHi=_h[1];
  useEffect(function(){var ok=true;if(!p.codigo)return;
    db.from('envios').select('codigo,estado,telefono,foto_etiqueta,nota,nota_admin,cobro_monto,monto').eq('codigo',p.codigo).maybeSingle().then(function(r){if(ok&&r&&r.data)setE(r.data);},function(){});
    db.from('historial_envios').select('id,estado,nota,usuario,canal,created_at,gestion_distancia_m').eq('codigo_envio',p.codigo).order('created_at',{ascending:false}).limit(12).then(function(r){if(ok)setHi((r&&r.data)||[]);},function(){if(ok)setHi([]);});return function(){ok=false;};},[p.codigo,p.ts_final]);
  var pp=e&&!p.etiqueta&&esUrl(e.foto_etiqueta)?Object.assign({},p,{etiqueta:e.foto_etiqueta}):p,L=x.fotosDe(pp),mm=motivos(p),es=estTxt(p),EI=A.estadoInfo;var act=e?e.estado:p.estado;
  return h('div',{className:'cj'},
    h('div',{style:{display:'flex',gap:9,alignItems:'flex-start'}},x.movil&&Btn('Volver',x.onVolver),h('div',{style:{flex:1,minWidth:0}},h('div',{className:'sv-h2'},nombre(p)),h('div',{className:'sv-s'},lugar(p))),
      !x.movil&&h('div',{style:{display:'flex',gap:6}},Btn('‹',function(){x.onMover(-1);},'',{'aria-label':'Paquete anterior',style:{padding:'4px 12px',fontSize:18}}),Btn('›',function(){x.onMover(1);},'',{'aria-label':'Paquete siguiente',style:{padding:'4px 12px',fontSize:18}}),Btn('Cerrar',x.onVolver))),
    h('div',{style:{margin:'9px 0 12px',fontSize:13.5}},h('b',{style:{color:es[1]}},es[0]+(p.ts_final?' '+hora(p.ts_final):'')),h('span',{className:'sv-s'},'  '+[p.codigo,p.cliente].filter(Boolean).join(' · ')),x.onAbrirRuta&&h('div',{style:{marginTop:5}},'Lo lleva ',h('button',{type:'button',onClick:x.onAbrirRuta,style:{background:'none',border:0,padding:0,color:OR,fontWeight:700,textDecoration:'underline',cursor:'pointer',fontSize:'inherit'}},tit(x.mensajero))),+p.monto>0&&h('div',{style:{color:OR,fontWeight:700,marginTop:3}},'Por cobrar $'+fmt(p.monto))),
    p.indicacion&&h('div',{className:'sv-s',style:{marginBottom:12}},h('b',{style:{color:'#f1ecda'}},'Indicación: '),p.indicacion),
    L.length?h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:9}},L.map(function(f,i){return h(Foto,{key:i,g:true,u:f.u,t:f.t,onClick:function(){x.onVisor({fotos:L,i:i});}});})):h('div',{className:'sv-av'},p.estado_final?'Esta gestión no tiene fotos.':'Aún no tiene fotos de entrega.'),
    (p.falta||(mm.length>0))&&h('div',{className:'sv-av'+(p.falta?' ro':''),style:{marginTop:13}},p.falta&&h('p',null,h('b',null,'Detectado por el sistema: '),p.falta.motivo),p.falta&&p.falta.comentario&&h('p',null,p.falta.comentario),!p.falta&&mm.map(function(m){return h('p',{key:m},m);}),
      (p.rev||p.rep)&&h('p',{className:'sv-s'},p.rev?(p.rev.r==='ok'?'Revisada por ':'Reportada por ')+tit(p.rev.por):'Reportada por '+tit(p.rep.por))),
    p.auto&&!p.falta&&!mm.length&&h('div',{className:'sv-s',style:{marginTop:11,color:p.auto.v==='ok'?VE:AM}},p.auto.v==='ok'?'Fotos revisadas: completas':'Fotos revisadas: '+((p.auto.d&&p.auto.d.resumen)||'falta evidencia')),
    h('div',{className:'sv-fi',style:{marginTop:12}},x.onBien&&h(Accion,{t:p.falta?'Descartar':'Está bien',f:x.onBien,s:{flex:1}}),x.onMal&&(p.estado_final||p.falta)&&h(Accion,{t:p.falta?'Confirmar falta':'Reportar falta',c:'r',f:x.onMal,s:{flex:1}})),
    comentario(p)&&h('div',{style:{marginTop:12,fontSize:13.5}},h('b',{style:{color:OR}},'Comentario del mensajero: '),comentario(p)),
    h('div',{className:'sv-h3'},'Compartir'),
    h('div',{className:'sv-fi'},h(LinkSeg,{c:p.codigo,g:1}),window.BotonPDFIdiomas&&h(window.BotonPDFIdiomas,{codigo:p.codigo,className:'sv-b',onError:function(){x.toast('No se pudo generar el PDF');}}),h(Copiar,{v:p.codigo,t:'Copiar código'})),
    h('div',{className:'sv-h3'},'Gestionar'),
    h('div',{style:{fontSize:13.5,marginBottom:10}},'Estado actual: ',h('b',null,EI&&act?EI(act).label:act||'—'),', con ',h('b',null,tit(norm(p.mensajero_hoy))||'nadie')),
    h('div',{className:'sv-fi'},x.onFirmar&&act==='en_ruta'&&Btn('Subir foto y firmar',x.onFirmar,'p',{style:{flex:'1 1 150px'}}),x.onGestionar&&Btn('Cambiar estado o mensajero',x.onGestionar,x.onFirmar&&act==='en_ruta'?'':'p',{style:{flex:'1 1 150px'}}),e&&telOk(e.telefono)&&h('a',{className:'sv-b',style:{flex:'1 1 150px'},href:'tel:'+telOk(e.telefono)},'Llamar al destinatario')),
    h('div',{className:'sv-h3'},'Historial'),
    !hi?h('div',{className:'sv-s'},'Cargando…'):h('div',{className:'sv-hi'},hi.length?hi.map(function(q){return h('div',{key:q.id},h('b',null,hora(q.created_at)),(EI?EI(q.estado).label:q.estado)+(q.usuario?' por '+tit(norm(q.usuario)):'')+(q.gestion_distancia_m!=null?', a '+fmt(q.gestion_distancia_m)+' m de la dirección':''),h('span',{className:'sv-s'},'  '+new Date(q.created_at).toLocaleDateString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit'})),q.nota&&h('div',{className:'sv-s'},q.nota));}):'Sin movimientos.'));}

// ── Reportar una falta: motivo del reglamento y observación ──
function Falta(p){var x=p.p,f=x.falta,CAT=A.CATALOGO_FALTAS_REGLAMENTO||[],mm=motivos(x),EQ={'Devolver paquete sin respaldo de la gestion realizada':'Devolver paquete sin respaldo'};
  var sug=f?(EQ[f.motivo]||f.motivo):mm.length?((x.senales||[]).indexOf('sin_respaldo')>=0?'Devolver paquete sin respaldo':'Entrega sin evidencia obligatoria completa (etiqueta / fachada / entrega / datos receptor)'):'';
  var _m=useState(sug),m=_m[0],setM=_m[1],_t=useState(''),t=_t[0],setT=_t[1],_o=useState(false),o=_o[0],setO=_o[1],en=CAT.some(function(c){return c.label===m;}),otro=/^Otro/.test(m),falta=!m||(otro&&!t.trim());
  function ok(){if(falta||o)return;setO(true);p.onOk(m,t.trim()).then(function(r){if(!r)setO(false);},function(){setO(false);});}
  return h(Capa,{onClose:o?function(){}:p.onClose},h('div',{className:'sv-h2'},f?'Confirmar falta':'Reportar falta'),h('div',{className:'sv-s',style:{margin:'4px 0 12px'}},[tit(p.mensajero),nombre(x),x.codigo].filter(function(v,i,a){return v&&a.indexOf(v)===i;}).join(' · ')),
    (f||mm.length>0)&&h('div',{className:'sv-av',style:{marginBottom:13}},f?h(R.Fragment,null,h('p',null,h('b',null,'Detectado por el sistema: '),f.motivo),f.comentario&&h('p',null,f.comentario)):mm.map(function(q){return h('p',{key:q},q);})),
    h('label',{style:{display:'block',fontWeight:700,marginBottom:5}},'Qué falta estás reportando',h('select',{className:'sv-in',autoFocus:true,style:{marginTop:5,fontWeight:400},value:m,disabled:o,onChange:function(e){setM(e.target.value);}},h('option',{value:''},'Elige una falta'),m&&!en&&h('option',{value:m},m),
      ['Leve','Grave','Crítica','Otro'].map(function(g){var L=CAT.filter(function(c){return c.grupo===g;});return L.length?h('optgroup',{key:g,label:g},L.map(function(c){return h('option',{key:c.label,value:c.label},c.label);})):null;}))),
    h('label',{style:{display:'block',fontWeight:700,marginTop:13}},otro?'Describe la falta':'Observación (opcional)',h('textarea',{className:'sv-in',rows:3,style:{marginTop:5,resize:'vertical',fontWeight:400},value:t,disabled:o,placeholder:'Ej.: hablé con el mensajero y dice que el cliente no quiso foto',onChange:function(e){setT(e.target.value);}})),
    h('div',{className:'sv-s',style:{marginTop:8}},'Queda en Incidencias a tu nombre, con las fotos.'),
    h('div',{className:'sv-fi',style:{marginTop:15,justifyContent:'flex-end'}},p.onMulta&&Btn('Aplicar multa',p.onMulta,'',{disabled:o,style:{marginRight:'auto'}}),Btn('Cancelar',p.onClose,'',{disabled:o}),Btn(o?'Guardando…':f?'Confirmar falta':'Reportar falta',ok,'r',{disabled:falta||o})));}

// ── Teléfono del mensajero ──
function Telefono(p){var _t=useState(p.f.tel?telVer(p.f.tel):''),t=_t[0],setT=_t[1],_o=useState(false),o=_o[0],setO=_o[1],ok=telOk(t);
  function g(){if(!ok||o)return;setO(true);db.from('mensajeros_contacto').upsert({mensajero:p.f.n,telefono:ok,updated_at:new Date().toISOString(),updated_by:yo()},{onConflict:'mensajero'}).then(function(r){setO(false);if(r.error){p.toast('No se pudo guardar: '+r.error.message);return;}p.toast('Teléfono guardado');p.onOk(ok);},function(){setO(false);p.toast('No se pudo guardar');});}
  return h(Capa,{onClose:p.onClose},h('div',{className:'sv-h2'},'Teléfono de '+tit(p.f.n)),h('p',{style:{margin:'7px 0 13px'}},'Se guarda una vez y desde ahí puedes llamar o escribir por WhatsApp con un toque. Solo lo ve el equipo administrativo.'),
    h('input',{className:'sv-in',type:'tel',inputMode:'tel',autoFocus:true,value:t,placeholder:'9 1234 5678','aria-label':'Teléfono',onChange:function(e){setT(e.target.value);},onKeyDown:function(e){if(e.key==='Enter')g();}}),t&&!ok&&h('div',{className:'sv-s',style:{color:AM,marginTop:6}},'Debe ser un celular de 9 dígitos que empiece en 9.'),
    h('div',{className:'sv-fi',style:{marginTop:15,justifyContent:'flex-end'}},Btn('Cancelar',p.onClose),Btn(o?'Guardando…':'Guardar teléfono',g,'p',{disabled:!ok||o})));}

// ── Aviso a la app del mensajero ──
var TXT=[['Activa tu ubicación','Activa tu ubicación','Tu GPS no está llegando. Abre la app y activa la ubicación para seguir tu ruta.'],['Llevas rato sin avanzar','¿Cómo vas?','Llevas un rato sin movimientos. Si tienes un problema, llámanos ahora.'],['Faltan fotos','Faltan fotos','Recuerda subir foto de la etiqueta, de la fachada con numeración y de la entrega en cada paquete.'],['Apura el ritmo','Ritmo de entrega','Vas por debajo del ritmo para terminar a las 22:00. Si no alcanzas, avísanos para apoyarte.']];
function Aviso(p){var _t=useState(''),t=_t[0],setT=_t[1],_m=useState(''),m=_m[0],setM=_m[1],_o=useState(false),o=_o[0],setO=_o[1];
  function env(){if(o||!t.trim()||!m.trim())return;setO(true);A.enviarNotificacionPush(p.f.raw,t.trim(),m.trim()).then(function(r){setO(false);if(r&&r.ok){p.toast(r.enviados?'Aviso enviado a '+tit(p.f.n):'Quedó guardado en sus avisos, pero su celular no tiene notificaciones activas');p.onClose();}else p.toast('No se pudo enviar: '+((r&&r.error)||'sin conexión'));});}
  return h(Capa,{onClose:p.onClose},h('div',{className:'sv-h2'},'Aviso para '+tit(p.f.n)),h('div',{className:'sv-fi',style:{margin:'12px 0'}},TXT.map(function(x){return Btn(x[0],function(){setT(x[1]);setM(x[2]);},m===x[2]?'on':'',{key:x[0]});})),
    h('input',{className:'sv-in',value:t,placeholder:'Título','aria-label':'Título',onChange:function(e){setT(e.target.value);}}),h('textarea',{className:'sv-in',rows:3,style:{marginTop:9,resize:'vertical'},value:m,placeholder:'Mensaje','aria-label':'Mensaje',onChange:function(e){setM(e.target.value);}}),
    h('div',{className:'sv-fi',style:{marginTop:14,justifyContent:'flex-end'}},Btn('Cancelar',p.onClose),Btn(o?'Enviando…':'Enviar aviso',env,'p',{disabled:o||!t.trim()||!m.trim()})));}

// ── Pasar pendientes a otro mensajero (misma regla y registro que Envíos) ──
function Reasignar(p){var L=p.pend.filter(function(x){return x.estado==='en_ruta'&&norm(x.mensajero_hoy)===p.f.n;});
  var _s=useState({}),s=_s[0],setS=_s[1],_d=useState(''),d=_d[0],setD=_d[1],_c=useState(false),conf=_c[0],setC=_c[1],_o=useState(0),o=_o[0],setO=_o[1];var G=ficha(),M=((G&&G.props.mensajeros)||[]).filter(function(m){return m.activo!==false&&norm(m.nombre)!==p.f.n&&!EXCLUIR[norm(m.nombre)];}).slice().sort(function(a,b){return a.nombre.localeCompare(b.nombre);});
  var el=L.filter(function(x){return s[x.codigo];}),com={};L.forEach(function(x){com[x.comuna]=(com[x.comuna]||0)+1;});
  async function hacer(){setO(1);var id=null,ok=0,mal=[],u=yo();
    if(el.length>1){var em=null;try{var se=await db.auth.getSession();em=se.data.session.user.email;}catch(e){}var pc={};el.forEach(function(x){pc[x.cliente||'']=(pc[x.cliente||'']||0)+1;});
      var r=await db.from('acciones_masivas_log').insert({usuario:u,email:em,modulo:'seguimiento_vivo',accion:'asignar_mensajero',valor_nuevo:d,cantidad:el.length,desglose:{porEstado:{en_ruta:el.length},porCliente:pc},filtros:{mensajeroAnterior:p.f.n},codigos:el.map(function(x){return x.codigo;}),contexto:{versionApp:window.__MODULES_VERSION||null,userAgent:navigator.userAgent}}).select('id').single();
      if(r.error||!r.data){setO(0);p.toast('No se pudo registrar la acción, no se movió ningún paquete');return;}id=r.data.id;}
    for(var i=0;i<el.length;i++){var x=el[i];setO(i+1);
      // Solo se mueve si sigue en ruta con el mismo mensajero: si lo entregó recién, no se toca.
      var z=await db.from('envios').update({mensajero:d,estado:'en_ruta'}).eq('codigo',x.codigo).eq('estado','en_ruta').eq('mensajero',x.mensajero_hoy).select('codigo');
      if(z.error||!z.data||!z.data.length)mal.push(x.codigo);else{ok++;await A.sbRegistrarHistorial(x.codigo,'en_ruta','Asignado a '+d+' desde panel admin',u,'panel_admin');}}
    if(id)await db.from('acciones_masivas_log').update({procesados:ok,fallidos:mal.length,estado:mal.length?'terminada_con_fallas':'terminada',terminado_en:new Date().toISOString()}).eq('id',id);
    p.toast(pl(ok,'paquete pasó','paquetes pasaron')+' a '+tit(norm(d))+(mal.length?'. '+pl(mal.length,'no se movió porque ya cambió','no se movieron porque ya cambiaron'):''));p.onClose();}
  return h(Capa,{onClose:o?function(){}:p.onClose},h('div',{className:'sv-h2'},'Reasignar pendientes de '+tit(p.f.n)),
    !L.length?h('p',null,'No tiene paquetes en ruta para mover.'):h(R.Fragment,null,h('p',{style:{margin:'6px 0 11px'}},'Elige por comuna o uno por uno.'),
      h('div',{className:'sv-fi',style:{marginBottom:10}},Object.keys(com).sort(function(a,b){return com[b]-com[a];}).map(function(c){var de=L.filter(function(x){return x.comuna===c;}),t=de.every(function(x){return s[x.codigo];});return Btn(tit(c)+' '+com[c],function(){setC(false);setS(function(v){var n=Object.assign({},v);de.forEach(function(x){n[x.codigo]=!t;});return n;});},t?'on':'',{key:c,disabled:!!o});})),
      h('div',{style:{maxHeight:230,overflowY:'auto',border:'1px solid rgba(255,255,255,.1)',borderRadius:12}},L.map(function(x){return h('label',{key:x.codigo,style:{display:'flex',gap:11,alignItems:'center',padding:'9px 12px',borderBottom:'1px solid rgba(255,255,255,.07)',cursor:'pointer'}},h('input',{type:'checkbox',disabled:!!o,checked:!!s[x.codigo],onChange:function(){setC(false);setS(function(v){var n=Object.assign({},v);n[x.codigo]=!v[x.codigo];return n;});},style:{width:18,height:18,accentColor:'#c8a84b',flex:'none'}}),h('span',{style:{minWidth:0}},h('b',null,tit(x.destinatario)||x.codigo),h('div',{className:'sv-s'},[x.direccion,tit(x.comuna)].filter(Boolean).join(', '))));})),
      h('select',{className:'sv-in',style:{marginTop:12},'aria-label':'Mensajero que recibe',disabled:!!o,value:d,onChange:function(e){setD(e.target.value);setC(false);}},h('option',{value:''},'Pasar a…'),M.map(function(m){return h('option',{key:m.id||m.nombre,value:m.nombre},tit(norm(m.nombre)));})),
      conf&&!o&&h('div',{className:'sv-av',style:{marginTop:12}},'Vas a pasar '+pl(el.length,'paquete','paquetes')+' de '+tit(p.f.n)+' a '+tit(norm(d))+'. Quedan en ruta a nombre del nuevo mensajero. Confirma que ya coordinaron la entrega física.')),
    h('div',{className:'sv-fi',style:{marginTop:15,justifyContent:'flex-end'}},Btn(L.length?'Cancelar':'Cerrar',p.onClose,'',{disabled:!!o}),L.length>0&&Btn(o?'Moviendo '+o+' de '+el.length+'…':conf?'Sí, pasar '+pl(el.length,'paquete','paquetes'):'Reasignar',function(){if(conf)hacer();else setC(true);},'p',{disabled:!!o||!el.length||!d})));}

window.SeguimientoVivo=SeguimientoVivo;
})();
