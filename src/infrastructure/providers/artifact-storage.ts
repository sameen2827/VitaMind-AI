import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageObject, StorageProvider } from "@/server/providers";

function safeSegments(key: string) {
  const segments = key.split("/");
  if (
    segments.length === 0 ||
    segments.some(
      (segment) =>
        !segment ||
        segment === "." ||
        segment === ".." ||
        !/^[a-zA-Z0-9._-]+$/.test(segment),
    )
  ) {
    throw new Error("Invalid artifact storage key");
  }
  return segments;
}

function checksum(data: Uint8Array) {
  return createHash("sha256").update(data).digest("hex");
}

export class LocalArtifactStorageProvider implements StorageProvider {
  readonly providerName = "local";

  constructor(
    private readonly root = path.resolve(process.cwd(), "data", "artifacts"),
  ) {}

  private resolveKey(key: string) {
    const candidate = path.resolve(this.root, ...safeSegments(key));
    const relative = path.relative(this.root, candidate);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      throw new Error("Artifact path escapes storage root");
    }
    return candidate;
  }

  async put(key: string, data: Uint8Array, contentType?: string): Promise<StorageObject> {
    const target = this.resolveKey(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data, { flag: "wx" }).catch(async (error: NodeJS.ErrnoException) => {
      if (error.code !== "EEXIST") throw error;
      const existing = await readFile(target);
      if (checksum(existing) !== checksum(data)) {
        throw new Error("Artifact key already contains different content");
      }
    });
    return {
      key,
      contentType,
      size: data.byteLength,
      etag: checksum(data),
    };
  }

  async get(key: string) {
    try {
      return new Uint8Array(await readFile(this.resolveKey(key)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async delete(key: string) {
    await rm(this.resolveKey(key), { force: true });
  }

  async getDownloadReference(key: string) {
    safeSegments(key);
    return `local-artifact://${key}`;
  }
}

export class MemoryArtifactStorageProvider implements StorageProvider {
  readonly providerName = "memory";
  private readonly objects = new Map<string, Uint8Array>();

  async put(key: string, data: Uint8Array, contentType?: string): Promise<StorageObject> {
    safeSegments(key);
    const copy = new Uint8Array(data);
    const existing = this.objects.get(key);
    if (existing && checksum(existing) !== checksum(copy)) {
      throw new Error("Artifact key already contains different content");
    }
    this.objects.set(key, copy);
    return { key, contentType, size: copy.byteLength, etag: checksum(copy) };
  }

  async get(key: string) {
    safeSegments(key);
    const value = this.objects.get(key);
    return value ? new Uint8Array(value) : null;
  }

  async delete(key: string) {
    safeSegments(key);
    this.objects.delete(key);
  }

  async getDownloadReference(key: string) {
    safeSegments(key);
    return `memory-artifact://${key}`;
  }
}

const globalStorage = globalThis as typeof globalThis & {
  __vitaMindArtifactStorage?: LocalArtifactStorageProvider;
};

export const artifactStorage =
  globalStorage.__vitaMindArtifactStorage ?? new LocalArtifactStorageProvider();

if (process.env.NODE_ENV !== "production") {
  globalStorage.__vitaMindArtifactStorage = artifactStorage;
}
