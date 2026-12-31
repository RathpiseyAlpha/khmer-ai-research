import { writeFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';

// SITE_URL and BASE_PATH let the same code run on GitHub Pages or on its own domain.
const site = process.env.SITE_URL ?? 'https://rathpiseyalpha.github.io';
const base = process.env.BASE_PATH ?? '/khmer-ai-research';

/** sitemap.xml: every page, and each page's twin in the other language, so that a search engine offers the right one. */
const sitemap = {
  name: 'sitemap',
  hooks: {
    'astro:build:done': async ({ dir, pages, logger }) => {
      const paths = new Set(pages.map((p) => p.pathname).filter((p) => !p.startsWith('404')));
      const address = (path) => new URL(`${base.replace(/\/$/, '')}/${path}`, site).href.replaceAll('&', '&amp;');
      const urls = [...paths].sort().map((path) => {
        const en = path.replace(/^km\//, '');
        const twins = [['en', en], ['km', `km/${en}`], ['x-default', en]].map(([lang, to]) => {
          if (!paths.has(to)) throw new Error(`sitemap: /${path} has no page at /${to}`);
          return `<xhtml:link rel="alternate" hreflang="${lang}" href="${address(to)}"/>`;
        });
        return `<url><loc>${address(path)}</loc>${twins.join('')}</url>`;
      });
      await writeFile(new URL('sitemap.xml', dir), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
      logger.info(`${urls.length} pages in sitemap.xml`);
    },
  },
};

/** The preview pictures (src/share/Card.astro) are pages only while developing: nothing of them reaches the published site. */
const share = {
  name: 'share',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command === 'dev') injectRoute({ pattern: '/[...lang]/share/[card]', entrypoint: './src/share/Card.astro' });
    },
  },
};

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  build: { inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  integrations: [sitemap, share],
});
