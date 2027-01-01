/**
 * The engine of the maps: Obsidian-style 2D graph with live spring physics on drag, crisp straight edges,
 * centered zoom-fading labels, and smooth hover focus. Initial positions come settled from the build;
 * optional 3D depth (map-depth.ts / three.js) loads on demand when the visitor toggles 3D.
 */
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force';
import type { Depth, View } from './map-depth';

export interface Dot {
  x: number; y: number; z: number; r: number;
  colour: 'lotus' | 'grey' | 'ink';
  box?: boolean; push?: number;
  id: string; name: string; plain: string; rank: number; mates: number[];
}
export interface Fibre {
  a: number; b: number; width: number;
  colour: 'lotus' | 'line' | 'grey';
  alpha: number; long: number; pull?: number;
}
export interface Physics { push: number; wide: number; tall: number }
export interface Setup {
  dots: Dot[]; fibres: Fibre[];
  physics: Physics;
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

interface SimNode extends SimulationNodeDatum { i: number; r: number; push?: number }
interface SimLink extends SimulationLinkDatum<SimNode> { long: number; pull?: number }

export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}(?<![\u1780-\u17ff])/gu, '').toLowerCase();
/** Every word typed is there, in any order: a family name may come first or last. */
export const fits = (text: string, q: string) => q.split(/\s+/).every((word) => text.includes(word));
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
const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);

export function startMap({ dots, fibres, physics, key, card: write, around, named, shy, sift }: Setup) {
  const box = document.getElementById('map')!;
  const find = <T extends HTMLElement>(q: string) => box.querySelector<T>(q)!;
  const deepCanvas = find<HTMLCanvasElement>('canvas.deep');
  const canvas = find<HTMLCanvasElement>('canvas.flat'), pen = canvas.getContext('2d')!;
  const form = document.getElementById('map-tools') as HTMLFormElement;
  const card = find('.who'), hint = find('.hint'), solid = find('[data-zoom=deep]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const N = dots.length, M = fibres.length, STORE = 'khmer-ai-research:map';
  const EYE = 1250;                                 // how far away the eye is, in pixels
  const rank = dots.map((_, i) => i).sort((a, b) => dots[b].rank - dots[a].rank);
  const rankPos = new Int32Array(N);
  rank.forEach((id, pos) => { rankPos[id] = pos; });
  const names = dots.map((d) => clip(d.name, 38));
  const lineOf = names.map((s) => (isKhmer(s) ? 23 : 17));

  let wide = 0, high = 0, tall = false, ready = false;
  let v = { left: 0, top: 0, scale: 1, z: 0, yaw: 0, pitch: 0, depth: 0 };      // screen = map * scale + offset, then turned
  type Look = typeof v;
  let fitted = 1, chosen = -1, over = -1, grab = -1, dragged = -1, moved = false, begun = false;
  let acted = false, turned = false;
  let lit: Set<number> | null = null;
  let deep: Depth | null = null, deepLoading: Promise<void> | null = null, bent = true;
  let px: number[] = dots.map((d) => d.x), py: number[] = dots.map((d) => d.y);
  const mid = fibres.map(() => [0, 0, 0]);           // straight midpoint for 3D WebGL fibres
  const sx = new Float32Array(N), sy = new Float32Array(N), sz = new Float32Array(N), near = new Float32Array(N);
  const nodeVis = new Float32Array(N).fill(1);
  const edgeVis = new Float32Array(M).fill(1);
  const edgeHot = new Float32Array(M);
  const size = (i: number) => Math.max(2.2, dots[i].r * Math.min(v.scale * 1.05, 0.72 + v.scale * 0.22));
  const TILT: Pick<Look, 'yaw' | 'pitch'> = { yaw: -0.42, pitch: 0.3 };

  // ---- live d3-force physics: matches build-time equilibrium, wakes smoothly when a node is dragged
  const simNodes: SimNode[] = dots.map((d, i) => ({ i, x: d.x, y: d.y, vx: 0, vy: 0, r: d.r, push: d.push }));
  const simLinks: SimLink[] = fibres.map((f) => ({ source: f.a, target: f.b, long: f.long, pull: f.pull }));
  const linkForce = forceLink<SimNode, SimLink>(simLinks).distance((l) => l.long);
  const usualLink = linkForce.strength();
  linkForce.strength((l, i, all) => l.pull ?? usualLink(l, i, all));
  const fxForce = forceX<SimNode>(0).strength(physics.wide);
  const fyForce = forceY<SimNode>(0).strength(physics.tall);
  const sim = forceSimulation<SimNode>(simNodes)
    .force('link', linkForce)
    .force('apart', forceManyBody<SimNode>().strength((d) => -(d.push ?? physics.push)).distanceMax(420))
    .force('room', forceCollide<SimNode>((d) => d.r + 3))
    .force('x', fxForce)
    .force('y', fyForce)
    .velocityDecay(calm.matches ? 0.55 : 0.36)
    .alphaDecay(calm.matches ? 0.08 : 0.026)
    .alphaMin(0.004)
    .alpha(0)
    .alphaTarget(0)
    .stop();

  function syncMids() {
    for (let i = 0; i < M; i++) {
      const f = fibres[i];
      mid[i][0] = (px[f.a] + px[f.b]) / 2;
      mid[i][1] = (py[f.a] + py[f.b]) / 2;
      mid[i][2] = (dots[f.a].z + dots[f.b].z) / 2;
    }
    bent = true;
  }

  function applyOrientation(wantTall: boolean) {
    if (!ready) {
      tall = wantTall;
      for (let i = 0; i < N; i++) {
        const x = tall ? dots[i].y : dots[i].x, y = tall ? dots[i].x : dots[i].y;
        px[i] = x; py[i] = y;
        simNodes[i].x = x; simNodes[i].y = y; simNodes[i].vx = 0; simNodes[i].vy = 0;
      }
      ready = true;
    } else if (wantTall !== tall) {
      tall = wantTall;
      for (let i = 0; i < N; i++) {
        const x = simNodes[i].y!, y = simNodes[i].x!;
        const vx = simNodes[i].vy ?? 0, vy = simNodes[i].vx ?? 0;
        simNodes[i].x = x; simNodes[i].y = y; simNodes[i].vx = vx; simNodes[i].vy = vy;
        if (simNodes[i].fx != null && simNodes[i].fy != null) {
          const fx = simNodes[i].fy; simNodes[i].fy = simNodes[i].fx; simNodes[i].fx = fx;
        }
        px[i] = x; py[i] = y;
      }
    }
    fxForce.strength(tall ? physics.tall : physics.wide);
    fyForce.strength(tall ? physics.wide : physics.tall);
    syncMids();
  }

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
  /** What is far away is a little paler in 3D mode. */
  const air = (i: number) => 1 - 0.55 * v.depth * (1 - (sz[i] - lowest) / Math.max(1, highest - lowest));
  const toWorld = (x: number, y: number) => [(x - v.left) / v.scale, (y - v.top) / v.scale] as const;

  // ---- colours come from the page, so bright and dark need no second list here
  const paint_: Record<string, string> = {}, rgb: Record<string, number[]> = {};
  let type = '';
  function colours() {
    const of = (e: Element, what: 'color' | 'backgroundColor' | 'borderTopColor') => getComputedStyle(e)[what];
    Object.assign(paint_, {
      bg: of(box, 'backgroundColor'),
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
  function settle() { if (trip) { const { yaw, pitch, depth } = trip.to; trip = null; v = { ...v, yaw, pitch, depth }; } }

  // ---- hint visibility (2D flat hint until first drag/pan, 3D hint until first 3D turn)
  const isDeep = () => solid.getAttribute('aria-pressed') === 'true';
  function updateHint() {
    hint.hidden = isDeep() ? turned : acted;
  }

  // ---- drawing
  let waiting = 0, lastNow = 0;
  const draw = () => { if (wide) waiting ||= requestAnimationFrame((now) => { waiting = 0; paint(now); }); };

  function drawNodeShape(x: number, y: number, r: number, isBox?: boolean) {
    pen.beginPath();
    if (isBox) {
      const s = r * 1.72, cr = Math.max(1.5, r * 0.3);
      if (pen.roundRect) pen.roundRect(x - s / 2, y - s / 2, s, s, cr);
      else pen.rect(x - s / 2, y - s / 2, s, s);
    } else {
      pen.arc(x, y, r, 0, Math.PI * 2);
    }
  }

  function paint(now: number) {
    const dt = lastNow ? clamp(now - lastNow, 1, 48) : 16;
    lastNow = now;
    let needMore = false;

    if (trip) {
      const t = clamp((now - trip.start) / trip.ms, 0, 1), e = 1 - (1 - t) ** 3;
      for (const k in v) v[k as keyof Look] = trip.from[k as keyof Look] + (trip.to[k as keyof Look] - trip.from[k as keyof Look]) * e;
      if (t === 1) trip = null; else needMore = true;
    }

    // Tick live spring physics while dragging or settling
    if (dragged >= 0 || sim.alpha() > sim.alphaMin()) {
      sim.tick(1);
      for (let i = 0; i < N; i++) { px[i] = simNodes[i].x!; py[i] = simNodes[i].y!; }
      syncMids();
      if (dragged >= 0 || sim.alpha() > sim.alphaMin()) needMore = true;
      else {
        sim.alpha(0);
        for (let i = 0; i < N; i++) { simNodes[i].vx = 0; simNodes[i].vy = 0; }
      }
    }

    place();
    const dpr = Math.min(2, devicePixelRatio || 1);
    // Wiped in the canvas's own pixels: on a screen set to 125% its last row and column lie half outside wide and high, and old colours stayed there.
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);

    const star = dragged >= 0 ? dragged : over >= 0 ? over : chosen;
    const lights = star >= 0 ? new Set(around ? around(star) : [star, ...dots[star].mates]).add(star) : lit;
    const blend = calm.matches ? 1 : 1 - Math.exp(-dt / 55);

    // Smoothly interpolate node & edge highlight states (Obsidian hover breathing)
    for (let i = 0; i < N; i++) {
      const target = !lights || lights.has(i) ? 1 : 0.14;
      const diff = target - nodeVis[i];
      if (Math.abs(diff) > 0.005) { nodeVis[i] += diff * blend; needMore = true; }
      else nodeVis[i] = target;
    }
    for (let k = 0; k < M; k++) {
      const f = fibres[k];
      const mine = star >= 0 && (f.a === star || f.b === star);
      const kin = star >= 0 && !mine && lights!.has(f.a) && lights!.has(f.b);
      const on = star >= 0 ? mine : !lights || (lights.has(f.a) && lights.has(f.b));
      const tVis = on ? 1 : kin ? 0.34 : 0.065;
      const tHot = mine ? 1 : 0;
      const dVis = tVis - edgeVis[k], dHot = tHot - edgeHot[k];
      if (Math.abs(dVis) > 0.005) { edgeVis[k] += dVis * blend; needMore = true; } else edgeVis[k] = tVis;
      if (Math.abs(dHot) > 0.005) { edgeHot[k] += dHot * blend; needMore = true; } else edgeHot[k] = tHot;
    }

    const useWebGL = !!(deep && (isDeep() || v.depth > 0.002));
    deepCanvas.hidden = !useWebGL;

    const order = v.depth > 0.002 ? [...sz.keys()].sort((a, b) => sz[a] - sz[b]) : [...sz.keys()];

    if (useWebGL && deep) {
      const { from, over: via, to, tint, thick } = deep.fibres, { at, tint: skin, look } = deep.balls;
      for (let k = 0; k < M; k++) {
        const f = fibres[k];
        if (bent) { from.setXYZ(k, px[f.a], py[f.a], dots[f.a].z); via.setXYZ(k, mid[k][0], mid[k][1], mid[k][2]); to.setXYZ(k, px[f.b], py[f.b], dots[f.b].z); }
        const hot = edgeHot[k];
        const colKey = hot > 0.5 && f.colour === 'line' ? 'ink' : f.colour;
        const c = rgb[colKey];
        const baseAlpha = f.alpha * edgeVis[k];
        const alpha = (baseAlpha + (0.85 - baseAlpha) * hot) * Math.min(1, (air(f.a) + air(f.b)) / 2);
        tint.setXYZW(k, c[0], c[1], c[2], alpha);
        thick.setX(k, f.width * (1 + 0.55 * hot));
      }
      order.forEach((i, k) => {
        const c = rgb[dots[i].colour];
        const lift = i === star ? 1.16 : 1;
        at.setXYZW(k, px[i], py[i], dots[i].z, size(i) * lift);
        skin.setXYZW(k, c[0], c[1], c[2], nodeVis[i] * air(i));
        look.setXY(k, dots[i].box ? 1 : 0, i === star ? 2.1 : 1.5);
      });
      deep.paint({ scale: v.scale, x: (wide / 2 - v.left) / v.scale, y: (high / 2 - v.top) / v.scale, z: v.z, tall: zs, yaw: v.yaw, pitch: v.pitch, depth: v.depth } satisfies View, bent);
      bent = false;
    } else {
      // Pure 2D Obsidian canvas rendering: straight crisp hairlines + flat crisp nodes
      const zf = v.scale / Math.max(fitted, 0.01);
      const edgeScale = 0.72 + Math.min(0.55, Math.max(0, zf - 1) * 0.12);
      const hotEdges: number[] = [];

      pen.lineCap = 'round';
      for (let k = 0; k < M; k++) {
        if (edgeHot[k] >= 0.05) { hotEdges.push(k); continue; }
        const f = fibres[k];
        const x1 = sx[f.a], y1 = sy[f.a], x2 = sx[f.b], y2 = sy[f.b];
        if ((x1 < -6 && x2 < -6) || (x1 > wide + 6 && x2 > wide + 6) || (y1 < -6 && y2 < -6) || (y1 > high + 6 && y2 > high + 6)) continue;
        const alpha = f.alpha * edgeVis[k] * (v.depth ? Math.min(1, (air(f.a) + air(f.b)) / 2) : 1);
        if (alpha < 0.01) continue;
        pen.strokeStyle = paint_[f.colour];
        pen.globalAlpha = alpha;
        pen.lineWidth = clamp(f.width * edgeScale, 0.65, 2.2);
        pen.beginPath(); pen.moveTo(x1, y1); pen.lineTo(x2, y2); pen.stroke();
      }
      // Draw highlighted/incident edges on top so active connections pop cleanly
      for (const k of hotEdges) {
        const f = fibres[k], hot = edgeHot[k];
        const x1 = sx[f.a], y1 = sy[f.a], x2 = sx[f.b], y2 = sy[f.b];
        if ((x1 < -6 && x2 < -6) || (x1 > wide + 6 && x2 > wide + 6) || (y1 < -6 && y2 < -6) || (y1 > high + 6 && y2 > high + 6)) continue;
        const baseAlpha = f.alpha * edgeVis[k];
        const alpha = (baseAlpha + (0.86 - baseAlpha) * hot) * (v.depth ? Math.min(1, (air(f.a) + air(f.b)) / 2) : 1);
        pen.strokeStyle = f.colour === 'lotus' ? paint_.lotus : paint_.ink;
        pen.globalAlpha = alpha;
        pen.lineWidth = Math.max(1.25, f.width * edgeScale * (1 + 0.55 * hot));
        pen.beginPath(); pen.moveTo(x1, y1); pen.lineTo(x2, y2); pen.stroke();
      }

      // Draw nodes in 3 layers: dimmed first, bright second, focused star last on top
      const brightNodes: number[] = [];
      for (const i of order) {
        if (i === star) continue;
        if (nodeVis[i] > 0.5) { brightNodes.push(i); continue; }
        const x = sx[i], y = sy[i], r = size(i) * near[i];
        if (x < -40 || y < -40 || x > wide + 40 || y > high + 40) continue;
        pen.fillStyle = paint_[dots[i].colour];
        pen.globalAlpha = nodeVis[i] * (v.depth ? air(i) : 1);
        drawNodeShape(x, y, r, dots[i].box);
        pen.fill();
      }
      for (const i of brightNodes) {
        const x = sx[i], y = sy[i], r = size(i) * near[i];
        if (x < -40 || y < -40 || x > wide + 40 || y > high + 40) continue;
        const a = nodeVis[i] * (v.depth ? air(i) : 1);
        pen.fillStyle = paint_[dots[i].colour];
        pen.globalAlpha = a;
        drawNodeShape(x, y, r, dots[i].box);
        pen.fill();
      }
      if (star >= 0) {
        const x = sx[star], y = sy[star], r = size(star) * near[star] * (star === dragged ? 1.24 : 1.16);
        if (x > -60 && y > -60 && x < wide + 60 && y < high + 60) {
          // Crisp Obsidian hover/drag ring with clean background separation
          pen.globalAlpha = 0.85;
          pen.strokeStyle = paint_.bg;
          pen.lineWidth = 3;
          drawNodeShape(x, y, r + 1.5, dots[star].box);
          pen.stroke();

          pen.globalAlpha = 1;
          pen.fillStyle = paint_[dots[star].colour];
          drawNodeShape(x, y, r, dots[star].box);
          pen.fill();

          if (star !== chosen) {
            pen.globalAlpha = 0.65;
            pen.strokeStyle = dots[star].colour === 'lotus' ? paint_.lotus : paint_.ink;
            pen.lineWidth = 1.6;
            drawNodeShape(x, y, r + 3, dots[star].box);
            pen.stroke();
          }
        }
      }
    }

    // Crisp selection ring around the chosen (card-pinned) node
    pen.globalAlpha = 1;
    if (chosen >= 0) {
      const r = size(chosen) * near[chosen] * (chosen === star ? (chosen === dragged ? 1.24 : 1.16) : 1);
      pen.strokeStyle = paint_.bg; pen.lineWidth = 3.5;
      drawNodeShape(sx[chosen], sy[chosen], r + 3.5, dots[chosen].box); pen.stroke();
      pen.strokeStyle = paint_.ink; pen.lineWidth = 1.9;
      drawNodeShape(sx[chosen], sy[chosen], r + 3.5, dots[chosen].box); pen.stroke();
    }

    // Obsidian-style centered labels directly below nodes, fading smoothly in as you zoom
    const uiTaken: [number, number, number, number][] = [card, find('.zoom'), find('.key'), hint].filter((e) => e.offsetWidth)
      .map((e) => [e.offsetLeft - 4, e.offsetTop - 2, e.offsetLeft + e.offsetWidth + 4, e.offsetTop + e.offsetHeight + 2]);
    const taken: [number, number, number, number][] = [...uiTaken];
    const list = star >= 0 ? [star, ...(named ? named(star) : dots[star].mates)] : lights ? rank.filter((i) => lights.has(i)) : rank;
    const zf = v.scale / Math.max(fitted, 0.01);
    const most = star >= 0 || lights ? 64 : Math.round(((wide * high) / 23000) * Math.max(1, zf ** 1.75));
    pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
    let shown = 0;

    const placeLabel = (i: number, labelAlpha: number, ignoreDots: boolean) => {
      const x = sx[i], y = sy[i], r = size(i) * near[i] * (i === star ? (i === dragged ? 1.24 : 1.16) : 1);
      if (x < -10 || y < -10 || x > wide + 10 || y > high + 10) return false;
      const main = i === star || dots[i].colour === 'ink';
      const fontSize = i === star ? 13.5 : main ? 12.5 : 11.5;
      const weight = i === star ? 650 : main ? 600 : 480;
      pen.font = `${weight} ${fontSize}px ${type}`;
      const w = pen.measureText(names[i]).width, h = lineOf[i];
      const boxes = ignoreDots ? uiTaken : taken;
      const spots: readonly [number, number][] = star >= 0
        ? [[x - w / 2, y + r + 5], [x - w / 2, y - r - 5 - h], [x + r + 7, y - h / 2], [x - r - 7 - w, y - h / 2]]
        : [[x - w / 2, y + r + 4]];
      const spot = spots.find(([l, t]) => l > 4 && t > 4 && l + w < wide - 4 && t + h < high - 4 && !boxes.some(([a, b, c, d]) => l < c && l + w > a && t < d && t + h > b));
      if (!spot) return false;
      taken.push([spot[0] - 4, spot[1] - 1, spot[0] + w + 4, spot[1] + h + 1]);
      const cx = spot[0] + w / 2, cy_ = spot[1] + h / 2;
      pen.globalAlpha = labelAlpha * 0.9; pen.strokeStyle = paint_.bg; pen.lineWidth = 3.8; pen.strokeText(names[i], cx, cy_);
      pen.globalAlpha = labelAlpha; pen.fillStyle = paint_.ink; pen.fillText(names[i], cx, cy_);
      shown++;
      return true;
    };

    // Always place the focused node's own label first so dense neighbor dots never crowd it out
    if (star >= 0) {
      placeLabel(star, 1, true);
      for (const i of list) { const r = size(i) * near[i] + 1; taken.push([sx[i] - r, sy[i] - r, sx[i] + r, sy[i] + r]); }
    }
    for (const i of list) {
      if (i === star) continue;
      if (shown >= most) break;
      let labelAlpha = 1;
      if (star >= 0) {
        labelAlpha = 0.92;
      } else if (lights) {
        labelAlpha = 0.94;
      } else if (shy) {
        if (shy(i)) {
          if (zf < 1.45) continue;
          labelAlpha = clamp((zf - 1.45) / 0.8, 0, 1) * 0.86;
        } else {
          // Fields and topic hubs stay crisp and readable at overview; fields lead slightly over topics
          labelAlpha = dots[i].colour === 'ink' ? 0.95 : 0.82;
        }
      } else {
        if (rankPos[i] < 12) {
          labelAlpha = 0.88;
        } else {
          const tier = (rankPos[i] - 12) / Math.max(1, N - 12);
          const showAt = 1.04 + tier * 2.0;
          labelAlpha = clamp((zf - showAt) / 0.6, 0, 1) * 0.86;
        }
      }
      if (labelAlpha < 0.12) continue;
      placeLabel(i, labelAlpha, false);
    }
    pen.textAlign = 'start';

    if (needMore) draw();
    else lastNow = 0;
  }

  // ---- the window on the map
  function edges(ids?: Iterable<number>) {
    const list = ids ? [...ids] : dots.map((_, i) => i);
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const i of list) { a = Math.min(a, px[i]); b = Math.min(b, py[i]); c = Math.max(c, px[i]); d = Math.max(d, py[i]); }
    return [a, b, c, d];
  }
  /** The free part of the box: the key stands at the bottom and the card at the right. On a phone the buttons and the hint stand at the top and the card at the bottom. */
  function inside() {
    const open = !card.hidden, below = open && card.offsetWidth > wide * 0.9, pad = Math.min(wide, high) < 460 ? 22 : 40;
    const topPad = wide < 600 ? [find('.zoom'), hint].reduce((low, e) => (e.offsetWidth ? Math.max(low, e.offsetTop + e.offsetHeight) : low), 0) : 0;
    return { pad, topPad, room: high - topPad - (below ? card.offsetHeight : find('.key').offsetHeight) - 10, span: open && !below ? card.offsetLeft : wide };
  }
  function show(ids?: Iterable<number>, closest = Infinity, ms?: number, look: Partial<Look> = {}) {
    const list = ids ? [...ids] : dots.map((_, i) => i), { pad, topPad, room, span } = inside();
    let [a, b, c, d] = edges(list);
    const scale = Math.min((span - 2 * pad) / Math.max(1, c - a), (room - 2 * pad) / Math.max(1, d - b), closest);
    if (!ids) fitted = scale;
    const goal: Look = { ...(trip?.to ?? v), ...look, scale, left: span / 2 - ((a + c) / 2) * scale, top: topPad + room / 2 - ((b + d) / 2) * scale, z: ids && chosen >= 0 ? dots[chosen].z : 0 };
    const now = v;
    if (goal.depth) for (let turn = 0; turn < 5; turn++) {
      v = goal; aim();
      a = b = Infinity; c = d = -Infinity;
      for (const i of list) { const p = project(px[i], py[i], dots[i].z); a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); }
      const by = Math.min((span - 2 * pad) / Math.max(1, c - a), (room - 2 * pad) / Math.max(1, d - b), closest / goal.scale);
      goal.scale *= by;
      goal.left = wide / 2 - (wide / 2 - goal.left) * by + (span / 2 - wide / 2 - ((a + c) / 2 - wide / 2) * by);
      goal.top = high / 2 - (high / 2 - goal.top) * by + (topPad + room / 2 - high / 2 - ((b + d) / 2 - high / 2) * by);
    }
    v = now;
    travel(goal, ms);
  }
  function zoom(by: number, x = wide / 2, y = high / 2) {
    settle();
    const to = clamp(v.scale * by, fitted * 0.65, fitted * 16), k = to / v.scale;
    v.left = x - (x - v.left) * k; v.top = y - (y - v.top) * k; v.scale = to; moved = true;
    hold(); draw();
  }
  /** Some of the map always stays in sight. */
  function hold() {
    const [a, b, c, d] = edges();
    v.left = Math.min(wide * 0.75 - a * v.scale, Math.max(wide * 0.25 - c * v.scale, v.left));
    v.top = Math.min(high * 0.75 - b * v.scale, Math.max(high * 0.25 - d * v.scale, v.top));
  }
  new ResizeObserver(() => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    // What somebody zoomed in on stays in the middle when the map becomes larger or smaller.
    const was = trip?.to ?? v, kept = moved && chosen < 0 && wide ? { x: (wide / 2 - was.left) / was.scale, y: (high / 2 - was.top) / was.scale, by: was.scale / fitted, tall } : null;
    wide = box.clientWidth; high = box.clientHeight;
    if (!wide || !high) return;
    canvas.width = Math.round(wide * dpr); canvas.height = Math.round(high * dpr);
    deep?.resize(wide, high, dpr);
    applyOrientation(high > wide * 1.1);
    show(undefined, Infinity, 0); moved = false;
    if (kept) {
      const [x, y] = kept.tall === tall ? [kept.x, kept.y] : [kept.y, kept.x];
      v.scale = fitted * kept.by; v.left = wide / 2 - x * v.scale; v.top = high / 2 - y * v.scale; moved = true;
    }
    if (!begun) {
      begun = true;
      const asked = new URLSearchParams(location.search).get(key), i = dots.findIndex((n) => n.id === asked);
      if (i >= 0) choose(i);
    }
    if (chosen >= 0) centre(chosen, 0);
  }).observe(box);

  // ---- optional 3D depth: obsidian 2D is the default; three.js loads only if the visitor enables 3D
  const deepWish = () => { try { return localStorage.getItem(STORE) === 'deep'; } catch { return false; } };
  function ensureDeep() {
    if (deep) return Promise.resolve();
    if (deepLoading) return deepLoading;
    const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saves) return Promise.resolve();
    deepLoading = (async () => {
      try {
        const { open } = await import('./map-depth');
        deep = await open(deepCanvas, N, M, EYE, () => { deep = null; deepCanvas.hidden = true; draw(); });
        bent = true;
        if (wide) deep.resize(wide, high, Math.min(2, devicePixelRatio || 1));
      } catch { deep = null; }
      deepLoading = null;
    })();
    return deepLoading;
  }
  function releaseDrag() {
    if (dragged < 0) return;
    simNodes[dragged].fx = null;
    simNodes[dragged].fy = null;
    dragged = -1;
    sim.alphaTarget(0);
    draw();
  }
  async function setDeep(on: boolean, ms = 820) {
    if (on) {
      releaseDrag();
      await ensureDeep();
    }
    solid.setAttribute('aria-pressed', String(on));
    updateHint();
    const look = on ? { ...TILT, depth: 1 } : { depth: 0 };
    if (chosen >= 0) centre(chosen, ms, look); else if (moved && lit?.size) show(lit, fitted * 3, ms, look); else if (moved || !wide) travel(look, ms); else show(undefined, Infinity, ms, look);
  }

  // ---- choosing a dot
  const head = find<HTMLAnchorElement>('.who h2 a'), body = find('.who .body');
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
    draw();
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

  // ---- full screen: the search, the filters and the map, without the rest of the page
  const page = box.closest('main')!, full = find('[data-zoom=full]');
  const filled = () => page.classList.contains('full');
  function fill(on: boolean) {
    page.classList.toggle('full', on);
    for (const e of page.parentElement!.children) if (e !== page) (e as HTMLElement).inert = on;
    full.title = full.dataset[on ? 'leave' : 'enter']!;
    full.setAttribute('aria-label', full.title);
  }
  /** Where a browser has no full screen for a page (older iPhones, some apps), the map fills the window instead. */
  async function toggleFull() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (filled()) fill(false);
    else try { await page.requestFullscreen(); } catch { fill(true); }
  }
  document.addEventListener('fullscreenchange', () => fill(document.fullscreenElement === page));

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.querySelector(':popover-open')) return;
    if (chosen >= 0) choose(-1); else if (filled() && !document.fullscreenElement) fill(false);
  });
  for (const b of box.querySelectorAll<HTMLElement>('[data-zoom]')) b.addEventListener('click', () => {
    if (b.dataset.zoom === 'deep') {
      const on = !isDeep();
      try { if (on) localStorage.setItem(STORE, 'deep'); else localStorage.removeItem(STORE); } catch { /* storage is blocked */ }
      setDeep(on);
    } else if (b.dataset.zoom === 'fit') { moved = false; show(undefined, Infinity, undefined, isDeep() ? TILT : {}); } else if (b.dataset.zoom === 'full') toggleFull(); else zoom(b.dataset.zoom === 'in' ? 1.5 : 1 / 1.5);
  });

  // ---- mouse, pen and fingers (drag any node with spring physics, drag background to pan, scroll/pinch to zoom)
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
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button > 2) return;
    const at = spot(e);
    canvas.setPointerCapture(e.pointerId);
    down.set(e.pointerId, { ...at, button: e.button });
    far = down.size > 1 ? 99 : 0;
    if (down.size === 1 && e.button === 0 && !e.shiftKey && !isDeep() && v.depth < 0.05) {
      grab = hit(at.x, at.y, e.pointerType === 'mouse' ? 7 : 18);
    } else {
      releaseDrag();
      grab = -1;
      if (down.size === 2) { const [p, q] = [...down.values()]; spread = Math.hypot(p.x - q.x, p.y - q.y); }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const at = spot(e), was = down.get(e.pointerId);
    if (!was) {
      if (e.pointerType === 'touch') return;
      const i = hit(at.x, at.y, 7);
      canvas.classList.toggle('over', i >= 0);
      if (i !== over) { over = i; draw(); }
      return;
    }
    const n = down.size, dx = at.x - was.x, dy = at.y - was.y;
    far += Math.hypot(dx, dy);
    down.set(e.pointerId, { ...at, button: was.button });
    if (far < 5) return;
    settle();

    // Live Obsidian node drag in 2D mode
    if (grab >= 0 && n === 1 && was.button === 0 && !e.shiftKey && !isDeep() && v.depth < 0.05) {
      if (dragged < 0) {
        dragged = grab;
        acted = true; updateHint();
        sim.alphaTarget(0.32);
        if (sim.alpha() < 0.28) sim.alpha(0.32);
      }
      const [wx, wy] = toWorld(at.x, at.y);
      simNodes[dragged].fx = wx;
      simNodes[dragged].fy = wy;
      over = dragged;
      canvas.classList.add('held');
      draw();
      return;
    }

    grab = -1;
    over = -1; canvas.classList.add('held');
    if (isDeep() && n === 1 && was.button === 0 && !e.shiftKey) {
      v.yaw = clamp(v.yaw + dx * 0.006, -1.1, 1.1); v.pitch = clamp(v.pitch + dy * 0.006, -0.85, 0.85);
      turned = true; updateHint();
    } else {
      moved = true; acted = true; updateHint();
      v.left += dx / n; v.top += dy / n;
      if (n === 2) { const [p, q] = [...down.values()], now = Math.hypot(p.x - q.x, p.y - q.y); if (spread) zoom(now / spread, (p.x + q.x) / 2, (p.y + q.y) / 2); spread = now; }
      hold();
    }
    draw();
  });
  const lift = (e: PointerEvent) => {
    const was = down.get(e.pointerId);
    if (!down.delete(e.pointerId)) return;
    canvas.classList.remove('held');
    if (dragged >= 0) {
      releaseDrag();
      if (e.pointerType !== 'touch') {
        const at = spot(e), i = hit(at.x, at.y, 7);
        over = i; canvas.classList.toggle('over', i >= 0);
      } else {
        over = -1;
      }
    } else if (e.type === 'pointerup' && was && was.button === 0 && far < 5 && !down.size) {
      const i = grab >= 0 ? grab : hit(was.x, was.y, e.pointerType === 'mouse' ? 7 : 18);
      choose(i);
    }
    grab = -1;
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', () => { if (dragged < 0 && over >= 0) { over = -1; draw(); } });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const p = spot(e); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0016)), p.x, p.y); }, { passive: false });

  // ---- search and filters
  function read() { const s = sift(form); lit = s.lit; find('.found').textContent = s.found; return s; }
  form.addEventListener('input', () => {
    if (chosen >= 0) choose(-1);
    moved = !!read().lit?.size;
    if (moved) show(lit!, fitted * 3); else show();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    read();
    const q = plain(form.q.value.trim());
    if (!q || !lit?.size) return;
    const first = (i: number) => (dots[i].plain.startsWith(q) ? 2 : dots[i].plain.includes(q) ? 1 : 0);
    choose(rank.filter((i) => lit!.has(i)).sort((a, b) => first(b) - first(a))[0], true);
  });

  // ---- start in Obsidian 2D; only load 3D if the visitor previously chose 3D
  new MutationObserver(colours).observe(document.querySelector('meta[name="color-scheme"]')!, { attributes: true });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', colours);
  deepCanvas.hidden = true;
  colours();
  document.fonts.ready.then(draw);
  read();
  updateHint();
  if (deepWish()) requestAnimationFrame(() => setTimeout(() => setDeep(true, 1100)));
  return { choose };
}
