export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

export async function postJson<T>(
  url: string,
  body: unknown,
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    let data: Record<string, unknown> = {};
    try {
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      return {
        ok: false,
        error: "Server returned an invalid response. Please try again.",
        status: res.status,
      };
    }

    if (!res.ok) {
      const message =
        typeof data.error === "string"
          ? data.error
          : res.status === 401
            ? "Please sign in again to use this feature."
            : `Request failed (${res.status}). Please try again.`;
      return { ok: false, error: message, status: res.status };
    }

    return { ok: true, data: data as T };
  } catch {
    return {
      ok: false,
      error: "Network error. Check your connection and try again.",
      status: 0,
    };
  }
}
