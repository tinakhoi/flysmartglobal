(function(){
"use strict";
const form=document.getElementById("fsg-business-claim");
if(!form||window.__FSG_BUSINESS_CLAIM_INIT__)return;
window.__FSG_BUSINESS_CLAIM_INIT__=true;
const lang=["en","es","vi"].includes((document.documentElement.lang||"en").slice(0,2))?(document.documentElement.lang||"en").slice(0,2):"en";
const copy={
 en:{login:"Sign in through the Partner Portal to request a claim.",success:"Claim submitted for review. Ownership has not been transferred.",error:"The claim could not be submitted. Check the evidence and partner application status.",needsApproval:"An approved partner application is required before claiming a business.",sending:"Submitting claim…"},
 es:{login:"Inicia sesión en el Portal de socios para solicitar una reclamación.",success:"La reclamación se envió para revisión. La titularidad no se ha transferido.",error:"No se pudo enviar la reclamación. Comprueba la evidencia y el estado de tu solicitud de socio.",needsApproval:"Necesitas una solicitud de socio aprobada antes de reclamar una empresa.",sending:"Enviando reclamación…"},
 vi:{login:"Đăng nhập Cổng đối tác để gửi yêu cầu nhận quản lý doanh nghiệp.",success:"Yêu cầu đã được gửi để xem xét. Quyền quản lý chưa được chuyển giao.",error:"Không thể gửi yêu cầu. Hãy kiểm tra bằng chứng và trạng thái hồ sơ đối tác.",needsApproval:"Bạn cần có hồ sơ đối tác được chấp thuận trước khi yêu cầu nhận quản lý doanh nghiệp.",sending:"Đang gửi yêu cầu…"}
};
const words=copy[lang],login=document.getElementById("fsg-business-claim-login"),status=document.getElementById("fsg-business-claim-status"),button=form.querySelector('button[type="submit"]');
const slug=location.pathname.split("/").filter(Boolean).slice(-1)[0]||"";
async function session(){
 try{const r=await fetch("/api/auth/me",{headers:{Accept:"application/json"},credentials:"same-origin",cache:"no-store"});const d=await r.json();return !!(r.ok&&d.ok&&d.user);}catch{return false;}
}
session().then(authenticated=>{
 if(authenticated){form.hidden=false;if(login)login.hidden=true;}
 else{form.hidden=true;if(login){login.hidden=false;login.textContent=words.login+" ";}}
});
form.addEventListener("submit",async event=>{
 event.preventDefault();
 if(!/^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/.test(slug)){if(status)status.textContent=words.error;return;}
 const data=new FormData(form),evidenceUrl=String(data.get("evidenceUrl")||"").trim(),message=String(data.get("message")||"").trim();
 if(!evidenceUrl.startsWith("https://")||message.length<20||message.length>3000){if(status)status.textContent=words.error;return;}
 if(button)button.disabled=true;if(status)status.textContent=words.sending;
 try{
  const r=await fetch("/api/marketplace/business/"+encodeURIComponent(slug)+"/claim",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},credentials:"same-origin",body:JSON.stringify({evidenceUrl,message})});
  const d=await r.json().catch(()=>({ok:false}));
  if(!r.ok||!d.ok){if(status)status.textContent=r.status===403?words.needsApproval:words.error;return;}
  form.reset();form.hidden=true;if(status)status.textContent=words.success;
 }catch{if(status)status.textContent=words.error;}
 finally{if(button)button.disabled=false;}
});
})();