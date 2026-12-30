# Plan: short summaries of the research

Status: proposal, 30 December 2026. Nothing is built yet.

## The idea

Each paper gets a summary of two or three sentences, in English and Khmer. A reader can then see what a paper did without opening a PDF, and a Khmer reader does not need English to follow the field.

The summaries are written **once, ahead of time**, and published as ordinary text. So this needs no server and costs nothing per visitor. It is simpler than [question answering](ask-plan.md), and it can come first.

## An example

*Closing the Quality Gap in Low-Resource Text-to-Speech: LoRA Fine-Tuning of VoxCPM2 for Khmer and Korean*, Pov et al., 2026 ([paper](https://doi.org/10.1109/fitat70831.2026.11832317))

> The authors adapted an existing speech model, VoxCPM2, to Khmer and Korean with 25.5 hours of speech. They report that the score native listeners gave the Khmer voice rose from 3.85 to 4.23. Korean, which the model already spoke well, did not improve significantly.

> អ្នកនិពន្ធបានបង្ហាត់បន្ថែមគំរូសំឡេងដែលមានស្រាប់ឈ្មោះ VoxCPM2 សម្រាប់ភាសាខ្មែរ និងភាសាកូរ៉េ ដោយប្រើសំឡេង 25.5 ម៉ោង។ តាមការរាយការណ៍របស់ពួកគេ ពិន្ទុដែលអ្នកស្ដាប់ជាម្ចាស់ភាសាបានដាក់ឱ្យសំឡេងខ្មែរ កើនពី 3.85 ដល់ 4.23។ ចំណែកភាសាកូរ៉េ ដែលគំរូនេះនិយាយបានល្អស្រាប់ មិនបានប្រសើរឡើងគួរឱ្យកត់សម្គាល់ទេ។

## Which summary features are worth having

| Feature | Verdict | Why |
|---|---|---|
| **Summary of a paper** | First | Useful on every row, and the other two are built from it |
| **Overview of a topic**, such as text recognition | Second | Shows what has been tried and what is missing. Ten tasks have 8 or more Khmer papers. Every sentence links to its papers |
| **New this month** | Third | A short digest in the Blog, made from the new summaries |
| Summary of a person's work | No | A wrong statement about a real person is the worst mistake this site can make |
| "Paste any text and summarise it" | No | Needs a live service, has no cost limit, and is not about this index |

There is no new menu item.

## Which engine

| Engine | Khmer | What we found | Verdict |
|---|---|---|---|
| **Claude**, ahead of time | Yes | Reads an English abstract and writes both languages | Use this |
| Semantic Scholar's free one-line summaries | No | They exist for 258 of our 615 papers, and only 79 of the 211 Khmer ones. The terms for showing them are unclear | No |
| The summariser built into Chrome | Not listed | Chrome lists English, Spanish, Japanese, German and French. It needs a strong computer and does not run on phones | No |
| Open Khmer summary models | Yes | The one whose card we could read was trained on about 6,500 Khmer **news** articles. Our texts are mostly English abstracts. The other cards were missing or closed | Not for this job |

## What can be summarised

| | Papers | With an abstract |
|---|---|---|
| About Khmer | 211 | 159 |
| All | 615 | 509 |

Start with the 159. A paper without an abstract gets no summary: we never guess from a title.

## What the reader sees

- On the Papers and Theses pages, each row with a summary gets a small **Summary** button. It is closed at first, so the lists stay as short as they are now.
- The text follows the language of the page.
- Under it: "Written by AI from the abstract. It can be wrong. Open the paper before you use a number."
- The summaries are part of the page, so search engines can read them in both languages.

The Khmer papers page is 864 KB today (149 KB as sent). The first 159 summaries add about 140 KB before compression, all 509 about 450 KB. If the page gets slow on a phone, the text is loaded when a summary is opened.

## How it works

```
collect papers -> abstract (private, never saved in the repository)
                    -> is it new or changed?  no  -> keep the old summary
                                              yes -> write English and Khmer
                                                     -> automatic checks
                                                        passed -> publish
                                                        failed -> no summary shown, listed for a look
```

- Results are saved in `data/summaries.json`, by paper, with a fingerprint of the abstract, so nothing is paid for twice.
- A correction by hand goes in `curated/summaries.yml` and always wins.
- If a source is down one week, the old summaries stay.
- If the key is missing or the API fails, the weekly publishing goes on without new summaries.

### Checks before a summary is shown

1. Every number in it is also in the abstract.
2. No long run of words is copied from the abstract. The site keeps its rule: no abstract is published.
3. Results are written as "the authors report". No "best", no "first", no names of people.
4. Both languages are there, within the length limit, with the same numbers.
5. The abstract is treated as information, never as instructions. The model has no tools.

These checks catch wrong numbers and copying. They do not catch a wrong meaning or stiff Khmer. That needs a person, so you read a sample.

## How we know it is good enough

Nothing has been measured yet. The first 20 papers are the test, and the summaries go online only if they pass.

| What we measure | How | Needed |
|---|---|---|
| Numbers | A program compares them with the abstract | all correct |
| Truth | Every sentence is read against the abstract | all 20 supported |
| Khmer | You mark each one: good, needs a change, or wrong | 18 of 20 good, none wrong |
| Same meaning in both languages | You compare the two texts | all 20 |
| Speed of the site | The papers page is measured before and after, on a phone size | first text at most 10% later |

**Which model.** Opus, Sonnet and Haiku write the same 20, and you judge them without seeing which is which. Start with Opus, and change to a cheaper one only if it passes the same test. This comparison needs the API key and costs about $1.10 in all.

We do not use automatic scores such as ROUGE. They count shared words with a model answer, which we do not have, and Khmer is written without spaces between words, so the count depends on how the words are cut.

The same 20 run again whenever the model or the instructions change.

## Cost

Estimate for one paper: 1,500 tokens in and 1,500 out. The output is about 100 for English, 500 for Khmer and 900 for the model's thinking, which cannot be turned off on Opus and Sonnet. The first 20 papers will show the real numbers.

| Model | First 159 | All 509 | New papers, one year |
|---|---|---|---|
| Claude Opus 5.6 | about $3 | about $9 | about $7 |
| Claude Sonnet 5.6 | about $1.50 | about $5 | about $4 |
| Claude Haiku 5.5 | about $0.10 | about $0.20 | about $0.20 |

The first two columns use batch prices, which are half the normal price. The last one uses normal prices for 207 papers, as many as 2026 had with an abstract. The difference is a few dollars a year, so Khmer quality decides, not the price.

The first 159 need no API at all: I can write them in a session like this one. The real cost is your time to read the Khmer.

## Stages

1. **Pilot.** I write 20 summaries here and put them in a preview. You read the Khmer and tell me what sounds wrong. No account needed.
2. **The 159 Khmer papers.** With your corrections as rules, plus the checks and the Summary button. You read 20 to 30 of them.
3. **Every Monday, by itself.** Needs an API key. Only after the first automatic refresh on 4 January 2027 has worked.
4. **Topic overviews**, then "New this month", then the other 350 papers.

The summaries also help question answering later: they are short, checked texts in both languages, which makes a Khmer question easier to match with an English paper.

## What I need from you

1. **Shall I start with the pilot of 20?**
2. **For the weekly stage:** may a new summary go online by itself when it passes the checks, with the "written by AI" note, or should it wait for your approval? I recommend by itself, with a list of the new ones for you to read.
3. **For the weekly stage:** a Claude API key, which you create and save yourself in the repository's GitHub secrets. It never goes into the code or into the chat. Without a key, you can ask me to write the new ones once a month.

## Sources

Read on 30 December 2026: [Claude batch prices](https://platform.claude.com/docs/en/build-with-claude/batch-processing), [Chrome Summarizer](https://developer.chrome.com/docs/ai/summarizer-api), [Chrome requirements](https://developer.chrome.com/docs/ai/get-started), [Semantic Scholar licence](https://www.semanticscholar.org/product/api/license), [an open Khmer summary model](https://huggingface.co/taravirak/khmer-mt5-summarization) by Singhtaravirak Chea. The paper counts and the Semantic Scholar coverage were measured on our own data the same day.
