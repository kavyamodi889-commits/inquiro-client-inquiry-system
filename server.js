/**
 * INQUIRO Server Entry Point
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = require('./src/app');
const { testConnection } = require('./src/config/database');

const PORT = parseInt(process.env.PORT || '5000', 10);

async function startServer() {
  console.log('====================================================');
  console.log('   INQUIRO - Client Inquiry & Management System     ');
  console.log('   "Smarter Inquiries. Better Relationships."       ');
  console.log('====================================================');

  const isDbConnected = await testConnection();
  if (!isDbConnected) {
    console.error('[FATAL] Cannot start server without active MySQL database connection.');
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`[Server] Live and running on: http://localhost:${PORT}`);
    console.log(`[Public Landing]  -> http://localhost:${PORT}/`);
    console.log(`[Track Inquiry]   -> http://localhost:${PORT}/track-inquiry`);
    console.log(`[Admin Login]     -> http://localhost:${PORT}/login.html`);
    console.log(`[Admin Dashboard] -> http://localhost:${PORT}/dashboard.html`);
    console.log('====================================================');
  });

  // Graceful shutdown handling
  function shutdown(signal) {
    console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
    server.close(() => {
      console.log('[Server] HTTP server closed.');
      process.exit(0);
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer();
