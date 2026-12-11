/**
 * stats.js — Kalkulasi statistik deskriptif menggunakan Simple-Statistics
 * ---------------------------------------------------------------------------
 * Menerima array angka bersih (tanpa null/undefined/NaN) dan mengembalikan
 * metrik deskriptif. Juga menyediakan helper agregasi untuk grafik.
 */

/**
 * @param {number[]} values array angka valid
 * @param {number} missingCount jumlah sel kosong pada kolom (opsional)
 */
export function computeStats(values, missingCount = 0) {
  const numbers = (values || []).filter((v) => typeof v === 'number' && Number.isFinite(v));
  const count = numbers.length;

  const empty = {
    count,
    missing: missingCount,
    mean: null,
    median: null,
    min: null,
    max: null,
    stdDev: null,
    q1: null,
    q3: null,
    iqr: null,
  };

  if (count === 0) return empty;

  const ss = window.ss;
  if (!ss) throw new Error('simple-statistics belum termuat.');

  const sorted = [...numbers].sort((a, b) => a - b);
  const q1 = ss.quantile(sorted, 0.25);
  const q3 = ss.quantile(sorted, 0.75);

  return {
    count,
    missing: missingCount,
    mean: ss.mean(numbers),
    median: ss.median(sorted),
    min: ss.min(numbers),
    max: ss.max(numbers),
    // Standar deviasi sampel; untuk 1 titik nilainya 0.
    stdDev: count > 1 ? ss.standardDeviation(numbers) : 0,
    q1,
    q3,
    iqr: q3 - q1,
  };
}

/** Memisahkan nilai numerik valid dan menghitung sel kosong pada satu kolom. */
export function extractNumericColumn(rows, header) {
  const values = [];
  let missing = 0;
  for (const row of rows) {
    const v = row[header];
    if (typeof v === 'number' && Number.isFinite(v)) values.push(v);
    else missing += 1;
  }
  return { values, missing };
}

/** Memasangkan dua kolom numerik untuk scatter plot (hanya pasangan valid). */
export function extractNumericPairs(rows, xHeader, yHeader) {
  const pairs = [];
  for (const row of rows) {
    const x = row[xHeader];
    const y = row[yHeader];
    if (
      typeof x === 'number' && Number.isFinite(x)
      && typeof y === 'number' && Number.isFinite(y)
    ) {
      pairs.push({ x, y });
    }
  }
  return pairs;
}

/** Menghitung frekuensi kemunculan tiap kategori pada satu kolom. */
export function computeCategoryCounts(rows, header) {
  const counts = new Map();
  for (const row of rows) {
    const v = row[header];
    if (v === null || v === undefined || v === '') continue;
    const key = String(v);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}
