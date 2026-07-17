"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { postJson } from "@/lib/api/fetch-json";
import { cn } from "@/lib/utils";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "How can I improve my sleep routine?",
  "Tips for staying hydrated throughout the day",
  "Simple exercises for beginners",
  "Healthy snack ideas for energy",
];

export function CoachChat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm your VitaMind AI wellness coach. I can help with lifestyle habits, nutrition tips, and general wellness — but I cannot diagnose or prescribe. How can I help you today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text: string) {
    if (!text.trim() || loading) return;

    const userMsg: Message = { role: "user", content: text.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const result = await postJson<{ content?: string; conversationId?: string }>(
        "/api/v1/ai/chat",
        {
          message: text.trim(),
          ...(conversationId ? { conversationId } : {}),
        },
      );

      if (!result.ok) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: result.error },
        ]);
        return;
      }

      const data = result.data;
      if (data.conversationId) setConversationId(data.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            data.content?.trim() ||
            "I couldn't generate a response. Please try again.",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Something went wrong. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageTransition className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col">
      <div className="mb-3 shrink-0 sm:mb-4">
        <h2 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
          <Sparkles className="size-5 shrink-0 text-primary sm:size-6" />
          AI Health Coach
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
          Educational wellness guidance — not medical advice
        </p>
      </div>

      <GlassCard className="flex min-h-0 flex-1 flex-col overflow-hidden p-0" glow>
        <div
          className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:space-y-4 sm:p-5 lg:p-6"
          aria-live="polite"
        >
          {messages.map((msg, i) => (
            <div
              key={i}
              className={cn(
                "flex",
                msg.role === "user" ? "justify-end" : "justify-start",
              )}
            >
              <div
                className={cn(
                  "max-w-[92%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed sm:max-w-[78%] sm:px-4 sm:py-3",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "glass text-foreground",
                )}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Generating response — this may take 10–20 seconds...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {messages.length <= 1 && (
          <div className="flex shrink-0 gap-2 overflow-x-auto border-t px-3 py-2.5 sm:flex-wrap sm:px-4 sm:py-3">
            {SUGGESTIONS.map((s) => (
              <button
                type="button"
                key={s}
                onClick={() => sendMessage(s)}
                className="shrink-0 rounded-full border border-input px-3 py-1.5 text-xs hover:bg-muted/50"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex shrink-0 items-end gap-2 border-t p-2.5 sm:p-4"
        >
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about wellness, habits, nutrition..."
            className="max-h-32 min-h-11 resize-none text-base sm:text-sm"
            rows={1}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage(input);
              }
            }}
          />
          <Button
            type="submit"
            size="icon"
            className="size-11 shrink-0 rounded-xl"
            disabled={loading || !input.trim()}
            aria-label="Send message"
          >
            <Send className="size-4" />
          </Button>
        </form>
      </GlassCard>
    </PageTransition>
  );
}
