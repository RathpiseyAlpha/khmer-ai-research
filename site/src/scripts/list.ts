/**
 * Search, filter and sort one list that is already in the page.
 * Each control is named after the data attribute it reads, so every list page
 * shares this file. The state lives in the address and can be shared.
 */
const form = document.querySelector<HTMLFormElement>('form[data-list]');
if (form) {
  const list = document.querySelector<HTMLElement>(form.dataset.list!)!;
  const rows = [...list.children] as HTMLElement[];
  const tally = document.querySelector<HTMLElement>('[data-tally]')!;
  const none = document.querySelector<HTMLElement>('[data-none]')!;
  const noun = form.dataset.noun!.split('|');
  const fields = [...form.elements].filter((e): e is HTMLInputElement | HTMLSelectElement => 'name' in e && Boolean((e as HTMLInputElement).name));
  const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const words = rows.map((r) => fold(r.dataset.words ?? ''));
  let order = '';

  const valueOf = (f: HTMLInputElement | HTMLSelectElement) => (f instanceof HTMLInputElement && f.type === 'checkbox' ? (f.checked ? '1' : '') : f.value.trim());

  function read() {
    const query = new URLSearchParams(location.search);
    for (const f of fields) {
      const value = query.get(f.name) ?? '';
      if (f instanceof HTMLInputElement && f.type === 'checkbox') f.checked = value === '1';
      else if (f instanceof HTMLSelectElement) f.value = [...f.options].some((o) => o.value === value) ? value : f.options[0].value;
      else f.value = value;
    }
  }

  function apply(save = true) {
    const query = new URLSearchParams();
    const tests: [string, string][] = [];
    let terms: string[] = [];
    let sort = '';
    for (const f of fields) {
      const value = valueOf(f);
      const first = f instanceof HTMLSelectElement && value === f.options[0].value;
      if (value && !first) query.set(f.name, value);
      if (f.name === 'q') terms = fold(value).split(/\s+/).filter(Boolean);
      else if (f.name === 'sort') sort = value;
      else if (value) tests.push([f.name, value]);
    }
    let shown = 0;
    rows.forEach((row, i) => {
      const ok = tests.every(([k, v]) => (row.dataset[k] ?? '').split(' ').includes(v)) && terms.every((t) => words[i].includes(t));
      row.hidden = !ok;
      if (ok) shown += 1;
    });
    if (sort && sort !== order) {
      const [key, way] = sort.split('-');
      const sorted = [...rows].sort((a, b) => {
        const x = a.dataset[key] ?? '', y = b.dataset[key] ?? '';
        const diff = key === 'name' || key === 'date' ? x.localeCompare(y) : Number(x) - Number(y);
        return way === 'up' ? diff : -diff;
      });
      if (order || sort !== (form!.elements.namedItem('sort') as HTMLSelectElement).options[0].value) list.append(...sorted);
      order = sort;
    }
    const text = shown === rows.length ? `${shown} ${noun[1]}` : `${shown} of ${rows.length} ${noun[1]}`;
    if (tally.textContent !== text) tally.textContent = text;
    none.hidden = shown > 0;
    list.hidden = shown === 0;
    if (save) history.replaceState(null, '', `${location.pathname}${query.size ? `?${query}` : ''}`);
  }

  let timer = 0;
  form.addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = window.setTimeout(apply, (e.target as HTMLInputElement).type === 'search' ? 120 : 0);
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); apply(); });
  document.querySelector('[data-clear]')?.addEventListener('click', () => {
    for (const f of fields) {
      if (f instanceof HTMLInputElement && f.type === 'checkbox') f.checked = false;
      else if (f instanceof HTMLSelectElement) f.selectedIndex = 0;
      else f.value = '';
    }
    apply();
    (form!.elements.namedItem('q') as HTMLInputElement)?.focus();
  });
  window.addEventListener('popstate', () => { read(); apply(false); });
  read();
  apply(false);
}
