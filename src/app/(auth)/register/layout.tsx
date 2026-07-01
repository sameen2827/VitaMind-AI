import { auth } from "@/lib/auth/config";
import { redirect } from "next/navigation";

export default async function GuestOnlyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (session?.user) {
    redirect(session.user.onboardingDone ? "/dashboard" : "/onboarding");
  }
  return children;
}
