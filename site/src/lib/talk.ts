/**
 * Likes, readers and comments come from our own small service (folder talk/ of the repository).
 * To switch everything off, empty `api`: the pages then carry no heart, no number, no comments and no script.
 */
import PAGES from '../../../talk/pages.json';

const LIVE = { api: 'https://khmer-ai-research-talk.hengrathpisey.workers.dev', /** The day counting began, shown on the About page. */ since: '2027-01-01' };
/** TALK_API lets a build on this computer use a service on this computer. */
export const TALK = process.env.TALK_API ? { api: process.env.TALK_API, since: '2027-01-01' } : LIVE;
if (TALK.api && !(/^https?:\/\/[^/]+$/.test(TALK.api) && /^20\d\d-\d\d-\d\d$/.test(TALK.since))) throw new Error('lib/talk.ts needs an address without a slash at its end, and the day counting began');

/** The name of an article in the service. */
export const slug = (path: string) => {
  const name = path.replace(/^blog\//, '').replace(/\/$/, '');
  if (!PAGES.includes(name)) throw new Error(`talk/pages.json does not know the article "${name}"`);
  return name;
};
