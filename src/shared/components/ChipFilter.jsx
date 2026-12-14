import React from "react"
import { AnimatePresence, motion as Motion } from "framer-motion"
import { M3_MOTION } from "@/shared/constants/motion"
import { colors } from "@/shared/utils/colors"

const surfacePressedColors = {
  "--chip-pressed": colors.surfaceActive,
  "--chip-pressed-dark": colors.dark.surfaceActive,
}

const selectedPressedColors = {
  primary: {
    "--chip-pressed": colors.red[400],
    "--chip-pressed-dark": colors.red[400],
  },
  contrast: {
    "--chip-pressed": colors.dark.surfaceActive,
    "--chip-pressed-dark": colors.surfaceActive,
  },
  subtle: {
    "--chip-pressed": colors.surfaceActive,
    "--chip-pressed-dark": colors.dark.surfaceElevated,
  },
}

/**
 * ChipFilter — A reusable, responsive filter chip toolbar adhering to Material Design 3 Chip specs:
 * - Height: 32dp (h-8)
 * - Shape: 8dp corner radius (rounded-lg)
 * - Icon size: 18dp (w-[18px] h-[18px])
 * - Vertical alignment: Center-aligned (items-center)
 * - Horizontal alignment: Start-aligned (justify-start text-left)
 * - Padding: 16dp (px-4) without icon, 8dp (px-2 / pl-2) with icon
 * - Spacing between elements: 8dp (gap-2)
 *
 * Zero Layout Shift (CLS):
 * Keeps constant font-weight (font-medium), consistent 1px border box-sizing,
 * and identical padding across both unselected and selected states.
 *
 * @param {Array} options - Array of objects: { key?: string, value?: string, id?: string, label: ReactNode, icon?: ReactNode, startIcon?: ReactNode, endIcon?: ReactNode, count?: number } or primitives
 * @param {Array} items - Alias for options
 * @param {string|Array|Set} value - Currently active value(s)
 * @param {string|Array|Set} activeKey - Alias for value
 * @param {function} onChange - Callback when a chip is clicked: (newKey) => void
 * @param {boolean} wrap - Whether chips wrap on all screens
 * @param {boolean} wrapDesktop - Whether chips wrap on lg screens (default true)
 * @param {boolean} animateItems - Animate chip removal and reflow (default false)
 * @param {string} className - Optional wrapper CSS classes
 * @param {string} buttonClassName - Optional CSS classes for each chip button
 * @param {string} selectedVariant - Selected styling: "primary" | "contrast" | "subtle" (defaults to "primary")
 */
const ChipFilter = ({
  options,
  items,
  value,
  activeKey,
  onChange,
  wrap = false,
  wrapDesktop = true,
  animateItems = false,
  className = "",
  buttonClassName = "",
  selectedVariant = "primary",
}) => {
  const chipItems = items || options || []
  const Button = animateItems ? Motion.button : "button"
  const currentActive = activeKey !== undefined ? activeKey : value

  const checkSelected = (key) => {
    if (Array.isArray(currentActive)) {
      return currentActive.includes(key)
    }
    if (currentActive instanceof Set) {
      return currentActive.has(key)
    }
    return currentActive === key
  }

  const containerClasses = className
    ? className
    : wrap
    ? "flex flex-wrap items-center gap-2"
    : `flex flex-nowrap items-center gap-2 overflow-x-auto scrollbar-hidden -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 ${
        wrapDesktop ? "lg:flex-wrap" : ""
      }`

  const getVariantClasses = (isSelected, variant) => {
    if (!isSelected) {
      return "bg-white dark:bg-[#1A1A1A] text-slate-700 dark:text-neutral-200 border border-slate-200 dark:border-[#3F3F3F] hover:bg-slate-50 dark:hover:bg-[#272727] hover:border-slate-300 dark:hover:border-[#555]"
    }

    switch (variant) {
      case "primary":
        return "bg-primary text-white border border-primary hover:bg-primary/90 dark:bg-primary dark:text-white dark:border-primary"
      case "contrast":
        return "bg-gray-900 dark:bg-white text-white dark:text-gray-900 border border-gray-900 dark:border-white"
      case "subtle":
        return "bg-red-50/50 dark:bg-red-950/20 text-cath-red-700 dark:text-red-400 border border-red-200/70 dark:border-red-900/40"
      default:
        return "bg-primary text-white border border-primary hover:bg-primary/90 dark:bg-primary dark:text-white dark:border-primary"
    }
  }

  const buttons = chipItems.map((item) => {
    const isPrimitive = typeof item === "string" || typeof item === "number"
    const itemKey = isPrimitive ? item : (item.key ?? item.value ?? item.id)
    const itemLabel = isPrimitive ? item : (item.label ?? itemKey)
    const isSelected = checkSelected(itemKey)

    const hasLeadingIcon = !isPrimitive && Boolean(item.icon || item.startIcon)
    const hasTrailingIcon = !isPrimitive && Boolean(item.endIcon)

    // Padding: 16dp (px-4) without icon, 8dp (pl-2 / pr-2) on side with icon
    const paddingClass =
      hasLeadingIcon && hasTrailingIcon
        ? "px-2"
        : hasLeadingIcon
        ? "pl-2 pr-4"
        : hasTrailingIcon
        ? "pl-4 pr-2"
        : "px-4"

    const stateClasses = getVariantClasses(isSelected, selectedVariant)
    const pressedColors = isSelected
      ? selectedPressedColors[selectedVariant] || selectedPressedColors.primary
      : surfacePressedColors

    return (
      <Button
        key={itemKey}
        type="button"
        {...(animateItems && {
          layout: "position",
          exit: { opacity: 0, pointerEvents: "none" },
          transition: {
            layout: M3_MOTION.standard.spatial.fast,
            opacity: M3_MOTION.standard.effects.fast,
          },
        })}
        onClick={() => onChange?.(itemKey)}
        style={pressedColors}
        className={`h-8 rounded-lg inline-flex items-center justify-start text-left gap-2 text-sm font-medium cursor-pointer select-none shrink-0 whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700/50 active:bg-[var(--chip-pressed)] dark:active:bg-[var(--chip-pressed-dark)] ${paddingClass} ${stateClasses} ${buttonClassName}`}
      >
        {hasLeadingIcon && (
          <span className="shrink-0 flex items-center justify-center w-[18px] h-[18px] [&>svg]:w-[18px] [&>svg]:h-[18px]">
            {item.startIcon || item.icon}
          </span>
        )}

        <span className="whitespace-nowrap shrink-0">{itemLabel}</span>

        {hasTrailingIcon && (
          <span className="shrink-0 flex items-center justify-center w-[18px] h-[18px] [&>svg]:w-[18px] [&>svg]:h-[18px]">
            {item.endIcon}
          </span>
        )}

        {typeof item?.count === "number" && (
          <span
            className={`min-w-[18px] h-[18px] px-1 text-[11px] font-semibold rounded-full inline-flex items-center justify-center whitespace-nowrap ${
              isSelected
                ? "bg-black/10 dark:bg-black/20 text-current"
                : "bg-slate-100 dark:bg-[#3F3F3F] text-slate-600 dark:text-gray-300"
            }`}
          >
            {item.count}
          </span>
        )}
      </Button>
    )
  })

  if (!animateItems) return <div className={containerClasses}>{buttons}</div>

  return (
    <AnimatePresence initial={false}>
      {chipItems.length > 0 && (
        <Motion.div
          className={`relative ${containerClasses}`}
          layoutScroll
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0, pointerEvents: "none" }}
          transition={{
            height: M3_MOTION.standard.spatial.fast,
            opacity: M3_MOTION.standard.effects.fast,
          }}
        >
          <AnimatePresence initial={false} mode="popLayout">
            {buttons}
          </AnimatePresence>
        </Motion.div>
      )}
    </AnimatePresence>
  )
}

export default ChipFilter
