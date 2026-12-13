/**
 * INQUIRO Admin Account Provisioning CLI Script
 * Usage: node scripts/create-admin.js "<name>" "<email>" "<password>"
 */

const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function createAdmin() {
  const args = process.argv.slice(2);
  const name = args[0] || 'System Admin';
  const email = (args[1] || 'admin@inquiro.com').toLowerCase().trim();
  const password = args[2] || 'Admin@1234';

  // Password policy check: min 8 chars, 1 uppercase, 1 lowercase, 1 digit, 1 special char
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+={}[\]:;"'<>,.?/~`|\\ ]).{8,}$/;
  if (!passwordRegex.test(password)) {
    console.error('Password does not meet security requirements:');
    console.error(' - Must be at least 8 characters long');
    console.error(' - Must contain at least one uppercase letter');
    console.error(' - Must contain at least one lowercase letter');
    console.error(' - Must contain at least one number');
    console.error(' - Must contain at least one special character');
    process.exit(1);
  }

  console.log(`--- Creating / Updating Admin Account: ${email} ---`);

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'client_inquiry_system'
  });

  try {
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    const [existing] = await connection.execute(
      'SELECT id, name, email FROM admins WHERE email = ?',
      [email]
    );

    if (existing.length > 0) {
      await connection.execute(
        'UPDATE admins SET name = ?, password_hash = ?, updated_at = NOW() WHERE id = ?',
        [name, passwordHash, existing[0].id]
      );
      console.log(`Successfully updated admin password for: ${email}`);
    } else {
      await connection.execute(
        'INSERT INTO admins (name, email, password_hash) VALUES (?, ?, ?)',
        [name, email, passwordHash]
      );
      console.log(`Successfully created new admin account for: ${email}`);
    }
  } catch (err) {
    console.error('Error creating admin account:', err.message);
    process.exit(1);
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  createAdmin();
}

module.exports = createAdmin;
