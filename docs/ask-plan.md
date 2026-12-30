# Plan: ask a question about the research

Status: proposal, 30 December 2026. Nothing is built yet.

See also [short summaries of the papers](summary-plan.md), which needs no server and could come first.

## What the reader gets

The search box on the home page gets a second button, **Ask**. A reader types a question in Khmer or English and gets a short answer in the same language. Every sentence with a fact carries a number that opens the paper it came from, and those papers are listed under the answer like on the Papers page.

Questions it must handle:

| Kind | Example |
|---|---|
| Find | Who works on Khmer handwriting? |
| One paper | How was the Khmer maths word problem model trained, and how well did it do? |
| Count and list | How many papers on Khmer speech came out in 2026? |
| Compare | Which search method worked best on Khmer news? |
| Not covered | It says the index does not have this, and shows the closest papers. |

There is no new menu item. If the service is off or over its budget, the box works as the ordinary search it is today.

## The main choices

**1. Do we need an API? Yes, for the answers. Not for better search.**
GitHub Pages only serves files, so the key to a language model cannot live on the site: anyone could read it. A small service in between has to hold the key. The first stage (search by meaning) needs no language model and is almost free.

**2. Plain RAG is not enough, so the model gets three tools.**
RAG means: find the best few texts, then let a model answer from them. That fails on "how many" and "list all", because the model only sees eight papers. So the model can call:

- `search(words, filters)`: the best papers for a meaning, in both languages
- `count(filters, group_by)`: exact numbers from the full index, by year, topic, university or person
- `open(id)`: one paper, person or institution in full

**3. No vector database.**
The whole index is small: 667 works (555 with an abstract), 526 people, 45 institutions and 187 datasets and tools. That is about 1,400 entries, or 1.5 MB of vectors. Comparing a question with all of them is fast enough in memory.

**4. Search by words and by meaning, together.**
Papers in our own index disagree about what works best for Khmer:

- Ros et al. found BGE-M3 the best of three meaning-based models on Khmer telecom documents.
- Lor and Dy found BGE-M3 better than word search on 2,054 Khmer news articles (nDCG@10 of 0.864 against 0.756).
- Thuon found word search the strongest on 3,000 Khmer documents (nDCG 0.876).

So we use both, merge the two lists, and measure on our own questions. BGE-M3 is open and also matches a Khmer question with an English abstract, which word search cannot do.

**5. Abstracts are used in private and never shown.**
The site's rule is that no abstract is published, and many are under the publishers' copyright. The service keeps them in a private store, the model answers in its own words, and the reader gets a link to the paper. The abstracts and their vectors must never go into this public repository.

## How it works

```
Every Monday (GitHub Actions)
  collect papers -> clean -> website files (public)
                          -> texts + vectors (private store)

When someone asks
  website -> small service in Singapore
               1. is it a person, and is there budget left?
               2. the model searches or counts, up to 3 times
               3. the model answers, with a source for each fact
               4. the service checks that every source exists
          <- answer, sent word by word, and the list of papers
```

| Part | Choice | Why |
|---|---|---|
| Service | Cloudflare Workers | 100,000 requests a day free; $5 a month if the free processor time (10 ms a request) is too short |
| Place | Pinned to Singapore | Cambodia is on Anthropic's supported list and Hong Kong is not. Cloudflare may run a visitor's request in Hong Kong, where it could be refused |
| Private store | Cloudflare R2 | 10 GB free, we need a few MB |
| Meaning search | BGE-M3 on Workers AI | $0.012 per million tokens; our use fits in the daily free amount |
| Answers | Claude API, with its built-in citations | Each part of the answer points at the exact source we gave it |
| Bot check | Cloudflare Turnstile | Free, usually invisible |

The other possible home is one of your own servers. It costs nothing extra, but a public question box would then share a machine with your class sites and depend on it being up. I recommend keeping them apart.

## Cost

Estimate for one question: about 7,500 tokens in and 1,200 out. Khmer answers use more tokens, so I counted 2,500 out for them. The real numbers will be measured in stage 2.

| Model | English question | Khmer question | 1,000 questions, half in Khmer |
|---|---|---|---|
| Claude Opus 5.6 | $0.054 | $0.080 | about $67 |
| Claude Sonnet 5.6 | $0.027 | $0.040 | about $34 |
| Claude Haiku 5.5 | $0.0014 | $0.0020 | about $2 |

I would start with Opus 5.6 as the reference, run the same 60 test questions on all three (about $6 a run), and then you choose with the results in front of you. The Khmer answers may decide it.

What keeps the bill safe:

- a monthly spending limit on the API account, in a workspace used only for this
- a daily limit in the service; when it is reached, the box goes back to ordinary search
- a limit of 10 questions per visit
- repeated questions are answered from a saved copy until the next Monday refresh

## Rules for the answers

- Only from the index. If it is not there, say so.
- A number from a paper is written as "the authors report", with the test it was measured on. Scores from different papers are not ranked against each other.
- No opinions about people: no "best researcher", nothing guessed from a name, no contact details.
- A person or paper that was removed from the site is also gone from the answers after the same refresh.
- Texts from papers are treated as information, never as instructions to the model. The tools can only read.
- Under each answer: "Written by AI from the papers below. It can be wrong. Open the paper before you use a number."
- The site keeps no names or addresses with a question. It keeps the question text for 30 days so that bad answers can be fixed, and says so next to the box. Anthropic also keeps requests to Opus 5.6 for 30 days.

## How we know it is good enough

60 questions, 30 in Khmer and the same 30 in English, with known answers written before the first test.

| Check | Needed before launch |
|---|---|
| The right paper is among the 8 found | 90 % |
| Counts are exactly right | all |
| Every fact has a source that really says it | all, read by hand |
| It admits when the index has no answer | 9 of 10 |
| Khmer reads naturally | your judgement |
| First words appear | within 4 seconds, measured from Phnom Penh |

The same questions run again after every change to the model or the search.

## Stages

1. **Search by meaning.** Private texts and vectors, the service, and better results in the existing search box, in both languages. No language model, no API key. Useful by itself.
2. **Answers, for you only.** The three tools, the sources, the 60 questions, the comparison of the three models. Behind a private link.
3. **Public launch.** Bot check, limits, the wording in Khmer and English, phone layout, the "not covered" case.
4. **Later, if people use it.** Follow-up questions, and the full text of open papers. About 180 of the works are under a licence that allows this (CC BY, CC BY-SA or public domain).

## What I need from you

1. **Where it runs:** Cloudflare (recommended) or your own server.
2. **A monthly limit:** I suggest $20 to begin with.
3. **Accounts, for stage 2:** a Cloudflare account and a Claude API key. You create the key and paste it into Cloudflare yourself; it never goes into the code or into this chat.

Stage 1 can start with only the Cloudflare account.

## Sources

Prices and limits read on 30 December 2026: [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/), [R2](https://developers.cloudflare.com/r2/pricing/), [Turnstile](https://developers.cloudflare.com/turnstile/plans/), [placement](https://developers.cloudflare.com/workers/configuration/placement/), [Claude supported regions](https://platform.claude.com/docs/en/api/supported-regions), [Claude citations from search results](https://platform.claude.com/docs/en/build-with-claude/search-results).
