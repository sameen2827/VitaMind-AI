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
import {
  dietPlanOutputSchema,
  emotionAnalysisSchema,
  exercisePlanOutputSchema,
  symptomAnalysisSchema,
  type SymptomAnalysis,
} from "@/lib/ai/output-schemas";
import { classifySafety } from "@/lib/safety/classifier";
import { prisma } from "@/lib/db/prisma";
import type { DietPlanType, ExercisePlanType } from "@prisma/client";
import {
  appendCurrentMessageOnce,
  latestMessagesChronologically,
} from "@/domain/conversation-history";
import { aiMemoryService } from "@/application/use-cases/ai-memory";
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
      usage: undefined,
    };
  }

  const groq = getGroqClient();
  if (!groq) {
    return {
      content:
        "AI coach is temporarily unavailable. Please configure GROQ_API_KEY.",
      conversationId: null,
      emergency: false,
      usage: undefined,
    };
  }

  let conversation = conversationId
    ? await prisma.aiConversation.findFirst({
        where: { id: conversationId, userId },
        include: {
          messages: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20 },
        },
      })
    : null;
  const continuingConversation = Boolean(conversation);

  if (!conversation) {
    conversation = await prisma.aiConversation.create({
      data: {
        userId,
        title: message.slice(0, 50),
        type: "COACH",
        messages: { create: { role: "user", content: message } },
      },
      include: {
        messages: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20 },
      },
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

  let context = "";
  try {
    context = await aiMemoryService.retrieveForCoach(userId, message);
  } catch {
    const profile = await prisma.profile.findUnique({ where: { userId } });
    context = profile
      ? `User goals: ${profile.healthGoals.join(", ")}. Activity preference: ${profile.activityLevel ?? "not provided"}.`
      : "";
  }

  const persistedMessages = latestMessagesChronologically(
    conversation.messages,
    20,
  );
  const persistedHistory = persistedMessages.map((m) => ({
    role: m.role as "user" | "assistant" | "system",
    content: m.content,
  }));
  const history = appendCurrentMessageOnce(
    persistedHistory,
    { role: "user" as const, content: message },
    !continuingConversation,
  );

  const completion = await groq.chat.completions.create({
    model: GROQ_MODELS.fast,
    messages: [
      { role: "system", content: `${COACH_SYSTEM_PROMPT}\n${context}` },
      ...history,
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

  try {
    const now = new Date();
    const memoryHistory = appendCurrentMessageOnce(
      persistedMessages.map((item) => ({
        role: item.role,
        content: item.content,
        createdAt: item.createdAt,
      })),
      { role: "user", content: message, createdAt: now },
      !continuingConversation,
    );
    await aiMemoryService.ingestConversationTurn({
      userId,
      conversationId: conversation.id,
      userMessage: message,
      messages: [
        ...memoryHistory,
        { role: "assistant", content, createdAt: now },
      ],
    });
  } catch (error) {
    console.warn("[ai-memory] Best-effort memory update failed", {
      conversationId: conversation.id,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }

  return {
    content,
    conversationId: conversation.id,
    emergency: false,
    usage: {
      provider: "groq",
      model: GROQ_MODELS.fast,
      promptTokens: completion.usage?.prompt_tokens,
      completionTokens: completion.usage?.completion_tokens,
      totalTokens: completion.usage?.total_tokens,
      inputCharacters: message.length,
      outputCharacters: content.length,
      finishReason: completion.choices[0]?.finish_reason ?? undefined,
    },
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

  const symptomSession = await prisma.symptomSession.findFirst({
    where: { id: sessionId, userId },
    include: {
      responses: {
        where: { step: { lt: step } },
        orderBy: [{ step: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!symptomSession) {
    throw new Error("Symptom session not found.");
  }

  const previousContext = symptomSession.responses
    .map((response) => `Step ${response.step}: ${response.userInput}`)
    .join("\n");

  await prisma.symptomResponse.create({
    data: { sessionId, step, userInput },
  });

  const finalStepInstructions =
    step >= 3
      ? `Return JSON only using this structure:
{
  "overview": "A short, warm summary of what the user shared without diagnosing",
  "generalFactors": ["2-4 possible general wellness factors, phrased with may/might/could"],
  "selfCare": ["3-5 safe, practical self-care steps"],
  "seekCare": ["2-4 clear reasons or timeframes for contacting a healthcare provider"],
  "urgentSigns": ["3-5 warning signs that require urgent or emergency care"]
}
Keep the advice moderate, practical, and easy to scan. Never diagnose or prescribe.`
      : "Acknowledge the information briefly and suggest what details would be useful in the next step. Do not diagnose.";

  const completion = await groq.chat.completions.create({
    model: GROQ_MODELS.fast,
    messages: [
      { role: "system", content: SYMPTOM_SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          previousContext ? `Previous answers:\n${previousContext}` : "",
          `Current step ${step}: ${userInput}`,
          finalStepInstructions,
        ]
          .filter(Boolean)
          .join("\n\n"),
      },
    ],
    ...(step >= 3 ? { response_format: { type: "json_object" as const } } : {}),
    max_tokens: 800,
    temperature: 0.5,
  });

  const raw =
    completion.choices[0]?.message?.content ?? "Unable to process request.";

  let analysis: SymptomAnalysis | undefined;
  let content: string;

  if (step >= 3) {
    try {
      const parsed = symptomAnalysisSchema.parse(JSON.parse(raw));
      analysis = {
        ...parsed,
        overview: sanitizeAiOutput(parsed.overview),
      };

      content = appendMedicalReminder(
        [
          analysis.overview,
          `General factors:\n- ${analysis.generalFactors.join("\n- ")}`,
          `Safe self-care:\n- ${analysis.selfCare.join("\n- ")}`,
          `When to seek care:\n- ${analysis.seekCare.join("\n- ")}`,
          `Urgent warning signs:\n- ${analysis.urgentSigns.join("\n- ")}`,
        ].join("\n\n"),
      );
    } catch {
      analysis = {
        overview: "The response could not be safely structured. Please try again or contact a healthcare professional for personalized guidance.",
        generalFactors: [],
        selfCare: ["Rest, hydrate, and monitor how your symptoms change."],
        seekCare: ["Contact a healthcare professional if symptoms persist or worsen."],
        urgentSigns: ["Seek emergency care for severe, sudden, or rapidly worsening symptoms."],
      };
      content = appendMedicalReminder(analysis.overview);
    }
  } else {
    content = appendMedicalReminder(sanitizeAiOutput(raw));
  }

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

  return { content, analysis, emergency: false };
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

  let plan = dietPlanOutputSchema.parse(FALLBACK_DIET_PLAN);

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
      plan = dietPlanOutputSchema.parse(JSON.parse(raw));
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

  let plan = exercisePlanOutputSchema.parse({
    ...FALLBACK_EXERCISE_PLAN,
    goal: goal || FALLBACK_EXERCISE_PLAN.goal,
  });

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
      plan = exercisePlanOutputSchema.parse(JSON.parse(raw));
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

  const safety = classifySafety(text);
  if (!safety.safeToContinue) {
    const fallback = detectEmotionFallback(text);
    return {
      ...fallback,
      primaryEmotion: safety.category === "self_harm_crisis" ? "crisis" : "concerned",
      stressLevel: 10,
      summary: safety.guidance ?? fallback.summary,
      recommendedActions: [
        safety.category === "medical_emergency"
          ? "Contact local emergency services now"
          : "Contact local crisis or emergency support now",
        "Ask a trusted person to stay with you",
      ],
      safetyCategory: safety.category,
      emergency:
        safety.category === "medical_emergency" ||
        safety.category === "self_harm_crisis",
    };
  }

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
      analysis = emotionAnalysisSchema.parse(JSON.parse(raw));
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
