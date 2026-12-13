/**
 * INQUIRO Customer Tracking System
 * 3-Step Verification: Tracking ID -> Email/SMS OTP -> Real-time Milestone Timeline
 */

document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const currentTrackingId = urlParams.get('trackingId') || '';

  // -------------------------------------------------------------
  // Step 1: Request OTP (/track-inquiry.html)
  // -------------------------------------------------------------
  const requestOtpForm = document.getElementById('requestOtpForm');
  if (requestOtpForm) {
    const trackingIdInput = document.getElementById('trackingIdInput');
    const btnRequestOtp = document.getElementById('btnRequestOtp');

    if (currentTrackingId && trackingIdInput) {
      trackingIdInput.value = currentTrackingId.toUpperCase();
    }

    requestOtpForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const trackingId = trackingIdInput.value.trim().toUpperCase();

      if (!trackingId) {
        InquiroValidation.setFieldError(trackingIdInput, 'Please enter your tracking identifier.');
        return;
      }

      InquiroValidation.clearFieldError(trackingIdInput);
      btnRequestOtp.disabled = true;
      btnRequestOtp.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> Locating Inquiry...';

      try {
        const res = await fetch(`/api/inquiries/track/${encodeURIComponent(trackingId)}/status`);
        const data = await res.json();

        if (res.ok && data.success) {
          InquiroToast.show('Inquiry Located', 'Opening real-time inquiry status...', 'success');
          setTimeout(() => {
            window.location.href = `/inquiry-status.html?trackingId=${encodeURIComponent(trackingId)}`;
          }, 400);
        } else {
          InquiroToast.show('Search Failed', data.message || 'Tracking ID not found.', 'error');
          InquiroValidation.setFieldError(trackingIdInput, data.message || 'Invalid tracking ID. Please verify.');
        }
      } catch (err) {
        console.error('Track Inquiry Error:', err);
        InquiroToast.show('Network Error', 'Unable to reach the tracking server.', 'error');
      } finally {
        btnRequestOtp.disabled = false;
        btnRequestOtp.innerHTML = 'View Inquiry Status &rarr;';
      }
    });
  }

  // -------------------------------------------------------------
  // Step 2: Verify OTP (/verify-inquiry.html)
  // -------------------------------------------------------------
  const verifyOtpForm = document.getElementById('verifyOtpForm');
  if (verifyOtpForm) {
    const otpInput = document.getElementById('otpInput');
    const btnVerifyOtp = document.getElementById('btnVerifyOtp');
    const displayTrackingId = document.getElementById('displayTrackingId');
    const displayMaskedContacts = document.getElementById('displayMaskedContacts');

    if (displayTrackingId) displayTrackingId.textContent = currentTrackingId;

    const maskedEmail = sessionStorage.getItem('maskedEmail') || 'your email';
    const maskedPhone = sessionStorage.getItem('maskedPhone') || 'your phone';
    if (displayMaskedContacts) {
      displayMaskedContacts.textContent = `A 6-digit passcode was sent to ${maskedEmail} and ${maskedPhone}.`;
    }

    // Check simulated/demo OTP helper
    const simulatedNoticeBox = document.getElementById('simulatedNoticeBox');
    const devOtpCode = document.getElementById('devOtpCode');
    const btnAutoFillOtp = document.getElementById('btnAutoFillOtp');
    const storedDevOtp = sessionStorage.getItem('devOtp');

    function updateSimulatedOtpUi(otpValue) {
      if (otpValue && simulatedNoticeBox && devOtpCode) {
        devOtpCode.textContent = otpValue;
        simulatedNoticeBox.classList.remove('d-none');
      }
    }

    if (storedDevOtp) {
      updateSimulatedOtpUi(storedDevOtp);
    } else if (currentTrackingId) {
      // Auto-fetch OTP in simulated/local environment so the user is never stuck
      getCSRFToken().then(csrfToken => {
        fetch('/api/inquiries/track/request-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
          body: JSON.stringify({ trackingId: currentTrackingId })
        }).then(r => r.json()).then(data => {
          if (data.success && data.data?.devOtp) {
            sessionStorage.setItem('devOtp', data.data.devOtp);
            updateSimulatedOtpUi(data.data.devOtp);
            if (displayMaskedContacts && data.data.maskedEmail) {
              displayMaskedContacts.textContent = `A 6-digit passcode was sent to ${data.data.maskedEmail} and ${data.data.maskedPhone}.`;
            }
          }
        }).catch(err => console.warn('Could not auto-fetch simulated OTP:', err));
      });
    }

    if (btnAutoFillOtp) {
      btnAutoFillOtp.addEventListener('click', () => {
        const otpVal = sessionStorage.getItem('devOtp') || devOtpCode?.textContent?.trim();
        if (otpVal && otpInput) {
          otpInput.value = otpVal;
          otpInput.focus();
          InquiroToast.show('Code Inserted', `Entered code ${otpVal}`, 'info');
        }
      });
    }

    verifyOtpForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const otp = otpInput.value.trim();

      if (!/^\d{6}$/.test(otp)) {
        InquiroValidation.setFieldError(otpInput, 'Please enter a valid 6-digit numeric verification code.');
        return;
      }

      InquiroValidation.clearFieldError(otpInput);
      btnVerifyOtp.disabled = true;
      btnVerifyOtp.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> Verifying Code...';

      try {
        const csrfToken = await getCSRFToken();
        const res = await fetch('/api/inquiries/track/verify-otp', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken
          },
          body: JSON.stringify({
            trackingId: currentTrackingId,
            otp
          })
        });

        const data = await res.json();

        if (res.ok && data.success) {
          InquiroToast.show('Verification Successful', 'Identity confirmed. Loading your inquiry status...', 'success');
          setTimeout(() => {
            window.location.href = `/inquiry-status?trackingId=${encodeURIComponent(currentTrackingId)}`;
          }, 600);
        } else {
          InquiroToast.show('Verification Failed', data.message || 'Incorrect verification code.', 'error');
          InquiroValidation.setFieldError(otpInput, data.message || 'Incorrect passcode.');
        }
      } catch (err) {
        console.error('Verify OTP Error:', err);
        InquiroToast.show('Network Error', 'Verification service unavailable.', 'error');
      } finally {
        btnVerifyOtp.disabled = false;
        btnVerifyOtp.innerHTML = 'Verify & View Status &rarr;';
      }
    });

    // Resend OTP button
    const btnResendOtp = document.getElementById('btnResendOtp');
    if (btnResendOtp) {
      btnResendOtp.addEventListener('click', async (e) => {
        e.preventDefault();
        btnResendOtp.disabled = true;
        btnResendOtp.textContent = 'Resending...';

        try {
          const csrfToken = await getCSRFToken();
          const res = await fetch('/api/inquiries/track/request-otp', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRF-Token': csrfToken
            },
            body: JSON.stringify({ trackingId: currentTrackingId })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            InquiroToast.show('Code Resent', 'A fresh 6-digit code has been dispatched.', 'success');
            if (data.data?.devOtp) {
              sessionStorage.setItem('devOtp', data.data.devOtp);
              updateSimulatedOtpUi(data.data.devOtp);
            }
          } else {
            InquiroToast.show('Error', data.message, 'error');
          }
        } catch (err) {
          InquiroToast.show('Error', 'Failed to resend code.', 'error');
        } finally {
          btnResendOtp.disabled = false;
          btnResendOtp.textContent = 'Resend Code';
        }
      });
    }
  }

  // -------------------------------------------------------------
  // Step 3: View Status & Timeline (/inquiry-status.html)
  // -------------------------------------------------------------
  const statusContainer = document.getElementById('inquiryStatusContainer');
  if (statusContainer) {
    async function loadInquiryStatus() {
      if (!currentTrackingId) {
        window.location.href = '/track-inquiry';
        return;
      }

      try {
        const res = await fetch(`/api/inquiries/track/${encodeURIComponent(currentTrackingId)}/status`);
        const data = await res.json();

        if (res.ok && data.success) {
          renderStatusView(data.data);
        } else {
          statusContainer.innerHTML = `
            <div class="alert alert-danger p-4 rounded-3 text-center">
              <h5>Unable to Load Inquiry Status</h5>
              <p class="text-secondary mb-3">${data.message || 'The requested inquiry could not be found.'}</p>
              <a href="/track-inquiry" class="btn btn-outline-custom">Back to Tracking</a>
            </div>
          `;
        }
      } catch (err) {
        console.error('Failed to load inquiry status:', err);
        statusContainer.innerHTML = `
          <div class="alert alert-danger p-4 rounded-3 text-center">
            <h5>Connection Error</h5>
            <p class="text-secondary mb-3">Failed to retrieve status from the server.</p>
            <a href="/track-inquiry" class="btn btn-outline-custom">Try Again</a>
          </div>
        `;
      }
    }

    function renderStatusView(item) {
      const isCompleted = item.status === 'Completed';
      const isInProgress = item.status === 'In Progress';

      let statusBadgeClass = 'badge-pending';
      if (isInProgress) statusBadgeClass = 'badge-in-progress';
      if (isCompleted) statusBadgeClass = 'badge-completed';

      const dateSubmitted = new Date(item.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      // Milestone timeline generator based on actual database status records
      const timelineHtml = item.timeline.map((t, idx) => {
        let dotClass = 'pending';
        if (t.status === 'Completed') dotClass = 'completed';
        if (t.status === 'In Progress') dotClass = 'in-progress';

        const timeStr = new Date(t.timestamp).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });

        return `
          <div class="timeline-item">
            <div class="timeline-dot ${dotClass}"></div>
            <div class="timeline-title">${t.status}</div>
            <div class="timeline-time">${timeStr}</div>
            <div class="timeline-desc">
              ${idx === 0 ? 'Your inquiry was officially recorded in the system.' : `Status advanced from ${t.previousStatus} to ${t.status}.`}
            </div>
          </div>
        `;
      }).join('');

      statusContainer.innerHTML = `
        <div class="card border-0 shadow-sm rounded-4 overflow-hidden mb-4">
          <div class="card-header bg-white p-4 border-bottom d-flex align-items-center justify-content-between flex-wrap gap-3">
            <div>
              <span class="text-muted small d-block">INQUIRY TRACKING IDENTIFIER</span>
              <h4 class="mb-0 fw-bold font-monospace text-primary">${item.trackingId}</h4>
            </div>
            <div>
              <span class="status-badge ${statusBadgeClass} fs-6 px-3 py-2">
                ${item.status}
              </span>
            </div>
          </div>
          <div class="card-body p-4">
            <div class="row g-4 mb-4">
              <div class="col-md-4">
                <span class="text-muted small d-block">Customer Name</span>
                <strong class="text-dark">${item.customerName}</strong>
              </div>
              <div class="col-md-4">
                <span class="text-muted small d-block">Requested Service</span>
                <strong class="text-dark">${item.service}</strong>
              </div>
              <div class="col-md-4">
                <span class="text-muted small d-block">Submission Date</span>
                <strong class="text-dark">${dateSubmitted}</strong>
              </div>
            </div>

            <div class="bg-light p-3 rounded-3 mb-4">
              <span class="text-muted small d-block mb-1">Original Inquiry Message:</span>
              <p class="mb-0 text-secondary" style="white-space: pre-line;">${item.message}</p>
            </div>

            <h5 class="fw-bold text-dark mb-3">Inquiry Lifecycle Timeline</h5>
            <div class="timeline-container">
              ${timelineHtml}
            </div>
          </div>
          <div class="card-footer bg-light p-3 text-center border-top">
            <small class="text-muted">Need further assistance regarding this inquiry? Contact our support team at <a href="mailto:support@inquiro.com">support@inquiro.com</a> quoting tracking ID <strong>${item.trackingId}</strong>.</small>
          </div>
        </div>
      `;
    }

    loadInquiryStatus();
  }
});
