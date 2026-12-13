/**
 * INQUIRO SMS Gateway Service
 * Modular implementation supporting Twilio, Mock / Simulator, and custom gateways
 * Automatic delivery tracking into `notification_logs` table
 */

const path = require('path');
const { pool } = require('../config/database');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const smsProviderName = (process.env.SMS_PROVIDER || 'mock').toLowerCase();
const twilioSid = process.env.TWILIO_ACCOUNT_SID;
const twilioToken = process.env.TWILIO_AUTH_TOKEN;
const twilioFrom = process.env.TWILIO_PHONE_NUMBER;

const isTwilioConfigured = Boolean(twilioSid && twilioToken && twilioFrom);

/**
 * Validate and normalize international phone numbers
 * Supports India (+91 or 10 digits starting with 6-9) and global E.164 formats
 */
function normalizePhoneNumber(phone) {
  if (!phone || typeof phone !== 'string') return null;
  const cleaned = phone.trim().replace(/[\s\-()]/g, '');

  // If Indian 10-digit format without country code (starts with 6,7,8,9)
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }

  // If Indian with 0 prefix
  if (/^0[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned.substring(1)}`;
  }

  // If starts with +
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }

  // Standard fallback check
  if (/^\d{8,15}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  return null;
}

/**
 * Log SMS into `notification_logs` table
 */
async function recordSmsLog({
  inquiryId = null,
  recipient,
  eventType,
  provider,
  deliveryStatus,
  providerMessageId = null,
  errorMessage = null
}) {
  try {
    await pool.execute(
      `INSERT INTO notification_logs 
        (inquiry_id, notification_type, recipient, event_type, provider, delivery_status, provider_message_id, error_message, sent_at)
       VALUES (?, 'SMS', ?, ?, ?, ?, ?, ?, NOW())`,
      [inquiryId, recipient, eventType, provider, deliveryStatus, providerMessageId, errorMessage]
    );
  } catch (err) {
    console.error('[SMSLog Error] Failed to write notification log:', err.message);
  }
}

/**
 * Send SMS message
 */
async function sendSms({ to, message, inquiryId = null, eventType = 'GENERAL' }) {
  const normalizedPhone = normalizePhoneNumber(to);
  if (!normalizedPhone) {
    const errorMsg = `Invalid phone number format: ${to}`;
    await recordSmsLog({
      inquiryId,
      recipient: to,
      eventType,
      provider: smsProviderName.toUpperCase(),
      deliveryStatus: 'FAILED',
      errorMessage: errorMsg
    });
    return { success: false, error: errorMsg };
  }

  // Handle Twilio provider if configured
  if (smsProviderName === 'twilio' && isTwilioConfigured) {
    try {
      // Lazy load Twilio if available
      const twilio = require('twilio')(twilioSid, twilioToken);
      const result = await twilio.messages.create({
        body: message,
        from: twilioFrom,
        to: normalizedPhone
      });

      await recordSmsLog({
        inquiryId,
        recipient: normalizedPhone,
        eventType,
        provider: 'TWILIO',
        deliveryStatus: 'SENT',
        providerMessageId: result.sid,
        errorMessage: null
      });

      return { success: true, messageId: result.sid };
    } catch (err) {
      console.error('[SMS Twilio Error]:', err.message);
      await recordSmsLog({
        inquiryId,
        recipient: normalizedPhone,
        eventType,
        provider: 'TWILIO',
        deliveryStatus: 'FAILED',
        errorMessage: err.message
      });
      return { success: false, error: err.message };
    }
  }

  // Mock / Simulation mode (explicitly logged as simulated, never falsified as sent)
  const simMessageId = `sms_sim_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  console.log(`[SMS Service - Mock/Simulated] To: ${normalizedPhone} | Body: "${message}"`);

  await recordSmsLog({
    inquiryId,
    recipient: normalizedPhone,
    eventType,
    provider: 'MOCK_GATEWAY',
    deliveryStatus: 'SIMULATED',
    providerMessageId: simMessageId,
    errorMessage: 'Twilio credentials not configured; simulated in development mode.'
  });

  return { success: true, simulated: true, messageId: simMessageId };
}

/**
 * Event A: Inquiry Submission SMS
 */
async function sendInquirySubmissionSms({ customerName, phone, trackingId, inquiryId }) {
  const appUrl = process.env.APP_URL || 'http://localhost:5000';
  const trackingUrl = `${appUrl}/track-inquiry?trackingId=${encodeURIComponent(trackingId)}`;
  const message = `Thank you, ${customerName}! Your inquiry has been received successfully. Your tracking ID is ${trackingId}. Visit ${trackingUrl} to check your inquiry status.`;

  return sendSms({
    to: phone,
    message,
    inquiryId,
    eventType: 'INQUIRY_SUBMITTED'
  });
}

/**
 * Event B: Status Updated SMS
 */
async function sendInquiryStatusUpdateSms({ customerName, phone, trackingId, newStatus, inquiryId }) {
  const appUrl = process.env.APP_URL || 'http://localhost:5000';
  const trackingUrl = `${appUrl}/track-inquiry?trackingId=${encodeURIComponent(trackingId)}`;
  const message = `Inquiro Update: Hello ${customerName}, your inquiry [${trackingId}] status has been updated to "${newStatus}". View details at: ${trackingUrl}`;

  return sendSms({
    to: phone,
    message,
    inquiryId,
    eventType: 'STATUS_UPDATED'
  });
}

/**
 * Event C: Inquiry Completed SMS
 */
async function sendInquiryCompletedSms({ customerName, phone, trackingId, inquiryId }) {
  const appUrl = process.env.APP_URL || 'http://localhost:5000';
  const trackingUrl = `${appUrl}/track-inquiry?trackingId=${encodeURIComponent(trackingId)}`;
  const message = `Inquiro Update: Dear ${customerName}, your inquiry [${trackingId}] is now marked COMPLETED. Thank you for choosing us! Track: ${trackingUrl}`;

  return sendSms({
    to: phone,
    message,
    inquiryId,
    eventType: 'INQUIRY_COMPLETED'
  });
}

/**
 * Customer OTP SMS
 */
async function sendCustomerTrackingOtpSms({ customerName, phone, trackingId, otp, inquiryId }) {
  const message = `INQUIRO Code: Your verification code for inquiry ${trackingId} is ${otp}. Valid for 10 minutes. Do not share.`;
  return sendSms({
    to: phone,
    message,
    inquiryId,
    eventType: 'CUSTOMER_OTP_VERIFICATION'
  });
}

module.exports = {
  sendSms,
  normalizePhoneNumber,
  sendInquirySubmissionSms,
  sendInquiryStatusUpdateSms,
  sendInquiryCompletedSms,
  sendCustomerTrackingOtpSms,
  isTwilioConfigured
};
