import React from "react"
import { Check } from "lucide-react"

const STEPS = ["input", "confirm", "otp"]

const BADGE_CLASSES = {
  active: "bg-[#990011] text-white dark:bg-red-600 dark:text-white",
  completed: "bg-emerald-600 text-white dark:bg-emerald-500",
  upcoming:
    "bg-gray-100 text-[#475467] border border-gray-200 dark:bg-[#2A2A2A] dark:text-neutral-300 dark:border-[#3F3F3F]",
}

const LABEL_CLASSES = {
  active: "text-xs font-semibold text-[#101828] dark:text-white",
  completed: "text-xs font-medium text-emerald-700 dark:text-emerald-300",
  upcoming: "text-xs font-medium text-[#667085] dark:text-neutral-400",
}

/**
 * Accessible three-step progress indicator for the bank account setup flow.
 *
 * @param {Object} props
 * @param {"input" | "confirm" | "otp"} props.currentStep - Active setup step.
 * @param {string[]} props.labels - Ordered labels for [input, confirm, otp].
 * @param {string} [props.ariaLabel] - Accessible name for the ordered list.
 */
export default function BankAccountStepIndicator({
  currentStep,
  labels = [],
  ariaLabel = "Bank account setup progress",
}) {
  const currentIndex = Math.max(0, STEPS.indexOf(currentStep))

  return (
    <ol aria-label={ariaLabel} className="grid grid-cols-3 gap-2 mb-5">
      {STEPS.map((stepKey, index) => {
        const isActive = index === currentIndex
        const isCompleted = index < currentIndex
        const state = isActive ? "active" : isCompleted ? "completed" : "upcoming"
        const cleanLabel = String(labels[index] || "").replace(/^\d+\.\s*/, "")

        return (
          <li
            key={stepKey}
            aria-current={isActive ? "step" : undefined}
            className="flex min-w-0 flex-col items-center gap-1 text-center sm:flex-row sm:gap-2 sm:text-left"
          >
            <span
              aria-hidden="true"
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${BADGE_CLASSES[state]}`}
            >
              {isCompleted ? <Check size={14} /> : index + 1}
            </span>
            <span
              className={`min-w-0 text-xs leading-tight ${LABEL_CLASSES[state]}`}
            >
              {cleanLabel}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
