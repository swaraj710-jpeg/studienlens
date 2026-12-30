from __future__ import annotations

import gzip
import io
import json
import os
from typing import Any

os.environ["STUDIENLENS_SKIP_DOTENV"] = "1"

from qdrant_client import QdrantClient

from app.config import COLLECTION_NAME, DATA_DIR, settings


def _vector_config(config: Any) -> Any:
    if isinstance(config, dict):
        if len(config) != 1:
            raise ValueError("Seed export requires exactly one dense vector.")
        return next(iter(config.values()))
    return config


def export_seed() -> int:
    storage_path = settings.resolved_qdrant_path
    if not storage_path.is_dir():
        raise FileNotFoundError(f"Local Qdrant storage not found: {storage_path}")

    client = QdrantClient(path=str(storage_path))
    temporary_path = DATA_DIR / "seed_index.json.gz.tmp"
    output_path = DATA_DIR / "seed_index.json.gz"
    try:
        if not client.collection_exists(COLLECTION_NAME):
            raise ValueError(f"Qdrant collection not found: {COLLECTION_NAME}")

        info = client.get_collection(COLLECTION_NAME)
        vector_config = _vector_config(info.config.params.vectors)
        metadata = {
            "collection_name": COLLECTION_NAME,
            "vector_size": vector_config.size,
            "distance": vector_config.distance.value,
        }

        DATA_DIR.mkdir(parents=True, exist_ok=True)
        total = 0
        with temporary_path.open("wb") as raw_file:
            with gzip.GzipFile(fileobj=raw_file, mode="wb", mtime=0) as compressed:
                text_file = io.TextIOWrapper(compressed, encoding="utf-8")
                text_file.write(
                    '{"metadata":'
                    + json.dumps(metadata, separators=(",", ":"), ensure_ascii=False)
                    + ',"points":['
                )
                offset = None
                first = True
                while True:
                    points, offset = client.scroll(
                        collection_name=COLLECTION_NAME,
                        limit=128,
                        offset=offset,
                        with_payload=True,
                        with_vectors=True,
                    )
                    for point in points:
                        vector = point.vector
                        if isinstance(vector, dict):
                            if len(vector) != 1:
                                raise ValueError(
                                    f"Point {point.id} has multiple named vectors."
                                )
                            vector = next(iter(vector.values()))
                        if not isinstance(vector, list) or len(vector) != metadata["vector_size"]:
                            raise ValueError(f"Point {point.id} has an invalid dense vector.")
                        if not isinstance(point.payload, dict):
                            raise ValueError(f"Point {point.id} has no full payload.")

                        record = {
                            "id": point.id,
                            "vector": [round(float(value), 6) for value in vector],
                            "payload": point.payload,
                        }
                        if not first:
                            text_file.write(",")
                        json.dump(record, text_file, ensure_ascii=False, separators=(",", ":"))
                        first = False
                        total += 1
                    if offset is None:
                        break
                text_file.write("]}")
                text_file.flush()
                text_file.detach()

        os.replace(temporary_path, output_path)
        return total
    finally:
        client.close()
        if temporary_path.exists():
            temporary_path.unlink()


if __name__ == "__main__":
    print(f"Exported {export_seed()} points to {DATA_DIR / 'seed_index.json.gz'}")
