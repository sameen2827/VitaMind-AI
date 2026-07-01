import { auth } from "@/lib/auth/config";
import { redirect } from "next/navigation";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { DashboardSidebar } from "@/components/layout/dashboard-sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { MedicalDisclaimerStrip } from "@/components/shared/disclaimer";
import { safeDbQuery } from "@/lib/db/safe-query";
import { getNotifications, getUnreadNotificationCount } from "@/server/services/gamification.service";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) redirect("/login");
  if (!session.user.onboardingDone) redirect("/onboarding");

  const [notifications, unreadCount] = await Promise.all([
    safeDbQuery("notifications", () => getNotifications(session.user.id, 8), []),
    safeDbQuery("unread-notifications", () => getUnreadNotificationCount(session.user.id), 0),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-mesh">
      <MedicalDisclaimerStrip />
      <div className="flex flex-1">
        <div className="sticky top-0 hidden h-screen lg:block">
          <DashboardSidebar userName={session.user.name} userEmail={session.user.email} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <DashboardHeader
            userName={session.user.name}
            notifications={notifications.map((n) => ({
              ...n,
              createdAt: n.createdAt.toISOString(),
            }))}
            unreadCount={unreadCount}
          />
          <main className="flex-1 overflow-auto px-4 py-6 sm:px-6 lg:pb-6 pb-24">
            {children}
          </main>
        </div>
      </div>
      <MobileNav />
    </div>
  );
}
