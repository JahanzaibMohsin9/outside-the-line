import { Change } from "./Change";
import { Inbox } from "./Inbox";
import { Impact } from "./Impact";
import { Desk } from "./Desk";
import { asset, dataFile, standalone } from "./assets";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";
import {
  Map as MapIcon,
  GitCompare,
  Files,
  FlaskConical,
  Download,
  RotateCcw,
  ChevronRight,
  ChevronDown,
  Check,
  AlertTriangle,
  CircleDashed,
  ScanLine,
  MessagesSquare,
  X,
  ArrowUpRight,
  BookOpen,
  Sparkles,
  FileText,
  Info,
  LoaderCircle,
  ChevronLeft,
} from "lucide-react";
import { checks, initial, docs, draft, exportPlan, download } from "./model";
import { SiteMap } from "./Map";
import { Replay, type Snapshot } from "./Replay";

type Status = {
  originals: string[];
  supplied: number;
  key: boolean;
  files: Record<string, number>;
  cases: { id: string; synthetic_scenario: string }[];
  chars: number;
};
type Result = {
  id: string;
  verdict: string;
  reason: string;
  citation: string;
  quote: string;
  verified: boolean;
  expected?: string;
};
type Run = {
  metrics: { macro_f1: number; matched: number; correct_with_match: number };
  mode: string;
  tokens: number;
  seconds: number;
  results: Result[];
  source: string;
};
type FieldRun = {
  precision: number;
  recall: number;
  f1: number;
  trace_matches: number;
  hits: number;
  misses: number;
  false_alarms: number;
  duplicates: number;
  tokens: number;
  seconds: number;
  findings: { id: string; rule: string; reason: string }[];
  expected: Record<string, string>;
};
const tabs = [
  ["map", "Plan review", MapIcon],
  ["change", "Change test", GitCompare],
  ["desk", "Savant audit", ScanLine],
  ["inbox", "Callbacks", MessagesSquare],
  ["sources", "Sources", Files],
  ["bench", "Benchmark", FlaskConical],
] as const;
function App() {
  const [snapshot, record] = useState<Snapshot>();
  const [p, set] = useState(initial);
  const [modal, show] = useState("");
  const [status, update] = useState<Status>();
  const [discovering, setDiscovering] = useState(false);
  const [focusFinding, focus] = useState(-1);
  const [task, work] = useState("");
  const busy = discovering ? "discovery" : task;
  const [error, fail] = useState("");
  const [runs, save] = useState<Run[]>([]);
  const [fieldMode, switchTest] = useState(true);
  const [fieldResult, score] = useState<FieldRun>();
  const [audit, setAudit] = useState<Run>();
  const version = useRef(0);
  const [question, ask] = useState<string | null>(null);
  const [selected, pick] = useState(0);
  const [usePdfs, choose] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  const rules = checks(p);
  const active = rules.find((r) => r.id === modal);
  const gaps = rules.filter((r) => ["Missing", "Review"].includes(r.status));
  const full = docs.every((d) => status?.files[d.id] === d.pages);
  const anyPdf = Object.keys(status?.files || {}).length > 0;
  async function refresh() {
    const res = await fetch("/api/status");
    if (!res.ok) throw Error("Server unavailable");
    update(await res.json());
  }
  useEffect(() => {
    dataFile("replay.json")
      .then((d) => {
        if (d?.runs?.length) {
          record(d);
          if (["#blind", "#cross"].includes(location.hash)) show("replay");
          if (location.hash === "#audit") show("desk");
          if (location.hash === "#impact") show("impact");
          if (location.hash === "#change") show("change");
          if (location.hash === "#inbox") show("inbox");
        }
      })
      .catch(() => {});
    if (!standalone)
      refresh().catch(() =>
        fail("Start the local API with npm start to use live checks."),
      );
  }, []);
  useEffect(() => {
    function openBlind() {
      if (["#blind", "#cross"].includes(location.hash) && snapshot)
        show("replay");
      if (location.hash === "#audit") show("desk");
      if (location.hash === "#impact") show("impact");
      if (location.hash === "#change") show("change");
      if (location.hash === "#inbox") show("inbox");
    }
    window.addEventListener("hashchange", openBlind);
    return () => window.removeEventListener("hashchange", openBlind);
  }, [snapshot]);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [modal]);
  function navigate(id: string) {
    if (id === "desk") focus(-1);
    if (standalone && id === "bench") id = "cross";
    const hash =
      id === "change"
        ? "#change"
        : id === "inbox"
          ? "#inbox"
          : id === "impact"
            ? "#impact"
            : id === "cross"
              ? "#cross"
              : id === "desk"
                ? "#audit"
                : id === "blind"
                  ? "#blind"
                  : "";
    if (location.hash !== hash)
      history.replaceState(
        null,
        "",
        location.pathname + location.search + hash,
      );
    show(id === "map" ? "" : id === "blind" || id === "cross" ? "replay" : id);
    fail("");
  }
  function modify(next: typeof p) {
    version.current++;
    set(next);
    setAudit(undefined);
    ask(null);
  }
  async function field() {
    work("field");
    fail("");
    score(undefined);
    try {
      const response = await fetch("/api/field", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw Error(data.detail);
      score(data);
    } catch (e) {
      fail(String(e));
    } finally {
      work("");
    }
  }
  async function upload(id: string, file?: File) {
    work("files");
    fail("");
    try {
      const data = new FormData();
      if (file) data.append("file", file);
      const resp = await fetch("/api/doc/" + id, {
        method: file ? "POST" : "DELETE",
        body: file ? data : undefined,
      });
      if (!resp.ok) throw Error((await resp.json()).detail);
      await refresh();
      choose(true);
      save([]);
      setAudit(undefined);
    } catch (e) {
      fail(String(e));
    } finally {
      work("");
    }
  }
  async function run(test: boolean) {
    const submitted = version.current;
    work(test ? "bench" : "audit");
    fail("");
    if (test) save([]);
    else setAudit(undefined);
    try {
      for (const mode of test ? ["decision", "retrieval", "full"] : ["full"]) {
        work(test ? "bench-" + mode : "audit");
        const resp = await fetch("/api/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            pdfs: usePdfs && full,
            benchmark: test,
            scenario: test ? "" : (question ?? draft(p)),
          }),
        });
        const obj = await resp.json();
        if (!resp.ok)
          throw Error(
            typeof obj.detail === "string"
              ? obj.detail
              : "Invalid request. Check the plan text and try again.",
          );
        if (test) save((old) => [...old, obj]);
        else if (version.current === submitted) setAudit(obj);
      }
    } catch (e) {
      fail(String(e));
    } finally {
      work("");
    }
  }
  const liveOptions = (
    <>
      <div className="sourceChoice">
        <b>Evidence</b>
        <select
          aria-label="Evidence"
          disabled={!!busy}
          value={usePdfs && full ? "pdf" : "notes"}
          onChange={(e) => {
            choose(e.target.value === "pdf");
            setAudit(undefined);
            save([]);
          }}
        >
          <option value="notes">Curated notes · demo</option>
          <option disabled={!full} value="pdf">
            All five PDFs · {status?.supplied ?? 0} text pages
          </option>
        </select>
      </div>
      {!full && (
        <p className="fine">
          For the long-context run,{" "}
          <button className="link" onClick={() => navigate("sources")}>
            load the five source PDFs
          </button>
          . The notes test connectivity only.
        </p>
      )}
      {!status?.key && (
        <div className="notice">
          <Info size={17} />
          <span>
            <b>Savant is disconnected.</b> Set SUBQ_API_KEY in the server’s .env
            file, then refresh this page. Map controls work offline.
          </span>
        </div>
      )}
      {status?.key && (
        <p className="fine">
          Run sends the selected evidence and scenario to SubQ. Use only
          material cleared for submission. API charges may apply.
        </p>
      )}
    </>
  );
  return (
    <>
      <header>
        <div className="brand">
          <img src={asset("mark.svg")} alt="" />
          Outside the Line
        </div>
        <button className="project" onClick={() => navigate("about")}>
          Hudson Tunnel Project <ChevronDown size={15} />
        </button>
        <nav>
          {tabs.map(([key, label, Icon]) => (
            <button
              key={key}
              className={
                modal === key ||
                (modal === "replay" && key === "bench") ||
                (key === "map" &&
                  ![
                    "bench",
                    "sources",
                    "desk",
                    "replay",
                    "inbox",
                    "change",
                  ].includes(modal))
                  ? "selected"
                  : ""
              }
              onClick={() => navigate(key)}
            >
              <Icon size={16} />
              {key === "desk" && discovering ? "Running…" : label}
            </button>
          ))}
        </nav>
        <button
          className="export"
          title="Export checklist"
          onClick={() => exportPlan(p)}
        >
          <Download size={16} />
          <span>Export checklist</span>
        </button>
      </header>
      <main>
        <aside>
          <div className="controls">
            <div className="kicker">
              <b /> HOBOKEN, NJ <span> / </span> MAY 2021
            </div>
            <div className="between">
              <h1>Plan review</h1>
              <button
                className="reset"
                title="Reset plan"
                onClick={() => modify(initial)}
              >
                <RotateCcw size={14} />
                Reset
              </button>
            </div>
            <p className="intro">
              {p.radius === 200 && !p.tea
                ? "Three buildings sit outside the 200 ft zone. Does the draft protect them?"
                : "Test how a change to the draft affects site commitments."}
            </p>
            <div className="setting">
              <div className="between">
                <label htmlFor="radius">Monitoring radius</label>
                <output>{p.radius} ft</output>
              </div>
              <input
                id="radius"
                type="range"
                min={100}
                max={400}
                step={10}
                value={p.radius}
                aria-valuetext={p.radius + " feet"}
                onChange={(e) => modify({ ...p, radius: +e.target.value })}
                style={{
                  background: `linear-gradient(to right, #345aed ${(p.radius - 100) / 3}%,#e5e9f0 0)`,
                }}
              />
              <div className="between fine mono">
                <span>100 ft</span>
                <span>400 ft</span>
              </div>
            </div>
            <div className="setting">
              Haul route
              <div className="segments">
                {[1, 2, 3].map((n) => (
                  <button
                    aria-pressed={p.route === n}
                    className={p.route === n ? "chosen" : ""}
                    key={n}
                    onClick={() => modify({ ...p, route: n })}
                  >
                    Route {n}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="findings">
            <div className="between">
              <h2>Commitments</h2>
              <div
                className={"count " + (!gaps.length ? "done" : "")}
                aria-live="polite"
              >
                {gaps.length ? gaps.length + " to resolve" : "All included"}
              </div>
            </div>
            {rules.map((r) => (
              <button
                aria-label={r.name + " · " + r.status}
                className={"row " + r.status}
                key={r.id}
                onClick={() => navigate(r.id)}
              >
                <span className="stateIcon">
                  {r.status === "Included" ? (
                    <Check size={15} strokeWidth={2.8} />
                  ) : r.status === "Inactive" ? (
                    <CircleDashed size={17} />
                  ) : (
                    <AlertTriangle size={16} />
                  )}
                </span>
                <span>
                  <strong>{r.name}</strong>
                  <small>{r.detail}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
          <div className="foot">
            {snapshot && (
              <button className="replayLink" onClick={() => navigate("replay")}>
                <FlaskConical size={16} />
                Replay Savant results
                <ChevronRight size={15} />
              </button>
            )}
            <button
              className="primary deskLaunch"
              onClick={() => navigate("desk")}
            >
              <Sparkles size={17} />
              {discovering ? "View audit progress" : "Inspect Savant’s audit"}
              <ChevronRight size={16} />
            </button>
            <div className="deskHint">
              Recorded · 418 pages · 3 maps · 1 request
            </div>
            {!standalone && (
              <button
                className="link mapLive"
                onClick={() => navigate("audit")}
              >
                Check the current map draft
              </button>
            )}
            <button className="footnote" onClick={() => navigate("about")}>
              <Info size={13} />
              Simulated draft · Local rules
            </button>
          </div>
        </aside>
        <SiteMap plan={p} open={navigate} />
      </main>
      <dialog
        ref={dialog}
        onCancel={() => navigate("map")}
        onClick={(e) => {
          if (e.target === dialog.current) navigate("map");
        }}
        aria-label={
          modal === "change"
            ? "Blind change test"
            : modal === "inbox"
              ? "Community callbacks"
              : modal === "desk"
                ? "Handover audit"
                : "Project details"
        }
        className={
          modal === "change"
            ? "changeDialog"
            : modal === "inbox"
              ? "inboxDialog"
              : modal === "impact"
                ? "impactDialog"
                : modal === "desk"
                  ? "deskDialog"
                  : modal === "bench" || modal === "replay"
                    ? "wide"
                    : ""
        }
      >
        <article>
          <button
            className="close"
            aria-label="Close"
            onClick={() => navigate("map")}
          >
            <X size={19} />
          </button>
          <Desk
            visible={modal === "desk"}
            focus={focusFinding}
            local={status?.originals || []}
            canRun={!!status?.key && full}
            busy={discovering}
            onBusy={setDiscovering}
            otherBusy={!!task}
            openSources={() => navigate("sources")}
            compare={() => navigate("blind")}
          />
          {modal === "change" && <Change local={status?.originals || []} />}
          {modal === "inbox" && <Inbox local={status?.originals || []} />}
          {modal === "impact" && (
            <Impact
              local={status?.originals || []}
              apply={(route) => {
                modify({ ...p, route });
                navigate("map");
              }}
            />
          )}
          {modal === "replay" && snapshot && (
            <Replay
              snapshot={snapshot}
              start={p.route === 3 ? (p.junction ? 5 : 4) : p.tea ? 1 : 0}
              local={status?.originals || []}
            />
          )}
          {active && (
            <>
              <div className="kicker">
                COMMITMENT · {active.status.toUpperCase()}
              </div>
              <h2>{active.name}</h2>
              <p>{active.why}</p>
              <div className="summary">
                <b>
                  Draft · Route {p.route} · {p.radius} ft
                </b>
                <p>
                  {!active.needed
                    ? "The selected route does not trigger this commitment."
                    : active.status === "Included"
                      ? "Included in the draft checklist."
                      : active.fix}
                </p>
              </div>
              <button
                className="recordLink"
                onClick={() => {
                  navigate("desk");
                  focus(active.id === "tea" ? 5 : active.id === "park" ? 0 : 1);
                }}
              >
                <ScanLine size={17} />
                <span>
                  Inspect Savant’s finding
                  <small>Recorded Route 3 audit · Separate draft</small>
                </span>
                <ChevronRight size={15} />
              </button>
              <h3>Source evidence</h3>
              {active.sources.map(([id, n, label]) => (
                <a
                  className="doc"
                  key={id}
                  href={
                    (status?.originals?.includes(String(id))
                      ? "/api/original/" + id
                      : docs.find((d) => d.id === id)?.url) +
                    "#page=" +
                    n
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  <BookOpen size={17} />
                  <span>
                    <b>{label}</b>
                    <small>
                      {docs.find((d) => d.id === id)?.title} · PDF p. {n}
                    </small>
                  </span>
                  <ArrowUpRight size={16} />
                </a>
              ))}
              {active.needed && (
                <button
                  className="primary"
                  onClick={() => {
                    modify({
                      ...p,
                      [active.id]: !p[active.id as keyof typeof p],
                    });
                    navigate("map");
                  }}
                >
                  {p[active.id as keyof typeof p]
                    ? "Remove from draft"
                    : "Add to checklist"}
                </button>
              )}
            </>
          )}
          {modal === "about" && (
            <>
              <div className="kicker">HOBOKEN · NEW JERSEY</div>
              <h2>Hudson Tunnel Project</h2>
              <p>
                This is a simulation of a construction handover using the May
                2021 federal decision. It checks three specific commitments. No
                actual omission by the project team is alleged.
              </p>
              <p>
                The street map uses OpenStreetMap data. The tunnel alignment,
                traffic paths, highlights and radius are illustrative. The
                approximate 260 ft distance comes from the written record. Do
                not use the map for measurements or field decisions.
              </p>
              <p>
                Map changes use local rules. The separate handover audit opens a
                recorded Savant 1.4 response with the actual draft, quotes and
                reviews. Changes to the map do not rewrite that record.
              </p>
              <button className="primary" onClick={() => navigate("sources")}>
                View source documents
              </button>
            </>
          )}
          {modal === "sources" && (
            <>
              <div className="kicker">SOURCE LIBRARY · MAY 2021</div>
              <h2>Project documents</h2>
              {standalone ? (
                <p>
                  The recorded audit used five May 2021 PDFs, 418 prepared text
                  pages and three route maps. Evidence excerpts are included
                  here. Links open the original documents online. Use the local
                  server for new audits.
                </p>
              ) : (
                <>
                  <p>
                    Use the May 2021 PDFs. Preparation skips signature pages
                    34–35 in the decision and pages 1–18 and italic text in
                    Chapter 28. Check for personal data before sending. Original
                    links open the local copies when available.
                  </p>
                  <div className="summary">
                    {Object.keys(status?.files || {}).length} of 5 documents
                    loaded · {status?.supplied || 0} text pages ·{" "}
                    {status?.chars?.toLocaleString() || 0} characters
                  </div>
                </>
              )}
              {docs.map((d) => (
                <div className="doc" key={d.id}>
                  <FileText size={18} />
                  <span>
                    <a
                      href={
                        status?.originals?.includes(d.id)
                          ? "/api/original/" + d.id
                          : d.url
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      <b>{d.title}</b> ↗
                    </a>
                    <small>
                      {d.id} · {d.pages} pages{" "}
                      {status?.files[d.id] ? "· Loaded" : ""}
                    </small>
                  </span>
                  {standalone ? null : status?.files[d.id] ? (
                    <button
                      disabled={!!busy}
                      className="link"
                      onClick={() => upload(d.id)}
                    >
                      Remove
                    </button>
                  ) : (
                    <label className="upload">
                      Attach
                      <input
                        type="file"
                        accept=".pdf"
                        disabled={!!busy}
                        onChange={(e) => {
                          upload(d.id, e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
              ))}
              {busy === "files" && <p>Reading pages…</p>}
              <p className="fine">
                If the links are unavailable, try the{" "}
                <a
                  href="https://cdxapps.epa.gov/cdx-enepa-II/public/action/eis/details?eisId=331681"
                  target="_blank"
                  rel="noreferrer"
                >
                  EPA archive ↗
                </a>
                . {anyPdf && "Only the complete set is used for full runs."}
              </p>
              <button className="primary" onClick={() => navigate("desk")}>
                Open Savant audit
              </button>
            </>
          )}
          {modal === "audit" && (
            <>
              <div className="kicker">SUBQ SAVANT 1.4</div>
              <h2>Review with Savant</h2>
              <p>Check the current draft or describe your own scenario.</p>
              <textarea
                aria-label="Draft scenario"
                value={question ?? draft(p)}
                disabled={!!busy}
                maxLength={5000}
                onChange={(e) => {
                  ask(e.target.value);
                  setAudit(undefined);
                }}
              />
              {liveOptions}
              <button
                className="primary"
                disabled={
                  !status?.key || !!busy || !(question ?? draft(p)).trim()
                }
                onClick={() => run(false)}
              >
                {busy === "audit" ? (
                  <LoaderCircle className="spin" />
                ) : (
                  <ScanLine size={18} />
                )}
                Run review
              </button>
              {audit && (
                <>
                  <h3>
                    {audit.source} · {audit.tokens.toLocaleString()} input
                    tokens · {audit.seconds}s
                  </h3>
                  {audit.results.map((r) => (
                    <Finding r={r} key={r.id} />
                  ))}
                </>
              )}
            </>
          )}
          {modal === "bench" && (
            <>
              <div className="kicker">EVALUATION · SUBQ SAVANT 1.4</div>
              <h2>Benchmark</h2>
              {snapshot && (
                <button
                  className="replayLink"
                  onClick={() => navigate("cross")}
                >
                  Cross-document challenge · 4 methods{" "}
                  <ChevronRight size={16} />
                </button>
              )}
              {snapshot && (
                <button
                  className="replayLink"
                  onClick={() => navigate("replay")}
                >
                  Replay the PDF comparison <ChevronRight size={16} />
                </button>
              )}
              <div className="segments">
                <button
                  className={fieldMode ? "chosen" : ""}
                  onClick={() => {
                    switchTest(true);
                    fail("");
                  }}
                >
                  Archive audit
                </button>
                <button
                  className={!fieldMode ? "chosen" : ""}
                  onClick={() => {
                    switchTest(false);
                    fail("");
                  }}
                >
                  16 case comparison
                </button>
              </div>
              {fieldMode ? (
                <>
                  <p>
                    Find missing commitments across 1,440 fictional handovers.
                    Each package links to a site and a ticket. One Savant
                    request receives all six registers, including superseded
                    work and unsigned proposals.
                  </p>
                  {snapshot?.archive && (
                    <div className="notice">
                      <Info size={16} />
                      Recorded test · Savant found {snapshot.archive.hits}/12
                      omissions. The local join found{" "}
                      {snapshot.archive.join_hits}/12. An empty model response
                      cannot establish complete coverage.
                    </div>
                  )}
                  <div className="summary">
                    <b>8,640 records · 3 rules · 1 request</b>
                    <p>
                      This synthetic stress test uses the monitoring and
                      crossing rules. The local scorer matches each reported
                      package and missing rule against a separate answer key.
                    </p>
                    <a className="link" href="/api/archive" download>
                      Download fictional archive
                    </a>
                  </div>
                  {!status?.key ? (
                    <div className="notice">
                      <Info size={16} />
                      Set SUBQ_API_KEY in the local .env file and refresh to run
                      Savant.
                    </div>
                  ) : (
                    <p className="fine">
                      Running sends the entire fictional archive to SubQ. API
                      charges may apply.
                    </p>
                  )}
                  <button
                    className="primary"
                    disabled={!status?.key || !!busy}
                    onClick={field}
                  >
                    {busy === "field" ? (
                      <>
                        <LoaderCircle className="spin" />
                        Auditing handovers…
                      </>
                    ) : (
                      "Run archive audit"
                    )}
                  </button>
                  {fieldResult && (
                    <>
                      <div className="scores">
                        {[
                          ["Found", fieldResult.hits],
                          ["Missed", fieldResult.misses],
                          ["False alarms", fieldResult.false_alarms],
                        ].map(([name, n]) => (
                          <div key={name}>
                            <b>{name}</b>
                            <strong>{n}</strong>
                          </div>
                        ))}
                      </div>
                      <p>
                        {fieldResult.tokens.toLocaleString()} input tokens ·{" "}
                        {fieldResult.seconds}s · {fieldResult.duplicates}{" "}
                        duplicate findings
                      </p>
                      <p>
                        Precision {fieldResult.precision} · Recall{" "}
                        {fieldResult.recall} · F1 {fieldResult.f1} ·{" "}
                        {fieldResult.trace_matches} correct results name the
                        site, ticket and route.
                      </p>
                      <button
                        className="link"
                        onClick={() =>
                          download(
                            "archive-run.json",
                            JSON.stringify(fieldResult, null, 2),
                          )
                        }
                      >
                        Download run and answer key
                      </button>
                      {fieldResult.findings.map((r, i) => (
                        <div className="summary" key={i}>
                          <b>
                            {r.id} · {r.rule} ·{" "}
                            {fieldResult.expected[r.id] === r.rule
                              ? "Match"
                              : "False alarm"}
                          </b>
                          <p>{r.reason}</p>
                        </div>
                      ))}
                    </>
                  )}
                </>
              ) : (
                <>
                  <p>
                    Compare the decision alone, BM25 keyword retrieval and all
                    evidence. Each method receives the same 16 simulated
                    scenarios in one request. Constant FLAG scores 8/16, PASS
                    6/16 and REVIEW 2/16.
                  </p>
                  {liveOptions}
                  <button
                    className="primary"
                    disabled={!status?.key || !!busy}
                    onClick={() => run(true)}
                  >
                    {busy.startsWith("bench") ? (
                      <>
                        <LoaderCircle className="spin" />
                        {busy.replace("bench-", "Running ")}…
                      </>
                    ) : (
                      "Run three comparisons"
                    )}
                  </button>
                  {runs.length > 0 && (
                    <>
                      <div className="scores">
                        {runs.map((t) => (
                          <div key={t.mode}>
                            <b>{t.mode}</b>
                            <strong>
                              {
                                t.results.filter(
                                  (r) => r.expected === r.verdict,
                                ).length
                              }
                              /16
                            </strong>
                            <small>
                              {t.source} · {t.tokens.toLocaleString()} tokens ·{" "}
                              {t.seconds}s
                            </small>
                            <small>
                              Macro F1 {t.metrics.macro_f1.toFixed(2)} ·{" "}
                              {t.metrics.correct_with_match} correct with
                              matched text
                            </small>
                          </div>
                        ))}
                      </div>
                      <button
                        className="link"
                        onClick={() =>
                          download(
                            "benchmark.json",
                            JSON.stringify(runs, null, 2),
                          )
                        }
                      >
                        Download run data
                      </button>
                    </>
                  )}
                  <div className="between">
                    <h3>Case {selected + 1} of 16</h3>
                    <div className="pages">
                      <button
                        aria-label="Previous case"
                        onClick={() => pick((selected + 15) % 16)}
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        aria-label="Next case"
                        onClick={() => pick((selected + 1) % 16)}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  </div>
                  <div className="summary">
                    {status?.cases[selected]?.synthetic_scenario ||
                      "Waiting for the local server."}
                  </div>
                  {runs.map((t) => (
                    <div key={t.mode}>
                      <h3>
                        {t.mode} · Expected {t.results[selected].expected}
                      </h3>
                      <Finding r={t.results[selected]} />
                    </div>
                  ))}
                </>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </article>
      </dialog>
    </>
  );
}
function Finding({ r }: { r: Result }) {
  return (
    <div className="summary">
      <b>{r.verdict}</b>
      <p>{r.reason}</p>
      <small>
        {r.citation} · {r.verified ? "Text match" : "Citation unverified"}
      </small>
      {r.quote && <p>“{r.quote}”</p>}
    </div>
  );
}
createRoot(document.querySelector("#root")!).render(<App />);
