import React, { useRef, useState } from "react"

const OTP_LENGTH = 6

/**
 * Six-box OTP field drawn to match the mockups. A single real <input> sits
 * transparently over the boxes, so typing, backspace and paste all behave
 * natively while the visuals stay as discrete slots.
 */
const OtpCodeInput = ({
  id,
  value = "",
  onChange,
  length = OTP_LENGTH,
  disabled = false,
  error = false,
  ariaLabel,
  describedBy,
}) => {
  const inputRef = useRef(null)
  const [isFocused, setIsFocused] = useState(false)
  const digits = String(value).replace(/\D/g, "").slice(0, length)
  const slots = Array.from({ length })
  const activeIndex = Math.min(digits.length, length - 1)

  const handleChange = (event) => {
    onChange?.(event.target.value.replace(/\D/g, "").slice(0, length))
  }

  return (
    <div
      className="relative w-full"
      onClick={() => inputRef.current?.focus()}
    >
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={value}
        onChange={handleChange}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        disabled={disabled}
        maxLength={length}
        aria-label={ariaLabel}
        aria-invalid={error || undefined}
        aria-describedby={describedBy}
        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div className="flex items-center gap-2.5">
        {slots.map((_, index) => {
          const isActive =
            isFocused && !disabled && index === activeIndex
          return (
            <div
              key={index}
              data-active={isActive ? "true" : "false"}
              className={`flex h-12 min-h-[44px] w-[42px] items-center justify-center rounded-lg border bg-white text-[15px] font-semibold text-[#101828] transition-shadow dark:bg-[#242424] dark:text-white ${
                error
                  ? isActive
                    ? "border-red-500 dark:border-red-400 ring-2 ring-red-500/25 dark:ring-red-400/35"
                    : "border-red-500 dark:border-red-400"
                  : isActive
                    ? "border-[#475467] dark:border-neutral-300 ring-2 ring-[#990011]/25 dark:ring-red-400/35"
                    : "border-[#D0D5DD] dark:border-[#3F3F3F]"
              }`}
            >
              {digits[index] || ""}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default OtpCodeInput
