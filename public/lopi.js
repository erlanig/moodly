/* ═══════════════════════════════════════
   MOODLY — lopi.js
   Lopi Special Date Countdown, Gentle Reminder & Wishlist 2027
   ═══════════════════════════════════════ */

const LOPI_EVENTS_KEY = 'moodly_lopi_events_v1';
const LOPI_WISH_KEY   = 'moodly_lopi_wishlist_v1';

const DEFAULT_EVENTS = [
  { id: 'ev_2027', title: 'Menuju 2027', date: '2027-01-01' }
];

let lopiTimer = null;

function loadEvents() {
  try {
    const raw = localStorage.getItem(LOPI_EVENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {}
  return [...DEFAULT_EVENTS];
}

function saveEvents(list) {
  try { localStorage.setItem(LOPI_EVENTS_KEY, JSON.stringify(list)); } catch {}
}

function loadWishlist() {
  try {
    const raw = localStorage.getItem(LOPI_WISH_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveWishlist(list) {
  try { localStorage.setItem(LOPI_WISH_KEY, JSON.stringify(list)); } catch {}
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getNearestEvent() {
  const events = loadEvents();
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const sorted = [...events].sort((a, b) => new Date(a.date + 'T00:00:00') - new Date(b.date + 'T00:00:00'));
  const upcoming = sorted.find(e => new Date(e.date + 'T00:00:00').getTime() >= todayStart);
  return upcoming || sorted[sorted.length - 1] || DEFAULT_EVENTS[0];
}

function getCountdownParts(dateIso) {
  const now = new Date();
  const target = new Date(dateIso + 'T00:00:00');
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) {
    return { done: true, days: 0, hours: 0, mins: 0 };
  }
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return { done: false, days, hours, mins };
}

function formatDateShort(dateIso) {
  const d = new Date(dateIso + 'T00:00:00');
  if (isNaN(d.getTime())) return dateIso;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getLopiGentleReminder() {
  // If user has an active reminder today in localStorage, surface the nearest one
  try {
    const raw = localStorage.getItem('moodly_reminders_v2') || localStorage.getItem('moodly_reminders');
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        const active = list.find(r => r && r.enabled !== false && !r.done && r.title);
        if (active) {
          const timePart = active.time ? ` · ${active.time}` : '';
          return `Pengingat: ${active.title}${timePart}`;
        }
      }
    }
  } catch {}

  const h = new Date().getHours();
  if (h >= 5 && h < 11) return 'Lopi ingetin: sarapan & minum air ya';
  if (h >= 11 && h < 15) return 'Jangan lupa makan siang & istirahat';
  if (h >= 15 && h < 19) return 'Tarik napas sebentar, kamu sudah hebat';
  return 'Waktunya rileks & tidur cukup malam ini';
}

/* ─── RENDER HOME LOPI BANNER ─── */
export function renderLopiBanner() {
  const titleEl = document.getElementById('lopi-banner-title');
  const countEl = document.getElementById('lopi-banner-count');
  const tipEl   = document.getElementById('lopi-banner-tip');
  if (!titleEl || !countEl || !tipEl) return;

  const ev = getNearestEvent();
  const cd = getCountdownParts(ev.date);

  titleEl.textContent = ev.title;
  if (cd.done) {
    countEl.textContent = 'Hari Spesial Tiba';
  } else if (cd.days === 0) {
    countEl.textContent = `${cd.hours} jam ${cd.mins} mnt lagi`;
  } else {
    countEl.textContent = `${cd.days} hari lagi`;
  }

  tipEl.textContent = getLopiGentleReminder();
}

/* ─── RENDER LOPI MODAL SHEET ─── */
function renderLopiModal() {
  const body = document.getElementById('lopi-modal-body');
  if (!body) return;

  const ev = getNearestEvent();
  const cd = getCountdownParts(ev.date);
  const events = loadEvents();
  const wishes = loadWishlist();

  const countdownHtml = cd.done
    ? `<div class="lopi-cd-done">Momen "${escapeHtml(ev.title)}" sudah tiba!</div>`
    : `
      <div class="lopi-cd-grid">
        <div class="lopi-cd-box"><strong>${cd.days}</strong><span>Hari</span></div>
        <div class="lopi-cd-box"><strong>${cd.hours}</strong><span>Jam</span></div>
        <div class="lopi-cd-box"><strong>${cd.mins}</strong><span>Menit</span></div>
      </div>
    `;

  const eventsHtml = events.map(e => {
    const c = getCountdownParts(e.date);
    const badge = c.done ? 'Tiba' : `${c.days} hari lagi`;
    return `
      <div class="lopi-ev-row ${e.id === ev.id ? 'active' : ''}">
        <div>
          <div class="lopi-ev-title">${escapeHtml(e.title)}</div>
          <div class="lopi-ev-date">${formatDateShort(e.date)} · ${badge}</div>
        </div>
        ${events.length > 1 ? `
          <button type="button" class="grat-del-btn" aria-label="Hapus tanggal" onclick="window._deleteLopiEvent('${e.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        ` : ''}
      </div>
    `;
  }).join('');

  const wishHtml = wishes.length
    ? wishes.map(w => `
        <div class="lopi-wish-row ${w.done ? 'done' : ''}">
          <button type="button" class="lopi-check-btn ${w.done ? 'checked' : ''}" aria-label="Tandai selesai" onclick="window._toggleLopiWish('${w.id}')">
            ${w.done ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
          </button>
          <span class="lopi-wish-txt">${escapeHtml(w.text)}</span>
          <button type="button" class="grat-del-btn" aria-label="Hapus wishlist" onclick="window._deleteLopiWish('${w.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
      `).join('')
    : `<div class="grat-empty">Belum ada rencana 2027. Tambahkan satu wishlist atau tujuan yang ingin kamu capai.</div>`;

  body.innerHTML = `
    <div class="lopi-hero-card">
      <div class="lopi-hero-k">Pengingat Terdekat · ${formatDateShort(ev.date)}</div>
      <div class="lopi-hero-t">${escapeHtml(ev.title)}</div>
      ${countdownHtml}
      <div class="lopi-hero-note">${escapeHtml(getLopiGentleReminder())}</div>
    </div>

    <div class="grat-list-hd">
      <span>Wishlist &amp; Rencana 2027</span>
      <span class="grat-count">${wishes.filter(w => w.done).length}/${wishes.length} selesai</span>
    </div>
    <div class="lopi-add-row">
      <label for="lopi-wish-in" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Tambah rencana 2027</label>
      <input type="text" id="lopi-wish-in" class="grat-input" maxlength="80" placeholder="Tambah rencana atau wishlist 2027..." onkeydown="if(event.key==='Enter')window._addLopiWish()">
      <button type="button" class="lopi-add-btn" onclick="window._addLopiWish()">Tambah</button>
    </div>
    <div class="lopi-wish-list">${wishHtml}</div>

    <div class="grat-list-hd" style="margin-top:16px">
      <span>Tanggal Penting</span>
      <span class="grat-count">${events.length} acara</span>
    </div>
    <div class="lopi-ev-list">${eventsHtml}</div>

    <div class="grat-form-box" style="margin-top:10px;margin-bottom:0">
      <div class="grat-lbl">Tambah Tanggal Penting Baru</div>
      <div class="lopi-ev-form">
        <input type="text" id="lopi-ev-title" class="grat-input" maxlength="40" placeholder="Nama momen (mis. Ulang Tahun)">
        <input type="date" id="lopi-ev-date" class="grat-input" value="2027-10-24">
        <button type="button" class="grat-primary-btn" onclick="window._addLopiEvent()">Simpan Tanggal</button>
      </div>
    </div>
  `;
}

/* ─── ACTIONS ─── */
export function openLopiModal() {
  const modal = document.getElementById('lopi-modal');
  if (modal) {
    modal.classList.add('open');
    renderLopiModal();
  }
}

export function closeLopiModal() {
  const modal = document.getElementById('lopi-modal');
  if (modal) modal.classList.remove('open');
}

function addLopiWish() {
  const inp = document.getElementById('lopi-wish-in');
  const text = (inp?.value || '').trim();
  if (!text) return;
  const list = loadWishlist();
  list.unshift({ id: 'w_' + Date.now(), text, done: false });
  saveWishlist(list);
  renderLopiModal();
}

function toggleLopiWish(id) {
  const list = loadWishlist();
  const item = list.find(w => w.id === id);
  if (item) item.done = !item.done;
  saveWishlist(list);
  renderLopiModal();
}

function deleteLopiWish(id) {
  saveWishlist(loadWishlist().filter(w => w.id !== id));
  renderLopiModal();
}

function addLopiEvent() {
  const tEl = document.getElementById('lopi-ev-title');
  const dEl = document.getElementById('lopi-ev-date');
  const title = (tEl?.value || '').trim();
  const date = (dEl?.value || '').trim();
  if (!title || !date) {
    if (window._moodlyToast) window._moodlyToast('Isi nama momen dan tanggalnya dulu ya.');
    return;
  }
  const list = loadEvents();
  list.push({ id: 'ev_' + Date.now(), title, date });
  saveEvents(list);
  renderLopiBanner();
  renderLopiModal();
  if (window._moodlyToast) window._moodlyToast('Tanggal penting disimpan.');
}

function deleteLopiEvent(id) {
  const list = loadEvents().filter(e => e.id !== id);
  if (!list.length) return;
  saveEvents(list);
  renderLopiBanner();
  renderLopiModal();
}

export function initLopi() {
  window._openLopiModal = openLopiModal;
  window._closeLopiModal = closeLopiModal;
  window._addLopiWish = addLopiWish;
  window._toggleLopiWish = toggleLopiWish;
  window._deleteLopiWish = deleteLopiWish;
  window._addLopiEvent = addLopiEvent;
  window._deleteLopiEvent = deleteLopiEvent;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLopiModal();
  });

  renderLopiBanner();
  if (lopiTimer) clearInterval(lopiTimer);
  lopiTimer = setInterval(renderLopiBanner, 60000);
}
