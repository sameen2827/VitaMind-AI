"use client";

import { useActionState } from "react";
import { updateEnterpriseSettings } from "@/server/actions/enterprise-settings";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

type Provider = { id: string; label: string; note: string };

const providers: Provider[] = [
  { id: "apple-health", label: "Apple Health", note: "Requires a native/provider app, Apple entitlements, and explicit setup. Direct browser access is unavailable." },
  { id: "health-connect", label: "Health Connect", note: "Requires Android app and provider setup." },
  { id: "google-fit", label: "Google Fit", note: "Requires an approved Google OAuth application." },
  { id: "fitbit", label: "Fitbit", note: "Requires Fitbit OAuth credentials." },
  { id: "garmin", label: "Garmin", note: "Requires Garmin Health API approval." },
  { id: "calendar", label: "Calendar", note: "Requires calendar-provider OAuth credentials." },
];

export function EnterpriseSettings({
  locale,
  retentionDays,
  connectorsEnabled,
}: {
  locale: string;
  retentionDays: number;
  connectorsEnabled: boolean;
}) {
  const [state, action, pending] = useActionState(updateEnterpriseSettings, {});
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header><h1 className="text-2xl font-bold">Privacy, language, and connections</h1></header>
      <section aria-labelledby="preferences-heading" className="glass-card p-6">
        <h2 id="preferences-heading" className="text-lg font-semibold">Preferences</h2>
        <form action={action} className="mt-4 space-y-4">
          <div>
            <Label htmlFor="locale">Language</Label>
            <select id="locale" name="locale" defaultValue={locale} className="mt-2 flex h-10 w-full rounded-md border bg-background px-3">
              <option value="en">English</option><option value="ur">اردو</option>
            </select>
          </div>
          <div>
            <Label htmlFor="healthDataRetentionDays">Health data retention</Label>
            <select id="healthDataRetentionDays" name="healthDataRetentionDays" defaultValue={retentionDays} className="mt-2 flex h-10 w-full rounded-md border bg-background px-3">
              <option value="90">90 days</option><option value="365">1 year</option><option value="1095">3 years</option><option value="3650">10 years</option>
            </select>
          </div>
          <p role="status" aria-live="polite" className="text-sm">{state.error ?? (state.success ? "Preferences saved." : "")}</p>
          <Button disabled={pending} type="submit">Save preferences</Button>
        </form>
      </section>
      <section aria-labelledby="connections-heading" className="glass-card p-6">
        <h2 id="connections-heading" className="text-lg font-semibold">Health and calendar connections</h2>
        {!connectorsEnabled && <p className="mt-2 text-sm text-muted-foreground">Connections are disabled until provider applications, encryption keys, and review are configured.</p>}
        <ul className="mt-4 space-y-3">
          {providers.map((provider) => <li key={provider.id} className="rounded-lg border p-4">
            <div className="flex items-center justify-between gap-4"><strong>{provider.label}</strong><Button disabled={!connectorsEnabled}>Connect</Button></div>
            <p className="mt-1 text-sm text-muted-foreground">{provider.note}</p>
          </li>)}
        </ul>
      </section>
    </div>
  );
}
