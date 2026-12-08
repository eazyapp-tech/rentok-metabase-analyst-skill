// Writes the artifact page for one feature from its Metabase spec: the same questions, notes and cards, in the same order.
// Usage: node artifacts/page.js specs/<feature>  -> artifacts/<feature>/index.html and cards.js (lib.js is shared)
// The page reads one dataset, "snapshot", a JSON file that verify.js writes only when every check passes.
const path = require("path"), fs = require("fs");
const dir = path.resolve(process.argv[2]), f = path.basename(dir), S = require(path.join(dir, "spec.js"));
const B = JSON.parse(fs.readFileSync(path.join(dir, "built.json")));
const out = path.join(__dirname, f); fs.mkdirSync(out, { recursive: true });
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "<code>$1</code>")
  .replace(/\[(.+?)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
const md = (txt) => txt.split(/\n\s*\n/).filter((b) => b.trim()).map((blk) => { const lines = blk.split("\n");
  if (lines.every((l) => /^\s*[-*] /.test(l) || !l.trim())) return "<ul>" + lines.filter((l) => l.trim()).map((l) => `<li>${inline(l.replace(/^\s*[-*] /, ""))}</li>`).join("") + "</ul>";
  const h = blk.match(/^(#{1,3}) (.+)$/); if (h && lines.length === 1) return `<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`;
  return `<p>${lines.map(inline).join("<br>")}</p>`; }).join("\n");
const kind = (k) => { const d = S.NEW[k]?.display; if (S.PAGE_CHART?.[k]) return "chart"; return d === "scalar" || d === "smartscalar" ? "kpi" : ["combo", "line", "area"].includes(d) ? "chart" : "table"; };
const title = (k) => S.TITLE[k] ?? (S.NEW[k]?.name || k).replace(/^[^·]*· /, "");
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const metabase = `https://metabase.rentok.com/dashboard/${B.did}`;
const keys = [...new Set(S.layout.filter((x) => x.card).map((x) => x.card))].filter((k) => !(k.endsWith("_tbl") && kind(k.slice(0, -4)) === "chart"));
const metrics = (k) => S.PAGE_CHART?.[k] || S.NEW[k]?.vs?.["graph.metrics"] || null;

let html = `<meta name="dash-one-writer">\n<meta name="dash-form" content="dashboard">\n<style>\n${fs.readFileSync(path.join(__dirname, "style.css"), "utf8")}</style>\n<div class="ad">\n`;
const [first, ...rest] = S.layout; const t1 = first.text.match(/^# (.+)$/m)?.[1] || f;
const hasLever = keys.includes("ex_lever");
html += `<header id="top"><h1>${inline(t1)}</h1>\n${hasLever ? '<p class="ad-lead dash-skeleton" data-draw="lever">—</p>\n' : ""}`;
html += `<p class="ad-meta">Numbers as of <span class="dash-skeleton" data-draw="updated" data-source="snapshot">—</span>. Refreshed every morning at 8 AM IST from production. Filters (Sales Hub, level, owner search) and full lists are on the <a href="${metabase}" target="_blank" rel="noopener">Metabase dashboard</a>.</p>\n`;
html += md(first.text.replace(/^# .+$/m, "").split(/\n\s*\n/).filter((b) => !b.startsWith("**How to read this page:**")).join("\n\n")) + `<p><strong>How to read this page:</strong> each heading is a question, and the line under each card title says what it counts. Counts cover the 30 days up to now unless a card says otherwise; months and weeks are IST. Point at a chart for its numbers, and open Sources to see any card's rows.</p>\n</header>\n`;
const noFilter = (t) => t.replace(/ Type part of an owner or property name in \*\*Owner or property\*\* to narrow it\./, " The owner filter is on the Metabase dashboard.").replace(/ Click the column to filter to one manager\./, "");
let grid = null; const close = () => { if (grid) { html += "</div>\n"; grid = null; } };
for (const it of rest) {
  if (it.card && !keys.includes(it.card)) continue;
  if (it.text) { close(); const h = it.text.match(/^## (.+)$/); html += h && !it.text.includes("\n") ? `<h2 id="${slug(h[1])}">${inline(h[1])}</h2>\n` : `<div class="ad-text">${md(noFilter(it.text))}</div>\n`; continue; }
  const k = it.card, kd = kind(k);
  if (kd === "kpi") { if (!grid) { html += '<div class="ad-kpis">\n'; grid = "kpi"; }
    html += `<div class="ad-card" id="${k}"><div class="ad-label">${inline(title(k))}</div><div class="dash-skeleton" data-draw="${k}" data-source="${k}" data-fetchpriority="high">—</div></div>\n`; continue; }
  close(); html += `<section class="ad-card ad-wide" id="${k}"><h3>${inline(title(k))}</h3>${S.NOTE[k] ? `<p class="ad-note">${inline(S.NOTE[k])}</p>` : ""}\n`;
  if (kd === "chart") html += `<div class="ad-chartbox" data-draw="${k}-chart" data-source="${k}"></div>\n`;
  html += `<div class="dash-skeleton ad-tablebox" data-draw="${k}" data-source="${k}"${kd === "chart" ? ' data-fetchpriority="low"' : ""}>—</div></section>\n`;
}
close();
html += `<footer class="ad-note">Every number comes from one file of the Metabase cards above, saved each morning after ${"the dashboard's"} checks pass (sums agree, filters list what they say, counts match the tables). If a check fails, the file is not replaced and the date above stays old. Open Sources to see each card's rows.</footer>\n</div>\n<script src="lib.js"></script>\n<script src="cards.js"></script>\n`;
fs.writeFileSync(path.join(out, "index.html"), html);

const C = Object.fromEntries(keys.map((k) => [k, [title(k), `Metabase card ${B.ids[k]}, no filter`, kind(k), metrics(k)]]));
let js = `// Cards of Metabase dashboard ${B.did}: each is one card's rows, read from the snapshot file. Generated by artifacts/page.js.
const CARDS = ${JSON.stringify(C)};
for (const [k, [title, description, kind, metrics]] of Object.entries(CARDS)) {
  dash.calc(k, { inputs: ['snapshot'], title, description, fn: (snapshot) => AD.rows(snapshot, k) });
  dash.draw(k, (el) => (kind === 'kpi' ? AD.kpi : AD.table)(el, k));
  if (kind === 'chart') dash.draw(k + '-chart', (el) => AD.chart(el, k, metrics));
}
${hasLever ? "dash.draw('lever', (el) => AD.lever(el));\n" : ""}dash.draw('updated', (el) => AD.updated(el));
`;
fs.writeFileSync(path.join(out, "cards.js"), js);
fs.writeFileSync(path.join(out, "meta.json"), JSON.stringify({ feature: f, did: B.did, title: t1, metabase, keys }, null, 1));
console.log(f, "page", html.length, "bytes,", keys.length, "cards; cards.js", js.length);
