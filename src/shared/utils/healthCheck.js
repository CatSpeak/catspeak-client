const HEALTH_CHECK_TIMEOUT_MS = 4000

/**
 * Checks if the API server is reachable and running.
 * This polls the GET /api/health endpoint.
 *
 * Every probe is bounded by an AbortController so a hung TCP connection can
 * never leave the app waiting forever (RC-02). The timer is always cleared.
 *
 * @returns {Promise<boolean>} True if the server is reachable (Status 200, 503 health response, etc.).
 *                             False if the server is down or unreachable (network error, 502/504 gateway timeout, timeout).
 */
export async function checkIsServerHealthy(retries = 2, delayMs = 1000) {
  const baseUrl = import.meta.env.VITE_API_BASE_URL || "/api"
  const normalizedBaseUrl = baseUrl.endsWith("/")
    ? baseUrl.slice(0, -1)
    : baseUrl

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController()
    const timeoutId = setTimeout(
      () => controller.abort(),
      HEALTH_CHECK_TIMEOUT_MS,
    )

    try {
      const response = await fetch(`${normalizedBaseUrl}/health`, {
        signal: controller.signal,
      })

      // If server responded with 200-499 or 503 (ASP.NET Health Checks return 503 when probes are unhealthy/degraded while server is online),
      // the server is reachable and active.
      if (
        response.ok ||
        response.status === 503 ||
        (response.status >= 200 && response.status < 500)
      ) {
        try {
          const data = await response.json()
          if (
            data &&
            (data.status === "Healthy" ||
              data.status === "Degraded" ||
              data.status === "Unhealthy")
          ) {
            return true
          }
        } catch {
          // If response body is not JSON or custom structure, HTTP status still proves server is reachable
          return true
        }
        return true
      }
    } catch {
      // Network error, CORS error, aborted probe, or server unreachable
    } finally {
      clearTimeout(timeoutId)
    }

    if (attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
  }

  return false
}
