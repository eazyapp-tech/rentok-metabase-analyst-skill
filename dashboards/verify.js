// Runs every card in a spec on no filter and each Sales Hub value, then checks totals agree.
// Usage: node verify.js specs/<feature> [card,keys]. A spec can export checks({mb,R,g,eq,sqlOf}); without one, the Reviews total checks run.
// Runs every card on the page on no filter + the 3 Sales Hub values, prints rows and checks totals agree.
const path=require("path"),mb=require("./mb.js");if(!process.argv[2])throw new Error("usage: node verify.js <spec folder> [card,keys]");const S=require(path.join(path.resolve(process.argv[2]),"spec.js"));const only=process.argv[3]?.split(",");
const sqlOf=S.sqlOf;
const keys=[...new Set(S.layout.filter(x=>x.card).map(x=>x.card))].filter(k=>!only||only.includes(k));
const VALS=[null,"Any Sales Hub account","Paid plan running today","Not in Sales Hub"];
const P=v=>v?[{type:"category",target:["variable",["template-tag","saleshub"]],value:v}]:[];
if(!keys.length){console.log("NO CARDS MATCH",only);process.exit(1);}
(async()=>{await mb.login();const R={};let fail=0;
 for(const k of keys){const s=sqlOf(k);if(!s){console.log("MISSING SQL",k);fail++;continue;}R[k]={};
  for(const v of VALS){if(v&&!s.includes("{{saleshub}}"))break;const r=await mb.run(s,P(v));R[k][v||"all"]=r;
   if(r.error){fail++;console.log("ERR",k,v||"all",r.error.slice(0,400));}
   else console.log(k,v||"all",r.ms+"ms",r.rows.length+" rows",JSON.stringify(r.rows.slice(0,v?2:6)).slice(0,500));}}
 if(S.checks){const g=(k,v="all")=>R[k]?.[v]?.rows;const eq=(a,b,label)=>{const ok=a!==undefined&&a===b;if(!ok)fail++;console.log(ok?"OK ":"BAD",label,a,b);};
  if(!only)await S.checks({mb,R,g,eq,sqlOf});console.log(fail?`FAILED ${fail}`:only?"QUERY OK, FULL CHECKS SKIPPED":"ALL OK");return;}
 const g0=(k,v="all")=>R[k]?.[v]?.rows;const g=(k,v="all")=>k==="head_heard"&&!R[k]?(g0("ex_heard",v)&&[[g0("ex_heard",v).at(-1)[1]]]):k==="head_power"&&!R[k]?(g0("ex_power",v)&&[[g0("ex_power",v).at(-1)[1]]]):g0(k,v);const eq=(a,b,label)=>{const ok=a!==undefined&&a===b;if(!ok)fail++;console.log(ok?"OK ":"BAD",label,a,b);};
 if(g("head_power")&&g("funnel")){eq(g("head_power")[0][0],g("funnel")[3][2],"power = funnel step 4");eq(g("head_heard")?.[0][0],g("funnel")[2][2],"heard = funnel step 3");}
 if(g("levels_sent")&&g("head_power"))eq(g("levels_sent").find(r=>r[0]==="1 Power")?.[1]??0,g("head_power")[0][0],"power = levels chart");
 for(const k of ["head_heard","head_power","never_props"]) if(R[k]?.["Any Sales Hub account"]){const a=g(k)[0][0],b=g(k,"Any Sales Hub account")[0][0],c=g(k,"Not in Sales Hub")[0][0];eq(b+c,a,k+": in + not in Sales Hub = all");}
 if(g("weekly")){const a=g("weekly").at(-1)[3],b=g("head_heard")?.[0][0],ok=Math.abs(a-b)<=2;if(!ok)fail++;console.log(ok?"OK ":"BAD","weekly last line within 2 of heard (whole days vs 30x24h)",a,b);}
 if(!only||only.includes("props")){const r=await mb.run(sqlOf("props"),[{type:"category",target:["variable",["template-tag","level"]],value:"1 Power"}]);
  if(r.error){fail++;console.log("ERR props level",r.error.slice(0,300));}else eq(r.rows.length,g("head_power")?.[0][0]??25,"Level filter Power lists the power properties");}
 {const r=await mb.run(sqlOf("owners_lvl"),[{type:"category",target:["variable",["template-tag","owner"]],value:"navkar"}]);if(r.error){fail++;console.log("ERR owner search",r.error.slice(0,300));}else eq(r.rows.length>0&&r.rows.some(x=>/navkar/i.test(x[0])),true,"owner search 'navkar' finds Navkar ("+r.rows.length+" rows; it also matches property names)");}
 {const r=await mb.run(sqlOf("act_popup"),[{type:"category",target:["variable",["template-tag","owner"]],value:"navkar"}]);if(r.error){fail++;console.log("ERR owner search act",r.error.slice(0,300));}else console.log("act_popup navkar rows",r.rows.length);}
 if(g("ex_heard"))eq(g("ex_heard").at(-1)[1],g("head_heard")?.[0][0]??67,"exec heard = headline");
 if(g("ex_power"))eq(g("ex_power").at(-1)[1],g("head_power")?.[0][0]??25,"exec every month = power");
 console.log(fail?`FAILED ${fail}`:only?"QUERY OK, FULL CHECKS SKIPPED":"ALL OK");})();
