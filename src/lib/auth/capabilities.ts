export type AuthCapability =
  | "password-reset"
  | "email-verification"
  | "totp-mfa"
  | "passkey-mfa";

export interface AuthCapabilityProvider {
  supports(capability: AuthCapability): boolean;
  issuePasswordReset?(userId: string): Promise<void>;
  issueEmailVerification?(userId: string): Promise<void>;
  beginMfaEnrollment?(userId: string, method: "totp" | "passkey"): Promise<unknown>;
  verifyMfaChallenge?(userId: string, challenge: unknown): Promise<boolean>;
}

export class DisabledAuthCapabilityProvider implements AuthCapabilityProvider {
  supports(): boolean {
    return false;
  }
}

export function authCapabilityState(
  capability: AuthCapability,
  provider: AuthCapabilityProvider = new DisabledAuthCapabilityProvider(),
): { status: "available" | "unavailable"; capability: AuthCapability } {
  return { status: provider.supports(capability) ? "available" : "unavailable", capability };
}
