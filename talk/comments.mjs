/**
 * npm run comments            read the waiting comments one by one: show, delete, or leave for later
 * npm run comments -- shown   look through the comments on the site again, to take one back or delete it
 * Works on the real database. Other arguments go to wrangler (--local and --persist-to are for the tests).
 */
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const shown = args[0] === 'shown' ? 1 : 0;
const rest = args.slice(shown);
const where = rest.includes('--local') ? rest : ['--remote', ...rest];
const wrangler = fileURLToPath(new URL('node_modules/wrangler/bin/wrangler.js', import.meta.url));
/** Only whole numbers from this file are ever put into a command. */
const sql = (command) => JSON.parse(execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'DB', ...where, '--json', '--command', command], { cwd: fileURLToPath(new URL('.', import.meta.url)), encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }))[0].results;
/** A comment must not be able to send commands to the terminal. */
const safe = (s) => s.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ');

const rows = sql(`SELECT id, page, name, text, at FROM comments WHERE shown = ${shown} ORDER BY id`);
console.log(rows.length ? `${rows.length} ${shown ? 'on the site' : 'waiting'}.` : shown ? 'No comments on the site.' : 'No comments are waiting.');
const ask = createInterface({ input: process.stdin, output: process.stdout });
const answers = ask[Symbol.asyncIterator]();
for (const [i, r] of rows.entries()) {
  console.log(`\n${i + 1} of ${rows.length}   ${r.at.slice(0, 16).replace('T', ' ')} UTC   ${r.page}\n${safe(r.name)}:\n${safe(r.text)}\n`);
  process.stdout.write(shown ? '[h] hide   [d] delete   [Enter] keep   [q] stop: ' : '[s] show on the site   [d] delete   [Enter] later   [q] stop: ');
  const { value = 'q' } = await answers.next();
  const key = value.trim().toLowerCase();
  if (key === 'q') break;
  if (key === 'd') { sql(`DELETE FROM comments WHERE id = ${Number(r.id)}`); console.log('Deleted.'); }
  else if (key === (shown ? 'h' : 's')) { sql(`UPDATE comments SET shown = ${1 - shown} WHERE id = ${Number(r.id)}`); console.log(shown ? 'Hidden. It waits again.' : 'On the site now.'); }
}
ask.close();
