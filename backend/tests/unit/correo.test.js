const { enviarCorreo } = require('../../src/services/correo');

test('sin SMTP configurado genera el correo en formato JSON (modo desarrollo)', async () => {
  const info = await enviarCorreo({ to: 'p@test.mx', subject: 'Prueba', text: 'Hola' });
  const msg = JSON.parse(info.message);
  expect(msg.subject).toBe('Prueba');
  expect(msg.to[0].address).toBe('p@test.mx');
});
