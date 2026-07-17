import { NextResponse } from "next/server";
import { getFeatureFlags } from "@/application/commercial/entitlements";
import { projectBillingWebhook } from "@/application/commercial/billing-admin";
import { prismaBillingProjection } from "@/server/services/commercial.service";
import { commercialProviders, ProviderDisabledError } from "@/server/providers/commercial";
import { webhookEventSchema } from "@/lib/contracts/commercial-social";

const MAX_WEBHOOK_BYTES = 256 * 1024;

export async function POST(request: Request) {
  if (!getFeatureFlags().billing) {
    return NextResponse.json({ error: "Billing webhooks are disabled." }, { status: 404 });
  }
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ error: "Webhook is too large." }, { status: 413 });
  }
  const rawBody = new Uint8Array(await request.arrayBuffer());
  if (rawBody.byteLength > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ error: "Webhook is too large." }, { status: 413 });
  }
  try {
    const parsed = webhookEventSchema.parse(await commercialProviders.billing.verifyWebhook({
      rawBody,
      signature: request.headers.get("x-billing-signature"),
    }));
    const result = await projectBillingWebhook(
      prismaBillingProjection,
      commercialProviders.billing.name,
      parsed,
    );
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ProviderDisabledError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    return NextResponse.json({ error: "Invalid webhook signature or payload." }, { status: 400 });
  }
}
