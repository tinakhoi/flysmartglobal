const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const projectName = "flysmartglobal";
const buildCommand = "node scripts/build-pages.mjs";
const destinationDir = "dist";
if (!accountId || !token) throw new Error("Cloudflare Pages configuration secrets are missing from GitHub Actions.");

const endpoint = "https://api.cloudflare.com/client/v4/accounts/" + accountId + "/pages/projects/" + projectName;
async function request(method, body) {
  const response = await fetch(endpoint, {
    method,
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.success) {
    const errors = Array.isArray(data?.errors) ? data.errors.map(item => item.message || item.code).join("; ") : "Unknown Cloudflare API error";
    throw new Error("Cloudflare Pages project configuration " + method + " failed (HTTP " + response.status + "): " + errors);
  }
  return data.result;
}

const before = await request("GET");
const current = before.build_config || {};
console.log("Current Pages build settings:", JSON.stringify({
  build_command: current.build_command || "",
  destination_dir: current.destination_dir || "",
  root_dir: current.root_dir || "/",
  uses_functions: before.uses_functions,
  preview_fail_open: before.deployment_configs?.preview?.fail_open,
  production_fail_open: before.deployment_configs?.production?.fail_open
}));
if (current.build_command !== buildCommand || current.destination_dir !== destinationDir) {
  await request("PATCH", { build_config: { build_command: buildCommand, destination_dir: destinationDir } });
}

// Cloudflare requires fail_open to be identical for Preview and Production.
// Keep both existing settings unchanged here; the Preview workflow must
// validate the real Functions response and fail rather than accept HTML.
const after = await request("GET");
if (after.build_config?.build_command !== buildCommand || after.build_config?.destination_dir !== destinationDir) {
  throw new Error("Cloudflare Pages did not persist the required build command and dist/ output directory.");
}
console.log("Cloudflare Pages fail_open settings (diagnostic only; unchanged):", JSON.stringify({
  preview: after.deployment_configs?.preview?.fail_open,
  production: after.deployment_configs?.production?.fail_open
}));
console.log("Verified Pages build command:", after.build_config.build_command);
console.log("Verified Pages output directory:", after.build_config.destination_dir);
console.log("The next source deployment will publish dist/ while keeping root functions/ available to Pages.");
