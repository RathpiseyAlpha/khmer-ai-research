/** The map of topics. */
import { el, plain, startMap, type Dot, type Physics } from './map';
interface HubCard { k: 'area' | 'topic'; label: string; papers: number; khmer: number; things: number; people: [string, string, number][]; all: string; data: string }
interface WorkCard { y: number; kh: 0 | 1; v: string; by: [string, string?][]; more: number; u: string; in: number[]; at: string }
interface ThingCard { t: string; o: string; u: string }
type Raw = [x: number, y: number, z: number, r: number, id: string, name: string, card: HubCard | WorkCard | ThingCard];
const data = JSON.parse(document.getElementById('map-data')!.textContent!) as {
  nodes: Raw[]; links: [number, number, number, number][]; physics: Physics; people: string; text: Record<string, string>;
};
const say = (key: string, n: number, m = 0) => ((n === 1 && data.text[`${key}.one`]) || data.text[key]).replace('{n}', n.toLocaleString('en')).replace('{m}', m.toLocaleString('en'));
const hub = (i: number) => { const c = data.nodes[i][6]; return 'k' in c ? c : null; };
const work = (i: number) => { const c = data.nodes[i][6]; return 'by' in c ? c : null; };
const thing = (i: number) => { const c = data.nodes[i][6]; return 't' in c ? c : null; };

const mates: number[][] = data.nodes.map(() => []);
for (const [a, b] of data.links) { mates[a].push(b); mates[b].push(a); }
const weight = (i: number) => (hub(i) ? 1e6 + hub(i)!.papers : work(i) ? work(i)!.y : 0);
for (const list of mates) list.sort((a, b) => weight(b) - weight(a));
/** Every paper of a field, also those that hang on one of its topics. */
const inField = new Map<number, number[]>();
data.nodes.forEach((_, i) => work(i)?.in.forEach((f) => inField.set(f, [...(inField.get(f) ?? []), i])));

const dots: Dot[] = data.nodes.map(([x, y, z, r, id, name], i) => {
  const h = hub(i), w = work(i);
  return {
    x, y, z, r, id, name, box: !!thing(i),
    push: h?.k === 'area' ? 420 : h?.k === 'topic' ? 330 : undefined,
    colour: h?.k === 'area' ? 'ink' : w && !w.kh ? 'grey' : 'lotus',
    plain: plain(`${name} ${w ? w.by.map(([who]) => who).join(' ') : thing(i)?.o ?? ''}`), rank: weight(i), mates: mates[i],
  };
});
const around = (i: number) => [i, ...mates[i], ...(inField.get(i) ?? [])];
/** Papers of a topic or a field, the newest first. */
const papers = (i: number) => [...new Set(around(i))].filter((k) => work(k)).sort((a, b) => work(b)!.y - work(a)!.y);

const { choose } = startMap({
  dots, physics: data.physics, key: 'at', around, shy: (i) => !hub(i),
  fibres: data.links.map(([a, b, khmer, strong]) => ({
    a, b,
    long: strong ? 105 : thing(b) ? 44 : hub(a)?.k === 'area' ? 34 : 30,
    pull: strong ? 0.12 : undefined,
    width: strong ? 1.6 : 0.75,
    colour: strong ? 'grey' : khmer ? 'lotus' : 'line',
    alpha: strong ? 0.44 : khmer ? 0.28 : 0.45,
  })),
  named: (i) => (hub(i) ? [...mates[i].filter((k) => hub(k)), ...papers(i).slice(0, 7), ...mates[i].filter((k) => thing(k)).slice(0, 5)] : mates[i]),
  card(i, head, body) {
    const h = hub(i), w = work(i), s = thing(i);
    const jump = (to: number, text = dots[to].name) => { const li = el('li'); li.append(el('button', text, { type: 'button', onclick: () => { choose(to, true); head.focus(); } })); return li; };
    const list = (title: string, items: HTMLElement[], className = 'mates') => { if (items.length) { const ul = el('ul', '', { className }); ul.append(...items); body.append(el('p', title, { className: 'with' }), ul); } };
    const link = (href: string, text: string) => { const p = el('p', '', { className: 'more' }); p.append(el('a', text, { href })); return p; };
    if (h) {
      head.href = h.all;
      body.append(el('p', `${h.label}. ${say('papers', h.papers)}${h.khmer ? `, ${say('khmer', h.khmer)}` : ''}`));
      list(data.text.people, h.people.map(([id, name, n]) => { const li = el('li', '', { className: 'num' }); li.append(el('a', name, { href: `${data.people}${id}/` }), ` ${n}`); return li; }));
      list(data.text.new, papers(i).slice(0, 3).map((k) => jump(k)), 'mates long');
      body.append(link(h.all, say('all', h.papers)));
      if (h.things) body.append(link(h.data, say('data', h.things)));
    } else if (w) {
      head.href = w.u;
      body.append(el('p', [w.v, w.y].filter(Boolean).join(', ')));
      const by = el('p', '', { className: 'by' });
      w.by.forEach(([name, id], k) => { if (k) by.append(', '); by.append(id ? el('a', name, { href: `${data.people}${id}/` }) : el('span', name)); });
      if (w.more) by.append(` ${say('more', w.more)}`);
      body.append(by);
      list(data.text.on, mates[i].map((k) => jump(k)));
    } else if (s) {
      head.href = s.u;
      body.append(el('p', `${s.t}. ${s.o}`));
      list(data.text.on, mates[i].map((k) => jump(k)));
    }
  },
  sift(form) {
    const q = plain(form.q.value.trim()), khmer = form.khmer.checked, inst = form.inst.value, on = q || khmer || inst;
    const leaves = dots.flatMap((d, i) => {
      if (hub(i)) return [];
      const w = work(i);
      return (!q || d.plain.includes(q)) && (!khmer || !w || w.kh) && (!inst || w?.at.split(' ').includes(inst)) ? [i] : [];
    });
    const lit = new Set(leaves);
    // A topic stays bright when its own name fits, with all it holds, or when something on it does.
    if (q && !inst) dots.forEach((d, i) => { if (hub(i) && d.plain.includes(q)) for (const k of around(i)) if (!khmer || !work(k) || work(k)!.kh) lit.add(k); });
    dots.forEach((_, i) => { if (hub(i) && mates[i].some((k) => !hub(k) && lit.has(k))) lit.add(i); });
    const n = [...lit].filter((i) => work(i)).length, m = [...lit].filter((i) => thing(i)).length;
    return { lit: on ? lit : null, found: say('found', n, m), count: n + m };
  },
});
