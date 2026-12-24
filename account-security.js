/* FLYSMARTGLOBAL account verification and recovery UI (EN/ES/VI). */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const language=()=>{const v=$("language")?.value||"en";return ["en","es","vi"].includes(v)?v:"en";};
const labels={
 en:{verify:"Verify email",reset:"Set new password",resend:"Resend verification email",forgot:"Forgot password?",newPassword:"New password (12+ characters)",sendReset:"Send password reset link",resetDone:"Password updated. You can now sign in.",verifyDone:"Email verified. You can now sign in.",verifyError:"This verification link is invalid or expired.",sent:"If the account needs verification or password recovery, an email will be sent.",needEmail:"Enter your email address first.",password:"Enter a new password of at least 12 characters.",failed:"Could not complete the request. Please try again.",sessions:"Active sessions",created:"Created",emptySessions:"No active sessions.",showSessions:"View active sessions",revokeAll:"Sign out all devices",revoke:"Sign out",current:"This device",lastSeen:"Last active",sessionLoadError:"Could not load active sessions."},
 es:{verify:"Verificar correo",reset:"Crear nueva contraseña",resend:"Reenviar correo de verificación",forgot:"¿Olvidaste tu contraseña?",newPassword:"Nueva contraseña (12+ caracteres)",sendReset:"Enviar enlace para restablecer contraseña",resetDone:"Contraseña actualizada. Ya puedes iniciar sesión.",verifyDone:"Correo verificado. Ya puedes iniciar sesión.",verifyError:"El enlace no es válido o ha caducado.",sent:"Si la cuenta necesita verificación o recuperación, se enviará un correo.",needEmail:"Primero introduce tu correo electrónico.",password:"Introduce una contraseña nueva de al menos 12 caracteres.",failed:"No se pudo completar la solicitud. Inténtalo de nuevo.",sessions:"Sesiones activas",created:"Creada",emptySessions:"No hay sesiones activas.",showSessions:"Ver sesiones activas",revokeAll:"Cerrar sesión en todos los dispositivos",revoke:"Cerrar sesión",current:"Este dispositivo",lastSeen:"Última actividad",sessionLoadError:"No se pudieron cargar las sesiones."},
 vi:{verify:"Xác minh email",reset:"Đặt mật khẩu mới",resend:"Gửi lại email xác minh",forgot:"Quên mật khẩu?",newPassword:"Mật khẩu mới (từ 12 ký tự)",sendReset:"Gửi liên kết đặt lại mật khẩu",resetDone:"Đã cập nhật mật khẩu. Bạn có thể đăng nhập.",verifyDone:"Email đã xác minh. Bạn có thể đăng nhập.",verifyError:"Liên kết xác minh không hợp lệ hoặc đã hết hạn.",sent:"Nếu tài khoản cần xác minh hoặc khôi phục mật khẩu, email sẽ được gửi.",needEmail:"Vui lòng nhập email trước.",password:"Nhập mật khẩu mới có ít nhất 12 ký tự.",failed:"Không thể hoàn tất yêu cầu. Vui lòng thử lại.",sessions:"Phiên đăng nhập đang hoạt động",created:"Tạo lúc",emptySessions:"Không có phiên đăng nhập đang hoạt động.",showSessions:"Xem các phiên đăng nhập",revokeAll:"Đăng xuất khỏi tất cả thiết bị",revoke:"Đăng xuất",current:"Thiết bị này",lastSeen:"Hoạt động gần nhất",sessionLoadError:"Không tải được danh sách phiên đăng nhập."}
};
let pendingResetToken="";
function state(message){const node=$("fsg-state");if(node)node.textContent=message;}
function api(path,data){return fetch(path,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)}).then(async r=>{const d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||labels[language()].failed);return d;});}
function addControls(){
 const panel=$("fsg-account-panel"),form=$("fsg-form");if(!panel||!form||$("fsg-account-security"))return false;
 const box=document.createElement("section");box.id="fsg-account-security";box.className="fsg-account-note";box.style.cssText="margin-top:10px;padding:12px;border:1px solid #dce5f0;border-radius:12px";
 const actions=document.createElement("div");
 const forgot=document.createElement("button");forgot.type="button";forgot.id="fsg-forgot-password";
 const resend=document.createElement("button");resend.type="button";resend.id="fsg-resend-verification";
 const newPassword=document.createElement("input");newPassword.type="password";newPassword.id="fsg-new-password";newPassword.autocomplete="new-password";newPassword.minLength=12;newPassword.maxLength=128;newPassword.hidden=true;
 const reset=document.createElement("button");reset.type="button";reset.id="fsg-submit-password-reset";reset.hidden=true;
 const sessionHeading=document.createElement("h3");sessionHeading.id="fsg-session-heading";
 const sessionActions=document.createElement("div");
 const showSessions=document.createElement("button");showSessions.type="button";showSessions.id="fsg-show-sessions";
 const revokeAll=document.createElement("button");revokeAll.type="button";revokeAll.id="fsg-revoke-all-sessions";
 const sessionList=document.createElement("div");sessionList.id="fsg-session-list";sessionList.setAttribute("aria-live","polite");
 sessionActions.append(showSessions,revokeAll);box.append(actions,newPassword,reset,sessionHeading,sessionActions,sessionList);form.insertAdjacentElement("afterend",box);
 function render(){const t=labels[language()];forgot.textContent=t.forgot;resend.textContent=t.resend;newPassword.placeholder=t.newPassword;reset.textContent=t.reset;sessionHeading.textContent=t.sessions;showSessions.textContent=t.showSessions;revokeAll.textContent=t.revokeAll;}
 forgot.addEventListener("click",async()=>{const email=$("fsg-email")?.value.trim();if(!email){state(labels[language()].needEmail);return;}try{await api("/api/auth/request-password-reset",{email});state(labels[language()].sent);}catch(e){state(e.message);}});
 resend.addEventListener("click",async()=>{const email=$("fsg-email")?.value.trim();if(!email){state(labels[language()].needEmail);return;}try{await api("/api/auth/resend-verification",{email});state(labels[language()].sent);}catch(e){state(e.message);}});
 reset.addEventListener("click",async()=>{const token=pendingResetToken,password=newPassword.value;if(!token){state(labels[language()].verifyError);return;}if(password.length<12){state(labels[language()].password);return;}try{await api("/api/auth/reset-password",{token,password});newPassword.value="";pendingResetToken="";newPassword.hidden=true;reset.hidden=true;state(labels[language()].resetDone);}catch(e){state(e.message);}});
 async function loadSessions(){
  sessionList.replaceChildren();
  try{
   const response=await fetch("/api/account/sessions",{credentials:"same-origin",headers:{Accept:"application/json"}});
   const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||labels[language()].sessionLoadError);
   if(!data.sessions.length){sessionList.textContent=labels[language()].emptySessions;return;}
   data.sessions.forEach(session=>{
    const row=document.createElement("div");row.style.cssText="display:flex;justify-content:space-between;gap:10px;align-items:center;padding:10px 0;border-top:1px solid #e5ebf3;flex-wrap:wrap";
    const detail=document.createElement("div");detail.style.cssText="font-size:12px;line-height:1.6";
    const heading=document.createElement("strong");heading.textContent=session.current?labels[language()].current:labels[language()].sessions;
    const last=document.createElement("div");last.textContent=labels[language()].lastSeen+": "+new Date(session.last_seen_at||session.created_at).toLocaleString();
    const created=document.createElement("div");created.textContent=labels[language()].created+": "+new Date(session.created_at).toLocaleString();
    detail.append(heading,last,created);
    const revoke=document.createElement("button");revoke.type="button";revoke.textContent=labels[language()].revoke;revoke.addEventListener("click",async()=>{
      try{const result=await api("/api/account/sessions/revoke",{sessionId:session.id});if(result.currentSessionRevoked){location.reload();return;}await loadSessions();}catch(e){state(e.message);}
    });
    row.append(detail,revoke);sessionList.append(row);
   });
  }catch(e){sessionList.textContent=e.message||labels[language()].sessionLoadError;}
 }
 showSessions.addEventListener("click",loadSessions);
 revokeAll.addEventListener("click",async()=>{try{await api("/api/account/sessions/revoke-all",{});location.reload();}catch(e){state(e.message);}});
 if($("language"))$("language").addEventListener("change",render);
 window.addEventListener("fsg:language-changed",render);render();return true;
}
function handleLink(){
 const url=new URL(location.href),verify=url.searchParams.get("verify_email"),resetToken=url.searchParams.get("reset_password");
 if(!verify&&!resetToken)return;
 const panel=$("fsg-account-panel");panel?.classList.add("open");
 if(resetToken)pendingResetToken=resetToken;
 url.searchParams.delete("verify_email");url.searchParams.delete("reset_password");
 history.replaceState({},"",url.pathname+url.search+url.hash);
 if(verify){api("/api/auth/verify-email",{token:verify}).then(()=>state(labels[language()].verifyDone)).catch(e=>state(e.message||labels[language()].verifyError));}
 if(resetToken){const pass=$("fsg-new-password"),button=$("fsg-submit-password-reset");if(pass&&button){pass.hidden=false;button.hidden=false;pass.focus();state(labels[language()].newPassword);}}
}
function boot(){if(addControls())handleLink();else setTimeout(boot,50);}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();