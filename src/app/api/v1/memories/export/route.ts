import { NextResponse } from "next/server";
import { withApiRoute } from "@/lib/api/route";
import { aiMemoryService } from "@/application/use-cases/ai-memory";

export const GET = withApiRoute({}, async (context) => {
  const representation = await aiMemoryService.exportForUser(context.userId);
  return NextResponse.json(representation, {
    headers: {
      "content-disposition": 'attachment; filename="vitamind-ai-memories.json"',
      "cache-control": "private, no-store",
    },
  });
});
