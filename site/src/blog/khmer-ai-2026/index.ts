/** The 2026 article put together: its catalogue, its counts, and its links checked. */
import data from './catalogue.json';
import { LEAD, LINES, SECTIONS, SPEECH, type Pair } from './article';
import { REPO, safe, workById } from '../../lib/data';
import { whole, type Tools } from '../../lib/lang';

export interface Credit { id: string; title: string; authors: string[]; date: string; kind: string; venue: string; url: string; topic: Topic; tier: 'khmer' | 'near' }
export interface Thing { kind: 'dataset' | 'model' | 'code'; name: string; owner: string; by: string; url: string; date: string; topic: Topic; licence?: string; used?: number; likes?: number; gated?: boolean; copy?: boolean; tier?: 'wide' }
export type Topic = 'speech' | 'reading' | 'language' | 'translation' | 'culture';

export const PATH = 'blog/khmer-ai-2026/';
export const FROZEN = data.frozen;
export const TOPICS: Topic[] = ['speech', 'reading', 'language', 'translation', 'culture'];
export const works = data.works as Credit[];
export const things = data.things as Thing[];
/** Papers about Khmer, and datasets, models and code made for Khmer: what the numbers count. */
export const papers = works.filter((w) => w.tier === 'khmer');
export const made = things.filter((t) => !t.copy && !t.tier);

const work = new Map(works.map((w) => [w.id, w]));
// A project on both Hugging Face and GitHub is found at Hugging Face, where its maker gives a name.
const thing = new Map([...things].reverse().map((t) => [`${t.owner}/${t.name}`, t]));
const of = (kind: Thing['kind']) => made.filter((t) => t.kind === kind);
const without = (kind: Thing['kind']) => of(kind).filter((t) => !t.licence).length;
export const counts: Record<string, number> = {
  papers: papers.length, authors: new Set(papers.flatMap((w) => w.authors.map((a) => a.toLowerCase()))).size,
  makers: Math.round(new Set(made.map((t) => t.by.toLowerCase())).size / 10) * 10,   // one person may use two names
  datasets: of('dataset').length, models: of('model').length, code: of('code').length,
  near: works.filter((w) => w.tier === 'near' && w.topic !== 'culture').length,
  reading: papers.filter((w) => w.topic === 'reading').length, copies: things.filter((t) => t.copy).length,
  gated: made.filter((t) => t.gated).length, dnolicence: without('dataset'), mnolicence: without('model'),
};

export const getWork = (id: string) => { const w = work.get(id); if (!w) throw new Error(`The 2026 catalogue has no paper "${id}"`); return w; };
export const getThing = (id: string) => { const t = thing.get(id); if (!t) throw new Error(`The 2026 catalogue has no dataset, model or project "${id}"`); return t; };
/** Authors with their page on this site, taken from the same record of the index and never from a name alone. */
export const authorsOf = (w: Credit) => {
  const known = new Map((workById.get(w.id)?.authors ?? []).map((a) => [a.name, a.person]));
  return w.authors.map((name) => ({ name, person: known.get(name) }));
};
export const hostOf = (t: Thing) => (t.url.includes('huggingface.co') ? 'Hugging Face' : t.url.includes('github.com') ? 'GitHub' : 'Zenodo');

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const target = (ref: string, L: Tools) => {
  if (ref === 'issue') return `${REPO}/issues/new`;
  if (ref.startsWith('w:')) return safe(getWork(ref.slice(2)).url);
  if (ref.startsWith('t:')) return safe(getThing(ref.slice(2)).url);
  if (ref.startsWith('p:')) return L.href(ref.slice(2));
  if (!safe(ref)) throw new Error(`Not an address: ${ref}`);
  return ref;
};
export const plain = (pair: Pair, L: Tools) => whole(pair[L.lang === 'km' ? 1 : 0]).replace(/\{(\w+)\}/g, (_, k) => {
  if (!(k in counts)) throw new Error(`Nothing counts {${k}}`);
  return L.n(counts[k]);
});
/** One paragraph as pieces: a short first sentence, links, and the text between them. */
export function rich(pair: Pair, L: Tools): { text: string; href?: string; strong?: boolean }[] {
  let text = plain(pair, L);
  const out: ReturnType<typeof rich> = [];
  if (/^[^.[]{3,40}\.\s/.test(pair[0])) {
    const end = text.search(L.lang === 'km' ? /។/ : /\./) + 1;
    out.push({ text: text.slice(0, end), strong: true });
    text = text.slice(end);
  }
  let at = 0;
  for (const m of text.matchAll(LINK)) {
    out.push({ text: text.slice(at, m.index) }, { text: m[1], href: target(m[2], L) });
    at = m.index + m[0].length;
  }
  out.push({ text: text.slice(at) });
  return out.filter((p) => p.text);
}

// Both languages say the same thing about the same work, and nobody is left out.
const refs = (s: string, rx: RegExp) => [...s.matchAll(rx)].map((m) => m[m.length - 1]).sort().join(' ');
for (const [en, km] of [LEAD, ...SECTIONS.flatMap((s) => [s.title, ...s.text, ...(s.list ?? [])])])
  for (const rx of [LINK, /\{(\w+)\}/g]) if (refs(en, rx) !== refs(km, rx)) throw new Error(`The two languages differ in links or numbers: ${en.slice(0, 80)}`);
const credited = new Set(SECTIONS.flatMap((s) => s.papers?.split(' ') ?? []));
const missed = works.filter((w) => !credited.has(w.id));
if (missed.length) throw new Error(`Credited nowhere in the 2026 article: ${missed.map((w) => w.title).join('; ')}`);
for (const x of [...SPEECH, ...LINES]) getThing(x.ref);
