const { crearEntorno, login, auth, PASS } = require('../helpers');

let env;
beforeEach(async () => { env = await crearEntorno(); });
afterEach(async () => { await env.db.destroy(); });

describe('HU-01 Registro de paciente', () => {
  const datos = { nombre: 'Ana López', email: 'Ana@Test.mx', telefono: '7711234567', password: 'segura123' };
  test('crea la cuenta con rol Paciente e inicia sesión', async () => {
    const r = await env.api.post('/api/auth/registro').send(datos);
    expect(r.status).toBe(201);
    expect(r.body.token).toBeTruthy();
    expect(r.body.usuario).toMatchObject({ rol: 'paciente', email: 'ana@test.mx' });
    expect(r.body.usuario.pacienteId).toBeTruthy();
    expect(JSON.stringify(r.body)).not.toContain('password');
    const u = await env.db('usuarios').where({ email: 'ana@test.mx' }).first();
    expect(u.password_hash).toMatch(/^\$2[aby]\$/); // cifrada con bcrypt
  });
  test('rechaza un correo ya registrado', async () => {
    await env.api.post('/api/auth/registro').send(datos);
    const r = await env.api.post('/api/auth/registro').send(datos);
    expect(r.status).toBe(409);
    expect(r.body.mensaje).toBe('El correo ya está registrado');
  });
  test('valida campos obligatorios y formatos', async () => {
    const r = await env.api.post('/api/auth/registro').send({ email: 'x', telefono: '12', password: '123' });
    expect(r.status).toBe(400);
    expect(Object.keys(r.body.errores).sort()).toEqual(['email', 'nombre', 'password', 'telefono']);
  });
});

describe('HU-02 Inicio de sesión', () => {
  test('devuelve token y rol con credenciales correctas', async () => {
    const r = await env.api.post('/api/auth/login').send({ email: 'medico@test.mx', password: PASS });
    expect(r.status).toBe(200);
    expect(r.body.usuario.rol).toBe('medico');
    const yo = await env.api.get('/api/auth/yo').set(auth(r.body.token));
    expect(yo.body.usuario.nombre).toBe('Médico Prueba');
  });
  test('usa un mensaje genérico con credenciales incorrectas', async () => {
    const a = await env.api.post('/api/auth/login').send({ email: 'medico@test.mx', password: 'mala' });
    const b = await env.api.post('/api/auth/login').send({ email: 'noexiste@test.mx', password: 'mala' });
    expect(a.status).toBe(401);
    expect(a.body.mensaje).toBe(b.body.mensaje);
  });
  test('bloquea la cuenta 15 minutos tras 5 intentos fallidos', async () => {
    for (let i = 0; i < 4; i += 1) await env.api.post('/api/auth/login').send({ email: 'medico@test.mx', password: 'mala' });
    const quinto = await env.api.post('/api/auth/login').send({ email: 'medico@test.mx', password: 'mala' });
    expect(quinto.status).toBe(423);
    const correcta = await env.api.post('/api/auth/login').send({ email: 'medico@test.mx', password: PASS });
    expect(correcta.status).toBe(423);
  });
  test('rechaza rutas protegidas sin sesión o con token inválido', async () => {
    expect((await env.api.get('/api/agenda?desde=2026-12-01&hasta=2026-12-02')).status).toBe(401);
    expect((await env.api.get('/api/auth/yo').set(auth('token-falso'))).status).toBe(401);
  });
  test('una cuenta desactivada no puede iniciar sesión', async () => {
    await env.db('usuarios').where({ email: 'recepcion@test.mx' }).update({ activo: false });
    expect(await login(env.api, 'recepcion@test.mx')).toBeUndefined();
  });
});

describe('API general', () => {
  test('salud, ruta inexistente y JSON mal formado', async () => {
    expect((await env.api.get('/api/salud')).body.ok).toBe(true);
    expect((await env.api.get('/api/consultorio')).body.consultorio.nombre_consultorio).toBe('Consultorio de Prueba');
    expect((await env.api.get('/api/no-existe')).status).toBe(404);
    const r = await env.api.post('/api/auth/login').set('Content-Type', 'application/json').send('{malo');
    expect(r.status).toBe(400);
  });
});
