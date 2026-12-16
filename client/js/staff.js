/* ============================================================
   STAFF HEADER WEB COMPONENT
============================================================ */
class StaffHeader extends HTMLElement {
  connectedCallback() {
    this.render();
    this.initListeners();
  }

  render() {
    this.innerHTML = `
      <div>
        <header class="home-header">
          <div class="logo-container">
            <a class="logo-link" href="${window.location.pathname}${window.location.search}${window.location.hash}" aria-label="Refresh current page">
              <img src="/ASA_logo/Final logo.png" alt="ASA Logo" class="main-logo">
            </a>
          </div>
          <nav class="main-nav">
            <button class="nav-item active" id="snav-dashboard" onclick="showPage('dashboard')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
              Dashboard
            </button>
            <button class="nav-item" id="snav-lost" onclick="showPage('lost')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/></svg>
              Lost Items
            </button>
            <button class="nav-item" id="snav-found" onclick="showPage('found')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
              Found Items
            </button>
          </nav>
          <div class="header-right">
            <div class="notif-container">
              <button class="notif-btn" id="headerNotifBtn" title="Notifications">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                <div class="notif-badge-dot" id="headerNotifDot">1</div>
              </button>
              <div class="notif-dropdown" id="headerNotifDropdown">
                <div class="notif-panel-header">
                  <h3>Notifications</h3>
                  <span class="mark-read" id="headerMarkRead">Mark all as read</span>
                </div>
                <div class="notif-list" id="headerNotifList">
                  <div class="notif-item unread">
                    <div class="notif-icon-box welcome-bg">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M14 2H6a2 2 0 0 0-2 2v16"/><polyline points="14 2 14 8 20 8"/></svg>
                    </div>
                    <div class="notif-text">
                      <p>Welcome to <strong>ASA Lost &amp; Found!</strong> Start by posting a lost or found item.</p>
                      <span class="notif-time">Just now</span>
                    </div>
                    <div class="status-dot"></div>
                  </div>
                </div>
                <div class="notif-panel-footer"><a href="#" id="headerSeeAllNotifications">See all notifications</a></div>
              </div>
            </div>
            <div class="profile-wrap">
              <button class="profile-btn" id="headerProfileBtn">
                <div class="profile-avatar">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                </div>
                <span class="profile-name" id="headerProfileName">Staff</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              <div class="dropdown-content" id="headerProfileDropdown">
                <div class="user-info">
                  <div class="pd-name" id="headerDropName">Staff</div>
                  <div class="pd-role">Staff</div>
                </div>
                <div class="dropdown-divider"></div>

                <a class="dropdown-item" href="/user/profile.html"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg> My Profile</a><button class="dropdown-item" onclick="showPage('settings');closeAllDropdowns();">
                  <i class="fa-solid fa-gear" style="width:16px;color:var(--text-muted)"></i> Settings
                </button>
                <a href="/login/login.html" class="dropdown-item logout-item" onclick="window.Auth?.logout?.(); return false;">
                  <i class="fa-solid fa-right-from-bracket" style="width:16px"></i> Log Out
                </a>
              </div>
            </div>
            <button class="mobile-nav-toggle" id="mobileToggle" onclick="toggleMobileNav()">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
            </button>
          </div>
        </header>
        <div class="mobile-nav" id="mobileNav">
          <button class="mnav-item active" id="smnav-dashboard" onclick="showPage('dashboard');closeMobileNav()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
            Dashboard
          </button>
          <a class="mnav-item" href="/user/profile.html"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg> My Profile</a><button class="mnav-item" id="smnav-lost" onclick="showPage('lost');closeMobileNav()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>
            Lost Items
          </button>
          <button class="mnav-item" id="smnav-found" onclick="showPage('found');closeMobileNav()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            Found Items
          </button>
          <button class="mnav-item" onclick="showPage('settings');closeMobileNav()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="12" cy="12" r="3"/><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/></svg>
            Settings
          </button>
        </div>
      </div>
    `;
  }

  initListeners() {
    const profileBtn       = this.querySelector('#headerProfileBtn');
    const profileDropdown  = this.querySelector('#headerProfileDropdown');
    const notifBtn         = this.querySelector('#headerNotifBtn');
    const notifDropdown    = this.querySelector('#headerNotifDropdown');
    const markReadBtn      = this.querySelector('#headerMarkRead');
    const seeAllBtn        = this.querySelector('#headerSeeAllNotifications');
    profileBtn.addEventListener('click', e => {
      e.stopPropagation();
      dedupeMyPostDropdown(profileDropdown);
      profileDropdown.classList.toggle('show');
      notifDropdown.classList.remove('show');
    });

    notifBtn.addEventListener('click', e => {
      e.stopPropagation();
      notifDropdown.classList.toggle('show');
      profileDropdown.classList.remove('show');
      if (typeof loadNotifications === 'function') loadNotifications();
    });

    markReadBtn.addEventListener('click', async e => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof markAllNotificationsRead === 'function') await markAllNotificationsRead();
    });

    seeAllBtn?.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      if (document.getElementById('staffNotificationsModal')) openStaffNotificationsModal();
      notifDropdown.classList.remove('show');
    });

    window.addEventListener('click', event => {
      if (!this.contains(event.target)) {
        profileDropdown.classList.remove('show');
        notifDropdown.classList.remove('show');
      }
    });
  }

  setActivePage(page) {
    const navPages = ['dashboard','lost','found','archive','my-posts','chat','claims'];
    navPages.forEach(p => {
      const d = this.querySelector(`#snav-${p}`);
      const m = this.querySelector(`#smnav-${p}`);
      if (d) d.classList.remove('active');
      if (m) m.classList.remove('active');
    });
    const navPage = ['post','report-lost','report-found'].includes(page) ? 'dashboard' : page;
    const target  = this.querySelector(`#snav-${navPage}`);
    const mtarget = this.querySelector(`#smnav-${navPage}`);
    if (target)  target.classList.add('active');
    if (mtarget) mtarget.classList.add('active');
  }

  setUsername(name, role) {
    const n1 = this.querySelector('#headerProfileName');
    const n2 = this.querySelector('#headerDropName');
    const r1 = this.querySelector('#headerDropRole');
    if (n1) n1.textContent = name;
    if (n2) n2.textContent = name;
    if (r1 && role) r1.textContent = role;
  }

  renderNotifications(notifs) {
    window.staffNotifications = Array.isArray(notifs) ? notifs : [];
    const list = this.querySelector('#headerNotifList');
    const dot  = this.querySelector('#headerNotifDot');
    if (list) list.onclick = event => { const item = event.target.closest('[data-notif-id]'); if (item) staffMarkNotificationRead(item.dataset.notifId); };
    if (!list) return;

    if (!window.staffNotifications.length) {
      list.innerHTML = `<div style="padding:20px;text-align:center;color:#9ca3af;font-size:13px">No notifications yet.</div>`;
      if (dot) dot.classList.add('hidden');
      return;
    }

    const unread = window.staffNotifications.filter(isUnreadNotification);
    if (dot) { dot.textContent = unread.length; dot.classList.toggle('hidden', unread.length === 0); }

    list.innerHTML = window.staffNotifications.slice(0, 5).map(n => `
      <div class="notif-item ${isUnreadNotification(n) ? 'unread' : ''}" data-notif-id="${ASAHtml.escape(n.notifID)}">
        <div class="notif-icon-box welcome-bg">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
          </svg>
        </div>
        <div class="notif-text">
          <p>${isUnreadNotification(n) ? `<strong>${ASAHtml.escape(n.message)}</strong>` : n.message}</p>
          <span class="notif-time">${formatNotificationDate(n.createdAt)}</span>
        </div>
        ${isUnreadNotification(n) ? '<div class="status-dot"></div>' : ''}
      </div>
    `).join('');
  }

  addNotification(icon, iconClass, title, message) {
    const list = this.querySelector('#headerNotifList');
    const dot  = this.querySelector('#headerNotifDot');
    if (!list) return;
    const item = document.createElement('div');
    item.className = 'notif-item unread';
    item.innerHTML = `
      <div class="notif-icon-box ${iconClass}">${icon}</div>
      <div class="notif-text">
        <p><strong>${ASAHtml.escape(title)}</strong> ${ASAHtml.escape(message)}</p>
        <span class="notif-time">Just now</span>
      </div>
      <div class="status-dot"></div>
    `;
    list.prepend(item);
    if (dot) { dot.classList.remove('hidden'); dot.textContent = list.querySelectorAll('.unread').length; }
  }
}

customElements.define('staff-header', StaffHeader);

window.staffNotifications = [];

function isUnreadNotification(notification) {
  return Number(notification?.isRead) === 0 || notification?.isRead === false;
}

function escapeNotificationHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatNotificationDate(value) {
  if (!value) return 'Just now';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Just now' : window.asaFormatDateTime(date);
}

function openStaffNotificationsModal() {
  document.getElementById('staffNotificationsModal')?.remove();
  const notifs = window.staffNotifications || [];
  const modal = document.createElement('div');
  modal.id = 'staffNotificationsModal';
  modal.style.cssText = 'position:fixed;inset:0;background:rgba(17,24,39,.48);z-index:100000;display:flex;align-items:center;justify-content:center;padding:18px;';
  modal.innerHTML = `
    <div style="width:min(560px,100%);max-height:82vh;background:#fff;border-radius:16px;box-shadow:0 24px 70px rgba(0,0,0,.25);overflow:hidden;">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:18px 20px;border-bottom:1px solid #e5e7eb;">
        <h2 style="margin:0;font-size:18px;font-weight:800;color:#111827;">All Notifications</h2>
        <button type="button" onclick="closeStaffNotificationsModal()" style="border:0;background:transparent;font-size:24px;line-height:1;cursor:pointer;color:#6b7280;">&times;</button>
      </div>
      <div style="max-height:66vh;overflow:auto;">
        ${notifs.length ? notifs.map(n => `
          <button type="button" onclick="staffMarkNotificationRead('${ASAHtml.escape(n.notifID)}')" style="width:100%;display:flex;gap:12px;text-align:left;padding:15px 18px;border:0;border-bottom:1px solid #e5e7eb;background:${isUnreadNotification(n) ? '#f0fdf4' : '#fff'};cursor:pointer;">
            <span style="width:38px;height:38px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;background:#166534;color:#fff;"><i class="fa-solid fa-bell"></i></span>
            <span style="display:block;flex:1;">
              <span style="display:block;font-size:13.5px;line-height:1.5;color:#111827;font-weight:${isUnreadNotification(n) ? '800' : '500'};">${escapeNotificationHtml(n.message)}</span>
              <span style="display:block;margin-top:5px;font-size:12px;color:#6b7280;">${formatNotificationDate(n.createdAt)}</span>
            </span>
          </button>
        `).join('') : '<div style="padding:28px;text-align:center;color:#9ca3af;font-size:14px;">No notifications yet.</div>'}
      </div>
    </div>
  `;
  modal.addEventListener('click', e => {
    if (e.target === modal) closeStaffNotificationsModal();
  });
  document.body.appendChild(modal);
}

function closeStaffNotificationsModal() {
  document.getElementById('staffNotificationsModal')?.remove();
}

async function staffMarkNotificationRead(notifID) {
  if (!notifID) return;
  try {
    await NotifAPI.markRead(notifID);
    await loadNotifications();
    openStaffNotificationsModal();
  } catch (err) {
    console.warn('Could not mark notification read:', err.message);
  }
}

window.closeStaffNotificationsModal = closeStaffNotificationsModal;
window.staffMarkNotificationRead = staffMarkNotificationRead;
/* ============================================================
   HELPER: close all dropdowns
============================================================ */
function closeAllDropdowns() {
  const hdr = document.querySelector('staff-header');
  if (!hdr) return;
  hdr.querySelector('#headerProfileDropdown')?.classList.remove('show');
  hdr.querySelector('#headerNotifDropdown')?.classList.remove('show');
}

/* ============================================================
   MOBILE NAV
============================================================ */
function toggleMobileNav() {
  document.getElementById('mobileNav')?.classList.toggle('open');
}
function closeMobileNav() {
  document.getElementById('mobileNav')?.classList.remove('open');
}

/* ============================================================
   PAGE NAVIGATION
============================================================ */
let currentPage = 'dashboard';
let currentItemID = null;
let pickupLocations = [];
let pickupLocationByID = {};

function getSelectedPickup() {
  const select = document.getElementById('foundPickup');
  const selected = select?.selectedOptions?.[0];
  if (!select?.value || !selected) return null;
  return {
    id: select.value,
    name: selected.dataset.name || selected.textContent.trim(),
    photo: selected.dataset.photo || '',
    building: selected.dataset.building || ''
  };
}

function ensureFoundPickupPreviewCard() {
  if (document.getElementById('foundPickupPreview')) return;
  const page = document.getElementById('page-report-found');
  const formCard = page?.querySelector('.form-card');
  if (!page || !formCard || !formCard.parentElement) return;

  const layout = document.createElement('div');
  layout.className = 'found-report-layout';
  formCard.classList.add('found-form-card');
  formCard.style.maxWidth = '';
  formCard.style.margin = '';
  formCard.parentElement.insertBefore(layout, formCard);
  layout.appendChild(formCard);
  layout.insertAdjacentHTML('beforeend', `
    <aside class="pickup-preview-card" id="foundPickupPreview">
      <div class="pickup-preview-photo" id="foundPickupPreviewPhoto">
        <i class="fa-solid fa-building"></i>
      </div>
      <div class="pickup-preview-body">
        <span class="pickup-preview-label">Pick-up location</span>
        <h3 id="foundPickupPreviewName">Choose a location</h3>
        <p id="foundPickupPreviewNote">Choose a pick-up location to see the saved office photo and where the item should be claimed.</p>
      </div>
    </aside>`);
}

function updateFoundPickupPreview() {
  ensureFoundPickupPreviewCard();
  const pickup = getSelectedPickup();
  const photoBox = document.getElementById('foundPickupPreviewPhoto');
  const nameEl = document.getElementById('foundPickupPreviewName');
  const noteEl = document.getElementById('foundPickupPreviewNote');
  if (!photoBox || !nameEl || !noteEl) return;

  nameEl.textContent = pickup?.name || 'Choose a location';
  const directions = pickup?.building && pickup.building !== pickup.name ? 'Location: ' + pickup.building + '. ' : '';
  if (pickup?.photo) {
    photoBox.innerHTML = `<img src="${ASAHtml.image(pickup.photo)}" alt="${ASAHtml.escape(pickup.name)}">`;
    noteEl.textContent = directions + 'Use this office photo as your visual guide when picking up the item.';
  } else {
    photoBox.innerHTML = '<i class="fa-solid fa-building"></i>';
    noteEl.textContent = pickup ? directions + 'This is the official pick-up point.' : 'Choose a pick-up location to see the saved office photo and where the item should be claimed.';
  }
}

function syncStaffPageUrl(page) {
  const hashPages = new Set(['lost', 'found', 'archive', 'my-posts', 'settings', 'chat', 'claims']);
  const target = hashPages.has(page) ? `${window.location.pathname}#${page}` : window.location.pathname;
  if (window.location.pathname + window.location.hash !== target) {
    window.history.replaceState({}, '', target);
  }
}

function getInitialStaffPage() {
  const page = window.location.hash.replace('#', '');
  return ['lost', 'found', 'archive', 'my-posts', 'settings', 'chat', 'claims'].includes(page) ? page : 'dashboard';
}



function dedupeMyPostDropdown(dropdown) {
  if (!dropdown) return;
  const entries = Array.from(dropdown.querySelectorAll('.dropdown-item')).filter(item => item.textContent.trim().toLowerCase() === 'my post');
  entries.slice(1).forEach(item => item.remove());
}
function normalizeRoleNavState(page) {
  const navPage = page === 'mypost' ? 'my-posts' : (['post', 'report-lost', 'report-found'].includes(page) ? 'dashboard' : page);
  document.querySelectorAll('.main-nav .nav-item, .mobile-nav .mnav-item').forEach(item => item.classList.remove('active'));
  document.getElementById(`snav-${navPage}`)?.classList.add('active');
  document.getElementById(`smnav-${navPage}`)?.classList.add('active');
  document.querySelectorAll('.dropdown-content').forEach(dropdown => {
    const myPostButtons = Array.from(dropdown.querySelectorAll('.dropdown-item')).filter(item => item.textContent.trim().toLowerCase() === 'my post');
    myPostButtons.slice(1).forEach(item => item.remove());
  });
}
function showPage(page) {
  if (window.ASAReportGuidance?.intercept(page)) return;
  if (page === 'post') page = 'dashboard';
  if (page === 'my-posts' || page === 'mypost') { location.assign('/user/profile.html'); return; }
  if (page === 'mypost') page = 'my-posts';
  if (page === 'my-posts') ensureMyPostsPage();
  if (page === 'claims') window.asaEnsureMyClaimsPage?.();
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById('page-' + page);
  if (el) { el.classList.add('active'); currentPage = page; }
  document.querySelector('student-header, staff-header')?.setActivePage(page);
  normalizeRoleNavState(page);
  if (typeof syncStudentPageUrl === 'function') syncStudentPageUrl(page);
  if (typeof syncStaffPageUrl === 'function') syncStaffPageUrl(page);
  closeAllDropdowns();
  closeMobileNav();
  if (page === 'my-posts') loadMyPosts();
  if (page === 'claims') window.asaLoadMyClaimsPage?.();
  requestAnimationFrame(() => normalizeRoleNavState(page));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ============================================================
   TOAST SYSTEM
============================================================ */
function showToast(type, title, message) {
  const container = document.getElementById('toast-container');
  const icons = {
    success: '<i class="fa-solid fa-circle-check"></i>',
    error:   '<i class="fa-solid fa-circle-xmark"></i>',
    warning: '<i class="fa-solid fa-triangle-exclamation"></i>',
    info:    '<i class="fa-solid fa-circle-info"></i>',
  };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <div class="toast-icon">${icons[type] || icons.info}</div>
    <div class="toast-body">
      <div class="toast-title">${ASAHtml.escape(title)}</div>
      <div class="toast-msg">${ASAHtml.escape(message)}</div>
    </div>
    <button class="toast-close" onclick="dismissToast(this.parentElement)"><i class="fa-solid fa-xmark"></i></button>
    <div class="toast-progress"></div>
  `;
  container.appendChild(toast);
  setTimeout(() => dismissToast(toast), 4200);
}

function dismissToast(toast) {
  if (!toast || !toast.parentElement) return;
  toast.style.animation = 'toastOut 0.3s ease forwards';
  setTimeout(() => toast.remove(), 300);
}

/* ============================================================
   FORM VALIDATION HELPERS
============================================================ */
function showErr(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
}
function clearErr(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}
function setFieldError(inputId, errId, msg) {
  const input = document.getElementById(inputId);
  if (input) input.classList.add('error');
  showErr(errId, msg);
}
function clearFieldError(inputId, errId) {
  const input = document.getElementById(inputId);
  if (input) input.classList.remove('error');
  clearErr(errId);
}

// Clear error on input
['lostTitle','lostCat','lostLoc','lostDesc',
 'foundTitle','foundCat','foundLoc','foundPickup','foundDesc',
 'currentPass','newPass','confirmPass'].forEach(id => {
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => el.classList.remove('error'));
  });
});

/* ============================================================
   IMAGE PREVIEW (only used for lost items now)
============================================================ */
function previewImage(input, areaId) {
  const area = document.getElementById(areaId);
  if (!input.files || !input.files[0] || !area) return;
  const reader = new FileReader();
  reader.onload = e => {
    area.innerHTML = `
      <div class="img-preview-wrap">
        <img src="${e.target.result}" alt="Preview">
        <button class="img-remove-btn" onclick="removePreview('${areaId}','${input.id}')" title="Remove">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>`;
  };
  reader.readAsDataURL(input.files[0]);
}

function removePreview(areaId, inputId) {
  const area  = document.getElementById(areaId);
  const input = document.getElementById(inputId);
  if (area) {
    // Generic onclick that triggers the file input click
    const uploadClick = `document.getElementById('${inputId}').click()`;
    area.innerHTML = `
      <div class="img-upload-area" onclick="${uploadClick}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="36" height="36"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9l4-4 4 4 4-4 4 4"/><path d="M3 15l4 4 4-4 4 4 4-4"/></svg>
        <p><strong>Drop photos here</strong><br>or click to browse</p>
        <input type="file" id="${inputId}" accept="image/*" style="display:none" onchange="previewImage(this,'${areaId}')">
      </div>`;
  }
  if (input) input.value = '';
}
function getPreviewImageData(areaId) {
  const src = document.querySelector(`#${areaId} .img-preview-wrap img`)?.src || '';
  return src.startsWith('data:image/') ? src : null;
}

function readImageInputData(inputId) {
  const file = document.getElementById(inputId)?.files?.[0];
  if (!file) return Promise.resolve(null);
  if (!file.type.startsWith('image/')) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {
      const maxSize = 1200;
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read selected image.'));
    };

    image.src = objectUrl;
  });
}

async function getLostItemPhotoData() {
  return await readImageInputData('lostImgInput') || getPreviewImageData('lostImgArea');
}


function syncPreviewTitle() {
  const val = document.getElementById('lostTitle')?.value.trim();
  const prev = document.getElementById('lostPreviewTitle');
  if (prev) prev.textContent = val || 'Item Title';
}

/* ============================================================
   SUBMIT: LOST REPORT
============================================================ */
async function submitLostItem() {
  const finishSubmission = ReportSubmissionGuard.begin(submitLostItem, '#page-report-lost .btn-submit, #page-report-lost button[onclick*="submitLostItem"]');
  if (!finishSubmission) return;
  let valid = true;

  const title = document.getElementById('lostTitle').value.trim();
  const cat   = document.getElementById('lostCat').value;
  const loc   = document.getElementById('lostLoc').value.trim();
  const desc  = document.getElementById('lostDesc').value.trim();

  clearFieldError('lostTitle','lostTitleErr');
  clearFieldError('lostCat','lostCatErr');
  clearFieldError('lostLoc','lostLocErr');
  clearFieldError('lostDesc','lostDescErr');

  if (!title) { setFieldError('lostTitle','lostTitleErr','Item title is required.'); valid = false; }
  if (!cat)   { setFieldError('lostCat','lostCatErr','Please select a category.'); valid = false; }
  const lostLocOtherEl = document.getElementById('lostLocOther');
  const lostLocFinal = loc === 'Others' ? lostLocOtherEl?.value.trim() : loc;
  if (!loc) { setFieldError('lostLoc','lostLocErr','Please select the last seen location.'); valid = false; }
  else if (loc === 'Others' && !lostLocFinal) { showErr('lostLocErr','Please specify the location.'); lostLocOtherEl?.classList.add('error'); valid = false; }
  if (!desc)  { setFieldError('lostDesc','lostDescErr','Please describe the item.'); valid = false; }

  if (!valid) {
    showToast('error', 'Incomplete Form', 'Please fill in all required fields before submitting.');
    finishSubmission(); return;
  }

  const submitBtn = document.querySelector('#page-report-lost .btn-submit, #page-report-lost button[onclick*="submitLostItem"]');
  try {
    const submittedReport = await ItemsAPI.report({
      title,
      description: desc,
      dateOccured: window.asaLocalDateInputValue(),
      itemType: 'lost',
      categoryID: cat,
      itemPhotoData: await getLostItemPhotoData(),
      locationDetail: lostLocFinal
    });

    ['lostTitle','lostDesc'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
    document.getElementById('lostLoc').value = '';
    const lostLocOtherEl2 = document.getElementById('lostLocOther');
    if (lostLocOtherEl2) { lostLocOtherEl2.value = ''; lostLocOtherEl2.style.display = 'none'; }
    document.getElementById('lostCat').value = '';
    removePreview('lostImgArea','lostImgInput');
    syncPreviewTitle();

    if (submittedReport.alreadySubmitted) showToast('info', 'Already submitted', 'This report was already submitted once. Report ID: ' + submittedReport.reportCode + '.');
    else showReportSuccess('lost', title, submittedReport.reportCode);

    if (typeof loadItems === 'function') loadItems();
    if (typeof loadNotifications === 'function') loadNotifications();

  } catch (err) {
    if (err.code === 'REPORT_SUBMISSION_IN_PROGRESS') showToast('info', 'Submission in progress', err.message);
    else showToast('error', 'Submission Failed', err.message || 'Could not submit lost item. Please try again.');
  } finally {
    finishSubmission();
  }
}

/* ============================================================
   SUBMIT: FOUND REPORT  (photo upload removed)
============================================================ */
async function submitFoundItem() {
  const finishSubmission = ReportSubmissionGuard.begin(submitFoundItem, '#page-report-found .btn-submit, #page-report-found button[onclick*="submitFoundItem"]');
  if (!finishSubmission) return;
  if(!document.getElementById('finderName').value.trim() || !document.getElementById('finderContact').value.trim()){showToast('error','Finder details required','Enter the finder name and phone number or email.');finishSubmission(); return;}

  let valid = true;

  const title  = document.getElementById('foundTitle').value.trim();
  const cat    = document.getElementById('foundCat').value;
  const loc    = document.getElementById('foundLoc').value.trim();
  const pickup = document.getElementById('foundPickup').value;
  const selectedPickup = getSelectedPickup();
  const desc   = document.getElementById('foundDesc').value.trim();

  clearFieldError('foundTitle','foundTitleErr');
  clearFieldError('foundCat','foundCatErr');
  clearFieldError('foundLoc','foundLocErr');
  clearFieldError('foundPickup','foundPickupErr');
  clearFieldError('foundDesc','foundDescErr');

  if (!title)  { setFieldError('foundTitle','foundTitleErr','Item title is required.'); valid = false; }
  if (!cat)    { setFieldError('foundCat','foundCatErr','Please select a category.'); valid = false; }
  const foundLocOtherEl = document.getElementById('foundLocOther');
  const foundLocFinal = loc === 'Others' ? foundLocOtherEl?.value.trim() : loc;
  if (!loc) { setFieldError('foundLoc','foundLocErr','Please select where you found it.'); valid = false; }
  else if (loc === 'Others' && !foundLocFinal) { showErr('foundLocErr','Please specify the location.'); foundLocOtherEl?.classList.add('error'); valid = false; }
  if (!pickup || !selectedPickup) { setFieldError('foundPickup','foundPickupErr','Please select a pick-up location.'); valid = false; }
  if (!desc)   { setFieldError('foundDesc','foundDescErr','Please describe the item.'); valid = false; }

  if (!valid) {
    showToast('error', 'Incomplete Form', 'Please fill in all required fields before submitting.');
    finishSubmission(); return;
  }

  const submitBtn = document.querySelector('#page-report-found .btn-submit, #page-report-found button[onclick*="submitFoundItem"]');
  try {
    const submittedReport = await ItemsAPI.report({
      title,
      description: desc,
      dateOccured: window.asaLocalDateInputValue(),
      itemType: 'found',
      finderName: document.getElementById('finderName').value.trim(),
      finderContact: document.getElementById('finderContact').value.trim(),
      categoryID: cat,
      locationID: selectedPickup.id,
      locationDetail: foundLocFinal,
      itemPhotoData: await readImageInputData('foundImgInput') || getPreviewImageData('foundImgArea')
    });

    ['finderName','finderContact'].forEach(id=>document.getElementById(id).value='');
    ['foundTitle','foundDesc'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
    document.getElementById('foundLoc').value = '';
    const foundLocOtherEl2 = document.getElementById('foundLocOther');
    if (foundLocOtherEl2) { foundLocOtherEl2.value = ''; foundLocOtherEl2.style.display = 'none'; }
    document.getElementById('foundCat').value = '';
    document.getElementById('foundPickup').value = '';
    if (document.querySelector('#foundImgArea .img-preview-wrap')) removePreview('foundImgArea','foundImgInput');
    updateFoundPickupPreview();

    if (submittedReport.alreadySubmitted) showToast('info', 'Already submitted', 'This report was already submitted once. Report ID: ' + submittedReport.reportCode + '.');
    else showReportSuccess('found', title, submittedReport.reportCode);

    if (typeof loadItems === 'function') loadItems();
    if (typeof loadNotifications === 'function') loadNotifications();

  } catch (err) {
    if (err.code === 'REPORT_SUBMISSION_IN_PROGRESS') showToast('info', 'Submission in progress', err.message);
    else showToast('error', 'Submission Failed', err.message || 'Could not submit found item. Please try again.');
  } finally {
    finishSubmission();
  }
}

/* ============================================================
   SUCCESS POPUP
============================================================ */
function showReportSuccess(itemType, title, reportCode) {
  const itemLabel = itemType === 'lost' ? 'Lost Item' : 'Found Item';
  document.getElementById('successTitle').textContent = `${itemLabel} Submitted!`;
  document.getElementById('successMsg').textContent = `"${title}" was submitted successfully. Report ID: ${reportCode}.`;
  document.getElementById('successPopup').classList.add('active');
}

function closeSuccessPopup() {
  document.getElementById('successPopup').classList.remove('active');
  showPage('dashboard');
}


/* ============================================================
   MY POSTS
============================================================ */
let myPosts = [];

function ensureMyPostsPage(forceFresh = false) {
  let page = document.getElementById('page-my-posts');
  const isNestedInHiddenPage = page?.parentElement?.closest?.('.page');

  if (forceFresh || !page || isNestedInHiddenPage || page.parentElement !== document.body) {
    document.querySelectorAll('#page-my-posts, #page-mypost').forEach(existing => existing.remove());
    page = document.createElement('div');
    page.className = 'page';
    page.id = 'page-my-posts';
    const firstPopup = document.querySelector('.popup-overlay, footer.bottom-bar');
    if (firstPopup?.parentElement) firstPopup.parentElement.insertBefore(page, firstPopup);
    else document.body.appendChild(page);
  }

  page.className = page.classList.contains('active') ? 'page active' : 'page';
  page.innerHTML = [
    '<div class="home-container">',
    '<div class="dir-header"><h1>My Profile</h1><p>Manage all the items you have reported as lost or found.</p></div>',
    '<div class="dir-controls">',
    '<div class="search-bar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg><input type="text" placeholder="Search my posts..." id="myPostsSearch" oninput="filterMyPosts()"></div>',
    '<select class="filter-select" id="myPostsTypeFilter" onchange="filterMyPosts()"><option value="">All Posts</option><option value="lost">Lost Posts</option><option value="found">Found Posts</option></select>',
    '<button class="btn-report-lost" type="button" onclick="showPage(\'post\')"><i class="fa-solid fa-circle-plus"></i> New Post</button>',
    '</div>',
    '<div class="items-grid" id="myPostsGrid"><div class="empty-state" style="grid-column:1/-1"><h3>Loading your posts...</h3><p>Checking the database for your reports.</p></div></div>',
    '</div>'
  ].join('');
  return page;
}


function withMyPostsTimeout(promise) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('My Profile took too long to load.')), 4000))
  ]);
}

function getMyPostsUserKey() {
  return String(localStorage.getItem('userName') || localStorage.getItem('asa_user') || '').trim().toLowerCase();
}

function getMyPostsUserID() {
  const token = localStorage.getItem('token') || localStorage.getItem('asa_token') || '';
  const parts = token.split('.');
  if (parts.length < 2) return '';
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    return String(payload.userID || payload.id || '').trim();
  } catch (err) {
    return '';
  }
}

function filterOwnPostsFromList(items) {
  const userID = getMyPostsUserID();
  const userKey = getMyPostsUserKey();
  const list = Array.isArray(items) ? items : [];
  return list.filter(item => {
    const itemUserID = String(item.userID || item.reporterID || '').trim();
    if (userID && itemUserID && itemUserID === userID) return true;
    const reporter = String(item.reporterName || item.userName || '').trim().toLowerCase();
    return !!userKey && reporter === userKey;
  });
}

async function loadMyPostsFallback() {
  try {
    const cached = filterOwnPostsFromList(allItems);
    if (cached.length) return cached;
    const items = await withMyPostsTimeout(ItemsAPI.browse());
    return filterOwnPostsFromList(items);
  } catch (err) {
    console.warn('My Profile fallback failed:', err.message);
    return [];
  }
}

async function loadMyPosts() {
  ensureMyPostActionStyles();
  const page = ensureMyPostsPage();
  const grid = page?.querySelector('#myPostsGrid');
  if (!grid) return;

  const immediatePosts = filterOwnPostsFromList(allItems);
  if (immediatePosts.length) {
    myPosts = immediatePosts;
    renderMyPosts(myPosts);
  } else {
    grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>Loading your posts...</h3><p>Checking the database for your reports.</p></div>';
  }

  try {
    let posts = await ItemsAPI.getMyPosts();
    if (!Array.isArray(posts)) posts = [];
    if (!posts.length) posts = await loadMyPostsFallback();
    myPosts = posts;
    renderMyPosts(myPosts);
  } catch (err) {
    console.error('Failed to load my posts:', err);
    const fallbackPosts = await loadMyPostsFallback();
    myPosts = fallbackPosts;
    renderMyPosts(myPosts);
    if (!fallbackPosts.length) {
      showToast('error', 'My Profile Error', err.message || 'Could not load your posts.');
    }
  }
}
function renderMyPosts(posts) {
  const page = document.getElementById('page-my-posts');
  const grid = page?.querySelector('#myPostsGrid');
  if (!grid) return;
  const list = Array.isArray(posts) ? posts : [];
  grid.innerHTML = '';
  if (!list.length) {
    grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>No Posts Yet</h3><p>Your lost and found reports will appear here after you post them.</p></div>';
    return;
  }
  list.forEach(item => {
    try {
      const card = buildItemCard(item);
      attachMyPostActions(card, item);
      grid.appendChild(card);
    } catch (err) {
      console.warn('Could not render my post card:', err.message, item);
    }
  });
}


function attachMyPostActions(card, item) {
  if (!card || !item?.itemID) return;
  card.classList.add('my-post-card');
  const wrap = card.querySelector('.card-img-wrap') || card;
  if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
  const actions = document.createElement('div');
  actions.className = 'my-post-card-actions';
  actions.innerHTML = '<button type="button" class="my-post-icon-btn edit" title="Edit post" aria-label="Edit post"><i class="fa-solid fa-pen-to-square"></i></button><button type="button" class="my-post-icon-btn delete" title="Delete post" aria-label="Delete post"><i class="fa-solid fa-trash"></i></button>';
  actions.querySelector('.edit')?.addEventListener('click', event => {
    event.stopPropagation();
    openMyPostEditModal(item);
  });
  actions.querySelector('.delete')?.addEventListener('click', event => {
    event.stopPropagation();
    deleteMyPost(item);
  });
  wrap.appendChild(actions);
}

function ensureMyPostActionStyles() {
  if (document.getElementById('myPostActionStyles')) return;
  const style = document.createElement('style');
  style.id = 'myPostActionStyles';
  style.textContent = [
    '.my-post-card-actions{position:absolute;top:10px;right:10px;display:flex;gap:8px;z-index:5}',
    '.my-post-icon-btn{width:34px;height:34px;border:1px solid #d1d5db;border-radius:999px;background:rgba(255,255,255,.95);color:#0f172a;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 8px 20px rgba(15,23,42,.12);transition:transform .15s ease,background .15s ease}',
    '.my-post-icon-btn:hover{transform:translateY(-1px);background:#fff}',
    '.my-post-icon-btn.delete{color:#dc2626}',
    '.post-edited-stamp{display:inline-flex;align-items:center;gap:6px;margin:8px 0 2px;color:#64748b;font-size:12px;font-weight:700}',
    '.my-post-edit-overlay{position:fixed;inset:0;z-index:7000;display:none;align-items:center;justify-content:center;padding:24px;background:rgba(15,23,42,.48);backdrop-filter:blur(4px)}',
    '.my-post-edit-overlay.active{display:flex}',
    '.my-post-edit-dialog{width:min(100%,520px);background:#fff;border-radius:16px;border:1px solid #e5e7eb;box-shadow:0 24px 70px rgba(15,23,42,.22);padding:26px;font-family:Poppins,Arial,sans-serif}',
    '.my-post-edit-dialog h2{margin:0 0 8px;font-size:22px;font-weight:800}',
    '.my-post-edit-dialog p{margin:0 0 18px;color:#6b7280;font-size:14px;line-height:1.5}',
    '.my-post-edit-dialog label{display:block;margin:14px 0 6px;font-size:13px;font-weight:700}',
    '.my-post-edit-dialog input,.my-post-edit-dialog textarea{width:100%;border:1px solid #d1d5db;border-radius:10px;padding:12px 14px;font-family:inherit;font-size:14px;outline:none}',
    '.my-post-edit-dialog textarea{min-height:120px;resize:vertical}',
    '.my-post-edit-actions{display:flex;gap:12px;margin-top:22px}',
    '.my-post-edit-actions button{border:0;border-radius:10px;padding:12px 18px;font-family:inherit;font-weight:800;cursor:pointer}',
    '.my-post-edit-cancel{background:#f3f4f6;color:#374151}',
    '.my-post-edit-save{flex:1;background:#166534;color:#fff}',
    '.my-post-delete-overlay{position:fixed;inset:0;z-index:7100;display:none;align-items:center;justify-content:center;padding:24px;background:rgba(15,23,42,.52);backdrop-filter:blur(5px)}',
    '.my-post-delete-overlay.active{display:flex}',
    '.my-post-delete-dialog{width:min(100%,460px);background:#fff;border-radius:18px;border:1px solid #fee2e2;box-shadow:0 24px 70px rgba(15,23,42,.24);padding:26px;font-family:Poppins,Arial,sans-serif}',
    '.my-post-delete-icon{width:48px;height:48px;border-radius:999px;background:#fee2e2;color:#dc2626;display:flex;align-items:center;justify-content:center;margin-bottom:14px;font-size:20px}',
    '.my-post-delete-dialog h2{margin:0 0 8px;font-size:22px;font-weight:800;color:#111827}',
    '.my-post-delete-dialog p{margin:0;color:#64748b;font-size:14px;line-height:1.6}',
    '.my-post-delete-actions{display:flex;gap:12px;margin-top:24px}',
    '.my-post-delete-actions button{border:0;border-radius:10px;padding:12px 18px;font-family:inherit;font-weight:800;cursor:pointer}',
    '.my-post-delete-cancel{background:#f3f4f6;color:#374151}',
    '.my-post-delete-confirm{flex:1;background:#dc2626;color:#fff}'
  ].join('');
  document.head.appendChild(style);
}

function ensureMyPostEditModal() {
  ensureMyPostActionStyles();
  let overlay = document.getElementById('myPostEditOverlay');
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.id = 'myPostEditOverlay';
  overlay.className = 'my-post-edit-overlay';
  overlay.innerHTML = '<div class="my-post-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="myPostEditTitle"><h2 id="myPostEditTitle">Edit Post</h2><p>Update the details saved for this post.</p><input type="hidden" id="myPostEditID"><label for="myPostEditTitleInput">Item Title</label><input type="text" id="myPostEditTitleInput" maxlength="120"><label for="myPostEditDescInput">Description</label><textarea id="myPostEditDescInput" maxlength="2000"></textarea><div class="my-post-edit-actions"><button type="button" class="my-post-edit-cancel" onclick="closeMyPostEditModal()">Cancel</button><button type="button" class="my-post-edit-save" onclick="saveMyPostEdit()">Save Changes</button></div></div>';
  overlay.addEventListener('click', event => {
    if (event.target === overlay) closeMyPostEditModal();
  });
  document.body.appendChild(overlay);
  return overlay;
}

function openMyPostEditModal(item) {
  const overlay = ensureMyPostEditModal();
  document.getElementById('myPostEditID').value = item.itemID || '';
  document.getElementById('myPostEditTitleInput').value = item.title || '';
  document.getElementById('myPostEditDescInput').value = item.description || '';
  overlay.classList.add('active');
  document.getElementById('myPostEditTitleInput')?.focus();
}

function closeMyPostEditModal() {
  document.getElementById('myPostEditOverlay')?.classList.remove('active');
}

async function saveMyPostEdit() {
  const itemID = document.getElementById('myPostEditID')?.value;
  const title = document.getElementById('myPostEditTitleInput')?.value.trim();
  const description = document.getElementById('myPostEditDescInput')?.value.trim();
  if (!itemID || !title || !description) {
    showToast('warning', 'Missing Details', 'Please enter both a title and description.');
    return;
  }
  try {
    await ItemsAPI.updateMyPost(itemID, { title, description });
    closeMyPostEditModal();
    showToast('success', 'Post Updated', 'Your post was updated in the database.');
    await loadMyPosts();
    if (typeof loadItems === 'function') await loadItems();
  } catch (err) {
    showToast('error', 'Update Failed', err.message || 'Could not update your post.');
  }
}

function ensureMyPostDeleteModal() {
  ensureMyPostActionStyles();
  let overlay = document.getElementById('myPostDeleteOverlay');
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.id = 'myPostDeleteOverlay';
  overlay.className = 'my-post-delete-overlay';
  overlay.innerHTML = '<div class="my-post-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="myPostDeleteTitle"><div class="my-post-delete-icon"><i class="fa-solid fa-trash"></i></div><h2 id="myPostDeleteTitle">Delete this post<i class="fa-solid fa-check" aria-hidden="true"></i></h2><p id="myPostDeleteMessage">This post will be removed from the database. This action cannot be undone.</p><input type="hidden" id="myPostDeleteID"><div class="my-post-delete-actions"><button type="button" class="my-post-delete-cancel" onclick="closeMyPostDeleteModal()">Cancel</button><button type="button" class="my-post-delete-confirm" onclick="confirmMyPostDelete()">Delete Post</button></div></div>';
  overlay.addEventListener('click', event => {
    if (event.target === overlay) closeMyPostDeleteModal();
  });
  document.body.appendChild(overlay);
  return overlay;
}

function openMyPostDeleteModal(item) {
  const overlay = ensureMyPostDeleteModal();
  document.getElementById('myPostDeleteID').value = item.itemID || '';
  const title = item.title || 'this post';
  document.getElementById('myPostDeleteMessage').textContent = `Delete "${title}"? It will be removed from the database and cannot be undone.`;
  overlay.classList.add('active');
}

function closeMyPostDeleteModal() {
  document.getElementById('myPostDeleteOverlay')?.classList.remove('active');
}

async function confirmMyPostDelete() {
  const itemID = document.getElementById('myPostDeleteID')?.value;
  if (!itemID) return;
  try {
    await ItemsAPI.deleteMyPost(itemID);
    closeMyPostDeleteModal();
    showToast('success', 'Post Deleted', 'Your post was removed from the database.');
    await loadMyPosts();
    if (typeof loadItems === 'function') await loadItems();
  } catch (err) {
    showToast('error', 'Delete Failed', err.message || 'Could not delete your post.');
  }
}

async function deleteMyPost(item) {
  if (!item?.itemID) return;
  openMyPostDeleteModal(item);
}

function filterMyPosts() {
  const page = document.getElementById('page-my-posts');
  const term = (page?.querySelector('#myPostsSearch')?.value || '').trim().toLowerCase();
  const type = page?.querySelector('#myPostsTypeFilter')?.value || '';
  const filtered = myPosts.filter(item => {
    const itemType = String(item.itemType || '').toLowerCase();
    const matchesType = !type || itemType === type;
    const haystack = [item.title, item.description, item.categoryName, item.locationName, item.locationDetail, item.itemStatus].join(' ').toLowerCase();
    return matchesType && haystack.includes(term);
  });
  renderMyPosts(filtered);
}

/* ============================================================
   ITEM DETAIL MODAL
============================================================ */
function openItemModal(card) {
  currentItemID = card.dataset.itemId || null;
  document.getElementById('itemModal').dataset.itemId = currentItemID || '';
  const type  = card.dataset.type;
  const title = card.dataset.title;
  const cat   = card.dataset.cat;
  const desc  = card.dataset.desc;
  const loc   = card.dataset.loc;
  const date  = card.dataset.date;
  const photo = card.dataset.photo || '';
  const itemPhoto = card.dataset.itemPhoto || '';

  const imgSec = document.getElementById('modalImgSec');
  imgSec.closest('.modal-content-layout')?.classList.toggle('found-details', type === 'found');
  const cardImg = card.querySelector('.card-img-wrap > div') || card.querySelector('.card-img-wrap > img');

  imgSec.innerHTML = cardImg 
    ? cardImg.outerHTML.replace(
        'width:100%;height:100%',
        'width:100%;height:340px;border-radius:12px'
      ) 
    : '';

  document.getElementById('modalTypeBadge').textContent = type.toUpperCase();
  document.getElementById('modalTypeBadge').className = `badge badge-${type}`;

  const statusBadge = document.querySelector('#itemModal .badge-claimed');
  if (statusBadge) statusBadge.textContent = (card.dataset.itemStatus === 'pending' ? 'ACTIVE' : card.dataset.itemStatus || 'approved').toUpperCase();
  showReportHeader(card.dataset);
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalCat').innerHTML  = `<span class="category-tag">${ASAHtml.escape(cat)}</span>`;
  document.getElementById('modalLoc').textContent = `Location: ${loc}`;
  document.getElementById('modalDate').textContent = `Date: ${date}`;
  document.getElementById('modalDesc').textContent = desc;

  let buildingPhoto = document.getElementById('modalBuildingPhoto');
  if (!buildingPhoto) {
    document.querySelector('#itemModal .modal-meta')?.insertAdjacentHTML('afterend', '<div class="modal-building-photo" id="modalBuildingPhoto" style="display:none"><img id="modalBuildingImg" src="" alt="Pickup location photo"></div>');
    buildingPhoto = document.getElementById('modalBuildingPhoto');
  }
  const buildingImg = document.getElementById('modalBuildingImg');
  if (String(type).toLowerCase() === 'found' && photo && buildingPhoto && buildingImg) {
    buildingImg.src = photo;
    labelStoragePhoto(buildingImg);
    buildingImg.alt = loc ? `${loc} photo` : 'Pickup location photo';
    buildingPhoto.style.display = 'block';
  } else if (buildingPhoto) {
    buildingPhoto.style.display = 'none';
  }

  // CONDITION FOR BUTTONS
  const claimBtn = document.getElementById('claimBtn');
  const reportBtn = document.getElementById('reportItemBtn');

  if (String(type).toLowerCase() === 'found' && ['approved', 'pending'].includes(card.dataset.itemStatus)) {
    if (claimBtn) claimBtn.style.display = 'block';
  } else {
    if (claimBtn) claimBtn.style.display = 'none';
  }
  if (reportBtn) reportBtn.style.display = 'block';

  window.ASAItemSafety?.attach(currentItemID);
  document.getElementById('itemModal').classList.add('active');
}

function closeItemModal() {
  document.getElementById('itemModal').classList.remove('active');
}

/* ============================================================
   CLAIM FORM
============================================================ */
function openClaimForm() {
  const selectedItemID = currentItemID;
  closeItemModal();
  currentItemID = selectedItemID;
  document.getElementById('claimFormPopup').classList.add('active');
}

function closeClaimForm() {
  document.getElementById('claimFormPopup').classList.remove('active');
  document.getElementById('claimEvidence').value = '';
  document.getElementById('claimFile').value = '';
  clearErr('claimEvidenceErr');
}

async function submitClaim() {
  const evidence = document.getElementById('claimEvidence').value.trim();
  clearErr('claimEvidenceErr');

  if (!evidence) {
    showErr('claimEvidenceErr', 'Please provide your proof of ownership.');
    document.getElementById('claimEvidence').classList.add('error');
    showToast('error', 'Missing Evidence', 'Please describe your proof of ownership before submitting.');
    return;
  }

  if (!currentItemID) {
    showToast('error', 'No Item Selected', 'Please open an item again before submitting a claim.');
    return;
  }

  const btn = document.querySelector('#claimFormPopup .btn-submit-evidence');
  if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }

  try {
    await ClaimsAPI.submit(currentItemID, evidence, document.getElementById('claimFile')?.files[0]);
    closeClaimForm();
    showToast('success', 'Claim Submitted!', 'Your claim request has been sent for review.');
    await loadNotifications();
  } catch (err) {
    showToast('error', 'Claim Failed', err.message || 'Could not submit claim.');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Submit Evidence'; }
  }
}

/* ============================================================
   REPORT ITEM FORM
============================================================ */
function openReportItemForm() {
  document.getElementById('reportItemPopup').classList.add('active');
}

function closeReportItemForm() {
  document.getElementById('reportItemPopup').classList.remove('active');
  document.getElementById('reportReason').value = '';
  clearErr('reportReasonErr');
}

async function submitItemReport() {
  const reason = document.getElementById('reportReason').value.trim();
  clearErr('reportReasonErr');

  if (!reason) {
    showErr('reportReasonErr', 'Please provide a reason for your report.');
    document.getElementById('reportReason').classList.add('error');
    showToast('error', 'Missing Reason', 'Please explain why you believe this item is yours.');
    return;
  }

  if (!currentItemID) {
    showToast('error', 'No Item Selected', 'Please open an item again before submitting a report.');
    return;
  }

  try {
    await AppealsAPI.submit(currentItemID, reason);
    closeReportItemForm();
    showToast('success', 'Report Submitted!', 'Your report has been sent for review.');
    await loadNotifications();
  } catch (err) {
    showToast('error', 'Report Failed', err.message || 'Could not submit report.');
  }
}

/* ============================================================
   SEARCH & FILTER
============================================================ */
function filterItems(type) {
  const query  = document.getElementById(`${type}Search`).value.toLowerCase();
  const catVal = document.getElementById(`${type}CatFilter`).value.toLowerCase();
  const cards  = document.querySelectorAll(`#${type}ItemsGrid .item-card`);

  cards.forEach(card => {
    const title = (card.dataset.title || '').toLowerCase();
    const desc  = (card.dataset.desc  || '').toLowerCase();
    const cat   = (card.dataset.cat   || '').toLowerCase();
    const matchQuery = !query  || title.includes(query) || desc.includes(query);
    const matchCat   = !catVal || cat === catVal;
    card.style.display = (matchQuery && matchCat) ? '' : 'none';
  });
}

function filterAllItems() {
  const query = document.getElementById('allItemsSearch')?.value.toLowerCase() || '';
  const type = document.getElementById('allItemsTypeFilter')?.value || '';
  document.querySelectorAll('#allItemsGrid .item-card').forEach(card => {
    const title = (card.dataset.title || '').toLowerCase();
    const desc = (card.dataset.desc || '').toLowerCase();
    const matchQuery = !query || title.includes(query) || desc.includes(query);
    const matchType = !type || card.dataset.type === type;
    card.style.display = matchQuery && matchType ? '' : 'none';
  });
}

/* ============================================================
   SETTINGS
============================================================ */
function switchSettingsTab(tab, btn) {
  document.querySelectorAll('.settings-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.s-nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`set-${tab}`)?.classList.add('active');
  if (btn) btn.classList.add('active');
}


function splitFullName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { firstName: parts[0] || '', lastName: '' };
  return { firstName: parts.slice(0, -1).join(' '), lastName: parts.at(-1) };
}

function formatAccountUsername(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/@.*$/, '')
    .replace(/[^a-z0-9._]+/g, '_')
    .replace(/[._]{2,}/g, '_')
    .replace(/^[._]+|[._]+$/g, '');
}

function renderProfilePhoto(photoData) {
  const icon = '<i class="fa-solid fa-user"></i>';
  const content = photoData ? `<img src="${ASAHtml.image(photoData)}" alt="Profile photo">` : icon;
  document.querySelectorAll('.profile-avatar, .main-avatar').forEach(el => {
    el.innerHTML = content;
  });
}

function readProfilePhoto(file) {
  if (!file || !file.type.startsWith('image/')) {
    return Promise.reject(new Error('Please choose an image file.'));
  }
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      const maxSize = 420;
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read selected image.'));
    };
    image.src = objectUrl;
  });
}

function populateAccountForm(user) {
  const fullName = String(user?.userName || '').trim();
  const { firstName, lastName } = splitFullName(fullName);
  const username = formatAccountUsername(user?.accountUsername || fullName);

  const firstInput = document.getElementById('accFirstName');
  const lastInput = document.getElementById('accLastName');
  const usernameInput = document.getElementById('accUsername');
  const emailInput = document.getElementById('accEmail');

  if (firstInput) firstInput.value = firstName;
  if (lastInput) lastInput.value = lastName;
  if (usernameInput) usernameInput.value = username;
  if (emailInput && user?.email) emailInput.value = user.email;
}

async function syncCurrentUserProfile() {
  const storedName = typeof Auth !== 'undefined' ? Auth.getUser() : (localStorage.getItem('userName') || 'Staff');
  const storedRole = typeof Auth !== 'undefined' ? Auth.getRole() : (localStorage.getItem('role') || 'Staff');
  let user = { userName: storedName, role: storedRole, email: localStorage.getItem('asa_email') || '' };

  try {
    if (typeof UserAPI !== 'undefined' && UserAPI.getMe) {
      const dbUser = await UserAPI.getMe();
      if (dbUser?.userName) user = dbUser;
    }
  } catch (err) {
    console.warn('Could not load account profile:', err.message);
  }

  const displayName = user.userName || storedName || 'Staff';
  const firstName = splitFullName(displayName).firstName || displayName;
  localStorage.setItem('userName', displayName);
  localStorage.setItem('asa_user', displayName);
  if (user.role) {
    localStorage.setItem('role', user.role);
    localStorage.setItem('asa_role', user.role);
  }
  if (user.email) localStorage.setItem('asa_email', user.email);

  const welcomeName = document.getElementById('welcomeName');
  if (welcomeName) welcomeName.textContent = firstName;
  document.querySelector('staff-header')?.setUsername?.(displayName, user.role || storedRole);
  populateAccountForm(user);
  renderProfilePhoto(user.profilePhotoData);
  return user;
}

async function submitAccountInfo(e) {
  e.preventDefault();
  const first = document.getElementById('accFirstName').value.trim();
  const last  = document.getElementById('accLastName').value.trim();
  const email = document.getElementById('accEmail')?.value.trim();

  if (!first || !last) {
    showToast('error', 'Incomplete Form', 'Please fill in your name.');
    return;
  }

  const userName = `${first} ${last}`;

  try {
    const token = localStorage.getItem('token');
    const res = await fetch(`${API_BASE}/users/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ userName })
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed');

    document.getElementById('welcomeName').textContent = first;
    document.querySelector('staff-header')?.setUsername(userName);
    localStorage.setItem('userName', userName);
    localStorage.setItem('asa_user', userName);
    populateAccountForm({ userName, email });

    showToast('success', 'Account Updated!', 'Your profile has been saved successfully.');
  } catch (err) {
    showToast('error', 'Error', err.message || 'Could not update profile.');
  }
}

async function submitPasswordChange(e) {
  e.preventDefault();
  const current  = document.getElementById('currentPass').value;
  const newP     = document.getElementById('newPass').value;
  const confirm  = document.getElementById('confirmPass').value;
  let valid = true;

  clearFieldError('currentPass','currentPassErr');
  clearFieldError('newPass','newPassErr');
  clearFieldError('confirmPass','confirmPassErr');

  if (!current) { setFieldError('currentPass','currentPassErr','Current password is required.'); valid = false; }
  if ((newP.length < 8 || new TextEncoder().encode(newP).length > 72 || /^\d+$/.test(newP) || /^(.)\1+$/u.test(newP) || /^(password|password1|password123|qwerty123|letmein123|admin123|welcome123)$/i.test(newP))) { setFieldError('newPass','newPassErr','Use 8 or more characters, up to 72 UTF-8 bytes. Avoid common or numeric-only passwords..'); valid = false; }
  if (newP !== confirm) { setFieldError('confirmPass','confirmPassErr','Passwords do not match.'); valid = false; }

  if (!valid) {
    showToast('error', 'Fix Errors', 'Please correct the errors before submitting.');
    return;
  }

  try {
    const token = localStorage.getItem('token');
    const res = await fetch(`${API_BASE}/users/change-password`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword: current, newPassword: newP })
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed');

    document.getElementById('currentPass').value = '';
    document.getElementById('newPass').value = '';
    document.getElementById('confirmPass').value = '';

    showToast('success', 'Password Updated!', 'Your password has been changed successfully.');
  } catch (err) {
    showToast('error', 'Error', err.message || 'Could not change password.');
  }
}

async function handleAvatarChange(input) {
  if (!input.files || !input.files[0]) return;
  const file = input.files[0];
  document.getElementById('avatarFileName').textContent = file.name;
  try {
    const profilePhotoData = await readProfilePhoto(file);
    const userName = `${document.getElementById('accFirstName').value.trim()} ${document.getElementById('accLastName').value.trim()}`.trim()
      || localStorage.getItem('userName')
      || 'Staff';
    const data = await UserAPI.updateProfile({ userName, profilePhotoData });
    renderProfilePhoto(data.user?.profilePhotoData || profilePhotoData);
    showToast('success', 'Photo Updated', 'Your display picture has been saved.');
  } catch (err) {
    showToast('error', 'Upload Failed', err.message || 'Could not update display picture.');
  }
}

/* ============================================================
   CLOSE MODALS ON OVERLAY CLICK
============================================================ */
document.getElementById('itemModal').addEventListener('click', function(e) {
  if (e.target === this) closeItemModal();
});
document.getElementById('claimFormPopup').addEventListener('click', function(e) {
  if (e.target === this) closeClaimForm();
});
document.getElementById('successPopup').addEventListener('click', function(e) {
  if (e.target === this) closeSuccessPopup();
});
document.getElementById('reportItemPopup').addEventListener('click', function(e) {
  if (e.target === this) closeReportItemForm();
});

/* Toggle "Others" specify field for location dropdowns */
function toggleOtherLoc(otherId, selectEl) {
  const otherInput = document.getElementById(otherId);
  if (!otherInput) return;
  if (selectEl.value === 'Others') {
    otherInput.style.display = 'block';
    otherInput.focus();
  } else {
    otherInput.style.display = 'none';
    otherInput.value = '';
    otherInput.classList.remove('error');
  }
}
/* ============================================================
   API DATA LOADING
============================================================ */
let allItems = [];
const STAFF_ITEMS_CACHE_KEY = 'asa_staff_items_cache';

function applyGlobalItemStats(stats = {}) {
  const set = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = Number(value || 0);
  };
  set('statLost', stats.totalLost);
  set('statFound', stats.totalFound);
  set('statResolved', stats.totalClaimed ?? stats.resolvedItems);
  set('statClaimed', stats.totalClaimed ?? stats.resolvedItems);
}

async function loadGlobalItemStats() {
  try {
    const stats = await ItemsAPI.stats();
    applyGlobalItemStats(stats);
    localStorage.setItem('asa_item_stats_cache', JSON.stringify(stats));
  } catch (err) {
    try {
      const cached = JSON.parse(localStorage.getItem('asa_item_stats_cache') || 'null');
      if (cached) applyGlobalItemStats(cached);
    } catch (_) {}
    console.warn('Could not load item stats:', err.message);
  }
}
function applyStaffItems(items, shouldCache = true) {
  const itemList = (Array.isArray(items) ? items : []).filter(item => !item.resolvedAt && String(item.itemStatus || '').toLowerCase() !== 'resolved');
  allItems = itemList;
  if (shouldCache) {
    try { localStorage.setItem(STAFF_ITEMS_CACHE_KEY, JSON.stringify(itemList.slice(0, 40))); }
    catch (err) { localStorage.removeItem(STAFF_ITEMS_CACHE_KEY); }
  }

  const lostItems = itemList.filter(i => i.itemType === 'lost');
  const foundItems = itemList.filter(i => i.itemType === 'found');
  renderItemGrid('allItemsGrid', itemList);
  renderItemGrid('lostItemsGrid', lostItems);
  renderItemGrid('foundItemsGrid', foundItems);
  renderRecentItems(itemList.slice(0, 4));
}

function hydrateStaffItemsFromCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(STAFF_ITEMS_CACHE_KEY) || 'null');
    if (cached) applyStaffItems(cached, false);
    const cachedStats = JSON.parse(localStorage.getItem('asa_item_stats_cache') || 'null');
    if (cachedStats) applyGlobalItemStats(cachedStats);
  } catch (err) {
    localStorage.removeItem(STAFF_ITEMS_CACHE_KEY);
  }
}

async function loadItems() {
  // Include the account’s own reports alongside the public listings.
  const [browse, own] = await Promise.allSettled([ItemsAPI.browse(), ItemsAPI.getMyPosts()]);
  if (browse.status === 'fulfilled') applyStaffItems(browse.value);
  const publicItems = browse.status === 'fulfilled' ? browse.value : allItems;
  const ownItems = own.status === 'fulfilled' && Array.isArray(own.value) ? own.value : [];
  const recent = new Map();
  for (const item of [...publicItems, ...ownItems]) {
    if (!item || item.resolvedAt || !['pending', 'approved'].includes(String(item.itemStatus).toLowerCase())) continue;
    recent.set(String(item.itemID), item);
  }
  const latest = [...recent.values()].sort((a,b) => new Date(b.createdAt || b.dateOccured) - new Date(a.createdAt || a.dateOccured) || Number(b.itemID) - Number(a.itemID));
  renderRecentItems(latest.slice(0, 4), browse.status === 'rejected' && !latest.length);
  if (browse.status === 'rejected') {
    console.error('Failed to load items:', browse.reason);
    showToast('error', 'Connection Error', 'Could not load the latest items. Please try again.');
  }
  await loadGlobalItemStats();
}

function getCategoryEmoji(cat, title = '') {
  if (window.ASAItemPlaceholder) return window.ASAItemPlaceholder.icon(title, cat);
  if (!cat) return '<i class="fa-solid fa-box" aria-hidden="true"></i>';
  const map = {
    'electronics': '<i class="fa-solid fa-mobile-screen-button" aria-hidden="true"></i>', 'clothing': '<i class="fa-solid fa-shirt" aria-hidden="true"></i>', 'accessories': '<i class="fa-solid fa-glasses" aria-hidden="true"></i>',
    'documents': '<i class="fa-solid fa-file-lines" aria-hidden="true"></i>', 'books': '<i class="fa-solid fa-book" aria-hidden="true"></i>', 'keys': '<i class="fa-solid fa-key" aria-hidden="true"></i>', 'others': '<i class="fa-solid fa-box" aria-hidden="true"></i>'
  };
  return map[cat.toLowerCase()] || '<i class="fa-solid fa-box" aria-hidden="true"></i>';
}

function buildItemCard(item) {
  const data = item || {};
  const itemType = String(data.itemType || 'lost').toLowerCase();
  const title = data.title || 'Untitled Item';
  const categoryName = data.categoryName || 'General';
  const description = data.description || '';
  const isLost = itemType === 'lost';
  const gradient = isLost ? 'linear-gradient(135deg,#dbeafe,#bfdbfe)' : 'linear-gradient(135deg,#dcfce7,#bbf7d0)';
  const emoji = getCategoryEmoji(categoryName, title);
  const rawDate = data.createdAt || data.dateOccured || new Date().toISOString();
  const date = Number.isNaN(new Date(rawDate).getTime()) ? '' : window.asaFormatDateTime(rawDate);
  const editedRaw = data.editedAt || null;
  const editedDate = editedRaw && !Number.isNaN(new Date(editedRaw).getTime()) ? window.asaFormatDateTime(editedRaw) : '';
  const pickupName = data.locationName || data.location || data.locationDetail || 'Campus';
  const pickupPhoto = data.locationPhoto || '';
  const itemPhoto = data.itemPhotoData || '';

  const div = document.createElement('div');
  div.className = 'item-card';
  div.dataset.editedAt=data.editedAt||'';
  div.dataset.reportCode=reportCode(data);div.dataset.reporterName=data.reporterName||data.userName||'Former member';
  div.dataset.itemId = data.itemID || '';
  div.dataset.itemStatus = data.itemStatus || 'approved';
  div.dataset.title = title;
  div.dataset.cat = categoryName;
  div.dataset.desc = description;
  div.dataset.loc = pickupName;
  div.dataset.date = date;
  div.dataset.type = itemType;
  div.dataset.photo = pickupPhoto;
  div.dataset.itemPhoto = itemPhoto;
  div.setAttribute('onclick', 'openItemModal(this)');

  const fallbackImage = window.ASAItemPlaceholder?.markup(title, categoryName, itemType)
    || `<div style="width:100%;height:100%;background:${gradient};display:flex;align-items:center;justify-content:center;font-size:48px;">${emoji}</div>`;
  const imageMarkup = itemPhoto
    ? `<img src="${ASAHtml.image(itemPhoto)}" alt="${ASAHtml.escape(title)} photo">`
    : !isLost && pickupPhoto
      ? `<img src="${ASAHtml.image(pickupPhoto)}" alt="${ASAHtml.escape(pickupName)} building photo">`
      : fallbackImage;

  div.innerHTML = `
    <div class="card-img-wrap">
      ${imageMarkup}
      ${window.FoundRetention?.badgeMarkup(data) || ''}
    </div>
    <div class="card-info">
      <h3>${ASAHtml.escape(title)}</h3>
      <span class="category-tag">${ASAHtml.escape(categoryName)}</span>
      <p class="card-desc">${ASAHtml.escape(description.substring(0, 80))}${description.length > 80 ? '...' : ''}</p>
      ${editedDate ? `<div class="post-edited-stamp"><i class="fa-regular fa-clock"></i> Edited ${editedDate}</div>` : ''}
      <div class="card-footer-row">
        <span>${!isLost && pickupPhoto ? `<img class="building-thumb" src="${ASAHtml.image(pickupPhoto)}" alt="${ASAHtml.escape(pickupName)} building photo">` : '<i class="fa-solid fa-location-dot"></i>'} ${ASAHtml.escape(pickupName)}</span>
        <span class="view-link">VIEW DETAILS</span>
      </div>
    </div>
  `;
  const attribution=document.createElement('p');attribution.className='report-attribution';const reference=document.createElement('strong');reference.textContent=reportCode(data);attribution.append(reference,document.createTextNode(' · Posted by '+(data.reporterName||data.userName||'Former member')));div.querySelector('.card-info')?.append(attribution);
  return div;
}

function renderItemGrid(gridId, items) {
  const grid = document.getElementById(gridId);
  if (!grid) return;
  grid.innerHTML = '';
  if (!items.length) {
    grid.innerHTML = '<p style="text-align:center;color:#9ca3af;padding:40px 0">No items found.</p>';
    return;
  }
  items.forEach(item => grid.appendChild(buildItemCard(item)));
}

function renderRecentItems(items, failed = false) {
  const dashboard = document.getElementById('page-dashboard');
  if (!dashboard) return;

  const emptyState = dashboard.querySelector('.empty-state');
  let box = document.getElementById('recentItemsContainer');

  if (!box) {
    box = document.createElement('div');
    box.id = 'recentItemsContainer';
    box.className = 'items-grid';
    box.style.marginTop = '16px';
    const sectionHeader = dashboard.querySelector('.section-header');
    if (emptyState) emptyState.insertAdjacentElement('afterend', box);
    else sectionHeader?.insertAdjacentElement('afterend', box);
  }

  box.innerHTML = '';

  if (!items || items.length === 0) {
    if (emptyState) {
      emptyState.style.display = '';
      const heading = emptyState.querySelector('h3'), description = emptyState.querySelector('p');
      if (heading) heading.textContent = failed ? 'Could not load items' : 'No active items to show';
      if (description) description.textContent = failed ? 'Please refresh the page to try again.' : 'Reported items will appear here.';
    }
    box.style.display = 'none';
    return;
  }

  if (emptyState) emptyState.style.display = 'none';
  box.style.display = '';
  items.forEach(item => box.appendChild(buildItemCard(item)));
}

function escapeLocationHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
}

function populateReportLocationSelect(select, locations) {
  if (!select) return;
  const current = select.value;
  const names = [...new Set((locations || []).map(location => location.storageName || location.building).filter(Boolean))];
  select.innerHTML = '<option value="">Select Location</option>' +
    names.map(name => `<option value="${escapeLocationHtml(name)}">${escapeLocationHtml(name)}</option>`).join('') +
    '<option value="Others">Others (please specify)</option>';
  if ([...names, 'Others'].includes(current)) select.value = current;
}

async function loadFormDropdowns() {
  try {
    const [categories, locations, pickupOptions] = await Promise.all([
      MetaAPI.getCategories(),
      MetaAPI.getLocations(),
      MetaAPI.getPickupLocations()
    ]);

    const catOptions = categories.map(c => `<option value="${c.categoryID}">${ASAHtml.escape(c.categoryName)}</option>`).join('');
    ['lostCat','foundCat'].forEach(id => {
      const sel = document.getElementById(id);
      if (sel) {
        const current = sel.value;
        sel.innerHTML = `<option value="">Select Category</option>` + catOptions;
        if (categories.some(category => String(category.categoryID) === current)) sel.value = current;
      }
    });

    const filterOptions = categories.map(c => `<option value="${c.categoryName.toLowerCase()}">${ASAHtml.escape(c.categoryName)}</option>`).join('');
    ['lostCatFilter','foundCatFilter'].forEach(id => {
      const sel = document.getElementById(id);
      if (sel) {
        const current = sel.value;
        sel.innerHTML = `<option value="">All Categories</option>` + filterOptions;
        if (categories.some(category => category.categoryName.toLowerCase() === current)) sel.value = current;
      }
    });

    ['lostLoc', 'foundLoc'].forEach(id => populateReportLocationSelect(document.getElementById(id), locations));

    const foundPickup = document.getElementById('foundPickup');
    if (foundPickup) {
      const currentPickup = foundPickup.value;
      pickupLocations = pickupOptions;
      pickupLocationByID = Object.fromEntries(pickupOptions.map(l => [String(l.locationID), l]));
      foundPickup.innerHTML = `<option value="">Where is the item kept now<i class="fa-solid fa-check" aria-hidden="true"></i></option>` +
        pickupOptions.map(l => {
          const photo = l.photoData ? escapeLocationHtml(l.photoData) : '';
          const name = l.storageName || l.building || '';
          const building = l.building && l.building !== name ? ' - ' + l.building : '';
          return `<option value="${escapeLocationHtml(l.locationID)}" data-name="${escapeLocationHtml(name)}" data-photo="${ASAHtml.image(photo)}" data-building="${escapeLocationHtml(l.building || '')}">${escapeLocationHtml(name + building)}</option>`;
        }).join('');
      if (pickupOptions.some(location => String(location.locationID) === String(currentPickup))) foundPickup.value = currentPickup;
      foundPickup.onchange = updateFoundPickupPreview;
      updateFoundPickupPreview();
    }
  } catch (err) {
    console.error('Dropdown loading failed:', err);
  }
}

async function loadNotifications() {
  try {
    const notifs = await NotifAPI.getAll();
    document.querySelector('staff-header')?.renderNotifications(notifs);
  } catch (err) {
    console.warn('Could not load notifications:', err.message);
  }
}

async function markAllNotificationsRead() {
  try {
    await NotifAPI.markAllRead();
    await loadNotifications();
    if (document.getElementById('staffNotificationsModal')) openStaffNotificationsModal();
  } catch (err) {
    console.warn('Could not mark notifications read:', err.message);
  }
}


/* ============================================================
   INIT
============================================================ */

const refreshStaffRealtime = (window.asaRealtimeDebounce || ((fn) => fn))(async event => {
  const type = event.detail?.type;
  if (type === 'connected' || type === 'heartbeat') return;

  const tasks = [];
  if (type === 'locations-changed' && typeof loadFormDropdowns === 'function') tasks.push(loadFormDropdowns());
  if (['items-changed', 'claims-changed', 'admin-data-changed'].includes(type) && typeof loadItems === 'function') tasks.push(loadItems());
  if (currentPage === 'my-posts' && ['items-changed', 'claims-changed', 'admin-data-changed'].includes(type)) tasks.push(loadMyPosts());
  if (currentPage === 'claims' && ['claims-changed', 'notifications-changed', 'items-changed'].includes(type)) tasks.push(window.asaLoadMyClaimsPage?.());
  if (['connected', 'notifications-changed', 'items-changed', 'claims-changed'].includes(type) && typeof loadNotifications === 'function') tasks.push(loadNotifications());

  await Promise.allSettled(tasks);
}, 300);

window.addEventListener('asa:realtime', refreshStaffRealtime);

document.addEventListener('DOMContentLoaded', async () => {
  if (typeof requireAuth === 'function' && !requireAuth('/login/login.html')) return;
  ensureMyPostsPage();
  dedupeMyPostDropdown(document.getElementById('headerProfileDropdown'));
  showPage(getInitialStaffPage());
  hydrateStaffItemsFromCache();
  await syncCurrentUserProfile();

  await Promise.all([
    loadItems(),
    loadFormDropdowns(),
    loadNotifications()
  ]);
});
