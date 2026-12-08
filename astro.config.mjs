import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Ganti `site` bila nanti pakai custom domain.
export default defineConfig({
  site: 'https://dandielucky.github.io',
  base: '/kabar-kompeten',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  integrations: [sitemap()],
});
