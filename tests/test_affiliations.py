import pytest

from pipeline.affiliations import in_cambodia, match, vouches
from pipeline.record import author


@pytest.mark.parametrize("raw, expected", [
    ("International University, Phnom Penh, Cambodia", ["iu"]),
    ("Phnom Penh International University", ["ppiu"]),
    ("Paragon International University", ["paragon"]),
    ("Institut de Technologie du Cambodge, Phnom Penh", ["itc"]),
    ("Candidate of Energy Technology, ITC, Phnom Penh, Cambodia", ["itc"]),
    ("Pannasastra University of Cambodia", ["puc"]),
    ("Institute of Information Technology, University of Heng Samrin Thbongkhmum, Cambodia", ["uhst"]),
    ("Royal University of Phnom Penh, Cambodia; Institute of Technology of Cambodia", ["itc", "rupp"]),
    # Same name, another country.
    ("School of Biomedical Engineering, International University, Vietnam National University HCMC", []),
    ("National Institute of Education, Nanyang Technological University Singapore", []),
    ("Institute of Science and Technology", []),
    ("ITC Limited, Bangalore, India", []),
    ("Sheikh Zayed International University", []),
    ("Max Planck Institute for Informatics, Saarland Informatics Campus", []),
])
def test_match(raw, expected):
    assert sorted(match(raw)) == sorted(expected)


def test_country_code_from_orcid_settles_generic_names():
    assert match("International University", "KH") == ["iu"]
    assert match("International University", "VN") == []


def test_kh_is_a_whole_word():
    assert in_cambodia("Phnom Penh 12156, KH")
    assert not in_cambodia("Sheikh Zayed Road, Dubai")


def test_an_address_that_needs_a_second_sign_does_not_vouch():
    assert vouches(["itc"]) and vouches(["other-kh"]) and vouches(["iic", "rupp"])
    assert not vouches(["iic"]) and not vouches([])


@pytest.mark.parametrize("raw, expected", [
    ("Institute of Technology of Cambodia", ["itc"]),
    ("Takeo Provincial Hospital, Doun Kaev, Cambodia", ["other-kh"]),
    ("Department of Computer Science, National Polytechnic of Cambodia, Cambodia", ["npic"]),
    ("University of Puthisatra, Phnom Enh, Cambodia", ["up"]),
    ("Independent Researcher, Pailin, Cambodia", ["no-institution"]),
    ("Private Academic and Editorial Consultant, Samraong, Cambodia", ["no-institution"]),
    ("Siem Reap, Cambodia", ["no-institution"]),
    ("Professor, Tonle Sap Institute of Engineering and Commerce, Cambodia", None),
    ("Saanvi , Drishti Country Names Afghanistan , Albania , Algeria , Andorra, Cambodia", None),
])
def test_what_an_address_is_worth(raw, expected):
    assert author("Dara Sok", raw=[raw]).get("kh") == expected


def test_a_named_institution_beats_a_bare_place():
    assert author("Dara Sok", raw=["Siem Reap, Cambodia", "Takeo Provincial Hospital, Cambodia"])["kh"] == ["other-kh"]
