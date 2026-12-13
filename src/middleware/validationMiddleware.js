/**
 * INQUIRO Validation Middleware
 * Uses express-validator to enforce data integrity on incoming payloads
 */

const { body, query, param, validationResult } = require('express-validator');

// Error collector helper
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed. Please verify your input.',
      errors: errors.array().map((err) => ({
        field: err.path || err.param,
        message: err.msg
      }))
    });
  }
  next();
}

// 1. Customer Inquiry Validation
const validateInquiry = [
  body('name')
    .trim()
    .notEmpty().withMessage('Full name is required.')
    .isLength({ min: 2, max: 150 }).withMessage('Name must be between 2 and 150 characters.')
    .matches(/^[a-zA-Z\s.'-]+$/).withMessage('Name contains invalid characters.'),

  body('email')
    .trim()
    .notEmpty().withMessage('Email address is required.')
    .isEmail().withMessage('Please provide a valid email address.')
    .normalizeEmail(),

  body('phone')
    .trim()
    .notEmpty().withMessage('Phone number is required.')
    .matches(/^(\+?[1-9]\d{0,3}[-.\s]?)?(\(?\d{3}\)?[-.\s]?)?[\d\s.-]{7,14}$/)
    .withMessage('Please provide a valid phone number (e.g. +91 9876543210 or 9876543210).'),

  body('service')
    .trim()
    .notEmpty().withMessage('Service selection is required.')
    .isIn([
      'Web Development',
      'Software Development',
      'UI/UX Design',
      'Digital Marketing',
      'IT Consulting',
      'Other Services'
    ]).withMessage('Invalid service selected.'),

  body('message')
    .trim()
    .notEmpty().withMessage('Inquiry message is required.')
    .isLength({ min: 10, max: 3000 }).withMessage('Message must be between 10 and 3,000 characters.'),

  validate
];

// 2. Admin Login Validation
const validateLogin = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email address is required.')
    .isEmail().withMessage('Please provide a valid email address.')
    .normalizeEmail(),

  body('password')
    .notEmpty().withMessage('Password is required.'),

  validate
];

// 3. Admin Change Password Validation
const validateChangePassword = [
  body('currentPassword')
    .notEmpty().withMessage('Current password is required.'),

  body('newPassword')
    .notEmpty().withMessage('New password is required.')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters long.')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+={}[\]:;"'<>,.?/~`|\\ ]).{8,}$/)
    .withMessage('Password must include uppercase, lowercase, number, and special character.')
    .custom((value, { req }) => {
      if (value === req.body.currentPassword) {
        throw new Error('New password must not be identical to the existing password.');
      }
      return true;
    }),

  body('confirmPassword')
    .notEmpty().withMessage('Confirm password is required.')
    .custom((value, { req }) => {
      if (value !== req.body.newPassword) {
        throw new Error('New password and confirm password do not match.');
      }
      return true;
    }),

  validate
];

// 4. Admin Forgot Password Validation
const validateForgotPassword = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email address is required.')
    .isEmail().withMessage('Please provide a valid email address.')
    .normalizeEmail(),

  validate
];

// 5. Admin Reset Password Validation
const validateResetPassword = [
  body('token')
    .trim()
    .notEmpty().withMessage('Reset token is required.'),

  body('newPassword')
    .notEmpty().withMessage('New password is required.')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters long.')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+={}[\]:;"'<>,.?/~`|\\ ]).{8,}$/)
    .withMessage('Password must include uppercase, lowercase, number, and special character.'),

  body('confirmPassword')
    .notEmpty().withMessage('Confirm password is required.')
    .custom((value, { req }) => {
      if (value !== req.body.newPassword) {
        throw new Error('New password and confirm password do not match.');
      }
      return true;
    }),

  validate
];

// 6. Inquiry Status Update Validation
const validateStatusUpdate = [
  body('status')
    .trim()
    .notEmpty().withMessage('Status is required.')
    .isIn(['Pending', 'In Progress', 'Completed'])
    .withMessage("Status must be one of: 'Pending', 'In Progress', 'Completed'."),

  validate
];

// 7. Tracking ID Validation
const validateTrackingId = [
  param('trackingId').optional().trim().matches(/^INQ-\d{4}-[A-Z0-9]{6}$/i).withMessage('Invalid tracking ID format (e.g. INQ-2026-8F72K9).'),
  body('trackingId').optional().trim().matches(/^INQ-\d{4}-[A-Z0-9]{6}$/i).withMessage('Invalid tracking ID format (e.g. INQ-2026-8F72K9).'),
  query('trackingId').optional().trim().matches(/^INQ-\d{4}-[A-Z0-9]{6}$/i).withMessage('Invalid tracking ID format (e.g. INQ-2026-8F72K9).'),
  validate
];

// 8. Tracking OTP Verification Validation
const validateTrackingOtp = [
  body('trackingId')
    .trim()
    .notEmpty().withMessage('Tracking ID is required.')
    .matches(/^INQ-\d{4}-[A-Z0-9]{6}$/i).withMessage('Invalid tracking ID format.'),

  body('otp')
    .trim()
    .notEmpty().withMessage('OTP is required.')
    .matches(/^\d{6}$/).withMessage('OTP must be a 6-digit number.'),

  validate
];

module.exports = {
  validateInquiry,
  validateLogin,
  validateChangePassword,
  validateForgotPassword,
  validateResetPassword,
  validateStatusUpdate,
  validateTrackingId,
  validateTrackingOtp
};
