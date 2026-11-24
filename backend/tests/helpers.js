const bcrypt = require('bcryptjs');
const request = require('supertest');
const { crearDb } = require('../src/db');
const { crearApp } = require('../src/app');
const { normalizar } = require('../src/utils/http');
const T = require('../src/utils/tiempo');

const PASS = 'Prueba123!';

// Base de datos de prueba con configuración mínima: lunes a sábado de 09:00 a 14:00, consultas de 30 min
// Si TEST_DATABASE_URL está definida, las pruebas corren contra PostgreSQL (job de CI) con un esquema limpio por archivo.
async function crearEntorno() {
  const url = process.env.TEST_DATABASE_URL;
  const db = url ? crearDb({ url }) : crearDb({ archivo: ':memory:' });
  if (url) await db.raw('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public');
  await db.migrate.latest();
  const hash = await bcrypt.hash(PASS, 4);
  const ahora = new Date().toISOString();
  await db('configuracion').insert({ id: 1, nombre_consultorio: 'Consultorio de Prueba', direccion: 'Calle 1', duracion_min: 30 });
  await db('horario').insert([1, 2, 3, 4, 5, 6].map((d) => ({ dia_semana: d, hora_inicio: '09:00', hora_fin: '14:00' })));
  await db('usuarios').insert([
    { nombre: 'Médico Prueba', email: 'medico@test.mx', password_hash: hash, rol: 'medico', creado_en: ahora },
    { nombre: 'Recepción Prueba', email: 'recepcion@test.mx', password_hash: hash, rol: 'recepcionista', creado_en: ahora },
  ]);
  const app = crearApp(db);
  return { db, app, api: request(app) };
}

async function login(api, email, password = PASS) {
  const r = await api.post('/api/auth/login').send({ email, password });
  return r.body.token;
}

let contador = 0;
async function registrarPaciente(api) {
  contador += 1;
  const r = await api.post('/api/auth/registro').send({ nombre: `Paciente ${contador}`, email: `p${contador}@test.mx`, telefono: '7711234567', password: PASS });
  return { token: r.body.token, usuario: r.body.usuario };
}

// Próximo día de lunes a viernes con al menos `minDias` de distancia
function diaHabil(minDias = 3) {
  let f = T.sumarDias(T.local().fecha, minDias);
  while (T.diaSemana(f) === 0 || T.diaSemana(f) === 6) f = T.sumarDias(f, 1);
  return f;
}

async function insertarPaciente(db, nombre = 'Paciente Directo', telefono = '7710000000') {
  const [p] = await db('pacientes').insert({ nombre, nombre_busqueda: normalizar(nombre), telefono, creado_en: new Date().toISOString() }).returning('id');
  return p.id ?? p;
}

const auth = (t) => ({ Authorization: `Bearer ${t}` });

module.exports = { crearEntorno, login, registrarPaciente, diaHabil, insertarPaciente, auth, PASS };
