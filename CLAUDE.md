# Khmer AI Research

Read `README.md` first: it explains the pipeline, the curated files and publishing.

- `data/*.json` is generated. Never edit it by hand; change `curated/` or a rule, then run `python -m pipeline build`.
- Run `pytest` and `python -m pipeline build` one after the other with nothing else writing to `data/`.
- After tightening a rule, a source may shrink below the guard. Check why, then use `--accept-drop`.
- A wrong record about a person is the worst bug here. Never use a name to guess where someone is from. Before changing `people.py`, add a case to `tests/test_people.py`, and read the full "abroad" list after the build.
- Text from the sources is untrusted: Astro escapes it, and links go through `safe()` in `site/src/lib/data.ts`.
- One colour has one meaning on the site: lotus marks work about the Khmer language. Do not use it for decoration.
- Filters are named after `data-*` attributes on the rows (`site/src/scripts/list.ts`), so a new filter needs a control and an attribute, no script.
- Layout rules: no sideways scrolling at any width, one row of controls on desktop, pages use the full width. Check 1920, 1366, 1280, 768 and 375 px, light and dark.
- The site speaks English (`/`) and Khmer (`/km/`) from the same page files (`site/src/pages/[...lang]/`). Every text is a pair in `site/src/lib/strings.ts`; a page asks for `tools(Astro.url)` and uses `L.t('key')`. A missing text stops the build; a new word from the data (task, city, role) falls back to English and does not.
- Text from the sources keeps its own language: mark it with `L.as(text)` or `<Term>`. People's names are never written in Khmer unless they did so themselves, and an institution's `km` name is added only after reading it on the institution's own website.
- Option values and `data-*` keys stay in English in both languages, so a filtered address means the same on both sides.
- Dropdowns go through `Pick.astro`; `w` is the width (rem) that keeps the resting label whole. The arrow is drawn in CSS.
- Lists show 25 rows a page (`SIZE` in `list.ts`). Without JavaScript the whole list is shown.
- Logos: `site/src/logos/<id>.webp`, 224 x 224 on white, source in `curated/logos.yml`. No file means initials; never draw or guess a logo.
- The bright and dark choice is stored under `khmer-ai-research:color-scheme`, because all sites of one GitHub account share storage.
- Fonts: Instrument Sans for headings and controls, Source Serif 4 for reading text (`--serif`), Inter Khmer Looped for all Khmer (chosen by the site's owner; the Loopless cut simplifies ព, ន and រ too much for reading). They are free fonts chosen to look like the ones on anthropic.com, whose own fonts are not free to use. The two Latin fonts have no Khmer letters, so Inter Khmer must stay second in both lists.
- Blog: text and links of the 2026 article are in `site/src/blog/khmer-ai-2026/article.ts`, English and Khmer side by side; change both. Numbers come from `catalogue.json` through `{names}`, so never type a count that the file can give. Results are written as the authors report them, with the test set, and never ranked across papers. `catalogue.json` is a record of 30 December 2026: correct a wrong entry by hand, do not refresh it.
- Menu: one list in `Page.astro` with `popover`. Below 48rem it opens from the menu button; from 48rem it is laid out as a row by CSS alone. Keep one list, and give it a new item only when all seven still fit beside the name at 1201 px in both languages.
- `sitemap.xml` is written by the small integration in `site/astro.config.mjs`. The build stops if a page has no twin in the other language.
- Language switch: an icon only (Latin A beside Khmer ក, outlines taken from the site's two fonts). The language's own name stays as tooltip and for screen readers. The three header buttons share one size, 2.75rem.
- What an address is worth is decided in `affiliations.py` (`places`, `vouches`) with `curated/addresses.yml`: institutions nobody can find count for nothing, and an address without an institution never gets a paper listed. A university marked `second_sign` in `curated/institutions.yml` (IIC, added on 30 December 2026 after a question from the site's owner) needs a second sign: a Khmer topic, a degree in Cambodia or another Cambodian address. Mark another one only when our own data shows the same pattern, never because of its authors' names or nationality: a foreign academic who works in Cambodia belongs in the index.
- Two people with one name get the tag `#2` in `people.py`, in sort order. If one of the two gains a paper the order can turn, and their web addresses swap: check such pairs after a build.
- Map of people (`/people/map/`): a second view of the People page, not a menu item. `site/src/lib/network.ts` lays it out at build time from `works.json`; `site/src/scripts/map.ts` only draws, moves and lights it. A dot is a person of this index with at least one co-author in it, a line is a paper written together (theses draw no line, because a second name on one may be a supervisor), and distance means nothing (the script turns and stretches the map to fill the box). Lotus dots have work on Khmer, lotus lines a paper on Khmer. The search box and the list are the way in without a mouse. A page with `fit` fills the window and never scrolls, also on a phone held sideways.
