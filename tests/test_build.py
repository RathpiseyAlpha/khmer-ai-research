from pipeline.build import _combined, _signed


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


def test_an_author_written_by_hand_keeps_the_printed_address():
    assert _signed("Dona Valy") == {"name": "Dona Valy"}
    assert _signed({"name": "Hengly Em", "at": "Institute of Technology of Cambodia"})["kh"] == ["itc"]
    away = _signed({"name": "Bernard Gosselin", "abroad": "University of Mons", "country": "BE"})
    assert away["abroad"] == [{"name": "University of Mons", "country": "BE"}] and "kh" not in away


def test_the_full_author_list_wins_over_the_one_name_a_source_has():
    short = rec("Word spotting on printed documents", doi="10.1/b", pdf="https://example.org/a.pdf")
    full = {**rec("Word spotting on printed documents", doi="10.1/b"), "source": "curated",
            "authors": [_signed({"name": n, "at": "Institute of Technology of Cambodia"}) for n in ("Dara Sok", "Dona Valy")]}
    (work,), _ = _combined([short, full], [], [])
    assert [a["name"] for a in work["authors"]] == ["Dara Sok", "Dona Valy"] and work["authors"][0]["openalex"] == "A1" and work["pdf"]
