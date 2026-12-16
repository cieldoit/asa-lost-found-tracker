(() => {
  const lists = [...document.querySelectorAll('[data-admin-location-list]')];
  if (!lists.length) return;

  const apiBase = window.API_BASE || window.ASA_API_BASE || `${window.location.origin}/api`;
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
  const preferredOrder = [
    'Office of Student Welfare and Engagements (OSWE)',
    'Office of Campus Safety and Security Services (OCSSS)',
    'Guard House (Main Gate)',
    'Guard House (Green Gate)',
    'Caraga State University Library HERO Learning Commons'
  ];

  fetch(`${apiBase}/pickup-locations`, { cache: 'no-store' })
    .then(async response => {
      const rows = await response.json();
      if (!response.ok) throw new Error(rows.error || 'Could not load pickup locations.');
      return rows;
    })
    .then(rows => {
      const order = new Map(preferredOrder.map((name, index) => [name, index]));
      const locations = (Array.isArray(rows) ? rows : []).slice().sort((a, b) => {
        const aName = a.storageName || a.building || '';
        const bName = b.storageName || b.building || '';
        return (order.get(aName) ?? Number.MAX_SAFE_INTEGER) - (order.get(bName) ?? Number.MAX_SAFE_INTEGER)
          || aName.localeCompare(bName);
      });

      lists.forEach(list => {
        if (!locations.length) {
          list.innerHTML = '<p class="admin-location-loading">No admin pickup locations are currently listed.</p>';
          return;
        }

        list.innerHTML = locations.map(location => {
          const name = String(location.storageName || location.building || '').trim();
          const directions = String(location.building || '').trim();
          return `<article class="admin-location-entry"><h4>${escapeHtml(name)}</h4>${directions && directions !== name ? `<p>${escapeHtml(directions)}</p>` : ''}</article>`;
        }).join('');
      });
    })
    .catch(() => lists.forEach(list => {
      list.innerHTML = '<p class="admin-location-loading">Admin pickup locations could not be loaded right now.</p>';
    }));
})();
