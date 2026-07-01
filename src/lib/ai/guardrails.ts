import {
  COACH_SYSTEM_PROMPT,
  SYMPTOM_SYSTEM_PROMPT,
} from "@/lib/ai/prompts";

export { COACH_SYSTEM_PROMPT, SYMPTOM_SYSTEM_PROMPT };

export const RED_FLAG_KEYWORDS = [
  "chest pain",
  "can't breathe",
  "cannot breathe",
  "suicidal",
  "kill myself",
  "severe bleeding",
  "unconscious",
  "stroke",
  "heart attack",
  "overdose",
];

export function containsRedFlag(text: string): boolean {
  const lower = text.toLowerCase();
  return RED_FLAG_KEYWORDS.some((keyword) => lower.includes(keyword));
}

export function sanitizeAiOutput(text: string): string {
  const blockedPatterns = [
    /you (have|are diagnosed with|definitely have)/gi,
    /you (will|are going to) (die|recover)/gi,
    /take \d+\s*mg/gi,
    /prescribe(d)?/gi,
    /i am (certain|sure) you/gi,
    /guaranteed (to )?cure/gi,
  ];

  let result = text;
  for (const pattern of blockedPatterns) {
    result = result.replace(
      pattern,
      "[educational guidance only — consult a healthcare provider]",
    );
  }
  return result;
}

export function appendMedicalReminder(content: string): string {
  if (content.includes("healthcare provider") || content.includes("medical professional")) {
    return content;
  }
  return `${content}\n\n*This is educational wellness guidance, not medical advice. Consult a qualified healthcare provider for personal medical decisions.*`;
}
