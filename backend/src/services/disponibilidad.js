const { reglas } = require('../config');
const T = require('../utils/tiempo');

// Genera los espacios de atención de un día a partir de sus rangos y la duración de la consulta (HU-07)
function generarEspacios(rangos, duracion) {
  const out = new Set();
  for (const r of rangos) {
    const fin = T.aMin(r.hora_fin);
    for (let m = T.aMin(r.hora_inicio); m + duracion <= fin; m += duracion) out.add(T.deMin(m));
  }
  return [...out].sort();
}

// Horarios disponibles para una fecha (HU-03). excluirCitaId permite reprogramar sin chocar consigo misma.
async function horariosDisponibles(db, fecha, { now = new Date(), excluirCitaId = null } = {}) {
  if (!T.esFecha(fecha)) return [];
  const hoy = T.local(now);
  if (fecha < hoy.fecha || fecha > T.sumarDias(hoy.fecha, reglas.diasMaxAnticipacion)) return [];
  if (await db('dias_bloqueados').where({ fecha }).first()) return [];
  const cfg = await db('configuracion').where({ id: 1 }).first();
  const rangos = await db('horario').where({ dia_semana: T.diaSemana(fecha) });
  let espacios = generarEspacios(rangos, cfg ? cfg.duracion_min : 30);
  const q = db('citas').where({ fecha, estado: 'programada' }).select('hora');
  if (excluirCitaId) q.whereNot({ id: excluirCitaId });
  const ocupados = new Set((await q).map((c) => c.hora));
  espacios = espacios.filter((h) => !ocupados.has(h));
  if (fecha === hoy.fecha) espacios = espacios.filter((h) => h > hoy.hora);
  return espacios;
}

module.exports = { generarEspacios, horariosDisponibles };
