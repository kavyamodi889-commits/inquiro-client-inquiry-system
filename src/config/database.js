/**
 * INQUIRO Database Configuration & PostgreSQL Connection Pool
 * Uses `pg` with a MySQL2-compatible async/await wrapper for parameterized queries.
 */

const { Pool, types } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env.local') });
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// Return BIGINT/COUNT (OID 20) as JS Number where safe, and keep TIMESTAMPs formatted cleanly
types.setTypeParser(20, (val) => parseInt(val, 10));

const connectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  null;

const useSsl =
  Boolean(connectionString && !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1')) ||
  process.env.DB_SSL === 'true';

const pgConfig = connectionString
  ? {
      connectionString,
      max: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {})
    }
  : {
      host: process.env.PGHOST || process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.PGPORT || process.env.DB_PORT || '5432', 10),
      user: process.env.PGUSER || process.env.DB_USER || 'postgres',
      password: process.env.PGPASSWORD || process.env.DB_PASSWORD || '',
      database: process.env.PGDATABASE || process.env.DB_NAME || 'client_inquiry_system',
      max: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {})
    };

const pgPool = new Pool(pgConfig);

/**
 * Convert MySQL-style `?` placeholders to PostgreSQL `$1, $2, ...`
 * ignoring `?` inside single-quoted string literals.
 */
function convertPlaceholders(sql) {
  let index = 0;
  let inSingleQuote = false;
  let out = '';

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      index++;
      out += `$${index}`;
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Execute a query on a pg Pool or PoolClient and return MySQL2-style `[rows, fields]`.
 */
async function runQuery(target, sql, params = []) {
  const trimmed = sql.trim();
  const isInsert = /^INSERT\s+INTO\s+/i.test(trimmed);
  const hasReturning = /\bRETURNING\b/i.test(trimmed);

  let pgSql = convertPlaceholders(trimmed);
  if (isInsert && !hasReturning) {
    pgSql = pgSql.replace(/;\s*$/, '') + ' RETURNING id';
  }

  let res;
  try {
    res = await target.query(pgSql, params);
  } catch (err) {
    // Fallback if INSERT target table has no `id` column
    if (isInsert && !hasReturning && /column "id" does not exist/i.test(err.message)) {
      res = await target.query(convertPlaceholders(trimmed), params);
    } else {
      throw err;
    }
  }

  if (isInsert || /^(UPDATE|DELETE)\s+/i.test(trimmed)) {
    const meta = {
      insertId: res.rows && res.rows[0] && res.rows[0].id !== undefined ? res.rows[0].id : undefined,
      affectedRows: res.rowCount || 0
    };
    return [meta, res.fields];
  }

  return [res.rows, res.fields];
}

const pool = {
  pgPool,
  execute(sql, params = []) {
    return runQuery(pgPool, sql, params);
  },
  query(sql, params = []) {
    return runQuery(pgPool, sql, params);
  },
  async getConnection() {
    const client = await pgPool.connect();
    return {
      execute(sql, params = []) {
        return runQuery(client, sql, params);
      },
      query(sql, params = []) {
        return runQuery(client, sql, params);
      },
      beginTransaction() {
        return client.query('BEGIN');
      },
      commit() {
        return client.query('COMMIT');
      },
      rollback() {
        return client.query('ROLLBACK');
      },
      release() {
        return client.release();
      }
    };
  },
  end() {
    return pgPool.end();
  }
};

async function testConnection() {
  try {
    const client = await pgPool.connect();
    await client.query('SELECT 1');
    console.log('[Database] Successfully connected to PostgreSQL database.');
    client.release();
    return true;
  } catch (err) {
    console.error(`[Database Error] PostgreSQL connection failed: ${err.message}`);
    return false;
  }
}

module.exports = {
  pool,
  pgPool,
  testConnection,
  dbConfig: pgConfig
};
