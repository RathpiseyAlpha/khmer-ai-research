/**
 * The preview picture of a page, for a link pasted on social media.
 * The pictures live here and not in public/: a changed picture then gets a new address, so no app keeps showing the old one.
 */
import type { Lang } from '../lib/lang';
import { CARDS, type Card } from './cards';

const files = import.meta.glob<string>('./*.png', { eager: true, query: '?url', import: 'default' });
export const WIDTH = 1200, HEIGHT = 630;
export const picture = (lang: Lang, card: Card) => files[`./${lang}-${card}.png`];

const missing = (['en', 'km'] as const).flatMap((lang) => CARDS.filter((card) => !picture(lang, card)).map((card) => `${lang}-${card}.png`));
if (missing.length && !import.meta.env.DEV) throw new Error(`src/share/ has no ${missing.join(', ')}. Run "npm run share".`);
