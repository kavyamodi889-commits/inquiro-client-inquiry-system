/**
 * INQUIRO Database Initialization & Migration Script
 * Reads and executes database/client_inquiry_system.sql
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function initDatabase() {
  console.log('--- INQUIRO Database Initialization ---');
  const host = process.env.DB_HOST || '127.0.0.1';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const databaseName = process.env.DB_NAME || 'client_inquiry_system';

  console.log(`Connecting to MySQL at ${host}:${port} as user '${user}'...`);

  // Connect to MySQL server first (without database selected)
  const connection = await mysql.createConnection({
    host,
    port,
    user,
    password,
    multipleStatements: true
  });

  try {
    console.log(`Creating database '${databaseName}' if not exists...`);
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await connection.query(`USE \`${databaseName}\`;`);

    const sqlFilePath = path.join(__dirname, 'client_inquiry_system.sql');
    console.log(`Reading SQL file from: ${sqlFilePath}...`);
    const sqlContent = fs.readFileSync(sqlFilePath, 'utf8');

    console.log('Executing database schema and seed data...');
    await connection.query(sqlContent);

    console.log('Database initialization completed successfully!');

    // Verify tables
    const [tables] = await connection.query('SHOW TABLES;');
    console.log(`Found ${tables.length} tables in '${databaseName}':`);
    tables.forEach((row) => {
      console.log(` - ${Object.values(row)[0]}`);
    });

    // Verify admin
    const [admins] = await connection.query('SELECT id, name, email FROM admins;');
    console.log(`Configured Admins: ${admins.length}`);
    admins.forEach((admin) => {
      console.log(` - Admin: ${admin.name} (${admin.email})`);
    });

    // Verify inquiries
    const [inquiries] = await connection.query('SELECT COUNT(*) as count FROM inquiries;');
    console.log(`Total Inquiries Seeded: ${inquiries[0].count}`);

  } catch (err) {
    console.error('Database initialization failed:', err.message);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  initDatabase();
}

module.exports = initDatabase;
