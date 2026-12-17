import { useEffect, useRef, useState } from "react";
import {
  Check,
  Circle,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  FileDown,
  FilePlus2,
  CircleAlert,
  Minus,
  LoaderCircle,
  BookOpen,
  Undo2,
  Plus,
  Scale,
} from "lucide-react";
import { dataFile, standalone } from "./assets";
import { docs, download } from "./model";
import "./desk.css";

type Finding = {
  paragraph: string;
  citation: string;
  reason: string;
  correction: string;
  quote: string;
  page: string | null;
  excerpt: string;
  nearby: string[];
  repair?: { status: string; span?: string };
  alternatives: Record<string, string>;
};
type Audit = {
  response_sha256: string;
  model: string;
  mode: string;
  tokens: number;
  seconds: number;
  draft: Record<string, string>;
  pages: string[];
  maps: string[];
  findings: Finding[];
};
type Choice = { action?: "Accepted" | "Set aside"; page?: string };
type Notes = Record<number, Choice>;
type Added = { source: string; text: string; paragraph: string };
const titles = [
  "Park Avenue crossing",
  "New access crossing",
  "Worker shuttle",
  "Hourly truck limit",
  "Owner access to data",
  "Hudson Tea Buildings",
  "Noise wall returns",
  "Street setback",
  "Equipment certification",
  "Community liaison",
  "Settlement markers",
];
const order = [5, 4, 0, 1, 2, 3, 6, 7, 8, 9, 10];
const pageName = (key: string) => {
  const [id, n] = key.split(":");
  return (docs.find((d) => d.id === id)?.title || id) + " · p. " + n;
};
function Citation({ page, local }: { page: string; local: string[] }) {
  const [id, n] = page.split(":");
  const doc = docs.find((d) => d.id === id);
  if (!doc || !Number.isInteger(+n) || +n < 1 || +n > doc.pages)
    return <span>{page}</span>;
  return (
    <a
      target="_blank"
      rel="noreferrer"
      href={
        (local.includes(id) ? "/api/original/" + id : doc.url) + "#page=" + n
      }
    >
      {pageName(page)} <ArrowUpRight size={13} />
    </a>
  );
}
function highlight(body: string, quote: string) {
  const q = quote.trim().replace(/\s+/g, " "),
    i = body.indexOf(q);
  if (i < 0) return body;
  return (
    <>
      {body.slice(0, i)}
      <mark>{q}</mark>
      {body.slice(i + q.length)}
    </>
  );
}
export async function loadReview(): Promise<Audit> {
  const [data, context] = await Promise.all([
    dataFile("blind.json"),
    dataFile("context.json"),
  ]);
  const run = data.runs.find(
    (r: { mode: string; trial: number }) => r.mode === "full" && r.trial === 3,
  );
  if (
    !run ||
    run.response_sha256 !== context.response_sha256 ||
    context.findings.length !== titles.length
  )
    throw Error("The source excerpts do not match this run.");
  return {
    ...run,
    ...data.manifest.arms.full,
    draft: data.protocol.draft,
    findings: context.findings,
  };
}
function writeReview(run: Audit, notes: Notes, added: Added[], saved: boolean) {
  const lines = [
    "OUTSIDE THE LINE   /   HUDSON TUNNEL PROJECT",
    "Handover review · May 2021 record",
    saved
      ? "Simulated draft · recorded full-context trial 3"
      : "User draft · " + run.mode,
    "Review aid only. Confirm applicability and all outstanding actions with the project team.",
    "",
    run.model +
      " · " +
      run.pages.length +
      " text pages · " +
      run.maps.length +
      " maps · " +
      run.tokens +
      " input tokens",
    "Response SHA-256 " + run.response_sha256,
    "",
    "ACCEPTED CHANGES",
  ];
  for (const [letter, line] of Object.entries(run.draft)) {
    const selected = run.findings.flatMap((r, i) =>
      r.paragraph === letter && notes[i]?.action === "Accepted"
        ? [r.correction + " [" + (notes[i]?.page || r.page) + "]"]
        : [],
    );
    const manual = added
      .filter((a) => a.paragraph === letter)
      .map((a) => a.text + " [" + a.source + " · reviewer]");
    if (selected.length + manual.length)
      lines.push(
        "",
        letter + " · " + line,
        ...[...selected, ...manual].map((s) => "+ " + s),
      );
  }
  if (
    !added.length &&
    !Object.values(notes).some((n) => n.action === "Accepted")
  )
    lines.push("No changes accepted.");
  lines.push(
    "",
    "ORIGINAL DRAFT",
    ...Object.entries(run.draft).map(([id, line]) => id + " · " + line),
    "",
    "DECISION LOG",
  );
  run.findings.forEach((r, i) => {
    const c = notes[i];
    lines.push(
      "",
      (c?.action || "Pending") + " · " + r.paragraph + " · " + r.correction,
      r.reason,
      "Cited by Savant · " + r.citation + " · " + r.quote,
      "Source check · " +
        (r.page
          ? "exact quote on " + r.page
          : c?.page
            ? "reviewer selected " +
              c.page +
              (r.repair?.status === "normalized"
                ? " · PDF formatting repaired · " + r.repair.span
                : "")
            : "unverified"),
    );
  });
  lines.push(
    "",
    "REVIEWER ADDITIONS",
    ...added.map((a) => a.paragraph + " · " + a.source + " · " + a.text),
    "",
    "SOURCE DOCUMENTS",
    ...docs.map((d) => d.id + " · " + d.title + " · " + d.url),
  );
  download("handover-review.txt", lines.join("\r\n"));
}

export function Desk({
  visible,
  focus,
  local,
  canRun,
  otherBusy,
  busy,
  onBusy,
  compare,
  openSources,
}: {
  visible: boolean;
  focus: number;
  local: string[];
  canRun: boolean;
  otherBusy: boolean;
  busy: boolean;
  onBusy: (b: boolean) => void;
  compare: () => void;
  openSources: () => void;
}) {
  const [record, setRecord] = useState<Audit>();
  const [live, setLive] = useState<Audit>();
  const [view, switchTo] = useState<"saved" | "edit" | "live">("saved");
  const [draft, edit] = useState("");
  const [mode, setMode] = useState("full");
  const [err, error] = useState("");
  const [issue, problem] = useState("");
  const [at, select] = useState(5);
  const [decisions, choose] = useState<Record<string, Notes>>({});
  const [extras, add] = useState<Record<string, Added[]>>({});
  const [elapsed, tick] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const saved = view === "saved",
    run = saved ? record : live;
  const key = saved ? "saved" : "live";
  const notes = decisions[key] || {},
    added = extras[key] || [];
  useEffect(() => {
    loadReview()
      .then((r) => {
        setRecord(r);
        edit(Object.values(r.draft).join("\n\n"));
      })
      .catch((e) => problem(String(e)));
  }, []);
  useEffect(() => {
    if (visible && focus >= 0) {
      switchTo("saved");
      select(focus);
    }
  }, [visible, focus]);
  useEffect(() => {
    if (busy) {
      const start = Date.now();
      tick(0);
      const id = setInterval(
        () => tick(Math.floor((Date.now() - start) / 1000)),
        1000,
      );
      return () => clearInterval(id);
    }
  }, [busy]);
  useEffect(() => {
    panel.current?.scrollTo(0, 0);
  }, [at, view, visible]);
  async function submit() {
    onBusy(true);
    error("");
    try {
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft, mode }),
      });
      const body = await res.json();
      if (!res.ok)
        throw Error(
          typeof body.detail === "string"
            ? body.detail
            : "Please check the draft and retry.",
        );
      setLive(body);
      select(0);
      choose((prev) => ({ ...prev, live: {} }));
      add((prev) => ({ ...prev, live: [] }));
      switchTo("live");
    } catch (e) {
      error(String(e));
    } finally {
      onBusy(false);
    }
  }
  if (!visible) return null;
  if (!record)
    return (
      <div className="deskWait" role="status">
        {issue || "Loading recorded evidence…"}
      </div>
    );
  const rows = run?.findings || [];
  const ids = saved ? order : rows.map((_, i) => i);
  const idx = ids.includes(at) ? at : ids[0];
  const item = rows[idx],
    choice = notes[idx] || {};
  const page = item?.page || choice.page;
  const label = (i: number) => (saved ? titles[i] : rows[i].correction);
  const complete = Object.values(notes).filter((c) => c.action).length;
  function update(choice: Choice) {
    choose((prev) => ({ ...prev, [key]: { ...notes, [idx]: choice } }));
  }
  const step = (delta: number) =>
    select(ids[(ids.indexOf(idx) + delta + ids.length) % ids.length]);
  return (
    <div className="desk">
      <div className="deskTop">
        <div>
          <div className="kicker">
            <b />{" "}
            {view === "edit"
              ? "NEW REQUEST"
              : saved
                ? "RECORDED · FULL RECORD · TRIAL 3"
                : "LIVE RESULT · " + run?.mode.toUpperCase()}
          </div>
          <h2>Handover audit</h2>
        </div>
        <div className="deskTools">
          {view !== "saved" && (
            <button
              onClick={() => {
                select(5);
                switchTo("saved");
              }}
            >
              Recorded audit
            </button>
          )}
          {live && view !== "live" && (
            <button
              onClick={() => {
                select(0);
                switchTo("live");
              }}
            >
              Live result
            </button>
          )}
          {!standalone && view !== "edit" && (
            <button onClick={() => switchTo("edit")}>
              <FilePlus2 size={15} />
              {busy ? "Running…" : "New audit"}
            </button>
          )}
          {run && view !== "edit" && (
            <button
              className="ink"
              onClick={() => writeReview(run, notes, added, saved)}
            >
              <FileDown size={16} />
              Export review
            </button>
          )}
        </div>
      </div>
      {view === "edit" ? (
        <div className="compose">
          <h3>Check a Hudson Tunnel handover</h3>
          <p>
            Use one paragraph per work package. Include the site and
            construction choices. Savant will return an open list of corrections
            against the May 2021 documents.
          </p>
          <textarea
            aria-label="Handover text"
            value={draft}
            maxLength={12000}
            disabled={busy}
            onChange={(e) => edit(e.target.value)}
          />
          <div className="between">
            <button
              className="link"
              disabled={busy}
              onClick={() => edit(Object.values(record.draft).join("\n\n"))}
            >
              Restore example
            </button>
            <select
              value={mode}
              aria-label="Audit evidence"
              onChange={(e) => setMode(e.target.value)}
              disabled={busy}
            >
              <option value="full">All prepared pages</option>
              <option value="retrieval">BM25 · 5 pages per paragraph</option>
            </select>
          </div>
          {canRun ? (
            <p>
              One request sends the selected evidence, three route maps and this
              draft to SubQ. Remove personal and confidential details first. API
              charges may apply.{" "}
              {live && "A completed run replaces the last live result."}
            </p>
          ) : (
            <p>
              Live review needs a server key and all five PDFs.{" "}
              <button className="link" onClick={openSources}>
                Check sources
              </button>
            </p>
          )}
          <button
            disabled={!draft.trim() || busy || !canRun || otherBusy}
            className="primary"
            onClick={submit}
          >
            {busy ? (
              <>
                <LoaderCircle size={16} className="spin" /> Reviewing ·{" "}
                {elapsed}s
              </>
            ) : (
              "Send to Savant"
            )}
          </button>
          {busy && (
            <p role="status">
              The pilot took 2–4 minutes. You can close this panel while you
              wait. Keep the app tab open.
            </p>
          )}
          {err && <p role="alert">{err}</p>}
        </div>
      ) : (
        run && (
          <>
            <div className="runline">
              <span>
                <b>{run.model}</b> · {run.tokens.toLocaleString("en-US")} input
                tokens
              </span>
              <span>
                {run.pages.length} pages + {run.maps.length} maps ·{" "}
                {run.seconds}s
              </span>
              <button onClick={compare}>
                <Scale size={15} />
                Compare all six trials
              </button>
            </div>
            {!item ? (
              <div className="deskWait">
                Savant returned no findings. Check the original record before
                relying on this result.
              </div>
            ) : (
              <div className="split">
                <section className="inbox">
                  <div className="inboxHead">
                    <b>{rows.length} findings</b>
                    <small aria-live="polite">{complete} reviewed</small>
                  </div>
                  <div className="reviewMeter">
                    <i
                      style={{ width: (100 * complete) / rows.length + "%" }}
                    />
                  </div>
                  <div className="queue">
                    {ids.map((i) => (
                      <button
                        key={i}
                        aria-pressed={idx === i}
                        onClick={() => select(i)}
                      >
                        {notes[i]?.action === "Accepted" ? (
                          <Check size={16} color="#087259" />
                        ) : notes[i]?.action ? (
                          <Minus size={16} />
                        ) : !rows[i].page && !notes[i]?.page ? (
                          <CircleAlert size={16} color="#b5551a" />
                        ) : (
                          <Circle size={13} />
                        )}
                        <span>{label(i)}</span>
                        <small>{rows[i].paragraph}</small>
                      </button>
                    ))}
                  </div>
                  <select
                    aria-label="Select finding"
                    value={idx}
                    onChange={(e) => select(+e.target.value)}
                  >
                    {ids.map((i) => (
                      <option key={i} value={i}>
                        {notes[i]?.action ? "✓ " : ""}
                        {label(i)}
                      </option>
                    ))}
                  </select>
                  <div className="extrasCount" aria-live="polite">
                    {added.length} reviewer additions
                  </div>
                </section>
                <section className="inspector">
                  <div ref={panel} className="paperScroll" key={key + idx}>
                    <div className="between">
                      <span className="kicker">
                        FINDING {ids.indexOf(idx) + 1} / {rows.length} · DRAFT{" "}
                        {item.paragraph}
                      </span>
                      <div className="stepper">
                        <button
                          aria-label="Previous finding"
                          onClick={() => step(-1)}
                        >
                          <ChevronLeft size={18} />
                        </button>
                        <button
                          aria-label="Next finding"
                          onClick={() => step(1)}
                        >
                          <ChevronRight size={18} />
                        </button>
                      </div>
                    </div>
                    <h3>{saved ? label(idx) : "Recommended change"}</h3>
                    <p className="fix">
                      {saved
                        ? item.correction.replace(/^[A-Z] \([^)]+\): /, "")
                        : item.correction}
                    </p>
                    <details className="inspectDraft">
                      <summary>Draft wording and Savant’s reasoning</summary>
                      <p>
                        {run.draft[item.paragraph] ||
                          "Paragraph reference unavailable."}
                      </p>
                      <b>Reason</b>
                      <p>{item.reason}</p>
                    </details>
                    {!item.page && (
                      <div className="badCite">
                        <b>Check the citation · {item.citation || "No page"}</b>
                        <p>
                          Savant’s quote failed the original page check. Compare
                          the supplied pages before accepting.
                          {item.repair?.status === "normalized" &&
                            " One passage matches after PDF formatting cleanup."}
                          {item.repair?.status === "relocated" &&
                            " One exact match was found on another page."}
                          {item.repair?.status === "ambiguous" &&
                            " Multiple matches found. Check the surrounding evidence."}
                        </p>
                        <blockquote>{item.quote}</blockquote>
                        {Object.entries(item.alternatives).map(([k, text]) => (
                          <div className="alt" key={k}>
                            <Citation page={k} local={local} />
                            <p>
                              …
                              {highlight(text, item.repair?.span ?? item.quote)}
                              …
                            </p>
                            <button
                              className="link"
                              aria-pressed={choice.page === k}
                              onClick={() => update({ page: k })}
                            >
                              {choice.page === k ? "Selected" : "Use this page"}
                            </button>
                          </div>
                        ))}
                        {!Object.keys(item.alternatives).length && (
                          <p>
                            No alternate match. Leave this open or set it aside.
                          </p>
                        )}
                      </div>
                    )}
                    {item.page && (
                      <div className="sourcePaper">
                        <div className="between">
                          <Citation page={item.page} local={local} />
                          <span>
                            <Check size={13} />
                            Exact quote
                          </span>
                        </div>
                        <blockquote>
                          {highlight(item.excerpt, item.quote)}
                        </blockquote>
                      </div>
                    )}
                    {item.nearby.length > 0 && item.page && (
                      <details className="near">
                        <summary>
                          <BookOpen size={16} />
                          Read {item.nearby.length} nearby clauses{" "}
                          <ChevronRight size={15} />
                        </summary>
                        <p>
                          These sentences follow the cited passage and contain
                          “will”, “must” or “shall”. Check relevance and
                          duplication before adding one.
                        </p>
                        {item.nearby.map((s, i) => {
                          const exists = added.some(
                            (a) => a.source === item.page && a.text === s,
                          );
                          return (
                            <div key={i}>
                              <p>{s}</p>
                              <button
                                aria-pressed={exists}
                                className="link"
                                onClick={() =>
                                  add({
                                    ...extras,
                                    [key]: exists
                                      ? added.filter(
                                          (a) =>
                                            a.source !== item.page ||
                                            a.text !== s,
                                        )
                                      : [
                                          ...added,
                                          {
                                            paragraph: item.paragraph,
                                            source: item.page!,
                                            text: s,
                                          },
                                        ],
                                  })
                                }
                              >
                                {exists ? (
                                  <>
                                    <Check size={15} />
                                    Added by reviewer · Undo
                                  </>
                                ) : (
                                  <>
                                    <Plus size={15} />
                                    Add clause to review
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </details>
                    )}
                    <p className="caveat">
                      Check applicability before accepting. Export keeps this{" "}
                      {saved ? "recorded" : "live"} audit separate from the map
                      draft.
                    </p>
                  </div>
                  <div className="decisionBar">
                    {choice.action ? (
                      <>
                        <b role="status">{choice.action}</b>
                        <button onClick={() => update({ page: choice.page })}>
                          <Undo2 size={14} />
                          Undo
                        </button>
                        <button className="take" onClick={() => step(1)}>
                          Next finding <ChevronRight size={15} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() =>
                            update({ ...choice, action: "Set aside" })
                          }
                        >
                          Set aside
                        </button>
                        <button
                          className="take"
                          disabled={!page || !run.draft[item.paragraph]}
                          onClick={() =>
                            update({ ...choice, action: "Accepted" })
                          }
                        >
                          <Check size={16} />
                          Accept change
                        </button>
                      </>
                    )}
                  </div>
                </section>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
