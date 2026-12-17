import { asset } from "./assets";
import { Cross } from "./Cross";
import { useEffect, useState } from "react";
import {
  ChevronRight,
  ArrowUpRight,
  ChevronLeft,
  FileDown,
  Check,
  AlertTriangle,
} from "lucide-react";
import { Blind } from "./Blind";
import { docs } from "./model";

export type ResponseRow = {
  id: string;
  verdict: string;
  reason: string;
  citation: string;
  verified: boolean;
  quote: string;
  expected: string;
};
export type Trial = {
  trial: number;
  mode: string;
  model: string;
  tokens: number;
  seconds: number;
  results: ResponseRow[];
  started: string;
  metrics: {
    correct: number;
    macro_f1: number;
    correct_with_match: number;
    matched: number;
  };
  pages_supplied: string[];
  map_images: string[];
  reason_review?: Record<string, { both_facts: boolean; note: string }>;
};
export type Dataset = {
  runs: Trial[];
  cases: {
    id: string;
    synthetic_scenario: string;
    expected_reason: string;
    reference_pages?: string[];
  }[];
};
export type Snapshot = Dataset & {
  extra: Dataset;
  archive?: { hits: number; misses: number; join_hits: number; tokens: number };
};
export function Replay({
  snapshot,
  start,
  local,
}: {
  snapshot: Snapshot;
  start: number;
  local: string[];
}) {
  const [tab, change] = useState(
    location.hash === "#cross"
      ? "cross"
      : location.hash === "#blind"
        ? "blind"
        : "draft",
  );
  useEffect(() => {
    const onHash = () => {
      if (location.hash === "#blind" || location.hash === "#cross")
        change(location.hash.slice(1));
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  function openTab(id: string) {
    change(id);
    history.replaceState(
      null,
      "",
      location.pathname +
        location.search +
        (["cross", "blind"].includes(id) ? "#" + id : ""),
    );
  }
  const extra = tab === "linked";
  return (
    <>
      <div className="kicker">RECORDED RUNS · SAVANT 1.4</div>
      <h2>
        {tab === "cross"
          ? "Cross-document challenge"
          : "What did Savant catch?"}
      </h2>
      {snapshot.extra.runs.length > 0 && (
        <div className="segments replayTabs">
          <button
            className={tab === "cross" ? "chosen" : ""}
            onClick={() => openTab("cross")}
          >
            Cross-document
          </button>
          <button
            className={tab === "draft" ? "chosen" : ""}
            onClick={() => openTab("draft")}
          >
            16 draft checks
          </button>
          <button
            className={extra ? "chosen" : ""}
            onClick={() => openTab("linked")}
          >
            6 linked checks
          </button>
          <button
            className={tab === "blind" ? "chosen" : ""}
            onClick={() => openTab("blind")}
          >
            Blind discovery
          </button>
        </div>
      )}
      {tab === "cross" ? (
        <Cross local={local} />
      ) : tab === "blind" ? (
        <Blind local={local} />
      ) : (
        <Review
          key={String(extra)}
          snapshot={extra ? snapshot.extra : snapshot}
          start={extra ? 3 : start}
          local={local}
        />
      )}
      {tab !== "blind" && tab !== "cross" && snapshot.archive && (
        <p className="fine">
          Synthetic archive · Savant found {snapshot.archive.hits} of 12 planted
          omissions using {snapshot.archive.tokens.toLocaleString()} input
          tokens. A deterministic join found {snapshot.archive.join_hits} of 12.
          This test uses generated records.
        </p>
      )}
    </>
  );
}
function Review({
  snapshot,
  start,
  local,
}: {
  snapshot: Dataset;
  start: number;
  local: string[];
}) {
  const [idx, set] = useState(start);
  const [trial, select] = useState(1);
  const [mode, choose] = useState("full");
  const runs = snapshot.runs;
  const modes = ["decision", "retrieval", "full"].filter((m) =>
    runs.some((t) => t.mode === m),
  );
  const active =
    runs.find((t) => t.mode === mode && t.trial === trial) ||
    runs.find((t) => t.mode === mode) ||
    runs[0];
  const row = active.results[idx];
  const count = snapshot.cases.length;
  const scenario = snapshot.cases[idx];
  const assessment = active.reason_review?.[row.id];
  const [code, page] = row.citation.split(":");
  const url = local.includes(code)
    ? "/api/original/" + code
    : docs.find((d) => d.id === code)?.url;
  return (
    <>
      <p>
        {count === 16
          ? "16 simulated handovers checked against the May 2021 record. Always flagging scores 8/16. Always passing scores 6/16."
          : "Exploratory cases written after the pilot. Each asks about two facts across sources. Always flagging or always passing scores 3/6."}
      </p>
      <div className="trialGrid">
        {modes.map((m) => {
          const list = runs.filter((t) => t.mode === m);
          const average =
            list.reduce((n, t) => n + t.metrics.correct, 0) / list.length;
          return (
            <button
              key={m}
              aria-pressed={active.mode === m}
              onClick={() => {
                choose(m);
                select(list.some((t) => t.trial === trial) ? trial : 1);
              }}
            >
              <b>
                {m === "full"
                  ? "Full record"
                  : m === "decision"
                    ? "Decision"
                    : "BM25"}
              </b>
              <strong>
                {Number(average.toFixed(1))}
                <small> / {count}</small>
              </strong>
              <small>
                {list.length === 1
                  ? "1 trial"
                  : "Trials " + list.map((t) => t.metrics.correct).join(" · ")}
              </small>
              {list.length === 1 && (
                <span
                  className={
                    list[0].results[idx].expected ===
                    list[0].results[idx].verdict
                      ? "right"
                      : "wrong"
                  }
                >
                  Case {idx + 1} · {list[0].results[idx].verdict}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="sourceChoice">
        <b>
          {active.pages_supplied.length} text pages ·{" "}
          {active.tokens.toLocaleString()} input tokens
        </b>
        <select
          aria-label="Trial"
          value={active.trial}
          onChange={(e) => select(+e.target.value)}
        >
          {runs
            .filter((r) => r.mode === active.mode)
            .map((r) => (
              <option key={r.trial} value={r.trial}>
                Trial {r.trial}
              </option>
            ))}
        </select>
      </div>
      <p className="fine">
        {active.seconds}s · Macro F1 {active.metrics.macro_f1.toFixed(2)} ·{" "}
        {active.metrics.matched}/{count} quotes matched ·{" "}
        {active.metrics.correct_with_match}/{count} both correct and matched. A
        match checks wording, not whether it supports the verdict.
      </p>
      <div className="caseStrip">
        {active.results.map((r, i) => (
          <button
            key={r.id}
            title={r.id + " " + r.verdict + " · expected " + r.expected}
            aria-pressed={i === idx}
            className={r.verdict === r.expected ? "right" : "wrong"}
            onClick={() => set(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="between">
        <h3>
          Case {idx + 1} · Expected {row.expected}
        </h3>
        <div className="pages">
          <button
            aria-label="Previous result"
            onClick={() => set((idx + count - 1) % count)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            aria-label="Next result"
            onClick={() => set((idx + 1) % count)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <p>{scenario.synthetic_scenario}</p>
      <div className="summary">
        <b className="resultTag">
          {row.expected === row.verdict ? (
            <Check size={16} />
          ) : (
            <AlertTriangle size={16} />
          )}{" "}
          Savant · {row.verdict}
        </b>
        <p>{row.reason}</p>
        {row.quote && <blockquote>{row.quote}</blockquote>}
        {url && Number(page) > 0 && (
          <a target="_blank" rel="noreferrer" href={url + "#page=" + page}>
            {code} · PDF page {page} <ArrowUpRight size={13} />
          </a>
        )}{" "}
        {row.verified ? " · Text match" : " · Unverified"}
      </div>
      <p className="fine">Reference rationale — {scenario.expected_reason}</p>
      {scenario.reference_pages && (
        <section className="pagePair" aria-label="Evidence check">
          <b>Check both sources</b>
          {scenario.reference_pages.map((key) => {
            const [source, number] = key.split(":");
            const link = local.includes(source)
              ? "/api/original/" + source
              : docs.find((d) => d.id === source)?.url;
            const included = active.map_images.includes(key)
              ? "Map supplied"
              : active.pages_supplied.includes(key)
                ? "Text supplied"
                : "Absent from request";
            return (
              <div key={key}>
                <a
                  href={link + "#page=" + number}
                  target="_blank"
                  rel="noreferrer"
                >
                  {source} · PDF page {number} <ArrowUpRight size={12} />
                </a>
                <small>{included}</small>
              </div>
            );
          })}
          {assessment && (
            <p className="fine">
              <b>
                Builder review ·{" "}
                {assessment.both_facts
                  ? "Both facts covered"
                  : "Incomplete explanation"}
              </b>{" "}
              {assessment.note}
            </p>
          )}
        </section>
      )}
      <a className="link" href={asset("replay.json")} download="replay.json">
        <FileDown size={14} /> Download results and run metadata
      </a>
    </>
  );
}
