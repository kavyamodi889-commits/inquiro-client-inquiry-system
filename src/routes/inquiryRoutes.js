/**
 * INQUIRO Public Inquiry & Tracking Routes
 */

const express = require('express');
const router = express.Router();
const inquiryController = require('../controllers/inquiryController');
const { csrfProtection } = require('../middleware/csrfMiddleware');
const {
  inquirySubmissionLimiter,
  otpLimiter
} = require('../middleware/rateLimitMiddleware');
const {
  validateInquiry,
  validateTrackingId,
  validateTrackingOtp
} = require('../middleware/validationMiddleware');

// Public inquiry submission
router.post(
  '/',
  inquirySubmissionLimiter,
  csrfProtection,
  validateInquiry,
  inquiryController.submitInquiry
);

// Customer 2FA Tracking - Request OTP
router.post(
  '/track/request-otp',
  otpLimiter,
  csrfProtection,
  validateTrackingId,
  inquiryController.requestTrackingOtp
);

// Customer 2FA Tracking - Verify OTP
router.post(
  '/track/verify-otp',
  otpLimiter,
  csrfProtection,
  validateTrackingOtp,
  inquiryController.verifyTrackingOtp
);

// Customer 2FA Tracking - Retrieve Timeline & Status
router.get(
  '/track/:trackingId/status',
  validateTrackingId,
  inquiryController.getInquiryTrackingStatus
);

module.exports = router;
