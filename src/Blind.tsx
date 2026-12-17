import { asset, dataFile } from "./assets";
import { useEffect, useState } from "react";
import { ArrowUpRight, FileDown } from "lucide-react";
import { docs } from "./model";

const modes = ["retrieval", "full"] as const;
type Mode = (typeof modes)[number];
const names = { retrieval: "BM25", full: "Full record" };
type Repair = { page?: string; span?: string; status: string };
type Run = {
  checks?: Repair[];
  response_sha256: string;
  mode: Mode;
  trial: number;
  tokens: number;
  seconds: number;
  findings: {
    paragraph: string;
    correction: string;
    reason: string;
    quote: string;
    citation: string;
    exact: boolean;
  }[];
  reviews: { tags: string[]; note?: string }[];
  score: {
    hits: string[];
    supported: string[];
    alarms: number;
    extras: number;
  };
};
type BlindData = {
  runs: Run[];
  excerpts: Record<string, string>;
  manifest: { arms: Record<Mode, { pages: string[] }> };
  protocol: {
    draft: Record<string, string>;
    targets: [string, string, string, string][];
    repeats: number;
    system: string;
    scoring: string;
  };
  summary: Record<
    Mode,
    {
      hits: number;
      total: number;
      alarms: number;
      supported: number;
      f1: number;
    }
  >;
};

export function PageLink({ page, local }: { page: string; local: string[] }) {
  const [code, n] = page.split(":");
  const doc = docs.find((d) => d.id === code);
  if (!doc || !Number.isInteger(+n) || +n < 1 || +n > doc.pages)
    return <span>{page || "No page"}</span>;
  const url = local.includes(code) ? "/api/original/" + code : doc.url;
  return (
    <a href={url + "#page=" + n} target="_blank" rel="noreferrer">
      {code} · PDF {n} <ArrowUpRight size={12} />
    </a>
  );
}

function Finding({
  run,
  index,
  local,
}: {
  run: Run;
  index: number;
  local: string[];
}) {
  const f = run.findings[index],
    review = run.reviews[index],
    repair = run.checks?.[index];
  return (
    <div className="summary">
      <b>
        {names[run.mode]} · {f.paragraph}
      </b>
      <p>{f.correction}</p>
      <p>{f.reason}</p>
      {f.quote && <blockquote>{f.quote}</blockquote>}
      <PageLink page={f.citation} local={local} /> ·{" "}
      {f.exact
        ? "Exact match"
        : !f.citation.includes(":")
          ? "Missing PDF citation"
          : "Failed quote check"}
      {!f.exact && repair && (
        <p className="fine">
          {repair.page ? (
            <>
              Separate check ·{" "}
              {repair.status === "normalized"
                ? "PDF formatting repaired"
                : "Unique exact match"}{" "}
              on <PageLink page={repair.page} local={local} />
              {repair.status === "normalized" && <> · {repair.span}</>}
            </>
          ) : (
            "No automatic repair · " + repair.status
          )}
          . Original score unchanged.
        </p>
      )}
      {review.note && <p className="fine">Builder review · {review.note}</p>}
    </div>
  );
}

export function Blind({ local }: { local: string[] }) {
  const [data, set] = useState<BlindData>();
  const [error, fail] = useState(false);
  const [trial, select] = useState(1);
  useEffect(() => {
    Promise.all([dataFile("blind.json"), dataFile("context.json")])
      .then(([d, c]) =>
        set({
          ...d,
          runs: d.runs.map((r: Run) => ({
            ...r,
            checks: c.checks?.[r.response_sha256],
          })),
        }),
      )
      .catch(() => fail(true));
  }, []);
  if (!data)
    return (
      <p role="status">
        {error ? "Blind replay unavailable." : "Loading recorded trials…"}
      </p>
    );
  const { protocol, summary, manifest } = data;
  const runs = modes.map((m) =>
    data.runs.find((r) => r.mode === m && r.trial === trial)!,
  );
  return (
    <section className="blind" aria-label="Blind discovery">
      <p>
        One simulated handover, {protocol.targets.length} missing commitments.
        Savant saw the draft and records without the answer key or gap count.
        Each method ran {protocol.repeats} times with the same three maps.
      </p>
      <div className="blindCards">
        {runs.map((r) => {
          const s = summary[r.mode];
          return (
            <section key={r.mode}>
              <b>{names[r.mode]}</b>
              <strong>
                {s.hits} / {s.total} <small>found</small>
              </strong>
              <small>
                {s.alarms} false alarms · F1&nbsp;{s.f1.toFixed(2)}
              </small>
              <small>{s.supported} with verified page and quote matches</small>
              <small>
                {manifest.arms[r.mode].pages.length} pages ·{" "}
                {r.tokens.toLocaleString()} tokens per call
              </small>
            </section>
          );
        })}
      </div>
      {protocol.targets
        .filter(([id]) => data.runs.every((r) => !r.score.hits.includes(id)))
        .map(([id, , text, page]) => (
          <section key={id} className="sharedMiss">
            <b>Missed in all {data.runs.length} runs</b>
            <p>{text}</p>
            <PageLink page={page} local={local} />
          </section>
        ))}
      {data.runs.some((r) => r.score.extras > 0) && (
        <details>
          <summary>What did the answer key miss?</summary>
          <p>
            These additional findings passed a separate review against the
            project record. They do not change the ten-item score. A finding may
            recur across trials.
          </p>
          {data.runs.map((r) =>
            r.reviews.map(
              (g, i) =>
                g.tags.includes("extra") && (
                  <div key={r.mode + r.trial + "-" + i}>
                    <b>Trial {r.trial}</b>
                    <Finding run={r} index={i} local={local} />
                  </div>
                ),
            ),
          )}
        </details>
      )}
      <details>
        <summary>Read the handover Savant received</summary>
        {Object.entries(protocol.draft).map(([k, v]) => (
          <p key={k}>
            <b>{k} · </b>
            {v}
          </p>
        ))}
        <h3>Instructions</h3>
        <p>{protocol.system}</p>
      </details>
      <div className="sourceChoice">
        <b>Corrections by trial</b>
        <select
          aria-label="Discovery trial"
          value={trial}
          onChange={(e) => select(+e.target.value)}
        >
          {Array.from({ length: protocol.repeats }, (_, i) => (
            <option key={i} value={i + 1}>
              Trial {i + 1}
            </option>
          ))}
        </select>
      </div>
      <div key={trial}>
        <div className="blindLine">
          <small>Expand to check sources</small>
          {runs.map((r) => (
            <b key={r.mode}>
              {names[r.mode]}
              <br />
              {r.score.hits.length}/{protocol.targets.length}
            </b>
          ))}
        </div>
        {protocol.targets.map(([id, letter, description, page]) => (
          <details key={id} className="blindRow">
            <summary>
              <span className="blindLine">
                <span>{description}</span>
                {runs.map((r) => {
                  const hit = r.score.hits.includes(id);
                  return (
                    <span key={r.mode} className={hit ? "right" : "wrong"}>
                      {hit ? "Found" : "Missed"}
                    </span>
                  );
                })}
              </span>
            </summary>
            <p>
              <b>Draft {letter} · </b>
              {protocol.draft[letter]}
            </p>
            <p>
              Reference · <PageLink page={page} local={local} /> ·{" "}
              {manifest.arms.retrieval.pages.includes(page)
                ? "In both inputs"
                : "Full input only"}
            </p>
            {data.excerpts[id] && (
              <blockquote className="refExcerpt">
                {data.excerpts[id]}
              </blockquote>
            )}
            {runs.map((r) => {
              const i = r.reviews.findIndex(
                (g) => g.tags.includes(id) || g.tags.includes(id + "+"),
              );
              return i < 0 ? (
                <p key={r.mode}>{names[r.mode]} missed this correction.</p>
              ) : (
                <Finding key={r.mode} run={r} index={i} local={local} />
              );
            })}
          </details>
        ))}
        {runs.map((r) => (
          <details key={r.mode}>
            <summary>
              {names[r.mode]} · All {r.findings.length} findings ·{" "}
              {r.score.alarms} false alarms
            </summary>
            <p>
              {r.seconds}s · {r.tokens.toLocaleString()} input tokens ·{" "}
              {r.score.extras} additional valid corrections
            </p>
            {r.findings.map((_, i) => (
              <div key={i}>
                <b>
                  {r.reviews[i].tags
                    .map((tag) =>
                      tag === "alarm"
                        ? "False alarm"
                        : tag === "extra"
                          ? "Extra correction"
                          : protocol.targets.find(
                              ([id]) => id === tag.replace("+", ""),
                            )?.[2],
                    )
                    .join(" · ")}
                </b>
                <Finding run={r} index={i} local={local} />
              </div>
            ))}
          </details>
        ))}
      </div>
      <details>
        <summary>How the builder scored this test</summary>
        <p>
          BM25 selected five complete pages per paragraph and removed
          duplicates. Both inputs followed document order. This is a repeated
          pilot on one handover with a builder-authored key.
        </p>
        <p>{protocol.scoring}</p>
      </details>
      <a className="link" href={asset("blind.json")} download="blind.json">
        <FileDown size={14} /> Download discovery results and protocol
      </a>
    </section>
  );
}
