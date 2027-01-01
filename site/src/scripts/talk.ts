/** Likes, readers and comments of one article. If the service does not answer, the page stays as if it had none of this. */
interface Comment { id: number; name: string; text: string; at: string }
interface Mine { who: string; liked?: boolean; read?: boolean }
const root = document.querySelector<HTMLElement>('[data-talk]')!;
const api = `${root.dataset.talk}/${root.dataset.page}`;
const KEY = `khmer-ai-research:talk:${root.dataset.page}`;
const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const number = new Intl.NumberFormat('en');
const some = (n: number) => (n > 0 ? number.format(n) : '');

/** A random number for this article alone, kept in this browser, so that one browser counts once. */
let kept = true;
let mine: Mine = { who: crypto.randomUUID() };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch { kept = false; } };
try { const old = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (typeof old?.who === 'string') mine = old; } catch { /* unreadable: start again */ }

const send = (body: object) => fetch(api, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });

let likes = 0;
const hearts = all<HTMLButtonElement>('[data-like]');
const showLikes = () => hearts.forEach((b) => { b.setAttribute('aria-pressed', String(Boolean(mine.liked))); b.querySelector('[data-likes]')!.textContent = some(likes); });
const showReaders = (n: number) => all('[data-readers]').forEach((e) => { e.textContent = (n === 1 ? e.dataset.one! : e.dataset.readers!).replace('{n}', number.format(n)); e.hidden = n < 1; });

let busy = false;
const like = async () => {
  if (busy) return;
  busy = true;
  const before = likes, want = !mine.liked;
  mine.liked = want; likes = Math.max(0, likes + (want ? 1 : -1)); showLikes();   // at once; taken back if the service says no
  try {
    const r = await send({ do: want ? 'like' : 'unlike', who: mine.who });
    if (!r.ok) throw new Error(String(r.status));
    likes = (await r.json()).likes; save();
  } catch { mine.liked = !want; likes = before; }
  showLikes(); busy = false;
};
hearts.forEach((b) => b.addEventListener('click', like));

const list = root.querySelector<HTMLOListElement>('[data-list]')!;
const more = root.querySelector<HTMLButtonElement>('[data-more]')!;
const STEP = 10;
/** On a phone the form stands under the comments, so fewer of them come first. */
const FIRST = matchMedia('(min-width: 56rem)').matches ? STEP : 3;
const months = root.dataset.months!.split(',');
const day = (d: Date) => `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
const inKhmer = (s: string) => (s.match(/[\u1780-\u17ff]/g)?.length ?? 0) > s.length / 3;
const showComments = (comments: Comment[]) => {
  const row = root.querySelector('template')!.content;
  for (const c of comments) {
    const li = row.cloneNode(true) as DocumentFragment;
    // textContent: whatever somebody wrote stays text.
    for (const [selector, text] of [['strong', c.name], ['.said', c.text]]) { const e = li.querySelector<HTMLElement>(selector)!; e.textContent = text; e.lang = inKhmer(text) ? 'km' : 'en'; }
    const time = li.querySelector('time')!; time.dateTime = c.at; time.textContent = day(new Date(c.at));
    list.append(li);
  }
  const rows = [...list.children] as HTMLElement[];
  let open = FIRST;
  const cut = () => { rows.forEach((li, i) => { li.hidden = i >= open; }); more.hidden = open >= rows.length; };
  more.addEventListener('click', () => { const next = rows[open]; open += STEP; cut(); next.tabIndex = -1; next.focus(); });
  cut();
  root.querySelector<HTMLElement>('[data-none]')!.hidden = rows.length > 0;
  all('[data-comments]').forEach((e) => { e.textContent = some(rows.length); });
};

const form = root.querySelector('form')!;
const said = form.querySelector<HTMLElement>('[role="status"]')!;
const fields = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-error]')];
const empty = (f: HTMLInputElement | HTMLTextAreaElement) => !/[\p{L}\p{N}\p{S}]/u.test(f.value);
const mark = (f: HTMLInputElement | HTMLTextAreaElement, wrong: boolean) => {
  const text = document.getElementById(f.dataset.error!)!;
  text.hidden = !wrong;
  if (wrong) { f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', text.id); } else { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); }
};
fields.forEach((f) => f.addEventListener('input', () => { if (!empty(f)) mark(f, false); }));
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = form.querySelector('[type="submit"]')!;
  if (button.getAttribute('aria-disabled') === 'true') return;
  fields.forEach((f) => mark(f, empty(f)));
  const wrong = fields.find(empty);
  said.textContent = '';
  if (wrong) { wrong.focus(); return; }
  button.setAttribute('aria-disabled', 'true');
  try {
    const r = await send({ do: 'comment', ...Object.fromEntries(new FormData(form)) });
    if (r.ok) form.querySelector('textarea')!.value = '';
    said.textContent = (r.ok ? form.dataset.sent : r.status === 429 ? form.dataset.slow : form.dataset.failed)!;
  } catch { said.textContent = form.dataset.failed!; }   // the words stay in the form
  button.removeAttribute('aria-disabled');
});

/** A reader: the page was in view for 30 seconds and was scrolled. Programs that test the page do not count. */
const watch = () => {
  save();
  if (mine.read || !kept || navigator.webdriver) return;
  let seconds = 0, moved = false;
  addEventListener('scroll', () => { moved ||= scrollY > innerHeight / 2; }, { passive: true });
  const clock = setInterval(async () => {
    if (document.visibilityState === 'visible') seconds++;
    if (seconds < 30 || !moved) return;
    clearInterval(clock);
    try { const r = await send({ do: 'read', who: mine.who }); if (r.ok) { mine.read = true; save(); showReaders((await r.json()).readers); } } catch { /* counted another time */ }
  }, 1000);
};

try {
  const r = await fetch(api, { signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(String(r.status));
  const now: { likes: number; readers: number; comments: Comment[] } = await r.json();
  likes = now.likes; showLikes(); showReaders(now.readers); showComments(now.comments);
  for (const e of [root, ...all('[data-like], [data-go]')]) e.hidden = false;
  if (location.hash === '#comments') root.scrollIntoView();
  watch();
} catch { /* nothing is shown */ }
