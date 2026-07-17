import type { foodEstimateSchema, webhookEventSchema } from "@/lib/contracts/commercial-social";
import type { z } from "zod";

export interface SignedUpload {
  key: string;
  uploadUrl: string;
  expiresAt: Date;
  requiredHeaders: Record<string, string>;
}

export interface SignedUploadProvider {
  createUpload(input: { key: string; contentType: string; sizeBytes: number }): Promise<SignedUpload>;
  read(key: string): Promise<Uint8Array>;
  replace(key: string, data: Uint8Array, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface ModerationProvider {
  moderate(input: { text?: string; image?: Uint8Array }): Promise<{
    allowed: boolean;
    categories: string[];
    provider: string;
  }>;
}

export interface FoodVisionProvider {
  estimate(input: Uint8Array, contentType: string): Promise<z.infer<typeof foodEstimateSchema>>;
}

export interface BarcodeProduct {
  barcode: string;
  name: string;
  ingredients: string[];
  allergens: string[];
  provenance: { provider: string; retrievedAt: string; sourceUrl?: string };
}

export interface BarcodeProvider {
  lookup(barcode: string): Promise<BarcodeProduct | null>;
}

export interface VoiceSpeechProvider {
  transcribe(input: Uint8Array, contentType: string): Promise<{
    transcript: string;
    confidence: number | null;
    provider: string;
  }>;
  synthesize(text: string): Promise<{ audio: Uint8Array; contentType: string } | null>;
}

export interface BillingAdapter {
  readonly name: string;
  createCheckout(input: { userId: string; plan: string; returnUrl: string }): Promise<{ url: string }>;
  verifyWebhook(input: { rawBody: Uint8Array; signature: string | null }): Promise<z.infer<typeof webhookEventSchema>>;
}

export class ProviderDisabledError extends Error {
  constructor(provider: string) {
    super(`${provider} is not configured. No external action was performed.`);
    this.name = "ProviderDisabledError";
  }
}

export class DisabledBillingProvider implements BillingAdapter {
  readonly name = "disabled";
  async createCheckout(): Promise<{ url: string }> { throw new ProviderDisabledError("Billing"); }
  async verifyWebhook(): Promise<z.infer<typeof webhookEventSchema>> { throw new ProviderDisabledError("Billing webhook"); }
}

export class DisabledFoodVisionProvider implements FoodVisionProvider {
  async estimate(): Promise<never> { throw new ProviderDisabledError("Food recognition"); }
}

export class DisabledBarcodeProvider implements BarcodeProvider {
  async lookup() { return null; }
}

export class DisabledSpeechProvider implements VoiceSpeechProvider {
  async transcribe(): Promise<never> { throw new ProviderDisabledError("Speech transcription"); }
  async synthesize() { return null; }
}

export class DisabledSignedUploadProvider implements SignedUploadProvider {
  async createUpload(): Promise<never> { throw new ProviderDisabledError("Private image upload"); }
  async read(): Promise<never> { throw new ProviderDisabledError("Private image upload"); }
  async replace(): Promise<never> { throw new ProviderDisabledError("Private image upload"); }
  async delete(): Promise<void> { return; }
}

export class LocalModerationProvider implements ModerationProvider {
  async moderate(input: { text?: string }) {
    const unsafe = /\b(suicide method|buy illegal drugs|hate speech)\b/i.test(input.text ?? "");
    return { allowed: !unsafe, categories: unsafe ? ["local-safety-rule"] : [], provider: "local-rules-v1" };
  }
}

export const commercialProviders = {
  billing: new DisabledBillingProvider() as BillingAdapter,
  vision: new DisabledFoodVisionProvider() as FoodVisionProvider,
  barcode: new DisabledBarcodeProvider() as BarcodeProvider,
  speech: new DisabledSpeechProvider() as VoiceSpeechProvider,
  uploads: new DisabledSignedUploadProvider() as SignedUploadProvider,
  moderation: new LocalModerationProvider() as ModerationProvider,
};
