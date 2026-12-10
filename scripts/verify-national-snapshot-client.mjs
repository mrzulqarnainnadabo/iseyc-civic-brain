import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fetchNationalSnapshots, formatNationalSnapshotBlock, DEFAULT_NATIONAL_SNAPSHOTS_URL } from '../lib/national-snapshot-client.js';

const stateNames = ['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara'];
const portalStates = new Set(['Anambra','Bauchi','Borno','Ebonyi','Edo','Ekiti','Enugu','Imo','Kaduna','Kano','Kebbi','Osun','Sokoto','Jigawa','Kwara']);
const documentStates = new Set(['Abia','Akwa Ibom','Kogi']);
const jurisdictions = stateNames.map((name) => ({
  name, type: 'state',
  status: documentStates.has(name) ? 'official_documents_located' : portalStates.has(name) ? 'official_portal_located' : 'not_reviewed',
  fiscalTransparency: {
    quarter: 'Q2 2026',
    citizensBudget: { score: name === 'Rivers' ? 0 : 15, max: 15 },
    quarterlyBir: { score: name === 'Rivers' ? 0 : 16, max: 16 },
    eProcurement: { score: name === 'Rivers' ? 0 : 11, max: 11 },
    fiscalWebsite: { score: name === 'Rivers' ? 8 : 12, max: 12 },
    totalScore: name === 'Rivers' ? 15 : 100,
    sourceId: 'budgit-state-fiscal-transparency-league-q2-2026',
  },
  agora2025: name === 'Rivers' ? null : {
    actualRevenueBn: name === 'Kaduna' ? 357.9 : name === 'Lagos' ? 2627.9 : 100,
    actualExpenditureBn: name === 'Kaduna' ? 510.91 : name === 'Lagos' ? 2838.2 : 120,
    budgetExecutionPct: name === 'Kaduna' ? 64.6 : name === 'Lagos' ? 84.3 : 60,
    capitalExecutionPct: name === 'Kaduna' ? 59.1 : name === 'Lagos' ? 85.6 : 55,
    igrSharePct: name === 'Kaduna' ? 24 : name === 'Lagos' ? 70 : 30,
    igrBudgetPerformancePct: name === 'Kaduna' ? 77.3 : name === 'Lagos' ? 80.6 : 70,
  },
}));
jurisdictions.push({ name: 'Federal Capital Territory', type: 'fct', status: 'official_law_not_confirmed', fiscalTransparency: null, agora2025: null });
const stateBudgetCoverage = {
  scope: {
    states: 36, fctTrackedSeparately: true, officialStatePortalsLocated: 15,
    officialStateDocumentsLocated: 3, stateBudgetSourceDiscoveryCompleted: 18,
    fiscalTransparencyCoverage: 36, h1_2026SectorSpendingCoverage: 34,
    agora2025Coverage: 35, agora2025ExcludedStates: ['Rivers'],
  },
  jurisdictions,
};

const who = {
  id: 'who-nga-life-expectancy-male-2023', title: 'Life expectancy at birth, male',
  value: 61.4, unit: 'years', referencePeriod: '2023', measurementType: 'WHO estimate',
  geoLevel: 'national', geographicCoverage: 'Nigeria', sourceId: 'who-afro-nigeria',
  sourceType: 'official_source', sourcePublisher: 'WHO Regional Office for Africa',
  sourceUrl: 'https://www.afro.who.int/node/992', departments: ['health'],
  interpretation: 'National estimate only.', limitations: ['Not a Kaduna State or facility measure.'],
};
const healthSpend = {
  id: 'budgit-h1-2026-health-total-report', title: 'Combined state health expenditure · updated report',
  value: 621.34, unit: '₦ billion', referencePeriod: 'H1 2026 (through Q2)',
  measurementType: 'Actual health expenditure reported in detailed subnational review',
  geoLevel: 'varies', geographicCoverage: '34 of 36 states; Rivers and Osun excluded',
  sourceId: 'budgit-subnational-health-h1-2026-report', sourceType: 'published_research',
  sourcePublisher: 'BudgIT Foundation · Nigeria’s Subnational Health Expenditure Report, H1 2026',
  sourceUrl: 'https://budgit.org/post_publications/nigerias-subnational-health-expenditure-report-h1-2026/',
  departments: ['health', 'civic'], interpretation: 'Combined state health outturn.',
  limitations: ['Rivers and Osun are excluded.', 'Spending is not proof of PHC functionality.'],
};
const abiaBudget = {
  id: 'abia-2026-approved-budget-total', title: 'Abia State approved 2026 budget',
  value: 1016.22807265199, unit: '₦ billion', referencePeriod: '2026 approved appropriation',
  measurementType: 'Official government-reported appropriation headline', geoLevel: 'state',
  geographicCoverage: 'Abia State', sourceId: 'state-budget-abia', sourceType: 'official_source',
  sourcePublisher: 'Abia State Government',
  sourceUrl: 'https://abiastate.gov.ng/gov-otti-signs-2026-appropriation-bill-into-law/',
  departments: ['civic'], interpretation: 'Official appropriation headline only.',
  limitations: ['Detailed schedule not transcribed.'],
};
const kadunaSchool = {
  id: 'fme-annual-school-census-kaduna-2024-25', title: 'Kaduna State learner–teacher ratio',
  value: 51.3, unit: 'learners per teacher', referencePeriod: '2024/2025 school year',
  measurementType: 'Annual School Census administrative ratio', geoLevel: 'state',
  geographicCoverage: 'Kaduna State', sourceId: 'fme-annual-school-census',
  sourceType: 'official_source', sourcePublisher: 'Federal Ministry of Education',
  sourceUrl: 'https://emis.education.gov.ng/portal/', departments: ['education'],
  interpretation: 'State-level context only; not a Kaduna South or school-level measure.',
  limitations: ['Do not infer LGA or school conditions.'],
};
const anambraRevenue = {
  id: 'anambra-2026-q3-total-revenue', title: 'Anambra total revenue including opening balance · Q3 2026',
  value: 300.80226147912, unit: '₦ billion', referencePeriod: '1 Jan–30 Sep 2026',
  measurementType: 'Actual revenue including opening balance', geoLevel: 'state',
  geographicCoverage: 'Anambra State', sourceId: 'state-budget-anambra', sourceType: 'official_source',
  sourcePublisher: 'Anambra State Government — Office of the Accountant General / Open Finance',
  sourceUrl: 'https://smart.anambrastate.gov.ng/open-finance', departments: ['civic'],
  interpretation: 'Total revenue received was ₦300.80bn, 39.3% of the ₦766.37bn 2026 original budget.',
  limitations: ['Official state BIR summary; amounts include opening balance.', 'Revenue receipt does not establish service delivery.'],
};
const agoraLagosIgr = {
  id: 'agora-state-budget-performance-2025-lagos-igr', title: 'Lagos 2025 internally generated revenue',
  value: 1.85, unit: '₦ trillion', referencePeriod: '2025 full year', measurementType: 'Internally generated revenue',
  geoLevel: 'state', geographicCoverage: 'Lagos State', sourceId: 'agora-state-budget-performance-2025',
  sourceType: 'published_research', sourcePublisher: 'Agora Policy',
  sourceUrl: 'https://agorapolicy.org/our-blogs/251-review-of-performance-of-states-budgets-in-2025.html',
  departments: ['civic'], interpretation: 'Agora Policy reports ₦1.85tn Lagos IGR in 2025.',
  limitations: ['Secondary analysis of state BIRs.', 'Differs from BudgIT’s ₦1.71tn; unresolved.'],
};
const budgitLagosIgr = {
  id: 'budgit-state-of-states-2025-lagos-igr', title: 'Lagos internally generated revenue',
  value: 1.71, unit: '₦ trillion', referencePeriod: '2025', measurementType: 'State internally generated revenue',
  geoLevel: 'state', geographicCoverage: 'Lagos State', sourceId: 'budgit-state-of-states-2026',
  sourceType: 'published_research', sourcePublisher: 'BudgIT Foundation · 2026 State of States Report',
  sourceUrl: 'https://budgit.org/post_publications/from-allocation-to-impact-rethinking-state-spending-priorities-2026-state-of-states-report/',
  departments: ['civic'], interpretation: 'BudgIT reports ₦1.71tn Lagos IGR in 2025.',
  limitations: ['Secondary fiscal analysis.', 'Differs from Agora Policy’s ₦1.85tn; unresolved.'],
};
const nccBroadbandSubs = {
  id: 'ncc-broadband-subscriptions-sep-2026', title: 'Active broadband subscriptions',
  value: 128020463, unit: 'subscriptions', referencePeriod: 'September 2026',
  measurementType: 'NCC operator-reported active broadband subscriptions',
  geoLevel: 'national', geographicCoverage: 'Nigeria', sourceId: 'ncc-industry-statistics-2026',
  sourceType: 'official_source', sourcePublisher: 'Nigerian Communications Commission',
  sourceUrl: 'https://ncc.gov.ng/market-data-reports/industry-statistics',
  departments: ['software-technology', 'civic'],
  interpretation: 'Active broadband subscriptions, not unique people or households.',
  limitations: ['Multiple subscriptions may belong to one person.', 'National aggregate does not show state, LGA or household distribution.'],
};
const nccPenetration = {
  id: 'ncc-broadband-penetration-sep-2026', title: 'Broadband penetration',
  value: 59.05, unit: '% subscription-based penetration', referencePeriod: 'September 2026',
  measurementType: 'NCC subscription-based broadband penetration',
  geoLevel: 'national', geographicCoverage: 'Nigeria', sourceId: 'ncc-industry-statistics-2026',
  sourceType: 'official_source', sourcePublisher: 'Nigerian Communications Commission',
  sourceUrl: 'https://ncc.gov.ng/market-data-reports/industry-statistics',
  departments: ['software-technology', 'civic'],
  interpretation: 'Subscription-based penetration, not unique-user internet use.',
  limitations: ['Do not compare directly with World Bank/ITU individuals-using-the-internet without explaining the different definitions.'],
};
const wdiInternetUse = {
  id: 'world-bank-nigeria-internet-use-2024', title: 'Individuals using the Internet',
  value: 41.21, unit: '% of population', referencePeriod: '2024',
  measurementType: 'Individuals using the Internet from any location in the previous three months',
  geoLevel: 'national', geographicCoverage: 'Nigeria', sourceId: 'world-bank-wdi-internet-use-nigeria',
  sourceType: 'published_research', sourcePublisher: 'World Bank / ITU World Development Indicators',
  sourceUrl: 'https://data.worldbank.org/indicator/IT.NET.USER.ZS?locations=NG',
  departments: ['software-technology', 'civic'],
  interpretation: 'Latest observed year in the series reviewed; not a 2026 measure.',
  limitations: ['National average hides state, rural/urban, gender, age and income gaps.'],
};
const ngfCatalogue = {
  id: 'ngf-state-public-finance-db', title: 'NGF Public Finance Database',
  publisher: "Nigeria Governors' Forum", url: 'https://publicfinance.ngf.org.ng/',
  status: 'under_review', note: 'Portal integrity requires review; no numeric observations ingested.',
  departments: ['civic'],
};
const nbsCatalogue = {
  id: 'nbs-cpi-monthly', title: 'NBS CPI catalogue', publisher: 'National Bureau of Statistics',
  url: 'https://microdata.nigerianstat.gov.ng/index.php/catalog/154/related-materials',
  status: 'partial', note: 'October 2026 report located; original NBS tables not yet extracted. CBN separately reports October headline, core and food rates.',
  departments: ['civic'],
};
const nbsGdpCatalogue = {
  id: 'nbs-gdp-quarterly', title: 'NBS GDP catalogue', publisher: 'National Bureau of Statistics',
  url: 'https://microdata.nigerianstat.gov.ng/index.php/catalog/147/related-materials',
  status: 'partial', note: 'The inspected NBS catalogue page currently lists Q1 2026 as latest; the Ministry of Finance update reproduces Q3 2026 growth of 4.99%, but the direct NBS Q3 file has not been located there.',
  departments: ['civic'],
};
const cbnHeadline = {
  id: 'cbn-headline-inflation-oct-2026', title: 'Headline inflation · year-on-year',
  value: 14.06, unit: '%', referencePeriod: 'October 2026',
  measurementType: 'NBS headline CPI inflation reproduced in CBN MPC Communique No.165',
  geoLevel: 'national', geographicCoverage: 'Nigeria', sourceId: 'cbn-mpc-communique-165-nov-2026',
  sourceType: 'official_source', sourcePublisher: 'Central Bank of Nigeria · Monetary Policy Committee',
  sourceUrl: 'https://www.cbn.gov.ng/Out/2026/CCD/MPC%20Communique%20No%20165%20of%20November%202026.pdf#page=3',
  sourceUpdateDate: '2026-11-24', departments: ['civic'],
  interpretation: 'CBN reports October headline inflation of 14.06%, down from 14.63% in September.',
  limitations: ['CBN reproduces NBS CPI data; NBS is the primary statistical publisher.', 'National year-on-year rate, not a household or local price measure.'],
};
const cbnCore = { ...cbnHeadline, id: 'cbn-core-inflation-oct-2026', title: 'Core inflation · year-on-year', value: 10.78, measurementType: 'NBS core CPI inflation reproduced in CBN MPC Communique No.165' };
const cbnFood = { ...cbnHeadline, id: 'cbn-food-inflation-oct-2026', title: 'Food inflation · year-on-year', value: 19.13, measurementType: 'NBS food CPI inflation reproduced in CBN MPC Communique No.165' };
const cbnPmi = { ...cbnHeadline, id: 'cbn-composite-pmi-oct-2026', title: 'Composite Purchasing Managers’ Index', value: 53.2, unit: 'index points', measurementType: 'CBN composite Purchasing Managers’ Index', interpretation: 'CBN reports composite PMI expansion at 53.2 index points in October 2026, compared with 53.0 in September.', limitations: ['Survey-based business-activity indicator, not a direct GDP growth rate or employment count.', 'National aggregate; it does not establish state or LGA business activity.'] };
const cbnReserves = { ...cbnHeadline, id: 'cbn-gross-reserves-2026-11-17', title: 'Gross external reserves', value: 54.02, unit: 'US$ billion', referencePeriod: 'As of 17 November 2026', measurementType: 'CBN-reported gross external reserves stock', interpretation: 'CBN reports gross external reserves of US$54.02 billion as of 17 November 2026.', limitations: ['Dated national reserve stock; not a measure of household access to foreign exchange.', 'Do not conflate gross reserves with net reserves.'] };
const fmfGdp = {
  id: 'fmf-real-gdp-growth-q3-2026', title: 'Real GDP growth · year-on-year', value: 4.99, unit: '%',
  referencePeriod: 'Q3 2026', measurementType: 'NBS real GDP growth reproduced in Federal Ministry of Finance Nigeria Economic Update',
  geoLevel: 'national', geographicCoverage: 'Nigeria', sourceId: 'fmf-economic-update-2026-12-07',
  sourceType: 'official_source', sourcePublisher: 'Federal Ministry of Finance, Nigeria',
  sourceUrl: 'https://www.finance.gov.ng/Nigeria%20Economic%20Update_HMFCME_7%20Dec%202026.pdf#page=8',
  sourceUpdateDate: '2026-12-07', departments: ['civic'],
  interpretation: 'The Ministry of Finance reports Q3 2026 real GDP growth of 4.99% year-on-year, attributing the figure to NBS.',
  limitations: ['Immediate source is the Ministry of Finance update, which reproduces NBS national accounts.', 'National aggregate, not a state or LGA growth rate.', 'Year-on-year real GDP growth, not quarter-on-quarter growth or a forecast.'],
};
const sourceBody = {
  contractVersion: '1.0.0',
  source: 'iseyc-observatory-curated-source-snapshots-v1',
  status: 'curated',
  checkedAt: '2026-12-10',
  observations: [who, healthSpend, abiaBudget, kadunaSchool, anambraRevenue, agoraLagosIgr, budgitLagosIgr, nccBroadbandSubs, nccPenetration, wdiInternetUse, cbnHeadline, cbnCore, cbnFood, cbnPmi, cbnReserves, fmfGdp],
  catalogOnlySources: [ngfCatalogue, nbsCatalogue, nbsGdpCatalogue],
  reconciliationNotes: [
    { id: 'who-underfive-series-conflict', severity: 'high', title: 'WHO under-five mortality values are not reconciled', detail: 'Different WHO pages show materially different years and values; 59.5 is excluded.', action: 'Do not construct a trend until series are reconciled.' },
    { id: 'budgit-h1-health-total-revision', severity: 'high', title: 'BudgIT H1 2026 health expenditure totals differ across publications', detail: 'Earlier infographic reports ₦614.55bn; later detailed report reports ₦621.34bn for 34 states.', action: 'Reconcile state-level BIR extracts before treating the total as final.' },
    { id: 'lagos-igr-2025-source-difference', severity: 'medium', title: 'Lagos 2025 IGR differs between Agora Policy and BudgIT', detail: 'Agora Policy cites ₦1.85tn; BudgIT cites ₦1.71tn. The ₦140bn difference is unexplained.', action: 'Keep both values source-attributed; reconcile against audited accounts.' },
  ],
  stateBudgetCoverage,
  limitations: ['Curated transcriptions, not live publisher feeds.'],
};
function response(body, ok = true) {
  return { ok, status: ok ? 200 : 503, text: async () => JSON.stringify(body) };
}
let requested = '';
const mock = async (url) => {
  requested = String(url);
  return response(sourceBody);
};

assert.match(DEFAULT_NATIONAL_SNAPSHOTS_URL, /\/api\/evidence\/source-snapshots$/);
const healthResult = await fetchNationalSnapshots('health', mock);
assert.equal(healthResult.status, 'ready');
assert.ok(healthResult.observations.some((item) => item.id === who.id));
assert.ok(healthResult.observations.some((item) => item.id === healthSpend.id));
assert.ok(!healthResult.observations.some((item) => item.value === 59.5), 'unreconciled WHO value must never be surfaced');
assert.equal(healthResult.stateBudgetCoverage.fiscalTransparencyCoverage, 36);
assert.equal(healthResult.stateBudgetCoverage.agora2025Coverage, 35);
assert.match(formatNationalSnapshotBlock(healthResult), /curated, dated source transcriptions/i);
assert.match(formatNationalSnapshotBlock(healthResult), /15\/36 official state portals located/i);
assert.match(formatNationalSnapshotBlock(healthResult), /3 additional official state budget documents located/i);
assert.match(formatNationalSnapshotBlock(healthResult), /2025 state fiscal outturns cover 35 states/i);
assert.equal(healthResult.stateBudgetCoverage.officialDocumentsLocated, 3);
assert.equal(healthResult.stateBudgetCoverage.statesNotReviewed, 18);
assert.ok(healthResult.reconciliationNotes.some((note) => note.id === 'budgit-h1-health-total-revision'));
assert.match(formatNationalSnapshotBlock(healthResult), /WHO under-five mortality values are not reconciled/i);
assert.match(requested, /api\/evidence\/source-snapshots/);

const ministryGdp = {
  id: 'fmf-q3-2026-real-gdp-growth', title: 'Real GDP growth, Q3 2026',
  value: 4.99, unit: '% year-on-year', referencePeriod: 'Q3 2026',
  measurementType: 'Official national-accounts estimate: quarterly real GDP growth, year-on-year, reported by the Ministry of Finance citing NBS',
  geoLevel: 'national', geographicCoverage: 'Nigeria',
  sourceId: 'fmf-economic-update-2026-12-07', sourceType: 'official_source',
  sourcePublisher: 'Federal Ministry of Finance, Nigeria',
  sourceUrl: 'https://www.finance.gov.ng/Nigeria%20Economic%20Update_HMFCME_7%20Dec%202026.pdf',
  sourceUpdateDate: '2026-12-07', departments: ['civic'],
  interpretation: 'National output growth, not household income or distribution.',
  limitations: ['Ministry report cites NBS; primary NBS Q3 tables were not extracted.'],
};
const ministryBody = { ...sourceBody, observations: [ministryGdp], catalogOnlySources: [] };
const ministryResult = await fetchNationalSnapshots('Nigeria GDP', async () => response(ministryBody));
assert.equal(ministryResult.status, 'ready');
assert.equal(ministryResult.observations.length, 1);
assert.equal(ministryResult.observations[0].sourceId, 'fmf-economic-update-2026-12-07');
assert.match(formatNationalSnapshotBlock(ministryResult), /Federal Ministry of Finance, Nigeria/);
assert.ok(formatNationalSnapshotBlock(ministryResult).includes('source published/updated 2026-12-07'));


const educationResult = await fetchNationalSnapshots('education school Kaduna', mock);
assert.equal(educationResult.status, 'ready');
assert.ok(educationResult.observations.some((item) => item.id === kadunaSchool.id));
assert.equal(educationResult.observations.find((item) => item.id === kadunaSchool.id).geographicCoverage, 'Kaduna State');

const fiscalResult = await fetchNationalSnapshots('fiscal transparency Rivers', mock);
assert.equal(fiscalResult.status, 'ready');
assert.ok(fiscalResult.observations.some((item) => item.id === 'sftl-q2-2026-rivers' && item.value === 15));
assert.match(formatNationalSnapshotBlock(fiscalResult), /citizens' budget 0\/15/i);

const abiaResult = await fetchNationalSnapshots('state budget Abia', mock);
assert.equal(abiaResult.status, 'ready');
assert.ok(abiaResult.observations.some((item) => item.id === abiaBudget.id));
assert.ok(abiaResult.catalogOnlySources.some((item) => item.id === 'ngf-state-public-finance-db' && item.status === 'under_review'));
assert.ok(!abiaResult.observations.some((item) => item.sourceId === 'ngf-state-public-finance-db'), 'NGF under-review portal must not supply numeric observations');

const anambraResult = await fetchNationalSnapshots('Anambra Q3 2026 revenue', mock);
assert.equal(anambraResult.status, 'ready');
assert.ok(anambraResult.observations.some((item) => item.id === anambraRevenue.id && item.value === 300.80226147912));

const kadunaFiscalResult = await fetchNationalSnapshots('Kaduna 2025 budget execution', mock);
assert.equal(kadunaFiscalResult.status, 'ready');
assert.ok(kadunaFiscalResult.observations.some((item) => item.id === 'agora-2025-kaduna-budgetExecutionPct' && item.value === 64.6));

const lagosIgrResult = await fetchNationalSnapshots('Lagos IGR 2025', mock);
assert.equal(lagosIgrResult.status, 'ready');
assert.ok(lagosIgrResult.observations.some((item) => item.id === agoraLagosIgr.id && item.value === 1.85));
assert.ok(lagosIgrResult.observations.some((item) => item.id === budgitLagosIgr.id && item.value === 1.71));
assert.ok(lagosIgrResult.reconciliationNotes.some((note) => note.id === 'lagos-igr-2025-source-difference'));
assert.ok(!lagosIgrResult.observations.some((item) => item.id === 'agora-2025-lagos-igrSharePct'), 'IGR amount query must not be confused with IGR share');

const broadbandResult = await fetchNationalSnapshots('broadband subscriptions Nigeria', mock);
assert.equal(broadbandResult.status, 'ready');
assert.ok(broadbandResult.observations.some((item) => item.id === nccBroadbandSubs.id && item.value === 128020463));
assert.ok(broadbandResult.observations.some((item) => item.id === nccPenetration.id && item.value === 59.05));
const relatedWdi = broadbandResult.observations.find((item) => item.id === wdiInternetUse.id);
if (relatedWdi) {
  assert.equal(relatedWdi.referencePeriod, '2024');
  assert.notEqual(relatedWdi.unit, nccPenetration.unit);
  assert.match(relatedWdi.measurementType, /previous three months/i);
}

const internetUseResult = await fetchNationalSnapshots('internet use Nigeria', mock);
assert.equal(internetUseResult.status, 'ready');
assert.ok(internetUseResult.observations.some((item) => item.id === wdiInternetUse.id && item.value === 41.21));
assert.equal(internetUseResult.observations.find((item) => item.id === wdiInternetUse.id).referencePeriod, '2024');

const inflationResult = await fetchNationalSnapshots('inflation CPI', mock);
assert.equal(inflationResult.status, 'ready');
assert.ok(inflationResult.observations.some((item) => item.id === cbnHeadline.id && item.value === 14.06));
assert.ok(inflationResult.observations.some((item) => item.id === cbnCore.id && item.value === 10.78));
assert.ok(inflationResult.observations.some((item) => item.id === cbnFood.id && item.value === 19.13));
assert.ok(inflationResult.catalogOnlySources.some((item) => item.id === 'nbs-cpi-monthly' && item.status === 'partial'));
assert.match(formatNationalSnapshotBlock(inflationResult), /CATALOGUE ONLY \(partial\): NBS CPI catalogue/i);
assert.match(formatNationalSnapshotBlock(inflationResult), /source published\/updated 2026-11-24/);
const gdpResult = await fetchNationalSnapshots('GDP growth Nigeria', mock);
assert.equal(gdpResult.status, 'ready');
assert.ok(gdpResult.observations.some((item) => item.id === fmfGdp.id && item.value === 4.99));
assert.ok(gdpResult.catalogOnlySources.some((item) => item.id === 'nbs-gdp-quarterly' && item.status === 'partial'));
const pmiResult = await fetchNationalSnapshots('PMI Nigeria', mock);
assert.equal(pmiResult.status, 'ready');
assert.ok(pmiResult.observations.some((item) => item.id === cbnPmi.id && item.value === 53.2));
const reservesResult = await fetchNationalSnapshots('gross external reserves Nigeria', mock);
assert.equal(reservesResult.status, 'ready');
assert.ok(reservesResult.observations.some((item) => item.id === cbnReserves.id && item.value === 54.02));

const emptyBody = { ...sourceBody, status: 'empty', observations: [], catalogOnlySources: [], reconciliationNotes: [] };
const emptyResult = await fetchNationalSnapshots('health', async () => response(emptyBody));
assert.equal(emptyResult.status, 'empty');
assert.equal(emptyResult.observations.length, 0);
assert.equal(emptyResult.catalogOnlySources.length, 0);

const unavailable = await fetchNationalSnapshots('health', async () => { throw new Error('service unavailable'); });
assert.equal(unavailable.status, 'unavailable');
assert.equal(unavailable.observations.length, 0);
assert.match(unavailable.limitations.join(' '), /No substitute values are used/i);

const partialBody = { ...sourceBody, observations: [healthSpend, { ...healthSpend, id: 'untrusted-extra', sourceUrl: 'https://evil.example/fake' }] };
const partial = await fetchNationalSnapshots('health', async () => response(partialBody));
assert.equal(partial.status, 'partial');
assert.equal(partial.observations.length, 1);
assert.equal(partial.invalidCount, 1);

const malformed = await fetchNationalSnapshots('health', async () => ({ ok: true, status: 200, text: async () => 'not-json' }));
assert.equal(malformed.status, 'invalid');
assert.equal(malformed.observations.length, 0);

let called = false;
const skipped = await fetchNationalSnapshots('unrelated question', async () => { called = true; });
assert.equal(skipped.status, 'skipped');
assert.equal(called, false);

const blocked = await fetchNationalSnapshots('health', async () => { called = true; }, { url: 'https://evil.example/snapshots' });
assert.equal(blocked.status, 'invalid');
assert.equal(called, false);

const maliciousBody = { ...sourceBody, observations: [{ ...healthSpend, sourceUrl: 'https://evil.example/fake' }] };
const malicious = await fetchNationalSnapshots('health', async () => response(maliciousBody));
assert.equal(malicious.status, 'invalid');
assert.equal(malicious.observations.length, 0);

const badCoverage = { ...sourceBody, stateBudgetCoverage: { ...stateBudgetCoverage, scope: { ...stateBudgetCoverage.scope, officialStatePortalsLocated: 13 } } };
const rejectedCoverage = await fetchNationalSnapshots('health', async () => response(badCoverage));
assert.equal(rejectedCoverage.status, 'invalid');

const chatSource = fs.readFileSync('api/chat.js', 'utf8');
const promptSource = fs.readFileSync('lib/system-prompt.js', 'utf8');
const clientSource = fs.readFileSync('lib/national-snapshot-client.js', 'utf8');
assert.match(chatSource, /fetchNationalSnapshots/);
assert.match(chatSource, /nationalSnapshotsBlock/);
assert.match(chatSource, /nationalSnapshots: nationalSnapshotsMeta/);
assert.match(promptSource, /Default to 45–90 words/);
assert.match(promptSource, /₦621\.34bn/);
assert.match(promptSource, /18 states remain unreviewed/);
assert.match(promptSource, /Agora cites ₦1.85tn/);
assert.match(promptSource, /Anambra's official Q3 2026 BIR/);
assert.match(promptSource, /128.02 million active broadband subscriptions/);
assert.match(promptSource, /41.21% of Nigeria's population/);
assert.match(clientSource, /api\/evidence\/source-snapshots/);
assert.match(clientSource, /MAX_OBSERVATIONS = 6/);
assert.match(clientSource, /stateBudgetCoverage/);
assert.match(clientSource, /cbn-mpc-communique-165-nov-2026/);
assert.match(clientSource, /fmf-economic-update-2026-12-07/);
assert.ok(clientSource.includes("'www.cbn.gov.ng'"));
assert.ok(clientSource.includes("'www.finance.gov.ng'"));
console.log('National snapshot client security, source boundaries and relevance checks passed.');
