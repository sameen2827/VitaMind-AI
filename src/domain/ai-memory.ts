export const AI_MEMORY_CATEGORIES = [
  "GOAL",
  "PREFERENCE",
  "HABIT",
  "TREND",
  "WELLNESS_PREFERENCE",
] as const;

export type AiMemoryCategory = (typeof AI_MEMORY_CATEGORIES)[number];
export type AiMemorySourceType =
  | "USER_STATEMENT"
  | "USER_CORRECTION"
  | "CONVERSATION_SUMMARY"
  | "PROFILE"
  | "TRACKER"
  | "SYSTEM";

export type MemoryRecord = {
  id: string;
  userId: string;
  category: AiMemoryCategory;
  key: string;
  content: string;
  normalizedContent: string;
  confidence: number;
  pinned: boolean;
  expiresAt: Date | null;
  deletedAt: Date | null;
  updatedAt: Date;
  sourceType?: AiMemorySourceType;
};

export type ExtractedMemory = Pick<
  MemoryRecord,
  "category" | "key" | "content" | "normalizedContent" | "confidence"
>;

const DIAGNOSTIC_TERMS =
  /\b(diagnos(?:is|ed)|disorder|disease|syndrome|prescription|medication dosage)\b/i;

export function normalizeMemoryContent(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

export function shouldSummarizeConversation(
  totalMessages: number,
  summarizedMessages: number,
  threshold = 12,
) {
  return totalMessages - summarizedMessages >= threshold;
}

export function summarizeMessages(
  messages: Array<{ role: string; content: string }>,
  maxCharacters = 1_500,
) {
  return messages
    .map((message) => `${message.role === "user" ? "User" : "Coach"}: ${message.content}`)
    .join("\n")
    .slice(0, maxCharacters);
}

export function extractWellnessMemories(text: string): ExtractedMemory[] {
  const clean = text.trim().replace(/\s+/g, " ");
  if (!clean || DIAGNOSTIC_TERMS.test(clean)) return [];

  const rules: Array<{
    category: AiMemoryCategory;
    key: string;
    confidence: number;
    pattern: RegExp;
  }> = [
    {
      category: "GOAL",
      key: "wellness-goal",
      confidence: 0.9,
      pattern: /\b(?:my goal is|i want to|i(?:'m| am) trying to)\s+(.+)/i,
    },
    {
      category: "PREFERENCE",
      key: "general-preference",
      confidence: 0.85,
      pattern: /\b(?:i prefer|i like|i dislike|i avoid)\s+(.+)/i,
    },
    {
      category: "HABIT",
      key: "wellness-habit",
      confidence: 0.8,
      pattern: /\b(?:i usually|i typically|every day i|each week i)\s+(.+)/i,
    },
    {
      category: "TREND",
      key: "self-reported-trend",
      confidence: 0.7,
      pattern: /\b(?:lately|recently|over the past \w+)\s+(.+)/i,
    },
    {
      category: "WELLNESS_PREFERENCE",
      key: "coaching-preference",
      confidence: 0.9,
      pattern: /\b(?:when coaching me|for wellness advice|for my routine)\s+(.+)/i,
    },
  ];

  return rules.flatMap((rule) => {
    const match = clean.match(rule.pattern);
    if (!match?.[1]) return [];
    const content = match[1].replace(/[.!?]+$/, "").slice(0, 500);
    return [{
      category: rule.category,
      key: rule.key,
      content,
      normalizedContent: normalizeMemoryContent(content),
      confidence: rule.confidence,
    }];
  });
}

function sourcePriority(source?: AiMemorySourceType) {
  if (source === "USER_CORRECTION") return 3;
  if (source === "USER_STATEMENT") return 2;
  return 1;
}

export function chooseConflictWinner(memories: MemoryRecord[]) {
  return [...memories].sort((left, right) => {
    if (left.pinned !== right.pinned) return left.pinned ? -1 : 1;
    const sourceDifference = sourcePriority(right.sourceType) - sourcePriority(left.sourceType);
    if (sourceDifference) return sourceDifference;
    if (left.confidence !== right.confidence) return right.confidence - left.confidence;
    return right.updatedAt.getTime() - left.updatedAt.getTime();
  })[0];
}

export function rankMemories(
  memories: MemoryRecord[],
  query: string,
  now = new Date(),
  limit = 8,
) {
  const terms = new Set(normalizeMemoryContent(query).split(/\W+/).filter((term) => term.length > 2));
  return memories
    .filter(
      (memory) =>
        !memory.deletedAt &&
        (memory.pinned || !memory.expiresAt || memory.expiresAt.getTime() > now.getTime()),
    )
    .map((memory) => {
      const words = normalizeMemoryContent(`${memory.key} ${memory.content}`).split(/\W+/);
      const lexical = words.filter((word) => terms.has(word)).length;
      const ageDays = Math.max(0, (now.getTime() - memory.updatedAt.getTime()) / 86_400_000);
      const recency = Math.max(0, 1 - ageDays / 180);
      return {
        memory,
        lexical,
        score: lexical * 3 + memory.confidence * 2 + recency + (memory.pinned ? 5 : 0),
      };
    })
    .filter(({ memory, lexical }) => memory.pinned || lexical > 0)
    .sort((left, right) => right.score - left.score || left.memory.id.localeCompare(right.memory.id))
    .slice(0, limit)
    .map(({ memory }) => memory);
}

export function paginateMemories(
  memories: MemoryRecord[],
  input: { limit: number; afterId?: string },
) {
  const sorted = [...memories].sort((left, right) => {
    if (left.pinned !== right.pinned) return left.pinned ? -1 : 1;
    const updatedDifference = right.updatedAt.getTime() - left.updatedAt.getTime();
    return updatedDifference || left.id.localeCompare(right.id);
  });
  const start = input.afterId
    ? Math.max(0, sorted.findIndex((memory) => memory.id === input.afterId) + 1)
    : 0;
  const items = sorted.slice(start, start + input.limit);
  return {
    items,
    nextCursor: start + input.limit < sorted.length ? items.at(-1)?.id ?? null : null,
  };
}

export function selectPrunableMemoryIds(
  memories: MemoryRecord[],
  now = new Date(),
  maxUnpinned = 100,
) {
  const expired = memories.filter(
    (memory) => !memory.pinned && memory.expiresAt && memory.expiresAt <= now,
  );
  const activeUnpinned = memories
    .filter((memory) => !memory.pinned && !memory.deletedAt && !expired.includes(memory))
    .sort((left, right) => right.updatedAt.getTime() - left.updatedAt.getTime());
  return [...expired, ...activeUnpinned.slice(maxUnpinned)].map((memory) => memory.id);
}
