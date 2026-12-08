// Fills row F-31 on card 1489 (all-features view) with the complaint bot, renamed "Complaint bot" (his go, 9 Dec 2026, on the stop 2 list).
// Usage: node specs/complaint-bot/patch_1489.js [--dry]. Backs the card up first. Run from dashboards/.
const fs = require("fs"), path = require("path"), mb = require("../../mb.js");
const OLD_META = `(31, 'Complaints & Support', 'F-31', 'Millennial Complaint Bot', 'Not measured live: no clean property or owner key checked yet', 'none')`;
const NEW_META = `(31, 'Complaints & Support', 'F-31', 'Complaint bot', 'Complaints raised through the bot (image field left empty)', 'id')`;
const ANCHOR = `  UNION ALL SELECT 'F-32'::text AS fid`;
const USE = `  UNION ALL SELECT 'F-31'::text AS fid, u.k::text AS k, u.m::timestamp AS m FROM (SELECT property_id, MAX(created_at) FROM complaints WHERE image_name IS NULL GROUP BY 1) AS u(k, m)\n`;
(async () => {
  await mb.login();
  const card = (await mb.req("/api/card/1489", "GET", null, mb.H)).json;
  fs.writeFileSync(path.join(__dirname, `backup_card_1489_${Date.now()}.json`), JSON.stringify(card));
  let q = card.dataset_query.native.query;
  if (q.includes(NEW_META)) { console.log("already patched"); return; }
  if (!q.includes(OLD_META) || !q.includes(ANCHOR)) throw new Error("card 1489 changed since it was read; not patched");
  q = q.replace(OLD_META, NEW_META).replace(ANCHOR, USE + ANCHOR);
  const r = await mb.run(q);
  if (r.error) throw new Error("patched query fails: " + r.error);
  const row = r.rows.find((x) => x[1] === "F-31");
  console.log("F-31 row:", JSON.stringify(row));
  if (process.argv.includes("--dry")) return;
  const dq = { ...card.dataset_query, native: { ...card.dataset_query.native, query: q } };
  const u = await mb.req("/api/card/1489", "PUT", { dataset_query: dq }, mb.H);
  console.log("PUT", u.status);
  if (u.status !== 200) throw new Error(JSON.stringify(u.json || u.text).slice(0, 300));
})().catch((e) => { console.error(e.message); process.exit(1); });
