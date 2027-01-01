import React, { useEffect, useRef } from "react"
import { useLanguage } from "@/shared/context/LanguageContext"

const LowPowerEffectsConfirmDialog = ({ open, onConfirm, onCancel }) => {
  const { t } = useLanguage()
  const confirmRef = useRef(null)
  const cancelRef = useRef(null)
  const onCancelRef = useRef(onCancel)

  useEffect(() => {
    onCancelRef.current = onCancel
  }, [onCancel])

  useEffect(() => {
    if (!open) return undefined
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        onCancelRef.current?.()
      }
    }
    document.addEventListener("keydown", handleKeyDown)
    const target = confirmRef.current || cancelRef.current
    target?.focus?.()
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [open])

  if (!open) return null

  const buttonBase =
    "min-h-[44px] px-4 rounded-xl text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600"

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancelRef.current?.()
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="low-power-confirm-title"
        aria-describedby="low-power-confirm-desc"
        className="w-full max-w-sm rounded-2xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1E1E1E] p-5 shadow-2xl"
      >
        <h2
          id="low-power-confirm-title"
          className="text-base font-semibold text-neutral-900 dark:text-white"
        >
          {t?.rooms?.videoCall?.lowPowerConfirm?.title ||
            "Tắt Chế độ máy yếu để bật hiệu ứng nền/làm đẹp"}
        </h2>
        <p
          id="low-power-confirm-desc"
          className="mt-2 text-sm text-neutral-600 dark:text-neutral-300"
        >
          {t?.rooms?.videoCall?.lowPowerConfirm?.description ||
            "Bật hiệu ứng nền hoặc làm đẹp sẽ tắt Chế độ máy yếu và có thể làm giảm hiệu năng trên thiết bị yếu."}
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            data-testid="low-power-confirm-cancel"
            onClick={() => onCancelRef.current?.()}
            className={`${buttonBase} border border-border bg-white text-neutral-700 hover:bg-neutral-100 dark:border-[#3F3F3F] dark:bg-[#2A2A2A] dark:text-neutral-200 dark:hover:bg-neutral-700`}
          >
            {t?.rooms?.videoCall?.lowPowerConfirm?.cancel || "Hủy"}
          </button>
          <button
            ref={confirmRef}
            type="button"
            data-testid="low-power-confirm-accept"
            onClick={() => onConfirm?.()}
            className={`${buttonBase} bg-cath-red-700 text-white hover:bg-cath-red-800`}
          >
            {t?.rooms?.videoCall?.lowPowerConfirm?.confirm ||
              "Tắt máy yếu & bật"}
          </button>
        </div>
      </div>
    </div>
  )
}

export default LowPowerEffectsConfirmDialog
