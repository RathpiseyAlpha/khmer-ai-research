---
name: find-missing
description: Find out whether a project, model, dataset, tool, paper, person or community is in the lists of the Khmer AI Research site, and add what was missed. Use it whenever somebody names something and asks "is it in any list?", "what about this?", "could we miss any?", "where is X?", pastes a link to GitHub, Hugging Face, an app, a paper or a Telegram post, or wants newer information than the site shows, even when they do not say "add". Also use it for a general hunt for gaps after a month or two.
---

# Find what the lists missed, and add it

One missing name usually means a rule that misses many. So answer the question about the one thing, then find out why it was missed and how many others went the same way.

Read `CLAUDE.md` first. Its rules on people, claims and dates apply to everything below.

## 1. Look in our own lists

```
python .claude/skills/find-missing/scripts/where.py "akara" "Socret Lee"
```

It searches the data, the hand-made files and both articles, and suggests names that look alike when nothing matches. People spell from memory: "Troyorg ASR" was TrorYong. Search the account name too, since the Resources page shows GitHub accounts and not real names.

If it is there, say which list, give a link that shows it (`resources/?q=akara`), and explain why it was hard to find.

## 2. Find out what it is

Read the thing itself, not only what a search says about it.

- **GitHub.** `gh api -X GET search/repositories -f q='user:NAME fork:true' -f per_page=100` lists everything an account has. In a cloud session the other GitHub addresses are refused for projects outside the session, so read a README at `https://raw.githubusercontent.com/OWNER/REPO/main/README.md` (or `master`).
- **Hugging Face.** `https://huggingface.co/api/models?author=NAME&full=true`, the same for `datasets`.
- **PyPI.** `https://pypi.org/pypi/NAME/json` gives the first release date, which is a good proof of when something appeared.
- **Telegram channels.** `https://t.me/s/CHANNEL?q=WORD` shows public posts.
- **Communities.** Start from lists they publish themselves. When a site has a bot check, do not look for a way around it. Use what a search engine shows, say that you did, and ask the owner for names or screenshots.

A host that the network refuses can be asked for (`update_environment` in a cloud session). Ask once, only for the host you need.

Note who made it, since when, the licence, whether there is a paper, and whether the code is open. Never guess where a person is from, and never decide that two accounts are one person because the names are alike.

## 3. Ask why it was missed

| Reason | What to do |
| --- | --- |
| The rule would miss others like it | Change the rule in `pipeline/`, with a test first |
| It does not describe itself, or has too few stars or downloads | One entry by hand in `curated/`, with the reason |
| A source does not have it | One entry by hand, with the record you read |
| It is outside what the site covers | Say so, and leave it out |

For GitHub and Hugging Face, see what a change does before keeping it:

```
python .claude/skills/find-missing/scripts/resources.py github              # came in, fell out, task changed
python .claude/skills/find-missing/scripts/resources.py github --left-out   # found by the search, left out by our rules
```

Read both lists from top to bottom. Most projects with "khmer" in the name are fonts, calendars, payment kits, games, or a DNA tool that is also called khmer. `--left-out` is also the place to start for "could we miss any?".

## 4. Report, then ask

Before changing anything, tell the owner: what it is, which list it is in or should be in, what else was missed for the same reason, and what you could not check. End with one question that names everything you would do, including "merge into main". If they have already asked for it to be added, go on.

## 5. Put it in the right place

| What it is | Where it goes |
| --- | --- |
| Dataset or model on Hugging Face | Comes by itself when its name says Khmer and it has 100 downloads or 3 likes. Otherwise `search` and `owner` in `curated/resources.yml` |
| Code on GitHub | Comes by itself with 3 stars. Otherwise `repo` in `curated/resources.yml`, with `tasks` and the project's own words as `about`. `skip` leaves one out |
| Paper | `curated/works.yml`, when no source brings it |
| Thesis, or news about a person | Use the `correct-record` skill |
| Product of a company or an independent developer, or an open project that people use | `site/src/blog/khmer-ai-startups-2026/list.ts`, if it belongs to 2026. Change the number of entries in `CLAUDE.md` too |
| Code, model, dataset or paper of 2026 that the first article missed | `site/src/blog/khmer-ai-2026/catalogue.json`, and the section's `things:` or `papers:` in `article.ts`. Work that began in another year does not belong there |

One thing can be in two places: TrorYong is on the Resources page and in the makers list.

In the articles:
- A `date` needs a page that proves it. Without proof, leave it out; the site then says that no launch date was found.
- What makers say about their own product is a `claim`. Say what was measured and on which test.
- Something announced but not out yet waits until it is out.
- Write English and Khmer together, and use the Khmer words the file already uses for the same idea. Keep the Khmer sentences for the report: the owner reads Khmer and should check them.

After a change to a rule or to `curated/resources.yml`, keep the new result: the same script with `--store`, then `python -m pipeline build`.

## 6. Check and publish

Use the `check-and-publish` skill.
