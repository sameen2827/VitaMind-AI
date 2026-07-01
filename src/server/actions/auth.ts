"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { signIn } from "@/lib/auth/config";
import { AuthError } from "next-auth";
import { isDbConnectionError } from "@/lib/db/connection";

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  acceptTerms: z.literal(true),
});

export type AuthActionState = {
  error?: string;
  success?: boolean;
};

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

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });
  if (existing) {
    return { error: "An account with this email already exists." };
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);

  try {
    await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        preferences: { create: {} },
        consentRecords: {
          create: [
            { type: "TERMS", version: "1.0" },
            { type: "MEDICAL_DISCLAIMER", version: "1.0" },
          ],
        },
      },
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
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "Email and password are required." };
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
