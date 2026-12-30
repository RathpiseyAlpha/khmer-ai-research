import worksJson from '../../../data/works.json';
import peopleJson from '../../../data/people.json';
import institutionsJson from '../../../data/institutions.json';
import resourcesJson from '../../../data/resources.json';
import labsJson from '../../../data/labs.json';
import metaJson from '../../../data/meta.json';

export interface Author { name: string; person?: string; kh?: string[]; abroad?: string[] }
export interface Work {
  id: string; title: string; title_original?: string; year: number; date: string; kind: string; venue?: string; areas: string[];
  tasks?: string[]; khmer?: boolean; basis: string; authors: Author[]; url: string; doi?: string; arxiv?: string; pdf?: string;
  cited?: number; level?: 'phd' | 'master'; status?: string; school?: { name: string; country?: string }; sources: string[]; seen: string;
}
export interface Degree { degree: string; org: string; country?: string; start?: number; end?: number; status: string; thesis?: string; unit?: string }
export interface Evidence { type: string; org?: string; kh?: string; start?: number; end?: number; url?: string }
export interface Person {
  id: string; name: string; orcid?: string; evidence: Evidence[]; degrees: Degree[]; group: 'cambodia' | 'abroad' | 'international';
  now: { org?: string; kh?: string; country?: string; role?: string; since?: number; basis?: string };
  kh: string[]; pages: { label: string; url: string }[]; works: string[]; khmer_works: number; areas: string[]; years: [number, number];
}
export interface Institution { id: string; name: string; short: string; km?: string; kind: string; city: string; url?: string; works: number; khmer_works: number; people: number; alumni: number }
export interface Resource { id: string; kind: string; name: string; owner: string; host: string; url: string; about?: string; tasks: string[]; downloads?: number; stars?: number; licence?: string; updated: string }
export interface Lab { id: string; kind: string; inst: string; name: string; about?: string; url: string; checked: string }

export const works = worksJson as unknown as Work[];
export const people = peopleJson as unknown as Person[];
export const institutions = institutionsJson as unknown as Institution[];
export const resources = resourcesJson as unknown as Resource[];
export const labs = labsJson as unknown as Lab[];
export const meta = metaJson as unknown as {
  built: string; started: string; counts: Record<string, number>;
  sources: Record<string, { ok: boolean; count?: number; updated?: string; checked: string; problem?: string }>;
};

export const workById = new Map(works.map((w) => [w.id, w]));
export const instById = new Map(institutions.map((i) => [i.id, i]));

export const AREAS: Record<string, string> = {
  nlp: 'Language (NLP)', speech: 'Speech', vision: 'Computer vision', ml: 'Machine learning', ai: 'AI, general',
};
export const KINDS: Record<string, string> = {
  article: 'Article', conference: 'Conference paper', chapter: 'Book chapter', preprint: 'Preprint', thesis: 'Thesis', book: 'Book',
};
export const REPO = 'https://github.com/RathpiseyAlpha/khmer-ai-research';

const regions = new Intl.DisplayNames(['en'], { type: 'region' });
export const country = (code?: string) => { try { return code ? regions.of(code) ?? code : ''; } catch { return code ?? ''; } };

/** A link inside the site, whatever folder it is served from. */
export const href = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;

/** Only web addresses become links: titles and addresses come from outside. */
export const safe = (url?: string) => (url && /^https?:\/\//i.test(url) ? url : undefined);

export const day = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  if (!m) return String(y);
  return new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: 'short', ...(d ? { day: 'numeric' } : {}), timeZone: 'UTC' }).format(Date.UTC(y, m - 1, d || 1));
};

export const placeOf = (p: Person) => {
  const org = p.now.kh && p.now.kh !== 'other-kh' ? instById.get(p.now.kh)?.name ?? p.now.org : p.now.org;
  return { org: org ?? '', country: country(p.now.country) };
};

const DEGREE: Record<string, string> = { phd: 'PhD', master: "Master's", bachelor: "Bachelor's" };
export const degreeName = (d: Degree) => DEGREE[d.degree] ?? 'Degree';
export const span = (from?: number, to?: number, ongoing = false) =>
  from && to ? (from === to ? `${from}` : `${from} to ${to}`) : to ? `${to}` : from ? (ongoing ? `since ${from}` : `from ${from}`) : '';

/** Filter words for the People page: phd-abroad, phd-now, master-abroad ... */
export const studyTags = (p: Person) => {
  const tags = new Set<string>();
  for (const d of p.degrees) {
    if (d.degree !== 'phd' && d.degree !== 'master') continue;
    if (d.country && d.country !== 'KH') tags.add(`${d.degree}-abroad`);
    if (d.country === 'KH') tags.add(`${d.degree}-cambodia`);
    if (d.status === 'ongoing') tags.add(`${d.degree}-now`);
  }
  return [...tags].join(' ');
};
export const isNew = (seen: string) => seen > meta.started && Date.parse(meta.built) - Date.parse(seen) < 31 * 864e5;
