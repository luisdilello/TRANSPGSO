// @ts-nocheck
// ═══════════════════════════════════════════════════════════════════════════════════════
// Edge Function 'market-correo' — correos automáticos al comprador de Pgso Market (13-12-2026).
//  - 'recibido'   : apenas el cliente hace la compra (resumen, datos para transferir, próximos pasos).
//  - 'confirmado' : cuando el panel confirma el pedido (número de seguimiento, enlace, fecha, entrega).
// Lo llama la base (trigger con pg_net) con {id, tipo}. Cada correo se manda UNA sola vez
// (columnas correo_recibido_at / correo_confirmado_at), así que llamarlo de nuevo no repite envíos.
// Reenvío manual desde el panel: {accion:'reenviar', id, tipo} con el JWT de un usuario del sistema.
// Secretos: RESEND_API_KEY (el mismo de los informes), RESEND_FROM_MARKET (opcional).
// ═══════════════════════════════════════════════════════════════════════════════════════
import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL");
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const RESEND = Deno.env.get("RESEND_API_KEY");
const FROM = Deno.env.get("RESEND_FROM_MARKET") || "Pgso Market <pedidos@transpgso.cl>";
const TIENDA = "https://sistema.transpgso.cl/tienda/";
const admin = createClient(SB_URL, SERVICE, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clp = (n) => "$" + Math.round(+n || 0).toLocaleString("es-CL");
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"], MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
function fechaLarga(iso) { if (!iso) return ""; const d = new Date(String(iso).slice(0, 10) + "T12:00:00"); return DIAS[d.getDay()] + " " + d.getDate() + " de " + MESES[d.getMonth()]; }
function fechaHora(iso) { try { return new Date(iso).toLocaleString("es-CL", { timeZone: "America/Santiago", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); } catch { return ""; } }
function mini(u, w) { u = String(u || ""); return u.includes("/storage/v1/object/public/") ? u.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/") + "?width=" + w + "&height=" + w + "&resize=contain&quality=75" : u; }

let LEG = null;
async function empresaDefecto() {
  if (LEG) return LEG;
  for (const u of ["https://sistema.transpgso.cl/modules/market-legales.json", "https://transpgso.pages.dev/modules/market-legales.json"]) {
    try { const r = await fetch(u + "?v=" + Date.now()); if (r.ok) { LEG = await r.json(); return LEG; } } catch { }
  }
  return { empresa: {} };
}

async function datos(id) {
  const { data: p, error } = await admin.from("pedidos_market").select("*").eq("id", id).maybeSingle();
  if (error || !p) throw new Error("Pedido no encontrado");
  const { data: items } = await admin.from("items_pedido").select("*").eq("pedido_id", id);
  const pids = (items || []).map((i) => i.producto_id).filter(Boolean);
  const { data: prods } = pids.length ? await admin.from("productos").select("id,foto_url,codigo,proveedor").in("id", pids) : { data: [] };
  const pm = {}; (prods || []).forEach((x) => (pm[x.id] = x));
  const { data: cfgRow } = await admin.from("configuracion").select("valor").eq("clave", "market_config").maybeSingle();
  const cfg = cfgRow?.valor || {};
  const leg = await empresaDefecto();
  const emp = { ...(leg.empresa || {}), ...(cfg.empresa || {}) };
  return { p, items: items || [], pm, cfg, emp };
}

// ── Piezas del correo (tablas con estilos en línea: es lo que leen Gmail, Outlook y el correo del teléfono) ──
const ORO = "#C8A84B", OSC = "#14170e", TXT = "#2b2e20", SUA = "#6f7262", BOR = "#e7e3d6";
function caja(titulo, cuerpo, fondo) {
  return `<tr><td style="padding:0 28px 18px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid ${BOR};border-radius:12px;background:${fondo || "#ffffff"}"><tr><td style="padding:16px 18px">
  ${titulo ? `<div style="font:800 11px Arial,sans-serif;letter-spacing:1.4px;text-transform:uppercase;color:${SUA};margin-bottom:10px">${titulo}</div>` : ""}${cuerpo}</td></tr></table></td></tr>`;
}
function filaKV(k, v) { return v ? `<tr><td style="padding:4px 12px 4px 0;font:13px Arial,sans-serif;color:${SUA};vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:4px 0;font:bold 13px Arial,sans-serif;color:${TXT}">${v}</td></tr>` : ""; }
function tablaKV(f) { return `<table role="presentation" cellspacing="0" cellpadding="0">${f.join("")}</table>`; }
function boton(txt, url) { return `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:6px 0"><tr><td style="border-radius:10px;background:${ORO}"><a href="${url}" style="display:inline-block;padding:13px 26px;font:bold 15px Arial,sans-serif;color:#1a1d13;text-decoration:none;border-radius:10px">${txt}</a></td></tr></table>`; }

function productos(d) {
  const { p, items, pm } = d;
  const filas = items.map((i) => {
    const pr = pm[i.producto_id] || {};
    const img = pr.foto_url ? `<img src="${mini(pr.foto_url, 120)}" width="56" height="56" alt="" style="display:block;border-radius:8px;border:1px solid ${BOR};background:#f6f4ee">` : `<div style="width:56px;height:56px;border-radius:8px;background:#f6f4ee"></div>`;
    const antes = +i.precio_antes > +i.precio_unitario ? `<div style="font:12px Arial,sans-serif;color:${SUA};text-decoration:line-through">${clp(i.precio_antes * i.cantidad)}</div>` : "";
    return `<tr><td style="padding:8px 12px 8px 0;width:56px">${img}</td>
      <td style="padding:8px 0;font:13.5px Arial,sans-serif;color:${TXT}"><b>${esc(i.producto_nombre)}</b><br><span style="color:${SUA};font-size:12px">${(+i.cantidad).toLocaleString("es-CL")} × ${clp(i.precio_unitario)}${pr.proveedor ? " · Vendido por " + esc(pr.proveedor) : ""}</span></td>
      <td style="padding:8px 0 8px 10px;text-align:right;white-space:nowrap">${antes}<div style="font:bold 14px Arial,sans-serif;color:${TXT}">${clp(i.subtotal)}</div></td></tr>`;
  }).join("");
  const sub = +p.subtotal_productos || items.reduce((a, i) => a + (+i.subtotal || 0), 0);
  const ahorro = items.reduce((a, i) => a + (+i.precio_antes > +i.precio_unitario ? (i.precio_antes - i.precio_unitario) * i.cantidad : 0), 0) + (+p.descuento_cupon || 0);
  const lin = (k, v, c) => `<tr><td style="padding:3px 0;font:13.5px Arial,sans-serif;color:${c || TXT}">${k}</td><td style="padding:3px 0;font:13.5px Arial,sans-serif;color:${c || TXT};text-align:right">${v}</td></tr>`;
  const tot = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:10px;border-top:1px solid ${BOR};padding-top:8px">
    ${lin("Productos", clp(sub))}
    ${lin(p.tipo_entrega === "retiro" ? "Retiro en bodega" : "Envío a domicilio", +p.costo_despacho > 0 ? clp(p.costo_despacho) : "Gratis")}
    ${+p.descuento_cupon > 0 ? lin("Cupón " + esc(p.cupon || ""), "-" + clp(p.descuento_cupon), "#1f7a4a") : ""}
    <tr><td style="padding:10px 0 0;font:bold 17px Arial,sans-serif;color:${TXT};border-top:1px solid ${BOR}">Total</td><td style="padding:10px 0 0;font:bold 17px Arial,sans-serif;color:${TXT};text-align:right;border-top:1px solid ${BOR}">${clp(p.monto_total)}</td></tr>
    ${ahorro > 0 ? `<tr><td colspan="2" style="padding-top:4px;font:bold 12.5px Arial,sans-serif;color:#1f7a4a;text-align:right">Ahorraste ${clp(ahorro)}</td></tr>` : ""}</table>`;
  return caja("Detalle de tu compra", `<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${filas}</table>${tot}`);
}

function entrega(d, conTracking) {
  const { p, emp } = d;
  if (p.tipo_entrega === "retiro") {
    const lugar = String(p.direccion || "").replace(/^Retiro en bodega: /, "") || emp.direccion;
    return caja("Retiro en bodega", tablaKV([
      filaKV("Dónde", esc(lugar)),
      filaKV("Desde", p.fecha_entrega ? esc(fechaLarga(p.fecha_entrega)) : ""),
      filaKV("Horario", "Lunes a sábado, de 10:00 a 18:00"),
      filaKV("Quién retira", esc(p.comprador_nombre)),
      filaKV("Qué llevar", "Tu número de pedido N° " + p.id + " y tu cédula de identidad"),
    ]) + `<p style="margin:10px 0 0;font:12.5px/1.5 Arial,sans-serif;color:${SUA}">Si va otra persona a retirar, respóndenos este correo con su nombre y RUT.</p>`);
  }
  return caja("Entrega a domicilio", tablaKV([
    filaKV("Dirección", esc(p.direccion + (p.comuna ? ", " + p.comuna : ""))),
    filaKV("Referencia", esc(p.referencia || "")),
    filaKV("Día de entrega", p.fecha_entrega ? esc(fechaLarga(p.fecha_entrega)) : ""),
    filaKV("Horario", "Entre 10:00 y 20:00"),
    filaKV("Recibe", esc(p.comprador_nombre) + " · " + esc(p.comprador_telefono)),
    conTracking && p.envio_codigo ? filaKV("N° de seguimiento", `<span style="font-family:Courier New,monospace;font-size:15px;letter-spacing:1px">${esc(p.envio_codigo)}</span>`) : "",
  ]));
}

function facturacion(d) {
  const doc = d.p.documento || {};
  if (doc.tipo === "factura") return caja("Facturación", tablaKV([filaKV("Documento", "Factura"), filaKV("RUT", esc(doc.rut)), filaKV("Razón social", esc(doc.razon)), filaKV("Giro", esc(doc.giro)), filaKV("Dirección", esc(doc.direccion)), filaKV("Enviaremos la factura a", esc(doc.email || d.p.email))]));
  return caja("Facturación", tablaKV([filaKV("Documento", "Boleta electrónica a nombre de " + esc(d.p.comprador_nombre)), filaKV("La enviaremos a", esc(d.p.email))]));
}

function transferencia(d) {
  const b = d.cfg.datosBancarios || {}, p = d.p;
  if (!b.numero) return caja("Cómo pagar", `<p style="margin:0;font:13.5px/1.6 Arial,sans-serif;color:${TXT}">Te enviaremos los datos de la cuenta por WhatsApp en los próximos minutos.</p>`, "#fffaf0");
  return caja("Datos para transferir", tablaKV([
    filaKV("Nombre", esc(b.titular)), filaKV("RUT", esc(b.rut)), filaKV("Banco", esc(b.banco)), filaKV("Tipo de cuenta", esc(b.tipoCuenta)),
    filaKV("N° de cuenta", `<span style="font-family:Courier New,monospace;font-size:15px">${esc(b.numero)}</span>`), filaKV("Email", esc(b.email)),
    filaKV("Monto", `<span style="font-size:16px">${clp(p.monto_total)}</span>`), filaKV("Comentario", "Pedido N° " + p.id),
  ]) + `<p style="margin:12px 0 0;font:12.5px/1.55 Arial,sans-serif;color:#8a5d00"><b>Importante:</b> transfiere el monto exacto y escribe <b>Pedido N° ${p.id}</b> en el comentario. Si no recibimos el pago dentro de 24 horas, el pedido se anula automáticamente y los productos vuelven a quedar disponibles.</p>`, "#fffaf0");
}

function pasos(lista, actual) {
  return caja("Qué sigue", lista.map((t, i) => {
    const ok = i < actual, on = i === actual;
    return `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 10px"><tr>
      <td style="width:28px;vertical-align:top"><div style="width:22px;height:22px;border-radius:11px;text-align:center;font:bold 12px/22px Arial,sans-serif;background:${ok ? "#1f7a4a" : on ? ORO : "#ece9df"};color:${ok || on ? "#fff" : SUA}">${ok ? "✓" : i + 1}</div></td>
      <td style="padding-left:8px;font:13.5px/1.5 Arial,sans-serif;color:${ok || on ? TXT : SUA}">${t}</td></tr></table>`;
  }).join(""));
}

function ayuda(d) {
  const e = d.emp, wa = e.whatsapp ? `https://wa.me/${e.whatsapp}?text=${encodeURIComponent("Hola, tengo una consulta sobre mi pedido Pgso Market N° " + d.p.id)}` : "";
  return caja("¿Necesitas ayuda?", `<p style="margin:0 0 8px;font:13.5px/1.6 Arial,sans-serif;color:${TXT}">Responde este correo o escríbenos indicando tu <b>pedido N° ${d.p.id}</b>.</p>` + tablaKV([
    filaKV("WhatsApp", wa ? `<a href="${wa}" style="color:#1f7a4a">${esc(e.telefono || "+" + e.whatsapp)}</a>` : ""),
    filaKV("Correo", e.email ? `<a href="mailto:${esc(e.email)}" style="color:${TXT}">${esc(e.email)}</a>` : ""),
    filaKV("Atención", esc(e.horario || "")),
  ]) + `<p style="margin:10px 0 0;font:12px/1.5 Arial,sans-serif;color:${SUA}">Cambios y devoluciones: tienes 10 días desde que recibes tu compra si el producto llega con fallas o no corresponde a lo que compraste. Revisa los términos completos en <a href="${TIENDA}" style="color:${SUA}">la tienda</a>.</p>`);
}

function marco(d, preheader, titulo, intro, bloques) {
  const e = d.emp;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titulo)}</title></head>
<body style="margin:0;padding:0;background:#f1eee5">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1eee5"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#faf8f2;border-radius:16px;overflow:hidden;border:1px solid ${BOR}">
<tr><td style="background:${OSC};padding:22px 28px;border-bottom:3px solid ${ORO}">
  <div style="font:bold 22px Arial,sans-serif;letter-spacing:3px;color:#e8c766">PGSO MARKET</div>
  <div style="font:11px Arial,sans-serif;letter-spacing:1.5px;color:#b9b39c;margin-top:3px">TIENDA ONLINE · ENVÍO A DOMICILIO EN SANTIAGO</div></td></tr>
<tr><td style="padding:26px 28px 18px">
  <div style="font:bold 24px/1.25 Arial,sans-serif;color:${TXT}">${titulo}</div>
  <div style="font:14.5px/1.6 Arial,sans-serif;color:#45483a;margin-top:10px">${intro}</div></td></tr>
${bloques.join("")}
<tr><td style="padding:6px 28px 26px;font:11.5px/1.6 Arial,sans-serif;color:${SUA};border-top:1px solid ${BOR}">
  <br>${esc(e.razon || "TransPgso SpA")}${e.rut ? " · RUT " + esc(e.rut) : ""}<br>${esc(e.direccion || "")}<br>
  Recibes este correo porque hiciste una compra en Pgso Market. Pedido N° ${d.p.id} del ${esc(fechaHora(d.p.created_at))}.</td></tr>
</table></td></tr></table></body></html>`;
}

function correoRecibido(d) {
  const p = d.p, nom = esc(String(p.comprador_nombre || "").split(" ")[0]), mp = p.medio_pago === "mercadopago";
  const ret = p.tipo_entrega === "retiro";
  const bloques = [
    caja("", tablaKV([filaKV("Pedido", "N° " + p.id), filaKV("Fecha", esc(fechaHora(p.created_at))), filaKV("Estado", mp ? "Esperando la confirmación de Mercado Pago" : "Esperando tu transferencia"), filaKV("Medio de pago", mp ? "Mercado Pago" : "Transferencia bancaria"), filaKV("Total", `<span style="font-size:16px">${clp(p.monto_total)}</span>`)])),
    mp ? "" : transferencia(d),
    pasos([mp ? "Mercado Pago confirma tu pago." : "Transfieres el total y nosotros revisamos el pago.", "Confirmamos tu pedido y te enviamos un correo con tu <b>número de seguimiento</b>.", ret ? "Preparamos tu compra para que la retires en bodega." : "Despachamos el día que elegiste con nuestra propia flota.", ret ? "Retiras tu compra mostrando tu número de pedido." : "Recibes tu compra en la puerta de tu casa."], 0),
    productos(d), entrega(d, false), facturacion(d), ayuda(d),
  ];
  return {
    asunto: "Recibimos tu pedido N° " + p.id + (mp ? "" : " · Datos para transferir"),
    html: marco(d, (mp ? "Estamos esperando la confirmación de tu pago." : "Transfiere " + clp(p.monto_total) + " para confirmar tu compra.") + " Pedido N° " + p.id,
      `¡Gracias por tu compra, ${nom}!`,
      mp ? `Recibimos tu pedido <b>N° ${p.id}</b>. Apenas Mercado Pago apruebe el pago lo revisamos y te enviamos tu número de seguimiento.`
        : `Recibimos tu pedido <b>N° ${p.id}</b>. Para confirmarlo, transfiere <b>${clp(p.monto_total)}</b> con los datos de abajo. Cuando revisemos tu pago te enviaremos otro correo con tu número de seguimiento y todos los detalles de la entrega.`,
      bloques),
  };
}

function correoConfirmado(d) {
  const p = d.p, nom = esc(String(p.comprador_nombre || "").split(" ")[0]), ret = p.tipo_entrega === "retiro";
  const url = TIENDA + "?pedido=" + p.id + "&t=" + p.token;
  const dia = p.fecha_entrega ? fechaLarga(p.fecha_entrega) : "";
  const cab = ret
    ? caja("", `<div style="font:bold 13px Arial,sans-serif;color:#1f7a4a;letter-spacing:.5px">PAGO CONFIRMADO</div>
        <div style="font:bold 20px Arial,sans-serif;color:${TXT};margin:6px 0 4px">Tu compra estará lista para retirar${dia ? " desde el " + esc(dia) : ""}</div>
        <div style="font:13.5px Arial,sans-serif;color:${SUA};margin-bottom:12px">Pedido N° ${p.id} · ${clp(p.monto_total)} pagado</div>${boton("Ver mi pedido", url)}`, "#f3faf5")
    : caja("", `<div style="font:bold 13px Arial,sans-serif;color:#1f7a4a;letter-spacing:.5px">PEDIDO CONFIRMADO</div>
        <div style="font:13px Arial,sans-serif;color:${SUA};margin-top:10px">Tu número de seguimiento</div>
        <div style="font:bold 26px Courier New,monospace;letter-spacing:2px;color:${TXT};margin:2px 0 8px">${esc(p.envio_codigo || "")}</div>
        <div style="font:bold 16px Arial,sans-serif;color:${TXT};margin-bottom:12px">${dia ? "Llega el " + esc(dia) + ", entre 10:00 y 20:00" : "Llega el próximo día hábil, entre 10:00 y 20:00"}</div>
        ${boton("Seguir mi pedido", url)}
        <div style="font:12px Arial,sans-serif;color:${SUA};margin-top:6px">O copia este enlace: <a href="${url}" style="color:${SUA};word-break:break-all">${url}</a></div>`, "#f3faf5");
  const consejos = ret ? "" : caja("Para que tu entrega salga perfecta", `<ul style="margin:0;padding-left:18px;font:13.5px/1.65 Arial,sans-serif;color:${TXT}">
      <li>El día de la entrega nuestro mensajero puede llamarte al <b>${esc(p.comprador_telefono)}</b>: ten el teléfono a mano.</li>
      <li>Desde el enlace de seguimiento puedes dejar una <b>nota para la entrega</b> (timbre, depto, portón) o autorizar que lo reciba un <b>vecino</b> o la <b>portería</b>.</li>
      <li>Al entregar, el mensajero toma fotos como respaldo de la entrega.</li>
      <li>Si no hay nadie, reprogramamos la visita y te avisamos.</li></ul>`);
  const bloques = [cab,
    pasos(ret ? ["Pedido recibido", "Pago confirmado", "Preparamos tu compra", "Retiras en bodega"] : ["Pedido recibido", "Pago confirmado", "Preparación y despacho", "En camino", "Entregado"], 2),
    entrega(d, true), consejos, productos(d),
    caja("Pago", tablaKV([filaKV("Medio", p.medio_pago === "mercadopago" ? "Mercado Pago" : "Transferencia bancaria"), filaKV("Total pagado", clp(p.monto_total)), filaKV("Confirmado", esc(fechaHora(p.confirmado_at || new Date().toISOString())))])),
    facturacion(d), ayuda(d)];
  return {
    asunto: ret ? "Pedido N° " + p.id + " confirmado · Listo para retirar" : "Pedido N° " + p.id + " confirmado · Seguimiento " + (p.envio_codigo || ""),
    html: marco(d, ret ? "Tu compra estará lista para retirar en bodega." : "Tu número de seguimiento es " + (p.envio_codigo || "") + (dia ? ". Llega el " + dia + "." : "."),
      ret ? `¡Listo, ${nom}! Confirmamos tu pago` : `¡Listo, ${nom}! Tu pedido va en camino a tu casa`,
      ret ? `Confirmamos el pago de tu pedido <b>N° ${p.id}</b>. Aquí tienes todo lo que necesitas para retirarlo.`
        : `Confirmamos el pago de tu pedido <b>N° ${p.id}</b> y ya está en preparación para el despacho. Aquí tienes tu número de seguimiento y todos los detalles de la entrega.`,
      bloques),
  };
}

async function enviar(id, tipo, forzar) {
  const d = await datos(id), p = d.p;
  const col = tipo === "confirmado" ? "correo_confirmado_at" : "correo_recibido_at";
  if (!p.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)) return { ok: false, motivo: "sin_email" };
  if (p[col] && !forzar) return { ok: true, motivo: "ya_enviado" };
  if (tipo === "confirmado" && p.estado_pago !== "confirmado") return { ok: false, motivo: "no_confirmado" };
  if (tipo === "confirmado" && p.tipo_entrega !== "retiro" && !p.envio_codigo) return { ok: false, motivo: "sin_seguimiento" };
  if (!RESEND) { await admin.from("pedidos_market").update({ correo_error: "Falta configurar RESEND_API_KEY" }).eq("id", id); return { ok: false, motivo: "sin_resend" }; }
  const c = tipo === "confirmado" ? correoConfirmado(d) : correoRecibido(d);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: "Bearer " + RESEND, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [p.email], reply_to: d.emp.email || "contacto@transpgso.cl", subject: c.asunto, html: c.html }),
  });
  const txt = await r.text();
  const upd = r.ok ? { [col]: new Date().toISOString(), correo_error: null } : { correo_error: ("Resend " + r.status + ": " + txt).slice(0, 400) };
  await admin.from("pedidos_market").update(upd).eq("id", id);
  return r.ok ? { ok: true } : { ok: false, motivo: "resend", detalle: txt.slice(0, 300) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let b = {}; try { b = await req.json(); } catch { }
  const id = +b.id, tipo = b.tipo === "confirmado" ? "confirmado" : "recibido";
  if (!id) return json({ ok: false, error: "Falta id" }, 400);
  try {
    if (b.accion === "reenviar" || b.accion === "vista") {
      const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: u } = await admin.auth.getUser(tok);
      if (!u?.user) return json({ ok: false, error: "No autorizado" }, 401);
      if (b.accion === "vista") { const d = await datos(id); const c = tipo === "confirmado" ? correoConfirmado(d) : correoRecibido(d); return json({ ok: true, asunto: c.asunto, html: c.html }); }
      return json(await enviar(id, tipo, true));
    }
    return json(await enviar(id, tipo, false));
  } catch (e) { return json({ ok: false, error: String(e?.message || e) }, 500); }
});
