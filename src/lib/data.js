import fs from 'node:fs';
import path from 'node:path';

const file = path.resolve('src/data/articles.json');
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));

const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

export const site = {
  name: 'Kabar Kompeten',
  tagline: 'Portal berita kompetensi',
  org: 'KAMI Kompeten',
  orgFull: 'Kompeten Akademi Muda Indonesia',
  source: 'https://kamikompeten.id',
  email: 'kamikompeten@gmail.com',
  phone: '+62 811-2890-0700',
  whatsapp: 'https://wa.me/6281128900700',
  address: 'Jl. Merdeka Raya, Karang Pule, Kec. Sekarbela, Kota Mataram, NTB 83116',
  social: [
    { label: 'Instagram', href: 'https://www.instagram.com/kamikompeten.id' },
    { label: 'TikTok', href: 'https://www.tiktok.com/@kamikompeten.id' },
    { label: 'YouTube', href: 'https://www.youtube.com/channel/UCUiojI7TM6frqUHf3_ptKqA' },
  ],
};

export const generatedAt = raw.generatedAt;

export const articles = [...raw.articles].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

export const categories = (() => {
  const map = new Map();
  for (const a of articles) map.set(a.category, (map.get(a.category) || 0) + 1);
  return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
})();

export function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[(m || 1) - 1]} ${y}`;
}

export function readingLabel(min) {
  return `${min || 1} menit baca`;
}

export function bySlug(slug) {
  return articles.find((a) => a.slug === slug);
}

export function related(slug, limit = 3) {
  const cur = bySlug(slug);
  if (!cur) return articles.slice(0, limit);
  const sameCat = articles.filter((a) => a.slug !== slug && a.category === cur.category);
  const rest = articles.filter((a) => a.slug !== slug && a.category !== cur.category);
  return [...sameCat, ...rest].slice(0, limit);
}
