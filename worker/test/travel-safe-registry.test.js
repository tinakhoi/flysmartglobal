import test from "node:test";
import assert from "node:assert/strict";
import { reviewTravelSafeRegistry, travelSafeEvidenceUrlIsValid } from "../src/travel-safe-registry.js";

function fakeDb(options = {}) {
  const calls = [];
  const batches = [];
  const recordExists = options.recordExists !== false;
  const rights = options.rights || {
    commercial_use: true,
    storage_allowed: true,
    modification_allowed: true,
    redistribution_allowed: true,
    attribution_required: true,
    attribution_implemented: true,
    share_alike_required: true,
    share_alike_implemented: true
  };
  const licenseStatus = options.licenseStatus || "approved";
  const db = {
    calls,
    batches,
    async batch(statements) {
      const entries = statements.map(statement => ({sql:statement.sql,args:statement.args}));
      batches.push(entries);
      return entries.map(() => ({success:true,meta:{changes:1}}));
    },
    prepare(sql) {
      const statement = {
        sql,
        args: [],
        bind(...args) { this.args = args; return this; },
        async first() {
          if (!recordExists) return null;
          if (sql.includes("SELECT * FROM travel_safe_licenses")) {
            return { id: this.args[0], version: "1.0", rights_json: JSON.stringify(rights) };
          }
          if (sql.includes("SELECT * FROM travel_safe_sources")) {
            return { id: this.args[0], license_id: "lic-1" };
          }
          if (sql.includes("SELECT review_status FROM travel_safe_licenses")) {
            return { review_status: licenseStatus };
          }
          return { id: this.args[0] };
        },
        async run() {
          calls.push({ sql, args: this.args });
          return { success: true, meta: { changes: 1 } };
        }
      };
      return statement;
    }
  };
  return db;
}

const approval = {
  decision: "approve",
  evidenceUrl: "https://example.gov/terms",
  note: "Reviewed official terms and confirmed the applicable reuse and redistribution permissions."
};

test("approval requires HTTPS evidence and a meaningful review note", async () => {
  const db = fakeDb();
  const result = await reviewTravelSafeRegistry({ DB: db }, { id: "root-1", role: "super_admin" }, {
    kind: "license", id: "lic-1", ...approval, evidenceUrl: "http://example.com", note: "Reviewed"
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 400);
  assert.equal(db.calls.length, 0);
});

test("only super admin can approve publication", async () => {
  const result = await reviewTravelSafeRegistry({ DB: fakeDb() }, { id: "admin-1", role: "admin" }, {
    kind: "source", id: "src-1", ...approval
  });
  assert.equal(result.status, 403);
});

test("licence approval is blocked when the exact version is unknown", async () => {
  const db = fakeDb();
  db.prepare = (sql) => ({
    args: [],
    bind(...args) { this.args=args; return this; },
    async first() { return { id:this.args[0], version:"unspecified", rights_json:JSON.stringify({commercial_use:true,storage_allowed:true,modification_allowed:true,redistribution_allowed:true,attribution_required:true,attribution_implemented:true,share_alike_required:false,share_alike_implemented:false}) }; },
    async run() { return {success:true}; }
  });
  const result = await reviewTravelSafeRegistry({DB:db},{id:"root-1",role:"super_admin"},{kind:"license",id:"lic-1",...approval});
  assert.equal(result.status,409);
  assert.equal(db.calls.length,0);
});

test("licence approval is blocked unless every required right is explicitly true", async () => {
  const rights = { commercial_use: true, storage_allowed: true, modification_allowed: true, redistribution_allowed: false, attribution_required: true, attribution_implemented: true, share_alike_required: true, share_alike_implemented: true };
  const db = fakeDb({ rights });
  const result = await reviewTravelSafeRegistry({ DB: db }, { id: "root-1", role: "super_admin" }, {
    kind: "license", id: "lic-1", ...approval
  });
  assert.equal(result.status, 409);
  assert.equal(db.calls.length, 0);
});

test("licence requiring attribution cannot be approved until attribution is implemented", async () => {
  const rights = {commercial_use:true,storage_allowed:true,modification_allowed:true,redistribution_allowed:true,attribution_required:true,attribution_implemented:false,share_alike_required:false,share_alike_implemented:false};
  const db = fakeDb({rights});
  const result = await reviewTravelSafeRegistry({DB:db},{id:"root-1",role:"super_admin"},{kind:"license",id:"lic-1",...approval});
  assert.equal(result.status,409);
  assert.equal(db.batches.length,0);
});

test("public-domain licence with attribution explicitly not required can pass the attribution gate", async () => {
  const rights = {commercial_use:true,storage_allowed:true,modification_allowed:true,redistribution_allowed:true,attribution_required:false,share_alike_required:false};
  const db = fakeDb({rights});
  const result = await reviewTravelSafeRegistry({DB:db},{id:"root-1",role:"super_admin"},{kind:"license",id:"lic-1",...approval});
  assert.equal(result.ok,true);
  assert.equal(result.status,"approved");
  assert.equal(db.batches.length,1);
});
test("ODbL licence approval is blocked until share-alike compliance is implemented", async () => {
  const rights = { commercial_use:true, storage_allowed:true, modification_allowed:true, redistribution_allowed:true, attribution_required:true, attribution_implemented:true, share_alike_required:true, share_alike_implemented:false };
  const db = fakeDb({ rights });
  const result = await reviewTravelSafeRegistry({ DB: db }, { id:"root-1", role:"super_admin" }, { kind:"license", id:"lic-1", ...approval });
  assert.equal(result.status,409);
  assert.equal(db.calls.length,0);
});

test("approved licence is updated and audited with evidence", async () => {
  const db = fakeDb();
  const result = await reviewTravelSafeRegistry({ DB: db }, { id: "root-1", role: "super_admin" }, {
    kind: "license", id: "lic-1", ...approval
  });
  assert.equal(result.ok, true);
  assert.equal(result.status, "approved");
  assert.equal(db.batches.length, 1, "registry update and audit must share one D1 transaction");
  assert.equal(db.batches[0].length, 2);
  assert.match(db.batches[0][0].sql, /UPDATE travel_safe_licenses/);
  assert.match(db.batches[0][1].sql, /travel_safe_registry_audit/);
  assert.match(db.batches[0][1].sql, /WHERE changes\(\)=1/);
});

test("review rejects a stale registry update when the atomic batch reports no updated row", async () => {
  const db = fakeDb();
  db.batch = async statements => {
    db.batches.push(statements.map(statement => ({sql:statement.sql,args:statement.args})));
    return [{success:true,meta:{changes:0}},{success:true,meta:{changes:0}}];
  };
  const result = await reviewTravelSafeRegistry({DB:db},{id:"root-1",role:"super_admin"},{kind:"license",id:"lic-1",...approval});
  assert.equal(result.ok,false);
  assert.equal(result.status,409);
  assert.match(result.error,/changed during review/);
  assert.equal(db.batches.length,1);
});

test("source approval requires a linked approved licence", async () => {
  const db = fakeDb({ licenseStatus: "pending" });
  const result = await reviewTravelSafeRegistry({ DB: db }, { id: "root-1", role: "super_admin" }, {
    kind: "source", id: "src-1", ...approval
  });
  assert.equal(result.status, 409);
  assert.equal(db.calls.length, 0);
});

test("source with an approved licence can be approved and audited", async () => {
  const db = fakeDb();
  const result = await reviewTravelSafeRegistry({ DB: db }, { id: "root-1", role: "super_admin" }, {
    kind: "source", id: "src-1", ...approval
  });
  assert.equal(result.ok, true);
  assert.equal(result.status, "approved");
  assert.equal(db.batches.length, 1, "source status and audit must be atomic");
  assert.match(db.batches[0][0].sql, /UPDATE travel_safe_sources/);
  assert.match(db.batches[0][1].sql, /travel_safe_registry_audit/);
});

test("unknown records are rejected and non-super-admin cannot suspend", async () => {
  const missing = await reviewTravelSafeRegistry({ DB: fakeDb({ recordExists: false }) }, { id: "root-1", role: "super_admin" }, {
    kind: "source", id: "missing", decision: "needs_review", note: ""
  });
  assert.equal(missing.status, 404);
  const denied = await reviewTravelSafeRegistry({ DB: fakeDb() }, { id: "admin-1", role: "admin" }, {
    kind: "source", id: "src-1", decision: "suspend"
  });
  assert.equal(denied.status, 403);
});

test("evidence URLs reject unsafe schemes and credentials", () => {
  assert.equal(travelSafeEvidenceUrlIsValid("https://example.gov/terms"), true);
  assert.equal(travelSafeEvidenceUrlIsValid("javascript:alert(1)"), false);
  assert.equal(travelSafeEvidenceUrlIsValid("https://user:pass@example.gov"), false);
});


test("licence review uses optimistic version and rights guards at write time", async () => {
  const db = fakeDb();
  const result = await reviewTravelSafeRegistry({ DB: db }, { id: "root-1", role: "super_admin" }, {
    kind: "license", id: "lic-1", ...approval
  });
  assert.equal(result.ok, true);
  const update = db.batches[0][0];
  assert.match(update.sql, /version IS \?/);
  assert.match(update.sql, /rights_json IS \?/);
  assert.deepEqual(update.args.slice(-2), ["1.0", JSON.stringify({
    commercial_use: true,
    storage_allowed: true,
    modification_allowed: true,
    redistribution_allowed: true,
    attribution_required: true,
    attribution_implemented: true,
    share_alike_required: true,
    share_alike_implemented: true
  })]);
});

test("source approval rechecks its linked licence inside the atomic update", async () => {
  const db = fakeDb();
  const result = await reviewTravelSafeRegistry({ DB: db }, { id: "root-1", role: "super_admin" }, {
    kind: "source", id: "src-1", ...approval
  });
  assert.equal(result.ok, true);
  const update = db.batches[0][0];
  assert.match(update.sql, /license_id=\?/);
  assert.match(update.sql, /EXISTS \(SELECT 1 FROM travel_safe_licenses/);
  assert.match(update.sql, /review_status='approved'/);
  assert.deepEqual(update.args.slice(-3), ["lic-1", "approved", "lic-1"]);
});
