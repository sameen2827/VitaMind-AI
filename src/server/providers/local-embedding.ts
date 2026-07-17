import type { EmbeddingProvider } from "./index";

export type EmbeddingMetadata = {
  provider: string;
  model: string;
  dimensions: number;
  reference: string;
};

export class LocalDeterministicEmbeddingProvider implements EmbeddingProvider {
  readonly provider = "local";
  readonly model = "deterministic-hash-v1";

  constructor(readonly dimensions = 16) {}

  async embed(input: string | string[]) {
    const values = Array.isArray(input) ? input : [input];
    return values.map((value) => {
      const vector = Array.from({ length: this.dimensions }, () => 0);
      for (const [index, character] of Array.from(value.normalize("NFKC")).entries()) {
        vector[index % this.dimensions] += character.codePointAt(0) ?? 0;
      }
      const magnitude = Math.sqrt(vector.reduce((sum, item) => sum + item * item, 0)) || 1;
      return vector.map((item) => Number((item / magnitude).toFixed(8)));
    });
  }

  metadata(reference: string): EmbeddingMetadata {
    return {
      provider: this.provider,
      model: this.model,
      dimensions: this.dimensions,
      reference,
    };
  }
}

export const localEmbeddingProvider = new LocalDeterministicEmbeddingProvider();
