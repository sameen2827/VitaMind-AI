import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const CONNECTOR_PROVIDERS = [
  "apple-health",
  "health-connect",
  "google-fit",
  "fitbit",
  "garmin",
  "calendar",
] as const;

export type ConnectorProvider = (typeof CONNECTOR_PROVIDERS)[number];
export type ConnectorCapability = "activity" | "sleep" | "body" | "nutrition" | "calendar";

export type ConnectorProvenance = {
  provider: ConnectorProvider;
  providerRecordId: string;
  observedAt: string;
  importedAt: string;
  sourceDevice?: string;
};

export type ConnectorRecord = {
  kind: string;
  occurredAt: string;
  value: unknown;
  provenance: ConnectorProvenance;
};

export type OAuthCredentialEnvelope = {
  algorithm: "A256GCM";
  keyId: string;
  iv: string;
  tag: string;
  ciphertext: string;
  version: 1;
};

export interface CredentialCipher {
  encrypt(value: unknown): OAuthCredentialEnvelope;
  decrypt<T>(envelope: OAuthCredentialEnvelope): T;
}

export class LocalAesGcmCredentialCipher implements CredentialCipher {
  private readonly key: Buffer;

  constructor(
    encodedKey = process.env.CONNECTOR_ENCRYPTION_KEY,
    private readonly keyId = process.env.CONNECTOR_ENCRYPTION_KEY_ID ?? "local-v1",
  ) {
    if (!encodedKey) {
      throw new Error("CONNECTOR_ENCRYPTION_KEY is required when health connectors are enabled.");
    }
    this.key = Buffer.from(encodedKey, "base64");
    if (this.key.byteLength !== 32) {
      throw new Error("CONNECTOR_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
    }
  }

  encrypt(value: unknown): OAuthCredentialEnvelope {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(JSON.stringify(value), "utf8"),
      cipher.final(),
    ]);
    return {
      algorithm: "A256GCM",
      keyId: this.keyId,
      iv: iv.toString("base64"),
      tag: cipher.getAuthTag().toString("base64"),
      ciphertext: ciphertext.toString("base64"),
      version: 1,
    };
  }

  decrypt<T>(envelope: OAuthCredentialEnvelope): T {
    if (envelope.algorithm !== "A256GCM" || envelope.version !== 1) {
      throw new Error("Unsupported credential envelope.");
    }
    const decipher = createDecipheriv(
      "aes-256-gcm",
      this.key,
      Buffer.from(envelope.iv, "base64"),
    );
    decipher.setAuthTag(Buffer.from(envelope.tag, "base64"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(envelope.ciphertext, "base64")),
      decipher.final(),
    ]);
    return JSON.parse(plaintext.toString("utf8")) as T;
  }
}

export interface HealthConnectorAdapter {
  readonly provider: ConnectorProvider;
  readonly capabilities: readonly ConnectorCapability[];
  readonly enabled: boolean;
  getAuthorizationUrl(state: string): Promise<string>;
  exchangeAuthorizationCode(code: string): Promise<unknown>;
  sync(input: { credential: unknown; cursor?: string | null }): Promise<{
    records: ConnectorRecord[];
    nextCursor?: string;
  }>;
  revoke(credential: unknown): Promise<void>;
}

export type ConnectorState =
  | { status: "disabled"; provider: ConnectorProvider; reason: string }
  | { status: "available"; adapter: HealthConnectorAdapter }
  | { status: "revoked"; provider: ConnectorProvider; revokedAt: string };

export function connectorEnabled(
  provider: ConnectorProvider,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env[`CONNECTOR_${provider.replaceAll("-", "_").toUpperCase()}_ENABLED`] === "true";
}

export class DisabledConnectorAdapter implements HealthConnectorAdapter {
  readonly enabled = false;
  readonly capabilities: readonly ConnectorCapability[] = [];

  constructor(readonly provider: ConnectorProvider, readonly reason = "Provider setup is incomplete.") {}

  private unavailable(): never {
    throw new Error(`${this.provider} connector is disabled: ${this.reason}`);
  }

  async getAuthorizationUrl(): Promise<string> { return this.unavailable(); }
  async exchangeAuthorizationCode(): Promise<unknown> { return this.unavailable(); }
  async sync(): Promise<{ records: ConnectorRecord[] }> { return this.unavailable(); }
  async revoke(): Promise<void> { return this.unavailable(); }
}

export function defaultConnectorRegistry(): ReadonlyMap<ConnectorProvider, HealthConnectorAdapter> {
  return new Map(
    CONNECTOR_PROVIDERS.map((provider) => [
      provider,
      new DisabledConnectorAdapter(
        provider,
        provider === "apple-health"
          ? "Apple Health requires a native/provider app and explicit Apple entitlement setup; browsers cannot connect directly."
          : "OAuth credentials and provider application setup are required.",
      ),
    ]),
  );
}

export function webhookDedupeKey(provider: ConnectorProvider, providerEventId: string): string {
  return createHash("sha256").update(`${provider}\0${providerEventId}`).digest("hex");
}

export async function revokeConnection(
  adapter: HealthConnectorAdapter,
  credential: unknown,
  markRevoked: (revokedAt: Date) => Promise<void>,
): Promise<void> {
  await adapter.revoke(credential);
  await markRevoked(new Date());
}
