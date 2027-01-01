/** What every page has: bright or dark, English or Khmer, and the way back to the top. */
import { PAPER } from '../lib/paper';

const KEY = 'khmer-ai-research:color-scheme';   // every site of this GitHub account shares one storage, so the name says whose it is
const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')!;
const dark = matchMedia('(prefers-color-scheme: dark)');

/** 'light', 'dark', or 'light dark' to follow the device. The bar around the page (an installed app, a phone) takes the colour of the page. */
function wear(choice: string) {
  meta.content = choice;
  for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) m.content = PAPER[choice === 'light dark' ? (m.media.includes('dark') ? 'dark' : 'light') : choice as 'light' | 'dark'];
}

document.querySelector('[data-theme-switch]')?.addEventListener('click', () => {
  const device = dark.matches ? 'dark' : 'light';
  const now = meta.content === 'light dark' ? device : meta.content;
  const next = now === 'dark' ? 'light' : 'dark';
  // Back to what the device uses means "follow the device" again.
  wear(next === device ? 'light dark' : next);
  try { if (next === device) localStorage.removeItem(KEY); else localStorage.setItem(KEY, next); } catch { /* storage is blocked: the choice lasts for this page */ }
});
addEventListener('storage', (e) => { if (e.key === KEY) wear(e.newValue || 'light dark'); });

// The other language opens the same page with the same filters.
const twin = document.querySelector<HTMLAnchorElement>('[data-twin]');
const address = twin?.getAttribute('href');
const keep = () => { twin!.href = address + location.search + location.hash; };
for (const event of ['pointerdown', 'focus', 'click', 'auxclick', 'contextmenu']) twin?.addEventListener(event, keep, { capture: true });

// "Back to top" shows up once the first screen is out of view.
const up = document.querySelector<HTMLElement>('[data-up]');
if (up) {
  const sentinel = document.createElement('div');
  sentinel.style.cssText = 'position:absolute;top:0;height:100vh;width:1px;pointer-events:none;visibility:hidden';
  document.body.append(sentinel);
  new IntersectionObserver(([e]) => up.classList.toggle('on', !e.isIntersecting)).observe(sentinel);
  up.addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: 'instant' }); document.querySelector<HTMLElement>('.top .name')?.focus({ preventScroll: true }); });
}

// A menu left open while the phone is turned would float over the wide header.
matchMedia('(min-width: 48rem)').addEventListener('change', () => { const menu = document.getElementById('menu'); if (menu?.matches(':popover-open')) menu.hidePopover(); });
