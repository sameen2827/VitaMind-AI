import { SubscriptionPanel } from "@/components/commercial/subscription-panel";
import { getFeatureFlags } from "@/application/commercial/entitlements";

export const metadata = { title: "Subscription & Usage" };

export default function SubscriptionPage() {
  return <SubscriptionPanel billingEnabled={getFeatureFlags().billing} />;
}
