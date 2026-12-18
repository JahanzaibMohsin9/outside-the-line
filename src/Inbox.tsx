import { useState, useEffect } from "react";
import {
  FileDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Minus,
  X,
  MessagesSquare,
} from "lucide-react";
import { dataFile, asset } from "./assets";
import { PageLink } from "./Blind";
import { download, docs } from "./model";
import "./inbox.css";

type Row = {
  opening: boolean;
  exact: boolean;
  present: boolean;
  given: string;
  seen: boolean;
};
type Score = {
  packets: number;
  tokens: number;
  exact: number;
  present: number;
  items: Record<string, Row>;
  stops: string[];
};
type Passage = { start: number; end: number; text: string };
type Study = {
  manifest: Record<string, string>;
  truth: Record<string, string>;
  scores: Record<string, Score>;
  evidence: Record<string, Passage>;
  sha256: string;
  rewrites: Record<string, Record<string, string>>;
};
const methods = {
  full: "Full chapter",
  hybrid96: "Hybrid · 96k",
  expanded: "Expanded · 96k",
  individual: "52 separate searches",
};
type Method = keyof typeof methods;
const modes = Object.keys(methods) as Method[];
const verdict = (r: Row) =>
  r.exact
    ? r.opening
      ? "Answer + opening"
      : "Answer only"
    : !r.present
      ? "Source omitted"
      : r.given === "0.0"
        ? "No answer"
        : r.seen
          ? "Different passage"
          : "Invalid reference";
function CaseSource({
  id,
  data,
  local,
}: {
  id: string;
  data: Study;
  local: string[];
}) {
  const p = data.evidence[id];
  if (!p) return null;
  return (
    <div className="cbSource">
      <div>
        Comment {id.split(".")[0]} · Passage {id.split(".")[1]}{" "}
        <PageLink page={"28:" + p.start} local={local} />
        {p.start !== p.end && (
          <>
            {" "}
            to <PageLink page={"28:" + p.end} local={local} />
          </>
        )}
      </div>
      <blockquote>{p.text.replaceAll(String.fromCharCode(2), "-")}</blockquote>
    </div>
  );
}
function Comparison({
  data,
  id,
  method,
  local,
  trial,
}: {
  data: Study;
  id: string;
  method: Method;
  local: string[];
  trial: number;
}) {
  const n = method === "individual" ? 1 : trial;
  const score = data.scores[method + n];
  const row = score.items[id];
  const reference = data.truth[id];
  return (
    <div
      className={
        "cbPanel " + (row.exact ? "yes" : row.present ? "no" : "absent")
      }
    >
      <div className="cbOutcome">
        <b>{methods[method]}</b>
        <span>
          {row.exact ? (
            <Check size={14} />
          ) : !row.present ? (
            <Minus size={14} />
          ) : (
            <X size={14} />
          )}
          {verdict(row)}
        </span>
      </div>
      <p>
        {row.exact
          ? row.given === reference
            ? "Matches the reference passage."
            : "Matches an accepted alternative."
          : !row.present
            ? "The reader never saw a credited passage."
            : score.stops.includes("length")
              ? "The response reached its generation limit."
              : "The answer was available in the input."}
      </p>
      {row.exact && (
        <details className="cbOpening" key={method + n + id}>
          <summary>
            {row.opening
              ? "Read the opening in Savant’s input"
              : "Recover missing opening from the archive"}
          </summary>
          <CaseSource
            id={row.given.split(".")[0] + ".1"}
            data={data}
            local={local}
          />
          {!row.opening && (
            <p>
              This local lookup uses the returned comment number. It needs no
              model call and leaves the recorded input unchanged.
            </p>
          )}
        </details>
      )}
      {row.seen && (!row.exact || row.given !== reference) && (
        <details
          key={id + method + n}
          open={!row.present && data.evidence[row.given]?.text.length < 100}
        >
          <summary>Inspect Savant’s selection · {row.given}</summary>
          <CaseSource id={row.given} data={data} local={local} />
        </details>
      )}
      {method === "expanded" && data.rewrites[String(n)]?.[id] && (
        <details>
          <summary>See Savant’s search terms</summary>
          <p>{data.rewrites[String(n)][id]}</p>
        </details>
      )}
    </div>
  );
}
function handoff(d: Study, id: string) {
  const ref = d.truth[id],
    p = d.evidence[ref];
  const lines = [
    "OUTSIDE THE LINE   /   CALLBACK " + id,
    "Simulated follow-up · Hudson Tunnel · May 2021",
    "",
    d.manifest[id],
    "",
    "OPENING OF COMMENT " + ref.split(".")[0],
    d.evidence[ref.split(".")[0] + ".1"].text.replaceAll(
      String.fromCharCode(2),
      "-",
    ),
    "",
    "REVIEWER REFERENCE   /   Comment " +
      ref.split(".")[0] +
      " · Local passage " +
      ref.split(".")[1],
    p.text.replaceAll(String.fromCharCode(2), "-"),
    ...Array.from(
      { length: p.end - p.start + 1 },
      (_, i) =>
        docs.find((doc) => doc.id === "28")?.url + "#page=" + (p.start + i),
    ),
    "",
    "RECORDED RESULTS   /   Reference IDs use comment.passage",
  ];
  for (const m of modes)
    for (let n = 1; n <= (m === "individual" ? 1 : 3); n++) {
      const row = d.scores[m + n].items[id];
      lines.push(
        methods[m] +
          " · Trial " +
          n +
          " · " +
          verdict(row) +
          " · " +
          (row.given || "No output") +
          (row.exact
            ? row.opening
              ? " · Opening in input"
              : " · Opening available by lookup"
            : ""),
      );
    }
  lines.push(
    "",
    "Check the complete agency reply before responding. No message has been sent.",
    "Experiment SHA-256 " + d.sha256,
  );
  download("callback-" + id + ".txt", lines.join("\r\n"));
}
export function Inbox({ local }: { local: string[] }) {
  const [data, set] = useState<Study>(),
    [failed, fail] = useState(false);
  const [packet, packetMode] = useState(false);
  const [trial, choose] = useState(1),
    [compare, pick] = useState<Method>("expanded"),
    [id, select] = useState("F41");
  useEffect(() => {
    dataFile("inbox.json")
      .then(set)
      .catch(() => fail(true));
  }, []);
  if (!data)
    return (
      <p role="status">
        {failed
          ? "Could not load the recorded callbacks."
          : "Opening the response archive…"}
      </p>
    );
  const ids = Object.keys(data.manifest);
  const step = (n: number) =>
    select(ids[(ids.indexOf(id) + ids.length + n) % ids.length]);
  const full = data.scores["full" + trial],
    other = data.scores[compare + (compare === "individual" ? 1 : trial)];
  const metric = packet ? "packets" : "exact";
  const total = (m: Method) =>
    [1, 2, 3].reduce((sum, n) => sum + data.scores[m + n][metric], 0);
  const counts = (r: Row) => r.exact && (!packet || r.opening);
  const kind = (q: string) =>
    counts(full.items[q])
      ? counts(other.items[q])
        ? "both"
        : "onlyFull"
      : counts(other.items[q])
        ? "onlySearch"
        : "neither";
  const labels = {
    both: "Both",
    onlyFull: "Full only",
    onlySearch: "Search only",
    neither: "Neither",
  };
  return (
    <div className="callback">
      <div className="kicker">HUDSON TUNNEL · COMMUNITY CALLBACKS</div>
      <h2>52 follow-ups. Which reply answers each one?</h2>
      <p>
        Savant read 233 exchanges in one request per trial. Across three trials
        of the same 52 questions,{" "}
        {packet ? "the input included the opening for" : "it located"}{" "}
        <b>{total("full")}/156</b> {packet ? "correct answers" : "answers"} with
        the full chapter, <b>{total("expanded")}/156</b> with expanded search
        and <b>{total("hybrid96")}/156</b> with hybrid search.
      </p>
      <div className="cbLayout">
        <section>
          <div className="cbTop">
            <strong>Recorded Savant 1.4</strong>
            <div className="cbTrials">
              Trial{" "}
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  aria-label={"Trial " + n}
                  aria-pressed={trial === n}
                  onClick={() => choose(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="cbToggle" role="group" aria-label="Scoring view">
            <button aria-pressed={!packet} onClick={() => packetMode(false)}>
              Exact answer
            </button>
            <button aria-pressed={packet} onClick={() => packetMode(true)}>
              Answer + opening
            </button>
          </div>
          <div className="cbBoard">
            <div className="cbLine">
              <span>Input</span>
              <span title="Questions with an accepted passage in the input">
                Covered
              </span>
              <span>{packet ? "Paired" : "Correct"}</span>
              <span>Tokens</span>
            </div>
            {modes.map((m) => {
              const s = data.scores[m + (m === "individual" ? 1 : trial)];
              const line = (
                <>
                  <strong>
                    {methods[m]}
                    <i style={{ width: (100 * s[metric]) / 52 + "%" }} />
                  </strong>
                  <span>{s.present}</span>
                  <b>{s[metric]}/52</b>
                  <span>{Math.round(s.tokens / 1000)}k</span>
                </>
              );
              return m === "full" ? (
                <div key={m} className="cbLine full">
                  {line}
                </div>
              ) : (
                <button
                  className="cbLine"
                  key={m}
                  aria-pressed={compare === m}
                  onClick={() => pick(m)}
                >
                  {line}
                </button>
              );
            })}
          </div>
          <p className="cbNote">
            {packet
              ? "Extra check after scoring. Did the input also include the opening passage of the correctly cited comment? A lookup can restore it without another model call."
              : "Select a search method, then a numbered callback. Covered means a credited answer was in the input. Separate searches used one run of 52 calls."}
          </p>
          <div className="cbLegend">
            {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
              <span key={k}>
                <i className={k} />
                {labels[k]} <b>{ids.filter((q) => kind(q) === k).length}</b>
              </span>
            ))}
          </div>
          <div className="cbGrid">
            {ids.map((q) => (
              <button
                key={q}
                aria-label={q + " · " + labels[kind(q)]}
                title={data.manifest[q]}
                className={kind(q)}
                aria-pressed={id === q}
                onClick={() => {
                  select(q);
                  if (window.matchMedia("(max-width:890px)").matches)
                    document
                      .querySelector(".cbCase")
                      ?.scrollIntoView({ block: "start" });
                }}
              >
                {q.slice(1)}
              </button>
            ))}
          </div>
          <details className="cbNotes">
            <summary>Compare all trials and scoring rules</summary>
            {modes.map((m) => (
              <div key={m}>
                <b>{methods[m]}</b> ·{" "}
                {(m === "individual" ? [1] : [1, 2, 3])
                  .map((n) => data.scores[m + n][metric] + "/52")
                  .join(" · ")}
              </div>
            ))}
            <p>
              All 52 questions are paraphrases we wrote from real records. All
              have answers. This test mixes two earlier question sets and
              accepts a fixed list of alternate references. The repeated trials
              use the same questions.
            </p>
            <p>
              The primary score uses only the answer reference. The extra check
              also requires the opening of the cited comment in the reader’s
              input. This measures source availability. It does not require the
              entire exchange or show that Savant used the opening. Adding the
              opening by comment number after the call restores the exact-answer
              score.
            </p>
            <p>
              Hybrid search pools passages by keyword and semantic rank for each
              question. Expanded search adds a Savant query rewrite before
              ranking. Both have about 96k source tokens. Separate searches use
              about 12k per question. The token column includes instructions and
              rewrites.
            </p>
            <p>
              Passage numbers are local to this app. The prepared record
              includes Comments 3–235. The PDFs retain their original page
              numbers. A reference match alone does not validate a free-form
              answer.
            </p>
            <a href={asset("inbox.json")} download="callback-evidence.json">
              Download scored results
            </a>
            {" · "}
            <a
              href="https://github.com/JahanzaibMohsin9/outside-the-line/blob/main/CALLBACK_RESULTS.md"
              rel="noreferrer"
              target="_blank"
            >
              Read the experiments
            </a>
          </details>
        </section>
        <section className="cbCase">
          <div className="cbTop">
            <div className="cbNum">
              <MessagesSquare size={17} />
              Simulated callback · {id}
            </div>
            <div className="cbTrials">
              <button aria-label="Previous callback" onClick={() => step(-1)}>
                <ChevronLeft size={16} />
              </button>
              <button aria-label="Next callback" onClick={() => step(1)}>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
          <div aria-live="polite" key={id}>
            <h3>“{data.manifest[id]}”</h3>
            <div className="cbGold">
              <div className="kicker">REVIEWER REFERENCE</div>
              <CaseSource id={data.truth[id]} data={data} local={local} />
            </div>
            <Comparison
              data={data}
              id={id}
              method="full"
              trial={trial}
              local={local}
            />
            <Comparison
              data={data}
              id={id}
              method={compare}
              trial={trial}
              local={local}
            />
          </div>
          <button className="cbExport" onClick={() => handoff(data, id)}>
            <FileDown size={15} />
            Export callback note
          </button>
        </section>
      </div>
    </div>
  );
}
