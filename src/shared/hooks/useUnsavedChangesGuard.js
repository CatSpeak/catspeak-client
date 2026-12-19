import { useCallback, useEffect, useRef, useState } from "react"

export const DEFAULT_UNSAVED_MESSAGE =
  "Bạn có thay đổi chưa lưu. Nếu rời khỏi trang, các thay đổi sẽ bị mất."

const resolveMessage = (message) =>
  typeof message === "string" && message.trim().length > 0
    ? message
    : DEFAULT_UNSAVED_MESSAGE

/**
 * Warn before leaving a long form with unsaved changes.
 *
 * - Registers a `beforeunload` handler while `isDirty` is true.
 * - Exposes `confirmLeave(action)` for Cancel/Back buttons. When dirty it asks
 *   for confirmation and only runs `action` if the user accepts.
 *
 * `isDirty` should be false for pristine forms so the browser prompt does not
 * appear on a blank create form.
 */
export const useUnsavedChangesGuard = (
  isDirty,
  { enabled = true, message } = {},
) => {
  const messageRef = useRef(message)
  useEffect(() => {
    messageRef.current = message
  }, [message])

  const dirty = Boolean(isDirty) && enabled

  useEffect(() => {
    if (!dirty || typeof window === "undefined") return undefined

    const handleBeforeUnload = (event) => {
      const text = resolveMessage(messageRef.current)
      event.preventDefault()
      // Legacy browsers require a non-empty returnValue to show the prompt.
      event.returnValue = text
      return text
    }

    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [dirty])

  const confirmLeave = useCallback(
    (action, options = {}) => {
      if (!dirty) {
        if (typeof action === "function") action()
        return true
      }

      const text = resolveMessage(options.message || messageRef.current)
      const accepted = typeof window === "undefined" || typeof window.confirm !== "function"
        ? true
        : window.confirm(text)

      if (accepted && typeof action === "function") action()
      return accepted
    },
    [dirty],
  )

  return { isDirty: dirty, confirmLeave }
}

/**
 * Tracks whether a serialised form snapshot differs from its pristine baseline.
 *
 * The baseline is captured once `ready` is true, which lets edit forms wait for
 * their async hydration before the dirty check starts. `resetKey` starts a new
 * baseline (for example when switching between different edit records).
 */
export const useFormDirtyState = (
  snapshot,
  { enabled = true, ready = true, resetKey } = {},
) => {
  const value = typeof snapshot === "string" ? snapshot : JSON.stringify(snapshot ?? null)
  const [baseline, setBaseline] = useState(null)
  const resetKeyRef = useRef(undefined)

  useEffect(() => {
    if (!enabled || !ready) return
    if (resetKeyRef.current !== resetKey) {
      resetKeyRef.current = resetKey
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBaseline(value)
      return
    }
    setBaseline((previous) => (previous === null ? value : previous))
  }, [enabled, ready, resetKey, value])

  if (!enabled || !ready || baseline === null) return false
  return baseline !== value
}

export default useUnsavedChangesGuard
