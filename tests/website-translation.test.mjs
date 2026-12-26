import test from "node:test";
import assert from "node:assert/strict";
import { safePublicHttps, extractReadableBlocks } from "../worker/src/website-translation.js";

test("website reader accepts public HTTPS pages only",()=>{
  assert.equal(safePublicHttps("https://example.com/travel").hostname,"example.com");
  for(const value of ["http://example.com","file:///etc/passwd","https://localhost","https://127.0.0.1","https://10.0.0.4","https://192.168.1.2","https://169.254.169.254","https://user:pass@example.com"]) assert.equal(safePublicHttps(value),null,value);
});

test("website reader extracts readable headings, paragraphs and links without scripts",()=>{
  const result=extractReadableBlocks('<title>Trip &amp; Travel</title><script>alert(1)</script><h1>Welcome</h1><p>Plan your journey.</p><a href="https://example.com/guide?ref=abc">Read the guide</a>');
  assert.equal(result.title,"Trip & Travel");
  assert.equal(result.blocks.length,3);
  assert.equal(result.blocks[0].text,"Welcome");
  assert.equal(result.blocks[1].text,"Plan your journey.");
  assert.equal(result.blocks[2].href,"https://example.com/guide?ref=abc");
});
