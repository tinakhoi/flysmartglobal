export async function onRequest() {
  return Response.json(
    { ok: true, handler: "pages-functions", route: "runtime-probe" },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-FSG-PAGES-FUNCTIONS": "pages-runtime-probe"
      }
    }
  );
}
