/** Every article, newest first. A new article is added here. */
import * as papers from './khmer-ai-2026';
import * as papersText from './khmer-ai-2026/article';
import * as makers from './khmer-ai-startups-2026';
import * as makersText from './khmer-ai-startups-2026/article';
import { minutes } from './text';
import type { Tools } from '../lib/lang';

const ALL = [
  { ...makers, ...makersText },
  { ...papers, ...papersText },
].map((p) => ({ day: p.FROZEN, path: p.PATH, minutes: minutes([p.LEAD, ...p.SECTIONS.flatMap((s: { text: typeof p.LEAD[]; list?: typeof p.LEAD[] }) => [...s.text, ...(s.list ?? [])])]), title: p.TITLE, lead: p.LEAD, plain: p.plain }));

export const posts = (L: Tools) => ALL.map((p) => ({ day: p.day, path: p.path, minutes: p.minutes, title: p.plain(p.title, L), lead: p.plain(p.lead, L) }));
