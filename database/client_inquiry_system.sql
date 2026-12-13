-- ============================================================
-- INQUIRO - Client Inquiry & Management System
-- Database Schema & Initial Data
-- MySQL 8.0+ Compatible
-- Character Set: utf8mb4 | Collation: utf8mb4_unicode_ci
-- ============================================================

CREATE DATABASE IF NOT EXISTS `client_inquiry_system`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `client_inquiry_system`;

-- Disable foreign key checks during schema creation
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------
-- 1. Table: admins
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `admins`;
CREATE TABLE `admins` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_admins_email_unique` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 2. Table: inquiries
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `inquiries`;
CREATE TABLE `inquiries` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tracking_id` VARCHAR(32) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `phone` VARCHAR(50) NOT NULL,
  `service` VARCHAR(100) NOT NULL,
  `message` TEXT NOT NULL,
  `status` ENUM('Pending', 'In Progress', 'Completed') NOT NULL DEFAULT 'Pending',
  `consent` TINYINT(1) NOT NULL DEFAULT 1,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_inquiries_tracking_id_unique` (`tracking_id`),
  KEY `idx_inquiries_email` (`email`),
  KEY `idx_inquiries_name` (`name`),
  KEY `idx_inquiries_status` (`status`),
  KEY `idx_inquiries_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 3. Table: inquiry_status_history
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `inquiry_status_history`;
CREATE TABLE `inquiry_status_history` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `inquiry_id` INT UNSIGNED NOT NULL,
  `previous_status` VARCHAR(50) NOT NULL,
  `new_status` VARCHAR(50) NOT NULL,
  `updated_by` VARCHAR(100) NOT NULL DEFAULT 'Admin',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_status_history_inquiry_id` (`inquiry_id`),
  CONSTRAINT `fk_status_history_inquiry` FOREIGN KEY (`inquiry_id`)
    REFERENCES `inquiries` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 4. Table: notification_logs
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `notification_logs`;
CREATE TABLE `notification_logs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `inquiry_id` INT UNSIGNED DEFAULT NULL,
  `notification_type` ENUM('EMAIL', 'SMS') NOT NULL,
  `recipient` VARCHAR(191) NOT NULL,
  `event_type` VARCHAR(100) NOT NULL,
  `provider` VARCHAR(50) NOT NULL,
  `delivery_status` ENUM('SENT', 'FAILED', 'SIMULATED') NOT NULL,
  `provider_message_id` VARCHAR(191) DEFAULT NULL,
  `error_message` TEXT DEFAULT NULL,
  `sent_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notification_logs_inquiry_id` (`inquiry_id`),
  KEY `idx_notification_logs_recipient` (`recipient`),
  KEY `idx_notification_logs_type` (`notification_type`),
  KEY `idx_notification_logs_created_at` (`created_at`),
  CONSTRAINT `fk_notification_logs_inquiry` FOREIGN KEY (`inquiry_id`)
    REFERENCES `inquiries` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 5. Table: password_reset_tokens
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `password_reset_tokens`;
CREATE TABLE `password_reset_tokens` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `admin_id` INT UNSIGNED NOT NULL,
  `token_hash` VARCHAR(255) NOT NULL,
  `expires_at` TIMESTAMP NOT NULL,
  `used_at` TIMESTAMP DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_reset_tokens_admin_id` (`admin_id`),
  KEY `idx_reset_tokens_hash` (`token_hash`),
  CONSTRAINT `fk_reset_tokens_admin` FOREIGN KEY (`admin_id`)
    REFERENCES `admins` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 6. Table: customer_verification_otps
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `customer_verification_otps`;
CREATE TABLE `customer_verification_otps` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `inquiry_id` INT UNSIGNED NOT NULL,
  `otp_hash` VARCHAR(255) NOT NULL,
  `recipient` VARCHAR(191) NOT NULL,
  `attempts` INT NOT NULL DEFAULT 0,
  `expires_at` TIMESTAMP NOT NULL,
  `verified_at` TIMESTAMP DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_verification_otps_inquiry_id` (`inquiry_id`),
  CONSTRAINT `fk_verification_otps_inquiry` FOREIGN KEY (`inquiry_id`)
    REFERENCES `inquiries` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 7. Table: notification_settings
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `notification_settings`;
CREATE TABLE `notification_settings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `sms_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `notify_on_submission` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_on_status_change` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_on_completion` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 8. Table: sessions (for express-mysql-session)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sessions` (
  `session_id` VARCHAR(128) COLLATE utf8mb4_bin NOT NULL,
  `expires` INT(11) UNSIGNED NOT NULL,
  `data` MEDIUMTEXT COLLATE utf8mb4_bin,
  PRIMARY KEY (`session_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------------------------------------------
-- SEED DATA
-- ------------------------------------------------------------

-- Default Notification Settings
INSERT INTO `notification_settings` (`id`, `email_enabled`, `sms_enabled`, `notify_on_submission`, `notify_on_status_change`, `notify_on_completion`)
VALUES (1, 1, 0, 1, 1, 1)
ON DUPLICATE KEY UPDATE `updated_at` = CURRENT_TIMESTAMP;

-- Default Admin Account: admin@inquiro.com / Admin@1234
-- Hashed with bcrypt ($2b$10$... / 10 salt rounds)
INSERT INTO `admins` (`id`, `name`, `email`, `password_hash`)
VALUES (
  1,
  'Kavya Sharma',
  'admin@inquiro.com',
  '$2b$10$vBrsbW5Kuf/c24HAunIZiu59pLBhx7pFg7Waoc8cw6XDubJ/6Dkfu'
)
ON DUPLICATE KEY UPDATE `password_hash` = VALUES(`password_hash`);

-- Initial sample inquiries with realistic enterprise data
INSERT INTO `inquiries` (`id`, `tracking_id`, `name`, `email`, `phone`, `service`, `message`, `status`, `consent`, `created_at`)
VALUES
(1, 'INQ-2026-A1B2C3', 'Sophia Reynolds', 'sophia.reynolds@acmecorp.io', '+1-415-555-0192', 'Web Development', 'We require a high-throughput client portal with integrated billing, multi-role RBAC, and real-time dashboard analytics. The deadline is Q3.', 'In Progress', 1, DATE_SUB(NOW(), INTERVAL 3 DAY)),
(2, 'INQ-2026-D4E5F6', 'Rajesh Patel', 'rajesh.patel@fintechflow.in', '+91-9876543210', 'Software Development', 'Seeking an enterprise API middleware integration to bridge our legacy banking core with modern RESTful webhooks and SMS alert services.', 'Pending', 1, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(3, 'INQ-2026-G7H8J9', 'Elena Rostova', 'elena.rostova@designlab.eu', '+44-20-7946-0912', 'UI/UX Design', 'We are preparing a complete brand redesign and design system in Figma for our SaaS analytics product, seeking professional UX audit and UI revamp.', 'Completed', 1, DATE_SUB(NOW(), INTERVAL 6 DAY)),
(4, 'INQ-2026-K1L2M3', 'Marcus Vance', 'marcus.vance@vancetech.com', '+1-212-555-0144', 'IT Consulting', 'Need cloud architecture consultation for migrating our on-premise clusters to Google Cloud with disaster recovery and zero-downtime failover.', 'Pending', 1, DATE_SUB(NOW(), INTERVAL 4 HOUR)),
(5, 'INQ-2026-P4Q5R6', 'Amina Zahra', 'amina.zahra@globalgrowth.ae', '+971-50-1234567', 'Digital Marketing', 'Planning a cross-channel marketing automation setup and conversion rate optimization campaign for our upcoming EMEA product launch.', 'In Progress', 1, DATE_SUB(NOW(), INTERVAL 2 DAY));

-- Status history for sample inquiries
INSERT INTO `inquiry_status_history` (`inquiry_id`, `previous_status`, `new_status`, `updated_by`, `created_at`)
VALUES
(1, 'Pending', 'In Progress', 'Admin', DATE_SUB(NOW(), INTERVAL 2 DAY)),
(3, 'Pending', 'In Progress', 'Admin', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(3, 'In Progress', 'Completed', 'Admin', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(5, 'Pending', 'In Progress', 'Admin', DATE_SUB(NOW(), INTERVAL 1 DAY));
