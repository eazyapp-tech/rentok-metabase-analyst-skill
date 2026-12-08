const https=require("https"),crypto=require("crypto");const base=process.env.METABASE_URL||"https://metabase.rentok.com";
function req(p,m="GET",b=null,h={}){return new Promise((res,rej)=>{const d=b?JSON.stringify(b):null;const r=https.request(new URL(p,base),{method:m,headers:{"Content-Type":"application/json",...(d?{"Content-Length":Buffer.byteLength(d)}:{}),...h}},x=>{let o="";x.on("data",c=>o+=c);x.on("end",()=>{try{res({status:x.statusCode,json:JSON.parse(o||"{}")})}catch{res({status:x.statusCode,text:o})}})});r.on("error",rej);if(d)r.write(d);r.end();});}
let H=null;async function login(){const l=await req("/api/session","POST",{username:process.env.METABASE_USER_EMAIL,password:process.env.METABASE_PASSWORD});H={"X-Metabase-Session":l.json.id};return H;}
const BASE_TAG="#1480-active-rentok-properties-base";
function tags(sql){const t={};if(sql.includes("{{"+BASE_TAG+"}}"))t[BASE_TAG]={id:crypto.randomUUID(),name:BASE_TAG,"display-name":BASE_TAG,type:"card","card-id":1480};
 if(sql.includes("{{saleshub}}"))t.saleshub={id:"8c6d3b1e-5a1f-4c1b-9b7e-0a5e5a1d0001",name:"saleshub","display-name":"Sales Hub","type":"text"};if(sql.includes("{{domain}}"))t.domain={id:"8c6d3b1e-5a1f-4c1b-9b7e-0a5e5a1d0002",name:"domain","display-name":"Domain",type:"text"};if(sql.includes("{{owner}}"))t.owner={id:"8c6d3b1e-5a1f-4c1b-9b7e-0a5e5a1d0004",name:"owner","display-name":"Owner or property",type:"text"};if(sql.includes("{{level}}"))t.level={id:"8c6d3b1e-5a1f-4c1b-9b7e-0a5e5a1d0003",name:"level","display-name":"Level",type:"text"};
 // any other {{name}} becomes a text filter with a stable id, so a spec can add its own filters
 for(const m of sql.matchAll(/\{\{([a-z_]+)\}\}/g)){const k=m[1];if(t[k])continue;const h=crypto.createHash("md5").update(k).digest("hex");t[k]={id:`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20,32)}`,name:k,"display-name":k[0].toUpperCase()+k.slice(1),type:"text"};}
 return t;}
async function run(sql,params=[]){const r=await req("/api/dataset","POST",{database:2,type:"native",native:{query:sql,"template-tags":tags(sql)},parameters:params},H);
 if(r.json?.status==="failed"||r.json?.error) return {error:r.json.error||JSON.stringify(r.json).slice(0,500)};return {cols:(r.json.data?.cols||[]).map(c=>c.name),rows:r.json.data?.rows,ms:r.json.running_time};}
module.exports={req,login,run,tags,BASE_TAG,get H(){return H}};
