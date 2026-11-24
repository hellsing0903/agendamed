const jwt = require('jsonwebtoken');
const { jwtSecret, jwtExpira } = require('../config');
const { HttpError } = require('../utils/http');

const firmar = (u) => jwt.sign({ id: u.id, rol: u.rol, nombre: u.nombre, pacienteId: u.pacienteId || null }, jwtSecret, { expiresIn: jwtExpira });

function requiereSesion(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Inicia sesión para continuar'));
  try {
    req.usuario = jwt.verify(token, jwtSecret);
    return next();
  } catch {
    return next(new HttpError(401, 'Tu sesión expiró; inicia sesión de nuevo'));
  }
}

const requiereRol = (...roles) => (req, _res, next) =>
  roles.includes(req.usuario?.rol) ? next() : next(new HttpError(403, 'No tienes permiso para esta acción'));

const PERSONAL = ['recepcionista', 'medico'];

module.exports = { firmar, requiereSesion, requiereRol, PERSONAL };
