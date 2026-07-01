import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { MEDICAL_DISCLAIMER } from "@/lib/constants";

export function MedicalDisclaimerStrip() {
  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
      <div className="mx-auto flex max-w-7xl items-center gap-2">
        <AlertTriangle className="size-4 shrink-0" />
        <p className="flex-1">{MEDICAL_DISCLAIMER}</p>
        <Link
          href="/legal/medical-disclaimer"
          className="shrink-0 font-medium underline underline-offset-2"
        >
          Learn more
        </Link>
      </div>
    </div>
  );
}
