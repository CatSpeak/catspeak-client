const toPositiveInteger = (value) => {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0 ? value : null
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const parsed = Number(value)
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
  }
  return null
}

/**
 * Resolves a canonical positive-integer cath-api room id, rejecting strings
 * like "class-42", zero, negatives, floats, and NaN.
 */
export function resolveNumericRoomId(apiRoomId, fallbackId = null) {
  return toPositiveInteger(apiRoomId) ?? toPositiveInteger(fallbackId)
}
