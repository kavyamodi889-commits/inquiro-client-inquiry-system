/**
 * INQUIRO Authentication Middleware
 * Guards administrative endpoints and session state
 */

function requireAdmin(req, res, next) {
  if (req.session && req.session.adminId) {
    return next();
  }

  // If request is an API call, return 401 Unauthorized JSON
  if (req.originalUrl.startsWith('/api/') || req.xhr || req.headers.accept?.includes('application/json')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please sign in as an administrator.'
    });
  }

  // Otherwise redirect browser to login page
  return res.redirect('/login.html');
}

module.exports = {
  requireAdmin
};
