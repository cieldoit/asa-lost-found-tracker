(function () {
  'use strict';
  function ensureReminderStyle() {
    if (document.getElementById('asaWelcomeReminderStyle')) return;
    const style = document.createElement('style');
    style.id = 'asaWelcomeReminderStyle';
    style.textContent = '.welcome-text .asa-responsibility-reminder{display:grid;grid-template-columns:28px minmax(0,1fr);align-items:start;gap:10px;max-width:720px;margin:12px 0 0!important;padding:10px 14px;border:1px solid #f1d56b;border-left:4px solid #f9dc07;border-radius:12px;background:#fffbea;box-shadow:0 4px 14px rgba(122,94,0,.08);color:#344054!important;font-size:13px!important;font-weight:500;line-height:1.55;white-space:normal!important}.asa-responsibility-reminder-icon{display:grid;place-items:center;width:28px;height:28px;border-radius:9px;background:#f9dc07;color:#154d23;font-size:13px}.asa-responsibility-reminder-copy strong{color:#154d23;font-weight:700}@media(max-width:600px){.welcome-text .asa-responsibility-reminder{width:100%;max-width:none;padding:9px 11px;font-size:12px!important;gap:8px}}';
    document.head.appendChild(style);
  }
  function updateHomeReminder() {
    const banner = document.querySelector('.welcome-banner');
    const heading = banner?.querySelector('.welcome-text h1');
    const message = banner?.querySelector('.welcome-text p');
    if (!heading || !message) return;
    ensureReminderStyle();
    const username = heading.querySelector('#welcomeName');
    const adminBadge = heading.querySelector('.admin-badge');
    heading.textContent = 'Keep your belongings safe.';
    if (username) { username.textContent = ''; username.hidden = true; heading.appendChild(username); }
    if (adminBadge) heading.appendChild(adminBadge);
    message.classList.add('asa-responsibility-reminder');
    message.setAttribute('role', 'note');
    message.innerHTML = '<i class="fa-solid fa-bell asa-responsibility-reminder-icon" aria-hidden="true"></i><span class="asa-responsibility-reminder-copy">To help prevent loss, keep your belongings with you at all times and do not leave them unattended.<br><strong>After one year, unclaimed found items may be reviewed for donation.</strong></span>';
  }
  function showLoginReminder() {
    if (sessionStorage.getItem('asa_show_responsibility_notice') !== '1') return;
    sessionStorage.removeItem('asa_show_responsibility_notice');
    const overlay = document.createElement('div');
    overlay.className = 'asa-responsibility-overlay';
    overlay.innerHTML = `
      <section class="asa-responsibility-dialog" role="dialog" aria-modal="true" aria-labelledby="asaResponsibilityTitle" tabindex="-1">
        <div class="asa-responsibility-icon" aria-hidden="true"><i class="fa-solid fa-bell"></i></div>
        <h2 id="asaResponsibilityTitle">REMINDERS</h2>
        <ul class="asa-responsibility-list">
          <li class="asa-reminder-highlight"><strong>To avoid losing your belongings, keep them with you at all times and do not leave them unattended.</strong></li>
          <li>If the lost or found item is cash by itself, not a wallet, do not post it. Contact the admins directly through Chat.</li>
          <li>Found cash left unclaimed for two years may be reviewed by admins for donation.</li>
          <li>Other found items left unclaimed for one year may be reviewed by admins for donation.</li>
          <li><strong>IDs and confidential documents:</strong> Show only the name needed to identify the item. Cover the photo and all other details, including ID or document numbers, date of birth, address, signature, issue or expiry dates, QR codes, and barcodes. Hide any account, medical, financial, or contact information on other confidential documents.</li>
          <li><strong>Debit and credit cards:</strong> Avoid posting card images. If an image is necessary, cover the full card number, expiry date, CVV/CVC, cardholder name, account number, signature, magnetic stripe, and any QR code or barcode. Never share a PIN or one-time code.</li>
        </ul>
        <button type="button" class="asa-responsibility-close">Understood</button>
      </section>`;
    const style = document.createElement('style');
    style.textContent = '.asa-responsibility-overlay{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:20px;background:rgba(15,23,42,.56);backdrop-filter:blur(3px)}.asa-responsibility-dialog{width:min(100%,520px);max-height:calc(100dvh - 40px);overflow-y:auto;overscroll-behavior:contain;scroll-behavior:auto;padding:clamp(20px,4vw,30px);border:1px solid #dfe7e2;border-radius:20px;background:#fff;color:#111827;box-shadow:0 24px 64px rgba(15,23,42,.25);font-family:Poppins,Arial,sans-serif}.asa-responsibility-icon{width:46px;height:46px;display:grid;place-items:center;border-radius:14px;background:#e8f5ed;color:#1a5c2a}.asa-responsibility-dialog h2{margin:18px 0 0;font-size:22px;line-height:1.3;letter-spacing:.02em}.asa-responsibility-list{display:grid;gap:10px;margin:16px 0 0;padding:0;list-style:none}.asa-responsibility-list li{position:relative;padding:12px 14px 12px 36px;border:1px solid #e5e7eb;border-radius:12px;background:#fff;color:#475569;font-size:14px;line-height:1.55}.asa-responsibility-list li::before{position:absolute;top:19px;left:15px;width:7px;height:7px;border-radius:50%;background:#1a5c2a;content:""}.asa-responsibility-list .asa-reminder-highlight{border-color:#f9dc07;background:#fff8d1;color:#154d23;box-shadow:0 2px 10px rgba(122,94,0,.08)}.asa-responsibility-list .asa-reminder-highlight strong{font-weight:700}.asa-responsibility-close{width:100%;min-height:46px;margin-top:18px;border:0;border-radius:10px;background:#1a5c2a;color:#fff;font:600 14px Poppins,Arial,sans-serif;cursor:pointer}.asa-responsibility-close:focus-visible{outline:3px solid #f9dc07;outline-offset:3px}@media(max-width:480px){.asa-responsibility-overlay{padding:12px}.asa-responsibility-dialog{max-height:calc(100dvh - 24px);padding:18px;border-radius:16px}.asa-responsibility-dialog h2{font-size:20px}.asa-responsibility-list{gap:8px;margin-top:13px}.asa-responsibility-list li{padding:10px 11px 10px 31px;font-size:13px}.asa-responsibility-list li::before{top:16px;left:12px}}';
    document.head.appendChild(style);
    document.body.appendChild(overlay);
    const dialog = overlay.querySelector('.asa-responsibility-dialog');
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeydown = event => {
      if (event.key === 'Escape') close();
    };
    const close = () => {
      overlay.remove();
      style.remove();
      document.body.style.overflow = previousBodyOverflow;
      document.removeEventListener('keydown', onKeydown);
    };
    overlay.querySelector('.asa-responsibility-close').addEventListener('click', close);
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    document.addEventListener('keydown', onKeydown);
    dialog.scrollTop = 0;
    dialog.focus({ preventScroll: true });
  }
  document.addEventListener('DOMContentLoaded', () => { updateHomeReminder(); showLoginReminder(); });
})();
