/**
 * charts.js — Manajemen instance Chart.js
 * ---------------------------------------------------------------------------
 * Mendukung tiga visualisasi inti:
 *   1. Histogram  (1 kolom numerik, bins aturan Sturges)
 *   2. Bar/Doughnut (1 kolom kategorikal, dibatasi Top 15 + "Lainnya")
 *   3. Scatter    (2 kolom numerik)
 * Plus ekspor PNG lewat canvas.toDataURL('image/png', 1.0).
 *
 * Hanya satu instance Chart aktif pada satu waktu; instance lama di-destroy
 * sebelum yang baru dibuat agar tidak terjadi kebocoran kanvas.
 */

import { state } from './state.js';

const CANVAS_ID = 'chartCanvas';
const BRAND = '#0f6e5c';
const INK = '#14181f';
const GRID = '#eef1f4';
const PALETTE = [
  '#0f6e5c', '#c9680a', '#3b6ea5', '#7a5ea8', '#1a7f5a',
  '#b23b3b', '#5f6b7a', '#2e8b8b', '#a8763e', '#6b7f3a',
  '#9c5a8a', '#45607a', '#8a6a2f', '#3f7a5a', '#8a4a4a',
];
const MAX_CATEGORIES = 15;

const compact = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

function requireChart() {
  if (!window.Chart) throw new Error('Chart.js belum termuat.');
  return window.Chart;
}

/** Setel default global Chart.js (font mono, warna, legenda). */
export function initChartDefaults() {
  if (!window.Chart) return;
  const Chart = window.Chart;
  Chart.defaults.font.family = "'IBM Plex Mono', ui-monospace, monospace";
  Chart.defaults.font.size = 11;
  Chart.defaults.color = '#6b7480';
  Chart.defaults.borderColor = GRID;
  Chart.defaults.plugins.legend.labels.boxWidth = 10;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
}

/** Hancurkan chart aktif (bila ada) sebelum menggambar yang baru. */
function destroyActive() {
  const Chart = window.Chart;
  const canvas = document.getElementById(CANVAS_ID);
  if (canvas && Chart) {
    const existing = Chart.getChart(canvas);
    if (existing) existing.destroy();
  }
  if (state.activeChart) {
    try {
      state.activeChart.destroy();
    } catch {
      /* sudah dihancurkan lewat getChart */
    }
    state.activeChart = null;
  }
}

function cartesianOptions({ xTitle, yTitle, legend = false }) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 400 },
    plugins: {
      legend: { display: legend, position: 'bottom' },
      tooltip: {
        backgroundColor: INK,
        padding: 10,
        cornerRadius: 6,
        displayColors: legend,
      },
    },
    scales: {
      x: {
        title: { display: Boolean(xTitle), text: xTitle },
        grid: { display: false },
        ticks: { maxRotation: 45, minRotation: 0, autoSkip: true },
      },
      y: {
        title: { display: Boolean(yTitle), text: yTitle },
        grid: { color: GRID },
        beginAtZero: true,
      },
    },
  };
}

/** Histogram: bagi rentang jadi k bins (aturan Sturges) lalu hitung frekuensi. */
export function renderHistogram(values, label) {
  const Chart = requireChart();
  const canvas = document.getElementById(CANVAS_ID);
  destroyActive();

  const n = values.length;
  const k = Math.max(1, Math.ceil(1 + 3.322 * Math.log10(n)));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = span / k;

  const counts = new Array(k).fill(0);
  for (const v of values) {
    let idx = Math.floor((v - min) / width);
    if (idx >= k) idx = k - 1;
    if (idx < 0) idx = 0;
    counts[idx] += 1;
  }

  const labels = counts.map((_, i) => {
    const lo = min + i * width;
    const hi = lo + width;
    return `${compact.format(lo)}–${compact.format(hi)}`;
  });

  state.activeChart = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: `Frekuensi · ${label}`,
        data: counts,
        backgroundColor: BRAND,
        borderRadius: 3,
        maxBarThickness: 44,
      }],
    },
    options: cartesianOptions({ xTitle: label, yTitle: 'Frekuensi' }),
  });

  return state.activeChart;
}

/** Bar / Doughnut: frekuensi kategori, Top 15 lalu sisanya jadi "Lainnya". */
export function renderCategory(counts, label, kind = 'bar') {
  const Chart = requireChart();
  const canvas = document.getElementById(CANVAS_ID);
  destroyActive();

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, MAX_CATEGORIES);
  const restTotal = sorted.slice(MAX_CATEGORIES).reduce((sum, [, c]) => sum + c, 0);
  if (restTotal > 0) top.push(['Lainnya', restTotal]);

  const labels = top.map(([key]) => key);
  const data = top.map(([, value]) => value);

  if (kind === 'doughnut') {
    state.activeChart = new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: labels.map((_, i) => PALETTE[i % PALETTE.length]),
          borderColor: '#ffffff',
          borderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '55%',
        plugins: {
          legend: { position: 'right', labels: { boxWidth: 10 } },
          tooltip: { backgroundColor: INK, padding: 10, cornerRadius: 6 },
        },
      },
    });
    return state.activeChart;
  }

  state.activeChart = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: `Jumlah · ${label}`,
        data,
        backgroundColor: BRAND,
        borderRadius: 3,
        maxBarThickness: 48,
      }],
    },
    options: cartesianOptions({ xTitle: label, yTitle: 'Jumlah' }),
  });

  return state.activeChart;
}

/** Scatter: petakan pasangan (x, y) untuk melihat pola korelasi. */
export function renderScatter(pairs, xLabel, yLabel) {
  const Chart = requireChart();
  const canvas = document.getElementById(CANVAS_ID);
  destroyActive();

  state.activeChart = new Chart(canvas.getContext('2d'), {
    type: 'scatter',
    data: {
      datasets: [{
        label: `${yLabel} vs ${xLabel}`,
        data: pairs,
        backgroundColor: 'rgba(15, 110, 92, 0.65)',
        borderColor: BRAND,
        pointRadius: 4,
        pointHoverRadius: 6,
      }],
    },
    options: {
      ...cartesianOptions({ xTitle: xLabel, yTitle: yLabel }),
      scales: {
        x: {
          type: 'linear',
          position: 'bottom',
          title: { display: true, text: xLabel },
          grid: { color: GRID },
        },
        y: {
          title: { display: true, text: yLabel },
          grid: { color: GRID },
          beginAtZero: true,
        },
      },
    },
  });

  return state.activeChart;
}

/** Hapus chart aktif dan bersihkan kanvas. */
export function clearChart() {
  destroyActive();
  const canvas = document.getElementById(CANVAS_ID);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

/** Ekspor kanvas chart aktif menjadi file PNG (latar putih). */
export function exportChartToPNG(fileName = 'chart.png') {
  const canvas = document.getElementById(CANVAS_ID);
  if (!canvas || !state.activeChart) return false;

  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext('2d');
  if (!ctx) return false;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(canvas, 0, 0);

  const link = document.createElement('a');
  link.href = out.toDataURL('image/png', 1.0);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}
