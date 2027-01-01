import { file, tools } from '../lib/lang';
import { PAPER } from '../lib/paper';

/**
 * What lets a browser install the site as an app. One for both languages: the app opens in English and
 * Khmer is one press away, because two apps on the same addresses would claim each other's pages.
 * `id` is how browsers know an installed app again: never change it.
 */
export function GET({ site }: { site?: URL }) {
  const home = file('');
  const { t } = tools(new URL(home, site));
  const icon = (name: string, size: number, purpose = 'any') => ({ src: file(name), sizes: `${size}x${size}`, type: 'image/png', purpose });
  const manifest = {
    id: home,
    name: t('site.name'),
    short_name: 'Khmer AI',
    description: t('home.desc'),
    lang: 'en',
    start_url: home,
    scope: home,
    // A window of its own; where the browser can, with a button to go back, because the site is pages that lead to pages.
    display: 'standalone',
    display_override: ['minimal-ui'],
    background_color: PAPER.light,
    theme_color: PAPER.light,
    icons: [icon('app-192.png', 192), icon('app-512.png', 512), icon('app-512-maskable.png', 512, 'maskable')],
  };
  return new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' } });
}
