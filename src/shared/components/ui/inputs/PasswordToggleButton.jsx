import React from "react"
import { Eye, EyeOff } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

const DEFAULT_SHOW_LABEL = "Show password"
const DEFAULT_HIDE_LABEL = "Hide password"

/**
 * Unified password visibility toggle for Settings forms and drawers.
 * Icons: Eye when hidden, EyeOff when visible.
 * Safe to render outside a LanguageProvider (useLanguage has a default context).
 */
const PasswordToggleButton = ({
  visible = false,
  onToggle,
  disabled = false,
  className = "",
  iconSize = 18,
  tabIndex = 0,
  showLabel,
  hideLabel,
}) => {
  const { t } = useLanguage() || {}

  const label = visible
    ? hideLabel || t?.common?.hidePassword || DEFAULT_HIDE_LABEL
    : showLabel || t?.common?.showPassword || DEFAULT_SHOW_LABEL

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-label={label}
      aria-pressed={visible}
      title={label}
      tabIndex={tabIndex}
      className={`shrink-0 inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg text-[#667085] hover:text-[#101828] dark:text-neutral-400 dark:hover:text-neutral-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/35 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      {visible ? (
        <EyeOff size={iconSize} aria-hidden="true" />
      ) : (
        <Eye size={iconSize} aria-hidden="true" />
      )}
    </button>
  )
}

PasswordToggleButton.displayName = "PasswordToggleButton"

export default PasswordToggleButton
