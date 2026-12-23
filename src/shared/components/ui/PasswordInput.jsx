import React, { useState } from "react"
import { Check, X } from "lucide-react"
import PasswordToggleButton from "./inputs/PasswordToggleButton"
import { SETTINGS_INPUT_BASE } from "@/shared/constants/settingsTokens"

const PasswordInput = ({
  name,
  value,
  onChange,
  placeholder,
  isValid,
  validMessage,
  invalidMessage,
  className = "",
  id,
  autoComplete,
  disabled = false,
  ...props
}) => {
  const [show, setShow] = useState(false)

  let validationBorder = ""
  if (isValid === true) {
    validationBorder =
      "border-green-600 dark:border-green-500 focus:border-green-600 dark:focus:border-green-500"
  } else if (isValid === false) {
    validationBorder =
      "border-red-600 dark:border-red-500 focus:border-red-600 dark:focus:border-red-500"
  }

  return (
    <div>
      <div className="relative flex items-center">
        <input
          id={id}
          type={show ? "text" : "password"}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          className={`${SETTINGS_INPUT_BASE} pr-12 ${validationBorder} ${className}`}
          {...props}
        />
        <PasswordToggleButton
          visible={show}
          onToggle={() => setShow((prev) => !prev)}
          disabled={disabled}
          iconSize={18}
          className="absolute right-0.5 top-1/2 -translate-y-1/2"
        />
      </div>

      {isValid === false && invalidMessage && (
        <p className="text-xs text-red-600 mt-1 flex items-center gap-1 px-1">
          <X size={12} /> {invalidMessage}
        </p>
      )}
      {isValid === true && validMessage && (
        <p className="text-xs text-green-600 mt-1 flex items-center gap-1 px-1">
          <Check size={12} /> {validMessage}
        </p>
      )}
    </div>
  )
}

export default PasswordInput
