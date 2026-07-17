import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { aiMemoryService } from "@/application/use-cases/ai-memory";
import {
  MemorySettings,
  type MemoryView,
} from "@/components/settings/memory-settings";

export const metadata = { title: "AI Memory Settings" };

export default async function MemorySettingsPage() {
  const session = await auth();
  const result = await safeDbQuery(
    "ai-memories",
    () => aiMemoryService.list(session!.user!.id, { limit: 100 }),
    { items: [], nextCursor: null },
  );
  const memories: MemoryView[] = result.items.map((memory) => ({
    id: memory.id,
    category: memory.category,
    content: memory.content,
    confidence: memory.confidence,
    pinned: memory.pinned,
    updatedAt: memory.updatedAt.toISOString(),
  }));
  return <MemorySettings initialMemories={memories} />;
}
