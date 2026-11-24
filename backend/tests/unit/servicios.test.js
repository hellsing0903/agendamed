const { crearEntorno, insertarPaciente } = require('../helpers');
const { horariosDisponibles } = require('../../src/services/disponibilidad');
const { enviarRecordatorios, redactar } = require('../../src/services/recordatorios');

let env;
beforeEach(async () => { env = await crearEntorno(); });
afterEach(async () => { await env.db.destroy(); });

// Lunes 7 de diciembre de 2026, 08:00 hora local
const NOW = new Date('2026-12-07T14:00:00Z');

describe('horariosDisponibles (HU-03)', () => {
  test('ofrece los espacios del horario de atención', async () => {
    const h = await horariosDisponibles(env.db, '2026-12-08', { now: NOW });
    expect(h[0]).toBe('09:00');
    expect(h).toHaveLength(10);
  });
  test('excluye domingos, días bloqueados y fechas fuera de rango', async () => {
    await env.db('dias_bloqueados').insert({ fecha: '2026-12-09', motivo: 'Congreso' });
    expect(await horariosDisponibles(env.db, '2026-12-13', { now: NOW })).toEqual([]); // domingo
    expect(await horariosDisponibles(env.db, '2026-12-09', { now: NOW })).toEqual([]); // bloqueado
    expect(await horariosDisponibles(env.db, '2026-12-06', { now: NOW })).toEqual([]); // pasado
    expect(await horariosDisponibles(env.db, '2027-01-15', { now: NOW })).toEqual([]); // > 30 días
    expect(await horariosDisponibles(env.db, 'no-fecha', { now: NOW })).toEqual([]);
  });
  test('excluye horarios ocupados y ya transcurridos', async () => {
    const pid = await insertarPaciente(env.db);
    await env.db('citas').insert({ paciente_id: pid, fecha: '2026-12-07', hora: '10:00', motivo: 'x', estado: 'programada', creado_en: 'x' });
    const h = await horariosDisponibles(env.db, '2026-12-07', { now: new Date('2026-12-07T15:40:00Z') }); // 09:40 local
    expect(h).not.toContain('09:00');
    expect(h).not.toContain('09:30');
    expect(h).not.toContain('10:00');
    expect(h[0]).toBe('10:30');
  });
  test('al reprogramar ignora la propia cita', async () => {
    const pid = await insertarPaciente(env.db);
    const [c] = await env.db('citas').insert({ paciente_id: pid, fecha: '2026-12-08', hora: '10:00', motivo: 'x', estado: 'programada', creado_en: 'x' }).returning('id');
    const h = await horariosDisponibles(env.db, '2026-12-08', { now: NOW, excluirCitaId: c.id });
    expect(h).toContain('10:00');
  });
});

describe('enviarRecordatorios (HU-13)', () => {
  async function citaEn(fecha, hora, extra = {}) {
    const pid = await insertarPaciente(env.db);
    await env.db('pacientes').where({ id: pid }).update({ email: extra.email === undefined ? 'p@test.mx' : extra.email });
    const [c] = await env.db('citas').insert({ paciente_id: pid, fecha, hora, motivo: 'x', estado: extra.estado || 'programada', creado_en: 'x' }).returning('id');
    return c.id;
  }
  test('envía solo las citas que ocurren en 24 h ± 15 min y las marca', async () => {
    const dentro = await citaEn('2026-12-08', '08:00');
    await citaEn('2026-12-08', '09:00'); // a 25 h: fuera de la ventana
    await citaEn('2026-12-08', '08:10', { estado: 'cancelada' }); // cancelada: no se envía
    const enviar = jest.fn().mockResolvedValue({});
    const r = await enviarRecordatorios(env.db, enviar, NOW);
    expect(r).toEqual({ enviados: 1, fallidos: 0, omitidos: 0 });
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(enviar.mock.calls[0][0].text).toContain('/mis-citas');
    expect((await env.db('citas').where({ id: dentro }).first()).recordatorio_enviado).toBeTruthy();
    // una segunda ejecución no duplica el envío
    expect((await enviarRecordatorios(env.db, enviar, NOW)).enviados).toBe(0);
  });
  test('reintenta una vez y registra el fallo en la bitácora', async () => {
    await citaEn('2026-12-08', '08:00');
    const enviar = jest.fn().mockRejectedValue(new Error('SMTP caído'));
    const r = await enviarRecordatorios(env.db, enviar, NOW);
    expect(r.fallidos).toBe(1);
    expect(enviar).toHaveBeenCalledTimes(2);
    const log = await env.db('bitacora').first();
    expect(log.tipo).toBe('recordatorio_fallido');
    expect(log.detalle).toContain('SMTP caído');
  });
  test('omite pacientes sin correo', async () => {
    await citaEn('2026-12-08', '08:00', { email: null });
    const r = await enviarRecordatorios(env.db, jest.fn(), NOW);
    expect(r.omitidos).toBe(1);
  });
  test('el correo incluye fecha, hora y dirección', () => {
    const m = redactar({ fecha: '2026-12-08', hora: '10:30', paciente_nombre: 'Ana', paciente_email: 'a@b.mx' }, { nombre_consultorio: 'Sonrisa', direccion: 'Calle 1' });
    expect(m.subject).toContain('10:30');
    expect(m.text).toContain('Calle 1');
    expect(m.text).toContain('martes');
  });
});
