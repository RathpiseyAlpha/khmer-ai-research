/** Places the dots of a map once, at build time, so that every visitor gets the same picture. */
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';

export interface Spot extends SimulationNodeDatum { r: number; push?: number }
export interface Line { a: number; b: number; long: number; pull?: number }
export interface Physics { push: number; wide: number; tall: number }

/** d3-force has its own fixed random numbers: the same data always gives the same map. */
export function layout<T extends Spot>(spots: T[], lines: Line[], { push, calm = 420, wide = 0.048, tall = 0.072 }: { push: number; calm?: number; wide?: number; tall?: number }) {
  const link = forceLink(lines.map((l) => ({ source: l.a, target: l.b, long: l.long, pull: l.pull }))).distance((l) => l.long);
  const usual = link.strength();
  link.strength((l, i, all) => l.pull ?? usual(l, i, all));
  forceSimulation(spots)
    .force('link', link)
    .force('apart', forceManyBody<T>().strength((d) => -(d.push ?? push)).distanceMax(420))
    .force('room', forceCollide<T>((d) => d.r + 3))
    .force('x', forceX(0).strength(wide))
    .force('y', forceY(0).strength(tall))      // balanced organic cluster, slightly wider than tall
    .stop()
    .tick(calm);
  return spots.map((d) => [Math.round(d.x!), Math.round(d.y!)] as const);
}
