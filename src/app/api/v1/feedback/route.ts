import { withApiRoute } from "@/lib/api/route";
import { feedbackSchema } from "@/lib/contracts/commercial-social";
import { prisma } from "@/lib/db/prisma";

export const POST = withApiRoute(
  {
    schema: feedbackSchema,
    maxBodyBytes: 4 * 1024,
    rateLimit: { feature: "feedback", limit: 5, windowMs: 60_000 },
  },
  async ({ userId }, data) => prisma.feedback.create({
    data: {
      userId,
      category: data.category,
      rating: data.rating,
      message: data.message,
    },
    select: { id: true, status: true, createdAt: true },
  }),
);
