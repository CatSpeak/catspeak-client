const PENDING_VOUCHER_INTENT_KEY = "catspeak:pending-voucher-intent"
export const PENDING_VOUCHER_INTENT_TTL_MS = 30 * 60 * 1000
const DEFAULT_SOURCE_PATH = "/workspace/points-and-offers"
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/
const VALID_SOURCE_PATH_RE = /^\/workspace\/points-and-offers(?:$|\/|\?|#)/

function isValidTemplateId(templateId) {
  const num = Number(templateId)
  return Number.isInteger(num) && num > 0
}

function isValidSourcePath(sourcePath) {
  if (typeof sourcePath !== "string" || sourcePath.length === 0) return false
  if (CONTROL_CHARS_RE.test(sourcePath)) return false
  if (
    sourcePath.includes("//") ||
    sourcePath.includes("/\\") ||
    sourcePath.includes("\\")
  ) {
    return false
  }
  return VALID_SOURCE_PATH_RE.test(sourcePath)
}

export function clearPendingVoucherIntent() {
  try {
    if (typeof sessionStorage === "undefined") return
    sessionStorage.removeItem(PENDING_VOUCHER_INTENT_KEY)
  } catch {
    // ignore storage errors
  }
}

export function savePendingVoucherIntent({
  templateId,
  sourcePath = DEFAULT_SOURCE_PATH,
  voucherTitle = "",
} = {}) {
  const normalizedId = Number(templateId)
  if (!isValidTemplateId(normalizedId)) return
  const resolvedSourcePath =
    sourcePath === undefined || sourcePath === null
      ? DEFAULT_SOURCE_PATH
      : sourcePath
  if (!isValidSourcePath(resolvedSourcePath)) return

  try {
    if (typeof sessionStorage === "undefined") return
    sessionStorage.setItem(
      PENDING_VOUCHER_INTENT_KEY,
      JSON.stringify({
        templateId: normalizedId,
        sourcePath: resolvedSourcePath,
        voucherTitle: typeof voucherTitle === "string" ? voucherTitle : "",
        savedAt: Date.now(),
      }),
    )
  } catch {
    // ignore storage errors
  }
}

export function readPendingVoucherIntent() {
  try {
    if (typeof sessionStorage === "undefined") return null
    const raw = sessionStorage.getItem(PENDING_VOUCHER_INTENT_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") {
      clearPendingVoucherIntent()
      return null
    }

    const templateId = Number(parsed.templateId)
    const savedAt = Number(parsed.savedAt)
    const isExpired =
      !Number.isFinite(savedAt) ||
      Date.now() - savedAt > PENDING_VOUCHER_INTENT_TTL_MS

    if (
      !isValidTemplateId(templateId) ||
      !isValidSourcePath(parsed.sourcePath) ||
      isExpired
    ) {
      clearPendingVoucherIntent()
      return null
    }

    return {
      templateId,
      sourcePath: parsed.sourcePath,
      voucherTitle:
        typeof parsed.voucherTitle === "string" ? parsed.voucherTitle : "",
      savedAt,
    }
  } catch {
    clearPendingVoucherIntent()
    return null
  }
}
