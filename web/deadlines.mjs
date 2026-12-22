import { noticeSearch } from "./model.mjs?v=2";

// Both closings use the same fixed source offset, including across DST.
const stamp = (s) => Date.parse(s + "-05:00");
const elapsed = ([, before, after]) => stamp(after) - stamp(before);
const count = (n) => n.toLocaleString("en-CA");
const pct = (n, d) => ((100 * n) / d).toFixed(1) + "%";
const date = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});
const day = (iso) => date.format(Date.parse(iso.slice(0, 10) + "T00:00Z"));
const clock = (iso) => day(iso) + " · " + iso.slice(11, 19).replace(/^(\d\d:\d\d):00$/, "$1");

export function duration(ms) {
  if (!ms) return "No net change";
  let seconds = Math.abs(ms) / 1000;
  const parts = [];
  for (const [unit, size] of [["day", 86400], ["hr", 3600], ["min", 60], ["sec", 1]]) {
    const n = Math.floor(seconds / size);
    if (n) parts.push(count(n) + " " + unit + (unit === "day" && n !== 1 ? "s" : ""));
    seconds %= size;
  }
  return parts.join(" ") + (ms > 0 ? " later" : " earlier");
}

// Sum only differences observed within valid pairs. A reference may have gaps.
export const netChange = (events) => events.reduce((sum, event) => sum + elapsed(event), 0);

export function summarize(records, term = "", exactBuyer = false) {
  const buyers = new Map(), changed = [];
  let total = 0, extended = 0, moves = 0;
  const query = term.trim().toLowerCase();
  for (const [id, r] of Object.entries(records)) {
    if (!r.pairs) continue;
    if (exactBuyer ? r.buyer !== term : ![r.buyer, r.title, id].join(" ").toLowerCase().includes(query))
      continue;
    const later = r.events.filter((event) => elapsed(event) > 0).length;
    const yes = Number(later > 0);
    total++;
    extended += yes;
    moves += later;
    const b = buyers.get(r.buyer) || { name: r.buyer, n: 0, k: 0 };
    b.n++;
    b.k += yes;
    buyers.set(r.buyer, b);
    if (r.events.length) changed.push({ id, ...r });
  }
  return {
    total, extended, moves,
    buyers: [...buyers.values()].sort((a, b) => b.k - a.k || b.n - a.n),
    changed: changed.sort((a, b) => b.events.length - a.events.length),
  };
}

const $ = (id) => document.getElementById(id);
function el(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}
function link(text, href) {
  const a = el("a", text);
  a.href = href;
  return a;
}

function closing(iso) {
  const time = el("time", clock(iso));
  time.dateTime = iso + "-05:00";
  return time;
}

function timeline(events, editions) {
  const list = el("ol", "", "history-timeline");
  const evidence = el("details", "", "history-checks");
  evidence.append(el("summary", "File dates and check times (UTC)"));
  const checks = el("ol");
  for (const event of events) {
    const [i, before, after] = event;
    const change = elapsed(event);
    const item = el("li", "", change < 0 ? "earlier" : "later");
    const caption = el("div");
    caption.append(el("strong", duration(change)), el("span", day(editions[i].date) + " file"));
    const times = el("div");
    const arrow = el("span", "→");
    arrow.setAttribute("aria-hidden", "true");
    times.append(closing(before), arrow, closing(after));
    item.append(caption, times);
    list.append(item);
    const check = el("li");
    for (const edition of [editions[i - 1], editions[i]]) {
      check.append(el("div", "File " + clock(edition.date) + " · Checked " + clock(edition.seen)));
    }
    checks.append(check);
  }
  evidence.append(checks);
  return [list, evidence];
}

function showNotice(record, editions, filter) {
  const box = $("move-log");
  box.replaceChildren();
  if (!record) {
    box.append(el("p", "No deadline changes match. Try a shorter search or clear the filter."));
    return;
  }
  const { id, title, buyer, pairs, events, url } = record;
  box.append(el("h3", title || id), el("p", [buyer, title && id].filter(Boolean).join(" · ")));
  if (events?.length) {
    const total = el("p", "", "history-net");
    if (events.length > 1) {
      total.append(el("strong", duration(netChange(events))), " across " + count(events.length) + " observed changes · ");
    }
    total.append("Closing times in UTC−05:00");
    box.append(total, ...timeline(events, editions));
  } else if (record.close) {
    const last = el("p", pairs
      ? "No change found in consecutive editions. "
      : "Too few consecutive readings to compare. ");
    last.append("Closing time in the " + day(editions[record.last].date) + " file was ",
      closing(record.close), " UTC−05:00.");
    box.append(last);
  } else {
    box.append(el("p", "No dated closing time for this reference in the archive."));
  }
  const links = el("div", "", "history-links");
  const params = new URLSearchParams({ ...filter, historyRef: id });
  links.append(link("Link to this history", "./?" + params + "#extensions"));
  links.append(link("Check latest file", "./?" + new URLSearchParams({ ref: id }) + "#matches"));
  if (/^https?:\/\//i.test(url)) links.append(link("Original notice", url));
  links.append(link("Search CanadaBuys", noticeSearch({ ref: id })));
  box.append(links);
}

function buyerRow(buyer, choose) {
  const { name, n, k } = buyer;
  const button = el("button");
  button.type = "button";
  button.style.setProperty("--fraction", pct(k, n));
  button.append(el("span", name || "Buyer unspecified"), el("span", count(k) + " of " + count(n)),
    el("strong", pct(k, n)));
  button.onclick = () => choose(name);
  return button;
}

async function start() {
  const input = $("moves-query"), menu = $("moves-list");
  const response = await fetch("./data/deadlines.json");
  if (!response.ok) throw Error("archive");
  const { editions, records } = await response.json();
  const summary = $("moves-summary"), bars = $("buyer-bars");
  const params = new URLSearchParams(location.search);
  input.value = params.get("historyBuyer") || "";
  let exactBuyer = params.get("historyExact") === "1" ? input.value : null;

  const layout = el("div", "", "history-grid");
  input.closest("label").before(layout);
  const search = el("div", "", "history-search");
  input.placeholder = "Search the archive";
  const clear = el("button", "Clear");
  clear.type = "button";
  clear.setAttribute("aria-label", "Clear history filter");
  search.append(input.closest("label"), clear);
  const buyers = el("div", "", "history-buyers");
  const buyerPrompt = el("p");
  const skip = link("Skip the buyer list", "#history-download");
  skip.className = "history-skip";
  document.querySelector('#extensions a[href="./data/deadlines.json"]').id = "history-download";
  buyers.append(el("h3", "Extended at least once"), buyerPrompt, skip, bars);
  const notice = el("div", "", "history-notice");
  const picker = el("div", "", "history-picker");
  const position = el("span", "", "history-position");
  position.setAttribute("role", "status");
  $("move-log").setAttribute("aria-live", "polite");
  const previous = el("button", "←"), next = el("button", "→");
  for (const [button, step, label] of [[previous, -1, "Previous"], [next, 1, "Next"]]) {
    button.type = "button";
    button.setAttribute("aria-label", label + " changed notice");
    button.onclick = () => {
      menu.selectedIndex += step;
      menu.onchange();
    };
  }
  picker.append(menu.closest("label"), previous, next);
  notice.append(position, picker, $("move-log"));
  layout.append(search, summary, notice, buyers);
  const period = editions.length
    ? count(editions.length) + " file editions · " + day(editions[0].date) + " – " + day(editions.at(-1).date)
    : "No saved editions yet";

  function draw(preferred) {
    // A direct link can point to a reference with no moves. Never substitute another notice.
    const selected = preferred && Object.hasOwn(records, preferred) ? records[preferred] : null;
    if (preferred && !selected?.events.length) {
      input.value = preferred;
      exactBuyer = null;
    }
    const term = exactBuyer ?? input.value;
    const s = summarize(records, term, exactBuyer !== null);
    const filter = term ? { historyBuyer: term } : {};
    if (exactBuyer !== null) {
      filter.historyExact = "1";
      input.value = exactBuyer || "Buyer unspecified";
    }
    clear.hidden = !input.value;
    summary.replaceChildren(el("span", period));
    if (s.total) {
      summary.append(el("strong", pct(s.extended, s.total)), el("span",
        count(s.extended) + " of " + count(s.total) + " comparable notices gained time at least once. " +
        count(s.moves) + (s.moves === 1 ? " extension." : " extensions.")));
    } else {
      summary.append(el("span", "No comparable notices in this selection."));
    }
    buyers.hidden = !s.buyers.length || exactBuyer !== null;
    buyerPrompt.textContent = s.buyers.length > 1
      ? "Choose from " + count(s.buyers.length) + " buyers to filter the history."
      : "Select the buyer to see all their notices.";
    bars.replaceChildren(...s.buyers.map((b) => buyerRow(b, (name) => {
      exactBuyer = name;
      draw();
      input.focus();
    })));
    bars.scrollTop = 0;

    const id = preferred || term.trim();
    const direct = selected || (Object.hasOwn(records, id) ? records[id] : null);
    const inMenu = s.changed.some((r) => r.id === id);
    const single = !!(preferred || direct) && !inMenu;
    menu.replaceChildren(...s.changed.map((r) => new Option((r.title ? r.title + " · " : "") + r.id, r.id)));
    if (inMenu) menu.value = id;
    menu.disabled = picker.hidden = single || !s.changed.length;
    position.hidden = picker.hidden;
    notice.classList.toggle("history-direct", picker.hidden);
    menu.onchange = () => {
      previous.disabled = menu.selectedIndex <= 0;
      next.disabled = menu.selectedIndex >= s.changed.length - 1;
      position.textContent = count(menu.selectedIndex + 1) + " of " + count(s.changed.length);
      showNotice(single ? { id, ...direct } : s.changed[menu.selectedIndex], editions, filter);
    };
    menu.onchange();
  }

  input.oninput = () => {
    exactBuyer = null;
    draw();
  };
  clear.onclick = () => {
    input.value = "";
    input.oninput();
    input.focus();
  };
  draw(params.get("historyRef"));
}

if (typeof document !== "undefined")
  start().catch(() => {
    $("moves-summary").textContent = "Could not read the saved deadline history.";
    $("moves-list").disabled = $("moves-query").disabled = true;
  });
