/** The blog page: how many people read each article. Nothing is shown when the service does not answer. */
const list = document.querySelector<HTMLElement>('[data-talk]')!;
const number = new Intl.NumberFormat('en');
try {
  const r = await fetch(list.dataset.talk!, { signal: AbortSignal.timeout(15_000) });
  const pages: Record<string, { readers: number }> = r.ok ? await r.json() : {};
  for (const e of list.querySelectorAll<HTMLElement>('[data-readers]')) {
    const n = pages[e.dataset.page!]?.readers ?? 0;
    e.textContent = (n === 1 ? e.dataset.one! : e.dataset.readers!).replace('{n}', number.format(n));
    e.hidden = n < 1;
  }
} catch { /* nothing is shown */ }
