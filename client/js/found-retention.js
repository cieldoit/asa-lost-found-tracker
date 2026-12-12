(function (root) {
  'use strict';
  function details(item) {
    if (!item || String(item.itemType || '').toLowerCase() !== 'found' || ['claimed', 'rejected', 'deleted'].includes(String(item.itemStatus || '').toLowerCase())) return null;
    const reportedAt = item.createdAt || item.dateOccured;
    if (!reportedAt) return null;
    const reportDate = new Date(reportedAt);
    if (Number.isNaN(reportDate.getTime())) return null;
    const deadline = new Date(reportDate);
    deadline.setUTCFullYear(deadline.getUTCFullYear() + 1);
    const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' }).format(deadline);
    const remaining = Math.ceil((deadline.getTime() - Date.now()) / 86400000);
    if (remaining <= 0) return { className: 'found-retention-due', text: 'One-year claim period ended · awaiting admin review', label: 'Claim period ended', sublabel: 'Admin review' };
    return {
      className: 'found-retention-active',
      text: 'Claim within ' + remaining + ' day' + (remaining === 1 ? '' : 's') + ' · by ' + dateLabel,
      label: 'Claim within ' + remaining + ' day' + (remaining === 1 ? '' : 's'),
      sublabel: 'by ' + dateLabel
    };
  }
  function badgeMarkup(item) {
    const type = String(item?.itemType || '').toLowerCase() === 'found' ? 'FOUND' : 'LOST';
    const status = String(item?.itemStatus || 'pending').trim().toLowerCase();
    const statusLabel = status.replace(/[^a-z0-9 -]/g, '').toUpperCase() || 'PENDING';
    const tone = status === 'pending' ? 'pending' : ['approved', 'claimed', 'resolved'].includes(status) ? 'complete' : 'alert';
    const entry = details(item);
    const retention = entry
      ? '<span class="found-retention-badge ' + entry.className + '" title="' + entry.text + '" aria-label="' + entry.text + '"><span><i class="fa-regular fa-clock" aria-hidden="true"></i> ' + entry.label + '</span><small>' + entry.sublabel + '</small></span>'
      : '';
    return '<div class="item-card-top-badges"><span class="item-card-type-status item-card-status-' + tone + '">' + type + ' - ' + statusLabel + '</span>' + retention + '</div>';
  }
  if (root.document) {
    const style = root.document.createElement('style');
    style.textContent = '.item-card-top-badges{position:absolute;z-index:2;top:10px;left:10px;right:10px;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;pointer-events:none}.card-img-wrap .item-card-top-badges .badge{position:static;top:auto;left:auto;right:auto}.item-card-type-status{display:inline-flex;align-items:center;flex:0 0 auto;padding:4px 8px;border:1px solid transparent;border-radius:20px;font-size:9px;font-weight:800;line-height:1.25;letter-spacing:.025em;white-space:nowrap;box-shadow:0 1px 3px #17203312}.item-card-status-pending{background:#fff8d1;color:#5c5000;border-color:#f9dc07}.item-card-status-complete{background:#e8f5ed;color:#176332;border-color:#b7dfc4}.item-card-status-alert{background:#fff0ee;color:#b42318;border-color:#ffc9c2}.found-retention-badge{display:flex;flex:0 1 auto;flex-direction:column;align-items:flex-start;min-width:0;max-width:52%;padding:4px 7px;border:1px solid #f9dc07;border-radius:8px;background:#fffbe6;color:#5c5000;font-size:9px;font-weight:700;line-height:1.25;box-shadow:0 1px 3px #17203312}.found-retention-badge>span{display:flex;align-items:center;gap:4px}.found-retention-badge i{flex:none}.found-retention-badge small{margin-left:15px;font-size:8px;font-weight:600;line-height:1.2;color:#786700}.found-retention-due{background:#fff0b3;border-color:#e3b500;color:#694900}.found-retention-due small{color:#694900}@media(max-width:380px){.item-card-type-status{font-size:8px;padding:4px 6px}.found-retention-badge{font-size:8px;padding:4px 5px}.found-retention-badge small{font-size:7px}}';
    root.document.head.appendChild(style);
  }
  root.FoundRetention = { details, badgeMarkup };
})(typeof window === 'undefined' ? globalThis : window);
