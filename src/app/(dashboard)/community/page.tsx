import { SocialFeed } from "@/components/commercial/social-feed";
import { getFeatureFlags } from "@/application/commercial/entitlements";

export const metadata = { title: "Community" };

export default function CommunityPage() {
  return <SocialFeed enabled={getFeatureFlags().social} />;
}
