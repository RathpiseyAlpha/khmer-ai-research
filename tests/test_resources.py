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
    assert all(n["search"] and n["owner"] and n["reason"] for n in resources._named())
