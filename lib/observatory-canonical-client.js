/**
 * Read-only, fail-closed client for the Observatory's canonical NDEO evidence API.
 * Values are accepted only when the Observatory publication gate returns published
 * records with complete reviewer/approver evidence. Unpublished, invalid or
 * unavailable responses never produce values.
 */
export const DEFAULT_OBSERVATORY_CANONICAL_URL =
  "https://iseyc-civic-intelligence-observatory.vercel.app/api/evidence/canonical-records";

export const CANONICAL_CONTRACT_VERSION = "2.0.0";
const ALLOWED_HOST = "iseyc-civic-intelligence-observatory.vercel.app";
const ALLOWED_PATH = "/api/evidence/canonical-records";
const MAX_BODY_CHARS = 1_500_000;
const MAX_RECORDS_PER_DATASET = 200;

const CANONICAL_DATASETS = Object.freeze([
  {
    datasetId: "ndeo-nbs-food-affordability-2026",
    label: "NBS food affordability: Cost of a Healthy Diet and Selected Food Price Watch",
    keywords: /\b(food|foods|price|prices|rice|beans|garri|maize|yam|tomato|tomatoes|onion|onions|oil|staple|staples|diet|nutrition|healthy diet|healthy food|healthy foods|cost of a healthy diet|cohd|affordab\w*|cost of living|market price|market prices)\b/i,
  },
  {
    datasetId: "ndeo-nbs-macro-2026",
    label: "NBS national macro: real GDP and CPI inflation",
    keywords: /\b(inflation|cpi|consumer price index|gdp|gross domestic product|economic growth|economy|macroeconomic|macro|cbn|central bank|core inflation|food inflation)\b/i,
  },
  {
    datasetId: "ndeo-nbs-electricity-2025-q4",
    label: "NBS Nigeria Electricity Report: distribution operations",
    keywords: /\b(electricity|power|disco|discos|distribution compan\w*|energy|metered|metering|electricity connections|customer connections|billed energy)\b/i,
  },
]);

const ALLOWED_PUBLISHER_HOSTS = new Set([
  "www.who.int",
  "who.int",
  "nimc.gov.ng",
  "www.nimc.gov.ng",
  "dashboard.digitalliteracy.nitda.gov.ng",
  "nitda.gov.ng",
  "www.nitda.gov.ng",
  "innovation.naseni.gov.ng",
  "microdata.nigerianstat.gov.ng",
  "nigerianstat.gov.ng",
  "www.nigerianstat.gov.ng",
  "isnhubs.org.ng",
  "www.isnhubs.org.ng",
  "emis.education.gov.ng",
  "www.worldbank.org",
  "worldbank.org",
  "cbn.gov.ng",
  "www.cbn.gov.ng",
]);

function baseResult(status, overrides = {}) {
  return {
    source: "iseyc-observatory-canonical-evidence-v1",
    contractVersion: CANONICAL_CONTRACT_VERSION,
    status,
    datasets: [],
    records: [],
    limitations: [],
    errorCode: null,
    fetchedAt: new Date().toISOString(),
    ...overrides,
  };
}

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isApprovedPublisherUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ALLOWED_PUBLISHER_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

export function selectCanonicalDatasets(query) {
  const text = String(query || "");
  return CANONICAL_DATASETS.filter((item) => item.keywords.test(text)).map((item) => item.datasetId).slice(0, 3);
}

function parseDatasetMetadata(value) {
  if (!isObject(value)) return null;
  if (!nonEmptyString(value.title) || !nonEmptyString(value.publisher)) return null;
  if (!nonEmptyString(value.datasetVersion) || !isStringArray(value.referencePeriods)) return null;
  if (!nonEmptyString(value.canonicalPath)) return null;
  return {
    title: value.title,
    publisher: value.publisher,
    datasetVersion: value.datasetVersion,
    referencePeriods: value.referencePeriods,
    canonicalPath: value.canonicalPath,
  };
}

function parseApproval(value) {
  if (!isObject(value)) return null;
  if (!nonEmptyString(value.evidenceVersion) || !nonEmptyString(value.publishedVersion)) return null;
  if (!nonEmptyString(value.reviewer) || !nonEmptyString(value.approver)) return null;
  if (value.reviewer.trim().toLowerCase() === value.approver.trim().toLowerCase()) return null;
  if (!nonEmptyString(value.approvalTimestamp) || value.approvalDecision !== "approved") return null;
  return {
    evidenceVersion: value.evidenceVersion,
    publishedVersion: value.publishedVersion,
    reviewer: value.reviewer,
    approver: value.approver,
    approvalTimestamp: value.approvalTimestamp,
    approvalDecision: "approved",
  };
}

function validateRecord(record, datasetId) {
  if (!isObject(record)) return "RECORD_INVALID";
  if (!nonEmptyString(record.recordId) || record.datasetId !== datasetId) return "RECORD_ID_OR_DATASET_INVALID";
  if (!nonEmptyString(record.datasetVersion) || !nonEmptyString(record.indicatorId)) return "RECORD_VERSION_INVALID";
  if (!nonEmptyString(record.title) || !nonEmptyString(record.publisher)) return "RECORD_TITLE_OR_PUBLISHER_INVALID";
  if (!isApprovedPublisherUrl(record.sourceUrl)) return "RECORD_SOURCE_NOT_ALLOWLISTED";
  if (!(record.publicationDate === null || typeof record.publicationDate === "string")) return "RECORD_PUBLICATION_DATE_INVALID";
  if (!nonEmptyString(record.referencePeriod) || !nonEmptyString(record.unit)) return "RECORD_PERIOD_OR_UNIT_INVALID";
  if (typeof record.value !== "number" && record.value !== null) return "RECORD_VALUE_INVALID";
  if (!isObject(record.geography) || !nonEmptyString(record.geography.level) || !nonEmptyString(record.geography.label)) return "RECORD_GEOGRAPHY_INVALID";
  if (!nonEmptyString(record.evidenceType)) return "RECORD_EVIDENCE_TYPE_INVALID";
  if (!isObject(record.integrity) || !nonEmptyString(record.integrity.status)) return "RECORD_INTEGRITY_INVALID";
  if (!isObject(record.validation) || record.validation.status !== "passed") return "RECORD_VALIDATION_NOT_PASSED";
  if (!isObject(record.publication) || record.publication.status !== "published") return "RECORD_PUBLICATION_INVALID";
  if (!isObject(record.supersession) || record.supersession.status !== "current") return "RECORD_NOT_CURRENT";
  if (!Array.isArray(record.limitations) || record.limitations.length < 1 || record.limitations.some((item) => !nonEmptyString(item))) return "RECORD_LIMITATIONS_INVALID";
  return null;
}

function normalizeRecord(record, datasetId, datasetTitle, approval) {
  return {
    recordId: record.recordId,
    datasetId,
    datasetTitle,
    indicatorId: record.indicatorId,
    title: record.title,
    publisher: record.publisher,
    sourceUrl: record.sourceUrl,
    publicationDate: record.publicationDate,
    referencePeriod: record.referencePeriod,
    geography: {
      level: record.geography.level,
      label: record.geography.label,
      ...(Array.isArray(record.geography.disaggregationIncluded)
        ? { disaggregationIncluded: record.geography.disaggregationIncluded.slice(0, 12) }
        : {}),
    },
    unit: record.unit,
    value: record.value,
    evidenceType: record.evidenceType,
    integrityStatus: record.integrity.status,
    validationStatus: record.validation.status,
    methodology: nonEmptyString(record.methodology) ? record.methodology : null,
    disaggregation: isObject(record.disaggregation) ? record.disaggregation : null,
    publication: {
      status: record.publication.status,
      publishedVersion: nonEmptyString(record.publication.publishedVersion) ? record.publication.publishedVersion : null,
      publishedAt: nonEmptyString(record.publication.publishedAt) ? record.publication.publishedAt : null,
    },
    supersession: {
      status: record.supersession.status,
      supersededBy: record.supersession.supersededBy || null,
    },
    limitations: record.limitations.slice(0, 10),
    retrievedAt: nonEmptyString(record.retrievedAt) ? record.retrievedAt : null,
    approval,
  };
}

async function fetchDataset(fetchImpl, baseUrl, datasetId, timeoutMs) {
  const requestUrl = new URL(baseUrl);
  requestUrl.searchParams.delete("index");
  requestUrl.searchParams.set("dataset", datasetId);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(requestUrl.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    const raw = await response.text();
    if (raw.length > MAX_BODY_CHARS) return { state: { datasetId, status: "invalid", errorCode: "RESPONSE_TOO_LARGE" }, records: [] };
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return { state: { datasetId, status: "invalid", errorCode: "RESPONSE_PARSE_ERROR" }, records: [] };
    }
    if (!response.ok) {
      return {
        state: {
          datasetId,
          status: response.status >= 500 ? "unavailable" : "invalid",
          errorCode: "UPSTREAM_HTTP_" + response.status,
        },
        records: [],
      };
    }
    if (!isObject(data)) return { state: { datasetId, status: "invalid", errorCode: "UPSTREAM_CONTRACT_INVALID" }, records: [] };
    if (data.contractVersion !== CANONICAL_CONTRACT_VERSION || data.datasetId !== datasetId) {
      return { state: { datasetId, status: "invalid", errorCode: "UPSTREAM_CONTRACT_INVALID" }, records: [] };
    }
    const metadata = parseDatasetMetadata(data.dataset);
    if (!metadata) return { state: { datasetId, status: "invalid", errorCode: "UPSTREAM_METADATA_INVALID" }, records: [] };

    if (data.status === "error" || data.status === "invalid") {
      return {
        state: { datasetId, ...metadata, status: "invalid", errorCode: nonEmptyString(data.error) ? data.error : "UPSTREAM_REPORTED_INVALID" },
        records: [],
      };
    }

    if (data.status === "not_published") {
      if (data.publicationStatus !== "not_published" || !Array.isArray(data.records) || data.records.length !== 0 || data.recordCount !== 0) {
        return { state: { datasetId, ...metadata, status: "invalid", errorCode: "UNPUBLISHED_RECORDS_PRESENT" }, records: [] };
      }
      return {
        state: { datasetId, ...metadata, status: "not_published", approval: null, recordCount: 0 },
        records: [],
      };
    }

    if (data.status === "ok" || data.status === "empty") {
      if (data.publicationStatus !== "published") {
        return { state: { datasetId, ...metadata, status: "invalid", errorCode: "PUBLICATION_STATUS_MISMATCH" }, records: [] };
      }
      const approval = parseApproval(data.approval);
      if (!approval) return { state: { datasetId, ...metadata, status: "invalid", errorCode: "APPROVAL_EVIDENCE_INVALID" }, records: [] };
      if (!Array.isArray(data.records) || typeof data.recordCount !== "number" || data.records.length !== data.recordCount) {
        return { state: { datasetId, ...metadata, status: "invalid", errorCode: "RECORD_COUNT_MISMATCH" }, records: [] };
      }
      if (data.records.length > MAX_RECORDS_PER_DATASET) {
        return { state: { datasetId, ...metadata, status: "invalid", errorCode: "TOO_MANY_RECORDS" }, records: [] };
      }
      if (data.status === "empty" && data.records.length !== 0) {
        return { state: { datasetId, ...metadata, status: "invalid", errorCode: "EMPTY_DATASET_HAS_RECORDS" }, records: [] };
      }
      if (data.status === "ok" && data.records.length === 0) {
        return { state: { datasetId, ...metadata, status: "invalid", errorCode: "PUBLISHED_DATASET_HAS_NO_RECORDS" }, records: [] };
      }
      const records = [];
      const seen = new Set();
      for (const record of data.records) {
        const error = validateRecord(record, datasetId);
        if (error) return { state: { datasetId, ...metadata, status: "invalid", errorCode: error }, records: [] };
        if (seen.has(record.recordId)) return { state: { datasetId, ...metadata, status: "invalid", errorCode: "DUPLICATE_RECORD_ID" }, records: [] };
        seen.add(record.recordId);
        records.push(normalizeRecord(record, datasetId, metadata.title, approval));
      }
      return {
        state: {
          datasetId,
          ...metadata,
          status: data.status === "empty" ? "empty" : "ready",
          approval,
          recordCount: records.length,
        },
        records,
      };
    }

    return { state: { datasetId, status: "invalid", errorCode: "UNKNOWN_STATUS" }, records: [] };
  } catch (error) {
    return {
      state: {
        datasetId,
        status: "unavailable",
        errorCode: error?.name === "AbortError" ? "SOURCE_TIMEOUT" : "SOURCE_FETCH_FAILED",
      },
      records: [],
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchObservatoryCanonicalEvidence(query, fetchImpl = fetch, options = {}) {
  const datasetIds = selectCanonicalDatasets(query);
  if (!datasetIds.length) {
    return baseResult("skipped", {
      limitations: ["No canonical NDEO dataset was relevant to this question."],
    });
  }

  const baseUrl = String(options.url || process.env.CIVIC_OBSERVATORY_CANONICAL_URL || DEFAULT_OBSERVATORY_CANONICAL_URL).trim();
  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch {
    return baseResult("invalid", {
      limitations: ["The configured canonical NDEO endpoint URL is invalid."],
      errorCode: "INVALID_ENDPOINT",
    });
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== ALLOWED_HOST || parsed.pathname !== ALLOWED_PATH) {
    return baseResult("invalid", {
      limitations: ["The configured canonical NDEO endpoint is not the approved ISEYC Observatory endpoint."],
      errorCode: "UNTRUSTED_ENDPOINT",
    });
  }

  const timeoutMs = options.timeoutMs || 6000;
  const results = await Promise.all(datasetIds.map((datasetId) => fetchDataset(fetchImpl, baseUrl, datasetId, timeoutMs)));
  const datasets = results.map((item) => item.state);
  const records = results.flatMap((item) => item.records);
  const unavailable = datasets.filter((item) => ["unavailable"].includes(item.status)).length;
  const invalid = datasets.filter((item) => item.status === "invalid").length;
  const availableStates = datasets.filter((item) => ["ready", "empty", "not_published"].includes(item.status));

  let status;
  let errorCode = null;
  if (invalid > 0 && availableStates.length === 0) {
    status = "invalid";
    errorCode = "CANONICAL_RESPONSE_INVALID";
  } else if (unavailable > 0 && availableStates.length === 0) {
    status = "unavailable";
    errorCode = "CANONICAL_SOURCE_UNAVAILABLE";
  } else if (invalid > 0 || unavailable > 0) {
    status = "partial";
    errorCode = invalid > 0 ? "CANONICAL_RESPONSE_PARTIAL_INVALID" : "CANONICAL_SOURCE_PARTIAL_UNAVAILABLE";
  } else if (records.length > 0) {
    status = "ready";
  } else if (datasets.some((item) => item.status === "empty")) {
    status = "empty";
  } else {
    status = "not_published";
  }

  const limitations = [
    "Canonical NDEO records are served only after the Observatory publication register records reviewer and approver approval.",
    "Unpublished, invalid or unavailable datasets produce no values. Never invent or substitute figures.",
  ];
  if (records.length > 0) {
    limitations.push("Preserve each record's publisher, reference period, geography, unit, evidence type and limitations.");
  }
  if (status === "not_published") {
    limitations.push("The relevant NDEO dataset is validated but not published on the canonical contract; no evidence values are available.");
  }

  return baseResult(status, {
    datasets: datasets.map((item) => ({
      datasetId: item.datasetId,
      title: item.title || null,
      publisher: item.publisher || null,
      datasetVersion: item.datasetVersion || null,
      referencePeriods: item.referencePeriods || [],
      canonicalPath: item.canonicalPath || null,
      status: item.status,
      recordCount: item.recordCount ?? 0,
      approval: item.approval || null,
      errorCode: item.errorCode || null,
    })),
    records,
    limitations,
    errorCode,
  });
}

export function formatObservatoryCanonicalBlock(bundle) {
  if (!bundle || bundle.status === "skipped") {
    return "No canonical NDEO evidence was requested for this question.";
  }
  if (bundle.status === "invalid" || bundle.status === "unavailable") {
    return "CANONICAL_NDEO_STATUS: " + bundle.status + "\nNo canonical NDEO evidence was available. Do not invent or substitute values.";
  }
  const lines = [
    "SOURCE_LAYER: ISEYC Civic Intelligence Observatory — canonical NDEO evidence (contract 2.0.0)",
    "SOURCE_TYPE: canonical public evidence owned by NDEO; values are served only after the Observatory publication gate records reviewer and approver approval.",
    "STATUS: " + bundle.status,
    "RETRIEVED_AT: " + (bundle.fetchedAt || "unknown"),
  ];
  for (const dataset of bundle.datasets || []) {
    lines.push(
      "",
      "CANONICAL_DATASET_ID: " + dataset.datasetId,
      "DATASET_TITLE: " + (dataset.title || "unknown"),
      "PUBLISHER: " + (dataset.publisher || "unknown"),
      "DATASET_VERSION: " + (dataset.datasetVersion || "unknown"),
      "REFERENCE_PERIODS: " + ((dataset.referencePeriods || []).join(" | ") || "unknown"),
      "DATASET_STATUS: " + dataset.status,
    );
    if (dataset.status === "not_published") {
      lines.push("PUBLICATION_GATE: VALIDATED BUT NOT PUBLISHED. No canonical values are available for this dataset. Do not invent or substitute values.");
      continue;
    }
    if (dataset.status === "empty") {
      lines.push("PUBLICATION_GATE: PUBLISHED WITH ZERO RECORDS. Do not invent values.");
      continue;
    }
    if (dataset.status === "invalid" || dataset.status === "unavailable") {
      lines.push("PUBLICATION_GATE: " + dataset.status.toUpperCase() + " (" + (dataset.errorCode || "unknown") + "). No values accepted.");
      continue;
    }
    if (dataset.approval) {
      lines.push(
        "APPROVAL: reviewer=" + dataset.approval.reviewer +
        " | approver=" + dataset.approval.approver +
        " | timestamp=" + dataset.approval.approvalTimestamp +
        " | publishedVersion=" + dataset.approval.publishedVersion +
        " | evidenceVersion=" + dataset.approval.evidenceVersion,
      );
    }
  }
  for (const record of bundle.records || []) {
    lines.push(
      "",
      "CANONICAL_RECORD_ID: " + record.recordId,
      "DATASET_ID: " + record.datasetId,
      "TITLE: " + record.title,
      "PUBLISHER: " + record.publisher,
      "SOURCE_URL: " + record.sourceUrl,
      "PUBLICATION_DATE: " + (record.publicationDate || "not printed by source"),
      "REFERENCE_PERIOD: " + record.referencePeriod,
      "GEOGRAPHY: " + record.geography.label + " (" + record.geography.level + ")",
      "VALUE: " + (record.value === null ? "not available" : record.value) + " " + record.unit,
      "EVIDENCE_TYPE: " + record.evidenceType,
      "INTEGRITY: " + record.integrityStatus,
      "VALIDATION: " + record.validationStatus,
      "LIMITATIONS: " + record.limitations.join(" | "),
    );
  }
  for (const limitation of bundle.limitations || []) lines.push("BUNDLE_LIMITATION: " + limitation);
  lines.push("INTERPRETATION RULE: Preserve publisher, reference period, geography, unit and evidence type. Treat model prose as interpretation, never as evidence. Never present an unpublished dataset as published.");
  return lines.join("\n");
}
