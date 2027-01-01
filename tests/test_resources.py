from pipeline.classify import TASKS
from pipeline.sources import resources


class Hub:
    """Answers a search the way Hugging Face does: by a word in the name."""
    rows = {"models": [{"id": "someone/khmer-asr", "downloads": 500, "tags": ["license:mit"]},
                       {"id": "someone/khmer-try", "downloads": 5},
                       {"id": "KrorngAI/TrorYongASR2-small", "downloads": 98, "likes": 2, "pipeline_tag": "automatic-speech-recognition"},
                       {"id": "KrorngAI/TrorYong-khmer", "downloads": 200},
                       {"id": "KrorngAI/TrorYongASR2-small-GGUF", "downloads": 1},
                       {"id": "KrorngAI/TrorYong-draft", "private": True},
                       {"id": "stranger/TrorYongASR2-copy", "downloads": 900}],
            "datasets": []}

    def json(self, url, params, **_):
        return [r for r in self.rows[url.rsplit("/", 1)[-1]] if params["search"].lower() in r["id"].lower()]


def listed(monkeypatch, named):
    monkeypatch.setattr(resources, "_named", lambda: named)
    return [r["id"].split(":")[-1] for r in resources.fetch_huggingface(Hub())]


def test_the_search_for_khmer_keeps_its_limit(monkeypatch):
    assert listed(monkeypatch, []) == ["someone/khmer-asr", "KrorngAI/TrorYong-khmer"]


def test_a_name_added_by_hand_is_listed_below_the_limit_and_once(monkeypatch):
    found = listed(monkeypatch, [{"search": "TrorYong", "owner": "KrorngAI"}])
    assert sorted(found) == ["KrorngAI/TrorYong-khmer", "KrorngAI/TrorYongASR2-small", "someone/khmer-asr"]


def test_every_entry_by_hand_says_what_and_why():
    for n in resources._named():
        assert n["reason"] and ("search" in n and "owner" in n or "/" in n.get("repo", "") or "/" in n.get("skip", ""))
        assert set(n.get("tasks", [])) <= set(TASKS)


def repo(full_name, description="", topics=(), stars=5, fork=False):
    owner, name = full_name.split("/")
    return {"full_name": full_name, "name": name, "owner": {"login": owner}, "description": description, "topics": list(topics), "fork": fork,
            "stargazers_count": stars, "html_url": f"https://github.com/{full_name}", "license": None, "pushed_at": "2026-08-19T00:00:00Z"}


class Git:
    """Answers in pages of 100, and a search by repository the way GitHub does: one that is gone is left out."""
    def __init__(self, *repos):
        self.repos, self.asked = repos, []

    def json(self, url, params, **_):
        self.asked.append(params["q"])
        names = [w[5:] for w in params["q"].split() if w.startswith("repo:")]
        rows = [r for r in self.repos if r["full_name"] in names] if names else [r for r in self.repos if r["stargazers_count"] >= 3]
        start = 100 * (params["page"] - 1)
        return {"total_count": len(rows), "items": rows[start:start + 100]}


def code(monkeypatch, *repos, named=()):
    monkeypatch.setattr(resources, "_named", lambda: list(named))
    return {r["id"][3:]: r["tasks"] for r in resources.fetch_github(Git(*repos))}


def test_language_tools_are_found_under_the_names_programmers_give_them(monkeypatch):
    found = code(monkeypatch,
                 repo("a/KhmerWordSegmentation", "Separate Khmer words from given sentences."),
                 repo("b/khmer-neural-segmenter", "Khmer Neural Segmenter"),
                 repo("c/voxcpm2-khmer-tts-"),
                 repo("d/khmernormalizer", "A missing toolkit", ["khmer", "normalizer"]),
                 repo("e/Khmer2Romanized"),
                 repo("h/khmerime", "Khmer input method engine for seamless roman-to-khmer typing."),
                 repo("f/kfc", "A library to convert khmer unicode text to limon format"),
                 repo("g/akara-android", "Word suggestions", ["khmer", "word-suggestion"]))
    assert found == {"a/KhmerWordSegmentation": ["Word segmentation"], "b/khmer-neural-segmenter": ["Word segmentation"],
                     "c/voxcpm2-khmer-tts-": ["Speech synthesis"], "d/khmernormalizer": ["Spelling and normalisation"],
                     "e/Khmer2Romanized": ["Spelling and normalisation"], "h/khmerime": ["Spelling and normalisation"], "f/kfc": ["Spelling and normalisation"],
                     "g/akara-android": ["Spelling and normalisation"]}


def test_a_toolkit_for_khmer_in_general_is_listed_without_a_task(monkeypatch):
    assert code(monkeypatch, repo("a/KhmerNLP", "Various experimental NLP tasks for Khmer language")) == {"a/KhmerNLP": []}


def test_khmer_late_in_the_description_counts_when_it_names_the_language(monkeypatch):
    found = code(monkeypatch,
                 repo("a/jaws", "Just Another Word Segmenter (JAWS): A Graph Neural Network Model for Khmer Word Segmentation"),
                 repo("b/tokens", "Tiny tokenizer for 50+ languages of the region (Burmese, Karen, Chin, Shan, Mon, Khmer, Lao, Thai)"))
    assert list(found) == ["a/jaws"]


def test_fonts_keyboards_and_apps_are_not_language_tools(monkeypatch):
    assert code(monkeypatch,
                repo("a/khmer-unicode-keyboard", "Khmer Unicode keyboard layout", ["khmer", "unicode"]),
                repo("b/Hanuman", "Khmer Unicode font"),
                repo("c/shop", "Khmer shop, where the simplicity of the POS, a Point-Of-Sale, is fit for small shops. The simplicity of the POS helps"),
                repo("d/konk", "A bilingual (Khmer/English) code analysis tool"),
                repo("e/khmer", "In-memory nucleotide sequence k-mer counting"),
                repo("f/smsk_khmer", "Transcriptome assembly via digital normalization with khmer and Trinity"),
                repo("g/khmer-calendar", "Khmer calendar")) == {}


def test_few_stars_and_copies_are_left_out_unless_added_by_hand(monkeypatch):
    repos = (repo("a/khmer-ocr", stars=2), repo("b/khmer-ocr", fork=True), repo("Socret360/claws", "", stars=1))
    assert code(monkeypatch, *repos) == {}
    assert code(monkeypatch, *repos, named=[{"repo": "Socret360/claws", "tasks": ["Word segmentation"]}, {"repo": "gone/away"}]) == \
        {"Socret360/claws": ["Word segmentation"]}


def test_a_project_left_out_by_hand_stays_out(monkeypatch):
    assert code(monkeypatch, repo("a/khmer-chatbot"), named=[{"skip": "a/khmer-chatbot"}]) == {}


def test_every_page_of_the_search_is_read(monkeypatch):
    assert len(code(monkeypatch, *(repo(f"a{n}/khmer-ocr") for n in range(205)))) == 205
