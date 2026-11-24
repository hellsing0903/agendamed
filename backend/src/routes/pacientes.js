const express = require('express');
const { requiereSesion, requiereRol, PERSONAL } = require('../middleware/auth');
const { HttpError, ruta, normalizar, validar } = require('../utils/http');

const r = express.Router();
r.use('/pacientes', requiereSesion, requiereRol(...PERSONAL));
const ahora = () => new Date().toISOString();

// HU-12 Búsqueda por nombre (sin distinguir mayúsculas ni acentos) o teléfono
r.get('/pacientes', ruta(async (req, res) => {
  const q = normalizar(req.query.q);
  const db = req.app.locals.db;
  const query = db('pacientes').select('id', 'nombre', 'telefono', 'email').orderBy('nombre').limit(25);
  if (q) {
    const digitos = q.replace(/\D/g, '');
    query.where((w) => {
      w.where('nombre_busqueda', 'like', `%${q}%`);
      if (digitos.length >= 3) w.orWhere('telefono', 'like', `%${digitos}%`);
    });
  }
  res.json({ pacientes: await query });
}));

// HU-10 Registro rápido de paciente sin cuenta
r.post('/pacientes', ruta(async (req, res) => {
  const { nombre, telefono, email } = req.body || {};
  validar(req.body || {}, { nombre: { requerido: true, max: 120 }, telefono: { requerido: true, telefono: true }, email: { email: true } });
  const [p] = await req.app.locals.db('pacientes').insert({
    nombre: nombre.trim(), nombre_busqueda: normalizar(nombre), telefono, email: email ? String(email).trim().toLowerCase() : null, creado_en: ahora(),
  }).returning(['id', 'nombre', 'telefono', 'email']);
  res.status(201).json({ paciente: p });
}));

// HU-11 Expediente básico: solo el rol Médico
r.get('/pacientes/:id/expediente', requiereRol('medico'), ruta(async (req, res) => {
  const db = req.app.locals.db;
  const p = await db('pacientes').where({ id: Number(req.params.id) }).first();
  if (!p) throw new HttpError(404, 'El paciente no existe');
  const notas = await db('notas').where({ paciente_id: p.id }).orderBy('creado_en', 'desc');
  const citas = await db('citas').where({ paciente_id: p.id }).orderBy([{ column: 'fecha', order: 'desc' }, { column: 'hora', order: 'desc' }]);
  delete p.nombre_busqueda;
  res.json({ paciente: p, notas, citas });
}));

r.put('/pacientes/:id/clinico', requiereRol('medico'), ruta(async (req, res) => {
  const { alergias, antecedentes } = req.body || {};
  const n = await req.app.locals.db('pacientes').where({ id: Number(req.params.id) }).update({ alergias: alergias || null, antecedentes: antecedentes || null });
  if (!n) throw new HttpError(404, 'El paciente no existe');
  res.json({ ok: true });
}));

r.post('/pacientes/:id/notas', requiereRol('medico'), ruta(async (req, res) => {
  const db = req.app.locals.db;
  const { texto, citaId } = req.body || {};
  validar(req.body || {}, { texto: { requerido: true, max: 4000 } });
  const p = await db('pacientes').where({ id: Number(req.params.id) }).first();
  if (!p) throw new HttpError(404, 'El paciente no existe');
  if (citaId && !(await db('citas').where({ id: Number(citaId), paciente_id: p.id }).first())) throw new HttpError(400, 'La cita no pertenece al paciente');
  const [nota] = await db('notas').insert({ paciente_id: p.id, cita_id: citaId || null, texto: texto.trim(), autor_id: req.usuario.id, creado_en: ahora() }).returning('*');
  res.status(201).json({ nota });
}));

module.exports = r;
