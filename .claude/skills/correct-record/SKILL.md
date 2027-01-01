---
name: correct-record
description: Correct or complete what the Khmer AI Research site says about a person, a thesis, a paper or an institution. Use it whenever somebody says that a record is wrong or out of date, for example "she already finished her PhD", "he moved to another university", "that is not the same person", "this paper is not theirs", "remove me", "the title is wrong" or "add her thesis", even when they only state the fact and do not ask for a change.
---

# Correct a record

A wrong record about a real person is the worst mistake this site can make. So prove the change, make it in the hand-made files, and check that nobody else moved.

Read `CLAUDE.md` first, above all the rules about people.

## 1. See what the site says, and why

```
python .claude/skills/find-missing/scripts/where.py "Vannkinh"
```

Open the person in `data/people.json` and look at `evidence`, `degrees` and `now`, each of which says where it comes from. An old record often comes from one slow source: our copy of theses.fr still said "ongoing" weeks after one PhD had been announced.

## 2. Find a public page that proves it

In this order: the official record (theses.fr, HAL, ORCID, the publisher), the institution's own news (`https://t.me/s/CHANNEL?q=NAME` shows public Telegram posts), then the person's own page.

- The owner's word is enough to make the change, but say in the file that it was confirmed by the owner and on which day.
- Write only what the page says. If it gives no day of defence, put the year and say in a comment that the day is missing.
- If the sources disagree with the owner, show both and ask.
- No private contact details, and no private pages, on the site or in the files.

## 3. Change the hand-made file, never `data/`

| What is wrong | File |
| --- | --- |
| A thesis is finished, missing, or has a wrong title, year or school | `curated/theses.yml` |
| A study place, job or degree that no record gives | `curated/people.yml` (`links`, `degrees`) |
| One person under two spellings, or two people under one name | `curated/people.yml` (`also`, `papers`) |
| Papers under an OpenAlex author number belong to them | `curated/people.yml` (`openalex`) |
| Somebody asks to be removed | `curated/people.yml` (`hide: true`) |
| A paper is missing or has wrong authors | `curated/works.yml` |
| A work does not belong on the site | `curated/excludes.yml` |
| An institution's name or spelling | `curated/institutions.yml` |

Give a reason or a link in every entry. An entry by hand wins over the sources, and it must match the title or number of the record it replaces, or the site will show both.

If a rule is at fault and not one record, write a test that fails first (`tests/test_people.py`, `tests/test_merge.py`), then change the rule.

## 4. Build, and read what happened to everybody else

Run `python -m pytest -q`, then `python -m pipeline build`, one after the other. Then:

```
python .claude/skills/correct-record/scripts/people_diff.py --abroad
```

Look at every line, not only at the person you changed:

- **Others changed too.** The first build of a new year does this, because studies and jobs with an end date run out. A degree that turns "completed" only because it began more than seven years ago is a guess: name that person in the report and ask.
- **`LOOK`** means that two people with one name have swapped addresses. Do not publish that.
- **The list of people abroad** must still be right for everybody on it.

## 5. Follow the fact into the articles

Search both articles for the person. A new thesis or paper of 2026 belongs in the first article's `catalogue.json`, and must be credited in the section's `papers:`, or the build stops. Ask before rewriting a sentence about somebody, unless the owner asked for it.

## 6. Check and publish

Use the `check-and-publish` skill. In the report, say what the site now shows about the person, what proves it, what is still unknown, and who else changed.
