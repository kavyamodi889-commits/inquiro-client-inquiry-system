/**
 * INQUIRO Database Initialization & Migration Script (PostgreSQL)
 * Reads and executes database/postgres_schema.sql
 */

const fs = require('fs');
const path = require('path');
const { pgPool } = require('../src/config/database');

async function initDatabase() {
  console.log('--- INQUIRO PostgreSQL Database Initialization ---');

  try {
    const sqlFilePath = path.join(__dirname, 'postgres_schema.sql');
    console.log(`Reading SQL file from: ${sqlFilePath}...`);
    const sqlContent = fs.readFileSync(sqlFilePath, 'utf8');

    console.log('Executing PostgreSQL schema and seed data...');
    await pgPool.query(sqlContent);

    console.log('Database initialization completed successfully!');

    const tablesRes = await pgPool.query(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;"
    );
    console.log(`Found ${tablesRes.rows.length} tables in 'public':`);
    tablesRes.rows.forEach((row) => {
      console.log(` - ${row.tablename}`);
    });

    const adminsRes = await pgPool.query('SELECT id, name, email FROM admins;');
    console.log(`Configured Admins: ${adminsRes.rows.length}`);
    adminsRes.rows.forEach((admin) => {
      console.log(` - Admin: ${admin.name} (${admin.email})`);
    });

    const inquiriesRes = await pgPool.query('SELECT COUNT(*)::int AS count FROM inquiries;');
    console.log(`Total Inquiries Seeded: ${inquiriesRes.rows[0].count}`);
  } catch (err) {
    console.error('Database initialization failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pgPool.end();
  }
}

if (require.main === module) {
  initDatabase();
}

module.exports = initDatabase;
