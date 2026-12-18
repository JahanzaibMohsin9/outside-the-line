import { useState, useEffect } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  FileDown,
  Map as MapIcon,
  Table2,
  Layers,
  ExternalLink,
} from "lucide-react";
import { asset, dataFile } from "./assets";
import { routes } from "./Map";
import { PageLink } from "./Blind";
import { download, docs } from "./model";
import "./impact.css";

const periods = ["AM work", "AM travel", "Midday", "PM work", "PM travel"];
const times = [
  "6:30–7:30 AM",
  "7:45–8:45 AM",
  "1–2 PM",
  "2:30–3:30 PM",
  "5–6 PM",
];
const locations: Record<number, [number, number, string]> = {
  7: [1034, 552, "19th & Willow"],
  8: [1104, 567, "19th & Park"],
  18: [1008, 986, "16th & Park"],
  19: [905, 1103, "15th & Willow"],
};
export type Sheet = {
  route: number;
  parking: string;
  page: number;
  image: string;
  rows: number;
  top: number;
  bottom: number;
  cols: { hits: number[]; x: number; w: number }[];
};
type Value = { match: boolean; pred: number[] | null };
type Score = {
  sets: number;
  positive: number;
  cited: number;
  hits: number;
  detected: number;
  duties: Record<string, { correct: boolean; page?: string; span?: string }>;
  schedules: Record<string, { evidence: boolean; values: Value[] }>;
};
type Data = {
  details: Record<string, string>;
  reviewed: Record<string, { page: string; span: string; value: string }>;
  sheets: Sheet[];
  runs: Record<
    string,
    { raw: string; tokens: number; response_sha256: string }
  >;
  scores: Record<string, Score>;
};
const code = (s: Sheet) => s.route + s.parking;
const scenario = (s: Sheet) =>
  "Route " + s.route + " · " + (s.parking === "on" ? "On-site" : "Off-site");
const gov = (n: number) => docs[1].url + "#page=" + n;
const where = (ids: number[]) =>
  ids.map((id) => locations[id][2]).join(", ") || "None";
function values(data: Data, s: Sheet, i: number) {
  const r = data.scores.full1.schedules[code(s)].values[i];
  return r.match && r.pred ? r.pred : s.cols[i].hits;
}
function extract(data: Data) {
  const src = JSON.parse(data.runs.full1.raw);
  return src as {
    conflict: string;
    schedules: Record<string, { citation: string; map: string }>;
    obligations: Record<
      string,
      { value: string; quote: string; citation: string }
    >;
  };
}
function mapDuty(data: Data, s: Sheet) {
  const score = data.scores.full1.duties;
  const active = (k: string) =>
    data.reviewed[k].value
      .split(",")
      .map((t) => t.trim())
      .includes(String(s.route));
  return [
    { k: "park", text: "Park & 19th markings", on: active("park") },
    { k: "access", text: "New access crossing", on: active("access") },
    {
      k: "shuttle",
      text: "Worker shuttle",
      on: data.reviewed.shuttle.value === s.parking,
    },
  ].map((d) => ({
    ...d,

    model: score[d.k].correct && !!score[d.k].page,
    ref: data.reviewed[d.k].page,
    quote: data.reviewed[d.k].span,
  }));
}
function saveBrief(data: Data, a: Sheet, b: Sheet, i: number) {
  const lines = [
    "OUTSIDE THE LINE    /    SHIFT BRIEF",
    "Hudson Tunnel · 2025 study scenario · May 2021 record",
    "Comparison only. Confirm measures with the project team before use.",
    "",
    "Baseline   " + scenario(a),
    "Proposed   " + scenario(b),
    "Selected window   " + times[i],
    "",
    "INTERSECTIONS WITH MODELED IMPACTS BEFORE MITIGATION",
  ];
  times.forEach((t, j) => {
    const old = values(data, a, j),
      next = values(data, b, j);
    lines.push(
      t + "   " + old.length + " → " + next.length,
      "  Before   " + where(old),
      "  After    " + where(next),
    );
  });
  lines.push(
    "",
    "Signal timing and phasing were projected to mitigate these impacts. No current traffic observations are implied.",
    gov(96),
    "",
    "COORDINATION FOR PROPOSED SCENARIO",
  );
  mapDuty(data, b).forEach((d) => {
    lines.push(
      d.text + "   " + (d.on ? "Include" : "No trigger in this scenario"),
    );
    if (d.ref)
      lines.push(
        "  " +
          d.ref +
          " · " +
          (d.model
            ? "model value confirmed"
            : "reviewed rule used in place of model value") +
          "   " +
          d.quote,
      );
  });
  lines.push(
    "",
    "ORIGINAL TABLES",
    gov(a.page),
    gov(b.page),
    docs[0].url + "#page=37",
    "PDF p.69 has a possible lane-group count discrepancy for Route 1. Check the AM shift before relying on the lane total.",
    "PDF p.99 contains conflicting labels. Its title indicates Route 3 and the inner header says Route 2. Review the numeric summary on p.76.",
    "",
    "SOURCE CHECKS",
  );
  for (const s of [a, b]) {
    const score = data.scores.full1.schedules[code(s)];
    lines.push(
      scenario(s) +
        "   " +
        (score.evidence ? "Source keys matched" : "Check source keys"),
    );
    times.forEach((t, j) =>
      lines.push(
        "  " +
          t +
          "   " +
          (score.values[j].match
            ? "Savant matches printed symbols"
            : "Printed symbols used after mismatch"),
      ),
    );
  }
  lines.push(
    "",
    "Recorded Savant 1.4 · first full response SHA-256",
    data.runs.full1.response_sha256,
  );
  download("hoboken-shift-brief.txt", lines.join("\r\n"));
}
function Network({
  sheet,
  old,
  hits,
}: {
  sheet: Sheet;
  old: number[];
  hits: number[];
}) {
  return (
    <div className="network">
      <svg
        viewBox="545 390 895 855"
        role="img"
        aria-label={
          "Route " +
          sheet.route +
          " schematic. Affected intersections: " +
          where(hits)
        }
      >
        <image
          href={asset("hoboken.svg")}
          x="-450"
          y="0"
          width="2250"
          height="2100"
        />
        <g fill="#7b8491" fontSize={18} fontWeight="600" letterSpacing="3">
          <text x="603" y="497">
            WEEHAWKEN
          </text>
          <text x="616" y="1192">
            HOBOKEN
          </text>
        </g>
        <text x="1240" y="882" fontSize="19" fill="#427d9e" fontStyle="italic">
          Weehawken Cove
        </text>
        <path
          d="M580 680 Q644 655 770 697 L750 761 Q638 733 580 775Z"
          fill="#b2bdd1"
          stroke="#45556f"
          strokeWidth="3"
        />
        <text x="565" y="806" fontWeight="600" fill="#34415c" fontSize="21">
          Staging area
        </text>
        <path
          d={routes[sheet.route]}
          stroke="white"
          strokeWidth="14"
          fill="none"
        />
        <path
          d={routes[sheet.route]}
          stroke="#3156cc"
          strokeWidth="8"
          strokeLinejoin="round"
          fill="none"
        />
        {Object.entries(locations).map(([k, [x, y, title]]) => {
          const id = Number(k),
            included = hits.includes(id),
            before = old.includes(id);
          const fill = included
            ? before
              ? "#b25b0a"
              : "#c53c20"
            : before
              ? "#087459"
              : "#5c697e";
          const dx = id === 7 || id === 19 ? -220 : 37,
            dy = id === 7 ? -20 : 0;
          return (
            <g key={k} transform={"translate(" + x + " " + y + ")"}>
              <circle r="25" fill={fill} stroke="white" strokeWidth={4} />
              <text
                y="7"
                fill="white"
                textAnchor="middle"
                fontSize={21}
                fontWeight="700"
              >
                {k}
              </text>
              <g transform={"translate(" + dx + " " + dy + ")"}>
                <rect
                  y="-32"
                  width="186"
                  height="65"
                  rx="10"
                  fill="white"
                  stroke="#d4d9e1"
                />
                <text
                  x="12"
                  y="-5"
                  fill="#22304b"
                  fontSize="21"
                  fontWeight="600"
                >
                  {title}
                </text>
                <text x="12" y="19" fontSize="18" fill={fill} fontWeight="600">
                  {included
                    ? before
                      ? "Still affected"
                      : "Added impact"
                    : before
                      ? "Impact removed"
                      : "No impact"}
                </text>
              </g>
            </g>
          );
        })}
      </svg>
      <div className="credit">
        Schematic ·{" "}
        <a
          target="_blank"
          rel="noreferrer"
          href="https://www.openstreetmap.org/copyright"
        >
          © OpenStreetMap contributors
        </a>
      </div>
    </div>
  );
}
export function Plate({ sheet, slot }: { sheet: Sheet; slot: number }) {
  const c = sheet.cols[slot];
  return (
    <div className="printed">
      <div style={{ position: "relative" }}>
        <img
          src={"data:image/png;base64," + sheet.image}
          alt={
            "Original traffic table, PDF page " +
            sheet.page +
            ". Dashed symbols at " +
            where(c.hits)
          }
        />
        <i
          style={{
            left: c.x * 100 + "%",
            width: c.w * 100 + "%",
            top: sheet.top * 100 + "%",
            bottom: 100 - sheet.bottom * 100 + "%",
          }}
        />
        {c.hits.map((id) => (
          <em
            key={id}
            style={{
              left: c.x * 100 + "%",
              width: c.w * 100 + "%",
              height: (100 * (sheet.bottom - sheet.top)) / sheet.rows + "%",
              top:
                100 *
                  (sheet.top +
                    ((id - 7) * (sheet.bottom - sheet.top)) / sheet.rows) +
                "%",
            }}
          />
        ))}
      </div>
    </div>
  );
}
function Findings({ data, local }: { data: Data; local: string[] }) {
  const [n, choose] = useState(99);
  const flag = JSON.parse(data.runs[n === 99 ? "full1" : "full2"].raw).conflict;
  return (
    <div className="impResult">
      <div className="findingSwitch">
        {[99, 69].map((page) => (
          <button
            key={page}
            aria-pressed={page === n}
            onClick={() => choose(page)}
          >
            {page === 99 ? "01 · Route label" : "02 · Lane count"}
          </button>
        ))}
      </div>
      <h3>
        {n === 99
          ? "Which route does this table cover?"
          : "One movement, two lane groups?"}
      </h3>
      <div className={"scanDetail page" + n}>
        <img
          src={"data:image/png;base64," + data.details[n]}
          alt={
            n === 99
              ? "Table 5A-64 title reads Option 3, internal heading reads Option 2."
              : "Table 5A-42 morning column shows WB-L and a total of 1/2."
          }
        />
        <i />
        <em />
      </div>
      <p>
        {n === 99
          ? "The title names Option 3. The next line names Option 2. The empty circles agree with the Option 3 numeric summary."
          : "In the morning construction column, only Park Avenue has an entry. The total reports one intersection and two lane groups. The narrative describes only the Park left turn in the morning."}
      </p>
      <p>
        <PageLink page={"5A:" + n} local={local} /> · Compare{" "}
        <PageLink page={n === 99 ? "5A:76" : "5A:66"} local={local} />
      </p>
      <details key={n}>
        <summary>
          Read Savant’s original flag · full trial {n === 99 ? "1" : "2"}
        </summary>
        <p>{flag}</p>
      </details>
      <p>Open for review. No agency correction is assumed.</p>
    </div>
  );
}
export function Impact({
  local,
  apply,
}: {
  local: string[];
  apply: (n: number) => void;
}) {
  const [data, set] = useState<Data>();
  const [error, fail] = useState(false);
  const [selected, pick] = useState(5),
    [base, pin] = useState(2),
    [slot, time] = useState(3),
    [tab, show] = useState("map");
  useEffect(() => {
    dataFile("atlas.json")
      .then(set)
      .catch(() => fail(true));
  }, []);
  if (!data)
    return (
      <div role="status">
        {error
          ? "Could not open the verified route comparison."
          : "Loading the verified schedules…"}
      </div>
    );
  const { sheets } = data;
  const s = sheets[selected],
    b = sheets[base],
    hits = values(data, s, slot),
    before = values(data, b, slot);
  const recorded = extract(data);
  const result = data.scores.full1.schedules[code(s)],
    cell = result.values[slot],
    src = recorded.schedules[code(s)];
  const added = hits.filter((n) => !before.includes(n)),
    removed = before.filter((n) => !hits.includes(n));
  return (
    <div className="impact">
      <div className="kicker">HOBOKEN · 2025 TRAFFIC STUDY</div>
      <h2>What changes on the street?</h2>
      <div className="impGrid">
        <section>
          <p>
            Compare a haul route and worker parking plan with the pinned
            baseline. Pick a number to see which intersections change.
          </p>
          <div className="matrix">
            <div className="matrixRow">
              <span>Route / parking</span>
              {periods.map((t, i) => (
                <span key={t} className={i === slot ? "matrixActive" : ""}>
                  {t.split(" ")[0]}
                  <br />
                  {t.split(" ")[1]}
                </span>
              ))}
            </div>
            {sheets.map((r, j) => (
              <div
                className={"matrixRow" + (j === selected ? " selected" : "")}
                key={code(r)}
              >
                <b>
                  {r.route} · {r.parking === "on" ? "On-site" : "Off-site"}
                  {base === j ? " ⚑" : ""}
                </b>
                {periods.map((t, i) => {
                  const count = values(data, r, i).length;
                  return (
                    <button
                      className={"heat heat" + count}
                      key={t}
                      aria-pressed={selected === j && i === slot}
                      aria-label={
                        scenario(r) +
                        " · " +
                        times[i] +
                        " · " +
                        count +
                        " impacts"
                      }
                      onClick={() => {
                        pick(j);
                        time(i);
                      }}
                    >
                      {count}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="pinRow">
            <small>⚑ {scenario(b)}</small>
            <button onClick={() => pin(selected)} disabled={selected === base}>
              Pin selection
            </button>
          </div>
          <div className="impactTotals" aria-live="polite">
            <b>
              {before.length}
              <ArrowRight size={19} />
              {hits.length}
            </b>
            <span>
              Impacted intersections
              <small>{times[slot]} · before mitigation</small>
            </span>
          </div>
          <p className="diffText">
            {added.length > 0 && <>Added · {where(added)}. </>}
            {removed.length > 0 && <>Removed · {where(removed)}. </>}
            {!added.length &&
              !removed.length &&
              "The affected intersections are unchanged."}
          </p>
          <h4>Coordination for {scenario(s)}</h4>
          {mapDuty(data, s).map((d) => (
            <details key={d.k} className="dutyLine">
              <summary>
                {d.text}
                <b className={d.on ? "trigger" : ""}>
                  {d.on ? "Include" : "No trigger"} <ChevronRight size={13} />
                </b>
              </summary>
              {d.ref ? (
                <p>
                  {d.model
                    ? "Model value confirmed"
                    : "Reviewed rule used in place of model value"}{" "}
                  · {d.quote} · <PageLink page={d.ref} local={local} />
                </p>
              ) : (
                <p>
                  Source unresolved. Confirm the requirement in the decision.
                </p>
              )}
            </details>
          ))}
        </section>
        <section>
          <div className="impTabs">
            {[
              ["map", "Map", MapIcon],
              ["proof", "Printed table", Table2],
              ["model", "Savant", Layers],
              ["conflict", "2 findings", ExternalLink],
            ].map(([k, label, Icon]) => (
              <button
                key={String(k)}
                aria-pressed={tab === k}
                onClick={() => show(String(k))}
              >
                <Icon size={15} />
                {String(label)}
              </button>
            ))}
          </div>
          <div className="impVisual">
            {tab === "conflict" ? (
              <Findings data={data} local={local} />
            ) : tab === "map" ? (
              <Network sheet={s} old={before} hits={hits} />
            ) : tab === "proof" ? (
              <>
                <Plate sheet={s} slot={slot} />
                <p>
                  Dashed circles mark impacts the study expects to mitigate. The
                  blue column is {times[slot]}.{" "}
                  <PageLink page={"5A:" + s.page} local={local} />
                </p>
              </>
            ) : (
              <div className="impResult">
                <div className="kicker">RECORDED · FULL RECORD · TRIAL 1</div>
                <h3>
                  {scenario(s)} · {periods[slot]}
                </h3>
                <p>
                  One request read 418 text pages and three maps. We read 345
                  symbols from six printed tables separately to check the
                  answer.
                </p>
                <dl>
                  <dt>Savant’s intersection IDs</dt>
                  <dd>
                    {cell.pred?.join(", ") ||
                      (cell.pred ? "None" : "Unresolved")}
                  </dd>
                  <dt>IDs from printed symbols</dt>
                  <dd>{s.cols[slot].hits.join(", ") || "None"}</dd>
                  <dt>Numeric summary</dt>
                  <dd>
                    <PageLink
                      page={"5A:" + [69, 72, 76][s.route - 1]}
                      local={local}
                    />
                  </dd>
                  <dt>Route map</dt>
                  <dd>
                    <PageLink page={"5A:" + (s.route + 10)} local={local} />
                  </dd>
                </dl>
                <p>
                  {result.evidence
                    ? "Both source keys match."
                    : "Reference links shown above. Model keys failed the strict format or location check."}{" "}
                  {cell.match
                    ? "Savant’s IDs match the printed symbols."
                    : "The app uses the printed result for this cell."}
                </p>
                <details>
                  <summary>Model source keys as returned</summary>
                  <p>
                    {src.citation} · {src.map}
                  </p>
                </details>
                {!cell.match && (
                  <p className="plateNote">
                    Savant cited <PageLink page="5A:92" local={local} /> for the
                    Tonnelle Avenue site. The printed Hoboken table on{" "}
                    <PageLink page="5A:97" local={local} /> blocks these IDs
                    from the shift brief.
                  </p>
                )}
                <h4>3 calls per method · exact sets out of 30</h4>
                {["full", "focus"].map((m) => (
                  <div className="impScores" key={m}>
                    <b>
                      {m === "full" ? "All 418 pages" : "Decision + 80 pages"}
                    </b>
                    {[1, 2, 3].map((i) => (
                      <span key={i}>{data.scores[m + i].sets}</span>
                    ))}
                  </div>
                ))}
                <p>
                  18 empty and 12 nonempty sets. Full trial 2 returned 30
                  unknowns. Each trial uses the same source record.{" "}
                  <a download="route-atlas.json" href={asset("atlas.json")}>
                    Download evidence
                  </a>
                </p>
              </div>
            )}
          </div>
          {tab !== "conflict" && (
            <div className={"impStatus" + (cell.match ? "" : " mismatch")}>
              {cell.match ? <Check size={16} /> : null}
              {cell.match
                ? "Savant matches printed table"
                : "Mismatch · using printed table"}{" "}
              · {s.page === 99 ? "Label conflict" : "PDF " + s.page}
            </div>
          )}
          {tab !== "conflict" && (
            <button className="conflict" onClick={() => show("conflict")}>
              Inspect two possible errors in the original study{" "}
              <ExternalLink size={13} />
            </button>
          )}
          {tab !== "conflict" && (
            <button
              className="conflict"
              onClick={() => {
                if (selected === 0 && tab === "model") {
                  show("proof");
                } else {
                  pick(0);
                  time(0);
                  show("model");
                }
              }}
            >
              {selected === 0 && tab === "model"
                ? "Compare the original symbols"
                : "See a wrong-site result the checker caught"}{" "}
              <ChevronRight size={14} />
            </button>
          )}
          {s.page === 99 && tab !== "conflict" && (
            <p className="plateNote">
              The title says Option 3. The inner header says Option 2. We used
              the title, consistent with <PageLink page="5A:76" local={local} />
              . Confirm before use.
            </p>
          )}
        </section>
      </div>
      <div className="impBottom">
        <p>
          Modeled conditions only. Signal changes were projected to mitigate
          these impacts. <PageLink page="5A:96" local={local} />
        </p>
        <button onClick={() => apply(s.route)}>
          Use route {s.route} on map
        </button>
        <button className="impSave" onClick={() => saveBrief(data, b, s, slot)}>
          <FileDown size={16} />
          Export shift brief
        </button>
      </div>
    </div>
  );
}
