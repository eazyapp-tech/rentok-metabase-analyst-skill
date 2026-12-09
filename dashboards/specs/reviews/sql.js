// SQL for the "Feature: Reviews" dashboard. Every card counts from card 1480 (active properties) with the Sales Hub filter.
const FIL=`[[AND CASE {{saleshub}} WHEN 'Any Sales Hub account' THEN x.saleshub_live_owner WHEN 'Paid plan running today' THEN x.saleshub_paid_owner WHEN 'Not in Sales Hub' THEN NOT x.saleshub_live_owner ELSE TRUE END]]`;
const BASE=`base AS MATERIALIZED (SELECT x.property_id, x.pg_id, x.pg_name, x.saleshub_paid_owner FROM {{#1480-active-rentok-properties-base}} x WHERE TRUE ${FIL})`;
const WA=`('r2mVapcmMIRSNm5EJtShycN1LMK2','NAHOpPThhJh5WzC6UX3FzvYpIao1','8gbZ4BEwCDasQn7J6vJ9DWddsxh1','Rfl5xKQlV6fYSs1mWj3caCBy2Ee2','Cy3zJrZltkQVbEb95BvxpCplQFH2','mfPmPUg4JQYoktjNEAKD1pNV2sj1','UWoyhIRwaqX8S7diPoQUyY1PfAQ2','zZkcWRvr11RwD3K1yyu7czctmOh1','kaZTrHruWyR4Jtt5Ei92U1QQdKv2')`;
// Daily notices: one-question surveys on a daily schedule switched on today (mostly rule notices). Left out of the headline,
// levels and steps (Sanchay, 8 Dec 2026). Replace with the survey type once rentok-backend issue 8729 ships.
const NOTICE=`nt AS MATERIALIZED (SELECT q.property_template_id t FROM property_templates_questions_metadata q WHERE q.property_template_id IN (SELECT property_templates_id FROM property_templates_schedulers WHERE frequency='daily' AND is_active=1) GROUP BY 1 HAVING COUNT(*)=1),
 ncid AS MATERIALIZED (SELECT DISTINCT c.campaign_id FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id WHERE c.property_templates_id IN (SELECT t FROM nt))`;
const NOW=`(now() AT TIME ZONE 'Asia/Kolkata')`;
const M0=`date_trunc('month', ${NOW})`;
// one row per property with everything the level and chain cards need
const FACTS=`${BASE}, ${NOTICE},
 s30 AS (SELECT c.property_id, COUNT(*) sends, COUNT(DISTINCT c.tenant_id) tenants_asked FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id LEFT JOIN ncid n_ ON n_.campaign_id=c.campaign_id WHERE n_.campaign_id IS NULL AND c.created_at>=now()-interval '30 days' GROUP BY 1),
 sever AS (SELECT DISTINCT c.property_id FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id LEFT JOIN ncid n_ ON n_.campaign_id=c.campaign_id WHERE n_.campaign_id IS NULL),
 a AS (SELECT r.property_id, MAX(r.created_at) last_ans,
   COUNT(DISTINCT date_trunc('month', r.created_at AT TIME ZONE 'Asia/Kolkata')) FILTER (WHERE r.created_at AT TIME ZONE 'Asia/Kolkata' >= ${M0} - interval '3 months') m4,
   COUNT(DISTINCT (r.tenant_id, r.property_review_campaigns_id)) FILTER (WHERE r.created_at>=now()-interval '30 days') answered30,
   COUNT(DISTINCT r.tenant_id) FILTER (WHERE r.created_at>=now()-interval '30 days') tenants_ans30
   FROM property_review_campaign_results r JOIN base b ON b.property_id=r.property_id LEFT JOIN ncid n_ ON n_.campaign_id=r.property_review_campaigns_id WHERE n_.campaign_id IS NULL GROUP BY 1),
 nps30 AS (SELECT DISTINCT ans.property_id FROM property_review_campaign_result_answers ans JOIN property_review_campaign_results r ON r.id=ans.property_review_campaign_results_id JOIN property_templates_questions_metadata q ON q.id=r.property_templates_questions_metadata_id JOIN base b ON b.property_id=ans.property_id LEFT JOIN ncid n_ ON n_.campaign_id=r.property_review_campaigns_id WHERE n_.campaign_id IS NULL AND q.type=2 AND ans.created_at>=now()-interval '30 days'),
 f AS (SELECT b.property_id, b.pg_id, b.pg_name, (b.pg_id IN ${WA}) wa_owner,
   COALESCE(s.sends,0) sends30, COALESCE(s.tenants_asked,0) tenants_asked30, (sv.property_id IS NOT NULL) ever_sent,
   a.last_ans, COALESCE(a.m4,0) m4, COALESCE(a.answered30,0) answered30, COALESCE(a.tenants_ans30,0) tenants_ans30, (n.property_id IS NOT NULL) nps30,
   CASE WHEN a.last_ans>=now()-interval '30 days' AND a.m4>=3 THEN '1 Heard back in 3 of the last 4 months'
        WHEN a.last_ans>=now()-interval '30 days' AND a.m4>=2 THEN '2 Heard back in 2 of the last 4 months'
        WHEN a.last_ans>=now()-interval '30 days' THEN '3 Heard back in the last 30 days only'
        WHEN a.last_ans>=now()-interval '60 days' THEN '4 Stopped hearing back 31 to 60 days ago'
        WHEN a.last_ans IS NOT NULL THEN '5 Stopped hearing back over 60 days ago'
        WHEN sv.property_id IS NOT NULL THEN '6 Sent, never heard back'
        ELSE '7 Never sent' END lvl
  FROM base b LEFT JOIN s30 s ON s.property_id=b.property_id LEFT JOIN sever sv ON sv.property_id=b.property_id LEFT JOIN a ON a.property_id=b.property_id LEFT JOIN nps30 n ON n.property_id=b.property_id)`;
const LVDEF=`(VALUES ('1 Heard back in 3 of the last 4 months','Tenants answered in 3 of the last 4 months, one of them in the last 30 days'),('2 Heard back in 2 of the last 4 months','Answered in the last 30 days and in 2 of the last 4 months'),
  ('3 Heard back in the last 30 days only','Answered in the last 30 days only'),('4 Stopped hearing back 31 to 60 days ago','Last answer 31 to 60 days ago'),('5 Stopped hearing back over 60 days ago','Answered before, nothing in 60 days'),
  ('6 Sent, never heard back','Sent surveys, no tenant has ever answered')) lv(lvl, means)`;
const pct=(n,d)=>`ROUND(100.0*${n}/NULLIF(${d},0),2)`;
module.exports={
head_heard:`WITH ${FACTS} SELECT COUNT(*) FILTER (WHERE last_ans>=now()-interval '30 days') AS "Properties that heard from tenants" FROM f`,
head_pct:`WITH ${FACTS} SELECT ${pct("COUNT(*) FILTER (WHERE last_ans>=now()-interval '30 days')","COUNT(*)")} AS "% of active properties (goal 100%)" FROM f`,
head_asked:`WITH ${FACTS} SELECT COUNT(*) FILTER (WHERE sends30>0) AS "Properties that sent a survey" FROM f`,
head_owners:`WITH ${FACTS} SELECT COUNT(DISTINCT pg_id) FILTER (WHERE last_ans>=now()-interval '30 days') AS "Owner accounts that heard from tenants" FROM f`,
chain:`WITH ${FACTS}, t AS (SELECT COUNT(*) np, COUNT(DISTINCT pg_id) no FROM f),
 st(ord, step, what, cond) AS (VALUES
  (1,'1 Opened Reviews in the app','Owner opened Reviews in the app. Recorded in CleverTap, the app analytics tool, not in this database',NULL::text),
  (2,'2 Asked','Sent at least one survey to tenants in the last 30 days (daily notices left out)','asked'),
  (3,'2a Of those asked: reached by WhatsApp','Asked, and the owner is on the WhatsApp list, so tenants got a WhatsApp message','wa'),
  (4,'2b Of those asked: app pop-up only','Asked, but tenants only got the 2-day pop-up in the tenant app','popup'),
  (5,'3 Heard back (headline)','At least one tenant answered in the last 30 days','heard'),
  (6,'4 Read the answers','Owner opened the answers. The app does not record this yet',NULL),
  (7,'5 Kept hearing back: 3 of the last 4 months','Answers in 3 of the last 4 calendar months, one of them in the last 30 days','power'))
 SELECT st.step AS "Step", st.what AS "What is counted",
  CASE WHEN st.cond IS NULL THEN NULL ELSE COUNT(f.property_id) END AS "Properties",
  CASE WHEN st.cond IS NULL THEN NULL ELSE ROUND(100.0*COUNT(f.property_id)/MAX(t.np),2) END AS "% of active properties",
  CASE WHEN st.cond IS NULL THEN NULL ELSE COUNT(DISTINCT f.pg_id) END AS "Owner accounts",
  CASE WHEN st.cond IS NULL THEN NULL ELSE ROUND(100.0*COUNT(DISTINCT f.pg_id)/MAX(t.no),2) END AS "% of owner accounts"
 FROM st CROSS JOIN t LEFT JOIN f ON (st.cond='asked' AND f.sends30>0) OR (st.cond='wa' AND f.sends30>0 AND f.wa_owner) OR (st.cond='popup' AND f.sends30>0 AND NOT f.wa_owner)
   OR (st.cond='heard' AND f.last_ans>=now()-interval '30 days') OR (st.cond='power' AND f.lvl='1 Heard back in 3 of the last 4 months')
 GROUP BY st.ord, st.step, st.what, st.cond ORDER BY st.ord`,
trend:`WITH ${BASE},
 s AS (SELECT date_trunc('month', c.created_at AT TIME ZONE 'Asia/Kolkata') mm, COUNT(DISTINCT c.property_id) p FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id WHERE c.created_at>='2026-01-01' GROUP BY 1),
 a AS (SELECT date_trunc('month', r.created_at AT TIME ZONE 'Asia/Kolkata') mm, COUNT(DISTINCT r.property_id) p, COUNT(DISTINCT (r.tenant_id, r.property_review_campaigns_id)) subs FROM property_review_campaign_results r JOIN base b ON b.property_id=r.property_id WHERE r.created_at>='2026-01-01' GROUP BY 1)
 SELECT to_char(s.mm,'Mon YYYY') || CASE WHEN s.mm=${M0} THEN ' (so far)' ELSE '' END AS "Month", s.p AS "Properties that sent", COALESCE(a.p,0) AS "Properties that heard back", COALESCE(a.subs,0) AS "Answered surveys" FROM s LEFT JOIN a ON a.mm=s.mm ORDER BY s.mm`,
levels:`WITH ${FACTS} SELECT lvl AS "Level", COUNT(*) AS "Properties", ${pct("COUNT(*)","SUM(COUNT(*)) OVER ()")} AS "% of active properties", COUNT(DISTINCT pg_id) AS "Owner accounts" FROM f GROUP BY 1 ORDER BY 1`,
 levels_sent:`WITH ${FACTS} SELECT lv.lvl AS "Level", COUNT(f.property_id) AS "Properties", lv.means AS "What it means" FROM ${LVDEF} LEFT JOIN f ON f.lvl=lv.lvl GROUP BY lv.lvl, lv.means ORDER BY 1`,
 owner_levels_sent:`WITH ${FACTS}, o AS (SELECT pg_id, MIN(lvl) best FROM f GROUP BY 1) SELECT lv.lvl AS "Highest level among its properties", COUNT(o.pg_id) AS "Owner accounts", lv.means AS "What it means" FROM ${LVDEF} LEFT JOIN o ON o.best=lv.lvl GROUP BY lv.lvl, lv.means ORDER BY 1`,
 never_props:`WITH ${FACTS} SELECT COUNT(*) FILTER (WHERE lvl='7 Never sent') AS "Properties that never sent a survey", ${pct("COUNT(*) FILTER (WHERE lvl='7 Never sent')","COUNT(*)")} AS "% of all active properties" FROM f`,
 never_owners:`WITH ${FACTS}, o AS (SELECT pg_id, MIN(lvl) best FROM f GROUP BY 1) SELECT COUNT(*) FILTER (WHERE best='7 Never sent') AS "Owner accounts that never sent a survey", ${pct("COUNT(*) FILTER (WHERE best='7 Never sent')","COUNT(*)")} AS "% of all owner accounts" FROM o`,
owner_levels:`WITH ${FACTS}, o AS (SELECT pg_id, MIN(lvl) best FROM f GROUP BY 1)
 SELECT best AS "Highest level among its properties", COUNT(*) AS "Owner accounts", ${pct("COUNT(*)","SUM(COUNT(*)) OVER ()")} AS "% of owner accounts" FROM o GROUP BY 1 ORDER BY 1`,
props:`WITH ${FACTS} SELECT f.pg_name AS "Property", COALESCE(NULLIF(TRIM(o.company_name),''), NULLIF(TRIM(o.owner_name),''), o.pg_name, f.pg_id) AS "Owner", lvl AS "Level", CASE WHEN wa_owner THEN 'WhatsApp + pop-up' ELSE 'Pop-up only' END AS "How tenants get it",
  f.sends30 AS "Sends, last 30 days", tenants_asked30 AS "Tenants asked", answered30 AS "Answered surveys", tenants_ans30 AS "Tenants answering", (last_ans AT TIME ZONE 'Asia/Kolkata')::date AS "Last answer"
 FROM f LEFT JOIN property o ON o.pg_id=f.pg_id AND o.pg_number=1 WHERE ever_sent ORDER BY lvl, answered30 DESC, sends30 DESC`,
reach:`WITH ${BASE}, ${NOTICE},
 c AS (SELECT c.property_id, c.tenant_id, c.campaign_id, (b.pg_id IN ${WA}) wa, b.pg_id FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id LEFT JOIN ncid n_ ON n_.campaign_id=c.campaign_id WHERE n_.campaign_id IS NULL AND c.created_at>=now()-interval '30 days'),
 r AS (SELECT DISTINCT r.tenant_id, r.property_review_campaigns_id cid, r.property_id FROM property_review_campaign_results r JOIN base b ON b.property_id=r.property_id LEFT JOIN ncid n_ ON n_.campaign_id=r.property_review_campaigns_id WHERE n_.campaign_id IS NULL AND r.created_at>=now()-interval '30 days')
 SELECT CASE WHEN c.wa THEN 'WhatsApp + app pop-up (owners RentOk switched WhatsApp on for)' ELSE 'App pop-up only (everyone else)' END AS "How tenants get the survey",
  COUNT(DISTINCT c.property_id) AS "Properties sending", COUNT(DISTINCT c.pg_id) AS "Owner accounts", COUNT(*) AS "Sends", COUNT(DISTINCT c.tenant_id) AS "Tenants asked",
  COUNT(DISTINCT (r.tenant_id, r.cid)) AS "Answered surveys", COUNT(DISTINCT r.tenant_id) AS "Tenants answering",
  ROUND(100.0*COUNT(DISTINCT r.tenant_id)/NULLIF(COUNT(DISTINCT c.tenant_id),0),2) AS "% of tenants asked who answered"
 FROM c LEFT JOIN r ON r.tenant_id=c.tenant_id AND r.cid=c.campaign_id GROUP BY 1 ORDER BY 1 DESC`,
daily:`WITH ${BASE},
 one AS (SELECT q.property_template_id t FROM property_templates_questions_metadata q GROUP BY 1 HAVING COUNT(*)=1),
 dly AS (SELECT DISTINCT property_templates_id t FROM property_templates_schedulers WHERE frequency='daily' AND is_active=1),
 c AS (SELECT c.property_id, c.tenant_id, c.campaign_id, c.property_templates_id, CASE WHEN d.t IS NOT NULL AND o.t IS NOT NULL THEN '1 Daily one-question sends' ELSE '2 All other surveys' END kind
   FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id LEFT JOIN one o ON o.t=c.property_templates_id LEFT JOIN dly d ON d.t=c.property_templates_id WHERE c.created_at>=now()-interval '30 days'),
 r AS (SELECT DISTINCT r.tenant_id, r.property_review_campaigns_id cid FROM property_review_campaign_results r JOIN base b ON b.property_id=r.property_id WHERE r.created_at>=now()-interval '30 days')
 SELECT kind AS "Kind of send", COUNT(DISTINCT property_templates_id) AS "Different surveys set up", COUNT(DISTINCT c.property_id) AS "Properties", COUNT(*) AS "Sends", ${pct("COUNT(*)","SUM(COUNT(*)) OVER ()")} AS "% of all sends", COUNT(DISTINCT (r.tenant_id, r.cid)) AS "Answered surveys",
  ${pct("COUNT(DISTINCT (r.tenant_id, r.cid))","SUM(COUNT(DISTINCT (r.tenant_id, r.cid))) OVER ()")} AS "% of all answered surveys", ROUND(100.0*COUNT(DISTINCT (r.tenant_id, r.cid))/NULLIF(COUNT(*),0),2) AS "Answered surveys per 100 sends"
 FROM c LEFT JOIN r ON r.tenant_id=c.tenant_id AND r.cid=c.campaign_id GROUP BY 1 ORDER BY 1`,
guard:`WITH ${BASE},
 td AS (SELECT c.tenant_id, c.property_id, (c.created_at AT TIME ZONE 'Asia/Kolkata')::date d, COUNT(DISTINCT c.campaign_id) n,
   COUNT(DISTINCT c.campaign_id) - COUNT(DISTINCT c.property_templates_id) repeats FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id WHERE c.created_at>=now()-interval '30 days' GROUP BY 1,2,3)
 SELECT CASE WHEN n=1 THEN '1 survey' WHEN n=2 THEN '2 surveys' WHEN n<=5 THEN '3 to 5 surveys' WHEN n<=10 THEN '6 to 10 surveys' ELSE 'More than 10 surveys' END AS "Surveys one tenant got in one day",
  COUNT(*) AS "Tenant-days", ${pct("COUNT(*)","SUM(COUNT(*)) OVER ()")} AS "% of tenant-days", COUNT(DISTINCT property_id) AS "Properties", COUNT(*) FILTER (WHERE repeats>0) AS "Tenant-days with the same survey repeated"
 FROM td GROUP BY 1, CASE WHEN n=1 THEN 1 WHEN n=2 THEN 2 WHEN n<=5 THEN 3 WHEN n<=10 THEN 4 ELSE 5 END ORDER BY MIN(n)`,
guard_pct:`WITH ${BASE},
 td AS (SELECT c.tenant_id, (c.created_at AT TIME ZONE 'Asia/Kolkata')::date d, COUNT(DISTINCT c.campaign_id) n FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id WHERE c.created_at>=now()-interval '30 days' GROUP BY 1,2)
 SELECT ROUND(100.0*COUNT(*) FILTER (WHERE n>10)/NULLIF(COUNT(*),0),1) AS "% of tenant-days with more than 10 surveys" FROM td`,
coverage:`WITH ${BASE}, act AS (SELECT t.property_id, COUNT(*) active FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status=1 GROUP BY 1),
 m AS (SELECT date_trunc('month', c.created_at AT TIME ZONE 'Asia/Kolkata') mm, c.property_id, COUNT(DISTINCT c.tenant_id) asked FROM property_review_campaigns c JOIN base b ON b.property_id=c.property_id WHERE c.created_at>='2026-06-01' GROUP BY 1,2),
 r AS (SELECT date_trunc('month', r.created_at AT TIME ZONE 'Asia/Kolkata') mm, r.property_id, COUNT(DISTINCT r.tenant_id) answered FROM property_review_campaign_results r JOIN base b ON b.property_id=r.property_id JOIN tenant tt ON tt.id=r.tenant_id AND tt.status=1 AND tt.property_id=r.property_id WHERE r.created_at>='2026-06-01' GROUP BY 1,2)
 SELECT to_char(m.mm,'Mon YYYY') || CASE WHEN m.mm=${M0} THEN ' (so far)' ELSE '' END AS "Month", COUNT(*) AS "Properties that asked",
  COUNT(r.property_id) AS "Properties that heard back", ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY 100.0*r.answered/act.active) FILTER (WHERE r.property_id IS NOT NULL))::numeric,1) AS "Middle property: % of its active tenants answering"
 FROM m JOIN act ON act.property_id=m.property_id LEFT JOIN r ON r.mm=m.mm AND r.property_id=m.property_id GROUP BY m.mm ORDER BY m.mm`,
nps:`WITH ${BASE}, n AS (SELECT date_trunc('month', ans.created_at AT TIME ZONE 'Asia/Kolkata') mm, ans.answer_value v, ans.property_id, ans.tenant_id FROM property_review_campaign_result_answers ans JOIN property_review_campaign_results r ON r.id=ans.property_review_campaign_results_id JOIN property_templates_questions_metadata q ON q.id=r.property_templates_questions_metadata_id JOIN base b ON b.property_id=ans.property_id WHERE q.type=2 AND ans.answer_value ~ '^[0-9]+$' AND ans.created_at>='2026-01-01')
 SELECT to_char(mm,'Mon YYYY') || CASE WHEN mm=${M0} THEN ' so far' ELSE '' END || ' (' || COUNT(*) || ' answers)' AS "Month", COUNT(*) AS "NPS answers", COUNT(DISTINCT property_id) AS "Properties", COUNT(*) FILTER (WHERE v::int>=9) AS "Promoters (9-10)", COUNT(*) FILTER (WHERE v::int<=6) AS "Detractors (0-6)",
  ROUND(100.0*(COUNT(*) FILTER (WHERE v::int>=9) - COUNT(*) FILTER (WHERE v::int<=6))/COUNT(*),0) AS "NPS score" FROM n GROUP BY mm ORDER BY mm`,
paid:`WITH ${FACTS}, x2 AS (SELECT x.pg_id, BOOL_OR(x.saleshub_live_owner) live, BOOL_OR(x.saleshub_paid_owner) paid FROM {{#1480-active-rentok-properties-base}} x GROUP BY 1),
 o AS (SELECT f.pg_id, MIN(lvl) best, BOOL_OR(sends30>0) asked FROM f GROUP BY 1)
 SELECT CASE WHEN o.best<'4' THEN '1 Heard from tenants in the last 30 days' WHEN o.asked THEN '2 Asked, but no answers in 30 days' ELSE '3 Did not ask in 30 days' END AS "Owner accounts that",
  COUNT(*) AS "Owner accounts", COUNT(*) FILTER (WHERE x2.live) AS "In Sales Hub", COUNT(*) FILTER (WHERE x2.paid) AS "Paid plan running today",
  ROUND(100.0*COUNT(*) FILTER (WHERE x2.paid)/NULLIF(COUNT(*) FILTER (WHERE x2.live),0),1) AS "% paid, of those in Sales Hub"
 FROM o JOIN x2 ON x2.pg_id=o.pg_id GROUP BY 1 ORDER BY 1`,
other:`WITH ${BASE}, t AS (SELECT COUNT(*) np, COUNT(DISTINCT pg_id) no FROM base),
 cr AS MATERIALIZED (SELECT property_id, rating::numeric v FROM complaints WHERE feedback_updated_on>=now()-interval '30 days' AND rating BETWEEN 1 AND 5),
 er AS MATERIALIZED (SELECT property_id, rating::numeric v FROM tenant_eviction_details WHERE updated_at>=now()-interval '30 days' AND rating ~ '^[1-5]$'),
 fr AS MATERIALIZED (SELECT property_id, rating::numeric v FROM tenant_food_attendance WHERE updated_at>=now()-interval '30 days' AND rating ~ '^[1-5]$'),
 r AS (SELECT 'Complaint rating, after a fix ("Rate Your Experience")' k, b.property_id, b.pg_id, cr.v FROM cr JOIN base b ON b.property_id=cr.property_id
  UNION ALL SELECT 'Move-out rating ("Give Rating")', b.property_id, b.pg_id, er.v FROM er JOIN base b ON b.property_id=er.property_id
  UNION ALL SELECT 'Food rating ("Share your feedback")', b.property_id, b.pg_id, fr.v FROM fr JOIN base b ON b.property_id=fr.property_id),
 k AS (SELECT * FROM (VALUES ('Complaint rating, after a fix ("Rate Your Experience")'),('Move-out rating ("Give Rating")'),('Food rating ("Share your feedback")')) v(k))
 SELECT k.k AS "Rating", COUNT(r.v) AS "Ratings, last 30 days", COUNT(DISTINCT r.property_id) AS "Properties", ROUND(100.0*COUNT(DISTINCT r.property_id)/MAX(t.np),2) AS "% of all active properties",
  COUNT(DISTINCT r.pg_id) AS "Owner accounts", ROUND(AVG(r.v),2) AS "Average (1 to 5)"
 FROM k CROSS JOIN t LEFT JOIN r ON r.k=k.k GROUP BY k.k ORDER BY 1`,
public_reviews:`SELECT COUNT(*) AS "Public tenant reviews, all time" FROM tenant_review`,
};
module.exports._FACTS=FACTS;module.exports._NOTICE=NOTICE;module.exports._BASE=BASE;
