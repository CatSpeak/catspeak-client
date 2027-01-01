export const LOW_POWER_CONSECUTIVE_SAMPLES = 3

/**
 * Returns the long-task time ratio as a percentage (0..100, rounded to 2
 * decimals), or null when the inputs are missing/non-finite or the sample
 * window is not positive.
 */
export function computeLongTaskTimeRatio(longTaskTimeMs, sampleWindowMs) {
  if (
    typeof longTaskTimeMs !== "number" ||
    !Number.isFinite(longTaskTimeMs) ||
    typeof sampleWindowMs !== "number" ||
    !Number.isFinite(sampleWindowMs) ||
    sampleWindowMs <= 0
  ) {
    return null
  }
  const ratio = (longTaskTimeMs / sampleWindowMs) * 100
  return Math.round(Math.min(100, Math.max(0, ratio)) * 100) / 100
}

export function isOverloadedTelemetrySample(sample) {
  if (!sample || typeof sample !== "object") return false
  if (typeof sample.qLimitCpuMs === "number" && sample.qLimitCpuMs > 3000) {
    return true
  }
  if (
    typeof sample.decodeMsPerFrame === "number" &&
    sample.decodeMsPerFrame > 20
  ) {
    return true
  }
  if (
    typeof sample.uiFps === "number" &&
    sample.uiFps > 0 &&
    sample.uiFps < 20
  ) {
    return true
  }
  const longTaskTimeRatio =
    typeof sample.longTaskTimeRatio === "number"
      ? sample.longTaskTimeRatio
      : computeLongTaskTimeRatio(sample.longTaskTimeMs, sample.sampleWindowMs)
  return longTaskTimeRatio !== null && longTaskTimeRatio > 20
}

export function createLowPowerOverloadTracker() {
  let count = 0
  return {
    record(sample) {
      if (isOverloadedTelemetrySample(sample)) {
        count += 1
      } else {
        count = 0
      }
      return { count, triggered: count >= LOW_POWER_CONSECUTIVE_SAMPLES }
    },
    reset() {
      count = 0
    },
  }
}

export const ADR_0026_BUDGETS = {
  standard: {
    audioConcealmentRatio: 1.0,
    droppedVideoFrameRatio: 2.0,
    encodeMsPerFrame: 16,
    decodeMsPerFrame: 12,
    inpMs: 100,
    uiFpsMin: 50,
    maxLongTaskMs: 150,
    longTaskTimeRatio: 5.0,
    jsHeapPeakMb: 450,
  },
  low: {
    audioConcealmentRatio: 1.5,
    droppedVideoFrameRatio: 5.0,
    encodeMsPerFrame: 25,
    decodeMsPerFrame: 20,
    inpMs: 200,
    uiFpsMin: 30,
    maxLongTaskMs: 250,
    longTaskTimeRatio: 10.0,
    jsHeapPeakMb: 250,
  },
}

export function evaluatePerfBudgets(stats, tierOverride = null) {
  const source = stats && typeof stats === "object" ? stats : {}
  const requestedTier = tierOverride ?? source.deviceTier
  const resolvedTier = requestedTier === "low" ? "low" : "standard"
  const isLowTier = resolvedTier === "low"
  const budget = ADR_0026_BUDGETS[resolvedTier]

  const longTaskTimeRatio =
    typeof source.longTaskTimeRatio === "number"
      ? source.longTaskTimeRatio
      : computeLongTaskTimeRatio(source.longTaskTimeMs, source.sampleWindowMs)

  const definitions = [
    ["audioConcealmentRatio", source.audioConcealmentRatio, budget.audioConcealmentRatio, "<", "%"],
    ["droppedVideoFrameRatio", source.droppedVideoFrameRatio, budget.droppedVideoFrameRatio, "<", "%"],
    ["encodeMsPerFrame", source.encodeMsPerFrame, budget.encodeMsPerFrame, "<=", "ms"],
    ["decodeMsPerFrame", source.decodeMsPerFrame, budget.decodeMsPerFrame, "<=", "ms"],
    ["inpMs", source.inpMs, budget.inpMs, "<=", "ms"],
    ["uiFps", source.uiFps, budget.uiFpsMin, ">=", "fps"],
    ["maxLongTaskMs", source.maxLongTaskMs, budget.maxLongTaskMs, "<=", "ms"],
    ["longTaskTimeRatio", longTaskTimeRatio, budget.longTaskTimeRatio, "<", "%"],
    ["jsHeapMb", source.jsHeapMb ?? source.jsHeapPeakMb, budget.jsHeapPeakMb, "<", "MB"],
  ]

  const metrics = definitions.map(([key, rawValue, limit, op, unit]) => {
    const isMeasured =
      typeof rawValue === "number" && Number.isFinite(rawValue)
    let status = "na"
    if (isMeasured) {
      if (op === "<") status = rawValue < limit ? "pass" : "fail"
      else if (op === "<=") status = rawValue <= limit ? "pass" : "fail"
      else status = rawValue >= limit ? "pass" : "fail"
    }
    return {
      key,
      value: isMeasured ? rawValue : null,
      budget: limit,
      op,
      unit,
      status,
    }
  })

  return { tier: resolvedTier, isLowTier, metrics }
}
