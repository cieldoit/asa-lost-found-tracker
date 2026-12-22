const API_URL = window.API_BASE || window.ASA_API_BASE || `${window.location.origin}/api`;

let guestItems = [];

function reloadCurrentPageFromLogo(event) {
  const logoLink = event.target instanceof Element ? event.target.closest('a.logo-link') : null;
  if (!logoLink || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.location.reload();
}

document.addEventListener('click', reloadCurrentPageFromLogo);

document.addEventListener("DOMContentLoaded", async () => {
  await loadGuestItems();
  await loadGuestCategories();
});

class GuestHeader extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <div>
        <header class="home-header">
          <div class="logo-container">
            <a class="logo-link" href="${window.location.pathname}${window.location.search}${window.location.hash}" aria-label="Refresh current page">
              <img src="/ASA_logo/Final logo.png" alt="ASA Logo" class="main-logo">
            </a>
          </div>

          <nav class="main-nav">
            <button class="nav-item active" id="gnav-browse" onclick="gShowPage('browse')">
              <i class="fa-solid fa-table-cells-large"></i> Browse
            </button>

            <button class="nav-item" id="gnav-lost" onclick="gShowPage('lost')">
              <i class="fa-solid fa-triangle-exclamation"></i> Lost Items
            </button>

            <button class="nav-item" id="gnav-found" onclick="gShowPage('found')">
              <i class="fa-solid fa-magnifying-glass"></i> Found Items
            </button>

            <button class="nav-item" onclick="triggerLoginGate('post')">
              <i class="fa-solid fa-circle-plus"></i> Post Item
            </button>
          </nav>

          <div class="header-right">
            <a href="/ASA_details/about.html#contact" class="gbtn gbtn-outline">Help Center</a>
            <a href="/login/login.html" class="gbtn gbtn-primary">Login</a>
          </div>
        </header>
      </div>
    `;
  }
}

customElements.define("guest-header", GuestHeader);

function gShowPage(page) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));

  const target = document.getElementById(`page-${page}`);
  if (target) target.classList.add("active");

  document.querySelectorAll(".nav-item").forEach(btn => btn.classList.remove("active"));
  document.getElementById(`gnav-${page}`)?.classList.add("active");

  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function loadGuestStats() {
  try {
    const res = await fetch(`${API_URL}/items/stats`);
    const stats = await res.json();
    if (!res.ok) throw new Error(stats.error || 'Failed to load stats.');
    const lost = document.getElementById('guestLostCount');
    const found = document.getElementById('guestFoundCount');
    if (lost) lost.textContent = Number(stats.totalLost || 0);
    if (found) found.textContent = Number(stats.totalFound || 0);
  } catch (err) {
    console.warn('Guest stats error:', err.message);
  }
}
async function loadGuestItems() {
  try {
    const items = [];
    for (let offset = 0; offset < 10000; offset += 200) {
      const res = await fetch(`${API_URL}/items/browse?limit=200&offset=${offset}`);
      const page = await res.json();
      if (!res.ok || !Array.isArray(page)) throw new Error(page.error || 'Failed to load items.');
      items.push(...page);
      if (page.length < 200) break;
    }

    guestItems = items;

    const lostItems = items.filter(item => item.itemType === "lost");
    const foundItems = items.filter(item => item.itemType === "found");

    renderGuestItems("lostItemsGrid", lostItems);
    renderGuestItems("foundItemsGrid", foundItems);
    renderGuestItems("recentItemsGrid", items.slice(0, 4));

    await loadGuestStats();

  } catch (err) {
    console.error("Guest items error:", err);
    for (const id of ['lostItemsGrid','foundItemsGrid','recentItemsGrid']) {
      const grid = document.getElementById(id);
      if (grid) grid.textContent = 'Unable to load listings. Please refresh to try again.';
    }
  }
}

async function loadGuestCategories() {
  try {
    const res = await fetch(`${API_URL}/categories`);
    const categories = await res.json();

    if (!res.ok) return;

    const options = categories
      .map(c => `<option value="${c.categoryName.toLowerCase()}">${ASAHtml.escape(c.categoryName)}</option>`)
      .join("");

    const lostFilter = document.getElementById("lostCatFilter");
    const foundFilter = document.getElementById("foundCatFilter");

    if (lostFilter) {
      lostFilter.innerHTML = `<option value="">All Categories</option>${options}`;
    }

    if (foundFilter) {
      foundFilter.innerHTML = `<option value="">All Categories</option>${options}`;
    }

  } catch (err) {
    console.error("Guest categories error:", err);
  }
}

function renderGuestItems(containerId, items) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!items || items.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <h3>No items found</h3>
        <p>There are no items to show yet.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = items.map(item => {
    const pickupName = item.locationName || 'Campus';
    const fallbackImage = window.ASAItemPlaceholder?.markup(item.title, item.categoryName, item.itemType)
      || `<div class="guest-placeholder">${getGuestEmoji(item.categoryName, item.itemType, item.title)}</div>`;
    return `
      <div class="item-card"
        data-title="${escapeHtml(item.title)}"
        data-cat="${escapeHtml(item.categoryName || '')}"
        data-type="${escapeHtml(item.itemType)}"
        data-loc="${escapeHtml(pickupName)}"
        role="button" tabindex="0"
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();triggerLoginGate('details')}"
        onclick="triggerLoginGate('details')"
      >
        <div class="card-img-wrap">
          ${fallbackImage}

        </div>

        <div class="card-info">
          <h3>${escapeHtml(item.title)}</h3>
          <span class="category-tag">${escapeHtml(item.categoryName || 'Uncategorized')}</span>
          <div class="card-footer-row">
            <span><i class="fa-solid fa-location-dot"></i> ${escapeHtml(pickupName)}</span>
            <span class="view-link">VIEW DETAILS</span>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function triggerLoginGate(action = "default") {
  const title = document.getElementById("gateTitle");
  const msg = document.getElementById("gateMsg");

  if (action === "claim") {
    title.textContent = "Login Required to Claim";
    msg.textContent = "Please login or create an account first before requesting a claim.";
  } else if (action === "post") {
    title.textContent = "Login Required to Post";
    msg.textContent = "Please login or create an account first before posting lost or found items.";
  } else if (action === "report") {
    title.textContent = "Login Required to Report";
    msg.textContent = "Please login or create an account first before reporting or appealing an item.";
  } else if (action === "details") {
  title.textContent = "Login Required to View Details";
  msg.textContent = "Please login or create an account first to view full item details.";
} else {
    title.textContent = "Login Required";
    msg.textContent = "You need an account to continue.";
  }

  if (document.getElementById("loginGatePopup").classList.contains("active")) return;
  gateTrigger = document.activeElement;
  const popup = document.getElementById("loginGatePopup");
  popup.classList.add("active");
  document.body.style.overflow = "hidden";
  popup.querySelector('a')?.focus();
}

let gateTrigger = null;
function closeLoginGate() {
  document.getElementById("loginGatePopup").classList.remove("active");
  document.body.style.overflow = "";
  gateTrigger?.focus();
  gateTrigger = null;
}

function filterItems(type) {
  const query = document.getElementById(`${type}Search`)?.value.toLowerCase() || "";
  const catVal = document.getElementById(`${type}CatFilter`)?.value.toLowerCase() || "";
  const cards = document.querySelectorAll(`#${type}ItemsGrid .item-card`);

  cards.forEach(card => {
    const title = (card.dataset.title || "").toLowerCase();
    const location = (card.dataset.loc || "").toLowerCase();
    const cat = (card.dataset.cat || "").toLowerCase();

    const matchesSearch = !query || title.includes(query) || location.includes(query) || cat.includes(query);
    const matchesCategory = !catVal || cat === catVal;

    card.style.display = matchesSearch && matchesCategory ? "" : "none";
  });
}

function getGuestEmoji(category, type, title = '') {
  if (window.ASAItemPlaceholder) return window.ASAItemPlaceholder.icon(title, category);

  const key = (category || "").toLowerCase();

  if (key.includes("electronic")) return `<i class="fa-solid fa-mobile-screen-button" aria-hidden="true"></i>`;
  if (key.includes("document") || key.includes("id")) return `<i class="fa-solid fa-id-card" aria-hidden="true"></i>`;
  if (key.includes("key")) return `<i class="fa-solid fa-key" aria-hidden="true"></i>`;
  if (key.includes("book")) return `<i class="fa-solid fa-book" aria-hidden="true"></i>`;
  if (key.includes("bag")) return `<i class="fa-solid fa-briefcase" aria-hidden="true"></i>`;
  if (key.includes("clothing")) return `<i class="fa-solid fa-shirt" aria-hidden="true"></i>`;
  if (key.includes("accessor")) return `<i class="fa-solid fa-glasses" aria-hidden="true"></i>`;

  return `<i class="fa-solid fa-box" aria-hidden="true"></i>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

document.addEventListener("click", (e) => {
  if (e.target.id === "loginGatePopup") closeLoginGate();
});

document.addEventListener("keydown", (e) => {
  const popup = document.getElementById("loginGatePopup");
  if (e.key === "Tab" && popup?.classList.contains("active")) {
    const controls = [...popup.querySelectorAll("a, button")];
    if (e.shiftKey && document.activeElement === controls[0]) {
      e.preventDefault(); controls.at(-1)?.focus();
    } else if (!e.shiftKey && document.activeElement === controls.at(-1)) {
      e.preventDefault(); controls[0]?.focus();
    }
  }
  if (e.key === "Escape") {
    if (popup?.classList.contains("active")) closeLoginGate();
  }
});
