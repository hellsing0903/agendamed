class HttpError extends Error {
  constructor(status, mensaje, extra = {}) {
    super(mensaje);
    this.status = status;
    this.extra = extra;
  }
}

// Envuelve controladores async para que Express capture sus errores
const ruta = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const normalizar = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RE_TEL = /^\d{10}$/;

// Valida un objeto contra reglas simples; acumula errores por campo
function validar(datos, reglas) {
  const errores = {};
  for (const [campo, regla] of Object.entries(reglas)) {
    const v = datos[campo];
    const vacio = v === undefined || v === null || String(v).trim() === '';
    if (vacio) {
      if (regla.requerido) errores[campo] = 'Este campo es obligatorio';
      continue;
    }
    if (regla.email && !RE_EMAIL.test(String(v))) errores[campo] = 'Correo electrónico no válido';
    else if (regla.telefono && !RE_TEL.test(String(v))) errores[campo] = 'El teléfono debe tener 10 dígitos';
    else if (regla.min && String(v).length < regla.min) errores[campo] = `Debe tener al menos ${regla.min} caracteres`;
    else if (regla.max && String(v).length > regla.max) errores[campo] = `Debe tener como máximo ${regla.max} caracteres`;
  }
  if (Object.keys(errores).length) throw new HttpError(400, 'Revisa los datos marcados', { errores });
}

module.exports = { HttpError, ruta, normalizar, validar };
