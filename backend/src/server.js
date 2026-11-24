const cron = require('node-cron');
const { crearDb } = require('./db');
const { crearApp } = require('./app');
const { port } = require('./config');
const { enviarRecordatorios } = require('./services/recordatorios');
const { enviarCorreo } = require('./services/correo');

(async () => {
  const db = crearDb();
  await db.migrate.latest();
  const app = crearApp(db);
  app.listen(port, () => console.log(`AgendaMed API escuchando en http://localhost:${port}`));

  // HU-13: revisa cada 15 minutos qué citas ocurren en 24 h y envía el recordatorio
  cron.schedule('*/15 * * * *', async () => {
    try {
      const r = await enviarRecordatorios(db, enviarCorreo);
      if (r.enviados || r.fallidos) console.log('[recordatorios]', r);
    } catch (e) { console.error('[recordatorios] error', e); }
  });
})();
