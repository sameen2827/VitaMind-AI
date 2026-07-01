import { MEDICAL_DISCLAIMER } from "@/lib/constants";

export default function MedicalDisclaimerPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Medical Disclaimer</h1>
      <p className="mt-4 text-muted-foreground leading-relaxed">{MEDICAL_DISCLAIMER}</p>
    </div>
  );
}
