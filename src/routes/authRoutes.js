/**
 * INQUIRO Admin Authentication Routes
 */

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { requireAdmin } = require('../middleware/authMiddleware');
const { csrfProtection } = require('../middleware/csrfMiddleware');
const {
  loginLimiter,
  passwordResetLimiter
} = require('../middleware/rateLimitMiddleware');
const {
  validateLogin,
  validateChangePassword,
  validateForgotPassword,
  validateResetPassword
} = require('../middleware/validationMiddleware');

// Admin Login
router.post(
  '/login',
  loginLimiter,
  csrfProtection,
  validateLogin,
  authController.login
);

// Admin Logout
router.post(
  '/logout',
  csrfProtection,
  authController.logout
);

// Session Check
router.get(
  '/session',
  authController.getSession
);

// Forgot Password Request
router.post(
  '/forgot-password',
  passwordResetLimiter,
  csrfProtection,
  validateForgotPassword,
  authController.forgotPassword
);

// Reset Password with Token
router.post(
  '/reset-password',
  passwordResetLimiter,
  csrfProtection,
  validateResetPassword,
  authController.resetPassword
);

// Change Password (Authenticated)
router.post(
  '/change-password',
  requireAdmin,
  csrfProtection,
  validateChangePassword,
  authController.changePassword
);

module.exports = router;
