import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { wellnessFeatureFlags } from "@/lib/feature-flags";
import { EnterpriseSettings } from "@/components/settings/enterprise-settings";

export const metadata = { title: "Privacy and Connections" };

export default async function EnterpriseSettingsPage() {
  const session = await auth();
  const preferences = await prisma.userPreferences.findUnique({
    where: { userId: session!.user!.id },
    select: { locale: true, healthDataRetentionDays: true },
  });
  return (
    <EnterpriseSettings
      locale={preferences?.locale ?? "en"}
      retentionDays={preferences?.healthDataRetentionDays ?? 365}
      connectorsEnabled={wellnessFeatureFlags().healthConnectors}
    />
  );
}
