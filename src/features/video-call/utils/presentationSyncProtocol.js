/**
 * Presentation sync DataChannel contract (topic: `presentation-sync`).
 *
 * Carries lightweight presentation state transitions (page changes and
 * start/stop) between room participants. Page images and annotations travel
 * over their own channels/HTTP endpoints; this module only validates and
 * encodes the bounded state envelope.
 */

export const PRESENTATION_SYNC_TOPIC = "presentation-sync"
export const PRESENTATION_SYNC_VERSION = 1

/** Hard ceiling for one encoded presentation-sync packet. */
export const MAX_PRESENTATION_SYNC_BYTES = 4096

const PRESENTATION_SYNC_TYPES = new Set(["page-change", "state-changed"])
const PRESENTATION_ID_RE = /^[A-Za-z0-9_-]{1,128}$/
const MAX_PRESENTATION_PAGES = 100

const encoder = new TextEncoder()
const decoder = new TextDecoder()

const isFiniteNumber = (value) =>
  typeof value === "number" && Number.isFinite(value)

/**
 * Build a presentation-sync packet. `type` is `"page-change"` or
 * `"state-changed"` (the latter also represents close with `presentationId:
 * null`).
 */
export const buildPresentationSyncPacket = ({
  type,
  sessionId,
  presentationId = null,
  currentPage = 0,
  pageCount = 0,
  updatedAt = Date.now(),
}) => ({
  v: PRESENTATION_SYNC_VERSION,
  t: type,
  sessionId,
  presentationId: presentationId ?? null,
  currentPage,
  pageCount,
  updatedAt,
})

/** Validate and normalize one raw presentation-sync packet. */
export const validatePresentationSyncPacket = (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  if (raw.v !== PRESENTATION_SYNC_VERSION) return null
  if (!PRESENTATION_SYNC_TYPES.has(raw.t)) return null
  if (!Number.isInteger(raw.sessionId) || raw.sessionId <= 0) return null

  let presentationId = null
  if (raw.presentationId !== null) {
    if (
      typeof raw.presentationId !== "string" ||
      !PRESENTATION_ID_RE.test(raw.presentationId)
    ) {
      return null
    }
    presentationId = raw.presentationId
  } else if (raw.t !== "state-changed") {
    return null
  }

  if (!Number.isInteger(raw.currentPage) || raw.currentPage < 0) return null
  if (
    !Number.isInteger(raw.pageCount) ||
    raw.pageCount < 0 ||
    raw.pageCount > MAX_PRESENTATION_PAGES
  ) {
    return null
  }

  if (raw.updatedAt !== undefined && !isFiniteNumber(raw.updatedAt)) return null

  const packet = {
    v: PRESENTATION_SYNC_VERSION,
    t: raw.t,
    sessionId: raw.sessionId,
    presentationId,
    currentPage: raw.currentPage,
    pageCount: raw.pageCount,
  }
  if (raw.updatedAt !== undefined) packet.updatedAt = raw.updatedAt
  return packet
}

export const encodePresentationSyncPacket = (packet) => {
  const valid = validatePresentationSyncPacket(packet)
  if (!valid) throw new Error("Invalid presentation-sync packet")
  const encoded = encoder.encode(JSON.stringify(valid))
  if (encoded.byteLength > MAX_PRESENTATION_SYNC_BYTES) {
    throw new Error("Presentation-sync packet too large")
  }
  return encoded
}

export const decodePresentationSyncPacket = (payload) => {
  try {
    if (payload == null) return null
    let raw
    if (typeof payload === "string") {
      if (encoder.encode(payload).byteLength > MAX_PRESENTATION_SYNC_BYTES) {
        return null
      }
      raw = JSON.parse(payload)
    } else if (payload instanceof Uint8Array) {
      if (payload.byteLength > MAX_PRESENTATION_SYNC_BYTES) return null
      raw = JSON.parse(decoder.decode(payload))
    } else if (payload instanceof ArrayBuffer) {
      if (payload.byteLength > MAX_PRESENTATION_SYNC_BYTES) return null
      raw = JSON.parse(decoder.decode(new Uint8Array(payload)))
    } else if (ArrayBuffer.isView(payload)) {
      if (payload.byteLength > MAX_PRESENTATION_SYNC_BYTES) return null
      raw = JSON.parse(
        decoder.decode(
          new Uint8Array(
            payload.buffer,
            payload.byteOffset,
            payload.byteLength,
          ),
        ),
      )
    } else if (typeof payload === "object") {
      const encoded = encoder.encode(JSON.stringify(payload))
      if (encoded.byteLength > MAX_PRESENTATION_SYNC_BYTES) return null
      raw = JSON.parse(decoder.decode(encoded))
    } else {
      return null
    }
    return validatePresentationSyncPacket(raw)
  } catch {
    return null
  }
}
