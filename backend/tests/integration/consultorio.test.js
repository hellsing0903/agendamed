const { crearEntorno, login, registrarPaciente, diaHabil, insertarPaciente, auth } = require('../helpers');

let env; let med; let rec;
beforeEach(async () => {
  env = await crearEntorno();
  med = await login(env.api, 'medico@test.mx');
  rec = await login(env.api, 'recepcion@test.mx');
});
afterEach(async () => { await env.db.destroy(); });

describe('HU-07 Configurar horario de atención', () => {
  test('el médico actualiza rangos y duración; la disponibilidad cambia', async () => {
    const r = await env.api.put('/api/horario').set(auth(med)).send({ duracion: 60, rangos: [1, 2, 3, 4, 5].map((d) => ({ dia_semana: d, hora_inicio: '10:00', hora_fin: '12:00' })) });
    expect(r.status).toBe(200);
    expect(r.body.duracion).toBe(60);
    const d = await env.api.get(`/api/disponibilidad?fecha=${diaHabil(3)}`).set(auth(med));
    expect(d.body.horarios).toEqual(['10:00', '11:00']);
  });
  test('valida duración, rangos invertidos y traslapes', async () => {
    const put = (body) => env.api.put('/api/horario').set(auth(med)).send(body);
    expect((await put({ duracion: 25, rangos: [] })).status).toBe(400);
    expect((await put({ duracion: 30, rangos: 'x' })).status).toBe(400);
    expect((await put({ duracion: 30, rangos: [{ dia_semana: 1, hora_inicio: '12:00', hora_fin: '10:00' }] })).status).toBe(400);
    const traslape = await put({ duracion: 30, rangos: [{ dia_semana: 1, hora_inicio: '09:00', hora_fin: '12:00' }, { dia_semana: 1, hora_inicio: '11:00', hora_fin: '13:00' }] });
    expect(traslape.body.mensaje).toContain('traslapan');
  });
  test('la recepción puede consultar pero no modificar el horario', async () => {
    expect((await env.api.get('/api/horario').set(auth(rec))).body.rangos.length).toBeGreaterThan(0);
    expect((await env.api.put('/api/horario').set(auth(rec)).send({ duracion: 30, rangos: [] })).status).toBe(403);
  });
  test('al bloquear una fecha con citas, avisa antes de confirmar', async () => {
    const f = diaHabil(4);
    const pid = await insertarPaciente(env.db);
    await env.db('citas').insert({ paciente_id: pid, fecha: f, hora: '09:00', motivo: 'x', estado: 'programada', creado_en: 'x' });
    const aviso = await env.api.post('/api/dias-bloqueados').set(auth(med)).send({ fecha: f, motivo: 'Vacaciones' });
    expect(aviso.status).toBe(409);
    expect(aviso.body.citasAfectadas).toBe(1);
    const ok = await env.api.post('/api/dias-bloqueados').set(auth(med)).send({ fecha: f, motivo: 'Vacaciones', forzar: true });
    expect(ok.status).toBe(201);
    expect(ok.body.bloqueados.map((b) => b.fecha)).toContain(f);
    expect((await env.api.get(`/api/disponibilidad?fecha=${f}`).set(auth(med))).body.horarios).toEqual([]);
    const del = await env.api.delete(`/api/dias-bloqueados/${f}`).set(auth(med));
    expect(del.body.bloqueados).toHaveLength(0);
    expect((await env.api.post('/api/dias-bloqueados').set(auth(med)).send({ fecha: 'x' })).status).toBe(400);
  });
});

describe('HU-11 y HU-12 Pacientes y expediente básico', () => {
  test('busca sin distinguir mayúsculas ni acentos y por teléfono', async () => {
    await insertarPaciente(env.db, 'Andrés Gómez Ávila', '7715554433');
    await insertarPaciente(env.db, 'María Pérez', '7719998877');
    const q = async (s) => (await env.api.get(`/api/pacientes?q=${encodeURIComponent(s)}`).set(auth(rec))).body.pacientes.map((p) => p.nombre);
    expect(await q('andres GOMEZ')).toEqual(['Andrés Gómez Ávila']);
    expect(await q('998877')).toEqual(['María Pérez']);
    expect((await q('')).length).toBe(2);
  });
  test('valida el registro rápido de pacientes', async () => {
    const r = await env.api.post('/api/pacientes').set(auth(rec)).send({ nombre: '', telefono: '1' });
    expect(r.status).toBe(400);
  });
  test('solo el médico consulta y edita el expediente con notas fechadas', async () => {
    const pid = await insertarPaciente(env.db);
    const [c] = await env.db('citas').insert({ paciente_id: pid, fecha: '2026-12-01', hora: '09:00', motivo: 'x', estado: 'atendida', creado_en: 'x' }).returning('id');
    expect((await env.api.get(`/api/pacientes/${pid}/expediente`).set(auth(rec))).status).toBe(403);
    await env.api.put(`/api/pacientes/${pid}/clinico`).set(auth(med)).send({ alergias: 'Penicilina', antecedentes: 'Diabetes' });
    const n = await env.api.post(`/api/pacientes/${pid}/notas`).set(auth(med)).send({ texto: 'Se realizó limpieza', citaId: c.id });
    expect(n.status).toBe(201);
    const e = await env.api.get(`/api/pacientes/${pid}/expediente`).set(auth(med));
    expect(e.body.paciente.alergias).toBe('Penicilina');
    expect(e.body.notas[0]).toMatchObject({ texto: 'Se realizó limpieza', cita_id: c.id });
    expect(e.body.notas[0].creado_en).toBeTruthy();
    expect(e.body.citas).toHaveLength(1);
  });
  test('errores del expediente: paciente inexistente, nota vacía o cita ajena', async () => {
    const pid = await insertarPaciente(env.db);
    expect((await env.api.get('/api/pacientes/999/expediente').set(auth(med))).status).toBe(404);
    expect((await env.api.put('/api/pacientes/999/clinico').set(auth(med)).send({})).status).toBe(404);
    expect((await env.api.post('/api/pacientes/999/notas').set(auth(med)).send({ texto: 'x' })).status).toBe(404);
    expect((await env.api.post(`/api/pacientes/${pid}/notas`).set(auth(med)).send({ texto: '' })).status).toBe(400);
    expect((await env.api.post(`/api/pacientes/${pid}/notas`).set(auth(med)).send({ texto: 'x', citaId: 999 })).status).toBe(400);
  });
  test('un paciente no puede acceder a la lista de pacientes', async () => {
    const p = await registrarPaciente(env.api);
    expect((await env.api.get('/api/pacientes').set(auth(p.token))).status).toBe(403);
  });
});

describe('HU-16 Cuentas del personal', () => {
  test('el médico crea, edita y desactiva cuentas de recepción', async () => {
    const r = await env.api.post('/api/personal').set(auth(med)).send({ nombre: 'Nueva Recepción', email: 'nueva@test.mx', telefono: '7710001122', password: 'Clave1234' });
    expect(r.status).toBe(201);
    expect(r.body.usuario).toMatchObject({ rol: 'recepcionista', activo: true });
    expect(await login(env.api, 'nueva@test.mx', 'Clave1234')).toBeTruthy();
    const id = r.body.usuario.id;
    const ed = await env.api.patch(`/api/personal/${id}`).set(auth(med)).send({ nombre: 'Recepción Editada', activo: false });
    expect(ed.body.usuario).toMatchObject({ nombre: 'Recepción Editada', activo: false });
    expect(await login(env.api, 'nueva@test.mx', 'Clave1234')).toBeUndefined();
    const lista = await env.api.get('/api/personal').set(auth(med));
    expect(lista.body.personal.length).toBe(3);
  });
  test('reglas: correo duplicado, auto-desactivación, cuenta inexistente y permisos', async () => {
    expect((await env.api.post('/api/personal').set(auth(med)).send({ nombre: 'X', email: 'recepcion@test.mx', password: 'Clave1234' })).status).toBe(409);
    const yo = (await env.api.get('/api/auth/yo').set(auth(med))).body.usuario.id;
    expect((await env.api.patch(`/api/personal/${yo}`).set(auth(med)).send({ activo: false })).status).toBe(422);
    expect((await env.api.patch('/api/personal/999').set(auth(med)).send({ nombre: 'x' })).status).toBe(404);
    expect((await env.api.get('/api/personal').set(auth(rec))).status).toBe(403);
  });
});
