const STATUSES=["Shortlisted","Applied","Assessment","Interviewing","Offer","Rejected","Ghosted","Withdrawn"];
const LS="tracker.local.v1";
let base={applications:[]};
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function decrypt(pw){const e=await (await fetch("d.json",{cache:"no-store"})).json();
  const km=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:b64(e.salt),iterations:e.iter,hash:"SHA-256"},km,{name:"AES-GCM",length:256},false,["decrypt"]);
  let buf=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64(e.iv)},key,b64(e.ct));
  if(e.z==="gzip")buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  return JSON.parse(new TextDecoder().decode(buf))}
async function unlock(pw,remember){try{base=await decrypt(pw)}catch{return false}
  if(remember)sessionStorage.setItem("tracker.pw",pw);
  document.getElementById("updated").textContent="data updated "+(base.updated||"–");
  document.getElementById("lock").hidden=true;document.getElementById("app").hidden=false;render();renderInsights();return true}
document.getElementById("lockForm").addEventListener("submit",async e=>{e.preventDefault();const ok=await unlock(document.getElementById("pw").value,document.getElementById("remember").checked);document.getElementById("lockErr").hidden=ok;if(ok)document.getElementById("pw").value=""});
document.getElementById("lockBtn").onclick=()=>{sessionStorage.removeItem("tracker.pw");location.reload()};
if(sessionStorage.getItem("tracker.pw"))unlock(sessionStorage.getItem("tracker.pw"),true);
// Local edits are layered over the repo data by id.
let local=JSON.parse(localStorage.getItem(LS)||"{}");
const all=()=>{const m=new Map(base.applications.map(a=>[String(a.id),a]));
  for(const[k,v]of Object.entries(local)){v===null?m.delete(k):m.set(k,{...(m.get(k)||{}),...v})}
  return[...m.values()]};
const save=()=>localStorage.setItem(LS,JSON.stringify(local));
let sortK="id",sortDir=1,statFilter="";
const $=s=>document.querySelector(s),today=new Date().toISOString().slice(0,10);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
for(const s of STATUSES){$("#fStatus").add(new Option(s,s));$("#frm [name=status]").add(new Option(s,s))}
const isSub=r=>r.status&&r.status!=="Shortlisted"&&!(r.status==="Withdrawn"&&!r.applied_on);
function render(){
  const rows=all(),q=$("#q").value.toLowerCase(),fs=$("#fStatus").value||statFilter,fsrc=$("#fSource").value;
  const srcs=[...new Set(rows.map(r=>r.source).filter(Boolean))].sort();
  const cur=$("#fSource").value;$("#fSource").innerHTML='<option value="">All sources</option>'+srcs.map(s=>`<option ${s==cur?"selected":""}>${esc(s)}</option>`).join("");
  const counts=Object.fromEntries(STATUSES.map(s=>[s,0]));rows.forEach(r=>counts[r.status]=(counts[r.status]||0)+1);
  const submitted=rows.filter(isSub).length;
  $("#stats").innerHTML=`<div class="stat ${statFilter?"":"on"}" data-s=""><b>${rows.length}</b><span>Total tracked</span></div>
  <div class="stat"><b>${submitted}</b><span>Submitted</span></div>`+
  STATUSES.map(s=>`<div class="stat ${statFilter==s?"on":""}" data-s="${s}"><b>${counts[s]}</b><span>${s}</span></div>`).join("");
  let list=rows.filter(r=>(!fs||r.status==fs)&&(!fsrc||r.source==fsrc)&&(!q||[r.company,r.role,r.location,r.notes,r.compensation].join(" ").toLowerCase().includes(q)));
  list.sort((a,b)=>{const x=a[sortK]??"",y=b[sortK]??"";return(typeof x=="number"&&typeof y=="number"?x-y:String(x).localeCompare(String(y)))*sortDir});
  const L={id:"#",company:"Company",role:"Role",location:"Location",source:"Source",status:"Status",applied_on:"Applied",follow_up:"Follow up",compensation:"Stipend"};
  const td=(k,v,cls="")=>`<td class="c-${k} ${cls}" data-l="${L[k]||""}">${v}</td>`;
  $("#tbl tbody").innerHTML=list.map(r=>`<tr>${td("id",esc(r.id))}${td("company",`<b>${esc(r.company)}</b>`)}${td("role",esc(r.role))}${td("location",esc(r.location))}
  ${td("source",esc(r.source))}${td("status",`<span class="pill s-${esc(r.status)}">${esc(r.status)}</span>`)}${td("applied_on",esc(r.applied_on))}
  ${td("follow_up",esc(r.follow_up),r.follow_up&&r.follow_up<=today&&["Applied","Assessment","Interviewing"].includes(r.status)?"due":"")}
  ${td("compensation",esc(r.compensation||"Not listed"),r.compensation&&!/not listed|unpaid/i.test(r.compensation)?"pay":"nopay")}
  ${td("link",r.url?`<a href="${esc(r.url)}" target="_blank" rel="noopener">Open posting</a>`:"")}<td class="c-act"><button class="ghost" data-edit="${esc(r.id)}">Edit</button></td></tr>`).join("");
  $("#empty").hidden=list.length>0;
}
let editing=null;
function openDlg(id){editing=id;const r=id!=null?all().find(a=>String(a.id)==String(id)):{status:"Shortlisted"};
  $("#dlgTitle").textContent=id!=null?"Edit application":"Add application";$("#delBtn").hidden=id==null;
  for(const el of $("#frm").elements)if(el.name)el.value=r[el.name]??"";$("#dlg").showModal()}
$("#frm").addEventListener("submit",e=>{if(e.submitter?.value!=="save")return;
  const d=Object.fromEntries(new FormData($("#frm")));
  if(d.status==="Applied"&&!d.applied_on)d.applied_on=today;
  if(d.applied_on&&!d.follow_up){const f=new Date(d.applied_on);f.setDate(f.getDate()+7);d.follow_up=f.toISOString().slice(0,10)}
  const id=editing??Math.max(0,...all().map(a=>+a.id||0))+1;local[id]={...(local[id]||{}),...d,id};save();render();renderInsights()});
$("#delBtn").onclick=()=>{if(editing!=null){local[editing]=null;save();$("#dlg").close();render();renderInsights()}};
$("#addBtn").onclick=()=>openDlg(null);
document.addEventListener("click",e=>{const ed=e.target.closest("[data-edit]");if(ed)openDlg(ed.dataset.edit);
  const st=e.target.closest(".stat[data-s]");if(st){statFilter=st.dataset.s;$("#fStatus").value="";render()}
  const th=e.target.closest("th[data-k]");if(th){sortDir=sortK==th.dataset.k?-sortDir:1;sortK=th.dataset.k;render()}});
["#q","#fStatus","#fSource"].forEach(s=>$(s).addEventListener("input",()=>{if(s=="#fStatus")statFilter="";render()}));
function dl(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()}
const COLS=["id","company","role","location","source","status","applied_on","follow_up","compensation","url","contact","notes"];
$("#csvBtn").onclick=()=>dl("applications.csv",[COLS.join(","),...all().map(r=>COLS.map(c=>`"${String(r[c]??"").replace(/"/g,'""')}"`).join(","))].join("\n"),"text/csv");
$("#jsonBtn").onclick=()=>dl("applications.json",JSON.stringify({updated:today,applications:all()},null,2),"application/json");

// ---------- Tabs ----------
document.querySelectorAll(".tab").forEach(t=>t.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("on",x===t));
  $("#pane-list").hidden=t.dataset.tab!=="list";$("#pane-insights").hidden=t.dataset.tab!=="insights";if(t.dataset.tab==="insights")renderInsights()});
// ---------- Tooltip ----------
const tip=$("#tip");
function showTip(e,text){tip.textContent=text;tip.hidden=false;const x=Math.min(e.clientX+12,innerWidth-tip.offsetWidth-8),y=Math.max(8,e.clientY-tip.offsetHeight-10);tip.style.left=x+"px";tip.style.top=y+"px"}
document.addEventListener("pointerover",e=>{const m=e.target.closest("[data-tip]");if(m)showTip(e,m.dataset.tip)});
document.addEventListener("pointermove",e=>{const m=e.target.closest("[data-tip]");if(m)showTip(e,m.dataset.tip);else tip.hidden=true});
document.addEventListener("pointerdown",e=>{const m=e.target.closest("[data-tip]");if(m)showTip(e,m.dataset.tip);else tip.hidden=true});
// ---------- Charts (plain SVG, no inline styles so the CSP stays strict) ----------
const NS="http://www.w3.org/2000/svg";
function el(t,a={},p){const n=document.createElementNS(NS,t);for(const k in a)n.setAttribute(k,a[k]);if(p)p.appendChild(n);return n}
function barPath(x,y,w,h,r){r=Math.min(r,w/2,h/2);if(w<=0)return"";return`M${x},${y}h${w-r}a${r},${r} 0 0 1 ${r},${r}v${h-2*r}a${r},${r} 0 0 1 -${r},${r}h-${w-r}z`}
function hbars(host,items,{unit=""}={}){host.innerHTML="";const max=Math.max(1,...items.map(i=>i.v));
  if(!items.length){host.innerHTML='<p class="sub">Nothing yet.</p>';return}
  for(const i of items){const row=document.createElement("div");row.className="hbar";row.dataset.tip=`${i.k}: ${i.v}${unit}${i.extra?" · "+i.extra:""}`;
    const lab=document.createElement("span");lab.className="lab";lab.textContent=i.k;
    const tr=document.createElement("div");tr.className="track";tr.setAttribute("role","img");tr.setAttribute("aria-label",`${i.k} ${i.v}`);
    const f=document.createElement("div");f.className="fill";f.style.width=i.v>0?Math.max(2,100*i.v/max)+"%":"0";tr.appendChild(f);
    const val=document.createElement("span");val.className="val";val.textContent=i.v+unit;
    row.append(lab,tr,val);host.appendChild(row)}}
function cols(host,items){host.innerHTML="";if(!items.length){host.innerHTML='<p class="sub">No applications submitted yet.</p>';return}
  const max=Math.max(1,...items.map(i=>i.v));const wrap=document.createElement("div");wrap.className="cols";
  for(const i of items){const c=document.createElement("div");c.className="col";c.dataset.tip=`Week of ${i.k}: ${i.v} applied`;
    const v=document.createElement("span");v.className="cv";v.textContent=i.v||"";
    const b=document.createElement("div");b.className="cb";b.style.height=i.v?Math.max(4,100*i.v/max)+"%":"0";
    const plot=document.createElement("div");plot.className="cp";plot.append(v,b);
    const l=document.createElement("span");l.className="cl";l.textContent=new Date(i.k).toLocaleDateString("en-IN",{day:"numeric",month:"short"});
    c.append(plot,l);wrap.appendChild(c)}
  host.appendChild(wrap)}
// ---------- Predictions ----------
// Typical reply rates for Indian internship applications, by channel. These are starting assumptions;
// once 5+ submitted applications have an outcome, the observed rate takes over.
const PRIOR={"Referral":.30,"Company site":.10,"Internshala":.08,"Wellfound":.07,"LinkedIn":.04,"Naukri":.03};
const days=(a,b)=>Math.round((new Date(b)-new Date(a))/864e5);
const RESP=["Assessment","Interviewing","Offer","Rejected"];
function chance(r,scale){if(r.status==="Offer"||r.status==="Interviewing"||r.status==="Assessment")return 1;
  if(["Rejected","Withdrawn","Ghosted"].includes(r.status))return 0;
  let p=(PRIOR[r.source]??.06)*scale;if(r.status==="Applied"&&r.applied_on){const d=days(r.applied_on,today);if(d>21)p*=Math.max(.15,1-(d-21)/30)}
  return Math.min(.95,p)}
function renderInsights(){const rows=all();if(!rows.length)return;
  const sub=rows.filter(isSub);
  const resolved=sub.filter(r=>RESP.includes(r.status)||r.status==="Ghosted"||(r.applied_on&&days(r.applied_on,today)>30));
  const responded=sub.filter(r=>RESP.includes(r.status));
  const priorAvg=sub.length?sub.reduce((s,r)=>s+(PRIOR[r.source]??.06),0)/sub.length:.08;
  const observed=resolved.length>=5?responded.length/resolved.length:null;
  const scale=observed!=null?Math.max(.2,Math.min(3,observed/priorAvg)):1;
  const pending=sub.filter(r=>r.status==="Applied");
  const expReplies=pending.reduce((s,r)=>s+chance(r,scale),0);
  const interviewsSoFar=sub.filter(r=>["Interviewing","Offer"].includes(r.status)).length;
  const avgP=pending.length?expReplies/pending.length:priorAvg*scale;
  const toInterview=.5,toOffer=.25,perOffer=1/Math.max(.001,avgP*toInterview*toOffer);
  const dates=sub.map(r=>r.applied_on).filter(Boolean).sort();
  const span=dates.length?Math.max(1,days(dates[0],today)+1):0,pace=dates.length?dates.length/Math.max(span,7)*7:0;
  const left=Math.max(0,100-sub.length),eta=pace>0?new Date(Date.now()+left/pace*7*864e5).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"–";
  const due=sub.filter(r=>r.follow_up&&r.follow_up<=today&&["Applied","Assessment","Interviewing"].includes(r.status)).length;
  const k=(b,s,sm="")=>`<div class="kpi"><b>${b}</b><span>${s}</span>${sm?`<small>${sm}</small>`:""}</div>`;
  $("#kpis").innerHTML=k(sub.length,"Submitted",`of ${rows.length} tracked`)+k(sub.length?Math.round(100*responded.length/sub.length)+"%":"–","Reply rate",`${responded.length} replies so far`)
    +k(interviewsSoFar,"Interviews")+k(due,"Follow-ups due",due?"check the Applications tab":"none today")+k(`${sub.length}/100`,"Goal progress");
  const funnel=[["Tracked",rows.length],["Submitted",sub.length],["Got a reply",responded.length],["Interview",interviewsSoFar],["Offer",sub.filter(r=>r.status==="Offer").length]];
  hbars($("#ch-funnel"),funnel.map(([k,v],i)=>({k,v,extra:i>0&&funnel[i-1][1]?Math.round(100*v/funnel[i-1][1])+"% of previous step":""})));
  const wk=d=>{const x=new Date(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return x.toISOString().slice(0,10)};
  const wm={};dates.forEach(d=>wm[wk(d)]=(wm[wk(d)]||0)+1);
  const weeks=[];if(dates.length){for(let d=new Date(wk(dates[0]));d<=new Date(today);d.setDate(d.getDate()+7)){const s=d.toISOString().slice(0,10);weeks.push({k:s,v:wm[s]||0})}}
  while(weeks.length&&weeks.length<6){const d=new Date(weeks[0].k);d.setDate(d.getDate()-7);weeks.unshift({k:d.toISOString().slice(0,10),v:0})}
  cols($("#ch-weeks"),weeks.slice(-12));
  const count=f=>{const m={};rows.forEach(r=>{const v=f(r)||"Unknown";m[v]=(m[v]||0)+1});const a=Object.entries(m).sort((x,y)=>y[1]-x[1]);
    const top=a.slice(0,6).map(([k,v])=>({k,v}));const rest=a.slice(6).reduce((s,x)=>s+x[1],0);if(rest)top.push({k:"Other",v:rest});return top};
  hbars($("#ch-source"),count(r=>r.source));
  hbars($("#ch-city"),count(r=>{const l=(r.location||"").toLowerCase();if(/remote/.test(l))return"Remote";if(/bengal|bangal/.test(l))return"Bengaluru";if(/gurgaon|gurugram/.test(l))return"Gurugram";
    if(/delhi|noida|ncr/.test(l))return"Delhi NCR";if(/mumbai/.test(l))return"Mumbai";if(/pune/.test(l))return"Pune";if(/hyderabad/.test(l))return"Hyderabad";if(/chennai/.test(l))return"Chennai";return(r.location||"").split(",")[0]||"Unknown"}));
  const money=t=>{if(!t||/not listed|unpaid/i.test(t))return null;const m=String(t).replace(/,/g,"").match(/(\d+(?:\.\d+)?)\s*(k|l|lpa|lakh)?/i);if(!m)return null;let v=+m[1];const u=(m[2]||"").toLowerCase();
    if(u==="k")v*=1e3;if(u==="l"||u==="lakh"||u==="lpa")v*=1e5;if(/yr|year|annum|lpa/i.test(t))v/=12;return Math.round(v)};
  const paid=rows.map(r=>({r,v:money(r.compensation)})).filter(x=>x.v).sort((a,b)=>b.v-a.v);
  $("#stipNote").textContent=paid.length?`${paid.length} of ${rows.length} roles list a stipend. Median ₹${paid[Math.floor(paid.length/2)].v.toLocaleString("en-IN")}/month.`:"No stipends listed yet.";
  hbars($("#ch-stip"),paid.slice(0,10).map(({r,v})=>({k:r.company,v:Math.round(v/1000),extra:r.role})),{unit:"k"});
  $("#predNote").textContent=observed!=null?`Based on Vanya's own results so far (${responded.length} replies from ${resolved.length} settled applications).`
    :"Estimates from typical internship reply rates in India, by channel. They switch to Vanya's real results once 5 applications have an outcome.";
  const p=(b,s)=>`<div><b>${b}</b><span>${s}</span></div>`;
  $("#pred").innerHTML=`<div class="pred">${p(expReplies.toFixed(1),`replies expected from the ${pending.length} pending`)}${p(Math.round(100*avgP)+"%","average chance of a reply")}
    ${p("~"+Math.ceil(perOffer),"applications per offer at this rate")}${p(pace?pace.toFixed(1)+"/wk":"–","current pace")}${p(left?eta:"Done","when 100 applications is reached at this pace")}
    ${p(Math.max(0,Math.ceil(perOffer)-sub.length),"more applications for about 1 expected offer")}</div>`;
  const lk=pending.map(r=>({r,c:chance(r,scale)})).sort((a,b)=>b.c-a.c).slice(0,8);
  $("#likely").innerHTML=lk.length?`<div class="likely">${lk.map(({r,c})=>`<div class="row" data-tip="${esc(r.source)} · applied ${esc(r.applied_on||"–")}"><div class="who"><b>${esc(r.company)}</b><span>${esc(r.role)}</span></div><span class="chance">${Math.round(c*100)}%</span></div>`).join("")}</div>`
    :'<p class="sub">Nothing pending yet.</p>'}
