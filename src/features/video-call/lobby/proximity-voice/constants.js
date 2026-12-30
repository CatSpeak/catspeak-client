export const LOCATION_TOPIC = "catspeak.lobby.location.v1"
export const FULL_VOLUME_DISTANCE = 2
export const SILENCE_DISTANCE = 6
export const POSE_STALE_MS = 15000
export const MAX_LOCATION_BYTES = 256
export const LOCATION_RATE_LIMIT = 12
export const LOCATION_MODES = Object.freeze(["2d", "3d"])
export const DEFAULT_LOCATION = Object.freeze({ mode: "2d", scene: null })
