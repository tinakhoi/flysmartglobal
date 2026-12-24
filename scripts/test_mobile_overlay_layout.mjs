import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const navCss = await readFile(new URL("../traveler-navigation.css", import.meta.url), "utf8");
const mobileCss = await readFile(new URL("../mobile-first-home.css", import.meta.url), "utf8");
const trips = await readFile(new URL("../my-trips.js", import.meta.url), "utf8");
const accountWallet = await readFile(new URL("../account-wallet.js", import.meta.url), "utf8");

test("five-item dock and AI launcher do not occupy the same mobile position", () => {
  assert.match(navCss, /\.fsg-traveler-nav__mobile-dock\{position:fixed;z-index:9990/);
  assert.match(navCss, /env\(safe-area-inset-bottom\)/);
  assert.match(navCss, /#fsg-ai-button\{[\s\S]*bottom:calc\(96px \+ env\(safe-area-inset-bottom\)\)!important/);
  assert.match(navCss, /#fgGlobalSearchButton\{display:none!important\}/);
  assert.match(mobileCss, /#fsg-ai-button\{[\s\S]*width:48px!important;[\s\S]*height:48px!important/);
  assert.match(mobileCss, /bottom:calc\(104px \+ env\(safe-area-inset-bottom\)\)!important/);
});

test("AI assistant behaves as an accessible dialog with explicit close and Escape", () => {
  assert.match(html, /id="fsg-ai-button"[^>]*aria-label="Open AI Travel Assistant"/);
  assert.match(html, /id="fsg-ai-panel"[^>]*role="dialog"[^>]*aria-modal="true"[^>]*aria-hidden="true"/);
  assert.match(html, /id="fsg-ai-close"[^>]*aria-label="Close AI Travel Assistant"/);
  assert.match(html, /function closeAssistant\(\)[\s\S]*aria-hidden','true'[\s\S]*aiButton\.focus\(\)/);
  assert.match(html, /event\.key==='Escape'&&panel\.style\.display==='flex'/);
  assert.match(html, /document\.body\.classList\.add\('fsg-ai-open'\)/);
  assert.match(html, /document\.body\.classList\.remove\('fsg-ai-open'\)/);
});

test("opening My Trip or My World closes AI and locks background scrolling", () => {
  assert.match(trips, /fsg-ai-close/);
  assert.match(trips, /document\.body\.classList\.add\("fsg-modal-open"\)/);
  assert.match(trips, /document\.body\.classList\.remove\("fsg-modal-open"\)/);
  assert.match(html, /document\.getElementById\("fsg-ai-close"\)\?\.click\(\)/);
  assert.match(html, /document\.body\.classList\.add\("fsg-modal-open"\)/);
  assert.match(html, /document\.body\.classList\.remove\("fsg-modal-open"\)/);
  assert.match(mobileCss, /body\.fsg-modal-open,body\.fsg-ai-open\{overflow:hidden!important/);
});

test("My Trip, My World and AI dialogs contain keyboard focus", () => {
  assert.ok(trips.includes('modal.addEventListener("keydown"'), "My Trip must contain Tab focus");
  assert.ok(html.includes('worldPanel.addEventListener("keydown"'), "My World must contain Tab focus");
  assert.ok(html.includes("panel.addEventListener('keydown'"), "AI Assistant must contain Tab focus");
});

test("Account opens as an accessible modal and restores focus on close", () => {
  assert.match(accountWallet, /panel\.setAttribute\("role","dialog"\)/);
  assert.match(accountWallet, /panel\.setAttribute\("aria-modal","true"\)/);
  assert.match(accountWallet, /panel\.setAttribute\("aria-hidden","true"\)/);
  assert.match(accountWallet, /function openAccountPanel\([\s\S]*fsg-modal-open/);
  assert.match(accountWallet, /function closeAccountPanel\([\s\S]*lastAccountFocus\.focus\(\)/);
  assert.match(accountWallet, /event\.key==="Escape"[\s\S]*closeAccountPanel\(\)/);
  assert.match(accountWallet, /event\.key==="Tab"[\s\S]*accountFocusable\(\)/);
});

test("mobile modal content remains scrollable and within the visible viewport", () => {
  assert.match(mobileCss, /\.fsg-trips-box,\.fsg-world-box\{[\s\S]*max-height:calc\(100dvh - 30px\);[\s\S]*overflow-y:auto/);
  assert.match(mobileCss, /#fsg-account-panel \.fsg-account-box,#fsg-wallet-panel \.fsg-wallet-box/);
  assert.match(mobileCss, /max-height:calc\(100dvh - 32px\)/);
  assert.match(navCss, /body\.fsg-more-menu-open #fsg-ai-button,\s*body\.fsg-more-menu-open #fsg-ai-panel\{display:none!important/);
});
