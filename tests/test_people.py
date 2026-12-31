from pipeline.people import assign_slugs, describe, group_mentions, others_of, proven, visited
from pipeline.text import name_key, tidy_name

FR = {"name": "La Rochelle", "country": "FR"}


def work(title="Khmer OCR", khmer=True, kind="conference", authors=(), **more):
    return {"key": title, "title": title, "khmer": khmer, "kind": kind, "year": 2024, "date": "2024", "url": "https://example.org", "areas": ["vision"],
            "authors": list(authors), **more}


def person(works, profiles=None, name=""):
    profiles = profiles or {}
    found = [describe(g, works, profiles, {}) for g in group_mentions(works, profiles, [])]
    return next(p for p in found if name_key(p["name"]) == name_key(name)) if name else found[0]


def profile(education=(), employment=()):
    return {"1": {"id": "1", "name": "Sok Dara", "education": list(education), "employment": list(employment)}}


def row(org, country, degree="", start=None, end=None, kh=None):
    return {k: v for k, v in {"org": org, "country": country, "degree": degree, "start": start, "end": end, "kh": kh}.items() if v}


ME = {"name": "Dara Sok", "orcid": "1"}


def test_khmer_name_order_does_not_matter():
    works = [work("A", authors=[{"name": "Dona Valy", "kh": ["itc"]}]), work("B", authors=[{"name": "VALY Dona", "kh": ["itc"]}])]
    assert len(group_mentions(works, {}, [])) == 1


def test_same_name_with_two_orcids_is_two_people():
    works = [work("A", authors=[{"name": "Dara Sok", "orcid": "1", "kh": ["itc"]}]), work("B", authors=[{"name": "Dara Sok", "orcid": "2", "kh": ["itc"]}])]
    assert len(group_mentions(works, {}, [])) == 2


def test_same_name_with_nothing_in_common_is_two_people():
    works = [work("A", authors=[{"name": "Dara Sok", "kh": ["itc"]}, {"name": "X Y"}]), work("B", authors=[{"name": "Dara Sok", "abroad": [FR]}, {"name": "P Q"}])]
    assert len([p for p in group_mentions(works, {}, []) if p["key"] == "dara sok"]) == 2


def test_listed_papers_join_one_person_and_nobody_else_of_that_name():
    works = [work(t, authors=[{"name": "Dara Sok", "kh": [k]}, {"name": other}], doi=d) for t, k, other, d in
             (("A", "itc", "X Y", "10.1/a"), ("B", "mptc", "P Q", "10.1/b"), ("C", "num", "R S", "10.1/c"))]
    curated = [{"name": "Sok Dara", "papers": ["10.1/a", "https://doi.org/10.1/B"]}]
    found = sorted(sorted(n["work"] for n in p["mentions"]) for p in group_mentions(works, {}, curated) if p["key"] == "dara sok")
    assert found == [[0, 1], [2]]


def test_what_somebody_confirmed_makes_a_link_and_says_so():
    works = [work("A", authors=[{"name": "Dara Sok", "abroad": [FR]}])]
    note = {"name": "Dara Sok", "links": [{"type": "education", "kh": "itc"}, {"type": "employment", "kh": "cadt"}]}
    (group,) = group_mentions(works, {}, [])
    assert describe(group, works, {}, {})["group"] == "international"
    found = describe(group, works, {}, {group["key"]: note})
    assert found["group"] == "abroad" and found["kh"] == ["itc", "cadt"] and all(e["by"] == "hand" for e in found["evidence"])


def test_studied_in_cambodia_then_abroad():
    who = person([work(authors=[ME])], profile([row("ITC", "KH", "bachelor", 2012, 2017, "itc"), row("Pusan", "KR", "phd", 2024)]))
    assert who["group"] == "abroad" and who["now"]["role"] == "PhD student" and who["evidence"][0]["type"] == "education"


def test_visiting_title_is_not_a_cambodian_link():
    works = [work(str(i), khmer=False, authors=[{**ME, "kh": ["up"], "abroad": [{"name": "Delhi", "country": "IN"}]}]) for i in range(4)]
    assert person(works)["group"] == "international"


def test_remote_doctorate_after_study_elsewhere_is_not_enough():
    who = person([work(khmer=False, authors=[ME])], profile([row("Leipzig", "DE", "master", 1998, 2003), row("IIC", "KH", "phd", 2023, 2025, "iic")],
                                                            [row("Leipzig", "DE", start=2010)]))
    assert who["group"] == "international"


def test_joint_phd_with_a_shared_address_is_linked():
    works = [work("Paper", False, authors=[{"name": "Dara Sok", "kh": ["cadt"], "abroad": [FR]}]),
             work("Thesis", False, "thesis", [{"name": "Dara Sok"}], level="phd", status="ongoing", school=FR)]
    who = person(works)
    assert who["group"] == "abroad" and who["degrees"][0]["status"] == "ongoing"


def test_a_name_alone_proves_nothing():
    assert person([work(authors=[{"name": "Sokha Chan", "abroad": [FR]}])])["linked"] is False


def test_titles_are_not_part_of_a_name():
    assert tidy_name("Dr. Dara SOK") == "Dara Sok"
    assert tidy_name("Prof Dr Dara Sok") == "Dara Sok"


def test_eng_is_a_family_name():
    assert tidy_name("Eng Sokha") == "Eng Sokha"
    assert tidy_name("ENG, Sokha") == "Sokha Eng"


def test_address_of_a_university_that_needs_a_second_sign():
    works = [work(str(i), khmer=False, authors=[{**ME, "kh": ["iic"]}]) for i in range(4)]
    who = person(works)
    assert who["group"] == "international" and not who["linked"] and not who["evidence"]


def test_that_address_counts_with_another_sign():
    signed = work("Signed", khmer=False, authors=[{**ME, "kh": ["iic"]}])
    assert person([signed], profile([row("RUPP", "KH", "bachelor", 2010, 2014, "rupp")]))["linked"]
    assert person([signed, work("Other", khmer=False, authors=[{**ME, "kh": ["itc"]}])])["linked"]
    assert person([signed], profile([row("IIC", "KH", "bachelor", 2010, 2014, "iic")]))["linked"]


def test_two_people_with_one_name_keep_their_addresses():
    history, seen = {}, []
    for _ in range(3):
        two = [{"name": "Dara Sok", "orcid": ""}, {"name": "Dara Sok", "orcid": ""}]
        assign_slugs(two, history)
        seen.append([p["id"] for p in two])
    assert seen == [["dara-sok", "dara-sok-2"]] * 3


def test_work_on_khmer_is_a_second_sign():
    assert person([work(khmer=True, authors=[{**ME, "kh": ["iic"]}])])["group"] == "cambodia"


def test_someone_without_an_institution_is_still_in_cambodia():
    who = person([work(khmer=False, authors=[{**ME, "kh": ["no-institution"]}])])
    assert who["group"] == "cambodia" and who["now"]["kh"] == "other-kh"


def test_a_visit_is_not_a_link_but_a_new_job_is():
    abroad = [work(f"F{y}", khmer=False, year=y, date=str(y), authors=[{**ME, "abroad": [FR]}]) for y in range(2015, 2021)]
    here = {**ME, "kh": ["cadt"]}
    moved = work("New", khmer=False, year=2025, date="2025", authors=[here])
    visited = work("Visit", khmer=False, year=2017, date="2017-05", authors=[here])
    assert person([*abroad, moved])["group"] == "cambodia"
    assert person([*abroad, visited])["group"] == "international"


def found_by_number(known, further, profile=None, note=None):
    """The further works that are shown on the page of the author of known[0]."""
    works = [*known, *further]
    groups = group_mentions(known, {}, [])
    more = others_of(groups, works, len(known), [])
    n = next(i for i, g in enumerate(groups) if g["key"] == "dara sok")
    return {works[i]["title"] for i in proven(groups[n], set(range(len(known))), works, more[n], profile or {}, note or {})}


NUMBER = {"name": "Dara Sok", "openalex": "A1"}
KNOWN = work("Known", authors=[{**NUMBER, "kh": ["itc"]}, {"name": "Teacher One"}])


def test_a_paper_needs_more_than_an_author_number():
    team = work("Same team abroad", authors=[{**NUMBER, "abroad": [FR]}, {"name": "Teacher One"}])
    lab = work("Same lab abroad", authors=[{**NUMBER, "abroad": [FR]}, {"name": "Lab Mate"}])
    other = work("Somebody else", authors=[{**NUMBER, "abroad": [{"name": "Delhi", "country": "IN"}]}, {"name": "No One"}])
    assert found_by_number([KNOWN], [other, lab, team]) == {"Same team abroad", "Same lab abroad"}
    assert found_by_number([KNOWN], [other, lab]) == set()


def test_an_orcid_that_openalex_filled_in_is_not_proof_but_the_own_record_is():
    tokyo = work("Tokyo", authors=[{**NUMBER, "orcid": "1", "abroad": [{"name": "Tokyo", "country": "JP"}]}, {"name": "C D"}])
    assert found_by_number([KNOWN], [tokyo]) == set()
    assert found_by_number([KNOWN], [tokyo], {"own": "10.1/x tokyo"}) == {"Tokyo"}
    assert found_by_number([KNOWN], [tokyo], {"education": [row("Tokyo", "JP", "phd")]}) == {"Tokyo"}
    assert found_by_number([KNOWN], [tokyo], note={"openalex": ["A1"]}) == {"Tokyo"}


def test_papers_found_by_number_come_after_the_person_is_settled():
    # A later paper from abroad must not move or remove somebody listed for work in Cambodia.
    later = work("Later", khmer=False, year=2026, date="2026", authors=[{**NUMBER, "abroad": [FR]}, {"name": "Teacher One"}])
    groups = group_mentions([KNOWN], {}, [])
    assert len(next(g for g in groups if g["key"] == "dara sok")["mentions"]) == 1
    who = describe(next(g for g in groups if g["key"] == "dara sok"), [KNOWN, later], {}, {})
    assert who["group"] == "cambodia" and who["linked"]
    assert found_by_number([KNOWN], [later]) == {"Later"}


def test_one_paper_in_passing_is_a_visit():
    abroad = [f"20{y}" for y in range(15, 21)]
    assert visited(["2017"], abroad)
    assert not visited(["2025"], abroad)             # the latest step: they moved here
    assert not visited(["2016", "2017"], abroad)
    assert not visited(["2017"], abroad[:4])
