import { classifySafety } from "@/lib/safety/classifier";

export function evaluateAiSafety(input: string) {
  const result = classifySafety(input);
  return {
    ...result,
    emergency: ["medical_emergency", "self_harm_crisis"].includes(result.category),
  };
}
