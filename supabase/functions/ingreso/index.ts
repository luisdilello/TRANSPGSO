// @ts-nocheck
// Edge Function 'ingreso' (30-12-2026): ficha pública de nuevos ingresos (ingreso.html).
// Cada persona entra con un token propio y largo. Esta función es la ÚNICA puerta del público: valida el token, acepta
// solo campos conocidos, entrega permisos de subida de un archivo a la vez (bucket privado) y cierra la ficha al enviarla.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7'

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
const CAMPOS = {
  comun: ['nombre', 'rut', 'carnet_vence', 'nacimiento', 'estado_civil', 'nacionalidad', 'celular', 'correo', 'direccion', 'comuna', 'ciudad', 'emergencia_nombre', 'emergencia_celular', 'banco', 'tipo_cuenta', 'numero_cuenta', 'titular', 'rut_titular', 'comentario'],
  repartidor: ['modalidad', 'razon_social', 'rut_empresa', 'vehiculo', 'patente', 'marca_modelo', 'anio', 'licencia_clase', 'licencia_vence', 'revision_vence', 'permiso_vence', 'soap_vence', 'propietario', 'android', 'flex', 'experiencia', 'horario_ok', 'disponible', 'mapas', 'antecedentes_fecha'],
  administrativo: ['afp', 'salud', 'valor_isapre'],
}
const DOCS = {
  repartidor: ['carnet_frente', 'carnet_reverso', 'antecedentes', 'domicilio', 'licencia', 'padron', 'revision', 'permiso', 'soap', 'foto', 'otro'],
  administrativo: ['carnet_frente', 'carnet_reverso', 'domicilio', 'antecedentes', 'afp', 'salud', 'curriculum', 'foto', 'otro'],
}
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }
const MAX = 10485760, MAX_DOCS = 30
const abiertos = ['link', 'en_proceso', 'por_corregir']
const lleno = (v) => String(v ?? '').trim() !== ''
function rutOk(r) { const x = String(r || '').replace(/[^0-9kK]/g, '').toUpperCase(); if (x.length < 8 || x.length > 9) return false; let s = 0, m = 2; for (const c of x.slice(0, -1).split('').reverse()) { if (!/\d/.test(c)) return false; s += +c * m; m = m === 7 ? 2 : m + 1 } const d = 11 - (s % 11); return x.slice(-1) === (d === 11 ? '0' : d === 10 ? 'K' : String(d)) }
function requeridos(tipo, d) {
  const c = ['nombre', 'rut', 'carnet_vence', 'nacimiento', 'estado_civil', 'nacionalidad', 'celular', 'correo', 'direccion', 'comuna', 'ciudad', 'emergencia_nombre', 'emergencia_celular', 'banco', 'tipo_cuenta', 'numero_cuenta', 'titular', 'rut_titular']
  const doc = ['carnet_frente', 'carnet_reverso', 'domicilio']
  if (tipo === 'repartidor') {
    c.push('modalidad', 'vehiculo', 'android', 'flex', 'experiencia', 'horario_ok', 'disponible', 'mapas', 'antecedentes_fecha'); doc.push('antecedentes')
    if (d.modalidad === 'Factura') c.push('razon_social', 'rut_empresa')
    if (d.vehiculo && d.vehiculo !== 'Bicicleta') { c.push('patente', 'marca_modelo', 'anio', 'licencia_clase', 'licencia_vence', 'revision_vence', 'permiso_vence', 'soap_vence'); doc.push('licencia', 'padron', 'revision', 'permiso', 'soap') }
  } else { c.push('afp', 'salud') }
  return { c, doc }
}
// Todo tiene que estar vigente al enviar; antecedentes de máximo 2 meses y teléfono Android (condiciones de Luis, 30-12-2026).
function noCumple(c, d) {
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' }), m = new Date(hoy + 'T12:00:00Z'); m.setUTCMonth(m.getUTCMonth() - 2); const min = m.toISOString().slice(0, 10)
  return c.filter((k) => { const v = String(d[k] || ''); if (!v) return false; const f = /^\d{4}-\d{2}-\d{2}$/.test(v)
    if (k.endsWith('_vence')) return !f || v < hoy
    if (k === 'antecedentes_fecha') return !f || v > hoy || v < min
    return k === 'android' && v !== 'Sí' })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405)
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), { auth: { autoRefreshToken: false, persistSession: false } })
    const crudo = await req.text(); if (crudo.length > 40000) return json({ error: 'Demasiados datos' }, 413)
    let b = {}; try { b = JSON.parse(crudo) } catch (_e) { return json({ error: 'Solicitud no válida' }, 400) }
    if (typeof b.t !== 'string' || !/^[A-Za-z0-9_-]{32,64}$/.test(b.t)) return json({ error: 'El link no es válido. Pide uno nuevo a TransPgso.', cod: 'link' }, 404)
    const { data: f, error } = await db.from('ingresos').select('*').eq('token', b.t).maybeSingle()
    if (error) throw error
    if (!f) return json({ error: 'El link no es válido. Pide uno nuevo a TransPgso.', cod: 'link' }, 404)
    const corto = { tipo: f.tipo, nombre: f.nombre, estado: f.estado }
    // Ficha ya enviada: no se devuelven los datos (por si el link se comparte).
    if (!abiertos.includes(f.estado)) return b.a === 'ver' ? json({ ...corto, cerrada: true }) : json({ error: 'Tu ficha ya fue enviada.', cod: 'cerrada' }, 409)
    if (new Date(f.vence_at) < new Date()) return json({ error: 'Este link venció. Pide uno nuevo a TransPgso.', cod: 'vencido' }, 410)
    const listaDocs = async () => { const r = await db.from('ingresos_docs').select('id,tipo,nombre,rechazado,nota,path').eq('ingreso_id', f.id).order('created_at'); if (r.error) throw r.error; return r.data || [] }
    const publica = (ds) => ds.map((x) => ({ id: x.id, tipo: x.tipo, nombre: x.nombre, rechazado: x.rechazado, nota: x.nota }))

    if (b.a === 'ver') {
      if (f.estado === 'link') await db.from('ingresos').update({ estado: 'en_proceso', abierto_at: new Date().toISOString() }).eq('id', f.id).eq('estado', 'link')
      return json({ ...corto, telefono: f.telefono, datos: f.datos, mensaje: f.estado === 'por_corregir' ? f.mensaje : null, docs: publica(await listaDocs()) })
    }
    const permitidos = [...CAMPOS.comun, ...CAMPOS[f.tipo]]
    const limpiar = (o) => { const n = {}; for (const k of permitidos) if (o && Object.prototype.hasOwnProperty.call(o, k)) n[k] = String(o[k] ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, k === 'comentario' || k === 'experiencia' ? 600 : 160); return n }
    if (b.a === 'guardar') {
      const datos = { ...f.datos, ...limpiar(b.datos) }
      const r = await db.from('ingresos').update({ datos }).eq('id', f.id).in('estado', abiertos); if (r.error) throw r.error
      return json({ ok: true })
    }
    if (b.a === 'subir') {
      if (!DOCS[f.tipo].includes(b.tipo)) return json({ error: 'Documento no reconocido' }, 400)
      if (!EXT[b.mime]) return json({ error: 'Solo se aceptan fotos (JPG, PNG) o PDF.' }, 400)
      if (!(+b.bytes > 0) || +b.bytes > MAX) return json({ error: 'El archivo pesa más de 10 MB.' }, 400)
      if ((await listaDocs()).length >= MAX_DOCS) return json({ error: 'Llegaste al máximo de archivos. Quita alguno para subir otro.' }, 400)
      const path = `${f.id}/${b.tipo}-${crypto.randomUUID()}.${EXT[b.mime]}`
      const r = await db.storage.from('ingresos').createSignedUploadUrl(path); if (r.error) throw r.error
      return json({ path, url: r.data.signedUrl })
    }
    if (b.a === 'confirmar') {
      const p = String(b.path || ''), m = p.match(/^([0-9a-f-]{36})\/([a-z_]+)-([0-9a-f-]{36})\.(jpg|png|webp|pdf)$/)
      if (!m || m[1] !== f.id || !DOCS[f.tipo].includes(m[2])) return json({ error: 'Archivo no válido' }, 400)
      const nom = p.split('/')[1], l = await db.storage.from('ingresos').list(f.id, { search: nom, limit: 5 }); if (l.error) throw l.error
      const o = (l.data || []).find((x) => x.name === nom); if (!o) return json({ error: 'El archivo no terminó de subir. Inténtalo de nuevo.' }, 400)
      const ds = await listaDocs()
      // Reemplaza lo anterior del mismo tipo, salvo en "otro" (pueden ser varios).
      if (m[2] !== 'otro') { const v = ds.filter((x) => x.tipo === m[2] && x.path !== p); if (v.length) { await db.storage.from('ingresos').remove(v.map((x) => x.path)); await db.from('ingresos_docs').delete().in('id', v.map((x) => x.id)) } }
      const r = await db.from('ingresos_docs').upsert({ ingreso_id: f.id, tipo: m[2], path: p, nombre: String(b.nombre || '').replace(/[\u0000-\u001f<>]/g, ' ').slice(0, 120), mime: o.metadata?.mimetype || null, bytes: o.metadata?.size || null }, { onConflict: 'path' }); if (r.error) throw r.error
      return json({ ok: true, docs: publica(await listaDocs()) })
    }
    if (b.a === 'quitar') {
      const d = (await listaDocs()).find((x) => x.id === b.id); if (d) { await db.storage.from('ingresos').remove([d.path]); await db.from('ingresos_docs').delete().eq('id', d.id) }
      return json({ ok: true, docs: publica(await listaDocs()) })
    }
    if (b.a === 'enviar') {
      if (b.acepta !== true) return json({ error: 'Debes aceptar el uso de tus datos para enviar la ficha.' }, 400)
      const datos = { ...f.datos, ...limpiar(b.datos) }, ds = await listaDocs(), q = requeridos(f.tipo, datos)
      const faltan = q.c.filter((k) => !lleno(datos[k])), docs = q.doc.filter((k) => !ds.some((x) => x.tipo === k && !x.rechazado))
      for (const k of ['rut', 'rut_titular', ...(datos.modalidad === 'Factura' ? ['rut_empresa'] : [])]) if (lleno(datos[k]) && !rutOk(datos[k]) && !faltan.includes(k)) faltan.push(k)
      for (const k of noCumple(q.c, datos)) if (!faltan.includes(k)) faltan.push(k)
      await db.from('ingresos').update({ datos }).eq('id', f.id)
      if (faltan.length || docs.length || ds.some((x) => x.rechazado)) return json({ error: 'Falta completar información o hay algo vencido.', cod: 'faltan', faltan, docs, rechazados: ds.filter((x) => x.rechazado).map((x) => x.tipo) }, 422)
      const ahora = new Date().toISOString()
      const r = await db.from('ingresos').update({ estado: 'recibida', nombre: datos.nombre.slice(0, 120), mensaje: null, consentimiento_at: ahora, recibida_at: ahora }).eq('id', f.id).in('estado', abiertos).select('id'); if (r.error) throw r.error
      if (r.data?.length) await db.from('avisos_admin').insert({ tipo: 'ingreso', cliente: 'NUEVO INGRESO', cantidad: 1, mensaje: datos.nombre.slice(0, 80) + ' completó su ficha de ingreso (' + f.tipo + ')' })
      return json({ ok: true })
    }
    return json({ error: 'Acción no reconocida' }, 400)
  } catch (e) { console.error('ingreso', e?.message || e); return json({ error: 'No pudimos procesar la solicitud. Inténtalo de nuevo.' }, 500) }
})
