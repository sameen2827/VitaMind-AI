import { notFound } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { getFeatureFlags } from "@/application/commercial/entitlements";
import { AdminConsole } from "@/components/commercial/admin-console";

export const metadata = { title: "Operations Console" };

export default async function AdminPage() {
  const session = await auth();
  const role = session?.user.role;
  if (!getFeatureFlags().adminConsole || !role || !["ADMIN", "SUPPORT", "MODERATOR"].includes(role)) {
    notFound();
  }
  return <AdminConsole />;
}
