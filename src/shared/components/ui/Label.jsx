import React from "react"

/**
 * Reusable Label component for form controls, inputs, and dialogs.
 * Baseline style: text-xs font-medium text-gray-900 dark:text-white
 *
 * @param {React.ReactNode} children - Label text or content
 * @param {string} [htmlFor] - Associated input id
 * @param {boolean} [required] - Shows red required indicator asterisk
 * @param {string} [className] - Additional custom classes
 * @param {React.ElementType} [as="label"] - Underlying HTML element tag
 */
const Label = ({
  children,
  htmlFor,
  required = false,
  className = "",
  as: Component = "label",
  ...props
}) => {
  return (
    <Component
      {...(Component === "label" && htmlFor ? { htmlFor } : {})}
      className={`px-1 text-xs font-medium text-gray-900 dark:text-white ${className}`}
      {...props}
    >
      {children}
      {required && (
        <span
          className="text-red-600 dark:text-red-500 ml-0.5"
          aria-hidden="true"
        >
          *
        </span>
      )}
    </Component>
  )
}

export default Label
