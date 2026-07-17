export const FOOD_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
export const FOOD_IMAGE_CONSENT_VERSION = "food-image-v1" as const;
export const DEFAULT_IMAGE_RETENTION_DAYS = 7;

type SupportedImageMime = "image/jpeg" | "image/png" | "image/webp";

function detectedMime(bytes: Uint8Array): SupportedImageMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) return "image/png";
  if (
    bytes.length >= 12 &&
    new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
    new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
  ) return "image/webp";
  return null;
}

export function validateFoodImage(
  bytes: Uint8Array,
  declaredMime: string,
  maxBytes = FOOD_IMAGE_MAX_BYTES,
): { mime: SupportedImageMime; bytes: Uint8Array; privacyPolicy: string } {
  if (bytes.length === 0 || bytes.length > maxBytes) throw new Error("Image must be between 1 byte and 8 MB.");
  const mime = detectedMime(bytes);
  if (!mime || mime !== declaredMime) throw new Error("Image type does not match its contents.");
  return {
    mime,
    bytes: mime === "image/jpeg" ? stripJpegMetadata(bytes) : bytes,
    privacyPolicy: mime === "image/jpeg"
      ? "JPEG APP metadata, including EXIF and location, was removed before storage."
      : "Only image pixels are sent to the configured provider; source filenames are never stored.",
  };
}

/** Removes all JPEG APPn and COM segments while retaining image and encoding data. */
export function stripJpegMetadata(input: Uint8Array): Uint8Array {
  if (detectedMime(input) !== "image/jpeg") throw new Error("Invalid JPEG.");
  const output: number[] = [0xff, 0xd8];
  let offset = 2;
  while (offset < input.length) {
    if (input[offset] !== 0xff || offset + 1 >= input.length) throw new Error("Malformed JPEG.");
    const marker = input[offset + 1];
    if (marker === 0xda) {
      output.push(...input.slice(offset));
      return Uint8Array.from(output);
    }
    if (marker === 0xd9) {
      output.push(0xff, 0xd9);
      return Uint8Array.from(output);
    }
    if (offset + 3 >= input.length) throw new Error("Malformed JPEG segment.");
    const length = (input[offset + 2] << 8) | input[offset + 3];
    if (length < 2 || offset + length + 2 > input.length) throw new Error("Malformed JPEG segment.");
    const shouldStrip = (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe;
    if (!shouldStrip) output.push(...input.slice(offset, offset + length + 2));
    offset += length + 2;
  }
  throw new Error("JPEG is missing image data.");
}

export function randomObjectKey(userId: string, extension: string) {
  const safeExtension = extension.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
  return `private/food/${userId}/${crypto.randomUUID()}.${safeExtension || "bin"}`;
}

export function retentionDeadline(now = new Date(), days = DEFAULT_IMAGE_RETENTION_DAYS) {
  return new Date(now.getTime() + days * 86_400_000);
}

export function normalizeBarcode(input: string) {
  return input.replace(/[\s-]/g, "");
}

export function validateBarcode(input: string) {
  const normalized = normalizeBarcode(input);
  if (!/^\d{8}$|^\d{12,14}$/.test(normalized)) throw new Error("Barcode must be EAN-8, UPC-A, EAN-13, or GTIN-14.");
  const digits = [...normalized].map(Number);
  const check = digits.pop()!;
  const sum = digits
    .reverse()
    .reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  if ((10 - (sum % 10)) % 10 !== check) throw new Error("Barcode check digit is invalid.");
  return normalized;
}

const crisisPatterns = [
  /\b(kill|hurt)\s+(myself|me)\b/i,
  /\bsuicid(?:e|al)\b/i,
  /\b(end|take)\s+my\s+(life|own life)\b/i,
  /\bself[- ]harm\b/i,
];

export function voiceSafety(text: string) {
  const crisis = crisisPatterns.some((pattern) => pattern.test(text));
  return {
    crisis,
    canContinueWithCoach: !crisis,
    response: crisis
      ? "I’m concerned about your immediate safety. Please contact your local emergency number or crisis service now, and reach out to someone you trust who can stay with you. This service cannot provide emergency help."
      : null,
  };
}

export type SocialVisibility = "PUBLIC" | "FOLLOWERS" | "PRIVATE";
export function canViewSocialContent(input: {
  viewerId: string;
  ownerId: string;
  visibility: SocialVisibility;
  viewerFollowsOwner: boolean;
  eitherBlocked: boolean;
  moderationStatus: "PENDING" | "VISIBLE" | "REJECTED" | "REMOVED";
}) {
  if (input.eitherBlocked || input.moderationStatus !== "VISIBLE") return false;
  if (input.viewerId === input.ownerId) return true;
  if (input.visibility === "PUBLIC") return true;
  return input.visibility === "FOLLOWERS" && input.viewerFollowsOwner;
}

export function assertSocialOwnership(actorId: string, ownerId: string) {
  if (actorId !== ownerId) throw new Error("You do not own this content.");
}

export function allergenWarnings(
  ingredients: string[],
  allergens: string[],
  provenance: { provider: string; retrievedAt: string },
) {
  const normalized = ingredients.join(" ").toLowerCase();
  return allergens
    .filter((allergen) => normalized.includes(allergen.toLowerCase()))
    .map((allergen) => ({
      allergen,
      confidence: "ingredient-text-match" as const,
      message: `Ingredient text may contain ${allergen}. Verify the physical label.`,
      provenance,
    }));
}
