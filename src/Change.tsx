import { Plate, type Sheet } from "./Impact";
import { useState, useEffect } from "react";
import {
  ArrowRight,
  FileDown,
  Check,
  ChevronRight,
  X,
  CircleMinus,
} from "lucide-react";
import { asset, dataFile } from "./assets";
import { PageLink } from "./Blind";
import { download, docs } from "./model";
import "./change.css";

type Row = {
  item: string;
  reason?: string;
  field: string;
  row: Record<string, string | number>;
};
type Score = {
  hits: Record<string, Row>;
  flags: Row[];
  controls: string[];
  misses: string[];
  locations: string[];
  embedded: string[];
  calls: number;
  unknown: number;
  incomplete: string[];
  tokens: number;
};
type Data = {
  truth: {
    traffic: Record<string, string>;
    replies: Record<
      string,
      Record<string, { start: number; end: number; text: string }>
    >;
    clauses: Record<string, { page: string; text: string; active: boolean }>;
    controls: Record<string, string>;
  };
  scores: Record<string, Score>;
  inventory: string[];
  controls: string[];
  notice: string;
  follow: string;
  matched: string;
  sha256: string;
  frozen: string;
};
const methods: Record<string, string> = {
  full: "Full record",
  bm25: "BM25",
  dense: "Dense · BGE",
  hybrid: "Hybrid + decision",
  adaptive: "Two-pass hybrid",
  split: "Split & merge",
  joint: "Full · clarified",
  specialist: "Three specialists",
  lexical: "BM25 · clarified",
  planned: "Two-pass · clarified",
};
const spots: Record<string, [number, number, string]> = {
  "7": [1034, 552, "19th & Willow"],
  "8": [1104, 567, "19th & Park"],
  "18": [1008, 986, "16th & Park"],
  "19": [905, 1103, "15th & Willow"],
};
const periods: Record<string, string> = {
  am_work: "6:30–7:30 AM",
  pm_work: "2:30–3:30 PM",
  pm_commute: "5–6 PM",
};
const topics: Record<string, string> = {
  "71": "Floodwall design",
  "77": "Traffic in Weehawken",
  "78": "Worker parking",
  "90": "Gateway apartments",
  "91": "Pedestrian crossings",
  "112": "Construction commitments",
  "113": "Truck routing",
};
const trials = [1, 2, 3];
const counts = (d: Data, method: string) =>
  trials.map((i) => d.scores[method + i]);
const total = (a: number[]) => a.reduce((v, n) => v + n, 0);
const hits = (s: Score) => Object.keys(s.hits).length;
const clean = (s: string) => s.replaceAll(String.fromCharCode(2), "-");
function label(id: string, d: Data) {
  if (id.startsWith("C:"))
    return "Comment " + id.slice(2) + " · " + topics[id.slice(2)];
  if (!id.includes("/")) return id;
  const [n, t] = id.split("/");
  return spots[n][2] + " · " + periods[t] + " · " + d.truth.traffic[id];
}
function proof(d: Data, id: string, s: Score) {
  if (id.includes("/"))
    return {
      text:
        "Map ID " +
        id.split("/")[0] +
        " · " +
        (d.truth.traffic[id] === "added"
          ? "Newly listed under Route 3 with off-site parking."
          : "No longer listed under Route 3 with off-site parking.") +
        " Compare the numeric summaries on pages 69 and 76 with the independently read symbols on pages 97 and 102.",
      pages: ["5A:69", "5A:76", "5A:97", "5A:102"],
    };
  if (id.startsWith("C:")) {
    const list = d.truth.replies[id.slice(2)],
      key = String(s.hits[id]?.row.passage ?? Object.keys(list)[0]),
      p = list[key];
    return {
      text: "Passage " + key + " · " + clean(p.text),
      pages: [...new Set(["28:" + p.start, "28:" + p.end])],
    };
  }
  const clause = d.truth.clauses[id];
  return { text: clean(clause.text), pages: [clause.page] };
}
function brief(d: Data, m: string, n: number) {
  const s = d.scores[m + n],
    lines = [
      "CHANGE H-03 / REVIEW COPY",
      d.notice,
      ...(s.incomplete.length
        ? [
            "Incomplete request · " +
              s.incomplete.join(", ") +
              " · input billed unknown",
          ]
        : []),
      "AFTERNOON REVIEW / 2:30–3:30 PM",
      "The same count hides a location change. Check 16th & Park and 15th & Willow instead of the two intersections on 19th. Clarify that the off-site parking scenario is separate from the truck route alone. Confirm shuttle arrangements.",
      docs[1].url + "#page=76",
      docs[4].url + "#page=98",
      docs[0].url + "#page=37",
      "Reference inventory · May 2021 study, before mitigation. Public replies require review, not automatic correction.",
      "Recorded Savant 1.4 / " +
        methods[m] +
        " / trial " +
        n +
        " / " +
        hits(s) +
        " of " +
        d.inventory.length +
        " supported",
    ];
  for (const id of d.inventory) {
    const evidence = proof(d, id, s);
    lines.push(
      "",
      (s.hits[id] ? "[MATCH] " : "[CHECK] ") + label(id, d),
      evidence.text,
      ...evidence.pages.map(
        (p) =>
          docs.find((doc) => doc.id === p.split(":")[0])?.url +
          "#page=" +
          p.split(":")[1],
      ),
    );
  }
  lines.push(
    "",
    "Unaccepted output rows",
    ...s.flags.map((x) => JSON.stringify(x.row)),
    "Controls triggered: " + (s.controls.join(", ") || "None"),
    "Protocol SHA-256 " +
      (["lexical", "planned"].includes(m)
        ? d.matched
        : ["joint", "specialist"].includes(m)
          ? d.follow
          : d.sha256),
  );
  download("H03-review-" + m + n + ".txt", lines.join("\n"));
}
function Symbols({ id }: { id: string }) {
  const [sheets, load] = useState<Sheet[]>([]),
    [problem, fail] = useState(false);
  useEffect(() => {
    dataFile("atlas.json")
      .then((v) => load(v.sheets))
      .catch(() => fail(true));
  }, []);
  return (
    <details>
      <summary>Inspect the withheld PDF symbols</summary>
      <p>
        The blue column marks this time window. Orange highlights dashed
        circles, which indicate adverse impacts before mitigation. Off-site
        parking extends the table beyond ID 15.
      </p>
      {problem ? (
        <p>Open the PDF links above to inspect both originals.</p>
      ) : (
        sheets
          .filter((s) => [97, 102].includes(s.page))
          .map((s) => (
            <div key={s.page}>
              <h4>
                Route {s.route} · PDF {s.page}
              </h4>
              <Plate sheet={s} slot={id.endsWith("am_work") ? 0 : 3} />
            </div>
          ))
      )}
    </details>
  );
}
function Shift({
  d,
  period,
  set,
}: {
  d: Data;
  period: string;
  set: (t: string) => void;
}) {
  return (
    <div className="chShift">
      <div className="chTimes">
        {Object.entries(periods).map(([id, t]) => (
          <button key={id} aria-pressed={period === id} onClick={() => set(id)}>
            {t}
          </button>
        ))}
      </div>
      <div className="chPair">
        {["removed", "added"].map((side, j) => {
          const markers = Object.keys(spots).filter(
            (k) => d.truth.traffic[k + "/" + period] === side,
          );
          const color = j ? "#2551dd" : "#9a4b13";
          return (
            <div key={side}>
              <div className="chRoute" style={{ color }}>
                <span>
                  Route {j ? 3 : 1} · {j ? "Off" : "On"}-site
                </span>
                <b>{markers.length}</b>
              </div>
              <svg
                viewBox="650 430 835 805"
                aria-label={
                  markers.map((k) => spots[k][2]).join(", ") ||
                  "No listed impacts"
                }
                role="img"
              >
                <image
                  href={asset("hoboken.svg")}
                  x="-450"
                  y="0"
                  width="2250"
                  height="2100"
                />
                {Object.entries(spots).map(([k, [x, y]]) => (
                  <circle
                    key={k}
                    cx={x}
                    cy={y}
                    r="14"
                    fill="white"
                    stroke="#8491a1"
                    strokeWidth="5"
                  />
                ))}
                {markers.map((k) => {
                  const [x, y, name] = spots[k],
                    left = k === "7";
                  return (
                    <g key={k}>
                      <circle
                        cx={x}
                        cy={y}
                        r="25"
                        fill={color}
                        stroke="white"
                        strokeWidth="8"
                      />
                      <rect
                        x={left ? x - 354 : x + 33}
                        y={y - 34}
                        width="322"
                        height="68"
                        rx="14"
                        fill={color}
                      />
                      <text
                        x={left ? x - 193 : x + 194}
                        y={y + 14}
                        textAnchor="middle"
                        fontSize="40"
                        fontWeight="650"
                        fill="white"
                      >
                        {name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          );
        })}
      </div>
      <small>
        Study locations ·{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap contributors
        </a>
      </small>
      <p>
        {period === "pm_work"
          ? "The count stays at two. Both intersections move south."
          : period === "am_work"
            ? "19th & Park drops off the list. No new intersection is listed."
            : "Neither scenario lists an affected intersection in the evening commute."}{" "}
        The maps show the PDF reference before mitigation.
      </p>
    </div>
  );
}

export function Change({ local }: { local: string[] }) {
  const [period, set] = useState("pm_work"),
    [data, load] = useState<Data>(),
    [failed, fail] = useState(false),
    [m, choose] = useState("joint"),
    [n, trial] = useState(1),
    [compare, view] = useState(false),
    [item, pick] = useState("Clearing window");
  useEffect(() => {
    dataFile("change.json")
      .then(load)
      .catch(() => fail(true));
  }, []);
  if (!data)
    return (
      <p>
        {failed
          ? "Could not load the recorded change test."
          : "Opening change notice…"}
      </p>
    );
  const d = data,
    s = d.scores[m + n],
    e = proof(d, item, s);
  function method(k: string) {
    if (!d.scores[k + n].calls) trial(1);
    choose(k);
  }
  const invalid = s.flags.find((x) => x.item === item);
  const answer = s.hits[item] || invalid;
  const size = d.inventory.length;
  function inspect(id: string) {
    pick(id);
    if (id.includes("/")) set(id.split("/")[1]);
    requestAnimationFrame(() =>
      document.querySelector(".chProof")?.scrollIntoView({ block: "nearest" }),
    );
  }
  return (
    <div className="ch">
      <div className="kicker">
        <b /> H-03 / SIMULATED CHANGE · HOBOKEN
      </div>
      <h2>Two intersections. Different streets.</h2>
      <p>
        Switch from Route 1 with on-site parking to Route 3 with off-site
        parking. Which forecasts, signed commitments and public replies need
        another look?
      </p>
      <div className="chBar">
        <button aria-pressed={!compare} onClick={() => view(false)}>
          Review changes
        </button>
        <button aria-pressed={compare} onClick={() => view(true)}>
          Compare readers
        </button>
        <button onClick={() => brief(d, m, n)}>
          <FileDown size={15} />
          Export brief
        </button>
      </div>
      <div className="chColumns">
        <section>
          {compare ? (
            <>
              <h3>Supported findings across three orders</h3>
              <p>
                Each reader used Savant 1.4. Select a row to inspect its
                answers. Each order tests the same {size} items. Dashes mark
                incomplete or unscheduled orders.
              </p>
              <div className="chRank">
                <div>
                  <span>Reader</span>
                  <span>Hits</span>
                  <span>Rejected</span>
                  <span>Input¹</span>
                </div>
                {Object.entries(methods).map(([k, title]) => {
                  const a = counts(d, k).filter(
                      (v) => v.incomplete.length === 0,
                    ),
                    sum = total(a.map(hits));
                  const completed = a;
                  return (
                    <button
                      key={k}
                      aria-pressed={k === m}
                      onClick={() => method(k)}
                    >
                      <span>
                        {title}
                        {completed.length < 3 ? " †" : ""}
                        {["joint", "specialist", "lexical", "planned"].includes(
                          k,
                        ) && " *"}
                      </span>
                      <b>
                        {sum}/{completed.length * size}
                      </b>
                      <span>{total(a.map((v) => v.flags.length))}</span>
                      <span>
                        {Math.round(
                          total(completed.map((v) => v.tokens)) /
                            (1000 * completed.length),
                        )}
                        k
                      </span>
                      <i
                        style={{
                          width: (sum / (size * completed.length)) * 100 + "%",
                        }}
                      />
                    </button>
                  );
                })}
              </div>
              <p>
                ¹ Mean input tokens per completed order, including search
                planning. † Incomplete series. Fractions use completed orders
                only. Rejected rows include missing citations, duplicate
                findings and incorrect flags.
              </p>
              <p>
                * Follow-up after seeing citation errors. All four readers got
                clearer formatting instructions. Three specialists split the
                work across traffic search, the entire decision and comment
                search. Clarified BM25 and two-pass reuse the original search
                selections.
              </p>
              <details>
                <summary>How the test works</summary>
                <p>
                  We froze the references before any requests. Every reader saw
                  the notice and output format without item IDs, counts or
                  answers. Traffic changes come from comparing withheld PDF
                  symbols. Signed conditions and explicit agency references were
                  keyed from the source text. One previously studied project, no
                  outside adjudicator.
                </p>
                <p>
                  Search gets 96k estimated text tokens. Hybrid pins the whole
                  decision and expands adjacent study pages. Two-pass adds a 32k
                  planning call. Split reads all the same source units in four
                  calls. Each arm gets the three route maps once.
                </p>
                <code>{d.sha256}</code>
                <code>{d.follow}</code>
                <code>{d.matched}</code>
              </details>
            </>
          ) : (
            <Shift
              d={d}
              period={period}
              set={(t) => {
                set(t);
                if (item.includes("/"))
                  pick(
                    d.inventory.find((k) => k.endsWith("/" + t)) ||
                      "Clearing window",
                  );
              }}
            />
          )}
          {!compare && period === "pm_work" && (
            <div className="chTrace">
              <b>Follow the parking change</b>
              <p>
                The agency reply separates truck routing from worker trips.
                Off-site parking puts 16th &amp; Park and 15th &amp; Willow on
                the list. The signed decision calls for a shuttle.
              </p>
              <div>
                {[
                  ["Study", "18/pm_work", "5A:76"],
                  ["Reply 90", "C:90", "28:98"],
                  ["Shuttle", "Shuttle", "ROD:37"],
                ].map(([text, id, page], i) => (
                  <div key={id}>
                    <button
                      aria-pressed={item === id}
                      onClick={() => inspect(id)}
                    >
                      {i + 1} · {text}
                    </button>
                    <PageLink local={local} page={page} />
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="chProof">
            <div className="kicker">
              REFERENCE /{" "}
              {s.hits[item] ? "SUPPORTED" : invalid ? "REJECTED" : "MISSED"}
            </div>
            <h3>{label(item, d)}</h3>
            <p>{e.text}</p>
            {item === "C:90" && (
              <p>
                <strong>Related passage 36 · PDF 98</strong> The response names
                both affected intersections in Hoboken under off-site parking.
                Its opening sentence concerns the truck route alone.{" "}
                <PageLink page="28:98" local={local} />
              </p>
            )}
            <div>
              {e.pages.map((k) => (
                <PageLink key={k} page={k} local={local} />
              ))}
            </div>
            {item.includes("/") && <Symbols id={item} />}
            {compare && (
              <details>
                <summary>Which readers found this item?</summary>
                <div className="chByItem">
                  {Object.entries(methods).map(([key, name]) => (
                    <div key={key}>
                      <span>{name}</span>
                      {counts(d, key).map((row, i) => (
                        <button
                          key={i}
                          disabled={!row.calls}
                          title={name + " · order " + (i + 1)}
                          aria-pressed={key === m && n === i + 1}
                          onClick={() => {
                            choose(key);
                            trial(i + 1);
                          }}
                        >
                          {row.incomplete.length
                            ? "—"
                            : row.hits[item]
                              ? "Hit"
                              : row.flags.some((x) => x.item === item)
                                ? "Reject"
                                : "Miss"}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </details>
            )}
            {answer && (
              <details>
                <summary>Recorded selection</summary>
                <code>{JSON.stringify(answer.row)}</code>
                {invalid && !s.hits[item] && s.locations.includes(item) && (
                  <p>
                    Correct location, peak and direction. The strict score
                    requires exactly 5A:69 and 5A:76 in the two citation fields.{" "}
                    {s.embedded.includes(item)
                      ? "Both keys appear with extra text."
                      : "At least one required key is missing."}
                  </p>
                )}
              </details>
            )}
          </div>
        </section>
        <section>
          <div className="chSelect">
            <select
              aria-label="Change reader"
              value={m}
              onChange={(ev) => method(ev.target.value)}
            >
              {Object.entries(methods).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
            <span>Order</span>
            {trials.map((i) => (
              <button
                key={i}
                disabled={!d.scores[m + i].calls}
                onClick={() => trial(i)}
                aria-pressed={i === n}
              >
                {i}
              </button>
            ))}
          </div>
          {["joint", "specialist", "lexical", "planned"].includes(m) && (
            <div className="chFollow">
              Follow-up · clarified citation format
            </div>
          )}
          {s.incomplete.length > 0 && (
            <p className="chTimeout" role="status">
              {s.unknown
                ? "At least one request timed out. Billing unknown for that request."
                : "Response stopped early."}{" "}
              This order is excluded from completed totals. The reference
              remains available below.
            </p>
          )}
          <div className="chSummary">
            <b>
              {hits(s)}/{size} supported
            </b>{" "}
            · {s.flags.length} rejected · {s.controls.length}/
            {d.controls.length} controls flagged
          </div>
          <div className="chDiagnostic">
            Traffic · {s.locations.length}/5 correct changes ·{" "}
            {s.embedded.length}/5 with both page keys in the fields
          </div>
          <div className="chItems">
            {d.inventory.map((id, i) => (
              <div key={id}>
                {[0, 5, 9].includes(i) && (
                  <h4>
                    {i === 0
                      ? "Forecast changes"
                      : i === 5
                        ? "New conditions"
                        : "Public replies to revisit"}
                  </h4>
                )}
                <button aria-pressed={item === id} onClick={() => inspect(id)}>
                  {s.hits[id] ? (
                    <Check aria-label="Supported" color="#008262" size={15} />
                  ) : s.flags.some((x) => x.item === id) ? (
                    <X aria-label="Rejected" color="#af4a14" size={15} />
                  ) : (
                    <CircleMinus
                      aria-label="Missed"
                      color="#88929e"
                      size={14}
                    />
                  )}
                  {label(id, d)}
                  <ChevronRight size={14} />
                </button>
              </div>
            ))}
          </div>
          <details>
            <summary>Inspect {s.flags.length} rejected rows</summary>
            {s.flags.length ? (
              s.flags.map((a, i) => (
                <code key={i}>
                  {a.reason} · {JSON.stringify(a.row)}
                </code>
              ))
            ) : (
              <p>No rejected rows.</p>
            )}
          </details>
          <details>
            <summary>Check the {d.controls.length} negative controls</summary>
            <p>
              65 unchanged traffic cells, four standing or unrelated clauses and
              six lookalike comments. Omitted items are unflagged. Silence alone
              earns no supported findings.
            </p>
            <p>
              {Object.entries(d.truth.controls)
                .map(([id, v]) => "#" + id + " " + v)
                .join(" · ")}
            </p>
            <p>
              {Object.entries(d.truth.clauses)
                .filter(([, c]) => !c.active)
                .map(([name]) => name)
                .join(" · ")}
            </p>
            <b>Flagged in this order</b> {s.controls.join(", ") || "None"}
          </details>
        </section>
      </div>
      <p className="chFoot">
        Recorded Savant 1.4 results · {s.calls}{" "}
        {s.calls === 1 ? "call" : "calls"} ·{" "}
        {s.unknown ? "Unknown" : s.tokens.toLocaleString()} input tokens · May
        2021 record, 2025 study scenario.{" "}
        <a
          href="https://github.com/JahanzaibMohsin9/outside-the-line/blob/main/CHANGE_RESULTS.md"
          target="_blank"
          rel="noreferrer"
        >
          Protocol and raw runs <ArrowRight size={12} />
        </a>
      </p>
    </div>
  );
}
