import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BRIEF_SCHEMA_VERSION, validateCivicBrief } from "../lib/civic-brief-engine.js";
import { SERVER_SYSTEM_PROMPT, MODE_HINTS } from "../lib/system-prompt.js";

const prompt = SERVER_SYSTEM_PROMPT;
const architecture = readFileSync(new URL("../public/iseyc-system-architecture.svg", import.meta.url), "utf8");
const headings = [
  "**What the public record shows**",
  "**What it does not mean**",
  "**What remains unknown**",
  "**Useful next step**",
];
let failed = 0;
for (const heading of headings) {
  if (!prompt.includes(heading)) {
    console.error("FAIL: missing Civic Brief heading:", heading);
    failed++;
  } else {
    console.log("OK: Civic Brief heading:", heading);
  }
}
const indexes = headings.map((h) => prompt.indexOf(h));
if (!indexes.every((value, i) => i === 0 || value > indexes[i - 1])) {
  console.error("FAIL: Civic Brief headings are not in required order");
  failed++;
} else {
  console.log("OK: Civic Brief headings are ordered");
}
for (const required of [
  "https://2027-street-mandate.vercel.app",
  "not a representative national survey",
  "Never invent counts",
  "Do not automatically contact officials",
  "unpublished submissions",
]) {
  if (!prompt.toLowerCase().includes(required.toLowerCase())) {
    console.error("FAIL: missing guardrail:", required);
    failed++;
  } else {
    console.log("OK: guardrail:", required);
  }
}
if (!MODE_HINTS.civic.includes("45–90 words") || !MODE_HINTS.civic.includes("no more than 120")) {
  console.error("FAIL: civic mode does not enforce Civic Brief");
  failed++;
}
const header = readFileSync(new URL("../src/components/ui/Header.jsx", import.meta.url), "utf8");
const workspace = readFileSync(new URL("../src/components/EvidenceWorkspace.jsx", import.meta.url), "utf8");
if (!header.includes('src="/iseyc-wordmark.svg"') || !header.includes('ISEYC — Initiative for Sustainable Evolution for Youth and Community')) {
  console.error("FAIL: header does not use the approved ISEYC wordmark");
  failed++;
} else console.log("OK: header uses approved ISEYC wordmark");
for (const label of ["Civic Mandate", "Civic Intelligence", "Civic Brain", "Education", "Health", "Software", "Civic Department", "Digital Operations Centre"]) {
  if (!architecture.includes(label)) throw new Error(`ISEYC system map is missing ${label}`);
}
for (const label of ["Understand a community issue", "Check national evidence", "Find responsible institutions", "Generate a structured Civic Brief"]) {
  if (!workspace.includes(label)) {
    console.error("FAIL: missing starter:", label);
    failed++;
  } else console.log("OK: starter:", label);
}
if (failed) process.exit(1);
const trustedSource = {
  id: "src-cbn-october-cpi",
  title: "CBN Monetary Policy Communique No.165",
  publisher: "Central Bank of Nigeria",
  sourceType: "official_source",
  sourceUrl: "https://www.cbn.gov.ng/Out/2026/CCD/MPC%20Communique%20No%20165%20of%20November%202026.pdf",
  referenceDate: "October 2026",
  sourceUpdateDate: "2026-11-24",
  geoCoverage: "Nigeria",
  subjectCategory: "National macroeconomic evidence",
  verificationStatus: "official_source_transcription",
  independentVerification: false,
};
const validBrief = {
  schemaVersion: BRIEF_SCHEMA_VERSION,
  executiveSummary: "CBN reports October headline inflation of 14.06% year-on-year.",
  whatIsHappening: "The October national rate is lower than the September rate reported in the same communiqué.",
  geographicScope: "Nigeria national",
  limitations: "National rate; not a state or household-specific price measure.",
  communityReports: [],
  officialEvidence: [{ sourceId: trustedSource.id }],
  findings: [],
  possibleExplanations: [],
  institutionalResponsibilities: [],
  publicCommitments: [],
  verifiedImplementation: [],
  evidenceGaps: [],
  recommendations: [],
  sources: [{ id: trustedSource.id }],
};
const validated = validateCivicBrief(validBrief, [trustedSource]);
assert.equal(validated.ok, true, validated.errors.join(", "));
assert.equal(validated.brief.sources[0].sourceUpdateDate, "2026-11-24");
const overlong = validateCivicBrief({
  ...validBrief,
  executiveSummary: Array.from({ length: 41 }, () => "evidence").join(" "),
}, [trustedSource]);
assert.ok(overlong.errors.includes("too_long:executiveSummary:40_words_max"));
console.log("Civic Brief compactness, source-date and acceptance checks passed.");
