/**
 * npm run share: photographs the preview pictures (src/pages/[...lang]/share/) into src/share/, 1200 by 630.
 * Needs Google Chrome, because it shapes Khmer letters correctly. Set CHROME when it is not in the usual place.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dev } from 'astro';

const W = 1200, H = 630, LIMIT = 300_000;
const { CARDS } = await import('../src/share/cards.ts');
const chromePath = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p));
if (!chromePath) throw new Error('Google Chrome was not found. Give its path in CHROME.');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await dev({ root: new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), logLevel: 'error', server: { port: 4391 } });
const profile = mkdtempSync(join(tmpdir(), 'share-'));
const chrome = spawn(chromePath, ['--headless=new', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const problems = [];
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 300 && !existsSync(portFile); i++) await sleep(100);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0, loaded = () => {};
  const waiting = new Map();
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { waiting.get(m.id)(m.result ?? m.error); waiting.delete(m.id); } else if (m.method === 'Page.loadEventFired') loaded(); };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

  // Runs in the page: the fonts must be the site's own, and nothing may leave the picture or lie on the title.
  const check = async (lang) => {
    await document.fonts.ready;
    const bad = [], has = (name) => [...document.fonts].some((f) => f.family.includes(name) && f.status === 'loaded');
    if (!has('Instrument Sans')) bad.push('the Latin font is missing');
    if (lang === 'km' && !has('Inter Khmer')) bad.push('the Khmer font is missing');
    const box = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const title = box(document.querySelector('h1')), art = document.querySelector('.art'), a = art.getBoundingClientRect();
    if (title.right > 1200 - 40 || title.top < 0 || title.bottom > 630 - 20) bad.push(`the title leaves the picture: ${JSON.stringify(title)}`);
    const marks = [...art.querySelectorAll('i, li, circle')].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
    const words = [...document.querySelector('.words').children].map(box);
    if (marks.some((m) => words.some((w) => m.top < w.bottom + 10 && m.bottom > w.top && m.left < w.right + 10 && m.right > w.left))) bad.push('the drawing touches the words');
    // The map of people runs over the edge on purpose.
    if (!document.body.matches('.site') && (a.top < 0 || marks.some((m) => m.bottom > 630 - 24 || m.right > 1200 - 40 + 1))) bad.push('the drawing leaves the picture');
    return bad;
  };
  for (const lang of ['en', 'km']) for (const card of CARDS) {
    const load = new Promise((r) => { loaded = r; });
    await send('Page.navigate', { url: `http://localhost:4391${process.env.BASE_PATH ?? '/khmer-ai-research'}/${lang === 'km' ? 'km/' : ''}share/${card}/` });
    await load;
    const found = await send('Runtime.evaluate', { expression: `(${check})('${lang}')`, awaitPromise: true, returnByValue: true });
    const bad = found.result?.value ?? ['the page did not answer'];
    const picture = Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
    if (picture.length > LIMIT) bad.push(`${picture.length} bytes is too big for some apps`);
    writeFileSync(new URL(`../src/share/${lang}-${card}.png`, import.meta.url), picture);
    console.log(`${lang}-${card}.png`, picture.length, bad.join('; ') || 'ok');
    problems.push(...bad);
  }
  ws.close();
} finally {
  chrome.kill();
  await server.stop();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may hold it a moment longer */ }
}
process.exit(problems.length ? 1 : 0);
