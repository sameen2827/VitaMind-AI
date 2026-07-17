import { z } from "zod";
import {
  MEDICINE_CATEGORIES,
  OpenFdaError,
  searchDrugs,
} from "@/lib/fda/openfda-client";
import { ApiRouteError, withApiRoute } from "@/lib/api/route";

const querySchema = z.object({
  q: z.string().trim().min(2).max(80),
  page: z.coerce.number().int().positive().max(100).default(1),
  pageSize: z.coerce.number().int().positive().max(20).default(8),
  category: z.enum(MEDICINE_CATEGORIES).default("All"),
});

export const GET = withApiRoute(
  {
    rateLimit: { feature: "fda-search", limit: 30, windowMs: 60_000 },
    errorMessage: "Medicine search is temporarily unavailable.",
  },
  async (context) => {
    const searchParams = new URL(context.request.url).searchParams;
    const parsed = querySchema.safeParse({
      q: searchParams.get("q"),
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
      category: searchParams.get("category") ?? undefined,
    });
    if (!parsed.success) {
      throw new ApiRouteError(
        400,
        "VALIDATION_ERROR",
        "Enter at least two letters of a medicine name.",
      );
    }

    try {
      const response = await searchDrugs(parsed.data.q, {
        page: parsed.data.page,
        pageSize: parsed.data.pageSize,
        category: parsed.data.category,
      });
      return {
        query: parsed.data.q,
        ...response,
      };
    } catch (error) {
      if (error instanceof OpenFdaError) {
        if (error.kind === "rate-limit") {
          throw new ApiRouteError(
            429,
            "RATE_LIMITED",
            "Medicine data is busy right now. Please wait a moment and try again.",
          );
        }
        throw new ApiRouteError(
          503,
          "SERVICE_UNAVAILABLE",
          error.kind === "timeout"
            ? "Medicine data took too long to respond. Please try again."
            : "Medicine information is temporarily unavailable. Please try again shortly.",
        );
      }
      throw error;
    }
  },
);
