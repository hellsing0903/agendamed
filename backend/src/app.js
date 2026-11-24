const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { HttpError } = require('./utils/http');

function crearApp(db) {
  const app = express();
  app.locals.db = db;
  app.use(helmet());
  if (process.env.NODE_ENV !== 'production') app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/salud', (_req, res) => res.json({ ok: true, servicio: 'AgendaMed API', version: require('../package.json').version }));
  app.get('/api/consultorio', async (_req, res, next) => {
    try { res.json({ consultorio: await db('configuracion').where({ id: 1 }).first() }); } catch (e) { next(e); }
  });
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api', require('./routes/citas'));
  app.use('/api', require('./routes/horario'));
  app.use('/api', require('./routes/pacientes'));
  app.use('/api', require('./routes/personal'));
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Recurso no encontrado')));

  // En producción, el backend también sirve el frontend compilado
  const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ mensaje: err.message, ...err.extra });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ mensaje: 'JSON no válido' });
    console.error(err);
    return res.status(500).json({ mensaje: 'Ocurrió un error inesperado' });
  });
  return app;
}

module.exports = { crearApp };
