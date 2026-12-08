#!/usr/bin/env node
/**
 * Scraper sumber: https://kamikompeten.id/artikel.php
 * Output: src/data/articles.json + public/images/articles/*  (gambar diunduh lokal)
 * Dijalankan harian oleh .github/workflows/scrape.yml
 */
import * as cheerio from 'cheerio';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://kamikompeten.id';
const OUT_DIR = 'src/data';
const IMG_DIR = 'public/images/articles';
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; KabarKompetenBot/1.0; +https://github.com/DandieLucky/kabar-kompeten)' };

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(IMG_DIR, { recursive: true });

async function get(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

const ID_MONTH = {
  januari: '01', februari: '02', maret: '03', april: '04', mei: '05', juni: '06',
  juli: '07', agustus: '08', september: '09', oktober: '10', november: '11', desember: '12',
};

const stripTags = (s = '') => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function parseDate(raw) {
  const txt = (raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(txt)) return txt;
  const m = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(txt);
  if (m) return `${m[3]}-${ID_MONTH[m[2].toLowerCase()] || '01'}-${String(m[1]).padStart(2, '0')}`;
  return null;
}

/* ---------- 1. index: ambil semua kartu artikel ---------- */
const listHtml = await get(`${BASE}/artikel.php`);
const $ = cheerio.load(listHtml);
const seen = new Set();
const cards = [];

$('article').each((_, el) => {
  const $el = $(el);
  const href = $el.find('h3 a').attr('href') || $el.find('a').first().attr('href') || '';
  const slug = /slug=([^&"]+)/.exec(href)?.[1];
  if (!slug || seen.has(slug)) return;
  seen.add(slug);
  cards.push({
    slug: slug.replace(/\s+/g, '-').toLowerCase(),
    title: $el.find('h3').text().trim(),
    category: (($el.find('p').first().text().split('·')[0] || 'Berita').trim()) || 'Berita',
    date: parseDate($el.find('time').attr('datetime') || $el.find('time').text()),
    excerpt: stripTags($el.find('div > p').eq(1).text() || ''),
    image: $el.find('img').attr('src') || null,
    url: `${BASE}/artikel.php?slug=${slug}`,
    sourceSlug: slug,
  });
});

/* ---------- 2. detail: ambil penulis + isi lengkap ---------- */
async function detail(card) {
  const html = await get(card.url);
  const $$ = cheerio.load(html);

  const contentEl = $$('.prose-kk').first();
  // hapus blok yang bukan isi (cta, script, iframe iklan)
  contentEl.find('script,style,iframe,form').remove();

  // pecah per blok, tandai heading pendek sebagai h2
  const blocks = [];
  contentEl.children().each((_, el) => {
    const $b = $$(el);
    const tag = el.tagName?.toLowerCase();
    const text = stripTags($b.text());
    if (!text) return;
    if (tag === 'h1' || tag === 'h2' || tag === 'h3') blocks.push({ type: 'h', text });
    else if (tag === 'ul' || tag === 'ol') blocks.push({ type: 'ul', items: $b.find('li').map((_, li) => stripTags($$(li).text())).get() });
    else if (tag === 'blockquote') blocks.push({ type: 'quote', text });
    else {
      const imgs = $b.find('img').map((_, im) => $$(im).attr('src')).get().filter(Boolean);
      // paragraf pendek tanpa titik akhir = subjudul di dalam berita
      if (text.length < 90 && !/[.:!?]$/.test(text)) blocks.push({ type: 'h', text });
      else blocks.push({ type: 'p', text });
      for (const src of imgs) blocks.push({ type: 'img', src });
    }
  });

  const headerP = $$('header p').filter((_, el) => $$(el).find('time').length > 0).first();
  let authorTxt = stripTags(headerP.text()).split('·')[0].trim();
  // buang sisa tanggal ("1 November 2026" → "") karena sebagian artikel tanpa penulis
  authorTxt = authorTxt
    .replace(/\d{1,2}\s+(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\s*\d{0,4}/gi, '')
    .replace(/\d{4}$/, '')
    .trim();
  const author = /^[A-Za-z][A-Za-z.,'\s-]{3,}$/.test(authorTxt) ? authorTxt : null;
  const crumbs = stripTags($$('nav[aria-label="Jejak halaman"]').text()).split('/').map(s => s.trim()).filter(Boolean);
  const cat = crumbs.length > 1 ? crumbs[crumbs.length - 1] : card.category;
  const normCat = /wawasan/i.test(cat) ? 'Wawasan' : /berita/i.test(cat) ? 'Berita' : card.category;

  return {
    ...card,
    category: normCat || card.category,
    author,
    blocks,
    readingMinutes: Math.max(1, Math.round(blocks.filter(b => b.type === 'p').map(b => b.text.split(/\s+/).length).reduce((a, b) => a + b, 0) / 200)),
  };
}

/* ---------- 3. unduh gambar ---------- */
const ext = (u) => (path.extname(new URL(u, BASE).pathname) || '.jpg').toLowerCase();
const imgCache = new Map();

async function grabImage(src) {
  if (!src) return null;
  if (imgCache.has(src)) return imgCache.get(src);
  const abs = new URL(src, BASE).href;
  const name = `art-${Buffer.from(abs).toString('base64url').slice(-24)}${ext(abs)}`;
  const dest = path.join(IMG_DIR, name);
  try {
    if (!fs.existsSync(dest)) {
      const res = await fetch(abs, { headers: UA });
      if (!res.ok) throw new Error(String(res.status));
      fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    }
    const local = `/images/articles/${name}`;
    imgCache.set(src, local);
    return local;
  } catch (e) {
    console.warn('  ! gambar gagal:', abs, e.message);
    return null;
  }
}

/* ---------- run ---------- */
const articles = [];
for (const [i, card] of cards.entries()) {
  process.stdout.write(`[${i + 1}/${cards.length}] ${card.slug.slice(0, 60)}… `);
  try {
    const a = await detail(card);
    a.image = await grabImage(a.image);
    for (const b of a.blocks) if (b.type === 'img') b.src = await grabImage(b.src);
    a.blocks = a.blocks.filter(b => b.type !== 'img' || b.src);
    articles.push(a);
    console.log('ok');
  } catch (e) {
    console.warn('gagal:', e.message);
    articles.push({ ...card, author: null, blocks: [], readingMinutes: 1 });
  }
}

const out = {
  generatedAt: new Date().toISOString(),
  source: BASE,
  count: articles.length,
  articles,
};
fs.writeFileSync(path.join(OUT_DIR, 'articles.json'), JSON.stringify(out, null, 2));

/* ringkasan untuk log CI */
const cats = {};
for (const a of articles) cats[a.category] = (cats[a.category] || 0) + 1;
console.log(`\n✔ ${articles.length} artikel → ${OUT_DIR}/articles.json`);
console.log('  kategori:', JSON.stringify(cats));
console.log('  gambar :', fs.readdirSync(IMG_DIR).length);
