/* FLYSMARTGLOBAL privacy-minimal affiliate click measurement.
 * Records outbound partner clicks only; never records names, email, IP, search terms or booking details.
 * Partner bookings/commissions must still arrive from verified partner reports.
 */
(function () {
  "use strict";
  if (window.__fsgAffiliateTrackingReady || window.__FSG_AFFILIATE_CLICK_TRACKER__) return;
  window.__fsgAffiliateTrackingReady = true;

  const providers = [
    { match: /aviasales\.com|jetradar\.com/i, provider: "Aviasales", category: "flights" },
    { match: /airalo\.com/i, provider: "Airalo", category: "esim" },
    { match: /kkday\.com|kkday\.tpo\.li/i, provider: "KKday", category: "tours" },
    { match: /klook\.com|klook\.tpo\.li/i, provider: "Klook", category: "tours" },
    { match: /tiqets\.com|tiqets\.tpo\.li/i, provider: "Tiqets", category: "tours" },
    { match: /localrent\.com|localrent\.tpo\.li/i, provider: "Localrent", category: "cars" },
    { match: /kiwitaxi\.com|kiwitaxi\.tpo\.li/i, provider: "Kiwitaxi", category: "transfers" },
    { match: /agoda\.com/i, provider: "Agoda", category: "hotels" },
    { match: /booking\.com/i, provider: "Booking.com", category: "hotels" },
    { match: /hotels\.com/i, provider: "Hotels.com", category: "hotels" },
    { match: /trip\.com/i, provider: "Trip.com", category: "hotels" },
    { match: /visitorscoverage\.com/i, provider: "VisitorsCoverage", category: "insurance" },
    { match: /safetywing\.com/i, provider: "SafetyWing", category: "insurance" },
    { match: /insuremytrip\.com/i, provider: "InsureMyTrip", category: "insurance" }
  ];

  function providerFor(href) {
    try {
      const url = new URL(href, location.href);
      if (url.origin === location.origin || !/^https?:$/.test(url.protocol)) return null;
      return providers.find(item => item.match.test(url.hostname + url.pathname)) || null;
    } catch (_) {
      return null;
    }
  }

  function record(item) {
    const firstPathSegment = location.pathname.split("/").filter(Boolean)[0] || "";
    const language = window.FSG_ROUTE_LOCALE || document.getElementById("language")?.value || firstPathSegment;
    const clickId = typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
          const r = Math.random() * 16 | 0;
          return (c === "x" ? r : (r & 3 | 8)).toString(16);
        });
    const payload = JSON.stringify({
      clickId,
      provider: item.provider,
      category: item.category,
      language: ["en", "es", "vi", "de", "fr", "zh-cn", "zh-tw", "ja", "ko", "it", "pt", "ru", "ar", "th", "id"].includes(language) ? language : "en",
      sourcePath: location.pathname.slice(0, 180) || "/"
    });
    try {
      if (navigator.sendBeacon) {
        const blob = new Blob([payload], { type: "application/json" });
        if (navigator.sendBeacon("/api/affiliate/click", blob)) return;
      }
    } catch (_) {}
    fetch("/api/affiliate/click", {
      method: "POST",
      credentials: "same-origin",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: payload
    }).catch(() => {});
  }

  document.addEventListener("click", function (event) {
    const anchor = event.target && event.target.closest
      ? event.target.closest("a[href]")
      : null;
    if (!anchor) return;
    const item = providerFor(anchor.href);
    if (item) record(item);
  }, true);
})();
