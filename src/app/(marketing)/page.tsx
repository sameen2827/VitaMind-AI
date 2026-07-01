import Link from "next/link";
import { ArrowRight, Sparkles, Shield, Activity, Brain, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/shared/glass-card";
import { FadeIn, StaggerChildren, StaggerItem, ScaleOnHover } from "@/components/shared/motion";
import { FEATURES } from "@/lib/constants";

const icons = [Brain, Activity, Shield, Sparkles];

const TRUST_ITEMS = [
  "Educational wellness only — never diagnoses",
  "AI-powered meal & exercise plans",
  "Track sleep, mood, weight & hydration",
  "Weekly progress reports with PDF export",
];

export default function HomePage() {
  return (
    <div className="overflow-hidden">
      <section className="relative px-4 py-28 sm:px-6 sm:py-36">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-1/4 top-0 size-[600px] rounded-full bg-emerald-500/15 blur-[120px]" />
          <div className="absolute -right-1/4 top-1/4 size-[500px] rounded-full bg-violet-500/10 blur-[100px]" />
        </div>

        <FadeIn className="relative mx-auto max-w-4xl text-center">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-5 py-2 text-sm font-medium text-primary backdrop-blur-sm">
            <Sparkles className="size-4" />
            Professional AI Wellness Platform
          </div>
          <h1 className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl lg:text-7xl">
            Wellness intelligence{" "}
            <span className="gradient-text">built for you</span>
          </h1>
          <p className="mx-auto mt-8 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
            VitaMind AI combines habit tracking, personalized coaching, and
            educational health guidance — in one beautiful, private dashboard.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button size="lg" className="h-12 rounded-xl px-8 text-base shadow-lg shadow-primary/25" asChild>
              <Link href="/register">
                Start free trial <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="h-12 rounded-xl px-8 backdrop-blur-sm" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
          </div>

          <ul className="mx-auto mt-12 grid max-w-lg gap-3 text-left sm:grid-cols-2">
            {TRUST_ITEMS.map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                {item}
              </li>
            ))}
          </ul>
        </FadeIn>
      </section>

      <section className="border-y border-border/40 bg-muted/20 px-4 py-24 sm:px-6">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight">Everything you need</h2>
          <p className="mt-3 text-muted-foreground">
            A complete wellness toolkit designed with clinical-grade disclaimers and consumer-grade UX.
          </p>
        </div>
        <StaggerChildren className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature, i) => {
            const Icon = icons[i] ?? Brain;
            return (
              <StaggerItem key={feature.title}>
                <ScaleOnHover>
                  <GlassCard className="h-full p-6" glow>
                    <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary/10">
                      <Icon className="size-6 text-primary" />
                    </div>
                    <h3 className="font-semibold">{feature.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </GlassCard>
                </ScaleOnHover>
              </StaggerItem>
            );
          })}
        </StaggerChildren>
      </section>

      <section className="px-4 py-24 sm:px-6">
        <GlassCard className="mx-auto max-w-3xl p-12 text-center" gradient glow>
          <h2 className="text-3xl font-bold tracking-tight">Start your wellness journey</h2>
          <p className="mx-auto mt-4 max-w-md text-muted-foreground">
            Free to start. No credit card required. Your data stays private.
          </p>
          <Button size="lg" className="mt-8 rounded-xl shadow-lg shadow-primary/25" asChild>
            <Link href="/register">Create free account</Link>
          </Button>
        </GlassCard>
      </section>
    </div>
  );
}
