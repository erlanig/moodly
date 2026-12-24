/* ═══════════════════════════════════════
   MOODLY — spin.js
   Instant Food, Cafe/Snack & Activity Spinner
   + Custom user items + Direct Google Maps nearby search
   ═══════════════════════════════════════ */

const WEATHER_LOC_KEY  = 'moodly_weather_loc_v1';
const CUSTOM_SPIN_KEY  = 'moodly_spin_custom_v1';

const CATEGORIES = [
  { id: 'all',      label: 'Semua' },
  { id: 'food',     label: 'Makanan' },
  { id: 'cafe',     label: 'Kafe & Jajan' },
  { id: 'activity', label: 'Aktivitas' }
];

const DEFAULT_ITEMS = [
  // Makanan
  { name: 'Sushi',                 cat: 'food',     hint: 'Cocok buat makan enak & santai' },
  { name: 'Ramen',                 cat: 'food',     hint: 'Kuah hangat bikin mood naik' },
  { name: 'Sate Ayam / Maranggi',  cat: 'food',     hint: 'Gurih manis paling pas sore atau malam' },
  { name: 'Bakso & Mie Ayam',      cat: 'food',     hint: 'Comfort food yang selalu aman' },
  { name: 'Nasi Padang',           cat: 'food',     hint: 'Porsi puas dengan bumbu mantap' },
  { name: 'Dimsum',                cat: 'food',     hint: 'Ringan, hangat, enak buat sharing' },
  { name: 'Korean BBQ / Grill',    cat: 'food',     hint: 'Seru buat makan bareng pelan-pelan' },
  { name: 'Ayam Geprek / Penyet',  cat: 'food',     hint: 'Pedas segar bikin melek' },
  { name: 'Pizza & Pasta',         cat: 'food',     hint: 'Enak dinikmati sambil ngobrol santai' },
  { name: 'Steak',                 cat: 'food',     hint: 'Self-reward spesial hari ini' },
  { name: 'Mie Pedas / Mie Yamin', cat: 'food',     hint: 'Cepat, gurih, dan bikin nagih' },
  { name: 'Shabu-Shabu',           cat: 'food',     hint: 'Hangat dan segar untuk cuaca dingin' },
  { name: 'Soto / Sop Buntut',     cat: 'food',     hint: 'Berkuah hangat dan menenangkan' },
  { name: 'Rice Bowl / Teriyaki',  cat: 'food',     hint: 'Praktis, rapi, dan mengenyangkan' },
  { name: 'Nasi Goreng Spesial',   cat: 'food',     hint: 'Pilihan klasik anti gagal' },
  { name: 'Bebek / Ayam Bakar',    cat: 'food',     hint: 'Harum smoky dengan sambal segar' },

  // Kafe & Jajan
  { name: 'Matcha Latte & Pastry', cat: 'cafe',     hint: 'Manis lembut untuk recharge energi' },
  { name: 'Kopi Susu Gula Aren',   cat: 'cafe',     hint: 'Teman santai di kafe favorit' },
  { name: 'Croissant & Bakery',    cat: 'cafe',     hint: 'Wangi butter dan hangat' },
  { name: 'Gelato / Es Krim',      cat: 'cafe',     hint: 'Dingin manis penghilang penat' },
  { name: 'Batagor & Siomay',      cat: 'cafe',     hint: 'Jajanan klasik dengan bumbu kacang' },
  { name: 'Seblak',                cat: 'cafe',     hint: 'Pedas gurih buat mood booster' },
  { name: 'Martabak Manis',        cat: 'cafe',     hint: 'Camilan malam paling nikmat' },
  { name: 'Boba / Milk Tea',       cat: 'cafe',     hint: 'Segar dan manis untuk siang hari' },
  { name: 'Donut & Cookies',       cat: 'cafe',     hint: 'Camilan ringan teman ngobrol' },
  { name: 'Toast & Sandwich',      cat: 'cafe',     hint: 'Cukup mengenyangkan tanpa terlalu berat' },
  { name: 'Waffle / Churros',      cat: 'cafe',     hint: 'Renyah manis cocok buat sore hari' },
  { name: 'Es Buah / Dessert Bowl',cat: 'cafe',     hint: 'Segar dan ringan' },

  // Aktivitas
  { name: 'Jalan Sore di Taman',   cat: 'activity', hint: 'Cari udara segar dan lihat langit sore' },
  { name: 'Nonton Bioskop',        cat: 'activity', hint: 'Lepas penat sejenak di layar lebar' },
  { name: 'Photobox / Hunting Foto', cat: 'activity', hint: 'Simpan kenangan baru buat IG Story' },
  { name: 'Ngopi & Baca Buku',     cat: 'activity', hint: 'Waktu tenang berkualitas tanpa buru-buru' },
  { name: 'Main Arcade / Bowling', cat: 'activity', hint: 'Aktivitas seru biar ketawa bareng' },
  { name: 'Jalan-jalan di Mall',   cat: 'activity', hint: 'Window shopping santai dan cari jajan' },
  { name: 'Piknik Santai',         cat: 'activity', hint: 'Bawa camilan dan duduk santai di luar' },
  { name: 'Kunjungi Galeri / Museum', cat: 'activity', hint: 'Cari inspirasi visual yang tenang' },
  { name: 'Masak Bareng di Rumah', cat: 'activity', hint: 'Coba resep baru yang simpel' },
  { name: 'Jogging / Olahraga Ringan', cat: 'activity', hint: 'Gerak sebentar biar badan segar' },
  { name: 'Main Board Game / Kafe', cat: 'activity', hint: 'Seru untuk isi waktu akhir pekan' },
  { name: 'Night Ride & Cari Jajan', cat: 'activity', hint: 'Keliling santai menikmati suasana malam' }
];

let spinState = {
  loc: loadCurrentLoc(),
  cat: 'all',
  spinning: false,
  picked: null,
  rollingName: ''
};

function loadCurrentLoc() {
  try {
    const raw = localStorage.getItem(WEATHER_LOC_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && p.name) return p;
    }
  } catch {}
  return { name: 'Bandung', lat: -6.9175, lon: 107.6191 };
}

function loadCustomItems() {
  try {
    const raw = localStorage.getItem(CUSTOM_SPIN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomItems(list) {
  try { localStorage.setItem(CUSTOM_SPIN_KEY, JSON.stringify(list)); } catch {}
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function catLabel(id) {
  if (id === 'food') return 'Makanan';
  if (id === 'cafe') return 'Kafe & Jajan';
  if (id === 'activity') return 'Aktivitas';
  return 'Pilihan';
}

function getAllItems() {
  return [...loadCustomItems(), ...DEFAULT_ITEMS];
}

function getFilteredPool() {
  const all = getAllItems();
  if (spinState.cat === 'all') return all;
  return all.filter(i => i.cat === spinState.cat);
}

/* ─── INSTANT SMOOTH SPIN ─── */
function runSpin() {
  if (spinState.spinning) return;
  const pool = getFilteredPool();
  if (!pool.length) return;

  spinState.spinning = true;
  spinState.picked = null;
  let step = 0;
  const totalSteps = 18;

  function tick() {
    const rand = pool[Math.floor(Math.random() * pool.length)];
    spinState.rollingName = rand.name;
    renderSpinModal();
    step++;
    if (step < totalSteps) {
      const delay = 45 + step * 14;
      setTimeout(tick, delay);
    } else {
      spinState.spinning = false;
      spinState.picked = rand;
      renderSpinModal();
    }
  }
  tick();
}

function addCustomSpinItem() {
  const inp = document.getElementById('spin-custom-in');
  const name = (inp?.value || '').trim();
  if (!name) return;
  const cat = spinState.cat === 'all' ? 'food' : spinState.cat;
  const list = loadCustomItems();
  list.unshift({
    id: 'cs_' + Date.now(),
    name,
    cat,
    hint: 'Pilihan favoritmu sendiri',
    custom: true
  });
  saveCustomItems(list);
  renderSpinModal();
  if (window._moodlyToast) window._moodlyToast(`"${name}" ditambahkan ke daftar spin.`);
}

function deleteCustomSpinItem(id) {
  saveCustomItems(loadCustomItems().filter(x => x.id !== id));
  if (spinState.picked?.id === id) spinState.picked = null;
  renderSpinModal();
}

/* ─── MODAL RENDERING ─── */
function renderSpinModal() {
  const body = document.getElementById('spin-modal-body');
  if (!body) return;

  const pool = getFilteredPool();
  const customList = loadCustomItems();
  const cityName = spinState.loc?.name || 'terdekat';

  let mapsUrl = '#';
  if (spinState.picked) {
    const q = encodeURIComponent(`${spinState.picked.name} terdekat ${cityName}`);
    mapsUrl = `https://www.google.com/maps/search/?api=1&query=${q}`;
  }

  let stageHtml = '';
  if (spinState.spinning) {
    stageHtml = `
      <div class="spin-stage rolling">
        <div class="spin-stage-k">Mengacak pilihan...</div>
        <div class="spin-stage-v">${escapeHtml(spinState.rollingName)}</div>
      </div>
    `;
  } else if (spinState.picked) {
    const p = spinState.picked;
    stageHtml = `
      <div class="spin-stage picked">
        <div class="spin-stage-k">${catLabel(p.cat)}</div>
        <div class="spin-stage-v">${escapeHtml(p.name)}</div>
        <div class="spin-stage-area">${escapeHtml(p.hint || '')}</div>
        <a href="${mapsUrl}" target="_blank" rel="noopener" class="spin-maps-btn">
          Cari ${escapeHtml(p.name)} di Google Maps
        </a>
      </div>
    `;
  } else {
    stageHtml = `
      <div class="spin-stage">
        <div class="spin-stage-k">Bingung mau makan, jajan, atau ngapain?</div>
        <div class="spin-stage-v" style="font-size:17px">Tekan Putar untuk pilih acak</div>
        <div class="spin-stage-area">${pool.length} ide siap diputar</div>
      </div>
    `;
  }

  const customHtml = customList.length ? `
    <div class="spin-custom-tags">
      ${customList.map(c => `
        <span class="spin-custom-pill">
          ${escapeHtml(c.name)}
          <button type="button" aria-label="Hapus ${escapeHtml(c.name)}" onclick="window._deleteCustomSpinItem('${c.id}')">×</button>
        </span>
      `).join('')}
    </div>
  ` : '';

  body.innerHTML = `
    <div class="spin-filter-lbl">Kategori Spin</div>
    <div class="grat-cat-row" style="margin-top:6px;margin-bottom:14px">
      ${CATEGORIES.map(c => `
        <button type="button" class="grat-cat-chip ${c.id === spinState.cat ? 'active' : ''}" onclick="window._setSpinCat('${c.id}')">${c.label}</button>
      `).join('')}
    </div>

    ${stageHtml}

    <div class="foc-controls" style="margin-top:14px">
      <button type="button" class="grat-primary-btn" onclick="window._runSpin()" ${spinState.spinning ? 'disabled' : ''}>
        ${spinState.spinning ? 'Memutar...' : spinState.picked ? 'Putar Lagi' : 'Putar Pilihan'}
      </button>
    </div>

    <div class="grat-form-box" style="margin-top:14px;margin-bottom:0">
      <label for="spin-custom-in" class="grat-lbl">Tambah Pilihan Sendiri</label>
      <div class="lopi-add-row" style="margin-bottom:0">
        <input type="text" id="spin-custom-in" class="grat-input" maxlength="40" placeholder="Misal: Seblak, Sushi Tei, Nonton..." onkeydown="if(event.key==='Enter')window._addCustomSpinItem()">
        <button type="button" class="lopi-add-btn" onclick="window._addCustomSpinItem()">Tambah</button>
      </div>
      ${customHtml}
    </div>
  `;
}

export function openSpinModal() {
  const modal = document.getElementById('spin-modal');
  if (modal) {
    modal.classList.add('open');
    spinState.loc = loadCurrentLoc();
    renderSpinModal();
  }
}

export function closeSpinModal() {
  const modal = document.getElementById('spin-modal');
  if (modal) modal.classList.remove('open');
}

function setSpinCat(cat) {
  spinState.cat = cat;
  spinState.picked = null;
  renderSpinModal();
}

export function initSpin() {
  window._openSpinModal = openSpinModal;
  window._closeSpinModal = closeSpinModal;
  window._setSpinCat = setSpinCat;
  window._runSpin = runSpin;
  window._addCustomSpinItem = addCustomSpinItem;
  window._deleteCustomSpinItem = deleteCustomSpinItem;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSpinModal();
  });
}
