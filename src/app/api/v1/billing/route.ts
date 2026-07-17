import { NextResponse } from "next/server";
import { z } from "zod";
import { withApiRoute, ApiRouteError } from "@/lib/api/route";
import { billingSummary } from "@/server/services/commercial.service";
import { decideFeatureAccess } from "@/application/commercial/entitlements";
import { prismaEntitlements } from "@/server/services/commercial.service";
import { commercialProviders, ProviderDisabledError } from "@/server/providers/commercial";

export const GET = withApiRoute({}, async ({ userId }) => billingSummary(userId));

export const POST = withApiRoute(
  {
    schema: z.object({
      plan: z.enum(["PLUS", "PRO"]),
      returnUrl: z.string().url(),
    }),
    rateLimit: { feature: "billing-checkout", limit: 5, windowMs: 60_000 },
  },
  async ({ userId }, data) => {
    const access = await decideFeatureAccess(prismaEntitlements, userId, "billing");
    if (!access.allowed) {
      throw new ApiRouteError(503, "SERVICE_UNAVAILABLE", "Billing is not configured. No transaction was created.");
    }
    try {
      const checkout = await commercialProviders.billing.createCheckout({
        userId,
        plan: data.plan,
        returnUrl: data.returnUrl,
      });
      return NextResponse.json(checkout, { status: 201 });
    } catch (error) {
      if (error instanceof ProviderDisabledError) {
        throw new ApiRouteError(503, "SERVICE_UNAVAILABLE", error.message);
      }
      throw error;
    }
  },
);
