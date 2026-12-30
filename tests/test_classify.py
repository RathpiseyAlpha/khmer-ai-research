import pytest

from pipeline.classify import classify


@pytest.mark.parametrize("title, areas", [
    ("Khmer OCR with a convolutional network", {"vision", "ml"}),
    ("Khmer POS Tagger: A Transformation-based Approach", {"nlp"}),
    ("Multi-lingual Transformer Training for Khmer Automatic Speech Recognition", {"speech"}),
    ("AI literacy among Cambodian students", {"ai"}),
])
def test_areas(title, areas):
    result = classify(title)
    assert result["strong"] and areas <= set(result["areas"])


@pytest.mark.parametrize("title, abstract", [
    ("Khmer Rouge Ideology", ""),
    ("Sur l'ancienneté des écritures thai d'origine indo-khmère", "J'ai étudié les manuscrits."),
    ("DHARMA Transliteration Guide", ""),
    ("The role of Sanskrit in the development of the Khmer language: an epigraphic study", "Transliteration of Khmer inscriptions."),
    ("Affixation in modern Khmer", "A morphological study of Khmer."),
])
def test_other_subjects_stay_out(title, abstract):
    assert not classify(title, abstract)["strong"]


def test_khmer_the_language_not_the_dna_tool():
    assert not classify("The khmer software package: enabling efficient nucleotide sequence analysis", "k-mer counting for sequencing reads", "1702")["khmer"]


def test_mentioning_khmer_once_is_not_about_khmer():
    result = classify("A language model for 204 languages", "We test on Thai, Lao and Khmer with a multilingual language model and machine translation.", "1702")
    assert result["strong"] and not result["khmer"]


def test_khmer_temples_are_not_khmer_language():
    result = classify("Khmer temple classification using deep learning")
    assert result["strong"] and not result["khmer"]


def test_archaeology_is_heritage_not_language():
    result = classify("Archaeological mapping with deep learning", "Remains of Khmer cities. We study the Khmer Empire and Khmer temples around Angkor, in Khmer sites.")
    assert result["heritage"] and not result["khmer"]


def test_khmer_students_learning_english_are_not_about_khmer():
    assert not classify("Fostering AI Tools in Oral Fluency Developing among Khmer(1) EFL University Students", "Ten Khmer EFL students used an AI tool.")["khmer"]


def test_khmer_stone_inscriptions_are_about_the_script():
    result = classify("A Benchmark for Khmer Stone Inscription Analysis", extra="document image analysis")
    assert result["strong"] and result["khmer"]
