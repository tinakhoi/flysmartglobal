"use strict";

(() => {
  if (!("serviceWorker" in navigator)) return;

  const language = () => {
    const selected = document.getElementById("language")?.value;
    return ["en", "es", "vi"].includes(selected) ? selected : "en";
  };

  const copy = {
    en: { install: "Install FLYSMARTGLOBAL", installing: "Install", close: "Not now" },
    es: { install: "Instalar FLYSMARTGLOBAL", installing: "Instalar", close: "Ahora no" },
    vi: { install: "Cài FLYSMARTGLOBAL", installing: "Cài đặt", close: "Để sau" }
  };

  let installPrompt = null;
  let banner = null;

  const isStandalone = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  function renderBanner() {
    if (!installPrompt || isStandalone() || !banner) return;
    const labels = copy[language()];
    banner.querySelector("[data-fsg-pwa-label]").textContent = labels.install;
    banner.querySelector("[data-fsg-pwa-install]").textContent = labels.installing;
    banner.querySelector("[data-fsg-pwa-close]").textContent = labels.close;
    banner.hidden = false;
  }

  function createBanner() {
    if (banner) return banner;
    const style = document.createElement("style");
    style.textContent = ".fsg-pwa-banner{position:fixed;z-index:9998;left:14px;right:14px;bottom:calc(78px + env(safe-area-inset-bottom));max-width:520px;margin:auto;padding:13px 14px;border:1px solid #cbd9ea;border-radius:15px;background:#fff;color:#10233f;box-shadow:0 12px 34px rgba(7,26,53,.2);display:flex;align-items:center;gap:10px;font:600 13px/1.4 Arial,sans-serif}.fsg-pwa-banner[hidden]{display:none}.fsg-pwa-banner strong{flex:1}.fsg-pwa-banner button{border:0;border-radius:9px;padding:10px 12px;font-weight:700;cursor:pointer}.fsg-pwa-install{background:#1769e0;color:#fff}.fsg-pwa-close{background:#edf2f8;color:#26364d}";
    document.head.appendChild(style);
    banner = document.createElement("aside");
    banner.className = "fsg-pwa-banner";
    banner.setAttribute("aria-label", "Install FLYSMARTGLOBAL");
    banner.hidden = true;
    banner.innerHTML = '<strong data-fsg-pwa-label></strong><button class="fsg-pwa-install" type="button" data-fsg-pwa-install></button><button class="fsg-pwa-close" type="button" data-fsg-pwa-close></button>';
    document.body.appendChild(banner);
    banner.querySelector("[data-fsg-pwa-close]").addEventListener("click", () => {
      banner.hidden = true;
      try { sessionStorage.setItem("fsg-pwa-dismissed", "1"); } catch (_) {}
    });
    banner.querySelector("[data-fsg-pwa-install]").addEventListener("click", async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      banner.hidden = true;
    });
    return banner;
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    try { if (sessionStorage.getItem("fsg-pwa-dismissed") === "1") return; } catch (_) {}
    installPrompt = event;
    createBanner();
    renderBanner();
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    if (banner) banner.hidden = true;
  });

  document.getElementById("language")?.addEventListener("change", renderBanner);
  window.addEventListener("fsg:language-changed", renderBanner);

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" })
      .catch(error => console.warn("FLYSMARTGLOBAL offline support unavailable:", error));
  }, { once: true });
})();
