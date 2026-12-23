/* ═══════════════════════════════════════
   MOODLY — gratitude.js
   Gratitude Jar (Toples Syukur) & Time Capsule (Kapsul Waktu)
   Clean iOS minimalist design, localStorage-backed
   ═══════════════════════════════════════ */

const GRAT_KEY = 'moodly_gratitude_v1';
const CAPS_KEY = 'moodly_capsules_v1';

const GRAT_CATS = ['Hal Kecil', 'Diri Sendiri', 'Orang Terdekat', 'Pencapaian'];

let activeTab = 'jar'; // 'jar' | 'capsule'
let selectedCat = 'Hal Kecil';
let randomRecallId = null;

function loadGratitudes() {
  try {
    const raw = localStorage.getItem(GRAT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveGratitudes(list) {
  try { localStorage.setItem(GRAT_KEY, JSON.stringify(list)); } catch {}
}

function loadCapsules() {
  try {
    const raw = localStorage.getItem(CAPS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCapsules(list) {
  try { localStorage.setItem(CAPS_KEY, JSON.stringify(list)); } catch {}
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDateId(isoOrTs) {
  const d = new Date(isoOrTs);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addMonthsIso(months) {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysUntil(dateIso) {
  const today = new Date(getTodayIso() + 'T00:00:00');
  const target = new Date(dateIso + 'T00:00:00');
  return Math.ceil((target - today) / 86400000);
}

/* ─── HOME ENTRY CARD ─── */
export function renderGratitudeHomeCard() {
  const wrap = document.getElementById('gratitude-home-btn');
  if (!wrap) return;

  const grats = loadGratitudes();
  const caps = loadCapsules();
  const today = getTodayIso();
  const readyCaps = caps.filter(c => c.unlockDate <= today && !c.opened).length;

  let subText = 'Tulis syukur & surat masa depan';
  if (readyCaps > 0) {
    subText = `${readyCaps} kapsul siap dibuka`;
  } else if (grats.length > 0 || caps.length > 0) {
    subText = `${grats.length} syukur · ${caps.length} kapsul`;
  }

  const subEl = wrap.querySelector('.pos-sub');
  const dotEl = wrap.querySelector('.pos-badge-dot');
  if (subEl) subEl.textContent = subText;
  if (dotEl) dotEl.style.display = readyCaps > 0 ? 'inline-block' : 'none';
}

/* ─── MODAL RENDERING ─── */
function renderGratitudeModalBody() {
  const body = document.getElementById('grat-modal-body');
  if (!body) return;

  document.querySelectorAll('.grat-seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });

  if (activeTab === 'jar') {
    renderJarTab(body);
  } else {
    renderCapsuleTab(body);
  }
}

function renderJarTab(body) {
  const grats = loadGratitudes();
  const recalled = randomRecallId ? grats.find(g => g.id === randomRecallId) : null;

  const recallHtml = recalled ? `
    <div class="grat-recall-card">
      <div class="grat-recall-top">
        <span class="grat-recall-tag">Ingatan Baik · ${formatDateId(recalled.ts)}</span>
        <button type="button" class="grat-recall-close" aria-label="Tutup ingatan" onclick="window._clearGratRecall()">Tutup</button>
      </div>
      <div class="grat-recall-txt">"${escapeHtml(recalled.text)}"</div>
    </div>
  ` : '';

  const listHtml = grats.length
    ? grats.map(g => `
        <div class="grat-item">
          <div class="grat-item-top">
            <span class="grat-cat-pill">${escapeHtml(g.cat || 'Hal Kecil')}</span>
            <div class="grat-item-right">
              <span class="grat-date">${formatDateId(g.ts)}</span>
              <button type="button" class="grat-del-btn" aria-label="Hapus catatan syukur" onclick="window._deleteGratitude('${g.id}')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>
          </div>
          <div class="grat-item-txt">${escapeHtml(g.text)}</div>
        </div>
      `).join('')
    : `<div class="grat-empty">Belum ada catatan syukur. Mulai dari satu hal kecil yang membuatmu tenang hari ini.</div>`;

  body.innerHTML = `
    <div class="grat-form-box">
      <label for="grat-input" class="grat-lbl">Apa satu hal baik yang kamu syukuri hari ini?</label>
      <textarea id="grat-input" class="grat-textarea" rows="3" maxlength="280" placeholder="Contoh: Tadi minum kopi hangat dan bisa istirahat sebentar..."></textarea>

      <div class="grat-cat-row">
        ${GRAT_CATS.map(c => `
          <button type="button" class="grat-cat-chip ${c === selectedCat ? 'active' : ''}" onclick="window._setGratCat('${c}')">${c}</button>
        `).join('')}
      </div>

      <div class="grat-btn-row">
        <button type="button" class="grat-primary-btn" onclick="window._addGratitude()">Simpan ke Toples</button>
        ${grats.length >= 2 ? `<button type="button" class="grat-sec-btn" onclick="window._drawRandomGrat()">Ingatan Acak</button>` : ''}
      </div>
    </div>

    ${recallHtml}

    <div class="grat-list-hd">
      <span>Isi Toples Syukur</span>
      <span class="grat-count">${grats.length} catatan</span>
    </div>
    <div class="grat-list">${listHtml}</div>
  `;
}

function renderCapsuleTab(body) {
  const caps = loadCapsules();
  const today = getTodayIso();
  const defaultUnlock = addMonthsIso(1);

  const listHtml = caps.length
    ? caps.map(c => {
        const isReady = c.unlockDate <= today;
        const left = daysUntil(c.unlockDate);

        if (!isReady) {
          return `
            <div class="caps-item locked">
              <div class="caps-item-hd">
                <div class="caps-lock-ic" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
                </div>
                <div class="caps-meta">
                  <div class="caps-title">${escapeHtml(c.title)}</div>
                  <div class="caps-sub">Terbuka dalam ${left} hari · ${formatDateId(c.unlockDate + 'T00:00:00')}</div>
                </div>
                <button type="button" class="grat-del-btn" aria-label="Hapus kapsul" onclick="window._deleteCapsule('${c.id}')">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
                </button>
              </div>
              <div class="caps-sealed-note">Terkunci sejak ${formatDateId(c.createdAt)}. Isi surat baru bisa dibaca saat waktunya tiba.</div>
            </div>
          `;
        }

        if (isReady && !c.opened) {
          return `
            <div class="caps-item ready">
              <div class="caps-item-hd">
                <div class="caps-lock-ic ready" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 7.4-2"/></svg>
                </div>
                <div class="caps-meta">
                  <div class="caps-title">${escapeHtml(c.title)}</div>
                  <div class="caps-sub">Siap dibuka · Ditulis ${formatDateId(c.createdAt)}</div>
                </div>
              </div>
              <button type="button" class="grat-primary-btn" style="margin-top:10px" onclick="window._unlockCapsule('${c.id}')">Buka Kapsul Waktu</button>
            </div>
          `;
        }

        return `
          <div class="caps-item opened">
            <div class="caps-item-hd">
              <div class="caps-meta">
                <div class="caps-title">${escapeHtml(c.title)}</div>
                <div class="caps-sub">Ditulis ${formatDateId(c.createdAt)} · Dibuka ${formatDateId(c.openedAt || c.unlockDate)}</div>
              </div>
              <button type="button" class="grat-del-btn" aria-label="Hapus kapsul" onclick="window._deleteCapsule('${c.id}')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <div class="caps-body-txt">${escapeHtml(c.message)}</div>
          </div>
        `;
      }).join('')
    : `<div class="grat-empty">Belum ada kapsul waktu. Tulis surat singkat untuk dirimu sendiri di masa depan.</div>`;

  body.innerHTML = `
    <div class="grat-form-box">
      <label for="caps-title-in" class="grat-lbl">Judul Surat</label>
      <input type="text" id="caps-title-in" class="grat-input" maxlength="60" placeholder="Contoh: Untuk diriku bulan depan">

      <label for="caps-msg-in" class="grat-lbl" style="margin-top:10px">Pesan untuk Masa Depan</label>
      <textarea id="caps-msg-in" class="grat-textarea" rows="3" maxlength="600" placeholder="Tulis harapan, doa, atau pengingat hangat..."></textarea>

      <label for="caps-date-in" class="grat-lbl" style="margin-top:10px">Tanggal Terbuka</label>
      <div class="caps-preset-row">
        <button type="button" class="grat-cat-chip" onclick="window._setCapsPreset(1)">1 Bulan</button>
        <button type="button" class="grat-cat-chip" onclick="window._setCapsPreset(3)">3 Bulan</button>
        <button type="button" class="grat-cat-chip" onclick="window._setCapsPreset(6)">6 Bulan</button>
        <button type="button" class="grat-cat-chip" onclick="window._setCapsPreset(12)">1 Tahun</button>
      </div>
      <input type="date" id="caps-date-in" class="grat-input" value="${defaultUnlock}" min="${today}">

      <button type="button" class="grat-primary-btn" style="margin-top:12px" onclick="window._addCapsule()">Kunci Kapsul Waktu</button>
    </div>

    <div class="grat-list-hd">
      <span>Daftar Kapsul</span>
      <span class="grat-count">${caps.length} kapsul</span>
    </div>
    <div class="grat-list">${listHtml}</div>
  `;
}

/* ─── ACTIONS ─── */
export function openGratitudeModal(tab = 'jar') {
  activeTab = tab;
  const modal = document.getElementById('gratitude-modal');
  if (modal) {
    modal.classList.add('open');
    renderGratitudeModalBody();
  }
}

export function closeGratitudeModal() {
  const modal = document.getElementById('gratitude-modal');
  if (modal) modal.classList.remove('open');
}

function switchGratTab(tab) {
  activeTab = tab;
  renderGratitudeModalBody();
}

function setGratCat(cat) {
  selectedCat = cat;
  renderGratitudeModalBody();
}

function addGratitude() {
  const inp = document.getElementById('grat-input');
  const text = (inp?.value || '').trim();
  if (!text) {
    if (window._moodlyToast) window._moodlyToast('Tulis satu hal yang disyukuri dulu ya.');
    return;
  }
  const list = loadGratitudes();
  list.unshift({
    id: 'g_' + Date.now(),
    text,
    cat: selectedCat,
    ts: Date.now()
  });
  saveGratitudes(list);
  renderGratitudeHomeCard();
  renderGratitudeModalBody();
  if (window._moodlyToast) window._moodlyToast('Tersimpan di Toples Syukur.');
}

function deleteGratitude(id) {
  const list = loadGratitudes().filter(g => g.id !== id);
  saveGratitudes(list);
  if (randomRecallId === id) randomRecallId = null;
  renderGratitudeHomeCard();
  renderGratitudeModalBody();
}

function drawRandomGrat() {
  const list = loadGratitudes();
  if (!list.length) return;
  const pool = list.length > 1 ? list.filter(g => g.id !== randomRecallId) : list;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  randomRecallId = pick.id;
  renderGratitudeModalBody();
}

function clearGratRecall() {
  randomRecallId = null;
  renderGratitudeModalBody();
}

function setCapsPreset(months) {
  const inp = document.getElementById('caps-date-in');
  if (inp) inp.value = addMonthsIso(months);
}

function addCapsule() {
  const titleEl = document.getElementById('caps-title-in');
  const msgEl = document.getElementById('caps-msg-in');
  const dateEl = document.getElementById('caps-date-in');

  const title = (titleEl?.value || '').trim() || 'Surat untuk Diriku';
  const message = (msgEl?.value || '').trim();
  const unlockDate = (dateEl?.value || '').trim();

  if (!message) {
    if (window._moodlyToast) window._moodlyToast('Tulis isi surat kapsul dulu ya.');
    return;
  }
  if (!unlockDate) {
    if (window._moodlyToast) window._moodlyToast('Pilih tanggal terbuka kapsul.');
    return;
  }

  const list = loadCapsules();
  list.unshift({
    id: 'c_' + Date.now(),
    title,
    message,
    unlockDate,
    createdAt: Date.now(),
    opened: false
  });
  saveCapsules(list);
  renderGratitudeHomeCard();
  renderGratitudeModalBody();
  if (window._moodlyToast) window._moodlyToast('Kapsul waktu berhasil dikunci.');
}

function unlockCapsule(id) {
  const list = loadCapsules();
  const item = list.find(c => c.id === id);
  if (!item) return;
  item.opened = true;
  item.openedAt = Date.now();
  saveCapsules(list);
  renderGratitudeHomeCard();
  renderGratitudeModalBody();
}

function deleteCapsule(id) {
  const list = loadCapsules().filter(c => c.id !== id);
  saveCapsules(list);
  renderGratitudeHomeCard();
  renderGratitudeModalBody();
}

export function initGratitude() {
  window._openGratitudeModal = openGratitudeModal;
  window._closeGratitudeModal = closeGratitudeModal;
  window._switchGratTab = switchGratTab;
  window._setGratCat = setGratCat;
  window._addGratitude = addGratitude;
  window._deleteGratitude = deleteGratitude;
  window._drawRandomGrat = drawRandomGrat;
  window._clearGratRecall = clearGratRecall;
  window._setCapsPreset = setCapsPreset;
  window._addCapsule = addCapsule;
  window._unlockCapsule = unlockCapsule;
  window._deleteCapsule = deleteCapsule;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeGratitudeModal();
  });

  renderGratitudeHomeCard();
}
