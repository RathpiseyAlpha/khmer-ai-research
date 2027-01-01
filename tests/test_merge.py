from pipeline.merge import cluster, combine


def rec(title, kind="conference", source="openalex", names=("Dona Valy",), **more):
    return {"source": source, "id": title + source + kind, "title": title, "year": 2024, "date": "2024", "kind": kind, "areas": ["nlp"], "tasks": [],
            "authors": [{"name": n} for n in names], "url": "https://example.org", **more}


def test_preprint_joins_the_published_paper():
    groups = cluster([rec("Khmer text recognition in the wild", "preprint", "arxiv", arxiv="2401.00001"),
                      rec("Khmer Text Recognition in the Wild", doi="10.1/x", names=("Valy Dona",))])
    assert len(groups) == 1
    work = combine(groups[0])
    assert (work["kind"], work["doi"], work["arxiv"]) == ("conference", "10.1/x", "2401.00001")


def test_slightly_retitled_preprint_joins():
    assert len(cluster([rec("Fine tuning strategies for reasoning in Khmer math word problems", "preprint"),
                        rec("Fine-Tuning Strategies for Reasoning in Khmer Math Word Problems.")])) == 1


def test_thesis_and_paper_with_one_title_stay_apart():
    assert len(cluster([rec("Khmer historical manuscripts", "thesis"), rec("Khmer historical manuscripts")])) == 2


def test_same_title_other_authors_stay_apart():
    assert len(cluster([rec("Machine learning in Cambodia", names=("Sok Dara",)), rec("Machine learning in Cambodia", names=("Jane Smith",))])) == 2


def test_thesis_keeps_its_author_not_the_supervisor():
    group = [rec("A thesis on Khmer text", "thesis", "openaire", names=("Michel Verleysen", "Dona Valy")), rec("A thesis on Khmer text", "thesis", "openaire")]
    assert [a["name"] for a in combine(group)["authors"]] == ["Dona Valy"]


def test_english_title_wins_and_the_original_is_kept():
    french, english = "Vers une modélisation statistique du langage khmer", "Toward a statistical model of the Khmer language"
    work = combine(cluster([rec(french, "thesis"), rec(english, "thesis", "hal", title_original=french)])[0])
    assert (work["title"], work["title_original"]) == (english, french)


def test_a_thesis_confirmed_by_hand_is_finished_whatever_the_register_still_says():
    english = "Khmer script as a representative of low-resource languages"
    work = combine(cluster([rec(english, "thesis", "theses.fr", status="ongoing", year=2023, date="2023-11-01"),
                            rec(english, "thesis", "curated", status="completed", year=2026, date="2026")])[0])
    assert (work["status"], work["year"], work["date"]) == ("completed", 2026, "2026")
