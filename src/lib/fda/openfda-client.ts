const OPENFDA_BASE = "https://api.fda.gov/drug";

export interface FdaDrugResult {
  id: string;
  brandName: string;
  genericName: string;
  manufacturer: string;
  purpose: string[];
  warnings: string[];
  adverseReactions: string[];
  drugClass: string[];
  dosage: string[];
  indications: string[];
}

export async function searchDrugs(query: string): Promise<FdaDrugResult[]> {
  const encoded = encodeURIComponent(query);
  const url = `${OPENFDA_BASE}/label.json?search=openfda.brand_name:"${encoded}"+openfda.generic_name:"${encoded}"&limit=10`;

  try {
    const res = await fetch(url, { next: { revalidate: 86400 } });
    if (!res.ok) {
      const fallbackUrl = `${OPENFDA_BASE}/label.json?search=${encoded}&limit=10`;
      const fallback = await fetch(fallbackUrl, { next: { revalidate: 86400 } });
      if (!fallback.ok) return [];
      const data = await fallback.json();
      return parseFdaResults(data.results ?? []);
    }
    const data = await res.json();
    return parseFdaResults(data.results ?? []);
  } catch {
    return [];
  }
}

export async function getDrugById(id: string): Promise<FdaDrugResult | null> {
  try {
    const res = await fetch(`${OPENFDA_BASE}/label.json?search=id:"${id}"&limit=1`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const results = parseFdaResults(data.results ?? []);
    return results[0] ?? null;
  } catch {
    return null;
  }
}

function parseFdaResults(results: Record<string, unknown>[]): FdaDrugResult[] {
  return results.map((item, index) => {
    const openfda = (item.openfda ?? {}) as Record<string, string[]>;
    const id = (item.id as string) ?? `fda-${index}`;

    return {
      id,
      brandName: openfda.brand_name?.[0] ?? "Unknown",
      genericName: openfda.generic_name?.[0] ?? "Unknown",
      manufacturer: openfda.manufacturer_name?.[0] ?? "Unknown",
      purpose: toStringArray(item.purpose),
      warnings: toStringArray(item.warnings),
      adverseReactions: toStringArray(item.adverse_reactions),
      drugClass: openfda.pharm_class_epc ?? [],
      dosage: toStringArray(item.dosage_and_administration),
      indications: toStringArray(item.indications_and_usage),
    };
  });
}

function toStringArray(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String).slice(0, 5);
  return [String(value)].slice(0, 5);
}
