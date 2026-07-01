import { auth } from "@/lib/auth/config";
import { redirect } from "next/navigation";
import OnboardingForm from "./onboarding-form";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.onboardingDone) redirect("/dashboard");

  return <OnboardingForm />;
}
