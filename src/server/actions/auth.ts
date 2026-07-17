"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { signIn } from "@/lib/auth/config";
import { AuthError } from "next-auth";
import { isDbConnectionError } from "@/lib/db/connection";
import { checkRateLimits } from "@/lib/security/rate-limit";
import { createHash } from "node:crypto";
import {
  registerUser,
  userEmailExists,
} from "@/application/use-cases/account-commands";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(320),
  password: z.string().min(8).max(128),
  acceptTerms: z.literal(true),
});

export type AuthActionState = {
  error?: string;
  success?: boolean;
};

async function isAuthRateLimited(feature: string, email: string) {
  const key = createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
  const result = await checkRateLimits({
    feature,
    userId: key,
    policy: { limit: 10, windowMs: 15 * 60_000 },
  });
  return !result.allowed;
}

export async function registerAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    acceptTerms: formData.get("acceptTerms") === "on",
  });

  if (!parsed.success) {
    return { error: "Please fill all fields correctly." };
  }
  if (await isAuthRateLimited("registration", parsed.data.email)) {
    return { error: "Too many attempts. Please wait before trying again." };
  }

  const existing = await userEmailExists(parsed.data.email);
  if (existing) {
    return { error: "An account with this email already exists." };
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);

  try {
    await registerUser({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
    });
  } catch (error) {
    if (isDbConnectionError(error)) {
      return {
        error:
          "Cannot reach the database. Wake your Neon project in the Neon console, then try again.",
      };
    }
    throw error;
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/onboarding",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Account created but sign-in failed. Please log in." };
    }
    throw error;
  }

  return { success: true };
}

export async function loginAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = z.object({
    email: z.string().trim().email().max(320),
    password: z.string().min(8).max(128),
  }).safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Email and password are required." };
  }
  const { email, password } = parsed.data;
  if (await isAuthRateLimited("login", email)) {
    return { error: "Too many attempts. Please wait before trying again." };
  }

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/onboarding",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Invalid email or password." };
    }
    if (isDbConnectionError(error)) {
      return {
        error:
          "Cannot reach the database. Wake your Neon project in the Neon console, check DATABASE_URL in .env, then try again.",
      };
    }
    throw error;
  }

  return { success: true };
}
