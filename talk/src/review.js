/**
 * /review: the page where the editor lets comments through. One password, no accounts.
 * It has no script at all: plain forms, so nothing written in a comment can run here.
 * REVIEW is a secret made by password.mjs: a random key and a fingerprint of the password made with that key.
 * The password itself is never sent to Cloudflare to be kept. A new password brings a new key, and that signs out every device.
 */
const DAYS = 30, MANY = 20, LONGEST = 2000;
const SECRET = /^([0-9a-f]{64})\.([0-9a-f]{64})$/;
const COOKIE = '__Host-review';
const DONE = { show: 'The comment is on the site.', hide: 'The comment is hidden. It waits again.', delete: 'The comment is deleted.' };

const bytes = (s) => new TextEncoder().encode(s);
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function sign(key, words) {
  const k = await crypto.subtle.importKey('raw', bytes(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, bytes(words)));
}
/** Takes equally long whether the first letter is wrong or the last. Both sides are fingerprints of one length. */
const same = (a, b) => a.length === b.length && crypto.subtle.timingSafeEqual(bytes(a), bytes(b));

/** The cookie: when it ends, a random number, and a signature over both. */
async function ticket(key) {
  const words = `${Date.now() + DAYS * 86_400_000}.${hex(crypto.getRandomValues(new Uint8Array(16)))}`;
  return `${words}.${await sign(key, `session:${words}`)}`;
}
async function known(request, key) {
  const [, until, number, mark] = request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-review=(\d{13})\.([0-9a-f]{32})\.([0-9a-f]{64})(?:;|$)/) ?? [];
  return Boolean(mark) && Number(until) > Date.now() && same(mark, await sign(key, `session:${until}.${number}`));
}

const safe = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lang = (s) => ((s.match(/[\u1780-\u17ff]/g)?.length ?? 0) > s.length / 3 ? 'km' : 'en');
const when = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Phnom_Penh', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const STYLE = `
:root { color-scheme: light dark; --paper: light-dark(#fff, #17131b); --ink: light-dark(#1d1622, #f2edf5); --quiet: light-dark(#665d6e, #ada4b6); --line: light-dark(#e6e1e9, #352e3d); --edge: light-dark(#8b8194, #7d7389); --wash: light-dark(#f8f5f9, #211b27); }
*, *::before, *::after { box-sizing: border-box; } * { margin: 0; }
html { font: 100%/1.55 system-ui, 'Noto Sans Khmer', 'Khmer OS', sans-serif; background: var(--paper); color: var(--ink); -webkit-text-size-adjust: 100%; scrollbar-gutter: stable; }
body { padding: clamp(1rem, 3vw, 2.5rem) clamp(1rem, 4vw, 4rem) 4rem; display: grid; gap: 1.25rem; }
:lang(km) { line-height: 1.9; }
header, nav, .pages { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1.5rem; }
header { justify-content: space-between; }
h1 { font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2.1rem); line-height: 1.2; }
a { color: inherit; text-underline-offset: 0.22em; overflow-wrap: anywhere; }
nav a { display: inline-flex; align-items: center; min-block-size: 2.75rem; color: var(--quiet); text-decoration: none; border-block-end: 2px solid transparent; }
nav a[aria-current] { color: var(--ink); font-weight: 600; border-color: currentColor; }
:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; border-radius: 2px; }
button, summary, input { font: inherit; color: inherit; min-block-size: 2.75rem; border-radius: 4px; }
button, summary { display: inline-flex; align-items: center; justify-content: center; padding-inline: 1rem; border: 1px solid var(--edge); background: var(--paper); cursor: pointer; list-style: none; }
button:hover, summary:hover { background: var(--wash); }
summary::-webkit-details-marker { display: none; }
.main { background: var(--ink); border-color: var(--ink); color: var(--paper); font-weight: 600; }
.main:hover { background: var(--ink); opacity: 0.88; }
.quiet { color: var(--quiet); } .told { font-weight: 600; }
ol { list-style: none; padding: 0; }
li { display: grid; gap: 0.75rem 2rem; padding-block: 1.25rem; border-block-start: 1px solid var(--line); }
li strong, .said { overflow-wrap: anywhere; } .said { font-size: 1.125rem; white-space: pre-line; }
.acts { display: flex; flex-wrap: wrap; align-items: start; gap: 0.5rem; align-content: start; }
details[open] { display: flex; flex-wrap: wrap; gap: 0.5rem; }
details[open] span:first-child, details:not([open]) span:last-child { display: none; }
.enter { display: grid; gap: 0.5rem; justify-items: start; } .enter label { font-weight: 600; }
.enter input { inline-size: min(100%, 24rem); padding-inline: 0.75rem; border: 1px solid var(--edge); background: var(--paper); font-size: 1rem; }
[hidden] { display: none; }
@media (min-width: 62rem) { li { grid-template-columns: 15rem minmax(0, 1fr) 21rem; } .acts { justify-content: end; } }`;

function html(status, body, more = {}) {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)));
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Comments to review</title><style nonce="${nonce}">${STYLE}</style></head>
<body>${body}</body></html>`, { status, headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY',
    // "no-referrer" would make browsers send "Origin: null" with our own forms, and they would be refused below.
    'Referrer-Policy': 'same-origin', 'Strict-Transport-Security': 'max-age=31536000',
    'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`, ...more,
  } });
}
const plain = (status, words) => html(status, `<h1>Comments</h1><p>${words}</p>`);
const door = (status, words = '') => html(status, `<h1>Comments</h1>
<form class="enter" method="post" action="/review">
  <input name="username" value="editor" autocomplete="username" hidden>
  <label for="password">Password</label>
  <input id="password" name="password" type="password" autocomplete="current-password" required>
  ${words && `<p class="told" role="alert">${words}</p>`}
  <button class="main" name="do" value="enter">Sign in</button>
</form>`);
const go = (to, more = {}) => new Response(null, { status: 303, headers: { Location: to, 'Cache-Control': 'no-store', ...more } });
const cookie = (value, seconds) => ({ 'Set-Cookie': `${COOKIE}=${value}; Max-Age=${seconds}; Path=/; Secure; HttpOnly; SameSite=Lax` });

/** Where in the lists the editor is: /review, /review?list=shown&p=2 */
const place = (from) => ({ shown: from.get('list') === 'shown' ? 1 : 0, p: /^[1-9]\d{0,3}$/.test(from.get('p') ?? '') ? Number(from.get('p')) : 1 });
const address = ({ shown, p }, done) => {
  const q = new URLSearchParams({ ...(shown && { list: 'shown' }), ...(p > 1 && { p: String(p) }), ...(done && { done }) }).toString();
  return `/review${q && `?${q}`}`;
};

export async function review(request, env) {
  const url = new URL(request.url);
  if (!['GET', 'POST'].includes(request.method)) return plain(405, 'This page does not know that request.');
  // Without a proper secret nobody gets in, whatever is typed.
  const [, key, fingerprint] = SECRET.exec(env.REVIEW ?? '') ?? [];
  if (!key) return plain(503, 'No password has been set yet. Run "npm run password" in the folder talk/.');

  if (request.method === 'GET') return (await known(request, key)) ? lists(url.searchParams, env) : door(200);

  // Only the buttons of this very page may press anything.
  if (request.headers.get('Origin') !== url.origin) return plain(403, 'This came from another page and was refused.');
  const raw = await request.text();
  if (raw.length > LONGEST) return plain(413, 'This was too long.');
  const said = new URLSearchParams(raw);
  const what = said.get('do');
  if (what === 'enter') {
    const from = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    if (!(await env.TRIES.limit({ key: from })).success) return door(429, 'Too many tries. Wait a minute and try again.');
    if (!same(fingerprint, await sign(key, `password:${said.get('password') ?? ''}`))) return door(401, 'That is not the password.');
    return go('/review', cookie(await ticket(key), DAYS * 86_400));
  }
  if (!(await known(request, key))) return door(401, 'Please sign in again.');
  if (what === 'leave') return go('/review', cookie('', 0));
  const id = said.get('id') ?? '';
  if (!Object.hasOwn(DONE, what ?? '') || !/^\d{1,15}$/.test(id)) return plain(400, 'This page does not know that button.');
  await (what === 'delete' ? env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(Number(id)) : env.DB.prepare('UPDATE comments SET shown = ? WHERE id = ?').bind(what === 'show' ? 1 : 0, Number(id))).run();
  return go(address(place(said), what));
}

async function lists(from, { DB, BLOG }) {
  const at = place(from);
  const [counts, found] = await DB.batch([
    DB.prepare('SELECT shown, COUNT(*) AS n FROM comments GROUP BY shown'),
    // Waiting: the oldest first. On the site: the newest first.
    DB.prepare(`SELECT id, page, name, text, at FROM comments WHERE shown = ? ORDER BY id ${at.shown ? 'DESC' : 'ASC'} LIMIT ? OFFSET ?`).bind(at.shown, MANY, (at.p - 1) * MANY),
  ]);
  const n = [0, 1].map((k) => counts.results.find((r) => r.shown === k)?.n ?? 0);
  const last = Math.max(1, Math.ceil(n[at.shown] / MANY));
  if (at.p > last) return go(address({ ...at, p: last }, Object.hasOwn(DONE, from.get('done') ?? '') ? from.get('done') : ''));   // the last one of a page was handled
  const hidden = `${at.shown ? '<input type="hidden" name="list" value="shown">' : ''}${at.p > 1 ? `<input type="hidden" name="p" value="${at.p}">` : ''}`;
  const row = (c) => `<li>
  <div><p><strong lang="${lang(c.name)}">${safe(c.name)}</strong></p><p class="quiet">${when.format(new Date(c.at))}</p><p class="quiet"><a href="${safe(`${BLOG}${c.page}/`)}" target="_blank" rel="noopener">${safe(c.page)}</a></p></div>
  <p class="said" lang="${lang(c.text)}">${safe(c.text)}</p>
  <form class="acts" method="post" action="/review">${hidden}<input type="hidden" name="id" value="${Number(c.id)}">
    ${at.shown ? '<button name="do" value="hide">Hide</button>' : '<button class="main" name="do" value="show">Show on the site</button>'}
    <details><summary><span>Delete</span><span>Cancel</span></summary><button name="do" value="delete">Yes, delete for good</button></details>
  </form></li>`;
  const tab = (shown, words) => `<a href="${address({ shown, p: 1 })}"${at.shown === shown ? ' aria-current="page"' : ''}>${words} (${n[shown]})</a>`;
  const done = DONE[Object.hasOwn(DONE, from.get('done') ?? '') ? from.get('done') : ''];
  return html(200, `<header><h1>Comments</h1><form method="post" action="/review"><button name="do" value="leave">Sign out</button></form></header>
<nav aria-label="Lists">${tab(0, 'Waiting')}${tab(1, 'On the site')}</nav>
${done ? `<p class="told" role="status">${done}</p>` : ''}
${found.results.length ? `<ol>${found.results.map(row).join('')}</ol>` : `<p class="quiet">${at.shown ? 'No comments on the site.' : 'No comments are waiting.'}</p>`}
${last > 1 ? `<p class="pages">${at.p > 1 ? `<a href="${safe(address({ ...at, p: at.p - 1 }))}">Previous</a>` : ''}<span class="quiet">Page ${at.p} of ${last}</span>${at.p < last ? `<a href="${safe(address({ ...at, p: at.p + 1 }))}">Next</a>` : ''}</p>` : ''}`);
}
