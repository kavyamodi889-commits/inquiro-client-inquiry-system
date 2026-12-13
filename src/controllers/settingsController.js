/**
 * INQUIRO Admin Settings & Notification Logs Controller
 * Manages system notification toggles and audit trails
 */

const { pool } = require('../config/database');
const { isSmtpConfigured } = require('../services/emailService');
const { isTwilioConfigured } = require('../services/smsService');

/**
 * Get Notification Settings & Provider Status
 * GET /api/admin/settings/notifications
 */
async function getNotificationSettings(req, res) {
  try {
    const [rows] = await pool.query('SELECT * FROM notification_settings WHERE id = 1 LIMIT 1');
    const settings = rows[0] || {
      email_enabled: 1,
      sms_enabled: 0,
      notify_on_submission: 1,
      notify_on_status_change: 1,
      notify_on_completion: 1
    };

    return res.json({
      success: true,
      data: {
        settings: {
          emailEnabled: Boolean(settings.email_enabled),
          smsEnabled: Boolean(settings.sms_enabled),
          notifyOnSubmission: Boolean(settings.notify_on_submission),
          notifyOnStatusChange: Boolean(settings.notify_on_status_change),
          notifyOnCompletion: Boolean(settings.notify_on_completion)
        },
        providers: {
          email: {
            name: isSmtpConfigured ? 'Custom SMTP Server' : 'Simulated SMTP Transport',
            isConfigured: isSmtpConfigured,
            host: process.env.SMTP_HOST || 'Not configured',
            from: process.env.EMAIL_FROM || 'notifications@inquiro.com'
          },
          sms: {
            name: isTwilioConfigured ? 'Twilio SMS Gateway' : 'Simulated Mock Gateway',
            isConfigured: isTwilioConfigured,
            providerType: process.env.SMS_PROVIDER || 'mock'
          }
        }
      }
    });

  } catch (error) {
    console.error('[Get Settings Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve notification configuration.'
    });
  }
}

/**
 * Update Notification Settings
 * PUT /api/admin/settings/notifications
 */
async function updateNotificationSettings(req, res) {
  const {
    emailEnabled,
    smsEnabled,
    notifyOnSubmission,
    notifyOnStatusChange,
    notifyOnCompletion
  } = req.body;

  try {
    await pool.execute(
      `UPDATE notification_settings 
       SET email_enabled = ?, 
           sms_enabled = ?, 
           notify_on_submission = ?, 
           notify_on_status_change = ?, 
           notify_on_completion = ?,
           updated_at = NOW()
       WHERE id = 1`,
      [
        emailEnabled ? 1 : 0,
        smsEnabled ? 1 : 0,
        notifyOnSubmission ? 1 : 0,
        notifyOnStatusChange ? 1 : 0,
        notifyOnCompletion ? 1 : 0
      ]
    );

    return res.json({
      success: true,
      message: 'Notification settings successfully updated.'
    });

  } catch (error) {
    console.error('[Update Settings Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to save notification settings.'
    });
  }
}

/**
 * Get Notification Logs with Filtering & Pagination
 * GET /api/admin/notification-logs
 */
async function getNotificationLogs(req, res) {
  try {
    const type = (req.query.type || '').trim().toUpperCase();
    const status = (req.query.status || '').trim().toUpperCase();
    const search = (req.query.search || '').trim();

    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '15', 10)));
    const offset = (page - 1) * limit;

    const whereClauses = [];
    const queryParams = [];

    if (type && ['EMAIL', 'SMS'].includes(type)) {
      whereClauses.push('notification_type = ?');
      queryParams.push(type);
    }

    if (status && ['SENT', 'FAILED', 'SIMULATED'].includes(status)) {
      whereClauses.push('delivery_status = ?');
      queryParams.push(status);
    }

    if (search) {
      whereClauses.push('(recipient ILIKE ? OR event_type ILIKE ? OR error_message ILIKE ?)');
      const wild = `%${search}%`;
      queryParams.push(wild, wild, wild);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM notification_logs ${whereSql}`,
      queryParams
    );
    const totalRecords = countRows[0].total;
    const totalPages = Math.ceil(totalRecords / limit) || 1;

    const [logs] = await pool.query(
      `SELECT id, inquiry_id, notification_type, recipient, event_type, provider, delivery_status, provider_message_id, error_message, sent_at
       FROM notification_logs 
       ${whereSql}
       ORDER BY sent_at DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, limit, offset]
    );

    return res.json({
      success: true,
      data: {
        logs,
        pagination: {
          total: totalRecords,
          page,
          limit,
          totalPages
        }
      }
    });

  } catch (error) {
    console.error('[Get Notification Logs Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch notification logs.'
    });
  }
}

module.exports = {
  getNotificationSettings,
  updateNotificationSettings,
  getNotificationLogs
};
