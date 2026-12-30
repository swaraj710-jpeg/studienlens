# StudienLens

StudienLens is a bilingual retrieval-augmented assistant for university
examination regulations. It grounds answers in retrieved passages, verifies
quoted evidence against source text, and links citations to a page preview.

## v1 scope

The indexed corpus contains two official examination-regulation PDFs:

| University | Document | Source language | Pages |
| --- | --- | --- | ---: |
| TU Dortmund | M.Sc. Data Science examination regulations, English translation (Sept 2020) | EN | 20 |
| University of Kassel | M.Sc. AI & Data Science examination regulations (2026-04-15) | DE | 145 |

The UI supports English and German answer output while retrieving across source
languages. `Auto` asks the model to answer in the question's language. University
mentions scope retrieval automatically; requests for a detected but unindexed
university are rejected before retrieval or generation.

## Features and RAG design

- **Hybrid retrieval:** local Qdrant dense-vector search and BM25 sparse search
  contribute ranks to reciprocal-rank fusion (RRF).
- **Verified citations:** the API accepts only exact quotes found in retrieved
  chunk text (with whitespace and line-break normalization). The UI shows
  citation pills, verification status, and a highlighted quote in the source
  preview.
- **Cross-lingual source retrieval:** `EN` and `DE` select the answer language;
  they do not filter out source PDFs in the other language. `Auto` follows the
  question language.
- **Abstention:** `ABSTENTION_THRESHOLD` defaults to `0.68`. The gate uses the
  raw dense cosine score, not the hybrid ordering score, so BM25/RRF ranks cannot
  inflate the generation threshold. Hybrid ordering still combines cosine and
  normalized RRF scores.
- **Sparse-search guardrails:** BM25 contributes only positive-score matches.
  University and common-language terms (including `Kassel`, `Dortmund`, and
  `University`) are stopwords so they do not dominate lexical matching.
- **Kassel-aware chunking:** core regulations are split by section headings;
  PDF pages 13–14 are qualification-goal chunks; each non-empty module-sheet
  page from 15 onward is one chunk. The intervening PDF p. 12 `PO-2027` appendix
  cover is skipped.
- **Rate-limit-aware ingest:** embedding batches are paced and retry
  429/503 responses. `python -m app.ingest --doc <doc_id>` re-embeds one
  manifest document without rebuilding other documents.
- **Transient generation handling:** the primary LLM retries transient failures
  and falls back to the configured model when the primary is unavailable.

## Architecture

- **Frontend:** React, TypeScript, and Vite.
- **API:** FastAPI.
- **Retrieval/indexing:** local Qdrant plus a BM25 corpus. By default, both live
  under `backend/qdrant_storage/`.
- **Embedding model:** `gemini-embedding-001`, 768 dimensions by default.
- **Generation models:** primary `gemini-3.5-flash-lite`; fallback
  `gemini-3.1-flash-lite`.

Model names and defaults are in `backend/app/config.py` and
`backend/.env.example`; environment variables can override them.

## Recorded validation snapshot

The verified v1 calibration run used `ABSTENTION_THRESHOLD = 0.68` after indexing
149 Uni Kassel chunks plus TU Dortmund's existing corpus. Sample size: 2 PDFs /
11 probes.

| label | top1_cos | top2_cos | margin | bm25 | p1/p2 | sparse | doc_id |
| --- | ---: | ---: | ---: | ---: | :---: | :---: | --- |
| duration | 0.7253 | 0.7188 | 0.0064 | 6.54 | 3/5 | yes | tu-dortmund-po-ds-2020-e |
| grade_5.0 | 0.7464 | 0.7075 | 0.0389 | 5.82 | 11/12 | yes | tu-dortmund-po-ds-2020-e |
| retakes | 0.7476 | 0.7506 | -0.0031 | 11.86 | 9/7 | yes | tu-dortmund-po-ds-2020-e |
| thesis_time | 0.7628 | 0.7635 | -0.0006 | 10.90 | 15/15 | yes | tu-dortmund-po-ds-2020-e |
| augsburg | 0.6473 | 0.6019 | 0.0454 | 3.21 | 4/5 | yes | tu-dortmund-po-ds-2020-e |
| siu | 0.5922 | 0.5859 | 0.0063 | 0.00 | 137/5 | no | uni-kassel-po-aids-2026 |
| tokyo_wx | 0.4899 | 0.4850 | 0.0049 | 0.00 | 9/13 | no | tu-dortmund-po-ds-2020-e |
| kassel_thesis_de | 0.7181 | 0.6391 | 0.0790 | 12.86 | 10/2 | yes | uni-kassel-po-aids-2026 |
| kassel_retake_en | 0.6829 | 0.6357 | 0.0472 | 0.00 | 3/11 | no | uni-kassel-po-aids-2026 |
| kassel_mod_en | 0.7784 | 0.7113 | 0.0671 | 15.51 | 17/64 | yes | uni-kassel-po-aids-2026 |
| kassel_mentoring_en | 0.7755 | 0.6966 | 0.0789 | 13.49 | 9/71 | yes | uni-kassel-po-aids-2026 |

The recorded six-case live smoke run returned HTTP 200 for all six cases:
four in-scope prompts were answerable and both out-of-scope prompts abstained.
Health reported 2 indexed documents and 238 chunks. In the follow-up cross-
language Kassel retake check, both `EN` and `Auto` returned answerable responses
with score `0.682851`, six trace candidates, and a § 7 citation. The recorded
thesis smoke answer included “24 Wochen” and cited § 10, though it did not
literally mention “§ 10” in the answer prose.

Run `python calibrate_scores.py` from `backend/` when the API is not holding the
local Qdrant store. Run `python eval_smoke.py` from `backend/` while the API is
running.

## Known limitations

- TU Dortmund's indexed English document is a non-binding translation; the
  German version is legally binding.
- The Kassel FPO supplements the university-wide `AB Bachelor/Master`.
- The Kassel source includes a `xx.xx.2026` date placeholder and a `PO-2027`
  appendix cover, plus known § 11 and § 9(4) drafting/numbering typos.
- PDF text extraction can flatten the grading tables, losing their original
  row/column relationships.
- v1 covers only these two PDFs; it does not replace checking the controlling
  official regulations.

## Setup (Windows PowerShell)

### 1. Prepare the backend

From the repository root:

```powershell
Set-Location backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Add your Gemini API key to the local `backend/.env`. Do not commit that file.

### 2. Download the source PDFs

While still in `backend/`, create `data/raw/` and save both PDFs with their
manifest filenames:

```powershell
New-Item -ItemType Directory -Force data\raw
Invoke-WebRequest -Uri 'https://statistik.tu-dortmund.de/storages/statistik/r/Downloads/Studium/Ordnungen/Pruefungs-_und_Studienordnungen/PO_MSc_DaSc_2019_en.pdf' -OutFile 'data\raw\tu_dortmund_po_2020_en.pdf'
```

For Kassel, download the M.Sc. AI & Data Science regulations PDF from the
[official examination-regulations page](https://www.uni-kassel.de/uni/en/studium/artificial-intelligence-and-data-science-master/pruefungsordnung-und-modulhandbuch.html)
and save it as `data\raw\uni_kassel_po_2026.pdf`.

### 3. Index and start the API

Run from `backend/`:

```powershell
python -m app.ingest
python -m uvicorn app.main:app --reload
```

To re-index only one document:

```powershell
python -m app.ingest --doc uni-kassel-po-aids-2026
```

The API listens on `http://127.0.0.1:8000`.

### 4. Start the frontend

In a second terminal at the repository root, install the npm dependencies and
run the Vite dev server:

```powershell
npm install
npm run dev
```

For live API mode, set `VITE_API_BASE_URL` to `http://127.0.0.1:8000` in a local
root `.env.local` file. Without an API base URL, the app uses its demo data.

### 5. Calibrate and smoke-test

Run calibration from `backend/` when the API is stopped so the script can open
the local Qdrant store. Run the smoke test with the API available:

```powershell
python calibrate_scores.py
```

```powershell
python eval_smoke.py
```

Frontend checks from the repository root:

```powershell
npm run lint
npm run build
```

## v2 roadmap

- Replace the current text source preview with a PDF.js viewer.
- Add the Uni Kassel `AB Bachelor/Master` as a separately indexed source.
- Expand the corpus to additional universities.
- Evaluate a cross-encoder reranker.
