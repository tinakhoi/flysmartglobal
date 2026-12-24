/* FLYSMARTGLOBAL account verification and recovery UI (EN/ES/VI). */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const language=()=>{const v=$("language")?.value||"en";return ["en","es","vi"].includes(v)?v:"en";};
const labels={
 en:{verify:"Verify email",reset:"Set new password",resend:"Resend verification email",forgot:"Forgot password?",newPassword:"New password (12+ characters)",sendReset:"Send password reset link",resetDone:"Password updated. You can now sign in.",verifyDone:"Email verified. You can now sign in.",verifyError:"This verification link is invalid or expired.",sent:"If the account needs verification or password recovery, an email will be sent.",needEmail:"Enter your email address first.",password:"Enter a new password of at least 12 characters.",failed:"Could not complete the request. Please try again."},
 es:{verify:"Verificar correo",reset:"Crear nueva contraseña",resend:"Reenviar correo de verificación",forgot:"¿Olvidaste tu contraseña?",newPassword:"Nueva contraseña (12+ caracteres)",sendReset:"Enviar enlace para restablecer contraseña",resetDone:"Contraseña actualizada. Ya puedes iniciar sesión.",verifyDone:"Correo verificado. Ya puedes iniciar sesión.",verifyError:"El enlace no es válido o ha caducado.",sent:"Si la cuenta necesita verificación o recuperación, se enviará un correo.",needEmail:"Primero introduce tu correo electrónico.",password:"Introduce una contraseña nueva de al menos 12 caracteres.",failed:"No se pudo completar la solicitud. Inténtalo de nuevo."},
 vi:{verify:"Xác minh email",reset:"Đặt mật khẩu mới",resend:"Gửi lại email xác minh",forgot:"Quên mật khẩu?",newPassword:"Mật khẩu mới (từ 12 ký tự)",sendReset:"Gửi liên kết đặt lại mật khẩu",resetDone:"Đã cập nhật mật khẩu. Bạn có thể đăng nhập.",verifyDone:"Email đã xác minh. Bạn có thể đăng nhập.",verifyError:"Liên kết xác minh không hợp lệ hoặc đã hết hạn.",sent:"Nếu tài khoản cần xác minh hoặc khôi phục mật khẩu, email sẽ được gửi.",needEmail:"Vui lòng nhập email trước.",password:"Nhập mật khẩu mới có ít nhất 12 ký tự.",failed:"Không thể hoàn tất yêu cầu. Vui lòng thử lại."}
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
 actions.append(forgot,resend);box.append(actions,newPassword,reset);form.insertAdjacentElement("afterend",box);
 function render(){const t=labels[language()];forgot.textContent=t.forgot;resend.textContent=t.resend;newPassword.placeholder=t.newPassword;reset.textContent=t.reset;}
 forgot.addEventListener("click",async()=>{const email=$("fsg-email")?.value.trim();if(!email){state(labels[language()].needEmail);return;}try{await api("/api/auth/request-password-reset",{email});state(labels[language()].sent);}catch(e){state(e.message);}});
 resend.addEventListener("click",async()=>{const email=$("fsg-email")?.value.trim();if(!email){state(labels[language()].needEmail);return;}try{await api("/api/auth/resend-verification",{email});state(labels[language()].sent);}catch(e){state(e.message);}});
 reset.addEventListener("click",async()=>{const token=pendingResetToken,password=newPassword.value;if(!token){state(labels[language()].verifyError);return;}if(password.length<12){state(labels[language()].password);return;}try{await api("/api/auth/reset-password",{token,password});newPassword.value="";pendingResetToken="";newPassword.hidden=true;reset.hidden=true;state(labels[language()].resetDone);}catch(e){state(e.message);}});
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