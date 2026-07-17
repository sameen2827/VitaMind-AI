import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildFieldQuery,
  INFORMATION_NOT_AVAILABLE,
  parseFdaResults,
  searchDrugs,
} from "./openfda-client";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OpenFDA medicine search", () => {
  it("builds explicit OR queries across medicine identity fields", () => {
    const query = buildFieldQuery(["acetaminophen"]);

    expect(query).toContain('openfda.generic_name:"acetaminophen"');
    expect(query).toContain('openfda.brand_name:"acetaminophen"');
    expect(query).toContain('openfda.substance_name:"acetaminophen"');
    expect(query).toContain('active_ingredient:"acetaminophen"');
    expect(query.split(" OR ")).toHaveLength(4);
  });

  it("maps requested label fields without emitting Unknown placeholders", () => {
    const [drug] = parseFdaResults([
      {
        id: "label-1",
        effective_time: "20260131",
        openfda: {
          brand_name: ["Example Brand"],
          generic_name: ["example ingredient"],
          manufacturer_name: ["Example Labs"],
          substance_name: ["EXAMPLE INGREDIENT"],
          route: ["ORAL"],
          pharm_class_epc: ["Example Class"],
        },
        purpose: ["Purpose text"],
        indications_and_usage: ["Uses text"],
        warnings: ["Warning text"],
        dosage_and_administration: ["Dose label text"],
        storage_and_handling: ["Store safely"],
        pregnancy: ["Pregnancy text"],
        pediatric_use: ["Pediatric text"],
        drug_interactions: ["Interaction text"],
        adverse_reactions: ["Side effect text"],
        package_label_principal_display_panel: ["Package text"],
      },
    ]);

    expect(drug).toMatchObject({
      medicineName: "Example Brand",
      genericName: "example ingredient",
      brandName: "Example Brand",
      manufacturer: "Example Labs",
      activeIngredients: ["EXAMPLE INGREDIENT"],
      route: ["ORAL"],
      dosage: ["Dose label text"],
      storage: ["Store safely"],
      pregnancyWarning: ["Pregnancy text"],
      pediatricInformation: ["Pediatric text"],
      interactions: ["Interaction text"],
      adverseReactions: ["Side effect text"],
      packageDescription: ["Package text"],
      lastUpdated: "2026-01-31",
    });
    expect(JSON.stringify(drug)).not.toContain("Unknown");
  });

  it("uses a meaningful unavailable value only for essential missing identity fields", () => {
    const [drug] = parseFdaResults([{ id: "sparse-label" }]);

    expect(drug.medicineName).toBe(INFORMATION_NOT_AVAILABLE);
    expect(drug.genericName).toBe(INFORMATION_NOT_AVAILABLE);
    expect(drug.manufacturer).toBe(INFORMATION_NOT_AVAILABLE);
    expect(drug.warnings).toEqual([]);
  });

  it("maps paracetamol to acetaminophen and excludes unrelated labels", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            {
              id: "unrelated",
              openfda: {
                generic_name: ["Pilocarpine Hydrochloride"],
                brand_name: ["Pilocarpine"],
                manufacturer_name: ["Unrelated Labs"],
              },
            },
            {
              id: "relevant",
              openfda: {
                generic_name: ["Acetaminophen"],
                brand_name: ["Acetaminophen"],
                substance_name: ["ACETAMINOPHEN"],
                manufacturer_name: ["Relevant Labs"],
              },
              indications_and_usage: ["For temporary relief of minor aches and pains."],
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await searchDrugs("paracetamol");

    expect(response.results).toHaveLength(1);
    expect(response.results[0].genericName).toBe("Acetaminophen");
    expect(response.results[0].purposeSummary).toContain("reduce fever");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("deduplicates equivalent labels and merges complementary details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            results: [
              {
                id: "short",
                openfda: {
                  generic_name: ["Ibuprofen"],
                  brand_name: ["Example Ibuprofen"],
                  manufacturer_name: ["Example Labs"],
                },
                dosage_and_administration: ["Follow the labeled directions."],
              },
              {
                id: "complete",
                openfda: {
                  generic_name: ["Ibuprofen"],
                  brand_name: ["Example Ibuprofen"],
                  manufacturer_name: ["Example Labs"],
                  substance_name: ["IBUPROFEN"],
                  route: ["ORAL"],
                },
                indications_and_usage: ["Pain and fever relief."],
                warnings: ["Read the complete label."],
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    const response = await searchDrugs("ibuprofen");

    expect(response.results).toHaveLength(1);
    expect(response.results[0].warnings).toEqual(["Read the complete label."]);
    expect(response.results[0].dosage).toEqual(["Follow the labeled directions."]);
    expect(response.results[0].route).toEqual(["ORAL"]);
  });
});
