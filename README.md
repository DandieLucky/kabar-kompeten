# Kabar Kompeten

Portal berita kurasi untuk **KAMI Kompeten (Kompeten Akademi Muda Indonesia)**.
Berita, wawasan, dan catatan kegiatan ditarik otomatis dari kanal resmi
[kamikompeten.id](https://www.kamikompeten.id/), lalu ditata dalam antarmuka
*liquid glass* — hitam–kuning mengikuti logo lembaga, dengan mode terang & gelap.

**Live:** https://dandielucky.github.io/kabar-kompeten/

---

## Stack

| Bagian | Pilihan | Alasan |
|---|---|---|
| SSG | Astro 7 (zero-JS by default) | Output statis, payload kecil, tanpa framework UI |
| Styling | CSS tulisan tangan + design token | Kontrol penuh efek glass, tanpa utility bloat |
| Font | Plus Jakarta Sans Variable, self-hosted | Tanpa request pihak ketiga |
| Scraper | Node 22 + cheerio | Di luar build, dijalankan CI harian |
| Hosting | GitHub Pages via Actions | Gratis, git-connected, auto-redeploy |

---

## Perintah

```bash
npm install          # sekali
npm run scrape       # tarik artikel terbaru dari kamikompeten.id
npm run dev          # preview lokal  → http://localhost:4321/kabar-kompeten/
npm run build        # build statis   → dist/
npm run check        # verifikasi rute + aset hasil build
npm run preview      # serve dist/
```

Satu putaran penuh (yang dijalankan CI):

```bash
npm run scrape && npm run build && npm run check
```

---

## Struktur

```
src/
  data/articles.json        ← hasil scrape (di-commit, sumber data situs)
  lib/data.js               ← loader + helper (tanggal, kategori, related)
  layouts/Base.astro        ← shell HTML, meta, pre-paint theme script
  components/
    Header.astro            ← nav glass + toggle tema + menu mobile
    Footer.astro            ← sitemap mini + kredit sumber
    ArticleCard.astro       ← kartu artikel (varian feature)
  pages/
    index.astro             ← beranda: hero, pilar, terbaru, kategori, CTA
    artikel/index.astro     ← arsip + pencarian + filter kategori
    artikel/[slug].astro    ← detail: progress baca, isi, prev/next, terkait
    tentang.astro           ← penjelasan portal + identitas lembaga
    kontak.astro            ← kanal kontak resmi
  styles/global.css         ← token warna/glass, reset, prose
  scripts/ui.js             ← tema, scroll, filter, reveal, share
scripts/
  scrape.mjs                ← scraper + unduh gambar
  check.mjs                 ← gate verifikasi rute & aset
```

---

## Cara kerja pembaruan otomatis

`.github/workflows/deploy.yml` jalan pada **push ke `main`**, **cron harian 01:00 UTC
(08:00 WIB)**, atau manual (*Actions → Run workflow*):

1. `npm ci`
2. `npm run scrape` → `src/data/articles.json` + gambar lokal di `public/images/articles/`
3. `npm run build` → `dist/`
4. `node scripts/check.mjs` → gagal kalau ada rute/aset yang hilang
5. Commit data baru (kalau ada perubahan), push
6. Upload artifact → deploy ke GitHub Pages

Gambar diunduh ke repo, **bukan** di-hotlink, supaya tidak bergantung pada `Referer`
situs sumber dan tahan kalau file aslinya dipindahkan.

---

## Kustomisasi

| Yang mau diubah | Di mana |
|---|---|
| Domain / subpath | `site` dan `base` di `astro.config.mjs` + URL `Sitemap:` di `public/robots.txt` |
| Warna aksen (kuning) | `--gold`, `--gold-bright`, `--gold-deep` di `src/styles/global.css` |
| Kekuatan efek glass | `--blur`, `--sat`, `--glass-bg`, `--glass-shadow` (per tema) |
| Mode default | `:root` blok terang; template menulis `data-theme="light"` di `<html>` |
| Teks statis beranda | array `pillars`, `stats` di `src/pages/index.astro` |
| Info kontak | objek `site` di `src/lib/data.js` |

### Ganti ke custom domain

1. `astro.config.mjs`: `site: 'https://domain-anda.id'`, hapus `base`.
2. `public/robots.txt`: sesuaikan baris `Sitemap:`.
3. Repo → Settings → Pages → Custom domain; tambahkan record `CNAME` di DNS.
4. Commit + push; Actions akan deploy ulang.

---

## Catatan hak cipta

Seluruh isi artikel dan foto adalah milik **KAMI Kompeten**. Portal ini hanya
menata ulang publikasi resmi; setiap halaman artikel menautkan sumber aslinya dan
mencantumkan atribusi. Kalau lembaga meminta konten ditarik, hapus entri terkait
dari `src/data/articles.json` (atau tambahkan filter di `scripts/scrape.mjs`).

---

## Batasan yang diketahui

- Situs sumber saat ini mempublikasikan **9 artikel** dalam satu halaman tanpa
  paginasi; scraper mengambil semua yang ada di `/artikel.php`.
- Scraper bergantung pada markup sumber (`article`, `.prose-kk`, `header p time`).
  Kalau situs sumber mengubah struktur, `scripts/scrape.mjs` perlu disesuaikan —
  `npm run check` akan menandai kalau judul/tanggal/isi jadi kosong.
- Tidak ada CMS: menambah berita manual berarti mengedit `src/data/articles.json`.
