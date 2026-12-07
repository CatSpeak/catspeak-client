import React from "react"

/**
 * Reusable helper/caption text component for form controls and sections.
 * Uses secondary text tokens from colors.js (#606060 light / #AAAAAA dark).
 *
 * @param {React.ReactNode} children - Helper text content
 * @param {string} [className] - Additional custom classes
 * @param {React.ElementType} [as="p"] - Underlying HTML element tag
 */
const HelperText = ({
  children,
  className = "",
  as: Component = "p",
  ...props
}) => {
  return (
    <Component
      className={`text-xs text-[#606060] dark:text-[#AAAAAA] ${className}`}
      {...props}
    >
      {children}
    </Component>
  )
}

export default HelperText
