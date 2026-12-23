// Traduce al inglés o al chino los documentos que se generan en la sección Informes (23-12-2026).
// Toma el documento ya armado en español, separa los textos, reemplaza números, códigos y nombres por marcas
// (así nunca se traducen ni se alteran) y pide la traducción a la función traducir-informe, que guarda cada texto.
// window.__traducir = {html(html,idioma), texto(t,idioma), idioma, poner(idioma), abrir(ventana,html), descargar(nombre,html)}
(function(){
if(window.__traducir)return;
var A=window.__app||{},db=A.db;
var EN_LINEA={B:1,STRONG:1,EM:1,I:1,SPAN:1,SMALL:1,U:1,BR:1,A:1,CODE:1,SUB:1,SUP:1,FONT:1,TSPAN:1};
var SALTAR={SCRIPT:1,STYLE:1,NOSCRIPT:1,TEXTAREA:1,TEMPLATE:1};
var memoria={en:new Map(),zh:new Map()},nombresP=null,reNom=null;
var NOM={es:'Español',en:'English',zh:'中文'};
function escRe(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
// Nombres propios que no se traducen: mensajeros, usuarios, clientes y comunas.
function cargarNombres(){if(nombresP)return nombresP;
  var sel=function(t){return db.from(t).select('nombre').limit(1000).then(function(r){return ((r&&r.data)||[]).map(function(x){return x.nombre;});},function(){return[];});};
  nombresP=Promise.all([sel('mensajeros'),sel('clientes'),sel('usuarios')]).then(function(L){var s={};
    [].concat(L[0],L[1],L[2],['Exposición','Santiago Centro','TransPgso SpA','Mercado Libre','Fernando Zúñiga'],A.COMUNAS_RM_LIST||[],A.COMUNAS_CHILE||[]).forEach(function(n){n=String(n&&n.nombre||n||'').trim();[n,n.replace(/,\s*/g,' ')].forEach(function(v){v=v.replace(/\s+/g,' ').trim();if(v.length>=4&&!/^(prueba|admin|normal|express|flex)$/i.test(v))s[v.toUpperCase()]=v;});});
    var a=Object.keys(s).sort(function(x,y){return y.length-x.length;});
    reNom=a.length?new RegExp('(^|[^A-Za-zÀ-ÿ0-9])('+a.map(escRe).join('|').replace(/ /g,'\\s+')+')(?![A-Za-zÀ-ÿ0-9])','gi'):null;});
  return nombresP;}
// 3.789 -> 3,789 y 94,2 -> 94.2 (en inglés y chino los separadores van al revés que en Chile)
function numero(n){if(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(n))return n.replace(/[.,]/g,function(c){return c==='.'?',':'.';});if(/^\d+,\d{1,2}$/.test(n))return n.replace(',','.');return n;}
function enmascarar(t){var d=[];var pon=function(v){d.push(v);return '⟦'+d.length+'⟧';};
  t=t.replace(/https?:\/\/\S+|[\w.+-]+@[\w-]+\.[\w.]+|\b(?:www\.)[\w.]+/g,pon).replace(/\b[A-Z]{2,}[-_]?\d{3,}[\w-]*\b/g,pon);
  if(reNom){reNom.lastIndex=0;t=t.replace(reNom,function(m,a,n){return a+pon(n);});}
  t=t.replace(/⟦\/?t?\d+⟧|\d+(?:[.,:\/\-]\d+)*/g,function(m){return m.charAt(0)==='⟦'?m:pon(numero(m));});
  return {t:t,d:d};}
function desenmascarar(t,d){return t.replace(/⟦(\d+)⟧/g,function(m,i){return d[i-1]==null?m:d[i-1];});}
function conLetras(t){return /[A-Za-zÀ-ÿ]{2,}/.test(t.replace(/⟦\/?t?\d+⟧/g,''));}
function soloLinea(el){var h=el.children;for(var i=0;i<h.length;i++){if(!EN_LINEA[h[i].tagName.toUpperCase()]||!soloLinea(h[i]))return false;}return true;}
function textoDirecto(el){for(var n=el.firstChild;n;n=n.nextSibling)if(n.nodeType===3&&/\S/.test(n.nodeValue))return true;return false;}
// Unidades a traducir: un bloque con texto y solo formato en línea va completo (mejor contexto); lo demás, por nodo.
// Las columnas con datos del destinatario (nombre, dirección, teléfono) quedan tal cual y nunca se envían a traducir.
var PERSONAL=/^(destinatario|direcci[oó]n|tel[eé]fono|referencia|recibi[oó]|recibido por|quien recibe|rut)$/i;
function columnasPersonales(raiz){var s=new Set();[].forEach.call(raiz.querySelectorAll('table'),function(t){
  var f=t.rows[0];if(!f)return;[].forEach.call(f.cells,function(c,i){if(c.tagName==='TH'&&PERSONAL.test(c.textContent.trim()))for(var r=1;r<t.rows.length;r++){var x=t.rows[r].cells[i];if(x&&x.tagName==='TD'&&t.rows[r].cells.length===f.cells.length)s.add(x);}});});return s;}
function unidades(raiz){var out=[],pers=columnasPersonales(raiz);
  (function ver(el){if(SALTAR[el.tagName.toUpperCase()]||pers.has(el))return;
    if(textoDirecto(el)&&el.children.length&&soloLinea(el)){out.push({el:el});return;}
    for(var n=el.firstChild;n;n=n.nextSibling){if(n.nodeType===1)ver(n);else if(n.nodeType===3&&/\S/.test(n.nodeValue))out.push({nodo:n});}
  })(raiz);return out;}
function serializar(el){var tags=[],s='';(function ver(p){for(var n=p.firstChild;n;n=n.nextSibling){if(n.nodeType===3)s+=n.nodeValue;else if(n.nodeType===1){tags.push(n);var i=tags.length;if(n.tagName.toUpperCase()==='BR')s+='⟦t'+i+'⟧';else{s+='⟦t'+i+'⟧';ver(n);s+='⟦/t'+i+'⟧';}}}})(el);return {s:s,tags:tags};}
function reconstruir(doc,el,txt,tags,d){
  var raiz=doc.createDocumentFragment(),pila=[raiz],abiertos=[],re=/⟦(\/?)t(\d+)⟧/g,m,u=0,ok=true;
  function add(t){if(t)pila[pila.length-1].appendChild(doc.createTextNode(desenmascarar(t,d)));}
  while((m=re.exec(txt))){add(txt.slice(u,m.index));u=re.lastIndex;var orig=tags[m[2]-1];if(!orig){ok=false;break;}
    if(m[1]){if(abiertos.pop()!==m[2]){ok=false;break;}pila.pop();}
    else{var c=orig.cloneNode(false);pila[pila.length-1].appendChild(c);if(orig.tagName.toUpperCase()!=='BR'){pila.push(c);abiertos.push(m[2]);}}}
  if(!ok||abiertos.length)return false;add(txt.slice(u));el.textContent='';el.appendChild(raiz);return true;}
async function pedir(lista,idioma){var mem=memoria[idioma],faltan=[];lista.forEach(function(t){if(!mem.has(t)&&faltan.indexOf(t)<0)faltan.push(t);});
  var aviso='';
  for(var i=0;i<faltan.length;i+=350){var lote=faltan.slice(i,i+350);
    var r=await db.functions.invoke('traducir-informe',{body:{idioma:idioma,textos:lote}});
    if(r.error){var det='';try{det=(await r.error.context.json()).error;}catch(e){}throw new Error(det||r.error.message||'sin respuesta');}
    var T=(r.data&&r.data.traducciones)||[];if(r.data&&r.data.aviso)aviso=r.data.aviso;
    lote.forEach(function(t,k){if(T[k])mem.set(t,T[k]);});}
  return aviso;}
var hechos={};
async function html(h,idioma){
  if(!h||(idioma!=='en'&&idioma!=='zh'))return h;
  var ult=hechos[idioma];if(ult&&ult.de===h)return ult.a;
  await cargarNombres();
  var doc=new DOMParser().parseFromString(h,'text/html'),U=unidades(doc.body);
  var ti=doc.querySelector('title');
  U.forEach(function(u){
    if(u.el){var s=serializar(u.el);u.tags=s.tags;var m=enmascarar(s.s);u.pre='';u.pos='';u.d=m.d;u.t=m.t.replace(/\s+/g,' ').trim();}
    else{var v=u.nodo.nodeValue,x=v.match(/^(\s*)([\s\S]*?)(\s*)$/),m2=enmascarar(x[2]);u.pre=x[1];u.pos=x[3];u.d=m2.d;u.t=m2.t.replace(/\s+/g,' ');}
    // marcas y símbolos sueltos al inicio y al final no aportan al texto: se dejan fuera para reutilizar más traducciones
    u.pide=conLetras(u.t);});
  var aviso=await pedir(U.filter(function(u){return u.pide;}).map(function(u){return u.t;}),idioma),sin=0;
  // si el traductor no pudo respetar el formato interno (un salto de línea a mitad de título, por ejemplo), va como texto simple
  var falla=U.filter(function(u){return u.el&&u.pide&&!memoria[idioma].has(u.t);});
  if(falla.length&&!aviso){falla.forEach(function(u){u.simple=u.t.replace(/\s*⟦\/?t\d+⟧\s*/g,' ').replace(/\s+/g,' ').trim();});
    aviso=await pedir(falla.map(function(u){return u.simple;}),idioma);}
  U.forEach(function(u){if(u.simple&&memoria[idioma].has(u.simple)){u.el.textContent=desenmascarar(memoria[idioma].get(u.simple),u.d);return;}
    var t=u.pide?memoria[idioma].get(u.t):u.t;if(t==null){sin++;t=u.t;}
    if(u.el){if(!reconstruir(doc,u.el,t,u.tags,u.d))sin++;}else u.nodo.nodeValue=u.pre+desenmascarar(t,u.d)+u.pos;});
  doc.documentElement.setAttribute('lang',idioma==='zh'?'zh-CN':'en');
  var suf=idioma==='zh'?' CHINO':' INGLES',tit=ti?ti.textContent:'';
  if(ti)ti.textContent=tit+suf;
  // los títulos de dos líneas usan interlineado justo: en chino se montarían
  if(idioma==='zh')U.forEach(function(u){if(u.el&&u.el.querySelector('br')&&u.el.textContent.length<30)u.el.style.lineHeight='1.2';});
  if(idioma==='zh'){var l=doc.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700;900&display=swap';doc.head.appendChild(l);
    var st=doc.createElement('style');st.textContent='body,body *{word-break:normal;overflow-wrap:break-word}body{font-family:"DM Sans","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif}';doc.head.appendChild(st);}
  var out='<!DOCTYPE html>'+doc.documentElement.outerHTML;
  // el nombre del archivo que descarga el propio documento también lleva el idioma
  if(tit){var js=function(x){return JSON.stringify(x);};out=out.split(js(tit+'.html')).join(js(tit+suf+'.html')).split('var BASE='+js(tit)+';').join('var BASE='+js(tit+suf)+';');}
  if(sin||aviso)console.warn('[traducir]',sin,'textos quedaron en español',aviso);
  out={html:out,sin:sin,aviso:aviso};
  if(!sin)hechos[idioma]={de:h,a:out.html};
  api.ultimo={sin:sin,aviso:aviso};
  return out.html;}
async function texto(t,idioma){if(idioma!=='en'&&idioma!=='zh')return t;await cargarNombres();
  var L=String(t||'').split('\n').map(function(l){var m=enmascarar(l);return {t:m.t.trim(),d:m.d,l:l};});
  await pedir(L.filter(function(x){return conLetras(x.t);}).map(function(x){return x.t;}),idioma);
  return L.map(function(x){if(!x.t)return x.l;var v=conLetras(x.t)?memoria[idioma].get(x.t):x.t;return v==null?x.l:desenmascarar(v,x.d);}).join('\n');}
var api={idioma:'es',NOM:NOM,html:html,texto:texto,ultimo:null,
  poner:function(i){api.idioma=i;},
  // Abre el documento en una ventana (ya abierta por el clic). Si hay que traducir, muestra el avance mientras tanto.
  abrir:async function(w,h){
    var v=w||window.open('','_blank'),esc=function(x){if(!v||v.closed)return;v.document.open();v.document.write(x);v.document.close();};
    if(api.idioma!=='es'){
      esc('<!DOCTYPE html><meta charset="utf-8"><title>Traduciendo</title><body style="margin:0;display:grid;place-items:center;height:100vh;background:#1a1d13;color:#f1ecda;font:600 16px system-ui,sans-serif">Traduciendo el informe ('+NOM[api.idioma]+')…</body>');
      try{h=await html(h,api.idioma);if(api.ultimo&&api.ultimo.sin&&A.toastGlobal)A.toastGlobal(api.ultimo.aviso||'Algunas partes quedaron en español');}
      catch(e){alert('No se pudo traducir, se muestra en español: '+(e.message||e));}}
    if(v&&!v.closed)esc(h);else descargarArchivo('INFORME.html',h);},
  descargar:async function(nombre,h){var n=nombre;
    if(api.idioma!=='es'){try{h=await html(h,api.idioma);n=nombre.replace(/\.html$/i,(api.idioma==='zh'?' CHINO':' INGLES')+'.html');}catch(e){alert('No se pudo traducir, se descarga en español: '+(e.message||e));}}
    descargarArchivo(n,h);}
};
function descargarArchivo(n,h){var b=new Blob([h],{type:'text/html'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},4000);}
window.__traducir=api;
})();
