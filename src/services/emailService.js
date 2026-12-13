/**
 * INQUIRO Email Notification Service
 * Transports: Nodemailer SMTP with fallback to simulated logger
 * Automatic logging into `notification_logs` table
 */

const nodemailer = require('nodemailer');
const path = require('path');
const { pool } = require('../config/database');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// Setup Nodemailer transporter
let transporter = null;
const isSmtpConfigured = Boolean(
  process.env.SMTP_HOST &&
  process.env.SMTP_USER &&
  process.env.SMTP_PASS
);

if (isSmtpConfigured) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

/**
 * Log notification outcome into MySQL `notification_logs` table
 */
async function recordNotificationLog({
  inquiryId = null,
  recipient,
  eventType,
  provider = 'NODEMAILER_SMTP',
  deliveryStatus,
  providerMessageId = null,
  errorMessage = null
}) {
  try {
    await pool.execute(
      `INSERT INTO notification_logs 
        (inquiry_id, notification_type, recipient, event_type, provider, delivery_status, provider_message_id, error_message, sent_at)
       VALUES (?, 'EMAIL', ?, ?, ?, ?, ?, ?, NOW())`,
      [inquiryId, recipient, eventType, provider, deliveryStatus, providerMessageId, errorMessage]
    );
  } catch (err) {
    console.error('[NotificationLog Error] Failed to write notification log:', err.message);
  }
}

/**
 * Core send helper
 */
async function sendEmail({ to, subject, html, text, inquiryId = null, eventType = 'GENERAL' }) {
  const from = process.env.EMAIL_FROM || '"INQUIRO Notifications" <notifications@inquiro.com>';

  if (!isSmtpConfigured || !transporter) {
    // Simulated delivery (ideal for local testing / demo without live SMTP)
    const simulatedMessageId = `sim_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    console.log(`[Email Service - Simulated] To: ${to} | Subject: ${subject}`);
    await recordNotificationLog({
      inquiryId,
      recipient: to,
      eventType,
      provider: 'SIMULATED_TRANSPORTER',
      deliveryStatus: 'SIMULATED',
      providerMessageId: simulatedMessageId,
      errorMessage: 'SMTP not configured; simulated successfully in local mode.'
    });
    return { success: true, simulated: true, messageId: simulatedMessageId };
  }

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html
    });

    await recordNotificationLog({
      inquiryId,
      recipient: to,
      eventType,
      provider: 'NODEMAILER_SMTP',
      deliveryStatus: 'SENT',
      providerMessageId: info.messageId,
      errorMessage: null
    });

    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`[Email Service Error] Failed sending to ${to}:`, error.message);
    await recordNotificationLog({
      inquiryId,
      recipient: to,
      eventType,
      provider: 'NODEMAILER_SMTP',
      deliveryStatus: 'FAILED',
      providerMessageId: null,
      errorMessage: error.message
    });
    return { success: false, error: error.message };
  }
}

/**
 * Standard branded HTML Email Template
 */
function buildHtmlTemplate({ title, preheader, headline, bodyContent, ctaText, ctaUrl, badgeText = null, badgeColor = '#635BFF' }) {
  const badgeHtml = badgeText
    ? `<div style="display:inline-block; padding: 4px 12px; font-size: 12px; font-weight: 700; border-radius: 9999px; background: ${badgeColor}15; color: ${badgeColor}; border: 1px solid ${badgeColor}30; margin-bottom: 16px;">${badgeText}</div>`
    : '';

  const ctaHtml = ctaText && ctaUrl
    ? `<div style="margin: 28px 0;">
        <a href="${ctaUrl}" style="background-color: #635BFF; color: #FFFFFF; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600; display: inline-block; box-shadow: 0 2px 4px rgba(99, 91, 255, 0.2);">
          ${ctaText} &rarr;
        </a>
       </div>`
    : '';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F7F8FC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #1D2939; line-height: 1.6;">
  <span style="display: none !important; visibility: hidden; opacity: 0; color: transparent; height: 0; width: 0;">${preheader || ''}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F7F8FC; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 580px; background-color: #FFFFFF; border-radius: 12px; border: 1px solid #EAECF0; box-shadow: 0 4px 12px rgba(16, 24, 40, 0.05); overflow: hidden;" cellspacing="0" cellpadding="0" border="0">
          <!-- Header -->
          <tr>
            <td style="padding: 28px 32px; border-bottom: 1px solid #EAECF0; background-color: #FFFFFF;">
              <div style="font-size: 20px; font-weight: 800; color: #101828; letter-spacing: -0.5px;">
                <span style="color: #635BFF;">INQU</span>IRO
              </div>
              <div style="font-size: 12px; color: #667085; margin-top: 2px;">Smarter Inquiries. Better Relationships.</div>
            </td>
          </tr>
          <!-- Body Content -->
          <tr>
            <td style="padding: 32px;">
              ${badgeHtml}
              <h1 style="font-size: 20px; font-weight: 700; color: #101828; margin: 0 0 16px 0; line-height: 1.3;">
                ${headline}
              </h1>
              <div style="font-size: 14px; color: #475467; line-height: 1.6;">
                ${bodyContent}
              </div>
              ${ctaHtml}
              <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid #F2F4F7; font-size: 12px; color: #98A2B3;">
                If you did not make this request or believe this to be an error, please reach out to our team at support@inquiro.com.
              </div>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; background-color: #F8F9FC; font-size: 12px; color: #667085; text-align: center; border-top: 1px solid #EAECF0;">
              &copy; ${new Date().getFullYear()} INQUIRO CRM. All rights reserved. Professional Inquiry & Management System.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * Event A: Customer Inquiry Submission Confirmation
 */
async function sendInquirySubmissionEmail({ customerName, customerEmail, trackingId, service, inquiryId }) {
  const appUrl = process.env.APP_URL || 'http://localhost:5000';
  const trackingUrl = `${appUrl}/track-inquiry?trackingId=${encodeURIComponent(trackingId)}`;

  const subject = `Your Inquiry Has Been Received – Inquiro [${trackingId}]`;
  const bodyContent = `
    <p>Dear <strong>${customerName}</strong>,</p>
    <p>Thank you for reaching out to us. We have successfully received your inquiry regarding <strong>${service}</strong>.</p>
    <div style="background-color: #F8F9FC; border-radius: 8px; padding: 16px; margin: 16px 0; border: 1px solid #EAECF0;">
      <p style="margin: 0 0 8px 0; font-size: 13px; color: #667085;">Your Unique Tracking Identifier:</p>
      <p style="margin: 0; font-size: 18px; font-weight: 700; color: #635BFF; letter-spacing: 1px;">${trackingId}</p>
    </div>
    <p>Our team is currently reviewing your request and will provide timely updates. You can track real-time progress of your inquiry anytime using our secure tracking portal.</p>
  `;

  const html = buildHtmlTemplate({
    title: 'Inquiry Received - Inquiro',
    preheader: `Inquiry confirmation for ${customerName} (${trackingId})`,
    headline: 'Your inquiry has been received',
    badgeText: 'PENDING REVIEW',
    badgeColor: '#F79009',
    bodyContent,
    ctaText: 'Track Your Inquiry',
    ctaUrl: trackingUrl
  });

  const text = `Dear ${customerName},\n\nThank you for reaching out to us. Your inquiry regarding ${service} has been received.\n\nTracking ID: ${trackingId}\nTrack online: ${trackingUrl}\n\nINQUIRO Team`;

  return sendEmail({
    to: customerEmail,
    subject,
    html,
    text,
    inquiryId,
    eventType: 'INQUIRY_SUBMITTED'
  });
}

/**
 * Event B: Inquiry Status Update
 */
async function sendInquiryStatusUpdateEmail({ customerName, customerEmail, trackingId, previousStatus, newStatus, inquiryId }) {
  const appUrl = process.env.APP_URL || 'http://localhost:5000';
  const trackingUrl = `${appUrl}/track-inquiry?trackingId=${encodeURIComponent(trackingId)}`;

  const isCompleted = newStatus === 'Completed';
  const badgeColor = isCompleted ? '#12B76A' : (newStatus === 'In Progress' ? '#635BFF' : '#F79009');

  const subject = `Inquiry Status Update: ${newStatus} – Inquiro [${trackingId}]`;
  const bodyContent = `
    <p>Dear <strong>${customerName}</strong>,</p>
    <p>There is an update on your inquiry (Tracking ID: <strong>${trackingId}</strong>).</p>
    <div style="background-color: #F8F9FC; border-radius: 8px; padding: 16px; margin: 16px 0; border: 1px solid #EAECF0;">
      <table style="width: 100%; font-size: 13px;" cellspacing="0" cellpadding="4">
        <tr>
          <td style="color: #667085; width: 40%;">Previous Status:</td>
          <td style="font-weight: 600; color: #475467;">${previousStatus}</td>
        </tr>
        <tr>
          <td style="color: #667085;">Updated Status:</td>
          <td style="font-weight: 700; color: ${badgeColor};">${newStatus}</td>
        </tr>
        <tr>
          <td style="color: #667085;">Updated At:</td>
          <td style="color: #475467;">${new Date().toLocaleString()}</td>
        </tr>
      </table>
    </div>
    <p>${isCompleted ? 'Your inquiry has been successfully fulfilled. If you have any further questions, please do not hesitate to reach out.' : 'Our team is actively working on your request and will keep you informed of further developments.'}</p>
  `;

  const html = buildHtmlTemplate({
    title: `Inquiry Status: ${newStatus} - Inquiro`,
    preheader: `Inquiry ${trackingId} updated to ${newStatus}`,
    headline: isCompleted ? 'Your inquiry has been completed' : 'Inquiry status update',
    badgeText: newStatus.toUpperCase(),
    badgeColor,
    bodyContent,
    ctaText: 'View Status Details',
    ctaUrl: trackingUrl
  });

  const text = `Dear ${customerName},\n\nYour inquiry [${trackingId}] status has been updated to: ${newStatus} (Previous: ${previousStatus}).\nTrack online: ${trackingUrl}\n\nINQUIRO Team`;

  return sendEmail({
    to: customerEmail,
    subject,
    html,
    text,
    inquiryId,
    eventType: isCompleted ? 'INQUIRY_COMPLETED' : 'STATUS_UPDATED'
  });
}

/**
 * Event D: Admin Password Reset Link
 */
async function sendAdminPasswordResetEmail({ adminName, adminEmail, resetToken }) {
  const appUrl = process.env.APP_URL || 'http://localhost:5000';
  const resetUrl = `${appUrl}/admin-reset-password.html?token=${encodeURIComponent(resetToken)}`;

  const subject = `Reset Your INQUIRO Admin Password`;
  const bodyContent = `
    <p>Hello <strong>${adminName}</strong>,</p>
    <p>A request was received to reset the administrator password for your INQUIRO account (<strong>${adminEmail}</strong>).</p>
    <p>Click the button below to set a new password. For security reasons, this link will expire in <strong>15 minutes</strong> and can only be used once.</p>
  `;

  const html = buildHtmlTemplate({
    title: 'Reset Your Admin Password - Inquiro',
    preheader: 'Admin password reset request for INQUIRO CRM',
    headline: 'Password Reset Request',
    badgeText: 'SECURITY NOTICE',
    badgeColor: '#F04438',
    bodyContent,
    ctaText: 'Reset Password',
    ctaUrl: resetUrl
  });

  const text = `Hello ${adminName},\n\nA password reset was requested for your INQUIRO account.\nReset link (valid 15m): ${resetUrl}\n\nIf you did not request this, please disregard.\nINQUIRO Security`;

  return sendEmail({
    to: adminEmail,
    subject,
    html,
    text,
    eventType: 'ADMIN_PASSWORD_RESET'
  });
}

/**
 * Customer OTP Verification Email (For 2FA Tracking)
 */
async function sendCustomerTrackingOtpEmail({ customerName, customerEmail, trackingId, otp, inquiryId }) {
  const subject = `Your INQUIRO Verification Code: ${otp}`;
  const bodyContent = `
    <p>Dear <strong>${customerName}</strong>,</p>
    <p>You requested access to view status details for Inquiry <strong>${trackingId}</strong>.</p>
    <div style="background-color: #F8F9FC; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0; border: 1px solid #EAECF0;">
      <span style="font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #635BFF; font-family: monospace;">${otp}</span>
      <p style="margin: 8px 0 0 0; font-size: 12px; color: #667085;">This code will expire in 10 minutes. Do not share it with anyone.</p>
    </div>
  `;

  const html = buildHtmlTemplate({
    title: 'Your Verification Code - Inquiro',
    preheader: `Your one-time passcode is ${otp}`,
    headline: 'Inquiry Verification Code',
    badgeText: 'SECURITY VERIFICATION',
    badgeColor: '#635BFF',
    bodyContent
  });

  const text = `Dear ${customerName},\n\nYour one-time verification code for Inquiry ${trackingId} is: ${otp}\nValid for 10 minutes.\n\nINQUIRO Team`;

  return sendEmail({
    to: customerEmail,
    subject,
    html,
    text,
    inquiryId,
    eventType: 'CUSTOMER_OTP_VERIFICATION'
  });
}

module.exports = {
  sendEmail,
  sendInquirySubmissionEmail,
  sendInquiryStatusUpdateEmail,
  sendAdminPasswordResetEmail,
  sendCustomerTrackingOtpEmail,
  isSmtpConfigured
};
