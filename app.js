const STATUSES=["Shortlisted","Applied","Assessment","Interviewing","Offer","Rejected","Ghosted","Withdrawn"];
const LS="tracker.local.v1";
let base={applications:[]};
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function decrypt(pw){const e=await (await fetch("d.json",{cache:"no-store"})).json();
  const km=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:b64(e.salt),iterations:e.iter,hash:"SHA-256"},km,{name:"AES-GCM",length:256},false,["decrypt"]);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:b64(e.iv)},key,b64(e.ct))))}
async function unlock(pw,remember){try{base=await decrypt(pw)}catch{return false}
  if(remember)sessionStorage.setItem("tracker.pw",pw);
  document.getElementById("updated").textContent="data updated "+(base.updated||"–");
  document.getElementById("lock").hidden=true;document.getElementById("app").hidden=false;render();return true}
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
function render(){
  const rows=all(),q=$("#q").value.toLowerCase(),fs=$("#fStatus").value||statFilter,fsrc=$("#fSource").value;
  const srcs=[...new Set(rows.map(r=>r.source).filter(Boolean))].sort();
  const cur=$("#fSource").value;$("#fSource").innerHTML='<option value="">All sources</option>'+srcs.map(s=>`<option ${s==cur?"selected":""}>${esc(s)}</option>`).join("");
  const counts=Object.fromEntries(STATUSES.map(s=>[s,0]));rows.forEach(r=>counts[r.status]=(counts[r.status]||0)+1);
  const submitted=rows.filter(r=>r.status&&r.status!=="Shortlisted").length;
  $("#stats").innerHTML=`<div class="stat ${statFilter?"":"on"}" data-s=""><b>${rows.length}</b><span>Total tracked</span></div>
  <div class="stat"><b>${submitted}</b><span>Submitted</span></div>`+
  STATUSES.map(s=>`<div class="stat ${statFilter==s?"on":""}" data-s="${s}"><b>${counts[s]}</b><span>${s}</span></div>`).join("");
  let list=rows.filter(r=>(!fs||r.status==fs)&&(!fsrc||r.source==fsrc)&&(!q||[r.company,r.role,r.location,r.notes].join(" ").toLowerCase().includes(q)));
  list.sort((a,b)=>{const x=a[sortK]??"",y=b[sortK]??"";return(typeof x=="number"&&typeof y=="number"?x-y:String(x).localeCompare(String(y)))*sortDir});
  $("#tbl tbody").innerHTML=list.map(r=>`<tr><td>${esc(r.id)}</td><td><b>${esc(r.company)}</b></td><td>${esc(r.role)}</td><td>${esc(r.location)}</td>
  <td>${esc(r.source)}</td><td><span class="pill s-${esc(r.status)}">${esc(r.status)}</span></td><td>${esc(r.applied_on)}</td>
  <td class="${r.follow_up&&r.follow_up<=today&&["Applied","Assessment","Interviewing"].includes(r.status)?"due":""}">${esc(r.follow_up)}</td>
  <td>${r.url?`<a href="${esc(r.url)}" target="_blank" rel="noopener">open</a>`:""}</td><td><button class="ghost" data-edit="${esc(r.id)}">Edit</button></td></tr>`).join("");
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
  const id=editing??Math.max(0,...all().map(a=>+a.id||0))+1;local[id]={...(local[id]||{}),...d,id};save();render()});
$("#delBtn").onclick=()=>{if(editing!=null){local[editing]=null;save();$("#dlg").close();render()}};
$("#addBtn").onclick=()=>openDlg(null);
document.addEventListener("click",e=>{const ed=e.target.closest("[data-edit]");if(ed)openDlg(ed.dataset.edit);
  const st=e.target.closest(".stat[data-s]");if(st){statFilter=st.dataset.s;$("#fStatus").value="";render()}
  const th=e.target.closest("th[data-k]");if(th){sortDir=sortK==th.dataset.k?-sortDir:1;sortK=th.dataset.k;render()}});
["#q","#fStatus","#fSource"].forEach(s=>$(s).addEventListener("input",()=>{if(s=="#fStatus")statFilter="";render()}));
function dl(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()}
const COLS=["id","company","role","location","source","status","applied_on","follow_up","compensation","url","contact","notes"];
$("#csvBtn").onclick=()=>dl("applications.csv",[COLS.join(","),...all().map(r=>COLS.map(c=>`"${String(r[c]??"").replace(/"/g,'""')}"`).join(","))].join("\n"),"text/csv");
$("#jsonBtn").onclick=()=>dl("applications.json",JSON.stringify({updated:today,applications:all()},null,2),"application/json");
