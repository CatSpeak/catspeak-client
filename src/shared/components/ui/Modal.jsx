import React, { useEffect, useId, useRef } from "react"
import { createPortal } from "react-dom"
import * as framerMotion from "framer-motion"
import { X } from "lucide-react"
import { M3_MOTION } from "@/shared/constants/motion"
import useScrollLock from "@/shared/hooks/useScrollLock"
import { CAPTURE_IGNORE_ATTR } from "@/shared/utils/screenshotUtils"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import { useLanguage } from "@/shared/context/LanguageContext"

const { AnimatePresence, motion } = framerMotion // eslint-disable-line no-unused-vars
const useSafeReducedMotion = Object.prototype.hasOwnProperty.call(
  framerMotion,
  "useReducedMotion",
)
  ? framerMotion.useReducedMotion
  : () => false

const ModalContent = ({
  onClose,
  children,
  className = "",
  overlayClassName = "",
  headerClassName = "flex shrink-0 items-start justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-[#2E2E2E] sm:px-6",
  title,
  description,
  ariaLabel = "Dialog",
  ariaDescribedBy,
  showCloseButton = true,
  closeLabel,
  subHeader,
  subHeaderClassName = "shrink-0 border-b border-gray-100 px-5 py-3 dark:border-[#262626] sm:px-6",
  footer,
  footerClassName = "shrink-0 border-t border-gray-200 bg-gray-50/70 px-5 py-3.5 dark:border-[#2E2E2E] dark:bg-white/[0.03] sm:px-6",
  bodyClassName = "",
  fullScreenOnMobile = true,
}) => {
  useScrollLock(true)
  const prefersReducedMotion = useSafeReducedMotion()
  const { t } = useLanguage()
  const dialogRef = useRef(null)
  const previousFocusRef = useRef(null)
  const onCloseRef = useRef(onClose)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    previousFocusRef.current = document.activeElement
    const focusFrame = window.requestAnimationFrame(() => {
      const preferred = dialogRef.current?.querySelector("[data-autofocus]")
      const firstFocusable = dialogRef.current?.querySelector(
        "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
      )
      const focusTarget = preferred || firstFocusable || dialogRef.current
      focusTarget?.focus()
    })

    const handleKeyDown = (event) => {
      if (!dialogRef.current) return

      if (event.key === "Escape") {
        const openDialogs = Array.from(
          document.querySelectorAll('[role="dialog"][aria-modal="true"]'),
        )
        const topMostDialog = openDialogs[openDialogs.length - 1]
        if (topMostDialog && topMostDialog !== dialogRef.current) return
        event.preventDefault()
        onCloseRef.current?.()
        return
      }
      if (event.key !== "Tab") return

      const focusableElements = Array.from(
        dialogRef.current.querySelectorAll(
          "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
        ),
      )
      if (focusableElements.length === 0) {
        event.preventDefault()
        dialogRef.current.focus()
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
    <motion.div
      {...{ [CAPTURE_IGNORE_ATTR]: "true" }}
      className={`fixed inset-0 ${/(^|\s)z-/.test(overlayClassName) ? "" : "z-[1300]"} flex items-center justify-center ${fullScreenOnMobile ? "p-0 md:p-4" : "p-4"} ${overlayClassName}`}
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : M3_MOTION.standard.effects.fast
      }
    >
      {/* Backdrop */}
      <div
        role="presentation"
        aria-hidden="true"
        className="fixed inset-0 bg-black/50"
        onClick={onClose}
      />

      {/* Modal Container */}
      <motion.div
        ref={dialogRef}
        initial={
          prefersReducedMotion
            ? { opacity: 1, scale: 1, y: 0 }
            : { opacity: 0, scale: 0.96, y: 8 }
        }
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={
          prefersReducedMotion
            ? { opacity: 1, scale: 1, y: 0 }
            : { opacity: 0, scale: 0.96, y: 8 }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : {
                opacity: M3_MOTION.standard.effects.fast,
                scale: M3_MOTION.standard.effects.default,
                y: M3_MOTION.standard.effects.default,
              }
        }
        className={`relative flex flex-col w-full shadow-xl overflow-hidden ${
          /(^|\s)(md:|lg:|xl:|2xl:)?h-/.test(className)
            ? ""
            : fullScreenOnMobile
              ? "h-full md:h-auto md:max-h-[600px]"
              : "h-auto max-h-[480px] sm:max-h-[540px] md:max-h-[600px]"
        } ${
          /(^|\s)(md:|lg:|xl:|2xl:)?(max-w-|w-)/.test(className)
            ? ""
            : "md:max-w-md"
        } ${/(^|\s)bg-/.test(className) ? "" : "bg-white dark:bg-[#1A1A1A] text-gray-900 dark:text-white"} ${
          /(^|\s)rounded/.test(className)
            ? ""
            : fullScreenOnMobile
              ? "rounded-none md:rounded-3xl md:border md:border-border dark:md:border-[#3F3F3F]"
              : "rounded-3xl border border-border dark:border-[#3F3F3F]"
        } ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        aria-describedby={description ? descriptionId : ariaDescribedBy || undefined}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || description || showCloseButton) && (
          <div className={headerClassName}>
            {title || description ? (
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {title ? (
                  typeof title === "string" ? (
                    <h2 id={titleId} className="text-xl font-bold">
                      {title}
                    </h2>
                  ) : (
                    <div id={titleId}>{title}</div>
                  )
                ) : null}
                {description && (
                  <p
                    id={descriptionId}
                    className="text-sm text-secondary dark:text-[#AAAAAA]"
                  >
                    {description}
                  </p>
                )}
              </div>
            ) : (
              <div />
            )}

            {showCloseButton && (
              <IconButton
                type="button"
                aria-label={closeLabel || t.common?.closeDialog || "Close dialog"}
                onClick={onClose}
                variant="ghost"
                className="shrink-0"
              >
                <X />
              </IconButton>
            )}
          </div>
        )}

        {subHeader && <div className={subHeaderClassName}>{subHeader}</div>}

        <div
          className={`${/(^|\s)(!?)(?:(?:sm|md|lg|xl|2xl):)?p(?:x)?-/.test(bodyClassName) ? "" : "px-5 sm:px-6"} ${/(^|\s)(!?)(?:(?:sm|md|lg|xl|2xl):)?p(?:y|t|b)?-/.test(bodyClassName) ? "" : "py-4 sm:py-5"} flex-1 ${/(^|\s)(!?)overflow-/.test(bodyClassName) ? "" : "overflow-y-auto"} ${bodyClassName}`}
        >
          {children}
        </div>

        {footer && <div className={footerClassName}>{footer}</div>}
      </motion.div>
    </motion.div>
  )
}

const Modal = ({ open, isOpen, ...props }) => {
  const isModalOpen = open ?? isOpen
  return createPortal(
    <AnimatePresence>
      {isModalOpen && (
        <ModalContent
          key={props.id || "modal-content"}
          onClose={props.onClose}
          {...props}
        />
      )}
    </AnimatePresence>,
    document.body,
  )
}

export default Modal
