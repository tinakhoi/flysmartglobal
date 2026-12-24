import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../contact/index.html", import.meta.url), "utf8");

test("contact success state distinguishes saved ticket from each email delivery outcome", () => {
  assert.match(page, /d\.adminNotificationStatus===\"failed\"/);
  assert.match(page, /d\.adminNotificationStatus!==\"accepted\"/);
  assert.match(page, /d\.emailStatus===\"accepted\"/);
  assert.match(page, /quota_reached/);
  assert.match(page, /quota_unavailable/);
  assert.match(page, /internal support notification could not be sent/);
  assert.match(page, /internal support email is not configured/);
  assert.match(page, /confirmation email has been accepted for delivery/);
});

test("contact email outcome explanations are localized in Spanish and Vietnamese", () => {
  assert.match(page, /Tu solicitud se guardó, pero no se pudo enviar la notificación interna al equipo de soporte/);
  assert.match(page, /Yêu cầu đã được lưu, nhưng thông báo nội bộ cho đội ngũ hỗ trợ không gửi được/);
  assert.match(page, /internal support email is not configured/);
});
