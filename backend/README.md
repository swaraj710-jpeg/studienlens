# StudienLens Python backend

Local v1 API for the public PDFs listed in `data/manifest.json`. Put only those
official PDFs in `data/raw/`; this backend has no upload endpoint.

## Windows PowerShell setup

From the repository root:

```powershell
cd backend
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Paste your rotated Gemini key into `GEMINI_API_KEY=` in `backend/.env`. Never
put API keys in frontend `VITE_*` variables. Copy the two manifest PDFs into
`data/raw/` using their listed filenames.

Check Gemini connectivity without displaying the key:

```powershell
python smoke_test.py
```

Build the local Qdrant collection and BM25 corpus:

```powershell
python -m app.ingest
```

Re-embed just one document (for example, after changing its chunking):

```powershell
python -m app.ingest --doc uni-kassel-po-aids-2026
```

Start the API from the `backend/` directory:

```powershell
python -m uvicorn app.main:app --reload
```

Endpoints: `GET /api/health`, `GET /api/documents`, and `POST /api/ask`.
The local Qdrant data and BM25 corpus are stored under `backend/qdrant_storage/`.
