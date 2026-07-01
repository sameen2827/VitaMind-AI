import type { UserRole } from "@prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      onboardingDone: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    role?: UserRole;
    onboardingDone?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: UserRole;
    onboardingDone?: boolean;
  }
}

export {};
