/**
 * Who wrote papers with whom, laid out once at build time so that every visitor gets the same picture.
 * A dot is a researcher of this index, a line joins two who share a paper. People without a co-author here are left out.
 */
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { people, works, type Person } from './data';

interface Dot extends SimulationNodeDatum { person: Person; r: number }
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
const dots: Dot[] = people.filter((p) => joined.has(p.id)).map((person) => ({ person, r: 3 + 2.1 * Math.sqrt(person.works.length) }));
const at = new Map(dots.map((d, i) => [d.person.id, i]));
export const links: Link[] = [...shared.values()].map((l) => ({ ...l, a: at.get(l.a)!, b: at.get(l.b)! }));

// d3-force has its own fixed random numbers, so the same data always gives the same map.
forceSimulation(dots)
  .force('link', forceLink(links.map((l) => ({ source: l.a, target: l.b }))).distance(30))
  .force('apart', forceManyBody().strength(-46).distanceMax(320))
  .force('room', forceCollide<Dot>((d) => d.r + 3))
  .force('x', forceX(0).strength(0.02))
  .force('y', forceY(0).strength(0.105))      // wider than tall, like a screen
  .stop()
  .tick(420);

export const nodes = dots.map(({ person, r, x, y }) => ({ person, r: +r.toFixed(1), x: Math.round(x!), y: Math.round(y!) }));
export const onMap = (id: string) => joined.has(id);
