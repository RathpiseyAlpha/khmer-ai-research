"""OpenAlex: papers by Cambodian affiliation, by Khmer topic and by person."""
from __future__ import annotations

import os

from ..record import author, work
from ..text import abstract_from_index, arxiv_id

API = "https://api.openalex.org/works"
SELECT = ("id,doi,title,publication_year,publication_date,type,language,cited_by_count,authorships,primary_topic,"
          "abstract_inverted_index,primary_location,best_oa_location,open_access")
SKIP = {"paratext", "erratum", "retraction", "peer-review", "software", "supplementary-materials", "grant"}
KINDS = {"conference-paper": "conference", "conference-abstract": "conference", "book-chapter": "chapter", "preprint": "preprint",
         "dissertation": "thesis", "dataset": "dataset", "review": "article", "book": "book"}
AI_WORDS = ('("machine learning" OR "deep learning" OR "neural network" OR "artificial intelligence" OR "computer vision" OR '
            '"natural language processing" OR "language model" OR "speech recognition" OR "object detection" OR "image classification")')
KHMER_WORDS = ('khmer AND (recognition OR speech OR OCR OR translation OR corpus OR segmentation OR handwritten OR "language model" OR '
               'text-to-speech OR tokenization OR "natural language" OR "sign language" OR "deep learning")')


def _secret() -> dict | None:
    key = os.environ.get("OPENALEX_API_KEY")
    return {"api_key": key} if key else None


def _pages(client, filters: str, limit: int = 10):
    for page in range(1, limit + 1):
        data = client.json(API, {"filter": filters, "per-page": 200, "page": page, "select": SELECT}, secret=_secret())
        yield from data["results"]
        if page * 200 >= data["meta"]["count"]:
            return


def _authors(item: dict) -> list[dict]:
    people = []
    for entry in item.get("authorships") or []:
        who = entry.get("author") or {}
        raw = [a["raw_affiliation_string"] for a in entry.get("affiliations") or [] if a.get("raw_affiliation_string")]
        foreign = [{"name": i["display_name"], "country": i["country_code"]} for i in entry.get("institutions") or []
                   if i.get("country_code") and i["country_code"] != "KH"]
        name = who.get("display_name") or entry.get("raw_author_name")
        if name:
            people.append(author(name, orcid=who.get("orcid") or "", openalex=who.get("id") or "",
                                 raw=raw or entry.get("raw_affiliation_strings"), foreign=foreign))
    return people


def to_record(item: dict) -> dict | None:
    if item.get("type") in SKIP or not item.get("title"):
        return None
    place = item.get("primary_location") or {}
    best = item.get("best_oa_location") or {}
    topic = item.get("primary_topic") or {}
    subfield = ((topic.get("subfield") or {}).get("id") or "").rsplit("/", 1)[-1]
    landing = place.get("landing_page_url") or ""
    openalex_id = item["id"].rsplit("/", 1)[-1]
    return work(
        "openalex", openalex_id, item["title"], abstract=abstract_from_index(item.get("abstract_inverted_index")), subfield=subfield,
        year=item.get("publication_year"), date=item.get("publication_date") or "", kind=KINDS.get(item.get("type"), "article"),
        venue=(place.get("source") or {}).get("display_name") or "", doi=item.get("doi") or "",
        arxiv=arxiv_id(landing, best.get("landing_page_url"), best.get("pdf_url")), url=item.get("doi") or landing or item["id"],
        pdf=best.get("pdf_url") or "", authors=_authors(item), cited=item.get("cited_by_count") or 0, lang=item.get("language") or "")


def fetch(client) -> list[dict]:
    queries = [
        "authorships.institutions.country_code:KH,primary_topic.field.id:17",
        f"authorships.institutions.country_code:KH,title_and_abstract.search:{AI_WORDS}",
        "raw_affiliation_strings.search:cambodia,primary_topic.subfield.id:1702|1707",
        "title_and_abstract.search:khmer,primary_topic.field.id:17",
        f"title_and_abstract.search:{KHMER_WORDS}",
    ]
    seen: dict[str, dict | None] = {}
    for filters in queries:
        for item in _pages(client, filters):
            if item["id"] not in seen:             # the queries overlap a lot
                seen[item["id"]] = to_record(item)
    return [r for r in seen.values() if r]


def _by_author(client, field: str, ids: list[str], about: tuple[str, ...] = ("primary_topic.field.id:17|22|18|26",)) -> list[dict]:
    found: dict[str, dict | None] = {}
    for start in range(0, len(ids), 40):
        batch = "|".join(sorted(ids)[start:start + 40])
        for topic in about:
            for item in _pages(client, f"authorships.author.{field}:{batch},{topic}", limit=8):
                if item["id"] not in found:
                    found[item["id"]] = to_record(item)
    return [r for r in found.values() if r]


def fetch_people(client, orcids: list[str]) -> list[dict]:
    """AI works of people whose ORCID record shows a Cambodian link."""
    return _by_author(client, "orcid", orcids)


def fetch_authors(client, numbers: list[str]) -> list[dict]:
    """AI works of people who signed from Cambodia, wherever they wrote them, by OpenAlex's own author number.

    It reaches people without an ORCID. The number sometimes covers two people of
    one name, so the build asks for proof (people.proven) before it shows a work.
    """
    # The second search finds AI papers that OpenAlex files under medicine, farming and other subjects.
    return _by_author(client, "id", numbers, ("primary_topic.field.id:17|22|18|26", f"title_and_abstract.search:{AI_WORDS}"))
