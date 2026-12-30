/** The map of people: drawing, moving, zooming, and what lights up. The positions come ready from the build (lib/network.ts). */
type Raw = [number, number, number, number, number, string, string, string, string];
const data = JSON.parse(document.getElementById('map-data')!.textContent!) as {
  nodes: Raw[]; links: [number, number, number, number][]; page: string; text: Record<string, string>;
};
const box = document.getElementById('map')!;
const canvas = box.querySelector('canvas')!;
const pen = canvas.getContext('2d')!;
const form = document.getElementById('map-tools') as HTMLFormElement;
const find = <T extends HTMLElement>(q: string) => box.querySelector<T>(q)!;
const card = find('.who');

const nodes = data.nodes.map(([x, y, r, papers, khmer, id, name, inst, place]) =>
  ({ x, y, r, papers, khmer, id, name, inst: inst.split(' '), place, plain: plain(name), mates: [] as { to: number; papers: number }[] }));
for (const [a, b, papers] of data.links) { nodes[a].mates.push({ to: b, papers }); nodes[b].mates.push({ to: a, papers }); }
for (const n of nodes) n.mates.sort((p, q) => q.papers - p.papers || nodes[q.to].papers - nodes[p.to].papers);
const rank = nodes.map((_, i) => i).sort((a, b) => nodes[b].papers + nodes[b].mates.length / 2 - nodes[a].papers - nodes[a].mates.length / 2);

function plain(s: string) { return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); }
const say = (key: string, n: number) => (n === 1 && data.text[`${key}.one`] || data.text[key]).replace('{n}', n.toLocaleString('en'));

let wide = 0, high = 0, tall = false;            // size of the box; a tall box shows the map turned on its side
let scale = 1, left = 0, top_ = 0, fitted = 1;   // screen = map * scale + offset
let chosen = -1, over = -1, fired = 0, moved = false;
let lit: Set<number> | null = null;              // what the search and the filters leave bright
let px: number[] = [], py: number[] = [];         // positions, turned and stretched to suit the box
const X = (i: number) => px[i] * scale + left;
const Y = (i: number) => py[i] * scale + top_;
/** Dots grow more slowly than the map, so that zooming in makes room between them. */
const size = (i: number) => Math.max(1.8, nodes[i].r * Math.min(scale, 0.75 + scale * 0.2));
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---- colours come from the page, so bright and dark need no second list here
let ink = '', quiet = '', paper = '', lotus = '', grey = '', line = '', type = '';
function colours() {
  const of = (el: Element, what: 'color' | 'backgroundColor' | 'borderTopColor') => getComputedStyle(el)[what];
  ink = of(document.body, 'color'); quiet = of(find('.key'), 'color'); paper = of(find('.zoom'), 'backgroundColor');
  lotus = of(find('.dot.on'), 'backgroundColor'); grey = of(find('.dot:not(.on)'), 'backgroundColor'); line = of(find('.line'), 'borderTopColor');
  type = getComputedStyle(document.body).fontFamily;
  draw();
}

// ---- drawing
let waiting = 0;
const draw = () => { if (wide) waiting ||= requestAnimationFrame((now) => { waiting = 0; paint(now); }); };

/** Lines bend a little, like the fibres between nerve cells. */
function bend(a: number, b: number) {
  const x1 = X(a), y1 = Y(a), x2 = X(b), y2 = Y(b), k = (a + b) % 2 ? 0.13 : -0.13;
  return [x1, y1, (x1 + x2) / 2 - (y2 - y1) * k, (y1 + y2) / 2 + (x2 - x1) * k, x2, y2] as const;
}

function paint(now: number) {
  const dpr = devicePixelRatio || 1;
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  pen.clearRect(0, 0, wide, high);
  const star = over >= 0 ? over : chosen;
  const near = star >= 0 ? new Set([star, ...nodes[star].mates.map((m) => m.to)]) : lit;
  const bright = (i: number) => !near || near.has(i);

  for (const [a, b, papers, khmer] of data.links) {
    const on = star >= 0 ? a === star || b === star : !near || (near.has(a) && near.has(b));
    const [x1, y1, cx, cy, x2, y2] = bend(a, b);
    pen.strokeStyle = khmer ? lotus : star >= 0 && on ? quiet : line;
    pen.globalAlpha = on ? (star >= 0 ? 0.9 : khmer ? 0.42 : 0.75) : 0.09;
    pen.lineWidth = Math.min(3.5, 0.7 + 0.45 * (papers - 1)) * (star >= 0 && on ? 1.5 : 1);
    pen.beginPath(); pen.moveTo(x1, y1); pen.quadraticCurveTo(cx, cy, x2, y2); pen.stroke();
  }

  for (let i = 0; i < nodes.length; i++) {
    const x = X(i), y = Y(i), r = size(i);
    if (x < -60 || y < -60 || x > wide + 60 || y > high + 60) continue;
    pen.fillStyle = nodes[i].khmer ? lotus : grey;
    pen.globalAlpha = bright(i) ? (i === star ? 0.3 : 0.16) : 0.04;     // the soft body around the nucleus
    pen.beginPath(); pen.arc(x, y, r * (i === star ? 2.1 : 1.6), 0, 7); pen.fill();
    pen.globalAlpha = bright(i) ? 1 : 0.16;
    pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill();
    if (i === chosen) { pen.strokeStyle = ink; pen.lineWidth = 2; pen.beginPath(); pen.arc(x, y, r + 4, 0, 7); pen.stroke(); }
  }

  // One signal runs from the chosen person to everyone they wrote with.
  const gone = (now - fired) / 700;
  if (star >= 0 && gone < 1 && !calm.matches) {
    pen.fillStyle = ink; pen.globalAlpha = 1 - gone * 0.6;
    const t = 1 - (1 - gone) ** 2;
    for (const { to } of nodes[star].mates) {
      const c = star < to ? bend(star, to) : bend(to, star), u = star < to ? t : 1 - t;
      const x = (1 - u) ** 2 * c[0] + 2 * u * (1 - u) * c[2] + u * u * c[4], y = (1 - u) ** 2 * c[1] + 2 * u * (1 - u) * c[3] + u * u * c[5];
      pen.beginPath(); pen.arc(x, y, 2.6, 0, 7); pen.fill();
    }
    draw();
  }

  // Names, the most connected people first, only where there is room.
  const taken: [number, number, number, number][] = [card, find('.zoom'), find('.key')].filter((el) => el.offsetWidth)
    .map((el) => [el.offsetLeft - 4, el.offsetTop - 2, el.offsetLeft + el.offsetWidth + 4, el.offsetTop + el.offsetHeight + 2]);     // never under the card or the buttons
  const order = star >= 0 ? [star, ...nodes[star].mates.map((m) => m.to)] : near ? rank.filter((i) => near.has(i)) : rank;
  const most = star >= 0 || near ? 60 : Math.round((wide * high) / 26000 * Math.max(1, (scale / fitted) ** 1.6));
  pen.textBaseline = 'middle'; pen.lineJoin = 'round';
  let shown = 0;
  if (star >= 0) for (const i of order) { const x = X(i), y = Y(i), r = size(i); taken.push([x - r, y - r, x + r, y + r]); }     // a name never covers a lit dot
  for (const i of order) {
    if (shown >= most) break;
    const x = X(i), y = Y(i), r = size(i);
    if (x < 0 || y < 0 || x > wide || y > high) continue;
    pen.font = `${i === star ? 650 : 500} ${i === star ? 14 : 12.5}px ${type}`;
    const w = pen.measureText(nodes[i].name).width, h = 17;
    const spot = ([[x + r + 5, y - h / 2], [x - r - 5 - w, y - h / 2], [x - w / 2, y + r + 3], [x - w / 2, y - r - 3 - h]] as const)
      .find(([l, t]) => l > 4 && t > 4 && l + w < wide - 4 && t + h < high - 4 && !taken.some(([a, b, c, d]) => l < c && l + w > a && t < d && t + h > b));
    if (!spot) continue;
    taken.push([spot[0] - 3, spot[1], spot[0] + w + 3, spot[1] + h]);
    pen.globalAlpha = 0.88; pen.strokeStyle = paper; pen.lineWidth = 4; pen.strokeText(nodes[i].name, spot[0], spot[1] + h / 2);
    pen.globalAlpha = 1; pen.fillStyle = ink; pen.fillText(nodes[i].name, spot[0], spot[1] + h / 2);
    shown++;
  }
  pen.globalAlpha = 1;
}

// ---- the window on the map
function edges(ids?: Iterable<number>) {
  const list = ids ? [...ids] : nodes.map((_, i) => i);
  const xs = list.map((i) => px[i]), ys = list.map((i) => py[i]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
/** The free part of the box: the key stands at the bottom, the card at the right, or at the bottom of a phone. */
function inside() {
  const open = !card.hidden, below = open && card.offsetWidth > wide * 0.9, pad = Math.min(wide, high) < 460 ? 20 : 34;
  return { pad, room: high - (below ? card.offsetHeight : find('.key').offsetHeight) - 6, span: wide - (open && !below ? card.offsetWidth : 0) };
}
/** Only who is joined to whom has a meaning, not the distance, so the map may be turned and stretched to use the box. */
function shape() {
  tall = high > wide * 1.1;
  px = nodes.map((n) => (tall ? n.y : n.x)); py = nodes.map((n) => (tall ? n.x : n.y));
  const [a, b, c, d] = edges(), { pad, room, span } = inside(), more = ((span - 2 * pad) / (room - 2 * pad)) / ((c - a) / (d - b));
  if (more > 1) px = px.map((x) => x * Math.min(more, 1.7)); else py = py.map((y) => y * Math.min(1 / more, 1.7));
}
function show(ids?: Iterable<number>, closest = Infinity) {
  const [a, b, c, d] = edges(ids), { pad, room, span } = inside();
  scale = Math.min((span - 2 * pad) / Math.max(1, c - a), (room - 2 * pad) / Math.max(1, d - b), closest);
  if (!ids) fitted = scale;
  left = span / 2 - ((a + c) / 2) * scale; top_ = room / 2 - ((b + d) / 2) * scale;
  draw();
}
function zoom(by: number, x = wide / 2, y = high / 2) {
  const to = Math.min(fitted * 14, Math.max(fitted * 0.8, scale * by)), k = to / scale;
  left = x - (x - left) * k; top_ = y - (y - top_) * k; scale = to; moved = true;
  hold(); draw();
}
/** Some of the map always stays in sight. */
function hold() {
  const [a, b, c, d] = edges();
  left = Math.min(wide * 0.7 - a * scale, Math.max(wide * 0.3 - c * scale, left));
  top_ = Math.min(high * 0.7 - b * scale, Math.max(high * 0.3 - d * scale, top_));
}
let begun = false;
new ResizeObserver(() => {
  const dpr = devicePixelRatio || 1;
  wide = box.clientWidth; high = box.clientHeight;
  if (!wide || !high) return;
  canvas.width = Math.round(wide * dpr); canvas.height = Math.round(high * dpr);
  shape(); show(); moved = false;
  if (!begun) { begun = true; const asked = new URLSearchParams(location.search).get('who'); chosen = nodes.findIndex((n) => n.id === asked); if (chosen >= 0) choose(chosen); }
  if (chosen >= 0) centre(chosen);
}).observe(box);

// ---- choosing a person
const who = { link: find<HTMLAnchorElement>('.who h2 a'), place: find('.place'), sum: find('.sum'), with: find('.with'), mates: find('.mates') };
function fire(i: number) { if (i >= 0) fired = performance.now(); draw(); }
function choose(i: number, go = false) {
  chosen = i; over = -1;
  card.hidden = i < 0;
  const url = new URL(location.href);
  if (i < 0) url.searchParams.delete('who'); else url.searchParams.set('who', nodes[i].id);
  history.replaceState(null, '', url);
  if (i >= 0) {
    const n = nodes[i];
    who.link.textContent = n.name; who.link.href = `${data.page}${n.id}/`;
    who.place.textContent = n.place;
    who.sum.textContent = say('papers', n.papers) + (n.khmer ? `, ${say('khmer', n.khmer)}` : '');
    who.with.textContent = say('with', n.mates.length);
    who.mates.replaceChildren(...n.mates.slice(0, 8).map(({ to }) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.textContent = nodes[to].name; b.lang = 'en';
      b.addEventListener('click', () => { choose(to, true); who.link.focus(); });
      li.append(b); return li;
    }));
    if (n.mates.length > 8) { const li = document.createElement('li'); li.textContent = say('more', n.mates.length - 8); who.mates.append(li); }
    card.scrollTop = 0;
    if (go || hidden(i)) centre(i);
  }
  fire(i);
}
/** Is this dot under the card, the buttons or the edge? */
function hidden(i: number) {
  const x = X(i), y = Y(i), near = size(i) + 6;
  return x < near || y < near || x > wide - near || y > high - near || [card, find('.zoom')].some((el) => el.offsetWidth &&
    x > el.offsetLeft - near && x < el.offsetLeft + el.offsetWidth + near && y > el.offsetTop - near && y < el.offsetTop + el.offsetHeight + near);
}
/** Bring a person and their co-authors into view, beside the card. */
function centre(i: number) {
  moved = true;
  show([i, ...nodes[i].mates.map((m) => m.to)], Math.max(fitted * 3, 1.5));
}
find('.shut').addEventListener('click', () => { choose(-1); form.q.focus(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && chosen >= 0 && !document.querySelector(':popover-open')) choose(-1); });
for (const b of box.querySelectorAll<HTMLElement>('[data-zoom]')) b.addEventListener('click', () => {
  if (b.dataset.zoom === 'fit') { moved = false; show(); } else zoom(b.dataset.zoom === 'in' ? 1.5 : 1 / 1.5);
});

// ---- mouse, pen and fingers
const down = new Map<number, { x: number; y: number }>();
let far = 0, spread = 0;
const spot = (e: PointerEvent | WheelEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
function hit(x: number, y: number, reach: number) {
  let best = -1, least = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const d = Math.hypot(X(i) - x, Y(i) - y) - size(i);
    if (d < reach && d < least) { least = d; best = i; }
  }
  return best;
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  canvas.setPointerCapture(e.pointerId); down.set(e.pointerId, spot(e)); far = down.size > 1 ? 99 : 0;
  if (down.size === 2) { const [p, q] = [...down.values()]; spread = Math.hypot(p.x - q.x, p.y - q.y); }
});
canvas.addEventListener('pointermove', (e) => {
  const at = spot(e), was = down.get(e.pointerId);
  if (!was) {
    if (e.pointerType === 'touch') return;
    const i = hit(at.x, at.y, 6);
    canvas.classList.toggle('over', i >= 0);
    if (i !== over) { over = i; fire(i); }
    return;
  }
  const n = down.size;
  far += Math.hypot(at.x - was.x, at.y - was.y);
  down.set(e.pointerId, at);
  if (far < 6) return;
  over = -1; moved = true; canvas.classList.add('held');
  left += (at.x - was.x) / n; top_ += (at.y - was.y) / n;
  if (n === 2) { const [p, q] = [...down.values()], now = Math.hypot(p.x - q.x, p.y - q.y); if (spread) zoom(now / spread, (p.x + q.x) / 2, (p.y + q.y) / 2); spread = now; }
  hold(); draw();
});
const lift = (e: PointerEvent) => {
  const was = down.get(e.pointerId);
  if (!down.delete(e.pointerId)) return;
  canvas.classList.remove('held');
  if (e.type === 'pointerup' && was && far < 6 && !down.size) choose(hit(was.x, was.y, e.pointerType === 'mouse' ? 6 : 18));
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('pointerleave', () => { if (over >= 0) { over = -1; draw(); } });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const p = spot(e); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0016)), p.x, p.y); }, { passive: false });

// ---- search and filters
function sift() {
  const q = plain(form.q.value.trim()), khmer = form.khmer.checked, inst = form.inst.value;
  const list = nodes.flatMap((n, i) => ((!q || n.plain.includes(q)) && (!khmer || n.khmer) && (!inst || n.inst.includes(inst)) ? [i] : []));
  lit = q || khmer || inst ? new Set(list) : null;
  find('.found').textContent = say('found', list.length);
  return list;
}
form.addEventListener('input', () => {
  if (chosen >= 0) choose(-1);
  const list = sift();
  moved = !!lit && list.length > 0;
  if (moved) show(list, fitted * 3); else show();       // go to who is left, or back to everyone
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const list = sift(), q = plain(form.q.value.trim());
  if (!q || !list.length) return;
  choose(rank.filter((i) => lit!.has(i)).sort((a, b) => +nodes[b].plain.startsWith(q) - +nodes[a].plain.startsWith(q))[0], true);
});

// ---- start
new MutationObserver(colours).observe(document.querySelector('meta[name="color-scheme"]')!, { attributes: true });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', colours);
colours();
document.fonts.ready.then(draw);
sift();
