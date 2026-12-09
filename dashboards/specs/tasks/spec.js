// One-page spec for "Feature: Tasks (active properties)". build.js turns it into cards and layout; verify.js runs every card and S.checks.
// Definitions signed off by Sanchay, 8 Dec 2026: adopted = the team completed at least one task in the last 30 days.
const FIL = `[[AND CASE {{saleshub}} WHEN 'Any Sales Hub account' THEN x.saleshub_live_owner WHEN 'Paid plan running today' THEN x.saleshub_paid_owner WHEN 'Not in Sales Hub' THEN NOT x.saleshub_live_owner ELSE TRUE END]]`;
const BASE = `base AS MATERIALIZED (SELECT x.property_id, x.pg_id, x.pg_name, x.saleshub_paid_owner FROM {{#1480-active-rentok-properties-base}} x WHERE TRUE ${FIL})`;
const NOW = `(now() AT TIME ZONE 'Asia/Kolkata')`, M0 = `date_trunc('month', ${NOW})`;
const IST = (c) => `(${c} AT TIME ZONE 'Asia/Kolkata')::date`;
// created_at, submitted_at and the like are stored as UTC clock time with no zone (checked 9 Dec 2026 against now()); invoices.paid_date is stored as India clock time
const ISTU = (c) => `((${c} AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')::date`;
const KIND = `CASE WHEN s.system_purpose='room_cleaning' THEN 'Daily room cleaning' ELSE 'Owner checklist, ' || COALESCE(replace(s.frequency,'_',' '),'one time') END`;
// every task row of an active property, created by its schedules
const TI = `ti AS MATERIALIZED (SELECT i.id, s.property_id, i.created_at, (i.submitted_at AT TIME ZONE 'Asia/Kolkata') submitted_at, i.team_member_id, (i.latitude IS NOT NULL) has_loc, (s.system_purpose='room_cleaning') rc, ${KIND} kind
   FROM task_instance i JOIN task_schedule s ON s.id=i.schedule_id JOIN base b ON b.property_id=s.property_id)`;
const FACTS = `${BASE}, ${TI},
 tpl AS MATERIALIZED (SELECT DISTINCT t.pg_id FROM task_template t JOIN base b ON b.pg_id=t.pg_id),
 sch AS MATERIALIZED (SELECT s.property_id, BOOL_OR(s.is_active) act, BOOL_OR(s.is_active AND s.system_purpose='room_cleaning') rc_on, BOOL_OR(s.is_active AND COALESCE(s.system_purpose,'')<>'room_cleaning') own_on
   FROM task_schedule s JOIN base b ON b.property_id=s.property_id GROUP BY 1),
 agg AS MATERIALIZED (SELECT property_id, COUNT(*) FILTER (WHERE created_at>=now()-interval '30 days') sent30, COUNT(*) FILTER (WHERE submitted_at>=now()-interval '30 days') done30,
   COUNT(*) FILTER (WHERE submitted_at>=now()-interval '30 days' AND rc) rc_done30, COUNT(DISTINCT team_member_id) FILTER (WHERE submitted_at>=now()-interval '30 days') members30,
   COUNT(*) FILTER (WHERE submitted_at>=now()-interval '30 days' AND has_loc) loc30, MAX(created_at) last_sent, MAX(submitted_at) last_done,
   COUNT(DISTINCT date_trunc('month', (submitted_at AT TIME ZONE 'Asia/Kolkata'))) FILTER (WHERE (submitted_at AT TIME ZONE 'Asia/Kolkata') >= ${M0} - interval '3 months') m4
   FROM ti GROUP BY 1),
 f AS MATERIALIZED (SELECT b.property_id, b.pg_id, b.pg_name, b.saleshub_paid_owner paid, (tp.pg_id IS NOT NULL) has_tpl, (sc.property_id IS NOT NULL) ever_set, COALESCE(sc.act,false) running,
   COALESCE(sc.rc_on,false) rc_on, COALESCE(sc.own_on,false) own_on, COALESCE(a.sent30,0) sent30, COALESCE(a.done30,0) done30, COALESCE(a.rc_done30,0) rc_done30,
   COALESCE(a.members30,0) members30, COALESCE(a.loc30,0) loc30, a.last_sent, a.last_done, COALESCE(a.m4,0) m4,
   CASE WHEN a.last_done>=now()-interval '30 days' AND a.m4>=3 THEN '1 Submitting in 3 of the last 4 months'
        WHEN a.last_done>=now()-interval '30 days' AND a.m4>=2 THEN '2 Submitting in 2 of the last 4 months'
        WHEN a.last_done>=now()-interval '30 days' THEN '3 Submitting in the last 30 days only'
        WHEN a.last_done>=now()-interval '60 days' THEN '4 Stopped submitting 31 to 60 days ago'
        WHEN a.last_done IS NOT NULL THEN '5 Stopped submitting over 60 days ago'
        WHEN sc.property_id IS NOT NULL THEN '6 Set up, never done'
        ELSE '7 Never set up' END lvl
  FROM base b LEFT JOIN tpl tp ON tp.pg_id=b.pg_id LEFT JOIN sch sc ON sc.property_id=b.property_id LEFT JOIN agg a ON a.property_id=b.property_id)`;
const OWN = `own AS MATERIALIZED (SELECT o.pg_id, COALESCE(NULLIF(TRIM(o.company_name),''), NULLIF(TRIM(o.owner_name),''), o.pg_name, o.pg_id) nm FROM property o WHERE o.pg_number=1 AND o.pg_id IN (SELECT pg_id FROM base))`;
const PM = `pm AS MATERIALIZED (SELECT lp.pg_id, string_agg(DISTINCT hp.pg_name, ', ') FILTER (WHERE hp.pg_name !~* '^([0-9]{4} users|users older|test account)') nm
   FROM tenant t JOIN property hp ON hp.id=t.property_id JOIN property lp ON lp.id::text=t.firebase_id
   WHERE hp.pg_id='Rt7Oa2L3A4PiHb0NvSh2rQvods93' AND t.status IN (1,2) AND LENGTH(t.firebase_id)=36 AND lp.pg_id IN (SELECT pg_id FROM base) GROUP BY 1)`;
const ACTT = `act AS MATERIALIZED (SELECT t.property_id, COUNT(*) n FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status=1 GROUP BY 1)`;
const OWNF = (o, p) => `[[AND (COALESCE(own.nm, ${o}) ILIKE '%' || {{owner}} || '%' OR ${p} ILIKE '%' || {{owner}} || '%')]]`;
const NEXT = `CASE f.lvl WHEN '1 Submitting in 3 of the last 4 months' THEN 'Keep going' WHEN '2 Submitting in 2 of the last 4 months' THEN 'Help make it a habit' WHEN '3 Submitting in the last 30 days only' THEN 'Help make it a habit'
   WHEN '4 Stopped submitting 31 to 60 days ago' THEN 'Call and restart' WHEN '5 Stopped submitting over 60 days ago' THEN 'Call and restart' WHEN '6 Set up, never done' THEN 'Check the team gets the link, reassign'
   ELSE CASE WHEN f.has_tpl THEN 'Help set up the first schedule' ELSE 'Show Tasks' END END`;
const LVDEF = `(VALUES ('1 Submitting in 3 of the last 4 months','Tasks submitted in 3 of the last 4 months, one of them in the last 30 days'),('2 Submitting in 2 of the last 4 months','Submitted in the last 30 days and in 2 of the last 4 months'),
  ('3 Submitting in the last 30 days only','Submitted in the last 30 days only'),('4 Stopped submitting 31 to 60 days ago','Last task submitted 31 to 60 days ago'),('5 Stopped submitting over 60 days ago','Submitted before, nothing in 60 days'),
  ('6 Set up, never done','Has a task schedule, no task ever submitted'),('7 Never set up','No task schedule')) lv(lvl, means)`;
const pct = (n, d) => `ROUND(100.0*${n}/NULLIF(${d},0),1)`;
const sfx = (c, s) => ({ column_settings: { [JSON.stringify(["name", c])]: { suffix: s } } });
const ax = (x, y) => ({ "graph.x_axis.title_text": x, "graph.y_axis.title_text": y, "graph.show_values": true });

// as of now and 30 days ago, for "change vs last month"
const ASOF = `${BASE},
 r AS MATERIALIZED (SELECT s.property_id, (i.submitted_at AT TIME ZONE 'Asia/Kolkata') submitted_at, date_trunc('month', i.submitted_at) mm FROM task_instance i JOIN task_schedule s ON s.id=i.schedule_id JOIN base b ON b.property_id=s.property_id
   WHERE i.submitted_at >= now() - interval '200 days'),
 t(k, tt) AS (VALUES (0, now()), (1, now() - interval '30 days')),
 p AS (SELECT t.k, r.property_id, MAX(r.submitted_at) la, COUNT(DISTINCT r.mm) FILTER (WHERE r.mm >= date_trunc('month', t.tt AT TIME ZONE 'Asia/Kolkata') - interval '3 months') m4 FROM t JOIN r ON r.submitted_at <= t.tt GROUP BY 1,2)`;
const big = (cond) => `WITH ${ASOF} SELECT ${IST("t.tt")} AS "Date", COUNT(p.property_id) FILTER (WHERE ${cond}) AS "Properties" FROM t LEFT JOIN p ON p.k=t.k GROUP BY t.tt ORDER BY t.tt`;

// owner-grouped lists of who to act on
const ACT = (where, order = "SUM(l.tenants) DESC") => `WITH ${FACTS}, ${OWN}, ${PM}, ${ACTT},
 l AS (SELECT f.*, COALESCE(act.n,0) tenants FROM f LEFT JOIN act ON act.property_id=f.property_id WHERE ${where.replace(/\bl\.tenants\b/g, 'COALESCE(act.n,0)').replace(/\bl\./g, 'f.')}),
 dup AS (SELECT nm FROM own GROUP BY 1 HAVING COUNT(*)>1)
 SELECT MAX(COALESCE(own.nm, l.pg_id)) || CASE WHEN MAX(own.nm) IN (SELECT nm FROM dup) THEN ' (' || (array_agg(l.pg_name ORDER BY l.tenants DESC))[1] || ')' ELSE '' END AS "Owner", COALESCE(MAX(pm.nm), 'not assigned') AS "Portfolio manager", COUNT(*) AS "Properties",
  SUM(l.tenants) AS "Active tenants", SUM(l.sent30) AS "Task rows created (30 days)", SUM(l.done30) AS "Tasks submitted (30 days)", ${IST("MAX(l.last_done)")} AS "Last task submitted",
  LEFT(string_agg(l.pg_name || ' (' || l.tenants || ')', ', ' ORDER BY l.tenants DESC), 110) AS "Biggest properties (active tenants)"
 FROM l LEFT JOIN own ON own.pg_id=l.pg_id LEFT JOIN pm ON pm.pg_id=l.pg_id WHERE TRUE ${OWNF("l.pg_id", "l.pg_name")} GROUP BY l.pg_id ORDER BY ${order} LIMIT 15`;

const NEW = {
  ex_done: { name: "Tasks · Properties where the team submitted a task, last 30 days", display: "smartscalar", vs: {}, sql: big("p.la > t.tt - interval '30 days'") },
  ex_power: { name: "Tasks · Properties submitting tasks in 3 of the last 4 months", display: "smartscalar", vs: {}, sql: big("p.la > t.tt - interval '30 days' AND p.m4 >= 3") },
  ex_tasks: { name: "Tasks · Tasks submitted, last 30 days", display: "smartscalar", vs: {},
    sql: `WITH ${ASOF} SELECT ${IST("t.tt")} AS "Date", COUNT(r.property_id) AS "Tasks submitted" FROM t LEFT JOIN r ON r.submitted_at <= t.tt AND r.submitted_at > t.tt - interval '30 days' GROUP BY t.tt ORDER BY t.tt` },
  ex_done_pct: { name: "Tasks · share submitted 30 days", display: "scalar", vs: sfx("of active properties", "% of active properties"),
    sql: `WITH ${FACTS} SELECT ${pct("COUNT(*) FILTER (WHERE done30>0)", "COUNT(*)")} AS "of active properties" FROM f` },
  ex_power_pct: { name: "Tasks · share 3 of 4 months", display: "scalar", vs: sfx("of active properties", "% of active properties"),
    sql: `WITH ${FACTS} SELECT ${pct("COUNT(*) FILTER (WHERE lvl='1 Submitting in 3 of the last 4 months')", "COUNT(*)")} AS "of active properties" FROM f` },
  ex_tasks_pct: { name: "Tasks · share of task rows submitted", display: "scalar", vs: sfx("of task rows created", "% of task rows created in 30 days"),
    sql: `WITH ${BASE}, ${TI} SELECT ${pct("COUNT(*) FILTER (WHERE created_at>=now()-interval '30 days' AND submitted_at IS NOT NULL)", "COUNT(*) FILTER (WHERE created_at>=now()-interval '30 days')")} AS "of task rows created" FROM ti` },
  ex_lever: { name: "Tasks · What this means, and the biggest lever", display: "table", vs: {},
    sql: `WITH ${FACTS} SELECT 'RentOk created ' || to_char(SUM(sent30),'FM99,99,999') || ' task rows at ' || COUNT(*) FILTER (WHERE sent30>0) || ' active properties in the last 30 days, but a task was submitted at only '
      || COUNT(*) FILTER (WHERE sent30>0 AND done30>0) || ' of them. ' || COUNT(*) FILTER (WHERE own_on AND sent30>0 AND done30=0) || ' properties have owner checklists running with nothing submitted, and '
      || COUNT(*) FILTER (WHERE rc_on AND rc_done30=0) || ' have room cleaning on with nothing done. Biggest lever: get the teams already getting tasks to submit them (the first list under Who should we act on), and fix daily room cleaning, which almost never works today.' AS "What this means, and the biggest lever" FROM f` },
  chain: { name: "Tasks · The chain, step by step", display: "table", vs: {},
    sql: `WITH ${FACTS}, t AS (SELECT COUNT(*) np, COUNT(DISTINCT pg_id) no FROM f),
 st(ord, step, what, cond) AS (VALUES
  (1,'1 Made a checklist','The owner made at least one checklist (task template), on any of their properties','tpl'),
  (2,'2 Set up','This property has a task schedule, ever','set'),
  (3,'2b Running today','This property has a schedule switched on today','run'),
  (4,'3 Task rows created','RentOk created task rows for this property in the last 30 days. Not proof anyone got them: rows are made for inactive team members too','sent'),
  (5,'4 Submitted (headline)','At least one task submitted through the task link in the last 30 days','done'),
  (6,'5 In 3 of the last 4 months','Tasks submitted in 3 of the last 4 months, one of them the last 30 days','power'),
  (7,'6 Proof: location','At least one task submitted in 30 days carries a location (sent by the phone, not checked)','loc'),
  (8,'7 Reviewed by the owner','Cannot be counted: the app has no way for an owner to approve a submitted task yet',NULL::text))
 SELECT st.step AS "Step", st.what AS "What is counted",
  CASE WHEN st.cond IS NULL THEN NULL ELSE COUNT(f.property_id) END AS "Properties",
  CASE WHEN st.cond IS NULL THEN NULL ELSE ROUND(100.0*COUNT(f.property_id)/MAX(t.np),2) END AS "% of active properties",
  CASE WHEN st.cond IS NULL THEN NULL ELSE COUNT(DISTINCT f.pg_id) END AS "Owner accounts", MAX(t.np) AS "Out of active properties"
 FROM st CROSS JOIN t LEFT JOIN f ON (st.cond='tpl' AND f.has_tpl) OR (st.cond='set' AND f.ever_set) OR (st.cond='run' AND f.running) OR (st.cond='sent' AND f.sent30>0)
   OR (st.cond='done' AND f.done30>0) OR (st.cond='power' AND f.lvl='1 Submitting in 3 of the last 4 months') OR (st.cond='loc' AND f.loc30>0)
 GROUP BY st.ord, st.step, st.what, st.cond ORDER BY st.ord` },
  kinds: { name: "Tasks · Task rows created vs submitted, by kind, last 30 days", display: "table", vs: sfx("% submitted", "%"),
    sql: `WITH ${BASE}, ${TI} SELECT kind AS "Kind of task", COUNT(*) AS "Task rows created", COUNT(*) FILTER (WHERE submitted_at IS NOT NULL) AS "Of them, submitted", ${pct("COUNT(*) FILTER (WHERE submitted_at IS NOT NULL)", "COUNT(*)")} AS "% submitted",
      COUNT(DISTINCT property_id) AS "Properties with rows created", COUNT(DISTINCT property_id) FILTER (WHERE submitted_at IS NOT NULL) AS "Properties with one submitted"
      FROM ti WHERE created_at>=now()-interval '30 days' GROUP BY 1 ORDER BY 2 DESC` },
  trend: { name: "Tasks · Month by month: task rows created and submitted", display: "table", vs: {},
    sql: `WITH ${BASE}, ${TI}, m AS (SELECT date_trunc('month', (created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata') mm, COUNT(*) n FROM ti WHERE created_at>='2026-01-01' GROUP BY 1),
 d AS (SELECT date_trunc('month', (submitted_at AT TIME ZONE 'Asia/Kolkata')) mm, COUNT(*) n, COUNT(DISTINCT property_id) p FROM ti WHERE submitted_at>='2026-01-01' GROUP BY 1)
 SELECT to_char(m.mm,'Mon YYYY') || CASE WHEN m.mm=${M0} THEN ' (so far, ' || EXTRACT(day FROM ${NOW})::int || ' days)' ELSE '' END AS "Month", m.n AS "Task rows created", COALESCE(d.n,0) AS "Tasks submitted", COALESCE(d.p,0) AS "Properties that submitted a task" FROM m LEFT JOIN d ON d.mm=m.mm ORDER BY m.mm` },
  weekly: { name: "Tasks · Week by week: properties submitting, tasks submitted", display: "line", vs: { "graph.dimensions": ["Week starting"], "graph.metrics": ["Properties that submitted a task"], ...ax("Week starting (IST)", "Properties"), "graph.show_values": true },
    sql: `WITH ${BASE}, ${TI}, w AS (SELECT generate_series(date_trunc('week', ${NOW}) - interval '11 weeks', date_trunc('week', ${NOW}), interval '1 week') ws)
 SELECT to_char(w.ws,'DD Mon') || CASE WHEN w.ws=date_trunc('week', ${NOW}) THEN ' (so far)' ELSE '' END AS "Week starting", COUNT(DISTINCT ti.property_id) AS "Properties that submitted a task", COUNT(ti.id) AS "Tasks submitted"
 FROM w LEFT JOIN ti ON (ti.submitted_at AT TIME ZONE 'Asia/Kolkata') >= w.ws AND (ti.submitted_at AT TIME ZONE 'Asia/Kolkata') < w.ws + interval '1 week' GROUP BY w.ws ORDER BY w.ws` },
  levels: { name: "Tasks · Levels, properties", display: "table", vs: sfx("% of active properties", "%"),
    sql: `WITH ${FACTS} SELECT lv.lvl AS "Level", lv.means AS "What it means", COUNT(f.property_id) AS "Properties", ${pct("COUNT(f.property_id)", "SUM(COUNT(f.property_id)) OVER ()")} AS "% of active properties", COUNT(DISTINCT f.pg_id) AS "Owner accounts with a property at this level" FROM ${LVDEF} LEFT JOIN f ON f.lvl=lv.lvl GROUP BY 1,2 ORDER BY 1` },
  owner_levels: { name: "Tasks · Levels, owner accounts", display: "table", vs: {},
    sql: `WITH ${FACTS}, o AS (SELECT pg_id, MIN(lvl) best FROM f GROUP BY 1) SELECT lv.lvl AS "Highest level among its properties", COUNT(o.pg_id) AS "Owner accounts", lv.means AS "What it means" FROM ${LVDEF} LEFT JOIN o ON o.best=lv.lvl GROUP BY 1, 3 ORDER BY 1` },
  keep: { name: "Tasks · Do teams keep submitting tasks? By month of the first one", display: "table", vs: {},
    sql: `WITH ${BASE}, ${TI}, pm_ AS (SELECT DISTINCT property_id, date_trunc('month', (submitted_at AT TIME ZONE 'Asia/Kolkata')) mm FROM ti WHERE submitted_at IS NOT NULL),
 fst AS (SELECT property_id, MIN(mm) f FROM pm_ GROUP BY 1)
 SELECT to_char(fst.f,'Mon YYYY') || CASE WHEN fst.f=${M0} THEN ' (so far)' ELSE '' END AS "Month of the property's first submitted task", COUNT(*) AS "Properties that started that month",
  CASE WHEN fst.f + interval '1 month' < ${M0} THEN (COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM pm_ x WHERE x.property_id=fst.property_id AND x.mm=fst.f + interval '1 month')))::text ELSE 'not measurable yet' END AS "Of them, submitted again the month after",
  CASE WHEN fst.f + interval '1 month' < ${M0} THEN ${pct("COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM pm_ x WHERE x.property_id=fst.property_id AND x.mm=fst.f + interval '1 month'))", "COUNT(*)")}::text || '%' ELSE 'not measurable yet' END AS "% submitted again the month after",
  COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM pm_ x WHERE x.property_id=fst.property_id AND x.mm=${M0})) AS "Of them, submitted this month (so far)"
 FROM fst WHERE fst.f >= '2025-06-01' GROUP BY fst.f ORDER BY fst.f` },
  act_nodone: { name: "Tasks · Owner checklist rows created, nothing submitted", display: "table", vs: {}, sql: ACT("l.own_on AND l.sent30>0 AND l.done30=0", "SUM(l.sent30) DESC") },
  act_rc: { name: "Tasks · Room cleaning switched on, nothing done", display: "table", vs: {}, sql: ACT("l.rc_on AND l.rc_done30=0") },
  act_slip: { name: "Tasks · The team used to submit tasks and stopped", display: "table", vs: {}, sql: ACT("l.lvl IN ('4 Stopped submitting 31 to 60 days ago','5 Stopped submitting over 60 days ago')") },
  act_tpl: { name: "Tasks · Made a checklist, never scheduled it", display: "table", vs: {}, sql: ACT("l.has_tpl AND NOT l.ever_set") },
  act_paid: { name: "Tasks · Paid plan, 50+ active tenants, never set up", display: "table", vs: {}, sql: ACT("l.paid AND NOT l.ever_set AND NOT l.has_tpl AND l.tenants>=50") },
  props: { name: "Tasks · Every active property, its level and next action", display: "table", vs: {},
    sql: `WITH ${FACTS}, ${OWN}, ${PM}, ${ACTT}
 SELECT f.pg_name AS "Property", own.nm AS "Owner", pr.city AS "City", COALESCE(pm.nm,'not assigned') AS "Portfolio manager", f.lvl AS "Level", ${NEXT} AS "Next action", COALESCE(act.n,0) AS "Active tenants",
  f.sent30 AS "Task rows created (30 days)", f.done30 AS "Tasks submitted (30 days)", f.members30 AS "Team members who submitted (30 days)", ${IST("f.last_done")} AS "Last task submitted"
 FROM f JOIN property pr ON pr.id=f.property_id LEFT JOIN own ON own.pg_id=f.pg_id LEFT JOIN pm ON pm.pg_id=f.pg_id LEFT JOIN act ON act.property_id=f.property_id
 WHERE TRUE [[AND f.lvl = {{level}}]] ${OWNF("f.pg_id", "f.pg_name")} ORDER BY f.lvl, f.done30 DESC, COALESCE(act.n,0) DESC` },
  owners_lvl: { name: "Tasks · Which owners, at what level", display: "table", vs: {},
    sql: `WITH ${FACTS}, ${OWN}, ${PM}, ${ACTT}
 SELECT MAX(COALESCE(own.nm, f.pg_id)) AS "Owner", COALESCE(MAX(pm.nm),'not assigned') AS "Portfolio manager", MIN(f.lvl) AS "Highest level among its properties",
  COUNT(*) FILTER (WHERE f.ever_set) AS "Of them, set up", COUNT(*) FILTER (WHERE f.lvl IN ('4 Stopped submitting 31 to 60 days ago','5 Stopped submitting over 60 days ago')) AS "Of them, stopped submitting", COUNT(*) AS "Active properties", SUM(COALESCE(act.n,0)) AS "Active tenants",
  SUM(f.sent30) AS "Task rows created (30 days)", SUM(f.done30) AS "Tasks submitted (30 days)", ${IST("MAX(f.last_done)")} AS "Last task submitted"
 FROM f LEFT JOIN own ON own.pg_id=f.pg_id LEFT JOIN pm ON pm.pg_id=f.pg_id LEFT JOIN act ON act.property_id=f.property_id
 WHERE TRUE ${OWNF("f.pg_id", "f.pg_name")} GROUP BY f.pg_id HAVING TRUE [[AND MIN(f.lvl) = {{level}}]] ORDER BY MIN(f.lvl), SUM(f.done30) DESC, SUM(COALESCE(act.n,0)) DESC` },
  assets: { name: "Tasks · Assets: properties and assets", display: "table", vs: {},
    sql: `WITH ${BASE}, inv AS (SELECT i.id, i.property_id, i.created_at FROM inventory i JOIN base b ON b.property_id=i.property_id WHERE COALESCE(i.is_deleted,false)=false),
 lg AS (SELECT inv.property_id FROM asset_activity_log_map m JOIN inv ON inv.id=m.asset_id WHERE m.created_at>=now()-interval '30 days')
 SELECT v.k AS "What is counted", v.p AS "Properties", CASE WHEN v.o<3 THEN v.n END AS "Assets", CASE WHEN v.o=3 THEN v.n END AS "Changes logged" FROM (VALUES
  (1,'Have at least one asset',(SELECT COUNT(DISTINCT property_id) FROM inv),(SELECT COUNT(*) FROM inv)),
  (2,'Added an asset in the last 30 days',(SELECT COUNT(DISTINCT property_id) FROM inv WHERE created_at>=now()-interval '30 days'),(SELECT COUNT(*) FROM inv WHERE created_at>=now()-interval '30 days')),
  (3,'Asset changes logged in the last 30 days (created, status changed, moved to a room)',(SELECT COUNT(DISTINCT property_id) FROM lg),(SELECT COUNT(*) FROM lg))) v(o,k,p,n) ORDER BY v.o` },
  checklist: { name: "Tasks · Move-in checklist, last 30 days", display: "table", vs: {},
    sql: `WITH ${BASE} SELECT COALESCE(c.checklist_type::text,'not set') AS "Checklist type", COUNT(*) FILTER (WHERE c.created_at>=now()-interval '30 days') AS "Started in the last 30 days",
  COUNT(*) FILTER (WHERE c.completed_at>=now()-interval '30 days') AS "Completed in the last 30 days (started any time)", COUNT(DISTINCT c.property_id) FILTER (WHERE c.created_at>=now()-interval '30 days' OR c.completed_at>=now()-interval '30 days') AS "Properties"
 FROM tenant_checklist c JOIN base b ON b.property_id=c.property_id GROUP BY 1 ORDER BY 2 DESC` },
};

const NOTE = {
  ex_done: "The headline: active properties where at least one task was submitted through the task link in the last 30 days. The link needs no login, so who submitted it is not checked yet. Task rows created do not count. The change compares with the same count 30 days ago, among properties active today.",
  ex_power: "Tasks submitted in 3 of the last 4 calendar months, one of them in the last 30 days. Not every month: one month can be missed. The change compares with the same rule 30 days ago, among properties active today.",
  ex_tasks: "Tasks submitted at active properties in the last 30 days, against the 30 days before.",
  ex_done_pct: "Out of all active properties.", ex_power_pct: "Out of all active properties.",
  ex_tasks_pct: "Of the task rows RentOk created in the last 30 days, the share submitted so far. Rows are created by the schedule whether or not anyone gets or does them.",
  ex_lever: "Built from the same numbers as the rest of the page, so it updates with the data and the filter.",
  chain: "Each step is counted on its own, not as a funnel: a property can submit a task from a schedule switched off since. Made a checklist is counted by owner: a checklist belongs to the owner account, not one property. The % is of the active properties in the last column.",
  kinds: "Task rows RentOk created in the last 30 days, by kind, and how many of those rows were submitted. RentOk creates one row per run, per room or team member, whether or not anyone does it. Counted by the day a row was created, so the submitted total can differ by a few from the headline, which counts by the day a task was submitted.",
  trend: "Task rows RentOk created, against tasks submitted, by month (IST), among properties active today. A table, not a chart: rows created are hundreds of times the tasks submitted, so on one chart the submitted line is flat. This month is not finished, so its bars are lower.",
  weekly: "Active properties where a task was submitted each week (IST), weeks starting Monday. The last week is not finished, marked so far. The tasks submitted each week are in the table under it.",
  weekly_tbl: "The chart's weeks as numbers, plus tasks submitted each week: more tasks with the same number of properties means the same teams did more.",
  levels: "Every active property gets one level, explained in the second column. An owner with properties at several levels is counted in each, so the owner column does not add up to the owner table beside it.",
  owner_levels: "Each owner account counted once, at the highest level any of its properties reaches (level 1 is the highest). Each level's meaning is in the last column.",
  keep: "Properties grouped by the month their first task was submitted. Submitted again the month after = at least one task submitted in the next calendar month. A month that has not closed shows 'not measurable yet'.",
  act_nodone: "Owner checklist running, task rows created in the last 30 days, nothing submitted. Task rows created counts every kind, room cleaning included. Suggested action: check the team gets the WhatsApp link, and reassign. Top 15 owners by rows created.",
  act_rc: "Daily room cleaning switched on, no cleaning task submitted in 30 days. Suggested action: check the flow with the owner; daily room cleaning almost never gets done today, so this is likely a product problem. Top 15 owners.",
  act_slip: "Tasks were submitted before, nothing in the last 31 days or more. Suggested action: call and restart. Top 15 owners.",
  act_tpl: "The owner made a checklist, and this property never got a schedule. Suggested action: help set up the first schedule. Top 15 owners.",
  act_paid: "Paid plan, 50 or more active tenants, no checklist and no schedule. Suggested action: show them Tasks. Top 15 owners.",
  props: "Every active property, with its level and next action. Pick a level in the Level filter to get a working list, for example 7 Never set up. Sorted by level, then by tasks submitted. Metabase shows the first 2,000 rows here; download the card (the arrow at its top right) for all of them.",
  owners_lvl: "The same, one row per owner account. The owner's level is the highest level any of its properties reaches (level 1 is the highest); Of them, stopped submitting shows the ones behind it that stopped submitting. The Level filter picks owners by the highest level any of their properties reaches.",
  assets: "Assets are a separate feature, not counted in the levels.",
  checklist: "The tenant move-in checklist, a separate feature, not counted in the levels. No move-out checklist has ever been saved, so only move-in shows.",
};

const TITLE = {
  ex_done: "Properties where the team submitted a task (30 days)", ex_power: "Properties submitting tasks in 3 of the last 4 months", ex_tasks: "Tasks submitted (30 days)",
  ex_done_pct: "of active properties", ex_power_pct: "of active properties", ex_tasks_pct: "of task rows created", ex_lever: "What this means, and the biggest lever",
  chain: "The steps, each counted on its own (not a funnel), with owner accounts", kinds: "Task rows created vs submitted, by kind (30 days)", trend: "Month by month: task rows created and tasks submitted",
  weekly: "Week by week: properties submitting a task", weekly_tbl: "Week by week: properties and tasks submitted (all 12 weeks)", levels: "Levels, properties", owner_levels: "Levels, owner accounts",
  keep: "Do teams keep submitting tasks? By month of the first one", act_nodone: "Checklist rows created, nothing submitted: check the link, reassign",
  act_rc: "Daily room cleaning switched on, nothing submitted: check the flow with the owner", act_slip: "Used to submit tasks, stopped: call and restart",
  act_tpl: "Made a checklist, never scheduled: help set up the first schedule", act_paid: "Paid plan, 50+ active tenants, never set up: show Tasks",
  props: "Every active property, its level and next action", owners_lvl: "Which owners, at what level", assets: "Assets: properties using them, last 30 days", checklist: "Move-in checklist (30 days)",
};

const H = (t) => ({ text: `## ${t}`, w: 24, h: 1 }), T = (text, h, w = 24) => ({ text, w, h }), K = (card, w, h) => ({ card, w, h });
const layout = [
  T(`# Tasks: do property teams complete the tasks owners set?

**The goal:** every active property uses Tasks. Active = Rs 100 or more collected in the last 90 days.

**The headline:** active properties where at least one task was submitted through the task link in the last 30 days. Rows RentOk creates by itself do not count.

**How to read this page:** each heading is a question, and the i beside a card says what it counts. Counts are for the last 30 days unless the card says otherwise.

**Filters:** Sales Hub changes every card. Level and Owner or property change only the lists of owners and properties.`, 5),
  H("At a glance"),
  K("ex_done", 8, 3), K("ex_power", 8, 3), K("ex_tasks", 8, 3), K("ex_done_pct", 8, 1), K("ex_power_pct", 8, 1), K("ex_tasks_pct", 8, 1), K("ex_lever", 24, 4),
  H("1. Where are we against the goal?"),
  K("chain", 24, 7),
  H("2. Task rows created are not tasks done"),
  K("kinds", 24, 5),
  K("trend", 24, 7),
  H("3. Is it growing?"),
  K("weekly", 24, 7), K("weekly_tbl", 24, 9),
  H("4. How many properties at each level?"),
  K("levels", 24, 6), K("owner_levels", 24, 6),
  H("5. Do teams keep completing tasks?"),
  K("keep", 24, 9),
  H("6. Who should we act on?"),
  T(`Five lists, one row per owner account, with the biggest properties named. Each title says the suggested action. **Portfolio manager** comes from Sales Hub; "not assigned" means Sales Hub names no portfolio manager for this owner. An owner can be in more than one list.`, 2),
  K("act_nodone", 24, 10), K("act_rc", 24, 10), K("act_slip", 24, 10), K("act_tpl", 24, 10), K("act_paid", 24, 10),
  H("7. Which properties and owners, at what level"),
  K("props", 24, 10), K("owners_lvl", 24, 10),
  H("8. Assets and the move-in checklist (not counted in the levels)"),
  K("assets", 12, 4), K("checklist", 12, 4),
  H("9. What this page cannot show yet"),
  T(`- **Opened Tasks, per property:** no app or web event fires when an owner opens Tasks or makes a checklist. An engineering fix is filed (rentok-backend #8741).
- **Tasks never expire:** a task nobody does stays pending forever, so counts of pending tasks keep growing. An engineering fix is filed (#8740).
- **Room cleaning:** 402,233 rows made ever, 46 completed. An engineering fix is filed (#8739).
- **Proof:** the task link needs no login and the answers, the team member and the location are taken as sent. An engineering fix is filed (#8738).
- **Reviewed:** the owner cannot approve or reject a completed task; the fields exist but are never filled. Needs a product decision (#8742).`, 4),
  H("Words on this page"),
  T(`- **Active property:** Rs 100 or more collected in the last 90 days, from RentOk's list of active properties. Test, deleted and locked properties, the demo property and RentOk's own plans account are left out.
- **Owner account:** one owner's RentOk sign-up, holding all their properties. An owner account takes the highest level any of its properties reaches (level 1 is the highest).
- **Checklist:** a task template the owner makes. **Schedule:** when it runs (one time, daily, weekly, monthly) and for whom.
- **Task row (created):** one task RentOk creates for one team member or room on one run. Active team members get it as a WhatsApp link; inactive ones still get a row but no message. **Submitted:** someone sent the task in through its link (the app calls this completed). The link needs no login, so who sent it is not checked.
- **Levels:** each level's name says what it means. **Submitting in 3 of the last 4 months:** tasks submitted in 3 of the last 4 calendar months, one of them in the last 30 days; one month can be missed. **Submitting in 2 of the last 4 months:** the last 30 days and one more of the last 4 months. **Submitting in the last 30 days only:** the last 30 days and no other month. **Stopped submitting 31 to 60 days ago** and **over 60 days ago:** when the last task was submitted. **Set up, never done:** a schedule, no task ever completed. **Never set up:** no schedule.
- **Daily room cleaning:** a built-in daily schedule that makes one cleaning task per room each day.`, 7),
];

NEW.weekly_tbl = { name: NEW.weekly.name.replace(/·.*/, "· Week by week, the numbers"), display: "table", vs: {}, sql: NEW.weekly.sql };
const sqlOf = (k) => NEW[k]?.sql;
const LEVELS = ["1 Submitting in 3 of the last 4 months", "2 Submitting in 2 of the last 4 months", "3 Submitting in the last 30 days only", "4 Stopped submitting 31 to 60 days ago", "5 Stopped submitting over 60 days ago", "6 Set up, never done", "7 Never set up"];
const SH = ["Any Sales Hub account", "Paid plan running today", "Not in Sales Hub"];
// one sentence per row: a Metabase table cell does not wrap, so a long sentence was cut off on the dashboard
NEW.ex_lever.sql = `SELECT s AS "What this means, and the biggest lever" FROM (${NEW.ex_lever.sql}) z, regexp_split_to_table(z."What this means, and the biggest lever", '(?<=\\.) ') s`;
module.exports = {
  dashboardId: Number(require("./built.json").did), tabName: "Tasks", NEW, NOTE, TITLE, layout, sqlOf,
  PARAMS: { saleshub: "saleshub_param", level: "level_param", owner: "owner_param" },
  EXTRA_PARAMS: [
    { id: "saleshub_param", name: "Sales Hub", slug: "sales_hub", type: "category", sectionId: "string", values_source_type: "static-list", values_source_config: { values: SH } },
    { id: "level_param", name: "Level", slug: "level", type: "category", sectionId: "string", values_source_type: "static-list", values_source_config: { values: LEVELS } },
    { id: "owner_param", name: "Owner or property", slug: "owner", type: "category", sectionId: "string" }],
  // run by verify.js after every card ran: numbers that must agree across cards
  checks: async ({ mb, g, eq }) => {
    const lv = (v) => g("levels", v) || [], n = (v, l) => lv(v).find((r) => r[0] === l)?.[2] ?? 0;
    for (const v of ["all", ...SH]) {
      const done = g("ex_done", v)?.at(-1)[1], power = g("ex_power", v)?.at(-1)[1], ch = g("chain", v);
      eq(done, ch?.[4][2], `${v}: headline = chain step 4`); eq(power, ch?.[5][2], `${v}: 3 of 4 months = chain Power`);
      eq(power, n(v, "1 Submitting in 3 of the last 4 months"), `${v}: 3 of 4 months = levels Power`); eq(done, n(v, "1 Submitting in 3 of the last 4 months") + n(v, "2 Submitting in 2 of the last 4 months") + n(v, "3 Submitting in the last 30 days only"), `${v}: headline = Power + Regular + Light`);
      
    }
    // independent count straight from task_instance, not through the page's own CTEs; live rows can move by a few during a run
    const ind = await mb.run(`SELECT COUNT(*) FROM task_instance i JOIN task_schedule s ON s.id=i.schedule_id WHERE (i.submitted_at AT TIME ZONE 'Asia/Kolkata')>now()-interval '30 days' AND s.property_id IN (SELECT x.property_id FROM {{#1480-active-rentok-properties-base}} x)`);
    const tv = g("ex_tasks")?.at(-1)[1], iv = Number(ind.rows?.[0][0]); eq(Math.abs(tv - iv) <= 3, true, `tasks submitted ${tv} = independent count ${iv} (within 3)`);
    for (const k of ["ex_done", "ex_power"]) eq(g(k, SH[0]).at(-1)[1] + g(k, SH[2]).at(-1)[1], g(k).at(-1)[1], `${k}: in + not in Sales Hub = all`);
    const P = (tag, value) => [{ type: "category", target: ["variable", ["template-tag", tag]], value }];
    const pw = await mb.run(sqlOf("props"), P("level", "1 Submitting in 3 of the last 4 months")); eq(pw.rows?.length, g("ex_power").at(-1)[1], "Level filter Power lists the power properties");
    // Metabase returns at most 2,000 rows to the API, so the table is counted, not fetched
    // both sides in one query, so a property turning active mid-run cannot make them differ
    const same = async (lvl) => (await mb.run(`SELECT (SELECT COUNT(*) FROM (${sqlOf("props")}) a), (SELECT SUM("Properties") FROM (${sqlOf("levels")}) b ${lvl ? "WHERE \"Level\"='" + lvl + "'" : ""})`, lvl ? P("level", lvl) : [])).rows?.[0] || [];
    { const [a, b] = await same(null); eq(a, b, "every active property is in the table"); }
    { const [a, b] = await same("7 Never set up"); eq(a, b, "Level filter Never set up lists them all"); }
    const ow = await mb.run(sqlOf("owners_lvl"), P("level", "1 Submitting in 3 of the last 4 months")); eq(!!ow.rows && ow.rows.every((r) => r[2] === "1 Submitting in 3 of the last 4 months"), true, `Level filter on owners (${ow.rows?.length} rows)`);
    const first = g("owners_lvl")?.[0]?.[0] || "", word = (first.match(/[A-Za-z]{4,}/) || [""])[0];
    const os = await mb.run(sqlOf("owners_lvl"), P("owner", word)); eq(!!os.rows?.length && os.rows.some((r) => r[0] === first), true, `owner search '${word}' finds ${first} (${os.rows?.length} rows)`);
    for (const k of ["act_nodone", "act_rc", "act_slip", "act_tpl", "act_paid"]) { const r = await mb.run(sqlOf(k), P("owner", word)); eq(!!r.rows, true, `${k} with owner search runs (${r.rows?.length} rows)`); }
  },
};

require("../cut.js")(module.exports, {
  steps: [
    ["st_tpl", "1 Made a checklist", "Ever: owner made a checklist", "Active properties whose owner made at least one checklist (task template), ever. Counted by owner: a checklist belongs to the owner account, so every property of that owner counts."],
    ["st_set", "2 Set up", "Ever: a task schedule set up", "Active properties with a task schedule, ever, switched on or not."],
  ],
  titles: { ex_done: "Last 30 days: team submitted a task", ex_power: "Last 4 months: submitted in 3 of them", ex_tasks: "Last 30 days: tasks submitted" },
  words: (w) => w + "\n- **Made a checklist:** counted by owner. A checklist belongs to the owner account, not one property.",
  layout: ({ H, T, K, intro, cannot, words }) => [
    intro,
    H("At a glance: four steps, each with its own time window"),
    K("st_tpl", 6, 3), K("st_set", 6, 3), K("ex_done", 6, 3), K("ex_power", 6, 3),
    K("st_tpl_pct", 6, 1), K("st_set_pct", 6, 1), K("ex_done_pct", 6, 1), K("ex_power_pct", 6, 1),
    K("ex_tasks", 8, 3), K("ex_lever", 16, 4), K("ex_tasks_pct", 8, 1),
    H("1. Is it growing?"), K("weekly", 24, 7),
    H("2. Who should we act on?"),
    T("Four lists, one row per owner account, with the biggest properties named. Each title says the suggested action. **Portfolio manager** comes from Sales Hub; \"not assigned\" means Sales Hub names none. An owner can be in more than one list.", 2),
    K("act_nodone", 24, 10), K("act_slip", 24, 10), K("act_tpl", 24, 10), K("act_paid", 24, 10),
    H("3. Every active property, its level and next action"), K("props", 24, 10),
    H("4. What this page cannot show yet"), cannot,
    H("Words on this page"), words,
  ],
  checkOnly: ["chain", "levels", "owners_lvl"],
});
