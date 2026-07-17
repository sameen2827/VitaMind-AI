import { auth } from "@/lib/auth/config";
import { getWellnessExpansion } from "@/application/wellness-expansion";
import { NotificationPreferencesForm } from "@/components/wellness-expansion/wellness-forms";
import { GlassCard } from "@/components/shared/glass-card";

export const metadata = { title: "Notification Preferences" };

export default async function NotificationPreferencesPage() {
  const session = await auth();
  const data = await getWellnessExpansion(session!.user!.id).catch(() => null);
  return (
    <main className="mx-auto max-w-4xl space-y-6">
      <header><h1 className="text-3xl font-bold">Notification preferences</h1><p className="text-muted-foreground">Control channels, categories, quiet hours, and smart reminders.</p></header>
      <GlassCard className="p-6"><NotificationPreferencesForm defaults={data?.notificationPreference} /></GlassCard>
      <section><h2 className="mb-3 text-xl font-semibold">Active schedules</h2><ul className="space-y-2">{data?.notificationSchedules.map((schedule) => <li key={schedule.id} className="rounded-xl border p-4"><span className="font-medium">{schedule.title}</span><span className="ml-2 text-sm text-muted-foreground">{schedule.channel} · next {schedule.nextRunAt.toLocaleString()}</span></li>)}</ul></section>
    </main>
  );
}
