import { NextResponse } from "next/server";
import type { z } from "zod";
import { auth } from "@/lib/auth/config";
import type { ApiErrorCode } from "@/lib/api/contracts";
import {
  checkRateLimits,
  getClientIp,
  type RateLimitPolicy,
} from "@/lib/security/rate-limit";
import { createLogger } from "@/lib/observability/logger";

const DEFAULT_MAX_BODY_BYTES = 16 * 1024;

export class ApiRouteError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiRouteError";
  }
}

export interface RequestContext {
  request: Request;
  requestId: string;
  ip: string;
  userId: string;
  role: string;
  startedAt: number;
}

export interface ApiRouteOptions<T> {
  schema?: z.ZodType<T>;
  maxBodyBytes?: number;
  rateLimit?: RateLimitPolicy & { feature: string };
  invalidMessage?: string;
  errorMessage?: string;
}

export function assertSameOrigin(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (
    !origin ||
    origin !== url.origin ||
    (fetchSite && fetchSite !== "same-origin")
  ) {
    throw new ApiRouteError(403, "FORBIDDEN", "Cross-origin request rejected.");
  }
}

function errorResponse(error: ApiRouteError, requestId: string) {
  // Keep legacy `error: string` while adding machine-readable metadata.
  return NextResponse.json(
    { error: error.message, code: error.code, requestId },
    { status: error.status, headers: { "x-request-id": requestId } },
  );
}

export async function parseJsonBody(
  request: Request,
  maxBytes = DEFAULT_MAX_BODY_BYTES,
): Promise<unknown> {
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new ApiRouteError(413, "BAD_REQUEST", "Request body is too large.");
  }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    throw new ApiRouteError(413, "BAD_REQUEST", "Request body is too large.");
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new ApiRouteError(400, "BAD_REQUEST", "Invalid JSON request.");
  }
}

export function withApiRoute<T = undefined>(
  options: ApiRouteOptions<T>,
  handler: (context: RequestContext, data: T) => Promise<Response | object>,
) {
  return async (request: Request): Promise<Response> => {
    const requestId = request.headers.get("x-request-id")?.slice(0, 128) || crypto.randomUUID();
    const startedAt = Date.now();
    try {
      const session = await auth();
      if (!session?.user?.id) {
        throw new ApiRouteError(401, "UNAUTHORIZED", "Unauthorized");
      }
      const context: RequestContext = {
        request,
        requestId,
        ip: getClientIp(request),
        userId: session.user.id,
        role: session.user.role,
        startedAt,
      };
      if (options.rateLimit) {
        const result = await checkRateLimits({
          feature: options.rateLimit.feature,
          ip: context.ip,
          userId: context.userId,
          policy: options.rateLimit,
        });
        if (!result.allowed) {
          throw new ApiRouteError(
            429,
            "RATE_LIMITED",
            "Too many requests. Please try again shortly.",
          );
        }
      }

      let data: T;
      if (options.schema) {
        const body = await parseJsonBody(request, options.maxBodyBytes);
        const parsed = options.schema.safeParse(body);
        if (!parsed.success) {
          throw new ApiRouteError(
            400,
            "VALIDATION_ERROR",
            options.invalidMessage ?? "Invalid request",
          );
        }
        data = parsed.data;
      } else {
        data = undefined as T;
      }

      const response = await handler(context, data);
      if (response instanceof Response) {
        response.headers.set("x-request-id", requestId);
        return response;
      }
      return NextResponse.json(response, {
        headers: { "x-request-id": requestId },
      });
    } catch (error) {
      const routeError =
        error instanceof ApiRouteError
          ? error
          : new ApiRouteError(
              500,
              "INTERNAL_ERROR",
              options.errorMessage ?? "Something went wrong. Please try again.",
            );
      if (!(error instanceof ApiRouteError)) {
        createLogger({ requestId }).error("api_request_failed", {
          path: new URL(request.url).pathname,
          durationMs: Date.now() - startedAt,
          errorName: error instanceof Error ? error.name : "UnknownError",
        });
      }
      return errorResponse(routeError, requestId);
    }
  };
}
