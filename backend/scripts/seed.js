const { crearDb } = require('../src/db');
(async () => { const db = crearDb(); await db.migrate.latest(); await db.seed.run(); console.log('Datos de demostración cargados'); await db.destroy(); })();
