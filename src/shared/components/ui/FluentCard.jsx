import React from "react"

const FluentCard = ({
  children,
  className = "",
  padding = "p-4",
  rounded = "rounded-xl",
  variant = "default",
  as: Component = "div",
  ...props
}) => {
  const baseClasses = `flex flex-col justify-center ${rounded} ${padding} min-h-[69px]`

  const variantClasses = {
    default:
      "border border-border dark:border-darkBorder bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white",
    glass:
      "border border-border dark:border-darkBorder bg-white/40 dark:bg-[#1A1A1A]/40 backdrop-blur-xl text-foreground dark:text-white",
  }

  return (
    <Component
      className={`${baseClasses} ${variantClasses[variant] || variantClasses.default} ${className}`}
      {...props}
    >
      {children}
    </Component>
  )
}

export default FluentCard
