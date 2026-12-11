/**
 * state.js — Single Source of Truth
 * ---------------------------------------------------------------------------
 * Menyimpan state global aplikasi dalam satu objek agar mudah di-debug.
 * Modul lain meng-import objek ini dan memutasi propertinya, bukan menggantinya.
 */

export const state = {
  /** @type {string|null} nama file yang sedang dimuat */
  fileName: null,
  /** @type {Array<Record<string, *>>} baris data yang sudah dibersihkan */
  rawData: [],
  /** @type {string[]} nama kolom */
  headers: [],
  /** @type {Record<string,'numeric'|'categorical'|'date'>} tipe tiap kolom */
  columnSchema: {},
  /** @type {import('chart.js').Chart|null} instance Chart.js yang aktif */
  activeChart: null,
};

/** Mengembalikan state ke kondisi awal sebelum ada dataset. */
export function resetState() {
  state.fileName = null;
  state.rawData = [];
  state.headers = [];
  state.columnSchema = {};
  state.activeChart = null;
}
