/* ═══════════════════════════════════════
   MOODLY — wrapped.js
   Monthly Wrapped (Strict 9:16 IG Story Export)
   • 1080x1920 HD Export with sharp outer corners
   • Poppins Title Case, solid backgrounds + custom color picker
   • Real data aggregated from monthly check-in entries
   ═══════════════════════════════════════ */

const WRAPPED_COLORS = [
  { id: 'white',      name: 'Putih',    hex: '#ffffff' },
  { id: 'soft-pink',  name: 'Pink',     hex: '#fff0f3' },
  { id: 'blush',      name: 'Blush',    hex: '#ffe4ea' },
  { id: 'cream',      name: 'Krem',     hex: '#faf8f5' },
  { id: 'charcoal',   name: 'Gelap',    hex: '#18181b' }
];

const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

let wrappedYear = new Date().getFullYear();
let wrappedMonth = new Date().getMonth(); // 0-11
let wrappedColor = '#ffffff';
let getEntriesFn = () => [];

function isDarkHex(hex) {
  let c = (hex || '#ffffff').replace('#', '');
  if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  const r = parseInt(c.substr(0, 2), 16) || 255;
  const g = parseInt(c.substr(2, 2), 16) || 255;
  const b = parseInt(c.substr(4, 2), 16) || 255;
  return ((r * 299) + (g * 587) + (b * 114)) / 1000 < 135;
}

function toTitleCase(str) {
  if (!str) return '';
  return str.toLowerCase().replace(/(?:^|\s)\S/g, a => a.toUpperCase());
}

function getMood3dIcon(moodObj) {
  const lbl = (moodObj?.l || '').toLowerCase();
  if (lbl.includes('senang') || lbl.includes('happy') || lbl.includes('bahagia')) return 'img/3d/mood-happy.png';
  if (lbl.includes('oke') || lbl.includes('tenang') || lbl.includes('baik')) return 'img/3d/mood-oke.png';
  if (lbl.includes('biasa') || lbl.includes('netral')) return 'img/3d/mood-biasa.png';
  if (lbl.includes('sedih')) return 'img/3d/mood-sedih.png';
  if (lbl.includes('cemas') || lbl.includes('anxious')) return 'img/3d/mood-anxious.png';
  if (lbl.includes('lelah') || lbl.includes('capek') || lbl.includes('exhaust')) return 'img/3d/mood-exhausted.png';
  if (lbl.includes('burnout')) return 'img/3d/mood-burnout.png';
  if (lbl.includes('frustrasi') || lbl.includes('marah')) return 'img/3d/mood-frustrasi.png';
  return 'img/3d/3d-heart.png';
}

function computeMonthStats(year, month) {
  const all = getEntriesFn() || [];
  const monthEntries = all.filter(e => {
    const d = new Date(e.ts);
    return !isNaN(d.getTime()) && d.getFullYear() === year && d.getMonth() === month;
  });

  if (!monthEntries.length) {
    return { count: 0, entries: [] };
  }

  // Unique days checked in
  const daySet = new Set(monthEntries.map(e => {
    const d = new Date(e.ts);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  }));

  // Average score
  const scored = monthEntries.filter(e => typeof e.mood?.s === 'number');
  const avgScore = scored.length
    ? (scored.reduce((s, e) => s + e.mood.s, 0) / scored.length).toFixed(1)
    : '-';

  // Mood counts
  const moodMap = {};
  monthEntries.forEach(e => {
    const lbl = e.mood?.l || 'Check-in';
    if (!moodMap[lbl]) moodMap[lbl] = { label: lbl, count: 0, mood: e.mood };
    moodMap[lbl].count++;
  });
  const topMoods = Object.values(moodMap).sort((a, b) => b.count - a.count);

  // Photos collected in this month (up to 3)
  const photos = [];
  monthEntries.forEach(e => {
    if (Array.isArray(e.photos)) {
      e.photos.forEach(p => {
        const src = typeof p === 'string' ? p : (p?.dataUrl || p?.url);
        if (src && photos.length < 3) photos.push(src);
      });
    }
  });

  // Top cause
  const causeMap = {};
  monthEntries.forEach(e => {
    (e.causes || []).forEach(c => {
      causeMap[c] = (causeMap[c] || 0) + 1;
    });
  });
  const topCause = Object.entries(causeMap).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  return {
    count: monthEntries.length,
    activeDays: daySet.size,
    avgScore,
    topMood: topMoods[0],
    topMoods: topMoods.slice(0, 3),
    photos,
    topCause
  };
}

function buildAppreciationLine(monthName, stats) {
  if (stats.count >= 20) {
    return `Konsistensimu luar biasa di bulan ${monthName}. Terima kasih sudah setia merawat perasaanmu.`;
  }
  if (stats.count >= 8) {
    return `Terima kasih sudah meluangkan waktu untuk jujur pada dirimu sendiri di bulan ${monthName}.`;
  }
  return `Setiap catatan kecil di bulan ${monthName} adalah langkah baik untuk mengenal dirimu lebih dekat.`;
}

/* ─── RENDER COLOR SWATCHES ─── */
function renderWrappedColors() {
  const row = document.getElementById('wr-color-row');
  if (!row) return;
  row.innerHTML = WRAPPED_COLORS.map(c => `
    <button type="button" class="wr-swatch ${wrappedColor.toLowerCase() === c.hex ? 'active' : ''}"
      style="background:${c.hex}"
      aria-label="Warna ${c.name}"
      onclick="window._setWrappedColor('${c.hex}')"></button>
  `).join('') + `
    <label class="wr-swatch wr-swatch-picker" aria-label="Pilih warna kustom">
      <input type="color" value="${wrappedColor}" oninput="window._setWrappedColor(this.value)">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>
    </label>
  `;
}

/* ─── RENDER 9:16 WRAPPED CARD ─── */
function renderWrappedPreview() {
  const host = document.getElementById('wr-canvas-host');
  const lblEl = document.getElementById('wr-month-lbl');
  const actRow = document.getElementById('wr-actions-row');
  if (!host) return;

  const monthName = MONTH_NAMES_ID[wrappedMonth];
  if (lblEl) lblEl.textContent = `${monthName} ${wrappedYear}`;

  const stats = computeMonthStats(wrappedYear, wrappedMonth);
  const dark = isDarkHex(wrappedColor);
  const txt = dark ? '#ffffff' : '#1c1c1e';
  const muted = dark ? 'rgba(255,255,255,0.65)' : 'rgba(28,28,30,0.58)';
  const cardBg = dark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.035)';
  const borderCol = dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.07)';

  if (stats.count === 0) {
    if (actRow) actRow.style.display = 'none';
    host.innerHTML = `
      <div class="wr-empty-box">
        <div class="wr-empty-title">Belum ada data di ${monthName} ${wrappedYear}</div>
        <p class="wr-empty-sub">Lakukan check-in di bulan ini atau geser ke bulan sebelumnya yang sudah memiliki catatan.</p>
      </div>
    `;
    return;
  }

  if (actRow) actRow.style.display = 'flex';

  const topMoodLabel = toTitleCase(stats.topMood?.label || 'Check-in');
  const topIcon = getMood3dIcon(stats.topMood?.mood);

  let middleBlock = '';
  if (stats.photos.length > 0) {
    const gridClass = stats.photos.length === 1 ? 'wr-photos-1' : stats.photos.length === 2 ? 'wr-photos-2' : 'wr-photos-3';
    middleBlock = `
      <div class="wr-photo-grid ${gridClass}">
        ${stats.photos.map(src => `<div class="wr-photo-cell"><img src="${src}" alt="Kenangan bulan ini"></div>`).join('')}
      </div>
    `;
  } else {
    middleBlock = `
      <div class="wr-bars-box" style="background:${cardBg};border:1px solid ${borderCol}">
        <div class="wr-bars-hd" style="color:${muted}">Mood Terbanyak</div>
        ${stats.topMoods.map(m => {
          const pct = Math.round((m.count / stats.count) * 100);
          return `
            <div class="wr-bar-row">
              <div class="wr-bar-meta">
                <span style="color:${txt}">${toTitleCase(m.label)}</span>
                <span style="color:${muted}">${pct}%</span>
              </div>
              <div class="wr-bar-track" style="background:${borderCol}">
                <div class="wr-bar-fill" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  host.innerHTML = `
    <div id="wrapped-frame" class="wr-frame" style="background:${wrappedColor};color:${txt}">
      <div class="wr-f-top">
        <div class="wr-f-kicker" style="color:${muted}">Monthly Wrapped</div>
        <div class="wr-f-month">${monthName} ${wrappedYear}</div>
      </div>

      <div class="wr-f-hero" style="background:${cardBg};border:1px solid ${borderCol}">
        <img src="${topIcon}" alt="${topMoodLabel}" class="wr-f-icon">
        <div class="wr-f-hero-meta">
          <div class="wr-f-hero-k" style="color:${muted}">Suasana Dominan</div>
          <div class="wr-f-hero-v">${topMoodLabel}</div>
          ${stats.topCause ? `<div class="wr-f-hero-c" style="color:${muted}">Pemicu utama: ${toTitleCase(stats.topCause)}</div>` : ''}
        </div>
      </div>

      <div class="wr-f-stats">
        <div class="wr-f-stat" style="background:${cardBg}">
          <div class="wr-f-sv">${stats.count}</div>
          <div class="wr-f-sl" style="color:${muted}">Check-in</div>
        </div>
        <div class="wr-f-stat" style="background:${cardBg}">
          <div class="wr-f-sv">${stats.activeDays}</div>
          <div class="wr-f-sl" style="color:${muted}">Hari Aktif</div>
        </div>
        <div class="wr-f-stat" style="background:${cardBg}">
          <div class="wr-f-sv">${stats.avgScore}</div>
          <div class="wr-f-sl" style="color:${muted}">Rata-rata</div>
        </div>
      </div>

      ${middleBlock}

      <div class="wr-f-quote" style="color:${muted}">
        ${buildAppreciationLine(monthName, stats)}
      </div>

      <div class="wr-f-logo">
        <span style="color:${txt}">mood</span><span style="color:#ff2d55">ly</span>
      </div>
    </div>
  `;
}

/* ─── EXPORT 1080x1920 HD PNG ─── */
async function exportWrappedCanvas() {
  const frame = document.getElementById('wrapped-frame');
  if (!frame) return null;
  if (typeof html2canvas === 'undefined') {
    if (window._moodlyToast) window._moodlyToast('Gunakan screenshot HP untuk menyimpan kartu ini.');
    return null;
  }
  const targetWidth = 1080;
  const currentWidth = frame.offsetWidth || 252;
  const scale = targetWidth / currentWidth;
  return await html2canvas(frame, {
    scale,
    useCORS: true,
    allowTaint: true,
    backgroundColor: null,
    logging: false
  });
}

async function downloadWrapped() {
  try {
    if (window._moodlyToast) window._moodlyToast('Menyiapkan Monthly Wrapped 9:16...');
    const canvas = await exportWrappedCanvas();
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `moodly-wrapped-${wrappedYear}-${wrappedMonth + 1}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    if (window._moodlyToast) window._moodlyToast('Monthly Wrapped berhasil disimpan.');
  } catch (e) {
    console.warn('[wrapped] download failed:', e);
  }
}

async function shareWrapped() {
  try {
    if (window._moodlyToast) window._moodlyToast('Menyiapkan Monthly Wrapped 9:16...');
    const canvas = await exportWrappedCanvas();
    if (!canvas) return;

    if (navigator.share) {
      canvas.toBlob(async (blob) => {
        if (!blob) { downloadWrapped(); return; }
        const file = new File([blob], `moodly-wrapped-${wrappedYear}-${wrappedMonth + 1}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: `Moodly Wrapped ${MONTH_NAMES_ID[wrappedMonth]} ${wrappedYear}`
            });
            return;
          } catch {}
        }
        downloadWrapped();
      }, 'image/png');
      return;
    }
    downloadWrapped();
  } catch (e) {
    downloadWrapped();
  }
}

/* ─── CONTROLS ─── */
export function openWrappedModal() {
  const all = getEntriesFn() || [];
  const now = new Date();
  wrappedYear = now.getFullYear();
  wrappedMonth = now.getMonth();

  // If current month is empty but older entries exist, jump to latest entry's month
  if (computeMonthStats(wrappedYear, wrappedMonth).count === 0 && all.length > 0) {
    const latest = [...all].sort((a, b) => (b.ts || 0) - (a.ts || 0))[0];
    if (latest?.ts) {
      const ld = new Date(latest.ts);
      wrappedYear = ld.getFullYear();
      wrappedMonth = ld.getMonth();
    }
  }

  const modal = document.getElementById('wrapped-modal');
  if (modal) {
    modal.classList.add('open');
    renderWrappedColors();
    renderWrappedPreview();
  }
}

export function closeWrappedModal() {
  const modal = document.getElementById('wrapped-modal');
  if (modal) modal.classList.remove('open');
}

function shiftWrappedMonth(delta) {
  const d = new Date(wrappedYear, wrappedMonth + delta, 1);
  wrappedYear = d.getFullYear();
  wrappedMonth = d.getMonth();
  renderWrappedPreview();
}

function setWrappedColor(hex) {
  if (!hex) return;
  wrappedColor = hex;
  renderWrappedColors();
  renderWrappedPreview();
}

export function initWrapped(entriesGetter) {
  if (typeof entriesGetter === 'function') getEntriesFn = entriesGetter;

  window._openWrappedModal = openWrappedModal;
  window._closeWrappedModal = closeWrappedModal;
  window._shiftWrappedMonth = shiftWrappedMonth;
  window._setWrappedColor = setWrappedColor;
  window._downloadWrapped = downloadWrapped;
  window._shareWrapped = shareWrapped;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeWrappedModal();
  });
}
