"use strict";

(() => {
  const KEY = "fsg_my_world_v1";
  const panel = document.getElementById("fsg-my-world");
  const box = panel?.querySelector(".fsg-world-box");
  if (!panel || !box || document.getElementById("fsg-world-manager")) return;

  const words = {
    en: {
      title:"My World destinations", intro:"Keep destinations you want to visit, favorite places and places you have already explored.",
      place:"Destination or place *", country:"Country or region", status:"Collection", wishlist:"Want to visit", favorite:"Favorite", visited:"Visited",
      add:"Add place", update:"Save changes", cancel:"Cancel", search:"Search your places…", all:"All places",
      countPlaces:"Saved places", countCountries:"Countries visited", countWishlist:"Want to visit", countFavorites:"Favorites",
      empty:"No places in this list yet. Add your first destination above.", edit:"Edit", remove:"Delete",
      saved:"Place saved on this device.", updated:"Changes saved.", deleted:"Place deleted.",
      duplicate:"This place is already in your collection.", savedFromDiscovery:"Destination added to your My World collection.", invalid:"Enter a destination name.",
      storage:"Could not save data in this browser. Check storage settings and try again.",
      privacy:"Your collection stays in this browser on this device. It is not synced or backed up. Do not add passport, payment or other sensitive information.",
      deleteConfirm:"Delete this place from your collection?", filter:"Show",
      statusLabel:"Status", noCountry:"Country not specified", export:"Export my list", import:"Import list",
      imported:"Collection imported.", importError:"Could not import this file. Choose a valid FLYSMARTGLOBAL JSON export.",
      exportEmpty:"There is no collection to export."
    },
    es: {
      title:"Destinos de Mi mundo", intro:"Guarda destinos que quieres visitar, lugares favoritos y sitios que ya has explorado.",
      place:"Destino o lugar *", country:"País o región", status:"Colección", wishlist:"Quiero visitar", favorite:"Favorito", visited:"Visitado",
      add:"Añadir lugar", update:"Guardar cambios", cancel:"Cancelar", search:"Buscar en tus lugares…", all:"Todos",
      countPlaces:"Lugares guardados", countCountries:"Países visitados", countWishlist:"Quiero visitar", countFavorites:"Favoritos",
      empty:"Todavía no hay lugares en esta lista. Añade tu primer destino arriba.", edit:"Editar", remove:"Eliminar",
      saved:"Lugar guardado en este dispositivo.", updated:"Cambios guardados.", deleted:"Lugar eliminado.",
      duplicate:"Este lugar ya está en tu colección.", savedFromDiscovery:"Destino añadido a tu colección de Mi mundo.", invalid:"Introduce el nombre de un destino.",
      storage:"No se pudo guardar en este navegador. Revisa el almacenamiento e inténtalo de nuevo.",
      privacy:"Tu colección permanece en este navegador y dispositivo. No se sincroniza ni tiene copia de seguridad. No añadas datos de pasaporte, pago ni otra información sensible.",
      deleteConfirm:"¿Eliminar este lugar de tu colección?", filter:"Mostrar",
      statusLabel:"Estado", noCountry:"País no especificado", export:"Exportar mi lista", import:"Importar lista",
      imported:"Colección importada.", importError:"No se pudo importar. Elige una exportación JSON válida de FLYSMARTGLOBAL.",
      exportEmpty:"No hay colección para exportar."
    },
    vi: {
      title:"Điểm đến trong Thế giới của tôi", intro:"Lưu điểm đến muốn ghé thăm, nơi yêu thích và địa điểm bạn đã khám phá.",
      place:"Điểm đến hoặc địa điểm *", country:"Quốc gia hoặc khu vực", status:"Phân loại", wishlist:"Muốn ghé thăm", favorite:"Yêu thích", visited:"Đã ghé thăm",
      add:"Thêm địa điểm", update:"Lưu thay đổi", cancel:"Hủy", search:"Tìm trong danh sách…", all:"Tất cả",
      countPlaces:"Địa điểm đã lưu", countCountries:"Quốc gia đã ghé thăm", countWishlist:"Muốn ghé thăm", countFavorites:"Yêu thích",
      empty:"Chưa có địa điểm nào. Hãy thêm điểm đến đầu tiên ở phía trên.", edit:"Sửa", remove:"Xóa",
      saved:"Đã lưu địa điểm trên thiết bị này.", updated:"Đã lưu thay đổi.", deleted:"Đã xóa địa điểm.",
      duplicate:"Địa điểm này đã có trong bộ sưu tập.", savedFromDiscovery:"Đã thêm điểm đến vào Thế giới của tôi.", invalid:"Hãy nhập tên điểm đến.",
      storage:"Không thể lưu dữ liệu trong trình duyệt. Hãy kiểm tra bộ nhớ rồi thử lại.",
      privacy:"Bộ sưu tập chỉ nằm trong trình duyệt trên thiết bị này, chưa đồng bộ hoặc sao lưu. Không nhập thông tin hộ chiếu, thanh toán hay dữ liệu nhạy cảm.",
      deleteConfirm:"Bạn có muốn xóa địa điểm này khỏi bộ sưu tập không?", filter:"Hiển thị",
      statusLabel:"Trạng thái", noCountry:"Chưa ghi quốc gia", export:"Xuất danh sách", import:"Nhập danh sách",
      imported:"Đã nhập bộ sưu tập.", importError:"Không thể nhập tệp. Hãy chọn tệp JSON xuất từ FLYSMARTGLOBAL.",
      exportEmpty:"Chưa có bộ sưu tập để xuất."
    }
  };

  const style = document.createElement("style");
  style.textContent = `
    #fsg-world-manager{margin-top:24px;padding-top:20px;border-top:1px solid #e2e8f0}
    #fsg-world-manager h3{margin:0 0 8px;color:#10233f}
    .fsg-world-manager-intro,.fsg-world-privacy{color:#64748b;font-size:13px;line-height:1.55}
    .fsg-world-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:16px 0}
    .fsg-world-stat{padding:13px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;min-width:0}
    .fsg-world-stat strong{display:block;font-size:22px;color:#1769e0}
    .fsg-world-stat span{display:block;font-size:11px;color:#64748b;line-height:1.4}
    .fsg-world-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:15px;border:1px solid #dce5f0;border-radius:13px;background:#f8fbff}
    .fsg-world-form label{display:flex;flex-direction:column;gap:6px;font-size:12px;font-weight:700;color:#33445d}
    .fsg-world-form input,.fsg-world-form select,.fsg-world-toolbar input,.fsg-world-toolbar select{width:100%;min-width:0;padding:11px;border:1px solid #cbd8e8;border-radius:9px;background:#fff;color:#17243a;font:inherit}
    .fsg-world-form .wide{grid-column:1/-1}
    .fsg-world-actions,.fsg-world-toolbar,.fsg-world-item-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .fsg-world-actions button,.fsg-world-toolbar button,.fsg-world-item-actions button{border:0;border-radius:9px;padding:10px 13px;background:#1769e0;color:#fff;font-weight:700;cursor:pointer}
    .fsg-world-actions button.secondary,.fsg-world-item-actions button.secondary{background:#edf2f8;color:#26364d}
    .fsg-world-toolbar{margin:14px 0}
    .fsg-world-toolbar input{flex:1}
    .fsg-world-list{display:grid;gap:9px}
    .fsg-world-entry{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px;border:1px solid #e2e8f0;border-radius:12px;background:#fff}
    .fsg-world-entry-main{min-width:0}
    .fsg-world-entry strong{display:block;overflow-wrap:anywhere;color:#17243a}
    .fsg-world-entry small{display:block;margin-top:4px;color:#64748b;overflow-wrap:anywhere}
    .fsg-world-tag{display:inline-block;margin-top:7px;padding:3px 8px;border-radius:99px;background:#eaf2ff;color:#225da8;font-size:11px;font-weight:700}
    #fsg-world-manager-status{min-height:20px;margin:8px 0;color:#087e55;font-size:13px}
    #fsg-world-manager-status[data-error="true"]{color:#b42318}
    @media(max-width:560px){.fsg-world-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.fsg-world-form{grid-template-columns:1fr}.fsg-world-form .wide{grid-column:auto}.fsg-world-entry{align-items:flex-start;flex-direction:column}.fsg-world-box{padding:17px}}
  `;
  document.head.appendChild(style);

  const app = document.createElement("section");
  app.id = "fsg-world-manager";
  app.innerHTML = `
    <h3 id="fsg-world-manager-title"></h3>
    <p class="fsg-world-manager-intro" id="fsg-world-manager-intro"></p>
    <div class="fsg-world-stats" aria-live="polite">
      <div class="fsg-world-stat"><strong id="fsg-world-stat-places">0</strong><span id="fsg-world-label-places"></span></div>
      <div class="fsg-world-stat"><strong id="fsg-world-stat-countries">0</strong><span id="fsg-world-label-countries"></span></div>
      <div class="fsg-world-stat"><strong id="fsg-world-stat-wishlist">0</strong><span id="fsg-world-label-wishlist"></span></div>
      <div class="fsg-world-stat"><strong id="fsg-world-stat-favorites">0</strong><span id="fsg-world-label-favorites"></span></div>
    </div>
    <form class="fsg-world-form" id="fsg-world-form">
      <label><span id="fsg-world-place-label"></span><input id="fsg-world-place" type="text" maxlength="120" required autocomplete="off"></label>
      <label><span id="fsg-world-country-label"></span><input id="fsg-world-country" type="text" maxlength="100" autocomplete="off"></label>
      <label class="wide"><span id="fsg-world-status-label"></span><select id="fsg-world-status"><option value="wishlist"></option><option value="favorite"></option><option value="visited"></option></select></label>
      <div class="wide fsg-world-actions"><button id="fsg-world-submit" type="submit"></button><button class="secondary" id="fsg-world-cancel" type="button" hidden></button></div>
    </form>
    <p class="fsg-world-privacy" id="fsg-world-privacy"></p>
    <p id="fsg-world-manager-status" role="status" aria-live="polite"></p>
    <div class="fsg-world-toolbar">
      <input id="fsg-world-search" type="search">
      <select id="fsg-world-filter"><option value="all"></option><option value="wishlist"></option><option value="favorite"></option><option value="visited"></option></select>
      <button id="fsg-world-export" type="button"></button>
      <button id="fsg-world-import-button" type="button" class="secondary"></button>
      <input id="fsg-world-import-file" type="file" accept="application/json,.json" hidden>
    </div>
    <div class="fsg-world-list" id="fsg-world-list"></div>
  `;
  box.appendChild(app);

  const $ = id => document.getElementById(id);
  const languageSelect = $("language");
  const lang = () => words[languageSelect?.value] ? languageSelect.value : "en";
  const t = () => words[lang()];
  let entries = [];
  let editing = null;

  function status(message, error=false) {
    const node = $("fsg-world-manager-status");
    node.textContent = message;
    node.dataset.error = error ? "true" : "false";
  }

  function load() {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) || "[]");
      entries = Array.isArray(parsed) ? parsed.filter(x =>
        x && typeof x.id === "string" && typeof x.place === "string" &&
        typeof x.country === "string" &&
        ["wishlist","favorite","visited"].includes(x.status)
      ).slice(0,300) : [];
    } catch (_) {
      entries = [];
      status(t().storage, true);
    }
  }

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(entries)); return true; }
    catch (_) { status(t().storage, true); return false; }
  }

  function renderStats() {
    $("fsg-world-stat-places").textContent = String(entries.length);
    $("fsg-world-stat-countries").textContent = String(new Set(entries.filter(x=>x.status==="visited" && x.country.trim()).map(x=>x.country.trim().toLocaleLowerCase())).size);
    $("fsg-world-stat-wishlist").textContent = String(entries.filter(x=>x.status==="wishlist").length);
    $("fsg-world-stat-favorites").textContent = String(entries.filter(x=>x.status==="favorite").length);
  }

  function resetForm() {
    $("fsg-world-form").reset();
    editing = null;
    $("fsg-world-submit").textContent = t().add;
    $("fsg-world-cancel").hidden = true;
  }

  function renderList() {
    const list = $("fsg-world-list");
    list.replaceChildren();
    const query = $("fsg-world-search").value.trim().toLocaleLowerCase();
    const filter = $("fsg-world-filter").value;
    const visible = entries.filter(x =>
      (filter==="all" || x.status===filter) &&
      (x.place+" "+x.country).toLocaleLowerCase().includes(query)
    );
    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "fsg-world-manager-intro";
      empty.textContent = t().empty;
      list.appendChild(empty);
      return;
    }
    visible.sort((a,b)=>(b.updatedAt||b.createdAt||"").localeCompare(a.updatedAt||a.createdAt||""));
    visible.forEach(entry => {
      const row = document.createElement("article");
      row.className = "fsg-world-entry";
      const main = document.createElement("div");
      main.className = "fsg-world-entry-main";
      const name = document.createElement("strong");
      name.textContent = entry.place;
      const country = document.createElement("small");
      country.textContent = entry.country || t().noCountry;
      const tag = document.createElement("span");
      tag.className = "fsg-world-tag";
      tag.textContent = t()[entry.status];
      main.append(name,country,tag);
      const actions = document.createElement("div");
      actions.className = "fsg-world-item-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "secondary";
      edit.textContent = t().edit;
      edit.addEventListener("click",()=>{
        editing = entry.id;
        $("fsg-world-place").value = entry.place;
        $("fsg-world-country").value = entry.country;
        $("fsg-world-status").value = entry.status;
        $("fsg-world-submit").textContent = t().update;
        $("fsg-world-cancel").hidden = false;
        $("fsg-world-place").focus();
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "secondary";
      remove.textContent = t().remove;
      remove.addEventListener("click",()=>{
        if (!window.confirm(t().deleteConfirm)) return;
        const old = entries;
        entries = entries.filter(x=>x.id!==entry.id);
        if (!persist()) { entries=old; return; }
        if (editing===entry.id) resetForm();
        render();
        status(t().deleted);
      });
      actions.append(edit,remove);
      row.append(main,actions);
      list.appendChild(row);
    });
  }

  function render() {
    const x=t();
    $("fsg-world-manager-title").textContent=x.title;
    $("fsg-world-manager-intro").textContent=x.intro;
    $("fsg-world-label-places").textContent=x.countPlaces;
    $("fsg-world-label-countries").textContent=x.countCountries;
    $("fsg-world-label-wishlist").textContent=x.countWishlist;
    $("fsg-world-label-favorites").textContent=x.countFavorites;
    $("fsg-world-place-label").textContent=x.place;
    $("fsg-world-country-label").textContent=x.country;
    $("fsg-world-status-label").textContent=x.statusLabel;
    $("fsg-world-status").options[0].textContent=x.wishlist;
    $("fsg-world-status").options[1].textContent=x.favorite;
    $("fsg-world-status").options[2].textContent=x.visited;
    $("fsg-world-submit").textContent=editing?x.update:x.add;
    $("fsg-world-cancel").textContent=x.cancel;
    $("fsg-world-privacy").textContent=x.privacy;
    $("fsg-world-search").placeholder=x.search;
    $("fsg-world-filter").options[0].textContent=x.all;
    $("fsg-world-filter").options[1].textContent=x.wishlist;
    $("fsg-world-filter").options[2].textContent=x.favorite;
    $("fsg-world-filter").options[3].textContent=x.visited;
    $("fsg-world-export").textContent=x.export;
    $("fsg-world-import-button").textContent=x.import;
    renderStats();
    renderList();
  }

  document.addEventListener("fsg:save-destination-to-world",event=>{
    const place=String(event.detail?.destination||"").trim().slice(0,120);
    const country=String(event.detail?.country||"").trim().slice(0,100);
    const respond=detail=>document.dispatchEvent(new CustomEvent("fsg:destination-saved-to-world",{detail:{destination:place,...detail}}));
    if(!place){status(t().invalid,true);respond({ok:false});return;}
    const duplicate=entries.some(x=>x.place.toLocaleLowerCase()===place.toLocaleLowerCase()&&(!country||x.country.toLocaleLowerCase()===country.toLocaleLowerCase()));
    if(duplicate){status(t().duplicate,true);respond({ok:false,duplicate:true});return;}
    if(entries.length>=300){status(t().storage,true);respond({ok:false});return;}
    const previous=entries;
    entries.push({id:window.crypto?.randomUUID?window.crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2),place,country,status:"wishlist",createdAt:new Date().toISOString()});
    if(!persist()){entries=previous;respond({ok:false});return;}
    render();
    status(t().savedFromDiscovery);
    respond({ok:true});
  });

  $("fsg-world-form").addEventListener("submit",event=>{
    event.preventDefault();
    const place=$("fsg-world-place").value.trim().slice(0,120);
    const country=$("fsg-world-country").value.trim().slice(0,100);
    const state=$("fsg-world-status").value;
    if(!place){status(t().invalid,true);return;}
    const duplicate=entries.some(x=>x.id!==editing && x.place.toLocaleLowerCase()===place.toLocaleLowerCase() && x.country.toLocaleLowerCase()===country.toLocaleLowerCase());
    if(duplicate){status(t().duplicate,true);return;}
    const previous=entries;
    if(editing){
      entries=entries.map(x=>x.id===editing?{...x,place,country,status:state,updatedAt:new Date().toISOString()}:x);
    }else{
      if(entries.length>=300){status(t().storage,true);return;}
      entries.push({id:window.crypto?.randomUUID?window.crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2),place,country,status:state,createdAt:new Date().toISOString()});
    }
    if(!persist()){entries=previous;return;}
    const wasEditing=!!editing;
    resetForm();
    render();
    status(wasEditing?t().updated:t().saved);
  });

  $("fsg-world-cancel").addEventListener("click",()=>{resetForm();render();});
  $("fsg-world-search").addEventListener("input",renderList);
  $("fsg-world-filter").addEventListener("change",renderList);
  languageSelect?.addEventListener("change",render);

  $("fsg-world-export").addEventListener("click",()=>{
    if(!entries.length){status(t().exportEmpty,true);return;}
    const blob=new Blob([JSON.stringify({app:"FLYSMARTGLOBAL",version:1,exportedAt:new Date().toISOString(),entries},null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;a.download="flysmartglobal-my-world.json";a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  });

  $("fsg-world-import-button").addEventListener("click",()=>$("fsg-world-import-file").click());
  $("fsg-world-import-file").addEventListener("change",async event=>{
    const file=event.target.files?.[0];
    if(!file)return;
    try{
      const data=JSON.parse(await file.text());
      const incoming=Array.isArray(data)?data:data?.entries;
      if(data?.app!=="FLYSMARTGLOBAL" || !Array.isArray(incoming) || incoming.length>300) throw new Error("Invalid file");
      const clean=incoming.filter(x=>x && typeof x.place==="string" && typeof x.country==="string" && ["wishlist","favorite","visited"].includes(x.status)).map(x=>({
        id:window.crypto?.randomUUID?window.crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2),
        place:x.place.slice(0,120),country:x.country.slice(0,100),status:x.status,createdAt:new Date().toISOString()
      }));
      if(!clean.length)throw new Error("No valid entries");
      const merged=[...entries];
      clean.forEach(x=>{if(!merged.some(y=>y.place.toLocaleLowerCase()===x.place.toLocaleLowerCase()&&y.country.toLocaleLowerCase()===x.country.toLocaleLowerCase()))merged.push(x);});
      if(merged.length>300)throw new Error("Too many entries");
      const old=entries;entries=merged;
      if(!persist()){entries=old;throw new Error("Storage unavailable");}
      render();status(t().imported);
    }catch(_){status(t().importError,true);}
    event.target.value="";
  });

  load();
  render();
})();
