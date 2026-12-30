from pipeline.build import _combined


def rec(title, **more):
    author = {"name": "Dara Sok", "openalex": "A1", **more.pop("who", {})}
    return {"source": "openalex", "id": title, "title": title, "kind": "conference", "year": 2024, "date": "2024", "areas": ["ml"], "url": "https://example.org",
            "authors": [author], **more}


def titles(works):
    return [w["title"] for w in works]


def test_a_record_by_author_number_never_touches_a_work_we_have():
    ours = rec("Tracking people in video", doi="10.1/a")
    same = rec("Tracking people in video", doi="10.1/a", who={"abroad": [{"name": "Tokyo", "country": "JP"}]})
    first, second = _combined([ours], [same], [])
    assert titles(first) == ["Tracking people in video"] and not second
    assert "abroad" not in first[0]["authors"][0]


def test_it_joins_the_index_only_when_it_can_stand_there_by_itself():
    signed = rec("Detecting anomalies in networks", who={"kh": ["camtech"]})
    khmer = rec("Reading Khmer handwriting", khmer=True)
    abroad = rec("Cloth simulation from video", who={"abroad": [{"name": "Tokyo", "country": "JP"}]})
    first, second = _combined([], [signed, khmer, abroad], [])
    assert set(titles(first)) == {"Detecting anomalies in networks", "Reading Khmer handwriting"} and titles(second) == ["Cloth simulation from video"]
