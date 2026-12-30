/** Marks the part being read in the list of parts. Newer browsers follow it in CSS; the others need the observer. */
const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-contents] a')];
const mark = (current?: Element | null) => links.forEach((a) => (a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
if (CSS.supports('scroll-target-group: auto')) {
  const sync = () => mark(document.querySelector('[data-contents] a:target-current'));
  sync();
  document.addEventListener('scrollend', sync);
} else {
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) mark(links.find((a) => a.hash === `#${e.target.id}`));
  }, { rootMargin: '-30% 0px -65% 0px' });
  for (const a of links) { const part = document.getElementById(a.hash.slice(1)); if (part) seen.observe(part); }
}
