// Builds or updates every card in a spec, then lays the dashboard out as one page, in one run.
// Usage: node build.js specs/<feature>   (needs METABASE_USER_EMAIL and METABASE_PASSWORD in the environment)
// One run: create or update every card in spec.js, then lay the whole dashboard out as one page (no tabs).
const path=require("path"),fs=require("fs"),mb=require("./mb.js");const SPEC_DIR=path.resolve(process.argv[2]||"");if(!process.argv[2])throw new Error("usage: node build.js <spec folder>");const S=require(path.join(SPEC_DIR,"spec.js"));
const B=JSON.parse(fs.readFileSync(path.join(SPEC_DIR,"built.json")));const ids=B.ids;
const save=()=>fs.writeFileSync(path.join(SPEC_DIR,"built.json"),JSON.stringify({did:S.dashboardId,ids},null,1));
const DESC_SUFFIX=S.noteSuffix??" Counts only active RentOk properties (card 1480).";
(async()=>{await mb.login();const H=mb.H;const did=S.dashboardId;
 const cur=(await mb.req(`/api/dashboard/${did}`,"GET",null,H)).json;
 fs.writeFileSync(path.join(SPEC_DIR,`backup_${did}_${Date.now()}.json`),JSON.stringify(cur));
 const keys=[...new Set(S.layout.filter(x=>x.card).map(x=>x.card))];
 for(const k of keys){const n=S.NEW[k];const note=(S.NOTE[k]||"")+DESC_SUFFIX;let r;
  if(n){const body={name:n.name,display:n.display,visualization_settings:n.vs,description:note,dataset_query:{database:2,type:"native",native:{query:n.sql,"template-tags":mb.tags(n.sql)}}};
   r=ids[k]?await mb.req(`/api/card/${ids[k]}`,"PUT",body,H):await mb.req("/api/card","POST",{...body,collection_id:S.collectionId??4},H);if(r.status===200){ids[k]=r.json.id;save();}}
  else{if(!ids[k])throw new Error("no card for "+k);const q=S.sqlOf(k);r=await mb.req(`/api/card/${ids[k]}`,"PUT",{description:note,dataset_query:{database:2,type:"native",native:{query:q,"template-tags":mb.tags(q)}}},H);}
  if(r.status!==200)throw new Error(k+" "+r.status+" "+JSON.stringify(r.json||r.text).slice(0,300));console.log(k,ids[k]);}
 const tab=cur.tabs?.[0];const tabId=tab?.id??null;let id=-1,x=0,y=0,rowH=0;const dc=[];
 for(const it of S.layout){if(x+it.w>24){y+=rowH;x=0;rowH=0;}
  const sz={row:y,col:x,size_x:it.w,size_y:it.h};
  if(it.text)dc.push({id:id--,card_id:null,dashboard_tab_id:tabId,...sz,parameter_mappings:[],visualization_settings:{virtual_card:{name:null,display:"text",visualization_settings:{},dataset_query:{},archived:false},text:it.text}});
  else{const cid=ids[it.card];const sql=S.sqlOf(it.card);
   dc.push({id:id--,card_id:cid,dashboard_tab_id:tabId,...sz,parameter_mappings:Object.entries(S.PARAMS).filter(([tag])=>sql.includes("{{"+tag+"}}")).map(([tag,pid])=>({parameter_id:pid,card_id:cid,target:["variable",["template-tag",tag]]})),visualization_settings:{"card.title":S.TITLE[it.card]??(S.NEW[it.card]?.name||"").replace("Reviews · ","")}});}
  x+=it.w;
  rowH=Math.max(rowH,it.h);}
 const u=await mb.req(`/api/dashboard/${did}`,"PUT",{tabs:tab?[{id:tab.id,name:S.tabName||tab.name}]:[],dashcards:dc,parameters:[...cur.parameters.filter(p=>!S.EXTRA_PARAMS.some(e=>e.id===p.id)),...S.EXTRA_PARAMS]},H);
 console.log("dashboard",u.status,dc.length,"cards",u.status!==200?String(u.text||JSON.stringify(u.json)).slice(0,600):"");
 save();
 if(u.status!==200)throw new Error("dashboard update failed: cards were changed but the layout and filters were not; fix and run again");})().catch(e=>{console.error(e.message);process.exit(1)});
