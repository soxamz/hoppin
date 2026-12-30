import { keepsakes } from "./media";
// The preview and the downloaded file share the same values.
export const riviera = [
  "#174589",
  "#079bad",
  "#b9dfcf",
  "#ffd361",
  "#ff944c",
  "#e74a52",
  "#87285c",
];
export const expenses = [
  ["Ferry", 54],
  ["Market", 24],
  ["Gelato", 12],
  ["Dinner", 87],
] as const;
export const locations = [
  ["Naples", 14.2681, 40.8518],
  ["Capri", 14.2426, 40.5532],
  ["Sorrento", 14.3758, 40.6263],
];
export const camera = {
  ISO: 200,
  Aperture: "f/4",
  Shutter: "1/250 s",
  "White balance": "6200 K",
};
export const journal =
  "## First morning\n\nThe shutters opened onto a street so narrow we could almost reach the lemons on the other side.\n\n## After lunch\n\nWe missed the bus, found a little bookshop, and wrote our names inside the same blue notebook.";
function extraLink(id: string) {
  const text = (mime: string, s: string) =>
    `data:${mime};charset=utf-8,${encodeURIComponent(s)}`;
  switch (id) {
    case "palette":
      return text(
        "text/plain",
        "GIMP Palette\nName: Riviera\nColumns: 7\n#\n" +
          riviera
            .map(
              (hex) =>
                (hex.slice(1).match(/../g) ?? [])
                  .map((x) => Number.parseInt(x, 16))
                  .join(" ") +
                "\t" +
                hex,
            )
            .join("\n") +
          "\n",
      );
    case "contact":
      return text(
        "text/vcard",
        "BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Casa Luna (sample)\r\nN:Casa Luna;;;;\r\nORG:Casa Luna\r\nEMAIL:stay@casaluna.example\r\nNOTE:Blue door near the fountain. Sample contact only.\r\nEND:VCARD\r\n",
      );
    case "pins":
      return text(
        "application/vnd.google-earth.kml+xml",
        '<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Bay of Naples</name>' +
          locations
            .map(
              ([name, x, y]) =>
                "<Placemark><name>" +
                name +
                "</name><Point><coordinates>" +
                x +
                "," +
                y +
                ",0</coordinates></Point></Placemark>",
            )
            .join("") +
          "</Document></kml>",
      );
    case "diary":
      return text("text/markdown", `# Travel journal\n\n${journal}\n`);
    case "preset":
      return text("application/json", JSON.stringify(camera, null, 2));
    case "split":
      return text(
        "text/csv",
        "Expense,EUR\r\n" +
          expenses.map((r) => r.join(",")).join("\r\n") +
          "\r\n",
      );
    case "paper":
      return "/landing/trip/paper.svg";
    case "stickers":
      return "/landing/trip/stickers.zip";
  }
}
export const essentials = [
  "Film camera",
  "Sun hat",
  "Sunglasses",
  "Journal",
  "Swimsuit",
  "Ferry tickets",
];

function checklistText(packed: Set<number>) {
  return (
    "Italian summer · Packing list\r\n\r\n" +
    essentials
      .map((item, i) => (packed.has(i) ? "[x] " : "[ ] ") + item)
      .join("\r\n") +
    "\r\n"
  );
}
export function sampleLink(id: string, packed: Set<number>) {
  if (id === "packlist")
    return (
      "data:text/plain;charset=utf-8," +
      encodeURIComponent(checklistText(packed))
    );
  if (id === "sail") {
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Hoppin//Italian summer//EN",
      "BEGIN:VEVENT",
      "UID:capri-20270714@hoppin.example",
      "DTSTAMP:20261230T080000Z",
      "DTSTART:20270714T063000Z",
      "DTEND:20270714T080000Z",
      "SUMMARY:Ferry to Capri (sample)",
      "LOCATION:Amalfi harbour",
      "DESCRIPTION:Meet at the pier. Sample plans only. No booking included.",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n");
    return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
  }
  const file = keepsakes[id];
  if (file.type === "extra") return extraLink(id);
  return (
    "/landing/trip/" +
    (id === "guide"
      ? "Amalfi.pdf"
      : id + (file.type === "book" ? ".pdf" : ".mp4"))
  );
}
