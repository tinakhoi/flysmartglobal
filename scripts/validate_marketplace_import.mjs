#!/usr/bin/env node
/**
 * Validate a source-backed marketplace import file.
 * This tool never writes to D1 and never publishes imported records.
 * Input: JSON array or newline-delimited JSON (JSONL).
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const ALLOWED_SOURCE_TYPES = new Set(["partner", "data_provider", "editorial"]);
const IMPORTABLE_VERIFICATION = new Set(["unverified", "pending_review"]);
const IMPORTABLE_LISTING = new Set(["draft", "pending"]);
const MAX_RECORDS = 10000;
const MAX_AGE_DAYS = 180;

function normalize(value) {
  return String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function validHttps(value) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}
function isDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}(?:T.*Z)?$/.test(value) && Number.isFinite(Date.parse(value));
}
function parseInput(text) {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    const value = JSON.parse(trimmed);
    if (!Array.isArray(value)) throw new Error("JSON input must be an array.");
    return value;
  }
  return trimmed.split(/\r?\n/).filter(Boolean).map((line, index) => {
    try { return JSON.parse(line); }
    catch { throw new Error("Invalid JSON on line " + (index + 1) + "."); }
  });
}
export function validateRecords(records, now = Date.now()) {
  const errors = [], seen = new Map();
  if (!Array.isArray(records)) return { valid: false, count: 0, errors: ["Input must be an array."] };
  if (records.length > MAX_RECORDS) errors.push("Input exceeds the maximum of " + MAX_RECORDS + " records.");
  records.forEach((r, i) => {
    const at = "Record " + (i + 1) + ": ";
    if (!r || typeof r !== "object" || Array.isArray(r)) { errors.push(at + "must be an object."); return; }
    if (typeof r.legalName !== "string" || r.legalName.trim().length < 2 || r.legalName.length > 180) errors.push(at + "legalName must contain 2–180 characters.");
    if (typeof r.countryCode !== "string" || !/^[A-Z]{2}$/.test(r.countryCode)) errors.push(at + "countryCode must be an uppercase ISO alpha-2 code.");
    if (typeof r.city !== "string" || !r.city.trim() || r.city.length > 120) errors.push(at + "city is required and must be at most 120 characters.");
    if (!ALLOWED_SOURCE_TYPES.has(r.sourceType)) errors.push(at + "sourceType must be partner, data_provider or editorial.");
    if (typeof r.sourceName !== "string" || !r.sourceName.trim() || r.sourceName.length > 180) errors.push(at + "sourceName is required.");
    if (!validHttps(r.sourceUrl)) errors.push(at + "sourceUrl must be an HTTPS evidence URL.");
    if (typeof r.sourceLicense !== "string" || !r.sourceLicense.trim() || /unknown|not checked|unlicensed/i.test(r.sourceLicense)) errors.push(at + "sourceLicense must identify a reviewed licence/permission; unknown or unlicensed sources are rejected.");
    if (typeof r.attribution !== "string" || !r.attribution.trim()) errors.push(at + "attribution is required.");
    if (!isDate(r.sourceCheckedAt)) errors.push(at + "sourceCheckedAt must be an ISO date or UTC timestamp.");
    else {
      const age = (now - Date.parse(r.sourceCheckedAt)) / 86400000;
      if (age < -1) errors.push(at + "sourceCheckedAt cannot be in the future.");
      if (age > MAX_AGE_DAYS) errors.push(at + "source evidence is older than " + MAX_AGE_DAYS + " days.");
    }
    if (!r.translations || typeof r.translations !== "object" || typeof r.translations.en?.displayName !== "string" || !r.translations.en.displayName.trim()) errors.push(at + "English displayName is required.");
    if (r.verificationStatus && !IMPORTABLE_VERIFICATION.has(r.verificationStatus)) errors.push(at + "imports cannot set a verified/rejected status; use unverified or pending_review.");
    if (r.listingStatus && !IMPORTABLE_LISTING.has(r.listingStatus)) errors.push(at + "imports cannot publish or suspend records; use draft or pending.");
    if (r.latitude != null || r.longitude != null) {
      if (!Number.isFinite(r.latitude) || r.latitude < -90 || r.latitude > 90 || !Number.isFinite(r.longitude) || r.longitude < -180 || r.longitude > 180) errors.push(at + "latitude and longitude must both be valid coordinates.");
    }
    const key = [normalize(r.legalName), r.countryCode, normalize(r.city)].join("|");
    if (key.startsWith("|") || !r.countryCode) return;
    if (seen.has(key)) errors.push(at + "possible duplicate of record " + (seen.get(key) + 1) + ".");
    else seen.set(key, i);
  });
  return { valid: errors.length === 0, count: records.length, errors };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const records = parseInput(readFileSync(process.argv[2] || "", "utf8"));
    const result = validateRecords(records);
    for (const error of result.errors) console.error("FAIL", error);
    if (!result.valid) process.exit(1);
    console.log("PASS", result.count, "source-backed records passed import validation.");
    console.log("No database writes or publication were performed. Records remain subject to human source/licence review.");
  } catch (error) {
    console.error("Import validation failed:", error.message);
    process.exit(1);
  }
}
