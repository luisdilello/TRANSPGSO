// Jornada (23-12-2026): guía del día y checklist del equipo administrativo en un solo diagrama de flujo.
// Vistas: dia (mi jornada) · casos (qué hacer si…) · descargas · equipo (avance, solo Luis) · control (qué ve cada uno, solo Luis).
// Pasos: tabla jornada_pasos. Cada persona recibe de la base SOLO lo que Luis le aprobó (columna personas).
// Marcas: tabla checklist_dia. Pendientes en vivo: función jornada_conteos (solo cantidades).
// En los textos, lo que va entre [corchetes] es un botón real: la guía lo ilumina en pantalla.
(function(){
if(window.Jornada)return;
var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useLayoutEffect=React.useLayoutEffect,useRef=React.useRef;
var A=window.__app||{},db=A.db;
var GENTE=[['FERNANDO ZUÑIGA','Fernando','Jefe de Operaciones'],['YOHANA VIVAS','Yohana','Supervisora de Operaciones'],['LIZ TROMPIZ','Liz','Operadora · 08:30 a 17:30'],['HIRAM GUARIRAPA','Hiram','Operador · 17:30 a 23:00'],['JOSE VIVAS','José','Administración'],['LUIS DI LELLO','Luis','Dirección']];
var ETAPAS=[['apertura','Apertura','08:30',8.5,10],['carga','Ingreso de carga','09:00',10,13],['salida','Salida a ruta','12:00',13,17.5],['calle','En la calle','13:00',17.5,22],['cierre','Cierre','22:00',22,25],['semana','Cada lunes','Lunes',0,0],['mes','Fin de mes','Mes',0,0]];
var DIAS_T={dia:'Todos los días',lunes:'Lunes',mes1:'Primer lunes del mes',finmes:'Fin de mes',libre:'Cuando haga falta'};
var MET={bodega_sin_asignar:'en bodega sin mensajero',bodega_fecha:'guardados por fecha',reprogramados:'reprogramados sin salir',atrasados:'con más de 2 días',en_ruta:'todavía en ruta',en_ruta_antes:'en ruta de días anteriores',cancelados_por_recibir:'cancelados por recibir',cancelados_en_bodega:'cancelados en bodega por devolver',sin_comuna:'sin comuna',no_registrados:'códigos sin registrar',sugeridas:'faltas por revisar',por_gestionar:'incidencias por gestionar',por_decidir:'incidencias por decidir',inicios_no_cuadran:'inicios que no cuadran',siniestros_por_revisar:'posibles siniestros',por_rendir:'cobros por rendir'};
var SEC={'dashboard':['Dashboard','dashboard'],'checklist':['Jornada › Carga e inicios de ruta','checklist'],'envios':['Envíos','envios'],'consulta-express':['Consulta Express','consulta-express'],'colecta-admin':['Colecta › Lector/Scanner','colecta-admin'],'etiquetas':['Colecta › Envíos Manuales','etiquetas'],
 'archivo-pago':['Administración › Archivo de Pago','archivo-pago'],'consumos':['Administración › Consumos','consumos'],'retiros-control':['Administración › Retiros','retiros-control'],'pagos|cobros':['Administración › Cobros a Clientes','cobros-clientes'],'conciliacion':['Administración › Conciliación Bancaria','conciliacion'],'por-cobrar':['Administración › Control Por cobrar','por-cobrar'],'ruleta':['Administración › Ruleta de incentivos','ruleta'],'cierre':['Administración › Cierre de Mes','cierre'],
 'plan-salida':['Operaciones › Plan de salida','plan-salida'],'ruta-vivo':['Operaciones › KPI Mensajeros','ruta-vivo'],'firmas':['Operaciones › Firmas Operadores','firmas'],'firmas-vivo':['Operaciones › Firmas en Vivo','firmas-vivo'],'incidencias':['Operaciones › Incidencias','incidencias'],'banco-incidencias':['Operaciones › Banco de incidencias','banco-incidencias'],'mapa-rutas':['Operaciones › Mapas y Rutas','mapa-rutas'],'comunicados':['Operaciones › Comunicados','comunicados'],'supervision':['Operaciones › Supervisión','supervision'],
 'informes|cierre':['Informes › Informe de cierre','informe-cierre'],'informes|novedades':['Informes › Novedades del día','novedades'],'informes|libre':['Informes › Informe libre','informe-libre'],'informes|retornos':['Informes › Actas de retorno','actas-retorno'],'informes|siniestros':['Informes › Actas de siniestro','actas-siniestro'],'clientes':['Sistema › Clientes','clientes'],'mensajeros':['Sistema › Mensajeros','mensajeros']};
var DIAS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function hoyCL(){return A.fechaHoyCL?A.fechaHoyCL():new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function horaCL(){var p=new Date().toLocaleTimeString('en-GB',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit'}).split(':');return +p[0]+(+p[1])/60;}
function hm(iso){try{return new Date(iso).toLocaleTimeString('es-CL',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit',hour12:false});}catch(e){return'';}}
function D(s){return new Date(s+'T12:00:00');}
function largo(s){var d=D(s);return DIAS[d.getDay()]+' '+d.getDate()+' de '+MESES[d.getMonth()];}
function mas(s,n){var d=D(s);d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function norm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim();}
function limpio(s){return norm(s).replace(/^[^A-Z0-9]+/,'').replace(/[^A-Z0-9%)]+$/,'');}
function corto(n){var g=GENTE.filter(function(x){return norm(x[0])===norm(n);})[0];return g?g[1]:n;}
function toca(dia,f){var d=D(f),w=d.getDay(),n=d.getDate(),u=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();if(dia==='libre')return false;if(dia==='lunes')return w===1;if(dia==='mes1')return w===1&&n<=7;if(dia==='finmes')return n>u-3;return true;}
function etapaAhora(){var t=horaCL();if(t<3)return'cierre';for(var i=0;i<5;i++)if(t<ETAPAS[i][4])return ETAPAS[i][0];return'cierre';}
function nomSec(s){return SEC[s]?SEC[s][0]:s;}
function puedeVer(s){if(!s||!SEC[s])return true;return window.__acc?!!window.__acc(SEC[s][1]):true;}
function miNombre(){return norm((A.perfil||{}).nombre);}
function ir(d){if(window.__irA)window.__irA(d);}

var css=''
+'.jr{color:#f1ecda;font-family:"DM Sans",system-ui,sans-serif;display:grid;gap:14px}.jr *{box-sizing:border-box}.jr button{font-family:inherit}'
+'.jr-caja{position:relative;border-radius:22px;background:radial-gradient(120% 170% at 12% 0%,#3b402c 0%,#23271a 48%,#14170f 100%);border:1px solid rgba(200,168,75,.34);box-shadow:0 20px 44px rgba(20,22,15,.28),inset 0 1px 0 rgba(255,255,255,.08);padding:18px 20px;min-width:0}'
+'.jr-h1{font-family:"Bebas Neue",sans-serif;font-weight:400;font-size:34px;letter-spacing:1.6px;line-height:1;margin:0;color:#fff}.jr-h2{font-family:"Bebas Neue",sans-serif;font-weight:400;font-size:25px;letter-spacing:1.2px;line-height:1;margin:0;color:#fff}.jr-sub{font-size:13.5px;color:rgba(233,228,210,.74);line-height:1.45}'
+'.jr-b{border:1px solid rgba(232,199,102,.42);background:rgba(255,255,255,.05);color:#f1ecda;border-radius:11px;padding:9px 14px;font-weight:700;font-size:13px;cursor:pointer;transition:background .15s,transform .12s;min-height:40px}.jr-b:hover{background:rgba(232,199,102,.16)}.jr-b:active{transform:translateY(1px)}.jr-b:disabled{opacity:.45;cursor:default}.jr-b.on{background:#e8c766;color:#1a1d13;border-color:#e8c766}'
+'.jr-b.pri{background:linear-gradient(180deg,#f0d27a,#c8a84b);color:#1a1d13;border-color:#c8a84b;box-shadow:0 4px 0 #7d6526,0 10px 20px rgba(0,0,0,.3)}.jr-b.pri:hover{filter:brightness(1.06)}.jr-b.pri:active{transform:translateY(3px);box-shadow:0 1px 0 #7d6526}.jr-b.ok{background:linear-gradient(180deg,#6fdca1,#3fae76);color:#0d1a12;border-color:#3fae76}.jr-b.mini{padding:6px 10px;min-height:32px;font-size:12px}'
+'.jr :focus-visible{outline:2px solid #ffe59a;outline-offset:2px}'
+'.jr-in{width:100%;border:1px solid rgba(232,199,102,.38);background:rgba(0,0,0,.28);color:#f1ecda;border-radius:11px;padding:10px 12px;font-family:inherit;font-size:14px;color-scheme:dark}.jr-in::placeholder{color:rgba(233,228,210,.5)}'
+'.jr-k{display:inline-block;background:rgba(232,199,102,.16);border:1px solid rgba(232,199,102,.5);color:#f3d98b;border-radius:7px;padding:0 7px;font-weight:700;font-size:.93em;line-height:1.55;white-space:normal}'
+'.jr-flujo{position:relative;padding:4px 0}.jr-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}'
+'.jr-fila{display:grid;gap:34px;margin-bottom:34px;position:relative}'
+'.jr-nodo{position:relative;text-align:left;width:100%;border-radius:18px;border:1px solid rgba(232,199,102,.26);background:linear-gradient(170deg,#3a3f2d,#23271b);color:#f1ecda;padding:14px 15px 13px;cursor:pointer;box-shadow:0 7px 0 #0f120b,0 18px 26px rgba(0,0,0,.34),inset 0 1px 0 rgba(255,255,255,.1);transition:transform .16s,box-shadow .16s,border-color .16s;display:grid;gap:9px;align-content:start;min-height:122px}'
+'.jr-nodo:hover{transform:translateY(-3px);box-shadow:0 10px 0 #0f120b,0 24px 32px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.14)}.jr-nodo.ab{border-color:#e8c766;box-shadow:0 7px 0 #7d6526,0 18px 30px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.16)}.jr-nodo.he{background:linear-gradient(170deg,#234233,#172a20);border-color:rgba(95,207,146,.5)}.jr-nodo.sig{border-color:#e8c766}'
+'.jr-num{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;font-family:"Bebas Neue",sans-serif;font-size:19px;background:rgba(232,199,102,.16);color:#e8c766;border:1px solid rgba(232,199,102,.4)}.he .jr-num{background:#5fcf92;color:#10140c;border-color:#5fcf92}'
+'.jr-tit{font-weight:700;font-size:15px;line-height:1.28}.jr-chip{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;line-height:1.4}'
+'.jr-c-am{background:rgba(242,180,90,.16);color:#f7c67e}.jr-c-ve{background:rgba(95,207,146,.16);color:#7fe0ab}.jr-c-gr{background:rgba(255,255,255,.08);color:rgba(233,228,210,.8)}.jr-c-ro{background:rgba(255,120,110,.16);color:#ff9d94}'
+'.jr-det{border-radius:20px;border:1px solid rgba(232,199,102,.5);background:linear-gradient(180deg,rgba(18,21,13,.96),rgba(26,30,20,.96));padding:18px;margin:-12px 0 34px;display:grid;gap:16px;animation:jrAbre .24s ease-out;position:relative;z-index:2}@keyframes jrAbre{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}'
+'.jr-dos{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:20px}@media(max-width:820px){.jr-dos{grid-template-columns:minmax(0,1fr)}}'
+'.jr-pasos{list-style:none;margin:0;padding:0;display:grid;gap:10px;counter-reset:p}.jr-pasos li{display:flex;gap:12px;font-size:14.5px;line-height:1.5;counter-increment:p}.jr-pasos li:before{content:counter(p);flex-shrink:0;width:25px;height:25px;border-radius:8px;background:rgba(232,199,102,.16);color:#e8c766;display:grid;place-items:center;font-weight:700;font-size:13px}'
+'.jr-blo{font-size:14px;line-height:1.5}.jr-blo b.t{display:block;font-size:13px;color:#e8c766;margin-bottom:3px}.jr-blo ul{margin:0;padding-left:18px}'
+'.jr-et{display:flex;align-items:center;gap:12px;width:100%;background:none;border:none;color:inherit;text-align:left;cursor:pointer;padding:4px 0;flex-wrap:wrap}'
+'.jr-tabla{overflow-x:auto;margin:0 -4px;padding:0 4px}.jr table.jr-mat{width:100%;border-collapse:separate;border-spacing:0 5px;min-width:720px;background:none!important}.jr .jr-mat thead,.jr .jr-mat tbody,.jr .jr-mat tr,.jr .jr-mat tr:hover{background:none!important;box-shadow:none!important}.jr .jr-mat th{font-size:12.5px;font-weight:700;color:rgba(233,228,210,.8);padding:4px 6px;text-align:center;background:none!important;border:none!important;letter-spacing:0;text-transform:none;position:static;font-family:inherit}.jr .jr-mat td{background:rgba(255,255,255,.05)!important;color:#f1ecda!important;padding:8px 6px;text-align:center;vertical-align:middle;border:none!important}.jr .jr-mat td.jr-ed{background:none!important;padding:0}.jr .jr-mat td:first-child{border-radius:12px 0 0 12px;text-align:left;padding-left:12px}.jr .jr-mat td:last-child{border-radius:0 12px 12px 0}'
+'.jr-ck{width:34px;height:34px;border-radius:10px;border:2px solid rgba(255,255,255,.26);background:transparent;cursor:pointer;display:inline-grid;place-items:center;color:#10140c;position:relative;padding:0}.jr-ck.su{border-style:dashed;border-color:#e8c766}.jr-ck.on{background:#5fcf92;border-color:#5fcf92;border-style:solid}.jr-ck.sa:after{content:"!";position:absolute;right:-7px;top:-7px;width:16px;height:16px;border-radius:50%;background:#f2745f;color:#fff;font-size:11px;font-weight:700;display:grid;place-items:center}'
+'.jr-arbol{display:flex;gap:58px;align-items:stretch;position:relative;min-width:max-content;padding:8px 6px}.jr-col{display:flex;flex-direction:column;justify-content:center;gap:18px;width:236px;position:relative;z-index:1}'
+'.jr-q{border-radius:18px;border:1px solid rgba(232,199,102,.45);background:linear-gradient(170deg,#474b32,#2b2f20);padding:14px;box-shadow:0 7px 0 #0f120b,0 16px 24px rgba(0,0,0,.35);transition:opacity .2s;display:grid;gap:10px}.jr-q .t{font-weight:700;font-size:14.5px;line-height:1.35}'
+'.jr-op{width:100%;text-align:left;border-radius:10px;border:1px solid rgba(232,199,102,.35);background:rgba(0,0,0,.24);color:#f1ecda;padding:8px 11px;font-size:13.5px;font-weight:700;cursor:pointer;min-height:38px}.jr-op:hover{background:rgba(232,199,102,.18)}.jr-op.on{background:#e8c766;color:#1a1d13}'
+'.jr-fin{width:100%;text-align:left;border-radius:18px;border:1px solid rgba(95,207,146,.4);background:linear-gradient(170deg,#26392c,#18241c);color:#f1ecda;padding:13px 14px;box-shadow:0 7px 0 #0c120e,0 16px 24px rgba(0,0,0,.35);cursor:pointer;transition:opacity .2s;font-weight:700;font-size:14.5px;line-height:1.35}.jr-fin.on{border-color:#5fcf92;box-shadow:0 7px 0 #2b6b4a,0 16px 30px rgba(0,0,0,.45)}.jr-apa{opacity:.42}'
+'.jr-luz{stroke-dasharray:3 15;animation:jrLuz 1.1s linear infinite}@keyframes jrLuz{to{stroke-dashoffset:-18}}'
+'.jr-late{animation:jrLate 2s ease-in-out infinite}@keyframes jrLate{50%{opacity:.35}}'
+'@media(max-width:640px){.jr-caja{padding:15px 13px;border-radius:18px}.jr-h1{font-size:29px}.jr-fila{gap:28px;margin-bottom:28px}.jr-nodo{min-height:0}.jr-det{padding:14px;margin-top:-8px}}'
+'@media(prefers-reduced-motion:reduce){.jr-luz,.jr-late,.jr-det{animation:none}.jr-nodo{transition:none}}'
// guía flotante
+'#jr-guia{position:fixed;right:18px;bottom:18px;z-index:99980;width:min(370px,calc(100vw - 24px));background:linear-gradient(170deg,#2f3424,#171a11);color:#f1ecda;border:1px solid #c8a84b;border-radius:18px;box-shadow:0 26px 60px rgba(0,0,0,.5);padding:15px 16px;font-family:"DM Sans",system-ui,sans-serif}#jr-guia.izq{right:auto;left:18px}#jr-guia button{font-family:inherit}@media(max-width:640px){#jr-guia,#jr-guia.izq{left:12px;right:12px;bottom:12px;width:auto}}'
+'#jr-aro{position:fixed;z-index:99970;pointer-events:none;border:3px solid #ffd35c;border-radius:14px;box-shadow:0 0 0 5px rgba(255,211,92,.28),0 0 34px 6px rgba(255,211,92,.55);transition:all .22s ease;animation:jrAro 1.3s ease-in-out infinite}@keyframes jrAro{50%{box-shadow:0 0 0 11px rgba(255,211,92,.14),0 0 44px 12px rgba(255,211,92,.4)}}'
+'#jr-pil{position:fixed;left:16px;bottom:16px;z-index:9000;display:flex;align-items:center;gap:10px;max-width:min(360px,calc(100vw - 32px));border:1px solid #c8a84b;border-radius:999px;background:linear-gradient(170deg,#343926,#181b12);color:#f1ecda;padding:7px 15px 7px 8px;font:700 13px "DM Sans",system-ui,sans-serif;cursor:pointer;box-shadow:0 12px 28px rgba(0,0,0,.35);text-align:left}#jr-pil i{font-style:normal;flex-shrink:0;min-width:42px;height:30px;padding:0 8px;border-radius:999px;display:grid;place-items:center;background:#e8c766;color:#1a1d13;font-weight:700;font-size:12.5px}#jr-pil span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}';
(function(){var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);})();

function secDe(t){var m=String(t||'').match(/^\s*\{([^}]+)\}/);return m&&SEC[m[1]]?m[1]:'';}
function sinSec(t){return String(t||'').replace(/^\s*\{[^}]+\}\s*/,'');}
function rico(t){return sinSec(t).split(/(\[[^\]]+\])/).map(function(x,i){return x.charAt(0)==='['?h('span',{key:i,className:'jr-k'},x.slice(1,-1)):x;});}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function ricoH(t){return esc(sinSec(t)).replace(/\[([^\]]+)\]/g,'<span class="jr-k">$1</span>');}
function botonDe(t){var m=String(t||'').match(/\[([^\]]+)\]/);return m?m[1]:'';}
function Tilde(p){return h('svg',{width:p.t||16,height:p.t||16,viewBox:'0 0 16 16','aria-hidden':true},h('path',{d:'M3 8.5l3.4 3.4L13 4.8',fill:'none',stroke:'currentColor',strokeWidth:2.6,strokeLinecap:'round',strokeLinejoin:'round'}));}

// ───────── Guía en pantalla: lleva a la sección e ilumina el botón de cada paso ─────────
var G=null;
function buscarBoton(txt){var b=limpio(txt);if(!b)return null;var raiz=[].slice.call(document.querySelectorAll('.modal'));if(!raiz.length)raiz=[document.body];var mejor=null,pm=1e9;
  raiz.forEach(function(r){[].forEach.call(r.querySelectorAll('button,a,select,input,textarea,label,summary,[role=button],[role=tab],div,span'),function(e){
    if(e.closest('.jr,#jr-guia,#jr-pil,.nav-btn,.nav-dropdown'))return;var t;
    if(e.tagName==='INPUT'||e.tagName==='TEXTAREA')t=e.placeholder||'';else if(e.tagName==='SELECT')t=(e.options[0]||{}).text||'';else{if(e.childElementCount>7)return;t=e.textContent||'';if(t.length>b.length+70)return;}
    t=limpio(t);if(!t)return;var p;if(t===b)p=0;else if(t.indexOf(b)===0)p=10+(t.length-b.length);else if(t.replace(/^[0-9.,\s·]+/,'').indexOf(b)===0)p=20+(t.length-b.length);else return;
    var clic=/^(BUTTON|A|SELECT|INPUT|TEXTAREA|SUMMARY|LABEL)$/.test(e.tagName)||e.getAttribute('role');if(!clic){p+=4;try{if(getComputedStyle(e).cursor!=='pointer')p+=30;}catch(x){}}
    if(p<pm){var q=e.getBoundingClientRect();if(q.width>4&&q.height>4&&e.offsetParent!==null){pm=p;mejor=e;}}});});
  if(mejor&&!/^(BUTTON|A|SELECT|INPUT|TEXTAREA|SUMMARY)$/.test(mejor.tagName)){var c=mejor.closest('button,a,[role=button],summary');if(c&&!c.closest('.jr'))mejor=c;else{var u=mejor;for(var i=0;i<3&&u.parentElement;i++){u=u.parentElement;try{if(getComputedStyle(u).cursor==='pointer'&&u.getBoundingClientRect().width<460)mejor=u;}catch(x){}}}}
  return mejor;}
function cerrarGuia(){if(!G)return;clearInterval(G.t);G.p.remove();G.a.remove();G=null;if(pil)pil.style.display='flex';}
function guiar(o){ // {titulo,pasos,sec,volver}
  cerrarGuia();var enSec=o.sec;if(o.sec)ir(o.sec);
  function mudar(){var s=o.sec;for(var k=0;k<=G.i;k++)s=secDe(o.pasos[k])||s;if(s&&s!==enSec){enSec=s;ir(s);}}
  var p=document.createElement('div');p.id='jr-guia';p.setAttribute('role','dialog');p.setAttribute('aria-label','Guía paso a paso');var a=document.createElement('div');a.id='jr-aro';a.style.display='none';document.body.appendChild(a);document.body.appendChild(p);
  G={p:p,a:a,i:0,o:o,visto:null};if(pil)pil.style.display='none';
  function pintar(){var n=o.pasos.length,i=G.i;
    p.innerHTML='<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div style="font-weight:700;font-size:13px;color:#e8c766;line-height:1.35">'+esc(o.titulo)+'</div><button data-x="c" aria-label="Cerrar guía" style="border:none;background:rgba(255,255,255,.08);color:#f1ecda;border-radius:9px;width:32px;height:32px;cursor:pointer;font-size:17px;flex-shrink:0;line-height:1">×</button></div>'
     +'<div style="display:flex;gap:4px;margin:9px 0 11px">'+o.pasos.map(function(_,k){return '<span style="flex:1;height:5px;border-radius:4px;background:'+(k<=i?'#e8c766':'rgba(255,255,255,.14)')+'"></span>';}).join('')+'</div>'
     +'<div style="font-size:15px;line-height:1.5;min-height:46px"><b style="color:#e8c766">'+(i+1)+'.</b> '+ricoH(o.pasos[i])+'</div><div data-e style="font-size:12.5px;color:rgba(233,228,210,.66);min-height:18px;margin-top:5px"></div>'
     +'<div style="display:flex;gap:8px;margin-top:9px"><button class="jr-gb" data-x="a"'+(i?'':' disabled')+'>Anterior</button><button class="jr-gb pri" data-x="s" style="flex:1">'+(i<n-1?'Siguiente':'Terminar y volver a Jornada')+'</button></div>';
    [].forEach.call(p.querySelectorAll('.jr-gb'),function(b){var pr=b.className.indexOf('pri')>=0;b.style.cssText+=';border-radius:11px;min-height:42px;padding:8px 14px;font-weight:700;font-size:13.5px;cursor:pointer;border:1px solid #c8a84b;'+(pr?'background:linear-gradient(180deg,#f0d27a,#c8a84b);color:#1a1d13':'background:transparent;color:#f1ecda')+(b.disabled?';opacity:.4':'');});
    p.querySelector('[data-x=c]').onclick=cerrarGuia;p.querySelector('[data-x=a]').onclick=function(){if(G.i>0){G.i--;G.visto=null;mudar();pintar();seguir();}};
    p.querySelector('[data-x=s]').onclick=function(){if(G.i<n-1){G.i++;G.visto=null;mudar();pintar();seguir();}else{var v=o.volver;cerrarGuia();if(v)ir(v);}};}
  function seguir(){if(!G||document.hidden)return;var bt=botonDe(o.pasos[G.i]),e=bt?buscarBoton(bt):null,av=p.querySelector('[data-e]');
    if(!e){a.style.display='none';if(av)av.textContent=bt?'Cuando aparezca en pantalla lo ilumino.':'';return;}
    if(G.visto!==e){G.visto=e;var q=e.getBoundingClientRect();if(q.top<90||q.bottom>innerHeight-120)try{e.scrollIntoView({block:'center',behavior:'smooth'});}catch(x){}}
    var r=e.getBoundingClientRect();a.style.display='block';a.style.left=(r.left-6)+'px';a.style.top=(r.top-6)+'px';a.style.width=(r.width+12)+'px';a.style.height=(r.height+12)+'px';if(av)av.textContent='Está iluminado en pantalla.';
    var g=p.getBoundingClientRect();if(innerWidth>640&&r.right>g.left-10&&r.left<g.right+10&&r.bottom>g.top-10&&r.top<g.bottom+10)p.classList.toggle('izq');}
  pintar();G.t=setInterval(seguir,350);setTimeout(seguir,60);}

// ───────── Datos ─────────
function usarDatos(fecha,semana){
  var _p=useState(null),pasos=_p[0],setP=_p[1];var _c=useState({}),cont=_c[0],setC=_c[1];var _d=useState({}),docs=_d[0],setD=_d[1];var _e=useState(''),err=_e[0],setE=_e[1];
  function cP(){return db.from('jornada_pasos').select('*').order('orden').then(function(r){if(r.error){setE(r.error.message);setP([]);return;}setE('');setP(r.data||[]);});}
  function cC(){return db.rpc('jornada_conteos').then(function(r){if(r&&r.data)setC(r.data);},function(){});}
  function cD(){return db.from('checklist_dia').select('*').gte('fecha',semana?mas(fecha,-6):fecha).lte('fecha',fecha).then(function(r){if(r.error)return;var o={};(r.data||[]).forEach(function(x){o[x.fecha+'|'+norm(x.persona)]=x;});setD(o);});}
  var iv=A.intervaloVisible||function(f,ms){var t=setInterval(f,ms);return function(){clearInterval(t);};};
  useEffect(function(){cP();cC();var a=iv(cP,180000,['jornada_pasos'],1500),b=iv(cC,60000,['envios','reportes_operador','siniestros'],8000);return function(){a();b();};},[]);
  useEffect(function(){cD();return iv(cD,45000,['checklist_dia'],1200);},[fecha]);
  return{pasos:pasos,setPasos:setP,cont:cont,docs:docs,setDocs:setD,err:err,recargar:cP,recDocs:cD};}
function checksDe(docs,f,u){var d=docs[f+'|'+norm(u)];return (d&&d.checks)||{};}
function deEtapa(L,e){return L.filter(function(x){return x.etapa===e;});}
function usarAncho(){var r=useRef(null);var _w=useState(900),w=_w[0],setW=_w[1];useLayoutEffect(function(){var el=r.current;if(!el)return;var f=function(){var x=Math.round(el.getBoundingClientRect().width);if(x)setW(x);};f();var o=new ResizeObserver(f);o.observe(el);return function(){o.disconnect();};},[]);return[r,w];}

// ───────── Recorrido del día en 3D (plataformas) ─────────
function Recorrido(p){var u=usarAncho(),ref=u[0],W=u[1];var E=p.etapas,n=E.length||1;var movil=W<620;var paso=W/n,R=Math.min(movil?paso*.36:66,paso*.38),ry=R*.42,al=movil?13:22,H=movil?148:206;
  var pos=E.map(function(e,i){return[paso*(i+.5),(movil?44:58)+ry+((i%2)?(movil?14:26):0)];});
  var camino=pos.map(function(c,i){if(!i)return'M'+c[0]+' '+c[1];var a=pos[i-1],mx=(a[0]+c[0])/2;return'C'+mx+' '+a[1]+' '+mx+' '+c[1]+' '+c[0]+' '+c[1];}).join(' ');
  return h('div',{ref:ref,style:{marginTop:8}},h('svg',{width:W,height:H,viewBox:'0 0 '+W+' '+H,style:{display:'block',overflow:'visible'},role:'group','aria-label':'Etapas de la jornada'},
    h('defs',null,h('linearGradient',{id:'jrTop',x1:0,y1:0,x2:0,y2:1},h('stop',{offset:0,stopColor:'#5b6142'}),h('stop',{offset:1,stopColor:'#2c311f'})),h('linearGradient',{id:'jrTopA',x1:0,y1:0,x2:0,y2:1},h('stop',{offset:0,stopColor:'#f3d98b'}),h('stop',{offset:1,stopColor:'#a98635'})),h('linearGradient',{id:'jrTopO',x1:0,y1:0,x2:0,y2:1},h('stop',{offset:0,stopColor:'#6fdca1'}),h('stop',{offset:1,stopColor:'#2f7d55'}))),
    h('path',{d:camino,transform:'translate(0,'+(al*.55)+')',fill:'none',stroke:'rgba(0,0,0,.45)',strokeWidth:movil?7:12,strokeLinecap:'round'}),h('path',{d:camino,fill:'none',stroke:'#4b5036',strokeWidth:movil?6:10,strokeLinecap:'round'}),h('path',{d:camino,className:'jr-luz',fill:'none',stroke:'#f3d98b',strokeWidth:movil?2:3,strokeLinecap:'round'}),
    E.map(function(e,i){var c=pos[i],on=p.sel===e.k,ahora=p.ahora===e.k,lista=e.t>0&&e.n===e.t,pc=e.t?e.n/e.t*100:0,col=lista?'jrTopO':on?'jrTopA':'jrTop',osc=lista?'#1d4d35':on?'#6f5722':'#171a10';
      return h('g',{key:e.k,tabIndex:0,role:'button','aria-label':e.l+': '+e.n+' de '+e.t+' pasos',style:{cursor:'pointer'},onClick:function(){p.elegir(e.k);},onKeyDown:function(ev){if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();p.elegir(e.k);}}},
        h('ellipse',{cx:c[0],cy:c[1]+al+6,rx:R*1.06,ry:ry*1.06,fill:'rgba(0,0,0,.38)'}),
        h('path',{d:'M'+(c[0]-R)+' '+c[1]+'v'+al+'a'+R+' '+ry+' 0 0 0 '+(2*R)+' 0v'+(-al)+'z',fill:osc}),
        h('ellipse',{cx:c[0],cy:c[1],rx:R,ry:ry,fill:'url(#'+col+')',stroke:'rgba(255,255,255,.18)'}),
        h('ellipse',{cx:c[0],cy:c[1],rx:R*.84,ry:ry*.84,fill:'none',stroke:'rgba(0,0,0,.28)',strokeWidth:movil?3:5}),
        pc>0&&h('ellipse',{cx:c[0],cy:c[1],rx:R*.84,ry:ry*.84,fill:'none',stroke:on||lista?'#fff':'#5fcf92',strokeWidth:movil?3:5,pathLength:100,strokeDasharray:pc+' 100',strokeLinecap:'round'}),
        ahora&&h('ellipse',{className:'jr-late',cx:c[0],cy:c[1],rx:R*1.12,ry:ry*1.16,fill:'none',stroke:'#ffe59a',strokeWidth:2}),
        h('text',{x:c[0],y:c[1]+(movil?6:9),textAnchor:'middle',fill:on||lista?'#1a1d13':'#fff',style:{fontFamily:'Bebas Neue',fontSize:movil?18:29,letterSpacing:.5}},e.n+'/'+e.t),
        h('text',{x:c[0],y:c[1]+ry+al+(movil?17:25),textAnchor:'middle',fill:on?'#ffe59a':'#f1ecda',style:{fontWeight:700,fontSize:movil?Math.min(11.5,paso/6.6):14}},movil?e.c:e.l),
        h('text',{x:c[0],y:c[1]+ry+al+(movil?31:43),textAnchor:'middle',fill:'rgba(233,228,210,.66)',style:{fontSize:movil?10.5:12.5}},ahora?'Ahora':e.h));})));}

// ───────── Líneas del diagrama (medidas en pantalla) ─────────
function usarLineas(ref,pares,dep){var _l=useState([]),L=_l[0],setL=_l[1];
  useLayoutEffect(function(){var el=ref.current;if(!el)return;var vivo=true;
    var f=function(){if(!vivo)return;var b=el.getBoundingClientRect();var out=[];pares().forEach(function(x){var a=el.querySelector('[data-n="'+x[0]+'"]'),c=el.querySelector('[data-n="'+x[1]+'"]');if(!a||!c)return;var p=a.getBoundingClientRect(),q=c.getBoundingClientRect();
      out.push({p:[p.left-b.left,p.top-b.top,p.width,p.height],q:[q.left-b.left,q.top-b.top,q.width,q.height],e:x[2]});});setL(function(v){return JSON.stringify(v)===JSON.stringify(out)?v:out;});};
    f();var o=new ResizeObserver(f);o.observe(el);[].forEach.call(el.querySelectorAll('[data-n]'),function(n){o.observe(n);});var t=setTimeout(f,280);return function(){vivo=false;o.disconnect();clearTimeout(t);};},dep);
  return L;}
function curvaSerpiente(p,q){var ax=p[0]+p[2]/2,cy=p[1]+p[3]/2,bx=q[0]+q[2]/2,dy=q[1]+q[3]/2;
  if(Math.abs(cy-dy)<Math.min(p[3],q[3])*.6&&Math.abs(ax-bx)>20){var der=bx>ax,x1=der?p[0]+p[2]:p[0],x2=der?q[0]:q[0]+q[2],y=Math.min(cy,dy);return'M'+x1+' '+y+'L'+x2+' '+y;}
  var y1=p[1]+p[3]+7,y2=q[1];return'M'+ax+' '+y1+'C'+ax+' '+((y1+y2)/2)+' '+bx+' '+((y1+y2)/2)+' '+bx+' '+y2;}
function Lineas(p){return h('svg',{className:'jr-svg','aria-hidden':true},p.L.map(function(x,i){var d=p.curva(x.p,x.q),on=x.e==='on',ap=x.e==='ap';return h('g',{key:i,opacity:ap?.28:1},h('path',{d:d,fill:'none',stroke:on?'rgba(95,207,146,.5)':'rgba(232,199,102,.3)',strokeWidth:7,strokeLinecap:'round'}),h('path',{d:d,className:ap?'':'jr-luz',fill:'none',stroke:on?'#8af0ba':'#f3d98b',strokeWidth:2.6,strokeLinecap:'round'}));}));}

// ───────── Detalle de un paso ─────────
function parte(t){t=String(t);var i=t.indexOf('|');return i<0?[t]:[t.slice(0,i),t.slice(i+1)];}
function Descarga(p){var x=parte(p.t),d=(x[1]||'').trim();return h('li',{style:{marginBottom:6}},h('b',null,x[0].trim()),d?h('div',{style:{color:'rgba(233,228,210,.78)'}},rico(d)):null);}
function Detalle(p){var x=p.x,ck=p.ck,ve=puedeVer(x.seccion);var q=x.metrica&&p.cont[x.metrica]!=null?+p.cont[x.metrica]:null;
  var _a=useState(false),pide=_a[0],setPide=_a[1];var _n=useState(''),nota=_n[0],setNota=_n[1];var _g=useState(false),gu=_g[0],setGu=_g[1];
  function marcar(n){setGu(true);Promise.resolve(p.marcar(x,n,q)).then(function(){setGu(false);setPide(false);setNota('');});}
  return h('div',{className:'jr-det',role:'region','aria-label':x.titulo},
    x.objetivo?h('div',{className:'jr-sub',style:{fontSize:15,color:'#f1ecda',maxWidth:760}},x.objetivo):null,
    h('div',{className:'jr-dos'},
      h('ol',{className:'jr-pasos'},(x.guia||[]).map(function(g,i){return h('li',{key:i},h('div',{style:{minWidth:0}},rico(g)));})),
      h('div',{style:{display:'grid',gap:14,alignContent:'start'}},
        x.listo?h('div',{className:'jr-blo'},h('b',{className:'t',style:{color:'#7fe0ab'}},'Está listo cuando'),x.listo):null,
        (x.errores||[]).length?h('div',{className:'jr-blo'},h('b',{className:'t',style:{color:'#ff9d94'}},'Errores que hay que evitar'),h('ul',null,x.errores.map(function(e,i){return h('li',{key:i},e);}))):null,
        (x.descargas||[]).length?h('div',{className:'jr-blo'},h('b',{className:'t'},'Qué puedes descargar'),h('ul',null,x.descargas.map(function(e,i){return h(Descarga,{key:i,t:e});}))):null)),
    !ve?h('div',{className:'jr-chip jr-c-ro',style:{borderRadius:10,padding:'9px 12px'}},'Tu usuario no tiene abierta la sección '+nomSec(x.seccion)+'. Pídele a Luis que la active.'):null,
    ck&&ck.n?h('div',{className:'jr-sub'},'Nota al cerrarlo: '+ck.n):null,
    pide?h('div',{style:{display:'grid',gap:8}},h('label',{className:'jr-blo',htmlFor:'jr-nota'},'Todavía hay '+q+' '+MET[x.metrica]+'. Escribe qué falta y quién lo tiene:'),h('textarea',{id:'jr-nota',className:'jr-in',rows:2,autoFocus:true,value:nota,onChange:function(e){setNota(e.target.value);}}),
      h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},h('button',{className:'jr-b ok',disabled:nota.trim().length<5||gu,onClick:function(){marcar(nota.trim());}},gu?'Guardando…':'Marcar con esta nota'),h('button',{className:'jr-b',onClick:function(){setPide(false);}},'Cancelar'))):
    h('div',{style:{display:'flex',gap:9,flexWrap:'wrap'}},
      x.seccion&&ve?h('button',{className:'jr-b pri',onClick:function(){guiar({titulo:x.titulo,pasos:x.guia||[],sec:x.seccion,volver:'jornada|dia'});}},'Llévame y guíame'):null,
      x.seccion&&ve?h('button',{className:'jr-b',onClick:function(){ir(x.seccion);}},'Solo abrir '+nomSec(x.seccion).split('› ').pop()):null,
      p.puede?(ck?h('button',{className:'jr-b',disabled:gu,onClick:function(){p.desmarcar(x);}},'Quitar la marca'):h('button',{className:'jr-b ok',disabled:gu,onClick:function(){if(q>0)setPide(true);else marcar('');}},'Marcar como hecho')):null));}

// ───────── Flujo de una etapa ─────────
function Flujo(p){var u=usarAncho(),ref=u[0],W=u[1];var cols=W>1080?4:W>780?3:W>520?2:1;var L=p.lista,filas=[];for(var i=0;i<L.length;i+=cols)filas.push(L.slice(i,i+cols));
  var lin=usarLineas(ref,function(){var o=[];for(var i=0;i<L.length-1;i++)o.push([L[i].id,L[i+1].id,p.checks[L[i].id]?'on':'']);return o;},[W,L.map(function(x){return x.id+(p.checks[x.id]?1:0);}).join(),p.abierto]);
  return h('div',{ref:ref,className:'jr-flujo'},h(Lineas,{L:lin,curva:curvaSerpiente}),
    filas.map(function(f,fi){var ab=f.filter(function(x){return x.id===p.abierto;})[0];var inv=fi%2===1&&cols>1;
      return h(React.Fragment,{key:fi},h('div',{className:'jr-fila',style:{gridTemplateColumns:'repeat('+cols+',minmax(0,1fr))'}},f.map(function(x,k){var num=fi*cols+k+1,ck=p.checks[x.id];var q=x.metrica&&p.cont[x.metrica]!=null?+p.cont[x.metrica]:null;
        return h('button',{key:x.id,'data-n':x.id,type:'button','aria-expanded':x.id===p.abierto,onClick:function(){p.abrir(x.id===p.abierto?null:x.id);},className:'jr-nodo'+(x.id===p.abierto?' ab':'')+(ck?' he':'')+(p.sig===x.id?' sig':''),style:{gridRow:1,gridColumn:inv?cols-k:k+1}},
          h('div',{style:{display:'flex',gap:11,alignItems:'flex-start'}},h('span',{className:'jr-num'},ck?h(Tilde):num),h('div',{style:{minWidth:0,paddingTop:4}},h('div',{className:'jr-tit'},x.titulo),x.seccion?h('div',{className:'jr-sub',style:{fontSize:12.5,marginTop:4}},nomSec(x.seccion)):null)),
          h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',alignSelf:'end'}},p.sig===x.id&&!ck?h('span',{className:'jr-chip',style:{background:'#e8c766',color:'#1a1d13'}},'Sigue este'):null,
            q!=null?h('span',{className:'jr-chip '+(q>0?'jr-c-am':'jr-c-ve')},q>0?q.toLocaleString('es-CL')+' '+MET[x.metrica]:'Al día'):null,
            ck?h('span',{className:'jr-chip jr-c-ve'},'Hecho '+hm(ck.at)):x.hora?h('span',{className:'jr-chip jr-c-gr'},x.hora):null));})),
        ab?h(Detalle,{key:ab.id,x:ab,ck:p.checks[ab.id],cont:p.cont,puede:p.puede,marcar:p.marcar,desmarcar:p.desmarcar}):null);}));}

// ───────── Mi jornada ─────────
function VistaDia(p){var perfil=A.perfil||{},esL=!!perfil.esSuperAdmin,hoy=hoyCL();var _f=useState(hoy),fecha=_f[0],setF=_f[1];var _q=useState(esL?'FERNANDO ZUÑIGA':miNombre()),quien=_q[0],setQ=_q[1];
  var d=usarDatos(fecha);var _e=useState(etapaAhora()),et=_e[0],setEt=_e[1];var _a=useState(null),ab=_a[0],setAb=_a[1];var toast=p.toast;
  if(!d.pasos)return h('div',{className:'jr-caja'},'Cargando la jornada…');
  var T=d.pasos.filter(function(x){return x.tipo==='paso';}),apr=T.filter(function(x){return (x.personas||[]).some(function(n){return norm(n)===norm(quien);});});
  var previa=esL&&!apr.length;if(previa)apr=T.filter(function(x){return (x.sugeridas||[]).some(function(n){return norm(n)===norm(quien);});});
  var L=apr.filter(function(x){return toca(x.dia,fecha);}),ck=checksDe(d.docs,fecha,quien);
  var E=ETAPAS.map(function(e){var l=deEtapa(L,e[0]);return{k:e[0],l:e[1],c:e[0]==='calle'?'En calle':e[0]==='carga'?'Carga':e[1].split(' ')[0],h:e[2],L:l,t:l.length,n:l.filter(function(x){return ck[x.id];}).length};}).filter(function(e){return e.t;});
  var hecho=L.filter(function(x){return ck[x.id];}).length;var sel=E.filter(function(e){return e.k===et;})[0]||E[0];var ahora=fecha===hoy?etapaAhora():'';
  var ordenados=[];E.forEach(function(e){ordenados=ordenados.concat(e.L);});var sig=ordenados.filter(function(x){return !ck[x.id];});var sigId=(sel&&sel.L.filter(function(x){return !ck[x.id];})[0]||sig[0]||{}).id;
  var puede=!previa&&(norm(quien)===miNombre());
  function guardar(c){var ant=d.docs[fecha+'|'+norm(quien)]||{};var fila={fecha:fecha,persona:(GENTE.filter(function(g){return norm(g[0])===norm(quien);})[0]||[perfil.nombre])[0],checks:c,nota:ant.nota||'',updated_at:new Date().toISOString(),updated_by:perfil.nombre||''};
    return db.from('checklist_dia').upsert(fila,{onConflict:'fecha,persona'}).then(function(r){if(r.error){toast('No se guardó: '+r.error.message);d.recDocs();return false;}d.setDocs(function(o){var n=Object.assign({},o);n[fecha+'|'+norm(quien)]=fila;return n;});pildora();return true;});}
  function marcar(x,nota,q){return db.from('checklist_dia').select('checks').eq('fecha',fecha).eq('persona',(GENTE.filter(function(g){return norm(g[0])===norm(quien);})[0]||[perfil.nombre])[0]).maybeSingle().then(function(r){var c=Object.assign({},(r&&r.data&&r.data.checks)||ck);c[x.id]={at:new Date().toISOString(),por:perfil.nombre||''};if(q>0)c[x.id].q=q;if(nota)c[x.id].n=nota;
    return guardar(c).then(function(ok){if(!ok)return;toast('Paso listo');var i=sel.L.indexOf(x),nx=sel.L.slice(i+1).filter(function(y){return !c[y.id];})[0];if(nx)setAb(nx.id);else{var j=E.indexOf(sel);setAb(null);if(E[j+1])setEt(E[j+1].k);}});});}
  function desmarcar(x){var c=Object.assign({},ck);delete c[x.id];guardar(c);}
  return h(React.Fragment,null,
    h('div',{className:'jr-caja'},h('div',{style:{display:'flex',gap:14,flexWrap:'wrap',alignItems:'flex-start'}},
        h('div',{style:{flex:'1 1 300px',minWidth:0}},h('h1',{className:'jr-h1'},esL?'Jornada de '+corto(quien):'Tu jornada'),h('div',{className:'jr-sub',style:{marginTop:6}},largo(fecha)+(L.length?' · '+hecho+' de '+L.length+' pasos hechos':''))),
        h('div',{style:{display:'flex',gap:7,alignItems:'center',flexWrap:'wrap'}},h('button',{className:'jr-b',onClick:function(){setF(mas(fecha,-1));},'aria-label':'Día anterior'},'‹'),h('button',{className:'jr-b'+(fecha===hoy?' on':''),onClick:function(){setF(hoy);}},'Hoy'),h('button',{className:'jr-b',disabled:fecha>=hoy,onClick:function(){setF(mas(fecha,1));},'aria-label':'Día siguiente'},'›'))),
      esL?h('div',{style:{display:'flex',gap:7,flexWrap:'wrap',marginTop:12,alignItems:'center'}},h('span',{className:'jr-sub'},'Ver como'),GENTE.map(function(g){return h('button',{key:g[0],className:'jr-b mini'+(quien===g[0]?' on':''),onClick:function(){setQ(g[0]);setAb(null);}},g[1]);})):null,
      E.length?h(Recorrido,{etapas:E,sel:sel.k,ahora:ahora,elegir:function(k){setEt(k);setAb(null);}}):null),
    d.err?h('div',{className:'jr-caja'},'No se pudo cargar: '+d.err):null,
    previa?h('div',{className:'jr-caja',style:{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}},h('div',{style:{flex:'1 1 280px'}},'Vista previa de lo que propongo para '+corto(quien)+'. Todavía no ve nada de esto: falta que lo apruebes.'),h('button',{className:'jr-b pri',onClick:function(){ir('jornada|control');}},'Ir a aprobar')):null,
    !E.length?h('div',{className:'jr-caja'},'No hay pasos para este día.'):h('div',{className:'jr-caja'},
      h('div',{style:{display:'flex',alignItems:'baseline',gap:12,flexWrap:'wrap',marginBottom:16}},h('h2',{className:'jr-h2'},sel.l),h('span',{className:'jr-sub'},sel.n===sel.t?'Etapa completa':'Toca un paso para ver cómo se hace')),
      h(Flujo,{key:sel.k+quien,lista:sel.L,checks:ck,cont:fecha===hoy?d.cont:{},abierto:ab,abrir:setAb,sig:fecha===hoy?sigId:null,puede:puede,marcar:marcar,desmarcar:desmarcar})));}

// ───────── Casos: diagrama de decisiones ─────────
function nivelDe(a){var N=a.nodos,niv={};(function v(id,n,cam){if(cam.indexOf(id)>=0)return;if(niv[id]==null||n>niv[id])niv[id]=n;((N[id]||{}).o||[]).forEach(function(o){v(o[1],n+1,cam.concat(id));});})(a.inicio,0,[]);var cols=[];Object.keys(niv).forEach(function(id){(cols[niv[id]]=cols[niv[id]]||[]).push(id);});
  // orden por la posición de quien lo llama, para que las líneas no se crucen
  for(var c=1;c<cols.length;c++){var pes={};cols[c].forEach(function(id){var s=1e6;for(var k=0;k<c;k++)cols[k].forEach(function(pa,i){(N[pa].o||[]).forEach(function(o,j){if(o[1]===id)s=Math.min(s,i*10+j);});});pes[id]=s;});cols[c].sort(function(a,b){return pes[a]-pes[b];});}
  return cols;}
function FinCaso(p){var n=p.n,ve=puedeVer(n.s);return h('div',{className:'jr-det',style:{margin:'16px 0 0'}},h('h2',{className:'jr-h2'},n.fin),h('ol',{className:'jr-pasos'},(n.p||[]).map(function(x,i){return h('li',{key:i},h('div',{style:{minWidth:0}},rico(x)));})),
  n.s?h('div',{style:{display:'flex',gap:9,flexWrap:'wrap'}},ve?h('button',{className:'jr-b pri',onClick:function(){guiar({titulo:p.titulo+' · '+n.fin,pasos:n.p||[],sec:n.s,volver:'jornada|casos'});}},'Llévame y guíame'):h('span',{className:'jr-chip jr-c-ro'},'Tu usuario no tiene abierta la sección '+nomSec(n.s)),ve?h('span',{className:'jr-sub',style:{alignSelf:'center'}},'Se hace en '+nomSec(n.s)):null):null);}
function Caso(p){var a=p.x.arbol,N=a.nodos;var _c=useState([]),cam=_c[0],setCam=_c[1]; // [[nodo,opción,destino]]
  var u=usarAncho(),refW=u[0],W=u[1],ref=useRef(null),movil=W<760;var actual=cam.length?cam[cam.length-1][2]:a.inicio;var vivos={};vivos[a.inicio]=1;cam.forEach(function(x){vivos[x[2]]=1;});
  function elegir(id,j){var o=N[id].o[j];var i=cam.map(function(x){return x[0];}).indexOf(id);var base=i>=0?cam.slice(0,i):cam;if(!base.length&&id!==a.inicio){base=ruta(id);}setCam(base.concat([[id,j,o[1]]]));}
  function ruta(dest){var r=null;(function b(id,c){if(r||c.length>9)return;if(id===dest){r=c;return;}((N[id]||{}).o||[]).forEach(function(o,j){b(o[1],c.concat([[id,j,o[1]]]));});})(a.inicio,[]);return r||[];}
  var pares=function(){var out=[];Object.keys(N).forEach(function(id){(N[id].o||[]).forEach(function(o,j){var on=cam.some(function(c){return c[0]===id&&c[1]===j;});out.push([id+'-'+j,'t-'+o[1],on?'on':cam.length?'ap':'']);});});return out;};
  var lin=usarLineas(ref,pares,[W,JSON.stringify(cam),p.x.id]);
  var curva=function(p1,q){var x1=p1[0]+p1[2],y1=p1[1]+p1[3]/2,x2=q[0],y2=q[1]+Math.min(q[3]/2,30),m=(x1+x2)/2;return'M'+x1+' '+y1+'C'+m+' '+y1+' '+m+' '+y2+' '+x2+' '+y2;};
  function nodo(id){var n=N[id];if(!n)return null;var ap=cam.length&&!vivos[id];if(n.fin)return h('button',{key:id,'data-n':'t-'+id,type:'button',className:'jr-fin'+(actual===id?' on':'')+(ap?' jr-apa':''),onClick:function(){setCam(ruta(id));}},n.fin);
    return h('div',{key:id,'data-n':'t-'+id,className:'jr-q'+(ap?' jr-apa':'')},h('div',{className:'t'},rico(n.q)),h('div',{style:{display:'grid',gap:7}},n.o.map(function(o,j){var on=cam.some(function(c){return c[0]===id&&c[1]===j;});return h('button',{key:j,'data-n':id+'-'+j,type:'button',className:'jr-op'+(on?' on':''),onClick:function(){elegir(id,j);}},o[0]);})));}
  var cols=nivelDe(a),cw=Math.max(214,Math.min(310,Math.floor((W-14-(cols.length-1)*58)/cols.length)));
  return h('div',{ref:refW},movil?h('div',{style:{display:'grid',gap:14}},[a.inicio].concat(cam.map(function(c){return c[2];})).filter(function(id){return !N[id].fin;}).map(nodo)):
      h('div',{style:{overflowX:'auto',paddingBottom:10}},h('div',{ref:ref,className:'jr-arbol'},h(Lineas,{L:lin,curva:curva}),cols.map(function(c,i){return h('div',{key:i,className:'jr-col',style:{width:cw}},c.map(nodo));}))),
    N[actual]&&N[actual].fin?h(FinCaso,{n:N[actual],titulo:p.x.titulo}):h('div',{className:'jr-sub',style:{marginTop:12}},'Responde la pregunta y se enciende el camino que corresponde.'),
    cam.length?h('button',{className:'jr-b',style:{marginTop:12},onClick:function(){setCam([]);}},'Empezar de nuevo'):null);}
function VistaCasos(p){var esL=!!(A.perfil||{}).esSuperAdmin,d=usarDatos(hoyCL());var _q=useState(''),q=_q[0],setQ=_q[1];var _a=useState(null),ab=_a[0],setAb=_a[1];var arriba=useRef(null);
  if(!d.pasos)return h('div',{className:'jr-caja'},'Cargando los casos…');
  var C=d.pasos.filter(function(x){return x.tipo==='caso'&&x.arbol;});var L=C.filter(function(x){return !q||norm(x.titulo+' '+x.objetivo+' '+JSON.stringify(x.arbol)).indexOf(norm(q))>=0;});var x=C.filter(function(c){return c.id===ab;})[0];
  if(x)return h('div',{className:'jr-caja',ref:arriba},h('button',{className:'jr-b mini',onClick:function(){setAb(null);}},'‹ Todos los casos'),h('h1',{className:'jr-h1',style:{margin:'14px 0 6px'}},x.titulo),h('div',{className:'jr-sub',style:{marginBottom:18}},x.objetivo),h(Caso,{key:x.id,x:x}));
  return h(React.Fragment,null,h('div',{className:'jr-caja'},h('h1',{className:'jr-h1'},'Qué hacer si…'),h('div',{className:'jr-sub',style:{margin:'6px 0 14px'}},'Elige lo que está pasando y responde las preguntas. Al final te dice qué hacer y te lleva al lugar.'),h('input',{className:'jr-in',value:q,placeholder:'Buscar: dirección, robo, no llegó, cobro…','aria-label':'Buscar caso',onChange:function(e){setQ(e.target.value);}})),
    L.length?h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(min(270px,100%),1fr))',gap:16}},L.map(function(c){return h('button',{key:c.id,className:'jr-nodo',onClick:function(){setAb(c.id);window.scrollTo({top:0,behavior:'smooth'});}},h('div',{className:'jr-tit',style:{fontSize:16}},c.titulo),h('div',{className:'jr-sub'},c.objetivo),esL&&!(c.personas||[]).length?h('span',{className:'jr-chip jr-c-am',style:{justifySelf:'start'}},'Sin aprobar'):null);})):h('div',{className:'jr-caja'},C.length?'Ningún caso coincide con la búsqueda.':'Todavía no tienes casos aprobados.'));}

// ───────── Qué descargo y dónde ─────────
function VistaDescargas(){var d=usarDatos(hoyCL());var _q=useState(''),q=_q[0],setQ=_q[1];if(!d.pasos)return h('div',{className:'jr-caja'},'Cargando…');var vis={},L=[];
  d.pasos.forEach(function(x){(x.descargas||[]).forEach(function(t){var a=parte(t),k=norm(a[0]);if(vis[k])return;vis[k]=1;L.push({q:a[0].trim(),d:(a[1]||'').trim(),s:secDe((a[1]||'').trim())||x.seccion,p:x.titulo});});});
  var R=L.filter(function(x){return !q||norm(x.q+' '+x.d).indexOf(norm(q))>=0;});
  return h('div',{className:'jr-caja'},h('h1',{className:'jr-h1'},'Qué descargar y dónde'),h('div',{className:'jr-sub',style:{margin:'6px 0 14px'}},'Busca el informe que te piden y ve directo a su botón.'),h('input',{className:'jr-in',value:q,placeholder:'Buscar: cierre, atrasados, acta, KPI…','aria-label':'Buscar descarga',onChange:function(e){setQ(e.target.value);}}),
    h('div',{style:{marginTop:12}},R.length?R.map(function(x,i){var ve=puedeVer(x.s);return h('div',{key:i,style:{display:'flex',gap:14,alignItems:'center',flexWrap:'wrap',padding:'13px 2px',borderTop:i?'1px solid rgba(255,255,255,.08)':'none'}},h('div',{style:{flex:'1 1 280px',minWidth:0}},h('div',{className:'jr-tit'},x.q),h('div',{className:'jr-sub',style:{marginTop:3}},rico(x.d))),
      ve?h('button',{className:'jr-b',onClick:function(){guiar({titulo:x.q,pasos:[x.d],sec:x.s,volver:'jornada|descargas'});}},'Llévame'):h('span',{className:'jr-chip jr-c-gr'},'Sin acceso'));}):h('div',{className:'jr-sub'},'No hay descargas que coincidan.')));}

// ───────── Avance del equipo (Luis) ─────────
function VistaEquipo(){var hoy=hoyCL();var _f=useState(hoy),fecha=_f[0],setF=_f[1];var d=usarDatos(fecha);var _a=useState(null),ab=_a[0],setAb=_a[1];if(!d.pasos)return h('div',{className:'jr-caja'},'Cargando el avance…');
  var T=d.pasos.filter(function(x){return x.tipo==='paso'&&toca(x.dia,fecha);}),pend=Object.keys(MET).filter(function(k){return +d.cont[k]>0;});
  return h(React.Fragment,null,h('div',{className:'jr-caja',style:{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center'}},h('div',{style:{flex:'1 1 260px'}},h('h1',{className:'jr-h1'},'Avance del equipo'),h('div',{className:'jr-sub',style:{marginTop:6}},largo(fecha))),h('div',{style:{display:'flex',gap:7}},h('button',{className:'jr-b',onClick:function(){setF(mas(fecha,-1));},'aria-label':'Día anterior'},'‹'),h('button',{className:'jr-b'+(fecha===hoy?' on':''),onClick:function(){setF(hoy);}},'Hoy'),h('button',{className:'jr-b',disabled:fecha>=hoy,onClick:function(){setF(mas(fecha,1));},'aria-label':'Día siguiente'},'›'))),
    h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(min(310px,100%),1fr))',gap:14}},GENTE.map(function(g){var L=T.filter(function(x){return (x.personas||[]).some(function(n){return norm(n)===norm(g[0]);});}),ck=checksDe(d.docs,fecha,g[0]),H=L.filter(function(x){return ck[x.id];});if(!L.length)return h('div',{key:g[0],className:'jr-caja'},h('h2',{className:'jr-h2'},g[1]),h('div',{className:'jr-sub',style:{marginTop:6}},'Sin pasos aprobados para este día.'));
      var hs=H.map(function(x){return +new Date(ck[x.id].at);}).sort(function(a,b){return a-b;}),dur=hs.length>1?(hs[hs.length-1]-hs[0])/1000:0,rapido=hs.length>=4&&dur/hs.length<25,conP=H.filter(function(x){return ck[x.id].q>0;}),pc=Math.round(H.length/L.length*100),on=ab===g[0];
      return h('div',{key:g[0],className:'jr-caja',style:{display:'grid',gap:11,alignContent:'start'}},h('div',{style:{display:'flex',justifyContent:'space-between',gap:10,alignItems:'baseline'}},h('div',null,h('h2',{className:'jr-h2'},g[1]),h('div',{className:'jr-sub'},g[2])),h('div',{style:{fontFamily:'Bebas Neue',fontSize:34,lineHeight:1,color:pc===100?'#5fcf92':'#e8c766'}},H.length+'/'+L.length)),
        h('div',{style:{height:10,borderRadius:8,background:'rgba(255,255,255,.1)',overflow:'hidden'}},h('div',{style:{width:pc+'%',height:'100%',background:'linear-gradient(90deg,#3fae76,#6fdca1)'}})),
        h('div',{className:'jr-sub'},hs.length?'Primera marca '+hm(hs[0])+' · última '+hm(hs[hs.length-1]):'Todavía no marca nada.'),
        rapido?h('div',{className:'jr-chip jr-c-ro',style:{borderRadius:10}},'Marcó '+hs.length+' pasos en '+(dur<90?Math.round(dur)+' segundos':Math.round(dur/60)+' minutos')+': conviene preguntarle.'):null,
        conP.map(function(x){return h('div',{key:x.id,className:'jr-sub'},h('b',{style:{color:'#f7c67e'}},x.titulo+': '),'cerró con '+ck[x.id].q+' '+(MET[x.metrica]||'pendientes')+(ck[x.id].n?'. "'+ck[x.id].n+'"':''));}),
        h('button',{className:'jr-b mini',style:{justifySelf:'start'},'aria-expanded':on,onClick:function(){setAb(on?null:g[0]);}},on?'Ocultar pasos':'Ver paso a paso'),
        on?h('div',{style:{display:'grid',gap:6}},L.map(function(x){var c=ck[x.id];return h('div',{key:x.id,style:{display:'flex',gap:9,fontSize:13.5,color:c?'#7fe0ab':'rgba(233,228,210,.78)'}},h('span',{style:{width:44,flexShrink:0,fontWeight:700}},c?hm(c.at):'—'),h('span',null,x.titulo));})):null);})),
    fecha===hoy?h('div',{className:'jr-caja'},h('h2',{className:'jr-h2'},'Pendientes reales en este momento'),h('div',{className:'jr-sub',style:{margin:'6px 0 12px'}},'Los cuenta el sistema, no dependen de lo que marque cada uno.'),pend.length?h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(min(215px,100%),1fr))',gap:'4px 22px'}},pend.map(function(k){return h('div',{key:k,style:{display:'flex',gap:12,alignItems:'baseline',padding:'6px 0'}},h('b',{style:{fontFamily:'Bebas Neue',fontWeight:400,fontSize:27,color:'#f7c67e',minWidth:54,textAlign:'right',lineHeight:1}},(+d.cont[k]).toLocaleString('es-CL')),h('span',{style:{fontSize:14}},MET[k]));})):h('div',null,'Todo al día.')):null);}

// ───────── Control de pasos (Luis) ─────────
function lineas(a){return (a||[]).join('\n');}
function Editor(p){var x=p.x,n0=!x.id;var _v=useState({titulo:x.titulo||'',objetivo:x.objetivo||'',etapa:x.etapa||'apertura',dia:x.dia||'dia',hora:x.hora||'',seccion:x.seccion||'',guia:lineas(x.guia),listo:x.listo||'',errores:lineas(x.errores),descargas:lineas(x.descargas),orden:x.orden||500,arbol:x.arbol?JSON.parse(JSON.stringify(x.arbol)):null}),v=_v[0],setV=_v[1];var _g=useState(false),g=_g[0],setG=_g[1];
  var set=function(k){return function(e){var o=Object.assign({},v);o[k]=e.target.value;setV(o);};};var cam=function(l,k,f,ay){return h('label',{style:{display:'grid',gap:5,fontSize:13,fontWeight:700,color:'#e8c766'}},l,f?h('textarea',{className:'jr-in',rows:f,value:v[k],onChange:set(k)}):h('input',{className:'jr-in',value:v[k],onChange:set(k)}),ay?h('span',{style:{fontWeight:400,color:'rgba(233,228,210,.66)'}},ay):null);};
  var lst=function(s){return String(s).split('\n').map(function(t){return t.trim();}).filter(Boolean);};
  function guardar(){if(!v.titulo.trim()){p.toast('Falta el título');return;}setG(true);var f={titulo:v.titulo.trim(),objetivo:v.objetivo.trim(),updated_at:new Date().toISOString(),updated_by:(A.perfil||{}).nombre||''};
    if(v.arbol)f.arbol=v.arbol;else Object.assign(f,{etapa:v.etapa,dia:v.etapa==='semana'&&v.dia==='dia'?'lunes':v.etapa==='mes'&&v.dia==='dia'?'finmes':v.dia,hora:v.hora.trim(),seccion:v.seccion,guia:lst(v.guia),listo:v.listo.trim(),errores:lst(v.errores),descargas:lst(v.descargas),orden:+v.orden||500});if(p.confirma)f.revisar='';
    var q=n0?db.from('jornada_pasos').insert(Object.assign({id:'x'+Date.now().toString(36),propio:true,tipo:'paso'},f)):db.from('jornada_pasos').update(f).eq('id',x.id);q.then(function(r){setG(false);if(r.error){p.toast('No se guardó: '+r.error.message);return;}p.toast('Guardado');p.listo();});}
  return h('div',{className:'jr-det',style:{margin:'4px 0 10px',textAlign:'left'}},cam('Título','titulo'),cam('Para qué sirve','objetivo',2),
    v.arbol?h('div',{style:{display:'grid',gap:12}},h('div',{className:'jr-sub'},'Aquí corriges los textos. Para cambiar las ramas del diagrama, pídemelo.'),Object.keys(v.arbol.nodos).map(function(id){var n=v.arbol.nodos[id];var cambia=function(f){var o=JSON.parse(JSON.stringify(v));f(o.arbol.nodos[id]);setV(o);};
      return h('div',{key:id,style:{display:'grid',gap:6}},h('span',{style:{fontSize:13,fontWeight:700,color:n.fin?'#7fe0ab':'#e8c766'}},n.fin?'Qué hacer':'Pregunta'),h('input',{className:'jr-in',value:n.fin||n.q,onChange:function(e){var t=e.target.value;cambia(function(m){if(n.fin!=null)m.fin=t;else m.q=t;});}}),n.p?h('textarea',{className:'jr-in',rows:Math.max(2,n.p.length),value:n.p.join('\n'),onChange:function(e){var t=e.target.value;cambia(function(m){m.p=t.split('\n');});}}):null);})):
    h(React.Fragment,null,h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:12}},
      [['Etapa','etapa',ETAPAS.map(function(e){return[e[0],e[1]];})],['Cuándo','dia',Object.keys(DIAS_T).map(function(k){return[k,DIAS_T[k]];})],['Sección a la que lleva','seccion',[['','Ninguna']].concat(Object.keys(SEC).map(function(k){return[k,SEC[k][0]];}))]].map(function(s){return h('label',{key:s[1],style:{display:'grid',gap:5,fontSize:13,fontWeight:700,color:'#e8c766'}},s[0],h('select',{className:'jr-in',value:v[s[1]],onChange:set(s[1])},s[2].map(function(o){return h('option',{key:o[0],value:o[0]},o[1]);})));}),cam('Horario (opcional)','hora'),cam('Orden','orden')),
      cam('Cómo se hace, un paso por línea','guia',7,'Pon entre [corchetes] el nombre exacto del botón y la guía lo ilumina en pantalla.'),cam('Está listo cuando','listo',2),cam('Errores que hay que evitar, uno por línea','errores',3),cam('Descargas, una por línea','descargas',3,'Escribe: qué es | dónde está')),
    h('div',{style:{display:'flex',gap:9,flexWrap:'wrap'}},h('button',{className:'jr-b pri',disabled:g,onClick:guardar},g?'Guardando…':'Guardar'),h('button',{className:'jr-b',onClick:p.cerrar},'Cancelar'),x.propio?h('button',{className:'jr-b',style:{color:'#ff9d94',marginLeft:'auto'},onClick:function(){if(!v.b){setV(Object.assign({},v,{b:1}));return;}db.from('jornada_pasos').delete().eq('id',x.id).then(function(r){p.toast(r.error?'No se eliminó: '+r.error.message:'Paso eliminado');p.listo();});}},v.b?'Toca otra vez para eliminar':'Eliminar paso'):null));}
function VistaControl(p){var d=usarDatos(hoyCL());var toast=p.toast;var _e=useState(null),ed=_e[0],setEd=_e[1];var _u=useState(null),acc=_u[0],setAcc=_u[1];var _t=useState('paso'),tipo=_t[0],setT=_t[1];var _q=useState('FERNANDO ZUÑIGA'),qv=_q[0],setQv=_q[1];var ua=usarAncho(),refA=ua[0],movil=ua[1]<720;
  useEffect(function(){Promise.all([db.from('usuarios').select('id,nombre,rol,gerencia,ver_supervision_operativa').in('rol',['admin','administracion','superadmin']).eq('activo',true),db.from('usuario_puesto').select('usuario_id,puesto_id'),db.from('permisos').select('seccion,rol,permitido'),db.from('configuracion').select('valor').eq('clave','cobros_gestionan').maybeSingle()]).then(function(r){
    var P={};(r[2].data||[]).forEach(function(x){P[x.rol+'|'+x.seccion]=x.permitido;});var pu={};(r[1].data||[]).forEach(function(x){pu[x.usuario_id]=x.puesto_id;});var cob=((r[3].data||{}).valor)||[],items={};(window.__ACCESOS||[]).forEach(function(g){g.items.forEach(function(i){items[i.k]=i;});});var out={};
    (r[0].data||[]).forEach(function(u){var rol=u.rol==='admin'&&pu[u.id]?'puesto:'+pu[u.id]:u.rol;out[norm(u.nombre)]=function(s){if(!s||!SEC[s])return true;var it=items[SEC[s][1]];if(!it||u.rol==='superadmin'||(u.gerencia&&!it.dueno))return true;if(it.dueno)return false;var v=P[rol+'|acc:'+it.k];if(it.def&&it.def.t==='persona')return v===true||(it.persona==='cobros'?cob.map(norm).indexOf(norm(u.nombre))>=0:!!u.ver_supervision_operativa);if(it.fin)return false;if(v!==undefined)return v===true;return window.__accDefaultRol?!!window.__accDefaultRol(it,rol,P):true;};});setAcc(out);});},[]);
  if(!d.pasos)return h('div',{className:'jr-caja',ref:refA},'Cargando los pasos…');
  function tiene(x,n){return (x.personas||[]).some(function(y){return norm(y)===norm(n);});}function sug(x,n){return (x.sugeridas||[]).some(function(y){return norm(y)===norm(n);});}
  function secs(x){if(x.tipo==='caso'){var o={};Object.keys(x.arbol.nodos).forEach(function(k){var s=x.arbol.nodos[k].s;if(s)o[s]=1;});return Object.keys(o);}return x.seccion?[x.seccion]:[];}
  function faltan(x,n){if(!acc||!acc[norm(n)])return [];return secs(x).filter(function(s){return !acc[norm(n)](s);});}
  function poner(x,n,si){var L=(x.personas||[]).filter(function(y){return norm(y)!==norm(n);});if(si)L.push(n);d.setPasos(function(v){return v.map(function(y){return y.id===x.id?Object.assign({},y,{personas:L}):y;});});
    return db.from('jornada_pasos').update({personas:L,updated_at:new Date().toISOString(),updated_by:(A.perfil||{}).nombre||''}).eq('id',x.id).then(function(r){if(r.error){toast('No se guardó: '+r.error.message);d.recargar();}});}
  function aprobarSug(n){var L=d.pasos.filter(function(x){return sug(x,n)&&!tiene(x,n)&&!x.revisar;});if(!L.length){toast(corto(n)+' ya tiene aprobado todo lo sugerido');return;}Promise.all(L.map(function(x){return poner(x,n,true);})).then(function(){toast(corto(n)+' ya ve '+L.length+' pasos');});}
  function quitarTodo(n){var L=d.pasos.filter(function(x){return tiene(x,n);});Promise.all(L.map(function(x){return poner(x,n,false);})).then(function(){toast(corto(n)+' ya no ve la Jornada');});}
  var GV=movil?GENTE.filter(function(g){return g[0]===qv;}):GENTE,nc=GV.length+2;var L=d.pasos.filter(function(x){return x.tipo===tipo;}),grupos=tipo==='caso'?[['casos','Casos']]:ETAPAS;
  return h('div',{ref:refA,style:{display:'grid',gap:14,minWidth:0}},h('div',{className:'jr-caja'},h('h1',{className:'jr-h1'},'Qué ve cada uno'),h('div',{className:'jr-sub',style:{margin:'6px 0 16px',maxWidth:760}},'Con el check apruebas un paso para esa persona. El borde punteado es lo que te sugiero. Quien no tenga nada aprobado no ve la Jornada.'),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(min(178px,100%),1fr))',gap:12}},GENTE.map(function(g){var n=d.pasos.filter(function(x){return tiene(x,g[0]);}).length,s=d.pasos.filter(function(x){return sug(x,g[0])&&!tiene(x,g[0])&&!x.revisar;}).length;return h('div',{key:g[0],style:{display:'grid',gap:8,alignContent:'start',borderLeft:'3px solid '+(n?'#5fcf92':'rgba(255,255,255,.18)'),paddingLeft:12}},h('div',null,h('div',{className:'jr-tit'},g[1]),h('div',{className:'jr-sub'},n?'Ve '+n+(n===1?' paso':' pasos'):'No ve nada todavía')),
        s?h('button',{className:'jr-b mini pri',style:{justifySelf:'start'},onClick:function(){aprobarSug(g[0]);}},'Aprobar '+s+' sugeridos'):null,n?h('button',{className:'jr-b mini',style:{justifySelf:'start'},onClick:function(){quitarTodo(g[0]);}},'Quitar todo'):null);}))),
    h('div',{className:'jr-caja'},h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginBottom:12}},[['paso','Pasos del día'],['caso','Casos']].map(function(t){return h('button',{key:t[0],className:'jr-b'+(tipo===t[0]?' on':''),onClick:function(){setT(t[0]);setEd(null);}},t[1]);}),tipo==='paso'?h('button',{className:'jr-b',style:{marginLeft:'auto'},onClick:function(){setEd('nuevo');}},'Agregar paso'):null),
      ed==='nuevo'?h(Editor,{x:{},toast:toast,cerrar:function(){setEd(null);},listo:function(){setEd(null);d.recargar();}}):null,
      movil?h('div',{style:{display:'flex',gap:7,flexWrap:'wrap',marginBottom:6}},GENTE.map(function(g){return h('button',{key:g[0],className:'jr-b mini'+(qv===g[0]?' on':''),onClick:function(){setQv(g[0]);}},g[1]);})):null,
      h('div',{className:'jr-tabla'},h('table',{className:'jr-mat',style:movil?{minWidth:0}:null},h('thead',null,h('tr',null,h('th',{style:{textAlign:'left'}},tipo==='caso'?'Caso':'Paso'),GV.map(function(g){return h('th',{key:g[0]},g[1]);}),h('th',null,''))),
        grupos.map(function(e){var l=tipo==='caso'?L:deEtapa(L,e[0]);if(!l.length)return null;return h('tbody',{key:e[0]},tipo==='caso'?null:h('tr',null,h('th',{colSpan:nc,style:{textAlign:'left',color:'#e8c766',paddingTop:14,fontSize:14.5}},e[1])),l.map(function(x){return h(React.Fragment,{key:x.id},h('tr',null,
          h('td',null,h('div',{style:{fontWeight:700,fontSize:14,lineHeight:1.35}},x.titulo),h('div',{className:'jr-sub',style:{fontSize:12.5}},tipo==='caso'?x.objetivo:(x.seccion?nomSec(x.seccion):'Sin sección')+(x.dia!=='dia'?' · '+DIAS_T[x.dia]:'')),x.revisar?h('div',{className:'jr-chip jr-c-am',style:{borderRadius:9,marginTop:5}},'Define antes de aprobar: '+x.revisar):null),
          GV.map(function(g){var on=tiene(x,g[0]),f=faltan(x,g[0]);return h('td',{key:g[0]},h('button',{type:'button',role:'checkbox','aria-checked':on,'aria-label':x.titulo+' para '+g[1],title:f.length?g[1]+' no tiene abierta: '+f.map(nomSec).join(', '):on?'Aprobado para '+g[1]:sug(x,g[0])?'Sugerido para '+g[1]:'',className:'jr-ck'+(on?' on':sug(x,g[0])?' su':'')+(f.length&&(on||sug(x,g[0]))?' sa':''),onClick:function(){poner(x,g[0],!on);}},on?h(Tilde,{t:18}):null));}),
          h('td',null,h('button',{className:'jr-b mini',onClick:function(){setEd(ed===x.id?null:x.id);}},ed===x.id?'Cerrar':'Editar'))),
          ed===x.id?h('tr',null,h('td',{colSpan:nc,className:'jr-ed',style:{padding:0}},h(Editor,{x:x,confirma:!!x.revisar,toast:toast,cerrar:function(){setEd(null);},listo:function(){setEd(null);d.recargar();}}))):null);}));}))),
      h('div',{className:'jr-sub',style:{marginTop:10}},'El signo rojo avisa que esa persona no tiene abierta la sección del paso. Se activa en Sistema › Permisos.')));}

function Jornada(p){var esL=!!(A.perfil||{}).esSuperAdmin,v=p.vista||'dia',toast=p.toast||function(){};if((v==='control'||v==='equipo')&&!esL)v='dia';
  return h('div',{className:'jr'},v==='casos'?h(VistaCasos,{toast:toast}):v==='descargas'?h(VistaDescargas):v==='equipo'?h(VistaEquipo):v==='control'?h(VistaControl,{toast:toast}):h(VistaDia,{toast:toast}));}

// ───────── Aviso flotante "sigue este paso" en todas las secciones (solo personal con pasos aprobados) ─────────
var pil=null;
function pildora(){if((A.perfil||{}).esSuperAdmin||!miNombre())return;var f=hoyCL();Promise.all([db.from('jornada_pasos').select('id,titulo,etapa,dia,orden,personas').eq('tipo','paso').order('orden'),db.from('checklist_dia').select('persona,checks').eq('fecha',f)]).then(function(r){
  var L=(r[0].data||[]).filter(function(x){return toca(x.dia,f)&&(x.personas||[]).map(norm).indexOf(miNombre())>=0;}),dc=(r[1].data||[]).filter(function(x){return norm(x.persona)===miNombre();})[0],ck=(dc&&dc.checks)||{};if(!L.length){if(pil){pil.remove();pil=null;}return;}
  var ord=[];ETAPAS.forEach(function(e){ord=ord.concat(deEtapa(L,e[0]));});var et=etapaAhora(),falta=ord.filter(function(x){return !ck[x.id];}),s=falta.filter(function(x){return x.etapa===et;})[0]||falta[0];
  if(!pil){pil=document.createElement('button');pil.id='jr-pil';pil.type='button';pil.onclick=function(){ir('jornada|dia');};document.body.appendChild(pil);}
  pil.innerHTML='<i>'+(L.length-falta.length)+'/'+L.length+'</i><span>'+(s?'Sigue: '+esc(s.titulo):'Jornada completa')+'</span>';},function(){});}
window.__jornada={buscar:buscarBoton,pildora:pildora,guiar:guiar,cerrarGuia:cerrarGuia,ocultar:function(si){if(pil)pil.style.display=si?'none':'flex';}};
if(!(A.perfil||{}).esSuperAdmin){setTimeout(pildora,1500);if(A.intervaloVisible)A.intervaloVisible(pildora,240000,['checklist_dia','jornada_pasos'],4000);}
window.Jornada=Jornada;
})();
