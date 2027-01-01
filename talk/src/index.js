/**
 * Likes, readers and comments of the blog: one small Cloudflare Worker with one D1 database.
 *   GET  /            readers of every article, for the blog page
 *   GET  /<article>   its likes, its readers, its comments that have been let through
 *   POST /<article>   {do: "like" | "unlike" | "read", who} or {do: "comment", name, text}
 *   /review           the page where the editor lets comments through (review.js)
 * The body is sent as plain text, so a browser asks once and not twice; the Origin check stands in for the second question.
 * The network address is used for the limits and never stored. A comment waits until the editor lets it through (/review or comments.mjs).
 */
import PAGES from '../pages.json';
import { review } from './review.js';

const MOST = { name: 60, text: 2000, bytes: 16_000, waiting: 300, given: 200 };
const WHO = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** Control characters, and the marks that turn text around. The invisible space between Khmer words (U+200B) stays. */
const HIDDEN = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const clean = (s) => (typeof s === 'string' ? s.replace(/\r\n?/g, '\n').replace(HIDDEN, ' ').replace(/\n{3,}/g, '\n\n').trim() : '');
const blank = (s) => !/[\p{L}\p{N}\p{S}]/u.test(s);

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const ours = env.ORIGINS.split(' ').includes(origin);
    const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin',
      ...(ours && { 'Access-Control-Allow-Origin': origin }),
    } });
    try {
      const page = new URL(request.url).pathname.slice(1);
      if (page === 'review') return await review(request, env);   // before everything else, and never open to other websites
      if (page && !PAGES.includes(page)) return answer(404, { error: 'page' });
      if (request.method === 'GET') return answer(200, await (page ? article(env.DB, page) : all(env.DB)));
      if (request.method !== 'POST' || !page) return answer(405, { error: 'method' });
      if (!ours) return answer(403, { error: 'origin' });

      const from = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (!(await env.WRITES.limit({ key: from })).success) return answer(429, { error: 'slow' });
      if (Number(request.headers.get('Content-Length') ?? 0) > MOST.bytes) return answer(413, { error: 'long' });
      const raw = await request.text();
      if (raw.length > MOST.bytes) return answer(413, { error: 'long' });
      let said;
      try { said = JSON.parse(raw); } catch { return answer(400, { error: 'body' }); }
      return said?.do === 'comment' ? await comment(said, page, env, from, answer) : await mark(said, page, env, answer);
    } catch (error) {
      console.error(error);
      return answer(500, { error: 'failed' });
    }
  },
};

async function all(db) {
  const { results } = await db.prepare('SELECT page, readers FROM totals').all();
  return Object.fromEntries(results.map((r) => [r.page, { readers: r.readers }]));
}

async function article(db, page) {
  const [totals, comments] = await db.batch([
    db.prepare('SELECT likes, readers FROM totals WHERE page = ?').bind(page),
    db.prepare('SELECT id, name, text, at FROM comments WHERE page = ? AND shown = 1 ORDER BY id DESC LIMIT ?').bind(page, MOST.given),
  ]);
  return { likes: 0, readers: 0, ...totals.results[0], comments: comments.results };
}

async function mark(said, page, { DB }, answer) {
  if (!WHO.test(said?.who)) return answer(400, { error: 'who' });
  const now = new Date().toISOString().slice(0, 10);   // the day is enough
  const change = {
    like: () => DB.prepare('INSERT OR IGNORE INTO likes (page, who, at) VALUES (?, ?, ?)').bind(page, said.who, now),
    unlike: () => DB.prepare('DELETE FROM likes WHERE page = ? AND who = ?').bind(page, said.who),
    read: () => DB.prepare('INSERT OR IGNORE INTO readers (page, who, at) VALUES (?, ?, ?)').bind(page, said.who, now),
  };
  if (!Object.hasOwn(change, said.do)) return answer(400, { error: 'do' });
  const [, totals] = await DB.batch([change[said.do](), DB.prepare('SELECT likes, readers FROM totals WHERE page = ?').bind(page)]);
  return answer(200, { likes: 0, readers: 0, ...totals.results[0] });
}

async function comment(said, page, { DB, COMMENTS }, from, answer) {
  const name = clean(said.name).replace(/\s+/g, ' '), text = clean(said.text);
  if (blank(name) || name.length > MOST.name) return answer(400, { error: 'name' });
  if (blank(text) || text.length > MOST.text) return answer(400, { error: 'text' });
  if (said.website) return answer(202, {});   // a field people never see: only programs fill it in
  if (!(await COMMENTS.limit({ key: from })).success) return answer(429, { error: 'slow' });
  // Sent twice by a double click, or too many already waiting: nothing is added.
  const { results: [now] } = await DB.prepare('SELECT COUNT(*) AS waiting, COALESCE(SUM(page = ?1 AND name = ?2 AND text = ?3), 0) AS same FROM comments WHERE shown = 0').bind(page, name, text).all();
  if (now.same) return answer(202, {});
  if (now.waiting >= MOST.waiting) return answer(503, { error: 'full' });
  await DB.prepare('INSERT INTO comments (page, name, text, at) VALUES (?, ?, ?, ?)').bind(page, name, text, new Date().toISOString()).run();
  return answer(202, {});
}
