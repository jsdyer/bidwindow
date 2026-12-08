const $ = (id) => document.getElementById(id);
const el = (k, s) => {
  const n = document.createElement(k);
  n.textContent = s;
  return n;
};
const days = ([, a, b]) =>
  (Date.parse(b + "Z") - Date.parse(a + "Z")) / 86400000;
const pct = (n, d) => (d ? ((100 * n) / d).toFixed(1) + "%" : "—");
export function summarize(records, term = "") {
  const buyers = new Map(),
    changed = [];
  let total = 0,
    extended = 0,
    moves = 0;
  for (const [id, r] of Object.entries(records)) {
    if (
      !r.pairs ||
      ![r.buyer, r.title, id]
        .join(" ")
        .toLowerCase()
        .includes(term.trim().toLowerCase())
    )
      continue;
    const count = r.events.filter((x) => days(x) > 0).length,
      yes = Number(count > 0);
    total++;
    extended += yes;
    moves += count;
    const b = buyers.get(r.buyer) || { name: r.buyer, n: 0, k: 0 };
    b.n++;
    b.k += yes;
    buyers.set(r.buyer, b);
    if (r.events.length) changed.push({ id, ...r });
  }
  return {
    total,
    extended,
    moves,
    buyers: [...buyers.values()].sort((a, b) => b.k - a.k || b.n - a.n),
    changed: changed.sort((a, b) => b.events.length - a.events.length),
  };
}
async function start() {
  const response = await fetch("./data/deadlines.json");
  if (!response.ok) throw Error("archive");
  const { editions, records } = await response.json(),
    input = $("moves-query"),
    menu = $("moves-list");
  const params = new URLSearchParams(location.search);
  input.value = params.get("historyBuyer") || "";
  function draw(preferred) {
    const s = summarize(records, input.value);
    $("moves-summary").textContent =
      editions[0].date.slice(0, 10) +
      " to " +
      editions.at(-1).date.slice(0, 10) +
      " · " +
      editions.length +
      " file editions. " +
      s.extended +
      " of " +
      s.total +
      " comparable notices gained time at least once (" +
      pct(s.extended, s.total) +
      "). " +
      s.moves +
      " extensions in all. Select a buyer below or type a name to narrow the list.";
    $("buyer-bars").replaceChildren(
      ...s.buyers.slice(0, 10).map((b) => {
        const btn = el(
          "button",
          (b.name || "Unspecified") +
            " · " +
            b.k +
            " of " +
            b.n +
            " · " +
            pct(b.k, b.n),
        );
        btn.style.setProperty("--fraction", (100 * b.k) / b.n + "%");
        btn.onclick = () => {
          input.value = b.name;
          draw();
        };
        return btn;
      }),
    );
    menu.replaceChildren(
      ...s.changed.map(
        (r) =>
          new Option(
            r.events.length + " changes · " + r.id + " · " + r.title,
            r.id,
          ),
      ),
    );
    if (s.changed.some((r) => r.id === preferred)) menu.value = preferred;
    menu.disabled = !s.changed.length;
    menu.onchange = () => {
      const r = s.changed[menu.selectedIndex],
        box = $("move-log");
      box.replaceChildren();
      if (!r) {
        box.textContent = "No deadline moves in this selection.";
        return;
      }
      box.append(el("h3", r.title), el("p", r.buyer + " · " + r.id));
      for (const e of r.events) {
        const d = days(e);
        box.append(
          el(
            "strong",
            (d > 0 ? "Extended by " : "Shortened by ") +
              Math.abs(d).toLocaleString("en-CA", {
                maximumFractionDigits: 3,
              }) +
              " days",
          ),
          el(
            "p",
            e[1].replace("T", " ") +
              " → " +
              e[2].replace("T", " ") +
              " · Observed between checks " +
              editions[e[0] - 1].seen.slice(0, 10) +
              " and " +
              editions[e[0]].seen.slice(0, 10),
          ),
        );
      }
      const share = el("a", "Link to this history");
      share.href =
        "?" +
        new URLSearchParams({ historyBuyer: input.value, historyRef: r.id }) +
        "#extensions";
      box.append(share);
      if (/^https?:\/\//.test(r.url)) {
        const a = el("a", "Original notice");
        a.href = r.url;
        box.append(" · ", a);
      }
    };
    menu.onchange();
  }
  input.oninput = () => draw();
  draw(params.get("historyRef"));
}
if (typeof document !== "undefined")
  start().catch(
    () =>
      ($("moves-summary").textContent =
        "Could not read the saved deadline history."),
  );
