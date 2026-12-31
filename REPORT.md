# Laporan Migrasi: Static HTML → Express + EJS (Node.js) — MTs Hidayatul Muta'allimin

Tanggal laporan: 31 Desember 2026
Branch: `umam` (push terakhir: `dfa7b0f`), backup: `backup/pre-express-ejs` (commit `5ab34df`)

## 1. Ringkasan

Migrasi dari situs statis HTML (hosted di Vercel, tanpa database) ke aplikasi **Node.js + Express + EJS** telah selesai, diuji, dan di-deploy ke produksi (`https://mtshidayatulmutaallimin.vercel.app`). Semua rute publik dan admin kini dirender via SSR EJS, sementara API lama (di folder `api/`) dipertahankan dengan kontrak yang sama. Data tetap disimpan di **GitHub (branch `umam`)** — tidak ada database.

Hasil verifikasi produksi (script `verify-prod.js`): **PASS 52 / FAIL 0**.
Hasil uji API lokal (mock GitHub): **PASS 128 / FAIL 0**.
Hasil uji browser (Edge headless via CDP): **PASS 58 / FAIL 0**, tanpa console/JS error.

**Catatan:** laporan ini dibuat setelah verifikasi produksi selesai; pernyataan "migrasi sukses" hanya berdasarkan hasil di atas, bukan klaim sebelum uji.

## 2. Struktur proyek (sebelum → sesudah)

Sebelum (statis):
- Halaman HTML di root: `index.html`, `artikel.html`, `galeri.html`, `informasi.html`, `kontak.html`, `profil` (tiada file), serta halaman legacy (`artikel1.html`–`artikel8.html`, `ekstrakulikuler.html`, `galeridoloe.html`, dst.).
- Routing sederhana (static hosting + rewrite `.html` → bersih).
- API lama di folder `api/` (`articles`, `gallery`, `upload`, `auth/login`, `auth/session`, `auth/logout`, `blocked`).

Sesudah:
- Aplikasi Express: `src/app.js` (entry lokal: `server.js`; entry Vercel: `api/index.js`).
- Routing: `src/routes/{public,admin,api}.js`; kontroler: `src/controllers/{page,article,gallery,admin}-controller.js`.
- Middleware: `src/middleware/{security,auth,error-handler}.js`.
- Layanan: `src/services/{github, article, gallery, settings}-service.js`.
- Templat EJS: `views/layouts/main.ejs`, `views/partials/{head,navbar,footer,scripts}.ejs`, `views/pages/*`, `views/admin/*`.
- API baru: `api/settings.js`; `api/index.js` export handler callable Express.
- Data lokal (fallback) dipindahkan ke `src/fallback/*.fallback.json` (dari `src/data/`, karena `.vercelignore` mengecualikan `data/`).

## 3. File EJS yang dibuat

Public:
- `views/layouts/main.ejs`
- `views/partials/head.ejs`, `navbar.ejs`, `footer.ejs`, `scripts.ejs`
- `views/pages/home.ejs`, `profil.ejs`, `informasi.ejs`, `artikel.ejs`, `artikel-detail.ejs`, `galeri.ejs`, `kontak.ejs`, `404.ejs`

Admin:
- `views/admin/login.ejs`, `dashboard.ejs`, `articles.ejs`, `article-editor.ejs`, `gallery.ejs`, `settings.ejs`
- `views/admin/partials/top.ejs`, `bottom.ejs`

Partial `views/pages/galeri.ejs` dan `views/pages/artikel.ejs` dimodifikasi untuk mendukung SSR (item galeri dinamis, kartu/filter artikel).

## 4. File yang dibuat / dimodifikasi (ringkasan)

Baru:
- `api/index.js`, `api/settings.js`, `server.js`, `js/admin.js`, `data/settings.json`, `package-lock.json`
- `src/**` (app, routes, controllers, services, middleware, utils, fallback data)
- `views/**` (di atas)
- `js/admin.js`

Dimodifikasi:
- `package.json` (dependensi express/ejs, script dev/start)
- `vercel.json` (rewrites SSR, redirects URL lama, functions includeFiles)
- `.vercelignore` (ignore `/data/`, `/legacy-html/`; fallback JSON jadi `src/fallback/`)
- `robots.txt` (Disallow `/admin`, `/admin/`)
- `sitemap.xml` (file statis dihapus; sitemap kini dinamis via rute SSR)
- `js/artikel-cms.js` (`detailUrl()` → `/artikel/:slug`), `js/artikel.js` (`?slug=` → redirect), `js/pages.js` (skip fetch galeri kalau SSR sudah render), `src/controllers/article-controller.js` (redirect `/artikel?slug=...` → `/artikel/:slug`), `src/controllers/page-controller.js` (robots konsisten), `src/services/article-service.js` (root-absolute `src/href`, sanitasi), `js/admin.js` (path gambar dinormalisasi), `views/pages/artikel-detail.ejs` (share link di-render di server).

File HTML lama yang diganti (5 file) dipindahkan ke `legacy-html/` (arsip rollback, tidak di-deploy):
`index.html`, `artikel.html`, `galeri.html`, `informasi.html`, `kontak.html`.
Halaman statis lain (`artikel1.html`–`artikel8.html`, eskul/galeri/ppdb/prestasi, 404, generator, dll.) tetap dipertahankan sebagai halaman legacy.

## 5. Fitur yang dipertahankan

- Semua kelas CSS, ID element, animasi, hover, responsivitas, logo, dan tampilan visual (dari partial `head`, `navbar`, `footer`, `scripts`).
- API lama: `/api/auth/login`, `/api/auth/session`, `/api/auth/logout`, `/api/articles`, `/api/gallery`, `/api/upload`, `/api/blocked` — kontrak respons JSON dan alur login/session (cookie `cms_session`, HttpOnly/SameSite=Lax; Secure pada produksi) tidak berubah.
- Alur CMS: login admin, dashboard statistik, daftar artikel (buat/edit/publish/unpublish/hapus), upload gambar, galeri (tambah/edit/hapus), pengaturan (simpan dengan SHA optimistic lock).
- Semua artikel lama (`artikel1`–`artikel8`) dan draft id 10 tetap ada; 9 artikel terbit + 1 draft.
- Lightbox galeri, filter kategori, pencarian artikel, preview modal CMS, form upload preview.
- Redirect URL lama: `.html` → bersih (`/artikel.html` → `/artikel`), `/artikel?slug=...` → `/artikel/:slug`, `/index.html` → `/`. Halaman statis legacy (mis. `/artikel8`) tetap 200.
- Data tetap di GitHub (branch `umam`); tanpa token di frontend/repo.

## 6. Status CMS & GitHub API

- **GitHub API (sumber utama):** `src/services/github.js` → `lib/github.js` (Contents API). Ganti file memakai SHA; `sha` kosong/stale → 409. Tidak ada token di kode/klien.
- Konfigurasi lalai untuk pull/push: `GITHUB_TOKEN`, `GITHUB_REPO`, `GITHUB_BRANCH=umam`, `GITHUB_API_URL`.
- API settings baru: `GET /api/settings` (publik tanpa `sha`), admin variant dengan `sha`, `PUT` dengan sha terbaru; `data/settings.json` di GitHub.
- Fallback lokal untuk pengembangan tanpa GitHub env: `src/fallback/artikel.fallback.json`, `src/fallback/gallery.fallback.json`, `src/fallback/settings.fallback.json` (ditempel sebagai fallback; di `.vercelignore` sebelumnya `src/data/` ikut ter-exclude — sebab perbaikan bundle produksi).
- Upload gambar memakai folder yang valid (`artikel/` untuk artikel, `galeri/` untuk galeri); upload SVG tanpa tipe image yang diizinkan ditolak.

## 7. Status SEO

- Setiap rute SSR (/, /profil, /informasi, /artikel, /artikel/:slug, /galeri, /kontak, /admin) memiliki `<title>`, meta description, canonical, OG (og:title, og:description, og:type, og:image, og:url, og:site_name), Twitter card, robots.
- JSON-LD: WebSite/WebPage + (untuk halaman publik umum) EducationalOrganization; halaman detail: **Article** + BreadcrumbList; halaman daftar: BreadcrumbList. Ditemukan di `<script type="application/ld+json">`.
- Detail artikel: konten HTML yang sudah disanitasi + root-absolute, cover, related articles, dan tautan share (WhatsApp/Facebook/Instagram/YouTube/LinkedIn) yang di-render di server (bukan hanya lewat JS).
- Sitemap dinamis (`/sitemap.xml`, via `src/controllers/page-controller.js`): semua path publik/legacy + slug artikel published; draft dan slug legacy `artikelN` tidak termasuk (kecuali path statis artikelN).
- `robots.txt`: `Allow: /`, `Disallow: /admin`, `/admin/`, `/generator-artikel`, `/api/`, plus Sitemap.
- Halaman admin semua `noindex`.

## 8. Kompatibilitas Vercel

- `vercel.json`: `cleanUrls: true`; fungsi `api/index.js` dengan `includeFiles: "views/**"`; rewrites SSR untuk `/`, `/profil`, `/informasi`, `/artikel`, `/artikel/:slug`, `/galeri`, `/kontak`, `/admin`, `/admin/:path*`, `/sitemap.xml`, `/robots.txt`; `/data/:path*` → `/api/blocked`.
- Redirect permanen untuk URL lama: `/index.html` → `/`, `/profil.html` → `/profil`, `/informasi.html` → `/informasi`, `/artikel.html` → `/artikel`, `/galeri.html` → `/galeri`, `/kontak.html` → `/kontak`.
- Sumber code server tidak terekspos di produksi (perbaikan): redirect `/lib/*`, `/src/*`, `/views/*`, `/scripts/*`, `/server.js`, `*.md`, `/legacy-html/*` → `/api/blocked`.
- `server.listen()` tidak dipanggil di entry Vercel (`api/index.js` exports handler; `server.js` hanya menjalankan listen ketika dieksek langsung, diproteksi `require.main === module`).
- Tidak ada penyimpanan di filesystem; semua baca tulis lewat GitHub API.
- Bug yang ditemukan & diperbaiki saat deploy: (1) `src/data/` ikut ter-exclude oleh `.vercelignore data/` → fallback JSON hilang di bundle → rename ke `src/fallback/`; (2) 5 file HTML statis menghalangi rewrite SSR (filesystem menang atas rewrite di Vercel) → pindahkan ke `legacy-html/`; (3) `/profil` sempat 500 di production karena bundle rusak (setelah perbaikan 200).

## 9. Hasil test

Skrip uji (ada di `C:\Users\VAIO\AppData\Local\Temp\opencode/`): `test-express.js`, `e2e-express.js`, `responsive-check.js`, `verify-prod.js`, `mock-github.js` (mock GitHub di `127.0.0.1:4010`), `check-pages.js`.

- API/SSR (128 PASS / 0 FAIL): semua rute publik, admin login/dashboard/artikel editor/gallery/settings, login/logout, session cookie, create/edit/publish/unpublish/delete artikel, stale SHA 409, upload gambar (artikel & galeri, validasi type), gallery CRUD, settings update/restore, XSS sanitasi server-side, draft tidak publik/di sitemap, redirect URL lama, sensitive path blocking, SEO metadata/JSON-LD/sitemap/robots, header keamanan.
- Browser E2E (58 PASS / 0 FAIL, 0 console/JS error): home (judul, navbar, footer, floating WA), mobile nav toggle, daftar artikel (6 kartu, pencarian "Pembinaan" → 1 kartu, filter chip), detail artikel SSR (h1, konten, share WA, related 3, canonical, JSON-LD, redirect `?slug=`), halaman legacy, galeri (81 foto, filter Pramuka, lightbox), informasi (grid CMS, link `/artikel/:slug`), kontak, admin: login salah/salah password, dashboard (10 total / 9 terbit / 1 draft), daftar artikel (10 baris, badge status, pencarian, preview modal), editor (default form, upload cover, publish → URL edit, hapus artikel uji), galeri admin (upload, tambah, edit, hapus), pengaturan (simpan, terlihat di footer publik, restore).
- Responsivitas (viewport 360/390/768/1366/1920 × 8 route; 40 kombinasi): tidak ada overflow horizontal; `navToggle` tersedia di halaman publik; /admin/login memang tidak punya navbar publik (ekspektasi).
- Produksi (`verify-prod.js`, 52 PASS / 0 FAIL): semua rute publik SSR 200 dengan title/canonical/OG/Twitter/JSON-LD; header keamanan (CSP, nosniff, Referrer-Policy) dan tanpa X-Powered-By; detail artikel SSR dengan canonical + Article JSON-LD + BreadcrumbList + share WhatsApp; draft 404; redirect `/artikel.html`, `/index.html`, `/informasi.html`, `/galeri.html`, `/kontak.html`, `/profil.html`; halaman statis legacy tetap 200; CSS/logo 200; `/data/*`, `/.env` blokir; source server (`/lib/*`, `/src/*`, `/views/*`, `/scripts/*`, `/server.js`) dialihkan ke `/api/blocked`; `/api/*` berfungsi (gallery/articles/settings, 401 tanpa sesi untuk write, 401 password salah, lintas-origin ditolak); sitemap dinamis berisi `/profil` + slug dynamic dan tanpa draft; robots benar; 404 halaman & API bersih tanpa stack trace.

## 10. Masalah yang ditemukan dan diperbaiki

1. `src/data/*.fallback.json` ikut ter-exclude karena `.vercelignore` pattern `data/` mengecualikan semua direktori bernama `data/` → rename ke `src/fallback/` (bundle produksi sebelumnya gagal: `FUNCTION_INVOCATION_FAILED` pada `/api/settings`, `/profil`, `/admin/login`, `/sitemap.xml`).
2. Rewrite SSR tidak aktif untuk rute yang punya file statis root (`/`, `/informasi`, `/artikel`, `/galeri`, `/kontak`) karena Vercel mengecek filesystem sebelum rewrite → pindahkan 5 file tersebut ke `legacy-html/` dan tambah `redirects` untuk URL `.html` lama.
3. `/artikel?slug=...` kini di-redirect server (301) ke `/artikel/:slug`, bukan hanya lewat JS.
4. Share link detail artikel kini di-render di server (href WhatsApp/Facebook/Instagram/YouTube/LinkedIn) sehingga tetap berfungsi tanpa JS.
5. Path gambar relatif pada sisi admin/SSR dinormalisasi (root-absolute) agar tampilan benar di URL bertingkat.
6. sitemap statis dihapus (dinamis via rute); robots dinamis disamakan dengan static.

## 11. Belum dapat diverifikasi

- Tidak ada akses GitHub account dari agen untuk push penuh data real (sudah push branch `umam`, deployment otomatis berhasil; produksi berjalan dengan data GitHub asli — `/api/articles` mengembalikan data real dan `/sitemap.xml` berisi slug dynamic).
- Verifikasi di Google Search Console (butuh akun pemilik domain) — mohon jalankan setelah deploy.
- Penghapusan sisa file HTML statis legacy (disimpan di root) dapat dilakukan setelah memastikan tidak ada tautan luar; arsip ada di `legacy-html/` dan backup branch.

## 12. Ringkasan status

- **CMS & GitHub API:** siap (GitHub sebagai penyimpanan, SHA conflict detection, tidak ada token di repo/klien).
- **SEO:** siap (SSR metadata, canonical, OG/Twitter, JSON-LD, sitemap dinamis, robots).
- **Vercel:** siap (Express via Vercel Function, no listen, clean URLs, `/data/*` blokir, source code server terblokir).
- **Uji:** API 128/0, browser 58/0, responsivitas 40/40 (5 pengecekan navToggle hanya berlaku untuk halaman publik), produksi 52/0.
- Deploy produksi: berhasil (Vercel). Sesuai catatan aturan, migrasi ini **hanya** dikatakan sukses setelah verifikasi produksi di atas.
