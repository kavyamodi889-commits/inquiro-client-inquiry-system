/**
 * INQUIRO Authentication Controller
 * Admin login, session management, password resets, and account security
 */

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { pool } = require('../config/database');
const emailService = require('../services/emailService');

/**
 * Admin Login
 * POST /api/admin/login
 */
async function login(req, res) {
  const { email, password } = req.body;

  try {
    const [rows] = await pool.execute(
      'SELECT id, name, email, password_hash FROM admins WHERE email = ? LIMIT 1',
      [email.toLowerCase().trim()]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const admin = rows[0];
    const isPasswordValid = await bcrypt.compare(password, admin.password_hash);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    // Regenerate session to prevent session fixation attacks
    req.session.regenerate((err) => {
      if (err) {
        console.error('[Session Regenerate Error]:', err);
        return res.status(500).json({
          success: false,
          message: 'Failed to establish secure session. Please try again.'
        });
      }

      const newCsrfToken = crypto.randomBytes(32).toString('hex');
      req.session.adminId = admin.id;
      req.session.adminName = admin.name;
      req.session.adminEmail = admin.email;
      req.session.csrfToken = newCsrfToken;

      res.cookie('XSRF-TOKEN', newCsrfToken, {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/'
      });

      return res.json({
        success: true,
        message: 'Authentication successful. Welcome to INQUIRO CRM.',
        csrfToken: newCsrfToken,
        admin: {
          id: admin.id,
          name: admin.name,
          email: admin.email
        }
      });
    });

  } catch (error) {
    console.error('[Login Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Authentication system encountered an internal error.'
    });
  }
}

/**
 * Admin Logout
 * POST /api/admin/logout
 */
function logout(req, res) {
  req.session.destroy((err) => {
    if (err) {
      console.error('[Logout Error]:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to terminate session.'
      });
    }

    res.clearCookie('connect.sid', { path: '/' });
    res.clearCookie('XSRF-TOKEN', { path: '/' });

    return res.json({
      success: true,
      message: 'Successfully logged out.'
    });
  });
}

/**
 * Get Current Admin Session Status
 * GET /api/admin/session
 */
async function getSession(req, res) {
  if (req.session && req.session.adminId) {
    return res.json({
      authenticated: true,
      admin: {
        id: req.session.adminId,
        name: req.session.adminName,
        email: req.session.adminEmail
      }
    });
  }

  return res.json({
    authenticated: false
  });
}

/**
 * Admin Forgot Password
 * POST /api/admin/forgot-password
 */
async function forgotPassword(req, res) {
  const { email } = req.body;
  const cleanEmail = email.toLowerCase().trim();

  try {
    const [rows] = await pool.execute(
      'SELECT id, name, email FROM admins WHERE email = ? LIMIT 1',
      [cleanEmail]
    );

    if (rows.length > 0) {
      const admin = rows[0];
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

      // Invalidate existing unused tokens for this admin
      await pool.execute(
        'UPDATE password_reset_tokens SET used_at = NOW() WHERE admin_id = ? AND used_at IS NULL',
        [admin.id]
      );

      // Insert reset token with SQL-native interval
      await pool.execute(
        `INSERT INTO password_reset_tokens (admin_id, token_hash, expires_at, created_at)
         VALUES (?, ?, NOW() + INTERVAL '1 hour', NOW())`,
        [admin.id, tokenHash]
      );

      // Dispatch reset email
      await emailService.sendAdminPasswordResetEmail({
        adminName: admin.name,
        adminEmail: admin.email,
        resetToken: rawToken
      });
    }

    // Always return standard message to prevent email enumeration
    return res.json({
      success: true,
      message: 'If an administrator account exists for this email address, a password reset link has been dispatched.'
    });

  } catch (error) {
    console.error('[Forgot Password Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'An error occurred while processing the password reset request.'
    });
  }
}

/**
 * Admin Reset Password (with Token)
 * POST /api/admin/reset-password
 */
async function resetPassword(req, res) {
  const { token, newPassword } = req.body;

  try {
    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');

    const [tokenRows] = await pool.execute(
      `SELECT id, admin_id, expires_at, used_at,
              EXTRACT(EPOCH FROM (expires_at - NOW()))::integer AS remaining_seconds 
       FROM password_reset_tokens 
       WHERE token_hash = ? 
       LIMIT 1`,
      [tokenHash]
    );

    if (tokenRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired password reset link.'
      });
    }

    const tokenRecord = tokenRows[0];

    if (tokenRecord.used_at !== null) {
      return res.status(400).json({
        success: false,
        message: 'This password reset link has already been used.'
      });
    }

    if (tokenRecord.remaining_seconds <= 0) {
      return res.status(400).json({
        success: false,
        message: 'This password reset link has expired (1-hour validity). Please request a new one.'
      });
    }

    // Hash new password
    const saltRounds = 10;
    const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);

    // Update admin password
    await pool.execute(
      'UPDATE admins SET password_hash = ?, updated_at = NOW() WHERE id = ?',
      [newPasswordHash, tokenRecord.admin_id]
    );

    // Mark token used
    await pool.execute(
      'UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?',
      [tokenRecord.id]
    );

    // Invalidate sessions
    try {
      await pool.execute('DELETE FROM sessions WHERE sess::text LIKE ?', [`%"adminId":${tokenRecord.admin_id}%`]);
    } catch (e) {
      // Non-critical session cleanup error
    }

    return res.json({
      success: true,
      message: 'Your password has been successfully reset. You may now sign in with your new password.'
    });

  } catch (error) {
    console.error('[Reset Password Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to reset password. Please try again later.'
    });
  }
}

/**
 * Admin Change Password (Authenticated)
 * POST /api/admin/change-password
 */
async function changePassword(req, res) {
  const adminId = req.session.adminId;
  const { currentPassword, newPassword } = req.body;

  try {
    const [rows] = await pool.execute(
      'SELECT id, password_hash FROM admins WHERE id = ? LIMIT 1',
      [adminId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Administrator account not found.'
      });
    }

    const admin = rows[0];
    const isCurrentValid = await bcrypt.compare(currentPassword, admin.password_hash);

    if (!isCurrentValid) {
      return res.status(400).json({
        success: false,
        message: 'The current password provided is incorrect.'
      });
    }

    const saltRounds = 10;
    const newHash = await bcrypt.hash(newPassword, saltRounds);

    await pool.execute(
      'UPDATE admins SET password_hash = ?, updated_at = NOW() WHERE id = ?',
      [newHash, adminId]
    );

    return res.json({
      success: true,
      message: 'Password updated successfully.'
    });

  } catch (error) {
    console.error('[Change Password Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update password.'
    });
  }
}

module.exports = {
  login,
  logout,
  getSession,
  forgotPassword,
  resetPassword,
  changePassword
};
