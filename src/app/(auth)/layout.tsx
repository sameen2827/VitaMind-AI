import { auth } from "@/lib/auth/config";
import { redirect } from "next/navigation";
import { Activity } from "lucide-react";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (session?.user?.onboardingDone) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-mesh p-4">
      <div className="mb-8 flex items-center gap-2">
        <Activity className="size-8 text-primary" />
        <span className="text-2xl font-bold">VitaMind AI</span>
      </div>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
