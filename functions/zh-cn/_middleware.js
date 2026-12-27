import { handleLocaleRequest } from "../_shared/locale-middleware.js";

export function onRequest(context) {
  return handleLocaleRequest(context, "zh-cn");
}
