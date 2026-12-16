(function () {
  'use strict';

  const TYPES = {
    'inappropriate-item': 'Inappropriate item post',
    'suspected-fake': 'Suspected fake item',
    bug: 'Bug or broken feature',
    'incorrect-information': 'Incorrect information',
    suggestion: 'Suggestion',
    other: 'Other'
  };
  const STATUSES = ['new', 'reviewing', 'resolved', 'dismissed'];
  const MAX_SCREENSHOT_BYTES = 4 * 1024 * 1024;
  const token = () => window.Auth?.getToken?.() || localStorage.getItem('asa_token') || localStorage.getItem('token') || '';
  let activeElementBeforeOpen = null;
  let adminCurrentReport = null;

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[character]));
  }

  function addStyles() {
    if (document.getElementById('asaIssueReportStyles')) return;
    const style = document.createElement('style');
    style.id = 'asaIssueReportStyles';
    style.textContent = `
      body.asa-issue-modal-open { overflow: hidden; }
      .asa-issue-overlay { position: fixed; inset: 0; z-index: 15000; display: none; align-items: center; justify-content: center; padding: 20px; background: rgba(17,24,39,.62); backdrop-filter: blur(5px); }
      .asa-issue-overlay.is-open { display: flex; }
      .asa-issue-dialog { position: relative; width: min(100%, 620px); max-height: min(92vh, 820px); overflow: auto; padding: 30px; border: 1px solid #e1e6ed; border-radius: 22px; background: #fff; box-shadow: 0 24px 80px rgba(15,23,42,.25); color: #111827; font-family: Poppins, Arial, sans-serif; }
      .asa-issue-dialog h2 { margin: 0 48px 8px 0; font-size: 25px; line-height: 1.25; font-weight: 800; }
      .asa-issue-dialog .asa-issue-intro { margin: 0 0 22px; color: #64748b; font-size: 14px; line-height: 1.6; }
      .asa-issue-close { position: absolute; top: 18px; right: 18px; width: 38px; height: 38px; border: 0; border-radius: 50%; background: #f1f3f6; color: #334155; font-size: 22px; cursor: pointer; }
      .asa-issue-field { display: grid; gap: 7px; margin: 0 0 16px; }
      .asa-issue-field label { color: #26364b; font-size: 13px; font-weight: 700; }
      .asa-issue-field input, .asa-issue-field select, .asa-issue-field textarea { box-sizing: border-box; width: 100%; min-height: 44px; padding: 11px 13px; border: 1px solid #ccd5e0; border-radius: 9px; background: #fff; color: #172033; font: inherit; font-size: 14px; }
      .asa-issue-field textarea { min-height: 130px; resize: vertical; }
      .asa-issue-field input[readonly] { background: #f6f8fb; color: #64748b; }
      .asa-issue-hint { margin: -10px 0 16px; color: #64748b; font-size: 12px; line-height: 1.5; }
      .asa-issue-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 22px; }
      .asa-issue-btn { min-height: 42px; padding: 10px 18px; border: 1px solid #17632f; border-radius: 9px; background: #17632f; color: white; font: inherit; font-weight: 700; cursor: pointer; }
      .asa-issue-btn:disabled { opacity: .6; cursor: wait; }
      .asa-issue-btn.secondary { background: #fff; color: #17632f; }
      .asa-issue-feedback { min-height: 20px; margin: 12px 0 0; color: #17632f; font-size: 13px; font-weight: 600; }
      .asa-issue-feedback.error { color: #b42318; }
      .asa-issue-admin-detail { width: min(100%, 760px); }
      .asa-issue-detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 10px 20px; margin: 18px 0; }
      .asa-issue-detail-grid div { min-width: 0; color: #334155; font-size: 13px; overflow-wrap: anywhere; }
      .asa-issue-detail-grid strong { display: block; margin-bottom: 3px; color: #64748b; font-size: 11px; letter-spacing: .04em; text-transform: uppercase; }
      .asa-issue-description { padding: 14px; border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc; white-space: pre-wrap; overflow-wrap: anywhere; color: #334155; font-size: 14px; line-height: 1.65; }
      .asa-issue-screenshot { display: block; max-width: 100%; max-height: 360px; margin: 14px auto; border: 1px solid #dce2e9; border-radius: 10px; object-fit: contain; }
      .asa-issue-report-status { display: inline-flex; padding: 4px 9px; border-radius: 99px; background: #fff5cc; color: #6c5200; font-size: 11px; font-weight: 700; text-transform: capitalize; }
      .asa-issue-report-status.status-resolved { background: #e8f5ed; color: #17632f; }
      .asa-issue-report-status.status-dismissed { background: #f1f3f6; color: #536174; }
      .asa-issue-report-status.status-reviewing { background: #eaf2ff; color: #2158a5; }
      .asa-issue-open-btn { padding: 6px 10px; border: 1px solid #17632f; border-radius: 7px; background: #fff; color: #17632f; font: inherit; font-weight: 700; cursor: pointer; }
      .asa-issue-empty { padding: 22px !important; color: #64748b; text-align: center; }
      .support-report-problem { display: inline-flex; align-items: center; gap: 9px; padding: 11px 16px; border: 1px solid #17632f; border-radius: 9px; background: #17632f; color: #fff; font: 600 14px Poppins, Arial, sans-serif; cursor: pointer; }
      .support-report-problem:hover { background: #154d23; }
      @media (max-width: 600px) { .asa-issue-dialog { padding: 24px 18px; border-radius: 17px; } .asa-issue-dialog h2 { font-size: 22px; } .asa-issue-detail-grid { grid-template-columns: 1fr; } .asa-issue-actions { flex-direction: column-reverse; } .asa-issue-actions .asa-issue-btn { width: 100%; } }
    `;
    document.head.appendChild(style);
  }

  function makeModal() {
    if (document.getElementById('asaIssueReportModal')) return;
    const overlay = document.createElement('div');
    overlay.id = 'asaIssueReportModal';
    overlay.className = 'asa-issue-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = `
      <section class="asa-issue-dialog" role="dialog" aria-modal="true" aria-labelledby="asaIssueTitle">
        <button type="button" class="asa-issue-close" data-issue-close aria-label="Close">&times;</button>
        <h2 id="asaIssueTitle">Report a Problem</h2>
        <p class="asa-issue-intro">Tell the ASA team what seems broken or confusing. Reports go to the administrators for review.</p>
        <form id="asaIssueReportForm">
          <div class="asa-issue-field"><label for="asaIssueType">What is this about?</label><select id="asaIssueType" name="issueType" required><option value="">Choose an issue type</option><option value="bug">Bug or broken feature</option><option value="incorrect-information">Incorrect information</option><option value="suggestion">Suggestion</option><option value="other">Other</option></select></div>
          <div class="asa-issue-field"><label for="asaIssueDescription">Describe the problem</label><textarea id="asaIssueDescription" name="description" maxlength="3000" required placeholder="What did you expect to happen, and what happened instead?"></textarea></div>
          <div class="asa-issue-field"><label for="asaIssuePage">Page where you noticed it</label><input id="asaIssuePage" name="pagePath" readonly></div>
          <div class="asa-issue-field"><label for="asaIssueReporterName">Your name (optional)</label><input id="asaIssueReporterName" name="reporterName" maxlength="100" autocomplete="name" placeholder="Name"></div>
          <div class="asa-issue-field"><label for="asaIssueReporterEmail">Email for follow-up (optional)</label><input id="asaIssueReporterEmail" name="reporterEmail" type="email" maxlength="160" autocomplete="email" placeholder="name@example.com"></div>
          <p class="asa-issue-hint">When you are signed in, your ASA account name, email, and role are attached automatically.</p>
          <div class="asa-issue-field"><label for="asaIssueScreenshot">Screenshot (optional, up to 4 MB)</label><input id="asaIssueScreenshot" name="screenshot" type="file" accept="image/png,image/jpeg,image/webp"></div>
          <p id="asaIssueFeedback" class="asa-issue-feedback" role="status" aria-live="polite"></p>
          <div class="asa-issue-actions"><button type="button" class="asa-issue-btn secondary" data-issue-close>Cancel</button><button type="submit" class="asa-issue-btn" id="asaIssueSubmit">Send report</button></div>
        </form>
      </section>`;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', event => {
      if (event.target === overlay || event.target.closest('[data-issue-close]')) closeModal();
    });
    overlay.querySelector('#asaIssueReportForm').addEventListener('submit', submitReport);
  }

  function openModal() {
    const modal = document.getElementById('asaIssueReportModal');
    if (!modal) return;
    activeElementBeforeOpen = document.activeElement;
    modal.querySelector('#asaIssueReportForm').reset();
    modal.querySelector('#asaIssuePage').value = `${location.pathname}${location.hash}`.slice(0, 500);
    const feedback = modal.querySelector('#asaIssueFeedback');
    feedback.textContent = '';
    feedback.classList.remove('error');
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('asa-issue-modal-open');
    modal.querySelector('#asaIssueType').focus();
  }

  function closeModal() {
    const modal = document.getElementById('asaIssueReportModal');
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('asa-issue-modal-open');
    activeElementBeforeOpen?.focus?.();
  }

  function asDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve(null);
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > MAX_SCREENSHOT_BYTES) {
        return reject(new Error('Choose a PNG, JPEG, or WebP screenshot up to 4 MB.'));
      }
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read the screenshot.'));
      reader.readAsDataURL(file);
    });
  }

  async function submitReport(event) {
    event.preventDefault();
    const modal = document.getElementById('asaIssueReportModal');
    const form = event.currentTarget;
    const submit = modal.querySelector('#asaIssueSubmit');
    const feedback = modal.querySelector('#asaIssueFeedback');
    const formData = new FormData(form);
    submit.disabled = true;
    feedback.textContent = 'Sending your report…';
    feedback.classList.remove('error');
    try {
      const screenshotData = await asDataUrl(form.querySelector('#asaIssueScreenshot').files[0]);
      const headers = { 'Content-Type': 'application/json' };
      if (token()) headers.Authorization = `Bearer ${token()}`;
      const response = await fetch('/api/issue-reports', {
        method: 'POST', headers,
        body: JSON.stringify({
          issueType: formData.get('issueType'),
          description: formData.get('description'),
          pagePath: formData.get('pagePath'),
          reporterName: formData.get('reporterName'),
          reporterEmail: formData.get('reporterEmail'),
          screenshotData
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not send your report. Please try again.');
      form.reset();
      form.querySelector('#asaIssuePage').value = `${location.pathname}${location.hash}`.slice(0, 500);
      feedback.textContent = `Thank you. ${result.message || 'Your report has been sent.'}`;
      if (window.ASAIssueReports?.isAdminPage()) loadAdminReports();
    } catch (error) {
      feedback.textContent = error.message || 'Could not send your report. Please try again.';
      feedback.classList.add('error');
    } finally {
      submit.disabled = false;
    }
  }

  function addDropdownLink() {
    const dropdown = document.querySelector('#headerProfileDropdown, .profile-dropdown');
    if (!dropdown || dropdown.querySelector('[data-open-issue-report]')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dropdown-item';
    button.dataset.openIssueReport = '';
    button.innerHTML = '<i class="fa-solid fa-bug" aria-hidden="true" style="width:16px;color:var(--text-muted)"></i> Report a Problem';
    button.addEventListener('click', () => {
      dropdown.classList.remove('show');
      const accountMenu = dropdown.closest('details');
      if (accountMenu) accountMenu.open = false;
      openModal();
    });
    const settings = [...dropdown.querySelectorAll('button,a')].find(item => /settings/i.test(item.textContent));
    const logout = dropdown.querySelector('.logout-item');
    if (settings) settings.insertAdjacentElement('afterend', button);
    else if (logout) dropdown.insertBefore(button, logout);
    else dropdown.appendChild(button);
  }

  function issueTypeLabel(type) { return TYPES[type] || 'Other'; }
  function formatDate(value) {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat(undefined, {
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Manila'
    }).format(date) : '—';
  }

  function isAdminPage() {
    return Boolean(document.getElementById('page-issue-reports'));
  }

  async function loadAdminReports() {
    const body = document.getElementById('issueReportsTableBody');
    if (!body) return;
    body.innerHTML = '<tr><td colspan="7" class="asa-issue-empty">Loading issue reports…</td></tr>';
    try {
      const response = await fetch('/api/issue-reports', {
        headers: token() ? { Authorization: `Bearer ${token()}` } : {}, cache: 'no-store'
      });
      const rows = await response.json().catch(() => []);
      if (!response.ok) throw new Error(rows.error || 'Could not load issue reports.');
      if (!rows.length) {
        body.innerHTML = '<tr><td colspan="7" class="asa-issue-empty">No problem reports have been submitted.</td></tr>';
        return;
      }
      body.innerHTML = rows.map(report => `<tr>
        <td>#${escapeHtml(report.issueReportID)}</td>
        <td>${escapeHtml(issueTypeLabel(report.issueType))}</td>
        <td>${escapeHtml(report.reporterName || 'Anonymous')}<br><small>${escapeHtml(report.reporterEmail || report.reporterRole || '')}</small></td>
        <td>${escapeHtml(report.pagePath || '—')}</td>
        <td>${escapeHtml(formatDate(report.createdAt))}</td>
        <td><span class="asa-issue-report-status status-${escapeHtml(report.status)}">${escapeHtml(report.status)}</span></td>
        <td><button type="button" class="asa-issue-open-btn" data-view-issue-report="${escapeHtml(report.issueReportID)}">View</button></td>
      </tr>`).join('');
    } catch (error) {
      body.innerHTML = `<tr><td colspan="7" class="asa-issue-empty">${escapeHtml(error.message || 'Could not load issue reports.')}</td></tr>`;
    }
  }

  function makeAdminDetailModal() {
    if (document.getElementById('asaIssueAdminDetailModal')) return;
    const overlay = document.createElement('div');
    overlay.id = 'asaIssueAdminDetailModal';
    overlay.className = 'asa-issue-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = `<section class="asa-issue-dialog asa-issue-admin-detail" role="dialog" aria-modal="true" aria-labelledby="asaIssueAdminTitle">
      <button type="button" class="asa-issue-close" data-admin-issue-close aria-label="Close">&times;</button>
      <h2 id="asaIssueAdminTitle">Issue report</h2>
      <div class="asa-issue-detail-grid" id="asaIssueAdminMeta"></div>
      <div class="asa-issue-description" id="asaIssueAdminDescription"></div>
      <img class="asa-issue-screenshot" id="asaIssueAdminScreenshot" alt="Screenshot attached to this issue report" hidden>
      <form id="asaIssueAdminForm">
        <div class="asa-issue-field"><label for="asaIssueAdminStatus">Review status</label><select id="asaIssueAdminStatus" name="status">${STATUSES.map(status => `<option value="${status}">${status[0].toUpperCase()}${status.slice(1)}</option>`).join('')}</select></div>
        <div class="asa-issue-field"><label for="asaIssueAdminNote">Administrator note</label><textarea id="asaIssueAdminNote" name="adminNote" maxlength="2000" placeholder="Add an internal follow-up note (optional)"></textarea></div>
        <p id="asaIssueAdminFeedback" class="asa-issue-feedback" role="status" aria-live="polite"></p>
        <div class="asa-issue-actions"><button type="button" class="asa-issue-btn secondary" data-admin-issue-close>Close</button><button type="submit" class="asa-issue-btn" id="asaIssueAdminSave">Save review</button></div>
      </form></section>`;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', event => {
      if (event.target === overlay || event.target.closest('[data-admin-issue-close]')) closeAdminDetail();
    });
    overlay.querySelector('#asaIssueAdminForm').addEventListener('submit', saveAdminReview);
  }

  function closeAdminDetail() {
    const modal = document.getElementById('asaIssueAdminDetailModal');
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('asa-issue-modal-open');
  }

  async function openAdminDetail(id) {
    const modal = document.getElementById('asaIssueAdminDetailModal');
    modal.querySelector('#asaIssueAdminTitle').textContent = `Issue report #${id}`;
    modal.querySelector('#asaIssueAdminMeta').textContent = 'Loading report details…';
    modal.querySelector('#asaIssueAdminDescription').textContent = '';
    modal.querySelector('#asaIssueAdminScreenshot').hidden = true;
    modal.querySelector('#asaIssueAdminFeedback').textContent = '';
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('asa-issue-modal-open');
    try {
      const response = await fetch(`/api/issue-reports/${encodeURIComponent(id)}`, {
        headers: token() ? { Authorization: `Bearer ${token()}` } : {}, cache: 'no-store'
      });
      const report = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(report.error || 'Could not load this report.');
      adminCurrentReport = report;
      modal.querySelector('#asaIssueAdminMeta').innerHTML = `
        <div><strong>Issue</strong>${escapeHtml(issueTypeLabel(report.issueType))}</div>
        <div><strong>Submitted</strong>${escapeHtml(formatDate(report.createdAt))}</div>
        <div><strong>Reporter</strong>${escapeHtml(report.reporterName || 'Anonymous')}</div>
        <div><strong>Contact</strong>${escapeHtml(report.reporterEmail || 'Not provided')}</div>
        <div><strong>Role</strong>${escapeHtml(report.reporterRole || 'Signed out')}</div>
        <div><strong>Page</strong>${escapeHtml(report.pagePath || '—')}</div>`;
      modal.querySelector('#asaIssueAdminDescription').textContent = report.description || '';
      const itemRef = /^\/items\/(\d+)$/.exec(report.pagePath || '');
      if (itemRef) { const link = document.createElement('a'); link.href = '/admin?itemID=' + encodeURIComponent(itemRef[1]); link.textContent = 'Open item details'; modal.querySelector('#asaIssueAdminDescription').append(document.createElement('br'), link); }
      const image = modal.querySelector('#asaIssueAdminScreenshot');
      if (typeof report.screenshotData === 'string' && /^data:image\/(?:png|jpeg|webp);base64,/.test(report.screenshotData)) {
        image.src = report.screenshotData;
        image.hidden = false;
      }
      modal.querySelector('#asaIssueAdminStatus').value = report.status || 'new';
      modal.querySelector('#asaIssueAdminNote').value = report.adminNote || '';
    } catch (error) {
      modal.querySelector('#asaIssueAdminMeta').textContent = error.message || 'Could not load this report.';
    }
  }

  async function saveAdminReview(event) {
    event.preventDefault();
    if (!adminCurrentReport) return;
    const modal = document.getElementById('asaIssueAdminDetailModal');
    const save = modal.querySelector('#asaIssueAdminSave');
    const feedback = modal.querySelector('#asaIssueAdminFeedback');
    save.disabled = true;
    feedback.textContent = 'Saving…';
    feedback.classList.remove('error');
    try {
      const response = await fetch(`/api/issue-reports/${encodeURIComponent(adminCurrentReport.issueReportID)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...(token() ? { Authorization: `Bearer ${token()}` } : {}) },
        body: JSON.stringify({
          status: modal.querySelector('#asaIssueAdminStatus').value,
          adminNote: modal.querySelector('#asaIssueAdminNote').value
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not save the review.');
      feedback.textContent = 'Review saved.';
      await loadAdminReports();
    } catch (error) {
      feedback.textContent = error.message || 'Could not save the review.';
      feedback.classList.add('error');
    } finally {
      save.disabled = false;
    }
  }

  function bindAdminQueue() {
    if (!isAdminPage() || document.body.dataset.issueReportsBound === 'true') return;
    document.body.dataset.issueReportsBound = 'true';
    makeAdminDetailModal();
    document.querySelector('[data-refresh-issue-reports]')?.addEventListener('click', loadAdminReports);
    document.getElementById('issueReportsTableBody')?.addEventListener('click', event => {
      const button = event.target.closest('[data-view-issue-report]');
      if (button) openAdminDetail(button.dataset.viewIssueReport);
    });
  }

  function init() {
    addStyles();
    makeModal();
    addDropdownLink();
    bindAdminQueue();
    document.addEventListener('click', event => {
      const trigger = event.target.closest('[data-open-issue-report]');
      if (!trigger || trigger.closest('#headerProfileDropdown, .profile-dropdown')) return;
      event.preventDefault();
      openModal();
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      closeAdminDetail();
      if (document.getElementById('asaIssueReportModal')?.classList.contains('is-open')) closeModal();
    });
    const params = new URLSearchParams(location.search);
    if (params.get('report') === '1') openModal();
    const observer = new MutationObserver(() => {
      addDropdownLink();
      bindAdminQueue();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  window.ASAIssueReports = { init, loadAdminReports, isAdminPage };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
