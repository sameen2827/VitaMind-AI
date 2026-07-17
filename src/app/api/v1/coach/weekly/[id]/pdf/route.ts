import { ApiRouteError, withApiRoute } from "@/lib/api/route";
import { getReflectionArtifact } from "@/server/services/coach-generation.service";

export const GET = withApiRoute(
  {
    rateLimit: { feature: "weekly-reflection-download", limit: 20, windowMs: 60_000 },
    errorMessage: "Weekly reflection PDF could not be downloaded.",
  },
  async (context) => {
    const match = /\/coach\/weekly\/([^/]+)\/pdf\/?$/.exec(
      new URL(context.request.url).pathname,
    );
    if (!match) throw new ApiRouteError(400, "BAD_REQUEST", "Invalid artifact request.");
    const artifact = await getReflectionArtifact(
      context.userId,
      decodeURIComponent(match[1]),
    );
    if (!artifact) throw new ApiRouteError(404, "NOT_FOUND", "Artifact not found.");
    return new Response(artifact.bytes, {
      headers: {
        "Content-Type": artifact.metadata.contentType,
        "Content-Length": String(artifact.metadata.sizeBytes),
        "Content-Disposition": `attachment; filename="${artifact.metadata.fileName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  },
);
