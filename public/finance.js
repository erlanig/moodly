/* ═══════════════════════════════════════
   MOODLY — finance.js
   Clean iOS Income & Expense Tracker (Catatan Keuangan)
   ═══════════════════════════════════════ */

const FIN_KEY = 'moodly_finance_v1';

const EXPENSE_CATS = ['Makan & Jajan', 'Transport', 'Belanja', 'Skincare', 'Tagihan', 'Hiburan', 'Lainnya'];
const INCOME_CATS  = ['Gaji', 'Uang Saku', 'Freelance', 'Bonus', 'Lainnya'];
const MONTHS_ID    = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

let finType = 'expense'; // 'expense' | 'income'
let finCat = 'Makan & Jajan';
let viewYear = new Date().getFullYear();
let viewMonth = new Date().getMonth();

function loadTx() {
  try {
    const raw = localStorage.getItem(FIN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveTx(list) {
  try { localStorage.setItem(FIN_KEY, JSON.stringify(list)); } catch {}
}

function fmtRp(num) {
  const n = Math.round(Number(num) || 0);
  const sign = n < 0 ? '-' : '';
  return `${sign}Rp${Math.abs(n).toLocaleString('id-ID')}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getMonthTx(year, month) {
  return loadTx().filter(t => {
    const d = new Date(t.date + 'T00:00:00');
    return !isNaN(d.getTime()) && d.getFullYear() === year && d.getMonth() === month;
  }).sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

function getTodayIso() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

export function renderFinanceHomeCard() {
  const btn = document.getElementById('finance-home-btn');
  if (!btn) return;
  const now = new Date();
  const list = getMonthTx(now.getFullYear(), now.getMonth());
  const inc = list.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const exp = list.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const sub = btn.querySelector('.pos-sub');
  if (sub) {
    sub.textContent = list.length ? `Saldo ${fmtRp(inc - exp)}` : 'Catat masuk & keluar';
  }
}

function renderFinanceModal() {
  const body = document.getElementById('fin-modal-body');
  if (!body) return;

  const list = getMonthTx(viewYear, viewMonth);
  const totalInc = list.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExp = list.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = totalInc - totalExp;

  const cats = finType === 'expense' ? EXPENSE_CATS : INCOME_CATS;
  if (!cats.includes(finCat)) finCat = cats[0];

  // Category breakdown for expenses
  const expMap = {};
  list.filter(t => t.type === 'expense').forEach(t => {
    expMap[t.cat] = (expMap[t.cat] || 0) + t.amount;
  });
  const topCats = Object.entries(expMap).sort((a, b) => b[1] - a[1]).slice(0, 4);

  const breakdownHtml = topCats.length ? `
    <div class="fin-cat-summary">
      <div class="grat-list-hd" style="margin-bottom:8px">
        <span>Pengeluaran Terbesar</span>
        <span class="grat-count">${MONTHS_ID[viewMonth]}</span>
      </div>
      ${topCats.map(([c, amt]) => {
        const pct = totalExp > 0 ? Math.round((amt / totalExp) * 100) : 0;
        return `
          <div class="fin-bar-item">
            <div class="fin-bar-top">
              <span>${escapeHtml(c)}</span>
              <strong>${fmtRp(amt)} (${pct}%)</strong>
            </div>
            <div class="wx-bar-track"><span class="wx-bar-fill" style="width:${Math.max(4, pct)}%;background:#ff2d55"></span></div>
          </div>
        `;
      }).join('')}
    </div>
  ` : '';

  const txHtml = list.length ? list.map(t => {
    const isInc = t.type === 'income';
    const dStr = new Date(t.date + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    return `
      <div class="fin-tx-row">
        <div class="fin-tx-info">
          <div class="fin-tx-title">${escapeHtml(t.note || t.cat)}</div>
          <div class="fin-tx-sub">${escapeHtml(t.cat)} · ${dStr}</div>
        </div>
        <div class="fin-tx-right">
          <span class="fin-tx-amt ${isInc ? 'inc' : 'exp'}">${isInc ? '+' : '-'}${fmtRp(t.amount)}</span>
          <button type="button" class="grat-del-btn" aria-label="Hapus transaksi" onclick="window._deleteFinanceTx('${t.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
      </div>
    `;
  }).join('') : `<div class="grat-empty">Belum ada catatan keuangan di ${MONTHS_ID[viewMonth]} ${viewYear}.</div>`;

  body.innerHTML = `
    <div class="wr-month-nav">
      <button type="button" class="wx-icon-btn" aria-label="Bulan sebelumnya" onclick="window._shiftFinMonth(-1)">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
      </button>
      <div class="wr-month-lbl">${MONTHS_ID[viewMonth]} ${viewYear}</div>
      <button type="button" class="wx-icon-btn" aria-label="Bulan berikutnya" onclick="window._shiftFinMonth(1)">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
      </button>
    </div>

    <div class="fin-summary-card">
      <div class="fin-bal-k">Saldo Bulan Ini</div>
      <div class="fin-bal-v">${fmtRp(balance)}</div>
      <div class="fin-pair">
        <div class="fin-pair-box">
          <span>Pemasukan</span>
          <strong class="inc">${fmtRp(totalInc)}</strong>
        </div>
        <div class="fin-pair-box">
          <span>Pengeluaran</span>
          <strong class="exp">${fmtRp(totalExp)}</strong>
        </div>
      </div>
    </div>

    <div class="grat-form-box">
      <div class="grat-segmented" style="margin-bottom:12px">
        <button type="button" class="grat-seg-btn ${finType === 'expense' ? 'active' : ''}" onclick="window._setFinType('expense')">Pengeluaran</button>
        <button type="button" class="grat-seg-btn ${finType === 'income' ? 'active' : ''}" onclick="window._setFinType('income')">Pemasukan</button>
      </div>

      <label for="fin-amt-in" class="grat-lbl">Nominal (Rp)</label>
      <input type="number" id="fin-amt-in" class="grat-input" inputmode="numeric" min="0" placeholder="Contoh: 35000">

      <label for="fin-note-in" class="grat-lbl" style="margin-top:10px">Catatan (Opsional)</label>
      <input type="text" id="fin-note-in" class="grat-input" maxlength="60" placeholder="Contoh: Kopi susu & roti">

      <div class="grat-cat-row">
        ${cats.map(c => `
          <button type="button" class="grat-cat-chip ${c === finCat ? 'active' : ''}" onclick="window._setFinCat('${c}')">${c}</button>
        `).join('')}
      </div>

      <button type="button" class="grat-primary-btn" onclick="window._addFinanceTx()">
        Simpan ${finType === 'expense' ? 'Pengeluaran' : 'Pemasukan'}
      </button>
    </div>

    ${breakdownHtml}

    <div class="grat-list-hd">
      <span>Riwayat Transaksi</span>
      <span class="grat-count">${list.length} catatan</span>
    </div>
    <div class="grat-list">${txHtml}</div>
  `;
}

export function openFinanceModal() {
  const modal = document.getElementById('finance-modal');
  if (modal) {
    modal.classList.add('open');
    renderFinanceModal();
  }
}

export function closeFinanceModal() {
  const modal = document.getElementById('finance-modal');
  if (modal) modal.classList.remove('open');
}

function setFinType(t) {
  finType = t;
  finCat = t === 'expense' ? EXPENSE_CATS[0] : INCOME_CATS[0];
  renderFinanceModal();
}

function setFinCat(c) {
  finCat = c;
  renderFinanceModal();
}

function shiftFinMonth(delta) {
  const d = new Date(viewYear, viewMonth + delta, 1);
  viewYear = d.getFullYear();
  viewMonth = d.getMonth();
  renderFinanceModal();
}

function addFinanceTx() {
  const amtEl = document.getElementById('fin-amt-in');
  const noteEl = document.getElementById('fin-note-in');
  const amount = Number(amtEl?.value || 0);
  if (!amount || amount <= 0) {
    if (window._moodlyToast) window._moodlyToast('Masukkan nominal lebih dari 0.');
    return;
  }
  const note = (noteEl?.value || '').trim();
  const list = loadTx();
  list.unshift({
    id: 'tx_' + Date.now(),
    type: finType,
    amount: Math.round(amount),
    cat: finCat,
    note,
    date: getTodayIso(),
    ts: Date.now()
  });
  saveTx(list);
  const now = new Date();
  viewYear = now.getFullYear();
  viewMonth = now.getMonth();
  renderFinanceHomeCard();
  renderFinanceModal();
  if (window._moodlyToast) window._moodlyToast('Catatan keuangan tersimpan.');
}

function deleteFinanceTx(id) {
  saveTx(loadTx().filter(t => t.id !== id));
  renderFinanceHomeCard();
  renderFinanceModal();
}

export function initFinance() {
  window._openFinanceModal = openFinanceModal;
  window._closeFinanceModal = closeFinanceModal;
  window._setFinType = setFinType;
  window._setFinCat = setFinCat;
  window._shiftFinMonth = shiftFinMonth;
  window._addFinanceTx = addFinanceTx;
  window._deleteFinanceTx = deleteFinanceTx;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeFinanceModal();
  });

  renderFinanceHomeCard();
}
