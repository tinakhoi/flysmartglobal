import { onRequest as handlePagesRequest } from "../_middleware.js";

export async function onRequest(context) {
  return handlePagesRequest(context);
}
