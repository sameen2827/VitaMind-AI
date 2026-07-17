export interface RetentionAsset {
  id: string;
  storageKey: string;
  retainUntil: Date;
  deletedAt: Date | null;
}

export interface RetentionRepository {
  expired(now: Date, limit: number): Promise<RetentionAsset[]>;
  markDeleted(id: string, deletedAt: Date): Promise<void>;
}

export interface PrivateObjectDeletion {
  delete(key: string): Promise<void>;
}

export async function runMediaRetentionJob(
  repository: RetentionRepository,
  storage: PrivateObjectDeletion,
  options: { now?: Date; limit?: number } = {},
) {
  const now = options.now ?? new Date();
  const assets = await repository.expired(now, options.limit ?? 100);
  let deleted = 0;
  for (const asset of assets) {
    if (asset.deletedAt || asset.retainUntil > now) continue;
    await storage.delete(asset.storageKey);
    await repository.markDeleted(asset.id, now);
    deleted += 1;
  }
  return { scanned: assets.length, deleted };
}
