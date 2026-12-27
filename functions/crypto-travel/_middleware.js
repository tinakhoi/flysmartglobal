import { handleDefaultPageRequest } from "../_shared/locale-middleware.js";

export function onRequest(context) {
  return handleDefaultPageRequest(context);
}
