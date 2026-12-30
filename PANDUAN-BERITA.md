# Panduan Menambahkan Berita & Artikel Baru (Tanpa Database)

Sistem berita di website MTs Hidayatul Muta'allimin menggunakan arsitektur statis (HTML + CSS + JavaScript) dengan pusat data di `js/data-artikel.js`.

## Cara Cepat (Menggunakan Generator)
1. Buka file `generator-artikel.html` di browser.
2. Isi formulir (ID, Nama File misalnya `artikel7.html`, Judul, Tanggal, Kategori, Penulis, Path Foto, Ringkasan, dan Isi Berita).
3. Klik **Generate Kode Berita**.
4. Salin **Kode HTML** dan simpan sebagai file baru (misalnya `artikel7.html`) di folder utama `mtshidayatulmutaallimin/`.
5. Salin **Data JS** dan tempelkan di bagian paling atas array `window.DATA_ARTIKEL` di dalam file `js/data-artikel.js`.
6. Buka `artikel.html` — berita baru otomatis muncul di urutan paling atas!

## Cara Manual (Menggunakan Template)
1. Salin `artikel-template.html` dan beri nama baru, misalnya `artikel7.html`.
2. Ganti semua placeholder `[...]` dengan isi berita yang sesuai (judul, tanggal, penulis, foto, dan isi).
3. Tambahkan objek data artikel tersebut ke `js/data-artikel.js` dengan `status: "published"`.
