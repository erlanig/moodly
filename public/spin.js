/* ═══════════════════════════════════════
   MOODLY — spin.js
   Real Interactive Canvas Spinning Wheel
   Food, Cafe/Snack & Activity Spinner + Custom Items + Google Maps
   ═══════════════════════════════════════ */

const WEATHER_LOC_KEY = 'moodly_weather_loc_v1';
const CUSTOM_SPIN_KEY = 'moodly_spin_custom_v1';

const CATEGORIES = [
  { id: 'all',      label: 'Semua' },
  { id: 'food',     label: 'Makanan' },
  { id: 'cafe',     label: 'Kafe & Jajan' },
  { id: 'activity', label: 'Aktivitas' }
];

const DEFAULT_ITEMS = [
  // Makanan
  { name: 'Sushi',                cat: 'food',     hint: 'Cocok buat makan enak & santai' },
  { name: 'Ramen',                cat: 'food',     hint: 'Kuah hangat bikin mood naik' },
  { name: 'Sate Ayam',            cat: 'food',     hint: 'Gurih manis paling pas sore atau malam' },
  { name: 'Bakso & Mie',          cat: 'food',     hint: 'Comfort food yang selalu aman' },
  { name: 'Nasi Padang',          cat: 'food',     hint: 'Porsi puas dengan bumbu mantap' },
  { name: 'Dimsum',               cat: 'food',     hint: 'Ringan, hangat, enak buat sharing' },
  { name: 'Korean BBQ',           cat: 'food',     hint: 'Seru buat makan bareng pelan-pelan' },
  { name: 'Ayam Geprek',          cat: 'food',     hint: 'Pedas segar bikin melek' },
  { name: 'Pizza & Pasta',        cat: 'food',     hint: 'Enak dinikmati sambil ngobrol santai' },
  { name: 'Steak',                cat: 'food',     hint: 'Self-reward spesial hari ini' },
  { name: 'Mie Pedas',            cat: 'food',     hint: 'Cepat, gurih, dan bikin nagih' },
  { name: 'Shabu-Shabu',          cat: 'food',     hint: 'Hangat dan segar untuk cuaca dingin' },

  // Kafe & Jajan
  { name: 'Matcha & Pastry',      cat: 'cafe',     hint: 'Manis lembut untuk recharge energi' },
  { name: 'Kopi Susu',            cat: 'cafe',     hint: 'Teman santai di kafe favorit' },
  { name: 'Croissant',            cat: 'cafe',     hint: 'Wangi butter dan hangat' },
  { name: 'Gelato / Es Krim',     cat: 'cafe',     hint: 'Dingin manis penghilang penat' },
  { name: 'Batagor & Siomay',     cat: 'cafe',     hint: 'Jajanan klasik dengan bumbu kacang' },
  { name: 'Seblak',               cat: 'cafe',     hint: 'Pedas gurih buat mood booster' },
  { name: 'Martabak Manis',       cat: 'cafe',     hint: 'Camilan malam paling nikmat' },
  { name: 'Boba / Milk Tea',      cat: 'cafe',     hint: 'Segar dan manis untuk siang hari' },
  { name: 'Donut & Cookies',      cat: 'cafe',     hint: 'Camilan ringan teman ngobrol' },
  { name: 'Waffle / Churros',     cat: 'cafe',     hint: 'Renyah manis cocok buat sore hari' },

  // Aktivitas
  { name: 'Jalan di Taman',       cat: 'activity', hint: 'Cari udara segar dan lihat langit sore' },
  { name: 'Nonton Bioskop',       cat: 'activity', hint: 'Lepas penat sejenak di layar lebar' },
  { name: 'Photobox',             cat: 'activity', hint: 'Simpan kenangan baru buat IG Story' },
  { name: 'Ngopi & Baca',         cat: 'activity', hint: 'Waktu tenang berkualitas tanpa buru-buru' },
  { name: 'Main Arcade',          cat: 'activity', hint: 'Aktivitas seru biar ketawa bareng' },
  { name: 'Jalan ke Mall',        cat: 'activity', hint: 'Window shopping santai dan cari jajan' },
  { name: 'Piknik Santai',        cat: 'activity', hint: 'Bawa camilan dan duduk santai di luar' },
  { name: 'Galeri / Museum',      cat: 'activity', hint: 'Cari inspirasi visual yang tenang' },
  { name: 'Masak Bareng',         cat: 'activity', hint: 'Coba resep baru yang simpel' },
  { name: 'Jogging Ringan',       cat: 'activity', hint: 'Gerak sebentar biar badan segar' }
];

// Clean cohesive iOS pastel wheel palette
const WHEEL_PALETTE = [
  '#ff2d55', '#ffe4ea', '#ff6b8b', '#f5f5f7',
  '#ff8fa3', '#fff0f3', '#e0244a', '#f2e9ec'
];

let spinState = {
  loc: loadCurrentLoc(),
  cat: 'food',
  spinning: false,
  picked: null,
  angle: 0, // current wheel rotation in radians
  wheelItems: []
};

let animFrameId = null;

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

function buildWheelItems() {
  const all = [...loadCustomItems(), ...DEFAULT_ITEMS];
  const filtered = spinState.cat === 'all' ? all : all.filter(i => i.cat === spinState.cat);
  // Keep 8 to 12 readable slices on the wheel
  spinState.wheelItems = filtered.slice(0, 12);
  return spinState.wheelItems;
}

/* ─── DRAW REAL CANVAS SPINNING WHEEL ─── */
function drawWheel() {
  const canvas = document.getElementById('spin-wheel-canvas');
  if (!canvas) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const size = 264;
  if (canvas.width !== size * dpr) {
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
  }

  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 6;
  const items = spinState.wheelItems.length ? spinState.wheelItems : buildWheelItems();
  const n = items.length;
  const arc = (2 * Math.PI) / n;

  // Outer subtle rim
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 3, 0, 2 * Math.PI);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.stroke();

  for (let i = 0; i < n; i++) {
    const startA = spinState.angle + i * arc;
    const endA = startA + arc;
    const bg = WHEEL_PALETTE[i % WHEEL_PALETTE.length];
    const isDarkSlice = bg === '#ff2d55' || bg === '#e0244a' || bg === '#ff6b8b';

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startA, endA);
    ctx.closePath();
    ctx.fillStyle = bg;
    ctx.fill();

    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Draw slice text radially
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(startA + arc / 2);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isDarkSlice ? '#ffffff' : '#1c1c1e';
    ctx.font = '600 10.5px -apple-system, BlinkMacSystemFont, "Plus Jakarta Sans", sans-serif';
    const label = items[i].name.length > 13 ? items[i].name.slice(0, 12) + '..' : items[i].name;
    ctx.fillText(label, radius - 12, 0);
    ctx.restore();
  }

  // Inner center white circle
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, 2 * Math.PI);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.stroke();

  ctx.restore();
}

/* ─── REAL PHYSICS SPIN ANIMATION ─── */
function runSpin() {
  if (spinState.spinning) return;
  const items = spinState.wheelItems.length ? spinState.wheelItems : buildWheelItems();
  if (!items.length) return;

  spinState.spinning = true;
  spinState.picked = null;
  updateSpinResultUI();

  const n = items.length;
  const arc = (2 * Math.PI) / n;
  const startAngle = spinState.angle;
  // 5 to 7 full rotations + random final angle
  const extraSpins = (5 + Math.random() * 2.5) * 2 * Math.PI;
  const targetAngle = startAngle + extraSpins;
  const duration = 3600;
  const t0 = performance.now();

  function animate(now) {
    const elapsed = now - t0;
    const progress = Math.min(1, elapsed / duration);
    // Smooth quartic ease-out (feels like a real physical wheel)
    const easeOut = 1 - Math.pow(1 - progress, 4);
    spinState.angle = startAngle + (targetAngle - startAngle) * easeOut;
    drawWheel();

    if (progress < 1) {
      animFrameId = requestAnimationFrame(animate);
    } else {
      spinState.spinning = false;
      spinState.angle = spinState.angle % (2 * Math.PI);

      // Pointer is at top (-PI/2 or 3*PI/2). Find which slice is under the pointer.
      const pointerAngle = (3 * Math.PI) / 2;
      let rel = (pointerAngle - spinState.angle) % (2 * Math.PI);
      if (rel < 0) rel += 2 * Math.PI;
      const winIndex = Math.floor(rel / arc) % n;

      spinState.picked = items[winIndex];
      updateSpinResultUI();
    }
  }

  if (animFrameId) cancelAnimationFrame(animFrameId);
  animFrameId = requestAnimationFrame(animate);
}

function updateSpinResultUI() {
  const resBox = document.getElementById('spin-result-box');
  const btn = document.getElementById('spin-go-btn');
  if (btn) {
    btn.disabled = spinState.spinning;
    btn.textContent = spinState.spinning ? 'Memutar...' : spinState.picked ? 'Putar Lagi' : 'Putar Roda';
  }
  if (!resBox) return;

  const cityName = spinState.loc?.name || 'terdekat';
  if (spinState.spinning) {
    resBox.innerHTML = `<div class="spin-res-k">Roda sedang berputar...</div>`;
    return;
  }

  if (spinState.picked) {
    const p = spinState.picked;
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name} terdekat ${cityName}`)}`;
    resBox.innerHTML = `
      <div class="spin-res-card">
        <div class="spin-res-k">${catLabel(p.cat)} Terpilih</div>
        <div class="spin-res-v">${escapeHtml(p.name)}</div>
        <div class="spin-res-hint">${escapeHtml(p.hint || '')}</div>
        <a href="${mapsUrl}" target="_blank" rel="noopener" class="spin-maps-btn">Cari ${escapeHtml(p.name)} di Google Maps</a>
      </div>
    `;
  } else {
    resBox.innerHTML = `<div class="spin-res-k">Tekan SPIN di tengah roda atau tombol Putar di bawah</div>`;
  }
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
  buildWheelItems();
  renderSpinModal();
  if (window._moodlyToast) window._moodlyToast(`"${name}" ditambahkan ke roda spin.`);
}

function deleteCustomSpinItem(id) {
  saveCustomItems(loadCustomItems().filter(x => x.id !== id));
  if (spinState.picked?.id === id) spinState.picked = null;
  buildWheelItems();
  renderSpinModal();
}

function renderSpinModal() {
  const body = document.getElementById('spin-modal-body');
  if (!body) return;

  buildWheelItems();
  const customList = loadCustomItems();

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
    <div class="grat-cat-row" style="margin-top:0;margin-bottom:14px;justify-content:center">
      ${CATEGORIES.map(c => `
        <button type="button" class="grat-cat-chip ${c.id === spinState.cat ? 'active' : ''}" onclick="window._setSpinCat('${c.id}')">${c.label}</button>
      `).join('')}
    </div>

    <div class="wheel-stage">
      <div class="wheel-pointer" aria-hidden="true"></div>
      <canvas id="spin-wheel-canvas" width="264" height="264"></canvas>
      <button type="button" class="wheel-center-btn" aria-label="Putar roda" onclick="window._runSpin()">SPIN</button>
    </div>

    <div id="spin-result-box" class="spin-result-box"></div>

    <div class="foc-controls" style="margin-top:12px">
      <button type="button" id="spin-go-btn" class="grat-primary-btn" onclick="window._runSpin()">Putar Roda</button>
    </div>

    <div class="grat-form-box" style="margin-top:14px;margin-bottom:0">
      <label for="spin-custom-in" class="grat-lbl">Tambah Pilihan ke Roda</label>
      <div class="lopi-add-row" style="margin-bottom:0">
        <input type="text" id="spin-custom-in" class="grat-input" maxlength="32" placeholder="Misal: Sushi Tei, Seblak, Nonton..." onkeydown="if(event.key==='Enter')window._addCustomSpinItem()">
        <button type="button" class="lopi-add-btn" onclick="window._addCustomSpinItem()">Tambah</button>
      </div>
      ${customHtml}
    </div>
  `;

  drawWheel();
  updateSpinResultUI();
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
  if (spinState.spinning) return;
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
