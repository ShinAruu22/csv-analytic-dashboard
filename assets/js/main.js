/**
 * main.js — Entry point
 * ---------------------------------------------------------------------------
 * Menghubungkan semua modul: menyiapkan event listener (dropzone, tombol,
 * kontrol grafik) dan mengoordinasikan alur:
 *   file/gulungan -> parser -> state -> stats/ui -> charts
 */

import { state, resetState } from './state.js';
import { parseFile, loadSampleDataset } from './parser.js';
import {
  computeStats,
  extractNumericColumn,
  extractNumericPairs,
  computeCategoryCounts,
} from './stats.js';
import * as ui from './ui.js';
import {
  initChartDefaults,
  renderHistogram,
  renderCategory,
  renderScatter,
  clearChart,
  exportChartToPNG,
} from './charts.js';

/** Referensi elemen DOM yang dipakai berulang. */
const els = {
  dropzone: document.getElementById('dropzone'),
  fileInput: document.getElementById('fileInput'),
  loadSampleBtn: document.getElementById('loadSampleBtn'),
  loadSampleBtn2: document.getElementById('loadSampleBtn2'),
  resetBtn: document.getElementById('resetBtn'),
  fileNameChip: document.getElementById('fileNameChip'),
  chartType: document.getElementById('chartType'),
  xColumn: document.getElementById('xColumn'),
  yColumn: document.getElementById('yColumn'),
  yField: document.getElementById('yField'),
  chartEmpty: document.getElementById('chartEmpty'),
  chartTitle: document.getElementById('chartTitle'),
  exportChartBtn: document.getElementById('exportChartBtn'),
};

/* --------------------------------------------------------------- rendering */

function setChartTitle(text) {
  const el = els.chartTitle;
  if (el) el.textContent = text;
}

function showChartPlaceholder() {
  els.chartEmpty?.classList.remove('hidden');
  if (els.exportChartBtn) els.exportChartBtn.disabled = true;
}

/** Memuat satu dataset ke state lalu merender seluruh dashboard. */
function applyDataset(dataset) {
  if (!dataset.headers.length || !dataset.rows.length) {
    throw new Error('CSV tidak berisi baris data yang bisa dibaca.');
  }

  state.fileName = dataset.fileName;
  state.rawData = dataset.rows;
  state.headers = dataset.headers;
  state.columnSchema = dataset.schema;

  // Tampilkan dulu agar Chart.js mengukur kanvas pada container yang terlihat,
  // bukan container ber-display:none (yang akan menghasilkan grafik berukuran 0).
  ui.showDashboard();
  renderDashboard(dataset.health);
}

function renderDashboard(health) {
  const { headers, rawData: rows, columnSchema: schema } = state;
  const numericColumns = headers.filter((h) => schema[h] === 'numeric');

  ui.renderFileMeta(state.fileName, `${rows.length} baris × ${headers.length} kolom`);
  ui.renderKPIs({
    rows: rows.length,
    cols: headers.length,
    numeric: numericColumns.length,
    completeness: health.completeness,
  });
  ui.renderHealth(health, headers, rows.length);

  const statsByColumn = {};
  for (const header of numericColumns) {
    const { values, missing } = extractNumericColumn(rows, header);
    statsByColumn[header] = computeStats(values, missing);
  }
  ui.renderStatsTable(headers, schema, statsByColumn);
  ui.renderPreview(headers, rows, 15);

  refreshChartControls();
  autoRenderChart();
}

/* ---------------------------------------------------------------- charts */

/** Kolom yang masuk akal untuk tipe grafik terpilih. */
function columnPoolFor(type) {
  const { headers, columnSchema: schema } = state;
  if (type === 'bar' || type === 'doughnut') {
    return headers.filter((h) => schema[h] !== 'numeric');
  }
  return headers.filter((h) => schema[h] === 'numeric');
}

/** Jumlah nilai unik pada satu kolom (untuk menghindari kolom ID sebagai default). */
function distinctCount(header) {
  const seen = new Set();
  for (const row of state.rawData) {
    const value = row[header];
    if (value !== null && value !== undefined && value !== '') seen.add(String(value));
  }
  return seen.size;
}

/** Pilih kolom default; untuk kategori hindari kolom ID (kardinalitas tinggi). */
function defaultColumn(pool, { avoidIds = false } = {}) {
  if (!pool.length) return '';
  if (!avoidIds) return pool[0];

  const candidates = pool
    .map((header) => ({ header, distinct: distinctCount(header) }))
    .filter((entry) => entry.distinct >= 2)
    .sort((a, b) => a.distinct - b.distinct);

  return candidates.length ? candidates[0].header : pool[0];
}

/** Isi ulang dropdown kolom sesuai tipe grafik, jaga pilihan yang masih valid. */
function refreshChartControls() {
  const type = els.chartType.value;
  const isCategorical = type === 'bar' || type === 'doughnut';
  const pool = columnPoolFor(type);

  ui.populateColumnSelect(els.xColumn, pool);
  if (type === 'scatter') {
    els.yField?.classList.remove('hidden');
    ui.populateColumnSelect(els.yColumn, pool);
    if (!els.yColumn.value && pool.length) els.yColumn.value = pool[1] || pool[0];
  } else {
    els.yField?.classList.add('hidden');
  }

  if (!els.xColumn.value && pool.length) {
    els.xColumn.value = defaultColumn(pool, { avoidIds: isCategorical });
  }
}

function autoRenderChart() {
  if (els.xColumn.value) renderChart();
  else showChartPlaceholder();
}

function renderChart() {
  const type = els.chartType.value;
  const x = els.xColumn.value;
  if (!x) {
    clearChart();
    showChartPlaceholder();
    return;
  }

  try {
    if (type === 'histogram') {
      const { values } = extractNumericColumn(state.rawData, x);
      if (values.length < 2) throw new Error('Butuh minimal 2 nilai numerik untuk histogram.');
      renderHistogram(values, x);
      setChartTitle(`Histogram · ${x}`);
    } else if (type === 'bar' || type === 'doughnut') {
      const counts = computeCategoryCounts(state.rawData, x);
      if (counts.size === 0) throw new Error('Kolom terpilih tidak punya nilai kategori.');
      renderCategory(counts, x, type);
      setChartTitle(`${type === 'bar' ? 'Bar' : 'Doughnut'} · ${x}`);
    } else if (type === 'scatter') {
      const y = els.yColumn.value;
      if (!y) {
        clearChart();
        showChartPlaceholder();
        return;
      }
      const pairs = extractNumericPairs(state.rawData, x, y);
      if (pairs.length < 2) throw new Error('Butuh minimal 2 pasangan (x, y) yang valid.');
      renderScatter(pairs, x, y);
      setChartTitle(`Scatter · ${x} vs ${y}`);
    }

    els.chartEmpty?.classList.add('hidden');
    if (els.exportChartBtn) els.exportChartBtn.disabled = false;
  } catch (err) {
    clearChart();
    showChartPlaceholder();
    ui.toast(err.message, 'error');
  }
}

/* ------------------------------------------------------------------ flows */

async function handleFile(file) {
  try {
    const dataset = await parseFile(file);
    applyDataset(dataset);
    ui.toast(`"${file.name}" berhasil dimuat.`, 'success');
  } catch (err) {
    ui.toast(`Gagal membaca file: ${err.message}`, 'error');
  } finally {
    els.fileInput.value = '';
  }
}

async function handleLoadSample() {
  try {
    const dataset = await loadSampleDataset();
    applyDataset(dataset);
    ui.toast('Dataset contoh dimuat.', 'success');
  } catch (err) {
    ui.toast(`Gagal memuat dataset contoh: ${err.message}`, 'error');
  }
}

function resetApp() {
  resetState();
  clearChart();
  showChartPlaceholder();
  setChartTitle('—');
  ui.clearFileChip();
  ui.showEmptyState();
  if (els.fileInput) els.fileInput.value = '';
}

/* ------------------------------------------------------------------ wiring */

function wireDropzone() {
  const dz = els.dropzone;
  if (!dz) return;

  ['dragenter', 'dragover'].forEach((evt) =>
    dz.addEventListener(evt, (e) => {
      e.preventDefault();
      dz.classList.add('is-dragover');
    }),
  );
  ['dragleave', 'dragend', 'drop'].forEach((evt) =>
    dz.addEventListener(evt, () => dz.classList.remove('is-dragover')),
  );

  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  });

  els.fileInput?.addEventListener('change', () => {
    const file = els.fileInput.files?.[0];
    if (file) handleFile(file);
  });
}

function wireButtons() {
  els.loadSampleBtn?.addEventListener('click', handleLoadSample);
  els.loadSampleBtn2?.addEventListener('click', handleLoadSample);
  els.resetBtn?.addEventListener('click', resetApp);
}

function wireChartControls() {
  els.chartType?.addEventListener('change', () => {
    if (!state.headers.length) return;
    refreshChartControls();
    autoRenderChart();
  });
  els.xColumn?.addEventListener('change', () => {
    if (state.headers.length) renderChart();
  });
  els.yColumn?.addEventListener('change', () => {
    if (state.headers.length) renderChart();
  });
  els.exportChartBtn?.addEventListener('click', () => {
    const base = (state.fileName || 'chart').replace(/\.[^.]+$/, '');
    if (exportChartToPNG(`${base}-chart.png`)) {
      ui.toast('Grafik diekspor sebagai PNG.', 'success');
    }
  });
}

/* -------------------------------------------------------------------- init */

function init() {
  initChartDefaults();
  if (window.lucide) window.lucide.createIcons();
  wireDropzone();
  wireButtons();
  wireChartControls();
  ui.showEmptyState();
}

init();
