"""Decide what a work is about, from its title, abstract and source topic.

Rules, not a model: every decision can be explained and tested. The abstract is
read here and then thrown away; it is never stored or published.
"""
from __future__ import annotations

import re
from functools import lru_cache

from .text import clean


def _rx(*parts: str) -> re.Pattern:
    """Any of the parts, tried only where a word starts, which is much faster.

    Japanese has no spaces between words, so those parts may start anywhere.
    """
    words = [p for p in parts if ord(p[0]) < 0x2E80]
    anywhere = [p for p in parts if ord(p[0]) >= 0x2E80]
    return re.compile("|".join([rf"\b(?:{'|'.join(words)})"] + anywhere), re.I)


AREAS: dict[str, re.Pattern] = {
    "nlp": _rx(
        r"natural language", r"(?-i:\bNLP\b)", r"language models?\b", r"(?-i:\bV?LLMs?\b)", r"(?-i:\bMLLMs?\b)", r"machine translation",
        r"neural translation", r"word segment", r"text segment", r"tokeni[sz]", r"part[- ]of[- ]speech", r"(?-i:\bPOS)[- ]tag",
        r"named entit", r"(?-i:\bNER\b)", r"sentiment", r"text classif", r"document classif", r"text summari", r"headline generation",
        r"question[- ]answer", r"spell(ing)?[- ](check|correct)", r"homophone", r"parallel (corpus|corpora|sentence|text)",
        r"bilingual", r"treebank", r"syntactic (analys|pars)", r"morphological", r"word embedding", r"text embedding",
        r"information retrieval", r"semantic search", r"keyword extraction", r"chatbot", r"transliterat", r"romani[sz]ation",
        r"grapheme[- ]to[- ]phoneme", r"(?-i:\bBERT\b)", r"(?-i:\bBART\b)", r"retrieval[- ]augmented", r"(?-i:\bRAG\b)", r"low[- ]resourced? language",
        r"computational linguist", r"text normali[sz]", r"unicode", r"stop ?words?", r"fake news", r"hate speech", r"plagiarism detection",
        r"言語処理", r"機械翻訳", r"langues? peu dot[ée]e", r"traitement automatique (des|du) langue?s?", r"traduction automatique"),
    "speech": _rx(
        r"speech recognition", r"speech synthesis", r"text[- ]to[- ]speech", r"speech[- ]to[- ]text", r"(?-i:\bTTS\b)", r"(?-i:\bASR\b)",
        r"speech translation", r"speaker (recognition|identification|verification|diari)", r"spoken (language|term|digit)",
        r"speech (corpus|processing|enhancement|dataset|emotion|technology)", r"voice (assistant|control|cloning|conversion|recognition)",
        r"keyword spotting", r"wav2vec", r"whisper", r"音声認識", r"音声合成", r"reconnaissance (automatique )?de la parole",
        r"synth[èe]se (de la parole|vocale)"),
    "vision": _rx(
        r"computer vision", r"(?-i:\bOCR\b)", r"optical character", r"character recognition", r"handwrit", r"handwritten", r"scene[- ]text",
        r"text (detection|recognition|spotting|localization)", r"document image", r"document (layout|analysis|understanding)",
        r"palm[- ]leaf", r"image (classif|segment|recogni|process|retriev|caption|enhanc|generation|super|analysis|based|denois)",
        r"object (detection|recognition|tracking)", r"\bYOLO", r"face (recognition|detection|verification)", r"facial (recognition|expression)",
        r"sign language", r"pose (estimation|recognition)", r"posture recognition", r"action recognition", r"semantic segmentation",
        r"instance segmentation", r"vision transformer", r"vision[- ]language", r"visual (recognition|question|place)", r"point cloud",
        r"video (analy|surveillance|classif|understanding|anonymi)", r"licen[sc]e plate", r"3D reconstruction", r"histopatholog", r"whole slide image",
        r"font generation", r"reconnaissance de texte", r"traitement d.images?", r"vision par ordinateur", r"文字認識", r"画像"),
    "ml": _rx(
        r"machine[- ]learning", r"deep[- ]learning", r"neural net", r"reinforcement learning", r"federated learning", r"transfer learning",
        r"contrastive learning", r"representation learning", r"self-supervised", r"semi-supervised", r"unsupervised learning",
        r"supervised learning", r"random forest", r"support vector", r"gradient boosting", r"\bXGBoost\b", r"(?-i:\bLSTM\b)", r"(?-i:\bCNN\b)", r"(?-i:\bGRU\b)",
        r"convolutional", r"recurrent neural", r"generative adversarial", r"diffusion model", r"decision tree", r"k-nearest",
        r"nearest[- ]neighbou?r", r"data mining", r"anomaly detection", r"feature selection", r"ensemble (learning|model|method)",
        r"stochastic gradient", r"matrix factori[sz]ation", r"apprentissage (automatique|profond)", r"r[ée]seaux? de neurones", r"機械学習", r"深層学習"),
    "ai": _rx(
        r"artificial intelligence", r"(?-i:\bAI\b)", r"(?-i:\bXAI\b)", r"generative AI", r"ChatGPT", r"\bGPT-?\d", r"expert system",
        r"knowledge (graph|representation|tracing)", r"recommend(er|ation) (system|engine)", r"recommendation (model|algorithm)",
        r"intelligent tutor", r"multi[- ]agent", r"swarm (optimi[sz]ation|intelligence)", r"genetic algorithm", r"fuzzy (logic|inference|control)",
        r"learning analytics", r"autonomous (vehicle|driving|robot|navigation)", r"intelligence artificielle", r"人工知能"),
}

# Tasks are only shown for work on the Khmer language, script or speech.
TASKS: dict[str, re.Pattern] = {
    "Text recognition (OCR)": _rx(r"(?-i:\bOCR\b)", r"optical character", r"character recognition", r"text recognition", r"line recognition",
                                  r"reconnaissance de texte"),
    "Handwriting and manuscripts": _rx(r"handwrit", r"palm[- ]leaf", r"manuscript", r"inscription", r"historical document"),
    "Scene text": _rx(r"scene[- ]text", r"text (detection|spotting)", r"text in the wild", r"dans des sc[èe]nes"),
    "Speech recognition": _rx(r"speech recognition", r"(?-i:\bASR\b)", r"speech[- ]to[- ]text", r"spoken digit", r"音声認識",
                              r"reconnaissance (automatique )?de la parole", r"voice control"),
    "Speech synthesis": _rx(r"text[- ]to[- ]speech", r"(?-i:\bTTS\b)", r"speech synthesis", r"voice cloning"),
    "Machine translation": _rx(r"machine translation", r"neural translation", r"speech translation", r"parallel (corpus|corpora|sentence|text)",
                               r"bilingual", r"traduction automatique", r"(?-i:\bSMT\b)", r"(?-i:\bNMT\b)", r"to[- ]khmer .*(translation|reorder)"),
    "Word segmentation": _rx(r"word[- ]segment", r"text segment", r"tokeni[sz]", r"word break", r"line break"),
    "Tagging, parsing and entities": _rx(r"part[- ]of[- ]speech", r"(?-i:\bPOS\b)", r"named entit", r"(?-i:\bNER\b)", r"entity", r"treebank", r"pars(er|ing)",
                                         r"morphological", r"syntactic"),
    "Spelling and normalisation": _rx(r"spell", r"homophone", r"text normali[sz]", r"grapheme[- ]to[- ]phoneme", r"(?-i:\bG2P\b)", r"transliterat",
                                      r"romani[sz]ation", r"unicode", r"encoding"),
    "Classification and sentiment": _rx(r"sentiment", r"text classif", r"document classif", r"news classif", r"topic classif", r"hate speech",
                                        r"fake news"),
    "Search and question answering": _rx(r"question[- ]answer", r"information retrieval", r"semantic search", r"search engine",
                                         r"retrieval[- ](system|augmented)", r"(?-i:\bRAG\b)", r"chatbot", r"keyword extraction"),
    "Language models": _rx(r"language models?\b", r"(?-i:\bLLMs?\b)", r"(?-i:\bMLLMs?\b)", r"(?-i:\bBERT\b)", r"(?-i:\bBART\b)", r"pre-?trained", r"(?-i:\bGPT)"),
    "Summarisation": _rx(r"summari[sz]", r"headline generation"),
    "Sign language": _rx(r"sign language"),
}

_KHMER = re.compile(r"\bkhmers?\b|\bkhm[eè]re?s?\b|ខ្មែរ|クメール語|カンボジア語|cambodian (language|script|text|speech|sign|dialect|character)"
                    r"|\bkhPOS\b|langue cambodgienne", re.I)
_NOT_LANGUAGE = re.compile(r"khmers? rouges?|red khmer|mon[- ]khmer|khmer empire|empires? khm[eè]re?s?|khmer temple|khmer architect|kun khmer|khmer (dance|music|food|cuisine|people|ethnic|household|minorit|stone(?! inscription)|heritage|sculpture)"
                           r"|khmer(\(\d\))? (efl|esl|learners?|students?|teachers?|undergraduates?)\b", re.I)
_KHMER_LANGUAGE = re.compile(r"(khmer|cambodian)[- ](\w+[- ])?(language|script|text|speech|character|word|document|sentence|corpus|sign|voice|handwrit|dataset|asr|ocr|nlp|manuscript|"
                             r"news|spelling|homophone|writing|font|question|translation|english)|(in|into|to|from) khmer\b(?! \w*(empire|temple|site|cit|civili|period|world|art\b|archaeo|monument|territor))"
                             r"|(langue|[ée]criture|texte|parole) khm[eè]re\b", re.I)
_HERITAGE = re.compile(r"khmer (temple|heritage|empire|stone(?! inscription)|sculpture|statue|architect|ceramic|art\b|cultural)|cambodian (historical )?(temple|heritage)|\bangkor(ian)?\b|empire khmer", re.I)
# 'khmer' is also a k-mer counting package for DNA sequencing.
_KMER = re.compile(r"k-?mer count|nucleotide|sequencing reads|\bgenom|de ?bruijn", re.I)

# Also used by linguists and historians, so they need company to count.
WEAK = re.compile(r"^(transliterat|romani[sz]|morphological|syntactic|bilingual|unicode|stop ?words?|handwrit|palm[- ]leaf|whisper|parallel text|text recognition)", re.I)

AI_SUBFIELDS = {"1702", "1707"}                     # Artificial Intelligence; Computer Vision
NEAR_SUBFIELDS = {"1709", "1710", "1711", "1706", "1203", "3310"}  # HCI, Information Systems, Signal, CS Applications, Linguistics


def khmer_focus(title: str, abstract: str) -> bool:
    """True when the work is about Khmer, not when it only mentions it."""
    text = f"{title} {abstract}"
    if _KMER.search(text):
        return False
    title_left = _NOT_LANGUAGE.sub(" ", title)
    if _KHMER.search(title_left):
        return True
    # A paper that lists Khmer among many languages mentions it once or twice.
    body = _NOT_LANGUAGE.sub(" ", abstract)
    return len(_KHMER.findall(body)) >= 3 and bool(_KHMER_LANGUAGE.search(body))


def heritage_focus(title: str, abstract: str) -> bool:
    """AI used on Khmer temples, sculpture and archaeology."""
    return bool(_HERITAGE.search(title)) or len(_HERITAGE.findall(abstract)) >= 2


def classify(title: str, abstract: str = "", subfield: str = "", extra: str = "") -> dict:
    return dict(_classify(title, abstract, subfield, extra))


@lru_cache(maxsize=None)
def _classify(title: str, abstract: str, subfield: str, extra: str) -> dict:
    """Return areas, tasks, khmer and strong for one work.

    strong: the work is really AI, ML, NLP or vision, not a paper from another
    subject that used one such tool in passing.
    """
    title, abstract, extra = clean(title), clean(abstract), clean(extra)
    headline = f"{title} . {extra}"
    in_title = {a for a, rx in AREAS.items() if rx.search(headline)}
    hits = {a: {m.group(0).lower() for m in rx.finditer(abstract)} for a, rx in AREAS.items()}
    khmer = khmer_focus(title, abstract)

    distinct = sum(len(h) for h in hits.values())
    firm_title = any(not WEAK.match(m.group(0)) for rx in AREAS.values() for m in rx.finditer(headline))
    firm_text = sum(not WEAK.match(h) for found in hits.values() for h in found)
    strong = firm_title or bool(in_title and (firm_text or subfield in AI_SUBFIELDS))
    if not strong and subfield in AI_SUBFIELDS:
        strong = distinct >= 1
    if not strong and subfield in NEAR_SUBFIELDS:
        strong = distinct >= 3 and firm_text >= 2
    if not strong and khmer:
        strong = firm_text >= 1 or subfield in AI_SUBFIELDS

    areas = set(in_title)
    if strong:
        areas |= {a for a, h in hits.items() if len(h) >= 2}
        if not areas:
            areas = {a for a, h in hits.items() if h}
        if not areas:
            areas = {"vision"} if subfield == "1707" else {"ai"}
        if len(areas) > 1 and "ai" in areas and "ai" not in in_title:
            areas.discard("ai")
    tasks = []
    if khmer and strong:
        tasks = [t for t, rx in TASKS.items() if rx.search(title)]
        if not tasks:
            tasks = [t for t, rx in TASKS.items() if len(rx.findall(abstract)) >= 2]
    order = list(AREAS)
    return {"areas": sorted(areas, key=order.index) if strong else [], "tasks": tasks, "khmer": khmer and strong,
            "heritage": strong and not khmer and heritage_focus(title, abstract), "strong": strong}
