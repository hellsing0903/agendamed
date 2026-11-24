const { crearDb } = require('../src/db');
(async () => { const db = crearDb(); await db.migrate.latest(); console.log('Migraciones aplicadas'); await db.destroy(); })();
