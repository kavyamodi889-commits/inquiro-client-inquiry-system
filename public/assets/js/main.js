/**
 * INQUIRO Main JavaScript Engine
 * GSAP Animations, 3D Mockup Mouse Parallax, Inquiry Form Submission, and Notifications
 */

document.addEventListener('DOMContentLoaded', () => {
  // 1. GSAP Entrance Animations
  if (window.gsap) {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReducedMotion) {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      const animateIfPresent = (selector, fromVars, toVars, position) => {
        if (document.querySelector(selector)) {
          tl.fromTo(selector, fromVars, { ...toVars, clearProps: 'all' }, position);
        }
      };

      animateIfPresent('.hero-pill-badge-unified, .hero-pill-badge', { opacity: 0, y: -15 }, { opacity: 1, y: 0, duration: 0.6 });
      animateIfPresent('.hero-main-title, .hero-title', { opacity: 0, y: 25 }, { opacity: 1, y: 0, duration: 0.7 }, '-=0.4');
      animateIfPresent('.hero-main-description, .hero-subtitle', { opacity: 0, y: 15 }, { opacity: 1, y: 0, duration: 0.6 }, '-=0.3');
      animateIfPresent('.hero-cta-button-row > *, .hero-action-buttons > *', { opacity: 0, y: 15 }, { opacity: 1, y: 0, stagger: 0.08, duration: 0.5 }, '-=0.2');
      animateIfPresent('.hero-glass-deck, .mission-control-window', { opacity: 0, scale: 0.96, y: 30 }, { opacity: 1, scale: 1, y: 0, duration: 0.8 }, '-=0.4');
      animateIfPresent('.deck-hub-node', { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, stagger: 0.08, duration: 0.5, ease: 'back.out(1.7)' }, '-=0.3');
      animateIfPresent('.deck-floating-chip', { opacity: 0, y: 15 }, { opacity: 1, y: 0, stagger: 0.1, duration: 0.6 }, '-=0.2');
      animateIfPresent('.hero-stats-glass-card', { opacity: 0, y: 15 }, { opacity: 1, y: 0, duration: 0.6 }, '-=0.2');
    }
  }

      // 2. 3D Mouse Tilt Parallax for the 3D Holographic Isometric Deck
  const matrixViewport = document.getElementById('heroMatrixViewport');
  const isometricDeck = document.getElementById('heroIsometricDeck');
  const mainCard = document.getElementById('matrixMainCard');

  if (matrixViewport && isometricDeck) {
    matrixViewport.addEventListener('mousemove', (e) => {
      const rect = matrixViewport.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;

      const rotateX = 3 + (-y * 7); // Subtle Tilt around X
      const rotateY = -4 + (x * 8);  // Subtle Tilt around Y

      isometricDeck.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
      if (mainCard) {
        mainCard.style.transform = `translateZ(60px) rotateY(${(x * 4).toFixed(2)}deg) rotateX(${(-y * 4).toFixed(2)}deg)`;
      }
    });

    matrixViewport.addEventListener('mouseleave', () => {
      isometricDeck.style.transition = 'transform 0.6s cubic-bezier(0.2, 0, 0.2, 1)';
      isometricDeck.style.transform = 'rotateX(3deg) rotateY(-4deg)';
      if (mainCard) {
        mainCard.style.transition = 'transform 0.6s cubic-bezier(0.2, 0, 0.2, 1)';
        mainCard.style.transform = 'translateZ(50px)';
      }
      setTimeout(() => {
        isometricDeck.style.transition = 'transform 0.25s cubic-bezier(0.2, 0, 0.2, 1)';
        if (mainCard) mainCard.style.transition = 'transform 0.3s ease';
      }, 600);
    });
  }

  // 2.1 Matrix Live Ingestion Simulation
  const btnMatrixSim = document.getElementById('btnMatrixSimulate');
  const matrixLiveId = document.getElementById('matrixLiveId');
  const matrixLiveName = document.getElementById('matrixLiveName');
  const matrixLiveService = document.getElementById('matrixLiveService');
  const matrixLiveStatus = document.getElementById('matrixLiveStatus');

  const demoStreams = [
    { id: 'INQ-2026-94C8E6', name: 'Sophia Reynolds', service: 'Web & Cloud Infrastructure', status: 'In Progress' },
    { id: 'INQ-2026-39A194', name: 'Alexander Wright', service: 'Enterprise ERP Integration', status: 'Pending' },
    { id: 'INQ-2026-F5D2B1', name: 'Elena Rostova', service: 'High-Volume Payment Gateway', status: 'Completed' },
    { id: 'INQ-2026-78C9E2', name: 'Marcus Vance', service: '24ms SLA Database Clustering', status: 'In Progress' }
  ];
  let matrixSimIdx = 0;

  if (btnMatrixSim) {
    btnMatrixSim.addEventListener('click', () => {
      matrixSimIdx = (matrixSimIdx + 1) % demoStreams.length;
      const cur = demoStreams[matrixSimIdx];
      
      if (mainCard) {
        mainCard.style.transform = 'translateZ(90px) scale(1.04)';
        setTimeout(() => { mainCard.style.transform = 'translateZ(65px) scale(1)'; }, 300);
      }

      if (matrixLiveId) matrixLiveId.textContent = cur.id;
      if (matrixLiveName) matrixLiveName.textContent = cur.name;
      if (matrixLiveService) matrixLiveService.textContent = cur.service;
      const mcardAvatar = document.querySelector('.mcard-avatar');
      if (mcardAvatar) mcardAvatar.textContent = cur.name.split(' ').map(n => n[0]).join('');
      if (matrixLiveStatus) {
        matrixLiveStatus.textContent = cur.status;
        if (cur.status === 'Completed') {
          matrixLiveStatus.style.color = '#059669';
          matrixLiveStatus.style.background = '#D1FAE5';
          matrixLiveStatus.style.borderColor = '#A7F3D0';
        } else if (cur.status === 'Pending') {
          matrixLiveStatus.style.color = '#5A8D96';
          matrixLiveStatus.style.background = '#E6F0F2';
          matrixLiveStatus.style.borderColor = '#C5DFE3';
        } else {
          matrixLiveStatus.style.color = '#B45309';
          matrixLiveStatus.style.background = '#FEF3C7';
          matrixLiveStatus.style.borderColor = '#FDE68A';
        }
      }

      if (window.InquiroToast) {
        InquiroToast.show('Live Telemetry Ingested', `Stream synchronized: ${cur.id} (${cur.name})`, 'info');
      }
    });
  }

  // 3.1 Hero Quick Track Functionality
  const heroTrackingInput = document.getElementById('heroTrackingInput');
  const btnHeroQuickTrack = document.getElementById('btnHeroQuickTrack');

  function executeHeroQuickTrack() {
    const val = heroTrackingInput?.value?.trim().toUpperCase();
    if (!val) {
      heroTrackingInput?.focus();
      return;
    }
    window.location.href = `/inquiry-status.html?trackingId=${encodeURIComponent(val)}`;
  }

  if (btnHeroQuickTrack && heroTrackingInput) {
    btnHeroQuickTrack.addEventListener('click', executeHeroQuickTrack);
    heroTrackingInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        executeHeroQuickTrack();
      }
    });
  }

  // 3.2 Service Selection Pills & Card Links
  const servicePills = document.querySelectorAll('.service-pill-chip');
  const serviceSelect = document.getElementById('inquiryService');

  if (servicePills && serviceSelect) {
    servicePills.forEach(pill => {
      pill.addEventListener('click', () => {
        const selected = pill.getAttribute('data-service');
        serviceSelect.value = selected;
        servicePills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        if (window.InquiroValidation) InquiroValidation.clearFieldError(serviceSelect);
      });
    });

    serviceSelect.addEventListener('change', () => {
      servicePills.forEach(p => {
        if (p.getAttribute('data-service') === serviceSelect.value) {
          p.classList.add('active');
        } else {
          p.classList.remove('active');
        }
      });
    });
  }

  window.selectServiceAndScroll = function(serviceName) {
    if (serviceSelect) {
      serviceSelect.value = serviceName;
      servicePills.forEach(p => {
        if (p.getAttribute('data-service') === serviceName) {
          p.classList.add('active');
        } else {
          p.classList.remove('active');
        }
      });
    }
    const formSection = document.getElementById('inquiry-form');
    if (formSection) {
      formSection.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => {
        const nameInput = document.getElementById('inquiryName');
        if (nameInput) nameInput.focus();
      }, 500);
    }
  };

  document.querySelectorAll('.service-select-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const s = btn.getAttribute('data-service');
      if (s) window.selectServiceAndScroll(s);
    });
  });

  // 3.3 Message Live Character Counter
  const messageArea = document.getElementById('inquiryMessage');
  const msgCharCounter = document.getElementById('msgCharCounter');
  if (messageArea && msgCharCounter) {
    messageArea.addEventListener('input', () => {
      const len = messageArea.value.length;
      msgCharCounter.textContent = `${len} / 2000 chars`;
      if (len > 0 && len < 10) {
        msgCharCounter.classList.add('text-danger');
        msgCharCounter.classList.remove('text-muted');
      } else {
        msgCharCounter.classList.remove('text-danger');
        msgCharCounter.classList.add('text-muted');
      }
    });
  }

  // 4. Customer Inquiry Form Handling
  const inquiryForm = document.getElementById('customerInquiryForm');
  if (inquiryForm) {
    const nameInput = document.getElementById('inquiryName');
    const emailInput = document.getElementById('inquiryEmail');
    const phoneInput = document.getElementById('inquiryPhone');
    const serviceInput = document.getElementById('inquiryService');
    const messageInput = document.getElementById('inquiryMessage');
    const consentInput = document.getElementById('inquiryConsent');
    const submitBtn = document.getElementById('btnSubmitInquiry');
    const resultBox = document.getElementById('inquiryResultBox');

    // Live validation feedback on blur/input
    nameInput.addEventListener('input', () => {
      const res = InquiroValidation.validateName(nameInput.value);
      if (res.valid) InquiroValidation.clearFieldError(nameInput);
    });

    emailInput.addEventListener('input', () => {
      const res = InquiroValidation.validateEmail(emailInput.value);
      if (res.valid) InquiroValidation.clearFieldError(emailInput);
    });

    phoneInput.addEventListener('input', () => {
      const res = InquiroValidation.validatePhone(phoneInput.value);
      if (res.valid) InquiroValidation.clearFieldError(phoneInput);
    });

    serviceInput.addEventListener('change', () => {
      const res = InquiroValidation.validateService(serviceInput.value);
      if (res.valid) InquiroValidation.clearFieldError(serviceInput);
    });

    messageInput.addEventListener('input', () => {
      const res = InquiroValidation.validateMessage(messageInput.value);
      if (res.valid) InquiroValidation.clearFieldError(messageInput);
    });

    inquiryForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (resultBox) resultBox.classList.add('d-none');

      let isValid = true;

      const nameCheck = InquiroValidation.validateName(nameInput.value);
      if (!nameCheck.valid) {
        InquiroValidation.setFieldError(nameInput, nameCheck.message);
        isValid = false;
      } else {
        InquiroValidation.clearFieldError(nameInput);
      }

      const emailCheck = InquiroValidation.validateEmail(emailInput.value);
      if (!emailCheck.valid) {
        InquiroValidation.setFieldError(emailInput, emailCheck.message);
        isValid = false;
      } else {
        InquiroValidation.clearFieldError(emailInput);
      }

      const phoneCheck = InquiroValidation.validatePhone(phoneInput.value);
      if (!phoneCheck.valid) {
        InquiroValidation.setFieldError(phoneInput, phoneCheck.message);
        isValid = false;
      } else {
        InquiroValidation.clearFieldError(phoneInput);
      }

      const serviceCheck = InquiroValidation.validateService(serviceInput.value);
      if (!serviceCheck.valid) {
        InquiroValidation.setFieldError(serviceInput, serviceCheck.message);
        isValid = false;
      } else {
        InquiroValidation.clearFieldError(serviceInput);
      }

      const messageCheck = InquiroValidation.validateMessage(messageInput.value);
      if (!messageCheck.valid) {
        InquiroValidation.setFieldError(messageInput, messageCheck.message);
        isValid = false;
      } else {
        InquiroValidation.clearFieldError(messageInput);
      }

      if (!isValid) {
        InquiroToast.show('Form Incomplete', 'Please review the highlighted fields before submitting.', 'warning');
        return;
      }

      // Enter loading state & prevent duplicate submission
      submitBtn.disabled = true;
      const originalBtnText = submitBtn.innerHTML;
      submitBtn.innerHTML = `
        <span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
        Registering Inquiry in MySQL...
      `;

      try {
        const csrfToken = await getCSRFToken();

        const payload = {
          name: nameInput.value.trim(),
          email: emailInput.value.trim(),
          phone: phoneInput.value.trim(),
          service: serviceInput.value,
          message: messageInput.value.trim(),
          consent: consentInput ? consentInput.checked : true
        };

        const response = await fetch('/api/inquiries', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken
          },
          body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (response.ok && data.success) {
          InquiroToast.show('Inquiry Stored Successfully', 'Your inquiry has been assigned a tracking ID and recorded.', 'success');

          // Reset form fields
          inquiryForm.reset();
          [nameInput, emailInput, phoneInput, serviceInput, messageInput].forEach((el) => {
            InquiroValidation.resetField(el);
          });

          // Show prominent success notification box with tracking ID
          if (resultBox) {
            const trackingId = data.data.trackingId;
            resultBox.innerHTML = `
              <div class="alert alert-success border-0 shadow-sm p-4 rounded-4 text-start">
                <div class="d-flex align-items-center gap-3 mb-3">
                  <div class="p-2 rounded-circle bg-success text-white d-flex align-items-center justify-content-center" style="width: 44px; height: 44px;">
                    <i class="bi bi-check-lg fs-3"></i>
                  </div>
                  <div>
                    <h5 class="mb-0 fw-bold text-success">Inquiry Successfully Registered</h5>
                    <small class="text-secondary">Transactional confirmation has been logged and dispatched.</small>
                  </div>
                </div>
                <div class="bg-white p-3 rounded-3 border d-flex align-items-center justify-content-between mb-3 shadow-xs">
                  <div>
                    <small class="text-muted d-block fw-semibold text-uppercase" style="font-size: 11px;">Your Unique Tracking Identifier</small>
                    <span class="fs-4 fw-bold text-primary font-monospace">${trackingId}</span>
                  </div>
                  <button type="button" class="btn btn-sm btn-outline-secondary" id="btnCopyTrackingId">
                    <i class="bi bi-clipboard"></i> Copy
                  </button>
                </div>
                <div class="d-flex gap-2 flex-wrap">
                  <a href="/inquiry-status?trackingId=${encodeURIComponent(trackingId)}" class="btn btn-primary-custom btn-sm">
                    <i class="bi bi-geo-alt-fill"></i> View Inquiry Status &amp; Timeline &rarr;
                  </a>
                  <button type="button" class="btn btn-outline-custom btn-sm" onclick="document.getElementById('inquiryResultBox').classList.add('d-none')">
                    Submit Another
                  </button>
                </div>
              </div>
            `;
            resultBox.classList.remove('d-none');

            // Wire copy button
            const copyBtn = document.getElementById('btnCopyTrackingId');
            if (copyBtn) {
              copyBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(trackingId).then(() => {
                  copyBtn.innerHTML = '<i class="bi bi-check2 text-success"></i> Copied!';
                  setTimeout(() => {
                    copyBtn.innerHTML = '<i class="bi bi-clipboard"></i> Copy';
                  }, 2000);
                });
              });
            }

            resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }

        } else {
          const errMsg = data.message || 'An error occurred while submitting your inquiry.';
          InquiroToast.show('Submission Error', errMsg, 'error');

          if (data.errors && Array.isArray(data.errors)) {
            data.errors.forEach((err) => {
              if (err.field === 'name') InquiroValidation.setFieldError(nameInput, err.message);
              if (err.field === 'email') InquiroValidation.setFieldError(emailInput, err.message);
              if (err.field === 'phone') InquiroValidation.setFieldError(phoneInput, err.message);
              if (err.field === 'service') InquiroValidation.setFieldError(serviceInput, err.message);
              if (err.field === 'message') InquiroValidation.setFieldError(messageInput, err.message);
            });
          }
        }

      } catch (networkErr) {
        console.error('Submission request failed:', networkErr);
        InquiroToast.show('Network Error', 'Unable to reach the server. Please verify your connection.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnText;
      }
    });
  }

  // 5. High-Performance Scroll Engine: Reading Progress, Smart Navbar Morphing, Back-to-Top & Section ScrollSpy
  const scrollProgressLine = document.getElementById('scrollProgressLine');
  const navWrapper = document.querySelector('.floating-glass-nav-wrapper');
  const navElement = document.getElementById('mainGlassNavbar');
  const navCollapse = document.getElementById('inquiroNav');
  const btnBackToTop = document.getElementById('btnBackToTop');

  let lastScrollY = window.scrollY || 0;
  let isTicking = false;

  function handleScrollTick() {
    const curY = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;

    // 1. Reading Progress Bar Width (0% - 100%)
    if (scrollProgressLine && docHeight > 0) {
      const pct = Math.min(Math.max((curY / docHeight) * 100, 0), 100);
      scrollProgressLine.style.width = `${pct}%`;
    }

    // 2. Back-to-Top Floating Glass Button (Show after 320px)
    if (btnBackToTop) {
      if (curY > 320) {
        btnBackToTop.classList.add('show');
      } else {
        btnBackToTop.classList.remove('show');
      }
    }

    // 3. Smart Hide Navbar on Scroll Down & Compact Frosted Glass Reveal on Scroll Up
    if (navWrapper && navElement) {
      const delta = curY - lastScrollY;
      const isMobileMenuOpen = navCollapse && navCollapse.classList.contains('show');

      if (curY < 35) {
        // At the very top: full-width natural floating pill dock
        navWrapper.classList.remove('nav-scrolled-hidden');
        navElement.classList.remove('nav-compact');
      } else if (!isMobileMenuOpen) {
        if (delta > 6 && curY > 100) {
          // Scrolling down: smoothly slide and tuck away to give user maximum reading canvas
          navWrapper.classList.add('nav-scrolled-hidden');
        } else if (delta < -6) {
          // Scrolling up: instantly reveal as sleek ultra-frosted compact capsule
          navWrapper.classList.remove('nav-scrolled-hidden');
          navElement.classList.add('nav-compact');
        }
      }
    }

    // 4. Section Scroll-Spy (Highlights current nav item)
    const spySections = document.querySelectorAll('header#home, section#services, section#how-it-works, section#inquiry-form');
    const navLinks = document.querySelectorAll('.floating-glass-nav .nav-link');
    let activeSectionId = '';

    spySections.forEach((sec) => {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= 200 && rect.bottom >= 120) {
        activeSectionId = sec.getAttribute('id');
      }
    });

    if (activeSectionId && navLinks.length) {
      navLinks.forEach((link) => {
        const href = link.getAttribute('href');
        if (href === `#${activeSectionId}` || (activeSectionId === 'home' && href === '#home')) {
          link.classList.add('active');
        } else if (href && href.startsWith('#')) {
          link.classList.remove('active');
        }
      });
    }

    lastScrollY = curY;
    isTicking = false;
  }

  window.addEventListener('scroll', () => {
    if (!isTicking) {
      window.requestAnimationFrame(handleScrollTick);
      isTicking = true;
    }
  }, { passive: true });

  // Initial trigger on load
  handleScrollTick();

  // Back-to-Top Button Smooth Scroll Action
  if (btnBackToTop) {
    btnBackToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // 6. Reveal-on-Scroll Intersection Observer
  const revealTargets = document.querySelectorAll('.reveal-up, .reveal-right, .reveal-on-scroll');
  if ('IntersectionObserver' in window && revealTargets.length > 0) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed', 'is-revealed');
          observer.unobserve(entry.target);
        }
      });
    }, {
      root: null,
      threshold: 0.1,
      rootMargin: '0px 0px -40px 0px'
    });

    revealTargets.forEach((el) => {
      // Don't hide elements if user prefers reduced motion
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.classList.add('revealed', 'is-revealed');
      } else {
        revealObserver.observe(el);
      }
    });
  } else {
    revealTargets.forEach((el) => el.classList.add('revealed', 'is-revealed'));
  }
});
