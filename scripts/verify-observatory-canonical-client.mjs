import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  fetchObservatoryCanonicalEvidence,
  formatObservatoryCanonicalBlock,
  selectCanonicalDatasets,
  DEFAULT_OBSERVATORY_CANONICAL_URL,
  CANONICAL_CONTRACT_VERSION,
} from "../lib/observatory-canonical-client.js";
import { buildTrustedBriefSources } from "../lib/trusted-brief-sources.js";

assert.equal(CANONICAL_CONTRACT_VERSION, "2.0.0");

const serverPrompt = readFileSync(new URL("../lib/system-prompt.js", import.meta.url), "utf8");
assert.match(serverPrompt, /NDEO means Nigeria Development & Evidence Observatory/);
assert.match(serverPrompt, /not official ISEYC policy, decisions or statements/i);
assert.match(serverPrompt, /A dataset marked not_published, empty, invalid, unavailable or truncated provides no publishable values/i);
assert.match(serverPrompt, /Distinguish source-reported facts from calculations and from your own explanation/i);
assert.doesNotMatch(serverPrompt, /OBSERVATORY CURATED NATIONAL SNAPSHOT RULES/);

assert.match(DEFAULT_OBSERVATORY_CANONICAL_URL, /^https:\/\/iseyc-civic-intelligence-observatory\.vercel\.app\/api\/evidence\/canonical-records$/);
assert.deepEqual(selectCanonicalDatasets("What does rice cost in May 2026?"), ["ndeo-nbs-food-affordability-2026"]);
assert.deepEqual(selectCanonicalDatasets("What does a healthy diet cost in Nigeria?"), ["ndeo-nbs-food-affordability-2026"]);
assert.deepEqual(selectCanonicalDatasets("What is inflation and GDP growth?"), ["ndeo-nbs-macro-2026"]);
assert.deepEqual(selectCanonicalDatasets("How many metered electricity connections?"), ["ndeo-nbs-electricity-2025-q4"]);
assert.equal(selectCanonicalDatasets("Who won the football match?").length, 0);

const summary = (id) => ({
  datasetId: id,
  dataset: {
    title: "NDEO test dataset",
    publisher: "National Bureau of Statistics (NBS)",
    datasetVersion: "2026-v1",
    referencePeriods: ["2026-05"],
    canonicalRepository: "iseyc-civic-intelligence-observatory",
    canonicalPath: "data/indicators/test.json",
  },
  limitations: ["A canonical dataset is served here only after approval evidence is recorded."],
});

const approval = {
  evidenceVersion: "2026-v1",
  publishedVersion: "2026-05-v1",
  reviewer: "test-reviewer",
  approver: "test-approver",
  approvalTimestamp: "2026-12-19T12:00:00Z",
  approvalDecision: "approved",
};

const publishedRecord = {
  recordId: "nbs-test-record-1",
  datasetId: "ndeo-nbs-food-affordability-2026",
  datasetVersion: "2026-v1",
  indicatorId: "nbs-test-indicator",
  title: "Test food price — May 2026",
  publisher: "National Bureau of Statistics (NBS), Nigeria",
  sourceUrl: "https://microdata.nigerianstat.gov.ng/index.php/catalog/162/download/1427/xlsx",
  publicationDate: null,
  referencePeriod: "2026-05",
  geography: { level: "national", label: "Nigeria" },
  unit: "naira",
  value: 1234.56,
  disaggregation: null,
  methodology: "NBS published table",
  retrievedAt: "2026-12-18",
  integrity: { status: "not_available", archiveSha256: null, workbookSha256: null, note: "No hash recorded." },
  evidenceType: "curated_transcription",
  validation: { status: "passed", checks: [{ id: "check", passed: true, detail: "Checked against source." }] },
  limitations: ["Published average price, not an affordability index."],
  supersession: { status: "current", supersededBy: null, correctedBy: null },
  review: { reviewer: "test-reviewer", approver: "test-approver", approvalTimestamp: "2026-12-19T12:00:00Z", approvalDecision: "approved" },
  publication: { status: "published", publishedVersion: "2026-05-v1", publishedAt: "2026-12-19T12:00:00Z" },
};

function responseFor(payload) {
  return async () => ({ ok: true, status: 200, text: async () => JSON.stringify(payload) });
}

// Not-published dataset: zero records, no values, never substitutes data.
let requested = "";
const notPublished = await fetchObservatoryCanonicalEvidence("What does rice cost?", async (url) => {
  requested = String(url);
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify({
      contractVersion: "2.0.0",
      status: "not_published",
      ...summary("ndeo-nbs-food-affordability-2026"),
      publicationStatus: "not_published",
      recordCount: 0,
      records: [],
      note: "Validated but no approval record exists. No values returned.",
    }),
  };
});
assert.equal(notPublished.status, "not_published");
assert.equal(notPublished.records.length, 0);
assert.equal(notPublished.datasets[0].status, "not_published");
assert.match(requested, /api\/evidence\/canonical-records\?dataset=ndeo-nbs-food-affordability-2026/);
const notPublishedBlock = formatObservatoryCanonicalBlock(notPublished);
assert.match(notPublishedBlock, /VALIDATED BUT NOT PUBLISHED/);
assert.match(notPublishedBlock, /No canonical values are available/);
assert.doesNotMatch(notPublishedBlock, /naira/i);

// A not_published response that leaks records is rejected.
const leaked = await fetchObservatoryCanonicalEvidence("food prices", responseFor({
  contractVersion: "2.0.0",
  status: "not_published",
  ...summary("ndeo-nbs-food-affordability-2026"),
  publicationStatus: "not_published",
  recordCount: 1,
  records: [publishedRecord],
}));
assert.equal(leaked.status, "invalid");
assert.equal(leaked.records.length, 0);

// Published dataset with complete approval evidence is accepted and formatted.
const ready = await fetchObservatoryCanonicalEvidence("food prices", responseFor({
  contractVersion: "2.0.0",
  status: "ok",
  ...summary("ndeo-nbs-food-affordability-2026"),
  publicationStatus: "published",
  recordCount: 1,
  records: [publishedRecord],
  approval,
  correctionHistory: [],
}));
assert.equal(ready.status, "ready");
assert.equal(ready.records.length, 1);
assert.equal(ready.records[0].value, 1234.56);
assert.equal(ready.records[0].approval.reviewer, "test-reviewer");
const readyBlock = formatObservatoryCanonicalBlock(ready);
assert.match(readyBlock, /CANONICAL_RECORD_ID: nbs-test-record-1/);
assert.match(readyBlock, /VALUE: 1234\.56 naira/);
assert.match(readyBlock, /APPROVAL: reviewer=test-reviewer/);
assert.match(readyBlock, /limitations/i);

// Missing or incomplete approval evidence is rejected even if records are returned.
const missingApproval = await fetchObservatoryCanonicalEvidence("food prices", responseFor({
  contractVersion: "2.0.0",
  status: "ok",
  ...summary("ndeo-nbs-food-affordability-2026"),
  publicationStatus: "published",
  recordCount: 1,
  records: [publishedRecord],
}));
assert.equal(missingApproval.status, "invalid");
assert.equal(missingApproval.records.length, 0);

const unapprovedDecision = await fetchObservatoryCanonicalEvidence("food prices", responseFor({
  contractVersion: "2.0.0",
  status: "ok",
  ...summary("ndeo-nbs-food-affordability-2026"),
  publicationStatus: "published",
  recordCount: 1,
  records: [publishedRecord],
  approval: { ...approval, approvalDecision: "pending" },
}));
assert.equal(unapprovedDecision.status, "invalid");
assert.equal(unapprovedDecision.records.length, 0);

// Same person cannot be reviewer and approver.
const selfApproved = await fetchObservatoryCanonicalEvidence("food prices", responseFor({
  contractVersion: "2.0.0",
  status: "ok",
  ...summary("ndeo-nbs-food-affordability-2026"),
  publicationStatus: "published",
  recordCount: 1,
  records: [publishedRecord],
  approval: { ...approval, approver: " Test-Reviewer " },
}));
assert.equal(selfApproved.status, "invalid");
assert.equal(selfApproved.records.length, 0);

// Failed validation, superseded records and unpublished records fail closed.
for (const [label, mutate] of [
  ["failed validation", (r) => { r.validation = { status: "failed", checks: [{ id: "x", passed: false, detail: "failed" }] }; }],
  ["superseded", (r) => { r.supersession = { status: "superseded", supersededBy: "newer-record", correctedBy: null }; }],
  ["publication missing", (r) => { r.publication = { status: "not_published" }; }],
]) {
  const bad = structuredClone(publishedRecord);
  mutate(bad);
  const result = await fetchObservatoryCanonicalEvidence("food prices", responseFor({
    contractVersion: "2.0.0",
    status: "ok",
    ...summary("ndeo-nbs-food-affordability-2026"),
    publicationStatus: "published",
    recordCount: 1,
    records: [bad],
    approval,
  }));
  assert.equal(result.status, "invalid", label + " must fail closed");
  assert.equal(result.records.length, 0);
}

// Untrusted publisher URL in a published record fails closed.
const badSourceRecord = structuredClone(publishedRecord);
badSourceRecord.sourceUrl = "https://attacker.example/fake";
const badSource = await fetchObservatoryCanonicalEvidence("food prices", responseFor({
  contractVersion: "2.0.0",
  status: "ok",
  ...summary("ndeo-nbs-food-affordability-2026"),
  publicationStatus: "published",
  recordCount: 1,
  records: [badSourceRecord],
  approval,
}));
assert.equal(badSource.status, "invalid");
assert.equal(badSource.records.length, 0);

// Contract version mismatch fails closed.
const wrongVersion = await fetchObservatoryCanonicalEvidence("food prices", responseFor({
  contractVersion: "9.9.9",
  status: "ok",
  ...summary("ndeo-nbs-food-affordability-2026"),
  publicationStatus: "published",
  recordCount: 1,
  records: [publishedRecord],
  approval,
}));
assert.equal(wrongVersion.status, "invalid");
assert.equal(wrongVersion.records.length, 0);

// Untrusted endpoint fails closed without fetching.
let fetched = false;
const untrusted = await fetchObservatoryCanonicalEvidence("food prices", async () => { fetched = true; throw new Error("must not fetch"); }, { url: "https://example.com/api/evidence/canonical-records" });
assert.equal(untrusted.status, "invalid");
assert.equal(untrusted.errorCode, "UNTRUSTED_ENDPOINT");
assert.equal(fetched, false);

// Legacy endpoints are rejected.
const legacy = await fetchObservatoryCanonicalEvidence("food prices", async () => { fetched = true; throw new Error("must not fetch"); }, { url: "https://iseyc-civic-intelligence-observatory.vercel.app/api/evidence/snapshots" });
assert.equal(legacy.status, "invalid");
assert.equal(legacy.errorCode, "UNTRUSTED_ENDPOINT");
assert.equal(fetched, false);

// Skipped query does not fetch.
const skipped = await fetchObservatoryCanonicalEvidence("football scores", async () => { throw new Error("must not fetch"); });
assert.equal(skipped.status, "skipped");

// Trusted brief sources include only published canonical records with allowlisted publisher URLs.
assert.equal(buildTrustedBriefSources({ observatoryCanonicalBundle: notPublished }).length, 0);
const canonicalSources = buildTrustedBriefSources({ observatoryCanonicalBundle: ready });
assert.equal(canonicalSources.length, 1);
assert.equal(canonicalSources[0].id, "src-observatory-canonical:nbs-test-record-1");
assert.equal(canonicalSources[0].sourceType, "official_source");
assert.match(canonicalSources[0].excerpt, /1234\.56/);
assert.equal(buildTrustedBriefSources({ observatoryCanonicalBundle: badSource }).length, 0);


const chatSource = readFileSync(new URL("../api/chat.js", import.meta.url), "utf8");
assert.ok(chatSource.includes("fetchObservatoryCanonicalEvidence"));
assert.ok(chatSource.includes("formatObservatoryCanonicalBlock"));
assert.ok(chatSource.includes("observatoryCanonicalBundle"));
assert.ok(chatSource.includes("CANONICAL NDEO EVIDENCE FROM ISEYC OBSERVATORY"));
assert.ok(chatSource.includes("observatoryCanonical: observatoryCanonicalMeta"));
assert.doesNotMatch(chatSource, /api\/evidence\/(?:snapshots|source-snapshots|food-affordability)/, "Civic Brain must not call retired legacy evidence routes");


console.log("Observatory canonical evidence client contract checks passed.");
