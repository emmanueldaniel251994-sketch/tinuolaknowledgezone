// Shared, side-effect-free release policies: tested with Deno before deployment.
export function studentAIEnabled(value: string | undefined): boolean {
  return value === "true";
}

export function trustedInferenceEndpoint(raw: string | undefined, host: string | undefined): URL | null {
  if (!raw || !host || !/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(host)) return null;
  // Reject IP literals to prevent mistaking a network service for the reviewed hostname.
  if (/^[0-9.]+$/.test(host) || host.endsWith(".local") ||
      host === "localhost" || host.endsWith(".localhost") ||
      host === "0.0.0.0") return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.hostname !== host ||
        url.port !== "" || url.pathname !== "/infer" ||
        url.username || url.password || url.search || url.hash) return null;
    return url;
  } catch {
    return null;
  }
}

export function quotaErrorResponse(message: string | undefined): { error: string; status: number } {
  if (message?.includes("Daily Tambo Study Partner limit"))
    return { error: "Daily TKZ question limit reached", status: 429 };
  if (message?.includes("Tutor access denied"))
    return { error: "Course permission has changed. Please contact your instructor.", status: 403 };
  return { error: "Student usage reservation is temporarily unavailable", status: 503 };
}
