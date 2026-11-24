// Crea la cuenta inicial del médico y la configuración del consultorio en una base de datos nueva (producción).
// Uso: MEDICO_NOMBRE="Dra. ..." MEDICO_EMAIL=... MEDICO_PASSWORD=... CONSULTORIO_NOMBRE="..." npm run crear-medico
const bcrypt = require('bcryptjs');
const { crearDb } = require('../src/db');

(async () => {
  const e = process.env;
  const faltan = ['MEDICO_NOMBRE', 'MEDICO_EMAIL', 'MEDICO_PASSWORD', 'CONSULTORIO_NOMBRE'].filter((k) => !e[k]);
  if (faltan.length) { console.error('Faltan variables:', faltan.join(', ')); process.exit(1); }
  if (e.MEDICO_PASSWORD.length < 8) { console.error('La contraseña debe tener al menos 8 caracteres'); process.exit(1); }
  const db = crearDb();
  try {
    await db.migrate.latest();
    const email = e.MEDICO_EMAIL.trim().toLowerCase();
    if (await db('usuarios').where({ email }).first()) { console.error('Ya existe una cuenta con ese correo'); process.exit(1); }
    await db.transaction(async (trx) => {
      if (!(await trx('configuracion').where({ id: 1 }).first())) {
        await trx('configuracion').insert({ id: 1, nombre_consultorio: e.CONSULTORIO_NOMBRE, direccion: e.CONSULTORIO_DIRECCION || null, telefono: e.CONSULTORIO_TELEFONO || null, duracion_min: 30 });
      }
      await trx('usuarios').insert({ nombre: e.MEDICO_NOMBRE, email, password_hash: await bcrypt.hash(e.MEDICO_PASSWORD, 10), rol: 'medico', creado_en: new Date().toISOString() });
    });
    console.log(`Cuenta de médico creada para ${email}. Configura el horario de atención desde la sección Horario.`);
  } finally { await db.destroy(); }
})();
