const T = require('../utils/tiempo');
const { appUrl } = require('../config');

const VENTANA_MIN = 15; // tolerancia de ±15 minutos alrededor de las 24 horas (HU-13)

function redactar(cita, cfg) {
  const fechaLarga = new Date(`${cita.fecha}T12:00:00Z`).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const subject = `Recordatorio: tu cita es mañana a las ${cita.hora}`;
  const text = [
    `Hola ${cita.paciente_nombre}:`,
    '',
    `Te recordamos tu cita en ${cfg.nombre_consultorio} el ${fechaLarga} a las ${cita.hora} h.`,
    cfg.direccion ? `Dirección: ${cfg.direccion}` : '',
    '',
    `Si no puedes asistir, cancela o reprograma aquí: ${appUrl}/mis-citas`,
  ].filter((l) => l !== null).join('\n');
  return { to: cita.paciente_email, subject, text };
}

// Envía los recordatorios de las citas que ocurren en 24 h (±15 min). Reintenta una vez y registra fallos en la bitácora.
async function enviarRecordatorios(db, enviar, now = new Date()) {
  const desde = new Date(now.getTime() + (24 * 60 - VENTANA_MIN) * 60e3);
  const hasta = new Date(now.getTime() + (24 * 60 + VENTANA_MIN) * 60e3);
  const fechas = [...new Set([T.local(desde).fecha, T.local(hasta).fecha])];
  const cfg = (await db('configuracion').where({ id: 1 }).first()) || { nombre_consultorio: 'el consultorio' };
  const candidatas = await db('citas as c')
    .join('pacientes as p', 'p.id', 'c.paciente_id')
    .whereIn('c.fecha', fechas)
    .where({ 'c.estado': 'programada', 'c.recordatorio_enviado': false })
    .select('c.id', 'c.fecha', 'c.hora', 'p.nombre as paciente_nombre', 'p.email as paciente_email');
  const res = { enviados: 0, fallidos: 0, omitidos: 0 };
  for (const cita of candidatas) {
    const t = T.instante(cita.fecha, cita.hora);
    if (t < desde || t > hasta) continue;
    if (!cita.paciente_email) { res.omitidos += 1; continue; }
    const correo = redactar(cita, cfg);
    let ok = false; let ultimoError;
    for (let intento = 1; intento <= 2 && !ok; intento += 1) {
      try { await enviar(correo); ok = true; } catch (e) { ultimoError = e; }
    }
    if (ok) {
      await db('citas').where({ id: cita.id }).update({ recordatorio_enviado: true });
      res.enviados += 1;
    } else {
      await db('bitacora').insert({ tipo: 'recordatorio_fallido', detalle: `cita ${cita.id}: ${ultimoError && ultimoError.message}`, creado_en: new Date().toISOString() });
      res.fallidos += 1;
    }
  }
  return res;
}

module.exports = { enviarRecordatorios, redactar };
