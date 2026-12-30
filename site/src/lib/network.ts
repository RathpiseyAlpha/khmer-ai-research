/**
 * The map of people: who wrote papers with whom.
 * A dot is a researcher of this index, a line joins two who share a paper. People without a co-author here are left out.
 */
import { people, workById, works, type Person } from './data';
import { layout } from './layout';

export interface Link { a: number; b: number; papers: number; khmer: boolean }

const shared = new Map<string, { a: string; b: string; papers: number; khmer: boolean }>();
for (const w of works) {
  if (w.kind === 'thesis') continue;      // a thesis has one author; anyone else named on it may be a supervisor
  const ids = [...new Set(w.authors.flatMap((a) => a.person ?? []))].sort();
  ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
    const link = shared.get(`${a} ${b}`) ?? { a, b, papers: 0, khmer: false };
    link.papers += 1;
    link.khmer ||= !!w.khmer;
    shared.set(`${a} ${b}`, link);
  }));
}
const joined = new Set([...shared.values()].flatMap((l) => [l.a, l.b]));
const shown = people.filter((p) => joined.has(p.id));
const at = new Map(shown.map((p, i) => [p.id, i]));
export const links: Link[] = [...shared.values()].map((l) => ({ ...l, a: at.get(l.a)!, b: at.get(l.b)! }));

/** Depth is time: the person with the newest paper stands in front, everyone else in order behind. */
const newest = (p: Person) => p.works.map((id) => workById.get(id)!.date).sort().at(-1)!;
const order = [...new Set(shown.map(newest))].sort();
const DEEP = 95;
const size = (p: Person) => +(3 + 2.1 * Math.sqrt(p.works.length)).toFixed(1);
export const physics = { push: 48, wide: 0.048, tall: 0.072, long: 30 };
const spots = layout(shown.map((p) => ({ r: size(p) })), links.map((l) => ({ a: l.a, b: l.b, long: physics.long })), physics);
export const nodes = shown.map((person, i) => ({
  person, r: size(person), x: spots[i][0], y: spots[i][1], z: Math.round((order.indexOf(newest(person)) / (order.length - 1)) * 2 * DEEP - DEEP),
}));
export const onMap = (id: string) => joined.has(id);
