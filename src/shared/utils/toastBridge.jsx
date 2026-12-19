import React from "react"
import { toast as sonnerToast } from "sonner"
import CatSpeakToast from "@/shared/components/ui/toast/CatSpeakToast"

/**
 * Toast Bridge for CatSpeak Client
 *
 * ARCHITECTURAL NOTE FOR FUTURE DEVELOPERS & AI AGENTS:
 * -----------------------------------------------------
 * Do NOT replace this bridge with PrimeReact Toast or legacy react-hot-toast.
 * Vite aliases 'react-hot-toast' to this file (`src/shared/utils/toastBridge.jsx`).
 *
 * All toast calls (standard, promises, custom render functions) are rendered via
 * our custom `CatSpeakToast` component (`src/shared/components/ui/toast/CatSpeakToast.jsx`).
 * Sonner is used strictly as the headless engine for positioning, stacking, and animations.
 */

const normalizeOpts = (opts) => {
  if (!opts || typeof opts !== "object") return {}
  return { ...opts }
}

// RC-11: only forward real Sonner options. CatSpeak-specific keys (`summary`,
// `type`, `title`, `children`, ...) used to be spread blindly into the engine.
const SONNER_OPTION_KEYS = new Set([
  "id",
  "duration",
  "position",
  "dismissible",
  "closeButton",
  "important",
  "className",
  "style",
  "onDismiss",
  "onAutoClose",
  "description",
  "action",
  "cancel",
  "unstyled",
])

const toSonnerOptions = (opts) => {
  const safe = {}
  if (!opts || typeof opts !== "object") return safe
  for (const key of Object.keys(opts)) {
    if (SONNER_OPTION_KEYS.has(key) && opts[key] !== undefined) {
      safe[key] = opts[key]
    }
  }
  return safe
}

// RC-11: SignalR + LiveKit DataPacket (or a double tap) may emit the same
// message within milliseconds. Swallow repeats inside a 700ms window so the
// user never sees the same toast twice.
const DEDUP_WINDOW_MS = 700
const recentToastKeys = new Map()

const pruneDedupKeys = (now) => {
  for (const [key, entry] of recentToastKeys) {
    if (now - entry.at > DEDUP_WINDOW_MS) recentToastKeys.delete(key)
  }
}

const getDedupKey = (parsed) => {
  // An explicit `id` is Sonner's own in-place update contract (loading ->
  // success, shared Kick/Policy ids), so it must always reach the engine.
  if (parsed.options?.id != null && parsed.options.id !== "") return null
  // Custom render functions/elements have no stable text to compare.
  if (parsed.isFunction || parsed.isElement) return null
  const text = String(parsed.title || parsed.description || "").trim()
  if (!text) return null
  return `${parsed.type}|${text}`
}

const parseMessageAndOptions = (messageOrFn, opts = {}, defaultType = "default") => {
  const options = normalizeOpts(opts)

  // Custom function render: toast((t) => <JSX />)
  if (typeof messageOrFn === "function") {
    return {
      isFunction: true,
      renderFn: messageOrFn,
      options,
      type: options.type || defaultType,
    }
  }

  // Custom React element passed directly: toast(<Component />)
  if (React.isValidElement(messageOrFn)) {
    return {
      isElement: true,
      element: messageOrFn,
      options,
      type: options.type || defaultType,
    }
  }

  // Object payload: toast({ summary, detail, action, ... })
  if (typeof messageOrFn === "object" && messageOrFn !== null) {
    const {
      summary,
      detail,
      message,
      description,
      title,
      action,
      cancel,
      icon,
      type,
      ...rest
    } = messageOrFn

    return {
      title: title || summary || message || description || detail || "",
      description: description || detail || options.description,
      action: action || options.action,
      cancel: cancel || options.cancel,
      icon: icon !== undefined ? icon : options.icon,
      type: type || options.type || defaultType,
      options: { ...options, ...rest },
    }
  }

  // Plain string or number
  return {
    title: String(messageOrFn ?? ""),
    description: options.description,
    action: options.action,
    cancel: options.cancel,
    icon: options.icon,
    type: options.type || defaultType,
    options,
  }
}

const dispatchCatSpeakToast = (parsed) => {
  const { options, type, icon } = parsed

  const now = Date.now()
  const dedupKey = getDedupKey(parsed)
  if (dedupKey) {
    pruneDedupKeys(now)
    const previous = recentToastKeys.get(dedupKey)
    if (previous) return previous.id
  }

  const sonnerOptions = toSonnerOptions(options)

  const id = sonnerToast.custom(
    (toastId) => {
      const dismiss = () => sonnerToast.dismiss(toastId)

      if (parsed.isFunction) {
        return (
          <CatSpeakToast
            id={toastId}
            type={type}
            icon={icon}
            onDismiss={dismiss}
            {...options}
          >
            {parsed.renderFn({ id: toastId, dismiss })}
          </CatSpeakToast>
        )
      }

      if (parsed.isElement) {
        return (
          <CatSpeakToast
            id={toastId}
            type={type}
            icon={icon}
            onDismiss={dismiss}
            {...options}
          >
            {parsed.element}
          </CatSpeakToast>
        )
      }

      return (
        <CatSpeakToast
          id={toastId}
          type={type}
          title={parsed.title}
          message={parsed.description}
          action={parsed.action}
          cancel={parsed.cancel}
          icon={icon}
          onDismiss={dismiss}
          {...options}
        />
      )
    },
    sonnerOptions,
  )

  if (dedupKey) {
    recentToastKeys.set(dedupKey, { id, at: now })
  }

  return id
}

export const customToast = (messageOrFn, opts = {}) => {
  const parsed = parseMessageAndOptions(messageOrFn, opts, "default")
  return dispatchCatSpeakToast(parsed)
}

customToast.success = (msg, opts = {}) => {
  const parsed = parseMessageAndOptions(msg, opts, "success")
  return dispatchCatSpeakToast(parsed)
}

customToast.error = (msg, opts = {}) => {
  const parsed = parseMessageAndOptions(msg, opts, "error")
  return dispatchCatSpeakToast(parsed)
}

customToast.info = (msg, opts = {}) => {
  const parsed = parseMessageAndOptions(msg, opts, "info")
  return dispatchCatSpeakToast(parsed)
}

customToast.warning = (msg, opts = {}) => {
  const parsed = parseMessageAndOptions(msg, opts, "warning")
  return dispatchCatSpeakToast(parsed)
}

customToast.warn = (msg, opts = {}) => {
  const parsed = parseMessageAndOptions(msg, opts, "warning")
  return dispatchCatSpeakToast(parsed)
}

customToast.loading = (msg, opts = {}) => {
  const parsed = parseMessageAndOptions(msg, opts, "loading")
  return dispatchCatSpeakToast(parsed)
}

customToast.promise = (promise, msgs = {}, opts = {}) => {
  const options = toSonnerOptions(normalizeOpts(opts))
  const id = sonnerToast.custom(
    (toastId) => (
      <CatSpeakToast
        id={toastId}
        type="loading"
        title={typeof msgs.loading === "string" ? msgs.loading : "Loading..."}
        onDismiss={() => sonnerToast.dismiss(toastId)}
        showCloseButton={false}
      />
    ),
    { ...options, duration: Infinity },
  )

  promise
    .then((result) => {
      const successTitle =
        typeof msgs.success === "function"
          ? msgs.success(result)
          : msgs.success || "Success"

      sonnerToast.custom(
        () => (
          <CatSpeakToast
            id={id}
            type="success"
            title={successTitle}
            onDismiss={() => sonnerToast.dismiss(id)}
          />
        ),
        { ...options, id, duration: options.duration || 4000 },
      )
      return result
    })
    .catch((error) => {
      const errorTitle =
        typeof msgs.error === "function"
          ? msgs.error(error)
          : msgs.error || error?.message || "Error occurred"

      sonnerToast.custom(
        () => (
          <CatSpeakToast
            id={id}
            type="error"
            title={errorTitle}
            onDismiss={() => sonnerToast.dismiss(id)}
          />
        ),
        { ...options, id, duration: options.duration || 5000 },
      )
    })

  return id
}

// 100% unstyled escape hatch if someone strictly wants no CatSpeakToast card
customToast.custom = (jsxOrFn, opts) => {
  const options = toSonnerOptions(normalizeOpts(opts))
  if (typeof jsxOrFn === "function") {
    return sonnerToast.custom(
      (id) => jsxOrFn({ id, dismiss: () => sonnerToast.dismiss(id) }),
      options,
    )
  }
  return sonnerToast.custom(() => jsxOrFn, options)
}

customToast.dismiss = (id) => sonnerToast.dismiss(id)
customToast.clear = () => {
  recentToastKeys.clear()
  return sonnerToast.dismiss()
}

// Backward-compat refs for legacy PrimeReact calls
export const setGlobalToastRef = () => {}
export const getGlobalToastRef = () => null

export const toast = customToast
export default customToast
