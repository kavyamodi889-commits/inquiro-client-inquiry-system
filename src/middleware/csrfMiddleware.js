/**
 * INQUIRO CSRF Protection Middleware
 * Provides session-bound CSRF token generation and verification
 */

const crypto = require('crypto');

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

function csrfProtection(req, res, next) {
  // Ensure session exists
  if (!req.session) {
    return next(new Error('Session required for CSRF protection'));
  }

  // Generate token if not already in session
  if (!req.session.csrfToken) {
    req.session.csrfToken = generateToken();
  }

  // Expose token to client in cookie (readable by frontend JS)
  res.cookie('XSRF-TOKEN', req.session.csrfToken, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/'
  });

  // Make available to templates or responses
  res.locals.csrfToken = req.session.csrfToken;

  // Safe HTTP methods do not require token verification
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  // Read token from headers or request body
  const clientToken =
    req.headers['x-csrf-token'] ||
    req.headers['xsrf-token'] ||
    req.body?._csrf ||
    req.query?._csrf;

  if (!clientToken || clientToken !== req.session.csrfToken) {
    return res.status(403).json({
      success: false,
      message: 'CSRF token validation failed. Invalid or missing security token.'
    });
  }

  next();
}

module.exports = {
  csrfProtection,
  generateToken
};
