"use client";

import { useState, useTransition } from "react";
import { completeHabitAction, generatePredictionAction, redeemRewardAction } from "@/server/actions/wellness-expansion";
import { Button } from "@/components/ui/button";

function CommandButton({ label, run, disabled }: { label: string; run: () => Promise<{ error?: string }>; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  return (
    <div>
      <Button disabled={pending || disabled} onClick={() => start(async () => {
        const result = await run();
        setMessage(result.error ?? "Done.");
      })}>{pending ? "Saving…" : label}</Button>
      <span className="ml-2 text-xs text-muted-foreground" aria-live="polite">{message}</span>
    </div>
  );
}

export const CompleteHabitButton = ({ habitId }: { habitId: string }) =>
  <CommandButton label="Complete now" run={() => completeHabitAction(habitId)} />;

export const GeneratePredictionButton = () =>
  <CommandButton label="Generate insight" run={generatePredictionAction} />;

export const RedeemRewardButton = ({ rewardId, disabled }: { rewardId: string; disabled?: boolean }) =>
  <CommandButton label="Redeem" disabled={disabled} run={() => redeemRewardAction(rewardId)} />;
