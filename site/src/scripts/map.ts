/**
 * The engine of the maps: moving, turning, zooming, choosing, names, and what lights up. The places come ready from the
 * build. The page scripts (map-people.ts, map-topics.ts) say what the dots are and what stands on the card.
 * The first picture is drawn on a plain canvas; three.js (map-depth.ts) then takes over the dots and lines. Without WebGL
 * the plain canvas goes on drawing them, in depth too.
 */
import type { Depth, View } from './map-depth';

export interface Dot { x: number; y: number; z: number; r: number; colour: 'lotus' | 'grey' | 'ink'; box?: boolean; id: string; name: string; plain: string; rank: number; mates: number[] }
export interface Fibre { a: number; b: number; width: number; colour: 'lotus' | 'line' | 'grey'; alpha: number }
export interface Setup {
  dots: Dot[]; fibres: Fibre[];
  /** The name in the address, as in ?who=dona-valy */
  key: string;
  /** Writes the card of one dot. */
  card: (i: number, head: HTMLAnchorElement, body: HTMLElement) => void;
  /** Who lights up with a dot, itself included. Usually its mates. */
  around?: (i: number) => Iterable<number>;
  /** Which names to write beside a chosen dot, the most important first. */
  named?: (i: number) => number[];
  /** Dots whose names wait until the map is brought closer. */
  shy?: (i: number) => boolean;
  /** Reads the search and the filters: who stays bright (null is everyone), and the words for the key. */
  sift: (form: HTMLFormElement) => { lit: Set<number> | null; found: string; count: number };
}

export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}(?<![\u1780-\u17ff])/gu, '').toLowerCase();
export const isKhmer = (s: string) => /[\u1780-\u17ff]/.test(s);
/** A small element, for the cards. Text goes in as text, never as HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', set: Partial<HTMLElementTagNameMap[K]> = {}) {
  const e = document.createElement(tag);
  e.textContent = text;
  if (text && isKhmer(text) !== (document.documentElement.lang === 'km')) e.lang = isKhmer(text) ? 'km' : 'en';
  return Object.assign(e, set);
}
const letters = new Intl.Segmenter();
const clip = (s: string, n: number) => { const all = s.length > n ? [...letters.segment(s)].map((x) => x.segment) : []; return all.length > n ? `${all.slice(0, n - 1).join('').trimEnd()}…` : s; };

export function startMap({ dots, fibres, key, card: write, around, named, shy, sift }: Setup) {
  const box = document.getElementById('map')!;
  const find = <T extends HTMLElement>(q: string) => box.querySelector<T>(q)!;
  const canvas = find<HTMLCanvasElement>('canvas.flat'), pen = canvas.getContext('2d')!;
  const form = document.getElementById('map-tools') as HTMLFormElement;
  const card = find('.who'), hint = find('.hint'), solid = find('[data-zoom=deep]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const N = dots.length, STORE = 'khmer-ai-research:map';
  const EYE = 1250;                                 // how far away the eye is, in pixels
  const rank = dots.map((_, i) => i).sort((a, b) => dots[b].rank - dots[a].rank);
  const names = dots.map((d) => clip(d.name, 38));
  const lineOf = names.map((s) => (isKhmer(s) ? 23 : 17));

  let wide = 0, high = 0, tall = false;             // size of the box; a tall box shows the map turned on its side
  let v = { left: 0, top: 0, scale: 1, z: 0, yaw: 0, pitch: 0, depth: 0 };      // screen = map * scale + offset, then turned
  type Look = typeof v;
  let fitted = 1, chosen = -1, over = -1, fired = 0, moved = false, begun = false;
  let lit: Set<number> | null = null;
  let deep: Depth | null = null, bent = true;
  let px: number[] = [], py: number[] = [];         // places, turned and stretched to suit the box
  const mid = fibres.map(() => [0, 0, 0]);           // where each fibre bends
  const sx = new Float32Array(N), sy = new Float32Array(N), sz = new Float32Array(N), near = new Float32Array(N);     // on the screen
  const size = (i: number) => Math.max(1.8, dots[i].r * Math.min(v.scale, 0.75 + v.scale * 0.2));      // dots grow more slowly than the map
  const TILT: Pick<Look, 'yaw' | 'pitch'> = { yaw: -0.42, pitch: 0.3 };

  // ---- from the map to the screen, the same sums as in three.js
  let cy = 1, sinY = 0, cp = 1, sp = 0, zs = 0;
  function aim() {
    cy = Math.cos(v.yaw * v.depth); sinY = Math.sin(v.yaw * v.depth); cp = Math.cos(v.pitch * v.depth); sp = Math.sin(v.pitch * v.depth);
    zs = Math.min(v.scale, fitted * 2.2) * v.depth;
  }
  function project(x: number, y: number, z: number) {
    const qx = x * v.scale + v.left - wide / 2, qy = high / 2 - y * v.scale - v.top, qz = (z - v.z) * zs;
    const x1 = qx * cy + qz * sinY, z1 = -qx * sinY + qz * cy, y2 = qy * cp - z1 * sp, z2 = qy * sp + z1 * cp;
    const f = EYE / Math.max(60, EYE - z2);
    return [wide / 2 + x1 * f, high / 2 - y2 * f, z2, f] as const;
  }
  let lowest = 0, highest = 1;
  function place() {
    aim();
    lowest = Infinity; highest = -Infinity;
    for (let i = 0; i < N; i++) {
      const p = project(px[i], py[i], dots[i].z);
      sx[i] = p[0]; sy[i] = p[1]; sz[i] = p[2]; near[i] = p[3];
      if (p[2] < lowest) lowest = p[2];
      if (p[2] > highest) highest = p[2];
    }
  }
  /** What is far away is a little paler. */
  const air = (i: number) => 1 - 0.55 * v.depth * (1 - (sz[i] - lowest) / Math.max(1, highest - lowest));

  // ---- colours come from the page, so bright and dark need no second list here
  const paint_: Record<string, string> = {}, rgb: Record<string, number[]> = {};
  let type = '';
  function colours() {
    const of = (e: Element, what: 'color' | 'backgroundColor' | 'borderTopColor') => getComputedStyle(e)[what];
    Object.assign(paint_, {
      ink: of(document.body, 'color'), quiet: of(find('.key'), 'color'), paper: of(find('.zoom'), 'backgroundColor'),
      lotus: of(find('.dot.on'), 'backgroundColor'), grey: of(find('.dot:not(.on)'), 'backgroundColor'), line: of(find('.line'), 'borderTopColor'),
    });
    for (const k in paint_) rgb[k] = (paint_[k].match(/[\d.]+/g) ?? ['0', '0', '0']).slice(0, 3).map((n) => +n / 255);
    type = getComputedStyle(document.body).fontFamily;
    draw();
  }

  // ---- moving smoothly from one view to the next
  let trip: { from: Look; to: Look; start: number; ms: number } | null = null;
  function travel(to: Partial<Look>, ms = 520) {
    const goal = { ...(trip?.to ?? v), ...to };
    if (calm.matches || !ms) { trip = null; v = goal; } else trip = { from: { ...v }, to: goal, start: performance.now(), ms };
    draw();
  }
  function settle() { if (trip) { const { yaw, pitch, depth } = trip.to; trip = null; v = { ...v, yaw, pitch, depth }; } }       // a hand on the map stops the trip

  // ---- drawing
  let waiting = 0;
  const draw = () => { if (wide) waiting ||= requestAnimationFrame((now) => { waiting = 0; paint(now); }); };

  function paint(now: number) {
    if (trip) {
      const t = Math.min(1, Math.max(0, (now - trip.start) / trip.ms)), e = 1 - (1 - t) ** 3;
      for (const k in v) v[k as keyof Look] = trip.from[k as keyof Look] + (trip.to[k as keyof Look] - trip.from[k as keyof Look]) * e;
      if (t === 1) trip = null; else draw();
    }
    place();
    const dpr = Math.min(2, devicePixelRatio || 1);
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    pen.clearRect(0, 0, wide, high);
    const star = over >= 0 ? over : chosen;
    const lights = star >= 0 ? new Set(around ? around(star) : [star, ...dots[star].mates]).add(star) : lit;
    const bright = (i: number) => !lights || lights.has(i);
    const order = v.depth ? [...sz.keys()].sort((a, b) => sz[a] - sz[b]) : [...sz.keys()];

    const string = (k: number) => {
      const f = fibres[k], mine = f.a === star || f.b === star, on = star >= 0 ? mine : !lights || (lights.has(f.a) && lights.has(f.b));
      const kin = star >= 0 && !mine && lights!.has(f.a) && lights!.has(f.b);
      return {
        colour: star >= 0 && mine && f.colour === 'line' ? 'quiet' : f.colour,
        alpha: (on ? (star >= 0 ? 0.9 : f.alpha) : kin ? 0.3 : 0.08) * Math.min(1, (air(f.a) + air(f.b)) / 2),
        width: f.width * (star >= 0 && mine ? 1.5 : 1),
      };
    };
    if (deep) {
      const { from, over: via, to, tint, thick } = deep.fibres, { at, tint: skin, look } = deep.balls;
      fibres.forEach((f, k) => {
        if (bent) { from.setXYZ(k, px[f.a], py[f.a], dots[f.a].z); via.setXYZ(k, mid[k][0], mid[k][1], mid[k][2]); to.setXYZ(k, px[f.b], py[f.b], dots[f.b].z); }
        const s = string(k), c = rgb[s.colour];
        tint.setXYZW(k, c[0], c[1], c[2], s.alpha); thick.setX(k, s.width);
      });
      order.forEach((i, k) => {
        const c = rgb[dots[i].colour];
        at.setXYZW(k, px[i], py[i], dots[i].z, size(i));
        skin.setXYZW(k, c[0], c[1], c[2], bright(i) ? air(i) : 0.15);
        look.setXY(k, dots[i].box ? 1 : 0, i === star ? 2.3 : 1.7);
      });
      deep.paint({ scale: v.scale, x: (wide / 2 - v.left) / v.scale, y: (high / 2 - v.top) / v.scale, z: v.z, tall: zs, yaw: v.yaw, pitch: v.pitch, depth: v.depth } satisfies View, bent);
      bent = false;
    } else {
      fibres.forEach((f, k) => {
        const s = string(k), m = project(mid[k][0], mid[k][1], mid[k][2]);
        pen.strokeStyle = paint_[s.colour]; pen.globalAlpha = s.alpha; pen.lineWidth = s.width;
        pen.beginPath(); pen.moveTo(sx[f.a], sy[f.a]); pen.quadraticCurveTo(m[0], m[1], sx[f.b], sy[f.b]); pen.stroke();
      });
      for (const i of order) {
        const x = sx[i], y = sy[i], r = size(i) * near[i], show = bright(i) ? air(i) : 0.15;
        if (x < -60 || y < -60 || x > wide + 60 || y > high + 60) continue;
        pen.fillStyle = paint_[dots[i].colour];
        pen.globalAlpha = 0.16 * show;
        pen.beginPath(); pen.arc(x, y, r * (i === star ? 2.1 : 1.6), 0, 7); pen.fill();
        pen.globalAlpha = show;
        pen.beginPath();
        if (dots[i].box) pen.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76); else pen.arc(x, y, r, 0, 7);
        pen.fill();
      }
    }
    pen.globalAlpha = 1;
    if (chosen >= 0) { pen.strokeStyle = paint_.ink; pen.lineWidth = 2; pen.beginPath(); pen.arc(sx[chosen], sy[chosen], size(chosen) * near[chosen] + 4, 0, 7); pen.stroke(); }

    // One signal runs from the chosen dot along its fibres.
    const gone = (now - fired) / 700;
    if (star >= 0 && gone < 1 && !calm.matches) {
      pen.fillStyle = paint_.ink; pen.globalAlpha = 1 - Math.max(0, gone) * 0.6;
      const t = 1 - (1 - Math.max(0, gone)) ** 2;
      fibres.forEach((f, k) => {
        if (f.a !== star && f.b !== star) return;
        const u = f.a === star ? t : 1 - t, m = project(mid[k][0], mid[k][1], mid[k][2]);
        const mix = (a: number, b: number, c: number) => (1 - u) ** 2 * a + 2 * u * (1 - u) * b + u * u * c;
        pen.beginPath(); pen.arc(mix(sx[f.a], m[0], sx[f.b]), mix(sy[f.a], m[1], sy[f.b]), 2.6, 0, 7); pen.fill();
      });
      pen.globalAlpha = 1;
      draw();
    }

    // Names, the most important first, only where there is room: never under the card or the buttons.
    const taken: [number, number, number, number][] = [card, find('.zoom'), find('.key'), hint].filter((e) => e.offsetWidth)
      .map((e) => [e.offsetLeft - 4, e.offsetTop - 2, e.offsetLeft + e.offsetWidth + 4, e.offsetTop + e.offsetHeight + 2]);
    const list = star >= 0 ? [star, ...(named ? named(star) : dots[star].mates)] : lights ? rank.filter((i) => lights.has(i)) : rank;
    const most = star >= 0 || lights || shy ? 60 : Math.round((wide * high) / 26000 * Math.max(1, (v.scale / fitted) ** 1.6));
    pen.textBaseline = 'middle'; pen.lineJoin = 'round';
    if (star >= 0) for (const i of list) { const r = size(i) * near[i]; taken.push([sx[i] - r, sy[i] - r, sx[i] + r, sy[i] + r]); }     // nor on a lit dot
    const early = star < 0 && v.scale < fitted * 2;
    let shown = 0;
    for (const i of list) {
      if (shown >= most) break;
      if (early && shy?.(i)) continue;
      const x = sx[i], y = sy[i], r = size(i) * near[i];
      if (x < 0 || y < 0 || x > wide || y > high) continue;
      const main = i === star || dots[i].colour === 'ink';
      pen.font = `${main ? 650 : 500} ${main ? 14 : 12.5}px ${type}`;
      const w = pen.measureText(names[i]).width, h = lineOf[i];
      const spot = ([[x + r + 5, y - h / 2], [x - r - 5 - w, y - h / 2], [x - w / 2, y + r + 3], [x - w / 2, y - r - 3 - h]] as const)
        .find(([l, t]) => l > 4 && t > 4 && l + w < wide - 4 && t + h < high - 4 && !taken.some(([a, b, c, d]) => l < c && l + w > a && t < d && t + h > b));
      if (!spot) continue;
      taken.push([spot[0] - 3, spot[1], spot[0] + w + 3, spot[1] + h]);
      pen.globalAlpha = 0.88; pen.strokeStyle = paint_.paper; pen.lineWidth = 4; pen.strokeText(names[i], spot[0], spot[1] + h / 2);
      pen.globalAlpha = 1; pen.fillStyle = paint_.ink; pen.fillText(names[i], spot[0], spot[1] + h / 2);
      shown++;
    }
  }

  // ---- the window on the map
  function edges(ids?: Iterable<number>) {
    const list = ids ? [...ids] : dots.map((_, i) => i);
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const i of list) { a = Math.min(a, px[i]); b = Math.min(b, py[i]); c = Math.max(c, px[i]); d = Math.max(d, py[i]); }
    return [a, b, c, d];
  }
  /** The free part of the box: the key stands at the bottom, the card at the right, or at the bottom of a phone. */
  function inside() {
    const open = !card.hidden, below = open && card.offsetWidth > wide * 0.9, pad = Math.min(wide, high) < 460 ? 20 : 34;
    return { pad, room: high - (below ? card.offsetHeight : find('.key').offsetHeight) - 6, span: wide - (open && !below ? card.offsetWidth : 0) };
  }
  /** Only who is joined to whom has a meaning, not the distance, so the map may be turned and stretched to use the box. */
  function shape() {
    tall = high > wide * 1.1;
    px = dots.map((n) => (tall ? n.y : n.x)); py = dots.map((n) => (tall ? n.x : n.y));
    const [a, b, c, d] = edges(), { pad, room, span } = inside(), more = ((span - 2 * pad) / (room - 2 * pad)) / ((c - a) / (d - b));
    if (more > 1) px = px.map((x) => x * Math.min(more, 1.7)); else py = py.map((y) => y * Math.min(1 / more, 1.7));
    fibres.forEach((f, i) => {
      const k = (f.a + f.b) % 2 ? 0.13 : -0.13;
      mid[i][0] = (px[f.a] + px[f.b]) / 2 - (py[f.b] - py[f.a]) * k; mid[i][1] = (py[f.a] + py[f.b]) / 2 + (px[f.b] - px[f.a]) * k; mid[i][2] = (dots[f.a].z + dots[f.b].z) / 2;
    });
    bent = true;
  }
  function show(ids?: Iterable<number>, closest = Infinity, ms?: number, look: Partial<Look> = {}) {
    const list = ids ? [...ids] : dots.map((_, i) => i), { pad, room, span } = inside();
    let [a, b, c, d] = edges(list);
    const scale = Math.min((span - 2 * pad) / Math.max(1, c - a), (room - 2 * pad) / Math.max(1, d - b), closest);
    if (!ids) fitted = scale;
    const goal: Look = { ...(trip?.to ?? v), ...look, scale, left: span / 2 - ((a + c) / 2) * scale, top: room / 2 - ((b + d) / 2) * scale, z: ids && chosen >= 0 ? dots[chosen].z : 0 };
    // Turned dots stand elsewhere than flat ones: look where they will be, and correct a few times.
    const now = v;
    if (goal.depth) for (let turn = 0; turn < 5; turn++) {
      v = goal; aim();
      a = b = Infinity; c = d = -Infinity;
      for (const i of list) { const p = project(px[i], py[i], dots[i].z); a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); }
      const by = Math.min((span - 2 * pad) / Math.max(1, c - a), (room - 2 * pad) / Math.max(1, d - b), closest / goal.scale);
      goal.scale *= by;
      goal.left = wide / 2 - (wide / 2 - goal.left) * by + (span / 2 - wide / 2 - ((a + c) / 2 - wide / 2) * by);
      goal.top = high / 2 - (high / 2 - goal.top) * by + (room / 2 - high / 2 - ((b + d) / 2 - high / 2) * by);
    }
    v = now;
    travel(goal, ms);
  }
  function zoom(by: number, x = wide / 2, y = high / 2) {
    settle();
    const to = Math.min(fitted * 14, Math.max(fitted * 0.8, v.scale * by)), k = to / v.scale;
    v.left = x - (x - v.left) * k; v.top = y - (y - v.top) * k; v.scale = to; moved = true;
    hold(); draw();
  }
  /** Some of the map always stays in sight. */
  function hold() {
    const [a, b, c, d] = edges();
    v.left = Math.min(wide * 0.7 - a * v.scale, Math.max(wide * 0.3 - c * v.scale, v.left));
    v.top = Math.min(high * 0.7 - b * v.scale, Math.max(high * 0.3 - d * v.scale, v.top));
  }
  new ResizeObserver(() => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    wide = box.clientWidth; high = box.clientHeight;
    if (!wide || !high) return;
    canvas.width = Math.round(wide * dpr); canvas.height = Math.round(high * dpr);
    deep?.resize(wide, high, dpr);
    shape(); show(undefined, Infinity, 0); moved = false;
    if (!begun) {
      begun = true;
      const asked = new URLSearchParams(location.search).get(key), i = dots.findIndex((n) => n.id === asked);
      if (i >= 0) choose(i);
    }
    if (chosen >= 0) centre(chosen, 0);
  }).observe(box);

  // ---- depth: three.js arrives after the first picture, and the flat map rises into it
  const flatWish = () => { try { return localStorage.getItem(STORE) === 'flat'; } catch { return false; } };
  function setDeep(on: boolean, ms = 900) {
    solid.setAttribute('aria-pressed', String(on));
    hint.hidden = !on || turned;
    const look = on ? { ...TILT, depth: 1 } : { depth: 0 };
    if (chosen >= 0) centre(chosen, ms, look); else if (moved && lit?.size) show(lit, fitted * 3, ms, look); else if (moved || !wide) travel(look, ms); else show(undefined, Infinity, ms, look);
  }
  let turned = false;
  const isDeep = () => solid.getAttribute('aria-pressed') === 'true';
  async function rise() {
    const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!saves) try {
      const { open } = await import('./map-depth');
      deep = await open(find<HTMLCanvasElement>('canvas.deep'), N, fibres.length, EYE, () => { deep = null; draw(); });
      bent = true;
      if (wide) deep.resize(wide, high, Math.min(2, devicePixelRatio || 1));
    } catch { deep = null; }       // no WebGL here: the plain canvas goes on
    if (!flatWish()) setDeep(true, 1400); else draw();
  }

  // ---- choosing a dot
  const head = find<HTMLAnchorElement>('.who h2 a'), body = find('.who .body');
  function fire(i: number) { if (i >= 0) fired = performance.now(); draw(); }
  function choose(i: number, go = false) {
    chosen = i; over = -1;
    card.hidden = i < 0;
    const url = new URL(location.href);
    if (i < 0) url.searchParams.delete(key); else url.searchParams.set(key, dots[i].id);
    history.replaceState(null, '', url);
    if (i >= 0) {
      body.replaceChildren();
      head.textContent = dots[i].name;
      head.lang = isKhmer(dots[i].name) ? 'km' : 'en';
      write(i, head, body);
      card.scrollTop = 0;
      if (go || hidden(i)) centre(i);
    }
    fire(i);
  }
  /** Is this dot under the card, the buttons or the edge? */
  function hidden(i: number) {
    place();
    const x = sx[i], y = sy[i], room = size(i) * near[i] + 6;
    return x < room || y < room || x > wide - room || y > high - room || [card, find('.zoom')].some((e) => e.offsetWidth &&
      x > e.offsetLeft - room && x < e.offsetLeft + e.offsetWidth + room && y > e.offsetTop - room && y < e.offsetTop + e.offsetHeight + room);
  }
  /** Bring a dot and what lights up with it into view, beside the card. */
  function centre(i: number, ms?: number, look?: Partial<Look>) {
    moved = true;
    show([i, ...(around ? around(i) : dots[i].mates)], Math.max(fitted * 3, 1.5), ms, look);
  }
  find('.shut').addEventListener('click', () => { choose(-1); form.q.focus(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && chosen >= 0 && !document.querySelector(':popover-open')) choose(-1); });
  for (const b of box.querySelectorAll<HTMLElement>('[data-zoom]')) b.addEventListener('click', () => {
    if (b.dataset.zoom === 'deep') {
      const on = !isDeep();
      try { if (on) localStorage.removeItem(STORE); else localStorage.setItem(STORE, 'flat'); } catch { /* storage is blocked: the choice lasts for this page */ }
      setDeep(on);
    } else if (b.dataset.zoom === 'fit') { moved = false; show(undefined, Infinity, undefined, isDeep() ? TILT : {}); } else zoom(b.dataset.zoom === 'in' ? 1.5 : 1 / 1.5);
  });

  // ---- mouse, pen and fingers
  const down = new Map<number, { x: number; y: number; button: number }>();
  let far = 0, spread = 0;
  const spot = (e: PointerEvent | WheelEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function hit(x: number, y: number, reach: number) {
    place();
    let best = -1, least = Infinity;
    for (let i = 0; i < N; i++) {
      const d = Math.hypot(sx[i] - x, sy[i] - y) - size(i) * near[i];
      if (d < reach && d < least) { least = d; best = i; }
    }
    return best;
  }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());       // the right button moves the map
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button > 2) return;
    canvas.setPointerCapture(e.pointerId); down.set(e.pointerId, { ...spot(e), button: e.button }); far = down.size > 1 ? 99 : 0;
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
    const n = down.size, dx = at.x - was.x, dy = at.y - was.y;
    far += Math.hypot(dx, dy);
    down.set(e.pointerId, { ...at, button: was.button });
    if (far < 6) return;
    settle();
    over = -1; canvas.classList.add('held');
    if (isDeep() && n === 1 && was.button === 0 && !e.shiftKey) {
      v.yaw = Math.min(1.1, Math.max(-1.1, v.yaw + dx * 0.006)); v.pitch = Math.min(0.85, Math.max(-0.85, v.pitch + dy * 0.006));
      turned = true; hint.hidden = true;
    } else {
      moved = true; v.left += dx / n; v.top += dy / n;
      if (n === 2) { const [p, q] = [...down.values()], now = Math.hypot(p.x - q.x, p.y - q.y); if (spread) zoom(now / spread, (p.x + q.x) / 2, (p.y + q.y) / 2); spread = now; }
      hold();
    }
    draw();
  });
  const lift = (e: PointerEvent) => {
    const was = down.get(e.pointerId);
    if (!down.delete(e.pointerId)) return;
    canvas.classList.remove('held');
    if (e.type === 'pointerup' && was && was.button === 0 && far < 6 && !down.size) choose(hit(was.x, was.y, e.pointerType === 'mouse' ? 6 : 18));
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', () => { if (over >= 0) { over = -1; draw(); } });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const p = spot(e); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0016)), p.x, p.y); }, { passive: false });

  // ---- search and filters
  function read() { const s = sift(form); lit = s.lit; find('.found').textContent = s.found; return s; }
  form.addEventListener('input', () => {
    if (chosen >= 0) choose(-1);
    moved = !!read().lit?.size;
    if (moved) show(lit!, fitted * 3); else show();       // go to who is left, or back to everyone
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    read();
    const q = plain(form.q.value.trim());
    if (!q || !lit?.size) return;
    const first = (i: number) => (dots[i].plain.startsWith(q) ? 2 : dots[i].plain.includes(q) ? 1 : 0);
    choose(rank.filter((i) => lit!.has(i)).sort((a, b) => first(b) - first(a))[0], true);
  });

  // ---- start
  new MutationObserver(colours).observe(document.querySelector('meta[name="color-scheme"]')!, { attributes: true });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', colours);
  colours();
  document.fonts.ready.then(draw);
  read();
  requestAnimationFrame(() => setTimeout(rise));
  return { choose };
}
