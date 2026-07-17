import { CommercialHub } from "@/components/commercial/commercial-hub";
import { getFeatureFlags } from "@/application/commercial/entitlements";

export const metadata = { title: "Multimodal Wellness" };

export default function MultimodalPage() {
  return <CommercialHub flags={getFeatureFlags()} />;
}
