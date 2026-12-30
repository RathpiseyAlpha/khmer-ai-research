/**
 * The map of topics: fields and topics in front, papers behind them, and datasets, models and code at the back.
 * A paper hangs on its topics, or on its fields when it has no topic. Datasets, models and code without a topic are left out.
 */
import { resources, works, type Resource, type Work } from './data';
import { layout, type Line } from './layout';
import { AREAS } from './strings';

export interface Hub { kind: 'area' | 'topic'; key: string; works: Work[]; things: Resource[]; people: { id: string; name: string; n: number }[] }
export type Knot = { id: string; r: number; z: number; push?: number } & ({ hub: Hub } | { work: Work } | { thing: Resource });

const LAYER = { area: 120, topic: 85, work: 0, thing: -100 };
const slug = (s: string) => s.replaceAll(' ', '_');

function hub(kind: Hub['kind'], key: string): Hub {
  const mine = works.filter((w) => (kind === 'area' ? w.areas : w.tasks ?? []).includes(key));
  const count = new Map<string, { id: string; name: string; n: number }>();
  for (const w of mine) for (const a of w.authors) if (a.person) {
    const one = count.get(a.person) ?? { id: a.person, name: a.name, n: 0 };
    one.n += 1;
    count.set(a.person, one);
  }
  const ranked = [...count.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)), often = ranked.filter((x) => x.n > 1);
  const people = (often.length ? often : ranked).slice(0, 5);
  return { kind, key, works: mine, things: kind === 'topic' ? resources.filter((r) => r.tasks.includes(key)) : [], people };
}

const topics = [...new Set(works.flatMap((w) => w.tasks ?? []))].sort().map((x) => hub('topic', x));
const areas = Object.keys(AREAS).map((x) => hub('area', x)).filter((h) => h.works.length);
const big = (h: Hub) => +(7 + 1.05 * Math.sqrt(h.works.length)).toFixed(1);
export const knots: Knot[] = [
  ...areas.map((h) => ({ id: `field-${h.key}`, hub: h, r: big(h), z: LAYER.area, push: 420 })),
  ...topics.map((h) => ({ id: `topic-${slug(h.key)}`, hub: h, r: big(h), z: LAYER.topic, push: 330 })),
  ...works.map((w) => ({ id: w.id, work: w, r: 3.6, z: LAYER.work })),
  ...resources.filter((r) => r.tasks.length).map((r) => ({ id: r.id, thing: r, r: 3.4, z: LAYER.thing })),
];
const at = new Map(knots.map((k, i) => [k.id, i]));
const topicAt = (x: string) => at.get(`topic-${slug(x)}`)!;

export const lines: (Line & { khmer: boolean; strong: boolean })[] = [];
knots.forEach((k, i) => {
  if ('work' in k) {
    if (k.work.tasks?.length) for (const x of k.work.tasks) lines.push({ a: topicAt(x), b: i, long: 30, khmer: true, strong: false });
    else for (const x of k.work.areas) lines.push({ a: at.get(`field-${x}`)!, b: i, long: 34, khmer: !!k.work.khmer, strong: false });
  } else if ('thing' in k) for (const x of k.thing.tasks) lines.push({ a: topicAt(x), b: i, long: 44, khmer: true, strong: false });
  else if (k.hub.kind === 'topic') for (const area of areas) {
    // A topic belongs to a field when at least a third of its papers do.
    const part = k.hub.works.filter((w) => w.areas.includes(area.key)).length / k.hub.works.length;
    if (part >= 1 / 3) lines.push({ a: at.get(`field-${area.key}`)!, b: i, long: 105, pull: 0.12, khmer: false, strong: true });
  }
});
export const physics = { push: 13, wide: 0.028, tall: 0.068 };
const spots = layout(knots.map((k) => ({ r: k.r, push: k.push })), lines, { ...physics, calm: 460 });
export const places = knots.map((_, i) => ({ x: spots[i][0], y: spots[i][1] }));
