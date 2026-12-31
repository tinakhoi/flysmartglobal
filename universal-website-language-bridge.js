/* FLYSMARTGLOBAL Universal Website Language Bridge.
 * Reads the platform locale and hands off partner links using only verified,
 * provider-native locale paths. Opaque affiliate short links are never changed.
 * Public external pages open in the FSG reader; transactional paths stay on the provider.
 * Affiliate query strings are preserved; the reader never receives provider cookies.
 */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && root.document) api.install(root);
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const SUPPORTED = Object.freeze(["en", "vi", "de", "fr", "es", "zh-cn", "zh-tw", "ja", "ko", "it", "pt", "ru", "ar", "th", "id"]);
  const VERSION = "2.0.0";
  const SHORT_LINK_HOSTS = Object.freeze(["tpo.li"]);
  // Only strategies with a verified native locale route are enabled.
  const PROVIDERS = Object.freeze({
    kkday: Object.freeze({hosts:Object.freeze(["kkday.com"]),locales:Object.freeze({en:"en",vi:"vi"}),strategy:"root-path-only"}),
    tiqets: Object.freeze({hosts:Object.freeze(["tiqets.com"]),locales:Object.freeze({en:"en",es:"es"}),strategy:"leading-locale-path"}),
    klook: Object.freeze({hosts:Object.freeze(["klook.com"]),strategy:"manual-selector"}),
    airalo: Object.freeze({hosts:Object.freeze(["airalo.com"]),strategy:"unverified-url-locale"}),
    localrent: Object.freeze({hosts:Object.freeze(["localrent.com"]),strategy:"unverified-url-locale"}),
    kiwitaxi: Object.freeze({hosts:Object.freeze(["kiwitaxi.com"]),strategy:"unverified-url-locale"})
  });
  function normalizeLanguage(value) {
    const raw=String(value||"").trim().toLowerCase().replace(/_/g,"-");
    if(raw==="zh"||raw==="zh-hans"||raw==="zh-sg")return "zh-cn";
    if(raw==="zh-hant"||raw==="zh-hk"||raw==="zh-mo")return "zh-tw";
    if(SUPPORTED.includes(raw))return raw;
    const base=raw.split("-")[0];
    return SUPPORTED.includes(base)?base:"en";
  }
  function hostnameMatches(hostname,domain) {
    const host=String(hostname||"").toLowerCase().replace(/^www\./,"");
    return host===domain||host.endsWith("."+domain);
  }
  function isShortLink(hostname) { return SHORT_LINK_HOSTS.some(domain=>hostnameMatches(hostname,domain)); }
  function providerForHost(hostname) {
    if(isShortLink(hostname))return "affiliate-shortlink";
    for(const [name,provider] of Object.entries(PROVIDERS))
      if(provider.hosts.some(domain=>hostnameMatches(hostname,domain)))return name;
    return "";
  }
  function setLeadingLocale(pathname,locale) {
    const segments=String(pathname||"/").split("/");
    if(segments.length>1&&/^(en|es|vi|en-us|en-gb)$/i.test(segments[1])){segments[1]=locale;return segments.join("/")||"/";}
    if(pathname===""||pathname==="/")return "/"+locale+"/";
    return null;
  }
  function shouldOpenOriginal(url) {
    if (!url || isShortLink(url.hostname)) return true;
    const affiliateParameters = new Set(["marker","subid","sub_id","aid","cid","clickref","partner","affiliate","affiliate_id","campaign","campaign_id","refid","tag","trs"]);
    for (const key of url.searchParams.keys()) if (affiliateParameters.has(key.toLowerCase())) return true;
    return ["login","signin","sign-in","checkout","payment","payments","booking","bookings","reservation","reservations","cart","account","register"].some(part=>url.pathname.toLowerCase().split("/").includes(part));
  }
  function shouldBypassReader(url,bridgeStatus) {
    // A verified provider-native locale URL must reach the partner directly;
    // the Reader would otherwise discard the provider locale handoff and cookies.
    return Boolean(url && (shouldOpenOriginal(url) || bridgeStatus==="native-locale-path"));
  }
  function resolvePartnerUrl(input,requestedLanguage) {
    const language=normalizeLanguage(requestedLanguage);
    let url;
    try{url=new URL(String(input));}catch(_){return {url:String(input),changed:false,provider:"",language,reason:"invalid-url"};}
    if(url.protocol!=="https:"&&url.protocol!=="http:")return {url:url.href,changed:false,provider:"",language,reason:"non-web-url"};
    const providerName=providerForHost(url.hostname);
    if(!providerName)return {url:url.href,changed:false,provider:"",language,reason:"not-a-known-partner"};
    if(providerName==="affiliate-shortlink")return {url:url.href,changed:false,provider:providerName,language,reason:"opaque-affiliate-shortlink"};
    const provider=PROVIDERS[providerName];
    if(!provider.locales||!provider.locales[language])return {url:url.href,changed:false,provider:providerName,language,reason:"locale-not-verified"};
    const locale=provider.locales[language];let nextPath=null;
    if(provider.strategy==="root-path-only"){
      // KKday /vi is verified. Do not guess product deep-link paths or slugs.
      if(url.pathname==="/"||/^\/(en|vi)\/?$/i.test(url.pathname))nextPath="/"+locale;
    }else if(provider.strategy==="leading-locale-path")nextPath=setLeadingLocale(url.pathname,locale);
    if(!nextPath||nextPath===url.pathname)return {url:url.href,changed:false,provider:providerName,language,reason:"no-safe-native-route"};
    const original=url.href;url.pathname=nextPath;
    return {url:url.href,changed:url.href!==original,provider:providerName,language,reason:url.href!==original?"native-locale-path":"already-localized"};
  }
  function install(win) {
    if(!win||!win.document||win.__FSG_UNIVERSAL_WEBSITE_LANGUAGE_BRIDGE__)return win&&win.FSGUniversalWebsiteLanguageBridge;
    const doc=win.document,storageKey="fsg_language";
    function currentLanguage(){
      if(win.FSG_ROUTE_LOCALE)return normalizeLanguage(win.FSG_ROUTE_LOCALE);
      const select=doc.getElementById("language");
      if(select&&SUPPORTED.includes(String(select.value).toLowerCase()))return normalizeLanguage(select.value);
      const firstPathSegment=String(win.location&&win.location.pathname||"/").split("/").filter(Boolean)[0]||"";
      if(SUPPORTED.includes(firstPathSegment.toLowerCase()))return normalizeLanguage(firstPathSegment);
      try{const saved=win.localStorage&&win.localStorage.getItem(storageKey);if(saved&&SUPPORTED.includes(String(saved).toLowerCase()))return normalizeLanguage(saved);}catch(_){}
      return "en";
    }
    function prepare(link){
      if(!link||!link.getAttribute||!link.getAttribute("href"))return null;
      if(link.dataset&&link.dataset.fsgBridgeSkip==="true")return null;
      let original;try{original=new URL(link.getAttribute("href"),win.location.href);}catch(_){return null;}
      if(original.origin===win.location.origin)return null;
      if(link.hasAttribute("download")||link.closest('[translate="no"],.notranslate'))return null;
      const base=link.dataset&&link.dataset.fsgBridgeOriginal?link.dataset.fsgBridgeOriginal:original.href;
      const result=resolvePartnerUrl(base,currentLanguage());
      if(link.dataset){link.dataset.fsgBridgeOriginal=base;link.dataset.fsgBridgeProvider=result.provider;link.dataset.fsgBridgeLanguage=result.language;link.dataset.fsgBridgeStatus=result.reason;}
      if(result.changed&&result.url!==link.href)link.href=result.url;
      else if(!result.changed&&link.href!==base&&link.dataset&&link.dataset.fsgBridgeOriginal)link.href=base;
      return result;
    }
    function scan(rootNode){
      const scope=rootNode||doc;
      if(scope.matches&&scope.matches("a[href]"))prepare(scope);
      if(scope.querySelectorAll)scope.querySelectorAll("a[href]").forEach(prepare);
    }
    function readerUrl(input){
      const original=new URL(String(input),win.location.href);
      return "/website-translation/?url="+encodeURIComponent(original.href)+"&lang="+encodeURIComponent(currentLanguage());
    }
    function handleExternalClick(event){
      if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      const link=event.target&&event.target.closest?event.target.closest("a[href]"):null;
      if(!link||link.dataset.fsgBridgeSkip==="true"||link.hasAttribute("download")||link.closest('[translate="no"],.notranslate'))return;
      let destination;try{destination=new URL(link.dataset.fsgBridgeOriginal||link.href,win.location.href)}catch(_){return}
      if((destination.protocol!=="https:"&&destination.protocol!=="http:")||destination.origin===win.location.origin||shouldBypassReader(destination,link.dataset.fsgBridgeStatus))return;
      event.preventDefault();
      const reader=readerUrl(destination.href);
      if(link.target==="_blank"){win.open(reader,"_blank","noopener,noreferrer");return;}
      win.location.assign(reader);
    }
    function refresh(){scan(doc);return currentLanguage();}
    const api=Object.freeze({version:VERSION,supportedLanguages:SUPPORTED,language:currentLanguage,resolve:resolvePartnerUrl,readerUrl,providerForHost,shouldOpenOriginal,scan,refresh,adapters:PROVIDERS});
    win.__FSG_UNIVERSAL_WEBSITE_LANGUAGE_BRIDGE__=true;
    win.FSGUniversalWebsiteLanguageBridge=api;
    // Backward-compatible API name; public readable pages open in the FSG translation reader.
    win.FSGExternalSourceTranslation=Object.freeze({language:currentLanguage,resolve:resolvePartnerUrl,scan,refresh});
    const select=doc.getElementById("language");
    if(select)select.addEventListener("change",refresh);
    win.addEventListener("fsg:language-changed",refresh);
    doc.addEventListener("click",handleExternalClick,true);
    if(doc.readyState==="loading")doc.addEventListener("DOMContentLoaded",()=>scan(doc),{once:true});else scan(doc);
    if(typeof win.MutationObserver==="function"&&doc.documentElement){
      const observer=new win.MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node&&node.nodeType===1)scan(node);})));
      observer.observe(doc.documentElement,{childList:true,subtree:true});
    }
    return api;
  }
  return Object.freeze({version:VERSION,supportedLanguages:SUPPORTED,normalizeLanguage,providerForHost,resolvePartnerUrl,shouldOpenOriginal,shouldBypassReader,install,adapters:PROVIDERS});
});
