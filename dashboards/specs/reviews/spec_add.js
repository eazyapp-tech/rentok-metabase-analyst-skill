// Additions (8 Dec, 20:50): executive block, tenant counts, "which properties at what level" with a Level filter.
module.exports = (S) => {
  const { NEW, NOTE, TITLE } = S; const BASE = S.Q._BASE, FACTS = S.Q._FACTS;
  const IST = (c) => `(${c} AT TIME ZONE 'Asia/Kolkata')::date`;
  const PM = `pm AS MATERIALIZED (SELECT lp.pg_id, string_agg(DISTINCT hp.pg_name, ', ') FILTER (WHERE hp.pg_name !~* '^([0-9]{4} users|users older|test account)') nm
   FROM tenant t JOIN property hp ON hp.id=t.property_id JOIN property lp ON lp.id::text=t.firebase_id
   WHERE hp.pg_id='Rt7Oa2L3A4PiHb0NvSh2rQvods93' AND t.status IN (1,2) AND LENGTH(t.firebase_id)=36 AND lp.pg_id IN (SELECT pg_id FROM base) GROUP BY 1)`;
  const NEXT = `CASE f.lvl WHEN '1 Heard back in 3 of the last 4 months' THEN 'Keep going' WHEN '2 Heard back in 2 of the last 4 months' THEN 'Help make it monthly' WHEN '3 Heard back in the last 30 days only' THEN 'Help make it monthly'
   WHEN '4 Stopped hearing back 31 to 60 days ago' THEN 'Call, restart a monthly check-in' WHEN '5 Stopped hearing back over 60 days ago' THEN 'Call, restart a monthly check-in'
   WHEN '6 Sent, never heard back' THEN CASE WHEN f.wa_owner THEN 'Check the survey reaches tenants' ELSE 'Add to survey WhatsApp' END
   ELSE 'Show Reviews, set up a monthly check-in' END`;
  const OWN = `own AS (SELECT o.pg_id, COALESCE(NULLIF(TRIM(o.company_name),''), NULLIF(TRIM(o.owner_name),''), o.pg_name, o.pg_id) nm FROM property o WHERE o.pg_number=1)`;
  // as-of now and 30 days ago, for "change vs last month"
  const ASOFX = (withNotices) => `${BASE}, ${S.Q._NOTICE},
 r AS MATERIALIZED (SELECT r.property_id, r.tenant_id, r.created_at, date_trunc('month', r.created_at AT TIME ZONE 'Asia/Kolkata') mm FROM property_review_campaign_results r JOIN base b ON b.property_id=r.property_id LEFT JOIN ncid n_ ON n_.campaign_id=r.property_review_campaigns_id WHERE r.created_at >= now() - interval '200 days' ${withNotices ? '' : 'AND n_.campaign_id IS NULL'}),
 t(k, tt) AS (VALUES (0, now()), (1, now() - interval '30 days')),
 p AS (SELECT t.k, t.tt, r.property_id, MAX(r.created_at) la, COUNT(DISTINCT r.mm) FILTER (WHERE r.mm >= date_trunc('month', t.tt AT TIME ZONE 'Asia/Kolkata') - interval '3 months') m4 FROM t JOIN r ON r.created_at <= t.tt GROUP BY 1,2,3)`;
  const ASOF = ASOFX(false);
  const big = (col, cond) => `WITH ${ASOF} SELECT ${IST("t.tt")} AS "Date", COUNT(p.property_id) FILTER (WHERE ${cond}) AS "${col}" FROM t LEFT JOIN p ON p.k=t.k GROUP BY t.tt ORDER BY t.tt`;
  const ACT_T = `act AS (SELECT COUNT(*) n FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status=1)`;
  Object.assign(NEW, {
    ex_heard: { name: "Reviews · Properties hearing from tenants, last 30 days", display: "smartscalar", vs: {},
      sql: big("Properties", "p.la > t.tt - interval '30 days'") },
    ex_power: { name: "Reviews · Properties hearing from tenants in 3 of the last 4 months", display: "smartscalar", vs: {},
      sql: big("Properties", "p.la > t.tt - interval '30 days' AND p.m4 >= 3") },
    ex_tenants: { name: "Reviews · Tenants who answered, last 30 days", display: "smartscalar", vs: {},
      sql: `WITH ${ASOF} SELECT ${IST("t.tt")} AS "Date", COUNT(DISTINCT r.tenant_id) AS "Tenants" FROM t LEFT JOIN r ON r.created_at <= t.tt AND r.created_at > t.tt - interval '30 days' GROUP BY t.tt ORDER BY t.tt` },
    ex_heard_pct: { name: "Reviews · share heard 30 days", display: "scalar", vs: { column_settings: { [JSON.stringify(["name", "of active properties"])]: { suffix: "% of active properties" } } },
      sql: S.Q.head_pct.replace(`AS "% of active properties (goal 100%)"`, `AS "of active properties"`) },
    ex_power_pct: { name: "Reviews · share 3 of 4 months", display: "scalar", vs: { column_settings: { [JSON.stringify(["name", "of active properties"])]: { suffix: "% of active properties" } } },
      sql: NEW.head_power_pct.sql.replace(`AS "% of active properties"`, `AS "of active properties"`) },
    ex_tenants_pct: { name: "Reviews · share of tenants answered", display: "scalar", vs: { column_settings: { [JSON.stringify(["name", "of active tenants"])]: { suffix: "% of active tenants" } } },
      sql: `WITH ${BASE}, ${S.Q._NOTICE}, ${ACT_T} SELECT ROUND(100.0*(SELECT COUNT(DISTINCT r.tenant_id) FROM property_review_campaign_results r JOIN base b ON b.property_id=r.property_id LEFT JOIN ncid n_ ON n_.campaign_id=r.property_review_campaigns_id JOIN tenant tt ON tt.id=r.tenant_id AND tt.status=1 AND tt.property_id=r.property_id WHERE n_.campaign_id IS NULL AND r.created_at >= now()-interval '30 days')/NULLIF((SELECT n FROM act),0),2) AS "of active tenants"` },
    ex_lever: { name: "Reviews · What this means, and the biggest lever", display: "table", vs: {},
      sql: `SELECT CASE WHEN COALESCE(SUM(x."Properties sending") FILTER (WHERE x."How tenants get the survey" LIKE 'WhatsApp%'),0)=0 THEN 'None of the ' || COALESCE(SUM(x."Properties sending"),0) || ' properties that asked tenants in the last 30 days has survey WhatsApp, so tenants only see the app pop-up, where ' || COALESCE(MAX(x."% of tenants asked who answered") FILTER (WHERE x."How tenants get the survey" LIKE 'App%'),0) || '% answer. Biggest lever: switch on survey WhatsApp.' ELSE COALESCE(MAX(x."% of tenants asked who answered") FILTER (WHERE x."How tenants get the survey" LIKE 'WhatsApp%'),0) || '% of tenants asked by WhatsApp answered, against '
        || COALESCE(MAX(x."% of tenants asked who answered") FILTER (WHERE x."How tenants get the survey" LIKE 'App%'),0) || '% of tenants asked only by the app pop-up. Only ' || COALESCE(SUM(x."Properties sending") FILTER (WHERE x."How tenants get the survey" LIKE 'WhatsApp%'),0)
        || ' of ' || COALESCE(SUM(x."Properties sending"),0) || ' properties that asked tenants in the last 30 days have WhatsApp. Biggest lever: switch on survey WhatsApp for the rest.' END AS "What this means, and the biggest lever"
        FROM (${S.Q.reach}) x` },
    ex_power_all: { name: "Reviews · 3 of 4 months, with daily notices", display: "scalar", vs: { column_settings: { [JSON.stringify(["name", "with daily notices"])]: { suffix: " with daily notices" } } },
      sql: `WITH ${ASOFX(true)} SELECT COUNT(p.property_id) FILTER (WHERE p.la > t.tt - interval '30 days' AND p.m4 >= 3) AS "with daily notices" FROM t LEFT JOIN p ON p.k=t.k WHERE t.k=0` },
    ex_heard_all: { name: "Reviews · heard 30 days, with daily notices", display: "scalar", vs: { column_settings: { [JSON.stringify(["name", "with daily notices"])]: { suffix: " with daily notices" } } },
      sql: `WITH ${ASOFX(true)} SELECT COUNT(p.property_id) FILTER (WHERE p.la > t.tt - interval '30 days') AS "with daily notices" FROM t LEFT JOIN p ON p.k=t.k WHERE t.k=0` },
    ex_tenants_all: { name: "Reviews · tenants answered 30 days, with daily notices", display: "scalar", vs: { column_settings: { [JSON.stringify(["name", "with daily notices"])]: { suffix: " with daily notices" } } },
      sql: `WITH ${ASOFX(true)} SELECT COUNT(DISTINCT r.tenant_id) AS "with daily notices" FROM r WHERE r.created_at > now() - interval '30 days'` },
    tenants30: { name: "Reviews · Tenants at properties that sent a survey in the last 30 days", display: "table", vs: { column_settings: { [JSON.stringify(["name", "% of active tenants"])]: { suffix: "%" } } },
      sql: `WITH ${FACTS},
 sp AS MATERIALIZED (SELECT property_id FROM f WHERE sends30>0),
 at AS MATERIALIZED (SELECT t.id FROM tenant t JOIN sp ON sp.property_id=t.property_id WHERE t.status=1),
 asked AS MATERIALIZED (SELECT DISTINCT c.tenant_id FROM property_review_campaigns c JOIN sp ON sp.property_id=c.property_id WHERE c.created_at>=now()-interval '30 days'),
 ans AS MATERIALIZED (SELECT DISTINCT r.tenant_id FROM property_review_campaign_results r JOIN sp ON sp.property_id=r.property_id WHERE r.created_at>=now()-interval '30 days'),
 x AS (SELECT at.id, (a.tenant_id IS NOT NULL) asked, (n.tenant_id IS NOT NULL) ans FROM at LEFT JOIN asked a ON a.tenant_id=at.id LEFT JOIN ans n ON n.tenant_id=at.id)
 SELECT v.k AS "Active tenants at these properties", v.n AS "Tenants", ROUND(100.0*v.n/NULLIF((SELECT COUNT(*) FROM x),0),1) AS "% of active tenants" FROM (VALUES
  (1,'All active tenants',(SELECT COUNT(*) FROM x)),
  (2,'Asked at least once',(SELECT COUNT(*) FROM x WHERE asked)),
  (3,'Asked, and answered',(SELECT COUNT(*) FROM x WHERE asked AND ans)),
  (4,'Asked, no answer',(SELECT COUNT(*) FROM x WHERE asked AND NOT ans)),
  (5,'Not asked in the last 30 days',(SELECT COUNT(*) FROM x WHERE NOT asked))) v(o,k,n) ORDER BY v.o` },
    props: { name: "Reviews · Every active property, its level and next action", display: "table", vs: {},
      sql: `WITH ${FACTS}, ${OWN}, ${PM},
 act AS (SELECT t.property_id, COUNT(*) n FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status=1 GROUP BY 1),
 na AS (SELECT c.property_id, COUNT(DISTINCT c.tenant_id) n FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id LEFT JOIN ncid n_ ON n_.campaign_id=c.campaign_id
   WHERE n_.campaign_id IS NULL AND c.created_at>=now()-interval '30 days' AND NOT EXISTS (SELECT 1 FROM property_review_campaign_results r WHERE r.tenant_id=c.tenant_id AND r.property_id=c.property_id AND r.property_review_campaigns_id=c.campaign_id) GROUP BY 1)
 SELECT f.pg_name AS "Property", own.nm AS "Owner", pr.city AS "City", COALESCE(pm.nm,'not assigned') AS "Portfolio manager", f.lvl AS "Level", ${NEXT} AS "Next action",
  COALESCE(act.n,0) AS "Active tenants", f.tenants_asked30 AS "Tenants asked (30 days)", f.tenants_ans30 AS "Tenants answered (30 days)", COALESCE(na.n,0) AS "Asked, no answer (30 days)",
  ${IST("f.last_ans")} AS "Last answer"
 FROM f JOIN property pr ON pr.id=f.property_id LEFT JOIN own ON own.pg_id=f.pg_id LEFT JOIN pm ON pm.pg_id=f.pg_id LEFT JOIN act ON act.property_id=f.property_id LEFT JOIN na ON na.property_id=f.property_id
 WHERE TRUE [[AND f.lvl = {{level}}]] [[AND (COALESCE(own.nm, f.pg_id) ILIKE '%' || {{owner}} || '%' OR f.pg_name ILIKE '%' || {{owner}} || '%')]] ORDER BY f.lvl, f.tenants_ans30 DESC, COALESCE(act.n,0) DESC` },
    owners_lvl: { name: "Reviews · Which owners, at what level", display: "table", vs: {},
      sql: `WITH ${FACTS}, ${OWN}, ${PM},
 act AS (SELECT t.property_id, COUNT(*) n FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status=1 GROUP BY 1)
 SELECT MAX(COALESCE(own.nm, f.pg_id)) AS "Owner", COALESCE(MAX(pm.nm),'not assigned') AS "Portfolio manager", MIN(f.lvl) AS "Highest level among its properties", COUNT(*) FILTER (WHERE f.ever_sent AND f.lvl >= '4') AS "Properties not hearing back now",
  COUNT(*) FILTER (WHERE f.ever_sent) AS "Properties that ever sent", COUNT(*) AS "Active properties", SUM(COALESCE(act.n,0)) AS "Active tenants",
  SUM(f.tenants_asked30) AS "Tenants asked (30 days)", SUM(f.tenants_ans30) AS "Tenants answered (30 days)", ${IST("MAX(f.last_ans)")} AS "Last answer"
 FROM f LEFT JOIN own ON own.pg_id=f.pg_id LEFT JOIN pm ON pm.pg_id=f.pg_id LEFT JOIN act ON act.property_id=f.property_id
 WHERE TRUE [[AND (COALESCE(own.nm, f.pg_id) ILIKE '%' || {{owner}} || '%' OR f.pg_name ILIKE '%' || {{owner}} || '%')]] GROUP BY f.pg_id HAVING TRUE [[AND MIN(f.lvl) = {{level}}]] ORDER BY MIN(f.lvl), SUM(f.tenants_ans30) DESC, SUM(COALESCE(act.n,0)) DESC` },
  });
  Object.assign(NOTE, {
    ex_power_all: "The same count with daily notices included.", ex_heard_all: "The same count with daily notices included.", ex_tenants_all: "The same count with daily notices included.",
    ex_heard: "Active properties where at least one tenant answered a survey in the last 30 days. Daily notices are left out (see Words on this page). The change compares with the same count 30 days ago, among properties active today.",
    ex_power: "The one number to watch: answers in 3 of the last 4 calendar months, one of them in the last 30 days. Not every month: one month can be missed. The change compares with the same rule 30 days ago, among properties active today.",
    ex_tenants: "Tenants at active properties who answered at least one survey in the last 30 days. The change compares with the 30 days before. It includes tenants who have since moved out, so it can be higher than the tenant table under How are tenants asked, which counts active tenants only.",
    ex_heard_pct: "Out of all active properties.", ex_power_pct: "Out of all active properties.", ex_tenants_pct: "Active tenants who answered in the last 30 days, out of all active tenants at active properties. Tenants who have moved out are left out of both sides.",
    ex_lever: "Built from the WhatsApp vs pop-up numbers under How are tenants asked, so it updates with the data and the filter.",
    tenants30: "Only active tenants at properties that sent at least one survey in the last 30 days. Asked = got at least one survey in the last 30 days. Asked, and answered plus Asked, no answer = Asked at least once; Asked plus Not asked = All active tenants.",
    props: "Every active property, with its level and next action. Metabase shows the first 2,000 rows here; download the card (the arrow at its top right) for all of them. Use the Level filter at the top to list one level, for example 1 Heard back in 3 of the last 4 months, or 7 Never sent for the working list. Asked, no answer = tenants asked in the last 30 days who answered nothing in that time. Tenants asked counts everyone asked in 30 days, including tenants who have since moved out, so it can be more than Active tenants.",
    owners_lvl: "The same, one row per owner account. An owner takes the highest level any of its properties reaches (level 1 is the highest), so Properties not hearing back now shows the weaker ones behind it. The Level filter picks owners by the highest level any of their properties reaches.",
  });
  Object.assign(TITLE, {
    ex_heard: "Properties hearing from tenants (30 days)", ex_power: "Properties hearing from tenants in 3 of the last 4 months", ex_tenants: "Tenants who answered (30 days)",
    ex_power_all: "with daily notices", ex_heard_all: "with daily notices", ex_tenants_all: "with daily notices", ex_heard_pct: "of active properties", ex_power_pct: "of active properties", ex_tenants_pct: "of active tenants",
    ex_lever: "What this means, and the biggest lever", tenants30: "Tenants at properties that asked in the last 30 days", props: "Every active property, its level and next action", owners_lvl: "Which owners, at what level",
  });
  S.PARAMS = { saleshub: "saleshub_param", level: "level_param", owner: "owner_param" };
  S.EXTRA_PARAMS = [{ id: "level_param", name: "Level", slug: "level", type: "category", sectionId: "string", values_source_type: "static-list",
    values_source_config: { values: ["1 Heard back in 3 of the last 4 months", "2 Heard back in 2 of the last 4 months", "3 Heard back in the last 30 days only", "4 Stopped hearing back 31 to 60 days ago", "5 Stopped hearing back over 60 days ago", "6 Sent, never heard back", "7 Never sent"] } },
    { id: "owner_param", name: "Owner or property", slug: "owner", type: "category", sectionId: "string" }];
  const K = (card, w, h) => ({ card, w, h }); const H = (t) => ({ text: `## ${t}`, w: 24, h: 1 });
  const L = S.layout; const i1 = L.findIndex((x) => x.text === "## 1. Where are we against the goal?");
  // executive block replaces the five scalars of section 1
  const exec = [{ text: "## At a glance", w: 24, h: 1 }, K("ex_power", 8, 3), K("ex_heard", 8, 3), K("ex_tenants", 8, 3), K("ex_power_pct", 8, 1), K("ex_heard_pct", 8, 1), K("ex_tenants_pct", 8, 1), K("ex_power_all", 8, 1), K("ex_heard_all", 8, 1), K("ex_tenants_all", 8, 1), K("ex_lever", 24, 3)];
  const j = L.findIndex((x) => x.card === "chain");
  L.splice(i1, j - i1, ...exec, H("1. Where are we against the goal?"));
  const i5 = L.findIndex((x) => x.text === "## 6. What are tenants saying, and does it help the owner?");
  L.splice(i5, 0, K("tenants30", 24, 5));
  const ip = L.findIndex((x) => x.card === "props"); L.splice(ip, 1);
  const i8 = L.findIndex((x) => x.text?.startsWith("## 10."));
  L.splice(i8, 0, H("9. Which properties and owners, at what level"), K("props", 24, 10), K("owners_lvl", 24, 10));
  // one sentence per row: a Metabase table cell does not wrap, so a long sentence was cut off on the dashboard
  S.NEW.ex_lever.sql = `SELECT s AS "What this means, and the biggest lever" FROM (${S.NEW.ex_lever.sql}) z, regexp_split_to_table(z."What this means, and the biggest lever", '(?<=\\.) ') s`;
};
