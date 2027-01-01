/** npm test: starts the service on this computer with an empty database of its own, and uses it as browsers and as programs would. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unstable_startWorker } from 'wrangler';

const here = fileURLToPath(new URL('.', import.meta.url));
const store = mkdtempSync(join(tmpdir(), 'talk-'));
const run = (file, args, input) => execFileSync(process.execPath, [join(here, file), ...args], { cwd: here, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' } });
const local = ['--local', '--persist-to', store];
run('node_modules/wrangler/bin/wrangler.js', ['d1', 'migrations', 'apply', 'DB', ...local]);

const SITE = 'https://rathpiseyalpha.github.io', A = 'khmer-ai-2026', B = 'khmer-ai-startups-2026';
const start = () => unstable_startWorker({ config: join(here, 'wrangler.jsonc'), dev: { server: { port: 0 }, inspector: false, persist: store, logLevel: 'error' } });
let worker = await start();
let visitor = 0;
const get = async (path = '', headers = { Origin: SITE }) => { const r = await worker.fetch(`http://talk/${path}`, { headers }); return { status: r.status, allow: r.headers.get('access-control-allow-origin'), ...(await r.json()) }; };
/** Every call comes from a new address, unless one is given. */
const post = async (path, body, { origin = SITE, ip = `10.0.${visitor >> 8}.${visitor++ & 255}` } = {}) => {
  const r = await worker.fetch(`http://talk/${path}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { ...(origin && { Origin: origin }), 'CF-Connecting-IP': ip } });
  return { status: r.status, allow: r.headers.get('access-control-allow-origin'), ...(await r.json()) };
};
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
