const SENSITIVE_KEY = /authorization|cookie|password|secret|token|credential|email|journal|content|notes/i;
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

export type LogContext = {
  requestId?: string;
  traceId?: string;
  userId?: string;
  operation?: string;
};

export function redact(value: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof value === "string") return value.replace(BEARER, "Bearer [REDACTED]");
  if (!value || typeof value !== "object") return value;
  if (seen.has(value)) return "[CIRCULAR]";
  seen.add(value);
  if (Array.isArray(value)) return value.map((item) => redact(item, seen));
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      SENSITIVE_KEY.test(key) ? "[REDACTED]" : redact(item, seen),
    ]),
  );
}

export interface ErrorMonitor {
  capture(error: unknown, context: LogContext): void;
}

export interface Tracer {
  span<T>(name: string, context: LogContext, work: () => Promise<T>): Promise<T>;
}

export interface MetricsSink {
  increment(name: "query.total" | "ai.total" | "queue.total", tags?: Record<string, string>): void;
  timing(name: "query.duration" | "ai.duration" | "queue.duration", milliseconds: number): void;
}

export function createLogger(context: LogContext = {}) {
  const write = (level: "info" | "warn" | "error", event: string, fields?: object) => {
    const output = JSON.stringify(redact({
      timestamp: new Date().toISOString(),
      level,
      event,
      ...context,
      ...fields,
    }));
    (level === "error" ? console.error : level === "warn" ? console.warn : console.info)(output);
  };
  return {
    info: (event: string, fields?: object) => write("info", event, fields),
    warn: (event: string, fields?: object) => write("warn", event, fields),
    error: (event: string, fields?: object) => write("error", event, fields),
  };
}
