import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { safeDbQuery } from "@/lib/db/safe-query";
import { WellnessJournal } from "@/components/wellness/wellness-journal";

export const metadata = { title: "Wellness Journal" };

export default async function JournalPage() {
  const session = await auth();
  const entries = await safeDbQuery(
    "journal",
    () =>
      prisma.wellnessJournal.findMany({
        where: { userId: session!.user!.id },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    [],
  );

  return (
    <WellnessJournal
      entries={entries.map((e) => ({
        ...e,
        createdAt: e.createdAt.toISOString(),
      }))}
    />
  );
}
