/**
 * Per-participant volume settings persisted across video calls in localStorage.
 *
 * Allows a user to adjust another participant's volume in any call, and have
 * that customized volume automatically remembered and applied in all future calls
 * with that same participant.
 */

const PREFIX = "catspeak_participant_volumes"

// LiveKit's RemoteParticipant.setVolume() only touches the microphone source
// unless a source is passed explicitly, and screen-share audio is a separate
// source. A saved participant volume therefore has to be applied to both.
const AUDIO_SOURCES = ["microphone", "screen_share_audio"]

const getDefaultStorage = () => {
  if (typeof window === "undefined") return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * Extracts accountId and identity from a LiveKit participant.
 */
export const getParticipantIdentifier = (participant) => {
  if (!participant) return { accountId: null, identity: null }

  let meta = participant.metadata
  if (typeof meta === "string") {
    try {
      meta = JSON.parse(meta)
    } catch {
      meta = {}
    }
  }

  const rawAccountId = meta?.accountId ?? participant?.accountId
  const accountId =
    rawAccountId != null && String(rawAccountId).trim() !== ""
      ? String(rawAccountId).trim()
      : null

  const rawIdentity = participant?.identity
  const identity =
    rawIdentity != null && String(rawIdentity).trim() !== ""
      ? String(rawIdentity).trim()
      : null

  return { accountId, identity }
}

export const getVolumeStorageKey = (myAccountId) => {
  const scope =
    myAccountId != null && String(myAccountId).trim() !== ""
      ? String(myAccountId).trim()
      : "global"
  return `${PREFIX}_${scope}`
}

const safeParseMap = (raw) => {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

/**
 * Reads a saved volume for a participant (0 to 1), or null if not stored.
 */
export const getSavedParticipantVolume = (
  participant,
  myAccountId = null,
  { storage = getDefaultStorage() } = {},
) => {
  if (!participant || participant.isLocal || !storage) return null

  const { accountId, identity } = getParticipantIdentifier(participant)
  if (!accountId && !identity) return null

  const keysToCheck = [
    getVolumeStorageKey(myAccountId),
    `${PREFIX}_global`,
    PREFIX,
  ]

  for (const key of keysToCheck) {
    const raw = storage.getItem(key)
    if (raw) {
      const map = safeParseMap(raw)
      const targetVal =
        (accountId && map[accountId] !== undefined ? map[accountId] : null) ??
        (identity && map[identity] !== undefined ? map[identity] : null)

      if (typeof targetVal === "number" && !isNaN(targetVal)) {
        return Math.max(0, Math.min(1, targetVal))
      }
    }
  }

  return null
}

/**
 * Persists a customized volume (0 to 1) for a participant.
 */
export const saveParticipantVolume = (
  participant,
  volume,
  myAccountId = null,
  { storage = getDefaultStorage() } = {},
) => {
  if (!participant || participant.isLocal || !storage) return

  const { accountId, identity } = getParticipantIdentifier(participant)
  if (!accountId && !identity) return

  const numVol = Number(volume)
  if (isNaN(numVol)) return
  const clamped = Math.max(0, Math.min(1, numVol))

  const key = getVolumeStorageKey(myAccountId)
  try {
    const map = safeParseMap(storage.getItem(key))

    if (accountId) {
      map[accountId] = clamped
    }
    if (identity) {
      map[identity] = clamped
    }

    storage.setItem(key, JSON.stringify(map))

    // Mirror into the account-agnostic map so the pure
    // applyStoredParticipantVolume(participant, track) helper (called from the
    // room-level TrackSubscribed listener without a user scope) can restore it.
    if (key !== `${PREFIX}_global`) {
      const globalMap = safeParseMap(storage.getItem(`${PREFIX}_global`))
      if (accountId) {
        globalMap[accountId] = clamped
      }
      if (identity) {
        globalMap[identity] = clamped
      }
      storage.setItem(`${PREFIX}_global`, JSON.stringify(globalMap))
    }
  } catch (err) {
    console.error("Failed to save participant volume to localStorage:", err)
  }
}

/**
 * Applies a volume (0 → 1) to every remote audio output of a participant:
 * microphone AND screen-share audio, plus all attached <audio> elements.
 * Returns the applied volume, or null when it cannot be applied.
 */
export const applyParticipantVolume = (participant, volume) => {
  if (!participant || participant.isLocal) return null

  const num = Number(volume)
  if (isNaN(num)) return null
  const clamped = Math.max(0, Math.min(1, num))

  if (typeof participant.setVolume === "function") {
    for (const source of AUDIO_SOURCES) {
      try {
        participant.setVolume(clamped, source)
      } catch {
        // Older LiveKit builds ignore the source argument; the default
        // (microphone) call below still applies.
      }
    }
  }

  // Cover already-subscribed remote audio tracks (RemoteAudioTrack.setVolume
  // updates every attached audio element, not just the track object).
  const publications = participant.audioTrackPublications
  if (publications && typeof publications.forEach === "function") {
    publications.forEach((publication) => {
      const track = publication?.track
      if (track && (track.kind == null || track.kind === "audio")) {
        try {
          track.setVolume?.(clamped)
        } catch {
          // Track tore down between read and call.
        }
      }
    })
  }

  return clamped
}

/**
 * Pure helper (no React state) that applies a participant's persisted volume
 * to their audio. Exported for the single room-level
 * `lkRoom.on(RoomEvent.TrackSubscribed, ...)` listener in useRoomLifecycle
 * (W3-FE-Perf), because ParticipantActionPopover unmounts when closed and
 * cannot re-apply volume to newly subscribed tracks itself.
 *
 * @param {object} participant - LiveKit remote participant
 * @param {object|null} track - the newly subscribed RemoteAudioTrack (optional)
 * @param {string|number|null} myAccountId - preference scope
 * @returns {number|null} applied volume, or null when nothing is saved
 */
export const applyStoredParticipantVolume = (
  participant,
  track = null,
  myAccountId = null,
  { storage = getDefaultStorage() } = {},
) => {
  if (!participant || participant.isLocal) return null

  const saved = getSavedParticipantVolume(participant, myAccountId, { storage })
  if (typeof saved !== "number" || isNaN(saved)) return null

  applyParticipantVolume(participant, saved)

  if (track && (track.kind == null || track.kind === "audio")) {
    try {
      track.setVolume?.(saved)
    } catch {
      // Track tore down between subscribe and call.
    }
  }

  return saved
}

/**
 * Retrieves and immediately applies any saved volume to the participant.
 */
export const applySavedParticipantVolume = (
  participant,
  myAccountId = null,
  { storage = getDefaultStorage() } = {},
) => {
  if (!participant || participant.isLocal) return null

  const saved = getSavedParticipantVolume(participant, myAccountId, { storage })
  if (typeof saved === "number" && !isNaN(saved)) {
    applyParticipantVolume(participant, saved)
    return saved
  }

  return null
}
