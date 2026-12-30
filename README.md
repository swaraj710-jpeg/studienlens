# StudienLens

StudienLens is a bilingual retrieval-augmented assistant for university
examination regulations. It grounds answers in retrieved passages, verifies
quoted evidence against source text, and links citations to a page preview.

## Live Links

- **Live App (Frontend — Netlify):** https://studienlens.netlify.app
- **Live API (Backend — Render Free Web Service):** https://studienlens.onrender.com
- **Health Endpoint:** https://studienlens.onrender.com/api/health
- **Repository:** https://github.com/swaraj710-jpeg/studienlens

The Render Free instance spins down after 15 minutes without activity. The first
request after idle typically takes about 50–60 seconds while the service wakes.

## Verified Indexed Corpus & Stack

Indexed documents (verified via `/api/health`): **2 PDFs / 238 total chunks**.

| University | Document | Source language | Pages |
| --- | --- | --- | ---: |
| TU Dortmund | M.Sc. Data Science (`tu-dortmund-po-ds-2020-e`), non-binding English translation | EN | 20 |
| University of Kassel | M.Sc. AI & Data Science (`uni-kassel-po-aids-2026`), German FPO 2026 | DE | 145 |

**Models (from `/api/health`):** `gemini-embedding-001` for embeddings and
`gemini-3.5-flash-lite` for generation. The abstention gate is
`ABSTENTION_THRESHOLD = 0.68`.

**Zero-cost deployment:** Netlify hosts the static frontend; the Render Free
FastAPI backend starts `QdrantClient(":memory:")` and loads in-memory BM25 at
startup from the committed `backend/data/seed_index.json.gz` bundle (~699 KiB /
715,656 bytes). This requires no Qdrant Cloud, persistent disk, or credit card.

Set `INDEX_MODE=memory` on Render. Set `ALLOWED_ORIGINS` to include
`https://studienlens.netlify.app` for CORS. Hash-prefixed Netlify deploy
permalinks are blocked unless their origin is explicitly added to
`ALLOWED_ORIGINS`. The frontend API variable is `VITE_API_BASE_URL`; it defaults
to `http://127.0.0.1:8000` locally and falls back to Demo Mode in production
when unset. Never put `GEMINI_API_KEY` in a `VITE_*` variable.

## Features and RAG design

- **Hybrid retrieval:** Qdrant dense-vector search and BM25 sparse search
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

## Runtime Modes

- **Hosted:** Render uses `INDEX_MODE=memory`, initializes Qdrant in memory,
  and builds BM25 from the seed point payloads at startup.
- **Local development:** `INDEX_MODE=auto` uses populated local
  `backend/qdrant_storage/` and its existing BM25 corpus; set `INDEX_MODE=local`
  to force disk mode.
- **Frontend:** React, TypeScript, and Vite, served as a static Netlify build.

## Calibration Results

Sample size: 2 PDFs / 11 probe queries. `ABSTENTION_THRESHOLD = 0.68`.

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

All 8 in-scope probes cleared `0.68` (`0.6829–0.7784`); `kassel_retake_en`
cleared by `+0.0029`. All 3 out-of-scope probes fell below `0.68`
(`0.4899–0.6473`).

## Live Verification (v1)

Three checks were run against https://studienlens.netlify.app:

1. **Same-language TU Dortmund query (EN → EN PDF):** retrieved `§ 6` (PDF
   p. 5, verified quote, 6 candidates, 2215 ms), returning the four-semester
   duration and about 30 ECTS per semester.
2. **Out-of-scope Universität Augsburg query:** the unindexed-university guard
   short-circuited before retrieval (`Best match 0.00` vs `Threshold 0.68`,
   0 candidates, 0 ms); LLM generation was skipped.
3. **Cross-lingual compound TU Dortmund query (DE → EN PDF):** connected
   end-to-end (6 candidates, 3587 ms) and produced a verified highlight on
   `Appendix A`, PDF p. 20; see the limitation below.

Run `python calibrate_scores.py` from `backend/` when the API is not holding the
local Qdrant store. Run `python eval_smoke.py` from `backend/` while the API is
running.

## Known Limitations

- **Cross-lingual compound queries:** A two-part question in German against
  the English TU Dortmund PDF surfaced `Appendix A` (p. 20) instead of `§ 6`
  (p. 5), missed the overall duration, and reported an unclarified credit sum
  (75 compulsory + 45 elective + 30 thesis). The English query returned `§ 6`
  accurately, but omitted the 120 ECTS total and a separate quote chip for the
  30-credit-per-semester clause above `§ 6`.
- **Language toggle scope:** `DE` localizes UI chrome and sets the language for
  new live answers; verbatim PDF quotes remain in their original language.
  Existing message bubbles, the 2020 version disclaimer, and offline Demo Mode
  mock answers remain in English.
- **Source authority and cold starts:** TU Dortmund's English translation is
  non-binding. Uni Kassel's FPO supplements its general `AB Bachelor/Master`
  regulations. Render Free sleeps after 15 minutes idle; first-request wake-up
  typically takes 50–60 seconds.
- **Small evaluation set:** calibration covers 11 probes across 2 PDFs.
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
