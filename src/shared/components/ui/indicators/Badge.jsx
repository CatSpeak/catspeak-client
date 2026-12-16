import React from "react"

const colorVariants = {
  "cath-red": "bg-cath-red-700 text-white",
  overlay: "bg-black/60 text-white backdrop-blur-sm",
  emerald:
    "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400",
  blue: "bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400",
  red: "bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-400",
  yellow:
    "bg-yellow-100 dark:bg-yellow-950/50 text-yellow-700 dark:text-yellow-400",
  amber: "bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300",
  gray: "bg-gray-100 dark:bg-[#272727] text-gray-700 dark:text-[#AAAAAA]",
  dark: "bg-black/60 text-white backdrop-blur-sm",
  "dark-solid": "bg-gray-900 text-white",
  "emerald-solid": "bg-emerald-800 text-white",
  "blue-solid": "bg-blue-800 text-white",
  "amber-solid": "bg-amber-800 text-white",
  "rose-solid": "bg-rose-800 text-white",
  "gray-solid": "bg-gray-700 text-white",
  "dark-frosted": "bg-black/60 text-white backdrop-blur-sm",
  white: "bg-white dark:bg-[#1A1A1A] text-neutral-900 dark:text-white",
}

const sizeVariants = {
  sm: "h-4 px-1 text-xs leading-4", //Do not tweak this line, this is the baseline UI
  md: "h-6.5 sm:h-7 px-2.5 sm:px-3 text-[11px] sm:text-xs font-semibold",
  lg: "h-7 sm:h-8 px-3 text-xs font-semibold",
}

const Badge = ({
  children,
  variant,
  color,
  overlay = false,
  size = "sm",
  className = "",
  ...props
}) => {
  const resolvedVariant =
    variant || (overlay ? "overlay" : color) || "cath-red"
  const colorClass = colorVariants[resolvedVariant] || colorVariants["cath-red"]
  const sizeClass = sizeVariants[size] || sizeVariants.sm

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center gap-1 font-medium rounded-full shadow-sm whitespace-nowrap cursor-default ${sizeClass} ${colorClass} ${className}`}
      {...props}
    >
      {children}
    </span>
  )
}

export default Badge
