/** Share: a phone's own share sheet where there is one. Everywhere else the button opens its list, which needs no script. */
const touch = matchMedia('(pointer: coarse)');
for (const box of document.querySelectorAll<HTMLElement>('[data-share]')) {
  const { url, title } = box.dataset;
  const sheet = box.querySelector<HTMLElement>('[popover]')!;
  const said = box.querySelector<HTMLElement>('[role="status"]')!;
  box.querySelector('[popovertarget]')!.addEventListener('click', (e) => {
    if (!touch.matches || !navigator.share) return;
    e.preventDefault();
    navigator.share({ title, url }).catch((error) => { if (error.name !== 'AbortError') sheet.showPopover(); });
  });
  let timer = 0;
  box.querySelector('[data-copy]')!.addEventListener('click', async () => {
    clearTimeout(timer);
    said.textContent = '';
    const ok = await navigator.clipboard.writeText(url!).then(() => true, () => false);
    requestAnimationFrame(() => { said.textContent = (ok ? said.dataset.copied : said.dataset.failed)!; });
    if (ok) timer = window.setTimeout(() => { said.textContent = ''; }, 4000);
  });
  sheet.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'closed') { clearTimeout(timer); said.textContent = ''; } });
}
