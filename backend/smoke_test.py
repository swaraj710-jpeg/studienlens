from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types

BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(BACKEND_DIR / ".env")


def main() -> int:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("GEMINI_API_KEY is blank. Add your rotated key to backend/.env and retry.")
        return 2

    client = genai.Client(api_key=api_key)
    try:
        embedding = client.models.embed_content(
            model=os.getenv("EMBEDDING_MODEL", "gemini-embedding-001"),
            contents=["StudienLens backend connectivity check."],
            config=types.EmbedContentConfig(
                output_dimensionality=768,
                task_type="RETRIEVAL_QUERY",
            ),
        )
        vector = embedding.embeddings[0].values
        print(f"Embedding vector length: {len(vector)}")

        result = client.models.generate_content(
            model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
            contents="Reply with a short greeting confirming the API is available.",
            config=types.GenerateContentConfig(
                thinking_config=types.ThinkingConfig(
                    thinking_level=types.ThinkingLevel.MINIMAL
                )
            ),
        )
        print(f"Model reply: {result.text or '(empty response)'}")
        return 0
    except Exception as exc:
        status = getattr(exc, "code", None) or getattr(exc, "status", None)
        if str(status).upper() in {"401", "UNAUTHENTICATED"}:
            print("Authentication failed (401). Check that the key in backend/.env is valid and active.")
        elif str(status) in {"429", "RESOURCE_EXHAUSTED"}:
            print("The API is rate-limited. Wait 60 seconds, then retry.")
        else:
            print(f"Gemini smoke test failed: {str(exc).replace(api_key, '[redacted]')}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
