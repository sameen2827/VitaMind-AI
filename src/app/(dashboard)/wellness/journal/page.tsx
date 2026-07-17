import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { WellnessJournal } from "@/components/wellness/wellness-journal";
import { getJournalEntries } from "@/application/queries/read-models";

export const metadata = { title: "Wellness Journal" };

export default async function JournalPage() {
  const session = await auth();
  const entries = await safeDbQuery(
    "journal",
    () => getJournalEntries(session!.user!.id, 20),
    [],
  );

  return (
    <WellnessJournal
      entries={(entries as Array<{ id: string; content: string; mood: string | null; createdAt: Date }>).map((e) => ({
        ...e,
        createdAt: e.createdAt.toISOString(),
      }))}
    />
  );
}
