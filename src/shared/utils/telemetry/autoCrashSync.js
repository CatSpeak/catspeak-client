import { getSmartErrorReportPayload } from "./logFilter"

const PENDING_CRASH_KEY = "pending_auto_bug_report"
const MAX_RETRY_COUNT = 3
// A pending report only describes a recent incident. Replaying older payloads
// (e.g. legacy entries left by a previous build) would spam admins with stale
// alerts, so anything past this window is discarded on flush.
const PENDING_CRASH_TTL_MS = 15 * 60 * 1000

const retainForRetry = (payload) => {
  const retryCount = Number(payload?._retryCount) || 0
  if (retryCount >= MAX_RETRY_COUNT) return
  localStorage.setItem(
    PENDING_CRASH_KEY,
    JSON.stringify({ ...payload, _retryCount: retryCount + 1 }),
  )
}

/**
 * 1. Save auto-detected crash to localStorage with atomic pending lock
 */
export function savePendingAutoCrashReport({ failedUrl = "", status = null } = {}) {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return

    // Only genuine server/proxy failures (HTTP 5xx) are worth an admin report.
    // "FETCH_ERROR" / status 0 is usually the learner's own network dropping
    // (Wi-Fi blip, iOS Safari or Zalo WebView backgrounding the tab), so it
    // must never be queued as a server incident.
    if (!Number.isFinite(status) || status < 500) return

    // Background tabs suspend JS mid-request and surface spurious fetch errors.
    if (typeof document !== "undefined" && document.visibilityState === "hidden")
      return

    // Do not overwrite existing unsent report (atomic lock)
    if (localStorage.getItem(PENDING_CRASH_KEY)) return

    const telemetry = getSmartErrorReportPayload()
    const path = failedUrl || window.location.pathname || "/"

    const payload = {
      title: `Sự cố kết nối máy chủ (${status}) tại ${path}`,
      description: `Sự cố máy chủ không khả dụng hoặc mất kết nối HTTP ${status} từ Backend.`,
      category: "system_auto",
      severity: "high",
      url: window.location.href,
      userAgent: navigator.userAgent,
      deviceInfo: telemetry.deviceInfo,
      networkLogs: telemetry.networkLogs,
      consoleLogs: telemetry.consoleLogs,
      createdAt: Date.now(),
    }

    localStorage.setItem(PENDING_CRASH_KEY, JSON.stringify(payload))
  } catch (err) {
    console.warn("[AutoCrashSync] Không thể lưu pending crash report:", err)
  }
}

/**
 * 2. Flush pending crash report to Backend API once server is alive
 * Only called on App mount (once) or when isServerDown recovers from true -> false
 */
export async function flushPendingAutoCrashReport() {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return

    const pending = localStorage.getItem(PENDING_CRASH_KEY)
    if (!pending) return

    // Immediately remove from localStorage to prevent duplicate submissions
    localStorage.removeItem(PENDING_CRASH_KEY)

    const payload = JSON.parse(pending)

    // Legacy payloads have no createdAt and stale payloads describe incidents
    // that are no longer actionable. Drop both instead of emailing admins a
    // burst of months-old reports.
    const createdAt = Number(payload?.createdAt)
    if (
      !Number.isFinite(createdAt) ||
      Date.now() - createdAt > PENDING_CRASH_TTL_MS
    )
      return

    const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
      /\/+$/,
      "",
    )
    const token = localStorage.getItem("token")
    const headers = {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }

    let res
    try {
      res = await fetch(`${apiBase}/bug-reports`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      })
    } catch {
      // Network failure during submission, retain for a limited retry.
      retainForRetry(payload)
      return
    }

    if (res.ok) {
      console.info(
        "[AutoCrashSync] Đã tự động gửi báo cáo sự cố hệ thống lên Backend thành công.",
      )
      return
    }

    // 4xx (including 404) is permanent: drop the report so it never loops.
    if (res.status >= 400 && res.status < 500) return

    // 5xx is transient: retry a bounded number of times.
    retainForRetry(payload)
  } catch {
    // Malformed pending data: drop it rather than blocking future flushes.
  }
}
