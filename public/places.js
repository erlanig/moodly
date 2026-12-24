/* ═══════════════════════════════════════
   MOODLY — places.js
   Peta Kenangan: Interactive Map Pinning with Compressed Photos
   (Camera & Gallery support, Leaflet + CartoDB Voyager light tiles)
   ═══════════════════════════════════════ */

const PLACES_KEY = 'moodly_places_map_v1';
const WEATHER_LOC_KEY = 'moodly_weather_loc_v1';

let mapInstance = null;
let markersLayer = null;
let draftMarker = null;

let draftState = {
  lat: -6.9175,
  lon: 107.6191,
  photoDataUrl: '',
  photoKb: 0,
  showForm: false
};

function loadDefaultCenter() {
  try {
    const raw = localStorage.getItem(WEATHER_LOC_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p.lat === 'number' && typeof p.lon === 'number') {
        return { lat: p.lat, lon: p.lon };
      }
    }
  } catch {}
  return { lat: -6.9175, lon: 107.6191 };
}

function loadPlaces() {
  try {
    const raw = localStorage.getItem(PLACES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePlaces(list) {
  try {
    localStorage.setItem(PLACES_KEY, JSON.stringify(list));
    return true;
  } catch (e) {
    if (window._moodlyToast) window._moodlyToast('Penyimpanan penuh. Hapus beberapa foto lama dulu ya.');
    return false;
  }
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

/* ─── IMAGE COMPRESSION (MAX 720PX, JPEG 0.72) ─── */
function compressPlacePhoto(file, maxDim = 720, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error('File bukan gambar'));
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const approxKb = Math.round((dataUrl.length * 3) / 4 / 1024);
        resolve({ dataUrl, approxKb });
      };
      img.onerror = () => reject(new Error('Gagal membaca gambar'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('Gagal memuat file'));
    reader.readAsDataURL(file);
  });
}

/* ─── HOME CARD ─── */
export function renderPlacesHomeCard() {
  const btn = document.getElementById('places-home-btn');
  if (!btn) return;
  const list = loadPlaces();
  const sub = btn.querySelector('.pos-sub');
  if (sub) {
    sub.textContent = list.length
      ? `${list.length} tempat ditandai di peta`
      : 'Tandai tempat & foto kenangan di peta';
  }
}

/* ─── LEAFLET MAP INIT & MARKERS ─── */
function ensureMapInitialized() {
  const mapEl = document.getElementById('places-leaflet-map');
  if (!mapEl || typeof window.L === 'undefined') return;

  if (!mapInstance) {
    const center = loadDefaultCenter();
    draftState.lat = center.lat;
    draftState.lon = center.lon;

    mapInstance = window.L.map(mapEl, {
      zoomControl: false,
      attributionControl: false
    }).setView([center.lat, center.lon], 13);

    window.L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      subdomains: 'abcd'
    }).addTo(mapInstance);

    markersLayer = window.L.layerGroup().addTo(mapInstance);

    mapInstance.on('click', (e) => {
      draftState.lat = Number(e.latlng.lat.toFixed(6));
      draftState.lon = Number(e.latlng.lng.toFixed(6));
      updateDraftMarker();
      if (!draftState.showForm) {
        draftState.showForm = true;
        renderPlacesForm();
      } else {
        updateCoordDisplay();
      }
    });
  }

  setTimeout(() => {
    if (mapInstance) mapInstance.invalidateSize();
  }, 180);

  renderMapMarkers();
}

function updateDraftMarker() {
  if (!mapInstance || typeof window.L === 'undefined') return;
  if (draftMarker) {
    draftMarker.setLatLng([draftState.lat, draftState.lon]);
  } else {
    const icon = window.L.divIcon({
      className: 'pm-draft-pin-wrap',
      html: '<div class="pm-draft-pin"></div>',
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });
    draftMarker = window.L.marker([draftState.lat, draftState.lon], { icon }).addTo(mapInstance);
  }
}

function clearDraftMarker() {
  if (draftMarker && mapInstance) {
    mapInstance.removeLayer(draftMarker);
    draftMarker = null;
  }
}

function renderMapMarkers() {
  if (!markersLayer || typeof window.L === 'undefined') return;
  markersLayer.clearLayers();

  const places = loadPlaces();
  places.forEach(p => {
    const html = p.photo
      ? `<div class="pm-photo-pin"><img src="${p.photo}" alt="${escapeHtml(p.name)}"></div>`
      : `<div class="pm-dot-pin"></div>`;

    const icon = window.L.divIcon({
      className: 'pm-pin-host',
      html,
      iconSize: p.photo ? [40, 46] : [20, 20],
      iconAnchor: p.photo ? [20, 44] : [10, 10],
      popupAnchor: [0, p.photo ? -42 : -10]
    });

    const gmaps = `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`;
    const popupHtml = `
      <div class="pm-popup">
        ${p.photo ? `<img src="${p.photo}" alt="${escapeHtml(p.name)}" class="pm-popup-img">` : ''}
        <div class="pm-popup-title">${escapeHtml(p.name)}</div>
        <div class="pm-popup-date">${formatDateId(p.date || p.ts)}</div>
        ${p.note ? `<div class="pm-popup-note">${escapeHtml(p.note)}</div>` : ''}
        <a href="${gmaps}" target="_blank" rel="noopener" class="pm-popup-link">Buka di Google Maps</a>
      </div>
    `;

    const m = window.L.marker([p.lat, p.lon], { icon }).bindPopup(popupHtml, { maxWidth: 230 });
    m._placeId = p.id;
    m.addTo(markersLayer);
  });
}

function updateCoordDisplay() {
  const el = document.getElementById('pm-coord-txt');
  if (el) el.textContent = `${draftState.lat.toFixed(4)}, ${draftState.lon.toFixed(4)}`;
}

/* ─── FORM & LIST UI ─── */
function renderPlacesForm() {
  const wrap = document.getElementById('places-form-wrap');
  if (!wrap) return;

  if (!draftState.showForm) {
    clearDraftMarker();
    wrap.innerHTML = `
      <button type="button" class="grat-primary-btn" style="width:100%" onclick="window._togglePlaceForm(true)">
        Tandai Tempat Baru di Peta
      </button>
    `;
    return;
  }

  updateDraftMarker();
  const previewHtml = draftState.photoDataUrl ? `
    <div class="pm-photo-prev-wrap">
      <img src="${draftState.photoDataUrl}" alt="Preview foto tempat" class="pm-photo-prev">
      <div class="pm-photo-prev-meta">
        <span>Terkompres ~${draftState.photoKb} KB</span>
        <button type="button" class="grat-recall-close" onclick="window._clearPlacePhoto()">Hapus Foto</button>
      </div>
    </div>
  ` : '';

  wrap.innerHTML = `
    <div class="grat-form-box" style="margin-bottom:0">
      <div class="pm-form-top">
        <span class="grat-lbl" style="margin:0">Tandai Lokasi Baru</span>
        <button type="button" class="grat-recall-close" onclick="window._togglePlaceForm(false)">Batal</button>
      </div>

      <div class="pm-loc-tools">
        <button type="button" class="spin-gps-mini" onclick="window._useGpsForPlace()">Pakai GPS</button>
        <span class="pm-coord-pill" id="pm-coord-txt">${draftState.lat.toFixed(4)}, ${draftState.lon.toFixed(4)}</span>
      </div>
      <div class="pm-tap-hint">Ketuk peta di atas untuk geser pin, atau cari nama tempat:</div>

      <div class="lopi-add-row" style="margin-top:6px">
        <input type="text" id="pm-search-in" class="grat-input" placeholder="Cari alamat / tempat di peta..." onkeydown="if(event.key==='Enter')window._searchPlaceOnMap()">
        <button type="button" class="lopi-add-btn" onclick="window._searchPlaceOnMap()">Cari</button>
      </div>

      <label for="pm-name-in" class="grat-lbl">Nama Tempat</label>
      <input type="text" id="pm-name-in" class="grat-input" maxlength="50" placeholder="Misal: Kopi Toko Djawa, Braga">

      <label for="pm-note-in" class="grat-lbl" style="margin-top:10px">Catatan Kenangan (Opsional)</label>
      <input type="text" id="pm-note-in" class="grat-input" maxlength="120" placeholder="Misal: Kopi susunya enak banget">

      <div class="pm-photo-btns">
        <label class="pm-photo-btn">
          <input type="file" accept="image/*" capture="environment" style="display:none" onchange="window._handlePlacePhoto(this)">
          Ambil Kamera
        </label>
        <label class="pm-photo-btn">
          <input type="file" accept="image/*" style="display:none" onchange="window._handlePlacePhoto(this)">
          Pilih Galeri
        </label>
      </div>

      ${previewHtml}

      <button type="button" class="grat-primary-btn" style="width:100%;margin-top:12px" onclick="window._saveNewPlace()">
        Simpan ke Peta Kenangan
      </button>
    </div>
  `;
}

function renderPlacesList() {
  const wrap = document.getElementById('places-list-wrap');
  const countEl = document.getElementById('places-count-lbl');
  if (!wrap) return;

  const places = loadPlaces();
  if (countEl) countEl.textContent = `${places.length} tempat`;

  if (!places.length) {
    wrap.innerHTML = `<div class="grat-empty">Belum ada tempat yang ditandai. Ketuk peta atau tekan tombol di atas untuk menyimpan tempat dan fotomu.</div>`;
    return;
  }

  wrap.innerHTML = places.map(p => `
    <div class="pm-list-item">
      <button type="button" class="pm-list-main" onclick="window._focusPlaceOnMap('${p.id}')">
        ${p.photo
          ? `<img src="${p.photo}" alt="${escapeHtml(p.name)}" class="pm-list-thumb">`
          : `<div class="pm-list-thumb empty" aria-hidden="true"></div>`}
        <div class="pm-list-info">
          <div class="pm-list-name">${escapeHtml(p.name)}</div>
          <div class="pm-list-sub">${formatDateId(p.date || p.ts)}${p.note ? ` · ${escapeHtml(p.note)}` : ''}</div>
        </div>
      </button>
      <button type="button" class="grat-del-btn" aria-label="Hapus tempat" onclick="window._deletePlace('${p.id}')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </div>
  `).join('');
}

/* ─── ACTIONS ─── */
export function openPlacesModal() {
  const modal = document.getElementById('places-modal');
  if (!modal) return;
  modal.classList.add('open');
  draftState.showForm = false;
  draftState.photoDataUrl = '';
  renderPlacesForm();
  renderPlacesList();
  ensureMapInitialized();
}

export function closePlacesModal() {
  const modal = document.getElementById('places-modal');
  if (modal) modal.classList.remove('open');
  clearDraftMarker();
}

function togglePlaceForm(show) {
  draftState.showForm = !!show;
  if (!show) {
    draftState.photoDataUrl = '';
    draftState.photoKb = 0;
  }
  renderPlacesForm();
}

async function handlePlacePhoto(input) {
  const file = input.files?.[0];
  if (!file) return;
  try {
    if (window._moodlyToast) window._moodlyToast('Mengompres foto...');
    const { dataUrl, approxKb } = await compressPlacePhoto(file);
    draftState.photoDataUrl = dataUrl;
    draftState.photoKb = approxKb;
    input.value = '';
    renderPlacesForm();
  } catch (e) {
    if (window._moodlyToast) window._moodlyToast('Gagal memproses foto.');
  }
}

function clearPlacePhoto() {
  draftState.photoDataUrl = '';
  draftState.photoKb = 0;
  renderPlacesForm();
}

function useGpsForPlace() {
  if (!navigator.geolocation) {
    if (window._moodlyToast) window._moodlyToast('Browser tidak mendukung GPS.');
    return;
  }
  if (window._moodlyToast) window._moodlyToast('Mendeteksi posisi GPS...');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      draftState.lat = Number(pos.coords.latitude.toFixed(6));
      draftState.lon = Number(pos.coords.longitude.toFixed(6));
      if (mapInstance) mapInstance.flyTo([draftState.lat, draftState.lon], 16, { duration: 0.7 });
      updateDraftMarker();
      updateCoordDisplay();
    },
    () => {
      if (window._moodlyToast) window._moodlyToast('Izin GPS ditolak. Ketuk langsung pada peta.');
    },
    { timeout: 8000 }
  );
}

async function searchPlaceOnMap() {
  const inp = document.getElementById('pm-search-in');
  const q = (inp?.value || '').trim();
  if (!q) return;
  try {
    if (window._moodlyToast) window._moodlyToast('Mencari lokasi...');
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
    const arr = await res.json();
    if (!arr || !arr.length) {
      if (window._moodlyToast) window._moodlyToast('Lokasi tidak ditemukan di peta.');
      return;
    }
    draftState.lat = Number(Number(arr[0].lat).toFixed(6));
    draftState.lon = Number(Number(arr[0].lon).toFixed(6));
    if (mapInstance) mapInstance.flyTo([draftState.lat, draftState.lon], 16, { duration: 0.7 });
    updateDraftMarker();
    updateCoordDisplay();
    const nameIn = document.getElementById('pm-name-in');
    if (nameIn && !nameIn.value.trim()) {
      nameIn.value = q;
    }
  } catch {
    if (window._moodlyToast) window._moodlyToast('Gagal mencari lokasi.');
  }
}

function saveNewPlace() {
  const nameIn = document.getElementById('pm-name-in');
  const noteIn = document.getElementById('pm-note-in');
  const name = (nameIn?.value || '').trim();
  if (!name) {
    if (window._moodlyToast) window._moodlyToast('Isi nama tempat dulu ya.');
    return;
  }

  const list = loadPlaces();
  const newItem = {
    id: 'pl_' + Date.now(),
    name,
    note: (noteIn?.value || '').trim(),
    lat: draftState.lat,
    lon: draftState.lon,
    photo: draftState.photoDataUrl || '',
    ts: Date.now(),
    date: new Date().toISOString()
  };

  list.unshift(newItem);
  if (!savePlaces(list)) return;

  draftState.showForm = false;
  draftState.photoDataUrl = '';
  draftState.photoKb = 0;
  clearDraftMarker();
  renderMapMarkers();
  renderPlacesForm();
  renderPlacesList();
  renderPlacesHomeCard();

  if (mapInstance) {
    mapInstance.flyTo([newItem.lat, newItem.lon], 15, { duration: 0.6 });
  }
  if (window._moodlyToast) window._moodlyToast('Tempat berhasil ditandai di Peta Kenangan.');
}

function focusPlaceOnMap(id) {
  const item = loadPlaces().find(p => p.id === id);
  if (!item || !mapInstance) return;
  mapInstance.flyTo([item.lat, item.lon], 16, { duration: 0.6 });
  if (markersLayer) {
    markersLayer.eachLayer(layer => {
      if (layer._placeId === id) {
        setTimeout(() => layer.openPopup(), 450);
      }
    });
  }
}

function deletePlace(id) {
  savePlaces(loadPlaces().filter(p => p.id !== id));
  renderMapMarkers();
  renderPlacesList();
  renderPlacesHomeCard();
}

export function initPlaces() {
  window._openPlacesModal = openPlacesModal;
  window._closePlacesModal = closePlacesModal;
  window._togglePlaceForm = togglePlaceForm;
  window._handlePlacePhoto = handlePlacePhoto;
  window._clearPlacePhoto = clearPlacePhoto;
  window._useGpsForPlace = useGpsForPlace;
  window._searchPlaceOnMap = searchPlaceOnMap;
  window._saveNewPlace = saveNewPlace;
  window._focusPlaceOnMap = focusPlaceOnMap;
  window._deletePlace = deletePlace;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePlacesModal();
  });

  renderPlacesHomeCard();
}
