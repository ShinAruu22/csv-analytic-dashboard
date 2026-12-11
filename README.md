# 📊 CSV Lab — Client-Side CSV Analytics Dashboard

> Tarik file CSV, langsung dapat statistik & grafik. **100% berjalan di browser** — tanpa server, tanpa database, tanpa upload, dan siap gratis dipasang di GitHub Pages.

![Made with Vanilla JS ES Modules](https://img.shields.io/badge/Vanilla_JS-ES_Modules-f7df1e?logo=javascript&logoColor=black)
![No Build Step](https://img.shields.io/badge/build-none-success)
![Zero Backend](https://img.shields.io/badge/backend-none-0f6e5c)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-CDN-38bdf8?logo=tailwindcss&logoColor=white)
![Chart.js](https://img.shields.io/badge/Chart.js-4.x-ff6384?logo=chartdotjs&logoColor=white)
![Deploy](https://img.shields.io/badge/deploy-GitHub_Pages-222222?logo=github&logoColor=white)

---

## Kenapa CSV Lab?

File Anda **tidak pernah meninggalkan komputer**. Tidak ada `fetch()` ke API mana pun untuk memproses data — semua baca, hitung, dan render dilakukan di memori browser. Cocok untuk data yang sensitif, dan tidak butuh biaya hosting karena seluruhnya statis.

![Tampilan dashboard](assets/img/dashboard.jpg)

<details>
<summary>Lihat tampilan awal (dropzone)</summary>

![Empty state](assets/img/empty-state.jpg)

</details>

---

## ✨ Fitur

- **Dropzone fleksibel** — tarik & lepas, pilih file, atau muat dataset contoh bawaan.
- **Auto-deteksi delimiter** — koma (`,`), titik koma (`;`), tab, dan sejenisnya.
- **Deteksi tipe kolom otomatis** — `numeric` / `date` / `categorical` dari sampling data.
- **4 KPI ringkas** — total baris, total kolom, kolom numerik, dan persentase kelengkapan data.
- **Data health check** — jumlah *missing value* per kolom ditampilkan sebagai peringatan.
- **Tabel statistik deskriptif** — N, missing, mean, median, min, max, std dev, Q1, Q3, IQR.
- **Preview data** — 15 baris pertama; sel kosong disorot.
- **3 jenis visualisasi + ekspor PNG**:
  - **Histogram** (1 kolom numerik) — bin memakai aturan Sturges: `k = ⌈1 + 3.322·log₁₀(n)⌉`
  - **Bar / Doughnut** (1 kolom kategorikal) — dibatasi Top 15 kategori + "Lainnya"
  - **Scatter Plot** (2 kolom numerik) — melihat pola korelasi antar variabel

---

## 🧱 Tech Stack

Semua lewat CDN, tanpa `npm install` dan tanpa bundler:

| Peran | Library |
| --- | --- |
| Styling | [Tailwind CSS](https://cdn.tailwindcss.com) |
| Ikon | [Lucide Icons](https://unpkg.com/lucide@latest) |
| Parser CSV | [PapaParse 5.4.1](https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js) |
| Statistik | [Simple-Statistics 7.8.3](https://unpkg.com/simple-statistics@7.8.3/dist/simple-statistics.min.js) |
| Grafik | [Chart.js](https://cdn.jsdelivr.net/npm/chart.js) |
| Logika | Vanilla JavaScript — **ES Modules** (`type="module"`) |

---

## 🚀 Menjalankan secara lokal

> ⚠️ **Jangan buka `index.html` dengan klik dua kali.** Proyek memakai ES Modules, yang **diblokir browser** bila diakses lewat `file://`. Harus lewat `http://`, yaitu dengan server statis kecil.

### Cara 1 — Windows PowerShell (tanpa install apa pun)

1. Buka folder proyek di terminal:
   ```powershell
   cd csv-analytics-dashboard
   ```
2. Jalankan skrip server yang sudah disertakan:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\serve.ps1
   ```
3. Browser akan terbuka otomatis di **http://localhost:8123/**

Opsi lain:
```powershell
.\serve.ps1 -Port 8080     # ganti port
.\serve.ps1 -NoOpen        # jangan buka browser otomatis
```
Hentikan server dengan **Ctrl+C**.

### Cara 2 — Python

```bash
python -m http.server 8123
```

### Cara 3 — Node.js

```bash
npx --yes http-server . -p 8123 -c-1
```

### Cara 4 — VS Code Live Server

Install ekstensi **Live Server** (Ritwick Dey), lalu klik kanan `index.html` → **Open with Live Server**.

---

## 🔍 Cara memakai

1. Klik **"Muat dataset contoh"** untuk mencoba cepat, atau **"Pilih file CSV"** untuk file Anda sendiri.
2. Lihat **KPI**, **banner kualitas data**, dan **tabel statistik deskriptif**.
3. Di panel **Visualisasi**, pilih **Tipe grafik** lalu pilih **kolom**:
   - *Histogram* & *Scatter* → kolom numerik
   - *Bar* / *Doughnut* → kolom kategorikal
4. Klik **PNG** untuk mengunduh grafik.
5. Klik **"Ganti file"** untuk memuat dataset lain.

---

## 📂 Struktur proyek

```text
csv-analytics-dashboard/
├── index.html                  # UI layout: dropzone, KPI, tabel, chart, preview
├── serve.ps1                   # Server statis lokal (Windows PowerShell)
├── PROJECT_BLUEPRINT.md        # Dokumen spesifikasi teknis
├── README.md                   # Dokumentasi ini
└── assets/
    ├── css/custom.css          # Scrollbar, grid ledger, animasi, focus ring
    ├── data/sample_dataset.csv # Dataset contoh (20 baris × 12 kolom)
    ├── img/                    # Screenshot untuk dokumentasi
    └── js/
        ├── main.js             # Entry point: listener & koordinasi antar modul
        ├── state.js            # Single Source of Truth
        ├── parser.js           # Wrapper PapaParse + pembersihan tipe
        ├── stats.js            # Statistik deskriptif (Simple-Statistics)
        ├── charts.js           # Manajemen Chart.js + ekspor PNG
        └── ui.js               # Manipulasi DOM (render KPI/tabel/preview)
```

---

## 🛡️ Ketangguhan terhadap data "kotor"

Aplikasi dirancang tidak mudah *crash* saat data tidak rapi:

- **Baris kosong** dilewati otomatis.
- **Delimiter** `,` / `;` / tab dideteksi otomatis.
- **Angka desimal koma** (`3,5`) dan format ribuan (`1.234.567`) dinormalkan ke `number`.
- **Missing value** (`""`, `null`, `NaN`, `N/A`) dihitung dan disorot; kolom numerik tetap dihitung dari nilai valid saja.
- Kolom yang **gagal** diubah ke angka diperlakukan sebagai kosong, bukan membuat halaman error.

---

## 🗃️ Format data yang didukung

Header di baris pertama, data di baris berikutnya. Contoh dataset bawaan (`assets/data/sample_dataset.csv`):

```csv
order_id,tanggal,wilayah,kanal,kategori_produk,jumlah_unit,harga_satuan,total_penjualan,diskon_persen,metode_bayar,umur_pelanggan,rating_kepuasan
ORD-1001,2025-01-05,Jakarta,Online Store,Elektronik,2,1250000,2500000,10,Transfer Bank,29,4.5
ORD-1002,2025-01-07,Bandung,Marketplace,Fesyen,3,320000,960000,,E-Wallet,34,4.0
```

---

## 🌐 Deploy ke GitHub Pages

1. Inisialisasi repositori dan push:
   ```bash
   git init
   git add .
   git commit -m "CSV Lab: client-side CSV analytics dashboard"
   git branch -M main
   git remote add origin https://github.com/<username>/<repo>.git
   git push -u origin main
   ```
2. Di GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
3. Pilih branch **`main`** dan folder **`/ (root)`** → **Save**.
4. Situs akan tersedia di `https://<username>.github.io/<repo>/`.

Semua path di proyek bersifat relatif, jadi tidak perlu konfigurasi tambahan.

---

## 📄 Lisensi

MIT — bebas dipakai, dimodifikasi, dan dibagikan. (Tambahkan file `LICENSE` bila ingin menyertakannya secara eksplisit.)
