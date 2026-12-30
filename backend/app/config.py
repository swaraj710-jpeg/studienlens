from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BACKEND_DIR / "data"
if os.getenv("STUDIENLENS_SKIP_DOTENV") != "1":
    load_dotenv(BACKEND_DIR / ".env")

COLLECTION_NAME = os.getenv("COLLECTION_NAME", "studienlens_chunks")
VECTOR_DISTANCE = os.getenv("VECTOR_DISTANCE", "Cosine")


def _integer(name: str, default: int) -> int:
    return int(os.getenv(name, str(default)))


def _floating(name: str, default: float) -> float:
    return float(os.getenv(name, str(default)))


@dataclass(frozen=True)
class Settings:
    index_mode: str = os.getenv("INDEX_MODE", "auto").strip().lower()
    collection_name: str = COLLECTION_NAME
    vector_distance: str = VECTOR_DISTANCE
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    gemini_fallback_model: str = os.getenv(
        "GEMINI_FALLBACK_MODEL",
        "gemini-3.1-flash-lite",
    )
    embedding_model: str = os.getenv("EMBEDDING_MODEL", "gemini-embedding-001")
    embedding_dim: int = _integer("EMBEDDING_DIM", 768)
    qdrant_path: str = os.getenv("QDRANT_PATH", "./qdrant_storage")
    allowed_origins: tuple[str, ...] = tuple(
        origin.strip()
        for origin in os.getenv(
            "ALLOWED_ORIGINS",
            os.getenv(
                "CORS_ORIGINS",
                "http://localhost:5173,http://127.0.0.1:5173",
            ),
        ).split(",")
        if origin.strip()
    )
    abstention_threshold: float = _floating("ABSTENTION_THRESHOLD", 0.68)
    rrf_k: int = _integer("RRF_K", 60)
    top_k_per_branch: int = _integer("TOP_K_PER_BRANCH", 20)
    top_k_final: int = _integer("TOP_K_FINAL", 6)

    @property
    def resolved_qdrant_path(self) -> Path:
        path = Path(self.qdrant_path)
        return path if path.is_absolute() else BACKEND_DIR / path


settings = Settings()
MANIFEST_PATH = BACKEND_DIR / "data" / "manifest.json"
RAW_PDF_DIR = BACKEND_DIR / "data" / "raw"
