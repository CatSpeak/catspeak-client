import React, { useEffect, useId, useRef } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion } from "framer-motion" // eslint-disable-line no-unused-vars
import { X } from "lucide-react"
import useScrollLock from "@/shared/hooks/useScrollLock"
import { CAPTURE_IGNORE_ATTR } from "@/shared/utils/screenshotUtils"
import { useLanguage } from "@/shared/context/LanguageContext"

export const DISABLED_TEXT_CLASS = "text-[#667085] dark:text-neutral-300 cursor-not-allowed"
export const DISABLED_FILLED_CLASS =
  "bg-[#F2F4F7] dark:bg-[#2A2A2A] text-[#667085] dark:text-neutral-300 border border-[#D0D5DD] dark:border-[#3F3F3F] cursor-not-allowed"

const FOCUSABLE_SELECTOR =
  "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"

const DrawerContent = ({
  onClose,
  title,
  children,
  secondaryLabel,
  primaryLabel,
  onSecondary,
  onPrimary,
  primaryDisabled = false,
  ariaLabel = "Dialog",
  className = "",
  widthClassName = "sm:w-[448px]",
  secondaryVariant = "default",
}) => {
  useScrollLock(true)
  const { t } = useLanguage()
  const panelRef = useRef(null)
  const previousFocusRef = useRef(null)
  const onCloseRef = useRef(onClose)
  const titleId = useId()

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    previousFocusRef.current = document.activeElement
    const focusFrame = window.requestAnimationFrame(() => {
      const preferred = panelRef.current?.querySelector("[data-autofocus]")
      const firstFocusable = panelRef.current?.querySelector(FOCUSABLE_SELECTOR)
      const focusTarget = preferred || firstFocusable || panelRef.current
      focusTarget?.focus()
    })

    const handleKeyDown = (event) => {
      if (!panelRef.current) return

      if (event.key === "Escape") {
        event.preventDefault()
        onCloseRef.current?.()
        return
      }
      if (event.key !== "Tab") return

      const focusableElements = Array.from(
        panelRef.current.querySelectorAll(FOCUSABLE_SELECTOR),
      )
      if (focusableElements.length === 0) {
        event.preventDefault()
        panelRef.current.focus()
        return
      }

      const firstElement = focusableElements[0]
      const lastElement = focusableElements[focusableElements.length - 1]
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault()
        lastElement.focus()
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault()
        firstElement.focus()
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => {
      window.cancelAnimationFrame(focusFrame)
      document.removeEventListener("keydown", handleKeyDown)
      previousFocusRef.current?.focus?.()
      previousFocusRef.current = null
    }
  }, [])

  return (
    <div
      {...{ [CAPTURE_IGNORE_ATTR]: "true" }}
      className="fixed inset-0 z-[1300]"
    >
      <motion.div
        role="presentation"
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 bg-[#101828]/[0.44]"
        onClick={onClose}
      />

      <motion.div
        ref={panelRef}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "tween", duration: 0.25 }}
        className={`fixed top-0 right-0 z-[1301] flex h-full w-full flex-col bg-white dark:bg-[#1A1A1A] border-l border-transparent dark:border-[#3F3F3F] shadow-xl ${widthClassName} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={typeof title === "string" ? titleId : undefined}
        aria-label={typeof title === "string" ? undefined : ariaLabel}
        tabIndex={-1}
      >
        <div className="flex min-h-[70px] shrink-0 items-center justify-between gap-3 border-b border-[#E2E2E2] dark:border-[#2E2E2E] py-2.5 pl-7 pr-6">
          {title ? (
            typeof title === "string" ? (
              <h2
                id={titleId}
                className="line-clamp-2 min-w-0 text-[20px] font-semibold leading-tight text-[#101828] dark:text-white"
              >
                {title}
              </h2>
            ) : (
              title
            )
          ) : (
            <div />
          )}
          <button
            type="button"
            aria-label={t?.common?.close || "Close"}
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-[#101828] dark:text-neutral-300 transition-colors hover:bg-[#F2F4F7] dark:hover:bg-[#272727] dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/40 sm:min-h-[36px] sm:min-w-[36px]"
          >
            <X size={22} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">{children}</div>

        <div className="flex h-[101px] shrink-0 items-center gap-4 border-t border-[#E2E2E2] dark:border-[#2E2E2E] px-6">
          {secondaryLabel ? (
            <button
              type="button"
              onClick={onSecondary}
              className={`min-h-[44px] sm:min-h-[40px] min-w-[116px] shrink-0 rounded-lg border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                secondaryVariant === "destructive"
                  ? "border-red-300 dark:border-red-500/50 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 focus-visible:ring-red-500/30"
                  : "border-[#D0D5DD] dark:border-[#525252] bg-white dark:bg-[#242424] text-[#101828] dark:text-neutral-100 hover:bg-[#F9FAFB] dark:hover:bg-[#2C2C2C] focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/40"
              }`}
            >
              {secondaryLabel}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onPrimary}
            disabled={primaryDisabled}
            className={`min-h-[44px] sm:min-h-[40px] min-w-[116px] flex-1 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 ${
              primaryDisabled
                ? DISABLED_FILLED_CLASS
                : "bg-[#990011] text-white hover:bg-[#7a000e] focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/40"
            }`}
          >
            {primaryLabel}
          </button>
        </div>
      </motion.div>
    </div>
  )
}

const ProfileDrawer = ({ open, onClose, ...props }) => {
  return createPortal(
    <AnimatePresence>
      {open && <DrawerContent onClose={onClose} {...props} />}
    </AnimatePresence>,
    document.body,
  )
}

export default ProfileDrawer
