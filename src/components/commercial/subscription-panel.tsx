"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { z } from "zod";
import type { billingSummarySchema } from "@/lib/contracts/commercial-social";

type Summary = z.infer<typeof billingSummarySchema>;

export function SubscriptionPanel({ billingEnabled }: { billingEnabled: boolean }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [message, setMessage] = useState("Loading usage…");
  useEffect(() => {
    fetch("/api/v1/billing")
      .then(async (response) => {
        if (!response.ok) throw new Error("Subscription data is not available until the migration is applied.");
        return response.json() as Promise<Summary>;
      })
      .then((data) => { setSummary(data); setMessage(""); })
      .catch((error: Error) => setMessage(error.message));
  }, []);

  async function checkout(plan: "PLUS" | "PRO") {
    const response = await fetch("/api/v1/billing", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan, returnUrl: window.location.href }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setMessage(payload.error ?? "Checkout is unavailable.");
      return;
    }
    window.location.assign(payload.url);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Subscription & usage</h1>
        <p className="text-sm text-muted-foreground">Provider-neutral entitlements; no payment is simulated locally.</p>
      </div>
      {message && <p role="status" className="rounded-xl border bg-muted/30 p-3 text-sm">{message}</p>}
      <section className="rounded-2xl border bg-card p-5">
        <p className="text-sm text-muted-foreground">Current plan</p>
        <p className="text-2xl font-bold">{summary?.plan ?? "FREE"}</p>
        <p className="text-sm">Status: {summary?.status ?? "NONE"}</p>
        <div className="mt-4 flex gap-2">
          <Button onClick={() => checkout("PLUS")} disabled={!billingEnabled}>Choose Plus</Button>
          <Button variant="outline" onClick={() => checkout("PRO")} disabled={!billingEnabled}>Choose Pro</Button>
        </div>
        {!billingEnabled && <p className="mt-3 text-xs text-muted-foreground">Checkout is disabled because no billing provider is configured.</p>}
      </section>
      <section className="grid gap-3 sm:grid-cols-2">
        {summary?.entitlements.map((item) => (
          <div key={item.feature} className="rounded-xl border p-4 text-sm">
            <p className="font-semibold">{item.feature}</p>
            <p>{item.used} used {item.limit === null ? "" : `of ${item.limit}`}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
