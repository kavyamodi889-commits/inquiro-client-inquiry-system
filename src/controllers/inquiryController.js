/**
 * INQUIRO Inquiry Controller
 * Public inquiry submission, customer OTP verification, and status tracking
 */

const crypto = require('crypto');
const { pool } = require('../config/database');
const emailService = require('../services/emailService');
const smsService = require('../services/smsService');

/**
 * Generate a unique public tracking ID in format INQ-YYYY-XXXXXX
 */
async function generateUniqueTrackingId(connection) {
  const year = new Date().getFullYear();
  let trackingId = '';
  let isUnique = false;
  let attempts = 0;

  while (!isUnique && attempts < 10) {
    attempts++;
    const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
    trackingId = `INQ-${year}-${randomHex}`;

    const [rows] = await connection.execute(
      'SELECT id FROM inquiries WHERE tracking_id = ? LIMIT 1',
      [trackingId]
    );

    if (rows.length === 0) {
      isUnique = true;
    }
  }

  if (!isUnique) {
    trackingId = `INQ-${year}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  }

  return trackingId;
}

/**
 * Mask an email for privacy display (e.g. j***n@example.com)
 */
function maskEmail(email) {
  if (!email || !email.includes('@')) return '***@***.com';
  const [local, domain] = email.split('@');
  if (local.length <= 2) {
    return `${local[0]}*@${domain}`;
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

/**
 * Mask a phone number (e.g. +91 98****3210)
 */
function maskPhone(phone) {
  if (!phone || phone.length < 6) return '****';
  const start = phone.slice(0, 3);
  const end = phone.slice(-3);
  return `${start}****${end}`;
}

/**
 * Submit Customer Inquiry
 * POST /api/inquiries
 */
async function submitInquiry(req, res) {
  const { name, email, phone, service, message, consent } = req.body;
  const ipAddress = req.ip || req.connection?.remoteAddress || null;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const trackingId = await generateUniqueTrackingId(connection);
    const userConsent = consent === false || consent === 0 || consent === '0' ? 0 : 1;

    // Insert Inquiry
    const [insertResult] = await connection.execute(
      `INSERT INTO inquiries 
        (tracking_id, name, email, phone, service, message, status, consent, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?, ?, NOW())`,
      [trackingId, name, email, phone, service, message, userConsent, ipAddress]
    );

    const inquiryId = insertResult.insertId;

    // Record initial status history
    await connection.execute(
      `INSERT INTO inquiry_status_history 
        (inquiry_id, previous_status, new_status, updated_by, created_at)
       VALUES (?, 'None', 'Pending', 'Customer', NOW())`,
      [inquiryId]
    );

    await connection.commit();
    connection.release();

    // Query notification settings (asynchronous, decoupled from transaction)
    (async () => {
      try {
        const [settingsRows] = await pool.execute(
          'SELECT email_enabled, sms_enabled, notify_on_submission FROM notification_settings WHERE id = 1 LIMIT 1'
        );
        const settings = settingsRows[0] || { email_enabled: 1, sms_enabled: 0, notify_on_submission: 1 };

        if (settings.email_enabled && settings.notify_on_submission) {
          await emailService.sendInquirySubmissionEmail({
            customerName: name,
            customerEmail: email,
            trackingId,
            service,
            inquiryId
          });
        }

        if (settings.sms_enabled && settings.notify_on_submission) {
          await smsService.sendInquirySubmissionSms({
            customerName: name,
            phone,
            trackingId,
            inquiryId
          });
        }
      } catch (notifErr) {
        console.error('[Notification Trigger Error]:', notifErr.message);
      }
    })();

    return res.status(201).json({
      success: true,
      message: 'Your inquiry has been submitted successfully! Check your email or phone for tracking information.',
      data: {
        trackingId,
        name,
        service,
        status: 'Pending',
        createdAt: new Date().toISOString()
      }
    });

  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error('[Inquiry Submission Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to process your inquiry. Please try again later.'
    });
  }
}

/**
 * Step 1: Request OTP for Customer Tracking
 * POST /api/inquiries/track/request-otp
 */
async function requestTrackingOtp(req, res) {
  const { trackingId } = req.body;

  try {
    const [inquiryRows] = await pool.execute(
      'SELECT id, tracking_id, name, email, phone FROM inquiries WHERE tracking_id = ? LIMIT 1',
      [trackingId.toUpperCase().trim()]
    );

    if (inquiryRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No inquiry found matching this tracking identifier. Please check and try again.'
      });
    }

    const inquiry = inquiryRows[0];

    // Generate 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString();
    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    // Invalidate prior unused OTPs for this inquiry
    await pool.execute(
      'UPDATE customer_verification_otps SET expires_at = NOW() WHERE inquiry_id = ? AND verified_at IS NULL',
      [inquiry.id]
    );

    // Save hashed OTP with SQL-native DATE_ADD to avoid JS/MySQL timezone mismatch
    await pool.execute(
      `INSERT INTO customer_verification_otps 
        (inquiry_id, otp_hash, recipient, attempts, expires_at, created_at)
       VALUES (?, ?, ?, 0, DATE_ADD(NOW(), INTERVAL 10 MINUTE), NOW())`,
      [inquiry.id, otpHash, inquiry.email]
    );

    // Dispatch OTP via Email and SMS
    await emailService.sendCustomerTrackingOtpEmail({
      customerName: inquiry.name,
      customerEmail: inquiry.email,
      trackingId: inquiry.tracking_id,
      otp,
      inquiryId: inquiry.id
    });

    await smsService.sendCustomerTrackingOtpSms({
      customerName: inquiry.name,
      phone: inquiry.phone,
      trackingId: inquiry.tracking_id,
      otp,
      inquiryId: inquiry.id
    });

    return res.json({
      success: true,
      message: 'A 6-digit verification code has been dispatched to your registered email and phone.',
      data: {
        trackingId: inquiry.tracking_id,
        maskedEmail: maskEmail(inquiry.email),
        maskedPhone: maskPhone(inquiry.phone),
        devOtp: otp,
        isSimulated: !emailService.isSmtpConfigured && !smsService.isTwilioConfigured
      }
    });

  } catch (err) {
    console.error('[Request Tracking OTP Error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to send verification code. Please try again.'
    });
  }
}

/**
 * Step 2: Verify OTP
 * POST /api/inquiries/track/verify-otp
 */
async function verifyTrackingOtp(req, res) {
  const { trackingId, otp } = req.body;

  try {
    const [inquiryRows] = await pool.execute(
      'SELECT id, tracking_id FROM inquiries WHERE tracking_id = ? LIMIT 1',
      [trackingId.toUpperCase().trim()]
    );

    if (inquiryRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Invalid inquiry identifier.'
      });
    }

    const inquiry = inquiryRows[0];

    // Find active OTP record
    const [otpRows] = await pool.execute(
      `SELECT id, otp_hash, attempts, expires_at, verified_at,
              TIMESTAMPDIFF(SECOND, NOW(), expires_at) as remaining_seconds
       FROM customer_verification_otps 
       WHERE inquiry_id = ? 
       ORDER BY id DESC 
       LIMIT 1`,
      [inquiry.id]
    );

    if (otpRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No verification request found. Please request a new code.'
      });
    }

    const record = otpRows[0];

    // Check expiry
    if (record.remaining_seconds <= 0 || record.verified_at !== null) {
      return res.status(400).json({
        success: false,
        message: 'The verification code has expired. Please request a new one.'
      });
    }

    // Check attempt limit
    if (record.attempts >= 5) {
      return res.status(429).json({
        success: false,
        message: 'Maximum verification attempts exceeded. Please request a new code.'
      });
    }

    // Verify hash
    const inputHash = crypto.createHash('sha256').update(otp.trim()).digest('hex');
    if (inputHash !== record.otp_hash) {
      await pool.execute(
        'UPDATE customer_verification_otps SET attempts = attempts + 1 WHERE id = ?',
        [record.id]
      );
      return res.status(400).json({
        success: false,
        message: `Incorrect verification code. ${4 - record.attempts} attempts remaining.`
      });
    }

    // Mark verified
    await pool.execute(
      'UPDATE customer_verification_otps SET verified_at = NOW() WHERE id = ?',
      [record.id]
    );

    // Create tracking session / grant access token
    const verificationToken = crypto.randomBytes(32).toString('hex');
    req.session.verifiedInquiry = {
      trackingId: inquiry.tracking_id,
      token: verificationToken,
      verifiedAt: Date.now()
    };

    return req.session.save((saveErr) => {
      if (saveErr) console.error('[Session Save Error]:', saveErr);
      return res.json({
        success: true,
        message: 'Identity verified successfully.',
        data: {
          trackingId: inquiry.tracking_id,
          verificationToken
        }
      });
    });

  } catch (err) {
    console.error('[Verify OTP Error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to verify code. Please try again.'
    });
  }
}

/**
 * Step 3: Get Inquiry Status & Timeline (Direct Public Tracking by Tracking ID)
 * GET /api/inquiries/track/:trackingId/status
 */
async function getInquiryTrackingStatus(req, res) {
  const { trackingId } = req.params;
  const upperTrackingId = trackingId.toUpperCase().trim();

  try {
    const [inquiries] = await pool.execute(
      `SELECT id, tracking_id, name, email, phone, service, message, status, created_at, updated_at 
       FROM inquiries 
       WHERE tracking_id = ? 
       LIMIT 1`,
      [upperTrackingId]
    );

    if (inquiries.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Inquiry record not found. Please check your tracking ID.'
      });
    }

    const inquiry = inquiries[0];

    // Fetch official status history
    const [history] = await pool.execute(
      `SELECT id, previous_status, new_status, updated_by, created_at 
       FROM inquiry_status_history 
       WHERE inquiry_id = ? 
       ORDER BY created_at ASC`,
      [inquiry.id]
    );

    return res.json({
      success: true,
      data: {
        trackingId: inquiry.tracking_id,
        customerName: inquiry.name,
        service: inquiry.service,
        status: inquiry.status,
        message: inquiry.message,
        createdAt: inquiry.created_at,
        updatedAt: inquiry.updated_at,
        timeline: history.map((item) => ({
          id: item.id,
          previousStatus: item.previous_status,
          status: item.new_status,
          updatedBy: item.updated_by,
          timestamp: item.created_at
        }))
      }
    });

  } catch (err) {
    console.error('[Get Tracking Status Error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve inquiry status details.'
    });
  }
}

module.exports = {
  submitInquiry,
  requestTrackingOtp,
  verifyTrackingOtp,
  getInquiryTrackingStatus
};
