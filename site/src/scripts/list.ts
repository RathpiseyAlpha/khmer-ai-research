/**
 * Search, filter, sort and page through one list that is already in the page.
 * Each control is named after the data attribute it reads, so every list page
 * shares this file. The state lives in the address and can be shared.
 */
const SIZE = 25;
const form = document.querySelector<HTMLFormElement>('form[data-list]');
if (form) {
  const list = document.querySelector<HTMLElement>(form.dataset.list!)!;
  const rows = [...list.children] as HTMLElement[];
  const tally = document.querySelector<HTMLElement>('[data-tally]')!;
  const none = document.querySelector<HTMLElement>('[data-none]')!;
  const nav = document.querySelector<HTMLElement>('[data-pages]')!;
  const fields = [...form.elements].filter((e): e is HTMLInputElement | HTMLSelectElement => 'name' in e && Boolean((e as HTMLInputElement).name));
  const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f\u200b]/g, '').toLowerCase();
  const words = new Map(rows.map((r) => [r, fold(r.dataset.words ?? '')]));
  let sequence = rows;
  let order = '';
  let page = 1;

  const valueOf = (f: HTMLInputElement | HTMLSelectElement) => (f instanceof HTMLInputElement && f.type === 'checkbox' ? (f.checked ? '1' : '') : f.value.trim());

  function read() {
    const query = new URLSearchParams(location.search);
    for (const f of fields) {
      const value = query.get(f.name) ?? '';
      if (f instanceof HTMLInputElement && f.type === 'checkbox') f.checked = value === '1';
      else if (f instanceof HTMLSelectElement) f.value = [...f.options].some((o) => o.value === value) ? value : f.options[0].value;
      else f.value = value;
    }
    page = Math.max(1, Math.floor(Number(query.get('page'))) || 1);
  }

  /** The address of a page of this list, with the filters as they are now. */
  function address(n: number) {
    const query = new URLSearchParams();
    for (const f of fields) {
      const value = valueOf(f);
      if (value && !(f instanceof HTMLSelectElement && value === f.options[0].value)) query.set(f.name, value);
    }
    if (n > 1) query.set('page', String(n));
    return `${location.pathname}${query.size ? `?${query}` : ''}`;
  }

  function sort(by: string) {
    if (!by || by === order) return;
    const [key, way] = by.split('-');
    const first = (form!.elements.namedItem('sort') as HTMLSelectElement).options[0].value;
    if (order || by !== first) {   // the page arrives in its first order
      sequence = [...rows].sort((a, b) => {
        const x = a.dataset[key] ?? '', y = b.dataset[key] ?? '';
        const diff = key === 'name' || key === 'date' ? x.localeCompare(y) : Number(x) - Number(y);
        return way === 'up' ? diff : -diff;
      });
      list.append(...sequence);
    }
    order = by;
  }

  function links(last: number) {
    nav.hidden = last < 2;
    const link = (n: number, text: string, label?: string) => {
      const a = document.createElement('a');
      a.href = address(n);
      a.dataset.page = String(n);
      a.textContent = text;
      if (label) a.setAttribute('aria-label', label);
      if (n === page && text === String(n)) a.setAttribute('aria-current', 'page');
      return a;
    };
    const gap = () => { const s = document.createElement('span'); s.textContent = '…'; s.setAttribute('aria-hidden', 'true'); return s; };
    const near = [...new Set([1, page - 1, page, page + 1, last])].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);
    const parts: HTMLElement[] = [];
    if (page > 1) parts.push(link(page - 1, nav.dataset.prev!));
    near.forEach((n, i) => {
      const before = near[i - 1];
      if (before && n - before === 2) parts.push(link(n - 1, String(n - 1), nav.dataset.go!.replace('{n}', String(n - 1))));
      else if (before && n - before > 2) parts.push(gap());
      parts.push(link(n, String(n), nav.dataset.go!.replace('{n}', String(n))));
    });
    if (page < last) parts.push(link(page + 1, nav.dataset.next!));
    nav.replaceChildren(...parts);
  }

  function apply() {
    const tests: [string, string][] = [];
    let terms: string[] = [];
    for (const f of fields) {
      const value = valueOf(f);
      if (f.name === 'q') terms = fold(value).split(/\s+/).filter(Boolean);
      else if (f.name === 'sort') sort(value);
      else if (value) tests.push([f.name, value]);
    }
    const found = sequence.filter((row) => tests.every(([k, v]) => (row.dataset[k] ?? '').split(' ').includes(v)) && terms.every((t) => words.get(row)!.includes(t)));
    const last = Math.max(1, Math.ceil(found.length / SIZE));
    page = Math.min(page, last);
    const onPage = new Set(found.slice((page - 1) * SIZE, page * SIZE));
    for (const row of rows) row.hidden = !onPage.has(row);
    const text = (found.length === rows.length ? tally.dataset.all! : tally.dataset.some!).replace('{n}', String(found.length)).replace('{all}', String(rows.length));
    if (tally.textContent !== text) tally.textContent = text;
    none.hidden = found.length > 0;
    list.hidden = found.length === 0;
    links(last);
  }

  const changed = () => { page = 1; apply(); history.replaceState(null, '', address(1)); };
  let timer = 0;
  form.addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = window.setTimeout(changed, (e.target as HTMLInputElement).type === 'search' ? 120 : 0);
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); changed(); });
  document.querySelector('[data-clear]')?.addEventListener('click', () => {
    for (const f of fields) {
      if (f instanceof HTMLInputElement && f.type === 'checkbox') f.checked = false;
      else if (f instanceof HTMLSelectElement) f.selectedIndex = 0;
      else f.value = '';
    }
    changed();
    (form!.elements.namedItem('q') as HTMLInputElement)?.focus();
  });
  nav.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-page]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    page = Number(a.dataset.page);
    history.pushState(null, '', address(page));
    apply();
    tally.focus({ preventScroll: true });
    form.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  window.addEventListener('popstate', () => { read(); apply(); });
  read();
  apply();
}
