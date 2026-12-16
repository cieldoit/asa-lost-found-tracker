(() => {
  const reportPages = new Set(['report-lost', 'report-found']);
  let requestedPage = 'report-lost';
  let bypassPage = null;
  let previousFocus = null;
  let overlay = null;
  let content = null;

  function ensureDialog() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.className = 'asa-report-guidance-backdrop';
    overlay.id = 'asaReportGuidance';
    overlay.hidden = true;
    overlay.innerHTML = `
      <section class="asa-report-guidance-dialog" role="dialog" aria-modal="true" aria-labelledby="asaReportGuidanceTitle" aria-describedby="asaReportGuidanceDescription" tabindex="-1">
        <button class="asa-report-guidance-close" type="button" data-guidance-action="close" aria-label="Close">&times;</button>
        <div class="asa-report-guidance-content"></div>
      </section>`;
    document.body.appendChild(overlay);
    content = overlay.querySelector('.asa-report-guidance-content');
    overlay.addEventListener('click', handleAction);
    document.addEventListener('keydown', handleKeydown);
  }

  function open(page) {
    requestedPage = page;
    previousFocus = document.activeElement;
    ensureDialog();
    renderChoice();
    overlay.hidden = false;
    document.body.classList.add('asa-report-guidance-open');
    overlay.querySelector('[data-guidance-action="item"]')?.focus();
  }

  function renderChoice() {
    content.innerHTML = `
      <div class="asa-report-guidance-icon" aria-hidden="true"><i class="fa-solid fa-shield-heart"></i></div>
      <p class="asa-report-guidance-eyebrow">Before you post</p>
      <h2 id="asaReportGuidanceTitle">Is this cash only?</h2>
      <p id="asaReportGuidanceDescription">Choose whether the report is for cash by itself. Wallets, purses, and other belongings can be reported as regular items.</p>
      <div class="asa-report-guidance-actions">
        <button class="asa-report-guidance-primary" type="button" data-guidance-action="item">No, continue to the item form</button>
        <button class="asa-report-guidance-secondary" type="button" data-guidance-action="cash">Yes, this is cash only</button>
      </div>`;
  }

  function renderCashGuidance() {
    if (requestedPage === 'report-found') {
      content.innerHTML = `
        <div class="asa-report-guidance-icon" aria-hidden="true"><i class="fa-solid fa-hand-holding-heart"></i></div>
        <p class="asa-report-guidance-eyebrow">Found money</p>
        <h2 id="asaReportGuidanceTitle">Please hand found cash in directly</h2>
        <p id="asaReportGuidanceDescription">Please do not post found cash in ASA. Surrender it to the nearest administrator or campus office:</p>
        <ul class="asa-report-guidance-locations" aria-live="polite">
          <li>Loading admin locations...</li>
        </ul>
        <div class="asa-report-guidance-actions">
          <button class="asa-report-guidance-primary" type="button" data-guidance-action="close">Understood</button>
        </div>`;
      loadCashLocations(content.querySelector('.asa-report-guidance-locations'));
      return;
    }

    content.innerHTML = `
      <div class="asa-report-guidance-icon" aria-hidden="true"><i class="fa-solid fa-comments"></i></div>
      <p class="asa-report-guidance-eyebrow">Lost money</p>
      <h2 id="asaReportGuidanceTitle">Please contact an admin in Chat</h2>
      <p id="asaReportGuidanceDescription">Use Chat to ask an administrator directly about lost cash. Please do not post the cash amount as an item.</p>
      <div class="asa-report-guidance-actions">
        <button class="asa-report-guidance-primary" type="button" data-guidance-action="chat">Open Chat</button>
        <button class="asa-report-guidance-secondary" type="button" data-guidance-action="close">Close</button>
      </div>`;
  }

  async function loadCashLocations(list) {
    const fallback = [
      "Office of Student Welfare and Engagements (OSWE) - Beside Registrar's Office, Old Admin Building",
      'Office of Campus Safety and Security Services (OCSSS) - Beside Gymnasium (Left Side when facing the Gym)',
      'Guard House (Main Gate)',
      'Guard House (Green Gate)',
      'Caraga State University Library HERO Learning Commons - Near Harrison Bridge'
    ];
    let labels = fallback;
    try {
      const apiBase = window.API_BASE || window.ASA_API_BASE || `${window.location.origin}/api`;
      const response = await fetch(`${apiBase}/pickup-locations`, { cache: 'no-store' });
      if (!response.ok) throw new Error('Location request failed');
      const rows = await response.json();
      if (Array.isArray(rows) && rows.length) {
        labels = rows.map(row => {
          const name = String(row.storageName || row.building || '').trim();
          const direction = String(row.building || '').trim();
          return name && direction && name !== direction ? `${name} - ${direction}` : name;
        }).filter(Boolean);
        if (!labels.length) labels = fallback;
      }
    } catch {
      // Keep the current campus locations available if the request fails.
    }
    list.replaceChildren(...labels.map(label => {
      const item = document.createElement('li');
      item.textContent = label;
      return item;
    }));
  }

  function close() {
    if (!overlay) return;
    overlay.hidden = true;
    document.body.classList.remove('asa-report-guidance-open');
    previousFocus?.focus?.();
  }

  function handleAction(event) {
    const button = event.target.closest('[data-guidance-action]');
    if (!button) return;
    const action = button.dataset.guidanceAction;
    if (action === 'cash') {
      renderCashGuidance();
      overlay.querySelector('[data-guidance-action="chat"], [data-guidance-action="close"]')?.focus();
      return;
    }
    if (action === 'item') {
      const page = requestedPage;
      close();
      bypassPage = page;
      window.showPage(page);
      return;
    }
    if (action === 'chat') {
      close();
      window.showPage('chat');
      return;
    }
    close();
  }

  function handleKeydown(event) {
    if (!overlay || overlay.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const buttons = [...overlay.querySelectorAll('button:not([disabled])')];
    if (!buttons.length) return;
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function isAdminPage() {
    return Boolean(document.querySelector('admin-header')) || /(?:^|\/)admin(?:\.html)?\/?$/i.test(window.location.pathname);
  }

  window.ASAReportGuidance = {
    intercept(page) {
      if (isAdminPage() || !reportPages.has(page)) return false;
      if (bypassPage === page) {
        bypassPage = null;
        return false;
      }
      open(page);
      return true;
    }
  };
})();