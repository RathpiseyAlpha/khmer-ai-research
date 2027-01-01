# Khmer AI Research

An index of research in Khmer language technology, speech, computer vision, machine learning and AI: papers, theses, people, institutions, and open datasets, models and code. It covers universities in Cambodia, people abroad with a recorded link to Cambodia, and anyone anywhere who works on Khmer.

A Python pipeline collects the data every week from open sources. A static website (Astro, no server, no database) shows it.

## Run it

```
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt     # Linux and macOS: .venv/bin/python
.venv/Scripts/python -m pipeline all                        # about 4 minutes the first time
.venv/Scripts/python -m pytest

cd site
npm ci
npm run dev                                                 # http://localhost:4321/khmer-ai-research/
```

| Command | What it does |
| --- | --- |
| `python -m pipeline fetch` | Ask every source and store one clean snapshot each in `data/sources/` |
| `python -m pipeline build` | Merge the snapshots into `data/*.json`, which the site reads |
| `python -m pipeline all` | Both |
| `--offline` | Use only responses already in `.cache/` |
| `--accept-drop` | Store a much smaller result, after a rule was tightened on purpose |

## How the pipeline works

1. **Fetch.** One module per source in `pipeline/sources/`. Each host has one queue with a minimum gap, `Retry-After` is respected, and every response is cached on disk. Only official APIs are used. A site that blocks programs (DBLP does) or has no official way in for them (Google Scholar) is left out. Nothing the pipeline uses costs money.
2. **Normalise.** Every source is turned into one record shape (`record.py`). Affiliations are matched one string at a time (`affiliations.py`), because names such as "International University" exist in several countries.
3. **Classify.** Rules on the title and abstract decide the area, the Khmer task, and whether the work is about Khmer or only mentions it (`classify.py`).
4. **Merge.** Records of one work are joined by DOI, arXiv number, title and authors. The published version leads its preprint (`merge.py`).
5. **Link people.** Mentions are joined by ORCID, or by name plus a shared co-author or institution. Khmer names appear in both orders, so order is ignored (`people.py`).
6. **Add the rest of a person's work.** A paper that meets none of the index's rules, such as one written abroad before somebody came to work in Cambodia, is not in the index, but its author's page shows it under "other AI papers" (`data/elsewhere.json`). OpenAlex's author number finds these papers, and since one number can cover two people of one name, a paper is shown only with proof: their own ORCID record lists it, or an institution or a co-author leads back to a paper we know (`people.proven`). These papers never decide who is listed or where somebody is.
7. **Check.** Known answers in `curated/checks.yml` must hold, counts must not collapse, and no e-mail address or abstract may appear. If a check fails, nothing is written (`validate.py`).

If a source fails or suddenly returns far less, its last good snapshot stays in use and the About page says so.

### Sources

OpenAlex, arXiv, HAL, theses.fr, OpenAIRE, CiNii, ORCID, Hugging Face, GitHub.

### Rules about people

- Nationality is never guessed, and a name is never evidence.
- Every person linked to Cambodia has a recorded reason: study or work on their ORCID record, a paper signed from a Cambodian institution, a thesis, or a checked entry.
- Papers found by author number alone can add to a person's page. They never move or remove anybody.
- E-mail addresses are not kept. Raw responses stay in `.cache/`, which is not committed.

## Correct the data by hand

Everything a person decides is in `curated/`, and it wins over the sources.

| File | Use it to |
| --- | --- |
| `institutions.yml` | Add a Cambodian institution or another spelling |
| `theses.yml` | Add a thesis no source has. Open the record first and link to it |
| `works.yml` | Add a paper no source has, or correct a record that a source has wrong, such as a journal that registered only the first author. An author is a name, or a name with the address printed on the paper |
| `logos.yml` | Say where an institution's logo was taken from |
| `people.yml` | Join two spellings of one person, join two people of one name by a paper of each (`papers: [DOI, DOI]`), add a study place, job or degree that somebody confirmed (`links`, `degrees`), hide someone (`hide: true`), or confirm that all papers under an OpenAlex author number are theirs (`openalex: [A123]`) |
| `resources.yml` | List a model or dataset on Hugging Face whose name does not say Khmer (a word in its name, and its owner), list a GitHub project the search misses (`repo`), or leave one out (`skip`) |
| `labs.yml` | Add a lab or graduate programme, with the date its page was read |
| `excludes.yml` | Leave out a work, with the reason |
| `schools.yml` | Give the country of a foreign university |
| `addresses.yml` | Addresses in Cambodia that do not count, with the reason |
| `checks.yml` | Known answers the build must reproduce |

Then run `python -m pipeline build`.

## The website

- **Two languages.** English at `/`, Khmer at `/km/`, from the same pages. Every text is a pair in `site/src/lib/strings.ts`.
- **Bright and dark.** It follows the device until the reader presses the switch.
- **Lists** can be searched, filtered and sorted, 25 rows a page. The filters are in the address, so a view can be shared.
- **Fonts** are free ones from Fontsource: Instrument Sans, Source Serif 4, and Inter Khmer Looped for Khmer.
- **On a phone** the menu opens from a button in the header. It is a native popover, so it also works without JavaScript.
- **For search engines,** every build writes `sitemap.xml` with all pages and their twins in the other language (`site/astro.config.mjs`). To have Google read it: add the site's address in [Search Console](https://search.google.com/search-console), prove it is yours (the line `google-site-verification` on the home page, in `site/src/layouts/Page.astro`, does that and has to stay), then submit `sitemap.xml` there. A `robots.txt` in this repository would do nothing, because search engines only read it at the root of the domain.
- **Maps.** `/people/map/` shows who wrote papers with whom; `/papers/map/` shows topics with their papers, datasets and models. Both are made from the same data at each build, so there is nothing to update by hand. They are drawn with three.js, and with a plain canvas where that is not possible.
- **Blog.** An article is a folder in `site/src/blog/`. `khmer-ai-2026/article.ts` holds the text in both languages; `catalogue.json` holds the papers, datasets, models and code of 2026, frozen on 30 December 2026 and not touched by the weekly refresh. The numbers, credits and links in the article are made from that file. The build stops if a paper is credited nowhere, a link leads to something that is not in the file, or the two languages do not match. `khmer-ai-startups-2026/` is the article on companies and independent developers: `list.ts` holds every product with its maker, date, price and sources, checked on 31 December 2026, and the numbers and both figures are made from it.
- **Link previews.** `site/src/share/` holds the pictures that Facebook, Telegram and others show for a pasted link, in both languages. `npm run share` in `site/` draws them again; it needs Google Chrome.
- **An app to install.** `site/src/pages/manifest.webmanifest.ts` tells browsers the name, colours and icons, so Chrome offers to install the site. The icons in `site/public/` are drawn from `icon.svg` by `npm run icons` in `site/`. The app needs the internet: nothing is stored on the device.
- **Asking questions about the research** is planned in `docs/ask-plan.md` and not built.

## Publish

`.github/workflows/site.yml` tests and publishes on every push, and refreshes the data every Monday.

1. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
2. Get a free OpenAlex key at <https://openalex.org/settings/api> and add it under **Settings > Secrets and variables > Actions** as `OPENALEX_API_KEY`. Without a key, the weekly run shares a small daily allowance with everyone on the same network, so it may keep last week's data.

To serve the site from another address, set `SITE_URL` and `BASE_PATH` when building.

## Known gaps

Most master's theses from universities in Cambodia are not online. Local journals without DOIs, people without an ORCID record, and PhDs in progress outside France are also mostly missing. `curated/` is the place to fill these in.
