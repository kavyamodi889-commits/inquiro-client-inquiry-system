-- ============================================================
-- INQUIRO - Client Inquiry & Management System
-- PostgreSQL Schema & Initial Data (Neon / Postgres 15+)
-- ============================================================

-- 1. Table: admins
DROP TABLE IF EXISTS customer_verification_otps CASCADE;
DROP TABLE IF EXISTS password_reset_tokens CASCADE;
DROP TABLE IF EXISTS notification_logs CASCADE;
DROP TABLE IF EXISTS inquiry_status_history CASCADE;
DROP TABLE IF EXISTS inquiries CASCADE;
DROP TABLE IF EXISTS notification_settings CASCADE;
DROP TABLE IF EXISTS admins CASCADE;

CREATE TABLE admins (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Table: inquiries
CREATE TABLE inquiries (
  id SERIAL PRIMARY KEY,
  tracking_id VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(191) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  service VARCHAR(100) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  consent SMALLINT NOT NULL DEFAULT 1,
  ip_address VARCHAR(45) DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_inquiries_email ON inquiries (email);
CREATE INDEX idx_inquiries_name ON inquiries (name);
CREATE INDEX idx_inquiries_status ON inquiries (status);
CREATE INDEX idx_inquiries_created_at ON inquiries (created_at);

-- 3. Table: inquiry_status_history
CREATE TABLE inquiry_status_history (
  id SERIAL PRIMARY KEY,
  inquiry_id INTEGER NOT NULL REFERENCES inquiries (id) ON DELETE CASCADE ON UPDATE CASCADE,
  previous_status VARCHAR(50) NOT NULL,
  new_status VARCHAR(50) NOT NULL,
  updated_by VARCHAR(100) NOT NULL DEFAULT 'Admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_status_history_inquiry_id ON inquiry_status_history (inquiry_id);

-- 4. Table: notification_logs
CREATE TABLE notification_logs (
  id SERIAL PRIMARY KEY,
  inquiry_id INTEGER DEFAULT NULL REFERENCES inquiries (id) ON DELETE SET NULL ON UPDATE CASCADE,
  notification_type VARCHAR(10) NOT NULL CHECK (notification_type IN ('EMAIL', 'SMS')),
  recipient VARCHAR(191) NOT NULL,
  event_type VARCHAR(100) NOT NULL,
  provider VARCHAR(50) NOT NULL,
  delivery_status VARCHAR(20) NOT NULL CHECK (delivery_status IN ('SENT', 'FAILED', 'SIMULATED')),
  provider_message_id VARCHAR(191) DEFAULT NULL,
  error_message TEXT DEFAULT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notification_logs_inquiry_id ON notification_logs (inquiry_id);
CREATE INDEX idx_notification_logs_recipient ON notification_logs (recipient);
CREATE INDEX idx_notification_logs_type ON notification_logs (notification_type);
CREATE INDEX idx_notification_logs_created_at ON notification_logs (created_at);

-- 5. Table: password_reset_tokens
CREATE TABLE password_reset_tokens (
  id SERIAL PRIMARY KEY,
  admin_id INTEGER NOT NULL REFERENCES admins (id) ON DELETE CASCADE ON UPDATE CASCADE,
  token_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reset_tokens_admin_id ON password_reset_tokens (admin_id);
CREATE INDEX idx_reset_tokens_hash ON password_reset_tokens (token_hash);

-- 6. Table: customer_verification_otps
CREATE TABLE customer_verification_otps (
  id SERIAL PRIMARY KEY,
  inquiry_id INTEGER NOT NULL REFERENCES inquiries (id) ON DELETE CASCADE ON UPDATE CASCADE,
  otp_hash VARCHAR(255) NOT NULL,
  recipient VARCHAR(191) NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_verification_otps_inquiry_id ON customer_verification_otps (inquiry_id);

-- 7. Table: notification_settings
CREATE TABLE notification_settings (
  id SERIAL PRIMARY KEY,
  email_enabled SMALLINT NOT NULL DEFAULT 1,
  sms_enabled SMALLINT NOT NULL DEFAULT 0,
  notify_on_submission SMALLINT NOT NULL DEFAULT 1,
  notify_on_status_change SMALLINT NOT NULL DEFAULT 1,
  notify_on_completion SMALLINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Table: sessions (for connect-pg-simple)
CREATE TABLE IF NOT EXISTS sessions (
  sid VARCHAR NOT NULL PRIMARY KEY,
  sess JSON NOT NULL,
  expire TIMESTAMPTZ(6) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_expire ON sessions (expire);

-- ============================================================
-- SEED DATA
-- ============================================================

-- Default Notification Settings
INSERT INTO notification_settings (id, email_enabled, sms_enabled, notify_on_submission, notify_on_status_change, notify_on_completion)
VALUES (1, 1, 0, 1, 1, 1)
ON CONFLICT (id) DO UPDATE SET updated_at = NOW();

-- Default Admin Account: admin@inquiro.com / Admin@1234
INSERT INTO admins (id, name, email, password_hash)
VALUES (
  1,
  'Kavya Sharma',
  'admin@inquiro.com',
  '$2b$10$vBrsbW5Kuf/c24HAunIZiu59pLBhx7pFg7Waoc8cw6XDubJ/6Dkfu'
)
ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash;

-- Initial sample inquiries
INSERT INTO inquiries (id, tracking_id, name, email, phone, service, message, status, consent, created_at)
VALUES
(1, 'INQ-2026-A1B2C3', 'Sophia Reynolds', 'sophia.reynolds@acmecorp.io', '+1-415-555-0192', 'Web Development', 'We require a high-throughput client portal with integrated billing, multi-role RBAC, and real-time dashboard analytics. The deadline is Q3.', 'In Progress', 1, NOW() - INTERVAL '3 days'),
(2, 'INQ-2026-D4E5F6', 'Rajesh Patel', 'rajesh.patel@fintechflow.in', '+91-9876543210', 'Software Development', 'Seeking an enterprise API middleware integration to bridge our legacy banking core with modern RESTful webhooks and SMS alert services.', 'Pending', 1, NOW() - INTERVAL '1 day'),
(3, 'INQ-2026-G7H8J9', 'Elena Rostova', 'elena.rostova@designlab.eu', '+44-20-7946-0912', 'UI/UX Design', 'We are preparing a complete brand redesign and design system in Figma for our SaaS analytics product, seeking professional UX audit and UI revamp.', 'Completed', 1, NOW() - INTERVAL '6 days'),
(4, 'INQ-2026-K1L2M3', 'Marcus Vance', 'marcus.vance@vancetech.com', '+1-212-555-0144', 'IT Consulting', 'Need cloud architecture consultation for migrating our on-premise clusters to Google Cloud with disaster recovery and zero-downtime failover.', 'Pending', 1, NOW() - INTERVAL '4 hours'),
(5, 'INQ-2026-P4Q5R6', 'Amina Zahra', 'amina.zahra@globalgrowth.ae', '+971-50-1234567', 'Digital Marketing', 'Planning a cross-channel marketing automation setup and conversion rate optimization campaign for our upcoming EMEA product launch.', 'In Progress', 1, NOW() - INTERVAL '2 days');

-- Status history for sample inquiries
INSERT INTO inquiry_status_history (inquiry_id, previous_status, new_status, updated_by, created_at)
VALUES
(1, 'Pending', 'In Progress', 'Admin', NOW() - INTERVAL '2 days'),
(3, 'Pending', 'In Progress', 'Admin', NOW() - INTERVAL '5 days'),
(3, 'In Progress', 'Completed', 'Admin', NOW() - INTERVAL '1 day'),
(5, 'Pending', 'In Progress', 'Admin', NOW() - INTERVAL '1 day');

-- Sync sequences after explicit IDs
SELECT setval(pg_get_serial_sequence('admins', 'id'), COALESCE((SELECT MAX(id) FROM admins), 1));
SELECT setval(pg_get_serial_sequence('inquiries', 'id'), COALESCE((SELECT MAX(id) FROM inquiries), 1));
SELECT setval(pg_get_serial_sequence('notification_settings', 'id'), COALESCE((SELECT MAX(id) FROM notification_settings), 1));
SELECT setval(pg_get_serial_sequence('inquiry_status_history', 'id'), COALESCE((SELECT MAX(id) FROM inquiry_status_history), 1));
