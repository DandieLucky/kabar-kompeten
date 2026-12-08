/* Kabar Kompeten — interactions. Semua binding idempoten (Astro tanpa router client). */

const root = document.documentElement;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 1. Tema ---------- */
function initTheme() {
  const btn = document.getElementById('theme-toggle');

  const apply = (t) => {
    root.dataset.theme = t;
    try {
      localStorage.setItem('kk-theme', t);
    } catch (e) {}
    if (btn) btn.setAttribute('aria-label', t === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap');
    document.dispatchEvent(new CustomEvent('kk:theme', { detail: { theme: t } }));
  };

  // sinkronkan atribut dengan state tersimpan (script inline sudah set sebelum paint)
  const saved = (() => {
    try {
      return localStorage.getItem('kk-theme');
    } catch (e) {
      return null;
    }
  })();
  apply(saved === 'dark' || saved === 'light' ? saved : 'light');

  btn?.addEventListener('click', () => {
    apply(root.dataset.theme === 'dark' ? 'light' : 'dark');
  });
}

/* ---------- 2. Header scroll state ---------- */
function initHeaderScroll() {
  const head = document.querySelector('.site-header');
  if (!head) return;
  const onScroll = () => head.classList.toggle('scrolled', window.scrollY > 12);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
}

/* ---------- 3. Menu mobile ---------- */
function initMenu() {
  const btn = document.getElementById('menu-btn');
  const panel = document.getElementById('menu-mobile');
  if (!btn || !panel) return;

  const setOpen = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
  };
  btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
  panel.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setOpen(false);
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth >= 860) setOpen(false);
  });
}

/* ---------- 4. Specular highlight glass mengikuti pointer ---------- */
function initGlassPointer() {
  if (reduce || !window.matchMedia('(hover: hover)').matches) return;
  const targets = document.querySelectorAll('.glass');
  targets.forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
      el.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
    });
    el.addEventListener('pointerleave', () => {
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
    });
  });
}

/* ---------- 5. Reveal on scroll ---------- */
function initReveal() {
  const items = document.querySelectorAll('[data-reveal]');
  if (!items.length) return;
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  );
  items.forEach((el) => io.observe(el));
}

/* ---------- 6. Filter & pencarian artikel (halaman /artikel) ---------- */
function initArticleFilter() {
  const grid = document.getElementById('article-grid');
  if (!grid) return;

  const cards = [...grid.querySelectorAll('[data-cat]')];
  const chips = [...document.querySelectorAll('[data-filter]')];
  const search = document.getElementById('artikel-search');
  const empty = document.getElementById('artikel-empty');
  const countEl = document.getElementById('artikel-count');

  let cat = new URLSearchParams(location.search).get('kategori') || 'Semua';
  let q = '';

  const apply = () => {
    let shown = 0;
    cards.forEach((card) => {
      const okCat = cat === 'Semua' || card.dataset.cat === cat;
      const okQ = !q || card.textContent.toLowerCase().includes(q);
      const show = okCat && okQ;
      card.hidden = !show;
      if (show) shown++;
    });
    if (empty) empty.hidden = shown !== 0;
    if (countEl) countEl.textContent = String(shown);
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.filter === cat)));
  };

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      cat = chip.dataset.filter;
      const url = new URL(location.href);
      if (cat === 'Semua') url.searchParams.delete('kategori');
      else url.searchParams.set('kategori', cat);
      history.replaceState(null, '', url);
      apply();
    });
  });

  let t;
  search?.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      q = search.value.trim().toLowerCase();
      apply();
    }, 140);
  });

  apply();
}

/* ---------- 7. Progress baca + share (halaman detail) ---------- */
function initReading() {
  const body = document.getElementById('article-body');
  if (!body) return;

  const bar = document.getElementById('read-progress');
  if (bar) {
    const update = () => {
      const rect = body.getBoundingClientRect();
      const total = rect.height - window.innerHeight * 0.5;
      const done = Math.min(1, Math.max(0, (-rect.top + window.innerHeight * 0.35) / Math.max(1, total)));
      bar.style.transform = `scaleX(${done})`;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
  }

  document.querySelectorAll('[data-share]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const kind = btn.dataset.share;
      const url = location.href;
      const title = document.title;
      try {
        if (kind === 'native' && navigator.share) {
          await navigator.share({ title, url });
          return;
        }
        await navigator.clipboard.writeText(url);
        const old = btn.textContent;
        btn.textContent = 'Tersalin!';
        setTimeout(() => (btn.textContent = old), 1600);
      } catch (e) {}
    });
  });
}

/* ---------- boot ---------- */
function boot() {
  initTheme();
  initHeaderScroll();
  initMenu();
  initGlassPointer();
  initReveal();
  initArticleFilter();
  initReading();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
