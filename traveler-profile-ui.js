(() => {
  const $ = id => document.getElementById(id);
  const COPY = {
    en: {
      title:"Traveler Profile", intro:"Save your passport, citizenship and visa/residence documents once. Storage is encrypted; AI sharing is a separate opt-in. No passport numbers or document images are collected.",
      signIn:"Sign in to load or save your profile.", loading:"Loading your encrypted profile…", none:"No saved profile yet. Complete the fields and consent to store it.", loaded:"Encrypted profile loaded. Review it before applying it to a visa check.",
      nationality:"Passport nationality", passportType:"Passport type", passportExpiry:"Passport expiry date", passportTypes:{ordinary:"Ordinary",diplomatic:"Diplomatic",official:"Official / Service",refugee:"Refugee travel document",other:"Other"}, residence:"Country of legal residence", additional:"Additional nationalities (select all that apply)",
      docsTitle:"Visas and residence documents", docsIntro:"Add Green Cards, permanent residence, permits and valid visas. You can store up to 10 documents.",
      add:"Add document", remove:"Remove", store:"I consent to encrypt and store this traveler profile in my account.", share:"I explicitly allow FLYSMARTGLOBAL AI chat to use this saved profile for travel and visa assistance.",
      save:"Save encrypted profile", use:"Use saved profile in Visa Check", revoke:"Revoke AI sharing", delete:"Delete profile",
      saved:"Profile saved securely.", shareOn:"AI sharing enabled. Your saved profile may now be used in AI chat.", shareOff:"AI sharing revoked. Your profile remains stored.", deleted:"Saved profile deleted.",
      applied:"Blank Visa Check fields were filled from your profile. Review every field and document before submitting.",
      saveConsent:"Please confirm consent to store this encrypted profile.", expiryRequired:"Enter an expiry date for this document, unless it is permanent residence or another non-expiring document.", noProfile:"Save a profile before using it in Visa Check.", error:"Profile service is unavailable. You can still complete the Visa Check manually.",
      type:"Document type", issuer:"Issuing country", expiry:"Expiry date", issued:"Issue date", category:"Visa category", detail:"Category details", status:"Document status", entryCount:"Entry count", entriesAllowed:"Entries allowed", entriesUsed:"Entries used",
      types:{visa:"Visa",residence_permit:"Residence permit",permanent_residence:"Permanent residence / Green Card / PR",temporary_residence:"Temporary residence",work_permit:"Work permit",student_permit:"Student permit",other:"Other"},
      categories:{tourism:"Tourism",business:"Business",work:"Work",study:"Study",transit:"Transit",family:"Family",immigration:"Immigration / permanent residence",other:"Other"},
      statuses:{unknown:"Unknown",valid:"Valid",expired:"Expired",pending:"Pending",revoked:"Revoked",refused:"Refused",suspended:"Suspended",lost:"Lost"},
      entryCounts:{unknown:"Unknown",single:"Single entry",multiple:"Multiple entry"}
    },
    es: {
      title:"Perfil del viajero", intro:"Guarda una vez tu pasaporte, nacionalidades y visas/permisos. El almacenamiento está cifrado; compartir con IA es opcional. No recopilamos números de pasaporte ni imágenes de documentos.",
      signIn:"Inicia sesión para cargar o guardar tu perfil.", loading:"Cargando tu perfil cifrado…", none:"Aún no hay perfil guardado. Completa los campos y acepta el almacenamiento.", loaded:"Perfil cifrado cargado. Revísalo antes de usarlo en una consulta de visa.",
      nationality:"Nacionalidad del pasaporte", passportType:"Tipo de pasaporte", passportExpiry:"Fecha de vencimiento del pasaporte", passportTypes:{ordinary:"Ordinario",diplomatic:"Diplomático",official:"Oficial / servicio",refugee:"Documento de viaje para refugiados",other:"Otro"}, residence:"País de residencia legal", additional:"Nacionalidades adicionales (selecciona todas)",
      docsTitle:"Visas y documentos de residencia", docsIntro:"Añade Green Cards, residencia permanente, permisos y visas vigentes. Puedes guardar hasta 10 documentos.",
      add:"Añadir documento", remove:"Eliminar", store:"Acepto cifrar y guardar este perfil de viajero en mi cuenta.", share:"Autorizo expresamente que el chat de IA de FLYSMARTGLOBAL use este perfil para asistencia de viajes y visas.",
      save:"Guardar perfil cifrado", use:"Usar perfil en la consulta de visa", revoke:"Revocar uso por IA", delete:"Eliminar perfil",
      saved:"Perfil guardado de forma segura.", shareOn:"Uso por IA activado. El perfil podrá utilizarse en el chat de IA.", shareOff:"Uso por IA revocado. El perfil sigue guardado.", deleted:"Perfil guardado eliminado.",
      applied:"Se completaron los campos vacíos de la consulta de visa. Revisa todos los campos y documentos antes de enviar.",
      saveConsent:"Confirma tu consentimiento para guardar este perfil cifrado.", expiryRequired:"Introduce la fecha de vencimiento, salvo para residencia permanente u otro documento sin vencimiento.", noProfile:"Guarda un perfil antes de usarlo en la consulta de visa.", error:"El servicio de perfil no está disponible. Puedes completar la consulta manualmente.",
      type:"Tipo de documento", issuer:"País emisor", expiry:"Fecha de vencimiento", issued:"Fecha de emisión", category:"Categoría de visa", detail:"Detalles de categoría", status:"Estado del documento", entryCount:"Número de entradas", entriesAllowed:"Entradas permitidas", entriesUsed:"Entradas utilizadas",
      types:{visa:"Visa",residence_permit:"Permiso de residencia",permanent_residence:"Residencia permanente / Green Card / PR",temporary_residence:"Residencia temporal",work_permit:"Permiso de trabajo",student_permit:"Permiso de estudios",other:"Otro"},
      categories:{tourism:"Turismo",business:"Negocios",work:"Trabajo",study:"Estudios",transit:"Tránsito",family:"Familia",immigration:"Inmigración / residencia permanente",other:"Otro"},
      statuses:{unknown:"Desconocido",valid:"Vigente",expired:"Vencido",pending:"Pendiente",revoked:"Revocado",refused:"Rechazado",suspended:"Suspendido",lost:"Perdido"},
      entryCounts:{unknown:"Desconocido",single:"Una entrada",multiple:"Múltiples entradas"}
    },
    vi: {
      title:"Hồ sơ khách du lịch", intro:"Lưu thông tin hộ chiếu, quốc tịch và visa/giấy phép cư trú một lần. Dữ liệu được mã hóa; chia sẻ với AI là lựa chọn riêng. Không thu thập số hộ chiếu hoặc ảnh giấy tờ.",
      signIn:"Đăng nhập để tải hoặc lưu hồ sơ.", loading:"Đang tải hồ sơ đã mã hóa…", none:"Chưa có hồ sơ. Hãy điền thông tin và đồng ý lưu trữ.", loaded:"Đã tải hồ sơ mã hóa. Hãy kiểm tra trước khi áp dụng vào kiểm tra visa.",
      nationality:"Quốc tịch hộ chiếu", passportType:"Loại hộ chiếu", passportExpiry:"Ngày hết hạn hộ chiếu", passportTypes:{ordinary:"Phổ thông",diplomatic:"Ngoại giao",official:"Công vụ",refugee:"Giấy thông hành người tị nạn",other:"Khác"}, residence:"Quốc gia cư trú hợp pháp", additional:"Quốc tịch bổ sung (chọn tất cả)",
      docsTitle:"Visa và giấy tờ cư trú", docsIntro:"Thêm thẻ xanh, thường trú nhân, giấy phép và visa còn hiệu lực. Có thể lưu tối đa 10 giấy tờ.",
      add:"Thêm giấy tờ", remove:"Xóa", store:"Tôi đồng ý mã hóa và lưu hồ sơ khách du lịch này trong tài khoản.", share:"Tôi đồng ý rõ ràng cho phép AI FLYSMARTGLOBAL sử dụng hồ sơ đã lưu để hỗ trợ du lịch và visa.",
      save:"Lưu hồ sơ mã hóa", use:"Dùng hồ sơ cho kiểm tra Visa", revoke:"Thu hồi quyền chia sẻ AI", delete:"Xóa hồ sơ",
      saved:"Đã lưu hồ sơ an toàn.", shareOn:"Đã bật chia sẻ AI. Hồ sơ có thể được dùng trong AI chat.", shareOff:"Đã thu hồi chia sẻ AI. Hồ sơ vẫn được lưu.", deleted:"Đã xóa hồ sơ đã lưu.",
      applied:"Đã điền các trường còn trống trong Visa Check. Hãy kiểm tra mọi trường và giấy tờ trước khi gửi.",
      saveConsent:"Vui lòng xác nhận đồng ý lưu hồ sơ mã hóa.", expiryRequired:"Nhập ngày hết hạn, trừ giấy tờ thường trú hoặc giấy tờ không có hạn.", noProfile:"Hãy lưu hồ sơ trước khi dùng trong Visa Check.", error:"Dịch vụ hồ sơ hiện không khả dụng. Bạn vẫn có thể điền Visa Check thủ công.",
      type:"Loại giấy tờ", issuer:"Quốc gia cấp", expiry:"Ngày hết hạn", issued:"Ngày cấp", category:"Loại visa", detail:"Chi tiết loại visa", status:"Trạng thái giấy tờ", entryCount:"Số lần nhập cảnh", entriesAllowed:"Số lần được phép", entriesUsed:"Số lần đã sử dụng",
      types:{visa:"Visa",residence_permit:"Giấy phép cư trú",permanent_residence:"Thường trú / Green Card / PR",temporary_residence:"Cư trú tạm thời",work_permit:"Giấy phép lao động",student_permit:"Giấy phép du học",other:"Khác"},
      categories:{tourism:"Du lịch",business:"Công tác",work:"Làm việc",study:"Học tập",transit:"Quá cảnh",family:"Thăm thân",immigration:"Định cư / thường trú",other:"Khác"},
      statuses:{unknown:"Chưa rõ",valid:"Còn hiệu lực",expired:"Hết hạn",pending:"Đang chờ",revoked:"Đã thu hồi",refused:"Bị từ chối",suspended:"Tạm đình chỉ",lost:"Thất lạc"},
      entryCounts:{unknown:"Chưa rõ",single:"Một lần",multiple:"Nhiều lần"}
    }
  };
  let savedProfile = null;
  let shareEnabled = false;
  const language = () => {
    const value = ($("language")?.value || document.documentElement.lang || "en").toLowerCase();
    return COPY[value] ? value : "en";
  };
  const t = () => COPY[language()];
  const status = (message, kind="") => {
    const el=$("tp-status");if(!el)return;
    el.textContent=message;el.className=kind==="error"?"tp-status-error":kind==="ok"?"tp-status-ok":"";
  };
  const addOption=(select,value,label) => {
    const option=document.createElement("option");option.value=value;option.textContent=label;select.appendChild(option);
  };
  function syncCountryOptions(){
    const source=document.querySelector('#visaForm select[name="passportNationality"]');
    const issuerSource=document.querySelector('#visaForm select[name="issuerCountry"]')||source;
    if(!source||!source.options.length)return;
    const targets=[$("tp-passport-nationality"),$("tp-residence-country"),$("tp-additional-nationalities")];
    for(const target of targets){
      if(!target)continue;
      const selected=target.multiple?Array.from(target.selectedOptions).map(o=>o.value):target.value;
      target.replaceChildren();
      Array.from(source.options).forEach(option=>target.appendChild(option.cloneNode(true)));
      if(target.multiple)Array.from(target.options).forEach(o=>o.selected=selected.includes(o.value));
      else target.value=selected;
    }
    document.querySelectorAll("#tp-documents .tp-issuer").forEach(select=>{
      const selected=select.value;select.replaceChildren();
      Array.from(issuerSource.options).forEach(option=>select.appendChild(option.cloneNode(true)));
      select.value=selected;
    });
  }
  function field(labelText,control){
    const label=document.createElement("label");label.className="field";
    const span=document.createElement("span");span.textContent=labelText;
    label.append(span,control);return label;
  }
  function selectControl(name,options,value,extraClass=""){
    const select=document.createElement("select");select.name=name;if(extraClass)select.className=extraClass;
    for(const [v,label] of options)addOption(select,v,label);
    if(value!=null)select.value=String(value);
    return select;
  }
  function inputControl(name,type,value){
    const input=document.createElement("input");input.name=name;input.type=type;
    if(value!=null)input.value=String(value);
    if(type==="number"){input.min="0";input.max="20";input.step="1";}
    return input;
  }
  function addDocument(doc={}){
    const copy=t(),container=$("tp-documents");
    if(!container||container.children.length>=10)return;
    const row=document.createElement("fieldset");row.className="tp-doc";
    const legend=document.createElement("legend");legend.textContent=copy.type;row.appendChild(legend);
    const grid=document.createElement("div");grid.className="tp-doc-grid";
    const typeOptions=Object.entries(copy.types);
    const categoryOptions=Object.entries(copy.categories);
    const statusOptions=Object.entries(copy.statuses);
    const entryOptions=Object.entries(copy.entryCounts);
    const type=selectControl("type",typeOptions,doc.type||"visa");
    const category=selectControl("visaCategory",categoryOptions,doc.visaCategory||"other");
    const docStatus=selectControl("documentStatus",statusOptions,doc.documentStatus||"unknown");
    const entryCount=selectControl("entryCount",entryOptions,doc.entryCount||"unknown");
    const issuer=selectControl("issuingCountry",[],doc.issuingCountry,"tp-issuer");
    const expiry=inputControl("expiryDate","date",doc.expiryDate||"");
    const issued=inputControl("issuedOn","date",doc.issuedOn||"");
    const detail=inputControl("visaCategoryDetail","text",doc.visaCategoryDetail||"");
    const allowed=inputControl("entriesAllowed","number",doc.entriesAllowed??"");
    const used=inputControl("entriesUsed","number",doc.entriesUsed??"");
    grid.append(
      field(copy.type,type),field(copy.issuer,issuer),field(copy.category,category),field(copy.detail,detail),
      field(copy.issued,issued),field(copy.expiry,expiry),field(copy.status,docStatus),field(copy.entryCount,entryCount),
      field(copy.entriesAllowed,allowed),field(copy.entriesUsed,used)
    );
    row.appendChild(grid);
    const remove=document.createElement("button");remove.type="button";remove.textContent=copy.remove;remove.addEventListener("click",()=>row.remove());
    row.appendChild(remove);container.appendChild(row);
    syncCountryOptions();
  }
  function renderDocuments(documents=[]){
    const container=$("tp-documents");if(!container)return;container.replaceChildren();
    (documents||[]).slice(0,10).forEach(addDocument);
    if(!container.children.length)addDocument();
  }
  function applyProfile(profile){
    const form=$("visaForm");if(!form)return;
    const setBlank=(field,value)=>{
      if(!field||field.value||value==null||value==="")return;
      const option=Array.from(field.options||[]).find(item=>item.value===String(value));
      if(field.tagName==="SELECT"&&!option)return;
      field.value=String(value);field.dispatchEvent(new Event("change",{bubbles:true}));
    };
    setBlank(form.elements.passportNationality,profile.passportNationality);
    setBlank(form.elements.passportType,profile.passportType);
    setBlank(form.elements.residenceCountry,profile.residenceCountry);
    setBlank(form.elements.additionalNationality,(profile.additionalNationalities||[])[0]||"");
    const list=$("visaDocumentsList"),add=$("addVisaDocument");
    if(list&&add){
      const docs=Array.isArray(profile.residenceDocuments)?profile.residenceDocuments:[];
      for(let i=0;i<docs.length&&i<10;i++){
        let entries=Array.from(list.querySelectorAll("[data-visa-document]"));
        if(i>=entries.length)add.click();
        entries=Array.from(list.querySelectorAll("[data-visa-document]"));
        const entry=entries[i];if(!entry)continue;
        const doc=docs[i];
        const type=["visa","residence_permit","permanent_residence","other"].includes(doc.type)?doc.type:(doc.type==="permanent_residence"?"permanent_residence":"residence_permit");
        const values={
          issuerCountry:doc.issuingCountry,documentType:type,visaCategory:doc.visaCategory||"other",
          visaCategoryDetail:doc.visaCategoryDetail||"",documentIssueDate:doc.issuedOn||"",
          documentExpiry:doc.expiryDate||"",documentStatus:doc.documentStatus||"unknown",
          entryCount:doc.entryCount||"unknown",entriesAllowed:doc.entriesAllowed??"",entriesUsed:doc.entriesUsed??""
        };
        for(const [name,value] of Object.entries(values))setBlank(entry.querySelector('[name="'+name+'"]'),value);
      }
    }
    status(t().applied,"ok");
  }
  async function api(path,method="GET",body){
    const response=await fetch(path,{method,credentials:"same-origin",cache:"no-store",headers:{"Accept":"application/json",...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data?.ok)throw new Error(data?.error||"Profile request failed");
    return data;
  }
  function populate(profile){
    if(!profile)return;
    $("tp-passport-nationality").value=profile.passportNationality||"";
    $("tp-passport-type").value=profile.passportType||"ordinary";
    $("tp-passport-expiry").value=profile.passportExpiry||"";
    $("tp-residence-country").value=profile.residenceCountry||"";
    const selected=new Set(profile.additionalNationalities||[]);
    Array.from($("tp-additional-nationalities").options).forEach(o=>o.selected=selected.has(o.value));
    renderDocuments(profile.residenceDocuments||[]);
  }
  async function loadProfile(){
    status(t().loading);
    try{
      const data=await api("/api/traveler/profile");
      savedProfile=data.profile||null;shareEnabled=data.shareWithAI===true;
      if(savedProfile){syncCountryOptions();populate(savedProfile);$("tp-share-ai").checked=shareEnabled;status(t().loaded,"ok");$("tp-use-in-check").hidden=false;$("tp-revoke").hidden=!shareEnabled;$("tp-delete").hidden=false;}
      else{status(t().none);$("tp-use-in-check").hidden=true;$("tp-revoke").hidden=true;$("tp-delete").hidden=true;renderDocuments([]);}
    }catch(error){status(error.message||t().error,"error");}
  }
  function collectProfile(){
    const docs=Array.from($("tp-documents").children).map(row=>{
      const get=name=>row.querySelector('[name="'+name+'"]')?.value??"";
      return {type:get("type"),issuingCountry:get("issuingCountry"),expiryDate:get("expiryDate")||null,issuedOn:get("issuedOn")||null,visaCategory:get("visaCategory")||"other",visaCategoryDetail:get("visaCategoryDetail"),documentStatus:get("documentStatus")||"unknown",entryCount:get("entryCount")||"unknown",entriesAllowed:get("entriesAllowed")===""?null:Number(get("entriesAllowed")),entriesUsed:get("entriesUsed")===""?null:Number(get("entriesUsed"))};
    }).filter(d=>d.issuingCountry);
    if(docs.some(d=>!d.expiryDate&&!["permanent_residence","other"].includes(d.type)))throw new Error(t().expiryRequired);
    return {
      passportNationality:$("tp-passport-nationality").value,
      passportType:$("tp-passport-type").value,
      passportExpiry:$("tp-passport-expiry").value||null,
      residenceCountry:$("tp-residence-country").value,
      additionalNationalities:Array.from($("tp-additional-nationalities").selectedOptions).map(o=>o.value).filter(Boolean),
      residenceDocuments:docs
    };
  }
  async function save(event){
    event.preventDefault();
    if(!$("tp-store-consent").checked){status(t().saveConsent,"error");return;}
    try{
      const data=await api("/api/traveler/profile","PUT",{profile:collectProfile(),consent:true,shareWithAI:$("tp-share-ai").checked});
      savedProfile=data.profile||collectProfile();shareEnabled=data.shareWithAI===true;
      $("tp-share-ai").checked=shareEnabled;$("tp-use-in-check").hidden=false;$("tp-revoke").hidden=!shareEnabled;$("tp-delete").hidden=false;
      status(t().saved,"ok");
    }catch(error){status(error.message||t().error,"error");}
  }
  async function setSharing(enabled){
    if(!savedProfile){status(t().noProfile,"error");$("tp-share-ai").checked=false;return;}
    try{
      const data=await api("/api/traveler/profile/ai-sharing","PATCH",{enabled});
      shareEnabled=data.shareWithAI===true;$("tp-share-ai").checked=shareEnabled;$("tp-revoke").hidden=!shareEnabled;
      status(shareEnabled?t().shareOn:t().shareOff,"ok");
    }catch(error){$("tp-share-ai").checked=shareEnabled;status(error.message||t().error,"error");}
  }
  async function deleteProfile(){
    if(!savedProfile){status(t().noProfile);return;}
    if(!window.confirm(t().delete+"?"))return;
    try{
      await api("/api/traveler/profile","DELETE");
      savedProfile=null;shareEnabled=false;$("tp-share-ai").checked=false;$("tp-store-consent").checked=false;
      $("tp-passport-nationality").value="";$("tp-passport-type").value="ordinary";$("tp-passport-expiry").value="";$("tp-residence-country").value="";
      Array.from($("tp-additional-nationalities").options).forEach(o=>o.selected=false);renderDocuments([]);
      $("tp-use-in-check").hidden=true;$("tp-revoke").hidden=true;$("tp-delete").hidden=true;status(t().deleted,"ok");
    }catch(error){status(error.message||t().error,"error");}
  }
  function setCopy(){
    const c=t();
    const ids={ "tp-title":"title","tp-intro":"intro","tp-label-nationality":"nationality","tp-label-passport-type":"passportType","tp-label-passport-expiry":"passportExpiry","tp-label-residence":"residence","tp-label-additional":"additional","tp-doc-title":"docsTitle","tp-doc-intro":"docsIntro","tp-store-label":"store","tp-share-label":"share","tp-save":"save","tp-use-in-check":"use","tp-revoke":"revoke","tp-delete":"delete","tp-add-document":"add","navProfile":"title" };
    for(const [id,key] of Object.entries(ids)){const el=$(id);if(el)el.textContent=c[key];}
    const passportType=$("tp-passport-type");if(passportType){const current=passportType.value;passportType.replaceChildren();Object.entries(c.passportTypes).forEach(([value,label])=>addOption(passportType,value,label));passportType.value=current||"ordinary";}
    document.querySelectorAll("#tp-documents .tp-doc").forEach(row=>{
      const copyOptions=(name,values)=>{const select=row.querySelector('[name="'+name+'"]');if(!select)return;const current=select.value;select.replaceChildren();Object.entries(values).forEach(([v,label])=>addOption(select,v,label));select.value=current;};
      copyOptions("type",c.types);copyOptions("visaCategory",c.categories);copyOptions("documentStatus",c.statuses);copyOptions("entryCount",c.entryCounts);
      const labels=row.querySelectorAll(".field span");
      const keys=["type","issuer","category","detail","issued","expiry","status","entryCount","entriesAllowed","entriesUsed"];
      labels.forEach((el,i)=>{if(keys[i])el.textContent=c[keys[i]];});
      const remove=row.querySelector("button");if(remove)remove.textContent=c.remove;
    });
  }
  function init(){
    if(!$("tp-form"))return;
    syncCountryOptions();setCopy();
    document.addEventListener("change",event=>{if(event.target?.id==="language"){setCopy();setTimeout(syncCountryOptions,0);}});
    $("tp-add-document").addEventListener("click",()=>addDocument());
    $("tp-form").addEventListener("submit",save);
    $("tp-share-ai").addEventListener("change",event=>setSharing(event.target.checked));
    $("tp-revoke").addEventListener("click",()=>setSharing(false));
    $("tp-delete").addEventListener("click",deleteProfile);
    $("tp-use-in-check").addEventListener("click",()=>{if(savedProfile)applyProfile(savedProfile);else status(t().noProfile,"error");});
    loadProfile();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
