---
name: check-and-publish
description: Test, build, look at, merge and publish a change to the Khmer AI Research site, then check the live pages. Use it at the end of every change to the data, the rules, the articles or the pages, and whenever somebody says "merge into main", "publish it", "is it live?" or "check the site".
---

# Check and publish

Every push to `main` publishes the site about a minute later. So everything is checked before that, and the live pages after it.

## 1. Data

Skip this when only the site changed. Run these one after the other, with nothing else writing to `data/`:

```
python -m pytest -q
python -m pipeline build
git diff --stat -- data
```

Only the files you meant to change should have changed. When `data/people.json` did, run `python .claude/skills/correct-record/scripts/people_diff.py --abroad` and read it.

## 2. Pages

```
cd site && npm run build && cd ..
node .claude/skills/check-and-publish/scripts/pages.cjs <folder> 'resources/?q=akara' 'blog/khmer-ai-2026/@a[href*="claws"]' papers/map/
```

Name every page the change touches. The script opens each in five widths, bright and dark, in both languages, and reports sideways scrolling, missing pages and script errors. Then look at the pictures it saved, in both languages: a script does not see an ugly line break or a wrong word. New resources also change `papers/map/`, new people `people/map/`. Use a folder outside the project for the pictures.

## 3. Preview pictures

Needed after a change to a title, `catalogue.json`, `list.ts` or `strings.ts`:

```
cd site && npm run share          # in a cloud session: CHROME="$PWD/../.claude/skills/check-and-publish/scripts/chrome.sh" npm run share
```

Every line must end in "ok". "The drawing touches the words" on the list picture means that the names need one more row: make the lettering of `.names` in `site/src/share/Card.astro` a little smaller. All twelve pictures are drawn again, so put back the ones your change does not concern (`git checkout site/src/share/...`), and look at the others.

## 4. Commit and merge

- One commit for each kind of change (data and rules, articles), and say why in the message.
- Keep the tests, `README.md` and `CLAUDE.md` in step with what changed.
- Merge into `main` only when the owner has said so for this change. An earlier yes was for an earlier change.
- Fetch `main` first: the owner and the Monday refresh also push to it. If it moved, read what came in, merge it into your branch, and run steps 1 and 2 again on the result. Never push over it.
- When files in `data/` conflict, do not join them by hand. Take `main`'s version of the whole folder, fetch your own source again (`resources.py ... --store`), and build.

## 5. Look at the live site

```
python .claude/skills/check-and-publish/scripts/live.py --wait resources/ Socret360/claws -- people/vannkinh-nom/ "PhD student"
```

It waits for the publish job and counts words on the live pages in both languages. Look for something that should be there and something that should be gone. Say "live" only after this.

## 6. Report to the owner

Short and in plain words:

- what is on the site now, with links to the pages;
- every new Khmer sentence, with its English, for the owner to check;
- anything that left a list or changed for somebody else, and why;
- what could not be checked, and questions only the owner can answer.
