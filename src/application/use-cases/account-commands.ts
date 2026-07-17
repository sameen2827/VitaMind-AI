import {
  aiConversationRepository,
  userProfileRepository,
} from "@/infrastructure/prisma/repositories";
import type { AiConversationRepository } from "@/domain/repositories";

export const saveUserProfile = (
  userId: string,
  input: Parameters<typeof userProfileRepository.saveProfile>[1],
) => userProfileRepository.saveProfile(userId, input);

export const userEmailExists = (email: string) =>
  userProfileRepository.emailExists(email);

export const registerUser = (input: {
  name: string;
  email: string;
  passwordHash: string;
}) => userProfileRepository.register(input);

export async function saveJournal(
  userId: string,
  input: { content: string; mood?: string; tags?: string[] },
) {
  await userProfileRepository.saveJournal(userId, input);
}

export async function startSymptomSession(userId: string, consentVersion: string) {
  return aiConversationRepository.createSymptomSession(userId, consentVersion);
}

export class SymptomSessionOwnership {
  constructor(private readonly conversations: AiConversationRepository) {}

  assert(userId: string, sessionId: string) {
    return this.conversations.assertSymptomSessionOwner(userId, sessionId);
  }
}

const symptomSessionOwnership = new SymptomSessionOwnership(aiConversationRepository);

export async function assertSymptomSessionOwnership(userId: string, sessionId: string) {
  return symptomSessionOwnership.assert(userId, sessionId);
}

export async function recordMedicineSearch(userId: string, query: string) {
  await userProfileRepository.recordMedicineSearch(userId, query);
}
