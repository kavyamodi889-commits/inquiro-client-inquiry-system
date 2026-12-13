/**
 * INQUIRO Validation & UI Utilities
 * Toast Notifications, CSRF token helper, and Input Validation rules
 */

// Toast Notification Manager
const InquiroToast = {
  container: null,

  init() {
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'inquiro-toast-container';
      document.body.appendChild(this.container);
    }
  },

  show(title, message, type = 'info', duration = 4500) {
    this.init();

    const toast = document.createElement('div');
    toast.className = `inquiro-toast toast-${type}`;

    let icon = 'bi-info-circle-fill';
    let iconColor = '#5A8D96';

    if (type === 'success') {
      icon = 'bi-check-circle-fill';
      iconColor = '#12B76A';
    } else if (type === 'error') {
      icon = 'bi-exclamation-octagon-fill';
      iconColor = '#F04438';
    } else if (type === 'warning') {
      icon = 'bi-exclamation-triangle-fill';
      iconColor = '#F79009';
    }

    toast.innerHTML = `
      <div class="toast-icon" style="color: ${iconColor};">
        <i class="bi ${icon}"></i>
      </div>
      <div class="toast-content">
        <div class="toast-title">${title}</div>
        <p class="toast-message">${message}</p>
      </div>
      <button type="button" class="toast-close" aria-label="Close">
        <i class="bi bi-x-lg"></i>
      </button>
    `;

    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => {
      this.remove(toast);
    });

    this.container.appendChild(toast);

    if (duration > 0) {
      setTimeout(() => {
        this.remove(toast);
      }, duration);
    }

    return toast;
  },

  remove(toast) {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px) scale(0.95)';
    setTimeout(() => {
      if (toast.parentElement) {
        toast.parentElement.removeChild(toast);
      }
    }, 200);
  }
};

// CSRF Token Helper
async function getCSRFToken() {
  // Try cookie first
  const match = document.cookie.match(new RegExp('(^|;\\s*)XSRF-TOKEN=([^;]*)'));
  if (match && match[2]) {
    return decodeURIComponent(match[2]);
  }

  // Fallback to API
  try {
    const res = await fetch('/api/csrf-token');
    const data = await res.json();
    return data.csrfToken;
  } catch (e) {
    console.error('Failed to retrieve CSRF token:', e);
    return '';
  }
}

// Validation Rules
const InquiroValidation = {
  validateName(name) {
    if (!name || !name.trim()) {
      return { valid: false, message: 'Full name is required.' };
    }
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 150) {
      return { valid: false, message: 'Name must be between 2 and 150 characters.' };
    }
    if (!/^[a-zA-Z\s.'-]+$/.test(trimmed)) {
      return { valid: false, message: 'Name contains invalid characters.' };
    }
    return { valid: true };
  },

  validateEmail(email) {
    if (!email || !email.trim()) {
      return { valid: false, message: 'Email address is required.' };
    }
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email.trim())) {
      return { valid: false, message: 'Please enter a valid email address.' };
    }
    return { valid: true };
  },

  validatePhone(phone) {
    if (!phone || !phone.trim()) {
      return { valid: false, message: 'Phone number is required.' };
    }
    // Supports India (+91, 10 digits) and international numbers
    const phoneRegex = /^(\+?[1-9]\d{0,3}[-.\s]?)?(\(?\d{3}\)?[-.\s]?)?[\d\s.-]{7,14}$/;
    if (!phoneRegex.test(phone.trim())) {
      return { valid: false, message: 'Please enter a valid phone number (e.g. +91 9876543210).' };
    }
    return { valid: true };
  },

  validateService(service) {
    const validServices = [
      'Web Development',
      'Software Development',
      'UI/UX Design',
      'Digital Marketing',
      'IT Consulting',
      'Other Services'
    ];
    if (!service || !validServices.includes(service)) {
      return { valid: false, message: 'Please select a valid service.' };
    }
    return { valid: true };
  },

  validateMessage(message) {
    if (!message || !message.trim()) {
      return { valid: false, message: 'Inquiry message is required.' };
    }
    const len = message.trim().length;
    if (len < 10) {
      return { valid: false, message: 'Message is too short. Please provide at least 10 characters.' };
    }
    if (len > 3000) {
      return { valid: false, message: 'Message exceeds maximum limit of 3,000 characters.' };
    }
    return { valid: true };
  },

  // Password Policy: min 8, 1 upper, 1 lower, 1 digit, 1 special
  validatePassword(password) {
    if (!password) {
      return { valid: false, message: 'Password is required.' };
    }
    if (password.length < 8) {
      return { valid: false, message: 'Password must be at least 8 characters long.' };
    }
    if (!/[A-Z]/.test(password)) {
      return { valid: false, message: 'Password must contain at least one uppercase letter.' };
    }
    if (!/[a-z]/.test(password)) {
      return { valid: false, message: 'Password must contain at least one lowercase letter.' };
    }
    if (!/\d/.test(password)) {
      return { valid: false, message: 'Password must contain at least one number.' };
    }
    if (!/[@$!%*?&#^()_\-+={}[\]:;"'<>,.?/~`|\\ ]/.test(password)) {
      return { valid: false, message: 'Password must contain at least one special character.' };
    }
    return { valid: true };
  },

  checkPasswordStrength(password) {
    let score = 0;
    if (!password) return { score: 0, label: 'Empty', color: '#E4E7EC' };

    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[@$!%*?&#^()_\-+={}[\]:;"'<>,.?/~`|\\ ]/.test(password)) score++;

    if (score <= 2) return { score: 1, label: 'Weak', color: '#F04438', percent: 25 };
    if (score === 3) return { score: 2, label: 'Fair', color: '#F79009', percent: 50 };
    if (score === 4) return { score: 3, label: 'Good', color: '#0288D1', percent: 75 };
    return { score: 4, label: 'Strong', color: '#12B76A', percent: 100 };
  },

  setFieldError(inputEl, message) {
    inputEl.classList.add('is-invalid');
    inputEl.classList.remove('is-valid');
    const feedback = inputEl.parentElement.querySelector('.invalid-feedback');
    if (feedback) {
      feedback.textContent = message;
      feedback.style.display = 'block';
    }
  },

  clearFieldError(inputEl) {
    inputEl.classList.remove('is-invalid');
    inputEl.classList.add('is-valid');
    const feedback = inputEl.parentElement.querySelector('.invalid-feedback');
    if (feedback) {
      feedback.textContent = '';
      feedback.style.display = 'none';
    }
  },

  resetField(inputEl) {
    inputEl.classList.remove('is-invalid');
    inputEl.classList.remove('is-valid');
    const feedback = inputEl.parentElement.querySelector('.invalid-feedback');
    if (feedback) {
      feedback.textContent = '';
      feedback.style.display = 'none';
    }
  }
};

window.InquiroToast = InquiroToast;
window.InquiroValidation = InquiroValidation;
window.getCSRFToken = getCSRFToken;
