import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { MEDICAL_DISCLAIMER } from "@/lib/constants";

export function MedicalDisclaimerStrip() {
  return (
    <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-900 sm:px-4 sm:py-2">
      <div className="mx-auto flex max-w-7xl items-center gap-2 text-xs sm:text-sm">
        <AlertTriangle className="size-4 shrink-0" />
        <p className="min-w-0 flex-1">
          <span className="sm:hidden">
            Educational wellness guidance only — not medical advice.
          </span>
          <span className="hidden sm:inline">{MEDICAL_DISCLAIMER}</span>
        </p>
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
