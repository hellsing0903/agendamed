// Datos de demostración. Las contraseñas son valores de prueba solo para el entorno de desarrollo.
const bcrypt = require('bcryptjs');
const { normalizar } = require('../src/utils/http');
const T = require('../src/utils/tiempo');

const PASSWORD_DEMO = 'Demo1234!';

exports.seed = async (knex) => {
  for (const t of ['bitacora', 'notas', 'citas', 'dias_bloqueados', 'horario', 'configuracion', 'pacientes', 'usuarios']) await knex(t).del();
  const ahora = new Date().toISOString();
  const hash = await bcrypt.hash(PASSWORD_DEMO, 10);

  await knex('configuracion').insert({ id: 1, nombre_consultorio: 'Consultorio Dental Sonrisa Sana', direccion: 'Calle Juárez 123, Centro, Tulancingo de Bravo, Hgo.', telefono: '7751234567', duracion_min: 30 });
  const rangos = [];
  for (const d of [1, 2, 3, 4, 5]) rangos.push({ dia_semana: d, hora_inicio: '09:00', hora_fin: '14:00' }, { dia_semana: d, hora_inicio: '16:00', hora_fin: '19:00' });
  rangos.push({ dia_semana: 6, hora_inicio: '09:00', hora_fin: '13:00' });
  await knex('horario').insert(rangos);

  const [medico] = await knex('usuarios').insert({ nombre: 'Dra. Laura Méndez', email: 'medico@demo.mx', telefono: '7751234567', password_hash: hash, rol: 'medico', creado_en: ahora }).returning('id');
  await knex('usuarios').insert({ nombre: 'Rosa Hernández', email: 'recepcion@demo.mx', telefono: '7757654321', password_hash: hash, rol: 'recepcionista', creado_en: ahora });
  const [uPac] = await knex('usuarios').insert({ nombre: 'Carlos Ramírez', email: 'paciente@demo.mx', telefono: '7711112233', password_hash: hash, rol: 'paciente', creado_en: ahora }).returning('id');

  const pacientes = [
    { usuario_id: uPac.id ?? uPac, nombre: 'Carlos Ramírez', telefono: '7711112233', email: 'paciente@demo.mx', alergias: 'Penicilina', antecedentes: 'Hipertensión controlada' },
    { usuario_id: null, nombre: 'María José Pérez', telefono: '7719998877', email: null, alergias: null, antecedentes: null },
    { usuario_id: null, nombre: 'Andrés Gómez Ávila', telefono: '7715554433', email: 'andres@example.com', alergias: null, antecedentes: 'Bruxismo' },
  ];
  const ids = [];
  for (const p of pacientes) {
    const [r] = await knex('pacientes').insert({ ...p, nombre_busqueda: normalizar(p.nombre), creado_en: ahora }).returning('id');
    ids.push(r.id ?? r);
  }

  // Citas de ejemplo en los próximos días hábiles
  let f = T.local().fecha; const fechas = [];
  while (fechas.length < 3) { f = T.sumarDias(f, 1); if (T.diaSemana(f) >= 1 && T.diaSemana(f) <= 5) fechas.push(f); }
  const mid = medico.id ?? medico;
  await knex('citas').insert([
    { paciente_id: ids[0], fecha: fechas[1], hora: '10:00', motivo: 'Limpieza dental', estado: 'programada', creado_por: mid, creado_en: ahora },
    { paciente_id: ids[1], fecha: fechas[0], hora: '09:30', motivo: 'Dolor de muela', estado: 'programada', creado_por: mid, creado_en: ahora },
    { paciente_id: ids[2], fecha: fechas[0], hora: '12:00', motivo: 'Revisión de guarda oclusal', estado: 'programada', creado_por: mid, creado_en: ahora },
    { paciente_id: ids[1], fecha: fechas[2], hora: '17:00', motivo: 'Seguimiento de endodoncia', estado: 'programada', creado_por: mid, creado_en: ahora },
  ]);
};
