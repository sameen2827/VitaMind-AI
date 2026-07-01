"use client";

import { useState } from "react";
import { AlertTriangle, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { postJson } from "@/lib/api/fetch-json";

const STEPS = ["Describe your concern", "Duration & severity", "Review educational info"];

export function SymptomChecker() {
  const [step, setStep] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [stepNote, setStepNote] = useState<string | null>(null);
  const [emergency, setEmergency] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);

  async function handleSubmit() {
    if (!input.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const apiResult = await postJson<{
        sessionId?: string;
        content?: string;
        emergency?: boolean;
      }>("/api/v1/ai/symptom", {
        step: step + 1,
        userInput: input,
        sessionId,
      });

      if (!apiResult.ok) {
        setError(apiResult.error);
        return;
      }

      const data = apiResult.data;
      if (data.sessionId) setSessionId(data.sessionId);

      if (data.emergency) {
        setEmergency(true);
        setResult(data.content ?? "Please seek urgent medical care.");
        return;
      }

      if (step < 2) {
        setStepNote(
          data.content?.trim() ||
            "Thanks — a few more details will help provide better educational information.",
        );
        setStep(step + 1);
        setInput("");
      } else {
        setResult(
          data.content?.trim() ||
            "Unable to generate educational information. Please try again.",
        );
      }
    } finally {
      setLoading(false);
    }
  }

  if (!accepted) {
    return (
      <PageTransition>
        <GlassCard className="max-w-xl p-8" gradient glow>
          <h2 className="text-2xl font-bold">Educational Symptom Checker</h2>
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
            This tool provides general educational information only. It does NOT
            diagnose conditions or replace professional medical advice.
          </p>
          <Button className="mt-6 w-full" onClick={() => setAccepted(true)}>
            I understand — continue
          </Button>
        </GlassCard>
      </PageTransition>
    );
  }

  return (
    <PageTransition className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Symptom Checker</h2>
        <p className="text-sm text-muted-foreground">Educational guidance only</p>
      </div>

      <div className="flex gap-2">
        {STEPS.map((s, i) => (
          <div
            key={s}
            className={`flex-1 rounded-lg px-3 py-2 text-center text-xs font-medium ${
              i <= step ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
            }`}
          >
            {i + 1}. {s}
          </div>
        ))}
      </div>

      {emergency && (
        <GlassCard className="border-destructive/50 bg-destructive/10 p-4">
          <div className="flex gap-3">
            <AlertTriangle className="size-5 text-destructive" />
            <p className="text-sm font-medium text-destructive">{result}</p>
          </div>
        </GlassCard>
      )}

      {!result && !emergency && (
        <GlassCard className="p-6" glow>
          <p className="mb-4 text-sm font-medium">{STEPS[step]}</p>
          {stepNote && step > 0 && (
            <div className="mb-4 rounded-xl bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground">
              {stepNote}
            </div>
          )}
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              step === 0
                ? "What wellness concern would you like to learn about?"
                : step === 1
                  ? "How long have you noticed this? How severe (1-10)?"
                  : "Any other factors you'd like to mention?"
            }
            rows={4}
          />
          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
          <Button
            className="mt-4"
            onClick={handleSubmit}
            disabled={loading || !input.trim()}
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" /> Analyzing (10–20s)...
              </>
            ) : (
              <>
                Continue <ChevronRight className="size-4" />
              </>
            )}
          </Button>
        </GlassCard>
      )}

      {result && !emergency && (
        <GlassCard className="p-6" gradient>
          <h3 className="font-semibold">Educational Information</h3>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {result}
          </p>
          <p className="mt-4 text-xs text-muted-foreground">
            Always consult a healthcare provider for medical concerns.
          </p>
        </GlassCard>
      )}
    </PageTransition>
  );
}
