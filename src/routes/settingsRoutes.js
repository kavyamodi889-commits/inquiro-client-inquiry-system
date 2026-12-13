/**
 * INQUIRO Admin Settings & Logs Routes
 */

const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const { requireAdmin } = require('../middleware/authMiddleware');
const { csrfProtection } = require('../middleware/csrfMiddleware');

router.use(requireAdmin);

// Notification Settings
router.get('/settings/notifications', settingsController.getNotificationSettings);
router.put('/settings/notifications', csrfProtection, settingsController.updateNotificationSettings);

// Notification Audit Logs
router.get('/notification-logs', settingsController.getNotificationLogs);

module.exports = router;
