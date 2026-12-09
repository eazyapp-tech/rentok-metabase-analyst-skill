// One-page spec for "Feature: Reviews (active properties)", dashboard 263.
// build.js turns this into cards + layout in one run; verify.js checks it. For Tasks: copy this file, swap the SQL and texts.
const Q = require("./sql.js");
// FIL lives in sql.js
const _FIL = `[[AND CASE {{saleshub}} WHEN 'Any Sales Hub account' THEN x.saleshub_live_owner WHEN 'Paid plan running today' THEN x.saleshub_paid_owner WHEN 'Not in Sales Hub' THEN NOT x.saleshub_live_owner ELSE TRUE END]]`;
const BASE = Q._BASE;
const NOW = `(now() AT TIME ZONE 'Asia/Kolkata')`;
const IST = (c) => `(${c} AT TIME ZONE 'Asia/Kolkata')::date`;
// the shared per-property facts from sql.js, with the base swapped for one that also carries the paid-plan flag
const FACTS = Q._FACTS;
const DAYS = `${Q._NOTICE},
 d AS (SELECT DISTINCT r.property_id, ${IST("r.created_at")} d FROM property_review_campaign_results r JOIN base b ON b.property_id=r.property_id LEFT JOIN ncid n_ ON n_.campaign_id=r.property_review_campaigns_id WHERE n_.campaign_id IS NULL),
 fst AS (SELECT property_id, MIN(d) f FROM d GROUP BY 1)`;
const C = { sent: "#509EE3", heard: "#88BF4D", popup: "#A7AFB8", warn: "#EF8C8C", nps: "#A989C5", paid: "#F2A86F" };
const pc = (cols) => ({ column_settings: Object.fromEntries(cols.map((c) => [JSON.stringify(["name", c]), { suffix: "%" }])) });
const ax = (x, y) => ({ "graph.x_axis.title_text": x, "graph.y_axis.title_text": y, "graph.show_values": true });

// owner-grouped action lists: one row per owner, their properties listed biggest first
const ACT = (where, flood = false) => `WITH ${FACTS},
 own AS (SELECT o.pg_id, COALESCE(NULLIF(TRIM(o.company_name),''), NULLIF(TRIM(o.owner_name),''), o.pg_name, o.pg_id) nm FROM property o WHERE o.pg_number=1),
 paid AS (SELECT pg_id, BOOL_OR(saleshub_paid_owner) paid FROM base GROUP BY 1),
 act AS (SELECT t.property_id, COUNT(*) n FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status=1 GROUP BY 1),
 ls AS (SELECT c.property_id, MAX(c.created_at) last_send FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id GROUP BY 1),
 flood AS (SELECT property_id, COUNT(*) fd, MAX(n) mx FROM (SELECT c.tenant_id, c.property_id, ${IST("c.created_at")} dd, COUNT(DISTINCT c.campaign_id) n FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id
   WHERE c.created_at>=now()-interval '30 days' GROUP BY 1,2,3 HAVING COUNT(DISTINCT c.campaign_id)>10) z GROUP BY 1),
 p AS MATERIALIZED (SELECT f.*, COALESCE(act.n,0) tenants, ls.last_send, COALESCE(paid.paid,false) paid, (fl.property_id IS NOT NULL) flood, COALESCE(fl.fd,0) fd, fl.mx FROM f
   LEFT JOIN act ON act.property_id=f.property_id LEFT JOIN ls ON ls.property_id=f.property_id LEFT JOIN paid ON paid.pg_id=f.pg_id LEFT JOIN flood fl ON fl.property_id=f.property_id),
 pm AS MATERIALIZED (SELECT lp.pg_id, string_agg(DISTINCT hp.pg_name, ', ') FILTER (WHERE hp.pg_name !~* '^([0-9]{4} users|users older|test account)') nm
   FROM tenant t JOIN property hp ON hp.id=t.property_id JOIN property lp ON lp.id::text=t.firebase_id
   WHERE hp.pg_id='Rt7Oa2L3A4PiHb0NvSh2rQvods93' AND t.status IN (1,2) AND LENGTH(t.firebase_id)=36 AND lp.pg_id IN (SELECT pg_id FROM base) GROUP BY 1),
 l AS (SELECT * FROM p WHERE ${where}),
 dup AS (SELECT nm FROM own GROUP BY nm HAVING COUNT(*)>1)
 SELECT MAX(COALESCE(own.nm, l.pg_id)) || CASE WHEN BOOL_OR(dup.nm IS NOT NULL) THEN ' (' || (array_agg(l.pg_name ORDER BY l.tenants DESC))[1] || ')' ELSE '' END AS "Owner", COALESCE(MAX(pm.nm), 'not assigned') AS "Portfolio manager", COUNT(*) AS "Properties", SUM(l.tenants) AS "Active tenants",${flood ? ` SUM(l.fd) AS "Tenant-days with more than 10 surveys (30 days)", MAX(l.mx) AS "Most surveys to one tenant in a day",` : ""}
  ${IST("MAX(l.last_send)")} AS "Last survey sent", COALESCE(${IST("MAX(l.last_ans)")}::text, 'never') AS "Last tenant answer",
  LEFT(string_agg(l.pg_name || ' (' || l.tenants || ')', ', ' ORDER BY l.tenants DESC), 110) AS "Biggest properties (active tenants)"
 FROM l LEFT JOIN own ON own.pg_id=l.pg_id LEFT JOIN dup ON dup.nm=own.nm LEFT JOIN pm ON pm.pg_id=l.pg_id WHERE TRUE [[AND (COALESCE(own.nm, l.pg_id) ILIKE '%' || {{owner}} || '%' OR l.pg_name ILIKE '%' || {{owner}} || '%')]] GROUP BY l.pg_id ORDER BY SUM(l.tenants) DESC LIMIT 15`;

const NEW = {
  daily: { name: "Reviews · Daily one-question sends vs all other surveys: how often each is answered", display: "table", vs: {} },
  head_power: { name: "Reviews · Properties hearing from tenants in 3 of the last 4 months", display: "scalar", vs: {},
    sql: `WITH ${FACTS} SELECT COUNT(*) FILTER (WHERE lvl='1 Heard back in 3 of the last 4 months') AS "Properties hearing from tenants in 3 of the last 4 months" FROM f` },
  head_power_pct: { name: "Reviews · % of active properties hearing from tenants in 3 of the last 4 months", display: "scalar", vs: pc(["% of active properties"]),
    sql: `WITH ${FACTS} SELECT ROUND(100.0*COUNT(*) FILTER (WHERE lvl='1 Heard back in 3 of the last 4 months')/NULLIF(COUNT(*),0),2) AS "% of active properties" FROM f` },
  funnel: { name: "Reviews · Steps from the first survey, each over its own time window", display: "row", vs: { "graph.dimensions": ["Step"], "graph.metrics": ["Properties"], "graph.show_values": true },
    sql: `WITH ${FACTS} SELECT * FROM (VALUES
      (1,'All time: sent a survey',(SELECT COUNT(*) FROM f WHERE ever_sent)),
      (2,'Last 30 days: sent one',(SELECT COUNT(*) FROM f WHERE sends30>0)),
      (3,'Last 30 days: heard back',(SELECT COUNT(*) FROM f WHERE last_ans>=now()-interval '30 days')),
      (4,'Last 4 months: heard back in 3 of them',(SELECT COUNT(*) FROM f WHERE lvl='1 Heard back in 3 of the last 4 months'))) v(o,"Step","Properties") ORDER BY o` },
  nps: { name: "Reviews · Tenant NPS by month", display: "line",
    vs: { "graph.dimensions": ["Month"], "graph.metrics": ["NPS score"], "graph.x_axis.scale": "ordinal", "graph.show_values": true, "graph.x_axis.title_text": "Month (answers that month)", "graph.y_axis.title_text": "NPS score, from -100 to 100", series_settings: { "NPS score": { color: C.nps } } } },
  weekly: { name: "Reviews · Week by week: properties hearing from tenants", display: "line",
    vs: { "graph.dimensions": ["Week starting"], "graph.metrics": ["Hearing from tenants (end of week)"], ...ax("Week starting", "Properties"), "graph.x_axis.scale": "ordinal", "graph.show_values": true,
      series_settings: { "Hearing from tenants (end of week)": { color: C.sent } } },
    sql: `WITH ${BASE}, ${DAYS},
 w AS (SELECT gs::date ws, LEAST(gs::date+7, ${NOW}::date+1) we FROM generate_series(date_trunc('week', ${NOW}) - interval '15 weeks', date_trunc('week', ${NOW}), interval '1 week') gs),
 s AS (SELECT w.ws, d.property_id, BOOL_OR(d.d >= w.ws-30 AND d.d < w.ws) at_start, BOOL_OR(d.d >= w.we-30 AND d.d < w.we) at_end FROM w JOIN d ON d.d >= w.ws-30 AND d.d < w.we GROUP BY 1,2)
 SELECT to_char(w.ws,'DD Mon') || CASE WHEN w.ws=date_trunc('week', ${NOW}) THEN ' (so far)' ELSE '' END AS "Week starting",
  COUNT(s.property_id) FILTER (WHERE s.at_start) AS "Hearing from tenants (start of week)",
  COUNT(s.property_id) FILTER (WHERE s.at_end AND NOT s.at_start AND fst.f >= w.ws AND fst.f < w.we) AS "+ Heard for the first time",
  COUNT(s.property_id) FILTER (WHERE s.at_end AND NOT s.at_start AND fst.f < w.ws) AS "+ Came back after 30 silent days",
  COUNT(s.property_id) FILTER (WHERE s.at_start AND NOT s.at_end) AS "- Went silent",
  COUNT(s.property_id) FILTER (WHERE s.at_end) AS "Hearing from tenants (end of week)"
 FROM w LEFT JOIN s ON s.ws=w.ws LEFT JOIN fst ON fst.property_id=s.property_id GROUP BY w.ws ORDER BY w.ws` },
  weekly_tbl: { name: "Reviews · Week by week: who started, came back and went silent", display: "table", vs: {} },
  keep: { name: "Reviews · Do they keep hearing from tenants? By month of the first answer", display: "bar",
    vs: { "graph.dimensions": ["First heard from tenants in"], "graph.metrics": ["Again 31 to 60 days later (%)", "Again 61 to 90 days later (%)", "Again 91 to 120 days later (%)"],
      ...ax("First heard from tenants in", "% of those properties"), "graph.x_axis.scale": "ordinal",
      ...pc(["Again 31 to 60 days later (%)", "Again 61 to 90 days later (%)", "Again 91 to 120 days later (%)"]),
      series_settings: { "Again 31 to 60 days later (%)": { color: C.heard }, "Again 61 to 90 days later (%)": { color: C.sent }, "Again 91 to 120 days later (%)": { color: C.nps } } },
    sql: `WITH ${BASE}, ${DAYS},
 c AS (SELECT fst.property_id, fst.f, date_trunc('month', fst.f)::date mm,
   BOOL_OR(d.d > fst.f+30 AND d.d <= fst.f+60) k1, BOOL_OR(d.d > fst.f+60 AND d.d <= fst.f+90) k2, BOOL_OR(d.d > fst.f+90 AND d.d <= fst.f+120) k3
   FROM fst JOIN d ON d.property_id=fst.property_id GROUP BY 1,2,3),
 t AS (SELECT ${NOW}::date today)
 SELECT CASE WHEN mm < '2026-04-01' THEN 'Before Apr 2026' ELSE to_char(mm,'Mon YYYY') END || ' (' || COUNT(*) || ')' AS "First heard from tenants in", COUNT(*) AS "Properties",
  ROUND(100.0*COUNT(*) FILTER (WHERE k1 AND f+60<=today)/NULLIF(COUNT(*) FILTER (WHERE f+60<=today),0),1) AS "Again 31 to 60 days later (%)",
  ROUND(100.0*COUNT(*) FILTER (WHERE k2 AND f+90<=today)/NULLIF(COUNT(*) FILTER (WHERE f+90<=today),0),1) AS "Again 61 to 90 days later (%)",
  ROUND(100.0*COUNT(*) FILTER (WHERE k3 AND f+120<=today)/NULLIF(COUNT(*) FILTER (WHERE f+120<=today),0),1) AS "Again 91 to 120 days later (%)"
 FROM c, t GROUP BY CASE WHEN mm < '2026-04-01' THEN 'Before Apr 2026' ELSE to_char(mm,'Mon YYYY') END ORDER BY MIN(mm)` },
  why_stop: { name: "Reviews · What changed at properties whose tenants stopped answering", display: "row",
    vs: { "graph.dimensions": ["What changed"], "graph.metrics": ["Properties"], ...ax("What changed", "Properties that stopped hearing back"), series_settings: { Properties: { color: C.warn } } },
    sql: `WITH ${FACTS},
 sch AS (SELECT property_id, BOOL_OR(is_active=1) on_now, BOOL_OR(is_active=0) off_now FROM property_templates_schedulers GROUP BY 1)
 SELECT CASE WHEN f.sends30>0 THEN 'Still sending, tenants stopped answering'
   WHEN sch.on_now THEN 'Automatic send is on, but nothing went out in 30 days'
   WHEN sch.off_now THEN 'Owner switched off the automatic send'
   ELSE 'Owner stopped sending by hand' END AS "What changed", COUNT(*) AS "Properties", COUNT(DISTINCT f.pg_id) AS "Owner accounts"
 FROM f LEFT JOIN sch ON sch.property_id=f.property_id WHERE f.lvl IN ('4 Stopped hearing back 31 to 60 days ago','5 Stopped hearing back over 60 days ago') GROUP BY 1 ORDER BY 2 DESC` },
  never_props: { name: "Reviews · Active properties that never sent a survey", display: "table", vs: {} },
  never_owners: { name: "Reviews · Owner accounts that never sent a survey", display: "table", vs: {} },
  levels_sent: { name: "Reviews · Levels, properties that ever sent", display: "table", vs: {} },
  owner_levels_sent: { name: "Reviews · Levels, owner accounts that ever sent", display: "table", vs: {} },
  coverage: { name: "Reviews · Month by month: asking, hearing back, and % of tenants answering at the middle property", display: "table", vs: {} },
  act_popup: { name: "Reviews · Act on: asking by app pop-up only, no answers in 30 days", display: "table", vs: {},
    sql: ACT(`sends30>0 AND NOT wa_owner AND answered30=0`) },
  act_flood: { name: "Reviews · Act on: more than 10 surveys to one tenant in a day", display: "table", vs: {},
    sql: ACT(`flood`, true) },
  act_slip: { name: "Reviews · Act on: tenants used to answer, now silent", display: "table", vs: {},
    sql: ACT(`lvl IN ('4 Stopped hearing back 31 to 60 days ago','5 Stopped hearing back over 60 days ago')`) },
  act_paid: { name: "Reviews · Act on: paid plan, 50+ active tenants, never sent a survey", display: "table", vs: {},
    sql: ACT(`pg_id IN (SELECT pg_id FROM p GROUP BY pg_id HAVING BOOL_AND(lvl='7 Never sent') AND BOOL_OR(paid) AND SUM(tenants)>=50)`) },
};

// notes shown behind the i on each card
const NOTE = {
  head_power: "The one number to watch. Active properties where tenants answered a survey in at least 3 of the last 4 calendar months, one of them in the last 30 days.",
  head_power_pct: "The one number to watch, as a share of all active properties. Goal: 100%.",
  head_heard: "Active properties where at least one tenant answered any survey, feedback or NPS question in the last 30 days. The step before the one number to watch.",
  head_pct: "Properties that heard from tenants in the last 30 days, out of all active properties.",
  head_owners: "Owner accounts (one owner's sign-up, all their properties) with at least one property that heard from tenants in the last 30 days.",
  chain: "Each step with properties and owner accounts, and the share of all active ones. 2a and 2b split step 2 by how tenants got the survey, so they add up to step 2. Steps 1 and 4 cannot be counted yet: the app does not record them. NPS answers have their own card, Tenant NPS by month.",
  weekly: "Properties with at least one tenant answer in the 30 days up to each week's end. Last 16 weeks, IST, weeks starting Monday; the last week is not finished, marked so far. It counts whole days, so the last point can differ by one or two from the 30-day headline.",
  weekly_tbl: "How each week's number moved, in time order. Start of week, plus properties whose tenants answered for the first time ever, plus properties that came back (they had heard back before, then got no answer for 30 days or more, and heard back again this week), minus properties that went silent (an answer in the 30 days before the week, none in the 30 days up to its end), equals end of week. Every row adds up, and each week starts where the last one ended.",
  trend: "Calendar months, IST. Properties that sent at least one survey, and properties where at least one tenant answered.",
  funnel: "Starts at the first send, because 9 in 10 active properties never sent one (number on the right). Each bar names its own time window (all time, last 30 days, last 4 months), so the bars are not one group shrinking step by step: a property can hear back in the last 30 days from a survey it sent earlier.",
  never_props: "Active properties that have never sent a survey, and their share of all active properties.",
  never_owners: "Owner accounts where no property has ever sent a survey, and their share of all owner accounts.",
  levels_sent: "Properties that ever sent a survey, by level. Each level's meaning is in the last column. A level with no properties shows 0.",
  owner_levels_sent: "An owner account takes the highest level any of its properties reaches (level 1 is the highest). Each level's meaning is in the last column.",
  keep: "Properties grouped by the month their tenants first answered. Share that heard from tenants again 31 to 60, 61 to 90 and 91 to 120 days after that first answer. The number in brackets is how many properties started that month; a 100% on a handful of properties means little. A bar at 0% means none of them heard from tenants again in that window. No bar means too early to tell: only properties old enough are counted.",
  why_stop: "Only properties that stopped hearing back 31 days ago or more. Read from send history and automatic-send settings; the product does not ask owners why they stopped.",
  reach: "Share of tenants asked in the last 30 days who answered, daily notices left out, as in the chain above. WhatsApp goes out only for 9 owner accounts RentOk switched it on for by hand; everyone else's tenants only see a 2-day pop-up in the tenant app. The two groups are not chosen at random, so the gap is a strong hint, not proof.",
  reach_tbl: "The numbers behind the chart. Answered surveys = one per tenant per survey.",
  daily: "Daily one-question sends: surveys with one question on an active daily schedule, mostly rule notices. Last 30 days. Different surveys set up counts survey forms, not sends; one form is sent many times, so answers can be more than forms. An answered survey is one tenant answering one send. Read the last column: answered surveys per 100 sends, how often each kind gets answered. The share columns show how much of all sending and answering each kind makes up.",
  guard_pct: "Tenant-days in the last 30 days where one tenant got more than 10 surveys. Flooding is not adoption.",
  guard: "Surveys one tenant got in one day, last 30 days. Only days a tenant got at least one survey are counted; the rows add up to all such tenant-days.",
  coverage: "Calendar months, IST. Properties that asked and that heard back each month. Last column: line up the properties that heard back that month by the share of their active tenants who answered; this is the one in the middle, so half are above it and half below.",
  nps: "NPS = % of 9 to 10 answers minus % of 0 to 6 answers, NPS questions only. Each month shows how many answers it rests on: a month with a handful of answers swings widely.",
  paid: "Owner accounts grouped by how they use Reviews. Each row's % is that group's own share on a paid plan, so the rows do not add up to 100. It shows a link, not that Reviews caused the payment.",
  act_popup: "Owners whose tenants only get the app pop-up, who sent in the last 30 days and got no answers. Suggested action: add them to survey WhatsApp (today a list in the backend). Top 15 owners by active tenants.",
  act_flood: "Owners with at least one tenant who got more than 10 surveys in one day in the last 30 days, with how many such tenant-days and the most one tenant got. Suggested action: fix the schedule; daily sends repeat, and an engineering fix is filed. Top 15 owners.",
  act_slip: "Owners with properties whose tenants used to answer and have been silent 31 days or more. Suggested action: call and restart a monthly check-in survey. Top 15 owners.",
  act_paid: "Owners on a paid plan with 50 or more active tenants, who have never sent a survey. Suggested action: show them Reviews and set up a monthly check-in. Top 15 owners.",
  props: "Every active property that ever sent a survey, for looking one up.",
  other: "Ratings tenants give outside surveys. Not counted in the levels or the headline.",
  public_reviews: "Every public tenant review ever saved. Public reviews are not built as a flow yet.",
};

const TITLE = {
  head_power: "Properties hearing from tenants in 3 of the last 4 months", head_power_pct: "% of active properties, 3 of the last 4 months",
  weekly: "Week by week: properties hearing from tenants", weekly_tbl: "Week by week: how the number moved", funnel: "Steps from the first survey, each over its own time window",
  keep: "Do they keep hearing from tenants? By month of the first answer (no bar = too early to tell)", why_stop: "What changed where tenants stopped answering",
  act_popup: "Asking by app pop-up only, no answers in 30 days: add to survey WhatsApp", act_flood: "More than 10 surveys to one tenant in a day: fix the schedule",
  act_slip: "Tenants used to answer, silent 31 days or more: call, restart a monthly check-in", act_paid: "Paid plan, 50+ active tenants, never sent: show Reviews",
  head_heard: "Heard from tenants, 30 days", head_pct: "% heard from tenants, 30 days", head_owners: "Owner accounts, 30 days",
  chain: "The chain, step by step, with owner accounts", trend: "Month by month: properties that sent, and that heard back",
  never_props: "Active properties that never sent a survey", never_owners: "Owner accounts that never sent a survey",
  levels_sent: "Levels, properties that ever sent", owner_levels_sent: "Levels, owner accounts that ever sent",
  reach: "% of tenants asked who answered: WhatsApp vs app pop-up only", reach_tbl: "How tenants get the survey: the numbers",
  daily: "Daily one-question sends vs all other surveys: how often each is answered", guard_pct: "Days a tenant got more than 10 surveys, % of all days a tenant got any (30 days)", guard: "Surveys one tenant got in one day, counted in tenant-days (one tenant on one day), last 30 days",
  coverage: "Month by month: asking, hearing back, and % of tenants answering at the middle property that heard back", nps: "Tenant NPS by month",
  paid: "Share of each owner group on a paid plan, by how they use Reviews (a link, not a cause)", props: "Every property that ever sent a survey",
  other: "Ratings tenants give outside surveys (after a complaint, at move-out, on food), last 30 days", public_reviews: "Public tenant reviews saved in RentOk, all time",
};

const H = (t) => ({ text: `## ${t}`, w: 24, h: 1 });
const T = (text, h, w = 24) => ({ text, w, h });
const K = (card, w, h) => ({ card, w, h });

const layout = [
  T(`# Reviews: are owners hearing how their tenants feel?

**The goal:** every active property hears from its tenants, every month. Active = Rs 100 or more collected in the last 90 days.

**The one number to watch:** active properties hearing from tenants in 3 of the last 4 months. The step before it is "heard from tenants in the last 30 days". Sending is only the first step: a survey nobody answers teaches the owner nothing.

**How to read this page:** each heading is a question. Each card's note (the i next to its title) says what it counts. Words like *pop-up only* and *answered survey* are in the glossary at the bottom. Counts cover the 30 days up to now unless a card says otherwise; months and weeks are IST. **Daily notices are left out** of the headline, the levels and the steps; the count with them is shown small under the top numbers. History is counted among properties active today. The Sales Hub filter at the top changes every card except public reviews. The Level filter changes only the two tables under *Which properties and owners*. Type part of an owner or property name in **Owner or property** to narrow the lists under *Who should we act on* and *Which properties and owners* to them.`, 5),
  H("1. Where are we against the goal?"),
  K("head_power", 6, 3), K("head_power_pct", 6, 3), K("head_heard", 4, 3), K("head_pct", 4, 3), K("head_owners", 4, 3),
  K("chain", 24, 7),
  H("2. Is it growing?"),
  K("weekly", 24, 7), K("weekly_tbl", 24, 7),
  K("trend", 24, 6),
  H("3. Where do properties drop off?"),
  K("funnel", 24, 6), K("never_props", 12, 3), K("never_owners", 12, 3),
  K("levels_sent", 12, 6), K("owner_levels_sent", 12, 6),
  H("4. Do they keep hearing from tenants, and why do they stop?"),
  K("keep", 24, 7),
  K("why_stop", 24, 5),
  H("5. How are tenants asked, and do they answer?"),
  K("reach", 24, 4), K("daily", 24, 4),
  K("reach_tbl", 24, 4),
  K("guard_pct", 6, 5), K("guard", 18, 5),
  K("coverage", 24, 7),
  H("6. What are tenants saying, and does it help the owner?"),
  K("nps", 24, 7),
  K("paid", 24, 5),
  H("7. Who should we act on?"),
  T(`Four lists, one row per owner account, with the biggest properties named. Each title says the suggested action. **Portfolio manager** comes from Sales Hub; "not assigned" means Sales Hub names no portfolio manager for this owner. Click the column to filter to one manager. An owner can be in more than one list.
A fifth list, **owners who opened Reviews but never sent**, cannot be built yet: most app opens carry no property id and CleverTap, the app analytics tool, is not in this database.`, 2),
  K("act_popup", 24, 10), K("act_flood", 24, 10), K("act_slip", 24, 10), K("act_paid", 24, 10),
  K("props", 24, 10),
  H("8. Other tenant ratings (not counted in the levels)"),
  K("other", 18, 4), K("public_reviews", 6, 4),
  H("10. What this page cannot show yet"),
  T(`- **Opened Reviews in the app, per owner:** 76% of Reviews opens in the app carry no property id, and CleverTap data is not in this database. CleverTap totals, 9 Sep to 7 Dec: 1,913 people opened Reviews 5,624 times. An app fix is filed.
- **Read the answers:** no app event when an owner opens Responses or results. An app fix is filed.
- **Channel per answer:** answers do not record WhatsApp or pop-up, and link opens are not recorded. An engineering fix is filed.
- **Notice or feedback:** the product has no survey type; "daily one-question" is the closest stand-in. An engineering fix is filed.
- **Repeat sends:** daily schedules send the same survey up to 5 times a day. An engineering fix is filed.
- **Why owners stop:** the product does not ask. Needs a product decision.`, 5),
  H("Words on this page"),
  T(`- **Active property:** Rs 100 or more collected in the last 90 days, from RentOk's list of active properties. Test, deleted and locked properties and RentOk's own plans account are left out.
- **Owner account:** one owner's RentOk sign-up, holding all their properties. An owner account takes the highest level any of its properties reaches (level 1 is the highest).
- **Survey:** any survey, feedback or NPS form sent from Reviews.
- **Daily notice:** a survey with one question on a daily schedule that is switched on today, mostly rule notices. Left out of the headline, the levels and the steps; the count with them is shown beside. This stand-in rule goes once surveys get a real type (an engineering fix is filed).
- **Answered survey:** one tenant answering one survey, however many questions it had.
- **Heard from tenants:** at least one answered survey.
- **Levels:** each level's name says what it means. **Heard back in 3 of the last 4 months:** tenants answered in 3 of the last 4 calendar months, one of them in the last 30 days; one month can be missed. **Heard back in 2 of the last 4 months:** the last 30 days and one more of the last 4 months. **Heard back in the last 30 days only:** the last 30 days and no other month. **Stopped hearing back 31 to 60 days ago** and **over 60 days ago:** when the last answer came.
- **Went silent:** had an answer in the 30 days before the week, none in the 30 days up to its end.
- **WhatsApp / pop-up only:** WhatsApp goes out only for 9 owner accounts RentOk switched it on for by hand. Everyone else's tenants see a "Review Required!" pop-up in the tenant app for 2 days.
- **Daily one-question sends:** surveys with one question on an active daily schedule, mostly rule notices.
- **NPS:** % of 9 to 10 answers minus % of 0 to 6 answers.`, 8),
];

require('./spec_add.js')(module.exports = { dashboardId: 263, tabName: "Reviews", NEW, NOTE, TITLE, layout, Q, ORDER: { levels_sent: "ladder", owner_levels_sent: "ladder" } });
const SQLKEY = { reach_tbl: "reach" };
NEW.weekly_tbl.sql = NEW.weekly.sql; NEW.nps.sql = Q.nps; for (const k of ["never_props", "never_owners", "coverage", "levels_sent", "owner_levels_sent", "daily"]) NEW[k].sql = Q[k];
const sqlOf = (k) => NEW[k]?.sql ?? Q[SQLKEY[k] ?? k];
Object.assign(module.exports, { sqlOf });

require("../cut.js")(module.exports, {
  steps: [
    ["st_asked", "2 Asked", "Last 30 days: asked tenants (sent a survey)", "Active properties that sent at least one survey to tenants in the last 30 days. Daily notices are left out, as everywhere on this page."],
    ["st_wa", "2a Of those asked: reached by WhatsApp", "Last 30 days: of those, reached by WhatsApp", "Of the properties that asked, the ones whose owner is on the survey WhatsApp list, so tenants got a WhatsApp message. The rest reach tenants only by the 2-day pop-up in the tenant app."],
  ],
  titles: { ex_heard: "Last 30 days: heard back from tenants", ex_power: "Last 4 months: heard back in 3 of them", ex_tenants: "Last 30 days: tenants who answered", reach_tbl: "Last 30 days: how tenants get the survey, and how many answer" },
  notes: { reach_tbl: "Last 30 days, daily notices left out. Sends counts every survey sent; one tenant can get the same survey many times, so sends are far more than tenants. Answered surveys = one tenant answering one survey. Read the last column: the share of tenants asked who answered. The WhatsApp row rests on few owner accounts, shown in its row, so read it as a lead, not a proof." },
  intro: `# Reviews: are owners hearing how their tenants feel?

**The goal:** every active property hears from its tenants every month. Active = Rs 100 or more collected in the last 90 days.

**The one number to watch:** active properties hearing from tenants in 3 of the last 4 months. Daily notices (one-question rule notices) are left out everywhere.

**How to read it:** every card names its own time window; the i beside a card says what it counts; words are in the glossary at the bottom. **Filters:** Sales Hub changes every card; Level and Owner or property change only the lists.`,
  words: (w) => w.replace(/\n- \*\*Daily one-question sends:\*\*[^\n]*/, "").replace(/\n- \*\*NPS:\*\*[^\n]*/, "")
    + "\n- **Asked:** sent at least one survey to tenants. **Heard back:** at least one tenant answered.\n- **Sends:** every survey sent to one tenant counts once, each time it is sent.",
  layout: ({ H, T, K, intro, cannot, words }) => [
    intro,
    H("At a glance: four steps, each with its own time window"),
    K("st_asked", 6, 3), K("st_wa", 6, 3), K("ex_heard", 6, 3), K("ex_power", 6, 3),
    K("st_asked_pct", 6, 1), K("st_wa_pct", 6, 1), K("ex_heard_pct", 6, 1), K("ex_power_pct", 6, 1),
    K("ex_tenants", 8, 3), K("ex_lever", 16, 4), K("ex_tenants_pct", 8, 1),
    H("1. Is it growing?"), K("weekly", 24, 7),
    H("2. How are tenants asked, and do they answer?"), K("reach_tbl", 24, 4),
    H("3. Who should we act on?"),
    T("Three lists, one row per owner account, with the biggest properties named. Each title says the window and the suggested action. An owner can be in more than one list.", 1),
    K("act_popup", 24, 10), K("act_slip", 24, 10), K("act_paid", 24, 10),
    H("4. Every active property, its level and next action"), K("props", 24, 10),
    H("5. What this page cannot show yet"), cannot,
    H("Words on this page"), words,
  ],
  checkOnly: ["chain", "funnel", "levels_sent", "owners_lvl", "ex_heard_all", "ex_power_all"],
});
