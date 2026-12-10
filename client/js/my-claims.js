(function (root) {
  'use strict';
  const pageId = 'page-claims';
  const reviewUrl = root.ASA_JOTFORM_REVIEW_URL || '';

  function ensurePage() {
    let page = document.getElementById(pageId);
    if (page) return page;
    page = document.createElement('section');
    page.id = pageId;
    page.className = 'page';
    page.innerHTML = '<main class="home-container asa-claims-page"><header class="asa-claims-heading"><div><h1>My Claims</h1><p>Check claim decisions, pickup details, and confirm when you have retrieved an item.</p></div><button type="button" class="asa-claims-refresh">Refresh</button></header><div class="asa-claims-list" role="status">Loading your claims…</div></main>';
    const footer = document.querySelector('.bottom-bar');
    if (footer?.parentElement) footer.parentElement.insertBefore(page, footer);
    else document.body.appendChild(page);
    page.querySelector('.asa-claims-refresh').addEventListener('click', loadClaims);
    return page;
  }

  function injectNavigation() {
    document.querySelectorAll('student-header, staff-header').forEach(header => {
      const main = header.querySelector('.main-nav');
      if (main && !main.querySelector('#snav-claims')) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'nav-item';
        button.id = 'snav-claims';
        button.innerHTML = '<i class="fa-solid fa-clipboard-check" aria-hidden="true"></i> My Claims';
        button.addEventListener('click', () => root.showPage('claims'));
        const chatButton = main.querySelector('#snav-chat');
        if (chatButton) main.insertBefore(button, chatButton);
        else main.appendChild(button);
      }
      const mobile = header.querySelector('#mobileNav');
      if (mobile && !mobile.querySelector('#smnav-claims')) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'mnav-item';
        button.id = 'smnav-claims';
        button.innerHTML = '<i class="fa-solid fa-clipboard-check" aria-hidden="true"></i> My Claims';
        button.addEventListener('click', () => { root.showPage('claims'); root.closeMobileNav?.(); });
        const chatButton = mobile.querySelector('#smnav-chat');
        if (chatButton) mobile.insertBefore(button, chatButton);
        else mobile.appendChild(button);
      }
    });
  }

  function addText(parent, tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text || '';
    parent.appendChild(node);
    return node;
  }

  function renderReviewAction(card, claim) {
    const area = document.createElement('div');
    area.className = 'asa-claim-review';
    if (reviewUrl) {
      let valid = false;
      try {
        const url = new URL(reviewUrl);
        valid = url.protocol === 'https:' && ['form.jotform.com', 'www.jotform.com'].includes(url.hostname);
      } catch { /* Keep the temporary placeholder state for an invalid or missing URL. */ }
      if (valid) {
        const link = document.createElement('a');
        link.href = reviewUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = 'asa-claim-review-link';
        link.textContent = 'Review your experience';
        area.appendChild(link);
      }
    }
    if (!area.childElementCount) addText(area, 'p', 'asa-claim-review-placeholder', 'Pickup confirmed. The Jotform review form link will be available soon.');
    card.appendChild(area);
  }

  async function loadClaims() {
    const page = ensurePage();
    const list = page.querySelector('.asa-claims-list');
    list.textContent = 'Loading your claims…';
    try {
      const claims = await root.ClaimsAPI.getMyClaims();
      list.replaceChildren();
      if (!claims.length) {
        addText(list, 'p', 'asa-claims-empty', 'You have not submitted any claims yet.');
        return;
      }
      claims.forEach(claim => {
        const card = document.createElement('article');
        card.className = 'asa-claim-card';
        const heading = document.createElement('div');
        heading.className = 'asa-claim-card-heading';
        addText(heading, 'h2', '', claim.itemTitle || 'Reported item');
        addText(heading, 'span', 'asa-claim-status status-' + String(claim.claimStatus || 'pending').toLowerCase(), String(claim.claimStatus || 'pending').replace(/_/g, ' '));
        card.appendChild(heading);
        addText(card, 'p', 'asa-claim-type', String(claim.itemType || 'item').toUpperCase() + ' CLAIM · #' + claim.claimID);
        addText(card, 'p', 'asa-claim-description', claim.description || 'No item description provided.');
        const pickup = claim.pickupLocation || 'Pickup location will be provided after approval.';
        addText(card, 'p', 'asa-claim-detail', 'Pickup location: ' + pickup);
        if (claim.pickupSchedule) addText(card, 'p', 'asa-claim-detail', 'Pickup schedule: ' + claim.pickupSchedule);
        if (claim.adminNote) addText(card, 'p', 'asa-claim-detail', 'Administrator note: ' + claim.adminNote);
        if (claim.claimStatus === 'approved' && !claim.retrievedAt) {
          const confirm = document.createElement('button');
          confirm.type = 'button';
          confirm.className = 'asa-claim-confirm';
          confirm.textContent = 'I picked this item up';
          confirm.addEventListener('click', async () => {
            if (!root.confirm('Confirm that you have physically retrieved this item?')) return;
            confirm.disabled = true;
            confirm.textContent = 'Saving confirmation…';
            try {
              await root.ClaimsAPI.confirmPickup(claim.claimID);
              await loadClaims();
            } catch (error) {
              confirm.disabled = false;
              confirm.textContent = 'I picked this item up';
              root.showToast?.('error', 'Pickup confirmation failed', error.message || 'Please try again.');
            }
          });
          card.appendChild(confirm);
        } else if (claim.retrievedAt) {
          addText(card, 'p', 'asa-claim-confirmed', 'Pickup confirmed on ' + new Date(claim.retrievedAt).toLocaleDateString());
          if (claim.claimStatus === 'approved') renderReviewAction(card, claim);
        }
        list.appendChild(card);
      });
    } catch (error) {
      list.textContent = error.message || 'Could not load your claims. Please refresh and try again.';
    }
  }

  function stylePage() {
    if (document.getElementById('asaMyClaimsStyles')) return;
    const style = document.createElement('style');
    style.id = 'asaMyClaimsStyles';
    style.textContent = '.asa-claims-page{max-width:1200px}.asa-claims-heading{display:flex;align-items:center;justify-content:space-between;gap:18px;margin:0 0 24px}.asa-claims-heading h1{margin:0;color:#111827;font-size:clamp(24px,3vw,34px)}.asa-claims-heading p{margin:7px 0 0;color:#64748b}.asa-claims-refresh,.asa-claim-confirm,.asa-claim-review-link{min-height:42px;padding:10px 16px;border:1px solid #1a5c2a;border-radius:9px;background:#1a5c2a;color:#fff;font:600 14px Poppins,Arial,sans-serif;text-decoration:none;cursor:pointer}.asa-claims-list{display:grid;gap:14px}.asa-claim-card{padding:22px;border:1px solid #e0e6eb;border-radius:16px;background:#fff;box-shadow:0 3px 12px #0f172a0c}.asa-claim-card-heading{display:flex;align-items:center;justify-content:space-between;gap:14px}.asa-claim-card h2{margin:0;font-size:19px;color:#111827}.asa-claim-status{padding:5px 10px;border-radius:999px;background:#f1f5f9;color:#334155;font-size:12px;font-weight:700;text-transform:capitalize}.status-approved{background:#e8f5ed;color:#166534}.status-rejected{background:#fee2e2;color:#991b1b}.status-pending{background:#fff7dc;color:#875900}.asa-claim-type,.asa-claim-description,.asa-claim-detail,.asa-claim-confirmed,.asa-claim-review-placeholder{color:#64748b;line-height:1.6}.asa-claim-description{margin:10px 0}.asa-claim-type{font-size:12px;font-weight:700;letter-spacing:.04em}.asa-claim-confirm{margin-top:8px}.asa-claim-confirm:disabled{opacity:.65;cursor:wait}.asa-claim-review{margin-top:14px}.asa-claim-review-placeholder{margin:0;font-size:13px}.asa-claims-empty{padding:36px;border:1px dashed #cbd5e1;border-radius:14px;text-align:center;color:#64748b}.asa-claim-review-link{display:inline-flex;align-items:center}@media(max-width:600px){.asa-claims-heading{align-items:flex-start;flex-direction:column}.asa-claim-card{padding:17px}.asa-claim-card-heading{align-items:flex-start;flex-direction:column}}';
    document.head.appendChild(style);
  }

  root.asaEnsureMyClaimsPage = ensurePage;
  root.asaLoadMyClaimsPage = loadClaims;
  document.addEventListener('DOMContentLoaded', () => { stylePage(); injectNavigation(); });
})();
