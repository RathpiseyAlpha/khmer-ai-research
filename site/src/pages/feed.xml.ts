import type { APIContext } from 'astro';
import { meta, works } from '../lib/data';
import { file } from '../lib/lang';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const stamp = (iso: string) => `${iso.length === 4 ? `${iso}-01-01` : iso.length === 7 ? `${iso}-01` : iso}T00:00:00Z`;

export function GET({ site }: APIContext) {
  const root = new URL(file(''), site).href;
  const newest = [...works].sort((a, b) => b.seen.localeCompare(a.seen) || b.date.localeCompare(a.date)).slice(0, 50);
  const entries = newest.map((w) => `<entry><title>${esc(w.title)}</title><id>${esc(`${root}#${w.id}`)}</id><link href="${esc(w.url)}"/><updated>${stamp(w.seen)}</updated><published>${stamp(w.date)}</published>${w.authors.slice(0, 10).map((a) => `<author><name>${esc(a.name)}</name></author>`).join('')}</entry>`);
  const body = `<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Khmer AI Research: new papers</title><id>${esc(root)}</id><link href="${esc(root)}"/><link rel="self" href="${esc(new URL(file('feed.xml'), site).href)}"/><author><name>Khmer AI Research</name></author><updated>${stamp(meta.built)}</updated>${entries.join('')}</feed>`;
  return new Response(body, { headers: { 'Content-Type': 'application/atom+xml; charset=utf-8' } });
}
