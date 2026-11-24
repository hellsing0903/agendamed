// Utilidades de fecha y hora. El consultorio opera en America/Mexico_City (UTC-6, sin horario de verano desde 2022).
const OFFSET_H = -6;
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const RE_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const esFecha = (f) => typeof f === 'string' && RE_FECHA.test(f) && !Number.isNaN(Date.parse(`${f}T00:00:00Z`));
const esHora = (h) => typeof h === 'string' && RE_HORA.test(h);

// Instante (Date) de una fecha y hora locales del consultorio
const instante = (fecha, hora) => new Date(`${fecha}T${hora}:00-06:00`);

// Fecha y hora locales a partir de un instante
function local(now = new Date()) {
  const t = new Date(now.getTime() + OFFSET_H * 3600e3).toISOString();
  return { fecha: t.slice(0, 10), hora: t.slice(11, 16) };
}

const diaSemana = (fecha) => new Date(`${fecha}T00:00:00Z`).getUTCDay();
function sumarDias(fecha, n) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const aMin = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const deMin = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const horasHasta = (fecha, hora, now = new Date()) => (instante(fecha, hora).getTime() - now.getTime()) / 3600e3;

module.exports = { esFecha, esHora, instante, local, diaSemana, sumarDias, aMin, deMin, horasHasta };
