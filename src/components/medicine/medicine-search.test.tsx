import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MedicineSearch } from "./medicine-search";

vi.mock("@/components/shared/motion", () => ({
  PageTransition: ({
    children,
    className,
  }: PropsWithChildren<{ className?: string }>) => (
    <div className={className}>{children}</div>
  ),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("MedicineSearch", () => {
  it("renders purpose-first results without Unknown placeholders", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            query: "ibuprofen",
            results: [
              {
                id: "ibuprofen-label",
                medicineName: "Ibuprofen",
                genericName: "IBUPROFEN",
                brandName: "Ibuprofen",
                manufacturer: "Example Labs",
                purposeSummary:
                  "Used to reduce inflammation, relieve mild to moderate pain, and lower fever.",
                purpose: [],
                indications: ["For temporary relief of minor aches and pains."],
                description: [],
                warnings: ["Read and follow the complete FDA label."],
                boxedWarnings: [],
                contraindications: [],
                dosage: ["Follow the labeled directions."],
                activeIngredients: ["IBUPROFEN"],
                route: ["ORAL"],
                packageDescription: [],
                adverseReactions: [],
                storage: [],
                pregnancyWarning: [],
                pediatricInformation: [],
                interactions: [],
                drugClass: ["Nonsteroidal Anti-inflammatory Drug"],
                lastUpdated: "2026-01-01",
                category: "Pain Relief",
                sourceUrl: "https://api.fda.gov/example",
              },
            ],
            pagination: {
              page: 1,
              pageSize: 8,
              total: 1,
              totalPages: 1,
              hasNextPage: false,
            },
          }),
          { status: 200 },
        ),
      ),
    );

    render(<MedicineSearch />);
    fireEvent.change(screen.getByRole("textbox", { name: "Medicine name" }), {
      target: { value: "ibuprofen" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Ibuprofen" })).toBeInTheDocument();
    });
    expect(screen.getByText("Medicine purpose")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Used to reduce inflammation, relieve mild to moderate pain, and lower fever.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/unknown/i)).not.toBeInTheDocument();
    expect(screen.getByText(/do not self-medicate/i)).toBeInTheDocument();
  });

  it("shows a useful no-results state", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            query: "notarealmedicine",
            results: [],
            pagination: {
              page: 1,
              pageSize: 8,
              total: 0,
              totalPages: 1,
              hasNextPage: false,
            },
          }),
          { status: 200 },
        ),
      ),
    );

    render(<MedicineSearch />);
    fireEvent.change(screen.getByRole("textbox", { name: "Medicine name" }), {
      target: { value: "notarealmedicine" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^search$/i }));

    expect(
      await screen.findByRole("heading", { name: "No relevant medicine found" }),
    ).toBeInTheDocument();
  });
});
