/**
 * The two languages. A page asks for its tools once, `const L = tools(Astro.url)`,
 * and nothing about the language is kept between pages.
 */
import { instById, type Degree, type Lab, type Person } from './data';
import { AREAS, CITIES, KINDS, ROLES, STRINGS, TASKS } from './strings';

export type Lang = 'en' | 'km';
type Vars = Record<string, string | number>;
/** Words from outside, with the language they are in when it differs from the page. */
export interface Words { text: string; lang?: Lang }

for (const [key, pair] of Object.entries(STRINGS)) {
  const [en, km] = pair;
  const names = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  if (!en || !km) throw new Error(`strings.ts: "${key}" needs both languages`);
  if (names(en) !== names(km)) throw new Error(`strings.ts: "${key}" has different {names} in the two languages`);
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
/** Browsers split the Khmer word for "artificial" at the end of a line; a word joiner keeps it whole. */
export const whole = (s: string) => s.replaceAll('សិប្បនិម្មិត', 'សិប្ប\u2060និម្មិត');
const inKhmer = (s: string) => (s.match(/[\u1780-\u17ff]/g)?.length ?? 0) > s.length / 3;

function make(lang: Lang) {
  const at = lang === 'km' ? 1 : 0;
  const locale = lang === 'km' ? 'km-KH-u-nu-latn' : 'en-GB';
  const regions = new Intl.DisplayNames([lang], { type: 'region' });
  const numbers = new Intl.NumberFormat('en');
  const collator = new Intl.Collator(lang);

  /** One text of the interface. */
  const t = (key: string, vars: Vars = {}) => {
    const pair = STRINGS[key];
    if (!pair) throw new Error(`strings.ts has no text for "${key}"`);
    return whole(pair[at]).replace(/\{(\w+)\}/g, (_, name) => {
      if (!(name in vars)) throw new Error(`"${key}" needs {${name}}`);
      return String(vars[name]);
    });
  };
  /** A text around one name, so that the name can carry its own language: [before, after]. */
  const around = (key: string, name: string) => {
    const parts = STRINGS[key]?.[at].split(`{${name}}`);
    if (parts?.length !== 2) throw new Error(`"${key}" needs one {${name}}`);
    return parts;
  };
  const count = (key: string, n: number) => t(n === 1 && STRINGS[`${key}.one`] ? `${key}.one` : key, { n });

  /** The lang attribute for a title or a name that comes from outside. */
  const as = (text?: string): Lang | undefined => {
    const own: Lang = text && inKhmer(text) ? 'km' : 'en';
    return own === lang ? undefined : own;
  };
  const words = (text: string): Words => ({ text, lang: as(text) });
  const pick = (table: Record<string, string>, word: string): Words => words(lang === 'km' ? table[word] ?? word : word);

  const country = (code?: string) => { try { return code ? regions.of(code) ?? code : ''; } catch { return code ?? ''; } };
  // Made once: a formatter is slow to build, and the site prints thousands of dates.
  const month = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', timeZone: 'UTC' });
  const full = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const day = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    if (!m) return String(y);
    return (d ? full : month).format(Date.UTC(y, m - 1, d || 1));
  };
  const href = (path: string) => `${BASE}/${lang === 'km' ? 'km/' : ''}${path.replace(/^\//, '')}`;
  const inst = (id?: string): Words | undefined => {
    const i = id ? instById.get(id) : undefined;
    return i && words(lang === 'km' ? i.km ?? i.name : i.name);
  };
  const degree = (d: Degree) => {
    const name = t(STRINGS[`degree.${d.degree}`] ? `degree.${d.degree}` : 'degree.other');
    return d.status === 'ongoing' ? t('degree.now', { degree: name }) : name;
  };
  const span = (from?: number, to?: number, ongoing = false) =>
    from && to ? (from === to ? `${from}` : t('span.both', { a: from, b: to })) : to ? `${to}` : from ? t(ongoing ? 'span.since' : 'span.from', { a: from }) : '';

  return {
    lang, other: (lang === 'km' ? 'en' : 'km') as Lang, t, around, count, as, words, country, day, href, inst, degree, span,
    n: (x: number) => numbers.format(x),
    byText: (a: string, b: string) => collator.compare(a, b),
    area: (k: string) => AREAS[k]?.[at] ?? k,
    areas: Object.keys(AREAS),
    kind: (k: string) => KINDS[k]?.[at] ?? k,
    task: (x: string) => pick(TASKS, x),
    city: (x: string) => pick(CITIES, x),
    role: (x: string): Words => words(lang === 'km' ? ROLES[x.toLowerCase().replace('.', '')] ?? x : x),
    about: (l: Lab): Words => words((lang === 'km' && l.about_km) || (l.about ?? '')),
    place: (p: Person) => ({ org: (p.now.kh && p.now.kh !== 'other-kh' && inst(p.now.kh)) || words(p.now.org ?? ''), country: country(p.now.country) }),
  };
}
export type Tools = ReturnType<typeof make>;
const TOOLS: Record<Lang, Tools> = { en: make('en'), km: make('km') };

const KM = new RegExp(`^${BASE}/km(/|$)`);
export const tools = (url: URL): Tools => TOOLS[KM.test(url.pathname) ? 'km' : 'en'];
/** The same page in another language, from the address of this one. */
export const twin = (url: URL, lang: Lang) => TOOLS[lang].href(url.pathname.slice(BASE.length).replace(/^\/km(?=\/|$)/, '').replace(/^\//, ''));
/** Files that have no language: the feed, the icon. */
export const file = (path: string) => `${BASE}/${path}`;
/** Route parameters: English at the root, Khmer under /km/. A new list each time, because Astro writes its index into it. */
export const routes = () => [{ params: { lang: undefined } }, { params: { lang: 'km' } }];

/** What a search looks through: the same words in both languages, so a search gives the same list on either page. */
export const both = {
  area: (k: string) => (AREAS[k] ?? [k]).join(' '),
  task: (x: string) => `${x} ${TASKS[x] ?? ''}`,
  city: (x: string) => `${x} ${CITIES[x] ?? ''}`,
  country: (c?: string) => `${TOOLS.en.country(c)} ${TOOLS.km.country(c)}`,
  inst: (id: string) => { const i = instById.get(id); return i ? `${i.name} ${i.short} ${i.km ?? ''}` : ''; },
};
/** Folded for searching: no capitals, no accents, no invisible spaces. */
export const seek = (parts: (string | undefined)[]) => parts.filter(Boolean).join(' ').replace(/\u200b/g, '').replace(/\s+/g, ' ').toLowerCase();
