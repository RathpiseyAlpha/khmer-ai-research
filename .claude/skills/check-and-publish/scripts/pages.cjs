/*
 * Opens built pages in every width, bright and dark, English and Khmer, and reports sideways scrolling, missing pages and script errors.
 * Build first (npm run build in site/), then, from the project folder:
 *   node .claude/skills/check-and-publish/scripts/pages.cjs <folder for pictures> resources/?q=akara 'blog/khmer-ai-2026/@a[href*="claws"]'
 * After @ comes what to scroll to before the picture is taken. Pictures: 1280 bright and 375 dark, in both languages.
 */
const { createServer } = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('Playwright is missing. A cloud session has it; on your own computer: npm i -g playwright && npx playwright install chromium'); process.exit(2); }
const [out, ...pages] = process.argv.slice(2);
if (!pages.length) { console.error('Usage: pages.cjs <folder for pictures> <page> [<page>...]'); process.exit(2); }
const ROOT = path.resolve(__dirname, '../../../../site/dist'), BASE = process.env.BASE_PATH ?? '/khmer-ai-research';
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.xml': 'application/xml' };
fs.mkdirSync(out, { recursive: true });
const server = createServer((ask, answer) => {
  let p = decodeURIComponent(ask.url.split('?')[0]).replace(BASE, '');
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { answer.writeHead(404); return answer.end(); }
  answer.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(answer);
}).listen(0, async () => {
  const home = `http://localhost:${server.address().port}`, browser = await chromium.launch(), jobs = [], problems = [];
  for (const scheme of ['light', 'dark']) for (const width of [1920, 1366, 1280, 768, 375]) for (const lang of ['', 'km/']) for (const page of pages) jobs.push({ scheme, width, lang, page });
  const total = jobs.length;
  const work = async () => {
    for (let job; (job = jobs.pop());) {
      const { scheme, width, lang } = job, [address, find] = job.page.split(/@(.*)/s), at = `${lang || 'en/'}${address} ${width} ${scheme}`;
      const tab = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: scheme });
      await tab.route((url) => url.origin !== home, (r) => r.abort());     // a check never touches the published services
      tab.on('pageerror', (e) => problems.push(`${at}: ${e.message}`));
      const reply = await tab.goto(`${home}${BASE}/${lang}${address}`, { waitUntil: 'load' });
      if (reply.status() !== 200) problems.push(`${at}: not built`);
      await tab.evaluate(() => document.fonts.ready);
      const over = await tab.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) problems.push(`${at}: ${over} px too wide`);
      if ((width === 1280 && scheme === 'light') || (width === 375 && scheme === 'dark')) {
        if (find) await tab.locator(`${find} >> visible=true`).first().scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => problems.push(`${at}: ${find} is not on view`));
        if (/map\//.test(address)) await tab.waitForTimeout(2500);
        await tab.waitForTimeout(200);
        await tab.screenshot({ path: path.join(out, `${address.replace(/[^\w-]+/g, '_').replace(/_$/, '') || 'home'}-${width}-${lang ? 'km' : 'en'}.png`) });
      }
      await tab.close();
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  console.log(`${total} checked, ${problems.length} problems`, ...problems.map((p) => `\n  ${p}`));
  await browser.close(); server.close(); process.exitCode = problems.length ? 1 : 0;
});
