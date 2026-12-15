import React from "react"
import { Check } from "lucide-react"

/**
 * Shared reusable Checkbox input component.
 *
 * @param {boolean} checked - Whether the checkbox is checked.
 * @param {function} onChange - Change or click handler.
 * @param {string} id - Optional element id.
 * @param {boolean} disabled - Disabled state.
 * @param {"default" | "white" | "large"} variant - Styling variant.
 * @param {boolean} withWrapper - Optional 48px touch target with 40px hover circle.
 * @param {boolean} showWrapperHover - Whether the wrapper displays its own hover and press feedback.
 * @param {number | "sm" | "md" | "lg"} size - Indicator box size in px (defaults to 18).
 * @param {"button" | "div"} as - Element type when withWrapper/large is used.
 * @param {string} className - Optional styling overrides for outer wrapper.
 * @param {string} innerClassName - Optional styling overrides for indicator.
 */
const Checkbox = ({
  checked = false,
  onChange,
  id,
  disabled = false,
  variant = "default",
  withWrapper = false,
  showWrapperHover = true,
  size = 18,
  as = "button",
  className = "",
  innerClassName = "",
  ...props
}) => {
  const isWhite = variant === "white"
  const isLarge = variant === "large" || withWrapper

  const sizeConfig = {
    18: { box: "w-[18px] h-[18px] rounded-[3px]", icon: 12 },
    20: { box: "w-5 h-5 rounded-[4px]", icon: 14 },
    24: { box: "w-6 h-6 rounded-[4px]", icon: 16 },
    sm: { box: "w-[18px] h-[18px] rounded-[3px]", icon: 12 },
    md: { box: "w-5 h-5 rounded-[4px]", icon: 14 },
    lg: { box: "w-6 h-6 rounded-[4px]", icon: 16 },
  }[size] || {
    box: typeof size === "number" ? `w-[${size}px] h-[${size}px] rounded-[4px]` : "w-[18px] h-[18px] rounded-[3px]",
    icon: typeof size === "number" ? Math.round(size * 0.65) : 12,
  }

  const outerBorderClass = isWhite
    ? checked
      ? "bg-white border-white text-[#990011]"
      : "bg-transparent border-white/60 group-hover:border-white text-transparent"
    : checked
      ? "bg-[#990011] border-[#990011] text-white"
      : "bg-white dark:bg-[#272727] border-black/50 dark:border-[#555555] group-hover:border-black dark:group-hover:border-white text-transparent"

  const handleClick = (e) => {
    if (disabled) return
    if (onChange) {
      const syntheticEvent = {
        ...e,
        target: {
          ...e?.target,
          checked: !checked,
          type: "checkbox",
          id,
        },
      }
      onChange(syntheticEvent)
    }
  }

  // Bàn phím: Space/Enter đổi trạng thái giống checkbox thật (a11y).
  const handleKeyDown = (e) => {
    if (disabled) return
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault()
      handleClick(e)
    }
  }

  const checkboxIndicator = (
    <div
      className={`flex ${sizeConfig.box} items-center justify-center border-2 transition-all duration-200 select-none ${outerBorderClass} ${innerClassName}`}
    >
      {checked && (
        <Check
          size={sizeConfig.icon}
          strokeWidth={3}
          className={isWhite ? "text-[#990011]" : "text-white"}
        />
      )}
    </div>
  )

  if (isLarge) {
    const Component = as === "div" ? "div" : "button"
    return (
      <Component
        type={Component === "button" ? "button" : undefined}
        id={id}
        role="checkbox"
        aria-checked={checked}
        aria-disabled={disabled || undefined}
        tabIndex={Component === "div" ? (disabled ? -1 : 0) : undefined}
        onKeyDown={Component === "div" ? handleKeyDown : undefined}
        onClick={handleClick}
        disabled={disabled}
        className={`group/cb inline-flex items-center justify-center w-12 h-12 rounded-full shrink-0 focus:outline-none transition-all duration-200 ${
          disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
        } ${className}`}
        {...props}
      >
        <span
          className={`w-10 h-10 inline-flex items-center justify-center rounded-full transition-colors ${
            disabled || !showWrapperHover
              ? ""
              : "group-hover/cb:bg-primaryBg dark:group-hover/cb:bg-white/10 hover:bg-primaryBg dark:hover:bg-white/10 active:bg-[#E6E6E6] dark:active:bg-white/15"
          }`}
        >
          {checkboxIndicator}
        </span>
      </Component>
    )
  }

  return (
    <div
      id={id}
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={handleKeyDown}
      onClick={handleClick}
      className={`inline-flex items-center justify-center shrink-0 rounded-[3px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/50 focus-visible:ring-offset-2 ${
        disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
      } ${className}`}
      {...props}
    >
      {checkboxIndicator}
    </div>
  )
}

export default Checkbox
