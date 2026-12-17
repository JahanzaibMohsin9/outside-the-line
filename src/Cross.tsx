import { useState, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileDown,
  CheckCircle2,
  CircleAlert,
} from "lucide-react";
import { dataFile, asset } from "./assets";
import { PageLink } from "./Blind";
import "./cross.css";

const labels = {
  full: "Full record",
  bm25: "BM25",
  hybrid: "Hybrid",
  decision: "Decision only",
};
type Mode = keyof typeof labels;
const modes = Object.keys(labels) as Mode[];
type Verdict = {
  verdict: string;
  expected: string;
  correct: boolean;
  quote: string;
  citation: string;
  page?: string;
  span?: string;
  status: string;
};
type Answer = {
  reason: string;
  fact: Verdict;
  action: Verdict;
  pair: boolean;
  rawSupported: boolean;
  supported: boolean;
  review: { note: string };
};
type Run = { items: Record<string, Answer>; tokens: number; seconds: number };
type Summary = {
  pairs: number;
  raw: number;
  supported: number;
  labels: number;
  exact: number;
  resolved: number;
  reviews: number;
  false_flags: number;
};
type Data = {
  summary: Record<Mode, Summary>;
  runs: Record<string, Run>;
  manifest: {
    arms: Record<string, { pages: string[]; maps: string[] }>;
    cases: string[][];
  };
  frozen: string;
};
function Citation({ part, local }: { part: Verdict; local: string[] }) {
  const repaired = !!part.page && part.status !== "exact";
  return (
    <div className="crossQuote">
      <div>
        {part.page ? (
          <PageLink page={part.page} local={local} />
        ) : (
          <b>Unverified</b>
        )}{" "}
        ·{" "}
        {part.status === "normalized"
          ? "PDF formatting repaired"
          : part.status === "relocated"
            ? "Page corrected"
            : part.status}
      </div>
      {part.page && <blockquote>{part.span}</blockquote>}
      {(repaired || !part.page) && (
        <details>
          <summary>Original model citation</summary>
          <p>
            {part.citation || "No page"} · {part.quote || "No quotation"}
          </p>
        </details>
      )}
    </div>
  );
}

export function Cross({ local }: { local: string[] }) {
  const [data, set] = useState<Data>();
  const [failed, fail] = useState(false);
  const [mode, pick] = useState<Mode>("full");
  const [id, select] = useState("C4");
  useEffect(() => {
    dataFile("cross.json")
      .then(set)
      .catch(() => fail(true));
  }, []);
  if (!data)
    return (
      <p role="status">
        {failed
          ? "Unable to load the recorded challenge."
          : "Loading the recorded challenge…"}
      </p>
    );
  const { cases, arms } = data.manifest;
  const index = cases.findIndex((c) => c[0] === id);
  const [key, title, chapter, fact, action, , , factPage, actionPage, why] =
    cases[index];
  const name = key[0] + "-" + mode;
  const run = data.runs[name],
    arm = arms[name],
    row = run.items[key],
    score = data.summary[mode];
  const tokens = (m: Mode) =>
    Object.entries(data.runs)
      .filter(([k]) => k.endsWith("-" + m))
      .reduce((acc, [, r]) => acc + r.tokens, 0);
  const step = (n: number) =>
    select(cases[(index + cases.length + n) % cases.length][0]);
  const checks = [
    { label: "FEIS " + chapter, part: row.fact, text: fact, ref: factPage },
    { label: "Decision", part: row.action, text: action, ref: actionPage },
  ];
  return (
    <section className="cross" aria-label="Cross-document challenge">
      <p>
        12 simulated drafts. Each pairs a factual claim with a proposed action.
        Both verdicts must be right. Evidence credit also requires two checked
        quotes that support the reasoning.
      </p>
      <div className="crossBoard">
        <div className="crossLine">
          <span>Input</span>
          <span>Pairs</span>
          <span>Evidence</span>
          <span>Tokens</span>
        </div>
        {modes.map((m) => {
          const s = data.summary[m];
          return (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => pick(m)}
              className="crossLine"
            >
              <strong>{labels[m]}</strong>
              <span>{s.pairs}/12</span>
              <span>
                {s.supported}/12
                <i style={{ width: (s.supported / 12) * 100 + "%" }} />
              </span>
              <span>{Math.round(tokens(m) / 1000)}k</span>
            </button>
          );
        })}
      </div>
      <div className="crossStats" aria-live="polite">
        {labels[mode]} · {score.labels}/24 verdicts correct · {score.reviews}{" "}
        sent to review · {score.false_flags} false flags
      </div>
      <details className="crossMethod">
        <summary>Scoring, citation repairs and token use</summary>
        <p>
          <b>{labels[mode]}</b> used {tokens(mode).toLocaleString("en-US")}{" "}
          input tokens across three requests. {score.exact}/24 citations matched
          the requested source directly and {score.resolved}/24 matched after
          repair. Fully supported pairs went from {score.raw} to{" "}
          {score.supported}.
        </p>
        <p>
          Three packets of four drafts on one project. One Savant 1.4 call per
          packet and method. BM25 ranks pages by keywords. Hybrid combines BM25
          and BGE semantic ranks. Each pools eight pages per draft before
          deduplication. Full and retrieved inputs share the same three route
          maps. Decision only has no maps or technical chapters.
        </p>
        <p>
          Repairs require a unique span in the supplied text. The original
          wording is retained. A review with method labels hidden checked
          relevance in page context. A correct answer can still lack adequate
          citations. The frozen key contains six entirely compliant drafts.
        </p>
      </details>
      <div className="crossNav">
        <button onClick={() => step(-1)} aria-label="Previous draft">
          <ChevronLeft size={18} />
        </button>
        <select
          aria-label="Challenge draft"
          value={id}
          onChange={(e) => select(e.target.value)}
        >
          {cases.map(([k, t]) => (
            <option key={k} value={k}>
              {k} · {t}
            </option>
          ))}
        </select>
        <button onClick={() => step(1)} aria-label="Next draft">
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="crossQuick">
        {[
          ["C4", "Comment vs response"],
          ["T2", "Truck cap"],
          ["T4", "Curfew"],
        ].map(([k, t]) => (
          <button key={k} aria-pressed={id === k} onClick={() => select(k)}>
            {t}
          </button>
        ))}
      </div>
      <div key={id + mode} className="crossCase" aria-live="polite">
        <div className="kicker">
          {labels[mode]} · {arm.pages.length} pages · {arm.maps.length} maps ·{" "}
          {run.tokens.toLocaleString("en-US")} tokens
        </div>
        <h3>{title}</h3>
        <div className="crossKey">{why}</div>
        {id === "C4" && (
          <p className="crossStory">
            Hybrid retrieved the public suggestion on page 175 and missed the
            agency’s reply on 176. Full context and BM25 saw the reply.
          </p>
        )}
        {id === "T2" && (
          <p className="crossStory">
            Both retrieval methods missed decision page 36. Full context caught
            the cap but cited the wrong page. Its quote occurs in multiple
            places.
          </p>
        )}
        {id === "T4" && (
          <p className="crossStory">
            BM25 supplied the curfew on page 37. Savant still asked for review
            of a schedule inside the allowed hours.
          </p>
        )}
        {checks.map(({ label, part, text, ref }) => (
          <div className="crossCheck" key={label}>
            <div className="crossRow">
              <b>{label}</b>
              <span className={part.correct ? "good" : "warn"}>
                {part.verdict}{" "}
                {part.correct ? (
                  <CheckCircle2 size={14} />
                ) : (
                  <CircleAlert size={14} />
                )}
              </span>
              {!part.correct && <small>Expected {part.expected}</small>}
            </div>
            <p>{text}</p>
            <Citation part={part} local={local} />
            <small>
              Reference · <PageLink page={ref} local={local} /> ·{" "}
              {arm.pages.includes(ref) ? "supplied" : "absent"}
              {part.page && ref !== part.page ? " · Alternate page cited" : ""}
            </small>
          </div>
        ))}
        <details className="crossMethod">
          <summary>Read Savant’s reasoning and input pages</summary>
          <p>{row.reason}</p>
          <p>{arm.pages.join(" · ")}</p>
        </details>
        <div className={row.supported ? "good" : "warn"}>
          <b>
            {row.supported
              ? row.rawSupported
                ? "Supported as returned"
                : "Supported after repair"
              : row.pair
                ? "Correct pair · evidence incomplete"
                : "Pair incomplete"}
          </b>{" "}
          · {row.review.note}
        </div>
      </div>
      <a
        className="replayLink"
        href={asset("cross.json")}
        download="outside-the-line-cross.json"
      >
        <FileDown size={16} />
        Download all 12 responses, key and scores
      </a>
    </section>
  );
}
