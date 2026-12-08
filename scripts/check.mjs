import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const errors = [];
const warnings = [];

if (!fs.existsSync(DIST)) {
  console.error('✖ dist/ tidak ada — jalankan `npm run build` dulu.');
  process.exit(1);
}

/* ---------- 1. route dasar ---------- */
const routes = ['/', '/artikel/', '/tentang/', '/kontak/'];
for (const r of routes) {
  const f = path.join(DIST, r, 'index.html');
  if (!fs.existsSync(f)) errors.push(`route hilang: ${r}`);
}

/* ---------- 2. setiap artikel ---------- */
const data = JSON.parse(fs.readFileSync('src/data/articles.json', 'utf8'));
for (const a of data.articles) {
  const f = path.join(DIST, 'artikel', a.slug, 'index.html');
  if (!fs.existsSync(f)) errors.push(`halaman artikel hilang: ${a.slug}`);
}

/* ---------- 3. rujukan aset di HTML hasil build ---------- */
const htmlFiles = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.html')) htmlFiles.push(p);
  }
})(DIST);

const base = '/kabar-kompeten';
let refs = 0;
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const urls = [
    ...[...html.matchAll(/(?:src|href)="(\/kabar-kompeten\/[^"#?]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/url\((\/kabar-kompeten\/[^)]+)\)/g)].map((m) => m[1]),
  ];
  for (const u of urls) {
    if (/\.(html)$/.test(u)) continue;
    refs++;
    const rel = u.slice(base.length);
    const target = path.join(DIST, decodeURIComponent(rel));
    if (!fs.existsSync(target)) errors.push(`aset 404: ${u}  (dari ${path.relative(DIST, file)})`);
  }
}

/* ---------- 4. gambar artikel ada di disk ---------- */
const imgDir = 'public/images/articles';
const imgs = fs.existsSync(imgDir) ? fs.readdirSync(imgDir) : [];
const used = data.articles.filter((a) => a.image).length;
if (used !== data.articles.length) warnings.push(`${data.articles.length - used} artikel tanpa gambar`);

/* ---------- 5. data sanity ---------- */
for (const a of data.articles) {
  if (!a.title || a.title.length < 10) errors.push(`judul mencurigakan: ${a.slug}`);
  if (!a.date || !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) errors.push(`tanggal invalid: ${a.slug} → ${a.date}`);
  if (!a.blocks?.length) warnings.push(`isi kosong: ${a.slug}`);
  if (a.author && /^\d/.test(a.author)) errors.push(`author bukan nama: ${a.slug} → ${a.author}`);
}

console.log(`HTML      : ${htmlFiles.length} berkas`);
console.log(`Artikel   : ${data.articles.length}`);
console.log(`Aset lokal: ${refs} rujukan, ${imgs.length} gambar`);
if (warnings.length) {
  console.log('\n⚠ peringatan:');
  warnings.forEach((w) => console.log('  -', w));
}
if (errors.length) {
  console.error('\n✖ galat:');
  errors.forEach((e) => console.error('  -', e));
  process.exit(1);
}
console.log('\n✔ semua rute & aset terverifikasi');
