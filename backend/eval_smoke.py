import json
import time
import urllib.error
import urllib.request


BASE_URL = "http://127.0.0.1:8000"
TIMEOUT_SECONDS = 90
ASK_PAUSE_SECONDS = 2
CASES = [
    (
        "dortmund_5.0",
        {
            "question": "How does the 5.0 failing grade work in TU Dortmund's PO?",
            "language": "EN",
        },
    ),
    (
        "kassel_mod",
        {
            "question": "What are the credits and exam format for Deep Learning AC-03 at Kassel?",
            "language": "Auto",
        },
    ),
    (
        "kassel_mentoring",
        {
            "question": "Is mentoring mandatory at Uni Kassel AI and Data Science?",
            "language": "Auto",
        },
    ),
    (
        "kassel_thesis_de",
        {
            "question": (
                "Wie lange ist die Bearbeitungszeit der Masterarbeit "
                "an der Universität Kassel?"
            ),
            "language": "Auto",
        },
    ),
    (
        "augsburg_oos",
        {
            "question": "What is the admission cutoff rank for Universität Augsburg?",
            "language": "Auto",
        },
    ),
    ("garbage_oos", {"question": "siu", "language": "Auto"}),
]
KASSEL_CASES = {"kassel_mod", "kassel_mentoring", "kassel_thesis_de"}
OUT_OF_SCOPE_CASES = {"augsburg_oos", "garbage_oos"}


def decode_body(body):
    try:
        return json.loads(body)
    except json.JSONDecodeError:
        return {"_body": body}


def request_json(request):
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            return response.status, decode_body(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        return error.code, decode_body(error.read().decode("utf-8"))
    except urllib.error.URLError as error:
        return None, {"detail": str(error.reason)}


def get_json(path):
    request = urllib.request.Request(f"{BASE_URL}{path}", method="GET")
    return request_json(request)


def format_value(value):
    return "-" if value is None else str(value).replace("|", "/").replace("\n", " ")


def print_health():
    print("HEALTH")
    print("status | indexed_docs | chunk_count | abstention_threshold | llm_model")
    status, health = get_json("/api/health")
    if status is None or not isinstance(health, dict):
        print(f"ERROR | {format_value(health.get('detail') if isinstance(health, dict) else health)}")
        return
    print(
        f"{status} | {health.get('indexed_docs', '-')} | "
        f"{health.get('chunk_count', '-')} | "
        f"{health.get('abstention_threshold', '-')} | "
        f"{format_value(health.get('llm_model'))}"
    )


def print_documents():
    print("\nDOCUMENTS")
    print("doc_id | university | language | page_count")
    status, documents = get_json("/api/documents")
    if status is None or not isinstance(documents, list):
        detail = documents.get("detail") if isinstance(documents, dict) else documents
        print(f"ERROR ({format_value(status)}) | {format_value(detail)}")
        return

    for document in documents:
        print(
            f"{format_value(document.get('doc_id'))} | "
            f"{format_value(document.get('university'))} | "
            f"{format_value(document.get('language'))} | "
            f"{format_value(document.get('page_count'))}"
        )

    universities = {document.get("university") for document in documents}
    expected = {"TU Dortmund", "University of Kassel"}
    outcome = "PASS" if len(documents) == 2 and universities == expected else "FAIL"
    print(
        f"document_count={len(documents)} | {outcome} "
        "(expected TU Dortmund + University of Kassel)"
    )


def post_ask(payload):
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        f"{BASE_URL}/api/ask",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    return request_json(request)


def citation_summary(response):
    citations = response.get("citations", [])
    pages = sorted({str(item.get("page_no")) for item in citations if item.get("page_no") is not None})
    sections = list(dict.fromkeys(
        str(item.get("section_title", ""))
        for item in citations
        if item.get("section_title")
    ))
    return ",".join(pages) or "-", "; ".join(sections) or "-", citations


def llm_was_called(status, response):
    if not isinstance(response, dict):
        return False
    if response.get("answerable") is True:
        return True

    detail = str(response.get("detail", "")).casefold()
    if "llm service temporarily busy" in detail or "answer generation failed" in detail:
        return True

    try:
        score = float(response.get("max_rerank_score", 0))
        threshold = float(response.get("threshold", float("inf")))
    except (TypeError, ValueError):
        return False

    # The API invokes generation when retrieval returns candidates at threshold.
    return status == 200 and bool(response.get("trace")) and score >= threshold


def check_case(label, status, response, citations, flags):
    if not isinstance(response, dict):
        return

    if label in OUT_OF_SCOPE_CASES:
        if response.get("answerable") is True:
            flags.append(f"{label}: out-of-scope query returned answerable=True")
        if llm_was_called(status, response):
            flags.append(f"{label}: API response indicates the LLM was called")

    if status is None or status >= 400:
        detail = response.get("detail", response.get("_body", ""))
        flags.append(f"{label}: API request failed ({status}): {format_value(detail)}")
        return

    expected_doc_id = None
    if label in KASSEL_CASES:
        expected_doc_id = "uni-kassel-po-aids-2026"
    elif label == "dortmund_5.0":
        expected_doc_id = "tu-dortmund-po-ds-2020-en"
    if expected_doc_id:
        leaked = [
            str(citation.get("doc_id", ""))
            for citation in citations
            if citation.get("doc_id") != expected_doc_id
        ]
        if leaked:
            flags.append(f"{label}: citations from the wrong university/doc: {', '.join(leaked)}")

    if label == "dortmund_5.0":
        if not any("§ 16" in str(citation.get("section_title", "")) for citation in citations):
            flags.append("dortmund_5.0: did not cite § 16")
        note = str(response.get("limitations_note") or "")
        if "English translation" not in note or "German version is legally binding" not in note:
            flags.append("dortmund_5.0: limitations_note is missing the non-binding translation note")

    if label in KASSEL_CASES:
        note = str(response.get("limitations_note") or "")
        if "AB Bachelor/Master" not in note:
            flags.append(f"{label}: limitations_note is missing the AB Bachelor/Master companion note")

    if label == "kassel_thesis_de":
        answer = str(response.get("answer") or "")
        if response.get("answerable") is False:
            flags.append("kassel_thesis_de: abstained; the answer did not establish the thesis duration or § 10")
        elif response.get("answerable") is True:
            if "24 Wochen" not in answer:
                flags.append("kassel_thesis_de: answer did not mention 24 Wochen")
            if "§ 10" not in answer:
                flags.append("kassel_thesis_de: answer did not mention § 10")


def print_asks():
    print("\nASK RESULTS")
    print(
        "label | status | answerable | max_score | threshold | latency_ms | "
        "cited_pages | cited_sections | first_100_answer"
    )
    flags = []
    for index, (label, payload) in enumerate(CASES):
        status, response = post_ask(payload)
        if isinstance(response, dict):
            answerable = response.get("answerable", "-")
            max_score = response.get("max_rerank_score", "-")
            threshold = response.get("threshold", "-")
            latency = response.get("latency_ms", "-")
            answer = " ".join(str(response.get("answer") or "").split())[:100]
            pages, sections, citations = citation_summary(response)
            check_case(label, status, response, citations, flags)
        else:
            answerable = max_score = threshold = latency = pages = sections = answer = "-"
            citations = []
            flags.append(f"{label}: no JSON API response")
        print(
            f"{label} | {format_value(status if status is not None else 'ERR')} | "
            f"{format_value(answerable)} | "
            f"{format_value(max_score)} | {format_value(threshold)} | "
            f"{format_value(latency)} | {format_value(pages)} | "
            f"{format_value(sections)} | {format_value(answer)}"
        )
        if index < len(CASES) - 1:
            time.sleep(ASK_PAUSE_SECONDS)

    print("\nFLAGS")
    if flags:
        for flag in flags:
            print(f"- {flag}")
    else:
        print("None")


def main():
    print_health()
    print_documents()
    print_asks()


if __name__ == "__main__":
    main()
