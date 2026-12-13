/**
 * INQUIRO Dashboard & Inquiries Controller
 * Real MySQL statistics, searching, filtering, status updates, deletion, and CSV export
 */

const { pool } = require('../config/database');
const emailService = require('../services/emailService');
const smsService = require('../services/smsService');

/**
 * Get Real Database Statistics for KPI Cards
 * GET /api/admin/dashboard/stats
 */
async function getStats(req, res) {
  try {
    const [rows] = await pool.query(`
      SELECT 
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS "inProgress",
        SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed
      FROM inquiries;
    `);

    const stats = rows[0] || {};
    return res.json({
      success: true,
      data: {
        total: Number(stats.total || 0),
        pending: Number(stats.pending || 0),
        inProgress: Number(stats.inProgress || 0),
        completed: Number(stats.completed || 0)
      }
    });
  } catch (error) {
    console.error('[Dashboard Stats Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve dashboard statistics from database.'
    });
  }
}

/**
 * List Inquiries with Search, Filter & Pagination
 * GET /api/admin/inquiries
 */
async function getInquiries(req, res) {
  try {
    const search = (req.query.search || '').trim();
    const status = (req.query.status || '').trim();
    const service = (req.query.service || '').trim();
    const sortOrder = req.query.sort === 'asc' ? 'ASC' : 'DESC';

    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '10', 10)));
    const offset = (page - 1) * limit;

    const whereClauses = [];
    const queryParams = [];

    // Search by customer name or email (partial matching)
    if (search) {
      whereClauses.push('(name ILIKE ? OR email ILIKE ? OR tracking_id ILIKE ?)');
      const wildcard = `%${search}%`;
      queryParams.push(wildcard, wildcard, wildcard);
    }

    // Filter by status
    if (status && ['Pending', 'In Progress', 'Completed'].includes(status)) {
      whereClauses.push('status = ?');
      queryParams.push(status);
    }

    // Filter by service
    if (service) {
      whereClauses.push('service = ?');
      queryParams.push(service);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // Total count query
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) AS total FROM inquiries ${whereSql}`,
      queryParams
    );
    const totalRecords = countResult[0].total;
    const totalPages = Math.ceil(totalRecords / limit) || 1;

    // Data query with pagination
    const dataSql = `
      SELECT id, tracking_id, name, email, phone, service, message, status, created_at, updated_at
      FROM inquiries
      ${whereSql}
      ORDER BY created_at ${sortOrder}
      LIMIT ? OFFSET ?
    `;

    // Note: for LIMIT and OFFSET in mysql2 parameterized queries, pass them as numbers
    const [inquiries] = await pool.query(dataSql, [...queryParams, limit, offset]);

    return res.json({
      success: true,
      data: {
        inquiries,
        pagination: {
          total: totalRecords,
          page,
          limit,
          totalPages
        }
      }
    });

  } catch (error) {
    console.error('[Get Inquiries Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve inquiries list.'
    });
  }
}

/**
 * Get Specific Inquiry Details & Status History
 * GET /api/admin/inquiries/:id
 */
async function getInquiryDetails(req, res) {
  const inquiryId = parseInt(req.params.id, 10);
  if (isNaN(inquiryId)) {
    return res.status(400).json({ success: false, message: 'Invalid inquiry identifier.' });
  }

  try {
    const [inquiries] = await pool.execute(
      `SELECT id, tracking_id, name, email, phone, service, message, status, consent, ip_address, created_at, updated_at
       FROM inquiries 
       WHERE id = ? 
       LIMIT 1`,
      [inquiryId]
    );

    if (inquiries.length === 0) {
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }

    const inquiry = inquiries[0];

    // Status History
    const [history] = await pool.execute(
      `SELECT id, previous_status, new_status, updated_by, created_at 
       FROM inquiry_status_history 
       WHERE inquiry_id = ? 
       ORDER BY created_at ASC`,
      [inquiryId]
    );

    // Notification Logs
    const [logs] = await pool.execute(
      `SELECT id, notification_type, recipient, event_type, provider, delivery_status, error_message, sent_at
       FROM notification_logs 
       WHERE inquiry_id = ? 
       ORDER BY sent_at DESC`,
      [inquiryId]
    );

    return res.json({
      success: true,
      data: {
        inquiry,
        history,
        logs
      }
    });

  } catch (error) {
    console.error('[Get Inquiry Details Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load inquiry details.'
    });
  }
}

/**
 * Update Inquiry Status (with Database Transaction)
 * PATCH /api/admin/inquiries/:id/status
 */
async function updateInquiryStatus(req, res) {
  const inquiryId = parseInt(req.params.id, 10);
  const { status } = req.body;
  const adminName = req.session?.adminName || 'Administrator';

  if (isNaN(inquiryId)) {
    return res.status(400).json({ success: false, message: 'Invalid inquiry ID.' });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Fetch existing inquiry
    const [existing] = await connection.execute(
      'SELECT id, tracking_id, name, email, phone, service, status FROM inquiries WHERE id = ? FOR UPDATE',
      [inquiryId]
    );

    if (existing.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }

    const inquiry = existing[0];
    const previousStatus = inquiry.status;

    if (previousStatus === status) {
      await connection.rollback();
      connection.release();
      return res.json({
        success: true,
        message: `Inquiry status is already "${status}".`,
        data: inquiry
      });
    }

    // 1. Update Inquiry Status
    await connection.execute(
      'UPDATE inquiries SET status = ?, updated_at = NOW() WHERE id = ?',
      [status, inquiryId]
    );

    // 2. Insert Status History Record
    await connection.execute(
      `INSERT INTO inquiry_status_history 
        (inquiry_id, previous_status, new_status, updated_by, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [inquiryId, previousStatus, status, adminName]
    );

    // Commit transaction
    await connection.commit();
    connection.release();

    // Asynchronously dispatch notifications (decoupled from transaction)
    (async () => {
      try {
        const [settingsRows] = await pool.execute(
          'SELECT email_enabled, sms_enabled, notify_on_status_change, notify_on_completion FROM notification_settings WHERE id = 1 LIMIT 1'
        );
        const settings = settingsRows[0] || { email_enabled: 1, sms_enabled: 0, notify_on_status_change: 1, notify_on_completion: 1 };

        const isCompleted = status === 'Completed';
        const shouldEmail = settings.email_enabled && (isCompleted ? settings.notify_on_completion : settings.notify_on_status_change);
        const shouldSms = settings.sms_enabled && (isCompleted ? settings.notify_on_completion : settings.notify_on_status_change);

        if (shouldEmail) {
          await emailService.sendInquiryStatusUpdateEmail({
            customerName: inquiry.name,
            customerEmail: inquiry.email,
            trackingId: inquiry.tracking_id,
            previousStatus,
            newStatus: status,
            inquiryId: inquiry.id
          });
        }

        if (shouldSms) {
          if (isCompleted) {
            await smsService.sendInquiryCompletedSms({
              customerName: inquiry.name,
              phone: inquiry.phone,
              trackingId: inquiry.tracking_id,
              inquiryId: inquiry.id
            });
          } else {
            await smsService.sendInquiryStatusUpdateSms({
              customerName: inquiry.name,
              phone: inquiry.phone,
              trackingId: inquiry.tracking_id,
              newStatus: status,
              inquiryId: inquiry.id
            });
          }
        }
      } catch (notifErr) {
        console.error('[Status Notification Error]:', notifErr.message);
      }
    })();

    return res.json({
      success: true,
      message: `Status successfully updated to "${status}".`,
      data: {
        id: inquiry.id,
        trackingId: inquiry.tracking_id,
        previousStatus,
        status,
        updatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error('[Update Status Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update inquiry status.'
    });
  }
}

/**
 * Delete Inquiry (Protected DELETE request)
 * DELETE /api/admin/inquiries/:id
 */
async function deleteInquiry(req, res) {
  const inquiryId = parseInt(req.params.id, 10);

  if (isNaN(inquiryId)) {
    return res.status(400).json({ success: false, message: 'Invalid inquiry identifier.' });
  }

  try {
    const [existing] = await pool.execute(
      'SELECT id, tracking_id, name FROM inquiries WHERE id = ? LIMIT 1',
      [inquiryId]
    );

    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Inquiry record not found.' });
    }

    const item = existing[0];

    // Delete record (cascading foreign keys handle inquiry_status_history, otps, and logs)
    await pool.execute('DELETE FROM inquiries WHERE id = ?', [inquiryId]);

    return res.json({
      success: true,
      message: `Inquiry #${item.id} (${item.tracking_id}) for ${item.name} has been deleted permanently.`
    });

  } catch (error) {
    console.error('[Delete Inquiry Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete inquiry.'
    });
  }
}

/**
 * Export Inquiries as CSV
 * GET /api/admin/inquiries/export/csv
 */
async function exportInquiriesCSV(req, res) {
  try {
    const [inquiries] = await pool.query(`
      SELECT id, tracking_id, name, email, phone, service, status, created_at, message
      FROM inquiries
      ORDER BY created_at DESC
    `);

    // Escape CSV fields
    const escapeCsv = (str) => {
      if (str === null || str === undefined) return '""';
      const clean = String(str).replace(/"/g, '""');
      return `"${clean}"`;
    };

    const headers = ['Inquiry ID', 'Tracking ID', 'Customer Name', 'Email', 'Phone', 'Service', 'Status', 'Submission Date', 'Message'];
    const rows = [headers.join(',')];

    inquiries.forEach((item) => {
      rows.push([
        escapeCsv(item.id),
        escapeCsv(item.tracking_id),
        escapeCsv(item.name),
        escapeCsv(item.email),
        escapeCsv(item.phone),
        escapeCsv(item.service),
        escapeCsv(item.status),
        escapeCsv(item.created_at),
        escapeCsv(item.message)
      ].join(','));
    });

    const csvContent = rows.join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="inquiro-inquiries-export.csv"');
    return res.send(csvContent);

  } catch (error) {
    console.error('[CSV Export Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate CSV export.'
    });
  }
}

module.exports = {
  getStats,
  getInquiries,
  getInquiryDetails,
  updateInquiryStatus,
  deleteInquiry,
  exportInquiriesCSV
};
