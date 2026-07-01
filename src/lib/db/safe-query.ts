import { isDbConnectionError } from "@/lib/db/connection";

export async function safeDbQuery<T>(
  label: string,
  query: () => Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    return await query();
  } catch (error) {
    if (isDbConnectionError(error)) {
      console.error(`[db] ${label}: database unreachable`);
    } else {
      console.error(`[db] ${label}:`, error);
    }
    return fallback;
  }
}
