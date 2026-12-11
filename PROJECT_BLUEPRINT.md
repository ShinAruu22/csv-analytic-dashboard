# 📊 Client-Side CSV Analytics Dashboard — Project Blueprint

Dokumen ini berisi spesifikasi teknis, struktur direktori, aturan arsitektur, dan tahapan pengembangan untuk membangun **Client-Side CSV Analytics Dashboard**. Gunakan file ini sebagai konteks utama (*system prompt* atau referensi) saat meng-generate kode bersama AI Coding Assistant.

---

## 1. Tujuan & Prinsip Utama Proyek
Membangun aplikasi web analitik data berbasis CSV yang berjalan **100% di sisi klien (browser)** tanpa server, tanpa database, dan tanpa biaya hosting (siap deploy di **GitHub Pages**).

### Aturan Ketat (Constraints):
1. **Zero Backend:** Tidak boleh ada `fetch()` ke API eksternal untuk memproses data. Semua proses baca, hitung, dan render dilakukan di memori browser.
2. **No Build-Step Required (Vanilla ES Modules):** Gunakan HTML5, Tailwind CSS (via CDN), dan Vanilla JavaScript (`type="module"`) agar proyek bisa langsung dijalankan tanpa perlu `npm install` atau bundler yang rumit.
3. **Resilient terhadap Edge Cases:** Aplikasi tidak boleh *crash* jika file CSV memiliki baris kosong, *delimiter* titik koma (`;`), format angka desimal koma, atau *missing values* (`null`/`NaN`).

---

## 2. Tech Stack & CDN Dependencies
Gunakan versi CDN stabil berikut di dalam `<head>` pada `index.html`:

* **Styling:** Tailwind CSS (`https://cdn.tailwindcss.com`)
* **Icons:** Lucide Icons (`https://unpkg.com/lucide@latest`)
* **CSV Parser:** PapaParse (`https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js`)
* **Statistical Engine:** Simple-Statistics (`https://unpkg.com/simple-statistics@7.8.3/dist/simple-statistics.min.js`)
* **Data Visualization:** Chart.js (`https://cdn.jsdelivr.net/npm/chart.js`)

---

## 3. Struktur Direktori Proyek

```text
csv-analytics-dashboard/
├── index.html                  # Halaman utama (UI Layout: Dropzone, KPI Cards, Table, Chart Area)
├── assets/
│   ├── css/
│   │   └── custom.css          # Scrollbar styling, animasi transisi, dan style tambahan di luar Tailwind
│   ├── js/
│   │   ├── main.js             # Entry point: inisialisasi event listener & koordinasi antar modul
│   │   ├── state.js            # Single Source of Truth (menyimpan rawData, cleanData, columnTypes)
│   │   ├── parser.js           # Wrapper PapaParse, auto-detect delimiter, & pembersihan tipe data
│   │   ├── stats.js            # Kalkulasi statistik deskriptif menggunakan Simple-Statistics
│   │   ├── charts.js           # Manajemen instance Chart.js (render, update sumbu, export PNG)
│   │   └── ui.js               # Manipulasi DOM (render tabel preview, kartu KPI, dropdown kolom)
│   └── data/
│       └── sample_dataset.csv  # Dataset dummy siap pakai untuk tombol "Load Sample Data"
├── PROJECT_BLUEPRINT.md        # Dokumen spesifikasi teknis ini
└── README.md                   # Dokumentasi publik untuk repositori GitHub
```

---

## 4. Arsitektur & Tanggung Jawab Setiap Modul JS

### A. `assets/js/state.js`
Menyimpan state global aplikasi dalam satu objek agar mudah di-debug:
* `fileName`: String nama file yang diunggah.
* `rawData`: Array of Objects hasil parsing mentah.
* `headers`: Array nama kolom.
* `columnSchema`: Object pemetaan tipe tiap kolom (`{ nama_kolom: 'numeric' | 'categorical' | 'date' }`).
* `activeChart`: Menyimpan instance `Chart` yang sedang aktif agar bisa di-`destroy()` sebelum merender grafik baru.

### B. `assets/js/parser.js`
* Menggunakan `Papa.parse(file, { header: true, skipEmptyLines: true, dynamicTyping: true })`.
* **Deteksi Tipe Kolom:** Melakukan sampling pada 50 baris pertama yang tidak kosong. Jika $\ge 80\%$ nilai pada kolom tersebut adalah tipe `number` (dan bukan `NaN`), tandai sebagai `'numeric'`; selain itu tandai sebagai `'categorical'`.
* **Data Health Check:** Menghitung total sel kosong (*missing values*) per kolom untuk ditampilkan sebagai peringatan kualitas data.

### C. `assets/js/stats.js`
Menerima array angka bersih (sudah difilter dari `null`, `undefined`, dan `NaN`) untuk setiap kolom `'numeric'`, lalu mengembalikan objek metrik:
* `count` (Jumlah data valid)
* `missing` (Jumlah data kosong)
* `mean` (Rata-rata)
* `median` (Nilai tengah)
* `min` & `max` (Nilai minimum dan maksimum)
* `stdDev` (Standar deviasi sampel)
* `q1`, `q3`, dan `iqr` (Interquartile Range untuk deteksi potensi *outlier*)

### D. `assets/js/charts.js`
Mendukung 3 jenis visualisasi utama berdasarkan pilihan pengguna di UI:
1. **Histogram (1 Kolom Numerik):** Membagi rentang data menjadi *bins* (menggunakan aturan Sturges: $k = \lceil 1 + 3.322 \log_{10}(n) \rceil$) dan menampilkan distribusi frekuensi.
2. **Bar / Doughnut Chart (1 Kolom Kategorikal):** Menghitung frekuensi kemunculan tiap kategori (dibatasi Top 15 kategori terbanyak agar grafik tidak penuh sesak).
3. **Scatter Plot (2 Kolom Numerik - X dan Y):** Memetakan pasangan titik $(x, y)$ untuk melihat pola korelasi antar variabel.
* **Fitur Ekspor:** Fungsi `exportChartToPNG()` menggunakan `canvas.toDataURL('image/png', 1.0)`.

### E. `assets/js/ui.js`
Mengisolasi seluruh kode `document.getElementById` dan pembuatan elemen HTML (`innerHTML` / `createElement`):
* Menampilkan/menyembunyikan bagian *Empty State (Dropzone)* dan *Dashboard View*.
* Merender **4 KPI Summary Cards** (Total Baris, Total Kolom, Kolom Numerik, Persentase Kelengkapan Data).
* Merender **Tabel Statistik Deskriptif** yang rapi dan responsif.
* Merender **Data Preview** (maksimal 15 baris pertama) dengan penanda warna berbeda untuk sel yang kosong (`null`).

---

## 5. Panduan Prompting Bertahap untuk DeepSeek V4.1

Agar hasil kode dari DeepSeek V4.1 akurat dan tidak terpotong, bangun proyek ini secara bertahap dengan urutan prompt berikut:

1. **Prompt 1 (Scaffolding & UI):** *"Berdasarkan `PROJECT_BLUEPRINT.md`, buatkan struktur folder awal, file `assets/data/sample_dataset.csv` (20 baris data penjualan/survei yang realistis dengan beberapa missing values), dan kode lengkap `index.html` dengan desain modern dashboard menggunakan Tailwind CSS."*
2. **Prompt 2 (State & Parser):** *"Buatkan kode lengkap untuk `assets/js/state.js` dan `assets/js/parser.js` sesuai spesifikasi di blueprint, termasuk fitur load sample dataset dari folder lokal."*
3. **Prompt 3 (Stats & UI Renderer):** *"Buatkan kode lengkap untuk `assets/js/stats.js` menggunakan Simple-Statistics dan `assets/js/ui.js` untuk merender KPI cards, tabel statistik deskriptif, serta preview data."*
4. **Prompt 4 (Visualisasi & Main Controller):** *"Buatkan kode lengkap untuk `assets/js/charts.js` (mendukung Histogram, Bar Chart, dan Scatter Plot + download PNG) serta `assets/js/main.js` untuk menghubungkan semua modul."*
5. **Prompt 5 (Dokumentasi GitHub):** *"Buatkan file `README.md` yang menarik dengan badge, penjelasan fitur, cara menjalankan secara lokal, dan panduan deploy ke GitHub Pages."*