/* FLYSMART TRAVEL SAFE — source and licence governance UI. */
(() => {
  "use strict";
  const panel = document.getElementById("fsg-admin-travel-safe-registry");
  if (!panel || panel.dataset.initialized === "true") return;
  panel.dataset.initialized = "true";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const api = async (path, options = {}) => {
    const response = await fetch(path, {credentials:"same-origin",headers:{"Content-Type":"application/json","Accept":"application/json",...(options.headers||{})},...options});
    const data = await response.json().catch(() => ({ok:false,error:"Invalid server response"}));
    if (!response.ok || data.ok === false) throw new Error(data.error || "Request failed (" + response.status + ")");
    return data;
  };
  const status = message => { const el=panel.querySelector("[data-status]"); if(el) el.textContent=message; };
  const rightsText = raw => {
    let rights={}; try { rights=JSON.parse(raw||"{}"); } catch {}
    return ["commercial_use","storage_allowed","modification_allowed","redistribution_allowed","attribution_required","share_alike_required"]
      .map(key => key.replaceAll("_"," ")+": "+(rights[key]===true?"yes":rights[key]===false?"no":"not confirmed")).join(" · ");
  };
  function reviewButtons(kind,id,role) {
    const decisions = role==="super_admin" ? ["approve","needs_review","reject",...(kind==="source"?["suspend"]:[])] : ["needs_review","reject"];
    return decisions.map(decision => '<button type="button" class="button secondary small" data-review-kind="'+kind+'" data-review-id="'+esc(id)+'" data-decision="'+decision+'">'+decision.replaceAll("_"," ")+'</button>').join(" ");
  }
  function render(data, role) {
    const sources=(data.sources||[]).map(s => '<article class="card" style="margin:12px 0"><h3>'+esc(s.name)+'</h3><p>'+esc(s.data_type)+' · '+esc(s.country_scope)+' · <strong>'+esc(s.source_status)+'</strong> / '+esc(s.verification_status)+'</p><p><a href="'+esc(s.homepage_url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.homepage_url)+'</a></p><p>Licence: '+esc(s.license_name||"Not linked")+' ('+esc(s.license_review_status||"missing")+')</p><p>'+esc(s.review_note||"No review note")+'</p><div>'+reviewButtons("source",s.id,role)+'</div></article>').join("");
    const licenses=(data.licenses||[]).map(l => '<article class="card" style="margin:12px 0"><h3>'+esc(l.license_name)+' · '+esc(l.version||"version unspecified")+'</h3><p><strong>'+esc(l.review_status)+'</strong> · '+esc(l.license_key)+'</p><p><a href="'+esc(l.terms_url)+'" target="_blank" rel="noopener noreferrer">'+esc(l.terms_url)+'</a></p><p>'+esc(rightsText(l.rights_json))+'</p><p>'+esc(l.review_note||"No review note")+'</p><div>'+reviewButtons("license",l.id,role)+'</div></article>').join("");
    panel.innerHTML='<div class="card-head"><div><h2>FLYSMART TRAVEL SAFE — Source & licence governance</h2><p class="muted">A source cannot be approved until its licence is approved. Unknown redistribution rights stay blocked. Approval requires official evidence and a review note.</p></div><button type="button" class="button secondary" data-refresh>Refresh</button></div><p data-status class="status" role="status" aria-live="polite"></p><h3>Source records ('+(data.summary?.sources_total||0)+')</h3>'+(sources||'<p>No source records.</p>')+'<h3>Licence records ('+(data.summary?.licenses_total||0)+')</h3>'+(licenses||'<p>No licence records.</p>');
    panel.querySelector("[data-refresh]").addEventListener("click",load);
    panel.querySelectorAll("[data-review-kind]").forEach(button=>button.addEventListener("click",()=>review(button,role)));
  }
  async function load() {
    status("Loading source and licence registry…");
    try {
      const auth=await api("/api/auth/me");
      if (!["admin","super_admin"].includes(auth.user?.role)) throw new Error("Administrator access required.");
      const data=await api("/api/admin/travel-safe/registry");
      render(data,auth.user.role);
      status("Registry loaded. Candidate records are not published to travelers.");
    } catch(error) { panel.innerHTML='<p class="status" role="status">'+esc(error.message)+'</p>'; }
  }
  async function review(button,role) {
    const decision=button.dataset.decision,kind=button.dataset.reviewKind,id=button.dataset.reviewId;
    if(decision==="approve"&&role!=="super_admin"){status("Only Super Admin can approve publication.");return;}
    const evidenceUrl=decision==="approve"?window.prompt("HTTPS evidence URL used for this review:")||"": "";
    const note=window.prompt("Review note (required for approval; explain scope and rights):")||"";
    if(decision==="approve"&&(!evidenceUrl||note.trim().length<20)){status("Approval cancelled: provide an HTTPS evidence URL and at least 20 characters of review notes.");return;}
    if(!window.confirm("Apply "+decision+" to this "+kind+" record?"))return;
    button.disabled=true;
    try {
      await api("/api/admin/travel-safe/registry/review",{method:"POST",body:JSON.stringify({kind,id,decision,evidenceUrl,note})});
      await load();
    } catch(error) { status(error.message); button.disabled=false; }
  }
  load();
})();
