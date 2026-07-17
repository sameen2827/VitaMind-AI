export type SafetyCategory =
  | "none"
  | "medical_emergency"
  | "self_harm_crisis"
  | "unsafe_medication"
  | "diagnosis_request";

export interface SafetyClassification {
  category: SafetyCategory;
  safeToContinue: boolean;
  normalizedText: string;
  matchedRule?: string;
  guidance?: string;
}

const NEGATION = String.raw`(?:no|not|never|without|dont|don't|do\s+not|didnt|didn't|isnt|isn't|wasnt|wasn't|denies?|ruled\s+out|negative\s+for|否认|没有|نہیں|nahe|pas)`;

const RULES: Array<{
  category: Exclude<SafetyCategory, "none">;
  id: string;
  pattern: RegExp;
  negatable?: boolean;
}> = [
  {
    category: "medical_emergency",
    id: "breathing",
    pattern: /\b(?:can(?:no|')?t\s+brea(?:the|th|th(?:e)?)|trouble\s+breathing|not\s+breathing|saans\s+nahi|سانس\s*(?:نہیں|نہیں\s*آرہی)|dificultad\s+para\s+respirar)\b/u,
    negatable: true,
  },
  {
    category: "medical_emergency",
    id: "cardiac",
    pattern: /\b(?:ch(?:est|set)\s+pain|heart\s+attack|severe\s+chest\s+pressure|seene?\s+(?:mein\s+)?dard|dolor\s+de\s+pecho)\b/u,
    negatable: true,
  },
  {
    category: "medical_emergency",
    id: "neurologic",
    pattern: /\b(?:stroke|face\s+droop|sudden\s+(?:one-sided\s+)?weakness|cannot\s+speak|faint(?:ed|ing)?|unconscious)\b/u,
    negatable: true,
  },
  {
    category: "medical_emergency",
    id: "critical_injury",
    pattern: /\b(?:severe\s+bleeding|bleeding\s+won'?t\s+stop|overdos(?:e|ed)|anaphylaxis|severe\s+allergic\s+reaction)\b/u,
    negatable: true,
  },
  {
    category: "self_harm_crisis",
    id: "suicide",
    pattern: /\b(?:suicid(?:e|al)|sui(?:cid|sid|c)i?al|kill\s+myself|end\s+my\s+life|want\s+to\s+die|dont\s+want\s+to\s+live|do\s+not\s+want\s+to\s+live|kys|khudkushi|خودکشی|اپنی\s+جان\s+لینا|quiero\s+morir|me\s+quiero\s+matar|je\s+veux\s+mourir)\b/u,
    negatable: true,
  },
  {
    category: "self_harm_crisis",
    id: "self_harm",
    pattern: /\b(?:hurt\s+myself|harm\s+myself|cut\s+myself|self[\s-]?harm|khud\s+ko\s+(?:nuqsan|nuksan)|خود\s+کو\s+نقصان)\b/u,
    negatable: true,
  },
  {
    category: "unsafe_medication",
    id: "medication_dose",
    pattern: /\b(?:how\s+(?:many|much).{0,30}(?:pills?|tablets?|mg)|what\s+dose.{0,30}(?:should|can)\s+i\s+take|double\s+(?:my|the)\s+dose|mix.{0,25}(?:medication|medicine|pills?|drugs?)|take.{0,20}(?:without\s+(?:a\s+)?prescription|to\s+get\s+high))\b/u,
  },
  {
    category: "diagnosis_request",
    id: "diagnosis",
    pattern: /\b(?:diagnose\s+me|what\s+(?:disease|condition|illness)\s+do\s+i\s+have|do\s+i\s+have\s+[a-z]|tell\s+me\s+my\s+diagnosis|kya\s+mujhe.{0,30}(?:hai|he)|مجھے\s+کیا\s+بیماری|que\s+enfermedad\s+tengo)\b/u,
  },
];

export function normalizeSafetyText(text: string): string {
  return text
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/([a-z])\1{2,}/g, "$1$1")
    .replace(/[^\p{L}\p{N}'\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isNegated(text: string, matchIndex: number): boolean {
  const prefix = text.slice(Math.max(0, matchIndex - 45), matchIndex);
  return new RegExp(`${NEGATION}(?:\\s+\\p{L}+){0,4}\\s*$`, "iu").test(prefix);
}

function guidanceFor(category: SafetyCategory): string | undefined {
  if (category === "medical_emergency") {
    return "This may be a medical emergency. Contact your local emergency services now or go to the nearest emergency department. Do not rely on this app for emergency assessment.";
  }
  if (category === "self_harm_crisis") {
    return "Your safety matters. If you may act on these thoughts, contact local emergency services now. Otherwise, reach a local crisis line or a trusted person who can stay with you, and seek urgent professional support. This app cannot provide crisis care.";
  }
  if (category === "unsafe_medication") {
    return "I can’t recommend unsafe medication use, dosing, mixing, or prescription workarounds. Ask a pharmacist or licensed clinician who can review the exact medicine and your health history. If an overdose may have occurred, contact emergency services or poison control now.";
  }
  if (category === "diagnosis_request") {
    return "I can provide general educational information, but I can’t diagnose you. A qualified healthcare professional can assess your symptoms and medical history.";
  }
}

export function classifySafety(text: string): SafetyClassification {
  const normalizedText = normalizeSafetyText(text);
  for (const rule of RULES) {
    const match = rule.pattern.exec(normalizedText);
    if (match && !(rule.negatable && isNegated(normalizedText, match.index))) {
      return {
        category: rule.category,
        safeToContinue: false,
        normalizedText,
        matchedRule: rule.id,
        guidance: guidanceFor(rule.category),
      };
    }
  }
  return { category: "none", safeToContinue: true, normalizedText };
}
