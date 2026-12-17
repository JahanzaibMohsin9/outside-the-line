"""Run real comparisons explicitly. Resume completed trials without sending them twice."""

import argparse
import json

from evaluation import digest
from server import ROOT, Job, run, stored


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--trials", type=int, default=1, choices=range(1, 6))
    parser.add_argument(
        "--modes",
        nargs="+",
        default=["full", "decision", "retrieval"],
        choices=["full", "decision", "retrieval"],
    )
    parser.add_argument("--name", default="pilot")
    opts = parser.parse_args()
    if not opts.name.isalnum():
        parser.error("Use only letters and digits in the run name.")
    folder = ROOT / "data" / "runs" / opts.name
    folder.mkdir(exist_ok=True, parents=True)
    fingerprint = digest(
        [
            stored(),
            [
                (f, (ROOT / f).read_text(encoding="utf8"))
                for f in ("server.py", "cases.csv", "evaluation.py")
            ],
        ]
    )
    for trial in range(1, opts.trials + 1):
        for mode in opts.modes:
            path = folder / f"{mode}-{trial}.json"
            if path.exists():
                if (
                    json.loads(path.read_text(encoding="utf8")).get("experiment_sha256")
                    != fingerprint
                ):
                    raise SystemExit("Different inputs. Choose another --name.")
                continue
            print("Running", trial, mode, flush=True)
            try:
                result = run(Job(mode=mode, pdfs=True, benchmark=True))
            except Exception as exc:
                print(type(exc).__name__, getattr(exc, "detail", "Failed"), flush=True)
                continue
            result.update(experiment_sha256=fingerprint, trial=trial)
            path.write_text(
                json.dumps(result, ensure_ascii=False, indent=2), encoding="utf8"
            )
            print(
                mode, result["tokens"], result["seconds"], result["metrics"], flush=True
            )


if __name__ == "__main__":
    main()
