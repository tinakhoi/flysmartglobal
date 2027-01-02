"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const bridge=require("../universal-website-language-bridge.js");
test("normalizes platform language values",()=>{assert.equal(bridge.normalizeLanguage("vi-VN"),"vi");assert.equal(bridge.normalizeLanguage("ES_mx"),"es");assert.equal(bridge.normalizeLanguage("fr"),"fr");assert.equal(bridge.normalizeLanguage("zh-CN"),"zh-cn");assert.equal(bridge.normalizeLanguage("zh_TW"),"zh-tw");assert.equal(bridge.normalizeLanguage("ar-EG"),"ar");});
test("localizes verified KKday Vietnamese homepage without losing affiliate parameters",()=>{const input="https://www.kkday.com/?cid=620597&clickref=fsg%2Fcampaign&currency=USD#deals";const result=bridge.resolvePartnerUrl(input,"vi");const url=new URL(result.url);assert.equal(result.changed,true);assert.equal(url.pathname,"/vi");assert.equal(url.searchParams.get("cid"),"620597");assert.equal(url.searchParams.get("clickref"),"fsg/campaign");assert.equal(url.searchParams.get("currency"),"USD");assert.equal(url.hash,"#deals");});
test("does not guess a KKday Spanish route or rewrite product deep links",()=>{const spanish=bridge.resolvePartnerUrl("https://www.kkday.com/","es");assert.equal(spanish.changed,false);assert.equal(spanish.reason,"locale-not-verified");const deep=bridge.resolvePartnerUrl("https://www.kkday.com/en/product/123?cid=55","vi");assert.equal(deep.changed,false);assert.equal(deep.reason,"no-safe-native-route");});
test("localizes Tiqets English/Spanish locale paths and preserves tracking",()=>{const input="https://www.tiqets.com/en/attractions-c123/?partner=abc&campaign_id=77#tickets";const result=bridge.resolvePartnerUrl(input,"es-MX");const url=new URL(result.url);assert.equal(result.changed,true);assert.equal(url.pathname,"/es/attractions-c123/");assert.equal(url.searchParams.get("partner"),"abc");assert.equal(url.searchParams.get("campaign_id"),"77");assert.equal(url.hash,"#tickets");});
test("does not invent a Vietnamese Tiqets locale",()=>{const result=bridge.resolvePartnerUrl("https://www.tiqets.com/en/","vi");assert.equal(result.changed,false);assert.equal(result.reason,"locale-not-verified");});
test("keeps opaque affiliate short links byte-for-byte intact",()=>{const input="https://klook.tpo.li/J6j8f2SN?sub_id=one&campaign=two";const result=bridge.resolvePartnerUrl(input,"vi");assert.equal(result.url,input);assert.equal(result.changed,false);assert.equal(result.reason,"opaque-affiliate-shortlink");});
test("does not rewrite providers without a verified URL locale strategy",()=>{const input="https://www.klook.com/en-US/activity/123/?aid=456";const result=bridge.resolvePartnerUrl(input,"vi");assert.equal(result.changed,false);assert.equal(result.reason,"locale-not-verified");assert.equal(new URL(result.url).searchParams.get("aid"),"456");});
test("leaves non-partner and non-http links unchanged",()=>{const normal="https://example.com/path?utm_source=fsg";const result=bridge.resolvePartnerUrl(normal,"vi");assert.equal(result.changed,false);assert.equal(result.reason,"not-a-known-partner");const mail=bridge.resolvePartnerUrl("mailto:help@example.com","vi");assert.equal(mail.changed,false);assert.equal(mail.reason,"non-web-url");});

test("opaque Travelpayouts affiliate short links bypass the translation reader",()=>{const url=new URL("https://tpo.li/abc123?marker=825546&subid=campaign-7");assert.equal(bridge.providerForHost(url.hostname),"affiliate-shortlink");assert.equal(bridge.shouldOpenOriginal(url),true);const resolved=bridge.resolvePartnerUrl(url.href,"vi");assert.equal(resolved.changed,false);assert.equal(resolved.url,url.href);assert.equal(new URL(resolved.url).searchParams.get("marker"),"825546");assert.equal(new URL(resolved.url).searchParams.get("subid"),"campaign-7");});
test("booking, checkout and account paths remain on the partner website",()=>{for(const path of ["/booking/confirm","/checkout","/account/login","/reservations"])assert.equal(bridge.shouldOpenOriginal(new URL("https://www.kkday.com"+path)),true,path);});
test("public partner content uses verified locale paths without losing affiliate parameters",()=>{const source="https://www.tiqets.com/en/paris-attractions-c66746/?partner=flysmart&ref=abc#details";const result=bridge.resolvePartnerUrl(source,"es");const localized=new URL(result.url);assert.equal(result.changed,true);assert.equal(localized.pathname,"/es/paris-attractions-c66746/");assert.equal(localized.searchParams.get("partner"),"flysmart");assert.equal(localized.searchParams.get("ref"),"abc");assert.equal(localized.hash,"#details");assert.equal(bridge.shouldOpenOriginal(localized),true,"tracked partner links must navigate directly so the provider can set attribution cookies");});
test("unverified partner locales are not guessed",()=>{const source="https://www.airalo.com/esim/united-states";const result=bridge.resolvePartnerUrl(source,"vi");assert.equal(result.changed,false);assert.equal(result.reason,"locale-not-verified");assert.equal(result.url,source);});

test("verified native partner locale routes bypass the reader while public pages still use it",()=>{const source="https://www.tiqets.com/en/paris-attractions-c66746/";const resolved=bridge.resolvePartnerUrl(source,"es");const localized=new URL(resolved.url);assert.equal(resolved.reason,"native-locale-path");assert.equal(bridge.shouldBypassReader(localized,resolved.reason),true,"verified partner locale routes must open directly on the provider");const publicPage=new URL("https://example.com/travel-guide");assert.equal(bridge.shouldBypassReader(publicPage,"not-a-known-partner"),false,"ordinary public pages remain eligible for the FSG Reader");const tracked=new URL("https://www.kkday.com/vi?cid=620597&clickref=fsg");assert.equal(bridge.shouldBypassReader(tracked,"native-locale-path"),true,"affiliate attribution must remain on the provider");});

test("all configured Travelpayouts shortlinks bypass the Reader without mutating affiliate URLs",()=>{
  const links=[
    "https://klook.tpo.li/J6j8f2SN",
    "https://kkday.tpo.li/57Qm6Uso",
    "https://tiqets.tpo.li/gIrl6alA",
    "https://kiwitaxi.tpo.li/2Fze38Lu",
    "https://localrent.tpo.li/5xKPxf9s",
    "https://airalo.tpo.li/FzRR9rih"
  ];
  for(const link of links){
    const resolved=bridge.resolvePartnerUrl(link,"vi");
    assert.equal(resolved.url,link,"affiliate shortlink and attribution token must remain byte-for-byte unchanged");
    assert.equal(bridge.shouldBypassReader(new URL(link),resolved.reason),true,"partner redirect must go directly to the affiliate provider");
  }
});
