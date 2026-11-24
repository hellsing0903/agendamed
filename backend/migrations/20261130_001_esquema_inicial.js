// Esquema inicial de AgendaMed
exports.up = async (knex) => {
  await knex.schema.createTable('usuarios', (t) => {
    t.increments('id');
    t.string('nombre', 120).notNullable();
    t.string('email', 160).notNullable().unique();
    t.string('telefono', 10);
    t.string('password_hash', 100).notNullable();
    t.string('rol', 20).notNullable(); // paciente | recepcionista | medico
    t.boolean('activo').notNullable().defaultTo(true);
    t.integer('intentos_fallidos').notNullable().defaultTo(0);
    t.string('bloqueado_hasta', 30);
    t.string('creado_en', 30).notNullable();
  });

  await knex.schema.createTable('pacientes', (t) => {
    t.increments('id');
    t.integer('usuario_id').references('id').inTable('usuarios').onDelete('SET NULL');
    t.string('nombre', 120).notNullable();
    t.string('nombre_busqueda', 120).notNullable().index();
    t.string('telefono', 10);
    t.string('email', 160);
    t.text('alergias');
    t.text('antecedentes');
    t.string('creado_en', 30).notNullable();
  });

  await knex.schema.createTable('configuracion', (t) => {
    t.integer('id').primary();
    t.string('nombre_consultorio', 120).notNullable();
    t.string('direccion', 200);
    t.string('telefono', 10);
    t.integer('duracion_min').notNullable().defaultTo(30);
  });

  await knex.schema.createTable('horario', (t) => {
    t.increments('id');
    t.integer('dia_semana').notNullable(); // 0 = domingo ... 6 = sábado
    t.string('hora_inicio', 5).notNullable();
    t.string('hora_fin', 5).notNullable();
  });

  await knex.schema.createTable('dias_bloqueados', (t) => {
    t.string('fecha', 10).primary();
    t.string('motivo', 120);
  });

  await knex.schema.createTable('citas', (t) => {
    t.increments('id');
    t.integer('paciente_id').notNullable().references('id').inTable('pacientes').onDelete('CASCADE');
    t.string('fecha', 10).notNullable();
    t.string('hora', 5).notNullable();
    t.string('motivo', 200).notNullable();
    t.string('estado', 20).notNullable().defaultTo('programada');
    t.boolean('recordatorio_enviado').notNullable().defaultTo(false);
    t.integer('creado_por').references('id').inTable('usuarios');
    t.integer('actualizado_por').references('id').inTable('usuarios');
    t.string('creado_en', 30).notNullable();
    t.string('actualizado_en', 30);
    t.index(['fecha', 'estado']);
  });
  // Evita dos citas activas en el mismo horario (HU-04, criterio de concurrencia)
  await knex.raw("CREATE UNIQUE INDEX citas_horario_activo ON citas (fecha, hora) WHERE estado = 'programada'");

  await knex.schema.createTable('notas', (t) => {
    t.increments('id');
    t.integer('paciente_id').notNullable().references('id').inTable('pacientes').onDelete('CASCADE');
    t.integer('cita_id').references('id').inTable('citas').onDelete('SET NULL');
    t.text('texto').notNullable();
    t.integer('autor_id').references('id').inTable('usuarios');
    t.string('creado_en', 30).notNullable();
  });

  await knex.schema.createTable('bitacora', (t) => {
    t.increments('id');
    t.string('tipo', 40).notNullable();
    t.text('detalle');
    t.string('creado_en', 30).notNullable();
  });
};

exports.down = async (knex) => {
  for (const t of ['bitacora', 'notas', 'citas', 'dias_bloqueados', 'horario', 'configuracion', 'pacientes', 'usuarios']) {
    await knex.schema.dropTableIfExists(t);
  }
};
