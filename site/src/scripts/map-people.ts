/** The map of people. */
import { el, fits, plain, startMap, type Physics } from './map';
type Raw = [x: number, y: number, z: number, r: number, papers: number, khmer: number, id: string, name: string, inst: string, place: string];
const data = JSON.parse(document.getElementById('map-data')!.textContent!) as {
  nodes: Raw[]; links: [number, number, number, number][]; physics: Physics & { long: number }; page: string; text: Record<string, string>;
};
const say = (key: string, n: number) => ((n === 1 && data.text[`${key}.one`]) || data.text[key]).replace('{n}', n.toLocaleString('en'));
const many = data.nodes.map(() => new Map<number, number>());        // co-author -> papers together
for (const [a, b, papers] of data.links) { many[a].set(b, papers); many[b].set(a, papers); }
const of = (i: number) => { const [, , , , papers, khmer, , , inst, place] = data.nodes[i]; return { papers, khmer, inst: inst.split(' '), place }; };
const dots = data.nodes.map(([x, y, z, r, papers, khmer, id, name], i) => ({
  x, y, z, r, id, name, colour: khmer ? 'lotus' as const : 'grey' as const, plain: plain(name), rank: papers + many[i].size / 2,
  mates: [...many[i].keys()].sort((p, q) => many[i].get(q)! - many[i].get(p)! || data.nodes[q][4] - data.nodes[p][4]),
}));

const { choose } = startMap({
  dots, physics: data.physics, key: 'who',
  fibres: data.links.map(([a, b, papers, khmer]) => ({
    a, b, long: data.physics.long,
    width: Math.min(2.6, 0.75 + 0.35 * (papers - 1)),
    colour: khmer ? 'lotus' : 'line',
    alpha: khmer ? 0.34 : 0.48,
  })),
  card(i, head, body) {
    const { papers, khmer, place } = of(i), { id, mates } = dots[i], list = el('ul', '', { className: 'mates' });
    head.href = `${data.page}${id}/`;
    for (const to of mates.slice(0, 8)) {
      const b = el('button', dots[to].name, { type: 'button', onclick: () => { choose(to, true); head.focus(); } });
      const li = el('li'); li.append(b); list.append(li);
    }
    if (mates.length > 8) list.append(el('li', say('more', mates.length - 8)));
    body.append(el('p', place), el('p', say('papers', papers) + (khmer ? `, ${say('khmer', khmer)}` : '')), el('p', say('with', mates.length), { className: 'with' }), list);
  },
  sift(form) {
    const q = plain(form.q.value.trim()), khmer = form.khmer.checked, inst = form.inst.value;
    const list = dots.flatMap((d, i) => ((!q || fits(d.plain, q)) && (!khmer || of(i).khmer) && (!inst || of(i).inst.includes(inst)) ? [i] : []));
    return { lit: q || khmer || inst ? new Set(list) : null, found: say('found', list.length), count: list.length };
  },
});
