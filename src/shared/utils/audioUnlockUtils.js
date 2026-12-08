/**
 * Single shared WebAudio AudioContext for the whole app.
 *
 * Holding one context avoids the browser's per-context voice/CPU cost and keeps
 * the unlock gesture valid across the waiting room, the in-call processors and
 * the microphone level meters. `unlockAudioContext` is called on a direct user
 * gesture (touch / click), which iOS Safari requires before WebAudio and WebRTC
 * playback are allowed.
 */
let sharedAudioContext = null

/**
 * Lazily creates (or returns) the shared AudioContext. Returns null when the
 * browser has no WebAudio implementation (e.g. non-DOM test environments).
 */
export const getSharedAudioContext = () => {
  try {
    const AudioCtx =
      typeof window !== "undefined"
        ? window.AudioContext || window.webkitAudioContext
        : null
    if (!AudioCtx) return null
    // Never revive a context the room teardown already closed — a closed
    // context cannot be resumed, so build a fresh one instead.
    if (
      !sharedAudioContext ||
      sharedAudioContext.state === "closed" ||
      sharedAudioContext.__catspeakClosed === true
    ) {
      sharedAudioContext = new AudioCtx()
    }
    return sharedAudioContext
  } catch (err) {
    console.warn("[audioUnlockUtils] AudioContext creation warning:", err)
    return null
  }
}

export const unlockAudioContext = () => {
  try {
    const ctx = getSharedAudioContext()
    if (!ctx) return
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {})
    }
  } catch (err) {
    console.warn("[audioUnlockUtils] AudioContext unlock warning:", err)
  }
}

/**
 * Suspends the shared context without destroying it. Called on room teardown so
 * the audio thread stops working while the user is outside a call, but the
 * context can still be resumed cheaply on the next join.
 */
export const suspendSharedAudioContext = () => {
  const ctx = sharedAudioContext
  if (!ctx) return
  if (ctx.state === "running" && typeof ctx.suspend === "function") {
    try {
      Promise.resolve(ctx.suspend()).catch(() => {})
    } catch {
      /* context already tearing down */
    }
  }
}

/**
 * Fully closes and forgets the shared context. Safe to call multiple times.
 */
export const closeSharedAudioContext = () => {
  const ctx = sharedAudioContext
  sharedAudioContext = null
  if (!ctx) return
  if (typeof ctx.close === "function" && ctx.state !== "closed") {
    try {
      ctx.__catspeakClosed = true
      Promise.resolve(ctx.close()).catch(() => {})
    } catch {
      /* already closed */
    }
  }
}
