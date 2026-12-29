import time

from app.retrieval import RetrievalEngine, tokenize
from rank_bm25 import BM25Okapi


QUERIES = [
    ("duration", "What is the standard duration and credit load for TU Dortmund's Data Science Master?"),
    ("grade_5.0", "How does the 5.0 failing grade work in TU Dortmund's PO?"),
    ("retakes", "How many times can I repeat a failed exam?"),
    ("thesis_time", "How long do I have to write the Master's thesis?"),
    ("augsburg", "What is the admission cutoff rank for Universität Augsburg?"),
    ("siu", "siu"),
    ("tokyo_wx", "What is the weather in Tokyo tomorrow?"),
    ("kassel_thesis_de", "Wie lange ist die Bearbeitungszeit der Masterarbeit an der Universität Kassel?"),
    ("kassel_retake_en", "How many times can I repeat a failed exam at University of Kassel?"),
    ("kassel_mod_en", "What are the credits and exam format for Deep Learning AC-03 at Kassel?"),
    ("kassel_mentoring_en", "Is mentoring mandatory at Uni Kassel AI and Data Science?"),
]


def bm25_scores_by_chunk(corpus, query, university=None):
    scoped_corpus = [
        item for item in corpus
        if university is None or item.get("university") == university
    ]
    tokenized_corpus = [tokenize(str(item.get("text", ""))) for item in scoped_corpus]
    query_tokens = tokenize(query)
    if not query_tokens or not tokenized_corpus or not any(tokenized_corpus):
        return {}
    scores = BM25Okapi(tokenized_corpus).get_scores(query_tokens)
    scores_by_chunk = {}
    for item, score in zip(scoped_corpus, scores):
        chunk_id = str(item.get("chunk_id", ""))
        scores_by_chunk[chunk_id] = max(
            scores_by_chunk.get(chunk_id, 0.0),
            max(0.0, float(score)),
        )
    return scores_by_chunk


def highest_bm25_score(corpus, query, university=None):
    scores = bm25_scores_by_chunk(corpus, query, university)
    return max(scores.values(), default=0.0)


def main() -> int:
    print("label | top1_cos | top2_cos | margin | bm25 | p1/p2 | sparse | doc_id")
    try:
        engine = RetrievalEngine()
    except Exception as exc:
        print(f"Qdrant retrieval unavailable: {exc}")
        return 1

    try:
        kassel_thesis_breakdown = []
        for index, (label, query) in enumerate(QUERIES):
            try:
                university_scope = engine.university_scope(query)
                candidates = engine.search(query=query)
            except Exception as exc:
                print(f"{label} | ERROR | - | - | - | - | {exc}")
            else:
                top1 = candidates[0] if candidates else None
                top2 = candidates[1] if len(candidates) > 1 else None
                top1_cos = top1.cosine_score if top1 and top1.cosine_score is not None else 0.0
                top2_cos = top2.cosine_score if top2 and top2.cosine_score is not None else 0.0
                margin = top1_cos - top2_cos
                bm25_by_chunk = bm25_scores_by_chunk(engine.corpus, query, university_scope)
                top1_chunk_id = str(top1.payload.get("chunk_id", "")) if top1 else ""
                top1_bm25 = bm25_by_chunk.get(top1_chunk_id, 0.0)
                top1_page = top1.payload.get("page_no") if top1 else "-"
                top2_page = top2.payload.get("page_no") if top2 else "-"
                page_pair = f"{top1_page}/{top2_page}"
                sparse_match = "yes" if top1 and top1.sparse_rank is not None else "no"
                doc_id = str(top1.payload.get("doc_id", "-"))[:24] if top1 else "-"
                print(
                    f"{label} | {top1_cos:.4f} | {top2_cos:.4f} | "
                    f"{margin:.4f} | {top1_bm25:.2f} | {page_pair} | "
                    f"{sparse_match} | {doc_id}"
                )
                if label == "kassel_thesis_de":
                    kassel_thesis_breakdown = [
                        (
                            rank,
                            candidate,
                            bm25_by_chunk.get(str(candidate.payload.get("chunk_id", "")), 0.0),
                        )
                        for rank, candidate in enumerate(candidates[:3], start=1)
                    ]
            if index < len(QUERIES) - 1:
                time.sleep(1.0)
        if kassel_thesis_breakdown:
            print(
                "\nKassel thesis top 3 | rank | chunk_id | page | section | "
                "cosine | bm25 | first_80_chars"
            )
            for rank, candidate, bm25_score in kassel_thesis_breakdown:
                text = " ".join(str(candidate.payload.get("text", "")).split())[:80]
                print(
                    f"{rank} | {candidate.payload.get('chunk_id')} | "
                    f"{candidate.payload.get('page_no')} | "
                    f"{candidate.payload.get('section_title', '')} | "
                    f"{candidate.cosine_score or 0.0:.4f} | {bm25_score:.2f} | {text}"
                )
    finally:
        engine.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
