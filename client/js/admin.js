// ==============================================================
// FULL JAVASCRIPT IMPLEMENTATION – photo upload removed from found report
// ==============================================================
const DEFAULT_LOCATIONS = ["Guard House","Overpass","CSU Milk Processing Facility","CED Building","CHED Caraga Regional Office","Gasoline Station","Food Tech. Building","Food Innovation Center","Agro-Workshop/ CAA TESDA","Tissue Culture Laboratory","CAA Building","Green House","H.E.R.O Learning Commons","S & T Building","Hostel Building (e.i Clinic Office)","Executive House","Diagnostic Laboratory","Farm Mechanization Center","New Administration Building","Old Administration Building","Oval","ORGMS Office/ Bookstore","Annex 3/ Senior High School","University Gymnasium & Cultural Center","Physical Fitness Office","Old CAS Building","Kinaadman Building","CEIT Annex Building","Hiraya Building","Hinang Building","Chapel","Eco-Lodge","Old Farm Mechanization Center","Old Gents' Dormitory","Pig Pens","Native Chicken House","OATC","Vermi House/ Nursery/ Poultry","Botanical Garden","COFES Annex","Annex 2 Building","DOST Building","COFES Building","COFES Classroom/ Hostel","New Gents' Dormitory","Micoriza Office","Wood Workshop/ Tech Voc Building","Rooting Recovery Facility","New Ladies' Dormitory"];
const DEFAULT_PICKUP_LOCATIONS = ['Office of Student Welfare and Engagements (OSWE)','Office of Campus Safety and Security Services (OCSSS)','Guard House (Main Gate)','Guard House (Green Gate)','Caraga State University Library HERO Learning Commons'];
const DEFAULT_CATEGORIES = ["Electronics","Clothing","Accessories","Documents","Books","Keys","Others"];
const ADMIN_API_BASE = window.API_BASE || window.ASA_API_BASE || `${window.location.origin}/api`;
const token = window.Auth?.getToken?.() || localStorage.getItem("asa_token") || localStorage.getItem("token");
const role = window.Auth?.getRole?.() || localStorage.getItem("asa_role") || localStorage.getItem("role");
const isAdminRole = String(role || "").toLowerCase() === "admin";

if (!token || !isAdminRole) {
  alert("Admin access only.");
  window.location.href = "/login/login.html";
}

let adminSessionReady = false;

let categories = [...DEFAULT_CATEGORIES];
let locations  = [...DEFAULT_LOCATIONS];
let pickupLocations = [...DEFAULT_PICKUP_LOCATIONS];
let categoryIdByName = Object.fromEntries(DEFAULT_CATEGORIES.map((name, index) => [name, index + 1]));
let locationIdByName = {};
let pickupLocationIdByName = {};
let pickupLocationDirections = {};
let buildingPhotos = {};
let pendingDeleteCard = null;
let currentModalCard  = null;
let pendingTagDelete  = null;
let currentAdminUser = null;
let adminItemsCache = [];
const ADMIN_ITEMS_CACHE_KEY = 'asa_admin_items_cache';
let currentAdminModalItem = null;
let pendingAdminItemID = new URLSearchParams(window.location.search).get('itemID');

function showToast(type, title, message) {
  const container = document.getElementById('toast-container');
  const icons = { success:'<i class="fa-solid fa-circle-check"></i>', error:'<i class="fa-solid fa-circle-xmark"></i>', warning:'<i class="fa-solid fa-triangle-exclamation"></i>', info:'<i class="fa-solid fa-circle-info"></i>' };
  const toast = document.createElement('div'); toast.className = `toast toast-${type}`;
  toast.innerHTML = `<div class="toast-icon">${icons[type]||icons.info}</div><div class="toast-body"><div class="toast-title">${ASAHtml.escape(title)}</div><div class="toast-msg">${ASAHtml.escape(message)}</div></div><button class="toast-close" onclick="dismissToast(this.parentElement)"><i class="fa-solid fa-xmark"></i></button><div class="toast-progress"></div>`;
  container.appendChild(toast); setTimeout(() => dismissToast(toast), 4200);
}
function dismissToast(toast) { if(toast && toast.parentElement) { toast.style.animation = 'toastOut .3s ease forwards'; setTimeout(() => toast.remove(), 300); } }
function showErr(id, msg) { const el = document.getElementById(id); if(el) { el.textContent = msg; el.style.display = 'block'; } }
function clearErr(id) { const el = document.getElementById(id); if(el) el.style.display = 'none'; }
function setFieldError(inputId, errId, msg) { document.getElementById(inputId)?.classList.add('error'); showErr(errId, msg); }
function clearFieldError(inputId, errId) { document.getElementById(inputId)?.classList.remove('error'); clearErr(errId); }
function escapeAdminHtml(value) { return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch])); }
function populateSelect(selectId, items) { const sel = document.getElementById(selectId); if(!sel) return; const cur = sel.value; sel.innerHTML = `<option value="">Select…</option>` + items.map(i => `<option value="${escapeAdminHtml(i)}">${escapeAdminHtml(i)}</option>`).join(''); if(cur && items.includes(cur)) sel.value = cur; }
function formatPickupLocation(name) {
  const directions = pickupLocationDirections[name];
  return directions && directions !== name ? name + ' - ' + directions : name;
}
function populateAllSelects() {
  ['lostCat','foundCat'].forEach(id => populateSelect(id, categories));
  ['lostCatFilter','foundCatFilter'].forEach(id => {
    const sel = document.getElementById(id);
    if (sel) sel.innerHTML = '<option value="">All Categories</option>' + categories.map(c => `<option value="${escapeAdminHtml(c)}">${escapeAdminHtml(c)}</option>`).join('');
  });
  ['lostLoc','foundLoc'].forEach(id => {
    const sel = document.getElementById(id);
    if (sel) sel.innerHTML = '<option value="">Select Location</option>' + locations.map(l => `<option value="${escapeAdminHtml(l)}">${escapeAdminHtml(l)}</option>`).join('');
  });
  const pickup = document.getElementById('foundPickup');
  if (pickup) {
    const cur = pickup.value;
    pickup.innerHTML = '<option value="">Where is the item kept now</option>' + pickupLocations.map(name => `<option value="${escapeAdminHtml(name)}">${escapeAdminHtml(formatPickupLocation(name))}</option>`).join('');
    if (cur && pickupLocations.includes(cur)) pickup.value = cur;
  }
  updateFoundPickupPreview();
}
async function loadAdminMeta() {
  try {
    const [dbCategories, dbLocations, dbPickupLocations] = await Promise.all([MetaAPI.getCategories(), MetaAPI.getLocations(), MetaAPI.getPickupLocations()]);
    if (Array.isArray(dbCategories)) {
      categories = dbCategories.map(c => c.categoryName);
      categoryIdByName = Object.fromEntries(dbCategories.map(c => [c.categoryName, c.categoryID]));
    }
    if (Array.isArray(dbLocations)) {
      locations = dbLocations.map(l => l.storageName || l.building).filter(Boolean);
      locationIdByName = Object.fromEntries(dbLocations.map(l => [l.storageName || l.building, l.locationID]).filter(([name]) => !!name));
    }
    if (Array.isArray(dbPickupLocations)) {
      pickupLocations = dbPickupLocations.map(l => l.storageName || l.building).filter(Boolean);
      pickupLocationIdByName = Object.fromEntries(dbPickupLocations.map(l => [l.storageName || l.building, l.locationID]).filter(([name]) => !!name));
      pickupLocationDirections = Object.fromEntries(dbPickupLocations.map(location => [location.storageName || location.building, location.building]).filter(([name, directions]) => !!name && !!directions));
      buildingPhotos = Object.fromEntries(dbPickupLocations.map(l => [l.storageName || l.building, l.photoData]).filter(([name, photo]) => !!name && !!photo));
    }
    populateAllSelects();
  } catch (err) {
    console.warn('Could not load admin metadata:', err.message);
  }
}
function buildTagEditor(editorId, dataArr, onUpdate) {
  const editor = document.getElementById(editorId);
  if(!editor) return;
  editor.innerHTML = '';
  dataArr.forEach((item,i) => {
    const chip = document.createElement('span');
    chip.className = 'tag-chip';
    chip.innerHTML = `${escapeAdminHtml(item)} <button class="tag-chip-remove" data-index="${i}" title="Remove">×</button>`;
    chip.querySelector('button').addEventListener('click', () => {
      confirmRemoveTag(dataArr, i, editorId, onUpdate);
    });
    editor.appendChild(chip);
  });
  const input = document.createElement('input');
  input.className = 'tag-input';
  input.placeholder = 'Add new…';
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = input.value.trim();
      if (val && !dataArr.includes(val)) {
        if (editorId === 'locTagsEditor') {
          input.value = '';
          saveAdminLocation(val);
          return;
        }
        if (editorId === 'pickupLocTagsEditor') {
          input.value = '';
          saveAdminPickupLocation(val);
          return;
        }
        dataArr.push(val);
        buildTagEditor(editorId, dataArr, onUpdate);
        onUpdate();
        showToast('success', 'Added!', `"${val}" added.`);
      } else if (dataArr.includes(val)) showToast('warning', 'Duplicate', `"${val}" exists`);
      input.value='';
    }
    if (e.key === 'Backspace' && !input.value && dataArr.length) {
      const lastIndex = dataArr.length - 1;
      confirmRemoveTag(dataArr, lastIndex, editorId, onUpdate);
    }
  });
  editor.appendChild(input);
}
async function saveAdminLocation(storageName) {
  try {
    const res = await fetch(`${ADMIN_API_BASE}/locations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ storageName })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not save the location.');
    await loadAdminMeta();
    buildTagEditor('locTagsEditor', locations, populateAllSelects);
    buildTagEditor('pickupLocTagsEditor', pickupLocations, populateAllSelects);
    buildBuildingGrid();
    showToast('success', 'Location Saved', `"${storageName}" is now available across the system.`);
  } catch (err) {
    showToast('error', 'Location Not Saved', err.message);
  }
}
async function saveAdminPickupLocation(storageName) {
  try {
    const res = await fetch(`${ADMIN_API_BASE}/pickup-locations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ storageName })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not save the pick-up location.');
    await loadAdminMeta();
    buildTagEditor('locTagsEditor', locations, populateAllSelects);
    buildTagEditor('pickupLocTagsEditor', pickupLocations, populateAllSelects);
    buildBuildingGrid();
    showToast('success', 'Pick-Up Location Saved', `"${storageName}" is now available across the system.`);
  } catch (err) {
    showToast('error', 'Pick-Up Location Not Saved', err.message);
  }
}
function confirmRemoveTag(arr, index, editorId, onUpdate) {
  pendingTagDelete = { arr, index, editorId, onUpdate };
  const itemName = arr[index];
  document.getElementById('tagDeleteMsg').textContent = ['locTagsEditor', 'pickupLocTagsEditor'].includes(editorId)
    ? `Remove "${itemName}" from new location choices? Existing item records will keep their saved location.`
    : `Are you sure you want to remove "${itemName}"? This cannot be undone.`;
  document.getElementById('tagDeletePopup').classList.add('active');
}
function closeTagDeletePopup() { document.getElementById('tagDeletePopup').classList.remove('active'); pendingTagDelete = null; }
async function executeTagDelete() {
  if (pendingTagDelete) {
    const { arr, index, editorId, onUpdate } = pendingTagDelete;
    const removed = arr.splice(index, 1)[0];
    if (editorId === 'locTagsEditor' || editorId === 'pickupLocTagsEditor') {
      const isPickup = editorId === 'pickupLocTagsEditor';
      const locationID = (isPickup ? pickupLocationIdByName : locationIdByName)[removed];
      const endpoint = isPickup ? 'pickup-locations' : 'locations';
      try {
        if (!locationID) throw new Error('Could not find this location in the shared list. Refresh and try again.');
        const res = await fetch(`${ADMIN_API_BASE}/${endpoint}/${encodeURIComponent(locationID)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not remove the location.');
        await loadAdminMeta();
        buildTagEditor('locTagsEditor', locations, populateAllSelects);
        buildTagEditor('pickupLocTagsEditor', pickupLocations, populateAllSelects);
        buildBuildingGrid();
        showToast('info', isPickup ? 'Pick-Up Location Removed' : 'Location Removed', `"${removed}" was removed from new location choices across the system.`);
      } catch (err) {
        await loadAdminMeta();
        buildTagEditor('locTagsEditor', locations, populateAllSelects);
        buildTagEditor('pickupLocTagsEditor', pickupLocations, populateAllSelects);
        showToast('error', isPickup ? 'Pick-Up Location Not Removed' : 'Location Not Removed', err.message);
      }
      closeTagDeletePopup();
      return;
    }
    buildTagEditor(editorId, arr, onUpdate);
    onUpdate();
    showToast('info', 'Removed', `"${removed}" removed successfully.`);
  }
  closeTagDeletePopup();
}
function previewImage(input, areaId) { const area = document.getElementById(areaId); if(input.files && input.files[0] && area) { const reader = new FileReader(); reader.onload = e => { area.innerHTML = `<div class="img-preview-wrap"><img src="${e.target.result}" alt="Preview"><button class="img-remove-btn" onclick="removePreview('${areaId}','${input.id}')" title="Remove"><i class="fa-solid fa-xmark"></i></button></div>`; }; reader.readAsDataURL(input.files[0]); } }
function removePreview(areaId, inputId) { const area = document.getElementById(areaId); if(area) area.innerHTML = `<div class="img-upload-area" onclick="document.getElementById('${inputId}').click()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="36" height="36"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9l4-4 4 4 4-4 4 4"/><path d="M3 15l4 4 4-4 4 4 4-4"/></svg><p><strong>Drop photos here</strong><br>or click to browse</p><input type="file" id="${inputId}" accept="image/*" style="display:none" onchange="previewImage(this,'${areaId}')"></div>`; }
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
function syncPreviewTitle() { const val = document.getElementById('lostTitle')?.value.trim(); const prev = document.getElementById('lostPreviewTitle'); if(prev) prev.textContent = val || 'Item Title'; }
async function submitLostItem() {
  const finishSubmission = ReportSubmissionGuard.begin(submitLostItem, '#page-report-lost .btn-submit, #page-report-lost button[onclick*="submitLostItem"]');
  if (!finishSubmission) return;
  const title = document.getElementById('lostTitle').value.trim();
  const description = document.getElementById('lostDesc').value.trim();
  const categoryID = categoryIdByName[document.getElementById('lostCat').value];
  const locationDetail = document.getElementById('lostLoc').value;

  if (!title || !description || !categoryID || !locationDetail) {
    showToast('error', 'Incomplete', 'Fill all required fields');
    finishSubmission();
    return;
  }

  try {
    const data = await ItemsAPI.report({
      title, description,
      dateOccured: window.asaLocalDateInputValue(),
      itemType: 'lost', categoryID, locationID: null, locationDetail,
      itemPhotoData: await getLostItemPhotoData()
    });
    document.getElementById('lostTitle').value = '';
    document.getElementById('lostDesc').value = '';
    document.getElementById('lostCat').value = '';
    document.getElementById('lostLoc').value = '';
    document.getElementById('lostReporterName').value = '';
    document.getElementById('lostReporterRole').value = '';
    if (data.alreadySubmitted) showToast('info', 'Already submitted', 'This report was already submitted once. Report ID: ' + data.reportCode + '.');
    else showReportSuccess('lost', title, data.reportCode);
    await Promise.allSettled([loadAdminStats(), loadAdminItems(), loadAdminNotifications()]);
  } catch (err) {
    console.error('POST LOST ERROR:', err);
    if (err.code === 'REPORT_SUBMISSION_IN_PROGRESS') showToast('info', 'Submission in progress', err.message);
    else showToast('error', 'Post Failed', err.message);
  } finally {
    finishSubmission();
  }
}
async function submitFoundItem() {
  const finishSubmission = ReportSubmissionGuard.begin(submitFoundItem, '#page-report-found .btn-submit, #page-report-found button[onclick*="submitFoundItem"]');
  if (!finishSubmission) return;
  const finderName = document.getElementById('foundFinderName').value.trim();
  const finderContact = document.getElementById('foundFinderContact').value.trim();
  const title = document.getElementById('foundTitle').value.trim();
  const description = document.getElementById('foundDesc').value.trim();
  const categoryID = categoryIdByName[document.getElementById('foundCat').value];
  const foundLocation = document.getElementById('foundLoc').value;
  const pickupLocation = document.getElementById('foundPickup').value;
  const locationID = pickupLocationIdByName[pickupLocation] || null;

  if (!title || !description || !categoryID || !foundLocation || !pickupLocation || !finderName || !finderContact) {
    showToast('error', 'Incomplete', 'Fill all required fields');
    finishSubmission();
    return;
  }

  try {
    const data = await ItemsAPI.report({
      title, description,
      dateOccured: window.asaLocalDateInputValue(),
      itemType: 'found', finderName, finderContact, categoryID, locationID,
      locationDetail: foundLocation,
      itemPhotoData: await readImageInputData('foundImgInput') || getPreviewImageData('foundImgArea')
    });
    document.getElementById('foundFinderName').value = '';
    document.getElementById('foundFinderContact').value = '';
    document.getElementById('foundTitle').value = '';
    document.getElementById('foundDesc').value = '';
    document.getElementById('foundCat').value = '';
    document.getElementById('foundLoc').value = '';
    document.getElementById('foundPickup').value = '';
    if (document.querySelector('#foundImgArea .img-preview-wrap')) removePreview('foundImgArea','foundImgInput');
    updateFoundPickupPreview();
    if (data.alreadySubmitted) showToast('info', 'Already submitted', 'This report was already submitted once. Report ID: ' + data.reportCode + '.');
    else showReportSuccess('found', title, data.reportCode);
    await Promise.allSettled([loadAdminStats(), loadAdminItems(), loadAdminNotifications()]);
  } catch (err) {
    console.error('POST FOUND ERROR:', err);
    if (err.code === 'REPORT_SUBMISSION_IN_PROGRESS') showToast('info', 'Submission in progress', err.message);
    else showToast('error', 'Post Failed', err.message);
  } finally {
    finishSubmission();
  }
}
async function resolveItem(btn) {
  const card = btn.closest('.item-card');
  if (!card) return;
  const itemID = card.dataset.itemId;
  const title  = card.dataset.title || 'Item';
  btn.disabled = true;
  btn.textContent = 'Resolving…';
  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/items/${itemID}/resolve`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Server error');
    card.querySelectorAll('.badge').forEach(b => {
      if (b.classList.contains('badge-pending') || b.textContent.trim() === 'PENDING') {
        b.textContent = 'RESOLVED'; b.classList.remove('badge-pending'); b.classList.add('badge-claimed');
      }
    });
    card.dataset.itemStatus = 'resolved';
    card.dataset.resolvedAt = new Date().toISOString();
    btn.textContent = 'Resolved'; btn.style.opacity = '0.5';
    await Promise.all([loadAdminItems(), loadAdminStats()]);
    showToast('success', 'Resolved', `"${title}" marked as resolved.`);
    showAdminFeedbackQr({ itemID: card.dataset.itemId, itemType: card.dataset.type, title, itemStatus: 'resolved', reportCode: card.dataset.reportCode });
    if (typeof loadAdminNotifications === 'function') await loadAdminNotifications();
    return true;
  } catch (err) {
    showToast('error', 'Error', 'Could not resolve item.'); btn.disabled = false; btn.textContent = 'Resolve';
    return false;
  }
}

function confirmDelete(btn) { pendingDeleteCard = btn.closest('.item-card'); document.getElementById('deletePopup').classList.add('active'); }
function closeDeletePopup() { document.getElementById('deletePopup').classList.remove('active'); pendingDeleteCard = null; }
async function executeDelete() {
  if (!pendingDeleteCard) { closeDeletePopup(); return; }
  const itemID = pendingDeleteCard.dataset.itemId;
  const title  = pendingDeleteCard.dataset.title || 'Item';
  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/items/${itemID}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Server error');
    pendingDeleteCard.remove();
    showToast('info', 'Deleted', `"${title}" has been removed.`);
    if (typeof loadAdminStats === 'function') await loadAdminStats();
    if (typeof loadAdminNotifications === 'function') await loadAdminNotifications();
  } catch (err) {
    showToast('error', 'Error', 'Could not delete item.');
  }
  closeDeletePopup();
}

let adminMyPosts = [];

function ensureAdminMyPostsPage() {
  let page = document.getElementById('page-my-posts');
  const isNested = page?.parentElement?.closest?.('.page');
  if (!page || isNested || page.parentElement !== document.body) {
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
    '<div class="dir-header"><h1>My Posts</h1><p>Manage the lost and found items posted from this admin account.</p></div>',
    '<div class="dir-controls">',
    '<div class="search-bar"><i class="fa-solid fa-magnifying-glass"></i><input type="text" placeholder="Search my posts..." id="adminMyPostsSearch" oninput="filterAdminMyPosts()"></div>',
    '<select class="filter-select" id="adminMyPostsTypeFilter" onchange="filterAdminMyPosts()"><option value="">All Posts</option><option value="lost">Lost Posts</option><option value="found">Found Posts</option></select>',
    '<button class="btn-report-lost" type="button" onclick="showPage(\'post\')"><i class="fa-solid fa-circle-plus"></i> New Post</button>',
    '</div>',
    '<div class="items-grid" id="adminMyPostsGrid"><div class="empty-state" style="grid-column:1/-1"><h3>Loading your posts...</h3><p>Checking the database for your admin reports.</p></div></div>',
    '</div>'
  ].join('');
  return page;
}

async function loadAdminMyPosts() {
  ensureAdminMyPostActionStyles();
  const page = ensureAdminMyPostsPage();
  const grid = page?.querySelector('#adminMyPostsGrid');
  if (!grid) return;
  grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>Loading your posts...</h3><p>Checking the database for your admin reports.</p></div>';
  try {
    const posts = await ItemsAPI.getMyPosts();
    adminMyPosts = Array.isArray(posts) ? posts : [];
    renderAdminMyPosts(adminMyPosts);
  } catch (err) {
    console.error('ADMIN MY POSTS ERROR:', err);
    const adminUserID = getCurrentAdminUserID();
    adminMyPosts = adminItemsCache.filter(item => adminUserID && String(item.userID || '') === adminUserID);
    renderAdminMyPosts(adminMyPosts);
    if (!adminMyPosts.length) showToast('error', 'My Posts Error', err.message || 'Could not load admin posts.');
  }
}

function getCurrentAdminUserID() {
  const parts = String(token || '').split('.');
  if (parts.length < 2) return '';
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    return String(payload.userID || payload.id || '').trim();
  } catch (err) {
    return '';
  }
}

function renderAdminMyPosts(posts) {
  const grid = document.getElementById('adminMyPostsGrid');
  if (!grid) return;
  const list = Array.isArray(posts) ? posts : [];
  grid.innerHTML = '';
  if (!list.length) {
    grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>No Posts Yet</h3><p>Items posted by this admin account will appear here.</p></div>';
    return;
  }
  list.forEach(item => {
    const card = buildAdminItemCard(item);
    attachAdminMyPostActions(card, item);
    grid.appendChild(card);
  });
}


function attachAdminMyPostActions(card, item) {
  if (!card || !item?.itemID) return;
  const wrap = card.querySelector('.card-img-wrap') || card;
  if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
  const actions = document.createElement('div');
  actions.className = 'my-post-card-actions';
  actions.innerHTML = '<button type="button" class="my-post-icon-btn edit" title="Edit post" aria-label="Edit post"><i class="fa-solid fa-pen-to-square"></i></button><button type="button" class="my-post-icon-btn delete" title="Delete post" aria-label="Delete post"><i class="fa-solid fa-trash"></i></button>';
  actions.querySelector('.edit')?.addEventListener('click', event => {
    event.stopPropagation();
    openAdminMyPostEditModal(item);
  });
  actions.querySelector('.delete')?.addEventListener('click', event => {
    event.stopPropagation();
    deleteAdminMyPost(item);
  });
  wrap.appendChild(actions);
}

function ensureAdminMyPostActionStyles() {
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

function ensureAdminMyPostEditModal() {
  ensureAdminMyPostActionStyles();
  let overlay = document.getElementById('myPostEditOverlay');
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.id = 'myPostEditOverlay';
  overlay.className = 'my-post-edit-overlay';
  overlay.innerHTML = '<div class="my-post-edit-dialog" role="dialog" aria-modal="true"><h2>Edit Post</h2><p>Update the details saved for this post.</p><input type="hidden" id="myPostEditID"><label for="myPostEditTitleInput">Item Title</label><input type="text" id="myPostEditTitleInput" maxlength="120"><label for="myPostEditDescInput">Description</label><textarea id="myPostEditDescInput" maxlength="2000"></textarea><div class="my-post-edit-actions"><button type="button" class="my-post-edit-cancel" onclick="closeAdminMyPostEditModal()">Cancel</button><button type="button" class="my-post-edit-save" onclick="saveAdminMyPostEdit()">Save Changes</button></div></div>';
  overlay.addEventListener('click', event => { if (event.target === overlay) closeAdminMyPostEditModal(); });
  document.body.appendChild(overlay);
  return overlay;
}

function openAdminMyPostEditModal(item) {
  const overlay = ensureAdminMyPostEditModal();
  document.getElementById('myPostEditID').value = item.itemID || '';
  document.getElementById('myPostEditTitleInput').value = item.title || '';
  document.getElementById('myPostEditDescInput').value = item.description || '';
  overlay.classList.add('active');
}

function closeAdminMyPostEditModal() {
  document.getElementById('myPostEditOverlay')?.classList.remove('active');
}

async function saveAdminMyPostEdit() {
  const itemID = document.getElementById('myPostEditID')?.value;
  const title = document.getElementById('myPostEditTitleInput')?.value.trim();
  const description = document.getElementById('myPostEditDescInput')?.value.trim();
  if (!itemID || !title || !description) {
    showToast('warning', 'Missing Details', 'Please enter both a title and description.');
    return;
  }
  try {
    await ItemsAPI.updateMyPost(itemID, { title, description });
    closeAdminMyPostEditModal();
    showToast('success', 'Post Updated', 'Your post was updated in the database.');
    await loadAdminMyPosts();
    await loadAdminItems();
    await loadAdminStats();
  } catch (err) {
    showToast('error', 'Update Failed', err.message || 'Could not update your post.');
  }
}

function ensureAdminMyPostDeleteModal() {
  ensureAdminMyPostActionStyles();
  let overlay = document.getElementById('myPostDeleteOverlay');
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.id = 'myPostDeleteOverlay';
  overlay.className = 'my-post-delete-overlay';
  overlay.innerHTML = '<div class="my-post-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="myPostDeleteTitle"><div class="my-post-delete-icon"><i class="fa-solid fa-trash"></i></div><h2 id="myPostDeleteTitle">Delete this post<i class="fa-solid fa-check" aria-hidden="true"></i></h2><p id="myPostDeleteMessage">This post will be removed from the database. This action cannot be undone.</p><input type="hidden" id="myPostDeleteID"><div class="my-post-delete-actions"><button type="button" class="my-post-delete-cancel" onclick="closeAdminMyPostDeleteModal()">Cancel</button><button type="button" class="my-post-delete-confirm" onclick="confirmAdminMyPostDelete()">Delete Post</button></div></div>';
  overlay.addEventListener('click', event => {
    if (event.target === overlay) closeAdminMyPostDeleteModal();
  });
  document.body.appendChild(overlay);
  return overlay;
}

function openAdminMyPostDeleteModal(item) {
  const overlay = ensureAdminMyPostDeleteModal();
  document.getElementById('myPostDeleteID').value = item.itemID || '';
  const title = item.title || 'this post';
  document.getElementById('myPostDeleteMessage').textContent = `Delete "${title}"? It will be removed from the database and cannot be undone.`;
  overlay.classList.add('active');
}

function closeAdminMyPostDeleteModal() {
  document.getElementById('myPostDeleteOverlay')?.classList.remove('active');
}

async function confirmAdminMyPostDelete() {
  const itemID = document.getElementById('myPostDeleteID')?.value;
  if (!itemID) return;
  try {
    await ItemsAPI.deleteMyPost(itemID);
    closeAdminMyPostDeleteModal();
    showToast('success', 'Post Deleted', 'Your post was removed from the database.');
    await loadAdminMyPosts();
    await loadAdminItems();
    await loadAdminStats();
  } catch (err) {
    showToast('error', 'Delete Failed', err.message || 'Could not delete your post.');
  }
}

async function deleteAdminMyPost(item) {
  if (!item?.itemID) return;
  openAdminMyPostDeleteModal(item);
}

function filterAdminMyPosts() {
  const term = (document.getElementById('adminMyPostsSearch')?.value || '').trim().toLowerCase();
  const type = document.getElementById('adminMyPostsTypeFilter')?.value || '';
  const filtered = adminMyPosts.filter(item => {
    const itemType = String(item.itemType || '').toLowerCase();
    const matchesType = !type || itemType === type;
    const haystack = [item.title, item.description, item.category, item.categoryName, item.location, item.locationName, item.locationDetail, item.itemStatus].join(' ').toLowerCase();
    return matchesType && haystack.includes(term);
  });
  renderAdminMyPosts(filtered);
}

function openItemModal(card) {
  currentModalCard = card;
  const type = card.dataset.type;
  const title = card.dataset.title;
  const cat = card.dataset.cat;
  const desc = card.dataset.desc;
  const loc = card.dataset.loc;
  const date = card.dataset.date;
  const reporterName = card.dataset.reporterName || '—';
  const reporterRole = card.dataset.reporterRole || '—';

  const imgSec = document.getElementById('modalImgSec');
  imgSec.closest('.modal-content-layout')?.classList.toggle('found-details', type === 'found');
  const cardImgDiv = card.querySelector('.card-img-wrap > div');
  imgSec.innerHTML = cardImgDiv ? `<div style="height:300px;border-radius:12px;overflow:hidden">${cardImgDiv.outerHTML}</div>` : '';

  document.getElementById('modalTypeBadge').textContent = type.toUpperCase();
  document.getElementById('modalTypeBadge').className = `badge badge-${type}`;
  const status = card.dataset.itemStatus || card.dataset.status || 'pending';
  document.getElementById('modalStatusBadge').textContent = (status === 'pending' || status === 'approved' ? 'ACTIVE' : String(status).toUpperCase());
  document.getElementById('modalStatusBadge').className = `badge badge-${status === 'claimed' || status === 'resolved' ? 'claimed' : status}`;
  showReportHeader(card.dataset);
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalCat').innerHTML = `<span class="category-tag">${ASAHtml.escape(cat)}</span>`;
  document.getElementById('modalLoc').textContent = `Location: ${loc}`;
  document.getElementById('modalDate').textContent = `Date: ${date}`;
  document.getElementById('modalDesc').textContent = desc;

  document.getElementById('modalReporterName').textContent = reporterName;
  document.getElementById('modalReporterRole').textContent = `(${reporterRole})`;

  const buildingPhotoContainer = document.getElementById('modalBuildingPhoto');
  const buildingImg = document.getElementById('modalBuildingImg');
  if (type === 'found' && buildingPhotos[loc]) {
    buildingImg.src = buildingPhotos[loc];
    labelStoragePhoto(buildingImg);
    buildingPhotoContainer.style.display = 'block';
  } else {
    buildingPhotoContainer.style.display = 'none';
  }

  document.getElementById('itemModal').classList.add('active');
}
function closeItemModal() { document.getElementById('itemModal').classList.remove('active'); currentModalCard = null; currentAdminModalItem = null; }

function showAdminFeedbackQr(item) {
  const modal = document.getElementById('adminFeedbackQrModal');
  const body = document.getElementById('adminFeedbackQrBody');
  if (!modal || !body) return;
  body.replaceChildren();
  let code = item.reportCode;
  if (!code && item.itemID && typeof reportCode === 'function') code = reportCode(item);

  let formUrl = window.ASA_JOTFORM_REVIEW_URL || 'https://form.jotform.com/263439118624056';
  try {
    const url = new URL(formUrl);
    if (url.protocol !== 'https:' || !['form.jotform.com', 'www.jotform.com'].includes(url.hostname)) throw new Error('Invalid feedback form URL');
    if (code) url.searchParams.set('q2_textbox0', String(code));
    formUrl = url.toString();
  } catch { formUrl = 'https://form.jotform.com/263439118624056'; }

  const heading = document.createElement('h2');
  heading.id = 'adminFeedbackQrTitle';
  heading.textContent = 'Claimant feedback';
  const instruction = document.createElement('p');
  instruction.textContent = 'Show this QR code to the claimant and invite them to submit the feedback form.';
  const report = document.createElement('p');
  report.className = 'admin-feedback-qr-report';
  report.textContent = code ? `Report ID: ${code}` : 'Report ID unavailable';

  const image = document.createElement('img');
  image.className = 'admin-feedback-qr-image';
  image.alt = code ? `Jotform feedback QR code for Report ID ${code}` : 'Jotform feedback QR code';
  image.loading = 'eager';
  let qrTimeout;
  const showQrFallback = () => {
    clearTimeout(qrTimeout);
    image.onerror = null;
    image.onload = null;
    image.hidden = true;
    if (!body.isConnected || !body.contains(image)) return;
    const fallback = document.createElement('p');
    fallback.className = 'admin-feedback-qr-fallback';
    fallback.textContent = 'The QR image could not load. Use the feedback form link instead.';
    body.insertBefore(fallback, link);
  };
  image.onerror = showQrFallback;
  image.onload = () => clearTimeout(qrTimeout);
  const link = document.createElement('a');
  link.href = formUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className = 'admin-feedback-qr-link';
  link.textContent = 'Open feedback form';
  body.append(heading, instruction, report, image, link);
  qrTimeout = setTimeout(showQrFallback, 12000);
  image.src = 'https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=' + encodeURIComponent(formUrl);

  modal.hidden = false;
  document.getElementById('adminFeedbackQrClose')?.focus();
}

function closeAdminFeedbackQr() {
  const modal = document.getElementById('adminFeedbackQrModal');
  if (modal) modal.hidden = true;
}

async function resolveFromModal() {
  if (currentModalCard) {
    const btn = currentModalCard.querySelector('.btn-card-resolve');
    if (!btn || !(await resolveItem(btn))) return;
    document.getElementById('modalStatusBadge').textContent = 'RESOLVED';
    document.getElementById('modalStatusBadge').classList.remove('badge-pending');
    document.getElementById('modalStatusBadge').classList.add('badge-claimed');
    return;
  }

  const itemID = currentAdminModalItem?.itemID;
  if (!itemID) return;

  try {
    await fetch(`${ADMIN_API_BASE}/admin/items/${itemID}/resolve`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` }
    }).then(res => {
      if (!res.ok) throw new Error('Resolve failed');
      return res.json();
    });

    currentAdminModalItem.itemStatus = 'resolved';
    currentAdminModalItem.resolvedAt = currentAdminModalItem.resolvedAt || new Date().toISOString();
    document.getElementById('modalStatusBadge').textContent = 'RESOLVED';
    document.getElementById('modalStatusBadge').classList.remove('badge-pending');
    document.getElementById('modalStatusBadge').classList.add('badge-claimed');
    showAdminFeedbackQr(currentAdminModalItem);
    showToast('success', 'Resolved', `"${currentAdminModalItem.title || 'Item'}" marked as resolved.`);
    await loadAdminStats();
    await loadAdminItems();
    await loadAdminNotifications();
  } catch (err) {
    showToast('error', 'Error', 'Could not resolve item.');
  }
}

async function deleteFromModal() {
  if (currentModalCard) {
    const btn = currentModalCard.querySelector('.btn-card-delete');
    if (btn) confirmDelete(btn);
    closeItemModal();
    return;
  }

  const itemID = currentAdminModalItem?.itemID;
  const title = currentAdminModalItem?.title || 'Item';
  if (!itemID) return;

  try {
    await fetch(`${ADMIN_API_BASE}/admin/items/${itemID}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    }).then(res => {
      if (!res.ok) throw new Error('Delete failed');
      return res.json();
    });

    showToast('info', 'Deleted', `"${title}" has been removed.`);
    closeItemModal();
    await loadAdminStats();
    await loadAdminItems();
    await loadAdminNotifications();
  } catch (err) {
    showToast('error', 'Error', 'Could not delete item.');
  }
}
function filterItems(type) { const query=document.getElementById(`${type}Search`).value.toLowerCase(); const catVal=document.getElementById(`${type}CatFilter`).value.toLowerCase(); document.querySelectorAll(`#${type}ItemsGrid .item-card`).forEach(card=>{ const matchQuery=!query||(card.dataset.title||'').toLowerCase().includes(query)||(card.dataset.desc||'').toLowerCase().includes(query)||(card.dataset.reporterName||'').toLowerCase().includes(query); const matchCat=!catVal||(card.dataset.cat||'').toLowerCase()===catVal; card.style.display=matchQuery&&matchCat?'':'none'; }); }
function filterAllItems() {
  const query = document.getElementById('allItemsSearch')?.value.toLowerCase() || '';
  const type = document.getElementById('allItemsTypeFilter')?.value || '';
  document.querySelectorAll('#allItemsGrid .item-card').forEach(card => {
    const matchQuery = !query
      || (card.dataset.title || '').toLowerCase().includes(query)
      || (card.dataset.desc || '').toLowerCase().includes(query)
      || (card.dataset.reporterName || '').toLowerCase().includes(query);
    const matchType = !type || card.dataset.type === type;
    card.style.display = matchQuery && matchType ? '' : 'none';
  });
}
function switchSettingsTab(tab, btn) { document.querySelectorAll('.settings-section').forEach(s=>s.classList.remove('active')); document.querySelectorAll('.s-nav-btn').forEach(b=>b.classList.remove('active')); document.getElementById(`set-${tab}`)?.classList.add('active'); if(btn) btn.classList.add('active'); }
function submitAccountInfo(e) { submitAdminAccountInfo(e); }
function submitPasswordChange(e) { submitAdminPasswordChange(e); }
async function handleAvatarChange(input) {
  if (!input.files || !input.files[0]) return;
  const file = input.files[0];
  document.getElementById('avatarFileName').textContent = file.name;
  try {
    const profilePhotoData = await readProfileImage(file);
    const userName = `${document.getElementById("accFirstName")?.value.trim() || ""} ${document.getElementById("accLastName")?.value.trim() || ""}`.trim()
      || currentAdminUser?.userName
      || "CCIS Admin";
    const data = await UserAPI.updateProfile({ userName, profilePhotoData });
    currentAdminUser = data.user || { ...currentAdminUser, userName, profilePhotoData };
    renderAdminProfilePhoto(currentAdminUser.profilePhotoData);
    showToast('success', 'Photo Updated', 'Your display picture has been saved.');
  } catch (err) {
    showToast('error', 'Upload Failed', err.message || 'Could not update display picture.');
  }
}
function updateFoundPickupPreview() {
  const loc = document.getElementById('foundPickup')?.value || '';
  const photoBox = document.getElementById('foundPickupPreviewPhoto');
  const nameEl = document.getElementById('foundPickupPreviewName');
  const noteEl = document.getElementById('foundPickupPreviewNote');
  if (!photoBox || !nameEl || !noteEl) return;

  nameEl.textContent = loc || 'Choose a location';
  if (!loc) {
    photoBox.innerHTML = '<i class="fa-solid fa-building"></i>';
    noteEl.textContent = 'Choose a pick-up location to preview the office photo claimants will use as their guide.';
    return;
  }

  if (buildingPhotos[loc]) {
    photoBox.innerHTML = `<img src="${buildingPhotos[loc]}" alt="${ASAHtml.escape(loc)}">`;
    noteEl.textContent = (pickupLocationDirections[loc] && pickupLocationDirections[loc] !== loc ? 'Location: ' + pickupLocationDirections[loc] + '. ' : '') + 'Use this office photo as the visual guide claimants will see for item pick-up.';
  } else {
    photoBox.innerHTML = '<i class="fa-solid fa-building"></i>';
    noteEl.textContent = (pickupLocationDirections[loc] && pickupLocationDirections[loc] !== loc ? 'Location: ' + pickupLocationDirections[loc] + '. ' : '') + 'No photo is saved yet. Add one in Settings > Building Photos so claimants can find the office faster.';
  }
}
function buildBuildingGrid() {
  const grid = document.getElementById('buildingGrid');
  if (!grid) return;
  grid.innerHTML = pickupLocations.map(loc => {
    const safeLoc = escapeHtml(loc);
    const savedPhoto = buildingPhotos[loc];
    return `
      <div class="building-card">
        <button type="button" class="building-photo-wrap" data-location="${safeLoc}" aria-label="Upload photo for ${safeLoc}">
          ${savedPhoto ? `<img src="${savedPhoto}" alt="${safeLoc} photo">` : '<span style="font-size:36px"><i class="fa-solid fa-building"></i></span>'}
          <span class="building-overlay"><i class="fa-solid fa-camera"></i> ${savedPhoto ? 'Change' : 'Add'}</span>
        </button>
        <div class="building-card-info">
          <p>${safeLoc}</p>
          ${pickupLocationDirections[loc] && pickupLocationDirections[loc] !== loc ? `<small style="display:block;color:var(--text-muted);line-height:1.45;margin:4px 0 8px">${escapeHtml(pickupLocationDirections[loc])}</small>` : ''}
          ${savedPhoto ? '<span style="color:green">Photo saved to database</span>' : '<span>No photo</span>'}
        </div>
      </div>
    `;
  }).join('');
}

function triggerBuildingUpload(loc) {
  if (!loc) return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.style.position = 'fixed';
  input.style.left = '-9999px';
  document.body.appendChild(input);
  input.onchange = e => {
    const file = e.target.files[0];
    if (!file) { input.remove(); return; }
    if (file.size > 4 * 1024 * 1024) {
      input.remove();
      showToast('error', 'Too Large', 'Please choose an image under 4MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async ev => {
      try {
        const photoData = ev.target.result;
        const res = await fetch(`${ADMIN_API_BASE}/locations/photo`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ storageName: loc, photoData })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not save photo.');
        buildingPhotos[loc] = data.photoData || photoData;
        pickupLocationIdByName[loc] = data.locationID || pickupLocationIdByName[loc];
        buildBuildingGrid();
        updateBuildingThumbnails();
        updateFoundPickupPreview();
        showToast('success', 'Photo Saved', `Photo for "${loc}" was saved to the database.`);
      } catch (err) {
        showToast('error', 'Upload Failed', err.message);
      } finally {
        input.remove();
      }
    };
    reader.readAsDataURL(file);
  };
  input.click();
}
function updateBuildingThumbnails() {
  document.querySelectorAll('#foundItemsGrid .item-card[data-type="found"]').forEach(card => {
    const loc = card.dataset.loc;
    const thumb = card.querySelector('.building-thumb');
    if (thumb && loc) {
      if (buildingPhotos[loc]) {
        thumb.src = buildingPhotos[loc];
        thumb.style.display = 'inline-block';
      } else {
        thumb.src = "data:image/svg+xml,%3Csvg viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='1.5' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M3 21h18M3 7v1a4 4 0 004 4h10a4 4 0 004-4V7M5 21V5a2 2 0 012-2h10a2 2 0 012 2v16'/%3E%3C/svg%3E";
        thumb.style.display = 'inline-block';
      }
    }
  });
}
function syncAdminPageUrl(page) {
  const hashPages = new Set(['lost', 'found', 'archive', 'my-posts', 'claims', 'users', 'appeals', 'chat', 'issue-reports']);
  const target = hashPages.has(page) ? `/admin#${page}` : '/admin';
  if (window.location.pathname + window.location.hash !== target) {
    window.history.replaceState({}, '', target);
  }
}

function hydrateAdminStatsFromCache() {
  try {
    const cached = JSON.parse(localStorage.getItem('asa_admin_stats') || 'null');
    if (!cached) return;
    const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value ?? 0; };
    set('statLost', cached.totalLost);
    set('statFound', cached.totalFound);
    set('statTotal', (cached.totalLost ?? 0) + (cached.totalFound ?? 0));
    set('statResolved', cached.resolvedItems);
    set('statTotalUsers', cached.totalUsers);
    set('statPendingClaims', cached.pendingClaims);
  } catch (err) {
    localStorage.removeItem('asa_admin_stats');
  }
}

function showReportSuccess(itemType, title, reportCode) {
  const itemLabel = itemType === 'lost' ? 'Lost Item' : 'Found Item';
  document.getElementById('successTitle').textContent = `${itemLabel} Submitted!`;
  document.getElementById('successMsg').textContent = `"${title}" was submitted successfully. Report ID: ${reportCode}.`;
  document.getElementById('successPopup').classList.add('active');
}
function closeSuccessPopup() { document.getElementById('successPopup').classList.remove('active'); showPage('dashboard'); }
let currentPage='dashboard';
function showPage(page) {
  if (window.ASAReportGuidance?.intercept(page)) return;
  if (page === 'post') page = 'dashboard';
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  const el=document.getElementById('page-'+page);
  if(el) {
    el.classList.add('active');
    currentPage=page;
  }
  const header = document.querySelector('admin-header');
  addAdminManagementNav(header);
  header?.setActivePage(['report-lost', 'report-found'].includes(page) ? 'dashboard' : page);
  syncAdminPageUrl(page);
  if(window.closeAllDropdowns) window.closeAllDropdowns();
  const mobileNav=document.getElementById('mobileNav');
  if(mobileNav) mobileNav.classList.remove('open');
  if (page === 'claims') loadAdminClaims();
  if (page === 'users') loadAdminUsers();
  if (page === 'appeals') loadAdminAppeals();
  if (page === 'my-posts') loadAdminMyPosts();
  if (page === 'issue-reports') window.ASAIssueReports?.loadAdminReports();
  window.scrollTo({top:0,behavior:'smooth'});
}
function closeAllDropdowns() { const hdr=document.querySelector('admin-header'); if(hdr){ hdr.querySelector('#headerProfileDropdown')?.classList.remove('show'); hdr.querySelector('#headerNotifDropdown')?.classList.remove('show'); } }
function toggleMobileNav() { document.getElementById('mobileNav')?.classList.toggle('open'); }
function closeMobileNav() { document.getElementById('mobileNav')?.classList.remove('open'); }
function adminNavButton(page, iconClass, label, mobile = false) {
  const className = mobile ? 'mnav-item' : 'nav-item';
  const idPrefix = mobile ? 'amnav' : 'anav';
  return `<button class="${className}" id="${idPrefix}-${page}" onclick="showPage('${page}')"><i class="${iconClass}" style="width:16px"></i>${label}</button>`;
}
function addAdminManagementNav(header) {
  if (!header) return;
  const mainNav = header.querySelector('.main-nav');
  const mobileNav = header.querySelector('#mobileNav');
  const desktopAnchor = header.querySelector('#anav-claims') || header.querySelector('#anav-found');
  const mobileAnchor = header.querySelector('#amnav-claims') || header.querySelector('#amnav-found');
  if (!header.querySelector('#anav-claims') && mainNav && desktopAnchor) {
    desktopAnchor.insertAdjacentHTML('afterend', adminNavButton('claims', 'fa-solid fa-clipboard-check', 'Claims'));
  }
  if (!header.querySelector('#amnav-claims') && mobileNav && mobileAnchor) {
    mobileAnchor.insertAdjacentHTML('afterend', adminNavButton('claims', 'fa-solid fa-clipboard-check', 'Claims', true));
  }
  if (!header.querySelector('#anav-chat') && mainNav) {
    const claims = header.querySelector('#anav-claims') || header.querySelector('#anav-found');
    claims?.insertAdjacentHTML('afterend', adminNavButton('chat', 'fa-solid fa-comments', 'Chat').replace('</button>', '<span class="chat-nav-unread" id="adminChatUnreadBadge" hidden></span></button>'));
  }
  if (!header.querySelector('#amnav-chat') && mobileNav) {
    const claims = header.querySelector('#amnav-claims') || header.querySelector('#amnav-found');
    claims?.insertAdjacentHTML('afterend', adminNavButton('chat', 'fa-solid fa-comments', 'Chat', true).replace('</button>', '<span class="chat-nav-unread" id="adminMobileChatUnreadBadge" hidden></span></button>'));
  }
  if (!header.querySelector('#anav-issue-reports') && mainNav) {
    (header.querySelector('#anav-chat') || header.querySelector('#anav-claims') || header.querySelector('#anav-found'))
      ?.insertAdjacentHTML('afterend', adminNavButton('issue-reports', 'fa-solid fa-bug', 'Issue Reports'));
  }
  if (!header.querySelector('#amnav-issue-reports') && mobileNav) {
    (header.querySelector('#amnav-chat') || header.querySelector('#amnav-claims') || header.querySelector('#amnav-found'))
      ?.insertAdjacentHTML('afterend', adminNavButton('issue-reports', 'fa-solid fa-bug', 'Issue Reports', true));
  }
  if (!header.querySelector('#anav-archive') && mainNav) {
    (header.querySelector('#anav-issue-reports') || header.querySelector('#anav-found'))
      ?.insertAdjacentHTML('afterend', adminNavButton('archive', 'fa-solid fa-box-archive', 'Archive'));
  }
  if (!header.querySelector('#amnav-archive') && mobileNav) {
    (header.querySelector('#amnav-issue-reports') || header.querySelector('#amnav-found'))
      ?.insertAdjacentHTML('afterend', adminNavButton('archive', 'fa-solid fa-box-archive', 'Archive', true));
  }
  refreshAdminChatUnread();
}

async function refreshAdminChatUnread() {
  const badges = [document.getElementById('adminChatUnreadBadge'), document.getElementById('adminMobileChatUnreadBadge')].filter(Boolean);
  if (!badges.length || !token) return;
  try {
    const response = await fetch(`${ADMIN_API_BASE}/chat/conversations`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    if (!response.ok) return;
    const conversations = await response.json();
    const unread = conversations.reduce((sum, chat) => sum + Number(chat.unreadCount || 0), 0);
    badges.forEach(badge => { badge.textContent = unread > 99 ? '99+' : String(unread); badge.hidden = unread < 1; });
  } catch { /* Chat remains available if the unread count cannot be refreshed. */ }
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[ch]));
}
function formatNotifDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? window.asaFormatDateTime(date) : "";
}
function splitFullName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { firstName: parts[0] || "", lastName: "" };
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts.at(-1) };
}
function formatAccountUsername(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/@.*$/, "")
    .replace(/[^a-z0-9._]+/g, "_")
    .replace(/[._]{2,}/g, "_")
    .replace(/^[._]+|[._]+$/g, "");
}
function defaultProfileAvatar() {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
}
function renderAdminProfilePhoto(photoData) {
  const content = photoData ? `<img src="${ASAHtml.image(photoData)}" alt="Profile photo">` : defaultProfileAvatar();
  document.querySelectorAll('.profile-avatar, .main-avatar').forEach(el => {
    el.innerHTML = content;
  });
}
function readProfileImage(file) {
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
function populateAdminAccountForm(user) {
  const { firstName, lastName } = splitFullName(user?.userName);
  const username = String(user?.userName || "").trim();
  const usernameFallback = formatAccountUsername(user?.accountUsername || username);

  const firstInput = document.getElementById("accFirstName");
  const lastInput = document.getElementById("accLastName");
  const usernameInput = document.getElementById("accUsername");
  const emailInput = document.getElementById("accEmail");

  if (firstInput) firstInput.value = firstName;
  if (lastInput) lastInput.value = lastName;
  if (usernameInput) usernameInput.value = usernameFallback;
  if (emailInput) emailInput.value = user?.email || "";
}
async function ensureAdminSession() {
  try {
    const me = await UserAPI.getMe();
    if (String(me.role || "").toLowerCase() !== "admin") {
      throw new Error("Admin account required.");
    }

    adminSessionReady = true;
    currentAdminUser = me;
    localStorage.setItem("asa_role", "Admin");
    localStorage.setItem("role", "Admin");
    localStorage.setItem("asa_user", me.userName || "CCIS Admin");
    localStorage.setItem("userName", me.userName || "CCIS Admin");
    document.querySelector('admin-header')?.setUsername(me.userName || "CCIS Admin");
    populateAdminAccountForm(me);
    renderAdminProfilePhoto(me.profilePhotoData);
    return true;
  } catch (err) {
    adminSessionReady = false;
    ["asa_token","asa_role","asa_user","token","role","userName"].forEach(k => localStorage.removeItem(k));
    alert("Admin access only. Please login with an admin account.");
    window.location.href = "/login/login.html";
    return false;
  }
}

// AdminHeader Web Component
class AdminHeader extends HTMLElement {
  connectedCallback() { this.render(); this.initListeners(); }
  render() {
    this.innerHTML = `<div><header class="home-header"><a class="logo-link" href="${window.location.pathname}${window.location.search}${window.location.hash}" aria-label="Refresh current page"><img src="/ASA_logo/Final logo.png" alt="ASA Logo" class="main-logo"></a><nav class="main-nav"><button class="nav-item active" id="anav-dashboard" onclick="showPage('dashboard')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>Home</button><button class="nav-item" id="anav-lost" onclick="showPage('lost')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>Lost Items</button><button class="nav-item" id="anav-found" onclick="showPage('found')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>Found Items</button></nav><div class="header-right"><div class="notif-container"><button class="notif-btn" id="headerNotifBtn" title="Notifications"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><div class="notif-badge-dot hidden" id="headerNotifDot">1</div></button><div class="notif-dropdown" id="headerNotifDropdown"><div class="notif-panel-header"><h3>Notifications</h3><span class="mark-read" id="headerMarkRead">Mark all as read</span></div><div class="notif-list" id="headerNotifList"><div class="notif-item unread"><div class="notif-icon-box admin-bg"><i class="fa-solid fa-shield-halved"></i></div><div class="notif-text"><p><strong>Admin!</strong> Full control over listings.</p><span class="notif-time">Just now</span></div><div class="status-dot"></div></div></div><div class="notif-panel-footer"><button type="button" id="headerSeeAllNotif">See all notifications</button></div></div></div><div class="profile-wrap"><button class="profile-btn" id="headerProfileBtn"><div class="profile-avatar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div><span class="profile-name" id="headerProfileName">CCIS Admin</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="6 9 12 15 18 9"/></svg></button><div class="dropdown-content" id="headerProfileDropdown"><div class="user-info"><div class="pd-name" id="headerDropName">CCIS Admin</div><div class="pd-role">Administrator</div></div><div class="dropdown-divider"></div><a class="dropdown-item" href="/user/profile.html"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg> My Profile</a><a href="/dashboard" class="dropdown-item" onclick="closeAllDropdowns();"><i class="fa-solid fa-chart-line" style="width:16px;color:var(--text-muted)"></i> Dashboard</a><button class="dropdown-item" onclick="showPage('settings');closeAllDropdowns();"><i class="fa-solid fa-gear" style="width:16px;color:var(--text-muted)"></i> Settings</button><a href="/login/login.html" class="dropdown-item logout-item" onclick="window.Auth?.logout?.(); return false;"><i class="fa-solid fa-right-from-bracket" style="width:16px"></i> Log Out</a></div></div><button class="mobile-nav-toggle" onclick="toggleMobileNav()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg></button></div></header><div class="mobile-nav" id="mobileNav"><button class="mnav-item active" id="amnav-dashboard" onclick="showPage('dashboard');closeMobileNav()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>Home</button><a class="mnav-item" href="/user/profile.html"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg> My Profile</a><button class="mnav-item" id="amnav-lost" onclick="showPage('lost');closeMobileNav()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>Lost Items</button><button class="mnav-item" id="amnav-found" onclick="showPage('found');closeMobileNav()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>Found Items</button><button class="mnav-item" onclick="showPage('settings');closeMobileNav()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="12" cy="12" r="3"/><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/></svg>Settings</button></div></div>`;
  }

initListeners() {
  const profileBtn = this.querySelector('#headerProfileBtn');
  const profileDropdown = this.querySelector('#headerProfileDropdown');

  const notifBtn = this.querySelector('#headerNotifBtn');
  const notifDropdown = this.querySelector('#headerNotifDropdown');

  const markReadBtn = this.querySelector('#headerMarkRead');
  const seeAllBtn = this.querySelector('#headerSeeAllNotif');

  if (profileBtn) {
    profileBtn.addEventListener('click', e => {
      e.stopPropagation();
      profileDropdown?.classList.toggle('show');
      notifDropdown?.classList.remove('show');
    });
  }

  if (notifBtn) {
    notifBtn.addEventListener('click', e => {
      e.stopPropagation();
      notifDropdown?.classList.toggle('show');
      profileDropdown?.classList.remove('show');

      if (typeof loadAdminNotifications === 'function') {
        loadAdminNotifications();
      }
    });
  }

  if (markReadBtn) {
    markReadBtn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();

      if (typeof markAllAdminNotificationsRead === 'function') {
        markAllAdminNotificationsRead();
      }
    });
  }

  if (seeAllBtn) {
    seeAllBtn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();

      if (typeof openAdminNotificationsModal === 'function') {
        openAdminNotificationsModal();
      }
    });
  }

  window.addEventListener('click', event => {
    if (!this.contains(event.target)) {
      profileDropdown?.classList.remove('show');
      notifDropdown?.classList.remove('show');
    }
  });
}
  setActivePage(page) { const navPage = ['post','report-lost','report-found'].includes(page) ? 'dashboard' : page; ['dashboard','lost','found','archive','my-posts','claims','users','appeals','chat','issue-reports'].forEach(p=>{ this.querySelector(`#anav-${p}`)?.classList.remove('active'); this.querySelector(`#amnav-${p}`)?.classList.remove('active'); }); this.querySelector(`#anav-${navPage}`)?.classList.add('active'); this.querySelector(`#amnav-${navPage}`)?.classList.add('active'); }
  setUsername(name) { const n1=this.querySelector('#headerProfileName'), n2=this.querySelector('#headerDropName'); if(n1) n1.textContent=name; if(n2) n2.textContent=name; }
  renderNotifications(notifs) {

  const list = this.querySelector('#headerNotifList');
  const dot = this.querySelector('#headerNotifDot');

  if (!list) return;

  // no notifications
  if (!notifs || notifs.length === 0) {

    list.innerHTML = `
      <div style="
        padding:20px;
        text-align:center;
        color:#9ca3af;
        font-size:13px;
      ">
        No notifications yet.
      </div>
    `;

    dot?.classList.add('hidden');
    return;
  }

  // unread count
  const unreadCount = notifs.filter(n => !n.isRead).length;

  if (dot) {
    dot.textContent = unreadCount;
    dot.classList.toggle('hidden', unreadCount === 0);
  }

  // render notifications
  list.innerHTML = notifs.map(n => `

    <div 
      class="notif-item ${n.isRead ? 'read' : 'unread'}"
      onclick="openAdminNotification(${ASAHtml.escape(n.notifID)}, ${ASAHtml.escape(n.itemID || 'null')})"
    >

      <div class="notif-icon-box admin-bg">
        <i class="fa-solid fa-bell"></i>
      </div>

      <div class="notif-text">

        <p>
          ${n.isRead
            ? escapeHtml(n.message)
            : `<strong>${escapeHtml(n.message)}</strong>`
          }
        </p>

        <span class="notif-time">
          ${formatNotifDate(n.createdAt)}
        </span>

      </div>

      ${!n.isRead
        ? '<div class="status-dot"></div>'
        : ''
      }

    </div>

  `).join('');
}

  addNotification(icon, iconClass, title, message) { const list=this.querySelector('#headerNotifList'), dot=this.querySelector('#headerNotifDot'); if(!list) return; const item=document.createElement('div'); item.className='notif-item unread'; item.innerHTML=`<div class="notif-icon-box ${iconClass}">${icon}</div><div class="notif-text"><p><strong>${ASAHtml.escape(title)}</strong> ${ASAHtml.escape(message)}</p><span class="notif-time">Just now</span></div><div class="status-dot"></div>`; list.prepend(item); if(dot) { dot.classList.remove('hidden'); dot.textContent=list.querySelectorAll('.unread').length; } }
}
customElements.define('admin-header', AdminHeader);

function ensureAdminNotificationsModal() {
  let modal = document.getElementById('adminNotifModal');
  if (modal) return modal;

  modal = document.createElement('div');
  modal.className = 'popup-overlay admin-notif-modal';
  modal.id = 'adminNotifModal';
  modal.innerHTML = `
    <div class="admin-notif-dialog">
      <div class="admin-notif-dialog-header">
        <div>
          <h3>All Notifications</h3>
          <p>Updates assigned to this admin account.</p>
        </div>
        <button type="button" class="admin-notif-close" onclick="closeAdminNotificationsModal()" aria-label="Close notifications">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <div class="admin-notif-dialog-actions">
        <button type="button" onclick="markAllAdminNotificationsRead()">Mark all as read</button>
      </div>
      <div class="admin-notif-dialog-list" id="adminNotifModalList"></div>
    </div>
  `;
  modal.addEventListener('click', e => {
    if (e.target === modal) closeAdminNotificationsModal();
  });
  document.body.appendChild(modal);
  return modal;
}

function renderAdminNotificationsModal(notifs) {
  const list = document.getElementById('adminNotifModalList');
  if (!list) return;

  if (!notifs || notifs.length === 0) {
    list.innerHTML = '<div class="admin-notif-empty">No notifications yet.</div>';
    return;
  }

  list.innerHTML = notifs.map(n => `
    <button type="button" class="admin-notif-row ${n.isRead ? 'read' : 'unread'}" onclick="openAdminNotification(${ASAHtml.escape(n.notifID)}, ${ASAHtml.escape(n.itemID || 'null')})">
      <span class="notif-icon-box admin-bg"><i class="fa-solid fa-bell"></i></span>
      <span class="admin-notif-row-text">
        <strong>${escapeHtml(n.message)}</strong>
        <small>${formatNotifDate(n.createdAt)}</small>
      </span>
      ${!n.isRead ? '<span class="status-dot"></span>' : ''}
    </button>
  `).join('');
}

async function refreshAdminNotificationsModal() {
  if (!document.getElementById('adminNotifModal')?.classList.contains('active')) return;
  const notifs = await NotifAPI.getAll();
  renderAdminNotificationsModal(notifs);
}

async function openAdminNotificationsModal() {
  if (!adminSessionReady) return;

  closeAllDropdowns();
  const modal = ensureAdminNotificationsModal();
  const list = modal.querySelector('#adminNotifModalList');
  if (list) list.innerHTML = '<div class="admin-notif-empty">Loading notifications...</div>';
  modal.classList.add('active');

  try {
    const notifs = await NotifAPI.getAll();
    renderAdminNotificationsModal(notifs);
  } catch (err) {
    if (list) list.innerHTML = '<div class="admin-notif-empty">Could not load notifications.</div>';
    console.warn('Could not load all admin notifications:', err.message);
  }
}

function closeAdminNotificationsModal() {
  document.getElementById('adminNotifModal')?.classList.remove('active');
}

async function loadAdminStats() {
  try {


    const res = await fetch(`${ADMIN_API_BASE}/admin/stats`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    


    if (!res.ok) throw new Error("Failed to load stats");

    const stats = await res.json();
    localStorage.setItem('asa_admin_stats', JSON.stringify(stats));


    document.getElementById("statLost").textContent = stats.totalLost ?? 0;
    document.getElementById("statFound").textContent = stats.totalFound ?? 0;

    document.getElementById("statTotal").textContent =
      (stats.totalLost ?? 0) + (stats.totalFound ?? 0);

    document.getElementById("statResolved").textContent =
      stats.resolvedItems ?? 0;

    const statUsers = document.getElementById("statTotalUsers");
    if (statUsers) statUsers.textContent = stats.totalUsers ?? 0;

    const statPendingClaims = document.getElementById("statPendingClaims");
    if (statPendingClaims) statPendingClaims.textContent = stats.pendingClaims ?? 0;

  } catch (err) {
    console.error("ADMIN STATS ERROR:", err);
    showToast("error", "Stats Error", "Could not load admin dashboard stats.");
  }
}
function renderAdminItemsFromData(items, shouldCache = true) {
  const itemList = Array.isArray(items) ? items : [];
  const isResolved = item => Boolean(item.resolvedAt) || String(item.itemStatus || '').toLowerCase() === 'resolved';
  const activeItems = itemList.filter(item => !isResolved(item));
  const archivedItems = itemList.filter(isResolved);
  adminItemsCache = itemList;
  if (shouldCache) {
    try { localStorage.setItem(ADMIN_ITEMS_CACHE_KEY, JSON.stringify(itemList.slice(0, 40))); }
    catch (err) { localStorage.removeItem(ADMIN_ITEMS_CACHE_KEY); }
  }

  const lostGrid = document.getElementById('lostItemsGrid');
  const foundGrid = document.getElementById('foundItemsGrid');
  const allGrid = document.getElementById('allItemsGrid');
  const recentBox = document.getElementById('recentItemsContainer');

  if (lostGrid) lostGrid.innerHTML = '';
  if (foundGrid) foundGrid.innerHTML = '';
  if (allGrid) allGrid.innerHTML = '';
  if (recentBox) recentBox.innerHTML = '';

  activeItems.forEach(item => {
    allGrid?.appendChild(buildAdminItemCard(item));
    if (item.itemType === 'lost') lostGrid?.appendChild(buildAdminItemCard(item));
    else foundGrid?.appendChild(buildAdminItemCard(item));
    recentBox?.appendChild(buildAdminItemCard(item));
  });
  window.ASAArchive?.render(archivedItems);
}

function hydrateAdminItemsFromCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(ADMIN_ITEMS_CACHE_KEY) || 'null');
    if (cached) renderAdminItemsFromData(cached, false);
  } catch (err) {
    localStorage.removeItem(ADMIN_ITEMS_CACHE_KEY);
  }
}

async function loadAdminItems() {
  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/items`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) throw new Error('Failed to load items');

    const items = await res.json();
    renderAdminItemsFromData(items);

    openPendingAdminItem();
    return adminItemsCache;
  } catch (err) {
    console.error('LOAD ITEMS ERROR:', err);
    return [];
  }
}

function openPendingAdminItem() {
  if (!pendingAdminItemID) return;
  const item = adminItemsCache.find(i => String(i.itemID) === String(pendingAdminItemID));
  if (!item) return;
  showPage(item.itemType === 'found' ? 'found' : 'lost');
  openAdminItemModal(item);
  pendingAdminItemID = null;
  const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
  window.history.replaceState({}, '', cleanUrl);
}

async function loadAdminNotifications() {
  if (!adminSessionReady) return;

  try {
    const notifs = await NotifAPI.getAll();
    document.querySelector('admin-header')?.renderNotifications(notifs);
  } catch (err) {
    console.warn("Could not load admin notifications:", err.message);
  }
}

async function markAllAdminNotificationsRead() {
  try {

    await NotifAPI.markAllRead();

    const header = document.querySelector('admin-header');

    if (header) {
      header.renderNotifications([]);
    }

    await loadAdminNotifications();
    await refreshAdminNotificationsModal();

  } catch (err) {
    console.warn(
      "Could not mark notifications read:",
      err.message
    );
  }
}


async function openAdminNotification(notifID, itemID) {
  try {
    if (notifID) await markSingleNotificationRead(notifID);
  } catch (err) {
    console.warn('Could not mark notification read:', err.message);
  }

  closeAllDropdowns();
  closeAdminNotificationsModal();

  if (itemID) {
    pendingAdminItemID = String(itemID);
    const item = adminItemsCache.find(i => String(i.itemID) === String(itemID));
    if (item) {
      showPage(item.itemType === 'found' ? 'found' : 'lost');
      openAdminItemModal(item);
      pendingAdminItemID = null;
      return;
    }
    await loadAdminItems();
    openPendingAdminItem();
  } else {
    showPage('claims');
  }
}
window.openAdminNotification = openAdminNotification;

async function markSingleNotificationRead(notificationID) {
  try {

    await fetch(`${ADMIN_API_BASE}/notifications/${notificationID}/read`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    await loadAdminNotifications();
    await refreshAdminNotificationsModal();

  } catch (err) {
    console.error('MARK SINGLE NOTIF ERROR:', err);
  }
}


function ensureClaimDecisionModal() {
  let modal = document.getElementById('claimDecisionModal');
  if (modal) return modal;

  modal = document.createElement('div');
  modal.className = 'popup-overlay';
  modal.id = 'claimDecisionModal';
  modal.innerHTML = `
    <div class="popup-box claim-decision-box">
      <h3 id="claimDecisionTitle">Claim Decision</h3>
      <p id="claimDecisionSubtitle" style="color:#6b7280;margin-bottom:14px"></p>
      <input type="hidden" id="claimDecisionID">
      <input type="hidden" id="claimDecisionAction">
      <div id="claimApproveFields">
        <label class="form-label">Storage / Pick-Up Location</label>
        <select class="form-input" id="claimPickupLocation">
          <option value="">Select a pick-up location</option>
        </select>
        ${window.asaPickupScheduleFields('claimPickupSchedule')}
      </div>
      <label class="form-label" style="margin-top:12px">Message / Note</label>
      <textarea class="form-textarea" id="claimAdminNote" placeholder="Optional note for the claimant"></textarea>
      <div class="popup-actions claim-decision-actions">
        <button class="btn-cancel claim-decision-cancel" onclick="closeClaimDecisionModal()">Cancel</button>
        <button class="claim-decision-send" onclick="submitClaimDecision()">Send</button>
      </div>
    </div>
  `;
  modal.addEventListener('click', e => {
    if (e.target === modal) closeClaimDecisionModal();
  });
  document.body.appendChild(modal);
  return modal;
}

function openClaimDecisionModal(claimID, action, itemTitle = 'this item', pickupLocation = '') {
  const modal = ensureClaimDecisionModal();
  document.getElementById('claimDecisionID').value = claimID;
  document.getElementById('claimDecisionAction').value = action;
  document.getElementById('claimDecisionTitle').textContent = action === 'approve' ? 'Approve Claim' : 'Reject Claim';
  document.getElementById('claimDecisionSubtitle').textContent = action === 'approve'
    ? `Tell the claimant when to verify ownership and pick up "${itemTitle}".`
    : `Tell the claimant why the request for "${itemTitle}" was rejected.`;
  document.getElementById('claimApproveFields').style.display = action === 'approve' ? 'block' : 'none';
  const locationSelect = document.getElementById('claimPickupLocation');
  locationSelect.innerHTML = '<option value="">Select a pick-up location</option>' + pickupLocations.map(name =>
    `<option value="${escapeAdminHtml(name)}">${escapeAdminHtml(formatPickupLocation(name))}</option>`
  ).join('');
  locationSelect.value = pickupLocations.includes(pickupLocation) ? pickupLocation : (pickupLocations[0] || '');
  window.asaResetPickupSchedule('claimPickupSchedule');
  document.getElementById('claimAdminNote').value = '';
  modal.classList.add('active');
}

function closeClaimDecisionModal() {
  document.getElementById('claimDecisionModal')?.classList.remove('active');
}

async function submitClaimDecision() {
  const claimID = document.getElementById('claimDecisionID').value;
  const action = document.getElementById('claimDecisionAction').value;
  let schedule = {};
  if (action === 'approve') {
    try { schedule = window.asaReadPickupSchedule('claimPickupSchedule'); }
    catch (error) { showToast('error', 'Missing Details', error.message); return; }
  }
  const payload = {
    pickupLocation: document.getElementById('claimPickupLocation').value,
    ...schedule,
    adminNote: document.getElementById('claimAdminNote').value.trim()
  };

  if (action === 'approve' && !payload.pickupSchedule) {
    showToast('error', 'Missing Details', 'Available schedule is required.');
    return;
  }
  if (action === 'approve' && !payload.pickupLocation) {
    showToast('error', 'Missing Details', 'Choose a current pick-up location.');
    return;
  }

  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/claims/${claimID}/${action}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || data.message || 'Claim update failed');

    closeClaimDecisionModal();
    closeItemModal();
    showToast(action === 'approve' ? 'success' : 'info', action === 'approve' ? 'Claim Approved' : 'Claim Rejected', action === 'approve' ? 'The claimant was notified with pickup instructions.' : 'The claimant was notified.');
    await loadAdminClaims();
    await loadAdminStats();
    await loadAdminItems();
    await loadAdminNotifications();
  } catch (err) {
    showToast('error', 'Claim Update Failed', err.message);
  }
}

function renderAdminModalActions(item) {
  const actionBox = document.querySelector('.modal-admin-actions');
  if (!actionBox) return;
  actionBox.innerHTML = '';

  if (item.pendingClaimID) {
    const approve = document.createElement('button');
    approve.className = 'btn-modal-resolve';
    approve.textContent = 'Approve Claim';
    approve.onclick = () => openClaimDecisionModal(item.pendingClaimID, 'approve', item.title || 'item', item.location || item.locationName || item.locationDetail || 'Campus');
    actionBox.appendChild(approve);

    const reject = document.createElement('button');
    reject.className = 'btn-modal-delete';
    reject.textContent = 'Reject Claim';
    reject.onclick = () => openClaimDecisionModal(item.pendingClaimID, 'reject', item.title || 'item');
    actionBox.appendChild(reject);
  }

  if (item.itemType === 'found' && !item.resolvedAt && !item.foundTurnedOverAt) {
    const turnover = document.createElement('button');
    turnover.className = 'btn-modal-resolve'; turnover.textContent = 'Record Turnover';
    turnover.onclick = async () => {
      if (!confirm('Confirm this found item was physically handed to an administrator?')) return;
      turnover.disabled = true;
      try {
        const response = await fetch('/api/admin/items/' + encodeURIComponent(item.itemID) + '/turnover', {method:'PUT', headers:{Authorization:'Bearer ' + Auth.getToken()}});
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Could not record turnover.');
        showToast('success','Turnover recorded','Physical receipt has been recorded.'); closeItemModal(); await loadAdminItems();
      } catch (error) { showToast('error','Turnover failed',error.message); turnover.disabled = false; }
    }; actionBox.appendChild(turnover);
  } else if (item.foundTurnedOverAt) {
    const note = document.createElement('p'); note.textContent = 'Turnover recorded: ' + window.asaFormatDateTime(item.foundTurnedOverAt); actionBox.appendChild(note);
  }
  if (item.resolvedAt || String(item.itemStatus || '').toLowerCase() === 'resolved') {
    const feedback = document.createElement('button');
    feedback.className = 'btn-modal-resolve';
    feedback.innerHTML = '<i class="fa-solid fa-qrcode" aria-hidden="true"></i> Show Feedback QR';
    feedback.onclick = () => showAdminFeedbackQr(item);
    actionBox.appendChild(feedback);
  } else {
    const resolve = document.createElement('button');
    resolve.className = 'btn-modal-resolve';
    resolve.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Mark as Resolved';
    resolve.onclick = resolveFromModal;
    actionBox.appendChild(resolve);
  }

  const del = document.createElement('button');
  del.className = 'btn-modal-delete';
  del.textContent = 'Delete Post';
  del.onclick = deleteFromModal;
  actionBox.appendChild(del);
}
window.openClaimDecisionModal = openClaimDecisionModal;
window.closeClaimDecisionModal = closeClaimDecisionModal;
window.submitClaimDecision = submitClaimDecision;
function buildAdminItemCard(item) {
  const isLost = item.itemType === "lost";
  const categoryName = item.category || item.categoryName || "General";
  const card = document.createElement("div");
  card.className = "item-card";
  card.dataset.itemId = item.itemID;
  card.dataset.itemStatus = item.itemStatus || 'pending';
  card.dataset.reportCode = reportCode(item);
  card.dataset.title  = item.title;
  card.dataset.cat    = categoryName;
  card.dataset.editedAt=item.editedAt||'';
  card.dataset.desc   = item.description || '';
  card.dataset.loc    = item.location || item.locationName || item.locationDetail || 'Campus';
  card.dataset.type   = item.itemType;
  const pickupName = item.location || item.locationName || item.locationDetail || "Campus";
  const pickupPhoto = item.locationPhoto || buildingPhotos[pickupName] || buildingPhotos[item.locationDetail] || "";
  const itemPhoto = item.itemPhotoData || "";
  const fallbackImage = window.ASAItemPlaceholder?.markup(item.title, categoryName, item.itemType, { fontSize: 42 })
    || `<div style="width:100%;height:100%;background:${isLost ? 'linear-gradient(135deg,#dbeafe,#bfdbfe)' : 'linear-gradient(135deg,#dcfce7,#bbf7d0)'};display:flex;align-items:center;justify-content:center;font-size:42px;"><i class="fa-solid fa-box" aria-hidden="true"></i></div>`;
  const editedRaw = item.editedAt || null;
  const editedDate = editedRaw && !Number.isNaN(new Date(editedRaw).getTime()) ? window.asaFormatDateTime(editedRaw) : "";
  card.dataset.reporterName = item.reporterName || 'Unknown';
  card.dataset.reporterRole = item.reporterRole || 'Student';
  card.innerHTML = `
    <div class="card-img-wrap">
      ${itemPhoto
        ? `<img src="${ASAHtml.image(itemPhoto)}" alt="${ASAHtml.escape(item.title)} photo">`
        : !isLost && pickupPhoto
          ? `<img src="${ASAHtml.image(pickupPhoto)}" alt="${ASAHtml.escape(pickupName)} building photo">`
          : fallbackImage}
      ${window.FoundRetention?.badgeMarkup(item) || ''}
    </div>
    <div class="card-info">
      <h3>${ASAHtml.escape(item.title)}</h3>
      <span class="category-tag">${ASAHtml.escape(categoryName)}</span>
      <div class="reporter-info"><i class="fa-solid fa-user"></i> <span class="reporter-name">${ASAHtml.escape(item.reporterName || "Unknown")}</span> <span>(${ASAHtml.escape(item.reporterRole || "Student")})</span></div>
      <p class="card-desc">${ASAHtml.escape((item.description || "No description").substring(0, 80))}</p>
      ${editedDate ? `<div class="post-edited-stamp"><i class="fa-regular fa-clock"></i> Edited ${editedDate}</div>` : ""}
      <div class="card-footer-row"><span>${!isLost ? `<img class="building-thumb" src="${ASAHtml.image(pickupPhoto || "data:image/svg+xml,%3Csvg viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='1.5' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M3 21h18M3 7v1a4 4 0 004 4h10a4 4 0 004-4V7M5 21V5a2 2 0 012-2h10a2 2 0 012 2v16'/%3E%3C/svg%3E")}" alt="${ASAHtml.escape(pickupName)} building photo">` : '\u{1F4CD}'} ${ASAHtml.escape(pickupName)}</span><button class="view-btn">View Details</button></div>
    </div>
    <div class="card-admin-actions">
      <button class="btn-card-action btn-card-resolve">✓ Resolve</button>
      <button class="btn-card-action btn-card-delete">\u{1F5D1} Delete</button>
    </div>
  `;
  card.querySelector('.view-btn').addEventListener('click',()=>openAdminItemModal(item));
  const attribution=document.createElement('p');attribution.className='report-attribution';const reference=document.createElement('strong');reference.textContent=reportCode(item);attribution.append(reference,document.createTextNode(' · Posted by '+(item.reporterName||'Former member')));card.querySelector('.card-info').append(attribution);
  card.querySelector('.btn-card-resolve').addEventListener('click', function(e) { e.stopPropagation(); resolveItem(this); });
  card.querySelector('.btn-card-delete').addEventListener('click', function(e) { e.stopPropagation(); confirmDelete(this); });
  return card;
}

function openAdminItemModal(item) {
  currentAdminModalItem = item;
  currentModalCard = null;
  document.getElementById("modalTypeBadge").textContent = item.itemType.toUpperCase();
  document.getElementById("modalTypeBadge").className = `badge badge-${item.itemType}`;

  document.getElementById("modalStatusBadge").textContent = (item.itemStatus === 'pending' || item.itemStatus === 'approved' ? 'ACTIVE' : String(item.itemStatus || 'active').toUpperCase());

  document.getElementById("modalTitle").textContent = item.title;
  document.getElementById("modalCat").innerHTML = `<span class="category-tag">${ASAHtml.escape(item.category || "General")}</span>`;
  document.getElementById("modalLoc").textContent = `Location: ${item.locationDetail || item.location || "Campus"}`;
  document.getElementById("modalDate").textContent = `Date: ${formatNotifDate(item.createdAt)}`;
  showReportHeader({...item,reportCode:reportCode(item)});
  document.getElementById("modalDesc").textContent = item.description||'No description';

  document.getElementById("modalReporterName").textContent = item.reporterName || "Unknown User";
  document.getElementById("modalReporterRole").textContent = `(${item.reporterRole || "Student"})`;

  const pickupName = item.location || item.locationName || item.locationDetail || "Campus";
  const pickupPhoto = item.locationPhoto || buildingPhotos[pickupName] || buildingPhotos[item.locationDetail];
  const buildingPhotoContainer = document.getElementById('modalBuildingPhoto');
  const buildingImg = document.getElementById('modalBuildingImg');
  if (item.itemType === 'found' && pickupPhoto && buildingPhotoContainer && buildingImg) {
    buildingImg.src = pickupPhoto;
    labelStoragePhoto(buildingImg);
    buildingImg.alt = `${pickupName} photo`;
    buildingPhotoContainer.style.display = 'block';
  } else if (buildingPhotoContainer) {
    buildingPhotoContainer.style.display = 'none';
  }

  const isLost = item.itemType === "lost";
  const itemPhoto = item.itemPhotoData || "";
  document.getElementById('modalImgSec').closest('.modal-content-layout')?.classList.toggle('found-details', !isLost);
  document.getElementById("modalImgSec").innerHTML = itemPhoto
    ? `<img src="${ASAHtml.image(itemPhoto)}" alt="${ASAHtml.escape(item.title)} photo" style="width:100%;height:300px;object-fit:cover;border-radius:12px">`
    : window.ASAItemPlaceholder?.markup(item.title, item.category || item.categoryName, item.itemType, { minHeight: 300, fontSize: 80 })
      || `<div style="height:300px;border-radius:12px;background:${isLost ? 'linear-gradient(135deg,#dbeafe,#bfdbfe)' : 'linear-gradient(135deg,#dcfce7,#bbf7d0)'};display:flex;align-items:center;justify-content:center;font-size:80px;"><i class="fa-solid fa-box" aria-hidden="true"></i></div>`;

  renderAdminModalActions(item);
  document.getElementById("itemModal").classList.add("active");
}


const refreshAdminRealtime = (window.asaRealtimeDebounce || ((fn) => fn))(async event => {
  const type = event.detail?.type;
  if (type === 'connected' || type === 'heartbeat') return;

  const tasks = [];
  if (type === 'locations-changed') tasks.push((async () => {
    await loadAdminMeta();
    buildTagEditor('locTagsEditor', locations, populateAllSelects);
    buildTagEditor('pickupLocTagsEditor', pickupLocations, populateAllSelects);
    buildBuildingGrid();
  })());
  if (['notifications-changed', 'claims-changed', 'admin-data-changed', 'items-changed'].includes(type)) {
    if (typeof loadAdminNotifications === 'function') tasks.push(loadAdminNotifications());
    if (typeof loadAdminStats === 'function') tasks.push(loadAdminStats());
  }
  if (['claims-changed', 'admin-data-changed'].includes(type) && typeof loadAdminClaims === 'function') tasks.push(loadAdminClaims());
  if (['items-changed', 'claims-changed', 'admin-data-changed'].includes(type) && typeof loadAdminItems === 'function') tasks.push(loadAdminItems());
  if (currentPage === 'my-posts' && ['items-changed', 'claims-changed', 'admin-data-changed'].includes(type)) tasks.push(loadAdminMyPosts());
  if (type === 'admin-data-changed' && typeof loadAdminUsers === 'function') tasks.push(loadAdminUsers());
  if (type === 'admin-data-changed' && typeof loadAdminAppeals === 'function') tasks.push(loadAdminAppeals());
  if (type === 'admin-data-changed' && currentPage === 'issue-reports') window.ASAIssueReports?.loadAdminReports();
  if (type === 'chat-changed') tasks.push(refreshAdminChatUnread());

  await Promise.allSettled(tasks);
}, 300);

window.addEventListener('asa:realtime', refreshAdminRealtime);

document.addEventListener('DOMContentLoaded', async () => {

  const header = document.querySelector('admin-header');

  if (header && typeof header.render === 'function') {
    header.render();
    addAdminManagementNav(header);
    header.initListeners();
    header.setActivePage('dashboard');
  }

  if (!(await ensureAdminSession())) return;

  hydrateAdminStatsFromCache();
  hydrateAdminItemsFromCache();
  loadAdminStats();
  const adminItemsReady = loadAdminItems();
  await loadAdminMeta();
  document.getElementById('foundPickup')?.addEventListener('change', updateFoundPickupPreview);
  loadAdminClaims();
  loadAdminUsers();
  loadAdminAppeals();
  loadAdminNotifications();
  if (!window.adminNotificationPoll) {
    window.adminNotificationPoll = setInterval(loadAdminNotifications, 30000);
  }
  window.addEventListener('focus', loadAdminNotifications);
  window.addEventListener('focus', refreshAdminChatUnread);
  await adminItemsReady;
  const hashPage = { '#lost': 'lost', '#found': 'found', '#archive': 'archive', '#post': 'dashboard', '#claims': 'claims', '#users': 'users', '#appeals': 'appeals', '#chat': 'chat', '#issue-reports': 'issue-reports' }[window.location.hash];
  if (hashPage) showPage(hashPage);

  buildTagEditor('catTagsEditor', categories, populateAllSelects);
  buildTagEditor('locTagsEditor', locations, populateAllSelects);
  buildTagEditor('pickupLocTagsEditor', pickupLocations, populateAllSelects);
  buildBuildingGrid();
  document.getElementById('buildingGrid')?.addEventListener('click', event => {
    const target = event.target.closest('.building-photo-wrap');
    if (!target) return;
    triggerBuildingUpload(target.dataset.location);
  });
  updateBuildingThumbnails();

  document.getElementById('itemModal')?.addEventListener('click', e => {
    if(e.target === e.currentTarget) closeItemModal();
  });

  document.getElementById('adminFeedbackQrClose')?.addEventListener('click', closeAdminFeedbackQr);
  document.getElementById('adminFeedbackQrModal')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) closeAdminFeedbackQr();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeAdminFeedbackQr();
  });

  document.getElementById('deletePopup')?.addEventListener('click', e => {
    if(e.target === e.currentTarget) closeDeletePopup();
  });

  document.getElementById('tagDeletePopup')?.addEventListener('click', e => {
    if(e.target === e.currentTarget) closeTagDeletePopup();
  });

  document.getElementById('successPopup')?.addEventListener('click', e => {
    if(e.target === e.currentTarget) closeSuccessPopup();
  });

});
/* ============================================================
   ADMIN CLAIMS
============================================================ */
async function loadAdminClaims() {
  const container = document.getElementById('claimsTableBody') || document.getElementById('claimsList');
  if (!container) return;

  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/claims`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Failed to load claims');
    const claims = await res.json();

    const statPending = document.getElementById('statPendingClaims');
    if (statPending) statPending.textContent = claims.filter(c => c.claimStatus === 'pending').length;

    if (!claims.length) {
      container.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:#9ca3af">No claims yet.</td></tr>';
      return;
    }

    container.innerHTML = claims.map(c => `
      <tr data-claim-id="${ASAHtml.escape(c.claimID)}">
        <td>${ASAHtml.escape(c.userName)}</td>
        <td>${ASAHtml.escape(c.email)}</td>
        <td>${ASAHtml.escape(c.itemTitle)}${c.hasAttachment ? '<br><button type="button" onclick="downloadClaimAttachment(' + Number(c.claimID) + ', this)">Download attachment</button>' : ''}</td>
        <td><span class="badge badge-${ASAHtml.escape(c.itemType)}">${c.itemType.toUpperCase()}</span></td>
        <td><span class="badge badge-${c.claimStatus === 'pending' ? 'pending' : c.claimStatus === 'approved' ? 'claimed' : 'danger'}">${c.claimStatus.toUpperCase()}</span></td>
        <td>
          ${c.claimStatus === 'pending' ? `
            <button class="btn-action btn-approve" onclick="openClaimDecisionModal(${ASAHtml.escape(c.claimID)}, 'approve', '${ASAHtml.jsString(c.itemTitle || 'item')}', '${ASAHtml.jsString(c.pickupLocationSource || 'Campus')}')">Approve</button>
            <button class="btn-action btn-reject" onclick="openClaimDecisionModal(${ASAHtml.escape(c.claimID)}, 'reject', '${ASAHtml.jsString(c.itemTitle || 'item')}')">Reject</button>
          ` : '-'}
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('LOAD CLAIMS ERROR:', err);
    container.innerHTML = '<tr><td colspan="6" style="text-align:center;color:red;padding:20px">Failed to load claims.</td></tr>';
  }
}

async function approveClaim(claimID, btn) {
  btn.disabled = true; btn.textContent = 'Approving…';
  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/claims/${claimID}/approve`, {
      method: 'PUT', headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Failed');
    showToast('success', 'Claim Approved', 'The claim has been approved and item marked as claimed.');
    await loadAdminClaims();
    await loadAdminStats();
    await loadAdminItems();
  } catch (err) {
    showToast('error', 'Error', 'Could not approve claim.');
    btn.disabled = false; btn.textContent = 'Approve';
  }
}

async function rejectClaim(claimID, btn) {
  btn.disabled = true; btn.textContent = 'Rejecting…';
  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/claims/${claimID}/reject`, {
      method: 'PUT', headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Failed');
    showToast('info', 'Claim Rejected', 'The claim has been rejected.');
    await loadAdminClaims();
  } catch (err) {
    showToast('error', 'Error', 'Could not reject claim.');
    btn.disabled = false; btn.textContent = 'Reject';
  }
}

/* ============================================================
   ADMIN USERS
============================================================ */
async function loadAdminUsers() {
  const container = document.getElementById('usersTableBody') || document.getElementById('usersList');
  if (!container) return;

  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/users`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Failed to load users');
    const users = await res.json();

    const statUsers = document.getElementById('statUsers') || document.getElementById('statTotalUsers');
    if (statUsers) statUsers.textContent = users.length;

    if (!users.length) {
      container.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:30px;color:#9ca3af">No users found.</td></tr>';
      return;
    }

    container.innerHTML = users.map(u => `
      <tr data-user-id="${ASAHtml.escape(u.userID)}">
        <td>${ASAHtml.escape(u.userName)}</td>
        <td>${ASAHtml.escape(u.email)}</td>
        <td><span class="badge badge-${u.role === 'Admin' ? 'claimed' : 'pending'}">${ASAHtml.escape(u.role)}</span></td>
        <td><span class="badge badge-${u.userStatus === 'active' ? 'claimed' : 'danger'}">${ASAHtml.escape(u.userStatus)}</span></td>
        <td>
          ${u.roleDisabled
            ? '<span aria-label="Disabled account">—</span>'
            : u.userStatus === 'active'
            ? `<button class="btn-action btn-reject" onclick="setUserStatus(${ASAHtml.escape(u.userID)}, 'suspended', this)">Suspend</button>`
            : `<button class="btn-action btn-approve" onclick="setUserStatus(${ASAHtml.escape(u.userID)}, 'active', this)">Activate</button>`
          }
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('LOAD USERS ERROR:', err);
  }
}

async function setUserStatus(userID, status, btn) {
  btn.disabled = true;
  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/users/${userID}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status })
    });
    if (!res.ok) throw new Error('Failed');
    showToast('success', 'User Updated', `User has been ${status === 'active' ? 'activated' : 'suspended'}.`);
    await loadAdminUsers();
  } catch (err) {
    showToast('error', 'Error', 'Could not update user status.');
    btn.disabled = false;
  }
}

/* ============================================================
   ADMIN APPEALS / ITEM REPORTS
============================================================ */
async function loadAdminAppeals() {
  const container = document.getElementById('appealsTableBody');
  if (!container) return;

  container.innerHTML = '<tr><td colspan="6" class="admin-table-empty">Loading reports...</td></tr>';

  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/appeals`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Failed to load reports');
    const appeals = await res.json();

    if (!appeals.length) {
      container.innerHTML = '<tr><td colspan="6" class="admin-table-empty">No item reports yet.</td></tr>';
      return;
    }

    container.innerHTML = appeals.map(a => `
      <tr data-appeal-id="${ASAHtml.escape(a.appealID)}">
        <td>${escapeHtml(a.userName || 'Unknown')}</td>
        <td><span class="badge badge-pending">${escapeHtml(a.role || 'User')}</span></td>
        <td>${escapeHtml(a.itemTitle || 'Untitled item')}</td>
        <td><span class="badge badge-${escapeHtml(a.itemType || 'pending')}">${escapeHtml(String(a.itemType || 'item').toUpperCase())}</span></td>
        <td>${escapeHtml(a.reason || 'No reason provided.')}</td>
        <td>${formatNotifDate(a.createdAt)}</td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('LOAD APPEALS ERROR:', err);
    container.innerHTML = '<tr><td colspan="6" class="admin-table-empty" style="color:var(--red-text)">Failed to load item reports.</td></tr>';
  }
}

/* ============================================================
   ADMIN ACCOUNT / PASSWORD SETTINGS (connected to API)
============================================================ */
async function submitAdminAccountInfo(e) {
  e.preventDefault();
  const userName = (document.getElementById('accFirstName')?.value.trim() + ' ' + document.getElementById('accLastName')?.value.trim()).trim()
    || document.getElementById('accUsername')?.value.trim();
  if (!userName) { showToast('error', 'Required', 'Please fill in name fields.'); return; }
  try {
    const data = await UserAPI.updateProfile({
      userName,
      ...(currentAdminUser?.profilePhotoData ? { profilePhotoData: currentAdminUser.profilePhotoData } : {})
    });
    currentAdminUser = data.user || { ...(currentAdminUser || {}), userName };
    localStorage.setItem('asa_user', userName);
    localStorage.setItem('userName', userName);
    document.querySelector('admin-header')?.setUsername(userName);
    renderAdminProfilePhoto(currentAdminUser.profilePhotoData);
    populateAdminAccountForm(currentAdminUser);
    showToast('success', 'Account Updated', 'Your profile has been saved.');
  } catch (err) {
    showToast('error', 'Error', err.message || 'Could not update profile.');
  }
}

async function submitAdminPasswordChange(e) {
  e.preventDefault();
  const currentPassword = document.getElementById('currentPass')?.value;
  const newPassword     = document.getElementById('newPass')?.value;
  const confirmPass     = document.getElementById('confirmPass')?.value;
  if (!currentPassword || !newPassword || !confirmPass) { showToast('error', 'Required', 'Please fill in all password fields.'); return; }
  if ((newPassword.length < 8 || new TextEncoder().encode(newPassword).length > 72 || /^\d+$/.test(newPassword) || /^(.)\1+$/u.test(newPassword) || /^(password|password1|password123|qwerty123|letmein123|admin123|welcome123)$/i.test(newPassword))) { showToast('error', 'Too Short', 'New password must be at least 8 characters.'); return; }
  if (newPassword !== confirmPass) { showToast('error', 'Mismatch', 'Passwords do not match.'); return; }
  try {
    const res = await fetch(`${ADMIN_API_BASE}/users/change-password`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword, newPassword })
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed');
    ['currentPass','newPass','confirmPass'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    showToast('success', 'Password Updated', 'Your password has been changed successfully.');
  } catch (err) {
    showToast('error', 'Error', err.message || 'Could not update password.');
  }
}
