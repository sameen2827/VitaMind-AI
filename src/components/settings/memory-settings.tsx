"use client";

import { useState } from "react";
import { Brain, Download, Loader2, Pencil, Pin, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { postJson } from "@/lib/api/fetch-json";

export type MemoryView = {
  id: string;
  category: string;
  content: string;
  confidence: number;
  pinned: boolean;
  updatedAt: string;
};

export function MemorySettings({ initialMemories }: { initialMemories: MemoryView[] }) {
  const [memories, setMemories] = useState(initialMemories);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function mutate(
    memoryId: string,
    body:
      | { action: "correct"; id: string; content: string }
      | { action: "pin"; id: string; pinned: boolean }
      | { action: "delete"; id: string },
  ) {
    setPendingId(memoryId);
    setError("");
    const result = await postJson<{ success: boolean }>("/api/v1/memories", body);
    setPendingId(null);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    return true;
  }

  return (
    <PageTransition className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <Brain className="size-6 text-primary" />
            AI Memory
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review the wellness details your coach may use. You can correct, pin, or delete any item.
          </p>
        </div>
        <Button variant="outline" asChild>
          <a href="/api/v1/memories/export">
            <Download className="size-4" />
            Export
          </a>
        </Button>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {memories.length === 0 ? (
        <GlassCard className="p-8 text-center text-sm text-muted-foreground">
          No saved coach memories yet.
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {memories.map((memory) => (
            <GlassCard key={memory.id} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                    {memory.category.toLocaleLowerCase().replaceAll("_", " ")}
                  </p>
                  {editingId === memory.id ? (
                    <div className="mt-2 flex gap-2">
                      <Input
                        value={draft}
                        maxLength={500}
                        onChange={(event) => setDraft(event.target.value)}
                        aria-label="Correct memory"
                      />
                      <Button
                        disabled={!draft.trim() || pendingId === memory.id}
                        onClick={async () => {
                          if (
                            await mutate(memory.id, {
                              action: "correct",
                              id: memory.id,
                              content: draft.trim(),
                            })
                          ) {
                            setMemories((items) =>
                              items.map((item) =>
                                item.id === memory.id
                                  ? { ...item, content: draft.trim(), confidence: 1 }
                                  : item,
                              ),
                            );
                            setEditingId(null);
                          }
                        }}
                      >
                        Save
                      </Button>
                    </div>
                  ) : (
                    <p className="mt-1 break-words text-sm">{memory.content}</p>
                  )}
                </div>
                {memory.pinned && <Pin className="size-4 shrink-0 fill-primary text-primary" />}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditingId(memory.id);
                    setDraft(memory.content);
                  }}
                >
                  <Pencil className="size-3.5" />
                  Correct
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pendingId === memory.id}
                  onClick={async () => {
                    if (
                      await mutate(memory.id, {
                        action: "pin",
                        id: memory.id,
                        pinned: !memory.pinned,
                      })
                    ) {
                      setMemories((items) =>
                        items.map((item) =>
                          item.id === memory.id ? { ...item, pinned: !item.pinned } : item,
                        ),
                      );
                    }
                  }}
                >
                  {pendingId === memory.id ? <Loader2 className="size-3.5 animate-spin" /> : <Pin className="size-3.5" />}
                  {memory.pinned ? "Unpin" : "Pin"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  disabled={pendingId === memory.id}
                  onClick={async () => {
                    if (
                      window.confirm("Delete this memory?") &&
                      (await mutate(memory.id, { action: "delete", id: memory.id }))
                    ) {
                      setMemories((items) => items.filter((item) => item.id !== memory.id));
                    }
                  }}
                >
                  <Trash2 className="size-3.5" />
                  Delete
                </Button>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </PageTransition>
  );
}
