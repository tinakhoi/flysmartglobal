(function(){
"use strict";
const form=document.getElementById("fsg-business-report");
if(!form||window.__FSG_BUSINESS_REPORT_INIT__)return;
window.__FSG_BUSINESS_REPORT_INIT__=true;
const lang=["en","es","vi"].includes((document.documentElement.lang||"en").slice(0,2))?(document.documentElement.lang||"en").slice(0,2):"en";
const words={
 en:{success:"Thank you. Your report has been sent for review.",error:"The report could not be submitted. Please try again later.",sending:"Submitting report…"},
 es:{success:"Gracias. El informe se ha enviado para revisión.",error:"No se pudo enviar el informe. Inténtalo de nuevo más tarde.",sending:"Enviando informe…"},
 vi:{success:"Cảm ơn bạn. Báo cáo đã được gửi để xem xét.",error:"Không thể gửi báo cáo. Vui lòng thử lại sau.",sending:"Đang gửi báo cáo…"}
};
const slug=location.pathname.split("/").filter(Boolean).slice(-1)[0]||"";
const status=document.getElementById("fsg-business-report-status");
const submit=form.querySelector('button[type="submit"]');
form.addEventListener("submit",async event=>{
 event.preventDefault();
 if(!/^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/.test(slug)){if(status)status.textContent=words[lang].error;return;}
 const data=new FormData(form),payload={category:String(data.get("category")||""),description:String(data.get("description")||"").trim(),evidenceUrl:String(data.get("evidenceUrl")||"").trim(),email:String(data.get("email")||"").trim()};
 if(payload.description.length<10||payload.description.length>3000){if(status)status.textContent=words[lang].error;return;}
 if(submit)submit.disabled=true;
 if(status)status.textContent=words[lang].sending;
 try{
  const response=await fetch("/api/marketplace/business/"+encodeURIComponent(slug)+"/report",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},credentials:"omit",body:JSON.stringify(payload)});
  const result=await response.json().catch(()=>({ok:false}));
  if(!response.ok||!result.ok)throw new Error(result.error||"Report submission failed");
  form.reset();if(status)status.textContent=words[lang].success;
 }catch{if(status)status.textContent=words[lang].error;}
 finally{if(submit)submit.disabled=false;}
});
})();