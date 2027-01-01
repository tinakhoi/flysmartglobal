"use strict";

(function () {
  const engine = window.FSGTravelSafeOffline;
  const downloads = window.FSGTravelSafePackDownloads;
  const panel = document.getElementById("fgGlobalSearchPanel");
  const input = document.getElementById("fgGlobalSearchInput");
  const results = document.getElementById("fgSearchResults");
  if (!engine || !downloads || !panel || !input || !results) return;

  const copy = {
    en: { button: "Offline places", hint: "Search places saved on this device. No network request is made.", empty: "No offline places found. Download a destination pack first.", status: "Offline data", noPacks: "No travel packs installed.", packs: "Installed packs", address: "Address unavailable in saved data", source: "Source", updated: "Data updated", distance: "km away", coverage: "Coverage", getPacks: "Get travel packs", noAvailable: "No destination packs have been published yet. Packs will appear after source and licence review.", download: "Download", downloading: "Downloading", pause: "Pause", resume: "Resume", cancel: "Cancel download", loading: "Loading catalogue…" },
    es: { button: "Lugares sin conexión", hint: "Busca lugares guardados en este dispositivo. No se realiza ninguna solicitud de red.", empty: "No se encontraron lugares sin conexión. Descarga primero un paquete de destino.", status: "Datos sin conexión", noPacks: "No hay paquetes instalados.", packs: "Paquetes instalados", address: "Dirección no disponible en los datos guardados", source: "Fuente", updated: "Datos actualizados", distance: "km", coverage: "Cobertura", getPacks: "Obtener paquetes", noAvailable: "Aún no hay paquetes de destino publicados. Aparecerán después de revisar las fuentes y licencias.", download: "Descargar", downloading: "Descargando", pause: "Pausar", resume: "Reanudar", cancel: "Cancelar descarga", loading: "Cargando catálogo…" },
    vi: { button: "Địa điểm ngoại tuyến", hint: "Tìm địa điểm đã lưu trên thiết bị. Không gửi yêu cầu mạng.", empty: "Chưa có địa điểm ngoại tuyến. Hãy tải gói dữ liệu điểm đến trước.", status: "Dữ liệu ngoại tuyến", noPacks: "Chưa cài gói dữ liệu.", packs: "Gói đã cài", address: "Dữ liệu đã lưu không có địa chỉ", source: "Nguồn", updated: "Dữ liệu cập nhật", distance: "km", coverage: "Phạm vi", getPacks: "Tải gói dữ liệu", noAvailable: "Chưa có gói điểm đến được phát hành. Gói sẽ xuất hiện sau khi nguồn và giấy phép được duyệt.", download: "Tải xuống", downloading: "Đang tải", pause: "Tạm dừng", resume: "Tiếp tục", cancel: "Hủy tải", loading: "Đang tải danh mục…" }
  };
  const categories = [
    ["all","All categories"],
    ["locality","Cities & towns"],
    ["restaurant","Restaurants"],
    ["halal","Halal food"],
    ["vegetarian","Vegetarian"],
    ["vegan","Vegan"],
    ["cafe","Cafes"],
    ["bakery","Bakeries"],
    ["food_market","Food markets"],
    ["market","Markets"],
    ["farmers_market","Farmers markets"],
    ["street_market","Street markets"],
    ["night_market","Night markets"],
    ["hotel","Hotels"],
    ["hostel","Hostels"],
    ["hospital","Hospitals"],
    ["clinic","Clinics"],
    ["urgent_care","Urgent care"],
    ["pharmacy","Pharmacies"],
    ["dentist","Dentists"],
    ["police","Police"],
    ["police_station","Police stations"],
    ["fire_station","Fire stations"],
    ["ambulance_station","Ambulance stations"],
    ["rescue_station","Rescue stations"],
    ["emergency_shelter","Emergency shelters"],
    ["emergency_services","Emergency services"],
    ["government","Government offices"],
    ["immigration_office","Immigration offices"],
    ["border_crossing","Border crossings"],
    ["embassy","Embassies"],
    ["consulate","Consulates"],
    ["airport","Airports"],
    ["taxi","Taxi"],
    ["bus_station","Bus stations"],
    ["metro_station","Metro stations"],
    ["train_station","Train stations"],
    ["ferry_terminal","Ferry terminals"],
    ["port","Ports"],
    ["public_transport","Public transport"],
    ["car_rental","Car rental"],
    ["bicycle_rental","Bicycle rental"],
    ["fuel","Fuel stations"],
    ["ev_charging","EV charging"],
    ["supermarket","Supermarkets"],
    ["grocery","Groceries"],
    ["convenience_store","Convenience stores"],
    ["shopping_mall","Shopping malls"],
    ["department_store","Department stores"],
    ["laundry","Laundry"],
    ["atm","ATMs"],
    ["bank","Banks"],
    ["currency_exchange","Currency exchange"],
    ["tourist_attraction","Tourist attractions"],
    ["visitor_center","Visitor centres"],
    ["tourist_information","Tourist information"],
    ["public_toilet","Public toilets"],
    ["water_refill","Water refill"],
    ["parking","Parking"],
    ["wifi","Wi-Fi"],
    ["library","Libraries"],
    ["post_office","Post offices"],
    ["taxi_stand","Taxi stands"],
    ["taxi_service","Taxi services"],
    ["taxi_company","Taxi companies"],
    ["ride_hailing_pickup","Ride-hailing pickup points"],
    ["cinema","Cinemas"],
    ["stadium","Stadiums"],
    ["park","Parks"],
    ["national_park","National parks"],
    ["playground","Playgrounds"],
    ["sports_centre","Sports centres"],
    ["swimming_pool","Swimming pools"],
    ["theatre","Theatres"],
    ["museum","Museums"],
    ["art_gallery","Art galleries"],
    ["zoo","Zoos"],
    ["aquarium","Aquariums"],
    ["amusement_park","Amusement parks"],
    ["beach","Beaches"],
    ["campground","Campgrounds"],
    ["hiking_trail","Hiking trails"],
    ["airport_terminal","Airport terminals"],
    ["airport_shuttle","Airport shuttles"],
    ["bus_stop","Bus stops"],
    ["tram_station","Tram stations"],
    ["subway_station","Subway stations"],
    ["transit_hub","Transit hubs"],
    ["railway_station","Railway stations"],
    ["ferry","Ferry services"],
    ["marina","Marinas"],
    ["cruise_terminal","Cruise terminals"],
    ["beach_resort","Beach resorts"],
    ["resort","Resorts"],
    ["guest_house","Guest houses"],
    ["motel","Motels"],
    ["serviced_apartment","Serviced apartments"],
    ["vacation_rental","Vacation rentals"],
    ["luggage_storage","Luggage storage"],
    ["left_luggage","Left luggage"],
    ["travel_agency","Travel agencies"],
    ["ticket_office","Ticket offices"],
    ["tourist_district","Tourist districts"],
    ["landmark","Landmarks"],
    ["viewpoint","Viewpoints"],
    ["scenic_spot","Scenic spots"],
    ["historic_site","Historic sites"],
    ["religious_site","Religious sites"],
    ["temple","Temples"],
    ["church","Churches"],
    ["mosque","Mosques"],
    ["shopping_street","Shopping streets"],
    ["outlet_store","Outlet stores"],
    ["souvenir_shop","Souvenir shops"],
    ["mobile_phone_shop","Mobile phone shops"],
    ["sim_card_shop","SIM card shops"],
    ["internet_cafe","Internet cafes"],
    ["public_shower","Public showers"],
    ["drinking_water","Drinking water"],
    ["locker","Lockers"],
    ["bike_parking","Bicycle parking"],
    ["car_park","Car parks"],
    ["rest_area","Rest areas"],
    ["picnic_site","Picnic sites"],
    ["dog_park","Dog parks"],
    ["botanical_garden","Botanical gardens"],
    ["waterfall","Waterfalls"],
    ["lake","Lakes"],
    ["mountain","Mountains"],
    ["island","Islands"],
    ["diving_site","Diving sites"],
    ["surf_spot","Surf spots"],
    ["ski_resort","Ski resorts"],
    ["golf_course","Golf courses"],
    ["concert_venue","Concert venues"],
    ["event_venue","Event venues"],
    ["nightlife","Nightlife"],
    ["bar","Bars"],
    ["pharmacy_24h","24-hour pharmacies"],
    ["medical_centre","Medical centres"],
    ["urgent_pharmacy","Emergency pharmacies"]
  ];
  let active = false;
  let selectedCategory = "all";
  let origin = null;
  let words = copy[document.getElementById("language")?.value] || copy.en;
  const style = document.createElement("style");
  style.textContent = ".fsg-offline-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0}.fsg-offline-tools button,.fsg-offline-tools select{border:1px solid #cbd7e6;border-radius:9px;padding:9px 11px;background:#fff;color:#10233f;font:600 13px Arial}.fsg-offline-tools button[aria-pressed=true]{background:#102f57;color:#fff}.fsg-offline-hint{font-size:12px;color:#61718a;margin:6px 0}.fsg-offline-result{display:block;width:100%;text-align:left;border:1px solid #dce5f0;border-radius:12px;background:#fff;padding:12px;margin:8px 0;color:#10233f}.fsg-offline-result strong{display:block}.fsg-offline-result small{display:block;color:#64748b;margin-top:4px;line-height:1.4}.fsg-offline-meta{font-size:11px!important}.fsg-offline-state{font-size:12px;color:#52647d;padding:7px 0}";
  document.head.appendChild(style);
  const tools = document.createElement("div");
  tools.className = "fsg-offline-tools";
  const toggle = document.createElement("button");
  toggle.type = "button"; toggle.setAttribute("aria-pressed","false");
  const category = document.createElement("select");
  category.setAttribute("aria-label","Offline place category");
  categories.forEach(([value,label]) => { const option=document.createElement("option");option.value=value;option.textContent=label;category.appendChild(option); });
  const near = document.createElement("button"); near.type="button"; near.textContent="Near me"; near.hidden=true;
  const getPacks = document.createElement("button"); getPacks.type="button"; getPacks.hidden=true;
  const state = document.createElement("div"); state.className="fsg-offline-state"; state.setAttribute("role","status");
  const hint = document.createElement("p"); hint.className="fsg-offline-hint";
  tools.append(toggle,category,near,getPacks);
  input.insertAdjacentElement("afterend",tools);
  tools.insertAdjacentElement("afterend",hint);
  hint.insertAdjacentElement("afterend",state);
  toggle.addEventListener("click", async () => {
    active = !active;
    toggle.setAttribute("aria-pressed",String(active));
    toggle.textContent = words.button;
    hint.textContent = active ? words.hint : "";
    category.hidden = !active;
    near.hidden = !active;
    getPacks.hidden = !active;
    state.hidden = !active;
    if (active) await render();
    else input.dispatchEvent(new Event("input",{bubbles:true}));
  });
  category.hidden = true; state.hidden = true;
  const language = () => document.getElementById("language")?.value || "en";
  async function render() {
    const q = input.value.trim();
    results.replaceChildren();
    try {
      const coverage = await engine.coverage();
      state.textContent = words.status + ": " + coverage.place_count + " places · " + coverage.countries.length + " countries · " + coverage.pack_count + " packs";
      if (!q) {
        const note=document.createElement("div");note.className="fg-search-empty";note.textContent=coverage.pack_count ? words.packs + ": " + coverage.packs.map(p=>p.id+" ("+p.version+")").join(", ") : words.noPacks;results.appendChild(note);return;
      }
      const matches = await engine.search(q,{category:selectedCategory,limit:30,latitude:origin?.latitude,longitude:origin?.longitude});
      if (!matches.length) {
        const note=document.createElement("div");note.className="fg-search-empty";note.textContent=words.empty;results.appendChild(note);return;
      }
      matches.forEach(place => {
        const item=document.createElement("article");item.className="fsg-offline-result";
        const name=document.createElement("strong");name.textContent=place.name;
        const address=document.createElement("small");address.textContent=place.address || [place.city,place.region,place.country].filter(Boolean).join(", ") || words.address;
        const meta=document.createElement("small");meta.className="fsg-offline-meta";
        meta.textContent=[place.category,place.verification_status,place.distance_km == null ? "" : place.distance_km.toFixed(1)+" "+words.distance,words.source+": "+place.source_id,words.updated+": "+(place.pack_updated_at || "unknown")].filter(Boolean).join(" · ");
        item.append(name,address,meta);
        if (place.phone) { const phone=document.createElement("small");phone.textContent="☎ "+place.phone;item.append(phone); }
        results.appendChild(item);
      });
    } catch (error) {
      state.textContent = "Offline search unavailable: " + error.message;
    }
  }
  toggle.textContent = words.button;
  getPacks.textContent = words.getPacks;
  getPacks.addEventListener("click", async () => {
    getPacks.disabled = true;
    state.textContent = words.loading;
    try {
      const catalog = await downloads.loadCatalog();
      results.replaceChildren();
      if (!catalog.packs.length) {
        const note=document.createElement("div");note.className="fg-search-empty";note.textContent=words.noAvailable;results.appendChild(note);
      }
      catalog.packs.forEach(pack => {
        const card=document.createElement("article");card.className="fsg-offline-result";
        const title=document.createElement("strong");title.textContent=pack.title || pack.region || pack.id;
        const detail=document.createElement("small");detail.textContent=[pack.scope,pack.country_code,Math.round(pack.size_bytes/1048576)+" MB",pack.version].filter(Boolean).join(" · ");
        const action=document.createElement("button");action.type="button";action.textContent=words.download;
        const cancel=document.createElement("button");cancel.type="button";cancel.textContent=words.cancel;
        let running=false;
        action.addEventListener("click",async()=>{
          if(running){downloads.pause(pack.id);action.disabled=true;return;}
          running=true;action.textContent=words.pause;
          try {
            await downloads.download(pack,{onProgress:progress=>{state.textContent=words.downloading+": "+progress.percent+"%";action.textContent=words.pause+" · "+progress.percent+"%";}});
            state.textContent=pack.id+" installed successfully.";
            await render();
          } catch(error) {
            state.textContent=error.name==="AbortError"?"Download paused. Press Resume to continue.":error.message;
          } finally {running=false;action.disabled=false;action.textContent=words.resume;}
        });
        cancel.addEventListener("click",async()=>{
          cancel.disabled=true;
          try {await downloads.cancel(pack.id,{deletePartial:true});state.textContent="Partial download removed.";}
          finally {cancel.disabled=false;action.textContent=words.download;action.disabled=false;}
        });
        card.append(title,detail,action,cancel);results.appendChild(card);
      });
      state.textContent=words.coverage+": "+catalog.packs.length+" downloadable packs";
    } catch(error) { state.textContent=error.message; }
    finally { getPacks.disabled=false; }
  });
  near.addEventListener("click",()=>{
    if(!navigator.geolocation){state.textContent="Location is not available in this browser.";return;}
    state.textContent="Getting device location…";
    navigator.geolocation.getCurrentPosition(position=>{
      origin={latitude:position.coords.latitude,longitude:position.coords.longitude};
      state.textContent="Nearby results are sorted on this device. Your coordinates are not sent to a server.";
      if(active)render();
    },()=>{state.textContent="Location permission or GPS fix is unavailable. Search still works without distance sorting."},{enableHighAccuracy:true,timeout:12000,maximumAge:300000});
  });
  category.addEventListener("change",()=>{selectedCategory=category.value;if(active)render();});
  input.addEventListener("input",()=>{if(active)render();});
  document.getElementById("language")?.addEventListener("change",()=>{words=copy[language()]||copy.en;toggle.textContent=words.button;if(active)render();});
  window.addEventListener("online",()=>{if(active)render();});
  window.addEventListener("offline",()=>{if(active)render();});
  window.FSGTravelSafeOfflineUI = { refresh: render, get active(){return active;} };
})();
