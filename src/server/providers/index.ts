export type ProviderMetadata = Record<string, string | number | boolean>;

export interface AiMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
}

export interface AiCompletionRequest {
  messages: AiMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  metadata?: ProviderMetadata;
}

export interface AiCompletion {
  content: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  finishReason?: string;
}

export interface AiProvider {
  complete(request: AiCompletionRequest): Promise<AiCompletion>;
}

export interface EmbeddingProvider {
  embed(input: string | string[]): Promise<number[][]>;
}

export interface QueueMessage<T> {
  id: string;
  payload: T;
  attempts: number;
}

export interface QueueOptions {
  delayMs?: number;
  idempotencyKey?: string;
  maxAttempts?: number;
}

export interface QueueProvider {
  enqueue<T>(queue: string, payload: T, options?: QueueOptions): Promise<string>;
  receive<T>(queue: string, limit?: number): Promise<Array<QueueMessage<T>>>;
  acknowledge(queue: string, messageId: string): Promise<void>;
  retry?(
    queue: string,
    messageId: string,
    error: unknown,
    options?: { delayMs?: number },
  ): Promise<void>;
}

export interface StorageObject {
  key: string;
  contentType?: string;
  size?: number;
  etag?: string;
}

export interface StorageProvider {
  put(key: string, data: Uint8Array, contentType?: string): Promise<StorageObject>;
  get(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<void>;
  getPublicUrl?(key: string): string;
  getDownloadReference?(key: string, expiresInSeconds?: number): Promise<string>;
}

export interface EmailMessage {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
  replyTo?: string;
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<{ messageId: string }>;
}

export interface PushMessage {
  recipientId: string;
  title: string;
  body: string;
  data?: ProviderMetadata;
}

export interface PushProvider {
  send(message: PushMessage): Promise<{ messageId: string }>;
}

export interface BillingCheckoutRequest {
  customerId?: string;
  priceId: string;
  successUrl: string;
  cancelUrl: string;
  metadata?: ProviderMetadata;
}

export interface BillingProvider {
  createCheckout(request: BillingCheckoutRequest): Promise<{ id: string; url: string }>;
  cancelSubscription(subscriptionId: string): Promise<void>;
  getSubscription(subscriptionId: string): Promise<{
    id: string;
    status: string;
    currentPeriodEnd?: Date;
  }>;
}

export interface VisionProvider {
  analyze(input: Uint8Array, options?: { prompt?: string; contentType?: string }): Promise<{
    description: string;
    labels: string[];
  }>;
}

export interface SpeechProvider {
  transcribe(audio: Uint8Array, options?: { language?: string; contentType?: string }): Promise<{
    text: string;
    language?: string;
  }>;
  synthesize(text: string, options?: { voice?: string; format?: string }): Promise<Uint8Array>;
}

export interface HealthRecord {
  externalId: string;
  type: string;
  recordedAt: Date;
  value: number | string | boolean;
  unit?: string;
  metadata?: ProviderMetadata;
}

export interface HealthConnector {
  connect(userId: string, authorizationCode: string): Promise<void>;
  disconnect(userId: string): Promise<void>;
  listRecords(userId: string, since?: Date): Promise<HealthRecord[]>;
}
