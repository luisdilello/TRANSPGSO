// Propuestas comerciales (12-12-2026) — Informes > Propuestas comerciales.
// Se arma la oferta para un posible cliente: servicios que solicita (check) con su valor, retiros (días y horario),
// cobertura por comuna (trabajamos / valor diferencial / no trabajamos; Colina y Padre Hurtado parten como
// diferencial y el valor lo pone quien arma la propuesta) y condiciones. Se guarda en propuestas_comerciales
// y se descarga como documento (PDF/HTML) con el formato de los demás documentos del sistema.
(function(){
var A=window.__app||{};var db=A.db;var h=React.createElement,useState=React.useState,useEffect=React.useEffect,useRef=React.useRef;
var ORO='#c8a84b',TXT='#2b2e20',SUAVE='#7a7d6a',BD='rgba(200,168,75,.3)',VERDE='#2e7d4f',ROJO='#b03030',AMB='#b7791f';
function $$(n){var v=+n||0;return '$'+(Math.round(v*100)/100).toLocaleString('es-CL',{maximumFractionDigits:2});}
function hoy(){return A.fechaHoyCL?A.fechaHoyCL():new Date().toISOString().slice(0,10);}
function dmy(s){return s?String(s).slice(0,10).split('-').reverse().join('-'):'';}
function addD(f,n){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10);}
function cargarDoc(){if(window.__docPDF)return Promise.resolve(window.__docPDF);var ld=window.loadScriptOnce;return ld?ld('doc-pdf','modules/doc-pdf.js').then(function(){return window.__docPDF;}):Promise.reject(new Error('sin cargador'));}

var SECTORES=[['Centro',['Santiago']],
 ['Poniente',['Maipú','Cerrillos','Padre Hurtado','Estación Central','Pudahuel','Lo Prado','Quinta Normal','Cerro Navia','Renca']],
 ['Norte',['Quilicura','Conchalí','Huechuraba','Independencia','Recoleta','Colina','Lampa','Tiltil']],
 ['Oriente',['Providencia','Ñuñoa','Las Condes','Vitacura','Lo Barnechea','La Reina','Peñalolén','Macul']],
 ['Sur-oriente',['La Florida','Puente Alto','Pirque','San José de Maipo']],
 ['Sur',['San Miguel','La Cisterna','San Joaquín','San Ramón','La Granja','Pedro Aguirre Cerda','Lo Espejo','El Bosque','La Pintana','San Bernardo','Calera de Tango','Buin','Paine']],
 ['Rural poniente',['Talagante','Peñaflor','El Monte','Isla de Maipo','Padre Hurtado rural','Melipilla','Curacaví','María Pinto','Alhué','San Pedro']]];
SECTORES[6][1]=SECTORES[6][1].filter(function(c){return c!=='Padre Hurtado rural';});
var NO_DEF={'Lampa':1,'Tiltil':1,'Pirque':1,'San José de Maipo':1,'Calera de Tango':1,'Buin':1,'Paine':1,'Talagante':1,'Peñaflor':1,'El Monte':1,'Isla de Maipo':1,'Melipilla':1,'Curacaví':1,'María Pinto':1,'Alhué':1,'San Pedro':1};
var DIF_DEF={'Colina':1,'Padre Hurtado':1};
var SERV_DEF=[
 {k:'normal',n:'Entrega última milla (paquete normal)',u:'por paquete entregado'},
 {k:'flex',n:'Envíos Flex Mercado Libre',u:'por paquete entregado'},
 {k:'10kg',n:'Paquete grande (más de 10 kg)',u:'por paquete'},
 {k:'18kg',n:'Paquete pesado (más de 18 kg)',u:'por paquete'},
 {k:'retiro',n:'Retiro en bodega del cliente',u:'por retiro'},
 {k:'porcobrar',n:'Cobro contra entrega (Por cobrar)',u:'por paquete cobrado'},
 {k:'retorno',n:'Devolución al cliente (retorno)',u:'por paquete devuelto'},
 {k:'mismodia',n:'Entrega el mismo día',u:'por paquete'}];
var DIAS=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
// 12-12-2026: el documento se puede emitir en español, inglés o chino. Los textos que escribe el usuario
// (condiciones, observaciones, detalle de retiro, entregas, servicios propios) tienen su versión por idioma.
var IDIOMAS=[['es','Español'],['en','English'],['zh','中文']];
var TR={
 es:{tipo:'PROPUESTA COMERCIAL',titulo:'Propuesta comercial',sub:'Servicio de última milla para ',elCliente:'el cliente',
  s1:'Servicios y valores',s2:'Cobertura por comuna',s3:'Retiros y entregas',s4:'Condiciones',s5:'Observaciones',
  servicio:'Servicio',unidad:'Unidad',valor:'Valor',comuna:'Comuna',valorPaq:'Valor por paquete',aConvenir:'A convenir',
  masIva:' + IVA',ivaInc:' IVA incluido',exento:' (exento de IVA)',valores:'Valores',
  normales:'Comunas con tarifa normal',difs:'Comunas con valor diferenciado',sinCob:'Comunas sin cobertura',
  diasRet:'Días de retiro',horRet:'Horario de retiro',hrs:'hrs',detalle:'Detalle',entregas:'Entregas',a:' a ',
  minimo:'Volumen mínimo diario: ',paq:' paquetes',valida:'Propuesta válida por ',diasHasta:' días, hasta el ',
  mCliente:'Cliente',mRut:'RUT',mContacto:'Contacto',mCorreo:'Correo',mTel:'Teléfono',mVol:'Volumen estimado',mVolU:' paquetes diarios',mIni:'Inicio propuesto',
  cierre1:'Quedamos atentos a sus comentarios para ajustar la propuesta a la operación de ',suEmpresa:'su empresa',archivo:'Propuesta_',
  dias:DIAS},
 en:{tipo:'COMMERCIAL PROPOSAL',titulo:'Commercial proposal',sub:'Last-mile delivery service for ',elCliente:'the client',
  s1:'Services and rates',s2:'Coverage by district (comuna)',s3:'Pickups and deliveries',s4:'Terms and conditions',s5:'Remarks',
  servicio:'Service',unidad:'Unit',valor:'Rate',comuna:'District',valorPaq:'Rate per package',aConvenir:'To be agreed',
  masIva:' + VAT',ivaInc:' VAT included',exento:' (VAT exempt)',valores:'Rates in Chilean pesos (CLP)',
  normales:'Districts at the standard rate',difs:'Districts with a special rate',sinCob:'Districts not covered',
  diasRet:'Pickup days',horRet:'Pickup hours',hrs:'',detalle:'Details',entregas:'Deliveries',a:' to ',
  minimo:'Minimum daily volume: ',paq:' packages',valida:'This proposal is valid for ',diasHasta:' days, until ',
  mCliente:'Client',mRut:'Tax ID (RUT)',mContacto:'Contact',mCorreo:'Email',mTel:'Phone',mVol:'Estimated volume',mVolU:' packages per day',mIni:'Proposed start',
  cierre1:'We look forward to your comments to tailor this proposal to the operation of ',suEmpresa:'your company',archivo:'Proposal_',
  dias:['Mon','Tue','Wed','Thu','Fri','Sat','Sun']},
 zh:{tipo:'商务报价',titulo:'商务报价方案',sub:'最后一公里配送服务 — ',elCliente:'贵公司',
  s1:'服务项目及价格',s2:'配送区域（按区 comuna）',s3:'取件及派送',s4:'合作条款',s5:'备注',
  servicio:'服务',unidad:'计价单位',valor:'价格',comuna:'区',valorPaq:'每件价格',aConvenir:'面议',
  masIva:'（不含增值税 IVA）',ivaInc:'（含增值税 IVA）',exento:'（免增值税）',valores:'价格单位：智利比索（CLP）',
  normales:'标准价格配送区域',difs:'特殊价格区域',sinCob:'暂不配送区域',
  diasRet:'取件日',horRet:'取件时间',hrs:'',detalle:'说明',entregas:'派送',a:' 至 ',
  minimo:'每日最低件量：',paq:' 件',valida:'本报价有效期为 ',diasHasta:' 天，截至 ',
  mCliente:'客户',mRut:'税号（RUT）',mContacto:'联系人',mCorreo:'邮箱',mTel:'电话',mVol:'预计件量',mVolU:' 件/天',mIni:'建议开始日期',
  cierre1:'期待您的反馈，我们将根据贵公司的运营情况调整本方案：',suEmpresa:'贵公司',archivo:'Propuesta_',
  dias:['周一','周二','周三','周四','周五','周六','周日']}};
var SERV_TR={
 normal:{en:['Last-mile delivery (standard package)','per delivered package'],zh:['最后一公里派送（普通包裹）','每件（已送达）']},
 flex:{en:['Mercado Libre Flex shipments','per delivered package'],zh:['Mercado Libre Flex 订单','每件（已送达）']},
 '10kg':{en:['Large package (over 10 kg)','per package'],zh:['大件包裹（10 公斤以上）','每件']},
 '18kg':{en:['Heavy package (over 18 kg)','per package'],zh:['重件包裹（18 公斤以上）','每件']},
 retiro:{en:['Pickup at the client\'s warehouse','per pickup'],zh:['上门取件（客户仓库）','每次']},
 porcobrar:{en:['Cash on delivery','per collected package'],zh:['货到付款代收','每件（已代收）']},
 retorno:{en:['Return to client','per returned package'],zh:['退回客户','每件（已退回）']},
 mismodia:{en:['Same-day delivery','per package'],zh:['当日达','每件']}};
var COND_DEF={
 es:'Facturación y pago según lo acordado (semanal o mensual).\nTarifas sujetas a volumen diario mínimo indicado.\nSiniestros (pérdida o daño) se responden hasta el valor declarado del paquete, con respaldo.\nLos paquetes no entregados por causas del destinatario se reprograman o se devuelven al cliente.',
 en:'Invoicing and payment as agreed (weekly or monthly).\nRates are subject to the minimum daily volume indicated.\nLoss or damage is covered up to the declared value of the package, with supporting documents.\nPackages not delivered for reasons attributable to the recipient are rescheduled or returned to the client.',
 zh:'按约定方式开票及付款（每周或每月）。\n以上价格以约定的每日最低件量为前提。\n包裹丢失或损坏按申报价值赔偿，需提供相关凭证。\n因收件人原因未能派送的包裹将改期派送或退回客户。'};
var ENT_DEF={es:'Lunes a sábado, entregas hasta las 21:00 del mismo día del retiro.',en:'Monday to Saturday, deliveries until 9:00 pm on the same day as the pickup.',zh:'周一至周六，取件当天 21:00 前完成派送。'};
function txt(d,k,lg){if(lg==='es')return d[k]==null?'':d[k];var v=d[k+'_'+lg];if(v!=null&&v!=='')return v;return k==='condiciones'?COND_DEF[lg]:k==='entrega'?ENT_DEF[lg]:'';}
function svNombre(s,lg){if(lg==='es')return s.n;if(s.tr&&s.tr[lg]&&s.tr[lg].n)return s.tr[lg].n;var t=SERV_TR[s.k];return t&&t[lg]?t[lg][0]:s.n;}
function svUnidad(s,lg){if(lg==='es')return s.u;if(s.tr&&s.tr[lg]&&s.tr[lg].u)return s.tr[lg].u;var t=SERV_TR[s.k];return t&&t[lg]&&(!s.u||s.u===((SERV_DEF.find(function(x){return x.k===s.k;})||{}).u))?t[lg][1]:(s.u||'');}
var ESTADOS={borrador:['Borrador','#7a7d6a'],enviada:['Enviada','#5b6ee1'],aceptada:['Aceptada',VERDE],rechazada:['Rechazada',ROJO]};
function nueva(){var com={};SECTORES.forEach(function(s){s[1].forEach(function(c){com[c]={e:NO_DEF[c]?'no':(DIF_DEF[c]?'dif':'si'),v:''};});});
  return {cliente:'',rut:'',contacto:'',email:'',telefono:'',rubro:'',fecha:hoy(),validez:30,inicio:'',volumen:'',minimo:'',iva:'mas_iva',
    servicios:SERV_DEF.map(function(s){return {k:s.k,n:s.n,u:s.u,on:s.k==='normal',v:''};}),
    retiro:{dias:[1,1,1,1,1,0,0],desde:'14:00',hasta:'17:00',nota:''},entrega:'Lunes a sábado, entregas hasta las 21:00 del mismo día del retiro.',
    comunas:com,condiciones:COND_DEF.es,notas:'',idioma:'es'};}

var css='.pc-card{background:linear-gradient(180deg,#fffdf7,#fbf6ea);border:1px solid '+BD+';border-radius:16px;padding:14px 16px;margin-bottom:14px;min-width:0;box-shadow:0 14px 30px -24px rgba(43,46,32,.45)}'
 +'.pc-h{font-family:"Bebas Neue",sans-serif;font-size:19px;letter-spacing:1.2px;color:'+TXT+';margin:0 0 10px;display:flex;align-items:center;gap:8px}.pc-h small{font-family:inherit;font-size:11.5px;letter-spacing:0;color:'+SUAVE+';font-weight:500}'
 +'.pc-in{border:1px solid '+BD+';background:#fff;border-radius:9px;padding:7px 9px;font-family:inherit;font-size:13px;color:'+TXT+';width:100%;box-sizing:border-box;min-width:0}.pc-in.n{text-align:right;font-family:"JetBrains Mono",monospace}'
 +'.pc-lb{font-size:10px;font-weight:800;letter-spacing:1.1px;text-transform:uppercase;color:'+SUAVE+';display:block;margin-bottom:4px}'
 +'.pc-g{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr))}'
 +'.pc-btn{border:1px solid '+BD+';background:#fff;color:'+TXT+';border-radius:9px;padding:7px 12px;font-weight:800;font-size:12px;cursor:pointer;font-family:inherit;white-space:nowrap}.pc-btn.g{background:linear-gradient(135deg,#f7dd8c,#d9b553);border-color:'+ORO+';color:#2a2310}'
 +'.pc-sv{display:grid;grid-template-columns:auto 1fr 130px;gap:8px;align-items:center;padding:7px 4px;border-bottom:1px dashed rgba(200,168,75,.25)}'
 +'.pc-chip{border:1px solid;border-radius:999px;padding:4px 10px;font-size:11.5px;font-weight:800;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:6px;background:#fff}'
 +'.pc-lay{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:16px;align-items:start}@media(max-width:980px){.pc-lay{grid-template-columns:minmax(0,1fr)}}';

// ===== Contrato de prestación de servicios (12-12-2026) =====
// Plantilla corregida a partir del contrato de ORTOMED (revisada con Luis): interés máximo convencional, robo
// cubierto solo en custodia del Proveedor, tope en pesos, tramos sin huecos, Colina y Padre Hurtado a precio fijo
// por zona (igual que el sistema), prueba de entrega por registro del sistema, personal del Proveedor, volumen
// mínimo con consecuencia y cláusula de Por cobrar solo si se contrata. Las cláusulas se copian a cada contrato
// y se pueden editar; los datos entre {llaves} se llenan con la propuesta al generar el documento.
var CONTRATO_BASE=[
 {t:'Objeto del Contrato',x:'El Proveedor se compromete a prestar al Cliente el servicio de entrega de paquetería de última milla dentro de la Región Metropolitana de Santiago ("el Servicio"), conforme a las condiciones operativas, cobertura y tarifas detalladas en el Anexo A y a los datos de pago del Anexo B, los cuales forman parte integrante de este contrato.'},
 {t:'Responsabilidades del Proveedor',x:'2.1 Prestar el Servicio con diligencia, profesionalismo y dentro de los plazos operativos acordados.\n2.2 Mantener la confidencialidad de la información del Cliente y de sus destinatarios, no divulgándola a terceros sin autorización escrita.\n2.3 Hacerse responsable de los paquetes desde su retiro en el domicilio del Cliente o su recepción en la bodega del Proveedor, hasta su entrega al destinatario final o su devolución al Cliente.\n2.4 En caso de extravío del paquete, o de robo ocurrido mientras el paquete se encuentra bajo custodia del Proveedor (en bodega o en ruta), reembolsar el valor declarado por el Cliente, con un máximo de {tope} por pieza, previa presentación de los respaldos correspondientes. Dicho monto se descontará de la facturación del período siguiente.\n2.5 El Proveedor no responderá por retrasos causados por circunstancias fuera de su control, tales como condiciones climáticas adversas, cortes de ruta, manifestaciones, accidentes de tránsito o restricciones de la autoridad.'},
 {t:'Responsabilidades del Cliente',x:'3.1 Proporcionar información completa y precisa de cada destinatario: nombre completo, dirección de destino y número de contacto.\n3.2 Entregar las encomiendas correctamente embaladas y etiquetadas al momento del retiro.\n3.3 Solicitar el retiro de carga hasta las {hora_retiro} horas del día de despacho, salvo acuerdo distinto por escrito.\n3.4 Notificar al Proveedor, dentro de los {plazo_reclamo} días corridos siguientes a la fecha de despacho, cualquier reclamo por extravío o daño. Transcurrido dicho plazo no se admitirán reclamos.\n3.5 Pagar oportunamente según las condiciones de la Cláusula 4.'},
 {t:'Precio y Condiciones de Pago',x:'4.1 El Cliente pagará al Proveedor el precio por encomienda indicado en la tabla tarifaria del Anexo A. {iva_txt}\n4.2 La facturación se realizará en forma {facturacion}, consolidando todos los despachos del período.\n4.3 El pago se efectuará mediante transferencia bancaria a la cuenta indicada en el Anexo B, a más tardar el día {dia_pago} del mes siguiente al de la prestación del servicio.\n4.4 El retardo en el pago devengará el interés máximo convencional vigente para operaciones no reajustables, desde la fecha de vencimiento y hasta el pago efectivo. El Proveedor podrá, además, suspender el Servicio mientras persista el incumplimiento e informar la deuda impaga a los registros de morosidad que correspondan.'},
 {t:'Volumen Mínimo',x:'Las tarifas del Anexo A se otorgan considerando un volumen mínimo de {min_diario} paquetes diarios o {min_semanal} paquetes semanales. Cada retiro deberá contar con al menos {min_retiro} encomiendas; si no se alcanza dicha cantidad, se aplicará un cargo adicional de {cobro_min_retiro} neto por ese retiro, además del precio de cada paquete. Si durante un mes calendario el Cliente no alcanza el volumen mínimo, el Proveedor podrá revisar las tarifas conforme a la Cláusula 10.'},
 {t:'Acreditación de la Entrega',x:'La entrega de cada encomienda se acreditará con el registro del sistema de gestión del Proveedor, que incluye fecha y hora, fotografías de la entrega y, cuando corresponda, la ubicación del mensajero. El Cliente podrá consultar el estado de sus envíos y los comprobantes de entrega en el portal de clientes del Proveedor.'},
 {t:'Personal del Proveedor',x:'El Servicio será ejecutado por personal o mensajeros contratados o subcontratados por el Proveedor, quienes no tendrán vínculo laboral ni de subordinación alguno con el Cliente. El Proveedor es el único responsable de las obligaciones laborales, previsionales y tributarias respecto de dicho personal.'},
 {t:'Duración del Contrato',x:'8.1 El presente contrato tendrá una vigencia de {duracion} meses contados desde la fecha de su firma.\n8.2 Al vencimiento se renovará automáticamente por períodos iguales, salvo que cualquiera de las partes notifique por escrito su intención de no renovarlo con al menos {aviso_no_renov} días corridos de anticipación.'},
 {t:'Término Anticipado',x:'9.1 Cualquiera de las partes podrá poner término anticipado al contrato con {aviso_termino} días corridos de aviso previo por escrito, sin expresión de causa.\n9.2 El Proveedor podrá poner término inmediato en caso de: (a) incumplimiento reiterado del pago; (b) fraude o uso indebido del Servicio por parte del Cliente; (c) incumplimiento grave de las obligaciones del Cliente establecidas en la Cláusula 3.\n9.3 El término anticipado no exime al Cliente de pagar los servicios ya prestados a la fecha de término.'},
 {t:'Modificaciones',x:'Cualquier modificación a este contrato deberá constar por escrito y ser suscrita por ambas partes. Sin perjuicio de lo anterior, las modificaciones de tarifas podrán ser comunicadas por el Proveedor por escrito con al menos {aviso_tarifa} días corridos de anticipación; si el Cliente no las acepta, podrá poner término al contrato conforme a la Cláusula 9.1.'},
 {t:'Protección de Datos Personales',x:'El tratamiento de los datos personales de destinatarios y representantes del Cliente se realizará conforme a la legislación chilena vigente sobre protección de datos personales. El Proveedor utilizará dichos datos exclusivamente para la ejecución del Servicio y no los cederá a terceros, salvo exigencia legal. Ambas partes implementarán medidas razonables de seguridad para proteger la información.'},
 {t:'Incumplimiento y Acciones Legales',x:'En caso de incumplimiento de cualquiera de las obligaciones de este contrato, la parte afectada podrá exigir su cumplimiento o la resolución del contrato, en ambos casos con indemnización de perjuicios, sin perjuicio de las demás acciones que le confiera la ley.'},
 {t:'Ley Aplicable y Jurisdicción',x:'Este contrato se rige por las leyes de la República de Chile. Para toda controversia derivada de su interpretación, ejecución o terminación, las partes fijan domicilio en la ciudad de Santiago y se someten a la competencia de sus Tribunales Ordinarios de Justicia.'},
 {t:'Ejemplares',x:'El presente contrato se suscribe en dos ejemplares de igual tenor y valor, quedando uno en poder de cada parte.'}];
var CLAUSULA_PORCOBRAR={t:'Cobro Contra Entrega',x:'Cuando el Cliente solicite el cobro contra entrega ("Por cobrar"), el Proveedor recaudará del destinatario el monto indicado por el Cliente y lo rendirá {rendicion}, descontando, si así se acuerda, las tarifas del servicio. El Proveedor responderá por los montos efectivamente recaudados por su personal.'};
var ANEXO_BASE='2.1 Los retiros de carga se coordinan hasta las {hora_retiro} horas del día de despacho, en los días y horario indicados en este Anexo, salvo acuerdo escrito en contrario.\n2.2 La entrega al destinatario final se realizará a más tardar a las {hora_entrega} horas del mismo día del retiro.\n2.3 Se realizarán hasta {intentos} intentos de entrega sin costo adicional. Si no es posible entregar, el paquete se devuelve al Cliente sin costo.\n2.4 El peso determinante es el peso real del paquete al momento del retiro; en caso de duda prevalece la medición del Proveedor. Paquetes de más de 25 kg o sobredimensionados se cotizan caso a caso antes de aceptar el despacho.\n2.5 El Proveedor se reserva el derecho de rechazar encomiendas que no cumplan los requisitos operativos o que no estén debidamente embaladas y rotuladas.\n2.6 Para mercancías de mayor valor que el tope de responsabilidad, se recomienda contratar un seguro adicional, que el Proveedor puede gestionar con cargo al Cliente. El Proveedor no responde por fuerza mayor, desgaste natural de la mercancía ni daño derivado de un embalaje deficiente.';
var CTR_DEF={representante:'',rut_rep:'',cargo_rep:'Representante legal',domicilio:'',comuna_dom:'',fecha:'',duracion:3,aviso_no_renov:30,aviso_termino:15,dia_pago:4,facturacion:'mensual',tope:38000,plazo_reclamo:30,min_retiro:5,cobro_min_retiro:1190,min_diario:10,min_semanal:60,hora_retiro:'14:00',hora_entrega:'23:00',intentos:2,aviso_tarifa:15,rendicion:'semanalmente mediante transferencia a la cuenta que indique el Cliente'};
function contratoNuevo(d){var c=JSON.parse(JSON.stringify(CTR_DEF));c.fecha=hoy();if(d.minimo)c.min_diario=+d.minimo||c.min_diario;if(d.retiro&&d.retiro.hasta)c.hora_retiro=d.retiro.desde||c.hora_retiro;
  c.clausulas=CONTRATO_BASE.map(function(x){return {t:x.t,x:x.x};});if((d.servicios||[]).some(function(s){return s.on&&s.k==='porcobrar';}))c.clausulas.splice(6,0,{t:CLAUSULA_PORCOBRAR.t,x:CLAUSULA_PORCOBRAR.x});c.anexo=ANEXO_BASE;return c;}
function fechaLarga(f){var M=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];var p=String(f||'').split('-');return p.length===3?(+p[2])+' de '+M[+p[1]-1]+' de '+p[0]:'';}
function netoDe(d,v){if(v===''||v==null)return null;var n=+v;return d.iva==='iva_incluido'?Math.round(n/1.19*100)/100:n;}
function filasTarifa(d){var out=[];(d.servicios||[]).forEach(function(s){if(!s.on)return;out.push({n:s.n,u:s.u||'',neto:netoDe(d,s.v)});});
  Object.keys(d.comunas||{}).forEach(function(c){var x=d.comunas[c];if(x.e==='dif')out.push({n:'Entrega en '+c+' (precio por zona)',u:'por paquete',neto:netoDe(d,x.v)});});return out;}
function varsContrato(d,c,B){var iva=d.iva!=='exento';
  return {cliente:d.cliente||'',rut:d.rut||'',tope:$$(c.tope),hora_retiro:c.hora_retiro,hora_entrega:c.hora_entrega,plazo_reclamo:c.plazo_reclamo,dia_pago:c.dia_pago,facturacion:c.facturacion,
    iva_txt:iva?'Los precios son netos; el Impuesto al Valor Agregado (19%) se agrega en la factura.':'Los precios no están afectos a IVA.',
    min_diario:c.min_diario,min_semanal:c.min_semanal,min_retiro:c.min_retiro,cobro_min_retiro:$$(c.cobro_min_retiro),duracion:c.duracion,aviso_no_renov:c.aviso_no_renov,aviso_termino:c.aviso_termino,aviso_tarifa:c.aviso_tarifa,intentos:c.intentos,rendicion:c.rendicion};}
function rellenar(t,v){return String(t||'').replace(/\{([a-z_]+)\}/g,function(m,k){return v[k]!=null&&v[k]!==''?String(v[k]):m;});}
function contratoHTML(D,d,c,B,folio){var e=D.esc,v=varsContrato(d,c,B),R='text-align:right;font-family:JetBrains Mono,monospace;white-space:nowrap';
  var P=function(t){return String(t).split('\n').filter(function(x){return x.trim();}).map(function(x){return '<p style="margin:0 0 7px;text-align:justify;line-height:1.55">'+e(x.trim())+'</p>';}).join('');};
  var H=function(t){return '<h3 style="font-size:13px;letter-spacing:.6px;text-transform:uppercase;margin:18px 0 8px;color:#2B2E20;border-bottom:1px solid #E8DFC4;padding-bottom:4px">'+e(t)+'</h3>';};
  var partes='<p style="margin:0 0 10px;text-align:justify;line-height:1.6">En Santiago de Chile, a '+e(fechaLarga(c.fecha))+', entre <b>'+e(B.empresa)+'</b>, RUT '+e(B.rut)+', domiciliada en '+e(B.direccion)+', Región Metropolitana, representada por '+e(B.representante)+', RUT '+e(B.rut_representante)+', en su calidad de '+e(B.cargo_representante)+', en adelante "el Proveedor"; y <b>'+e(d.cliente||'________')+'</b>, RUT '+e(d.rut||'________')+', domiciliado en '+e(c.domicilio||'________')+(c.comuna_dom?', comuna de '+e(c.comuna_dom):'')+', representado por '+e(c.representante||'________')+', RUT '+e(c.rut_rep||'________')+', en su calidad de '+e(c.cargo_rep||'representante')+', en adelante "el Cliente"; ambas partes acuerdan celebrar el presente Contrato de Prestación de Servicios, sujeto a las siguientes cláusulas:</p>';
  var cl=(c.clausulas||[]).map(function(x,i){return H('Cláusula '+(i+1)+': '+x.t)+P(rellenar(x.x,v));}).join('');
  var firmas='<table style="width:100%;margin-top:46px;border-collapse:collapse" class="firma"><tr><td style="width:46%;text-align:center;vertical-align:top;padding-top:6px;border-top:1px solid #2B2E20"><b>'+e(B.empresa)+'</b><br>'+e(B.representante)+'<br>RUT '+e(B.rut_representante)+'<br>'+e(B.cargo_representante)+'</td><td></td><td style="width:46%;text-align:center;vertical-align:top;padding-top:6px;border-top:1px solid #2B2E20"><b>'+e(d.cliente||'El Cliente')+'</b><br>'+e(c.representante||'Nombre: ____________')+'<br>RUT '+e(c.rut_rep||'____________')+'<br>'+e(c.cargo_rep||'Cargo: ____________')+'</td></tr></table>';
  var si=[],dif=[],no=[];SECTORES.forEach(function(s){s[1].forEach(function(cn){var x=(d.comunas||{})[cn]||{e:'si'};(x.e==='no'?no:x.e==='dif'?dif:si).push(cn);});});
  var dias=(d.retiro&&d.retiro.dias||[]).map(function(x,i){return x?['lunes','martes','miércoles','jueves','viernes','sábado','domingo'][i]:null;}).filter(Boolean).join(', ');
  var tf=filasTarifa(d);var iva=d.iva!=='exento';
  var tabla='<table class="tabla"><thead><tr><th>Servicio</th><th>Unidad</th><th style="text-align:right">Precio neto</th>'+(iva?'<th style="text-align:right">Total con IVA</th>':'')+'</tr></thead><tbody>'+tf.map(function(r){return '<tr><td><b>'+e(r.n)+'</b></td><td>'+e(r.u)+'</td><td style="'+R+'">'+(r.neto!=null?$$(r.neto):'A negociar')+'</td>'+(iva?'<td style="'+R+'">'+(r.neto!=null?$$(Math.round(r.neto*1.19)):'A negociar')+'</td>':'')+'</tr>';}).join('')+'</tbody></table>';
  var anexoA='<div style="page-break-before:always"></div><h2 style="font-size:17px;margin:0 0 4px;color:#2B2E20">ANEXO A</h2><div style="font-size:12px;color:#6b6b5a;margin-bottom:10px">Condiciones operativas, cobertura y tarifas</div>'
    +H('1. Descripción del Servicio')+P(B.empresa+' presta un servicio de entrega de paquetería de última milla el mismo día del retiro, dentro de la Región Metropolitana de Santiago, sujeto a la disponibilidad operativa y a las condiciones de este Anexo.'+(dias?' Retiros: '+dias+(d.retiro.desde?', entre las '+d.retiro.desde+(d.retiro.hasta?' y las '+d.retiro.hasta:'')+' horas':'')+'.':'')+(d.retiro&&d.retiro.nota?' '+d.retiro.nota:''))
    +H('2. Condiciones Operativas')+P(rellenar(c.anexo,v))
    +H('3. Cobertura Geográfica')+P('Comunas cubiertas a tarifa normal ('+si.length+'): '+si.join(', ')+'.'+(dif.length?'\nComunas cubiertas con precio por zona: '+dif.join(', ')+'.':'')+(no.length?'\nComunas no cubiertas: '+no.join(', ')+'.':''))
    +H('4. Tarifas del Servicio')+tabla+'<p style="font-size:11px;color:#6b6b5a;margin:8px 0 0">'+e(iva?'Precios netos; el IVA (19%) se agrega en la factura.':'Precios no afectos a IVA.')+' Cargo por retiro bajo el mínimo de '+c.min_retiro+' encomiendas: '+$$(c.cobro_min_retiro)+' neto por retiro.</p>';
  var anexoB='<div style="page-break-before:always"></div><h2 style="font-size:17px;margin:0 0 4px;color:#2B2E20">ANEXO B</h2><div style="font-size:12px;color:#6b6b5a;margin-bottom:10px">Datos para transferencia bancaria</div><table class="tabla"><tbody>'
    +[['Empresa',B.empresa],['RUT',B.rut],['Banco',B.banco],['Tipo de cuenta',B.tipo],['N° de cuenta',B.numero],['Correo',B.correo],['Giro',B.giro],['Dirección',B.direccion]].map(function(r){return '<tr><td style="width:38%">'+e(r[0])+'</td><td><b>'+e(r[1]||'')+'</b></td></tr>';}).join('')+'</tbody></table><p style="font-size:11.5px;margin-top:8px">Al transferir, indicar en el comentario el período de servicio que se paga.</p>';
  return D.documentoHTML({tipo:'CONTRATO DE SERVICIOS',folio:folio,fechaDoc:dmy(c.fecha||hoy()),titulo:'Contrato de Prestación de Servicios',subtitulo:'Entrega de paquetería de última milla · '+(d.cliente||''),metaPares:[['Proveedor',B.empresa],['Cliente',d.cliente||'—']],
    cuerpo:partes+cl+firmas+anexoA+anexoB,cierre:'Documento generado desde el sistema de gestión de '+B.empresa+'.',nombreArchivo:'Contrato_'+String(d.cliente||'cliente').replace(/[^A-Za-z0-9]+/g,'_')+'_'+folio});}

function Propuestas(p){
  var toast=p.toast||function(){};
  var _l=useState(null),lista=_l[0],setLista=_l[1];var _s=useState(null),sel=_s[0],setSel=_s[1];var _q=useState(''),q=_q[0],setQ=_q[1];
  var _g=useState(''),guard=_g[0],setGuard=_g[1];var tm=useRef(null);var _b=useState(false),borrar=_b[0],setBorrar=_b[1];
  var esSuper=!!(((window.__app||{}).perfil)||{}).esSuperAdmin;var _v=useState([]),vers=_v[0],setVers=_v[1];var selRef=useRef(null);selRef.current=sel;var versRef=useRef([]);versRef.current=vers;
  useEffect(function(){setVers([]);if(!sel)return;db.from('propuestas_versiones').select('id,n,idioma,datos,creado_por,created_at').eq('propuesta_id',sel.id).order('n',{ascending:false}).then(function(r){setVers(r.data||[]);});},[sel&&sel.id]);
  function guardarVersion(){clearTimeout(tm.current);var S=selRef.current||sel;var n=(versRef.current[0]?versRef.current[0].n:0)+1;var d=S.datos;
    db.from('propuestas_comerciales').update({cliente:d.cliente||'',estado:S.estado,datos:d,updated_at:new Date().toISOString()}).eq('id',S.id).then(function(r0){if(r0.error){toast('No se guardó: '+r0.error.message);return;}
      db.from('propuestas_versiones').insert({propuesta_id:S.id,n:n,idioma:d.idioma||'es',datos:d}).select().single().then(function(r){if(r.error){toast('No se guardó la versión: '+r.error.message);return;}setVers(function(v){return [r.data].concat(v);});setGuard('Guardada versión '+n);toast('Propuesta guardada · versión '+n);});});}
  function cargar(){db.from('propuestas_comerciales').select('*').order('updated_at',{ascending:false}).then(function(r){if(r.error){toast('No se pudieron cargar: '+r.error.message);setLista([]);return;}setLista(r.data||[]);});}
  useEffect(cargar,[]);
  function crear(base){var d=base?JSON.parse(JSON.stringify(base.datos)):nueva();if(base){d.cliente=d.cliente+' (copia)';d.fecha=hoy();}
    db.from('propuestas_comerciales').insert({cliente:d.cliente,estado:'borrador',datos:d}).select().single().then(function(r){if(r.error){toast('No se creó: '+r.error.message);return;}setLista(function(l){return [r.data].concat(l||[]);});setSel(r.data);});}
  function cambiar(fn){setSel(function(o){var n=JSON.parse(JSON.stringify(o));fn(n.datos,n);n.cliente=n.datos.cliente||'';
    clearTimeout(tm.current);setGuard('Guardando…');tm.current=setTimeout(function(){var upd={cliente:n.cliente,estado:n.estado,datos:n.datos,updated_at:new Date().toISOString()};
      db.from('propuestas_comerciales').update(upd).eq('id',n.id).then(function(r){setGuard(r.error?'No se guardó: '+r.error.message:'Guardado');if(!r.error)setLista(function(l){return (l||[]).map(function(x){return x.id===n.id?Object.assign({},x,upd):x;});});});},600);
    return n;});}
  // 12-12-2026: pasar la propuesta aceptada a Gestión Clientes (crea el cliente o actualiza sus tarifas).
  var _pc=useState(false),confCli=_pc[0],setConfCli=_pc[1];
  var _vi=useState('propuesta'),vista=_vi[0],setVista=_vi[1];var _bk=useState(null),banco=_bk[0],setBanco=_bk[1];var _cs=useState(null),cliSis=_cs[0],setCliSis=_cs[1];var _cc=useState(false),confCtr=_cc[0],setConfCtr=_cc[1];
  useEffect(function(){db.from('configuracion').select('valor').eq('clave','datos_bancarios_empresa').maybeSingle().then(function(r){setBanco((r.data&&r.data.valor)||{});});},[]);
  function leerCliSis(){if(!sel)return;var d=sel.datos;var nm=String(d.cliente||'').trim().toUpperCase();if(!nm&&!d.cliente_id){setCliSis(null);return;}
    (d.cliente_id?db.from('clientes').select('*').eq('id',d.cliente_id):db.from('clientes').select('*').ilike('nombre',nm)).limit(1).then(function(r){setCliSis((r.data||[])[0]||null);});}
  useEffect(function(){setCliSis(null);setVista('propuesta');leerCliSis();},[sel&&sel.id]);
  function tarifasCliente(d){var neto=function(v){if(v===''||v==null)return null;var n=+v;return d.iva==='iva_incluido'?Math.round(n/1.19*100)/100:n;};
    var sv={};d.servicios.forEach(function(s){if(s.on)sv[s.k]=neto(s.v);});var c=d.comunas||{};
    var dif=function(n){return c[n]&&c[n].e==='dif'&&c[n].v!==''?neto(c[n].v):null;};
    var dias=d.retiro.dias.map(function(v,i){return v?DIAS[i]:null;}).filter(Boolean).join(', ');
    var o={nombre:String(d.cliente||'').trim().toUpperCase(),tarifa:sv.normal!=null?sv.normal:(sv.flex!=null?sv.flex:0),paga_iva:d.iva!=='exento',activo:true};
    if(sv['10kg']!=null)o.tarifa_10kg=sv['10kg'];if(sv['18kg']!=null)o.tarifa_18kg=sv['18kg'];if(sv.retiro!=null)o.tarifa_colecta=sv.retiro;
    o.tarifa_colina=dif('Colina')!=null?dif('Colina'):(c['Colina']&&c['Colina'].e==='si'?o.tarifa:null);o.tarifa_ph=dif('Padre Hurtado')!=null?dif('Padre Hurtado'):(c['Padre Hurtado']&&c['Padre Hurtado'].e==='si'?o.tarifa:null);if(o.tarifa_colina==null)delete o.tarifa_colina;if(o.tarifa_ph==null)delete o.tarifa_ph;
    if(d.rut)o.rut=d.rut;if(d.email)o.email=d.email;if(d.telefono)o.telefono=d.telefono;if(d.contacto){o.contacto=d.contacto;o.contacto1_nombre=d.contacto;}if(d.email)o.contacto1_correo=d.email;if(d.telefono)o.contacto1_telefono=d.telefono;
    if(d.rubro)o.giro=d.rubro;if(d.volumen)o.volumen_diario=String(d.volumen);o.horario_retiro=(dias?dias+' ':'')+(d.retiro.desde||'')+(d.retiro.hasta?'-'+d.retiro.hasta:'');
    o.obs='Desde propuesta comercial PC-'+String(sel.folio||sel.id).padStart(4,'0')+(d.minimo?' · mínimo diario '+d.minimo:'');return o;}
  function pasarCliente(force,cb){var d=sel.datos;if(!String(d.cliente||'').trim()){toast('Falta el nombre del cliente');return;}
    var o=tarifasCliente(d);if(!o.tarifa){toast('Falta el valor de la entrega normal');return;}
    if(!force){if(!confCli){setConfCli(true);setTimeout(function(){setConfCli(false);},5000);return;}setConfCli(false);}
    db.from('clientes').select('id,nombre').ilike('nombre',o.nombre).limit(1).then(function(r){var ex=(r.data||[])[0];
      var q=ex?db.from('clientes').update(Object.assign({},o,{nombre:ex.nombre})).eq('id',ex.id).select('id').single():db.from('clientes').insert(o).select('id').single();
      return q.then(function(x){if(x.error){toast('No se pudo '+(ex?'actualizar':'crear')+' el cliente: '+x.error.message);return;}
        cambiar(function(y,n){y.cliente_id=x.data.id;y.cliente_en_sistema=new Date().toISOString();if(n.estado!=='aceptada')n.estado='aceptada';});
        toast(ex?'Cliente '+ex.nombre+' actualizado con las tarifas de la propuesta':'Cliente '+o.nombre+' creado en Gestión Clientes');setTimeout(leerCliSis,400);if(cb)cb();});});}
  function confirmarContrato(){var d=sel.datos,c=d.contrato||{};var falta=[];if(!String(d.cliente||'').trim())falta.push('nombre del cliente');if(!d.rut)falta.push('RUT del cliente');if(!c.representante)falta.push('representante');if(!c.rut_rep)falta.push('RUT del representante');if(!c.domicilio)falta.push('domicilio');
    if(!tarifasCliente(d).tarifa)falta.push('valor de la entrega normal');if(falta.length){toast('Falta: '+falta.join(', '));return;}
    if(!confCtr){setConfCtr(true);setTimeout(function(){setConfCtr(false);},5000);return;}setConfCtr(false);
    pasarCliente(true,function(){cambiar(function(y){y.contrato=y.contrato||{};y.contrato.confirmado=new Date().toISOString();y.contrato.confirmado_por=(((window.__app||{}).perfil)||{}).nombre||'';});setTimeout(guardarVersion,900);toast('Contrato confirmado: el cliente quedó en el sistema con los mismos valores');});}
  function eliminar(){if(!borrar){setBorrar(true);setTimeout(function(){setBorrar(false);},4000);return;}setBorrar(false);
    db.from('propuestas_comerciales').delete().eq('id',sel.id).then(function(r){if(r.error){toast('No se eliminó: '+r.error.message);return;}setLista(function(l){return l.filter(function(x){return x.id!==sel.id;});});setSel(null);toast('Propuesta eliminada');});}

  // ---------- documento ----------
  function doc(fmt,dv,verN){var d=dv||sel.datos,lg=d.idioma||'es',T=TR[lg]||TR.es,folio='PC-'+String(sel.folio||sel.id).padStart(4,'0')+(verN?'-v'+verN:'');var w=fmt==='pdf'?window.open('','_blank'):null;
    cargarDoc().then(function(D){var e=D.esc,R='text-align:right;font-family:JetBrains Mono,monospace;white-space:nowrap';
      var ivaTxt=d.iva==='mas_iva'?T.masIva:d.iva==='iva_incluido'?T.ivaInc:T.exento;
      var sv=d.servicios.filter(function(s){return s.on;});
      var tSv='<table class="tabla"><thead><tr><th>'+T.servicio+'</th><th>'+T.unidad+'</th><th style="text-align:right">'+T.valor+'</th></tr></thead><tbody>'+sv.map(function(s){return '<tr><td><b>'+e(svNombre(s,lg))+'</b></td><td>'+e(svUnidad(s,lg)||'')+'</td><td style="'+R+'">'+(s.v!==''?$$(s.v)+e(ivaTxt):T.aConvenir)+'</td></tr>';}).join('')+'</tbody></table>';
      var dif=[],si=[],no=[];SECTORES.forEach(function(s){s[1].forEach(function(c){var x=d.comunas[c]||{e:'si'};if(x.e==='dif')dif.push([c,x.v]);else if(x.e==='no')no.push(c);else si.push(c);});});
      var tDif=dif.length?'<table class="tabla"><thead><tr><th>'+T.comuna+'</th><th style="text-align:right">'+T.valorPaq+'</th></tr></thead><tbody>'+dif.map(function(x){return '<tr><td><b>'+e(x[0])+'</b></td><td style="'+R+'">'+(x[1]!==''?$$(x[1])+e(ivaTxt):T.aConvenir)+'</td></tr>';}).join('')+'</tbody></table>':'';
      var cob='<p style="margin:0 0 8px"><b>'+T.normales+' ('+si.length+'):</b> '+e(si.join(', '))+'.</p>'+(dif.length?'<p style="margin:10px 0 6px"><b>'+T.difs+':</b></p>'+tDif:'')+(no.length?'<p style="margin:12px 0 0;color:#8a1f1f"><b>'+T.sinCob+' ('+no.length+'):</b> '+e(no.join(', '))+'.</p>':'');
      var dias=d.retiro.dias.map(function(v,i){return v?T.dias[i]:null;}).filter(Boolean).join(', ');var rNota=lg==='es'?d.retiro.nota:(d.retiro['nota_'+lg]||''),ent=txt(d,'entrega',lg);
      var hor='<table class="tabla"><tbody><tr><td>'+T.diasRet+'</td><td><b>'+e(dias||T.aConvenir)+'</b></td></tr><tr><td>'+T.horRet+'</td><td><b>'+e((d.retiro.desde||'')+(d.retiro.hasta?T.a+d.retiro.hasta:''))+(T.hrs?' '+T.hrs:'')+'</b></td></tr>'+(rNota?'<tr><td>'+T.detalle+'</td><td>'+e(rNota)+'</td></tr>':'')+(ent?'<tr><td>'+T.entregas+'</td><td>'+e(ent)+'</td></tr>':'')+'</tbody></table>';
      var cond='<ul style="margin:0;padding-left:18px">'+String(txt(d,'condiciones',lg)||'').split('\n').filter(function(x){return x.trim();}).map(function(x){return '<li style="margin:3px 0">'+e(x.trim())+'</li>';}).join('')
        +(d.minimo?'<li style="margin:3px 0">'+T.minimo+'<b>'+e(d.minimo)+T.paq+'</b>.</li>':'')+'<li style="margin:3px 0">'+T.valida+(+d.validez||30)+T.diasHasta+dmy(addD(d.fecha||hoy(),+d.validez||30))+'.</li></ul>';
      var meta=[[T.mCliente,d.cliente||'—']];if(d.rut)meta.push([T.mRut,d.rut]);if(d.contacto)meta.push([T.mContacto,d.contacto]);if(d.email)meta.push([T.mCorreo,d.email]);if(d.telefono)meta.push([T.mTel,d.telefono]);if(d.volumen)meta.push([T.mVol,d.volumen+T.mVolU]);if(d.inicio)meta.push([T.mIni,dmy(d.inicio)]);var notas=txt(d,'notas',lg);
      var nomA=String(d.cliente||'cliente').replace(/[^A-Za-z0-9]+/g,'_');var html=D.conIdioma(lg,function(){var n=0;var cuerpo=D.seccionHTML(++n,T.s1,tSv+'<p style="font-size:11px;color:#6b6b5a;margin:8px 0 0">'+T.valores+e(ivaTxt)+'.</p>')+D.seccionHTML(++n,T.s2,cob)+D.seccionHTML(++n,T.s3,hor)+D.seccionHTML(++n,T.s4,cond)+(notas?D.seccionHTML(++n,T.s5,'<p style="margin:0;white-space:pre-wrap">'+e(notas)+'</p>'):'');
      return D.documentoHTML({tipo:T.tipo,folio:folio,fechaDoc:dmy(d.fecha||hoy()),titulo:T.titulo,subtitulo:T.sub+(d.cliente||T.elCliente),metaPares:meta,cuerpo:cuerpo,
        cierre:T.cierre1+(d.cliente||T.suEmpresa)+(lg==='zh'?'。':'.'),nombreArchivo:T.archivo+nomA+'_'+folio+(lg!=='es'?'_'+lg.toUpperCase():'')});});
      if(fmt==='html'){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download=T.archivo+nomA+'_'+folio+(lg!=='es'?'_'+lg.toUpperCase():'')+'.html';document.body.appendChild(a);a.click();a.remove();return;}
      D.abrir(w,html);}).catch(function(){try{w&&w.close();}catch(x){}toast('No se pudo generar el documento');});}

  // ---------- lista ----------
  if(!sel){var L=(lista||[]).filter(function(x){return !q||String(x.cliente||'').toLowerCase().indexOf(q.toLowerCase())>=0;});
    return h('div',null,h('style',null,css),
      h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:14}},
        h('div',{style:{fontFamily:'Bebas Neue',fontSize:30,letterSpacing:1.5,color:TXT,lineHeight:1}},'PROPUESTAS ',h('span',{style:{color:ORO}},'COMERCIALES')),
        h('input',{className:'pc-in',placeholder:'Buscar cliente…',value:q,onChange:function(e){setQ(e.target.value);},style:{maxWidth:260,marginLeft:'auto'}}),
        h('button',{className:'pc-btn g',onClick:function(){crear(null);}},'+ Nueva propuesta')),
      lista===null?h('div',{className:'pc-card',style:{textAlign:'center',color:SUAVE}},'Cargando…'):
      !L.length?h('div',{className:'pc-card',style:{textAlign:'center',color:SUAVE,padding:30}},lista.length?'Sin resultados':'Todavía no hay propuestas. Crea la primera con "Nueva propuesta".'):
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(min(100%,280px),1fr))',gap:12}},L.map(function(x){var d=x.datos||{};var es=ESTADOS[x.estado]||ESTADOS.borrador;var sv=(d.servicios||[]).filter(function(s){return s.on;});
        var nor=(d.servicios||[]).find(function(s){return s.k==='normal';});
        return h('div',{key:x.id,className:'pc-card',style:{cursor:'pointer',marginBottom:0,borderLeft:'4px solid '+es[1]},onClick:function(){setSel(x);}},
          h('div',{style:{display:'flex',justifyContent:'space-between',gap:8,alignItems:'baseline'}},h('b',{style:{fontSize:15}},x.cliente||'Sin nombre'),h('span',{style:{fontSize:10.5,fontWeight:800,color:es[1]}},es[0].toUpperCase())),
          h('div',{style:{fontSize:11.5,color:SUAVE,marginTop:3}},'PC-'+String(x.folio||x.id).padStart(4,'0')+' · '+dmy(d.fecha)+(d.volumen?' · '+d.volumen+' paq/día':'')),
          h('div',{style:{fontSize:12,marginTop:8}},sv.length+' servicios'+(nor&&nor.v!==''?' · normal '+$$(nor.v):'')));})));}

  // ---------- editor ----------
  var d=sel.datos;var es=ESTADOS[sel.estado]||ESTADOS.borrador;var lg=d.idioma||'es';var suf=lg==='es'?'':'_'+lg;var LGN={es:'español',en:'inglés',zh:'chino'}[lg];
  var campo=function(lb,k,o){o=o||{};return h('label',null,h('span',{className:'pc-lb'},lb),h('input',{className:'pc-in'+(o.n?' n':''),type:o.t||'text',value:d[k]==null?'':d[k],placeholder:o.ph||'',onChange:function(e){var v=e.target.value;cambiar(function(x){x[k]=v;});}}));};
  var num=function(v){return String(v).replace(/[^\d.,]/g,'').replace(',','.');};
  var cont={si:0,dif:0,no:0};Object.keys(d.comunas).forEach(function(c){cont[d.comunas[c].e]=(cont[d.comunas[c].e]||0)+1;});
  var COL={si:[VERDE,'Trabajamos'],dif:[AMB,'Valor diferenciado'],no:[ROJO,'No trabajamos']};
  var sigE={si:'dif',dif:'no',no:'si'};

  var idiomaEl=h('div',{className:'pc-card',style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',padding:'10px 16px'}},h('span',{className:'pc-lb',style:{margin:0}},'Idioma del documento'),
    IDIOMAS.map(function(o){return h('button',{key:o[0],className:'pc-btn'+(lg===o[0]?' g':''),onClick:function(){cambiar(function(x){x.idioma=o[0];});}},o[1]);}),
    lg!=='es'?h('span',{style:{fontSize:11.5,color:SUAVE}},'Los textos fijos salen traducidos. Revisa abajo los nombres de servicios, condiciones y observaciones en '+LGN+'; los valores y comunas son los mismos.'):null);
  var datosCli=h('div',{className:'pc-card'},h('div',{className:'pc-h'},'POSIBLE CLIENTE'),h('div',{className:'pc-g'},
    campo('Nombre del cliente','cliente',{ph:'Empresa o tienda'}),campo('RUT','rut'),campo('Rubro','rubro',{ph:'Ej: e-commerce de ropa'}),campo('Contacto','contacto'),campo('Correo','email'),campo('Teléfono','telefono'),
    campo('Fecha de la propuesta','fecha',{t:'date'}),campo('Válida por (días)','validez',{n:1}),campo('Inicio propuesto','inicio',{t:'date'}),campo('Volumen estimado diario','volumen',{n:1,ph:'paquetes'}),campo('Mínimo diario exigido','minimo',{n:1,ph:'paquetes'})));

  var servicios=h('div',{className:'pc-card'},h('div',{className:'pc-h'},'SERVICIOS QUE SOLICITA',h('small',null,'marca los que necesita y pon su valor')),
    h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginBottom:8}},[['mas_iva','Valores + IVA'],['iva_incluido','IVA incluido'],['exento','Sin IVA']].map(function(o){return h('button',{key:o[0],className:'pc-btn'+(d.iva===o[0]?' g':''),onClick:function(){cambiar(function(x){x.iva=o[0];});}},o[1]);})),
    d.servicios.map(function(s,i){return h('div',{key:s.k+i,className:'pc-sv',style:{opacity:s.on?1:.55}},
      h('input',{type:'checkbox',checked:!!s.on,onChange:function(e){var v=e.target.checked;cambiar(function(x){x.servicios[i].on=v;});},style:{width:17,height:17,accentColor:VERDE,cursor:'pointer'}}),
      h('div',{style:{minWidth:0}},s.custom?h('input',{className:'pc-in',value:s.n,placeholder:'Nombre del servicio',onChange:function(e){var v=e.target.value;cambiar(function(x){x.servicios[i].n=v;});}}):h('b',{style:{fontSize:13}},s.n),
        lg!=='es'?h('input',{className:'pc-in',value:(s.tr&&s.tr[lg]&&s.tr[lg].n)||'',placeholder:svNombre(s,lg)||('Nombre en '+LGN),title:'Nombre en '+LGN+' para el documento',onChange:function(e){var v=e.target.value;cambiar(function(x){var o=x.servicios[i];o.tr=o.tr||{};o.tr[lg]=o.tr[lg]||{};o.tr[lg].n=v;});},style:{marginTop:4,fontSize:12,borderStyle:'dashed'}}):null,
        lg==='es'?h('input',{className:'pc-in',value:s.u||'',placeholder:'unidad (por paquete, por retiro…)',onChange:function(e){var v=e.target.value;cambiar(function(x){x.servicios[i].u=v;});},style:{marginTop:4,fontSize:11.5,padding:'4px 8px',border:'none',background:'transparent',color:SUAVE}})
          :h('input',{className:'pc-in',value:(s.tr&&s.tr[lg]&&s.tr[lg].u)||'',placeholder:svUnidad(s,lg)||'unit',onChange:function(e){var v=e.target.value;cambiar(function(x){var o=x.servicios[i];o.tr=o.tr||{};o.tr[lg]=o.tr[lg]||{};o.tr[lg].u=v;});},style:{marginTop:4,fontSize:11.5,padding:'4px 8px',border:'none',background:'transparent',color:SUAVE}})),
      h('div',{style:{display:'flex',alignItems:'center',gap:4}},h('span',{style:{color:SUAVE}},'$'),h('input',{className:'pc-in n',value:s.v,placeholder:'valor',inputMode:'decimal',onChange:function(e){var v=num(e.target.value);cambiar(function(x){x.servicios[i].v=v;if(v!=='')x.servicios[i].on=true;});}}),
        s.custom?h('button',{className:'pc-btn',style:{padding:'4px 8px',color:ROJO},onClick:function(){cambiar(function(x){x.servicios.splice(i,1);});}},'×'):null));}),
    h('button',{className:'pc-btn',style:{marginTop:10},onClick:function(){cambiar(function(x){x.servicios.push({k:'c'+Date.now(),n:'',u:'por paquete',on:true,v:'',custom:true});});}},'+ Otro servicio'));

  var retiros=h('div',{className:'pc-card'},h('div',{className:'pc-h'},'RETIROS Y ENTREGAS'),
    h('span',{className:'pc-lb'},'Días de retiro'),h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginBottom:10}},DIAS.map(function(n,i){var on=!!d.retiro.dias[i];return h('button',{key:n,className:'pc-btn'+(on?' g':''),onClick:function(){cambiar(function(x){x.retiro.dias[i]=on?0:1;});}},n);})),
    h('div',{className:'pc-g'},h('label',null,h('span',{className:'pc-lb'},'Retiro desde'),h('input',{className:'pc-in',type:'time',value:d.retiro.desde,onChange:function(e){var v=e.target.value;cambiar(function(x){x.retiro.desde=v;});}})),
      h('label',null,h('span',{className:'pc-lb'},'Retiro hasta'),h('input',{className:'pc-in',type:'time',value:d.retiro.hasta,onChange:function(e){var v=e.target.value;cambiar(function(x){x.retiro.hasta=v;});}}))),
    h('label',{style:{display:'block',marginTop:10}},h('span',{className:'pc-lb'},'Detalle del retiro'+(lg!=='es'?' (en '+LGN+')':'')),h('input',{className:'pc-in',value:(lg==='es'?d.retiro.nota:d.retiro['nota'+suf])||'',placeholder:lg==='es'?'Ej: dirección de bodega, quién entrega, si el cliente trae los paquetes':(d.retiro.nota||''),onChange:function(e){var v=e.target.value;cambiar(function(x){x.retiro['nota'+suf]=v;});}})),
    h('label',{style:{display:'block',marginTop:10}},h('span',{className:'pc-lb'},'Entregas'+(lg!=='es'?' (en '+LGN+')':'')),h('input',{className:'pc-in',value:txt(d,'entrega',lg),onChange:function(e){var v=e.target.value;cambiar(function(x){x['entrega'+suf]=v;});}})));

  var comunas=h('div',{className:'pc-card'},h('div',{className:'pc-h'},'COBERTURA POR COMUNA',h('small',null,'toca una comuna para cambiar: trabajamos → valor diferenciado → no trabajamos')),
    h('div',{style:{display:'flex',gap:12,flexWrap:'wrap',fontSize:12,marginBottom:10}},Object.keys(COL).map(function(k){return h('span',{key:k,style:{display:'inline-flex',alignItems:'center',gap:6,fontWeight:800,color:COL[k][0]}},h('i',{style:{width:10,height:10,borderRadius:3,background:COL[k][0],display:'inline-block'}}),COL[k][1]+' · '+(cont[k]||0));})),
    SECTORES.map(function(s){return h('div',{key:s[0],style:{marginBottom:10}},h('div',{className:'pc-lb'},s[0]),h('div',{style:{display:'flex',flexWrap:'wrap',gap:6}},s[1].map(function(c){var x=d.comunas[c]||{e:'si',v:''};var col=COL[x.e][0];
      return h('span',{key:c,className:'pc-chip',style:{borderColor:col+'88',color:col,background:x.e==='si'?'#f1f8f3':x.e==='dif'?'#fdf6e7':'#fbeeee'}},
        h('span',{onClick:function(){cambiar(function(y){y.comunas[c]=y.comunas[c]||{e:'si',v:''};y.comunas[c].e=sigE[y.comunas[c].e];});},title:COL[x.e][1]+' (clic para cambiar)',style:{textDecoration:x.e==='no'?'line-through':'none'}},c),
        x.e==='dif'?h('input',{value:x.v,placeholder:'valor',inputMode:'decimal',onClick:function(e){e.stopPropagation();},onChange:function(e){var v=num(e.target.value);cambiar(function(y){y.comunas[c].v=v;});},style:{width:70,border:'1px solid '+col+'66',borderRadius:6,padding:'1px 5px',fontFamily:'JetBrains Mono,monospace',fontSize:11.5,textAlign:'right',color:TXT}}):null);})));}));

  var condic=h('div',{className:'pc-card'},h('div',{className:'pc-h'},'CONDICIONES Y OBSERVACIONES'),
    h('span',{className:'pc-lb'},'Condiciones en '+LGN+' (una por línea, salen como lista en el documento)'),h('textarea',{className:'pc-in',rows:5,value:txt(d,'condiciones',lg),onChange:function(e){var v=e.target.value;cambiar(function(x){x['condiciones'+suf]=v;});}}),
    h('span',{className:'pc-lb',style:{marginTop:10}},'Observaciones en '+LGN),h('textarea',{className:'pc-in',rows:3,value:txt(d,'notas',lg),placeholder:lg==='es'?'Notas para el cliente':(d.notas||'Notas para el cliente'),onChange:function(e){var v=e.target.value;cambiar(function(x){x['notas'+suf]=v;});}}));

  var svOn=d.servicios.filter(function(s){return s.on;});var faltan=svOn.filter(function(s){return s.v==='';}).length+Object.keys(d.comunas).filter(function(c){return d.comunas[c].e==='dif'&&d.comunas[c].v==='';}).length;
  var lado=h('div',{style:{position:'sticky',top:12}},h('div',{className:'pc-card',style:{background:'radial-gradient(120% 140% at 0% 0%,#3a3f2c,#1c1f15 60%)',color:'#f3ecd6',border:'none'}},
    h('div',{style:{fontSize:10,letterSpacing:1.4,fontWeight:800,opacity:.65}},'PC-'+String(sel.folio||sel.id).padStart(4,'0')),
    h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,letterSpacing:1,color:'#e8c766',lineHeight:1.1,margin:'2px 0 8px'}},d.cliente||'Sin nombre'),
    h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginBottom:12}},Object.keys(ESTADOS).map(function(k){var on=sel.estado===k;return h('button',{key:k,onClick:function(){cambiar(function(x,n){n.estado=k;});},style:{border:'1px solid '+ESTADOS[k][1],background:on?ESTADOS[k][1]:'transparent',color:on?'#fff':'#f3ecd6',borderRadius:999,padding:'3px 10px',fontSize:11,fontWeight:800,cursor:'pointer',fontFamily:'inherit'}},ESTADOS[k][0]);})),
    svOn.map(function(s){return h('div',{key:s.k,style:{display:'flex',justifyContent:'space-between',gap:8,fontSize:12.5,padding:'3px 0',borderBottom:'1px dashed rgba(232,199,102,.18)'}},h('span',{style:{minWidth:0}},s.n||'Servicio'),h('b',{style:{fontFamily:'JetBrains Mono,monospace',color:s.v===''?'#ffb4a8':'#f3ecd6'}},s.v===''?'falta':$$(s.v)));}),
    Object.keys(d.comunas).filter(function(c){return d.comunas[c].e==='dif';}).map(function(c){var v=d.comunas[c].v;return h('div',{key:c,style:{display:'flex',justifyContent:'space-between',fontSize:12.5,padding:'3px 0',color:'#ffd98a'}},h('span',null,c),h('b',{style:{fontFamily:'JetBrains Mono,monospace'}},v===''?'falta':$$(v)));}),
    h('div',{style:{fontSize:11.5,marginTop:10,opacity:.8}},cont.si+' comunas normales · '+cont.dif+' diferenciadas · '+cont.no+' sin cobertura'),
    h('div',{style:{fontSize:11.5,marginTop:4,opacity:.8}},'Valores '+(d.iva==='mas_iva'?'+ IVA':d.iva==='iva_incluido'?'con IVA incluido':'sin IVA')),
    faltan?h('div',{style:{fontSize:12,marginTop:10,color:'#ffb4a8',fontWeight:800}},faltan+' valor(es) por completar'):null,
    h('div',{style:{fontSize:11.5,marginTop:4,opacity:.8}},'Documento en '+LGN),
    (function(){var o=tarifasCliente(d);return h('div',{style:{marginTop:14,padding:'10px 12px',borderRadius:12,background:'rgba(126,224,173,.08)',border:'1px solid rgba(126,224,173,.35)'}},
      h('div',{style:{fontSize:10,letterSpacing:1.4,fontWeight:800,color:'#7ee0ad',marginBottom:6}},d.cliente_id?'YA ES CLIENTE':'PASAR A CLIENTE'),
      h('div',{style:{fontSize:11.5,opacity:.85,lineHeight:1.45}},'Tarifa '+(o.tarifa?$$(o.tarifa):'—')+(o.tarifa_10kg!=null?' · +10kg '+$$(o.tarifa_10kg):'')+(o.tarifa_18kg!=null?' · +18kg '+$$(o.tarifa_18kg):'')+(o.tarifa_colina!=null?' · Colina '+$$(o.tarifa_colina):'')+(o.tarifa_ph!=null?' · PH '+$$(o.tarifa_ph):'')+' · '+(o.paga_iva?'con IVA':'sin IVA')+(d.iva==='iva_incluido'?' (valores pasados a neto)':'')),
      h('button',{className:'pc-btn',onClick:pasarCliente,style:{marginTop:8,background:confCli?'#2e7d4f':'#fff',color:confCli?'#fff':TXT,borderColor:'#2e7d4f'}},confCli?'Confirmar: '+(d.cliente_id?'actualizar tarifas':'crear cliente'):(d.cliente_id?'Actualizar tarifas del cliente':'Crear cliente en el sistema')));})(),
    h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:14}},h('button',{className:'pc-btn g',onClick:guardarVersion,title:'Guarda esta propuesta como una versión (queda en el historial)'},'Guardar'),h('button',{className:'pc-btn',onClick:function(){doc('pdf');}},'Ver / PDF'),h('button',{className:'pc-btn',onClick:function(){doc('html');}},'HTML'),h('button',{className:'pc-btn',onClick:function(){crear(sel);}},'Duplicar'),
      esSuper?h('button',{className:'pc-btn',onClick:eliminar,style:{color:borrar?'#fff':ROJO,background:borrar?ROJO:'#fff',borderColor:ROJO}},borrar?'Confirmar eliminar':'Eliminar'):null),
    h('div',{style:{marginTop:14,borderTop:'1px solid rgba(232,199,102,.2)',paddingTop:10}},h('div',{style:{fontSize:10,letterSpacing:1.4,fontWeight:800,opacity:.65,marginBottom:6}},'VERSIONES GUARDADAS ('+vers.length+')'),
      vers.length?vers.map(function(v){var f=new Date(v.created_at);return h('div',{key:v.id,style:{display:'flex',alignItems:'center',gap:8,fontSize:12,padding:'4px 0',borderBottom:'1px dashed rgba(232,199,102,.15)'}},
        h('b',{style:{color:'#e8c766',minWidth:26}},'v'+v.n),h('span',{style:{flex:1,minWidth:0,opacity:.85}},f.toLocaleDateString('es-CL')+' '+f.toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'})+' · '+({es:'ES',en:'EN',zh:'中文'}[v.idioma]||v.idioma)),
        h('button',{onClick:function(){doc('pdf',v.datos,v.n);},style:{border:'1px solid rgba(232,199,102,.5)',background:'transparent',color:'#f3ecd6',borderRadius:7,padding:'2px 8px',fontSize:11,cursor:'pointer',fontFamily:'inherit'}},'Ver'));}):h('div',{style:{fontSize:11.5,opacity:.65}},'Aprieta Guardar para dejar una versión en el historial (por ejemplo, la que envías al cliente).'))));

  // ---------- contrato ----------
  var ctr=d.contrato;var folioC='CT-'+String(sel.folio||sel.id).padStart(4,'0');
  function setC(k,v){cambiar(function(x){x.contrato=x.contrato||contratoNuevo(x);x.contrato[k]=v;});}
  var cTar=tarifasCliente(d);var CAMPOS=[['tarifa','Entrega normal'],['tarifa_10kg','Más de 10 kg'],['tarifa_18kg','Más de 18 kg'],['tarifa_colina','Colina'],['tarifa_ph','Padre Hurtado'],['tarifa_colecta','Retiro'],['paga_iva','Paga IVA']];
  var difs=cliSis?CAMPOS.filter(function(f){if(cTar[f[0]]==null)return false;var a=cTar[f[0]],b=cliSis[f[0]];return f[0]==='paga_iva'?!!a!==!!b:Math.abs((+a||0)-(+b||0))>0.009;}):[];
  var vistaContrato=function(){if(!ctr)return h('div',{className:'pc-card',style:{textAlign:'center',padding:30}},h('div',{style:{fontSize:13,color:SUAVE,marginBottom:12}},'Arma el contrato con los datos y valores de esta propuesta. Las cláusulas quedan editables.'),h('button',{className:'pc-btn g',onClick:function(){cambiar(function(x){x.contrato=contratoNuevo(x);});}},'Crear contrato'));
    var c=ctr,cf=function(lb,k,o){o=o||{};return h('label',null,h('span',{className:'pc-lb'},lb),h('input',{className:'pc-in'+(o.n?' n':''),type:o.t||'text',value:c[k]==null?'':c[k],placeholder:o.ph||'',disabled:!!c.confirmado&&o.bloq,onChange:function(e){var v=o.n?e.target.value.replace(/[^\d]/g,''):e.target.value;setC(k,o.n&&v!==''?+v:v);}}));};
    return h('div',null,
      c.confirmado?h('div',{className:'pc-card',style:{background:'#eef8f1',borderColor:'#9fd3b2'}},h('b',{style:{color:VERDE}},'Contrato confirmado el '+dmy(String(c.confirmado).slice(0,10))+(c.confirmado_por?' por '+c.confirmado_por:'')),h('div',{style:{fontSize:12,color:SUAVE,marginTop:3}},'Los valores del contrato se cargaron al cliente en el sistema. Si cambias valores en la propuesta, vuelve a confirmar para actualizarlo.')):null,
      cliSis||c.confirmado?h('div',{className:'pc-card',style:{borderColor:difs.length?'#e7a9a9':'#9fd3b2',background:difs.length?'#fdf1f1':'#f3faf5'}},h('div',{className:'pc-h'},'VALORES CONTRATO VS SISTEMA',h('small',null,cliSis?'cliente '+cliSis.nombre:'cliente aún no creado')),
        h('table',{style:{width:'100%',borderCollapse:'collapse',fontSize:12.5}},h('tbody',null,CAMPOS.filter(function(f){return cTar[f[0]]!=null;}).map(function(f){var a=cTar[f[0]],b=cliSis?cliSis[f[0]]:null;var ok=cliSis&&difs.indexOf(f)<0;
          return h('tr',{key:f[0],style:{borderBottom:'1px dashed rgba(0,0,0,.08)'}},h('td',{style:{padding:'4px 6px'}},f[1]),h('td',{style:{padding:'4px 6px',textAlign:'right',fontFamily:'JetBrains Mono,monospace'}},f[0]==='paga_iva'?(a?'Sí':'No'):$$(a)),h('td',{style:{padding:'4px 6px',textAlign:'right',fontFamily:'JetBrains Mono,monospace',color:ok?VERDE:ROJO}},cliSis?(f[0]==='paga_iva'?(b?'Sí':'No'):$$(b)):'—'),h('td',{style:{padding:'4px 6px',fontWeight:800,color:ok?VERDE:ROJO,fontSize:11}},cliSis?(ok?'Igual':'Distinto'):''));}))),
        difs.length?h('div',{style:{fontSize:12,color:ROJO,fontWeight:800,marginTop:6}},difs.length+' valor(es) distintos: al confirmar el contrato el sistema queda igual al contrato.'):null):null,
      h('div',{className:'pc-card'},h('div',{className:'pc-h'},'PARTES Y DATOS DEL CONTRATO'),h('div',{className:'pc-g'},
        h('label',null,h('span',{className:'pc-lb'},'Cliente (razón social)'),h('input',{className:'pc-in',value:d.cliente||'',onChange:function(e){var v=e.target.value;cambiar(function(x){x.cliente=v;});}})),
        h('label',null,h('span',{className:'pc-lb'},'RUT del cliente'),h('input',{className:'pc-in',value:d.rut||'',placeholder:'Ej: 76.123.456-7',style:!d.rut?{borderColor:ROJO}:null,onChange:function(e){var v=e.target.value;cambiar(function(x){x.rut=v;});}})),
        cf('Fecha del contrato','fecha',{t:'date'}),cf('Representante del cliente','representante'),cf('RUT del representante','rut_rep'),cf('Cargo','cargo_rep'),cf('Domicilio del cliente','domicilio',{ph:'Calle, número, oficina'}),cf('Comuna del domicilio','comuna_dom')),
        h('div',{style:{fontSize:11.5,color:SUAVE,marginTop:8}},'El nombre y RUT del cliente son los mismos de la propuesta: si los cambias aquí, cambian allá también.')),
      h('div',{className:'pc-card'},h('div',{className:'pc-h'},'CONDICIONES',h('small',null,'cambian los textos de las cláusulas donde aparecen')),h('div',{className:'pc-g'},
        cf('Duración (meses)','duracion',{n:1}),cf('Aviso de no renovación (días)','aviso_no_renov',{n:1}),cf('Aviso de término (días)','aviso_termino',{n:1}),cf('Aviso cambio de tarifa (días)','aviso_tarifa',{n:1}),
        cf('Facturación','facturacion',{ph:'mensual / semanal'}),cf('Día de pago (mes siguiente)','dia_pago',{n:1}),cf('Tope por pieza perdida ($)','tope',{n:1}),cf('Plazo de reclamo (días)','plazo_reclamo',{n:1}),
        cf('Mínimo diario (paquetes)','min_diario',{n:1}),cf('Mínimo semanal (paquetes)','min_semanal',{n:1}),cf('Mínimo por retiro (paquetes)','min_retiro',{n:1}),cf('Cargo retiro bajo mínimo ($)','cobro_min_retiro',{n:1}),
        cf('Solicitar retiro hasta','hora_retiro',{t:'time'}),cf('Entregar hasta','hora_entrega',{t:'time'}),cf('Intentos de entrega','intentos',{n:1}))),
      h('div',{className:'pc-card'},h('div',{className:'pc-h'},'CLÁUSULAS',h('small',null,'editables · lo que va entre {llaves} se llena solo')),
        (c.clausulas||[]).map(function(x,i){return h('div',{key:i,style:{marginBottom:12,paddingBottom:10,borderBottom:'1px dashed rgba(200,168,75,.3)'}},
          h('div',{style:{display:'flex',gap:8,alignItems:'center',marginBottom:5}},h('b',{style:{fontSize:12,color:SUAVE,minWidth:72}},'Cláusula '+(i+1)),h('input',{className:'pc-in',value:x.t,onChange:function(e){var v=e.target.value;cambiar(function(y){y.contrato.clausulas[i].t=v;});},style:{fontWeight:800}}),
            (function(){var base=CONTRATO_BASE.find(function(b){return b.t===x.t;})||(x.t===CLAUSULA_PORCOBRAR.t?CLAUSULA_PORCOBRAR:null);return base&&base.x!==x.x?h('button',{className:'pc-btn',style:{padding:'4px 8px',fontSize:11},title:'Volver al texto base',onClick:function(){cambiar(function(y){y.contrato.clausulas[i].x=base.x;});}},'Texto base'):null;})(),
            h('button',{className:'pc-btn',style:{padding:'4px 8px',color:ROJO},title:'Quitar cláusula',onClick:function(){cambiar(function(y){y.contrato.clausulas.splice(i,1);});}},'×')),
          h('textarea',{className:'pc-in',rows:Math.min(10,Math.max(3,Math.ceil(String(x.x).length/120)+String(x.x).split('\n').length)),value:x.x,onChange:function(e){var v=e.target.value;cambiar(function(y){y.contrato.clausulas[i].x=v;});}}));}),
        h('button',{className:'pc-btn',onClick:function(){cambiar(function(y){y.contrato.clausulas.push({t:'Nueva cláusula',x:''});});}},'+ Agregar cláusula')),
      h('div',{className:'pc-card'},h('div',{className:'pc-h'},'ANEXO A · CONDICIONES OPERATIVAS',h('small',null,'la cobertura y la tabla de tarifas salen de la propuesta')),
        h('textarea',{className:'pc-in',rows:9,value:c.anexo,onChange:function(e){setC('anexo',e.target.value);}}),
        h('div',{style:{fontSize:12,marginTop:10}},h('b',null,'Tarifas que irán en el contrato (netas): '),filasTarifa(d).map(function(r){return r.n+' '+(r.neto!=null?$$(r.neto):'a negociar');}).join(' · '))));};
  function docContrato(fmt,dv){var dd=dv||d,c=dd.contrato;if(!c){toast('Primero crea el contrato');return;}var w=fmt==='pdf'?window.open('','_blank'):null;
    cargarDoc().then(function(D){var html=contratoHTML(D,dd,c,banco||{},folioC);if(fmt==='html'){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download='Contrato_'+String(dd.cliente||'cliente').replace(/[^A-Za-z0-9]+/g,'_')+'_'+folioC+'.html';document.body.appendChild(a);a.click();a.remove();return;}D.abrir(w,html);}).catch(function(){try{w&&w.close();}catch(x){}toast('No se pudo generar el contrato');});}
  var ladoContrato=h('div',{style:{position:'sticky',top:12}},h('div',{className:'pc-card',style:{background:'radial-gradient(120% 140% at 0% 0%,#3a3f2c,#1c1f15 60%)',color:'#f3ecd6',border:'none'}},
    h('div',{style:{fontSize:10,letterSpacing:1.4,fontWeight:800,opacity:.65}},folioC),h('div',{style:{fontFamily:'Bebas Neue',fontSize:24,letterSpacing:1,color:'#e8c766',lineHeight:1.1,margin:'2px 0 8px'}},'Contrato · '+(d.cliente||'Sin nombre')),
    ctr?h('div',{style:{fontSize:12,opacity:.85,lineHeight:1.5}},(ctr.clausulas||[]).length+' cláusulas · '+ctr.duracion+' meses · pago día '+ctr.dia_pago,h('br'),ctr.confirmado?'Confirmado el '+dmy(String(ctr.confirmado).slice(0,10)):'Sin confirmar'):h('div',{style:{fontSize:12,opacity:.7}},'Todavía no hay contrato.'),
    ctr?h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:14}},h('button',{className:'pc-btn g',onClick:function(){docContrato('pdf');}},'Ver / PDF'),h('button',{className:'pc-btn',onClick:function(){docContrato('html');}},'HTML'),h('button',{className:'pc-btn',onClick:guardarVersion},'Guardar')):null,
    ctr?h('button',{className:'pc-btn',onClick:confirmarContrato,style:{marginTop:12,width:'100%',background:confCtr?VERDE:'#fff',color:confCtr?'#fff':TXT,borderColor:VERDE}},confCtr?'Confirmar: cargar valores al sistema':(ctr.confirmado?'Volver a confirmar contrato':'Confirmar contrato')):null,
    ctr?h('div',{style:{fontSize:11,opacity:.65,marginTop:8,lineHeight:1.45}},'Al confirmar, el cliente se crea o actualiza en Gestión Clientes con los mismos valores del contrato y se guarda una versión.'):null,
    vers.some(function(v){return v.datos&&v.datos.contrato;})?h('div',{style:{marginTop:14,borderTop:'1px solid rgba(232,199,102,.2)',paddingTop:10}},h('div',{style:{fontSize:10,letterSpacing:1.4,fontWeight:800,opacity:.65,marginBottom:6}},'VERSIONES CON CONTRATO'),
      vers.filter(function(v){return v.datos&&v.datos.contrato;}).map(function(v){var f=new Date(v.created_at);return h('div',{key:v.id,style:{display:'flex',alignItems:'center',gap:8,fontSize:12,padding:'4px 0'}},h('b',{style:{color:'#e8c766',minWidth:26}},'v'+v.n),h('span',{style:{flex:1,opacity:.85}},f.toLocaleDateString('es-CL')+(v.datos.contrato.confirmado?' · confirmado':'')),h('button',{onClick:function(){docContrato('pdf',v.datos);},style:{border:'1px solid rgba(232,199,102,.5)',background:'transparent',color:'#f3ecd6',borderRadius:7,padding:'2px 8px',fontSize:11,cursor:'pointer',fontFamily:'inherit'}},'Ver'));})):null));
  var tabs=h('div',{style:{display:'flex',gap:4,background:'#2b2e20',borderRadius:10,padding:4}},[['propuesta','Propuesta'],['contrato','Contrato']].map(function(t){var on=vista===t[0];return h('button',{key:t[0],onClick:function(){setVista(t[0]);if(t[0]==='contrato')leerCliSis();},style:{border:'none',borderRadius:7,padding:'6px 14px',fontWeight:800,fontSize:11.5,letterSpacing:.8,textTransform:'uppercase',cursor:'pointer',fontFamily:'inherit',background:on?'linear-gradient(135deg,#f7dd8c,#d9b553)':'transparent',color:on?'#2a2310':'rgba(255,255,255,.6)'}},t[1]);}));
  return h('div',null,h('style',null,css),
    h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:14}},
      h('button',{className:'pc-btn',onClick:function(){setSel(null);cargar();}},'‹ Propuestas'),tabs,
      h('div',{style:{fontFamily:'Bebas Neue',fontSize:26,letterSpacing:1.3,color:TXT}},'PROPUESTA ',h('span',{style:{color:ORO}},'COMERCIAL')),
      h('span',{style:{fontSize:11.5,color:SUAVE,marginLeft:'auto'}},guard)),
    vista==='contrato'?h('div',{className:'pc-lay'},h('div',{style:{minWidth:0}},vistaContrato()),ladoContrato):
    h('div',{className:'pc-lay'},h('div',{style:{minWidth:0}},idiomaEl,datosCli,servicios,comunas,retiros,condic),lado));
}
window.Propuestas=Propuestas;
})();
