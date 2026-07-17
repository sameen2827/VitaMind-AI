"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  HeartPulse,
  Info,
  Leaf,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Siren,
  Stethoscope,
  UserRoundCheck,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { postJson } from "@/lib/api/fetch-json";
import { SYMPTOM_CONSENT_VERSION } from "@/lib/safety/consent";

const STEPS = [
  {
    title: "Describe concern",
    prompt: "What are you experiencing?",
    helper: "Mention the main symptom and where you feel it.",
    placeholder: "Example: I have a mild headache around my forehead...",
  },
  {
    title: "Duration & severity",
    prompt: "How long has this been happening, and how severe is it?",
    helper: "Include a 1–10 severity score and whether it is improving or worsening.",
    placeholder: "Example: It started yesterday, severity 4/10, and is about the same...",
  },
  {
    title: "Relevant details",
    prompt: "Add any other useful context",
    helper: "Mention triggers, related symptoms, sleep, hydration, or anything you tried.",
    placeholder: "Example: I slept poorly, drank little water, and have no fever...",
  },
] as const;

const TEST_PROMPTS = [
  "I have a mild headache around my forehead",
  "My throat feels sore and I have a runny nose",
  "My lower back feels stiff after sitting all day",
] as const;

interface SymptomAnalysis {
  overview: string;
  generalFactors: string[];
  selfCare: string[];
  seekCare: string[];
  urgentSigns: string[];
}

const GUIDANCE_STYLES = {
  neutral: {
    card: "border-blue-500/20 bg-blue-500/5",
    icon: "bg-blue-500/15 text-blue-500",
    dot: "bg-blue-500",
  },
  positive: {
    card: "border-emerald-500/20 bg-emerald-500/5",
    icon: "bg-emerald-500/15 text-emerald-500",
    dot: "bg-emerald-500",
  },
  caution: {
    card: "border-amber-500/20 bg-amber-500/5",
    icon: "bg-amber-500/15 text-amber-500",
    dot: "bg-amber-500",
  },
  urgent: {
    card: "border-rose-500/20 bg-rose-500/5",
    icon: "bg-rose-500/15 text-rose-500",
    dot: "bg-rose-500",
  },
} as const;

function GuidanceSection({
  title,
  description,
  items,
  icon: Icon,
  tone,
}: {
  title: string;
  description: string;
  items: string[];
  icon: LucideIcon;
  tone: keyof typeof GUIDANCE_STYLES;
}) {
  if (items.length === 0) return null;
  const style = GUIDANCE_STYLES[tone];

  return (
    <section className={`rounded-2xl border p-4 sm:p-5 ${style.card}`}>
      <div className="flex items-start gap-3">
        <div className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${style.icon}`}>
          <Icon className="size-4.5" />
        </div>
        <div className="min-w-0">
          <h4 className="font-semibold">{title}</h4>
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <ul className="mt-4 space-y-2.5">
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="flex items-start gap-2.5 text-sm leading-6 text-muted-foreground">
            <span className={`mt-2.5 size-1.5 shrink-0 rounded-full ${style.dot}`} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SymptomChecker() {
  const [step, setStep] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<SymptomAnalysis | null>(null);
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
        analysis?: SymptomAnalysis;
      }>("/api/v1/ai/symptom", {
        step: step + 1,
        userInput: input.trim(),
        consentVersion: SYMPTOM_CONSENT_VERSION,
        ...(sessionId ? { sessionId } : {}),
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
        setAnalysis(data.analysis ?? null);
        setResult(
          data.content?.trim() ||
            "Unable to generate educational information. Please try again.",
        );
      }
    } finally {
      setLoading(false);
    }
  }

  function restart() {
    setStep(0);
    setSessionId(null);
    setInput("");
    setResult(null);
    setAnalysis(null);
    setStepNote(null);
    setEmergency(false);
    setError(null);
  }

  if (!accepted) {
    return (
      <PageTransition className="mx-auto flex min-h-full w-full max-w-xl items-center py-4">
        <GlassCard className="w-full p-5 sm:p-8" gradient glow>
          <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-primary/15">
            <ShieldCheck className="size-6 text-primary" />
          </div>
          <h2 className="text-xl font-bold sm:text-2xl">Educational Symptom Checker</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            This tool provides general educational information only. It does NOT
            diagnose conditions or replace professional medical advice.
          </p>
          <div className="mt-5 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs leading-relaxed text-muted-foreground">
            For severe symptoms, chest pain, trouble breathing, fainting, sudden
            weakness, or a medical emergency, contact local emergency services now.
          </div>
          <Button className="mt-6 w-full" onClick={() => setAccepted(true)}>
            I understand — continue
          </Button>
        </GlassCard>
      </PageTransition>
    );
  }

  return (
    <PageTransition className="mx-auto w-full max-w-3xl space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
            <Stethoscope className="size-5 text-primary sm:size-6" />
            Symptom Checker
          </h2>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            A guided educational check — not a diagnosis
          </p>
        </div>
        <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary">
          <ShieldCheck className="size-3.5" />
          Private wellness guidance
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {STEPS.map((item, i) => {
          const complete = i < step;
          const active = i === step;
          return (
            <div
              key={item.title}
              className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-center text-[10px] font-medium transition-colors sm:px-3 sm:text-xs ${
                active
                  ? "bg-primary text-primary-foreground"
                  : complete
                    ? "bg-primary/15 text-primary"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {complete ? (
                <CheckCircle2 className="size-3.5 shrink-0" />
              ) : (
                <span className="shrink-0">{i + 1}.</span>
              )}
              <span className="truncate sm:whitespace-normal">{item.title}</span>
            </div>
          );
        })}
      </div>

      {emergency && (
        <GlassCard className="border-destructive/50 bg-destructive/10 p-4 sm:p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
            <div>
              <h3 className="font-semibold text-destructive">Urgent guidance</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-destructive">
                {result}
              </p>
            </div>
          </div>
          <Button className="mt-4 w-full sm:w-auto" variant="outline" onClick={restart}>
            <RotateCcw className="size-4" /> Start a new check
          </Button>
        </GlassCard>
      )}

      {!result && !emergency && (
        <GlassCard className="p-4 sm:p-6" glow>
          <div className="mb-4">
            <p className="font-semibold">{STEPS[step].prompt}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {STEPS[step].helper}
            </p>
          </div>
          {stepNote && step > 0 && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-primary/10 bg-primary/5 p-3 text-xs leading-relaxed text-muted-foreground sm:p-4 sm:text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" />
              <p>{stepNote}</p>
            </div>
          )}
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={STEPS[step].placeholder}
            className="min-h-28 resize-y text-base sm:min-h-32 sm:text-sm"
            rows={4}
          />

          {step === 0 && (
            <div className="mt-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Try a safe example:
              </p>
              <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
                {TEST_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setInput(prompt)}
                    className="shrink-0 rounded-full border border-input px-3 py-1.5 text-xs transition-colors hover:border-primary/30 hover:bg-muted/50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {error}
            </div>
          )}
          <Button
            className="mt-4 w-full sm:w-auto"
            onClick={handleSubmit}
            disabled={loading || !input.trim()}
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" /> Analyzing (10–20s)...
              </>
            ) : (
              <>
                {step === 2 ? "Get educational guidance" : "Continue"}
                <ChevronRight className="size-4" />
              </>
            )}
          </Button>
        </GlassCard>
      )}

      {result && !emergency && (
        <div className="space-y-4">
          <GlassCard className="relative overflow-hidden p-5 sm:p-7" gradient glow>
            <div className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full bg-primary/10 blur-3xl" />
            <div className="relative flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                <HeartPulse className="size-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  Educational summary
                </p>
                <h3 className="mt-1 text-lg font-semibold">Your wellness guidance</h3>
              </div>
            </div>
            <p className="relative mt-5 text-sm leading-7 text-muted-foreground sm:text-[15px]">
              {analysis?.overview ?? result}
            </p>
          </GlassCard>

          {analysis && (
            <div className="grid gap-4 lg:grid-cols-2">
              <GuidanceSection
                title="Possible general factors"
                description="Common possibilities—not a diagnosis"
                items={analysis.generalFactors}
                icon={Info}
                tone="neutral"
              />
              <GuidanceSection
                title="Safe self-care"
                description="Practical steps you can try now"
                items={analysis.selfCare}
                icon={Leaf}
                tone="positive"
              />
              <GuidanceSection
                title="When to contact a doctor"
                description="Arrange professional medical advice if these apply"
                items={analysis.seekCare}
                icon={UserRoundCheck}
                tone="caution"
              />
              <GuidanceSection
                title="Urgent warning signs"
                description="Seek urgent or emergency care if these occur"
                items={analysis.urgentSigns}
                icon={Siren}
                tone="urgent"
              />
            </div>
          )}

          {!analysis && (
            <GlassCard className="p-4 sm:p-6">
              <p className="whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">
                {result}
              </p>
            </GlassCard>
          )}

          <div className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-card/40 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Educational information only. A qualified healthcare provider can assess
                symptoms and provide medical advice.
              </p>
            </div>
            <Button className="shrink-0" variant="outline" onClick={restart}>
              <RotateCcw className="size-4" /> New check
            </Button>
          </div>
        </div>
      )}
    </PageTransition>
  );
}
