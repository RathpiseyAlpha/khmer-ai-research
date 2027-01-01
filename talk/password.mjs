/**
 * npm run password: sets the password of the page /review, or a new one. A new one signs out every device.
 * What is sent to Cloudflare is a random key and a fingerprint of the password, never the password.
 */
import { spawnSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const LEAST = 12;
/** The same sum as in src/review.js. */
export function secret(password) {
  const key = randomBytes(32).toString('hex');
  return `${key}.${createHmac('sha256', key).update(`password:${password}`).digest('hex')}`;
}
/** Letters, digits, signs and spaces that every keyboard has, so that it can be typed on a phone as well. */
export const fault = (p) => (!/^[\x20-\x7e]*$/.test(p) ? 'Use only English letters, digits, spaces and signs.' : p !== p.trim() ? 'Do not begin or end with a space.' : p.length < LEAST ? `Use at least ${LEAST} characters.` : new Set(p).size < 5 ? 'Use more different characters.' : '');

/** Reads one line and shows a dot for each character. */
export function hidden(question, { stdin, stdout } = process) {
  return new Promise((done) => {
    let line = '';
    stdout.write(question);
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const hear = (typed) => {
      for (const c of typed) {
        if (c === '\u0003') { stdout.write('\nStopped. Nothing was changed.\n'); stdin.setRawMode(false); process.exit(1); }
        if (c === '\r' || c === '\n') { stdin.off('data', hear); stdin.setRawMode(false); stdin.pause(); stdout.write('\n'); return done(line); }
        if (c === '\u007f' || c === '\b') { if (line) { line = line.slice(0, -1); stdout.write('\b \b'); } } else if (c >= ' ') { line += c; stdout.write('•'); }
      }
    };
    stdin.on('data', hear);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.stdin.isTTY) { console.error('Run this in a terminal window: the password is typed by hand.'); process.exit(1); }
  console.log(`Choose the password for the review page: at least ${LEAST} characters, and not one that you use elsewhere.`);
  let chosen;
  for (;;) {
    chosen = await hidden('New password:  ');
    const wrong = fault(chosen);
    if (wrong) { console.log(`${wrong} Try again.\n`); continue; }
    if ((await hidden('Once more:     ')) === chosen) break;
    console.log('The two were different. Try again.\n');
  }
  const here = fileURLToPath(new URL('.', import.meta.url));
  const sent = spawnSync(process.execPath, [fileURLToPath(new URL('node_modules/wrangler/bin/wrangler.js', import.meta.url)), 'secret', 'put', 'REVIEW'], { cwd: here, input: secret(chosen), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_HIDE_BANNER: 'true', WRANGLER_SEND_METRICS: 'false' } });
  if (sent.status === 0) console.log('\nPASSWORD SAVED. Every device has to sign in with it now.');
  else { console.log(`\nNOT SAVED.\n${sent.stdout}\n${sent.stderr}`); process.exit(1); }
}
