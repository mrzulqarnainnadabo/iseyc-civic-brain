import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let failed = 0;
function assert(condition, message) {
  if (!condition) { console.error("FAIL:", message); failed++; }
  else console.log("OK:", message);
}
function read(path) { return readFileSync(join(root, path), "utf8"); }

const workspace = read("src/components/EvidenceWorkspace.jsx");
const expectedStarters = [
  "Understand a community issue",
  "Check national evidence",
  "Find responsible institutions",
  "Generate a structured Civic Brief",
];
for (const label of expectedStarters) {
  assert(workspace.includes(label), `chat includes current evidence-led starter: ${label}`);
}
assert(!workspace.includes("What is Civic Mandate?"), "obsolete generic starter prompts are not required");
const overview = read("src/components/IntelligenceOverview.jsx");
for (const label of [
  "What do communities report?",
  "What does education evidence show?",
  "What does health evidence show?",
  "What does public finance evidence show?",
  "Who may be responsible?",
  "What remains unknown?",
]) {
  assert(overview.includes(label), `overview exposes a department-relevant evidence question: ${label}`);
}
assert(overview.includes("National Intelligence Observatory as the primary evidence source"), "department questions anchor analysis in the Observatory");
assert(overview.includes("budget, revenue, actual expenditure and verified service delivery"), "public-finance question distinguishes financial stages from delivery");
const briefCard = read("src/components/CivicBriefCard.jsx");
assert(briefCard.includes("Draft · Human review"), "structured brief is visibly a human-review draft");
assert(briefCard.includes("Structural validation is not independent verification"), "brief UI distinguishes validation from verification");
assert(briefCard.includes("Source register"), "structured brief exposes source register");
assert(briefCard.includes("sourceTypeLabel(source)"), "source register distinguishes official, research and community source types");
assert(briefCard.includes("verificationLabel(source)"), "source register exposes verification status without implying independent verification");
assert(briefCard.includes("What remains unknown"), "structured brief exposes evidence gaps");

const api = read("api/chat.js");
assert(api.includes("fetchObservatoryIndicators"), "chat retrieves Observatory national indicators");
assert(api.includes("fetchObservatorySnapshots"), "chat retrieves curated national snapshots");
assert(api.includes("fetchNationalSnapshots"), "chat retrieves the expanded Observatory source snapshot contract");
assert(api.includes("observatoryIndicatorsBundle"), "retrieved indicator bundle is passed to source validation");
assert(api.includes("observatoryIndicators: observatoryIndicatorsMeta"), "chat response exposes indicator provenance");
assert(api.includes("MAX_BRIEF_OUTPUT_TOKENS = 2600"), "structured brief has a larger output budget");
assert(api.includes("briefMode ? MAX_BRIEF_OUTPUT_TOKENS : MAX_OUTPUT_TOKENS"), "all providers receive format-specific output budget");

const overviewApi = read("api/intelligence-overview.js");
assert(overviewApi.includes("fetchNationalSnapshots"), "overview retrieves curated national source snapshots");
assert(overviewApi.includes("nationalEvidence:"), "overview exposes source coverage and snapshot date");
assert(overviewApi.includes("mandateSnapshot:"), "overview retains the published Civic Mandate aggregate");
const overviewComponent = read("src/components/IntelligenceOverview.jsx");
assert(overviewComponent.includes("Curated national evidence"), "overview presents national evidence separately from community records");
assert(overviewComponent.includes("state portals located"), "overview exposes the actual state budget discovery boundary");

const prompt = read("lib/system-prompt.js");
assert(prompt.includes("OBSERVATORY NATIONAL INDICATOR RULES"), "server prompt includes indicator interpretation rules");
assert(prompt.includes("OBSERVATORY CURATED NATIONAL SNAPSHOT RULES"), "server prompt includes curated snapshot interpretation rules");
assert(prompt.includes("ISN hub-assessment percentages are survey respondent shares"), "server prompt preserves ISN survey-sample limits");
assert(prompt.includes("Never infer state, LGA, ward, facility, community or household values"), "national-only geography boundary is explicit");
assert(prompt.includes("modelled"), "measurement types must be preserved");

const routing = read("src/RoutingWorkspace.jsx");
assert(routing.includes('duty: ""') && routing.includes('state: ""'), "routing starts without an assumed duty or jurisdiction");
assert(routing.includes("Select state / FCT"), "routing requires an explicit state selection");
assert(routing.includes("Roads & Transport"), "routing duty labels match registry taxonomy");
assert(routing.includes("Potential responsible institution"), "routing output avoids implying a confirmed assignment");

const header = read("src/components/ui/Header.jsx");
assert(header.includes("Ask Civic Brain") && header.includes("Institutional routing"), "Brain modes have clear user-facing names");
assert(header.includes(">NDEO</a>"), "product navigation uses the Observatory's new identity");
assert(!header.includes("/#/departments/"), "department links use BrowserRouter paths rather than obsolete hash routes");
const footer = read("src/components/ui/Footer.jsx");
assert(footer.includes("Nigeria Development &amp; Evidence Observatory (NDEO)"), "footer uses the Observatory's new identity");
assert(footer.includes("NDEO evidence methodology"), "footer links to the Observatory methodology");
assert(footer.includes("iseyc-wordmark.svg"), "footer uses the full official ISEYC wordmark");
const pilot = read("src/components/ui/PilotNote.jsx");
assert(pilot.includes("not an official government source or decision-maker"), "pilot note states Civic Brain's institutional boundary");

const designSystem = read("docs/DESIGN-SYSTEM.md");
const brandSystem = read("docs/ISEYC-BRAND-SYSTEM.md");
const tokens = read("src/styles/tokens.css").toLowerCase();
assert(designSystem.includes("Empowering Youth, Shaping Communities"), "design system uses the approved institutional tagline");
assert(designSystem.includes("public/iseyc-seal.svg") && designSystem.includes("public/iseyc-wordmark.svg"), "design system references supplied institutional marks");
for (const color of ["#071f18", "#0b2d22", "#123b2f", "#194b3b", "#e8f0ea", "#faf9f5", "#a7833f", "#80621f", "#202923", "#4e5d54", "#e4e6df"]) {
  assert(designSystem.toLowerCase().includes(color), `design guide includes canonical palette token ${color}`);
  assert(brandSystem.toLowerCase().includes(color), `brand source includes canonical palette token ${color}`);
  assert(tokens.includes(color), `Civic Brain CSS tokens include canonical palette token ${color}`);
}

if (failed) { console.error(failed + " Civic Brain UI checks failed"); process.exit(1); }
console.log("\nverify-civic-brain-intelligence-ui: PASS");
