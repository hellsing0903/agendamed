const path = require('path');
const fs = require('fs');
const knex = require('knex');

const MIGRACIONES = path.join(__dirname, '..', 'migrations');
const SEMILLAS = path.join(__dirname, '..', 'seeds');

// PostgreSQL en producción (DATABASE_URL); SQLite en desarrollo y pruebas.
function crearDb({ archivo, url } = {}) {
  const pgUrl = url || (!archivo && process.env.DATABASE_URL);
  if (pgUrl) {
    return knex({
      client: 'pg',
      connection: { connectionString: pgUrl, ssl: process.env.PGSSL === 'false' ? false : { rejectUnauthorized: false } },
      migrations: { directory: MIGRACIONES },
      seeds: { directory: SEMILLAS },
    });
  }
  const filename = archivo || process.env.DB_FILE || path.join(__dirname, '..', 'data', 'agendamed.sqlite');
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(filename), { recursive: true });
  return knex({
    client: 'better-sqlite3',
    connection: { filename },
    useNullAsDefault: true,
    pool: { min: 1, max: 1, afterCreate: (conn, done) => { conn.pragma('foreign_keys = ON'); done(); } },
    migrations: { directory: MIGRACIONES },
    seeds: { directory: SEMILLAS },
  });
}

// Detecta violaciones de restricción UNIQUE en ambos motores
function esErrorUnico(err) {
  return err && (err.code === '23505' || String(err.code).startsWith('SQLITE_CONSTRAINT_UNIQUE') || /UNIQUE constraint failed/.test(err.message));
}

module.exports = { crearDb, esErrorUnico };
