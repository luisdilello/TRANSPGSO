// Campos y documentos de la ficha de nuevos ingresos (30-12-2026). Lo usan la página pública (ingreso.html) y el
// panel (modules/ingresos.js). Si se agrega un campo, hay que agregarlo también en supabase/functions/ingreso.
(function(){
var MOTOR=function(d){return !!d.vehiculo&&d.vehiculo!=='Bicicleta';};
var FACT=function(d){return d.modalidad==='Factura';};
var COM=['Cerrillos','Cerro Navia','Colina','Conchalí','El Bosque','Estación Central','Huechuraba','Independencia','La Cisterna','La Florida','La Granja','La Pintana','La Reina','Lampa','Las Condes','Lo Barnechea','Lo Espejo','Lo Prado','Macul','Maipú','Ñuñoa','Padre Hurtado','Pedro Aguirre Cerda','Peñaflor','Peñalolén','Providencia','Pudahuel','Puente Alto','Quilicura','Quinta Normal','Recoleta','Renca','San Bernardo','San Joaquín','San Miguel','San Ramón','Santiago','Talagante','Vitacura'];
// k clave · l nombre · t tipo (texto, tel, mail, fecha, num, sel, area) · o opciones · si condición · op opcional · a ayuda · w ancho completo
var DATOS={t:'Tus datos',d:'Tal como aparecen en tu carnet.',c:[
 {k:'nombre',l:'Nombre completo',w:1,ac:'name'},{k:'rut',l:'RUT',t:'rut',ph:'12.345.678-5'},{k:'carnet_vence',lp:'Vence el carnet',l:'¿Cuándo vence tu carnet?',t:'fecha',vig:1},{k:'nacimiento',l:'Fecha de nacimiento',t:'fecha',ac:'bday'},
 {k:'estado_civil',l:'Estado civil',t:'sel',o:['Soltero/a','Casado/a','Conviviente civil','Separado/a','Divorciado/a','Viudo/a']},{k:'nacionalidad',l:'Nacionalidad'},
 {k:'celular',l:'Celular',t:'tel',ph:'+56 9 1234 5678',ac:'tel'},{k:'correo',l:'Correo electrónico',t:'mail',ac:'email'},
 {k:'direccion',l:'Dirección',w:1,ph:'Calle, número y departamento',ac:'street-address'},{k:'comuna',l:'Comuna',lista:COM},{k:'ciudad',l:'Ciudad',def:'Santiago'},
 {k:'emergencia_nombre',l:'Contacto de emergencia',a:'Nombre y parentesco'},{k:'emergencia_celular',l:'Celular de emergencia',t:'tel'}]};
var PAGO={t:'Cuenta para tus pagos',d:'Revisa bien los números: aquí te vamos a transferir.',c:[
 {k:'banco',l:'Banco',lista:['Banco de Chile','BancoEstado','Santander','BCI','Scotiabank','Itaú','Falabella','Ripley','Security','BICE','Consorcio','Internacional','Coopeuch','Tenpo','Mercado Pago','MACH','Prex']},
 {k:'tipo_cuenta',l:'Tipo de cuenta',t:'sel',o:['Cuenta corriente','Cuenta vista','CuentaRUT','Cuenta de ahorro']},{k:'numero_cuenta',l:'Número de cuenta',t:'num'},
 {k:'titular',l:'Nombre del titular'},{k:'rut_titular',l:'RUT del titular',t:'rut'}]};
// Condiciones del trabajo de repartidor, las definió Luis (30-12-2026). Se muestran antes de empezar la ficha.
var INFO={modalidad:[['Horario','Turno PM, desde las 15:00'],['Días','De lunes a sábado'],['Punto de salida','Santiago Centro'],['Valor por entrega','Varía según la comuna asignada']],
 requisitos:['Teléfono Android. Es indispensable para usar las aplicaciones de reparto.','Experiencia previa en entregas o distribución.','Saber organizar una ruta y manejar mapas (Google Maps, Circuit u otros).','Buena presentación personal y trato responsable con los clientes.','Disponibilidad inmediata.'],
 docs:['Certificado de antecedentes, de máximo 2 meses','Carnet de identidad vigente, por ambos lados','Certificado de domicilio'],
 docsMotor:['Licencia de conducir vigente','Padrón del vehículo','Revisión técnica vigente','Permiso de circulación vigente','Seguro obligatorio (SOAP)'],
 importante:'Toda la documentación debe estar vigente, legible y enviada antes de que empieces a trabajar.'};
var SEC={repartidor:[DATOS,
 {t:'Tu experiencia y horario',d:'El turno es PM, desde las 15:00, de lunes a sábado.',c:[
  {k:'android',lp:'Teléfono Android',l:'¿Tienes teléfono Android con datos?',t:'sel',o:['Sí','No']},{k:'horario_ok',lp:'Turno PM de lunes a sábado',l:'¿Puedes trabajar en ese horario?',t:'sel',o:['Sí','No']},
  {k:'disponible',lp:'Disponibilidad',l:'¿Cuándo puedes empezar?',t:'sel',o:['De inmediato','En una semana','Más adelante']},{k:'mapas',lp:'Manejo de mapas',l:'¿Qué aplicación de mapas o rutas usas?',t:'sel',o:['Google Maps','Waze','Circuit','Varias de ellas','Ninguna todavía']},
  {k:'flex',lp:'Cuenta Envíos Flex',l:'¿Tienes cuenta en la app Envíos Flex?',t:'sel',o:['Sí','No','No sé qué es']},{k:'experiencia',lp:'Experiencia en reparto',l:'Cuéntanos tu experiencia en reparto',t:'area',w:1,a:'Dónde trabajaste, cuánto tiempo y en qué comunas'}]},
 {t:'Tu vehículo',d:'El vehículo con el que vas a repartir.',c:[
  {k:'vehiculo',l:'Tipo de vehículo',t:'sel',o:['Moto','Auto','Furgón','Camioneta','Bicicleta']},{k:'patente',l:'Patente',si:MOTOR,may:1},{k:'marca_modelo',l:'Marca y modelo',si:MOTOR},{k:'anio',l:'Año',t:'num',si:MOTOR},
  {k:'licencia_clase',l:'Clase de licencia',t:'sel',o:['A1','A2','A3','A4','A5','B','C','D','E','F'],si:MOTOR},{k:'licencia_vence',l:'Vence la licencia',t:'fecha',si:MOTOR},{k:'revision_vence',l:'Vence la revisión técnica',t:'fecha',si:MOTOR},
  {k:'permiso_vence',l:'Vence el permiso de circulación',t:'fecha',si:MOTOR},{k:'soap_vence',l:'Vence el SOAP',t:'fecha',si:MOTOR},{k:'propietario',l:'Dueño del vehículo',si:MOTOR,op:1,a:'Solo si no está a tu nombre'}]},
 {t:PAGO.t,d:PAGO.d,c:[{k:'modalidad',lp:'Modalidad de pago',l:'¿Cómo vas a cobrar?',t:'sel',o:['Boleta de honorarios','Factura'],w:1},{k:'razon_social',l:'Razón social',si:FACT},{k:'rut_empresa',l:'RUT de la empresa',t:'rut',si:FACT}].concat(PAGO.c)}],
 administrativo:[DATOS,
 {t:'Tu previsión',d:'Lo necesitamos para preparar tu contrato.',c:[
  {k:'afp',l:'AFP',t:'sel',o:['Capital','Cuprum','Habitat','Modelo','PlanVital','ProVida','Uno','Aún no tengo']},{k:'salud',l:'Salud',t:'sel',o:['Fonasa','Isapre Banmédica','Isapre Colmena','Isapre Consalud','Isapre Cruz Blanca','Isapre Esencial','Isapre Nueva Masvida','Isapre Vida Tres','Aún no tengo']},
  {k:'valor_isapre',l:'Valor del plan de Isapre',si:function(d){return /^Isapre/.test(d.salud||'');},op:1,a:'En UF o pesos'}]},PAGO]};
var DOC={carnet_frente:['Carnet, por delante','Tiene que estar vigente'],carnet_reverso:['Carnet, por atrás'],antecedentes:['Certificado de antecedentes','Máximo 2 meses de emitido. Es gratis en registrocivil.cl'],domicilio:['Certificado de domicilio'],
 licencia:['Licencia de conducir','Vigente, por ambos lados si es una foto'],padron:['Padrón del vehículo'],revision:['Revisión técnica','Vigente'],permiso:['Permiso de circulación','Vigente'],soap:['Seguro obligatorio (SOAP)','Vigente'],
 afp:['Certificado de AFP'],salud:['Certificado de Fonasa o Isapre'],curriculum:['Currículum'],foto:['Foto tuya','De frente y con fondo claro'],otro:['Otro documento']};
function documentos(tipo,d){var L=tipo==='repartidor'?['carnet_frente','carnet_reverso','antecedentes','domicilio']:['carnet_frente','carnet_reverso','domicilio'];var op;
 if(tipo==='repartidor'){if(MOTOR(d||{}))L=L.concat(['licencia','padron','revision','permiso','soap']);op=['foto','otro'];}else op=['antecedentes','afp','salud','curriculum','foto','otro'];
 return L.map(function(k){return {k:k,l:DOC[k][0],a:DOC[k][1],req:true};}).concat(op.map(function(k){return {k:k,l:DOC[k][0],a:DOC[k][1],req:false};}));}
// Lo que completa TransPgso (nunca llega a la página pública).
var INTERNO={repartidor:[{k:'fecha_inicio',l:'Fecha de inicio',t:'fecha'},{k:'turno',l:'Turno',t:'sel',o:['AM','PM','AM y PM'],def:'PM'},{k:'comunas',l:'Comunas asignadas',w:1},{k:'tarifa_entrega',l:'Tarifa por entrega',t:'monto'},{k:'tarifa_periferia',l:'Tarifa periferia',t:'monto'},{k:'tarifa_retiro',l:'Tarifa por retiro',t:'monto'},{k:'ciclo_pago',l:'Ciclo de pago',def:'Semanal'}],
 administrativo:[{k:'cargo',l:'Cargo'},{k:'tipo_contrato',l:'Tipo de contrato',t:'sel',o:['Indefinido','A plazo','Por obra o faena']},{k:'fecha_ingreso',l:'Fecha de ingreso',t:'fecha'},{k:'fecha_termino',l:'Fecha de término',t:'fecha'},{k:'horario',l:'Horario',w:1},{k:'sueldo_base',l:'Sueldo base',t:'monto'},{k:'bonos',l:'Bonos',t:'monto'},{k:'asignaciones',l:'Asignaciones',t:'monto'},{k:'colacion',l:'Colación',t:'monto'},{k:'movilizacion',l:'Movilización',t:'monto'},{k:'viatico',l:'Viático',t:'monto'}]};
function hoy(){return new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});}
// Antecedentes: máximo 2 meses de emitido.
function antecedentesMal(f){if(!/^\d{4}-\d{2}-\d{2}$/.test(f||''))return 'Falta la fecha en que lo sacaste';var h=hoy();if(f>h)return 'Esa fecha todavía no llega. Revísala.';var d=new Date(h+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-2);return f<d.toISOString().slice(0,10)?'Tiene más de 2 meses. Saca uno nuevo, es gratis en registrocivil.cl':'';}
// Reglas propias de TransPgso para un dato ya escrito: vigencias y teléfono Android.
function regla(c,v){if((c.vig||/_vence$/.test(c.k))&&v<hoy())return 'Está vencido. Tiene que estar vigente para poder empezar.';if(c.k==='android'&&v==='No')return 'El teléfono Android es indispensable. Cuando tengas uno, vuelve a este mismo link y sigue.';return '';}
function rutOk(r){var x=String(r||'').replace(/[^0-9kK]/g,'').toUpperCase();if(x.length<8||x.length>9||!/^\d+[\dK]$/.test(x))return false;var s=0,m=2;for(var i=x.length-2;i>=0;i--){s+=+x[i]*m;m=m===7?2:m+1;}var d=11-s%11;return x.slice(-1)===(d===11?'0':d===10?'K':String(d));}
function rutFmt(r){var x=String(r||'').replace(/[^0-9kK]/g,'').toUpperCase();if(x.length<2)return x;return x.slice(0,-1).replace(/\B(?=(\d{3})+(?!\d))/g,'.')+'-'+x.slice(-1);}
window.__INGRESO={INFO:INFO,regla:regla,antecedentesMal:antecedentesMal,SEC:SEC,DOC:DOC,documentos:documentos,INTERNO:INTERNO,rutOk:rutOk,rutFmt:rutFmt,visible:function(c,d){return !c.si||c.si(d||{});}};
})();
