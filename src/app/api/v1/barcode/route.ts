import { z } from "zod";
import { ApiRouteError, withApiRoute } from "@/lib/api/route";
import { barcodeLookupSchema, productCorrectionSchema } from "@/lib/contracts/commercial-social";
import { allergenWarnings, validateBarcode } from "@/application/commercial/safety";
import { decideFeatureAccess, consumeFeature } from "@/application/commercial/entitlements";
import { prismaEntitlements } from "@/server/services/commercial.service";
import { commercialProviders } from "@/server/providers/commercial";
import { prisma } from "@/lib/db/prisma";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("lookup"), input: barcodeLookupSchema }),
  z.object({ action: z.literal("correct"), input: productCorrectionSchema }),
]);

export const POST = withApiRoute(
  {
    schema,
    maxBodyBytes: 16 * 1024,
    rateLimit: { feature: "barcode", limit: 30, windowMs: 60_000 },
  },
  async ({ userId }, data) => {
    const access = await decideFeatureAccess(prismaEntitlements, userId, "barcodeLookup");
    if (!access.allowed) throw new ApiRouteError(403, "FORBIDDEN", "Barcode lookup is unavailable.");
    const barcode = validateBarcode(data.input.barcode);
    if (data.action === "correct") {
      const product = await prisma.cachedProduct.findUnique({ where: { barcode } });
      if (!product) throw new ApiRouteError(404, "NOT_FOUND", "Product is not cached.");
      return prisma.productCorrection.create({
        data: { userId, productId: product.id, correction: data.input },
        select: { id: true, status: true, createdAt: true },
      });
    }
    let product = await prisma.cachedProduct.findFirst({
      where: { barcode, expiresAt: { gt: new Date() } },
    });
    if (!product) {
      const found = await commercialProviders.barcode.lookup(barcode);
      if (!found) {
        return { product: null, degraded: true, message: "No product provider is configured or the barcode was not found." };
      }
      product = await prisma.cachedProduct.upsert({
        where: { barcode },
        create: {
          barcode: found.barcode,
          name: found.name,
          ingredients: found.ingredients,
          allergens: found.allergens,
          provenance: found.provenance,
          provider: found.provenance.provider,
          retrievedAt: new Date(found.provenance.retrievedAt),
          expiresAt: new Date(Date.now() + 30 * 86_400_000),
        },
        update: {
          name: found.name,
          ingredients: found.ingredients,
          allergens: found.allergens,
          provenance: found.provenance,
          provider: found.provenance.provider,
          retrievedAt: new Date(found.provenance.retrievedAt),
          expiresAt: new Date(Date.now() + 30 * 86_400_000),
        },
      });
    }
    await consumeFeature(prismaEntitlements, userId, "barcodeLookup");
    const preferences = await prisma.userPreferences.findUnique({
      where: { userId },
      select: { allergies: true },
    });
    return {
      product,
      warnings: allergenWarnings(
        product.ingredients,
        preferences?.allergies ?? [],
        product.provenance as { provider: string; retrievedAt: string },
      ),
      disclaimer: "Provider data may be incomplete. Always verify ingredients and allergens on the physical label.",
    };
  },
);
