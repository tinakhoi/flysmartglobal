/* Admin-only review UI for server-stored partner applications. */
(function(){
"use strict";
const panel=document.getElementById("fsg-admin-content");
if(!panel||document.getElementById("fsg-admin-partner-applications"))return;
const language=document.getElementById("language");
const words={
en:{title:"Partner applications",intro:"Server-stored requests. Only signed-in administrators can view or review them. Approval is not guaranteed.",load:"Load applications",loading:"Loading partner applications…",login:"Sign in with an administrator account to view partner applications.",error:"Could not load applications. Check administrator access and the API connection.",none:"No partner applications have been received.",company:"Company",contact:"Contact",country:"Country",type:"Business type",website:"Website",message:"Proposal",created:"Received",status:"Review status",notes:"Administrator notes",save:"Save review",saving:"Saving…",saved:"Review updated.",failed:"Could not save the review.",pending:"Pending",reviewing:"Reviewing",approved:"Approved",declined:"Declined"},
es:{title:"Solicitudes de socios",intro:"Solicitudes almacenadas en el servidor. Solo los administradores con sesión iniciada pueden verlas o revisarlas. La aprobación no está garantizada.",load:"Cargar solicitudes",loading:"Cargando solicitudes…",login:"Inicia sesión con una cuenta administradora para ver las solicitudes.",error:"No se pudieron cargar las solicitudes. Comprueba el acceso de administrador y la conexión API.",none:"Todavía no se han recibido solicitudes.",company:"Empresa",contact:"Contacto",country:"País",type:"Tipo de negocio",website:"Sitio web",message:"Propuesta",created:"Recibida",status:"Estado de revisión",notes:"Notas del administrador",save:"Guardar revisión",saving:"Guardando…",saved:"Revisión actualizada.",failed:"No se pudo guardar la revisión.",pending:"Pendiente",reviewing:"En revisión",approved:"Aprobada",declined:"Rechazada"},
vi:{title:"Hồ sơ đối tác",intro:"Yêu cầu được lưu trên máy chủ. Chỉ quản trị viên đã đăng nhập mới xem hoặc duyệt được. Không bảo đảm hồ sơ sẽ được chấp thuận.",load:"Tải hồ sơ",loading:"Đang tải hồ sơ đối tác…",login:"Đăng nhập bằng tài khoản quản trị viên để xem hồ sơ.",error:"Không tải được hồ sơ. Hãy kiểm tra quyền quản trị và kết nối API.",none:"Chưa nhận được hồ sơ đối tác nào.",company:"Công ty",contact:"Người liên hệ",country:"Quốc gia",type:"Loại hình kinh doanh",website:"Website",message:"Đề xuất",created:"Ngày nhận",status:"Trạng thái duyệt",notes:"Ghi chú quản trị",save:"Lưu đánh giá",saving:"Đang lưu…",saved:"Đã cập nhật đánh giá.",failed:"Không lưu được đánh giá.",pending:"Đang chờ",reviewing:"Đang xem xét",approved:"Đã chấp thuận",declined:"Từ chối"}
};
const t=()=>words[language?.value]||words.en;
const section=document.createElement("section");
section.id="fsg-admin-partner-applications";
section.className="fsg-admin-card";
section.innerHTML='<h3 id="fsg-admin-partner-title"></h3><p class="fsg-admin-note" id="fsg-admin-partner-intro"></p><button type="button" id="fsg-admin-partner-load"></button><p id="fsg-admin-partner-status" role="status" aria-live="polite"></p><div id="fsg-admin-partner-list"></div>';
const sourceManager=document.getElementById("fsg-admin-source-manager");
const disclaimer=document.getElementById("fsg-admin-disclaimer");
if(sourceManager)sourceManager.insertAdjacentElement("afterend",section);else if(disclaimer)disclaimer.insertAdjacentElement("beforebegin",section);else panel.append(section);
const style=document.createElement("style");
style.textContent="#fsg-admin-partner-applications{margin:16px 0}#fsg-admin-partner-applications .fsg-admin-partner-row{border:1px solid #dce5f0;border-radius:10px;padding:13px;margin:10px 0;background:#fff}#fsg-admin-partner-applications .fsg-admin-partner-row p{font-size:12px;line-height:1.5;color:#475467;overflow-wrap:anywhere}#fsg-admin-partner-applications .fsg-admin-partner-row a{overflow-wrap:anywhere}#fsg-admin-partner-applications select,#fsg-admin-partner-applications textarea{box-sizing:border-box;width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:8px;margin:6px 0}#fsg-admin-partner-applications button{margin:3px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;color:#17324f;font-weight:700;cursor:pointer}";
document.head.append(style);
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function paint(){const x=t();document.getElementById("fsg-admin-partner-title").textContent=x.title;document.getElementById("fsg-admin-partner-intro").textContent=x.intro;document.getElementById("fsg-admin-partner-load").textContent=x.load;}
function renderRows(rows){
 const list=document.getElementById("fsg-admin-partner-list");list.replaceChildren();
 if(!rows.length){list.append(el("p",t().none));return;}
 rows.forEach(app=>{
  const card=el("article",undefined,"fsg-admin-partner-row");
  card.append(el("h4",app.company_name+" · "+app.business_type));
  card.append(el("p",t().contact+": "+app.contact_name+" · "+app.email+" · "+app.country));
  if(app.website_url){
   const p=el("p");p.append(el("strong",t().website+": "));
   try{const u=new URL(app.website_url);if(["http:","https:"].includes(u.protocol)){const a=el("a",app.website_url);a.href=u.href;a.target="_blank";a.rel="noopener noreferrer";p.append(a);}else p.append(el("span",app.website_url));}catch{p.append(el("span",app.website_url));}
   card.append(p);
  }
  if(app.message)card.append(el("p",t().message+": "+app.message));
  card.append(el("p",t().created+": "+(app.created_at||"—")));
  const statusLabel=el("label",t().status);statusLabel.htmlFor="fsg-partner-status-"+app.id;card.append(statusLabel);
  const select=el("select");select.id="fsg-partner-status-"+app.id;
  ["pending","reviewing","approved","declined"].forEach(value=>{const option=el("option",t()[value]);option.value=value;option.selected=value===app.status;select.append(option);});
  card.append(select);
  const notesLabel=el("label",t().notes);notesLabel.htmlFor="fsg-partner-notes-"+app.id;card.append(notesLabel);
  const notes=el("textarea");notes.id="fsg-partner-notes-"+app.id;notes.rows=3;notes.maxLength=2000;notes.value=app.admin_notes||"";card.append(notes);
  const save=el("button",t().save);save.type="button";
  save.addEventListener("click",async()=>{
   save.disabled=true;save.textContent=t().saving;
   try{
    const response=await fetch("/api/admin/partner-applications/"+encodeURIComponent(app.id)+"/review",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({status:select.value,adminNotes:notes.value})});
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data?.ok)throw new Error(data?.error||t().failed);
    document.getElementById("fsg-admin-partner-status").textContent=t().saved;
    await load();
   }catch(error){document.getElementById("fsg-admin-partner-status").textContent=error.message||t().failed;save.disabled=false;save.textContent=t().save;}
  });
  card.append(save);list.append(card);
 });
}
async function load(){
 const status=document.getElementById("fsg-admin-partner-status");status.textContent=t().loading;
 try{
  const response=await fetch("/api/admin/partner-applications",{credentials:"same-origin",headers:{Accept:"application/json"}});
  const data=await response.json().catch(()=>null);
  if(response.status===401||response.status===403){status.textContent=t().login;document.getElementById("fsg-admin-partner-list").replaceChildren();return;}
  if(!response.ok||!data?.ok)throw new Error(data?.error||t().error);
  status.textContent="";renderRows(Array.isArray(data.applications)?data.applications:[]);
 }catch(error){status.textContent=error.message||t().error;}
}
document.getElementById("fsg-admin-partner-load").addEventListener("click",load);
if(language)language.addEventListener("change",()=>{paint();});
paint();
})();
