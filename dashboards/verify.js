// Runs every card in a spec on no filter and each Sales Hub value, then checks totals agree.
// Usage: node verify.js specs/<feature> [card,keys]. A spec can export checks({mb,R,g,eq,sqlOf}); without one, the Reviews total checks run.
// Runs every card on the page on no filter + the 3 Sales Hub values, prints rows and checks totals agree.
const path=require("path"),mb=require("./mb.js");if(!process.argv[2])throw new Error("usage: node verify.js <spec folder> [card,keys]");const S=require(path.join(path.resolve(process.argv[2]),"spec.js"));const only=process.argv[3]?.split(",");
const sqlOf=S.sqlOf;
// CHECK_ONLY: cards taken off the page that still run, so the cross-checks that use them keep working (specs/cut.js)
const all=[...new Set([...S.layout.filter(x=>x.card).map(x=>x.card),...(S.CHECK_ONLY||[])])];const bad=(only||[]).filter(k=>!all.includes(k));if(bad.length)throw new Error("unknown card keys: "+bad.join(", "));const keys=all.filter(k=>!only||only.includes(k));
const VALS=[null,"Any Sales Hub account","Paid plan running today","Not in Sales Hub"];
const P=v=>v?[{type:"category",target:["variable",["template-tag","saleshub"]],value:v}]:[];
// SNAPSHOT=<file>: when every check passes, write the no-filter rows of every card there (first 300 rows of a long list, with its total) for the daily artifact page; a failed check writes nothing, so the page keeps yesterday's numbers.
const passed=[],SAVED={};const done=(R,fail)=>{if(!only)fail+=reader(R);console.log(fail?`FAILED ${fail}`:"ALL OK");if(fail){process.exitCode=1;return;}if(!process.env.SNAPSHOT||only)return;const cards={};for(const k of Object.keys(R))if(R[k].all&&!R[k].all.error){const seen={},cols=R[k].all.cols.map(c=>seen[c]?`${c} (${++seen[c]})`:(seen[c]=1,c)),rows=R[k].all.rows;cards[k]={cols,rows:rows.slice(0,300),total:rows.length};}require("fs").writeFileSync(process.env.SNAPSHOT,JSON.stringify({at:new Date().toISOString(),dashboard:S.dashboardId,checks:passed,cards}));console.log("snapshot written",process.env.SNAPSHOT);};

// Reader checks (Sanchay, 9 Dec: the numbers were right but a reader could not read the "Is it growing?" chart). Run on what the
// saved card shows: no two columns or series share a name, every card has a "what this says" note, time runs oldest to newest,
// charted series are never negative, a chart names its unit, categories run largest first, and a +/- flow table adds up row by row.
const UNIT=/propert|tenant|owner|account|\brs\b|%|credit|task|row|bill|check|survey|answer|day|week|month|message|complaint|stamp|agreement|level|cycle|score/i;
const MON={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
const when=(v)=>{if(typeof v!=="string")return null;if(/^\d{4}-\d{2}-\d{2}/.test(v))return Date.parse(v);let m=v.match(/^([A-Za-z]{3})\w* (\d{4})\b/);if(m&&MON[m[1].toLowerCase()]!==undefined)return Date.UTC(+m[2],MON[m[1].toLowerCase()],1);
 m=v.match(/^(\d{1,2}) ([A-Za-z]{3})/);if(m&&MON[m[2].toLowerCase()]!==undefined)return {d:+m[1],m:MON[m[2].toLowerCase()]};return null;};
function reader(R){let bad=0;const say=(ok,label,why)=>{if(ok)passed.push(label);else bad++;console.log(ok?"OK ":"BAD","reader:",label,ok?"":why);};
 for(const k of keys){const r=R[k]?.all;if(!r||r.error)continue;const sv=SAVED[k]||{},vs=sv.visualization_settings||S.NEW?.[k]?.vs||{},disp=sv.display||S.NEW?.[k]?.display||"table";
  const cols=r.cols,dup=cols.filter((c,i)=>cols.indexOf(c)!==i);say(!dup.length,`${k}: no two columns share a name`,dup.join(", "));
  const met=vs["graph.metrics"]||[];if(met.length){const d2=met.filter((c,i)=>met.indexOf(c)!==i),miss=met.filter(c=>!cols.includes(c));say(!d2.length&&!miss.length,`${k}: chart series unique and present`,`duplicate ${d2} missing ${miss}`);}
  say(!!(S.NOTE?.[k]||sv.description),`${k}: has a "what this says" note`,"no note");
  const x=cols[0],xs=r.rows.map(z=>z[0]);
  if(/week|month|day|date|joined|heard from tenants in/i.test(x)&&xs.length>1){const t=xs.map(when);if(t.every(v=>v!==null)){let ok=true,yr=0,prev=null;
    for(const v of t){let n=typeof v==="number"?v:null;if(n===null){if(prev&&v.m<prev.m)yr++;n=Date.UTC(2000+yr,v.m,v.d);prev=v;}if(ok&&t._last!==undefined&&n<t._last)ok=false;t._last=n;}
    say(ok,`${k}: ${x} runs oldest to newest`,JSON.stringify(xs.slice(0,6)));}}
  // a period still running is marked "so far", never shown beside full ones as if it were complete (fresh-eyes pass, 9 Dec)
  if(/week|month/i.test(x)&&xs.length>1){const l=xs.at(-1),nw=new Date(Date.now()+5.5*3600e3),mo=nw.toLocaleString("en",{month:"short",timeZone:"UTC"})+" "+nw.getUTCFullYear(),
    wk=new Date(Date.UTC(nw.getUTCFullYear(),nw.getUTCMonth(),nw.getUTCDate()-((nw.getUTCDay()+6)%7))).toISOString().slice(0,10);
   const cur=typeof l==="string"&&(l.startsWith(mo)||l.startsWith(wk)||(/week/i.test(x)&&/^\d{1,2} [A-Za-z]{3}/.test(l)&&when(l)?.d===+wk.slice(8)&&when(l)?.m===+wk.slice(5,7)-1));
   say(!cur||/so far/i.test(l),`${k}: the period still running is marked "so far"`,l);}
  // no inside words a reader cannot decode: card numbers, table ids, issue numbers, section numbers, people's names as proof
  {const txt=[S.NOTE?.[k],S.TITLE?.[k],...cols,...r.rows.slice(0,50).flat().filter(v=>typeof v==="string")].join(" | "),hit=txt.match(/card \d{3,}|pg_id|backend issue|section \d|Sanchay/i);
   say(!hit,`${k}: no inside references`,hit?.[0]);}
  const chart=!["table","scalar","smartscalar","object"].includes(disp);
  if(chart){const ms=met.length?met:cols.slice(1).filter(c=>r.rows.some(z=>typeof z[cols.indexOf(c)]==="number"));
   {const bar=c=>vs["stackable.stack_type"]||["bar","row"].includes(disp)||(disp==="combo"&&(vs.series_settings?.[c]?.display||"bar")==="bar");const neg=ms.filter(c=>bar(c)&&r.rows.some(z=>Number(z[cols.indexOf(c)])<0));say(!neg.length,`${k}: no negative bars or stacks`,neg.join(", "));}
   say(UNIT.test(vs["graph.y_axis.title_text"]||"")||ms.every(c=>UNIT.test(c)),`${k}: chart names its unit`,`y axis "${vs["graph.y_axis.title_text"]||""}", series ${ms}`);
   if(["row","bar"].includes(disp)&&S.ORDER?.[k]!=="ladder"&&!/week|month|day|date|step|heard from tenants in/i.test(x)&&ms[0]&&r.rows.length>1){const v=r.rows.map(z=>Number(z[cols.indexOf(ms[0])])||0);say(v.every((a,i)=>!i||v[i-1]>=a),`${k}: categories largest first`,JSON.stringify(v));}}
  const st=cols.findIndex(c=>/start of/i.test(c)),en=cols.findIndex(c=>/end of/i.test(c));
  if(st>=0&&en>=0){const pl=cols.map((c,i)=>c.startsWith("+")?i:-1).filter(i=>i>=0),mi=cols.map((c,i)=>c.startsWith("-")?i:-1).filter(i=>i>=0);let off=[];
   r.rows.forEach((z,i)=>{const sum=z[st]+pl.reduce((a,j)=>a+z[j],0)-mi.reduce((a,j)=>a+z[j],0);if(sum!==z[en]||(i&&r.rows[i-1][en]!==z[st]))off.push(z[0]);});
   say(!off.length,`${k}: every row adds up (start + in - out = end) and starts where the last ended`,off.join(", "));}}
 {const hits=S.layout.filter(x=>x.text).map(x=>x.text.match(/card \d{3,}|pg_id|backend issue|section \d|Sanchay/i)?.[0]).filter(Boolean);say(!hits.length,"page text: no inside references",hits.join(", "));}
 return bad;}
(async()=>{await mb.login();const R={};let fail=0;
 for(const k of keys){const s=sqlOf(k);if(!s){console.log("MISSING SQL",k);fail++;continue;}R[k]={};
  for(const v of VALS){if(v&&!s.includes("{{saleshub}}"))break;const r=await mb.run(s,P(v));R[k][v||"all"]=r;
   if(r.error){fail++;console.log("ERR",k,v||"all",r.error.slice(0,400));}
   else console.log(k,v||"all",r.ms+"ms",r.rows.length+" rows",JSON.stringify(r.rows.slice(0,v?2:6)).slice(0,500));}}
 // the saved dashboard, not only the local SQL: every layout card is on the page and its saved query is the spec's (Codex, 9 Dec)
 if(!only){const fs=require("fs"),bj=path.join(path.resolve(process.argv[2]),"built.json");if(fs.existsSync(bj)){const B=JSON.parse(fs.readFileSync(bj,"utf8")),d=await mb.req(`/api/dashboard/${B.did}`,"GET",null,mb.H);
  const on=new Set((d.json.dashcards||d.json.ordered_cards||[]).map(x=>x.card_id).filter(Boolean));let miss=0,diff=0;
  for(const k of keys.filter(k=>!(S.CHECK_ONLY||[]).includes(k))){const id=B.ids[k];if(!id||!on.has(id)){miss++;console.log("NOT ON PAGE",k,id);continue;}const c=await mb.req(`/api/card/${id}`,"GET",null,mb.H);SAVED[k]=c.json;if(c.json?.dataset_query?.native?.query!==sqlOf(k)){diff++;console.log("SAVED SQL DIFFERS",k,id);}}
  if(miss||diff)fail++;console.log(miss||diff?"BAD":"OK ",`saved dashboard ${B.did}: ${keys.length-(S.CHECK_ONLY||[]).length} cards on the page, saved SQL = spec (${miss} missing, ${diff} differ)`);}}
 if(S.checks){const g=(k,v="all")=>R[k]?.[v]?.rows;const eq=(a,b,label)=>{const ok=a!==undefined&&a===b;if(!ok)fail++;else passed.push(label);console.log(ok?"OK ":"BAD",label,a,b);};
  if(!only)await S.checks({mb,R,g,eq,sqlOf});return done(R,fail);}
 const g0=(k,v="all")=>R[k]?.[v]?.rows;const g=(k,v="all")=>k==="head_heard"&&!R[k]?(g0("ex_heard",v)&&[[g0("ex_heard",v).at(-1)[1]]]):k==="head_power"&&!R[k]?(g0("ex_power",v)&&[[g0("ex_power",v).at(-1)[1]]]):g0(k,v);const eq=(a,b,label)=>{const ok=a!==undefined&&a===b;if(!ok)fail++;else passed.push(label);console.log(ok?"OK ":"BAD",label,a,b);};
 if(g("head_power")&&g("funnel")){eq(g("head_power")[0][0],g("funnel")[3][2],"power = funnel step 4");eq(g("head_heard")?.[0][0],g("funnel")[2][2],"heard = funnel step 3");}
 if(g("levels_sent")&&g("head_power"))eq(g("levels_sent").find(r=>r[0]==="1 Heard back in 3 of the last 4 months")?.[1]??0,g("head_power")[0][0],"power = levels chart");
 for(const k of ["head_heard","head_power","never_props"]) if(R[k]?.["Any Sales Hub account"]){const a=g(k)[0][0],b=g(k,"Any Sales Hub account")[0][0],c=g(k,"Not in Sales Hub")[0][0];eq(b+c,a,k+": in + not in Sales Hub = all");}
 if(g("weekly")){const a=g("weekly").at(-1).at(-1),b=g("head_heard")?.[0][0],ok=Math.abs(a-b)<=2;if(!ok)fail++;console.log(ok?"OK ":"BAD","weekly last line within 2 of heard (whole days vs 30x24h)",a,b);}
 if(!only||only.includes("props")){const r=await mb.run(sqlOf("props"),[{type:"category",target:["variable",["template-tag","level"]],value:"1 Heard back in 3 of the last 4 months"}]);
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
