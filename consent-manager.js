export const CONSENT_VERSION = "2026-12-24-v1";
export const CONSENT_KEY = "fsg.privacy.consent";

export function defaultConsent(updatedAt = new Date().toISOString()) {
  return { version: CONSENT_VERSION, essential: true, analytics: false, advertising: false, updatedAt };
}

export function parseConsent(raw) {
  if (typeof raw !== "string" || !raw) return null;
  try {
    const value = JSON.parse(raw);
    if (!value || value.version !== CONSENT_VERSION ||
        typeof value.analytics !== "boolean" || typeof value.advertising !== "boolean" ||
        typeof value.updatedAt !== "string" || Number.isNaN(Date.parse(value.updatedAt))) return null;
    return { version: CONSENT_VERSION, essential: true, analytics: value.analytics, advertising: value.advertising, updatedAt: value.updatedAt };
  } catch { return null; }
}

export function readConsent(storage, now = new Date().toISOString()) {
  try { return parseConsent(storage?.getItem(CONSENT_KEY)) || null; }
  catch { return null; }
}

export function saveConsent(storage, choices = {}, now = new Date().toISOString()) {
  const value = {
    version: CONSENT_VERSION,
    essential: true,
    analytics: choices.analytics === true,
    advertising: choices.advertising === true,
    updatedAt: now
  };
  try {
    if (!storage || typeof storage.setItem !== "function") throw new Error("Storage unavailable");
    storage.setItem(CONSENT_KEY, JSON.stringify(value));
    return value;
  } catch { return defaultConsent(now); }
}

export function hasConsent(consent, purpose) {
  if (purpose === "essential") return true;
  if (purpose !== "analytics" && purpose !== "advertising") return false;
  return consent?.version === CONSENT_VERSION && consent[purpose] === true;
}

const COPY = {
  en: { title: "Your privacy choices", body: "Essential storage keeps this choice and basic site functions working. Optional analytics and advertising stay off unless you allow them. This preference panel does not itself enable advertising pixels.", essential: "Essential storage", analytics: "Analytics", advertising: "Advertising and remarketing", reject: "Reject optional", customize: "Manage preferences", save: "Save choices", accept: "Accept all", settings: "Privacy settings", note: "You can change your choices at any time. See the Trust, Safety & Privacy Center for details." },
  es: { title: "Tus opciones de privacidad", body: "El almacenamiento esencial recuerda esta elección y permite funciones básicas. El análisis y la publicidad opcionales permanecen desactivados hasta que los permitas. Este panel no activa por sí mismo píxeles publicitarios.", essential: "Almacenamiento esencial", analytics: "Analítica", advertising: "Publicidad y remarketing", reject: "Rechazar opcionales", customize: "Administrar preferencias", save: "Guardar opciones", accept: "Aceptar todo", settings: "Privacidad", note: "Puedes cambiar tus opciones cuando quieras. Consulta el Centro de Confianza, Seguridad y Privacidad." },
  vi: { title: "Lựa chọn quyền riêng tư", body: "Lưu trữ thiết yếu giúp ghi nhớ lựa chọn và duy trì chức năng cơ bản. Phân tích và quảng cáo tùy chọn luôn tắt cho đến khi bạn cho phép. Bảng này không tự kích hoạt pixel quảng cáo.", essential: "Lưu trữ thiết yếu", analytics: "Phân tích", advertising: "Quảng cáo và tiếp thị lại", reject: "Từ chối tùy chọn", customize: "Quản lý tùy chọn", save: "Lưu lựa chọn", accept: "Chấp nhận tất cả", settings: "Cài đặt quyền riêng tư", note: "Bạn có thể thay đổi lựa chọn bất cứ lúc nào. Xem Trung tâm Tin cậy, An toàn & Quyền riêng tư." }
};

export function initConsentManager(doc = globalThis.document, storage = globalThis.localStorage) {
  if (!doc || doc.getElementById("fsg-privacy-consent")) return null;
  const lang = () => {
    const key = doc.getElementById("language")?.value;
    return COPY[key] ? key : "en";
  };
  let consent = readConsent(storage);
  let expanded = false;
  const style = doc.createElement("style");
  style.textContent = `
    #fsg-privacy-consent{position:fixed;z-index:100500;left:16px;right:16px;bottom:16px;max-width:620px;margin:0 auto;padding:18px;background:#fff;color:#17243a;border:1px solid #cbd5e1;border-radius:16px;box-shadow:0 12px 42px rgba(15,23,42,.22);font:14px/1.5 system-ui,sans-serif}
    #fsg-privacy-consent[hidden],#fsg-privacy-settings[hidden]{display:none}
    #fsg-privacy-consent h2{font-size:18px;margin:0 0 8px}
    #fsg-privacy-consent p{margin:7px 0 12px}
    #fsg-privacy-consent .fsg-consent-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
    #fsg-privacy-consent button,#fsg-privacy-settings{border:1px solid #334155;border-radius:9px;padding:9px 12px;background:#fff;color:#17243a;font:600 13px system-ui,sans-serif;cursor:pointer}
    #fsg-privacy-consent button:focus-visible,#fsg-privacy-settings:focus-visible,#fsg-privacy-consent input:focus-visible{outline:3px solid #38bdf8;outline-offset:2px}
    #fsg-privacy-consent button[data-primary=true]{background:#12345a;color:#fff;border-color:#12345a}
    #fsg-privacy-consent .fsg-consent-options{display:grid;gap:10px;padding:12px 0;border-top:1px solid #e2e8f0}
    #fsg-privacy-consent label{display:flex;align-items:center;gap:9px}
    #fsg-privacy-consent input{width:18px;height:18px}
    #fsg-privacy-consent small{display:block;color:#475569;margin-top:10px}
    #fsg-privacy-settings{position:fixed;z-index:100499;right:14px;bottom:14px;box-shadow:0 4px 18px rgba(15,23,42,.18)}
    @media(max-width:520px){#fsg-privacy-consent{left:8px;right:8px;bottom:8px;padding:14px}#fsg-privacy-consent .fsg-consent-actions button{flex:1 1 42%}#fsg-privacy-settings{right:8px;bottom:8px}}
  `;
  doc.head?.appendChild(style);

  const panel = doc.createElement("section");
  panel.id = "fsg-privacy-consent";
  panel.setAttribute("role", "region");
  panel.setAttribute("aria-label", "Privacy choices");
  panel.hidden = Boolean(consent);
  const title = doc.createElement("h2");
  const body = doc.createElement("p");
  const options = doc.createElement("div");
  options.className = "fsg-consent-options";
  options.hidden = true;
  const makeChoice = (id, purpose, disabled = false) => {
    const label = doc.createElement("label");
    const input = doc.createElement("input");
    input.type = "checkbox";
    input.id = id;
    input.checked = purpose === "essential" ? true : Boolean(consent?.[purpose]);
    input.disabled = disabled;
    label.append(input, doc.createTextNode(" "));
    const text = doc.createElement("span");
    label.appendChild(text);
    options.appendChild(label);
    return { input, text };
  };
  const essential = makeChoice("fsg-consent-essential", "essential", true);
  const analytics = makeChoice("fsg-consent-analytics", "analytics");
  const advertising = makeChoice("fsg-consent-advertising", "advertising");
  const note = doc.createElement("small");
  const actions = doc.createElement("div");
  actions.className = "fsg-consent-actions";
  const button = (id, primary, handler) => {
    const b = doc.createElement("button");
    b.id = id;
    b.type = "button";
    if (primary) b.dataset.primary = "true";
    b.addEventListener("click", handler);
    actions.appendChild(b);
    return b;
  };
  const reject = button("fsg-consent-reject", false, () => finish({ analytics: false, advertising: false }));
  const customize = button("fsg-consent-customize", false, () => { expanded = !expanded; options.hidden = !expanded; updateText(); });
  const save = button("fsg-consent-save", true, () => finish({ analytics: analytics.input.checked, advertising: advertising.input.checked }));
  const accept = button("fsg-consent-accept", true, () => finish({ analytics: true, advertising: true }));
  panel.append(title, body, options, note, actions);
  doc.body?.appendChild(panel);

  const settings = doc.createElement("button");
  settings.id = "fsg-privacy-settings";
  settings.type = "button";
  settings.hidden = !consent;
  settings.addEventListener("click", () => { analytics.input.checked = Boolean(consent?.analytics); advertising.input.checked = Boolean(consent?.advertising); expanded = true; panel.hidden = false; options.hidden = false; updateText(); save.focus(); });
  doc.body?.appendChild(settings);

  function updateText() {
    const t = COPY[lang()];
    title.textContent = t.title; body.textContent = t.body;
    essential.text.textContent = t.essential; analytics.text.textContent = t.analytics; advertising.text.textContent = t.advertising;
    note.textContent = t.note; reject.textContent = t.reject; customize.textContent = t.customize;
    save.textContent = t.save; accept.textContent = t.accept; settings.textContent = t.settings;
    save.hidden = !expanded; accept.hidden = expanded; reject.hidden = expanded;
    customize.hidden = expanded;
  }
  function finish(choices) {
    consent = saveConsent(storage, choices);
    panel.hidden = true; settings.hidden = false; expanded = false; options.hidden = true;
    updateText();
    try { globalThis.dispatchEvent?.(new CustomEvent("fsg:consent-changed", { detail: { ...consent } })); } catch {}
  }
  updateText();
  doc.getElementById("language")?.addEventListener("change", updateText);
  return { getConsent: () => consent, hasConsent: purpose => hasConsent(consent, purpose), openSettings: () => settings.click() };
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const start = () => {
    let storage = null;
    try { storage = window.localStorage; } catch {}
    const manager = initConsentManager(document, storage);
    if (manager) window.FSGConsent = manager;
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}
