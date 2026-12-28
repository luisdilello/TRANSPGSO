// Administración → Centro de control (20-12-2026): oficina 3D de los supervisores (tareas programadas que
// preparan informes) + chat con cada uno (función asistente-chat) + informes guardados.
// Solo informan: ninguna acción sobre dinero, envíos o pagos. Tablas: informes_asistente, agentes_instrucciones,
// agentes_chat. Visible para finanzas (Luis, Gerencia, Yohana).
(function(){
var A=window.__app||{};var db=A.db;var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useRef=React.useRef;
var ORO='#e8c766',TXT='#f1ecda',SUAVE='rgba(240,235,218,.78)';
var AG=[
  {k:'manana',n:'Informe de Operación',corto:'Operación',hor:'7:17 · 18:13 · cierre 23:45',col:'#f2c14e',rol:'Informe de cierre completo tres veces al día: mañana (cierre de ayer), salida a ruta y cierre final. Exportable en PDF o HTML.'},
  {k:'dinero',n:'Control de Dinero',corto:'Dinero',hor:'Todos los días · 22:13',col:'#5fcf92',rol:'Por cobrar sin rendir, cartola, liquidaciones, cuadre de pagos y facturas.'},
  {k:'app',n:'Control App Mensajeros',corto:'App',hor:'Todos los días · 21:07',col:'#6fb6ff',rol:'Errores de la app de mensajeros: cámara, fotos, sincronización y versiones.'},
  {k:'clientes',n:'Análisis de Clientes',corto:'Clientes',hor:'Lunes · 8:23',col:'#c58cff',rol:'Volumen y efectividad por cliente, clientes en riesgo y comunas.'},
  {k:'redes',n:'Contenido para Redes',corto:'Redes',hor:'Lunes · 9:11',col:'#ff8a5c',rol:'Ideas de videos y carruseles narrados por el Pegaso, con datos reales.'},
  {k:'correos',n:'Gastos por Correo',corto:'Gastos',hor:'Todos los días · 07:13',col:'#4fd1c5',rol:'Revisa Gmail cada mañana, anota combustible, autopistas y sistema en Mis gastos para el cierre, y aparta esos correos en sus carpetas.'},
  {k:'mensajeros',n:'Supervisión de Mensajeros',corto:'Mensajeros',hor:'Todos los días · 23:20',col:'#ff6b9a',rol:'Revisa cada entrega del día: fotos, GPS, ráfagas, cambios raros. Deja faltas sugeridas para que Liz las confirme.'}];
var AGK={};AG.forEach(function(a){AGK[a.k]=a;});
var NIV={ok:['Todo en orden','#5fcf92','rgba(95,207,146,.14)'],atencion:['Revisar','#f7dd8c','rgba(247,221,140,.14)'],alerta:['Alerta','#ff7a7a','rgba(255,90,90,.16)']};
var caja={borderRadius:20,background:'radial-gradient(120% 160% at 15% 0%,#3a3f2b 0%,#23271a 50%,#15180f 100%)',border:'1px solid rgba(200,168,75,.35)',boxShadow:'0 18px 38px rgba(20,22,15,.25), inset 0 1px 0 rgba(255,255,255,.07)',color:TXT,padding:'18px 20px'};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
// 22-12-2026: Análisis del supervisor con presentación profesional (export PDF/HTML e informe de cierre).
// Convierte el markdown del agente en secciones numeradas, tarjetas de indicadores, tablas ordenadas
// (números alineados, variaciones con color) y bloques de texto ordenados.
var AX_CSS='<style>'
+'.ax{font-family:"DM Sans",system-ui,-apple-system,"Segoe UI",sans-serif;color:#22251a;font-size:12.5px;line-height:1.5;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
+'.ax *{box-sizing:border-box}'
+'.ax-wrap{max-width:1100px;margin:18px auto 0;padding:22px 24px 14px;border-radius:22px;background:linear-gradient(180deg,#fffdf6 0%,#fbf6e8 100%);border:1px solid rgba(200,168,75,.45);box-shadow:0 1px 0 #fff inset,0 18px 40px -18px rgba(58,61,46,.35),0 3px 8px rgba(58,61,46,.08)}'
+'.ax-top{display:flex;align-items:center;gap:12px;margin-bottom:16px}'
+'.ax-top .ax-sello{width:44px;height:44px;border-radius:14px;display:flex;align-items:center;justify-content:center;font:900 20px/1 "Bebas Neue",Impact,sans-serif;color:#2b2e20;background:linear-gradient(145deg,#f7dd8c,#c9a443 55%,#9a7a26);box-shadow:0 6px 14px -4px rgba(154,122,38,.6),inset 0 1px 0 rgba(255,255,255,.7),inset 0 -2px 0 rgba(0,0,0,.15)}'
+'.ax-top .ax-tt{font:900 22px/1 "Bebas Neue",Impact,sans-serif;letter-spacing:1.5px;color:#3A3D2E}'
+'.ax-top .ax-st{font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#9a7a26;font-weight:800;margin-top:3px}'
+'.ax-sec{margin:18px 0 8px;break-inside:avoid-page}'
+'.ax-h{display:flex;align-items:center;gap:10px;padding:9px 14px;border-radius:12px;background:linear-gradient(180deg,#45493a 0%,#2b2e20 100%);color:#f3ead2;font:800 13px/1.2 "DM Sans",sans-serif;letter-spacing:.6px;text-transform:uppercase;box-shadow:0 8px 16px -10px rgba(43,46,32,.8),inset 0 1px 0 rgba(255,255,255,.12)}'
+'.ax-n{min-width:26px;height:26px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;font:900 15px/1 "Bebas Neue",Impact,sans-serif;color:#2b2e20;background:linear-gradient(145deg,#f7dd8c,#c9a443);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 2px 4px rgba(0,0,0,.35)}'
+'.ax-key{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px;margin:10px 0}'
+'.ax-kc{position:relative;padding:11px 13px 11px 16px;border-radius:12px;background:#fff;border:1px solid rgba(43,46,32,.1);box-shadow:0 6px 14px -10px rgba(43,46,32,.45);break-inside:avoid}'
+'.ax-kc:before{content:"";position:absolute;left:0;top:10px;bottom:10px;width:4px;border-radius:0 4px 4px 0;background:linear-gradient(180deg,#f7dd8c,#c9a443)}'
+'.ax-kc.r:before{background:linear-gradient(180deg,#ff8a7a,#c0392b)}.ax-kc.g:before{background:linear-gradient(180deg,#7fe0a8,#1e8a4c)}'
+'.ax-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px;margin:12px 0 10px}'
+'.ax-kpi{padding:12px 14px;border-radius:14px;background:linear-gradient(180deg,#ffffff,#f7f1df);border:1px solid rgba(200,168,75,.35);box-shadow:0 10px 18px -14px rgba(43,46,32,.6),inset 0 1px 0 #fff;break-inside:avoid}'
+'.ax-kpi .l{font-size:10px;letter-spacing:1.3px;text-transform:uppercase;color:#6b6e5d;font-weight:800}'
+'.ax-kpi .v{font:900 30px/1.05 "Bebas Neue",Impact,sans-serif;letter-spacing:.5px;color:#22251a;margin-top:4px}'
+'.ax-kpi .d{font-size:11px;font-weight:800;margin-top:2px}'
+'.ax-tw{margin:8px 0 12px;border-radius:12px;overflow:hidden;border:1.5px solid #d9c27a;box-shadow:0 10px 22px -16px rgba(154,122,38,.55);background:#fff;break-inside:auto}'
+'.ax-tab{width:100%;border-collapse:separate;border-spacing:0;font-size:11.8px;font-variant-numeric:tabular-nums}'
+'.ax-tab th{background:linear-gradient(180deg,#f8ecc4,#ecd796);color:#3A3D2E;font-size:10px;letter-spacing:1px;text-transform:uppercase;font-weight:900;padding:8px 10px;text-align:left;white-space:nowrap;border-right:1px solid #d9c27a;border-bottom:1.5px solid #c9a443}'
+'.ax-tab td{padding:7px 10px;border-right:1px solid #eadcae;border-bottom:1px solid #eadcae;vertical-align:top}.ax-tab th:last-child,.ax-tab td:last-child{border-right:0}.ax-tab tr:last-child td{border-bottom:0}'
+'.ax-tab tr:nth-child(even) td{background:#fdf8ea}.ax-tab td:first-child{background:#fbf3dc}.ax-tab tr:nth-child(even) td:first-child{background:#f7ecce}'
+'.ax-tab td.num,.ax-tab th.num{text-align:right;white-space:nowrap}'
+'.ax-tab td:first-child{font-weight:800;color:#2b2e20}'
+'.ax-tab tr{break-inside:avoid}'
+'.ax-up{color:#1e8a4c;font-weight:800}.ax-dn{color:#c0392b;font-weight:800}'
+'.ax-p{margin:8px 0;padding:10px 13px;border-radius:12px;background:rgba(255,255,255,.7);border:1px solid rgba(43,46,32,.07)}'
+'.ax-lab{display:inline-block;margin-right:6px;padding:2px 9px;border-radius:999px;background:#3A3D2E;color:#f1d98a;font-size:10px;letter-spacing:.8px;text-transform:uppercase;font-weight:800;vertical-align:1px}'
+'.ax-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}'
+'.ax-chip{padding:4px 10px;border-radius:999px;background:#fff;border:1px solid rgba(200,168,75,.45);box-shadow:0 2px 5px -3px rgba(43,46,32,.4);font-size:11.5px;font-weight:600}'
+'.ax-ul{margin:8px 0;padding:0;list-style:none;display:grid;gap:6px}'
+'.ax-ul li{position:relative;padding:8px 12px 8px 30px;border-radius:10px;background:#fff;border:1px solid rgba(43,46,32,.07)}'
+'.ax-ul li:before{content:"";position:absolute;left:12px;top:14px;width:8px;height:8px;border-radius:3px;background:linear-gradient(145deg,#f7dd8c,#c9a443);box-shadow:0 1px 2px rgba(0,0,0,.3)}'
+'.ax-ol{counter-reset:ax}.ax-ol li{counter-increment:ax;padding-left:40px}.ax-ol li:before{content:counter(ax);width:20px;height:20px;left:10px;top:8px;border-radius:6px;display:flex;align-items:center;justify-content:center;font:900 13px/1 "Bebas Neue",sans-serif;color:#2b2e20}'
+'.ax-note{font-size:11px;color:#6b6e5d;font-style:italic;margin:4px 2px 10px}'
+'.ax b{color:#1a1d13}'
+'@media(max-width:640px){.ax-wrap{padding:14px 12px;border-radius:16px}.ax-key{grid-template-columns:1fr}.ax-tw{overflow-x:auto}.ax-kpi .v{font-size:24px}}'
+'</style>';
function axEsc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function axInl(s){return axEsc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/(▲\s?[+\-]?[\d.,]+(?:\s?(?:pts|%))?)/g,'<span class="ax-up">$1</span>').replace(/(▼\s?[+\-]?[\d.,]+(?:\s?(?:pts|%))?)/g,'<span class="ax-dn">$1</span>');}
// en indicadores donde subir es malo (reprogramados, cancelados, sin cierre, tardías, no salió) se invierte el color
var AX_MALO=/reprog|cancel|sin cierre|tard|no sali|siniestr|sin rendir|pendiente|incidenc|sin gps|lejos|r[aá]faga/i;
function axDelta(txt,malo){var h=axInl(txt);if(malo)h=h.replace(/ax-up/g,'ax-TMP').replace(/ax-dn/g,'ax-up').replace(/ax-TMP/g,'ax-dn');return h;}
function axEsNum(s){s=String(s).trim();return /^[▲▼]?\s?[+\-]?[\d.,]+\s?(%|pts|\*)?(\s?[▲▼])?$/.test(s)||/^\$?\s?[\d.,]+$/.test(s)||/^[▲▼]/.test(s);}
function mdDoc(t,opt){opt=opt||{};var L=String(t||'').split('\n'),o=[],lista=null,tabla=[],sec=0,enImp=false;
  function cerrarL(){if(!lista)return;if(enImp){o.push('<div class="ax-key">'+lista.items.map(function(x){var c=/▼|bajo la meta|siniestr|falsific|sin rendir|no salieron|alerta/i.test(x)?' r':(/récord|▲|100%|ejemplar/i.test(x)?' g':'');return '<div class="ax-kc'+c+'">'+axInl(x)+'</div>';}).join('')+'</div>');}
    else o.push('<ul class="ax-ul'+(lista.ord?' ax-ol':'')+'">'+lista.items.map(function(x){return '<li>'+axInl(x)+'</li>';}).join('')+'</ul>');lista=null;}
  function cerrarT(){if(!tabla.length)return;var f=tabla.filter(function(r){return !/^\|?\s*:?-{2,}/.test(r);});tabla=[];if(!f.length)return;
    var filas=f.map(function(r){return r.replace(/^\||\|$/g,'').split('|').map(function(c){return c.trim();});});var head=filas[0],body=filas.slice(1);
    var numCol=head.map(function(_,i){var n=0,t=0;body.forEach(function(r){if(r[i]!=null&&r[i]!==''){t++;if(axEsNum(r[i]))n++;}});return t&&n/t>=0.6;});
    // tabla de indicadores: tarjetas arriba con los más importantes
    if(/indicador/i.test(head[0]||'')&&body.length){var claves=body.filter(function(r){return /llegada|salida|entregad|ef\. total|ef\. [aá]cida|no sali/i.test(r[0]);}).slice(0,6);
      var iD=head.findIndex(function(h,i){return i>1&&/Δ|vs/i.test(h);});
      o.push('<div class="ax-kpis">'+claves.map(function(r){var malo=AX_MALO.test(r[0]);return '<div class="ax-kpi"><div class="l">'+axEsc(r[0])+'</div><div class="v">'+axEsc(r[1])+'</div>'+(iD>0&&r[iD]?'<div class="d">'+axDelta(r[iD],malo)+' <span style="color:#8a8d7a;font-weight:600">'+axEsc(head[iD])+'</span></div>':'')+'</div>';}).join('')+'</div>');}
    o.push('<div class="ax-tw"><table class="ax-tab"><thead><tr>'+head.map(function(h,i){return '<th'+(numCol[i]&&i?' class="num"':'')+'>'+axEsc(h)+'</th>';}).join('')+'</tr></thead><tbody>'
      +body.map(function(r){var malo=AX_MALO.test(r[0]||'');return '<tr>'+head.map(function(_,i){var c=r[i]==null?'':r[i];return '<td'+(numCol[i]&&i?' class="num"':'')+'>'+(i?axDelta(c,malo):axInl(c))+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div>');}
  function parrafo(s){if(/^\*[^*].*\*$/.test(s)||/^\*[^*]/.test(s)&&!/\*\*/.test(s.slice(0,2))){o.push('<div class="ax-note">'+axInl(s.replace(/^\*|\*$/g,''))+'</div>');return;}
    var m=s.match(/^\*\*([^*]{2,60}?):?\*\*:?\s*(.*)$/)||s.match(/^([A-ZÁÉÍÓÚÑ][^:*]{1,40}):\s+(.*)$/);
    var lab=m?m[1].replace(/:$/,''):null,resto=m?m[2]:s;
    var partes=resto.split(/\s·\s/);
    if(partes.length>=4){o.push('<div class="ax-p">'+(lab?'<span class="ax-lab">'+axEsc(lab)+'</span>':'')+'<div class="ax-chips">'+partes.map(function(x){return '<span class="ax-chip">'+axInl(x.replace(/\.$/,''))+'</span>';}).join('')+'</div></div>');return;}
    o.push('<div class="ax-p">'+(lab?'<span class="ax-lab">'+axEsc(lab)+'</span>':'')+axInl(resto)+'</div>');}
  L.forEach(function(l){var s=l.trim();
    if(/^\|/.test(s)){cerrarL();tabla.push(s);return;}cerrarT();
    if(/^#{1,3}\s/.test(s)){cerrarL();var tx=s.replace(/^#+\s/,'');var mm=tx.match(/^(\d+)[.)]\s*(.*)$/);enImp=/importante/i.test(tx);sec++;
      o.push('</div><div class="ax-sec"><div class="ax-h"><span class="ax-n">'+(mm?mm[1]:(enImp?'!':'•'))+'</span>'+axEsc(mm?mm[2]:tx)+'</div>');return;}
    var li=s.match(/^(?:[-*]|(\d+)[.)])\s+(.*)$/);
    if(li&&!/^\*\*/.test(s.slice(0,2))||li&&/^[-*]\s/.test(s)){if(!lista)lista={ord:!!li[1],items:[]};lista.items.push(li[2]);return;}
    cerrarL();if(s)parrafo(s);});
  cerrarL();cerrarT();
  var cuerpo=('<div>'+o.join('')+'</div>').replace(/<div><\/div>/,'');
  return AX_CSS+'<div class="ax"><div class="ax-wrap"><div class="ax-top"><div class="ax-sello">A</div><div><div class="ax-tt">'+axEsc(opt.titulo||'Análisis del supervisor')+'</div>'+(opt.sub?'<div class="ax-st">'+axEsc(opt.sub)+'</div>':'')+'</div></div>'+cuerpo+'</div></div>';}

// 22-12-2026: PDF real (archivo .pdf) generado en la página y ofrecido para COMPARTIR (WhatsApp, Mail…) en el
// teléfono o descargar en el computador. Antes se abría la vista de impresión y el teléfono solo compartía el link.
function pdfDesdeHtml(html,nombre){return new Promise(function(ok,mal){
  var f=document.createElement('iframe');f.setAttribute('aria-hidden','true');f.style.cssText='position:fixed;left:-10000px;top:0;width:820px;height:1200px;border:0;opacity:0;pointer-events:none';
  var lib='<style>button,.no-print,.noprint,.acciones{display:none!important}</style><script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"><\/script>';
  html=/<\/head>/i.test(html)?html.replace(/<\/head>/i,lib+'</head>'):lib+html;
  html=html.replace(/<script>[^<]*window\.print\(\)[^<]*<\/script>/g,'');
  f.onload=function(){var w=f.contentWindow,t0=Date.now();
    (function esperar(){if(w.html2pdf){setTimeout(function(){
        var el=w.document.body;el.style.background='#fff';
        w.html2pdf().set({margin:[8,6,10,6],filename:nombre+'.pdf',image:{type:'jpeg',quality:0.92},html2canvas:{scale:2,useCORS:true,backgroundColor:'#ffffff',windowWidth:820},
          jsPDF:{unit:'mm',format:'a4',orientation:'portrait'},pagebreak:{mode:['css','legacy'],avoid:['tr','h2','h3','.fila']}})
          .from(el).outputPdf('blob').then(function(b){ok(b);setTimeout(function(){f.remove();},500);},function(e){f.remove();mal(e);});},700);}
      else if(Date.now()-t0>15000){f.remove();mal(new Error('no se pudo cargar el generador de PDF'));}else setTimeout(esperar,200);})();};
  document.body.appendChild(f);f.srcdoc=html;});}
function pdfCompartir(html,nombre){nombre=String(nombre||'Informe TransPgso').replace(/[\\/:*?"<>|]+/g,' ').trim();
  var aviso=pdfAviso('Generando PDF…');
  pdfDesdeHtml(html,nombre).then(function(blob){var file=new File([blob],nombre+'.pdf',{type:'application/pdf'});
    var puede=false;try{puede=!!(navigator.canShare&&navigator.canShare({files:[file]}));}catch(e){}
    pdfAviso('PDF listo',aviso,puede?function(){navigator.share({files:[file],title:nombre}).catch(function(){});}:null,function(){var u=URL.createObjectURL(blob);var a=document.createElement('a');a.href=u;a.download=nombre+'.pdf';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},4000);});})
  .catch(function(e){pdfAviso('No se pudo generar el PDF: '+(e&&e.message||e),aviso);});}
// Barra flotante: compartir necesita un toque directo del usuario (el teléfono no deja compartir solo).
function pdfAviso(txt,prev,compartir,descargar){if(prev)prev.remove();var d=document.createElement('div');
  d.style.cssText='position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:99999;display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;padding:12px 14px;border-radius:16px;background:#1a1d13;border:1px solid #c9a443;box-shadow:0 14px 40px rgba(0,0,0,.45);color:#f3ead2;font:700 14px DM Sans,system-ui,sans-serif;max-width:92vw';
  var t=document.createElement('span');t.textContent=txt;d.appendChild(t);
  function b(l,on,dest){var x=document.createElement('button');x.type='button';x.textContent=l;x.style.cssText='padding:9px 14px;border-radius:10px;font:800 13px inherit;cursor:pointer;border:1px solid #c9a443;'+(dest?'background:linear-gradient(180deg,#f7dd8c,#c9a443);color:#1a1d13':'background:transparent;color:#e8c766');x.onclick=function(){on();if(!dest||!compartir)setTimeout(function(){d.remove();},300);};d.appendChild(x);}
  if(compartir)b('Compartir',compartir,true);if(descargar)b('Descargar',descargar,!compartir);
  if(compartir||descargar||/No se pudo/.test(txt))b('Cerrar',function(){d.remove();});
  document.body.appendChild(d);return d;}
// Día del informe de cierre oficial: el de la mañana muestra el cierre de ayer; salida a ruta y cierre, el de hoy.
function diaCierre(x){if(x.momento!=='manana')return x.dia;var d=new Date(x.dia+'T12:00:00');d.setDate(d.getDate()-1);return d.toISOString().slice(0,10);}
function CierreEmbebido(p){var _s=useState(null),doc=_s[0],setDoc=_s[1];var _e=useState(''),err=_e[0],setErr=_e[1];var ifr=useRef(null);
  useEffect(function(){var vivo=true;setDoc(null);setErr('');
    (window.loadScriptOnce?window.loadScriptOnce('informes','modules/informes.js'):Promise.resolve()).then(function(){if(!window.__informeCierre)throw new Error('módulo de informes no disponible');return window.__informeCierre.html(p.dia);})
      .then(function(r){if(vivo)setDoc(r.html);}).catch(function(e){if(vivo)setErr(e&&e.message||String(e));});return function(){vivo=false;};},[p.dia]);
  function ajustar(){try{var f=ifr.current;var hgt=f.contentWindow.document.documentElement.scrollHeight;f.style.height=Math.min(Math.max(hgt+20,600),20000)+'px';}catch(e){}}
  return h('div',{style:{marginTop:14}},
    h('div',{style:{fontSize:11,fontWeight:900,letterSpacing:1.2,textTransform:'uppercase',color:'#e8c766',marginBottom:8}},'Informe de cierre completo · '+p.dia.split('-').reverse().join('-')),
    err?h('div',{style:{color:'#ff7b70',fontWeight:700}},'No se pudo armar el informe: '+err):!doc?h('div',{style:{color:'rgba(233,228,210,.66)',fontWeight:700}},'Armando el informe de cierre…'):
    h('iframe',{ref:ifr,srcDoc:doc,onLoad:function(){ajustar();setTimeout(ajustar,800);setTimeout(ajustar,2500);},style:{width:'100%',height:900,border:0,borderRadius:14,background:'#fff'}}));}
// 20-12-2026: ajustes para teléfono (todo dentro del ancho de la pantalla, tablas con scroll propio).
var CSS_MOVIL='.cc-root *{box-sizing:border-box}.cc-root>div{min-width:0}.cc-root td,.cc-root th{word-break:normal}'
 +'@media(max-width:700px){.cc-root{gap:10px!important}.cc-root>div{padding:12px 12px!important;border-radius:16px!important}'
 +'.cc-root .cc-tit{font-size:24px!important}.cc-root .cc-sub{font-size:12px!important}.cc-root .cc-of{height:360px!important}'
 +'.cc-root .cc-inf{min-width:0!important;flex-basis:100%!important}.cc-root .cc-inf div{overflow-wrap:anywhere}'
 +'.cc-root .cc-md{font-size:13px!important}.cc-root .cc-md table{font-size:11.5px!important}.cc-root .cc-md td,.cc-root .cc-md th{padding:5px 6px!important}'
 +'.cc-root .cc-md table{overflow-wrap:normal}.cc-root .cc-md th,.cc-root .cc-md td{white-space:nowrap}.cc-root .cc-ley{display:none!important}'
 +'.cc-root .cc-chips{flex-wrap:nowrap!important;overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:4px}.cc-root .cc-chips>*{flex-shrink:0}}';
function md(t){var L=String(t||'').split('\n'),o=[],enL=false,tabla=[];
  function inl(x){return esc(x).replace(/\*\*(.+?)\*\*/g,'<b style="color:#fff">$1</b>');}
  function cerrarL(){if(enL){o.push('</ul>');enL=false;}}
  function cerrarT(){if(!tabla.length)return;var f=tabla.filter(function(r){return !/^\|?\s*:?-{2,}/.test(r);});
    o.push('<div style="overflow-x:auto;margin:8px 0;border:1px solid rgba(232,199,102,.35);border-radius:10px"><table style="border-collapse:collapse;width:100%;font-size:12.5px;font-variant-numeric:tabular-nums">'+f.map(function(r,i){var c=r.replace(/^\||\|$/g,'').split('|');return '<tr>'+c.map(function(x){return (i?'<td':'<th')+' style="padding:6px 9px;border:1px solid rgba(232,199,102,.22);text-align:left;'+(i?'':'color:#e8c766;background:rgba(232,199,102,.12);font-size:11px;text-transform:uppercase;letter-spacing:.8px')+'">'+inl(x.trim())+(i?'</td>':'</th>');}).join('')+'</tr>';}).join('')+'</table></div>');tabla=[];}
  L.forEach(function(l){var s=l.trim();
    if(/^\|/.test(s)){cerrarL();tabla.push(s);return;}cerrarT();
    if(/^#{1,3}\s/.test(s)){cerrarL();o.push('<div style="font-family:Bebas Neue,sans-serif;font-size:19px;letter-spacing:1px;color:#e8c766;margin:14px 0 6px">'+inl(s.replace(/^#+\s/,''))+'</div>');return;}
    if(/^[-*]\s/.test(s)){if(!enL){o.push('<ul style="margin:4px 0 4px 18px;padding:0;display:grid;gap:4px">');enL=true;}o.push('<li style="line-height:1.45">'+inl(s.slice(2))+'</li>');return;}
    cerrarL();if(s)o.push('<p style="margin:6px 0;line-height:1.5">'+inl(s)+'</p>');});
  cerrarL();cerrarT();return o.join('');}
function fecha(s){try{return new Date(s).toLocaleString('es-CL',{timeZone:'America/Santiago',weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}catch(e){return '';}}
function haceTxt(s){if(!s)return 'sin informes';var m=Math.round((Date.now()-new Date(s).getTime())/60000);if(m<60)return 'hace '+m+' min';var hh=Math.round(m/60);if(hh<48)return 'hace '+hh+' h';return 'hace '+Math.round(hh/24)+' días';}
function cargarThree(){if(window.THREE)return Promise.resolve(window.THREE);return new Promise(function(res,rej){var s=document.createElement('script');s.src='vendor/three-0.149.0.min.js';s.onload=function(){window.THREE?res(window.THREE):rej(new Error('three'));};s.onerror=function(){rej(new Error('three'));};document.head.appendChild(s);});}
function webglOk(){try{var c=document.createElement('canvas');return !!(window.WebGLRenderingContext&&(c.getContext('webgl2')||c.getContext('webgl')));}catch(e){return false;}}

// ---------- Oficina 3D (mismo estilo que Supervisión, con supervisores robot) ----------
function textoCanvas(T,lineas,w,hgt,fondo){
  var c=document.createElement('canvas');c.width=w;c.height=hgt;var x=c.getContext('2d');
  if(fondo){x.fillStyle=fondo;x.fillRect(0,0,w,hgt);}
  lineas.forEach(function(l){x.font=l.font;x.fillStyle=l.color;x.textAlign=l.align||'left';x.textBaseline='middle';x.fillText(l.t,l.x,l.y);});
  var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;return t;
}
function rr(x,X,Y,W,H,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+W,Y,X+W,Y+H,r);x.arcTo(X+W,Y+H,X,Y+H,r);x.arcTo(X,Y+H,X,Y,r);x.arcTo(X,Y,X+W,Y,r);x.closePath();}
function ciudadCanvas(T){
  var w=2048,hh=640,c=document.createElement('canvas');c.width=w;c.height=hh;var x=c.getContext('2d');
  var g=x.createLinearGradient(0,0,0,hh);g.addColorStop(0,'#0a1230');g.addColorStop(0.55,'#1d2a55');g.addColorStop(1,'#3d2a3a');x.fillStyle=g;x.fillRect(0,0,w,hh);
  for(var k=0;k<120;k++){x.fillStyle='rgba(255,255,255,'+(Math.random()*0.7)+')';x.fillRect(Math.random()*w,Math.random()*hh*0.4,1.5,1.5);}
  x.fillStyle='rgba(255,240,200,0.9)';x.beginPath();x.arc(w*0.82,90,26,0,7);x.fill();
  // cordillera
  x.fillStyle='#232848';x.beginPath();x.moveTo(0,hh*0.62);for(var i=0;i<=20;i++){x.lineTo(i*w/20,hh*(0.42+Math.sin(i*1.3)*0.07+Math.random()*0.04));}x.lineTo(w,hh);x.lineTo(0,hh);x.fill();
  x.fillStyle='rgba(235,240,255,0.5)';for(var j=0;j<20;j++){var px=j*w/20;x.beginPath();x.moveTo(px-25,hh*0.47);x.lineTo(px,hh*0.43);x.lineTo(px+25,hh*0.47);x.fill();}
  var X=0;while(X<w){var bw=40+Math.random()*110,bh=120+Math.random()*360;var y=hh-bh;x.fillStyle=['#0f1424','#131a2e','#0c1120','#161d33'][Math.floor(Math.random()*4)];x.fillRect(X,y,bw,bh);
    for(var yy=y+10;yy<hh-8;yy+=14)for(var xx=X+6;xx<X+bw-8;xx+=12){if(Math.random()<0.38){x.fillStyle=Math.random()<0.8?'rgba(255,214,140,0.85)':'rgba(160,210,255,0.8)';x.fillRect(xx,yy,6,8);}}
    if(Math.random()<0.25){x.fillStyle='#ff4040';x.fillRect(X+bw/2-2,y-6,4,4);}
    X+=bw+4;}
  // Gran Torre
  x.fillStyle='#10162a';x.beginPath();x.moveTo(w*0.4,hh);x.lineTo(w*0.405,hh-560);x.lineTo(w*0.43,hh-580);x.lineTo(w*0.455,hh-560);x.lineTo(w*0.46,hh);x.fill();
  for(var t2=hh-550;t2<hh;t2+=10){x.fillStyle='rgba(150,200,255,0.55)';x.fillRect(w*0.41,t2,w*0.045,2);}
  var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;
}
function glowTex(T,color){var c=document.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d');var g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;}
function pantallaAgente(T,a,u){var w=512,hh=300,c=document.createElement('canvas');c.width=w;c.height=hh;var x=c.getContext('2d');
  var g=x.createLinearGradient(0,0,0,hh);g.addColorStop(0,'#0c1712');g.addColorStop(1,'#05080a');x.fillStyle=g;x.fillRect(0,0,w,hh);
  x.fillStyle=a.col;x.fillRect(0,0,w,8);x.fillStyle='#fff';x.font='bold 40px sans-serif';x.fillText(a.corto.toUpperCase(),22,58);
  var n=u?NIV[u.nivel]:null;x.font='24px sans-serif';x.fillStyle='rgba(255,255,255,.7)';x.fillText(u?('Último informe '+haceTxt(u.created_at)):'Esperando su primer informe',22,100);
  if(n){x.fillStyle=n[1];x.beginPath();x.arc(34,146,12,0,7);x.fill();x.font='bold 30px sans-serif';x.fillText(n[0],56,157);}
  x.fillStyle='rgba(255,255,255,.55)';x.font='22px sans-serif';x.fillText(u?String(u.titulo).slice(0,34):a.hor,22,206);x.fillText('Próximo: '+a.hor,22,240);
  for(var k=0;k<9;k++){var bh=14+((k*53+a.k.length*17)%70);x.fillStyle=a.col;x.globalAlpha=0.25+k*0.07;x.fillRect(300+k*22,285-bh,15,bh);}x.globalAlpha=1;
  var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;}
function videoWallAgentes(T,ult,logoImg){var w=2048,hh=1152,c=document.createElement('canvas');c.width=w;c.height=hh;var x=c.getContext('2d');
  var g=x.createLinearGradient(0,0,0,hh);g.addColorStop(0,'#0a1a12');g.addColorStop(1,'#040806');x.fillStyle=g;x.fillRect(0,0,w,hh);
  if(logoImg&&logoImg.complete&&logoImg.naturalWidth)x.drawImage(logoImg,60,40,200,200*logoImg.naturalHeight/logoImg.naturalWidth);
  x.fillStyle='#e8c766';x.font='bold 96px sans-serif';x.fillText('CENTRO DE CONTROL',300,130);x.fillStyle='rgba(255,255,255,.7)';x.font='44px sans-serif';x.fillText('Supervisores · último informe de cada uno',300,200);
  AG.forEach(function(a,i){var u=ult[a.k];var y=300+i*160;var n=u?NIV[u.nivel]:null;
    x.fillStyle='rgba(255,255,255,.05)';x.fillRect(60,y,w-120,135);x.fillStyle=a.col;x.fillRect(60,y,14,135);
    x.fillStyle='#fff';x.font='bold 56px sans-serif';x.fillText(a.n,110,y+62);x.fillStyle='rgba(255,255,255,.65)';x.font='38px sans-serif';x.fillText(u?String(u.titulo).slice(0,46)+' · '+haceTxt(u.created_at):'Sin informes todavía · '+a.hor,110,y+112);
    if(n){x.fillStyle=n[1];x.font='bold 54px sans-serif';x.textAlign='right';x.fillText(n[0].toUpperCase(),w-110,y+85);x.textAlign='left';}
    if(u&&u.sinLeer){x.fillStyle='#f7dd8c';x.font='bold 40px sans-serif';x.textAlign='right';x.fillText(u.sinLeer+' sin leer',w-110,y+125);x.textAlign='left';}});
  var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;}

function Oficina(props){
  var ref=useRef(null),overlay=useRef(null),api=useRef(null),ultRef=useRef(props.ult||{});ultRef.current=props.ult||{};
  var _e=useState(null),err=_e[0],setErr=_e[1];
  useEffect(function(){if(!webglOk()){setErr('Este equipo no soporta 3D.');return;}var vivo=true,fin=null;
    cargarThree().then(function(T){if(!vivo)return;try{fin=montar(T);}catch(e){console.warn('oficina',e);setErr('No se pudo dibujar la oficina.');}}).catch(function(){setErr('No se pudo cargar el motor 3D.');});
    function montar(T){
      var pintarVW=function(){};
      var el=ref.current;var W=el.clientWidth,H=el.clientHeight;
      var renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
      renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));renderer.setSize(Math.max(W,10),Math.max(H,10));
      renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;renderer.physicallyCorrectLights=false;
      renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
      el.appendChild(renderer.domElement);renderer.domElement.style.display='block';
      var scene=new T.Scene();scene.background=new T.Color('#07090a');scene.fog=new T.Fog('#07090a',40,90);
      // entorno para reflejos (paneles de luz)
      var envS=new T.Scene();envS.background=new T.Color('#0c0e10');
      [[0,9,0,14,0.2,14,'#fff2d6',2.2],[-12,4,0,0.2,6,16,'#9fc4ff',1.2],[12,4,0,0.2,6,16,'#ffd28a',1.2],[0,4,-12,16,6,0.2,'#c8a84b',0.8]].forEach(function(q){var m=new T.Mesh(new T.BoxGeometry(q[3],q[4],q[5]),new T.MeshBasicMaterial({color:new T.Color(q[6]).multiplyScalar(q[7])}));m.position.set(q[0],q[1],q[2]);envS.add(m);});
      var pm=new T.PMREMGenerator(renderer);var envRT=pm.fromScene(envS,0.04);scene.environment=envRT.texture;
      var cam=new T.PerspectiveCamera(30,W/H,0.1,300);
      // luces
      scene.add(new T.HemisphereLight('#ffeccc','#0a0b0c',0.35));
      var sun=new T.DirectionalLight('#ffe4b8',0.9);sun.position.set(14,24,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);var sc=sun.shadow.camera;sc.left=-22;sc.right=22;sc.top=22;sc.bottom=-22;sun.shadow.bias=-0.0003;sun.shadow.normalBias=0.02;scene.add(sun);
      var luna=new T.DirectionalLight('#6f8fd6',0.35);luna.position.set(22,10,-4);scene.add(luna);
      var n=AG.length, cols=4, rows=2, sx=7.0, sz=7.0;
      var ancho=Math.max(cols*sx,12), fondo=Math.max(rows*sz,10);
      var X0=-ancho/2-3, X1=ancho/2+3, Z0=-fondo/2-3, Z1=fondo/2+3;
      var M_=function(o){return new T.MeshStandardMaterial(o);};
      // piso pulido
      var piso=new T.Mesh(new T.PlaneGeometry(X1-X0+30,Z1-Z0+30),M_({color:'#121416',roughness:0.22,metalness:0.35,envMapIntensity:0.9}));piso.rotation.x=-Math.PI/2;piso.receiveShadow=true;scene.add(piso);
      // alfombra zona de trabajo
      var alf=new T.Mesh(new T.BoxGeometry(ancho+1.6,0.04,fondo+0.6),M_({color:'#24282a',roughness:0.95}));alf.position.set(0,0.03,0.6);alf.receiveShadow=true;scene.add(alf);
      var bordeA=new T.Mesh(new T.BoxGeometry(ancho+1.8,0.02,fondo+0.8),M_({color:'#8a7232',roughness:0.45,metalness:0.6}));bordeA.position.set(0,0.01,0.6);scene.add(bordeA);
      // pared del fondo con listones de madera
      var paredF=new T.Mesh(new T.BoxGeometry(X1-X0,5,0.3),M_({color:'#1a1c1e',roughness:0.7}));paredF.position.set(0,2.5,Z0);paredF.receiveShadow=true;scene.add(paredF);
      var matListon=M_({color:'#6b4a2b',roughness:0.55,metalness:0.05});
      for(var lx=X0+0.3;lx<X1-0.2;lx+=0.32){var ls=new T.Mesh(new T.BoxGeometry(0.16,5,0.12),matListon);ls.position.set(lx,2.5,Z0+0.2);ls.castShadow=true;ls.receiveShadow=true;scene.add(ls);}
      // panel negro para el logo
      var panelLogo=new T.Mesh(new T.BoxGeometry(7.2,2.6,0.12),M_({color:'#0c0d0e',roughness:0.3,metalness:0.6}));panelLogo.position.set(0,2.95,Z0+0.33);scene.add(panelLogo);
      var halo=new T.Sprite(new T.SpriteMaterial({map:glowTex(T,'rgba(255,200,90,0.55)'),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));halo.scale.set(9,4.2,1);halo.position.set(0,2.95,Z0+0.36);scene.add(halo);
      var logoMat=new T.MeshBasicMaterial({transparent:true,color:'#ffffff'});var logo=new T.Mesh(new T.PlaneGeometry(5.6,5.6*527/896),logoMat);logo.position.set(0,2.95,Z0+0.4);scene.add(logo);
      var logoImg=new Image();logoImg.onload=function(){var t=new T.Texture(logoImg);t.encoding=T.sRGBEncoding;t.anisotropy=8;t.needsUpdate=true;logoMat.map=t;logoMat.needsUpdate=true;pintarVW();};logoImg.src='vendor/logo-transparente.png';
      var tiraF=new T.Mesh(new T.BoxGeometry(X1-X0,0.04,0.04),new T.MeshBasicMaterial({color:'#ffcf6a'}));tiraF.position.set(0,4.92,Z0+0.3);scene.add(tiraF);
      var tiraF2=tiraF.clone();tiraF2.position.y=0.05;scene.add(tiraF2);
      // pared izquierda con video wall
      var paredI=new T.Mesh(new T.BoxGeometry(0.3,5,Z1-Z0),M_({color:'#17191b',roughness:0.75}));paredI.position.set(X0,2.5,0);paredI.receiveShadow=true;scene.add(paredI);
      var vwW=Math.min(Z1-Z0-2,11),vwH=vwW*1152/2048;
      var marcoVW=new T.Mesh(new T.BoxGeometry(0.14,vwH+0.25,vwW+0.25),M_({color:'#050505',roughness:0.25,metalness:0.7}));marcoVW.position.set(X0+0.22,2.65,0);scene.add(marcoVW);
      var vwMat=new T.MeshBasicMaterial({color:'#ffffff',toneMapped:false});var vw=new T.Mesh(new T.PlaneGeometry(vwW,vwH),vwMat);vw.rotation.y=Math.PI/2;vw.position.set(X0+0.3,2.65,0);scene.add(vw);
      var haloVW=new T.Sprite(new T.SpriteMaterial({map:glowTex(T,'rgba(80,255,170,0.18)'),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));haloVW.scale.set(vwW*1.4,vwH*1.6,1);haloVW.position.set(X0+0.6,2.65,0);scene.add(haloVW);
      // ventanal derecho con ciudad
      var ciudad=new T.Mesh(new T.PlaneGeometry(Z1-Z0,5.4),new T.MeshBasicMaterial({map:ciudadCanvas(T),toneMapped:false}));ciudad.rotation.y=-Math.PI/2;ciudad.position.set(X1+1.2,2.6,0);scene.add(ciudad);
      var vidrio=new T.Mesh(new T.PlaneGeometry(Z1-Z0,5),new T.MeshPhysicalMaterial({color:'#9fc4ff',transparent:true,opacity:0.08,roughness:0.05,metalness:0,envMapIntensity:1.5}));vidrio.rotation.y=-Math.PI/2;vidrio.position.set(X1,2.5,0);scene.add(vidrio);
      var matMarco=M_({color:'#0b0b0c',roughness:0.35,metalness:0.8});
      for(var mz=Z0;mz<=Z1+0.01;mz+=(Z1-Z0)/5){var mu=new T.Mesh(new T.BoxGeometry(0.12,5,0.12),matMarco);mu.position.set(X1,2.5,mz);mu.castShadow=true;scene.add(mu);}
      [0.05,4.95].forEach(function(y){var tr=new T.Mesh(new T.BoxGeometry(0.14,0.12,Z1-Z0),matMarco);tr.position.set(X1,y,0);scene.add(tr);});
      // plantas
      function planta(x,z,esc){var g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(esc||1);var maceta=new T.Mesh(new T.CylinderGeometry(0.42,0.32,0.8,24),M_({color:'#e8e2d4',roughness:0.4}));maceta.position.y=0.4;maceta.castShadow=true;g.add(maceta);
        var matH=M_({color:'#2f6b3a',roughness:0.8});for(var k=0;k<9;k++){var hj=new T.Mesh(new T.IcosahedronGeometry(0.32+Math.random()*0.18,0),matH);hj.position.set((Math.random()-0.5)*0.6,1.05+Math.random()*0.9,(Math.random()-0.5)*0.6);hj.rotation.set(Math.random()*3,Math.random()*3,0);hj.castShadow=true;g.add(hj);}scene.add(g);}
      planta(X0+1,Z0+1,1.1);planta(X1-1,Z0+1,1.2);planta(X1-1,Z1-1,1);planta(X0+1,Z1-1.2,0.9);
      // lounge
      var lounge=new T.Group();lounge.position.set(X1-2.4,0,Z1-2.6);scene.add(lounge);
      var matSofa=M_({color:'#3a3f46',roughness:0.85});
      var base=new T.Mesh(new T.BoxGeometry(2.6,0.45,1),matSofa);base.position.y=0.3;base.castShadow=true;lounge.add(base);
      var resp=new T.Mesh(new T.BoxGeometry(2.6,0.7,0.25),matSofa);resp.position.set(0,0.75,0.4);resp.castShadow=true;lounge.add(resp);
      [-1.25,1.25].forEach(function(xx){var b=new T.Mesh(new T.BoxGeometry(0.2,0.6,1),matSofa);b.position.set(xx,0.55,0);lounge.add(b);});
      var mesita=new T.Mesh(new T.CylinderGeometry(0.5,0.5,0.06,32),M_({color:'#c8a84b',roughness:0.25,metalness:0.9}));mesita.position.set(0,0.45,-1.1);mesita.castShadow=true;lounge.add(mesita);
      var pataM=new T.Mesh(new T.CylinderGeometry(0.05,0.05,0.42,12),matMarco);pataM.position.set(0,0.22,-1.1);lounge.add(pataM);
      lounge.rotation.y=Math.PI;
      pintarVW=function(){if(vwMat.map)vwMat.map.dispose();vwMat.map=videoWallAgentes(T,ultRef.current,logoImg);vwMat.needsUpdate=true;};pintarVW();
      var matTop=M_({color:'#f2efe8',roughness:0.25,metalness:0.05}),matMetal=M_({color:'#1b1c1e',roughness:0.3,metalness:0.85}),matOro=M_({color:'#c8a84b',roughness:0.25,metalness:0.9}),matSilla=M_({color:'#1f2226',roughness:0.6}),matMalla=M_({color:'#2b3036',roughness:0.9});
      var matRobot=M_({color:'#c8a84b',roughness:0.22,metalness:0.92}),matRobotOsc=M_({color:'#2b2e20',roughness:0.35,metalness:0.7});
      var puestos=[],clic=[];
      AG.forEach(function(a,i){var c=i%4,r=i<4?0:1;
        var g=new T.Group();g.position.set((c-1.5)*sx,0,(r-0.5)*sz+0.4);scene.add(g);
        var top=new T.Mesh(new T.BoxGeometry(3,0.07,1.45),matTop);top.position.y=0.78;top.castShadow=true;top.receiveShadow=true;g.add(top);
        var canto=new T.Mesh(new T.BoxGeometry(3.02,0.02,1.47),matOro);canto.position.y=0.745;g.add(canto);
        [-1.4,1.4].forEach(function(xx){var pt=new T.Mesh(new T.BoxGeometry(0.07,0.75,1.3),matMetal);pt.position.set(xx,0.375,0);pt.castShadow=true;g.add(pt);});
        var scrMats=[];
        [-0.62,0.62].forEach(function(xx,k){var mon=new T.Group();mon.position.set(xx,0,-0.45);mon.rotation.y=k?-0.18:0.18;g.add(mon);
          var marco=new T.Mesh(new T.BoxGeometry(1.15,0.68,0.04),matMetal);marco.position.y=1.32;marco.castShadow=true;mon.add(marco);
          var sm=new T.MeshBasicMaterial({color:'#ffffff',toneMapped:false});var scr=new T.Mesh(new T.PlaneGeometry(1.09,0.62),sm);scr.position.set(0,1.32,0.022);mon.add(scr);scrMats.push(sm);
          var cuello=new T.Mesh(new T.BoxGeometry(0.06,0.32,0.06),matMetal);cuello.position.set(0,0.98,-0.04);mon.add(cuello);
          var pie=new T.Mesh(new T.BoxGeometry(0.34,0.02,0.22),matMetal);pie.position.set(0,0.825,-0.02);mon.add(pie);});
        var glowM=new T.Sprite(new T.SpriteMaterial({map:glowTex(T,'rgba(120,200,255,0.35)'),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));glowM.scale.set(3.4,1.8,1);glowM.position.set(0,1.35,-0.35);g.add(glowM);
        var tec=new T.Mesh(new T.BoxGeometry(0.9,0.025,0.28),matMetal);tec.position.set(-0.1,0.825,0.12);g.add(tec);
        var placa=new T.Mesh(new T.BoxGeometry(0.7,0.12,0.05),matOro);placa.position.set(0,0.88,0.6);placa.rotation.x=-0.3;g.add(placa);
        var placaTxt=new T.Mesh(new T.PlaneGeometry(0.66,0.1),new T.MeshBasicMaterial({map:textoCanvas(T,[{t:a.corto.toUpperCase(),font:'bold 44px sans-serif',color:'#1a1d13',x:256,y:40,align:'center'}],512,80),transparent:true}));placaTxt.position.set(0,0.885,0.628);placaTxt.rotation.x=-0.3;g.add(placaTxt);
        var silla=new T.Group();silla.position.set(0,0,0.95);g.add(silla);
        var asiento=new T.Mesh(new T.BoxGeometry(0.62,0.09,0.58),matSilla);asiento.position.y=0.5;asiento.castShadow=true;silla.add(asiento);
        var respS=new T.Mesh(new T.BoxGeometry(0.58,0.82,0.06),matMalla);respS.position.set(0,1.0,0.3);respS.rotation.x=-0.1;respS.castShadow=true;silla.add(respS);
        var eje=new T.Mesh(new T.CylinderGeometry(0.035,0.035,0.4,10),matMetal);eje.position.y=0.27;silla.add(eje);
        for(var q=0;q<5;q++){var angq=q*Math.PI*2/5;var brz=new T.Mesh(new T.BoxGeometry(0.04,0.04,0.34),matMetal);brz.position.set(Math.sin(angq)*0.17,0.06,Math.cos(angq)*0.17);brz.rotation.y=angq;silla.add(brz);}
        // supervisor robot
        var per=new T.Group();per.position.set(0,0,0.9);g.add(per);
        var torso=new T.Mesh(new T.CapsuleGeometry(0.22,0.38,8,16),matRobot);torso.position.y=1.02;torso.scale.set(1.1,1,0.85);torso.castShadow=true;per.add(torso);
        var visorM=new T.MeshStandardMaterial({color:a.col,emissive:new T.Color(a.col),emissiveIntensity:1.5,roughness:0.2,toneMapped:false});
        var pecho=new T.Mesh(new T.CircleGeometry(0.06,20),visorM);pecho.position.set(0,1.15,-0.19);pecho.rotation.y=Math.PI;per.add(pecho);
        var cuelloP=new T.Mesh(new T.CylinderGeometry(0.06,0.07,0.1,12),matRobotOsc);cuelloP.position.y=1.37;per.add(cuelloP);
        var cabeza=new T.Group();cabeza.position.y=1.56;per.add(cabeza);
        var crane=new T.Mesh(new T.SphereGeometry(0.19,28,20),matRobotOsc);crane.scale.set(1.05,1,1);crane.castShadow=true;cabeza.add(crane);
        var visor=new T.Mesh(new T.BoxGeometry(0.26,0.07,0.05),visorM);visor.position.set(0,0.01,-0.17);cabeza.add(visor);
        var palo=new T.Mesh(new T.CylinderGeometry(0.01,0.01,0.14,6),matOro);palo.position.set(0,0.24,0);cabeza.add(palo);
        var antena=new T.Mesh(new T.SphereGeometry(0.04,10,8),visorM);antena.position.set(0,0.32,0);cabeza.add(antena);
        [-1,1].forEach(function(sd){var oreja=new T.Mesh(new T.CylinderGeometry(0.05,0.05,0.05,16),matRobot);oreja.rotation.z=Math.PI/2;oreja.position.set(sd*0.2,0,0);cabeza.add(oreja);});
        function brazoP(sx2){var b=new T.Group();b.position.set(sx2*0.27,1.22,0);per.add(b);var sup=new T.Mesh(new T.CapsuleGeometry(0.06,0.26,6,10),matRobot);sup.position.set(0,-0.15,0);sup.castShadow=true;b.add(sup);
          var codo=new T.Group();codo.position.set(0,-0.3,0);b.add(codo);var ant=new T.Mesh(new T.CapsuleGeometry(0.05,0.26,6,10),matRobot);ant.position.set(0,0,-0.17);ant.rotation.x=Math.PI/2;codo.add(ant);var mano=new T.Mesh(new T.SphereGeometry(0.05,12,10),matRobotOsc);mano.position.set(0,0,-0.34);codo.add(mano);b.rotation.x=0.35;codo.rotation.x=-0.25;return {b:b,codo:codo};}
        var bI=brazoP(-1),bD=brazoP(1);
        var piernas=new T.Mesh(new T.BoxGeometry(0.4,0.15,0.5),matRobotOsc);piernas.position.set(0,0.6,-0.18);per.add(piernas);
        [-0.11,0.11].forEach(function(xx){var pn=new T.Mesh(new T.CapsuleGeometry(0.06,0.38,4,8),matRobot);pn.position.set(xx,0.32,-0.42);per.add(pn);});
        var anillo=new T.Mesh(new T.RingGeometry(1.95,2.05,96),new T.MeshBasicMaterial({color:a.col,transparent:true,opacity:0.9,side:T.DoubleSide,toneMapped:false}));anillo.rotation.x=-Math.PI/2;anillo.position.y=0.04;g.add(anillo);
        var aura=new T.Mesh(new T.CircleGeometry(1.95,96),new T.MeshBasicMaterial({color:a.col,transparent:true,opacity:0.07,depthWrite:false}));aura.rotation.x=-Math.PI/2;aura.position.y=0.035;g.add(aura);
        var luz=new T.PointLight(a.col,1.1,5,2);luz.position.set(0,2.2,0.3);g.add(luz);
        var foco=new T.SpotLight('#fff1d6',0.9,9,0.55,0.6,1.5);foco.position.set(0,6,0.4);foco.target.position.set(0,0,0.2);g.add(foco);g.add(foco.target);
        var lamp=new T.Mesh(new T.BoxGeometry(2.2,0.04,0.12),new T.MeshBasicMaterial({color:'#fff3d8',toneMapped:false}));lamp.position.set(0,5.2,0.3);g.add(lamp);
        var hit=new T.Mesh(new T.BoxGeometry(3.4,2.4,3),new T.MeshBasicMaterial({visible:false}));hit.position.set(0,1,0.3);hit.userData.k=a.k;g.add(hit);clic.push(hit);
        puestos.push({a:a,g:g,scrMats:scrMats,per:per,bI:bI,bD:bD,anillo:anillo,aura:aura,luz:luz,cabeza:cabeza,torso:torso,visorM:visorM,fase:i*1.3,trab:false,parts:[]});});
      var partGeo=new T.OctahedronGeometry(0.05,0);
      function chispa(pu,color){var m=new T.Mesh(partGeo,new T.MeshBasicMaterial({color:color||'#ffd56a',transparent:true,opacity:1,toneMapped:false}));m.position.set(pu.g.position.x+(Math.random()-0.5)*1.6,1.7,pu.g.position.z-0.45+(Math.random()-0.5)*0.2);m.userData.v=0.8+Math.random()*0.9;m.userData.vida=0;scene.add(m);pu.parts.push(m);}
      function pintarPantallas(){puestos.forEach(function(pu){var u=ultRef.current[pu.a.k];pu.scrMats.forEach(function(sm){if(sm.map)sm.map.dispose();sm.map=pantallaAgente(T,pu.a,u);sm.needsUpdate=true;});var n=u?NIV[u.nivel]:null;var col=new T.Color(n?n[1]:pu.a.col);pu.anillo.material.color=col;pu.aura.material.color=col;});pintarVW();}
      pintarPantallas();
      var radioBase=Math.max(24,ancho*1.7+8),radio=radioBase,az=0.72,elev=0.62,objetivo=new T.Vector3(-0.6,1.0,0),objDest=objetivo.clone(),radioDest=radio,arrastre=null,ultimoInput=0;
      function ubicarCam(){cam.position.set(objetivo.x+radio*Math.sin(az)*Math.cos(elev),objetivo.y+radio*Math.sin(elev),objetivo.z+radio*Math.cos(az)*Math.cos(elev));cam.lookAt(objetivo);}
      ubicarCam();
      var dom=renderer.domElement;dom.style.cursor='grab';dom.style.touchAction='none';
      var ray=new T.Raycaster(),mouse2=new T.Vector2(),hover=null;
      function pick(ev){var r=dom.getBoundingClientRect();mouse2.x=((ev.clientX-r.left)/r.width)*2-1;mouse2.y=-((ev.clientY-r.top)/r.height)*2+1;ray.setFromCamera(mouse2,cam);var it=ray.intersectObjects(clic,false);return it.length?it[0].object.userData.k:null;}
      function down(ev){arrastre={x:ev.clientX,y:ev.clientY,az:az,elev:elev,mov:0};dom.setPointerCapture&&dom.setPointerCapture(ev.pointerId);dom.style.cursor='grabbing';ultimoInput=Date.now();}
      function move(ev){if(arrastre){var dx=ev.clientX-arrastre.x,dy=ev.clientY-arrastre.y;arrastre.mov=Math.max(arrastre.mov,Math.abs(dx)+Math.abs(dy));az=arrastre.az-dx*0.006;elev=Math.max(0.2,Math.min(1.25,arrastre.elev+dy*0.004));ultimoInput=Date.now();return;}var nm=pick(ev);if(nm!==hover){hover=nm;dom.style.cursor=nm?'pointer':'grab';}}
      function up(ev){if(arrastre&&arrastre.mov<6){var nm=pick(ev);if(nm&&props.onSel)props.onSel(nm);}arrastre=null;dom.style.cursor=hover?'pointer':'grab';}
      function wheel(ev){ev.preventDefault();radioDest=Math.max(7,Math.min(70,radioDest*(ev.deltaY>0?1.1:0.9)));ultimoInput=Date.now();}
      dom.addEventListener('pointerdown',down);dom.addEventListener('pointermove',move);dom.addEventListener('pointerup',up);dom.addEventListener('wheel',wheel,{passive:false});
      var ro=new ResizeObserver(function(){var w=el.clientWidth,hh=el.clientHeight;if(!w||!hh)return;renderer.setSize(w,hh);cam.aspect=w/hh;cam.updateProjectionMatrix();});ro.observe(el);
      var selPrevio=null;
      function enfocar(k){if(k===selPrevio)return;selPrevio=k;var pu=puestos.filter(function(q){return q.a.k===k;})[0];if(pu){objDest.set(pu.g.position.x,1.0,pu.g.position.z);radioDest=13;}else{objDest.set(-0.6,1.0,0);radioDest=radioBase;}}
      api.current={pintar:pintarPantallas,trabajando:function(k,v){puestos.forEach(function(p){if(p.a.k===k)p.trab=v;});},enfocar:enfocar,general:function(){selPrevio='__';enfocar(null);}};
      if(props.onListo)props.onListo(api.current);
      var v3=new T.Vector3(),reloj=new T.Clock(),raf=0,visible=true;
      var io=('IntersectionObserver' in window)?new IntersectionObserver(function(en){visible=en[0]&&en[0].isIntersecting;},{threshold:0.01}):null;if(io)io.observe(el);
      function frame(){raf=requestAnimationFrame(frame);
        if(document.visibilityState==='hidden'||!visible){reloj.getDelta();return;}
        var dt=Math.min(0.05,reloj.getDelta()),t=reloj.elapsedTime;
        if(!arrastre&&Date.now()-ultimoInput>8000)az+=dt*0.04;
        objetivo.lerp(objDest,0.05);radio+=(radioDest-radio)*0.05;ubicarCam();
        halo.material.opacity=0.85+Math.sin(t*1.2)*0.15;
        puestos.forEach(function(pu){var sel=props.selRef.current===pu.a.k,tr=pu.trab;
          pu.luz.intensity+=(((tr?2.2:sel?1.6:1.0))-pu.luz.intensity)*0.08;
          pu.aura.material.opacity=0.06+0.05*(1+Math.sin(t*(tr?6:2.2)+pu.fase))+(sel?0.05:0);
          var b=Math.sin(t*(tr?18:7)+pu.fase)*(tr?0.1:0.05);pu.bI.codo.rotation.x=-0.25+b;pu.bD.codo.rotation.x=-0.25-b;
          pu.cabeza.rotation.y=Math.sin(t*(tr?1.6:0.5)+pu.fase)*(tr?0.25:0.4);pu.torso.position.y=1.02+Math.sin(t*1.8+pu.fase)*0.006;
          pu.visorM.emissiveIntensity=1.3+Math.sin(t*3+pu.fase)*0.4+(tr?0.9:0);
          if(Math.random()<dt*(tr?6:0.6))chispa(pu,pu.a.col);
          pu.parts=pu.parts.filter(function(m){m.userData.vida+=dt;m.position.y+=m.userData.v*dt;m.rotation.x+=dt*3;m.rotation.y+=dt*2;m.material.opacity=Math.max(0,1-m.userData.vida/1.8);if(m.userData.vida>1.8){scene.remove(m);m.material.dispose();return false;}return true;});});
        renderer.render(scene,cam);
        var ov=overlay.current;if(ov){var r=dom.getBoundingClientRect();puestos.forEach(function(pu,i){var d=ov.children[i];if(!d)return;v3.set(pu.g.position.x,2.1,pu.g.position.z+0.9).project(cam);var x=(v3.x*0.5+0.5)*r.width,y=(-v3.y*0.5+0.5)*r.height;d.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-100%)';d.style.opacity=(v3.z<1&&x>-50&&x<r.width+50)?1:0;});}}
      frame();
      return function(){cancelAnimationFrame(raf);ro.disconnect();if(io)io.disconnect();dom.removeEventListener('pointerdown',down);dom.removeEventListener('pointermove',move);dom.removeEventListener('pointerup',up);dom.removeEventListener('wheel',wheel);
        scene.traverse(function(o){if(o.geometry)o.geometry.dispose();if(o.material){[].concat(o.material).forEach(function(m){if(m.map)m.map.dispose();m.dispose();});}});
        envRT.dispose();pm.dispose();renderer.dispose();try{renderer.forceContextLoss();}catch(e){}if(dom.parentNode)dom.parentNode.removeChild(dom);api.current=null;};}
    return function(){vivo=false;if(fin)fin();};},[]);
  useEffect(function(){if(api.current)api.current.pintar();},[props.ult]);
  useEffect(function(){if(api.current)api.current.enfocar(props.sel);},[props.sel]);
  var sub=function(a){var u=(props.ult||{})[a.k];return u?('Informe '+haceTxt(u.created_at)+(u.sinLeer?' · '+u.sinLeer+' sin leer':'')):('Próximo: '+a.hor);};
  return h('div',{className:'cc-of',style:{position:'relative',height:props.alto||560,borderRadius:20,overflow:'hidden',boxShadow:'0 30px 70px rgba(5,7,4,0.55), 0 0 0 1px rgba(200,168,75,0.35), inset 0 1px 0 rgba(255,255,255,0.06)',background:'#07090a'}},
    h('div',{ref:ref,style:{position:'absolute',inset:0}}),
    err&&h('div',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:SUAVE,fontWeight:700}},err),
    h('div',{ref:overlay,style:{position:'absolute',inset:0,pointerEvents:'none'}},
      AG.map(function(a){var sel=props.sel===a.k;var u=(props.ult||{})[a.k];var n=u?NIV[u.nivel]:null;var dot=n?n[1]:a.col;
        return h('div',{key:a.k,onClick:function(){props.onSel&&props.onSel(a.k);},style:{position:'absolute',left:0,top:0,pointerEvents:'auto',cursor:'pointer',padding:'5px 9px',borderRadius:11,background:sel?'linear-gradient(135deg,rgba(243,210,122,0.96),rgba(200,168,75,0.96))':'linear-gradient(135deg,rgba(18,22,20,0.88),rgba(10,12,11,0.88))',backdropFilter:'blur(8px)',border:'1px solid '+(sel?'#ffe59a':'rgba(200,168,75,0.4)'),boxShadow:'0 10px 26px rgba(0,0,0,0.45)',color:sel?'#1a1d13':'#f3ead2',whiteSpace:'nowrap',zIndex:sel?2:1}},
          h('div',{style:{display:'flex',alignItems:'center',gap:8}},
            h('span',{style:{width:10,height:10,borderRadius:'50%',background:dot,boxShadow:'0 0 12px '+dot}}),
            h('span',{style:{fontWeight:800,fontSize:11,letterSpacing:0.4}},a.corto.toUpperCase()),
            u&&u.sinLeer?h('span',{style:{fontFamily:'Bebas Neue',fontSize:18,marginLeft:'auto',color:sel?'#1a1d13':'#e6c76a'}},u.sinLeer):null),
          h('div',{style:{fontSize:9.5,opacity:0.9,marginTop:1,color:sel?'#1a1d13':(n?n[1]:'#b5b9ae')}},sub(a)));})),
    h('div',{style:{position:'absolute',left:14,bottom:12,display:'flex',gap:12,alignItems:'center',fontSize:11,color:'#c9c3ad',background:'rgba(10,12,11,0.75)',padding:'7px 12px',borderRadius:12,border:'1px solid rgba(200,168,75,0.2)'}},
      [['ok','Todo en orden'],['atencion','Revisar'],['alerta','Alerta']].map(function(k){return h('span',{key:k[0],style:{display:'flex',alignItems:'center',gap:5}},h('span',{style:{width:8,height:8,borderRadius:'50%',background:NIV[k[0]][1]}}),k[1]);}),
      h('span',{className:'cc-ley',style:{opacity:0.65}},'Arrastra para girar · rueda para acercar · toca un supervisor')),
    h('div',{style:{position:'absolute',right:14,bottom:12,display:'flex',gap:8,zIndex:4}},
      h('button',{type:'button',onClick:function(){if(api.current)api.current.general();},style:{padding:'7px 12px',borderRadius:10,border:'1px solid rgba(200,168,75,0.5)',background:'rgba(10,12,11,0.8)',color:'#e6c76a',fontWeight:700,fontSize:11.5,cursor:'pointer'}},'Vista general')));
}

// ---------- Chat ----------
function Chat(props){var ag=props.ag;
  var _lu=useState(false),esLuis=_lu[0],setEsLuis=_lu[1];useEffect(function(){db.rpc('es_superadmin_activo').then(function(r){setEsLuis(!!(r&&r.data===true));},function(){});},[]);
  var _m=useState(null),msgs=_m[0],setMsgs=_m[1];var _t=useState(''),txt=_t[0],setTxt=_t[1];var _b=useState(false),busy=_b[0],setBusy=_b[1];
  var _ta=useState(null),tareas=_ta[0],setTareas=_ta[1];var fin=useRef(null);
  function cargar(){db.from('agentes_chat').select('rol,texto,usuario,created_at').eq('agente',ag.k).order('created_at',{ascending:false}).limit(30).then(function(r){setMsgs((r.data||[]).reverse());});
    db.from('agentes_instrucciones').select('id,texto,creado_por,created_at').eq('agente',ag.k).eq('activa',true).order('id').then(function(r){setTareas(r.data||[]);});}
  useEffect(function(){setMsgs(null);cargar();},[ag.k]);
  useEffect(function(){if(fin.current)fin.current.scrollTop=fin.current.scrollHeight;},[msgs,busy]);
  async function enviar(t){var m=(t||txt).trim();if(!m||busy)return;setTxt('');setBusy(true);props.onTrab&&props.onTrab(true);
    setMsgs(function(L){return (L||[]).concat([{rol:'user',texto:m,created_at:new Date().toISOString()}]);});
    try{var r=await db.functions.invoke('asistente-chat',{body:{agente:ag.k,mensaje:m}});
      var d=r.data||{};if(r.error||d.error)throw new Error(d.error||(r.error&&r.error.message)||'error');
      setMsgs(function(L){return (L||[]).concat([{rol:'assistant',texto:d.respuesta,created_at:new Date().toISOString()}]);});cargar();}
    catch(e){setMsgs(function(L){return (L||[]).concat([{rol:'assistant',texto:'No pude responder ahora ('+String(e.message||e).slice(0,120)+'). Intenta de nuevo.',created_at:new Date().toISOString()}]);});}
    setBusy(false);props.onTrab&&props.onTrab(false);}
  async function quitar(t){var r=await db.from('agentes_instrucciones').update({activa:false,quitada_at:new Date().toISOString()}).eq('id',t.id);if(r.error){props.toast&&props.toast('No se pudo quitar');return;}props.toast&&props.toast('Tarea quitada');cargar();}
  var sug=esLuis?['¿Qué es lo más urgente hoy?','Resúmeme tu último informe','Agrega una tarea: …','¿Qué tareas extra tienes?']:['¿Qué es lo más urgente hoy?','Resúmeme tu último informe','¿Qué tareas extra tienes?'];
  return h('div',{style:{display:'grid',gap:10}},
    h('div',{style:{display:'flex',alignItems:'center',gap:12}},
      h('div',{style:{width:44,height:44,borderRadius:14,background:'radial-gradient(circle at 35% 30%,'+ag.col+',#2b2e20)',boxShadow:'0 4px 0 #6d531a, 0 0 18px '+ag.col+'66',flexShrink:0}}),
      h('div',{style:{minWidth:0}},h('div',{style:{fontFamily:'Bebas Neue,sans-serif',fontSize:24,letterSpacing:1.2,color:'#fff',lineHeight:1}},ag.n),
        h('div',{style:{fontSize:12,color:SUAVE,marginTop:3}},ag.rol+' · '+ag.hor))),
    tareas&&tareas.length?h('div',{style:{padding:'8px 10px',borderRadius:12,background:'rgba(232,199,102,.08)',border:'1px dashed rgba(232,199,102,.35)'}},
      h('div',{style:{fontSize:10.5,fontWeight:900,letterSpacing:1.2,color:ORO,textTransform:'uppercase',marginBottom:4}},'Tareas extra que revisa en cada informe'),
      tareas.map(function(t){return h('div',{key:t.id,style:{display:'flex',gap:8,alignItems:'center',fontSize:12.5,padding:'3px 0'}},h('span',{style:{color:ORO,fontWeight:900}},'#'+t.id),h('span',{style:{flex:1}},t.texto),esLuis&&h('button',{onClick:function(){quitar(t);},style:{border:'1px solid rgba(255,120,120,.5)',background:'transparent',color:'#ff9a9a',borderRadius:7,fontSize:11,fontWeight:800,padding:'2px 8px',cursor:'pointer',fontFamily:'inherit'}},'Quitar'));})):null,
    h('div',{ref:fin,style:{height:330,overflowY:'auto',display:'flex',flexDirection:'column',gap:8,padding:'10px 4px'}},
      msgs===null?h('div',{style:{color:SUAVE}},'Cargando…'):!msgs.length?h('div',{style:{color:SUAVE,fontSize:13,lineHeight:1.5}},'Pregúntale lo que necesites saber de su área, o pídele que revise algo nuevo en cada informe. Solo consulta datos: no mueve dinero ni cambia envíos.'):
      msgs.map(function(m,i){var yo=m.rol==='user';return h('div',{key:i,style:{alignSelf:yo?'flex-end':'flex-start',maxWidth:'88%',padding:'9px 12px',borderRadius:14,fontSize:13.5,lineHeight:1.45,
        background:yo?'linear-gradient(180deg,#f7dd8c,#d9b553)':'rgba(255,255,255,.06)',color:yo?'#1a1d13':TXT,border:yo?'none':'1px solid rgba(255,255,255,.08)'}},
        yo?m.texto:h('div',{dangerouslySetInnerHTML:{__html:md(m.texto)}}));}),
      busy&&h('div',{style:{alignSelf:'flex-start',fontSize:12.5,color:ag.col,fontWeight:800}},ag.corto+' está revisando los datos…')),
    h('div',{className:'cc-chips',style:{display:'flex',gap:6,flexWrap:'wrap'}},sug.map(function(s){return h('button',{key:s,onClick:function(){if(/…$/.test(s))setTxt(s.replace('…',''));else enviar(s);},style:{fontSize:11.5,fontWeight:800,padding:'5px 10px',borderRadius:999,border:'1px solid rgba(232,199,102,.4)',background:'rgba(255,255,255,.04)',color:TXT,cursor:'pointer',fontFamily:'inherit'}},s);})),
    h('div',{style:{display:'flex',gap:8}},
      h('textarea',{value:txt,rows:2,placeholder:'Escríbele a '+ag.corto+'…',onChange:function(e){setTxt(e.target.value);},onKeyDown:function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();enviar();}},
        style:{flex:1,resize:'none',borderRadius:12,border:'1px solid rgba(232,199,102,.45)',background:'rgba(255,255,255,.96)',color:'#1a1d13',padding:'10px 12px',fontSize:13.5,fontFamily:'inherit',outline:'none'}}),
      h('button',{onClick:function(){enviar();},disabled:busy||!txt.trim(),style:{padding:'0 18px',borderRadius:12,border:'none',fontWeight:900,fontSize:13.5,cursor:busy?'wait':'pointer',background:'linear-gradient(180deg,#f7dd8c,#c9a443)',color:'#1a1d13',opacity:busy||!txt.trim()?0.55:1,fontFamily:'inherit'}},'Enviar')));
}

function CentroControl(props){
  var _t=useState('todos'),tipo=_t[0],setTipo=_t[1];
  var _l=useState(null),lista=_l[0],setLista=_l[1];
  var _u=useState({}),ult=_u[0],setUlt=_u[1];
  var _a=useState(null),abierto=_a[0],setAbierto=_a[1];
  var _s=useState('manana'),sel=_s[0],setSel=_s[1];var selRef=useRef('manana');selRef.current=sel;
  var ofi=useRef(null);
  function cargar(){var q=db.from('informes_asistente').select('*').order('created_at',{ascending:false}).limit(60);if(tipo!=='todos')q=q.eq('tipo',tipo);
    q.then(function(r){if(r.error){props.toast&&props.toast('No se pudo cargar: '+r.error.message);setLista([]);return;}setLista(r.data||[]);});
    db.from('informes_asistente').select('tipo,titulo,nivel,created_at,leido').order('created_at',{ascending:false}).limit(80).then(function(r){var o={};(r.data||[]).forEach(function(x){if(!o[x.tipo])o[x.tipo]=Object.assign({sinLeer:0},x);if(!x.leido)o[x.tipo].sinLeer=(o[x.tipo].sinLeer||0)+1;});setUlt(o);});}
  useEffect(cargar,[tipo]);
  function btnX(t,on,dest){return h('button',{type:'button',onClick:on,style:{padding:'7px 13px',borderRadius:10,fontSize:12,fontWeight:800,cursor:'pointer',fontFamily:'inherit',border:'1px solid '+(dest?'#c9a443':'rgba(232,199,102,.35)'),background:dest?'linear-gradient(180deg,#f7dd8c,#c9a443)':'rgba(255,255,255,.05)',color:dest?'#1a1d13':TXT}},t);}
  function nomArch(x){var ag=AGK[x.tipo]||{n:x.tipo};return String(ag.n+' '+x.titulo).replace(/[\\/:*?"<>|]+/g,'-').toUpperCase();}
  function docInforme(x,imprimir){var ag=AGK[x.tipo]||{n:x.tipo};
    var cab=window.cabeceraPGSO?window.cabeceraPGSO({tipo:ag.n,numero:x.titulo,fecha:fecha(x.created_at),plano:!!imprimir}):'';
    return '<!doctype html><html><head><meta charset="utf-8"><title>'+nomArch(x)+'</title><style>body{font-family:"DM Sans",system-ui,sans-serif;color:#2b2e20;max-width:1000px;margin:20px auto;padding:0 18px;font-size:13.5px;line-height:1.55}h1,h2,h3{color:#3A3D2E}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #ddd6c2;padding:5px 8px;text-align:left}th{background:#3A3D2E;color:#fff}code{background:#f3eee0;padding:1px 4px;border-radius:4px}@media print{body{margin:0}}</style></head><body>'
      +cab+(x.resumen?'<p style="font-size:15px;font-weight:700;max-width:1100px;margin:10px auto">'+String(x.resumen).replace(/</g,'&lt;')+'</p>':'')+mdDoc(x.contenido,{titulo:(AGK[x.tipo]||{n:'Informe'}).n,sub:x.titulo})
      +(imprimir?'<script>window.onload=function(){setTimeout(function(){window.print();},600);};<\/script>':'')+'</body></html>';}
  function bajar(nombre,html){var b=new Blob([html],{type:'text/html'});var u=URL.createObjectURL(b);var a=document.createElement('a');a.href=u;a.download=nombre+'.html';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},2000);}
  function exportarInf(x,pdf){if(!pdf)return bajar(nomArch(x),docInforme(x,false));var html=docInforme(x,true).replace(/<script>[\s\S]*?<\/script>/,'');pdfCompartir(html,nomArch(x));}
  function cierreOficial(x,pdf){props.toast&&props.toast(pdf?'Generando PDF…':'Generando informe…');
    (window.loadScriptOnce?window.loadScriptOnce('informes','modules/informes.js'):Promise.resolve()).then(function(){if(!window.__informeCierre)throw new Error('módulo de informes no disponible');return window.__informeCierre.html(diaCierre(x),mdDoc(x.contenido,{titulo:'Análisis del supervisor',sub:(AGK[x.tipo]||{n:''}).n+' · '+x.titulo}),true);})
    .then(function(r){if(pdf)pdfCompartir(r.html,r.nombre);else window.__informeCierre.descargar(r.nombre+'.html',r.html);})
    .catch(function(e){alert('No se pudo generar: '+(e&&e.message||e));});}
  function marcarLeido(x){if(x.leido)return;db.from('informes_asistente').update({leido:true}).eq('id',x.id).then(function(){setLista(function(L){return (L||[]).map(function(y){return y.id===x.id?Object.assign({},y,{leido:true}):y;});});});}
  var sinLeer=(lista||[]).filter(function(x){return !x.leido;}).length;
  var TIPOS=[['todos','Todos']].concat(AG.map(function(a){return [a.k,a.n];}));
  return h('div',{className:'cc-root',style:{maxWidth:1280,margin:'0 auto',display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:14,minWidth:0,overflowX:'hidden'}},
    h('style',null,CSS_MOVIL),
    h('div',{style:caja},
      h('div',{style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',marginBottom:14}},
        h('div',null,h('div',{className:'cc-tit',style:{fontFamily:'Bebas Neue,sans-serif',fontSize:32,letterSpacing:2,color:ORO,lineHeight:1}},'Centro de control'),
          h('div',{className:'cc-sub',style:{fontSize:13,color:SUAVE,marginTop:4}},'Tus supervisores revisan el sistema en horarios fijos y te dejan su informe. Puedes hablar con cada uno y pedirle que revise algo nuevo. Solo informan: no mueven dinero ni cambian datos.')),
        h('button',{onClick:cargar,style:{marginLeft:'auto',padding:'7px 12px',borderRadius:10,border:'1px solid rgba(232,199,102,.5)',background:'transparent',color:ORO,fontWeight:800,cursor:'pointer',fontFamily:'inherit'}},'Actualizar')),
      h('style',null,'.cc-grid{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(320px,1fr);gap:16px}.cc-grid>*{min-width:0}@media(max-width:980px){.cc-grid{grid-template-columns:minmax(0,1fr)}}'),h('div',{className:'cc-grid'},
        h(Oficina,{alto:560,selRef:selRef,sel:sel,ult:ult,onSel:function(k){setSel(k);},onListo:function(api){ofi.current=api;}}),
        h('div',{style:{background:'rgba(0,0,0,.25)',borderRadius:18,padding:14,border:'1px solid rgba(255,255,255,.06)'}},
          h('div',{className:'cc-chips',style:{display:'flex',gap:6,flexWrap:'wrap',marginBottom:12}},AG.map(function(a){var on=sel===a.k;var u=ult[a.k];return h('button',{key:a.k,onClick:function(){setSel(a.k);},style:{padding:'6px 10px',borderRadius:10,fontSize:12,fontWeight:800,cursor:'pointer',fontFamily:'inherit',border:'1px solid '+(on?a.col:'rgba(232,199,102,.3)'),background:on?a.col:'rgba(255,255,255,.04)',color:on?'#1a1d13':TXT}},a.corto,u&&u.sinLeer?h('span',{style:{marginLeft:6,fontSize:10.5,background:on?'#1a1d13':a.col,color:on?a.col:'#1a1d13',borderRadius:999,padding:'0 6px'}},u.sinLeer):null);})),
          h(Chat,{key:sel,ag:AGK[sel],toast:props.toast,onTrab:function(v){ofi.current&&ofi.current.trabajando(sel,v);}})))),
    h('div',{style:caja},
      h('div',{style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}},
        h('div',{style:{fontFamily:'Bebas Neue,sans-serif',fontSize:24,letterSpacing:1.5,color:'#fff'}},'Informes'),
        h('div',{style:{marginLeft:'auto',fontSize:13,fontWeight:900,color:sinLeer?'#f7dd8c':'#5fcf92'}},sinLeer?sinLeer+' sin leer':'Todo leído')),
      h('div',{className:'cc-chips',style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:12}},TIPOS.map(function(x){var on=tipo===x[0];return h('button',{key:x[0],onClick:function(){setAbierto(null);setTipo(x[0]);},style:{padding:'8px 13px',borderRadius:10,fontSize:12.5,fontWeight:800,cursor:'pointer',fontFamily:'inherit',border:'1px solid '+(on?'#c9a443':'rgba(232,199,102,.35)'),background:on?'linear-gradient(180deg,#f7dd8c,#c9a443)':'rgba(255,255,255,.05)',color:on?'#1a1d13':TXT}},x[1]);}))),
    lista===null?h('div',{className:'empty-state'},'Cargando…'):
    !lista.length?h('div',{style:Object.assign({},caja,{textAlign:'center',color:SUAVE,fontWeight:700})},'Todavía no hay informes. El primero llega en su próximo horario.'):
    lista.map(function(x){var n=NIV[x.nivel]||NIV.ok;var ab=abierto===x.id;var ag=AGK[x.tipo]||{n:x.tipo,col:ORO};
      return h('div',{key:x.id,style:Object.assign({},caja,{padding:'14px 18px',borderLeft:'5px solid '+n[1]})},
        h('div',{onClick:function(){setAbierto(ab?null:x.id);marcarLeido(x);},style:{display:'flex',alignItems:'center',gap:10,cursor:'pointer',flexWrap:'wrap'}},
          !x.leido&&h('span',{style:{width:9,height:9,borderRadius:'50%',background:'#f7dd8c',flexShrink:0}}),
          h('div',{className:'cc-inf',style:{flex:1,minWidth:200}},
            h('div',{style:{fontSize:11,fontWeight:900,letterSpacing:1.2,textTransform:'uppercase',color:ag.col}},ag.n+' · '+fecha(x.created_at)),
            h('div',{style:{fontSize:16.5,fontWeight:800,color:'#fff',marginTop:3}},x.titulo),
            x.resumen&&h('div',{style:{fontSize:13,color:SUAVE,marginTop:3,lineHeight:1.4}},x.resumen)),
          h('span',{style:{fontSize:11.5,fontWeight:900,padding:'4px 10px',borderRadius:999,color:n[1],background:n[2],border:'1px solid '+n[1]}},n[0]),
          h('span',{style:{fontSize:12,color:ORO,fontWeight:800}},ab?'Ocultar':'Ver')),
        ab&&h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}},
          btnX('PDF',function(){exportarInf(x,true);}),btnX('HTML',function(){exportarInf(x,false);}),
          x.tipo==='manana'&&x.dia?btnX('Informe de cierre completo · PDF',function(){cierreOficial(x,true);},1):null,
          x.tipo==='manana'&&x.dia?btnX('Informe de cierre completo · HTML',function(){cierreOficial(x,false);},1):null),
        ab&&h('div',{className:'cc-md',style:{marginTop:12,paddingTop:12,borderTop:'1px solid rgba(255,255,255,.08)',fontSize:13.5,minWidth:0,overflowWrap:'anywhere'},dangerouslySetInnerHTML:{__html:md(x.contenido)}}),
        ab&&x.tipo==='manana'&&x.dia?h(CierreEmbebido,{dia:diaCierre(x)}):null);}));
}
window.CentroControl=CentroControl;
})();
