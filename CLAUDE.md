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
