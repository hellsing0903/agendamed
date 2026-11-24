const express = require('express');
const bcrypt = require('bcryptjs');
const { reglas } = require('../config');
const { firmar, requiereSesion } = require('../middleware/auth');
const { HttpError, ruta, normalizar, validar } = require('../utils/http');

const r = express.Router();
const ahora = () => new Date().toISOString();
const publico = (u, pacienteId) => ({ id: u.id, nombre: u.nombre, email: u.email, telefono: u.telefono, rol: u.rol, pacienteId: pacienteId || null });

// HU-01 Registro de paciente
r.post('/registro', ruta(async (req, res) => {
  const db = req.app.locals.db;
  const { nombre, email, telefono, password } = req.body || {};
  validar(req.body || {}, {
    nombre: { requerido: true, max: 120 }, email: { requerido: true, email: true }, telefono: { requerido: true, telefono: true },
    password: { requerido: true, min: 8, max: 72 },
  });
  const correo = String(email).trim().toLowerCase();
  if (await db('usuarios').where({ email: correo }).first()) throw new HttpError(409, 'El correo ya está registrado', { errores: { email: 'El correo ya está registrado' } });
  const hash = await bcrypt.hash(password, 10);
  const resultado = await db.transaction(async (trx) => {
    const [u] = await trx('usuarios').insert({ nombre: nombre.trim(), email: correo, telefono, password_hash: hash, rol: 'paciente', creado_en: ahora() }).returning('*');
    const [p] = await trx('pacientes').insert({ usuario_id: u.id, nombre: u.nombre, nombre_busqueda: normalizar(u.nombre), telefono, email: correo, creado_en: ahora() }).returning('id');
    return { u, pacienteId: p.id ?? p };
  });
  const usuario = publico(resultado.u, resultado.pacienteId);
  res.status(201).json({ token: firmar(usuario), usuario });
}));

// HU-02 Inicio de sesión con bloqueo tras 5 intentos fallidos
r.post('/login', ruta(async (req, res) => {
  const db = req.app.locals.db;
  const { email, password } = req.body || {};
  const generico = new HttpError(401, 'Correo o contraseña incorrectos');
  if (!email || !password) throw generico;
  const u = await db('usuarios').where({ email: String(email).trim().toLowerCase() }).first();
  if (!u || !u.activo) throw generico;
  if (u.bloqueado_hasta && new Date(u.bloqueado_hasta) > new Date()) {
    const min = Math.ceil((new Date(u.bloqueado_hasta) - new Date()) / 60000);
    throw new HttpError(423, `Cuenta bloqueada temporalmente por intentos fallidos. Intenta de nuevo en ${min} min.`);
  }
  if (!(await bcrypt.compare(password, u.password_hash))) {
    const intentos = u.intentos_fallidos + 1;
    if (intentos >= reglas.maxIntentosLogin) {
      const hasta = new Date(Date.now() + reglas.minutosBloqueo * 60000).toISOString();
      await db('usuarios').where({ id: u.id }).update({ intentos_fallidos: 0, bloqueado_hasta: hasta });
      throw new HttpError(423, `Cuenta bloqueada temporalmente por intentos fallidos. Intenta de nuevo en ${reglas.minutosBloqueo} min.`);
    }
    await db('usuarios').where({ id: u.id }).update({ intentos_fallidos: intentos });
    throw generico;
  }
  await db('usuarios').where({ id: u.id }).update({ intentos_fallidos: 0, bloqueado_hasta: null });
  const p = u.rol === 'paciente' ? await db('pacientes').where({ usuario_id: u.id }).first() : null;
  const usuario = publico(u, p && p.id);
  res.json({ token: firmar(usuario), usuario });
}));

r.get('/yo', requiereSesion, (req, res) => res.json({ usuario: req.usuario }));

module.exports = r;
