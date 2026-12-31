/** The article on private makers of Khmer AI put together: its list, its counts, and its links checked. */
import { LEAD, SECTIONS, SUMMARY, TITLE } from './article';
import { ENTRIES, type Entry, type Field, type Kind } from './list';
import { safe } from '../../lib/data';
import { STRINGS } from '../../lib/strings';
import { alike, reader, type Pair } from '../text';

export const PATH = 'blog/khmer-ai-startups-2026/';
export const FROZEN = '2026-12-31';
export const FIELDS: Field[] = ['speech', 'reading', 'writing', 'assistant', 'work', 'learning', 'safety'];
export const KINDS: Kind[] = ['company', 'person', 'code'];

/** Everything with a date in 2026, oldest first. New is only what opened, or came out for the first time; a first trace proves less. */
export const dated = ENTRIES.filter((e) => e.date?.startsWith('2026')).sort((a, b) => (a.date! < b.date! ? -1 : 1));
export const fresh = dated.filter((e) => e.event !== 'seen');
export const counts: Record<string, number> = {
  total: ENTRIES.length, fresh: fresh.length, late: fresh.filter((e) => e.date! >= '2026-07').length,
  traces: dated.length - fresh.length, undated: ENTRIES.filter((e) => !e.date).length,
};
const byId = new Map(ENTRIES.map((e) => [e.id, e]));
export const getEntry = (id: string): Entry => { const e = byId.get(id); if (!e) throw new Error(`The list has no entry "${id}"`); return e; };
export const { plain, rich } = reader({ counts, own: (ref) => (ref.startsWith('e:') ? getEntry(ref.slice(2)).url : undefined) });

// The two languages carry the same links and the same digits, and every entry can be checked.
alike([TITLE, SUMMARY, LEAD, ...SECTIONS.flatMap((s) => [s.title, ...s.text])], true);
alike(ENTRIES.flatMap((e) => [e.what, e.price, e.claim, e.note, e.place].filter((p): p is Pair => Boolean(p))), true);
if (byId.size !== ENTRIES.length) throw new Error('Two entries of the list share an id');
for (const e of ENTRIES) {
  if (!e.date !== !e.event) throw new Error(`"${e.id}" needs a date and an event, or neither`);
  if (e.date && !/^20\d\d-(0[1-9]|1[0-2])(-[0-3]\d)?$/.test(e.date)) throw new Error(`"${e.id}" has no real date: ${e.date}`);
  if (![e.url, ...(e.sources ?? []).map((s) => s[1])].every(safe)) throw new Error(`"${e.id}" has a link that is not an address`);
  if (e.event && !STRINGS[`firm.${e.event}`]) throw new Error(`strings.ts has no text for "firm.${e.event}"`);
}
