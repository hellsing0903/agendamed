const express = require('express');
const { reglas } = require('../config');
const { requiereSesion, requiereRol, PERSONAL } = require('../middleware/auth');
const { HttpError, ruta } = require('../utils/http');
const T = require('../utils/tiempo');

const r = express.Router();
r.use(['/horario', '/dias-bloqueados'], requiereSesion);

async function leer(db) {
  const cfg = await db('configuracion').where({ id: 1 }).first();
  const rangos = await db('horario').select('dia_semana', 'hora_inicio', 'hora_fin').orderBy([{ column: 'dia_semana' }, { column: 'hora_inicio' }]);
  const hoy = T.local().fecha;
  const bloqueados = await db('dias_bloqueados').where('fecha', '>=', hoy).orderBy('fecha');
  return { consultorio: cfg, duracion: cfg ? cfg.duracion_min : 30, rangos, bloqueados };
}

r.get('/horario', requiereRol(...PERSONAL), ruta(async (req, res) => res.json(await leer(req.app.locals.db))));

// HU-07 Configurar días, horas y duración de consulta
r.put('/horario', requiereRol('medico'), ruta(async (req, res) => {
  const db = req.app.locals.db;
  const { duracion, rangos } = req.body || {};
  if (!reglas.duracionesPermitidas.includes(Number(duracion))) throw new HttpError(400, `La duración debe ser una de: ${reglas.duracionesPermitidas.join(', ')} minutos`);
  if (!Array.isArray(rangos)) throw new HttpError(400, 'Los rangos de atención no son válidos');
  const porDia = {};
  for (const x of rangos) {
    const d = Number(x.dia_semana);
    if (!(d >= 0 && d <= 6) || !T.esHora(x.hora_inicio) || !T.esHora(x.hora_fin) || x.hora_inicio >= x.hora_fin) {
      throw new HttpError(400, 'Cada rango necesita un día válido y una hora de inicio menor que la de fin');
    }
    (porDia[d] = porDia[d] || []).push(x);
  }
  for (const lista of Object.values(porDia)) {
    lista.sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
    for (let i = 1; i < lista.length; i += 1) {
      if (lista[i].hora_inicio < lista[i - 1].hora_fin) throw new HttpError(400, 'Hay rangos que se traslapan en el mismo día');
    }
  }
  await db.transaction(async (trx) => {
    await trx('configuracion').where({ id: 1 }).update({ duracion_min: Number(duracion) });
    await trx('horario').del();
    if (rangos.length) await trx('horario').insert(rangos.map((x) => ({ dia_semana: Number(x.dia_semana), hora_inicio: x.hora_inicio, hora_fin: x.hora_fin })));
  });
  res.json(await leer(db));
}));

// HU-07 Bloquear fechas; avisa si ya hay citas ese día
r.post('/dias-bloqueados', requiereRol('medico'), ruta(async (req, res) => {
  const db = req.app.locals.db;
  const { fecha, motivo, forzar } = req.body || {};
  if (!T.esFecha(fecha)) throw new HttpError(400, 'Fecha no válida');
  const n = (await db('citas').where({ fecha, estado: 'programada' })).length;
  if (n > 0 && !forzar) throw new HttpError(409, `Hay ${n} cita(s) programada(s) ese día. Confírmalo para bloquearlo de todos modos.`, { citasAfectadas: n });
  await db('dias_bloqueados').insert({ fecha, motivo: motivo || null }).onConflict('fecha').merge();
  res.status(201).json(await leer(db));
}));

r.delete('/dias-bloqueados/:fecha', requiereRol('medico'), ruta(async (req, res) => {
  await req.app.locals.db('dias_bloqueados').where({ fecha: req.params.fecha }).del();
  res.json(await leer(req.app.locals.db));
}));

module.exports = r;
