/** What every article shares: its texts in two languages, with links and counted numbers. */
import { REPO, safe } from '../lib/data';
import { whole, type Tools } from '../lib/lang';

export type Pair = [en: string, km: string];
export interface Piece { text: string; href?: string; strong?: boolean }
/** Links: [words](p:papers/) is a page of this site, [words](issue) a report on GitHub, anything else a web address or what the article adds. */
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

interface Options {
  /** Values for {names} in the texts. */
  counts: Record<string, number>;
  /** Links of the article's own, such as w:ID for a paper. */
  own?: (ref: string) => string | undefined;
  /** Set a short first sentence in bold, as the heading of its paragraph. */
  bold?: boolean;
}
export function reader({ counts, own, bold = false }: Options) {
  const target = (ref: string, L: Tools) => {
    if (ref === 'issue') return `${REPO}/issues/new`;
    if (ref.startsWith('p:')) return L.href(ref.slice(2));
    const href = own?.(ref) ?? ref;
    if (!safe(href)) throw new Error(`Not an address: ${ref}`);
    return href;
  };
  const plain = (pair: Pair, L: Tools) => whole(pair[L.lang === 'km' ? 1 : 0]).replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in counts)) throw new Error(`Nothing counts {${k}}`);
    return L.n(counts[k]);
  });
  /** One paragraph as pieces: a short first sentence, links, and the text between them. */
  const rich = (pair: Pair, L: Tools): Piece[] => {
    let text = plain(pair, L);
    const out: Piece[] = [];
    if (bold && /^[^.[]{3,40}\.\s/.test(pair[0])) {
      const end = text.search(L.lang === 'km' ? /។/ : /\./) + 1;
      out.push({ text: text.slice(0, end), strong: true });
      text = text.slice(end);
    }
    let at = 0;
    for (const m of text.matchAll(LINK)) {
      out.push({ text: text.slice(at, m.index) }, { text: m[1], href: target(m[2], L) });
      at = m.index + m[0].length;
    }
    out.push({ text: text.slice(at) });
    return out.filter((p) => p.text);
  };
  return { plain, rich };
}

/** Minutes to read, from the English words, so that both languages give the same number: Khmer does not put spaces between words. */
export const minutes = (pairs: Pair[]) => Math.max(1, Math.round(pairs.reduce((n, [en]) => n + en.replace(LINK, '$1').split(/\s+/).filter(Boolean).length, 0) / 220));

/** Both languages say the same thing about the same work: the same links and the same counted numbers, and on request the same digits. */
export function alike(pairs: Pair[], digits = false) {
  const refs = (s: string, rx: RegExp) => [...s.matchAll(rx)].map((m) => m[m.length - 1]).sort().join(' ');
  const checks = [LINK, /\{(\w+)\}/g, ...(digits ? [/(\d[\d,.]*\d|\d)/g] : [])];
  for (const [en, km] of pairs)
    for (const rx of checks) if (refs(en, rx) !== refs(km, rx)) throw new Error(`The two languages differ in links or numbers: ${en.slice(0, 80)}`);
}
