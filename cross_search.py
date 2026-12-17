"""Local BGE + BM25 page ranking. No benchmark labels or external inference."""

from pathlib import Path
import hashlib
import httpx
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer
from evaluation import digest
import server

DIR = Path(__file__).parent / "data/bge"
REV = "ea104dacec62c0de699686887e3f920caeb4f3e3"
FILES = {
    "tokenizer.json": "d241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66",
    "onnx/model_quantized.onnx": "6c9c6101a956d62dfb5e7190c538226c0c5bb9cb27b651234b6df063ee7dbfe4",
}


def assets():
    DIR.mkdir(parents=True, exist_ok=True)
    for name, sha in FILES.items():
        target = DIR / Path(name).name
        if not target.exists():
            response = httpx.get(
                f"https://huggingface.co/Xenova/bge-small-en-v1.5/resolve/{REV}/{name}",
                follow_redirects=True,
                timeout=180,
            )
            response.raise_for_status()
            target.write_bytes(response.content)
        if hashlib.sha256(target.read_bytes()).hexdigest() != sha:
            raise ValueError("BGE asset hash mismatch")


def vectors(texts):
    assets()
    tok = Tokenizer.from_file(str(DIR / "tokenizer.json"))
    tok.enable_truncation(max_length=384, stride=64)
    tok.enable_padding()
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 4
    model = ort.InferenceSession(
        str(DIR / "model_quantized.onnx"), opts, providers=["CPUExecutionProvider"]
    )
    groups = []
    for i in range(0, len(texts), 8):
        enc = tok.encode_batch(texts[i : i + 8])
        rows = [r for e in enc for r in [e, *e.overflowing]]
        inputs = {
            k: np.array([getattr(r, field) for r in rows], dtype=np.int64)
            for k, field in [
                ("input_ids", "ids"),
                ("attention_mask", "attention_mask"),
                ("token_type_ids", "type_ids"),
            ]
        }
        v = model.run(None, inputs)[0][:, 0, :]
        v /= np.linalg.norm(v, axis=1, keepdims=True)
        groups.extend(
            np.split(v, np.cumsum([len(e.overflowing) + 1 for e in enc])[:-1])
        )
    return groups


def index(pages):
    path = DIR / (digest([REV, list(pages.items())]) + ".npz")
    if not path.exists():
        np.savez(path, *vectors(list(pages.values())))
    with np.load(path) as z:
        return [z[k] for k in z.files]


def rank(pages, questions, limit):
    vecs = index(pages)
    queries = vectors(
        [
            "Represent this sentence for searching relevant passages: " + q
            for q in questions.values()
        ]
    )
    result = {}
    for key, qv in zip(questions, queries):
        bm = list(server.retrieve(pages, {key: questions[key]}, limit=len(pages)))
        semantic = {k: float(np.max(v @ qv.T)) for k, v in zip(pages, vecs)}
        dense = sorted(pages, key=semantic.get, reverse=True)
        scores = {k: 1 / (61 + bm.index(k)) + 1 / (61 + dense.index(k)) for k in pages}
        result[key] = dict(
            bm25=bm[:limit],
            dense=dense[:limit],
            hybrid=sorted(pages, key=scores.get, reverse=True)[:limit],
        )
    return result


if __name__ == "__main__":
    print(len(index(server.evidence(server.Job(mode="full", pdfs=True), {})[0])))
