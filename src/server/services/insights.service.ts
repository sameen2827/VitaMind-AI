import { startOfDay } from "date-fns";
import { prisma } from "@/lib/db/prisma";

const STATIC_QUOTES = [
  { quote: "Small steps every day lead to lasting wellness.", author: "VitaMind AI" },
  { quote: "Your body hears everything your mind says. Stay positive.", author: "VitaMind AI" },
  { quote: "Hydration is the foundation of energy and clarity.", author: "VitaMind AI" },
  { quote: "Rest is not a luxury — it is essential for recovery.", author: "VitaMind AI" },
  { quote: "Consistency beats intensity when building healthy habits.", author: "VitaMind AI" },
  { quote: "Movement is medicine for both body and mind.", author: "VitaMind AI" },
  { quote: "Nourish your body with intention, not restriction.", author: "VitaMind AI" },
  { quote: "Progress, not perfection, defines a wellness journey.", author: "VitaMind AI" },
];

export async function getDailyQuote(userId: string) {
  const today = startOfDay(new Date());
  const dayIndex = Math.floor(today.getTime() / 86400000) % STATIC_QUOTES.length;
  const { quote, author } = STATIC_QUOTES[dayIndex];

  const dailyQuote = await prisma.dailyQuote.findUnique({
    where: { userId_date: { userId, date: today } },
  });

  return dailyQuote ?? {
    id: `daily-${userId}-${today.toISOString()}`,
    userId,
    quote,
    author,
    date: today,
    createdAt: today,
  };
}

export async function getHealthInsights(userId: string) {
  const today = startOfDay(new Date());
  const existing = await prisma.healthInsight.findMany({
    where: { userId, createdAt: { gte: today } },
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  if (existing.length > 0) return existing;

  const [sleepLogs, moodLogs, weightLogs] = await Promise.all([
    prisma.sleepLog.findMany({ where: { userId }, take: 7, orderBy: { loggedAt: "desc" } }),
    prisma.moodLog.findMany({ where: { userId }, take: 7, orderBy: { loggedAt: "desc" } }),
    prisma.weightLog.findMany({ where: { userId }, take: 3, orderBy: { loggedAt: "desc" } }),
  ]);

  const insights: Array<{ title: string; content: string; category: string }> = [];

  if (sleepLogs.length >= 3) {
    const avgQuality = sleepLogs.reduce((a, l) => a + l.quality, 0) / sleepLogs.length;
    insights.push({
      title: "Sleep Pattern",
      content:
        avgQuality >= 4
          ? "Your recent sleep quality looks solid. Keep a consistent bedtime routine."
          : "Try limiting screens 1 hour before bed and keeping your room cool and dark.",
      category: "sleep",
    });
  }

  if (moodLogs.length >= 2) {
    insights.push({
      title: "Mood Trend",
      content:
        "Tracking mood helps spot patterns. Try journaling or 5 minutes of deep breathing when stress rises.",
      category: "mental",
    });
  }

  if (weightLogs.length >= 2) {
    const trend = weightLogs[0].weightKg - weightLogs[1].weightKg;
    insights.push({
      title: "Weight Trend",
      content:
        Math.abs(trend) < 0.5
          ? "Your weight has been stable — focus on consistency with nutrition and movement."
          : "Focus on long-term habits rather than daily fluctuations on the scale.",
      category: "body",
    });
  }

  if (insights.length === 0) {
    insights.push({
      title: "Getting Started",
      content:
        "Log sleep, mood, or water today to unlock personalized insights tailored to your activity.",
      category: "general",
    });
  }

  return insights.map((insight, index) => ({
    id: `computed-${userId}-${today.toISOString()}-${index}`,
    userId,
    ...insight,
    readAt: null,
    createdAt: today,
  }));
}

export async function refreshDailyQuote(userId: string) {
  const quote = await getDailyQuote(userId);
  await prisma.dailyQuote.createMany({
    data: [{ userId, quote: quote.quote, author: quote.author, date: quote.date }],
    skipDuplicates: true,
  });
}

export async function refreshHealthInsights(userId: string) {
  const insights = await getHealthInsights(userId);
  const computed = insights.filter((insight) => insight.id.startsWith("computed-"));
  if (computed.length === 0) return;
  await prisma.healthInsight.createMany({
    data: computed.map(({ title, content, category }) => ({ userId, title, content, category })),
  });
}

export async function getTimelineEvents(userId: string, days = 14) {
  const since = new Date(Date.now() - days * 86400000);

  const [sleep, weight, mood, water, journals, achievements] = await Promise.all([
    prisma.sleepLog.findMany({ where: { userId, loggedAt: { gte: since } } }),
    prisma.weightLog.findMany({ where: { userId, loggedAt: { gte: since } } }),
    prisma.moodLog.findMany({ where: { userId, loggedAt: { gte: since } } }),
    prisma.waterLog.findMany({ where: { userId, loggedAt: { gte: since } } }),
    prisma.wellnessJournal.findMany({ where: { userId, createdAt: { gte: since } } }),
    prisma.userAchievement.findMany({
      where: { userId, unlockedAt: { gte: since } },
      include: { achievement: true },
    }),
  ]);

  type Event = { date: Date; type: string; title: string; icon: string };
  const events: Event[] = [];

  sleep.forEach((l) =>
    events.push({ date: l.loggedAt, type: "sleep", title: `Sleep logged (Q${l.quality})`, icon: "🌙" }),
  );
  weight.forEach((l) =>
    events.push({ date: l.loggedAt, type: "weight", title: `Weight: ${l.weightKg} kg`, icon: "⚖️" }),
  );
  mood.forEach((l) =>
    events.push({ date: l.loggedAt, type: "mood", title: `Mood: ${l.mood}`, icon: "😊" }),
  );
  water.forEach((l) =>
    events.push({ date: l.loggedAt, type: "water", title: `+${l.amountMl} ml water`, icon: "💧" }),
  );
  journals.forEach((j) =>
    events.push({ date: j.createdAt, type: "journal", title: "Journal entry", icon: "📓" }),
  );
  achievements.forEach((a) =>
    events.push({
      date: a.unlockedAt,
      type: "achievement",
      title: `Unlocked: ${a.achievement.title}`,
      icon: a.achievement.icon,
    }),
  );

  return events.sort((a, b) => b.date.getTime() - a.date.getTime());
}

// Backward compat alias
export const generateHealthInsights = getHealthInsights;
