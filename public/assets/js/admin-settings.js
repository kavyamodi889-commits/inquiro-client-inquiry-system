/**
 * INQUIRO Admin Settings, Password Management & Logs Controller
 */

document.addEventListener('DOMContentLoaded', () => {
  // Show / Hide Password Toggle Helper
  document.querySelectorAll('.toggle-password-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const input = document.getElementById(targetId);
      const icon = btn.querySelector('i');
      if (input) {
        if (input.type === 'password') {
          input.type = 'text';
          if (icon) icon.className = 'bi bi-eye-slash';
        } else {
          input.type = 'password';
          if (icon) icon.className = 'bi bi-eye';
        }
      }
    });
  });

  // Password Strength Meter Helper
  const passwordInputForMeter = document.querySelector('.password-strength-input');
  const strengthBar = document.querySelector('.strength-bar');
  const strengthText = document.querySelector('.strength-text');

  if (passwordInputForMeter && strengthBar && strengthText) {
    passwordInputForMeter.addEventListener('input', () => {
      const val = passwordInputForMeter.value;
      const res = InquiroValidation.checkPasswordStrength(val);
      strengthBar.style.width = `${res.percent || 0}%`;
      strengthBar.style.backgroundColor = res.color;
      strengthText.textContent = `Strength: ${res.label}`;
      strengthText.style.color = res.color;
    });
  }

  // -------------------------------------------------------------
  // 1. Notification Settings Form (/admin-settings.html)
  // -------------------------------------------------------------
  const notificationSettingsForm = document.getElementById('notificationSettingsForm');
  if (notificationSettingsForm) {
    const emailToggle = document.getElementById('toggleEmailNotifications');
    const smsToggle = document.getElementById('toggleSmsNotifications');
    const submitNotifToggle = document.getElementById('toggleNotifyOnSubmission');
    const statusNotifToggle = document.getElementById('toggleNotifyOnStatusChange');
    const completeNotifToggle = document.getElementById('toggleNotifyOnCompletion');

    const emailProviderStatus = document.getElementById('emailProviderStatus');
    const smsProviderStatus = document.getElementById('smsProviderStatus');
    const btnSaveSettings = document.getElementById('btnSaveNotificationSettings');

    async function loadNotificationSettings() {
      try {
        const res = await fetch('/api/admin/settings/notifications');
        const data = await res.json();

        if (res.ok && data.success) {
          const s = data.data.settings;
          const p = data.data.providers;

          if (emailToggle) emailToggle.checked = s.emailEnabled;
          if (smsToggle) smsToggle.checked = s.smsEnabled;
          if (submitNotifToggle) submitNotifToggle.checked = s.notifyOnSubmission;
          if (statusNotifToggle) statusNotifToggle.checked = s.notifyOnStatusChange;
          if (completeNotifToggle) completeNotifToggle.checked = s.notifyOnCompletion;

          if (emailProviderStatus) {
            emailProviderStatus.innerHTML = p.email.isConfigured
              ? `<span class="badge bg-success-subtle text-success border border-success-subtle"><i class="bi bi-check-circle me-1"></i> ${p.email.name} Connected</span>`
              : `<span class="badge bg-warning-subtle text-warning border border-warning-subtle"><i class="bi bi-info-circle me-1"></i> ${p.email.name} (Active in local simulated mode)</span>`;
          }

          if (smsProviderStatus) {
            smsProviderStatus.innerHTML = p.sms.isConfigured
              ? `<span class="badge bg-success-subtle text-success border border-success-subtle"><i class="bi bi-check-circle me-1"></i> ${p.sms.name} Connected</span>`
              : `<span class="badge bg-secondary-subtle text-secondary border"><i class="bi bi-shield-slash me-1"></i> ${p.sms.name} (Simulated in local mode)</span>`;
          }
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      }
    }

    notificationSettingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      btnSaveSettings.disabled = true;
      btnSaveSettings.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Saving...';

      try {
        const csrfToken = await getCSRFToken();
        const payload = {
          emailEnabled: emailToggle.checked,
          smsEnabled: smsToggle.checked,
          notifyOnSubmission: submitNotifToggle.checked,
          notifyOnStatusChange: statusNotifToggle.checked,
          notifyOnCompletion: completeNotifToggle.checked
        };

        const res = await fetch('/api/admin/settings/notifications', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken
          },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (res.ok && data.success) {
          InquiroToast.show('Settings Saved', data.message, 'success');
        } else {
          InquiroToast.show('Save Failed', data.message || 'Could not update settings.', 'error');
        }
      } catch (err) {
        InquiroToast.show('Network Error', 'Failed to communicate with server.', 'error');
      } finally {
        btnSaveSettings.disabled = false;
        btnSaveSettings.innerHTML = 'Save Notification Preferences';
      }
    });

    loadNotificationSettings();
  }

  // -------------------------------------------------------------
  // 2. Change Password Form (/admin-change-password.html)
  // -------------------------------------------------------------
  const changePasswordForm = document.getElementById('changePasswordForm');
  if (changePasswordForm) {
    const currentPass = document.getElementById('currentPasswordInput');
    const newPass = document.getElementById('newPasswordInput');
    const confirmPass = document.getElementById('confirmPasswordInput');
    const btnSubmitChange = document.getElementById('btnSubmitChangePassword');

    changePasswordForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      let valid = true;
      if (!currentPass.value) {
        InquiroValidation.setFieldError(currentPass, 'Current password is required.');
        valid = false;
      } else {
        InquiroValidation.clearFieldError(currentPass);
      }

      const passCheck = InquiroValidation.validatePassword(newPass.value);
      if (!passCheck.valid) {
        InquiroValidation.setFieldError(newPass, passCheck.message);
        valid = false;
      } else if (newPass.value === currentPass.value) {
        InquiroValidation.setFieldError(newPass, 'New password must not be identical to existing password.');
        valid = false;
      } else {
        InquiroValidation.clearFieldError(newPass);
      }

      if (confirmPass.value !== newPass.value) {
        InquiroValidation.setFieldError(confirmPass, 'Passwords do not match.');
        valid = false;
      } else {
        InquiroValidation.clearFieldError(confirmPass);
      }

      if (!valid) return;

      btnSubmitChange.disabled = true;
      btnSubmitChange.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Updating...';

      try {
        const csrfToken = await getCSRFToken();
        const res = await fetch('/api/admin/change-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken
          },
          body: JSON.stringify({
            currentPassword: currentPass.value,
            newPassword: newPass.value,
            confirmPassword: confirmPass.value
          })
        });

        const data = await res.json();
        if (res.ok && data.success) {
          InquiroToast.show('Password Changed', data.message, 'success');
          changePasswordForm.reset();
          [currentPass, newPass, confirmPass].forEach((el) => InquiroValidation.resetField(el));
          if (strengthBar) strengthBar.style.width = '0%';
          if (strengthText) strengthText.textContent = '';
        } else {
          InquiroToast.show('Update Failed', data.message || 'Failed to change password.', 'error');
          if (data.message && data.message.includes('current')) {
            InquiroValidation.setFieldError(currentPass, data.message);
          }
        }
      } catch (err) {
        InquiroToast.show('Network Error', 'Failed to communicate with server.', 'error');
      } finally {
        btnSubmitChange.disabled = false;
        btnSubmitChange.innerHTML = 'Update Password';
      }
    });
  }

  // -------------------------------------------------------------
  // 3. Forgot Password Form (/admin-forgot-password.html)
  // -------------------------------------------------------------
  const forgotPasswordForm = document.getElementById('forgotPasswordForm');
  if (forgotPasswordForm) {
    const emailInput = document.getElementById('forgotEmailInput');
    const btnSubmit = document.getElementById('btnSubmitForgotPassword');
    const alertBox = document.getElementById('forgotPasswordAlert');

    forgotPasswordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = emailInput.value.trim();

      const emailCheck = InquiroValidation.validateEmail(email);
      if (!emailCheck.valid) {
        InquiroValidation.setFieldError(emailInput, emailCheck.message);
        return;
      }

      InquiroValidation.clearFieldError(emailInput);
      btnSubmit.disabled = true;
      btnSubmit.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Sending Link...';

      try {
        const csrfToken = await getCSRFToken();
        const res = await fetch('/api/admin/forgot-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken
          },
          body: JSON.stringify({ email })
        });

        const data = await res.json();
        if (alertBox) {
          alertBox.className = 'alert alert-info border-0 shadow-sm p-3 mb-4 rounded-3';
          alertBox.textContent = data.message;
          alertBox.classList.remove('d-none');
        }
        InquiroToast.show('Request Dispatched', data.message, 'info');
      } catch (err) {
        InquiroToast.show('Error', 'Unable to process reset request.', 'error');
      } finally {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = 'Send Password Reset Link';
      }
    });
  }

  // -------------------------------------------------------------
  // 4. Reset Password Form (/admin-reset-password.html)
  // -------------------------------------------------------------
  const resetPasswordForm = document.getElementById('resetPasswordForm');
  if (resetPasswordForm) {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token') || '';

    const newPass = document.getElementById('resetNewPasswordInput');
    const confirmPass = document.getElementById('resetConfirmPasswordInput');
    const btnReset = document.getElementById('btnSubmitResetPassword');

    resetPasswordForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (!token) {
        InquiroToast.show('Missing Token', 'Password reset token is missing from URL.', 'error');
        return;
      }

      let valid = true;
      const passCheck = InquiroValidation.validatePassword(newPass.value);
      if (!passCheck.valid) {
        InquiroValidation.setFieldError(newPass, passCheck.message);
        valid = false;
      } else {
        InquiroValidation.clearFieldError(newPass);
      }

      if (confirmPass.value !== newPass.value) {
        InquiroValidation.setFieldError(confirmPass, 'Passwords do not match.');
        valid = false;
      } else {
        InquiroValidation.clearFieldError(confirmPass);
      }

      if (!valid) return;

      btnReset.disabled = true;
      btnReset.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Resetting...';

      try {
        const csrfToken = await getCSRFToken();
        const res = await fetch('/api/admin/reset-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken
          },
          body: JSON.stringify({
            token,
            newPassword: newPass.value,
            confirmPassword: confirmPass.value
          })
        });

        const data = await res.json();
        if (res.ok && data.success) {
          InquiroToast.show('Password Reset', data.message, 'success');
          setTimeout(() => {
            window.location.href = '/login.html';
          }, 1500);
        } else {
          InquiroToast.show('Reset Failed', data.message || 'Invalid or expired token.', 'error');
        }
      } catch (err) {
        InquiroToast.show('Network Error', 'Failed to communicate with server.', 'error');
      } finally {
        btnReset.disabled = false;
        btnReset.innerHTML = 'Set New Password';
      }
    });
  }

  // -------------------------------------------------------------
  // 5. Notification Logs Table (/admin-notification-logs.html)
  // -------------------------------------------------------------
  const logsTableBody = document.getElementById('notificationLogsTableBody');
  if (logsTableBody) {
    const logsFilterType = document.getElementById('logsFilterType');
    const logsFilterStatus = document.getElementById('logsFilterStatus');
    const logsSearchInput = document.getElementById('logsSearchInput');

    async function loadLogs() {
      const type = logsFilterType ? logsFilterType.value : '';
      const status = logsFilterStatus ? logsFilterStatus.value : '';
      const search = logsSearchInput ? logsSearchInput.value.trim() : '';

      const queryParams = new URLSearchParams({ type, status, search, limit: 50 });

      try {
        const res = await fetch(`/api/admin/notification-logs?${queryParams.toString()}`);
        const data = await res.json();

        if (res.ok && data.success) {
          const logs = data.data.logs;
          if (logs.length === 0) {
            logsTableBody.innerHTML = `
              <tr>
                <td colspan="7" class="text-center py-5 text-muted">
                  <i class="bi bi-inbox fs-2 d-block mb-2"></i>
                  No notification logs found matching criteria.
                </td>
              </tr>
            `;
            return;
          }

          logsTableBody.innerHTML = logs.map((log) => {
            let statusBadge = '<span class="badge bg-secondary">SIMULATED</span>';
            if (log.delivery_status === 'SENT') statusBadge = '<span class="badge bg-success">SENT</span>';
            if (log.delivery_status === 'FAILED') statusBadge = '<span class="badge bg-danger">FAILED</span>';

            const typeBadge = log.notification_type === 'EMAIL'
              ? '<span class="badge bg-primary-subtle text-primary border"><i class="bi bi-envelope me-1"></i> EMAIL</span>'
              : '<span class="badge bg-info-subtle text-info border"><i class="bi bi-chat-text me-1"></i> SMS</span>';

            return `
              <tr>
                <td class="fw-semibold text-secondary">#${log.id}</td>
                <td>${typeBadge}</td>
                <td><strong class="text-dark">${log.recipient}</strong></td>
                <td><span class="badge bg-light text-dark border">${log.event_type}</span></td>
                <td><small class="text-secondary">${log.provider}</small></td>
                <td>${statusBadge}</td>
                <td><small class="text-secondary whitespace-nowrap">${new Date(log.sent_at).toLocaleString()}</small></td>
              </tr>
            `;
          }).join('');
        }
      } catch (err) {
        console.error('Failed to load logs:', err);
      }
    }

    if (logsFilterType) logsFilterType.addEventListener('change', loadLogs);
    if (logsFilterStatus) logsFilterStatus.addEventListener('change', loadLogs);
    if (logsSearchInput) {
      let t = null;
      logsSearchInput.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(loadLogs, 350);
      });
    }

    loadLogs();
  }
});
