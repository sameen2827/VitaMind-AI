import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { getWellnessExpansion, wellnessCommands } from "@/application/wellness-expansion";

export async function GET() {
  try {
    const session = await requireAuth();
    return NextResponse.json(await getWellnessExpansion(session.user.id));
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAuth();
    const body = await request.json() as { command?: string; payload?: unknown };
    const commands: Record<string, (userId: string, payload: unknown) => Promise<unknown>> = {
      "habit.create": wellnessCommands.createHabit,
      "habit.complete": wellnessCommands.completeHabit,
      "goal.create": wellnessCommands.createGoal,
      "goal.progress": wellnessCommands.recordGoalProgress,
      "body.measure": wellnessCommands.recordBodyComposition,
      "notifications.preferences": wellnessCommands.saveNotificationPreferences,
    };
    const command = body.command ? commands[body.command] : undefined;
    if (!command) return NextResponse.json({ error: "Unknown command" }, { status: 400 });
    return NextResponse.json(await command(session.user.id, body.payload), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Request failed" },
      { status: error instanceof Error && error.message === "Unauthorized" ? 401 : 400 },
    );
  }
}
