const OPENFDA_LABEL_URL = "https://api.fda.gov/drug/label.json";
const OPENFDA_DOCUMENTATION_URL = "https://open.fda.gov/apis/drug/label/";
const SEARCH_RESULT_LIMIT = 20;
const CACHE_SECONDS = 60 * 60 * 24;
const REQUEST_TIMEOUT_MS = 8_000;

export const INFORMATION_NOT_AVAILABLE = "Information not available";

export const MEDICINE_CATEGORIES = [
  "All",
  "Pain Relief",
  "Antibiotics",
  "Vitamins",
  "Heart Medicines",
  "Diabetes",
  "Cold & Flu",
  "Mental Health",
  "Digestive Health",
] as const;

export type MedicineCategory = (typeof MEDICINE_CATEGORIES)[number];

export interface FdaDrugResult {
  id: string;
  medicineName: string;
  genericName: string;
  brandName: string;
  manufacturer: string;
  purposeSummary: string;
  purpose: string[];
  indications: string[];
  description: string[];
  warnings: string[];
  boxedWarnings: string[];
  contraindications: string[];
  dosage: string[];
  activeIngredients: string[];
  route: string[];
  packageDescription: string[];
  adverseReactions: string[];
  storage: string[];
  pregnancyWarning: string[];
  pediatricInformation: string[];
  interactions: string[];
  drugClass: string[];
  lastUpdated: string | null;
  category: MedicineCategory | "Other";
  sourceUrl: string;
}

export interface FdaSearchResponse {
  results: FdaDrugResult[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
  };
}

export class OpenFdaError extends Error {
  public readonly kind: "rate-limit" | "timeout" | "unavailable" | "invalid-response";

  constructor(
    kind: "rate-limit" | "timeout" | "unavailable" | "invalid-response",
    message: string,
  ) {
    super(message);
    this.kind = kind;
    this.name = "OpenFdaError";
  }
}

const SEARCH_ALIASES: Record<string, string[]> = {
  paracetamol: ["paracetamol", "acetaminophen"],
  panadol: ["panadol", "acetaminophen"],
  calpol: ["calpol", "acetaminophen", "paracetamol"],
  crocin: ["crocin", "acetaminophen", "paracetamol"],
  tylenol: ["tylenol", "acetaminophen"],
};

const SIMPLE_PURPOSES: Array<{ terms: string[]; summary: string }> = [
  {
    terms: ["acetaminophen", "paracetamol", "tylenol", "panadol", "calpol", "crocin"],
    summary:
      "Used to reduce fever and relieve mild to moderate pain, such as headaches, toothaches, muscle aches, and cold or flu discomfort.",
  },
  {
    terms: ["ibuprofen"],
    summary:
      "Used to reduce inflammation, relieve mild to moderate pain, and lower fever.",
  },
  {
    terms: ["aspirin", "acetylsalicylic"],
    summary:
      "Used for pain and fever relief. Some aspirin products are also prescribed for specific heart and blood-vessel conditions.",
  },
  {
    terms: ["amoxicillin"],
    summary:
      "An antibiotic used for certain bacterial infections. It should only be taken when prescribed by a qualified healthcare professional.",
  },
  {
    terms: ["metformin"],
    summary:
      "Used with diet and activity to help control blood sugar in people with type 2 diabetes.",
  },
  {
    terms: ["cetirizine"],
    summary:
      "An antihistamine used to relieve allergy symptoms such as sneezing, a runny nose, itchy eyes, and hives.",
  },
];

const SEARCH_FIELDS = [
  "openfda.generic_name",
  "openfda.brand_name",
  "openfda.substance_name",
  "active_ingredient",
] as const;

export async function searchDrugs(
  query: string,
  options: { page?: number; pageSize?: number; category?: MedicineCategory } = {},
): Promise<FdaSearchResponse> {
  const normalizedQuery = normalizeQuery(query);
  if (!normalizedQuery) {
    return emptySearchResponse(options.page, options.pageSize);
  }

  const terms = expandSearchTerms(normalizedQuery);
  let rawResults = await fetchLabels(buildFieldQuery(terms), SEARCH_RESULT_LIMIT);
  let parsed = parseFdaResults(rawResults)
    .map((drug) => ({ drug, score: relevanceScore(drug, terms) }))
    .filter(({ score }) => score > 0);

  if (parsed.length === 0) {
    const fuzzyQuery = buildPrefixQuery(terms);
    if (fuzzyQuery) {
      rawResults = await fetchLabels(fuzzyQuery, SEARCH_RESULT_LIMIT);
      parsed = parseFdaResults(rawResults)
        .map((drug) => ({ drug, score: relevanceScore(drug, terms) }))
        .filter(({ score }) => score > 0);
    }
  }

  const deduplicated = deduplicateResults(parsed)
    .filter(
      ({ drug }) =>
        !options.category ||
        options.category === "All" ||
        drug.category === options.category,
    )
    .sort((a, b) => b.score - a.score)
    .map(({ drug }) => drug);

  const page = positiveInteger(options.page, 1);
  const pageSize = Math.min(positiveInteger(options.pageSize, 8), 20);
  const start = (page - 1) * pageSize;
  const results = deduplicated.slice(start, start + pageSize);
  const totalPages = Math.max(1, Math.ceil(deduplicated.length / pageSize));

  return {
    results,
    pagination: {
      page,
      pageSize,
      total: deduplicated.length,
      totalPages,
      hasNextPage: page < totalPages,
    },
  };
}

export async function getDrugById(id: string): Promise<FdaDrugResult | null> {
  const safeId = id.trim().slice(0, 200);
  if (!safeId) return null;

  const results = await fetchLabels(`id:"${escapeLuceneValue(safeId)}"`, 1);
  return parseFdaResults(results)[0] ?? null;
}

export function parseFdaResults(results: unknown[]): FdaDrugResult[] {
  return results.flatMap((value, index) => {
    if (!isRecord(value)) return [];
    const item = value;
    const openfda = isRecord(item.openfda) ? item.openfda : {};
    const genericNames = toStringArray(openfda.generic_name);
    const brandNames = toStringArray(openfda.brand_name);
    const substanceNames = toStringArray(openfda.substance_name);
    const activeIngredients = uniqueStrings([
      ...toStringArray(item.active_ingredient),
      ...substanceNames,
    ]);
    const genericName = firstAvailable(genericNames, activeIngredients);
    const brandName = firstAvailable(brandNames);
    const medicineName = firstAvailable(brandNames, genericNames, activeIngredients);
    const manufacturer = firstAvailable(toStringArray(openfda.manufacturer_name));
    const purpose = toStringArray(item.purpose);
    const indications = toStringArray(item.indications_and_usage);
    const id = typeof item.id === "string" && item.id.trim() ? item.id : `fda-${index}`;
    const drugClass = uniqueStrings([
      ...toStringArray(openfda.pharm_class_epc),
      ...toStringArray(openfda.pharm_class_cs),
      ...toStringArray(openfda.pharm_class_moa),
    ]);

    const result: FdaDrugResult = {
      id,
      medicineName,
      genericName,
      brandName,
      manufacturer,
      purposeSummary: buildPurposeSummary({
        medicineName,
        genericName,
        activeIngredients,
        purpose,
        indications,
      }),
      purpose,
      indications,
      description: toStringArray(item.description),
      warnings: uniqueStrings([
        ...toStringArray(item.warnings),
        ...toStringArray(item.warnings_and_cautions),
      ]),
      boxedWarnings: toStringArray(item.boxed_warning),
      contraindications: toStringArray(item.contraindications),
      dosage: toStringArray(item.dosage_and_administration),
      activeIngredients,
      route: toStringArray(openfda.route),
      packageDescription: uniqueStrings([
        ...toStringArray(item.package_label_principal_display_panel),
        ...toStringArray(openfda.package_ndc),
      ]),
      adverseReactions: toStringArray(item.adverse_reactions),
      storage: toStringArray(item.storage_and_handling),
      pregnancyWarning: uniqueStrings([
        ...toStringArray(item.pregnancy),
        ...toStringArray(item.pregnancy_or_breast_feeding),
      ]),
      pediatricInformation: toStringArray(item.pediatric_use),
      interactions: toStringArray(item.drug_interactions),
      drugClass,
      lastUpdated: parseEffectiveTime(item.effective_time),
      category: classifyMedicine([
        medicineName,
        genericName,
        ...activeIngredients,
        ...drugClass,
        ...purpose,
        ...indications,
      ]),
      sourceUrl: `${OPENFDA_LABEL_URL}?search=id:${encodeURIComponent(id)}&limit=1`,
    };

    return [result];
  });
}

export function buildFieldQuery(terms: string[]): string {
  return SEARCH_FIELDS.flatMap((field) =>
    terms.map((term) => `${field}:"${escapeLuceneValue(term)}"`),
  ).join(" OR ");
}

function buildPrefixQuery(terms: string[]): string {
  const prefixes = terms
    .flatMap((term) => term.split(/\s+/))
    .filter((term) => term.length >= 4)
    .map((term) => escapeLuceneValue(term));

  return SEARCH_FIELDS.flatMap((field) =>
    prefixes.map((prefix) => `${field}:${prefix}*`),
  ).join(" OR ");
}

function expandSearchTerms(query: string): string[] {
  return uniqueStrings([query, ...(SEARCH_ALIASES[query] ?? [])]);
}

function normalizeQuery(query: string): string {
  return query
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function escapeLuceneValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

async function fetchLabels(search: string, limit: number): Promise<unknown[]> {
  const params = new URLSearchParams({
    search,
    limit: String(limit),
  });

  let response: Response;
  try {
    response = await fetch(`${OPENFDA_LABEL_URL}?${params.toString()}`, {
      next: { revalidate: CACHE_SECONDS },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new OpenFdaError("timeout", "OpenFDA took too long to respond.");
    }
    throw new OpenFdaError("unavailable", "OpenFDA is currently unavailable.");
  }

  if (response.status === 404) return [];
  if (response.status === 429) {
    throw new OpenFdaError("rate-limit", "OpenFDA rate limit reached.");
  }
  if (!response.ok) {
    throw new OpenFdaError("unavailable", "OpenFDA returned an unavailable response.");
  }

  const data: unknown = await response.json().catch(() => null);
  if (!isRecord(data) || !Array.isArray(data.results)) {
    throw new OpenFdaError("invalid-response", "OpenFDA returned an invalid response.");
  }
  return data.results;
}

function relevanceScore(drug: FdaDrugResult, terms: string[]): number {
  const primaryValues = [
    drug.medicineName,
    drug.genericName,
    drug.brandName,
    ...drug.activeIngredients,
  ]
    .filter((value) => value !== INFORMATION_NOT_AVAILABLE)
    .map((value) => value.toLocaleLowerCase("en"));

  return terms.reduce((best, term) => {
    const normalizedTerm = term.toLocaleLowerCase("en");
    const termTokens = normalizedTerm.split(/\s+/).filter(Boolean);
    const valueScore = primaryValues.reduce((highest, value) => {
      if (value === normalizedTerm) return Math.max(highest, 120);
      if (value.startsWith(normalizedTerm)) return Math.max(highest, 100);
      if (value.includes(normalizedTerm)) return Math.max(highest, 80);
      if (termTokens.every((token) => value.includes(token))) {
        return Math.max(highest, 60);
      }
      return highest;
    }, 0);
    return Math.max(best, valueScore);
  }, 0);
}

function deduplicateResults(
  scored: Array<{ drug: FdaDrugResult; score: number }>,
): Array<{ drug: FdaDrugResult; score: number }> {
  const byIdentity = new Map<string, { drug: FdaDrugResult; score: number }>();
  for (const item of scored) {
    const key = [
      item.drug.genericName,
      item.drug.brandName,
      item.drug.manufacturer,
    ]
      .join("|")
      .toLocaleLowerCase("en");
    const existing = byIdentity.get(key);
    if (!existing) {
      byIdentity.set(key, item);
      continue;
    }

    byIdentity.set(key, {
      score: Math.max(existing.score, item.score),
      drug: mergeMatchingLabels(existing.drug, item.drug),
    });
  }
  return [...byIdentity.values()];
}

function mergeMatchingLabels(
  current: FdaDrugResult,
  incoming: FdaDrugResult,
): FdaDrugResult {
  const merge = (left: string[], right: string[]) => uniqueStrings([...left, ...right]);
  const currentDate = current.lastUpdated ?? "";
  const incomingDate = incoming.lastUpdated ?? "";
  const latest = incomingDate > currentDate ? incoming : current;

  const merged: FdaDrugResult = {
    ...latest,
    purpose: merge(current.purpose, incoming.purpose),
    indications: merge(current.indications, incoming.indications),
    description: merge(current.description, incoming.description),
    warnings: merge(current.warnings, incoming.warnings),
    boxedWarnings: merge(current.boxedWarnings, incoming.boxedWarnings),
    contraindications: merge(current.contraindications, incoming.contraindications),
    dosage: merge(current.dosage, incoming.dosage),
    activeIngredients: merge(current.activeIngredients, incoming.activeIngredients),
    route: merge(current.route, incoming.route),
    packageDescription: merge(current.packageDescription, incoming.packageDescription),
    adverseReactions: merge(current.adverseReactions, incoming.adverseReactions),
    storage: merge(current.storage, incoming.storage),
    pregnancyWarning: merge(current.pregnancyWarning, incoming.pregnancyWarning),
    pediatricInformation: merge(
      current.pediatricInformation,
      incoming.pediatricInformation,
    ),
    interactions: merge(current.interactions, incoming.interactions),
    drugClass: merge(current.drugClass, incoming.drugClass),
  };

  return {
    ...merged,
    purposeSummary: buildPurposeSummary({
      medicineName: merged.medicineName,
      genericName: merged.genericName,
      activeIngredients: merged.activeIngredients,
      purpose: merged.purpose,
      indications: merged.indications,
    }),
  };
}

function buildPurposeSummary(input: {
  medicineName: string;
  genericName: string;
  activeIngredients: string[];
  purpose: string[];
  indications: string[];
}): string {
  const identity = [
    input.medicineName,
    input.genericName,
    ...input.activeIngredients,
  ]
    .join(" ")
    .toLocaleLowerCase("en");
  const known = SIMPLE_PURPOSES.find(({ terms }) =>
    terms.some((term) => identity.includes(term)),
  );
  if (known) return known.summary;

  const labelText = firstAvailable(input.indications, input.purpose);
  if (labelText === INFORMATION_NOT_AVAILABLE) return labelText;
  const firstSentence = labelText.match(/^.*?[.!?](?:\s|$)/)?.[0] ?? labelText;
  return firstSentence.length > 260
    ? `${firstSentence.slice(0, 257).trimEnd()}...`
    : firstSentence;
}

function classifyMedicine(values: string[]): FdaDrugResult["category"] {
  const text = values.join(" ").toLocaleLowerCase("en");
  const categories: Array<[Exclude<FdaDrugResult["category"], "Other" | "All">, string[]]> = [
    ["Antibiotics", ["antibiotic", "antibacterial", "amoxicillin", "penicillin", "cephalosporin"]],
    ["Vitamins", ["vitamin", "multivitamin", "supplement"]],
    ["Heart Medicines", ["cardiovascular", "hypertension", "blood pressure", "antianginal", "statin"]],
    ["Diabetes", ["diabetes", "antidiabetic", "metformin", "insulin", "blood glucose"]],
    ["Cold & Flu", ["cold", "influenza", "cough", "decongestant", "antihistamine"]],
    ["Mental Health", ["antidepressant", "antipsychotic", "anxiety", "depression", "psychiatric"]],
    ["Digestive Health", ["antacid", "gastrointestinal", "heartburn", "constipation", "diarrhea"]],
    ["Pain Relief", ["analgesic", "pain", "acetaminophen", "paracetamol", "ibuprofen", "aspirin"]],
  ];
  return categories.find(([, keywords]) => keywords.some((keyword) => text.includes(keyword)))?.[0] ?? "Other";
}

function parseEffectiveTime(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{8}$/.test(value)) return null;
  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
}

function firstAvailable(...groups: string[][]): string {
  return groups.flat().find((value) => value.trim()) ?? INFORMATION_NOT_AVAILABLE;
}

function toStringArray(value: unknown): string[] {
  if (value == null) return [];
  const values = Array.isArray(value) ? value : [value];
  return uniqueStrings(
    values
      .filter((item): item is string | number => typeof item === "string" || typeof item === "number")
      .map((item) =>
        String(item)
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .trim(),
      )
      .filter(Boolean),
  );
}

function uniqueStrings(values: string[]): string[] {
  return [...new Map(values.map((value) => [value.toLocaleLowerCase("en"), value])).values()];
}

function positiveInteger(value: number | undefined, fallback: number): number {
  return Number.isInteger(value) && Number(value) > 0 ? Number(value) : fallback;
}

function emptySearchResponse(page = 1, pageSize = 8): FdaSearchResponse {
  return {
    results: [],
    pagination: {
      page: positiveInteger(page, 1),
      pageSize: positiveInteger(pageSize, 8),
      total: 0,
      totalPages: 1,
      hasNextPage: false,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export { OPENFDA_DOCUMENTATION_URL };
