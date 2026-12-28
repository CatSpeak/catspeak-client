import React from "react"
import Switch from "@/shared/components/ui/inputs/Switch"
import InfoPopover from "./InfoPopover"

/**
 * Reusable room policy toggle row.
 *
 * Matches ListItem styling (min-h-[56px], px-4, gap-4, neutral hover) directly
 * instead of wrapping ListItem so padding can be customized locally.
 * - Clicking anywhere on the row toggles the switch.
 * - Optional description is rendered via InfoPopover next to the switch.
 * - No outer border/card container so stacked rows sit flush and spacious.
 */
const PolicyRow = ({
  icon,
  label,
  checked,
  onChange,
  disabled = false,
  colorClass = "peer-checked:bg-cath-red-700",
  description,
}) => {
  const handleToggle = (event) => {
    // Ignore clicks that originate from form controls inside the row (Switch,
    // links, popover trigger) so a policy row never toggles twice.
    const target = event?.target
    if (
      target &&
      typeof target.closest === "function" &&
      target.closest('input, button, a, [data-policy-action="true"]')
    ) {
      return
    }
    if (!disabled && onChange) {
      onChange({ target: { checked: !checked } })
    }
  }

  const handleKeyDown = (e) => {
    if (e.target !== e.currentTarget) return
    if ((e.key === "Enter" || e.key === " ") && !disabled) {
      e.preventDefault()
      handleToggle()
    }
  }

  return (
    <div
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onClick={disabled ? undefined : handleToggle}
      onKeyDown={handleKeyDown}
      className={`group relative outline-none flex w-full items-center text-left text-gray-900 dark:text-gray-100 ${
        disabled
          ? "cursor-not-allowed opacity-60 select-none"
          : "cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cath-red-700/40"
      }`}
    >
      <div
        className={`w-full min-h-[72px] py-3 h-auto px-4 flex items-center justify-between rounded-[inherit] ${
          disabled ? "" : "hover:bg-neutral-100 dark:hover:bg-[#272727]"
        }`}
      >
        <div className="flex gap-4 min-w-0 flex-1">
          {icon && (
            <div className="shrink-0 flex items-center justify-center [&>svg]:w-6 [&>svg]:h-6 text-neutral-600 dark:text-[#AAAAAA]">
              {icon}
            </div>
          )}

          <div className="flex flex-col justify-center min-w-0 flex-1 text-base">
            <span className="text-base">{label}</span>
          </div>

          <div
            data-policy-action="true"
            onClick={(e) => e.stopPropagation()}
            className="flex items-center shrink-0 [&>svg]:w-6 [&>svg]:h-6"
          >
            {description && <InfoPopover text={description} label={label} />}
            <Switch
              checked={checked}
              disabled={disabled}
              onChange={onChange}
              colorClass={colorClass}
              aria-label={label}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default PolicyRow
