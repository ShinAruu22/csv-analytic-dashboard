/**
 * ui.js — Manipulasi DOM
 * ---------------------------------------------------------------------------
 * Mengisolasi seluruh akses `document.getElementById` dan pembuatan elemen
 * HTML. Fungsi di sini hanya menulis ke DOM; perhitungan data ada di stats.js.
 */

const numberFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

/** Format angka gaya Indonesia ("1.250.000", "3,05"); null -> "—". */
export function formatNumber(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return numberFormat.format(value);
}

/** Escape agar isi CSV tidak bisa menyuntikkan HTML (anti-XSS). */
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

/* ------------------------------------------------------------------ views */

export function showEmptyState() {
  document.getElementById('emptyState')?.classList.remove('hidden');
  document.getElementById('dashboard')?.classList.add('hidden');
}

export function showDashboard() {
  document.getElementById('emptyState')?.classList.add('hidden');
  document.getElementById('dashboard')?.classList.remove('hidden');
}

/* ------------------------------------------------------------------ header */

export function renderFileMeta(fileName, metaText) {
  setText('fileName', fileName);
  setText('datasetMeta', metaText);
  const chip = document.getElementById('fileNameChip');
  if (chip) {
    chip.textContent = fileName;
    chip.classList.remove('hidden');
  }
}

export function clearFileChip() {
  const chip = document.getElementById('fileNameChip');
  if (chip) {
    chip.textContent = '';
    chip.classList.add('hidden');
  }
}

/* -------------------------------------------------------------------- KPI */

export function renderKPIs({ rows, cols, numeric, completeness }) {
  setText('kpiRows', numberFormat.format(rows));
  setText('kpiCols', numberFormat.format(cols));
  setText('kpiNumeric', numberFormat.format(numeric));
  setText('kpiCompleteness', `${completeness.toFixed(1)}%`);

  const bar = document.getElementById('kpiCompletenessBar');
  if (bar) bar.style.width = `${Math.max(0, Math.min(100, completeness))}%`;
}

/* ----------------------------------------------------------------- health */

export function renderHealth(health, headers, rowCount) {
  const banner = document.getElementById('healthBanner');
  const list = document.getElementById('healthList');
  if (!banner || !list) return;

  const entries = headers
    .map((header) => ({ header, missing: health.perColumn[header] || 0 }))
    .filter((entry) => entry.missing > 0)
    .sort((a, b) => b.missing - a.missing);

  if (entries.length === 0) {
    banner.classList.add('hidden');
    banner.classList.remove('flex');
    list.innerHTML = '';
    return;
  }

  banner.classList.remove('hidden');
  banner.classList.add('flex');
  list.innerHTML = entries
    .map(({ header, missing }) => {
      const pct = rowCount ? Math.round((missing / rowCount) * 100) : 0;
      return `<li>${escapeHtml(header)}: ${missing} nilai kosong (${pct}%)</li>`;
    })
    .join('');
}

/* ---------------------------------------------------------- stats table */

export function renderStatsTable(headers, schema, statsByColumn) {
  const body = document.getElementById('statsBody');
  if (!body) return;

  const numericColumns = headers.filter((h) => schema[h] === 'numeric');
  if (numericColumns.length === 0) {
    body.innerHTML =
      '<tr><td colspan="11" class="px-3 py-10 text-center text-sm text-muted">Tidak ada kolom numerik yang terdeteksi.</td></tr>';
    return;
  }

  const cell = (value) => `<td class="px-3 py-2 text-right text-ink-soft">${formatNumber(value)}</td>`;

  body.innerHTML = numericColumns
    .map((header) => {
      const s = statsByColumn[header];
      const missingCell = s.missing
        ? `<td class="px-3 py-2 text-right font-medium text-signal">${formatNumber(s.missing)}</td>`
        : `<td class="px-3 py-2 text-right text-muted">0</td>`;
      return (
        '<tr class="hover:bg-paper/60">'
        + `<td class="px-3 py-2 font-medium text-ink">${escapeHtml(header)}</td>`
        + `<td class="px-3 py-2 text-right text-ink-soft">${formatNumber(s.count)}</td>`
        + missingCell
        + cell(s.mean)
        + cell(s.median)
        + cell(s.min)
        + cell(s.max)
        + cell(s.stdDev)
        + cell(s.q1)
        + cell(s.q3)
        + cell(s.iqr)
        + '</tr>'
      );
    })
    .join('');
}

/* --------------------------------------------------------------- preview */

export function renderPreview(headers, rows, limit = 15) {
  const head = document.getElementById('previewHead');
  const body = document.getElementById('previewBody');
  const meta = document.getElementById('previewMeta');
  if (!head || !body) return;

  head.innerHTML =
    '<th class="px-3 py-2 font-medium">#</th>'
    + headers.map((h) => `<th class="px-3 py-2 font-medium">${escapeHtml(h)}</th>`).join('');

  const slice = rows.slice(0, limit);
  body.innerHTML = slice
    .map((row, index) => {
      const cells = headers
        .map((header) => {
          const value = row[header];
          if (value === null || value === undefined) {
            return '<td class="px-3 py-2"><span class="rounded bg-signal-soft px-1.5 py-0.5 font-mono text-[10px] text-signal">null</span></td>';
          }
          return `<td class="px-3 py-2 text-ink-soft">${escapeHtml(value)}</td>`;
        })
        .join('');
      return `<tr class="hover:bg-paper/60"><td class="px-3 py-2 text-muted">${index + 1}</td>${cells}</tr>`;
    })
    .join('');

  if (meta) meta.textContent = `menampilkan ${slice.length} dari ${rows.length} baris`;
}

/* --------------------------------------------------------------- selects */

/** Mengisi satu <select> dengan daftar kolom, mempertahankan pilihan lama bila masih ada. */
export function populateColumnSelect(selectEl, headers, placeholder = '— pilih kolom —') {
  if (!selectEl) return;
  const previous = selectEl.value;
  selectEl.innerHTML =
    `<option value="">${escapeHtml(placeholder)}</option>`
    + headers.map((h) => `<option value="${escapeHtml(h)}">${escapeHtml(h)}</option>`).join('');
  if (headers.includes(previous)) selectEl.value = previous;
}

/* ------------------------------------------------------------------ toast */

const TOAST_STYLE = {
  info: { border: '#e4e7ec', background: '#ffffff', color: '#14181f' },
  success: { border: '#bfe0d1', background: '#f1f9f5', color: '#1a7f5a' },
  error: { border: '#e8c4bf', background: '#fdf3f2', color: '#c0392b' },
};

/** Notifikasi non-blocking yang hilang otomatis setelah beberapa detik. */
export function toast(message, type = 'info') {
  const host = document.getElementById('toastHost');
  if (!host) return;

  const style = TOAST_STYLE[type] || TOAST_STYLE.info;
  const el = document.createElement('div');
  el.className = 'animate-rise pointer-events-auto rounded-lg border px-3 py-2 text-sm shadow-sm';
  el.style.borderColor = style.border;
  el.style.background = style.background;
  el.style.color = style.color;
  el.setAttribute('role', 'status');
  el.textContent = message;
  host.appendChild(el);

  window.setTimeout(() => {
    el.style.transition = 'opacity .3s ease';
    el.style.opacity = '0';
    window.setTimeout(() => el.remove(), 320);
  }, 3800);
}
