// Make this locale prefix a concrete Pages route so its sibling _middleware.js
// runs before the static asset is served. Middleware alone does not register a route.
export function onRequest(context) {
  return context.next();
}
