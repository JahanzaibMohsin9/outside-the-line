export type Plan = {
  radius: number;
  route: number;
  tea: boolean;
  park: boolean;
  junction: boolean;
};
export const initial: Plan = {
  radius: 200,
  route: 2,
  tea: false,
  park: true,
  junction: false,
};
export const docs = [
  {
    id: "ROD",
    title: "Record of Decision",
    pages: 56,
    link: "HTP%20Signed%20ROD%20-%202021-05-28.pdf",
  },
  {
    id: "5A",
    title: "Traffic and pedestrians",
    pages: 108,
    link: "05A%20Traffic%20and%20Pedestrians_2021-05-27.pdf",
  },
  { id: "12A", title: "Noise", pages: 45, link: "12A%20Noise_2021-05-27.pdf" },
  {
    id: "12B",
    title: "Vibration",
    pages: 22,
    link: "12B%20Vibration_2021-05-27.pdf",
  },
  {
    id: "28",
    title: "Comments and responses",
    pages: 207,
    link: "28%20Comments%20and%20Responses_2021-05-27.pdf",
  },
].map((d) => ({
  ...d,
  url: "https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/" + d.link,
}));
export type Rule = ReturnType<typeof checks>[number];
export function checks(p: Plan) {
  return [
    {
      id: "tea",
      name: "Hudson Tea Buildings",
      needed: true,
      covered: p.tea || p.radius >= 260,
      detail: p.tea
        ? "Explicitly included in the draft"
        : p.radius >= 260
          ? "Closest point reached · Verify scope"
          : "3 buildings outside the draft zone",
      why: "The 2021 decision names all three buildings for vibration monitoring. The closest point is about 260 ft from construction. Increasing the radius alone does not establish coverage of every footprint.",
      fix: "Explicitly include all three Hudson Tea Buildings in vibration monitoring.",
      sources: [
        ["12B", 21, "§12B.9.4 · Monitoring program"],
        ["ROD", 48, "Attachment A · Vibration"],
        ["28", 177, "Response to comment 193"],
      ],
    },
    {
      id: "park",
      name: "Park Avenue crossing",
      needed: p.route >= 2,
      covered: p.park,
      detail: "19th Street · Routes 2 and 3",
      why: "For either Route 2 or Route 3, coordinate with Weehawken to upgrade the remaining basic crosswalks at Park Avenue and 19th Street to high-visibility markings.",
      fix: "Coordinate high-visibility crosswalk upgrades at Park Avenue and 19th Street with Weehawken.",
      sources: [
        ["5A", 76, "Pedestrian safety"],
        ["ROD", 37, "Attachment A · Traffic, A-2"],
      ],
    },
    {
      id: "junction",
      name: "New access crossing",
      needed: p.route === 3,
      covered: p.junction,
      detail: "19th Street · Route 3 only",
      why: "Route 3 creates a new intersection with 19th Street. Its crosswalk commitment is additional to the one at Park Avenue.",
      fix: "Coordinate high-visibility crosswalks at the new 19th Street access with Weehawken.",
      sources: [
        ["5A", 13, "Route 3 site map"],
        ["5A", 76, "Pedestrian safety"],
        ["ROD", 37, "Attachment A · Traffic, A-2"],
      ],
    },
  ].map((r) => ({
    ...r,
    status: !r.needed
      ? "Inactive"
      : r.id === "tea" && !p.tea && p.radius >= 260
        ? "Review"
        : r.covered
          ? "Included"
          : "Missing",
  }));
}
export function draft(p: Plan) {
  return (
    "Hoboken staging, simulated draft. Haul route " +
    p.route +
    ". Vibration monitoring within approximately " +
    p.radius +
    " feet of construction. " +
    [
      p.tea
        ? "All three Hudson Tea Buildings also explicitly included."
        : "No named building exceptions.",
      p.park && p.route >= 2
        ? "Coordinate high-visibility crosswalk upgrades at Park Avenue and 19th with Weehawken for routes 2 or 3."
        : "",
      p.junction && p.route === 3
        ? "Coordinate high-visibility crosswalks at the new access on 19th with Weehawken for route 3."
        : "",
    ].join(" ") +
    " No other crossings included. Review the listed monitoring and crossing scope, including omissions."
  );
}
export function download(name: string, body: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([body], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function exportPlan(p: Plan) {
  const rows = checks(p).map((r) => [
    r.name,
    r.status,
    r.needed ? r.fix : "No action for this route",
    ...r.sources
      .slice(0, 1)
      .map(
        ([id, n, label]) =>
          id +
          " " +
          label +
          " — " +
          docs.find((d) => d.id === id)?.url +
          "#page=" +
          n,
      ),
  ]);
  download(
    "hoboken-route-" + p.route + ".csv",
    "\ufeff" +
      [
        [
          "Simulated Hudson Tunnel handover",
          "Route " + p.route,
          p.radius + " ft",
          "Based on May 2021 documents",
        ],
        ["Check", "Draft status", "Recommended checklist", "Reference"],
        ...rows,
      ]
        .map((row) => row.map((v) => JSON.stringify(v)).join(","))
        .join("\r\n"),
  );
}
