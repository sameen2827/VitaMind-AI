import { prisma } from "@/lib/db/prisma";
import {
  enqueueDailyBrief,
  enqueueWeeklyReflection,
  runPendingCoachJobs,
} from "@/server/services/coach-generation.service";

async function main() {
  const command = process.argv[2] ?? "work";
  if (!["daily", "weekly", "work"].includes(command)) {
    throw new Error("Usage: coach-jobs.ts [daily|weekly|work]");
  }

  if (command === "daily" || command === "weekly") {
    const users = await prisma.user.findMany({ select: { id: true } });
    for (const user of users) {
      if (command === "daily") await enqueueDailyBrief(user.id);
      else await enqueueWeeklyReflection(user.id);
    }
    console.info(`Queued ${command} coach jobs for ${users.length} users.`);
  }

  const processed = await runPendingCoachJobs(100);
  console.info(`Processed ${processed} coach jobs.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
