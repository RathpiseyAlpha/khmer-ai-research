from pipeline.people import assign_slugs, describe, group_mentions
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
