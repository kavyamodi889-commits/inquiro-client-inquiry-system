/**
 * INQUIRO Express Application
 * Modern SaaS Architecture with Security, Persistence, and REST APIs
 */

const express = require('express');
const path = require('path');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const crypto = require('crypto');

const { dbConfig } = require('./config/database');
const { requireAdmin } = require('./middleware/authMiddleware');

// Route imports
const inquiryRoutes = require('./routes/inquiryRoutes');
const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const settingsRoutes = require('./routes/settingsRoutes');

const app = express();

// Trust proxy for rate limiter & secure cookies if behind reverse proxy
app.set('trust proxy', 1);

// Security Headers with Helmet
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://cdn.jsdelivr.net',
          'https://cdnjs.cloudflare.com'
        ],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://cdn.jsdelivr.net',
          'https://fonts.googleapis.com'
        ],
        fontSrc: [
          "'self'",
          'https://fonts.gstatic.com',
          'https://cdn.jsdelivr.net'
        ],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false
  })
);

// HTTP Logging in non-test mode
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Request parsers with size limit protection
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());

// Persistent MySQL Session Store
const sessionStore = new MySQLStore({
  host: dbConfig.host,
  port: dbConfig.port,
  user: dbConfig.user,
  password: dbConfig.password,
  database: dbConfig.database,
  clearExpired: true,
  checkExpirationInterval: 900000, // 15 minutes
  expiration: 86400000, // 1 day
  createDatabaseTable: true,
  schema: {
    tableName: 'sessions',
    columnNames: {
      session_id: 'session_id',
      expires: 'expires',
      data: 'data'
    }
  }
});

// Configure Session Middleware
app.use(
  session({
    key: 'connect.sid',
    secret: process.env.SESSION_SECRET || 'inquiro_fallback_session_secret_key_2026',
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
  })
);

// Ensure CSRF token cookie is set for every session
app.use((req, res, next) => {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  res.cookie('XSRF-TOKEN', req.session.csrfToken, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/'
  });
  next();
});

// CSRF Token retrieval endpoint for frontend JS
app.get('/api/csrf-token', (req, res) => {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  return res.json({ csrfToken: req.session.csrfToken });
});

// Friendly public route rewrites
const publicDir = path.join(__dirname, '../public');

app.get('/', (req, res) => res.sendFile(path.join(publicDir, 'index.html')));
app.get('/track-inquiry', (req, res) => res.sendFile(path.join(publicDir, 'track-inquiry.html')));
app.get('/verify-inquiry', (req, res) => res.sendFile(path.join(publicDir, 'verify-inquiry.html')));
app.get('/inquiry-status', (req, res) => res.sendFile(path.join(publicDir, 'inquiry-status.html')));
app.get('/login', (req, res) => res.sendFile(path.join(publicDir, 'login.html')));

// Friendly admin route rewrites (Protected)
app.get('/admin/dashboard', requireAdmin, (req, res) => res.sendFile(path.join(publicDir, 'dashboard.html')));
app.get('/dashboard.html', requireAdmin, (req, res) => res.sendFile(path.join(publicDir, 'dashboard.html')));
app.get('/admin/settings', requireAdmin, (req, res) => res.sendFile(path.join(publicDir, 'admin-settings.html')));
app.get('/admin/notifications', requireAdmin, (req, res) => res.sendFile(path.join(publicDir, 'admin-settings.html')));
app.get('/admin/notification-logs', requireAdmin, (req, res) => res.sendFile(path.join(publicDir, 'admin-notification-logs.html')));
app.get('/admin/change-password', requireAdmin, (req, res) => res.sendFile(path.join(publicDir, 'admin-change-password.html')));
app.get('/admin/forgot-password', (req, res) => res.sendFile(path.join(publicDir, 'admin-forgot-password.html')));
app.get('/admin/reset-password', (req, res) => res.sendFile(path.join(publicDir, 'admin-reset-password.html')));

// Serve static assets
app.use(express.static(publicDir));

// API Routes
app.use('/api/inquiries', inquiryRoutes);
app.use('/api/admin', authRoutes);
app.use('/api/admin', dashboardRoutes);
app.use('/api/admin', settingsRoutes);

// 404 Handler for undefined API endpoints
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint '${req.originalUrl}' not found.`
  });
});

// Fallback 404 for general URLs
app.use((req, res) => {
  res.status(404).sendFile(path.join(publicDir, 'index.html'));
});

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('[Application Error]:', err);

  const statusCode = err.status || 500;
  const message = process.env.NODE_ENV === 'production'
    ? 'An unexpected internal server error occurred.'
    : err.message || 'Server error';

  res.status(statusCode).json({
    success: false,
    message
  });
});

module.exports = app;
