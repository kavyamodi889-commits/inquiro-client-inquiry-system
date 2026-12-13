/**
 * INQUIRO Rate Limiting Middleware
 * Protects endpoints against brute-force attacks and abuse
 */

const rateLimit = require('express-rate-limit');

// General API rate limiter (150 requests per 15 minutes)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP address, please try again in a few minutes.'
  }
});

// Strict login limiter (5 attempts per 15 minutes)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many failed login attempts. Please wait 15 minutes before trying again.'
  }
});

// Inquiry submission limiter (10 submissions per 15 minutes per IP)
const inquirySubmissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Submission limit reached. Please wait before submitting another inquiry.'
  }
});

// OTP request and verification limiter (5 attempts per 10 minutes)
const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many verification attempts. Please wait 10 minutes.'
  }
});

// Password reset limiter (5 requests per 15 minutes)
const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many password reset requests. Please wait 15 minutes.'
  }
});

module.exports = {
  apiLimiter,
  loginLimiter,
  inquirySubmissionLimiter,
  otpLimiter,
  passwordResetLimiter
};
