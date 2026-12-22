/* ============================================================
   api.js â€” ASA Lost and Found Tracker
============================================================ */

const API_BASE = window.ASA_API_BASE || `${window.location.origin}/api`;
const ASA_TIME_ZONE = 'Asia/Manila';

function reloadCurrentPageFromLogo(event) {
  const logoLink = event.target instanceof Element ? event.target.closest('a.logo-link') : null;
  if (!logoLink || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.location.reload();
}

document.addEventListener('click', reloadCurrentPageFromLogo);

window.asaLocalDateInputValue = (date = new Date()) => {
  const dateParts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: ASA_TIME_ZONE
  }).formatToParts(date);
  const parts = Object.fromEntries(dateParts.map(part => [part.type, part.value]));
  const { year, month, day } = parts;
  return `${year}-${month}-${day}`;
};

// Claim pickup appointments use campus local time.
window.asaPickupScheduleFields = (prefix) => `
  <label class="form-label" for="${prefix}Date" style="margin-top:12px">Pickup date</label>
  <input class="form-input" type="date" id="${prefix}Date">
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px">
    <div><label class="form-label" for="${prefix}Start" style="margin-top:12px">Start time</label>
      <input class="form-input" type="time" id="${prefix}Start"></div>
    <div><label class="form-label" for="${prefix}End" style="margin-top:12px">End time (optional)</label>
      <input class="form-input" type="time" id="${prefix}End"></div>
  </div>
  <small style="display:block;margin-top:6px;color:#64748b">Philippine time</small>`;

window.asaResetPickupSchedule = (prefix) => {
  const date = document.getElementById(prefix + 'Date');
  date.min = window.asaLocalDateInputValue();
  date.value = '';
  document.getElementById(prefix + 'Start').value = '';
  document.getElementById(prefix + 'End').value = '';
};

window.asaReadPickupSchedule = (prefix) => {
  const date = document.getElementById(prefix + 'Date').value;
  const start = document.getElementById(prefix + 'Start').value;
  const end = document.getElementById(prefix + 'End').value;
  if (!date || !start) throw new Error('Choose a pickup date and start time.');
  if (date < window.asaLocalDateInputValue()) throw new Error('Choose today or a future pickup date.');
  if (end && end <= start) throw new Error('End time must be after start time.');
  const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' }).format(new Date(date + 'T00:00:00+08:00'));
  const formatTime = time => {
    const [hours, minutes] = time.split(':').map(Number);
    return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
  };
  const schedule = `${dateLabel}, ${formatTime(start)}${end ? ' - ' + formatTime(end) : ''} (Philippine time)`;
  return { pickupSchedule: schedule, pickupDate: date, pickupStartTime: start, pickupEndTime: end || null };
};
window.asaFormatDateTime = (value, options = {}) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit',
    ...options, timeZone: ASA_TIME_ZONE
  }).format(date);
};

window.asaFormatDate = (value, options = {}) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'numeric', day: 'numeric',
    ...options, timeZone: ASA_TIME_ZONE
  }).format(date);
};

const Auth = {
  save(token, role, userName) {
    localStorage.setItem('asa_token', token);
    localStorage.setItem('asa_role', role);
    localStorage.setItem('asa_user', userName || 'Student');
    // compatibility with your older auth.js
    localStorage.setItem('token', token);
    localStorage.setItem('role', role);
    localStorage.setItem('userName', userName || 'Student');
  },
  saveAdmin(token, managedBy) {
    localStorage.setItem('asa_token', token);
    localStorage.setItem('asa_role', 'Admin');
    localStorage.setItem('asa_user', managedBy || 'Admin');
    localStorage.setItem('token', token);
    localStorage.setItem('role', 'Admin');
    localStorage.setItem('userName', managedBy || 'Admin');
  },
  getToken() { return localStorage.getItem('token') || localStorage.getItem('asa_token'); },
  getRole() { return localStorage.getItem('role') || localStorage.getItem('asa_role'); },
  getUser() { return localStorage.getItem('userName') || localStorage.getItem('asa_user') || 'Student'; },
  isLoggedIn() { return !!this.getToken(); },
  logout(skipConfirm = false) {
    if (!skipConfirm) {
      showLogoutConfirmation();
      return;
    }
    const token = this.getToken();
    if (token) fetch(API_BASE + '/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, keepalive: true }).catch(() => {});
    window.RealtimeAPI?.disconnect?.();
    ['asa_token','asa_role','asa_user','token','role','userName'].forEach(k => localStorage.removeItem(k));
    window.location.href = '/login/login.html';
  }
};

const ASA_INACTIVITY_LIMIT_MS = 15 * 60 * 1000;
let asaInactivityTimer = null;
let asaBackGuardReady = false;

function ensureLogoutConfirmation() {
  if (!document.getElementById('logoutConfirmStyles')) {
    const style = document.createElement('style');
    style.id = 'logoutConfirmStyles';
    style.textContent = `
      .logout-confirm-overlay {
        position: fixed;
        inset: 0;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: rgba(15, 23, 42, 0.48);
        backdrop-filter: blur(4px);
        z-index: 6000;
      }
      .logout-confirm-overlay.active { display: flex; }
      .logout-confirm-dialog {
        width: min(100%, 420px);
        background: #fff;
        border: 1px solid #e5e7eb;
        border-radius: 16px;
        box-shadow: 0 24px 70px rgba(15, 23, 42, 0.22);
        padding: 26px;
        font-family: 'Poppins', Arial, sans-serif;
        color: #111827;
      }
      .logout-confirm-icon {
        width: 46px;
        height: 46px;
        border-radius: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #fef2f2;
        color: #dc2626;
        margin-bottom: 16px;
        font-size: 20px;
      }
      .logout-confirm-dialog h2 {
        font-size: 21px;
        font-weight: 800;
        margin: 0 0 8px;
      }
      .logout-confirm-dialog p {
        font-size: 14px;
        line-height: 1.65;
        color: #6b7280;
        margin: 0;
      }
      .logout-confirm-actions {
        display: flex;
        gap: 12px;
        justify-content: flex-end;
        margin-top: 24px;
      }
      .logout-confirm-actions button {
        border: 0;
        border-radius: 10px;
        padding: 11px 18px;
        font-family: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .logout-confirm-cancel {
        background: #f3f4f6;
        color: #374151;
      }
      .logout-confirm-proceed {
        background: #dc2626;
        color: #fff;
      }
      @media (max-width: 480px) {
        .logout-confirm-dialog { padding: 22px; }
        .logout-confirm-actions { flex-direction: column-reverse; }
        .logout-confirm-actions button { width: 100%; }
      }
    `;
    document.head.appendChild(style);
  }

  let overlay = document.getElementById('logoutConfirmOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'logoutConfirmOverlay';
    overlay.className = 'logout-confirm-overlay';
    overlay.innerHTML = `
      <div class="logout-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="logoutConfirmTitle">
        <div class="logout-confirm-icon"><i class="fa-solid fa-right-from-bracket"></i></div>
        <h2 id="logoutConfirmTitle">Sign out of ASA?</h2>
        <p>Your current session will end and you will need to sign in again to manage reports, claims, and notifications.</p>
        <div class="logout-confirm-actions">
          <button type="button" class="logout-confirm-cancel" id="logoutConfirmCancel">Stay signed in</button>
          <button type="button" class="logout-confirm-proceed" id="logoutConfirmProceed">Yes, sign out</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', event => {
      if (event.target === overlay) hideLogoutConfirmation();
    });
    overlay.querySelector('#logoutConfirmCancel')?.addEventListener('click', hideLogoutConfirmation);
    overlay.querySelector('#logoutConfirmProceed')?.addEventListener('click', () => Auth.logout(true));
  }
  return overlay;
}

function forceSessionLogout(reason = '') {
  if (reason && typeof showToast === 'function') {
    showToast('info', 'Session Ended', reason);
  }
  Auth.logout(true);
}

function resetInactivityTimer() {
  if (!Auth.isLoggedIn()) return;
  clearTimeout(asaInactivityTimer);
  asaInactivityTimer = setTimeout(() => {
    forceSessionLogout('You were logged out after 15 minutes of inactivity.');
  }, ASA_INACTIVITY_LIMIT_MS);
}

function ensureBackNavigationWarning() {
  if (document.getElementById('backSessionGuardStyles')) return;
  const style = document.createElement('style');
  style.id = 'backSessionGuardStyles';
  style.textContent = `
    .back-session-overlay{position:fixed;inset:0;z-index:6500;display:none;align-items:center;justify-content:center;padding:24px;background:rgba(15,23,42,.5);backdrop-filter:blur(4px)}
    .back-session-overlay.active{display:flex}
    .back-session-dialog{width:min(100%,440px);background:#fff;border:1px solid #e5e7eb;border-radius:16px;box-shadow:0 24px 70px rgba(15,23,42,.22);padding:26px;font-family:Poppins,Arial,sans-serif;color:#111827}
    .back-session-icon{width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:#FFF8D1;color:#5C5000;margin-bottom:16px;font-size:20px}
    .back-session-dialog h2{font-size:21px;font-weight:800;margin:0 0 8px}
    .back-session-dialog p{font-size:14px;line-height:1.65;color:#6b7280;margin:0}
    .back-session-actions{display:flex;gap:12px;justify-content:flex-end;margin-top:24px}
    .back-session-actions button{border:0;border-radius:10px;padding:11px 18px;font-family:inherit;font-weight:800;cursor:pointer}
    .back-session-stay{background:#f3f4f6;color:#374151}
    .back-session-leave{background:#dc2626;color:#fff}
    @media (max-width:480px){.back-session-dialog{padding:22px}.back-session-actions{flex-direction:column-reverse}.back-session-actions button{width:100%}}
  `;
  document.head.appendChild(style);
}

function showBackNavigationWarning() {
  ensureBackNavigationWarning();
  let overlay = document.getElementById('backSessionGuardOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'backSessionGuardOverlay';
    overlay.className = 'back-session-overlay';
    overlay.innerHTML = `
      <div class="back-session-dialog" role="dialog" aria-modal="true" aria-labelledby="backSessionGuardTitle">
        <div class="back-session-icon"><i class="fa-solid fa-triangle-exclamation"></i></div>
        <h2 id="backSessionGuardTitle">Leave your logged-in session?</h2>
        <p>Going back may return you to the login page and end your current ASA session. Are you sure you want to log out and leave this page?</p>
        <div class="back-session-actions">
          <button type="button" class="back-session-stay" id="backSessionStay">Stay here</button>
          <button type="button" class="back-session-leave" id="backSessionLeave">Yes, log me out</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.querySelector('#backSessionStay')?.addEventListener('click', () => {
      overlay.classList.remove('active');
      history.pushState({ asaSessionGuard: true }, '', window.location.href);
    });
    overlay.querySelector('#backSessionLeave')?.addEventListener('click', () => Auth.logout(true));
    overlay.addEventListener('click', event => {
      if (event.target === overlay) overlay.querySelector('#backSessionStay')?.click();
    });
  }
  overlay.classList.add('active');
  overlay.querySelector('#backSessionStay')?.focus();
}

function setupBackNavigationGuard() {
  if (asaBackGuardReady || !Auth.isLoggedIn()) return;
  if (/\/login\//.test(window.location.pathname) || window.location.pathname === '/login') return;
  asaBackGuardReady = true;
  history.replaceState({ asaPage: true }, '', window.location.href);
  history.pushState({ asaSessionGuard: true }, '', window.location.href);
  window.addEventListener('popstate', () => {
    if (!Auth.isLoggedIn()) return;
    showBackNavigationWarning();
  });
}

function startSessionSafety() {
  if (!Auth.isLoggedIn()) return;
  ['click','keydown','mousemove','scroll','touchstart','visibilitychange'].forEach(eventName => {
    window.addEventListener(eventName, resetInactivityTimer, { passive: true });
  });
  resetInactivityTimer();
  setupBackNavigationGuard();
}

function showLogoutConfirmation() {
  const overlay = ensureLogoutConfirmation();
  overlay.classList.add('active');
  overlay.querySelector('#logoutConfirmCancel')?.focus();
}

function hideLogoutConfirmation() {
  document.getElementById('logoutConfirmOverlay')?.classList.remove('active');
}

document.addEventListener('click', event => {
  const logoutTarget = event.target.closest?.('.logout-item, .sidebar-logout-btn, .logout');
  if (!logoutTarget) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  showLogoutConfirmation();
}, true);

async function apiFetch(endpoint, options = {}) {
  const token = Auth.getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const restrictedItemRequest = /^\/items\/(list|details\/)/.test(endpoint);
    if (restrictedItemRequest && response.status === 401) {
      window.dispatchEvent(new CustomEvent('asa-session-required'));
    }
    const fallback = response.status === 401 ? 'Please log in again to continue.'
      : response.status === 403 ? 'You do not have permission to do this.' : 'Something went wrong.';
    const error = new Error(data.error || data.message || fallback);
    error.code = data.code || null;
    error.status = response.status;
    throw error;
  }
  return data;
}

// Keep navigation explicit when a signed-in item session expires.
window.addEventListener('asa-session-required', () => {
  if (document.getElementById('asaSessionNotice')) return;
  const notice = document.createElement('div');
  notice.id = 'asaSessionNotice';
  notice.setAttribute('role', 'alert');
  notice.style.cssText = 'position:fixed;bottom:16px;left:16px;right:16px;max-width:440px;margin:auto;z-index:20000;background:#fff;border:2px solid #1a5c2a;border-radius:14px;padding:14px;color:#172033;box-shadow:0 8px 24px #0003;font:600 14px Poppins,Arial,sans-serif';
  notice.append('Your session has expired. ');
  const login = document.createElement('a');
  login.href = '/login/login.html';
  login.textContent = 'Log in again';
  login.style.color = '#1a5c2a';
  notice.append(login);
  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.textContent = 'Dismiss';
  dismiss.style.cssText = 'margin-left:12px;background:none;border:0;color:#475569;cursor:pointer';
  dismiss.onclick = () => notice.remove();
  notice.append(dismiss);
  document.body.append(notice);
});

const AuthAPI = {
  async register(name, email, password, role, responsibilityAgreement = false) {
    return apiFetch('/register', { method: 'POST', body: JSON.stringify({ name, email, password, role, responsibilityAgreement }) });
  },
  async verifyOtp(email, otpCode) {
    return apiFetch('/verify-otp', { method: 'POST', body: JSON.stringify({ email, otpCode }) });
  },
  async resendOtp(email) {
    return apiFetch('/resend-otp', { method: 'POST', body: JSON.stringify({ email }) });
  },
  async login(identifier, password) {
    const data = await apiFetch('/login', { method: 'POST', body: JSON.stringify({ identifier, password }) });
    if (data?.token) Auth.save(data.token, data.role, data.userName);
    return data;
  },
  async adminLogin(managedBy, password) {
    const data = await apiFetch('/admin/login', { method: 'POST', body: JSON.stringify({ managedBy, password }) });
    if (data?.token) Auth.saveAdmin(data.token, data.managedBy);
    return data;
  },
  async forgotPassword(email) {
    return apiFetch('/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
  },
  async resetPassword(token, newPassword) {
    return apiFetch('/reset-password', { method: 'POST', body: JSON.stringify({ token, password: newPassword }) });
  }
};

const reportRequestsInFlight = new Set();

function createReportRequestKey() {
  return window.crypto?.randomUUID?.() || 'asa-' + Date.now() + '-' + Math.random().toString(36).slice(2);
}

function getReportFingerprint(itemData) {
  return JSON.stringify([
    itemData.itemType, itemData.title, itemData.description, itemData.dateOccured,
    itemData.categoryID, itemData.locationID || null, itemData.locationDetail,
    itemData.finderName || '', itemData.finderContact || ''
  ]);
}

const ItemsAPI = {
  async browse() {
    const all = [];
    for (let offset = 0; offset < 10000; offset += 200) {
      const page = await apiFetch('/items/list?limit=200&offset=' + offset);
      if (!Array.isArray(page)) throw new Error('Invalid item response.');
      all.push(...page);
      if (page.length < 200) break;
    }
    return all;
  },
  async archive() { return apiFetch('/items/archive'); },
  async stats() { return apiFetch('/items/stats'); },
  async getMyPosts() { return apiFetch('/items/my'); },
  async updateMyPost(itemID, itemData) {
    return apiFetch(`/items/my/${itemID}`, { method: 'PUT', body: JSON.stringify(itemData) });
  },
  async deleteMyPost(itemID) {
    return apiFetch(`/items/my/${itemID}`, { method: 'DELETE' });
  },
  async getDetails(itemID) { return apiFetch(`/items/details/${itemID}`); },
  async report(itemData) {
    const storageKey = 'asa-report-request-' + itemData.itemType;
    const fingerprint = getReportFingerprint(itemData);
    let savedRequest = null;
    try { savedRequest = JSON.parse(sessionStorage.getItem(storageKey) || 'null'); } catch (_) {}
    const requestKey = savedRequest?.fingerprint === fingerprint
      ? savedRequest.requestKey
      : createReportRequestKey();

    if (reportRequestsInFlight.has(requestKey)) {
      const error = new Error('This report is already being submitted. Please wait; it will only be sent once.');
      error.code = 'REPORT_SUBMISSION_IN_PROGRESS';
      throw error;
    }

    try { sessionStorage.setItem(storageKey, JSON.stringify({ fingerprint, requestKey })); } catch (_) {}
    reportRequestsInFlight.add(requestKey);
    try {
      const result = await apiFetch('/items/post', {
        method: 'POST',
        body: JSON.stringify({ ...itemData, requestKey })
      });
      try { sessionStorage.removeItem(storageKey); } catch (_) {}
      return result;
    } finally {
      reportRequestsInFlight.delete(requestKey);
    }
  }
};

const ReportSubmissionGuard = {
  begin(submitter, selector) {
    if (submitter.pending) {
      showToast('info', 'Already submitting', 'This report is already being submitted. Please wait; it will only be sent once.');
      return null;
    }
    submitter.pending = true;
    const button = document.querySelector(selector);
    const originalText = button?.textContent;
    if (button) {
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'Submitting...';
    }
    return () => {
      submitter.pending = false;
      if (button) {
        button.removeAttribute('aria-busy');
        button.textContent = originalText || 'Submit Report';
      }
    };
  }
};

const ClaimsAPI = {
  async submit(itemID, proof, file) {
    let attachmentData;
    if (file) {
      if (file.size > 4 * 1024 * 1024) throw new Error("Attachment must be at most 4 MB.");
      if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type)) throw new Error("Choose a JPEG, PNG, WebP or PDF attachment.");
      attachmentData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Could not read the attachment."));
        reader.readAsDataURL(file);
      });
    }
    return apiFetch('/claims', { method: 'POST', body: JSON.stringify({ itemID, proof, attachmentData }) });
  },
  async getMyClaims() { return apiFetch('/claims/my'); },
  async confirmPickup(claimID) {
    return apiFetch(`/claims/${encodeURIComponent(claimID)}/retrieved`, { method: 'PUT' });
  }
};

const AppealsAPI = {
  async submit(itemID, reason) {
    return apiFetch('/appeals', { method: 'POST', body: JSON.stringify({ itemID, reason }) });
  }
};

const UserAPI = {
  async getMe() {
    return apiFetch('/users/me');
  },
  async updateProfile(userNameOrProfile, profilePhotoData) {
    const payload = typeof userNameOrProfile === 'object'
      ? userNameOrProfile
      : { userName: userNameOrProfile };
    if (profilePhotoData !== undefined) payload.profilePhotoData = profilePhotoData;
    return apiFetch('/users/profile', { method: 'PUT', body: JSON.stringify(payload) });
  },
  async changePassword(currentPassword, newPassword) {
    return apiFetch('/users/change-password', { method: 'PUT', body: JSON.stringify({ currentPassword, newPassword }) });
  }
};

const MetaAPI = {
  async getCategories() { return apiFetch('/categories'); },
  async getLocations() { return apiFetch('/locations'); },
  async getPickupLocations() { return apiFetch('/pickup-locations'); }
};

const NotifAPI = {
  async getAll() { return apiFetch('/notifications'); },
  async markRead(notifID) { return apiFetch(`/notifications/${notifID}/read`, { method: 'PUT' }); },
  async markAllRead() { return apiFetch('/notifications/read-all', { method: 'PUT' }); }
};

const AdminAPI = {
  async getAllItems() { return apiFetch('/admin/items'); },
  async approveItem(itemID) { return apiFetch(`/admin/items/${itemID}/approve`, { method: 'PUT' }); },
  async rejectItem(itemID) { return apiFetch(`/admin/items/${itemID}/reject`, { method: 'PUT' }); },
  async getAllClaims() { return apiFetch('/admin/claims'); },
  async approveClaim(claimID) { return apiFetch(`/admin/claims/${claimID}/approve`, { method: 'PUT' }); },
  async rejectClaim(claimID) { return apiFetch(`/admin/claims/${claimID}/reject`, { method: 'PUT' }); },
  async getAllUsers() { return apiFetch('/admin/users'); },
  async updateUserStatus(userID, status) {
    return apiFetch(`/admin/users/${userID}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
  }
};

function requireAuth(redirectTo = '/login/login.html', requiredRole = null) {
  if (!Auth.isLoggedIn()) {
    window.location.href = redirectTo;
    return false;
  }
  if (requiredRole && Auth.getRole() !== requiredRole) {
    window.location.href = redirectTo;
    return false;
  }
  return true;
}


function asaRealtimeDebounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}


function ensureImagePreviewModal() {
  if (!document.getElementById('asaImagePreviewStyles')) {
    const style = document.createElement('style');
    style.id = 'asaImagePreviewStyles';
    style.textContent = `
      [data-preview-src],
      .card-img-wrap img,
      .building-thumb,
      .modal-image-sec img,
      .modal-building-photo img,
      .pickup-preview-photo img,
      .profile-avatar img,
      .main-avatar img,
      .building-photo-wrap img,
      .img-preview-wrap img {
        cursor: zoom-in;
      }
      .asa-image-preview-overlay {
        position: fixed;
        inset: 0;
        z-index: 9000;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 28px;
        background: rgba(3, 7, 18, 0.9);
      }
      .asa-image-preview-overlay.active { display: flex; }
      .asa-image-preview-frame {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .asa-image-preview-frame img {
        max-width: min(96vw, 1280px);
        max-height: 88vh;
        width: auto;
        height: auto;
        object-fit: contain;
        border-radius: 12px;
        background: #fff;
        box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
      }
      .asa-image-preview-close {
        position: fixed;
        top: 18px;
        right: 18px;
        width: 44px;
        height: 44px;
        border: 1px solid rgba(255,255,255,0.32);
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.74);
        color: #fff;
        font-size: 24px;
        cursor: pointer;
      }
      @media (max-width: 640px) {
        .asa-image-preview-overlay { padding: 14px; }
        .asa-image-preview-frame img {
          max-width: 96vw;
          max-height: 82vh;
          border-radius: 8px;
        }
      }
    `;
    document.head.appendChild(style);
  }

  let overlay = document.getElementById('asaImagePreviewOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'asaImagePreviewOverlay';
    overlay.className = 'asa-image-preview-overlay';
    overlay.innerHTML = `
      <button type="button" class="asa-image-preview-close" aria-label="Close image preview">&times;</button>
      <div class="asa-image-preview-frame" role="dialog" aria-modal="true" aria-label="Image preview">
        <img id="asaImagePreviewImg" alt="">
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', event => {
      if (event.target === overlay || event.target.closest('.asa-image-preview-close')) {
        closeImagePreview();
      }
    });
  }
  return overlay;
}

function openImagePreview(src, alt = 'Photo') {
  if (!src || !String(src).trim()) return;
  const overlay = ensureImagePreviewModal();
  const img = overlay.querySelector('#asaImagePreviewImg');
  img.src = src;
  img.alt = alt || 'Photo';
  overlay.classList.add('active');
  document.body.dataset.imagePreviewWasOverflow = document.body.style.overflow || '';
  document.body.style.overflow = 'hidden';
}

function closeImagePreview() {
  const overlay = document.getElementById('asaImagePreviewOverlay');
  if (!overlay) return;
  overlay.classList.remove('active');
  overlay.querySelector('#asaImagePreviewImg')?.removeAttribute('src');
  document.body.style.overflow = document.body.dataset.imagePreviewWasOverflow || '';
  delete document.body.dataset.imagePreviewWasOverflow;
}

const ASA_PREVIEW_IMAGE_SELECTOR = [
  '[data-preview-src]',
  '.card-img-wrap img',
  '.building-thumb',
  '.modal-image-sec img',
  '.modal-building-photo img',
  '.pickup-preview-photo img',
  '.profile-avatar img',
  '.main-avatar img',
  '.building-photo-wrap img',
  '.img-preview-wrap img'
].join(',');

document.addEventListener('click', event => {
  const target = event.target.closest?.(ASA_PREVIEW_IMAGE_SELECTOR);
  if (!target) return;
  const src = target.dataset.previewSrc || target.currentSrc || target.src;
  if (!src || src.includes('/ASA_logo/')) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  openImagePreview(src, target.dataset.previewAlt || target.alt || 'Photo');
}, true);

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeImagePreview();
});
const RealtimeAPI = (() => {
  let source = null;
  let reconnectTimer = null;

  function publish(event) {
    window.dispatchEvent(new CustomEvent('asa:realtime', { detail: event }));
    if (event?.type) {
      window.dispatchEvent(new CustomEvent(`asa:realtime:${event.type}`, { detail: event.payload || {} }));
    }
  }

  async function connect() {
    const token = Auth.getToken();
    if (!token || !window.fetch || !window.AbortController) return;
    disconnect();
    const controller = new AbortController();
    source = controller;
    try {
      const response = await fetch(API_BASE + '/events', { headers: { Authorization: 'Bearer ' + token }, signal: controller.signal });
      if (response.status === 401 || response.status === 403) return;
      if (!response.ok || !response.body) throw new Error('Stream unavailable');
      const reader = response.body.getReader(), decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        buffer = buffer.replaceAll(String.fromCharCode(13), '');
        const separator = String.fromCharCode(10, 10);
        let end;
        while ((end = buffer.indexOf(separator)) >= 0) {
          const frame = buffer.slice(0, end); buffer = buffer.slice(end + 2);
          const data = frame.split(String.fromCharCode(10)).filter(line => line.startsWith('data: ')).map(line => line.slice(6)).join(String.fromCharCode(10));
          if (data) { try { publish(JSON.parse(data)); } catch {} }
        }
        if (buffer.length > 1000000) throw new Error('Invalid stream');
      }
    } catch {} finally {
      if (!controller.signal.aborted && source === controller) {
        source = null; reconnectTimer = setTimeout(connect, 5000);
      }
    }
  }
  function disconnect() {
    clearTimeout(reconnectTimer);
    source?.abort(); source = null;
  }

  return { connect, disconnect };
})();

window.API_BASE = API_BASE;
window.Auth = Auth;
window.AuthAPI = AuthAPI;
window.ItemsAPI = ItemsAPI;
window.ClaimsAPI = ClaimsAPI;
window.AppealsAPI = AppealsAPI;
window.UserAPI = UserAPI;
window.MetaAPI = MetaAPI;
window.NotifAPI = NotifAPI;
window.AdminAPI = AdminAPI;
window.requireAuth = requireAuth;
window.asaRealtimeDebounce = asaRealtimeDebounce;
window.RealtimeAPI = RealtimeAPI;
window.openImagePreview = openImagePreview;
window.closeImagePreview = closeImagePreview;
document.addEventListener('DOMContentLoaded', () => {
  RealtimeAPI.connect();
  startSessionSafety();
});
window.addEventListener('beforeunload', () => RealtimeAPI.disconnect());

// Download through ASA so authorization is checked on every request.
window.downloadClaimAttachment = async function(claimID, button) {
  if (button) button.disabled = true;
  try {
    const response = await fetch(API_BASE + '/claims/' + encodeURIComponent(claimID) + '/attachment', { headers: { Authorization: 'Bearer ' + Auth.getToken() } });
    if (!response.ok) throw new Error('Could not download attachment. Check your access or try again.');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (response.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'claim-attachment';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) {
    if (typeof showToast === 'function') showToast('error', 'Download failed', err.message);
    else alert(err.message);
  } finally { if (button) button.disabled = false; }
};
