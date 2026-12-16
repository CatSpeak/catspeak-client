import React from "react"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"

const VARIANT_CLASSES = {
  primary:
    "bg-cath-red-700 hover:bg-cath-red-800 active:bg-cath-red-900 group-hover/pill:bg-cath-red-800 group-active/pill:bg-cath-red-900 text-white border-transparent",
  secondary:
    "bg-white dark:bg-[#272727] hover:bg-primaryBg dark:hover:bg-[#3D3D3D] active:bg-[#e0e0e0] dark:active:bg-[#333333] group-hover/pill:bg-primaryBg dark:group-hover/pill:bg-[#3D3D3D] group-active/pill:bg-[#e0e0e0] dark:group-active/pill:bg-[#333333] text-black dark:text-neutral-200 hover:text-black dark:hover:text-white group-hover/pill:text-black dark:group-hover/pill:text-white border-[#e5e5e5] dark:border-[#3F3F3F]",
  white:
    "bg-white dark:bg-white hover:bg-gray-100 dark:hover:bg-gray-100 active:bg-gray-200 dark:active:bg-gray-200 group-hover/pill:bg-gray-100 dark:group-hover/pill:bg-gray-100 group-active/pill:bg-gray-200 dark:group-active/pill:bg-gray-200 text-[#990011] dark:text-[#990011] hover:text-[#7f000e] dark:hover:text-[#7f000e] group-hover/pill:text-[#7f000e] dark:group-hover/pill:text-[#7f000e] font-semibold border-transparent shadow-sm",
  "white-black":
    "bg-white dark:bg-white hover:bg-gray-100 dark:hover:bg-gray-100 active:bg-gray-200 dark:active:bg-gray-200 group-hover/pill:bg-gray-100 dark:group-hover/pill:bg-gray-100 group-active/pill:bg-gray-200 dark:group-active/pill:bg-gray-200 text-black dark:text-black hover:text-black dark:hover:text-black group-hover/pill:text-black dark:group-hover/pill:text-black font-semibold border-transparent shadow-sm",
  outline:
    "bg-transparent hover:bg-primaryBg dark:hover:bg-red-950/20 active:bg-[#e5e5e5] dark:active:bg-red-950/40 group-hover/pill:bg-primaryBg dark:group-hover/pill:bg-red-950/20 group-active/pill:bg-[#e5e5e5] dark:group-active/pill:bg-red-950/40 text-cath-red-700 dark:text-[#FF6B6B] border-cath-red-700 dark:border-[#FF6B6B]/70 border-[1.5px] hover:border-cath-red-800 dark:hover:border-[#FF6B6B] group-hover/pill:border-cath-red-800 dark:group-hover/pill:border-[#FF6B6B]",
  subtle:
    "bg-gray-100/90 dark:bg-[#272727] hover:bg-gray-200/90 dark:hover:bg-[#333333] active:bg-gray-300/80 dark:active:bg-[#3D3D3D] group-hover/pill:bg-gray-200/90 dark:group-hover/pill:bg-[#333333] group-active/pill:bg-gray-300/80 dark:group-active/pill:bg-[#3D3D3D] text-gray-800 dark:text-neutral-200 border-gray-200/60 dark:border-[#383838]",
  contrast:
    "bg-gray-900 dark:bg-white hover:bg-gray-800 dark:hover:bg-gray-100 active:bg-gray-700 dark:active:bg-gray-200 group-hover/pill:bg-gray-800 dark:group-hover/pill:bg-gray-100 group-active/pill:bg-gray-700 dark:group-active/pill:bg-gray-200 text-white dark:text-gray-900 font-semibold border-transparent",
  ghost:
    "bg-transparent hover:bg-neutral-200/80 dark:hover:bg-[#3D3D3D] active:bg-neutral-300 dark:active:bg-[#4D4D4D] group-hover/pill:bg-neutral-200/80 dark:group-hover/pill:bg-[#3D3D3D] group-active/pill:bg-neutral-300 dark:group-active/pill:bg-[#4D4D4D] text-slate-700 dark:text-[#AAAAAA] hover:text-black dark:hover:text-white group-hover/pill:text-black dark:group-hover/pill:text-white border-transparent",
  "secondary-no-outline":
    "bg-transparent hover:bg-[#E5E5E5] dark:hover:bg-[#272727] active:bg-[#e0e0e0] dark:active:bg-[#3D3D3D] group-hover/pill:bg-[#E5E5E5] dark:group-hover/pill:bg-[#272727] group-active/pill:bg-[#e0e0e0] dark:group-active/pill:bg-[#3D3D3D] text-black dark:text-gray-200 border-transparent",
  transparent:
    "bg-black/30 hover:bg-black/50 active:bg-black/60 group-hover/pill:bg-black/50 group-active/pill:bg-black/60 text-white backdrop-blur-md border-white/10 shadow-sm",
  snackbar:
    "bg-transparent hover:text-[#FF9999] active:text-[#FF4D4D] group-hover/pill:text-[#FF9999] group-active/pill:text-[#FF4D4D] text-[#FF6B6B] border-none p-0 h-auto font-semibold",
  control:
    "bg-primaryBg hover:bg-[#E6E6E6] group-hover/pill:bg-[#E6E6E6] text-black dark:bg-[#272727] dark:hover:bg-[#3D3D3D] dark:group-hover/pill:bg-[#3D3D3D] dark:text-white border-transparent",
  controlActive:
    "bg-cath-red-600 hover:bg-cath-red-700 active:bg-cath-red-800 group-hover/pill:bg-cath-red-700 group-active/pill:bg-cath-red-800 text-white border-transparent",
}

/**
 * PillButton component.
 *
 * NOTE FOR DEVELOPERS & AI AGENTS:
 * Do NOT add smaller sizes (e.g. "xs", "sm") or reduce default dimensions (h-12 wrapper, h-10 inner).
 * PillButton enforces the minimum touch target standards and visual weight of the CatSpeak design system.
 * If developers or AI agents need a smaller button or chip, code a new component or use a different component.
 */
const PillButton = ({
  children,
  onClick,
  startIcon,
  endIcon,
  loading = false,
  disabled = false,
  loadingText,
  loadingIndicator = <Loader2 className="animate-spin w-5 h-5 shrink-0" />,
  variant = "primary",
  bgColor,
  textColor,
  borderColor,
  className = "",
  innerClassName = "",
  isActive = false,
  roundedClass = "rounded-full",
  type = "button",
  fullWidth = false,
  style,
  ...props
}) => {
  const isActuallyDisabled = disabled || loading
  const isTransparent = variant === "transparent"
  const isSnackbar = variant === "snackbar"
  const isSecondary =
    variant === "secondary" ||
    variant === "secondary-no-outline" ||
    variant === "ghost" ||
    variant === "outline" ||
    variant === "control" ||
    variant === "white" ||
    variant === "white-black"

  const variantStyle = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
  const isSolidDisabled = isActuallyDisabled && !(isTransparent || isSecondary)
  const disabledStyle = isActuallyDisabled
    ? isTransparent || isSecondary
      ? "opacity-50 cursor-not-allowed pointer-events-none"
      : "bg-[#BFBFBF] dark:bg-[#3A3A3A] text-neutral-800 dark:text-neutral-400 border-transparent cursor-not-allowed pointer-events-none"
    : ""

  const customStyle = !isActuallyDisabled
    ? {
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        ...(textColor ? { color: textColor } : {}),
        ...(borderColor ? { borderColor } : {}),
        ...style,
      }
    : style

  const activeStyle = isActive
    ? variant === "ghost"
      ? "!bg-neutral-200/80 dark:!bg-[#3D3D3D] !text-black dark:!text-white"
      : variant === "secondary" || variant === "secondary-no-outline"
      ? "!bg-[#E5E5E5] dark:!bg-[#3D3D3D] !text-black dark:!text-white"
      : variant === "white" || variant === "white-black"
      ? "!bg-gray-200 dark:!bg-gray-200"
      : ""
    : ""

  const wrapperHeight = isSnackbar ? "h-auto" : "h-12"
  const innerDimensions = isSnackbar ? "" : "h-10 px-4"

  const renderIcon = (icon) => {
    if (!icon) return null
    return (
      <span className="flex items-center justify-center shrink-0 pointer-events-none">
        {React.isValidElement(icon)
          ? React.cloneElement(icon, {
              size: icon.props.size || 20,
            })
          : icon}
      </span>
    )
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isActuallyDisabled}
      className={cn(
        "group/pill relative outline-none flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#990011] dark:focus-visible:ring-[#FF6B6B] focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#1A1A1A]",
        wrapperHeight,
        fullWidth && "w-full",
        isActuallyDisabled ? "cursor-not-allowed" : "cursor-pointer",
        "touch-manipulation",
        className,
      )}
      {...props}
    >
      <div
        style={customStyle}
        className={cn(
          "w-full border text-sm pointer-events-none flex items-center justify-center gap-2 whitespace-nowrap select-none",
          innerDimensions,
          roundedClass,
          !isSolidDisabled && variantStyle,
          activeStyle,
          disabledStyle,
          innerClassName,
        )}
      >
        {loading ? (
          <>
            {loadingIndicator}
            <span>{loadingText || children}</span>
          </>
        ) : (
          <>
            {renderIcon(startIcon)}
            {children}
            {renderIcon(endIcon)}
          </>
        )}
      </div>
    </button>
  )
}

export default PillButton
