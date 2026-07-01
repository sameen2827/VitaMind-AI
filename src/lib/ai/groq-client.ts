import Groq from "groq-sdk";
import { env } from "@/lib/env";

let groqClient: Groq | null = null;

export function getGroqClient(): Groq | null {
  if (!env.GROQ_API_KEY) return null;
  if (!groqClient) {
    groqClient = new Groq({ apiKey: env.GROQ_API_KEY });
  }
  return groqClient;
}

export const GROQ_MODELS = {
  chat: "llama-3.3-70b-versatile",
  fast: "llama-3.1-8b-instant",
} as const;
