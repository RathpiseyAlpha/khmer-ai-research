import pytest

from pipeline.affiliations import in_cambodia, match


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
