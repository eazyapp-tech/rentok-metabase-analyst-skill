// One-page spec for "Complaint bot adoption". build.js turns it into cards and layout; verify.js runs every card and S.checks.
// Definitions: rentok-backend docs/adoption/complaint-bot-system/01-measure-design.md and 02-page-questions.md (his go, 9 Dec 2026:
// "build after the check passes"). Unit: distinct complaints at active properties. Target: 20% of all complaints raised through the bot
// by 31 Mar 2027 ("B: all complaints", 9 Dec 2026).

// The 11 accounts switched on in code (rentok-backend src/helpers/complaintBotGate.ts:32-44). Metabase cannot read them; copied by hand.
// shortcut: copied list, goes stale if the code list changes; upgrade when #8752 moves them into complaint_bot_users.
const HC = ["qGFMZivFrDahpyJI7Ou1zpJQoqX2", "AaGqweW83oSRoI956zzBAopGGV03", "T9gVVglQdYgG5chGUWEDjmrZj0A2", "uujbbDWG0fW4BYvEqV3yr18OSfg1",
  "7mzsjJWUF5WeQfjVMaV4oPrii5c2", "5GDIPJGSvbYlJu0xMQRKJzXFzx43", "jvUeY9zg9KUIgu6e1fp0K8K4PoS2", "kmtENuVIw8gVu6uxXWvBsuNcIun2",
  "PWLf3kczTVdbz7jhs3MpiPB8hIF3", "FE1FSViCXuM3tho1CjQGO0mJGg52", "uyu3JhhfJlc2z5C4vtVWy794RX72"];
const HCSQL = HC.map((x) => `'${x}'`).join(",");
const NOW = `(now() AT TIME ZONE 'Asia/Kolkata')`;
const pct = (n, d, p = 1) => `ROUND(100.0*(${n})/NULLIF(${d},0),${p})`;
const sfx = (c, s) => ({ column_settings: { [JSON.stringify(["name", c])]: { suffix: s } } });

// filters
const FIL = `[[AND CASE {{saleshub}} WHEN 'Any Sales Hub account' THEN x.saleshub_live_owner WHEN 'Paid plan running today' THEN x.saleshub_paid_owner WHEN 'Not in Sales Hub' THEN NOT x.saleshub_live_owner ELSE TRUE END]]`;
const BOTF = `[[AND CASE {{bot}} WHEN 'Switched on' THEN x.pg_id IN (SELECT pg_id FROM sw) WHEN 'Switched off' THEN x.pg_id NOT IN (SELECT pg_id FROM sw) ELSE TRUE END]]`;
const SIZEF = `[[AND CASE {{size}} WHEN 'No live tenants' THEN COALESCE(lt.n,0)=0 WHEN '1 to 5 live tenants' THEN COALESCE(lt.n,0) BETWEEN 1 AND 5 WHEN '6 to 20 live tenants' THEN COALESCE(lt.n,0) BETWEEN 6 AND 20 WHEN '21 or more live tenants' THEN COALESCE(lt.n,0) >= 21 ELSE TRUE END]]`;
const OWNF = `[[AND (COALESCE(own.nm, x.pg_id) ILIKE '%' || {{owner}} || '%' OR x.pg_name ILIKE '%' || {{owner}} || '%')]]`;
// daily services, the analytics screen's rule (DA-10 sheet): food, cleaning, housekeeping, power, internet
const DAILY = (a) => `COALESCE(lower(trim(${a}.first_level)) ~ '^(food|cleaning|house ?keeping|internet|electricity and power|power)', false)`;
const CATF = (a) => `[[AND CASE {{category}} WHEN 'Daily services' THEN ${DAILY(a)} WHEN 'Everything else' THEN NOT ${DAILY(a)} ELSE TRUE END]]`;

const BASE = `sw AS MATERIALIZED (SELECT pg_id FROM complaint_bot_users WHERE is_active = 1 UNION SELECT unnest(ARRAY[${HCSQL}])),
 own AS MATERIALIZED (SELECT DISTINCT ON (o.pg_id) o.pg_id, COALESCE(NULLIF(TRIM(o.company_name),''), NULLIF(TRIM(o.owner_name),''), o.pg_name, o.pg_id) nm FROM property o WHERE o.pg_number = 1 ORDER BY o.pg_id),
 lt AS MATERIALIZED (SELECT t.property_id, COUNT(*) n FROM tenant t WHERE t.status IN (1,2) GROUP BY 1),
 base AS MATERIALIZED (SELECT x.property_id, x.pg_id, x.pg_name, (x.pg_id IN (SELECT pg_id FROM sw)) is_on, COALESCE(lt.n,0) live, COALESCE(own.nm, x.pg_id) owner
  FROM {{#1480-active-rentok-properties-base}} x LEFT JOIN lt ON lt.property_id = x.property_id LEFT JOIN own ON own.pg_id = x.pg_id
  WHERE TRUE ${FIL} ${BOTF} ${SIZEF} ${OWNF})`;
// complaints raised in the last N days at the properties in base
const CC = (days) => `cc AS MATERIALIZED (SELECT c.id, c.complaint_id, c.property_id, b.pg_id, b.is_on, b.owner, c.created_at, c.status, c.room_id, c.first_level, c.created_by_type,
   c.created_by, c.team_member_id, (c.image_name IS NULL) bot, ${DAILY("c")} daily, CASE WHEN c.created_by_type = 1 THEN COALESCE(c.tenant_id::text, c.raised_by::text) END tw
  FROM complaints c JOIN base b ON b.property_id = c.property_id WHERE c.created_at >= ${NOW} - interval '${days} days' ${CATF("c")})`;
// resolve steps in the last N days, whenever the complaint was raised
const RES = (days) => `rs AS MATERIALIZED (SELECT h.complaint_uuid, c.property_id, h.created_at, (h.editor_user_type = 2) bot, b.is_on FROM complaint_history h
  JOIN complaints c ON c.id = h.complaint_uuid JOIN base b ON b.property_id = c.property_id
  WHERE h.created_at >= ${NOW} - interval '${days} days' AND h.updated_key = 'status' AND h.updated_value = '5' AND h.action_description = 'Status Changed' ${CATF("c")})`;
// complaints where a person changed the status or assigned in the bot
const BS = `bs AS MATERIALIZED (SELECT h.complaint_uuid, MIN(h.created_at) f FROM complaint_history h WHERE h.complaint_uuid IN (SELECT id FROM cc) AND h.editor_user_type = 2
  AND ((h.updated_key = 'status' AND h.action_description = 'Status Changed') OR h.updated_key = 'team_member') GROUP BY 1)`;
// first complaint each tenant raised in the bot, ever
const FB = `fb AS MATERIALIZED (SELECT COALESCE(c.tenant_id::text, c.raised_by::text) w, MIN(c.created_at) f FROM complaints c JOIN base b ON b.property_id = c.property_id
  WHERE c.image_name IS NULL AND c.created_by_type = 1 GROUP BY 1)`;
// "is it fixed?" checks the bot logged about complaints at these properties, and the tenant's answers linked to the check before them
const ANS = (days) => `chk AS MATERIALIZED (SELECT right(m.phone,10) p10, m.complaint_id::text cid, m.created_at FROM complaint_bot_messages m
   JOIN complaints c ON c.complaint_id::text = m.complaint_id::text JOIN base b ON b.property_id = c.property_id
   WHERE m."user" = 'bot' AND m.msg->>'template' = 'complaint_resolve_check' AND m.created_at >= now() - interval '${days + 10} days' ${CATF("c")}),
 ans AS MATERIALIZED (SELECT right(phone,10) p10, created_at, CASE WHEN msg->>'user_ans' IN ('[selected: Resolved]','Resolved') THEN 'Resolved' ELSE 'Not resolved' END a
   FROM complaint_bot_messages WHERE "user" = 'inbound' AND created_at >= now() - interval '${days} days'
   AND msg->>'user_ans' IN ('[selected: Resolved]','Resolved','[selected: Not resolved]','Not resolved')),
 lk0 AS MATERIALIZED (SELECT a.a, a.created_at, (SELECT COUNT(DISTINCT k.cid) FROM chk k WHERE k.p10 = a.p10 AND k.created_at <= a.created_at AND k.created_at > a.created_at - interval '7 days') nk,
   (SELECT MAX(k.cid) FROM chk k WHERE k.p10 = a.p10 AND k.created_at <= a.created_at AND k.created_at > a.created_at - interval '7 days') c1 FROM ans a),
 lk AS MATERIALIZED (SELECT a, created_at, nk, CASE WHEN nk = 1 THEN c1 END cid FROM lk0)`;
const PM = `pmx AS MATERIALIZED (SELECT t.firebase_id, hp.pg_name FROM tenant t JOIN property hp ON hp.id = t.property_id
   WHERE hp.pg_id = 'Rt7Oa2L3A4PiHb0NvSh2rQvods93' AND t.status IN (1,2) AND t.firebase_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   AND hp.pg_name !~* '^([0-9]{4} users|users older|test account)'),
 pm AS MATERIALIZED (SELECT lp.pg_id, string_agg(DISTINCT pmx.pg_name, ', ') nm FROM pmx JOIN property lp ON lp.id::text = pmx.firebase_id
   WHERE lp.pg_id IN (SELECT DISTINCT pg_id FROM base) GROUP BY 1)`;
const SP = `tph AS MATERIALIZED (SELECT DISTINCT right(regexp_replace(t.phone,'\\D','','g'),10) p10 FROM tenant t JOIN base b ON b.property_id = t.property_id WHERE t.status IN (1,2) AND t.phone IS NOT NULL),
 sp0 AS MATERIALIZED (SELECT right(regexp_replace(COALESCE(phone,''),'\\D','','g'),10) p10, MAX(name) nm, MAX(designation) des, MAX(pg_id) pg_id FROM team_member
   WHERE pg_id IN (SELECT DISTINCT pg_id FROM base) AND length(regexp_replace(COALESCE(phone,''),'\\D','','g')) >= 10 GROUP BY 1
   HAVING COUNT(DISTINCT pg_id) = 1 AND COUNT(DISTINCT lower(trim(name))) = 1
),
 spk AS MATERIALIZED (SELECT p10 FROM sp0 EXCEPT SELECT p10 FROM tph),
 sp AS MATERIALIZED (SELECT sp0.* FROM sp0 JOIN spk USING (p10))`;
const T2 = `t(k, tt) AS (VALUES (0, ${NOW}), (1, ${NOW} - interval '30 days'))`;
const W2 = `w(k, tt) AS (VALUES (0, now()), (1, now() - interval '30 days'))`;
const IN30 = (col, t = "t") => `${col} > ${t}.tt - interval '30 days' AND ${col} <= ${t}.tt`;

const NEW = {
  g_raised: { name: "Complaint bot · Complaints raised through the bot, last 30 days", display: "smartscalar", vs: {},
    sql: `WITH ${BASE}, ${CC(60)}, ${T2} SELECT t.tt::date AS "Date", COUNT(cc.id) FILTER (WHERE cc.bot) AS "Raised through the bot" FROM t LEFT JOIN cc ON ${IN30("cc.created_at")} GROUP BY t.tt ORDER BY t.tt` },
  g_raised_pct: { name: "Complaint bot · Share of all complaints raised through the bot", display: "smartscalar", vs: sfx("% of all complaints", "%"),
    sql: `WITH ${BASE}, ${CC(60)}, ${T2} SELECT t.tt::date AS "Date", ${pct("COUNT(cc.id) FILTER (WHERE cc.bot)", "COUNT(cc.id)")} AS "% of all complaints" FROM t LEFT JOIN cc ON ${IN30("cc.created_at")} GROUP BY t.tt ORDER BY t.tt` },
  g_resolved: { name: "Complaint bot · Complaints resolved through the bot, last 30 days", display: "smartscalar", vs: {},
    sql: `WITH ${BASE}, ${RES(60)}, ${T2} SELECT t.tt::date AS "Date", COUNT(DISTINCT rs.complaint_uuid) FILTER (WHERE rs.bot) AS "Resolved through the bot" FROM t LEFT JOIN rs ON ${IN30("rs.created_at")} GROUP BY t.tt ORDER BY t.tt` },
  g_resolved_pct: { name: "Complaint bot · Share of resolved complaints resolved through the bot", display: "smartscalar", vs: sfx("% of resolved complaints", "%"),
    sql: `WITH ${BASE}, ${RES(60)}, ${T2} SELECT t.tt::date AS "Date", ${pct("COUNT(DISTINCT rs.complaint_uuid) FILTER (WHERE rs.bot)", "COUNT(DISTINCT rs.complaint_uuid)", 2)} AS "% of resolved complaints" FROM t LEFT JOIN rs ON ${IN30("rs.created_at")} GROUP BY t.tt ORDER BY t.tt` },
  g_confirmed: { name: "Complaint bot · Complaints the tenant confirmed fixed in the bot, last 30 days", display: "smartscalar", vs: {},
    sql: `WITH ${BASE}, ${ANS(60)}, ${W2} SELECT (w.tt AT TIME ZONE 'Asia/Kolkata')::date AS "Date", COUNT(DISTINCT lk.cid) FILTER (WHERE lk.a = 'Resolved') AS "Tenant confirmed fixed"
      FROM w LEFT JOIN lk ON ${IN30("lk.created_at", "w")} GROUP BY w.tt ORDER BY w.tt` },
  g_started: { name: "Complaint bot · Complaints where a person started a step in the bot, last 30 days", display: "smartscalar", vs: {},
    sql: `WITH ${BASE}, ${CC(60)}, ${BS}, x AS (SELECT cc.id, cc.created_at, cc.bot, bs.f FROM cc LEFT JOIN bs ON bs.complaint_uuid = cc.id), ${T2}
      SELECT t.tt::date AS "Date", COUNT(x.id) FILTER (WHERE x.bot OR x.f <= t.tt) AS "A person started a step in the bot" FROM t LEFT JOIN x ON ${IN30("x.created_at")} GROUP BY t.tt ORDER BY t.tt` },
  g_habit: { name: "Complaint bot · Complaints from tenants who used the bot before, share raised in the bot", display: "smartscalar", vs: sfx("% raised in the bot", "%"),
    sql: `WITH ${BASE}, ${CC(60)}, ${FB}, x AS (SELECT cc.id, cc.created_at, cc.bot FROM cc JOIN fb ON fb.w = cc.tw AND fb.f < cc.created_at - interval '1 hour'), ${T2}
      SELECT t.tt::date AS "Date", ${pct("COUNT(x.id) FILTER (WHERE x.bot)", "COUNT(x.id)")} AS "% raised in the bot" FROM t LEFT JOIN x ON ${IN30("x.created_at")} GROUP BY t.tt ORDER BY t.tt` },
  g_lever: { name: "Complaint bot · What this means, and the lever that is short", display: "table", vs: {},
    sql: `WITH ${BASE}, ${CC(30)}, s AS (SELECT COUNT(*) n, COUNT(*) FILTER (WHERE bot) b, COUNT(*) FILTER (WHERE is_on) non, COUNT(*) FILTER (WHERE is_on AND bot) bon FROM cc)
      SELECT 'Raised through the bot: ' || b || ' of ' || n || ' complaints (' || COALESCE(${pct("b", "n")},0) || '%) in the last 30 days. The 20% target needs about ' || ROUND(0.2*n) || ' a month at this volume. '
       || COALESCE(${pct("non", "n")},0) || '% of complaints are at accounts with the bot switched on (reach); there, ' || COALESCE(${pct("bon", "non")},0) || '% are raised in the bot (use). '
       || CASE WHEN non = 0 THEN 'No complaints at switched-on accounts in this view.' WHEN 100.0*bon/non < 20 THEN 'Use is the short lever: even with every account switched on, the share would stay near ' || ${pct("bon", "non")} || '%. Both must rise.'
          ELSE 'Use already clears 20% at switched-on accounts, so switching more accounts on is the lever.' END AS "What this means" FROM s` },
  reach_use: { name: "Complaint bot · Reach and use, last 30 days", display: "table", vs: {},
    sql: `WITH ${BASE}, ${CC(30)}, ${RES(30)}, r AS (SELECT complaint_uuid, bool_or(bot) bot, bool_or(is_on) is_on FROM rs GROUP BY 1)
      SELECT 'Raised' AS "Line", COUNT(*) AS "Complaints", COUNT(*) FILTER (WHERE is_on) AS "At switched-on accounts", ${pct("COUNT(*) FILTER (WHERE is_on)", "COUNT(*)")} AS "Reach %",
       COUNT(*) FILTER (WHERE is_on AND bot) AS "Through the bot there", ${pct("COUNT(*) FILTER (WHERE is_on AND bot)", "COUNT(*) FILTER (WHERE is_on)")} AS "Use %",
       COUNT(*) FILTER (WHERE bot) AS "Through the bot, all", ${pct("COUNT(*) FILTER (WHERE bot)", "COUNT(*)")} AS "Share of all %" FROM cc
      UNION ALL SELECT 'Resolved', COUNT(*), COUNT(*) FILTER (WHERE is_on), ${pct("COUNT(*) FILTER (WHERE is_on)", "COUNT(*)")}, COUNT(*) FILTER (WHERE is_on AND bot),
       ${pct("COUNT(*) FILTER (WHERE is_on AND bot)", "COUNT(*) FILTER (WHERE is_on)", 2)}, COUNT(*) FILTER (WHERE bot), ${pct("COUNT(*) FILTER (WHERE bot)", "COUNT(*)", 2)} FROM r` },
  funnel_p: { name: "Complaint bot · Properties, step by step (last 30 days)", display: "table", vs: {},
    sql: `WITH ${BASE}, ${CC(30)}, p AS (SELECT b.property_id, b.pg_id, b.is_on, (h.property_id IS NOT NULL) hc, (hb.property_id IS NOT NULL) hb FROM base b
        LEFT JOIN (SELECT DISTINCT property_id FROM cc) h ON h.property_id = b.property_id LEFT JOIN (SELECT DISTINCT property_id FROM cc WHERE bot) hb ON hb.property_id = b.property_id),
      st(o, step, what) AS (VALUES (1,'1 Active','Rs 100 or more collected in the last 90 days (card 1480)'), (2,'2 Switched on','The owner account has the bot on today'),
        (3,'3 Had a complaint','Switched on, and at least one complaint raised in the last 30 days'), (4,'4 One raised in the bot','Switched on, and at least one complaint raised through the bot in the last 30 days'))
      SELECT st.step AS "Step", st.what AS "What is counted", COUNT(p.property_id) AS "Properties", ${pct("COUNT(p.property_id)", "(SELECT COUNT(*) FROM base)")} AS "% of active properties", COUNT(DISTINCT p.pg_id) AS "Owner accounts"
      FROM st LEFT JOIN p ON st.o = 1 OR (st.o = 2 AND p.is_on) OR (st.o = 3 AND p.is_on AND p.hc) OR (st.o = 4 AND p.is_on AND p.hb) GROUP BY st.o, st.step, st.what ORDER BY st.o` },
  funnel_c: { name: "Complaint bot · Complaints, step by step (last 30 days)", display: "table", vs: {},
    sql: `WITH ${BASE}, ${CC(30)}, rb AS (SELECT DISTINCT h.complaint_uuid FROM complaint_history h WHERE h.complaint_uuid IN (SELECT id FROM cc WHERE bot)
        AND h.updated_key = 'status' AND h.updated_value = '5' AND h.action_description = 'Status Changed' AND h.editor_user_type = 2),
      x AS (SELECT cc.id, cc.is_on, cc.bot, (rb.complaint_uuid IS NOT NULL) rbot FROM cc LEFT JOIN rb ON rb.complaint_uuid = cc.id),
      st(o, step, what) AS (VALUES (1,'1 Raised','Complaints raised in the last 30 days, by anyone'), (2,'2 At switched-on accounts','Raised at a property whose owner account has the bot on'),
        (3,'3 Raised in the bot','At a switched-on account, and raised through the bot'), (4,'4 Also resolved in the bot','Raised in the bot, and marked Resolved by a person in the bot (so far)'))
      SELECT st.step AS "Step", st.what AS "What is counted", COUNT(x.id) AS "Complaints", ${pct("COUNT(x.id)", "(SELECT COUNT(*) FROM cc)")} AS "% of all complaints"
      FROM st LEFT JOIN x ON st.o = 1 OR (st.o = 2 AND x.is_on) OR (st.o = 3 AND x.is_on AND x.bot) OR (st.o = 4 AND x.is_on AND x.bot AND x.rbot) GROUP BY st.o, st.step, st.what ORDER BY st.o` },
  path: { name: "Complaint bot · The path to 20% by 31 Mar 2027", display: "table", vs: {},
    sql: `WITH ${BASE}, ${CC(30)}, s AS (SELECT COUNT(*) n, COUNT(*) FILTER (WHERE bot) b, COUNT(*) FILTER (WHERE is_on) non, COUNT(*) FILTER (WHERE is_on AND bot) bon,
        GREATEST(1, (DATE '2027-03-31' - ${NOW}::date) / 7.0) wk FROM cc)
      SELECT v.k AS "Line", v.n AS "Value" FROM s, LATERAL (VALUES (1,'Complaints raised, last 30 days', n::numeric), (2,'Target pace: 20% of that', ROUND(0.2*n)),
        (3,'Raised through the bot, last 30 days', b::numeric), (4,'Gap to the target pace (complaints)', ROUND(0.2*n) - b),
        (5,'Reach: % of complaints at switched-on accounts', ${pct("non", "n")}), (6,'Use: % raised in the bot at switched-on accounts', ${pct("bon", "non")}),
        (7,'Share if every account were switched on, at today''s use (%)', ${pct("bon", "non")}), (8,'Weeks left to 31 Mar 2027', ROUND(wk,1)),
        (9,'Rise needed per week (points of share)', ROUND((20 - COALESCE(100.0*b/NULLIF(n,0),0)) / wk, 2))) v(o, k, n) ORDER BY v.o` },
  steps: { name: "Complaint bot · Every step: where it happened and who did it (last 30 days)", display: "table", vs: {},
    sql: `WITH ${BASE}, ${CC(30)}, ${ANS(30)},
      tm AS MATERIALIZED (SELECT id::text id, CASE WHEN designation ~* '(owner|manager|admin|head|supervisor|lead)' THEN 'Manager or owner' ELSE 'Staff' END who FROM team_member WHERE pg_id IN (SELECT DISTINCT pg_id FROM base)),
      tn AS MATERIALIZED (SELECT id::text id FROM tenant WHERE property_id IN (SELECT property_id FROM base)),
      h AS MATERIALIZED (SELECT h.complaint_uuid, h.updated_key, h.editor_user_type, h.editor_user_uuid::text eu, h.actual_value, h.created_at FROM complaint_history h
        JOIN complaints c ON c.id = h.complaint_uuid JOIN base b ON b.property_id = c.property_id WHERE h.created_at >= ${NOW} - interval '30 days'
        AND (h.updated_key = 'team_member' OR (h.updated_key = 'status' AND h.updated_value = '5' AND h.action_description = 'Status Changed')) ${CATF("c")}),
      r AS (SELECT '1 Raised' step, CASE WHEN cc.bot THEN 'In the bot' WHEN cc.created_by_type = 1 THEN 'Tenant app' ELSE 'Team apps' END wh,
          CASE WHEN cc.created_by_type = 1 THEN 'Tenant' ELSE COALESCE(tm.who, 'Staff') END who, cc.id cid FROM cc LEFT JOIN tm ON tm.id = cc.created_by::text
        UNION ALL SELECT '2 Assigned or reassigned', CASE WHEN h.editor_user_type = 2 THEN 'In the bot' WHEN h.eu IS NULL THEN 'Automatic' ELSE 'Team apps' END,
          CASE WHEN h.eu IS NULL THEN 'Routing' ELSE COALESCE(tm.who, 'Other') END, h.complaint_uuid FROM h LEFT JOIN tm ON tm.id = h.eu WHERE h.updated_key = 'team_member'
        UNION ALL SELECT '3 Resolved', CASE WHEN h.editor_user_type = 2 THEN 'In the bot' WHEN tn.id IS NOT NULL THEN 'Tenant app' WHEN h.eu IS NULL THEN 'Not recorded' ELSE 'Team apps' END,
          CASE WHEN tn.id IS NOT NULL THEN 'Tenant' WHEN h.eu IS NULL THEN 'Not recorded' ELSE COALESCE(tm.who, 'Other') END, h.complaint_uuid
          FROM h LEFT JOIN tm ON tm.id = h.eu LEFT JOIN tn ON tn.id = h.eu WHERE h.updated_key = 'status'
        UNION ALL SELECT '4 First rating', CASE WHEN fr.actual_value = '' THEN 'In the bot' ELSE 'Tenant app' END, 'Tenant', fr.complaint_uuid
          FROM (SELECT DISTINCT ON (h.complaint_uuid) h.complaint_uuid, h.actual_value, h.created_at FROM complaint_history h JOIN complaints c ON c.id = h.complaint_uuid JOIN base b ON b.property_id = c.property_id
            WHERE h.updated_key = 'rating' AND h.created_at >= ${NOW} - interval '120 days' ${CATF("c")} ORDER BY h.complaint_uuid, h.created_at) fr WHERE fr.created_at >= ${NOW} - interval '30 days'
        UNION ALL SELECT '5 Tenant answered "is it fixed?": ' || lower(lk.a), 'In the bot', 'Tenant', c.id FROM lk JOIN complaints c ON c.complaint_id::text = lk.cid WHERE lk.created_at >= now() - interval '30 days')
      SELECT step AS "Step", wh AS "Where", who AS "Who", COUNT(*) AS "Steps", COUNT(DISTINCT cid) AS "Complaints" FROM r GROUP BY 1,2,3 ORDER BY 1, 2, 4 DESC` },
  logged: { name: "Complaint bot · Messages the bot logged about complaints, by kind (last 30 days)", display: "table", vs: {},
    sql: `WITH ${BASE}, m AS (SELECT m.msg->>'template' tpl, m.complaint_id::text cid FROM complaint_bot_messages m JOIN complaints c ON c.complaint_id::text = m.complaint_id::text
        JOIN base b ON b.property_id = c.property_id WHERE m."user" = 'bot' AND m.created_at >= now() - interval '30 days' ${CATF("c")})
      SELECT CASE WHEN tpl IS NULL THEN 'Replies in a conversation' WHEN tpl = 'complaint_resolve_check' THEN '"Is it fixed?" checks' WHEN tpl ~* '(feedback|rating)' THEN 'Rating asks'
        WHEN tpl ~* 'escalat' THEN 'Escalations' WHEN tpl ~* 'assign' THEN 'Staff alerts' WHEN tpl ~* 'updat' THEN 'Status notices' ELSE 'Other (' || tpl || ')' END AS "Kind",
       COUNT(*) AS "Messages logged", COUNT(DISTINCT cid) AS "Complaints", ROUND(1.0*COUNT(*)/NULLIF(COUNT(DISTINCT cid),0),1) AS "Messages per complaint" FROM m GROUP BY 1 ORDER BY 2 DESC` },
  answers: { name: "Complaint bot · \"Is it fixed?\" checks and the tenant's answers (last 30 days)", display: "table", vs: {},
    sql: `WITH ${BASE}, ${ANS(30)}
      SELECT v.k AS "Line", v.n AS "Count", v.u AS "Counted in" FROM (VALUES
       (1,'"Is it fixed?" checks logged', (SELECT COUNT(*) FROM chk WHERE created_at >= now() - interval '30 days'), 'messages'),
       (2,'Complaints the bot asked about', (SELECT COUNT(DISTINCT cid) FROM chk WHERE created_at >= now() - interval '30 days'), 'complaints'),
       (3,'"Resolved" answers linked to a check', (SELECT COUNT(*) FROM lk WHERE a = 'Resolved' AND cid IS NOT NULL), 'answers'),
       (4,'Complaints the tenant confirmed fixed', (SELECT COUNT(DISTINCT cid) FROM lk WHERE a = 'Resolved'), 'complaints'),
       (5,'"Not resolved" answers linked to a check', (SELECT COUNT(*) FROM lk WHERE a = 'Not resolved' AND cid IS NOT NULL), 'answers'),
       (6,'Complaints the tenant said are not fixed', (SELECT COUNT(DISTINCT cid) FROM lk WHERE a = 'Not resolved'), 'complaints'),
       (7,'Answers after checks on two or more complaints (cannot tell which)', (SELECT COUNT(*) FROM lk WHERE nk > 1), 'answers'),
       (8,'Answers with no check at these properties in the 7 days before', (SELECT COUNT(*) FROM lk WHERE nk = 0), 'answers, any property')) v(o, k, n, u) ORDER BY v.o` },
  trend: { name: "Complaint bot · Month by month, each month on its own active properties", display: "line",
    vs: { "graph.dimensions": ["Month"], "graph.metrics": ["% raised through the bot", "% resolved through the bot"], "graph.x_axis.title_text": "Month", "graph.y_axis.title_text": "% of complaints", "graph.show_values": true },
    sql: `WITH months AS (SELECT generate_series(DATE '2026-08-01', date_trunc('month', ${NOW})::date, interval '1 month')::date mm),
      pay AS MATERIALIZED (SELECT y.property pk, date_trunc('month', y.paid_date)::date mm, SUM(y.net_amount) s FROM payments y WHERE y.status = 1 AND y.is_active = 1 AND y.paid_date >= DATE '2026-06-01' GROUP BY 1, 2),
      act AS MATERIALIZED (SELECT m.mm, pay.pk FROM months m JOIN pay ON pay.mm BETWEEN (m.mm - interval '2 months')::date AND m.mm GROUP BY 1, 2 HAVING SUM(pay.s) >= 100),
      ap AS MATERIALIZED (SELECT act.mm, p.id property_id FROM act JOIN property p ON p.pg_id || 'PG' || p.pg_number = act.pk
        WHERE COALESCE(p.is_test,false) = false AND COALESCE(p.pg_name,'') !~* '(test|tedt)' AND COALESCE(p.is_deleted,false) = false AND COALESCE(p.is_locked,false) = false
        AND p.pg_id <> 'Rt7Oa2L3A4PiHb0NvSh2rQvods93' AND p.id <> 'faaca976-8922-47f0-91a1-e9326adaacbd'),
      cm AS (SELECT date_trunc('month', c.created_at)::date mm, COUNT(*) n, COUNT(*) FILTER (WHERE c.image_name IS NULL) b FROM complaints c
        JOIN ap ON ap.property_id = c.property_id AND ap.mm = date_trunc('month', c.created_at)::date WHERE c.created_at >= DATE '2026-08-01' ${CATF("c")} GROUP BY 1),
      r AS (SELECT date_trunc('month', h.created_at)::date mm, c.property_id, h.complaint_uuid, bool_or(h.editor_user_type = 2) bot FROM complaint_history h JOIN complaints c ON c.id = h.complaint_uuid
        WHERE h.created_at >= DATE '2026-08-01' AND h.updated_key = 'status' AND h.updated_value = '5' AND h.action_description = 'Status Changed' ${CATF("c")} GROUP BY 1, 2, 3),
      rm AS (SELECT r.mm, COUNT(*) n, COUNT(*) FILTER (WHERE r.bot) b FROM r JOIN ap ON ap.property_id = r.property_id AND ap.mm = r.mm GROUP BY 1)
      SELECT to_char(m.mm, 'YYYY-MM') AS "Month", ${pct("cm.b", "cm.n")} AS "% raised through the bot", ${pct("rm.b", "rm.n")} AS "% resolved through the bot",
       cm.b AS "Raised through the bot", cm.n AS "Complaints raised", rm.b AS "Resolved through the bot", rm.n AS "Complaints resolved"
      FROM months m LEFT JOIN cm ON cm.mm = m.mm LEFT JOIN rm ON rm.mm = m.mm ORDER BY m.mm` },
  weekly: { name: "Complaint bot · Week by week, properties active today", display: "bar",
    vs: { "graph.dimensions": ["Week starting"], "graph.metrics": ["Raised through the bot"], "graph.x_axis.title_text": "Week starting", "graph.y_axis.title_text": "Complaints", "graph.show_values": true },
    sql: `WITH ${BASE}, ${CC(90)}, w AS (SELECT generate_series(date_trunc('week', ${NOW}) - interval '11 weeks', date_trunc('week', ${NOW}), interval '1 week') ws)
      SELECT w.ws::date AS "Week starting", COUNT(cc.id) FILTER (WHERE cc.bot) AS "Raised through the bot", COUNT(cc.id) AS "Complaints raised", ${pct("COUNT(cc.id) FILTER (WHERE cc.bot)", "COUNT(cc.id)")} AS "% raised through the bot"
      FROM w LEFT JOIN cc ON cc.created_at >= w.ws AND cc.created_at < w.ws + interval '1 week' GROUP BY 1 ORDER BY 1` },
  reach_trend: { name: "Complaint bot · Reach and use by month, accounts switched on today", display: "line",
    vs: { "graph.dimensions": ["Month"], "graph.metrics": ["Reach %", "Use %"], "graph.x_axis.title_text": "Month", "graph.y_axis.title_text": "%", "graph.show_values": true },
    sql: `WITH ${BASE}, ${CC(160)} SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS "Month", ${pct("COUNT(*) FILTER (WHERE is_on)", "COUNT(*)")} AS "Reach %",
      ${pct("COUNT(*) FILTER (WHERE is_on AND bot)", "COUNT(*) FILTER (WHERE is_on)")} AS "Use %" FROM cc WHERE created_at >= DATE '2026-08-01' GROUP BY 1 ORDER BY 1` },
  accounts: { name: "Complaint bot · Switched-on owner accounts, by the share of their complaints raised in the bot (last 30 days)", display: "table", vs: {},
    sql: `WITH ${BASE}, ${CC(30)}, a AS (SELECT pg_id, COUNT(*) n, COUNT(*) FILTER (WHERE bot) b FROM cc WHERE is_on GROUP BY 1), s AS (SELECT DISTINCT pg_id FROM base WHERE is_on),
      x AS (SELECT s.pg_id, COALESCE(a.n,0) n, COALESCE(a.b,0) b, CASE WHEN COALESCE(a.n,0) = 0 THEN '5 No complaints' WHEN 100.0*a.b/a.n >= 30 THEN '1 30% or more'
        WHEN 100.0*a.b/a.n >= 10 THEN '2 10 to 30%' WHEN a.b > 0 THEN '3 Under 10%' ELSE '4 None in the bot' END band FROM s LEFT JOIN a ON a.pg_id = s.pg_id)
      SELECT band AS "Share raised in the bot", COUNT(*) AS "Owner accounts", SUM(n) AS "Complaints", SUM(b) AS "Raised through the bot" FROM x GROUP BY 1 ORDER BY 1` },
  without_top: { name: "Complaint bot · Share raised through the bot, without the largest account", display: "scalar", vs: sfx("% without the largest account", "%"),
    sql: `WITH ${BASE}, ${CC(30)}, top AS (SELECT pg_id FROM cc WHERE bot GROUP BY 1 ORDER BY COUNT(*) DESC LIMIT 1)
      SELECT ${pct("COUNT(*) FILTER (WHERE cc.bot AND top.pg_id IS NULL)", "COUNT(*) FILTER (WHERE top.pg_id IS NULL)")} AS "% without the largest account" FROM cc LEFT JOIN top ON top.pg_id = cc.pg_id` },
  keep: { name: "Complaint bot · Do tenants come back to the bot? By month of their first complaint in it", display: "table", vs: {},
    sql: `WITH ${BASE}, ${FB}, tc AS MATERIALIZED (SELECT COALESCE(c.tenant_id::text, c.raised_by::text) w, c.created_at, (c.image_name IS NULL) bot FROM complaints c JOIN base b ON b.property_id = c.property_id
        WHERE c.created_by_type = 1 ${CATF("c")} AND c.created_at >= DATE '2026-08-01' AND COALESCE(c.tenant_id::text, c.raised_by::text) IN (SELECT w FROM fb WHERE f >= DATE '2026-08-01')),
      nx AS (SELECT DISTINCT ON (fb.w) fb.w, fb.f, tc.bot nb, tc.created_at nxt FROM fb LEFT JOIN tc ON tc.w = fb.w AND tc.created_at > fb.f + interval '1 hour' AND tc.created_at <= fb.f + interval '60 days'
        WHERE fb.f >= DATE '2026-08-01' AND fb.f <= ${NOW} - interval '60 days' ORDER BY fb.w, tc.created_at)
      SELECT to_char(date_trunc('month', f), 'YYYY-MM') AS "First complaint in the bot", COUNT(*) AS "Tenants (people)", COUNT(nxt) AS "Raised another within 60 days",
       COUNT(*) FILTER (WHERE nb) AS "Of those, in the bot", ${pct("COUNT(*) FILTER (WHERE nb)", "COUNT(nxt)")} AS "% of those, in the bot" FROM nx GROUP BY 1 ORDER BY 1` },
  staff: { name: "Complaint bot · Staff at active properties, from alert to resolve (people, last 30 days)", display: "table", vs: {},
    sql: `WITH ${BASE}, ${SP},
      al AS (SELECT DISTINCT right(m.phone,10) p10 FROM complaint_bot_messages m JOIN complaints c ON c.complaint_id::text = m.complaint_id::text JOIN base b ON b.property_id = c.property_id
        WHERE m."user" = 'bot' AND m.created_at >= now() - interval '30 days' AND right(m.phone,10) IN (SELECT p10 FROM sp)),
      ms AS (SELECT DISTINCT right(phone,10) p10 FROM complaint_bot_messages WHERE "user" = 'inbound' AND created_at >= now() - interval '30 days' AND right(phone,10) IN (SELECT p10 FROM sp)),
      hs AS (SELECT h.editor_user_uuid::text eu, (h.updated_key = 'status' AND h.updated_value = '5') res FROM complaint_history h JOIN complaints c ON c.id = h.complaint_uuid JOIN base b ON b.property_id = c.property_id
        WHERE h.created_at >= ${NOW} - interval '30 days' AND h.editor_user_type = 2 AND ((h.updated_key = 'status' AND h.action_description = 'Status Changed') OR h.updated_key = 'team_member'))
      SELECT v.k AS "Step", v.n AS "Staff (people)" FROM (VALUES (1,'A bot alert was logged to them about a complaint', (SELECT COUNT(*) FROM al)), (2,'Messaged the bot', (SELECT COUNT(*) FROM ms)),
       (3,'Did a step in the bot (status or assign)', (SELECT COUNT(DISTINCT eu) FROM hs)), (4,'Resolved a complaint in the bot', (SELECT COUNT(DISTINCT eu) FROM hs WHERE res))) v(o, k, n) ORDER BY v.o` },
  switched_off: { name: "Complaint bot · Owner accounts that switched the bot off", display: "table", vs: {},
    sql: `WITH ${BASE}, off AS (SELECT pg_id FROM complaint_bot_users GROUP BY 1 HAVING MAX(is_active) = 0)
      SELECT COALESCE(own.nm, off.pg_id) AS "Owner", COUNT(p.id) AS "Properties", COUNT(b.property_id) AS "Active properties", SUM(b.live) AS "Live tenants (people)"
      FROM off JOIN property p ON p.pg_id = off.pg_id LEFT JOIN base b ON b.property_id = p.id LEFT JOIN own ON own.pg_id = off.pg_id
      WHERE off.pg_id NOT IN (${HCSQL}) GROUP BY 1 HAVING COUNT(b.property_id) > 0 ORDER BY 3 DESC` },
  better: { name: "Complaint bot · Bot-raised against app-raised: is the work going better?", display: "table", vs: {},
    sql: `WITH ${BASE}, w AS MATERIALIZED (SELECT c.id, c.property_id, c.created_at, c.room_id, c.first_level, c.rating, (c.image_name IS NULL) bot, ${DAILY("c")} daily FROM complaints c
        JOIN base b ON b.property_id = c.property_id WHERE c.created_by_type = 1 AND c.created_at >= ${NOW} - interval '60 days' AND c.created_at < ${NOW} - interval '15 days' ${CATF("c")}),
      bothp AS (SELECT property_id FROM w GROUP BY 1 HAVING bool_or(bot) AND bool_or(NOT bot)),
      ws AS MATERIALIZED (SELECT w.* FROM w JOIN bothp USING (property_id)),
      hr AS MATERIALIZED (SELECT h.complaint_uuid, h.created_at, h.updated_value FROM complaint_history h WHERE h.complaint_uuid IN (SELECT id FROM ws) AND h.updated_key = 'status' AND h.action_description = 'Status Changed'),
      fr AS (SELECT complaint_uuid, MIN(created_at) fr FROM hr WHERE updated_value = '5' GROUP BY 1),
      ro AS (SELECT DISTINCT hr.complaint_uuid FROM hr JOIN fr USING (complaint_uuid) WHERE hr.created_at > fr.fr AND hr.updated_value <> '5'),
      rp AS (SELECT DISTINCT ws.id FROM ws JOIN fr ON fr.complaint_uuid = ws.id JOIN complaints c2 ON c2.property_id = ws.property_id AND c2.room_id = ws.room_id AND c2.first_level = ws.first_level
        AND c2.created_at > fr.fr AND c2.created_at <= fr.fr + interval '30 days'),
      g AS (SELECT ws.*, fr.fr, (ro.complaint_uuid IS NOT NULL) reop, (rp.id IS NOT NULL) rep FROM ws LEFT JOIN fr ON fr.complaint_uuid = ws.id LEFT JOIN ro ON ro.complaint_uuid = ws.id LEFT JOIN rp ON rp.id = ws.id)
      SELECT CASE WHEN bot THEN 'Raised in the bot' ELSE 'Raised in the app' END AS "Tenant complaints", COUNT(*) AS "Complaints", COUNT(DISTINCT property_id) AS "Properties",
       ${pct("COUNT(fr)", "COUNT(*)")} AS "% resolved so far",
       ${pct("COUNT(*) FILTER (WHERE fr <= created_at + CASE WHEN daily THEN interval '1 day' ELSE interval '7 days' END)", "COUNT(*)")} AS "% fixed inside the default target time",
       ROUND((percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM fr - created_at)/3600))::numeric, 1) AS "Median hours to first resolve",
       ${pct("COUNT(*) FILTER (WHERE reop)", "COUNT(fr)")} AS "% reopened (anyone), of resolved", ${pct("COUNT(*) FILTER (WHERE rep)", "COUNT(fr)")} AS "% followed by a repeat, of resolved",
       ROUND(AVG(rating) FILTER (WHERE rating BETWEEN 1 AND 5)::numeric, 2) AS "Average rating", ${pct("COUNT(*) FILTER (WHERE rating BETWEEN 1 AND 5)", "COUNT(*)")} AS "% rated"
      FROM g GROUP BY bot ORDER BY bot DESC` },
  update_asks: { name: "Complaint bot · Tenant messages asking for an update, last 30 days", display: "table", vs: {},
    sql: `WITH ${BASE}, tp AS MATERIALIZED (SELECT DISTINCT right(regexp_replace(COALESCE(t.phone,''),'\\D','','g'),10) p10 FROM tenant t JOIN base b ON b.property_id = t.property_id WHERE t.status IN (1,2)
        EXCEPT SELECT right(regexp_replace(COALESCE(phone,''),'\\D','','g'),10) FROM team_member),
      m AS MATERIALIZED (SELECT created_at, right(phone,10) p10 FROM complaint_bot_messages WHERE "user" = 'inbound' AND created_at >= now() - interval '60 days' AND msg->>'user_ans' ~* '\\m(update|status)\\M' AND right(phone,10) IN (SELECT p10 FROM tp)), ${W2}
      SELECT (w.tt AT TIME ZONE 'Asia/Kolkata')::date AS "Date", COUNT(m.created_at) AS "Messages asking for an update", COUNT(DISTINCT m.p10) AS "Tenants (people)" FROM w LEFT JOIN m ON ${IN30("m.created_at", "w")} GROUP BY w.tt ORDER BY w.tt` },
  act_off: { name: "Complaint bot · Switched off, tenants already trying the bot: switch on", display: "table", vs: {},
    sql: `WITH ${BASE}, ${PM}, tp AS MATERIALIZED (SELECT right(regexp_replace(COALESCE(t.phone,''),'\\D','','g'),10) p10, MAX(b.pg_id) pg_id FROM tenant t JOIN base b ON b.property_id = t.property_id WHERE t.status IN (1,2)
        GROUP BY 1 HAVING COUNT(DISTINCT b.pg_id) = 1 AND bool_and(NOT b.is_on)),
      rf AS (SELECT right(phone,10) p10, COUNT(*) n FROM complaint_bot_messages WHERE "user" = 'bot' AND created_at >= now() - interval '30 days' AND msg->>'ai_question' LIKE 'Sorry, we couldn''t verify your account%' GROUP BY 1),
      ra AS (SELECT tp.pg_id, SUM(rf.n) refusals, COUNT(DISTINCT rf.p10) phones FROM tp JOIN rf ON rf.p10 = tp.p10 GROUP BY 1),
      ca AS (SELECT b.pg_id, COUNT(*) n FROM complaints c JOIN base b ON b.property_id = c.property_id WHERE NOT b.is_on AND c.created_at >= ${NOW} - interval '30 days' ${CATF("c")} GROUP BY 1),
      pa AS (SELECT pg_id, MAX(owner) owner, COUNT(*) props, SUM(live) live FROM base WHERE NOT is_on GROUP BY 1)
      SELECT pa.owner AS "Owner", COALESCE(pm.nm, 'not assigned') AS "Portfolio manager", pa.props AS "Active properties", pa.live AS "Live tenants (people)",
       COALESCE(ra.phones, 0) AS "Tenants the bot refused (people)", COALESCE(ra.refusals, 0) AS "Refusals logged", COALESCE(ca.n, 0) AS "Complaints (30 days)"
      FROM pa LEFT JOIN ra ON ra.pg_id = pa.pg_id LEFT JOIN ca ON ca.pg_id = pa.pg_id LEFT JOIN pm ON pm.pg_id = pa.pg_id
      ORDER BY COALESCE(ra.refusals, 0) DESC, COALESCE(ca.n, 0) DESC LIMIT 15` },
  act_low: { name: "Complaint bot · Switched on, lowest share in the bot: find out why", display: "table", vs: {},
    sql: `WITH ${BASE}, ${PM}, ${CC(30)}, a AS (SELECT pg_id, MAX(owner) owner, COUNT(DISTINCT property_id) props, COUNT(*) n, COUNT(*) FILTER (WHERE bot) b FROM cc WHERE is_on GROUP BY 1 HAVING COUNT(*) >= 20)
      SELECT a.owner AS "Owner", COALESCE(pm.nm, 'not assigned') AS "Portfolio manager", a.props AS "Properties with complaints", a.n AS "Complaints (30 days)", a.b AS "Raised through the bot",
       ${pct("a.b", "a.n")} AS "% raised through the bot" FROM a LEFT JOIN pm ON pm.pg_id = a.pg_id ORDER BY 100.0*a.b/a.n, a.n DESC LIMIT 15` },
  act_staff: { name: "Complaint bot · Staff with the most alerts and no message back: show them the bot", display: "table", vs: {},
    sql: `WITH ${BASE}, ${SP},
      al AS (SELECT right(m.phone,10) p10, COUNT(*) n, MAX(m.created_at) last FROM complaint_bot_messages m JOIN complaints c ON c.complaint_id::text = m.complaint_id::text JOIN base b ON b.property_id = c.property_id
        WHERE m."user" = 'bot' AND m.created_at >= now() - interval '30 days' AND right(m.phone,10) IN (SELECT p10 FROM sp) GROUP BY 1),
      ms AS (SELECT DISTINCT right(phone,10) p10 FROM complaint_bot_messages WHERE "user" = 'inbound' AND created_at >= now() - interval '30 days' AND right(phone,10) IN (SELECT p10 FROM al))
      SELECT sp.nm AS "Staff member (person)", sp.des AS "Designation", COALESCE(own.nm, sp.pg_id) AS "Owner", al.n AS "Alerts logged (30 days)", (al.last AT TIME ZONE 'Asia/Kolkata')::date AS "Last alert"
      FROM al JOIN sp ON sp.p10 = al.p10 LEFT JOIN own ON own.pg_id = sp.pg_id WHERE al.p10 NOT IN (SELECT p10 FROM ms) ORDER BY al.n DESC LIMIT 15` },
  act_open: { name: "Complaint bot · Raised in the bot, still open past the default target time: chase", display: "table", vs: {},
    sql: `WITH ${BASE}, ${PM}, ${CC(90)}
      SELECT pr.pg_name AS "Property", cc.owner AS "Owner", COALESCE(pm.nm, 'not assigned') AS "Portfolio manager", cc.complaint_id AS "Complaint", cc.first_level AS "Category",
       cc.created_at::date AS "Raised", ROUND(EXTRACT(EPOCH FROM ${NOW} - cc.created_at)/86400, 1) AS "Days open", CASE WHEN cc.team_member_id IS NULL THEN 'Nobody assigned' ELSE 'Assigned' END AS "Assigned"
      FROM cc JOIN property pr ON pr.id = cc.property_id LEFT JOIN pm ON pm.pg_id = cc.pg_id
      WHERE cc.bot AND cc.status <> 5 AND cc.created_at < ${NOW} - CASE WHEN cc.daily THEN interval '1 day' ELSE interval '7 days' END ORDER BY cc.created_at LIMIT 15` },
  groups: { name: "Complaint bot · Every active property, in three groups", display: "table", vs: {},
    sql: `WITH ${BASE}, ${CC(90)}, g AS (SELECT b.property_id, b.live, CASE WHEN h.property_id IS NOT NULL THEN '1 With a complaint in 90 days, in the chosen category (listed below)' WHEN b.live > 0 THEN '2 Live tenants, no complaint in the chosen category in 90 days' ELSE '3 No live tenants' END grp
        FROM base b LEFT JOIN (SELECT DISTINCT property_id FROM cc) h ON h.property_id = b.property_id)
      SELECT grp AS "Group", COUNT(*) AS "Properties", SUM(live) AS "Live tenants (people)", COUNT(*) FILTER (WHERE live >= 6) AS "Of them, with 6 or more live tenants" FROM g GROUP BY 1 ORDER BY 1` },
  props: { name: "Complaint bot · Every property with a complaint in 90 days, and its next action", display: "table", vs: {},
    sql: `WITH ${BASE}, ${PM}, ${CC(90)}, ${RES(30)},
      a AS (SELECT property_id, COUNT(*) FILTER (WHERE created_at >= ${NOW} - interval '30 days') n30, COUNT(*) FILTER (WHERE bot AND created_at >= ${NOW} - interval '30 days') b30, COUNT(*) n90 FROM cc GROUP BY 1),
      r AS (SELECT property_id, COUNT(DISTINCT complaint_uuid) FILTER (WHERE bot) b FROM rs GROUP BY 1)
      SELECT pr.pg_name AS "Property", b.owner AS "Owner", COALESCE(pm.nm, 'not assigned') AS "Portfolio manager", CASE WHEN b.is_on THEN 'On' ELSE 'Off' END AS "Bot",
       b.live AS "Live tenants (people)", a.n90 AS "Complaints (90 days)", a.n30 AS "Complaints (30 days)", a.b30 AS "Raised through the bot (30 days)", COALESCE(r.b, 0) AS "Resolved through the bot (30 days)",
       ${pct("a.b30", "a.n30")} AS "% raised through the bot (30 days)",
       CASE WHEN NOT b.is_on THEN 'Switch the bot on' WHEN a.n30 = 0 THEN 'No complaints in 30 days' WHEN 100.0*a.b30/a.n30 < 10 THEN 'Show tenants the WhatsApp button'
            WHEN COALESCE(r.b, 0) = 0 THEN 'Show staff how to resolve in the bot' ELSE 'Keep going' END AS "Next action"
      FROM base b JOIN a ON a.property_id = b.property_id JOIN property pr ON pr.id = b.property_id LEFT JOIN pm ON pm.pg_id = b.pg_id LEFT JOIN r ON r.property_id = b.property_id
      ORDER BY a.n30 DESC, a.n90 DESC` },
  harms: { name: "Complaint bot · Notices the bot logged to tenants, by kind (last 30 days)", display: "table", vs: {},
    sql: `WITH ${BASE}, m AS (SELECT m.msg->>'template' tpl, m.tenant_uuid FROM complaint_bot_messages m JOIN tenant t ON t.id = m.tenant_uuid JOIN base b ON b.property_id = t.property_id
        WHERE m."user" = 'bot' AND m.created_at >= now() - interval '30 days' AND m.msg->>'template' IS NOT NULL)
      SELECT CASE WHEN tpl = 'complaint_resolve_check' THEN '"Is it fixed?" checks' WHEN tpl ~* '(feedback|rating)' THEN 'Rating asks' WHEN tpl ~* 'escalat' THEN 'Escalations'
        WHEN tpl ~* 'updat' THEN 'Status notices' ELSE 'Other (' || tpl || ')' END AS "Kind", COUNT(*) AS "Messages logged", COUNT(DISTINCT tenant_uuid) AS "Tenants (people)",
       ROUND(1.0*COUNT(*)/NULLIF(COUNT(DISTINCT tenant_uuid),0),1) AS "Messages per tenant" FROM m GROUP BY 1 ORDER BY 2 DESC` },
};

const NOTE = {
  g_raised: "Headline 1 (Sanchay, 9 Dec 2026): complaints raised through the bot, of every complaint at an active property, whoever raised it. Raised through the bot = saved with the image field empty, which the tenant app and manager app never do. Against the 30 days before.",
  g_raised_pct: "The target: 20% of all complaints raised through the bot by 31 Mar 2027 (Sanchay, 9 Dec 2026, \"B: all complaints\").",
  g_resolved: "Headline 2: complaints marked Resolved by a person in the bot (the analytics screen's Resolved). Counted once per complaint, whenever it was raised.",
  g_resolved_pct: "Of complaints marked Resolved in the period, the share where a person did it in the bot.",
  g_confirmed: "His rule R8, the tenant's yes is the closure. The tenant answered \"Resolved\" to the bot's \"is it fixed?\" check, linked to the complaint that check was about. It is in the chat log only, not on the complaint, until R8 is built. The bot began sending these checks on 24 Nov 2026, so there is no earlier month to compare.",
  g_started: "Complaints raised in the period where a person did a step in the bot: raised it there, changed its status there, or assigned it there. Steps the bot asks for (ratings) are not counted here.",
  g_habit: "Of complaints raised in the period by tenants who had raised one in the bot before, the share raised in the bot again.",
  g_lever: "Built from the same numbers as the cards above, so it moves with the data and the filters.",
  reach_use: "Reach = share of complaints at accounts with the bot switched on; RentOk moves it by switching accounts on. Use = share done in the bot inside those accounts; the product earns it. Share of all = reach x use.",
  funnel_p: "Each step counts only properties that passed every step before it. Switched on is today's state.",
  funnel_c: "Each step counts only complaints that passed every step before it.",
  path: "At today's volume. Switching every account on, with use as it is, reaches only the use share; use must rise too for 20%.",
  steps: "Steps counts every step (a complaint assigned twice is two steps); Complaints counts each complaint once. First rating: the first rating of each complaint, given in the last 30 days. The tenant's answers to \"is it fixed?\" come from the chat log, linked as on the answers card. Where: in the bot (a bot-written row), tenant app, team apps (manager app and web, not separable yet), automatic (routing). Who: from the team member's designation; manager or owner = owner, co-owner, manager, admin, head, supervisor or lead.",
  logged: "Only messages that carry a complaint number. Delivery and reading are not recorded, so these are messages logged, not sent. Status notices mostly carry no complaint number: see the notices card under harms.",
  answers: "The answer does not carry the complaint number. Each answer is linked to the \"is it fixed?\" check sent to the same phone in the 7 days before; when checks about two or more complaints went to that phone, the answer is counted apart, not linked. Answers with no check before them cannot be placed at a property and ignore the filters.",
  trend: "Each month counts only properties active in that month (Rs 100 or more collected in that month and the two before). The current month is not finished. Only the category filter applies here; the others filter today's properties.",
  weekly: "Properties active today, over time. The current week is not finished.",
  reach_trend: "Accounts switched on today, over time: which accounts were switched on in a past month is not recorded (issue 8752).",
  accounts: "Switched-on owner accounts with an active property in this view.",
  without_top: "One account can carry the share. This is the same share with the account that raised the most complaints in the bot left out.",
  keep: "Tenants grouped by the month of their first complaint in the bot. Raised another = any route, within 60 days, at these properties and in the chosen category. Shown only for tenants whose 60 days have passed.",
  staff: "People, counted by phone; a phone counts only when it is one staff member at one owner account and not a live tenant at an active property. Alert, step and resolve: about complaints at active properties. Messaged the bot: staff of an owner account that has an active property (a message names no complaint). Steps, not a funnel.",
  switched_off: "Owner accounts whose bot row was switched off, with no active row and not switched on in the code. The date it was switched off is not recorded (issue 8752).",
  better: "Tenant complaints raised 15 to 60 days ago, so each had time to be fixed, at properties with both kinds. Default target time: 1 day for daily services (food, cleaning, housekeeping, power, internet), 7 days for the rest; property settings not applied yet. Reopened = moved off Resolved after it, by anyone. Repeat = same room, same category, within 30 days of the first resolve. Ratings: 25% of bot-raised complaints get rated against 13% from the app, so the raters differ.",
  update_asks: "Tenant messages to the bot with the word update or status, from live tenants at these properties; phones that are also a staff member's are left out. A rough text match. Messages and people, last 30 days and the 30 before. His success test: this reaches zero.",
  act_off: "One row per owner account with the bot off. A refusal counts only for a phone that is a live tenant at one owner account. Rows ranked by how often the bot refused their tenants (\"we couldn't verify your account\"), then by complaints. Suggested action: switch the bot on. Top 15.",
  act_low: "Switched-on owner accounts with 20 or more complaints in 30 days, lowest share raised in the bot first. Suggested action: find out why. Top 15.",
  act_staff: "People, counted by phone as on the staff card. Staff with bot alerts logged about complaints at active properties, and no message to the bot in 30 days. Suggested action: show them the bot. Top 15.",
  act_open: "Complaints raised through the bot, not resolved, past the default target time (1 day for daily services, 7 days for the rest), oldest first. Suggested action: chase. Top 15.",
  groups: "The three groups add up to every active property in this view. With a category chosen, groups 1 and 2 are about that category only. Group 2: their tenants may still have problems that go by phone or WhatsApp to the manager, outside RentOk.",
  props: "Every active property with a complaint in the last 90 days. Metabase shows the first 2,000 rows; download the card for all of them. The owner filter searches owner and property names.",
  harms: "Template messages logged to tenants at these properties. The level 3 escalation repeats daily with no end (issue 8759).",
};

const TITLE = {
  g_raised: "Raised through the bot (30 days)", g_raised_pct: "% of all complaints (target 20%)", g_resolved: "Resolved through the bot (30 days)",
  g_resolved_pct: "% of resolved complaints", g_confirmed: "Tenant confirmed fixed in the bot (30 days)", g_started: "A person started a step in the bot (30 days)",
  g_habit: "Complaints from tenants who used the bot before: % raised in it again", g_lever: "What this means, and the lever that is short", reach_use: "Reach and use (30 days)",
  funnel_p: "Properties, step by step (30 days)", funnel_c: "Complaints, step by step (30 days)", path: "The path to 20% by 31 Mar 2027",
  steps: "Every step: where it happened and who did it (30 days)", logged: "Messages the bot logged about complaints, by kind (30 days)",
  answers: "\"Is it fixed?\" checks and the tenant's answers (30 days)", trend: "Month by month, each month on its own active properties (only the category filter applies)",
  weekly: "Week by week (properties active today)", reach_trend: "Reach and use by month (accounts switched on today)",
  accounts: "Switched-on owner accounts, by share raised in the bot (30 days)", without_top: "% raised in the bot, without the largest account",
  keep: "Do tenants come back to the bot?", staff: "Staff, from alert to resolve (people, 30 days)", switched_off: "Owner accounts that switched the bot off",
  better: "Bot-raised against app-raised tenant complaints", update_asks: "Tenant messages asking for an update (30 days)",
  act_off: "Switched off, tenants already trying the bot: switch on", act_low: "Switched on, lowest share in the bot: find out why",
  act_staff: "Staff with the most alerts and no message back: show them the bot", act_open: "Raised in the bot, still open past the default target time: chase",
  groups: "Every active property, in three groups", props: "Every property with a complaint in 90 days, and its next action", harms: "Notices the bot logged to tenants (30 days)",
};

const H = (t) => ({ text: `## ${t}`, w: 24, h: 1 }), T = (text, h, w = 24) => ({ text, w, h }), K = (card, w, h) => ({ card, w, h });
const layout = [
  T(`# Complaint bot: is every complaint going through the bot?

**The goal:** everyone who uses the complaints module (tenants, staff, managers, owners) uses the complaint bot, sold the way Intercom sells its AI agent. The unit is the complaint.

**Two headline numbers, kept apart (Sanchay, 9 Dec 2026):** complaints raised through the bot, and complaints resolved through the bot. **Target:** 20% of all complaints raised through the bot by 31 Mar 2027.

**How to read this page:** each heading is a question. Counts are distinct complaints at active properties (Rs 100 or more collected in the last 90 days), last 30 days, unless a card says otherwise. People counts are labelled as people. Each card's note (the i next to its title) says what it counts. Words are at the bottom.`, 4),
  H("1. At a glance"),
  K("g_raised", 6, 3), K("g_raised_pct", 6, 3), K("g_resolved", 6, 3), K("g_resolved_pct", 6, 3),
  K("g_confirmed", 8, 3), K("g_started", 8, 3), K("g_habit", 8, 3),
  K("g_lever", 24, 2), K("reach_use", 24, 3),
  H("2. Where are we against the goal?"),
  K("funnel_p", 12, 5), K("funnel_c", 12, 5), K("path", 24, 6),
  H("3. Who did each step, and where?"),
  K("steps", 24, 8),
  H("4. Messages logged are not use"),
  K("logged", 12, 6), K("answers", 12, 6),
  H("5. Is it growing?"),
  K("trend", 24, 6), K("weekly", 12, 6), K("reach_trend", 12, 6),
  H("6. Which accounts use it?"),
  K("accounts", 16, 4), K("without_top", 8, 4),
  H("7. Do they keep using it, and why do they stop?"),
  K("keep", 12, 5), K("staff", 12, 5), K("switched_off", 24, 4),
  T(`**Owners (people):** measured once on 9 Dec 2026, all properties: 61 had the daily report or an alert logged to them, 23 messaged the bot. Not live on this page yet: owner phones are not linked to accounts in a way this page can read.`, 2),
  H("8. Is the work getting better?"),
  K("better", 24, 4), K("update_asks", 8, 3),
  T(`His success test (feature map section 13): fixed inside the property's own promise; fewer reopened; the same thing failing three times becomes rare; staff loads within reach of each other; managers told more often than they ask; no tenant writes "any update". Loads and told-against-asked are not measurable yet (section 13).`, 3, 16),
  H("9. Who should we act on?"),
  T(`Four lists, each with its suggested action in the title. **Portfolio manager** comes from Sales Hub; "not assigned" means the owner has none there.`, 1),
  K("act_off", 24, 8), K("act_low", 24, 8), K("act_staff", 24, 8), K("act_open", 24, 8),
  H("10. Every property"),
  K("groups", 24, 3), K("props", 24, 10),
  H("11. Harms we watch"),
  K("harms", 24, 5),
  T(`Also watched: bot-raised complaints still open (section 9, last list; needs a look: on 9 Dec, of 175 open, only 30 had nobody assigned) and tenant messages asking for an update (section 8).`, 2),
  H("12. Related"),
  T(`- **The complaints module itself:** row F-27 on card 1489.
- **The phone call bot:** 2 accounts; filing is broken today (backend issue 8749).
- **The manager web test chat:** files real complaints at 2 accounts; counted as raised through the bot (at most a handful).`, 3),
  H("13. What this page cannot show yet"),
  T(`- **Manager app from manager web, the AI connector's writes, a note in the bot from one in the apps:** one source column on complaints and their history fixes it (backend issue 8761).
- **Tenant confirmed fixed** links through the chat log only, until his R8 makes the tenant's yes write the status.
- **Switch-on dates:** not recorded, so past months' switched-on accounts cannot be rebuilt (issue 8752). The 11 accounts switched on in the code are copied into this page by hand; if the code list changes, this page is wrong until it is updated.
- **Staff replies to alerts for complaints raised in the apps** go through the old outside bot, so they land nowhere (issue 8757).
- **Notices the apps send** are not logged. **Staff loads and "managers told more often than they ask":** no record of what a manager asked (issue 8759).
- **The phone call bot and the manager web test chat** also leave the image field empty, so they count as raised through the bot; split out when phone filing works (issue 8749).
- **Target time:** the default only (1 day daily services, 7 days the rest); the property's own setting is not applied yet.`, 6),
  H("14. Open questions"),
  T(`- **Target for resolved through the bot.** Pick: set it once issue 8757 ships, because until the bot reaches staff for complaints raised in the apps, staff cannot resolve most complaints in it. Decides: Sanchay.`, 2),
  H("Words on this page"),
  T(`- **Complaint:** any complaint at an active property, whoever raised it (tenant, staff for a tenant, staff for a room or the property). Counted once.
- **Through the bot:** a person did that step in the complaint bot. Today the bot runs on WhatsApp, plus a phone call bot at 2 accounts and a test chat on the manager web.
- **Raised through the bot:** saved by the bot (the image field left empty, which the tenant app and manager app do not do). Matches card 1470's "raised by bot".
- **Resolved through the bot:** the status moved to Resolved by a person in the bot (the analytics screen's Resolved, his R26).
- **Tenant confirmed fixed in the bot:** the tenant answered "Resolved" to the bot's "is it fixed?" check (his R8). Not the Closed status, which nobody can set yet.
- **A person started a step:** raised, changed the status or assigned, in the bot. **The bot asked:** a step the bot started (rating ask, status notice, alert, "is it fixed?" check).
- **Logged:** the bot saved the message. Delivery and reading are not recorded.
- **Reach:** share of complaints at switched-on accounts. **Use:** share inside switched-on accounts done through the bot.
- **Switched on:** the owner account has the bot on (a row in the bot's account table, or one of 11 accounts in the code). Account-wide; no per-property switch.
- **Staff at active properties:** for alerts, steps and resolves, staff acting on a complaint at an active property; for "messaged the bot", staff of an owner account that has an active property.
- **Target time:** the property's own setting; if none, 1 day for daily services (food, cleaning, housekeeping, power, internet) and 7 days for the rest. This page uses the default only.
- **Active property:** Rs 100 or more collected in the last 90 days; test, deleted and locked properties, the demo property and RentOk's own accounts left out (card 1480).
- **Came back to the bot:** a tenant who raised in the bot and raised another complaint within 60 days, also in the bot.`, 9),
];

const sqlOf = (k) => NEW[k]?.sql;
const SH = ["Any Sales Hub account", "Paid plan running today", "Not in Sales Hub"];
const P = (tag, value) => [{ type: "category", target: ["variable", ["template-tag", tag]], value }];
module.exports = {
  dashboardId: Number(require("./built.json").did), tabName: "Complaint bot", NEW, NOTE, TITLE, layout, sqlOf,
  noteSuffix: " Counts only active RentOk properties (card 1480).",
  PARAMS: { saleshub: "saleshub_param", owner: "owner_param", bot: "bot_param", size: "size_param", category: "category_param" },
  EXTRA_PARAMS: [
    { id: "saleshub_param", name: "Sales Hub", slug: "sales_hub", type: "category", sectionId: "string", values_source_type: "static-list", values_source_config: { values: SH } },
    { id: "owner_param", name: "Owner or property", slug: "owner", type: "category", sectionId: "string" },
    { id: "bot_param", name: "Bot", slug: "bot", type: "category", sectionId: "string", values_source_type: "static-list", values_source_config: { values: ["Switched on", "Switched off"] } },
    { id: "size_param", name: "Property size", slug: "size", type: "category", sectionId: "string", values_source_type: "static-list", values_source_config: { values: ["No live tenants", "1 to 5 live tenants", "6 to 20 live tenants", "21 or more live tenants"] } },
    { id: "category_param", name: "Complaint category", slug: "category", type: "category", sectionId: "string", values_source_type: "static-list", values_source_config: { values: ["Daily services", "Everything else"] } }],
  checks: async ({ mb, g, eq }) => {
    const now = (k, v = "all") => g(k, v)?.at(-1)?.[1];
    const fc = g("funnel_c"), fp = g("funnel_p"), ru = g("reach_use"), gr = g("groups"), an = g("answers");
    eq(now("g_raised"), ru?.[0][6], "raised through the bot = reach and use, Raised, through the bot (all)");
    eq(now("g_raised"), fc?.[2][2], "raised through the bot = complaints step 3 (none raised in the bot at switched-off accounts)");
    eq(ru?.[0][1], fc?.[0][2], "reach and use complaints = complaints step 1");
    eq(ru?.[0][2], fc?.[1][2], "at switched-on accounts = complaints step 2");
    eq(now("g_resolved"), ru?.[1][6], "resolved through the bot = reach and use, Resolved, through the bot");
    eq(now("g_confirmed"), an?.[3][1], "tenant confirmed fixed = answers line 4");
    eq(gr?.reduce((s, r) => s + r[1], 0), fp?.[0][2], "three groups add up to every active property");
    const st = g("steps"); eq(st?.find((r) => r[0] === "1 Raised" && r[1] === "In the bot")?.[4], now("g_raised"), "steps: raised in the bot = headline");
    eq(st?.filter((r) => r[0] === "3 Resolved" && r[1] === "In the bot").reduce((s, r) => s + r[3], 0) >= now("g_resolved"), true, "steps: resolve steps in the bot >= complaints resolved in the bot");
    eq(an?.[2][1] + an?.[4][1] + an?.[6][1] + an?.[7][1] <= 1000000, true, "answers lines are numbers");
    for (const t of [fp, fc]) eq(!!t && t.every((r, i) => i === 0 || r[2] <= t[i - 1][2]), true, "funnel steps never grow");
    for (const v of SH) eq(now("g_raised", v) >= 0, true, `${v}: raised is a number`);
    eq(now("g_raised", SH[0]) + now("g_raised", SH[2]), now("g_raised"), "raised: in + not in Sales Hub = all");
    const run1 = async (k, tag, val) => (await mb.run(module.exports.sqlOf(k), P(tag, val))).rows?.at(-1)?.[1];
    eq((await run1("g_raised", "bot", "Switched on")) + (await run1("g_raised", "bot", "Switched off")), now("g_raised"), "raised: switched on + switched off = all");
    eq((await run1("g_raised", "category", "Daily services")) + (await run1("g_raised", "category", "Everything else")), now("g_raised"), "raised: daily services + everything else = all");
    const sizes = ["No live tenants", "1 to 5 live tenants", "6 to 20 live tenants", "21 or more live tenants"];
    let s = 0; for (const z of sizes) s += await run1("g_raised", "size", z); eq(s, now("g_raised"), "raised: the four sizes add up to all");
    const cnt = await mb.run(`SELECT COUNT(*) FROM (${module.exports.sqlOf("props")}) a`); eq(Number(cnt.rows?.[0][0]), gr?.[0][1], "every property with a complaint is in the table");
    const own = (g("props")?.[0]?.[1] || "").match(/[A-Za-z]{4,}/)?.[0] || "";
    const os = await mb.run(module.exports.sqlOf("props"), P("owner", own)); eq(!!os.rows?.length && os.rows.every((r) => new RegExp(own, "i").test(r[0] + " " + r[1])), true, `owner search '${own}' (${os.rows?.length} rows)`);
  },
};
