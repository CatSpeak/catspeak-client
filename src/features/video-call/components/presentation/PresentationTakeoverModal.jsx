import { useEffect } from "react"
import { AlertTriangle, Loader2, X } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

const resolveTakeoverMessage = (reason, presenterName, takeoverCopy) => {
  const safeName = String(presenterName || "").trim() || "someone"
  if (reason === "screenShare") {
    return (
      takeoverCopy.screenShareConflictMessage ||
      "Starting a presentation will stop the active screen share. Continue?"
    ).replaceAll("{{name}}", () => safeName)
  }
  if (reason === "watchTogether") {
    return (
      takeoverCopy.watchTogetherConflictMessage ||
      "Starting a presentation will stop Watch Together. Continue?"
    ).replaceAll("{{name}}", () => safeName)
  }
  return (
    takeoverCopy.activePresenterMessage ||
    "{{name}} is currently presenting. Do you want to take over the presentation?"
  ).replaceAll("{{name}}", () => safeName)
}

const PresentationTakeoverModal = ({
  isOpen,
  reason = "activePresentation",
  presenterName = "",
  isBusy = false,
  onConfirm,
  onCancel,
  t: tProp,
}) => {
  const { t: contextT } = useLanguage()
  const t = tProp ?? contextT
  const takeoverCopy = t?.rooms?.videoCall?.presentation?.takeover ?? {}

  useEffect(() => {
    if (!isOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isBusy) {
        event.preventDefault()
        onCancel?.()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isBusy, isOpen, onCancel])

  if (!isOpen) return null

  const message = resolveTakeoverMessage(reason, presenterName, takeoverCopy)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!isBusy) onCancel?.()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="presentation-takeover-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl dark:border-white/15 dark:bg-neutral-900 dark:text-neutral-100"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
              <AlertTriangle size={20} />
            </div>
            <h2
              id="presentation-takeover-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              {takeoverCopy.title || "Replace active session?"}
            </h2>
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onCancel?.()}
            aria-label={takeoverCopy.cancel || "Cancel"}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-neutral-300">
          {message}
        </p>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onCancel?.()}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:text-neutral-200 dark:hover:bg-white/10"
          >
            {takeoverCopy.cancel || "Cancel"}
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onConfirm?.()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cath-red-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-cath-red-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-red-600 dark:hover:bg-red-500"
          >
            {isBusy && <Loader2 size={15} className="animate-spin" />}
            <span>{takeoverCopy.confirm || "Continue"}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export default PresentationTakeoverModal
