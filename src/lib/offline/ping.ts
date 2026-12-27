/**
 * Connectivity probe shared by the offline banner and the in-app offline
 * screen. Mirrors the probe in `public/offline.html`.
 */
export const OFFLINE_PING_PATH = "/api/offline/ping";
export const OFFLINE_PROBE_INTERVAL_MS = 4000;
export const OFFLINE_PROBE_TIMEOUT_MS = 5000;

/** True only when ScalDive itself answers — a captive portal does not count. */
export async function pingScalDive(options?: {
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<boolean> {
  if (options?.signal?.aborted) return false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? OFFLINE_PROBE_TIMEOUT_MS);
  const abort = () => controller.abort();
  options?.signal?.addEventListener("abort", abort);

  try {
    const response = await fetch(`${OFFLINE_PING_PATH}?t=${Date.now()}`, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
    options?.signal?.removeEventListener("abort", abort);
  }
}
