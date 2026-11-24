// Fechas en formato AAAA-MM-DD según la hora local del dispositivo
export const hoy = () => aISO(new Date());
export function aISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function sumarDias(iso, n) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return aISO(d);
}
export function lunesDe(iso) {
  const d = new Date(`${iso}T12:00:00`);
  const dia = (d.getDay() + 6) % 7;
  return sumarDias(iso, -dia);
}
const fmt = (opts) => (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-MX', opts);
export const fechaLarga = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
export const fechaCorta = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
export const fechaConAnio = fmt({ day: 'numeric', month: 'long', year: 'numeric' });
export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

export const ESTADOS = {
  programada: { texto: 'Programada', clase: 'programada' },
  atendida: { texto: 'Atendida', clase: 'atendida' },
  no_asistio: { texto: 'No asistió', clase: 'no-asistio' },
  cancelada: { texto: 'Cancelada', clase: 'cancelada' },
};
