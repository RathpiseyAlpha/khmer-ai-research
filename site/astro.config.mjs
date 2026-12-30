import { defineConfig } from 'astro/config';

// SITE_URL and BASE_PATH let the same code run on GitHub Pages or on its own domain.
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://rathpiseyalpha.github.io',
  base: process.env.BASE_PATH ?? '/khmer-ai-research',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
});
