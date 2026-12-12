(() => {
  const isResolved = item => Boolean(item.resolvedAt) || String(item.itemStatus || '').toLowerCase() === 'resolved';
  const isAdmin = () => !!document.querySelector('admin-header');
  let requestInProgress = null;

  function ensureArchivePage() {
    if (document.getElementById('page-archive')) return;
    const dashboard = document.getElementById('page-dashboard');
    if (!dashboard) return;
    const page = document.createElement('section');
    page.className = 'page';
    page.id = 'page-archive';
    page.innerHTML = `
      <div class="home-container archive-container">
        <div class="dir-header">
          <h1>Archive</h1>
          <p>Resolved items are kept here for reference. They no longer appear in active item lists.</p>
        </div>
        <div class="section-header archive-section-header">
          <h2>Resolved Items</h2>
          <span class="archive-count" id="archiveCount">0 items</span>
        </div>
        <div class="items-grid" id="archiveItemsGrid" aria-live="polite"></div>
      </div>`;
    dashboard.parentNode.insertBefore(page, dashboard.nextSibling);

    if (!document.getElementById('asaArchiveStyles')) {
      const style = document.createElement('style');
      style.id = 'asaArchiveStyles';
      style.textContent = `
        .archive-container{padding-bottom:40px}
        .archive-section-header{margin-top:28px}
        .archive-count{display:inline-flex;align-items:center;border-radius:999px;padding:6px 12px;background:#e7f4eb;color:#14532d;font-size:12px;font-weight:700}
        .archive-item-card .card-img-wrap{position:relative}
        .archive-item-card .archive-status-badge{left:10px;right:auto;top:10px;background:#e7f4eb;color:#14532d;border:1px solid #b8dfc4}
        .archive-item-card .archive-media-placeholder{height:100%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#e7f4eb,#d4edda);color:#14532d;font-size:42px}
        .archive-item-card .card-desc{overflow-wrap:anywhere}
        @media(max-width:640px){.archive-container{padding-bottom:24px}.archive-section-header{margin-top:20px}}
      `;
      document.head.appendChild(style);
    }
  }

  function ensureArchiveNavigation() {
    const header = document.querySelector('admin-header, student-header, staff-header');
    if (!header) return;
    const admin = isAdmin();
    const desktopId = admin ? 'anav-archive' : 'snav-archive';
    const mobileId = admin ? 'amnav-archive' : 'smnav-archive';
    const desktopNav = header.querySelector('.main-nav');
    const mobileNav = header.querySelector('#mobileNav');
    const desktopAnchor = admin
      ? (header.querySelector('#anav-issue-reports') || header.querySelector('#anav-chat') || header.querySelector('#anav-found'))
      : (header.querySelector('#snav-chat') || header.querySelector('#snav-found'));
    const mobileAnchor = admin
      ? (header.querySelector('#amnav-issue-reports') || header.querySelector('#amnav-chat') || header.querySelector('#amnav-found'))
      : (header.querySelector('#smnav-chat') || header.querySelector('#smnav-found'));

    if (desktopNav && !desktopNav.querySelector(`#${desktopId}`)) {
      desktopAnchor?.insertAdjacentHTML('afterend', `<button type="button" class="nav-item" id="${desktopId}" onclick="showPage('archive')"><i class="fa-solid fa-box-archive" style="width:16px" aria-hidden="true"></i>Archive</button>`);
      if (!desktopAnchor) desktopNav.insertAdjacentHTML('beforeend', `<button type="button" class="nav-item" id="${desktopId}" onclick="showPage('archive')"><i class="fa-solid fa-box-archive" style="width:16px" aria-hidden="true"></i>Archive</button>`);
    }
    if (mobileNav && !mobileNav.querySelector(`#${mobileId}`)) {
      mobileAnchor?.insertAdjacentHTML('afterend', `<button type="button" class="mnav-item" id="${mobileId}" onclick="showPage('archive');closeMobileNav()"><i class="fa-solid fa-box-archive" style="width:16px" aria-hidden="true"></i>Archive</button>`);
      if (!mobileAnchor) mobileNav.insertAdjacentHTML('beforeend', `<button type="button" class="mnav-item" id="${mobileId}" onclick="showPage('archive');closeMobileNav()"><i class="fa-solid fa-box-archive" style="width:16px" aria-hidden="true"></i>Archive</button>`);
    }
  }

  function makeArchiveCard(item) {
    const type = String(item.itemType || 'lost').toLowerCase();
    const isLost = type === 'lost';
    const title = item.title || 'Untitled item';
    const category = item.categoryName || item.category || 'General';
    const location = item.locationName || item.location || item.locationDetail || 'Campus';
    const rawDate = item.createdAt || item.dateOccured;
    const resolvedDate = item.resolvedAt || rawDate;
    const date = resolvedDate && !Number.isNaN(new Date(resolvedDate).getTime()) ? window.asaFormatDate(resolvedDate) : '';
    const card = document.createElement('article');
    card.className = 'item-card archive-item-card';
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `View archived ${type} item: ${title}`);
    Object.assign(card.dataset, {
      itemId: item.itemID || '',
      itemStatus: isResolved(item) ? 'resolved' : (item.itemStatus || ''),
      resolvedAt: item.resolvedAt || '',
      reportCode: item.reportCode || '',
      reporterName: item.reporterName || item.userName || 'Former member',
      title,
      cat: category,
      desc: item.description || '',
      loc: location,
      date: rawDate ? window.asaFormatDateTime(rawDate) : '',
      type,
      photo: item.locationPhoto || '',
      itemPhoto: item.itemPhotoData || ''
    });

    const imageWrap = document.createElement('div');
    imageWrap.className = 'card-img-wrap';
    const photo = isLost ? item.itemPhotoData : item.locationPhoto;
    if (photo) {
      const image = document.createElement('img');
      image.src = photo;
      image.alt = isLost ? `${title} photo` : `${location} photo`;
      imageWrap.appendChild(image);
    } else {
      const placeholder = document.createElement('div');
      placeholder.className = 'archive-media-placeholder';
      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-box-open';
      icon.setAttribute('aria-hidden', 'true');
      placeholder.appendChild(icon);
      imageWrap.appendChild(placeholder);
    }
    const badge = document.createElement('span');
    badge.className = 'badge badge-claimed archive-status-badge';
    badge.textContent = `${type.toUpperCase()} - RESOLVED`;
    imageWrap.appendChild(badge);

    const info = document.createElement('div');
    info.className = 'card-info';
    const heading = document.createElement('h3');
    heading.textContent = title;
    const categoryTag = document.createElement('span');
    categoryTag.className = 'category-tag';
    categoryTag.textContent = category;
    const description = document.createElement('p');
    description.className = 'card-desc';
    const fullDescription = item.description || 'No description provided.';
    description.textContent = fullDescription.length > 80 ? `${fullDescription.slice(0, 80)}...` : fullDescription;
    const footer = document.createElement('div');
    footer.className = 'card-footer-row';
    const place = document.createElement('span');
    place.textContent = location;
    const view = document.createElement('span');
    view.className = 'view-link';
    view.textContent = 'VIEW DETAILS';
    footer.append(place, view);
    info.append(heading, categoryTag, description, footer);
    if (date) {
      const resolvedDate = document.createElement('p');
      resolvedDate.className = 'report-attribution';
      resolvedDate.textContent = item.resolvedAt ? `Resolved ${date}` : `Reported ${date}`;
      info.appendChild(resolvedDate);
    }
    const attribution = document.createElement('p');
    attribution.className = 'report-attribution';
    const code = document.createElement('strong');
    code.textContent = item.reportCode || (typeof window.reportCode === 'function' ? window.reportCode(item) : `ID ${item.itemID || ''}`);
    attribution.append(code, document.createTextNode(` · Posted by ${item.reporterName || item.userName || 'Former member'}`));
    info.appendChild(attribution);
    card.append(imageWrap, info);

    const openDetails = () => {
      if (isAdmin() && typeof window.openAdminItemModal === 'function') window.openAdminItemModal({ ...item, itemStatus: 'resolved', category: item.category || item.categoryName, location: item.location || item.locationName });
      else if (typeof window.openItemModal === 'function') window.openItemModal(card);
    };
    card.addEventListener('click', openDetails);
    card.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openDetails();
      }
    });
    return card;
  }

  function render(items) {
    ensureArchivePage();
    const grid = document.getElementById('archiveItemsGrid');
    const count = document.getElementById('archiveCount');
    if (!grid || !count) return;
    const archived = (Array.isArray(items) ? items : []).filter(isResolved);
    count.textContent = `${archived.length} ${archived.length === 1 ? 'item' : 'items'}`;
    grid.replaceChildren();
    if (!archived.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.style.gridColumn = '1 / -1';
      empty.innerHTML = '<i class="fa-solid fa-box-archive" aria-hidden="true" style="font-size:36px;color:#9ca3af;margin-bottom:14px"></i><h3>No resolved items yet</h3><p>Items marked as resolved will appear here.</p>';
      grid.appendChild(empty);
      return;
    }
    archived.forEach(item => grid.appendChild(makeArchiveCard(item)));
  }

  async function load() {
    if (requestInProgress) return requestInProgress;
    requestInProgress = (async () => {
      const data = await ItemsAPI.archive();
      render(data);
      return data;
    })();
    try { return await requestInProgress; }
    catch (error) {
      const grid = document.getElementById('archiveItemsGrid');
      if (grid) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.style.gridColumn = '1 / -1';
        empty.innerHTML = '<h3>Archive could not be loaded</h3><p>Please try again in a moment.</p>';
        grid.replaceChildren(empty);
      }
      console.error('Could not load Archive:', error);
      return [];
    } finally {
      requestInProgress = null;
    }
  }

  window.ASAArchive = { render, load };
  ensureArchivePage();
  const originalShowPage = window.showPage;
  if (typeof originalShowPage === 'function') {
    window.showPage = function(page, ...args) {
      const result = originalShowPage.call(this, page, ...args);
      if (page === 'archive') load();
      return result;
    };
  }
  document.addEventListener('DOMContentLoaded', ensureArchiveNavigation);
  window.addEventListener('asa:realtime', event => {
    if (document.getElementById('page-archive')?.classList.contains('active') && ['items-changed', 'claims-changed', 'admin-data-changed'].includes(event.detail?.type)) load();
  });
})();
