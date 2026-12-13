# INQUIRO — Client Inquiry & Management System

> **Enterprise CRM Platform for Client Intake, Real-Time Tracking, and Workflow Administration.**  
> Built with **Node.js, Express, and PostgreSQL (Neon)** — Deployed on **Vercel**.

**Live Production:** https://inquiro-client-inquiry-system.vercel.app  
**Repository:** https://github.com/kavyamodi889-commits/inquiro-client-inquiry-system

---

## 1. Project Overview

**INQUIRO** is a full-stack client relationship management (CRM) platform engineered to streamline customer intake, inquiry tracking, and status administration. It replaces fragmented communication channels (untracked emails, manual spreadsheets) with an automated, trackable, and secure relational workflow.

### Core Value Proposition
- **Public Client Intake:** Responsive form with real-time field validation, service pill selectors, and instant Tracking ID generation (`INQ-YYYY-XXXXXX`).
- **Live Self-Service Tracking:** Public milestone tracking by ID without mandatory sign-up, plus OTP authentication for sensitive inquiries.
- **Admin CRM Console:** Role-based management dashboard with real-time KPI metrics, debounced search, status filtering, and RFC-4180 CSV export.
- **Enterprise Security:** Parameterized SQL queries, double-submit CSRF protection, rate limiting, bcryptjs password hashing, and Helmet HTTP security headers.

---

## 2. Technology Stack

| Layer | Technology | Details |
|---|---|---|
| **Runtime** | Node.js | v18.0.0+ |
| **Framework** | Express | v5.3.0 |
| **Database** | PostgreSQL | Neon / PostgreSQL 15+ via `pg` (connection pooling) |
| **Authentication** | express-session | Session management with `connect-pg-simple` & `bcryptjs` |
| **Security** | Helmet & Rate Limit | HTTP security headers, IP-based request throttling, CSRF guard |
| **Notifications** | Nodemailer | Transactional email dispatch with safe simulation fallback |
| **Frontend** | Vanilla JS (ES6+) | HTML5, CSS3 Glassmorphism, Bootstrap 5.3, Bootstrap Icons, GSAP 3 |

---

## 3. Application Architecture

```
inquiro/
├── database/
│   ├── postgres_schema.sql           # Full PostgreSQL schema DDL & seed data
│   └── init_db.js                    # Automated database migration runner
├── public/
│   ├── assets/
│   │   ├── css/style.css             # Main stylesheet (Glassmorphism, responsive)
│   │   ├── js/                       # main.js, dashboard.js, validation.js, tracking.js
│   │   └── images/                   # UI assets, brand logos, cosmic artwork
│   ├── index.html                    # Public homepage & inquiry form
│   ├── login.html                    # Admin sign-in portal
│   ├── dashboard.html                # Admin CRM console
│   ├── track-inquiry.html            # Public inquiry tracking portal
│   ├── inquiry-status.html           # Inquiry milestone detail view
│   └── verify-inquiry.html           # OTP verification portal
├── scripts/
│   ├── create-admin.js               # CLI tool to provision admin accounts
│   ├── test-runner.js                # Automated test runner (20/20 test suite)
│   └── verify-live.js                # Live server health check
├── src/
│   ├── config/database.js            # PostgreSQL connection pool configuration
│   ├── controllers/                  # auth, inquiry, dashboard, settings controllers
│   ├── middleware/                   # auth, csrf, rateLimit, validation middleware
│   ├── routes/                       # Express route definitions
│   └── services/                     # emailService, smsService
├── server.js                         # Application entry point & graceful shutdown
├── .env.example                      # Environment variables template
└── package.json                      # Project dependencies & npm scripts
```

---

## 4. Quick Start Guide

### 4.1 Prerequisites
- **Node.js** v18+ installed
- **PostgreSQL** v15+ (local or cloud, e.g., Neon Postgres)

### 4.2 Installation

```bash
# 1. Clone repository & enter directory
git clone <repository-url>
cd inquiro

# 2. Install dependencies
npm install
```

### 4.3 Environment Setup

Create a `.env` file in the project root:

```ini
PORT=5000
NODE_ENV=development

# PostgreSQL Database Configuration
DATABASE_URL=postgresql://user:password@host:5432/client_inquiry_system?sslmode=require
DB_SSL=true

# Security Secrets
SESSION_SECRET=inquiro_enterprise_session_secret_2026
CSRF_SECRET=inquiro_csrf_protection_secret_2026

# Optional: Email SMTP (Falls back to local simulation mode if omitted)
SMTP_HOST=smtp.mailtrap.io
SMTP_PORT=2525
SMTP_USER=
SMTP_PASS=
EMAIL_FROM="INQUIRO Team <notifications@inquiro.com>"
```

### 4.4 Database Initialization

Execute the schema migration and default seed script:

```bash
npm run db:init
```

### 4.5 Run the Application

```bash
npm start
```
The server will be available at **`http://localhost:5000`**.

---

## 5. Default Credentials & Access

| Portal | URL | Credentials |
|---|---|---|
| **Public Website** | `http://localhost:5000/` | Public Access |
| **Track Inquiry** | `http://localhost:5000/track-inquiry` | Public Access (Requires Tracking ID) |
| **Admin Login** | `http://localhost:5000/login.html` | **Email:** `admin@inquiro.com`<br>**Password:** `Admin@1234` |
| **Admin Dashboard** | `http://localhost:5000/dashboard.html` | Session-Protected |

> *A **1-Click Demo Autofill** button is provided on `/login.html` for instant evaluation.*

To create additional administrators via CLI:
```bash
node scripts/create-admin.js "Full Name" "email@company.com" "SecurePassword123"
```

---

## 6. Key Features & Workflows

### 6.1 Public Client Intake (`/`)
- Multi-field intake: Full Name, Email, Phone, Service Practice selector pills, Inquiry Message with character counter, and notification consent.
- Immediate validation (client & server-side) with automated tracking ID dispatch (`INQ-2026-XXXXXX`).

### 6.2 Inquiry Tracking (`/track-inquiry`)
- Instant status inspection: Clients enter their tracking ID to view real-time status (`Pending`, `In Progress`, `Completed`) and chronological milestone progress.

### 6.3 Administrator CRM Console (`/dashboard.html`)
- **KPI Metrics:** Live SQL counters for Total, Pending, In Progress, and Completed inquiries.
- **Search & Filter:** Debounced customer search and status filter tabs.
- **Status Lifecycle:** Update lifecycle statuses with timestamped audit trails.
- **Data Export:** RFC-4180 compliant CSV export for offline analysis and reporting.

---

## 7. REST API Reference

### Public API Endpoints
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/csrf-token` | Retrieve CSRF token for secure state-changing requests |
| `POST` | `/api/inquiries` | Submit client inquiry (returns unique tracking ID) |
| `GET` | `/api/inquiries/track/:trackingId/status` | Fetch public milestone timeline by Tracking ID |
| `POST` | `/api/inquiries/track/request-otp` | Dispatch OTP for confidential detail verification |
| `POST` | `/api/inquiries/track/verify-otp` | Verify OTP code and return full inquiry record |

### Admin API Endpoints *(Session Authenticated)*
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/admin/login` | Authenticate admin credentials and start session |
| `POST` | `/api/admin/logout` | Terminate session and clear session cookies |
| `GET` | `/api/admin/dashboard/stats` | Real-time counts: total, pending, in-progress, completed |
| `GET` | `/api/admin/inquiries` | Paginated inquiries list with search and filter |
| `PATCH` | `/api/admin/inquiries/:id/status` | Update inquiry status and trigger audit log |
| `DELETE` | `/api/admin/inquiries/:id` | Permanently delete an inquiry record |
| `GET` | `/api/admin/inquiries/export/csv` | Download full CSV data export |
| `GET/PUT` | `/api/admin/settings/notifications` | Read or update system notification preferences |

---

## 8. Quality Assurance & Testing

The application includes an automated integration test runner testing database operations, authentication, validation, status transitions, and data integrity.

```bash
# Run test suite
npm test
```
**Test Result:** **20 / 20 Tests Passed** (0 Failures).

```bash
# Run live server audit
node scripts/verify-live.js
```
**Audit Result:** **100% Healthy** (All 6 core service checks verified).

---

## 9. Security & Production Standards

1. **SQL Injection Defense:** All database queries utilize parameterized prepared statements (`pg`).
2. **CSRF Mitigation:** Double-submit cookie verification enforced across all mutating endpoints.
3. **Session Hardening:** `httpOnly: true`, `sameSite: 'lax'` cookies with session regeneration upon login.
4. **Rate Limiting:** Brute-force and spam mitigation on inquiry submission and authentication endpoints.
5. **Security Headers:** Enforced via `helmet` (HSTS, X-Frame-Options, X-Content-Type-Options).
