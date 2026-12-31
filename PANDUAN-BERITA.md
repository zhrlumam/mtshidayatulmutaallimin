# Panduan CMS Berita & Artikel (Tanpa Database)

Sistem berita MTs Hidayatul Muta'allimin memakai **CMS tanpa database**. Seluruh artikel dan gambar
disimpan di repository GitHub, lalu ditampilkan oleh website statis di Vercel.

- **Dashboard admin:** `/generator-artikel` (file `generator-artikel.html`)
- **Daftar berita publik:** `/artikel` (`artikel.html`)
- **Detail artikel (dinamis):** `/artikel?slug=contoh-berita`
- **Halaman informasi + berita terbaru:** `/informasi` (`informasi.html`)
- **Sumber data:** `data/artikel.json` di repository GitHub (diakses lewat GitHub REST API dari server)
- **Folder gambar unggahan:** `assets/images/artikel/`
- **URL lama tetap aktif:** `/artikel1` … `/artikel8` (`artikel1.html` … `artikel8.html`) tidak diubah.

---

## 1. Environment Variables (WAJIB diatur di Vercel)

Buka **Vercel Dashboard → Project → Settings → Environment Variables**, lalu tambahkan variabel berikut
untuk environment **Production** (dan **Preview** bila perlu). Setelah menambah/mengubah variabel,
lakukan **Redeploy** agar berlaku.

| Nama Variabel | Wajib | Contoh Nilai | Keterangan |
| --- | --- | --- | --- |
| `GITHUB_TOKEN` | Ya | `ghp_xxxxxxxxxxxxxxxx` | Personal Access Token GitHub. **Rahasia — jangan ditulis di kode/frontend.** |
| `GITHUB_REPO` | Ya | `zhrlumam/mtshidayatulmutaallimin` | Nama repository dalam format `owner/repo`. |
| `GITHUB_BRANCH` | Disarankan | `umam` | Branch yang dipakai website & tempat CMS menyimpan data. Default `main` bila kosong. |
| `ADMIN_USERNAME` | Ya | `admin` | Username login admin CMS. |
| `ADMIN_PASSWORD` | Ya* | (password kuat, min. 12 karakter) | Password login admin CMS (plain, dibandingkan aman di server). |
| `ADMIN_PASSWORD_HASH` | Alternatif* | `scrypt:...` | Alternatif yang disarankan: hash password admin. Buat dengan `npm run hash-password -- "passwordAnda"`. Jika diisi, `ADMIN_PASSWORD_HASH` dipakai dan menggantikan `ADMIN_PASSWORD`. |
| `SESSION_SECRET` | Ya | (string acak panjang, min. 16 karakter) | Kunci tanda tangan cookie sesi admin. Buat acak, misalnya: `openssl rand -hex 32`. |
| `GITHUB_API_URL` | Tidak | `https://api.github.com` | Hanya untuk GitHub Enterprise / pengujian. Kosongkan untuk GitHub biasa. |
| `FORCE_SECURE_COOKIE` | Tidak | `1` | Paksa atribut `Secure` pada cookie (otomatis aktif di Vercel). |

> **Jangan pernah menulis token asli, password, atau `SESSION_SECRET` di file repository, chat, atau
> tangkapan layar.** Variabel di atas hanya diisi di dashboard Vercel (atau file `.env` lokal yang tidak
> ikut di-commit saat pengembangan dengan `vercel dev`).

### Membuat `GITHUB_TOKEN`

1. Buka GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Pilih **Only select repositories** → pilih repository website madrasah.
3. Beri izin **Repository permissions → Contents → Read and write** (cukup ini saja).
4. Salin token, lalu simpan sebagai `GITHUB_TOKEN` di Vercel. Token tidak pernah dikirim ke browser.

### Mengatur lewat Vercel CLI (opsional)

```bash
vercel env add GITHUB_TOKEN production
vercel env add GITHUB_REPO production
vercel env add GITHUB_BRANCH production
vercel env add ADMIN_USERNAME production
vercel env add ADMIN_PASSWORD production
vercel env add SESSION_SECRET production
```

\* Isi salah satu: `ADMIN_PASSWORD` **atau** `ADMIN_PASSWORD_HASH` (disarankan hash). Untuk membuat hash:

```bash
npm run hash-password -- "PasswordKuatAnda123"
```

Salin hasil `ADMIN_PASSWORD_HASH=scrypt:...` ke kolom Value di Vercel, lalu Redeploy.

### Pengembangan lokal

```bash
vercel dev
```

Saat `vercel dev`, variabel environment diambil dari Vercel atau dari file `.env` lokal (jangan di-commit).
Jika ingin mencoba via HTTP lokal biasa, set `FORCE_SECURE_COOKIE=0` agar cookie tetap terkirim di `http://localhost`.

---

## 2. Cara Mengelola Berita lewat CMS

1. Buka `/generator-artikel`.
2. Masuk dengan `ADMIN_USERNAME` dan `ADMIN_PASSWORD`.
3. **Dashboard** menampilkan daftar artikel (judul, slug, kategori, tanggal, status) dengan:
   - pencarian judul/slug/penulis/ringkasan,
   - filter kategori & status (Terbit/Draft),
   - tombol **Edit, Preview, Lihat, Terbitkan / Jadikan Draft, Hapus**.
4. Klik **Tambah Artikel Baru**:
   - isi **Judul** (slug URL otomatis dibuat, bisa diubah manual),
   - tulis isi dengan editor: **bold, italic, underline, H1/H2/H3, paragraf, bullet/number list,
     perataan teks, tautan, gambar + ukuran gambar, undo/redo, hapus format**,
   - unggah **Gambar Utama** (JPG/JPEG/PNG/WebP, maks. 3 MB) — pratinjau tampil sebelum publikasi,
   - isi **Tanggal, Kategori, Penulis, Ringkasan**.
5. **Simpan Draft** → tersimpan sebagai draft, belum tampil di website.
6. **Terbitkan Artikel** → artikel tayang otomatis di `/artikel` dan `/informasi` setelah deploy Vercel
   selesai (± 20 detik, dipicu otomatis oleh commit ke GitHub).
7. **Preview** menampilkan simulasi tampilan artikel; **Batalkan Publikasi** mengembalikan artikel
   terbit menjadi draft.

> Setiap penyimpanan adalah commit ke repository GitHub. CMS mengirim `sha` file terbaru agar dua admin
> yang menyimpan bersamaan tidak saling menimpa (akan muncul pesan konflik dan data dimuat ulang).

### Galeri Kegiatan

1. Di CMS, klik menu **Galeri** pada bilah navigasi atas (sebelah nama menu **Artikel**).
2. Isi **Judul Gambar**, **Kategori** (boleh pilih dari daftar atau ketik kategori baru), dan **Deskripsi Singkat**.
3. Klik **Pilih & Unggah Gambar** (JPG/JPEG/PNG/WebP, maks. 3 MB). Setelah muncul "berhasil diunggah", klik
   **Tambah ke Galeri**. Data tersimpan di `data/gallery.json` dan gambar di `assets/images/galeri/`.
4. Gunakan **Edit** pada kartu galeri untuk mengubah judul/kategori/deskripsi atau mengganti gambar, dan **Hapus**
   untuk mengeluarkan item dari galeri. Pencarian dan tombol **Muat Ulang** tersedia di atas daftar.
5. Foto galeri CMS otomatis tampil di halaman publik `/galeri` bersama galeri lama, dengan chip kategori baru,
   filter, dan lightbox yang sama. Bila API gagal dimuat, galeri statis lama tetap tampil.

> Sama seperti artikel, setiap perubahan galeri adalah commit ke GitHub dan memakai `sha` file terbaru
> untuk mencegah dua admin saling menimpa.

### Gambar

- Format: JPG/JPEG, PNG, WebP. Ukuran maksimal **3 MB**.
- Nama file dibuat unik otomatis: `<nama-asli-slug>-<waktu-acak>.<ext>`.
- Disimpan di `assets/images/artikel/` pada branch `GITHUB_BRANCH`.
- Gambar lama tidak dihapus otomatis saat artikel dihapus/diganti gambar (bisa dibersihkan manual di GitHub).

---

## 3. Struktur Data `data/artikel.json`

```json
{
  "articles": [
    {
      "id": 9,
      "slug": "contoh-berita",
      "judul": "Contoh Berita",
      "tanggal": "2026-12-31",
      "kategori": "Kegiatan",
      "penulis": "Admin Madrasah",
      "gambar": "assets/images/artikel/foto-berita-xxxx.jpg",
      "ringkasan": "Ringkasan singkat berita.",
      "konten": "<p>Isi artikel berupa HTML tersanitasi...</p>",
      "status": "published",
      "createdAt": "2026-12-31T00:00:00.000Z",
      "updatedAt": "2026-12-31T00:00:00.000Z"
    }
  ]
}
```

- `status`: `"draft"` atau `"published"`. Hanya `published` yang tampil di website publik.
- 8 artikel lama (`id` 1–8, termasuk `artikel8`) sudah dimigrasikan ke file ini dengan slug `artikel1` … `artikel8`
  sehingga URL lama tetap berfungsi. File HTML lama (`artikel1.html` … `artikel8.html`) tidak diubah.
- File `data/` diblokir dari akses publik melalui rewrite di `vercel.json`; website membaca artikel lewat
  API `/api/articles`.

### Struktur Data `data/gallery.json`

```json
{
  "items": [
    {
      "id": 1,
      "judul": "Kegiatan Pramuka",
      "deskripsi": "Latihan rutin setiap Sabtu.",
      "kategori": "Pramuka",
      "gambar": "assets/images/galeri/kegiatan-pramuka-xxxx.png",
      "createdAt": "2026-12-31T01:00:00.000Z",
      "updatedAt": "2026-12-31T01:00:00.000Z"
    }
  ]
}
```

---

## 4. Daftar API (Vercel Serverless Functions)

| Endpoint | Metode | Akses | Fungsi |
| --- | --- | --- | --- |
| `/api/auth/login` | POST | Publik (rate-limited) | Login admin, memasang cookie sesi `HttpOnly`, `Secure`, `SameSite=Lax`. |
| `/api/auth/logout` | POST | Publik | Menghapus cookie sesi. |
| `/api/auth/session` | GET | Publik | Mengecek status login (`authenticated`, `configured`) sekaligus daftar **nama** variabel yang belum terbaca di deployment (`missingAdmin`, `missingGithub`, `githubConfigured`) untuk diagnosis. |
| `/api/articles` | GET | Publik | Tanpa parameter: daftar artikel **published** (tanpa `konten`). Dengan `?slug=` atau `?id=`: detail artikel published. Bila login admin: semua artikel + `konten` + `sha`. |
| `/api/articles` | POST | **Admin** | Membuat artikel baru (draft/published). |
| `/api/articles` | PUT | **Admin** | Memperbarui artikel, atau aksi cepat `{ id, action: "publish" \| "unpublish", sha }`. |
| `/api/articles` | DELETE | **Admin** | Menghapus artikel (`?id=...&sha=...`). |
| `/api/gallery` | GET | Publik | Daftar item galeri (`items`, `total`). Bila login admin, menyertakan `sha` untuk penulisan. |
| `/api/gallery` | POST | **Admin** | Menambah item galeri `{ judul, kategori, deskripsi, gambar, sha }`. `gambar` wajib berada di `assets/images/galeri/`. |
| `/api/gallery` | PUT | **Admin** | Memperbarui item galeri `{ id, judul, kategori, deskripsi, gambar?, sha }`. |
| `/api/gallery` | DELETE | **Admin** | Menghapus item galeri (`?id=...&sha=...`). |
| `/api/upload` | POST | **Admin** | Unggah gambar (JSON base64) ke `assets/images/artikel/` (default) atau `assets/images/galeri/` bila `folder: "galeri"`. |
| `/api/blocked` | ANY | Publik | Tujuan rewrite untuk menutup akses `/data/*` (mengembalikan 404). |

Keamanan yang diterapkan:

- Token GitHub hanya ada di environment server; tidak pernah dikirim ke frontend.
- Semua operasi tulis (POST/PUT/DELETE artikel & galeri, upload) wajib sesi admin yang valid.
- Cookie sesi ditandatangani HMAC-SHA256, `HttpOnly`, `SameSite=Lax`, `Secure` di HTTPS, berlaku 8 jam.
- Pemeriksaan header `Origin` untuk permintaan tulis (perlindungan CSRF) + rate limit login.
- HTML dari editor disanitasi di server dengan allowlist tag/atribut (script, iframe, `onerror`, `javascript:` dibuang).
- Penulisan `data/artikel.json` dan `data/gallery.json` memakai SHA file terbaru untuk mencegah konflik tulis.

---

## 5. Halaman Publik

- `artikel.html` / `js/artikel.js` + `js/artikel-cms.js`: mengambil artikel published dari `/api/articles`
  (fallback ke `js/data-artikel.js` bila API tidak tersedia), menampilkan kartu, pencarian, filter kategori,
  dan tombol **Muat Lebih Banyak**. Jika URL berisi `?slug=`, halaman yang sama merender detail artikel
  (tanpa membuat file HTML baru per artikel).
- `informasi.html` + `js/informasi-berita.js`: menambahkan bagian **Berita & Artikel Terbaru** di atas
  konten Pengumuman/Agenda/Unduhan yang sudah ada. Artikel terbaru selalu di urutan atas, dengan tombol
  muat lebih banyak.
- Halaman detail artikel lama (`artikel1.html` … `artikel8.html`, URL `/artikel1` … `/artikel8`) tetap utuh.
- `galeri.html` + `js/pages.js`: galeri statis lama tetap utuh; item dari `/api/gallery` ditambahkan ke grid,
  chip kategori baru dibuat otomatis, dan lightbox/filter bekerja untuk foto lama maupun foto CMS.

---

## 6. Troubleshooting

| Gejala | Penyebab umum |
| --- | --- |
| Login gagal dengan pesan "belum dikonfigurasi" / halaman login menyebut "Konfigurasi server belum lengkap" | Variabel yang disebut belum terbaca di deployment. Buka `/api/auth/session` untuk melihat daftar `missingAdmin`/`missingGithub`. Pastikan variabel diisi di environment **Production**, nama variabel persis, lalu **Redeploy** deployment teratas (mengubah env tidak mengubah deployment lama). |
| Muncul pesan "Konfigurasi GitHub belum lengkap" / "Akses ke GitHub ditolak" | `GITHUB_TOKEN` / `GITHUB_REPO` salah, token kedaluwarsa, atau izin Contents bukan Read and write. |
| "Data telah diubah oleh admin lain" | SHA file di GitHub sudah berubah; muat ulang daftar lalu simpan ulang. |
| Artikel tidak kunjung muncul di website | Pastikan status **Terbit** dan tunggu deploy Vercel selesai; cek tab Deployments di Vercel. |
| Gambar gagal diunggah | Pastikan format JPG/JPEG/PNG/WebP dan ukuran ≤ 3 MB. |
