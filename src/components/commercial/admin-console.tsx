"use client";

import { useEffect, useState } from "react";

interface AdminSummary {
  health: { database: string; generatedAt: string };
  users: Array<{ id: string; email: string; name: string | null; role: string }>;
  moderation: { openReports: number };
  usage: Array<{ feature: string; requests: number; tokens: number; errors: number }>;
  audit: Array<{ id: string; action: string; createdAt: string }>;
  privacy: string;
}

export function AdminConsole() {
  const [data, setData] = useState<AdminSummary | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/v1/admin")
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Admin data unavailable.");
        return payload as AdminSummary;
      })
      .then(setData)
      .catch((reason: Error) => setError(reason.message));
  }, []);
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Operations console</h1>
        <p className="text-sm text-muted-foreground">Role-enforced support, moderation, aggregate AI usage, health, and immutable audit views.</p>
      </div>
      {(error || !data) && <p role="status" className="rounded-xl border p-3 text-sm">{error || "Loading…"}</p>}
      {data && (
        <>
          <p className="rounded-xl border bg-muted/30 p-3 text-sm">{data.privacy}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border p-4"><b>Database</b><p>{data.health.database}</p></div>
            <div className="rounded-xl border p-4"><b>Users shown</b><p>{data.users.length}</p></div>
            <div className="rounded-xl border p-4"><b>Open reports</b><p>{data.moderation.openReports}</p></div>
          </div>
          <section className="rounded-xl border p-4">
            <h2 className="font-semibold">AI usage (30 days)</h2>
            {data.usage.map((row) => <p key={row.feature} className="mt-2 text-sm">{row.feature}: {row.requests} requests, {row.tokens} tokens, {row.errors} errors</p>)}
          </section>
          <section className="rounded-xl border p-4">
            <h2 className="font-semibold">Immutable audit view</h2>
            {data.audit.map((row) => <p key={row.id} className="mt-2 text-sm">{row.action} · {new Date(row.createdAt).toLocaleString()}</p>)}
          </section>
        </>
      )}
    </div>
  );
}
