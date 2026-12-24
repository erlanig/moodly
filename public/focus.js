/* ═══════════════════════════════════════
   MOODLY — focus.js
   Focus Timer (Pomodoro) & Web Audio Ambient Sounds
   ═══════════════════════════════════════ */

const FOCUS_LOG_KEY = 'moodly_focus_logs_v1';

const PRESETS = [
  { id: 'short', label: '15 Mnt', mins: 15 },
  { id: 'pomo',  label: '25 Mnt', mins: 25 },
  { id: 'deep',  label: '45 Mnt', mins: 45 },
  { id: 'break', label: 'Istirahat 5m', mins: 5 }
];

const SOUNDS = [
  { id: 'off',   label: 'Mati' },
  { id: 'rain',  label: 'Hujan' },
  { id: 'ocean', label: 'Ombak' },
  { id: 'white', label: 'White Noise' }
];

let selectedPreset = 'pomo';
let totalSeconds = 25 * 60;
let remainingSeconds = 25 * 60;
let isRunning = false;
let intervalId = null;
let currentTask = '';

// Web Audio Ambient Sound Engine
let audioCtx = null;
let noiseNode = null;
let gainNode = null;
let activeSound = 'off';
let soundVolume = 0.25;

function loadFocusLogs() {
  try {
    const raw = localStorage.getItem(FOCUS_LOG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveFocusLogs(list) {
  try { localStorage.setItem(FOCUS_LOG_KEY, JSON.stringify(list)); } catch {}
}

function getTodayKey() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

function getTodayLogs() {
  const today = getTodayKey();
  return loadFocusLogs().filter(l => l.day === today);
}

function fmtClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ─── AMBIENT SOUND GENERATOR (ZERO EXTERNAL FILES) ─── */
function stopAmbientSound() {
  try {
    if (noiseNode) { noiseNode.stop(); noiseNode.disconnect(); noiseNode = null; }
    if (gainNode) { gainNode.disconnect(); gainNode = null; }
  } catch {}
}

function startAmbientSound(mode) {
  stopAmbientSound();
  activeSound = mode;
  if (mode === 'off') return;

  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const bufferSize = audioCtx.sampleRate * 3;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);

    if (mode === 'white') {
      for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
    } else if (mode === 'rain') {
      // Pink-ish noise for soft rain
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.05) * 0.5;
      }
    } else {
      // Brown noise for deep ocean/calm hum
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = data[i];
        data[i] *= 1.8;
      }
    }

    noiseNode = audioCtx.createBufferSource();
    noiseNode.buffer = buffer;
    noiseNode.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = mode === 'ocean' ? 420 : mode === 'rain' ? 1400 : 2800;

    gainNode = audioCtx.createGain();
    gainNode.gain.value = soundVolume;

    noiseNode.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    noiseNode.start();
  } catch (e) {
    console.warn('[focus] audio error:', e);
  }
}

/* ─── HOME CARD ─── */
export function renderFocusHomeCard() {
  const btn = document.getElementById('focus-home-btn');
  if (!btn) return;
  const logs = getTodayLogs();
  const mins = logs.reduce((s, l) => s + (l.mins || 0), 0);
  const sub = btn.querySelector('.pos-sub');
  if (sub) {
    sub.textContent = isRunning
      ? `Sedang fokus · ${fmtClock(remainingSeconds)}`
      : mins > 0
        ? `${mins} menit fokus hari ini`
        : 'Timer Pomodoro & suara tenang';
  }
}

/* ─── MODAL RENDERING ─── */
function renderFocusModal() {
  const body = document.getElementById('focus-modal-body');
  if (!body) return;

  const pct = totalSeconds > 0 ? ((totalSeconds - remainingSeconds) / totalSeconds) : 0;
  const r = 74;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);

  const todayLogs = getTodayLogs();
  const todayMins = todayLogs.reduce((s, l) => s + (l.mins || 0), 0);

  const logsHtml = todayLogs.length
    ? todayLogs.map(l => `
        <div class="foc-log-row">
          <span class="foc-log-title">${escapeHtml(l.task || 'Sesi Fokus')}</span>
          <span class="foc-log-meta">${l.mins} mnt · ${l.time}</span>
        </div>
      `).join('')
    : `<div class="grat-empty">Belum ada sesi fokus selesai hari ini. Pilih durasi dan mulai sesi pertamamu.</div>`;

  body.innerHTML = `
    <div class="foc-presets">
      ${PRESETS.map(p => `
        <button type="button" class="grat-cat-chip ${p.id === selectedPreset ? 'active' : ''}" onclick="window._selectFocusPreset('${p.id}')">${p.label}</button>
      `).join('')}
    </div>

    <div class="foc-ring-wrap">
      <svg width="176" height="176" viewBox="0 0 176 176" aria-hidden="true">
        <circle cx="88" cy="88" r="${r}" fill="none" stroke="rgba(0,0,0,0.07)" stroke-width="8"/>
        <circle cx="88" cy="88" r="${r}" fill="none" stroke="#ff2d55" stroke-width="8"
          stroke-linecap="round"
          stroke-dasharray="${circ.toFixed(1)}"
          stroke-dashoffset="${offset.toFixed(1)}"
          transform="rotate(-90 88 88)"/>
      </svg>
      <div class="foc-clock-center">
        <div class="foc-clock-val" id="foc-clock-val">${fmtClock(remainingSeconds)}</div>
        <div class="foc-clock-state">${isRunning ? 'Sedang berjalan' : 'Siap fokus'}</div>
      </div>
    </div>

    <div class="foc-task-wrap">
      <label for="foc-task-in" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Target sesi fokus</label>
      <input type="text" id="foc-task-in" class="grat-input" maxlength="60" value="${escapeHtml(currentTask)}" placeholder="Sedang mengerjakan apa? (opsional)" oninput="window._setFocusTask(this.value)">
    </div>

    <div class="foc-controls">
      <button type="button" class="grat-primary-btn" onclick="window._toggleFocusTimer()">
        ${isRunning ? 'Jeda' : remainingSeconds < totalSeconds ? 'Lanjutkan' : 'Mulai Fokus'}
      </button>
      <button type="button" class="grat-sec-btn" onclick="window._resetFocusTimer()">Reset</button>
    </div>

    <div class="foc-sound-box">
      <div class="foc-sound-hd">
        <span>Suara Tenang (Ambient)</span>
        <input type="range" min="0.05" max="0.6" step="0.05" value="${soundVolume}" aria-label="Volume suara tenang" oninput="window._setFocusVolume(this.value)">
      </div>
      <div class="foc-sound-chips">
        ${SOUNDS.map(s => `
          <button type="button" class="grat-cat-chip ${s.id === activeSound ? 'active' : ''}" onclick="window._setFocusSound('${s.id}')">${s.label}</button>
        `).join('')}
      </div>
    </div>

    <div class="grat-list-hd">
      <span>Sesi Hari Ini</span>
      <span class="grat-count">${todayMins} menit total</span>
    </div>
    <div class="grat-list">${logsHtml}</div>
  `;
}

function updateClockOnly() {
  const el = document.getElementById('foc-clock-val');
  if (el) el.textContent = fmtClock(remainingSeconds);
  renderFocusHomeCard();
}

function finishFocusSession() {
  clearInterval(intervalId);
  intervalId = null;
  isRunning = false;

  const mins = Math.max(1, Math.round(totalSeconds / 60));
  if (selectedPreset !== 'break') {
    const logs = loadFocusLogs();
    const now = new Date();
    logs.unshift({
      id: 'f_' + Date.now(),
      day: getTodayKey(),
      mins,
      task: currentTask || 'Sesi Fokus',
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    });
    saveFocusLogs(logs.slice(0, 60));
  }

  remainingSeconds = totalSeconds;
  renderFocusHomeCard();
  renderFocusModal();
  if (window._moodlyToast) window._moodlyToast(`Sesi ${mins} menit selesai! Kerja bagus.`);
}

export function openFocusModal() {
  const modal = document.getElementById('focus-modal');
  if (modal) {
    modal.classList.add('open');
    renderFocusModal();
  }
}

export function closeFocusModal() {
  const modal = document.getElementById('focus-modal');
  if (modal) modal.classList.remove('open');
}

function selectFocusPreset(id) {
  const p = PRESETS.find(x => x.id === id);
  if (!p) return;
  if (intervalId) { clearInterval(intervalId); intervalId = null; }
  isRunning = false;
  selectedPreset = p.id;
  totalSeconds = p.mins * 60;
  remainingSeconds = totalSeconds;
  renderFocusHomeCard();
  renderFocusModal();
}

function toggleFocusTimer() {
  if (isRunning) {
    clearInterval(intervalId);
    intervalId = null;
    isRunning = false;
  } else {
    isRunning = true;
    intervalId = setInterval(() => {
      remainingSeconds--;
      if (remainingSeconds <= 0) {
        finishFocusSession();
      } else {
        updateClockOnly();
        const modal = document.getElementById('focus-modal');
        if (modal && modal.classList.contains('open')) renderFocusModal();
      }
    }, 1000);
  }
  renderFocusHomeCard();
  renderFocusModal();
}

function resetFocusTimer() {
  if (intervalId) { clearInterval(intervalId); intervalId = null; }
  isRunning = false;
  remainingSeconds = totalSeconds;
  renderFocusHomeCard();
  renderFocusModal();
}

function setFocusSound(mode) {
  startAmbientSound(mode);
  renderFocusModal();
}

function setFocusVolume(val) {
  soundVolume = Number(val) || 0.25;
  if (gainNode) gainNode.gain.value = soundVolume;
}

function setFocusTask(val) {
  currentTask = val;
}

export function initFocus() {
  window._openFocusModal = openFocusModal;
  window._closeFocusModal = closeFocusModal;
  window._selectFocusPreset = selectFocusPreset;
  window._toggleFocusTimer = toggleFocusTimer;
  window._resetFocusTimer = resetFocusTimer;
  window._setFocusSound = setFocusSound;
  window._setFocusVolume = setFocusVolume;
  window._setFocusTask = setFocusTask;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeFocusModal();
  });

  renderFocusHomeCard();
}
