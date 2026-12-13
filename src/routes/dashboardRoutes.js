/**
 * INQUIRO Admin Dashboard & Inquiry Management Routes
 */

const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { requireAdmin } = require('../middleware/authMiddleware');
const { csrfProtection } = require('../middleware/csrfMiddleware');
const { validateStatusUpdate } = require('../middleware/validationMiddleware');

// All routes here require Administrator Authentication
router.use(requireAdmin);

// KPI Statistics
router.get('/dashboard/stats', dashboardController.getStats);

// Inquiries CSV Export
router.get('/inquiries/export/csv', dashboardController.exportInquiriesCSV);

// List Inquiries (with Search, Filter, Pagination)
router.get('/inquiries', dashboardController.getInquiries);

// View Specific Inquiry Details
router.get('/inquiries/:id', dashboardController.getInquiryDetails);

// Update Inquiry Status (with Status History & Notifications)
router.patch(
  '/inquiries/:id/status',
  csrfProtection,
  validateStatusUpdate,
  dashboardController.updateInquiryStatus
);

// Delete Inquiry
router.delete(
  '/inquiries/:id',
  csrfProtection,
  dashboardController.deleteInquiry
);

module.exports = router;
