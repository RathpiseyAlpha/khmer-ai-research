/** The 2026 article put together: its catalogue, its counts, and its links checked. */
import data from './catalogue.json';
import { LEAD, LINES, SECTIONS, SPEECH } from './article';
import { workById } from '../../lib/data';
import { alike, reader } from '../text';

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

export const { plain, rich } = reader({
  counts, bold: true,
  own: (ref) => (ref.startsWith('w:') ? getWork(ref.slice(2)).url : ref.startsWith('t:') ? getThing(ref.slice(2)).url : undefined),
});

// Both languages say the same thing about the same work, and nobody is left out.
alike([LEAD, ...SECTIONS.flatMap((s) => [s.title, ...s.text, ...(s.list ?? [])])]);
const credited = new Set(SECTIONS.flatMap((s) => s.papers?.split(' ') ?? []));
const missed = works.filter((w) => !credited.has(w.id));
if (missed.length) throw new Error(`Credited nowhere in the 2026 article: ${missed.map((w) => w.title).join('; ')}`);
for (const x of [...SPEECH, ...LINES]) getThing(x.ref);
