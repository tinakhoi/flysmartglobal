(()=>{"use strict";
const $=s=>document.querySelector(s),state={user:null,users:[],usersPage:1,usersTotal:0,audit:[],auditPage:1,auditTotal:0,notifications:[],overview:null,report:null,settings:{},activeView:"overview"};
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const say=(message)=>$("#notice").textContent=message;
async function api(path,options={}){const response=await fetch(path,{credentials:"same-origin",headers:{"content-type":"application/json",...(options.headers||{})},...options});const data=await response.json().catch(()=>({ok:false,error:"Invalid server response"}));if(!response.ok||data.ok===false)throw new Error(data.error||"Request failed ("+response.status+")");return data;}
function safeCsvValue(value){const raw=value&&typeof value==="object"?JSON.stringify(value):String(value??"");return /^[\u0000-\u0020]*[=+@-]/.test(raw)?"'"+raw:raw;}
function csv(rows,filename){if(!rows.length){say("No data to export.");return;}const cols=[...new Set(rows.flatMap(x=>Object.keys(x)))];const quote=v=>'"'+safeCsvValue(v).replace(/"/g,'""')+'"';const content=[cols.map(quote).join(","),...rows.map(row=>cols.map(k=>quote(row[k])).join(","))].join("\r\n");const url=URL.createObjectURL(new Blob(["\uFEFF"+content],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);}
function xmlEscape(value){return String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");}
function excel(rows,filename){
 if(!rows.length){say("No data to export.");return;}
 const cols=[...new Set(rows.flatMap(row=>Object.keys(row)))];
 const cell=value=>{const v=value&&typeof value==="object"?JSON.stringify(value):value;return '<Cell><Data ss:Type="'+(typeof v==="number"&&Number.isFinite(v)?"Number":"String")+'">'+xmlEscape(v)+'</Data></Cell>';};
 const xml='<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="FLYSMARTGLOBAL"><Table><Row>'+cols.map(cell).join("")+'</Row>'+rows.map(row=>'<Row>'+cols.map(key=>cell(row[key])).join("")+'</Row>').join("")+'</Table></Worksheet></Workbook>';
 const url=URL.createObjectURL(new Blob([xml],{type:"application/vnd.ms-excel;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
async function fetchAllPages(path,params,field){
 const rows=[],pageSize=100;let page=1,total=Infinity;
 while(rows.length<total&&page<=1000){const query=new URLSearchParams(params);query.set("page",String(page));query.set("pageSize",String(pageSize));const data=await api(path+"?"+query.toString());const batch=data[field]||[];rows.push(...batch);total=Number(data.total??batch.length);if(!batch.length)break;page++;}
 return rows;
}
function usersExportParams(){const p={sort:$("#userSort").value,direction:$("#userDirection").value};if($("#userSearch").value.trim())p.q=$("#userSearch").value.trim();if($("#roleFilter").value)p.role=$("#roleFilter").value;if($("#statusFilter").value)p.status=$("#statusFilter").value;return p;}
function auditExportParams(){const p={sort:$("#auditSort").value,direction:$("#auditDirection").value};if($("#auditFrom").value)p.from=$("#auditFrom").value;if($("#auditTo").value)p.to=$("#auditTo").value;if($("#auditSearch").value.trim())p.q=$("#auditSearch").value.trim();return p;}
async function currentExportRows(){
 if(state.activeView==="overview"){
  const d=state.overview||{},rows=[{section:"Summary",metric:"Registered users",value:d.users||0},{section:"Summary",metric:"Saved trips",value:d.trips||0},{section:"Summary",metric:"Affiliate clicks",value:d.affiliateClicks||0},{section:"Summary",metric:"Partner events",value:d.affiliateEvents||0}];
  (state.report?.series||[]).forEach(x=>rows.push({section:"Report",...x}));
  (d.clicksByProvider||[]).forEach(x=>rows.push({section:"Partner clicks",...x}));
  (d.affiliateFinanceSnapshots||[]).forEach(x=>rows.push({section:"Finance snapshots",...x}));
  return rows;
 }
 if(state.activeView==="users")return await fetchAllPages("/api/admin/users",usersExportParams(),"users");
 if(state.activeView==="activity")return await fetchAllPages("/api/admin/audit-logs",auditExportParams(),"logs");
 if(state.activeView==="notifications")return state.notifications;
 if(state.activeView==="settings")return Object.entries(state.settings).map(([setting,value])=>({setting,value}));
 const root=$("#view-sources"),rows=[];
 root?.querySelectorAll(".fsg-admin-source-row").forEach((node,index)=>rows.push({section:"Visa & data sources",item:index+1,details:node.textContent.trim()}));
 root?.querySelectorAll("table").forEach((table,index)=>{const heads=[...table.querySelectorAll("thead th")].map(x=>x.textContent.trim());table.querySelectorAll("tbody tr").forEach(tr=>{const cells=[...tr.querySelectorAll("td")].map(x=>x.textContent.trim());rows.push({section:"Source table "+(index+1),...Object.fromEntries(cells.map((v,i)=>[heads[i]||"Column "+(i+1),v]))});});});
 if(!rows.length)rows.push({section:"Visa & data sources",details:root?.innerText||"No source data loaded."});
 return rows;
}
function printCurrentView(){
 const active=document.querySelector(".view:not([hidden])");if(!active){say("Choose a dashboard section first.");return;}
 document.querySelectorAll(".view").forEach(view=>view.classList.remove("print-active"));active.classList.add("print-active");window.print();
}
window.addEventListener("afterprint",()=>document.querySelectorAll(".view.print-active").forEach(view=>view.classList.remove("print-active")));

function table(container,headers,rows){const wrap=$(container);wrap.replaceChildren();if(!rows.length){wrap.textContent="No records found.";return;}const t=document.createElement("table"),thead=document.createElement("thead"),tr=document.createElement("tr");headers.forEach(h=>{const th=document.createElement("th");th.textContent=h;tr.append(th)});thead.append(tr);t.append(thead);const tb=document.createElement("tbody");rows.forEach(row=>{const r=document.createElement("tr");row.forEach(cell=>{const td=document.createElement("td");if(cell instanceof Node)td.append(cell);else td.textContent=String(cell??"—");r.append(td)});tb.append(r)});t.append(tb);wrap.append(t);}
function metric(id,value){$(id).textContent=Number(value||0).toLocaleString();}
function show(view){state.activeView=view;document.querySelectorAll(".view").forEach(x=>x.hidden=true);$("#view-"+view).hidden=false;document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.dataset.view===view));}
async function loadOverview(){const p=new URLSearchParams();if($("#fromDate").value)p.set("from",$("#fromDate").value);if($("#toDate").value)p.set("to",$("#toDate").value);const d=await api("/api/admin/overview"+(p.size?"?"+p:""));state.overview=d;metric("#metricUsers",d.users);metric("#metricTrips",d.trips);metric("#metricClicks",d.affiliateClicks);metric("#metricEvents",d.affiliateEvents);
const rows=d.clicksByProvider||[],max=Math.max(1,...rows.map(x=>Number(x.clicks)||0));const chart=$("#providerChart");chart.replaceChildren();if(!rows.length)chart.textContent="No affiliate click data yet.";rows.forEach(x=>{const row=document.createElement("div");row.className="bar-row";const name=document.createElement("span");name.textContent=x.provider+" · "+x.category;const track=document.createElement("div");track.className="bar-track";const fill=document.createElement("div");fill.className="bar-fill";fill.style.width=(Number(x.clicks)/max*100)+"%";track.append(fill);const count=document.createElement("strong");count.textContent=x.clicks;row.append(name,track,count);chart.append(row)});
table("#financeList",["Currency","Balance (minor)","Next payout (minor)","Synced"],(d.affiliateFinanceSnapshots||[]).map(x=>[x.currency,x.balance_minor,x.next_payout_minor,x.synced_at]));
const logs=await api("/api/admin/audit-logs?limit=8");state.audit=logs.logs||[];table("#recentActivity",["When","Actor","Action","Target"],state.audit.map(x=>[x.created_at,x.actor_email||"System",x.action,(x.target_type||"")+" "+(x.target_id||"")]));
}
async function loadReport(){
 const params=new URLSearchParams({groupBy:$("#reportGroup").value||"daily"});
 if($("#reportFrom").value)params.set("from",$("#reportFrom").value);
 if($("#reportTo").value)params.set("to",$("#reportTo").value);
 const data=await api("/api/admin/reports?"+params.toString());state.report=data;
 $("#reportSummary").textContent="Showing "+data.groupBy+" totals from "+data.from+" to "+data.to+". Counts reflect persisted records in the production database.";
 const rows=data.series||[],max=Math.max(1,...rows.flatMap(row=>[row.users,row.trips,row.affiliateClicks,row.affiliateEvents].map(Number)));
 const chart=$("#reportChart");chart.replaceChildren();
 if(!rows.length)chart.textContent="No records found in this date range.";
 for(const row of rows){const section=document.createElement("section");section.className="card";section.style.margin="0";const title=document.createElement("strong");title.textContent=row.period;section.append(title);for(const [label,key] of [["Users","users"],["Trips","trips"],["Affiliate clicks","affiliateClicks"],["Partner events","affiliateEvents"]]){const line=document.createElement("div");line.className="bar-row";const name=document.createElement("span");name.textContent=label;const track=document.createElement("div");track.className="bar-track";const fill=document.createElement("div");fill.className="bar-fill";fill.style.width=(Number(row[key]||0)/max*100)+"%";track.append(fill);const value=document.createElement("strong");value.textContent=Number(row[key]||0).toLocaleString();line.append(name,track,value);section.append(line)}chart.append(section)}
 table("#reportTable",["Period","Users","Trips","Affiliate clicks","Partner events"],rows.map(row=>[row.period,row.users,row.trips,row.affiliateClicks,row.affiliateEvents]));
}
async function loadUsers(){
 const params=new URLSearchParams({page:String(state.usersPage),pageSize:"25",sort:$("#userSort").value,direction:$("#userDirection").value});
 if($("#userSearch").value.trim())params.set("q",$("#userSearch").value.trim());
 if($("#roleFilter").value)params.set("role",$("#roleFilter").value);
 if($("#statusFilter").value)params.set("status",$("#statusFilter").value);
 const d=await api("/api/admin/users?"+params.toString());state.users=d.users||[];state.usersTotal=Number(d.total||0);renderUsers();
 const pages=Math.max(1,Math.ceil(state.usersTotal/25));$("#usersPageInfo").textContent="Page "+state.usersPage+" of "+pages+" · "+state.usersTotal+" users";$("#usersPrev").disabled=state.usersPage<=1;$("#usersNext").disabled=state.usersPage>=pages;
}
function renderUsers(){const rows=state.users,admin=state.user?.role==="super_admin";const body=rows.map(u=>{const status=document.createElement("span");status.className="pill "+u.status;status.textContent=u.status;const actions=document.createElement("div");actions.className="row-actions";if(admin&&u.role!=="super_admin"){const role=document.createElement("button");role.className="button secondary small";role.textContent=u.role==="admin"?"Make user":"Make admin";role.addEventListener("click",()=>changeRole(u,u.role==="admin"?"user":"admin"));const suspend=document.createElement("button");suspend.className="button secondary small";suspend.textContent=u.status==="active"?"Suspend":"Activate";suspend.addEventListener("click",()=>changeStatus(u,u.status==="active"?"suspended":"active"));actions.append(role,suspend);}return [u.email,u.role,status,u.created_at,actions];});table("#usersTable",["Email","Role","Status","Created","Actions"],body);}
async function changeRole(u,role){if(!confirm("Change "+u.email+" to "+role+"?"))return;try{await api("/api/admin/users/role",{method:"POST",body:JSON.stringify({userId:u.id,role})});say("User role updated.");await loadUsers();}catch(e){say(e.message)}}
async function changeStatus(u,status){if(!confirm((status==="suspended"?"Suspend":"Reactivate")+" "+u.email+"?"))return;try{await api("/api/admin/users/status",{method:"POST",body:JSON.stringify({userId:u.id,status})});say("Account status updated.");await loadUsers();}catch(e){say(e.message)}}
async function loadAudit(){
 const params=new URLSearchParams({page:String(state.auditPage),pageSize:"50",sort:$("#auditSort").value,direction:$("#auditDirection").value});
 if($("#auditFrom").value)params.set("from",$("#auditFrom").value);if($("#auditTo").value)params.set("to",$("#auditTo").value);if($("#auditSearch").value.trim())params.set("q",$("#auditSearch").value.trim());
 const d=await api("/api/admin/audit-logs?"+params.toString());state.audit=d.logs||[];state.auditTotal=Number(d.total||0);
 table("#auditTable",["When","Actor","Action","Target","Details"],state.audit.map(x=>[x.created_at,x.actor_email||"System",x.action,(x.target_type||"")+" "+(x.target_id||""),x.details_json]));
 const pages=Math.max(1,Math.ceil(state.auditTotal/50));$("#auditPageInfo").textContent="Page "+state.auditPage+" of "+pages+" · "+state.auditTotal+" records";$("#auditPrev").disabled=state.auditPage<=1;$("#auditNext").disabled=state.auditPage>=pages;
}
async function loadNotifications(){const d=await api("/api/admin/notifications");state.notifications=d.notifications||[];$("#unreadCount").textContent=d.unread?" "+d.unread:"";const list=$("#notificationList");list.replaceChildren();if(!state.notifications.length){list.textContent="No activity notifications yet.";return;}state.notifications.forEach(n=>{const row=document.createElement("div");row.className="notice-item"+(n.is_read?"":" unread");const left=document.createElement("div"),title=document.createElement("strong"),meta=document.createElement("small");title.textContent=n.action;meta.textContent=(n.target_type||"")+" "+(n.target_id||"")+" · "+n.created_at;left.append(title,meta);row.append(left);if(!n.is_read){const btn=document.createElement("button");btn.className="button secondary small";btn.textContent="Mark read";btn.addEventListener("click",async()=>{try{await api("/api/admin/notifications/"+encodeURIComponent(n.id)+"/read",{method:"POST"});await loadNotifications();}catch(e){say(e.message)}});row.append(btn)}list.append(row)});}
async function loadSettings(){const d=await api("/api/admin/settings");state.settings=d.settings||{};const theme=state.settings.theme||"system";document.documentElement.dataset.theme=theme==="system"?(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):theme;const form=$("#settingsForm");Object.entries(state.settings).forEach(([k,v])=>{if(form.elements[k])form.elements[k].value=v});const canEdit=state.user.role==="super_admin";[...form.elements].forEach(x=>x.disabled=!canEdit);}
async function loadAll(){say("Loading secure admin data…");try{await loadOverview();await Promise.all([loadReport(),loadUsers(),loadAudit(),loadNotifications(),loadSettings()]);say("Data refreshed from the production API.");}catch(e){say(e.message)}}
async function enter(user){if(!user||!["admin","super_admin"].includes(user.role)){throw new Error("This account does not have administrator access.");}state.user=user;$("#adminIdentity").textContent=user.email+" · "+user.role;$("#logout").hidden=false;$("#loginPanel").hidden=true;$("#dashboard").hidden=false;await loadAll();}
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();$("#loginStatus").textContent="Signing in…";const form=new FormData(e.currentTarget);try{const d=await api("/api/auth/login",{method:"POST",body:JSON.stringify({email:form.get("email"),password:form.get("password")})});await enter(d.user||await api("/api/auth/me").then(x=>x.user));}catch(err){$("#loginStatus").textContent=err.message;}});
$("#logout").addEventListener("click",async()=>{try{await api("/api/auth/logout",{method:"POST"});}finally{location.reload()}});
$("#refresh").addEventListener("click",loadAll);
$("#loadReport").addEventListener("click",()=>loadReport().catch(e=>say(e.message)));
$("#reportGroup").addEventListener("change",()=>loadReport().catch(e=>say(e.message)));
$("#exportReport").addEventListener("click",()=>csv(state.report?.series||[],"flysmartglobal-operational-report.csv"));
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>show(b.dataset.view)));
["userSearch","roleFilter","statusFilter","userSort","userDirection"].forEach(id=>$("#"+id).addEventListener(id==="userSearch"?"change":"change",()=>{state.usersPage=1;loadUsers().catch(e=>say(e.message))}));
$("#usersPrev").addEventListener("click",()=>{state.usersPage=Math.max(1,state.usersPage-1);loadUsers().catch(e=>say(e.message))});$("#usersNext").addEventListener("click",()=>{state.usersPage++;loadUsers().catch(e=>say(e.message))});
$("#filterAudit").addEventListener("click",()=>{state.auditPage=1;loadAudit().catch(e=>say(e.message))});
$("#auditPrev").addEventListener("click",()=>{state.auditPage=Math.max(1,state.auditPage-1);loadAudit().catch(e=>say(e.message))});$("#auditNext").addEventListener("click",()=>{state.auditPage++;loadAudit().catch(e=>say(e.message))});
$("#refreshNotifications").addEventListener("click",()=>loadNotifications().catch(e=>say(e.message)));
$("#settingsForm").addEventListener("submit",async e=>{e.preventDefault();if(state.user.role!=="super_admin")return;const form=e.currentTarget;try{for(const key of ["default_language","theme","notification_digest","report_timezone"]){await api("/api/admin/settings",{method:"PUT",body:JSON.stringify({key,value:form.elements[key].value})});}$("#settingsStatus").textContent="Preferences saved to D1.";await loadSettings();}catch(err){$("#settingsStatus").textContent=err.message;}});
$("#exportUsers").addEventListener("click",async()=>{try{csv(await fetchAllPages("/api/admin/users",usersExportParams(),"users"),"flysmartglobal-users.csv");say("All matching user records exported.");}catch(e){say(e.message)}});
$("#exportAudit").addEventListener("click",async()=>{try{csv(await fetchAllPages("/api/admin/audit-logs",auditExportParams(),"logs"),"flysmartglobal-audit-log.csv");say("All matching audit records exported.");}catch(e){say(e.message)}});
$("#exportAuditOverview").addEventListener("click",()=>csv(state.audit,"flysmartglobal-recent-activity.csv"));
$("#exportClicks").addEventListener("click",()=>csv(state.overview?.clicksByProvider||[],"flysmartglobal-affiliate-clicks.csv"));
$("#exportExcel").addEventListener("click",async()=>{try{excel(await currentExportRows(),"flysmartglobal-"+state.activeView+".xls");say("Current dashboard section exported to Excel-compatible workbook.");}catch(e){say(e.message)}});
$("#exportPdf").addEventListener("click",printCurrentView);
(async()=>{try{const d=await api("/api/auth/me");if(d.user)await enter(d.user);}catch(e){$("#loginStatus").textContent=e.message;}})();
})();