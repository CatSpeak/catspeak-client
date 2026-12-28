import { createContext, useContext } from "react"

const EMPTY_SPEAKER_IDS = Object.freeze([])
const EMPTY_CONNECTION_QUALITY = Object.freeze({})

export const EMPTY_UPLINK_STATS = Object.freeze({
  rttMs: null,
  tier: 0,
  uplinkStatus: "good",
  downlinkStatus: "good",
  cpuConstrained: false,
  cameraAutoPaused: false,
  uplinkNotice: false,
  cpuNotice: false,
  dismissCpuNotice: () => {},
  reEnableCamera: async () => {},
  isDownlinkConstrained: false,
  tabHiddenPaused: false,
})

export const EMPTY_CALL_ACTIVITY = Object.freeze({
  activeSpeakerIds: EMPTY_SPEAKER_IDS,
  connectionQualityByIdentity: EMPTY_CONNECTION_QUALITY,
})

export const EMPTY_SESSION_COUNTDOWN = Object.freeze({
  closingRemainingSeconds: null,
})

export const CallUplinkStatsContext = createContext(null)
export const CallActivityContext = createContext(null)
export const SessionCountdownContext = createContext(null)

export const useCallUplinkStats = (fallback = EMPTY_UPLINK_STATS) =>
  useContext(CallUplinkStatsContext) ?? fallback

export const useCallActivity = (fallback = EMPTY_CALL_ACTIVITY) =>
  useContext(CallActivityContext) ?? fallback

export const useActiveSpeakerIds = () =>
  useContext(CallActivityContext)?.activeSpeakerIds ?? EMPTY_SPEAKER_IDS

export const useSessionCountdown = (fallback = EMPTY_SESSION_COUNTDOWN) =>
  useContext(SessionCountdownContext) ?? fallback

export const shallowEqualObjects = (a, b) => {
  if (Object.is(a, b)) return true
  if (a == null || b == null) return false
  if (typeof a !== "object" || typeof b !== "object") return false

  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false

  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false
    const valueA = a[key]
    const valueB = b[key]
    if (Object.is(valueA, valueB)) continue
    if (Array.isArray(valueA) && Array.isArray(valueB)) {
      if (valueA.length !== valueB.length) return false
      let same = true
      for (let i = 0; i < valueA.length; i += 1) {
        if (!Object.is(valueA[i], valueB[i])) {
          same = false
          break
        }
      }
      if (same) continue
    }
    return false
  }
  return true
}

export const areCallActivityEqual = (a, b) => shallowEqualObjects(a, b)
