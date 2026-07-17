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
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-mesh">
      <MedicalDisclaimerStrip />
      <div className="flex min-h-0 flex-1">
        <div className="hidden h-full shrink-0 lg:block">
          <DashboardSidebar
            userName={session.user.name}
            userEmail={session.user.email}
            userRole={session.user.role}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <DashboardHeader
            userName={session.user.name}
            userEmail={session.user.email}
            userRole={session.user.role}
            notifications={notifications.map((n) => ({
              ...n,
              createdAt: n.createdAt.toISOString(),
            }))}
            unreadCount={unreadCount}
          />
          <main id="main-content" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 pb-24 outline-none sm:px-5 sm:py-5 lg:px-6 lg:py-6 lg:pb-6">
            {children}
          </main>
        </div>
      </div>
      <MobileNav />
    </div>
  );
}
