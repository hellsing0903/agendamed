const express = require('express');
const bcrypt = require('bcryptjs');
const { requiereSesion, requiereRol } = require('../middleware/auth');
const { HttpError, ruta, validar } = require('../utils/http');

// HU-16 Administración de cuentas del personal (solo Médico)
const r = express.Router();
r.use('/personal', requiereSesion, requiereRol('medico'));
const CAMPOS = ['id', 'nombre', 'email', 'telefono', 'rol', 'activo'];

r.get('/personal', ruta(async (req, res) => {
  const lista = await req.app.locals.db('usuarios').whereIn('rol', ['recepcionista', 'medico']).select(CAMPOS).orderBy('nombre');
  res.json({ personal: lista.map((u) => ({ ...u, activo: Boolean(u.activo) })) });
}));

r.post('/personal', ruta(async (req, res) => {
  const db = req.app.locals.db;
  const { nombre, email, telefono, password } = req.body || {};
  validar(req.body || {}, { nombre: { requerido: true, max: 120 }, email: { requerido: true, email: true }, telefono: { telefono: true }, password: { requerido: true, min: 8, max: 72 } });
  const correo = String(email).trim().toLowerCase();
  if (await db('usuarios').where({ email: correo }).first()) throw new HttpError(409, 'El correo ya está registrado', { errores: { email: 'El correo ya está registrado' } });
  const [u] = await db('usuarios').insert({
    nombre: nombre.trim(), email: correo, telefono: telefono || null, password_hash: await bcrypt.hash(password, 10), rol: 'recepcionista', creado_en: new Date().toISOString(),
  }).returning(CAMPOS);
  res.status(201).json({ usuario: { ...u, activo: Boolean(u.activo) } });
}));

r.patch('/personal/:id', ruta(async (req, res) => {
  const db = req.app.locals.db;
  const id = Number(req.params.id);
  const u = await db('usuarios').where({ id }).whereIn('rol', ['recepcionista', 'medico']).first();
  if (!u) throw new HttpError(404, 'La cuenta no existe');
  const { nombre, telefono, activo } = req.body || {};
  validar({ nombre, telefono }, { nombre: { max: 120 }, telefono: { telefono: true } });
  if (activo === false && id === req.usuario.id) throw new HttpError(422, 'No puedes desactivar tu propia cuenta');
  const cambio = {};
  if (nombre) cambio.nombre = nombre.trim();
  if (telefono !== undefined) cambio.telefono = telefono || null;
  if (typeof activo === 'boolean') cambio.activo = activo;
  if (Object.keys(cambio).length) await db('usuarios').where({ id }).update(cambio);
  const act = await db('usuarios').where({ id }).select(CAMPOS).first();
  res.json({ usuario: { ...act, activo: Boolean(act.activo) } });
}));

module.exports = r;
