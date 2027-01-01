/** npm test: starts the service on this computer with an empty database of its own, and uses it as browsers and as programs would. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unstable_startWorker } from 'wrangler';
import { fault, hidden, secret } from './password.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const store = mkdtempSync(join(tmpdir(), 'talk-'));
const run = (file, args, input) => execFileSync(process.execPath, [join(here, file), ...args], { cwd: here, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' } });
const local = ['--local', '--persist-to', store];
run('node_modules/wrangler/bin/wrangler.js', ['d1', 'migrations', 'apply', 'DB', ...local]);

const SITE = 'https://rathpiseyalpha.github.io', A = 'khmer-ai-2026', B = 'khmer-ai-startups-2026';
const start = (review) => unstable_startWorker({ config: join(here, 'wrangler.jsonc'), ...(review !== undefined && { bindings: { REVIEW: { type: 'secret_text', value: review } } }), dev: { server: { port: 0 }, inspector: false, persist: store, logLevel: 'error' } });
let worker = await start();
let visitor = 0;
const get = async (path = '', headers = { Origin: SITE }) => { const r = await worker.fetch(`http://talk/${path}`, { headers }); return { status: r.status, allow: r.headers.get('access-control-allow-origin'), ...(await r.json()) }; };
/** Every call comes from a new address, unless one is given. */
const post = async (path, body, { origin = SITE, ip = `10.0.${visitor >> 8}.${visitor++ & 255}` } = {}) => {
  const r = await worker.fetch(`http://talk/${path}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { ...(origin && { Origin: origin }), 'CF-Connecting-IP': ip } });
  return { status: r.status, allow: r.headers.get('access-control-allow-origin'), ...(await r.json()) };
};
/** The review page, as a browser would use it. `cookie` is what the browser kept. */
const HOME = 'http://talk';
const see = async (path = '/review', cookie = '') => { const r = await worker.fetch(HOME + path, { redirect: 'manual', headers: { ...(cookie && { Cookie: cookie }) } }); return { status: r.status, to: r.headers.get('location'), head: r.headers, text: await r.text() }; };
const press = async (form, { cookie = '', origin = HOME, ip = `10.1.${visitor >> 8}.${visitor++ & 255}` } = {}) => {
  const r = await worker.fetch(`${HOME}/review`, { method: 'POST', redirect: 'manual', body: new URLSearchParams(form).toString(), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': ip, ...(origin && { Origin: origin }), ...(cookie && { Cookie: cookie }) } });
  return { status: r.status, to: r.headers.get('location'), set: r.headers.get('set-cookie'), text: await r.text() };
};
const PASS = 'a throwaway, long one 7';
const first = secret(PASS), second = secret('another throwaway one 8');
const again = async (review) => { await worker.dispose(); worker = await start(review); };
let inside = '';   // the cookie of the editor
const tests = {
  'an article nobody has touched is empty': async () => assert.deepEqual(await get(A), { status: 200, allow: SITE, likes: 0, readers: 0, comments: [] }),
  'a heart counts once for each browser and can be taken back': async () => {
    const who = randomUUID();
    assert.equal((await post(A, { do: 'like', who })).likes, 1);
    assert.equal((await post(A, { do: 'like', who })).likes, 1);
    assert.equal((await post(A, { do: 'like', who: randomUUID() })).likes, 2);
    assert.equal((await post(A, { do: 'unlike', who })).likes, 1);
    assert.equal((await post(A, { do: 'unlike', who })).likes, 1);
    assert.equal((await get(B)).likes, 0);
  },
  'a reader counts once for each article': async () => {
    const who = randomUUID();
    await post(A, { do: 'read', who }); await post(A, { do: 'read', who }); await post(B, { do: 'read', who });
    const all = await get();
    assert.equal(all[A].readers, 1); assert.equal(all[B].readers, 1);
  },
  'other websites and unknown pages are refused': async () => {
    const like = { do: 'like', who: randomUUID() };
    for (const origin of ['https://example.com', 'null', `${SITE}.example.com`, 'http://rathpiseyalpha.github.io', null]) {
      const r = await post(B, like, { origin }); assert.equal(r.status, 403); assert.equal(r.allow, null);
    }
    assert.equal((await get(A, { Origin: 'https://example.com' })).allow, null);
    assert.equal((await post('another-page', like)).status, 404);
    assert.equal((await get('toString')).status, 404);
    assert.equal((await post('', like)).status, 405);
    assert.equal((await get(B)).likes, 0);
  },
  'broken requests are refused and change nothing': async () => {
    for (const body of ['', 'x', 'null', '[]', '{}', { do: 'like' }, { do: 'like', who: 'me' }, { do: 'like', who: 7 }, { do: 'constructor', who: randomUUID() }, { do: 'drop', who: randomUUID() }]) assert.equal((await post(B, body)).status, 400, JSON.stringify(body));
    assert.equal((await post(B, 'x'.repeat(20_000))).status, 413);
    assert.equal((await get(B)).likes, 0);
  },
  'a comment waits and does not show': async () => {
    assert.equal((await post(A, { do: 'comment', name: '  សុខា\n ', text: 'អត្ថបទ\u200bនេះ\u200bល្អ\u200bណាស់។\r\n\r\n\r\n\r\nសូមអរគុណ!' })).status, 202);
    assert.deepEqual((await get(A)).comments, []);
  },
  'empty, too long and program-made comments': async () => {
    const ok = { do: 'comment', name: 'Dara', text: 'Hello' };
    for (const [change, status, error] of [[{ name: ' ' }, 400, 'name'], [{ name: '\u200b' }, 400, 'name'], [{ name: 'x'.repeat(61) }, 400, 'name'], [{ text: '\n\n' }, 400, 'text'], [{ text: 'x'.repeat(2001) }, 400, 'text'], [{ text: ['x'] }, 400, 'text'], [{ website: 'http://spam.example' }, 202, undefined]]) {
      const r = await post(A, { ...ok, ...change }); assert.equal(r.status, status, JSON.stringify(change)); assert.equal(r.error, error);
    }
    assert.equal((await post(A, { ...ok, text: 'ក'.repeat(2000) })).status, 202);   // the longest Khmer comment fits
  },
  'a comment cannot hide or turn text, and a double click sends one': async () => {
    const nasty = { do: 'comment', name: 'A\u001b[2Jb', text: '<img src=x onerror=alert(1)> \u202egnp.exe\'); DROP TABLE comments;--' };
    await post(B, nasty); await post(B, nasty);
  },
  'one address cannot send many comments': async () => {
    const seen = [];
    for (let i = 0; i < 7; i++) seen.push((await post(B, { do: 'comment', name: 'Many', text: `Number ${i}` }, { ip: '10.9.9.9' })).status);
    assert.deepEqual(seen, [202, 202, 202, 202, 202, 429, 429]);
  },
  'the editor lets comments through, deletes and hides them': async () => {
    await worker.dispose();   // one program at a time uses the database file
    const out = run('comments.mjs', local, 's\nd\ns\ns\n\nq\n');
    assert.match(out, /^8 waiting\./); assert.match(out, /អត្ថបទ\u200bនេះ/); assert.ok(!out.includes('\u001b') && !out.includes('\u202e'));
    assert.match(run('comments.mjs', ['shown', ...local], '\nd\nq\n'), /^3 on the site\./);
    worker = await start();
    const a = (await get(A)).comments, b = (await get(B)).comments;
    assert.equal(a.length, 1); assert.equal(a[0].name, 'សុខា'); assert.equal(a[0].text, 'អត្ថបទ\u200bនេះ\u200bល្អ\u200bណាស់។\n\nសូមអរគុណ!');
    assert.deepEqual(Object.keys(a[0]).sort(), ['at', 'id', 'name', 'text']);
    assert.equal(b.length, 1); assert.equal(b[0].text, 'Number 0');
  },
  'without a password nobody gets into the review page': async () => {
    for (const nothing of [undefined, '', 'x', '.', `${'0'.repeat(64)}.`]) {
      await again(nothing);
      assert.equal((await see()).status, 503);
      for (const password of ['', 'undefined', 'x']) { const r = await press({ do: 'enter', password }); assert.equal(r.status, 503); assert.equal(r.set, null); }
    }
  },
  'only the right password opens it': async () => {
    await again(first);
    const shut = await see();
    assert.equal(shut.status, 200); assert.match(shut.text, /type="password"/); assert.ok(!shut.text.includes('Many') && !shut.text.includes('Waiting'));
    for (const form of [{ do: 'enter' }, { do: 'enter', password: '' }, { do: 'enter', password: PASS.toUpperCase() }, { do: 'enter', password: `${PASS} ` }, { do: 'enter', password: first }, { do: 'enter', password: first.split('.')[1] }]) {
      const r = await press(form); assert.equal(r.status, 401, JSON.stringify(form)); assert.equal(r.set, null);
    }
    const r = await press({ do: 'enter', password: PASS });
    assert.equal(r.status, 303); assert.equal(r.to, '/review');
    for (const part of ['__Host-review=', 'Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=2592000']) assert.ok(r.set.includes(part), part);
    assert.ok(!r.set.includes(PASS));
    inside = r.set.split(';')[0];
    assert.match((await see('/review', inside)).text, /Waiting \(4\)[^]*On the site \(2\)/);
  },
  'guessing is slowed down': async () => {   // exact only here: the published service counts roughly (README)
    const seen = [];
    for (let i = 0; i < 6; i++) seen.push((await press({ do: 'enter', password: `guess ${i}` }, { ip: '10.8.8.8' })).status);
    assert.deepEqual(seen, [401, 401, 401, 401, 401, 429]);
    assert.equal((await press({ do: 'enter', password: PASS }, { ip: '10.8.8.8' })).status, 429);
  },
  'made-up, changed and old cookies are worth nothing': async () => {
    const [until, number, mark] = inside.split('=')[1].split('.');
    const key = first.split('.')[0], signed = (words, as = 'session') => `__Host-review=${words}.${createHmac('sha256', key).update(`${as}:${words}`).digest('hex')}`;
    assert.match((await see('/review', signed(`${until}.${number}`))).text, /Waiting/);   // the sum of this test is the right one
    for (const cookie of [`__Host-review=${Number(until) + 1}.${number}.${mark}`, `__Host-review=${until}.${'0'.repeat(32)}.${mark}`, `__Host-review=${until}.${number}.${'0'.repeat(64)}`, `__Host-review=${until}.${number}.`, `review=${until}.${number}.${mark}`, signed(`${Date.now() - 1000}.${number}`), signed(`${until}.${number}`, 'password'), '__Host-review=']) {
      assert.ok(!(await see('/review', cookie)).text.includes('Waiting'), cookie);
      assert.equal((await press({ do: 'delete', id: '1' }, { cookie })).status, 401, cookie);
    }
  },
  'other websites cannot press the buttons or show the page': async () => {
    // wrangler turns https://talk into http://talk before the service sees it, so that one can only be tried on the published service.
    for (const origin of [SITE, 'https://example.com', 'null', `${HOME}:81`, `${HOME}.example.com`, null]) {
      assert.equal((await press({ do: 'delete', id: '1' }, { cookie: inside, origin })).status, 403, String(origin));
      assert.equal((await press({ do: 'enter', password: PASS }, { origin })).status, 403, String(origin));
    }
    const { head } = await see('/review', inside);
    assert.match(head.get('content-security-policy'), /default-src 'none'.*form-action 'self'.*frame-ancestors 'none'/);
    for (const [name, value] of [['x-frame-options', 'DENY'], ['cache-control', 'no-store'], ['referrer-policy', 'same-origin'], ['x-robots-tag', 'noindex, nofollow'], ['access-control-allow-origin', null]]) assert.equal(head.get(name), value, name);
  },
  'the page shows, hides and deletes, and a comment stays text': async () => {
    const list = await see('/review', inside);
    assert.ok(!/<script|<img|onerror="/i.test(list.text)); assert.equal(list.text.match(/Number \d/g).length, 4);
    const shown = await see('/review?list=shown', inside);
    assert.match(shown.text, /lang="km">សុខា</); assert.ok(shown.text.includes('អត្ថបទ\u200bនេះ\u200bល្អ'));
    const id = list.text.match(/name="id" value="(\d+)"/)[1];
    const act = async (what, more = {}) => press({ do: what, id, ...more }, { cookie: inside });
    assert.equal((await act('show')).to, '/review?done=show'); assert.equal((await get(B)).comments.length, 2);
    assert.match((await see('/review?done=show', inside)).text, /The comment is on the site/);
    assert.equal((await act('hide', { list: 'shown' })).to, '/review?list=shown&done=hide'); assert.equal((await get(B)).comments.length, 1);
    await act('delete'); assert.match((await see('/review', inside)).text, /Waiting \(3\)/);
    for (const form of [{ do: 'show' }, { do: 'show', id: '1 OR 1=1' }, { do: 'drop', id }, { do: 'constructor', id }, { id }]) assert.equal((await press(form, { cookie: inside })).status, 400, JSON.stringify(form));
    assert.equal((await see('/review?list=shown&p=99', inside)).to, '/review?list=shown'); assert.ok(!(await see('/review?done=<b>x', inside)).text.includes('<b>x'));
    assert.match((await see('/review?list=shown', inside)).text, /On the site \(2\)/);
    assert.equal((await get(B)).comments.filter((c) => c.text.startsWith('Number')).length, 1);   // the public sees only what was let through
  },
  'HTML in a comment is shown as written': async () => {
    await post(A, { do: 'comment', name: '"><script>x</script>', text: '</p><img src=x onerror=alert(1)> & more' });
    const { text } = await see('/review', inside);
    assert.ok(text.includes('&#60;script&#62;x') && text.includes('&#60;img src=x onerror=alert(1)&#62; &#38; more')); assert.ok(!/<script|<img/i.test(text));
  },
  'signing out and a new password close it': async () => {
    const out = await press({ do: 'leave' }, { cookie: inside });
    assert.equal(out.status, 303); assert.match(out.set, /__Host-review=; Max-Age=0/);
    await again(second);
    assert.ok(!(await see('/review', inside)).text.includes('Waiting')); assert.equal((await press({ do: 'enter', password: PASS })).status, 401);
    assert.equal((await press({ do: 'enter', password: 'another throwaway one 8' })).status, 303);
  },
  'a typed password is read right and never printed': async () => {
    let printed = '', raw = [];
    const stdin = Object.assign(new EventEmitter(), { setRawMode: (on) => raw.push(on), resume() {}, pause() {}, setEncoding() {} });
    const typed = hidden('New password:  ', { stdin, stdout: { write: (s) => { printed += s; } } });
    for (const part of ['a throwx', '\u007f', 'away, ', 'long one 78\b', '\r']) stdin.emit('data', part);   // typing, a mistake, a pasted piece
    assert.equal(await typed, PASS); assert.ok(!/throw|long/.test(printed)); assert.deepEqual(raw, [true, false]); assert.equal(stdin.listenerCount('data'), 0);
  },
  'weak passwords are refused': () => {
    for (const p of ['', 'short', 'aaaaaaaaaaaaaaaa', 'ពាក្យសម្ងាត់វែងណាស់', ' begins with a space', 'ends with a space ']) assert.ok(fault(p), p);
    assert.equal(fault(PASS), ''); assert.ok(!secret(PASS).includes(PASS)); assert.notEqual(secret(PASS), secret(PASS));
  },
};
let failed = 0;
try {
  for (const [name, test] of Object.entries(tests)) {
    try { await test(); console.log(`ok    ${name}`); } catch (error) { failed++; console.log(`FAIL  ${name}\n${error.stack}\n${error.stderr ?? ''}`); }
  }
} finally {
  await worker.dispose();
  rmSync(store, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(failed ? `${failed} failed` : `${Object.keys(tests).length} passed`);
process.exit(failed ? 1 : 0);
