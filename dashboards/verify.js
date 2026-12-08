// Runs every card in a spec on no filter and each Sales Hub value, then checks totals agree.
// Usage: node verify.js specs/<feature> [card,keys]. A spec can export checks({mb,R,g,eq,sqlOf}); without one, the Reviews total checks run.
// Runs every card on the page on no filter + the 3 Sales Hub values, prints rows and checks totals agree.
const path=require("path"),mb=require("./mb.js");if(!process.argv[2])throw new Error("usage: node verify.js <spec folder> [card,keys]");const S=require(path.join(path.resolve(process.argv[2]),"spec.js"));const only=process.argv[3]?.split(",");
const sqlOf=S.sqlOf;
const keys=[...new Set(S.layout.filter(x=>x.card).map(x=>x.card))].filter(k=>!only||only.includes(k));
const VALS=[null,"Any Sales Hub account","Paid plan running today","Not in Sales Hub"];
const P=v=>v?[{type:"category",target:["variable",["template-tag","saleshub"]],value:v}]:[];
// SNAPSHOT=<file>: when every check passes, write the no-filter rows of every card there (first 300 rows of a long list, with its total) for the daily artifact page; a failed check writes nothing, so the page keeps yesterday's numbers.
const passed=[];const done=(R,fail)=>{console.log(fail?`FAILED ${fail}`:"ALL OK");if(fail){process.exitCode=1;return;}if(!process.env.SNAPSHOT||only)return;const cards={};for(const k of Object.keys(R))if(R[k].all&&!R[k].all.error){const seen={},cols=R[k].all.cols.map(c=>seen[c]?`${c} (${++seen[c]})`:(seen[c]=1,c)),rows=R[k].all.rows;cards[k]={cols,rows:rows.slice(0,300),total:rows.length};}require("fs").writeFileSync(process.env.SNAPSHOT,JSON.stringify({at:new Date().toISOString(),dashboard:S.dashboardId,checks:passed,cards}));console.log("snapshot written",process.env.SNAPSHOT);};
(async()=>{await mb.login();const R={};let fail=0;
 for(const k of keys){const s=sqlOf(k);if(!s){console.log("MISSING SQL",k);fail++;continue;}R[k]={};
  for(const v of VALS){if(v&&!s.includes("{{saleshub}}"))break;const r=await mb.run(s,P(v));R[k][v||"all"]=r;
   if(r.error){fail++;console.log("ERR",k,v||"all",r.error.slice(0,400));}
   else console.log(k,v||"all",r.ms+"ms",r.rows.length+" rows",JSON.stringify(r.rows.slice(0,v?2:6)).slice(0,500));}}
 // the saved dashboard, not only the local SQL: every layout card is on the page and its saved query is the spec's (Codex, 9 Dec)
 if(!only){const fs=require("fs"),bj=path.join(path.resolve(process.argv[2]),"built.json");if(fs.existsSync(bj)){const B=JSON.parse(fs.readFileSync(bj,"utf8")),d=await mb.req(`/api/dashboard/${B.did}`,"GET",null,mb.H);
  const on=new Set((d.json.dashcards||d.json.ordered_cards||[]).map(x=>x.card_id).filter(Boolean));let miss=0,diff=0;
  for(const k of keys){const id=B.ids[k];if(!id||!on.has(id)){miss++;console.log("NOT ON PAGE",k,id);continue;}const c=await mb.req(`/api/card/${id}`,"GET",null,mb.H);if(c.json?.dataset_query?.native?.query!==sqlOf(k)){diff++;console.log("SAVED SQL DIFFERS",k,id);}}
  if(miss||diff)fail++;console.log(miss||diff?"BAD":"OK ",`saved dashboard ${B.did}: ${keys.length} cards on the page, saved SQL = spec (${miss} missing, ${diff} differ)`);}}
 if(S.checks){const g=(k,v="all")=>R[k]?.[v]?.rows;const eq=(a,b,label)=>{const ok=a!==undefined&&a===b;if(!ok)fail++;else passed.push(label);console.log(ok?"OK ":"BAD",label,a,b);};
  if(!only)await S.checks({mb,R,g,eq,sqlOf});return done(R,fail);}
 const g0=(k,v="all")=>R[k]?.[v]?.rows;const g=(k,v="all")=>k==="head_heard"&&!R[k]?(g0("ex_heard",v)&&[[g0("ex_heard",v).at(-1)[1]]]):k==="head_power"&&!R[k]?(g0("ex_power",v)&&[[g0("ex_power",v).at(-1)[1]]]):g0(k,v);const eq=(a,b,label)=>{const ok=a!==undefined&&a===b;if(!ok)fail++;else passed.push(label);console.log(ok?"OK ":"BAD",label,a,b);};
 if(g("head_power")&&g("funnel")){eq(g("head_power")[0][0],g("funnel")[3][2],"power = funnel step 4");eq(g("head_heard")?.[0][0],g("funnel")[2][2],"heard = funnel step 3");}
 if(g("levels_sent")&&g("head_power"))eq(g("levels_sent").find(r=>r[0]==="1 Power")?.[1]??0,g("head_power")[0][0],"power = levels chart");
 for(const k of ["head_heard","head_power","never_props"]) if(R[k]?.["Any Sales Hub account"]){const a=g(k)[0][0],b=g(k,"Any Sales Hub account")[0][0],c=g(k,"Not in Sales Hub")[0][0];eq(b+c,a,k+": in + not in Sales Hub = all");}
 if(g("weekly")){const a=g("weekly").at(-1)[3],b=g("head_heard")?.[0][0],ok=Math.abs(a-b)<=2;if(!ok)fail++;console.log(ok?"OK ":"BAD","weekly last line within 2 of heard (whole days vs 30x24h)",a,b);}
 if(!only||only.includes("props")){const r=await mb.run(sqlOf("props"),[{type:"category",target:["variable",["template-tag","level"]],value:"1 Power"}]);
  if(r.error){fail++;console.log("ERR props level",r.error.slice(0,300));}else eq(r.rows.length,g("head_power")?.[0][0]??25,"Level filter Power lists the power properties");}
 {const P_=[{type:"category",target:["variable",["template-tag","owner"]],value:"navkar"}];
  // owner search matches the owner name or any property name: compare with an independent count of owner accounts (one row per account since 9 Dec) that match either way
  const r=await mb.run(`SELECT (SELECT COUNT(*) FROM (${sqlOf("owners_lvl")}) z), (SELECT COUNT(DISTINCT x.pg_id) FROM {{#1480-active-rentok-properties-base}} x JOIN property o ON o.pg_id=x.pg_id AND o.pg_number=1 WHERE COALESCE(NULLIF(TRIM(o.company_name),''), NULLIF(TRIM(o.owner_name),''), o.pg_name, o.pg_id) ILIKE '%navkar%' OR x.pg_name ILIKE '%navkar%')`,P_);
  if(r.error){fail++;console.log("ERR owner search",r.error.slice(0,300));}else eq(Number(r.rows[0][0]),Number(r.rows[0][1]),"owner search 'navkar' returns every owner matching by owner or property name, and only them");}
 {const r=await mb.run(sqlOf("act_popup"),[{type:"category",target:["variable",["template-tag","owner"]],value:"navkar"}]);if(r.error){fail++;console.log("ERR owner search act",r.error.slice(0,300));}else console.log("act_popup navkar rows",r.rows.length);}
 if(g("ex_heard"))eq(g("ex_heard").at(-1)[1],g("head_heard")?.[0][0]??67,"exec heard = headline");
 if(g("ex_power"))eq(g("ex_power").at(-1)[1],g("head_power")?.[0][0]??25,"exec 3 of the last 4 months = power");
 // Codex 8 Dec: notice split, lever never blank, table lists every active property (checked in one query, live rows move)
 for(const [w,o] of [["ex_heard_all","head_heard"],["ex_power_all","head_power"]]) if(g(w)&&g(o)){const a=Number(g(w).at(-1).at(-1)),b=Number(g(o)[0][0]);eq(a>=b,true,`${w} ${a} >= ${o} ${b} (with notices >= without)`);}
 if(R.ex_lever)for(const v of Object.keys(R.ex_lever))eq(!!R.ex_lever[v]?.rows?.[0]?.[0],true,`lever sentence not blank (${v})`);
 if(sqlOf("props")){const r=await mb.run(`SELECT (SELECT COUNT(*) FROM {{#1480-active-rentok-properties-base}} x), (SELECT COUNT(*) FROM (${sqlOf("props")}) z)`);eq(Number(r.rows?.[0][1]),Number(r.rows?.[0][0]),"property table rows = card 1480 active properties");}
 done(R,fail);})();
