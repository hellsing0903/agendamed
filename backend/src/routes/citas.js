const express = require('express');
const { reglas } = require('../config');
const { requiereSesion, requiereRol, PERSONAL } = require('../middleware/auth');
const { HttpError, ruta, validar } = require('../utils/http');
const { horariosDisponibles } = require('../services/disponibilidad');
const { esErrorUnico } = require('../db');
const T = require('../utils/tiempo');

const r = express.Router();
r.use(['/disponibilidad', '/citas', '/agenda'], requiereSesion);
const ahora = () => new Date().toISOString();
const OCUPADO = 'Este horario acaba de ocuparse. Elige otro.';

async function citaDe(req, id) {
  const cita = await req.app.locals.db('citas').where({ id: Number(id) }).first();
  if (!cita) throw new HttpError(404, 'La cita no existe');
  if (req.usuario.rol === 'paciente' && cita.paciente_id !== req.usuario.pacienteId) throw new HttpError(404, 'La cita no existe');
  return cita;
}
function exigirAnticipacion(req, cita) {
  if (req.usuario.rol === 'paciente' && T.horasHasta(cita.fecha, cita.hora) < reglas.horasMinCancelacion) {
    throw new HttpError(422, 'Faltan menos de 24 horas para tu cita. Para cambiarla, llama al consultorio.');
  }
}

// HU-03 Consultar disponibilidad
r.get('/disponibilidad', ruta(async (req, res) => {
  const { fecha } = req.query;
  if (!T.esFecha(fecha)) throw new HttpError(400, 'Fecha no válida (AAAA-MM-DD)');
  res.json({ fecha, horarios: await horariosDisponibles(req.app.locals.db, fecha) });
}));

// HU-04 Agendar (paciente) y HU-10 Registro por recepción (personal)
r.post('/citas', ruta(async (req, res) => {
  const db = req.app.locals.db;
  const { fecha, hora, motivo } = req.body || {};
  validar(req.body || {}, { fecha: { requerido: true }, hora: { requerido: true }, motivo: { requerido: true, max: 200 } });
  if (!T.esFecha(fecha) || !T.esHora(hora)) throw new HttpError(400, 'Fecha u hora no válida');
  let pacienteId;
  if (req.usuario.rol === 'paciente') {
    pacienteId = req.usuario.pacienteId;
    const activas = await db('citas').where({ paciente_id: pacienteId, estado: 'programada' });
    if (activas.filter((c) => T.horasHasta(c.fecha, c.hora) > 0).length >= reglas.maxCitasActivas) {
      throw new HttpError(422, `Ya tienes ${reglas.maxCitasActivas} citas programadas. Cancela una para agendar otra.`);
    }
  } else {
    pacienteId = Number(req.body.pacienteId);
    if (!pacienteId || !(await db('pacientes').where({ id: pacienteId }).first())) throw new HttpError(400, 'Selecciona un paciente válido');
  }
  const libres = await horariosDisponibles(db, fecha);
  if (!libres.includes(hora)) throw new HttpError(409, 'El horario seleccionado no está disponible');
  try {
    const [cita] = await db('citas').insert({
      paciente_id: pacienteId, fecha, hora, motivo: String(motivo).trim(), estado: 'programada', creado_por: req.usuario.id, creado_en: ahora(),
    }).returning('*');
    res.status(201).json({ cita });
  } catch (e) {
    if (esErrorUnico(e)) throw new HttpError(409, OCUPADO);
    throw e;
  }
}));

// HU-05 Mis citas (próximas e historial)
r.get('/citas/mias', requiereRol('paciente'), ruta(async (req, res) => {
  const citas = await req.app.locals.db('citas').where({ paciente_id: req.usuario.pacienteId }).orderBy([{ column: 'fecha' }, { column: 'hora' }]);
  const proximas = []; const historial = [];
  for (const c of citas) {
    const futura = T.horasHasta(c.fecha, c.hora) > 0;
    const item = { ...c, puedeModificar: c.estado === 'programada' && T.horasHasta(c.fecha, c.hora) >= reglas.horasMinCancelacion };
    (c.estado === 'programada' && futura ? proximas : historial).push(item);
  }
  res.json({ proximas, historial: historial.reverse() });
}));

// HU-05 Cancelar (paciente con 24 h de anticipación; el personal en cualquier momento)
r.post('/citas/:id/cancelar', ruta(async (req, res) => {
  const cita = await citaDe(req, req.params.id);
  if (cita.estado !== 'programada') throw new HttpError(422, 'Solo se pueden cancelar citas programadas');
  exigirAnticipacion(req, cita);
  await req.app.locals.db('citas').where({ id: cita.id }).update({ estado: 'cancelada', actualizado_por: req.usuario.id, actualizado_en: ahora() });
  res.json({ cita: { ...cita, estado: 'cancelada' } });
}));

// HU-06 Reprogramar en una sola operación
r.post('/citas/:id/reprogramar', ruta(async (req, res) => {
  const db = req.app.locals.db;
  const cita = await citaDe(req, req.params.id);
  const { fecha, hora } = req.body || {};
  if (!T.esFecha(fecha) || !T.esHora(hora)) throw new HttpError(400, 'Fecha u hora no válida');
  if (cita.estado !== 'programada') throw new HttpError(422, 'Solo se pueden reprogramar citas programadas');
  exigirAnticipacion(req, cita);
  const libres = await horariosDisponibles(db, fecha, { excluirCitaId: cita.id });
  if (!libres.includes(hora)) throw new HttpError(409, 'El nuevo horario no está disponible; tu cita no cambió');
  try {
    await db('citas').where({ id: cita.id, estado: 'programada' })
      .update({ fecha, hora, recordatorio_enviado: false, actualizado_por: req.usuario.id, actualizado_en: ahora() });
  } catch (e) {
    if (esErrorUnico(e)) throw new HttpError(409, 'El nuevo horario acaba de ocuparse; tu cita no cambió');
    throw e;
  }
  res.json({ cita: { ...cita, fecha, hora } });
}));

// HU-08 Agenda del consultorio por rango de fechas
r.get('/agenda', requiereRol(...PERSONAL), ruta(async (req, res) => {
  const { desde, hasta } = req.query;
  if (!T.esFecha(desde) || !T.esFecha(hasta) || hasta < desde) throw new HttpError(400, 'Rango de fechas no válido');
  const citas = await req.app.locals.db('citas as c').join('pacientes as p', 'p.id', 'c.paciente_id')
    .whereBetween('c.fecha', [desde, hasta])
    .select('c.*', 'p.nombre as paciente_nombre', 'p.telefono as paciente_telefono')
    .orderBy([{ column: 'c.fecha' }, { column: 'c.hora' }]);
  res.json({ citas });
}));

// HU-09 Cambiar estado (atendida, no asistió, cancelada)
r.patch('/citas/:id/estado', requiereRol(...PERSONAL), ruta(async (req, res) => {
  const { estado } = req.body || {};
  if (!['atendida', 'no_asistio', 'cancelada'].includes(estado)) throw new HttpError(400, 'Estado no válido');
  const cita = await citaDe(req, req.params.id);
  if (cita.estado !== 'programada') throw new HttpError(422, 'Solo se puede cambiar el estado de una cita programada');
  const cambio = { estado, actualizado_por: req.usuario.id, actualizado_en: ahora() };
  await req.app.locals.db('citas').where({ id: cita.id }).update(cambio);
  res.json({ cita: { ...cita, ...cambio } });
}));

module.exports = r;
