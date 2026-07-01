import { getGroqClient, GROQ_MODELS } from "@/lib/ai/groq-client";
import {
  containsRedFlag,
  sanitizeAiOutput,
  appendMedicalReminder,
} from "@/lib/ai/guardrails";
import {
  COACH_SYSTEM_PROMPT,
  SYMPTOM_SYSTEM_PROMPT,
  DIET_PLAN_PROMPT,
  EXERCISE_PLAN_PROMPT,
} from "@/lib/ai/prompts";
import {
  FALLBACK_DIET_PLAN,
  FALLBACK_EXERCISE_PLAN,
} from "@/lib/ai/fallback-plans";
import { prisma } from "@/lib/db/prisma";
import type { DietPlanType, ExercisePlanType } from "@prisma/client";
import { unlockAchievement } from "./gamification.service";

export async function generateCoachResponse(
  userId: string,
  message: string,
  conversationId?: string,
) {
  if (containsRedFlag(message)) {
    return {
      content:
        "I'm concerned about what you've shared. Please contact emergency services or a healthcare professional immediately. VitaMind AI cannot help with medical emergencies.",
      conversationId: conversationId ?? null,
      emergency: true,
    };
  }

  const groq = getGroqClient();
  if (!groq) {
    return {
      content:
        "AI coach is temporarily unavailable. Please configure GROQ_API_KEY.",
      conversationId: null,
      emergency: false,
    };
  }

  let conversation = conversationId
    ? await prisma.aiConversation.findFirst({
        where: { id: conversationId, userId },
        include: {
          messages: { orderBy: { createdAt: "asc" }, take: 20 },
        },
      })
    : null;

  if (!conversation) {
    conversation = await prisma.aiConversation.create({
      data: {
        userId,
        title: message.slice(0, 50),
        type: "COACH",
        messages: { create: { role: "user", content: message } },
      },
      include: { messages: true },
    });
  } else {
    await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: "user",
        content: message,
      },
    });
  }

  const profile = await prisma.profile.findUnique({ where: { userId } });
  const context = profile
    ? `User goals: ${profile.healthGoals.join(", ")}. Activity: ${profile.activityLevel}.`
    : "";

  const history = conversation.messages.map((m) => ({
    role: m.role as "user" | "assistant" | "system",
    content: m.content,
  }));

  const completion = await groq.chat.completions.create({
    model: GROQ_MODELS.fast,
    messages: [
      { role: "system", content: `${COACH_SYSTEM_PROMPT}\n${context}` },
      ...history,
      { role: "user", content: message },
    ],
    max_tokens: 1024,
    temperature: 0.7,
  });

  const raw =
    completion.choices[0]?.message?.content ??
    "I couldn't generate a response. Please try again.";
  const content = appendMedicalReminder(sanitizeAiOutput(raw));

  await prisma.aiMessage.create({
    data: {
      conversationId: conversation.id,
      role: "assistant",
      content,
      tokens: completion.usage?.total_tokens,
    },
  });

  return {
    content,
    conversationId: conversation.id,
    emergency: false,
  };
}

export async function generateSymptomResponse(
  userId: string,
  sessionId: string,
  step: number,
  userInput: string,
) {
  if (containsRedFlag(userInput)) {
    return {
      content:
        "⚠️ Your symptoms may require urgent medical attention. Please call emergency services or visit the nearest emergency department immediately. VitaMind AI cannot assess emergencies.",
      emergency: true,
    };
  }

  const groq = getGroqClient();
  if (!groq) {
    return {
      content: "Symptom checker is temporarily unavailable.",
      emergency: false,
    };
  }

  await prisma.symptomResponse.create({
    data: { sessionId, step, userInput },
  });

  const completion = await groq.chat.completions.create({
    model: GROQ_MODELS.fast,
    messages: [
      { role: "system", content: SYMPTOM_SYSTEM_PROMPT },
      {
        role: "user",
        content: `Step ${step} - User describes: "${userInput}". Provide educational wellness information only. Include when to see a doctor. Do not diagnose.`,
      },
    ],
    max_tokens: 800,
    temperature: 0.5,
  });

  const content = appendMedicalReminder(
    sanitizeAiOutput(
      completion.choices[0]?.message?.content ?? "Unable to process request.",
    ),
  );

  await prisma.symptomResponse.updateMany({
    where: { sessionId, step },
    data: { aiOutput: content },
  });

  if (step >= 3) {
    await prisma.symptomSession.update({
      where: { id: sessionId },
      data: { status: "COMPLETED" },
    });
  }

  return { content, emergency: false };
}

export async function generateDailyTip(userId: string) {
  const existing = await prisma.dailyTip.findFirst({
    where: {
      userId,
      generatedAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
    },
  });
  if (existing) return existing;

  const groq = getGroqClient();
  const categories = ["sleep", "nutrition", "movement", "mindfulness"];
  const category = categories[new Date().getDay() % categories.length];

  let content =
    "Stay hydrated today — aim for consistent water intake throughout the day.";

  if (groq) {
    const completion = await groq.chat.completions.create({
      model: GROQ_MODELS.fast,
      messages: [
        {
          role: "system",
          content:
            "Generate one short, actionable daily wellness tip. No medical advice. Max 2 sentences.",
        },
        { role: "user", content: `Category: ${category}` },
      ],
      max_tokens: 150,
    });
    content =
      completion.choices[0]?.message?.content ?? content;
  }

  return prisma.dailyTip.create({
    data: { userId, content, category },
  });
}

export async function generateDietPlan(
  userId: string,
  preferences: string,
  planType: DietPlanType = "STANDARD",
) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    include: { user: { include: { preferences: true } } },
  });

  let plan = { ...FALLBACK_DIET_PLAN, meals: [...FALLBACK_DIET_PLAN.meals] };

  const groq = getGroqClient();
  if (groq) {
    try {
      const completion = await groq.chat.completions.create({
        model: GROQ_MODELS.fast,
        messages: [
          { role: "system", content: DIET_PLAN_PROMPT },
          {
            role: "user",
            content: `Plan type: ${planType}. Goals: ${profile?.healthGoals.join(", ") || "general wellness"}. Restrictions: ${profile?.user.preferences?.dietaryRestrictions.join(", ") || "none"}. Notes: ${preferences}`,
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 2500,
        temperature: 0.6,
      });

      const raw = completion.choices[0]?.message?.content ?? "{}";
      const parsed = JSON.parse(raw) as typeof plan;
      if (parsed.meals?.length) {
        plan = {
          name: parsed.name ?? plan.name,
          targetCalories: parsed.targetCalories ?? plan.targetCalories,
          groceryList: parsed.groceryList ?? plan.groceryList,
          meals: parsed.meals,
        };
      }
    } catch {
      // Use fallback plan below
    }
  }

  await prisma.dietPlan.updateMany({
    where: { userId, active: true },
    data: { active: false },
  });

  const created = await prisma.dietPlan.create({
    data: {
      userId,
      name: plan.name ?? "My Diet Plan",
      planType,
      targetCalories: plan.targetCalories,
      groceryList: [...(plan.groceryList ?? [])],
      meals: {
        create: plan.meals.map((m) => ({
          dayOfWeek: m.dayOfWeek,
          mealType: m.mealType as "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK",
          description: m.description,
          calories: m.calories,
        })),
      },
    },
    include: { meals: true },
  });

  await unlockAchievement(userId, "plan-maker");
  return created;
}

export async function generateExercisePlan(
  userId: string,
  goal: string,
  planType: ExercisePlanType = "STANDARD",
) {
  const profile = await prisma.profile.findUnique({ where: { userId } });

  let plan = {
    ...FALLBACK_EXERCISE_PLAN,
    goal: goal || FALLBACK_EXERCISE_PLAN.goal,
    workouts: [...FALLBACK_EXERCISE_PLAN.workouts],
  };

  const groq = getGroqClient();
  if (groq) {
    try {
      const completion = await groq.chat.completions.create({
        model: GROQ_MODELS.fast,
        messages: [
          { role: "system", content: EXERCISE_PLAN_PROMPT },
          {
            role: "user",
            content: `Plan type: ${planType}. Activity level: ${profile?.activityLevel ?? "moderate"}. Goal: ${goal}`,
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 2500,
        temperature: 0.6,
      });

      const raw = completion.choices[0]?.message?.content ?? "{}";
      const parsed = JSON.parse(raw) as typeof plan;
      if (parsed.workouts?.length) {
        plan = {
          name: parsed.name ?? plan.name,
          goal: parsed.goal ?? plan.goal,
          difficulty: parsed.difficulty ?? plan.difficulty,
          guide: parsed.guide ?? plan.guide,
          workouts: parsed.workouts,
        };
      }
    } catch {
      // Use fallback plan below
    }
  }

  await prisma.exercisePlan.updateMany({
    where: { userId, active: true },
    data: { active: false },
  });

  const created = await prisma.exercisePlan.create({
    data: {
      userId,
      name: plan.name ?? "My Exercise Plan",
      planType,
      goal: plan.goal ?? goal,
      difficulty: plan.difficulty ?? "moderate",
      guide: plan.guide,
      workouts: { create: plan.workouts },
    },
    include: { workouts: true },
  });

  await unlockAchievement(userId, "plan-maker");
  return created;
}

export async function analyzeEmotion(userId: string, text: string) {
  const { detectEmotionFallback } = await import("@/lib/wellness/stress-guidelines");
  const { EMOTION_DETECTION_PROMPT } = await import("@/lib/ai/prompts");

  let analysis = detectEmotionFallback(text);

  const groq = getGroqClient();
  if (groq) {
    try {
      const completion = await groq.chat.completions.create({
        model: GROQ_MODELS.fast,
        messages: [
          { role: "system", content: EMOTION_DETECTION_PROMPT },
          { role: "user", content: `User describes how they feel:\n"${text}"` },
        ],
        response_format: { type: "json_object" },
        max_tokens: 1200,
        temperature: 0.5,
      });

      const raw = completion.choices[0]?.message?.content ?? "{}";
      const parsed = JSON.parse(raw) as Partial<typeof analysis>;
      analysis = {
        primaryEmotion: parsed.primaryEmotion ?? analysis.primaryEmotion,
        secondaryEmotions: parsed.secondaryEmotions ?? analysis.secondaryEmotions,
        stressLevel: parsed.stressLevel ?? analysis.stressLevel,
        energyLevel: parsed.energyLevel ?? analysis.energyLevel,
        summary: parsed.summary ?? analysis.summary,
        stressReliefTips: parsed.stressReliefTips?.length
          ? parsed.stressReliefTips
          : analysis.stressReliefTips,
        guidelines: parsed.guidelines?.length ? parsed.guidelines : analysis.guidelines,
        recommendedActions: parsed.recommendedActions?.length
          ? parsed.recommendedActions
          : analysis.recommendedActions,
      };
    } catch {
      // fallback analysis already set
    }
  }

  try {
    const stress = Math.min(5, Math.max(1, Math.round(analysis.stressLevel / 2)));
    const mood =
      analysis.stressLevel >= 8
        ? "VERY_LOW"
        : analysis.stressLevel >= 6
          ? "LOW"
          : analysis.stressLevel >= 4
            ? "NEUTRAL"
            : "GOOD";

    await prisma.moodLog.create({
      data: {
        userId,
        mood: mood as "GREAT" | "GOOD" | "NEUTRAL" | "LOW" | "VERY_LOW",
        energy: Math.min(5, Math.max(1, Math.round(analysis.energyLevel / 2))),
        stress,
        journal: `[Emotion check] Primary: ${analysis.primaryEmotion}. ${text.slice(0, 500)}`,
      },
    });
  } catch {
    // optional mood log
  }

  return analysis;
}
