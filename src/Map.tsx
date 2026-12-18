import { asset } from "./assets";
import { useEffect, useRef, useState } from "react";
import {
  Layers,
  Plus,
  Minus,
  Scan,
  ChevronRight,
  MapPin,
  Navigation2,
  Check,
  TriangleAlert,
} from "lucide-react";
import { type Plan, checks } from "./model";

const streets: [string, number, number, number][] = [
  ["19th St", 835, 546, 2],
  ["Park Ave", 1054, 786, -77],
  ["Willow Ave", 952, 889, -77],
  ["Clinton St", 748, 1245, -77],
  ["Grand St", 644, 1240, -77],
  ["15th St", 900, 1167, 13],
  ["Hudson St", 1253, 1370, -77],
  ["14th St", 1047, 1244, 13],
  ["16th St", 668, 928, 13],
  ["Park Ave", 952, 1221, -77],
  ["Willow Ave", 1016, 640, -77],
  ["18th St", 817, 675, 12],
  ["Washington St", 1145, 1425, -77],
  ["13th St", 878, 1377, 13],
  ["Harbor Blvd", 1459, 634, 32],
  ["Baldwin Ave", 718, 432, 25],
  ["Park Ave", 1135, 426, -65],
  ["Clinton St", 816, 955, -77],
];
const tunnel =
  "M-320 643 C300 643 495 749 700 788 S1050 1050 1305 996 S1770 834 2100 723";
const outlines = [
  "M1108 1081L1078 1074L1065 1133L1095 1140Z",
  "M1166 1093L1160 1117L1267 1142L1273 1118Z",
  "M1290 1121L1281 1161L1235 1151L1229 1175L1298 1191L1313 1127Z",
];
export const routes = [
  "",
  "M690 732 Q800 729 978 767 L1034 552 L1104 567 L1060 752 Q1020 785 978 767 M1104 567 L1130 465",
  "M690 732 Q800 729 978 767 L1034 552 L1104 567 L1130 465",
  "M690 732 Q800 729 978 767 Q1090 795 1210 575 L1104 567 L1130 465",
];
export function SiteMap({
  plan,
  open,
}: {
  plan: Plan;
  open: (s: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1100, h: 790 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState([0, 0]);
  const drag = useRef<number[] | null>(null);
  const [layers, setLayers] = useState([true, true, true, true]);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const ob = new ResizeObserver(([e]) =>
      setSize({ w: e.contentRect.width, h: e.contentRect.height }),
    );
    ob.observe(host.current!);
    return () => ob.disconnect();
  }, []);
  const { w, h } = size;
  const small = w < 620;
  const s = Math.min(w / (small ? 1020 : 1200), h / 1050) * zoom;
  const x = w * 0.5 - 1070 * s + pan[0],
    y = h * 0.5 - 872 * s + pan[1];
  const pos = (a: number, b: number) => ({ left: x + a * s, top: y + b * s });
  const [tea, park, junction] = checks(plan);
  const danger = tea.status !== "Included";
  const tone =
    tea.status === "Review" ? "#ba7907" : danger ? "#dd4937" : "#128560";
  const buffer = plan.radius * 0.3048 * 2;
  const bump = (k: number) => {
    const z = Math.max(0.85, Math.min(3, zoom * k));
    setZoom(z);
    setPan((p) => p.map((a) => (a * z) / zoom));
  };
  function reset() {
    setPan([0, 0]);
    setZoom(1);
  }
  return (
    <div
      className="map"
      ref={host}
      aria-label="Interactive Hoboken scenario map"
    >
      <svg
        width="100%"
        height="100%"
        className="scene"
        tabIndex={0}
        aria-label="Schematic plan. Pan with arrow keys, zoom with plus and minus, or press Home to reset."
        onKeyDown={(e) => {
          const dirs: Record<string, number[]> = {
            ArrowLeft: [48, 0],
            ArrowRight: [-48, 0],
            ArrowUp: [0, 48],
            ArrowDown: [0, -48],
          };
          if (dirs[e.key])
            setPan((old) =>
              old.map((n, i) => {
                const limit = (i ? h : w) * 0.5;
                return Math.min(limit, Math.max(-limit, n + dirs[e.key][i]));
              }),
            );
          else if (e.key === "Home") reset();
          else if (e.key === "+" || e.key === "=") bump(1.25);
          else if (e.key === "-") bump(0.8);
          else return;
          e.preventDefault();
        }}
        onPointerDown={(e) => {
          setMenu(false);
          drag.current = [e.clientX - pan[0], e.clientY - pan[1]];
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current)
            setPan([
              Math.max(
                -w * 0.43,
                Math.min(w * 0.55, e.clientX - drag.current[0]),
              ),
              Math.max(
                -h * 0.6,
                Math.min(h * 0.6, e.clientY - drag.current[1]),
              ),
            ]);
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onDoubleClick={() => bump(1.22)}
      >
        <defs>
          <pattern
            id="hatch"
            patternUnits="userSpaceOnUse"
            width="9"
            height="9"
            patternTransform="rotate(35)"
          >
            <path d="M0 0V9" stroke="#425069" strokeWidth="3" />
          </pattern>
        </defs>
        <g transform={`translate(${x} ${y}) scale(${s})`}>
          <rect x="1799" y="0" width="2000" height="2100" fill="#b7dbef" />
          <image
            href={asset("hoboken.svg")}
            x="-450"
            y="0"
            width="2250"
            height="2100"
          />
          {layers[3] && (
            <g className="street">
              {streets.map(([name, a, b, r], i) => (
                <text
                  key={i}
                  x={a}
                  y={b}
                  transform={`rotate(${r} ${a} ${b})`}
                  fontSize={Math.min(17, 11.5 / s)}
                >
                  {name}
                </text>
              ))}
              <text className="town" x="860" y="409">
                WEEHAWKEN
              </text>
              <text className="town" x="692" y="1175">
                HOBOKEN
              </text>
              <text
                className="river"
                transform="translate(1570 779) rotate(-60)"
              >
                Hudson River
              </text>
              <text className="cove" x="1265" y="881">
                Weehawken Cove
              </text>
            </g>
          )}
          {layers[0] && (
            <g>
              <path
                d={tunnel}
                fill="none"
                stroke="#5378fe"
                strokeOpacity=".18"
                strokeWidth={buffer}
              />
              {[1, -1].map((dir) => (
                <path
                  key={dir}
                  d={tunnel}
                  transform={`translate(0 ${(dir * buffer) / 2})`}
                  fill="none"
                  stroke="#476dea"
                  strokeDasharray="6 5"
                  strokeWidth={1.5 / s}
                />
              ))}
              <path d={tunnel} stroke="#fff" strokeWidth={7 / s} fill="none" />
              <path
                d={tunnel}
                stroke="#3559df"
                strokeWidth={4.3 / s}
                fill="none"
              />
            </g>
          )}
          <path
            d="M580 680 Q644 655 770 697 L750 761 Q638 733 580 775Z"
            fill="#f3f4f8"
            stroke="#485468"
            strokeWidth="3"
          />
          <path
            d="M580 680 Q644 655 770 697 L750 761 Q638 733 580 775Z"
            fill="url(#hatch)"
          />
          {layers[1] && (
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d={routes[plan.route]} stroke="white" strokeWidth={7 / s} />
              <path
                d={routes[plan.route]}
                stroke="#29354b"
                strokeDasharray={`${6 / s} ${6 / s}`}
                strokeWidth={3.6 / s}
              />
            </g>
          )}
          {layers[2] &&
            outlines.map((d) => (
              <path
                key={d}
                d={d}
                stroke={tone}
                strokeWidth={2.4 / s}
                fill={tone}
                fillOpacity=".42"
              />
            ))}
        </g>
      </svg>
      {layers[0] && (
        <div className="lineTag" style={pos(1550, 931)}>
          {plan.radius} ft zone
        </div>
      )}
      {!small && (
        <div className="siteTag" style={pos(657, 671)}>
          Hoboken staging
        </div>
      )}
      {layers[1] &&
        [park, junction].map(
          (r, i) =>
            r.needed && (
              <button
                key={i}
                style={i ? pos(1210, 575) : pos(1104, 567)}
                onClick={() => open(r.id)}
                className={"marker " + r.status}
                title={r.name}
              >
                <span>
                  {r.covered ? (
                    <Check size={15} strokeWidth={3} />
                  ) : (
                    <TriangleAlert size={15} />
                  )}
                </span>
                <b>{i ? "New access" : "Park Ave"}</b>
              </button>
            ),
        )}
      {layers[2] && (
        <button
          className={"bubble " + tea.status}
          style={pos(1194, 1114)}
          onClick={() => open("tea")}
        >
          <span className="bubbleIcon">
            {danger ? <TriangleAlert size={17} /> : <Check size={17} />}
          </span>
          <span>
            <strong>Hudson Tea Buildings</strong>
            <small>
              {tea.status === "Missing"
                ? "Outside zone"
                : tea.status === "Review"
                  ? "Verify coverage"
                  : "Included"}{" "}
              · ~260 ft
            </small>
          </span>
          <ChevronRight size={16} />
        </button>
      )}
      <button className="impactLaunch" onClick={() => open("impact")}>
        <span>NEW</span>Compare route impacts
        <ChevronRight size={16} />
      </button>
      <div className="mapTools">
        <button
          aria-label="Map layers"
          title="Map layers"
          className="tool"
          onClick={() => setMenu(!menu)}
        >
          <Layers size={18} />
        </button>
        {menu && (
          <div className="layers">
            {[
              "Monitoring zone",
              "Haul route",
              "Hudson Tea Buildings",
              "Place names",
            ].map((l, i) => (
              <label key={l}>
                <input
                  type="checkbox"
                  checked={layers[i]}
                  onChange={() =>
                    setLayers(layers.map((v, j) => (i === j ? !v : v)))
                  }
                />
                {l}
              </label>
            ))}
          </div>
        )}
        <div className="tool">
          <button title="Zoom in" onClick={() => bump(1.25)}>
            <Plus size={19} />
          </button>
          <button title="Zoom out" onClick={() => bump(0.8)}>
            <Minus size={19} />
          </button>
        </div>
        <button className="tool" title="Fit to site" onClick={reset}>
          <Scan size={18} />
        </button>
      </div>
      <div className="north">
        N<Navigation2 size={19} fill="#27354a" />
      </div>
      <div className="legend">
        {layers[0] && (
          <>
            <span>
              <i className="solid" />
              Tunnel
            </span>
            <span>
              <i className="swatch" />
              Monitoring zone
            </span>
          </>
        )}
        {layers[1] && (
          <span>
            <i className="dashed" />
            Haul route {plan.route}
          </span>
        )}
        {layers[2] && (
          <span>
            <i
              style={{ border: "1.5px solid " + tone, background: tone + "55" }}
            />
            Tea buildings
          </span>
        )}
      </div>
      <div className="mapNote">
        <MapPin size={11} /> Schematic overlays ·{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap contributors
        </a>
      </div>
    </div>
  );
}
