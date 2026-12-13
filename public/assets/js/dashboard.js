/**
 * INQUIRO Admin CRM Dashboard Controller
 * Real-time statistics, inquiries table, live search, filters, modals, status changes, and deletion
 */

document.addEventListener('DOMContentLoaded', async () => {
  // Check admin session
  await verifySession();

  // State Management
  const state = {
    search: '',
    status: '',
    service: '',
    page: 1,
    limit: 10,
    totalPages: 1,
    totalRecords: 0,
    selectedInquiryId: null,
    inquiries: []
  };

  // DOM Elements
  const kpiTotal = document.getElementById('kpiTotal');
  const kpiPending = document.getElementById('kpiPending');
  const kpiProgress = document.getElementById('kpiProgress');
  const kpiCompleted = document.getElementById('kpiCompleted');

  const searchInput = document.getElementById('dashboardSearch');
  const filterPills = document.querySelectorAll('.filter-pill');
  const tableBody = document.getElementById('inquiriesTableBody');
  const tableLoading = document.getElementById('tableLoading');
  const tableEmpty = document.getElementById('tableEmpty');
  const paginationInfo = document.getElementById('paginationInfo');
  const paginationControls = document.getElementById('paginationControls');
  const btnExportCsv = document.getElementById('btnExportCsv');
  const btnLogout = document.getElementById('btnLogout');
  const btnSidebarToggle = document.getElementById('btnSidebarToggle');
  const sidebar = document.querySelector('.dashboard-sidebar');

  // Modals
  const detailsModalEl = document.getElementById('inquiryDetailsModal');
  const detailsModal = detailsModalEl && window.bootstrap ? new bootstrap.Modal(detailsModalEl) : null;

  const deleteModalEl = document.getElementById('deleteConfirmModal');
  const deleteModal = deleteModalEl && window.bootstrap ? new bootstrap.Modal(deleteModalEl) : null;

  // Sidebar toggle for mobile
  if (btnSidebarToggle && sidebar) {
    btnSidebarToggle.addEventListener('click', () => {
      sidebar.classList.toggle('show');
    });
  }

  // Logout handler
  if (btnLogout) {
    btnLogout.addEventListener('click', async (e) => {
      e.preventDefault();
      try {
        const csrfToken = await getCSRFToken();
        const res = await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { 'X-CSRF-Token': csrfToken }
        });
        if (res.ok) {
          window.location.href = '/login.html';
        }
      } catch (err) {
        console.error('Logout error:', err);
        window.location.href = '/login.html';
      }
    });
  }

  // Session verification
  async function verifySession() {
    try {
      const res = await fetch('/api/admin/session');
      const data = await res.json();
      if (!data.authenticated) {
        window.location.href = '/login.html';
        return;
      }

      // Update admin profile details in UI
      const nameEls = document.querySelectorAll('.admin-display-name');
      const emailEls = document.querySelectorAll('.admin-display-email');
      const avatarEls = document.querySelectorAll('.admin-display-avatar');

      nameEls.forEach((el) => { el.textContent = data.admin.name; });
      emailEls.forEach((el) => { el.textContent = data.admin.email; });
      avatarEls.forEach((el) => {
        el.textContent = (data.admin.name || 'Admin').charAt(0).toUpperCase();
      });
    } catch (e) {
      window.location.href = '/login.html';
    }
  }

  // 1. Fetch Real KPI Stats from Database
  async function loadStats() {
    try {
      const res = await fetch('/api/admin/dashboard/stats');
      const result = await res.json();
      if (result.success) {
        const d = result.data;
        if (kpiTotal) kpiTotal.textContent = d.total;
        if (kpiPending) kpiPending.textContent = d.pending;
        if (kpiProgress) kpiProgress.textContent = d.inProgress;
        if (kpiCompleted) kpiCompleted.textContent = d.completed;

        // Also update sidebar badges
        const badgeTotal = document.getElementById('sidebarBadgeTotal');
        const badgePending = document.getElementById('sidebarBadgePending');
        const badgeProgress = document.getElementById('sidebarBadgeProgress');
        const badgeCompleted = document.getElementById('sidebarBadgeCompleted');

        if (badgeTotal) badgeTotal.textContent = d.total;
        if (badgePending) badgePending.textContent = d.pending;
        if (badgeProgress) badgeProgress.textContent = d.inProgress;
        if (badgeCompleted) badgeCompleted.textContent = d.completed;
      }
    } catch (err) {
      console.error('Failed to load KPI statistics:', err);
    }
  }

  // 2. Fetch Inquiries List with Search, Filter & Pagination
  async function loadInquiries() {
    if (tableLoading) tableLoading.classList.remove('d-none');
    if (tableEmpty) tableEmpty.classList.add('d-none');
    if (tableBody) tableBody.innerHTML = '';

    const queryParams = new URLSearchParams({
      page: state.page,
      limit: state.limit,
      search: state.search,
      status: state.status,
      service: state.service
    });

    try {
      const res = await fetch(`/api/admin/inquiries?${queryParams.toString()}`);
      const result = await res.json();

      if (tableLoading) tableLoading.classList.add('d-none');

      if (result.success) {
        const { inquiries, pagination } = result.data;
        state.inquiries = inquiries;
        state.totalRecords = pagination.total;
        state.totalPages = pagination.totalPages;

        if (inquiries.length === 0) {
          if (tableEmpty) tableEmpty.classList.remove('d-none');
          renderPagination();
          return;
        }

        renderTable(inquiries);
        renderPagination();
      } else {
        InquiroToast.show('Error', result.message || 'Failed to load inquiries.', 'error');
      }
    } catch (err) {
      if (tableLoading) tableLoading.classList.add('d-none');
      console.error('Failed to load inquiries:', err);
      InquiroToast.show('Network Error', 'Failed to retrieve inquiries.', 'error');
    }
  }

  // 3. Render Inquiries Table
  function renderTable(inquiries) {
    if (!tableBody) return;
    tableBody.innerHTML = '';

    inquiries.forEach((item) => {
      const tr = document.createElement('tr');
      tr.id = `inquiry-row-${item.id}`;

      // Status badge styling
      let badgeClass = 'badge-pending';
      if (item.status === 'In Progress') badgeClass = 'badge-in-progress';
      if (item.status === 'Completed') badgeClass = 'badge-completed';

      // Format date
      const dateFormatted = new Date(item.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });

      // Escape helper
      const escape = (text) => {
        const div = document.createElement('div');
        div.textContent = text || '';
        return div.innerHTML;
      };

      tr.innerHTML = `
        <td class="fw-semibold text-secondary">#${item.id}</td>
        <td>
          <div class="customer-cell">
            <span class="customer-name">${escape(item.name)}</span>
            <span class="customer-tracking">${escape(item.tracking_id)}</span>
          </div>
        </td>
        <td>
          <a href="mailto:${escape(item.email)}" class="text-secondary text-decoration-none">
            ${escape(item.email)}
          </a>
        </td>
        <td class="text-secondary">${escape(item.phone)}</td>
        <td>
          <span class="badge bg-light text-dark border">${escape(item.service)}</span>
        </td>
        <td>
          <div class="message-preview" title="${escape(item.message)}">
            ${escape(item.message)}
          </div>
        </td>
        <td class="text-secondary whitespace-nowrap">${dateFormatted}</td>
        <td>
          <div class="dropdown">
            <span class="status-badge ${badgeClass} dropdown-toggle" role="button" data-bs-toggle="dropdown" aria-expanded="false" style="cursor: pointer;">
              ${item.status}
            </span>
            <ul class="dropdown-menu dropdown-menu-end shadow-sm border py-1">
              <li><h6 class="dropdown-header text-uppercase" style="font-size: 10px;">Change Status</h6></li>
              <li><button class="dropdown-item btn-quick-status" data-id="${item.id}" data-status="Pending"><span class="status-badge badge-pending me-2"></span>Pending</button></li>
              <li><button class="dropdown-item btn-quick-status" data-id="${item.id}" data-status="In Progress"><span class="status-badge badge-in-progress me-2"></span>In Progress</button></li>
              <li><button class="dropdown-item btn-quick-status" data-id="${item.id}" data-status="Completed"><span class="status-badge badge-completed me-2"></span>Completed</button></li>
            </ul>
          </div>
        </td>
        <td>
          <div class="action-btn-group">
            <button type="button" class="action-btn btn-view-details" data-id="${item.id}" title="View Details">
              <i class="bi bi-eye"></i> View
            </button>
            <button type="button" class="action-btn delete-btn btn-delete-inquiry" data-id="${item.id}" data-name="${escape(item.name)}" data-tracking="${item.tracking_id}" title="Delete Inquiry">
              <i class="bi bi-trash3 text-danger"></i>
            </button>
          </div>
        </td>
      `;

      tableBody.appendChild(tr);
    });

    // Attach row button events
    document.querySelectorAll('.btn-view-details').forEach((btn) => {
      btn.addEventListener('click', () => openDetailsModal(btn.dataset.id));
    });

    document.querySelectorAll('.btn-delete-inquiry').forEach((btn) => {
      btn.addEventListener('click', () => openDeleteModal(btn.dataset.id, btn.dataset.name, btn.dataset.tracking));
    });

    document.querySelectorAll('.btn-quick-status').forEach((btn) => {
      btn.addEventListener('click', () => updateStatus(btn.dataset.id, btn.dataset.status));
    });
  }

  // 4. Render Pagination Controls
  function renderPagination() {
    if (!paginationInfo || !paginationControls) return;

    const start = state.totalRecords === 0 ? 0 : (state.page - 1) * state.limit + 1;
    const end = Math.min(state.page * state.limit, state.totalRecords);
    paginationInfo.textContent = `Showing ${start} to ${end} of ${state.totalRecords} inquiries`;

    paginationControls.innerHTML = '';

    if (state.totalPages <= 1) return;

    // Previous Button
    const prevBtn = document.createElement('button');
    prevBtn.className = 'page-btn';
    prevBtn.innerHTML = '&laquo; Prev';
    prevBtn.disabled = state.page === 1;
    prevBtn.addEventListener('click', () => {
      if (state.page > 1) {
        state.page--;
        loadInquiries();
      }
    });
    paginationControls.appendChild(prevBtn);

    // Page number buttons
    for (let p = 1; p <= state.totalPages; p++) {
      if (p === 1 || p === state.totalPages || (p >= state.page - 1 && p <= state.page + 1)) {
        const pageBtn = document.createElement('button');
        pageBtn.className = `page-btn ${p === state.page ? 'active' : ''}`;
        pageBtn.textContent = p;
        pageBtn.addEventListener('click', () => {
          state.page = p;
          loadInquiries();
        });
        paginationControls.appendChild(pageBtn);
      } else if (p === state.page - 2 || p === state.page + 2) {
        const ellipsis = document.createElement('span');
        ellipsis.className = 'px-2 text-muted';
        ellipsis.textContent = '...';
        paginationControls.appendChild(ellipsis);
      }
    }

    // Next Button
    const nextBtn = document.createElement('button');
    nextBtn.className = 'page-btn';
    nextBtn.innerHTML = 'Next &raquo;';
    nextBtn.disabled = state.page === state.totalPages;
    nextBtn.addEventListener('click', () => {
      if (state.page < state.totalPages) {
        state.page++;
        loadInquiries();
      }
    });
    paginationControls.appendChild(nextBtn);
  }

  // 5. Update Status
  async function updateStatus(inquiryId, newStatus) {
    try {
      const csrfToken = await getCSRFToken();
      const res = await fetch(`/api/admin/inquiries/${inquiryId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken
        },
        body: JSON.stringify({ status: newStatus })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        InquiroToast.show('Status Updated', `Inquiry #${inquiryId} is now ${newStatus}. Notifications dispatched.`, 'success');
        loadStats();
        loadInquiries();
      } else {
        InquiroToast.show('Update Failed', data.message || 'Could not update status.', 'error');
      }
    } catch (err) {
      console.error('Error updating status:', err);
      InquiroToast.show('Network Error', 'Failed to communicate with server.', 'error');
    }
  }

  // 6. View Details Modal
  async function openDetailsModal(inquiryId) {
    state.selectedInquiryId = inquiryId;
    try {
      const res = await fetch(`/api/admin/inquiries/${inquiryId}`);
      const data = await res.json();

      if (res.ok && data.success) {
        const item = data.data.inquiry;
        const history = data.data.history || [];
        const logs = data.data.logs || [];

        document.getElementById('modalInquiryId').textContent = `#${item.id}`;
        document.getElementById('modalTrackingId').textContent = item.tracking_id;
        document.getElementById('modalCustomerName').textContent = item.name;
        document.getElementById('modalCustomerEmail').textContent = item.email;
        document.getElementById('modalCustomerEmail').href = `mailto:${item.email}`;
        document.getElementById('modalCustomerPhone').textContent = item.phone;
        document.getElementById('modalCustomerPhone').href = `tel:${item.phone}`;
        document.getElementById('modalService').textContent = item.service;
        document.getElementById('modalSubmissionDate').textContent = new Date(item.created_at).toLocaleString();
        document.getElementById('modalMessage').textContent = item.message;

        const statusSelect = document.getElementById('modalStatusSelect');
        if (statusSelect) {
          statusSelect.value = item.status;
        }

        // Render status history timeline
        const historyContainer = document.getElementById('modalStatusHistory');
        if (historyContainer) {
          if (history.length === 0) {
            historyContainer.innerHTML = '<p class="text-muted small">No history recorded.</p>';
          } else {
            historyContainer.innerHTML = history.map((h) => `
              <div class="timeline-item">
                <div class="timeline-dot ${h.new_status === 'Completed' ? 'completed' : (h.new_status === 'In Progress' ? 'in-progress' : 'pending')}"></div>
                <div class="timeline-title">${h.new_status}</div>
                <div class="timeline-time">${new Date(h.created_at).toLocaleString()} &bull; Updated by ${h.updated_by}</div>
                <div class="timeline-desc">Previous status: ${h.previous_status}</div>
              </div>
            `).join('');
          }
        }

        if (detailsModal) detailsModal.show();
      }
    } catch (err) {
      console.error('Failed to load inquiry details:', err);
      InquiroToast.show('Error', 'Unable to retrieve details for this inquiry.', 'error');
    }
  }

  // Modal Status Update Button
  const btnSaveModalStatus = document.getElementById('btnSaveModalStatus');
  if (btnSaveModalStatus) {
    btnSaveModalStatus.addEventListener('click', async () => {
      const statusSelect = document.getElementById('modalStatusSelect');
      if (statusSelect && state.selectedInquiryId) {
        await updateStatus(state.selectedInquiryId, statusSelect.value);
        if (detailsModal) detailsModal.hide();
      }
    });
  }

  // 7. Delete Modal
  function openDeleteModal(inquiryId, name, tracking) {
    state.selectedInquiryId = inquiryId;
    document.getElementById('deleteInquiryIdDisplay').textContent = `#${inquiryId} (${tracking})`;
    document.getElementById('deleteCustomerNameDisplay').textContent = name;
    if (deleteModal) deleteModal.show();
  }

  const btnConfirmDelete = document.getElementById('btnConfirmDelete');
  if (btnConfirmDelete) {
    btnConfirmDelete.addEventListener('click', async () => {
      if (!state.selectedInquiryId) return;

      btnConfirmDelete.disabled = true;
      btnConfirmDelete.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Deleting...';

      try {
        const csrfToken = await getCSRFToken();
        const res = await fetch(`/api/admin/inquiries/${state.selectedInquiryId}`, {
          method: 'DELETE',
          headers: { 'X-CSRF-Token': csrfToken }
        });

        const data = await res.json();
        if (res.ok && data.success) {
          InquiroToast.show('Inquiry Deleted', data.message, 'success');
          if (deleteModal) deleteModal.hide();
          loadStats();
          loadInquiries();
        } else {
          InquiroToast.show('Delete Failed', data.message || 'Could not delete record.', 'error');
        }
      } catch (err) {
        console.error('Delete error:', err);
        InquiroToast.show('Network Error', 'Failed to communicate with server.', 'error');
      } finally {
        btnConfirmDelete.disabled = false;
        btnConfirmDelete.innerHTML = 'Delete Permanently';
      }
    });
  }

  // 8. Search Input with debounce
  let searchTimeout = null;
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        state.search = searchInput.value.trim();
        state.page = 1;
        loadInquiries();
      }, 350);
    });
  }

  // 9. Filter Pills
  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      filterPills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      state.status = pill.dataset.status || '';
      state.page = 1;
      loadInquiries();
    });
  });

  // 10. CSV Export
  if (btnExportCsv) {
    btnExportCsv.addEventListener('click', () => {
      window.location.href = '/api/admin/inquiries/export/csv';
    });
  }

  // Initial Load
  loadStats();
  loadInquiries();
});
