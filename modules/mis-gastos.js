// Mis gastos (26-12-2026, con chat de pantallazos) — Administración, solo Luis (superadmin).
// Reemplaza sus notas del teléfono: escribe "22.000 empresa comida" o "10.000 adelanto cigarros" y queda anotado
// con categoría. Todo vive en gastos_empresa (imputacion 'empresa' = gasto; 'socio' = plata que tomó Luis), así que
// Conciliación Bancaria y Cierre de Mes lo leen solos. Además:
//  - Pegar notas: lee la nota completa (meses, wraps, "falta pagar a Luis") y nunca repite lo ya cargado.
//  - Cartola: calza cada gasto con su cargo (mismo monto) y muestra los cargos que faltan por anotar. Lo que Luis
//    decide por comercio o persona se recuerda (gastos_reglas) y la próxima vez viene propuesto.
//  - mes_cuenta: mes al que pertenece (el sueldo de octubre cobrado en noviembre es de octubre).
(function(){
var A=window.__app||{};var db=A.db;
var CAT_ADEL_LUIS='Retiro del socio';
var COBROS=['Sueldo Luis','Ganancia Luis','Retiro de IVA','Otro cobro Luis'];
var CAT_RET='Pago con retorno';// vuelve a la empresa al mes siguiente: no es gasto
var CATS=['Combustible','Peajes y TAG','Mantención de vehículos','Arriendo','Servicios básicos','Internet y telefonía','Insumos y materiales','Arreglos y seguridad','Muebles y equipos','Aseo','Alimentación','Software y suscripciones','Publicidad','Impuestos y SII','Remuneraciones y previsión','Pago de retiros','Honorarios y asesorías','Comisiones bancarias','Multas','Pago con retorno','Otro'];
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function sinT(s){return String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
function nrm(s){return sinT(s).toLowerCase().replace(/\s+/g,' ').trim();}
function NRM(s){return sinT(s).toUpperCase().replace(/,/g,' ').replace(/\s+/g,' ').trim();}
function $$(n){var v=Math.round(+n||0);return (v<0?'-$':'$')+Math.abs(v).toLocaleString('es-CL');}
function hoyCL(){return A.fechaHoyCL?A.fechaHoyCL():new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
function finMes(m){var d=new Date(+m.slice(0,4),+m.slice(5,7),0);return m+'-'+String(d.getDate()).padStart(2,'0');}
function mover(m,n){var d=new Date(+m.slice(0,4),+m.slice(5,7)-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
function nomMes(m){return MESES[+m.slice(5,7)-1]+' '+m.slice(0,4);}
function mesCorto(m){return cap(MESES[+m.slice(5,7)-1])+(m.slice(0,4)===hoyCL().slice(0,4)?'':' '+m.slice(0,4));}
function dm(s){return s?s.slice(8,10)+'-'+s.slice(5,7):'';}
function dias(a,b){return Math.round(Math.abs(new Date(a+'T12:00:00')-new Date(b+'T12:00:00'))/864e5);}
function cap(s){s=String(s||'').trim();return s?s.charAt(0).toUpperCase()+s.slice(1):'';}

// ───────── lectura del texto ─────────
var REG=[['Aseo',/\b(limpieza|aseo|cloro|detergente|escobas?)\b/],
 ['Arreglos y seguridad',/\b(reparacion|arreglo|instalacion|mano de obra|enchufes?|cables?|electric\w*|candados?|cerradura|cortina|seguridad|camaras?|caneria|gasfiter|pintura|letreros?|plastificado)\b/],
 ['Muebles y equipos',/\b(sillas?|mesas?|dispensador|papelera|nevera|microondas|estantes?|repisas?|escritorio|impresora|computador|notebook|botiquin|homecenter|sodimac|easy|construmart)\b/],
 ['Alimentación',/\b(agua mineral|hielo|comida|almuerzos?|cenas?|desayuno|pan(es)?|relleno|bebidas?|cervezas?|mayo|palta|tomate|sushi|parrill\w*|helados?|salsas?|servilletas?|sal|lider|fiestas patrias|fechas patrias|cana|botilleria|cafe|colacion|pizza|empanadas?|hallacas?)\b/],
 ['Remuneraciones y previsión',/\b(hiram|liz|sueldo|bono|viaje|pasajes?|regalo|cumpleanos|aguinaldo|finiquito|imposiciones|cotizaciones)\b/],
 ['Peajes y TAG',/\b(tag|peajes?|autopistas?|estacionamientos?|parking)\b/],
 ['Combustible',/\b(bencina|combustible|petroleo|diesel|copec|shell|petrobras|aramco)\b/],
 ['Mantención de vehículos',/\b(bicicargo|bateria|neumaticos?|aceite|furgon|camioneta|chevy|repuestos?|taller|lavado|motos)\b/],
 ['Software y suscripciones',/\b(ant?h?ro\w*ic|claude|google|supabase|saes|capcut|ia|sistemas?|software|chatgpt|openai|canva|hosting|dominio|cloud|resend|buzzy|mapas)\b/],
 ['Impuestos y SII',/\b(iva|sii|f29|ppm|impuestos?|patente|muni)\b/],
 ['Internet y telefonía',/\b(telefonos?|celular|internet|entel|movistar|wom|claro|chip)\b/],
 ['Arriendo',/\b(arriendo)\b/],
 ['Comisiones bancarias',/\b(comision|binance|mantencion cuenta)\b/],
 ['Honorarios y asesorías',/\b(contador\w*|abogad\w*|asesoria|conferencia|reunion|notaria)\b/],
 ['Multas',/\b(multas?|parte)\b/],
 ['Insumos y materiales',/\b(cintas?|guantes?|marcador(es)?|bolsas?|cajas?|etiquetas?|embalaje|cuerdas?|jaulas?|trajes?|botas?|capuchas?|bandejas?|insumos?|materiales)\b/],
 ['Servicios básicos',/\b(luz|enel|aguas andinas|gas)\b/],
 ['Publicidad',/\b(publicidad|instagram|meta|facebook|tiktok|anuncios?)\b/]];
function categoria(t){var s=nrm(t);if(/\bcolchon\b.*\bhiram\b/.test(s))return 'Remuneraciones y previsión';if(/\bbicicargo\b/.test(s))return 'Mantención de vehículos';for(var i=0;i<REG.length;i++)if(REG[i][1].test(s))return REG[i][0];return 'Otro';}
// En qué se fue la plata de Luis (solo sus adelantos). Se calcula del detalle; si él lo cambia queda en la columna rubro.
var RUB=[['Regalos',/\bregalos?\b/],['Ropa',/\b(sueter|camisas?|zapatillas?|zapatos?|pantalon(es)?|poleras?|ropa|adidas|nike|chaqueta|vestido)\b/],
 ['Salud',/\b(pastillas?|remedios?|farmacia|doctor|medico|oncologo|dentista|examen(es)?|glucometro)\b/],
 ['Tarjetas y deudas',/\b(falabella|ripley|tdc|tarjeta|cuotas?|prestamo|deuda)\b/],
 ['Gustos y suscripciones',/\b(cigarros?|hbo|netflix|spotify|disney|botilleria|cervezas?|tragos?|licor|rawayana|concierto|cine)\b/],
 ['Comida y supermercado',/\b(paisas|hallacas?|carniceria|pan|comida|almuerzo|cena|ensalada|verduras?|mc ?donald\w*|supermercado|lider|jumbo|tottus|sushi|pizza|bebidas?)\b/],
 ['Casa',/\b(arriendo|sillas?|air ?fryer|parrilla|plancha|muebles?|mesa|nevera|parcela|luz|agua|gas|colchon|casa)\b/],
 ['Auto y estacionamiento',/\b(camioneta|auto|estacionamiento|bencina|lavado|chevy|tag)\b/],
 ['Familia',/\b(yohana|unas|cabello|corte|hij[oa]s?|mama|papa|suegr[oa]|lya|tobb?y|colegio)\b/]];
var RUBROS=RUB.map(function(x){return x[0];}).concat(['Otros']);
function rubroDe(g){if(g.rubro)return g.rubro;var s=nrm(g.descripcion);for(var i=0;i<RUB.length;i++)if(RUB[i][1].test(s))return RUB[i][0];return 'Otros';}
function monto(num,un){var s=String(num).replace(/\s/g,'');var u=nrm(un);
  if(u&&/^(mil|k|lucas?|millon|millones|palos?)$/.test(u)){var f=/^(mil|k|lucas?)$/.test(u)?1e3:1e6;return Math.round((parseFloat(s.replace(/\.(?=\d{3}\b)/g,'').replace(',','.'))||0)*f);}
  if(/^\d{1,3}([.,]\d{3})+$/.test(s))return +s.replace(/[.,]/g,'');
  var v=Math.round(parseFloat(s.replace(/\.(?=\d{3})/g,'').replace(',','.'))||0);return v>0&&v<500?v*1000:v;}// "22 comida" = 22.000
var NUM='(\\d{1,3}(?:[.,]\\d{3})+|\\d+(?:[.,]\\d{1,2})?)\\s*(mil\\b|k\\b|lucas?\\b|millon(?:es)?\\b|millón\\b|palos?\\b)?';
// modo: 'cobro' = líneas bajo "Dinero cobrado por Luis"
function leerLinea(txt,modo){var o=String(txt||'').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();if(!o)return null;
  var m=o.match(new RegExp('^[-•*\\s]*\\$?\\s*'+NUM+'\\s*(?:pesos\\b)?\\s*[-:·]?\\s*(.*)$','i')),mt,un,resto;
  var alFinal=m&&/^\d{1,2}$/.test(m[1])&&!m[2]&&/\d{1,3}[.,]\d{3}\s*$/.test(m[3]);// "3 cajas 12.000"
  if(m&&!alFinal){mt=m[1];un=m[2];resto=m[3];}else{m=o.match(new RegExp('^(.*?)[\\s:·-]*\\$?\\s*\\b'+NUM+'\\s*(?:pesos)?$','i'));if(m){resto=m[1];mt=m[2];un=m[3];}else{// "Pago 20.000 limpieza"
    m=o.match(/^(.+?)\s\$?\s*(\d{1,3}(?:[.,]\d{3})+|\d{4,7}|\d+(?:[.,]\d)?(?=\s*(?:mil|k|lucas?|millon(?:es)?|palos?)\b))\s*(mil\b|k\b|lucas?\b|millon(?:es)?\b|palos?\b)?\s+(?:pesos\b\s*)?(.+)$/i);if(!m)return null;resto=m[1]+' '+m[4];mt=m[2];un=m[3];}}
  var val=monto(mt,un);if(!val)return null;
  var n=nrm(resto),tipo=null,cat=null,duda=false,reemb=/(pagar(le)?|reembolsar|devolver) a luis\s*$|de mi bolsillo|lo pague yo|yo lo pague|me (lo )?deben?/.test(n);
  if(modo==='cobro'){tipo='socio';cat=/sueldo/.test(n)?'Sueldo Luis':/ganancia|utilidad/.test(n)?'Ganancia Luis':/\biva\b/.test(n)?'Retiro de IVA':'Otro cobro Luis';}
  else if(/\btrompiz\b/.test(n)&&!/\bliz\b/.test(n)){tipo='socio';cat=CAT_SOC;}
  else if(/^empresa\b/.test(n))tipo='empresa';
  else if(/^(adelantos?|personal|mio|mia|yo|retiro|luis)\b/.test(n))tipo='socio';
  else if(/^(mi )?sueldo( luis| mio)?$/.test(n)){tipo='socio';cat='Sueldo Luis';}
  else if(/^(mi )?ganancia( luis| mia)?$/.test(n)){tipo='socio';cat='Ganancia Luis';}
  else{var fin=n.match(/\b(empresa|adelanto|personal)$/);if(fin)tipo=fin[1]==='empresa'?'empresa':'socio';else duda=true;}
  var d=resto.trim();
  if(tipo==='empresa')d=d.replace(/^empresa\s*/i,'').replace(/\s*\bempresa$/i,'');
  if(tipo==='socio'&&!cat)d=d.replace(/^(adelantos?|retiro|personal)\s*/i,'').replace(/^(a\s+)?luis\b[\s-]*/i,'').replace(/^(m[ií][oa]|yo)\b\s*/i,'').replace(/\s*\b(adelanto|personal)$/i,'');
  if(reemb)d=d.replace(/\s*,?\s*(falta\s+)?(pagar(le)?|reembolsar|devolver)\s+a\s+luis\s*$/i,'').replace(/\s*,?\s*(de mi bolsillo|lo pagu[eé] yo|yo lo pagu[eé])\s*/i,' ');
  d=cap(d.replace(/\s+/g,' '));
  if(reemb&&!tipo){tipo='empresa';duda=false;}
  return {monto:val,tipo:tipo,duda:duda,desc:d||(tipo==='socio'?(cat||'Adelanto'):''),cat:cat||(tipo==='socio'?CAT_ADEL_LUIS:categoria(d)),reemb:reemb&&tipo!=='socio',orig:nrm(o)};}
// Nota completa: encabezados de mes, "Dinero cobrado por Luis octubre", líneas partidas.
function leerNotas(txt,hoy){var mesA=hoy.slice(0,7),mes=null,modo=null,out=[],sueltas=[];
  String(txt||'').split(/\r?\n/).forEach(function(l){var t=l.replace(/\s+/g,' ').trim();if(!t)return;var n=nrm(t);
    var h=n.match(/^(.*?)\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\b\s*(\d{4})?\s*:?$/);
    if(h&&!/^\W*\$?\d/.test(n)){var i=MESES.indexOf(h[2]==='setiembre'?'septiembre':h[2]);var y=h[3]?+h[3]:+hoy.slice(0,4);var k=y+'-'+String(i+1).padStart(2,'0');if(!h[3]&&k>mesA)k=(y-1)+k.slice(4);mes=k;modo=/cobrado|cobros|sueldo/.test(h[1])?'cobro':'gasto';return;}
    var x=/^[-•*\s]*\$?\s*\d/.test(t)?leerLinea(t,modo):null;
    if(x){x.mes=mes||mesA;out.push(x);x._t=t;x._modo=modo;return;}
    var u=out[out.length-1];if(u&&u.mes===(mes||mesA)&&t.length<60){var y2=leerLinea(u._t+' '+t,u._modo);if(y2){y2.mes=u.mes;y2._t=u._t+' '+t;y2._modo=u._modo;out[out.length-1]=y2;return;}}
    sueltas.push(t);});
  return {lineas:out,sueltas:sueltas};}
// Marca las que ya están: la misma línea escrita dos veces en la nota cuenta como dos.
function marcarRepetidas(lineas,exist){var c={},porMonto={};exist.forEach(function(g){var m=g.mes_cuenta;if(g.texto_original&&g.origen==='notas'){var k=m+'|'+g.texto_original;c[k]=(c[k]||0)+1;}else{var q=m+'|'+Math.round(g.monto);porMonto[q]=(porMonto[q]||0)+1;}});
  return lineas.map(function(x){var k=x.mes+'|'+x.orig,q=x.mes+'|'+x.monto;var o=Object.assign({},x);if(c[k]>0){c[k]--;o.ya=true;}else if(porMonto[q]>0){porMonto[q]--;o.quiza=true;}o.on=!o.ya&&!o.quiza;return o;});}

// ───────── cartola ─────────
// 26-12-2026: cargos que no son gasto, con su razón. Nada de esto suma ni resta en ningún total.
var MOTIVOS=[['descontado','Se lo desconté a un mensajero'],['pastelitos','Pastelitos: se los pago a quien los vende'],['mensajero','Pago a un mensajero en otra cuenta'],['operadores','Sueldo de Hiram, Liz u otro (ya está en gastos fijos)'],['cambio','Plata que pasé a dólares: el envío se anota aparte'],['otro','Otra razón']];
// 27-12-2026: pagos en dólares (Binance, Zelle…). El monto que se guarda va siempre en pesos; aparte quedan la moneda, lo enviado y el cambio.
var CAT_SOC='Socio Luis Trompiz';
var VIAS=[['transferencia','Transferencia'],['debito','Tarjeta de débito'],['credito','Tarjeta de crédito'],['efectivo','Efectivo'],['binance','Binance'],['zelle','Zelle'],['paypal','PayPal'],['remesa','Western Union u otra remesa']];
function nomVia(v){var x=VIAS.find(function(q){return q[0]===v;});return x?x[1]:'';}
function catSocio(c){return COBROS.indexOf(c)>=0||c===CAT_SOC;}
function numF(t){t=String(t||'').replace(/[^\d.,]/g,'').replace(/[.,]+$/,'');var u=Math.max(t.lastIndexOf('.'),t.lastIndexOf(','));if(u<0)return +t||0;var dec=t.length-u-1,otros=/[.,]/.test(t.slice(0,u)),mismo=otros&&t.slice(0,u).indexOf(t[u])>=0;if(dec===3&&(!otros||mismo))return +t.replace(/[.,]/g,'')||0;return +(t.slice(0,u).replace(/[.,]/g,'')+'.'+t.slice(u+1))||0;}
function cambioTxt(n){n=Math.round(n*100)/100;return '$'+n.toLocaleString('es-CL',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2});}
function divTxt(d){return (+d.orig).toLocaleString('es-CL',{maximumFractionDigits:2})+' '+d.moneda;}
// Lee "430 usdt a 1.015 binance" o, con base (lo que ya salió en la imagen), solo el cambio o los pesos.
function divisa(txt,base){var o=' '+String(txt||'').replace(/\s+/g,' ')+' ',C='(usdt|usdc|usd|us\\$|u\\$s|d[oó]lar(?:es)?|eur|euros?)',mon=null,orig=0;
  var m=o.match(new RegExp('(\\d[\\d.,]*)\\s*'+C+'(?![a-z])','i')),x=m||o.match(new RegExp('(?:^|\\s)'+C+'\\s*(\\d[\\d.,]*)','i'));
  if(x){orig=numF(m?x[1]:x[2]);mon=(m?x[2]:x[1]).toUpperCase();mon=/^USDT|^USDC/.test(mon)?mon:/^EU/.test(mon)?'EUR':'USD';o=o.replace(x[0],' ');}
  if(base){orig=base.orig;mon=base.moneda;}if(!orig)return null;
  var tasa=0,clp=0;o=o.replace(/\$?\s*(\d[\d.,]*)\s*(mil|lucas?|k)?(?![\d\w])/gi,function(t,n,u){var v=numF(n)*(u?1000:1);if(!clp&&v/orig>=300&&v/orig<=3000&&v>3000){clp=Math.round(v);return ' ';}if(!tasa&&v>=300&&v<=3000){tasa=v;return ' ';}return t;});
  var n=nrm(o),via=/binance/.test(n)?'binance':/zelle/.test(n)?'zelle':/paypal/.test(n)?'paypal':/western|moneygram|remesa/.test(n)?'remesa':/efectivo/.test(n)?'efectivo':null;
  o=o.replace(/\b(por |en |v[ií]a )?(binance|zelle|paypal|western union|moneygram|remesa|efectivo)\b/ig,' ').replace(/\b(al |a )?(tipo de )?cambio( de| a)?\b|\btasa( de| a)?\b|(cost[oó]|sali[oó]|fueron|\bson\b|\btotal\b)(?![a-záéíóú])|\b(pesos|clp)\b/ig,' ').replace(/\s+(a|en|por|de|=|@)(?=\s*$|\s+adelanto)/ig,' ').replace(/\s+/g,' ').trim();
  return {moneda:mon,orig:orig,tasa:clp?clp/orig:tasa,clp:clp||(tasa?Math.round(orig*tasa):0),via:via||(base&&base.via)||(/^USD[TC]/.test(mon)?'binance':null),resto:o};}
function nomMotivo(k){var x=MOTIVOS.find(function(m){return m[0]===k;});return x?x[1]:'Sin razón anotada';}
var MOT_REGLA=['pastelitos','mensajero','operadores'];// estas se recuerdan por persona; las demás son de ese cargo
// Personas con más de una cuenta (mismo RUT): el banco escribe el nombre distinto en cada una.
var VARIAS={};
function aQuien(desc){var m=String(desc||'').match(/Transf\.?\s+a\s+(.*)$/i);return m?m[1].trim():'';}
function patronDe(desc){var s=NRM(desc);var r=s.match(/^0*(\d{7,9}[\dK])\b.*TRANSF/);if(r)return 'RUT '+r[1]+(VARIAS[r[1]]?' '+(NRM(aQuien(desc)).split(' ')[0]||''):'');
  return s.replace(/^COMPRA\s+/,'').replace(/^(MERPAGO|MP|SUMUP|TUU|MERCADOPAGO)\s*\*\s*/,'$1 ').replace(/\b\d{3,}\b/g,'').replace(/\s+/g,' ').trim();}
function bonito(desc){var s=String(desc||'').trim();var r=s.match(/^\d{7,10}[\dkK]?\s+Transf\.?\s+a\s+(.*)$/i);
  var t=r?r[1]:s.replace(/^Compra\s+/i,'').replace(/^(MERPAGO|MP|SUMUP|TUU)\s*\*\s*/i,'');
  if(!r)t=t.replace(/\*/g,' ').replace(/\s+(?=\S*\d)(?=\S*[a-z])\S+$/i,'').replace(/\s+/g,' ').trim();
  t=t.toLowerCase().replace(/(^|\s|\*)([a-záéíóúñ])/g,function(_,a,b){return a+b.toUpperCase();});return r?'Transferencia a '+t:t;}
function nombresDe(s){return NRM(s).split(' ').filter(function(x){return x.length>=3;});}
function rutDe(d){var m=String(d||'').match(/^0*(\d{7,9}[\dkK])\s+Transf/i);return m?m[1].toUpperCase():null;}
function esMensajero(desc,men){var m=String(desc||'').match(/Transf\.?\s+a\s+(.*)$/i);if(!m)return false;var p=nombresDe(m[1]),corto=(NRM(m[1]).split(' ').pop()||'');corto=NRM(m[1]).length>=15?corto:'';
  return men.some(function(q){var c=0,usados={};p.forEach(function(a){for(var i=0;i<q.length;i++){if(usados[i])continue;var b=q[i];if(a===b||(a.length>=4&&b.indexOf(a)===0)||(b.length>=4&&a.indexOf(b)===0)){usados[i]=1;c++;return;}}});
    if(c===1&&corto&&corto.length<4&&q.some(function(b,i){return !usados[i]&&b.indexOf(corto)===0;}))c++;return c>=2;});}
// Deja solo los cargos que pueden ser un gasto: fuera mensajeros, clientes, sueldos y proveedores del directorio.
// pagos: [{f,m}] pagos semanales a mensajeros. Si una cuenta recibió justo ese monto en esos días, es la cuenta de un mensajero
// (muchos cobran a nombre de otra persona) y ninguno de sus cargos es gasto.
function cargosUtiles(movs,dir,men,pagos,sueldos){var porM={},rm={};(pagos||[]).forEach(function(p){var k=Math.round(p.m);(porM[k]=porM[k]||[]).push(String(p.f).slice(0,10));});
  var socios=dir.filter(function(d){return d.tipo==='socio';}).map(function(d){return rutDe(d.patron);});
  movs.forEach(function(m){var r=rutDe(m.descripcion);if(!r||socios.indexOf(r)>=0)return;if((porM[Math.round(m.monto)]||[]).some(function(f){return dias(f,m.fecha)<=5;}))rm[r]=1;});
  var M=men.map(function(x){return nombresDe(x.nombre||x);});var D=dir.filter(function(d){return d.activo!==false&&d.tipo!=='socio';}).map(function(d){return {p:NRM(d.patron),ex:d.modo==='exacta',t:d.tipo};});
  return movs.filter(function(m){var k=NRM(m.descripcion);if(socios.indexOf(rutDe(m.descripcion))>=0)return true;// la cuenta de Luis siempre se revisa
    if(rm[rutDe(m.descripcion)])return false;var q=NRM(aQuien(m.descripcion));
    // la cartola corta los nombres largos
    var dd=D.find(function(d){return d.ex?d.p===k:k.indexOf(d.p)>=0||(q.length>=9&&d.p.indexOf(q)===0);});
    if(dd&&dd.t==='trabajador'&&sueldos&&sueldos.length)return sueldos.indexOf(Math.round(m.monto))<0;// el sueldo va en gastos fijos; el resto se revisa
    if(dd)return false;return !esMensajero(m.descripcion,M);});}
function soloRut(x){return String(x||'').replace(/[^\dkK]/g,'').toUpperCase().replace(/^0+/,'');}
function deFactura(g){return g.tipo_doc==='factura'&&g.origen==='chat'&&!!g.n_documento;}
var RUT_EMP='781437018';// TransPgso SpA (público): una factura solo da IVA si está a este RUT
// Calza gastos sin enlazar con cargos libres. Solo cuando no hay duda: misma cantidad de gastos y de cargos de ese monto.
function casar(gastos,cargos){var libres=cargos.slice(),pares=[];
  // 28-12-2026: un cobro anotado sin día solo salta al mes siguiente si la cartola de su propio mes está cargada (si no, la ganancia de octubre se pegó a noviembre)
  var pri=cargos.reduce(function(a,c){return !a||c.fecha<a?c.fecha:a;},'');
  var sirve=function(g,c){var mc=c.fecha.slice(0,7);if(COBROS.indexOf(g.categoria)>=0)return (mc===g.mes_cuenta||(pri&&pri<=g.mes_cuenta+'-10'))&&c.fecha>=g.mes_cuenta+'-01'&&c.fecha<=finMes(mover(g.mes_cuenta,1));
    if(g.sin_dia)return mc===g.mes_cuenta;if(deFactura(g)&&c.fecha>=g.fecha&&dias(c.fecha,g.fecha)<=45&&(Math.round(g.monto)%1000!==0||(rutDe(c.descripcion)&&rutDe(c.descripcion)===soloRut(g.rut_proveedor))))return true;return dias(c.fecha,g.fecha)<=4;};
  var pend=gastos.filter(function(g){return !g.movimiento_id&&!g.por_reembolsar&&!g.no_enlazar&&g.medio!=='efectivo'&&g.categoria!=='Adelanto a mensajero';});
  // monto redondo y chico hacia un tercero: puede ser casualidad, se propone en vez de enlazarse solo
  var casual=function(g,c){return g.sin_dia&&c.monto%10000===0&&c.monto<=100000&&/transf/i.test(c.descripcion)&&!/DI LELLO/.test(NRM(c.descripcion));};
  var grupos={};pend.forEach(function(g){var k=Math.round(g.monto)+'|'+g.mes_cuenta;(grupos[k]=grupos[k]||[]).push(g);});
  Object.keys(grupos).forEach(function(k){var gs=grupos[k],cs=libres.filter(function(c){return Math.round(c.monto)===+k.split('|')[0]&&gs.some(function(g){return sirve(g,c);});});
    if(!cs.length||cs.length!==gs.length)return;if(cs.some(function(c){return casual(gs[0],c);}))return;
    if(gs.length>1&&!gs.every(function(g){return nrm(g.descripcion)===nrm(gs[0].descripcion);}))return;var r=cs.slice();var ok=gs.map(function(g){var i=r.findIndex(function(c){return sirve(g,c);});return i<0?null:[g,r.splice(i,1)[0]];});
    if(ok.every(Boolean))ok.forEach(function(p){pares.push(p);libres.splice(libres.indexOf(p[1]),1);p[0]._ok=1;});});
  // error de tipeo de pocos pesos (139.289 anotado, 139.280 en el banco)
  pend.filter(function(g){return !g._ok&&Math.round(g.monto)%1000!==0;}).forEach(function(g){var cs=libres.filter(function(c){return Math.abs(c.monto-g.monto)<=10&&sirve(g,c);});if(cs.length===1){pares.push([g,cs[0]]);libres.splice(libres.indexOf(cs[0]),1);}});
  pend.forEach(function(g){delete g._ok;});
  return {pares:pares,libres:libres};}
var SEGURO=/\b(ANTHROPIC|OPENAI|GOOGLE|SUPABASE|CAPCUT|RESEND|CLOUDFLARE|COPEC|SHELL|ARAMCO)\b/;
function agrupar(libres,reglas,ignor){var R={};reglas.forEach(function(r){R[r.patron]=r;});var g={},ocultos=0,mot={};
  var ocultar=function(k,m){ocultos++;var x=mot[k]=mot[k]||{k:k,n:0,tot:0,movs:[]};x.n++;x.tot+=+m.monto;x.movs.push(m);};
  libres.forEach(function(m){if(ignor[m.id]){ocultar(ignor[m.id].motivo||'',m);return;}var p=patronDe(m.descripcion),r=R[p];if(r&&(r.decision==='no'||r.decision==='mensajero')){ocultar(r.decision==='mensajero'?'mensajero':r.motivo||'',m);return;}
    var x=g[p]=g[p]||{p:p,desc:bonito(m.descripcion),movs:[],tot:0,sug:null,cat:null};x.movs.push(m);x.tot+=+m.monto;
    if(r){x.sug=r.decision;x.cat=r.categoria;x.regla=true;}else if(SEGURO.test(p)){x.sug='empresa';x.cat=categoria(x.desc);x.regla=true;}});
  return {lista:Object.keys(g).map(function(k){return g[k];}).sort(function(a,b){return (b.regla?1:0)-(a.regla?1:0)||b.tot-a.tot;}),ocultos:ocultos,mot:mot};}
// ───────── chat: de quién es cada pantallazo ─────────
var CAT_MEN='Adelanto a mensajero';
// nombre de mensajero igual que en el Archivo de Pago (con tildes y ñ)
function nomArch(n){return String(n||'').replace(/,\s*/g,' ').replace(/\s+/g,' ').trim().toUpperCase();}
function limpioN(s){return NRM(s).replace(/\s+/g,' ').trim();}
function compartidos(a,b){var p=nombresDe(a),q=nombresDe(b),u={},c=0;p.forEach(function(x){for(var i=0;i<q.length;i++){if(u[i])continue;var y=q[i];if(x===y||(x.length>=4&&y.indexOf(x)===0)||(y.length>=4&&x.indexOf(y)===0)){u[i]=1;c++;return;}}});return c;}
// Cuentas a nombre de otra persona: si a un RUT le llegó justo el pago semanal de un mensajero, esa cuenta es de él.
function titulares(movs,pagos){var porM={};pagos.forEach(function(p){if(!p.men)return;var k=Math.round(p.m);(porM[k]=porM[k]||[]).push(p);});var V={},N={};
  movs.forEach(function(m){var r=rutDe(m.descripcion);if(!r)return;var c=(porM[Math.round(m.monto)]||[]).filter(function(p){return dias(p.f,m.fecha)<=5;});var ns={};c.forEach(function(p){ns[nomArch(p.men)]=1;});var ks=Object.keys(ns);
    if(ks.length!==1)return;V[r]=V[r]||{};V[r][ks[0]]=(V[r][ks[0]]||0)+1;var t=String(m.descripcion).match(/Transf\.?\s+a\s+(.*)$/i);if(t&&(!N[r]||t[1].length>N[r].length))N[r]=t[1];});
  var out={};Object.keys(V).forEach(function(r){var l=Object.keys(V[r]).sort(function(a,b){return V[r][b]-V[r][a];});if(l.length>1&&V[r][l[0]]===V[r][l[1]])return;out[r]={men:l[0],nombre:N[r]||''};});return out;}
function mensajeroDe(cap,ctx){var R=ctx.reglas||[];var ps=patronesCap(cap);var cta=R.find(function(x){return ps[0]&&ps[0].indexOf('CTA ')===0&&x.patron===ps[0];});if(cta)return cta.decision==='mensajero'?cta.mensajero:null;
  var reg=R.find(function(x){return x.decision==='mensajero'&&ps.indexOf(x.patron)>=0;});if(reg)return reg.mensajero;
  if(cap.rut&&ctx.tit[cap.rut])return ctx.tit[cap.rut].men;
  if(!cap.destino)return null;
  var l=ctx.men.filter(function(n){return compartidos(cap.destino,n)>=2;});if(l.length===1)return l[0];
  var t=Object.keys(ctx.tit).filter(function(r){return compartidos(cap.destino,ctx.tit[r].nombre)>=2;});return t.length===1?ctx.tit[t[0]].men:null;}
function patronesCap(cap){var a=[];if(cap.rut&&cap.cuenta)a.push('CTA '+cap.rut+'-'+cap.cuenta);if(cap.rut&&!VARIAS[cap.rut])a.push('RUT '+cap.rut);if(cap.destino)a.push('NOM '+limpioN(cap.destino));return a;}
// "adelanto a yosbel", "empresa enchufes", "mío", "sueldo"…
function interpretar(t,men){var o=String(t||'').replace(/\s+/g,' ').trim(),n=nrm(o);var r={tipo:null,cat:null,men:null,adel:/\badelantos?\b/.test(n),reemb:/de mi bolsillo|lo pague yo|yo lo pague|pagar(le)? a luis/.test(n),desc:''};if(!n)return r;
  if(/\btrompiz\b/.test(n)&&!/\bliz\b/.test(n)||/\b(mi |al |para el |para mi |adelanto )?socio\b/.test(n)){r.tipo='socio';r.cat=CAT_SOC;r.desc=cap(o.replace(/\b(adelantos?|para|a|al|el|mi|socio|luis|trompiz)\b/ig,' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g,'').replace(/\s+/g,' '));return r;}
  if(/\bempresa\b/.test(n))r.tipo='empresa';
  else if(/\b(mio|mia|mios|personal|para mi)\b|\badelanto (mio|luis|a luis|de luis|para mi)\b|^(a |para )?luis adelanto\b/.test(n))r.tipo='socio';
  else if(/^(es |fue )?(mi )?sueldo( mio| luis| de \w+)?$/.test(n)){r.tipo='socio';r.cat='Sueldo Luis';}
  else if(/^(es |fue )?(mi )?ganancia( mia| luis| de \w+)?$/.test(n)){r.tipo='socio';r.cat='Ganancia Luis';}
  if(!r.tipo&&/\bpastelitos?\b/.test(n))r.motivo='pastelitos';
  else if(!r.tipo&&!r.adel&&/\b(hiram|liz)\b/.test(n))r.motivo='operadores';
  else if(!r.tipo&&/\b(desconte|descontado|descontada)\b/.test(n))r.motivo='descontado';
  if(r.motivo){r.desc=cap(o);return r;}
  if(!r.tipo||r.adel){var tk=nombresDe(o);var l=men.filter(function(m){return compartidos(o,m)>=2;});
    if(!l.length&&r.adel)l=men.filter(function(m){return nombresDe(m).some(function(x){return x.length>=4&&x!=='LUIS'&&tk.indexOf(x)>=0;});});
    if(l.length===1&&(r.adel||n.split(' ').length<=5)&&r.tipo!=='empresa'){r.men=l[0];r.tipo='mensajero';}else if(l.length>1&&r.adel)r.varios=l;}
  if(!r.tipo&&!r.varios&&r.adel)r.tipo='adelanto';// falta saber de quién: lo decide el destinatario
  var d=o.replace(/\b(de la )?empresa\b/ig,' ').replace(/\b(es |fue )?(m[ií][oa]s?|personal|para m[ií])\b/ig,' ').replace(/\badelantos?( a| de| para)?\b/ig,' ').replace(/\s*(de mi bolsillo|lo pagu[eé] yo|yo lo pagu[eé]|(falta )?pagar(le)? a luis)\s*/ig,' ').replace(/^(\W*\b(es|fue|era|un|una|de|del|la|el|por|para|a|no|si|sí)\b(?![áéíóú])\W*)+/i,'').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g,'').replace(/\s+/g,' ').replace(/^(ok|okey|dale|ya)\s+(?=\S)/i,'').replace(/^gastos?\s+(?=\S)/i,'');
  if(r.cat||r.men)d=r.cat?'':d.split(' ').filter(function(w){return !r.men||nombresDe(r.men).indexOf(NRM(w))<0;}).join(' ');if(r.tipo==='socio')d=d.replace(/^luis\b\s*/i,'');
  r.desc=cap1(d.trim());return r;}
function cap1(s){return cap(s);}
function lunesDe(f){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toLocaleDateString('en-CA');}
function masD(f,n){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA');}
// Se paga el jueves la semana anterior: un adelanto se descuenta en el próximo jueves que todavía no esté pagado.
function semanaAdelanto(fecha,men,semanas){var d=new Date(fecha+'T12:00:00');var j=masD(fecha,(4-d.getDay()+7)%7),s=masD(j,-10);
  for(var i=0;i<5;i++){var x=(semanas[s]||{}).datos||{};var f=(x.filas||{})[men]||{};if(!f.pagado&&!x.cerrada)return {s:s,manual:f.adelanto!=null?+f.adelanto:null};s=masD(s,7);}return {s:s,manual:null};}
function buscarIgual(cap,gastos){return gastos.find(function(g){if(cap.operacion&&g.n_documento&&g.n_documento===cap.operacion&&Math.round(g.monto)===cap.monto)return true;if(Math.round(g.monto)!==cap.monto)return false;
  // mismo monto a otra persona no es repetido (varios adelantos iguales el mismo día)
  // 29-12-2026: lo que se le manda a un mensajero nunca es el adelanto propio de Luis; y si él escribe «adelanto a X», solo puede repetirse con otro adelanto de X
  if(cap.men&&!g.mensajero&&(g.imputacion==='socio'||cap.dicho))return false;
  if(cap.operacion&&g.n_documento&&g.origen==='chat')return false;if(cap.men&&g.mensajero&&cap.men!==g.mensajero)return false;if(!!cap.men!==!!g.mensajero&&(cap.destino||cap.men)&&g.mensajero)return false;if(cap.destino&&g.proveedor&&g.origen==='chat'&&!g.mensajero&&compartidos(cap.destino,g.proveedor)<1)return false;
  if(g.sin_dia)return g.mes_cuenta===cap.fecha.slice(0,7);if(deFactura(g)&&cap.rut&&soloRut(cap.rut)===soloRut(g.rut_proveedor)&&cap.fecha>=g.fecha&&dias(g.fecha,cap.fecha)<=45)return true;return dias(g.fecha,cap.fecha)<=2;})||null;}
// Gastos ya anotados a los que puede corresponder una factura
function paraFactura(cap,gastos){return gastos.filter(function(g){return g.imputacion!=='socio'&&g.categoria!=='Adelanto a mensajero'&&!(g.tipo_doc==='factura'&&g.n_documento)&&Math.abs(g.monto-cap.monto)<=10&&(g.sin_dia?g.mes_cuenta===cap.fecha.slice(0,7):dias(g.fecha,cap.fecha)<=(g.monto%1000?30:5));}).sort(function(a,b){return dias(a.fecha,cap.fecha)-dias(b.fecha,cap.fecha);});}
// Devuelve el item del chat: qué se leyó, en qué estado queda y qué se propone.
function resolver(cap,int,ctx){var it={monto:cap.monto,fecha:cap.fecha||ctx.hoy,sinFecha:!cap.fecha,destino:cap.destino||'',rut:cap.rut||'',cuenta:cap.cuenta||'',banco:cap.banco||'',operacion:cap.operacion||'',clase:cap.clase||'texto',img:cap.img||null,
    desc:int.desc||cap.glosa||'',estado:'pregunta',aviso:'',sug:null,men:null,tipo:null,cat:null};
  if(!/[a-z]{3}/i.test(it.desc)||/^(adelanto|transferencia|pago|transf)\.?$/i.test(it.desc))it.desc=int.desc||'';
  if(cap.dv){it.div={moneda:cap.dv.moneda,orig:cap.dv.orig,tasa:cap.dv.tasa||null,via:cap.dv.via||null};
    if(!cap.monto||!cap.dv.via){it.div.pesos=cap.monto||null;it.monto=0;if(int.motivo){it.estado='neutro';it.motivo=int.motivo;it.desc=int.desc;return it;}var dm0=int.men||null;it.estado='divisa';it.men=dm0;it.plan=int.tipo?{tipo:int.tipo==='adelanto'?(dm0?'mensajero':'socio'):int.tipo,cat:int.cat||null,men:dm0}:null;return it;}}
  if(!cap.monto){it.estado='info';it.aviso='No pude leer el monto'+(cap.glosa?' ('+cap.glosa+')':'')+'. Escríbelo tú: monto y qué fue.';return it;}
  // 27-12-2026: una transferencia a la cuenta de Luis es plata que sale de la empresa, aunque el lector la vea como entrada; y si él dice qué es, manda él
  if(/^luis$/i.test(it.desc))it.desc='';
  if(cap.sentido==='entrada'&&!int.tipo&&!int.motivo&&!/DI LELLO/.test(NRM(cap.destino))){it.estado='info';it.entro=true;it.aviso='Esto es plata que entró. No es un gasto, no lo anoté.';return it;}
  if(cap.estado==='rechazada'){it.estado='info';it.aviso='El pago salió rechazado. No lo anoté.';return it;}
  if(cap.estado==='pendiente')it.aviso='Ojo: aparece como pendiente, todavía no sale la plata.';
  if(cap.seguro===false)it.aviso='Confirma el monto: no se ve con claridad.';
    it.personal=/DI LELLO/.test(NRM(cap.origen));
  var esLuis=/DI LELLO/.test(NRM(cap.destino));var m=int.men||(esLuis?null:mensajeroDe(cap,ctx));it.men=m;it.luis=esLuis;
  if(int.motivo){it.estado='neutro';it.motivo=int.motivo;it.desc=int.desc;return it;}
  var fc=cap.clase==='factura'&&cap.factura;
  if(fc){it.fac=fc;it.operacion=fc.folio||'';it.personal=false;var ajena=fc.receptor&&soloRut(fc.receptor)!==RUT_EMP;fc.vale=!ajena&&fc.iva>0;
    var ya=fc.folio&&ctx.gastos.find(function(g){return g.tipo_doc==='factura'&&g.n_documento===fc.folio&&(!cap.rut||!g.rut_proveedor||soloRut(g.rut_proveedor)===soloRut(cap.rut));});
    if(ya){it.estado='info';it.bien=true;it.aviso='Esta factura ya la tienes en «'+(ya.descripcion||'')+'».';return it;}
    if(ajena)it.aviso='No está a nombre de TransPgso. No sirve para el IVA de la empresa.';else if(!fc.receptor)it.aviso='No se ve a quién está hecha. Revisa que diga TransPgso.';else if(!fc.ok)it.aviso='Revisa el IVA: los montos de la factura no me suman.';
    var cs=paraFactura({monto:cap.monto,fecha:it.fecha},ctx.gastos);
    if(cs.length&&!m){it.estado='factura';it.cands=cs.slice(0,4).map(function(g){return g.id;});var mismo=cs.filter(function(g){return !g.sin_dia&&g.fecha===it.fecha;});if(cs.length===1||mismo.length===1)it.igual=(mismo[0]||cs[0]).id;it.auto=!!it.igual&&cap.seguro!==false&&fc.ok&&!!fc.receptor&&!ajena;return it;}
    var ct=categoria(it.desc+' '+it.destino);if(!it.aviso&&/copec|arcoprime/i.test(it.destino))it.aviso=dias(it.fecha,ctx.hoy)<=1?'Esa carga todavía no llega desde tu correo. Puedes anotarla: no se va a duplicar.':'No calza con ninguna carga anotada. Si junta varias cargas, no la anotes: se sumarían dos veces.';else if(!it.aviso&&/arriendo/i.test(it.desc))it.aviso='El arriendo va en Gastos fijos del Cierre. Si ya está ahí, no lo anotes aquí.';
    if(!int.tipo&&!m){it.sug='empresa';it.cat=ct;return it;}}
  var ig=buscarIgual({monto:cap.monto,fecha:it.fecha,operacion:cap.operacion,destino:cap.destino,men:m,dicho:int.tipo==='mensajero'||int.tipo==='adelanto'&&!!m,rut:cap.rut},ctx.gastos);if(ig){it.estado='repetido';it.igual=ig.id;return it;}
  if(m&&int.tipo!=='empresa'&&int.tipo!=='socio'){var pg=ctx.pagos.some(function(p){return p.men&&nomArch(p.men)===m&&Math.round(p.m)===cap.monto&&dias(p.f,it.fecha)<=7;});if(pg&&!int.adel){it.estado='pago';return it;}}
  var firme=cap.seguro!==false&&cap.estado!=='pendiente';
  if(int.varios){it.opciones=int.varios;return it;}
  if(int.tipo==='mensajero'||(int.tipo==='adelanto'&&m)){it.men=m;it.sug='mensajero';it.auto=firme&&!!m;return it;}
  if(int.tipo==='adelanto'){it.sug='socio';it.auto=firme;return it;}
  if(int.tipo){it.sug=int.tipo;it.cat=int.cat;it.auto=firme;return it;}
  if(m){var cd=int.desc?categoria(int.desc):'Otro';if(cd!=='Otro'){it.sug='empresa';it.cat=cd;}else it.sug='mensajero';return it;}
  var ps=patronesCap(cap),reg=null;ps.some(function(q){reg=(ctx.reglas||[]).find(function(x){return x.patron===q&&(x.decision==='empresa'||x.decision==='socio');})||null;return !!reg;});
  if(reg){it.sug=reg.decision;it.cat=reg.categoria;it.recuerdo=true;return it;}
  return it;}
window.__gastosMotor={divisa:divisa,numF:numF,paraFactura:paraFactura,rubroDe:rubroDe,titulares:titulares,interpretar:interpretar,resolver:resolver,semanaAdelanto:semanaAdelanto,leerLinea:leerLinea,leerNotas:leerNotas,marcarRepetidas:marcarRepetidas,cargosUtiles:cargosUtiles,casar:casar,agrupar:agrupar,categoria:categoria,esPregunta:esPregunta,patronDe:patronDe,bonito:bonito,COBROS:COBROS,varias:function(o){VARIAS=o;}};
// ───────── pantalla ─────────
var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useMemo=React.useMemo,useRef=React.useRef;
var TXT='#2b2e20',SUAVE='#74776a',VERDE='#2e7d4f',ROJO='#b03030',AMB='#96650f';
var css='.mg{color:'+TXT+';font-family:"DM Sans",system-ui,-apple-system,"Segoe UI",sans-serif;max-width:1180px;margin:0 auto}.mg *{box-sizing:border-box}'
 +'.mg-card{background:#fffdf9;border:1px solid rgba(43,46,32,.07);border-radius:20px;box-shadow:0 1px 2px rgba(43,46,32,.04),0 14px 30px -24px rgba(43,46,32,.35);padding:18px 20px;margin-bottom:16px;min-width:0}'
 +'.mg-t{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:12px}.mg-t b{font-size:17px;font-weight:800;letter-spacing:-.2px}.mg-t span{font-size:12.5px;color:'+SUAVE+'}'
 +'.mg-b{border:1px solid rgba(43,46,32,.14);background:#fff;color:'+TXT+';border-radius:12px;padding:9px 14px;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit;min-height:40px;white-space:nowrap}.mg-b:hover{background:#f6f3ea}.mg-b:disabled{opacity:.45;cursor:default}.mg-b:focus-visible,.mg-in:focus-visible{outline:3px solid rgba(200,168,75,.55);outline-offset:1px}'
 +'.mg-b.osc{background:linear-gradient(180deg,#3d4230,#262a1c);border-color:#1c1f15;color:#fff;box-shadow:0 3px 0 #14160e}.mg-b.osc:hover{background:#3d4230}.mg-b.oro{background:linear-gradient(180deg,#f7dd8c,#d9b553 55%,#bd9634);border-color:#c8a84b;color:#1a1d13;box-shadow:0 3px 0 #8a6b20}.mg-b.oro:hover{background:#e8c766}.mg-b.suave{opacity:.55;box-shadow:none}'
 +'.mg-b.mini{min-height:36px;padding:6px 11px;font-size:12.5px;border-radius:10px;box-shadow:none}'
 +'.mg-in{border:1px solid rgba(43,46,32,.18);background:#fff;border-radius:12px;padding:10px 12px;font-family:inherit;font-size:16px;color:'+TXT+';width:100%;min-width:0;outline:none}.mg-in:focus{border-color:#c8a84b;box-shadow:0 0 0 3px rgba(200,168,75,.18)}'
 +'.mg-anota{background:linear-gradient(150deg,#3a3f2c,#1d2016);border:1px solid rgba(200,168,75,.45);color:#f3ecd6}.mg-anota .mg-in{font-size:20px;font-weight:700;padding:15px 16px;border:none}.mg-anota .mg-b{min-height:50px;font-size:15px}'
 +'.mg-dos{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}.mg-link{background:none;border:none;color:inherit;font:inherit;font-size:13px;font-weight:700;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:8px 0}'
 +'.mg-res{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}.mg-n{font-size:34px;font-weight:800;letter-spacing:-1px;line-height:1.1;font-variant-numeric:tabular-nums}'
 +'.mg-lin{display:flex;justify-content:space-between;gap:12px;font-size:13.5px;padding:5px 0}.mg-lin b{font-variant-numeric:tabular-nums;white-space:nowrap}'
 +'.mg-f{display:grid;grid-template-columns:52px 1fr auto;gap:10px;align-items:center;padding:11px 0;border-bottom:1px solid rgba(43,46,32,.07);width:100%;background:none;border-left:0;border-right:0;border-top:0;text-align:left;font-family:inherit;color:inherit;cursor:pointer}.mg-f:hover{background:#faf6ea}.mg-f:last-child{border-bottom:none}'
 +'.mg-f .d{font-size:12.5px;color:'+SUAVE+';font-weight:700}.mg-f .m{font-weight:800;font-size:15px;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:right}.mg-sub{font-size:12px;color:'+SUAVE+';line-height:1.4}'
 +'.mg-tag{display:inline-block;font-size:11.5px;font-weight:800;border-radius:999px;padding:2px 9px;margin-right:6px}.mg-tag.e{background:#e9ebe0;color:#3c4129}.mg-tag.s{background:#f8e9bf;color:#6d4f0c}'
 +'.mg-g{display:grid;grid-template-columns:1fr auto;gap:8px 14px;align-items:center;padding:12px 0;border-bottom:1px solid rgba(43,46,32,.07)}.mg-g:last-child{border-bottom:none}.mg-acc{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}'
 +'.mg-cin{margin:-18px -20px 14px;padding:13px 20px;border-radius:19px 19px 0 0}.mg-cin b{display:block;font-size:19px;font-weight:800;letter-spacing:-.3px}.mg-cin span{font-size:12.5px;line-height:1.35;display:block;margin-top:1px}.mg-cin.oro{background:linear-gradient(150deg,#f3d98d,#d9b553);color:#2b2208}.mg-cin.osc{background:linear-gradient(150deg,#3d4230,#23271a);color:#f3ecd6}.mg-h2{font-size:15px;font-weight:800;margin:16px 0 8px;padding-top:14px;border-top:1px solid rgba(43,46,32,.1)}@media(max-width:760px){.mg-cin{margin:-16px -15px 13px;padding:12px 15px;border-radius:17px 17px 0 0}}'
 +'.mg-sec{display:grid;grid-template-columns:1fr 1fr;gap:6px;background:#e9e2cd;border-radius:16px;padding:5px;margin-bottom:14px}.mg-sec button{border:none;background:none;border-radius:12px;min-height:48px;font:inherit;font-size:15.5px;font-weight:800;color:#5d5a48;cursor:pointer}.mg-sec button.on{background:linear-gradient(180deg,#3d4230,#262a1c);color:#f6e7b8;box-shadow:0 3px 8px rgba(43,46,32,.3)}.mg-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px}.mg-tiles button{text-align:left;background:#fffdf9;border:1px solid rgba(43,46,32,.12);border-radius:16px;padding:12px 14px;font:inherit;color:inherit;cursor:pointer;min-width:0}.mg-tiles b{display:block;font-size:clamp(16px,4.5vw,23px);font-weight:800;letter-spacing:-.5px;font-variant-numeric:tabular-nums;margin:2px 0}.mg-tiles i{font-style:normal;display:block;font-size:13px;font-weight:800}.mg-tiles span{display:block;font-size:12px;color:'+SUAVE+'}@media(max-width:760px){.mg-tiles{grid-template-columns:1fr 1fr}.mg-tiles button:first-child{grid-column:1/-1}.mg-tiles button:first-child b{font-size:26px}}.mg-kv{display:flex;justify-content:space-between;gap:12px;padding:9px 0;font-size:14.5px;border-bottom:1px solid rgba(43,46,32,.07)}.mg-kv b{font-variant-numeric:tabular-nums;white-space:nowrap}.mg-kv.t{border-bottom:none;font-weight:800;font-size:15.5px}.mg-pil{display:inline-block;border-radius:999px;padding:4px 11px;font-size:12.5px;font-weight:800}.mg-caja{padding:13px 15px;border-radius:14px;background:#f6f1e2;font-size:14px;line-height:1.5;margin:12px 0}.mg-par{display:grid;grid-template-columns:1fr 1fr;gap:12px}.mg-par>div{border:1px solid rgba(43,46,32,.1);border-radius:16px;padding:14px;min-width:0}.mg-par .mg-n{font-size:clamp(20px,5.6vw,30px)}'
 +'.mg-seg{display:inline-flex;background:#f1eddf;border-radius:12px;padding:3px;gap:2px}.mg-seg button{border:none;background:none;border-radius:9px;padding:7px 13px;min-height:36px;font:inherit;font-size:13px;font-weight:700;color:'+SUAVE+';cursor:pointer}.mg-seg button.on{background:#fff;color:'+TXT+';box-shadow:0 1px 3px rgba(43,46,32,.18)}'
 +'.mg-tab{width:100%;border-collapse:collapse;font-size:13.5px}.mg-tab th{font-size:12px;font-weight:700;color:#f6e7b8;text-align:right;padding:8px 10px;border-bottom:1px solid rgba(43,46,32,.1);white-space:nowrap}.mg-tab td{padding:10px;border-bottom:1px solid rgba(43,46,32,.06);text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.mg-tab th:first-child,.mg-tab td:first-child{text-align:left}.mg-tab tr.on td{background:#fbf3dc;font-weight:800}'
 +'.mg-ov{position:fixed;inset:0;z-index:9999;background:rgba(20,22,14,.6);display:flex;align-items:flex-start;justify-content:center;padding:22px 14px;overflow-y:auto}.mg-mod{background:#fffdf9;border-radius:20px;padding:20px;width:100%;max-width:520px;box-shadow:0 30px 70px rgba(0,0,0,.4)}.mg-c{display:block;font-size:12.5px;font-weight:700;color:'+SUAVE+';margin-bottom:12px}.mg-c .mg-in{margin-top:5px;color:'+TXT+';font-weight:600}'
 +'.mg-des{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9998;background:#23271a;color:#fff;border-radius:14px;padding:8px 8px 8px 16px;display:flex;gap:12px;align-items:center;font-size:13.5px;font-weight:700;box-shadow:0 14px 34px rgba(0,0,0,.35);max-width:calc(100vw - 24px)}'
 +'@media(max-width:760px){.mg-tab th,.mg-tab td{padding:9px 7px}.mg-card{padding:16px 15px;border-radius:18px}.mg-res{grid-template-columns:1fr;gap:0}.mg-g{grid-template-columns:1fr}.mg-acc{justify-content:flex-start}.mg-acc .mg-b{flex:1 1 auto;padding:6px 8px}.mg-f{grid-template-columns:44px 1fr auto;gap:8px}}';
function todo(q){var out=[];function pag(i){return q().range(i,i+999).then(function(r){if(r.error)throw r.error;out=out.concat(r.data||[]);return (r.data||[]).length===1000?pag(i+1000):out;});}return pag(0);}
function esCobro(g){return COBROS.indexOf(g.categoria)>=0;}
var NOM={'Retiro del socio':'Adelanto','Sueldo Luis':'Sueldo','Ganancia Luis':'Ganancia','Otro cobro Luis':'Otro cobro','Insumos y materiales':'Materiales para paquetes','Local y bodega':'Arreglos y seguridad del local','Arreglos y seguridad':'Arreglos y seguridad del local','Muebles y equipos':'Muebles y equipos del local','Aseo':'Aseo del local','Alimentación':'Comida del equipo','Remuneraciones y previsión':'Viajes, bonos y ayudas al equipo','Software y suscripciones':'Sistema y aplicaciones','Mantención de vehículos':'Vehículos y bicicargo','Peajes y TAG':'Peajes, TAG y estacionamiento','Honorarios y asesorías':'Asesorías y trámites','Otro':'Sin clasificar'};
function nomCat(c){return NOM[c]||c;}
function suma(a){return a.reduce(function(s,g){return s+(+g.monto||0);},0);}
var OTRAS_CTAS=/^(MERPAGO|MP|MERCADOPAGO)\b/;// comercios de Mercado Pago mezclan compras personales y de la empresa: no se recuerdan
function utilFotos(){if(window.__gastosUtil)return Promise.resolve(window.__gastosUtil);return window.loadScriptOnce('gastos-empresa','modules/gastos-empresa.js').then(function(){return window.__gastosUtil;});}
function justif(g){return g.imputacion==='socio'?'Gasto: Retiro del socio':'Gasto: '+g.categoria+(g.descripcion?' · '+g.descripcion:'');}

// ───────── chat (26-12-2026): pantallazos, boletas y texto; lee, reconoce de quién es y anota ─────────
var LEER_URL=(A.SUPA_URL||'https://tiambblslqdloeqdbhrs.supabase.co')+'/functions/v1/leer-gasto';
var CHARLA_URL=(A.SUPA_URL||'https://tiambblslqdloeqdbhrs.supabase.co')+'/functions/v1/gastos-charla';
// 29-12-2026: una pregunta o una duda nunca es el nombre de un gasto (antes «Ah? No entiendo» quedaba de título)
function esPregunta(t){var n=nrm(t);return /[?¿]/.test(t||'')||/^(que|cual|como|cuando|cuanto|donde|por ?que|quien|ah|eh|hola|gracias|ok|okey|dale|perfecto|no se)\b/.test(n)||/\b(no (te |lo )?entien\w+|no entendi|explica\w*|cuanto|resumen|como voy|esta mal|esta bien|lo dejaste|quedo)\b/.test(n);}
var cssChat='.mc{display:flex;flex-direction:column;padding:0;overflow:hidden;border:1px solid rgba(200,168,75,.45)}.mc-h{background:linear-gradient(150deg,#3a3f2c,#1d2016);color:#f3ecd6;padding:13px 18px;display:flex;justify-content:space-between;align-items:center;gap:10px}.mc-h b{font-size:16px}'
 +'.mc-m{background:#f3eede;padding:14px 12px;overflow-y:auto;height:min(58vh,560px);overscroll-behavior:contain;display:flex;flex-direction:column;gap:10px}.mc-b{max-width:min(88%,460px);border-radius:16px;padding:10px 13px;font-size:14.5px;line-height:1.42;overflow-wrap:anywhere}.mc-b.yo{align-self:flex-end;background:#f4e2ac;border-bottom-right-radius:5px}.mc-b.el{align-self:flex-start;background:#fffdf9;border-bottom-left-radius:5px;box-shadow:0 1px 2px rgba(43,46,32,.1)}.mc-b.it{width:min(96%,480px);max-width:none}'
 +'.mc-imgs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px}.mc-img{border:none;padding:0;background:#ddd6c0;border-radius:11px;overflow:hidden;cursor:pointer;width:112px;height:148px}.mc-img img{width:100%;height:100%;object-fit:cover;object-position:top;display:block}'
 +'.mc-it+.mc-it{border-top:1px solid rgba(43,46,32,.1);margin-top:11px;padding-top:11px}.mc-mt{font-size:21px;font-weight:800;letter-spacing:-.4px;font-variant-numeric:tabular-nums}.mc-ac{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}.mc-ac .mg-b{flex:1 1 auto}.mc-ok{color:#2e7d4f;font-weight:800;font-size:13.5px}.mc-av{color:#96650f;font-weight:700;font-size:13px}'
 +'.mc-p{display:flex;gap:8px;align-items:flex-end;padding:10px 12px;background:#fffdf9;border-top:1px solid rgba(43,46,32,.1)}.mc-p textarea{resize:none;max-height:130px;min-height:46px;line-height:1.35}.mc-ic{width:46px;height:46px;flex:0 0 46px;border-radius:13px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;border:1px solid rgba(43,46,32,.16);background:#fff;color:#2b2e20;padding:0}.mc-ic.env{background:linear-gradient(180deg,#f7dd8c,#d9b553 55%,#bd9634);border-color:#c8a84b}.mc-ic:disabled{opacity:.45}.mc-pre{display:flex;gap:8px;padding:10px 12px 0;background:#fffdf9;overflow-x:auto}.mc-pre div{position:relative;flex:0 0 auto}.mc-pre img{width:58px;height:74px;object-fit:cover;object-position:top;border-radius:9px;display:block}.mc-pre button{position:absolute;top:-6px;right:-6px;width:26px;height:26px;border-radius:13px;border:2px solid #fff;background:#23271a;color:#fff;font-weight:800;font-size:13px;line-height:1;cursor:pointer;padding:0}'
 +'.mg-top{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:16px;align-items:start}.mg-top .mg-res{grid-template-columns:1fr;gap:0}@media(max-width:980px){.mg-top{grid-template-columns:1fr;gap:0}}@media(min-width:981px){.mg-top .mc-m{height:min(66vh,640px)}}';
function ico(d){return h('svg',{width:21,height:21,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},d.map(function(x,i){return h('path',{key:i,d:x});}));}
function esPdf(x){return /^data:application\/pdf/.test(x||'')||/\.pdf(\?|$)/i.test(x||'');}
function prepararImagen(file){return new Promise(function(res,rej){if(file.type==='application/pdf'||/\.pdf$/i.test(file.name||'')){if(file.size>4000000){rej(new Error('El PDF pesa mucho (máximo 4 MB). Mándalo como pantallazo.'));return;}var fr=new FileReader();fr.onload=function(){res(String(fr.result).replace(/^data:[^;,]*/,'data:application/pdf'));};fr.onerror=function(){rej(new Error('No se pudo abrir el PDF'));};fr.readAsDataURL(file);return;}
  if(!/^image\//.test(file.type)&&!/\.(heic|jpe?g|png|webp)$/i.test(file.name||'')){rej(new Error('Manda una foto, un pantallazo o un PDF. No puedo abrir '+(file.name||'ese archivo')));return;}
  var u=URL.createObjectURL(file),im=new Image();im.onload=function(){var M=2200,s=Math.min(1,M/Math.max(im.width,im.height));var c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
    var q=0.86,d=c.toDataURL('image/jpeg',q);while(d.length>2400000&&q>0.4){q-=0.12;d=c.toDataURL('image/jpeg',q);}res(d);};im.onerror=function(){URL.revokeObjectURL(u);rej(new Error('No se pudo abrir la imagen'));};im.src=u;});}
function aBlob(d){var b=atob(d.split(',')[1]),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new Blob([a],{type:esPdf(d)?'application/pdf':'image/jpeg'});}
function HojaPdf(p){return h('span',{style:Object.assign({display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:4,width:'100%',height:'100%',background:'#fffdf9',color:'#96650f',fontWeight:800,fontSize:13,fontFamily:'inherit'},p.style||{})},ico(['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z','M14 3v5h5']),'PDF');}
var urlC={};
function ImgChat(p){var _s=useState(p.src||(urlC[p.path]||null)),src=_s[0],setS=_s[1];useEffect(function(){var v=true;if(!src&&p.path)db.storage.from('gastos-empresa').createSignedUrl(p.path,3600).then(function(r){if(v&&r.data){urlC[p.path]=r.data.signedUrl;setS(r.data.signedUrl);}});return function(){v=false;};},[p.path]);
  if(esPdf(p.path))return h('button',{type:'button',className:'mc-img','aria-label':'Abrir PDF',onClick:function(){p.onPdf(p.path);}},h(HojaPdf));
  return h('button',{type:'button',className:'mc-img','aria-label':'Ver imagen',onClick:function(){p.onVer(src);}},src?h('img',{src:src,alt:''}):null);}
function nomM(n){return String(n||'').toLowerCase().replace(/(^|\s)(\S)/g,function(_,a,b){return a+b.toUpperCase();});}

// Pide cuánto costó en pesos un envío en dólares: se escribe el total o el cambio, y el otro se calcula
function CambioPesos(p){var d=p.it.div;var _a=useState(d.pesos?String(d.pesos):''),pes=_a[0],setPes=_a[1];var _b=useState(''),cam=_b[0],setCam=_b[1];var _c=useState(d.via||''),via=_c[0],setVia=_c[1];
  var tot=pes?+pes:Math.round(numF(cam)*d.orig),raro=tot&&(tot/d.orig<300||tot/d.orig>3000);var et={display:'block',fontSize:12.5,fontWeight:700,color:SUAVE};
  return h('div',{style:{marginTop:8}},h('div',{style:{fontWeight:700,fontSize:13.5,marginBottom:8}},'¿Cuánto te costó en pesos?'),
    h('div',{style:{display:'grid',gridTemplateColumns:'minmax(0,1.2fr) minmax(0,1fr)',gap:8}},h('label',{style:et},'Total en pesos',h('input',{className:'mg-in',style:{marginTop:4},inputMode:'numeric',placeholder:p.ultimo?$$(p.ultimo*d.orig):'',value:pes?(+pes).toLocaleString('es-CL'):cam&&tot?tot.toLocaleString('es-CL'):'',onChange:function(e){setPes(e.target.value.replace(/[^\d]/g,''));setCam('');}})),
      h('label',{style:et},'O el cambio',h('input',{className:'mg-in',style:{marginTop:4},inputMode:'decimal',placeholder:p.ultimo?cambioTxt(p.ultimo):'por dólar',value:cam||(pes?(tot/d.orig).toLocaleString('es-CL',{maximumFractionDigits:2}):''),onChange:function(e){setCam(e.target.value.replace(/[^\d.,]/g,''));setPes('');}}))),
    h('label',{style:Object.assign({},et,{marginTop:8})},'Por dónde lo enviaste',h('select',{className:'mg-in',style:{marginTop:4},value:via,onChange:function(e){setVia(e.target.value);}},h('option',{value:''},'Elige'),VIAS.filter(function(v){return ['debito','credito'].indexOf(v[0])<0;}).map(function(v){return h('option',{key:v[0],value:v[0]},v[1]);}))),
    raro?h('div',{className:'mc-av',style:{marginTop:6}},'Revisa el cambio: quedaría a '+cambioTxt(tot/d.orig)+' por '+d.moneda+'.'):null,
    h('div',{className:'mc-ac'},h('button',{type:'button',className:'mg-b mini oro',disabled:p.busy||!tot||raro||!via,onClick:function(){p.onOk(tot,via);}},tot&&!raro?'Anotar '+$$(tot):'Anotar'),h('button',{type:'button',className:'mg-b mini',disabled:p.busy,onClick:p.onNo},'No anotar')));}
function ChatGastos(p){
  var ctx=p.ctx,L=ctx.gastos,toast=p.toast;
  var _m=useState(null),ms=_m[0],setMs=_m[1];var _t=useState(''),t=_t[0],setT=_t[1];var _f=useState([]),fs=_f[0],setFs=_f[1];var _b=useState(''),busy=_b[0],setBusy=_b[1];var _v=useState(null),ver=_v[0],setVer=_v[1];
  var caja=useRef(null),ta=useRef(null),msR=useRef([]);msR.current=ms||[];
  useEffect(function(){var v=true;db.from('gastos_chat').select('*').order('id',{ascending:false}).limit(60).then(function(r){if(!v)return;if(r.error)toast('No se cargó la conversación: '+r.error.message);setMs((r.data||[]).reverse());});return function(){v=false;};},[]);
  useEffect(function(){var c=caja.current;if(c)c.scrollTop=c.scrollHeight;},[ms&&ms.length,busy]);
  async function decir(lado,texto,items,imgs,local){var r=await db.from('gastos_chat').insert({lado:lado,texto:texto||null,items:items||[],imagenes:imgs||[]}).select('*').single();if(r.error)throw r.error;var m=local?Object.assign({},r.data,{_loc:local}):r.data;msR.current=msR.current.concat([m]);setMs(msR.current);return m;}
  async function ponerItem(mid,i,c){var m=msR.current.find(function(x){return x.id===mid;});if(!m)return;var its=m.items.slice();its[i]=Object.assign({},its[i],c);msR.current=msR.current.map(function(x){return x.id===mid?Object.assign({},x,{items:its}):x;});setMs(msR.current);var r=await db.from('gastos_chat').update({items:its}).eq('id',mid);if(r.error)throw r.error;}

  // Anota el item. d: {tipo:'empresa'|'socio'|'mensajero', cat, men}
  async function anotar(mid,i,d){var it=msR.current.find(function(x){return x.id===mid;}).items[i];if(it.estado==='anotado')return;var act=it.fecha.slice(0,7);
    if(it.personal&&d.tipo==='socio'&&!d.forzar){await ponerItem(mid,i,{estado:'personal',sug:null,tipo:d.tipo,cat:d.cat||null});return;}
    var men=d.tipo==='mensajero',cobro=d.cat&&COBROS.indexOf(d.cat)>=0,otroS=d.tipo==='socio'&&d.cat===CAT_SOC;
    var f={fecha:it.fecha,mes_cuenta:act,sin_dia:false,monto:it.monto,imputacion:d.tipo==='socio'?'socio':'empresa',categoria:men?CAT_MEN:d.tipo==='socio'?(cobro||otroS?d.cat:CAT_ADEL_LUIS):(CATS.indexOf(d.cat)>=0?d.cat:categoria(it.desc+' '+it.destino)),
      descripcion:it.desc||(men?'Adelanto a '+nomM(d.men):cobro?nomCat(d.cat):otroS?'Adelanto a Luis Trompiz':it.destino?cap1(it.destino.toLowerCase()).replace(/(\s)(\S)/g,function(_,a,b){return a+b.toUpperCase();}):d.tipo==='socio'?'Adelanto':'Gasto'),
      proveedor:men?d.men:(d.tipo==='empresa'?it.destino||null:null),mensajero:men?d.men:null,medio:it.div?(it.div.via||'transferencia'):it.clase==='transferencia'||it.clase==='texto'?'transferencia':'debito',moneda:it.div?it.div.moneda:null,monto_original:it.div?it.div.orig:null,tasa:it.div?+(it.monto/it.div.orig).toFixed(4):null,tipo_doc:it.fac&&it.fac.vale&&d.tipo==='empresa'?'factura':it.clase==='boleta'?'boleta':it.img?'comprobante':'sin_documento',iva:it.fac&&it.fac.vale&&d.tipo==='empresa'?it.fac.iva:null,rut_proveedor:it.fac&&it.rut?it.rut:null,n_documento:it.operacion||null,comprobantes:it.img?[it.img]:[],por_reembolsar:d.tipo!=='socio'&&!!(it.reemb||it.personal),origen:it.correo?'correo':'chat'};
    var sem=null;if(men){sem=semanaAdelanto(it.fecha<ctx.hoy?it.fecha:ctx.hoy,d.men,ctx.semanas);f.semana_pago=sem.s;}
    var r=await db.from('gastos_empresa').insert(f).select('id').single();if(r.error)throw r.error;
    if(it.correo){var ec=await db.from('gastos_correo').update({gasto_id:r.data.id,estado:'anotado'}).eq('ref',it.correo);if(ec.error)throw ec.error;}
    await ponerItem(mid,i,{estado:'anotado',gasto:r.data.id,tipo:d.tipo,cat:f.categoria,men:d.men||null,semana:sem?sem.s:null,manual:sem?sem.manual:null,reemb:f.por_reembolsar});
    // memoria: por RUT o nombre del destinatario
    if(it.destino&&!it.luis&&(men||!it.men)){/* si la cuenta es de un mensajero, un gasto de la empresa pagado ahí no cambia de quién es la cuenta */var ps=patronesCap(it);var dec=men?'mensajero':d.tipo;await db.from('gastos_reglas').upsert(ps.map(function(q){return {patron:q,decision:dec,categoria:men?null:f.categoria,mensajero:men?d.men:null,updated_at:new Date().toISOString()};}));}}
  // Factura de un gasto que ya estaba: se le agrega folio, IVA y archivo, sin crear otro gasto
  async function adjuntar(mid,i,gid){var it=msR.current.find(function(x){return x.id===mid;}).items[i];var q=await db.from('gastos_empresa').select('*').eq('id',gid).single();if(q.error)throw q.error;var g=q.data,fc=it.fac,vale=fc.vale;
    var f={comprobantes:(g.comprobantes||[]).concat(it.img?[it.img]:[]),updated_at:new Date().toISOString()};if(vale){f.tipo_doc='factura';f.iva=fc.iva;f.n_documento=fc.folio||null;f.rut_proveedor=it.rut||null;}
    var r=await db.from('gastos_empresa').update(f).eq('id',gid);if(r.error)throw r.error;
    await ponerItem(mid,i,{estado:'adjunta',igual:gid,antes:{tipo_doc:g.tipo_doc,iva:g.iva==null?null:g.iva,n_documento:g.n_documento||null,rut_proveedor:g.rut_proveedor||null}});}
  async function soltarFactura(mid,i){var it=msR.current.find(function(x){return x.id===mid;}).items[i];var q=await db.from('gastos_empresa').select('comprobantes').eq('id',it.igual).single();if(!q.error){var r=await db.from('gastos_empresa').update(Object.assign({comprobantes:(q.data.comprobantes||[]).filter(function(x){return x!==it.img;}),updated_at:new Date().toISOString()},it.antes)).eq('id',it.igual);if(r.error)throw r.error;}
    await ponerItem(mid,i,{estado:'factura',antes:null});}
  async function hacer(mid,i,fn){if(busy)return;setBusy('Guardando…');try{await fn();await p.recargar();}catch(e){toast('No se pudo guardar: '+(e.message||e));}setBusy('');}
  async function quitar(mid,i,estado){var it=msR.current.find(function(x){return x.id===mid;}).items[i];if(it.gasto){var g=L.find(function(x){return x.id===it.gasto;});var r=await db.from('gastos_empresa').delete().eq('id',it.gasto);if(r.error)throw r.error;if(g&&g.movimiento_id)await p.soltarMov(g.movimiento_id);}
    await ponerItem(mid,i,{estado:estado||'pregunta',gasto:null,tipo:null,semana:null});}

  function resumen(){var r=p.resumen;return cap(nomMes(p.mes))+': '+(r.sueldo?(r.queda<0?'tomaste '+$$(-r.queda)+' más que tu sueldo':'te quedan '+$$(r.queda)+' de tu sueldo de '+$$(r.sueldo))+'. ':'')+'Adelantos tuyos: '+$$(r.adel)+'. Gastos de la empresa: '+$$(r.emp)+'.'+(r.debe?' La empresa te debe '+$$(r.debe)+'.':'');}
  async function procesar(caps,int,local){var its=caps.map(function(c){return resolver(c,int,ctx);});its.forEach(function(x){if(int.reemb)x.reemb=true;});
    var vistos={};its.forEach(function(x){if(x.estado!=='pregunta'||!x.operacion)return;var k=x.operacion+'|'+x.monto;if(vistos[k]){x.estado='info';x.aviso='Es el mismo comprobante repetido.';}vistos[k]=1;});
    var m=await decir('sistema',null,its);for(var i=0;i<its.length;i++)if(its[i].auto&&its[i].estado==='factura'){if(!its.some(function(x,k){return k<i&&x.estado==='factura'&&x.igual===its[i].igual;}))await adjuntar(m.id,i,its[i].igual);}else if(its[i].auto&&its[i].estado==='pregunta')await anotar(m.id,i,{tipo:its[i].sug,cat:its[i].cat,men:its[i].men});}
  async function enviar(){var tx=t.trim(),im=fs;if((!tx&&!im.length)||busy||!ms)return;setT('');setFs([]);if(ta.current)ta.current.style.height='';
    var enviado=false;
    try{setBusy(im.length?(im.length===1?(esPdf(im[0])?'Leyendo el PDF…':'Leyendo la imagen…'):'Leyendo '+im.length+' archivos…'):'…');var int=interpretar(tx,ctx.men);
      if(im.length){var paths=await Promise.all(im.map(async function(d){var q='luis/'+ctx.hoy.slice(0,7)+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,9)+(esPdf(d)?'.pdf':'.jpg');var r=await db.storage.from('gastos-empresa').upload(q,aBlob(d),{contentType:esPdf(d)?'application/pdf':'image/jpeg',upsert:false});if(r.error)throw r.error;return q;}));
        await decir('luis',tx,[],paths,im);enviado=true;
        var ac=new AbortController(),to=setTimeout(function(){ac.abort();},75000),r,j;try{r=await fetch(LEER_URL,{method:'POST',headers:await A.headersIA(),body:JSON.stringify({imagenes:im}),signal:ac.signal});j=await r.json();}catch(e){throw new Error(ac.signal.aborted?'La lectura demoró demasiado':'No hay conexión con el lector');}finally{clearTimeout(to);}
        if(!r.ok)throw new Error(j.error||'No pude leer la imagen');
        var mv=j.movimientos||[],nt=j.notas||[];mv.forEach(function(x){x.img=paths[x.imagen-1]||null;});
        var dvT=null;mv.forEach(function(x){if(x.monto)return;var b=divisa(x.glosa);if(!b)return;if(!/binance/i.test([x.banco,x.origen,x.glosa].join(' '))&&!/^USD[TC]/.test(b.moneda))b.via=b.via||null;var q=mv.length===1?divisa(tx,b):null;x.dv=q||b;x.monto=x.dv.clp||0;x.seguro=true;x.glosa='';x.clase='transferencia';if(q)dvT=q;});
        if(!mv.length&&!nt.length&&divisa(tx)){dvT=divisa(tx);mv=[{clase:'transferencia',sentido:'salida',estado:'realizada',monto:dvT.clp,dv:dvT,fecha:'',destino:'',rut:'',origen:'',glosa:'',operacion:'',seguro:true,img:paths[0]}];}
        if(dvT){await procesar(mv,interpretar(dvT.resto,ctx.men));mv=[];nt=[];}
        else if(!mv.length&&!nt.length)await decir('sistema','No veo un pago en '+(im.length>1?'esas imágenes':'esa imagen')+'. Si es un gasto, escríbeme el monto y qué fue.');
        if(mv.length){if(mv.length>1&&int.desc)int=Object.assign({},int,{desc:''});var esc=leerLinea(tx);if(esc&&mv.length===1&&mv[0].monto&&esc.monto!==mv[0].monto&&/\d{4}|\d[.,]\d{3}|mil|luca/.test(tx)){mv[0].seguro=false;}else if(esc&&mv.length===1)int=interpretar(tx.replace(/^\s*\$?[\d.,]+\s*(mil|k|lucas?)?\s*/i,''),ctx.men);await procesar(mv,int);}
        if(nt.length){await decir('sistema','Es una nota con '+nt.length+' líneas. La dejé abierta aquí abajo para que la revises antes de guardar.');p.onNotas(nt.join('\n'));}
      }else{await decir('luis',tx);enviado=true;var l0=leerLinea(tx);if(esPregunta(tx)&&!/\n/.test(tx)&&(/[?¿]/.test(tx)||!(l0&&l0.monto>999))){await conversar(tx,int,nrm(tx));await p.recargar();setBusy('');return;}var dv=/\n/.test(tx)?null:divisa(tx),lin=leerNotas(tx,ctx.hoy).lineas,x=leerLinea(tx),n=nrm(tx);
        if(dv)await procesar([{clase:'texto',sentido:'salida',estado:'realizada',monto:dv.clp,dv:dv,fecha:ctx.hoy,destino:'',rut:'',origen:'',glosa:'',operacion:'',seguro:true}],interpretar(dv.resto,ctx.men));
        else if(lin.length>1){await decir('sistema','Leí '+lin.length+' líneas. Revísalas aquí abajo y guárdalas.');p.onNotas(tx);}
        else if(x){var resto=x.orig,i2=interpretar(tx.replace(/\$?\s*\d[\d.,]*\s*(mil|k|lucas?|millon(es)?|palos?)?\b/i,' '),ctx.men);
          if(i2.tipo!=='mensajero'&&!i2.varios){i2.desc=x.desc==='Adelanto'?'':x.desc;if(x.tipo){i2.tipo=x.tipo;i2.cat=catSocio(x.cat)?x.cat:null;if(x.cat===CAT_SOC)i2.desc='';}if(x.reemb)i2.reemb=true;}
          await procesar([{clase:'texto',sentido:'salida',estado:'realizada',monto:x.monto,fecha:ctx.hoy,destino:'',rut:'',origen:'',glosa:'',operacion:'',seguro:true}],i2);}
        else await conversar(tx,int,n);}
      await p.recargar();
    }catch(e){if(!enviado){setT(tx);setFs(im);toast('No se envió: '+(e.message||e));}else{try{await decir('sistema',String(e.message||'Algo falló').replace(/\.$/,'')+'. Tu imagen quedó guardada en el chat. Puedes mandarla de nuevo o escribir el monto y qué fue.');}catch(_){toast(e.message||String(e));}}}
    setBusy('');}
  // 29-12-2026: lo que Luis escribe y no es un gasto nuevo. Las órdenes cortas («empresa», «mío», «borra») van directo;
  // lo demás lo interpreta gastos-charla, que solo propone: aquí se valida y se guarda, y se confirma lo que de verdad quedó.
  async function conversar(tx,int,n){
    var u=msR.current.filter(function(m){return m.lado==='sistema'&&(m.items||[]).length;}).slice(-1)[0],q=esPregunta(tx),pal=n.split(' ').length;
    if(!q&&u&&(/^(borra|elimina|quita|deshaz|cancela)\w*( (eso|lo|ese|el ultimo|ultimo))?$/.test(n)||(pal<=3&&(int.tipo||int.motivo))||(int.tipo==='mensajero'&&pal<=5))){await seguir(int,n);return;}
    var its=u?u.items.map(function(x,i){var g=x.gasto?L.find(function(y){return y.id===x.gasto;}):null;return (x.estado==='anotado'||x.estado==='pregunta')?{n:i+1,estado:x.estado,monto:g?g.monto:x.monto,fecha:x.fecha,nombre:(g&&g.descripcion)||x.desc||'',pagado_a:x.destino||'',de:x.estado==='anotado'?(x.tipo==='mensajero'?'adelanto a '+x.men:x.tipo==='socio'?'Luis: '+nomCat(g?g.categoria:x.cat):'empresa'):'',categoria:g&&g.imputacion!=='socio'?g.categoria:(x.tipo==='empresa'?x.cat:'')}:null;}).filter(Boolean).slice(0,12):[];
    var delM=L.filter(function(g){return g.mes_cuenta===p.mes;}),tot={};delM.forEach(function(g){var k=g.categoria===CAT_MEN?CAT_MEN:g.imputacion==='socio'?'Luis: '+nomCat(g.categoria):'Empresa: '+g.categoria;tot[k]=(tot[k]||0)+(+g.monto||0);});
    var cv=msR.current.slice(0,-1).slice(-8).map(function(m){return {quien:m.lado==='luis'?'Luis':'tú',texto:m.texto||((m.items||[]).length?m.items.map(function(x){return '['+$$(x.monto)+' '+(x.desc||x.destino||'')+': '+x.estado+']';}).join(' '):'')||(m.imagenes&&m.imagenes.length?'[imagen]':'')};});
    var j=null;try{var ac=new AbortController(),to=setTimeout(function(){ac.abort();},25000);try{var r=await fetch(CHARLA_URL,{method:'POST',headers:await A.headersIA(),signal:ac.signal,body:JSON.stringify({mensaje:tx,pregunta:q,conversacion:cv,gastos_recientes:its,hoy:ctx.hoy,mensajeros:ctx.men,categorias:CATS,
        mes:{nombre:nomMes(p.mes),resumen:resumen(),totales:tot,gastos:delM.slice().sort(function(a,b){return b.fecha<a.fecha?-1:1;}).slice(0,60).map(function(g){return [g.sin_dia?'':g.fecha.slice(5),Math.round(g.monto),g.descripcion||'',g.categoria];})}})});if(r.ok)j=await r.json();}finally{clearTimeout(to);}}catch(e){j=null;}
    if(!j){if(/\bcuanto\b|\bresumen\b|\bcomo voy\b/.test(n))await decir('sistema',resumen());
      else if(!q&&(pal<=4||!u))await seguir(int,n);
      else if(!q)await decir('sistema','No pude leer bien eso ahora y no cambié nada. Escríbelo corto (por ejemplo «bencina del furgón») o toca Editar en el gasto.');
      else{var a=its.filter(function(x){return x.estado==='anotado';}).slice(-1)[0];await decir('sistema',a?'Así quedó: «'+a.nombre+'», '+$$(a.monto)+', '+a.de+(a.categoria?', en '+nomCat(a.categoria):'')+'. Para corregirlo toca Editar.':'No pude responderte ahora. Intenta de nuevo en un momento.');}
      return;}
    var sel=its.find(function(x){return x.n===j.n;})||(its.length===1?its[0]:null);
    if(q||j.accion==='responder'||!sel){await decir('sistema',j.respuesta||'¿A cuál gasto te refieres?');return;}
    var i=sel.n-1,it=u.items[i];
    if(j.accion==='borrar'){if(it.estado!=='anotado'){await ponerItem(u.id,i,{estado:'quitado'});await decir('sistema','Listo, no lo anoto.');return;}await quitar(u.id,i,'quitado');await decir('sistema','Listo, quité el gasto de '+$$(sel.monto)+'.');return;}
    var cat=CATS.indexOf(j.categoria)>=0?j.categoria:null,men=j.mensajero?ctx.men.find(function(x){return NRM(x)===NRM(j.mensajero);})||null:null,det=j.detalle&&!esPregunta(j.detalle)?cap1(j.detalle):'';
    var tipo=j.de==='mio'||j.de==='trompiz'?'socio':j.de||null;if(tipo==='mensajero'&&!men){await decir('sistema','¿A cuál mensajero fue?');return;}
    var cs=j.de==='trompiz'?CAT_SOC:null;
    if(it.estado==='pregunta'){if(det)await ponerItem(u.id,i,{desc:det});if(!tipo){await decir('sistema',(det?'Le puse «'+det+'». ':'')+'¿Es de la empresa o tuyo?');return;}await anotar(u.id,i,{tipo:tipo,men:men,cat:tipo==='empresa'?cat:cs});return;}
    var otro=tipo&&(tipo!==it.tipo||(tipo==='mensajero'&&men!==it.men)||(tipo==='socio'&&!!cs!==(it.cat===CAT_SOC)));
    if(otro){await quitar(u.id,i);if(det)await ponerItem(u.id,i,{desc:det});await anotar(u.id,i,{tipo:tipo,men:men,cat:tipo==='empresa'?cat:cs,forzar:!it.personal});await decir('sistema','Corregido. Ahora es '+(tipo==='empresa'?'de la empresa':tipo==='mensajero'?'adelanto a '+nomM(men):cs?'de tu socio Luis Trompiz':'tuyo')+'.');return;}
    var f={};if(det&&det!==sel.nombre)f.descripcion=det;if(it.tipo==='empresa'){var c2=cat||(det&&categoria(det)!=='Otro'?categoria(det):null);if(c2&&c2!==sel.categoria)f.categoria=c2;}
    if(!Object.keys(f).length){await decir('sistema',j.respuesta||'Ya está así: «'+sel.nombre+'»'+(sel.categoria?', en '+nomCat(sel.categoria):'')+'.');return;}
    var w=await db.from('gastos_empresa').update(Object.assign({updated_at:new Date().toISOString()},f)).eq('id',it.gasto).select('id');if(w.error)throw w.error;if(!(w.data||[]).length){await decir('sistema','Ese gasto ya no está anotado.');return;}
    await ponerItem(u.id,i,Object.assign({},f.descripcion?{desc:f.descripcion}:{},f.categoria?{cat:f.categoria}:{}));
    await decir('sistema','Listo. Quedó «'+(f.descripcion||sel.nombre)+'»'+(it.tipo==='empresa'?', de la empresa, en '+nomCat(f.categoria||sel.categoria):'')+'.');}
  // Respuesta escrita a lo último que se preguntó o anotó
  async function seguir(int,n){if(/\d{4,}|\d[.,]\d{3}/.test(n)){await decir('sistema','No entendí el monto. Escríbelo así: 20.000 limpieza empresa.');return;}
    var u=msR.current.filter(function(m){return m.lado==='sistema'&&(m.items||[]).length;}).slice(-1)[0];
    if(!u){await decir('sistema','Mándame el pantallazo de la transferencia o la boleta, o escribe el monto y qué fue. Ejemplo: 22.000 comida.');return;}
    var pend=u.items.map(function(x,i){return i;}).filter(function(i){return u.items[i].estado==='pregunta';}),hechos=u.items.map(function(x,i){return i;}).filter(function(i){return u.items[i].estado==='anotado';});
    if(/^(borra|elimina|quita|deshaz|cancela)/.test(n)){var q=hechos.slice(-1)[0];if(q==null){await decir('sistema','No hay nada anotado que borrar en lo último.');return;}await quitar(u.id,q,'quitado');await decir('sistema','Listo, lo quité.');return;}
    if(pend.length){var hizo=0;for(var k=0;k<pend.length;k++){var it=u.items[pend[k]];if(int.desc)await ponerItem(u.id,pend[k],{desc:int.desc});var men=int.men||it.men;
        if(int.motivo){await ponerItem(u.id,pend[k],{estado:'neutro',motivo:int.motivo});hizo++;}else if(int.tipo==='mensajero'||(int.tipo==='adelanto'&&men)){await anotar(u.id,pend[k],{tipo:'mensajero',men:men});hizo++;}else if(int.tipo&&int.tipo!=='adelanto'){await anotar(u.id,pend[k],{tipo:int.tipo,cat:int.cat});hizo++;}else if(int.varios)await ponerItem(u.id,pend[k],{opciones:int.varios});}
      if(!hizo)await decir('sistema',int.desc?'Anotado el detalle. ¿Es de la empresa o tuyo?':'¿Es de la empresa o tuyo?');return;}
    if(hechos.length&&(int.tipo||int.desc)){var h1=hechos.slice(-1)[0],i1=u.items[h1];
      if(int.tipo&&int.tipo!=='adelanto'&&(int.tipo!==i1.tipo||int.men||int.cat)){await quitar(u.id,h1);if(int.desc)await ponerItem(u.id,h1,{desc:int.desc});await anotar(u.id,h1,{tipo:int.tipo,men:int.men,cat:int.cat,forzar:!i1.personal});await decir('sistema','Corregido.');}
      else if(int.desc){var r=await db.from('gastos_empresa').update(Object.assign({descripcion:int.desc,updated_at:new Date().toISOString()},i1.tipo==='empresa'&&categoria(int.desc)!=='Otro'?{categoria:categoria(int.desc)}:{})).eq('id',i1.gasto);if(r.error)throw r.error;await ponerItem(u.id,h1,{desc:int.desc});await decir('sistema','Listo, le puse «'+int.desc+'».');}
      return;}
    await decir('sistema','No te entendí. Mándame el pantallazo, o escribe el monto y qué fue. También puedes preguntarme cuánto te queda.');}
  async function agregar(files){for(var i=0;i<files.length;i++){try{var d=await prepararImagen(files[i]);setFs(function(l){if(l.length>=10){return l;}return l.concat([d]);});}catch(e){toast(e.message||String(e));}}}

  var B=function(tx,cl,on,k){return h('button',{key:k||tx,type:'button',className:'mg-b mini '+cl,disabled:!!busy,onClick:on},tx);};
  function pintar(m,it,i){var K=function(d){return function(){hacer(m.id,i,function(){return anotar(m.id,i,d);});};};var g=it.gasto?L.find(function(x){return x.id===it.gasto;}):null;var ig=it.igual?L.find(function(x){return x.id===it.igual;}):null;
    var cab=h(React.Fragment,null,it.monto?h('div',{className:'mc-mt'},$$(g?g.monto:it.monto)):it.div?h('div',{className:'mc-mt'},divTxt(it.div)):null,it.div&&it.monto?h('div',{className:'mg-sub',style:{fontWeight:700,color:TXT}},divTxt(it.div)+' a '+cambioTxt((g?g.monto:it.monto)/it.div.orig)+(nomVia(g?g.medio:it.div.via)?' · '+nomVia(g?g.medio:it.div.via):'')):null,it.monto||it.div?h('div',{className:'mg-sub'},[(g&&g.descripcion)||it.desc,it.destino&&nrm(it.destino)!==nrm(it.desc)?'a '+nomM(String(it.destino).replace(/\s*(\.{2,}|…)$/,'')):'',it.cuenta?'cuenta …'+it.cuenta:'',it.sinFecha?'':dm(it.fecha)].filter(Boolean).join(' · ')):null,it.fac?h('div',{className:'mg-sub',style:{fontWeight:700,color:TXT}},'Factura'+(it.fac.folio?' N° '+it.fac.folio:'')+(it.fac.iva>0?' · IVA '+$$(it.fac.iva):'')):null,it.aviso?h('div',{className:it.bien?'mc-ok':'mc-av',style:{marginTop:4}},it.aviso):null);
    var cu=null;
    if(it.estado==='divisa')cu=h(CambioPesos,{it:it,busy:!!busy,ultimo:(function(){var u=L.filter(function(x){return x.tasa&&x.moneda===it.div.moneda;}).sort(function(a,b){return b.id-a.id;})[0];return u?+u.tasa:null;})(),onNo:function(){hacer(m.id,i,function(){return ponerItem(m.id,i,{estado:'quitado'});});},onOk:function(pesos,via){hacer(m.id,i,async function(){await ponerItem(m.id,i,{estado:'pregunta',monto:pesos,div:Object.assign({},it.div,{tasa:pesos/it.div.orig,via:via||null})});if(it.plan)await anotar(m.id,i,it.plan);});}});
    else if(it.estado==='anotado'){if(p.listo&&!g)cu=h('div',{className:'mg-sub',style:{marginTop:6}},'Lo eliminaste después.');
      else{var tipo=g?(g.categoria===CAT_MEN?'mensajero':g.imputacion==='socio'?'socio':'empresa'):it.tipo;cu=h(React.Fragment,null,h('div',{className:'mc-ok',style:{marginTop:6}},tipo==='mensajero'?'Anotado: adelanto a '+nomM(it.men):tipo==='socio'?((g?g.categoria:it.cat)===CAT_SOC?'Anotado: socio Luis Trompiz':'Anotado: '+nomCat(g?g.categoria:it.cat).toLowerCase()+' tuyo'):'Anotado: empresa · '+nomCat(g?g.categoria:it.cat)),
        tipo==='mensajero'&&it.semana?h('div',{className:'mg-sub'},it.manual!=null?'En el Archivo de Pago (semana del '+dm(it.semana)+') el adelanto está escrito a mano en '+$$(it.manual)+'. Súmalo tú ahí.':'Ya aparece en el Archivo de Pago, semana del '+dm(it.semana)+'.'):null,
        (g?g.por_reembolsar:it.reemb)?h('div',{className:'mg-sub'},it.personal?'Salió de tu cuenta personal: la empresa te lo debe.':'Lo pagaste tú: la empresa te lo debe.'):null,
        h('div',{className:'mc-ac'},g?B('Editar','',function(){p.onEditar(g);}):null,B('Deshacer','',function(){hacer(m.id,i,function(){return quitar(m.id,i);});})));}}
    else if(it.estado==='pregunta'){var ops=it.opciones||[];cu=h(React.Fragment,null,
        it.men&&it.sug==='mensajero'?h('div',{style:{marginTop:6,fontWeight:700,fontSize:13.5}},compartidos(it.destino,it.men)>=2?'Es '+nomM(it.men)+', mensajero.':'Es la cuenta donde cobra '+nomM(it.men)+'.'):it.recuerdo?h('div',{style:{marginTop:6,fontWeight:700,fontSize:13.5}},'La vez pasada fue '+(it.cat===CAT_SOC?'de tu socio Luis Trompiz':it.sug==='socio'?'tuyo':'de la empresa')+'. ¿Igual?'):h('div',{style:{marginTop:6,fontWeight:700,fontSize:13.5}},ops.length?'¿A quién fue el adelanto?':'¿De quién es?'),
        h('div',{className:'mc-ac'},ops.map(function(o){return B(nomM(o),'oro',K({tipo:'mensajero',men:o}),o);}),it.men?B('Adelanto a '+nomM(it.men),it.sug==='mensajero'?'oro':'',K({tipo:'mensajero',men:it.men})):null,
          it.men?B('Es su pago semanal','',function(){hacer(m.id,i,function(){return ponerItem(m.id,i,{estado:'pago'});});}):null,
          B('Empresa',it.sug==='empresa'?'osc':'',K({tipo:'empresa',cat:it.sug==='empresa'?it.cat:null})),it.sug==='socio'&&it.cat===CAT_SOC?B('Socio Luis Trompiz','oro',K({tipo:'socio',cat:CAT_SOC})):null,B(it.luis?'Adelanto mío':'Mío',it.sug==='socio'&&it.cat!==CAT_SOC?'oro':'',K({tipo:'socio',cat:it.cat===CAT_SOC?null:it.cat})),
          h('select',{key:'o',className:'mg-b mini',value:'',disabled:!!busy,'aria-label':'Otra opción',style:{flex:'1 1 64px',maxWidth:110},onChange:function(e){var v=e.target.value;if(!v)return;if(v==='no')hacer(m.id,i,function(){return ponerItem(m.id,i,{estado:'quitado'});});else if(v.indexOf('no:')===0)hacer(m.id,i,function(){return ponerItem(m.id,i,{estado:'neutro',motivo:v.slice(3)});});else if(v.indexOf('M:')===0)K({tipo:'mensajero',men:v.slice(2)})();else K({tipo:'socio',cat:v})();}},h('option',{value:''},'Otro'),h('option',{value:'Sueldo Luis'},'Mi sueldo'),h('option',{value:'Ganancia Luis'},'Mi ganancia'),h('option',{value:'Retiro de IVA'},'Retiro de IVA'),h('option',{value:CAT_SOC},CAT_SOC),h('option',{value:'no'},'No anotar'),h('optgroup',{label:'No es gasto porque…'},MOTIVOS.map(function(q){return h('option',{key:q[0],value:'no:'+q[0]},q[1]);})),h('optgroup',{label:'Adelanto a mensajero'},ctx.men.map(function(n){return h('option',{key:n,value:'M:'+n},nomM(n));})))));}
    else if(it.estado==='factura')cu=h(React.Fragment,null,h('div',{style:{marginTop:6,fontWeight:700,fontSize:13.5}},'¿De qué gasto es esta factura?'),h('div',{className:'mc-ac'},(it.cands||[]).map(function(id){var c=L.find(function(x){return x.id===id;});return c?B((c.descripcion||nomCat(c.categoria))+(c.sin_dia?'':' · '+dm(c.fecha)),'oro',function(){hacer(m.id,i,function(){return adjuntar(m.id,i,id);});},id):null;}),B('Es otro gasto','',function(){hacer(m.id,i,function(){return ponerItem(m.id,i,{estado:'pregunta',sug:'empresa'});});})));
    else if(it.estado==='adjunta')cu=h(React.Fragment,null,h('div',{className:'mc-ok',style:{marginTop:6}},ig?'Factura guardada en «'+(ig.descripcion||nomCat(ig.categoria))+'» del '+dm(ig.fecha)+'.':'Factura guardada.'),ig?h('div',{className:'mc-ac'},B('Editar','',function(){p.onEditar(ig);}),B('Deshacer','',function(){hacer(m.id,i,function(){return soltarFactura(m.id,i);});})):null);
    else if(it.estado==='repetido')cu=h(React.Fragment,null,h('div',{className:'mc-av',style:{marginTop:6}},ig?'Ya lo tienes anotado: «'+(ig.descripcion||nomCat(ig.categoria))+'» del '+dm(ig.fecha)+'.':'Ya estaba anotado.'),h('div',{className:'mc-ac'},ig&&it.img?B('Es ese: guardar la foto ahí','oro',function(){hacer(m.id,i,async function(){var r=await db.from('gastos_empresa').update({comprobantes:(ig.comprobantes||[]).concat([it.img]),updated_at:new Date().toISOString()}).eq('id',ig.id);if(r.error)throw r.error;await ponerItem(m.id,i,{estado:'info',bien:true,aviso:'Foto agregada a «'+(ig.descripcion||nomCat(ig.categoria))+'».'});});}):null,B('Es otro gasto','',function(){hacer(m.id,i,function(){return ponerItem(m.id,i,{estado:'pregunta',igual:null});});})));
    else if(it.estado==='pago')cu=h(React.Fragment,null,h('div',{style:{marginTop:6,fontSize:13.5}},'Es el pago semanal de '+nomM(it.men)+'. Ya está en el Archivo de Pago, no lo anoto como gasto.'),h('div',{className:'mc-ac'},B('No, es otra cosa','',function(){hacer(m.id,i,function(){return ponerItem(m.id,i,{estado:'pregunta'});});})));
    else if(it.estado==='personal')cu=h(React.Fragment,null,h('div',{style:{marginTop:6,fontSize:13.5}},'Salió de tu cuenta personal, no de la empresa. Si es tuyo, no es un adelanto: no lo anoté.'),h('div',{className:'mc-ac'},B('Era plata de la empresa','',K({tipo:'socio',cat:it.cat,forzar:true})),B('Es gasto de la empresa','',K({tipo:'empresa'}))));
    else if(it.estado==='neutro')cu=h(React.Fragment,null,h('div',{className:'mc-ok',style:{marginTop:6}},'No es gasto. '+nomMotivo(it.motivo)+'.'),h('div',{className:'mg-sub'},it.mov?'Ya quedó marcado en la cartola.':'Cuando subas la cartola, ese cargo se marca solo.'),h('div',{className:'mc-ac'},B('No, es otra cosa','',function(){hacer(m.id,i,async function(){if(it.mov){var r=await db.from('gastos_ignorados').delete().eq('movimiento_id',it.mov);if(r.error)throw r.error;}await ponerItem(m.id,i,{estado:'pregunta',motivo:null,mov:null});});})));
    else if(it.estado==='info'&&it.entro)cu=h('div',{className:'mc-ac'},B('No, es un gasto','',function(){hacer(m.id,i,function(){return ponerItem(m.id,i,{estado:'pregunta',aviso:'',entro:false});});}));
    else if(it.estado==='quitado')cu=h(React.Fragment,null,h('div',{className:'mg-sub',style:{marginTop:6}},'Sin anotar.'),h('div',{className:'mc-ac'},B('Anotarlo','',function(){hacer(m.id,i,function(){return ponerItem(m.id,i,{estado:'pregunta'});});})));
    return h('div',{key:i,className:'mc-it'},cab,cu);}
  return h('div',{className:'mg-card mc'},h('style',null,cssChat),
    h('div',{className:'mc-h'},h('b',null,'Envía tus gastos aquí'),h('button',{type:'button',className:'mg-link',style:{padding:'2px 0'},onClick:function(){p.onNotas('');}},'Pegar notas')),
    h('div',{className:'mc-m',ref:caja,role:'log','aria-live':'polite'},ms===null?h('div',{className:'mg-sub'},'Cargando…'):null,
      ms&&!ms.length?h('div',{className:'mc-b el'},'Mándame el pantallazo de una transferencia, un pago, una boleta o una factura (foto o PDF). Leo el monto y te pregunto de quién es.',h('br'),h('br'),'También puedes escribir «22.000 comida empresa», «50.000 adelanto a Yosbel» o «¿cuánto me queda?».'):null,
      (ms||[]).map(function(m){if(m.lado==='luis')return h('div',{key:m.id,className:'mc-b yo'},(m.imagenes||[]).length?h('div',{className:'mc-imgs'},m.imagenes.map(function(q,i){return h(ImgChat,{key:q,path:q,src:m._loc&&m._loc[i],onVer:setVer,onPdf:p.onPdf});})):null,m.texto);
        return h('div',{key:m.id,className:'mc-b el'+((m.items||[]).length?' it':'')},m.texto,(m.items||[]).map(function(it,i){return pintar(m,it,i);}));}),
      busy&&busy!=='Guardando…'?h('div',{className:'mc-b el',role:'status'},busy==='…'?'Un segundo…':busy):null),
    fs.length?h('div',{className:'mc-pre'},fs.map(function(d,i){return h('div',{key:i,style:{marginTop:4}},esPdf(d)?h(HojaPdf,{style:{width:58,height:74,borderRadius:9,border:'1px solid rgba(43,46,32,.16)'}}):h('img',{src:d,alt:'Imagen '+(i+1)}),h('button',{type:'button','aria-label':'Quitar archivo',onClick:function(){setFs(fs.filter(function(_,k){return k!==i;}));}},'×'));})):null,
    h('div',{className:'mc-p'},h('label',{className:'mc-ic',title:'Agregar pantallazo, foto o PDF'},ico(['M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z','M3 16l5-5 4 4 3-3 6 5','M15.5 9.2v.01']),h('input',{type:'file',accept:'image/*,application/pdf,.pdf',multiple:true,'aria-label':'Agregar imágenes o PDF',style:{position:'absolute',width:1,height:1,opacity:0},onChange:function(e){var l=[].slice.call(e.target.files);e.target.value='';agregar(l);}})),
      h('textarea',{ref:ta,className:'mg-in',rows:1,value:t,placeholder:fs.length?'¿Qué fue? (opcional)':'Escribe aquí','aria-label':'Mensaje',onChange:function(e){setT(e.target.value);e.target.style.height='auto';e.target.style.height=Math.min(130,e.target.scrollHeight+2)+'px';},
        onPaste:function(e){var l=[].slice.call((e.clipboardData&&e.clipboardData.files)||[]);if(l.length){e.preventDefault();agregar(l);}},onKeyDown:function(e){if(e.key==='Enter'&&!e.shiftKey&&!(e.nativeEvent&&e.nativeEvent.isComposing)){e.preventDefault();enviar();}}}),
      h('button',{type:'button',className:'mc-ic env','aria-label':'Enviar',disabled:!!busy||!ms||(!t.trim()&&!fs.length),onClick:enviar},ico(['M12 19V5','M5 12l7-7 7 7']))),
    ver?h('div',{className:'mg-ov',style:{alignItems:'center'},onClick:function(){setVer(null);}},h('img',{src:ver,alt:'Comprobante',style:{maxWidth:'100%',maxHeight:'92vh',borderRadius:12}})):null);
}

function MisGastos(p){
  var toast=p.toast||function(){};var hoy=hoyCL();
  var _m=useState(hoy.slice(0,7)),mes=_m[0],setMes=_m[1];
  var _d=useState(null),D=_d[0],setD=_d[1];
  var _b=useState(false),busy=_b[0],setBusy=_b[1];var _v=useState({emp:'tipo',mio:'tipo'}),ver=_v[0],setVer=_v[1];var _ab=useState({}),abre=_ab[0],setAbre=_ab[1];
  var _n=useState(null),notas=_n[0],setNotas=_n[1];var _e=useState(null),ed=_e[0],setEd=_e[1];
  var _u=useState(null),des=_u[0],setDes=_u[1];var _er=useState(''),err=_er[0],setErr=_er[1];var _oc=useState(false),mas=_oc[0],setMas=_oc[1];
  var _sc=useState('gastos'),sec=_sc[0],setSec=_sc[1];var _mf=useState(null),mf=_mf[0],setMf=_mf[1];// sección a la vista y formulario de cobrar sueldo o abonar
  var intentados=useRef({}),vivo=useRef(true);var _dp=useState(null),dp=_dp[0],setDp=_dp[1];

  async function cargar(){try{
      var desde=mover(hoy.slice(0,7),-8)+'-01';
      var r=await Promise.all([
        todo(function(){return db.from('gastos_empresa').select('*').order('fecha',{ascending:false}).order('id',{ascending:false});}),
        todo(function(){return db.from('movimientos_banco').select('id,fecha,monto,descripcion,justificacion,conciliado').eq('tipo','cargo').gte('fecha',desde).order('fecha').order('id');}),
        db.from('cuentas_contraparte').select('patron,modo,tipo,activo'),db.from('mensajeros').select('nombre'),
        todo(function(){return db.from('pagos_publicados').select('semana,mensajero,total').gt('total',0).order('semana').order('mensajero');}),
        todo(function(){return db.from('pagos_excel_semana').select('semana_inicio,mensajero,total_pagar').gt('total_pagar',0).order('semana_inicio').order('mensajero');}),
        db.from('gastos_reglas').select('*'),db.from('gastos_ignorados').select('movimiento_id,motivo'),db.from('cierre_mes').select('mes,fijos,cfg,resumen,snapshot').order('mes'),db.from('archivo_pago_semana').select('semana,datos,resumen').gte('semana',masD(hoy,-45)),db.from('mensajeros').select('nombre').eq('activo',true).order('nombre'),db.from('gastos_chat').select('id,items').contains('items',JSON.stringify([{estado:'neutro'}])),todo(function(){return db.from('gastos_correo').select('*').order('id');}),db.from('cuentas_deuda').select('*').order('orden').order('id'),db.from('cuentas_deuda_pagos').select('*').order('fecha').order('id')]);
      [2,3,6,7,8,9,10,11,13,14].forEach(function(i){if(r[i].error)throw r[i].error;});
      var mas10=function(s){var d=new Date(String(s).slice(0,10)+'T12:00:00');d.setDate(d.getDate()+10);return d.toLocaleDateString('en-CA');};
      var pagos=r[4].map(function(x){return {f:mas10(x.semana),m:x.total,men:nomArch(x.mensajero)};}).concat(r[5].map(function(x){return {f:mas10(x.semana_inicio),m:x.total_pagar,men:nomArch(x.mensajero)};}));
      var ign={};(r[7].data||[]).forEach(function(x){ign[x.movimiento_id]={motivo:x.motivo};});
      var cor={};(r[12]||[]).forEach(function(x){if(x.gasto_id)cor[x.gasto_id]=x;});
      var usados={};r[0].forEach(function(g){if(g.movimiento_id)usados[g.movimiento_id]=1;});
      // RUT con más de una cuenta: los de Luis y los trabajadores del directorio
      var vr={};(r[2].data||[]).forEach(function(d){if(d.tipo!=='trabajador'&&d.tipo!=='socio')return;var q=NRM(d.patron).replace(/^.*TRANSF\.? A /,'');r[1].forEach(function(m){var w=NRM(aQuien(m.descripcion)),z=rutDe(m.descripcion);if(z&&(w.indexOf(q)>=0||(w.length>=9&&q.indexOf(w)===0)))vr[z]=1;});});VARIAS=vr;
      var sue=[];(r[8].data||[]).forEach(function(c){(c.fijos||[]).forEach(function(f){if(/sueldo/i.test(f.concepto||'')&&+f.monto)sue.push(Math.round(+f.monto));});});
      var utiles=cargosUtiles(r[1],r[2].data||[],r[3].data||[],pagos,sue).filter(function(m){return !usados[m.id];});
      var c=casar(r[0].filter(function(g){return !intentados.current[g.id];}),utiles.filter(function(m){return !ign[m.id];}));
      // lo que en el chat quedó como "no es gasto" se marca solo cuando el cargo llega en la cartola
      var nu=[];(r[11].data||[]).forEach(function(ms){(ms.items||[]).forEach(function(it,k){if(it.estado!=='neutro'||it.mov)return;var cs=c.libres.filter(function(m){return Math.round(m.monto)===it.monto&&dias(m.fecha,it.fecha)<=4&&!nu.some(function(z){return z.m.id===m.id;});});if(cs.length===1&&!intentados.current['m'+cs[0].id]){intentados.current['m'+cs[0].id]=1;nu.push({m:cs[0],it:it,ms:ms,k:k});}});});
      if(nu.length){for(var a=0;a<nu.length;a++){var z=nu[a];var e1=await db.from('gastos_ignorados').upsert({movimiento_id:z.m.id,motivo:z.it.motivo||'otro'});if(e1.error)throw e1.error;z.ms.items[z.k]=Object.assign({},z.it,{mov:z.m.id});await db.from('gastos_chat').update({items:z.ms.items}).eq('id',z.ms.id);}return cargar();}
      if(c.pares.length){for(var i=0;i<c.pares.length;i++){var g=c.pares[i][0],m=c.pares[i][1];intentados.current[g.id]=1;await enlazar(g,m);}return cargar();}
      if(vivo.current){setErr('');var sem={},pagosC=pagos.slice();(r[9].data||[]).forEach(function(x){sem[x.semana]=x;(((x.resumen||{}).filas)||[]).forEach(function(f){if(f.total>0&&f.m)pagosC.push({f:mas10(x.semana),m:f.total,men:nomArch(f.m)});});});
        var tit=titulares(r[1],pagos);(r[2].data||[]).forEach(function(d){if(d.tipo==='trabajador'||d.tipo==='socio'){r[1].forEach(function(m){if(NRM(m.descripcion).indexOf(NRM(d.patron))>=0)delete tit[rutDe(m.descripcion)];});}});
        var act=[];(r[10].data||[]).forEach(function(x){var n=nomArch(x.nombre);if(n&&act.indexOf(n)<0)act.push(n);});
        setD({correo:cor,semanas:sem,pagos:pagosC,tit:tit,men:act,gastos:r[0],movs:r[1],utiles:utiles,reglas:r[6].data||[],ign:ign,cierre:r[8].data||[],deudas:(r[13]&&r[13].data)||[],dpagos:(r[14]&&r[14].data)||[]});}
    }catch(e){if(vivo.current)setErr(e.message||String(e));}}
  async function enlazar(g,m){var f={movimiento_id:m.id,monto:+m.monto,updated_at:new Date().toISOString()};
    if(!esCobro(g)||(g.sin_dia&&m.fecha.slice(0,7)===g.mes_cuenta)){f.fecha=m.fecha;f.sin_dia=false;}f.mes_cuenta=g.mes_cuenta;
    var r=await db.from('gastos_empresa').update(f).eq('id',g.id);if(r.error)throw r.error;
    if(!m.justificacion)await db.from('movimientos_banco').update({justificacion:justif(g),conciliado:true}).eq('id',m.id);}
  async function soltarMov(id){await db.from('movimientos_banco').update({justificacion:null,conciliado:false}).eq('id',id).like('justificacion','Gasto:%');}
  useEffect(function(){vivo.current=true;cargar();var f=function(){if(document.visibilityState==='visible')cargar();};document.addEventListener('visibilitychange',f);return function(){vivo.current=false;document.removeEventListener('visibilitychange',f);};},[]);
  useEffect(function(){if(!des)return;var t=setTimeout(function(){setDes(null);},9000);return function(){clearTimeout(t);};},[des]);

  var L=(D&&D.gastos)||[],delMes=L.filter(function(g){return g.mes_cuenta===mes;});
  var delRet=delMes.filter(function(g){return g.categoria===CAT_RET;});var emp=delMes.filter(function(g){return g.imputacion!=='socio'&&g.categoria!=='Adelanto a mensajero'&&g.categoria!==CAT_RET;}),mios=delMes.filter(function(g){return g.imputacion==='socio'&&g.categoria!==CAT_SOC;}),delSoc=delMes.filter(function(g){return g.categoria===CAT_SOC;});
  var adel=mios.filter(function(g){return !esCobro(g);}),sCob=mios.filter(function(g){return g.categoria==='Sueldo Luis';});
  var otros=['Ganancia Luis','Retiro de IVA','Otro cobro Luis'].map(function(c){return [c,suma(mios.filter(function(g){return g.categoria===c;}))];}).filter(function(x){return x[1];});
  var sueldo=useMemo(function(){if(!D||!D.cierre.length)return 0;var a=D.cierre.filter(function(c){return c.mes<=mes;}).pop()||D.cierre[0];
    return (a.fijos||[]).filter(function(x){return /luis\s+di\s*lello/i.test(x.concepto||'');}).reduce(function(s,x){return s+(+x.monto||0);},0);},[D,mes]);
  var tomado=suma(adel)+suma(sCob),queda=sueldo-tomado;
  var debe=L.filter(function(g){return g.por_reembolsar&&!g.reembolsado_at;});
  var porAnotar=useMemo(function(){if(!D)return {lista:[],ocultos:0,n:0,tot:0};var ms=D.utiles.filter(function(m){return m.fecha.slice(0,7)===mes;});
    var luis=[],resto=[];ms.forEach(function(m){(/DI LELLO/.test(NRM(m.descripcion))?luis:resto).push(m);});
    var a=agrupar(resto,D.reglas,D.ign);
    luis.forEach(function(m){var g=D.ign[m.id];if(g){var k=g.motivo||'',x=a.mot[k]=a.mot[k]||{k:k,n:0,tot:0,movs:[]};x.n++;x.tot+=+m.monto;x.movs.push(m);a.ocultos++;}});
    // nombre con el que el banco escribe la cuenta de siempre; si sale distinto, es otra cuenta del mismo titular
    var vz={};D.movs.forEach(function(m){if(/DI LELLO/.test(NRM(m.descripcion))){var w=NRM(aQuien(m.descripcion)).split(' ')[0];vz[w]=(vz[w]||0)+1;}});var hab=Object.keys(vz).sort(function(x,y){return vz[y]-vz[x];})[0];
    var ll=luis.filter(function(m){return !D.ign[m.id];}).map(function(m){var w=NRM(aQuien(m.descripcion)).split(' ')[0];return {p:'mov'+m.id,desc:w===hab?'Transferencia a tu cuenta':'Transferencia a tu nombre, quizás otra cuenta',nota:w===hab?null:'El banco la escribe «'+aQuien(m.descripcion)+'», distinto a las demás.',movs:[m],tot:+m.monto,luis:true};});var reg=a.lista.filter(function(x){return x.regla;}),nor=a.lista.filter(function(x){return !x.regla;});
    a.lista=ll.concat(nor);a.reg=reg;a.n=a.lista.length;a.tot=a.lista.concat(reg).reduce(function(s,x){return s+x.tot;},0);
    // un cargo del mismo monto que algo ya anotado sin banco: ofrecer enlazarlo en vez de anotarlo dos veces
    var sinB=L.filter(function(g){return !g.movimiento_id&&!g.por_reembolsar&&!g.no_enlazar&&g.mes_cuenta===mes;});
    a.lista.forEach(function(x){if(x.movs.length===1)x.igual=sinB.filter(function(g){return Math.abs(g.monto-x.tot)<=10;}).slice(0,2);
      // el mismo monto exacto descontado a un mensajero en el Archivo de Pago: la empresa ya lo recuperó
      if(x.movs.length===1&&x.tot%1000!==0)Object.keys(D.semanas).forEach(function(k){var F=((D.semanas[k]||{}).datos||{}).filas||{};Object.keys(F).forEach(function(n){if(Math.round(+F[n].descuento||0)===Math.round(x.tot))x.desc1={men:n,s:k};});});});return a;},[D,mes]);
  var hayBanco=D?D.movs.reduce(function(a,m){return m.fecha>a?m.fecha:a;},''):'';
  var meses=useMemo(function(){var o={};L.forEach(function(g){if(g.categoria===CAT_SOC||g.categoria===CAT_RET)return;var k=g.mes_cuenta,x=o[k]=o[k]||{m:k,e:0,a:0,s:0,g:0,o:0};var v=+g.monto||0;if(g.imputacion!=='socio'){if(g.categoria!=='Adelanto a mensajero')x.e+=v;}else if(!esCobro(g))x.a+=v;else if(g.categoria==='Sueldo Luis')x.s+=v;else if(g.categoria==='Ganancia Luis')x.g+=v;else x.o+=v;});
    return Object.keys(o).sort().reverse().map(function(k){return o[k];});},[D]);

  // 29-12-2026: cuotas que ya debieron pagarse desde el mes en que empezó la deuda, contando la de este mes
  function alDia(x,pagado){if(!x.desde||!+x.cuota)return null;var a=String(x.desde).slice(0,7),n=0;for(var k=a;k<=hoy.slice(0,7);k=mover(k,1))n++;var c=+x.cuota,t=+x.total;
    return {n:n,desde:a,falta:Math.max(0,Math.min(t,n*c)-pagado),atras:Math.max(0,Math.min(t,(n-1)*c)-pagado)};}
  // 28-12-2026 (Luis): lo mismo para su socio. De lo que recibe cada mes, la cuota va a bajar su inversión y el resto es ganancia.
  var socio=useMemo(function(){if(!D)return null;var inv=(D.deudas||[]).find(function(x){return x.tipo==='inversion';});if(!inv)return null;
    var mv=L.filter(function(g){return g.categoria===CAT_SOC;}).sort(function(a,b){return a.fecha<b.fecha?-1:a.fecha>b.fecha?1:a.id-b.id;});if(!mv.length)return null;
    var hoyM=hoy.slice(0,7),ini=mv.reduce(function(a,g){return g.mes_cuenta<a?g.mes_cuenta:a;},hoyM),cu=+inv.cuota||0,debe=+inv.total,sac=0,rei=(D.deudas||[]).find(function(x){return x.tipo==='reinversion';}),reiP=rei?(D.dpagos||[]).filter(function(q){return q.cuenta_id===rei.id;}):[],reiT=suma(reiP),pt=50,p1=inv.parte!=null?+inv.parte:50,p2=inv.parte_despues!=null?+inv.parte_despues:p1,f=[];
    for(var k=ini;k<=hoyM;k=mover(k,1)){if(rei&&rei.de_empresa)debe+=suma(reiP.filter(function(q){return String(q.fecha).slice(0,7)===k;}));pt=debe>0?p1:p2; // su parte cambia el mes siguiente a terminar de devolverle el capital
      var l=mv.filter(function(g){return g.mes_cuenta===k;}),i0=suma(l.filter(function(g){return g.rubro==='Inversión';})),g0=suma(l.filter(function(g){return g.rubro==='Ganancia';})),lb=suma(l)-i0-g0;
      var ai=Math.min(lb,Math.max(0,cu-i0),Math.max(0,debe-i0)),iv=i0+ai,gp=g0+lb-ai;debe-=iv;
      var ex=D.cierre.find(function(c){return c.mes===k;}),fin=k<hoyM,rs=ex?(ex.snapshot&&ex.snapshot.C?ex.snapshot.C.resultado:(ex.resumen||{}).resultado):null;
      var toca=fin&&rs!=null?rs-Math.round(rs*(100-pt)/100):0;sac+=toca-gp;f.push({m:k,rec:suma(l),iv:iv,gp:gp,toca:toca,sac:sac,debe:debe,pt:pt,n:l.length,sinG:!!ex&&fin&&rs==null});}
    return {f:f,saldo:sac,debe:debe,rei:rei,reiP:reiP,reiT:reiT,cta:alDia(inv,+inv.total+(rei&&rei.de_empresa?reiT:0)-debe),total:+inv.total+(rei&&rei.de_empresa?reiT:0),cuota:cu,pt:pt,p1:p1,p2:p2,falta:f.length&&debe>0?Math.min(debe,Math.max(0,cu-f[f.length-1].iv)):0,rec:suma(mv),vacios:f.filter(function(x){return x.m===mover(hoyM,-1)&&!x.n;}),sinG:f.filter(function(x){return x.sinG;})};},[D]);
  // 28-12-2026 (Luis): cuenta corrida con la empresa. Le corresponde su sueldo y su parte de la ganancia de cada mes terminado; se resta todo lo que ya tomó.
  // 29-12-2026 (Luis): lo que él le devolvió a la empresa, o pagó por ella con plata suya, le suma. Vive en cuentas_deuda (tipo 'aporte') y sus pagos.
  var cuenta=useMemo(function(){if(!D||!D.cierre.length)return null;var idA=(D.deudas||[]).filter(function(x){return x.tipo==='aporte';}).map(function(x){return x.id;}),apo=(D.dpagos||[]).filter(function(q){return idA.indexOf(q.cuenta_id)>=0;});var hoyM=hoy.slice(0,7),ini=D.cierre[0].mes,o={},ms=[];for(var k=ini;k<=hoyM;k=mover(k,1))ms.push(k);
    var sac=0,filas=ms.map(function(k){var a=D.cierre.filter(function(c){return c.mes<=k;}).pop(),ex=D.cierre.find(function(c){return c.mes===k;});
      var su=(a.fijos||[]).filter(function(x){return /luis\s+di\s*lello/i.test(x.concepto||'');}).reduce(function(s,x){return s+(+x.monto||0);},0);
      var fin=k<hoyM,rs=ex?(ex.snapshot&&ex.snapshot.C?ex.snapshot.C.resultado:(ex.resumen||{}).resultado):null;var so=socio&&socio.f.find(function(x){return x.m===k;}),pt=100-(so?so.pt:socio?socio.p1:50);
      var ga=fin&&rs!=null?Math.round(rs*pt/100):0;var m=L.filter(function(g){return g.mes_cuenta===k&&g.imputacion==='socio'&&g.categoria!==CAT_SOC;});
      var ad=suma(m.filter(function(g){return !esCobro(g);})),co=suma(m.filter(esCobro)),dv=suma(apo.filter(function(q){return String(q.fecha).slice(0,7)===k;}));var d=su+ga-ad-co+dv;sac+=d;
      return {m:k,su:su,ga:ga,ad:ad,co:co,dv:dv,d:d,sg:(fin?ad+co-su:Math.max(0,ad+co-su))-dv,cs:suma(m.filter(function(g){return g.categoria==='Sueldo Luis';})),sac:sac,pt:pt,sinG:fin&&rs==null,sinS:fin&&!m.some(function(g){return g.categoria==='Sueldo Luis';})};});
    var us={};L.forEach(function(g){if(g.movimiento_id)us[g.movimiento_id]=1;});
    var sc=D.movs.filter(function(m){return m.fecha.slice(0,7)>=ini&&/DI LELLO/.test(NRM(m.descripcion))&&!us[m.id]&&!D.ign[m.id];});
    return {f:filas,saldo:sac,apo:apo.filter(function(q){return String(q.fecha).slice(0,7)>=ini;}),sc:sc,scT:sc.reduce(function(s,m){return s+(+m.monto||0);},0),sinS:filas.filter(function(x){return x.sinS;}),sinG:filas.filter(function(x){return x.sinG;})};},[D]);

  // Préstamos que la empresa le devuelve a alguien, cuota a cuota
  var prest=useMemo(function(){if(!D)return [];var us={};(D.dpagos||[]).forEach(function(x){if(x.movimiento_id)us[x.movimiento_id]=1;});
    return (D.deudas||[]).filter(function(x){return x.tipo==='prestamo';}).map(function(x){var ps=(D.dpagos||[]).filter(function(q){return q.cuenta_id===x.id;}),pg=suma(ps),ult=ps.length?ps[ps.length-1].fecha:'';
      var sug=x.cuota&&x.patron&&pg<+x.total?D.movs.filter(function(m){return !us[m.id]&&m.fecha>ult&&Math.abs(m.monto-x.cuota)<=1&&NRM(m.descripcion).indexOf(x.patron)>=0;}):[];
      return {x:x,ps:ps,pg:pg,debe:Math.max(0,+x.total-pg),sug:sug,cta:pg<+x.total?alDia(x,pg):null};});},[D]);
  async function pagarCuota(q,monto,fecha,mov){if(busy)return;monto=Math.round(+monto||0);if(!(monto>0)||!fecha){toast('Falta el monto o la fecha');return;}if(monto>q.debe){toast('Es más de lo que falta por pagar: '+$$(q.debe));return;}setBusy(true);
    var r=await db.from('cuentas_deuda_pagos').insert({cuenta_id:q.x.id,fecha:fecha,monto:monto,concepto:'Pago',movimiento_id:mov||null});if(r.error)toast('No se guardó: '+r.error.message);else{toast('Anotado');setDp(null);await cargar();}setBusy(false);}
  async function quitarCuota(id){if(busy)return;setBusy(true);var r=await db.from('cuentas_deuda_pagos').delete().eq('id',id);if(r.error)toast('No se pudo quitar: '+r.error.message);else{setDp(null);await cargar();}setBusy(false);}

  // 29-12-2026 (Luis): cobrar su sueldo y abonarle a la empresa desde su cuenta
  async function guardarMf(){if(busy||!mf)return;var m=Math.round(+mf.monto||0);if(!(m>0)||!mf.fecha){toast('Falta el monto o la fecha');return;}setBusy(true);try{var r,tb,id;
      if(mf.k==='sueldo'){tb='gastos_empresa';r=await db.from(tb).insert({fecha:mf.fecha,mes_cuenta:mf.mes,monto:m,imputacion:'socio',categoria:'Sueldo Luis',descripcion:'Sueldo de '+nomMes(mf.mes).split(' ')[0],medio:'transferencia',tipo_doc:'sin_documento',origen:'cuenta',comprobantes:[]}).select('id').single();}
      else{var ap=(D.deudas||[]).find(function(x){return x.tipo==='aporte';});if(!ap){var q=await db.from('cuentas_deuda').insert({persona:'Luis Di Lello',concepto:'Lo que Luis le devolvió a la empresa o pagó por ella',tipo:'aporte',total:m,orden:9,de_empresa:false}).select('*').single();if(q.error)throw q.error;ap=q.data;}
        tb='cuentas_deuda_pagos';r=await db.from(tb).insert({cuenta_id:ap.id,fecha:mf.fecha,monto:m,concepto:(mf.nota||'').trim()||'Abono a la empresa'}).select('id').single();}
      if(r.error)throw r.error;id=r.data.id;var tx=mf.k==='sueldo'?'Sueldo cobrado: ':'Abonado a la empresa: ';setMf(null);setDes({t:tx+$$(m),f:async function(){var a=await db.from(tb).delete().eq('id',id);if(a.error)throw a.error;}});await cargar();
    }catch(e){toast('No se guardó: '+(e.message||e));}setBusy(false);}
  async function devolverRei(v){if(busy)return;setBusy(true);var id=socio.rei.id;var r=await db.from('cuentas_deuda').update({de_empresa:v}).eq('id',id);if(r.error)toast('No se guardó: '+r.error.message);else{setDes({t:v?'Se le devuelve: sumada a su inversión':'Queda aparte, no se suma',f:async function(){var a=await db.from('cuentas_deuda').update({de_empresa:!v}).eq('id',id);if(a.error)throw a.error;}});await cargar();}setBusy(false);}

  async function decidir(gr,tipo,cat,mot){setBusy(true);var regla=/^RUT /.test(gr.p)&&MOT_REGLA.indexOf(mot)>=0;var ids=[],previa=(D.reglas||[]).find(function(r){return r.patron===gr.p;})||null,tocoRegla=false;try{
      if(tipo==='no'){
        if(regla){var q=await db.from('gastos_reglas').upsert({patron:gr.p,decision:'no',motivo:mot,veces:1,updated_at:new Date().toISOString()});if(q.error)throw q.error;tocoRegla=true;}
        else{var q2=await db.from('gastos_ignorados').upsert(gr.movs.map(function(m){return {movimiento_id:m.id,motivo:mot||'otro'};}));if(q2.error)throw q2.error;}
      }else{
        var c=cat||(tipo==='socio'?CAT_ADEL_LUIS:(gr.cat||categoria(gr.desc)));
        var r=await db.from('gastos_empresa').insert(gr.movs.map(function(m){return {fecha:m.fecha,mes_cuenta:mes,monto:+m.monto,imputacion:tipo,categoria:c,descripcion:gr.luis?(tipo==='socio'?nomCat(c):'Transferencia a tu cuenta'):gr.desc.replace(/^Transferencia a /,''),medio:/transf/i.test(m.descripcion)?'transferencia':'debito',tipo_doc:'comprobante',movimiento_id:m.id,origen:'cartola',comprobantes:[]};})).select('id,movimiento_id,imputacion,categoria,descripcion');
        if(r.error)throw r.error;ids=r.data.map(function(x){return x.id;});
        for(var i=0;i<r.data.length;i++)await db.from('movimientos_banco').update({justificacion:justif(r.data[i]),conciliado:true}).eq('id',r.data[i].movimiento_id).is('justificacion',null);
        if(!gr.luis&&!OTRAS_CTAS.test(gr.p)){var q3=await db.from('gastos_reglas').upsert({patron:gr.p,decision:tipo,categoria:c,veces:((previa&&previa.veces)||0)+1,updated_at:new Date().toISOString()});if(q3.error)throw q3.error;tocoRegla=true;}
      }
      setDes({t:tipo==='no'?(mot==='despues'?'Guardado para después: ':'No es gasto: ')+$$(gr.tot)+' · '+gr.desc:$$(gr.tot)+' · '+gr.desc+' → '+(tipo==='socio'?nomCat(cat||CAT_ADEL_LUIS).toLowerCase()+' tuyo':'empresa'),f:async function(){
        if(ids.length){var a=await db.from('gastos_empresa').delete().in('id',ids);if(a.error)throw a.error;for(var k=0;k<gr.movs.length;k++)await soltarMov(gr.movs[k].id);}
        else await db.from('gastos_ignorados').delete().in('movimiento_id',gr.movs.map(function(m){return m.id;}));
        if(tocoRegla){if(previa)await db.from('gastos_reglas').upsert(previa);else await db.from('gastos_reglas').delete().eq('patron',gr.p);}}});
      await cargar();}catch(e){toast('No se pudo guardar: '+(e.message||e));await cargar();}setBusy(false);}
  async function anotarReconocidos(){setBusy(true);for(var i=0;i<porAnotar.reg.length;i++)await decidir(porAnotar.reg[i],porAnotar.reg[i].sug,porAnotar.reg[i].cat);setBusy(false);setDes(null);toast('Listo, quedaron anotados');}
  async function esEste(gr,g){setBusy(true);try{await enlazar(g,gr.movs[0]);await cargar();toast('Enlazado con el banco');}catch(e){toast('No se pudo enlazar: '+(e.message||e));}setBusy(false);}
  // vuelve a la lista lo marcado con una razón
  async function volver(x){setBusy(true);try{var ids=x.movs.filter(function(m){return D.ign[m.id];}).map(function(m){return m.id;}),ps={};x.movs.forEach(function(m){if(!D.ign[m.id])ps[patronDe(m.descripcion)]=1;});
    if(ids.length){var a=await db.from('gastos_ignorados').delete().in('movimiento_id',ids);if(a.error)throw a.error;}if(Object.keys(ps).length){var b=await db.from('gastos_reglas').delete().in('patron',Object.keys(ps));if(b.error)throw b.error;}await cargar();}catch(e){toast('No se pudo: '+(e.message||e));}setBusy(false);}
  async function reembolsado(){if(!window.confirm('¿La empresa ya te devolvió '+$$(suma(debe))+'?'))return;var r=await db.from('gastos_empresa').update({reembolsado_at:hoy}).in('id',debe.map(function(g){return g.id;}));if(r.error)toast(r.error.message);else toast('Anotado');cargar();}

  // ── notas pegadas ──
  function leerPegadas(){var r=leerNotas(notas.txt,hoy);setNotas(Object.assign({},notas,{l:marcarRepetidas(r.lineas,L),s:r.sueltas}));}
  function cambiarLinea(i,o){setNotas(function(n){var l=n.l.slice();l[i]=Object.assign({},l[i],o);return Object.assign({},n,{l:l});});}
  async function guardarNotas(){var v=notas.l.filter(function(x){return x.on;});if(v.some(function(x){return !x.tipo;})){toast('Falta elegir de quién son algunas líneas');return;}setBusy(true);
    try{var filas=v.map(function(x){var act=x.mes===hoy.slice(0,7);return {fecha:act?hoy:finMes(x.mes),mes_cuenta:x.mes,sin_dia:true,monto:x.monto,imputacion:x.tipo,categoria:x.tipo==='socio'?(catSocio(x.cat)?x.cat:CAT_ADEL_LUIS):(CATS.indexOf(x.cat)>=0?x.cat:categoria(x.desc)),descripcion:x.desc||null,medio:'transferencia',tipo_doc:'sin_documento',por_reembolsar:!!x.reemb&&x.tipo==='empresa',origen:'notas',texto_original:x.orig,comprobantes:[]};});
      for(var i=0;i<filas.length;i+=200){var r=await db.from('gastos_empresa').insert(filas.slice(i,i+200));if(r.error)throw r.error;}
      toast(filas.length+' anotaciones guardadas');setNotas(null);await cargar();
    }catch(e){toast('No se guardó todo: '+(e.message||e)+'. Vuelve a pegar la nota: lo ya guardado no se repite.');await cargar();}setBusy(false);}

  // ── editar ──
  async function guardarEd(){var m=+String(ed.monto).replace(/[^\d]/g,'');if(!m||!ed.fecha){toast('Falta el monto o la fecha');return;}setBusy(true);
    var o=L.find(function(g){return g.id===ed.id;});var f={monto:m,descripcion:(ed.descripcion||'').trim()||null,imputacion:ed.imputacion,categoria:ed.categoria,fecha:ed.fecha,mes_cuenta:ed.mes_cuenta,por_reembolsar:ed.imputacion==='empresa'&&!!ed.por_reembolsar,comprobantes:ed.comprobantes||[],movimiento_id:ed.movimiento_id,no_enlazar:!!ed.no_enlazar,medio:ed.medio||'transferencia',tasa:ed.moneda&&ed.monto_original?+(m/ed.monto_original).toFixed(4):null,iva:ed.tipo_doc==='factura'&&ed.imputacion!=='socio'&&ed.iva!=null&&ed.iva!==''?+String(ed.iva).replace(/[^\d]/g,''):null,rubro:ed.imputacion==='socio'&&!esCobro(ed)?ed.rubro||null:null,sin_dia:ed.fecha===o.fecha?o.sin_dia:false,updated_at:new Date().toISOString()};
    var r=await db.from('gastos_empresa').update(f).eq('id',ed.id);if(r.error){toast('No se guardó: '+r.error.message);setBusy(false);return;}
    if(o.movimiento_id){await soltarMov(o.movimiento_id);if(f.movimiento_id)await db.from('movimientos_banco').update({justificacion:justif(f),conciliado:true}).eq('id',f.movimiento_id).is('justificacion',null);}
    setEd(null);setBusy(false);toast('Guardado');cargar();}
  async function borrarEd(){if(!window.confirm('¿Eliminar '+$$(ed.monto)+' · '+(ed.descripcion||'')+'?'))return;setBusy(true);var r=await db.from('gastos_empresa').delete().eq('id',ed.id);if(r.error)toast(r.error.message);else{if(ed.movimiento_id)await soltarMov(ed.movimiento_id);if((ed.comprobantes||[]).length)await db.storage.from('gastos-empresa').remove(ed.comprobantes);setEd(null);toast('Eliminado');}setBusy(false);cargar();}
  async function fotoEd(f){if(!f)return;setBusy(true);try{var u=await utilFotos();var q=await u.subir(f,ed.fecha);setEd(function(x){return Object.assign({},x,{comprobantes:(x.comprobantes||[]).concat([q])});});}catch(e){toast('No se pudo subir la foto: '+(e.message||e));}setBusy(false);}
  async function verFoto(q){var w=window.open('','_blank');var r=await db.storage.from('gastos-empresa').createSignedUrl(q,3600);if(r.error){if(w)w.close();toast('No se pudo abrir la foto');}else if(w)w.location=r.data.signedUrl;else window.location=r.data.signedUrl;}
  function excel(){var fila=function(g){return [g.fecha?g.fecha.split('-').reverse().join('-'):'',g.descripcion||'',g.imputacion==='socio'&&!esCobro(g)?rubroDe(g):nomCat(g.categoria),Math.round(g.monto),g.movimiento_id?'Sí':'No',nomVia(g.medio)||g.medio||'',g.moneda?+g.monto_original+' '+g.moneda:'',g.moneda?+(g.monto/g.monto_original).toFixed(2):''];};var H=['Fecha','Detalle','Categoría','Monto','En el banco','Medio','En dólares','Cambio'];
    A.exportToExcel('MIS GASTOS '+nomMes(mes).toUpperCase(),[{name:'La empresa',headers:H,rows:emp.map(fila),totalsRow:['TOTAL','','',Math.round(suma(emp)),'','','','']},{name:'Lo mío',headers:H,rows:mios.map(fila),totalsRow:['TOTAL','','',Math.round(suma(mios)),'','','','']}].concat(delSoc.length?[{name:'Socio Luis Trompiz',headers:H,rows:delSoc.map(fila),totalsRow:['TOTAL','','',Math.round(suma(delSoc)),'','','','']}]:[],[
      {name:'Mes a mes',headers:['Mes','Gastos empresa','Adelantos','Sueldo cobrado','Ganancia','IVA y otros'],rows:meses.map(function(x){return [nomMes(x.m),x.e,x.a,x.s,x.g,x.o];})}],cuenta?[{name:'Mi cuenta',headers:['Mes','Mi sueldo','Mi ganancia','Adelantos','Ya cobré','Aboné','Del mes','Saldo'],rows:cuenta.f.map(function(x){return [nomMes(x.m),x.su,x.ga,x.ad,x.co,x.dv,x.d,x.sac];})}]:[],
      socio?[{name:'Cuenta Luis Trompiz',headers:['Mes','Recibió','A su inversión','Ganancia pagada','Ganancia que le toca','Saldo de ganancia','Inversión por devolver'],rows:socio.f.map(function(x){return [nomMes(x.m),x.rec,x.iv,x.gp,x.toca,x.sac,x.debe];})}]:[],
      prest.length?[{name:'Préstamos',headers:['Persona','Préstamo','Fecha','Detalle','Pagado','Por pagar'],rows:prest.reduce(function(a,q){var d=+q.x.total;a.push([q.x.persona,q.x.concepto,'','Monto prestado','',d]);q.ps.forEach(function(z){d-=+z.monto;a.push([q.x.persona,q.x.concepto,z.fecha.split('-').reverse().join('-'),z.concepto||'Pago',+z.monto,d]);});return a;},[])}]:[]));}

  if(err&&!D)return h('div',{className:'mg'},h('style',null,css),h('div',{className:'mg-card'},'No se pudo cargar: '+err,' ',h('button',{className:'mg-b mini',onClick:cargar},'Reintentar')));
  if(!D)return h('div',{className:'mg'},h('style',null,css),h('div',{className:'mg-card'},'Cargando…'));
  var btn=function(t,c,on,x){return h('button',Object.assign({type:'button',className:'mg-b '+c,onClick:on,disabled:busy},x||{}),t);};
  

  var abrirMf=function(k){var u=cuenta.f[cuenta.f.length-1],q=cuenta.saldo;setMf(k==='sueldo'?{k:k,monto:String(Math.max(0,u.su-u.cs)||u.su||''),fecha:hoy,mes:u.m}:{k:k,monto:q<0?String(Math.round(-q)):'',fecha:hoy,nota:''});irC('mg-form');};
  var campo=function(l,el){return h('label',{className:'mg-c'},l,el);};
  var cab=h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:14}},
    h('div',{style:{fontSize:24,fontWeight:800,letterSpacing:'-.5px'}},'Mis gastos'),
    sec==='cuentas'?h('div',{style:{display:'flex',alignItems:'center'}},btn('Excel','mini',excel)):h('div',{style:{display:'flex',gap:6,alignItems:'center'}},btn('‹','mini',function(){setMes(mover(mes,-1));},{'aria-label':'Mes anterior'}),h('b',{style:{minWidth:128,textAlign:'center',fontSize:15}},cap(nomMes(mes))),btn('›','mini',function(){setMes(mover(mes,1));},{'aria-label':'Mes siguiente',disabled:mes>=hoy.slice(0,7)}),delMes.length?btn('Excel','mini',excel):null));
  // 29-12-2026: las pestañas chicas no se veían; van a todo el ancho y Gastos abre con el resumen de las cuentas
  var irC=function(id){setSec('cuentas');setTimeout(function(){var e=document.getElementById(id);if(e)e.scrollIntoView({behavior:'smooth',block:'start'});},120);};
  var secEl=h('div',{className:'mg-sec',role:'tablist'},[['gastos','Gastos del mes'],['cuentas','Cuentas y deudas']].map(function(q){return h('button',{key:q[0],type:'button',role:'tab','aria-selected':sec===q[0],className:sec===q[0]?'on':'',onClick:function(){setSec(q[0]);window.scrollTo({top:0});}},q[1]);}));

  var ctx={hoy:hoy,gastos:L,reglas:D.reglas,tit:D.tit,men:D.men,pagos:D.pagos,semanas:D.semanas};
  var chatEl=h(ChatGastos,{ctx:ctx,listo:true,toast:toast,mes:mes,recargar:cargar,soltarMov:soltarMov,resumen:{sueldo:sueldo,queda:queda,adel:suma(adel),emp:suma(emp),debe:suma(debe)},onPdf:verFoto,onEditar:function(g){setEd(Object.assign({},g,{monto:String(Math.round(g.monto))}));},onNotas:function(x){if(x){var q=leerNotas(x,hoy);setNotas({txt:x,l:marcarRepetidas(q.lineas,L),s:q.sueltas});}else setNotas(notas?null:{txt:''});setTimeout(function(){var e=document.getElementById('mg-notas');if(e)e.scrollIntoView({behavior:'smooth',block:'start'});},120);}});

  var notasEl=null;if(notas){var nl=notas.l,on=nl?nl.filter(function(x){return x.on;}):[],dud=nl?nl.map(function(x,i){return [x,i];}).filter(function(y){return y[0].duda&&!y[0].ya;}):[],qz=nl?nl.map(function(x,i){return [x,i];}).filter(function(y){return y[0].quiza;}):[],ya=nl?nl.filter(function(x){return x.ya;}).length:0;var pm={};on.forEach(function(x){var q=pm[x.mes]=pm[x.mes]||{e:0,s:0,n:0};q.n++;if(x.tipo==='socio')q.s+=x.monto;else if(x.tipo)q.e+=x.monto;});
    notasEl=h('div',{className:'mg-card',id:'mg-notas',style:{scrollMarginTop:80}},h('div',{className:'mg-t'},h('b',null,'Mis notas'),h('span',null,'Copia la nota completa y pégala aquí. Lo que ya esté cargado no se repite.'),h('button',{type:'button',className:'mg-link',style:{marginLeft:'auto',padding:0},onClick:function(){setNotas(null);}},'Cerrar')),
      !nl?h(React.Fragment,null,h('textarea',{className:'mg-in',rows:8,value:notas.txt,placeholder:'Gastos diciembre\n90.000 empresa cinta plástica\n10.000 adelanto Luis cigarros',onChange:function(e){setNotas({txt:e.target.value});}}),h('div',{style:{marginTop:10}},btn('Leer la nota','osc',leerPegadas,{disabled:busy||!notas.txt.trim()}))):
      h(React.Fragment,null,
        h('div',{style:{overflowX:'auto'}},h('table',{className:'mg-tab'},h('thead',null,h('tr',null,['Mes','Líneas','Empresa','Tuyo'].map(function(x){return h('th',{key:x},x);}))),h('tbody',null,Object.keys(pm).sort().map(function(k){return h('tr',{key:k},h('td',null,mesCorto(k)),h('td',null,pm[k].n),h('td',null,$$(pm[k].e)),h('td',null,$$(pm[k].s)));})))),
        dud.length?h('div',{style:{marginTop:14}},h('div',{style:{fontWeight:800,color:AMB,marginBottom:4}},'Estas no dicen de quién son'),dud.map(function(y){var x=y[0],i=y[1];return h('div',{key:i,className:'mg-g'},h('div',null,h('b',null,$$(x.monto)),' '+x.desc,h('div',{className:'mg-sub'},cap(nomMes(x.mes)))),h('div',{className:'mg-acc'},btn('Empresa','mini'+(x.tipo==='empresa'?' osc':''),function(){cambiarLinea(i,{tipo:'empresa',on:true});}),btn('Mío','mini'+(x.tipo==='socio'?' oro':''),function(){cambiarLinea(i,{tipo:'socio',on:true});}),btn('No cargar','mini',function(){cambiarLinea(i,{on:false,duda:false});})));})):null,
        qz.length?h('div',{style:{marginTop:14}},h('div',{style:{fontWeight:800,color:AMB,marginBottom:4}},'Ya hay algo anotado con el mismo monto en ese mes'),qz.map(function(y){var x=y[0],i=y[1];return h('label',{key:i,style:{display:'flex',gap:10,alignItems:'center',padding:'8px 0',fontSize:14,cursor:'pointer'}},h('input',{type:'checkbox',checked:x.on,onChange:function(e){cambiarLinea(i,{on:e.target.checked});},style:{width:18,height:18}}),h('span',null,h('b',null,$$(x.monto)),' '+x.desc+' · '+nomMes(x.mes)+' · marcar para cargarlo igual'));})):null,
        ya?h('div',{className:'mg-sub',style:{marginTop:10}},ya+' línea(s) ya estaban cargadas y no se repiten.'):null,
        notas.s.length?h('div',{className:'mg-sub',style:{marginTop:10,color:AMB}},'No entendí: '+notas.s.slice(0,8).join(' · ')):null,
        h('div',{style:{display:'flex',gap:8,marginTop:14,flexWrap:'wrap'}},btn(busy?'Guardando…':'Guardar '+on.length+' anotaciones','oro',guardarNotas,{disabled:busy||!on.length||on.some(function(x){return !x.tipo;})}),btn('Volver','',function(){setNotas({txt:notas.txt});}))));}

  var pc=sueldo?Math.min(100,tomado/sueldo*100):0;
  // comprobante leído del correo: si la cartola ya pasó esa fecha y el cargo no está, se pagó con otro medio
  var fueraBanco=function(g){return g.origen==='correo'&&!g.movimiento_id&&!g.no_enlazar&&hayBanco&&dias(hayBanco,g.fecha)>6&&hayBanco>g.fecha;};
  // una anotación
  var fila=function(g,sinTipo){return h('button',{key:g.id,type:'button',className:'mg-f',onClick:function(){setEd(Object.assign({},g,{monto:String(Math.round(g.monto))}));}},h('span',{className:'d'},g.sin_dia?'—':dm(g.fecha)),h('span',{style:{minWidth:0}},h('span',{style:{fontWeight:700,fontSize:14.5,display:'block',overflowWrap:'anywhere'}},g.descripcion||nomCat(g.categoria)),h('span',{className:'mg-sub'},[g.moneda&&g.monto_original?divTxt({orig:g.monto_original,moneda:g.moneda})+' a '+cambioTxt(g.monto/g.monto_original)+(nomVia(g.medio)?' por '+nomVia(g.medio):''):'',sinTipo===true||g.categoria===CAT_MEN||g.categoria===CAT_SOC?'':g.imputacion==='socio'?(esCobro(g)?nomCat(g.categoria):rubroDe(g)):nomCat(g.categoria),g.movimiento_id?'en el banco':fueraBanco(g)?'no salió de la cuenta de la empresa':'',D.correo[g.id]&&D.correo[g.id].remitente?'comprobante del correo':'',g.tipo_doc==='factura'&&g.imputacion!=='socio'?(g.n_documento?'factura N° '+g.n_documento:'con factura'):'',deFactura(g)&&!g.movimiento_id&&!g.no_enlazar&&!g.por_reembolsar&&hayBanco>g.fecha&&dias(hayBanco,g.fecha)>6?'sin pago en el banco':'',(g.comprobantes||[]).length?'con foto':'',g.por_reembolsar?(g.reembolsado_at?'devuelto':'te lo deben'):''].filter(Boolean).join(' · '))),h('span',{className:'m'},$$(g.monto)));};
  // un bloque (lo mío o la empresa): agrupado por tipo, cada tipo se abre y muestra sus anotaciones; o la lista por fecha
  var bloque=function(id,L2,clave,color){if(!L2.length)return h('div',{className:'mg-sub',style:{padding:'8px 0'}},'Todavía no hay nada anotado.');
    var o={};L2.forEach(function(g){var k=clave(g);(o[k]=o[k]||[]).push(g);});var ks=Object.keys(o).sort(function(a,b){return suma(o[b])-suma(o[a]);}),mx=suma(o[ks[0]])||1;
    return h(React.Fragment,null,h('div',{className:'mg-seg',style:{margin:'2px 0 8px'}},[['tipo','Por tipo'],['fecha','Por fecha']].map(function(q){return h('button',{key:q[0],type:'button',className:ver[id]===q[0]?'on':'','aria-pressed':ver[id]===q[0],onClick:function(){var n=Object.assign({},ver);n[id]=q[0];setVer(n);}},q[1]);})),
      ver[id]==='fecha'?L2.slice().sort(function(a,b){return a.sin_dia!==b.sin_dia?(a.sin_dia?1:-1):a.fecha<b.fecha?1:a.fecha>b.fecha?-1:0;}).map(function(g){return fila(g);}):
      ks.map(function(k){var a=id+k,on=!!abre[a],t=suma(o[k]);return h('div',{key:k,style:{borderBottom:'1px solid rgba(43,46,32,.07)'}},h('button',{type:'button','aria-expanded':on,onClick:function(){var n=Object.assign({},abre);n[a]=!on;setAbre(n);},style:{display:'block',width:'100%',background:'none',border:'none',padding:'11px 0',font:'inherit',color:'inherit',textAlign:'left',cursor:'pointer'}},
          h('div',{className:'mg-lin',style:{padding:0,fontSize:14}},h('span',null,h('span',{'aria-hidden':true,style:{display:'inline-block',width:16,color:SUAVE,transition:'transform .15s',transform:on?'rotate(90deg)':'none',transformOrigin:'5px 55%'}},'›'),h('b',{style:{fontWeight:700,whiteSpace:'normal'}},k),h('span',{className:'mg-sub'},' · '+o[k].length)),h('b',null,$$(t))),
          h('div',{style:{height:6,borderRadius:4,background:'#ece7d8',marginTop:6,marginLeft:16}},h('div',{style:{height:'100%',width:(t/mx*100)+'%',borderRadius:4,background:color}}))),
        on?h('div',{style:{paddingLeft:16,paddingBottom:4}},o[k].slice().sort(function(a,b){return b.monto-a.monto;}).map(function(g){return fila(g,true);})):null);}));};
  var cinta=function(t,sub,cl){return h('div',{className:'mg-cin '+cl},h('b',null,t),h('span',null,sub));};
  var menA=delMes.filter(function(g){return g.categoria===CAT_MEN;});
  // el mismo pago anotado dos veces: uno salió del banco y el otro está escrito a mano, mismo monto y mes
  var dobles=[];delMes.forEach(function(a){if(a.movimiento_id||a.no_enlazar||a.por_reembolsar||a.categoria===CAT_MEN)return;var b=delMes.find(function(x){return x.id!==a.id&&x.movimiento_id&&x.origen==='cartola'&&Math.abs(x.monto-a.monto)<=10&&!dobles.some(function(d){return d[1].id===x.id;});});if(b)dobles.push([a,b]);});
  var unir=async function(a,b){if(busy)return;setBusy(true);try{var r=await db.rpc('gastos_unir',{p_nota:a.id,p_banco:b.id});if(r.error)throw r.error;await db.from('movimientos_banco').update({justificacion:justif(a)}).eq('id',b.movimiento_id).like('justificacion','Gasto:%');toast('Quedó una sola vez');await cargar();}catch(e){console.error('unir',e);toast('No se pudo unir. No se cambió nada.');}setBusy(false);};
  var dobEl=dobles.length?h('div',{className:'mg-card',style:{background:'#fff6e0',borderColor:'#e3c26b'}},h('div',{className:'mg-t'},h('b',null,'¿Es el mismo pago dos veces?')),dobles.map(function(d){return h('div',{key:d[0].id,className:'mg-g'},h('div',null,h('b',null,$$(d[1].monto)),h('div',{style:{fontSize:14}},'«'+(d[0].descripcion||'')+'» en tus notas y «'+(d[1].descripcion||'')+'» en el banco, '+dm(d[1].fecha)),h('div',{className:'mg-sub'},'Ahora suma dos veces.')),h('div',{className:'mg-acc'},btn('Sí, dejar uno','mini oro',function(){unir(d[0],d[1]);}),btn('Son distintos','mini',async function(){var r=await db.from('gastos_empresa').update({no_enlazar:true}).eq('id',d[0].id);if(r.error)toast(r.error.message);cargar();})));})):null;
  var resEl=h('div',null,dobEl,h('div',{className:'mg-res'},
    h('div',{className:'mg-card mg-blo'},cinta('Lo mío','Plata que tomo de mi sueldo. No es gasto de la empresa.','oro'),
      sueldo?h(React.Fragment,null,h('div',{style:{fontSize:13.5,fontWeight:700,color:SUAVE}},queda<0?'Tomaste de más, sale de tu ganancia':queda===0?'Ya tomaste todo tu sueldo de '+MESES[+mes.slice(5,7)-1]:'Te queda de tu sueldo de '+MESES[+mes.slice(5,7)-1]),h('div',{className:'mg-n',style:{color:queda<0?ROJO:VERDE,marginBottom:10}},$$(Math.abs(queda))),
        h('div',{style:{height:12,borderRadius:8,background:'#ece7d8',overflow:'hidden',marginBottom:8}},h('div',{style:{height:'100%',width:pc+'%',borderRadius:8,background:queda<0?ROJO:'linear-gradient(90deg,#d9b553,#ae8829)'}}))):h('div',{className:'mg-sub'},'No encuentro tu sueldo en los gastos fijos del Cierre de Mes.'),
      h('div',{className:'mg-lin'},h('span',null,'Sueldo'),h('b',null,$$(sueldo))),h('div',{className:'mg-lin'},h('span',null,'Adelantos'),h('b',null,'− '+$$(suma(adel)))),sCob.length?h('div',{className:'mg-lin'},h('span',null,'Sueldo ya cobrado'),h('b',null,'− '+$$(suma(sCob)))):null,
      otros.length?h('div',{style:{borderTop:'1px solid rgba(43,46,32,.1)',marginTop:8,paddingTop:6}},h('div',{className:'mg-sub'},'Aparte del sueldo también sacaste'),otros.map(function(x){return h('div',{key:x[0],className:'mg-lin'},h('span',null,nomCat(x[0])),h('b',null,$$(x[1])));})):null,
      cuenta&&mes===hoy.slice(0,7)?h('div',{style:{borderTop:'1px solid rgba(43,46,32,.1)',marginTop:8,paddingTop:10}},h('div',{className:'mg-lin'},h('span',null,cuenta.saldo<0?'En total le debo a la empresa':'En total la empresa me debe'),h('b',{style:{color:cuenta.saldo<0?ROJO:VERDE}},$$(Math.abs(cuenta.saldo)))),h('div',{style:{display:'flex',gap:8,marginTop:8}},btn('Cobrar mi sueldo','oro',function(){abrirMf('sueldo');},{style:{flex:1}}),btn('Abonar','osc',function(){abrirMf('abono');},{style:{flex:1}}))):null,
      h('div',{className:'mg-h2'},'En qué usé mis adelantos'),bloque('mio',adel,rubroDe,'#c39a35'),
      mios.length>adel.length?h('details',{style:{marginTop:10}},h('summary',{style:{fontSize:13.5,fontWeight:700,cursor:'pointer',padding:'6px 0'}},'Sueldo, ganancia e IVA que cobré'),mios.filter(esCobro).map(function(g){return fila(g);})):null),
    h('div',{className:'mg-card mg-blo'},cinta('La empresa','Lo que se gasta en el local y la operación. Aquí no entra nada mío.','osc'),
      h('div',{style:{fontSize:13.5,fontWeight:700,color:SUAVE}},'Gastado en '+MESES[+mes.slice(5,7)-1]),h('div',{className:'mg-n',style:{marginBottom:4}},$$(suma(emp))),h('div',{className:'mg-sub'},emp.length+(emp.length===1?' gasto':' gastos')),
      h('div',{className:'mg-h2'},'En qué se gastó'),bloque('emp',emp,function(g){return nomCat(g.categoria);},'#4b5138'),
      menA.length?h('details',{style:{marginTop:10}},h('summary',{style:{fontSize:13.5,fontWeight:700,cursor:'pointer',padding:'6px 0'}},'Adelantos a mensajeros: '+$$(suma(menA))),h('div',{className:'mg-sub'},'Se descuentan en su pago. No suman como gasto.'),menA.map(function(g){return fila(g);})):null,
      debe.length?h('div',{style:{marginTop:12,padding:'12px 14px',borderRadius:14,background:'#fbf3dc'}},h('div',{className:'mg-lin',style:{padding:0}},h('span',{style:{fontWeight:800}},'La empresa me debe'),h('b',null,$$(suma(debe)))),h('div',{className:'mg-sub'},debe.slice(0,4).map(function(g){return g.descripcion;}).join(', ')+(debe.length>4?'…':'')),h('div',{style:{marginTop:8}},btn('Ya me lo devolvió','mini',reembolsado))):null)));

  if(delRet.length)resEl=h(React.Fragment,null,resEl,h('div',{className:'mg-card'},h('div',{className:'mg-t'},h('b',null,'Pagos que vuelven'),h('span',null,'La empresa recupera lo mismo al mes siguiente. No suman como gasto.'),h('b',{style:{marginLeft:'auto'}},$$(suma(delRet)))),delRet.map(function(g){return fila(g);})));
  if(delSoc.length)resEl=h(React.Fragment,null,resEl,h('div',{className:'mg-card'},h('div',{className:'mg-t'},h('b',null,'Enviado a Luis Trompiz en '+MESES[+mes.slice(5,7)-1]),h('span',null,'No es gasto de la empresa ni sale de tu sueldo.'),h('b',{style:{marginLeft:'auto'}},$$(suma(delSoc)))),delSoc.map(function(g){return fila(g);})));
  var barra=function(p,col){return h('div',{style:{height:10,borderRadius:8,background:'#ece7d8',overflow:'hidden',margin:'8px 0'}},h('div',{style:{height:'100%',width:Math.min(100,Math.max(0,p))+'%',borderRadius:8,background:col||'linear-gradient(90deg,#d9b553,#ae8829)'}}));};
  var det=function(t,el){return h('details',{style:{marginTop:8}},h('summary',{style:{fontSize:13.5,fontWeight:700,cursor:'pointer',padding:'8px 0'}},t),el);};
  var sg$=function(v){return (v<0?'− ':'')+$$(Math.abs(v));};
  // tabla mes a mes de una cuenta; las últimas `n` columnas llevan color
  var tabla=function(cols,filas,color){return h('div',{style:{overflowX:'auto'}},h('table',{className:'mg-tab'},h('thead',null,h('tr',null,cols.map(function(t){return h('th',{key:t},t);}))),h('tbody',null,filas.map(function(f){return h('tr',{key:f[0]},h('td',null,mesCorto(f[0])),f.slice(1).map(function(v,k){var c=color&&color(k);return h('td',{key:k,style:c?{fontWeight:800,color:v<0?ROJO:v?VERDE:undefined}:null},v?sg$(v):'—');}));}))));};
  var ctaEl=null;if(cuenta){var qd=cuenta.saldo,prov=cuenta.sinS.length||cuenta.sinG.length||cuenta.scT;var nm=function(l){return l.map(function(x){return MESES[+x.m.slice(5,7)-1];}).join(', ').replace(/, ([^,]*)$/,' y $1');};
    var cT=function(k){return cuenta.f.reduce(function(a,x){return a+x[k];},0);},uM=cuenta.f[cuenta.f.length-1],mesU=MESES[+uM.m.slice(5,7)-1],pend=Math.max(0,uM.su-uM.cs),desp=qd-pend;
    var mfM=mf?Math.round(+mf.monto||0):0,mfS=mf?(mf.k==='sueldo'?qd-mfM:qd+mfM):0,inM=function(k,v){setMf(function(x){var o=Object.assign({},x);o[k]=v;return o;});};
    ctaEl=h('div',{className:'mg-card mg-blo',id:'mg-mia',style:{scrollMarginTop:90}},cinta('Mi cuenta con la empresa','Lo que me corresponde menos lo que ya tomé','oro'),
      h('div',{style:{fontSize:13.5,fontWeight:700,color:SUAVE}},(Math.abs(qd)<1000?'Vamos en orden':qd<0?'Le debo a la empresa':'La empresa me debe')+(prov?', con lo anotado hasta hoy':'')),h('div',{className:'mg-n',style:{color:qd<0?ROJO:VERDE,marginBottom:6}},$$(Math.abs(qd))),
      prov?h('div',{style:{padding:'12px 14px',borderRadius:14,background:'#fff6e0',border:'1px solid #e3c26b',fontSize:13.5,lineHeight:1.5,margin:'8px 0'}},h('b',null,'Todavía no es el saldo final'),
        cuenta.scT?h('div',null,cuenta.sc.length+(cuenta.sc.length===1?' transferencia':' transferencias')+' a tu nombre sin anotar: '+$$(cuenta.scT)+'. Clasifícalas en «Salió del banco y no está anotado», en '+cuenta.sc.map(function(m){return MESES[+m.fecha.slice(5,7)-1];}).filter(function(x,i,a){return a.indexOf(x)===i;}).join(' y ')+'.'):null,
        cuenta.sinS.length?h('div',null,'No veo anotado tu sueldo cobrado de '+nm(cuenta.sinS)+'.'):null,cuenta.sinG.length?h('div',null,'Falta la ganancia de '+nm(cuenta.sinG)+': ábrelo una vez en Cierre de mes.'):null):null,
      h('div',{className:'mg-kv'},h('span',null,'Mis sueldos desde '+MESES[+cuenta.f[0].m.slice(5,7)-1]),h('b',null,$$(cT('su')))),h('div',{className:'mg-kv'},h('span',null,'Mi parte de la ganancia'),h('b',null,$$(cT('ga')))),h('div',{className:'mg-kv'},h('span',null,'Lo que ya tomé'),h('b',{style:{color:ROJO}},'− '+$$(cT('ad')+cT('co')))),h('div',{className:'mg-kv'},h('span',null,'Lo que aboné o devolví'),h('b',{style:{color:VERDE}},$$(suma(cuenta.apo)))),
      h('div',{className:'mg-kv t'},h('span',null,'Saldo'),h('b',{style:{color:qd<0?ROJO:VERDE}},sg$(qd))),
      pend>0?h('div',{className:'mg-caja'},h('b',null,'Mi sueldo de '+mesU+': '+$$(uM.su)),uM.cs?', ya cobré '+$$(uM.cs):'',h('br'),uM.ad>0?'Este mes tomé '+$$(uM.ad)+' en adelantos. ':'',desp>=0?'Si cobro '+(uM.cs?'lo que falta':'el sueldo completo')+', quedo con '+$$(desp)+' a favor.':'Si cobro '+(uM.cs?'lo que falta':'el sueldo completo')+', le quedo debiendo '+$$(-desp)+' a la empresa. Mi ganancia de '+mesU+' lo baja cuando cierre el mes, y también puedo abonar.'):null,
      !mf?h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}},btn('Cobrar mi sueldo','oro',function(){abrirMf('sueldo');},{style:{flex:'1 1 150px',minHeight:46}}),btn('Abonar a la empresa','osc',function(){abrirMf('abono');},{style:{flex:'1 1 150px',minHeight:46}})):
      h('div',{className:'mg-caja',id:'mg-form',style:{background:'#fff',border:'1px solid #d9c27a',scrollMarginTop:100}},h('b',{style:{fontSize:15.5}},mf.k==='sueldo'?'Cobrar mi sueldo':'Abonar a la empresa'),h('div',{className:'mg-sub',style:{marginBottom:10}},mf.k==='sueldo'?'Anota aquí el sueldo que te transferiste. El dinero lo mueves tú en el banco.':'Anota aquí lo que le transferiste a la cuenta de la empresa.'),
        h('div',{className:'mg-dos',style:{margin:0}},campo('Monto',h('input',{className:'mg-in',inputMode:'numeric',value:mf.monto?(+mf.monto).toLocaleString('es-CL'):'',onChange:function(e){inM('monto',e.target.value.replace(/[^\d]/g,''));}})),campo('Fecha',h('input',{className:'mg-in',type:'date',max:hoy,value:mf.fecha,onChange:function(e){inM('fecha',e.target.value);}}))),
        mf.k==='sueldo'?campo('Sueldo de',h('select',{className:'mg-in',value:mf.mes,onChange:function(e){inM('mes',e.target.value);}},[0,-1,-2].map(function(i){return mover(hoy.slice(0,7),i);}).map(function(m){return h('option',{key:m,value:m},cap(nomMes(m)));}))):campo('Nota (si quieres)',h('input',{className:'mg-in',value:mf.nota,placeholder:'Abono a la empresa',onChange:function(e){inM('nota',e.target.value);}})),
        mfM?h('div',{style:{marginBottom:10}},'Mi saldo queda en ',h('b',{style:{color:mfS<0?ROJO:VERDE}},sg$(mfS)),mfS<0?': le debo a la empresa.':' a favor.'):null,
        h('div',{style:{display:'flex',gap:8}},btn(busy?'Guardando…':'Guardar','oro',guardarMf,{disabled:busy||!mfM}),btn('Cancelar','',function(){setMf(null);}))),
      det('Ver mes a mes',h(React.Fragment,null,tabla(['Mes','Mi sueldo','Mi ganancia','Adelantos','Ya cobré','Aboné','Del mes','Saldo'],cuenta.f.slice().reverse().map(function(x){return [x.m,x.su,x.ga,-x.ad,-x.co,x.dv,x.d,x.sac];}),function(k){return k>=5;}),h('div',{className:'mg-sub',style:{marginTop:8}},'Mi ganancia es el '+uM.pt+' % del resultado de cada mes terminado en Cierre de mes. «Ya cobré» junta sueldo, ganancia, IVA y otros cobros.'))),
      cuenta.apo.length?det('Ver mis abonos: '+$$(suma(cuenta.apo)),cuenta.apo.slice().reverse().map(function(q){return h('div',{key:q.id,className:'mg-lin',style:{alignItems:'center'}},h('span',null,dm(q.fecha)+' · '+(q.concepto||'')),h('span',{style:{display:'flex',gap:10,alignItems:'center'}},h('b',null,$$(q.monto)),dp&&dp.q===q.id?h(React.Fragment,null,btn('Quitar','mini',function(){quitarCuota(q.id);},{style:{color:ROJO}}),btn('No','mini',function(){setDp(null);})):h('button',{type:'button',className:'mg-link',style:{fontSize:12.5,padding:'4px 0'},onClick:function(){setDp({q:q.id});}},'Quitar')));})):null);}
  var nomL=function(l){return l.map(function(x){return MESES[+x.m.slice(5,7)-1];}).join(', ').replace(/, ([^,]*)$/,' y $1');};
  // cuadro de los dos socios: cuánto le toca a cada uno, cuánto sacó y cuánto falta
  var parEl=null;if(cuenta&&socio){var ini0=cuenta.f[0].m,G={};cuenta.f.forEach(function(x){G[x.m]={m:x.m,a:x.ga,b:x.sg,c:0,d:0};});socio.f.forEach(function(x){if(G[x.m]){G[x.m].c=x.toca;G[x.m].d=x.gp;}});var gl=Object.keys(G).sort().map(function(k){return G[k];}),T=function(k){return gl.reduce(function(a,x){return a+x[k];},0);};
    var A1=T('a'),B1=T('b'),A2=T('c'),B2=T('d'),dif=B1-B2,cj=function(nom,toca,saco){var q=toca-saco;return h('div',null,h('div',{style:{fontWeight:800,fontSize:15}},nom),h('div',{style:{fontSize:12.5,fontWeight:700,color:SUAVE,marginTop:8}},Math.abs(q)<1000?'Al día':q>0?'Se le debe':'Sacó de más'),h('div',{className:'mg-n',style:{color:q<0?ROJO:VERDE}},$$(Math.abs(q))),barra(toca>0?saco/toca*100:0),h('div',{className:'mg-sub'},'Sacó ',h('b',null,$$(saco)),' de ',h('b',null,$$(toca)),toca>0?' ('+Math.round(saco/toca*100)+' %)':''));};
    parEl=h('div',{className:'mg-card mg-blo'},cinta('Ganancia de los socios','Cuánto sacó cada uno desde '+MESES[+ini0.slice(5,7)-1]+', sin contar sueldos ni inversión','osc'),
      h('div',{className:'mg-par'},cj('Luis Di Lello',A1,B1),cj('Luis Trompiz',A2,B2)),
      Math.abs(dif)>=1000?h('div',{className:'mg-caja',style:{marginBottom:0}},dif>0?h(React.Fragment,null,'Yo he sacado ',h('b',null,$$(dif)),' más de ganancia que Luis Trompiz.'):h(React.Fragment,null,'Luis Trompiz ha sacado ',h('b',null,$$(-dif)),' más de ganancia que yo.'),A2-B2>=1000?h(React.Fragment,null,' A él la empresa le debe ',h('b',null,$$(A2-B2)),'.'):null):null,
      det('Ver mes a mes',h(React.Fragment,null,gl.every(function(x){return Math.abs(x.a-x.c)<=1;})?tabla(['Mes','A cada uno','Yo saqué','Él sacó'],gl.slice().reverse().map(function(x){return [x.m,x.a,x.b,x.d];})):tabla(['Mes','Mi parte','Yo saqué','Su parte','Él sacó'],gl.slice().reverse().map(function(x){return [x.m,x.a,x.b,x.c,x.d];})),h('div',{className:'mg-sub',style:{marginTop:8}},'«Yo saqué» es todo lo que tomé en el mes por encima de mi sueldo, menos lo que devolví.'))));}
  var socEl=null;if(socio){var qs=socio.saldo,ct=socio.cta;
    socEl=h('div',{className:'mg-card',id:'mg-soc',style:{scrollMarginTop:90}},h('div',{className:'mg-t'},h('b',null,'Cuenta de Luis Trompiz'),h('span',null,'Su parte de la ganancia y la inversión que se le devuelve')),
      h('div',{className:'mg-res',style:{marginBottom:12}},
        h('div',null,h('div',{style:{fontSize:13.5,fontWeight:700,color:SUAVE}},Math.abs(qs)<1000?'Su ganancia está al día':qs<0?'Ganancia pagada de más':'Ganancia que se le debe'),h('div',{className:'mg-n',style:{color:qs<0?ROJO:VERDE}},$$(Math.abs(qs))),h('div',{className:'mg-sub',style:{margin:'6px 0 12px'}},'Ha recibido '+$$(socio.rec)+' entre ganancia e inversión.')),
        h('div',null,h('div',{style:{fontSize:13.5,fontWeight:700,color:SUAVE}},'Inversión por devolverle'),h('div',{className:'mg-n'},$$(socio.debe)),barra((socio.total-socio.debe)/socio.total*100),h('div',{className:'mg-sub'},'Devuelto '+$$(socio.total-socio.debe)+' de '+$$(socio.total)))),
      ct?h('div',{className:'mg-kv',style:{alignItems:'center'}},h('span',null,'Cuota de '+$$(socio.cuota)+' al mes',h('div',{className:'mg-sub'},ct.n+' cuotas desde '+MESES[+ct.desde.slice(5,7)-1]+' de '+ct.desde.slice(0,4))),ct.falta>0?h('span',{style:{textAlign:'right'}},h('b',{style:{color:ROJO}},'Faltan '+$$(ct.falta)),h('div',{className:'mg-sub'},'para estar al día')):h('span',{className:'mg-pil',style:{background:'#e3f1e6',color:VERDE}},'Al día')):socio.falta>0?h('div',{style:{fontSize:14,marginBottom:10}},'Para completar la cuota de '+MESES[+hoy.slice(5,7)-1]+' de su inversión faltan ',h('b',null,$$(socio.falta)),'.'):null,
      socio.reiT?h('div',{className:'mg-caja'},h('b',null,socio.rei.concepto+': '+$$(socio.reiT)),h('div',{className:'mg-sub',style:{fontSize:13}},socio.reiP.map(function(q){return $$(q.monto)+' el '+dm(q.fecha);}).join(' y ')+'.'),h('div',{style:{margin:'6px 0 8px'}},socio.rei.de_empresa?'Se le devuelve: ya está sumada a su inversión.':'Está aparte. No está sumada a lo que se le devuelve.'),btn(socio.rei.de_empresa?'Dejarla aparte':'Se le devuelve, sumarla','mini',function(){devolverRei(!socio.rei.de_empresa);})):null,
      socio.vacios.length||socio.sinG.length?h('div',{style:{padding:'12px 14px',borderRadius:14,background:'#fff6e0',border:'1px solid #e3c26b',fontSize:13.5,lineHeight:1.5,margin:'10px 0'}},socio.vacios.length?h('div',null,'No hay ningún envío anotado en '+nomL(socio.vacios)+'. Si le pagaste, mándalo por el chat y se reparte solo.'):null,socio.sinG.length?h('div',null,'Falta la ganancia de '+nomL(socio.sinG)+': ábrelo una vez en Cierre de mes.'):null):null,
      det('Ver mes a mes',h(React.Fragment,null,tabla(['Mes','Recibió','A su inversión','Ganancia pagada','Ganancia que le toca','Saldo de ganancia','Inversión por devolver'],socio.f.slice().reverse().map(function(x){return [x.m,x.rec,x.iv,x.gp,x.toca,x.sac,x.debe];}),function(k){return k===4;}),
        h('div',{className:'mg-sub',style:{marginTop:8}},'Cada mes, los primeros '+$$(socio.cuota)+' bajan su inversión y el resto es ganancia. Le toca el '+socio.pt+' % del resultado de cada mes terminado'+(socio.debe>0&&socio.p2!==socio.p1?'; cuando se le devuelva todo el capital pasa al '+socio.p2+' %.':'.')))));}
  var presEl=null;if(prest.length){var pers=prest.map(function(q){return q.x.persona;}).filter(function(x,i,a){return a.indexOf(x)===i;});
    presEl=h(React.Fragment,null,pers.map(function(pe){var ql=prest.filter(function(q){return q.x.persona===pe;}),em=ql.filter(function(q){return q.x.de_empresa;});
      return h('div',{key:pe,className:'mg-card',id:pe===pers[0]?'mg-pre':null,style:{scrollMarginTop:90}},h('div',{className:'mg-t'},h('b',null,'Deuda con '+pe),h('span',null,'Lo que prestó y se le paga mes a mes')),
        h('div',{style:{fontSize:13.5,fontWeight:700,color:SUAVE}},'La empresa le debe'),h('div',{className:'mg-n',style:{marginBottom:6}},$$(em.reduce(function(s,q){return s+q.debe;},0))),
        ql.map(function(q){var ab=dp&&dp.id===q.x.id;return h('div',{key:q.x.id,style:{borderTop:'1px solid rgba(43,46,32,.1)',padding:'14px 0 10px'}},
          h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,flexWrap:'wrap'}},h('div',null,h('b',{style:{fontSize:15}},q.x.concepto),h('div',{className:'mg-sub'},(q.x.de_empresa?'':'Personal, fuera de la empresa · ')+(q.x.cuota?'Cuota de '+$$(q.x.cuota):'Sin cuota fija'))),h('div',{style:{textAlign:'right'}},h('b',{style:{fontSize:17,fontVariantNumeric:'tabular-nums'}},$$(q.debe)),h('div',{className:'mg-sub'},'por pagar'))),
          barra(q.pg/q.x.total*100),h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}},h('span',{className:'mg-sub'},'Pagado '+$$(q.pg)+' de '+$$(q.x.total)),q.cta?h('span',{className:'mg-pil',style:q.cta.falta>0?{background:q.cta.atras>0?'#fbe4e1':'#fff0cf',color:q.cta.atras>0?ROJO:AMB}:{background:'#e3f1e6',color:VERDE}},q.cta.falta>0?(q.cta.atras>0?'Faltan '+$$(q.cta.falta)+' para estar al día':'Falta la cuota de '+MESES[+hoy.slice(5,7)-1]):'Al día. Próxima cuota: '+MESES[+mover(hoy.slice(0,7),1).slice(5,7)-1]):null),
          q.sug.map(function(m){return h('div',{key:m.id,style:{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',marginTop:8,padding:'10px 12px',borderRadius:12,background:'#fff6e0',fontSize:13.5}},h('span',{style:{flex:'1 1 200px'}},'El banco muestra '+$$(m.monto)+' el '+dm(m.fecha)+'. ¿Es la cuota?'),btn('Sí, anotar','mini oro',function(){pagarCuota(q,m.monto,m.fecha,m.id);}));}),
          q.ps.length?h('details',{style:{marginTop:6}},h('summary',{style:{fontSize:13.5,fontWeight:700,cursor:'pointer',padding:'6px 0'}},q.ps.length===1?'Ver el pago':'Ver los '+q.ps.length+' pagos'),q.ps.slice().reverse().map(function(z){return h('div',{key:z.id,className:'mg-lin',style:{alignItems:'center'}},h('span',null,z.fecha.split('-').reverse().join('-')+(z.concepto&&z.concepto!=='Pago'?' · '+z.concepto:'')+(z.movimiento_id?' · en el banco':'')),h('span',{style:{display:'flex',gap:10,alignItems:'center'}},h('b',null,$$(z.monto)),dp&&dp.q===z.id?h(React.Fragment,null,btn('Quitar','mini',function(){quitarCuota(z.id);},{style:{color:ROJO}}),btn('No','mini',function(){setDp(null);})):h('button',{type:'button',className:'mg-link',style:{fontSize:12.5,padding:'4px 0'},onClick:function(){setDp({q:z.id});}},'Quitar')));})):null,
          q.debe>0?(ab?h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginTop:8}},h('input',{className:'mg-in',style:{flex:'1 1 120px',width:'auto'},inputMode:'numeric','aria-label':'Monto',value:dp.monto,onChange:function(e){setDp(Object.assign({},dp,{monto:e.target.value.replace(/[^\d]/g,'')}));}}),h('input',{className:'mg-in',style:{flex:'1 1 150px',width:'auto'},type:'date','aria-label':'Fecha',max:hoy,value:dp.fecha,onChange:function(e){setDp(Object.assign({},dp,{fecha:e.target.value}));}}),btn('Guardar','oro',function(){pagarCuota(q,dp.monto,dp.fecha);}),btn('Cancelar','',function(){setDp(null);})):h('div',{style:{marginTop:8}},btn('Anotar pago','mini',function(){setDp({id:q.x.id,monto:q.x.cuota?String(Math.min(q.debe,Math.round(q.x.cuota))):'',fecha:hoy});}))):h('div',{style:{marginTop:8,fontSize:13.5,fontWeight:800,color:VERDE}},'Pagado completo'));}));}));}
  var bancoEl=(porAnotar.n||porAnotar.reg&&porAnotar.reg.length||porAnotar.ocultos)?h('div',{className:'mg-card'},h('div',{className:'mg-t'},h('b',null,porAnotar.n+porAnotar.reg.length?'Salió del banco y no está anotado':'Todo lo del banco está anotado'),porAnotar.n+porAnotar.reg.length?h('span',null,$$(porAnotar.tot)+' · los pagos a mensajeros y sueldos ya están fuera'):null),
      porAnotar.reg.length?h('div',{className:'mg-g',style:{background:'#f6f3e6',borderRadius:14,padding:'12px 14px',border:'none',marginBottom:6}},h('div',null,h('b',null,'Los reconozco: '+$$(porAnotar.reg.reduce(function(s,x){return s+x.tot;},0))),h('div',{className:'mg-sub'},porAnotar.reg.map(function(x){return x.desc+' '+$$(x.tot)+(x.sug==='socio'?' (tuyo)':'');}).join(' · '))),h('div',{className:'mg-acc'},btn('Anotar todos','osc mini',anotarReconocidos))):null,
      porAnotar.lista.slice(0,mas?999:8).map(function(x){return h('div',{key:x.p,className:'mg-g'},h('div',null,h('b',{style:{fontVariantNumeric:'tabular-nums'}},$$(x.tot)),' '+x.desc,h('div',{className:'mg-sub'},x.movs.length>1?x.movs.length+' cargos: '+x.movs.slice(0,6).map(function(m){return dm(m.fecha)+' '+$$(m.monto);}).join(' · ')+(x.movs.length>6?'…':''):dm(x.movs[0].fecha),x.nota?' · '+x.nota:'',x.desc1?' · Es igual al descuento de '+nomM(x.desc1.men)+' en la semana del '+dm(x.desc1.s)+'.':'')),
        h('div',{className:'mg-acc'},(x.igual||[]).map(function(g){return btn('Es «'+(g.descripcion||'').slice(0,24)+'»','mini',function(){esEste(x,g);},{key:g.id,style:{borderColor:VERDE,color:VERDE}});}),x.desc1?btn('Se lo desconté a '+nomM(x.desc1.men),'mini',function(){decidir(x,'no',null,'descontado');},{style:{borderColor:VERDE,color:VERDE}}):null,
          x.luis?btn('Adelanto','mini',function(){decidir(x,'socio');}):btn('Empresa','mini',function(){decidir(x,'empresa');}),x.luis?btn('Sueldo','mini',function(){decidir(x,'socio','Sueldo Luis');}):btn('Mío','mini',function(){decidir(x,'socio');}),
          btn('Después','mini',function(){decidir(x,'no',null,'despues');}),
          h('select',{key:'o',className:'mg-b mini',value:'',disabled:busy,'aria-label':x.luis?'Otra opción':'No es gasto, elige la razón',style:x.luis?{flex:'0 1 82px',width:82,color:SUAVE}:{flex:'1 1 84px',maxWidth:132,color:SUAVE},onChange:function(e){var v=e.target.value;if(!v)return;if(v.indexOf('no:')===0)decidir(x,'no',null,v.slice(3));else if(v==='empresa')decidir(x,'empresa');else decidir(x,'socio',v);}},
            h('option',{value:''},x.luis?'Otro':'No es gasto'),x.luis?[h('option',{key:1,value:'empresa'},'Gasto de la empresa'),h('option',{key:2,value:'Ganancia Luis'},'Ganancia'),h('option',{key:3,value:'Retiro de IVA'},'Retiro de IVA'),h('option',{key:4,value:'Otro cobro Luis'},'Otro cobro')]:null,
            h('optgroup',{label:'No es gasto porque…'},MOTIVOS.map(function(m){return h('option',{key:m[0],value:'no:'+m[0]},m[1]);})))));}),
      porAnotar.lista.length>8?h('button',{type:'button',className:'mg-link',onClick:function(){setMas(!mas);}},mas?'Ver menos':'Ver los '+(porAnotar.lista.length-8)+' que faltan'):null,
      porAnotar.ocultos?h('div',{style:{marginTop:12,padding:'10px 14px',borderRadius:14,background:'#f6f3e6'}},h('div',{style:{fontWeight:800,fontSize:13.5,marginBottom:2}},'No cuentan como gasto'),
        Object.keys(porAnotar.mot).sort(function(a,b){return (b==='despues')-(a==='despues')||porAnotar.mot[b].tot-porAnotar.mot[a].tot;}).map(function(k){var x=porAnotar.mot[k];return h('div',{key:k,style:{display:'flex',gap:10,alignItems:'baseline',justifyContent:'space-between',fontSize:13,padding:'5px 0'}},h('span',{style:k==='despues'?{color:AMB,fontWeight:800}:null},k==='despues'?'Por aclarar después':nomMotivo(k),h('span',{className:'mg-sub'},' · '+x.n+(x.n===1?' cargo':' cargos'))),h('span',{style:{whiteSpace:'nowrap'}},h('b',{style:{fontVariantNumeric:'tabular-nums'}},$$(x.tot)),' ',h('button',{type:'button',className:'mg-link',disabled:busy,style:{fontSize:12.5,padding:'4px 0 4px 8px'},onClick:function(){volver(x);}},'Revisar')));})):null,
      hayBanco?h('div',{className:'mg-sub',style:{marginTop:8}},'Cartola cargada hasta el '+dm(hayBanco)+'.'):null):
    h('div',{className:'mg-card'},h('div',{className:'mg-t',style:{margin:0}},h('b',null,'Banco'),h('span',null,'No hay cargos por revisar en '+nomMes(mes)+'. '+(hayBanco?'Cartola cargada hasta el '+dm(hayBanco)+'.':'')+' Se sube en Conciliación Bancaria.')));

  var mesesEl=meses.length?h('div',{className:'mg-card'},h('div',{className:'mg-t'},h('b',null,'Mes a mes'),h('span',null,'Toca un mes para verlo')),h('div',{style:{overflowX:'auto'}},h('table',{className:'mg-tab'},h('thead',null,h('tr',null,['Mes','La empresa','Lo mío','Adelantos','Sueldo','Ganancia','IVA y otros'].map(function(x){return h('th',{key:x},x);}))),h('tbody',null,meses.map(function(x){return h('tr',{key:x.m,className:x.m===mes?'on':'',style:{cursor:'pointer'},onClick:function(){setMes(x.m);}},h('td',null,mesCorto(x.m)),[x.e,x.a+x.s+x.g+x.o,x.a,x.s,x.g,x.o].map(function(v,i){return h('td',{key:i,style:i===1?{fontWeight:800}:null},v?$$(v):'—');}));}))))):null;

  var set=function(k){return function(e){var v=e.target.value;setEd(function(x){var o=Object.assign({},x);o[k]=v;return o;});};};
  var mv=ed&&ed.movimiento_id?D.movs.find(function(m){return m.id===ed.movimiento_id;}):null;
  var edEl=ed?h('div',{className:'mg-ov',onClick:function(e){if(e.target===e.currentTarget&&!busy)setEd(null);}},h('div',{className:'mg-mod',role:'dialog','aria-label':'Editar anotación'},
    h('div',{className:'mg-dos',style:{margin:'0 0 14px'}},btn('Empresa',ed.imputacion!=='socio'?'osc':'',function(){setEd(Object.assign({},ed,{imputacion:'empresa',categoria:CATS.indexOf(ed.categoria)>=0?ed.categoria:categoria(ed.descripcion)}));}),btn(ed.categoria===CAT_SOC?'Socio':'Mío',ed.imputacion==='socio'?'oro':'',function(){setEd(Object.assign({},ed,{imputacion:'socio',categoria:catSocio(ed.categoria)?ed.categoria:CAT_ADEL_LUIS}));})),
    campo('Monto',h('input',{className:'mg-in',inputMode:'numeric',value:ed.monto?(+String(ed.monto).replace(/[^\d]/g,'')).toLocaleString('es-CL'):'',onChange:function(e){setEd(Object.assign({},ed,{monto:e.target.value.replace(/[^\d]/g,'')}));}})),campo('Qué fue',h('input',{className:'mg-in',value:ed.descripcion||'',onChange:set('descripcion')})),
    ed.categoria===CAT_MEN?h('div',{className:'mg-sub',style:{marginBottom:12,fontSize:13.5}},h('b',null,'Adelanto a '+nomM(ed.mensajero)),ed.semana_pago?'. Va en el Archivo de Pago de la semana del '+dm(ed.semana_pago)+'.':''):campo(ed.imputacion==='socio'?'Qué es':'Tipo de gasto',h('select',{className:'mg-in',value:ed.categoria,onChange:set('categoria')},(ed.imputacion==='socio'?[CAT_ADEL_LUIS].concat(COBROS,[CAT_SOC]):(CATS.indexOf(ed.categoria)<0?[ed.categoria]:[]).concat(CATS)).map(function(c){return h('option',{key:c,value:c},nomCat(c));}))),
    ed.moneda&&ed.monto_original?h('div',{className:'mg-sub',style:{margin:'-4px 0 12px',fontSize:13.5}},h('b',null,divTxt({orig:ed.monto_original,moneda:ed.moneda})),' a ',h('b',null,cambioTxt((+String(ed.monto).replace(/[^\d]/g,'')||0)/ed.monto_original)),'. Si cambias los pesos, el cambio se recalcula.'):null,
    campo('Por dónde se pagó',h('select',{className:'mg-in',value:ed.medio||'transferencia',onChange:set('medio')},(VIAS.some(function(v){return v[0]===ed.medio;})||!ed.medio?VIAS:VIAS.concat([[ed.medio,cap(ed.medio)]])).map(function(v){return h('option',{key:v[0],value:v[0]},v[1]);}))),
    ed.imputacion==='socio'&&!esCobro(ed)&&ed.categoria!==CAT_SOC?campo('En qué lo usé',h('select',{className:'mg-in',value:rubroDe(ed),onChange:set('rubro')},RUBROS.map(function(c){return h('option',{key:c,value:c},c);}))):null,
    ed.categoria===CAT_SOC?campo('A qué va',h('select',{className:'mg-in',value:ed.rubro||'',onChange:set('rubro')},[['','Repartir solo (primero la cuota de su inversión)'],['Inversión','A bajar su inversión'],['Ganancia','A su ganancia']].map(function(c){return h('option',{key:c[0],value:c[0]},c[1]);}))):null,
    ed.imputacion!=='socio'&&ed.tipo_doc==='factura'?campo('IVA de la factura'+(ed.n_documento&&ed.proveedor!=='Copec'||/^\d{1,10}$/.test(ed.n_documento||'')?' N° '+ed.n_documento:ed.proveedor==='Copec'?' (estimado, cámbialo por el de la factura)':''),h('input',{className:'mg-in',inputMode:'numeric',value:ed.iva!=null&&ed.iva!==''?(+String(ed.iva).replace(/\.\d+$/,'').replace(/[^\d]/g,'')).toLocaleString('es-CL'):'',placeholder:'Se calcula solo',onChange:function(e){setEd(Object.assign({},ed,{iva:e.target.value.replace(/[^\d]/g,'')}));}})):null,
    h('div',{className:'mg-dos',style:{margin:0}},campo('Fecha',h('input',{className:'mg-in',type:'date',value:ed.fecha,onChange:set('fecha')})),campo('Cuenta para',h('select',{className:'mg-in',value:ed.mes_cuenta,onChange:set('mes_cuenta')},[1,0,-1,-2,-3,-4,-5,-6,-7,-8].map(function(i){return mover(hoy.slice(0,7),i);}).concat([ed.mes_cuenta]).filter(function(x,i,a){return a.indexOf(x)===i;}).map(function(m){return h('option',{key:m,value:m},cap(nomMes(m)));})))),
    ed.imputacion!=='socio'?h('label',{style:{display:'flex',gap:8,alignItems:'center',fontSize:14,fontWeight:700,marginBottom:12,cursor:'pointer'}},h('input',{type:'checkbox',checked:!!ed.por_reembolsar,onChange:function(e){setEd(Object.assign({},ed,{por_reembolsar:e.target.checked}));},style:{width:18,height:18}}),'Lo pagué de mi bolsillo'):null,
    h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginBottom:12}},(ed.comprobantes||[]).map(function(q,i){return btn((/\.pdf$/i.test(q)?'Ver PDF ':'Ver foto ')+(i+1),'mini',function(){verFoto(q);},{key:q});}),h('label',{className:'mg-b mini',style:{display:'inline-flex',alignItems:'center'}},'Agregar foto',h('input',{type:'file',accept:'image/*,.pdf',style:{display:'none'},onChange:function(e){fotoEd(e.target.files[0]);e.target.value='';}}))),
    D.correo[ed.id]&&D.correo[ed.id].remitente?h('div',{style:{padding:'10px 12px',borderRadius:12,background:'#f6f1e2',fontSize:13,lineHeight:1.45,marginBottom:12}},h('b',null,'Comprobante del correo'),h('div',{className:'mg-sub'},dm(D.correo[ed.id].fecha)+' · '+(D.correo[ed.id].asunto||'')+' · '+D.correo[ed.id].remitente),h('div',{style:{whiteSpace:'pre-line',overflowWrap:'anywhere',marginTop:4}},D.correo[ed.id].texto),/^https:\/\/mail\.google\.com\//.test(D.correo[ed.id].enlace||'')?h('a',{href:D.correo[ed.id].enlace,target:'_blank',rel:'noopener',style:{display:'inline-block',padding:'8px 0 2px',fontWeight:700,color:'#7a5c12'}},'Abrir el correo original'):null):null,
    ed.movimiento_id?h('div',{style:{padding:'10px 12px',borderRadius:12,background:'#eef4ea',fontSize:13,marginBottom:14}},h('b',null,'En el banco: '),mv?dm(mv.fecha)+' · '+$$(mv.monto)+' · '+bonito(mv.descripcion):'enlazado',' ',h('button',{type:'button',className:'mg-link',style:{fontSize:13,padding:0},onClick:function(){setEd(Object.assign({},ed,{movimiento_id:null,no_enlazar:true}));}},'No es este cargo')):null,
    h('div',{style:{display:'flex',gap:8,justifyContent:'space-between',flexWrap:'wrap'}},btn('Eliminar','',borrarEd,{style:{color:ROJO}}),h('div',{style:{display:'flex',gap:8}},btn('Cancelar','',function(){setEd(null);}),btn(busy?'Guardando…':'Guardar','oro',guardarEd))))):null;

  var tile=function(id,nom,et,v,col){return h('button',{key:id,type:'button',onClick:function(){irC(id);}},h('i',null,nom),h('b',{style:{color:col}},$$(Math.abs(v))),h('span',null,et+' · ver'));};
  var emD=prest.filter(function(q){return q.x.de_empresa;}).reduce(function(s,q){return s+q.debe;},0),atr=prest.some(function(q){return q.cta&&q.cta.atras>0;});
  var tilesEl=cuenta||socio||prest.length?h('div',{className:'mg-tiles'},cuenta?tile('mg-mia','Mi cuenta',Math.abs(cuenta.saldo)<1000?'Vamos en orden':cuenta.saldo<0?'Le debo a la empresa':'La empresa me debe',cuenta.saldo,cuenta.saldo<0?ROJO:VERDE):null,socio?tile('mg-soc','Luis Trompiz',Math.abs(socio.saldo)<1000?'Su ganancia al día':socio.saldo<0?'Pagado de más':'Ganancia que se le debe',socio.saldo,socio.saldo>=1000?ROJO:VERDE):null,prest.length?tile('mg-pre',prest[0].x.persona.split(' ')[0],atr?'Hay cuotas atrasadas':'Préstamo, cuotas al día',emD):null):null;
  return h('div',{className:'mg'},h('style',null,css),cab,secEl,sec==='gastos'?h(React.Fragment,null,tilesEl,chatEl,notasEl,resEl,bancoEl,mesesEl):h(React.Fragment,null,h('div',{className:'mg-res'},parEl,ctaEl),socEl,presEl),edEl,
    des&&!ed?h('div',{className:'mg-des',role:'status'},h('span',null,des.t),btn('Deshacer','mini',async function(){var f=des.f;setDes(null);setBusy(true);try{await f();}catch(e){toast('No se pudo deshacer: '+(e.message||e));}await cargar();setBusy(false);})):null);
}
window.MisGastos=MisGastos;
})();
