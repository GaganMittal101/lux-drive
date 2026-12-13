import mysql from 'mysql2/promise';

const env = process.env;
export const production = env.NODE_ENV === 'production';
export const port = Number(env.PORT || 3000);
export const origin = env.PUBLIC_ORIGIN ? new URL(env.PUBLIC_ORIGIN).origin : null;
export const showSamples = env.SHOW_SAMPLE_INVENTORY === 'true';
export const sessionSecret = env.SESSION_SECRET || '';
const host = env.DB_HOST || 'localhost';
const localDatabase = ['127.0.0.1', '::1', 'localhost'].includes(host);
const databaseCA = env.DB_SSL_CA_BASE64 ? Buffer.from(env.DB_SSL_CA_BASE64, 'base64') : undefined;
if (sessionSecret.length < 32) throw new Error('Set SESSION_SECRET in .env to a random value of at least 32 characters.');
if (!env.DB_USER) throw new Error('Set DB_USER and DB_PASSWORD in .env for your MySQL account.');
if (production && !origin?.startsWith('https://')) throw new Error('Set PUBLIC_ORIGIN to your HTTPS website in production.');

export const pool = mysql.createPool({
  host,
  port: Number(env.DB_PORT || 3306),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME || 'lux_drive_db',
  timezone: 'Z',
  charset: 'utf8mb4',
  connectionLimit: Number(env.DB_POOL_SIZE || 10),
  queueLimit: 50,
  allowPublicKeyRetrieval: localDatabase && !production && env.DB_SSL !== 'true',
  ...(env.DB_SSL === 'true' ? { ssl: { ca: databaseCA, rejectUnauthorized: true, verifyIdentity: true } } : {}),
});
pool.on('connection', connection => {
  connection.query("SET time_zone = '+00:00'", error => {
    if (error) connection.destroy();
  });
});

export async function query(sql, params = [], db = pool) {
  return (await db.execute(sql, params))[0];
}

export async function first(sql, params = [], db = pool) {
  return (await query(sql, params, db))[0] ?? null;
}

export async function transaction(work) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const outcome = await work(db);
    await db.commit();
    return outcome;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}
