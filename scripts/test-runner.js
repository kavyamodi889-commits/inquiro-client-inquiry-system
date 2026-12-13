/**
 * INQUIRO Comprehensive Automated Quality Assurance & Testing Suite
 * Validates all core requirements, edge cases, security, and database persistence
 */

const http = require('http');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env.local') });
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const app = require('../src/app');
const { pool, testConnection } = require('../src/config/database');

const TEST_PORT = 5088;
let serverInstance = null;
let baseUrl = `http://127.0.0.1:${TEST_PORT}`;

// Helper: Make HTTP request
function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch (e) { json = data; }
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: json,
          rawBody: data
        });
      });
    });

    req.on('error', (err) => reject(err));

    if (postData) {
      if (typeof postData === 'object') {
        req.write(JSON.stringify(postData));
      } else {
        req.write(postData);
      }
    }
    req.end();
  });
}

// Extract cookies helper
function parseCookies(headers) {
  const setCookie = headers['set-cookie'];
  if (!setCookie) return {};
  const cookies = {};
  setCookie.forEach((cookieStr) => {
    const parts = cookieStr.split(';')[0].split('=');
    if (parts.length >= 2) {
      cookies[parts[0].trim()] = parts.slice(1).join('=').trim();
    }
  });
  return cookies;
}

// Cookie header string generator
function cookieHeader(cookies) {
  return Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');
}

async function runTests() {
  console.log('====================================================');
  console.log('   INQUIRO CRM - AUTOMATED TEST SUITE EXECUTION     ');
  console.log('====================================================');

  await testConnection();

  // Start test server
  await new Promise((resolve) => {
    serverInstance = app.listen(TEST_PORT, () => {
      console.log(`[Test Server] Bootstrapped on port ${TEST_PORT}`);
      resolve();
    });
  });

  let passed = 0;
  let failed = 0;

  async function assertTest(name, fn) {
    try {
      process.stdout.write(`TEST: ${name}... `);
      await fn();
      console.log('\x1b[32mPASSED\x1b[0m');
      passed++;
    } catch (err) {
      console.log('\x1b[31mFAILED\x1b[0m');
      console.error(`  -> Error: ${err.message}`);
      failed++;
    }
  }

  try {
    let sessionCookies = {};
    let csrfToken = '';
    let testInquiryId = null;
    let testTrackingId = null;

    // Test 1: Fetch CSRF Token & Initialize Session
    await assertTest('CSRF Token generation and session cookie setup', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/csrf-token',
        method: 'GET'
      });
      if (res.statusCode !== 200 || !res.body.csrfToken) {
        throw new Error(`Expected 200 with csrfToken, got ${res.statusCode}`);
      }
      csrfToken = res.body.csrfToken;
      sessionCookies = parseCookies(res.headers);
    });

    // Test 2: Reject inquiry missing CSRF token
    await assertTest('Reject inquiry submission without CSRF token (Security)', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/inquiries',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': cookieHeader(sessionCookies)
        }
      }, {
        name: 'CSRF Test',
        email: 'csrf@test.com',
        phone: '+91 9876543210',
        service: 'Web Development',
        message: 'This should fail due to missing CSRF token.'
      });

      if (res.statusCode !== 403) {
        throw new Error(`Expected 403 Forbidden, got ${res.statusCode}`);
      }
    });

    // Test 3: Reject empty inquiry
    await assertTest('Reject empty inquiry submission with 400 Bad Request', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/inquiries',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
          'Cookie': cookieHeader(sessionCookies)
        }
      }, {});

      if (res.statusCode !== 400 || res.body.success !== false) {
        throw new Error(`Expected 400 Validation Error, got ${res.statusCode}`);
      }
    });

    // Test 4: Reject invalid email format
    await assertTest('Reject invalid email format in inquiry', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/inquiries',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
          'Cookie': cookieHeader(sessionCookies)
        }
      }, {
        name: 'Test Customer',
        email: 'not-an-email-address',
        phone: '+91 9876543210',
        service: 'Web Development',
        message: 'Valid message content exceeding ten characters.'
      });

      if (res.statusCode !== 400) {
        throw new Error(`Expected 400, got ${res.statusCode}`);
      }
    });

    // Test 5: Reject invalid phone format
    await assertTest('Reject invalid phone number format', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/inquiries',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
          'Cookie': cookieHeader(sessionCookies)
        }
      }, {
        name: 'Test Customer',
        email: 'test@customer.com',
        phone: '1234',
        service: 'Web Development',
        message: 'Valid message content exceeding ten characters.'
      });

      if (res.statusCode !== 400) {
        throw new Error(`Expected 400, got ${res.statusCode}`);
      }
    });

    // Test 6: Submit valid inquiry & verify MySQL insertion
    await assertTest('Submit valid inquiry & verify database persistence', async () => {
      const payload = {
        name: 'Alexander Wright',
        email: 'alexander.wright@enterprise.com',
        phone: '+1-555-432-8765',
        service: 'Software Development',
        message: 'Looking to architect an enterprise microservice API gateway with automated rate-limiting and logging.',
        consent: true
      };

      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/inquiries',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
          'Cookie': cookieHeader(sessionCookies)
        }
      }, payload);

      if (res.statusCode !== 201 || !res.body.success || !res.body.data.trackingId) {
        throw new Error(`Expected 201 Created with trackingId, got ${res.statusCode}: ${JSON.stringify(res.body)}`);
      }

      testTrackingId = res.body.data.trackingId;

      // Query database directly to confirm row was committed
      const [rows] = await pool.execute(
        'SELECT id, tracking_id, name, email, service, status FROM inquiries WHERE tracking_id = ?',
        [testTrackingId]
      );

      if (rows.length === 0) {
        throw new Error(`Record for trackingId ${testTrackingId} not found in MySQL!`);
      }

      testInquiryId = rows[0].id;
      if (rows[0].status !== 'Pending') {
        throw new Error(`Expected status 'Pending', got '${rows[0].status}'`);
      }

      // Verify status history row was created
      const [histRows] = await pool.execute(
        'SELECT id, previous_status, new_status FROM inquiry_status_history WHERE inquiry_id = ?',
        [testInquiryId]
      );
      if (histRows.length === 0) {
        throw new Error('Initial status history entry was not recorded in MySQL!');
      }
    });

    // Test 7: Block unauthorized access to admin dashboard routes
    await assertTest('Block unauthorized access to /api/admin/dashboard/stats', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/dashboard/stats',
        method: 'GET'
      });

      if (res.statusCode !== 401) {
        throw new Error(`Expected 401 Unauthorized, got ${res.statusCode}`);
      }
    });

    // Test 8: Reject invalid admin login
    await assertTest('Reject invalid admin login credentials', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/login',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
          'Cookie': cookieHeader(sessionCookies)
        }
      }, {
        email: 'admin@inquiro.com',
        password: 'WrongPassword999!'
      });

      if (res.statusCode !== 401 || res.body.success !== false) {
        throw new Error(`Expected 401, got ${res.statusCode}`);
      }
    });

    // Test 9: Successful admin login with bcrypt verification & session creation
    await assertTest('Authenticate admin with valid credentials (Admin@1234)', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/login',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
          'Cookie': cookieHeader(sessionCookies)
        }
      }, {
        email: 'admin@inquiro.com',
        password: 'Admin@1234'
      });

      if (res.statusCode !== 200 || !res.body.success) {
        throw new Error(`Login failed with status ${res.statusCode}: ${JSON.stringify(res.body)}`);
      }

      // Merge new session cookies
      const newCookies = parseCookies(res.headers);
      sessionCookies = { ...sessionCookies, ...newCookies };

      if (res.body.csrfToken) {
        csrfToken = res.body.csrfToken;
      } else if (newCookies['XSRF-TOKEN']) {
        csrfToken = newCookies['XSRF-TOKEN'];
      }
    });

    // Test 10: Verify authenticated session status
    await assertTest('Verify authenticated session via /api/admin/session', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/session',
        method: 'GET',
        headers: {
          'Cookie': cookieHeader(sessionCookies)
        }
      });

      if (res.statusCode !== 200 || !res.body.authenticated || !res.body.admin) {
        throw new Error(`Session check failed: ${JSON.stringify(res.body)}`);
      }
    });

    // Test 11: Real MySQL Dashboard KPI Statistics
    await assertTest('Fetch real database KPI counts via /api/admin/dashboard/stats', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/dashboard/stats',
        method: 'GET',
        headers: {
          'Cookie': cookieHeader(sessionCookies)
        }
      });

      if (res.statusCode !== 200 || !res.body.success) {
        throw new Error(`Expected 200, got ${res.statusCode}`);
      }
      const stats = res.body.data;
      if (typeof stats.total !== 'number' || stats.total < 1) {
        throw new Error(`Expected total >= 1, got ${stats.total}`);
      }
      if (typeof stats.pending !== 'number' || typeof stats.inProgress !== 'number' || typeof stats.completed !== 'number') {
        throw new Error('Stats fields missing or not numbers');
      }
    });

    // Test 12: Search inquiries by customer name
    await assertTest('Search inquiries by customer name (Alexander)', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/inquiries?search=Alexander',
        method: 'GET',
        headers: {
          'Cookie': cookieHeader(sessionCookies)
        }
      });

      if (res.statusCode !== 200 || !res.body.success) {
        throw new Error(`Expected 200, got ${res.statusCode}`);
      }
      const items = res.body.data.inquiries;
      if (items.length === 0 || !items.some(i => i.name.includes('Alexander'))) {
        throw new Error('Search did not return the expected customer');
      }
    });

    // Test 13: Search inquiries by customer email
    await assertTest('Search inquiries by email (enterprise.com)', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/inquiries?search=enterprise.com',
        method: 'GET',
        headers: {
          'Cookie': cookieHeader(sessionCookies)
        }
      });

      if (res.statusCode !== 200 || !res.body.success) {
        throw new Error(`Expected 200, got ${res.statusCode}`);
      }
      const items = res.body.data.inquiries;
      if (items.length === 0) {
        throw new Error('Email search returned no records');
      }
    });

    // Test 14: Filter inquiries by status
    await assertTest('Filter inquiries by status (Pending)', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/inquiries?status=Pending',
        method: 'GET',
        headers: {
          'Cookie': cookieHeader(sessionCookies)
        }
      });

      if (res.statusCode !== 200 || !res.body.success) {
        throw new Error(`Expected 200, got ${res.statusCode}`);
      }
      const items = res.body.data.inquiries;
      if (items.some(i => i.status !== 'Pending')) {
        throw new Error('Filter returned an inquiry with a status other than Pending');
      }
    });

    // Test 15: Update inquiry status (Pending -> In Progress)
    await assertTest('Update inquiry status to In Progress (with status history & notification)', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: `/api/admin/inquiries/${testInquiryId}/status`,
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
          'Cookie': cookieHeader(sessionCookies)
        }
      }, {
        status: 'In Progress'
      });

      if (res.statusCode !== 200 || !res.body.success) {
        throw new Error(`Update status failed with ${res.statusCode}: ${JSON.stringify(res.body)}`);
      }

      // Check DB directly
      const [rows] = await pool.execute('SELECT status FROM inquiries WHERE id = ?', [testInquiryId]);
      if (rows[0].status !== 'In Progress') {
        throw new Error(`Database status is not 'In Progress', found: ${rows[0].status}`);
      }

      // Check status history row
      const [hist] = await pool.execute(
        'SELECT previous_status, new_status FROM inquiry_status_history WHERE inquiry_id = ? ORDER BY id DESC LIMIT 1',
        [testInquiryId]
      );
      if (hist[0].new_status !== 'In Progress' || hist[0].previous_status !== 'Pending') {
        throw new Error(`Unexpected status history row: ${JSON.stringify(hist[0])}`);
      }
    });

    // Test 16: Customer 2FA Tracking Flow (Request OTP)
    let generatedOtp = null;
    await assertTest('Customer tracking: request OTP with tracking ID', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/inquiries/track/request-otp',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
          'Cookie': cookieHeader(sessionCookies)
        }
      }, {
        trackingId: testTrackingId
      });

      if (res.statusCode !== 200 || !res.body.success) {
        throw new Error(`Request OTP failed with ${res.statusCode}: ${JSON.stringify(res.body)}`);
      }

      // Retrieve hashed OTP record from MySQL
      const [otps] = await pool.execute(
        'SELECT id, otp_hash FROM customer_verification_otps WHERE inquiry_id = ? ORDER BY id DESC LIMIT 1',
        [testInquiryId]
      );
      if (otps.length === 0) {
        throw new Error('OTP record was not stored in customer_verification_otps!');
      }

      // Look in notification logs for the simulated OTP code
      const [logs] = await pool.execute(
        "SELECT id, recipient, error_message FROM notification_logs WHERE inquiry_id = ? AND event_type = 'CUSTOMER_OTP_VERIFICATION' ORDER BY id DESC LIMIT 1",
        [testInquiryId]
      );
      if (logs.length === 0) {
        throw new Error('Customer OTP notification log was not recorded!');
      }
    });

    // Test 17: CSV Export of inquiries
    await assertTest('Export inquiries to RFC-4180 CSV format', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/inquiries/export/csv',
        method: 'GET',
        headers: {
          'Cookie': cookieHeader(sessionCookies)
        }
      });

      if (res.statusCode !== 200 || !res.headers['content-type']?.includes('text/csv')) {
        throw new Error(`Expected text/csv, got ${res.statusCode} ${res.headers['content-type']}`);
      }
      if (!res.rawBody.includes('Tracking ID') || !res.rawBody.includes(testTrackingId)) {
        throw new Error('CSV output does not contain expected tracking header or data');
      }
    });

    // Test 18: Notification settings retrieval and update
    await assertTest('Retrieve and update system notification settings', async () => {
      const getRes = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/settings/notifications',
        method: 'GET',
        headers: {
          'Cookie': cookieHeader(sessionCookies)
        }
      });

      if (getRes.statusCode !== 200 || !getRes.body.success) {
        throw new Error(`Failed to get settings: ${getRes.statusCode}`);
      }

      const updateRes = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/settings/notifications',
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
          'Cookie': cookieHeader(sessionCookies)
        }
      }, {
        emailEnabled: true,
        smsEnabled: false,
        notifyOnSubmission: true,
        notifyOnStatusChange: true,
        notifyOnCompletion: true
      });

      if (updateRes.statusCode !== 200 || !updateRes.body.success) {
        throw new Error(`Failed to update settings: ${updateRes.statusCode}`);
      }
    });

    // Test 19: Delete inquiry permanently
    await assertTest('Delete inquiry permanently with protected DELETE request', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: `/api/admin/inquiries/${testInquiryId}`,
        method: 'DELETE',
        headers: {
          'X-CSRF-Token': csrfToken,
          'Cookie': cookieHeader(sessionCookies)
        }
      });

      if (res.statusCode !== 200 || !res.body.success) {
        throw new Error(`Delete failed with ${res.statusCode}: ${JSON.stringify(res.body)}`);
      }

      // Check DB directly
      const [rows] = await pool.execute('SELECT id FROM inquiries WHERE id = ?', [testInquiryId]);
      if (rows.length > 0) {
        throw new Error(`Inquiry ${testInquiryId} still exists in MySQL after deletion!`);
      }
    });

    // Test 20: Admin Logout & Session Invalidation
    await assertTest('Admin logout and session termination', async () => {
      const res = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/logout',
        method: 'POST',
        headers: {
          'X-CSRF-Token': csrfToken,
          'Cookie': cookieHeader(sessionCookies)
        }
      });

      if (res.statusCode !== 200 || !res.body.success) {
        throw new Error(`Logout failed with ${res.statusCode}`);
      }

      // Verify that route is now blocked
      const checkRes = await request({
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: '/api/admin/dashboard/stats',
        method: 'GET',
        headers: {
          'Cookie': cookieHeader(sessionCookies)
        }
      });

      if (checkRes.statusCode !== 401) {
        throw new Error(`Expected 401 after logout, got ${checkRes.statusCode}`);
      }
    });

  } finally {
    if (serverInstance) {
      serverInstance.close();
    }
  }

  console.log('====================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED | ${failed} FAILED`);
  console.log('====================================================');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

if (require.main === module) {
  runTests();
}

module.exports = runTests;
