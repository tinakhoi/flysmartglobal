/* Admin-only management for official Global Travel Safety reference sources. */
(function(){
"use strict";
const panel=document.getElementById("fsg-admin-content");
if(!panel||document.getElementById("fsg-admin-source-manager"))return;
const language=document.getElementById("language");
const words={
en:{title:"Official Immigration & Travel Sources",intro:"Manage official immigration, visa, border, consular and travel-safety sources. Only administrators can change records. Mark a source Verified only after checking its official URL, current page content and exact audience/jurisdiction.",load:"Load official sources",loading:"Loading source registry…",login:"Administrator sign-in is required to view or manage this registry.",error:"Could not load the source registry. Confirm that the account is an administrator and Cloudflare D1 is configured.",none:"No official immigration or travel sources are registered yet.",verified:"Verified",recheck:"Needs recheck",inactive:"Inactive / retired",lastVerified:"Last verified",lastChecked:"Last monitored",http:"HTTP",audience:"Applicable audience",saveVerified:"Mark verified",saveRecheck:"Needs recheck",retire:"Retire source",confirmVerified:"Confirm you checked the official URL, current page content and the exact audience/jurisdiction before marking this source Verified.",confirmRetire:"Retire this source? Its link will be disabled in the public directory.",saved:"Source status updated.",failed:"Could not update this source. Check administrator permissions and try again.",monitor:"Monitor interval",source:"Official source",changes:"Detected source changes",noChanges:"No source changes are waiting for review.",reviewChange:"Mark reviewed — no material change",confirmDismiss:"Confirm you reviewed the official page and found no material change. If the guidance changed, do not dismiss it; keep the item pending for a content update.",dismissed:"Change marked reviewed. The public guidance was not changed.",changeNote:"A detected page change is not automatically a change in law or travel advice. Review the official page and its audience before taking action.",aiTitle:"AI immigration law-change candidates",aiNone:"No immigration-law changes are waiting for AI review.",aiStatus:"AI analysis",aiSummary:"AI assessment",aiConfidence:"Confidence",aiEffective:"Possible effective date",aiQuotes:"Evidence excerpts",aiNotReady:"AI analysis unavailable or pending. Review the official source manually.",aiCaution:"AI-generated triage only — verify the official notice and legal effect before publishing.",publishUpdate:"Publish human-verified update",titleEn:"Title (English)",titleEs:"Title (Spanish)",titleVi:"Title (Vietnamese)",summaryEn:"Summary (English)",summaryEs:"Summary (Spanish)",summaryVi:"Summary (Vietnamese)",publishedDate:"Announcement date",effectiveDate:"Effective date",publishRequired:"Complete all three titles and summaries before publishing.",published:"Reviewed legal update published.",dismissFalse:"Dismiss AI false positive",discoveryTitle:"Worldwide official-source discovery",discoveryIntro:"Brave search candidates are untrusted. Verify the source on a separate government page before approval.",discoveryRun:"Run next regional search",discoveryMissingKey:"Search inactive: BRAVE_SEARCH_API_KEY is not configured in Cloudflare Worker secrets.",discoveryNone:"No discovered source candidates are waiting for review.",discoveryApprove:"Approve verified source",discoveryDismiss:"Dismiss candidate",discoveryConfirm:"Confirm that you opened the candidate and verified this exact URL from a separate official government page.",discoveryCountry:"ISO country code",discoveryJurisdiction:"Jurisdiction code",discoveryAgency:"Government authority",discoveryTopic:"Source topic",discoveryVerification:"Separate official government verification URL",discoveryInterval:"Check interval (hours)",discoveryDone:"Source candidate reviewed.",discoveryError:"Could not review the source candidate.",coverageTitle:"Verified visa intelligence coverage",coverageLoading:"Loading verified coverage…",coverageRules:"Verified visa rules",coverageRoutes:"Verified application routes",coverageOffices:"Verified consular offices",coverageSources:"Official source references",coverageCountries:"Countries in global inventory",coverageCountriesWithSources:"Countries with source references",coverageNoSources:"No source records",coverageGapCount:"Countries with missing verified topics",coverageNotEvidence:"Source references are not visa decisions or verified application procedures.",coverageByCountry:"Official source references by country",coverageTopics:"Verified source coverage by topic",coverageGaps:"Missing verified source topics",coverageNoGaps:"All required source topics have at least one verified source.",coverageMissing:"Missing",coverageUnitSources:"sources",coverageUnitVerified:"verified",coverageUnitTotal:"total",coverageUnitNeedsReview:"need review",discoveryLastSearch:"Last search",discoveryNoProviderError:"No provider error",discoveryNotRun:"Search has not run yet.",aiTriage:"AI triage",aiUnknown:"unknown",aiPending:"pending",aiVerifyManually:"verify manually.",topicVisa:"Visa",topicImmigration:"Immigration",topicBorder:"Border entry",topicConsular:"Consular directory",topicFees:"Fees",topicProcessing:"Processing times"},
es:{title:"Fuentes oficiales de inmigración y viajes",intro:"Gestiona fuentes oficiales de inmigración, visas, fronteras, consulados y seguridad de viaje. Solo los administradores pueden cambiar registros. Marca una fuente como Verificada únicamente después de revisar su URL, contenido actual y jurisdicción exacta.",load:"Cargar fuentes oficiales",loading:"Cargando el registro…",login:"Se requiere iniciar sesión como administrador para ver o gestionar este registro.",error:"No se pudo cargar el registro. Comprueba los permisos de administrador y la configuración de Cloudflare D1.",none:"Todavía no hay fuentes oficiales de inmigración o viajes.",verified:"Verificada",recheck:"Requiere revisión",inactive:"Inactiva / retirada",lastVerified:"Última verificación",lastChecked:"Último monitoreo",http:"HTTP",audience:"Público destinatario",saveVerified:"Marcar como verificada",saveRecheck:"Requiere revisión",retire:"Retirar fuente",confirmVerified:"Confirma que revisaste la URL oficial, el contenido actual y el público/jurisdicción antes de marcarla como Verificada.",confirmRetire:"¿Retirar esta fuente? El enlace se desactivará en el directorio público.",saved:"Estado de la fuente actualizado.",failed:"No se pudo actualizar. Comprueba los permisos de administrador e inténtalo de nuevo.",monitor:"Intervalo de monitoreo",source:"Fuente oficial",changes:"Cambios detectados en fuentes",noChanges:"No hay cambios de fuentes pendientes de revisión.",reviewChange:"Marcar revisado — sin cambio material",confirmDismiss:"Confirma que revisaste la página oficial y no encontraste un cambio material. Si la orientación cambió, no descartes el aviso; mantenlo pendiente de actualización.",dismissed:"Cambio marcado como revisado. La orientación pública no se modificó.",changeNote:"Un cambio en una página no implica automáticamente un cambio legal o de aviso de viaje. Revisa la página oficial y su público destinatario antes de actuar.",aiTitle:"Cambios legales migratorios detectados por IA",aiNone:"No hay cambios migratorios pendientes de revisión de IA.",aiStatus:"Análisis de IA",aiSummary:"Evaluación de IA",aiConfidence:"Confianza",aiEffective:"Posible fecha de vigencia",aiQuotes:"Fragmentos de evidencia",aiNotReady:"El análisis de IA no está disponible o está pendiente. Revisa manualmente la fuente oficial.",aiCaution:"Análisis preliminar de IA: verifica el aviso oficial y su efecto jurídico antes de publicar.",publishUpdate:"Publicar actualización verificada",titleEn:"Título (inglés)",titleEs:"Título (español)",titleVi:"Título (vietnamita)",summaryEn:"Resumen (inglés)",summaryEs:"Resumen (español)",summaryVi:"Resumen (vietnamita)",publishedDate:"Fecha del anuncio",effectiveDate:"Fecha de entrada en vigor",publishRequired:"Completa los tres títulos y resúmenes antes de publicar.",published:"Actualización legal revisada y publicada.",dismissFalse:"Descartar falso positivo de IA",discoveryTitle:"Descubrimiento mundial de fuentes oficiales",discoveryIntro:"Los resultados de búsqueda no son fuentes verificadas. Confirma la URL exacta en otra página oficial del gobierno antes de aprobarla.",discoveryRun:"Ejecutar la próxima búsqueda regional",discoveryMissingKey:"Búsqueda inactiva: falta BRAVE_SEARCH_API_KEY en los secretos de Cloudflare Worker.",discoveryNone:"No hay candidatos descubiertos pendientes de revisión.",discoveryApprove:"Aprobar fuente verificada",discoveryDismiss:"Descartar candidato",discoveryConfirm:"Confirma que abriste el candidato y verificaste esta URL exacta desde otra página oficial del gobierno.",discoveryCountry:"Código ISO del país",discoveryJurisdiction:"Código de jurisdicción",discoveryAgency:"Autoridad gubernamental",discoveryTopic:"Tema de la fuente",discoveryVerification:"URL oficial independiente de verificación",discoveryInterval:"Intervalo de revisión (horas)",discoveryDone:"Candidato revisado.",discoveryError:"No se pudo revisar el candidato.",coverageTitle:"Cobertura verificada de inteligencia de visas",coverageLoading:"Cargando cobertura verificada…",coverageRules:"Reglas de visa verificadas",coverageRoutes:"Rutas de solicitud verificadas",coverageOffices:"Oficinas consulares verificadas",coverageSources:"Referencias de fuentes oficiales",coverageCountries:"Países en el inventario global",coverageCountriesWithSources:"Países con referencias",coverageNoSources:"Sin registros de fuentes",coverageGapCount:"Países con temas sin verificar",coverageNotEvidence:"Las referencias no son decisiones de visa ni procedimientos verificados.",coverageByCountry:"Referencias oficiales por país",coverageTopics:"Cobertura de fuentes verificadas por tema",coverageGaps:"Temas sin fuentes verificadas",coverageNoGaps:"Todos los temas requeridos tienen al menos una fuente verificada.",coverageMissing:"Faltan",coverageUnitSources:"fuentes",coverageUnitVerified:"verificadas",coverageUnitTotal:"total",coverageUnitNeedsReview:"requieren revisión",discoveryLastSearch:"Última búsqueda",discoveryNoProviderError:"Sin errores del proveedor",discoveryNotRun:"La búsqueda aún no se ha ejecutado.",aiTriage:"Análisis de IA",aiUnknown:"desconocido",aiPending:"pendiente",aiVerifyManually:"verificar manualmente.",topicVisa:"Visas",topicImmigration:"Inmigración",topicBorder:"Entrada fronteriza",topicConsular:"Directorio consular",topicFees:"Tasas",topicProcessing:"Tiempos de tramitación"},
vi:{title:"Nguồn di trú và du lịch chính thức",intro:"Quản lý nguồn chính thức về di trú, visa, biên giới, lãnh sự và an toàn du lịch. Chỉ quản trị viên mới được thay đổi. Chỉ đánh dấu Đã xác minh sau khi kiểm tra URL chính thức, nội dung hiện tại và đúng phạm vi áp dụng.",load:"Tải danh sách nguồn chính thức",loading:"Đang tải danh bạ nguồn…",login:"Cần đăng nhập bằng tài khoản quản trị viên để xem hoặc quản lý danh bạ.",error:"Không tải được danh bạ. Hãy kiểm tra quyền quản trị viên và cấu hình Cloudflare D1.",none:"Chưa có nguồn di trú hoặc du lịch chính thức nào được đăng ký.",verified:"Đã xác minh",recheck:"Cần kiểm tra lại",inactive:"Ngừng sử dụng",lastVerified:"Xác minh gần nhất",lastChecked:"Theo dõi gần nhất",http:"HTTP",audience:"Đối tượng áp dụng",saveVerified:"Đánh dấu đã xác minh",saveRecheck:"Cần kiểm tra lại",retire:"Ngừng sử dụng nguồn",confirmVerified:"Xác nhận bạn đã kiểm tra URL chính thức, nội dung hiện tại và đúng đối tượng/phạm vi trước khi đánh dấu Đã xác minh.",confirmRetire:"Ngừng sử dụng nguồn này? Liên kết sẽ bị tắt trong danh bạ công khai.",saved:"Đã cập nhật trạng thái nguồn.",failed:"Không cập nhật được. Hãy kiểm tra quyền quản trị viên và thử lại.",monitor:"Chu kỳ theo dõi",source:"Nguồn chính thức",changes:"Thay đổi nguồn được phát hiện",noChanges:"Không có thay đổi nguồn nào đang chờ rà soát.",reviewChange:"Đánh dấu đã rà soát — không thay đổi đáng kể",confirmDismiss:"Xác nhận bạn đã kiểm tra trang chính thức và không thấy thay đổi đáng kể. Nếu hướng dẫn đã thay đổi, không loại bỏ thông báo; hãy giữ mục này chờ cập nhật nội dung.",dismissed:"Đã đánh dấu thay đổi là rà soát xong. Nội dung công khai không tự thay đổi.",changeNote:"Trang web thay đổi không đồng nghĩa luật hoặc cảnh báo du lịch tự động thay đổi. Hãy kiểm tra trang chính thức và đối tượng áp dụng trước khi xử lý.",aiTitle:"Các thay đổi luật di trú do AI phát hiện",aiNone:"Không có thay đổi luật di trú nào đang chờ AI rà soát.",aiStatus:"Phân tích AI",aiSummary:"Đánh giá của AI",aiConfidence:"Mức độ tin cậy",aiEffective:"Ngày hiệu lực có thể có",aiQuotes:"Trích dẫn bằng chứng",aiNotReady:"AI chưa phân tích được hoặc đang chờ xử lý. Hãy kiểm tra thủ công nguồn chính thức.",aiCaution:"Đây chỉ là phân tích sơ bộ của AI — phải xác minh thông báo chính thức và hiệu lực pháp lý trước khi công bố.",publishUpdate:"Công bố cập nhật đã được xác minh",titleEn:"Tiêu đề (tiếng Anh)",titleEs:"Tiêu đề (tiếng Tây Ban Nha)",titleVi:"Tiêu đề (tiếng Việt)",summaryEn:"Tóm tắt (tiếng Anh)",summaryEs:"Tóm tắt (tiếng Tây Ban Nha)",summaryVi:"Tóm tắt (tiếng Việt)",publishedDate:"Ngày thông báo",effectiveDate:"Ngày có hiệu lực",publishRequired:"Hãy điền đủ tiêu đề và tóm tắt bằng cả ba ngôn ngữ trước khi công bố.",published:"Đã công bố cập nhật pháp luật sau khi xác minh.",dismissFalse:"Loại bỏ cảnh báo AI sai",discoveryTitle:"Tìm kiếm nguồn chính thức toàn cầu",discoveryIntro:"Kết quả tìm kiếm chưa phải nguồn đã xác minh. Phải đối chiếu đúng URL trên một trang chính phủ chính thức khác trước khi phê duyệt.",discoveryRun:"Chạy tìm kiếm khu vực tiếp theo",discoveryMissingKey:"Tìm kiếm chưa hoạt động: chưa cấu hình BRAVE_SEARCH_API_KEY trong Cloudflare Worker Secrets.",discoveryNone:"Không có nguồn mới nào đang chờ rà soát.",discoveryApprove:"Phê duyệt nguồn đã xác minh",discoveryDismiss:"Loại bỏ nguồn đề xuất",discoveryConfirm:"Xác nhận bạn đã mở nguồn đề xuất và xác minh chính xác URL này từ một trang chính phủ chính thức khác.",discoveryCountry:"Mã quốc gia ISO",discoveryJurisdiction:"Mã phạm vi pháp lý",discoveryAgency:"Cơ quan nhà nước",discoveryTopic:"Chủ đề nguồn",discoveryVerification:"URL chính phủ chính thức dùng để đối chiếu",discoveryInterval:"Chu kỳ kiểm tra (giờ)",discoveryDone:"Đã rà soát nguồn đề xuất.",discoveryError:"Không thể rà soát nguồn đề xuất.",coverageTitle:"Phạm vi dữ liệu visa đã xác minh",coverageLoading:"Đang tải phạm vi dữ liệu đã xác minh…",coverageRules:"Quy tắc visa đã xác minh",coverageRoutes:"Quy trình nộp hồ sơ đã xác minh",coverageOffices:"Văn phòng lãnh sự đã xác minh",coverageSources:"Nguồn chính thức trong danh mục",coverageCountries:"Quốc gia trong danh mục toàn cầu",coverageCountriesWithSources:"Quốc gia có nguồn tham chiếu",coverageNoSources:"Chưa có bản ghi nguồn",coverageGapCount:"Quốc gia còn chủ đề chưa xác minh",coverageNotEvidence:"Nguồn tham khảo không phải quyết định visa hoặc quy trình nộp hồ sơ đã xác minh.",coverageByCountry:"Nguồn chính thức theo quốc gia",coverageTopics:"Nguồn đã xác minh theo từng chủ đề",coverageGaps:"Chủ đề còn thiếu nguồn đã xác minh",coverageNoGaps:"Tất cả chủ đề bắt buộc đều có ít nhất một nguồn đã xác minh.",coverageMissing:"Còn thiếu",coverageUnitSources:"nguồn",coverageUnitVerified:"đã xác minh",coverageUnitTotal:"tổng cộng",coverageUnitNeedsReview:"cần rà soát",discoveryLastSearch:"Lần tìm kiếm gần nhất",discoveryNoProviderError:"Nhà cung cấp không báo lỗi",discoveryNotRun:"Chưa chạy tìm kiếm.",aiTriage:"Phân tích sơ bộ bằng AI",aiUnknown:"chưa xác định",aiPending:"đang chờ",aiVerifyManually:"cần xác minh thủ công.",topicVisa:"Thị thực",topicImmigration:"Di trú",topicBorder:"Nhập cảnh biên giới",topicConsular:"Danh bạ lãnh sự",topicFees:"Lệ phí",topicProcessing:"Thời gian xử lý"}
};
const t=()=>words[language?.value]||words.en;
function localizedCountry(code,fallback=""){
 try{const name=new Intl.DisplayNames([language?.value||"en"],{type:"region"}).of(String(code||"").toUpperCase());return name&&name!==code?name:(fallback||code||"");}catch{return fallback||code||"";}}
function topicLabel(topic){const key=({visa:"topicVisa",immigration:"topicImmigration",border_entry:"topicBorder",consular_directory:"topicConsular",fees:"topicFees",processing_times:"topicProcessing"})[String(topic||"").toLowerCase()];return key?t()[key]:String(topic||"");}
function verificationStatusText(status){return status==="verified"?t().verified:status==="inactive"?t().inactive:t().recheck;}

const section=document.createElement("section");section.id="fsg-admin-source-manager";section.className="fsg-admin-card";
section.innerHTML='<h3 id="fsg-admin-source-title"></h3><p id="fsg-admin-source-intro" class="fsg-admin-note"></p><h4 id="fsg-admin-coverage-title"></h4><p id="fsg-admin-coverage-summary" role="status" aria-live="polite"></p><div id="fsg-admin-coverage-countries"></div><button type="button" id="fsg-admin-source-load"></button><p id="fsg-admin-source-status" role="status" aria-live="polite"></p><div id="fsg-admin-source-list"></div><h4 id="fsg-admin-source-changes-title"></h4><p id="fsg-admin-source-changes-note" class="fsg-admin-note"></p><div id="fsg-admin-source-changes"></div><h4 id="fsg-admin-ai-legal-title"></h4><div id="fsg-admin-ai-legal-changes"></div><h4 id="fsg-admin-discovery-title"></h4><p id="fsg-admin-discovery-intro" class="fsg-admin-note"></p><button type="button" id="fsg-admin-discovery-run"></button><p id="fsg-admin-discovery-state" role="status" aria-live="polite"></p><div id="fsg-admin-discovery-candidates"></div><h4 id="fsg-admin-search-history-title"></h4><div id="fsg-admin-search-history"></div>';
const disclaimer=document.getElementById("fsg-admin-disclaimer");
if(disclaimer)disclaimer.insertAdjacentElement("beforebegin",section);else panel.append(section);
const style=document.createElement("style");
style.textContent="#fsg-admin-source-manager{margin:16px 0}#fsg-admin-source-manager .fsg-admin-source-row{border:1px solid #dce5f0;border-radius:10px;padding:13px;margin:10px 0;background:#fff}#fsg-admin-source-manager .fsg-admin-source-row p{font-size:12px;line-height:1.5;color:#667085}#fsg-admin-source-manager .fsg-admin-source-row a{overflow-wrap:anywhere}#fsg-admin-source-manager input{width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:8px;margin:6px 0}#fsg-admin-source-manager .fsg-admin-source-actions{display:flex;flex-wrap:wrap;gap:7px;margin-top:8px}#fsg-admin-source-manager button{margin:3px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;color:#17324f;font-weight:700;cursor:pointer}#fsg-admin-source-manager .fsg-admin-source-actions button[data-status=inactive]{color:#a12b2b}";
document.head.append(style);
function paint(){const x=t();const captureButton=document.getElementById("fsg-admin-source-capture");if(captureButton)captureButton.textContent=language?.value==="vi"?"Thu thập nội dung nguồn đến hạn":language?.value==="es"?"Capturar contenido oficial pendiente":"Capture due official source content";document.getElementById("fsg-admin-source-title").textContent=x.title;document.getElementById("fsg-admin-source-intro").textContent=x.intro;document.getElementById("fsg-admin-source-load").textContent=x.load;document.getElementById("fsg-admin-source-changes-title").textContent=x.changes;document.getElementById("fsg-admin-source-changes-note").textContent=x.changeNote;document.getElementById("fsg-admin-ai-legal-title").textContent=x.aiTitle;document.getElementById("fsg-admin-discovery-title").textContent=x.discoveryTitle;document.getElementById("fsg-admin-coverage-title").textContent=x.coverageTitle;document.getElementById("fsg-admin-discovery-intro").textContent=x.discoveryIntro;document.getElementById("fsg-admin-discovery-run").textContent=x.discoveryRun;}
function node(tag,cls,txt){const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;}
function statusLabel(x){return verificationStatusText(x);}
async function updateSource(id,status,audience,evidenceUrl,evidenceNote){
 if(status==="verified"&&!window.confirm(t().confirmVerified))return;
 if(status==="inactive"&&!window.confirm(t().confirmRetire))return;
 try{
  const r=await fetch("/api/admin/legal/sources/"+encodeURIComponent(id),{method:"PUT",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({verificationStatus:status,audience,verificationEvidenceUrl:evidenceUrl,verificationEvidenceNote:evidenceNote,confirmed:status==="verified"})});
  const data=await r.json();if(!r.ok||!data.ok)throw new Error(data.error||"update failed");
  document.getElementById("fsg-admin-source-status").textContent=t().saved;await loadSources(false);
 }catch(e){document.getElementById("fsg-admin-source-status").textContent=t().failed;}
}
let cachedSources=[],cachedChanges=[],cachedCoverage=null;
function renderCoverage(data){
 cachedCoverage=data||null;
 const summary=document.getElementById("fsg-admin-coverage-summary"),list=document.getElementById("fsg-admin-coverage-countries");
 list.textContent="";
 if(!data?.ok){summary.textContent=t().coverageLoading;return;}
 const c=data.coverage||{},g=data.globalReferenceSources||{},sync=data.globalReferenceSync||{};
 const stats=[
  [t().coverageRules,Number(c.verifiedVisaRules||0)],
  [t().coverageRoutes,Number(c.verifiedApplicationRoutes||0)],
  [t().coverageOffices,Number(c.verifiedConsularOffices||0)],
  [t().coverageSources,Number(c.monitoredSources||0)],
  [t().coverageCountriesWithSources,Number(c.countriesWithSources||0)],
  [language?.value==="vi"?"Trang nguồn chính thức đã lưu":language?.value==="es"?"Páginas oficiales capturadas":"Official source pages captured",Number(data.sourceCapture?.sourcesWithSnapshots||0)],
  [language?.value==="vi"?"Tổng bản chụp nội dung nguồn":language?.value==="es"?"Capturas de fuentes guardadas":"Captured source snapshots",Number(data.sourceCapture?.snapshots||0)],
  [language?.value==="vi"?"Nguồn chờ thu thập lần đầu":language?.value==="es"?"Fuentes pendientes de captura inicial":"Sources awaiting first capture",Number(data.sourceCapture?.sourcesAwaitingInitialCapture||0)],
  ["External reference links (not verified)",Number(g.links||0)],
  ["External reference countries (not verified)",Number(g.countries||0)],
  ["Changes awaiting review",Number(c.changesAwaitingReview||0)],
  ["Sources awaiting verification",Number(c.sourcesAwaitingVerification||0)]
 ];
 summary.textContent=stats.map(([label,value])=>label+": "+value).join(" | ")+"\n"+t().coverageNotEvidence;
 const rows=[
  ["TravelRequirements.info reference links",g.travelRequirementsLinks||0],
  ["Passport Privilege portal candidates",g.passportPrivilegeLinks||0],
  ["TravelRequirements countries",g.travelRequirementsCountries||0],
  ["Portal-catalogue countries",g.passportPrivilegeCountries||0],
  ["Reference sync destination inventory",sync.totalDestinations||0],
  ["Next sync cursor",sync.nextIndex||0],
  ["Failed sync records in current cycle",sync.cycleFailedCount||0],
  ["Last sync",sync.lastSyncAt||"Not yet synchronized"],
  ["Human-reviewed published updates",c.publishedUpdates||0]
 ];
 rows.forEach(([label,value])=>list.append(node("p","",label+": "+value)));
 list.append(node("p","","External catalogue counts are discovery/reference coverage only. They do not represent verified visa rules or confirmed application routes."));
}
function renderSources(rows){
 cachedSources=rows||[];
 const list=document.getElementById("fsg-admin-source-list");list.textContent="";
 const sources=rows||[];
 if(!sources.length){list.append(node("p","",t().none));return;}
 sources.forEach(x=>{
  const card=node("article","fsg-admin-source-row");
  card.append(node("strong","",x.title+" · "+x.country_code+" · "+x.jurisdiction));
  const link=node("a","",x.url);link.href=x.url;link.target="_blank";link.rel="noopener noreferrer";card.append(link);
  const snapshotsButton=node("button","",language?.value==="vi"?"Xem nội dung nguồn đã lưu":language?.value==="es"?"Ver contenido oficial capturado":"View captured source content");snapshotsButton.type="button";
  const snapshotsPanel=node("div","fsg-admin-source-snapshots");
  snapshotsButton.addEventListener("click",async()=>{
   snapshotsButton.disabled=true;snapshotsPanel.textContent=language?.value==="vi"?"Đang tải bản chụp nguồn…":language?.value==="es"?"Cargando capturas…":"Loading captured source excerpts…";
   try{
    const response=await fetch("/api/admin/legal/sources/"+encodeURIComponent(x.id)+"/snapshots",{headers:{Accept:"application/json"}});
    const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"snapshot unavailable");
    snapshotsPanel.textContent="";
    if(!data.snapshots?.length){snapshotsPanel.textContent=language?.value==="vi"?"Chưa có nội dung nguồn được lưu. Hãy chạy thu thập nguồn đến hạn.":language?.value==="es"?"Aún no hay contenido capturado. Ejecuta la captura de fuentes pendientes.":"No source content has been captured yet. Run the due-source capture.";return;}
    data.snapshots.forEach(snapshot=>{
     const section=node("section","fsg-admin-source-snapshot");
     section.append(node("strong","",new Date(snapshot.fetched_at).toLocaleString(language?.value||"en")+" · SHA-256 "+snapshot.content_hash));
     const excerpt=node("pre","",snapshot.content_text||"");excerpt.style.whiteSpace="pre-wrap";excerpt.style.overflowWrap="anywhere";excerpt.style.maxHeight="260px";excerpt.style.overflow="auto";excerpt.style.padding="10px";excerpt.style.background="#f8fafc";excerpt.style.border="1px solid #e2e8f0";excerpt.style.borderRadius="8px";section.append(excerpt);snapshotsPanel.append(section);
    });
   }catch(error){snapshotsPanel.textContent=language?.value==="vi"?"Không tải được nội dung nguồn đã lưu.":language?.value==="es"?"No se pudo cargar el contenido capturado.":"Could not load captured source content.";}
   finally{snapshotsButton.disabled=false;}
  });
  card.append(snapshotsButton,snapshotsPanel);
  card.append(node("p","",x.agency+" · "+x.topic+" · "+statusLabel(x.verification_status)+(x.active===0?" · "+t().inactive:"")));
  card.append(node("p","",t().lastVerified+": "+(x.last_verified_at||"—")+" · "+t().lastChecked+": "+(x.last_checked_at||"—")+" · "+t().http+": "+(x.last_http_status||"—")+" · "+t().monitor+": "+x.check_interval_hours+" h"));
  if(x.last_error)card.append(node("p","",x.last_error));
  const label=node("label","",t().audience);card.append(label);
  const audience=node("input","");audience.type="text";audience.maxLength=500;audience.value=x.audience||"";audience.setAttribute("aria-label",t().audience);card.append(audience);
  const evidenceLabel=node("label","",language?.value==="vi"?"URL bằng chứng chính thức độc lập":language?.value==="es"?"URL oficial independiente de evidencia":"Independent official evidence URL");card.append(evidenceLabel);
  if(x.verification_checked_at){const reviewedLabel=language?.value==="vi"?"Đã rà soát bằng chứng":language?.value==="es"?"Evidencia revisada":"Evidence reviewed";card.append(node("p","",reviewedLabel+": "+x.verification_checked_at+" · "+(x.verification_checked_by||"—")));}
  const evidenceUrl=node("input","");evidenceUrl.type="url";evidenceUrl.value=x.verification_evidence_url||"";evidenceUrl.required=true;evidenceUrl.placeholder="https://www.gov.example/official-guidance";evidenceUrl.setAttribute("aria-label",evidenceLabel.textContent);card.append(evidenceUrl);
  const noteLabel=node("label","",language?.value==="vi"?"Ghi chú rà soát thực chất (ít nhất 20 ký tự)":language?.value==="es"?"Nota sustantiva de revisión (mínimo 20 caracteres)":"Substantive review note (at least 20 characters)");card.append(noteLabel);
  const evidenceNote=document.createElement("textarea");evidenceNote.value=x.verification_evidence_note||"";evidenceNote.required=true;evidenceNote.minLength=20;evidenceNote.maxLength=1200;evidenceNote.rows=3;evidenceNote.style.width="100%";evidenceNote.placeholder=language?.value==="vi"?"Nêu rõ nội dung, đối tượng áp dụng và phạm vi pháp lý đã đối chiếu.":language?.value==="es"?"Describe el contenido, público y jurisdicción revisados.":"Describe the current content, audience and jurisdiction reviewed.";evidenceNote.setAttribute("aria-label",noteLabel.textContent);card.append(evidenceNote);
  const actions=node("div","fsg-admin-source-actions");
  [["verified",t().saveVerified],["needs_recheck",t().saveRecheck],["inactive",t().retire]].forEach(([status,labelText])=>{
   const b=node("button","",labelText);b.type="button";b.dataset.status=status;b.addEventListener("click",()=>updateSource(x.id,status,audience.value,evidenceUrl.value,evidenceNote.value));actions.append(b);
  });
  card.append(actions);list.append(card);
 });
}
function renderChanges(rows){
 cachedChanges=rows||[];
 const list=document.getElementById("fsg-admin-source-changes");list.textContent="";
 const safetyChanges=(rows||[]).filter(change=>String(change.topic||"").startsWith("travel_safety_"));
 const legalChanges=(rows||[]).filter(change=>!String(change.topic||"").startsWith("travel_safety_"));
 if(!safetyChanges.length)list.append(node("p","",t().noChanges));
 safetyChanges.forEach(change=>{
  const card=node("article","fsg-admin-source-row");
  card.append(node("strong","",change.source_title+" · "+change.country_code+" · "+change.jurisdiction));
  const link=node("a","",change.source_url);link.href=change.source_url;link.target="_blank";link.rel="noopener noreferrer";card.append(link);
  card.append(node("p","",change.topic+" · "+(change.detected_at||"")+" · "+t().http+": "+(change.http_status||"—")));
  const b=node("button","",t().reviewChange);b.type="button";b.addEventListener("click",()=>reviewChange(change.id));card.append(b);list.append(card);
 });
 const aiList=document.getElementById("fsg-admin-ai-legal-changes");aiList.textContent="";
 if(!legalChanges.length)aiList.append(node("p","",t().aiNone));
 legalChanges.forEach(change=>{
  const card=node("article","fsg-admin-source-row");
  card.append(node("strong","",change.source_title+" · "+change.country_code+" · "+change.jurisdiction));
  const link=node("a","",change.source_url);link.href=change.source_url;link.target="_blank";link.rel="noopener noreferrer";card.append(link);
  card.append(node("p","",change.topic+" · "+(change.detected_at||"")+" · "+t().aiStatus+": "+(change.ai_status||"not_run")+" · "+(change.ai_model||"")));
  let analysis=null;try{analysis=change.ai_analysis_json?JSON.parse(change.ai_analysis_json):null;}catch{}
  if(analysis){
   card.append(node("p","",t().aiSummary+": "+(analysis.headline||"")+(analysis.summary?" — "+analysis.summary:"")));
   card.append(node("p","",t().aiConfidence+": "+(analysis.confidence||"low")+" · "+t().aiEffective+": "+(analysis.effective_date||"—")));
   (analysis.evidence_quotes||[]).slice(0,3).forEach(q=>card.append(node("blockquote","",String(q).slice(0,240))));
   card.append(node("p","",t().aiCaution));
  }else card.append(node("p","",t().aiNotReady));
  const publishForm=node("form","fsg-admin-legal-publish");
  const addField=(name,label,type,value)=>{
   const wrap=node("label","",label);
   const field=type==="textarea"?document.createElement("textarea"):document.createElement("input");
   field.name=name;field.required=type!=="date";field.maxLength=type==="textarea"?900:180;
   if(type==="date")field.type="date";
   if(type==="textarea")field.rows=3;else if(type!=="date")field.type="text";
   field.value=value||"";field.style.display="block";field.style.width="100%";field.style.boxSizing="border-box";field.style.margin="5px 0 10px";field.style.padding="9px";field.style.border="1px solid #cbd5e1";field.style.borderRadius="8px";
   wrap.append(field);publishForm.append(wrap);
  };
  addField("titleEn",t().titleEn,"text",analysis?.headline||"");
  addField("titleEs",t().titleEs,"text","");
  addField("titleVi",t().titleVi,"text","");
  addField("summaryEn",t().summaryEn,"textarea",analysis?.summary||"");
  addField("summaryEs",t().summaryEs,"textarea","");
  addField("summaryVi",t().summaryVi,"textarea","");
  addField("publishedAt",t().publishedDate,"date",analysis?.published_date||"");
  addField("effectiveAt",t().effectiveDate,"date",analysis?.effective_date||"");
  const publishButton=node("button","",t().publishUpdate);publishButton.type="submit";publishForm.append(publishButton);
  publishForm.addEventListener("submit",event=>{event.preventDefault();publishLegalChange(change.id,publishForm);});
  card.append(publishForm);
  if(analysis?.material_change===false){const dismiss=node("button","",t().dismissFalse);dismiss.type="button";dismiss.addEventListener("click",()=>reviewChange(change.id));card.append(dismiss);}
  aiList.append(card);
 });
}
let cachedCandidates=[],cachedDiscoveryConfigured=false;
function renderDiscovery(data){
 cachedDiscoveryConfigured=!!data?.configured;
 cachedCandidates=(data?.candidates||[]).filter(candidate=>candidate.review_status==="needs_review");
 const state=document.getElementById("fsg-admin-discovery-state"),list=document.getElementById("fsg-admin-discovery-candidates"),run=document.getElementById("fsg-admin-discovery-run");
 list.textContent="";
 run.disabled=!data?.configured;
 const discoveryState=data?.state||{},newsState=data?.newsState||{};const lastSuccess=discoveryState.last_success_at?new Date(discoveryState.last_success_at).toLocaleString(language?.value||"en"):"—";const nextAttempt=discoveryState.next_attempt_at?new Date(discoveryState.next_attempt_at).toLocaleString(language?.value||"en"):"—";const newsSuccess=newsState.last_success_at?new Date(newsState.last_success_at).toLocaleString(language?.value||"en"):"—";const newsRetry=newsState.next_attempt_at?new Date(newsState.next_attempt_at).toLocaleString(language?.value||"en"):"—";const historyTitle=document.getElementById("fsg-admin-search-history-title"),historyList=document.getElementById("fsg-admin-search-history");
 historyTitle.textContent=language?.value==="vi"?"Lịch sử tìm kiếm toàn cầu":language?.value==="es"?"Historial de búsqueda global":"Global search history";
 historyList.textContent="";
 for(const item of data?.searchHistory||[]){
  const historyCard=node("article","fsg-admin-source-row");
  historyCard.append(node("strong","",item.query_text||""));
  historyCard.append(node("p","",(item.topic||"")+" · "+(item.provider||"")+" · "+(item.status||"")+" · "+Number(item.result_count||0)+" results · "+new Date(item.searched_at).toLocaleString(language?.value||"en")));
  historyList.append(historyCard);
 }
 state.textContent=!data?.configured?t().discoveryMissingKey:(discoveryState.last_run_at?t().discoveryLastSearch+": "+new Date(discoveryState.last_run_at).toLocaleString(language?.value||"en")+" · Visa source success: "+lastSuccess+" · Next: "+nextAttempt+" · Failures: "+Number(discoveryState.consecutive_failures||0)+" · News success: "+newsSuccess+" · News next: "+newsRetry+" · News failures: "+Number(newsState.consecutive_failures||0)+" · "+(discoveryState.last_error||newsState.last_error||t().discoveryNoProviderError):t().discoveryNotRun);
 if(!cachedCandidates.length){list.append(node("p","",t().discoveryNone));return;}
 cachedCandidates.forEach(candidate=>{
  const card=node("article","fsg-admin-source-row");
  card.append(node("strong","",candidate.title+" · "+candidate.region+" · "+candidate.domain));
  const link=node("a","",candidate.url);link.href=candidate.url;link.target="_blank";link.rel="noopener noreferrer";card.append(link);
  card.append(node("p","",candidate.snippet||""));
  const ai=candidate.ai_analysis||null;
  if(ai)card.append(node("p","", t().aiTriage+": "+(ai.official_likelihood||t().aiUnknown)+" · "+(ai.authority_name||"")+" · "+(ai.country_code||"")+" · "+(ai.topic||"")+" — "+(ai.reason||"")));
  else card.append(node("p","", t().aiTriage+": "+(candidate.ai_status||t().aiPending)+" — "+t().aiVerifyManually));
  const form=node("form","fsg-admin-discovery-form");
  const field=(name,label,type="text",value="")=>{
   const wrap=node("label","",label),input=type==="select"?document.createElement("select"):document.createElement("input");
   input.name=name;input.required=true;input.style.display="block";input.style.width="100%";input.style.boxSizing="border-box";input.style.margin="5px 0 10px";input.style.padding="9px";input.style.border="1px solid #cbd5e1";input.style.borderRadius="8px";
   if(type==="select"){[["visa",t().topicVisa],["immigration",t().topicImmigration],["border_entry",t().topicBorder],["consular_directory",t().topicConsular],["fees",t().topicFees],["processing_times",t().topicProcessing]].forEach(([v,l])=>{const option=document.createElement("option");option.value=v;option.textContent=l;input.append(option);});}
   else {input.type=type;input.value=value;if(type==="number"){input.min="6";input.max="168";input.step="1";}}
   wrap.append(input);form.append(wrap);return input;
  };
  const country=field("countryCode",t().discoveryCountry,"text",ai?.country_code||"");country.maxLength=2;
  const jurisdiction=field("jurisdiction",t().discoveryJurisdiction,"text",ai?.country_code?ai.country_code+"-NATIONAL":"");jurisdiction.maxLength=80;
  field("agency",t().discoveryAgency,"text",ai?.authority_name||"");
  const topic=field("topic",t().discoveryTopic,"select");topic.value=["visa","immigration","border_entry","consular_directory","fees","processing_times"].includes(ai?.topic)?ai.topic:"visa";
  field("verificationUrl",t().discoveryVerification,"url","");
  field("checkIntervalHours",t().discoveryInterval,"number","24");
  const approve=node("button","",t().discoveryApprove);approve.type="submit";form.append(approve);
  form.addEventListener("submit",event=>{
   event.preventDefault();
   if(!window.confirm(t().discoveryConfirm))return;
   const value=name=>String(form.elements.namedItem(name)?.value||"").trim();
   reviewSourceCandidate(candidate.id,{decision:"approve",confirmed:true,countryCode:value("countryCode"),jurisdiction:value("jurisdiction"),agency:value("agency"),topic:value("topic"),verificationUrl:value("verificationUrl"),checkIntervalHours:Number(value("checkIntervalHours"))});
  });
  const dismiss=node("button","",t().discoveryDismiss);dismiss.type="button";dismiss.addEventListener("click",()=>reviewSourceCandidate(candidate.id,{decision:"dismiss"}));
  card.append(form,dismiss);list.append(card);
 });
}
async function reviewSourceCandidate(candidateId,payload){
 try{
  const r=await fetch("/api/admin/legal/source-candidates/review",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({candidateId,...payload})});
  const data=await r.json();if(!r.ok||!data.ok)throw new Error(data.error||"review failed");
  document.getElementById("fsg-admin-source-status").textContent=t().discoveryDone;await loadSources(false);
 }catch(e){document.getElementById("fsg-admin-source-status").textContent=t().discoveryError;}
}
async function runDiscovery(){
 const status=document.getElementById("fsg-admin-discovery-state");
 status.textContent=t().loading;
 try{
  const r=await fetch("/api/admin/legal/discover",{method:"POST",headers:{"Accept":"application/json"}});
  const data=await r.json();if(!r.ok||!data.ok)throw new Error(data.error||"search failed");
  status.textContent=data.queried?(data.region||"Search")+": "+data.added+" new candidates":(data.reason||"Search skipped");
  await loadSources(false);
 }catch(e){status.textContent=t().discoveryError;}
}
async function publishLegalChange(id,form){
 const value=name=>String(form.elements.namedItem(name)?.value||"").trim();
 const title={en:value("titleEn"),es:value("titleEs"),vi:value("titleVi")};
 const summary={en:value("summaryEn"),es:value("summaryEs"),vi:value("summaryVi")};
 if(Object.values(title).some(x=>!x)||Object.values(summary).some(x=>!x)){document.getElementById("fsg-admin-source-status").textContent=t().publishRequired;return;}
 try{
  const r=await fetch("/api/admin/legal/changes/review",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({changeId:id,decision:"publish",title,summary,publishedAt:value("publishedAt")||null,effectiveAt:value("effectiveAt")||null})});
  const data=await r.json();if(!r.ok||!data.ok)throw new Error("publish failed");
  document.getElementById("fsg-admin-source-status").textContent=t().published;await loadSources(false);
 }catch(e){document.getElementById("fsg-admin-source-status").textContent=t().failed;}
}
async function reviewChange(id){
 if(!window.confirm(t().confirmDismiss))return;
 try{
  const r=await fetch("/api/admin/legal/changes/review",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({changeId:id,decision:"dismiss"})});
  const data=await r.json();if(!r.ok||!data.ok)throw new Error("review failed");
  document.getElementById("fsg-admin-source-status").textContent=t().dismissed;await loadSources(false);
 }catch(e){document.getElementById("fsg-admin-source-status").textContent=t().failed;}
}
async function captureOfficialSources(){
 const button=document.getElementById("fsg-admin-source-capture"),status=document.getElementById("fsg-admin-source-status");
 button.disabled=true;status.textContent=language?.value==="vi"?"Đang thu thập tối đa 60 nguồn đến hạn…":language?.value==="es"?"Capturando hasta 60 fuentes pendientes…":"Capturing up to 60 due official sources…";
 try{
  const response=await fetch("/api/admin/legal/check",{method:"POST",headers:{Accept:"application/json"}});
  const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"source capture failed");
  await loadSources(false);
  status.textContent=language?.value==="vi"?`Đã kiểm tra ${Number(data.checked||0)} nguồn; lưu ${Number(data.captured||0)} bản chụp; lỗi ${Number(data.errors||0)}.`:language?.value==="es"?`Revisadas ${Number(data.checked||0)} fuentes; capturadas ${Number(data.captured||0)} páginas; errores ${Number(data.errors||0)}.`:`Checked ${Number(data.checked||0)} sources; captured ${Number(data.captured||0)} pages; errors ${Number(data.errors||0)}.`;
 }catch(error){status.textContent=language?.value==="vi"?"Không thể thu thập nguồn. Hãy kiểm tra quyền quản trị viên.":"Could not capture official sources. Check administrator access.";}
 finally{button.disabled=false;}
}
async function loadSources(showLoading=true){
 const status=document.getElementById("fsg-admin-source-status"),list=document.getElementById("fsg-admin-source-list");
 if(showLoading)status.textContent=t().loading;
 try{
  const me=await fetch("/api/auth/me",{headers:{Accept:"application/json"}});
  if(!me.ok)throw new Error("auth unavailable");
  const auth=await me.json();
  if(!["admin","super_admin"].includes(auth.user?.role)){status.textContent=t().login;list.textContent="";return;}
  const [response,changesResponse,candidatesResponse,coverageResponse]=await Promise.all([fetch("/api/admin/legal/sources",{headers:{Accept:"application/json"}}),fetch("/api/admin/legal/changes",{headers:{Accept:"application/json"}}),fetch("/api/admin/legal/source-candidates",{headers:{Accept:"application/json"}}),fetch("/api/legal/coverage",{headers:{Accept:"application/json"}})]);
  if(!response.ok||!changesResponse.ok||!candidatesResponse.ok||!coverageResponse.ok)throw new Error("registry unavailable");
  const [data,changes,candidates,coverage]=await Promise.all([response.json(),changesResponse.json(),candidatesResponse.json(),coverageResponse.json()]);renderSources(data.sources||[]);renderChanges(changes.changes||[]);renderDiscovery(candidates);renderCoverage(coverage);status.textContent="";
 }catch(e){status.textContent=t().error;list.textContent="";}
}
const sourceCaptureButton=document.createElement("button");sourceCaptureButton.id="fsg-admin-source-capture";sourceCaptureButton.type="button";sourceCaptureButton.style.marginLeft="8px";document.getElementById("fsg-admin-source-load").insertAdjacentElement("afterend",sourceCaptureButton);
document.getElementById("fsg-admin-source-capture").addEventListener("click",captureOfficialSources);
document.getElementById("fsg-admin-source-load").addEventListener("click",()=>loadSources(true));
document.getElementById("fsg-admin-discovery-run").addEventListener("click",runDiscovery);
function refreshLanguage(){paint();if(cachedSources.length)renderSources(cachedSources);if(cachedChanges.length)renderChanges(cachedChanges);if(cachedCandidates.length||cachedDiscoveryConfigured)renderDiscovery({configured:cachedDiscoveryConfigured,candidates:cachedCandidates});if(cachedCoverage)renderCoverage(cachedCoverage);}
language?.addEventListener("change",refreshLanguage);
window.addEventListener("fsg:language-changed",refreshLanguage);
paint();
})();