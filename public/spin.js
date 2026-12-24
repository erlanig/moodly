/* ═══════════════════════════════════════
   MOODLY — spin.js
   Location-Based Food, Snack & Place Spinner (Max 15km)
   Live data via OpenStreetMap Overpass API + Google Maps links
   ═══════════════════════════════════════ */

const WEATHER_LOC_KEY = 'moodly_weather_loc_v1';
const SPIN_CACHE_KEY  = 'moodly_spin_places_v1';

const CATEGORIES = [
  { id: 'all',     label: 'Semua' },
  { id: 'food',    label: 'Makanan' },
  { id: 'cafe',    label: 'Kafe & Jajanan' },
  { id: 'hangout', label: 'Tempat Jalan' }
];

const RADII_KM = [3, 5, 10, 15];

// Curated Bandung fallback if Overpass API is temporarily busy/offline
const BANDUNG_FALLBACK = [
  { name: 'Giur Bistro', cat: 'food', area: 'Jl. Aria Jipang, Bandung', lat: -6.9009, lon: 107.6143 },
  { name: 'Kopi Toko Djawa', cat: 'cafe', area: 'Braga, Bandung', lat: -6.9178, lon: 107.6095 },
  { name: 'Two Hands Full', cat: 'cafe', area: 'Sukajadi, Bandung', lat: -6.8902, lon: 107.5974 },
  { name: 'Sate Maulana Yusuf', cat: 'food', area: 'Citarum, Bandung', lat: -6.9022, lon: 107.6184 },
  { name: 'Batagor Kingsley', cat: 'food', area: 'Veteran, Bandung', lat: -6.9199, lon: 107.6152 },
  { name: 'Sejiwa Coffee', cat: 'cafe', area: 'Progo, Bandung', lat: -6.9057, lon: 107.6161 },
  { name: 'Taman Hutan Raya Ir. H. Djuanda', cat: 'hangout', area: 'Dago Pakar, Bandung', lat: -6.8586, lon: 107.6326 },
  { name: 'Braga City Walk & Jalan Braga', cat: 'hangout', area: 'Braga, Bandung', lat: -6.9175, lon: 107.6094 },
  { name: 'Mie Naripan', cat: 'food', area: 'Naripan, Bandung', lat: -6.9204, lon: 107.6147 },
  { name: 'Kopi Kisah Manis', cat: 'cafe', area: 'Abdul Rahman Saleh, Bandung', lat: -6.9094, lon: 107.5902 },
  { name: 'Hummingbird Eatery', cat: 'food', area: 'Progo, Bandung', lat: -6.9052, lon: 107.6165 },
  { name: 'Kiara Artha Park', cat: 'hangout', area: 'Kiaracondong, Bandung', lat: -6.9160, lon: 107.6416 }
];

let spinState = {
  loc: loadCurrentLoc(),
  cat: 'all',
  radiusKm: 15,
  loading: false,
  places: [],
  sourceNote: '',
  spinning: false,
  picked: null,
  rollingName: ''
};

function loadCurrentLoc() {
  try {
    const raw = localStorage.getItem(WEATHER_LOC_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p.lat === 'number' && typeof p.lon === 'number') return p;
    }
  } catch {}
  return { name: 'Bandung', lat: -6.9175, lon: 107.6191 };
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function classifyOsmTag(tags) {
  const a = tags?.amenity || '';
  const l = tags?.leisure || '';
  const t = tags?.tourism || '';
  if (['cafe', 'ice_cream', 'bakery'].includes(a) || tags?.shop === 'bakery') return 'cafe';
  if (['park', 'garden'].includes(l) || ['viewpoint', 'attraction', 'museum'].includes(t)) return 'hangout';
  return 'food';
}

function catLabel(id) {
  if (id === 'food') return 'Makanan & Resto';
  if (id === 'cafe') return 'Kafe & Jajanan';
  if (id === 'hangout') return 'Tempat Jalan';
  return 'Rekomendasi';
}

/* ─── FETCH REAL PLACES WITHIN RADIUS (MAX 15 KM) ─── */
async function fetchNearbyPlaces(force = false) {
  spinState.loc = loadCurrentLoc();
  const { lat, lon, name } = spinState.loc;
  const radiusM = Math.min(15, Math.max(1, spinState.radiusKm)) * 1000;
  const cacheKey = `${lat.toFixed(2)}_${lon.toFixed(2)}_${spinState.radiusKm}`;

  if (!force) {
    try {
      const raw = localStorage.getItem(SPIN_CACHE_KEY);
      if (raw) {
        const c = JSON.parse(raw);
        if (c && c.key === cacheKey && (Date.now() - c.ts) < 30 * 60 * 1000 && Array.isArray(c.places) && c.places.length) {
          spinState.places = c.places;
          spinState.sourceNote = `${c.places.length} tempat dalam radius ${spinState.radiusKm} km dari ${name}`;
          renderSpinModal();
          return;
        }
      }
    } catch {}
  }

  spinState.loading = true;
  renderSpinModal();

  const query = `
    [out:json][timeout:12];
    (
      node["amenity"~"restaurant|cafe|fast_food|ice_cream|food_court"]["name"](around:${radiusM},${lat},${lon});
      node["shop"="bakery"]["name"](around:${radiusM},${lat},${lon});
      node["leisure"="park"]["name"](around:${radiusM},${lat},${lon});
      node["tourism"~"attraction|viewpoint"]["name"](around:${radiusM},${lat},${lon});
    );
    out body 80;
  `;

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: 'data=' + encodeURIComponent(query),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });
    if (!res.ok) throw new Error('Overpass busy');
    const json = await res.json();
    const seen = new Set();
    const places = [];

    (json.elements || []).forEach(el => {
      const pname = (el.tags?.name || '').trim();
      if (!pname || seen.has(pname.toLowerCase())) return;
      seen.add(pname.toLowerCase());
      const dist = haversineKm(lat, lon, el.lat, el.lon);
      if (dist <= spinState.radiusKm) {
        places.push({
          name: pname,
          cat: classifyOsmTag(el.tags),
          area: el.tags?.['addr:street'] || el.tags?.['addr:suburb'] || name,
          lat: el.lat,
          lon: el.lon,
          distKm: Number(dist.toFixed(1))
        });
      }
    });

    if (places.length >= 3) {
      spinState.places = places;
      spinState.sourceNote = `${places.length} tempat ditemukan dalam radius ${spinState.radiusKm} km dari ${name}`;
      try {
        localStorage.setItem(SPIN_CACHE_KEY, JSON.stringify({ key: cacheKey, ts: Date.now(), places }));
      } catch {}
    } else {
      throw new Error('Few results');
    }
  } catch {
    // Fallback to curated Bandung list if near Bandung, or generic suggestions
    const nearBandung = haversineKm(lat, lon, -6.9175, 107.6191) <= 30;
    if (nearBandung) {
      spinState.places = BANDUNG_FALLBACK.map(p => ({
        ...p,
        distKm: Number(haversineKm(lat, lon, p.lat, p.lon).toFixed(1))
      })).filter(p => p.distKm <= spinState.radiusKm);
      spinState.sourceNote = `Daftar kurasi populer sekitar Bandung (maks. ${spinState.radiusKm} km)`;
    } else {
      spinState.places = [
        { name: `Kuliner Populer di ${name}`, cat: 'food', area: name, distKm: null },
        { name: `Coffee Shop Nyaman di ${name}`, cat: 'cafe', area: name, distKm: null },
        { name: `Bakso & Mie Ayam Terdekat di ${name}`, cat: 'food', area: name, distKm: null },
        { name: `Jajanan Manis & Dessert di ${name}`, cat: 'cafe', area: name, distKm: null },
        { name: `Taman & Tempat Santai di ${name}`, cat: 'hangout', area: name, distKm: null }
      ];
      spinState.sourceNote = `Saran cepat sekitar ${name} (buka langsung di Google Maps)`;
    }
  }

  spinState.loading = false;
  renderSpinModal();
}

function getFilteredPool() {
  if (spinState.cat === 'all') return spinState.places;
  const sub = spinState.places.filter(p => p.cat === spinState.cat);
  return sub.length ? sub : spinState.places;
}

/* ─── SPIN ANIMATION ─── */
function runSpin() {
  if (spinState.spinning || spinState.loading) return;
  const pool = getFilteredPool();
  if (!pool.length) {
    fetchNearbyPlaces(true);
    return;
  }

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
      const delay = 55 + step * 14; // Smooth ease-out slowdown
      setTimeout(tick, delay);
    } else {
      spinState.spinning = false;
      spinState.picked = rand;
      renderSpinModal();
    }
  }
  tick();
}

function useGpsForSpin() {
  if (!navigator.geolocation) {
    if (window._moodlyToast) window._moodlyToast('Browser tidak mendukung GPS.');
    return;
  }
  if (window._moodlyToast) window._moodlyToast('Mendeteksi lokasimu...');
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      let name = 'Lokasimu';
      try {
        const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=id`);
        if (res.ok) {
          const g = await res.json();
          name = g.city || g.locality || g.principalSubdivision || 'Lokasimu';
        }
      } catch {}
      const newLoc = { name, lat, lon };
      spinState.loc = newLoc;
      try { localStorage.setItem(WEATHER_LOC_KEY, JSON.stringify(newLoc)); } catch {}
      spinState.picked = null;
      fetchNearbyPlaces(true);
    },
    () => {
      if (window._moodlyToast) window._moodlyToast('Izin GPS ditolak. Menggunakan lokasi tersimpan.');
    },
    { timeout: 8000 }
  );
}

/* ─── MODAL RENDERING ─── */
function renderSpinModal() {
  const body = document.getElementById('spin-modal-body');
  if (!body) return;

  const pool = getFilteredPool();
  const mapsQuery = spinState.picked
    ? encodeURIComponent(`${spinState.picked.name} ${spinState.loc.name}`)
    : '';
  const mapsUrl = spinState.picked
    ? `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`
    : '#';

  let stageHtml = '';
  if (spinState.loading) {
    stageHtml = `
      <div class="spin-stage">
        <div class="spin-stage-k">Mencari tempat sekitar ${escapeHtml(spinState.loc.name)}...</div>
        <div class="spin-stage-v" style="font-size:15px;color:#6e6e73">Radius maksimal ${spinState.radiusKm} km</div>
      </div>
    `;
  } else if (spinState.spinning) {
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
        <div class="spin-stage-k">${catLabel(p.cat)}${p.distKm != null ? ` · ${p.distKm} km` : ''}</div>
        <div class="spin-stage-v">${escapeHtml(p.name)}</div>
        <div class="spin-stage-area">${escapeHtml(p.area || spinState.loc.name)}</div>
        <a href="${mapsUrl}" target="_blank" rel="noopener" class="spin-maps-btn">Buka di Google Maps</a>
      </div>
    `;
  } else {
    stageHtml = `
      <div class="spin-stage">
        <div class="spin-stage-k">Bingung mau makan atau jalan ke mana?</div>
        <div class="spin-stage-v" style="font-size:17px">Tekan Putar untuk pilih otomatis</div>
        <div class="spin-stage-area">${pool.length} pilihan siap diacak di sekitar ${escapeHtml(spinState.loc.name)}</div>
      </div>
    `;
  }

  body.innerHTML = `
    <div class="spin-loc-bar">
      <div class="spin-loc-left">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
        <span>${escapeHtml(spinState.loc.name)} · Maks. ${spinState.radiusKm} km</span>
      </div>
      <button type="button" class="spin-gps-mini" onclick="window._useGpsForSpin()">Deteksi GPS</button>
    </div>

    <div class="spin-filter-lbl">Kategori</div>
    <div class="grat-cat-row" style="margin-top:4px">
      ${CATEGORIES.map(c => `
        <button type="button" class="grat-cat-chip ${c.id === spinState.cat ? 'active' : ''}" onclick="window._setSpinCat('${c.id}')">${c.label}</button>
      `).join('')}
    </div>

    <div class="spin-filter-lbl">Radius Jarak</div>
    <div class="grat-cat-row" style="margin-top:4px;margin-bottom:14px">
      ${RADII_KM.map(km => `
        <button type="button" class="grat-cat-chip ${km === spinState.radiusKm ? 'active' : ''}" onclick="window._setSpinRadius(${km})">${km} km</button>
      `).join('')}
    </div>

    ${stageHtml}

    <div class="foc-controls" style="margin-top:14px">
      <button type="button" class="grat-primary-btn" onclick="window._runSpin()" ${spinState.spinning || spinState.loading ? 'disabled' : ''}>
        ${spinState.spinning ? 'Memutar...' : spinState.picked ? 'Putar Lagi' : 'Putar Pilihan'}
      </button>
    </div>

    ${spinState.sourceNote ? `<div class="spin-src-note">${escapeHtml(spinState.sourceNote)}</div>` : ''}
  `;
}

export function openSpinModal() {
  const modal = document.getElementById('spin-modal');
  if (modal) {
    modal.classList.add('open');
    spinState.loc = loadCurrentLoc();
    renderSpinModal();
    if (!spinState.places.length) fetchNearbyPlaces(false);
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

function setSpinRadius(km) {
  spinState.radiusKm = Math.min(15, km);
  spinState.picked = null;
  fetchNearbyPlaces(true);
}

export function initSpin() {
  window._openSpinModal = openSpinModal;
  window._closeSpinModal = closeSpinModal;
  window._setSpinCat = setSpinCat;
  window._setSpinRadius = setSpinRadius;
  window._runSpin = runSpin;
  window._useGpsForSpin = useGpsForSpin;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSpinModal();
  });
}
