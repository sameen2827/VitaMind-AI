export type UserProfileReadModel = {
  user: {
    id: string;
    name: string | null;
    email: string;
  } | null;
  profile: {
    userId: string;
    heightCm: number | null;
    weightKg: number | null;
    targetWeightKg: number | null;
    gender: string | null;
    activityLevel: string | null;
    healthGoals: string[];
    bio: string | null;
    dateOfBirth: Date | null;
    onboardingDone: boolean;
  } | null;
  preferences: {
    dietaryRestrictions: string[];
  } | null;
};

export interface UserProfileRepository {
  getByUserId(userId: string): Promise<UserProfileReadModel>;
  emailExists(email: string): Promise<boolean>;
  register(input: { name: string; email: string; passwordHash: string }): Promise<void>;
  saveProfile(
    userId: string,
    input: {
      name?: string;
      heightCm?: number;
      weightKg?: number;
      targetWeightKg?: number;
      gender?: string;
      activityLevel?: string;
      healthGoals?: string[];
      bio?: string;
      dietaryRestrictions?: string[];
      onboardingDone?: boolean;
    },
  ): Promise<void>;
  saveJournal(userId: string, input: { content: string; mood?: string; tags?: string[] }): Promise<void>;
  recordMedicineSearch(userId: string, query: string): Promise<void>;
}

export interface TrackerRepository {
  addSleep(userId: string, input: { bedTime: Date; wakeTime: Date; quality: number; notes?: string }): Promise<void>;
  addWeight(userId: string, input: { weightKg: number; bodyFatPct?: number }): Promise<void>;
  addMood(userId: string, input: { mood: string; energy: number; stress: number; journal?: string }): Promise<void>;
  addWater(userId: string, amountMl: number): Promise<void>;
  addBmi(userId: string, input: { weightKg: number; heightCm: number; bmi: number; category: string }): Promise<void>;
  recentSleep(userId: string, limit: number): Promise<Array<{ id: string; quality: number; bedTime: Date; wakeTime: Date; loggedAt: Date }>>;
  recentWeight(userId: string, limit: number, ascending?: boolean): Promise<Array<{ id: string; weightKg: number; bodyFatPct: number | null; loggedAt: Date }>>;
  waterSince(userId: string, since: Date): Promise<Array<{ id: string; amountMl: number; loggedAt: Date }>>;
}

export interface AiConversationRepository {
  findConversation(userId: string, conversationId: string): Promise<{
    id: string;
    messages: Array<{ role: string; content: string }>;
  } | null>;
  createConversation(userId: string, title: string, firstMessage: string): Promise<{
    id: string;
    messages: Array<{ role: string; content: string }>;
  }>;
  addMessage(conversationId: string, role: string, content: string, tokens?: number): Promise<void>;
  createSymptomSession(userId: string, consentVersion: string): Promise<string>;
  assertSymptomSessionOwner(userId: string, sessionId: string): Promise<boolean>;
}

export interface ReportsRepository {
  list(userId: string, limit?: number): Promise<Array<{
    id: string;
    period: string;
    status: string;
    weekStart: Date;
    summary: string | null;
    createdAt: Date;
  }>>;
  getPdf(userId: string, reportId: string): Promise<string | null>;
}

export interface GoalsGamificationRepository {
  getDailyGoals(userId: string, date: Date): Promise<unknown[]>;
  getGamification(userId: string, weekStart: Date): Promise<{
    streak: { currentStreak: number; longestStreak: number };
    totalXp: number;
    achievements: unknown[];
    challenges: unknown[];
  }>;
  projectChallengeProgress(input: {
    userId: string;
    challengeSlugPrefix: string;
    progress: number;
    projectionKey: string;
  }): Promise<{ completed: boolean; challengeTitle?: string }>;
}

export interface AnalyticsReadRepository {
  getDashboardInputs(userId: string, since: Date): Promise<Record<string, unknown>>;
  getAnalyticsInputs(userId: string, since: Date): Promise<Record<string, unknown>>;
  getDashboardSupplement(userId: string): Promise<Record<string, unknown>>;
  getJournalEntries(userId: string, limit: number): Promise<unknown[]>;
  getActiveDietPlan(userId: string, planId?: string): Promise<unknown | null>;
  getActiveExercisePlan(userId: string): Promise<unknown | null>;
}

export type DomainEvent = {
  id: string;
  type: string;
  aggregateType: string;
  aggregateId: string;
  payload: unknown;
  attempts: number;
  occurredAt: Date;
};

export interface OutboxRepository {
  enqueue(event: {
    idempotencyKey: string;
    type: string;
    aggregateType: string;
    aggregateId: string;
    payload: unknown;
  }): Promise<void>;
  claim(limit: number, workerId: string, now?: Date): Promise<DomainEvent[]>;
  markProcessed(eventId: string): Promise<void>;
  markFailed(eventId: string, error: string, nextAttemptAt: Date): Promise<void>;
}
