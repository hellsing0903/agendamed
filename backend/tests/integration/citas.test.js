const { crearEntorno, login, registrarPaciente, diaHabil, insertarPaciente, auth } = require('../helpers');
const T = require('../../src/utils/tiempo');

let env; let pac; let med; let rec;
beforeEach(async () => {
  env = await crearEntorno();
  pac = await registrarPaciente(env.api);
  med = await login(env.api, 'medico@test.mx');
  rec = await login(env.api, 'recepcion@test.mx');
});
afterEach(async () => { await env.db.destroy(); });

const F = () => diaHabil(3);
const agendar = (token, body) => env.api.post('/api/citas').set(auth(token)).send(body);

describe('HU-03 Disponibilidad', () => {
  test('devuelve horarios del día y valida la fecha', async () => {
    const r = await env.api.get(`/api/disponibilidad?fecha=${F()}`).set(auth(pac.token));
    expect(r.body.horarios).toContain('09:00');
    expect((await env.api.get('/api/disponibilidad?fecha=mañana').set(auth(pac.token))).status).toBe(400);
  });
});

describe('HU-04 Agendar cita', () => {
  test('crea la cita como Programada y el horario deja de estar disponible', async () => {
    const r = await agendar(pac.token, { fecha: F(), hora: '10:00', motivo: 'Limpieza' });
    expect(r.status).toBe(201);
    expect(r.body.cita.estado).toBe('programada');
    const d = await env.api.get(`/api/disponibilidad?fecha=${F()}`).set(auth(pac.token));
    expect(d.body.horarios).not.toContain('10:00');
  });
  test('si dos pacientes reservan el mismo horario a la vez, solo se guarda una', async () => {
    const otro = await registrarPaciente(env.api);
    const [a, b] = await Promise.all([
      agendar(pac.token, { fecha: F(), hora: '11:00', motivo: 'A' }),
      agendar(otro.token, { fecha: F(), hora: '11:00', motivo: 'B' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect((await env.db('citas').where({ fecha: F(), hora: '11:00' })).length).toBe(1);
  });
  test('la restricción única de la base de datos impide el empalme', async () => {
    const pid = await insertarPaciente(env.db);
    await env.db('citas').insert({ paciente_id: pid, fecha: F(), hora: '12:00', motivo: 'x', estado: 'programada', creado_en: 'x' });
    await expect(env.db('citas').insert({ paciente_id: pid, fecha: F(), hora: '12:00', motivo: 'y', estado: 'programada', creado_en: 'x' })).rejects.toThrow();
  });
  test('limita a 2 citas programadas por paciente', async () => {
    expect((await agendar(pac.token, { fecha: F(), hora: '09:00', motivo: 'a' })).status).toBe(201);
    expect((await agendar(pac.token, { fecha: F(), hora: '09:30', motivo: 'b' })).status).toBe(201);
    const r = await agendar(pac.token, { fecha: F(), hora: '10:30', motivo: 'c' });
    expect(r.status).toBe(422);
    expect(r.body.mensaje).toContain('2 citas');
  });
  test('rechaza horarios no disponibles y datos incompletos', async () => {
    expect((await agendar(pac.token, { fecha: F(), hora: '20:00', motivo: 'x' })).status).toBe(409);
    expect((await agendar(pac.token, { fecha: F(), hora: '10:00' })).status).toBe(400);
    expect((await agendar(pac.token, { fecha: '2026/12/01', hora: '10:00', motivo: 'x' })).status).toBe(400);
  });
});

describe('HU-05 y HU-06 Mis citas, cancelar y reprogramar', () => {
  async function citaCercana() {
    // Cita en menos de 24 h, insertada directamente
    const t = T.local(new Date(Date.now() + 3 * 3600e3));
    const [c] = await env.db('citas').insert({ paciente_id: pac.usuario.pacienteId, fecha: t.fecha, hora: t.hora, motivo: 'x', estado: 'programada', creado_en: 'x' }).returning('id');
    return c.id;
  }
  test('lista próximas citas e historial', async () => {
    await agendar(pac.token, { fecha: F(), hora: '09:00', motivo: 'a' });
    await env.db('citas').insert({ paciente_id: pac.usuario.pacienteId, fecha: '2026-01-05', hora: '09:00', motivo: 'vieja', estado: 'atendida', creado_en: 'x' });
    const r = await env.api.get('/api/citas/mias').set(auth(pac.token));
    expect(r.body.proximas).toHaveLength(1);
    expect(r.body.proximas[0].puedeModificar).toBe(true);
    expect(r.body.historial[0].motivo).toBe('vieja');
  });
  test('cancela con 24 h o más y libera el horario', async () => {
    const { body } = await agendar(pac.token, { fecha: F(), hora: '09:00', motivo: 'a' });
    const r = await env.api.post(`/api/citas/${body.cita.id}/cancelar`).set(auth(pac.token));
    expect(r.body.cita.estado).toBe('cancelada');
    const d = await env.api.get(`/api/disponibilidad?fecha=${F()}`).set(auth(pac.token));
    expect(d.body.horarios).toContain('09:00');
    expect((await env.api.post(`/api/citas/${body.cita.id}/cancelar`).set(auth(pac.token))).status).toBe(422);
  });
  test('impide al paciente cancelar con menos de 24 h, pero no al personal', async () => {
    const id = await citaCercana();
    const r = await env.api.post(`/api/citas/${id}/cancelar`).set(auth(pac.token));
    expect(r.status).toBe(422);
    expect(r.body.mensaje).toContain('llama al consultorio');
    expect((await env.api.post(`/api/citas/${id}/cancelar`).set(auth(rec))).status).toBe(200);
  });
  test('un paciente no puede ver ni cancelar citas de otro', async () => {
    const otro = await registrarPaciente(env.api);
    const { body } = await agendar(otro.token, { fecha: F(), hora: '09:00', motivo: 'a' });
    expect((await env.api.post(`/api/citas/${body.cita.id}/cancelar`).set(auth(pac.token))).status).toBe(404);
  });
  test('reprograma en una sola operación y libera el horario anterior', async () => {
    const { body } = await agendar(pac.token, { fecha: F(), hora: '09:00', motivo: 'a' });
    const r = await env.api.post(`/api/citas/${body.cita.id}/reprogramar`).set(auth(pac.token)).send({ fecha: F(), hora: '13:00' });
    expect(r.status).toBe(200);
    const c = await env.db('citas').where({ id: body.cita.id }).first();
    expect(c.hora).toBe('13:00');
    const d = await env.api.get(`/api/disponibilidad?fecha=${F()}`).set(auth(pac.token));
    expect(d.body.horarios).toContain('09:00');
  });
  test('si el nuevo horario no está disponible, la cita original no cambia', async () => {
    const otro = await registrarPaciente(env.api);
    await agendar(otro.token, { fecha: F(), hora: '13:00', motivo: 'b' });
    const { body } = await agendar(pac.token, { fecha: F(), hora: '09:00', motivo: 'a' });
    const r = await env.api.post(`/api/citas/${body.cita.id}/reprogramar`).set(auth(pac.token)).send({ fecha: F(), hora: '13:00' });
    expect(r.status).toBe(409);
    expect((await env.db('citas').where({ id: body.cita.id }).first()).hora).toBe('09:00');
  });
  test('no permite reprogramar con menos de 24 h ni con datos inválidos', async () => {
    const id = await citaCercana();
    expect((await env.api.post(`/api/citas/${id}/reprogramar`).set(auth(pac.token)).send({ fecha: F(), hora: '10:00' })).status).toBe(422);
    expect((await env.api.post(`/api/citas/${id}/reprogramar`).set(auth(pac.token)).send({ fecha: 'x' })).status).toBe(400);
    expect((await env.api.post('/api/citas/9999/reprogramar').set(auth(pac.token)).send({ fecha: F(), hora: '10:00' })).status).toBe(404);
  });
});

describe('HU-08, HU-09 y HU-10 Agenda y gestión por el personal', () => {
  test('la recepción registra citas para un paciente sin cuenta', async () => {
    const np = await env.api.post('/api/pacientes').set(auth(rec)).send({ nombre: 'Luis Ortega', telefono: '7712223344' });
    expect(np.status).toBe(201);
    const r = await agendar(rec, { fecha: F(), hora: '09:00', motivo: 'Llamada telefónica', pacienteId: np.body.paciente.id });
    expect(r.status).toBe(201);
    expect((await agendar(rec, { fecha: F(), hora: '09:30', motivo: 'x' })).status).toBe(400);
    expect((await agendar(rec, { fecha: F(), hora: '09:00', motivo: 'x', pacienteId: np.body.paciente.id })).status).toBe(409);
  });
  test('la agenda muestra paciente, motivo y estado en el rango', async () => {
    await agendar(pac.token, { fecha: F(), hora: '10:00', motivo: 'Revisión' });
    const r = await env.api.get(`/api/agenda?desde=${F()}&hasta=${T.sumarDias(F(), 6)}`).set(auth(med));
    expect(r.body.citas[0]).toMatchObject({ hora: '10:00', motivo: 'Revisión', estado: 'programada' });
    expect(r.body.citas[0].paciente_nombre).toBeTruthy();
    expect((await env.api.get('/api/agenda?desde=x&hasta=y').set(auth(med))).status).toBe(400);
    expect((await env.api.get(`/api/agenda?desde=${F()}&hasta=${F()}`).set(auth(pac.token))).status).toBe(403);
  });
  test('cambia el estado y registra quién lo hizo; solo desde Programada', async () => {
    const { body } = await agendar(pac.token, { fecha: F(), hora: '10:00', motivo: 'x' });
    const r = await env.api.patch(`/api/citas/${body.cita.id}/estado`).set(auth(med)).send({ estado: 'atendida' });
    expect(r.body.cita.estado).toBe('atendida');
    const c = await env.db('citas').where({ id: body.cita.id }).first();
    expect(c.actualizado_por).toBeTruthy();
    expect(c.actualizado_en).toBeTruthy();
    expect((await env.api.patch(`/api/citas/${body.cita.id}/estado`).set(auth(med)).send({ estado: 'no_asistio' })).status).toBe(422);
    expect((await env.api.patch(`/api/citas/${body.cita.id}/estado`).set(auth(med)).send({ estado: 'otro' })).status).toBe(400);
    expect((await env.api.patch(`/api/citas/${body.cita.id}/estado`).set(auth(pac.token)).send({ estado: 'atendida' })).status).toBe(403);
  });
});
