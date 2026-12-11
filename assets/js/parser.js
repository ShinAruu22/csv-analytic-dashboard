/**
 * parser.js — Wrapper PapaParse, auto-detect delimiter, & pembersihan tipe data
 * ---------------------------------------------------------------------------
 * Tanggung jawab:
 *   1. Membaca file/gulungan teks CSV (Papa.parse, handle delimiter otomatis).
 *   2. Menyaring baris kosong dan menormalkan nilai kosong menjadi `null`.
 *   3. Mendeteksi tipe kolom (numeric / date / categorical) lewat sampling.
 *   4. Mengubah angka format lokal ("1.234,5" / "3,5") menjadi number.
 *   5. Menghitung data health check (missing value per kolom).
 *
 * Semua fungsi di sini murni (tanpa efek samping ke state) agar mudah diuji.
 */

/** Token string yang dianggap nilai kosong. */
const MISSING_TOKENS = new Set(['', 'na', 'n/a', 'null', 'undefined', 'nan']);

/** True bila nilai dianggap kosong / tidak ada. */
export function isMissing(value) {
  if (value === null || value === undefined) return true;
  if (typeof value === 'number') return !Number.isFinite(value);
  if (typeof value === 'string') {
    const t = value.trim();
    return t === '' || MISSING_TOKENS.has(t.toLowerCase());
  }
  return false;
}

/**
 * Mengubah nilai apa pun menjadi number, atau `null` bila bukan angka.
 * Toleran terhadap simbol mata uang dan format desimal koma/ribuan titik.
 */
export function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;

  let s = value.trim();
  if (s === '') return null;

  // Buang awalan mata uang (Rp/IDR/USD/$) dan seluruh spasi.
  s = s.replace(/^(rp|idr|usd|\$|€|£)\s*/i, '').replace(/\s+/g, '');
  if (s === '' || s === '-') return null;

  const hasDot = s.includes('.');
  const hasComma = s.includes(',');

  if (hasDot && hasComma) {
    // "1.234,56" -> titik ribuan, koma desimal.
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    // "1,234,567" persis pola ribuan -> ribuan; sisanya anggap desimal ("3,5").
    if (/^\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, '');
    else s = s.replace(',', '.');
  } else if (hasDot) {
    // "1.234.567" persis pola ribuan -> ribuan; sisanya desimal ("3.5").
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  }

  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Heuristik sederhana: apakah string terlihat seperti tanggal. */
function isDateLike(value) {
  if (typeof value !== 'string') return false;
  const t = value.trim();
  if (t.length < 6) return false;
  const isoLike = /^\d{4}-\d{2}-\d{2}/.test(t);
  const dayFirst = /^\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}/.test(t);
  if (!isoLike && !dayFirst) return false;
  return !Number.isNaN(Date.parse(t));
}

/** Menentukan tipe satu kolom dari daftar nilai sampel (bukan missing). */
export function detectColumnType(sampleValues) {
  const present = sampleValues.filter((v) => !isMissing(v));
  if (present.length === 0) return 'categorical';

  let numeric = 0;
  let dateLike = 0;
  for (const v of present) {
    if (toNumber(v) !== null) numeric += 1;
    else if (isDateLike(v)) dateLike += 1;
  }

  if (numeric / present.length >= 0.8) return 'numeric';
  if (dateLike / present.length >= 0.8) return 'date';
  return 'categorical';
}

/** Mendeteksi tipe untuk setiap header, sampling maksimal 50 baris non-kosong. */
export function detectColumnTypes(rows, headers, sampleSize = 50) {
  const schema = {};
  for (const header of headers) {
    const sample = [];
    for (let i = 0; i < rows.length && sample.length < sampleSize; i += 1) {
      const value = rows[i][header];
      if (!isMissing(value)) sample.push(value);
    }
    schema[header] = detectColumnType(sample);
  }
  return schema;
}

/** Menormalkan baris: kolom numerik -> number|nilai null, string -> di-trim. */
export function normalizeData(rows, headers, schema) {
  return rows.map((row) => {
    const clean = {};
    for (const header of headers) {
      const raw = row[header];
      if (isMissing(raw)) {
        clean[header] = null;
      } else if (schema[header] === 'numeric') {
        clean[header] = toNumber(raw);
      } else if (typeof raw === 'string') {
        clean[header] = raw.trim();
      } else {
        clean[header] = raw;
      }
    }
    return clean;
  });
}

/** Data health check: hitung missing value per kolom & persentase kelengkapan. */
export function computeHealth(rows, headers) {
  const perColumn = {};
  let missingCells = 0;

  for (const header of headers) {
    let missing = 0;
    for (const row of rows) {
      if (isMissing(row[header])) missing += 1;
    }
    perColumn[header] = missing;
    missingCells += missing;
  }

  const totalCells = rows.length * headers.length;
  const completeness = totalCells === 0 ? 0 : ((totalCells - missingCells) / totalCells) * 100;

  return { totalRows: rows.length, totalCells, missingCells, perColumn, completeness };
}

/** Membangun objek dataset lengkap yang siap dipakai UI. */
function buildDataset(rows, headers, fileName) {
  const schema = detectColumnTypes(rows, headers);
  const cleanRows = normalizeData(rows, headers, schema);
  const health = computeHealth(cleanRows, headers);

  const numericColumns = headers.filter((h) => schema[h] === 'numeric');
  const categoricalColumns = headers.filter((h) => schema[h] === 'categorical');
  const dateColumns = headers.filter((h) => schema[h] === 'date');

  return {
    fileName,
    rows: cleanRows,
    headers,
    schema,
    health,
    numericColumns,
    categoricalColumns,
    dateColumns,
  };
}

/** Memproses hasil mentah PapaParse menjadi dataset bersih. */
function fromPapaResult(result, fileName) {
  const headers = (result.meta.fields || [])
    .map((h) => String(h).replace(/^\uFEFF/, '').trim())
    .filter(Boolean);

  const rows = (result.data || []).filter(
    (row) => row && typeof row === 'object' && !Array.isArray(row),
  );

  const dataset = buildDataset(rows, headers, fileName);
  dataset.delimiter = result.meta.delimiter || ',';
  return dataset;
}

const PAPA_CONFIG = {
  header: true,
  skipEmptyLines: true,
  dynamicTyping: true,
  transformHeader: (h) => String(h).replace(/^\uFEFF/, '').trim(),
};

/** Parse teks CSV (dipakai untuk dataset contoh dan pengujian). */
export function parseText(text, fileName = 'data.csv') {
  if (!window.Papa) throw new Error('PapaParse belum termuat.');
  return fromPapaResult(window.Papa.parse(text, PAPA_CONFIG), fileName);
}

/** Parse objek File dari input/drag-and-drop. */
export function parseFile(file) {
  return new Promise((resolve, reject) => {
    if (!window.Papa) {
      reject(new Error('PapaParse belum termuat.'));
      return;
    }
    window.Papa.parse(file, {
      ...PAPA_CONFIG,
      complete: (result) => {
        try {
          resolve(fromPapaResult(result, file.name));
        } catch (err) {
          reject(err);
        }
      },
      error: (err) => reject(err),
    });
  });
}

/** Memuat dataset contoh dari folder lokal (aset statis, bukan API eksternal). */
export async function loadSampleDataset(url = 'assets/data/sample_dataset.csv') {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status} saat memuat ${url}`);
  const text = await res.text();
  const name = url.split('/').pop() || 'sample_dataset.csv';
  return parseText(text, name);
}
