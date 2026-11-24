// Cliente de la API REST. El token JWT se guarda en sessionStorage (se borra al cerrar el navegador).
const CLAVE = 'agendamed.sesion';

export function leerSesion() {
  try { return JSON.parse(sessionStorage.getItem(CLAVE)) || null; } catch { return null; }
}
export function guardarSesion(s) {
  try { s ? sessionStorage.setItem(CLAVE, JSON.stringify(s)) : sessionStorage.removeItem(CLAVE); } catch { /* almacenamiento no disponible */ }
}

export class ApiError extends Error {
  constructor(status, cuerpo) {
    super(cuerpo?.mensaje || 'Ocurrió un error inesperado');
    this.status = status;
    this.errores = cuerpo?.errores || {};
    this.datos = cuerpo || {};
  }
}

let alExpirar = () => {};
export const onSesionExpirada = (fn) => { alExpirar = fn; };

export async function api(ruta, { method = 'GET', body } = {}) {
  const s = leerSesion();
  const headers = { 'Content-Type': 'application/json' };
  if (s?.token) headers.Authorization = `Bearer ${s.token}`;
  let res;
  try {
    res = await fetch(`/api${ruta}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, { mensaje: 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.' });
  }
  const datos = await res.json().catch(() => ({}));
  if (res.status === 401 && s?.token) alExpirar();
  if (!res.ok) throw new ApiError(res.status, datos);
  return datos;
}
