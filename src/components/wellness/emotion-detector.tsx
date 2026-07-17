"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Loader2, Sparkles, Wind, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { Badge } from "@/components/ui/badge";
import { postJson } from "@/lib/api/fetch-json";
import type { EmotionAnalysis } from "@/lib/wellness/stress-guidelines";
import { EMOTION_CONSENT_VERSION } from "@/lib/safety/consent";

const PROMPTS = [
  "I feel overwhelmed with work and can't switch off",
  "I'm anxious about something coming up tomorrow",
  "I feel tired and unmotivated today",
  "I'm frustrated and tense in my body",
];

export function EmotionDetector() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EmotionAnalysis | null>(null);

  async function analyze(input = text) {
    if (!input.trim() || loading) return;
    setLoading(true);
    setError(null);
    setResult(null);

    const apiResult = await postJson<{ analysis?: EmotionAnalysis }>(
      "/api/v1/ai/emotion",
      { text: input.trim(), consentVersion: EMOTION_CONSENT_VERSION },
    );

    setLoading(false);

    if (!apiResult.ok) {
      setError(apiResult.error);
      return;
    }

    if (apiResult.data.analysis) {
      setResult(apiResult.data.analysis);
    } else {
      setError("No analysis returned. Please try again.");
    }
  }

  return (
    <PageTransition className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Heart className="size-6 text-rose-500" />
          AI Emotion Detection
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Describe how you feel in your own words. VitaMind detects emotional patterns and
          suggests stress-relief steps — educational support only, not a clinical diagnosis.
        </p>
      </div>

      <GlassCard className="p-6" glow>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. I feel stressed and my mind won't stop racing..."
          rows={4}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setText(p);
                analyze(p);
              }}
              className="rounded-full border border-input px-3 py-1 text-xs hover:bg-muted/50"
            >
              {p.slice(0, 40)}…
            </button>
          ))}
        </div>
        <Button className="mt-4" onClick={() => analyze()} disabled={loading || !text.trim()}>
          {loading ? (
            <>
              <Loader2 className="animate-spin" /> Analyzing emotions…
            </>
          ) : (
            <>
              <Sparkles className="size-4" /> Detect emotions & get tips
            </>
          )}
        </Button>
        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      </GlassCard>

      {result && (
        <div className="space-y-4">
          <GlassCard className="p-6" gradient>
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="capitalize">{result.primaryEmotion}</Badge>
              {result.secondaryEmotions.map((e) => (
                <Badge key={e} variant="outline" className="capitalize">
                  {e}
                </Badge>
              ))}
            </div>
            <p className="mt-4 text-sm leading-relaxed">{result.summary}</p>
            <div className="mt-4 flex gap-6 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Stress level</p>
                <p className="text-2xl font-bold text-amber-500">{result.stressLevel}/10</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Energy level</p>
                <p className="text-2xl font-bold text-emerald-500">{result.energyLevel}/10</p>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-6" glow>
            <h3 className="flex items-center gap-2 font-semibold">
              <Wind className="size-5 text-cyan-500" />
              Immediate stress relief
            </h3>
            <ul className="mt-3 space-y-2">
              {result.stressReliefTips.map((tip, i) => (
                <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                  <span className="font-medium text-primary">{i + 1}.</span>
                  {tip}
                </li>
              ))}
            </ul>
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="font-semibold">Longer-term guidelines</h3>
            <ul className="mt-3 space-y-2">
              {result.guidelines.map((g, i) => (
                <li key={i} className="text-sm text-muted-foreground">
                  • {g}
                </li>
              ))}
            </ul>
          </GlassCard>

          <div className="flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <Link href="/wellness/stress-relief">
                Full stress relief guide <ChevronRight className="size-4" />
              </Link>
            </Button>
            <Button asChild>
              <Link href="/planners/exercise?type=BREATHING">Start breathing exercise</Link>
            </Button>
          </div>
        </div>
      )}
    </PageTransition>
  );
}
